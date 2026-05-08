// content.js — 注入悬浮播放控制条

(function () {
  'use strict';

  // 防止重复注入
  if (document.getElementById('lindio-float-bar')) return;

  // ── 状态 ──
  const state = {
    connected: false,
    playing: null,
    paused: true,
    dragging: false,
    dragOffsetX: 0,
    dragOffsetY: 0,
  };

  // ── 创建悬浮条 DOM ──
  const bar = document.createElement('div');
  bar.id = 'lindio-float-bar';
  bar.innerHTML = `
    <div class="lindio-drag-handle" id="lindio-drag-handle">⠿</div>
    <div class="lindio-art" id="lindio-art">♪</div>
    <div class="lindio-info">
      <div class="lindio-title" id="lindio-title">Lindio</div>
      <div class="lindio-artist" id="lindio-artist">未连接</div>
    </div>
    <div class="lindio-controls">
      <button class="lindio-btn" id="lindio-prev" title="重播">⏮</button>
      <button class="lindio-btn lindio-play" id="lindio-play" title="播放/暂停">▶</button>
      <button class="lindio-btn" id="lindio-next" title="下一首">⏭</button>
    </div>
    <button class="lindio-btn lindio-expand" id="lindio-expand" title="打开侧边栏">⬡</button>
    <div class="lindio-status" id="lindio-status"></div>
  `;
  document.body.appendChild(bar);

  // ── DOM 引用 ──
  const artEl     = document.getElementById('lindio-art');
  const titleEl   = document.getElementById('lindio-title');
  const artistEl  = document.getElementById('lindio-artist');
  const playBtn   = document.getElementById('lindio-play');
  const prevBtn   = document.getElementById('lindio-prev');
  const nextBtn   = document.getElementById('lindio-next');
  const expandBtn = document.getElementById('lindio-expand');
  const statusEl  = document.getElementById('lindio-status');
  const dragHandle = document.getElementById('lindio-drag-handle');

  // ── 恢复保存的位置 ──
  chrome.storage.local.get(['lindioBarPos'], (result) => {
    if (result.lindioBarPos) {
      const { right, bottom } = result.lindioBarPos;
      bar.style.right  = `${right}px`;
      bar.style.bottom = `${bottom}px`;
      bar.style.left   = 'auto';
      bar.style.top    = 'auto';
    }
  });

  // ── 拖动逻辑 ──
  dragHandle.addEventListener('mousedown', (e) => {
    state.dragging = true;
    const rect = bar.getBoundingClientRect();
    state.dragOffsetX = e.clientX - rect.left;
    state.dragOffsetY = e.clientY - rect.top;
    bar.style.transition = 'none';
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e) => {
    if (!state.dragging) return;
    const x = e.clientX - state.dragOffsetX;
    const y = e.clientY - state.dragOffsetY;
    const maxX = window.innerWidth  - bar.offsetWidth;
    const maxY = window.innerHeight - bar.offsetHeight;
    const clampedX = Math.max(0, Math.min(x, maxX));
    const clampedY = Math.max(0, Math.min(y, maxY));
    bar.style.left   = `${clampedX}px`;
    bar.style.top    = `${clampedY}px`;
    bar.style.right  = 'auto';
    bar.style.bottom = 'auto';
  });

  document.addEventListener('mouseup', () => {
    if (!state.dragging) return;
    state.dragging = false;
    bar.style.transition = '';
    // 保存位置（转换为 right/bottom 以适应窗口缩放）
    const rect = bar.getBoundingClientRect();
    const right  = window.innerWidth  - rect.right;
    const bottom = window.innerHeight - rect.bottom;
    chrome.storage.local.set({ lindioBarPos: { right: Math.max(0, right), bottom: Math.max(0, bottom) } });
  });

  // ── 连接 background.js ──
  let port = null;

  function connectPort() {
    try {
      port = chrome.runtime.connect({ name: 'content' });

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
        port = null;
        setConnected(false);
        // 插件重载后重连
        setTimeout(connectPort, 3000);
      });
    } catch (err) {
      // 插件上下文失效（页面刷新等），不重连
      console.debug('[lindio] content port error:', err);
    }
  }

  connectPort();

  // ── 处理服务器消息 ──
  function handleServerMessage(msg) {
    switch (msg.type) {
      case 'init':
        if (msg.payload.playing) updateNowPlaying(msg.payload.playing);
        break;
      case 'now-playing':
        updateNowPlaying(msg.payload);
        break;
      case 'dj-speak':
        showStatus(msg.payload.text, 4000);
        break;
      case 'command':
        if (msg.payload.type === 'pause')  setPlayingUI(false);
        if (msg.payload.type === 'resume') setPlayingUI(true);
        break;
    }
  }

  // ── UI 更新 ──
  function setConnected(connected) {
    state.connected = connected;
    bar.classList.toggle('lindio-disconnected', !connected);
    artistEl.textContent = connected
      ? (state.playing?.artist || '—')
      : '未连接';
  }

  function updateNowPlaying(track) {
    state.playing = track;
    titleEl.textContent  = track.title  || '未知歌曲';
    artistEl.textContent = track.artist || '未知艺术家';
    setPlayingUI(true);
  }

  function setPlayingUI(playing) {
    state.paused = !playing;
    playBtn.textContent = playing ? '⏸' : '▶';
    playBtn.classList.toggle('playing', playing);
    artEl.classList.toggle('spinning', playing);
  }

  let statusTimer = null;
  function showStatus(text, duration = 3000) {
    statusEl.textContent = text;
    statusEl.classList.add('visible');
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      statusEl.classList.remove('visible');
    }, duration);
  }

  // ── 按钮事件 ──
  function sendCmd(payload) {
    if (port) {
      port.postMessage({ type: 'send', payload });
    } else {
      chrome.runtime.sendMessage({ type: 'send', payload });
    }
  }

  playBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const cmd = state.paused ? 'resume' : 'pause';
    sendCmd({ type: 'command', payload: { type: cmd } });
    setPlayingUI(state.paused);
  });

  prevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sendCmd({ type: 'command', payload: { type: 'seek', position: 0 } });
  });

  nextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sendCmd({ type: 'command', payload: { type: 'skip' } });
  });

  expandBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    chrome.runtime.sendMessage({ type: 'open-sidepanel' });
  });

})();
