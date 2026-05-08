// src/router.js — 意图路由
// 将用户输入分类为：简单指令 / 音乐搜索 / 自然语言对话
import { run as runPipeline } from './pipeline.js';
import * as music from './adapters/music.js';
import bus, { Events } from './bus.js';

// 简单指令模式
const COMMANDS = {
  // 播放控制
  pause:    /^(暂停|pause|stop)$/i,
  resume:   /^(继续|播放|resume|play)$/i,
  skip:     /^(下一首|跳过|skip|next)$/i,
  // 信息查询
  what:     /^(这是什么歌|在听什么|what('s| is) playing)/i,
};

/**
 * 路由用户输入
 * @param {string} input - 用户原始输入
 * @returns {Promise<object>} 处理结果
 */
export async function route(input) {
  const trimmed = input.trim();
  if (!trimmed) return { type: 'empty' };

  // 1. 检查简单指令
  for (const [cmd, pattern] of Object.entries(COMMANDS)) {
    if (pattern.test(trimmed)) {
      return handleCommand(cmd);
    }
  }

  // 2. 检查是否是直接点歌（"播放 xxx" / "来一首 xxx"）
  const playMatch = trimmed.match(/^(?:播放|来一首|放|play)\s+(.+)$/i);
  if (playMatch) {
    return handleDirectPlay(playMatch[1]);
  }

  // 3. 自然语言 → 走完整 DJ 管线
  return handleChat(trimmed);
}

async function handleCommand(cmd) {
  bus.emit(Events.COMMAND, { type: cmd });
  const messages = {
    pause:  '已暂停',
    resume: '继续播放',
    skip:   '好的，下一首',
    what:   '让我看看...',
  };
  return { type: 'command', command: cmd, message: messages[cmd] || cmd };
}

async function handleDirectPlay(query) {
  const results = await music.search(query);
  if (results.length > 0) {
    const track = results[0];
    const url = await music.getStreamUrl(track.id);
    const resolved = { ...track, url };

    bus.emit(Events.NOW_PLAYING, resolved);
    bus.emit(Events.QUEUE_UPDATE, { queue: [resolved] });

    return {
      type: 'direct-play',
      track: resolved,
      message: `正在播放: ${track.title} — ${track.artist}`,
    };
  }
  // 找不到 → 交给 Claude 处理
  return handleChat(`播放 ${query}`);
}

async function handleChat(message) {
  const result = await runPipeline(message, 'user');
  return { type: 'chat', ...result };
}
