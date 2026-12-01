'use strict';
/* Everything that reads or writes products. No other file runs SQL on these tables.
   The optional last argument "q" lets a caller run these inside its own transaction. */
const crypto = require('crypto');
const db = require('../db');

function shape(row, sizes) {
  return {
    id: row.id, name: row.name, local: row.local, category: row.category, description: row.description,
    intensity: row.intensity, image: row.image, visible: row.visible === 1,
    sizes: sizes.map(s => ({ label: s.label, price: s.price }))
  };
}
async function writeSizes(q, productId, sizes) {
  await q('DELETE FROM product_sizes WHERE product_id = $1', [productId]);
  for (let i = 0; i < sizes.length; i++) {
    await q('INSERT INTO product_sizes (product_id, position, label, price) VALUES ($1, $2, $3, $4)', [productId, i, sizes[i].label, sizes[i].price]);
  }
}

async function list({ visibleOnly = false } = {}) {
  const rows = await db.query(`SELECT * FROM products ${visibleOnly ? 'WHERE visible = 1' : ''} ORDER BY position, created_at, id`);
  const sizes = await db.query('SELECT product_id, label, price FROM product_sizes ORDER BY product_id, position');
  const byProduct = new Map();
  for (const s of sizes) {
    if (!byProduct.has(s.product_id)) byProduct.set(s.product_id, []);
    byProduct.get(s.product_id).push(s);
  }
  return rows.map(r => shape(r, byProduct.get(r.id) || []));
}
async function get(id, q = db.query) {
  const rows = await q('SELECT * FROM products WHERE id = $1', [id]);
  if (!rows.length) return null;
  return shape(rows[0], await q('SELECT label, price FROM product_sizes WHERE product_id = $1 ORDER BY position', [id]));
}
async function create(p, q) {
  const id = crypto.randomBytes(6).toString('hex');
  const now = new Date().toISOString();
  const work = async run => {
    const next = (await run('SELECT COALESCE(MAX(position), 0) + 1 AS n FROM products'))[0].n;
    await run(`INSERT INTO products (id, name, local, category, description, intensity, image, visible, position, created_at, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [id, p.name, p.local || '', p.category || 'honey', p.description || '', p.intensity || 3, p.image || '', p.visible === false ? 0 : 1, next, now, now]);
    await writeSizes(run, id, p.sizes || []);
    return get(id, run);
  };
  return q ? work(q) : db.transaction(work);
}
async function update(id, p) {
  return db.transaction(async run => {
    await run(`UPDATE products SET name = $1, local = $2, category = $3, description = $4, intensity = $5, image = $6, visible = $7, updated_at = $8
               WHERE id = $9`,
      [p.name, p.local, p.category, p.description, p.intensity, p.image, p.visible ? 1 : 0, new Date().toISOString(), id]);
    await writeSizes(run, id, p.sizes);
    return get(id, run);
  });
}
async function remove(id) {
  await db.query('DELETE FROM products WHERE id = $1', [id]);
}

module.exports = { list, get, create, update, remove };
