// Capture the home portal's poster from the live /explore canvas.
// The poster is a real frame of the scene, not artwork (PLAN Decision Log
// 2026-08-24), so it goes stale when the world changes: re-shoot then.
//
//   npx next build && npm run start -- -p 3100     (in another terminal)
//   node scripts/capture-portal-poster.mjs [baseUrl] [suffix]
//
// Writes public/images/portal-<suffix>-{1200,700}.webp at 1200x429 / 700x250.
// RE-SHOOTS NEED NEW FILENAMES: /images/* is cached for a day at the edge
// (public/_headers). Pass a new suffix, point HomePortal.tsx at it and delete
// the old files.
//
// Framing: the canvas at 1440x900, every DOM overlay hidden, cropped to the
// poster's 2.8:1 band, centred a little above the middle (CROP_Y) so the
// ridge tops stay in and the craft sits in the lower half.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:3100';
const suffix = process.argv[3] ?? 'flight';
const CROP_Y = Number(process.env.CROP_Y ?? 0.45); // band centre, 0..1 of canvas height
const out = join(process.cwd(), 'public', 'images');
const tmp = mkdtempSync(join(tmpdir(), 'portal-poster-'));

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5,
  });
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.goto(`${base}/explore`, { waitUntil: 'networkidle' });
  const canvas = page.locator('canvas').first();
  await canvas.waitFor({ timeout: 20000 });
  await canvas.scrollIntoViewIfNeeded();
  // Model in, props spinning, dashes moving off their start.
  await page.waitForTimeout(8000);
  await page.addStyleTag({
    content: `
      body * { visibility: hidden !important; }
      canvas { visibility: visible !important; }
    `,
  });
  await page.waitForTimeout(300);
  const png = join(tmp, 'frame.png');
  await canvas.screenshot({ path: png });
  const [w, h] = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', png,
  ]).toString().trim().split('x').map(Number);
  const cropH = Math.round((w * 429) / 1200);
  const y = Math.max(0, Math.min(h - cropH, Math.round(h * CROP_Y - cropH / 2)));
  for (const width of [1200, 700]) {
    const webp = join(out, `portal-${suffix}-${width}.webp`);
    execFileSync('ffmpeg', [
      '-v', 'error', '-y', '-i', png,
      '-vf', `crop=${w}:${cropH}:0:${y},scale=${width}:-2`,
      '-frames:v', '1', '-c:v', 'libwebp', '-quality', '70',
      webp,
    ]);
    console.log('wrote', webp);
  }
  if (process.env.KEEP_FRAME) {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, process.env.KEEP_FRAME]);
    console.log('frame', `${w}x${h}`, 'crop', `${w}x${cropH}+0+${y}`);
  }
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
