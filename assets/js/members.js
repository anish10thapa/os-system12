// ============================================================
// AGENCY OS - MEMBERS MODULE (Bypass-mode Ready)
// ============================================================

const MembersModule = {
  data: { members: [] },
  _subs: [],

  render() {
    return `
      <div class="page-header">
        <div>
          <h1>Team Members</h1>
          <p class="text-secondary text-sm">Manage roles, departments, and member access</p>
        </div>
        <div class="actions">
          <div class="topbar-search">
            <span style="width:14px;height:14px">${icon('search', 14)}</span>
            <input type="text" id="member-search" placeholder="Search members..." style="background:transparent;border:none;font-size:var(--fs-sm);width:150px" onkeyup="MembersModule.filterMembers(this.value)">
          </div>
          ${AppState.role === 'super_admin' ? `
            <button class="btn btn-primary" onclick="MembersModule.openAddModal()">${icon('plus', 16)} Add Member</button>
          ` : ''}
        </div>
      </div>

      <div class="card p-0">
        <div class="table-container" style="border:none">
          <table>
            <thead>
              <tr>
                <th>Member</th>
                <th>Role</th>
                <th>Department</th>
                <th>Status</th>
                <th>Joined</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody id="members-table-body">
              <tr><td colspan="6" class="text-center p-4"><div class="loader"></div></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Add Member Modal -->
      <div class="modal-overlay" id="add-member-modal">
        <div class="modal" style="max-width:500px">
          <div class="modal-header">
            <h3 class="modal-title">Add New Member</h3>
            <button class="btn-icon" onclick="MembersModule.closeModal('add-member-modal')">${icon('close')}</button>
          </div>
          <form onsubmit="MembersModule.handleAdd(event)">
            <div class="grid-2 gap-4 mb-4">
              <div class="input-group">
                <label>Full Name</label>
                <input type="text" id="add-name" class="input" required>
              </div>
              <div class="input-group">
                <label>Login ID (Username)</label>
                <input type="text" id="add-login" class="input" required>
              </div>
              <div class="input-group">
                <label>Temporary Password</label>
                <input type="text" id="add-pass" class="input" value="Welcome123!" required>
              </div>
              <div class="input-group">
                <label>Role</label>
                <select id="add-role" class="select" required>
                  <option value="member">Member</option>
                  <option value="admin">Admin / Manager</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </div>
            </div>
            <p class="text-xs text-muted mb-6">Note: The user will log in using their Login ID and the temporary password.</p>
            <div class="flex justify-end gap-2">
              <button type="button" class="btn btn-secondary" onclick="MembersModule.closeModal('add-member-modal')">Cancel</button>
              <button type="submit" class="btn btn-primary" id="btn-add-member">Create Member</button>
            </div>
          </form>
        </div>
      </div>

      <!-- View Profile Modal -->
      <div class="modal-overlay" id="view-profile-modal">
        <div class="modal" style="max-width:400px; text-align:center">
          <div class="modal-header" style="border:none; padding-bottom:0">
            <button class="btn-icon ml-auto" onclick="MembersModule.closeModal('view-profile-modal')">${icon('close')}</button>
          </div>
          <div id="view-profile-content"></div>
        </div>
      </div>
    `;
  },

  async init() {
    this.setupRealtime();
    await this.loadMembers();
  },

  setupRealtime() {
    this._subs.forEach(unsub => unsub());
    this._subs = [];
    if (IS_BYPASS()) {
      this._subs.push(LocalStore.subscribe('profiles', () => { this.loadMembers(); }));
    }
  },

  async loadMembers() {
    try {
      if (IS_BYPASS()) {
        this.data.members = LocalStore.get('profiles').sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
      } else {
        const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
        if (error) throw error;
        this.data.members = data || [];
      }
    } catch (err) {
      console.error('loadMembers error:', err);
      showToast('Failed to load team members.', 'error');
      this.data.members = [];
    }
    this.renderTable();
  },

  renderTable() {
    const tbody = document.getElementById('members-table-body');
    if (!tbody) return;

    if (this.data.members.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center p-4 text-muted">No members found</td></tr>`;
      return;
    }

    tbody.innerHTML = this.data.members.map(m => `
      <tr class="member-row" style="animation: chartFadeIn 0.3s ease-out forwards">
        <td>
          <div class="flex gap-3 items-center">
            ${m.avatar_url 
              ? `<img src="${m.avatar_url}" class="avatar" style="width:32px;height:32px;border-radius:50%;object-fit:cover">` 
              : `<div class="avatar" style="width:32px;height:32px;font-size:12px">${getInitials(m.full_name)}</div>`}
            <div>
              <div class="font-semibold text-sm member-name">${m.full_name}</div>
              <div class="text-xs text-muted">@${m.login_id}</div>
            </div>
          </div>
        </td>
        <td><span class="badge badge-${m.role === 'super_admin' ? 'danger' : m.role === 'admin' ? 'warning' : 'info'}">${m.role.replace('_', ' ')}</span></td>
        <td><span class="text-sm">${m.department || '—'}</span></td>
        <td><span class="badge badge-${m.status === 'active' ? 'success' : 'danger'}">${m.status || 'active'}</span></td>
        <td><span class="text-sm">${formatDate(m.joining_date || m.created_at)}</span></td>
        <td class="text-right">
          <button class="btn btn-ghost btn-sm" onclick="MembersModule.viewProfile('${m.id}')">View</button>
          ${AppState.role === 'super_admin' && m.id !== AppState.user.id ? `
            <div class="dropdown" style="display:inline-block">
              <button class="btn-icon" onclick="this.nextElementSibling.classList.toggle('active')">${icon('menu', 16)}</button>
              <div class="dropdown-menu">
                <div class="dropdown-item" onclick="MembersModule.updateStatus('${m.id}', '${m.status === 'active' ? 'suspended' : 'active'}')">
                  ${m.status === 'active' ? 'Suspend' : 'Activate'}
                </div>
              </div>
            </div>
          ` : ''}
        </td>
      </tr>
    `).join('');
  },

  async viewProfile(id) {
    let member = (this.data.members || []).find(m => m.id === id);
    if (!member && typeof supabase !== 'undefined' && !IS_BYPASS()) {
      try {
        const { data } = await supabase.from('profiles').select('*').eq('id', id).single();
        member = data;
      } catch(err) {
        console.warn('Could not fetch profile:', err);
      }
    }
    if (!member) {
      showToast('Profile not found', 'error');
      return;
    }

    let modal = document.getElementById('view-profile-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'view-profile-modal';
      modal.className = 'modal-overlay';
      modal.innerHTML = `
        <div class="modal" style="max-width:400px; text-align:center">
          <div class="modal-header" style="border:none; padding-bottom:0">
            <button class="btn-icon ml-auto" onclick="document.getElementById('view-profile-modal').classList.remove('active')">${icon('close')}</button>
          </div>
          <div id="view-profile-content"></div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    const content = document.getElementById('view-profile-content');
    content.innerHTML = `
      <div class="flex-center mb-4">
        ${member.avatar_url 
          ? `<img src="${member.avatar_url}" style="width:96px;height:96px;border-radius:50%;object-fit:cover">` 
          : `<div class="avatar" style="width:96px;height:96px;font-size:32px">${getInitials(member.full_name)}</div>`}
      </div>
      <h3 class="font-semibold text-lg mb-1">${member.full_name}</h3>
      <p class="text-muted text-sm mb-3">@${member.login_id}</p>
      <span class="badge badge-${member.role === 'super_admin' ? 'danger' : member.role === 'admin' ? 'warning' : 'info'} mb-4">${member.role.replace('_', ' ').toUpperCase()}</span>
      
      <div style="text-align:left; border-top:1px solid var(--border-color); padding-top:16px; margin-top:8px">
        <div class="flex-between mb-2">
          <span class="text-sm text-muted">Department</span>
          <span class="text-sm font-medium">${member.department || '—'}</span>
        </div>
        <div class="flex-between mb-2">
          <span class="text-sm text-muted">Joined</span>
          <span class="text-sm font-medium">${formatDate(member.joining_date || member.created_at)}</span>
        </div>
        <div class="flex-between mb-2">
          <span class="text-sm text-muted">Status</span>
          <span class="badge badge-${member.status === 'active' ? 'success' : 'danger'}">${member.status || 'active'}</span>
        </div>
      </div>
      
      ${member.skills && member.skills.length > 0 ? `
        <div style="text-align:left; border-top:1px solid var(--border-color); padding-top:16px; margin-top:8px">
          <span class="text-sm text-muted block mb-2">Skills & Expertise</span>
          <div class="flex gap-2 flex-wrap">
            ${member.skills.map(s => `<span class="tag" style="background:var(--bg-hover)">${s}</span>`).join('')}
          </div>
        </div>
      ` : ''}
    `;

    document.getElementById('view-profile-modal').classList.add('active');
  },

  filterMembers(query) {
    const q = query.toLowerCase();
    document.querySelectorAll('.member-row').forEach(row => {
      const name = row.querySelector('.member-name').textContent.toLowerCase();
      row.style.display = name.includes(q) ? '' : 'none';
    });
  },

  openAddModal() {
    document.getElementById('add-member-modal').classList.add('active');
  },

  closeModal(id) {
    document.getElementById(id).classList.remove('active');
  },

  async handleAdd(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-add-member');
    btn.disabled = true;
    btn.textContent = 'Creating...';

    const name = document.getElementById('add-name').value;
    const login = document.getElementById('add-login').value;
    const pass = document.getElementById('add-pass').value;
    const role = document.getElementById('add-role').value;

    try {
      if (IS_BYPASS()) {
        LocalStore.insert('profiles', {
          login_id: login, full_name: name, role: role, status: 'active',
          theme_preference: 'dark', department: 'General', joining_date: new Date().toISOString()
        });
        LocalStore.logAudit('create_user', 'user', null, { login_id: login, role: role });
      } else {
        await createUser(login, pass, name, role);
        await supabase.from('audit_logs').insert({
          user_id: AppState.user.id, action: 'create_user', entity_type: 'user', after_state: { login_id: login, role: role }
        });
      }

      showToast('Member created successfully!', 'success');
      this.closeModal('add-member-modal');
      e.target.reset();
      if (!IS_BYPASS()) this.init();

    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Create Member';
    }
  },

  async updateStatus(id, newStatus) {
    if(!confirm(`Are you sure you want to ${newStatus === 'suspended' ? 'suspend' : 'activate'} this member?`)) return;

    try {
      if (IS_BYPASS()) {
        LocalStore.update('profiles', id, { status: newStatus });
        LocalStore.logAudit('update_user_status', 'user', id, { status: newStatus });
      } else {
        await supabase.from('profiles').update({ status: newStatus }).eq('id', id);
        await supabase.from('audit_logs').insert({
          user_id: AppState.user.id, action: 'update_user_status', entity_type: 'user', entity_id: id, after_state: { status: newStatus }
        });
      }
      showToast(`Member ${newStatus}`, 'success');
      if (!IS_BYPASS()) this.init();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
};

