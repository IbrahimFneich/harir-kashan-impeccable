// Captures for the finish review, with real scrolling. Run per look, from the project root:
//   node tools/site/review.cjs index.html index
// Needs the dev server on 8141 and Playwright. If Playwright is installed somewhere else,
// give its folder: PLAYWRIGHT=/path/to/node_modules/playwright node tools/site/review.cjs ...
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const OUT = path.join(__dirname, '..', '..', '.impeccable', 'review') + path.sep;
const go = (p, target) => p.evaluate(t => {
  if (/^\d+$/.test(t)) return scrollTo(0, +t);
  const [q, off] = t.split('+'); const el = document.querySelector(q);
  scrollTo(0, el.getBoundingClientRect().top + scrollY + (+off || 0));
}, target);
const light = (p, v) => p.evaluate(x => { const r = document.querySelector('#light'); r.value = x; r.dispatchEvent(new Event('input', { bubbles: true })); }, v);
(async () => {
  const [pg, look] = process.argv.slice(2);
  if (!pg || !look) throw new Error('usage: review.cjs <page> <look>');
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ channel: 'chrome' }); }
  const runs = [['m', 390, 844, 'mobile', ['0', '650', '1250', '.pile+40', '.pile+300', '.pile+2500', '.silk-band', '.loops-band', '.goods-band', '.find-band', '.all-band']],
                ['d', 1440, 900, 'desktop', ['0', '700', '.pile+40', '.pile+1500', '.silk-band', '.goods-band', '.find-band']]];
  for (const [tag, w, h, full, ys] of runs) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: w < 500 });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('http://127.0.0.1:8141/' + pg, { waitUntil: 'load' }); await p.waitForTimeout(700);
    let n = 0;
    for (const y of ys) { await go(p, y); await p.waitForTimeout(1000); n++; await p.screenshot({ path: `${OUT}${look}/scroll-${tag}-${String(n).padStart(2, '0')}.png` }); }
    // silk light at both ends, then the close-ups and the wool pieces
    await go(p, '.silk-band .pieces+-90'); await p.waitForTimeout(900);
    for (const [name, v] of [['a', -100], ['b', 100]]) { await light(p, v); await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}${look}/silk-${tag}-${name}.png` }); }
    await go(p, '.piece.close+-70'); await p.waitForTimeout(900);
    if (tag === 'm') { await light(p, 0); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}${look}/silk-m-wool.png` }); await go(p, '.piece.wool+-200'); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}${look}/silk-m-wool-2.png` }); }
    else for (const [name, v] of [['low-a', -100], ['low-b', 100]]) { await light(p, v); await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}${look}/silk-d-${name}.png` }); }
    await light(p, 0);
    // the whole page from the top, every picture loaded and decoded first
    const pics = await p.evaluate(async () => {
      const imgs = [...document.images]; imgs.forEach(i => { i.loading = 'eager'; });
      scrollTo(0, document.documentElement.scrollHeight); await new Promise(r => setTimeout(r, 600)); scrollTo(0, 0);
      await Promise.all(imgs.map(i => i.decode().catch(() => 0)));
      return { all: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length };
    });
    await p.waitForTimeout(1200);
    await p.screenshot({ path: `${OUT}${look}/${full}.png`, fullPage: true });
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(look, tag, 'scroll shots', n, '| pictures loaded', pics.loaded + '/' + pics.all, '| overflow-x', ov, '|', errs.length ? 'ERRORS ' + errs.join(' | ').slice(0, 200) : 'no errors');
    await ctx.close();
  }
  for (const [tag, opt] of [['calm', { reducedMotion: 'reduce' }], ['nojs', { javaScriptEnabled: false }]]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, ...opt }); const p = await ctx.newPage();
    await p.goto('http://127.0.0.1:8141/' + pg, { waitUntil: 'load' }); await p.waitForTimeout(600);
    await p.screenshot({ path: `${OUT}${look}/${tag}-m-01.png` });
    await p.mouse.wheel(0, 1500); await p.waitForTimeout(900);
    await p.screenshot({ path: `${OUT}${look}/${tag}-m-02.png` });
    await ctx.close();
  }
  await b.close();
})();
