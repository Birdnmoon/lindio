// background.js — Service Worker
// WebSocket 实际运行在 offscreen.js，这里只做消息中转

const DEFAULT_SERVER = 'localhost:3456';
let wsConnected = false;
const ports = new Set();

// ── 广播给所有 panel ──
function broadcast(msg) {
  for (const port of ports) {
    try { port.postMessage(msg); } catch (_) { ports.delete(port); }
  }
}

// ── 确保 Offscreen Document 存在 ──
async function ensureOffscreen() {
  const existing = await chrome.offscreen.hasDocument().catch(() => false);
  if (!existing) {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['BLOBS'],
      justification: 'Maintain WebSocket connection to Lindio server',
    });
  }
}

// ── 发消息给 offscreen ──
async function toOffscreen(msg) {
  await ensureOffscreen();
  chrome.runtime.sendMessage({ ...msg, target: 'offscreen' });
}

// ── 接收来自 offscreen.js 的消息 ──
chrome.runtime.onMessage.addListener((msg, sender) => {
  // 只处理来自 offscreen 的消息（没有 tab）
  if (sender.tab) return;
  if (msg.target === 'offscreen') return; // 自己发出去的，忽略

  switch (msg.type) {
    case 'ws-status':
      wsConnected = msg.connected;
      broadcast({ type: 'ws-status', connected: wsConnected });
      break;

    case 'ws-message':
      broadcast({ type: 'ws-message', payload: msg.payload });
      break;
  }
});

// ── 处理来自 popup/sidepanel/content 的长连接 ──
chrome.runtime.onConnect.addListener((port) => {
  ports.add(port);
  // 立即告知当前连接状态
  port.postMessage({ type: 'ws-status', connected: wsConnected });

  port.onMessage.addListener((msg) => {
    switch (msg.type) {
      case 'send':
        toOffscreen({ type: 'send', payload: msg.payload });
        break;

      case 'set-server':
        chrome.storage.local.set({ serverAddr: msg.addr });
        toOffscreen({ type: 'set-server', addr: msg.addr });
        break;

      case 'open-sidepanel':
        chrome.sidePanel.open({ windowId: msg.windowId }).catch(() => {});
        break;

      case 'get-status':
        port.postMessage({ type: 'ws-status', connected: wsConnected });
        break;
    }
  });

  port.onDisconnect.addListener(() => ports.delete(port));
});

// ── 处理一次性消息（content script）──
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!sender.tab) return; // 只处理来自 content script 的

  switch (msg.type) {
    case 'send':
      toOffscreen({ type: 'send', payload: msg.payload });
      sendResponse({ ok: true });
      break;

    case 'get-status':
      sendResponse({ connected: wsConnected });
      break;

    case 'open-sidepanel':
      chrome.sidePanel.open({ windowId: sender.tab?.windowId }).catch(() => {});
      sendResponse({ ok: true });
      break;
  }
  return true;
});

// ── 初始化 ──
chrome.runtime.onInstalled.addListener(async () => {
  const result = await chrome.storage.local.get(['serverAddr']);
  if (!result.serverAddr) {
    chrome.storage.local.set({ serverAddr: DEFAULT_SERVER });
  }
  await ensureOffscreen();
});

// Service Worker 启动时也确保 offscreen 存在
ensureOffscreen();
