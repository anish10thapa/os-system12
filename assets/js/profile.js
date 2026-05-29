// ============================================================
// AGENCY OS - PROFILE MODULE (Drag-and-Drop + Bypass Sync)
// ============================================================

const ProfileModule = {
  render() {
    const p = AppState.profile;
    return `
      <div class="page-header">
        <div>
          <h1>My Profile</h1>
          <p class="text-secondary text-sm">Manage your personal information and skills</p>
        </div>
      </div>

      <div class="grid gap-6" style="grid-template-columns: 1fr 2fr">
        <!-- Profile Card -->
        <div class="card" style="align-self: start; text-align: center">
          <div class="avatar-xl mb-4" id="avatar-dropzone" style="margin:0 auto; cursor:pointer; position:relative; overflow:hidden; border:2px dashed transparent; transition:0.2s" 
               ondragover="event.preventDefault(); this.style.borderColor='var(--primary)'"
               ondragleave="this.style.borderColor='transparent'"
               ondrop="ProfileModule.handleDrop(event)"
               onclick="document.getElementById('avatar-input').click()">
            ${p.avatar_url ? `<img src="${p.avatar_url}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">` : getInitials(p.full_name)}
            <div style="position:absolute; inset:0; background:rgba(0,0,0,0.6); border-radius:50%; display:flex; align-items:center; justify-content:center; opacity:0; transition:opacity 0.2s; color:#fff" onmouseover="this.style.opacity=1" onmouseout="this.style.opacity=0">
              ${icon('upload', 24)}
            </div>
          </div>
          <input type="file" id="avatar-input" style="display:none" accept="image/*" onchange="ProfileModule.handleFileUpload(event)">
          <div class="text-xs text-muted mb-4">Click or drag image to change avatar</div>
          
          <h2 class="font-semibold text-lg mb-1">${p.full_name}</h2>
          <p class="text-muted text-sm mb-4">@${p.login_id}</p>
          <span class="badge badge-primary mb-6">${p.role.replace('_', ' ').toUpperCase()}</span>
          
          <div style="text-align: left; margin-top: 24px; border-top: 1px solid var(--border-color); padding-top: 16px">
            <div class="flex-between mb-2">
              <span class="text-sm text-muted">Department</span>
              <span class="text-sm font-medium">${p.department || '—'}</span>
            </div>
            <div class="flex-between mb-2">
              <span class="text-sm text-muted">Joined</span>
              <span class="text-sm font-medium">${formatDate(p.joining_date || p.created_at || new Date())}</span>
            </div>
            <div class="flex-between">
              <span class="text-sm text-muted">Status</span>
              <span class="badge badge-success">${p.status || 'active'}</span>
            </div>
          </div>
        </div>

        <!-- Edit Form -->
        <div class="card">
          <h3 class="font-semibold mb-6">Edit Information</h3>
          <form onsubmit="ProfileModule.handleSave(event)">
            <div class="grid-2 gap-4 mb-4">
              <div class="input-group">
                <label>Full Name</label>
                <input type="text" id="prof-name" class="input" value="${p.full_name}" required>
              </div>
              <div class="input-group">
                <label>Username</label>
                <input type="text" id="prof-username" class="input" value="${p.username || p.login_id}" required>
              </div>
              <div class="input-group">
                <label>Department</label>
                <input type="text" id="prof-dept" class="input" value="${p.department || ''}">
              </div>
              <div class="input-group">
                <label>Avatar URL</label>
                <input type="url" id="prof-avatar" class="input" value="${p.avatar_url || ''}" placeholder="https://...">
              </div>
              <div class="input-group" style="grid-column: span 2">
                <label>Skills (comma separated)</label>
                <input type="text" id="prof-skills" class="input" value="${(p.skills || []).join(', ')}" placeholder="e.g. Design, React, Node.js">
              </div>
              <div class="input-group" style="grid-column: span 2">
                <label>Wallet Details (For Payments)</label>
                <textarea id="prof-wallet" class="textarea" placeholder="Bank account, PayPal, or Crypto address...">${p.wallet_details ? JSON.stringify(p.wallet_details) : ''}</textarea>
              </div>
            </div>
            
            <div class="flex justify-end gap-2 mt-6 pt-4" style="border-top:1px solid var(--border-color)">
              <button type="submit" class="btn btn-primary" id="btn-save-profile">Save Changes</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  async init() {
    // Rendered with AppState.profile automatically
  },

  handleDrop(e) {
    e.preventDefault();
    e.currentTarget.style.borderColor = 'transparent';
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      this.uploadAvatar(file);
    }
  },

  handleFileUpload(e) {
    const file = e.target.files[0];
    if (file) {
      this.uploadAvatar(file);
    }
  },

  async uploadAvatar(file) {
    showToast('Uploading avatar...', 'info');
    try {
      // Convert file to base64 data URL (no storage bucket needed)
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      document.getElementById('prof-avatar').value = dataUrl;
      await this.saveUpdates({ avatar_url: dataUrl });
      showToast('Avatar updated!', 'success');
    } catch (err) {
      showToast(`Upload failed: ${err.message}`, 'error');
    }
  },

  async handleSave(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-save-profile');
    btn.disabled = true;
    btn.textContent = 'Saving...';

    const updates = {
      full_name: document.getElementById('prof-name').value,
      username: document.getElementById('prof-username').value,
      department: document.getElementById('prof-dept').value,
      avatar_url: document.getElementById('prof-avatar').value,
      skills: document.getElementById('prof-skills').value.split(',').map(s => s.trim()).filter(Boolean),
    };

    const walletStr = document.getElementById('prof-wallet').value;
    if (walletStr) {
      try { updates.wallet_details = JSON.parse(walletStr); } 
      catch { updates.wallet_details = { text: walletStr }; }
    } else {
      updates.wallet_details = {};
    }

    try {
      await this.saveUpdates(updates);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Changes';
    }
  },

  async saveUpdates(updates) {
    const { data, error } = await supabase.from('profiles').update(updates).eq('id', AppState.user.id).select().single();
    if (error) throw error;
    AppState.profile = data;
    updateUserUI(data);
    showToast('Profile updated successfully', 'success');
    navigateTo('profile');
  }
};
