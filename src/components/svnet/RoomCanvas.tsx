'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { ContextLossGuard } from '@/lib/r3f/ContextLossGuard';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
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
import type { Course, Flights, Loop, PilotId, Vec3 } from '@/lib/svnet/types';

/** The 3D views are dark in both themes (like every canvas on the site), so their colours are fixed. */
export const PILOT_HEX: Record<PilotId, string> = {
  expert: '#e9eef3',
  p4_smoke: '#ff6b5e',
  p4_wide: '#f2b54a',
  p4_beta_wide: '#3ddba0',
};
/** v3 and v4 continue the progression past v1's green: cyan, then blue. v3+ (v3 with its thrust measured in flight) is lime. */
export const STUDENT_HEX = { v3: '#38c6e8', v4: '#7d95ff', v3p: '#b9e34d' } as const;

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
function Room({ data, pointSize = 0.028 }: { data: PointData; pointSize?: number }) {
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
      uniforms: { uSize: { value: pointSize }, uScale: { value: 400 }, uMin: { value: box.min }, uMax: { value: box.max } },
      toneMapped: false,
    });
    return { geometry: g, material: m };
  }, [data, pointSize]);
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
type View = { target: Vec3; camera: Vec3; fit?: number };
const ROOM_VIEW: View = { target: TARGET, camera: CAMERA };

function Fit({ view }: { view: View }) {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  useEffect(() => {
    const k = aspect < 1.5 ? (1.5 / aspect) ** (view.fit ?? 0.85) : 1;
    camera.position.set(...view.target.map((t, a) => t + (view.camera[a] - t) * k) as Vec3);
    camera.lookAt(...view.target);
  }, [camera, aspect, view]);
  return null;
}

function Controls({ view }: { view: View }) {
  return (
    <OrbitControls
      target={view.target}
      enablePan={false}
      enableDamping
      minDistance={3.5}
      maxDistance={22}
      maxPolarAngle={1.32}
      makeDefault
    />
  );
}

function Shell({ children, active, label, view = ROOM_VIEW }: { children: React.ReactNode; active: boolean; label: string; view?: View }) {
  return (
    <Canvas
      className="sv-canvas"
      events={safeCanvasEvents}
      dpr={[1, 2]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: view.camera, fov: 42, near: 0.05, far: 200 }}
      gl={{ antialias: true }}
      aria-label={label}
      role="img"
    >
      <ContextLossGuard />
      <color attach="background" args={['#07090c']} />
      {children}
      <Fit view={view} />
      <Controls view={view} />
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

/**
 * One pilot on the shared clock: a dot and a fading 1 s trail. With `clip`, a
 * pilot that leaves the room is not drawn and a label at the point where it
 * left says how far off it is (the circuit's narrow-data student).
 */
function Pilot({
  three,
  err,
  dt,
  colour,
  clock,
  clip = false,
  size = 0.075,
}: {
  three: Vec3[];
  err: number[];
  dt: number;
  colour: string;
  clock: RefObject<number>;
  clip?: boolean;
  size?: number;
}) {
  const dot = useRef<Mesh>(null);
  const line = useRef<Line2>(null);
  const tag = useRef<Group>(null);
  const tagText = useRef<HTMLSpanElement>(null);
  const base = useMemo(() => new Color(colour), [colour]);
  // Per-frame scratch, written in useFrame (a ref: React never reads it).
  const scratch = useRef({
    pos: new Float32Array((TRAIL + 1) * 3),
    col: new Float32Array((TRAIL + 1) * 3),
    v: [0, 0, 0] as Vec3,
    last: [...three[0]] as Vec3,
  });
  const initial = useMemo(() => Array.from({ length: TRAIL + 1 }, () => three[0]), [three]);

  useFrame(() => {
    const t = clock.current ?? 0;
    const { pos, col, v, last } = scratch.current;
    for (let k = 0; k <= TRAIL; k++) {
      const tk = Math.max(0, t - (TRAIL - k) * dt);
      at(three, tk, dt, v);
      const fade = (k / TRAIL) ** 1.4;
      const under = v[1] < 0 ? Math.max(0, 1 + v[1] / 0.4) : 1; // fades out below the floor
      const keep = !clip || inRoom(v) ? 1 : 0;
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
    at(three, t, dt, v);
    const inside = !clip || (inRoom(v) && v[1] > -0.05);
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
        const i = Math.min(err.length - 1, Math.round(t / dt));
        el.textContent = `${Math.round(err[i])} m off`;
      }
    }
  });

  return (
    <group>
      <Line ref={line} points={initial} vertexColors={initial.map(() => [0, 0, 0] as Vec3)} lineWidth={size < 0.07 ? 2.5 : 3.2} />
      <mesh ref={dot} renderOrder={10}>
        <sphereGeometry args={[size, 16, 12]} />
        <meshBasicMaterial color={colour} toneMapped={false} depthTest={false} transparent />
      </mesh>
      {clip && (
        <group ref={tag} visible={false}>
          <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <span ref={tagText} className="sv-off-tag" style={{ ['--k' as string]: colour, display: 'none' }} />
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
        <Pilot
          key={id}
          three={flights.pilots[id].three}
          err={flights.pilots[id].err_m}
          dt={flights.dt_s}
          colour={PILOT_HEX[id]}
          clock={clock}
          clip={id !== 'expert'}
          size={id === 'expert' ? 0.06 : 0.075}
        />
      ))}
    </Shell>
  );
}

/* -- the courses ------------------------------------------------------------ */

/** A view that frames the course's path and its object, from the same side as the circuit's. */
function courseView(c: Course): View {
  return viewOf([...c.desired_three, ...(c.object ? [c.object.extent_three.lo, c.object.extent_three.hi, c.object.approach_three] : [])]);
}

function viewOf(pts: Vec3[], pull = 0.75): View {
  const lo = [0, 1, 2].map((a) => Math.min(...pts.map((p) => p[a])));
  const hi = [0, 1, 2].map((a) => Math.max(...pts.map((p) => p[a])));
  const target = [0, 1, 2].map((a) => (lo[a] + hi[a]) / 2) as Vec3;
  target[1] = Math.max(0.3, target[1] - 0.4);
  const span = Math.max(hi[0] - lo[0], hi[2] - lo[2], 2.5);
  const dir = [CAMERA[0] - TARGET[0], CAMERA[1] - TARGET[1], CAMERA[2] - TARGET[2]];
  const len = Math.hypot(...dir);
  const dist = span * pull + 2.6;
  return { target, camera: target.map((t, a) => t + (dir[a] / len) * dist) as Vec3 };
}

/** The object the phrase resolved to: its extent as a translucent box (the bundle's lo/hi are per-axis corners, in any order), with the phrase. */
function ObjectBox({ o, phrase, stop }: { o: NonNullable<Course['object']>; phrase: string | null; stop?: boolean }) {
  const { lo, hi } = o.extent_three;
  const mid = [0, 1, 2].map((a) => (lo[a] + hi[a]) / 2) as Vec3;
  const size = [0, 1, 2].map((a) => Math.abs(hi[a] - lo[a])) as Vec3;
  const top: Vec3 = [mid[0], Math.max(lo[1], hi[1]) + 0.12, mid[2]];
  return (
    <group>
      <mesh position={mid} renderOrder={4}>
        <boxGeometry args={size} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.1} depthWrite={false} toneMapped={false} />
      </mesh>
      <lineSegments position={mid} renderOrder={4}>
        <edgesGeometry args={[new BoxGeometry(...size)]} />
        <lineBasicMaterial color="#ffffff" transparent opacity={0.9} toneMapped={false} />
      </lineSegments>
      <group position={top}>
        <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <span className="sv-phrase-tag" data-stop={stop ? '' : undefined}>
            {stop && <strong>stop </strong>}&ldquo;{phrase}&rdquo;
          </span>
        </Html>
      </group>
      <mesh position={o.approach_three} renderOrder={6}>
        <torusGeometry args={[0.13, 0.018, 8, 32]} />
        <meshBasicMaterial color={stop ? STOP_HEX : '#e9eef3'} toneMapped={false} depthTest={false} transparent />
      </mesh>
      {stop && (
        <mesh position={o.approach_three} rotation={[-Math.PI / 2, 0, 0]} renderOrder={6}>
          <circleGeometry args={[0.24, 40]} />
          <meshBasicMaterial color={STOP_HEX} toneMapped={false} depthTest={false} transparent opacity={0.45} side={DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

/** The marker of a planned stop (a disc under the ring), apart from the fly-pasts. */
const STOP_HEX = '#ff9d5c';

export function CoursesCanvas({
  data,
  course,
  dt,
  clock,
  active,
}: {
  data: PointData;
  course: Course;
  dt: number;
  clock: RefObject<number>;
  active: boolean;
}) {
  const view = useMemo(() => courseView(course), [course]);
  const goal = course.object?.approach_three ?? course.desired_three[course.desired_three.length - 1];
  return (
    <Shell active={active} view={view} label={`The ${course.query ? `“${course.query}”` : 'circuit'} course over the room's point cloud: the expert's path, the goal, and students v3 and v4 flying it`}>
      <Room data={data} />
      <Line points={course.desired_three} color={PILOT_HEX.expert} lineWidth={1.6} transparent opacity={0.8} />
      {course.object && <ObjectBox o={course.object} phrase={course.query} />}
      {!course.object && (
        <mesh position={goal} renderOrder={6}>
          <torusGeometry args={[0.13, 0.018, 8, 32]} />
          <meshBasicMaterial color="#e9eef3" toneMapped={false} depthTest={false} transparent />
        </mesh>
      )}
      <Pilot key={`${course.course}-expert`} three={course.flights.expert.three} err={course.flights.expert.err_m} dt={dt} colour={PILOT_HEX.expert} clock={clock} size={0.05} />
      <Pilot key={`${course.course}-v3`} three={course.flights.Maverick_cn.three} err={course.flights.Maverick_cn.err_m} dt={dt} colour={STUDENT_HEX.v3} clock={clock} />
      <Pilot key={`${course.course}-v4`} three={course.flights.Maverick_cnd.three} err={course.flights.Maverick_cnd.err_m} dt={dt} colour={STUDENT_HEX.v4} clock={clock} />
    </Shell>
  );
}

/* -- the three-goal route ---------------------------------------------------- */

/**
 * One sentence, three goals: the planned path, the three objects with their
 * phrases (the stop marked apart from the fly-pasts), and one student's
 * flight; with `both`, the flight with a student per leg too, and where the
 * first hands over to the second.
 */
export function LoopCanvas({ data, loop, clock, active, both }: { data: PointData; loop: Loop; clock: RefObject<number>; active: boolean; both: boolean }) {
  const view = useMemo<View>(() => ({ ...viewOf([...loop.planned.three, ...loop.objects.flatMap((o) => [o.extent_three.lo, o.extent_three.hi])], 0.68), fit: 1.15 }), [loop]);
  const { one_student: one, per_leg: legs } = loop.flights;
  const dt = one.t[1] - one.t[0];
  const handover = useMemo(() => at(legs.three, legs.handover_t[0], dt, [0, 0, 0]), [legs, dt]);
  return (
    <Shell active={active} view={view} label={`The three-goal route over the room's point cloud: the planned path, the three objects and ${both ? 'both flights' : 'the student’s flight'}`}>
      <Room data={data} pointSize={0.05} />
      <Line points={loop.planned.three} color={PILOT_HEX.expert} lineWidth={1.6} transparent opacity={0.8} />
      {loop.objects.map((o) => (
        <ObjectBox key={o.phrase} o={o} phrase={o.phrase} stop={o.stop} />
      ))}
      <Pilot three={one.three} err={NO_ERR} dt={dt} colour={STUDENT_HEX.v3} clock={clock} size={0.09} />
      {both && (
        <>
          <Pilot three={legs.three} err={NO_ERR} dt={dt} colour={STUDENT_HEX.v3p} clock={clock} size={0.09} />
          <group position={handover}>
            <mesh renderOrder={7}>
              <octahedronGeometry args={[0.07, 0]} />
              <meshBasicMaterial color={STUDENT_HEX.v3p} toneMapped={false} depthTest={false} transparent />
            </mesh>
            <Html zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
              <span className="sv-off-tag sv-hand-tag" style={{ ['--k' as string]: STUDENT_HEX.v3p }}>
                handover, {legs.handover_t[0]} s
              </span>
            </Html>
          </group>
        </>
      )}
    </Shell>
  );
}
const NO_ERR: number[] = [];
