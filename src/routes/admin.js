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
router.get('/state', async (req, res) => {
  const admin = await auth.currentAdmin(req);
  res.json({ needsSetup: (await admins.count()) === 0, loggedIn: !!admin, username: admin ? admin.username : '' });
});

router.post('/setup', async (req, res) => {
  if ((await admins.count()) > 0) throw new HttpError(403, 'An admin account already exists.');
  const body = req.body || {};
  const username = text(body.username, 40), password = String(body.password || '');
  if (username.length < 3) throw new HttpError(400, 'The username needs at least 3 characters.');
  if (password.length < 8) throw new HttpError(400, 'The password needs at least 8 characters.');
  const { salt, hash } = auth.makeHash(password);
  await auth.startSession(req, res, await admins.create(username, salt, hash));
  res.json({ ok: true });
});

router.post('/login', async (req, res) => {
  if (auth.isBlocked(req.ip)) throw new HttpError(429, 'Too many wrong tries. Wait 15 minutes and try again.');
  const body = req.body || {};
  const admin = await admins.findByUsername(text(body.username, 40));
  if (!admin || !auth.passwordMatches(admin, String(body.password || ''))) {
    auth.recordFail(req.ip);
    throw new HttpError(401, 'Wrong username or password.');
  }
  auth.clearFails(req.ip);
  await auth.startSession(req, res, admin.id);
  res.json({ ok: true });
});

router.post('/logout', async (req, res) => { await auth.endSession(req, res); res.json({ ok: true }); });

/* ---------- everything below needs a logged-in admin ---------- */
router.use(requireAdmin);

router.get('/products', async (req, res) => res.json(await products.listForAdmin()));
router.post('/products', async (req, res) => res.json(await products.add(req.body || {})));
router.put('/products/:id', async (req, res) => res.json(await products.change(req.params.id, req.body || {})));
router.delete('/products/:id', async (req, res) => { await products.remove(req.params.id); res.json({ ok: true }); });

router.put('/settings', async (req, res) => {
  const body = req.body || {};
  const current = await settings.all();
  await settings.setMany({
    whatsapp: text(body.whatsapp, 20).replace(/\D/g, ''),
    priceNote: text(body.priceNote, 140),
    heroImage: await images.apply(current.heroImage, body.heroImage)
  });
  res.json(await settings.all());
});

router.post('/password', async (req, res) => {
  const body = req.body || {};
  if (!auth.passwordMatches(req.admin, String(body.current || ''))) throw new HttpError(400, 'The current password is wrong.');
  if (String(body.next || '').length < 8) throw new HttpError(400, 'The new password needs at least 8 characters.');
  const { salt, hash } = auth.makeHash(String(body.next));
  await admins.setPassword(req.admin.id, salt, hash);
  await admins.deleteSessionsOf(req.admin.id);    // log out everywhere, then keep this browser logged in
  await auth.startSession(req, res, req.admin.id);
  res.json({ ok: true });
});

module.exports = router;
