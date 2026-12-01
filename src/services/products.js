'use strict';
/* Business rules for products: what a valid product is, and what happens to its photo. */
const config = require('../config');
const repo = require('../repositories/products');
const images = require('./images');
const { HttpError } = require('../middleware/errors');

const text = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

async function clean(body, existing) {
  const name = text(body.name, 80);
  if (!name) throw new HttpError(400, 'Give the product a name.');
  const sizes = (Array.isArray(body.sizes) ? body.sizes : []).slice(0, 6)
    .map(s => ({ label: text(s && s.label, 20), price: Math.round(Number(s && s.price) * 100) / 100 }))
    .filter(s => s.label && Number.isFinite(s.price) && s.price >= 0 && s.price <= 100000);
  if (!sizes.length) throw new HttpError(400, 'Add at least one size with a price.');
  return {
    name, sizes,
    local: text(body.local, 80),
    category: config.CATEGORIES.includes(body.category) ? body.category : 'honey',
    description: text(body.description, 600),
    intensity: Math.min(5, Math.max(1, parseInt(body.intensity, 10) || 3)),
    visible: body.visible !== false,
    image: await images.apply(existing ? existing.image : '', body.image)    // last, so a refused product uploads nothing
  };
}

const listForShop = () => repo.list({ visibleOnly: true });
const listForAdmin = () => repo.list();
const add = async body => repo.create(await clean(body, null));
async function change(id, body) {
  const existing = await repo.get(id);
  if (!existing) throw new HttpError(404, 'This product no longer exists.');
  return repo.update(id, await clean(body, existing));
}
async function remove(id) {
  const existing = await repo.get(id);
  if (!existing) throw new HttpError(404, 'This product no longer exists.');
  await repo.remove(id);
  await images.remove(existing.image);
}

module.exports = { listForShop, listForAdmin, add, change, remove };
