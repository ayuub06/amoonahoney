'use strict';
/* The one door to the database. Picks PostgreSQL or SQLite, creates the tables, fills them the first time.
   Everything else calls query() and transaction() and does not care which database is behind them. */
const fs = require('fs');
const config = require('../config');

function pickDriver() {
  if (config.DATABASE_URL) return require('./postgres');
  if (config.ON_VERCEL) throw new Error('No database connected. In Vercel, open Storage and connect a Postgres database to this project, then redeploy.');
  return require('./sqlite');
}

let driver, ready;
function init() {
  if (!ready) {
    ready = (async () => {
      driver = pickDriver();
      await driver.migrate(require('./schema'));
      await firstRun();
    })();
    ready.catch(() => { ready = null; });          // let the next request try again
  }
  return ready;
}

async function query(sql, params) { await init(); return driver.query(sql, params); }
async function transaction(fn) { await init(); return driver.transaction(fn); }

module.exports = { query, transaction };

/* First start only: bring in the old db.json if there is one, otherwise load the starter products. */
async function firstRun() {
  const products = require('../repositories/products');
  const settings = require('../repositories/settings');
  const admins = require('../repositories/admins');

  let legacy = null;
  if (!config.DATABASE_URL && fs.existsSync(config.LEGACY_JSON)) {
    try { legacy = JSON.parse(fs.readFileSync(config.LEGACY_JSON, 'utf8')); } catch (e) { legacy = null; }
  }
  await driver.transaction(async q => {
    // only the first caller gets a row back, so two servers starting together cannot both fill the tables
    const mine = await q("INSERT INTO meta (key, value) VALUES ('initialised', $1) ON CONFLICT (key) DO NOTHING RETURNING key", [new Date().toISOString()]);
    if (!mine.length) return;
    if (legacy) {
      for (const p of legacy.products || []) await products.create(p, q);
      await settings.setMany(legacy.settings || {}, q);
      if (legacy.admin) await admins.create(legacy.admin.username, legacy.admin.salt, legacy.admin.hash, q);
      console.log('Imported your earlier data from data/db.json into the new database.');
    } else {
      for (const p of require('./seed')) await products.create({ visible: true, image: '', ...p }, q);
      await settings.setMany({ priceNote: 'Example prices in dirhams, to be confirmed.' }, q);
    }
  });
}
