'use strict';
/* SQLite driver: one file on disk. Used on your own computer. */
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');

fs.mkdirSync(config.DATA_DIR, { recursive: true });
const db = new DatabaseSync(config.DB_FILE);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

/* Queries are written PostgreSQL-style ($1, $2). SQLite spells the same thing ?1, ?2. */
async function query(sql, params = []) {
  const stmt = db.prepare(sql.replace(/\$(\d+)/g, '?$1'));
  if (/^\s*(select|with)\b/i.test(sql) || /\breturning\b/i.test(sql)) return stmt.all(...params);
  stmt.run(...params);
  return [];
}
async function transaction(fn) {
  db.exec('BEGIN');
  try { const result = await fn(query); db.exec('COMMIT'); return result; }
  catch (err) { db.exec('ROLLBACK'); throw err; }
}
async function migrate(schema) { db.exec(schema); }

module.exports = { query, transaction, migrate };
