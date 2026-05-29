// ============================================================
// AGENCY OS - CHAT MODULE (Real-Time Messaging)
// Supports: Global Chat, Private Chat, Group Chat
// ============================================================

const ChatModule = {
  data: {
    rooms: [],
    currentRoom: null,
    currentRoomName: '',
    currentRoomType: '',
    messages: [],
    members: []
  },
  _realtimeChannel: null,

  render() {
    return `
      <div class="chat-layout" style="display:flex; height:calc(100vh - 120px); background:var(--bg-card); border-radius:var(--radius-lg); overflow:hidden; border:1px solid var(--border-color)">
        
        <!-- Sidebar: Chat Rooms -->
        <div class="chat-sidebar" style="width:280px; border-right:1px solid var(--border-color); display:flex; flex-direction:column; background:var(--bg-secondary)">
          <div style="padding:16px; border-bottom:1px solid var(--border-color)">
            <div class="flex-between mb-3">
              <h2 class="font-semibold">Messages</h2>
              <div class="flex gap-2">
                <button class="btn-icon" data-tooltip="New Group" onclick="ChatModule.openGroupChatModal()" style="padding:4px">${icon('members', 16)}</button>
                <button class="btn-icon" data-tooltip="New Chat" onclick="ChatModule.openNewChatModal()" style="padding:4px">${icon('edit', 16)}</button>
              </div>
            </div>
            <div class="topbar-search w-full" style="padding:6px 12px">
              <span style="width:14px;height:14px">${icon('search', 14)}</span>
              <input type="text" id="chat-search" placeholder="Search chats..." style="background:transparent;border:none;font-size:var(--fs-xs);width:100%" onkeyup="ChatModule.filterRooms(this.value)">
            </div>
          </div>
          <div id="chat-rooms-list" style="flex:1; overflow-y:auto; padding:8px 0">
            <div class="flex-center p-4"><div class="loader" style="width:24px;height:24px"></div></div>
          </div>
        </div>

        <!-- Main: Chat Window -->
        <div class="chat-main" style="flex:1; display:flex; flex-direction:column; background:var(--bg-primary)" id="chat-main-area">
          <div class="empty-state" style="flex:1">
            <div class="stat-icon purple" style="width:64px;height:64px;margin-bottom:16px">${icon('chat', 32)}</div>
            <h3>Your Messages</h3>
            <p>Select a chat or start a new conversation</p>
          </div>
        </div>

      </div>

      <!-- New Private Chat Modal -->
      <div class="modal-overlay" id="new-chat-modal">
        <div class="modal" style="max-width:400px">
          <div class="modal-header">
            <h3 class="modal-title">New Private Chat</h3>
            <button class="btn-icon" onclick="ChatModule.closeModal('new-chat-modal')">${icon('close')}</button>
          </div>
          <div class="input-group mb-4">
            <label>Select Team Member</label>
            <select id="chat-member-select" class="select">
              <!-- Loaded dynamically -->
            </select>
          </div>
          <div class="flex justify-end gap-2 mt-4">
            <button class="btn btn-secondary" onclick="ChatModule.closeModal('new-chat-modal')">Cancel</button>
            <button class="btn btn-primary" onclick="ChatModule.createPrivateChat()">Start Chat</button>
          </div>
        </div>
      </div>

      <!-- New Group Chat Modal -->
      <div class="modal-overlay" id="new-group-chat-modal">
        <div class="modal" style="max-width:450px">
          <div class="modal-header">
            <h3 class="modal-title">Create Group Chat</h3>
            <button class="btn-icon" onclick="ChatModule.closeModal('new-group-chat-modal')">${icon('close')}</button>
          </div>
          <div class="input-group mb-4">
            <label>Group Name</label>
            <input type="text" id="group-chat-name" class="input" placeholder="e.g. Design Team" required>
          </div>
          <div class="input-group mb-4">
            <label>Add Members (hold Ctrl/Cmd for multiple)</label>
            <select id="group-chat-members" class="select" multiple style="height:120px">
              <!-- Loaded dynamically -->
            </select>
          </div>
          <div class="flex justify-end gap-2 mt-4">
            <button class="btn btn-secondary" onclick="ChatModule.closeModal('new-group-chat-modal')">Cancel</button>
            <button class="btn btn-primary" onclick="ChatModule.createGroupChat()">Create Group</button>
          </div>
        </div>
      </div>
    `;
  },

  async init() {
    await this.loadRooms();
    await this.loadMembersForChat();
    this.ensureGlobalRoom();
  },

  cleanup() {
    if (this._realtimeChannel) {
      try { supabase.removeChannel(this._realtimeChannel); } catch(e) {}
      this._realtimeChannel = null;
    }
  },

  async ensureGlobalRoom() {
    // Check if global chat room exists
    try {
      const { data: existing } = await supabase
        .from('chat_rooms')
        .select('id')
        .eq('type', 'global')
        .limit(1);

      if (!existing || existing.length === 0) {
        // Create global chat room
        await supabase.from('chat_rooms').insert({
          name: 'Agency Global Chat',
          type: 'global',
          created_by: AppState.user.id
        });
        await this.loadRooms();
      }
    } catch (e) {
      console.warn('ensureGlobalRoom error:', e);
    }
  },

  async loadRooms() {
    try {
      // Get global rooms
      const { data: globalRooms } = await supabase
        .from('chat_rooms')
        .select('*')
        .eq('type', 'global');

      // Get rooms user is member of (private + group)
      const { data: memberRooms } = await supabase
        .from('chat_room_members')
        .select('room_id, chat_rooms(*)')
        .eq('user_id', AppState.user.id);

      const userRooms = memberRooms
        ? memberRooms.map(m => m.chat_rooms).filter(Boolean)
        : [];

      const privateRooms = userRooms.filter(r => r.type === 'private');
      const groupRooms = userRooms.filter(r => r.type === 'group');

      // For private rooms, find the other person's name
      if (privateRooms.length > 0) {
        const roomIds = privateRooms.map(r => r.id);
        const { data: participants } = await supabase
          .from('chat_room_members')
          .select('room_id, user_id, profiles(full_name, avatar_url)')
          .in('room_id', roomIds)
          .neq('user_id', AppState.user.id);

        privateRooms.forEach(room => {
          const other = participants?.find(p => p.room_id === room.id);
          if (other?.profiles) {
            room.name = other.profiles.full_name;
            room.avatar = other.profiles.avatar_url;
          } else {
            room.name = 'Unknown Member';
          }
        });
      }

      this.data.rooms = [...(globalRooms || []), ...groupRooms, ...privateRooms];
      this.renderRoomsList();
    } catch (err) {
      console.error('loadRooms error:', err);
      this.data.rooms = [];
      this.renderRoomsList();
    }
  },

  async loadMembersForChat() {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, role')
        .neq('id', AppState.user.id)
        .eq('status', 'active');

      this.data.members = data || [];

      // Populate both modals
      const privateSelect = document.getElementById('chat-member-select');
      const groupSelect = document.getElementById('group-chat-members');
      
      const optionsHtml = this.data.members.map(m => 
        `<option value="${m.id}">${m.full_name} (${m.role})</option>`
      ).join('');

      if (privateSelect) privateSelect.innerHTML = optionsHtml;
      if (groupSelect) groupSelect.innerHTML = optionsHtml;
    } catch (err) {
      console.warn('loadMembersForChat error:', err);
    }
  },

  renderRoomsList() {
    const list = document.getElementById('chat-rooms-list');
    if (!list) return;

    if (this.data.rooms.length === 0) {
      list.innerHTML = '<div class="text-sm text-muted text-center p-4">No chats yet. Start a conversation!</div>';
      return;
    }

    list.innerHTML = this.data.rooms.map(room => {
      const isGlobal = room.type === 'global';
      const isGroup = room.type === 'group';
      const isActive = this.data.currentRoom === room.id;

      let iconHtml;
      if (isGlobal) {
        iconHtml = `<div class="avatar" style="width:40px;height:40px;background:linear-gradient(135deg,var(--primary),var(--primary-dark));flex-shrink:0">${icon('members', 20)}</div>`;
      } else if (isGroup) {
        iconHtml = `<div class="avatar" style="width:40px;height:40px;background:linear-gradient(135deg,var(--accent),var(--success));flex-shrink:0">${icon('members', 18)}</div>`;
      } else {
        iconHtml = `<div class="avatar" style="width:40px;height:40px;flex-shrink:0">${room.avatar ? `<img src="${room.avatar}" style="width:100%;height:100%;border-radius:50%;object-fit:cover">` : getInitials(room.name)}</div>`;
      }
      
      const typeLabel = isGlobal ? 'Agency Wide' : isGroup ? 'Group' : 'Private';

      return `
        <div class="nav-item room-item ${isActive ? 'active' : ''}" 
             style="padding:12px 16px; margin:0; border-radius:0; border-bottom:1px solid rgba(255,255,255,0.02); cursor:pointer" 
             onclick="ChatModule.openRoom('${room.id}', '${(room.name || '').replace(/'/g, "\\'")}', '${room.type}')">
          ${iconHtml}
          <div style="flex:1; min-width:0">
            <div class="text-sm font-semibold truncate">${room.name}</div>
            <div class="text-xs text-muted truncate">${typeLabel}</div>
          </div>
        </div>
      `;
    }).join('');
  },

  filterRooms(query) {
    const q = query.toLowerCase();
    document.querySelectorAll('.room-item').forEach(item => {
      const name = item.querySelector('.text-sm')?.textContent?.toLowerCase() || '';
      item.style.display = name.includes(q) ? 'flex' : 'none';
    });
  },

  async openRoom(id, name, type) {
    this.data.currentRoom = id;
    this.data.currentRoomName = name;
    this.data.currentRoomType = type;
    
    // Update active state in sidebar
    document.querySelectorAll('.room-item').forEach(el => el.classList.remove('active'));
    event?.currentTarget?.classList.add('active');

    const room = this.data.rooms.find(r => r.id === id);
    const avatar = room ? room.avatar : null;

    const main = document.getElementById('chat-main-area');
    main.innerHTML = `
      <div style="padding:16px 24px; border-bottom:1px solid var(--border-color); background:var(--bg-secondary); display:flex; align-items:center; gap:12px">
        <div class="avatar" style="flex-shrink:0">${type === 'global' ? '🌐' : type === 'group' ? '👥' : (avatar ? `<img src="${avatar}" style="width:100%;height:100%;border-radius:50%;object-fit:cover">` : getInitials(name))}</div>
        <div style="flex:1">
          <div class="font-semibold">${name}</div>
          <div class="text-xs text-muted">${type === 'global' ? 'Agency Wide Chat' : type === 'group' ? 'Group Chat' : 'Private Message'}</div>
        </div>
        ${type === 'private' ? `
          <button class="btn-icon" onclick="ChatModule.startCall()" data-tooltip="Video Call">${icon('video', 16)}</button>
        ` : ''}
        ${type !== 'global' ? `<button class="btn-icon" onclick="ChatModule.showRoomInfo()" data-tooltip="Info">${icon('eye', 16)}</button>` : ''}
      </div>
      
      <div id="chat-messages" style="flex:1; overflow-y:auto; padding:24px; display:flex; flex-direction:column; gap:16px">
        <div class="flex-center h-full"><div class="loader"></div></div>
      </div>
      
      <div style="padding:16px; border-top:1px solid var(--border-color); background:var(--bg-secondary)">
        <form onsubmit="ChatModule.sendMessage(event)" style="display:flex; gap:12px; align-items:center; background:var(--bg-input); padding:8px; border-radius:var(--radius-lg); border:1px solid var(--border-color)">
          <button type="button" class="btn-icon" style="background:transparent;flex-shrink:0" onclick="document.getElementById('chat-file-input').click()">${icon('upload')}</button>
          <input type="file" id="chat-file-input" style="display:none" onchange="ChatModule.handleFileUpload(event)">
          <input type="text" id="chat-input" placeholder="Type a message..." style="flex:1; background:transparent; border:none; padding:8px; font-size:var(--fs-sm); outline:none; color:var(--text-primary)" autocomplete="off">
          <button type="submit" class="btn btn-primary" style="padding:8px 16px; border-radius:var(--radius-md); flex-shrink:0">${icon('send', 16)}</button>
        </form>
      </div>
    `;

    await this.loadMessages(id);
    this.subscribeToRoom(id);

    // Auto-focus the input
    setTimeout(() => document.getElementById('chat-input')?.focus(), 100);
  },

  subscribeToRoom(roomId) {
    // Remove previous subscription
    if (this._realtimeChannel) {
      try { supabase.removeChannel(this._realtimeChannel); } catch(e) {}
    }

    // Subscribe to new messages in this room
    this._realtimeChannel = supabase.channel(`chat-room-${roomId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `room_id=eq.${roomId}`
      }, (payload) => {
        this.handleNewMessage(payload.new);
      })
      .subscribe();
  },

  async loadMessages(roomId) {
    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*, profiles(full_name, avatar_url)')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true })
        .limit(200);

      if (error) throw error;
      this.data.messages = data || [];
    } catch (err) {
      console.error('loadMessages error:', err);
      this.data.messages = [];
    }
    this.renderMessages();
  },

  renderMessages() {
    const container = document.getElementById('chat-messages');
    if (!container) return;

    if (this.data.messages.length === 0) {
      container.innerHTML = `
        <div class="empty-state text-sm" style="flex:1;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px">
          <div style="font-size:32px">💬</div>
          <p>No messages yet. Say hello!</p>
        </div>
      `;
      return;
    }

    container.innerHTML = this.data.messages.map((msg, i) => {
      const isMine = msg.sender_id === AppState.user.id;
      const prevMsg = i > 0 ? this.data.messages[i-1] : null;
      const showHeader = !prevMsg || prevMsg.sender_id !== msg.sender_id;
      
      let contentHtml = this.escapeHtml(msg.content || '');
      // Make URLs clickable
      contentHtml = contentHtml.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" style="color:inherit;text-decoration:underline">$1</a>');

      if (msg.message_type === 'file' || msg.message_type === 'media') {
        const isImg = msg.file_name?.match(/\.(jpeg|jpg|gif|png|webp)$/i);
        const fileHtml = isImg 
          ? `<img src="${msg.file_url}" style="max-width:200px; border-radius:8px; margin-top:8px">`
          : `<a href="${msg.file_url}" target="_blank" style="display:inline-flex; align-items:center; gap:8px; padding:8px 12px; background:rgba(0,0,0,0.1); border-radius:4px; margin-top:8px; color:inherit">${icon('download', 14)} ${msg.file_name}</a>`;
        contentHtml = contentHtml + '<br>' + fileHtml;
      }

      const timeStr = msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

      return `
        <div style="display:flex; flex-direction:column; align-items:${isMine ? 'flex-end' : 'flex-start'}; animation: slideIn 0.2s ease-out forwards">
          <div style="display:flex; gap:8px; align-items:flex-end; flex-direction:${isMine ? 'row-reverse' : 'row'}; max-width:70%">
            ${!isMine && showHeader ? (msg.profiles?.avatar_url 
              ? `<img src="${msg.profiles.avatar_url}" style="width:28px;height:28px;border-radius:50%;object-fit:cover;cursor:pointer" onclick="ChatModule.viewChatProfile('${msg.sender_id}')" title="View Profile">`
              : `<div class="avatar" style="width:28px;height:28px;font-size:10px;flex-shrink:0;cursor:pointer" onclick="ChatModule.viewChatProfile('${msg.sender_id}')" title="View Profile">${getInitials(msg.profiles?.full_name)}</div>`) : `<div style="width:28px;flex-shrink:0"></div>`}
            <div>
              ${!isMine && showHeader ? `<div class="text-xs text-muted mb-1" style="margin-left:4px;cursor:pointer" onclick="ChatModule.viewChatProfile('${msg.sender_id}')">${msg.profiles?.full_name?.split(' ')[0] || 'User'}</div>` : ''}
              <div style="padding:10px 14px; border-radius:18px; font-size:var(--fs-sm); word-wrap:break-word; ${isMine ? 'background:var(--primary); color:#fff; border-bottom-right-radius:4px' : 'background:var(--bg-hover); color:var(--text-primary); border-bottom-left-radius:4px'}">
                ${contentHtml}
              </div>
            </div>
          </div>
          ${showHeader ? `<div class="text-xs text-muted" style="margin-top:4px; margin-${isMine ? 'right' : 'left'}:36px">${timeStr}</div>` : ''}
        </div>
      `;
    }).join('');

    // Auto-scroll to bottom
    container.scrollTop = container.scrollHeight;
  },

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  },

  async sendMessage(e) {
    e.preventDefault();
    const input = document.getElementById('chat-input');
    const content = input.value.trim();
    if (!content || !this.data.currentRoom) return;

    input.value = '';

    try {
      const { data, error } = await supabase.from('chat_messages').insert({
        room_id: this.data.currentRoom,
        sender_id: AppState.user.id,
        content: content,
        message_type: 'text'
      }).select('*, profiles(full_name, avatar_url)').single();

      if (error) throw error;

      // Immediately add to messages if realtime hasn't caught it
      if (data && !this.data.messages.find(m => m.id === data.id)) {
        this.data.messages.push(data);
        this.renderMessages();
      }
    } catch (err) {
      showToast('Failed to send message: ' + err.message, 'error');
      // Restore the text
      input.value = content;
    }
  },

  handleNewMessage(msgPayload) {
    // Avoid duplicates
    if (this.data.messages.find(m => m.id === msgPayload.id)) return;
    // Only add if it's for the current room
    if (msgPayload.room_id !== this.data.currentRoom) return;

    // Fetch profile info for the sender
    supabase.from('profiles').select('full_name, avatar_url').eq('id', msgPayload.sender_id).single()
      .then(({ data: profile }) => {
        const fullMsg = { ...msgPayload, profiles: profile || { full_name: 'Unknown' } };
        if (!this.data.messages.find(m => m.id === fullMsg.id)) {
          this.data.messages.push(fullMsg);
          this.renderMessages();
        }
      })
      .catch(() => {
        this.data.messages.push({ ...msgPayload, profiles: { full_name: 'Unknown' } });
        this.renderMessages();
      });
  },

  async handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file || !this.data.currentRoom) return;

    showToast('Uploading file...', 'info');
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${generateId()}.${fileExt}`;
      const filePath = `${this.data.currentRoom}/${fileName}`;
      
      const { error: uploadError } = await supabase.storage.from('chat-files').upload(filePath, file);
      if (uploadError) throw uploadError;
      
      const { data: publicUrl } = supabase.storage.from('chat-files').getPublicUrl(filePath);
      const msgType = file.type.startsWith('image/') || file.type.startsWith('video/') ? 'media' : 'file';
      
      const { error } = await supabase.from('chat_messages').insert({
        room_id: this.data.currentRoom,
        sender_id: AppState.user.id,
        content: '',
        message_type: msgType,
        file_url: publicUrl.publicUrl,
        file_name: file.name
      });
      if (error) throw error;

      showToast('File sent!', 'success');
      // Reload messages
      await this.loadMessages(this.data.currentRoom);
    } catch (err) {
      showToast(`Upload failed: ${err.message}`, 'error');
    }
    // Reset file input
    e.target.value = '';
  },

  openNewChatModal() { document.getElementById('new-chat-modal').classList.add('active'); },
  openGroupChatModal() { document.getElementById('new-group-chat-modal').classList.add('active'); },
  closeModal(id) { document.getElementById(id)?.classList.remove('active'); },

  async createPrivateChat() {
    const memberId = document.getElementById('chat-member-select').value;
    if (!memberId) {
      showToast('Please select a team member', 'error');
      return;
    }

    try {
      // Check if a private chat already exists between these two users
      const { data: existingRooms } = await supabase
        .from('chat_room_members')
        .select('room_id')
        .eq('user_id', AppState.user.id);

      if (existingRooms) {
        for (const er of existingRooms) {
          const { data: room } = await supabase
            .from('chat_rooms')
            .select('id, type')
            .eq('id', er.room_id)
            .eq('type', 'private')
            .single();
          
          if (room) {
            const { data: otherMember } = await supabase
              .from('chat_room_members')
              .select('user_id')
              .eq('room_id', room.id)
              .eq('user_id', memberId)
              .single();
            
            if (otherMember) {
              // Chat already exists, just open it
              showToast('Chat already exists, opening...', 'info');
              this.closeModal('new-chat-modal');
              await this.loadRooms();
              const existingRoom = this.data.rooms.find(r => r.id === room.id);
              if (existingRoom) this.openRoom(existingRoom.id, existingRoom.name, 'private');
              return;
            }
          }
        }
      }

      // Create new private chat room
      const { data: room, error } = await supabase
        .from('chat_rooms')
        .insert({
          name: `Private-${Date.now()}`,
          type: 'private',
          created_by: AppState.user.id
        })
        .select()
        .single();

      if (error) throw error;

      // Add both users as members
      await supabase.from('chat_room_members').insert([
        { room_id: room.id, user_id: AppState.user.id },
        { room_id: room.id, user_id: memberId }
      ]);

      showToast('Chat created!', 'success');
      this.closeModal('new-chat-modal');
      await this.loadRooms();
      
      const newRoom = this.data.rooms.find(r => r.id === room.id);
      if (newRoom) this.openRoom(newRoom.id, newRoom.name, 'private');
    } catch (err) {
      showToast(`Failed to create chat: ${err.message}`, 'error');
    }
  },

  async createGroupChat() {
    const name = document.getElementById('group-chat-name').value.trim();
    const select = document.getElementById('group-chat-members');
    const memberIds = Array.from(select.selectedOptions).map(opt => opt.value);

    if (!name) {
      showToast('Please enter a group name', 'error');
      return;
    }
    if (memberIds.length === 0) {
      showToast('Please select at least one member', 'error');
      return;
    }

    try {
      // Create group room
      const { data: room, error } = await supabase
        .from('chat_rooms')
        .insert({
          name: name,
          type: 'group',
          created_by: AppState.user.id
        })
        .select()
        .single();

      if (error) throw error;

      // Add current user + selected members
      const members = [
        { room_id: room.id, user_id: AppState.user.id },
        ...memberIds.map(id => ({ room_id: room.id, user_id: id }))
      ];
      await supabase.from('chat_room_members').insert(members);

      showToast(`Group "${name}" created!`, 'success');
      this.closeModal('new-group-chat-modal');
      await this.loadRooms();
      
      this.openRoom(room.id, room.name, 'group');
    } catch (err) {
      showToast(`Failed to create group: ${err.message}`, 'error');
    }
  },

  showRoomInfo() {
    showToast(`${this.data.currentRoomType === 'group' ? 'Group' : 'Private'} chat: ${this.data.currentRoomName}`, 'info');
  },

  async viewChatProfile(userId) {
    if (typeof MembersModule !== 'undefined') {
      // Ensure members data is loaded for the profile viewer modal
      if (!MembersModule.data.members || MembersModule.data.members.length === 0) {
        await MembersModule.init();
      }
      MembersModule.viewProfile(userId);
    } else {
      showToast('Profile module unavailable', 'error');
    }
  },

  startCall() {
    if (!this.data.currentRoom) return;
    const callCode = 'call-' + this.data.currentRoom.substring(0, 8);
    
    // Send a chat message with the call link
    const msg = `📞 I started a video call. Join here: [Join Call](#)`;
    const input = document.getElementById('chat-input');
    if (input) {
      input.value = msg;
      // Trigger submit
      this.sendMessage(new Event('submit'));
    }
    
    // Navigate to meetings and join
    navigateTo('meetings');
    setTimeout(() => {
      if (typeof MeetingsModule !== 'undefined') {
        MeetingsModule.joinMeeting(callCode, true);
      }
    }, 500);
  }
};
