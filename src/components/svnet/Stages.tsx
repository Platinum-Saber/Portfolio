'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useReducedMotion } from '@/lib/chibi/useScrollProgress';
import { loadPoints, type PointData } from '@/lib/semantic/points';
import type { Courses, Flights, Loop, PilotId, Training, Vec3 } from '@/lib/svnet/types';
import { useWebGLSupport } from '@/components/explore/useWebGLSupport';
import type { Clip } from './Videos';
import { claim, playQuietly, release, useInView, useNear, type Player } from './media';

const CoverageCanvas = dynamic(() => import('./RoomCanvas').then((m) => m.CoverageCanvas), { ssr: false });
const ReplayCanvas = dynamic(() => import('./RoomCanvas').then((m) => m.ReplayCanvas), { ssr: false });
const CoursesCanvas = dynamic(() => import('./RoomCanvas').then((m) => m.CoursesCanvas), { ssr: false });

const LoopCanvas = dynamic(() => import('./RoomCanvas').then((m) => m.LoopCanvas), { ssr: false });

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

type CoverImg = { src: string; alt: string; width: number; height: number };
const FRAMES: CoverImg = { src: COVER, alt: 'One onboard frame every 2 s for the expert and the three students, one row each', width: 2240, height: 720 };
const SHEET: CoverImg = {
  src: '/images/svnet/courses_sheet.jpg',
  alt: 'Six onboard frames from each course’s clean flight by student v4, start to stop, one row per course',
  width: 1920,
  height: 900,
};

function Cover({ text, onLoad, note, img = FRAMES }: { text: string; onLoad?: () => void; note?: string; img?: CoverImg }) {
  return (
    <div className="sv-cover">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img.src} alt={img.alt} width={img.width} height={img.height} loading="lazy" />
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

/* -- one clock for a replay and its onboard video ---------------------------- */

/**
 * The replay's clock: while playing it follows the picked video's frames (real
 * time x speed until that can play); the scrubber and the time label are
 * painted from it directly. One player on the media bus. A second, shorter
 * video can follow the same clock (`second`); it holds its last frame.
 * `onPaint` hears every new time.
 */
function useReplayClock(duration: number, src: string | undefined, onPaint?: (t: number) => void) {
  const clock = useRef(0);
  const video = useRef<HTMLVideoElement>(null);
  const second = useRef<HTMLVideoElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const paint = useCallback(() => {
    const t = clock.current;
    if (range.current) range.current.value = String(t);
    if (label.current) label.current.textContent = `${t.toFixed(2)} s`;
    const f = second.current;
    if (f && f.readyState >= 1) {
      const want = Math.min(t, f.duration - 0.03);
      if (Math.abs(f.currentTime - want) > 0.08 && !f.seeking) f.currentTime = want;
    }
    onPaint?.(t);
  }, [onPaint]);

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

  useEffect(() => {
    const v = video.current;
    if (!playing) {
      v?.pause();
      second.current?.pause();
      return;
    }
    let raf = 0;
    let prev = performance.now();
    if (v) {
      v.playbackRate = speed;
      if (v.readyState >= 1) v.currentTime = clock.current;
      playQuietly(v);
    }
    if (second.current) {
      second.current.playbackRate = speed;
      if (clock.current < second.current.duration - 0.1 || !second.current.duration) playQuietly(second.current);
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

  return { clock, video, second, range, label, playing, speed, setSpeed, play, pause, seek };
}

function ClockBar({
  hidden,
  ready,
  playing,
  play,
  pause,
  seek,
  duration,
  speed,
  setSpeed,
  range,
  label,
}: {
  hidden: boolean;
  ready: boolean;
  playing: boolean;
  play: () => void;
  pause: () => void;
  seek: (t: number) => void;
  duration: number;
  speed: number;
  setSpeed: (s: number) => void;
  range: React.RefObject<HTMLInputElement | null>;
  label: React.RefObject<HTMLSpanElement | null>;
}) {
  return (
    <div className="sv-clock" hidden={hidden}>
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
  );
}

function keys(playing: boolean, play: () => void, pause: () => void, seek: (t: number) => void, clock: React.RefObject<number>) {
  return (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('button, input')) return;
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      if (playing) pause();
      else play();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      seek(clock.current + (e.key === 'ArrowLeft' ? -0.5 : 0.5));
    }
  };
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

  const started = useRef(false);
  const [pick, setPick] = useState<PilotId>('p4_smoke');

  const src = ready ? VIDEO + ready.extra.pilots[pick].video.replace(/^video\//, '') : undefined;
  const poster = src?.replace(/\.mp4$/, '.jpg');
  const { clock, video, range, label, playing, speed, setSpeed, play, pause, seek } = useReplayClock(duration, src);

  // Start once as the reader arrives (not under reduced motion); stop when they leave.
  const enter = useCallback(() => {
    if (reduced || started.current || !ready) return;
    started.current = true;
    play();
  }, [reduced, ready, play]);
  useInView(stageBox, enter, pause, 0.5);

  const onKey = keys(playing, play, pause, seek, clock);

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
      <ClockBar
        hidden={!ready && phone}
        ready={!!ready}
        playing={playing}
        play={play}
        pause={pause}
        seek={seek}
        duration={duration}
        speed={speed}
        setSpeed={setSpeed}
        range={range}
        label={label}
      />
    </div>
  );
}

/* -- the courses ------------------------------------------------------------ */

type CoursePilot = 'expert' | 'Maverick_cn' | 'Maverick_cnd';
const COURSE_PILOTS: CoursePilot[] = ['expert', 'Maverick_cn', 'Maverick_cnd'];
const COURSE_TONE: Record<CoursePilot, string> = { expert: 'var(--sv-expert)', Maverick_cn: 'var(--sv-v3)', Maverick_cnd: 'var(--sv-v4)' };
const loadCourses = () => json<Courses>('courses.json');

/**
 * Phase 6: pick a course; its expert path, the object its phrase resolved to,
 * the goal and students v3 and v4 replay over the room on one clock, with the
 * picked pilot's onboard video beside it, synced.
 */
export function CoursesStage({
  options,
  labels,
}: {
  options: { id: string; label: string; duration: number }[];
  labels: Record<CoursePilot, string>;
}) {
  const reduced = useReducedMotion();
  const stageBox = useRef<HTMLDivElement>(null);
  const on = useOnScreen(stageBox);
  const { support, phone, asked, ask, state } = useStageData<Courses>(stageBox, loadCourses);
  const ready = state && state !== 'error' ? state : null;

  const [courseId, setCourseId] = useState(options[0].id);
  const [pick, setPick] = useState<CoursePilot>('Maverick_cnd');
  const opt = options.find((o) => o.id === courseId) ?? options[0];
  const course = ready?.extra.courses.find((c) => c.course === courseId) ?? null;
  const duration = opt.duration;

  const started = useRef(false);
  const src = course ? `${VIDEO}${course.videos[pick]}.mp4` : undefined;
  const poster = src?.replace(/\.mp4$/, '.jpg');
  const { clock, video, range, label, playing, speed, setSpeed, play, pause, seek } = useReplayClock(duration, src);

  const enter = useCallback(() => {
    if (reduced || started.current || !ready) return;
    started.current = true;
    play();
  }, [reduced, ready, play]);
  useInView(stageBox, enter, pause, 0.5);

  const choose = (id: string) => {
    if (id === courseId) return;
    pause();
    seek(0);
    setCourseId(id);
  };

  const onKey = keys(playing, play, pause, seek, clock);
  const fallback = support === 'unsupported' || state === 'error';

  return (
    <div className="sv-replay sv-courses" tabIndex={fallback ? undefined : 0} onKeyDown={fallback ? undefined : onKey} aria-label="Course replay. Space plays or pauses; the arrow keys step half a second.">
      <div className="sv-seg sv-course-pick" role="radiogroup" aria-label="Course">
        {options.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={o.id === courseId} onClick={() => choose(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
      {fallback ? (
        <Cover img={SHEET} text={state === 'error' ? 'The replay couldn’t load. Here are six onboard frames from each course.' : 'The replay needs WebGL. Here are six onboard frames from each course.'} />
      ) : (
        <>
          <div className="sv-replay-grid">
            <div className="sv-stage hud" ref={stageBox}>
              {ready && course ? (
                <CoursesCanvas data={ready.points} course={course} dt={ready.extra.dt_s} clock={clock} active={on} />
              ) : phone && !asked ? (
                <Cover img={SHEET} text="Load the 3D replay" onLoad={ask} note="About 1.9 MB: the room's points and the five courses." />
              ) : (
                <div className="sv-loading">Loading the room…</div>
              )}
              {ready && (
                <ul className="sv-replay-key" aria-label="Key">
                  <li style={{ ['--k' as string]: 'var(--sv-expert)' }}>
                    <span className="ova-key-dot" aria-hidden /> {labels.expert}&rsquo;s path
                  </li>
                  <li style={{ ['--k' as string]: 'var(--sv-v3)' }}>
                    <span className="ova-key-dot" aria-hidden /> {labels.Maverick_cn}
                  </li>
                  <li style={{ ['--k' as string]: 'var(--sv-v4)' }}>
                    <span className="ova-key-dot" aria-hidden /> {labels.Maverick_cnd}
                  </li>
                  {course?.object && (
                    <li style={{ ['--k' as string]: 'var(--sv-object)' }}>
                      <span className="ova-key-dot sv-key-box" aria-hidden /> the object &ldquo;{course.query}&rdquo; resolved to; ring: the goal
                    </li>
                  )}
                </ul>
              )}
            </div>
            <div className="sv-replay-side" hidden={!ready && phone}>
              <div className="sv-frame">
                <video
                  ref={video}
                  key={src}
                  src={src}
                  poster={poster}
                  muted
                  playsInline
                  preload="metadata"
                  aria-label={`Onboard camera, ${opt.label}: ${labels[pick]}`}
                  onLoadedMetadata={(e) => (e.currentTarget.currentTime = clock.current)}
                />
              </div>
              <div className="sv-seg sv-pick" role="radiogroup" aria-label="Onboard video">
                {COURSE_PILOTS.map((id) => (
                  <button key={id} type="button" role="radio" aria-checked={pick === id} style={{ ['--k' as string]: COURSE_TONE[id] }} onClick={() => setPick(id)}>
                    <span className="ova-key-dot" aria-hidden /> {labels[id]}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <ClockBar
            hidden={!ready && phone}
            ready={!!ready}
            playing={playing}
            play={play}
            pause={pause}
            seek={seek}
            duration={duration}
            speed={speed}
            setSpeed={setSpeed}
            range={range}
            label={label}
          />
        </>
      )}
    </div>
  );
}

/* -- the three-goal route ---------------------------------------------------- */

const loadLoop = () => json<Loop>('loop.json');

type Speed = { label: string; tone: string; t: number[]; v: number[]; dash?: boolean };
const SP = { l: 44, r: 10, t: 20, b: 24 };
const VMAX = 2;

/**
 * "Past the helicopter, stop at the cart, on to the tool chest": the route
 * over the room, the written sentence (each goal lights as the drone comes
 * within 0.5 m of it) and the speed under it, all on one clock. In `legs` mode
 * both flights replay together with their two onboard videos. The videos, the
 * speed chart and the clock work without the 3D view.
 */
export function LoopStage({
  mode,
  duration,
  instruction,
  goals = [],
  speeds,
  stop,
  handover,
  videos,
  caption,
  note,
}: {
  mode: 'one' | 'legs';
  duration: number;
  instruction?: string;
  goals?: { phrase: string; stop: boolean; at: number }[];
  speeds: Speed[];
  stop?: { from: number; to: number };
  handover?: number;
  videos?: { one: Clip; legs: Clip };
  caption?: string;
  note: string;
}) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const stageBox = useRef<HTMLDivElement>(null);
  const said = useRef<HTMLParagraphElement>(null);
  const head = useRef<SVGLineElement>(null);
  const on = useOnScreen(stageBox);
  const near = useNear(box);
  const { support, phone, asked, ask, state } = useStageData<Loop>(stageBox, loadLoop);
  const ready = state && state !== 'error' ? state : null;

  // A squarer speed chart on phones, so its lines and labels stay readable.
  const SW = phone ? 460 : 960;
  const SH = phone ? 230 : 190;
  const x = useCallback((t: number) => SP.l + (t / duration) * (SW - SP.l - SP.r), [duration, SW]);
  const y = (v: number) => SP.t + (1 - v / VMAX) * (SH - SP.t - SP.b);

  const onPaint = useCallback(
    (t: number) => {
      head.current?.setAttribute('transform', `translate(${x(t).toFixed(1)} 0)`);
      said.current?.querySelectorAll<HTMLElement>('[data-at]').forEach((el) => el.toggleAttribute('data-on', t >= Number(el.dataset.at)));
    },
    [x],
  );
  const { clock, video, second, range, label, playing, speed, setSpeed, play, pause, seek } = useReplayClock(duration, videos?.legs.src, onPaint);

  // Starts once, when the room is there (or won't be: no WebGL, or a phone that hasn't asked for it).
  const started = useRef(false);
  const settled = !!ready || state === 'error' || support === 'unsupported' || (phone && !asked);
  const enter = useCallback(() => {
    if (reduced || started.current || !settled) return;
    started.current = true;
    play();
  }, [reduced, settled, play]);
  useInView(box, enter, pause, 0.35);

  const parts = instruction ? splitGoals(instruction, goals) : [];

  return (
    <div
      className="sv-replay sv-loop"
      data-mode={mode}
      ref={box}
      tabIndex={0}
      onKeyDown={keys(playing, play, pause, seek, clock)}
      aria-label="Route replay. Space plays or pauses; the arrow keys step half a second."
    >
      {parts.length > 0 && (
        <p className="sv-said" ref={said}>
          &ldquo;
          {parts.map((p, i) =>
            p.goal ? (
              <mark key={i} data-at={p.goal.at} data-stop={p.goal.stop ? '' : undefined}>
                {p.text}
              </mark>
            ) : (
              <span key={i}>{p.text}</span>
            ),
          )}
          &rdquo;
        </p>
      )}
      <div className="sv-stage hud" ref={stageBox}>
        {ready ? (
          <LoopCanvas data={ready.points} loop={ready.extra} clock={clock} active={on} both={mode === 'legs'} />
        ) : support === 'unsupported' ? (
          <Cover img={ROUTE} text="The 3D replay needs WebGL, which this browser doesn't offer. The speed below still follows the clock." />
        ) : state === 'error' ? (
          <Cover img={ROUTE} text="The 3D replay couldn't load. The speed below still follows the clock." />
        ) : phone && !asked ? (
          <Cover img={ROUTE} text="Load the 3D replay" onLoad={ask} note="About 1.9 MB: the room's points and the route." />
        ) : (
          <div className="sv-loading">Loading the room…</div>
        )}
        {ready && (
          <ul className="sv-replay-key" aria-label="Key">
            <li style={{ ['--k' as string]: 'var(--sv-expert)' }}>
              <span className="ova-key-dot" aria-hidden /> the planned path; ring: a fly-past
            </li>
            <li style={{ ['--k' as string]: 'var(--sv-stop)' }}>
              <span className="ova-key-dot" aria-hidden /> the planned stop
            </li>
            <li style={{ ['--k' as string]: 'var(--sv-v3)' }}>
              <span className="ova-key-dot" aria-hidden /> one student (v3)
            </li>
            {mode === 'legs' && (
              <li style={{ ['--k' as string]: 'var(--sv-v3p)' }}>
                <span className="ova-key-dot" aria-hidden /> one student per leg (v3+)
              </li>
            )}
          </ul>
        )}
      </div>
      <ClockBar
        hidden={false}
        ready={near}
        playing={playing}
        play={play}
        pause={pause}
        seek={seek}
        duration={duration}
        speed={speed}
        setSpeed={setSpeed}
        range={range}
        label={label}
      />
      {videos && (
        <figure className="sv-media sv-loop-videos">
          <div className="sv-pair">
            {[videos.one, videos.legs].map((c, i) => (
              <div key={c.src} className="sv-frame">
                <video
                  ref={i === 0 ? second : video}
                  src={near ? c.src : undefined}
                  poster={c.poster}
                  muted
                  playsInline
                  preload="metadata"
                  aria-label={c.alt}
                  onLoadedMetadata={(e) => (e.currentTarget.currentTime = Math.min(clock.current, e.currentTarget.duration - 0.03))}
                />
                <span className="sv-frame-tag" style={{ ['--k' as string]: i === 0 ? '#38c6e8' : '#b9e34d' }}>
                  <span className="sv-dot" aria-hidden />
                  {c.label}
                </span>
              </div>
            ))}
          </div>
          {caption && <figcaption className="sv-caption">{caption}</figcaption>}
        </figure>
      )}
      <figure className="sv-chart sv-speed">
        <svg viewBox={`0 0 ${SW} ${SH}`} role="img" aria-label={`Speed over time: ${speeds.map((s) => s.label).join(' and ')}`}>
          {stop && (
            <>
              <rect x={x(stop.from)} y={SP.t} width={x(stop.to) - x(stop.from)} height={SH - SP.t - SP.b} className="sv-stopband" />
              <text x={(x(stop.from) + x(stop.to)) / 2} y={SP.t - 6} className="sv-tick" textAnchor="middle">
                planned stop
              </text>
            </>
          )}
          {[0, 0.5, 1, 1.5, 2].map((v) => (
            <g key={v}>
              <line x1={SP.l} x2={SW - SP.r} y1={y(v)} y2={y(v)} className="sv-grid" />
              <text x={SP.l - 6} y={y(v) + 3} className="sv-tick" textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <text x={2} y={SP.t - 6} className="sv-tick">
            m/s
          </text>
          {[0, 5, 10, 15, 20]
            .filter((t) => t <= duration)
            .map((t) => (
              <text key={t} x={x(t)} y={SH - 7} className="sv-tick" textAnchor="middle">
                {t} s
              </text>
            ))}
          {handover !== undefined && (
            <>
              <line x1={x(handover)} x2={x(handover)} y1={SP.t} y2={SH - SP.b} className="sv-mark" />
              <text x={x(handover) + 5} y={SP.t - 6} className="sv-tick sv-mark-label">
                handover, {handover} s
              </text>
            </>
          )}
          {speeds.map((s) => (
            <path
              key={s.label}
              d={s.t.map((t, i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(s.v[i]).toFixed(1)}`).join('')}
              className="sv-trace"
              strokeDasharray={s.dash ? '5 4' : undefined}
              style={{ ['--k' as string]: s.tone }}
            />
          ))}
          <line ref={head} x1={0} x2={0} y1={SP.t} y2={SH - SP.b} className="sv-head" transform={`translate(${SP.l} 0)`} />
        </svg>
        <ul className="ova-legend">
          {speeds.map((s) => (
            <li key={s.label} className="ova-key" style={{ ['--k' as string]: s.tone }}>
              <span className="ova-key-line" data-dash={s.dash ? '' : undefined} aria-hidden /> {s.label}
            </li>
          ))}
        </ul>
        <figcaption className="ova-chart-note">{note}</figcaption>
      </figure>
    </div>
  );
}

const ROUTE: CoverImg = { src: '/video/svnet/w_loop_legs.jpg', alt: 'The drone’s onboard view on the three-goal route', width: 640, height: 360 };

type Goal = { phrase: string; stop: boolean; at: number };
/** The sentence cut at its goals: "Fly past the " · toy helicopter · ", stop at the " · … */
function splitGoals(text: string, goals: Goal[]): { text: string; goal?: Goal }[] {
  const cut = goals.reduce<{ out: { text: string; goal?: Goal }[]; rest: string }>(
    ({ out, rest }, goal) => {
      const i = rest.indexOf(goal.phrase);
      if (i < 0) return { out, rest };
      return { out: [...out, { text: rest.slice(0, i) }, { text: goal.phrase, goal }], rest: rest.slice(i + goal.phrase.length) };
    },
    { out: [], rest: text },
  );
  return [...cut.out, { text: cut.rest }];
}
