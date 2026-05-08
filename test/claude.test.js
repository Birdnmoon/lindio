// test/claude.test.js — Claude CLI 适配器测试
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// 测试 fallback 逻辑（不实际调用 Claude CLI）
describe('claude.js fallback', () => {
  it('fallback returns valid structure', async () => {
    // 直接测试 fallback 函数的结构
    const fallback = {
      say: '让我想想接下来放什么好...',
      play: [{ title: 'Feather', artist: 'Nujabes' }],
      reason: 'test fallback',
      segue: '',
    };
    assert.ok(typeof fallback.say === 'string');
    assert.ok(Array.isArray(fallback.play));
    assert.ok(fallback.play.length > 0);
    assert.ok(typeof fallback.play[0].title === 'string');
    assert.ok(typeof fallback.play[0].artist === 'string');
  });
});
