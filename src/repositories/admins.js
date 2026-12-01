'use strict';
/* Admin accounts and their login sessions. */
const crypto = require('crypto');
const db = require('../db');

const one = async (sql, params) => (await db.query(sql, params))[0] || null;

const count = async () => Number((await db.query('SELECT COUNT(*) AS n FROM admins'))[0].n);
const findByUsername = username => one('SELECT * FROM admins WHERE username = $1', [username]);
const findById = id => one('SELECT * FROM admins WHERE id = $1', [id]);
async function create(username, salt, hash, q = db.query) {
  const id = crypto.randomBytes(8).toString('hex');
  await q('INSERT INTO admins (id, username, salt, hash, created_at) VALUES ($1, $2, $3, $4, $5)', [id, username, salt, hash, new Date().toISOString()]);
  return id;
}
const setPassword = (id, salt, hash) => db.query('UPDATE admins SET salt = $1, hash = $2 WHERE id = $3', [salt, hash, id]);

const addSession = (tokenHash, adminId, expiresAt) =>
  db.query('INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES ($1, $2, $3)', [tokenHash, adminId, expiresAt]);
const findSession = tokenHash => one('SELECT * FROM sessions WHERE token_hash = $1', [tokenHash]);
const deleteSession = tokenHash => db.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
const deleteSessionsOf = adminId => db.query('DELETE FROM sessions WHERE admin_id = $1', [adminId]);
const deleteExpiredSessions = now => db.query('DELETE FROM sessions WHERE expires_at < $1', [now]);

module.exports = { count, findByUsername, findById, create, setPassword, addSession, findSession, deleteSession, deleteSessionsOf, deleteExpiredSessions };
