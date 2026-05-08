// test/pipeline.test.js — DJ 管线集成测试（mock 模式）
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// 测试 music adapter mock
describe('music adapter (mock)', () => {
  it('search returns results', async () => {
    const { search } = await import('../src/adapters/music.js');
    const results = await search('Nujabes');
    assert.ok(Array.isArray(results));
    assert.ok(results.length > 0);
    assert.ok(typeof results[0].title === 'string');
    assert.ok(typeof results[0].artist === 'string');
  });

  it('search with no match returns random suggestions', async () => {
    const { search } = await import('../src/adapters/music.js');
    const results = await search('xyznonexistentsong12345');
    assert.ok(Array.isArray(results));
    assert.ok(results.length > 0);
  });

  it('getStreamUrl returns null in mock mode', async () => {
    const { getStreamUrl } = await import('../src/adapters/music.js');
    const url = await getStreamUrl('1');
    assert.equal(url, null);
  });
});

describe('weather adapter (mock)', () => {
  it('current returns weather object', async () => {
    const { current } = await import('../src/adapters/weather.js');
    const w = await current('北京');
    assert.ok(typeof w.temp === 'number');
    assert.ok(typeof w.condition === 'string');
    assert.ok(typeof w.description === 'string');
  });
});

describe('tts adapter (mock)', () => {
  it('synthesize returns hash and url', async () => {
    const { synthesize } = await import('../src/adapters/tts.js');
    const result = await synthesize('你好，这是测试');
    assert.ok(typeof result.hash === 'string');
    assert.ok(typeof result.url === 'string');
    assert.ok(result.url.startsWith('/tts/'));
  });
});
