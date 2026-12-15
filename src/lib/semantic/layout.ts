import type { DiagramBlock } from './types';

/**
 * The architecture diagram's world coordinates. Blocks sit on a grid from the
 * bundle's `x` (column) and `y` (row: 0 = once per scene, 1 = per phrase);
 * the camera is a CSS transform over this world, so these numbers are the
 * only geometry the diagram has.
 */
export const COL = 178;
export const BW = 150;
export const BH = 74;
export const PAD = 28;
export const ROW_Y = [74, 284] as const; // block tops for rows 0 and 1
export const LANE_LABEL_Y = [38, 248] as const;
export const WORLD_W = PAD * 2 + COL * 7 + BW;
export const WORLD_H = ROW_Y[1] + BH + 56;

export const blockBox = (b: Pick<DiagramBlock, 'x' | 'y'>) => ({
  x: PAD + b.x * COL,
  y: ROW_Y[b.y as 0 | 1],
  w: BW,
  h: BH,
});

/**
 * An edge as an SVG path.
 *  - neighbours in a row: a straight line, side to side
 *  - further along the same row: an arc outside the lane (above the GPU lane,
 *    below the CPU lane), higher for longer hops
 *  - from the GPU lane down to the CPU lane: bottom centre to top centre
 */
export function edgePath(s: DiagramBlock, t: DiagramBlock): string {
  const a = blockBox(s);
  const b = blockBox(t);
  if (s.y === t.y) {
    const gap = t.x - s.x;
    const cy = a.y + BH / 2;
    if (gap === 1) return `M${a.x + BW},${cy} L${b.x},${cy}`;
    const up = s.y === 0;
    const edgeY = up ? a.y : a.y + BH;
    const lift = (up ? -1 : 1) * (22 + gap * 9);
    const sx = a.x + BW * 0.7 - (gap - 2) * 9;
    const tx = b.x + BW * 0.3 + (gap - 2) * 9;
    return `M${sx},${edgeY} C${sx},${edgeY + lift} ${tx},${edgeY + lift} ${tx},${edgeY}`;
  }
  const sx = a.x + BW / 2;
  const sy = a.y + BH;
  const tx = b.x + BW / 2 + (t.x < s.x ? 14 : -14);
  const ty = b.y;
  const mid = (sy + ty) / 2;
  return `M${sx},${sy} C${sx},${mid} ${tx},${mid} ${tx},${ty}`;
}
