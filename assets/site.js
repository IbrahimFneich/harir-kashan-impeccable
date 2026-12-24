/* Harir Kashan home page: reads content/*.json, then runs the three carpet moves.
   No library. Scroll scenes are driven from here so they work in iPhone Safari and Firefox. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. the facts: every text on a plate comes from content/carpets.json ----------
     The file is the site's own, but its words came from Instagram captions, so every value is
     escaped (text) or passed through Number (figures) before it is written into the page. */
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ar = s => `<span lang="ar" dir="rtl">${esc(s)}</span>`;
  const month = d => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
  const num = v => esc(Number(v));
  const cm = s => `${num(s[0])} × ${num(s[1])}`;
  const fmt = {
    title: c => c.name || ({ runner: 'Runner', round: 'Round carpet' }[c.shape] || 'Carpet'),
    size: c => (c.size_cm ? `${cm(c.size_cm)} cm` : c.sizes_cm ? `Sizes: ${c.sizes_cm.map(cm).join(', ')} cm` : ''),
    price: c => (c.price ? `<b>$${num(c.price.amount)}</b>${c.price.was ? ` <s>$${num(c.price.was)}</s>` : ''}`
      : c.prices_by_size ? `<b class="by-size">${c.prices_by_size.map(r => `${cm(r.size_cm)} cm $${num(r.amount)}`).join(', ')}</b>`
      : '<b class="ask">Ask the price</b>'),
    when: c => (c.price ? `price posted ${esc(month(c.price.seen_on))}` : ''),
    short: c => (c.price ? `$${Number(c.price.amount)}, ${month(c.price.seen_on)}` : 'Ask the price'),
    facts: c => {
      const out = [];
      if (c.material) out.push({ silk: 'Silk', wool: 'Wool', 'wool-silk': 'Wool and silk' }[c.material]);
      if (c.origin) out.push(esc(c.origin));
      if (c.type_as_written) out.push(ar(c.type_as_written));
      if (c.density) out.push(c.density.unit === 'reed' ? `${num(c.density.value)} Reed` : `${num(c.density.value)} ${ar(c.density.unit)}`);
      out.push(`carpet posted ${esc(c.post_date.slice(0, 4))}`);
      return out.join(' · ');
    },
  };
  function bind(carpets, shop) {
    const byId = new Map(carpets.map(c => [c.id, c]));
    const wa = shop && shop.whatsapp && shop.whatsapp.link;
    const link = msg => (wa ? `${wa}?text=${encodeURIComponent(msg)}` : null);
    // the message carries the shop's own post: the shop can recognise that, not this site's id
    const ask = c => {
      const bits = [fmt.title(c), fmt.size(c), c.price ? `$${Number(c.price.amount)}` : ''].filter(Boolean).join(', ');
      const ref = c.post_url ? `Post: ${c.post_url} (website ref ${c.id})` : `Website ref ${c.id}`;
      return link(`Hello, I am asking about this carpet: ${bits}. ${ref}`);
    };
    $$('[data-info]').forEach(el => {
      const c = byId.get(el.dataset.info); if (!c) return;
      const t = $('.p-title', el); t.textContent = fmt.title(c);
      if (c.name) { t.lang = 'ar'; t.dir = 'rtl'; } else { t.removeAttribute('lang'); t.removeAttribute('dir'); }
      ['size', 'price', 'when', 'facts'].forEach(k => { const f = $(`[data-f="${k}"]`, el); if (f) f.innerHTML = fmt[k](c); });
      const sold = $('[data-f="sold"]', el); if (sold) sold.hidden = !c.sold;
    });
    $$('[data-cap]').forEach(el => {
      const c = byId.get(el.dataset.cap), rest = $('.cap-rest', el); if (!c || !rest) return;
      rest.innerHTML = [esc(el.dataset.note || ''), fmt.size(c), fmt.facts(c).replace(`${el.dataset.label} · `, '')].filter(Boolean).join(' · ');
    });
    $$('[data-ask]').forEach(a => {
      const c = byId.get(a.dataset.ask); if (!c) return;
      const url = ask(c); if (url) a.href = url;
      if (a.hasAttribute('data-short')) a.textContent = fmt.short(c);
    });
    $$('[data-wa]').forEach(a => { const url = link(a.dataset.msg || 'Hello, I am asking about a carpet from your website.'); if (url) a.href = url; });
    $$('[data-all]').forEach(el => { el.textContent = carpets.length; });
    const phone = $('[data-shop="phone"]'); if (phone && shop && shop.phone) { phone.textContent = shop.phone; phone.href = `tel:${shop.phone.replace(/[^+\d]/g, '')}`; }
    const addr = $('[data-shop="address-ar"]'); if (addr && shop && shop.address && shop.address.current) addr.textContent = shop.address.current.as_written;
    return byId;
  }

  /* ---------- 2. scroll scenes ---------- */
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(' ')})`;
  let scenes = [], vh = innerHeight, raf = 0, palettes = [], vivid = [];
  const brightest = p => p.reduce((a, c) => (Math.max(...c) - Math.min(...c) > Math.max(...a) - Math.min(...a) ? c : a));   // the most saturated of a carpet's five colours

  function setup() {
    const on = !calm.matches;
    root.classList.toggle('fx', on);
    scenes = [];
    if (!on) { $$('.lay').forEach(l => l.style.removeProperty('--u')); return; }
    $$('.scene').forEach(el => {
      const kind = el.dataset.scene, cards = $$('.card', el);
      el.style.setProperty('--scene-h', kind === 'pile' ? `${(cards.length - 1) * 72 + 100}vh` : '235vh');
      scenes.push({ el, kind, cards, p: -1, lay: $('.lay', el), hint: $('.hint', el), count: $('[data-count]', el), a: -1 });
    });
    measure(); tick(true);
  }
  function measure() {
    vh = innerHeight;
    scenes.forEach(s => { s.top = s.el.getBoundingClientRect().top + scrollY; s.h = s.el.offsetHeight; });
    const first = scenes.find(s => s.kind === 'unroll');   // how much of the first screen the header takes: the scroll hint sits above the fold
    if (first) root.style.setProperty('--head-h', `${Math.round(first.top)}px`);
  }
  const goal = s => (s.kind === 'unroll' ? clamp(scrollY / Math.max(1, s.top + s.h - vh)) : clamp((scrollY - s.top) / Math.max(1, s.h - vh)));

  function drawUnroll(s) {
    const u = 0.34 + 0.66 * easeOut(s.p);
    s.lay.style.setProperty('--u', u.toFixed(4));
    s.lay.style.setProperty('--rh', `${(54 - 34 * u).toFixed(1)}px`);
    s.lay.style.setProperty('--ro', clamp((1 - u) / 0.02).toFixed(3));
    if (s.hint) s.hint.style.setProperty('--hint', clamp(1 - s.p * 9).toFixed(2));
  }
  function drawPile(s) {
    const n = s.cards.length, t = s.p * (n - 1), i = Math.min(n - 2, Math.floor(t)), f = t - i;
    const flip = easeInOut(clamp((f - 0.12) / 0.76));
    s.cards.forEach((c, j) => {
      c.style.setProperty('--f', (j < i ? 1 : j === i ? flip : 0).toFixed(4));
      c.style.setProperty('--tw', `${((j % 2 ? 1 : -1) * (0.9 + (j % 3) * 0.45)).toFixed(2)}deg`);
    });
    const a = flip > 0.42 ? i + 1 : i;   // the plate changes when the next carpet shows
    if (a !== s.a) {
      s.a = a; s.cards.forEach((c, j) => c.classList.toggle('on', j === a));
      if (s.count) s.count.textContent = a + 1;
      $$('.step', s.el).forEach(b => { b.disabled = (+b.dataset.step < 0 && a === 0) || (+b.dataset.step > 0 && a === n - 1); });
    }
    // the floor takes the carpet's colours in 24 steps a flip, not every frame: a repaint of the whole stage is not free
    const A = palettes[i], B = palettes[i + 1], q = i * 100 + Math.round(flip * 24);
    if (A && B && q !== s.q) {
      s.q = q; const t24 = Math.round(flip * 24) / 24;
      for (let k = 0; k < 5; k++) s.el.style.setProperty(`--k${k + 1}`, mix(A[k], B[k], t24));
      s.el.style.setProperty('--ks', mix(vivid[i], vivid[i + 1], t24));
    }
  }
  function tick(force) {
    let busy = false;
    scenes.forEach(s => {
      const g = goal(s);
      if (force === true || s.p < 0) s.p = g;
      else if (Math.abs(g - s.p) > 0.0004) { s.p = lerp(s.p, g, 0.2); busy = true; } else s.p = g;
      (s.kind === 'pile' ? drawPile : drawUnroll)(s);
    });
    raf = busy ? requestAnimationFrame(tick) : 0;
  }
  const kick = () => { if (!raf && scenes.length) raf = requestAnimationFrame(tick); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => { if (scenes.length) { measure(); tick(true); } });
  calm.addEventListener('change', setup);
  document.addEventListener('click', e => {
    const b = e.target.closest('.step'); if (!b) return;
    const s = scenes.find(x => x.kind === 'pile'); if (!s) return;
    const a = clamp(s.a + +b.dataset.step, 0, s.cards.length - 1);
    scrollTo({ top: s.top + (a / (s.cards.length - 1)) * (s.h - vh) + 2, behavior: 'smooth' });
  });

  /* ---------- 3. silk light: one light for every silk piece on the page ---------- */
  function silk() {
    const band = $('.silk-band'), range = $('#light'); if (!band) return;
    let l = range ? range.value / 100 : -0.35, shown = l, run = 0, manual = 0, tilting = false;
    const put = () => {
      shown = lerp(shown, l, 0.16);
      band.style.setProperty('--l', shown.toFixed(3));
      band.style.setProperty('--lp', Math.max(0, shown).toFixed(3));
      band.style.setProperty('--ln', Math.max(0, -shown).toFixed(3));
      run = Math.abs(shown - l) > 0.002 ? requestAnimationFrame(put) : 0;
    };
    const set = (v, byHand) => { l = clamp(v, -1, 1); if (byHand) manual = performance.now(); if (range && !byHand) range.value = Math.round(l * 100); if (!run) run = requestAnimationFrame(put); };
    put();
    if (range) range.addEventListener('input', () => set(range.value / 100, true));
    if (calm.matches) return;
    band.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') set((e.clientY / innerHeight) * 2 - 1); });
    const tilt = e => { if (e.beta == null) return; tilting = true; if (performance.now() - manual > 2500) set((e.beta - 45) / 28); };
    const askTilt = () => {
      const D = window.DeviceOrientationEvent; if (!D) return;
      if (typeof D.requestPermission === 'function') D.requestPermission().then(r => { if (r === 'granted') addEventListener('deviceorientation', tilt); }).catch(() => {});
      else addEventListener('deviceorientation', tilt);
    };
    // an iPhone shows its motion prompt only from a tap. A tap on a link is going to WhatsApp: it never asks.
    const onTap = e => { if (e.target.closest('a')) return; band.removeEventListener('click', onTap); askTilt(); };
    band.addEventListener('click', onTap);
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== 'function') askTilt();
    // on a phone that gives no tilt, the light follows the scroll through this part of the page
    addEventListener('scroll', () => {
      if (tilting || matchMedia('(hover: hover)').matches || performance.now() - manual < 2500) return;
      const r = band.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      set(clamp((innerHeight - r.top) / (r.height + innerHeight)) * 2 - 1);
    }, { passive: true });
  }

  /* ---------- 4. videos play only while they are on screen ---------- */
  function loops() {
    const vids = $$('video.loop'); if (!vids.length || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target;
      if (e.isIntersecting && !calm.matches) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
    }), { threshold: 0.45 });
    vids.forEach(v => io.observe(v));
  }

  /* ---------- start ---------- */
  setup(); silk(); loops();
  addEventListener('load', () => { if (scenes.length) { measure(); tick(true); } });
  Promise.all([fetch('content/carpets.json').then(r => r.json()), fetch('content/shop.json').then(r => r.json()).catch(() => null)])
    .then(([carpets, shop]) => {
      const byId = bind(carpets, shop);
      const pile = scenes.find(s => s.kind === 'pile') || { cards: $$('.pile .card') };
      palettes = pile.cards.map(c => { const k = byId.get(c.dataset.carpet); return k && k.colours ? k.colours.map(hex) : null; });
      vivid = palettes.map(p => (p ? brightest(p) : [128, 128, 128]));
      scenes.forEach(x => { x.q = -1; }); if (scenes.length) tick(true);
    })
    .catch(() => { /* the page keeps the text it was written with */ });
})();
