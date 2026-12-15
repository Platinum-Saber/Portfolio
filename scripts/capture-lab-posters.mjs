// Capture the Lab cards' fallback posters from their live scenes - R3,
// docs/REDESIGN-TELEMETRY.md. Real frames, not illustrations.
//
//   npm run dev            (in another terminal)
//   node scripts/capture-lab-posters.mjs [baseUrl]
//
// Writes public/images/lab-<scene>-<theme>-640.webp. Shot from /lab, with
// each media slot's own background included, so the poster matches the slot
// it stands in for. The CAD brackets are hidden while shooting - the slot
// draws its own over the poster.
// RE-SHOOTS NEED NEW FILENAMES (edge cache, public/_headers): bump the suffix
// here and in LabGrid.tsx, and delete the old files.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:3000';
const out = join(process.cwd(), 'public', 'images');
const tmp = mkdtempSync(join(tmpdir(), 'lab-poster-'));
const SCENES = ['drone', 'sobel', 'slam', 'keeper'];

// The system Edge, so no Playwright browser download is needed on Windows.
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
try {
  for (const theme of ['dark', 'light']) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 1400 },
      deviceScaleFactor: 1.5,
    });
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await page.goto(`${base}/lab`, { waitUntil: 'networkidle' });
    for (const s of SCENES) {
      await page.waitForSelector(`[data-lab-media="${s}"][data-live]`, { timeout: 30000 });
    }
    // Long enough for the robots' map to fill in and a shot to be in flight.
    await page.waitForTimeout(16000);
    await page.addStyleTag({ content: '.lab-media::before { display: none !important; }' });
    for (const s of SCENES) {
      const png = join(tmp, `${s}-${theme}.png`);
      await page.locator(`[data-lab-media="${s}"]`).screenshot({ path: png });
      const webp = join(out, `lab-${s}-${theme}-640.webp`);
      execFileSync('ffmpeg', [
        '-v', 'error', '-y', '-i', png,
        '-vf', 'scale=640:-2',
        '-c:v', 'libwebp', '-quality', '62',
        webp,
      ]);
      console.log('wrote', webp);
    }
    await page.close();
  }
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
