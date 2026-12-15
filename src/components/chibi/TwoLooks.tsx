'use client';

import { useRef } from 'react';
import { ModelViewer } from './ModelViewer';
import { SpriteStage, type Cue } from './SpriteStage';
import { VoiceLines } from './VoiceLines';
import { useReducedMotion } from '@/lib/chibi/useScrollProgress';

/**
 * /lab/raphael: her two bodies side by side, the page's hands-on part. The 2D
 * drawing set (she blinks, waves and follows the pointer, and says a few lines
 * in her backup voice: VoiceLines) and the 3D VRM model, which loads only when
 * asked (ModelViewer).
 *
 * Copy follows CLAUDE.md: what each one is and why it is interesting, with
 * the format details kept to one short line.
 */
export function TwoLooks() {
  const cue = useRef<Cue>({ act: 'idle', level: 0 });
  const reduced = useReducedMotion();
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <figure className="looks-card">
        <div className="looks-media hud-frame" data-tone="muted">
          <SpriteStage cue={cue} still={reduced} className="looks-sprite" />
        </div>
        <figcaption className="looks-body">
          <div className="lab-head">
            <h2 className="lab-title">The drawing</h2>
            <span className="lab-tag">2D</span>
          </div>
          <p className="lab-caption">
            The version that lives on my desktop. She is a stack of hand-finished drawings: to blink, look around
            or talk, she swaps in a small piece of the picture, like a flipbook. It is light enough to stay on
            screen all day. Move your pointer and her eyes follow it, or press a line below to hear her talk.
          </p>
          {!reduced && <VoiceLines cueRef={cue} />}
          <p className="looks-credit">
            Voice: Kokoro, the standard voice she falls back on. Her own voice stays private.
          </p>
        </figcaption>
      </figure>

      <figure className="looks-card">
        <div className="looks-media">
          <ModelViewer poster="/images/raphael/model-poster.webp" />
        </div>
        <figcaption className="looks-body">
          <div className="lab-head">
            <h2 className="lab-title">The 3D model</h2>
            <span className="lab-tag">3D</span>
          </div>
          <p className="lab-caption">
            A full 3D body with a skeleton, blinking, mouth shapes for talking and hair that swings as she
            moves. Press load, then drag to walk around her. She only downloads when you ask.
          </p>
          <p className="looks-credit">Model: “Raphael (fanmodel)” by ruru, released under CC0.</p>
        </figcaption>
      </figure>
    </div>
  );
}
