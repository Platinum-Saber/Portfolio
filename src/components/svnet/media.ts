'use client';

import { useEffect, useState, type RefObject } from 'react';

/**
 * One player at a time. A player (a single video, a synced pair or the
 * replay's clock) claims the page when it starts; whoever held it is paused.
 */
export type Player = { pause: () => void };
let current: Player | null = null;

export function claim(p: Player) {
  if (current && current !== p) current.pause();
  current = p;
}
export function release(p: Player) {
  if (current === p) current = null;
}

/** True once the element is within `margin` of the viewport (and stays true): the moment to set a video's src. */
export function useNear(ref: RefObject<Element | null>, margin = '600px 0px'): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) setNear(true);
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin, near]);
  return near;
}

/**
 * Calls `enter` when the element comes mostly into view and `leave` when it
 * goes, so a chapter's video starts as the reader arrives and stops as they
 * scroll on (either way: scrolling back up reverses it).
 */
export function useInView(
  ref: RefObject<Element | null>,
  enter: () => void,
  leave: () => void,
  threshold = 0.55,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let inView = false;
    const io = new IntersectionObserver(
      ([e]) => {
        const now = e.isIntersecting && e.intersectionRatio >= threshold;
        if (now === inView) return;
        inView = now;
        if (now) enter();
        else leave();
      },
      { threshold: [0, threshold] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, enter, leave, threshold]);
}

/**
 * Runs `fn(mediaTime)` on every presented frame while the video plays
 * (requestVideoFrameCallback), or on rAF where that isn't available, and once
 * after every seek. `ready` is the current source (falsy until it is set),
 * so a swapped source re-attaches.
 */
export function useFrameClock(ref: RefObject<HTMLVideoElement | null>, fn: (t: number) => void, ready: string | false) {
  useEffect(() => {
    const v = ref.current;
    if (!v || !ready) return;
    type RVFC = (cb: (now: number, meta: { mediaTime: number }) => void) => number;
    const rvfc = (v as HTMLVideoElement & { requestVideoFrameCallback?: RVFC }).requestVideoFrameCallback?.bind(v);
    let id = 0;
    let alive = true;
    const tick = () => {
      if (!alive) return;
      fn(v.currentTime);
      if (v.paused) return;
      id = rvfc ? rvfc(tick) : requestAnimationFrame(tick);
    };
    const start = () => tick();
    const once = () => fn(v.currentTime);
    v.addEventListener('play', start);
    v.addEventListener('seeked', once);
    v.addEventListener('loadeddata', once);
    once();
    if (!v.paused) start();
    return () => {
      alive = false;
      v.removeEventListener('play', start);
      v.removeEventListener('seeked', once);
      v.removeEventListener('loadeddata', once);
      if (!rvfc) cancelAnimationFrame(id);
    };
  }, [ref, fn, ready]);
}

/** Starts a muted video, ignoring the AbortError a quick pause causes. */
export function playQuietly(v: HTMLVideoElement | null) {
  if (!v) return;
  if (v.getAttribute('src')) {
    v.play().catch(() => {});
    return;
  }
  // Reached in one jump (a deep link): the lazy src lands on the next render, so wait for it briefly.
  const t0 = performance.now();
  const wait = () => {
    if (!v.isConnected) return;
    if (v.getAttribute('src')) v.play().catch(() => {});
    else if (performance.now() - t0 < 1500) requestAnimationFrame(wait);
  };
  requestAnimationFrame(wait);
}
