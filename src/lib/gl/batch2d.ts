import { compileProgram, uniforms } from './core';

/**
 * Immediate-mode 2D lines and dots for the small Lab card scenes - R3.
 *
 * Push segments in world units, then `flush` draws them in one call with a
 * world-to-clip transform from `fit`. Colours are straight RGBA; the shader
 * premultiplies, to match the canvases' premultiplied alpha.
 */
const VS = /* glsl */ `#version 300 es
layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec4 a_col;
uniform vec4 u_xf;
uniform float u_size;
out vec4 v_col;
void main() {
  v_col = a_col;
  gl_Position = vec4(a_pos * u_xf.xy + u_xf.zw, 0.0, 1.0);
  gl_PointSize = u_size;
}`;

const FS = /* glsl */ `#version 300 es
precision highp float;
in vec4 v_col;
uniform float u_round;
out vec4 color;
void main() {
  if (u_round > 0.5) {
    vec2 c = gl_PointCoord - 0.5;
    if (dot(c, c) > 0.25) discard;
  }
  color = vec4(v_col.rgb * v_col.a, v_col.a);
}`;

export type Rgba = [number, number, number, number];
/** World-to-clip: x' = x*sx + tx, y' = y*sy + ty. */
export type Xform = [number, number, number, number];

/** Fit the world box centred on (cx, cy), w x h, into a w_px x h_px view. */
export function fit(
  cx: number,
  cy: number,
  w: number,
  h: number,
  pxW: number,
  pxH: number,
  pad = 0.06,
): Xform {
  const s = Math.min((pxW * (1 - 2 * pad)) / w, (pxH * (1 - 2 * pad)) / h);
  const sx = (2 * s) / pxW;
  const sy = (2 * s) / pxH;
  return [sx, sy, -cx * sx, -cy * sy];
}

export function createBatch2d(gl: WebGL2RenderingContext) {
  const program = compileProgram(gl, VS, FS);
  // Looked up on first draw, after linking has finished (core.ts).
  const u = uniforms(gl, program, ['u_xf', 'u_size', 'u_round'] as const);
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
  gl.bindVertexArray(null);

  let data = new Float32Array(6 * 2048);
  let n = 0; // vertices

  const vertex = (x: number, y: number, c: Rgba) => {
    if ((n + 1) * 6 > data.length) {
      const next = new Float32Array(data.length * 2);
      next.set(data);
      data = next;
    }
    const o = n * 6;
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = c[0];
    data[o + 3] = c[1];
    data[o + 4] = c[2];
    data[o + 5] = c[3];
    n += 1;
  };

  return {
    line(x1: number, y1: number, x2: number, y2: number, c: Rgba, c2: Rgba = c) {
      vertex(x1, y1, c);
      vertex(x2, y2, c2);
    },
    point(x: number, y: number, c: Rgba) {
      vertex(x, y, c);
    },
    circle(cx: number, cy: number, r: number, c: Rgba, segments = 32) {
      for (let i = 0; i < segments; i++) {
        const a0 = (i / segments) * Math.PI * 2;
        const a1 = ((i + 1) / segments) * Math.PI * 2;
        vertex(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, c);
        vertex(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, c);
      }
    },
    /** Draw what was pushed, then empty the batch. */
    flush(mode: 'lines' | 'points', xf: Xform, pointSize = 1) {
      if (!n) return;
      gl.useProgram(program);
      gl.uniform4fv(u.u_xf, xf);
      gl.uniform1f(u.u_size, pointSize);
      gl.uniform1f(u.u_round, mode === 'points' ? 1 : 0);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 6), gl.DYNAMIC_DRAW);
      gl.drawArrays(mode === 'lines' ? gl.LINES : gl.POINTS, 0, n);
      gl.bindVertexArray(null);
      n = 0;
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}

export type Batch2d = ReturnType<typeof createBatch2d>;

/** Premultiplied blending for a theme: additive glow on dark, "over" on light. */
export function setBlend(gl: WebGL2RenderingContext, dark: boolean) {
  gl.enable(gl.BLEND);
  if (dark) gl.blendFunc(gl.ONE, gl.ONE);
  else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}

export const rgba = (c: [number, number, number], a: number): Rgba => [c[0], c[1], c[2], a];
