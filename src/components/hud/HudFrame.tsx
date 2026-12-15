import type { HTMLAttributes } from 'react';

/**
 * HudFrame - telemetry layer, docs/REDESIGN-TELEMETRY.md (R1).
 *
 * Four CAD corner brackets around whatever it wraps, drawn by one CSS
 * pseudo-element (`.hud-frame` in globals.css). A server component with no
 * state: the frame is chrome, so it adds no JavaScript and no DOM beyond the
 * wrapper itself. The brackets are a background, so they are invisible to
 * assistive tech without needing `aria-hidden` - the children are not.
 *
 *   tone     accent (live / interactive), copper (hardware), muted (inert)
 *   outline  add a faint hairline border, in the tone, between the brackets
 *   bracket  arm length in px (default 14)
 *
 * Always a <div>. Need a semantic element? Put it inside, or give that
 * element the `hud-frame` class directly.
 */
type Tone = 'accent' | 'copper' | 'muted';

type HudFrameProps = HTMLAttributes<HTMLDivElement> & {
  tone?: Tone;
  outline?: boolean;
  bracket?: number;
};

export function HudFrame({
  tone = 'accent',
  outline = false,
  bracket,
  className,
  style,
  children,
  ...rest
}: HudFrameProps) {
  return (
    <div
      {...rest}
      className={className ? `hud-frame ${className}` : 'hud-frame'}
      data-tone={tone === 'accent' ? undefined : tone}
      data-outline={outline ? '' : undefined}
      style={
        bracket === undefined
          ? style
          : { ...style, ['--bracket' as string]: `${bracket}px` }
      }
    >
      {children}
    </div>
  );
}
