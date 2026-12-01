/* AmoonaHoney shop. Products and settings come from the server (see /admin to change them). */
const $ = (s, r=document) => r.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let WA = '';   // WhatsApp number from the shop settings

/* jar colours, used when a product has no photo: [glow, honey top, honey bottom] */
const TONES = {
  honey: [['#f6a800','#f7b21a','#a04a06'],['#e8742a','#d9781c','#6a2a05'],['#ffd15a','#ffd45e','#c98a10']],
  amlou: [['#f6a800','#c98b4a','#6e3d14'],['#ffd15a','#d7a05a','#7c4a18'],['#e8742a','#cf9450','#703f15']],
  other: [['#8fd17a','#e9d38a','#8a6a1c'],['#f6a800','#f7b21a','#a04a06'],['#ffd15a','#ffd45e','#c98a10']]
};

/* ---- jar illustration ---- */
function jar(p, c1, c2){
  const amlou = p.category === 'amlou', top = amlou ? 96 : 84;
  const w = y => `M0 ${y}Q50 ${y-9} 100 ${y}T200 ${y}V260H0z`, w2 = y => `M0 ${y}Q50 ${y+9} 100 ${y}T200 ${y}V260H0z`;
  return `<svg class="jar" viewBox="0 0 200 260" role="img" aria-label="Jar of ${esc(p.name)}">
  <defs><linearGradient id="g-${p.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
  <clipPath id="c-${p.id}"><path d="M40 72Q40 52 62 52H138Q160 52 160 72V218Q160 244 134 244H66Q40 244 40 218z"/></clipPath></defs>
  <rect x="50" y="16" width="100" height="32" rx="7" fill="${amlou ? '#2c3f8f' : '#22160d'}"/><rect x="50" y="26" width="100" height="4" fill="rgba(255,255,255,.18)"/>
  <rect x="58" y="46" width="84" height="10" fill="rgba(245,234,214,.3)"/>
  <path d="M40 72Q40 52 62 52H138Q160 52 160 72V218Q160 244 134 244H66Q40 244 40 218z" fill="rgba(245,234,214,.1)" stroke="rgba(245,234,214,.5)" stroke-width="2.5"/>
  <g clip-path="url(#c-${p.id})"><path fill="url(#g-${p.id})" d="${w(top)}">${calm ? '' : `<animate attributeName="d" dur="5s" repeatCount="indefinite" values="${w(top)};${w2(top)};${w(top)}"/>`}</path>
  ${amlou ? '' : [[70,3],[118,2],[96,4]].map(([x,r],i)=>`<circle cx="${x}" cy="230" r="${r}" fill="rgba(255,240,190,.55)">${calm?'':`<animate attributeName="cy" from="238" to="${top}" dur="${4+i*1.3}s" begin="${i*.9}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;0" dur="${4+i*1.3}s" begin="${i*.9}s" repeatCount="indefinite"/>`}</circle>`).join('')}</g>
  <rect x="58" y="130" width="84" height="66" rx="8" fill="#f5ead6"/>
  <path d="M100 138 108 146 100 154 92 146z" fill="${c2}"/>
  <text x="100" y="172" text-anchor="middle" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="12" fill="#22160d">AMOONA</text>
  <text x="100" y="186" text-anchor="middle" font-family="Instrument Sans,sans-serif" font-size="8.5" letter-spacing="1" fill="#22160d">${esc(p.name.toUpperCase().slice(0,20))}</text>
  <path d="M52 78V200" stroke="rgba(255,255,255,.45)" stroke-width="5" stroke-linecap="round"/></svg>`;
}

/* ---- product cards ---- */
function card(p, i){
  const [tone, c1, c2] = (TONES[p.category] || TONES.other)[i % 3];
  const el = document.createElement('article');
  el.className = 'card rv'; el.style.setProperty('--tone', tone); el.style.setProperty('--d', ((i%3)*0.12)+'s');
  el.innerHTML = `<div class="jarbox ${p.image ? 'has-photo' : ''}">${p.image ? `<img class="photo" src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">` : jar(p, c1, c2)}</div>
    <div class="local">${esc(p.local)}</div><h3>${esc(p.name)}</h3><p class="desc">${esc(p.description)}</p>
    <dl class="meta"><dt>${p.category === 'honey' ? 'Intensity' : 'Richness'}</dt><dd class="hexes" aria-label="${p.intensity} of 5">${[1,2,3,4,5].map(n=>`<i class="${n<=p.intensity?'on':''}"></i>`).join('')}</dd></dl>
    <div class="sizes" role="group" aria-label="Size">${p.sizes.map((s,n)=>`<button type="button" aria-pressed="${n===0}" data-n="${n}">${esc(s.label)}</button>`).join('')}</div>
    <div class="buy"><div class="price"><span>${p.sizes[0].price}</span><small>MAD</small></div><button type="button" class="add">Add to basket</button></div>`;
  let pick = 0;
  const priceEl = $('.price span', el);
  el.querySelectorAll('.sizes button').forEach(b => b.addEventListener('click', () => {
    el.querySelectorAll('.sizes button').forEach(x => x.setAttribute('aria-pressed', x === b));
    const from = p.sizes[pick].price; pick = +b.dataset.n; tween(priceEl, from, p.sizes[pick].price, 350);
  }));
  const add = $('.add', el);
  add.addEventListener('click', () => {
    addToBag(p, pick); add.textContent = 'Added'; add.classList.add('ok');
    setTimeout(() => { add.textContent = 'Add to basket'; add.classList.remove('ok'); }, 1100);
  });
  if (!calm && matchMedia('(hover:hover)').matches){
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), x = (e.clientX-r.left)/r.width, y = (e.clientY-r.top)/r.height;
      el.style.setProperty('--ry', ((x-.5)*10)+'deg'); el.style.setProperty('--rx', ((.5-y)*8)+'deg');
      el.style.setProperty('--mx', (x*100)+'%'); el.style.setProperty('--my', (y*100)+'%');
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--rx','0deg'); el.style.setProperty('--ry','0deg'); });
  }
  return el;
}

/* ---- load products and settings from the server ---- */
async function loadShop(){
  const boxes = {honey: $('#honeyCards'), amlou: $('#amlouCards'), other: $('#otherCards')};
  try {
    const [products, settings] = await Promise.all([fetch('/api/products').then(r => r.json()), fetch('/api/settings').then(r => r.json())]);
    WA = settings.whatsapp || '';
    if (settings.heroImage){ const hero = $('#hero'); hero.style.backgroundImage = `url("${encodeURI(settings.heroImage)}")`; hero.classList.add('photo'); }
    document.querySelectorAll('[data-note]').forEach(n => { n.textContent = settings.priceNote || ''; });
    const n = {honey:0, amlou:0, other:0};
    products.forEach(p => { const k = boxes[p.category] ? p.category : 'other'; const el = card(p, n[k]++); boxes[k].appendChild(el); io.observe(el); });
    $('#more').hidden = n.other === 0;
    $('#statN').textContent = products.length;
    for (const k of ['honey','amlou']) if (!n[k]) boxes[k].innerHTML = '<p>New jars are on their way. Please come back soon.</p>';
    drawBag();
  } catch (e) {
    boxes.honey.innerHTML = '<p>The products could not be loaded. Start the server with “node server.js” and open http://localhost:3000.</p>';
  }
}

function tween(el, a, b, ms){
  if (calm){ el.textContent = b; return; }
  const t0 = performance.now();
  (function f(t){ const k = Math.min(1,(t-t0)/ms); el.textContent = Math.round(a+(b-a)*(1-Math.pow(1-k,3))); if(k<1) requestAnimationFrame(f); })(t0);
}

/* ---- basket ---- */
const bag = [];
function addToBag(p, n){
  const key = p.id+'|'+n, hit = bag.find(x => x.key===key);
  hit ? hit.q++ : bag.push({key, name:p.name, size:p.sizes[n].label, price:p.sizes[n].price, q:1});
  drawBag(); const b = $('#bagbtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
}
function orderText(){
  const total = bag.reduce((s,x)=>s+x.q*x.price,0);
  return 'Salam AmoonaHoney, I would like to order:\n' + bag.map(x=>`- ${x.q} x ${x.name} (${x.size})`).join('\n') + `\nEstimated total: ${total} MAD\nName:\nCity:`;
}
function drawBag(){
  const box = $('#items'), total = bag.reduce((s,x)=>s+x.q*x.price,0);
  $('#count').textContent = bag.reduce((s,x)=>s+x.q,0);
  $('#total').textContent = total + ' MAD';
  box.innerHTML = bag.length ? '' : '<p class="empty">Your basket is empty.<br>Add a jar of honey or amlou to begin.</p>';
  bag.forEach(x => {
    const r = document.createElement('div'); r.className = 'row';
    r.innerHTML = `<div><b>${esc(x.name)}</b><br><small>${esc(x.size)} · ${x.price} MAD</small></div>
      <div class="qty"><button type="button" aria-label="One less">−</button><span>${x.q}</span><button type="button" aria-label="One more">+</button></div>
      <div class="sum">${x.q*x.price} MAD</div>`;
    const [minus, plus] = r.querySelectorAll('button');
    minus.onclick = () => { if(--x.q<=0) bag.splice(bag.indexOf(x),1); drawBag(); };
    plus.onclick = () => { x.q++; drawBag(); };
    box.appendChild(r);
  });
  const txt = bag.length ? orderText() : '';
  $('#wa').href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(txt);
  $('#orderText').value = txt;
}
function openBag(on){ $('#bag').classList.toggle('open', on); $('#scrim').classList.toggle('open', on); if(on) $('#bagClose').focus(); }
$('#bagbtn').onclick = () => openBag(true);
$('#bagClose').onclick = $('#scrim').onclick = () => openBag(false);
addEventListener('keydown', e => { if(e.key==='Escape') openBag(false); });
$('#copy').onclick = async () => {
  const b = $('#copy'), t = $('#orderText');
  if(!bag.length){ b.textContent = 'Basket is empty'; setTimeout(()=>b.textContent='Copy order text',1400); return; }
  try { await navigator.clipboard.writeText(t.value); b.textContent = 'Copied'; }
  catch(e){ t.hidden = false; t.focus(); t.select(); b.textContent = 'Select the text below and copy it'; }
  setTimeout(()=>b.textContent='Copy order text',2200);
};
drawBag();

/* ---- small set-up: Tifinagh letters, marquee, drips ---- */
const tf = $('#tifi'); tf.innerHTML = [...tf.textContent].map((c,i)=> c===' ' ? ' ' : `<i style="--i:${i}">${c}</i>`).join('');
const words = ['Thyme honey','Daghmous','Mountain herbs','Almond amlou','Imintanout','High Atlas','Tamment'];
$('#band').innerHTML = [...words,...words,...words,...words].map(w=>`<span>${w}</span>`).join('');
function drips(id, n){
  const d = $(id); let h = '';
  for(let i=0;i<n;i++){ const w = 14+Math.random()*26; h += `<i style="left:${(i+Math.random()*.6)/n*100}%;--w:${w}px;--h:${30+Math.random()*90}px;--t:${3+Math.random()*4}s;--dl:${-Math.random()*5}s"></i>`; }
  d.innerHTML = h;
}
drips('#drips1', 14); drips('#drips2', 12);

/* ---- reveal on scroll, counters ---- */
const io = new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold:.14, rootMargin:'0px 0px -6% 0px'});
document.querySelectorAll('.rv').forEach(el => io.observe(el));
document.querySelectorAll('[data-to]').forEach(el => setTimeout(()=>tween(el, 0, +el.dataset.to, 1600), 900));

/* ---- scroll: nav, parallax, timeline fill ---- */
const m = [$('#m1'),$('#m2'),$('#m3')], sun = $('#sun'), tl = $('#tl'), nav = $('#nav');
let mx = 0, tick = false;
function onScroll(){
  const y = scrollY; nav.classList.toggle('solid', y > 40);
  if(!calm && y < innerHeight*1.2){
    m[0].style.transform = `translate(${mx*-8}px,${y*.22}px)`; m[1].style.transform = `translate(${mx*-18}px,${y*.12}px)`;
    m[2].style.transform = `translate(${mx*-34}px,${y*.03}px)`; sun.style.translate = `${mx*10}px ${y*.3}px`;
  }
  const r = tl.getBoundingClientRect(); tl.style.setProperty('--p', Math.max(0, Math.min(1, (innerHeight*.7 - r.top)/r.height)));
  tick = false;
}
addEventListener('scroll', () => { if(!tick){ tick = true; requestAnimationFrame(onScroll); } }, {passive:true});
addEventListener('pointermove', e => { mx = e.clientX/innerWidth - .5; if(!tick){ tick = true; requestAnimationFrame(onScroll); } }, {passive:true});
onScroll();

/* ---- hero air: pollen and bees ---- */
(function(){
  const cv = $('#air'), cx = cv.getContext('2d'), hero = $('#hero'); let W, H, on = true, dpr = Math.min(devicePixelRatio||1, 2);
  function size(){ W = hero.clientWidth; H = hero.clientHeight; cv.width = W*dpr; cv.height = H*dpr; cx.setTransform(dpr,0,0,dpr,0,0); }
  size(); addEventListener('resize', size);
  const dust = Array.from({length:70}, () => ({x:Math.random(), y:Math.random(), r:.6+Math.random()*2.2, s:.02+Math.random()*.05, p:Math.random()*6.28}));
  const bees = Array.from({length:4}, (_,i) => ({a:.18+Math.random()*.3, b:.1+Math.random()*.22, cx:.3+Math.random()*.6, cy:.25+Math.random()*.45, fa:.2+Math.random()*.25, fb:.31+Math.random()*.3, p:Math.random()*6.28, s:.8+Math.random()*.7}));
  function bee(x, y, dir, s, t){
    cx.save(); cx.translate(x,y); cx.scale(dir*s, s);
    cx.fillStyle = 'rgba(255,255,255,.55)'; const f = Math.sin(t*60)*.5;
    cx.beginPath(); cx.ellipse(-1,-6,4,7+f*3,-.5,0,6.28); cx.ellipse(4,-6,3.5,6+f*3,.4,0,6.28); cx.fill();
    cx.fillStyle = '#ffc928'; cx.beginPath(); cx.ellipse(0,0,8,5,0,0,6.28); cx.fill();
    cx.fillStyle = '#22160d'; cx.fillRect(-3,-4.6,2.4,9.2); cx.fillRect(1.6,-4.4,2.4,8.8);
    cx.beginPath(); cx.arc(7.5,0,3.2,0,6.28); cx.fill(); cx.restore();
  }
  function frame(ms){
    if(!on) return; const t = ms/1000; cx.clearRect(0,0,W,H);
    for(const d of dust){
      const y = ((d.y - t*d.s) % 1 + 1) % 1, x = d.x + Math.sin(t*.5+d.p)*.015;
      cx.globalAlpha = .25 + .55*Math.abs(Math.sin(t+d.p)); cx.fillStyle = '#ffe08a';
      cx.beginPath(); cx.arc(x*W, y*H, d.r, 0, 6.28); cx.fill();
    }
    cx.globalAlpha = 1;
    for(const b of bees){
      const x = (b.cx + Math.sin(t*b.fa+b.p)*b.a)*W, y = (b.cy + Math.sin(t*b.fb+b.p*2)*b.b)*H + Math.sin(t*9+b.p)*3;
      bee(x, y, Math.cos(t*b.fa+b.p) >= 0 ? 1 : -1, b.s, t+b.p);
    }
    requestAnimationFrame(frame);
  }
  if(calm){ on = false; cx.fillStyle = '#ffe08a'; dust.forEach(d => { cx.globalAlpha=.5; cx.beginPath(); cx.arc(d.x*W,d.y*H,d.r,0,6.28); cx.fill(); }); cx.globalAlpha=1; bees.slice(0,3).forEach(b=>bee(b.cx*W,b.cy*H,1,b.s,0)); return; }
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if(on && !was) requestAnimationFrame(frame); }).observe(hero);
  requestAnimationFrame(frame);
})();

loadShop();
