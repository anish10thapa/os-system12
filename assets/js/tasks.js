// ============================================================
// AGENCY OS - TASKS MODULE (Real-Time CRUD)
// ============================================================

const TasksModule = {
  data: {
    tasks: [],
    assignments: [],
    members: []
  },
  _subs: [],

  render() {
    return `
      <div class="page-header" style="flex-wrap: wrap; gap: 16px;">
        <div>
          <h1>Task Management</h1>
          <p class="text-secondary text-sm">Manage tasks, submissions, and approvals</p>
        </div>
        <div style="flex:1; min-width: 250px; max-width: 400px;" id="tasks-header-chart">
          <!-- Sparkline goes here -->
        </div>
        <div class="actions">
          ${(AppState.role === 'super_admin' || AppState.role === 'admin') ? 
            `<button class="btn btn-primary" onclick="TasksModule.openCreateModal()">
              ${icon('plus', 16)} Create Task
            </button>` : ''}
        </div>
      </div>

      <div class="tabs mb-6" id="task-tabs">
        <div class="tab active" data-tab="active" onclick="TasksModule.switchTab('active')">Active Tasks</div>
        ${(AppState.role === 'super_admin' || AppState.role === 'admin') ? 
          `<div class="tab" data-tab="review" onclick="TasksModule.switchTab('review')">Pending Review</div>
           <div class="tab" data-tab="all" onclick="TasksModule.switchTab('all')">All Tasks</div>` 
          : `<div class="tab" data-tab="completed" onclick="TasksModule.switchTab('completed')">Completed</div>`}
      </div>

      <div id="tasks-container" class="grid gap-4" style="grid-template-columns: repeat(auto-fill, minmax(300px, 1fr))">
        <!-- Tasks rendered here -->
      </div>

      <!-- Create Task Modal -->
      <div class="modal-overlay" id="create-task-modal">
        <div class="modal" style="max-width:600px">
          <div class="modal-header">
            <h3 class="modal-title">Create New Task</h3>
            <button class="btn-icon" onclick="TasksModule.closeModal('create-task-modal')">${icon('close')}</button>
          </div>
          <form id="create-task-form" onsubmit="TasksModule.handleCreate(event)">
            <div class="grid-2 gap-4 mb-4">
              <div class="input-group" style="grid-column: span 2">
                <label>Task Title</label>
                <input type="text" id="task-title" class="input" required>
              </div>
              <div class="input-group" style="grid-column: span 2">
                <label>Description</label>
                <textarea id="task-desc" class="textarea" required></textarea>
              </div>
              <div class="input-group">
                <label>Task Type</label>
                <select id="task-type" class="select">
                  <option value="one_time">One-time</option>
                  <option value="two_time">Two-time</option>
                  <option value="weekly">Weekly Recurring</option>
                </select>
              </div>
              <div class="input-group">
                <label>Priority</label>
                <select id="task-priority" class="select">
                  <option value="low">Low</option>
                  <option value="medium" selected>Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div class="input-group">
                <label>Deadline</label>
                <input type="datetime-local" id="task-deadline" class="input" required>
              </div>
              <div class="input-group">
                <label>Points Value</label>
                <input type="number" id="task-points" class="input" value="10" min="1" required>
              </div>
              <div class="input-group" style="grid-column: span 2">
                <label>Assign To (Members) — hold Ctrl/Cmd to select multiple</label>
                <select id="task-assignees" class="select" multiple style="height: 120px">
                  <!-- Loaded dynamically -->
                </select>
                <p class="text-xs text-muted mt-1" id="assignee-count">No members loaded</p>
              </div>
            </div>
            <div class="flex gap-3" style="justify-content: flex-end; margin-top: 24px">
              <button type="button" class="btn btn-secondary" onclick="TasksModule.closeModal('create-task-modal')">Cancel</button>
              <button type="submit" class="btn btn-primary" id="create-task-btn">Create Task</button>
            </div>
          </form>
        </div>
      </div>

      <!-- View/Submit Task Modal -->
      <div class="modal-overlay" id="view-task-modal">
        <div class="modal" style="max-width: 600px" id="view-task-content">
          <!-- Rendered dynamically -->
        </div>
      </div>
    `;
  },

  async init() {
    await this.loadData();
    this.renderTasks('active');
    
    if (AppState.role !== 'member') {
      await this.loadMembersForSelect();
    }
  },

  refreshUI() {
    const activeTab = document.querySelector('#task-tabs .tab.active')?.dataset.tab || 'active';
    this.renderTasks(activeTab);
    this.renderHeaderChart();
  },

  async loadData() {
    try {
      if (AppState.role === 'member') {
        const { data, error } = await supabase
          .from('task_assignments')
          .select('*, tasks(*)')
          .eq('member_id', AppState.user.id);
        if (error) console.warn('loadData assignments error:', error.message);
        // Sort assignments by task deadline (descending)
        this.data.assignments = (data || []).sort((a,b) => new Date(b.tasks?.deadline || 0) - new Date(a.tasks?.deadline || 0));
      } else {
        const { data: tasks, error: tasksError } = await supabase
          .from('tasks')
          .select('*, profiles(full_name)')
          .order('created_at', { ascending: false });
        if (tasksError) console.warn('loadData tasks error:', tasksError.message);
        this.data.tasks = tasks || [];

        const { data: assignments, error: assignError } = await supabase
          .from('task_assignments')
          .select('*, tasks(*), profiles!task_assignments_member_id_fkey(full_name, avatar_url)');
        if (assignError) console.warn('loadData assignments error:', assignError.message);
        this.data.assignments = assignments || [];
      }
    } catch (err) {
      console.error('TasksModule.loadData error:', err);
    }

    this.renderHeaderChart();
  },

  async loadMembersForSelect() {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, role')
        .in('status', ['active'])
        .neq('role', 'super_admin');
      
      if (error) {
        console.warn('loadMembersForSelect error:', error.message);
        return;
      }
      
      this.data.members = data || [];
      const select = document.getElementById('task-assignees');
      const countEl = document.getElementById('assignee-count');
      
      if (select && this.data.members.length > 0) {
        select.innerHTML = this.data.members.map(m => 
          `<option value="${m.id}">${m.full_name} (${m.role})</option>`
        ).join('');
        if (countEl) countEl.textContent = `${this.data.members.length} member(s) available`;
      } else if (select) {
        select.innerHTML = '<option disabled>No members found — create members first</option>';
        if (countEl) countEl.textContent = 'No members available. Add team members first.';
      }
    } catch (err) {
      console.error('loadMembersForSelect error:', err);
    }
  },

  renderHeaderChart() {
    const el = document.getElementById('tasks-header-chart');
    if (!el) return;

    let total = 0, completed = 0;
    
    if (AppState.role === 'member') {
      total = this.data.assignments.length;
      completed = this.data.assignments.filter(a => ['approved', 'submitted'].includes(a.status)).length;
    } else {
      total = this.data.assignments.length;
      completed = this.data.assignments.filter(a => ['approved', 'submitted'].includes(a.status)).length;
    }

    if (total === 0) total = 1; // avoid /0
    
    try {
      AgencyCharts.progressRing('tasks-header-chart', (completed / total) * 100, {
        size: 48,
        thickness: 6,
        color: '#00B894',
        label: ''
      });
      
      // Add text next to it
      const existing = el.querySelector('.chart-text-wrapper');
      if (!existing) {
        el.innerHTML += `<div class="chart-text-wrapper" style="margin-left:64px; margin-top:-44px; padding-bottom:8px;">
          <div style="font-size:12px; font-weight:600; color:var(--text-primary)">Task Completion</div>
          <div style="font-size:11px; color:var(--text-muted)">${completed} of ${total} tasks done</div>
        </div>`;
      } else {
        existing.innerHTML = `
          <div style="font-size:12px; font-weight:600; color:var(--text-primary)">Task Completion</div>
          <div style="font-size:11px; color:var(--text-muted)">${completed} of ${total} tasks done</div>
        `;
      }
    } catch (e) {
      console.warn('renderHeaderChart error:', e);
    }
  },

  switchTab(tab) {
    document.querySelectorAll('#task-tabs .tab').forEach(el => el.classList.remove('active'));
    const targetTab = document.querySelector(`#task-tabs .tab[data-tab="${tab}"]`);
    if (targetTab) targetTab.classList.add('active');
    this.renderTasks(tab);
  },

  renderTasks(tab) {
    const container = document.getElementById('tasks-container');
    if (!container) return;

    let items = [];
    
    if (AppState.role === 'member') {
      if (tab === 'active') {
        items = this.data.assignments.filter(a => ['pending', 'in_progress', 'revision'].includes(a.status));
      } else if (tab === 'completed') {
        items = this.data.assignments.filter(a => ['submitted', 'approved', 'rejected'].includes(a.status));
      }
      
      if (items.length === 0) {
        container.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>No tasks found</h3><p>You have no tasks in this category.</p></div>';
        return;
      }
      container.innerHTML = items.map(a => this.taskCard(a.tasks, a)).join('');
      
    } else {
      if (tab === 'active') {
        items = this.data.tasks.filter(t => t.status !== 'completed');
        container.innerHTML = items.map(t => this.taskCard(t, null)).join('');
      } else if (tab === 'review') {
        items = this.data.assignments.filter(a => a.status === 'submitted');
        container.innerHTML = items.map(a => this.taskCard(a.tasks, a)).join('');
      } else {
        items = this.data.tasks;
        container.innerHTML = items.map(t => this.taskCard(t, null)).join('');
      }
      
      if (items.length === 0) {
        container.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>No tasks found</h3><p>There are no tasks to display.</p></div>';
      }
    }
  },

  taskCard(task, assignment) {
    if (!task) return '';
    const status = assignment ? assignment.status : task.status;
    const statusColors = { pending: 'warning', in_progress: 'info', submitted: 'primary', approved: 'success', rejected: 'danger', revision: 'warning' };
    const color = statusColors[status] || 'info';
    
    const assigneeStr = assignment?.profiles ? `<div class="text-xs text-muted mt-2">Assignee: ${assignment.profiles.full_name}</div>` : '';

    return `
      <div class="card" style="cursor:pointer; animation: slideIn 0.3s ease-out forwards;" onclick="TasksModule.openViewModal('${task.id}', '${assignment ? assignment.id : ''}')">
        <div class="flex-between mb-3">
          <span class="badge badge-${color}">${(status || '').replace('_', ' ').toUpperCase()}</span>
          <span class="text-xs font-semibold ${task.priority === 'urgent' ? 'text-danger' : 'text-muted'}">
            ${(task.priority || 'medium').toUpperCase()}
          </span>
        </div>
        <h3 class="font-semibold mb-2" style="font-size:var(--fs-md)">${task.title}</h3>
        <p class="text-sm text-secondary mb-4 truncate">${task.description || 'No description'}</p>
        
        <div class="flex-between" style="border-top:1px solid var(--border-color); padding-top:12px">
          <div class="flex gap-2" style="align-items:center">
            <span class="text-xs text-muted">${icon('calendar', 14)}</span>
            <span class="text-xs text-muted">${formatDate(task.deadline)}</span>
          </div>
          <div class="flex gap-2" style="align-items:center">
            <span class="text-xs font-bold" style="color:var(--primary-light)">${task.points || 0} pts</span>
          </div>
        </div>
        ${assigneeStr}
      </div>
    `;
  },

  openCreateModal() {
    document.getElementById('create-task-modal').classList.add('active');
    // Ensure members are loaded
    if (AppState.role !== 'member') {
      this.loadMembersForSelect();
    }
  },

  closeModal(id) {
    document.getElementById(id).classList.remove('active');
  },

  async handleCreate(e) {
    e.preventDefault();
    
    const btn = document.getElementById('create-task-btn');
    const title = document.getElementById('task-title').value.trim();
    const desc = document.getElementById('task-desc').value.trim();
    const type = document.getElementById('task-type').value;
    const priority = document.getElementById('task-priority').value;
    const deadline = document.getElementById('task-deadline').value;
    const points = parseInt(document.getElementById('task-points').value) || 10;
    
    const select = document.getElementById('task-assignees');
    const assignees = Array.from(select.selectedOptions).map(opt => opt.value);
    
    if (!title) {
      showToast('Please enter a task title', 'error');
      return;
    }

    if (assignees.length === 0) {
      showToast('Please assign the task to at least one member. Hold Ctrl/Cmd to select multiple.', 'error');
      return;
    }

    // Disable button to prevent double-submit
    btn.disabled = true;
    btn.textContent = 'Creating...';

    try {
      // Step 1: Create the task
      const { data: task, error: taskError } = await supabase
        .from('tasks')
        .insert({
          title, 
          description: desc, 
          task_type: type, 
          priority,
          deadline: new Date(deadline).toISOString(), 
          points, 
          status: 'pending',
          created_by: AppState.user.id
        })
        .select()
        .single();

      if (taskError) throw taskError;

      // Step 2: Create assignments for each selected member
      const assignmentRows = assignees.map(memberId => ({
        task_id: task.id,
        member_id: memberId,
        status: 'pending'
      }));
      
      const { error: assignError } = await supabase
        .from('task_assignments')
        .insert(assignmentRows);
      
      if (assignError) {
        console.error('Assignment insert error:', assignError);
        showToast(`Task created but assignment failed: ${assignError.message}`, 'warning');
      }

      // Step 3: Send notifications
      try {
        const notifications = assignees.map(memberId => ({
          user_id: memberId,
          type: 'task',
          title: 'New Task Assigned',
          message: `You have been assigned: ${title}`,
          link: 'tasks'
        }));
        await supabase.from('notifications').insert(notifications);
      } catch (notifErr) {
        console.warn('Notification insert failed:', notifErr);
      }

      showToast('Task created and assigned successfully!', 'success');
      this.closeModal('create-task-modal');
      e.target.reset();
      
      // Reload data and refresh UI
      await this.loadData();
      this.refreshUI();
      
    } catch (err) {
      console.error('handleCreate error:', err);
      showToast(`Failed to create task: ${err.message}`, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Create Task';
    }
  },

  async openViewModal(taskId, assignmentId) {
    const content = document.getElementById('view-task-content');
    const modal = document.getElementById('view-task-modal');
    content.innerHTML = '<div class="p-6 text-center"><div class="loader"></div></div>';
    modal.classList.add('active');

    try {
      let task, assignment;

      if (assignmentId && assignmentId !== 'undefined' && assignmentId !== 'null') {
        assignment = (this.data.assignments || []).find(a => a.id === assignmentId);
        if (!assignment && typeof supabase !== 'undefined' && !IS_BYPASS()) {
          const { data } = await supabase.from('task_assignments').select('*, tasks(*)').eq('id', assignmentId).single();
          assignment = data;
        }
        task = assignment?.tasks;
      } else if (taskId && taskId !== 'undefined' && taskId !== 'null') {
        task = (this.data.tasks || []).find(t => t.id === taskId);
        if (!task && typeof supabase !== 'undefined' && !IS_BYPASS()) {
          const { data } = await supabase.from('tasks').select('*').eq('id', taskId).single();
          task = data;
        }
      }

      if (!task) throw new Error('Task not found');

      // Load latest submission if this is an assignment
      let submission = null;
      if (assignment) {
        try {
          const { data: subs } = await supabase
            .from('task_submissions')
            .select('*')
            .eq('assignment_id', assignment.id)
            .order('submitted_at', { ascending: false })
            .limit(1);
          if (subs && subs.length > 0) submission = subs[0];
        } catch (subErr) {
          console.warn('Submission fetch failed:', subErr);
        }
      }

      let actionsHtml = '';
      let submissionHtml = '';

      // Member: submit work form
      if (AppState.role === 'member' && assignment) {
        if (['pending', 'in_progress', 'revision'].includes(assignment.status)) {
          actionsHtml = `
            <div class="mt-6 pt-4" style="border-top:1px solid var(--border-color)">
              <h4 class="font-semibold mb-3">Submit Work</h4>
              <textarea id="submit-desc" class="textarea w-full mb-3" placeholder="Add your submission details, comments, or links..." rows="4"></textarea>
              
              <div class="mb-4" id="submit-file-zone" style="border: 2px dashed var(--border-color); background: rgba(0,0,0,0.1); border-radius: var(--radius-md); padding: 24px; text-align: center; cursor: pointer; transition: all 0.2s" 
                   onclick="document.getElementById('submit-file').click()" 
                   ondragover="event.preventDefault(); this.style.borderColor='var(--primary)'; this.style.background='rgba(108,92,231,0.1)'" 
                   ondragleave="this.style.borderColor='var(--border-color)'; this.style.background='rgba(0,0,0,0.1)'" 
                   ondrop="event.preventDefault(); this.style.borderColor='var(--border-color)'; this.style.background='rgba(0,0,0,0.1)'; document.getElementById('submit-file').files = event.dataTransfer.files; document.getElementById('submit-file-name').textContent = event.dataTransfer.files[0].name">
                <input type="file" id="submit-file" style="display:none" onchange="document.getElementById('submit-file-name').textContent = this.files[0].name">
                <div style="color:var(--text-muted); margin-bottom: 8px">${icon('upload', 24)}</div>
                <div class="font-semibold text-sm">Click or drag file to upload</div>
                <div class="text-xs text-muted mt-1">Supports images, documents, videos up to 500MB</div>
                <div id="submit-file-name" class="text-sm font-bold text-primary mt-2"></div>
              </div>

              <div class="flex gap-3 justify-end">
                <button class="btn btn-secondary" onclick="TasksModule.updateAssignmentStatus('${assignment.id}', 'in_progress')">
                  Mark In Progress
                </button>
                <button class="btn btn-primary" id="btn-submit-task" onclick="TasksModule.submitTask('${assignment.id}')">
                  Submit Task
                </button>
              </div>
            </div>
          `;
        } else {
          actionsHtml = `<div class="mt-4 p-3 bg-card rounded text-sm text-center text-muted">Task is locked (Status: ${(assignment.status || '').replace('_', ' ').toUpperCase()})</div>`;
        }
      }

      // Admin/SuperAdmin: review submission
      if (AppState.role !== 'member' && assignment && assignment.status === 'submitted') {
        actionsHtml = `
          <div class="mt-6 pt-4" style="border-top:1px solid var(--border-color)">
            <h4 class="font-semibold mb-3">Review Submission</h4>
            <textarea id="review-comment" class="textarea w-full mb-3" placeholder="Feedback (required for rejection/revision)..." rows="3"></textarea>
            <div class="flex gap-2 justify-end">
              <button class="btn btn-warning" onclick="TasksModule.reviewTask('${assignment.id}', 'revision')">Request Revision</button>
              <button class="btn btn-danger" onclick="TasksModule.reviewTask('${assignment.id}', 'rejected')">Reject</button>
              <button class="btn btn-success" onclick="TasksModule.reviewTask('${assignment.id}', 'approved')">Approve</button>
            </div>
          </div>
        `;
      }

      // Super Admin: Delete Task
      if (AppState.role === 'super_admin') {
        actionsHtml += `
          <div class="mt-4 pt-4 text-right" style="border-top:1px solid var(--border-color)">
            <button class="btn btn-danger" style="background:var(--danger);color:white;border:none" onclick="TasksModule.deleteTask('${task.id}')">${icon('trash', 14)} Delete Task</button>
          </div>
        `;
      }

      // Show admin all assignments for this task
      let assignmentsListHtml = '';
      if (AppState.role !== 'member' && !assignmentId) {
        const taskAssignments = this.data.assignments.filter(a => a.task_id === taskId);
        if (taskAssignments.length > 0) {
          assignmentsListHtml = `
            <div class="mt-4 pt-4" style="border-top:1px solid var(--border-color)">
              <h4 class="font-semibold text-sm mb-3">Assigned Members (${taskAssignments.length})</h4>
              ${taskAssignments.map(ta => {
                const statusColors = { pending: 'warning', in_progress: 'info', submitted: 'primary', approved: 'success', rejected: 'danger', revision: 'warning' };
                return `
                  <div class="flex-between p-2" style="border-bottom:1px solid var(--border-color)">
                    <div class="flex gap-2" style="align-items:center">
                      <div class="avatar" style="width:28px;height:28px;font-size:10px">${getInitials(ta.profiles?.full_name)}</div>
                      <span class="text-sm">${ta.profiles?.full_name || 'Unknown'}</span>
                    </div>
                    <span class="badge badge-${statusColors[ta.status] || 'info'}" style="cursor:pointer" onclick="TasksModule.openViewModal('${taskId}', '${ta.id}')">${(ta.status || '').replace('_',' ')}</span>
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }
      }

      if (submission) {
        // Parse basic markdown links if a file was attached
        const formattedDesc = (submission.description || 'No comments provided.').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<br><a href="$2" target="_blank" class="btn btn-secondary btn-sm mt-3" style="display:inline-flex;align-items:center;gap:8px">${icon("upload", 14)} View Attachment: $1</a>');
        submissionHtml = `
          <div class="mt-4 p-4" style="background:var(--bg-hover); border-radius:var(--radius-md)">
            <h4 class="font-semibold text-sm mb-2">Latest Submission</h4>
            <p class="text-sm text-secondary mb-2" style="white-space:pre-wrap">${formattedDesc}</p>
            <div class="text-xs text-muted mt-3 pt-2" style="border-top:1px solid var(--border-color)">Submitted: ${formatDateTime(submission.submitted_at || submission.created_at)}</div>
          </div>
        `;
      }

      content.innerHTML = `
        <div class="modal-header">
          <h3 class="modal-title">${task.title}</h3>
          <button class="btn-icon" onclick="TasksModule.closeModal('view-task-modal')">${icon('close')}</button>
        </div>
        <div class="grid-2 gap-4 mb-4 text-sm">
          <div><span class="text-muted">Deadline:</span> <br><b>${formatDateTime(task.deadline)}</b></div>
          <div><span class="text-muted">Points:</span> <br><b>${task.points || 0}</b></div>
          <div><span class="text-muted">Priority:</span> <br><b>${(task.priority || 'medium').toUpperCase()}</b></div>
          <div><span class="text-muted">Status:</span> <br><b>${assignment ? (assignment.status || '').replace('_', ' ').toUpperCase() : (task.status || '').replace('_', ' ').toUpperCase()}</b></div>
        </div>
        <div class="mb-4">
          <h4 class="font-semibold text-sm mb-1 text-muted">Description</h4>
          <p class="text-sm" style="white-space:pre-wrap">${task.description}</p>
        </div>
        
        ${assignment?.review_comment ? `
          <div class="p-3 mb-4" style="background:rgba(253, 203, 110, 0.1); border-left:3px solid var(--warning)">
            <h4 class="font-semibold text-sm mb-1" style="color:var(--warning)">Review Feedback</h4>
            <p class="text-sm">${assignment.review_comment}</p>
          </div>
        ` : ''}

        ${submissionHtml}
        ${assignmentsListHtml}
        ${actionsHtml}
      `;
    } catch (err) {
      content.innerHTML = `<div class="p-6 text-center text-danger">${err.message}</div>`;
    }
  },

  async updateAssignmentStatus(assignmentId, newStatus) {
    try {
      await supabase
        .from('task_assignments')
        .update({ status: newStatus })
        .eq('id', assignmentId);
      showToast(`Task marked as ${newStatus.replace('_', ' ')}`, 'success');
      this.closeModal('view-task-modal');
      await this.loadData();
      this.refreshUI();
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async submitTask(assignmentId) {
    const descEl = document.getElementById('submit-desc');
    let desc = descEl?.value || '';
    const fileInput = document.getElementById('submit-file');
    const btn = document.getElementById('btn-submit-task');
    
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Submitting...';
    }

    try {
      if (fileInput && fileInput.files.length > 0 && typeof supabase !== 'undefined' && !IS_BYPASS()) {
        const file = fileInput.files[0];
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
        const filePath = `${AppState.user.id}/${fileName}`;
        
        if (btn) btn.textContent = 'Uploading File...';
        
        const { data, error } = await supabase.storage
          .from('proofs')
          .upload(filePath, file);
          
        if (error) {
          // If bucket doesn't exist, we will warn but continue without attachment
          console.warn('Storage upload error:', error.message);
          desc += `\n\n[Warning: File attachment failed (${error.message})]`;
        } else {
          const { data: publicUrlData } = supabase.storage.from('proofs').getPublicUrl(filePath);
          const fileUrl = publicUrlData.publicUrl;
          desc += `\n\n[${file.name}](${fileUrl})`;
        }
      }

      // Insert submission record
      await supabase.from('task_submissions').insert({
        assignment_id: assignmentId,
        description: desc,
        submitted_at: new Date().toISOString()
      });
      
      // Update assignment status
      await supabase.from('task_assignments').update({
        status: 'submitted',
        submitted_at: new Date().toISOString()
      }).eq('id', assignmentId);

      showToast('Task submitted successfully!', 'success');
      this.closeModal('view-task-modal');
      await this.loadData();
      this.refreshUI();
    } catch (err) {
      showToast(`Submission failed: ${err.message}`, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Submit Task';
      }
    }
  },

  async reviewTask(assignmentId, newStatus) {
    const comment = document.getElementById('review-comment')?.value || '';
    if (['rejected', 'revision'].includes(newStatus) && !comment.trim()) {
      showToast('Feedback is required when rejecting or requesting a revision.', 'error');
      return;
    }

    try {
      // Get assignment details for points calculation
      let assignment;
      const { data } = await supabase
        .from('task_assignments')
        .select('*, tasks(points, deadline)')
        .eq('id', assignmentId)
        .single();
      assignment = data;
      
      let pointsEarned = 0, penalty = 0;
      if (newStatus === 'approved' && assignment?.tasks) {
        pointsEarned = assignment.tasks.points || 0;
        if (assignment.submitted_at && assignment.tasks.deadline) {
          const subDate = new Date(assignment.submitted_at);
          const deadDate = new Date(assignment.tasks.deadline);
          if (subDate > deadDate) {
            penalty = Math.ceil((subDate - deadDate) / (1000 * 60 * 60));
            pointsEarned = Math.max(0, pointsEarned - penalty);
          }
        }
      }

      // Update the assignment
      await supabase.from('task_assignments').update({
        status: newStatus,
        reviewed_at: new Date().toISOString(),
        reviewed_by: AppState.user.id,
        review_comment: comment,
        points_earned: pointsEarned,
        late_penalty: penalty
      }).eq('id', assignmentId);

      // Notify the member
      try {
        await supabase.from('notifications').insert({
          user_id: assignment.member_id,
          type: 'task',
          title: `Task ${newStatus.toUpperCase()}`,
          message: `Your task submission was ${newStatus}. ${penalty > 0 ? `(Late Penalty: -${penalty} pts)` : ''}`,
          link: 'tasks'
        });
      } catch (notifErr) {
        console.warn('Review notification failed:', notifErr);
      }

      showToast(`Task marked as ${newStatus}`, 'success');
      this.closeModal('view-task-modal');
      await this.loadData();
      this.refreshUI();
    } catch (err) {
      showToast(`Review failed: ${err.message}`, 'error');
    }
  },

  async deleteTask(taskId) {
    if (!confirm('Are you sure you want to permanently delete this task?')) return;
    try {
      if (IS_BYPASS()) {
        LocalStore.delete('tasks', taskId);
        const assignments = LocalStore.get('task_assignments').filter(a => a.task_id !== taskId);
        LocalStore.set('task_assignments', assignments);
      } else {
        await supabase.from('tasks').delete().eq('id', taskId);
      }
      showToast('Task deleted successfully', 'success');
      this.closeModal('view-task-modal');
      await this.loadData();
      this.refreshUI();
    } catch(err) {
      showToast('Failed to delete task: ' + err.message, 'error');
    }
  }
};
