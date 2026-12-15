import type { Metadata } from 'next';
import { RaphaelExplorer } from '@/components/chibi/RaphaelExplorer';
import { StudioGallery } from '@/components/chibi/StudioGallery';
import { TwoLooks } from '@/components/chibi/TwoLooks';

/**
 * /lab/raphael: Raphael, the Chibi-Agent desktop companion.
 *
 * Laid out like every Lab page (keeper, sobel): a "Lab" eyebrow, the title, a
 * plain intro, the hands-on part (her 2D drawing and 3D model), then short
 * prose and the architecture explorer, whose panel keeps the numbers in a
 * closed "Technical details" section.
 *
 * Was the unlisted /chibi-agent until 2026-12-15, when it moved into The Lab
 * (a card on /lab, in the sitemap, indexed). /chibi-agent redirects here
 * (next.config.mjs). The full-bleed scroll story it used to open with was
 * replaced the same day so the page matches the rest of The Lab.
 */
export const metadata: Metadata = {
  title: 'Lab - Raphael, a Desktop AI Companion',
  description:
    'Raphael is an AI companion who lives on my Windows desktop: she talks back in her own voice, remembers what matters and helps around the PC, and every part of her runs at home. Meet her in 2D and 3D, then click through how she works.',
};

const P = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-4 leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
    {children}
  </p>
);

const H = ({ children, id }: { children: React.ReactNode; id?: string }) => (
  <h2
    id={id}
    className="mt-12 text-sm font-semibold tracking-widest uppercase"
    style={{ color: 'var(--fg-muted)' }}
  >
    {children}
  </h2>
);

export default function RaphaelLabPage() {
  return (
    <div className="raphael-page">
      <p className="font-mono text-sm" style={{ color: 'var(--accent)' }}>
        Lab
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        Raphael, a desktop companion
      </h1>
      <p
        className="mt-4 max-w-2xl leading-relaxed"
        style={{ color: 'var(--fg-muted)' }}
      >
        Raphael is a small character who lives on my Windows desktop. I hold a
        key and talk, and she answers out loud in her own voice. She can open
        apps, find files, read out my day and remember what I told her last
        week. Every part of her runs on my laptop or a server at home, so
        nothing I say is sent to a cloud AI.
      </p>

      <div className="mt-9">
        <TwoLooks />
      </div>

      <section className="max-w-2xl">
        <H>Why I built her</H>
        <P>
          Voice assistants send what you say to someone else&rsquo;s computer,
          and most AI agents will happily click things on your behalf. I wanted
          the opposite: a helper that stays on my own machine, answers in about a
          second, and never changes anything without asking first. Giving her a
          face and a personality made her something I actually enjoy using,
          rather than another window to manage.
        </P>

        <H>What a conversation looks like</H>
        <P>
          I ask &ldquo;what&rsquo;s on today?&rdquo; She switches to her serious
          look while she checks my calendars, then starts talking before she has
          finished working out the whole answer, one sentence at a time, so the
          wait feels short. If I ask her to move a file or run a command, a card
          shows exactly what she is about to do, and nothing happens until I
          click yes or say it.
        </P>
        <P>
          She also notices things on her own: urgent mail, a reminder that is
          due, the start of the day. When I launch a game she hides and frees
          the graphics card, and comes back when I&rsquo;m done.
        </P>

        <H>Fitting it all on one laptop</H>
        <P>
          Her hearing, her thinking and her voice are separate AI models, and
          together with her animated body they share one laptop graphics card
          with 8 GB of memory, the same card that runs the screen. A small manager loads each model when it
          is needed and puts it away when it isn&rsquo;t. Her core was later
          rewritten in Rust, a fast and lean programming language: she now
          starts in a quarter of a second and uses about a tenth of the memory.
        </P>

        <H id="how-h">How she&rsquo;s built</H>
        <P>
          Each circle below is one part of her, with her brain in the middle.
          Click a part to zoom in and read about it; some open up into smaller
          parts, and the numbers sit under &ldquo;Technical details&rdquo;.
          Press Esc or click empty space to step back out.
        </P>
      </section>

      <div className="mt-6">
        <RaphaelExplorer />
      </div>

      <section className="max-w-2xl">
        <H>Raphael Studio</H>
        <P>
          Changing how she looks, sounds or moves used to mean editing settings
          files and restarting her. So I built a companion app, Raphael Studio,
          that talks to her while she runs: every change shows up on her
          straight away. Click a picture to see it full size.
        </P>
      </section>

      <div className="mt-6">
        <StudioGallery />
      </div>

      <section className="max-w-2xl">
        <H>A note on her voice</H>
        <P>
          Her own voice is cloned from a character&rsquo;s original lines and
          is for my own use on one laptop only, so it is never published. The
          lines you can play above use Kokoro instead: the standard voice she
          switches to whenever her own voice can&rsquo;t run.
        </P>
      </section>
    </div>
  );
}
