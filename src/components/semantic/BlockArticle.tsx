import type { Block, ChartRef } from '@/lib/semantic/types';
import { chartKey, content, imgSize, imgUrl, paperById } from '@/lib/semantic/data';
import { renderTex } from '@/lib/semantic/katex';
import { isSplatStep } from '@/lib/semantic/beats';
import { ChartFor } from './charts';
import { JudgeExchange } from './Judge';

/** Short headings for the charts (the bundle's `kind` describes them for the builder). */
const CHART_HEADING: Record<string, string> = {
  'charts#acceptance_curve': 'Before the judge: correct goals against absents accepted, as the threshold falls',
  'charts#scores': 'Before the judge: every query’s acceptance score',
  'charts#contrast_strip': 'Contrast across all 89 scored queries',
  'examples#contrast': 'The phrase against the vocabulary, on the same box',
  'examples#rerank_hosereel': '“hose reel”: four candidates',
  'charts#ladder': 'Step by step',
  'charts#methods': 'Feature methods under the same gate',
  'charts#progress': 'From October to now',
  'charts#heldout': 'Where each phrase ends, per set',
  'charts#absent_rates': 'Absent objects accepted by mistake',
  'charts#studies': 'Sixteen things tried, 9 to 24 Dec',
  'judge#points': 'The held-out phrases, without and with the judge',
};

export function ChartBlock({ chart }: { chart: ChartRef }) {
  const key = chartKey(chart.data);
  return (
    <section className="ova-chart-block" aria-label={CHART_HEADING[key] ?? chart.kind}>
      <p className="ova-sub">{CHART_HEADING[key] ?? chart.kind}</p>
      <ChartFor refPath={chart.data} />
    </section>
  );
}

export function Equations({ eqs }: { eqs: { tex: string; explain: string }[] }) {
  return (
    <div className="ova-eqs">
      {eqs.map((e) => (
        <div key={e.tex} className="ova-eq">
          <div className="ova-eq-tex" dangerouslySetInnerHTML={{ __html: renderTex(e.tex) }} />
          <p className="ova-eq-explain">{e.explain}</p>
        </div>
      ))}
    </div>
  );
}

/**
 * One block's step in the story: real HTML in the page (searchable, readable
 * without JS), which the client shell marks active as it crosses the middle
 * of the screen.
 */
export function BlockArticle({ block: b, index, total }: { block: Block; index: number; total: number }) {
  const lane = content.intro.lanes[b.lane];
  return (
    <article id={`block-${b.id}`} className="ova-step" data-step={index} data-block={b.id} data-splat={isSplatStep(b.id) ? '' : undefined} aria-labelledby={`h-${b.id}`}>
      <div className="ova-panel">
        <p className="ova-kicker">
          <span data-lane={b.lane}>{lane}</span>
          <span aria-hidden>·</span>
          <span>
            {String(index + 1).padStart(2, '0')} / {total}
          </span>
        </p>
        <h3 id={`h-${b.id}`} className="ova-title">
          {b.title}
        </h3>
        <p className="ova-lede">{b.kicker}</p>

        <dl className="ova-io">
          <div>
            <dt>in</dt>
            <dd>{b.io.in}</dd>
          </div>
          <div>
            <dt>out</dt>
            <dd>{b.io.out}</dd>
          </div>
        </dl>

        <p className="ova-summary">{b.summary}</p>
        {b.detail.map((d) => (
          <p key={d} className="ova-detail">
            {d}
          </p>
        ))}

        {b.numbers && b.numbers.length > 0 && (
          <dl className="ova-stats">
            {b.numbers.map((n) => (
              <div key={n.k} className="ova-stat">
                <dd>{n.v}</dd>
                <dt>{n.k}</dt>
              </div>
            ))}
          </dl>
        )}

        {b.algorithm && b.algorithm.length > 0 && (
          <section className="ova-algo" aria-label="Algorithm">
            <p className="ova-sub">Algorithm</p>
            <ol>
              {b.algorithm.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
          </section>
        )}

        {b.equations && b.equations.length > 0 && <Equations eqs={b.equations} />}

        {/* The judge's crops are shown with the question they were asked. */}
        {b.id === 'judge' && <JudgeExchange images={b.images ?? []} />}
        {b.id !== 'judge' && b.images?.map((im) => {
          const [w, h] = imgSize(im.src);
          return (
            <figure key={im.src} className="ova-figure">
              <a href={imgUrl(im.src)} target="_blank" rel="noopener" aria-label={`Open full size: ${im.caption}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- static figures, already sized for the web */}
                <img src={imgUrl(im.src)} alt={im.caption} width={w} height={h} loading="lazy" decoding="async" />
              </a>
              <figcaption>{im.caption}</figcaption>
            </figure>
          );
        })}

        {b.chart && <ChartBlock chart={b.chart} />}
        {b.chart2 && <ChartBlock chart={b.chart2} />}

        {b.papers.length > 0 && (
          <div className="ova-cites">
            <p className="ova-sub">Papers</p>
            <ul>
              {b.papers.map((id) => {
                const p = paperById.get(id);
                if (!p) return null;
                return (
                  <li key={id}>
                    <a href={`#paper-${id}`} className="ova-cite">
                      {p.title.split(':')[0]}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}
