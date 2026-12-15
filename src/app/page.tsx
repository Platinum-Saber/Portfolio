import { getFeaturedProjects } from '@/lib/projects';
import { TransitionLink } from '@/components/TransitionLink';
import { ProjectCard } from '@/components/ProjectCard';
import { Chapter, Stage } from '@/components/Chapter';
import { ConsoleCard, ConsoleField } from '@/components/ConsoleCard';
import { HomePortal } from '@/components/HomePortal';
import { LabGrid } from '@/components/lab/LabGrid';
import { Hero } from '@/components/hero/Hero';
import { HeroVisual } from '@/components/hero/HeroVisual';
import { ParticleField } from '@/components/ParticleField';
import { Portrait } from '@/components/Portrait';
import { IDENTITY, SUMMARY } from '@/lib/operator';
import { site } from '@/lib/site';

/**
 * The home page is a guided sequence - Phase 8.9.
 *
 * A consequence of stacking every chapter on one pinned surface: they are all
 * inside the viewport at all times, faded out or not, so Next prefetches every
 * link on the page at load. Measured, that put 53 KB on `/` for four routes
 * the visitor had not asked for. The lab links and the portal therefore carry
 * `prefetch={false}` - `/projects` keeps its prefetch, being both cheap and
 * the likely next stop.
 *
 * Six chapters, each pinned for about a screen: the hero (R2,
 * docs/REDESIGN-TELEMETRY.md), the facts at a glance, what he builds, what he
 * has built, what you can play with, and the door into the simulation.
 * The mechanics are in `Chapter.tsx` and `globals.css`; this file is only the
 * running order.
 *
 * There is no button row any more. The title bar carries Projects, About,
 * Contact and Explore from every page, and repeating them mid-page put three
 * competing exits in the middle of a narrative. What the page does carry is
 * the CV and the repo, in the operator card's footer, because those are the
 * two things a recruiter came for and neither is in the nav.
 */
export default function HomePage() {
  const featured = getFeaturedProjects();

  return (
    <>
      {/* Outside the stage: it is a fixed background, and being the stage's
          first child made it, not chapter one, match `:first-child`. */}
      <ParticleField mood="standby" />

      <Stage count={6}>
        <Chapter
          index={0}
          count={6}
          wide
          className="chapter-hero"
          backdrop={<HeroVisual />}
        >
          <Hero />
        </Chapter>

        {/* The Operator card was chapter one's body until R2; the hero took
            the first screen, and the card keeps the facts a recruiter scans
            for - now including the full name, which the hero shortens. */}
        <Chapter index={1} count={6} label="At a glance">
          <div className="max-w-2xl">
            <ConsoleCard
              title="Profile"
              meta="At a glance"
              portrait={<Portrait size={88} />}
              footer={
                <div className="flex flex-wrap gap-2.5 text-sm">
                  {site.cv && (
                    <a
                      href={site.cv}
                      className="glass glass-btn glass-press inline-flex items-center gap-2 px-3.5 py-1.5"
                      style={{ color: 'var(--accent)' }}
                    >
                      <svg
                        aria-hidden="true"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                        <path d="M14 3v5h5" />
                        <path d="M12 11v6" />
                        <path d="m9 14 3 3 3-3" />
                      </svg>
                      CV
                    </a>
                  )}
                  <a
                    href={site.socials.github}
                    className="glass glass-btn glass-press inline-flex items-center gap-2 px-3.5 py-1.5"
                    style={{ color: 'var(--accent)' }}
                  >
                    <svg
                      aria-hidden="true"
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="currentColor"
                    >
                      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
                    </svg>
                    GitHub
                  </a>
                </div>
              }
            >
              {[...IDENTITY, ...SUMMARY].map((field) => (
                <ConsoleField key={field.label} label={field.label}>
                  {field.value}
                </ConsoleField>
              ))}
            </ConsoleCard>
          </div>
        </Chapter>

        <Chapter index={2} count={6} label="What I build">
          <div className="max-w-2xl space-y-5 text-lg leading-relaxed">
            <p style={{ color: 'var(--fg)' }}>
              I build machines that sense the world and act on it: drones,
              robots and the electronics inside them. My work covers the whole
              path, from the circuit and the code running on the chip, through
              the software that lets a robot see and decide, to the apps and
              servers people use to work with it.
            </p>
            <p style={{ color: 'var(--fg-muted)' }}>
              Recent projects include a drone that flies itself indoors without
              GPS, two small robots that map a room together, a chip that
              outlines objects in live video, a goalkeeper robot that predicts
              where a shot will go, and a smart medicine box. During my
              internship at GTN Technologies, I built the systems that keep
              live stock prices accurate for a global trading platform.
            </p>
          </div>
        </Chapter>

        <Chapter index={3} count={6} label="Selected work">
          <div className="w-full">
            <ul className="space-y-3">
              {/* Three, not all of them: a chapter is one screen, and the
                next line is the way to the rest. */}
              {featured.slice(0, 3).map((project) => (
                <ProjectCard key={project.slug} project={project} />
              ))}
            </ul>
            <p className="mt-5">
              <TransitionLink
                href="/projects"
                className="glass glass-btn glass-press inline-flex items-center gap-2 px-3.5 py-1.5 text-sm"
                style={{ color: 'var(--accent)' }}
              >
                All projects
              </TransitionLink>
            </p>
          </div>
        </Chapter>

        <Chapter index={4} count={6} label="The lab" wide>
          <p
            className="mb-5 max-w-2xl leading-relaxed"
            style={{ color: 'var(--fg-muted)' }}
          >
            Four of my projects, running live in miniature. Open one to take
            the controls.
          </p>
          <LabGrid compact />
        </Chapter>

        <Chapter index={5} count={6} label="Flight Experience">
          <HomePortal />
        </Chapter>
      </Stage>
    </>
  );
}
