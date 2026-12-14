import { Vector3 } from 'three';

/** 1st and 99th percentile per axis: the room without the splat's floaters. */
export function cropBox(xyz: Float32Array): { min: Vector3; max: Vector3 } {
  const n = xyz.length / 3;
  const lo: number[] = [];
  const hi: number[] = [];
  for (let a = 0; a < 3; a++) {
    const v = new Float32Array(n);
    for (let i = 0; i < n; i++) v[i] = xyz[i * 3 + a];
    v.sort();
    const pad = 0.25;
    lo.push(v[Math.floor(n * 0.01)] - pad);
    hi.push(v[Math.floor(n * 0.99)] + pad);
  }
  return { min: new Vector3(...lo), max: new Vector3(...hi) };
}
