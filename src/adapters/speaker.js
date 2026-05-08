// src/adapters/speaker.js — 音箱输出 adapter
// browser 模式通过 WebSocket 推送到前端播放
// upnp 模式推送到 UPnP/DLNA 音箱（未实现）

import bus, { Events } from '../bus.js';

/**
 * 播放一首歌
 * @param {{title, artist, url, duration}} track
 */
export async function playTrack(track) {
  const mode = process.env.SPEAKER_OUTPUT || 'browser';
  if (mode === 'browser') return browserPlay(track);
  throw new Error(`Speaker adapter "${mode}" not implemented`);
}

/**
 * 播放 DJ 播报音频
 * @param {{text, audioUrl}} speech
 */
export async function playSpeech(speech) {
  const mode = process.env.SPEAKER_OUTPUT || 'browser';
  if (mode === 'browser') return browserSpeech(speech);
  throw new Error(`Speaker adapter "${mode}" not implemented`);
}

// ── Browser 实现（通过事件总线推送到 WS 客户端）──

function browserPlay(track) {
  bus.emit(Events.NOW_PLAYING, track);
}

function browserSpeech(speech) {
  bus.emit(Events.DJ_SPEAK, speech);
}
