import { blockById, charts, content, papers } from '@/lib/semantic/data';
import { ChartBlock, Equations } from './BlockArticle';

/** The first screen: the page's title, the bundle's own title and subtitle, the four headline numbers. */
export function Hero() {
  const { intro } = content;
  return (
    <header className="ova-hero ova-wrap">
      <p className="ova-eyebrow">Final-year project · semantic query system</p>
      <h1 className="ova-h1">Open Vocabulary Object Detection</h1>
      <p className="ova-hero-lead">{intro.title}</p>
      <p className="ova-hero-sub">{intro.subtitle}</p>
      <dl className="ova-headline">
        {intro.headline_numbers.map((n) => (
          <div key={n.k}>
            <dd>{n.v}</dd>
            <dt>{n.k}</dt>
          </div>
        ))}
      </dl>
      <p className="ova-hero-context">{intro.context}</p>
      <a href="#block-capture" className="ova-btn ova-btn-ghost">
        Walk through the architecture <span aria-hidden>↓</span>
      </a>
    </header>
  );
}

/** The story's opening card, over the whole diagram. */
export function Overview() {
  const { lanes } = content.intro;
  return (
    <div className="ova-overview glass">
      <p className="ova-eyebrow">The architecture</p>
      <h2 className="ova-h2">Fourteen blocks in two lanes</h2>
      <p>
        <span className="ova-lane-dot" data-lane="offline" aria-hidden /> <strong>{lanes.offline}</strong>: a room is captured, turned
        into a Gaussian splat, and every Gaussian gets language features from 2D teachers. This runs once.
      </p>
      <p>
        <span className="ova-lane-dot" data-lane="query" aria-hidden /> <strong>{lanes.query}</strong>: a phrase is scored against
        that table, clustered into candidates, checked in the real photos, put to a second model as a yes/no question, and either accepted as a goal the drone can fly to or
        turned down.
      </p>
      <p className="ova-muted ova-small">
        Scroll to step through each block, or press <kbd>j</kbd> / <kbd>k</kbd>. Each block has its own link.
      </p>
    </div>
  );
}

/** How it was tested: content.testing, with its charts, and the brief's honesty notes. */
export function Testing() {
  return (
    <section id="testing" className="ova-section ova-wrap" aria-labelledby="testing-h">
      <p className="ova-eyebrow">Evaluation</p>
      <h2 id="testing-h" className="ova-h2">
        How it was tested
      </h2>

      <aside className="ova-honesty" aria-label="Read the numbers with these in mind">
        <p className="ova-sub">Read the numbers with these in mind</p>
        <ul>
          <li>The 98 queries are in-sample for this round: the held-out test split was folded into development.</li>
          <li>Leave-one-scene-out was the transfer estimate until the held-out tests.</li>
          <li>
            Held-out phrases do worse than in-sample ones. Before the judge, 86 of 107 (pool2 and pool3) and 69 of 92 (pool4) reached the
            right object, against 60 of 67 on development: that is the gap to report.
          </li>
          <li>41 held-out phrases name objects never used in development: 10 in pool2 and 31 in pool4.</li>
          <li>
            Absent objects accepted by mistake, set by set: 3 of 139 (development), 2 of 20 (pool2), 4 of 168 (pool3), and on pool4 16 of 164
            without the judge, 7 of 164 with it. These sets differ in difficulty, so there is no single rate.
          </li>
          <li>
            pool4 is the only test of the judge on unseen phrases. On the older sets it changes little: right goals go from 60 to 62 of 67 on
            development and from 86 to 88 of 107 on pool2 and pool3.
          </li>
          <li>One wrong goal is accepted on development (the flightroom “drone gate”).</li>
          <li>The trajectory chart mixes query sets.</li>
          <li>pool2, pool3 and pool4 have now been seen, so any later tuning needs a new held-out set.</li>
        </ul>
      </aside>

      {content.testing.map((t) => (
        <article key={t.id} id={`testing-${t.id}`} className="ova-test" data-chart={t.chart ? '' : undefined}>
          <div className="ova-test-text">
            <h3 className="ova-h3">{t.id === 'protocol' ? 'Protocol and the hit rule' : t.title}</h3>
            {t.summary && <p className="ova-summary">{t.summary}</p>}
            {t.points && (
              <ul className="ova-points">
                {t.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
            {t.equations && <Equations eqs={t.equations} />}
          </div>
          {t.chart && (
            <div className="ova-test-chart">
              <ChartBlock chart={t.chart} />
              {t.chart2 && <ChartBlock chart={t.chart2} />}
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

/** The papers, one card each; blocks link here (#paper-<id>) and each card links back to the blocks citing it. */
export function Papers() {
  return (
    <section id="papers" className="ova-section ova-wrap" aria-labelledby="papers-h">
      <p className="ova-eyebrow">References</p>
      <h2 id="papers-h" className="ova-h2">
        The papers it builds on
      </h2>
      <ul className="ova-papers">
        {papers.papers.map((p) => (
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
            {p.blocks.length > 0 && (
              <p className="ova-paper-blocks">
                <span className="ova-faint">Used in </span>
                {p.blocks.map((id, i) => {
                  const b = blockById.get(id);
                  return (
                    <span key={id}>
                      {i > 0 && ', '}
                      <a href={`#block-${id}`}>{b?.title ?? id}</a>
                    </span>
                  );
                })}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Provenance() {
  return (
    <footer className="ova-provenance ova-wrap">
      <p>Content: {content.provenance}.</p>
      <p>
        Charts: {charts.source}; {charts.set}.
      </p>
      <p>Paper links verified {papers.verified}.</p>
    </footer>
  );
}
