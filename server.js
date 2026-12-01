'use strict';
/*
 * AmoonaHoney server — no dependencies, just Node.js (version 16 or newer).
 * Start it with:  node server.js   then open http://localhost:3000
 *
 * - Serves the shop from /public
 * - Stores products, settings and the admin account in data/db.json
 * - Stores uploaded photos in public/uploads
 * - Admin panel at /admin (create the admin account on first visit)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
/* On a host, set DATA_DIR to a persistent disk (for example /data) so products and photos survive restarts. */
const DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data');
const UPLOADS = process.env.DATA_DIR ? path.join(DATA, 'uploads') : path.join(PUB, 'uploads');
const DB_FILE = path.join(DATA, 'db.json');
const MAX_BODY = 9 * 1024 * 1024;      // request size limit
const MAX_IMAGE = 6 * 1024 * 1024;     // one photo
const SESSION_HOURS = 12;
const CATEGORIES = ['honey', 'amlou', 'other'];

fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(UPLOADS, { recursive: true });

/* ---------------- database (one JSON file) ---------------- */
let db;
function newId() { return crypto.randomBytes(6).toString('hex'); }
function loadDb() {
  if (fs.existsSync(DB_FILE)) {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } else {
    db = {
      admin: null,
      settings: { whatsapp: '', heroImage: '', priceNote: 'Example prices in dirhams, to be confirmed.' },
      products: require('./seed.js').map(p => ({ id: newId(), image: '', visible: true, ...p }))
    };
    saveDb();
  }
}
function saveDb() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
loadDb();

/* ---------------- passwords and sessions ---------------- */
function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}
function checkPassword(password) {
  if (!db.admin) return false;
  const a = Buffer.from(hashPassword(password, db.admin.salt), 'hex');
  const b = Buffer.from(db.admin.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function setPassword(username, password) {
  const salt = crypto.randomBytes(16).toString('hex');
  db.admin = { username, salt, hash: hashPassword(password, salt) };
  saveDb();
}
const sessions = new Map();           // token -> expiry time
function startSession(req, res) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_HOURS * 3600e3);
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `amoona_sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_HOURS * 3600}${secure}`);
}
function sessionToken(req) {
  const m = /(?:^|;\s*)amoona_sid=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  return m ? m[1] : null;
}
function isLoggedIn(req) {
  const t = sessionToken(req);
  if (!t || !sessions.has(t)) return false;
  if (sessions.get(t) < Date.now()) { sessions.delete(t); return false; }
  return true;
}
/* slow down password guessing: 5 wrong tries, then a 15 minute wait */
const fails = new Map();
function blocked(ip) { const f = fails.get(ip); return f && f.n >= 5 && f.until > Date.now(); }
function fail(ip) {
  const f = fails.get(ip);
  if (!f || f.until < Date.now()) fails.set(ip, { n: 1, until: Date.now() + 15 * 60e3 });
  else f.n++;
}

/* ---------------- helpers ---------------- */
function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readJson(req) {
  return new Promise((resolve, reject) => {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return reject(new Error('Send JSON'));
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > MAX_BODY) { reject(new Error('That is too large. Use a smaller photo.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(new Error('Invalid JSON')); } });
    req.on('error', reject);
  });
}
function text(v, max) { return String(v == null ? '' : v).trim().slice(0, max); }

function saveImage(dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) throw new Error('The photo must be a JPG, PNG or WebP image.');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX_IMAGE) throw new Error('The photo is too large (6 MB maximum).');
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a';
  const isWebp = buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP';
  if (!isJpg && !isPng && !isWebp) throw new Error('That file is not a valid image.');
  const name = crypto.randomBytes(12).toString('hex') + (isJpg ? '.jpg' : isPng ? '.png' : '.webp');
  fs.writeFileSync(path.join(UPLOADS, name), buf);
  return '/uploads/' + name;
}
function removeImage(url) {
  const name = path.basename(url || '');
  if (/^[a-f0-9]{24}\.(jpg|png|webp)$/.test(name)) fs.rm(path.join(UPLOADS, name), { force: true }, () => {});
}
/* image field: a new data URL replaces the photo, '' removes it, anything else keeps it */
function applyImage(current, incoming) {
  if (typeof incoming === 'string' && incoming.startsWith('data:')) { const url = saveImage(incoming); removeImage(current); return url; }
  if (incoming === '') { removeImage(current); return ''; }
  return current || '';
}
function cleanProduct(body, old) {
  const name = text(body.name, 80);
  if (!name) throw new Error('Give the product a name.');
  const category = CATEGORIES.includes(body.category) ? body.category : 'honey';
  const sizes = (Array.isArray(body.sizes) ? body.sizes : []).slice(0, 6)
    .map(s => ({ label: text(s && s.label, 20), price: Math.round(Number(s && s.price) * 100) / 100 }))
    .filter(s => s.label && Number.isFinite(s.price) && s.price >= 0 && s.price <= 100000);
  if (!sizes.length) throw new Error('Add at least one size with a price.');
  const intensity = Math.min(5, Math.max(1, parseInt(body.intensity, 10) || 3));
  return {
    id: old ? old.id : newId(),
    name, category, sizes, intensity,
    local: text(body.local, 80),
    description: text(body.description, 600),
    visible: body.visible !== false,
    image: applyImage(old ? old.image : '', body.image)
  };
}

/* ---------------- API ---------------- */
async function api(req, res, url) {
  const route = req.method + ' ' + url.pathname;
  const ip = req.socket.remoteAddress || '';

  // Public
  if (route === 'GET /api/products') return send(res, 200, db.products.filter(p => p.visible));
  if (route === 'GET /api/settings') return send(res, 200, db.settings);
  if (route === 'GET /api/admin/state') return send(res, 200, { needsSetup: !db.admin, loggedIn: isLoggedIn(req), username: db.admin ? db.admin.username : '' });

  // Changes must come from this site itself
  if (req.method !== 'GET') {
    const origin = req.headers.origin;
    if (origin) { let host = ''; try { host = new URL(origin).host; } catch (e) {} if (host !== req.headers.host) return send(res, 403, { error: 'Request refused.' }); }
  }

  if (route === 'POST /api/admin/setup') {
    if (db.admin) return send(res, 403, { error: 'An admin account already exists.' });
    const b = await readJson(req), username = text(b.username, 40), password = String(b.password || '');
    if (username.length < 3) return send(res, 400, { error: 'The username needs at least 3 characters.' });
    if (password.length < 8) return send(res, 400, { error: 'The password needs at least 8 characters.' });
    setPassword(username, password); startSession(req, res);
    return send(res, 200, { ok: true });
  }
  if (route === 'POST /api/admin/login') {
    if (blocked(ip)) return send(res, 429, { error: 'Too many wrong tries. Wait 15 minutes and try again.' });
    const b = await readJson(req);
    if (!db.admin || text(b.username, 40) !== db.admin.username || !checkPassword(String(b.password || ''))) {
      fail(ip); return send(res, 401, { error: 'Wrong username or password.' });
    }
    fails.delete(ip); startSession(req, res);
    return send(res, 200, { ok: true });
  }
  if (route === 'POST /api/admin/logout') {
    sessions.delete(sessionToken(req));
    res.setHeader('Set-Cookie', 'amoona_sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return send(res, 200, { ok: true });
  }

  // Everything below needs a logged-in admin
  if (!url.pathname.startsWith('/api/admin/')) return send(res, 404, { error: 'Not found' });
  if (!isLoggedIn(req)) return send(res, 401, { error: 'Please log in.' });

  if (route === 'GET /api/admin/products') return send(res, 200, db.products);
  if (route === 'POST /api/admin/products') {
    const p = cleanProduct(await readJson(req), null);
    db.products.push(p); saveDb();
    return send(res, 200, p);
  }
  const m = /^\/api\/admin\/products\/([a-f0-9]{12})$/.exec(url.pathname);
  if (m) {
    const i = db.products.findIndex(p => p.id === m[1]);
    if (i < 0) return send(res, 404, { error: 'This product no longer exists.' });
    if (req.method === 'PUT') { db.products[i] = cleanProduct(await readJson(req), db.products[i]); saveDb(); return send(res, 200, db.products[i]); }
    if (req.method === 'DELETE') { removeImage(db.products[i].image); db.products.splice(i, 1); saveDb(); return send(res, 200, { ok: true }); }
  }
  if (route === 'PUT /api/admin/settings') {
    const b = await readJson(req);
    db.settings.whatsapp = text(b.whatsapp, 20).replace(/\D/g, '');
    db.settings.priceNote = text(b.priceNote, 140);
    db.settings.heroImage = applyImage(db.settings.heroImage, b.heroImage);
    saveDb();
    return send(res, 200, db.settings);
  }
  if (route === 'POST /api/admin/password') {
    const b = await readJson(req);
    if (!checkPassword(String(b.current || ''))) return send(res, 400, { error: 'The current password is wrong.' });
    if (String(b.next || '').length < 8) return send(res, 400, { error: 'The new password needs at least 8 characters.' });
    setPassword(db.admin.username, String(b.next));
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: 'Not found' });
}

/* ---------------- static files ---------------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
function serveFile(req, res, url) {
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); return res.end(); }
  if (rel === '/') rel = '/index.html';
  if (rel === '/admin' || rel === '/admin/') rel = '/admin.html';
  const inUploads = rel.startsWith('/uploads/');
  const base = inUploads ? UPLOADS : PUB;
  const file = path.join(base, path.normalize(inUploads ? rel.slice('/uploads'.length) : rel));
  if (!file.startsWith(base + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Page not found'); }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': rel.startsWith('/uploads/') ? 'public, max-age=604800' : 'no-cache'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src https://fonts.gstatic.com; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    api(req, res, url).catch(e => { if (!res.headersSent) send(res, 400, { error: e.message || 'Something went wrong.' }); });
  } else if (req.method === 'GET' || req.method === 'HEAD') {
    serveFile(req, res, url);
  } else { res.writeHead(405); res.end(); }
}).listen(PORT, () => {
  console.log('AmoonaHoney is running.');
  console.log('  Shop:   http://localhost:' + PORT);
  console.log('  Admin:  http://localhost:' + PORT + '/admin' + (db.admin ? '' : '   (first visit: create your admin account)'));
});