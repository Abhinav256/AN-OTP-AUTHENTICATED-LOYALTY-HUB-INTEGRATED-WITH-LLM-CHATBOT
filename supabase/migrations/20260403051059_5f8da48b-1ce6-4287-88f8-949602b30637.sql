
CREATE TABLE public.purchase_requisitions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0,
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.purchase_requisitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view requisitions" ON public.purchase_requisitions FOR SELECT TO public USING (true);
CREATE POLICY "Anyone can insert requisitions" ON public.purchase_requisitions FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Anyone can update requisitions" ON public.purchase_requisitions FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Anyone can delete requisitions" ON public.purchase_requisitions FOR DELETE TO public USING (true);
