'use client';

import type { DiagramBlock } from '@/lib/semantic/types';

/**
 * The per-phrase lane as a row of chips over the 3D view, so the reader keeps
 * their place in the pipeline while the diagram is swapped for the point
 * cloud.
 */
export function LaneStrip({
  blocks,
  active,
  onPick,
}: {
  blocks: DiagramBlock[];
  active: string | null;
  onPick: (id: string) => void;
}) {
  const lane = blocks.filter((b) => b.lane === 'query');
  return (
    <nav className="ova-lane-strip thin-scrollbar" aria-label="Per-phrase steps">
      <ol>
        {lane.map((b, i) => (
          <li key={b.id}>
            {i > 0 && <span className="ova-lane-strip-arrow" aria-hidden />}
            <button type="button" data-on={b.id === active ? '' : undefined} aria-current={b.id === active ? 'step' : undefined} onClick={() => onPick(b.id)}>
              {b.title}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
