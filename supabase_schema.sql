-- =========================================================
-- ZERO-CREDIT SUPABASE SCHEMA & POLICIES (v4.5)
-- Run this in your Supabase SQL Editor:
-- =========================================================

-- 1. Create licenses table
CREATE TABLE IF NOT EXISTS public.licenses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT,
  key TEXT UNIQUE NOT NULL,
  "expiresAt" BIGINT NOT NULL,
  "createdAt" BIGINT NOT NULL,
  "maxDevices" INTEGER DEFAULT 1 NOT NULL,
  "registeredDevices" TEXT[] DEFAULT ARRAY[]::TEXT[] NOT NULL
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.licenses ENABLE ROW LEVEL SECURITY;

-- 3. Policy: Allow Service Role full bypass (Default in Supabase)
-- 4. Policy: Allow authenticated admin users full access
DROP POLICY IF EXISTS "Allow all access to authenticated users" ON public.licenses;
CREATE POLICY "Allow all access to authenticated users"
  ON public.licenses
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 5. Policy: Allow anonymous validation & device registration (if using anon key)
DROP POLICY IF EXISTS "Allow read access to anon for validation" ON public.licenses;
CREATE POLICY "Allow read access to anon for validation"
  ON public.licenses
  FOR SELECT
  TO anon
  USING (true);

DROP POLICY IF EXISTS "Allow update access to anon for device registration" ON public.licenses;
CREATE POLICY "Allow update access to anon for device registration"
  ON public.licenses
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

-- =========================================================
-- ADMIN USER CREATION IN SUPABASE:
-- 1. Go to your Supabase Project Dashboard
-- 2. Click "Authentication" -> "Users" -> "Add User" -> "Create User"
-- 3. Enter Email: faisalahmed1928@gmail.com (or your chosen admin email)
-- 4. Set a strong password and confirm "Auto Confirm User"
-- 5. You can now login at https://your-site.vercel.app/admin
-- =========================================================
