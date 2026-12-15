'use client';

import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

/**
 * Put inside every <Canvas> - docs/REDESIGN-TELEMETRY.md, R5.
 *
 * Browsers take a WebGL context away when the GPU resets or memory runs short
 * (common on phones with several tabs open). three.js already handles the
 * mechanics: it cancels the default (so the context CAN come back) and
 * re-uploads its buffers and textures on restore. What it does not do:
 *
 *   - tell the visitor - the canvas just freezes or goes black, which reads
 *     as "the site broke". So a plain notice goes over it while it is lost.
 *   - draw again on restore. Canvases here render on demand when idle, so
 *     nothing would ask for the next frame. `invalidate()` does.
 *
 * The notice is plain DOM added to r3f's own wrapper div, so a canvas gets all
 * of this from one line, with no state in the page that hosts it.
 */
export function ContextLossGuard() {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const canvas = gl.domElement;
    const host = canvas.parentElement;
    let notice: HTMLDivElement | null = null;

    const onLost = () => {
      if (!host || notice) return;
      notice = document.createElement('div');
      notice.setAttribute('role', 'status');
      notice.style.cssText =
        'position:absolute;inset:0;display:grid;place-items:center;padding:1.5rem;text-align:center;' +
        // Above drei <Html> labels (zIndexRange tops out at 40 on these pages).
        'background:rgba(11,14,17,0.82);color:#9aa1ac;font:12px/1.5 var(--font-mono, monospace);z-index:45';
      notice.textContent =
        'Your browser paused this 3D view to free up graphics memory. It should come back on its own in a moment.';
      host.appendChild(notice);
    };
    const onRestored = () => {
      notice?.remove();
      notice = null;
      invalidate();
    };

    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      notice?.remove();
    };
  }, [gl, invalidate]);

  return null;
}
