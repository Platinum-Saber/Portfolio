import { Equations } from '@/components/semantic/BlockArticle';
import { COHORTS, betaLoss, chapter, citedIn, content, coverage, flights, IMG_BASE, mediaUrl, metrics, papers, seconds, videos } from '@/lib/svnet/data';
import type { Chapter, CohortId, OffBy, PilotId } from '@/lib/svnet/types';
import { NetworkDiagram } from './NetworkDiagram';
import { CoverageStage, Replay } from './Stages';
import { FlightVideo, HeroVideo, SyncedPair, type Clip, type Readout } from './Videos';

/* -- helpers ---------------------------------------------------------------- */

const tone = (id: PilotId) => `var(--sv-${id})`;
const LABEL: Record<PilotId, string> = {
  expert: flights.pilots.expert.label,
  p4_smoke: metrics.cohorts.p4_smoke.label,
  p4_wide: metrics.cohorts.p4_wide.label,
  p4_beta_wide: metrics.cohorts.p4_beta_wide.label,
};
const DURATION = flights.t[flights.t.length - 1];

function clip(name: string, label: string, alt: string): Clip {
  const v = videos[name];
  return { src: mediaUrl(v.src), poster: mediaUrl(v.poster), label, alt };
}

/** Metres, as many decimals as the size needs (the bundle's values, rounded for reading). */
function m(v: number): string {
  if (v >= 10) return `${v.toFixed(1)} m`;
  if (v >= 0.1) return `${v.toFixed(2)} m`;
  return `${v.toFixed(3)} m`;
}
const pct = (f: number) => `${(f * 100).toFixed(1).replace(/\.0$/, '')} %`;
const int = (n: number) => n.toLocaleString('en-GB');

function readout(id: CohortId): Readout {
  const off: OffBy = metrics.cohorts[id].flight.first_time_off_by_s;
  const marks: Readout['marks'] = [];
  if (off['0.5'] !== null) marks.push({ at: off['0.5'], label: `0.5 m at ${off['0.5']} s` });
  if (off['1.0'] !== null) marks.push({ at: off['1.0'], label: `1 m at ${off['1.0']} s` });
  return { err: flights.pilots[id].err_m, dt: flights.dt_s, colour: tone(id), marks };
}

/** A chapter's words: kicker, title, summary, details, numbers and the papers it leans on. */
function ChapterText({ c, wide }: { c: Chapter; wide?: boolean }) {
  return (
    <div className={wide ? 'sv-text sv-text-wide' : 'sv-text'}>
      {c.kicker && <p className="ova-eyebrow">{c.kicker}</p>}
      <h2 id={`${c.id}-h`} className="ova-h2">
        <a href={`#${c.id}`} className="sv-anchor">
          {c.title}
        </a>
      </h2>
      {c.summary && <p className="sv-summary">{c.summary}</p>}
      {c.detail && (
        <ul className="ova-points">
          {c.detail.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      {c.numbers && (
        <dl className="ova-stats">
          {c.numbers.map((n) => (
            <div key={n.k} className="ova-stat">
              <dd>{n.v}</dd>
              <dt>{n.k}</dt>
            </div>
          ))}
        </dl>
      )}
      {c.papers && c.papers.length > 0 && (
        <p className="sv-cites">
          <span className="ova-faint">Papers: </span>
          {c.papers.map((id, i) => (
            <span key={id}>
              {i > 0 && ', '}
              <a href={`#paper-${id}`}>{papers.find((p) => p.id === id)?.title.split(':')[0] ?? id}</a>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

function Section({ c, children, layout = 'split' }: { c: Chapter; children?: React.ReactNode; layout?: 'split' | 'stack' }) {
  return (
    <section id={c.id} className="sv-chapter ova-wrap" data-layout={layout} aria-labelledby={`${c.id}-h`}>
      <ChapterText c={c} wide={layout === 'stack'} />
      {children}
    </section>
  );
}

/* -- hero and the honesty notes --------------------------------------------- */

export function Hero() {
  const { intro } = content;
  return (
    <header className="sv-hero">
      <HeroVideo clip={clip('p4_beta_wide_rgb', '', 'The final student flying the circuit, from its onboard camera')} />
      <div className="sv-hero-shade" aria-hidden />
      <div className="sv-hero-inner ova-wrap">
        <p className="ova-eyebrow">Final-year project · visuomotor drone policy</p>
        <h1 className="ova-h1 sv-h1">{intro.title}</h1>
        <p className="sv-hero-sub">{intro.subtitle}</p>
        <dl className="ova-headline sv-headline">
          {intro.headline_numbers.map((n) => (
            <div key={n.k}>
              <dd>
                {n.v}
                <span className="sv-was">
                  <span className="sr-only">, was </span>
                  <span aria-hidden>was </span>
                  <s>{n.was}</s>
                </span>
              </dd>
              <dt>{n.k}</dt>
            </div>
          ))}
        </dl>
        <p className="sv-hero-honesty">{intro.honesty}</p>
        <a href="#setup" className="ova-btn ova-btn-ghost sv-hero-cta">
          Start with the expert <span aria-hidden>↓</span>
        </a>
      </div>
    </header>
  );
}

export function Honesty() {
  return (
    <div className="ova-wrap sv-honesty">
    <aside className="ova-honesty" aria-label="Read the numbers with these in mind">
      <p className="ova-sub">Read the numbers with these in mind</p>
      <ul>
        <li>
          These are single flights, on the course each student was trained on, in simulation. The last student can fly this course; it is
          not yet shown to generalise (other courses, upstream&rsquo;s 10-flight and disturbed-start evaluations, a real drone).
        </li>
        <li>The losses are upstream&rsquo;s logged values, with dropout on. The headline errors come from the flights, not from the losses.</li>
        <li>
          Two error measures. <strong>Per-point</strong>: the distance to the nearest point of the expert&rsquo;s path (the pipeline&rsquo;s
          tracking error; the first two numbers above). <strong>Time-aligned</strong>: the distance to where the expert is at the same moment
          (stricter; the live readouts under each video).
        </li>
        <li>FiGS has no collisions. The first student&rsquo;s 85 m is a drone falling through the floor, not a crash.</li>
        <li>
          histNet, the memory network, still does not predict mass and thrust (R² ≈ 0 where measured). The student flies anyway, because
          commNet carries it.
        </li>
      </ul>
    </aside>
    </div>
  );
}

/* -- the chapters ----------------------------------------------------------- */

export function Setup() {
  const c = chapter('setup');
  return (
    <Section c={c}>
      <SyncedPair
        a={clip('expert_rgb', 'Camera', 'The expert, a model-predictive controller, flying the circuit.')}
        b={clip('expert_depth', 'Depth', 'The expert’s flight as depth.')}
      />
    </Section>
  );
}

export function Network() {
  const c = chapter('network');
  return (
    <Section c={c} layout="stack">
      {c.diagram && <NetworkDiagram blocks={c.diagram.blocks} edges={c.diagram.edges} />}
    </Section>
  );
}

export function Training() {
  const c = chapter('training');
  return (
    <Section c={c} layout="stack">
      {c.steps && (
        <ol className="sv-steps">
          {c.steps.map((s, i) => (
            <li key={s.k}>
              <span className="sv-step-n" aria-hidden>
                {i + 1}
              </span>
              <p className="sv-step-k">{s.k}</p>
              <p className="sv-step-v">{s.v}</p>
            </li>
          ))}
        </ol>
      )}
      {c.equations && (
        <div className="sv-eq">
          <Equations eqs={c.equations} />
        </div>
      )}
    </Section>
  );
}

export function Fail() {
  const c = chapter('fail');
  return (
    <Section c={c}>
      <FlightVideo
        clips={[clip('p4_smoke_rgb', 'Camera', 'The first student’s flight from its onboard camera: it follows the first metres, drifts off and falls through the floor.')]}
        readout={readout('p4_smoke')}
        caption="From about 7.5 s the drone is under the floor: the picture blurs and then shows empty space. The video is not broken; FiGS has no collisions, so the drone keeps falling."
      />
    </Section>
  );
}

export function Wide() {
  const c = chapter('wide');
  return (
    <Section c={c}>
      <FlightVideo
        clips={[clip('p4_wide_rgb', 'Camera', 'The wide-starts student’s flight from its onboard camera: it flies the circuit, high, and overshoots the stop.')]}
        readout={readout('p4_wide')}
      />
    </Section>
  );
}

export function Beta() {
  const c = chapter('beta');
  return (
    <Section c={c}>
      <div>
        <FlightVideo
          clips={[
            clip('p4_beta_wide_rgb', 'Camera', 'The final student’s flight from its onboard camera: the whole circuit, ending in a stop.'),
            clip('p4_beta_wide_depth', 'Depth', 'The final student’s flight as depth.'),
          ]}
          readout={readout('p4_beta_wide')}
        />
        <LossChart />
      </div>
    </Section>
  );
}

export function Coverage() {
  const c = chapter('coverage');
  return (
    <Section c={c}>
      <CoverageHistogram />
      <div className="sv-full">
        <CoverageStage
          labels={{
            narrow: LABEL.p4_smoke,
            wide: LABEL.p4_wide,
            nNarrow: coverage.p4_smoke.rollouts,
            nWide: coverage.p4_wide.rollouts,
          }}
        />
      </div>
    </Section>
  );
}

export function Compare() {
  const c = chapter('compare');
  return (
    <Section c={c} layout="stack">
      <Replay labels={LABEL} duration={DURATION} />
      <CompareTable />
      <details className="sv-details">
        <summary>One onboard frame every 2 s, from each flight</summary>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${IMG_BASE}frames_compare.jpg`}
          width={2240}
          height={720}
          loading="lazy"
          alt="One onboard frame every 2 s from 0 to 12 s for the expert and the three students, one labelled row each"
        />
      </details>
    </Section>
  );
}

export function Cost() {
  const c = chapter('cost');
  return (
    <Section c={c} layout="stack">
      <CostTable />
    </Section>
  );
}

export function Limits() {
  const c = chapter('limits');
  return <Section c={c} layout="stack" />;
}

/* -- charts ----------------------------------------------------------------- */

/** The key chart: the fraction of training states per 5 cm of distance from the path, per cohort, with each p99. */
function CoverageHistogram() {
  const W = 470;
  const H = 250;
  const P = { l: 40, r: 12, t: 14, b: 30 };
  const edges = coverage.p4_smoke.hist.edges_m;
  const xMax = edges[edges.length - 1];
  const yMax = 0.25;
  const x = (v: number) => P.l + (v / xMax) * (W - P.l - P.r);
  const y = (f: number) => P.t + (1 - f / yMax) * (H - P.t - P.b);
  const step = (fr: number[]) =>
    `M${x(0)} ${y(0)}` + fr.map((f, i) => `V${y(f).toFixed(1)}H${x(edges[i + 1]).toFixed(1)}`).join('') + `V${y(0)}Z`;
  return (
    <figure className="ova-chart-block sv-chart">
      <p className="ova-sub">Distance from the path, every training state</p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Histogram of the training states' distance from the expert's path for the three cohorts, with the 99th percentile of each marked">
        {[0, 0.05, 0.1, 0.15, 0.2, 0.25].map((f) => (
          <g key={f}>
            <line x1={P.l} x2={W - P.r} y1={y(f)} y2={y(f)} className="sv-grid" />
            <text x={P.l - 6} y={y(f) + 3} className="sv-tick" textAnchor="end">
              {Math.round(f * 100)} %
            </text>
          </g>
        ))}
        {[0, 0.5, 1, 1.5, 2].map((v) => (
          <text key={v} x={x(v)} y={H - 10} className="sv-tick" textAnchor="middle">
            {v} m
          </text>
        ))}
        <text x={x(edges[edges.length - 2]) + 4} y={H - 10} className="sv-tick" textAnchor="middle">
          ≥ 2.45
        </text>
        {COHORTS.map((id) => {
          const cv = coverage[id];
          const p99 = cv.percentiles_m.p99;
          return (
            <g key={id} style={{ ['--k' as string]: tone(id) }}>
              <path d={step(cv.hist.fraction)} className="sv-hist" />
              <line x1={x(p99)} x2={x(p99)} y1={P.t} y2={H - P.b} className="sv-p99" />
            </g>
          );
        })}
      </svg>
      <ul className="ova-legend">
        {COHORTS.map((id) => (
          <li key={id} className="ova-key" style={{ ['--k' as string]: tone(id) }}>
            <span className="ova-key-line" aria-hidden />
            {LABEL[id]}: p99 {coverage[id].percentiles_m.p99.toFixed(2)} m
            <span className="ova-faint">({int(coverage[id].states)} states)</span>
          </li>
        ))}
        <li className="ova-key" style={{ ['--k' as string]: 'var(--fg-muted)' }}>
          <span className="ova-key-line" data-dash aria-hidden />
          p99: 99 % of states are closer
        </li>
      </ul>
      <p className="ova-chart-note">
        Each line is the share of a cohort&rsquo;s training states in each 5 cm band of distance from where the expert&rsquo;s path is at
        the same moment; the last band holds everything beyond 2.45 m.
      </p>
    </figure>
  );
}

/** The final student's commNet loss (upstream's logged values, dropout on), with the checkpoint it kept. */
function LossChart() {
  const W = 470;
  const H = 170;
  const P = { l: 44, r: 12, t: 12, b: 28 };
  const { train, test } = betaLoss;
  const n = train.length;
  const lo = Math.log10(0.003);
  const hi = Math.log10(0.1);
  const x = (i: number) => P.l + (i / (n - 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (Math.log10(v) - lo) / (hi - lo)) * (H - P.t - P.b);
  const line = (a: number[]) => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const kept = 50;
  return (
    <figure className="ova-chart-block sv-chart">
      <p className="ova-sub">commNet loss, {LABEL.p4_beta_wide}</p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="commNet training and test loss over 300 epochs, log scale, with epoch 50 marked as the kept checkpoint">
        {[0.003, 0.01, 0.03, 0.1].map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} className="sv-grid" />
            <text x={P.l - 6} y={y(v) + 3} className="sv-tick" textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {[0, 100, 200, 300].map((e) => (
          <text key={e} x={x(Math.min(e, n - 1))} y={H - 9} className="sv-tick" textAnchor="middle">
            {e === 0 ? 'epoch 0' : e}
          </text>
        ))}
        <line x1={x(kept)} x2={x(kept)} y1={P.t} y2={H - P.b} className="sv-mark" />
        <text x={x(kept) + 4} y={P.t + 10} className="sv-tick sv-mark-label">
          kept: epoch {kept}
        </text>
        <path d={line(train)} className="sv-loss" style={{ ['--k' as string]: tone('p4_beta_wide') }} />
        <path d={line(test)} className="sv-loss" data-test style={{ ['--k' as string]: tone('p4_beta_wide') }} />
      </svg>
      <ul className="ova-legend">
        <li className="ova-key" style={{ ['--k' as string]: tone('p4_beta_wide') }}>
          <span className="ova-key-line" aria-hidden />
          train
        </li>
        <li className="ova-key" style={{ ['--k' as string]: tone('p4_beta_wide') }}>
          <span className="ova-key-line" data-dash aria-hidden />
          test
        </li>
      </ul>
      <p className="ova-chart-note">{metrics.notes[0]}</p>
    </figure>
  );
}

/* -- tables ----------------------------------------------------------------- */

function bounds(id: CohortId) {
  const b = metrics.cohorts[id].start_bounds;
  return (
    <>
      position ±{b.pos_xy_m} m, height ±{b.pos_z_m} m
      <br />
      velocity ±{b.vel_xy_mps} / ±{b.vel_z_mps} m/s, attitude ±{b.quat}
    </>
  );
}

function CompareTable() {
  const e = metrics.expert;
  return (
    <div className="ova-table-scroll sv-table-wrap">
      <table className="ova-table sv-table">
        <caption className="ova-sub">The expert and the three students, one flight each on the training course</caption>
        <thead>
          <tr>
            <th scope="col">Pilot</th>
            <th scope="col">Start bounds</th>
            <th scope="col" className="ova-num">
              Rollouts
            </th>
            <th scope="col" className="ova-num">
              Samples
            </th>
            <th scope="col" className="ova-num">
              Per-point mean / max
            </th>
            <th scope="col" className="ova-num">
              Within 0.3 m
            </th>
            <th scope="col" className="ova-num">
              Time-aligned max
            </th>
            <th scope="col" className="ova-num">
              End distance to goal
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">
              <span className="sv-dot" style={{ ['--k' as string]: tone('expert') }} aria-hidden />
              {LABEL.expert}
            </th>
            <td className="ova-muted">knows the state</td>
            <td className="ova-num ova-muted">n/a</td>
            <td className="ova-num ova-muted">n/a</td>
            <td className="ova-num ova-muted">n/a</td>
            <td className="ova-num ova-muted">n/a</td>
            <td className="ova-num">{m(e.time_aligned_max_m)}</td>
            <td className="ova-num">{m(e.end_distance_to_goal_m)}</td>
          </tr>
          {COHORTS.map((id) => {
            const c = metrics.cohorts[id];
            const f = c.flight;
            return (
              <tr key={id}>
                <th scope="row">
                  <span className="sv-dot" style={{ ['--k' as string]: tone(id) }} aria-hidden />
                  {c.label}
                </th>
                <td className="sv-bounds">{bounds(id)}</td>
                <td className="ova-num">{int(c.rollouts)}</td>
                <td className="ova-num">{int(c.samples)}</td>
                <td className="ova-num">
                  {m(f.per_point_mean_m)} / {m(f.per_point_max_m)}
                </td>
                <td className="ova-num">{pct(f['per_point_within_0.3m'])}</td>
                <td className="ova-num">{m(f.time_aligned_max_m)}</td>
                <td className="ova-num">{m(f.end_distance_to_goal_m)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ul className="sv-notes">
        {metrics.notes.slice(1).map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </div>
  );
}

const STEPS = ['rollout', 'observe', 'histNet', 'commNet', 'deploy'] as const;
const STEP_LABEL: Record<(typeof STEPS)[number], string> = {
  rollout: 'Rollouts',
  observe: 'Observe',
  histNet: 'histNet',
  commNet: 'commNet',
  deploy: 'Deploy',
};

function hms(s: number): string {
  const h = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = Math.round(s % 60);
  return h ? `${h}h ${mm}m` : `${mm}m ${ss}s`;
}

function CostTable() {
  return (
    <div className="ova-table-scroll sv-table-wrap">
      <table className="ova-table sv-table">
        <caption className="ova-sub">Wall-clock time per step, data and GPU memory, on one 8 GB RTX 2080</caption>
        <thead>
          <tr>
            <th scope="col">Cohort</th>
            {STEPS.map((s) => (
              <th key={s} scope="col" className="ova-num">
                {STEP_LABEL[s]}
              </th>
            ))}
            <th scope="col" className="ova-num">
              All steps
            </th>
            <th scope="col" className="ova-num">
              Rollout data
            </th>
            <th scope="col" className="ova-num">
              commNet peak GPU memory
            </th>
          </tr>
        </thead>
        <tbody>
          {COHORTS.map((id) => {
            const c = metrics.cohorts[id];
            const total = STEPS.reduce((a, s) => a + seconds(c.wallclock[s]), 0);
            return (
              <tr key={id}>
                <th scope="row">
                  <span className="sv-dot" style={{ ['--k' as string]: tone(id) }} aria-hidden />
                  {c.label}
                </th>
                {STEPS.map((s) => (
                  <td key={s} className="ova-num">
                    {c.wallclock[s]}
                  </td>
                ))}
                <td className="ova-num sv-strong">{hms(total)}</td>
                <td className="ova-num">{c.rollout_gb} GB</td>
                <td className="ova-num">{int(c.commNet_peak_vram_mib)} MiB</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="ova-chart-note">&ldquo;All steps&rdquo; is the sum of the five step times in the row.</p>
    </div>
  );
}

/* -- papers, the way back, provenance --------------------------------------- */

export function Papers() {
  return (
    <section id="papers" className="ova-section ova-wrap sv-papers" aria-labelledby="papers-h">
      <p className="ova-eyebrow">References</p>
      <h2 id="papers-h" className="ova-h2">
        The papers it builds on
      </h2>
      <ul className="ova-papers">
        {papers.map((p) => {
          const used = citedIn(p.id);
          return (
            <li key={p.id} id={`paper-${p.id}`} className="ova-paper glass">
              <p className="ova-paper-venue">{p.venue}</p>
              <h3 className="ova-paper-title">
                <a href={p.url} target="_blank" rel="noopener noreferrer">
                  {p.title}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </h3>
              <p className="ova-paper-authors">{p.authors}</p>
              <p className="ova-paper-role">{p.role}</p>
              {used.length > 0 && (
                <p className="ova-paper-blocks">
                  <span className="ova-faint">Used in </span>
                  {used.map((c, i) => (
                    <span key={c.id}>
                      {i > 0 && ', '}
                      <a href={`#${c.id}`}>{c.title}</a>
                    </span>
                  ))}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Provenance() {
  return (
    <footer className="ova-provenance ova-wrap">
      <p>Content: {content.provenance}</p>
      <p>Videos: the simulator&rsquo;s own onboard renders of each flight, 640 × 360 at 20 fps, as the bundle ships them.</p>
      <p>Paper links checked 14 Dec 2026.</p>
    </footer>
  );
}
