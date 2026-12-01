'use strict';
/* Everything that reads or writes products. No other file runs SQL on these tables. */
const crypto = require('crypto');
const { db, transaction } = require('../db');

function shape(row, sizes) {
  return {
    id: row.id, name: row.name, local: row.local, category: row.category, description: row.description,
    intensity: row.intensity, image: row.image, visible: row.visible === 1,
    sizes: sizes.map(s => ({ label: s.label, price: s.price }))
  };
}
function sizesByProduct() {
  const map = new Map();
  for (const s of db.prepare('SELECT product_id, label, price FROM product_sizes ORDER BY position, id').all()) {
    if (!map.has(s.product_id)) map.set(s.product_id, []);
    map.get(s.product_id).push(s);
  }
  return map;
}
function writeSizes(productId, sizes) {
  db.prepare('DELETE FROM product_sizes WHERE product_id = ?').run(productId);
  const insert = db.prepare('INSERT INTO product_sizes (product_id, label, price, position) VALUES (?, ?, ?, ?)');
  sizes.forEach((s, i) => insert.run(productId, s.label, s.price, i));
}

function list({ visibleOnly = false } = {}) {
  const rows = db.prepare(`SELECT * FROM products ${visibleOnly ? 'WHERE visible = 1' : ''} ORDER BY position, created_at, rowid`).all();
  const sizes = sizesByProduct();
  return rows.map(r => shape(r, sizes.get(r.id) || []));
}
function get(id) {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!row) return null;
  return shape(row, db.prepare('SELECT label, price FROM product_sizes WHERE product_id = ? ORDER BY position, id').all(id));
}
function create(p) {
  const id = crypto.randomBytes(6).toString('hex');
  const next = db.prepare('SELECT COALESCE(MAX(position), 0) + 1 AS n FROM products').get().n;
  transaction(() => {
    db.prepare(`INSERT INTO products (id, name, local, category, description, intensity, image, visible, position)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, p.name, p.local || '', p.category || 'honey', p.description || '', p.intensity || 3, p.image || '', p.visible === false ? 0 : 1, next);
    writeSizes(id, p.sizes || []);
  });
  return get(id);
}
function update(id, p) {
  transaction(() => {
    db.prepare(`UPDATE products SET name = ?, local = ?, category = ?, description = ?, intensity = ?, image = ?, visible = ?,
                updated_at = datetime('now') WHERE id = ?`)
      .run(p.name, p.local, p.category, p.description, p.intensity, p.image, p.visible ? 1 : 0, id);
    writeSizes(id, p.sizes);
  });
  return get(id);
}
function remove(id) {
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
}

module.exports = { list, get, create, update, remove };
