// sidepanel.js — 侧边栏完整 UI 逻辑

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ── DOM 引用 ──
const statusDot    = $('#statusDot');
const statusText   = $('#statusText');
const trackTitle   = $('#trackTitle');
const trackArtist  = $('#trackArtist');
const albumArt     = $('#albumArt');
const progressFill = $('#progressFill');
const btnPlay      = $('#btnPlay');
const btnPrev      = $('#btnPrev');
const btnNext      = $('#btnNext');
const djBubble     = $('#djBubble');
const djText       = $('#djText');
const chatMessages = $('#chatMessages');
const chatForm     = $('#chatForm');
const chatInput    = $('#chatInput');
const sendBtn      = $('#sendBtn');
const queueList    = $('#queueList');
const queueCount   = $('#queueCount');
const serverAddrInput = $('#serverAddr');
const btnConnect   = $('#btnConnect');
const autoRadioToggle = $('#autoRadio');

// ── 状态 ──
const state = {
  connected: false,
  playing: null,
  paused: true,
  queue: [],
  queueIndex: 0,
  autoRadio: true,
};

// ── 连接 background.js ──
const port = chrome.runtime.connect({ name: 'sidepanel' });

port.onMessage.addListener((msg) => {
  switch (msg.type) {
    case 'ws-status':
      setConnected(msg.connected);
      break;

    case 'ws-message':
      handleServerMessage(msg.payload);
      break;
  }
});

port.onDisconnect.addListener(() => {
  setConnected(false);
});

// ── 处理服务器消息 ──
function handleServerMessage(msg) {
  switch (msg.type) {
    case 'init':
      if (msg.payload.playing) updateNowPlaying(msg.payload.playing);
      if (msg.payload.queue)   updateQueue(msg.payload.queue);
      break;

    case 'dj-speak':
      showDJBubble(msg.payload.text);
      appendChatMessage('dj', msg.payload.text);
      break;

    case 'now-playing':
      updateNowPlaying(msg.payload);
      break;

    case 'queue-update':
      updateQueue(msg.payload.queue || []);
      break;

    case 'command':
      handleRemoteCommand(msg.payload);
      break;

    case 'chat-response':
      if (msg.payload.message && !msg.payload.say) {
        appendChatMessage('dj', msg.payload.message);
      }
      sendBtn.disabled = false;
      sendBtn.textContent = '发送';
      break;

    case 'error':
      appendChatMessage('system', `错误: ${msg.payload.message}`);
      break;
  }
}

// ── UI 更新 ──
function setConnected(connected) {
  state.connected = connected;
  statusDot.classList.toggle('connected', connected);
  statusDot.classList.remove('reconnecting');
  statusText.textContent = connected ? '已连接' : '未连接';
  sendBtn.disabled = !connected;
  if (!connected) {
    statusDot.classList.add('reconnecting');
    statusText.textContent = '重连中...';
  }
}

function updateNowPlaying(track) {
  state.playing = track;
  trackTitle.textContent = track.title || '未知歌曲';
  trackArtist.textContent = track.artist || '未知艺术家';
  setPlayingUI(true);
}

function setPlayingUI(playing) {
  state.paused = !playing;
  btnPlay.textContent = playing ? '⏸' : '▶';
  btnPlay.classList.toggle('playing', playing);
  albumArt.classList.toggle('spinning', playing);
}

function showDJBubble(text) {
  if (!text) return;
  djText.textContent = text;
  djBubble.style.display = 'flex';
}

function updateQueue(queue) {
  if (!state.paused && state.queue.length > 0) {
    state.queue = state.queue.concat(queue);
  } else {
    state.queue = queue;
    state.queueIndex = 0;
  }
  renderQueueList();
}

function renderQueueList() {
  queueCount.textContent = `${state.queue.length} 首`;
  if (state.queue.length === 0) {
    queueList.innerHTML = '<li class="queue-empty">队列为空</li>';
    return;
  }
  queueList.innerHTML = state.queue.map((track, i) => `
    <li class="${i === state.queueIndex ? 'queue-active' : ''}">
      <span class="queue-num">${i + 1}</span>
      <div class="queue-info">
        <div class="queue-song">${escapeHtml(track.title)}</div>
        <div class="queue-artist">${escapeHtml(track.artist)}</div>
      </div>
    </li>
  `).join('');
}

function appendChatMessage(role, text, extra = null) {
  const div = document.createElement('div');
  div.className = `chat-msg ${role}`;
  div.textContent = text;

  if (extra && extra.tracks && extra.tracks.length > 0) {
    const trackDiv = document.createElement('div');
    trackDiv.className = 'msg-track';
    trackDiv.textContent = extra.tracks.map(t => `♪ ${t.title} — ${t.artist}`).join('\n');
    div.appendChild(trackDiv);
  }

  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function handleRemoteCommand(cmd) {
  switch (cmd.type) {
    case 'pause':
      setPlayingUI(false);
      state.autoRadio = false;
      break;
    case 'resume':
      setPlayingUI(true);
      state.autoRadio = true;
      break;
    case 'skip':
      if (state.queueIndex < state.queue.length - 1) {
        state.queueIndex++;
        updateNowPlaying(state.queue[state.queueIndex]);
        renderQueueList();
      }
      break;
  }
}

// ── 导航 Tab ──
$$('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view;
    $$('.nav-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    $$('.view').forEach(v => v.classList.remove('active'));
    $(`#view-${view}`).classList.add('active');
  });
});

// ── 播放控制 ──
btnPlay.addEventListener('click', () => {
  const cmd = state.paused ? 'resume' : 'pause';
  port.postMessage({ type: 'send', payload: { type: 'command', payload: { type: cmd } } });
  setPlayingUI(state.paused);
});

btnNext.addEventListener('click', () => {
  port.postMessage({ type: 'send', payload: { type: 'command', payload: { type: 'skip' } } });
});

btnPrev.addEventListener('click', () => {
  port.postMessage({ type: 'send', payload: { type: 'command', payload: { type: 'seek', position: 0 } } });
});

// ── 聊天发送 ──
chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const message = chatInput.value.trim();
  if (!message || !state.connected) return;

  appendChatMessage('user', message);
  chatInput.value = '';
  sendBtn.disabled = true;
  sendBtn.textContent = '...';

  port.postMessage({ type: 'send', payload: { type: 'chat', message } });
});

// ── 设置 ──
btnConnect.addEventListener('click', () => {
  const addr = serverAddrInput.value.trim() || 'localhost:3456';
  port.postMessage({ type: 'set-server', addr });
  appendChatMessage('system', `正在连接到 ${addr}...`);
});

autoRadioToggle.addEventListener('change', () => {
  state.autoRadio = autoRadioToggle.checked;
});

// ── 读取存储的服务器地址 ──
chrome.storage.local.get(['serverAddr'], (result) => {
  if (result.serverAddr) {
    serverAddrInput.value = result.serverAddr;
  }
});

// ── 工具 ──
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

// ── 初始化 ──
setConnected(false);
