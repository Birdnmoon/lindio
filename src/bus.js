// src/bus.js — 全局事件总线（单例）
import { EventEmitter } from 'node:events';

export const Events = Object.freeze({
  DJ_SPEAK:     'dj-speak',      // { text, audioUrl }
  NOW_PLAYING:  'now-playing',   // { title, artist, url, duration }
  QUEUE_UPDATE: 'queue-update',  // { queue: [...] }
  COMMAND:      'command',       // { type, payload, from }
  INIT:         'init',          // { timestamp }
});

const bus = new EventEmitter();
bus.setMaxListeners(30);

export default bus;
