// Build the Lab card's drone wireframe - R3, docs/REDESIGN-TELEMETRY.md.
//
//   node scripts/build-airframe-edges.mjs
//
// Reads public/models/fyp-drone-parts.glb (the real FYP airframe, split into
// parts by scripts/fyp-drone.parts.mjs) and keeps only its FEATURE edges:
// outlines and creases sharper than a threshold, which is what a CAD
// wireframe view shows. The home page must not load the GLB (757 KB) or
// three.js, so this is the whole model as the card sees it.
//
// Output: public/data/airframe-edges.bin, little-endian:
//   u32  segment count N
//   f32  bbox min xyz, f32 bbox max xyz
//   i16  N * 2 * 3 positions, quantised over the bbox
//   u8   N part ids (PARTS order below)
//
// Thresholds are raised per part until the file fits the budget.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { mkdirSync, writeFileSync } from 'node:fs';

const SRC = 'public/models/fyp-drone-parts.glb';
const OUT = 'public/data/airframe-edges.bin';
const BUDGET_BYTES = 26 * 1024;

/** Order matters: it is the id the card's shader colours by. */
export const PARTS = ['frame', 'motors', 'compute', 'depth-camera', 'flight-controller', 'power', 'misc'];

function partOf(name) {
  if (name.startsWith('rotor')) return 'motors';
  if (name.startsWith('part-')) return name.slice(5);
  return 'misc';
}

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(SRC);

function transform(m, x, y, z) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

/** Per part: welded triangles in world space. */
const meshes = [];
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const world = node.getWorldMatrix();
  const part = partOf(node.getName());
  const verts = [];
  const keyToId = new Map();
  const tris = [];
  const weld = (p) => {
    // 0.1 mm grid: CAD exports split vertices per face; weld them back.
    const k = p.map((v) => Math.round(v * 1e4)).join(',');
    let id = keyToId.get(k);
    if (id === undefined) {
      id = verts.length;
      keyToId.set(k, id);
      verts.push(p);
    }
    return id;
  };
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    const idx = prim.getIndices();
    const count = idx ? idx.getCount() : pos.getCount();
    const local = [];
    for (let i = 0; i < pos.getCount(); i++) {
      const v = pos.getElement(i, []);
      local.push(weld(transform(world, v[0], v[1], v[2])));
    }
    for (let i = 0; i < count; i += 3) {
      const a = local[idx ? idx.getScalar(i) : i];
      const b = local[idx ? idx.getScalar(i + 1) : i + 1];
      const c = local[idx ? idx.getScalar(i + 2) : i + 2];
      if (a !== b && b !== c && a !== c) tris.push([a, b, c]);
    }
  }
  meshes.push({ part, verts, tris });
}

function normal(v, [a, b, c]) {
  const u = [v[b][0] - v[a][0], v[b][1] - v[a][1], v[b][2] - v[a][2]];
  const w = [v[c][0] - v[a][0], v[c][1] - v[a][1], v[c][2] - v[a][2]];
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

/** Feature edges of one mesh at a crease angle, minus very short ones. */
function featureEdges({ verts, tris }, angleDeg, minLen) {
  const edges = new Map();
  tris.forEach((t) => {
    const n = normal(verts, t);
    for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      const e = edges.get(k);
      if (e) e.normals.push(n);
      else edges.set(k, { a, b, normals: [n] });
    }
  });
  const cos = Math.cos((angleDeg * Math.PI) / 180);
  const out = [];
  for (const { a, b, normals } of edges.values()) {
    const pa = verts[a];
    const pb = verts[b];
    if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]) < minLen) continue;
    const sharp =
      normals.length === 1 ||
      (normals.length === 2 &&
        normals[0][0] * normals[1][0] + normals[0][1] * normals[1][1] + normals[0][2] * normals[1][2] < cos);
    if (sharp) out.push([pa, pb]);
  }
  return out;
}

let bboxMin = [Infinity, Infinity, Infinity];
let bboxMax = [-Infinity, -Infinity, -Infinity];
for (const m of meshes)
  for (const v of m.verts)
    for (let k = 0; k < 3; k++) {
      bboxMin[k] = Math.min(bboxMin[k], v[k]);
      bboxMax[k] = Math.max(bboxMax[k], v[k]);
    }
const diag = Math.hypot(...bboxMax.map((v, k) => v - bboxMin[k]));

// Start fine and coarsen until the file fits. The frame is what reads as
// "drone", so it keeps the finest settings longest.
let angle = 30;
let minLen = diag * 0.004;
let segments;
for (;;) {
  segments = [];
  for (const m of meshes) {
    const scale = m.part === 'frame' ? 0.6 : m.part === 'misc' ? 2 : 1;
    for (const [a, b] of featureEdges(m, angle, minLen * scale)) {
      segments.push({ a, b, part: PARTS.indexOf(m.part) });
    }
  }
  const bytes = 4 + 24 + segments.length * (12 + 1);
  if (bytes <= BUDGET_BYTES) break;
  angle += 5;
  minLen *= 1.25;
  if (angle > 85) break;
}

const N = segments.length;
const buf = Buffer.alloc(4 + 24 + N * 12 + N);
let o = 0;
buf.writeUInt32LE(N, o); o += 4;
for (const v of [...bboxMin, ...bboxMax]) { buf.writeFloatLE(v, o); o += 4; }
const q = (v, k) =>
  Math.round(((v - bboxMin[k]) / (bboxMax[k] - bboxMin[k] || 1)) * 65535 - 32768);
for (const s of segments)
  for (const p of [s.a, s.b])
    for (let k = 0; k < 3; k++) { buf.writeInt16LE(q(p[k], k), o); o += 2; }
for (const s of segments) buf.writeUInt8(s.part, o++);

mkdirSync('public/data', { recursive: true });
writeFileSync(OUT, buf);
const perPart = PARTS.map((p, i) => `${p} ${segments.filter((s) => s.part === i).length}`).join(', ');
console.log(`wrote ${OUT}: ${N} segments, ${buf.length} bytes (crease ${angle}°). ${perPart}`);
