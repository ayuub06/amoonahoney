'use strict';
/* PostgreSQL driver. Used when DATABASE_URL is set, for example on Vercel with a Neon database. */
const { Pool, types } = require('pg');
const config = require('../config');

types.setTypeParser(20, Number);                   // BIGINT and COUNT(*) come back as numbers, not strings

const pool = new Pool({ connectionString: config.DATABASE_URL, max: 3, idleTimeoutMillis: 5000 });

async function query(sql, params = []) {
  return (await pool.query(sql, params)).rows;
}
async function transaction(fn) {
  const client = await pool.connect();
  const q = async (sql, params = []) => (await client.query(sql, params)).rows;
  try {
    await client.query('BEGIN');
    const result = await fn(q);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
async function migrate(schema) { await pool.query(schema); }

module.exports = { query, transaction, migrate };
