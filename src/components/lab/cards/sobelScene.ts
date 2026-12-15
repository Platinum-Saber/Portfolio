import { compileProgram, uniforms, type GlTheme } from '@/lib/gl/core';
import { createBatch2d, rgba, type Batch2d } from '@/lib/gl/batch2d';
import type { GlScene } from '@/lib/gl/loop';
import { FRAG } from '@/lib/sobel/renderer';
import { SyntheticScene } from '@/lib/sobel/syntheticScene';

/**
 * Lab card: the edge finder (Sobel) - R3.
 *
 * The exact fragment shader /lab/sobel runs, on its moving test target
 * rather than a camera (a card never asks for permissions). A divider sweeps
 * across: the untouched picture on the left, the outlines on the right.
 */

// Our own vertex stage, so the 4:3 test target is cropped to the card's
// shape (cover) instead of stretched. The fragment stage is shared as-is.
const VERT = /* glsl */ `#version 300 es
layout(location = 0) in vec2 aPos;
uniform vec2 u_uvScale;
out vec2 vUv;
void main() {
  vUv = (aPos * 0.5) * u_uvScale + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const SOBEL_UNIFORMS = ['uSource', 'uTexel', 'uEdge', 'uBg', 'uMirror', 'uSplit', 'u_uvScale'] as const;

export function createSobelScene(): GlScene {
  const source = new SyntheticScene();
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let quad: WebGLBuffer | null = null;
  let tex: WebGLTexture | null = null;
  let batch: Batch2d | null = null;
  let theme: GlTheme | null = null;
  let u: Record<(typeof SOBEL_UNIFORMS)[number], WebGLUniformLocation | null> | null = null;
  let frame = 0;

  return {
    init(gl, t) {
      theme = t;
      program = compileProgram(gl, VERT, FRAG);
      u = uniforms(gl, program, SOBEL_UNIFORMS);
      // Pinned in the shader, so asking for it cannot stall on the link.
      const aPos = 0;
      vao = gl.createVertexArray();
      quad = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      frame = 0;
      batch = createBatch2d(gl);
    },
    theme(_gl, t) {
      theme = t;
    },
    frame(gl, t, w, h) {
      if (!program || !tex || !batch || !theme || !u) return;
      // Redraw and re-upload the 720x540 target every other frame.
      if (frame++ % 2 === 0) {
        source.draw(t);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source.canvas);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      }
      const split = 0.5 + 0.32 * Math.sin(t * 0.45);
      const srcAspect = source.width / source.height;
      const viewAspect = w / h;
      const uvScale: [number, number] =
        viewAspect > srcAspect ? [1, srcAspect / viewAspect] : [viewAspect / srcAspect, 1];

      gl.disable(gl.BLEND);
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(u.uSource, 0);
      gl.uniform2f(u.uTexel, 1 / source.width, 1 / source.height);
      gl.uniform3fv(u.uEdge, theme.accent);
      gl.uniform3fv(u.uBg, theme.dark ? theme.bg : [0.07, 0.08, 0.09]);
      gl.uniform1f(u.uMirror, 0);
      gl.uniform1f(u.uSplit, split);
      gl.uniform2fv(u.u_uvScale, uvScale);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);

      // The divider, in clip space.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const x = split * 2 - 1;
      batch.line(x, -1, x, 1, rgba(theme.copper, 0.95));
      batch.flush('lines', [1, 1, 0, 0]);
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
