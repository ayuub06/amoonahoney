'use strict';
/* All settings in one place. Change behaviour with environment variables, not by editing code. */
const path = require('path');

const ROOT = path.join(__dirname, '..');
/* On a host, set DATA_DIR to a persistent disk (for example /data) so the database and photos survive restarts. */
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');

module.exports = {
  PORT: Number(process.env.PORT) || 3000,
  PUBLIC_DIR: path.join(ROOT, 'public'),
  DATA_DIR,
  DB_FILE: path.join(DATA_DIR, 'amoona.sqlite'),
  UPLOADS_DIR: path.join(DATA_DIR, 'uploads'),
  LEGACY_JSON: path.join(DATA_DIR, 'db.json'),     // database file of the first version, imported once if present
  BODY_LIMIT: '9mb',
  MAX_IMAGE_BYTES: 6 * 1024 * 1024,
  SESSION_HOURS: 12,
  LOGIN_MAX_FAILS: 5,
  LOGIN_BLOCK_MINUTES: 15,
  CATEGORIES: ['honey', 'amlou', 'other']
};
