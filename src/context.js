// src/context.js — Context Window 6 片组装
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { recentMessages, recentPlays, todayPlan } from './state.js';
import * as weather from './adapters/weather.js';
import * as calendar from './adapters/calendar.js';
import { getImportedLibrary } from './adapters/music.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

// 预加载静态文件
function loadFile(path) {
  try {
    return readFileSync(join(ROOT, path), 'utf-8');
  } catch {
    return '';
  }
}

/**
 * 组装完整的 prompt context
 * @param {string} [userMessage] - 当前用户消息
 * @returns {Promise<string>} 完整 prompt
 */
export async function buildContext(userMessage = '') {
  const parts = [];

  // ── 片段 1: 系统提示词（DJ 人格）──
  const persona = loadFile('prompts/dj-persona.md');
  parts.push(`<system>\n${persona}\n</system>`);

  // ── 片段 2: 用户语料 ──
  const taste = loadFile('user/taste.md');
  const routines = loadFile('user/routines.md');
  const moodRules = loadFile('user/mood-rules.md');
  let profileStr = `${taste}\n\n${routines}\n\n${moodRules}`;

  // 注入导入的歌单摘要（让 Claude 了解用户真实曲库）
  const imported = getImportedLibrary();
  if (imported.length > 0) {
    // 取最多 80 首作为摘要，避免 context 过长
    const sample = imported.length > 80
      ? imported.sort(() => Math.random() - 0.5).slice(0, 80)
      : imported;
    const libraryStr = sample.map(t => `- ${t.title} — ${t.artist}`).join('\n');
    profileStr += `\n\n## 用户歌曲库（${imported.length} 首，以下为采样）\n${libraryStr}`;
  }

  parts.push(`<user-profile>\n${profileStr}\n</user-profile>`);

  // ── 片段 3: 环境注入（天气、日历、时间）──
  const [weatherData, calendarData] = await Promise.all([
    weather.current().catch(() => ({ description: '天气数据不可用' })),
    calendar.todayEvents().catch(() => []),
  ]);

  const now = new Date();
  const timeStr = now.toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  parts.push(`<environment>
当前时间: ${timeStr}
天气: ${weatherData.description}
今日日程: ${calendarData.length > 0 ? calendarData.map(e => `${e.time} ${e.title}`).join('; ') : '无日程'}
</environment>`);

  // ── 片段 4: 已检索记忆 ──
  const recentMsgs = recentMessages(10);
  const recentSongs = recentPlays(10);

  let memoryStr = '';
  if (recentSongs.length > 0) {
    memoryStr += '最近播放:\n' + recentSongs.map(s => `- ${s.title} — ${s.artist} (${s.played_at})`).join('\n');
  }
  if (recentMsgs.length > 0) {
    memoryStr += '\n\n最近对话:\n' + recentMsgs.map(m => `[${m.role}] ${m.content}`).join('\n');
  }
  if (memoryStr) {
    parts.push(`<memory>\n${memoryStr}\n</memory>`);
  }

  // ── 片段 5: 用户输入 ──
  if (userMessage) {
    parts.push(`<user-message>\n${userMessage}\n</user-message>`);
  }

  // ── 片段 6: 执行轨迹 ──
  const plan = todayPlan();
  if (plan.length > 0) {
    const planStr = plan.map(p => `[${p.status}] ${p.slot}: ${JSON.stringify(p.payload)}`).join('\n');
    parts.push(`<execution-trace>\n今日已执行调度:\n${planStr}\n</execution-trace>`);
  }

  return parts.join('\n\n');
}
