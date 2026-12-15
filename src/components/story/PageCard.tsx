import Link from 'next/link';

/** A card linking one project story to the next: thumbnail, eyebrow, title, one line. */
export function PageCard({
  href,
  eyebrow,
  title,
  text,
  img,
  alt,
}: {
  href: string;
  eyebrow: string;
  title: string;
  text: string;
  img: { src: string; width: number; height: number };
  alt: string;
}) {
  return (
    <section className="ova-wrap story-next" aria-label={eyebrow}>
      <Link href={href} className="story-card glass">
        <span className="story-card-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.src} width={img.width} height={img.height} alt={alt} loading="lazy" />
        </span>
        <span className="story-card-body">
          <span className="ova-eyebrow">{eyebrow}</span>
          <span className="story-card-title">
            {title} <span aria-hidden>→</span>
          </span>
          <span className="story-card-text">{text}</span>
        </span>
      </Link>
    </section>
  );
}
