// src/tts.js — TTS 管线（缓存层 + 调用 adapter）
import { synthesize as adapterSynthesize } from './adapters/tts.js';

// 内存缓存（避免重复调用 adapter）
const memCache = new Map();

/**
 * 合成语音（带内存缓存）
 * @param {string} text
 * @returns {Promise<{hash, url, cached}>}
 */
export async function synthesize(text) {
  if (!text || text.trim().length === 0) {
    return { hash: '', url: '', cached: false };
  }

  // 内存缓存
  if (memCache.has(text)) {
    return memCache.get(text);
  }

  const result = await adapterSynthesize(text);
  memCache.set(text, result);

  // 限制缓存大小
  if (memCache.size > 200) {
    const firstKey = memCache.keys().next().value;
    memCache.delete(firstKey);
  }

  return result;
}

/**
 * 清除内存缓存
 */
export function clearCache() {
  memCache.clear();
}
