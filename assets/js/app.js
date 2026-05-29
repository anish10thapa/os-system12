// ============================================================
// AGENCY OS - MAIN APP CONTROLLER
// Handles initialization, realtime subscriptions, and layout
// ============================================================

// AppState, global helpers (debounce, showToast, icon, etc.) are defined in config.js.
// We add runtime properties that config.js doesn't declare.

// ---- APP INITIALIZATION ----
async function initApp() {
  // Add runtime properties to AppState (defined in config.js)
  AppState.globalSubscriptions = AppState.globalSubscriptions || [];
  AppState.currentRoute = AppState.currentRoute || AppState.currentPage || 'dashboard';

  try {
    // 1. Check auth (redirect to login if not authenticated)
    const session = await requireAuth();
    if (!session) return; // requireAuth redirects to index.html
    AppState.user = session.user;

    // 2. Fetch profile from Supabase
    const profile = await getCurrentProfile();
    if (!profile) {
      // Profile fetch failed — show an error rather than infinite loading
      showLoader(false);
      document.getElementById('page-loader').innerHTML = `
        <div style="text-align:center">
          <h2 style="color:var(--text-primary);margin-bottom:8px">Connection Error</h2>
          <p style="color:var(--text-muted);margin-bottom:16px">Could not load your profile. Please check your connection.</p>
          <button class="btn btn-primary" onclick="location.reload()">Retry</button>
          <button class="btn btn-secondary" style="margin-left:8px" onclick="logout()">Sign Out</button>
        </div>
      `;
      document.getElementById('page-loader').style.display = 'flex';
      return;
    }

    AppState.profile = profile;
    AppState.role = profile.role;
    AppState.theme = profile.theme_preference || 'dark';

    // 3. Apply Theme
    ThemeEngine.init();
    if (profile.accent_color) {
      ThemeEngine.applyAccentColor(profile.accent_color);
    }

    // 4. Setup sidebar layout + profile info
    setupLayout();
    updateSidebarProfile();

    // 5. Initialize supporting modules (non-critical — wrapped)
    try { await NotificationSystem.init(); } catch (e) { console.warn('NotificationSystem init failed:', e); }
    try { CommandPalette.init(); } catch (e) { console.warn('CommandPalette init failed:', e); }

    // 6. Realtime subscriptions (non-critical)
    try { setupRealtimeSubscriptions(); } catch (e) { console.warn('Realtime subscriptions failed:', e); }

    // 7. Register all page routes with the Router
    registerRoutes();

    // 8. Show the app shell BEFORE navigating (so the user sees UI immediately)
    showLoader(false);

    // 9. Navigate to initial page
    const hash = window.location.hash.replace('#', '') || 'dashboard';
    navigateTo(hash);

  } catch (err) {
    console.error('initApp fatal error:', err);
    // Even on catastrophic failure, hide the loader and show something
    showLoader(false);
    const content = document.getElementById('page-content');
    if (content) {
      content.innerHTML = `
        <div class="empty-state" style="padding:60px 20px;text-align:center">
          <h2>Something went wrong</h2>
          <p class="text-muted">${err.message}</p>
          <button class="btn btn-primary mt-4" onclick="location.reload()">Reload</button>
          <button class="btn btn-secondary mt-4" style="margin-left:8px" onclick="logout()">Sign Out</button>
        </div>
      `;
    }
  }
}

// Show/hide the loading screen and app shell
function showLoader(show) {
  const loader = document.getElementById('page-loader');
  const shell = document.getElementById('app-shell');
  if (loader) loader.style.display = show ? 'flex' : 'none';
  if (shell) shell.style.display = show ? 'none' : '';
}

// ---- LAYOUT SETUP ----
function setupLayout() {
  const sidebar = document.getElementById('sidebar');
  const toggle = document.getElementById('sidebar-toggle');

  // Inject icons into topbar (they're empty span containers in the HTML)
  const toggleIcon = document.getElementById('toggle-icon');
  if (toggleIcon) toggleIcon.innerHTML = Icons.menu;
  const searchIcon = document.getElementById('search-icon');
  if (searchIcon) searchIcon.innerHTML = Icons.search;
  const notifIcon = document.getElementById('notif-icon');
  if (notifIcon) notifIcon.innerHTML = Icons.notifications;

  // Responsive sidebar
  const handleResize = () => {
    if (window.innerWidth <= 768 && sidebar) {
      sidebar.classList.add('collapsed');
    }
  };
  window.addEventListener('resize', debounce(handleResize, 100));
  handleResize();

  // Sidebar toggle
  if (toggle) {
    toggle.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
    });
  }

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      openCommandPalette();
    }
  });

  // User dropdown toggle
  const topbarAvatar = document.getElementById('topbar-avatar');
  const dropdownMenu = document.getElementById('user-dropdown-menu');
  if (topbarAvatar && dropdownMenu) {
    topbarAvatar.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdownMenu.classList.toggle('active');
      document.getElementById('notif-dropdown-menu')?.classList.remove('active');
    });
  }

  // Notif dropdown toggle
  const notifBtn = document.getElementById('notif-btn');
  const notifMenu = document.getElementById('notif-dropdown-menu');
  if (notifBtn && notifMenu) {
    notifBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      notifMenu.classList.toggle('active');
      dropdownMenu?.classList.remove('active');
      // Mark read when opened if there are unread
      if (notifMenu.classList.contains('active')) {
         window.markNotificationsRead();
      }
    });
  }

  // Close dropdowns on outside click
  document.addEventListener('click', () => {
    dropdownMenu?.classList.remove('active');
    notifMenu?.classList.remove('active');
  });
}

function updateSidebarProfile() {
  // Sidebar footer user info
  const sidebarAvatar = document.getElementById('sidebar-avatar');
  const sidebarName = document.getElementById('sidebar-user-name');
  const sidebarRole = document.getElementById('sidebar-user-role');

  if (sidebarAvatar) {
    if (AppState.profile.avatar_url) {
      sidebarAvatar.innerHTML = `<img src="${AppState.profile.avatar_url}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`;
    } else {
      sidebarAvatar.textContent = getInitials(AppState.profile.full_name);
    }
  }
  if (sidebarName) sidebarName.textContent = AppState.profile.full_name;
  if (sidebarRole) sidebarRole.textContent = (AppState.role || '').replace(/_/g, ' ');

  // Topbar avatar
  const topbarAvatar = document.getElementById('topbar-avatar');
  if (topbarAvatar) {
    if (AppState.profile.avatar_url) {
      topbarAvatar.innerHTML = `<img src="${AppState.profile.avatar_url}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`;
    } else {
      topbarAvatar.textContent = getInitials(AppState.profile.full_name);
    }
  }

  // Hide admin-only links
  if (AppState.role === 'member') {
    document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
  }
}

// ---- REALTIME SUBSCRIPTIONS ----
function setupRealtimeSubscriptions() {
  // Clean up old subscriptions
  if (AppState.globalSubscriptions && AppState.globalSubscriptions.length) {
    AppState.globalSubscriptions.forEach(sub => {
      try { supabase.removeChannel(sub); } catch (e) { /* ignore */ }
    });
  }
  AppState.globalSubscriptions = [];

  // Notifications channel
  try {
    const notifChannel = supabase.channel('global_notifications')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${AppState.user.id}`
      }, (payload) => {
        try { NotificationSystem.handleNew(payload.new); } catch (e) { /* ignore */ }
      })
      .subscribe();
    AppState.globalSubscriptions.push(notifChannel);
  } catch (e) { console.warn('Notification subscription failed:', e); }

  // Chat alerts channel — only show toast when not on chat page
  try {
    const chatChannel = supabase.channel('global_chat_alerts')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages'
      }, (payload) => {
        if (AppState.currentRoute === 'chat' || AppState.currentPage === 'chat') return;
        if (payload.new.sender_id === AppState.user.id) return;
        // Simple toast — skip the expensive room membership check
        showToast('New chat message received', 'info');
      })
      .subscribe();
    AppState.globalSubscriptions.push(chatChannel);
  } catch (e) { console.warn('Chat subscription failed:', e); }
}

// ---- ROUTE REGISTRATION ----
function registerRoutes() {
  // Helper to safely call a module
  const safeRender = (mod) => typeof mod !== 'undefined' && mod.render ? mod.render() : '<div class="empty-state"><h3>Module loading...</h3></div>';
  const safeInit = (mod) => typeof mod !== 'undefined' && mod.init ? mod.init() : Promise.resolve();

  Router.register('dashboard', {
    title: 'Dashboard',
    icon: 'dashboard',
    render: () => safeRender(typeof DashboardModule !== 'undefined' ? DashboardModule : undefined),
    onEnter: () => safeInit(typeof DashboardModule !== 'undefined' ? DashboardModule : undefined)
  });

  Router.register('tasks', {
    title: 'Task Management',
    icon: 'tasks',
    render: () => safeRender(typeof TasksModule !== 'undefined' ? TasksModule : undefined),
    onEnter: () => safeInit(typeof TasksModule !== 'undefined' ? TasksModule : undefined)
  });

  Router.register('chat', {
    title: 'Team Chat',
    icon: 'chat',
    render: () => safeRender(typeof ChatModule !== 'undefined' ? ChatModule : undefined),
    onEnter: () => safeInit(typeof ChatModule !== 'undefined' ? ChatModule : undefined),
    onLeave: () => { try { if (typeof ChatModule !== 'undefined' && ChatModule.cleanup) ChatModule.cleanup(); } catch(e){} }
  });

  Router.register('calendar', {
    title: 'Calendar & Events',
    icon: 'calendar',
    render: () => safeRender(typeof CalendarModule !== 'undefined' ? CalendarModule : undefined),
    onEnter: () => safeInit(typeof CalendarModule !== 'undefined' ? CalendarModule : undefined)
  });

  Router.register('meetings', {
    title: 'Meetings',
    icon: 'meetings',
    render: () => safeRender(typeof MeetingsModule !== 'undefined' ? MeetingsModule : undefined),
    onEnter: () => safeInit(typeof MeetingsModule !== 'undefined' ? MeetingsModule : undefined)
  });

  Router.register('settings', {
    title: 'Settings',
    icon: 'settings',
    render: () => safeRender(typeof SettingsModule !== 'undefined' ? SettingsModule : undefined),
    onEnter: () => safeInit(typeof SettingsModule !== 'undefined' ? SettingsModule : undefined)
  });

  Router.register('finance', {
    title: 'Finance',
    icon: 'finance',
    render: () => safeRender(typeof FinanceModule !== 'undefined' ? FinanceModule : undefined),
    onEnter: () => safeInit(typeof FinanceModule !== 'undefined' ? FinanceModule : undefined),
    roles: ['super_admin', 'admin', 'member']
  });

  Router.register('analytics', {
    title: 'Analytics',
    icon: 'analytics',
    render: () => safeRender(typeof AnalyticsModule !== 'undefined' ? AnalyticsModule : undefined),
    onEnter: () => safeInit(typeof AnalyticsModule !== 'undefined' ? AnalyticsModule : undefined)
  });

  Router.register('members', {
    title: 'Team Members',
    icon: 'members',
    render: () => safeRender(typeof MembersModule !== 'undefined' ? MembersModule : undefined),
    onEnter: () => safeInit(typeof MembersModule !== 'undefined' ? MembersModule : undefined),
    roles: ['super_admin', 'admin']
  });

  Router.register('audit', {
    title: 'Audit Logs',
    icon: 'audit',
    render: () => safeRender(typeof AuditModule !== 'undefined' ? AuditModule : undefined),
    onEnter: () => safeInit(typeof AuditModule !== 'undefined' ? AuditModule : undefined),
    roles: ['super_admin']
  });

  Router.register('profile', {
    title: 'My Profile',
    icon: 'profile',
    render: () => safeRender(typeof ProfileModule !== 'undefined' ? ProfileModule : undefined),
    onEnter: () => safeInit(typeof ProfileModule !== 'undefined' ? ProfileModule : undefined)
  });

  // Build sidebar nav items
  Router.buildSidebar();
}

// ---- START ----
document.addEventListener('DOMContentLoaded', initApp);
