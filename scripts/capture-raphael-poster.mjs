/**
 * Captures the still that stands in for Raphael's 3D viewer on /lab/raphael
 * before a visitor loads it: the live viewer, read back from its canvas.
 *
 *   node scripts/capture-raphael-poster.mjs [base URL]   (dev or prod server running)
 *   -> public/images/raphael/model-poster.webp
 */
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://localhost:3000';
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
await page.goto(`${base}/lab/raphael`, { waitUntil: 'networkidle' });
await page.locator('.chibi-looks').scrollIntoViewIfNeeded();
await page.click('.vrm-load');
await page.waitForSelector('.vrm-view[data-live]', { timeout: 60_000 });
await page.waitForTimeout(2500); // let the hair settle on its spring bones
const dataUrl = await page.evaluate(
  () =>
    new Promise((r) => {
      const c = document.querySelector('.vrm-canvas');
      requestAnimationFrame(() => requestAnimationFrame(() => r(c.toDataURL('image/png'))));
    }),
);
await browser.close();
const png = Buffer.from(dataUrl.split(',')[1], 'base64');
const out = 'public/images/raphael/model-poster.webp';
const info = await sharp(png).resize({ width: 720, withoutEnlargement: true }).webp({ quality: 82 }).toFile(out);
console.log(`${out}: ${info.width}x${info.height}, ${(info.size / 1024).toFixed(1)} KB`);
