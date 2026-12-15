'use client';

import { useMemo } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { DroneComponent } from '@/lib/drone';
import { ExplodeFollow } from './AirframeModel';

/**
 * A numbered marker pushed clear of the airframe, with a leader line back to
 * the component it points at - the instrument-panel convention, and the only
 * way six labels on a 30 cm airframe stay separable from every angle.
 *
 * Deliberately no `distanceFactor`: markers keep a constant screen size, so
 * they stay a reliable tap target on a phone instead of shrinking with depth.
 */
export function Hotspot({
  component,
  index,
  active,
  dimmed = false,
  onSelect,
  explode,
  exploded,
}: {
  /** Eased 0..1: the marker rides along with its part. */
  explode: { readonly current: number };
  /** The view is (heading) apart: show what the part is wired to. */
  exploded: boolean;
  component: DroneComponent;
  index: number;
  active: boolean;
  /** Another component is selected: step back so the selected one leads. */
  dimmed?: boolean;
  onSelect: (id: string) => void;
}) {
  const leader = useMemo(() => {
    const points = [
      new THREE.Vector3(...component.position),
      new THREE.Vector3(...component.marker),
    ];
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [component.position, component.marker]);

  return (
    <ExplodeFollow offset={component.explode} explode={explode}>
      <line>
        <primitive object={leader} attach="geometry" />
        <lineBasicMaterial
          color="#3ddba0"
          transparent
          opacity={active ? 0.7 : dimmed ? 0.1 : 0.28}
        />
      </line>

      {/* Anchor dot on the component itself. */}
      <mesh position={component.position}>
        <sphereGeometry args={[0.006, 8, 8]} />
        <meshBasicMaterial
          color="#3ddba0"
          transparent
          opacity={active ? 1 : dimmed ? 0.2 : 0.6}
        />
      </mesh>

      <group position={component.marker}>
        <Html center zIndexRange={[20, 0]}>
          {/* Relative box the size of the button, so `center` still centres
              the number and the wire label hangs off its right side. */}
          <div className="relative">
          <button
            type="button"
            onClick={() => onSelect(component.id)}
            aria-label={`${component.name} - ${component.short}`}
            aria-pressed={active}
            className="grid size-7 cursor-pointer place-items-center rounded-full border font-mono text-[11px] transition-[transform,opacity] hover:scale-110 hover:opacity-100"
            style={{
              borderColor: active
                ? 'var(--accent)'
                : 'color-mix(in srgb, var(--accent) 50%, transparent)',
              backgroundColor: active
                ? 'var(--accent)'
                : 'rgba(14, 17, 20, 0.85)',
              color: active ? '#0e1114' : 'var(--accent)',
              opacity: dimmed ? 0.45 : 1,
              boxShadow: active
                ? '0 0 0 5px color-mix(in srgb, var(--accent) 20%, transparent)'
                : 'none',
            }}
          >
            {index + 1}
          </button>
          {exploded && component.wire && (
            // Beside the marker rather than under it, so the number stays
            // the tap target. Text, not a tooltip: it is the point of the
            // exploded view, and has to be readable without hovering.
            <span
              className="pointer-events-none absolute top-1/2 left-full ml-2 w-max max-w-[13rem] -translate-y-1/2 rounded-md px-2 py-1 font-mono text-[10px] leading-snug"
              style={{
                color: '#cfe9e0',
                backgroundColor: 'rgba(14, 17, 20, 0.85)',
                borderLeft: '2px solid #e8a23a',
                opacity: dimmed ? 0.45 : 1,
              }}
            >
              {component.wire}
            </span>
          )}
          </div>
        </Html>
      </group>
    </ExplodeFollow>
  );
}
