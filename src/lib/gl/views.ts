import { programsReady, readTheme } from './core';
import type { GlScene } from './loop';

/**
 * Several small scenes from ONE WebGL2 context - docs/REDESIGN-TELEMETRY.md
 * (R3, the Lab cards).
 *
 * Four cards each wanting a canvas would be four contexts; phones cap live
 * contexts (often 8-16 per page, fewer per process) and each holds its own
 * copies of every buffer and program. Instead one hidden canvas renders each
 * visible scene in turn, and after each render the result is copied into
 * that card's own 2D canvas with `drawImage`. A 2D canvas is not a WebGL
 * context, so the four of them cost nothing against the limit.
 *
 * Copying, rather than one fixed overlay canvas scissored to each card's
 * rect, keeps every card canvas in normal flow: it fades, moves and stacks
 * with its chapter (the push, the mascot passing in front) with no
 * per-frame layout reads.
 */

type View = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  scene: GlScene;
  visible: boolean;
  ready: boolean;
  onReady?: () => void;
};

export type ViewRenderer = {
  /** Start drawing `scene` into `canvas`. Returns a function that stops it. */
  add(canvas: HTMLCanvasElement, scene: GlScene, onReady?: () => void): () => void;
  dispose(): void;
};

export function createViewRenderer({
  maxDpr = 1.5,
  onLost,
}: { maxDpr?: number; onLost?: () => void } = {}): ViewRenderer | null {
  const glCanvas = document.createElement('canvas');
  glCanvas.width = 2;
  glCanvas.height = 2;
  const gl = glCanvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  if (!gl) return null;

  const views: View[] = [];
  let raf = 0;
  let lost = false;
  let disposed = false;
  let failed = false;
  const start = performance.now();
  let pausedAt = 0;
  let pausedFor = 0;

  const anyVisible = () => views.some((v) => v.visible);
  const running = () => anyVisible() && !document.hidden && !lost && !disposed && !failed;

  const tick = (now: number) => {
    raf = 0;
    if (!running()) return;
    // Wait for every card's shaders, linked side by side (core.ts).
    try {
      if (!programsReady(gl)) {
        raf = requestAnimationFrame(tick);
        return;
      }
    } catch (err) {
      console.warn(err);
      failed = true;
      onLost?.();
      return;
    }
    const t = (now - start - pausedFor) / 1000;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    gl.enable(gl.SCISSOR_TEST);
    for (const view of views) {
      if (!view.visible) continue;
      const w = Math.max(1, Math.round(view.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(view.canvas.clientHeight * dpr));
      if (view.canvas.width !== w || view.canvas.height !== h) {
        view.canvas.width = w;
        view.canvas.height = h;
      }
      // Grow-only, so cards of different sizes do not thrash the buffer.
      if (glCanvas.width < w || glCanvas.height < h) {
        glCanvas.width = Math.max(glCanvas.width, w);
        glCanvas.height = Math.max(glCanvas.height, h);
      }
      gl.viewport(0, 0, w, h);
      gl.scissor(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      view.scene.frame(gl, t, w, h);
      // GL's origin is bottom-left, so the rendered block sits at the BOTTOM
      // of the shared canvas.
      view.ctx.clearRect(0, 0, w, h);
      view.ctx.drawImage(glCanvas, 0, glCanvas.height - h, w, h, 0, 0, w, h);
      if (!view.ready) {
        view.ready = true;
        view.onReady?.();
      }
    }
    gl.disable(gl.SCISSOR_TEST);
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

  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const view = views.find((v) => v.canvas === entry.target);
      if (view) view.visible = entry.isIntersecting;
    }
    update();
  });
  document.addEventListener('visibilitychange', update);

  const themeObserver = new MutationObserver(() => {
    if (lost) return;
    const theme = readTheme();
    for (const v of views) v.scene.theme?.(gl, theme);
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  const handleLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    for (const v of views) v.ready = false;
    update();
    onLost?.();
  };
  const handleRestored = () => {
    lost = false;
    const theme = readTheme();
    for (const v of views) v.scene.init(gl, theme);
    update();
  };
  glCanvas.addEventListener('webglcontextlost', handleLost);
  glCanvas.addEventListener('webglcontextrestored', handleRestored);

  return {
    add(canvas, scene, onReady) {
      const ctx = canvas.getContext('2d');
      if (!ctx) return () => {};
      try {
        scene.init(gl, readTheme());
      } catch (err) {
        console.warn(err);
        return () => {};
      }
      const view: View = { canvas, ctx, scene, visible: false, ready: false, onReady };
      views.push(view);
      io.observe(canvas);
      return () => {
        io.unobserve(canvas);
        views.splice(views.indexOf(view), 1);
        if (!lost) scene.dispose(gl);
        update();
      };
    },
    dispose() {
      disposed = true;
      update();
      io.disconnect();
      themeObserver.disconnect();
      document.removeEventListener('visibilitychange', update);
      glCanvas.removeEventListener('webglcontextlost', handleLost);
      glCanvas.removeEventListener('webglcontextrestored', handleRestored);
      if (!lost) for (const v of views) v.scene.dispose(gl);
      views.length = 0;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
