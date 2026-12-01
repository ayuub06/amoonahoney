'use strict';
/* Passwords, login sessions, and protection against password guessing. */
const crypto = require('crypto');
const config = require('../config');
const admins = require('../repositories/admins');

const COOKIE = 'amoona_sid';
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const scrypt = (password, salt) => crypto.scryptSync(password, salt, 64).toString('hex');

function makeHash(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: scrypt(password, salt) };
}
function passwordMatches(admin, password) {
  const a = Buffer.from(scrypt(password, admin.salt), 'hex');
  const b = Buffer.from(admin.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* Sessions live in the database, so a restart does not log the admin out.
   Only a hash of the token is stored: a copy of the database cannot be used to log in. */
async function startSession(req, res, adminId) {
  const token = crypto.randomBytes(32).toString('hex');
  await admins.deleteExpiredSessions(Date.now());
  await admins.addSession(sha256(token), adminId, Date.now() + config.SESSION_HOURS * 3600e3);
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${config.SESSION_HOURS * 3600}${req.secure ? '; Secure' : ''}`);
}
function tokenFrom(req) {
  const m = new RegExp('(?:^|;\\s*)' + COOKIE + '=([a-f0-9]{64})').exec(req.headers.cookie || '');
  return m ? m[1] : null;
}
async function currentAdmin(req) {
  const token = tokenFrom(req);
  if (!token) return null;
  const session = await admins.findSession(sha256(token));
  if (!session) return null;
  if (Number(session.expires_at) < Date.now()) { await admins.deleteSession(session.token_hash); return null; }
  return admins.findById(session.admin_id);
}
async function endSession(req, res) {
  const token = tokenFrom(req);
  if (token) await admins.deleteSession(sha256(token));
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
}

/* After several wrong passwords from one address, refuse logins from it for a while.
   Kept in memory: on Vercel each running copy of the app counts separately, so this slows guessing but is not exact. */
const fails = new Map();
function isBlocked(ip) { const f = fails.get(ip); return !!f && f.count >= config.LOGIN_MAX_FAILS && f.until > Date.now(); }
function recordFail(ip) {
  const f = fails.get(ip);
  if (!f || f.until < Date.now()) fails.set(ip, { count: 1, until: Date.now() + config.LOGIN_BLOCK_MINUTES * 60e3 });
  else f.count++;
}
function clearFails(ip) { fails.delete(ip); }

module.exports = { makeHash, passwordMatches, startSession, currentAdmin, endSession, isBlocked, recordFail, clearFails };
