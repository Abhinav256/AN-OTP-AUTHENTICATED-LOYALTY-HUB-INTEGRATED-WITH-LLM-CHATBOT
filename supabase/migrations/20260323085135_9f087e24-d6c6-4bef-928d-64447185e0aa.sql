CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE TABLE public.settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_name TEXT NOT NULL DEFAULT 'XXXXXXXX',
  store_address TEXT NOT NULL DEFAULT '',
  store_phone TEXT NOT NULL DEFAULT '',
  loyalty_percentage NUMERIC(5,2) NOT NULL DEFAULT 2,
  gst_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  otp_expiry_minutes INTEGER NOT NULL DEFAULT 10,
  ai_assistant_name TEXT NOT NULL DEFAULT 'Medibot',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  purchase_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  selling_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  barcode_value TEXT NOT NULL UNIQUE DEFAULT ('MED-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile TEXT NOT NULL UNIQUE,
  loyalty_points INTEGER NOT NULL DEFAULT 0,
  total_spend NUMERIC(12,2) NOT NULL DEFAULT 0,
  visit_count INTEGER NOT NULL DEFAULT 0,
  last_purchase_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_number TEXT NOT NULL UNIQUE DEFAULT ('BILL-' || to_char(now(), 'YYYYMMDDHH24MISS') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  mobile_snapshot TEXT,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  gst_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  gst_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  investment_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  loyalty_points_earned INTEGER NOT NULL DEFAULT 0,
  loyalty_points_redeemed INTEGER NOT NULL DEFAULT 0,
  payment_mode TEXT NOT NULL DEFAULT 'cash',
  bill_status TEXT NOT NULL DEFAULT 'completed',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.bill_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.bills(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name_snapshot TEXT NOT NULL,
  barcode_snapshot TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  purchase_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  selling_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.point_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  to_customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  points INTEGER NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.points_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  bill_id UUID REFERENCES public.bills(id) ON DELETE SET NULL,
  transfer_id UUID REFERENCES public.point_transfers(id) ON DELETE SET NULL,
  entry_type TEXT NOT NULL,
  points_delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile TEXT NOT NULL,
  purpose TEXT NOT NULL,
  otp_code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.sms_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile TEXT NOT NULL,
  service TEXT NOT NULL,
  status TEXT NOT NULL,
  message TEXT NOT NULL,
  otp_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_name ON public.products(name);
CREATE INDEX idx_products_barcode_value ON public.products(barcode_value);
CREATE INDEX idx_customers_mobile ON public.customers(mobile);
CREATE INDEX idx_bills_created_at ON public.bills(created_at DESC);
CREATE INDEX idx_bills_customer_id ON public.bills(customer_id);
CREATE INDEX idx_bill_items_bill_id ON public.bill_items(bill_id);
CREATE INDEX idx_bill_items_product_id ON public.bill_items(product_id);
CREATE INDEX idx_points_ledger_customer_id ON public.points_ledger(customer_id, created_at DESC);
CREATE INDEX idx_sms_logs_created_at ON public.sms_logs(created_at DESC);
CREATE INDEX idx_otp_codes_mobile_purpose ON public.otp_codes(mobile, purpose, created_at DESC);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
$$;

CREATE OR REPLACE FUNCTION public.get_or_create_customer(_mobile TEXT)
RETURNS public.customers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  customer_row public.customers;
BEGIN
  IF _mobile IS NULL OR btrim(_mobile) = '' THEN
    RETURN NULL;
  END IF;

  SELECT * INTO customer_row
  FROM public.customers
  WHERE mobile = btrim(_mobile)
  LIMIT 1;

  IF customer_row.id IS NULL THEN
    INSERT INTO public.customers (mobile)
    VALUES (btrim(_mobile))
    RETURNING * INTO customer_row;
  END IF;

  RETURN customer_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.process_bill(
  _items JSONB,
  _mobile TEXT DEFAULT NULL,
  _payment_mode TEXT DEFAULT 'cash',
  _redeem_points INTEGER DEFAULT 0,
  _created_by UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  settings_row public.settings;
  customer_row public.customers;
  product_row public.products;
  item JSONB;
  bill_id UUID;
  subtotal_value NUMERIC(12,2) := 0;
  investment_value NUMERIC(12,2) := 0;
  gst_amount_value NUMERIC(12,2) := 0;
  total_before_redemption NUMERIC(12,2) := 0;
  total_after_redemption NUMERIC(12,2) := 0;
  qty INTEGER := 0;
  line_total_value NUMERIC(12,2) := 0;
  applied_redeem INTEGER := GREATEST(COALESCE(_redeem_points, 0), 0);
  earned_points INTEGER := 0;
  balance_after_value INTEGER := 0;
BEGIN
  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'At least one bill item is required';
  END IF;

  SELECT * INTO settings_row
  FROM public.settings
  ORDER BY created_at ASC
  LIMIT 1;

  IF settings_row.id IS NULL THEN
    INSERT INTO public.settings DEFAULT VALUES
    RETURNING * INTO settings_row;
  END IF;

  IF _mobile IS NOT NULL AND btrim(_mobile) <> '' THEN
    customer_row := public.get_or_create_customer(_mobile);
  END IF;

  IF applied_redeem > 0 AND customer_row.id IS NULL THEN
    RAISE EXCEPTION 'A mobile number is required to redeem loyalty points';
  END IF;

  IF customer_row.id IS NOT NULL AND applied_redeem > customer_row.loyalty_points THEN
    RAISE EXCEPTION 'Insufficient loyalty points';
  END IF;

  FOR item IN SELECT * FROM jsonb_array_elements(_items)
  LOOP
    SELECT * INTO product_row
    FROM public.products
    WHERE id = (item ->> 'product_id')::uuid
    LIMIT 1;

    IF product_row.id IS NULL THEN
      RAISE EXCEPTION 'Product not found for bill item';
    END IF;

    qty := GREATEST(COALESCE((item ->> 'quantity')::INTEGER, 1), 1);
    line_total_value := ROUND((product_row.selling_price * qty)::numeric, 2);

    subtotal_value := subtotal_value + line_total_value;
    investment_value := investment_value + ROUND((product_row.purchase_price * qty)::numeric, 2);
  END LOOP;

  gst_amount_value := ROUND((subtotal_value * settings_row.gst_percentage / 100)::numeric, 2);
  total_before_redemption := subtotal_value + gst_amount_value;
  applied_redeem := LEAST(applied_redeem, FLOOR(total_before_redemption)::INTEGER);
  total_after_redemption := GREATEST(total_before_redemption - applied_redeem, 0);
  earned_points := CASE
    WHEN customer_row.id IS NOT NULL THEN FLOOR((subtotal_value * settings_row.loyalty_percentage / 100)::numeric)::INTEGER
    ELSE 0
  END;

  INSERT INTO public.bills (
    customer_id,
    mobile_snapshot,
    subtotal,
    gst_percentage,
    gst_amount,
    total_amount,
    investment_amount,
    loyalty_points_earned,
    loyalty_points_redeemed,
    payment_mode,
    created_by
  ) VALUES (
    customer_row.id,
    CASE WHEN customer_row.id IS NOT NULL THEN customer_row.mobile ELSE NULL END,
    subtotal_value,
    settings_row.gst_percentage,
    gst_amount_value,
    total_after_redemption,
    investment_value,
    earned_points,
    applied_redeem,
    LOWER(COALESCE(_payment_mode, 'cash')),
    _created_by
  ) RETURNING id INTO bill_id;

  FOR item IN SELECT * FROM jsonb_array_elements(_items)
  LOOP
    SELECT * INTO product_row
    FROM public.products
    WHERE id = (item ->> 'product_id')::uuid
    LIMIT 1;

    qty := GREATEST(COALESCE((item ->> 'quantity')::INTEGER, 1), 1);
    line_total_value := ROUND((product_row.selling_price * qty)::numeric, 2);

    INSERT INTO public.bill_items (
      bill_id,
      product_id,
      product_name_snapshot,
      barcode_snapshot,
      quantity,
      purchase_price,
      selling_price,
      line_total
    ) VALUES (
      bill_id,
      product_row.id,
      product_row.name,
      product_row.barcode_value,
      qty,
      product_row.purchase_price,
      product_row.selling_price,
      line_total_value
    );
  END LOOP;

  IF customer_row.id IS NOT NULL THEN
    UPDATE public.customers
    SET total_spend = total_spend + total_after_redemption,
        visit_count = visit_count + 1,
        last_purchase_at = now(),
        updated_at = now()
    WHERE id = customer_row.id;

    IF applied_redeem > 0 THEN
      UPDATE public.customers
      SET loyalty_points = loyalty_points - applied_redeem,
          updated_at = now()
      WHERE id = customer_row.id
      RETURNING loyalty_points INTO balance_after_value;

      INSERT INTO public.points_ledger (
        customer_id,
        bill_id,
        entry_type,
        points_delta,
        balance_after,
        notes
      ) VALUES (
        customer_row.id,
        bill_id,
        'redeem',
        -applied_redeem,
        balance_after_value,
        'Redeemed during checkout'
      );
    END IF;

    IF earned_points > 0 THEN
      UPDATE public.customers
      SET loyalty_points = loyalty_points + earned_points,
          updated_at = now()
      WHERE id = customer_row.id
      RETURNING loyalty_points INTO balance_after_value;

      INSERT INTO public.points_ledger (
        customer_id,
        bill_id,
        entry_type,
        points_delta,
        balance_after,
        notes
      ) VALUES (
        customer_row.id,
        bill_id,
        'earn',
        earned_points,
        balance_after_value,
        'Earned from checkout'
      );
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'bill_id', bill_id,
    'subtotal', subtotal_value,
    'gst_amount', gst_amount_value,
    'total_amount', total_after_redemption,
    'points_earned', earned_points,
    'points_redeemed', applied_redeem
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.transfer_loyalty_points(
  _from_mobile TEXT,
  _to_mobile TEXT,
  _points INTEGER,
  _created_by UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  from_customer public.customers;
  to_customer public.customers;
  transfer_row public.point_transfers;
  from_balance INTEGER := 0;
  to_balance INTEGER := 0;
BEGIN
  IF _points IS NULL OR _points <= 0 THEN
    RAISE EXCEPTION 'Transfer points must be greater than zero';
  END IF;

  IF _from_mobile IS NULL OR _to_mobile IS NULL OR btrim(_from_mobile) = '' OR btrim(_to_mobile) = '' THEN
    RAISE EXCEPTION 'Both mobile numbers are required';
  END IF;

  IF btrim(_from_mobile) = btrim(_to_mobile) THEN
    RAISE EXCEPTION 'Source and destination mobile numbers must be different';
  END IF;

  from_customer := public.get_or_create_customer(_from_mobile);
  to_customer := public.get_or_create_customer(_to_mobile);

  IF from_customer.loyalty_points < _points THEN
    RAISE EXCEPTION 'Insufficient balance to transfer points';
  END IF;

  INSERT INTO public.point_transfers (from_customer_id, to_customer_id, points, created_by)
  VALUES (from_customer.id, to_customer.id, _points, _created_by)
  RETURNING * INTO transfer_row;

  UPDATE public.customers
  SET loyalty_points = loyalty_points - _points,
      updated_at = now()
  WHERE id = from_customer.id
  RETURNING loyalty_points INTO from_balance;

  UPDATE public.customers
  SET loyalty_points = loyalty_points + _points,
      updated_at = now()
  WHERE id = to_customer.id
  RETURNING loyalty_points INTO to_balance;

  INSERT INTO public.points_ledger (customer_id, transfer_id, entry_type, points_delta, balance_after, notes)
  VALUES (from_customer.id, transfer_row.id, 'transfer_out', -_points, from_balance, 'Transferred to another customer');

  INSERT INTO public.points_ledger (customer_id, transfer_id, entry_type, points_delta, balance_after, notes)
  VALUES (to_customer.id, transfer_row.id, 'transfer_in', _points, to_balance, 'Received from another customer');

  RETURN jsonb_build_object(
    'transfer_id', transfer_row.id,
    'from_mobile', from_customer.mobile,
    'to_mobile', to_customer.mobile,
    'points', _points,
    'from_balance', from_balance,
    'to_balance', to_balance
  );
END;
$$;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bill_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.point_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated users can view settings"
ON public.settings
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can view products"
ON public.products
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can create products"
ON public.products
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated users can update products"
ON public.products
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Authenticated users can delete products"
ON public.products
FOR DELETE
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can view customers"
ON public.customers
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can create customers"
ON public.customers
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated users can update customers"
ON public.customers
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Authenticated users can view bills"
ON public.bills
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can view bill items"
ON public.bill_items
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can view transfers"
ON public.point_transfers
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can view points ledger"
ON public.points_ledger
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can view sms logs"
ON public.sms_logs
FOR SELECT
TO authenticated
USING (true);

CREATE TRIGGER update_settings_updated_at
BEFORE UPDATE ON public.settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_products_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_customers_updated_at
BEFORE UPDATE ON public.customers
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.settings (store_name, store_address, store_phone, loyalty_percentage, gst_percentage, otp_expiry_minutes, ai_assistant_name)
SELECT 'XXXXXXXX', '', '', 2, 0, 10, 'Medibot'
WHERE NOT EXISTS (
  SELECT 1 FROM public.settings
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'settings'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.settings';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'products'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.products';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'customers'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.customers';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'bills'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.bills';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'bill_items'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.bill_items';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'sms_logs'
    ) THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.sms_logs';
    END IF;
  END IF;
END
$$;