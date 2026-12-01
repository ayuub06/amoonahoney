'use strict';
/* Opens the SQLite database, creates the tables, and fills it the first time. */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');

fs.mkdirSync(config.DATA_DIR, { recursive: true });
fs.mkdirSync(config.UPLOADS_DIR, { recursive: true });

const db = new DatabaseSync(config.DB_FILE);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

/* Run several statements as one unit: all succeed, or none are kept. */
let depth = 0;
function transaction(fn) {
  if (depth > 0) return fn();                      // already inside one: just join it
  db.exec('BEGIN'); depth++;
  try { const result = fn(); db.exec('COMMIT'); return result; }
  catch (err) { db.exec('ROLLBACK'); throw err; }
  finally { depth--; }
}

module.exports = { db, transaction };

/* First start only: bring in the old db.json if there is one, otherwise load the starter products. */
function firstRun() {
  if (db.prepare("SELECT 1 FROM meta WHERE key = 'initialised'").get()) return;
  const products = require('../repositories/products');
  const settings = require('../repositories/settings');
  const admins = require('../repositories/admins');

  let legacy = null;
  if (fs.existsSync(config.LEGACY_JSON)) {
    try { legacy = JSON.parse(fs.readFileSync(config.LEGACY_JSON, 'utf8')); } catch (e) { legacy = null; }
  }
  transaction(() => {
    if (legacy) {
      (legacy.products || []).forEach(p => products.create(p));
      settings.setMany(legacy.settings || {});
      if (legacy.admin) admins.create(legacy.admin.username, legacy.admin.salt, legacy.admin.hash);
    } else {
      require('./seed').forEach(p => products.create({ visible: true, image: '', ...p }));
      settings.setMany({ priceNote: 'Example prices in dirhams, to be confirmed.' });
    }
    db.prepare("INSERT INTO meta (key, value) VALUES ('initialised', datetime('now'))").run();
  });
  if (legacy) console.log('Imported your earlier data from data/db.json into the new database.');
}
firstRun();
