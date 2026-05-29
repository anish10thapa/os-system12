// ============================================================
// AGENCY OS - AUTHENTICATION MODULE
// ============================================================
// Custom password-based auth via the profiles table.
// Login is handled by index.html inline script.
// This file provides helper functions for app.html.

// Bypass check is deprecated — always returns false
const IS_BYPASS = () => false;

async function getCurrentUser() {
  const userId = localStorage.getItem('agency_user_id');
  if (!userId) return null;
  return { id: userId };
}

async function getCurrentProfile() {
  const userId = localStorage.getItem('agency_user_id');
  if (!userId) return null;

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data) {
      console.warn('Profile fetch failed:', error?.message);
      localStorage.removeItem('agency_user_id');
      localStorage.removeItem('agency_role');
      return null;
    }
    return data;
  } catch (err) {
    console.error('getCurrentProfile error:', err);
    localStorage.removeItem('agency_user_id');
    localStorage.removeItem('agency_role');
    return null;
  }
}

async function logout() {
  const userId = localStorage.getItem('agency_user_id');
  if (userId && supabase) {
    try {
      await supabase.from('audit_logs').insert({
        user_id: userId,
        action: 'logout',
        entity_type: 'auth',
        after_state: { timestamp: new Date().toISOString() }
      });
    } catch (e) { /* ignore */ }
  }

  localStorage.removeItem('agency_user_id');
  localStorage.removeItem('agency_role');
  window.location.href = 'index.html';
}

async function requireAuth() {
  const userId = localStorage.getItem('agency_user_id');
  if (!userId) {
    window.location.href = 'index.html';
    return null;
  }
  return { user: { id: userId } };
}

// Create user (Super Admin function)
async function createUser(loginId, password, fullName, role = 'member') {
  const newUserId = crypto.randomUUID();

  const { data, error } = await supabase.from('profiles').insert({
    id: newUserId,
    login_id: loginId,
    full_name: fullName,
    role: role,
    password: password,
    status: 'active'
  }).select().single();

  if (error) {
    if (error.code === '23505') throw new Error('A user with this Login ID already exists.');
    throw error;
  }

  return { user: { id: newUserId }, profile: data };
}
