
-- Allow anon to insert SMS logs
CREATE POLICY "Anyone can insert sms logs" ON public.sms_logs FOR INSERT WITH CHECK (true);
