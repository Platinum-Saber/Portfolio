import type { Metadata } from 'next';
import { LabGrid } from '@/components/lab/LabGrid';

/**
 * The Lab index - R3, docs/REDESIGN-TELEMETRY.md.
 *
 * Until 2026-12-15 `/lab` WAS the drone explorer (now `/lab/drone`). The nav
 * gained a "The Lab" item in R3, and a nav item that opened one of four
 * pieces would have hidden the other three, so `/lab` became this page.
 * Old links to `/lab` still land somewhere useful: one click from the drone.
 */
export const metadata: Metadata = {
  title: 'The Lab',
  description:
    'Projects you can try in the browser: a drone you can take apart, an edge finder for your camera, two robots mapping a room together, a robot goalkeeper, and Raphael, my desktop AI companion, in 2D and 3D.',
};

export default function LabIndexPage() {
  return (
    <div>
      <p className="font-mono text-sm" style={{ color: 'var(--accent)' }}>
        Lab
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">The Lab</h1>
      <p
        className="mt-4 mb-9 max-w-2xl leading-relaxed"
        style={{ color: 'var(--fg-muted)' }}
      >
        Projects you can use instead of just read about. Each one runs in your
        browser, with nothing to install. The pictures below are small live
        versions; open one to take the controls.
      </p>
      <LabGrid />
    </div>
  );
}
