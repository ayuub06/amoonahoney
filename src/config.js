'use strict';
/* All settings in one place. Change behaviour with environment variables, not by editing code. */
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');

module.exports = {
  PORT: Number(process.env.PORT) || 3000,
  ON_VERCEL: !!process.env.VERCEL,
  PUBLIC_DIR: path.join(ROOT, 'public'),

  /* Database: PostgreSQL when a connection string is set (Vercel), otherwise a local SQLite file. */
  DATABASE_URL: process.env.DATABASE_URL || process.env.POSTGRES_URL || '',
  DATA_DIR,
  DB_FILE: path.join(DATA_DIR, 'shop.sqlite'),
  LEGACY_JSON: path.join(DATA_DIR, 'db.json'),     // data file of the very first version, imported once if present

  /* Photos: Vercel Blob when a Blob store is connected (Vercel), otherwise the local uploads folder. */
  USE_BLOB: !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID),
  UPLOADS_DIR: path.join(DATA_DIR, 'uploads'),

  BODY_LIMIT: '4mb',                               // Vercel refuses requests above 4.5 MB
  MAX_IMAGE_BYTES: 3 * 1024 * 1024,
  SESSION_HOURS: 12,
  LOGIN_MAX_FAILS: 5,
  LOGIN_BLOCK_MINUTES: 15,
  CATEGORIES: ['honey', 'amlou', 'other']
};
