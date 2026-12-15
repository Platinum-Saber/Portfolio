'use client';

import { useEffect, useRef, useState } from 'react';
import type { VrmView } from '@/lib/chibi/vrmScene';
import { useReducedMotion } from '@/lib/chibi/useScrollProgress';

const URL = '/models/raphael-2.vrm';
const SIZE = '3.4 MB';

type State = { kind: 'idle' } | { kind: 'loading'; f: number } | { kind: 'live' } | { kind: 'error' };

/**
 * Click-to-load 3D viewer for Raphael's VRM model. Nothing is fetched until
 * the visitor presses the button: three.js plus the model is a few MB, and
 * spending a visitor's data on a guess is what the rest of the site avoids
 * too (docs/REDESIGN-TELEMETRY.md, R3 "hover pre-warm skipped").
 */
export function ModelViewer({ poster }: { poster: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<VrmView | null>(null);
  const still = useReducedMotion();
  const [state, setState] = useState<State>({ kind: 'idle' });

  useEffect(() => () => view.current?.dispose(), []);

  const load = async () => {
    if (!canvas.current || state.kind === 'loading') return;
    setState({ kind: 'loading', f: 0 });
    try {
      const { mountVrm } = await import('@/lib/chibi/vrmScene');
      view.current = await mountVrm(canvas.current, {
        url: URL,
        still,
        onProgress: (f) => setState({ kind: 'loading', f }),
      });
      setState({ kind: 'live' });
    } catch (e) {
      console.error(e);
      setState({ kind: 'error' });
    }
  };

  const live = state.kind === 'live';
  return (
    <div className="vrm-view hud-frame" data-live={live ? '' : undefined}>
      <canvas
        ref={canvas}
        className="vrm-canvas"
        aria-label={live ? 'Raphael in 3D. Drag to turn her around, scroll or pinch to zoom.' : undefined}
        role={live ? 'img' : undefined}
      />
      {!live && (
        <div className="vrm-cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={poster} alt="" className="vrm-poster" />
          <button type="button" className="vrm-load" onClick={load} disabled={state.kind === 'loading'}>
            {state.kind === 'loading'
              ? `Loading… ${Math.round(state.f * 100)}%`
              : state.kind === 'error'
                ? 'Could not load her. Try again'
                : `Load her in 3D · ${SIZE}`}
          </button>
        </div>
      )}
      {live && <p className="vrm-hint">Drag to turn · scroll to zoom</p>}
    </div>
  );
}
