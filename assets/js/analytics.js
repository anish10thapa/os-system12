// ============================================================
// AGENCY OS - ANALYTICS MODULE (Real-Time + Interactive Charts)
// ============================================================

const AnalyticsModule = {
  data: {
    assignments: [],
    allAssignments: [],
    leaderboard: [],
    completionRate: 0,
    onTimeRate: 0,
    activeMembers: 0,
    memberProfile: null
  },
  _subs: [],

  render() {
    const isMember = AppState.role === 'member';
    return `
      <div class="page-header">
        <div>
          <h1>${isMember ? 'My Performance' : 'Analytics & Reports'}</h1>
          <p class="text-secondary text-sm">${isMember ? 'Your personal stats, graphs, and progress' : 'Team performance metrics, comparisons, and leaderboards'}</p>
        </div>
        <div class="actions">
          ${AppState.role === 'super_admin' ? `<button class="btn btn-danger" onclick="AnalyticsModule.resetAllPoints()" style="background:var(--danger);color:white;border:none">${icon('refresh', 16)} Reset Points</button>` : ''}
          <button class="btn btn-secondary" onclick="window.print()">${icon('download', 16)} Export PDF</button>
        </div>
      </div>

      <!-- Stats Cards -->
      <div class="stats-grid mb-6">
        <div class="stat-card">
          <div class="stat-icon purple">${icon('tasks')}</div>
          <div><div class="stat-value" id="ana-total-tasks">0</div><div class="stat-label">Total Tasks</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green">${icon('check')}</div>
          <div><div class="stat-value" id="ana-completed">0</div><div class="stat-label">Completed</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon cyan">${icon('analytics')}</div>
          <div><div class="stat-value" id="ana-points">0</div><div class="stat-label">Points Earned</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon orange">${icon('finance')}</div>
          <div><div class="stat-value" id="ana-rate">0%</div><div class="stat-label">${isMember ? 'My Success Rate' : 'Team Completion'}</div></div>
        </div>
      </div>

      <div class="grid gap-6 mb-6" style="grid-template-columns: ${isMember ? '1fr 1fr' : '2fr 1fr'}">
        <!-- Main Charts Area -->
        <div>
          <div class="card mb-6">
            <h3 class="font-semibold mb-4">${isMember ? 'My Weekly Productivity' : 'Productivity Overview (7 Days)'}</h3>
            <div id="analytics-bar-chart"></div>
          </div>
          
          <div class="card mb-6">
            <h3 class="font-semibold mb-4">${isMember ? 'My Task Breakdown' : 'Team Performance Comparison'}</h3>
            <div id="analytics-comparison-chart" style="margin-bottom:8px"></div>
          </div>

          <div class="card">
            <h3 class="font-semibold mb-4">${isMember ? 'Activity Heatmap (Last 35 Days)' : 'Team Activity Heatmap (35 Days)'}</h3>
            <div id="analytics-heatmap" style="margin-bottom:8px"></div>
          </div>
        </div>

        <!-- Sidebar -->
        <div>
          ${isMember ? `
          <!-- Member: Personal Earnings -->
          <div class="card mb-6" style="background: linear-gradient(135deg, var(--bg-card), var(--bg-secondary))">
            <h3 class="font-semibold mb-4 flex gap-2 items-center">💰 My Earnings</h3>
            <div id="ana-earnings-section">
              <div class="flex-between mb-3">
                <span class="text-sm text-secondary">Points Earned</span>
                <span class="text-sm font-bold text-success" id="ana-my-points">0</span>
              </div>
              <div class="flex-between mb-3">
                <span class="text-sm text-secondary">Tasks Completed</span>
                <span class="text-sm font-bold text-primary-light" id="ana-my-completed">0</span>
              </div>
              <div class="flex-between mb-3">
                <span class="text-sm text-secondary">Approval Rate</span>
                <span class="text-sm font-bold" id="ana-my-rate">0%</span>
              </div>
              <div class="flex-between">
                <span class="text-sm text-secondary">On-Time Rate</span>
                <span class="text-sm font-bold" style="color:var(--success)" id="ana-my-ontime">0%</span>
              </div>
            </div>
          </div>
          ` : ''}

          <div class="card mb-6" style="background: linear-gradient(135deg, var(--bg-card), var(--bg-secondary))">
            <h3 class="font-semibold mb-4 flex gap-2 items-center">🏆 Leaderboard</h3>
            <div id="leaderboard-list">
              <!-- Rendered dynamically -->
            </div>
          </div>

          <div class="card">
            <h3 class="font-semibold mb-4">${isMember ? 'My Stats' : 'System Health'}</h3>
            <div class="flex-between mb-3">
              <span class="text-sm text-secondary">Completion Rate</span>
              <span class="text-sm font-bold text-success" id="stat-completion">0%</span>
            </div>
            <div class="flex-between mb-3">
              <span class="text-sm text-secondary">On-Time Rate</span>
              <span class="text-sm font-bold text-primary-light" id="stat-ontime">0%</span>
            </div>
            <div class="flex-between">
              <span class="text-sm text-secondary">${isMember ? 'Pending Tasks' : 'Active Members'}</span>
              <span class="text-sm font-bold" id="stat-active">0</span>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  async init() {
    this.setupRealtime();
    await this.loadData();
    this.renderCharts();
    this.renderLeaderboard();
    this.renderStats();
  },

  setupRealtime() {
    this._subs.forEach(unsub => unsub());
    this._subs = [];
    if (IS_BYPASS()) {
      this._subs.push(LocalStore.subscribe('task_assignments', () => { this.loadData().then(() => { this.renderCharts(); this.renderStats(); this.renderLeaderboard(); }); }));
    } else if (typeof supabase !== 'undefined') {
      const refresh = () => { this.loadData().then(() => { this.renderCharts(); this.renderStats(); this.renderLeaderboard(); }); };
      const channel = supabase.channel('analytics_realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'task_assignments' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'member_earnings' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, refresh)
        .subscribe();
      this._subs.push(() => { try { supabase.removeChannel(channel); } catch(e){} });
    }
  },

  async resetAllPoints() {
    if (!confirm('Are you sure you want to reset ALL points and earnings to 0? This cannot be undone.')) return;
    try {
      if (IS_BYPASS()) {
        const assignments = LocalStore.get('task_assignments').map(a => ({ ...a, points_earned: 0 }));
        LocalStore.set('task_assignments', assignments);
        const earnings = LocalStore.get('member_earnings').map(e => ({ ...e, total_earnings: 0, net_earnings: 0 }));
        LocalStore.set('member_earnings', earnings);
      } else {
        await supabase.from('task_assignments').update({ points_earned: 0 }).neq('id', '0');
        try { await supabase.from('member_earnings').update({ total_earnings: 0, net_earnings: 0 }).neq('id', '0'); } catch(e) {}
      }
      showToast('All points and earnings reset to 0', 'success');
      this.loadData().then(() => { this.renderCharts(); this.renderStats(); this.renderLeaderboard(); });
    } catch(err) {
      showToast('Failed to reset points: ' + err.message, 'error');
    }
  },

  async loadData() {
    if (IS_BYPASS()) {
      const assignments = LocalStore.get('task_assignments') || [];
      const profiles = LocalStore.get('profiles') || [];
      this.data.allAssignments = assignments;
      this.data.assignments = AppState.role === 'member' 
        ? assignments.filter(a => a.member_id === AppState.user.id) 
        : assignments;
      this._buildLeaderboard(assignments, profiles);
      this._buildStats(this.data.assignments);
      this.data.activeMembers = profiles.filter(p => p.status === 'active').length;
      return;
    }

    // --- Supabase Mode ---
    // 1. Fetch ALL assignments with profiles (for leaderboard + comparison)
    try {
      const { data: allAssign, error } = await supabase
        .from('task_assignments')
        .select('id, status, points_earned, late_penalty, created_at, reviewed_at, member_id, submitted_at, tasks(title, points, deadline)');
      if (error) console.warn('Analytics allAssign error:', error.message);
      this.data.allAssignments = allAssign || [];
    } catch(e) {
      console.warn('Analytics allAssign fetch error:', e);
      this.data.allAssignments = [];
    }

    // 2. Filter for current user if member
    this.data.assignments = AppState.role === 'member'
      ? this.data.allAssignments.filter(a => a.member_id === AppState.user.id)
      : this.data.allAssignments;

    // 3. Build leaderboard from assignments (reliable source)
    try {
      const { data: profiles } = await supabase.from('profiles').select('id, full_name, avatar_url, status');
      this._buildLeaderboard(this.data.allAssignments, profiles || []);
      this.data.activeMembers = (profiles || []).filter(p => p.status === 'active').length;
    } catch(e) {
      console.warn('Profiles fetch error:', e);
      this._buildLeaderboard(this.data.allAssignments, []);
    }

    // 4. Build stats
    this._buildStats(this.data.assignments);
  },

  _buildLeaderboard(assignments, profiles) {
    const memberPoints = {};
    const memberTasks = {};
    (assignments || []).filter(a => a.status === 'approved').forEach(a => {
      memberPoints[a.member_id] = (memberPoints[a.member_id] || 0) + (a.points_earned || a.tasks?.points || 0);
      memberTasks[a.member_id] = (memberTasks[a.member_id] || 0) + 1;
    });

    this.data.leaderboard = Object.keys(memberPoints).map(mid => {
      const profile = (profiles || []).find(p => p.id === mid);
      return {
        member_id: mid,
        total_points: memberPoints[mid],
        tasks_completed: memberTasks[mid] || 0,
        profiles: profile || { full_name: 'Member' }
      };
    }).sort((a,b) => b.total_points - a.total_points).slice(0, 10);
  },

  _buildStats(assignments) {
    const all = assignments || [];
    const total = all.length || 1;
    const completed = all.filter(a => a.status === 'approved').length;
    const late = all.filter(a => a.late_penalty > 0).length;
    const totalPoints = all.filter(a => a.status === 'approved').reduce((s, a) => s + (a.points_earned || a.tasks?.points || 0), 0);

    this.data.completionRate = Math.round((completed / total) * 100);
    this.data.onTimeRate = total > 0 ? Math.round(((total - late) / total) * 100) : 100;
    this.data.totalPoints = totalPoints;
    this.data.totalTasks = all.length;
    this.data.completedTasks = completed;
    this.data.pendingTasks = all.filter(a => ['pending','in_progress','revision'].includes(a.status)).length;
  },

  renderCharts() {
    // --- Chart 1: Weekly Productivity Bar ---
    const days = AgencyCharts.getDayLabels(7);
    const completedData = [0, 0, 0, 0, 0, 0, 0];
    const submittedData = [0, 0, 0, 0, 0, 0, 0];
    
    if (this.data.assignments) {
      this.data.assignments.forEach(a => {
        if (a.reviewed_at) {
          const d = new Date(a.reviewed_at);
          const now = new Date();
          const diff = Math.floor((now - d) / (1000 * 60 * 60 * 24));
          if (diff >= 0 && diff < 7 && a.status === 'approved') {
            completedData[6 - diff]++;
          }
        }
        if (a.submitted_at || (a.status === 'submitted' && a.created_at)) {
          const d = new Date(a.submitted_at || a.created_at);
          const now = new Date();
          const diff = Math.floor((now - d) / (1000 * 60 * 60 * 24));
          if (diff >= 0 && diff < 7) {
            submittedData[6 - diff]++;
          }
        }
      });
    }

    AgencyCharts.barChart('analytics-bar-chart', {
      labels: days,
      datasets: [
        { label: 'Approved', data: completedData, color: '#00B894' },
        { label: 'Submitted', data: submittedData, color: '#6C5CE7' }
      ],
      height: 250,
    });

    // --- Chart 2: Task Breakdown / Team Comparison ---
    const isMember = AppState.role === 'member';
    const compEl = document.getElementById('analytics-comparison-chart');
    if (!compEl) return;

    if (isMember) {
      // Member: show personal task status breakdown as donut
      const myAssign = this.data.assignments || [];
      const pending = myAssign.filter(a => a.status === 'pending').length;
      const inProgress = myAssign.filter(a => a.status === 'in_progress').length;
      const submitted = myAssign.filter(a => a.status === 'submitted').length;
      const approved = myAssign.filter(a => a.status === 'approved').length;
      const rejected = myAssign.filter(a => a.status === 'rejected').length;
      const revision = myAssign.filter(a => a.status === 'revision').length;

      if (myAssign.length > 0) {
        AgencyCharts.donutChart('analytics-comparison-chart', {
          data: [
            { label: 'Pending', value: pending || 0, color: '#FDCB6E' },
            { label: 'In Progress', value: inProgress || 0, color: '#74B9FF' },
            { label: 'Submitted', value: submitted || 0, color: '#6C5CE7' },
            { label: 'Approved', value: approved || 0, color: '#00B894' },
            { label: 'Rejected', value: rejected || 0, color: '#E17055' },
            { label: 'Revision', value: revision || 0, color: '#A29BFE' },
          ].filter(d => d.value > 0),
          size: 200,
          thickness: 35,
          centerValue: myAssign.length,
          centerLabel: 'Tasks',
        });
      } else {
        compEl.innerHTML = '<p class="text-sm text-muted text-center" style="padding:32px">No task data yet. Complete tasks to see your breakdown.</p>';
      }
    } else {
      // Admin: team comparison bar chart
      if (this.data.leaderboard && this.data.leaderboard.length > 0) {
        const topUsers = this.data.leaderboard.slice(0, 5);
        const userLabels = topUsers.map(u => u.profiles?.full_name?.split(' ')[0] || 'User');
        const pointsData = topUsers.map(u => u.total_points || 0);
        const tasksData = topUsers.map(u => u.tasks_completed || 0);

        AgencyCharts.barChart('analytics-comparison-chart', {
          labels: userLabels,
          datasets: [
            { label: 'Points Earned', data: pointsData, color: '#00CEC9' },
            { label: 'Tasks Done', data: tasksData, color: '#6C5CE7' }
          ],
          height: 250,
        });
      } else {
        compEl.innerHTML = '<p class="text-sm text-muted text-center" style="padding:32px">No performance data yet. Approve tasks to see comparisons.</p>';
      }
    }

    // --- Chart 3: Activity Heatmap (last 35 days) ---
    const heatmapData = new Array(35).fill(0);
    const heatmapLabels = [];
    for (let i = 34; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      heatmapLabels.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
      const dayStr = d.toISOString().split('T')[0];
      
      // Count activity for this day
      (this.data.assignments || []).forEach(a => {
        const created = a.created_at ? a.created_at.split('T')[0] : '';
        const reviewed = a.reviewed_at ? a.reviewed_at.split('T')[0] : '';
        if (created === dayStr) heatmapData[34 - i]++;
        if (reviewed === dayStr) heatmapData[34 - i]++;
      });
    }

    AgencyCharts.heatmap('analytics-heatmap', {
      data: heatmapData,
      labels: heatmapLabels,
      cols: 7,
      color: '#00CEC9'
    });

    // --- Update stat cards ---
    const totalEl = document.getElementById('ana-total-tasks');
    const compEls = document.getElementById('ana-completed');
    const ptsEl = document.getElementById('ana-points');
    const rateEl = document.getElementById('ana-rate');
    if (totalEl) totalEl.textContent = this.data.totalTasks || 0;
    if (compEls) compEls.textContent = this.data.completedTasks || 0;
    if (ptsEl) ptsEl.textContent = this.data.totalPoints || 0;
    if (rateEl) rateEl.textContent = `${this.data.completionRate || 0}%`;

    // Member personal sidebar stats
    if (AppState.role === 'member') {
      const myPts = document.getElementById('ana-my-points');
      const myComp = document.getElementById('ana-my-completed');
      const myRate = document.getElementById('ana-my-rate');
      const myOntime = document.getElementById('ana-my-ontime');
      if (myPts) myPts.textContent = this.data.totalPoints || 0;
      if (myComp) myComp.textContent = this.data.completedTasks || 0;
      if (myRate) myRate.textContent = `${this.data.completionRate || 0}%`;
      if (myOntime) myOntime.textContent = `${this.data.onTimeRate || 0}%`;
    }
  },

  renderLeaderboard() {
    const list = document.getElementById('leaderboard-list');
    if (!list) return;

    if (!this.data.leaderboard || this.data.leaderboard.length === 0) {
      list.innerHTML = '<p class="text-sm text-muted" style="padding:8px">No performance data yet. Complete and approve tasks to populate the leaderboard.</p>';
      return;
    }

    const currentUserId = AppState.user?.id;
    list.innerHTML = this.data.leaderboard.map((user, i) => {
      const isMe = user.member_id === currentUserId;
      const medals = ['🥇', '🥈', '🥉'];
      const rankDisplay = i < 3 ? medals[i] : `#${i + 1}`;
      return `
        <div class="flex-between p-3" style="border-bottom:1px solid rgba(255,255,255,0.05); ${isMe ? 'background:rgba(108,92,231,0.1);border-radius:8px;' : ''} animation: slideIn 0.3s ease-out forwards" ${isMe ? '' : `onclick="MembersModule.viewProfile('${user.member_id}')" style="cursor:pointer"`}>
          <div class="flex gap-3 items-center">
            <div style="width:28px; text-align:center; font-size:${i < 3 ? '16px' : '12px'}; font-weight:800">${rankDisplay}</div>
            ${user.profiles?.avatar_url 
              ? `<img src="${user.profiles.avatar_url}" style="width:32px;height:32px;border-radius:50%;object-fit:cover">`
              : `<div class="avatar" style="width:32px;height:32px;font-size:12px">${getInitials(user.profiles?.full_name)}</div>`}
            <div>
              <div class="text-sm font-semibold">${user.profiles?.full_name?.split(' ')[0] || 'Unknown'} ${isMe ? '<span class="badge badge-primary" style="font-size:9px">YOU</span>' : ''}</div>
              <div class="text-xs text-muted">${user.tasks_completed} tasks done</div>
            </div>
          </div>
          <div class="text-sm font-bold text-primary-light">${user.total_points || 0} pts</div>
        </div>
      `;
    }).join('');
  },

  renderStats() {
    const c = document.getElementById('stat-completion');
    const o = document.getElementById('stat-ontime');
    const a = document.getElementById('stat-active');
    if (c) c.textContent = `${this.data.completionRate || 0}%`;
    if (o) o.textContent = `${this.data.onTimeRate || 0}%`;
    if (a) {
      if (AppState.role === 'member') {
        a.textContent = this.data.pendingTasks || 0;
      } else {
        a.textContent = this.data.activeMembers || 0;
      }
    }
  }
};
