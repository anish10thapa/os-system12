// ============================================================
// AGENCY OS - DASHBOARD MODULE (Real-Time Interactive Charts)
// ============================================================

const DashboardModule = {
  data: {
    allTasks: [],
    assignments: [],
    pendingReviews: [],
    incomeData: [],
    expenseData: [],
    monthIncome: 0,
    monthExpenses: 0,
    totalMembers: 0,
    meetings: [],
    notices: [],
    earnings: []
  },
  _subs: [],

  render() {
    const role = AppState.role;
    let html = '';
    if (role === 'super_admin') html = this.renderSuperAdmin();
    else if (role === 'admin') html = this.renderAdmin();
    else html = this.renderMember();
    
    // Add Notice Modal globally
    html += `
      <!-- Create Notice Modal -->
      <div class="modal-overlay" id="create-notice-modal">
        <div class="modal" style="max-width:500px">
          <div class="modal-header">
            <h3 class="modal-title" id="notice-modal-title">Post Announcement</h3>
            <button class="btn-icon" onclick="DashboardModule.closeNoticeModal()">${icon('close')}</button>
          </div>
          <form onsubmit="DashboardModule.handleCreateNotice(event)">
            <input type="hidden" id="notice-id" value="">
            <div class="input-group mb-4">
              <label>Title</label>
              <input type="text" id="notice-title" class="input" required>
            </div>
            <div class="input-group mb-4">
              <label>Message</label>
              <textarea id="notice-content" class="textarea" required rows="4"></textarea>
            </div>
            <div class="input-group mb-4">
              <label>Priority</label>
              <select id="notice-priority" class="select">
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div class="flex justify-end gap-2 mt-6">
              <button type="button" class="btn btn-secondary" onclick="DashboardModule.closeNoticeModal()">Cancel</button>
              <button type="submit" class="btn btn-primary" id="notice-modal-submit-btn">Post Announcement</button>
            </div>
          </form>
        </div>
      </div>
    `;
    return html;
  },

  async init() {
    await this.loadData();
    this.populateCharts();
    this.setupRealtime();
  },

  async loadData() {
    const role = AppState.role;

    // Initialize with empty defaults first
    this.data.allTasks = [];
    this.data.assignments = [];
    this.data.pendingReviews = [];
    this.data.incomeData = [];
    this.data.expenseData = [];
    this.data.monthIncome = 0;
    this.data.monthExpenses = 0;
    this.data.totalMembers = 0;
    this.data.meetings = [];
    this.data.notices = [];
    this.data.earnings = [];

    // Run each query independently so one failure doesn't break all
    const safeQuery = async (fn) => { try { return await fn(); } catch (e) { console.warn('Dashboard query failed:', e.message); return { data: null }; } };

    const [tasksRes, assignmentsRes, incomeRes, expensesRes, profilesRes, meetingsRes, noticesRes, earningsRes] = await Promise.all([
      safeQuery(() => supabase.from('tasks').select('*').order('created_at', { ascending: false })),
      safeQuery(() => supabase.from('task_assignments').select('*, tasks(*), profiles!task_assignments_member_id_fkey(full_name, avatar_url)').order('created_at', { ascending: false })),
      safeQuery(() => supabase.from('finance_income').select('amount, date')),
      safeQuery(() => supabase.from('finance_expenses').select('amount, date')),
      safeQuery(() => supabase.from('profiles').select('id, status')),
      safeQuery(() => supabase.from('meetings').select('*').gte('scheduled_at', new Date().toISOString()).order('scheduled_at', { ascending: true })),
      safeQuery(() => supabase.from('notices').select('*, profiles(full_name)').order('created_at', { ascending: false }).limit(5)),
      role === 'member'
        ? safeQuery(() => supabase.from('member_earnings').select('*').eq('member_id', AppState.user.id))
        : Promise.resolve({ data: [] })
    ]);

    this.data.allTasks = tasksRes.data || [];
    this.data.assignments = assignmentsRes.data || [];
    this.data.pendingReviews = this.data.assignments.filter(a => a.status === 'submitted');

    const now = new Date();
    const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    this.data.incomeData = incomeRes.data || [];
    this.data.expenseData = expensesRes.data || [];

    this.data.monthIncome = this.data.incomeData.filter(i => i.date && i.date.startsWith(period)).reduce((s, r) => s + Number(r.amount), 0);
    this.data.monthExpenses = this.data.expenseData.filter(e => e.date && e.date.startsWith(period)).reduce((s, r) => s + Number(r.amount), 0);

    this.data.totalMembers = (profilesRes.data || []).filter(m => m.status === 'active').length;
    this.data.meetings = meetingsRes.data || [];
    this.data.notices = noticesRes.data || [];
    this.data.earnings = earningsRes.data || [];
  },

  setupRealtime() {
    this._subs.forEach(unsub => unsub());
    this._subs = [];
    if (typeof supabase !== 'undefined' && !IS_BYPASS()) {
      const refresh = () => {
        this.loadData().then(() => {
          this.populateCharts();
          // Update stat cards without full re-render
          this._updateStatCards();
          // Update notices section in-place
          this._updateNotices();
        });
      };
      const channel = supabase.channel('dashboard_realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'task_assignments' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'finance_income' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'finance_expenses' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'member_earnings' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notices' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'meetings' }, refresh)
        .subscribe();
      this._subs.push(() => { try { supabase.removeChannel(channel); } catch(e){} });
    }
  },

  _updateStatCards() {
    const statsGrid = document.getElementById('dashboard-stats-grid');
    const net = (this.data.monthIncome || 0) - (this.data.monthExpenses || 0);

    if (statsGrid) {
      const tasks = this.data.allTasks || [];
      const reviews = this.data.pendingReviews || [];
      const role = AppState.role;
      
      if (role === 'super_admin') {
        statsGrid.innerHTML = `
          ${this.statCard('Team Members', this.data.totalMembers || 0, 'members', 'blue', 'spark-members')}
          ${this.statCard('Month Income', formatCurrency(this.data.monthIncome || 0), 'finance', 'green', 'spark-income')}
          ${this.statCard('Month Expenses', formatCurrency(this.data.monthExpenses || 0), 'finance', 'orange', 'spark-expense')}
          ${this.statCard('Net Profit', formatCurrency(net), 'analytics', 'cyan', 'spark-profit')}
        `;
      } else if (role === 'admin') {
        statsGrid.innerHTML = `
          ${this.statCard('Total Tasks', tasks.length, 'tasks', 'purple', 'spark-tasks')}
          ${this.statCard('Pending Reviews', reviews.length, 'eye', 'orange', 'spark-reviews')}
          ${this.statCard('Team Members', this.data.totalMembers || 0, 'members', 'blue', 'spark-members')}
          ${this.statCard('Month Revenue', formatCurrency(this.data.monthIncome || 0), 'finance', 'green', 'spark-income')}
        `;
      } else {
        const allAssignments = this.data.assignments || [];
        const myAssignments = allAssignments.filter(a => a.member_id === AppState.user.id);
        const pending = myAssignments.filter(t => t.status === 'pending' || t.status === 'in_progress').length;
        const submitted = myAssignments.filter(t => t.status === 'submitted').length;
        const approved = myAssignments.filter(t => t.status === 'approved').length;
        
        // Dynamic Earnings Calculation
        const systemPoints = allAssignments.filter(a => a.status === 'approved').reduce((s, a) => s + (a.tasks?.points || 0), 0);
        const myPoints = myAssignments.filter(a => a.status === 'approved').reduce((s, a) => s + (a.tasks?.points || 0), 0);
        let totalEarnings = 0;
        if (systemPoints > 0 && net > 0) {
          totalEarnings = (myPoints / systemPoints) * (net * 0.5);
        }
        
        statsGrid.innerHTML = `
          ${this.statCard('Active Tasks', pending, 'tasks', 'purple', 'spark-tasks')}
          ${this.statCard('Submitted', submitted, 'upload', 'blue', 'spark-sub')}
          ${this.statCard('Approved', approved, 'check', 'green', 'spark-appr')}
          ${this.statCard('Total Earnings', formatCurrency(totalEarnings), 'finance', 'cyan', 'spark-earn')}
        `;
      }
    }

    const financeSummary = document.getElementById('dashboard-finance-summary');
    if (financeSummary && AppState.role === 'admin') {
      financeSummary.innerHTML = `
        <h3 class="font-semibold mb-4">Finance Summary</h3>
        <div class="flex-between mb-2">
          <span class="text-sm text-secondary">Income</span>
          <span class="text-sm font-semibold" style="color:var(--success)">${formatCurrency(this.data.monthIncome || 0)}</span>
        </div>
        <div class="flex-between mb-2">
          <span class="text-sm text-secondary">Expenses</span>
          <span class="text-sm font-semibold" style="color:var(--danger)">${formatCurrency(this.data.monthExpenses || 0)}</span>
        </div>
        <div style="border-top:1px solid var(--border-color);padding-top:8px;margin-top:8px" class="flex-between">
          <span class="text-sm font-bold">Net Profit</span>
          <span class="text-sm font-bold" style="color:var(--primary-light)">${formatCurrency(net)}</span>
        </div>
      `;
    }

    const profitDist = document.getElementById('dashboard-profit-distribution');
    if (profitDist && AppState.role === 'super_admin') {
      profitDist.innerHTML = `
        <h3 class="font-semibold mb-4">Profit Distribution</h3>
        <div style="display:flex;flex-direction:column;gap:12px">
          ${this.distributionBar('Member Pool (50%)', net > 0 ? net * 0.5 : 0, 50, 'var(--primary)')}
          ${this.distributionBar('Super Admin (20%)', net > 0 ? net * 0.2 : 0, 20, 'var(--accent)')}
          ${this.distributionBar('Expense Reserve (10%)', net > 0 ? net * 0.1 : 0, 10, 'var(--warning)')}
          ${this.distributionBar('Backup Fund (20%)', net > 0 ? net * 0.2 : 0, 20, 'var(--success)')}
        </div>
      `;
    }
  },

  _updateNotices() {
    // Find all notice containers and update them
    const noticeContainers = document.querySelectorAll('.card');
    noticeContainers.forEach(card => {
      const header = card.querySelector('h3');
      if (header && header.textContent.includes('Notices')) {
        const parent = header.parentElement;
        // Remove old notice items (everything after the h3)
        const existingNotices = parent.querySelectorAll('.p-3, p.text-muted');
        existingNotices.forEach(el => el.remove());
        parent.insertAdjacentHTML('beforeend', this.renderNotices());
      }
    });
  },

  populateCharts() {
    // Revenue Line Chart
    this.renderRevenueChart();
    // Task Status Donut
    this.renderTaskDonut();
    // Activity Bar Chart
    this.renderActivityChart();
  },

  renderRevenueChart() {
    const el = document.getElementById('dash-revenue-chart');
    if (!el) return;

    const months = AgencyCharts.getMonthLabels(6);
    const incomeByMonth = this._aggregateByMonth(this.data.incomeData, 6);
    const expenseByMonth = this._aggregateByMonth(this.data.expenseData, 6);

    AgencyCharts.lineChart('dash-revenue-chart', {
      labels: months,
      datasets: [
        { label: 'Income', data: incomeByMonth, color: '#00B894' },
        { label: 'Expenses', data: expenseByMonth, color: '#E17055' }
      ],
      height: 240,
      smooth: true,
      showArea: true,
    });
  },

  renderTaskDonut() {
    const el = document.getElementById('dash-task-donut');
    if (!el) return;

    const tasks = this.data.allTasks;
    const pending = tasks.filter(t => t.status === 'pending').length;
    const inProgress = tasks.filter(t => t.status === 'in_progress').length;
    const submitted = tasks.filter(t => t.status === 'submitted').length;
    const approved = tasks.filter(t => t.status === 'approved').length;

    AgencyCharts.donutChart('dash-task-donut', {
      data: [
        { label: 'Pending', value: pending || 1, color: '#FDCB6E' },
        { label: 'In Progress', value: inProgress || 1, color: '#74B9FF' },
        { label: 'Submitted', value: submitted || 1, color: '#6C5CE7' },
        { label: 'Approved', value: approved || 1, color: '#00B894' },
      ],
      size: 180,
      thickness: 30,
      centerValue: tasks.length,
      centerLabel: 'Total',
    });
  },

  renderActivityChart() {
    const el = document.getElementById('dash-activity-chart');
    if (!el) return;

    const days = AgencyCharts.getDayLabels(7);
    const data = days.map(() => 0);
    const assignments = this.data.assignments;
    if (assignments.length > 0) {
      for (let i = 0; i < 7; i++) {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        const dayStr = d.toISOString().split('T')[0];
        const count = assignments.filter(a => a.created_at && a.created_at.startsWith(dayStr)).length;
        if (count > 0) data[i] = count * 5;
      }
    }

    AgencyCharts.barChart('dash-activity-chart', {
      labels: days,
      datasets: [{ label: 'Activity Points', data, color: '#6C5CE7' }],
      height: 200,
    });
  },

  _aggregateByMonth(records, months) {
    const result = new Array(months).fill(0);
    const now = new Date();
    records.forEach(r => {
      const d = new Date(r.date || r.created_at);
      const diffMonths = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
      const idx = months - 1 - diffMonths;
      if (idx >= 0 && idx < months) result[idx] += Number(r.amount || 0);
    });
    return result;
  },

  // ---- SUPER ADMIN DASHBOARD ----
  renderSuperAdmin() {
    const net = (this.data.monthIncome || 0) - (this.data.monthExpenses || 0);
    const tasks = this.data.allTasks || [];
    const reviews = this.data.pendingReviews || [];

    return `
      <div class="page-header">
        <div>
          <h1>System Overview</h1>
          <p class="text-secondary text-sm">Super Admin Control Panel — ${formatDate(new Date())}</p>
        </div>
        <div class="actions">
          <button class="btn btn-secondary" onclick="DashboardModule.openNoticeModal()">${icon('plus', 16)} Notice</button>
          <button class="btn btn-secondary" onclick="navigateTo('audit')">${icon('audit', 16)} Logs</button>
          <button class="btn btn-primary" onclick="navigateTo('tasks'); setTimeout(() => TasksModule.openCreateModal?.(), 300)">${icon('plus', 16)} Task</button>
        </div>
      </div>

      <div class="stats-grid" id="dashboard-stats-grid">
        ${this.statCard('Team Members', this.data.totalMembers || 0, 'members', 'blue', 'spark-members')}
        ${this.statCard('Month Income', formatCurrency(this.data.monthIncome || 0), 'finance', 'green', 'spark-income')}
        ${this.statCard('Month Expenses', formatCurrency(this.data.monthExpenses || 0), 'finance', 'orange', 'spark-expense')}
        ${this.statCard('Net Profit', formatCurrency(net), 'analytics', 'cyan', 'spark-profit')}
      </div>

      <div class="grid gap-6" style="grid-template-columns:1fr 1fr">
        <div class="card">
          <h3 class="font-semibold mb-4">Revenue Trend</h3>
          <div id="dash-revenue-chart"></div>
        </div>
        <div class="card">
          <h3 class="font-semibold mb-4">Task Distribution</h3>
          <div id="dash-task-donut" style="padding:16px 0"></div>
        </div>
      </div>

      <div class="grid gap-6 mt-6" style="grid-template-columns:2fr 1fr">
        <div class="card">
          <h3 class="font-semibold mb-4">Weekly Activity</h3>
          <div id="dash-activity-chart"></div>
        </div>
        <div>
          <div class="card mb-6" id="dashboard-profit-distribution">
            <h3 class="font-semibold mb-4">Profit Distribution</h3>
            <div style="display:flex;flex-direction:column;gap:12px">
              ${this.distributionBar('Member Pool (50%)', net > 0 ? net * 0.5 : 0, 50, 'var(--primary)')}
              ${this.distributionBar('Super Admin (20%)', net > 0 ? net * 0.2 : 0, 20, 'var(--accent)')}
              ${this.distributionBar('Expense Reserve (10%)', net > 0 ? net * 0.1 : 0, 10, 'var(--warning)')}
              ${this.distributionBar('Backup Fund (20%)', net > 0 ? net * 0.2 : 0, 20, 'var(--success)')}
            </div>
          </div>
          <div class="card">
            <div class="flex-between mb-4">
              <h3 class="font-semibold">Pending Reviews</h3>
              <span class="badge badge-warning">${reviews.length}</span>
            </div>
            ${this.renderReviewList(reviews)}
          </div>
        </div>
      </div>

      <div class="grid gap-6 mt-6" style="grid-template-columns:1fr 1fr">
        <div class="card">
          <h3 class="font-semibold mb-4">Upcoming Meetings</h3>
          ${this.renderMeetingList()}
        </div>
        <div class="card">
          <h3 class="font-semibold mb-4">📢 Notices</h3>
          ${this.renderNotices()}
        </div>
      </div>
    `;
  },

  // ---- ADMIN DASHBOARD ----
  renderAdmin() {
    const tasks = this.data.allTasks || [];
    const reviews = this.data.pendingReviews || [];
    return `
      <div class="page-header">
        <div>
          <h1>Manager Dashboard</h1>
          <p class="text-secondary text-sm">${formatDate(new Date())} — ${this.data.totalMembers || 0} team members</p>
        </div>
        <div class="actions">
          <button class="btn btn-secondary" onclick="DashboardModule.openNoticeModal()">${icon('plus', 16)} Notice</button>
          <button class="btn btn-primary" onclick="navigateTo('tasks'); setTimeout(() => TasksModule.openCreateModal?.(), 300)">
            ${icon('plus', 16)} New Task
          </button>
        </div>
      </div>

      </div>

      <div class="stats-grid" id="dashboard-stats-grid">
        ${this.statCard('Total Tasks', tasks.length, 'tasks', 'purple', 'spark-tasks')}
        ${this.statCard('Pending Reviews', reviews.length, 'eye', 'orange', 'spark-reviews')}
        ${this.statCard('Team Members', this.data.totalMembers || 0, 'members', 'blue', 'spark-members')}
        ${this.statCard('Month Revenue', formatCurrency(this.data.monthIncome || 0), 'finance', 'green', 'spark-income')}
      </div>

      <div class="grid gap-6" style="grid-template-columns:1fr 1fr">
        <div class="card">
          <h3 class="font-semibold mb-4">Revenue Trend</h3>
          <div id="dash-revenue-chart"></div>
        </div>
        <div class="card">
          <h3 class="font-semibold mb-4">Task Distribution</h3>
          <div id="dash-task-donut" style="padding:16px 0"></div>
        </div>
      </div>

      <div class="grid gap-6 mt-6" style="grid-template-columns:2fr 1fr">
        <div class="card">
          <div class="flex-between mb-4">
            <h3 class="font-semibold">Pending Reviews</h3>
            <button class="btn btn-ghost btn-sm" onclick="navigateTo('tasks')">View All</button>
          </div>
          ${this.renderReviewList(reviews)}
        </div>
        <div>
          <div class="card mb-6" id="dashboard-finance-summary">
            <h3 class="font-semibold mb-4">Finance Summary</h3>
            <div class="flex-between mb-2">
              <span class="text-sm text-secondary">Income</span>
              <span class="text-sm font-semibold" style="color:var(--success)">${formatCurrency(this.data.monthIncome || 0)}</span>
            </div>
            <div class="flex-between mb-2">
              <span class="text-sm text-secondary">Expenses</span>
              <span class="text-sm font-semibold" style="color:var(--danger)">${formatCurrency(this.data.monthExpenses || 0)}</span>
            </div>
            <div style="border-top:1px solid var(--border-color);padding-top:8px;margin-top:8px" class="flex-between">
              <span class="text-sm font-bold">Net Profit</span>
              <span class="text-sm font-bold" style="color:var(--primary-light)">${formatCurrency((this.data.monthIncome || 0) - (this.data.monthExpenses || 0))}</span>
            </div>
          </div>
          <div class="card">
            <h3 class="font-semibold mb-4">📢 Notices</h3>
            ${this.renderNotices()}
          </div>
        </div>
      </div>
    `;
  },

  // ---- MEMBER DASHBOARD ----
  renderMember() {
    const allAssignments = this.data.assignments || [];
    const myAssignments = allAssignments.filter(a => a.member_id === AppState.user.id);
    const pending = myAssignments.filter(t => t.status === 'pending' || t.status === 'in_progress').length;
    const submitted = myAssignments.filter(t => t.status === 'submitted').length;
    const approved = myAssignments.filter(t => t.status === 'approved').length;
    
    // Dynamic Earnings Calculation
    const netIncome = (this.data.monthIncome || 0) - (this.data.monthExpenses || 0);
    const systemPoints = allAssignments.filter(a => a.status === 'approved').reduce((s, a) => s + (a.tasks?.points || 0), 0);
    const myPoints = myAssignments.filter(a => a.status === 'approved').reduce((s, a) => s + (a.tasks?.points || 0), 0);
    let totalEarnings = 0;
    if (systemPoints > 0 && netIncome > 0) {
      totalEarnings = (myPoints / systemPoints) * (netIncome * 0.5);
    }

    return `
      <div class="page-header">
        <div>
          <h1>Welcome back, ${AppState.profile.full_name?.split(' ')[0] || 'Member'} 👋</h1>
          <p class="text-secondary text-sm">Here's your activity overview</p>
        </div>
      </div>

      <div class="stats-grid" id="dashboard-stats-grid">
        ${this.statCard('Active Tasks', pending, 'tasks', 'purple', 'spark-tasks')}
        ${this.statCard('Submitted', submitted, 'upload', 'blue', 'spark-sub')}
        ${this.statCard('Approved', approved, 'check', 'green', 'spark-appr')}
        ${this.statCard('Total Earnings', formatCurrency(totalEarnings), 'finance', 'cyan', 'spark-earn')}
      </div>

      <div class="grid gap-6" style="grid-template-columns:1fr 1fr">
        <div class="card">
          <div class="flex-between mb-4">
            <h3 class="font-semibold">My Tasks</h3>
            <button class="btn btn-ghost btn-sm" onclick="navigateTo('tasks')">View All</button>
          </div>
          ${this.renderTaskList(myAssignments.slice(0, 5))}
        </div>
        <div class="card">
          <h3 class="font-semibold mb-4">Weekly Activity</h3>
          <div id="dash-activity-chart"></div>
        </div>
      </div>

      <div class="grid gap-6 mt-6" style="grid-template-columns:1fr 1fr">
        <div class="card">
          <div class="flex-between mb-4">
            <h3 class="font-semibold">Upcoming Meetings</h3>
            <button class="btn btn-ghost btn-sm" onclick="navigateTo('meetings')">View All</button>
          </div>
          ${this.renderMeetingList()}
        </div>
        <div class="card">
          <h3 class="font-semibold mb-4">📢 Notices</h3>
          ${this.renderNotices()}
        </div>
      </div>
    `;
  },

  // ---- SHARED RENDER HELPERS ----
  statCard(label, value, iconName, color, sparkId) {
    return `
      <div class="stat-card" style="position:relative;overflow:hidden">
        <div class="stat-icon ${color}">${icon(iconName)}</div>
        <div style="flex:1">
          <div class="stat-value">${value}</div>
          <div class="stat-label">${label}</div>
        </div>
        <div id="${sparkId}" style="position:absolute;bottom:8px;right:12px;opacity:0.5"></div>
      </div>
    `;
  },

  distributionBar(label, amount, percent, color) {
    return `
      <div>
        <div class="flex-between mb-1">
          <span class="text-sm text-secondary">${label}</span>
          <span class="text-sm font-semibold">${formatCurrency(amount)}</span>
        </div>
        <div class="progress">
          <div class="progress-bar" style="width:${percent}%;background:${color};transition:width 1s ease-out"></div>
        </div>
      </div>
    `;
  },

  renderTaskList(tasks) {
    if (!tasks || tasks.length === 0) {
      return '<p class="text-muted text-sm" style="padding:16px">No tasks assigned</p>';
    }
    return tasks.map(a => {
      const t = a.tasks || a;
      const statusColors = { pending: 'warning', in_progress: 'info', submitted: 'primary', approved: 'success', rejected: 'danger', revision: 'warning' };
      return `
        <div class="flex-between p-3" style="border-bottom:1px solid var(--border-color)">
          <div>
            <div class="text-sm font-medium">${t.title || 'Untitled'}</div>
            <div class="text-xs text-muted">${t.deadline ? 'Due ' + formatDate(t.deadline) : 'No deadline'}</div>
          </div>
          <span class="badge badge-${statusColors[a.status || t.status] || ''}">${(a.status || t.status || '').replace('_', ' ')}</span>
        </div>
      `;
    }).join('');
  },

  renderReviewList(reviews) {
    if (!reviews || reviews.length === 0) {
      return '<p class="text-muted text-sm" style="padding:16px">No pending reviews</p>';
    }
    return reviews.map(r => `
      <div class="flex-between p-3" style="border-bottom:1px solid var(--border-color)">
        <div class="flex gap-3" style="align-items:center">
          <div class="avatar" style="width:32px;height:32px;font-size:12px">${getInitials(r.profiles?.full_name)}</div>
          <div>
            <div class="text-sm font-medium">${r.tasks?.title || 'Task'}</div>
            <div class="text-xs text-muted">${r.profiles?.full_name || 'Unknown'} • ${timeAgo(r.submitted_at || r.created_at)}</div>
          </div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="navigateTo('tasks')">Review</button>
      </div>
    `).join('');
  },

  renderMeetingList() {
    const meetings = this.data.meetings || [];
    if (meetings.length === 0) {
      return '<p class="text-muted text-sm" style="padding:16px">No upcoming meetings</p>';
    }
    return meetings.map(m => `
      <div class="flex-between p-3" style="border-bottom:1px solid var(--border-color)">
        <div class="flex gap-3" style="align-items:center">
          <div class="stat-icon blue" style="width:36px;height:36px">${icon('meetings', 16)}</div>
          <div>
            <div class="text-sm font-medium">${m.title}</div>
            <div class="text-xs text-muted">${formatDateTime(m.scheduled_at)}</div>
          </div>
        </div>
        <span class="badge badge-${m.status === 'live' ? 'success' : 'info'}">${m.status}</span>
      </div>
    `).join('');
  },

  renderNotices() {
    const notices = this.data.notices || [];
    if (notices.length === 0) {
      return '<p class="text-muted text-sm" style="padding:16px">No announcements</p>';
    }
    return notices.map(n => {
      let actions = '';
      if (AppState.role === 'super_admin') {
        actions = `
          <div style="display:flex;gap:8px;margin-top:8px">
            <button class="btn btn-secondary btn-sm" style="padding:2px 8px;font-size:10px" onclick="DashboardModule.openEditNotice('${n.id}')">Edit</button>
            <button class="btn btn-danger btn-sm" style="padding:2px 8px;font-size:10px" onclick="DashboardModule.deleteNotice('${n.id}')">Delete</button>
          </div>
        `;
      }
      return `
        <div class="p-3" style="border-bottom:1px solid var(--border-color); position:relative">
          <div class="flex gap-2" style="align-items:center">
            ${n.priority === 'urgent' ? '<span class="badge badge-danger">Urgent</span>' : ''}
            <span class="text-sm font-medium">${n.title}</span>
          </div>
          <p class="text-xs text-muted mt-1">${n.content?.substring(0, 100) || ''}</p>
          <p class="text-xs text-muted mt-1">${timeAgo(n.created_at)} • ${n.profiles?.full_name || ''}</p>
          ${actions}
        </div>
      `;
    }).join('');
  },

  renderEarnings() {
    const earnings = this.data.earnings || [];
    if (earnings.length === 0) {
      return '<p class="text-muted text-sm" style="padding:16px">No earnings data</p>';
    }
    return earnings.map(e => `
      <div class="flex-between p-3" style="border-bottom:1px solid var(--border-color)">
        <div>
          <div class="text-sm font-medium">${e.period}</div>
          <div class="text-xs text-muted">${e.total_points || 0} points</div>
        </div>
        <span class="text-sm font-semibold" style="color:var(--success)">${formatCurrency(e.net_earnings)}</span>
      </div>
    `).join('');
  },

  openNoticeModal() { 
    document.getElementById('create-notice-modal').classList.add('active'); 
    document.getElementById('notice-id').value = '';
    document.getElementById('notice-modal-title').textContent = 'Post Announcement';
    const btn = document.getElementById('notice-modal-submit-btn');
    if (btn) btn.textContent = 'Post Announcement';
  },
  openEditNotice(id) {
    const notice = this.data.notices.find(n => n.id === id);
    if (!notice) return;
    document.getElementById('notice-title').value = notice.title;
    document.getElementById('notice-content').value = notice.content;
    document.getElementById('notice-priority').value = notice.priority || 'normal';
    document.getElementById('notice-id').value = notice.id;
    document.getElementById('notice-modal-title').textContent = 'Edit Announcement';
    const btn = document.getElementById('notice-modal-submit-btn');
    if (btn) btn.textContent = 'Update Announcement';
    document.getElementById('create-notice-modal').classList.add('active');
  },
  closeNoticeModal() { 
    document.getElementById('create-notice-modal').classList.remove('active'); 
    document.getElementById('notice-title').form.reset(); 
    document.getElementById('notice-id').value = '';
  },

  async deleteNotice(id) {
    if (!confirm('Are you sure you want to delete this notice?')) return;
    try {
      await supabase.from('notices').delete().eq('id', id);
      showToast('Notice deleted', 'success');
      await this.loadData();
      this._updateNotices();
    } catch(e) {
      showToast('Failed to delete: ' + e.message, 'error');
    }
  },

  async handleCreateNotice(e) {
    e.preventDefault();
    const id = document.getElementById('notice-id').value;
    const title = document.getElementById('notice-title').value;
    const content = document.getElementById('notice-content').value;
    const priority = document.getElementById('notice-priority').value;

    try {
      if (id) {
        // Edit existing
        const { error } = await supabase.from('notices').update({
          title, content, priority
        }).eq('id', id);
        if (error) throw error;
        showToast('Announcement updated!', 'success');
      } else {
        // Create new
        const { error } = await supabase.from('notices').insert({
          title, content, priority, created_by: AppState.user.id
        });
        if (error) throw error;
        showToast('Announcement posted!', 'success');

        // Broadcast announcement to all connected users via Supabase channel
        try {
          const broadcastChannel = supabase.channel('announcements');
          broadcastChannel.subscribe((status) => {
            if (status === 'SUBSCRIBED') {
              broadcastChannel.send({
                type: 'broadcast',
                event: 'new_announcement',
                payload: { title, content, priority, created_by: AppState.profile?.full_name || 'Admin' }
              });
              setTimeout(() => supabase.removeChannel(broadcastChannel), 2000);
            }
          });
        } catch(broadcastErr) { console.warn('Broadcast failed:', broadcastErr); }
      }

      this.closeNoticeModal();

      // Reload dashboard data and re-render notices
      await this.loadData();
      this._updateNotices();
      this.populateCharts();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
};
