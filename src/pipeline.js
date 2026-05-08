// src/pipeline.js — DJ 核心管线
// Claude → 搜歌 → TTS → 广播
import bus, { Events } from './bus.js';
import { buildContext } from './context.js';
import { ask } from './claude.js';
import * as music from './adapters/music.js';
import * as ttsAdapter from './adapters/tts.js';
import * as speaker from './adapters/speaker.js';
import { addMessage, addPlay } from './state.js';

/**
 * 执行一次完整的 DJ 管线
 * @param {string} [userMessage] - 用户消息（可选，定时任务时为空）
 * @param {string} [trigger='user'] - 触发来源：'user' | 'scheduler' | 'init' | 'auto-continue'
 * @returns {Promise<{say, tracks, audioUrl}>}
 */
export async function run(userMessage = '', trigger = 'user') {
  console.log(`[pipeline] run triggered by ${trigger}${userMessage ? `: "${userMessage}"` : ''}`);

  // auto-continue：自动生成续播 prompt
  if (trigger === 'auto-continue' && !userMessage) {
    userMessage = '继续播放，再来几首类似风格的歌吧';
  }

  // 1. 记录用户消息
  if (userMessage && trigger !== 'auto-continue') {
    addMessage('user', userMessage);
  }

  // 2. 组装 context 并调用 Claude
  const prompt = await buildContext(userMessage);
  const response = await ask(prompt);

  console.log('[pipeline] Claude response:', JSON.stringify(response, null, 2));

  // 3. 记录 DJ 回复
  addMessage('dj', response.say || '');

  // 4. 解析播放队列
  const tracks = [];
  const playList = response.play || [];

  for (const item of playList) {
    const query = `${item.title} ${item.artist}`;
    const results = await music.search(query);

    if (results.length > 0) {
      const track = results[0];
      // 使用本地代理 URL，避免网易云防盗链/CORS 问题
      const url = `/stream/${track.id}`;
      const resolved = { ...track, url };
      tracks.push(resolved);
      addPlay(track.title, track.artist, 'claude', url);
    }
  }

  // 5. TTS 合成 DJ 播报
  let audioUrl = null;
  if (response.say) {
    const ttsResult = await ttsAdapter.synthesize(response.say);
    audioUrl = ttsResult.url;
  }

  // 6. 广播结果
  const djSpeak = { text: response.say, audioUrl };
  speaker.playSpeech(djSpeak);

  if (tracks.length > 0) {
    // 广播队列更新
    bus.emit(Events.QUEUE_UPDATE, { queue: tracks });
    // 播放第一首
    speaker.playTrack(tracks[0]);
  }

  return { say: response.say, tracks, audioUrl, reason: response.reason };
}
