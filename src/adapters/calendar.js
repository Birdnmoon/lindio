// src/adapters/calendar.js — 日历 adapter
// mock 模式返回模拟日程数据，apple 模式通过 osascript 读取 macOS Calendar

import { execFile } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));

// 需要跳过的系统日历名（可通过环境变量覆盖）
const SKIP_CALENDARS = (process.env.CALENDAR_SKIP || 'Siri建议,计划的提醒事项').split(',').map(s => s.trim());

/**
 * 获取今日日程
 * @returns {Promise<Array<{time, endTime, title, calendar, type}>>}
 */
export async function todayEvents() {
  const mode = process.env.CALENDAR_API || 'mock';
  if (mode === 'apple') return appleCalendarEvents();
  return mockEvents();
}

// ══════════════════════════════════════
//  Apple Calendar 实现（macOS osascript）
// ══════════════════════════════════════

function appleCalendarEvents() {
  return new Promise((resolve) => {
    // 构建 AppleScript —— 获取今天所有日历事件
    // 不在 AppleScript 层过滤日历，而是全部拉出来在 JS 层过滤
    const script = `tell application "Calendar"
  set today to current date
  set time of today to 0
  set tomorrow to today + (1 * days)
  set output to ""
  repeat with cal in calendars
    set calName to name of cal
    try
      set evts to (every event of cal whose start date >= today and start date < tomorrow)
      repeat with evt in evts
        set evtTitle to summary of evt
        set evtStart to start date of evt
        set evtEnd to end date of evt
        set output to output & calName & "|" & evtTitle & "|" & (evtStart as string) & "|" & (evtEnd as string) & linefeed
      end repeat
    end try
  end repeat
  return output
end tell`;

    // 写入临时文件避免 -e 参数的编码问题
    const tmpFile = join(__dirname, `_cal_${randomBytes(4).toString('hex')}.applescript`);
    writeFileSync(tmpFile, script, 'utf-8');

    execFile('osascript', [tmpFile], { timeout: 10_000 }, (err, stdout) => {
      // 清理临时文件
      try { unlinkSync(tmpFile); } catch {}

      if (err) {
        console.error('[calendar:apple] osascript failed:', err.message);
        resolve(mockEvents());
        return;
      }

      const lines = stdout.trim().split('\n').filter(Boolean);
      if (lines.length === 0) {
        resolve([{ time: '--:--', title: '无日程', calendar: '', type: 'free' }]);
        return;
      }

      const events = [];
      for (const line of lines) {
        const [calendar, title, startStr, endStr] = line.split('|');

        // JS 层过滤系统日历
        if (SKIP_CALENDARS.includes(calendar)) continue;

        const startDate = new Date(startStr);
        const endDate = new Date(endStr);
        const time = formatTime(startDate);
        const endTime = formatTime(endDate);
        const type = inferEventType(title, calendar);

        events.push({ time, endTime, title, calendar, type });
      }

      if (events.length === 0) {
        resolve([{ time: '--:--', title: '无日程', calendar: '', type: 'free' }]);
        return;
      }

      // 按开始时间排序
      events.sort((a, b) => a.time.localeCompare(b.time));
      resolve(events);
    });
  });
}

/**
 * 格式化时间为 HH:MM
 */
function formatTime(date) {
  if (isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Shanghai',
  });
}

/**
 * 根据标题和日历名推断事件类型
 */
function inferEventType(title, calendar) {
  const t = (title || '').toLowerCase();
  const c = (calendar || '').toLowerCase();

  if (c === '生日' || c === '中国大陆节假日') return 'holiday';
  if (t.includes('会议') || t.includes('meeting') || t.includes('sync') || t.includes('standup')) return 'meeting';
  if (t.includes('专注') || t.includes('focus') || t.includes('编码') || t.includes('coding')) return 'focus';
  if (t.includes('午餐') || t.includes('晚餐') || t.includes('lunch') || t.includes('dinner')) return 'personal';
  if (t.includes('运动') || t.includes('健身') || t.includes('gym')) return 'personal';
  return 'event';
}

// ══════════════════════════════════════
//  Mock 实现
// ══════════════════════════════════════

function mockEvents() {
  const day = new Date().getDay();
  // 工作日有日程，周末空闲
  if (day === 0 || day === 6) {
    return [{ time: '14:00', title: '自由时间', type: 'personal' }];
  }
  return [
    { time: '09:30', title: '晨会', type: 'meeting' },
    { time: '14:00', title: '项目评审', type: 'meeting' },
    { time: '16:00', title: '专注编码时间', type: 'focus' },
  ];
}
