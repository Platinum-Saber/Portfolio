/**
 * Builds the web copy of Raphael's 3D model for /lab/raphael.
 *
 *   node scripts/build-raphael-vrm.mjs [in] [out]
 *   default: assets/raw/raphael.vrm -> public/models/raphael-2.vrm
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
 * - The scarf: its Blender export left it OPAQUE with the picture only in the
 *   emissive slot over a black base, so its transparent texels (black, alpha
 *   0) drew as a black patch. It becomes MASK at 0.5 with the same picture as
 *   its base colour (for the alpha; the factor stays black, so it looks the
 *   same). See fixScarf().
 * - Every texture with transparent texels gets the nearest visible colour
 *   bled into them (bleedAlpha), so filtering at a cut edge never pulls in
 *   the black the exporter wrote there.
 *
 * Deterministic: the same input gives the same bytes.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { MeshoptEncoder } from 'meshoptimizer';

const IN = process.argv[2] ?? 'assets/raw/raphael.vrm';
const OUT = process.argv[3] ?? 'public/models/raphael-2.vrm';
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

/** The scarf's material, fixed in place (see the header). Idempotent. */
function fixScarf(json) {
  const m = json.materials.find((x) => x.name === 'Scarf_Clean_DoubleSided_Alpha');
  if (!m) throw new Error('scarf material not found');
  const tex = m.emissiveTexture ?? m.pbrMetallicRoughness?.baseColorTexture;
  if (!tex) throw new Error('scarf has no texture');
  m.alphaMode = 'MASK';
  m.alphaCutoff = 0.5;
  m.pbrMetallicRoughness = { ...(m.pbrMetallicRoughness ?? {}), baseColorTexture: { index: tex.index } };
}

/**
 * Fill every alpha-0 texel with the average colour of its already-filled
 * neighbours, ring by ring outward from the visible ones. Alpha is untouched,
 * so nothing that was invisible becomes visible. Returns false if the image
 * has no transparent texels next to visible ones.
 */
function bleedAlpha(px, w, h) {
  const n = w * h;
  const filled = new Uint8Array(n);
  let todo = 0;
  for (let i = 0; i < n; i++) {
    if (px[i * 4 + 3] > 0) filled[i] = 1;
    else todo++;
  }
  if (!todo || todo === n) return false;
  let frontier = [];
  for (let i = 0; i < n; i++) if (!filled[i]) frontier.push(i);
  while (frontier.length) {
    const next = [];
    const done = [];
    for (const i of frontier) {
      const x = i % w;
      const y = (i / w) | 0;
      let r = 0, g = 0, b = 0, c = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if ((dx || dy) && xx >= 0 && yy >= 0 && xx < w && yy < h && filled[yy * w + xx]) {
            const j = (yy * w + xx) * 4;
            r += px[j]; g += px[j + 1]; b += px[j + 2]; c++;
          }
        }
      if (c) done.push([i, Math.round(r / c), Math.round(g / c), Math.round(b / c)]);
      else next.push(i);
    }
    if (!done.length) break;
    for (const [i, r, g, b] of done) {
      px[i * 4] = r; px[i * 4 + 1] = g; px[i * 4 + 2] = b;
      filled[i] = 1;
    }
    frontier = next;
  }
  return true;
}

async function main() {
  await MeshoptEncoder.ready;
  const src = fs.readFileSync(IN);
  const { json, bin } = readGlb(src);
  fixScarf(json);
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
    let img2 = sharp(data).resize(Math.round(meta.width * scale), Math.round(meta.height * scale), {
      kernel: 'lanczos3',
    });
    if (meta.hasAlpha) {
      const { data: px, info } = await img2.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      if (bleedAlpha(px, info.width, info.height)) console.log(`  ${img.name}: colour bled under transparent texels`);
      img2 = sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } });
    }
    // `exact` keeps the RGB under alpha 0; without it the encoder may zero it again.
    const webp = await img2.webp({ quality: 88, alphaQuality: 100, effort: 6, exact: true }).toBuffer();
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
