
-- Allow authenticated users to insert and update settings
CREATE POLICY "Authenticated users can insert settings"
ON public.settings FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated users can update settings"
ON public.settings FOR UPDATE TO authenticated
USING (true) WITH CHECK (true);
