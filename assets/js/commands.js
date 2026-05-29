// ============================================================
// AGENCY OS - COMMAND PALETTE (Ctrl+K)
// ============================================================

const CommandPalette = {
  commands: [],

  init() {
    this.buildCommands();
    const input = document.getElementById('command-input');
    input?.addEventListener('input', debounce((e) => this.search(e.target.value), 150));
    input?.addEventListener('keydown', (e) => this.handleKey(e));
  },

  buildCommands() {
    this.commands = [
      { label: 'Go to Dashboard', action: () => navigateTo('dashboard'), category: 'Navigation', icon: 'dashboard' },
      { label: 'Go to Tasks', action: () => navigateTo('tasks'), category: 'Navigation', icon: 'tasks' },
      { label: 'Go to Finance', action: () => navigateTo('finance'), category: 'Navigation', icon: 'finance' },
      { label: 'Go to Chat', action: () => navigateTo('chat'), category: 'Navigation', icon: 'chat' },
      { label: 'Go to Meetings', action: () => navigateTo('meetings'), category: 'Navigation', icon: 'meetings' },
      { label: 'Go to Analytics', action: () => navigateTo('analytics'), category: 'Navigation', icon: 'analytics' },
      { label: 'Go to Profile', action: () => navigateTo('profile'), category: 'Navigation', icon: 'profile' },
      { label: 'Go to Settings', action: () => navigateTo('settings'), category: 'Navigation', icon: 'settings' },
      { label: 'Toggle Theme', action: () => ThemeEngine.toggle(), category: 'Actions', icon: 'moon' },
      { label: 'Sign Out', action: () => logout(), category: 'Actions', icon: 'logout' },
    ];

    if (AppState.role === 'super_admin' || AppState.role === 'admin') {
      this.commands.push(
        { label: 'Go to Members', action: () => navigateTo('members'), category: 'Navigation', icon: 'members' },
        { label: 'Create New Task', action: () => { navigateTo('tasks'); setTimeout(() => TasksModule.openCreateModal?.(), 300); }, category: 'Actions', icon: 'plus' },
      );
    }

    if (AppState.role === 'super_admin') {
      this.commands.push(
        { label: 'Go to Audit Logs', action: () => navigateTo('audit'), category: 'Navigation', icon: 'audit' },
      );
    }
  },

  search(query) {
    const results = document.getElementById('command-results');
    if (!results) return;

    const q = query.toLowerCase().trim();
    const filtered = q ? this.commands.filter(c => c.label.toLowerCase().includes(q)) : this.commands;

    if (filtered.length === 0) {
      results.innerHTML = '<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:var(--fs-sm)">No results found</div>';
      return;
    }

    // Group by category
    const groups = {};
    filtered.forEach(cmd => {
      if (!groups[cmd.category]) groups[cmd.category] = [];
      groups[cmd.category].push(cmd);
    });

    let html = '';
    Object.entries(groups).forEach(([category, cmds]) => {
      html += `<div style="padding:4px 12px;font-size:10px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px">${category}</div>`;
      cmds.forEach((cmd, i) => {
        html += `
          <div class="command-item" data-index="${i}" onclick="CommandPalette.execute(${this.commands.indexOf(cmd)})">
            <span style="width:16px;height:16px;color:var(--text-muted)">${Icons[cmd.icon] || ''}</span>
            <span>${cmd.label}</span>
          </div>
        `;
      });
    });

    results.innerHTML = html;
  },

  execute(index) {
    const cmd = this.commands[index];
    if (cmd) {
      cmd.action();
      closeCommandPalette();
    }
  },

  handleKey(e) {
    if (e.key === 'Escape') {
      closeCommandPalette();
    }
    if (e.key === 'Enter') {
      const first = document.querySelector('.command-item');
      first?.click();
    }
  }
};

function openCommandPalette() {
  const overlay = document.getElementById('command-palette-overlay');
  overlay.classList.add('active');
  const input = document.getElementById('command-input');
  input.value = '';
  input.focus();
  CommandPalette.init();
  CommandPalette.search('');
}

function closeCommandPalette() {
  document.getElementById('command-palette-overlay')?.classList.remove('active');
}

document.getElementById('command-palette-overlay')?.addEventListener('click', (e) => {
  if (e.target.id === 'command-palette-overlay') closeCommandPalette();
});
