import { Equations } from '@/components/semantic/BlockArticle';
import {
  COHORTS,
  betaLoss,
  chapter,
  citedIn,
  content,
  courses,
  coverage,
  flights,
  frame,
  gain,
  hover,
  IMG_BASE,
  loop,
  mediaUrl,
  metrics,
  newChapter,
  offset,
  papers,
  robustness,
  seconds,
  update,
  update30,
  updateChapter,
  videos,
} from '@/lib/svnet/data';
import type { Chapter, CohortId, EvalPilot, HoverRun, LoopTrack, OffBy, PilotId, StudentId, Vec3 } from '@/lib/svnet/types';
import { NetworkDiagram } from './NetworkDiagram';
import { CoursesStage, CoverageStage, LoopStage, Replay } from './Stages';
import { FlightVideo, HeroVideo, PickVideo, SyncedPair, type Clip, type Readout } from './Videos';

/* -- helpers ---------------------------------------------------------------- */

const tone = (id: PilotId) => `var(--sv-${id})`;
const LABEL: Record<PilotId, string> = {
  expert: flights.pilots.expert.label,
  p4_smoke: metrics.cohorts.p4_smoke.label,
  p4_wide: metrics.cohorts.p4_wide.label,
  p4_beta_wide: `${metrics.cohorts.p4_beta_wide.label} (v1)`,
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
type Words = Omit<Chapter, 'steps'>;
function ChapterText({ c, wide, tag }: { c: Words; wide?: boolean; tag?: string }) {
  return (
    <div className={wide ? 'sv-text sv-text-wide' : 'sv-text'}>
      {(c.kicker || tag) && (
        <p className="ova-eyebrow">
          {c.kicker}
          {tag && <span className="sv-vtag">{tag}</span>}
        </p>
      )}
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

function Section({ c, children, layout = 'split', tag }: { c: Words; children?: React.ReactNode; layout?: 'split' | 'stack'; tag?: string }) {
  return (
    <section id={c.id} className="sv-chapter ova-wrap" data-layout={layout} aria-labelledby={`${c.id}-h`}>
      <ChapterText c={c} wide={layout === 'stack'} tag={tag} />
      {children}
    </section>
  );
}

/* -- hero and the honesty notes --------------------------------------------- */

/** The chapters added since the first version, linked from the hero, newest first. */
const NEW = [
  { label: 'New:', chapters: ['sentence', 'legs', 'stay', 'elsewhere'].map((id) => newChapter(id)) },
  { label: 'From 17 Dec:', chapters: ['robust', 'frame', 'dagger', 'courses'].map((id) => updateChapter(id)) },
];

export function Hero() {
  const intro = update30.intro;
  return (
    <header className="sv-hero">
      <HeroVideo clip={clip('p4_beta_wide_rgb', '', 'The student flying the circuit, from its onboard camera')} />
      <div className="sv-hero-shade" aria-hidden />
      <div className="sv-hero-inner ova-wrap">
        <p className="ova-eyebrow">Final-year project · visuomotor drone policy</p>
        <h1 className="ova-h1 sv-h1">{content.intro.title}</h1>
        <p className="sv-hero-sub">{intro.subtitle}</p>
        <dl className="ova-headline sv-headline">
          {intro.headline_numbers.map((n) => (
            <div key={n.k}>
              <dd>
                {n.v}
                {n.vs && (
                  <span className="sv-vs">
                    <span className="sr-only">, compared with </span>
                    <span aria-hidden>vs </span>
                    {n.vs}
                  </span>
                )}
              </dd>
              <dt>{n.k}</dt>
            </div>
          ))}
        </dl>
        <p className="sv-hero-honesty">{intro.honesty}</p>
        <div className="sv-hero-links">
          <a href="#setup" className="ova-btn ova-btn-ghost sv-hero-cta">
            Start with the expert <span aria-hidden>↓</span>
          </a>
          <nav className="sv-hero-navs" aria-label="Added chapters">
            {NEW.map((g) => (
              <p key={g.label} className="sv-hero-new">
                <span className="ova-faint">{g.label}</span>
                {g.chapters.map((c) => (
                  <a key={c.id} href={`#${c.id}`}>
                    {c.kicker}
                  </a>
                ))}
              </p>
            ))}
          </nav>
        </div>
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
          {update30.replace.honesty_bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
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
    <Section c={c} tag="Student v1">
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
      <p className="sv-summary">{update.replace.cost.summary}</p>
      <CourseCostTable />
    </Section>
  );
}

export function Limits() {
  const c = { ...chapter('limits'), detail: update30.replace.limits };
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
        <caption className="ova-sub">The expert and the three students (the last is v1), one flight each on the training course</caption>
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
                  {LABEL[id]}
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
      <p>Content: {update30.replace.provenance}</p>
      <p>Videos: the simulator&rsquo;s own onboard renders of each flight, 640 × 360 at 20 fps, as the bundle ships them.</p>
      <p>Paper links checked 14 Dec 2026.</p>
    </footer>
  );
}

/* -- the 17 Dec chapters ---------------------------------------------------- */

const VNAME: Record<EvalPilot, string> = robustness.pilots;
const SHORT: Record<EvalPilot, string> = { expert: 'Expert', Maverick: 'v1', Maverick_c: 'v2', Maverick_cn: 'v3', Maverick_cnd: 'v4' };
const vtone = (id: EvalPilot) =>
  id === 'expert' ? 'var(--sv-expert)' : id === 'Maverick' ? 'var(--sv-p4_beta_wide)' : id === 'Maverick_c' ? 'var(--sv-v2)' : `var(--sv-${SHORT[id]})`;
const frac = (ok: number, n: number) => `${ok} / ${n}`;

/** A cell coloured from red (none passed) to the accent (all passed). */
function Score({ ok, n }: { ok: number; n: number }) {
  const p = Math.round((ok / n) * 100);
  return (
    <td className="ova-num sv-score" style={{ ['--p' as string]: `${p}%` }}>
      {frac(ok, n)}
    </td>
  );
}

const EVAL_COLS: { method: string; seed: number; head: string; sub: string }[] = [
  { method: 'eval_single', seed: 0, head: 'Clean', sub: '1 flight' },
  { method: 'eval_nominal', seed: 0, head: 'Nominal', sub: 'seed 0' },
  { method: 'eval_nominal', seed: 1, head: 'Nominal', sub: 'seed 1' },
  { method: 'eval_challenged', seed: 0, head: 'Challenged', sub: 'seed 0' },
  { method: 'eval_challenged', seed: 1, head: 'Challenged', sub: 'seed 1' },
  { method: 'eval_extreme', seed: 0, head: 'Extreme', sub: 'seed 0' },
  { method: 'eval_extreme', seed: 1, head: 'Extreme', sub: 'seed 1' },
];

function EvalStrip() {
  const circuit = robustness.courses.circuit;
  const rows: EvalPilot[] = ['expert', 'Maverick', 'Maverick_cn', 'Maverick_cnd'];
  return (
    <div className="ova-table-scroll sv-table-wrap">
      <table className="ova-table sv-table sv-evals">
        <caption className="ova-sub">The circuit, every evaluation: flights that passed / flights flown</caption>
        <thead>
          <tr>
            <th scope="col">Pilot</th>
            {EVAL_COLS.map((col) => (
              <th key={`${col.method}${col.seed}`} scope="col" className="ova-num">
                {col.head}
                <span className="sv-th-sub">{col.sub}</span>
              </th>
            ))}
            <th scope="col" className="ova-num">
              All
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((id) => {
            const total = circuit.totals[id];
            return (
              <tr key={id}>
                <th scope="row">
                  <span className="sv-dot" style={{ ['--k' as string]: vtone(id) }} aria-hidden />
                  {VNAME[id]}
                </th>
                {EVAL_COLS.map((col) => {
                  const r = circuit.evals.find((e) => e.method === col.method && e.seed === col.seed)?.pilots[id];
                  return r ? (
                    <Score key={`${col.method}${col.seed}`} ok={r.ok} n={r.n} />
                  ) : (
                    <td key={`${col.method}${col.seed}`} className="ova-num sv-notrun">
                      not run
                    </td>
                  );
                })}
                <td className="ova-num sv-strong">{total ? frac(total.ok, total.n) : ''}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ul className="sv-notes">
        <li>A flight passes when it {robustness.success_rule.replace(/^ok = /, '')}.</li>
        <li>
          <strong>Clean:</strong> {robustness.methods.eval_single}. <strong>Nominal:</strong> {robustness.methods.eval_nominal}.{' '}
          <strong>Challenged:</strong> {robustness.methods.eval_challenged}. <strong>Extreme:</strong> {robustness.methods.eval_extreme}.
        </li>
        <li>{robustness.notes[0]}</li>
        <li>{robustness.notes[1]}</li>
      </ul>
    </div>
  );
}

const COURSE_NAME: Record<string, string> = { backroom_loop: 'backroom loop', traverse: 'traverse' };
function OffCourse() {
  const ids = Object.keys(robustness.off_course);
  const rows: EvalPilot[] = ['expert', 'Maverick'];
  return (
    <div className="ova-table-scroll sv-table-wrap">
      <table className="ova-table sv-table sv-evals">
        <caption className="ova-sub">The 12 Dec student on three other courses, one clean flight each</caption>
        <thead>
          <tr>
            <th scope="col">Pilot</th>
            {ids.map((k) => (
              <th key={k} scope="col" className="ova-num">
                {COURSE_NAME[k] ?? robustness.courses[k]?.label ?? k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((id) => (
            <tr key={id}>
              <th scope="row">
                <span className="sv-dot" style={{ ['--k' as string]: vtone(id) }} aria-hidden />
                {VNAME[id]}
              </th>
              {ids.map((k) => {
                const r = robustness.off_course[k][id];
                return r ? <Score key={k} ok={r.ok} n={r.n} /> : <td key={k} className="ova-num sv-notrun">not run</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Challenged flight 0 on the circuit, seed 0: the flight in the two videos. */
const noiseExpert = robustness.courses.circuit.evals.find((e) => e.method === 'eval_challenged' && e.seed === 0)?.pilots.expert?.flights?.[0];

export function Robust() {
  const c = updateChapter('robust');
  return (
    <Section c={c} layout="stack">
      <SyncedPair
        a={clip('u_noise_expert', VNAME.expert, 'The expert under 3 m position noise on the circuit.')}
        b={clip('u_noise_student', VNAME.Maverick_cnd, 'Student v4 under the same noise on the circuit.')}
        caption={c.video_caption}
        gone={
          noiseExpert && (
            <>
              <strong>Out of bounds.</strong> The expert has left the scanned room, so there is nothing left to render. It ends this flight{' '}
              {Math.round(noiseExpert.end_m)} m from the goal.
            </>
          )
        }
      />
      <EvalStrip />
      <OffCourse />
    </Section>
  );
}

/* Frame: height over time, coloured by c (one sequential scale, 14 to 50). */

const C_LO = 14;
const C_HI = 50;
const cMix = (c: number) => `color-mix(in oklab, var(--sv-c-hi) ${Math.round(((c - C_LO) / (C_HI - C_LO)) * 100)}%, var(--sv-c-lo))`;

const FW = 320;
const FH = 220;
const FPAD = { l: 30, r: 8, t: 34, b: 22 };
const FTOP = 4; // metres: the chart is clipped here

function FramePanel({ id }: { id: StudentId }) {
  const p = frame.pilots[id];
  if (!p) return null;
  const T = frame.t[frame.t.length - 1];
  const x = (t: number) => FPAD.l + (t / T) * (FW - FPAD.l - FPAD.r);
  const y = (h: number) => FPAD.t + (1 - h / FTOP) * (FH - FPAD.t - FPAD.b);
  const line = (hs: number[]) => hs.map((h, i) => `${i ? 'L' : 'M'}${x(frame.t[i]).toFixed(1)} ${y(h).toFixed(1)}`).join('');
  const clipId = `sv-fclip-${id}`;
  // Lines that leave the top: mark where, and how high they went.
  const exits = p.height_m
    .map((hs, i) => ({ i, at: hs.findIndex((h) => h > FTOP), max: Math.max(...hs) }))
    .filter((e) => e.at >= 0)
    .sort((a, b) => a.at - b.at);
  // Labels close together stack upwards.
  const marks = exits.reduce<{ i: number; max: number; ex: number; level: number; ey: number }[]>((acc, e) => {
    const ex = x(frame.t[e.at]);
    const prev = acc[acc.length - 1];
    const level = prev && ex - prev.ex < 46 ? prev.level + 1 : 0;
    return [...acc, { i: e.i, max: e.max, ex, level, ey: FPAD.t - 6 - level * 11 }];
  }, []);
  // Draw the salient (high c) lines last, on top.
  const order = p.height_m.map((_, i) => i).sort((a, b) => frame.frames[a].c - frame.frames[b].c);
  const label = p.label.replace(/^Student /, '');
  return (
    <figure className="sv-fpanel">
      <figcaption className="sv-fpanel-head">
        <span className="sv-vtag">{SHORT[id]}</span> {label.replace(/^v\d \((.*)\)$/, '$1')}
        <span className="sv-fpanel-score">{frac(p.summary.ok, p.summary.n)} passed</span>
      </figcaption>
      <svg viewBox={`0 0 ${FW} ${FH}`} role="img" aria-label={`${p.label}: height of the ten nominal cart flights over ${T} s; ${p.summary.ok} of ${p.summary.n} passed; highest ${Math.max(...p.height_m.flat()).toFixed(1)} m`}>
        <defs>
          <clipPath id={clipId}>
            <rect x={FPAD.l} y={FPAD.t} width={FW - FPAD.l - FPAD.r} height={FH - FPAD.t - FPAD.b} />
          </clipPath>
        </defs>
        {[0, 1, 2, 3, 4].map((h) => (
          <g key={h}>
            <line x1={FPAD.l} x2={FW - FPAD.r} y1={y(h)} y2={y(h)} className="sv-grid" />
            <text x={FPAD.l - 5} y={y(h) + 3} className="sv-tick" textAnchor="end">
              {h} m
            </text>
          </g>
        ))}
        {[0, 3, 6, 9].map((t) => (
          <text key={t} x={x(t)} y={FH - 6} className="sv-tick" textAnchor="middle">
            {t} s
          </text>
        ))}
        <g clipPath={`url(#${clipId})`}>
          {order.map((i) => (
            <path key={i} d={line(p.height_m[i])} className="sv-fline" style={{ stroke: cMix(frame.frames[i].c) }} />
          ))}
          <path d={line(frame.desired_height_m)} className="sv-fcourse" />
        </g>
        {marks.map((mk) => (
          <text key={mk.i} x={mk.ex} y={mk.ey} className="sv-tick sv-fexit" textAnchor="middle" style={{ fill: cMix(frame.frames[mk.i].c) }}>
            ↑ {mk.max.toFixed(1)} m
          </text>
        ))}
      </svg>
    </figure>
  );
}

function FrameChart({ caption }: { caption?: string }) {
  const ids: StudentId[] = ['Maverick', 'Maverick_c', 'Maverick_cn'];
  const top = Math.max(...frame.desired_height_m);
  return (
    <div className="sv-frame-chart">
      <div className="sv-fpanels">
        {ids.map((id) => (
          <FramePanel key={id} id={id} />
        ))}
      </div>
      <div className="sv-flegend">
        <span className="ova-small">c, thrust gain per kg</span>
        <span className="sv-framp" aria-hidden>
          <span>{C_LO}</span>
          <span className="sv-framp-bar" />
          <span>{C_HI}</span>
        </span>
        <span className="ova-small">
          <span className="sv-fcourse-key" aria-hidden /> the course&rsquo;s height (top {top.toFixed(2)} m)
        </span>
      </div>
      {caption && <p className="ova-chart-note">{caption}</p>}
    </div>
  );
}

export function Frame() {
  const c = updateChapter('frame');
  const v = frame.videos;
  const ids: StudentId[] = ['Maverick', 'Maverick_c', 'Maverick_cn'];
  return (
    <Section c={c} layout="stack">
      <FrameChart caption={c.chart_caption} />
      <div className="sv-duo">
        {c.equations && (
          <div className="sv-eq">
            <Equations eqs={c.equations} />
          </div>
        )}
        <PickVideo
          label="Student"
          caption={c.video_caption}
          clips={ids.map((id) => clip(v[id] as string, SHORT[id], `Flight 0 on the cart course through the camera of ${frame.pilots[id]?.label ?? SHORT[id]}.`))}
        />
      </div>
    </Section>
  );
}

/* DAgger: where each circuit flight stopped, v3 against v4. */

const DW = 560;
const DH = 250;
const DPAD = { l: 84, r: 14, t: 22, b: 28 };

/** Dots stacked up and down from the row's line so none overlap (a small beeswarm). */
function swarm(values: number[], x: (v: number) => number, r: number): number[] {
  const placed: { x: number; dy: number }[] = [];
  return values.map((v) => {
    const px = x(v);
    for (let k = 0; ; k++) {
      const dy = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * r * 2;
      if (!placed.some((q) => Math.abs(q.x - px) < r * 2 && Math.abs(q.dy - dy) < r * 2)) {
        placed.push({ x: px, dy });
        return dy;
      }
    }
  });
}

type DotRow = { key: string; name: string; colour: string; ok: number; n: number; flights: { ok: boolean; end_m: number }[] };

/** One dot per flight at the distance where it ended, one row per student; hollow dots failed the pass mark. */
function DotRows({ rows, max, step, guide, aria, fail, children }: { rows: DotRow[]; max: number; step: number; guide?: string; aria: string; fail: string; children: React.ReactNode }) {
  const x = (v: number) => DPAD.l + (Math.min(v, max) / max) * (DW - DPAD.l - DPAD.r);
  const r = 3.3;
  return (
    <figure className="sv-chart">
      <svg viewBox={`0 0 ${DW} ${DH}`} role="img" aria-label={aria}>
        {Array.from({ length: Math.round(max / step) + 1 }, (_, i) => Number((i * step).toFixed(2))).map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={DPAD.t - 8} y2={DH - DPAD.b} className="sv-grid" />
            <text x={x(v)} y={DH - 10} className="sv-tick" textAnchor="middle">
              {v} m
            </text>
          </g>
        ))}
        {guide && (
          <>
            <line x1={x(0.5)} x2={x(0.5)} y1={DPAD.t - 12} y2={DH - DPAD.b} className="sv-guide" />
            <text x={x(0.5) - 4} y={DPAD.t - 4} className="sv-tick" textAnchor="end">
              {guide}
            </text>
          </>
        )}
        {rows.map((row, ri) => {
          const y = DPAD.t + 52 + ri * 100;
          const sorted = [...row.flights].sort((p, q) => p.end_m - q.end_m);
          const dys = swarm(
            sorted.map((f) => f.end_m),
            x,
            r,
          );
          return (
            <g key={row.key} style={{ ['--k' as string]: row.colour }}>
              <text x={8} y={y - 2} className="sv-drow">
                {row.name}
              </text>
              <text x={8} y={y + 12} className="sv-tick">
                {frac(row.ok, row.n)} passed
              </text>
              {sorted.map((f, i) => (
                <circle key={i} cx={x(f.end_m)} cy={y + dys[i]} r={r} className={f.ok ? 'sv-ddot' : 'sv-ddot sv-ddot-fail'}>
                  <title>{`${row.name}: ended ${f.end_m.toFixed(2)} m from the goal${f.ok ? '' : ` (${fail})`}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      <figcaption className="ova-chart-note">{children}</figcaption>
    </figure>
  );
}

function StopPlot({ caption }: { caption?: string }) {
  const circuit = robustness.courses.circuit;
  const rows = (['Maverick_cn', 'Maverick_cnd'] as StudentId[]).map((id) => ({
    key: id,
    name: SHORT[id],
    colour: vtone(id),
    ok: circuit.totals[id]?.ok ?? 0,
    n: circuit.totals[id]?.n ?? 0,
    flights: circuit.evals.flatMap((e) => e.pilots[id]?.flights ?? []),
  }));
  return (
    <DotRows
      rows={rows}
      max={0.6}
      step={0.1}
      guide="success: stop within 0.5 m"
      aria="Distance from the goal where each circuit flight stopped, 43 flights each for v3 and v4, with the 0.5 m success line"
      fail="failed the 1 m time-aligned rule"
    >
      {caption} Each dot is one flight ({rows.map((r) => r.flights.length).join(' and ')} flights). A hollow dot stopped close enough but failed the
      time-aligned rule on the way.
    </DotRows>
  );
}

export function Dagger() {
  const c = updateChapter('dagger');
  return (
    <Section c={c}>
      <StopPlot caption={c.chart_caption} />
    </Section>
  );
}

/* Courses: a student per course, four chosen in words. */

/** "Tool box, 2.4 m hop" from the bundle's '“tool box” (2.4 m hop)'. */
function courseName(label: string, query: string | null): string {
  if (!query) return label.replace(/\s*\(.*\)$/, '');
  const hop = /\(([^)]+)\)/.exec(label)?.[1];
  const name = query.charAt(0).toUpperCase() + query.slice(1);
  return hop ? `${name}, ${hop}` : name;
}

function CoursesTable({ columns }: { columns: string[] }) {
  const best = (ok: number, n: number, other?: { ok: number; n: number }) => !!other && ok / n > other.ok / other.n;
  return (
    <div className="ova-table-scroll sv-table-wrap">
      <table className="ova-table sv-table sv-evals">
        <caption className="ova-sub">Five courses, 43 evaluation flights each: flights that passed / flights flown. The better of v3 and v4 in bold.</caption>
        <thead>
          <tr>
            {columns.map((h, i) => (
              <th key={h} scope="col" className={i >= 3 ? 'ova-num' : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {courses.courses.map((co) => {
            const t = robustness.courses[co.course].totals;
            const e = t.expert;
            const v3 = t.Maverick_cn;
            const v4 = t.Maverick_cnd;
            return (
              <tr key={co.course}>
                <th scope="row">
                  {courseName(co.label, co.query)}
                  {co.course === 'sem_gate_red_tool_chest_6s' && <sup className="sv-fn">§</sup>}
                </th>
                <td>{co.query ? <>&ldquo;{co.query}&rdquo;</> : <span className="ova-muted">none, drawn by hand</span>}</td>
                <td className="sv-nowrap">
                  {co.path_length_m} m · {co.duration_s} s
                </td>
                <td className="ova-num">
                  {e && frac(e.ok, e.n)}
                  <sup className="sv-fn">*</sup>
                  {co.expert === 'Viper_fixed' && <sup className="sv-fn">†</sup>}
                </td>
                <td className={`ova-num${v3 && best(v3.ok, v3.n, v4) ? ' sv-strong' : ''}`}>
                  {v3 && frac(v3.ok, v3.n)}
                  {v3 && v3.n !== 43 && <sup className="sv-fn">‡</sup>}
                </td>
                <td className={`ova-num${v4 && best(v4.ok, v4.n, v3) ? ' sv-strong' : ''}`}>{v4 && frac(v4.ok, v4.n)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ul className="sv-notes">
        <li>
          * The expert&rsquo;s low totals are the noise tests, by design: it steers by the position it is told, so on every course it fails
          the 22 challenged and extreme flights, all with 3 m position noise, and passes the rest. The cart is the one exception: 23
          failures there, the 22 noise flights plus one normal flight (seed 1, flight 0).
        </li>
        <li>
          † On the two short hops the expert keeps the course&rsquo;s own times (3 s and 6 s) instead of re-timing it; the 8 m hop&rsquo;s
          course is a copy of the original with its duration changed from 3 s to 6 s.
        </li>
        <li>‡ The cart&rsquo;s seed-0 extreme flight was only run for v4, so v3 has 42.</li>
        <li>
          § The 8 m hop fails on timing, not accuracy: all but one of its failures end within 0.45 m of the goal. With a 1.5 m rule it would be
          39 / 43 and 40 / 43.
        </li>
      </ul>
    </div>
  );
}

export function Courses() {
  const c = updateChapter('courses');
  const labels = { expert: VNAME.expert, Maverick_cn: VNAME.Maverick_cn, Maverick_cnd: VNAME.Maverick_cnd };
  return (
    <Section c={c} layout="stack">
      <CoursesStage options={courses.courses.map((co) => ({ id: co.course, label: courseName(co.label, co.query), duration: co.duration_s }))} labels={labels} />
      <CoursesTable columns={c.table_columns ?? []} />
      <details className="sv-details">
        <summary>{c.image_caption}</summary>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${IMG_BASE}courses_sheet.jpg`}
          width={1920}
          height={900}
          loading="lazy"
          alt="Six onboard frames from each course's clean flight by student v4, start to stop, one row per course"
        />
      </details>
    </Section>
  );
}

function CourseCostTable() {
  const { rows, note } = update.replace.cost;
  return (
    <div className="ova-table-scroll sv-table-wrap">
      <table className="ova-table sv-table">
        <caption className="ova-sub">Phase 6: a new course from start to finish</caption>
        <thead>
          <tr>
            <th scope="col">Course</th>
            <th scope="col" className="ova-num">
              Rollouts kept
            </th>
            <th scope="col" className="ova-num">
              Rollout data
            </th>
            <th scope="col" className="ova-num">
              Both students and all 86 evaluation flights
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.course}>
              <th scope="row">{r.course}</th>
              <td className="ova-num">{int(r.rollouts_kept)}</td>
              <td className="ova-num">{r.rollout_gb} GB</td>
              <td className="ova-num sv-strong">{r.both_students_and_evals}</td>
            </tr>
          ))}
        </tbody>
        <tbody>
          <tr>
            <th scope="rowgroup" colSpan={4} className="sv-group">
              Since then: one student and 43 evaluation flights each
            </th>
          </tr>
          {update30.replace.cost.rows.map((r) => (
            <tr key={r.course}>
              <th scope="row">{r.course}</th>
              <td className="ova-num">{int(r.rollouts_kept)}</td>
              <td colSpan={2} className="ova-num sv-strong">
                {r.wall_clock}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ova-chart-note">The first three rows: {note}</p>
    </div>
  );
}

/* -- the 30 Dec chapters ---------------------------------------------------- */

/** v3+: v3's networks with the thrust measured in flight. */
const V3P = 'var(--sv-v3p)';

const near = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= 0.5;

/** When a flight first comes within 0.5 m of each goal, taken in the order they were spoken. */
function reachedAt(track: LoopTrack): number[] {
  return loop.objects.reduce<number[]>((acc, o) => {
    const from = acc[acc.length - 1] ?? 0;
    const i = track.three.findIndex((p, k) => track.t[k] > from && near(p, o.approach_three));
    return [...acc, i < 0 ? Infinity : track.t[i]];
  }, []);
}

const hold = loop.waypoints.find((w) => w.id.endsWith('_hold'));
const holdFrom = loop.waypoints.find((w) => `${w.id}_hold` === hold?.id);
const STOP = { from: holdFrom?.t ?? 0, to: hold?.t ?? 0 };
const one = loop.flights.one_student;
const legs = loop.flights.per_leg;

export function Sentence() {
  const c = newChapter('sentence');
  return (
    <Section c={c} layout="stack" tag="Student v3">
      {c.steps && (
        <ol className="sv-steps sv-steps-strip">
          {c.steps.map((s, i) => (
            <li key={s.title}>
              <span className="sv-step-n" aria-hidden>
                {i + 1}
              </span>
              <p className="sv-step-k">{s.title}</p>
              <p className="sv-step-v">{s.text}</p>
            </li>
          ))}
        </ol>
      )}
      <LoopStage
        mode="one"
        duration={one.t[one.t.length - 1]}
        instruction={loop.instruction.charAt(0).toUpperCase() + loop.instruction.slice(1)}
        goals={loop.objects.map((o, i) => ({ phrase: o.phrase, stop: o.stop, at: reachedAt(one)[i] }))}
        speeds={[
          { label: 'the plan', tone: 'var(--sv-expert)', t: loop.planned.t, v: loop.planned.speed_mps, dash: true },
          { label: 'one student (v3), flown', tone: 'var(--sv-v3)', t: one.t, v: one.speed_mps },
        ]}
        stop={STOP}
        note="Speed over the clean flight, on the replay's clock. The plan stops at the cart and waits; the student slows down and flies on."
      />
    </Section>
  );
}

export function Legs() {
  const c = newChapter('legs');
  const before = loop.evals.per_leg_histnet_gain;
  const after = loop.evals.per_leg;
  return (
    <Section c={c} layout="stack" tag="Student v3+">
      <LoopStage
        mode="legs"
        duration={legs.t[legs.t.length - 1]}
        speeds={[
          { label: 'one student (v3)', tone: 'var(--sv-v3)', t: one.t, v: one.speed_mps },
          { label: 'one student per leg (v3+)', tone: V3P, t: legs.t, v: legs.speed_mps },
        ]}
        handover={legs.handover_t[0]}
        videos={{
          one: clip('w_loop_one', 'One student (v3)', 'The clean flight by one student for the whole route, from its onboard camera: it leaves the cart early.'),
          legs: clip('w_loop_legs', 'One per leg (v3+)', 'The clean flight by one student per leg with measured thrust, from its onboard camera: it waits at the cart.'),
        }}
        caption={c.video_caption}
        note="Speed over the same two flights. The one with a student per leg slows almost to a stop at the cart and waits there for the handover."
      />
      <div className="sv-duo sv-duo-split">
        <DotRows
          rows={[
            { key: 'histnet', name: 'histNet', colour: 'var(--sv-v3)', ok: before.ok, n: before.flights.length, flights: before.flights },
            { key: 'measured', name: 'measured', colour: V3P, ok: after.ok, n: after.flights.length, flights: after.flights },
          ]}
          max={0.4}
          step={0.1}
          aria="Distance from the last goal at the end of each of 43 flights, with histNet's thrust and with the measured thrust"
          fail="failed the mark"
        >
          {c.chart_caption} This mark differs from the one in the chapter above: the clock restarts at the handover and the stop must be held, so
          the two counts there and here can&rsquo;t be compared.
        </DotRows>
        {c.equations && (
          <div className="sv-eq">
            <Equations eqs={c.equations} />
          </div>
        )}
      </div>
      <GainTable caption={c.table_caption} />
    </Section>
  );
}

function GainTable({ caption }: { caption?: string }) {
  const t = gain.total;
  return (
    <div className="ova-table-scroll sv-table-wrap">
      <table className="ova-table sv-table sv-evals">
        <caption className="ova-sub">Single-goal courses, thrust from histNet or measured in flight: flights that passed / flown</caption>
        <thead>
          <tr>
            <th scope="col">Student</th>
            <th scope="col" className="ova-num">
              Passed<span className="sv-th-sub">histNet&rsquo;s thrust</span>
            </th>
            <th scope="col" className="ova-num">
              Passed<span className="sv-th-sub">measured (v3+)</span>
            </th>
            <th scope="col" className="ova-num">
              Median end distance<span className="sv-th-sub">histNet&rsquo;s thrust</span>
            </th>
            <th scope="col" className="ova-num">
              Median end distance<span className="sv-th-sub">measured (v3+)</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {gain.students.map((s) => (
            <tr key={s.course}>
              <th scope="row">{s.course}</th>
              <Score ok={s.ok_histnet} n={s.n} />
              <Score ok={s.ok_measured} n={s.n} />
              <td className="ova-num">{s.end_median_histnet_m.toFixed(2)} m</td>
              <td className="ova-num">{s.end_median_measured_m.toFixed(2)} m</td>
            </tr>
          ))}
          <tr>
            <th scope="row">All six</th>
            <td className="ova-num sv-strong">{frac(t.ok_histnet, t.n)}</td>
            <td className="ova-num sv-strong">{frac(t.ok_measured, t.n)}</td>
            <td />
            <td />
          </tr>
        </tbody>
      </table>
      <p className="ova-chart-note">
        {caption} {t.gained} flights went from failing to passing and {t.lost} the other way, which is within chance.
      </p>
    </div>
  );
}

/* Stay: distance from the goal around the end of the course, 20 flights a panel. */

const HTOP = 2.5; // metres: the approach is cut here

function HoverPanel({ run, name }: { run: HoverRun; name: string }) {
  const t = run.t_after_end_s;
  const t0 = t[0];
  const t1 = t[t.length - 1];
  const x = (v: number) => FPAD.l + ((v - t0) / (t1 - t0)) * (FW - FPAD.l - FPAD.r);
  const top = 16;
  const y = (d: number) => top + (1 - d / HTOP) * (FH - top - FPAD.b);
  const line = (ds: number[]) => ds.map((d, i) => `${i ? 'L' : 'M'}${x(t[i]).toFixed(1)} ${y(d).toFixed(1)}`).join('');
  const id = `sv-hclip-${name.split(' ')[0].toLowerCase()}`;
  const last = run.median_m[run.median_m.length - 1];
  return (
    <figure className="sv-fpanel" style={{ ['--k' as string]: V3P }}>
      <figcaption className="sv-fpanel-head">
        {name}
        <span className="sv-fpanel-score">
          {run.course_s} s course, top {run.v_max_mps} m/s
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${FW} ${FH}`} role="img" aria-label={`${name}: distance from the goal for ${run.dist_to_goal_m.length} flights, from ${-t0} s before the end of the course to ${t1} s after; median ${last.toFixed(2)} m at the end`}>
        <defs>
          <clipPath id={id}>
            <rect x={FPAD.l} y={top} width={FW - FPAD.l - FPAD.r} height={FH - top - FPAD.b + 2} />
          </clipPath>
        </defs>
        {[0, 0.5, 1, 1.5, 2, 2.5].map((d) => (
          <g key={d}>
            <line x1={FPAD.l} x2={FW - FPAD.r} y1={y(d)} y2={y(d)} className="sv-grid" />
            <text x={FPAD.l - 5} y={y(d) + 3} className="sv-tick" textAnchor="end">
              {d} m
            </text>
          </g>
        ))}
        {[-3, -2, -1, 0, 1, 2].map((v) => (
          <text key={v} x={x(v)} y={FH - 6} className="sv-tick" textAnchor="middle">
            {v > 0 ? `+${v}` : `${v}`.replace('-', '−')} s
          </text>
        ))}
        <g clipPath={`url(#${id})`}>
          {run.dist_to_goal_m.map((ds, i) => (
            <path key={i} d={line(ds)} className="sv-hline" />
          ))}
          <path d={line(run.median_m)} className="sv-hmedian" />
        </g>
        <line x1={x(0)} x2={x(0)} y1={top - 4} y2={FH - FPAD.b} className="sv-guide" />
        <text x={x(0) + 5} y={top + 6} className="sv-tick">
          the course ends here
        </text>
      </svg>
    </figure>
  );
}

export function Stay() {
  const c = newChapter('stay');
  return (
    <Section c={c} layout="stack" tag="Student v3+">
      <div className="sv-frame-chart">
        <div className="sv-fpanels sv-fpanels-2">
          <HoverPanel run={hover.old} name="Old student" />
          <HoverPanel run={hover.new} name="New student" />
        </div>
        <p className="ova-chart-note">
          {c.chart_caption} The axis is cut at {HTOP} m, so the old student&rsquo;s faster approach enters from the top. All 20 of
          the new student&rsquo;s lines stay within {(Math.ceil(Math.max(...hover.new.dist_to_goal_m.flat()) * 100) / 100).toFixed(2)} m, so they overlap.
        </p>
      </div>
      <SyncedPair
        a={clip('w_hover_old', 'Old student', 'The old whiteboard student slides past the whiteboard after the end of its course.')}
        b={clip('w_hover_new', 'New student', 'The retrained whiteboard student holds the whiteboard in view.')}
        offset={hover.new.course_s - hover.old.course_s}
        zero={hover.old.course_s}
        caption={c.video_caption}
      />
    </Section>
  );
}

/* Elsewhere: goals reached by how far from the trained start the flight began. */

const COVERED = 0.6; // metres: the training starts' reach (the bundle's "±0.6 m")

function OffsetChart({ caption }: { caption?: string }) {
  const W = 560;
  const H = 280;
  const P = { l: 44, r: 20, t: 18, b: 44 };
  const n = offset.rows[0].n;
  const pts = offset.rows.map((r) => ({ ...r, d: typeof r.start_offset_m === 'number' ? r.start_offset_m : Number(r.start_offset_m.replace(/[^\d.]/g, '')) }));
  const x = (d: number) => P.l + (d / 2.1) * (W - P.l - P.r);
  const y = (k: number) => P.t + (1 - k / n) * (H - P.t - P.b);
  const line = (key: 'student' | 'expert') => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)} ${y(p[key]).toFixed(1)}`).join('');
  const courseNames = Object.keys(offset.rows[0].by_course);
  return (
    <figure className="sv-chart sv-offset">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={pts.map((p) => `Starting ${p.start_offset_m} m away: student ${p.student} of ${n}, expert ${p.expert} of ${n}`).join('. ')}>
        <rect x={x(0)} y={P.t} width={x(COVERED) - x(0)} height={H - P.t - P.b} className="sv-covered" />
        <text x={x(0) + 6} y={H - P.b - 8} className="sv-tick">
          training covers ±{COVERED} m
        </text>
        {[0, 10, 20, 30, 40, 50].map((k) => (
          <g key={k}>
            <line x1={P.l} x2={W - P.r} y1={y(k)} y2={y(k)} className="sv-grid" />
            <text x={P.l - 7} y={y(k) + 3} className="sv-tick" textAnchor="end">
              {k}
            </text>
          </g>
        ))}
        {pts.map((p) => (
          <text key={p.d} x={x(p.d)} y={H - P.b + 16} className="sv-tick" textAnchor="middle">
            {p.start_offset_m} m
          </text>
        ))}
        <text x={(P.l + W - P.r) / 2} y={H - 6} className="sv-tick" textAnchor="middle">
          distance from the trained start
        </text>
        <path d={line('expert')} className="sv-oline" data-expert style={{ ['--k' as string]: 'var(--sv-expert)' }} />
        <path d={line('student')} className="sv-oline" style={{ ['--k' as string]: 'var(--sv-v3)' }} />
        {pts.map((p) => {
          const up = p.student >= p.expert;
          return (
            <g key={p.d}>
              <circle cx={x(p.d)} cy={y(p.expert)} r={3.2} style={{ fill: 'var(--sv-expert)' }} />
              <circle cx={x(p.d)} cy={y(p.student)} r={4.5} style={{ fill: 'var(--sv-v3)' }} />
              <text x={x(p.d)} y={y(p.student) + (up && p.d > COVERED ? -10 : 19)} className="sv-oval" textAnchor="middle" style={{ ['--k' as string]: 'var(--sv-v3)' }}>
                {p.student}
              </text>
              <text x={x(p.d)} y={y(p.expert) + (p.d > 0.5 && up ? 17 : -9)} className="sv-tick" textAnchor="middle">
                {p.expert}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="ova-legend">
        <li className="ova-key" style={{ ['--k' as string]: 'var(--sv-v3)' }}>
          <span className="ova-key-line" aria-hidden /> student
        </li>
        <li className="ova-key" style={{ ['--k' as string]: 'var(--sv-expert)' }}>
          <span className="ova-key-line" data-dash aria-hidden /> expert
        </li>
      </ul>
      <figcaption className="ova-chart-note">{caption}</figcaption>
      <div className="ova-table-scroll sv-table-wrap">
        <table className="ova-table sv-table sv-evals">
          <caption className="ova-sub">The student, course by course: goals reached out of 10</caption>
          <thead>
            <tr>
              <th scope="col">Course</th>
              {offset.rows.map((r) => (
                <th key={String(r.start_offset_m)} scope="col" className="ova-num">
                  {r.start_offset_m} m
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {courseNames.map((k) => (
              <tr key={k}>
                <th scope="row">{k}</th>
                {offset.rows.map((r) => (
                  <Score key={String(r.start_offset_m)} ok={r.by_course[k]} n={r.n / courseNames.length} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export function Elsewhere() {
  const c = newChapter('elsewhere');
  return (
    <Section c={c} tag="Student v3">
      <OffsetChart caption={c.chart_caption} />
    </Section>
  );
}
