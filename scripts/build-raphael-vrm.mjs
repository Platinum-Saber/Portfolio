/**
 * Builds the web copy of Raphael's 3D model for /lab/raphael.
 *
 *   node scripts/build-raphael-vrm.mjs [in] [out]
 *   default: assets/raw/raphael.vrm -> public/models/raphael.vrm
 *
 * Why not build-assets.mjs / glTF-Transform: the file is VRM 0.x. Its `VRM`
 * extension (humanoid bones, blink and mouth shapes, spring-bone hair, MToon
 * materials) points at nodes, meshes, materials AND textures by index.
 * glTF-Transform drops unknown extensions and renumbers textures on write, so
 * the model would load without a skeleton map or face. This script edits the
 * GLB in place instead and keeps every index as it was:
 *
 * - Textures over 32 KB: longest side capped at 1024 px, re-encoded as WebP
 *   (EXT_texture_webp). The source PNGs are up to 4096 px and ~10 MB together.
 * - Geometry: every bufferView compressed with EXT_meshopt_compression
 *   (indices as TRIANGLES, the rest as ATTRIBUTES). Lossless; three's
 *   MeshoptDecoder undoes it on load. The 57 face shapes are mostly zeros,
 *   which is where most of the saving comes from.
 *
 * Deterministic: the same input gives the same bytes.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { MeshoptEncoder } from 'meshoptimizer';

const IN = process.argv[2] ?? 'assets/raw/raphael.vrm';
const OUT = process.argv[3] ?? 'public/models/raphael.vrm';
const MAX_SIDE = 1024;
const MIN_BYTES = 32 * 1024;

const pad4 = (n) => (n + 3) & ~3;

function readGlb(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binStart);
  const bin = buf.subarray(binStart + 8, binStart + 8 + binLen);
  return { json, bin };
}

function writeGlb(json, bin) {
  const jsonBuf = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPadded = Buffer.concat([jsonBuf, Buffer.alloc(pad4(jsonBuf.length) - jsonBuf.length, 0x20)]);
  const binPadded = Buffer.concat([bin, Buffer.alloc(pad4(bin.length) - bin.length)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + binPadded.length, 8);
  const chunk = (len, type) => {
    const h = Buffer.alloc(8);
    h.writeUInt32LE(len, 0);
    h.writeUInt32LE(type, 4);
    return h;
  };
  return Buffer.concat([
    header,
    chunk(jsonPadded.length, 0x4e4f534a),
    jsonPadded,
    chunk(binPadded.length, 0x004e4942),
    binPadded,
  ]);
}

const addUsed = (json, name, required = false) => {
  json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), name])];
  if (required) json.extensionsRequired = [...new Set([...(json.extensionsRequired ?? []), name])];
};

const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };

async function main() {
  await MeshoptEncoder.ready;
  const src = fs.readFileSync(IN);
  const { json, bin } = readGlb(src);
  if (json.buffers.length !== 1 || json.buffers[0].uri) throw new Error('expected one embedded buffer');

  // New bytes per bufferView; null = drop (never happens here, kept simple).
  const views = json.bufferViews.map((bv) => bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength));
  const compressed = new Map(); // view index -> { data, mode, count, stride }

  // ── Textures ────────────────────────────────────────────────────────────
  let texBefore = 0;
  let texAfter = 0;
  const webpOf = new Map(); // image index -> new image index (reuse the slot)
  for (const [i, img] of json.images.entries()) {
    const data = views[img.bufferView];
    texBefore += data.length;
    if (data.length < MIN_BYTES) {
      texAfter += data.length;
      continue;
    }
    const meta = await sharp(data).metadata();
    const scale = Math.min(1, MAX_SIDE / Math.max(meta.width, meta.height));
    const webp = await sharp(data)
      .resize(Math.round(meta.width * scale), Math.round(meta.height * scale), { kernel: 'lanczos3' })
      .webp({ quality: 88, alphaQuality: 100, effort: 6 })
      .toBuffer();
    views[img.bufferView] = webp;
    img.mimeType = 'image/webp';
    webpOf.set(i, i);
    texAfter += webp.length;
    console.log(`  ${img.name}: ${meta.width}x${meta.height} ${(data.length / 1024) | 0} KB -> ${(webp.length / 1024) | 0} KB`);
  }
  for (const t of json.textures) {
    if (webpOf.has(t.source)) {
      t.extensions = { ...(t.extensions ?? {}), EXT_texture_webp: { source: t.source } };
      delete t.source;
    }
  }
  if (webpOf.size) addUsed(json, 'EXT_texture_webp', true);

  // ── Geometry: meshopt per bufferView ────────────────────────────────────
  const users = new Map();
  for (const a of json.accessors) {
    if (a.bufferView == null) continue;
    if (a.sparse) throw new Error('sparse accessors not handled');
    const u = users.get(a.bufferView) ?? [];
    u.push(a);
    users.set(a.bufferView, u);
  }
  const triangleIndices = new Set();
  for (const m of json.meshes)
    for (const p of m.primitives) if (p.indices != null && (p.mode ?? 4) === 4) triangleIndices.add(p.indices);
  const indexAccessors = new Set(json.meshes.flatMap((m) => m.primitives.map((p) => p.indices)).filter((x) => x != null));

  let geoBefore = 0;
  let geoAfter = 0;
  for (const [vi, us] of users) {
    if (us.length !== 1 || json.bufferViews[vi].byteStride) continue;
    const a = us[0];
    const ai = json.accessors.indexOf(a);
    const stride = COMPONENTS[a.type] * BYTES[a.componentType];
    const raw = views[vi];
    if ((a.byteOffset ?? 0) !== 0 || raw.length !== stride * a.count) continue;
    let data;
    let mode;
    let count = a.count;
    if (indexAccessors.has(ai)) {
      if (a.type !== 'SCALAR' || (stride !== 2 && stride !== 4)) continue;
      const u8 = new Uint8Array(raw.buffer, raw.byteOffset, raw.length);
      const idx = stride === 4 ? new Uint32Array(u8.slice().buffer) : new Uint16Array(u8.slice().buffer);
      if (triangleIndices.has(ai) && a.count % 3 === 0) {
        data = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer), a.count, stride);
        mode = 'TRIANGLES';
      } else {
        data = MeshoptEncoder.encodeIndexSequence(new Uint8Array(idx.buffer), a.count, stride);
        mode = 'INDICES';
      }
    } else {
      if (stride % 4 !== 0 || stride > 256) continue;
      data = MeshoptEncoder.encodeVertexBuffer(new Uint8Array(raw), a.count, stride);
      mode = 'ATTRIBUTES';
    }
    geoBefore += raw.length;
    geoAfter += data.length;
    compressed.set(vi, { data: Buffer.from(data), mode, count, stride });
  }

  // ── Re-pack: buffer 0 holds images + uncompressed views + compressed data;
  //    buffer 1 is the meshopt fallback, which has no bytes at all. ─────────
  const parts = [];
  let offset = 0;
  const place = (b) => {
    const at = offset;
    parts.push(b);
    const padded = pad4(b.length);
    if (padded > b.length) parts.push(Buffer.alloc(padded - b.length));
    offset += padded;
    return at;
  };
  let fallbackLen = 0;
  json.bufferViews.forEach((bv, i) => {
    const c = compressed.get(i);
    if (c) {
      const at = place(c.data);
      bv.buffer = 1;
      bv.byteOffset = fallbackLen;
      fallbackLen += pad4(bv.byteLength);
      bv.extensions = {
        EXT_meshopt_compression: {
          buffer: 0,
          byteOffset: at,
          byteLength: c.data.length,
          byteStride: c.stride,
          count: c.count,
          mode: c.mode,
        },
      };
    } else {
      bv.buffer = 0;
      bv.byteOffset = place(views[i]);
      bv.byteLength = views[i].length;
    }
  });
  const newBin = Buffer.concat(parts);
  json.buffers = [
    { byteLength: newBin.length },
    { byteLength: fallbackLen, extensions: { EXT_meshopt_compression: { fallback: true } } },
  ];
  if (compressed.size) addUsed(json, 'EXT_meshopt_compression', true);

  const out = writeGlb(json, newBin);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, out);
  const kb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;
  console.log(`textures ${kb(texBefore)} -> ${kb(texAfter)}; geometry ${kb(geoBefore)} -> ${kb(geoAfter)} (${compressed.size} views)`);
  console.log(`${IN} ${kb(src.length)} -> ${OUT} ${kb(out.length)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
