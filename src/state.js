// src/state.js — SQLite 持久化层
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dirname, '..', 'data', 'lindio.db');

// 确保 data 目录存在
mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ── 建表 ──
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    role      TEXT    NOT NULL CHECK(role IN ('user','dj','system')),
    content   TEXT    NOT NULL,
    ts        TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS plays (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    title     TEXT    NOT NULL,
    artist    TEXT    NOT NULL,
    source    TEXT,
    url       TEXT,
    played_at TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS plan (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    slot      TEXT    NOT NULL,
    payload   TEXT    NOT NULL,
    status    TEXT    NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','done','skipped')),
    created   TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS prefs (
    key       TEXT    PRIMARY KEY,
    value     TEXT    NOT NULL,
    updated   TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`);

// ── 预编译语句 ──
const stmts = {
  insertMessage:  db.prepare('INSERT INTO messages (role, content) VALUES (?, ?)'),
  insertPlay:     db.prepare('INSERT INTO plays (title, artist, source, url) VALUES (?, ?, ?, ?)'),
  insertPlan:     db.prepare('INSERT INTO plan (slot, payload) VALUES (?, ?)'),
  setPref:        db.prepare('INSERT OR REPLACE INTO prefs (key, value, updated) VALUES (?, ?, datetime(\'now\'))'),
  getPref:        db.prepare('SELECT value FROM prefs WHERE key = ?'),

  recentMessages: db.prepare('SELECT role, content, ts FROM messages ORDER BY id DESC LIMIT ?'),
  recentPlays:    db.prepare('SELECT title, artist, played_at FROM plays ORDER BY id DESC LIMIT ?'),
  todayPlan:      db.prepare("SELECT * FROM plan WHERE date(created) = date('now') ORDER BY id"),
  markPlanDone:   db.prepare("UPDATE plan SET status = 'done' WHERE id = ?"),

  allHistory:     db.prepare('SELECT * FROM plays ORDER BY id DESC LIMIT ? OFFSET ?'),
  messageHistory: db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT ? OFFSET ?'),
};

// ── 导出 API ──
export function addMessage(role, content) {
  return stmts.insertMessage.run(role, content);
}

export function addPlay(title, artist, source = null, url = null) {
  return stmts.insertPlay.run(title, artist, source, url);
}

export function addPlan(slot, payload) {
  return stmts.insertPlan.run(slot, JSON.stringify(payload));
}

export function setPref(key, value) {
  return stmts.setPref.run(key, JSON.stringify(value));
}

export function getPref(key) {
  const row = stmts.getPref.get(key);
  return row ? JSON.parse(row.value) : null;
}

export function recentMessages(limit = 10) {
  return stmts.recentMessages.all(limit).reverse();
}

export function recentPlays(limit = 10) {
  return stmts.recentPlays.all(limit).reverse();
}

export function todayPlan() {
  return stmts.todayPlan.all().map(r => ({ ...r, payload: JSON.parse(r.payload) }));
}

export function markPlanDone(id) {
  return stmts.markPlanDone.run(id);
}

export function playHistory(limit = 20, offset = 0) {
  return stmts.allHistory.all(limit, offset);
}

export function messageHistory(limit = 20, offset = 0) {
  return stmts.messageHistory.all(limit, offset);
}

export function close() {
  db.close();
}

export default db;
