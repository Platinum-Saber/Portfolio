'use client';

import { memo, useMemo, type CSSProperties } from 'react';
import type { DiagramBlock, Lane } from '@/lib/semantic/types';
import { BH, BW, LANE_LABEL_Y, PAD, WORLD_H, WORLD_W, blockBox, edgePath } from '@/lib/semantic/layout';

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * Where the camera puts the world: the whole diagram fitted into `free`, or
 * one block zoomed into its middle. A plain CSS transform (composited, no
 * layout), eased by the `.ova-world` transition.
 */
/**
 * `corner` pins the focused block to the free area's top-left (with room for
 * the arcs above it) so the blocks it feeds fill the space to its right and
 * below; the camera is then clamped so no empty ground shows past the
 * diagram's edges, and a diagram shorter than the area sits at its top. Without it the block is centred (the mobile band).
 */
export function cameraFor(
  free: Rect,
  focus: DiagramBlock | null,
  corner = false,
): { k: number; tx: number; ty: number } {
  if (free.w <= 0 || free.h <= 0) return { k: 1, tx: 0, ty: 0 };
  if (!focus) {
    const k = Math.min(free.w / WORLD_W, free.h / WORLD_H) * 0.96;
    return { k, tx: free.x + (free.w - WORLD_W * k) / 2, ty: free.y + (free.h - WORLD_H * k) / 2 };
  }
  const b = blockBox(focus);
  const k = Math.max(0.7, Math.min(corner ? 2 : 1.75, (free.w * 0.4) / BW, (free.h * 0.42) / BH));
  if (corner) {
    const clamp = (v: number, start: number, size: number, world: number) =>
      world * k <= size ? start : Math.min(start, Math.max(start + size - world * k, v));
    return {
      k,
      tx: clamp(free.x - (b.x - 20) * k, free.x, free.w, WORLD_W),
      ty: clamp(free.y - (b.y - 44) * k, free.y, free.h, WORLD_H),
    };
  }
  const cx = b.x + BW / 2;
  const cy = b.y + BH / 2;
  return { k, tx: free.x + free.w / 2 - cx * k, ty: free.y + free.h / 2 - cy * k };
}

type Props = {
  blocks: DiagramBlock[];
  edges: [string, string][];
  lanes: Record<Lane, string>;
  active: string | null;
  camera: { k: number; tx: number; ty: number };
  onPick: (id: string) => void;
  hidden?: boolean;
};

/**
 * The 13 blocks in two lanes. Blocks are real buttons (keyboard, screen
 * readers, Ctrl-F); edges are one SVG under them. The current block and its
 * incoming edges light up, the blocks feeding it stay readable, and the rest
 * dim.
 */
export const ArchitectureDiagram = memo(function ArchitectureDiagram({
  blocks,
  edges,
  lanes,
  active,
  camera,
  onPick,
  hidden,
}: Props) {
  const byId = useMemo(() => new Map(blocks.map((b) => [b.id, b])), [blocks]);
  const feeds = useMemo(() => new Set(edges.filter(([, t]) => t === active).map(([s]) => s)), [edges, active]);
  const order = useMemo(() => new Map(blocks.map((b, i) => [b.id, i])), [blocks]);

  const state = (id: string) => (!active ? undefined : id === active ? 'on' : feeds.has(id) ? 'feed' : 'dim');

  return (
    <div className="ova-diagram" data-focus={active ? '' : undefined} aria-hidden={hidden || undefined} inert={hidden || undefined}>
      <div
        className="ova-world"
        style={
          {
            width: WORLD_W,
            height: WORLD_H,
            transform: `translate3d(${camera.tx}px, ${camera.ty}px, 0) scale(${camera.k})`,
          } as CSSProperties
        }
      >
        {(['offline', 'query'] as Lane[]).map((lane, i) => (
          <div key={lane} className="ova-lane" data-lane={lane} style={{ top: LANE_LABEL_Y[i] - 26, left: PAD - 12, width: WORLD_W - PAD * 2 + 24, height: i ? WORLD_H - 6 - (LANE_LABEL_Y[1] - 26) : LANE_LABEL_Y[1] - LANE_LABEL_Y[0] - 8 }}>
            <span className="ova-lane-label">{lanes[lane]}</span>
          </div>
        ))}

        <svg className="ova-edges" width={WORLD_W} height={WORLD_H} viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} aria-hidden>
          <defs>
            <marker id="ova-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L8,4 L0,8 z" className="ova-arrow" />
            </marker>
            <marker id="ova-arrow-on" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L8,4 L0,8 z" className="ova-arrow-on" />
            </marker>
          </defs>
          {edges.map(([s, t]) => {
            const a = byId.get(s);
            const b = byId.get(t);
            if (!a || !b) return null;
            const on = t === active;
            const d = edgePath(a, b);
            return (
              <g key={`${s}-${t}`} className="ova-edge" data-on={on ? '' : undefined} data-dim={active && !on ? '' : undefined}>
                <path d={d} className="ova-edge-base" markerEnd={on ? 'url(#ova-arrow-on)' : 'url(#ova-arrow)'} />
                {on && <path d={d} className="ova-edge-flow" />}
              </g>
            );
          })}
        </svg>

        {blocks.map((b) => {
          const box = blockBox(b);
          const st = state(b.id);
          return (
            <button
              key={b.id}
              type="button"
              className="ova-block"
              data-lane={b.lane}
              data-state={st}
              aria-current={st === 'on' ? 'step' : undefined}
              style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
              onClick={() => onPick(b.id)}
              tabIndex={hidden ? -1 : undefined}
            >
              {b.diagram_parts ? (
                <>
                  <span className="ova-block-head">
                    <span className="ova-block-no">{String((order.get(b.id) ?? 0) + 1).padStart(2, '0')}</span>
                    <span className="ova-block-title">{b.title}</span>
                  </span>
                  <span className="ova-parts">
                    {b.diagram_parts.map((p) => (
                      <span key={p.label} className="ova-part" data-used={p.used ? '' : undefined}>
                        {p.used ? (
                          p.label
                        ) : (
                          <>
                            <s>{p.label}</s>
                            {p.note && <span className="ova-part-note"> · {p.note}</span>}
                          </>
                        )}
                      </span>
                    ))}
                  </span>
                </>
              ) : (
                <>
                  <span className="ova-block-no">{String((order.get(b.id) ?? 0) + 1).padStart(2, '0')}</span>
                  <span className="ova-block-title">{b.title}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});
