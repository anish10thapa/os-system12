// ============================================================
// AGENCY OS - AUDIT LOGS MODULE (Super Admin Only)
// ============================================================

const AuditModule = {
  data: {
    logs: []
  },
  _subs: [],

  render() {
    return `
      <div class="page-header">
        <div>
          <h1>Audit Logs</h1>
          <p class="text-secondary text-sm">System-wide activity tracking and security monitoring</p>
        </div>
        <div class="actions">
          <div class="topbar-search">
            <span style="width:14px;height:14px">${icon('search', 14)}</span>
            <input type="text" id="audit-search" placeholder="Search logs..." style="background:transparent;border:none;font-size:var(--fs-sm);width:150px" onkeyup="AuditModule.filterLogs(this.value)">
          </div>
          <button class="btn btn-secondary" onclick="AuditModule.exportCSV()">${icon('download', 16)} Export CSV</button>
        </div>
      </div>

      <div class="card p-0">
        <div class="table-container" style="border:none">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User</th>
                <th>Action</th>
                <th>Entity Type</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody id="audit-table-body">
              <tr><td colspan="5" class="text-center p-4"><div class="loader"></div></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  async init() {
    if (AppState.role !== 'super_admin') {
      navigateTo('dashboard');
      return;
    }
    this.setupRealtime();
    await this.loadLogs();
  },

  setupRealtime() {
    this._subs.forEach(unsub => unsub());
    this._subs = [];
    if (IS_BYPASS()) {
      this._subs.push(LocalStore.subscribe('audit_logs', () => { this.loadLogs(); }));
    }
  },

  async loadLogs() {
    if (IS_BYPASS()) {
      const logs = LocalStore.get('audit_logs').sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
      const profiles = LocalStore.get('profiles');
      this.data.logs = logs.map(log => ({
        ...log,
        profiles: profiles.find(p => p.id === log.user_id) || { full_name: 'System' }
      }));
      this.renderTable();
      return;
    }

    const { data } = await supabase
      .from('audit_logs')
      .select('*, profiles(full_name)')
      .order('created_at', { ascending: false })
      .limit(100);
    
    this.data.logs = data || [];
    this.renderTable();
  },

  renderTable() {
    const tbody = document.getElementById('audit-table-body');
    if (!tbody) return;

    if (this.data.logs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center p-4 text-muted">No logs found</td></tr>`;
      return;
    }

    tbody.innerHTML = this.data.logs.map(log => {
      let detailsStr = '';
      if (log.after_state) {
        detailsStr = JSON.stringify(log.after_state).substring(0, 50);
        if (detailsStr.length === 50) detailsStr += '...';
      }

      return `
        <tr class="log-row" style="animation: slideIn 0.3s ease-out forwards">
          <td class="text-xs text-muted" style="white-space:nowrap">${formatDateTime(log.created_at)}</td>
          <td><span class="font-medium text-sm user-name">${log.profiles?.full_name || 'System'}</span></td>
          <td><span class="badge badge-info log-action">${log.action}</span></td>
          <td class="text-sm" style="text-transform:capitalize">${log.entity_type}</td>
          <td class="text-xs font-mono text-muted log-details">${detailsStr}</td>
        </tr>
      `;
    }).join('');
  },

  filterLogs(query) {
    const q = query.toLowerCase();
    document.querySelectorAll('.log-row').forEach(row => {
      const text = row.textContent.toLowerCase();
      row.style.display = text.includes(q) ? '' : 'none';
    });
  },

  exportCSV() {
    if (this.data.logs.length === 0) return;
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Timestamp,User,Action,Entity Type,Details\n";
    
    this.data.logs.forEach(row => {
      const user = row.profiles?.full_name || 'System';
      const details = JSON.stringify(row.after_state).replace(/"/g, '""');
      csvContent += `"${row.created_at}","${user}","${row.action}","${row.entity_type}","${details}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `audit_logs_${new Date().getTime()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};
