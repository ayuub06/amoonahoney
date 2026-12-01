'use strict';
/* Admin accounts and their login sessions. */
const { db } = require('../db');

const count = () => db.prepare('SELECT COUNT(*) AS n FROM admins').get().n;
const findByUsername = username => db.prepare('SELECT * FROM admins WHERE username = ?').get(username) || null;
const findById = id => db.prepare('SELECT * FROM admins WHERE id = ?').get(id) || null;
function create(username, salt, hash) {
  return Number(db.prepare('INSERT INTO admins (username, salt, hash) VALUES (?, ?, ?)').run(username, salt, hash).lastInsertRowid);
}
function setPassword(id, salt, hash) {
  db.prepare('UPDATE admins SET salt = ?, hash = ? WHERE id = ?').run(salt, hash, id);
}

const addSession = (tokenHash, adminId, expiresAt) =>
  db.prepare('INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)').run(tokenHash, adminId, expiresAt);
const findSession = tokenHash => db.prepare('SELECT * FROM sessions WHERE token_hash = ?').get(tokenHash) || null;
const deleteSession = tokenHash => db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
const deleteSessionsOf = adminId => db.prepare('DELETE FROM sessions WHERE admin_id = ?').run(adminId);
const deleteExpiredSessions = now => db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);

module.exports = { count, findByUsername, findById, create, setPassword, addSession, findSession, deleteSession, deleteSessionsOf, deleteExpiredSessions };
