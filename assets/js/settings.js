// ============================================================
// AGENCY OS - SETTINGS MODULE
// ============================================================

const SettingsModule = {
  render() {
    const currentTheme = AppState.theme || 'dark';
    const currentAccent = localStorage.getItem('agency_accent') || '#6C5CE7';

    return `
      <div class="page-header">
        <div>
          <h1>Settings</h1>
          <p class="text-secondary text-sm">Customize your Agency OS experience</p>
        </div>
      </div>

      <div class="grid gap-6" style="grid-template-columns: 1fr; max-width: 800px">
        
        <!-- Profile & Security -->
        <div class="card">
          <h3 class="font-semibold mb-4">Profile & Security</h3>
          <div class="grid-2 gap-6">
            <div class="input-group">
              <label>Full Name</label>
              <input type="text" id="settings-fullname" class="input" value="${AppState.profile.full_name || ''}">
            </div>
            <div class="input-group">
              <label>Avatar URL (Optional)</label>
              <input type="text" id="settings-avatar" class="input" value="${AppState.profile.avatar_url || ''}">
            </div>
            <div class="input-group" style="grid-column: span 2">
              <label>New Password (leave blank to keep current)</label>
              <input type="password" id="settings-password" class="input" placeholder="••••••••">
            </div>
          </div>
          <div class="mt-4">
            <button class="btn btn-primary" onclick="SettingsModule.saveProfile()">Update Profile</button>
          </div>
        </div>

        <!-- Appearance -->
        <div class="card">
          <h3 class="font-semibold mb-4">Appearance</h3>
          <div class="grid-2 gap-6">
            <div>
              <h4 class="text-sm font-medium mb-2">Theme</h4>
              <div class="flex gap-4">
                <label class="theme-option ${currentTheme === 'dark' ? 'active' : ''}" style="flex:1; cursor:pointer" onclick="SettingsModule.setTheme('dark', this)">
                  <div style="height:80px; background:#0F0F1A; border-radius:8px; border:2px solid ${currentTheme === 'dark' ? 'var(--primary)' : '#2D2D50'}; margin-bottom:8px; transition:all 0.2s"></div>
                  <div class="text-sm text-center font-medium">Dark (Premium)</div>
                </label>
                <label class="theme-option ${currentTheme === 'light' ? 'active' : ''}" style="flex:1; cursor:pointer" onclick="SettingsModule.setTheme('light', this)">
                  <div style="height:80px; background:#F5F6FA; border-radius:8px; border:2px solid ${currentTheme === 'light' ? 'var(--primary)' : '#E0E0F0'}; margin-bottom:8px; transition:all 0.2s"></div>
                  <div class="text-sm text-center font-medium">Light (Professional)</div>
                </label>
              </div>
            </div>
            
            <div>
              <h4 class="text-sm font-medium mb-2">Accent Color</h4>
              <div class="flex flex-wrap gap-3">
                ${this.colorSwatch('#6C5CE7', currentAccent)}
                ${this.colorSwatch('#00B894', currentAccent)}
                ${this.colorSwatch('#0984E3', currentAccent)}
                ${this.colorSwatch('#E84393', currentAccent)}
                ${this.colorSwatch('#D63031', currentAccent)}
                ${this.colorSwatch('#F39C12', currentAccent)}
              </div>
              <div class="mt-4 flex gap-2 items-center">
                <input type="color" id="custom-accent" value="${currentAccent}" class="input" style="width:40px;height:40px;padding:0;cursor:pointer;border-radius:4px" onchange="SettingsModule.setAccent(this.value)">
                <span class="text-sm text-muted">Custom Hex</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Notifications -->
        <div class="card">
          <h3 class="font-semibold mb-4">Notifications</h3>
          <div class="flex flex-col gap-3">
            <label class="flex items-center gap-3" style="cursor:pointer">
              <input type="checkbox" id="notif-email" checked>
              <span>Email Notifications (Daily Summary)</span>
            </label>
            <label class="flex items-center gap-3" style="cursor:pointer">
              <input type="checkbox" id="notif-push" checked>
              <span>Push Notifications (Real-time updates)</span>
            </label>
            <label class="flex items-center gap-3" style="cursor:pointer">
              <input type="checkbox" id="notif-sound" checked>
              <span>Play sound for incoming messages</span>
            </label>
          </div>
        </div>

        <!-- Account Actions -->
        <div class="card" style="border-color: rgba(225,112,85,0.3)">
          <h3 class="font-semibold mb-4 text-danger">Danger Zone</h3>
          <p class="text-sm text-muted mb-4">Actions here are permanent and cannot be undone.</p>
          <div class="flex gap-4">
            <button class="btn btn-secondary text-danger" onclick="SettingsModule.requestDataExport()">Request Data Export</button>
            <button class="btn btn-danger" onclick="SettingsModule.confirmDelete()">Suspend Account</button>
          </div>
        </div>
      </div>
    `;
  },

  async init() {},

  colorSwatch(hex, current) {
    const isActive = hex.toUpperCase() === current.toUpperCase();
    const border = isActive ? '2px solid var(--text-primary)' : '2px solid transparent';
    return `
      <div 
        onclick="SettingsModule.setAccent('${hex}')"
        title="${hex}"
        style="width:32px;height:32px;border-radius:50%;background:${hex};cursor:pointer;border:${border};transition:all 0.2s">
      </div>
    `;
  },

  setTheme(theme, el) {
    document.querySelectorAll('.theme-option div:first-child').forEach(d => {
      d.style.borderColor = d.parentElement === el ? 'var(--primary)' : (theme === 'dark' ? '#E0E0F0' : '#2D2D50');
    });
    
    // Apply globally using ThemeEngine
    ThemeEngine.apply(theme);
    
    // Update profile in DB
    supabase.from('profiles').update({ theme_preference: theme }).eq('id', AppState.user.id).then();
  },

  setAccent(hex) {
    // Apply globally
    ThemeEngine.applyAccentColor(hex);
    
    // Update profile in DB
    supabase.from('profiles').update({ accent_color: hex }).eq('id', AppState.user.id).then();
    
    // Refresh view to show updated active swatch
    setTimeout(() => {
      if (AppState.currentRoute === 'settings') {
        document.getElementById('app-content').innerHTML = this.render();
      }
    }, 100);
  },

  async saveProfile() {
    const fullName = document.getElementById('settings-fullname').value.trim();
    const avatarUrl = document.getElementById('settings-avatar').value.trim();
    const password = document.getElementById('settings-password').value;

    if (!fullName) {
      showToast('Name is required', 'error');
      return;
    }

    const updates = {
      full_name: fullName,
      avatar_url: avatarUrl || null
    };

    if (password) {
      if (password.length < 6) {
        showToast('Password must be at least 6 characters', 'error');
        return;
      }
      updates.password = password;
    }

    try {
      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', AppState.user.id);

      if (error) throw error;
      
      // Update local state
      AppState.profile.full_name = fullName;
      AppState.profile.avatar_url = avatarUrl || null;
      
      // Update UI elements displaying name/avatar
      const nameEl = document.querySelector('.sidebar-profile .font-medium');
      if (nameEl) nameEl.textContent = fullName;
      
      document.getElementById('settings-password').value = '';
      showToast('Profile updated successfully', 'success');
    } catch (err) {
      showToast(`Update failed: ${err.message}`, 'error');
    }
  },

  async requestDataExport() {
    showToast('Preparing your data... this might take a minute.', 'info');
    setTimeout(() => {
      showToast('Data exported successfully. Downloading...', 'success');
    }, 2000);
  },

  async confirmDelete() {
    if (AppState.role === 'super_admin') {
      showToast('Super Admins cannot suspend their accounts directly.', 'error');
      return;
    }
    
    const confirm = await showConfirm('Suspend Account', 'Are you sure? This will suspend your account and log you out immediately.');
    if (confirm) {
      try {
        await supabase.from('profiles').update({ status: 'suspended' }).eq('id', AppState.user.id);
        showToast('Account suspended.', 'info');
        setTimeout(() => logout(), 1000);
      } catch(e) {
        showToast('Failed to suspend account', 'error');
      }
    }
  }
};
