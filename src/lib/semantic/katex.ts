import katex from 'katex';

/**
 * Server-side KaTeX for the bundle's equations. The strings are used as given;
 * the one macro maps `\*` (a markdown escape left in three of them, e.g.
 * `k^\*`) to a plain star, which is what the author meant and what KaTeX
 * would otherwise refuse.
 */
const macros = { '\\*': '*' };

export function renderTex(tex: string, display = true): string {
  return katex.renderToString(tex, {
    displayMode: display,
    throwOnError: false,
    output: 'htmlAndMathml',
    macros: { ...macros },
  });
}
