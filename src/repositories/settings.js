'use strict';
/* Shop settings, stored as key and value. Only the keys listed here exist. */
const db = require('../db');

const DEFAULTS = { whatsapp: '', heroImage: '', priceNote: '' };

async function all() {
  const out = { ...DEFAULTS };
  for (const row of await db.query('SELECT key, value FROM settings')) if (row.key in DEFAULTS) out[row.key] = row.value;
  return out;
}
async function setMany(values, q = db.query) {
  for (const key of Object.keys(DEFAULTS)) {
    if (typeof values[key] === 'string') {
      await q('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, values[key]]);
    }
  }
}

module.exports = { all, setMany };
