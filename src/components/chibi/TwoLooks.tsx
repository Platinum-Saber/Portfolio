'use client';

import { useRef } from 'react';
import { ModelViewer } from './ModelViewer';
import { SpriteStage } from './SpriteStage';
import { useReducedMotion } from '@/lib/chibi/useScrollProgress';

/**
 * /lab/raphael: her two bodies side by side. The 2D drawing set (the same
 * sprite stage as the story above, held at the start of its timeline, so she
 * blinks, waves and follows the pointer) and the 3D VRM model, which loads
 * only when asked (ModelViewer).
 *
 * Copy follows CLAUDE.md: what each one is and why it is interesting, with
 * the format details kept to one short line.
 */
export function TwoLooks() {
  const progress = useRef(0);
  const reduced = useReducedMotion();
  return (
    <section className="chibi-bleed chibi-looks" aria-labelledby="looks-h">
      <div className="chibi-stage hud relative isolate">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-8 sm:py-20">
          <p className="font-mono text-xs tracking-[0.18em] text-[var(--chibi-cyan)] uppercase">Two bodies</p>
          <h2 id="looks-h" className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            Drawn in 2D, built in 3D
          </h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-[var(--fg-muted)]">
            She started as a set of drawings and now has a full 3D body too. Same voice, same memory, same
            brain behind both; only the way she is drawn on the desktop changes.
          </p>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <figure className="looks-card">
              <div className="looks-media hud-frame" data-tone="muted">
                <SpriteStage progress={progress} still={reduced} className="looks-sprite" />
              </div>
              <figcaption className="looks-body">
                <div className="lab-head">
                  <h3 className="lab-title">2D drawings</h3>
                  <span className="lab-tag">Image set</span>
                </div>
                <p className="lab-caption">
                  Hand-finished pictures, animated like a flipbook: to blink, look around or talk she swaps a small
                  piece of the drawing. Light enough to sit on the desktop all day. Move your pointer and her eyes
                  follow it.
                </p>
              </figcaption>
            </figure>

            <figure className="looks-card">
              <div className="looks-media">
                <ModelViewer poster="/images/raphael/model-poster.webp" />
              </div>
              <figcaption className="looks-body">
                <div className="lab-head">
                  <h3 className="lab-title">3D model</h3>
                  <span className="lab-tag">VRM</span>
                </div>
                <p className="lab-caption">
                  A full 3D character with a skeleton, blinking, mouth shapes for talking and hair that swings on
                  its own as she moves. VRM is the common file format for virtual characters like this one. Load
                  her and drag to walk around her.
                </p>
                <p className="looks-credit">Model: “Raphael (fanmodel)” by ruru, released under CC0.</p>
              </figcaption>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
