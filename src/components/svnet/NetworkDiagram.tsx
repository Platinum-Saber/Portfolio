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
/** Draw order: along the image path, each input just before the block it feeds. */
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

/** SV-Net as one small network diagram; each block's detail is its tooltip. */
export function NetworkDiagram({ blocks, edges }: { blocks: Block[]; edges: [string, string][] }) {
  const byId = new Map(blocks.map((b) => [b.id, b]));
  const order = ORDER.filter((id) => byId.has(id) && POS[id]);
  return (
    <div className="sv-net">
      <div className="sv-net-stage">
        <svg viewBox="0 0 900 250" className="sv-net-svg" role="img" aria-label="SV-Net: camera image to SqueezeNet to the image MLP; height and attitude join the image MLP; height, velocity, attitude and histNet join the command MLP, which outputs the command.">
          <defs>
            <marker id="sv-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 0 L8 4 L0 8 z" className="sv-arrow" />
            </marker>
          </defs>
          {edges
            .filter(([a, b]) => POS[a] && POS[b])
            .map(([a, b]) => (
              <path key={a + b} d={edgePath(a, b)} className="sv-edge" markerEnd="url(#sv-arrow)" />
            ))}
          {order.map((id) => {
            const [x, y] = POS[id];
            const b = byId.get(id)!;
            const kind = y > 100 ? 'state' : id === 'cmd' ? 'out' : 'path';
            return (
              <g key={id} transform={`translate(${x} ${y})`} className="sv-node" data-kind={kind}>
                <title>{`${b.label}: ${b.sub}`}</title>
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
    </div>
  );
}
