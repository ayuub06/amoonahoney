'use strict';
/* Photo storage. Today photos are files in the uploads folder.
   To move to a cloud storage service later, only this file has to change. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');
const { HttpError } = require('../middleware/errors');

function save(dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) throw new HttpError(400, 'The photo must be a JPG, PNG or WebP image.');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > config.MAX_IMAGE_BYTES) throw new HttpError(400, 'The photo is too large (6 MB maximum).');
  // trust the bytes, not the label the browser sent
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  const isWebp = buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP';
  if (!isJpg && !isPng && !isWebp) throw new HttpError(400, 'That file is not a valid image.');
  const name = crypto.randomBytes(12).toString('hex') + (isJpg ? '.jpg' : isPng ? '.png' : '.webp');
  fs.writeFileSync(path.join(config.UPLOADS_DIR, name), buf);
  return '/uploads/' + name;
}
function remove(url) {
  const name = path.basename(url || '');
  if (/^[a-f0-9]{24}\.(jpg|png|webp)$/.test(name)) fs.rm(path.join(config.UPLOADS_DIR, name), { force: true }, () => {});
}
/* What the admin page sends for a photo field:
   a new "data:" image replaces the photo, an empty string removes it, anything else keeps the current one. */
function apply(current, incoming) {
  if (typeof incoming === 'string' && incoming.startsWith('data:')) { const url = save(incoming); remove(current); return url; }
  if (incoming === '') { remove(current); return ''; }
  return current || '';
}

module.exports = { save, remove, apply };
