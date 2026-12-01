'use strict';
const auth = require('../services/auth');
const { HttpError } = require('./errors');

/* Headers that tell the browser to be strict with this site. */
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src https://fonts.gstatic.com; img-src 'self' data: blob: https://*.public.blob.vercel-storage.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  next();
}

/* Changes must come from this site's own pages, as JSON. Blocks requests forged by other websites. */
function sameOriginJson(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const origin = req.headers.origin;
  if (origin) {
    let host = '';
    try { host = new URL(origin).host; } catch (e) { /* not a URL */ }
    if (host !== req.headers.host) return next(new HttpError(403, 'Request refused.'));
  }
  if (req.method !== 'DELETE' && !/^application\/json/.test(req.headers['content-type'] || '')) return next(new HttpError(415, 'Send JSON.'));
  next();
}

function noStore(req, res, next) { res.setHeader('Cache-Control', 'no-store'); next(); }

/* Lets the request through only when a valid admin session cookie is present. */
async function requireAdmin(req, res, next) {
  const admin = await auth.currentAdmin(req);
  if (!admin) throw new HttpError(401, 'Please log in.');
  req.admin = admin;
  next();
}

module.exports = { securityHeaders, sameOriginJson, noStore, requireAdmin };
