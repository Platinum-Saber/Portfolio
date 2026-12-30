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

/** The judge's own question on the block's photos, the tricycle from the text above first and large, then the bundle's order. */
export function JudgeExchange({ images }: { images: { src: string }[] }) {
  const file = (src: string) => src.split('/').pop();
  const listed = images.flatMap((im) => judge.examples.filter((e) => file(e.img) === file(im.src)));
  const lead = listed.filter((e) => e.phrase === 'tricycle');
  const shown = [...lead, ...listed.filter((e) => !lead.includes(e))];
  return (
    <section className="ova-chart-block" aria-label="What the judge is asked">
      <p className="ova-sub">What the judge is asked</p>
      <ul className="ova-asks">
        {shown.map((ex, i) => (
          <Exchange key={ex.phrase} ex={ex} lead={i === 0} />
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
