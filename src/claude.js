// src/claude.js — Claude CLI 适配器
// 通过 spawn 子进程调用 claude CLI，stdin 传 prompt，stdout 读 JSON
import { spawn } from 'node:child_process';

const TIMEOUT_MS = 30_000;
let pending = null; // 同一时间只允许 1 个调用

/**
 * 向 Claude 发送 prompt 并获取 JSON 响应
 * @param {string} prompt - 完整的 prompt 文本
 * @param {number} [retries=1] - 解析失败重试次数
 * @returns {Promise<object>} 解析后的 JSON 对象
 */
export async function ask(prompt, retries = 1) {
  // 队列机制：等待前一个调用完成
  if (pending) {
    await pending;
  }

  let resolve;
  pending = new Promise(r => { resolve = r; });

  try {
    return await _call(prompt, retries);
  } finally {
    resolve();
    pending = null;
  }
}

async function _call(prompt, retries) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const raw = await _spawn(prompt);
      return _parse(raw);
    } catch (err) {
      if (attempt === retries) {
        console.error('[claude] all attempts failed:', err.message);
        return fallback(err.message);
      }
      console.warn(`[claude] attempt ${attempt + 1} failed, retrying...`);
    }
  }
}

function _spawn(prompt) {
  return new Promise((resolve, reject) => {
    const proc = spawn('claude', ['-p', '--output-format', 'json'], {
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: TIMEOUT_MS,
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', chunk => { stdout += chunk; });
    proc.stderr.on('data', chunk => { stderr += chunk; });

    const timer = setTimeout(() => {
      proc.kill('SIGTERM');
      reject(new Error('Claude CLI timeout'));
    }, TIMEOUT_MS);

    proc.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(`Claude CLI exited with code ${code}: ${stderr}`));
      } else {
        resolve(stdout);
      }
    });

    proc.on('error', err => {
      clearTimeout(timer);
      reject(err);
    });

    // 写入 prompt 并关闭 stdin
    proc.stdin.write(prompt);
    proc.stdin.end();
  });
}

function _parse(raw) {
  // claude --output-format json 返回的是一个 JSON 对象
  // 其中 result 字段包含实际文本内容
  const outer = JSON.parse(raw);
  const text = outer.result || outer.content || raw;

  // 尝试从文本中提取 JSON（可能被 markdown 代码块包裹）
  const jsonMatch = typeof text === 'string'
    ? text.match(/\{[\s\S]*\}/)
    : null;

  if (jsonMatch) {
    return JSON.parse(jsonMatch[0]);
  }

  // 如果 text 本身就是对象
  if (typeof text === 'object') return text;

  throw new Error('Failed to parse Claude response as JSON');
}

function fallback(reason) {
  return {
    say: '让我想想接下来放什么好...',
    play: [{ title: 'Feather', artist: 'Nujabes' }],
    reason: `Fallback due to: ${reason}`,
    segue: '',
  };
}
