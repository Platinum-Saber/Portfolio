'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { ContextLossGuard } from '@/lib/r3f/ContextLossGuard';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
  Uint8BufferAttribute,
  type Group,
  type Mesh,
} from 'three';
import type { Line2 } from 'three-stdlib';
import { safeCanvasEvents } from '@/lib/safeCanvasEvents';
import { cropBox } from '@/lib/semantic/cropBox';
import type { PointData } from '@/lib/semantic/points';
import type { Flights, PilotId, Vec3 } from '@/lib/svnet/types';

/** The 3D views are dark in both themes (like every canvas on the site), so their colours are fixed. */
export const PILOT_HEX: Record<PilotId, string> = {
  expert: '#e9eef3',
  p4_smoke: '#ff6b5e',
  p4_wide: '#f2b54a',
  p4_beta_wide: '#3ddba0',
};

/*
 * The flight's volume (the brief): x -1.7..1.9, y 0.7, z -7.3..0, the floor
 * at y = 0. "In the room" is that, padded; anything outside it is not drawn,
 * and the camera never follows it there.
 */
const ROOM = { min: [-2.6, -0.05, -8.2] as Vec3, max: [2.8, 2.6, 0.9] as Vec3 };
const inRoom = (p: Vec3) => p.every((v, a) => v >= ROOM.min[a] && v <= ROOM.max[a]);
const TARGET: Vec3 = [0.1, 0.35, -3.6];
const CAMERA: Vec3 = [3.9, 5.5, 2.4];
/** Points above this are dropped so the camera can look into the room from above. */
const CEILING = 1.75;

const vertex = /* glsl */ `
  attribute vec3 rgb;
  uniform float uSize;
  uniform float uScale;
  uniform vec3 uMin;
  uniform vec3 uMax;
  varying vec3 vColor;
  varying float vKeep;
  void main() {
    vColor = rgb * 0.62 + vec3(0.015, 0.02, 0.03);
    vKeep = step(uMin.x, position.x) * step(position.x, uMax.x)
          * step(uMin.y, position.y) * step(position.y, uMax.y)
          * step(uMin.z, position.z) * step(position.z, uMax.z);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uSize * uScale / -mv.z, 1.0, 10.0);
  }
`;
const fragment = /* glsl */ `
  varying vec3 vColor;
  varying float vKeep;
  void main() {
    if (vKeep < 0.5) discard;
    vec2 d = gl_PointCoord - 0.5;
    if (dot(d, d) > 0.25) discard;
    gl_FragColor = vec4(vColor, 1.0);
  }
`;

/** The backroom's points in their own colours, dimmed, cut at the ceiling. */
function Room({ data }: { data: PointData }) {
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const { geometry, material } = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(data.xyz, 3));
    g.setAttribute('rgb', new Uint8BufferAttribute(data.rgb, 3, true));
    g.computeBoundingSphere();
    const box = cropBox(data.xyz);
    box.max.y = Math.min(box.max.y, CEILING);
    const m = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { uSize: { value: 0.028 }, uScale: { value: 400 }, uMin: { value: box.min }, uMax: { value: box.max } },
      toneMapped: false,
    });
    return { geometry: g, material: m };
  }, [data]);
  // Size attenuation, as PointsMaterial does it, through the rendered object (R3F owns it).
  const pts = useRef<Points<BufferGeometry, ShaderMaterial>>(null);
  useEffect(() => {
    const m = pts.current?.material;
    if (m) m.uniforms.uScale.value = size.height * 0.5 * dpr;
  }, [material, size.height, dpr]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return <points ref={pts} geometry={geometry} material={material} />;
}

/** Pulls the camera back on narrow (portrait) canvases so the whole circuit stays in frame. */
function Fit() {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  useEffect(() => {
    const k = aspect < 1.5 ? (1.5 / aspect) ** 0.85 : 1;
    camera.position.set(...TARGET.map((t, a) => t + (CAMERA[a] - t) * k) as Vec3);
    camera.lookAt(...TARGET);
  }, [camera, aspect]);
  return null;
}

function Controls() {
  return (
    <OrbitControls
      target={TARGET}
      enablePan={false}
      enableDamping
      minDistance={3.5}
      maxDistance={22}
      maxPolarAngle={1.32}
      makeDefault
    />
  );
}

function Shell({ children, active, label }: { children: React.ReactNode; active: boolean; label: string }) {
  return (
    <Canvas
      className="sv-canvas"
      events={safeCanvasEvents}
      dpr={[1, 2]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: CAMERA, fov: 42, near: 0.05, far: 200 }}
      gl={{ antialias: true }}
      aria-label={label}
      role="img"
    >
      <ContextLossGuard />
      <color attach="background" args={['#07090c']} />
      {children}
      <Fit />
      <Controls />
    </Canvas>
  );
}

/* -- the coverage view ------------------------------------------------------ */

type Rollouts = { p: Vec3[] }[];

function RolloutLines({ rollouts, colour, visible }: { rollouts: Rollouts; colour: string; visible: boolean }) {
  const geometry = useMemo(() => {
    const pos: number[] = [];
    for (const r of rollouts) {
      for (let i = 1; i < r.p.length; i++) pos.push(...r.p[i - 1], ...r.p[i]);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    return g;
  }, [rollouts]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments geometry={geometry} visible={visible}>
      <lineBasicMaterial color={colour} transparent opacity={0.42} depthWrite={false} toneMapped={false} />
    </lineSegments>
  );
}

export function CoverageCanvas({
  data,
  path,
  narrow,
  wide,
  show,
  active,
}: {
  data: PointData;
  path: Vec3[];
  narrow: Rollouts;
  wide: Rollouts;
  show: 'narrow' | 'wide';
  active: boolean;
}) {
  return (
    <Shell active={active} label="The training rollouts around the expert's path, over the room's point cloud">
      <Room data={data} />
      <RolloutLines rollouts={narrow} colour={PILOT_HEX.p4_smoke} visible={show === 'narrow'} />
      <RolloutLines rollouts={wide} colour={PILOT_HEX.p4_wide} visible={show === 'wide'} />
      <Line points={path} color={PILOT_HEX.expert} lineWidth={2} depthTest={false} renderOrder={5} />
    </Shell>
  );
}

/* -- the replay ------------------------------------------------------------- */

const TRAIL = 20; // 1 s at 20 Hz

/** Position at time t (seconds), interpolated between the 0.05 s samples. */
function at(three: Vec3[], t: number, dt: number, out: Vec3): Vec3 {
  const x = Math.min(three.length - 1, Math.max(0, t / dt));
  const i = Math.min(three.length - 2, Math.floor(x));
  const f = x - i;
  for (let a = 0; a < 3; a++) out[a] = three[i][a] * (1 - f) + three[i + 1][a] * f;
  return out;
}

function Pilot({
  id,
  flights,
  clock,
}: {
  id: PilotId;
  flights: Flights;
  clock: RefObject<number>;
}) {
  const p = flights.pilots[id];
  const dt = flights.dt_s;
  const dot = useRef<Mesh>(null);
  const line = useRef<Line2>(null);
  const tag = useRef<Group>(null);
  const tagText = useRef<HTMLSpanElement>(null);
  const base = useMemo(() => new Color(PILOT_HEX[id]), [id]);
  // Per-frame scratch, written in useFrame (a ref: React never reads it).
  const scratch = useRef({
    pos: new Float32Array((TRAIL + 1) * 3),
    col: new Float32Array((TRAIL + 1) * 3),
    v: [0, 0, 0] as Vec3,
    last: [...p.three[0]] as Vec3,
  });
  const initial = useMemo(() => Array.from({ length: TRAIL + 1 }, () => p.three[0]), [p]);

  useFrame(() => {
    const t = clock.current ?? 0;
    const { pos, col, v, last } = scratch.current;
    for (let k = 0; k <= TRAIL; k++) {
      const tk = Math.max(0, t - (TRAIL - k) * dt);
      at(p.three, tk, dt, v);
      const fade = (k / TRAIL) ** 1.4;
      const under = v[1] < 0 ? Math.max(0, 1 + v[1] / 0.4) : 1; // fades out below the floor
      const keep = inRoom(v) ? 1 : 0;
      const w = fade * under * keep;
      pos.set(v, k * 3);
      col[k * 3] = base.r * w;
      col[k * 3 + 1] = base.g * w;
      col[k * 3 + 2] = base.b * w;
    }
    const g = line.current?.geometry;
    if (g) {
      g.setPositions(pos);
      g.setColors(col);
    }
    at(p.three, t, dt, v);
    const inside = inRoom(v) && v[1] > -0.05;
    if (dot.current) {
      dot.current.visible = inside;
      dot.current.position.set(...v);
    }
    if (inside) last.splice(0, 3, ...v);
    if (tag.current) {
      tag.current.visible = !inside;
      tag.current.position.set(...last);
    }
    const el = tagText.current;
    if (el) {
      el.style.display = inside ? 'none' : '';
      if (!inside) {
        const i = Math.min(p.err_m.length - 1, Math.round(t / dt));
        el.textContent = `${Math.round(p.err_m[i])} m off`;
      }
    }
  });

  return (
    <group>
      <Line ref={line} points={initial} vertexColors={initial.map(() => [0, 0, 0] as Vec3)} lineWidth={id === 'expert' ? 2.5 : 3.2} />
      <mesh ref={dot} renderOrder={10}>
        <sphereGeometry args={[id === 'expert' ? 0.06 : 0.075, 16, 12]} />
        <meshBasicMaterial color={PILOT_HEX[id]} toneMapped={false} depthTest={false} transparent />
      </mesh>
      {id !== 'expert' && (
        <group ref={tag} visible={false}>
          <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <span ref={tagText} className="sv-off-tag" style={{ ['--k' as string]: PILOT_HEX[id], display: 'none' }} />
          </Html>
        </group>
      )}
    </group>
  );
}

export function ReplayCanvas({
  data,
  flights,
  clock,
  active,
}: {
  data: PointData;
  flights: Flights;
  clock: RefObject<number>;
  active: boolean;
}) {
  const ids: PilotId[] = ['expert', 'p4_smoke', 'p4_wide', 'p4_beta_wide'];
  return (
    <Shell active={active} label="Replay: the expert and the three students flying the circuit over the room's point cloud">
      <Room data={data} />
      <Line points={flights.desired.three} color={PILOT_HEX.expert} lineWidth={1.1} transparent opacity={0.55} />
      {flights.waypoints.map((w) => (
        <mesh key={w.id} position={w.three}>
          <octahedronGeometry args={[0.05, 0]} />
          <meshBasicMaterial color="#9aa4b1" toneMapped={false} />
        </mesh>
      ))}
      {ids.map((id) => (
        <Pilot key={id} id={id} flights={flights} clock={clock} />
      ))}
    </Shell>
  );
}
