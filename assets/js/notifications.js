// ============================================================
// AGENCY OS - NOTIFICATION SYSTEM
// ============================================================

const NotificationSystem = {
  async init() {
    this.bindUI();
    await this.loadNotifications();
  },

  bindUI() {
    const btn = document.getElementById('notif-btn');
    const menu = document.getElementById('notif-dropdown-menu');
    const markAll = document.getElementById('mark-all-read');

    // Setup toggle logic natively since the app.js logic also clicks it
    btn?.addEventListener('click', (e) => {
      // Toggle logic is handled in app.js setupLayout, but we can bind markAll here
    });

    if (markAll) {
      markAll.addEventListener('click', () => this.markAllRead());
    }
  },

  async loadNotifications() {
    if (IS_BYPASS()) {
      AppState.notifications = [];
      this.updateBadge();
      this.renderList();
      return;
    }
    try {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', AppState.user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      AppState.notifications = data || [];
    } catch (e) {
      AppState.notifications = [];
    }
    this.updateBadge();
    this.renderList();
  },

  updateBadge() {
    const unread = AppState.notifications.filter(n => !n.is_read).length;
    AppState.unreadCount = unread;
    const badge = document.getElementById('notif-count');
    if (badge) {
      badge.textContent = unread > 99 ? '99+' : unread;
      badge.classList.toggle('hidden', unread === 0);
    }
  },

  renderList() {
    const list = document.getElementById('notif-list');
    if (!list) return;

    if (AppState.notifications.length === 0) {
      list.innerHTML = '<div class="empty-state" style="padding:var(--sp-8)"><p class="text-muted text-sm">No notifications yet</p></div>';
      return;
    }

    list.innerHTML = AppState.notifications.map(n => `
      <div style="padding:12px 16px; border-bottom:1px solid var(--border-color); ${n.is_read ? 'opacity:0.7' : 'background:rgba(108,92,231,0.05)'}; cursor:pointer; display:flex; gap:12px; align-items:flex-start" data-id="${n.id}" onclick="NotificationSystem.handleClick('${n.id}', '${n.link || ''}')">
        <div style="width:8px; height:8px; border-radius:50%; background:var(--primary); margin-top:6px; opacity:${n.is_read ? '0' : '1'}"></div>
        <div>
          <div style="font-size:13px; font-weight:${n.is_read ? 'normal' : '600'}; color:var(--text)">${n.title}</div>
          <div style="font-size:12px; color:var(--text-muted); margin-top:4px">${n.message || ''}</div>
          <div style="font-size:10px; color:var(--text-muted); margin-top:4px">${timeAgo(n.created_at)}</div>
        </div>
      </div>
    `).join('');
  },

  handleNew(notification) {
    AppState.notifications.unshift(notification);
    this.updateBadge();
    this.renderList();
    showToast(notification.title, 'info');
  },

  async handleClick(id, link) {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    const notif = AppState.notifications.find(n => n.id === id);
    if (notif) notif.is_read = true;
    this.updateBadge();
    this.renderList();

    if (link) navigateTo(link);
    document.getElementById('notif-dropdown-menu')?.classList.remove('active');
  },

  async markAllRead() {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', AppState.user.id)
      .eq('is_read', false);

    AppState.notifications.forEach(n => n.is_read = true);
    this.updateBadge();
    this.renderList();
    showToast('All notifications marked as read', 'success');
  }
};
