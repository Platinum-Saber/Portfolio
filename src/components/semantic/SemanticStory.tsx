'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DiagramBlock, Lane } from '@/lib/semantic/types';
import { beatFor, isSplatStep, type BeatId } from '@/lib/semantic/beats';
import { useReducedMotion } from '@/lib/chibi/useScrollProgress';
import { useWebGLSupport } from '@/components/explore/useWebGLSupport';
import { ArchitectureDiagram, cameraFor, type Rect } from './ArchitectureDiagram';
import { LaneStrip } from './LaneStrip';

const SplatStage = dynamic(() => import('./SplatStage').then((m) => m.SplatStage), { ssr: false });

const DESKTOP = 1024;

type Props = {
  blocks: DiagramBlock[]; // pipeline order
  edges: [string, string][];
  lanes: Record<Lane, string>;
  overview: ReactNode;
  children: ReactNode; // the block articles, rendered on the server
};

type Size = { w: number; h: number; desktop: boolean };

/**
 * The architecture scroll story. One sticky stage (the diagram, and the point
 * cloud during the query lane) beside the block articles, which flow in the
 * page as real HTML. The article crossing the middle of the screen is the
 * active step: the camera zooms to its block, which lights up with its
 * incoming edges while the rest dims. The active step is a pure function of
 * the scroll position, so scrolling back up reverses everything.
 *
 * Per scroll frame this only reads rects and compares indices; React renders
 * when the step (or the relevancy step's half) changes. Same approach as the
 * /chibi-agent story: a rAF-throttled listener, no scroll library.
 *
 * Reduced motion: the camera never moves (the whole diagram stays in view and
 * the highlight switches in place), and the 3D view does not orbit by itself.
 */
export function SemanticStory({ blocks, edges, lanes, overview, children }: Props) {
  const reduced = useReducedMotion();
  const gl = useWebGLSupport();
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const steps = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ w: 0, h: 0, desktop: true });
  const [active, setActive] = useState(-1);
  const [late, setLate] = useState(false);
  const [past, setPast] = useState(false);
  const [wantSplat, setWantSplat] = useState(false);
  const [override, setOverride] = useState<{ step: string; beat: BeatId } | null>(null);

  const activeId = active >= 0 ? (blocks[active]?.id ?? null) : null;
  const splatOn = isSplatStep(activeId);

  // Stage size → the camera's free area.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setSize({ w: el.clientWidth, h: el.clientHeight, desktop: window.innerWidth >= DESKTOP });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Which article is crossing the reading line.
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const list = steps.current?.querySelectorAll<HTMLElement>('[data-step]');
      const st = stage.current;
      if (!list || !st) return;
      const desktop = window.innerWidth >= DESKTOP;
      const band = st.getBoundingClientRect();
      const line = desktop ? window.innerHeight * 0.5 : band.bottom + (window.innerHeight - band.bottom) * 0.4;
      let idx = -1;
      let frac = 0;
      list.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        if (r.top <= line) {
          idx = i;
          frac = (line - r.top) / Math.max(1, r.height);
        }
      });
      setActive(idx);
      setLate(frac >= 0.5);
      setPast((section.current?.getBoundingClientRect().bottom ?? 1) < line);
      // Load the point cloud as the query lane approaches (desktop; phones tap).
      const approach = Array.from(list).findIndex((el) => el.dataset.block === 'owlfeat');
      if (desktop && approach >= 0 && idx >= approach) setWantSplat(true);
      list.forEach((el, i) => {
        if (i === idx) el.setAttribute('data-active', '');
        else el.removeAttribute('data-active');
      });
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // Articles change height as fonts and figures settle, which moves them
    // past the reading line without a scroll event.
    const ro = new ResizeObserver(schedule);
    if (steps.current) ro.observe(steps.current);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  // The URL follows the step (no history entries), so a link shares the place.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // Past the story (testing, papers) the address drops the step again.
    const url = activeId && !past ? `#block-${activeId}` : window.location.pathname + window.location.search;
    window.history.replaceState(null, '', url);
  }, [activeId, past]);

  // Deep links (#block-rerank): the article is a real anchor, so the browser
  // jumps there by itself; this repeats the jump after hydration, which can
  // reset the scroll.
  // The layout above the target keeps settling for a moment (fonts, figures),
  // so the jump repeats on each change until the reader scrolls themselves.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id.startsWith('block-')) return;
    const jump = () => document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' });
    const t = window.setTimeout(jump, 60);
    const ro = new ResizeObserver(jump);
    if (steps.current) ro.observe(steps.current);
    const stop = () => {
      ro.disconnect();
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('keydown', stop);
    };
    const done = window.setTimeout(stop, 2500);
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', stop, { passive: true });
    window.addEventListener('keydown', stop);
    return () => {
      clearTimeout(t);
      clearTimeout(done);
      stop();
    };
  }, []);

  // Dim inactive panels only once the story runs (without JS every panel stays lit).
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.ovaReady = '';
    return () => {
      delete root.dataset.ovaReady;
    };
  }, []);

  const go = useCallback(
    (i: number) => {
      const list = steps.current?.querySelectorAll<HTMLElement>('[data-step]');
      if (!list) return;
      if (i < 0) {
        section.current?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
        return;
      }
      list[Math.min(i, list.length - 1)]?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
    },
    [reduced],
  );

  const pick = useCallback((id: string) => go(blocks.findIndex((b) => b.id === id)), [blocks, go]);

  // j / ] next, k / [ previous, while the story is on screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const r = section.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) return;
      if (e.key === 'j' || e.key === ']') {
        e.preventDefault();
        go(active + 1);
      } else if (e.key === 'k' || e.key === '[') {
        e.preventDefault();
        go(active - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, go]);

  // Panel widths mirror the CSS: `.ova-step` is min(760px, 46vw) beside the
  // diagram, `.ova-step[data-splat]` min(480px, 38vw) beside the 3D view.
  const free = useMemo((): { overview: Rect; focus: Rect; splat: Rect } => {
    const { w, h, desktop } = size;
    if (!desktop) {
      const r = { x: 8, y: 34, w: w - 16, h: h - 42 };
      return { overview: r, focus: r, splat: { x: 0, y: 0, w, h } };
    }
    const gutter = Math.min(56, Math.max(16, w * 0.04)) + 32;
    const wide = Math.min(760, w * 0.46) + gutter;
    const narrow = Math.min(480, w * 0.38) + gutter;
    return {
      overview: { x: 24, y: 40, w: w - 48, h: h - 40 - Math.min(360, h * 0.44) },
      focus: { x: 16, y: 16, w: w - wide - 16, h: h - 16 - 72 },
      splat: { x: 24, y: 64, w: w - narrow - 24, h: h - 64 - 72 },
    };
  }, [size]);

  // Reduced motion: the whole diagram stays put; only the highlight moves.
  const camera = reduced
    ? cameraFor(size.desktop ? free.focus : free.overview, null)
    : cameraFor(activeId ? free.focus : free.overview, activeId ? (blocks[active] ?? null) : null, size.desktop);

  const autoBeat = activeId ? beatFor(activeId, late) : null;
  const beat = override && override.step === activeId ? override.beat : autoBeat;
  const showGl = gl === 'ok';
  const splatRect = free.splat;

  return (
    <section ref={section} className="ova-story" aria-label="The architecture, block by block">
      <div ref={stage} className="ova-stage" data-splat={splatOn ? '' : undefined}>
        <ArchitectureDiagram
          blocks={blocks}
          edges={edges}
          lanes={lanes}
          active={activeId}
          camera={camera}
          onPick={pick}
          hidden={splatOn}
        />

        <div
          className="ova-splat-layer hud"
          data-on={splatOn ? '' : undefined}
          aria-hidden={!splatOn || undefined}
          inert={!splatOn || undefined}
          style={{ left: splatRect.x, top: splatRect.y, width: splatRect.w, height: splatRect.h }}
        >
          <LaneStrip blocks={blocks} active={activeId} onPick={pick} />
          {(wantSplat || !size.desktop) && (
            <SplatStage
              visible={splatOn}
              beat={beat}
              onBeat={(b) => activeId && setOverride({ step: activeId, beat: b })}
              reduced={reduced}
              tapToLoad={!size.desktop || !showGl}
              noGl={!showGl}
            />
          )}
        </div>

        <div className="ova-stage-bar">
          <button type="button" className="ova-nav-btn" onClick={() => go(active - 1)} disabled={active < 0} aria-label="Previous step">
            <span aria-hidden>↑</span>
          </button>
          <p className="ova-stage-step" aria-live="polite">
            {activeId ? (
              <>
                <span className="ova-mono">
                  {String(active + 1).padStart(2, '0')} / {blocks.length}
                </span>{' '}
                {blocks[active].title}
              </>
            ) : (
              <span className="ova-mono">Overview · {blocks.length} blocks</span>
            )}
          </p>
          <button
            type="button"
            className="ova-nav-btn"
            onClick={() => go(active + 1)}
            disabled={active >= blocks.length - 1}
            aria-label="Next step"
          >
            <span aria-hidden>↓</span>
          </button>
        </div>
      </div>

      <div ref={steps} className="ova-steps">
        <div className="ova-step-intro">{overview}</div>
        {children}
        <div className="ova-steps-end" aria-hidden />
      </div>
    </section>
  );
}
