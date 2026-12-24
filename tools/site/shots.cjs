// usage: node shots.cjs <page> <w>x<h> <label> <y1,y2,...> [reduced] [nojs]
// Playwright from the usual place, or from the folder named in PLAYWRIGHT. Pictures go to ./shots/.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => {
  const [pg, vp, label, ys, ...flags] = process.argv.slice(2);
  const [w, h] = vp.split('x').map(Number);
  let browser;
  try { browser = await chromium.launch(); } catch (e) { browser = await chromium.launch({ channel: 'chrome' }); }
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1, isMobile: w < 500, hasTouch: w < 500,
    reducedMotion: flags.includes('reduced') ? 'reduce' : 'no-preference', javaScriptEnabled: !flags.includes('nojs') });
  const page = await ctx.newPage(); const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push(String(e)));
  page.on('requestfailed', r => errors.push('failed ' + r.url())); page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  await page.goto('http://127.0.0.1:8141/' + pg, { waitUntil: 'load' }); await page.waitForTimeout(700);
  const info = flags.includes('nojs') ? {} : await page.evaluate(() => ({ H: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, iw: innerWidth, fx: document.documentElement.classList.contains('fx') }));
  for (const y of ys.split(',')) {
    if (y === 'full') { await page.screenshot({ path: `shots/${label}-full.png`, fullPage: true }); continue; }
    if (y[0] === '@') await page.evaluate(sel => { const [q, off] = sel.split('+'); const el = document.querySelector(q); scrollTo(0, el.getBoundingClientRect().top + scrollY + (+off || 0)); }, y.slice(1));
    else await page.evaluate(v => scrollTo(0, +v), y);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `shots/${label}-${y.replace(/[^a-z0-9+]/gi, '_')}.png` });
  }
  console.log(label, JSON.stringify(info), errors.length ? 'ERRORS ' + errors.slice(0, 4).join(' | ') : 'no console errors');
  await browser.close();
})();
