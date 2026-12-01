'use strict';
/* AmoonaHoney admin: log in, then add, edit, hide or delete products and change shop settings. */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(method, url, body) {
  const r = await fetch(url, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  let data = {}; try { data = await r.json(); } catch (e) {}
  if (r.status === 401 && url !== '/api/admin/login') { show('login'); throw new Error(data.error || 'Please log in again.'); }
  if (!r.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}
let toastTimer;
function toast(msg, bad) {
  const t = $('#toast'); t.textContent = msg; t.classList.toggle('bad', !!bad); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
function show(view) { ['setup', 'login', 'app'].forEach(v => { $('#view-' + v).hidden = v !== view; }); }

/* shrink a chosen photo in the browser so uploads stay small and fast */
function readPhoto(file, maxSide) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error('Choose a JPG, PNG or WebP photo.'));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That photo could not be opened.')); };
    img.src = url;
  });
}
/* one photo picker: preview box, file button, remove button, drag and drop */
function photoPicker(prefix, maxSide) {
  const prev = $(`#${prefix}-prev`), hint = $(`#${prefix}-hint`), rm = $(`#${prefix}-rm`), file = $(`#${prefix}-file`), drop = $(`#${prefix}-drop`);
  let value;                               // undefined = unchanged, '' = removed, 'data:…' = new photo
  function paint(src) { prev.hidden = !src; hint.hidden = !!src; rm.hidden = !src; if (src) prev.src = src; else prev.removeAttribute('src'); }
  async function take(f) { if (!f) return; try { value = await readPhoto(f, maxSide); paint(value); } catch (e) { toast(e.message, true); } }
  file.onchange = () => { take(file.files[0]); file.value = ''; };
  rm.onclick = () => { value = ''; paint(''); };
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]); };
  return { set(src) { value = undefined; paint(src); }, get: () => value };
}
const prodPhoto = photoPicker('p', 1400), heroPhoto = photoPicker('s', 2200);

/* ---------- tabs ---------- */
const TABS = ['products', 'edit', 'site', 'account'];
function tab(name) {
  TABS.forEach(t => { $('#tab-' + t).hidden = t !== name; });
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === (name === 'edit' ? 'products' : name)));
  scrollTo(0, 0);
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => tab(b.dataset.tab));

/* ---------- products ---------- */
let products = [], editing = null;
async function loadProducts() { products = await api('GET', '/api/admin/products'); drawList(); }
function drawList() {
  const list = $('#list');
  const shown = products.filter(p => p.visible).length;
  $('#prodCount').textContent = products.length ? `${products.length} products, ${shown} shown in the shop` : '';
  if (!products.length) { list.innerHTML = '<div class="empty">No products yet. Press “Add product” to create the first one.</div>'; return; }
  list.innerHTML = '';
  products.forEach(p => {
    const from = Math.min(...p.sizes.map(s => s.price));
    const el = document.createElement('article'); el.className = 'item';
    el.innerHTML = `${p.image ? `<img class="thumb" src="${esc(p.image)}" alt="">` : `<div class="thumb">${esc(p.name.charAt(0).toUpperCase())}</div>`}
      <div><h2>${esc(p.name)}</h2>
        <div class="tags"><span class="pill">${esc(p.category)}</span><span class="pill ${p.visible ? 'on' : 'off'}">${p.visible ? 'Shown' : 'Hidden'}</span>
        <span>${p.sizes.length} size${p.sizes.length > 1 ? 's' : ''}, from ${from} MAD</span></div></div>
      <div class="acts"><button class="btn ghost" data-a="edit">Edit</button><button class="btn ghost" data-a="vis">${p.visible ? 'Hide' : 'Show'}</button><button class="btn danger" data-a="del">Delete</button></div>`;
    el.querySelector('[data-a=edit]').onclick = () => openForm(p);
    el.querySelector('[data-a=vis]').onclick = async () => {
      try { await api('PUT', '/api/admin/products/' + p.id, { ...p, image: undefined, visible: !p.visible }); await loadProducts(); toast(p.visible ? 'Hidden from the shop' : 'Now shown in the shop'); }
      catch (e) { toast(e.message, true); }
    };
    const del = el.querySelector('[data-a=del]');
    del.onclick = async () => {
      if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Press again to delete'; setTimeout(() => { del.classList.remove('sure'); del.textContent = 'Delete'; }, 3500); return; }
      try { await api('DELETE', '/api/admin/products/' + p.id); await loadProducts(); toast('Product deleted'); } catch (e) { toast(e.message, true); }
    };
    list.appendChild(el);
  });
}
function sizeRow(label, price) {
  const r = document.createElement('div'); r.className = 'size';
  r.innerHTML = `<input aria-label="Size" maxlength="20" placeholder="250 g" value="${esc(label || '')}"><input aria-label="Price in MAD" type="number" min="0" step="0.01" placeholder="Price" value="${price == null ? '' : esc(price)}"><button type="button" aria-label="Remove this size">×</button>`;
  r.querySelector('button').onclick = () => { if ($('#p-sizes').children.length > 1) r.remove(); };
  $('#p-sizes').appendChild(r);
}
function openForm(p) {
  editing = p || null;
  $('#editTitle').textContent = p ? 'Edit product' : 'Add product';
  $('#p-name').value = p ? p.name : ''; $('#p-local').value = p ? p.local : '';
  $('#p-cat').value = p ? p.category : 'honey'; $('#p-desc').value = p ? p.description : '';
  $('#p-int').value = p ? p.intensity : 3; $('#p-intv').textContent = $('#p-int').value;
  $('#p-vis').checked = p ? p.visible : true; $('#prodErr').textContent = '';
  $('#p-sizes').innerHTML = ''; (p ? p.sizes : [{ label: '250 g' }, { label: '500 g' }]).forEach(s => sizeRow(s.label, s.price));
  prodPhoto.set(p ? p.image : '');
  tab('edit'); $('#p-name').focus();
}
$('#addBtn').onclick = () => openForm(null);
$('#cancelEdit').onclick = () => tab('products');
$('#p-addsize').onclick = () => { if ($('#p-sizes').children.length < 6) sizeRow(); };
$('#p-int').oninput = () => { $('#p-intv').textContent = $('#p-int').value; };
$('#prodForm').onsubmit = async e => {
  e.preventDefault();
  const sizes = [...$('#p-sizes').children].map(r => { const i = r.querySelectorAll('input'); return { label: i[0].value.trim(), price: parseFloat(i[1].value) }; }).filter(s => s.label && !isNaN(s.price));
  const body = { name: $('#p-name').value, local: $('#p-local').value, category: $('#p-cat').value, description: $('#p-desc').value,
    intensity: +$('#p-int').value, visible: $('#p-vis').checked, sizes, image: prodPhoto.get() };
  const btn = $('#p-save'); btn.disabled = true; $('#prodErr').textContent = '';
  try {
    if (editing) await api('PUT', '/api/admin/products/' + editing.id, body); else await api('POST', '/api/admin/products', body);
    await loadProducts(); tab('products'); toast(editing ? 'Product saved' : 'Product added');
  } catch (err) { $('#prodErr').textContent = err.message; }
  btn.disabled = false;
};

/* ---------- shop settings ---------- */
async function loadSettings() {
  const s = await api('GET', '/api/settings');
  $('#s-wa').value = s.whatsapp || ''; $('#s-note').value = s.priceNote || ''; heroPhoto.set(s.heroImage || '');
}
$('#siteForm').onsubmit = async e => {
  e.preventDefault(); $('#siteErr').textContent = '';
  try { const s = await api('PUT', '/api/admin/settings', { whatsapp: $('#s-wa').value, priceNote: $('#s-note').value, heroImage: heroPhoto.get() }); heroPhoto.set(s.heroImage); $('#s-wa').value = s.whatsapp; toast('Settings saved'); }
  catch (err) { $('#siteErr').textContent = err.message; }
};

/* ---------- account ---------- */
$('#passForm').onsubmit = async e => {
  e.preventDefault(); $('#passErr').textContent = '';
  try { await api('POST', '/api/admin/password', { current: $('#a-cur').value, next: $('#a-new').value }); e.target.reset(); toast('Password changed'); }
  catch (err) { $('#passErr').textContent = err.message; }
};
$('#logout').onclick = async () => { try { await api('POST', '/api/admin/logout', {}); } catch (e) {} show('login'); };

/* ---------- log in and first-time setup ---------- */
$('#setupForm').onsubmit = async e => {
  e.preventDefault(); const err = $('#setupErr'); err.textContent = '';
  if ($('#su-pass').value !== $('#su-pass2').value) { err.textContent = 'The two passwords are not the same.'; return; }
  try { await api('POST', '/api/admin/setup', { username: $('#su-user').value, password: $('#su-pass').value }); await enter(); } catch (x) { err.textContent = x.message; }
};
$('#loginForm').onsubmit = async e => {
  e.preventDefault(); $('#loginErr').textContent = '';
  try { await api('POST', '/api/admin/login', { username: $('#li-user').value, password: $('#li-pass').value }); $('#li-pass').value = ''; await enter(); }
  catch (x) { $('#loginErr').textContent = x.message; }
};
async function enter() {
  const st = await api('GET', '/api/admin/state');
  if (st.needsSetup) return show('setup');
  if (!st.loggedIn) return show('login');
  $('#who').textContent = st.username; show('app'); tab('products');
  await Promise.all([loadProducts(), loadSettings()]);
}
enter().catch(e => toast(e.message, true));
