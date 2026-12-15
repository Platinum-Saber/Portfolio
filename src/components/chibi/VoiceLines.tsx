'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import data from '@/lib/chibi/voiceLines.json';
import type { Cue } from './SpriteStage';

type Line = {
  id: string;
  button: string;
  act: 'wave' | 'think' | 'none';
  text: string;
  src: string;
  duration: number;
  fps: number;
  level: number[];
};
const LINES = data.lines as Line[];

const THINK_MS = 1100;
const WAVE_MS = 1100;

/**
 * /lab/raphael: a few lines she says out loud, under her drawing. Each one
 * acts like the desktop: she waves for a greeting, or shows her thinking face
 * first, then talks with her mouth following the clip's own loudness
 * (voiceLines.json, built by scripts/build-raphael-voice.py).
 *
 * The voice is Kokoro, the stock voice she falls back on. Her own cloned voice
 * is never published.
 */
export function VoiceLines({ cueRef }: { cueRef: RefObject<Cue> }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  // All four clips (~90 KB together) load with the page, so a click never
  // waits on the network before she talks.
  const clips = useRef<Map<string, HTMLAudioElement>>(new Map());
  const timer = useRef(0);
  const raf = useRef(0);
  const [playing, setPlaying] = useState<string | null>(null);
  const [said, setSaid] = useState<string>('');

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    cancelAnimationFrame(raf.current);
    audio.current?.pause();
    audio.current = null;
    cueRef.current = { act: 'idle', level: 0 };
    setPlaying(null);
  }, [cueRef]);

  useEffect(() => {
    for (const l of LINES) {
      const a = new Audio(l.src);
      a.preload = 'auto';
      clips.current.set(l.id, a);
    }
    return stop;
  }, [stop]);

  const play = useCallback(
    (line: Line) => {
      stop();
      setPlaying(line.id);
      setSaid(line.text);
      const a = clips.current.get(line.id) ?? new Audio(line.src);
      a.currentTime = 0;
      audio.current = a;

      const talk = () => {
        if (audio.current !== a) return;
        const tick = () => {
          if (audio.current !== a) return;
          const i = Math.floor(a.currentTime * line.fps);
          // Waving shows a separate drawing with no mouth, so the wave ends
          // before she starts moving her lips.
          const waving = line.act === 'wave' && a.currentTime * 1000 < WAVE_MS;
          cueRef.current = waving ? { act: 'wave', level: 0 } : { act: 'speaking', level: line.level[i] ?? 0 };
          raf.current = requestAnimationFrame(tick);
        };
        a.onended = stop;
        a.play().then(tick, stop);
      };

      if (line.act === 'think') {
        cueRef.current = { act: 'thinking', level: 0 };
        timer.current = window.setTimeout(talk, THINK_MS);
      } else {
        talk();
      }
    },
    [cueRef, stop],
  );

  return (
    <div className="voice-lines">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lines she can say">
        {LINES.map((l) => (
          <button
            key={l.id}
            type="button"
            className="voice-btn"
            aria-pressed={playing === l.id}
            onClick={() => (playing === l.id ? stop() : play(l))}
          >
            <span aria-hidden className="voice-btn-icon">
              {playing === l.id ? '■' : '▶'}
            </span>
            {l.button}
          </button>
        ))}
      </div>
      <p className="voice-said" aria-live="polite">
        {said ? <>&ldquo;{said}&rdquo;</> : 'Press a line to hear her. Sound on.'}
      </p>
    </div>
  );
}
