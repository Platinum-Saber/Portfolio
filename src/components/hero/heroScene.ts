import {
  compileProgram,
  lookAt,
  makeVao,
  multiply,
  perspective,
  uniforms,
  type GlTheme,
} from '@/lib/gl/core';
import type { GlScene } from '@/lib/gl/loop';
import { makeSeededRandom } from '@/lib/random';

/**
 * The home hero's ambient scene - docs/REDESIGN-TELEMETRY.md (R2).
 *
 * A chip on a circuit board, sitting in a valley of point-cloud hills - the
 * two halves of the work (the electronics, and the world the sensors see).
 * Three draw calls: the terrain points, the copper traces and rings as lines,
 * and the vias at the trace ends as points. Everything moves in the vertex
 * shaders; the CPU builds the buffers once and then only sets uniforms.
 *
 * Loaded with a dynamic import after the page is idle - see HeroVisual.tsx.
 */

// Terrain grid is square; its resolution is chosen per device in buildTerrain.
const SPAN_X = 18;
const SPAN_Z = 18;
const DIE = 0.7; // half-size of the chip
const PLATEAU = 2.9; // radius of the flat board around it

/* ---- Terrain --------------------------------------------------------- */

const TERRAIN_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec2 a_xz;
uniform mat4 u_mvp;
uniform mat4 u_view;
uniform float u_time;
uniform float u_dpr;
out float v_alpha;
out float v_height;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int k = 0; k < 4; k++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

void main() {
  vec2 p = a_xz;
  float r = length(p);
  // Flat board in the middle, hills rising away from it.
  float mask = smoothstep(${(PLATEAU + 0.2).toFixed(1)}, ${(PLATEAU + 1.8).toFixed(1)}, r);
  float h = fbm(p * 0.32 + vec2(u_time * 0.015, 3.1)) ;
  h = pow(h, 1.4) * 4.6 * mask;
  // A slow swell so the cloud breathes.
  h += sin(p.x * 0.6 + u_time * 0.4) * 0.06 * mask;
  vec3 pos = vec3(p.x, h, p.y);

  gl_Position = u_mvp * vec4(pos, 1.0);
  float depth = -(u_view * vec4(pos, 1.0)).z;
  // Depth falloff, like a depth camera losing returns with range.
  float fade = smoothstep(21.0, 6.0, depth);
  v_alpha = fade * mask;
  v_height = h;
  gl_PointSize = u_dpr * mix(1.8, 3.6, clamp(h / 3.0, 0.0, 1.0)) * (9.0 / max(depth, 1.0));
}`;

const TERRAIN_FS = /* glsl */ `#version 300 es
precision highp float;
in float v_alpha;
in float v_height;
uniform vec3 u_accent;
uniform vec3 u_copper;
uniform float u_gain;
out vec4 color;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  if (dot(c, c) > 0.25) discard;
  float lift = clamp(v_height / 3.2, 0.0, 1.0);
  // Low ground in the accent, the highest ridges warm toward copper.
  vec3 col = mix(u_accent, u_copper, smoothstep(0.55, 1.0, lift));
  float a = v_alpha * (0.4 + 1.0 * lift) * u_gain;
  color = vec4(col * a, a); // premultiplied
}`;

/* ---- Traces, die and rings ------------------------------------------ */

// a_data: x = position along the trace 0..1, y = per-trace phase, z = kind
//   kind 0 trace, 1 die outline, 2 halo ring, 3 scan ring, 4 via
const LINES_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_data;
uniform mat4 u_mvp;
uniform float u_time;
uniform float u_dpr;
out vec3 v_data;
out float v_scan;
void main() {
  vec3 pos = a_pos;
  float kind = a_data.z;
  float scan = 0.0;
  if (kind > 1.5 && kind < 2.5) {
    pos.xz *= 1.0 + 0.04 * sin(u_time * 1.6);
  } else if (kind > 2.5 && kind < 3.5) {
    // The scan ring sweeps outward across the board and fades.
    scan = fract(u_time * 0.18);
    pos.xz *= mix(1.0, 3.4, scan);
  }
  v_scan = scan;
  v_data = a_data;
  gl_Position = u_mvp * vec4(pos, 1.0);
  gl_PointSize = 4.0 * u_dpr;
}`;

const LINES_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 v_data;
in float v_scan;
uniform vec3 u_accent;
uniform vec3 u_copper;
uniform float u_time;
uniform float u_gain;
uniform float u_points;
out vec4 color;
void main() {
  float kind = v_data.z;
  if (u_points > 0.5) {
    vec2 c = gl_PointCoord - 0.5;
    if (dot(c, c) > 0.25) discard;
  }
  vec3 col;
  float a;
  if (kind < 0.5 || kind > 3.5) {
    // Copper trace with a signal pulse running outward along it.
    float head = fract(u_time * 0.22 + v_data.y);
    float pulse = exp(-pow((head - v_data.x) * 9.0, 2.0));
    col = mix(u_copper, vec3(1.0, 0.86, 0.6), pulse * 0.6);
    a = 0.72 + 0.28 * pulse;
    if (kind > 3.5) a = 0.85;
  } else if (kind < 1.5) {
    col = u_accent; a = 0.7;
  } else if (kind < 2.5) {
    col = u_accent; a = 0.75 + 0.25 * sin(u_time * 1.6);
  } else {
    col = u_accent; a = 0.6 * (1.0 - v_scan);
  }
  a *= u_gain;
  color = vec4(col * a, a);
}`;

type Buffers = { vao: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number };

function buildTerrain(): Float32Array {
  // ~100k points on a desktop, ~32k on a phone, where the visual sits at half
  // opacity behind the text anyway. Points ~9px apart is what reads as a scan.
  const N = window.innerWidth < 900 ? 180 : 320;
  const GX = N;
  const GZ = N;
  const out = new Float32Array(GX * GZ * 2);
  const rand = makeSeededRandom(11);
  let i = 0;
  for (let z = 0; z < GZ; z++) {
    for (let x = 0; x < GX; x++) {
      // A little jitter so it reads as a scan, not a lattice.
      out[i++] = (x / (GX - 1) - 0.5) * SPAN_X + (rand() - 0.5) * 0.03;
      out[i++] = (z / (GZ - 1) - 0.5) * SPAN_Z + (rand() - 0.5) * 0.03;
    }
  }
  return out;
}

/** Copper routes leaving the chip on all four sides, in 45-degree PCB style. */
function buildBoard() {
  const rand = makeSeededRandom(23);
  const pos: number[] = [];
  const data: number[] = [];
  const vias: number[] = [];
  const viaData: number[] = [];
  const Y = 0.02;
  const seg = (a: number[], b: number[], ta: number, tb: number, phase: number, kind: number) => {
    pos.push(a[0], Y, a[1], b[0], Y, b[1]);
    data.push(ta, phase, kind, tb, phase, kind);
  };

  const PINS = 7;
  const sides: [number[], number[]][] = [
    [[1, 0], [0, 1]],
    [[-1, 0], [0, 1]],
    [[0, 1], [1, 0]],
    [[0, -1], [1, 0]],
  ];
  for (const [out, along] of sides) {
    for (let k = 0; k < PINS; k++) {
      const offset = ((k + 0.5) / PINS - 0.5) * DIE * 1.7;
      const start = [out[0] * DIE + along[0] * offset, out[1] * DIE + along[1] * offset];
      const l1 = 0.15 + rand() * 0.5;
      const bend = rand() < 0.5 ? -1 : 1;
      const l2 = 0.1 + rand() * 0.45;
      const l3 = 0.3 + rand() * 1.1;
      const p1 = [start[0] + out[0] * l1, start[1] + out[1] * l1];
      const d = Math.SQRT1_2;
      const p2 = [
        p1[0] + (out[0] + along[0] * bend) * d * l2,
        p1[1] + (out[1] + along[1] * bend) * d * l2,
      ];
      let p3 = [p2[0] + out[0] * l3, p2[1] + out[1] * l3];
      // Keep every trace on the flat board.
      const r3 = Math.hypot(p3[0], p3[1]);
      if (r3 > PLATEAU - 0.2) {
        const s = (PLATEAU - 0.2) / r3;
        p3 = [p3[0] * s, p3[1] * s];
      }
      const total = l1 + l2 + l3;
      const t1 = l1 / total;
      const t2 = (l1 + l2) / total;
      const phase = rand();
      seg(start, p1, 0, t1, phase, 0);
      seg(p1, p2, t1, t2, phase, 0);
      seg(p2, p3, t2, 1, phase, 0);
      vias.push(p3[0], Y, p3[1]);
      viaData.push(1, phase, 4);
    }
  }

  // Die: outer and inner outline.
  for (const s of [DIE, DIE * 0.72]) {
    const c = [
      [-s, -s],
      [s, -s],
      [s, s],
      [-s, s],
    ];
    for (let k = 0; k < 4; k++) seg(c[k], c[(k + 1) % 4], 0, 0, 0, 1);
  }

  // Halo ring and the outward scan ring.
  const N = 72;
  for (const [radius, kind] of [
    [DIE * 1.45, 2],
    [DIE * 1.45, 3],
  ] as const) {
    for (let k = 0; k < N; k++) {
      const a0 = (k / N) * Math.PI * 2;
      const a1 = ((k + 1) / N) * Math.PI * 2;
      seg(
        [Math.cos(a0) * radius, Math.sin(a0) * radius],
        [Math.cos(a1) * radius, Math.sin(a1) * radius],
        0,
        0,
        0,
        kind,
      );
    }
  }

  return {
    lines: { pos: new Float32Array(pos), data: new Float32Array(data) },
    vias: { pos: new Float32Array(vias), data: new Float32Array(viaData) },
  };
}

export function createHeroScene(): GlScene & { setPointer(x: number, y: number): void } {
  let terrainProg: WebGLProgram | null = null;
  let linesProg: WebGLProgram | null = null;
  let terrain: Buffers | null = null;
  let lines: Buffers | null = null;
  let vias: Buffers | null = null;
  let tu: ReturnType<typeof terrainUniforms> | null = null;
  let lu: ReturnType<typeof lineUniforms> | null = null;
  let theme: GlTheme | null = null;

  // Pointer target and the eased value the camera actually follows.
  const pointer = { x: 0, y: 0, ex: 0, ey: 0 };

  function terrainUniforms(gl: WebGL2RenderingContext, p: WebGLProgram) {
    return uniforms(gl, p, ['u_mvp', 'u_view', 'u_time', 'u_dpr', 'u_accent', 'u_copper', 'u_gain'] as const);
  }
  function lineUniforms(gl: WebGL2RenderingContext, p: WebGLProgram) {
    return uniforms(gl, p, ['u_mvp', 'u_time', 'u_dpr', 'u_accent', 'u_copper', 'u_gain', 'u_points'] as const);
  }

  function applyTheme(gl: WebGL2RenderingContext, t: GlTheme) {
    theme = t;
    gl.enable(gl.BLEND);
    // Additive glow reads as light on a dark page and as a smudge on a pale
    // one, so the light theme composites normally (premultiplied "over").
    if (t.dark) gl.blendFunc(gl.ONE, gl.ONE);
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  return {
    setPointer(x, y) {
      pointer.x = x;
      pointer.y = y;
    },

    init(gl, t) {
      terrainProg = compileProgram(gl, TERRAIN_VS, TERRAIN_FS);
      linesProg = compileProgram(gl, LINES_VS, LINES_FS);
      tu = terrainUniforms(gl, terrainProg);
      lu = lineUniforms(gl, linesProg);

      const xz = buildTerrain();
      terrain = { ...makeVao(gl, [{ location: 0, size: 2, data: xz }]), count: xz.length / 2 };
      const board = buildBoard();
      lines = {
        ...makeVao(gl, [
          { location: 0, size: 3, data: board.lines.pos },
          { location: 1, size: 3, data: board.lines.data },
        ]),
        count: board.lines.pos.length / 3,
      };
      vias = {
        ...makeVao(gl, [
          { location: 0, size: 3, data: board.vias.pos },
          { location: 1, size: 3, data: board.vias.data },
        ]),
        count: board.vias.pos.length / 3,
      };
      gl.disable(gl.DEPTH_TEST);
      applyTheme(gl, t);
    },

    theme: applyTheme,

    frame(gl, time, w, h) {
      if (!terrainProg || !linesProg || !tu || !lu || !terrain || !lines || !vias || !theme) return;
      pointer.ex += (pointer.x - pointer.ex) * 0.04;
      pointer.ey += (pointer.y - pointer.ey) * 0.04;

      const yaw = time * 0.035 + pointer.ex * 0.35 + 0.6;
      const R = 8.6;
      const eye: [number, number, number] = [
        Math.sin(yaw) * R,
        4.6 - pointer.ey * 0.9,
        Math.cos(yaw) * R,
      ];
      const view = lookAt(eye, [0, 0.4, 0]);
      const proj = perspective((38 * Math.PI) / 180, w / h, 0.1, 60);
      const mvp = multiply(proj, view);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const gain = theme.dark ? 1 : 0.9;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(terrainProg);
      gl.uniformMatrix4fv(tu.u_mvp, false, mvp);
      gl.uniformMatrix4fv(tu.u_view, false, view);
      gl.uniform1f(tu.u_time, time);
      gl.uniform1f(tu.u_dpr, dpr);
      gl.uniform3fv(tu.u_accent, theme.accent);
      gl.uniform3fv(tu.u_copper, theme.copper);
      gl.uniform1f(tu.u_gain, gain);
      gl.bindVertexArray(terrain.vao);
      gl.drawArrays(gl.POINTS, 0, terrain.count);

      gl.useProgram(linesProg);
      gl.uniformMatrix4fv(lu.u_mvp, false, mvp);
      gl.uniform1f(lu.u_time, time);
      gl.uniform1f(lu.u_dpr, dpr);
      gl.uniform3fv(lu.u_accent, theme.accent);
      gl.uniform3fv(lu.u_copper, theme.copper);
      gl.uniform1f(lu.u_gain, gain);
      gl.uniform1f(lu.u_points, 0);
      gl.bindVertexArray(lines.vao);
      gl.drawArrays(gl.LINES, 0, lines.count);

      gl.uniform1f(lu.u_points, 1);
      gl.bindVertexArray(vias.vao);
      gl.drawArrays(gl.POINTS, 0, vias.count);
      gl.bindVertexArray(null);
    },

    dispose(gl) {
      for (const b of [terrain, lines, vias]) {
        if (!b) continue;
        b.buffers.forEach((x) => gl.deleteBuffer(x));
        gl.deleteVertexArray(b.vao);
      }
      if (terrainProg) gl.deleteProgram(terrainProg);
      if (linesProg) gl.deleteProgram(linesProg);
      terrain = lines = vias = null;
      terrainProg = linesProg = null;
    },
  };
}
