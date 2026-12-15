import type { Metadata } from 'next';
import { ConsoleCard, ConsoleField } from '@/components/ConsoleCard';
import { Portrait } from '@/components/Portrait';
import Link from 'next/link';
import { EXPERIENCE } from '@/lib/experience';
import { EXTENDED, IDENTITY, SUMMARY } from '@/lib/operator';
import { SKILL_GROUPS } from '@/lib/skills';
import { site } from '@/lib/site';
import { ParticleField } from '@/components/ParticleField';

export const metadata: Metadata = {
  title: 'About',
  description: site.description,
};

export default function AboutPage() {
  return (
    <div>
      {/* Calm - near-still motes, per the mood table. `/about` is the one
          content route whose field does not travel. */}
      <ParticleField mood="calm" />

      <h1 className="text-3xl font-semibold tracking-tight">About</h1>

      {/*
        The full dossier - the same primitive and the same source as the
        summary on `/`, extended rather than restated. Two cards carrying
        overlapping-but-different values would be worse than one card and
        a link, which is why both read from `lib/operator.ts`.
      */}
      <div className="mt-6 max-w-2xl">
        <ConsoleCard
          title="Profile"
          meta="In full"
          portrait={<Portrait size={128} />}
        >
          {[...IDENTITY, ...SUMMARY, ...EXTENDED].map((field) => (
            <ConsoleField key={field.label} label={field.label} mono>
              {field.value}
            </ConsoleField>
          ))}
        </ConsoleCard>
      </div>

      <div
        className="mt-10 space-y-5 leading-relaxed"
        style={{ color: 'var(--fg-muted)' }}
      >
        <p>
          I&apos;m {site.fullName}, a Computer Science and Engineering
          undergraduate at the University of Moratuwa, specialising in
          Integrated Computer Engineering. I enjoy building systems end to end:
          the electronics, the code that runs on them, and the software people
          use to work with them.
        </p>
        <p>
          Most of my work is in hardware and robotics. I have designed a small
          processor and a live video edge detector on FPGAs (chips whose
          circuits are configured with code), and built several connected
          devices around ESP32 and Raspberry Pi boards. In ASCILAM, two small
          robots with laser scanners map a space together and share what they
          see with a central computer. My final-year project is a drone that
          flies itself, using a depth camera and an onboard NVIDIA Jetson
          computer.
        </p>
        <p>
          I also write production software. During a six-month internship at
          GTN Technologies, I built Java services that keep live market data
          accurate for a global trading platform. The lasting lesson was to
          measure before optimising, because the slow part is rarely where
          instinct says it is.
        </p>
        <p>
          My coursework covers embedded systems, robotics, machine learning,
          user interface design and software engineering. I have also built
          mobile apps, web applications and data and AI tools, including a
          risk dashboard for a listed manufacturer. Outside coursework, I enjoy
          computer graphics, computer vision and capture-the-flag security
          challenges.
        </p>
      </div>

      <section className="mt-12">
        <h2
          className="text-sm font-semibold tracking-widest uppercase"
          style={{ color: 'var(--fg-muted)' }}
        >
          Experience
        </h2>
        <ol className="mt-5 space-y-10">
          {EXPERIENCE.map((job) => (
            <li key={`${job.company}-${job.period}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="font-medium">
                  {job.role} ·{' '}
                  <span style={{ color: 'var(--accent)' }}>{job.company}</span>
                </h3>
                <span
                  className="font-mono text-xs"
                  style={{ color: 'var(--fg-muted)' }}
                >
                  {job.period}
                </span>
              </div>
              <p
                className="mt-1 font-mono text-xs"
                style={{ color: 'var(--fg-muted)' }}
              >
                {job.team} · {job.location}
              </p>
              <p
                className="mt-3 leading-relaxed"
                style={{ color: 'var(--fg-muted)' }}
              >
                {job.summary}
              </p>
              <ul className="mt-4 space-y-3">
                {job.work.map((item) => (
                  <li
                    key={item.title}
                    className="border-l pl-4"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <p className="text-sm font-medium">{item.title}</p>
                    <p
                      className="mt-1 text-sm leading-relaxed"
                      style={{ color: 'var(--fg-muted)' }}
                    >
                      {item.body}
                    </p>
                  </li>
                ))}
              </ul>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {job.stack.map((tech) => (
                  <li
                    key={tech}
                    className="rounded px-2 py-1 font-mono text-[11px]"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--fg-muted)',
                    }}
                  >
                    {tech}
                  </li>
                ))}
              </ul>
              {job.caseStudy && (
                <p className="mt-4 text-sm">
                  <Link
                    href={job.caseStudy}
                    className="glass glass-btn glass-press inline-flex items-center gap-2 px-3.5 py-1.5"
                    style={{ color: 'var(--accent)' }}
                  >
                    More on this work
                  </Link>
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12">
        <h2
          className="text-sm font-semibold tracking-widest uppercase"
          style={{ color: 'var(--fg-muted)' }}
        >
          Tools I reach for
        </h2>
        <dl className="mt-5 space-y-6">
          {SKILL_GROUPS.map(({ group, items }) => (
            <div key={group}>
              <dt className="text-sm font-medium">{group}</dt>
              <dd className="mt-2">
                <ul className="flex flex-wrap gap-1.5">
                  {items.map((item) => (
                    <li
                      key={item}
                      className="rounded px-2 py-1 font-mono text-[11px]"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        color: 'var(--fg-muted)',
                      }}
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {site.cv && (
        <section className="mt-12">
          <h2
            className="text-sm font-semibold tracking-widest uppercase"
            style={{ color: 'var(--fg-muted)' }}
          >
            CV
          </h2>
          <p className="mt-3">
            <a
              href={site.cv}
              className="glass glass-btn glass-press inline-flex items-center gap-2 px-3.5 py-1.5"
              style={{ color: 'var(--accent)' }}
            >
              Download CV
            </a>
          </p>
        </section>
      )}
    </div>
  );
}
