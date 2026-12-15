import { compileProgram, lookAt, uniforms, multiply, perspective, type GlTheme } from '@/lib/gl/core';
import { setBlend } from '@/lib/gl/batch2d';
import type { GlScene } from '@/lib/gl/loop';

/**
 * Lab card: the drone - R3.
 *
 * The real FYP airframe as a CAD-style wireframe, turning slowly. Every few
 * seconds - and while the card is hovered - the parts drift apart along the
 * line from the centre, a teaser for the exploded view on /lab/drone.
 * Geometry is the feature-edge file built by scripts/build-airframe-edges.mjs.
 *
 * Frame in copper (the physical structure), electronics in the accent.
 */
const DATA_URL = '/data/airframe-edges.bin';

/** Part ids in the file; must match PARTS in build-airframe-edges.mjs. */
const FRAME = 0;
const MISC = 6;

const VS = /* glsl */ `#version 300 es
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_dir;
layout(location = 2) in float a_part;
uniform mat4 u_mvp;
uniform mat4 u_model;
uniform float u_explode;
out float v_part;
out float v_depth;
void main() {
  vec3 p = a_pos + a_dir * u_explode;
  vec4 world = u_model * vec4(p, 1.0);
  gl_Position = u_mvp * world;
  v_part = a_part;
  v_depth = world.z;
}`;

const FS = /* glsl */ `#version 300 es
precision highp float;
in float v_part;
in float v_depth;
uniform vec3 u_accent;
uniform vec3 u_copper;
uniform vec3 u_fg;
out vec4 color;
void main() {
  vec3 col = v_part < ${FRAME}.5 ? u_copper : (v_part > ${MISC - 1}.5 ? u_fg : u_accent);
  // Near edges bright, far edges dim, like a CAD viewport's depth cue.
  float a = mix(0.35, 0.95, smoothstep(-1.1, 1.1, v_depth));
  if (v_part > ${MISC - 1}.5) a *= 0.4;
  color = vec4(col * a, a);
}`;

type Geometry = { pos: Float32Array; dir: Float32Array; part: Float32Array; count: number };

/** Fetch and decode the wireframe. Returns null if it cannot be had. */
export async function loadAirframe(): Promise<Geometry | null> {
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const view = new DataView(buf);
    const n = view.getUint32(0, true);
    const min = [0, 1, 2].map((k) => view.getFloat32(4 + k * 4, true));
    const max = [0, 1, 2].map((k) => view.getFloat32(16 + k * 4, true));
    const q = new Int16Array(buf.slice(28, 28 + n * 12));
    const ids = new Uint8Array(buf, 28 + n * 12, n);

    const centre = min.map((v, k) => (v + max[k]) / 2);
    const extent = Math.max(...max.map((v, k) => v - min[k]));
    const scale = 2.2 / extent;
    const count = n * 2;
    const pos = new Float32Array(count * 3);
    const part = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) {
        const v = min[k] + ((q[i * 3 + k] + 32768) / 65535) * (max[k] - min[k]);
        pos[i * 3 + k] = (v - centre[k]) * scale;
      }
      part[i] = ids[i >> 1];
    }

    // Explode direction per part: from the model centre to the part centre.
    const sums = new Map<number, [number, number, number, number]>();
    for (let i = 0; i < count; i++) {
      const s = sums.get(part[i]) ?? [0, 0, 0, 0];
      s[0] += pos[i * 3];
      s[1] += pos[i * 3 + 1];
      s[2] += pos[i * 3 + 2];
      s[3] += 1;
      sums.set(part[i], s);
    }
    const dirs = new Map<number, [number, number, number]>();
    for (const [id, s] of sums) {
      const c: [number, number, number] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
      // The frame stays put; everything else moves out, and up a little, so
      // parts stacked on the centre line still separate.
      if (id === FRAME) dirs.set(id, [0, 0, 0]);
      else dirs.set(id, [c[0] * 1.6, c[1] * 1.6 + 0.35, c[2] * 1.6]);
    }
    const dir = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) dir.set(dirs.get(part[i])!, i * 3);
    return { pos, dir, part, count };
  } catch {
    return null;
  }
}

const DRONE_UNIFORMS = ['u_mvp', 'u_model', 'u_explode', 'u_accent', 'u_copper', 'u_fg'] as const;

export function createDroneScene(geo: Geometry): GlScene & { setHover(on: boolean): void } {
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let buffers: WebGLBuffer[] = [];
  let u: Record<(typeof DRONE_UNIFORMS)[number], WebGLUniformLocation | null> | null = null;
  let theme: GlTheme | null = null;
  let hover = false;
  let explode = 0;
  let lastT = 0;

  return {
    setHover(on) {
      hover = on;
    },
    init(gl, t) {
      theme = t;
      program = compileProgram(gl, VS, FS);
      u = uniforms(gl, program, DRONE_UNIFORMS);
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      buffers = [
        [0, 3, geo.pos],
        [1, 3, geo.dir],
        [2, 1, geo.part],
      ].map(([loc, size, data]) => {
        const b = gl.createBuffer()!;
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data as Float32Array, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc as number);
        gl.vertexAttribPointer(loc as number, size as number, gl.FLOAT, false, 0, 0);
        return b;
      });
      gl.bindVertexArray(null);
    },
    theme(_gl, t) {
      theme = t;
    },
    frame(gl, t, w, h) {
      if (!program || !theme || !u) return;
      const dt = Math.min(Math.max(t - lastT, 0), 0.05);
      lastT = t;
      // A 10 s cycle: assembled, apart, back. Hover holds it apart.
      const phase = (t % 10) / 10;
      const auto =
        phase < 0.45 ? 0 : phase < 0.6 ? (phase - 0.45) / 0.15 : phase < 0.85 ? 1 : 1 - (phase - 0.85) / 0.15;
      const target = hover ? 1 : auto;
      explode += (target - explode) * Math.min(1, dt * 4);
      const e = explode * explode * (3 - 2 * explode);

      const yaw = t * 0.35;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      // prettier-ignore
      const model = new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
      const view = lookAt([0, 1.45, 3.2], [0, 0.05, 0]);
      const proj = perspective((34 * Math.PI) / 180, w / h, 0.1, 20);

      setBlend(gl, theme.dark);
      gl.useProgram(program);
      gl.uniformMatrix4fv(u.u_mvp, false, multiply(proj, view));
      gl.uniformMatrix4fv(u.u_model, false, model);
      gl.uniform1f(u.u_explode, e * 0.55);
      gl.uniform3fv(u.u_accent, theme.accent);
      gl.uniform3fv(u.u_copper, theme.copper);
      gl.uniform3fv(u.u_fg, theme.fg);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.LINES, 0, geo.count);
      gl.bindVertexArray(null);
    },
    dispose(gl) {
      buffers.forEach((b) => gl.deleteBuffer(b));
      if (vao) gl.deleteVertexArray(vao);
      if (program) gl.deleteProgram(program);
      program = null;
    },
  };
}
