
-- Allow anon role to SELECT on all tables since app uses custom auth, not Supabase Auth
DROP POLICY "Authenticated users can view settings" ON public.settings;
CREATE POLICY "Anyone can view settings" ON public.settings FOR SELECT USING (true);

DROP POLICY "Authenticated users can view products" ON public.products;
CREATE POLICY "Anyone can view products" ON public.products FOR SELECT USING (true);

DROP POLICY "Authenticated users can view customers" ON public.customers;
CREATE POLICY "Anyone can view customers" ON public.customers FOR SELECT USING (true);

DROP POLICY "Authenticated users can view bills" ON public.bills;
CREATE POLICY "Anyone can view bills" ON public.bills FOR SELECT USING (true);

DROP POLICY "Authenticated users can view bill items" ON public.bill_items;
CREATE POLICY "Anyone can view bill items" ON public.bill_items FOR SELECT USING (true);

DROP POLICY "Authenticated users can view transfers" ON public.point_transfers;
CREATE POLICY "Anyone can view transfers" ON public.point_transfers FOR SELECT USING (true);

DROP POLICY "Authenticated users can view points ledger" ON public.points_ledger;
CREATE POLICY "Anyone can view points ledger" ON public.points_ledger FOR SELECT USING (true);

DROP POLICY "Authenticated users can view sms logs" ON public.sms_logs;
CREATE POLICY "Anyone can view sms logs" ON public.sms_logs FOR SELECT USING (true);

-- Also fix INSERT/UPDATE policies for settings to allow anon
DROP POLICY "Authenticated users can insert settings" ON public.settings;
CREATE POLICY "Anyone can insert settings" ON public.settings FOR INSERT WITH CHECK (true);

DROP POLICY "Authenticated users can update settings" ON public.settings;
CREATE POLICY "Anyone can update settings" ON public.settings FOR UPDATE USING (true) WITH CHECK (true);

-- Fix customer INSERT/UPDATE for anon
DROP POLICY "Authenticated users can create customers" ON public.customers;
CREATE POLICY "Anyone can create customers" ON public.customers FOR INSERT WITH CHECK (true);

DROP POLICY "Authenticated users can update customers" ON public.customers;
CREATE POLICY "Anyone can update customers" ON public.customers FOR UPDATE USING (true) WITH CHECK (true);

-- Fix product CRUD for anon
DROP POLICY "Authenticated users can create products" ON public.products;
CREATE POLICY "Anyone can create products" ON public.products FOR INSERT WITH CHECK (true);

DROP POLICY "Authenticated users can update products" ON public.products;
CREATE POLICY "Anyone can update products" ON public.products FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY "Authenticated users can delete products" ON public.products;
CREATE POLICY "Anyone can delete products" ON public.products FOR DELETE USING (true);
