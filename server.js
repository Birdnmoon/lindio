// server.js — HTTP + WebSocket 入口
import { createServer, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import bus, { Events } from './src/bus.js';
import { route } from './src/router.js';
import { run as runPipeline } from './src/pipeline.js';
import { start as startScheduler } from './src/scheduler.js';
import * as state from './src/state.js';
import * as music from './src/adapters/music.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.PORT || '3456', 10);

// MIME 类型映射
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3':  'audio/mpeg',
  '.png':  'image/png',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
};

// ── HTTP 服务器 ──
const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = url.pathname;

  try {
    // API 路由
    if (path.startsWith('/api/')) {
      return await handleApi(req, res, path, url);
    }

    // 音频流代理（绕过网易云防盗链）
    if (path.startsWith('/stream/')) {
      return await proxyAudioStream(req, res, path);
    }

    // TTS 音频文件
    if (path.startsWith('/tts/')) {
      return serveTts(res, path);
    }

    // 静态文件（PWA）
    return serveStatic(res, path);
  } catch (err) {
    console.error('[server] error:', err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
});

// ── API 处理 ──
async function handleApi(req, res, path, url) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  // GET /api/now — 当前播放状态
  if (path === '/api/now' && req.method === 'GET') {
    return json(res, { playing: currentTrack, queue: currentQueue });
  }

  // GET /api/taste — 用户品味
  if (path === '/api/taste' && req.method === 'GET') {
    const taste = readFileSafe(join(__dirname, 'user', 'taste.md'));
    return json(res, { taste });
  }

  // GET /api/plan/today — 今日计划
  if (path === '/api/plan/today' && req.method === 'GET') {
    return json(res, { plan: state.todayPlan() });
  }

  // GET /api/history — 播放/对话历史
  if (path === '/api/history' && req.method === 'GET') {
    const limit = parseInt(url.searchParams.get('limit') || '20', 10);
    const offset = parseInt(url.searchParams.get('offset') || '0', 10);
    const type = url.searchParams.get('type') || 'plays';
    if (type === 'messages') {
      return json(res, { history: state.messageHistory(limit, offset) });
    }
    return json(res, { history: state.playHistory(limit, offset) });
  }

  // POST /api/chat — 发送聊天消息
  if (path === '/api/chat' && req.method === 'POST') {
    const body = await readBody(req);
    const { message } = JSON.parse(body);
    if (!message) {
      res.writeHead(400);
      return json(res, { error: 'message is required' });
    }
    const result = await route(message);
    return json(res, result);
  }

  // POST /api/import/playlist — 导入网易云歌单
  if (path === '/api/import/playlist' && req.method === 'POST') {
    const body = await readBody(req);
    const { playlistId } = JSON.parse(body);
    if (!playlistId) {
      res.writeHead(400);
      return json(res, { error: 'playlistId is required' });
    }
    try {
      const result = await music.fetchPlaylist(playlistId);
      // 写入导入缓存 + 持久化到 user/playlists.json
      music.addToImportedLibrary(result.tracks);
      await persistImportedPlaylist(playlistId, result);
      return json(res, {
        success: true,
        name: result.name,
        trackCount: result.tracks.length,
        tracks: result.tracks.slice(0, 20), // 预览前 20 首
      });
    } catch (err) {
      res.writeHead(500);
      return json(res, { error: err.message });
    }
  }

  // GET /api/import/library — 查看已导入的歌曲库
  if (path === '/api/import/library' && req.method === 'GET') {
    const lib = music.getImportedLibrary();
    return json(res, { count: lib.length, tracks: lib });
  }

  // GET /api/search — 搜索歌曲
  if (path === '/api/search' && req.method === 'GET') {
    const q = url.searchParams.get('q') || '';
    if (!q) {
      res.writeHead(400);
      return json(res, { error: 'q is required' });
    }
    const results = await music.search(q, 10);
    return json(res, { results });
  }

  // ── 网易云登录（扫码）──

  // POST /api/login/qr/key — 获取二维码 key
  if (path === '/api/login/qr/key' && req.method === 'POST') {
    try {
      const result = await music.qrKey();
      return json(res, result);
    } catch (err) {
      res.writeHead(500);
      return json(res, { error: err.message });
    }
  }

  // POST /api/login/qr/create — 生成二维码图片
  if (path === '/api/login/qr/create' && req.method === 'POST') {
    const body = await readBody(req);
    const { key } = JSON.parse(body);
    if (!key) {
      res.writeHead(400);
      return json(res, { error: 'key is required' });
    }
    try {
      const result = await music.qrCreate(key);
      return json(res, result);
    } catch (err) {
      res.writeHead(500);
      return json(res, { error: err.message });
    }
  }

  // POST /api/login/qr/check — 检查扫码状态
  if (path === '/api/login/qr/check' && req.method === 'POST') {
    const body = await readBody(req);
    const { key } = JSON.parse(body);
    if (!key) {
      res.writeHead(400);
      return json(res, { error: 'key is required' });
    }
    try {
      const result = await music.qrCheck(key);
      // 如果登录成功，持久化 cookie
      if (result.code === 803 && result.cookie) {
        await persistCookie(result.cookie);
      }
      return json(res, result);
    } catch (err) {
      res.writeHead(500);
      return json(res, { error: err.message });
    }
  }

  // GET /api/login/status — 查看登录状态
  if (path === '/api/login/status' && req.method === 'GET') {
    return json(res, { loggedIn: music.isLoggedIn(), cookie: music.isLoggedIn() ? '(set)' : null });
  }

  res.writeHead(404);
  json(res, { error: 'not found' });
}

// ── TTS 文件服务 ──
function serveTts(res, path) {
  const filename = path.replace('/tts/', '');
  // 防止路径遍历
  if (filename.includes('..') || filename.includes('/')) {
    res.writeHead(400);
    return res.end('Bad request');
  }
  const filepath = join(__dirname, 'cache', 'tts', filename);
  if (existsSync(filepath)) {
    const data = readFileSync(filepath);
    res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
    return res.end(data);
  }
  res.writeHead(404);
  res.end('Not found');
}

// ── 静态文件服务 ──
function serveStatic(res, path) {
  if (path === '/') path = '/index.html';
  const filepath = join(__dirname, 'pwa', path);

  if (!existsSync(filepath) || !statSync(filepath).isFile()) {
    // SPA fallback
    const indexPath = join(__dirname, 'pwa', 'index.html');
    if (existsSync(indexPath)) {
      const data = readFileSync(indexPath);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(data);
    }
    res.writeHead(404);
    return res.end('Not found');
  }

  const ext = extname(filepath);
  const mime = MIME[ext] || 'application/octet-stream';
  const data = readFileSync(filepath);
  res.writeHead(200, { 'Content-Type': mime });
  res.end(data);
}

// ── WebSocket ──
const wss = new WebSocketServer({ server, path: '/ws' });
const clients = new Set();

// 当前状态
let currentTrack = null;
let currentQueue = [];

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log(`[ws] client connected (total: ${clients.size})`);

  // 发送当前状态
  wsSend(ws, 'init', { playing: currentTrack, queue: currentQueue });

  ws.on('message', async (data) => {
    try {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'chat' && msg.message) {
        const result = await route(msg.message);
        wsSend(ws, 'chat-response', result);
      } else if (msg.type === 'continue') {
        // 无限电台：队列播完后自动续播
        console.log('[ws] auto-continue requested');
        try {
          await runPipeline('', 'auto-continue');
        } catch (err) {
          console.error('[ws] auto-continue error:', err.message);
          wsSend(ws, 'error', { message: 'auto-continue failed: ' + err.message });
        }
      }
    } catch (err) {
      wsSend(ws, 'error', { message: err.message });
    }
  });

  ws.on('close', () => {
    clients.delete(ws);
    console.log(`[ws] client disconnected (total: ${clients.size})`);
  });
});

// 事件总线 → WebSocket 广播
bus.on(Events.DJ_SPEAK, (data) => {
  broadcast('dj-speak', data);
});

bus.on(Events.NOW_PLAYING, (data) => {
  currentTrack = data;
  broadcast('now-playing', data);
});

bus.on(Events.QUEUE_UPDATE, (data) => {
  currentQueue = data.queue || [];
  broadcast('queue-update', data);
});

bus.on(Events.COMMAND, (data) => {
  broadcast('command', data);
});

function broadcast(type, payload) {
  const msg = JSON.stringify({ type, payload, ts: Date.now() });
  for (const ws of clients) {
    if (ws.readyState === 1) { // WebSocket.OPEN
      ws.send(msg);
    }
  }
}

function wsSend(ws, type, payload) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify({ type, payload, ts: Date.now() }));
  }
}

// ── 工具函数 ──
function json(res, data) {
  if (!res.headersSent) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  }
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function readFileSafe(path) {
  try { return readFileSync(path, 'utf-8'); } catch { return ''; }
}

// ── 音频流代理（解决网易云防盗链/CORS 问题）──

// songId -> { url, expires } 缓存，避免重复获取流 URL
const streamUrlCache = new Map();

/**
 * 为歌曲 ID 生成本地代理 URL
 * pipeline 和前端使用这个 URL 而非网易云直链
 */
export function proxyUrl(songId) {
  return `/stream/${songId}`;
}

async function proxyAudioStream(req, res, path) {
  const songId = path.replace('/stream/', '').split('?')[0];
  if (!songId || songId.includes('..') || songId.includes('/')) {
    res.writeHead(400);
    return res.end('Bad request');
  }

  try {
    // 检查缓存的流 URL 是否还有效（5 分钟过期）
    let streamUrl;
    const cached = streamUrlCache.get(songId);
    if (cached && Date.now() - cached.time < 5 * 60 * 1000) {
      streamUrl = cached.url;
    } else {
      streamUrl = await music.getStreamUrl(songId);
      if (streamUrl) {
        streamUrlCache.set(songId, { url: streamUrl, time: Date.now() });
      }
    }

    if (!streamUrl) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'no stream url available' }));
    }

    // 用 Node.js 做反向代理，转发音频流
    const parsedUrl = new URL(streamUrl);
    const requester = parsedUrl.protocol === 'https:' ? httpsRequest : httpRequest;

    const proxyReq = requester(streamUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Referer': 'https://music.163.com/',
      },
    }, (proxyRes) => {
      // 转发响应头
      res.writeHead(proxyRes.statusCode, {
        'Content-Type': proxyRes.headers['content-type'] || 'audio/mpeg',
        'Content-Length': proxyRes.headers['content-length'] || '',
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=300',
        'Access-Control-Allow-Origin': '*',
      });
      proxyRes.pipe(res);
    });

    proxyReq.on('error', (err) => {
      console.error('[stream-proxy] error:', err.message);
      if (!res.headersSent) {
        res.writeHead(502);
        res.end('Stream proxy error');
      }
    });

    proxyReq.end();
  } catch (err) {
    console.error('[stream-proxy] error:', err.message);
    if (!res.headersSent) {
      res.writeHead(500);
      res.end('Internal error');
    }
  }
}

// 限制缓存大小
setInterval(() => {
  if (streamUrlCache.size > 200) {
    const entries = [...streamUrlCache.entries()];
    entries.sort((a, b) => a[1].time - b[1].time);
    for (let i = 0; i < 100; i++) {
      streamUrlCache.delete(entries[i][0]);
    }
  }
}, 60_000);

/**
 * 持久化网易云 cookie 到 user/.netease-cookie
 */
async function persistCookie(cookie) {
  const cookiePath = join(__dirname, 'user', '.netease-cookie');
  const { writeFileSync } = await import('node:fs');
  writeFileSync(cookiePath, cookie, 'utf-8');
  console.log('[server] netease cookie persisted');
}

/**
 * 启动时加载已保存的 cookie
 */
function loadPersistedCookie() {
  const cookiePath = join(__dirname, 'user', '.netease-cookie');
  try {
    const cookie = readFileSync(cookiePath, 'utf-8').trim();
    if (cookie) {
      music.setCookie(cookie);
      console.log('[server] loaded persisted netease cookie');
    }
  } catch {
    // no cookie file, skip
  }
}

/**
 * 将导入的歌单持久化到 user/playlists.json
 */
async function persistImportedPlaylist(playlistId, result) {
  const playlistsPath = join(__dirname, 'user', 'playlists.json');
  let data = {};
  try {
    data = JSON.parse(readFileSync(playlistsPath, 'utf-8'));
  } catch { /* ignore */ }

  if (!data.imported) data.imported = {};
  data.imported[playlistId] = {
    name: result.name,
    description: result.description,
    trackCount: result.tracks.length,
    importedAt: new Date().toISOString(),
    tracks: result.tracks.map(t => ({ title: t.title, artist: t.artist, album: t.album })),
  };

  const { writeFileSync } = await import('node:fs');
  writeFileSync(playlistsPath, JSON.stringify(data, null, 2), 'utf-8');
  console.log(`[server] persisted playlist ${playlistId} (${result.tracks.length} tracks)`);
}

// ── 启动 ──
server.listen(PORT, () => {
  console.log(`\n  🎵 Lindio DJ is live at http://localhost:${PORT}\n`);

  // 从 user/playlists.json 恢复已导入的歌曲库
  music.loadPersistedLibrary();

  // 加载已保存的网易云登录 cookie
  loadPersistedCookie();

  startScheduler();
  bus.emit(Events.INIT, { timestamp: Date.now() });
});

// 优雅退出
process.on('SIGINT', () => {
  console.log('\n[server] shutting down...');
  state.close();
  server.close();
  process.exit(0);
});
