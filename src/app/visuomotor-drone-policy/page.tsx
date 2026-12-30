import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import { content, update30 } from '@/lib/svnet/data';
import { content as semantic } from '@/lib/semantic/data';
import { PageCard } from '@/components/story/PageCard';
import {
  Beta,
  Compare,
  Cost,
  Courses,
  Coverage,
  Dagger,
  Elsewhere,
  Fail,
  Frame,
  Hero,
  Honesty,
  Legs,
  Limits,
  Network,
  Papers,
  Provenance,
  Robust,
  Sentence,
  Setup,
  Stay,
  Training,
  Wide,
} from '@/components/svnet/Sections';

/**
 * /visuomotor-drone-policy: how the SV-Net student learned to fly the
 * backroom circuit, as a scroll story. The content is the bundle in
 * public/data/svnet/ and public/video/svnet/ (measured results from the FYP
 * repo, used as given); the spec is the bundle's BRIEF.md. The room's point
 * cloud is the semantic page's own (public/data/semantic/).
 */
const title = content.intro.title;
const OG = '/images/svnet/frames_compare.jpg';

export const metadata: Metadata = {
  title,
  description: update30.intro.subtitle,
  openGraph: {
    title,
    description: update30.intro.subtitle,
    images: [{ url: OG, width: 2240, height: 720, alt: 'Onboard frames from the expert and the three students' }],
  },
  twitter: { card: 'summary_large_image', images: [OG] },
};

export default function VisuomotorPage() {
  const back = content.links.previous_page;
  return (
    <div className="ova-bleed sv-page">
      <Hero />
      <Honesty />
      <Setup />
      <Network />
      <Training />
      <Fail />
      <Coverage />
      <Wide />
      <Beta />
      <Compare />
      <Robust />
      <Frame />
      <Dagger />
      <Courses />
      <Sentence />
      <Legs />
      <Stay />
      <Elsewhere />
      <Cost />
      <Limits />
      <Papers />
      <PageCard
        href={back.path}
        eyebrow="Next: fly to a goal named in words"
        title={back.title}
        text={semantic.intro.subtitle}
        img={{ src: '/images/semantic/heat_redtoolchest.jpg', width: 900, height: 506 }}
        alt="A relevancy heat map from the open-vocabulary page"
      />
      <Provenance />
    </div>
  );
}
