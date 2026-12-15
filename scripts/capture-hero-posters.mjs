// Capture the home hero's poster stills from the live canvas - R2,
// docs/REDESIGN-TELEMETRY.md. The poster must be a real frame of the scene,
// not an illustration (same rule as the /explore portal poster).
//
//   npm run dev            (in another terminal)
//   node scripts/capture-hero-posters.mjs [baseUrl]
//
// Writes public/images/hero-terrain-{dark,light}-960.webp, flattened onto that
// theme's --bg. Not transparent: WebP stores alpha losslessly, and on ~100k
// noisy points that made each file ~600 KB. Flat, they are ~50-70 KB, and the
// page background under the poster is that same --bg anyway.
// RE-SHOOTS NEED NEW FILENAMES: /images/* is cached for a day at the edge
// (public/_headers). Bump the suffix here, in globals.css (.hero-poster), and
// delete the old files.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:3000';
const out = join(process.cwd(), 'public', 'images');
const tmp = mkdtempSync(join(tmpdir(), 'hero-poster-'));

// The system Edge, so no Playwright browser download is needed on Windows.
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
try {
  for (const theme of ['dark', 'light']) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1.4,
    });
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.waitForSelector('.hero-visual[data-live]', { timeout: 20000 });
    // Let the scan ring and trace pulses move off their start positions.
    await page.waitForTimeout(2500);
    // Everything but the canvas transparent, mask off, so only the scene is shot.
    await page.addStyleTag({
      content: `
        html, body { background: transparent !important; }
        body * { visibility: hidden !important; }
        .hero-visual, .hero-canvas { visibility: visible !important; }
        .hero-visual { -webkit-mask: none !important; mask: none !important;
                       animation: none !important; transform: none !important; }
      `,
    });
    const bg = (
      await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--bg'),
      )
    ).trim().replace('#', '0x');
    const png = join(tmp, `${theme}.png`);
    await page.locator('.hero-canvas').screenshot({ path: png, omitBackground: true });
    const webp = join(out, `hero-terrain-${theme}-960.webp`);
    const size = execFileSync('ffprobe', [
      '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', png,
    ]).toString().trim();
    execFileSync('ffmpeg', [
      '-v', 'error', '-y',
      '-f', 'lavfi', '-i', `color=c=${bg}:s=${size}`,
      '-i', png,
      '-filter_complex', '[0][1]overlay=format=auto,scale=960:-2',
      '-frames:v', '1',
      '-c:v', 'libwebp', '-quality', '60',
      webp,
    ]);
    console.log('wrote', webp);
    await page.close();
  }
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
