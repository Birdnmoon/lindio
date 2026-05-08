// src/adapters/tts.js — TTS 语音合成 adapter
// edge-tts 模式通过 edge-tts-ts 调用微软 Edge TTS（国内直连，免费）
// fish-audio 模式对接 Fish Audio API（需外网）
// mock 模式返回空音频 URL

import { createHash } from 'node:crypto';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = join(__dirname, '..', '..', 'cache', 'tts');

// 确保缓存目录存在
if (!existsSync(CACHE_DIR)) {
  mkdirSync(CACHE_DIR, { recursive: true });
}

/**
 * 合成语音
 * @param {string} text - 要合成的文本
 * @returns {Promise<{hash: string, url: string, cached: boolean}>}
 */
export async function synthesize(text) {
  const mode = process.env.TTS_ENGINE || 'mock';
  const hash = createHash('md5').update(text).digest('hex').slice(0, 12);
  const filename = `${hash}.mp3`;
  const filepath = join(CACHE_DIR, filename);

  // 缓存命中
  if (existsSync(filepath)) {
    return { hash, url: `/tts/${filename}`, cached: true };
  }

  if (mode === 'edge-tts') return edgeTtsSynthesize(text, hash, filename, filepath);
  if (mode === 'fish-audio') return fishAudioSynthesize(text, hash, filename, filepath);
  if (mode === 'mock') return mockSynthesize(hash, filename);
  throw new Error(`TTS adapter "${mode}" not implemented`);
}

// ══════════════════════════════════════
//  Edge TTS 实现（via edge-tts-ts）
// ══════════════════════════════════════

// 可用中文音色：
// zh-CN-XiaoxiaoNeural  — 女声，温暖亲切（默认）
// zh-CN-YunxiNeural     — 男声，年轻活力
// zh-CN-XiaoyiNeural    — 女声，活泼
// zh-CN-YunjianNeural   — 男声，沉稳

async function edgeTtsSynthesize(text, hash, filename, filepath) {
  const voice = process.env.EDGE_TTS_VOICE || 'zh-CN-XiaoxiaoNeural';

  try {
    const { Communicate } = await import('edge-tts-ts');
    const comm = new Communicate(text, voice);
    const chunks = [];

    for await (const chunk of comm.stream()) {
      if (chunk.type === 'audio') {
        chunks.push(chunk.data);
      }
    }

    if (chunks.length === 0) {
      throw new Error('Edge TTS returned no audio data');
    }

    const audioBuf = Buffer.concat(chunks);
    writeFileSync(filepath, audioBuf);
    console.log(`[tts:edge] synthesized ${audioBuf.length} bytes -> ${filename}`);

    return { hash, url: `/tts/${filename}`, cached: false };
  } catch (err) {
    console.error('[tts:edge] synthesis failed:', err.message);
    return mockSynthesize(hash, filename);
  }
}

// ══════════════════════════════════════
//  Fish Audio 实现（需外网）
// ══════════════════════════════════════

const FISH_API_URL = 'https://api.fish.audio/v1/tts';

async function fishAudioSynthesize(text, hash, filename, filepath) {
  const apiKey = process.env.FISH_AUDIO_KEY;
  if (!apiKey) {
    console.warn('[tts:fish-audio] FISH_AUDIO_KEY not set, falling back to mock');
    return mockSynthesize(hash, filename);
  }

  const referenceId = process.env.FISH_AUDIO_VOICE || '';
  const body = {
    text,
    format: 'mp3',
    mp3_bitrate: 128,
    temperature: 0.7,
    top_p: 0.8,
    latency: 'normal',
  };
  if (referenceId) body.reference_id = referenceId;

  try {
    const res = await fetch(FISH_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Fish Audio API ${res.status}: ${errText.slice(0, 200)}`);
    }

    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length < 100) throw new Error('Fish Audio returned empty audio');

    writeFileSync(filepath, buffer);
    console.log(`[tts:fish-audio] synthesized ${buffer.length} bytes -> ${filename}`);
    return { hash, url: `/tts/${filename}`, cached: false };
  } catch (err) {
    console.error('[tts:fish-audio] synthesis failed:', err.message);
    return mockSynthesize(hash, filename);
  }
}

// ══════════════════════════════════════
//  Mock 实现
// ══════════════════════════════════════

function mockSynthesize(hash, filename) {
  return { hash, url: `/tts/${filename}`, cached: false, mock: true };
}
