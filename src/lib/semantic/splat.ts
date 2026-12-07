import { heatRgb } from './heat';

/**
 * The real backroom splat (antimatter15 `.splat`, 32 bytes a Gaussian:
 * float32 xyz[3], float32 scale[3], uint8 rgba[4], uint8 rot[4]) and its
 * per-Gaussian relevancy (uint8 [Q, N], row q = backroom_points.json query q,
 * column i = splat record i). Loaded only when the reader turns the splat view on.
 */

const DATA = '/data/semantic/';
export const SPLAT_RECORD = 32;
const RGBA_AT = 24;

export type SplatMeta = {
  n_gaussians: number;
  splat_file: string;
  splat_bytes: number;
  relevancy_file: string;
  queries: { text: string; negatives: string; floor: number }[];
};

export type SplatData = {
  meta: SplatMeta;
  bytes: Uint8Array; // the .splat file, untouched
  rel: Uint8Array[]; // one row per query
};

export type Progress = { loaded: number; total: number };

/** fetch() into one buffer, reporting bytes as they arrive. */
async function fetchBytes(url: string, expect: number, onChunk: (n: number) => void): Promise<Uint8Array> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url.split('/').pop()}: ${r.status}`);
  if (!r.body) {
    const b = new Uint8Array(await r.arrayBuffer());
    onChunk(b.byteLength);
    return b;
  }
  const out = new Uint8Array(expect);
  const reader = r.body.getReader();
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.byteLength > expect) throw new Error(`${url.split('/').pop()} is larger than ${expect} bytes`);
    out.set(value, at);
    at += value.byteLength;
    onChunk(value.byteLength);
  }
  if (at !== expect) throw new Error(`${url.split('/').pop()} is ${at} bytes, expected ${expect}`);
  return out;
}

let cache: Promise<SplatData> | null = null;
const listeners = new Set<(p: Progress) => void>();
let last: Progress = { loaded: 0, total: 0 };

/** Loads once per page; later callers share the same promise and progress. */
export function loadSplat(onProgress?: (p: Progress) => void): Promise<SplatData> {
  if (onProgress) {
    listeners.add(onProgress);
    onProgress(last);
  }
  if (!cache) {
    const emit = (p: Progress) => {
      last = p;
      listeners.forEach((f) => f(p));
    };
    cache = (async () => {
      const r = await fetch(DATA + 'backroom_splat.json');
      if (!r.ok) throw new Error(`backroom_splat.json: ${r.status}`);
      const meta = (await r.json()) as SplatMeta;
      const n = meta.n_gaussians;
      const q = meta.queries.length;
      if (meta.splat_bytes !== n * SPLAT_RECORD) throw new Error('splat metadata is inconsistent');
      const total = n * SPLAT_RECORD + q * n;
      let loaded = 0;
      const tick = (k: number) => emit({ loaded: (loaded += k), total });
      emit({ loaded: 0, total });
      const [bytes, relAll] = await Promise.all([
        fetchBytes(DATA + meta.splat_file, n * SPLAT_RECORD, tick),
        fetchBytes(DATA + meta.relevancy_file, q * n, tick),
      ]);
      const rel = Array.from({ length: q }, (_, i) => relAll.subarray(i * n, (i + 1) * n));
      return { meta, bytes, rel };
    })();
    cache.catch(() => {
      cache = null; // a later attempt retries
      last = { loaded: 0, total: 0 };
    });
  }
  const p = cache;
  if (onProgress) p.finally(() => listeners.delete(onProgress)).catch(() => {});
  return p;
}

/**
 * Per relevancy byte: the heat colour and its weight. Same rule as the point
 * shader: w = smoothstep(0.5, 0.75, rel), zero below the query's floor, and
 * the ramp spread over 0.5..0.8.
 */
function lut(floor: number) {
  const w = new Float32Array(256);
  const heat = new Float32Array(256 * 3);
  const c: [number, number, number] = [0, 0, 0];
  for (let v = 0; v < 256; v++) {
    const rel = v / 255;
    const t = Math.min(1, Math.max(0, (rel - 0.5) / 0.25));
    w[v] = rel >= floor - 0.0001 ? t * t * (3 - 2 * t) : 0;
    heatRgb((rel - 0.5) / 0.3, c);
    heat.set(c, v * 3);
  }
  return { w, heat };
}

/**
 * Recolours into Spark's packed splats in place: word 0 of each 4-word splat
 * is R | G<<8 | B<<16 | A<<24. Only RGB changes; opacity, scale and rotation
 * stay as they are. `src` is the original .splat bytes (the base colour).
 */
export function recolorPacked(src: Uint8Array, rel: Uint8Array, floor: number, packed: Uint32Array) {
  const { w, heat } = lut(floor);
  const n = rel.length;
  for (let i = 0; i < n; i++) {
    const o = i * SPLAT_RECORD + RGBA_AT;
    const v = rel[i];
    const k = w[v];
    const r = src[o] + (heat[v * 3] - src[o]) * k;
    const g = src[o + 1] + (heat[v * 3 + 1] - src[o + 1]) * k;
    const b = src[o + 2] + (heat[v * 3 + 2] - src[o + 2]) * k;
    const j = i * 4;
    packed[j] = ((packed[j] & 0xff000000) | (r & 0xff) | ((g & 0xff) << 8) | ((b & 0xff) << 16)) >>> 0;
  }
}

/** The fallback: the same colours written into a copy of the .splat bytes. */
export function recolorFile(src: Uint8Array, rel: Uint8Array, floor: number): Uint8Array {
  const out = src.slice();
  const { w, heat } = lut(floor);
  for (let i = 0; i < rel.length; i++) {
    const o = i * SPLAT_RECORD + RGBA_AT;
    const v = rel[i];
    const k = w[v];
    out[o] = src[o] + (heat[v * 3] - src[o]) * k;
    out[o + 1] = src[o + 1] + (heat[v * 3 + 1] - src[o + 1]) * k;
    out[o + 2] = src[o + 2] + (heat[v * 3 + 2] - src[o + 2]) * k;
  }
  return out;
}

/** True when Spark kept file order and the colour bytes as they are. */
export function packedMatchesFile(src: Uint8Array, packed: Uint32Array, n: number): boolean {
  const step = Math.max(1, Math.floor(n / 997));
  for (let i = 0; i < n; i += step) {
    const o = i * SPLAT_RECORD + RGBA_AT;
    const word = packed[i * 4];
    if ((word & 0xff) !== src[o] || ((word >>> 8) & 0xff) !== src[o + 1] || ((word >>> 16) & 0xff) !== src[o + 2]) return false;
  }
  return true;
}
