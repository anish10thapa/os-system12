// ============================================================
// AGENCY OS - FINANCE MODULE (Real-Time + Charts)
// ============================================================

const FinanceModule = {
  data: {
    income: [],
    expenses: [],
    distributions: [],
    myEarnings: []
  },
  _subs: [],

  render() {
    if (AppState.role === 'member') return this.renderMember();
    return this.renderAdmin();
  },

  async init() {
    this.setupRealtime();
    await this.loadData();
    this.renderTables();
    this.renderDistribution();
    this.renderCharts();
  },

  setupRealtime() {
    this._subs.forEach(unsub => unsub());
    this._subs = [];
    if (IS_BYPASS()) {
      this._subs.push(LocalStore.subscribe('finance_income', () => { this.loadData().then(() => { this.renderTables(); this.renderCharts(); }); }));
      this._subs.push(LocalStore.subscribe('finance_expenses', () => { this.loadData().then(() => { this.renderTables(); this.renderCharts(); }); }));
      this._subs.push(LocalStore.subscribe('finance_distributions', () => { this.loadData().then(() => { this.renderDistribution(); }); }));
    }
  },

  async loadData() {
    if (IS_BYPASS()) {
      if (AppState.role === 'member') {
        this.data.myEarnings = LocalStore.query('member_earnings', e => e.member_id === AppState.user.id).sort((a,b) => b.period.localeCompare(a.period));
      } else {
        this.data.income = LocalStore.get('finance_income').sort((a,b) => new Date(b.date) - new Date(a.date));
        this.data.expenses = LocalStore.get('finance_expenses').sort((a,b) => new Date(b.date) - new Date(a.date));
        this.data.distributions = LocalStore.get('finance_distributions').sort((a,b) => b.period.localeCompare(a.period));
      }
      return;
    }
    
    if (AppState.role === 'member') {
      const { data } = await supabase.from('member_earnings').select('*').eq('member_id', AppState.user.id).order('period', { ascending: false });
      this.data.myEarnings = data || [];
    } else {
      const { data: income } = await supabase.from('finance_income').select('*').order('date', { ascending: false }).limit(50);
      const { data: expenses } = await supabase.from('finance_expenses').select('*').order('date', { ascending: false }).limit(50);
      const { data: distributions } = await supabase.from('finance_distributions').select('*').order('period', { ascending: false });
      
      this.data.income = income || [];
      this.data.expenses = expenses || [];
      this.data.distributions = distributions || [];
    }
  },

  renderMember() {
    return `
      <div class="page-header">
        <div>
          <h1>My Earnings</h1>
          <p class="text-secondary text-sm">Track your salary, bonuses, and points</p>
        </div>
      </div>
      <div class="card">
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>Period</th>
                <th>Total Points</th>
                <th>Base Salary</th>
                <th>Bonus</th>
                <th>Net Earnings</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody id="member-earnings-table">
              <tr><td colspan="6" class="text-center p-4"><div class="loader"></div></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  renderAdmin() {
    return `
      <div class="page-header">
        <div>
          <h1>Finance Management</h1>
          <p class="text-secondary text-sm">Income, Expenses, and Profit Distribution</p>
        </div>
        <div class="actions">
          ${AppState.role === 'super_admin' ? `
            <button class="btn btn-secondary" onclick="FinanceModule.runDistribution()">Run Monthly Distribution</button>
          ` : ''}
          <button class="btn btn-danger" onclick="FinanceModule.openModal('expense')">${icon('plus', 16)} Add Expense</button>
          <button class="btn btn-success" onclick="FinanceModule.openModal('income')">${icon('plus', 16)} Add Income</button>
        </div>
      </div>

      <div class="grid gap-6 mb-6" style="grid-template-columns: 1fr 1fr">
        <div class="card">
          <h3 class="font-semibold mb-4">Income Sources</h3>
          <div id="finance-income-chart" style="padding:16px 0"></div>
        </div>
        <div class="card">
          <h3 class="font-semibold mb-4">Expense Breakdown</h3>
          <div id="finance-expense-chart" style="padding:16px 0"></div>
        </div>
      </div>

      <div class="grid gap-6 mb-6" style="grid-template-columns: 2fr 1fr">
        <div>
          <div class="tabs mb-4" id="finance-tabs">
            <div class="tab active" data-tab="income" onclick="FinanceModule.switchTab('income')">Income Ledger</div>
            <div class="tab" data-tab="expenses" onclick="FinanceModule.switchTab('expenses')">Expense Ledger</div>
          </div>
          <div class="card p-0">
            <div class="table-container" style="border:none">
              <table id="ledger-table">
                <!-- Rendered dynamically -->
              </table>
            </div>
          </div>
        </div>

        <div>
          <div class="card mb-6" id="distribution-card">
            <!-- Rendered dynamically -->
          </div>
        </div>
      </div>

      <!-- Add Transaction Modal -->
      <div class="modal-overlay" id="transaction-modal">
        <div class="modal" style="max-width:400px">
          <div class="modal-header">
            <h3 class="modal-title" id="tx-title">Add Transaction</h3>
            <button class="btn-icon" onclick="FinanceModule.closeModal()">${icon('close')}</button>
          </div>
          <form id="tx-form" onsubmit="FinanceModule.handleTransaction(event)">
            <input type="hidden" id="tx-type">
            <div class="input-group mb-4">
              <label>Title</label>
              <input type="text" id="tx-name" class="input" required>
            </div>
            <div class="input-group mb-4">
              <label>Amount (USD)</label>
              <input type="number" id="tx-amount" class="input" step="0.01" min="0.01" required>
            </div>
            <div class="input-group mb-4">
              <label>Category</label>
              <select id="tx-category" class="select" required>
                <!-- Rendered dynamically -->
              </select>
            </div>
            <div class="input-group mb-4">
              <label>Date</label>
              <input type="date" id="tx-date" class="input" required>
            </div>
            <div class="flex justify-end gap-2 mt-6">
              <button type="button" class="btn btn-secondary" onclick="FinanceModule.closeModal()">Cancel</button>
              <button type="submit" class="btn btn-primary">Save</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  renderCharts() {
    if (AppState.role === 'member') return;

    // Aggregate income by category
    const incomeCats = {};
    let totalIncome = 0;
    this.data.income.forEach(i => {
      incomeCats[i.category] = (incomeCats[i.category] || 0) + Number(i.amount);
      totalIncome += Number(i.amount);
    });
    const incomeData = Object.keys(incomeCats).map(k => ({
      label: k.replace('_', ' ').toUpperCase(),
      value: incomeCats[k]
    }));

    AgencyCharts.donutChart('finance-income-chart', {
      data: incomeData.length ? incomeData : [{label:'No Data', value:1, color:'#3A3A5C'}],
      size: 180, thickness: 25,
      centerValue: formatCurrency(totalIncome), centerLabel: 'Total Income'
    });

    // Aggregate expenses by category
    const expenseCats = {};
    let totalExp = 0;
    this.data.expenses.forEach(e => {
      expenseCats[e.category] = (expenseCats[e.category] || 0) + Number(e.amount);
      totalExp += Number(e.amount);
    });
    const expenseData = Object.keys(expenseCats).map(k => ({
      label: k.replace('_', ' ').toUpperCase(),
      value: expenseCats[k]
    }));

    AgencyCharts.donutChart('finance-expense-chart', {
      data: expenseData.length ? expenseData : [{label:'No Data', value:1, color:'#3A3A5C'}],
      size: 180, thickness: 25,
      centerValue: formatCurrency(totalExp), centerLabel: 'Total Expenses'
    });
  },

  renderTables() {
    if (AppState.role === 'member') {
      const tbody = document.getElementById('member-earnings-table');
      if (!tbody) return;
      if (this.data.myEarnings.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-muted">No earnings data available</td></tr>';
        return;
      }
      tbody.innerHTML = this.data.myEarnings.map(e => `
        <tr style="animation: chartFadeIn 0.3s ease-out forwards">
          <td><b>${e.period}</b></td>
          <td>${e.total_points}</td>
          <td>${formatCurrency(e.salary)}</td>
          <td>${formatCurrency(e.bonus)}</td>
          <td><b class="text-success">${formatCurrency(e.net_earnings)}</b></td>
          <td><span class="badge badge-${e.paid ? 'success' : 'warning'}">${e.paid ? 'Paid' : 'Pending'}</span></td>
        </tr>
      `).join('');
      return;
    }

    this.switchTab('income');
  },

  switchTab(tab) {
    if (AppState.role === 'member') return;
    document.querySelectorAll('#finance-tabs .tab').forEach(el => el.classList.remove('active'));
    document.querySelector(`#finance-tabs .tab[data-tab="${tab}"]`).classList.add('active');

    const table = document.getElementById('ledger-table');
    const isIncome = tab === 'income';
    const data = isIncome ? this.data.income : this.data.expenses;

    let html = `
      <thead>
        <tr>
          <th>Date</th>
          <th>Title</th>
          <th>Category</th>
          <th class="text-right">Amount</th>
        </tr>
      </thead>
      <tbody>
    `;

    if (data.length === 0) {
      html += `<tr><td colspan="4" class="text-center p-4 text-muted">No ${tab} records found</td></tr>`;
    } else {
      html += data.map(row => `
        <tr style="animation: chartFadeIn 0.3s ease-out forwards">
          <td>${formatDate(row.date)}</td>
          <td>${row.title}</td>
          <td><span class="tag" style="text-transform:capitalize">${row.category.replace('_', ' ')}</span></td>
          <td class="text-right font-bold ${isIncome ? 'text-success' : 'text-danger'}">
            ${isIncome ? '+' : '-'}${formatCurrency(row.amount)}
          </td>
        </tr>
      `).join('');
    }

    html += '</tbody>';
    table.innerHTML = html;
  },

  renderDistribution() {
    if (AppState.role === 'member') return;
    const card = document.getElementById('distribution-card');
    if (!card) return;

    const latest = this.data.distributions[0];

    if (!latest) {
      card.innerHTML = `
        <h3 class="font-semibold mb-4">Latest Distribution</h3>
        <p class="text-muted text-sm">No distributions have been run yet.</p>
      `;
      return;
    }

    card.innerHTML = `
      <div class="flex-between mb-4">
        <h3 class="font-semibold">Latest Distribution</h3>
        <span class="badge badge-primary">${latest.period}</span>
      </div>
      <div class="mb-4">
        <div class="flex-between text-sm mb-1"><span class="text-muted">Total Income</span> <span class="text-success">${formatCurrency(latest.total_income)}</span></div>
        <div class="flex-between text-sm mb-1"><span class="text-muted">Total Expenses</span> <span class="text-danger">${formatCurrency(latest.total_expenses)}</span></div>
        <div class="flex-between text-sm font-bold mt-2 pt-2" style="border-top:1px solid var(--border-color)">
          <span>Net Profit</span> <span style="color:var(--primary-light)">${formatCurrency(latest.net_profit)}</span>
        </div>
      </div>
      
      <h4 class="font-medium text-sm mb-3">Profit Allocation</h4>
      <div class="flex flex-col gap-3">
        ${DashboardModule.distributionBar('Member Pool (50%)', latest.member_pool, 50, 'var(--primary)')}
        ${DashboardModule.distributionBar('Super Admin (20%)', latest.super_admin_salary, 20, 'var(--accent)')}
        ${DashboardModule.distributionBar('Expense Reserve (10%)', latest.expense_reserve, 10, 'var(--warning)')}
        ${DashboardModule.distributionBar('Backup Fund (20%)', latest.backup_fund, 20, 'var(--success)')}
      </div>
    `;
  },

  openModal(type) {
    document.getElementById('tx-type').value = type;
    document.getElementById('tx-title').textContent = type === 'income' ? 'Add Income' : 'Add Expense';
    document.getElementById('tx-date').valueAsDate = new Date();
    
    const catSelect = document.getElementById('tx-category');
    if (type === 'income') {
      catSelect.innerHTML = `
        <option value="client_payment">Client Payment</option>
        <option value="project_revenue">Project Revenue</option>
        <option value="bonus">Bonus</option>
        <option value="other">Other</option>
      `;
    } else {
      catSelect.innerHTML = `
        <option value="salary">Salary</option>
        <option value="subscription">Subscription</option>
        <option value="marketing">Marketing</option>
        <option value="misc">Miscellaneous</option>
      `;
    }
    
    document.getElementById('transaction-modal').classList.add('active');
  },

  closeModal() {
    document.getElementById('transaction-modal').classList.remove('active');
    document.getElementById('tx-form').reset();
  },

  async handleTransaction(e) {
    e.preventDefault();
    const type = document.getElementById('tx-type').value;
    const title = document.getElementById('tx-name').value;
    const amount = document.getElementById('tx-amount').value;
    const category = document.getElementById('tx-category').value;
    const date = document.getElementById('tx-date').value;

    const table = type === 'income' ? 'finance_income' : 'finance_expenses';

    try {
      if (IS_BYPASS()) {
        LocalStore.insert(table, { title, amount, category, date, created_by: AppState.user.id });
        LocalStore.logAudit('add_transaction', 'finance', null, { type, amount, category });
      } else {
        const { error } = await supabase.from(table).insert({ title, amount, category, date, created_by: AppState.user.id });
        if (error) throw error;
      }

      showToast(`${type.charAt(0).toUpperCase() + type.slice(1)} added successfully`, 'success');
      this.closeModal();
      if (!IS_BYPASS()) this.init();
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async runDistribution() {
    const confirm = await showConfirm(
      'Run Profit Distribution',
      'This will calculate the current month\'s net profit and allocate member salaries based on points. Proceed?'
    );
    if (!confirm) return;

    try {
      const now = new Date();
      const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      
      if (IS_BYPASS()) {
        const existing = LocalStore.query('finance_distributions', d => d.period === period);
        if (existing.length > 0) throw new Error('Distribution for this month has already been run.');
        
        // Manual calculation for bypass
        const income = LocalStore.query('finance_income', i => i.date.startsWith(period)).reduce((s,i) => s + Number(i.amount), 0);
        const expenses = LocalStore.query('finance_expenses', e => e.date.startsWith(period)).reduce((s,e) => s + Number(e.amount), 0);
        const net = income - expenses;
        if (net <= 0) { showToast('Net profit is 0 or negative. No distribution calculated.', 'warning'); return; }
        
        LocalStore.insert('finance_distributions', {
          period, total_income: income, total_expenses: expenses, net_profit: net,
          member_pool: net * 0.5, super_admin_salary: net * 0.2, expense_reserve: net * 0.1, backup_fund: net * 0.2
        });
      } else {
        const { data: existing } = await supabase.from('finance_distributions').select('id').eq('period', period);
        if (existing && existing.length > 0) throw new Error('Distribution for this month has already been run.');
        const { data, error } = await supabase.rpc('calculate_distribution', { p_period: period });
        if (error) throw error;
        const dist = typeof data === 'string' ? JSON.parse(data) : data;
        if (dist.net_profit <= 0) { showToast('Net profit is 0 or negative. No distribution calculated.', 'warning'); return; }
        
        await supabase.from('finance_distributions').insert({
          period, total_income: dist.income, total_expenses: dist.expenses, net_profit: dist.net_profit,
          member_pool: dist.member_pool, super_admin_salary: dist.super_admin_salary, expense_reserve: dist.expense_reserve, backup_fund: dist.backup_fund
        });
      }
      showToast('Monthly distribution completed successfully!', 'success');
      if (!IS_BYPASS()) this.init();

    } catch (err) {
      showToast(err.message, 'error');
    }
  }
};
