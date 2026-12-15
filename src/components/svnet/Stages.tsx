'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useReducedMotion } from '@/lib/chibi/useScrollProgress';
import { loadPoints, type PointData } from '@/lib/semantic/points';
import type { Flights, PilotId, Training, Vec3 } from '@/lib/svnet/types';
import { useWebGLSupport } from '@/components/explore/useWebGLSupport';
import { claim, playQuietly, release, useInView, useNear, type Player } from './media';

const CoverageCanvas = dynamic(() => import('./RoomCanvas').then((m) => m.CoverageCanvas), { ssr: false });
const ReplayCanvas = dynamic(() => import('./RoomCanvas').then((m) => m.ReplayCanvas), { ssr: false });

const DATA = '/data/svnet/';
const VIDEO = '/video/svnet/';
const COVER = '/images/svnet/frames_compare.jpg';

const cache = new Map<string, Promise<unknown>>();
function json<T>(name: string): Promise<T> {
  let p = cache.get(name);
  if (!p) {
    p = fetch(DATA + name).then((r) => {
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return r.json();
    });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p as Promise<T>;
}

const PHONE = '(max-width: 767px)';
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
function usePhone(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches, () => false);
}

/** Whether the element is on screen at all (the canvas renders only then). */
function useOnScreen(ref: React.RefObject<Element | null>): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return on;
}

/**
 * Loads what a 3D view needs once the reader is near it (and, on a phone, has
 * asked for it), behind a cover card: the room's points (shared with the
 * semantic page, fetched once) and the view's own JSON.
 */
function useStageData<T>(box: React.RefObject<Element | null>, extra: () => Promise<T>) {
  const support = useWebGLSupport();
  const phone = usePhone();
  const near = useNear(box);
  const [asked, setAsked] = useState(false);
  const armed = support === 'ok' && near && (!phone || asked);
  const [state, setState] = useState<{ points: PointData; extra: T } | 'error' | null>(null);
  useEffect(() => {
    if (!armed || state) return;
    let live = true;
    Promise.all([loadPoints(), extra()])
      .then(([points, x]) => live && setState({ points, extra: x }))
      .catch(() => live && setState('error'));
    return () => {
      live = false;
    };
  }, [armed, state, extra]);
  return { support, phone, asked, ask: () => setAsked(true), state };
}

function Cover({ text, onLoad, note }: { text: string; onLoad?: () => void; note?: string }) {
  return (
    <div className="sv-cover">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={COVER} alt="One onboard frame every 2 s for the expert and the three students, one row each" width={2240} height={720} loading="lazy" />
      <div className="sv-cover-bar">
        {onLoad ? (
          <button type="button" className="ova-btn" onClick={onLoad}>
            {text}
          </button>
        ) : (
          <p className="ova-small">{text}</p>
        )}
        {note && <p className="ova-small ova-muted">{note}</p>}
      </div>
    </div>
  );
}

/* -- coverage --------------------------------------------------------------- */

type CoverageExtra = { path: Vec3[]; narrow: { p: Vec3[] }[]; wide: { p: Vec3[] }[] };
const loadCoverage = () =>
  Promise.all([json<Flights>('flights.json'), json<Training>('training.json')]).then(([f, t]) => ({
    path: f.desired.three,
    narrow: t.cohorts.p4_smoke.sample_rollouts,
    wide: t.cohorts.p4_wide.sample_rollouts,
  }));

/**
 * The diagnosis in 3D: the training rollouts as thin lines around the
 * expert's path, narrow data or wide starts, over the room.
 */
export function CoverageStage({ labels }: { labels: { narrow: string; wide: string; nNarrow: number; nWide: number } }) {
  const box = useRef<HTMLDivElement>(null);
  const on = useOnScreen(box);
  const { support, phone, asked, ask, state } = useStageData<CoverageExtra>(box, loadCoverage);
  const [show, setShow] = useState<'narrow' | 'wide'>('narrow');
  const ready = state && state !== 'error' ? state : null;
  return (
    <div className="sv-stage hud" ref={box} data-k={show}>
      {ready ? (
        <CoverageCanvas data={ready.points} path={ready.extra.path} narrow={ready.extra.narrow} wide={ready.extra.wide} show={show} active={on} />
      ) : support === 'unsupported' ? (
        <Cover text="The 3D view needs WebGL, which this browser doesn't offer." />
      ) : state === 'error' ? (
        <Cover text="The 3D view couldn't load." />
      ) : phone && !asked ? (
        <Cover text="Load the 3D view" onLoad={ask} note="About 2.3 MB: the room's points and the rollouts." />
      ) : (
        <div className="sv-loading">Loading the room…</div>
      )}
      <div className="sv-seg sv-stage-seg" role="group" aria-label="Training data shown">
        <button type="button" aria-pressed={show === 'narrow'} onClick={() => setShow('narrow')} data-k="narrow">
          {labels.narrow}
        </button>
        <button type="button" aria-pressed={show === 'wide'} onClick={() => setShow('wide')} data-k="wide">
          {labels.wide}
        </button>
      </div>
      <p className="sv-stage-note">
        {show === 'narrow' ? labels.nNarrow : labels.nWide} training rollouts (thin lines) around the expert&rsquo;s path (white). Drag to
        turn the room.
      </p>
    </div>
  );
}

/* -- the replay ------------------------------------------------------------- */

const ORDER: PilotId[] = ['expert', 'p4_smoke', 'p4_wide', 'p4_beta_wide'];
const loadFlights = () => json<Flights>('flights.json');

/**
 * Three students, one course: the expert and the three students over the
 * room on one clock (play / pause, scrubber, 0.5x / 1x; space and the arrow
 * keys), with the onboard video of the pilot picked beside it, synced.
 */
export function Replay({ labels, duration }: { labels: Record<PilotId, string>; duration: number }) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const stageBox = useRef<HTMLDivElement>(null);
  const on = useOnScreen(stageBox);
  const { support, phone, asked, ask, state } = useStageData<Flights>(stageBox, loadFlights);
  const ready = state && state !== 'error' ? state : null;

  const clock = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [pick, setPick] = useState<PilotId>('p4_smoke');
  const video = useRef<HTMLVideoElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  const src = ready ? VIDEO + ready.extra.pilots[pick].video.replace(/^video\//, '') : undefined;
  const poster = src?.replace(/\.mp4$/, '.jpg');

  const paint = useCallback(() => {
    const t = clock.current;
    if (range.current) range.current.value = String(t);
    if (label.current) label.current.textContent = `${t.toFixed(2)} s`;
  }, []);

  const player = useMemo<Player>(() => ({ pause: () => setPlaying(false) }), []);
  const play = useCallback(() => {
    if (clock.current >= duration - 1e-3) clock.current = 0;
    claim(player);
    setPlaying(true);
  }, [duration, player]);
  const pause = useCallback(() => setPlaying(false), []);
  const seek = useCallback(
    (t: number) => {
      clock.current = Math.min(duration, Math.max(0, t));
      const v = video.current;
      if (v && v.readyState >= 1) v.currentTime = clock.current;
      paint();
    },
    [duration, paint],
  );

  // The clock: while playing it follows the picked video (real time x speed until that can play).
  useEffect(() => {
    const v = video.current;
    if (!playing) {
      v?.pause();
      return;
    }
    let raf = 0;
    let prev = performance.now();
    if (v) {
      v.playbackRate = speed;
      if (v.readyState >= 1) v.currentTime = clock.current;
      playQuietly(v);
    }
    const tick = (now: number) => {
      const step = Math.min(0.1, (now - prev) / 1000) * speed;
      prev = now;
      // The playing video is the clock (the replay follows its frames); without one, real time.
      if (v && v.readyState >= 2 && !v.paused && !v.seeking) clock.current = Math.min(duration, v.currentTime);
      else clock.current = Math.min(duration, clock.current + step);
      paint();
      if (clock.current >= duration - 0.02 || (v?.ended ?? false)) {
        clock.current = duration;
        paint();
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, duration, paint, src]);

  useEffect(() => () => release(player), [player]);

  // Start once as the reader arrives (not under reduced motion); stop when they leave.
  const enter = useCallback(() => {
    if (reduced || started.current || !ready) return;
    started.current = true;
    play();
  }, [reduced, ready, play]);
  useInView(stageBox, enter, pause, 0.5);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      if (playing) pause();
      else play();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      seek(clock.current + (e.key === 'ArrowLeft' ? -0.5 : 0.5));
    }
  };


  if (support === 'unsupported' || state === 'error') {
    return (
      <div className="sv-replay" ref={box}>
        <Cover text={state === 'error' ? 'The replay couldn’t load. Here is one frame every 2 s from each flight.' : 'The replay needs WebGL. Here is one frame every 2 s from each flight.'} />
      </div>
    );
  }

  return (
    <div className="sv-replay" ref={box} tabIndex={0} onKeyDown={onKey} aria-label="Replay. Space plays or pauses; the arrow keys step half a second.">
      <div className="sv-replay-grid">
        <div className="sv-stage hud" ref={stageBox}>
          {ready ? (
            <ReplayCanvas data={ready.points} flights={ready.extra} clock={clock} active={on} />
          ) : phone && !asked ? (
            <Cover text="Load the 3D replay" onLoad={ask} note="About 2 MB: the room's points and the four flights." />
          ) : (
            <div className="sv-loading">Loading the room…</div>
          )}
          {ready && (
            <ul className="sv-replay-key" aria-label="Pilots">
              {ORDER.map((id) => (
                <li key={id} style={{ ['--k' as string]: `var(--sv-${id})` }}>
                  <span className="ova-key-dot" aria-hidden /> {labels[id]}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="sv-replay-side" hidden={!ready && phone}>
          <div className="sv-frame">
            <video ref={video} key={src} src={src} poster={poster} muted playsInline preload="metadata" aria-label={`Onboard camera: ${labels[pick]}`} onLoadedMetadata={(e) => (e.currentTarget.currentTime = clock.current)} />
          </div>
          <div className="sv-seg sv-pick" role="radiogroup" aria-label="Onboard video">
            {ORDER.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={pick === id}
                style={{ ['--k' as string]: `var(--sv-${id})` }}
                onClick={() => setPick(id)}
              >
                <span className="ova-key-dot" aria-hidden /> {labels[id]}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="sv-clock" hidden={!ready && phone}>
        <button type="button" className="sv-chip" onClick={playing ? pause : play} aria-label={playing ? 'Pause' : 'Play'} disabled={!ready}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          ref={range}
          type="range"
          min={0}
          max={duration}
          step={0.05}
          defaultValue={0}
          aria-label="Time"
          disabled={!ready}
          onInput={(e) => seek(Number(e.currentTarget.value))}
        />
        <span ref={label} className="sv-clock-t">
          0.00 s
        </span>
        <div className="sv-seg" role="group" aria-label="Speed">
          {[0.5, 1].map((s) => (
            <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)}>
              {s}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
