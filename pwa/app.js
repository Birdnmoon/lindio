// pwa/app.js — 主控脚本 + WebSocket 连接 + 真实音频播放
import './components/player.js';
import './components/chat.js';
import './components/profile.js';
import './components/settings.js';

// ── 音频引擎 ──
const audio = new Audio();
audio.crossOrigin = 'anonymous';
const ttsAudio = new Audio(); // DJ 播报专用

// ── 状态 ──
const state = {
  connected: false,
  playing: null,
  queue: [],
  queueIndex: 0,
  paused: true,
  ws: null,
  autoRadio: true, // 无限电台模式：队列播完自动续播
};

// ── DOM 引用 ──
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const statusDot    = $('#statusDot');
const trackTitle   = $('#trackTitle');
const trackArtist  = $('#trackArtist');
const albumArt     = $('#albumArt');
const progressFill = $('#progressFill');
const btnPlay      = $('#btnPlay');
const btnPrev      = $('#btnPrev');
const btnNext      = $('#btnNext');
const djBubble     = $('#djBubble');
const queueList    = $('#queueList');
const chatMessages = $('#chatMessages');
const chatForm     = $('#chatForm');
const chatInput    = $('#chatInput');
const sendBtn      = $('#sendBtn');

// ── 视图切换 ──
$$('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view;
    $$('.nav-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    $$('.view').forEach(v => v.classList.remove('active'));
    $(`#view-${view}`).classList.add('active');
  });
});

// ── WebSocket 重连状态 ──
const reconnect = {
  delay: 3000,      // 当前重连延迟（ms）
  minDelay: 3000,   // 最小延迟
  maxDelay: 30000,  // 最大延迟
  timer: null,
};

function setReconnectingUI(isReconnecting) {
  if (isReconnecting) {
    sendBtn.disabled = true;
    sendBtn.textContent = '...';
    statusDot.classList.remove('connected');
    statusDot.title = '重连中...';
  } else {
    sendBtn.disabled = false;
    sendBtn.textContent = '发送';
    statusDot.title = '已连接';
  }
}

// ── WebSocket 连接 ──
function connectWS() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${location.host}/ws`);
  state.ws = ws;

  ws.addEventListener('open', () => {
    state.connected = true;
    reconnect.delay = reconnect.minDelay; // 重置退避延迟
    setReconnectingUI(false);
    statusDot.classList.add('connected');
    console.log('[ws] connected');
  });

  ws.addEventListener('close', () => {
    state.connected = false;
    setReconnectingUI(true);
    console.log(`[ws] disconnected, reconnecting in ${reconnect.delay / 1000}s...`);
    clearTimeout(reconnect.timer);
    reconnect.timer = setTimeout(() => {
      connectWS();
      // 指数退避：3s → 6s → 12s，最长 30s
      reconnect.delay = Math.min(reconnect.delay * 2, reconnect.maxDelay);
    }, reconnect.delay);
  });

  ws.addEventListener('error', (err) => {
    console.error('[ws] error:', err);
  });

  ws.addEventListener('message', (event) => {
    try {
      const msg = JSON.parse(event.data);
      handleWSMessage(msg);
    } catch (err) {
      console.error('[ws] parse error:', err);
    }
  });
}

function handleWSMessage(msg) {
  switch (msg.type) {
    case 'init':
      if (msg.payload.playing) updateNowPlaying(msg.payload.playing);
      if (msg.payload.queue) updateQueue(msg.payload.queue);
      break;

    case 'dj-speak':
      updateDJSpeak(msg.payload);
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
      handleChatResponse(msg.payload);
      break;

    case 'error':
      appendChatMessage('system', `错误: ${msg.payload.message}`);
      break;
  }
}

// ── 真实音频播放 ──

function playTrack(track) {
  if (!track || !track.url) {
    console.warn('[audio] no url for track:', track?.title);
    return;
  }
  console.log('[audio] playing:', track.title, '—', track.artist, track.url);
  audio.src = track.url;
  audio.play().catch(err => {
    console.warn('[audio] autoplay blocked:', err.message);
    // 浏览器可能阻止自动播放，用户需要点击一次
  });
}

function playDJSpeech(audioUrl) {
  if (!audioUrl) return;
  console.log('[tts] playing DJ speech:', audioUrl);
  ttsAudio.src = audioUrl;
  // 先暂停音乐，播完 DJ 播报再恢复
  const wasMusicPlaying = !audio.paused;
  if (wasMusicPlaying) {
    audio.volume = 0.2; // 降低音乐音量
  }
  ttsAudio.play().catch(err => {
    console.warn('[tts] autoplay blocked:', err.message);
  });
  ttsAudio.onended = () => {
    if (wasMusicPlaying) {
      audio.volume = 1.0; // 恢复音量
    }
  };
}

// 歌曲播放结束 → 自动下一首
audio.addEventListener('ended', () => {
  console.log('[audio] track ended');
  if (state.queueIndex < state.queue.length - 1) {
    state.queueIndex++;
    const next = state.queue[state.queueIndex];
    updateNowPlayingUI(next);
    playTrack(next);
  } else {
    // 队列播完 → 无限电台：自动请求续播
    if (state.autoRadio && state.ws && state.ws.readyState === WebSocket.OPEN) {
      console.log('[radio] queue ended, requesting continue...');
      state.ws.send(JSON.stringify({ type: 'continue' }));
    } else {
      setPlayingUI(false);
    }
  }
});

audio.addEventListener('error', (e) => {
  console.error('[audio] error:', e);
  // 尝试下一首
  if (state.queueIndex < state.queue.length - 1) {
    state.queueIndex++;
    const next = state.queue[state.queueIndex];
    updateNowPlayingUI(next);
    playTrack(next);
  }
});

// 真实进度条
audio.addEventListener('timeupdate', () => {
  if (audio.duration && audio.duration > 0) {
    const pct = (audio.currentTime / audio.duration) * 100;
    progressFill.style.width = `${pct}%`;
  }
});

// ── UI 更新 ──

function updateNowPlaying(track) {
  state.playing = track;
  updateNowPlayingUI(track);
  playTrack(track);
}

function updateNowPlayingUI(track) {
  trackTitle.textContent = track.title || '未知歌曲';
  trackArtist.textContent = track.artist || '未知艺术家';
  setPlayingUI(true);
}

function setPlayingUI(playing) {
  state.paused = !playing;
  btnPlay.textContent = playing ? '⏸' : '▶';
  if (playing) {
    btnPlay.classList.add('playing');
    albumArt.classList.add('spinning');
  } else {
    btnPlay.classList.remove('playing');
    albumArt.classList.remove('spinning');
  }
}

function updateDJSpeak(data) {
  const djText = djBubble.querySelector('.dj-text');
  djText.textContent = data.text || '';

  // 播放 DJ 语音
  if (data.audioUrl) {
    playDJSpeech(data.audioUrl);
  }

  // 同时在聊天视图显示
  appendChatMessage('dj', data.text);
}

function updateQueue(queue) {
  if (queue.length === 0) {
    state.queue = [];
    state.queueIndex = 0;
    queueList.innerHTML = '<li class="queue-empty">队列为空</li>';
    return;
  }

  if (!state.paused && state.queue.length > 0) {
    // 正在播放中 → 追加新歌到队列末尾
    const prevLen = state.queue.length;
    state.queue = state.queue.concat(queue);
    console.log(`[radio] appended ${queue.length} tracks (total: ${state.queue.length})`);
  } else {
    // 当前已停止 → 替换队列并准备从头播放
    state.queue = queue;
    state.queueIndex = 0;

    // 如果 autoRadio 开启，自动播放新队列第一首
    if (state.autoRadio) {
      console.log('[radio] auto-playing new queue');
      const first = state.queue[0];
      updateNowPlayingUI(first);
      playTrack(first);
    }
  }

  renderQueueList();
}

function renderQueueList() {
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

function handleRemoteCommand(cmd) {
  switch (cmd.type) {
    case 'pause':
      audio.pause();
      setPlayingUI(false);
      state.autoRadio = false; // 远程暂停也停止自动续播
      break;
    case 'resume':
      audio.play().catch(() => {});
      setPlayingUI(true);
      state.autoRadio = true; // 远程恢复也恢复自动续播
      break;
    case 'skip':
      skipToNext();
      break;
  }
}

function skipToNext() {
  if (state.queueIndex < state.queue.length - 1) {
    state.queueIndex++;
    const next = state.queue[state.queueIndex];
    updateNowPlayingUI(next);
    playTrack(next);
    renderQueueList();
  }
}

// ── 聊天 ──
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

function handleChatResponse(result) {
  // DJ 播报内容（say/audioUrl）由服务端广播的 dj-speak 消息统一处理，
  // 避免 chat-response（单播）与 dj-speak（广播）双重渲染/播放。
  // 此处只处理纯指令类回复（无 say 字段）和解锁发送按钮。
  if (result.message && !result.say) {
    appendChatMessage('dj', result.message);
  }
  sendBtn.disabled = false;
  sendBtn.textContent = '发送';
}

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;

  appendChatMessage('user', message);
  chatInput.value = '';
  sendBtn.disabled = true;
  sendBtn.textContent = '...';

  // 优先用 WebSocket
  if (state.ws && state.ws.readyState === WebSocket.OPEN) {
    state.ws.send(JSON.stringify({ type: 'chat', message }));
  } else {
    // 降级到 HTTP
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const result = await res.json();
      handleChatResponse(result);
    } catch (err) {
      const msg = err.message.includes('Failed to fetch')
        ? '服务未连接，正在重试...'
        : `发送失败: ${err.message}`;
      appendChatMessage('system', msg);
      sendBtn.disabled = false;
      sendBtn.textContent = '发送';
    }
  }
});

// ── 播放控制按钮 ──
btnPlay.addEventListener('click', () => {
  if (state.paused) {
    audio.play().catch(() => {});
    setPlayingUI(true);
    state.autoRadio = true; // 恢复自动续播
  } else {
    audio.pause();
    setPlayingUI(false);
    state.autoRadio = false; // 用户主动暂停，停止自动续播
  }
});

btnNext.addEventListener('click', () => skipToNext());
btnPrev.addEventListener('click', () => {
  // 重新播放当前曲目
  audio.currentTime = 0;
  audio.play().catch(() => {});
});

// ── 工具 ──
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

// ── 启动 ──
connectWS();

// 注册 Service Worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(err => {
    console.warn('[sw] registration failed:', err);
  });
}
