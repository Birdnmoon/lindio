// popup.js — Popup 对话框逻辑

const $ = (sel) => document.querySelector(sel);

const statusDot   = $('#statusDot');
const trackTitle  = $('#trackTitle');
const trackArtist = $('#trackArtist');
const albumArt    = $('#albumArt');
const progressFill = $('#progressFill');
const btnPlay     = $('#btnPlay');
const btnPrev     = $('#btnPrev');
const btnNext     = $('#btnNext');
const djBubble    = $('#djBubble');
const djText      = $('#djText');
const chatMessages = $('#chatMessages');
const chatForm    = $('#chatForm');
const chatInput   = $('#chatInput');
const sendBtn     = $('#sendBtn');
const btnSidePanel = $('#btnSidePanel');

// ── 状态 ──
const state = {
  connected: false,
  playing: null,
  paused: true,
  queue: [],
  queueIndex: 0,
};

// ── 连接 background.js ──
const port = chrome.runtime.connect({ name: 'popup' });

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
  statusDot.title = connected ? '已连接' : '未连接';
  sendBtn.disabled = !connected;
}

function updateNowPlaying(track) {
  state.playing = track;
  trackTitle.textContent = track.title || '未知歌曲';
  trackArtist.textContent = track.artist || '未知艺术家';
  setPlayingUI(true);
}

function updateQueue(queue) {
  state.queue = queue;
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

function appendChatMessage(role, text) {
  const div = document.createElement('div');
  div.className = `chat-msg ${role}`;
  div.textContent = text;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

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
  // 重播当前曲目（通知 background 发送 seek 0）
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

// ── 打开侧边栏 ──
btnSidePanel.addEventListener('click', () => {
  chrome.windows.getCurrent((win) => {
    port.postMessage({ type: 'open-sidepanel', windowId: win.id });
    window.close();
  });
});

// ── 初始化 ──
setConnected(false);
