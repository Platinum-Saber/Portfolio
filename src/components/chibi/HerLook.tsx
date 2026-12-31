'use client';

import { useRef } from 'react';
import { SpriteStage } from './SpriteStage';
import { useReducedMotion } from '@/lib/chibi/useScrollProgress';

/**
 * /lab/raphael: her drawing, the page's hands-on part. The 2D drawing set is
 * held at the start of SpriteStage's timeline, so she blinks, waves and
 * follows the pointer.
 *
 * Copy follows CLAUDE.md: what it is and why it is interesting, with the
 * format details kept to one short line.
 */
export function HerLook() {
  const progress = useRef(0);
  const reduced = useReducedMotion();
  return (
    <figure className="looks-card">
      <div className="looks-media hud-frame" data-tone="muted">
        <SpriteStage
          progress={progress}
          still={reduced}
          className="looks-sprite"
        />
      </div>
      <figcaption className="looks-body">
        <div className="lab-head">
          <h2 className="lab-title">Meet her</h2>
          <span className="lab-tag">2D</span>
        </div>
        <p className="lab-caption">
          The version that lives on my desktop. She is a stack of hand-finished
          drawings: to blink, look around or talk, she swaps in a small piece of
          the picture, like a flipbook. It is light enough to stay on screen all
          day. Move your pointer and her eyes follow it.
        </p>
      </figcaption>
    </figure>
  );
}
