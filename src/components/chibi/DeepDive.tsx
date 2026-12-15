import { MEASURED_ON, roots, type ChibiNode } from '@/lib/chibi/graph';

/**
 * Every part of the explorer above, as plain HTML in a closed <details>: the
 * technical depth CLAUDE.md asks to keep optional. It is always in the server
 * HTML, so crawlers and visitors without JS or WebGL get every word. Rendered
 * from the same tree as the graph (parts nest under their node), so the two
 * always agree.
 */
export function DeepDive() {
  return (
    <details className="raphael-details mt-6 rounded-[14px] border border-[var(--border)] px-5 py-4">
      <summary className="cursor-pointer font-medium">
        Every part, in detail
        <span className="ml-2 text-sm font-normal text-[var(--fg-muted)]">
          the same map as text, with the numbers
        </span>
      </summary>

      <div className="mt-5 space-y-10">
        <p className="text-sm leading-relaxed text-[var(--fg-muted)]">{MEASURED_ON}</p>
        <nav aria-label="Parts" className="flex flex-wrap gap-1.5">
          {roots.map((n) => (
            <a key={n.id} href={`#about-${n.id}`} className="glass-chip px-2.5 py-1 font-mono text-xs">
              {n.label}
            </a>
          ))}
        </nav>

        {roots.map((n) => (
          <Part key={n.id} node={n} anchor={`about-${n.id}`} depth={0} />
        ))}
      </div>
    </details>
  );
}

function Part({ node, anchor, depth }: { node: ChibiNode; anchor: string; depth: number }) {
  const H = depth === 0 ? 'h3' : 'h4';
  return (
    <section
      id={anchor}
      aria-labelledby={`${anchor}-h`}
      className={depth === 0 ? 'scroll-mt-24' : 'scroll-mt-24 border-l border-[var(--border)] pl-4'}
    >
      <p className="font-mono text-xs text-[var(--fg-muted)]">
        <span aria-hidden className="mr-1.5 text-[var(--accent)]">{node.glyph}</span>
        {node.tagline}
      </p>
      <H id={`${anchor}-h`} className={`mt-1 font-semibold tracking-tight ${depth === 0 ? 'text-lg' : 'text-base'}`}>
        {node.label}
      </H>
      <p className="mt-2 leading-relaxed text-[var(--fg-muted)]">{node.summary}</p>

      {node.flow && (
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15px] leading-snug">
          {node.flow.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      )}

      {node.stats && node.stats.length > 0 && (
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {node.stats.map((s) => (
            <div key={s.label} className="glass px-3 py-2">
              <dt className="text-xs text-[var(--fg-muted)]">{s.label}</dt>
              <dd className="font-mono text-[var(--accent)]">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {node.stack && node.stack.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`${node.label} stack`}>
          {node.stack.map((s) => (
            <li key={s} className="glass-chip px-2 py-0.5 font-mono text-[11px]">
              {s}
            </li>
          ))}
        </ul>
      )}

      {node.children && (
        <div className="mt-5 space-y-6">
          {node.children.map((k) => (
            <Part key={k.id} node={k} anchor={`${anchor}-${k.id}`} depth={depth + 1} />
          ))}
        </div>
      )}
    </section>
  );
}
