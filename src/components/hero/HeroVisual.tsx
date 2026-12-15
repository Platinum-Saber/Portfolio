'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * The hero's ambient visual - docs/REDESIGN-TELEMETRY.md (R2).
 *
 * The live scene is a dynamic import that starts only after the page is
 * idle, so the name and buttons paint first and the first JavaScript this
 * component ships is just this file. The canvas fades in once its first frame
 * is drawn; until then the area is empty. A poster shown on every load was
 * measured as the page's LCP element, so the poster is the fallback only.
 *
 * The poster shows instead, and no scene code downloads, when any of these hold:
 *   - no WebGL2
 *   - prefers-reduced-motion: reduce
 *   - the visitor asked to save data
 * If the GPU drops the context (a phone switching apps), the poster comes
 * back until the browser restores it.
 *
 * Decorative: `aria-hidden`, no focusable content, no information that is not
 * also in the text beside it.
 */
type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

export function HeroVisual() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<'pending' | 'live' | 'fallback'>('pending');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Reduced motion shows the poster from CSS alone; nothing to do here.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;
    let removePointer: (() => void) | undefined;

    const start = async () => {
      const nav = navigator as Navigator & {
        connection?: { saveData?: boolean };
        deviceMemory?: number;
      };
      // No separate WebGL2 probe: createGlLoop returns null without it, and a
      // throwaway context cost a second context creation (R6 Lighthouse).
      if (nav.connection?.saveData || (nav.deviceMemory !== undefined && nav.deviceMemory < 4)) {
        setMode('fallback');
        return;
      }
      const [{ createGlLoop }, { createHeroScene }] = await Promise.all([
        import('@/lib/gl/loop'),
        import('./heroScene'),
      ]);
      if (cancelled) return;
      const scene = createHeroScene();
      const loop = createGlLoop(canvas, scene, {
        maxDpr: 1.5,
        onReady: () => setMode('live'),
        onLost: () => setMode('fallback'),
      });
      if (!loop) {
        setMode('fallback');
        return;
      }
      dispose = loop.dispose;

      const onMove = (e: PointerEvent) => {
        scene.setPointer(
          (e.clientX / window.innerWidth) * 2 - 1,
          (e.clientY / window.innerHeight) * 2 - 1,
        );
      };
      window.addEventListener('pointermove', onMove, { passive: true });
      removePointer = () => window.removeEventListener('pointermove', onMove);
    };

    const w = window as IdleWindow;
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (w.requestIdleCallback) {
      idleId = w.requestIdleCallback(() => void start(), { timeout: 2500 });
    } else {
      timeoutId = setTimeout(() => void start(), 1200);
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined) w.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      removePointer?.();
      dispose?.();
    };
  }, []);

  return (
    <div
      className="hero-visual"
      aria-hidden="true"
      data-live={mode === 'live' ? '' : undefined}
      data-fallback={mode === 'fallback' ? '' : undefined}
    >
      {/* The poster is a CSS background chosen by [data-theme] and shown only
          as a fallback (globals.css, `.hero-poster`), so at most one image
          downloads, and on the normal path none. */}
      <div className="hero-poster" />
      <canvas ref={canvasRef} className="hero-canvas" />
    </div>
  );
}
