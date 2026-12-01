'use strict';
/* Admin API: account, login, products and shop settings. */
const express = require('express');
const auth = require('../services/auth');
const images = require('../services/images');
const products = require('../services/products');
const admins = require('../repositories/admins');
const settings = require('../repositories/settings');
const { requireAdmin } = require('../middleware/security');
const { HttpError } = require('../middleware/errors');

const router = express.Router();
const text = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

/* ---------- open routes: state, first-time setup, login, logout ---------- */
router.get('/state', (req, res) => {
  const admin = auth.currentAdmin(req);
  res.json({ needsSetup: admins.count() === 0, loggedIn: !!admin, username: admin ? admin.username : '' });
});

router.post('/setup', (req, res) => {
  if (admins.count() > 0) throw new HttpError(403, 'An admin account already exists.');
  const body = req.body || {};
  const username = text(body.username, 40), password = String(body.password || '');
  if (username.length < 3) throw new HttpError(400, 'The username needs at least 3 characters.');
  if (password.length < 8) throw new HttpError(400, 'The password needs at least 8 characters.');
  const { salt, hash } = auth.makeHash(password);
  auth.startSession(req, res, admins.create(username, salt, hash));
  res.json({ ok: true });
});

router.post('/login', (req, res) => {
  if (auth.isBlocked(req.ip)) throw new HttpError(429, 'Too many wrong tries. Wait 15 minutes and try again.');
  const body = req.body || {};
  const admin = admins.findByUsername(text(body.username, 40));
  if (!admin || !auth.passwordMatches(admin, String(body.password || ''))) {
    auth.recordFail(req.ip);
    throw new HttpError(401, 'Wrong username or password.');
  }
  auth.clearFails(req.ip);
  auth.startSession(req, res, admin.id);
  res.json({ ok: true });
});

router.post('/logout', (req, res) => { auth.endSession(req, res); res.json({ ok: true }); });

/* ---------- everything below needs a logged-in admin ---------- */
router.use(requireAdmin);

router.get('/products', (req, res) => res.json(products.listForAdmin()));
router.post('/products', (req, res) => res.json(products.add(req.body || {})));
router.put('/products/:id', (req, res) => res.json(products.change(req.params.id, req.body || {})));
router.delete('/products/:id', (req, res) => { products.remove(req.params.id); res.json({ ok: true }); });

router.put('/settings', (req, res) => {
  const body = req.body || {};
  const current = settings.all();
  res.json(settings.setMany({
    whatsapp: text(body.whatsapp, 20).replace(/\D/g, ''),
    priceNote: text(body.priceNote, 140),
    heroImage: images.apply(current.heroImage, body.heroImage)
  }));
});

router.post('/password', (req, res) => {
  const body = req.body || {};
  if (!auth.passwordMatches(req.admin, String(body.current || ''))) throw new HttpError(400, 'The current password is wrong.');
  if (String(body.next || '').length < 8) throw new HttpError(400, 'The new password needs at least 8 characters.');
  const { salt, hash } = auth.makeHash(String(body.next));
  admins.setPassword(req.admin.id, salt, hash);
  admins.deleteSessionsOf(req.admin.id);          // log out everywhere, then keep this browser logged in
  auth.startSession(req, res, req.admin.id);
  res.json({ ok: true });
});

module.exports = router;
