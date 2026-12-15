'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { hashToPath, nodeAt, pathToHash } from '@/lib/chibi/graph';
import { useReducedMotion } from '@/lib/chibi/useScrollProgress';
import type { CoreInput } from '@/lib/chibi/coreFx';
import { ArchitectureGraph, nodeDomId } from './ArchitectureGraph';
import { CoreCanvas } from './CoreCanvas';
import { NodePanel } from './NodePanel';

const NONE: string[] = [];

/**
 * /lab/raphael: her architecture as a tree you walk into, in a framed dark box
 * in the page column, the same shape as the other Lab pages' canvases. The core
 * sits in the middle with her parts on a ring; clicking one zooms in and opens
 * its details beside the graph.
 *
 * Replaced the full-bleed scroll story (ChibiStory, 2026-12-15) so the page
 * reads like the rest of The Lab: title, intro, the hands-on part, then prose.
 *
 * Deep links (/lab/raphael#voice/cloned) open a node and scroll the box into
 * view. Esc or clicking empty space goes back up one level.
 */
export function RaphaelExplorer() {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const hover = useRef<string | null>(null);
  const openRef = useRef<string[]>(NONE);
  const clock = useRef(0);
  const [path, setPath] = useState<string[]>(NONE);

  // A calm pulse, livelier while a node is hovered or open.
  const drive = useCallback(
    (dt: number): CoreInput => {
      clock.current += dt;
      const base = hover.current || path.length ? 0.55 : 0.16;
      return { thinking: false, speaking: true, level: base + 0.08 * Math.sin(clock.current * 2.1) };
    },
    [path],
  );

  const open = useCallback((next: string[]) => {
    const prev = openRef.current;
    openRef.current = next;
    setPath(next);
    if (next.length < prev.length) {
      // Going back up: focus returns to the node that was open, once it is laid out again.
      setTimeout(() => document.getElementById(nodeDomId(prev))?.focus({ preventScroll: true }), 0);
    }
    const url = next.length ? `#${pathToHash(next)}` : window.location.pathname + window.location.search;
    window.history.replaceState(null, '', url);
  }, []);

  useEffect(() => {
    if (!path.length) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') open(openRef.current.slice(0, -1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [path, open]);

  useEffect(() => {
    const go = () => {
      const next = hashToPath(window.location.hash);
      if (!next.length || !nodeAt(next) || pathToHash(next) === pathToHash(openRef.current)) return;
      box.current?.scrollIntoView({ behavior: 'instant', block: 'center' });
      openRef.current = next;
      setPath(next);
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, []);

  return (
    <div
      ref={box}
      className="chibi-stage chibi-box hud hud-frame relative isolate overflow-hidden"
      data-tone="muted"
      aria-label="Raphael's parts, as a map you can click into"
      role="group"
    >
      <ArchitectureGraph
        path={path}
        onPath={open}
        onHover={(id) => {
          hover.current = id;
        }}
        interactive
        coreSlot={<CoreCanvas drive={drive} still={reduced} radius={0.26} className="absolute inset-0 h-full w-full" />}
      />
      {!path.length && (
        <p className="chibi-hint pointer-events-none absolute inset-x-0 bottom-4 text-center font-mono text-[11px] tracking-[0.18em] uppercase">
          Click a part to look inside
        </p>
      )}
      {path.length > 0 && <NodePanel path={path} onPath={open} />}
    </div>
  );
}
