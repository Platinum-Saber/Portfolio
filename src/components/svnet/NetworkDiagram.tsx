'use client';

import { useEffect, useRef, useState } from 'react';

type Block = { id: string; label: string; sub: string };

/*
 * Layout (the brief's): the image path along the top, left to right, ending
 * in the command; the on-board state joins from below. Positions by block id
 * in a 900 × 250 box; an unknown id is skipped rather than guessed.
 */
const BW = 138;
const BH = 54;
const POS: Record<string, [number, number]> = {
  img: [10, 24],
  sq: [186, 24],
  mlp0: [362, 24],
  mlp1: [566, 24],
  cmd: [752, 24],
  c1: [270, 176],
  c2: [474, 176],
  hist: [660, 176],
};
/** The order the steps read in: along the image path, each input just before the block it feeds. */
const ORDER = ['img', 'sq', 'c1', 'mlp0', 'c2', 'hist', 'mlp1', 'cmd'];

/** Greedy word wrap into lines of at most `n` characters. */
function wrap(label: string, n: number): string[] {
  const out: string[] = [];
  for (const w of label.split(' ')) {
    const last = out[out.length - 1];
    if (last !== undefined && (last + ' ' + w).length <= n) out[out.length - 1] = last + ' ' + w;
    else out.push(w);
  }
  return out;
}

function edgePath(a: string, b: string): string {
  const [ax, ay] = POS[a];
  const [bx, by] = POS[b];
  if (ay === by) {
    const y = ay + BH / 2;
    return `M${ax + BW} ${y} L${bx - 6} ${y}`;
  }
  // from below: top centre of the input up to the bottom of the block it feeds
  const sx = ax + BW / 2;
  const sy = ay;
  const tx = bx + BW / 2 + (ax + BW / 2 < bx + BW / 2 ? -22 : 22);
  const ty = by + BH + 6;
  const my = (sy + ty) / 2;
  return `M${sx} ${sy} C${sx} ${my} ${tx} ${my} ${tx} ${ty}`;
}

/**
 * SV-Net as a small network diagram, sticky beside its steps; the block whose
 * step is at the reading line lights up, with the edges into it. Scrolling
 * back up walks it back.
 */
export function NetworkDiagram({ blocks, edges }: { blocks: Block[]; edges: [string, string][] }) {
  const byId = new Map(blocks.map((b) => [b.id, b]));
  const order = ORDER.filter((id) => byId.has(id) && POS[id]);
  const [active, setActive] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const ol = list.current;
    if (!ol) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const line = window.innerHeight * 0.55;
      let on: string | null = null;
      for (const li of Array.from(ol.children) as HTMLElement[]) {
        if (li.getBoundingClientRect().top < line) on = li.dataset.block ?? null;
      }
      const last = ol.lastElementChild?.getBoundingClientRect();
      if (last && last.bottom < window.innerHeight * 0.2) on = null;
      setActive(on);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="sv-net">
      <div className="sv-net-stage">
        <svg viewBox="0 0 900 250" className="sv-net-svg" role="img" aria-label="SV-Net: camera image to SqueezeNet to the image MLP; height and attitude join the image MLP; height, velocity, attitude and histNet join the command MLP, which outputs the command." data-active={active ?? undefined}>
          <defs>
            <marker id="sv-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 0 L8 4 L0 8 z" className="sv-arrow" />
            </marker>
          </defs>
          {edges
            .filter(([a, b]) => POS[a] && POS[b])
            .map(([a, b]) => (
              <path key={a + b} d={edgePath(a, b)} className="sv-edge" data-on={active === b || active === a ? '' : undefined} markerEnd="url(#sv-arrow)" />
            ))}
          {order.map((id) => {
            const [x, y] = POS[id];
            const b = byId.get(id)!;
            const kind = y > 100 ? 'state' : id === 'cmd' ? 'out' : 'path';
            return (
              <g key={id} transform={`translate(${x} ${y})`} className="sv-node" data-kind={kind} data-on={active === id ? '' : undefined} data-dim={active && active !== id ? '' : undefined}>
                <rect width={BW} height={BH} rx={10} />
                <text x={BW / 2} y={BH / 2 + 5} textAnchor="middle">
                  {wrap(b.label, 15).map((s, i, a) => (
                    <tspan key={s} x={BW / 2} dy={i === 0 ? -(a.length - 1) * 8.5 : 17}>
                      {s}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <ol className="sv-net-steps" ref={list}>
        {order.map((id) => {
          const b = byId.get(id)!;
          return (
            <li key={id} data-block={id} data-on={active === id ? '' : undefined}>
              <p className="sv-net-label">{b.label}</p>
              <p className="sv-net-sub">{b.sub}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
