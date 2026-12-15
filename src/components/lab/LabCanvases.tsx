'use client';

import { useEffect, useRef } from 'react';
import type { GlScene } from '@/lib/gl/loop';

/**
 * Drives the live pictures on the Lab cards - docs/REDESIGN-TELEMETRY.md (R3).
 *
 * Renders nothing visible. After the page is idle it finds its grid's media
 * slots, loads the scene code, and draws all of them through ONE WebGL2
 * context (`lib/gl/views.ts`). It talks to the server-rendered cards through
 * data attributes rather than React state, because the cards are not its
 * children:
 *
 *   data-live      on a slot whose first frame is drawn (canvas fades in)
 *   data-fallback  on every slot when the scenes will not run (poster shows)
 *
 * The scenes stay off, and the posters show, for: reduced motion (CSS alone),
 * no WebGL2, data saver, under 4 GB of device memory, or a lost context.
 */
type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

async function sceneFor(key: string): Promise<(GlScene & { setHover?(on: boolean): void }) | null> {
  switch (key) {
    case 'drone': {
      const m = await import('./cards/droneScene');
      const geo = await m.loadAirframe();
      return geo ? m.createDroneScene(geo) : null;
    }
    case 'sobel':
      return (await import('./cards/sobelScene')).createSobelScene();
    case 'slam':
      return (await import('./cards/slamScene')).createSlamScene();
    case 'keeper':
      return (await import('./cards/keeperScene')).createKeeperScene();
    default:
      return null;
  }
}

export function LabCanvases() {
  const markerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const grid = markerRef.current?.closest('[data-lab-grid]');
    if (!grid) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const slots = Array.from(grid.querySelectorAll<HTMLElement>('[data-lab-media]'));

    const fallback = (els: HTMLElement[]) => {
      for (const el of els) {
        el.removeAttribute('data-live');
        el.setAttribute('data-fallback', '');
      }
    };

    let cancelled = false;
    const cleanups: (() => void)[] = [];

    const start = async () => {
      const nav = navigator as Navigator & {
        connection?: { saveData?: boolean };
        deviceMemory?: number;
      };
      if (
        nav.connection?.saveData ||
        (nav.deviceMemory !== undefined && nav.deviceMemory < 4)
      ) {
        // No WebGL2 probe here: createViewRenderer returns null without it.
        fallback(slots);
        return;
      }
      const { createViewRenderer } = await import('@/lib/gl/views');
      if (cancelled) return;
      const renderer = createViewRenderer({ onLost: () => fallback(slots) });
      if (!renderer) {
        fallback(slots);
        return;
      }
      cleanups.push(() => renderer.dispose());

      await Promise.all(
        slots.map(async (slot) => {
          const canvas = slot.querySelector('canvas');
          const key = slot.dataset.labMedia ?? '';
          const scene = canvas ? await sceneFor(key) : null;
          if (cancelled) return;
          if (!canvas || !scene) {
            fallback([slot]);
            return;
          }
          cleanups.push(
            renderer.add(canvas, scene, () => {
              slot.removeAttribute('data-fallback');
              slot.setAttribute('data-live', '');
            }),
          );
          if (scene.setHover) {
            const card = slot.closest('[data-lab-card]');
            const on = () => scene.setHover?.(true);
            const off = () => scene.setHover?.(false);
            card?.addEventListener('pointerenter', on);
            card?.addEventListener('pointerleave', off);
            card?.addEventListener('focusin', on);
            card?.addEventListener('focusout', off);
            cleanups.push(() => {
              card?.removeEventListener('pointerenter', on);
              card?.removeEventListener('pointerleave', off);
              card?.removeEventListener('focusin', on);
              card?.removeEventListener('focusout', off);
            });
          }
        }),
      );
    };

    const w = window as IdleWindow;
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (w.requestIdleCallback) idleId = w.requestIdleCallback(() => void start(), { timeout: 3000 });
    else timeoutId = setTimeout(() => void start(), 1500);

    return () => {
      cancelled = true;
      if (idleId !== undefined) w.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      // Views first, then the renderer (pushed first, so run last).
      cleanups.reverse().forEach((fn) => fn());
    };
  }, []);

  return <span ref={markerRef} hidden />;
}
