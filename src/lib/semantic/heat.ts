/**
 * The relevancy heat ramp, copied from the FYP's own splat editor
 * (FYP-Radiance ui/frontend/src/splat/recolor.ts, HEAT_STOPS): inferno from its
 * first quarter up, so the page matches the figures rendered through the
 * splat. The 3D stage's shader and the CSS legend both read these stops.
 */
export const HEAT_STOPS: [number, number, number][] = [
  [120, 28, 109],
  [165, 44, 96],
  [207, 68, 70],
  [237, 105, 37],
  [251, 155, 6],
  [247, 209, 61],
  [252, 255, 164],
];

export const heatCss = (dir = '90deg') =>
  `linear-gradient(${dir}, ${HEAT_STOPS.map(
    (c, i) => `rgb(${c.join(' ')}) ${Math.round((i / (HEAT_STOPS.length - 1)) * 100)}%`,
  ).join(', ')})`;

/** The stops as a GLSL vec3 array literal (0..1). */
export const heatGlsl = () =>
  `const vec3 HEAT[${HEAT_STOPS.length}] = vec3[](${HEAT_STOPS.map(
    (c) => `vec3(${c.map((v) => (v / 255).toFixed(4)).join(', ')})`,
  ).join(', ')});`;

/** The same ramp on the CPU (t in 0..1, clamped), for recolouring the splat. */
export function heatRgb(t: number, out: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const x = Math.min(1, Math.max(0, t)) * (HEAT_STOPS.length - 1);
  const i = Math.min(Math.floor(x), HEAT_STOPS.length - 2);
  const f = x - i;
  const a = HEAT_STOPS[i];
  const b = HEAT_STOPS[i + 1];
  out[0] = a[0] + (b[0] - a[0]) * f;
  out[1] = a[1] + (b[1] - a[1]) * f;
  out[2] = a[2] + (b[2] - a[2]) * f;
  return out;
}
