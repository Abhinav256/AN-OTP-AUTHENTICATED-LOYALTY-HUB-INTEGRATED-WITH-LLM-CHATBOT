
-- 1. Drop otp_code column from sms_logs (OTP codes should never be in logs)
ALTER TABLE public.sms_logs DROP COLUMN IF EXISTS otp_code;

-- 2. Remove overly permissive customers INSERT/UPDATE policies
-- (SECURITY DEFINER functions handle all mutations, so direct access is unnecessary)
DROP POLICY IF EXISTS "Anyone can create customers" ON public.customers;
DROP POLICY IF EXISTS "Anyone can update customers" ON public.customers;
