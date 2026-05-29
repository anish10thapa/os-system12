// ============================================================
// AGENCY OS - ROUTER (SPA-like page navigation)
// ============================================================

const Router = {
  pages: {},
  currentPage: null,

  register(name, { title, icon: iconName, render, onEnter, onLeave, roles }) {
    this.pages[name] = { title, icon: iconName, render, onEnter, onLeave, roles };
  },

  async navigateTo(page) {
    const pageDef = this.pages[page];
    if (!pageDef) {
      console.warn(`Page "${page}" not registered`);
      return;
    }

    // Check role access
    if (pageDef.roles && !pageDef.roles.includes(AppState.role)) {
      showToast('Access denied', 'error');
      return;
    }

    // Leave current page
    if (this.currentPage && this.pages[this.currentPage]?.onLeave) {
      this.pages[this.currentPage].onLeave();
    }

    // Update state
    this.currentPage = page;
    AppState.currentPage = page;
    AppState.currentRoute = page;

    // Update UI
    document.getElementById('topbar-title').textContent = pageDef.title;
    document.title = `Agency OS — ${pageDef.title}`;

    // Update nav active state
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.page === page);
    });

    // Render page
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="flex-center" style="min-height:200px"><div class="loader"></div></div>';

    try {
      if (pageDef.render) {
        const html = await pageDef.render();
        content.innerHTML = html;
      }
      if (pageDef.onEnter) {
        await pageDef.onEnter();
      }
    } catch (err) {
      console.error(`Error rendering page "${page}":`, err);
      content.innerHTML = `
        <div class="empty-state">
          <h3>Something went wrong</h3>
          <p>${err.message}</p>
          <button class="btn btn-primary mt-4" onclick="navigateTo('dashboard')">Go to Dashboard</button>
        </div>
      `;
    }

    // Update URL hash
    window.location.hash = page;
  },

  buildSidebar() {
    const nav = document.getElementById('sidebar-nav');
    if (!nav) return;

    const role = AppState.role;
    const sections = this.getSidebarSections(role);
    let html = '';

    sections.forEach(section => {
      html += `<div class="sidebar-section-title">${section.title}</div>`;
      section.items.forEach(item => {
        const badge = item.badge ? `<span class="nav-badge">${item.badge}</span>` : '';
        html += `
          <div class="nav-item" data-page="${item.page}" onclick="navigateTo('${item.page}')">
            ${icon(item.icon)}
            <span class="nav-text">${item.label}</span>
            ${badge}
          </div>
        `;
      });
    });

    // Logout at bottom
    html += `
      <div style="margin-top:auto;padding-top:var(--sp-4);border-top:1px solid var(--border-color)">
        <div class="nav-item" onclick="logout()" style="color:var(--danger)">
          ${icon('logout')}
          <span class="nav-text">Sign Out</span>
        </div>
      </div>
    `;

    nav.innerHTML = html;
  },

  getSidebarSections(role) {
    const common = [
      {
        title: 'Main',
        items: [
          { page: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
          { page: 'tasks', label: 'Tasks', icon: 'tasks' },
          { page: 'chat', label: 'Chat', icon: 'chat' },
          { page: 'calendar', label: 'Calendar', icon: 'calendar' },
          { page: 'meetings', label: 'Meetings', icon: 'meetings' },
        ]
      },
      {
        title: 'Insights',
        items: [
          { page: 'finance', label: 'Finance', icon: 'finance' },
          { page: 'analytics', label: 'Analytics', icon: 'analytics' },
        ]
      },
    ];

    if (role === 'super_admin' || role === 'admin') {
      common[0].items.splice(2, 0, { page: 'members', label: 'Members', icon: 'members' });
    }

    const personal = {
      title: 'Personal',
      items: [
        { page: 'profile', label: 'Profile', icon: 'profile' },
        { page: 'settings', label: 'Settings', icon: 'settings' },
      ]
    };

    if (role === 'super_admin') {
      personal.items.push({ page: 'audit', label: 'Audit Logs', icon: 'audit' });
    }

    common.push(personal);
    return common;
  }
};

// Global shortcut
function navigateTo(page) {
  Router.navigateTo(page);
}

// Handle browser back/forward
window.addEventListener('hashchange', () => {
  const page = window.location.hash.replace('#', '') || 'dashboard';
  if (page !== Router.currentPage) {
    Router.navigateTo(page);
  }
});
