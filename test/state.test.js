// test/state.test.js — 状态层测试
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  addMessage, addPlay, setPref, getPref,
  recentMessages, recentPlays, close,
} from '../src/state.js';

describe('state.js', () => {
  it('addMessage and recentMessages', () => {
    addMessage('user', 'test message');
    addMessage('dj', 'test reply');
    const msgs = recentMessages(5);
    assert.ok(msgs.length >= 2);
    const last = msgs[msgs.length - 1];
    assert.equal(last.role, 'dj');
    assert.equal(last.content, 'test reply');
  });

  it('addPlay and recentPlays', () => {
    addPlay('Test Song', 'Test Artist', 'mock', null);
    const plays = recentPlays(5);
    assert.ok(plays.length >= 1);
    const last = plays[plays.length - 1];
    assert.equal(last.title, 'Test Song');
    assert.equal(last.artist, 'Test Artist');
  });

  it('setPref and getPref', () => {
    setPref('test-key', { value: 42 });
    const val = getPref('test-key');
    assert.deepEqual(val, { value: 42 });
  });

  it('getPref returns null for missing key', () => {
    const val = getPref('nonexistent-key-xyz');
    assert.equal(val, null);
  });
});
