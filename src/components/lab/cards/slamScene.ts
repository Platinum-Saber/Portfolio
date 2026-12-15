import { compileProgram, uniforms, type GlTheme } from '@/lib/gl/core';
import { createBatch2d, fit, rgba, setBlend, type Batch2d } from '@/lib/gl/batch2d';
import type { GlScene } from '@/lib/gl/loop';
import { ARENA_HALF } from '@/lib/slam/arena';
import { createSim, type Scout, type SlamSim } from '@/lib/slam/sim';

/**
 * Lab card: the two mapping robots (ASCILAM) - R3.
 *
 * The same simulation as /lab/ascilam, top-down and on autopilot: both scouts
 * sweep their LiDAR, and the shared map fills in. When enough of the room is
 * mapped the run starts over, so the card always shows the map growing.
 */
const VS = /* glsl */ `#version 300 es
layout(location = 0) in vec2 a_pos;
uniform vec4 u_xf;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos * ${ARENA_HALF.toFixed(1)} * u_xf.xy + u_xf.zw, 0.0, 1.0);
}`;
const FS = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D u_map;
in vec2 v_uv;
out vec4 color;
void main() {
  vec4 c = texture(u_map, v_uv);
  color = vec4(c.rgb * c.a, c.a);
}`;

const RESTART_COVERAGE = 0.5;
const RESTART_SECONDS = 70;

export function createSlamScene(): GlScene {
  let sim: SlamSim = createSim();
  let program: WebGLProgram | null = null;
  let us: { u_xf: WebGLUniformLocation | null } | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let quad: WebGLBuffer | null = null;
  let tex: WebGLTexture | null = null;
  let batch: Batch2d | null = null;
  let theme: GlTheme | null = null;
  let pixels = new Uint8Array(0);
  let lastT = 0;
  let lastRevision = -1;
  let frame = 0;

  const to255 = (c: [number, number, number]) =>
    [c[0] * 255, c[1] * 255, c[2] * 255] as [number, number, number];

  function drawScout(b: Batch2d, s: Scout, col: [number, number, number]) {
    const { x, y, th } = s.truth;
    // LiDAR returns as faint rays, hits as bright dots.
    for (let i = 0; i < s.scan.length; i += 2) {
      const p = s.scan[i];
      b.line(x, y, p.x, p.y, rgba(col, 0.16), rgba(col, 0.04));
    }
    // Body: a small arrow pointing where it is heading.
    const r = 0.32;
    const tip = [x + Math.cos(th) * r * 1.4, y + Math.sin(th) * r * 1.4];
    const l = [x + Math.cos(th + 2.5) * r, y + Math.sin(th + 2.5) * r];
    const rr = [x + Math.cos(th - 2.5) * r, y + Math.sin(th - 2.5) * r];
    b.line(tip[0], tip[1], l[0], l[1], rgba(col, 1));
    b.line(l[0], l[1], rr[0], rr[1], rgba(col, 1));
    b.line(rr[0], rr[1], tip[0], tip[1], rgba(col, 1));
  }

  return {
    init(gl, t) {
      theme = t;
      program = compileProgram(gl, VS, FS);
      us = uniforms(gl, program, ['u_xf'] as const);
      vao = gl.createVertexArray();
      quad = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const size = sim.merged.size;
      pixels = new Uint8Array(size * size * 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      lastRevision = -1;
      batch = createBatch2d(gl);
    },

    theme(_gl, t) {
      theme = t;
      lastRevision = -1;
    },

    frame(gl, t, w, h) {
      if (!program || !batch || !theme || !tex || !us) return;
      const dt = Math.min(Math.max(t - lastT, 0), 0.05);
      lastT = t;
      sim.step(dt, null, [0, 0]);
      if (sim.elapsed > RESTART_SECONDS || (frame % 60 === 0 && sim.merged.coverage() > RESTART_COVERAGE)) {
        sim = createSim();
        lastRevision = -1;
      }
      frame += 1;

      // The map is 240x240; re-uploading every third frame is plenty.
      if (sim.merged.revision !== lastRevision && frame % 3 === 0) {
        lastRevision = sim.merged.revision;
        sim.merged.paint(pixels, to255(theme.fg), to255(theme.accent));
        gl.bindTexture(gl.TEXTURE_2D, tex);
        const size = sim.merged.size;
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      }

      const xf = fit(0, 0, ARENA_HALF * 2, ARENA_HALF * 2, w, h);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.uniform4fv(us.u_xf, xf);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);

      setBlend(gl, theme.dark);
      const H = ARENA_HALF;
      batch.line(-H, -H, H, -H, rgba(theme.fg, 0.12));
      batch.line(H, -H, H, H, rgba(theme.fg, 0.12));
      batch.line(H, H, -H, H, rgba(theme.fg, 0.12));
      batch.line(-H, H, -H, -H, rgba(theme.fg, 0.12));
      drawScout(batch, sim.alpha, theme.accent);
      drawScout(batch, sim.bravo, theme.copper);
      batch.flush('lines', xf);
    },

    dispose(gl) {
      batch?.dispose();
      if (tex) gl.deleteTexture(tex);
      if (quad) gl.deleteBuffer(quad);
      if (vao) gl.deleteVertexArray(vao);
      if (program) gl.deleteProgram(program);
      batch = null;
      program = null;
    },
  };
}
