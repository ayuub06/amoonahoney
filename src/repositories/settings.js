'use strict';
/* Shop settings, stored as key and value. Only the keys listed here exist. */
const { db } = require('../db');

const DEFAULTS = { whatsapp: '', heroImage: '', priceNote: '' };

function all() {
  const out = { ...DEFAULTS };
  for (const row of db.prepare('SELECT key, value FROM settings').all()) if (row.key in DEFAULTS) out[row.key] = row.value;
  return out;
}
function setMany(values) {
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const key of Object.keys(DEFAULTS)) if (typeof values[key] === 'string') upsert.run(key, values[key]);
  return all();
}

module.exports = { all, setMany };
