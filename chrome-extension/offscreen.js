// offscreen.js — 在 Offscreen Document 里持有 WebSocket
// Service Worker 会被 Chrome 休眠，WebSocket 必须放这里

let ws = null;
let serverAddr = 'localhost:3456';
let reconnectDelay = 3000;
const MIN_DELAY = 3000;
const MAX_DELAY = 30000;
let reconnectTimer = null;

function connect() {
  if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return;

  const url = `ws://${serverAddr}/ws`;
  console.log('[offscreen] connecting to', url);

  try {
    ws = new WebSocket(url);
  } catch (e) {
    console.error('[offscreen] ws create error:', e);
    scheduleReconnect();
    return;
  }

  ws.onopen = () => {
    reconnectDelay = MIN_DELAY;
    console.log('[offscreen] ws connected');
    chrome.runtime.sendMessage({ type: 'ws-status', connected: true });
  };

  ws.onclose = () => {
    console.log('[offscreen] ws closed');
    chrome.runtime.sendMessage({ type: 'ws-status', connected: false });
    scheduleReconnect();
  };

  ws.onerror = (e) => {
    console.error('[offscreen] ws error:', e);
  };

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      chrome.runtime.sendMessage({ type: 'ws-message', payload: msg });
    } catch (e) {
      console.error('[offscreen] parse error:', e);
    }
  };
}

function scheduleReconnect() {
  clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(() => {
    connect();
    reconnectDelay = Math.min(reconnectDelay * 2, MAX_DELAY);
  }, reconnectDelay);
}

// 接收来自 background.js 的指令
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.target !== 'offscreen') return;

  switch (msg.type) {
    case 'send':
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg.payload));
      }
      break;

    case 'set-server':
      serverAddr = msg.addr || 'localhost:3456';
      if (ws) ws.close();
      connect();
      break;

    case 'connect':
      connect();
      break;
  }
});

// 启动连接
connect();
