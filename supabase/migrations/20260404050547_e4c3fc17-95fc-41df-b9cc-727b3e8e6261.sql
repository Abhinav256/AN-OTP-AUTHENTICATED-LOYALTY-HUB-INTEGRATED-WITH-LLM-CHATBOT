
-- Create suppliers table
CREATE TABLE public.suppliers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view suppliers" ON public.suppliers FOR SELECT TO public USING (true);
CREATE POLICY "Anyone can insert suppliers" ON public.suppliers FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Anyone can update suppliers" ON public.suppliers FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Anyone can delete suppliers" ON public.suppliers FOR DELETE TO public USING (true);

-- Add supplier columns to products
ALTER TABLE public.products ADD COLUMN supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL;
ALTER TABLE public.products ADD COLUMN supplier_name TEXT DEFAULT '';

-- Add supplier columns to purchase_requisitions
ALTER TABLE public.purchase_requisitions ADD COLUMN supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL;
ALTER TABLE public.purchase_requisitions ADD COLUMN supplier_name TEXT DEFAULT '';

-- Create a function to deliver requisition and update stock
CREATE OR REPLACE FUNCTION public.deliver_requisition(_requisition_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  req_row public.purchase_requisitions;
BEGIN
  SELECT * INTO req_row FROM public.purchase_requisitions WHERE id = _requisition_id;
  
  IF req_row.id IS NULL THEN
    RAISE EXCEPTION 'Requisition not found';
  END IF;
  
  IF req_row.status <> 'ordered' THEN
    RAISE EXCEPTION 'Only ordered requisitions can be delivered';
  END IF;
  
  -- Update requisition status
  UPDATE public.purchase_requisitions SET status = 'delivered' WHERE id = _requisition_id;
  
  -- Add quantity to product stock
  IF req_row.product_id IS NOT NULL THEN
    UPDATE public.products 
    SET quantity = quantity + req_row.quantity, updated_at = now()
    WHERE id = req_row.product_id;
  END IF;
  
  RETURN jsonb_build_object('success', true, 'product_id', req_row.product_id, 'quantity_added', req_row.quantity);
END;
$$;
