/**
 * The backroom point cloud (public/data/semantic/backroom_points.{json,bin}),
 * fetched once per page and shared: the semantic page colours it by query
 * relevancy, /visuomotor-drone-policy draws flights over it.
 */
import type { PointsMeta } from './types';

const DATA = '/data/semantic/';

export type PointData = {
  meta: PointsMeta;
  xyz: Float32Array;
  rgb: Uint8Array;
  rel: Uint8Array[]; // one per query, in meta.queries order
};

/** Parses backroom_points.bin: float32 xyz [N,3], uint8 rgb [N,3], uint8 relevancy [Q,N]. */
function parse(meta: PointsMeta, buf: ArrayBuffer): PointData {
  const n = meta.n_points;
  const q = meta.queries.length;
  const need = n * 12 + n * 3 + q * n;
  if (buf.byteLength !== need) throw new Error(`point cloud is ${buf.byteLength} bytes, expected ${need}`);
  const xyz = new Float32Array(buf, 0, n * 3);
  const rgb = new Uint8Array(buf, n * 12, n * 3);
  const rel = Array.from({ length: q }, (_, i) => new Uint8Array(buf, n * 15 + i * n, n));
  return { meta, xyz, rgb, rel };
}

let cache: Promise<PointData> | null = null;
export function loadPoints(): Promise<PointData> {
  if (!cache) {
    cache = Promise.all([
      fetch(DATA + 'backroom_points.json').then((r) => {
        if (!r.ok) throw new Error(`points json: ${r.status}`);
        return r.json() as Promise<PointsMeta>;
      }),
      fetch(DATA + 'backroom_points.bin').then((r) => {
        if (!r.ok) throw new Error(`points bin: ${r.status}`);
        return r.arrayBuffer();
      }),
    ]).then(([m, b]) => parse(m, b));
    cache.catch(() => {
      cache = null; // let a later attempt retry
    });
  }
  return cache;
}
