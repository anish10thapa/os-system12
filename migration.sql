-- ============================================================
-- MIGRATION: REMOVE SUPABASE AUTH & ENABLE CUSTOM LOGIN
-- ============================================================

-- 1. Remove the foreign key constraint that forces profiles to rely on auth.users
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;

-- 2. Ensure the ID column defaults to a new UUID if we don't provide one
ALTER TABLE public.profiles ALTER COLUMN id SET DEFAULT uuid_generate_v4();

-- 3. Add the password column
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS password TEXT;

-- 4. Disable Row Level Security (RLS) on all tables
-- Since we are not using Supabase Auth, the client connects anonymously.
-- The UI will still enforce role checks, but the database will accept anonymous queries.
ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_assignments DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_submissions DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_income DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_expenses DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_distributions DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_earnings DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_rooms DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_room_members DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_read_receipts DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_participants DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_notes DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_archives DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.rtc_signals DISABLE ROW LEVEL SECURITY;

-- Done! You can now use the Agency OS without Supabase Auth emails or rate limits!
