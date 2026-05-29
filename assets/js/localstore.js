// ============================================================
// AGENCY OS - LOCAL DATA STORE (Reactive localStorage + BroadcastChannel)
// Provides full CRUD for bypass mode and cross-tab sync
// ============================================================

const LocalStore = {
  _prefix: 'agency_ls_',
  _listeners: {},
  _channel: null,

  init() {
    this.seed();
    this.initBroadcast();
  },

  // ---- CORE CRUD ----
  get(table) {
    try {
      const raw = localStorage.getItem(this._prefix + table);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  },

  set(table, data) {
    localStorage.setItem(this._prefix + table, JSON.stringify(data));
    this._notify(table, 'set', data);
    this._broadcast(table, 'set', data);
  },

  insert(table, record) {
    const data = this.get(table);
    if (!record.id) record.id = this._uuid();
    if (!record.created_at) record.created_at = new Date().toISOString();
    data.unshift(record); // newest first
    this.set(table, data);
    return record;
  },

  update(table, id, changes) {
    const data = this.get(table);
    const idx = data.findIndex(r => r.id === id);
    if (idx === -1) return null;
    data[idx] = { ...data[idx], ...changes, updated_at: new Date().toISOString() };
    this.set(table, data);
    return data[idx];
  },

  delete(table, id) {
    let data = this.get(table);
    data = data.filter(r => r.id !== id);
    this.set(table, data);
  },

  find(table, id) {
    return this.get(table).find(r => r.id === id) || null;
  },

  query(table, filterFn) {
    return this.get(table).filter(filterFn);
  },

  count(table, filterFn) {
    if (!filterFn) return this.get(table).length;
    return this.get(table).filter(filterFn).length;
  },

  upsert(table, record, uniqueKey = 'id') {
    const data = this.get(table);
    const idx = data.findIndex(r => r[uniqueKey] === record[uniqueKey]);
    if (idx >= 0) {
      data[idx] = { ...data[idx], ...record, updated_at: new Date().toISOString() };
    } else {
      if (!record.id) record.id = this._uuid();
      if (!record.created_at) record.created_at = new Date().toISOString();
      data.unshift(record);
    }
    this.set(table, data);
    return record;
  },

  // ---- PUB/SUB ----
  subscribe(table, callback) {
    if (!this._listeners[table]) this._listeners[table] = [];
    this._listeners[table].push(callback);
    // Return unsubscribe function
    return () => {
      this._listeners[table] = this._listeners[table].filter(cb => cb !== callback);
    };
  },

  _notify(table, action, data) {
    if (this._listeners[table]) {
      this._listeners[table].forEach(cb => {
        try { cb(data, action); } catch(e) { console.warn('LocalStore listener error:', e); }
      });
    }
    // Wildcard listeners
    if (this._listeners['*']) {
      this._listeners['*'].forEach(cb => {
        try { cb(data, action, table); } catch(e) {}
      });
    }
  },

  // ---- BROADCAST CHANNEL (cross-tab sync) ----
  initBroadcast() {
    try {
      this._channel = new BroadcastChannel('agency_os_sync');
      this._channel.onmessage = (event) => {
        const { table, action, data } = event.data;
        if (table && data) {
          // Write directly without broadcasting again
          localStorage.setItem(this._prefix + table, JSON.stringify(data));
          this._notify(table, action, data);
        }
      };
    } catch(e) {
      console.warn('BroadcastChannel not supported:', e);
    }
  },

  _broadcast(table, action, data) {
    if (this._channel) {
      try {
        this._channel.postMessage({ table, action, data });
      } catch(e) {}
    }
  },

  // ---- UUID GENERATOR ----
  _uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  },

  // ---- AUDIT LOGGING ----
  logAudit(action, entityType, entityId, afterState) {
    this.insert('audit_logs', {
      user_id: 'super_admin_bypass',
      action,
      entity_type: entityType,
      entity_id: entityId || null,
      after_state: afterState || {},
      profiles: { full_name: 'Anish Thapa' }
    });
  },

  // ============================================================
  // SEED DATA — Pre-populate for demo/bypass mode
  // ============================================================
  seed() {
    if (localStorage.getItem('agency_ls_seeded') === 'v3') return;
    this.reset(); // Force clear old mock data

    const now = new Date();
    const monthStr = (offset = 0) => {
      const d = new Date(now);
      d.setMonth(d.getMonth() - offset);
      return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    };
    const dateStr = (offset = 0) => {
      const d = new Date(now);
      d.setDate(d.getDate() - offset);
      return d.toISOString().split('T')[0];
    };
    const dateTime = (offset = 0, hours = 10) => {
      const d = new Date(now);
      d.setDate(d.getDate() + offset);
      d.setHours(hours, 0, 0, 0);
      return d.toISOString();
    };

    // -- Members --
    const members = [
      { id: 'super_admin_bypass', login_id: 'Anish@Thapa', full_name: 'Anish Thapa', role: 'super_admin', status: 'active', department: 'Operations', avatar_url: null, skills: ['Management', 'Strategy', 'Development'], joining_date: '2024-01-01T00:00:00Z', theme_preference: 'dark', accent_color: '#6C5CE7', wallet_details: {} },
      { id: 'm1', login_id: 'Raj@Kumar', full_name: 'Raj Kumar', role: 'admin', status: 'active', department: 'Engineering', avatar_url: null, skills: ['React', 'Node.js', 'AWS'], joining_date: '2024-03-15T00:00:00Z' },
      { id: 'm2', login_id: 'Sara@Chen', full_name: 'Sara Chen', role: 'member', status: 'active', department: 'Design', avatar_url: null, skills: ['UI/UX', 'Figma', 'Illustration'], joining_date: '2024-06-01T00:00:00Z' },
      { id: 'm3', login_id: 'Alex@Rivera', full_name: 'Alex Rivera', role: 'member', status: 'active', department: 'Marketing', avatar_url: null, skills: ['SEO', 'Content', 'Analytics'], joining_date: '2024-08-20T00:00:00Z' },
      { id: 'm4', login_id: 'Maya@Patel', full_name: 'Maya Patel', role: 'member', status: 'active', department: 'Engineering', avatar_url: null, skills: ['Python', 'ML', 'Data Science'], joining_date: '2025-01-10T00:00:00Z' }
    ];
    this.set('profiles', members);

    // -- Empty Data Stores --
    this.set('tasks', []);
    this.set('task_assignments', []);
    this.set('finance_income', []);
    this.set('finance_expenses', []);
    this.set('finance_distributions', []);
    this.set('member_earnings', []);
    this.set('chat_rooms', [{ id: 'room-global', name: 'Agency Global Chat', type: 'global', created_by: 'super_admin_bypass' }]);
    this.set('chat_messages', []);
    this.set('meetings', []);
    this.set('notices', []);
    this.set('notifications', []);
    this.set('audit_logs', []);
    
    // -- Settings --
    this.set('system_settings', [{
      id: 'sys1',
      default_task_points: 10,
      late_penalty_per_hour: 1,
      auto_delete_days: 3,
      max_upload_mb: 500,
    }]);

    localStorage.setItem('agency_ls_seeded', 'v3');
    console.log('✅ LocalStore: Data initialized (v3)');
  },

  // Reset all data
  reset() {
    const keys = Object.keys(localStorage).filter(k => k.startsWith(this._prefix));
    keys.forEach(k => localStorage.removeItem(k));
    localStorage.removeItem('agency_ls_seeded');
  }
};
