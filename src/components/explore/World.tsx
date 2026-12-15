'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, type Group } from 'three';
import { tourOrder } from '@/lib/explore/terrain';
import { FlightPath, Waypoints } from './FlightPath';
import { Terrain } from './Terrain';
import { WORLD_HALF, ZONE_RADIUS, type Zone } from '@/lib/explore/zones';

const ACCENT = '#3ddba0';
const AMBER = '#e0a458';
const STRUCTURE = '#2c3946';

export const zoneColor = (kind: Zone['kind']) =>
  kind === 'project' ? ACCENT : AMBER;

/** The edge of the world, drawn so nobody wonders whether they can leave. */
function Boundary() {
  const geometry = useMemo(() => {
    const h = 26;
    const s = WORLD_HALF;
    const positions: number[] = [];
    const corners: Array<[number, number]> = [
      [-s, -s],
      [s, -s],
      [s, s],
      [-s, s],
    ];
    for (let i = 0; i < 4; i += 1) {
      const [ax, az] = corners[i];
      const [bx, bz] = corners[(i + 1) % 4];
      positions.push(ax, 0, az, bx, 0, bz);
      positions.push(ax, h, az, bx, h, bz);
      positions.push(ax, 0, az, ax, h, az);
      // A few horizontal rungs so the wall reads as a surface, not four lines.
      for (let r = 1; r < 4; r += 1) {
        positions.push(ax, (h * r) / 4, az, bx, (h * r) / 4, bz);
      }
    }
    const buffer = new BufferGeometry();
    buffer.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(positions), 3),
    );
    return buffer;
  }, []);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color={STRUCTURE} transparent opacity={0.35} />
    </lineSegments>
  );
}

function Marker({
  zone,
  discovered,
  active,
  reducedMotion,
}: {
  zone: Zone;
  discovered: boolean;
  active: boolean;
  reducedMotion: boolean;
}) {
  const ring = useRef<Group>(null);
  const color = zoneColor(zone.kind);
  const [x, y, z] = zone.position;

  // Accumulated from `delta` rather than read off `state.clock`: THREE.Clock is
  // deprecated as of three r183, and r3f still constructs one internally. Nothing
  // here needs its wall-clock semantics, so this is one less thing to fix when
  // the upstream store moves to THREE.Timer.
  const elapsed = useRef(0);

  useFrame((_state, delta) => {
    if (!ring.current) return;
    // Under prefers-reduced-motion the markers hold still. They are decoration -
    // the drone's own movement is the visitor's doing and stays.
    if (reducedMotion) return;
    elapsed.current += delta;
    ring.current.rotation.y += delta * (active ? 1.4 : 0.5);
    // Undiscovered markers bob, which is what makes them read as "come here"
    // from across the map. Once found they settle.
    ring.current.position.y = discovered
      ? 0
      : Math.sin(elapsed.current * 1.6) * 0.5;
  });

  return (
    <group position={[x, y, z]}>
      <group ref={ring}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[ZONE_RADIUS * 0.32, ZONE_RADIUS * 0.36, 32]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={active ? 0.95 : discovered ? 0.5 : 0.75}
            side={2}
          />
        </mesh>
        <mesh>
          <octahedronGeometry args={[0.9, 0]} />
          <meshBasicMaterial
            color={color}
            wireframe
            transparent
            opacity={active ? 0.9 : 0.55}
          />
        </mesh>
      </group>

    </group>
  );
}

export function World({
  zones,
  discovered,
  activeId,
  reducedMotion,
}: {
  zones: Zone[];
  discovered: ReadonlySet<string>;
  activeId: string | null;
  reducedMotion: boolean;
}) {
  const route = useMemo(() => tourOrder(zones), [zones]);

  return (
    <>
      {/* R4: contour ground, ridges, route and waypoints replace the city
          plate, the wireframe skyline and the matte floor. The parallax the
          skyline used to give now comes from the contours, the ridges and
          the route itself. */}
      <Terrain />
      <Boundary />
      <FlightPath route={route} reducedMotion={reducedMotion} />
      <Waypoints
        zones={zones}
        discovered={discovered}
        activeId={activeId}
        reducedMotion={reducedMotion}
      />

      {zones.map((zone) => (
        <Marker
          key={zone.id}
          zone={zone}
          discovered={discovered.has(zone.id)}
          active={activeId === zone.id}
          reducedMotion={reducedMotion}
        />
      ))}
    </>
  );
}
