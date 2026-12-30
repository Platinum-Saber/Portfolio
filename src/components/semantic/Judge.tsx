import { imgSize, imgUrl, judge } from '@/lib/semantic/data';
import type { JudgeExample } from '@/lib/semantic/types';
import { JudgeScatter } from './JudgeScatter';

const ROLE: Record<JudgeExample['role'], string> = {
  caught: 'A look-alike it turns down',
  recovered: 'A right goal it brings back',
  fooled: 'One that fools it',
};

function Exchange({ ex, lead }: { ex: JudgeExample; lead?: boolean }) {
  const [w, h] = imgSize(ex.img);
  return (
    <li className="ova-ask" data-lead={lead ? '' : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static figures, already sized for the web */}
      <img src={imgUrl(ex.img)} alt={`A photo crop with ${ex.box_shows} outlined in red`} width={w} height={h} loading="lazy" decoding="async" />
      <div className="ova-ask-text">
        <p className="ova-sub">{ROLE[ex.role]}</p>
        <p className="ova-ask-q">
          Does the phrase &ldquo;{ex.phrase}&rdquo; correctly describe the main object inside the red box? Answer yes or no.
        </p>
        <p className="ova-ask-a">
          <span className="ova-mono">P(yes) {ex.p_yes.toFixed(2)}</span>
          <span className="ova-verdict" data-ok={ex.accepted === ex.in_room ? '' : undefined}>
            {ex.accepted ? 'accepted' : 'not found'}
          </span>
        </p>
        <p className="ova-stack-sub">
          The box holds {ex.box_shows}. The older gate {ex.accepted_before ? 'accepted it' : 'had turned it down'}.
        </p>
      </div>
    </li>
  );
}

/** The judge's own question on real crops: one caught in full, then two it recovers, another it catches and one that fools it. */
export function JudgeExchange() {
  const lead = judge.examples.find((e) => e.phrase === 'tricycle') ?? judge.examples[0];
  const order: JudgeExample['role'][] = ['recovered', 'fooled', 'caught'];
  const rest = judge.examples.filter((e) => e !== lead).sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
  return (
    <section className="ova-chart-block" aria-label="What the judge is asked">
      <p className="ova-sub">What the judge is asked</p>
      <ul className="ova-asks">
        {[lead, ...rest].map((ex) => (
          <Exchange key={ex.phrase} ex={ex} lead={ex === lead} />
        ))}
      </ul>
    </section>
  );
}

export function JudgeChart() {
  const drawn = judge.points.filter((p) => p.accept_score !== null && p.p_yes !== null);
  return (
    <JudgeScatter
      dots={drawn.map((p) => ({
        text: p.text,
        scene: p.scene,
        kind: p.kind,
        a: p.accept_score as number,
        p: p.p_yes as number,
        before: p.accepted_before,
        after: p.accepted,
      }))}
      left={judge.points.length - drawn.length}
      n={judge.n}
      thresholds={judge.thresholds}
      counts={judge.counts}
      totals={{ present: judge.present, absent: judge.absent }}
    />
  );
}
