-- ============================================================
-- AGENCY MANAGEMENT SYSTEM - SUPABASE DATABASE SCHEMA
-- Run this in Supabase SQL Editor
-- ============================================================

-- WARNING: IF YOU ARE RE-RUNNING THIS ON AN EXISTING DATABASE AND 
-- GETTING "column does not exist" ERRORS, THIS WILL
-- WIPE YOUR OLD SCHEMA AND START FRESH:

DROP TABLE IF EXISTS rtc_signals CASCADE;
DROP TABLE IF EXISTS file_archives CASCADE;
DROP TABLE IF EXISTS notices CASCADE;
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS meeting_notes CASCADE;
DROP TABLE IF EXISTS meeting_participants CASCADE;
DROP TABLE IF EXISTS meetings CASCADE;
DROP TABLE IF EXISTS chat_read_receipts CASCADE;
DROP TABLE IF EXISTS chat_messages CASCADE;
DROP TABLE IF EXISTS chat_room_members CASCADE;
DROP TABLE IF EXISTS chat_rooms CASCADE;
DROP TABLE IF EXISTS member_earnings CASCADE;
DROP TABLE IF EXISTS finance_distributions CASCADE;
DROP TABLE IF EXISTS finance_expenses CASCADE;
DROP TABLE IF EXISTS finance_income CASCADE;
DROP TABLE IF EXISTS task_submissions CASCADE;
DROP TABLE IF EXISTS task_assignments CASCADE;
DROP TABLE IF EXISTS tasks CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;


-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. PROFILES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  login_id TEXT UNIQUE NOT NULL,
  password TEXT,
  full_name TEXT NOT NULL DEFAULT '',
  username TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('super_admin', 'admin', 'member')),
  avatar_url TEXT,
  department TEXT,
  skills TEXT[] DEFAULT '{}',
  joining_date TIMESTAMPTZ DEFAULT NOW(),
  assigned_manager UUID REFERENCES profiles(id),
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  wallet_details JSONB DEFAULT '{}',
  theme_preference TEXT DEFAULT 'dark',
  accent_color TEXT DEFAULT '#6C5CE7',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 2. TASKS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  description TEXT,
  task_type TEXT NOT NULL DEFAULT 'one_time' CHECK (task_type IN ('one_time', 'two_time', 'weekly')),
  priority TEXT DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  category TEXT,
  deadline TIMESTAMPTZ,
  points INTEGER DEFAULT 0,
  required_proof BOOLEAN DEFAULT FALSE,
  required_file_types TEXT[] DEFAULT '{}',
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'submitted', 'approved', 'rejected', 'revision')),
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 3. TASK ASSIGNMENTS (many-to-many)
-- ============================================================
CREATE TABLE IF NOT EXISTS task_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'submitted', 'approved', 'rejected', 'revision')),
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES profiles(id),
  review_comment TEXT,
  points_earned INTEGER DEFAULT 0,
  late_penalty INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(task_id, member_id)
);

-- ============================================================
-- 4. TASK SUBMISSIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS task_submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assignment_id UUID NOT NULL REFERENCES task_assignments(id) ON DELETE CASCADE,
  description TEXT,
  file_urls TEXT[] DEFAULT '{}',
  file_names TEXT[] DEFAULT '{}',
  file_types TEXT[] DEFAULT '{}',
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  is_resubmission BOOLEAN DEFAULT FALSE
);

-- ============================================================
-- 5. FINANCE - INCOME
-- ============================================================
CREATE TABLE IF NOT EXISTS finance_income (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  category TEXT NOT NULL CHECK (category IN ('client_payment', 'project_revenue', 'bonus', 'other')),
  description TEXT,
  date DATE DEFAULT CURRENT_DATE,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 6. FINANCE - EXPENSES
-- ============================================================
CREATE TABLE IF NOT EXISTS finance_expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  category TEXT NOT NULL CHECK (category IN ('salary', 'subscription', 'marketing', 'misc')),
  description TEXT,
  date DATE DEFAULT CURRENT_DATE,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 7. FINANCE - DISTRIBUTIONS (monthly snapshots)
-- ============================================================
CREATE TABLE IF NOT EXISTS finance_distributions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  period TEXT NOT NULL, -- e.g. '2026-05'
  total_income DECIMAL(12,2) DEFAULT 0,
  total_expenses DECIMAL(12,2) DEFAULT 0,
  net_profit DECIMAL(12,2) DEFAULT 0,
  member_pool DECIMAL(12,2) DEFAULT 0,       -- 50%
  super_admin_salary DECIMAL(12,2) DEFAULT 0, -- 20%
  expense_reserve DECIMAL(12,2) DEFAULT 0,    -- 10%
  backup_fund DECIMAL(12,2) DEFAULT 0,        -- 20%
  distribution_data JSONB DEFAULT '[]',        -- per-member breakdown
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 8. MEMBER EARNINGS
-- ============================================================
CREATE TABLE IF NOT EXISTS member_earnings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  member_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  period TEXT NOT NULL, -- e.g. '2026-05'
  total_points INTEGER DEFAULT 0,
  salary DECIMAL(12,2) DEFAULT 0,
  bonus DECIMAL(12,2) DEFAULT 0,
  deductions DECIMAL(12,2) DEFAULT 0,
  net_earnings DECIMAL(12,2) DEFAULT 0,
  paid BOOLEAN DEFAULT FALSE,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 9. CHAT ROOMS
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_rooms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT,
  type TEXT NOT NULL CHECK (type IN ('private', 'global')),
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 10. CHAT ROOM MEMBERS
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_room_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(room_id, user_id)
);

-- ============================================================
-- 11. CHAT MESSAGES
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES profiles(id),
  content TEXT,
  message_type TEXT DEFAULT 'text' CHECK (message_type IN ('text', 'file', 'media', 'voice', 'system')),
  file_url TEXT,
  file_name TEXT,
  reply_to UUID REFERENCES chat_messages(id),
  is_pinned BOOLEAN DEFAULT FALSE,
  is_edited BOOLEAN DEFAULT FALSE,
  is_deleted BOOLEAN DEFAULT FALSE,
  reactions JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 12. CHAT READ RECEIPTS
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_read_receipts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  last_read_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(room_id, user_id)
);

-- ============================================================
-- 13. MEETINGS
-- ============================================================
CREATE TABLE IF NOT EXISTS meetings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  description TEXT,
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER DEFAULT 60,
  meeting_type TEXT DEFAULT 'video' CHECK (meeting_type IN ('video', 'audio')),
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'ended', 'cancelled')),
  join_code TEXT UNIQUE DEFAULT encode(gen_random_bytes(4), 'hex'),
  waiting_room BOOLEAN DEFAULT TRUE,
  recording_url TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 14. MEETING PARTICIPANTS
-- ============================================================
CREATE TABLE IF NOT EXISTS meeting_participants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  meeting_id UUID NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rsvp TEXT DEFAULT 'pending' CHECK (rsvp IN ('pending', 'accepted', 'declined')),
  attended BOOLEAN DEFAULT FALSE,
  joined_at TIMESTAMPTZ,
  left_at TIMESTAMPTZ,
  UNIQUE(meeting_id, user_id)
);

-- ============================================================
-- 15. MEETING NOTES
-- ============================================================
CREATE TABLE IF NOT EXISTS meeting_notes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  meeting_id UUID NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id),
  content TEXT NOT NULL,
  is_highlight BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 16. NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL, -- 'task', 'finance', 'chat', 'meeting', 'system'
  title TEXT NOT NULL,
  message TEXT,
  link TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 17. AUDIT LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id),
  action TEXT NOT NULL,
  entity_type TEXT, -- 'task', 'finance', 'user', 'meeting', etc.
  entity_id UUID,
  before_state JSONB,
  after_state JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 18. NOTICES / ANNOUNCEMENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS notices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  priority TEXT DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  created_by UUID REFERENCES profiles(id),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 19. FILE ARCHIVES
-- ============================================================
CREATE TABLE IF NOT EXISTS file_archives (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  original_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size BIGINT DEFAULT 0,
  uploaded_by UUID REFERENCES profiles(id),
  archived_at TIMESTAMPTZ DEFAULT NOW(),
  restore_deadline TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '3 days'),
  status TEXT DEFAULT 'archived' CHECK (status IN ('archived', 'restored', 'deleted'))
);

-- ============================================================
-- 20. WEBRTC SIGNALING (for meetings)
-- ============================================================
CREATE TABLE IF NOT EXISTS rtc_signals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  meeting_id UUID NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  from_user UUID NOT NULL REFERENCES profiles(id),
  to_user UUID REFERENCES profiles(id),
  signal_type TEXT NOT NULL CHECK (signal_type IN ('offer', 'answer', 'ice_candidate', 'join', 'leave')),
  payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_created_by ON tasks(created_by);
CREATE INDEX IF NOT EXISTS idx_task_assignments_member ON task_assignments(member_id);
CREATE INDEX IF NOT EXISTS idx_task_assignments_task ON task_assignments(task_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room ON chat_messages(room_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender ON chat_messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_member_earnings_member ON member_earnings(member_id);
CREATE INDEX IF NOT EXISTS idx_finance_income_date ON finance_income(date);
CREATE INDEX IF NOT EXISTS idx_finance_expenses_date ON finance_expenses(date);
CREATE INDEX IF NOT EXISTS idx_rtc_signals_meeting ON rtc_signals(meeting_id);

-- ============================================================
-- FUNCTIONS
-- ============================================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at
DO $$
DECLARE
  t TEXT;
BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'profiles', 'tasks', 'task_assignments', 
    'finance_income', 'finance_expenses',
    'chat_messages', 'meetings'
  ])
  LOOP
    EXECUTE format('
      DROP TRIGGER IF EXISTS trigger_update_%I ON %I;
      CREATE TRIGGER trigger_update_%I
      BEFORE UPDATE ON %I
      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
    ', t, t, t, t);
  END LOOP;
END;
$$;

-- Calculate late penalty (-1 point per hour late)
CREATE OR REPLACE FUNCTION calculate_late_penalty(p_deadline TIMESTAMPTZ, p_submitted_at TIMESTAMPTZ)
RETURNS INTEGER AS $$
BEGIN
  IF p_submitted_at IS NULL OR p_deadline IS NULL THEN
    RETURN 0;
  END IF;
  IF p_submitted_at <= p_deadline THEN
    RETURN 0;
  END IF;
  RETURN GREATEST(1, EXTRACT(EPOCH FROM (p_submitted_at - p_deadline)) / 3600)::INTEGER;
END;
$$ LANGUAGE plpgsql;

-- Calculate profit distribution
CREATE OR REPLACE FUNCTION calculate_distribution(p_period TEXT)
RETURNS JSONB AS $$
DECLARE
  v_income DECIMAL(12,2);
  v_expenses DECIMAL(12,2);
  v_net DECIMAL(12,2);
  v_member_pool DECIMAL(12,2);
  v_admin_salary DECIMAL(12,2);
  v_reserve DECIMAL(12,2);
  v_backup DECIMAL(12,2);
BEGIN
  SELECT COALESCE(SUM(amount), 0) INTO v_income
  FROM finance_income WHERE to_char(date, 'YYYY-MM') = p_period;
  
  SELECT COALESCE(SUM(amount), 0) INTO v_expenses
  FROM finance_expenses WHERE to_char(date, 'YYYY-MM') = p_period;
  
  v_net := v_income - v_expenses;
  
  IF v_net <= 0 THEN
    RETURN jsonb_build_object(
      'income', v_income, 'expenses', v_expenses,
      'net_profit', v_net, 'member_pool', 0,
      'super_admin_salary', 0, 'expense_reserve', 0, 'backup_fund', 0
    );
  END IF;
  
  v_member_pool := v_net * 0.50;
  v_admin_salary := v_net * 0.20;
  v_reserve := v_net * 0.10;
  v_backup := v_net * 0.20;
  
  RETURN jsonb_build_object(
    'income', v_income, 'expenses', v_expenses,
    'net_profit', v_net, 'member_pool', v_member_pool,
    'super_admin_salary', v_admin_salary,
    'expense_reserve', v_reserve, 'backup_fund', v_backup
  );
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- ENABLE REALTIME FOR KEY TABLES
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE task_assignments;
ALTER PUBLICATION supabase_realtime ADD TABLE rtc_signals;
ALTER PUBLICATION supabase_realtime ADD TABLE meetings;
ALTER PUBLICATION supabase_realtime ADD TABLE notices;

-- ============================================================
-- SEED: Create global chat room
-- ============================================================
INSERT INTO chat_rooms (id, name, type) 
VALUES ('00000000-0000-0000-0000-000000000001', 'Agency Global Chat', 'global')
ON CONFLICT DO NOTHING;
