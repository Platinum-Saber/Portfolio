import type { Ref } from 'react';
import type { Zone } from '@/lib/explore/zones';

/**
 * The flight instruments over /explore - R4, docs/REDESIGN-TELEMETRY.md.
 *
 * Plain DOM, all `aria-hidden`: everything here is a visual echo of
 * information the page already gives in text (the found counter, the
 * nearest-marker line, the jump list). Nothing here is ever re-rendered by
 * React while flying - `driveHud` (driveHud.ts) moves and fills these
 * elements straight from the render loop, found by their data attributes.
 *
 *   heading tape   top centre, the compass strip a pilot reads heading off
 *   callouts       a name tag on each marker within ~60 m, fading with distance
 *   mini-map       bottom left, north up: the route, the markers, the craft
 */
const TAPE_FROM = -90;
const TAPE_TO = 450;
export const TAPE_PX_PER_DEG = 4;

const CARDINAL: Record<number, string> = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };

export function FlightHud({
  ref,
  zones,
  flying,
  showMap,
  mapRaised,
  reading,
}: {
  /** A marker's panel is open: the top-centre tape and the tags step back. */
  reading: boolean;
  ref: Ref<HTMLDivElement>;
  zones: Zone[];
  flying: boolean;
  /** Off on touch screens: bottom left is where the left thumb stick goes. */
  showMap: boolean;
  /** Fullscreen puts a text readout in the bottom-left corner. */
  mapRaised: boolean;
}) {
  const ticks: number[] = [];
  for (let d = TAPE_FROM; d <= TAPE_TO; d += 10) ticks.push(d);

  return (
    <div
      ref={ref}
      className="fhud"
      aria-hidden="true"
      data-flying={flying ? '' : undefined}
      data-reading={reading ? '' : undefined}
    >
      <div className="fhud-tape">
        <div className="fhud-tape-strip" data-hud="tape">
          {ticks.map((d) => {
            const deg = ((d % 360) + 360) % 360;
            const label = CARDINAL[deg] ?? (deg % 30 === 0 ? String(deg).padStart(3, '0') : null);
            return (
              <span
                key={d}
                className={label ? 'fhud-tick fhud-tick-major' : 'fhud-tick'}
                style={{ left: (d - TAPE_FROM) * TAPE_PX_PER_DEG }}
                data-cardinal={CARDINAL[deg] ? '' : undefined}
              >
                {label}
              </span>
            );
          })}
        </div>
        <span className="fhud-tape-caret" />
      </div>

      {zones.map((zone) => (
        <div key={zone.id} className="fhud-callout" data-callout={zone.id} data-kind={zone.kind}>
          <span className="fhud-callout-name">{zone.label}</span>
          <span className="fhud-callout-dist" data-dist="" />
        </div>
      ))}

      {showMap && (
        <div className="fhud-map hud-frame" data-raised={mapRaised ? '' : undefined}>
          <canvas data-hud="map" width={150} height={150} />
        </div>
      )}
    </div>
  );
}

export const TAPE_ORIGIN = TAPE_FROM;
