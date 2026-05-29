// ============================================================
// AGENCY OS - CALENDAR MODULE
// ============================================================

const CalendarModule = {
  data: {
    events: [],
    currentDate: new Date(),
    selectedDate: new Date(),
  },
  _subs: [],

  render() {
    return `
      <div class="page-header">
        <div>
          <h1>Calendar & Events</h1>
          <p class="text-secondary text-sm">Schedule meetings, track deadlines, and monitor agency events</p>
        </div>
        <div class="actions">
          <button class="btn btn-primary" onclick="CalendarModule.openScheduleModal()">
            ${icon('plus', 16)} Schedule Event
          </button>
        </div>
      </div>

      <div class="grid mt-6 gap-6" style="grid-template-columns: 2fr 1fr;">
        <!-- Calendar Grid Area -->
        <div class="card" style="min-height:500px">
          <div class="flex-between mb-4">
            <h3 class="font-semibold text-lg" id="cal-month-year">Month Year</h3>
            <div class="flex gap-2">
              <button class="btn-icon" onclick="CalendarModule.prevMonth()">${icon('arrowLeft', 16)}</button>
              <button class="btn btn-secondary btn-sm" onclick="CalendarModule.today()">Today</button>
              <button class="btn-icon" onclick="CalendarModule.nextMonth()" style="transform:rotate(180deg)">${icon('arrowLeft', 16)}</button>
            </div>
          </div>
          
          <div class="calendar-wrapper">
            <div class="calendar-header-grid" style="display:grid; grid-template-columns: repeat(7, 1fr); gap:4px; margin-bottom:8px">
              <div class="text-center text-xs font-semibold text-muted">SUN</div>
              <div class="text-center text-xs font-semibold text-muted">MON</div>
              <div class="text-center text-xs font-semibold text-muted">TUE</div>
              <div class="text-center text-xs font-semibold text-muted">WED</div>
              <div class="text-center text-xs font-semibold text-muted">THU</div>
              <div class="text-center text-xs font-semibold text-muted">FRI</div>
              <div class="text-center text-xs font-semibold text-muted">SAT</div>
            </div>
            <div id="calendar-grid" style="display:grid; grid-template-columns: repeat(7, 1fr); gap:4px; grid-auto-rows: minmax(80px, auto);">
              <!-- Days injected here -->
            </div>
          </div>
        </div>

        <!-- Sidebar Area -->
        <div>
          <div class="card mb-6">
            <h3 class="font-semibold mb-4" id="selected-date-title">Events</h3>
            <div id="selected-events-list" class="flex flex-col gap-3">
              <div class="text-center p-4"><div class="loader"></div></div>
            </div>
          </div>

          <div class="card mb-6">
            <h3 class="font-semibold mb-4 text-sm">Upcoming 7 Days</h3>
            <div id="calendar-bar-chart" style="height:180px"></div>
          </div>

          <div class="card">
            <h3 class="font-semibold mb-4 text-sm">Event Types</h3>
            <div class="flex-center">
              <div id="calendar-donut-chart" style="width:200px; height:200px;"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Schedule Event Modal -->
      <div class="modal-overlay" id="schedule-event-modal">
        <div class="modal" style="max-width:500px">
          <div class="modal-header">
            <h3 class="modal-title">Schedule Event</h3>
            <button class="btn-icon" onclick="CalendarModule.closeModal('schedule-event-modal')">${icon('close')}</button>
          </div>
          <form onsubmit="CalendarModule.handleSchedule(event)">
            <div class="input-group mb-4">
              <label>Event Title</label>
              <input type="text" id="ev-title" class="input" required>
            </div>
            <div class="input-group mb-4">
              <label>Description</label>
              <textarea id="ev-desc" class="textarea" rows="2"></textarea>
            </div>
            <div class="grid-2 gap-4 mb-4">
              <div class="input-group">
                <label>Date</label>
                <input type="date" id="ev-date" class="input" required>
              </div>
              <div class="input-group">
                <label>Type</label>
                <select id="ev-type" class="select" required>
                  <option value="Meeting">Meeting</option>
                  <option value="Deadline">Deadline</option>
                  <option value="Reminder">Reminder</option>
                  <option value="Internal">Internal Sync</option>
                </select>
              </div>
            </div>
            <div class="grid-2 gap-4 mb-6">
              <div class="input-group">
                <label>Start Time</label>
                <input type="time" id="ev-start" class="input" required>
              </div>
              <div class="input-group">
                <label>End Time</label>
                <input type="time" id="ev-end" class="input" required>
              </div>
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" class="btn btn-secondary" onclick="CalendarModule.closeModal('schedule-event-modal')">Cancel</button>
              <button type="submit" class="btn btn-primary" id="btn-schedule-event">Save Event</button>
            </div>
          </form>
        </div>
      </div>
      
      <style>
        .cal-day {
          background: var(--bg-card);
          border: 1px solid var(--border-color);
          border-radius: 6px;
          padding: 4px;
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .cal-day:hover {
          border-color: var(--primary);
        }
        .cal-day.active {
          border-color: var(--primary);
          box-shadow: 0 0 0 1px var(--primary);
        }
        .cal-day.muted {
          opacity: 0.4;
        }
        .cal-day-num {
          font-size: 12px;
          font-weight: 500;
          text-align: right;
          padding: 2px;
          color: var(--text-muted);
        }
        .cal-day.today .cal-day-num {
          color: var(--primary);
          font-weight: 700;
        }
        .cal-event-pill {
          font-size: 10px;
          padding: 2px 4px;
          border-radius: 4px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          background: rgba(108,92,231,0.2);
          color: #fff;
          border-left: 2px solid var(--primary);
        }
      </style>
    `;
  },

  async init() {
    this.data.currentDate = new Date();
    this.data.selectedDate = new Date();
    
    // Default form date
    const todayStr = new Date().toISOString().split('T')[0];
    const evDateEl = document.getElementById('ev-date');
    if(evDateEl) evDateEl.value = todayStr;
    
    this.setupRealtime();
    await this.loadEvents();
  },

  setupRealtime() {
    this._subs.forEach(unsub => unsub());
    this._subs = [];
    if (IS_BYPASS()) {
      this._subs.push(LocalStore.subscribe('events', () => { this.loadEvents(); }));
    } else if (typeof supabase !== 'undefined') {
      const channel = supabase.channel('events_realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => {
          this.loadEvents();
        })
        .subscribe();
      this._subs.push(() => { try { supabase.removeChannel(channel); } catch(e){} });
    }
  },

  async loadEvents() {
    try {
      if (IS_BYPASS()) {
        this.data.events = LocalStore.get('events') || [];
      } else {
        const { data, error } = await supabase.from('events').select('*');
        const localEvents = JSON.parse(localStorage.getItem('agency_cal_events') || '[]');
        
        if (error) {
          console.warn('Events table error, falling back to localStorage:', error.message);
          this.data.events = localEvents;
        } else {
          // Merge remote and local to ensure fallback events are shown
          const remoteEvents = data || [];
          const remoteIds = new Set(remoteEvents.map(e => e.id));
          const missingLocal = localEvents.filter(e => !remoteIds.has(e.id));
          this.data.events = [...remoteEvents, ...missingLocal];
        }
      }
    } catch (err) {
      console.error('loadEvents error:', err);
      this.data.events = JSON.parse(localStorage.getItem('agency_cal_events') || '[]');
    }
    
    this.renderCalendarGrid();
    this.renderSelectedDateEvents();
    this.renderCharts();
  },

  prevMonth() {
    this.data.currentDate.setMonth(this.data.currentDate.getMonth() - 1);
    this.renderCalendarGrid();
  },

  nextMonth() {
    this.data.currentDate.setMonth(this.data.currentDate.getMonth() + 1);
    this.renderCalendarGrid();
  },

  today() {
    this.data.currentDate = new Date();
    this.data.selectedDate = new Date();
    this.renderCalendarGrid();
    this.renderSelectedDateEvents();
  },

  selectDate(year, month, date) {
    this.data.selectedDate = new Date(year, month, date);
    
    // Update active class
    document.querySelectorAll('.cal-day').forEach(d => d.classList.remove('active'));
    const el = document.getElementById(`cal-day-${year}-${month}-${date}`);
    if (el) el.classList.add('active');
    
    this.renderSelectedDateEvents();
  },

  renderCalendarGrid() {
    const year = this.data.currentDate.getFullYear();
    const month = this.data.currentDate.getMonth();
    
    document.getElementById('cal-month-year').textContent = new Date(year, month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevDaysInMonth = new Date(year, month, 0).getDate();
    
    let html = '';
    
    // Previous month filler
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = prevDaysInMonth - i;
      html += `<div class="cal-day muted"><div class="cal-day-num">${d}</div></div>`;
    }
    
    const today = new Date();
    
    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      const isToday = year === today.getFullYear() && month === today.getMonth() && i === today.getDate();
      const isSelected = year === this.data.selectedDate.getFullYear() && month === this.data.selectedDate.getMonth() && i === this.data.selectedDate.getDate();
      
      const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(i).padStart(2,'0')}`;
      const dayEvents = this.data.events.filter(e => e.date === dateStr);
      
      let eventsHtml = '';
      dayEvents.slice(0, 3).forEach(e => {
        let color = 'var(--primary)';
        if(e.type === 'Deadline') color = 'var(--danger)';
        if(e.type === 'Meeting') color = 'var(--success)';
        if(e.type === 'Reminder') color = 'var(--warning)';
        
        eventsHtml += `<div class="cal-event-pill" style="border-left-color:${color}">${e.title}</div>`;
      });
      if (dayEvents.length > 3) {
        eventsHtml += `<div class="text-xs text-muted text-center">+${dayEvents.length - 3} more</div>`;
      }
      
      html += `
        <div id="cal-day-${year}-${month}-${i}" class="cal-day ${isToday ? 'today' : ''} ${isSelected ? 'active' : ''}" onclick="CalendarModule.selectDate(${year}, ${month}, ${i})">
          <div class="cal-day-num">${i}</div>
          ${eventsHtml}
        </div>
      `;
    }
    
    // Next month filler
    const totalCells = firstDay + daysInMonth;
    const nextDays = Math.ceil(totalCells / 7) * 7 - totalCells;
    for (let i = 1; i <= nextDays; i++) {
      html += `<div class="cal-day muted"><div class="cal-day-num">${i}</div></div>`;
    }
    
    document.getElementById('calendar-grid').innerHTML = html;
  },

  renderSelectedDateEvents() {
    const list = document.getElementById('selected-events-list');
    const title = document.getElementById('selected-date-title');
    if (!list) return;
    
    const year = this.data.selectedDate.getFullYear();
    const month = String(this.data.selectedDate.getMonth() + 1).padStart(2, '0');
    const date = String(this.data.selectedDate.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${date}`;
    
    title.textContent = `Events for ${new Date(year, this.data.selectedDate.getMonth(), date).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric'})}`;
    
    const dayEvents = this.data.events.filter(e => e.date === dateStr).sort((a,b) => a.start_time.localeCompare(b.start_time));
    
    if (dayEvents.length === 0) {
      list.innerHTML = `<div class="text-center text-sm text-muted p-4">No events scheduled.</div>`;
      return;
    }
    
    list.innerHTML = dayEvents.map(e => {
      let badgeCls = 'info';
      if(e.type === 'Deadline') badgeCls = 'danger';
      if(e.type === 'Meeting') badgeCls = 'success';
      if(e.type === 'Reminder') badgeCls = 'warning';
      
      return `
        <div class="flex gap-3 p-3" style="background:var(--bg-hover); border-radius:8px">
          <div class="text-xs font-mono text-muted" style="min-width:45px; padding-top:2px">
            ${e.start_time}
          </div>
          <div style="flex:1">
            <div class="flex gap-2 items-center mb-1">
              <span class="font-semibold text-sm">${e.title}</span>
              <span class="badge badge-${badgeCls}" style="font-size:9px">${e.type}</span>
            </div>
            ${e.description ? `<p class="text-xs text-muted mt-1">${e.description}</p>` : ''}
            <div class="text-xs text-muted mt-1">${e.start_time} - ${e.end_time}</div>
          </div>
        </div>
      `;
    }).join('');
  },

  renderCharts() {
    try {
      const today = new Date();
      
      // Build next 7 days labels array
      const labels = [];
      const eventCounts = [];
      
      for(let i=0; i<7; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        const dateStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
        
        labels.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
        eventCounts.push(this.data.events.filter(e => e.date === dateStr).length);
      }
      
      // Bar Chart
      if (typeof AgencyCharts !== 'undefined' && AgencyCharts.barChart) {
        AgencyCharts.barChart('calendar-bar-chart', {
          labels: labels,
          datasets: [
            { label: 'Events', data: eventCounts, color: '#6C5CE7' }
          ],
          height: 180,
          showGrid: false
        });
      } else {
        document.getElementById('calendar-bar-chart').innerHTML = '<div class="flex-center h-full text-sm text-muted">Charts loading...</div>';
      }
      
      // Donut Chart
      const typeCount = {};
      this.data.events.forEach(e => {
        typeCount[e.type] = (typeCount[e.type] || 0) + 1;
      });
      
      const typeData = Object.keys(typeCount).map(k => {
        let c = '#6C5CE7';
        if(k === 'Deadline') c = '#FF7675';
        if(k === 'Meeting') c = '#00B894';
        if(k === 'Reminder') c = '#FDCB6E';
        return { label: k, value: typeCount[k], color: c };
      });
      
      if (typeData.length > 0 && typeof AgencyCharts !== 'undefined' && AgencyCharts.donutChart) {
        AgencyCharts.donutChart('calendar-donut-chart', {
          data: typeData,
          size: 160,
          thickness: 30,
          centerLabel: 'Total',
          centerValue: this.data.events.length.toString()
        });
      } else {
        const donutEl = document.getElementById('calendar-donut-chart');
        if (donutEl) donutEl.innerHTML = '<div class="flex-center h-full text-sm text-muted">No data</div>';
      }
    } catch(err) {
      console.warn('Calendar renderCharts error:', err);
    }
  },

  openScheduleModal() {
    document.getElementById('schedule-event-modal').classList.add('active');
  },
  
  closeModal(id) {
    document.getElementById('schedule-event-modal').classList.remove('active');
  },

  async handleSchedule(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-schedule-event');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    
    const payload = {
      id: crypto.randomUUID(),
      title: document.getElementById('ev-title').value,
      description: document.getElementById('ev-desc').value,
      date: document.getElementById('ev-date').value,
      type: document.getElementById('ev-type').value,
      start_time: document.getElementById('ev-start').value,
      end_time: document.getElementById('ev-end').value,
      created_by: AppState.user.id,
      created_at: new Date().toISOString()
    };
    
    try {
      let saved = false;
      if (IS_BYPASS()) {
        LocalStore.insert('events', payload);
        saved = true;
      } else {
        // Try Supabase first
        const { error } = await supabase.from('events').insert(payload);
        if (error) {
          console.warn('Supabase events insert failed, using localStorage:', error.message);
          // Fallback to localStorage
          const existing = JSON.parse(localStorage.getItem('agency_cal_events') || '[]');
          existing.unshift(payload);
          localStorage.setItem('agency_cal_events', JSON.stringify(existing));
          saved = true;
        } else {
          saved = true;
        }
      }
      
      if (saved) {
        showToast('Event scheduled!', 'success');
        this.closeModal('schedule-event-modal');
        e.target.reset();
        
        // Select the date of the new event
        const parts = payload.date.split('-');
        this.data.selectedDate = new Date(parseInt(parts[0]), parseInt(parts[1])-1, parseInt(parts[2]));
        
        await this.loadEvents();
      }
    } catch (err) {
      // Final fallback: save to localStorage
      const existing = JSON.parse(localStorage.getItem('agency_cal_events') || '[]');
      existing.unshift(payload);
      localStorage.setItem('agency_cal_events', JSON.stringify(existing));
      
      showToast('Event saved locally!', 'success');
      this.closeModal('schedule-event-modal');
      e.target.reset();
      await this.loadEvents();
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Event';
    }
  }
};
