import Link from 'next/link';
import { TransitionLink } from '@/components/TransitionLink';
import { TelemetryRail } from '@/components/hud/TelemetryRail';
import { site } from '@/lib/site';

/**
 * The home hero's text side - docs/REDESIGN-TELEMETRY.md (R2).
 *
 * A server component: everything a visitor reads here is static HTML, so it
 * paints before any JavaScript and is the page's LCP. The moving picture
 * behind it is `HeroVisual`, passed to the chapter as its backdrop.
 *
 * Copy follows CLAUDE.md: say what the work is for in plain words first.
 * The two buttons say what happens when pressed, not what the page is
 * called internally.
 */
export function Hero() {
  return (
    <div className="hero">
      <TelemetryRail
        seed={42}
        className="hero-rail"
        groups={[
          [
            { label: 'Lat', base: 6.9271, spread: 0.0004, digits: 4 },
            { label: 'Lon', base: 79.8612, spread: 0.0004, digits: 4 },
            { label: 'Alt', base: 12.4, spread: 0.6, digits: 1, live: true },
          ],
          [
            { label: 'Hdg', base: 92, spread: 4, digits: 1 },
            { label: 'Vel', base: 1.8, spread: 0.3, digits: 2 },
            { label: 'Drf', base: 0, spread: 0.02, digits: 3 },
          ],
        ]}
      />

      <div className="hero-copy">
        <h1 className="text-display uppercase">
          {/* The space between the spans keeps the accessible name
              "Sansika Waduge", not "SansikaWaduge". */}
          <span className="block">{site.name.split(' ')[0]}</span>{' '}
          <span className="block">{site.name.split(' ').slice(1).join(' ')}</span>
        </h1>
        <p className="hero-role">Embedded Systems &amp; Robotics Engineer</p>
        <p className="hero-lede">
          I build drones, robots and the electronics inside them, and the
          software that helps them see where they&apos;re going.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/explore?fly=1" prefetch={false} className="btn-primary">
            Fly through my work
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
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
          <TransitionLink
            href="/projects"
            className="glass glass-btn glass-press inline-flex items-center gap-2 px-4 py-2 text-sm"
          >
            See projects
          </TransitionLink>
        </div>
      </div>

      <ul className="hero-socials" aria-label="Elsewhere">
        <li>
          <a href={site.socials.github} aria-label="GitHub">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
            </svg>
          </a>
        </li>
        <li>
          <a href={site.socials.linkedin} aria-label="LinkedIn">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
            </svg>
          </a>
        </li>
        <li>
          <a href={`mailto:${site.email}`} aria-label="Email">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          </a>
        </li>
      </ul>
    </div>
  );
}
