/**
 * The page's charts: hand-written SVG and HTML, rendered on the server from
 * the bundle (no chart library; the site has none and these are static).
 * Every value drawn or printed comes from charts.json / examples.json as
 * given. Colours are theme tokens (--ova-* in globals.css), so each chart
 * follows light and dark. Each SVG carries a <title> and <desc>.
 */
import type {
  Charts,
  ContrastExample,
  Curve,
  Examples,
  LadderRow,
  MethodRow,
  ProgressRow,
  Score,
  StripItem,
  StudyRow,
} from '@/lib/semantic/types';
import { charts, chartKey, examples } from '@/lib/semantic/data';
import { JudgeChart } from './Judge';

const W = 440;

/* -- shared bits ---------------------------------------------------------- */

function Frame({
  title,
  desc,
  h,
  children,
  legend,
}: {
  title: string;
  desc: string;
  h: number;
  children: React.ReactNode;
  legend?: React.ReactNode;
}) {
  return (
    <figure className="ova-chart">
      <svg viewBox={`0 0 ${W} ${h}`} role="img">
        <title>{title}</title>
        <desc>{desc}</desc>
        {children}
      </svg>
      {legend && <div className="ova-legend">{legend}</div>}
    </figure>
  );
}

function Key({ tone, label, dash, dot }: { tone: string; label: string; dash?: boolean; dot?: boolean }) {
  return (
    <span className="ova-key">
      <span
        className={dot ? 'ova-key-dot' : 'ova-key-line'}
        data-dash={dash ? '' : undefined}
        style={{ '--k': `var(--ova-${tone})` } as React.CSSProperties}
        aria-hidden
      />
      {label}
    </span>
  );
}

const pct = (v: number) => `${Math.round(v * 100)} %`;

/** A deterministic jitter in [-1, 1] for dot strips (no Math.random in SSR). */
function jitter(i: number) {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/* -- acceptance curve ----------------------------------------------------- */

function stepPath(c: Curve, x: (v: number) => number, y: (v: number) => number) {
  let d = `M${x(0)},${y(0)}`;
  let prev = { hits: 0, fire: 0 };
  for (const p of c.points) {
    d += ` L${x(p.fire)},${y(prev.hits)} L${x(p.fire)},${y(p.hits)}`;
    prev = p;
  }
  return d;
}

/** Most correct goals kept with no absent object accepted. */
const atZero = (c: Curve) => Math.max(...c.points.filter((p) => p.fire === 0).map((p) => p.hits));

export function AcceptanceCurve({ data }: { data: Charts['acceptance_curve'] }) {
  const h = 270;
  const m = { l: 40, r: 14, t: 14, b: 40 };
  const nNeg = data.proposed.n_neg;
  const nPos = data.proposed.n_pos;
  const x = (v: number) => m.l + (v / nNeg) * (W - m.l - m.r);
  const y = (v: number) => h - m.b - (v / nPos) * (h - m.t - m.b);
  const old0 = atZero(data.old_1dec);
  const new0 = atZero(data.proposed);
  const xt = [0, 5, 10, 15, 20, 25, 30];
  const yt = [0, 20, 40, 60, nPos];
  return (
    <Frame
      h={h}
      title="Correct goals accepted against absent objects accepted"
      desc={`As the acceptance threshold falls, the 1 Dec rule keeps ${old0} of ${nPos} correct goals with no absent object accepted; the 7 Dec gate keeps ${new0}.`}
      legend={
        <>
          <Key tone="old" label="1 Dec rule" dash />
          <Key tone="new" label="7 Dec gate: re-rank + contrast" />
        </>
      }
    >
      <g className="ova-axis">
        {yt.map((t) => (
          <g key={`y${t}`}>
            <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} className="ova-grid" />
            <text x={m.l - 6} y={y(t) + 3.5} textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {xt.map((t) => (
          <text key={`x${t}`} x={x(t)} y={h - m.b + 15} textAnchor="middle">
            {t}
          </text>
        ))}
        <text x={(m.l + W - m.r) / 2} y={h - 6} textAnchor="middle" className="ova-axis-label">
          absent objects accepted (of {nNeg})
        </text>
        <text x={12} y={(m.t + h - m.b) / 2} textAnchor="middle" className="ova-axis-label" transform={`rotate(-90 12 ${(m.t + h - m.b) / 2})`}>
          correct goals accepted (of {nPos})
        </text>
      </g>
      <path d={stepPath(data.old_1dec, x, y)} className="ova-line" style={{ stroke: 'var(--ova-old)' }} strokeDasharray="5 4" />
      <path d={stepPath(data.proposed, x, y)} className="ova-line" style={{ stroke: 'var(--ova-new)' }} />
      {[
        { v: old0, tone: 'old', label: `${old0} @ 0`, dy: 14 },
        { v: new0, tone: 'new', label: `${new0} @ 0`, dy: -8 },
      ].map((o) => (
        <g key={o.tone}>
          <circle cx={x(0)} cy={y(o.v)} r={4.5} style={{ fill: `var(--ova-${o.tone})` }} className="ova-op" />
          <text x={x(0) + 9} y={y(o.v) + o.dy} className="ova-op-label" style={{ fill: `var(--ova-${o.tone})` }}>
            {o.label}
          </text>
        </g>
      ))}
    </Frame>
  );
}

/* -- scores strip (log axis) ---------------------------------------------- */

const LOG_MIN = 0.001;
const LOG_MAX = 0.6;

export function ScoreStrip({ data }: { data: Charts['scores'] }) {
  const h = 210;
  const m = { l: 116, r: 14, t: 18, b: 36 };
  const zeroX = m.l - 20; // scores of exactly 0 (no OWLv2 box) sit left of the axis
  const x = (v: number) =>
    m.l + ((Math.log10(v) - Math.log10(LOG_MIN)) / (Math.log10(LOG_MAX) - Math.log10(LOG_MIN))) * (W - m.l - m.r);
  const rows: { key: 'old_1dec' | 'proposed'; label: string; t: number }[] = [
    { key: 'old_1dec', label: '1 Dec rule', t: 0.159 },
    { key: 'proposed', label: '7 Dec gate', t: 0.072 },
  ];
  const band = (h - m.t - m.b) / rows.length;
  const tone = (s: Score) => (s.absent ? 'absent' : s.hit ? 'hit' : 'wrong');
  const ticks = [0.001, 0.01, 0.1, 0.5];
  return (
    <Frame
      h={h}
      title="Acceptance score per query, log axis"
      desc="One dot per query for each rule, coloured correct goal, wrong goal or absent object, with each rule's threshold: 0.159 for the 1 Dec rule and 0.072 for the 7 Dec gate, both before the judge."
      legend={
        <>
          <Key tone="hit" label="correct goal" dot />
          <Key tone="wrong" label="wrong goal" dot />
          <Key tone="absent" label="absent object" dot />
        </>
      }
    >
      <g className="ova-axis">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={m.t} y2={h - m.b} className="ova-grid" />
            <text x={x(t)} y={h - m.b + 15} textAnchor="middle">
              {t}
            </text>
          </g>
        ))}
        <text x={zeroX} y={h - m.b + 15} textAnchor="middle">
          0
        </text>
        <text x={(m.l + W - m.r) / 2} y={h - 6} textAnchor="middle" className="ova-axis-label">
          acceptance score (log)
        </text>
      </g>
      {rows.map((r, ri) => {
        const cy = m.t + band * ri + band / 2;
        return (
          <g key={r.key}>
            <text x={8} y={cy + 4} className="ova-row-label">
              {r.label}
            </text>
            <line x1={x(r.t)} x2={x(r.t)} y1={cy - band / 2 + 4} y2={cy + band / 2 - 4} className="ova-threshold" />
            <text x={x(r.t) + 4} y={cy - band / 2 + 13} className="ova-threshold-label">
              {r.t}
            </text>
            {data[r.key].map((s, i) => (
              <circle
                key={i}
                cx={s.s > 0 ? x(Math.max(LOG_MIN, s.s)) : zeroX + jitter(i + 7) * 5}
                cy={cy + jitter(i + ri * 101) * (band / 2 - 10)}
                r={3.4}
                className="ova-dot"
                style={{ fill: `var(--ova-${tone(s)})` }}
              >
                <title>{`${s.text} (${s.scene}${s.absent ? ', absent' : ''}): ${s.s}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
    </Frame>
  );
}

/* -- vocabulary contrast: one example per query --------------------------- */

export function ContrastBars({ data }: { data: ContrastExample[] }) {
  return (
    <div className="ova-chart ova-contrast-grid">
      {data.map((ex) => (
        <ContrastExampleBars key={ex.query} ex={ex} />
      ))}
      <div className="ova-legend">
        <Key tone="new" label="the phrase" dot />
        <Key tone="old" label="vocabulary (COCO)" dot />
        <Key tone="faint" label="synonym, ignored" dot />
      </div>
    </div>
  );
}

function ContrastExampleBars({ ex }: { ex: ContrastExample }) {
  const rows = [
    { label: `“${ex.query}”`, logit: ex.query_logit, kind: 'query' as const },
    ...ex.top_vocab.map((v) => ({ label: v.label, logit: v.logit, kind: v.synonym_ignored ? ('syn' as const) : ('vocab' as const) })),
  ];
  const lo = Math.min(-5, ...rows.map((r) => r.logit));
  const hi = Math.max(2, ...rows.map((r) => r.logit));
  const w = 200;
  const m = { l: 82, r: 40 };
  const rowH = 15;
  const h = rows.length * rowH + 8;
  const x = (v: number) => m.l + ((v - lo) / (hi - lo)) * (w - m.l - m.r);
  return (
    <figure className="ova-contrast">
      <figcaption>
        <span className="font-medium">“{ex.query}”</span>
        <span className="ova-verdict" data-ok={ex.accepted ? '' : undefined}>
          {ex.accepted ? 'accepted' : 'rejected'}
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} role="img">
        <title>{`Logits for “${ex.query}” on one box`}</title>
        <desc>{`The phrase's logit ${ex.query_logit} against the top vocabulary logits on the same box (${ex.scene}, frame ${ex.frame}); contrast ${ex.candidate_contrast}, accept score ${ex.accept_score} against ${ex.threshold}.`}</desc>
        <line x1={x(0)} x2={x(0)} y1={2} y2={h - 4} className="ova-zero" />
        {rows.map((r, i) => {
          const y = 6 + i * rowH;
          const a = x(Math.min(0, r.logit));
          const b = x(Math.max(0, r.logit));
          return (
            <g key={r.label + i} className="ova-axis">
              <text x={m.l - 5} y={y + 8.5} textAnchor="end" className={r.kind === 'query' ? 'ova-strong' : undefined}>
                {r.label}
              </text>
              <rect
                x={a}
                y={y + 1}
                width={Math.max(1, b - a)}
                height={rowH - 5}
                rx={2}
                style={{ fill: r.kind === 'query' ? 'var(--ova-new)' : r.kind === 'syn' ? 'var(--ova-faint)' : 'var(--ova-old)' }}
              />
              <text x={w - 2} y={y + 8.5} textAnchor="end" className="ova-num">
                {r.logit}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="ova-contrast-foot">
        c = {ex.candidate_contrast} · a = {ex.accept_score} vs {ex.threshold}
      </p>
    </figure>
  );
}

/* -- contrast strip ------------------------------------------------------- */

export function ContrastStrip({ data }: { data: StripItem[] }) {
  const h = 170;
  const m = { l: 92, r: 14, t: 10, b: 34 };
  const vals = data.map((d) => d.contrast);
  const lo = Math.floor(Math.min(...vals));
  const hi = Math.ceil(Math.max(...vals));
  const x = (v: number) => m.l + ((v - lo) / (hi - lo)) * (W - m.l - m.r);
  const groups: { label: string; tone: string; keep: (d: StripItem) => boolean }[] = [
    { label: 'correct goals', tone: 'hit', keep: (d) => !d.absent && d.hit },
    { label: 'wrong goals', tone: 'wrong', keep: (d) => !d.absent && !d.hit },
    { label: 'absent objects', tone: 'absent', keep: (d) => d.absent },
  ];
  const band = (h - m.t - m.b) / groups.length;
  const ticks: number[] = [];
  for (let t = lo; t <= hi; t++) ticks.push(t);
  return (
    <Frame
      h={h}
      title="Vocabulary contrast c per query"
      desc="The contrast c of each query's chosen box, for correct goals, wrong goals and absent objects."
    >
      <g className="ova-axis">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={m.t} y2={h - m.b} className={t === 0 ? 'ova-zero' : 'ova-grid'} />
            <text x={x(t)} y={h - m.b + 14} textAnchor="middle">
              {t}
            </text>
          </g>
        ))}
        <text x={(m.l + W - m.r) / 2} y={h - 4} textAnchor="middle" className="ova-axis-label">
          contrast c (phrase logit minus best other name)
        </text>
      </g>
      {groups.map((g, gi) => {
        const cy = m.t + band * gi + band / 2;
        const items = data.filter(g.keep);
        return (
          <g key={g.label}>
            <text x={8} y={cy + 4} className="ova-row-label">
              {g.label} ({items.length})
            </text>
            {items.map((d, i) => (
              <circle key={d.text + i} cx={x(d.contrast)} cy={cy + jitter(i + gi * 53) * (band / 2 - 7)} r={3.2} className="ova-dot" style={{ fill: `var(--ova-${g.tone})` }}>
                <title>{`${d.text} (${d.scene}): ${d.contrast}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
    </Frame>
  );
}

/* -- re-rank: the hose reel's candidates ---------------------------------- */

export function RerankBars({ data }: { data: Examples['rerank_hosereel'] }) {
  const cols: { key: 'cluster_score' | 'owl' | 'prod'; label: string }[] = [
    { key: 'cluster_score', label: 'cluster score S' },
    { key: 'owl', label: 'OWLv2 o' },
    { key: 'prod', label: 'product' },
  ];
  const chosen = data.verify.chosen_relevancy_rank;
  return (
    <figure className="ova-chart">
      <table className="ova-table ova-rerank">
        <caption className="sr-only">
          Candidates for “{data.query}” ({data.scene}): cluster score, OWLv2 score and their product. The product picks relevancy rank {chosen}.
        </caption>
        <thead>
          <tr>
            <th scope="col">relevancy rank</th>
            {cols.map((c) => (
              <th key={c.key} scope="col">
                {c.label}
              </th>
            ))}
            <th scope="col">contrast</th>
          </tr>
        </thead>
        <tbody>
          {data.candidates.map((c) => (
            <tr key={c.relevancy_rank} data-on={c.relevancy_rank === chosen ? '' : undefined}>
              <th scope="row">
                #{c.relevancy_rank}
                {c.relevancy_rank === chosen && <span className="ova-chosen">chosen</span>}
              </th>
              {cols.map((col) => {
                const max = Math.max(...data.candidates.map((d) => d[col.key]));
                return (
                  <td key={col.key}>
                    <span className="ova-cell-bar" style={{ '--w': `${(c[col.key] / max) * 100}%` } as React.CSSProperties} data-tone={col.key === 'prod' ? 'new' : 'old'} />
                    <span className="ova-num">{c[col.key]}</span>
                  </td>
                );
              })}
              <td className="ova-num">{c.contrast}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ova-chart-foot">
        β = {data.beta} · {data.verify.model} · accept score {data.verify.accept_score} vs {data.verify.threshold} ·{' '}
        {data.verify.accepted ? 'accepted' : 'rejected'} in {data.verify.ms} ms
      </p>
    </figure>
  );
}

/* -- the ladder: grouped bars --------------------------------------------- */

export function LadderBars({ data, nPos }: { data: LadderRow[]; nPos: number }) {
  const h = 250;
  const m = { l: 34, r: 10, t: 22, b: 30 };
  const series: { key: string; label: string; tone: string; v: (r: LadderRow) => number; note?: (r: LadderRow) => string }[] = [
    { key: 'goals', label: 'right goals', tone: 'old', v: (r) => r.goals },
    { key: 'zero', label: 'accepted at 0 absents', tone: 'new', v: (r) => r.hits_at_0_absent },
    {
      key: 'loso',
      label: 'leave-one-scene-out',
      tone: 'loso',
      v: (r) => r.loso.hits,
      note: (r) => (r.loso.fire ? `${r.loso.fire} absent` : ''),
    },
  ];
  const y = (v: number) => h - m.b - (v / nPos) * (h - m.t - m.b);
  const gw = (W - m.l - m.r) / data.length;
  const bw = Math.min(26, (gw - 18) / series.length);
  return (
    <Frame
      h={h}
      title="Each step's effect, out of 67 present queries"
      desc={data
        .map((r, i) => `Step ${i + 1}, ${r.step}: ${r.goals} right goals, ${r.hits_at_0_absent} accepted at 0 absents, ${r.loso.hits} leave-one-scene-out with ${r.loso.fire} absent accepted.`)
        .join(' ')}
      legend={series.map((s) => (
        <Key key={s.key} tone={s.tone} label={s.label} dot />
      ))}
    >
      <g className="ova-axis">
        {[0, 20, 40, 60].map((t) => (
          <g key={t}>
            <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} className="ova-grid" />
            <text x={m.l - 6} y={y(t) + 3.5} textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        <line x1={m.l} x2={W - m.r} y1={y(nPos)} y2={y(nPos)} className="ova-threshold" />
        <text x={W - m.r} y={y(nPos) - 4} textAnchor="end" className="ova-threshold-label">
          {nPos} present
        </text>
      </g>
      {data.map((r, gi) => {
        const gx = m.l + gi * gw + (gw - bw * series.length - 4 * (series.length - 1)) / 2;
        return (
          <g key={r.step}>
            {series.map((s, si) => {
              const v = s.v(r);
              const bx = gx + si * (bw + 4);
              return (
                <g key={s.key}>
                  <rect x={bx} y={y(v)} width={bw} height={y(0) - y(v)} rx={2} style={{ fill: `var(--ova-${s.tone})` }} />
                  <text x={bx + bw / 2} y={y(v) - 4} textAnchor="middle" className="ova-num">
                    {v}
                  </text>
                </g>
              );
            })}
            <text x={m.l + gi * gw + gw / 2} y={h - m.b + 16} textAnchor="middle" className="ova-axis ova-step-no">
              {gi + 1}
            </text>
          </g>
        );
      })}
    </Frame>
  );
}

/** The ladder's step names, numbered to match the bars. */
export function LadderKey({ data }: { data: LadderRow[] }) {
  return (
    <ol className="ova-ladder-key">
      {data.map((r, i) => (
        <li key={r.step}>
          <span className="ova-step-badge">{i + 1}</span>
          <span>
            {r.step}
            <span className="ova-muted">
              {' '}
              · threshold {r.threshold} · AUC {r.hit_auc}
              {r.loso.fire ? ` · LOSO lets ${r.loso.fire} absent through` : ''}
              {r.at_threshold.wrong ? ` · ${r.at_threshold.wrong} wrong goal accepted` : ''}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/* -- methods: a compact table with inline bars ---------------------------- */

export function MethodsTable({ data }: { data: MethodRow[] }) {
  return (
    <figure className="ova-chart">
      <div className="ova-table-scroll thin-scrollbar">
        <table className="ova-table">
          <caption className="sr-only">Feature methods under the same acceptance gate, out of 67 present and 31 absent queries.</caption>
          <thead>
            <tr>
              <th scope="col">method</th>
              <th scope="col">right goals</th>
              <th scope="col">accepted at 0 absents</th>
              <th scope="col">hit AUC</th>
              <th scope="col">leave-one-scene-out</th>
            </tr>
          </thead>
          <tbody>
            {data.map((r, i) => (
              <tr key={r.method} data-on={i === 0 ? '' : undefined}>
                <th scope="row">{r.method}</th>
                <td>
                  <span className="ova-cell-bar" style={{ '--w': `${(r.goals / r.n_pos) * 100}%` } as React.CSSProperties} data-tone="old" />
                  <span className="ova-num">
                    {r.goals} / {r.n_pos}
                  </span>
                </td>
                <td>
                  <span className="ova-cell-bar" style={{ '--w': `${(r.hits_at_0_absent / r.n_pos) * 100}%` } as React.CSSProperties} data-tone="new" />
                  <span className="ova-num">{r.hits_at_0_absent}</span>
                </td>
                <td className="ova-num">{r.hit_auc}</td>
                <td className="ova-num">
                  {r.loso.hits} · {r.loso.fire} absent
                  {r.loso.wrong ? ` · ${r.loso.wrong} wrong` : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/* -- held-out sets: 100 % stacked bars ----------------------------------- */

const pctOf = (k: number, n: number) => `${Math.round((k / n) * 100)} %`;

/** pool4 was scored twice, without and with the judge: its two rows are drawn as a pair. */
const pairOf = (set: string) => (/, without the judge/.test(set) ? 'a' : /, with the judge/.test(set) ? 'b' : undefined);

export function HeldoutBars({ data }: { data: Charts['heldout'] }) {
  return (
    <figure className="ova-chart">
      <ul className="ova-stack" aria-label="Where each phrase ends, per set">
        {data.rows.map((r) => {
          const tuned = r.split.startsWith('dev');
          const seg = [
            { k: 'right', v: r.right, label: 'right object' },
            { k: 'wrong', v: r.wrong, label: 'wrong object' },
            { k: 'none', v: r.not_found, label: 'not found' },
          ];
          return (
            <li key={r.set} data-tuned={tuned ? '' : undefined} data-pair={pairOf(r.set)}>
              <p className="ova-stack-head">
                <span>
                  {r.set}
                  <span className="ova-tag" data-tone={tuned ? 'tuned' : 'held'}>
                    {tuned ? 'tuned on' : 'held out'}
                  </span>
                </span>
                <span className="ova-num">
                  {pctOf(r.right, r.n)} · {r.right} / {r.n}
                </span>
              </p>
              <p
                className="ova-stack-bar"
                role="img"
                aria-label={`${r.set}: ${r.right} right, ${r.wrong} wrong, ${r.not_found} not found, of ${r.n}`}
              >
                {seg.map((g) =>
                  g.v > 0 ? (
                    <span key={g.k} data-k={g.k} style={{ '--w': `${(g.v / r.n) * 100}%` } as React.CSSProperties} title={`${g.label}: ${g.v} of ${r.n}`} />
                  ) : null,
                )}
              </p>
              <p className="ova-stack-sub">
                {r.split}
                {r.wrong > 0 && ` · ${r.wrong} wrong`} · {r.not_found} not found
              </p>
            </li>
          );
        })}
      </ul>
      <div className="ova-legend">
        <Key tone="hit" label="right object" dot />
        <Key tone="wrong" label="wrong object" dot />
        <Key tone="none" label="not found" dot />
      </div>
      <p className="ova-chart-note">{data.note}</p>
    </figure>
  );
}

/* -- absent objects accepted: false-accept rates --------------------------- */

export function AbsentRates({ data }: { data: Charts['absent_rates'] }) {
  const max = Math.max(...data.rows.map((r) => r.accepted / r.n));
  const top = Math.ceil((max * 100) / 5) * 5 || 5; // axis end, in %, a multiple of 5
  return (
    <figure className="ova-chart">
      <ul className="ova-hbars" aria-label="Absent phrases accepted by mistake, per set">
        {data.rows.map((r) => (
          <li key={r.set} data-pair={pairOf(r.set)}>
            <p className="ova-stack-head">
              <span>
                {r.set}
                <span className="ova-tag" data-tone={r.split === 'dev' ? 'tuned' : 'held'}>
                  {r.split === 'dev' ? 'development' : 'held out'}
                </span>
              </span>
              <span className="ova-num">
                {((r.accepted / r.n) * 100).toFixed(1)} % · {r.accepted} / {r.n}
              </span>
            </p>
            <p className="ova-hbar-track" role="img" aria-label={`${r.accepted} of ${r.n} accepted`}>
              <span style={{ '--w': `${((r.accepted / r.n) * 100 * 100) / top}%` } as React.CSSProperties} />
            </p>
            <p className="ova-stack-sub">accepted: {r.examples.join(' · ')}</p>
          </li>
        ))}
      </ul>
      <p className="ova-hbar-axis ova-num" aria-hidden>
        <span>0 %</span>
        <span>{top} %</span>
      </p>
      <p className="ova-chart-note">{data.note}</p>
      <div className="ova-table-scroll thin-scrollbar">
        <table className="ova-table ova-table-foot">
          <caption>The threshold trade-off on development, before the judge (67 present, 139 absent)</caption>
          <thead>
            <tr>
              <th scope="col">threshold</th>
              <th scope="col">right goals</th>
              <th scope="col">absents accepted</th>
              <th scope="col">note</th>
            </tr>
          </thead>
          <tbody>
            {data.threshold_tradeoff.map((t) => (
              <tr key={t.threshold}>
                <th scope="row" className="ova-num">
                  {t.threshold}
                </th>
                <td className="ova-num">{t.dev_right}</td>
                <td className="ova-num">{t.dev_absents}</td>
                <td>{t.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/* -- studies: an honest log ------------------------------------------------ */

const shortDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function StudiesLog({ data, note }: { data: StudyRow[]; note: string }) {
  return (
    <figure className="ova-chart">
      <ol className="ova-studies">
        {data.map((s) => (
          <li key={s.date + s.idea} data-adopted={s.adopted ? '' : undefined}>
            <time dateTime={s.date} className="ova-num">
              {shortDate(s.date)}
            </time>
            <div>
              <p className="ova-study-idea">
                {s.idea}{' '}
                <span className="ova-tag" data-tone={s.adopted ? 'held' : 'no'}>
                  {s.adopted ? 'adopted' : 'not adopted'}
                </span>
              </p>
              <p className="ova-study-result">{s.result}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="ova-chart-note">{note}</p>
    </figure>
  );
}

/* -- trajectory ----------------------------------------------------------- */

export function Trajectory({ data, note }: { data: ProgressRow[]; note: string }) {
  const h = 262;
  const m = { l: 40, r: 26, t: 44, b: 52 };
  const x = (i: number) => m.l + 14 + (i / (data.length - 1)) * (W - m.l - m.r - 28);
  const y = (v: number) => h - m.b - v * (h - m.t - m.b);
  const series: { key: keyof ProgressRow; label: string; tone: string }[] = [
    { key: 'goal_rate', label: 'right-goal rate', tone: 'old' },
    { key: 'accepted_rate_at_0_absent', label: 'accepted with 0 absents', tone: 'new' },
  ];
  return (
    <Frame
      h={h}
      title="Trajectory of the project"
      desc={`${note}. ${data.map((r) => `${r.date}, ${r.label} (${r.set}): right goals ${pct(r.goal_rate)}, accepted at 0 absents ${pct(r.accepted_rate_at_0_absent)}.`).join(' ')}`}
      legend={series.map((s) => (
        <Key key={s.key} tone={s.tone} label={s.label} dot />
      ))}
    >
      <g className="ova-axis">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} className="ova-grid" />
            <text x={m.l - 6} y={y(t) + 3.5} textAnchor="end">
              {Math.round(t * 100)}%
            </text>
          </g>
        ))}
        {data.map((r, i) => (
          <g key={i}>
            <text x={x(i)} y={h - m.b + 15} textAnchor="middle">
              {r.date.slice(5)}
            </text>
            <text x={x(i)} y={h - m.b + 28} textAnchor="middle" className="ova-axis-label">
              {r.set.split(' (')[0].replace(' present', '').replace(' absent', '')}
            </text>
          </g>
        ))}
      </g>
      {series.map((s) => (
        <g key={s.key}>
          <path
            d={data.map((r, i) => `${i ? 'L' : 'M'}${x(i)},${y(r[s.key] as number)}`).join(' ')}
            className="ova-line"
            style={{ stroke: `var(--ova-${s.tone})` }}
            strokeDasharray="1 5"
          />
          {data.map((r, i) => (
            <g key={i}>
              <circle cx={x(i)} cy={y(r[s.key] as number)} r={4} style={{ fill: `var(--ova-${s.tone})` }} className="ova-op" />
              <text x={x(i)} y={y(r[s.key] as number) + (s.tone === 'new' ? 15 : -8)} textAnchor="middle" className="ova-num">
                {pct(r[s.key] as number)}
              </text>
            </g>
          ))}
        </g>
      ))}
      <text x={m.l} y={12} className="ova-note">
        {note}
      </text>
      <text x={m.l} y={h - 4} className="ova-axis-label">
        query set: present / absent
      </text>
    </Frame>
  );
}

/** The trajectory's rows in words, under the chart. */
export function TrajectoryKey({ data }: { data: ProgressRow[] }) {
  return (
    <ol className="ova-ladder-key">
      {data.map((r, i) => (
        <li key={i}>
          <span className="ova-step-badge">{r.date.slice(5)}</span>
          <span>
            {r.label}
            <span className="ova-muted"> · {r.set}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/* -- dispatch by the bundle's `file#key` reference ------------------------ */

export function ChartFor({ refPath }: { refPath: string }) {
  switch (chartKey(refPath)) {
    case 'charts#acceptance_curve':
      return <AcceptanceCurve data={charts.acceptance_curve} />;
    case 'charts#scores':
      return <ScoreStrip data={charts.scores} />;
    case 'charts#contrast_strip':
      return <ContrastStrip data={charts.contrast_strip} />;
    case 'charts#ladder':
      return (
        <>
          <LadderBars data={charts.ladder} nPos={charts.acceptance_curve.proposed.n_pos} />
          <LadderKey data={charts.ladder} />
        </>
      );
    case 'charts#methods':
      return <MethodsTable data={charts.methods} />;
    case 'charts#progress':
      return (
        <>
          <Trajectory data={charts.progress} note={charts.progress_note} />
          <TrajectoryKey data={charts.progress} />
        </>
      );
    case 'charts#heldout':
      return <HeldoutBars data={charts.heldout} />;
    case 'charts#absent_rates':
      return <AbsentRates data={charts.absent_rates} />;
    case 'charts#studies':
      return <StudiesLog data={charts.studies} note={charts.studies_note} />;
    case 'judge#points':
      return <JudgeChart />;
    case 'examples#contrast':
      return <ContrastBars data={examples.contrast} />;
    case 'examples#rerank_hosereel':
      return <RerankBars data={examples.rerank_hosereel} />;
    default:
      return null;
  }
}

