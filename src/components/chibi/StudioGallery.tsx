/**
 * /lab/raphael: screenshots of Raphael Studio, the desktop app I tune her
 * with. Files are public/images/raphael/studio/*.webp, converted from my own
 * captures (1280 px wide at most; the town name in the Brain tab's weather
 * reply is blurred). Each one opens full size in a new tab.
 */
const SHOTS = [
  {
    src: 'character',
    w: 1280,
    h: 824,
    title: 'Character',
    text: 'Pick which body she wears, the 2D drawing or the 3D model, and set how tall she stands and how fast she walks.',
  },
  {
    src: 'voice',
    w: 1280,
    h: 823,
    title: 'Voice',
    text: 'Type a line and hear her say it, with how long she took to start talking. This is where I switch between her own voice and Kokoro.',
  },
  {
    src: 'animations',
    w: 1280,
    h: 827,
    title: 'Animations',
    text: 'Every mood, like thinking or happy, gets one or more motion clips. She picks one at random, so she never moves exactly the same way twice.',
  },
  {
    src: 'agent',
    w: 1280,
    h: 826,
    title: 'Brain',
    text: 'Choose the AI model and send it test questions. Under each answer: which kinds of action she considered and how fast she replied.',
  },
  {
    src: 'wheel',
    w: 622,
    h: 588,
    title: 'Pose wheel',
    text: 'A ring of poses that pops up next to her. Pick one and she changes how she stands.',
  },
];

export function StudioGallery() {
  const [lead, ...rest] = SHOTS;
  const shot = (s: (typeof SHOTS)[number], sizes: string) => (
    <figure key={s.src} className="studio-shot">
      <a href={`/images/raphael/studio/${s.src}.webp`} target="_blank" rel="noopener">
        {/* eslint-disable-next-line @next/next/no-img-element -- static export, no image optimiser */}
        <img
          src={`/images/raphael/studio/${s.src}.webp`}
          width={s.w}
          height={s.h}
          sizes={sizes}
          loading="lazy"
          decoding="async"
          alt={`Raphael Studio, the ${s.title} tab`}
          data-fit={s.w / s.h < 1.4 ? '' : undefined}
        />
      </a>
      <figcaption>
        <strong>{s.title}.</strong> {s.text}
      </figcaption>
    </figure>
  );
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">{shot(lead, '(min-width: 1024px) 1024px, 100vw')}</div>
      {rest.map((s) => shot(s, '(min-width: 640px) 50vw, 100vw'))}
    </div>
  );
}
