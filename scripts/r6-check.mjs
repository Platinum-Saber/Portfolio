// R6 verification harness - docs/REDESIGN-TELEMETRY.md.
//
//   npx next build && npm run start -- -p 3100     (in another terminal)
//   node scripts/r6-check.mjs [baseUrl]
//
// 1. Screenshots: every route at 1440x900 and 375x812 (phone emulation), dark
//    and light, into docs/screens/r6/. JPEG, viewport only - for eyes, not diffs.
// 2. Per-route numbers (desktop, dark, after 6 s so idle-loaded chunks count):
//    JS uncompressed and transferred, whether three.js loaded, model bytes,
//    largest contentful paint and what it was.
// 3. Reduced motion on `/` and `/lab`: no WebGL code fetched, posters shown.
// 4. Context loss on `/` and `/lab`: every WebGL2 context the page made is
//    lost, then restored; the hero and cards must fall back, then come back.
//
// Uses the system Edge (no Playwright browser download).
import { chromium, devices } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:3100';
const outDir = join(process.cwd(), 'docs', 'screens', 'r6');
mkdirSync(outDir, { recursive: true });

const ROUTES = ['/', '/lab', '/lab/drone', '/lab/sobel', '/lab/ascilam', '/lab/keeper', '/explore', '/projects'];
const slug = (r) => (r === '/' ? 'home' : r.slice(1).replace(/\//g, '-'));

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const report = { screenshots: 0, routes: [], reducedMotion: [], contextLoss: [] };

async function open(route, { theme = 'dark', mobile = false, reducedMotion = 'no-preference', init } = {}) {
  const context = await browser.newContext({
    ...(mobile ? devices['Pixel 7'] : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }),
    reducedMotion,
  });
  await context.addInitScript((t) => localStorage.setItem('theme', t), theme);
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  await page.goto(base + route, { waitUntil: 'load' });
  return { context, page };
}

// 1. Screenshots.
for (const route of ROUTES) {
  for (const theme of ['dark', 'light']) {
    for (const mobile of [false, true]) {
      const { context, page } = await open(route, { theme, mobile });
      await page.waitForTimeout(4500);
      const name = `${slug(route)}-${mobile ? '375' : '1440'}-${theme}.jpg`;
      await page.screenshot({ path: join(outDir, name), type: 'jpeg', quality: 70 });
      report.screenshots += 1;
      if (route === '/' && !mobile) {
        // The lab chapter, which sits deep in the pinned stage.
        await page.evaluate(() => {
          const el = document.querySelector('[data-lab-grid]');
          const stage = document.querySelector('.stage');
          if (!el || !stage) return;
          const top = stage.getBoundingClientRect().top + scrollY;
          const pin = (100 * 100) / (6 * 110 + 100);
          const slot = (100 - 2 * pin) / 6;
          const p = (pin + slot * 4.45) / 100;
          scrollTo(0, top - innerHeight + p * (stage.offsetHeight + innerHeight));
        });
        await page.waitForTimeout(3500);
        await page.screenshot({ path: join(outDir, `home-lab-1440-${theme}.jpg`), type: 'jpeg', quality: 70 });
        report.screenshots += 1;
      }
      await context.close();
    }
  }
}

// 2. Per-route numbers.
for (const route of ROUTES) {
  const { context, page } = await open(route, {
    init: () => {
      window.__lcp = null;
      new PerformanceObserver((list) => {
        const e = list.getEntries().at(-1);
        window.__lcp = {
          t: Math.round(e.startTime),
          el: e.element ? `${e.element.tagName.toLowerCase()}.${String(e.element.className).split(' ')[0]}` : null,
          url: e.url ? e.url.split('/').pop() : '',
        };
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    },
  });
  await page.waitForTimeout(6000);
  const m = await page.evaluate(() => {
    const res = performance.getEntriesByType('resource');
    const js = res.filter((e) => /\.js(\?|$)/.test(e.name));
    const sum = (a, k) => a.reduce((s, e) => s + (e[k] || 0), 0);
    const models = res.filter((e) => /\.(glb|bin)(\?|$)/.test(e.name));
    return {
      jsKB: Math.round(sum(js, 'decodedBodySize') / 1024),
      jsTransferKB: Math.round(sum(js, 'encodedBodySize') / 1024),
      three: js.some((e) => e.decodedBodySize > 400_000),
      models: models.map((e) => `${e.name.split('/').pop()} ${Math.round(e.encodedBodySize / 1024)} KB`),
      lcp: window.__lcp,
    };
  });
  report.routes.push({ route, ...m });
  await context.close();
}

// 3. Reduced motion.
for (const route of ['/', '/lab']) {
  const { context, page } = await open(route, { reducedMotion: 'reduce' });
  await page.waitForTimeout(5000);
  const r = await page.evaluate(() => {
    const res = performance.getEntriesByType('resource').map((e) => e.name);
    const bg = (sel) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el).backgroundImage.includes('webp') : null;
    };
    return {
      heroPoster: bg('.hero-poster'),
      cardPosters: [...document.querySelectorAll('.lab-poster')].map((el) => getComputedStyle(el).backgroundImage.includes('webp')),
      liveCanvases: document.querySelectorAll('[data-live]').length,
      fetchedSceneData: res.some((n) => /airframe-edges/.test(n)),
    };
  });
  report.reducedMotion.push({ route, ...r });
  await context.close();
}

// 4. Context loss: record every WebGL2 context, lose them all, restore.
const record = () => {
  window.__gl = [];
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = get.call(this, type, ...rest);
    if (type === 'webgl2' && ctx && !window.__gl.includes(ctx)) window.__gl.push(ctx);
    return ctx;
  };
};
for (const route of ['/', '/lab']) {
  const { context, page } = await open(route, { init: record });
  await page.evaluate(() => document.querySelector('[data-lab-grid]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(5000);
  const state = () =>
    page.evaluate(() => ({
      live: document.querySelectorAll('[data-live]').length,
      fallback: document.querySelectorAll('[data-fallback]').length,
    }));
  const before = await state();
  const lost = await page.evaluate(() => {
    window.__ext = window.__gl.map((gl) => gl.getExtension('WEBGL_lose_context')).filter(Boolean);
    window.__ext.forEach((x) => x.loseContext());
    return window.__ext.length;
  });
  await page.waitForTimeout(1000);
  const during = await state();
  await page.evaluate(() => window.__ext.forEach((x) => x.restoreContext()));
  await page.waitForTimeout(4000);
  const after = await state();
  report.contextLoss.push({ route, contexts: lost, before, during, after });
  await context.close();
}

await browser.close();
writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
