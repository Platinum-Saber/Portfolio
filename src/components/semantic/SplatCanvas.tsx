'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import {
  BufferAttribute,
  BufferGeometry,
  Points,
  ShaderMaterial,
  Uint8BufferAttribute,
  Vector3,
  type PerspectiveCamera,
} from 'three';
import type { Candidate, PointQuery, Vec3 } from '@/lib/semantic/types';
import { heatGlsl } from '@/lib/semantic/heat';
import type { SplatData } from '@/lib/semantic/splat';
import { GaussianSplat } from './GaussianSplat';
import { safeCanvasEvents } from '@/lib/safeCanvasEvents';
import type { PointData } from './SplatStage';

/** The parts of drei's OrbitControls this file uses (it is typed loosely on the store). */
type Orbit = {
  target: Vector3;
  update: () => void;
  addEventListener: (type: string, fn: () => void) => void;
  removeEventListener: (type: string, fn: () => void) => void;
};

const CLOUD = 'ova-cloud';
const GOAL = '#3ddba0';
const REJECT = '#ff6b5e';

/*
 * The point shader. Colour = mix(the splat's own colour, heat(relevancy),
 * smoothstep(0.5, 0.75, relevancy)), the brief's rule, with the ramp spread
 * over 0.5..0.8 (where the queries peak) and nothing lit below the query's
 * own floor (0.50, or 0.55 with LERF's negatives). Two
 * relevancy attributes cross-fade when the query changes. The far outliers
 * of the splat (the bounds reach about 28 m) are clipped to the room's box.
 * GLSL ES 3.0 (three's WebGL2 programs); no backticks in here.
 */
const vertex = /* glsl */ `
  attribute vec3 rgb;
  attribute float relA;
  attribute float relB;
  uniform float uMix;
  uniform float uFloorA;
  uniform float uFloorB;
  uniform float uSize;
  uniform float uScale;
  uniform vec3 uMin;
  uniform vec3 uMax;
  varying vec3 vColor;
  varying float vKeep;
  ${heatGlsl()}
  vec3 heat(float u) {
    float x = clamp(u, 0.0, 1.0) * 6.0;
    int i = int(min(floor(x), 5.0));
    return mix(HEAT[i], HEAT[i + 1], x - float(i));
  }
  vec3 shade(float rel, float fl) {
    vec3 base = rgb * 0.72 + vec3(0.02, 0.025, 0.035);
    float w = smoothstep(0.5, 0.75, rel) * step(fl - 0.0001, rel);
    return mix(base, heat((rel - 0.5) / 0.3), w);
  }
  void main() {
    vec3 cA = shade(relA, uFloorA);
    vec3 cB = shade(relB, uFloorB);
    vColor = mix(cA, cB, uMix);
    vKeep = step(uMin.x, position.x) * step(position.x, uMax.x)
          * step(uMin.y, position.y) * step(position.y, uMax.y)
          * step(uMin.z, position.z) * step(position.z, uMax.z);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float lit = max(smoothstep(0.5, 0.75, relA) * step(uFloorA, relA) * (1.0 - uMix), smoothstep(0.5, 0.75, relB) * step(uFloorB, relB) * uMix);
    gl_PointSize = clamp(uSize * (1.0 + 0.6 * lit) * uScale / -mv.z, 1.0, 14.0);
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

/** 1st and 99th percentile per axis: the room without the splat's floaters. */
function cropBox(xyz: Float32Array): { min: Vector3; max: Vector3 } {
  const n = xyz.length / 3;
  const lo: number[] = [];
  const hi: number[] = [];
  for (let a = 0; a < 3; a++) {
    const v = new Float32Array(n);
    for (let i = 0; i < n; i++) v[i] = xyz[i * 3 + a];
    v.sort();
    const pad = 0.25;
    lo.push(v[Math.floor(n * 0.01)] - pad);
    hi.push(v[Math.floor(n * 0.99)] + pad);
  }
  return { min: new Vector3(...lo), max: new Vector3(...hi) };
}

function Cloud({ data, query, reduced }: { data: PointData; query: number; reduced: boolean }) {
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  const { geometry, material, rel } = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(data.xyz, 3));
    g.setAttribute('rgb', new Uint8BufferAttribute(data.rgb, 3, true));
    const rel = data.rel.map((r) => new Uint8BufferAttribute(r, 1, true));
    g.setAttribute('relA', rel[0]);
    g.setAttribute('relB', rel[0]);
    g.computeBoundingSphere();
    const box = cropBox(data.xyz);
    const floor = data.meta.queries[0].floor;
    const m = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uMix: { value: 1 },
        uFloorA: { value: floor },
        uFloorB: { value: floor },
        uSize: { value: 0.03 },
        uScale: { value: 400 },
        uMin: { value: box.min },
        uMax: { value: box.max },
      },
      toneMapped: false,
    });
    return { geometry: g, material: m, rel };
  }, [data]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  // Everything below changes the live objects through the rendered <points>,
  // which R3F owns, rather than the memoised values themselves.
  const pts = useRef<Points<BufferGeometry, ShaderMaterial>>(null);

  // Size attenuation, as PointsMaterial does it: half the drawing-buffer height.
  useEffect(() => {
    const m = pts.current?.material;
    if (m) m.uniforms.uScale.value = size.height * 0.5 * dpr;
  }, [size.height, dpr, material]);

  // Query change: what is on screen becomes A, the new query B, and uMix runs 0 -> 1.
  const shown = useRef(0);
  useEffect(() => {
    const p = pts.current;
    const from = shown.current;
    if (!p || from === query) return;
    p.geometry.setAttribute('relA', rel[from]);
    p.geometry.setAttribute('relB', rel[query]);
    const u = p.material.uniforms;
    u.uFloorA.value = data.meta.queries[from].floor;
    u.uFloorB.value = data.meta.queries[query].floor;
    u.uMix.value = reduced ? 1 : 0;
    shown.current = query;
  }, [query, rel, data, reduced]);

  // The cross-fade, reached through the frame state (the compiler keeps refs
  // used in effects read-only inside the frame callback).
  useFrame((state, dt) => {
    const p = state.scene.getObjectByName(CLOUD) as Points<BufferGeometry, ShaderMaterial> | undefined;
    const u = p?.material.uniforms.uMix;
    if (u && u.value < 1) u.value = Math.min(1, u.value + dt / 0.6);
  });

  return <points ref={pts} name={CLOUD} geometry={geometry} material={material} frustumCulled={false} />;
}

const EDGES: [number, number][] = [
  [0, 1], [1, 3], [3, 2], [2, 0],
  [4, 5], [5, 7], [7, 6], [6, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

function boxSegments(min: Vec3, max: Vec3): Vec3[] {
  const c: Vec3[] = [];
  for (let i = 0; i < 8; i++) c.push([i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]]);
  return EDGES.flatMap(([a, b]) => [c[a], c[b]]);
}

function Boxes({ q }: { q: PointQuery }) {
  const goal = q.candidates.find((c) => c.rank === 1);
  return (
    <group>
      {q.candidates.map((c) => {
        const isGoal = c.rank === 1 && q.accepted;
        const lead = c.rank === 1;
        return (
          <group key={`${q.text}-${q.negatives.length}-${c.rank}`}>
            <Line
              points={boxSegments(c.box_min, c.box_max)}
              segments
              color={isGoal ? GOAL : REJECT}
              lineWidth={isGoal ? 2.6 : lead ? 2 : 1.3}
              dashed={!isGoal}
              dashSize={0.08}
              gapSize={0.06}
              transparent
              opacity={isGoal || lead ? 1 : 0.7}
              depthTest={false}
              renderOrder={ON_TOP}
            />
            <Html position={[c.box_max[0], c.box_max[1], c.box_max[2]]} zIndexRange={[20, 0]} className="ova-box-tag" style={{ pointerEvents: 'none' }}>
              <span data-goal={isGoal ? '' : undefined}>
                #{c.rank}
                <span className="ova-faint"> · rel #{c.relevancy_rank}</span>
              </span>
            </Html>
          </group>
        );
      })}
      {goal && q.accepted && <Approach c={goal} />}
    </group>
  );
}

/** Boxes and the approach line draw after the splat (a transparent pass of
 * its own), so the Gaussians never hide them. */
const ON_TOP = 1000;

function Approach({ c }: { c: Candidate }) {
  return (
    <group>
      <mesh position={c.approach}>
        <sphereGeometry args={[0.06, 16, 12]} />
        <meshBasicMaterial color={GOAL} toneMapped={false} />
      </mesh>
      <Line points={[c.approach, c.centroid]} color={GOAL} lineWidth={1} dashed dashSize={0.05} gapSize={0.05} transparent opacity={0.8} renderOrder={ON_TOP} />
    </group>
  );
}

/** Eases the orbit camera to frame the current query's lead candidate, from the side its approach point is on. */
/**
 * The splat is sharp from where the photos were taken and smeared from
 * outside the room, so in splat mode the camera moves to the capture position
 * nearest the points view's framing (at least 2.5 m from the target).
 */
function nearestCapture(ideal: Vector3, target: Vector3, capture: Vector3[]): Vector3 {
  let best: Vector3 | null = null;
  let bestD = Infinity;
  for (const c of capture) {
    if (c.distanceTo(target) < 2.5) continue; // far enough to look across, not up
    const d = c.distanceToSquared(ideal);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return (best ?? ideal).clone();
}

function Framer({
  q,
  reduced,
  home,
  capture,
}: {
  q: PointQuery | null;
  reduced: boolean;
  home: { pos: Vector3; target: Vector3 };
  capture: Vector3[] | null;
}) {
  const controls = useThree((s) => s.controls) as unknown as Orbit | null;
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const goal = useRef({ pos: home.pos.clone(), target: home.target.clone(), easing: true });

  useEffect(() => {
    const c = q?.candidates.find((k) => k.rank === 1);
    if (!c) {
      const pos = capture ? nearestCapture(home.pos, home.target, capture) : home.pos.clone();
      goal.current = { pos, target: home.target.clone(), easing: true };
    } else {
      const target = new Vector3(...c.centroid);
      const dir = new Vector3(...c.approach).sub(target).setY(0);
      if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
      dir.normalize();
      // Far enough back to see the whole box (the LERF ceiling-fan box spans the ceiling).
      const diag = new Vector3(...c.box_max).sub(new Vector3(...c.box_min)).length();
      const dist = Math.min(9, Math.max(2.6, diag * 1.35));
      const ideal = target.clone().addScaledVector(dir, dist).add(new Vector3(0, 0.38 * dist, 0));
      const pos = capture ? nearestCapture(ideal, target, capture) : ideal;
      goal.current = { pos, target, easing: true };
    }
    if (reduced && controls) {
      camera.position.copy(goal.current.pos);
      controls.target.copy(goal.current.target);
      controls.update();
      goal.current.easing = false;
    }
  }, [q, reduced, controls, camera, home, capture]);

  // A drag takes over from the easing.
  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      goal.current.easing = false;
    };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  useFrame((_, dt) => {
    const g = goal.current;
    if (!g.easing || !controls) return;
    const k = 1 - Math.exp(-dt * 3.2);
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.target, k);
    controls.update();
    if (camera.position.distanceToSquared(g.pos) < 1e-4 && controls.target.distanceToSquared(g.target) < 1e-4) g.easing = false;
  });
  return null;
}

/**
 * The canvas: one THREE.Points draw call for the cloud, drei lines for the
 * boxes, orbit controls. The frame loop runs only while the stage is shown;
 * the device pixel ratio is capped at 2.
 */
type SplatProps = {
  data: PointData;
  query: number;
  active: boolean;
  reduced: boolean;
  /** 'splat' shows the real Gaussians in place of the points. */
  mode?: 'points' | 'splat';
  splat?: SplatData | null;
  onSplatReady?: () => void;
  onSplatError?: (message: string) => void;
};

export function SplatCanvas({ data, query, active, reduced, mode = 'points', splat, onSplatReady, onSplatError }: SplatProps) {
  const splatOn = mode === 'splat';
  const q = data.meta.queries[query] ?? null;
  const home = useMemo(() => {
    const cp = data.meta.camera_positions;
    const t = cp.reduce((a, p) => a.add(new Vector3(...p)), new Vector3()).divideScalar(cp.length);
    return { target: t, pos: t.clone().add(new Vector3(2.6, 2.2, 3.6)) };
  }, [data]);
  const capture = useMemo(() => data.meta.camera_positions.map((p) => new Vector3(...p)), [data]);

  return (
    <Canvas
      events={safeCanvasEvents}
      className="ova-canvas"
      dpr={[1, 2]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: home.pos.toArray(), fov: 55, near: 0.05, far: 200 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      aria-label={`${splatOn ? 'Gaussian splat' : '3D point cloud'} of the backroom${q ? `, coloured by relevancy to “${q.text}”` : ''}`}
    >
      <color attach="background" args={['#06080c']} />
      <group visible={!splatOn}>
        <Cloud data={data} query={query} reduced={reduced} />
      </group>
      {splat && (
        <GaussianSplat
          data={splat}
          query={query}
          visible={splatOn}
          onReady={() => onSplatReady?.()}
          onError={(m) => onSplatError?.(m)}
        />
      )}
      {q && <Boxes q={q} />}
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={0.6} maxDistance={14} target={home.target.toArray()} />
      <Framer q={q} reduced={reduced} home={home} capture={splatOn ? capture : null} />
    </Canvas>
  );
}
