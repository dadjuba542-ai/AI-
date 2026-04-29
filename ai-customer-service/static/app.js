const API_BASE = '';

const AGENTS = [
  { id: 'aura', name: '产品资料查询', type: '产品咨询', icon: 'database', color: '#4F46E5', bg: '#EEF2FF' },
  { id: 'coder', name: '产品使用答疑', type: '使用答疑', icon: 'question', color: '#3B82F6', bg: '#EFF6FF' },
  { id: 'translator', name: '个人IP打造', type: '朋友圈帮写', icon: 'lightning', color: '#059669', bg: '#ECFDF5' },
  { id: 'creative', name: '疑难问题解答', type: '口播文案帮写', icon: 'lifebuoy', color: '#EA580C', bg: '#FFF7ED' },
];

let newsState = { editingId: null };
let avatarTapCount = 0;
let avatarTapTimer = null;

let state = {
  currentView: 'home',
  activeAgentId: 'aura',
  messages: [],
  isTyping: false,
  isStreaming: false,
  token: localStorage.getItem('token'),
  user: JSON.parse(localStorage.getItem('user') || 'null'),
};

document.addEventListener('DOMContentLoaded', () => {
  renderAgentTabs();
  renderQuickFunctions();
  enterApp();
  checkAdminAccess();
});

function checkAdminAccess() {
  if (state.token) {
    validateToken();
  }
}

async function validateToken() {
  try {
    const res = await fetch(`${API_BASE}/api/user/profile`, {
      headers: { 'Authorization': `Bearer ${state.token}` },
    });
    if (res.ok) {
      const profile = await res.json();
      state.user = { user_id: profile.user_id, username: profile.username, is_admin: profile.is_admin || 0 };
      localStorage.setItem('user', JSON.stringify(state.user));
      if (state.user.is_admin) {
        document.getElementById('admin-btn').style.display = 'flex';
      }
    } else {
      handleLogout();
    }
  } catch { handleLogout(); }
}

function handleLogout() {
  state.token = null; state.user = null;
  localStorage.removeItem('token'); localStorage.removeItem('user');
  document.getElementById('admin-btn').style.display = 'none';
}

function enterApp() {
  document.getElementById('app').classList.add('active');
  loadNews();
}

/* ===== View Switching ===== */
function switchView(view) {
  if (state.currentView === view) return;
  state.currentView = view;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(`${view}-view`).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelector(`.nav-item[data-view="${view}"]`)?.classList.add('active');
  if (view === 'chat') focusInput();
  if (view === 'memory') loadHistory(document.getElementById('memory-filter').value);
}

function focusInput() {
  setTimeout(() => document.getElementById('message-input').focus(), 100);
}

/* ===== Hidden Admin Entry: avatar 5-tap ===== */
function onAvatarTap() {
  avatarTapCount++;
  clearTimeout(avatarTapTimer);
  if (avatarTapCount >= 5) {
    avatarTapCount = 0;
    openAdminLogin();
    return;
  }
  avatarTapTimer = setTimeout(() => { avatarTapCount = 0; }, 1500);
}

/* ===== Admin Login ===== */
function openAdminLogin() {
  document.getElementById('admin-login-overlay').classList.add('active');
  document.getElementById('admin-login-username').value = '';
  document.getElementById('admin-login-password').value = '';
  setTimeout(() => document.getElementById('admin-login-username').focus(), 200);
}

function closeAdminLogin() {
  document.getElementById('admin-login-overlay').classList.remove('active');
}

async function submitAdminLogin() {
  const username = document.getElementById('admin-login-username').value.trim();
  const password = document.getElementById('admin-login-password').value;
  if (!username || !password) return showToast('请输入账号和密码', 'error');
  try {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (res.ok) {
      if (!data.is_admin) {
        return showToast('该账号不是管理员', 'error');
      }
      state.token = data.token;
      state.user = { user_id: data.user_id, username, is_admin: 1 };
      localStorage.setItem('token', state.token);
      localStorage.setItem('user', JSON.stringify(state.user));
      document.getElementById('admin-btn').style.display = 'flex';
      closeAdminLogin();
      showToast('管理员已登录', 'success');
    } else {
      showToast(data.error || '验证失败', 'error');
    }
  } catch { showToast('网络错误', 'error'); }
}

/* ===== Agent Tabs ===== */
function renderAgentTabs() {
  const container = document.getElementById('agent-tabs');
  container.innerHTML = AGENTS.map(a => `
    <button class="agent-tab ${a.id === state.activeAgentId ? 'active' : ''}"
      onclick="switchAgent('${a.id}')"
      style="${a.id === state.activeAgentId ? `background:${a.color}` : ''}">
      <i class="ph ph-${a.icon}"></i> ${a.name}
    </button>
  `).join('');
  updateChatAgentInfo();
}

function switchAgent(id) {
  state.activeAgentId = id;
  renderAgentTabs();
}

function updateChatAgentInfo() {
  const agent = AGENTS.find(a => a.id === state.activeAgentId);
  document.getElementById('chat-agent-name').innerHTML = `${agent.name} <span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${state.isStreaming ? '#10B981' : '#CBD5E1'};animation:pulse-dot 2s infinite"></span>`;
}

/* ===== Quick Functions ===== */
function renderQuickFunctions() {
  const grid = document.getElementById('quick-grid');
  grid.innerHTML = AGENTS.map(a => `
    <button class="quick-card" onclick="quickSend('${a.id}')">
      <div class="quick-card-icon" style="background:${a.color}"><i class="ph ph-${a.icon}"></i></div>
      <div class="quick-card-text">
        <div class="quick-card-title">${a.name}</div>
        <div class="quick-card-desc">${getAgentDesc(a.id)}</div>
      </div>
    </button>
  `).join('');
}

function getAgentDesc(agentId) {
  const map = { aura: '快速获取产品详情', coder: '解决使用中的困惑', translator: '建立个人影响力', creative: '深度剖析核心难题' };
  return map[agentId] || '';
}

function quickSend(agentId) {
  state.activeAgentId = agentId;
  renderAgentTabs();
  document.getElementById('message-input').value = '你好，我想咨询一下';
  switchView('chat');
  sendMessage();
}

/* ===== Send Message ===== */
async function sendMessage() {
  const input = document.getElementById('message-input');
  const text = input.value.trim();
  if (!text || state.isStreaming) return;
  if (state.currentView !== 'chat') { switchView('chat'); setTimeout(() => sendMessage(), 200); return; }

  const agent = AGENTS.find(a => a.id === state.activeAgentId);
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  addMessage({ id: Date.now(), role: 'user', content: text, time });
  input.value = '';
  const sendBtn = document.getElementById('send-btn');
  sendBtn.disabled = true;
  state.isTyping = true;
  showTyping();

  try {
    const res = await fetch(`${API_BASE}/api/chat/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, query_type: agent.type }),
    });
    hideTyping();
    state.isTyping = false;
    const data = await res.json();
    if (res.ok) {
      await streamResponse(data.bot_response);
    } else {
      addMessage({ id: Date.now(), role: 'bot', content: '抱歉，发生了错误，请稍后重试。', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })});
      showToast(data.error || '发送失败', 'error');
    }
  } catch {
    hideTyping();
    state.isTyping = false;
    addMessage({ id: Date.now(), role: 'bot', content: '网络错误，请检查您的连接。', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })});
    showToast('网络错误', 'error');
  } finally {
    sendBtn.disabled = false;
    updateChatAgentInfo();
  }
}

function handleInputKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
}

function addMessage(msg) {
  state.messages.push(msg);
  renderMessages();
}

function renderMessages() {
  const container = document.getElementById('chat-messages');
  document.getElementById('empty-chat').style.display = state.messages.length > 0 ? 'none' : 'flex';
  document.querySelectorAll('.msg, .typing-indicator').forEach(el => el.remove());

  state.messages.forEach(msg => {
    const agent = msg.agentId ? AGENTS.find(a => a.id === msg.agentId) : AGENTS[0];
    const div = document.createElement('div');
    div.className = `msg ${msg.role}`;
    if (msg.role === 'bot') {
      const icon = agent ? agent.icon : 'sparkle';
      const color = agent ? agent.color : '#4F46E5';
      div.innerHTML = `<div class="msg-avatar" style="background:${color}"><i class="ph ph-${icon}"></i></div>
        <div class="msg-body"><div class="msg-bubble">${escapeHtml(msg.content)}${msg.isStreaming ? '<span class="cursor-blink"></span>' : ''}</div><span class="msg-time">${msg.time}</span></div>`;
    } else {
      div.innerHTML = `<div class="msg-avatar"><i class="ph ph-user"></i></div>
        <div class="msg-body"><div class="msg-bubble">${escapeHtml(msg.content)}</div><span class="msg-time">${msg.time}</span></div>`;
    }
    container.appendChild(div);
  });
  container.scrollTop = container.scrollHeight;
}

function showTyping() {
  const container = document.getElementById('chat-messages');
  document.querySelector('.typing-indicator')?.remove();
  const agent = AGENTS.find(a => a.id === state.activeAgentId);
  const div = document.createElement('div');
  div.className = 'typing-indicator';
  div.innerHTML = `<div class="msg-avatar" style="background:${agent.color}"><i class="ph ph-${agent.icon}"></i></div>
    <div class="typing-dots"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>`;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function hideTyping() { document.querySelector('.typing-indicator')?.remove(); }

async function streamResponse(text) {
  state.isStreaming = true;
  updateChatAgentInfo();
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const msgId = Date.now();
  const agent = AGENTS.find(a => a.id === state.activeAgentId);
  state.messages.push({ id: msgId, role: 'bot', content: '', time, agentId: state.activeAgentId, isStreaming: true });
  renderMessages();

  let currentText = '';
  const chars = text.split('');
  for (let i = 0; i < chars.length; i++) {
    await new Promise(r => setTimeout(r, 20));
    currentText += chars[i];
    const msg = state.messages.find(m => m.id === msgId);
    if (msg) msg.content = currentText;
    const bubbles = document.querySelectorAll('.msg.bot .msg-bubble');
    if (bubbles.length > 0) {
      bubbles[bubbles.length - 1].innerHTML = `${escapeHtml(currentText)}<span class="cursor-blink"></span>`;
      document.getElementById('chat-messages').scrollTop = document.getElementById('chat-messages').scrollHeight;
    }
  }
  const msg = state.messages.find(m => m.id === msgId);
  if (msg) { msg.isStreaming = false; msg.content = text; }
  state.isStreaming = false;
  updateChatAgentInfo();
  renderMessages();
}

/* ===== History ===== */
async function loadHistory(queryType = '') {
  try {
    const url = queryType ? `${API_BASE}/api/history?query_type=${encodeURIComponent(queryType)}` : `${API_BASE}/api/history`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      renderMemoryHistory(data.history);
    }
  } catch {}
}

function renderMemoryHistory(history) {
  const container = document.getElementById('memory-list');
  if (!history || history.length === 0) {
    container.innerHTML = '<div class="memory-empty"><i class="ph ph-inbox"></i><p>暂无咨询记录</p></div>';
    return;
  }
  container.innerHTML = history.map(item => `
    <button class="memory-item" onclick="loadHistoryChat(${item.id})">
      <div class="memory-item-icon"><i class="ph ph-file-text"></i></div>
      <div class="memory-item-body">
        <div class="memory-item-tag">${escapeHtml(item.query_type)}</div>
        <div class="memory-item-text">${escapeHtml(item.user_message)}</div>
        <div class="memory-item-time">${formatTime(item.created_at)}</div>
      </div>
    </button>
  `).join('');
}

async function loadHistoryChat(historyId) {
  try {
    const res = await fetch(`${API_BASE}/api/history/${historyId}`);
    if (res.ok) {
      const item = await res.json();
      state.messages = [];
      const agent = AGENTS.find(a => a.type === item.query_type) || AGENTS[0];
      if (agent) state.activeAgentId = agent.id;
      renderAgentTabs();
      addMessage({ id: Date.now(), role: 'user', content: item.user_message, time: formatTime(item.created_at, true) });
      if (item.bot_response) addMessage({ id: Date.now() + 1, role: 'bot', content: item.bot_response, time: formatTime(item.created_at, true), agentId: state.activeAgentId });
      switchView('chat');
    }
  } catch { showToast('加载历史记录失败', 'error'); }
}

/* ===== News ===== */
async function loadNews() {
  try {
    const res = await fetch(`${API_BASE}/api/news`);
    if (res.ok) {
      const data = await res.json();
      renderNews(data.news);
    }
  } catch {}
}

function renderNews(news) {
  const container = document.getElementById('home-news');
  if (!news || news.length === 0) {
    container.innerHTML = '<div class="news-empty">暂无资讯</div>';
    return;
  }
  container.innerHTML = news.map(item => `
    <button class="news-card" onclick="showNewsDetail(${item.id})">
      <div class="news-card-img">${item.image_url
        ? `<img src="${item.image_url}" alt="${escapeHtml(item.title)}">`
        : `<div class="img-placeholder"><i class="ph ph-image"></i></div>`}
      </div>
      <div class="news-card-body">
        <div class="news-card-title">${escapeHtml(item.title)}</div>
        <div class="news-card-summary">${escapeHtml(item.summary || item.content || '')}</div>
        <div class="news-card-time">${formatTime(item.created_at)}</div>
      </div>
    </button>
  `).join('');
}

/* ===== News Detail ===== */
async function showNewsDetail(id) {
  try {
    const res = await fetch(`${API_BASE}/api/news/${id}`);
    if (!res.ok) return;
    const item = await res.json();
    const container = document.getElementById('news-detail-content');
    container.innerHTML = `
      <div class="news-detail-image">${item.image_url
        ? `<img src="${item.image_url}" alt="${escapeHtml(item.title)}">`
        : `<div class="placeholder"><i class="ph ph-image"></i></div>`}
      </div>
      <h1 class="news-detail-title">${escapeHtml(item.title)}</h1>
      <div class="news-detail-meta">${formatTime(item.created_at)}</div>
      <div class="news-detail-body">${item.content || item.summary || '暂无内容'}</div>
    `;
    document.getElementById('news-detail-overlay').classList.add('active');
  } catch {}
}

function closeNewsDetail() {
  document.getElementById('news-detail-overlay').classList.remove('active');
}

/* ===== Admin Panel ===== */
function openAdmin() {
  document.getElementById('admin-overlay').classList.add('active');
  loadAdminNews();
  loadAdminAgents();
}

function closeAdmin() {
  document.getElementById('admin-overlay').classList.remove('active');
  resetNewsForm();
}

function switchAdminTab(tab) {
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.admin-tc').forEach(t => t.classList.remove('active'));
  document.querySelector(`.admin-tab[data-tab="${tab}"]`).classList.add('active');
  document.getElementById(`admin-${tab}`).classList.add('active');
}

async function loadAdminNews() {
  try {
    const res = await fetch(`${API_BASE}/api/news`);
    if (res.ok) {
      const data = await res.json();
      const container = document.getElementById('admin-news-list');
      if (!data.news || data.news.length === 0) {
        container.innerHTML = '<div class="news-empty">暂无资讯，在上方添加</div>';
        return;
      }
      container.innerHTML = data.news.map(item => `
        <div class="admin-list-item">
          <div class="admin-list-item-body">
            <div class="admin-list-item-title">${escapeHtml(item.title)}</div>
            <div class="admin-list-item-sub">${formatTime(item.created_at)}${item.image_url ? ' · 有配图' : ''}</div>
          </div>
          <div class="admin-list-item-actions">
            <button class="admin-btn admin-btn-secondary admin-btn-sm" onclick="editNews(${item.id})">编辑</button>
            <button class="admin-btn admin-btn-danger admin-btn-sm" onclick="deleteNews(${item.id})">删除</button>
          </div>
        </div>
      `).join('');
    }
  } catch {}
}

async function handleNewsImageUpload(input) {
  if (!input.files[0]) return;
  const formData = new FormData();
  formData.append('file', input.files[0]);
  try {
    const res = await fetch(`${API_BASE}/api/admin/upload`, {
      method: 'POST', headers: { 'Authorization': `Bearer ${state.token}` }, body: formData,
    });
    const data = await res.json();
    if (res.ok) {
      document.getElementById('news-image-preview').src = data.url;
      document.getElementById('news-image-preview').classList.remove('hidden');
      document.getElementById('news-upload-placeholder').classList.add('hidden');
      document.getElementById('news-image-preview').dataset.url = data.url;
    } else { showToast('上传失败', 'error'); }
  } catch { showToast('上传失败', 'error'); }
}

function resetNewsForm() {
  document.getElementById('news-title').value = '';
  document.getElementById('news-summary').value = '';
  document.getElementById('news-content').value = '';
  document.getElementById('news-image-preview').classList.add('hidden');
  document.getElementById('news-upload-placeholder').classList.remove('hidden');
  document.getElementById('news-image-input').value = '';
  document.getElementById('news-form-title').textContent = '添加资讯';
  newsState.editingId = null;
}

async function saveNews() {
  const title = document.getElementById('news-title').value.trim();
  const summary = document.getElementById('news-summary').value.trim();
  const content = document.getElementById('news-content').value.trim();
  const preview = document.getElementById('news-image-preview');
  const imageUrl = preview.classList.contains('hidden') ? '' : (preview.dataset.url || '');
  if (!title) return showToast('请输入标题', 'error');
  try {
    const method = newsState.editingId ? 'PUT' : 'POST';
    const url = newsState.editingId ? `${API_BASE}/api/news/${newsState.editingId}` : `${API_BASE}/api/news`;
    const res = await fetch(url, {
      method, headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
      body: JSON.stringify({ title, summary, content, image_url: imageUrl }),
    });
    if (res.ok) {
      showToast(newsState.editingId ? '资讯已更新' : '资讯已添加', 'success');
      resetNewsForm();
      loadAdminNews();
      loadNews();
    } else { showToast('保存失败', 'error'); }
  } catch { showToast('保存失败', 'error'); }
}

async function insertImageToContent(input) {
  const file = input.files[0];
  if (!file) return;
  const formData = new FormData();
  formData.append('file', file);
  try {
    const res = await fetch(`${API_BASE}/api/admin/upload`, {
      method: 'POST', headers: { 'Authorization': `Bearer ${state.token}` }, body: formData,
    });
    const data = await res.json();
    if (res.ok) {
      const ta = document.getElementById('news-content');
      const imgTag = `<figure><img src="${data.url}" alt="content-image" style="max-width:100%;border-radius:12px;margin:12px 0"></figure>\n`;
      const start = ta.selectionStart, end = ta.selectionEnd;
      ta.value = ta.value.substring(0, start) + imgTag + ta.value.substring(end);
      ta.selectionStart = ta.selectionEnd = start + imgTag.length;
      ta.focus();
    } else { showToast('上传失败', 'error'); }
  } catch { showToast('上传失败', 'error'); }
  input.value = '';
}

async function editNews(id) {
  try {
    const res = await fetch(`${API_BASE}/api/news/${id}`);
    if (res.ok) {
      const item = await res.json();
      document.getElementById('news-title').value = item.title;
      document.getElementById('news-summary').value = item.summary || '';
      document.getElementById('news-content').value = item.content || '';
      document.getElementById('news-form-title').textContent = '编辑资讯';
      newsState.editingId = id;
      if (item.image_url) {
        document.getElementById('news-image-preview').src = item.image_url;
        document.getElementById('news-image-preview').classList.remove('hidden');
        document.getElementById('news-upload-placeholder').classList.add('hidden');
        document.getElementById('news-image-preview').dataset.url = item.image_url;
      }
      document.querySelector('.admin-tab[data-tab="news"]').click();
    }
  } catch {}
}

async function deleteNews(id) {
  if (!confirm('确定删除这条资讯？')) return;
  try {
    const res = await fetch(`${API_BASE}/api/news/${id}`, {
      method: 'DELETE', headers: { 'Authorization': `Bearer ${state.token}` },
    });
    if (res.ok) { showToast('已删除', 'success'); loadAdminNews(); loadNews(); }
  } catch {}
}

async function loadAdminAgents() {
  try {
    const [agentsRes, keyRes] = await Promise.all([
      fetch(`${API_BASE}/api/admin/agents`, { headers: { 'Authorization': `Bearer ${state.token}` } }),
      fetch(`${API_BASE}/api/admin/settings/coze-api-key`, { headers: { 'Authorization': `Bearer ${state.token}` } }),
    ]);
    if (agentsRes.ok) {
      const data = await agentsRes.json();
      let currentKey = '';
      if (keyRes.ok) { const kd = await keyRes.json(); currentKey = kd.api_key || ''; }
      const masked = currentKey ? currentKey.slice(0, 8) + '****' + currentKey.slice(-4) : '未设置';
      const container = document.getElementById('admin-agents-list');
      container.innerHTML = `
        <div class="agent-config-card">
          <div class="agent-config-header">
            <div class="agent-config-avatar" style="background:#4F46E5"><i class="ph ph-key"></i></div>
            <div class="agent-config-name">系统配置</div>
          </div>
          <div class="admin-field">
            <label>Coze API Key <span style="font-weight:400;color:var(--slate-400)">（当前: ${masked}）</span></label>
            <div style="display:flex;gap:8px">
              <input type="password" id="coze-api-key-input" placeholder="粘贴新的 API Key" style="flex:1;padding:10px 12px;font-size:13px;font-family:inherit;border:1px solid var(--slate-200);border-radius:var(--radius-md);outline:none">
              <button class="admin-btn admin-btn-primary" onclick="updateCozeApiKey()">更新密钥</button>
            </div>
          </div>
        </div>
      ` + (data.agents || []).map(a => `
        <div class="agent-config-card">
          <div class="agent-config-header">
            <div class="agent-config-avatar" style="background:${a.color}"><i class="ph ph-${getAgentIcon(a.agent_id)}"></i></div>
            <div class="agent-config-name">${escapeHtml(a.name)}</div>
          </div>
          <div class="admin-field"><label>名称</label><input type="text" id="ag-name-${a.agent_id}" value="${escapeHtml(a.name)}"></div>
          <div class="admin-field"><label>描述</label><input type="text" id="ag-desc-${a.agent_id}" value="${escapeHtml(a.description || '')}"></div>
          <div class="admin-field"><label>快捷消息</label><input type="text" id="ag-prompt-${a.agent_id}" value="${escapeHtml(a.prompt || '')}"></div>
          <div class="admin-field"><label>颜色</label><input type="color" id="ag-color-${a.agent_id}" value="${a.color}"></div>
          <div class="admin-field"><label>机器人ID</label><input type="text" id="ag-bot-${a.agent_id}" value="${escapeHtml(a.bot_id || '')}"></div>
          <div class="admin-field">
            <label>头像图片</label>
            <div class="upload-area" onclick="document.getElementById('ag-avatar-input-${a.agent_id}').click()">
              ${a.avatar_url ? `<img src="${a.avatar_url}" class="upload-preview" id="ag-avatar-preview-${a.agent_id}">` : `<div class="upload-placeholder" id="ag-avatar-ph-${a.agent_id}"><i class="ph ph-upload"></i><span>点击上传头像</span></div>`}
            </div>
            <input type="file" id="ag-avatar-input-${a.agent_id}" accept="image/*" class="hidden" onchange="uploadAgentAvatar('${a.agent_id}', this)">
            <input type="hidden" id="ag-avatar-${a.agent_id}" value="${escapeHtml(a.avatar_url || '')}">
          </div>
          <button class="admin-btn admin-btn-primary" onclick="saveAgent('${a.agent_id}')">保存</button>
        </div>
      `).join('');
    }
  } catch {}
}

function getAgentIcon(agentId) {
  const a = AGENTS.find(x => x.id === agentId);
  return a ? a.icon : 'robot';
}

async function uploadAgentAvatar(agentId, input) {
  if (!input.files[0]) return;
  const formData = new FormData();
  formData.append('file', input.files[0]);
  try {
    const res = await fetch(`${API_BASE}/api/admin/upload`, {
      method: 'POST', headers: { 'Authorization': `Bearer ${state.token}` }, body: formData,
    });
    const data = await res.json();
    if (res.ok) {
      document.getElementById(`ag-avatar-${agentId}`).value = data.url;
      const preview = document.getElementById(`ag-avatar-preview-${agentId}`);
      if (preview) { preview.src = data.url; preview.classList.remove('hidden'); }
      document.getElementById(`ag-avatar-ph-${agentId}`)?.classList.add('hidden');
    } else { showToast('上传失败', 'error'); }
  } catch { showToast('上传失败', 'error'); }
}

async function saveAgent(agentId) {
  const name = document.getElementById(`ag-name-${agentId}`).value.trim();
  if (!name) return showToast('名称不能为空', 'error');
  try {
    const res = await fetch(`${API_BASE}/api/admin/agents/${agentId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
      body: JSON.stringify({
        name,
        description: document.getElementById(`ag-desc-${agentId}`).value,
        prompt: document.getElementById(`ag-prompt-${agentId}`).value,
        color: document.getElementById(`ag-color-${agentId}`).value,
        bot_id: document.getElementById(`ag-bot-${agentId}`).value,
        avatar_url: document.getElementById(`ag-avatar-${agentId}`).value,
      }),
    });
    if (res.ok) {
      showToast('已保存', 'success');
      const agent = AGENTS.find(a => a.id === agentId);
      if (agent) agent.name = name;
      renderAgentTabs();
      renderQuickFunctions();
    } else { showToast('保存失败', 'error'); }
  } catch { showToast('保存失败', 'error'); }
}

async function updateCozeApiKey() {
  const input = document.getElementById('coze-api-key-input');
  const key = input.value.trim();
  if (!key) return showToast('请粘贴 API Key', 'error');
  try {
    const res = await fetch(`${API_BASE}/api/admin/settings/coze-api-key`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
      body: JSON.stringify({ api_key: key }),
    });
    if (res.ok) {
      showToast('API Key 已更新', 'success');
      input.value = '';
      loadAdminAgents();
    } else { const d = await res.json(); showToast(d.error || '更新失败', 'error'); }
  } catch { showToast('更新失败', 'error'); }
}

/* ===== Utilities ===== */
function formatTime(dateStr, short) {
  const d = new Date(dateStr);
  if (short) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(text) {
  if (!text) return '';
  const d = document.createElement('div');
  d.textContent = text;
  return d.innerHTML;
}

function showToast(msg, type = 'info') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = type;
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('show')));
  clearTimeout(t._timeout);
  t._timeout = setTimeout(() => t.classList.remove('show'), 3000);
}

document.addEventListener('input', (e) => {
  if (e.target.id === 'message-input') {
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
  }
});
