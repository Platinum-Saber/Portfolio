import type { CSSProperties } from 'react';
import { makeSeededRandom } from '@/lib/random';

/**
 * TelemetryRail - telemetry layer, docs/REDESIGN-TELEMETRY.md (R1).
 *
 * The column of mono readouts down the margin in the reference video. It is
 * decoration that suggests an instrument, not data: nothing here measures
 * anything, so it is `aria-hidden` and never carries information a visitor
 * would need.
 *
 * A SERVER component, like ParticleField and for the same reason: 0 KB of
 * JavaScript on the route. Each value is a vertical strip of pre-computed
 * readings that a CSS `steps()` animation scrolls through, so the digits tick
 * without a timer. Readings come from the seeded RNG (`lib/random.ts`), so
 * server and client render the same markup and the rail is the same on every
 * visit.
 */

export type TelemetryChannel = {
  /** Short mono label, ~4 chars: `X`, `Hdg`, `Alt`. */
  label: string;
  /** Centre of the readings. */
  base: number;
  /** Readings wander within base ± spread. */
  spread: number;
  /** Decimal places shown. */
  digits?: number;
  /** Tint the value in the accent - one or two per rail at most. */
  live?: boolean;
};

type TelemetryRailProps = {
  /** Groups are separated by a hairline, like blocks on an instrument. */
  groups: TelemetryChannel[][];
  /** Changes every reading; give each rail on a page its own seed. */
  seed?: number;
  /** Readings per channel before the loop repeats. */
  samples?: number;
  className?: string;
  style?: CSSProperties;
};

function format(value: number, digits: number): string {
  const s = value.toFixed(digits);
  return value >= 0 ? ` ${s}` : s.replace('-', '−');
}

export function TelemetryRail({
  groups,
  seed = 1,
  samples = 8,
  className,
  style,
}: TelemetryRailProps) {
  const rand = makeSeededRandom(seed);

  return (
    <div
      aria-hidden="true"
      className={className ? `telemetry-rail ${className}` : 'telemetry-rail'}
      style={style}
    >
      {groups.map((group, g) => (
        <div key={g} className="telemetry-rail-group">
          {group.map((ch) => {
            const digits = ch.digits ?? 3;
            const readings = Array.from({ length: samples }, () =>
              format(ch.base + (rand() * 2 - 1) * ch.spread, digits),
            );
            // Staggered periods so channels never tick in lockstep.
            const strip = {
              '--n': samples,
              '--dur': `${(2.4 + rand() * 3.6).toFixed(2)}s`,
              '--delay': `${(-rand() * 4).toFixed(2)}s`,
            } as CSSProperties;
            return (
              <div
                key={ch.label}
                className="telemetry-row"
                data-live={ch.live ? '' : undefined}
              >
                <span className="telemetry-label">{ch.label}</span>
                <span className="telemetry-value">
                  <span className="telemetry-strip" style={strip}>
                    {readings.map((r, i) => (
                      <span key={i}>{r}</span>
                    ))}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
