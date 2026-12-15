import { programsReady, readTheme, type GlTheme } from './core';

/**
 * The lifecycle every content-page canvas needs - docs/REDESIGN-TELEMETRY.md
 * (R2, reused by the R3 lab cards). It owns the things that are easy to get
 * wrong once and then copy: the DPR cap, sizing, pausing when nobody can see
 * the canvas, surviving context loss, and following the theme toggle.
 *
 * A scene only describes itself - build buffers in `init`, draw in `frame`,
 * free in `dispose`. It never sees the rAF loop.
 */
export interface GlScene {
  /** Build programs and buffers. Called again after a context restore. */
  init(gl: WebGL2RenderingContext, theme: GlTheme): void;
  /** Draw one frame. `t` is seconds since start; w/h are drawing-buffer px. */
  frame(gl: WebGL2RenderingContext, t: number, w: number, h: number): void;
  /** Theme toggled: update colour uniforms and blending. */
  theme?(gl: WebGL2RenderingContext, theme: GlTheme): void;
  /** Free GPU objects. Not called after a context loss (they are gone). */
  dispose(gl: WebGL2RenderingContext): void;
}

export type GlLoopOptions = {
  /** Device-pixel-ratio ceiling. Fill rate, not sharpness, is the limit. */
  maxDpr?: number;
  /** First frame drawn - time to fade the canvas in over its poster. */
  onReady?: () => void;
  /** Context lost - show the poster again. */
  onLost?: () => void;
};

/** Returns null if WebGL2 is unavailable, so the caller keeps its poster. */
export function createGlLoop(
  canvas: HTMLCanvasElement,
  scene: GlScene,
  { maxDpr = 1.5, onReady, onLost }: GlLoopOptions = {},
): { dispose: () => void } | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  if (!gl) return null;

  let raf = 0;
  let onScreen = true;
  let lost = false;
  let ready = false;
  let disposed = false;
  let failed = false;
  const start = performance.now();
  // Time stands still while paused, so the scene resumes where it left off.
  let pausedAt = 0;
  let pausedFor = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  const running = () => onScreen && !document.hidden && !lost && !disposed && !failed;

  const tick = (now: number) => {
    raf = 0;
    if (!running()) return;
    // Shaders still linking in the background: try again next frame rather
    // than make the page wait (core.ts, "Programs link in parallel").
    try {
      if (!programsReady(gl)) {
        raf = requestAnimationFrame(tick);
        return;
      }
    } catch (err) {
      // A driver that rejects a shader leaves the poster up, not a broken box.
      console.warn(err);
      failed = true;
      onLost?.();
      return;
    }
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    scene.frame(gl, (now - start - pausedFor) / 1000, canvas.width, canvas.height);
    if (!ready) {
      ready = true;
      onReady?.();
    }
    raf = requestAnimationFrame(tick);
  };

  const update = () => {
    if (running()) {
      if (pausedAt) {
        pausedFor += performance.now() - pausedAt;
        pausedAt = 0;
      }
      if (!raf) raf = requestAnimationFrame(tick);
    } else {
      if (!pausedAt) pausedAt = performance.now();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const io = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    update();
  });
  io.observe(canvas);
  document.addEventListener('visibilitychange', update);

  const themeObserver = new MutationObserver(() => {
    if (!lost) scene.theme?.(gl, readTheme());
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  const handleLost = (e: Event) => {
    // preventDefault is what makes the browser offer a restore at all.
    e.preventDefault();
    lost = true;
    ready = false;
    update();
    onLost?.();
  };
  const handleRestored = () => {
    lost = false;
    scene.init(gl, readTheme());
    update();
  };
  canvas.addEventListener('webglcontextlost', handleLost);
  canvas.addEventListener('webglcontextrestored', handleRestored);

  try {
    scene.init(gl, readTheme());
  } catch (err) {
    // Setup that throws leaves the poster up, not a broken box. (A shader
    // that fails to link surfaces later, in tick, via programsReady.)
    console.warn(err);
    io.disconnect();
    themeObserver.disconnect();
    document.removeEventListener('visibilitychange', update);
    canvas.removeEventListener('webglcontextlost', handleLost);
    canvas.removeEventListener('webglcontextrestored', handleRestored);
    return null;
  }
  update();

  return {
    dispose() {
      disposed = true;
      update();
      io.disconnect();
      themeObserver.disconnect();
      document.removeEventListener('visibilitychange', update);
      canvas.removeEventListener('webglcontextlost', handleLost);
      canvas.removeEventListener('webglcontextrestored', handleRestored);
      if (!lost) scene.dispose(gl);
    },
  };
}
