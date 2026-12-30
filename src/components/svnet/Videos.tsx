'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from '@/lib/chibi/useScrollProgress';
import { claim, playQuietly, release, useFrameClock, useInView, useNear, type Player } from './media';

export type Clip = { src: string; poster: string; label: string; alt: string };

/** The hero's backdrop: muted, looping, darkened by CSS; only the poster under reduced motion. */
export function HeroVideo({ clip }: { clip: Clip }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLVideoElement>(null);
  const player = useMemo<Player>(() => ({ pause: () => ref.current?.pause() }), []);
  const enter = useCallback(() => {
    if (reduced) return;
    claim(player);
    playQuietly(ref.current);
  }, [reduced, player]);
  const leave = useCallback(() => {
    ref.current?.pause();
    release(player);
  }, [player]);
  useInView(ref, enter, leave, 0.2);
  return (
    <video
      ref={ref}
      className="sv-hero-video"
      src={reduced ? undefined : clip.src}
      poster={clip.poster}
      muted
      loop
      playsInline
      preload={reduced ? 'none' : 'metadata'}
      aria-hidden
      tabIndex={-1}
    />
  );
}

/**
 * Two videos on one clock (the expert's camera and its depth): the first
 * drives, the second follows it frame by frame and is corrected when it
 * drifts. One control for both. With `offset` the second runs that much later
 * in its own time.
 */
export function SyncedPair({
  a,
  b,
  caption,
  gone,
  offset = 0,
  zero,
}: {
  a: Clip;
  b: Clip;
  caption?: string;
  gone?: React.ReactNode;
  /** How much later in its own time the second clip runs (to line the two up at an event). */
  offset?: number;
  /** The event's time in the first clip; shows a counter from it. */
  zero?: number;
}) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const va = useRef<HTMLVideoElement>(null);
  const vb = useRef<HTMLVideoElement>(null);
  const near = useNear(box);
  const [playing, setPlaying] = useState(false);
  const player = useMemo<Player>(
    () => ({
      pause: () => {
        va.current?.pause();
        vb.current?.pause();
      },
    }),
    [],
  );
  const play = useCallback(() => {
    claim(player);
    if (vb.current && va.current) vb.current.currentTime = va.current.currentTime + offset;
    playQuietly(va.current);
    playQuietly(vb.current);
  }, [player, offset]);
  const enter = useCallback(() => {
    if (!reduced) play();
  }, [reduced, play]);
  const leave = useCallback(() => {
    player.pause();
    release(player);
  }, [player]);
  useInView(box, enter, leave);

  // With `gone`: a note over the first video while its frame is empty (the drone has left the scanned room, so the splat renders flat grey).
  const note = useRef<HTMLParagraphElement>(null);
  const probe = useRef<CanvasRenderingContext2D | null>(null);
  const out = useRef(false); // latched: once it has left it stays out (passing fragments of the splat don't clear it) until the loop restarts
  const count = useRef<HTMLSpanElement>(null);
  const follow = useCallback(
    (t: number) => {
      const f = vb.current;
      if (f && Math.abs(f.currentTime - t - offset) > 0.08) {
        f.currentTime = t + offset;
        if (f.paused && va.current && !va.current.paused) playQuietly(f);
      }
      if (count.current && zero !== undefined) {
        const d = t - zero;
        count.current.textContent = `${Math.abs(d).toFixed(1)} s ${d < 0 ? 'before' : 'after'} the end`;
      }
      const v = va.current;
      const el = note.current;
      if (!gone || !v || !el || v.readyState < 2) return;
      if (!probe.current) {
        const c = document.createElement('canvas');
        c.width = 16;
        c.height = 9;
        probe.current = c.getContext('2d', { willReadFrequently: true });
      }
      const ctx = probe.current;
      if (!ctx) return;
      ctx.drawImage(v, 0, 0, 16, 9);
      const px = ctx.getImageData(0, 0, 16, 9).data;
      let sum = 0;
      let sq = 0;
      for (let i = 0; i < px.length; i += 4) {
        const l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
        sum += l;
        sq += l * l;
      }
      const n = px.length / 4;
      const mean = sum / n;
      const sd = Math.sqrt(Math.max(0, sq / n - mean ** 2));
      if (t < 0.5) out.current = false;
      else if (sd < 6 && mean < 80) out.current = true; // the splat's empty grey
      el.toggleAttribute('data-on', out.current);
    },
    [gone, offset, zero],
  );
  useFrameClock(va, follow, near && a.src);

  return (
    <figure className="sv-media" ref={box}>
      <div className="sv-pair">
        {[a, b].map((c, i) => (
          <div key={c.src} className="sv-frame">
            <video
              ref={i === 0 ? va : vb}
              src={near ? c.src : undefined}
              poster={c.poster}
              muted
              loop
              playsInline
              preload="metadata"
              aria-label={c.alt}
              onPlay={i === 0 ? () => setPlaying(true) : undefined}
              onPause={i === 0 ? () => setPlaying(false) : undefined}
              onLoadedMetadata={i === 1 && offset ? (e) => (e.currentTarget.currentTime = (va.current?.currentTime ?? 0) + offset) : undefined}
            />
            <span className="sv-frame-tag">{c.label}</span>
            {i === 0 && gone && (
              <p ref={note} className="sv-gone" aria-hidden>
                {gone}
              </p>
            )}
          </div>
        ))}
      </div>
      <figcaption className="sv-caption">
        <button type="button" className="sv-chip" onClick={() => (playing ? leave() : play())} aria-pressed={playing}>
          {playing ? 'Pause both' : 'Play both'}
        </button>
        {zero !== undefined && (
          <span ref={count} className="sv-clock-t sv-count">
            {zero.toFixed(1)} s before the end
          </span>
        )}
        <span>{caption ?? `${a.alt} Left: what its camera sees; right: the same frames as depth. Played on one clock.`}</span>
      </figcaption>
    </figure>
  );
}

export type Readout = {
  err: number[]; // metres per 0.05 s step, time-aligned
  dt: number;
  colour: string; // a CSS colour (a token)
  marks: { at: number; label: string }[];
};

const W = 560;
const H = 140;
const PAD = { l: 34, r: 8, t: 8, b: 20 };
const LO = Math.log10(0.01);
const HI = Math.log10(100);
const yOf = (m: number) => PAD.t + (1 - (Math.log10(Math.max(m, 0.01)) - LO) / (HI - LO)) * (H - PAD.t - PAD.b);

/**
 * A flight's onboard video with its error under it: the distance to where the
 * expert is at the same moment, on a log scale, with a playhead that follows
 * the video frame by frame (frame k is flights.json index k). An optional
 * second source (depth) swaps in place; it never plays as a second video.
 */
export function FlightVideo({
  clips,
  readout,
  caption,
}: {
  clips: Clip[];
  readout: Readout;
  caption?: string;
}) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const head = useRef<SVGGElement>(null);
  const num = useRef<HTMLSpanElement>(null);
  const near = useNear(box);
  const [which, setWhich] = useState(0);
  const clip = clips[which];
  const n = readout.err.length;
  const span = (n - 1) * readout.dt;
  const xOf = useCallback((t: number) => PAD.l + (t / span) * (W - PAD.l - PAD.r), [span]);

  const player = useMemo<Player>(() => ({ pause: () => ref.current?.pause() }), []);
  const enter = useCallback(() => {
    if (reduced) return;
    claim(player);
    playQuietly(ref.current);
  }, [reduced, player]);
  const leave = useCallback(() => {
    ref.current?.pause();
    release(player);
  }, [player]);
  useInView(box, enter, leave);

  const draw = useCallback(
    (t: number) => {
      const i = Math.min(n - 1, Math.max(0, Math.round(t / readout.dt)));
      const e = readout.err[i];
      head.current?.setAttribute('transform', `translate(${xOf(i * readout.dt).toFixed(1)} 0)`);
      const dot = head.current?.querySelector('circle');
      dot?.setAttribute('cy', yOf(e).toFixed(1));
      if (num.current) num.current.textContent = `${e < 10 ? e.toFixed(2) : e.toFixed(1)} m`;
    },
    [n, readout, xOf],
  );
  useFrameClock(ref, draw, near && clip.src);

  const path = useMemo(
    () => readout.err.map((e, i) => `${i ? 'L' : 'M'}${xOf(i * readout.dt).toFixed(1)} ${yOf(e).toFixed(1)}`).join(''),
    [readout, xOf],
  );

  const swap = (i: number) => {
    const v = ref.current;
    const t = v?.currentTime ?? 0;
    const wasPlaying = v ? !v.paused : false;
    setWhich(i);
    requestAnimationFrame(() => {
      const w = ref.current;
      if (!w) return;
      const go = () => {
        w.currentTime = t;
        if (wasPlaying) {
          claim(player);
          playQuietly(w);
        }
      };
      if (w.readyState >= 1) go();
      else w.addEventListener('loadedmetadata', go, { once: true });
    });
  };

  return (
    <figure className="sv-media" ref={box}>
      <div className="sv-frame">
        <video
          ref={ref}
          key={clip.src}
          src={near ? clip.src : undefined}
          poster={clip.poster}
          muted
          loop
          playsInline
          controls
          preload="metadata"
          aria-label={clip.alt}
        />
        {clips.length > 1 && (
          <div className="sv-seg" role="group" aria-label="Video">
            {clips.map((c, i) => (
              <button key={c.src} type="button" aria-pressed={i === which} onClick={() => swap(i)}>
                {c.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="sv-readout" style={{ ['--k' as string]: readout.colour }}>
        <p className="sv-readout-head">
          <span className="ova-sub">Off the expert, time-aligned</span>
          <span ref={num} className="sv-readout-num" aria-live="off">
            {readout.err[0].toFixed(2)} m
          </span>
        </p>
        <svg viewBox={`0 0 ${W} ${H}`} className="sv-readout-svg" role="img" aria-label={`Error over the ${span.toFixed(2)} s flight, log scale from 1 cm to 100 m`}>
          {[0.01, 0.1, 1, 10, 100].map((m) => (
            <g key={m}>
              <line x1={PAD.l} x2={W - PAD.r} y1={yOf(m)} y2={yOf(m)} className="sv-grid" />
              <text x={PAD.l - 5} y={yOf(m) + 3} className="sv-tick" textAnchor="end">
                {m < 1 ? `${m * 100} cm` : `${m} m`}
              </text>
            </g>
          ))}
          <line x1={PAD.l} x2={W - PAD.r} y1={yOf(0.3)} y2={yOf(0.3)} className="sv-guide" />
          <text x={W - PAD.r} y={yOf(0.3) - 4} className="sv-tick" textAnchor="end">
            0.3 m
          </text>
          {readout.marks.map((m) => (
            <g key={m.label}>
              <line x1={xOf(m.at)} x2={xOf(m.at)} y1={PAD.t} y2={H - PAD.b} className="sv-mark" />
              <text x={xOf(m.at) + 3} y={PAD.t + 9} className="sv-tick sv-mark-label">
                {m.label}
              </text>
            </g>
          ))}
          <path d={path} className="sv-trace" />
          {[0, 4, 8, 12].map((s) => (
            <text key={s} x={xOf(s)} y={H - 6} className="sv-tick" textAnchor="middle">
              {s} s
            </text>
          ))}
          <g ref={head}>
            <line x1={0} x2={0} y1={PAD.t} y2={H - PAD.b} className="sv-head" />
            <circle cx={0} cy={yOf(readout.err[0])} r={3.5} className="sv-head-dot" />
          </g>
        </svg>
      </div>
      {caption && <figcaption className="sv-caption">{caption}</figcaption>}
    </figure>
  );
}

/**
 * One onboard video with a picker (the same flight through each student's
 * camera): the picked source swaps in place at the same moment, so only one
 * video ever plays.
 */
export function PickVideo({ clips, caption, label }: { clips: Clip[]; caption?: string; label: string }) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const near = useNear(box);
  const [which, setWhich] = useState(0);
  const clip = clips[which];

  const player = useMemo<Player>(() => ({ pause: () => ref.current?.pause() }), []);
  const enter = useCallback(() => {
    if (reduced) return;
    claim(player);
    playQuietly(ref.current);
  }, [reduced, player]);
  const leave = useCallback(() => {
    ref.current?.pause();
    release(player);
  }, [player]);
  useInView(box, enter, leave);

  const swap = (i: number) => {
    const v = ref.current;
    const t = v?.currentTime ?? 0;
    const wasPlaying = v ? !v.paused : false;
    setWhich(i);
    requestAnimationFrame(() => {
      const w = ref.current;
      if (!w) return;
      const go = () => {
        w.currentTime = t;
        if (wasPlaying) {
          claim(player);
          playQuietly(w);
        }
      };
      if (w.readyState >= 1) go();
      else w.addEventListener('loadedmetadata', go, { once: true });
    });
  };

  return (
    <figure className="sv-media" ref={box}>
      <div className="sv-frame">
        <video
          ref={ref}
          key={clip.src}
          src={near ? clip.src : undefined}
          poster={clip.poster}
          muted
          loop
          playsInline
          controls
          preload="metadata"
          aria-label={clip.alt}
        />
        <span className="sv-frame-tag">{clip.label}</span>
      </div>
      <div className="sv-seg sv-pick" role="radiogroup" aria-label={label}>
        {clips.map((c, i) => (
          <button key={c.src} type="button" role="radio" aria-checked={i === which} onClick={() => swap(i)}>
            {c.label}
          </button>
        ))}
      </div>
      {caption && <figcaption className="sv-caption">{caption}</figcaption>}
    </figure>
  );
}
