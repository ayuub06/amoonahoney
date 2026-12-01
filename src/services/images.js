'use strict';
/* Photo storage. Two homes, chosen automatically:
   - Vercel Blob, when a Blob store is connected to the project (on Vercel)
   - the local uploads folder otherwise (on your own computer)
   Nothing else in the app knows where photos live. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');
const { HttpError } = require('../middleware/errors');

const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

function decode(dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) throw new HttpError(400, 'The photo must be a JPG, PNG or WebP image.');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > config.MAX_IMAGE_BYTES) throw new HttpError(400, 'The photo is too large (3 MB maximum).');
  // trust the bytes, not the label the browser sent
  const ext = (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) ? 'jpg'
    : buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ? 'png'
    : (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') ? 'webp' : null;
  if (!ext) throw new HttpError(400, 'That file is not a valid image.');
  return { buf, ext, name: crypto.randomBytes(12).toString('hex') + '.' + ext };
}

async function save(dataUrl) {
  const { buf, ext, name } = decode(dataUrl);
  if (config.USE_BLOB) {
    const { put } = require('@vercel/blob');
    const blob = await put('amoona/' + name, new Blob([buf], { type: TYPES[ext] }), { access: 'public', contentType: TYPES[ext] });
    return blob.url;
  }
  if (config.ON_VERCEL) throw new HttpError(500, 'Photo storage is not connected. In Vercel, open Storage and connect a Blob store to this project, then redeploy.');
  await fs.promises.mkdir(config.UPLOADS_DIR, { recursive: true });
  await fs.promises.writeFile(path.join(config.UPLOADS_DIR, name), buf);
  return '/uploads/' + name;
}

async function remove(url) {
  if (!url) return;
  try {
    if (/^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//.test(url)) {
      if (config.USE_BLOB) await require('@vercel/blob').del(url);
      return;
    }
    const name = path.basename(url);
    if (/^[a-f0-9]{24}\.(jpg|png|webp)$/.test(name)) await fs.promises.rm(path.join(config.UPLOADS_DIR, name), { force: true });
  } catch (e) { console.error('Could not delete photo', url, e.message); }   // a leftover file must not block the admin
}

/* What the admin page sends for a photo field:
   a new "data:" image replaces the photo, an empty string removes it, anything else keeps the current one. */
async function apply(current, incoming) {
  if (typeof incoming === 'string' && incoming.startsWith('data:')) { const url = await save(incoming); await remove(current); return url; }
  if (incoming === '') { await remove(current); return ''; }
  return current || '';
}

module.exports = { save, remove, apply };
