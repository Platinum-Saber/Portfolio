/**
 * Raw WebGL2 helpers for the content pages - docs/REDESIGN-TELEMETRY.md (R2).
 *
 * three.js is ~150 KB gzipped and the lab routes already pay for it. The home
 * hero and the R3 lab cards are a few thousand points and lines each, so they
 * are written against WebGL2 directly with just the handful of helpers below.
 * Anything that would grow this file into a small engine is a sign the scene
 * belongs on a lab route instead.
 */

export type Rgb = [number, number, number];

/** Colours a scene takes from the page, so it follows the theme toggle. */
export type GlTheme = {
  dark: boolean;
  bg: Rgb;
  fg: Rgb;
  accent: Rgb;
  copper: Rgb;
  grid: Rgb;
};

/*
 * Programs link in parallel (R6). Asking the GPU anything about a program -
 * its link status, a uniform's location - makes the page wait until that
 * program has finished linking. Checking each one straight after linking it
 * meant the hero's two and the cards' four were built one after another,
 * with the main thread stuck waiting each time (most of `/`'s Lighthouse
 * blocking time). So:
 *   - compileProgram only starts the work and remembers the program;
 *   - uniforms() looks each location up the first time it is used;
 *   - the render loops draw nothing until programsReady() says every program
 *     on that context is done, which KHR_parallel_shader_compile lets them
 *     ask without waiting. Without that extension the first check waits
 *     once, for all of them together.
 */
const pending = new WeakMap<WebGL2RenderingContext, Set<WebGLProgram>>();

export function compileProgram(
  gl: WebGL2RenderingContext,
  vertexSrc: string,
  fragmentSrc: string,
): WebGLProgram {
  // Enabling the extension is what allows the completion query below.
  gl.getExtension('KHR_parallel_shader_compile');
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertexSrc],
    [gl.FRAGMENT_SHADER, fragmentSrc],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    // Flagged for deletion now; freed when the program is.
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  let set = pending.get(gl);
  if (!set) pending.set(gl, (set = new Set()));
  set.add(program);
  return program;
}

/**
 * True once every program started on `gl` has finished linking, so drawing
 * with them will not stall. Throws if one failed to link - the caller then
 * falls back to its poster.
 */
export function programsReady(gl: WebGL2RenderingContext): boolean {
  const set = pending.get(gl);
  if (!set || set.size === 0) return true;
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  if (ext) {
    for (const p of set) {
      if (gl.isProgram(p) && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) return false;
    }
  }
  try {
    for (const p of set) {
      if (gl.isProgram(p) && !gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(`WebGL program failed to link: ${gl.getProgramInfoLog(p)}`);
      }
    }
  } finally {
    set.clear();
  }
  return true;
}

/** Uniform locations, each looked up on first use (see above). */
export function uniforms<K extends string>(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  names: readonly K[],
): Record<K, WebGLUniformLocation | null> {
  const out = {} as Record<K, WebGLUniformLocation | null>;
  for (const n of names) {
    let loc: WebGLUniformLocation | null | undefined;
    Object.defineProperty(out, n, {
      enumerable: true,
      get: () => (loc === undefined ? (loc = gl.getUniformLocation(program, n)) : loc),
    });
  }
  return out;
}

/** A VAO holding float attributes, one buffer each. */
export function makeVao(
  gl: WebGL2RenderingContext,
  attributes: { location: number; size: number; data: Float32Array }[],
): { vao: WebGLVertexArrayObject; buffers: WebGLBuffer[] } {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffers = attributes.map(({ location, size, data }) => {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    return buf;
  });
  gl.bindVertexArray(null);
  return { vao, buffers };
}

/* ---- Colour ------------------------------------------------------------ */

function parseColor(value: string, fallback: Rgb): Rgb {
  const v = value.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(v);
  if (rgb) {
    const [r, g, b] = rgb[1].split(',').map((p) => parseFloat(p) / 255);
    if ([r, g, b].every(Number.isFinite)) return [r, g, b];
  }
  return fallback;
}

/** Read the theme from the CSS variables in globals.css. */
export function readTheme(): GlTheme {
  const root = document.documentElement;
  const css = getComputedStyle(root);
  const dark = root.getAttribute('data-theme') === 'dark';
  const get = (name: string, fallback: Rgb) =>
    parseColor(css.getPropertyValue(name), fallback);
  return {
    dark,
    bg: get('--bg', dark ? [0.04, 0.05, 0.06] : [0.98, 0.98, 0.98]),
    fg: get('--fg', dark ? [0.91, 0.92, 0.93] : [0.09, 0.1, 0.11]),
    accent: get('--accent', [0.24, 0.86, 0.63]),
    copper: get('--copper', [0.91, 0.64, 0.23]),
    // --grid-line is an rgba with low alpha; its RGB is what we want.
    grid: get('--grid-line', [0.55, 0.78, 0.75]),
  };
}

/* ---- Matrices (column-major, as WebGL expects) ------------------------- */

export type Mat4 = Float32Array;

export function perspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2);
  const nf = 1 / (near - far);
  // prettier-ignore
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

export function lookAt(
  eye: [number, number, number],
  target: [number, number, number],
  up: [number, number, number] = [0, 1, 0],
): Mat4 {
  const norm = (v: number[]) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cross = (a: number[], b: number[]) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = norm([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const x = norm(cross(up, z));
  const y = cross(z, x);
  // prettier-ignore
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
  ]);
}

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = s;
    }
  }
  return out;
}
