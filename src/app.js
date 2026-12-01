'use strict';
/* Builds the Express app: security, API routes, then the shop and admin pages.
   Vercel loads this file directly (it exports the app). On your computer, start.js runs it. */
const express = require('express');
const config = require('./config');
const { securityHeaders, sameOriginJson, noStore } = require('./middleware/security');
const { HttpError, errorHandler } = require('./middleware/errors');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);                         // the host's HTTPS proxy sits in front of the app
app.use(securityHeaders);

// API
app.use('/api', noStore, sameOriginJson, express.json({ limit: config.BODY_LIMIT }));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/public'));
app.use('/api', (req, res, next) => next(new HttpError(404, 'Not found')));

// Pages and files. On Vercel the public folder is served by its CDN, so these two lines only matter locally.
app.get('/admin', (req, res) => res.redirect('/admin.html'));
app.use('/uploads', express.static(config.UPLOADS_DIR, { index: false, maxAge: '7d' }));
app.use(express.static(config.PUBLIC_DIR));
app.use((req, res) => res.status(404).type('text').send('Page not found'));

app.use(errorHandler);

module.exports = app;
