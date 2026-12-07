import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import { content, pipeline } from '@/lib/semantic/data';
import { BlockArticle } from '@/components/semantic/BlockArticle';
import { SemanticStory } from '@/components/semantic/SemanticStory';
import { Hero, Overview, Papers, Provenance, Testing } from '@/components/semantic/Sections';

/**
 * /open-vocabulary-detection: the architecture of the FYP's semantic query
 * system, as a scroll story. The content is the bundle in
 * public/data/semantic/ (measured results from the FYP repo, used as given);
 * the spec is the bundle's BRIEF.md.
 */
export const metadata: Metadata = {
  title: 'Open Vocabulary Object Detection',
  description: content.intro.subtitle,
  openGraph: {
    title: 'Open Vocabulary Object Detection',
    description: content.intro.subtitle,
  },
};

export default function OpenVocabularyPage() {
  const blocks = pipeline.map(({ id, lane, x, y, title }) => ({ id, lane, x, y, title }));
  return (
    <div className="ova-bleed">
      <Hero />
      <SemanticStory blocks={blocks} edges={content.edges} lanes={content.intro.lanes} overview={<Overview />}>
        {pipeline.map((b, i) => (
          <BlockArticle key={b.id} block={b} index={i} total={pipeline.length} />
        ))}
      </SemanticStory>
      <Testing />
      <Papers />
      <Provenance />
    </div>
  );
}
