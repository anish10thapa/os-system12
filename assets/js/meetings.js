// ============================================================
// AGENCY OS - MEETINGS MODULE (WebRTC / Google Meet Clone)
// ============================================================

const MeetingsModule = {
  data: {
    meetings: [],
    currentMeeting: null,
    localStream: null,
    remoteStreams: {}, // peerId -> mediaStream
    peers: {}, // peerId -> RTCPeerConnection
    participants: [], // List of presence participants
    isMuted: false,
    isVideoOff: false,
    isScreenSharing: false,
    meetingDuration: 0,
    timerInterval: null
  },
  _channel: null,
  
  // WebRTC ICE Servers
  _iceServers: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  },

  render() {
    return `
      <div class="page-header">
        <div>
          <h1>Meetings</h1>
          <p class="text-secondary text-sm">Schedule and join video conferences</p>
        </div>
        <div class="actions">
          <button class="btn btn-primary" onclick="MeetingsModule.openScheduleModal()">
            ${icon('plus', 16)} Schedule Meeting
          </button>
        </div>
      </div>

      <div class="grid gap-6 mt-6" style="grid-template-columns: 2fr 1fr;">
        <div class="card" style="min-height:400px">
          <div class="flex-between mb-4">
            <h3 class="font-semibold">Upcoming Meetings</h3>
            <div class="topbar-search">
              <span style="width:14px;height:14px">${icon('search', 14)}</span>
              <input type="text" placeholder="Search..." onkeyup="MeetingsModule.filterMeetings(this.value)">
            </div>
          </div>
          <div id="meetings-list" class="grid gap-3">
            <div class="flex-center p-6"><div class="loader"></div></div>
          </div>
        </div>

        <div>
          <div class="card mb-6" style="background:linear-gradient(135deg, var(--primary), var(--primary-dark)); color:white; border:none">
            <h3 class="font-semibold mb-2" style="color:white">Quick Join</h3>
            <p class="text-sm mb-4" style="color:rgba(255,255,255,0.8)">Got a meeting code? Join instantly.</p>
            <div class="flex gap-2">
              <input type="text" id="quick-join-code" class="input" placeholder="e.g. abc-defg-hij" style="background:rgba(255,255,255,0.1); color:white; border-color:rgba(255,255,255,0.2)">
              <button class="btn" style="background:white; color:var(--primary)" onclick="MeetingsModule.quickJoin()">Join</button>
            </div>
          </div>
          
          <div class="card">
            <h3 class="font-semibold mb-4">Past Meetings</h3>
            <div id="past-meetings-list" class="flex" style="flex-direction:column; gap:12px">
              <!-- Rendered dynamically -->
            </div>
          </div>
        </div>
      </div>

      <!-- Schedule Meeting Modal -->
      <div class="modal-overlay" id="schedule-meeting-modal">
        <div class="modal" style="max-width:500px">
          <div class="modal-header">
            <h3 class="modal-title">Schedule Meeting</h3>
            <button class="btn-icon" onclick="MeetingsModule.closeModal('schedule-meeting-modal')">${icon('close')}</button>
          </div>
          <form onsubmit="MeetingsModule.handleSchedule(event)">
            <div class="input-group mb-4">
              <label>Meeting Title</label>
              <input type="text" id="meet-title" class="input" required>
            </div>
            <div class="input-group mb-4">
              <label>Description / Agenda</label>
              <textarea id="meet-desc" class="textarea" rows="3"></textarea>
            </div>
            <div class="mb-4">
              <div class="input-group">
                <label>Date & Time</label>
                <input type="datetime-local" id="meet-time" class="input" required>
              </div>
            </div>
            <div class="flex justify-end gap-2 mt-6">
              <button type="button" class="btn btn-secondary" onclick="MeetingsModule.closeModal('schedule-meeting-modal')">Cancel</button>
              <button type="submit" class="btn btn-primary" id="schedule-btn">Schedule Meeting</button>
            </div>
          </form>
        </div>
      </div>
      
      <!-- Live Meeting Overlay (Google Meet Clone) -->
      <div id="live-meeting-overlay" style="display:none; position:fixed; inset:0; z-index:9999; background:#111; color:white; flex-direction:column">
        <!-- Header -->
        <div style="padding:16px 24px; display:flex; justify-content:space-between; align-items:center; background:rgba(0,0,0,0.5)">
          <div style="display:flex; align-items:center; gap:16px">
            <h2 id="live-meeting-title" style="margin:0; font-size:18px">Meeting</h2>
            <span id="live-meeting-timer" style="background:rgba(255,255,255,0.1); padding:4px 10px; border-radius:12px; font-variant-numeric: tabular-nums; font-size:14px">00:00</span>
          </div>
          <div style="display:flex; align-items:center; gap:12px">
            <div style="font-size:14px; background:rgba(255,255,255,0.1); padding:6px 12px; border-radius:6px; user-select:all" id="live-meeting-code"></div>
            <button class="btn btn-secondary btn-sm" onclick="MeetingsModule.toggleChatSidebar()" style="background:rgba(255,255,255,0.1); border:none; color:white">${icon('chat', 16)} <span id="meet-chat-badge" style="display:none; background:var(--danger); color:white; border-radius:50%; width:16px; height:16px; font-size:10px; align-items:center; justify-content:center; position:absolute; top:-4px; right:-4px">!</span></button>
            <button class="btn btn-secondary btn-sm" onclick="MeetingsModule.toggleParticipantsSidebar()" style="background:rgba(255,255,255,0.1); border:none; color:white">${icon('members', 16)} <span id="meet-participants-count">1</span></button>
          </div>
        </div>

        <!-- Main Content Area -->
        <div style="flex:1; display:flex; overflow:hidden">
          
          <!-- Video Grid -->
          <div id="video-grid-container" style="flex:1; padding:24px; display:flex; flex-wrap:wrap; gap:16px; align-items:center; justify-content:center; overflow-y:auto; transition:all 0.3s">
            <!-- Local Video -->
            <div class="video-container local-video" style="position:relative; width:100%; max-width:800px; aspect-ratio:16/9; background:#222; border-radius:12px; overflow:hidden; display:flex; align-items:center; justify-content:center; box-shadow:0 10px 30px rgba(0,0,0,0.5)">
              <video id="local-video" autoplay muted playsinline style="width:100%; height:100%; object-fit:cover; transform:scaleX(-1)"></video>
              <div id="local-video-avatar" style="display:none; position:absolute; inset:0; flex-direction:column; align-items:center; justify-content:center; background:#222">
                <div class="avatar" style="width:100px; height:100px; font-size:36px; margin-bottom:16px">${getInitials(AppState.profile.full_name)}</div>
              </div>
              <div style="position:absolute; bottom:16px; left:16px; background:rgba(0,0,0,0.6); padding:4px 12px; border-radius:20px; font-size:14px; backdrop-filter:blur(4px)">You</div>
              <div id="local-muted-indicator" style="display:none; position:absolute; top:16px; right:16px; background:var(--danger); color:white; padding:6px; border-radius:50%">${icon('microphone_off', 16)}</div>
            </div>
            <!-- Remote Videos appended here -->
          </div>

          <!-- Right Sidebar (Chat/Participants) -->
          <div id="meet-sidebar" style="width:320px; background:#1A1A1A; border-left:1px solid #333; display:none; flex-direction:column">
            <!-- Sidebar Header -->
            <div style="padding:16px; border-bottom:1px solid #333; display:flex; justify-content:space-between; align-items:center">
              <h3 id="meet-sidebar-title" style="margin:0; font-size:16px">In-call messages</h3>
              <button class="btn-icon" onclick="document.getElementById('meet-sidebar').style.display='none'" style="color:white">${icon('close', 16)}</button>
            </div>
            
            <!-- Chat View -->
            <div id="meet-chat-view" style="display:flex; flex-direction:column; flex:1; overflow:hidden">
              <div id="meet-chat-messages" style="flex:1; overflow-y:auto; padding:16px; display:flex; flex-direction:column; gap:12px; font-size:14px">
                <div class="text-center text-muted" style="font-size:12px">Messages can only be seen by people in the call and are deleted when the call ends.</div>
              </div>
              <div style="padding:16px; border-top:1px solid #333">
                <form onsubmit="MeetingsModule.sendMeetMessage(event)" style="display:flex; gap:8px">
                  <input type="text" id="meet-chat-input" placeholder="Send a message..." style="flex:1; background:#222; border:1px solid #444; border-radius:20px; padding:8px 16px; color:white; outline:none">
                  <button type="submit" class="btn-icon" style="background:var(--primary); color:white; border-radius:50%; width:36px; height:36px">${icon('send', 16)}</button>
                </form>
              </div>
            </div>

            <!-- Participants View -->
            <div id="meet-participants-view" style="display:none; flex-direction:column; flex:1; overflow:hidden">
              <div style="padding:16px">
                <input type="text" placeholder="Search people" style="width:100%; background:#222; border:1px solid #444; border-radius:8px; padding:8px 12px; color:white; outline:none; font-size:14px" onkeyup="MeetingsModule.filterParticipants(this.value)">
              </div>
              <div id="meet-participants-list" style="flex:1; overflow-y:auto; padding:0 16px 16px 16px; display:flex; flex-direction:column; gap:12px">
                <!-- Populated dynamically -->
              </div>
            </div>
          </div>
          
        </div>

        <!-- Bottom Controls -->
        <div style="padding:16px 24px; background:rgba(0,0,0,0.8); display:flex; justify-content:center; align-items:center; gap:16px; border-top:1px solid #333">
          
          <button id="btn-toggle-audio" class="meet-control-btn active" onclick="MeetingsModule.toggleAudio()" data-tooltip="Toggle Microphone">
            ${icon('microphone', 24)}
          </button>
          
          <button id="btn-toggle-video" class="meet-control-btn active" onclick="MeetingsModule.toggleVideo()" data-tooltip="Toggle Camera">
            ${icon('camera', 24)}
          </button>

          <button id="btn-toggle-screen" class="meet-control-btn" onclick="MeetingsModule.toggleScreenShare()" data-tooltip="Share Screen">
            ${icon('upload', 20)}
          </button>

          <button class="meet-control-btn danger" style="width:64px; border-radius:32px" onclick="MeetingsModule.leaveMeeting()" data-tooltip="Leave Meeting">
            ${icon('logout', 24)}
          </button>
          
        </div>
      </div>
      <style>
        .meet-control-btn {
          width: 50px; height: 50px; border-radius: 50%; border: none; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: all 0.2s; color: white; background: #3C4043;
        }
        .meet-control-btn:hover { background: #5F6368; }
        .meet-control-btn.active { background: #3C4043; }
        .meet-control-btn.muted { background: var(--danger); }
        .meet-control-btn.danger { background: var(--danger); }
        .meet-control-btn.danger:hover { background: #d93025; }
        .meet-control-btn.screenshare-active { background: var(--primary); }
      </style>
    `;
  },

  async init() {
    await this.loadMeetings();
  },

  async loadMeetings() {
    try {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('meetings')
        .select('*, profiles!meetings_created_by_fkey(full_name)')
        .order('scheduled_at', { ascending: true });

      if (error) throw error;

      this.data.meetings = data || [];
      this.renderMeetingsList();
    } catch (err) {
      console.error('loadMeetings error:', err);
    }
  },

  renderMeetingsList() {
    const list = document.getElementById('meetings-list');
    const pastList = document.getElementById('past-meetings-list');
    if (!list || !pastList) return;

    const now = new Date();
    
    // Process meetings
    const upcoming = [];
    const past = [];
    
    this.data.meetings.forEach(m => {
      const date = new Date(m.scheduled_at);
      const isPast = date < new Date(now.getTime() - 60 * 60 * 1000); // Past if older than 1hr
      if (m.status === 'ended' || m.status === 'cancelled' || isPast) {
        past.push(m);
      } else {
        upcoming.push(m);
      }
    });

    if (upcoming.length === 0) {
      list.innerHTML = '<div class="empty-state">No upcoming meetings scheduled.</div>';
    } else {
      list.innerHTML = upcoming.map(m => this.meetingCard(m, true)).join('');
    }

    if (past.length === 0) {
      pastList.innerHTML = '<div class="text-sm text-muted text-center p-4">No past meetings</div>';
    } else {
      pastList.innerHTML = past.slice(0, 5).map(m => this.meetingCard(m, false)).join('');
    }
  },

  meetingCard(m, isUpcoming) {
    const isLive = m.status === 'live';
    const role = AppState.profile.role;
    
    return `
      <div class="card" style="padding:16px; ${isLive ? 'border-left:4px solid var(--success)' : ''}">
        <div class="flex-between mb-2">
          <div class="flex gap-2" style="align-items:center">
            <h3 class="font-semibold text-lg m-0">${m.title}</h3>
            ${isLive ? '<span class="badge badge-success" style="animation:pulse 2s infinite">LIVE NOW</span>' : ''}
          </div>
          ${role === 'super_admin' ? `<button class="btn-icon text-danger" onclick="MeetingsModule.deleteMeeting('${m.id}')" title="Delete Meeting">${icon('trash', 16)}</button>` : ''}
        </div>
        <p class="text-sm text-muted mb-2">${formatDateTime(m.scheduled_at)} • Host: ${m.profiles?.full_name?.split(' ')[0]}</p>
        <p class="text-sm mb-4">${m.description || ''}</p>
        <div class="flex-between">
          <div class="text-xs font-mono" style="background:var(--bg-hover); padding:4px 8px; border-radius:4px; display:inline-block">Code: ${m.join_code}</div>
          ${isUpcoming ? `
            <button class="btn btn-${isLive ? 'success' : 'primary'}" onclick="MeetingsModule.joinMeeting('${m.join_code}')">
              ${isLive ? 'Join Now' : 'Join'}
            </button>
          ` : `
            <span class="badge badge-secondary">${m.status}</span>
          `}
        </div>
      </div>
    `;
  },

  filterMeetings(query) {
    const q = query.toLowerCase();
    const cards = document.querySelectorAll('#meetings-list .card');
    cards.forEach(c => {
      const title = c.querySelector('h4').textContent.toLowerCase();
      c.style.display = title.includes(q) ? 'flex' : 'none';
    });
  },

  generateJoinCode() {
    const chars = 'abcdefghijklmnopqrstuvwxyz';
    const randomStr = (len) => Array.from({length: len}, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `${randomStr(3)}-${randomStr(4)}-${randomStr(3)}`;
  },

  openScheduleModal() { document.getElementById('schedule-meeting-modal').classList.add('active'); },
  closeModal(id) { document.getElementById(id).classList.remove('active'); },

  async handleSchedule(e) {
    e.preventDefault();
    const title = document.getElementById('meet-title').value.trim();
    const desc = document.getElementById('meet-desc').value.trim();
    const time = document.getElementById('meet-time').value;
    const btn = document.getElementById('schedule-btn');

    btn.disabled = true;
    btn.textContent = 'Scheduling...';

    try {
      const code = this.generateJoinCode();
      const { error } = await supabase.from('meetings').insert({
        title,
        description: desc,
        scheduled_at: new Date(time).toISOString(),
        join_code: code,
        status: 'scheduled',
        created_by: AppState.user.id
      });

      if (error) throw error;
      
      showToast('Meeting scheduled successfully!', 'success');
      this.closeModal('schedule-meeting-modal');
      e.target.reset();
      await this.loadMeetings();
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Schedule Meeting';
    }
  },

  quickJoin() {
    const code = document.getElementById('quick-join-code').value.trim().toLowerCase();
    if (code) {
      this.joinMeeting(code);
      document.getElementById('quick-join-code').value = '';
    } else {
      showToast('Enter a meeting code', 'error');
    }
  },

  async joinMeeting(code) {
    if (!code) return;
    
    // Find meeting
    const meeting = this.data.meetings.find(m => m.join_code === code);
    
    if (!meeting) {
      try {
        const { data } = await supabase.from('meetings').select('*').eq('join_code', code).single();
        if (data) this.data.currentMeeting = data;
        else throw new Error('Meeting not found');
      } catch (err) {
        showToast('Invalid meeting code', 'error');
        return;
      }
    } else {
      this.data.currentMeeting = meeting;
    }

    // Set UI
    document.getElementById('live-meeting-title').textContent = this.data.currentMeeting.title || 'Meeting';
    document.getElementById('live-meeting-code').textContent = code;
    document.getElementById('live-meeting-overlay').style.display = 'flex';
    
    // Reset state
    this.data.isMuted = false;
    this.data.isVideoOff = false;
    this.data.isScreenSharing = false;
    this.data.meetingDuration = 0;
    this.data.participants = [];
    this.data.peers = {};
    this.data.remoteStreams = {};
    document.getElementById('meet-chat-messages').innerHTML = '<div class="text-center text-muted" style="font-size:12px">Messages can only be seen by people in the call and are deleted when the call ends.</div>';
    
    // Clear old remote videos
    const container = document.getElementById('video-grid-container');
    const localVideo = container.querySelector('.local-video');
    container.innerHTML = '';
    if (localVideo) container.appendChild(localVideo);

    this.startMeetingTimer();

    try {
      this.data.localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      document.getElementById('local-video').srcObject = this.data.localStream;
      
      if (this.data.currentMeeting.created_by === AppState.user.id && this.data.currentMeeting.status !== 'live') {
        supabase.from('meetings').update({ status: 'live' }).eq('id', this.data.currentMeeting.id).then();
      }

      this.setupWebRTCSignaling(code);
      
    } catch (err) {
      console.warn('Camera/Mic access denied or unavailable:', err);
      showToast('Camera/Mic access denied. Joining without media.', 'warning');
      this.data.isVideoOff = true;
      this.data.isMuted = true;
      this.updateMediaControlsUI();
      document.getElementById('local-video').style.display = 'none';
      document.getElementById('local-video-avatar').style.display = 'flex';
      
      this.setupWebRTCSignaling(code);
    }
  },

  setupWebRTCSignaling(code) {
    this._channel = supabase.channel(`meet_${code}`);
    
    this._channel.on('presence', { event: 'sync' }, () => {
      const state = this._channel.presenceState();
      this.data.participants = [];
      const currentPeers = new Set(Object.keys(this.data.peers));
      
      for (const id in state) {
        state[id].forEach(participant => {
          this.data.participants.push(participant);
          const peerId = participant.user_id;
          
          if (peerId !== AppState.user.id && !this.data.peers[peerId]) {
            // Establish connection
            this.createPeerConnection(peerId, participant.name);
            // Lexicographical check to decide who sends the offer to avoid glare
            if (AppState.user.id > peerId) {
              this.createOffer(peerId);
            }
          }
          currentPeers.delete(peerId);
        });
      }
      
      // Remove peers that left
      currentPeers.forEach(peerId => {
        if (this.data.peers[peerId]) {
          this.data.peers[peerId].close();
          delete this.data.peers[peerId];
          delete this.data.remoteStreams[peerId];
        }
      });

      this.updateParticipantsUI();
      this.rearrangeVideoGrid();
    });

    this._channel.on('broadcast', { event: 'meet-chat' }, (payload) => {
      this.receiveMeetMessage(payload.payload);
    });
    
    this._channel.on('broadcast', { event: 'webrtc-signal' }, async (payload) => {
      await this.handleWebRTCSignal(payload.payload);
    });

    this._channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        this.updatePresence();
      }
    });
  },

  createPeerConnection(peerId, peerName) {
    const pc = new RTCPeerConnection(this._iceServers);
    this.data.peers[peerId] = pc;

    if (this.data.localStream) {
      this.data.localStream.getTracks().forEach(track => pc.addTrack(track, this.data.localStream));
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.sendSignal(peerId, { type: 'ice-candidate', candidate: event.candidate });
      }
    };

    pc.ontrack = (event) => {
      this.data.remoteStreams[peerId] = event.streams[0];
      this.rearrangeVideoGrid();
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        pc.close();
        delete this.data.peers[peerId];
        delete this.data.remoteStreams[peerId];
        this.rearrangeVideoGrid();
      }
    };
  },

  async createOffer(peerId) {
    const pc = this.data.peers[peerId];
    if (!pc) return;
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.sendSignal(peerId, { type: 'offer', offer });
    } catch (e) {
      console.warn('Error creating offer:', e);
    }
  },

  async handleWebRTCSignal(data) {
    if (data.target !== AppState.user.id) return;
    const peerId = data.sender;
    
    let pc = this.data.peers[peerId];
    if (!pc) {
      // If we receive an offer but haven't synced presence yet
      this.createPeerConnection(peerId, 'Participant');
      pc = this.data.peers[peerId];
    }

    try {
      if (data.type === 'offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.sendSignal(peerId, { type: 'answer', answer });
      } else if (data.type === 'answer') {
        await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
      } else if (data.type === 'ice-candidate') {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
      }
    } catch (e) {
      console.warn('Error handling WebRTC signal:', e);
    }
  },

  sendSignal(targetId, payload) {
    if (!this._channel) return;
    this._channel.send({
      type: 'broadcast',
      event: 'webrtc-signal',
      payload: { ...payload, sender: AppState.user.id, target: targetId }
    });
  },

  updateParticipantsUI() {
    const count = this.data.participants.length;
    document.getElementById('meet-participants-count').textContent = count;
    
    const list = document.getElementById('meet-participants-list');
    if (!list) return;
    
    list.innerHTML = this.data.participants.map(p => {
      const isMe = p.user_id === AppState.user.id;
      return `
        <div class="flex-between p-2" style="background:#222; border-radius:8px">
          <div class="flex gap-2" style="align-items:center">
            <div class="avatar" style="width:32px; height:32px; font-size:12px">${getInitials(p.name)}</div>
            <div class="text-sm" style="color:white">${p.name} ${isMe ? '(You)' : ''}</div>
          </div>
          <div class="flex gap-2">
            ${p.is_muted ? `<span style="color:var(--danger)">${icon('microphone_off', 16)}</span>` : `<span style="color:var(--text-muted)">${icon('microphone', 16)}</span>`}
            ${p.is_video_off ? `<span style="color:var(--danger)">${icon('camera_off', 16)}</span>` : `<span style="color:var(--text-muted)">${icon('camera', 16)}</span>`}
          </div>
        </div>
      `;
    }).join('');
  },

  rearrangeVideoGrid() {
    const container = document.getElementById('video-grid-container');
    const localVideoHtml = container.querySelector('.local-video').outerHTML;
    
    let html = localVideoHtml;
    
    this.data.participants.forEach(p => {
      if (p.user_id !== AppState.user.id) {
        const hasStream = this.data.remoteStreams[p.user_id];
        html += `
          <div class="video-container" id="remote-container-${p.user_id}" style="position:relative; width:100%; background:#222; border-radius:12px; overflow:hidden; display:flex; align-items:center; justify-content:center; box-shadow:0 10px 30px rgba(0,0,0,0.5)">
            ${hasStream ? `<video id="remote-video-${p.user_id}" autoplay playsinline style="width:100%; height:100%; object-fit:cover;"></video>` : `<div class="avatar" style="width:100px; height:100px; font-size:36px; margin-bottom:16px">${getInitials(p.name)}</div>`}
            <div style="position:absolute; bottom:16px; left:16px; background:rgba(0,0,0,0.6); padding:4px 12px; border-radius:20px; font-size:14px; backdrop-filter:blur(4px); color:white">${p.name}</div>
            ${p.is_muted ? `<div style="position:absolute; top:16px; right:16px; background:var(--danger); color:white; padding:6px; border-radius:50%">${icon('microphone_off', 16)}</div>` : ''}
          </div>
        `;
      }
    });
    
    container.innerHTML = html;
    
    // Reattach remote streams
    this.data.participants.forEach(p => {
      if (p.user_id !== AppState.user.id && this.data.remoteStreams[p.user_id]) {
        const vid = document.getElementById(`remote-video-${p.user_id}`);
        if (vid && vid.srcObject !== this.data.remoteStreams[p.user_id]) {
          vid.srcObject = this.data.remoteStreams[p.user_id];
        }
      }
    });

    const items = container.querySelectorAll('.video-container');
    let width = '100%';
    let maxW = '800px';
    
    if (items.length === 2) { width = 'calc(50% - 8px)'; maxW = '100%'; }
    else if (items.length === 3 || items.length === 4) { width = 'calc(50% - 8px)'; maxW = '100%'; }
    else if (items.length > 4) { width = 'calc(33.3% - 11px)'; maxW = '100%'; }
    
    items.forEach(el => {
      el.style.width = width;
      el.style.maxWidth = maxW;
      el.style.aspectRatio = '16/9';
    });
  },

  startMeetingTimer() {
    clearInterval(this.data.timerInterval);
    const timerEl = document.getElementById('live-meeting-timer');
    this.data.timerInterval = setInterval(() => {
      this.data.meetingDuration++;
      const mins = Math.floor(this.data.meetingDuration / 60).toString().padStart(2, '0');
      const secs = (this.data.meetingDuration % 60).toString().padStart(2, '0');
      timerEl.textContent = `${mins}:${secs}`;
    }, 1000);
  },

  toggleAudio() {
    this.data.isMuted = !this.data.isMuted;
    if (this.data.localStream) {
      this.data.localStream.getAudioTracks().forEach(track => {
        track.enabled = !this.data.isMuted;
      });
    }
    this.updateMediaControlsUI();
    this.updatePresence();
  },

  toggleVideo() {
    this.data.isVideoOff = !this.data.isVideoOff;
    if (this.data.localStream) {
      this.data.localStream.getVideoTracks().forEach(track => {
        track.enabled = !this.data.isVideoOff;
      });
    }
    
    document.getElementById('local-video').style.display = this.data.isVideoOff ? 'none' : 'block';
    document.getElementById('local-video-avatar').style.display = this.data.isVideoOff ? 'flex' : 'none';
    
    this.updateMediaControlsUI();
    this.updatePresence();
  },

  async toggleScreenShare() {
    if (!this.data.isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        // Replace local video track with screen track
        const videoTrack = screenStream.getVideoTracks()[0];
        
        document.getElementById('local-video').srcObject = screenStream;
        document.getElementById('local-video').style.transform = 'none'; // Don't mirror screen
        
        videoTrack.onended = () => {
          this.stopScreenShare();
        };
        
        this.data.isScreenSharing = true;
        document.getElementById('btn-toggle-screen').classList.add('screenshare-active');
      } catch (err) {
        console.warn('Screen share failed:', err);
      }
    } else {
      this.stopScreenShare();
    }
  },
  
  stopScreenShare() {
    if (this.data.isScreenSharing && this.data.localStream) {
      document.getElementById('local-video').srcObject = this.data.localStream;
      document.getElementById('local-video').style.transform = 'scaleX(-1)';
      this.data.isScreenSharing = false;
      document.getElementById('btn-toggle-screen').classList.remove('screenshare-active');
    }
  },

  updateMediaControlsUI() {
    const btnAudio = document.getElementById('btn-toggle-audio');
    const btnVideo = document.getElementById('btn-toggle-video');
    
    if (this.data.isMuted) {
      btnAudio.classList.remove('active');
      btnAudio.classList.add('muted');
      btnAudio.innerHTML = icon('microphone_off', 24);
      document.getElementById('local-muted-indicator').style.display = 'block';
    } else {
      btnAudio.classList.add('active');
      btnAudio.classList.remove('muted');
      btnAudio.innerHTML = icon('microphone', 24);
      document.getElementById('local-muted-indicator').style.display = 'none';
    }
    
    if (this.data.isVideoOff) {
      btnVideo.classList.remove('active');
      btnVideo.classList.add('muted');
      btnVideo.innerHTML = icon('camera_off', 24);
    } else {
      btnVideo.classList.add('active');
      btnVideo.classList.remove('muted');
      btnVideo.innerHTML = icon('camera', 24);
    }
  },
  
  updatePresence() {
    if (this._channel) {
      this._channel.track({
        user_id: AppState.user.id,
        name: AppState.profile.full_name,
        avatar: AppState.profile.avatar_url,
        is_muted: this.data.isMuted,
        is_video_off: this.data.isVideoOff,
        joined_at: new Date().toISOString()
      });
    }
  },

  toggleChatSidebar() {
    const sb = document.getElementById('meet-sidebar');
    const cv = document.getElementById('meet-chat-view');
    const pv = document.getElementById('meet-participants-view');
    const title = document.getElementById('meet-sidebar-title');
    
    if (sb.style.display === 'none' || cv.style.display === 'none') {
      sb.style.display = 'flex';
      cv.style.display = 'flex';
      pv.style.display = 'none';
      title.textContent = 'In-call messages';
      document.getElementById('meet-chat-badge').style.display = 'none';
    } else {
      sb.style.display = 'none';
    }
  },

  toggleParticipantsSidebar() {
    const sb = document.getElementById('meet-sidebar');
    const cv = document.getElementById('meet-chat-view');
    const pv = document.getElementById('meet-participants-view');
    const title = document.getElementById('meet-sidebar-title');
    
    if (sb.style.display === 'none' || pv.style.display === 'none') {
      sb.style.display = 'flex';
      cv.style.display = 'none';
      pv.style.display = 'flex';
      title.textContent = 'People';
    } else {
      sb.style.display = 'none';
    }
  },

  sendMeetMessage(e) {
    e.preventDefault();
    const input = document.getElementById('meet-chat-input');
    const text = input.value.trim();
    if (!text) return;
    
    input.value = '';
    
    const msgPayload = {
      sender_id: AppState.user.id,
      name: AppState.profile.full_name,
      text: text,
      time: new Date().toISOString()
    };
    
    // Broadcast to others
    if (this._channel) {
      this._channel.send({
        type: 'broadcast',
        event: 'meet-chat',
        payload: msgPayload
      });
    }
    
    // Show locally
    this.receiveMeetMessage(msgPayload);
  },
  
  receiveMeetMessage(msg) {
    const container = document.getElementById('meet-chat-messages');
    const isMe = msg.sender_id === AppState.user.id;
    const timeStr = new Date(msg.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    container.innerHTML += `
      <div style="display:flex; flex-direction:column; margin-bottom:8px">
        <div style="display:flex; justify-content:space-between; margin-bottom:4px">
          <span style="font-weight:600; color:white; font-size:13px">${isMe ? 'You' : msg.name}</span>
          <span style="color:#888; font-size:11px">${timeStr}</span>
        </div>
        <div style="color:#ddd; font-size:14px; word-wrap:break-word">${msg.text}</div>
      </div>
    `;
    
    container.scrollTop = container.scrollHeight;
    
    // Show badge if chat sidebar closed
    const sb = document.getElementById('meet-sidebar');
    const cv = document.getElementById('meet-chat-view');
    if (!isMe && (sb.style.display === 'none' || cv.style.display === 'none')) {
      document.getElementById('meet-chat-badge').style.display = 'flex';
    }
  },

  leaveMeeting() {
    // Stop local streams
    if (this.data.localStream) {
      this.data.localStream.getTracks().forEach(t => t.stop());
      this.data.localStream = null;
    }
    
    // Leave channel
    if (this._channel) {
      this._channel.untrack();
      supabase.removeChannel(this._channel);
      this._channel = null;
    }
    
    clearInterval(this.data.timerInterval);
    
    // Update meeting status if host and it was live
    if (this.data.currentMeeting && this.data.currentMeeting.created_by === AppState.user.id) {
      supabase.from('meetings').update({ status: 'ended' }).eq('id', this.data.currentMeeting.id).then();
    }

    document.getElementById('live-meeting-overlay').style.display = 'none';
    document.getElementById('local-video').srcObject = null;
    this.data.currentMeeting = null;
    
    showToast('Left meeting', 'info');
    this.loadMeetings();
  }
};
