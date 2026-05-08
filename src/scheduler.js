// src/scheduler.js — 节律调度（cron 式定时任务）
import cron from 'node-cron';
import { run as runPipeline } from './pipeline.js';
import { addPlan } from './state.js';

const jobs = [];

/**
 * 启动所有定时任务
 */
export function start() {
  console.log('[scheduler] starting cron jobs');

  // 早间唤醒 — 每天 7:00
  schedule('0 7 * * *', 'morning-wake', async () => {
    await runPipeline('早上好，新的一天开始了', 'scheduler');
  });

  // 午间放松 — 每天 12:00
  schedule('0 12 * * *', 'noon-chill', async () => {
    await runPipeline('午休时间到了', 'scheduler');
  });

  // 下午提神 — 每天 14:30
  schedule('30 14 * * *', 'afternoon-boost', async () => {
    await runPipeline('下午有点困，来点提神的', 'scheduler');
  });

  // 傍晚放松 — 每天 18:00
  schedule('0 18 * * *', 'evening-relax', async () => {
    await runPipeline('下班了，放松一下', 'scheduler');
  });

  // 晚间安眠 — 每天 22:30
  schedule('30 22 * * *', 'night-sleep', async () => {
    await runPipeline('该准备休息了', 'scheduler');
  });
}

function schedule(cronExpr, slot, handler) {
  const job = cron.schedule(cronExpr, async () => {
    console.log(`[scheduler] firing: ${slot}`);
    addPlan(slot, { triggered: new Date().toISOString() });
    try {
      await handler();
    } catch (err) {
      console.error(`[scheduler] ${slot} failed:`, err.message);
    }
  }, {
    timezone: 'Asia/Shanghai',
  });

  jobs.push({ slot, job });
}

/**
 * 停止所有定时任务
 */
export function stop() {
  for (const { job } of jobs) {
    job.stop();
  }
  jobs.length = 0;
  console.log('[scheduler] all jobs stopped');
}
