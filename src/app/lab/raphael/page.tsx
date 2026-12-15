import type { Metadata } from 'next';
import { ChibiStory } from '@/components/chibi/ChibiStory';
import { DeepDive } from '@/components/chibi/DeepDive';
import { TwoLooks } from '@/components/chibi/TwoLooks';

/**
 * /lab/raphael: Raphael, the Chibi-Agent desktop companion, from character to
 * architecture, then her 2D and 3D bodies side by side.
 *
 * Was the unlisted /chibi-agent until 2026-12-15, when it moved into The Lab
 * (a card on /lab, in the sitemap, indexed). /chibi-agent redirects here
 * (next.config.mjs).
 */
export const metadata: Metadata = {
  title: 'Raphael - Chibi-Agent',
  description:
    'A local AI companion for the Windows desktop, drawn in 2D and built in 3D, with voice, memory, desktop tools and briefings, all running on one laptop.',
};

export default function ChibiAgentPage() {
  return (
    <>
      <ChibiStory />
      <TwoLooks />
      <DeepDive />
    </>
  );
}
