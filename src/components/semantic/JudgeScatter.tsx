'use client';

import { useState } from 'react';

export type JudgeDot = {
  text: string;
  scene: string;
  kind: 'right' | 'wrong' | 'absent';
  a: number;
  p: number;
  before: boolean;
  after: boolean;
};
type Counts = { right: number; wrong: number; absent: number };

const W = 440;
const H = 330;
const M = { l: 44, r: 12, t: 28, b: 42 };
const LO = Math.log10(0.0001);
const HI = Math.log10(0.6);
const ZERO = M.l + 9; // scores of exactly 0 sit left of the log axis
const X0 = M.l + 24;
// Rounded, so the server's and the browser's Math.log10 print the same markup.
const px = (v: number) => Math.round(v * 100) / 100;
const x = (v: number) => px(v > 0 ? X0 + ((Math.log10(Math.max(v, 0.0001)) - LO) / (HI - LO)) * (W - M.r - X0) : ZERO);
const y = (p: number) => px(M.t + (1 - p) * (H - M.t - M.b));
const TONE = { right: 'hit', wrong: 'wrong', absent: 'absent' } as const;
const NAME = { right: 'right object', wrong: 'wrong object', absent: 'not in the room' } as const;
const KINDS = ['right', 'wrong', 'absent'] as const;

/**
 * The held-out phrases on the judge's two axes: the older gate's score
 * against P(yes). The toggle fills the phrases each rule accepts: right of
 * the vertical line without the judge, above the curve with it.
 */
export function JudgeScatter({
  dots,
  left,
  n,
  thresholds,
  counts,
  totals,
}: {
  dots: JudgeDot[];
  left: number;
  n: number;
  thresholds: { without_judge: number; with_judge: number };
  counts: { accepted_before: Counts; accepted: Counts };
  totals: { present: number; absent: number };
}) {
  const [judge, setJudge] = useState(true);
  const c = judge ? counts.accepted : counts.accepted_before;
  const k = thresholds.with_judge;
  const curve = Array.from({ length: 61 }, (_, i) => {
    const a = 10 ** (Math.log10(k) + ((HI - Math.log10(k)) * i) / 60);
    return `${i ? 'L' : 'M'}${x(a).toFixed(1)} ${y(k / a).toFixed(1)}`;
  }).join('');
  const xt = thresholds.without_judge;
  return (
    <figure className="ova-chart ova-judge-chart">
      <div className="sv-seg" role="group" aria-label="Accepted by">
        <button type="button" aria-pressed={!judge} onClick={() => setJudge(false)}>
          Without the judge
        </button>
        <button type="button" aria-pressed={judge} onClick={() => setJudge(true)}>
          With the judge
        </button>
      </div>
      <p className="ova-judge-count" aria-live="polite">
        Accepted: <strong data-k="right">{c.right}</strong> right and <strong data-k="wrong">{c.wrong}</strong> wrong of {totals.present} present,{' '}
        <strong data-k="wrong">{c.absent}</strong> of {totals.absent} absent
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`The older gate's score against the judge's P(yes) for ${dots.length} held-out phrases, with both acceptance rules`}>
        <g className="ova-axis">
          {[0, 0.25, 0.5, 0.75, 1].map((p) => (
            <g key={p}>
              <line x1={M.l} x2={W - M.r} y1={y(p)} y2={y(p)} className="ova-grid" />
              <text x={M.l - 6} y={y(p) + 3.5} textAnchor="end">
                {p}
              </text>
            </g>
          ))}
          <text x={ZERO} y={H - M.b + 17} textAnchor="middle">
            0
          </text>
          {[0.001, 0.01, 0.1, 0.5].map((v) => (
            <text key={v} x={x(v)} y={H - M.b + 17} textAnchor="middle">
              {v}
            </text>
          ))}
          <text x={(X0 + W - M.r) / 2} y={H - 6} textAnchor="middle" className="ova-axis-label">
            accept score a, without the judge (log)
          </text>
          <text x={10} y={(M.t + H - M.b) / 2} textAnchor="middle" className="ova-axis-label" transform={`rotate(-90 10 ${(M.t + H - M.b) / 2})`}>
            judge&rsquo;s P(yes)
          </text>
        </g>
        <line x1={x(xt)} x2={x(xt)} y1={M.t - 4} y2={H - M.b} className="ova-judge-rule" data-on={!judge ? '' : undefined} />
        <path d={curve} className="ova-judge-rule" data-on={judge ? '' : undefined} />
        {/* accepted ones last, on top */}
        {[false, true].map((pass) =>
          dots.map((d, i) => {
            const on = judge ? d.after : d.before;
            if (on !== pass) return null;
            return (
              <circle
                key={i}
                cx={x(d.a)}
                cy={y(d.p)}
                r={on ? 4 : 2.8}
                className="ova-judge-dot"
                data-on={on ? '' : undefined}
                data-mistake={on && d.kind === 'absent' ? '' : undefined}
                style={{ ['--k' as string]: `var(--ova-${TONE[d.kind]})` }}
              >
                <title>{`“${d.text}” (${d.scene}), ${NAME[d.kind]}: a = ${d.a}, P(yes) = ${d.p}, ${on ? 'accepted' : 'not found'}`}</title>
              </circle>
            );
          }),
        )}
        <text x={x(xt) - 2} y={M.t - 14} className="ova-threshold-label">
          a = {xt}
        </text>
        <text x={x(k) + 2} y={M.t - 14} textAnchor="end" className="ova-threshold-label">
          a · j = {k}
        </text>
      </svg>
      <div className="ova-legend">
        {KINDS.map((kind) => (
          <span key={kind} className="ova-key">
            <span className="ova-key-dot" style={{ ['--k' as string]: `var(--ova-${TONE[kind]})` }} aria-hidden />
            {NAME[kind]}
          </span>
        ))}
        <span>filled: accepted; red ring: an absent phrase accepted by mistake</span>
      </div>
      <p className="ova-chart-note">
        {dots.length} of the {n} held-out phrases (pool4). The other {left} are left out because the search found no candidate to judge; they end as
        &ldquo;not found&rdquo;. P(yes) is drawn for every candidate, although in use the judge is only asked when a reaches {k}.
      </p>
    </figure>
  );
}
