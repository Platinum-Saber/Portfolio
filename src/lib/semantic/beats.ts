import type { PointQuery } from './types';

/**
 * The 3D interlude's beats: which exported backroom query the point cloud
 * shows on which step of the query lane (BRIEF.md section 1.4). The brief's
 * table sets relevancy, cluster, re-rank and accept; verify and contrast are
 * this page's picks (the red tool chest matches the owl_redtoolchest figure,
 * the toaster the contrast chart).
 */
export const SPLAT_STEPS = ['relevancy', 'cluster', 'verify', 'contrast', 'rerank', 'accept'] as const;

export type BeatId = 'fan-lerf' | 'fan-struct' | 'toolchest' | 'hosereel' | 'toaster' | 'whiteboard';

export const BEATS: { id: BeatId; label: string; match: (q: PointQuery) => boolean; figure?: string }[] = [
  {
    id: 'fan-lerf',
    label: 'ceiling fan · LERF negatives',
    match: (q) => q.text === 'ceiling fan' && q.negatives.length <= 4,
    figure: 'heat_ceilingfan_lerf.jpg',
  },
  {
    id: 'fan-struct',
    label: 'ceiling fan · structure negatives',
    match: (q) => q.text === 'ceiling fan' && q.negatives.length > 4,
    figure: 'heat_ceilingfan_struct.jpg',
  },
  { id: 'toolchest', label: 'red tool chest', match: (q) => q.text === 'red tool chest', figure: 'heat_redtoolchest.jpg' },
  { id: 'hosereel', label: 'hose reel', match: (q) => q.text === 'hose reel', figure: 'rerank_hosereel.jpg' },
  { id: 'toaster', label: 'toaster', match: (q) => q.text === 'toaster', figure: 'owl_toaster.jpg' },
  { id: 'whiteboard', label: 'whiteboard', match: (q) => q.text === 'whiteboard' },
];

/** The beat for a step; `late` is true in the second half of the step's article. */
export function beatFor(step: string, late: boolean): BeatId | null {
  switch (step) {
    case 'relevancy':
      return late ? 'fan-struct' : 'fan-lerf';
    case 'cluster':
    case 'verify':
      return 'toolchest';
    case 'contrast':
    case 'accept':
      return 'toaster';
    case 'rerank':
      return 'hosereel';
    default:
      return null;
  }
}

export const isSplatStep = (id: string | null): boolean =>
  !!id && (SPLAT_STEPS as readonly string[]).includes(id);
