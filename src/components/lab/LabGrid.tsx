import type { CSSProperties } from 'react';
import Link from 'next/link';
import { LabCanvases } from './LabCanvases';

/**
 * The Lab as four instrument cards - docs/REDESIGN-TELEMETRY.md (R3).
 * Used by the home page's lab chapter and by the /lab index.
 *
 * Server-rendered: titles, captions and links are plain HTML, complete
 * without JavaScript. Each card's picture is a live mini-scene drawn by
 * `LabCanvases` once the page is idle; a still poster stands in when the
 * scene will not run (see `.lab-media` in globals.css).
 *
 * Copy follows CLAUDE.md: what it does and why it is interesting first,
 * no part numbers or protocol names on the card - those live on each page.
 */
export type LabScene = 'drone' | 'sobel' | 'slam' | 'keeper';

export const LABS: {
  scene: LabScene;
  href: string;
  title: string;
  tag: string;
  caption: string;
}[] = [
  {
    scene: 'drone',
    href: '/lab/drone',
    title: 'Drone',
    tag: '3D model',
    caption:
      "The drone I'm building for my final-year project. Open it to see what each part does and how they connect.",
  },
  {
    scene: 'sobel',
    href: '/lab/sobel',
    title: 'Edge finder',
    tag: 'Camera',
    caption:
      'Turns a picture into outlines, using the same maths I built into a reprogrammable chip. Try it on your own camera.',
  },
  {
    scene: 'slam',
    href: '/lab/ascilam',
    title: 'Mapping robots',
    tag: 'Simulation',
    caption:
      'Two small robots explore a room together and combine what they see into one shared map.',
  },
  {
    scene: 'keeper',
    href: '/lab/keeper',
    title: 'Robot goalkeeper',
    tag: 'Simulation',
    caption:
      'A camera spots the shot, the robot predicts where the ball will cross the line, and swings to block it.',
  },
];

/** Poster files: public/images/lab-<scene>-<theme>-640.webp (capture script). */
const poster = (scene: LabScene, theme: 'dark' | 'light') =>
  `url('/images/lab-${scene}-${theme}-640.webp')`;

export function LabGrid({ compact = false }: { compact?: boolean }) {
  return (
    <div className="lab-grid-wrap" data-lab-grid>
      <ul className={compact ? 'lab-grid lab-grid-compact' : 'lab-grid'}>
        {LABS.map((lab) => (
          <li key={lab.scene}>
            <Link
              href={lab.href}
              prefetch={false}
              className="lab-card"
              data-lab-card={lab.scene}
            >
              <div
                className="lab-media hud-frame"
                data-tone="muted"
                data-lab-media={lab.scene}
                aria-hidden="true"
                style={
                  {
                    '--poster-dark': poster(lab.scene, 'dark'),
                    '--poster-light': poster(lab.scene, 'light'),
                  } as CSSProperties
                }
              >
                <div className="lab-poster" />
                <canvas className="lab-canvas" />
              </div>
              <div className="lab-body">
                <div className="lab-head">
                  <h3 className="lab-title">{lab.title}</h3>
                  <span className="lab-tag">{lab.tag}</span>
                </div>
                <p className="lab-caption">{lab.caption}</p>
                <span className="lab-action">
                  Try it
                  <svg
                    aria-hidden="true"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <LabCanvases />
    </div>
  );
}
