// src/adapters/music.js — 音乐搜索与流媒体 adapter
// mock 模式返回模拟数据，netease 模式对接 NeteaseCloudMusicApi

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import NeteaseApi from 'NeteaseCloudMusicApi';

const __dirname = dirname(fileURLToPath(import.meta.url));

const {
  cloudsearch,
  song_url_v1,
  song_detail,
  playlist_track_all,
  playlist_detail,
  login_qr_key,
  login_qr_create,
  login_qr_check,
} = NeteaseApi;

// ── 登录 cookie 状态 ──
let neteaseCookie = '';

/**
 * 设置网易云 cookie（登录后调用）
 */
export function setCookie(cookie) {
  neteaseCookie = cookie;
  console.log('[music] netease cookie set (' + cookie.length + ' chars)');
}

/**
 * 是否已登录
 */
export function isLoggedIn() {
  return neteaseCookie.length > 0;
}

/**
 * 扫码登录 Step 1: 获取 key
 */
export async function qrKey() {
  const res = await login_qr_key({});
  return { unikey: res.body.data.unikey };
}

/**
 * 扫码登录 Step 2: 生成二维码
 */
export async function qrCreate(key) {
  const res = await login_qr_create({ key, qrimg: true });
  return { qrimg: res.body.data.qrimg, qrurl: res.body.data.qrurl };
}

/**
 * 扫码登录 Step 3: 检查扫码状态
 * 返回 code: 801=等待扫码 802=已扫码待确认 803=登录成功
 */
export async function qrCheck(key) {
  const res = await login_qr_check({ key });
  const code = res.body.code;
  const result = { code, message: res.body.message || '' };
  if (code === 803) {
    // 登录成功，提取 cookie
    const cookie = res.body.cookie || '';
    if (cookie) {
      setCookie(cookie);
      result.cookie = cookie;
    }
  }
  return result;
}

// ── Mock 数据 ──
const MOCK_LIBRARY = [
  { id: '1', title: 'Here Comes the Sun', artist: 'The Beatles', duration: 185, url: null },
  { id: '2', title: 'Feather', artist: 'Nujabes', duration: 248, url: null },
  { id: '3', title: 'Blue in Green', artist: 'Miles Davis', duration: 327, url: null },
  { id: '4', title: 'Redbone', artist: 'Childish Gambino', duration: 326, url: null },
  { id: '5', title: '晴天', artist: '周杰伦', duration: 269, url: null },
  { id: '6', title: 'Intro', artist: 'The xx', duration: 128, url: null },
  { id: '7', title: 'Skinny Love', artist: 'Bon Iver', duration: 225, url: null },
  { id: '8', title: '旅行的意义', artist: '陈绮贞', duration: 256, url: null },
  { id: '9', title: 'Merry Christmas Mr. Lawrence', artist: 'Ryuichi Sakamoto', duration: 285, url: null },
  { id: '10', title: 'Maria Maria', artist: 'Khruangbin', duration: 194, url: null },
  { id: '11', title: 'Sunrise', artist: 'Norah Jones', duration: 218, url: null },
  { id: '12', title: 'First Day of My Life', artist: 'Bright Eyes', duration: 196, url: null },
  { id: '13', title: 'Gymnopédie No.1', artist: 'Erik Satie', duration: 192, url: null },
  { id: '14', title: 'Clair de Lune', artist: 'Debussy', duration: 302, url: null },
  { id: '15', title: 'Lost in Japan', artist: 'Shawn Mendes', duration: 207, url: null },
];

// ── 导入的歌单缓存（运行时填充）──
const importedTracks = [];

function getMode() {
  return process.env.MUSIC_API || 'mock';
}

// ══════════════════════════════════════
//  公开 API
// ══════════════════════════════════════

/**
 * 搜索歌曲
 * @param {string} query - 搜索关键词（歌名 + 艺术家）
 * @param {number} [limit=5] - 返回数量
 * @returns {Promise<Array<{id, title, artist, album, duration}>>}
 */
export async function search(query, limit = 5) {
  const mode = getMode();
  if (mode === 'netease') return neteaseSearch(query, limit);
  return mockSearch(query);
}

/**
 * 获取歌曲流媒体 URL
 * @param {string} id - 歌曲 ID
 * @returns {Promise<string|null>}
 */
export async function getStreamUrl(id) {
  const mode = getMode();
  if (mode === 'netease') return neteaseStreamUrl(id);
  return mockStreamUrl(id);
}

/**
 * 获取歌曲详情
 * @param {string|string[]} ids - 歌曲 ID 或 ID 数组
 * @returns {Promise<Array<{id, title, artist, album, duration}>>}
 */
export async function getDetail(ids) {
  const mode = getMode();
  if (mode === 'netease') return neteaseDetail(ids);
  return mockDetail(ids);
}

/**
 * 拉取网易云歌单的所有歌曲
 * @param {string|number} playlistId - 歌单 ID
 * @returns {Promise<{name, description, trackCount, tracks: Array<{id, title, artist, album, duration}>}>}
 */
export async function fetchPlaylist(playlistId) {
  const mode = getMode();
  if (mode !== 'netease') {
    throw new Error('fetchPlaylist 仅在 netease 模式下可用，请设置 MUSIC_API=netease');
  }
  return neteaseFetchPlaylist(playlistId);
}

/**
 * 将歌曲添加到导入缓存（供 mock 模式使用）
 * @param {Array<{id, title, artist, album, duration}>} tracks
 */
export function addToImportedLibrary(tracks) {
  for (const t of tracks) {
    // 去重
    if (!importedTracks.find(x => x.title === t.title && x.artist === t.artist)) {
      importedTracks.push(t);
    }
  }
  console.log(`[music] imported library now has ${importedTracks.length} tracks`);
}

/**
 * 获取导入的歌曲库
 */
export function getImportedLibrary() {
  return [...importedTracks];
}

/**
 * 从 user/playlists.json 加载已持久化的歌单到运行时缓存
 * 应在服务器启动时调用一次
 */
export function loadPersistedLibrary() {
  const playlistsPath = join(__dirname, '..', '..', 'user', 'playlists.json');
  try {
    const raw = readFileSync(playlistsPath, 'utf-8');
    const data = JSON.parse(raw);
    const imported = data.imported || {};
    const playlists = Object.keys(imported);
    if (playlists.length === 0) {
      console.log('[music] no persisted playlists to load');
      return;
    }
    let count = 0;
    for (const id of playlists) {
      const pl = imported[id];
      const tracks = (pl.tracks || []).map((t, i) => ({
        id: `imported-${id}-${i}`,
        title: t.title,
        artist: t.artist,
        album: t.album || '',
        duration: t.duration || 0,
      }));
      // addToImportedLibrary 内部会去重
      addToImportedLibrary(tracks);
      count += tracks.length;
    }
    console.log(`[music] loaded ${playlists.length} persisted playlists (${importedTracks.length} unique tracks)`);
  } catch (err) {
    if (err.code === 'ENOENT') {
      console.log('[music] no playlists.json found, skipping');
    } else {
      console.error('[music] failed to load persisted library:', err.message);
    }
  }
}

// ══════════════════════════════════════
//  Netease 实现
// ══════════════════════════════════════

async function neteaseSearch(query, limit) {
  try {
    const res = await cloudsearch({ keywords: query, limit, type: 1, cookie: neteaseCookie });
    const songs = res.body?.result?.songs || [];
    return songs.map(normalizeSong);
  } catch (err) {
    console.error('[music:netease] search failed:', err.message);
    // 降级到 mock
    return mockSearch(query);
  }
}

async function neteaseStreamUrl(id) {
  try {
    const res = await song_url_v1({ id, level: 'standard', cookie: neteaseCookie });
    const data = res.body?.data;
    if (Array.isArray(data) && data.length > 0 && data[0].url) {
      return data[0].url;
    }
    return null;
  } catch (err) {
    console.error('[music:netease] getStreamUrl failed:', err.message);
    return null;
  }
}

async function neteaseDetail(ids) {
  try {
    const idStr = Array.isArray(ids) ? ids.join(',') : String(ids);
    const res = await song_detail({ ids: idStr, cookie: neteaseCookie });
    const songs = res.body?.songs || [];
    return songs.map(normalizeSong);
  } catch (err) {
    console.error('[music:netease] getDetail failed:', err.message);
    return [];
  }
}

async function neteaseFetchPlaylist(playlistId) {
  try {
    // 获取歌单元信息
    const detailRes = await playlist_detail({ id: playlistId, cookie: neteaseCookie });
    const pl = detailRes.body?.playlist;
    if (!pl) throw new Error('歌单不存在或无法访问');

    const meta = {
      name: pl.name,
      description: pl.description || '',
      trackCount: pl.trackCount || 0,
      coverUrl: pl.coverImgUrl || '',
      creator: pl.creator?.nickname || '',
    };

    // 获取所有歌曲
    const tracksRes = await playlist_track_all({ id: playlistId, cookie: neteaseCookie });
    const songs = tracksRes.body?.songs || [];
    const tracks = songs.map(normalizeSong);

    return { ...meta, tracks };
  } catch (err) {
    console.error('[music:netease] fetchPlaylist failed:', err.message);
    throw err;
  }
}

/**
 * 将网易云 API 返回的歌曲对象标准化
 */
function normalizeSong(song) {
  return {
    id: String(song.id),
    title: song.name || '未知歌曲',
    artist: (song.ar || song.artists || []).map(a => a.name).join(' / ') || '未知艺术家',
    album: song.al?.name || song.album?.name || '',
    duration: Math.round((song.dt || song.duration || 0) / 1000),
  };
}

// ══════════════════════════════════════
//  Mock 实现
// ══════════════════════════════════════

function mockSearch(query) {
  const q = query.toLowerCase();
  const allTracks = [...MOCK_LIBRARY, ...importedTracks];
  const results = allTracks.filter(s =>
    s.title.toLowerCase().includes(q) ||
    s.artist.toLowerCase().includes(q)
  );
  if (results.length === 0) {
    const shuffled = [...allTracks].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.ceil(Math.random() * 3));
  }
  return results.slice(0, 10);
}

function mockStreamUrl(id) {
  return null;
}

function mockDetail(ids) {
  const idArr = Array.isArray(ids) ? ids : [String(ids)];
  const allTracks = [...MOCK_LIBRARY, ...importedTracks];
  return allTracks.filter(t => idArr.includes(String(t.id)));
}
