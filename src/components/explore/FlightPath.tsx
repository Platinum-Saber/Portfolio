'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  type Mesh,
  PlaneGeometry,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
} from 'three';
import { heightAt } from '@/lib/explore/terrain';
import { ZONE_RADIUS, type Zone } from '@/lib/explore/zones';
import { FOG_COLOR, FOG_DENSITY, FOG_GLSL } from './Terrain';
import { zoneColor } from './World';

/**
 * The route and the waypoints - R4, docs/REDESIGN-TELEMETRY.md.
 *
 * FlightPath: one tube through every marker in tour order, with dashes that
 * flow along it - the planned route, drawn the way a ground station draws a
 * mission. One draw call.
 *
 * Waypoints: a reticle on the ground under every marker and a beam up to it,
 * as two InstancedMeshes. These replace the per-marker landing ring and beam
 * meshes, taking the markers from four draw calls each to two.
 */
function fogUniforms() {
  return {
    uFogColor: { value: new Color(FOG_COLOR) },
    uFogDensity: { value: FOG_DENSITY },
  };
}

const PATH_VERT = /* glsl */ `
varying float vAlong;
varying float vViewDepth;
uniform float uLength;
void main() {
  vAlong = uv.x * uLength;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const PATH_FRAG = /* glsl */ `
varying float vAlong;
varying float vViewDepth;
uniform float uTime;
uniform vec3 uColor;
${FOG_GLSL}
void main() {
  // A 3 m dash cycle moving toward the end of the route.
  float phase = fract(vAlong / 3.0 - uTime * 0.5);
  float dash = smoothstep(0.0, 0.08, phase) * (1.0 - smoothstep(0.45, 0.55, phase));
  float a = 0.28 + 0.72 * dash;
  vec3 col = applyFog(uColor * a, vViewDepth);
  // Additive: fade toward black, not toward the fog colour, with distance.
  float fade = exp(-uFogDensity * uFogDensity * vViewDepth * vViewDepth);
  gl_FragColor = vec4(col * fade, 1.0);
}`;

export function FlightPath({
  route,
  reducedMotion,
}: {
  route: Zone[];
  reducedMotion: boolean;
}) {
  const { geometry, material } = useMemo(() => {
    const points = route.map((zone) => new Vector3(...zone.position));
    const curve = new CatmullRomCurve3(points, false, 'centripetal', 0.5);
    const length = curve.getLength();
    const geometry = new TubeGeometry(curve, Math.ceil(length * 1.5), 0.09, 6, false);
    const material = new ShaderMaterial({
      vertexShader: PATH_VERT,
      fragmentShader: PATH_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uLength: { value: length },
        uColor: { value: new Color('#3ddba0') },
        ...fogUniforms(),
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    return { geometry, material };
  }, [route]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  // Reached through the mesh, as in Ribbon.tsx: the React compiler (rightly)
  // refuses writes to a value a hook returned.
  const mesh = useRef<Mesh>(null);
  useFrame((_state, delta) => {
    const m = mesh.current?.material as ShaderMaterial | undefined;
    if (m && !reducedMotion) m.uniforms.uTime.value += delta;
  });

  return <mesh ref={mesh} geometry={geometry} material={material} />;
}

const RETICLE_VERT = /* glsl */ `
attribute vec3 aColor;
attribute float aState;
varying vec2 vP;
varying vec3 vColor;
varying float vState;
varying float vViewDepth;
uniform float uTime;
void main() {
  vP = position.xz; // the plane lies flat, so its 2D coordinates are x and z
  vColor = aColor;
  vState = aState;
  // Undiscovered reticles breathe, like the markers above them bob.
  float pulse = aState > 0.6 && aState < 0.9 ? 1.0 + 0.05 * sin(uTime * 2.0 + instanceMatrix[3].x) : 1.0;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position * pulse, 1.0);
  vViewDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const RETICLE_FRAG = /* glsl */ `
varying vec2 vP;
varying vec3 vColor;
varying float vState;
varying float vViewDepth;
uniform float uTime;
${FOG_GLSL}
float band(float v, float c, float w) {
  float aa = fwidth(v);
  return smoothstep(c - w - aa, c - w, v) * (1.0 - smoothstep(c + w, c + w + aa, v));
}
void main() {
  float r = length(vP);
  float ang = atan(vP.y, vP.x);
  float outer = band(r, 0.97, 0.025);
  // Four ticks pointing in, like a gun-sight.
  float ticks = band(r, 0.86, 0.09) * step(0.92, abs(cos(ang * 2.0)));
  // Dashed inner ring that turns slowly.
  float dashes = band(r, 0.7, 0.012) * step(0.5, fract((ang + uTime * 0.25) * 24.0 / 6.2832));
  float a = max(max(outer, ticks * 0.7), dashes * 0.6) * vState * 0.85;
  if (a < 0.01) discard;
  float fade = exp(-uFogDensity * uFogDensity * vViewDepth * vViewDepth);
  gl_FragColor = vec4(vColor * a * fade, 1.0);
}`;

const BEAM_VERT = /* glsl */ `
attribute vec3 aColor;
varying vec3 vColor;
varying float vViewDepth;
varying float vY;
void main() {
  vColor = aColor;
  vY = position.y + 0.5;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vViewDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const BEAM_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vViewDepth;
varying float vY;
${FOG_GLSL}
void main() {
  // Brighter at the marker end, so it reads as hanging from it.
  float a = 0.12 + 0.22 * vY;
  float fade = exp(-uFogDensity * uFogDensity * vViewDepth * vViewDepth);
  gl_FragColor = vec4(vColor * a * fade, 1.0);
}`;

export function Waypoints({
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
  const reticleRef = useRef<InstancedMesh>(null);
  const { reticles, beams } = useMemo(() => {
    const n = zones.length;
    const colors = new Float32Array(n * 3);
    zones.forEach((zone, i) => new Color(zoneColor(zone.kind)).toArray(colors, i * 3));
    const stateAttr = new InstancedBufferAttribute(new Float32Array(n).fill(0.75), 1);

    const plane = new PlaneGeometry(2, 2);
    plane.rotateX(-Math.PI / 2);
    const reticleMat = new ShaderMaterial({
      vertexShader: RETICLE_VERT,
      fragmentShader: RETICLE_FRAG,
      uniforms: { uTime: { value: 0 }, ...fogUniforms() },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    plane.setAttribute('aColor', new InstancedBufferAttribute(colors, 3));
    plane.setAttribute('aState', stateAttr);
    const reticles = new InstancedMesh(plane, reticleMat, n);

    const cylinder = new CylinderGeometry(0.04, 0.04, 1, 6, 1, true);
    cylinder.setAttribute('aColor', new InstancedBufferAttribute(colors.slice(), 3));
    const beamMat = new ShaderMaterial({
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      uniforms: fogUniforms(),
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const beams = new InstancedMesh(cylinder, beamMat, n);

    const m = new Matrix4();
    zones.forEach((zone, i) => {
      const [x, y, z] = zone.position;
      const ground = heightAt(x, z);
      m.makeScale(ZONE_RADIUS, 1, ZONE_RADIUS).setPosition(x, ground + 0.06, z);
      reticles.setMatrixAt(i, m);
      const h = y - ground;
      m.makeScale(1, h, 1).setPosition(x, ground + h / 2, z);
      beams.setMatrixAt(i, m);
    });
    // The instances span the whole map; the default bounding sphere is the
    // base geometry's, which would cull them all as soon as the origin left
    // the view.
    reticles.frustumCulled = false;
    beams.frustumCulled = false;
    return { reticles, beams };
  }, [zones]);

  useEffect(
    () => () => {
      for (const mesh of [reticles, beams]) {
        mesh.geometry.dispose();
        (mesh.material as ShaderMaterial).dispose();
        mesh.dispose();
      }
    },
    [reticles, beams],
  );

  // Found / active state goes in at most once per change, from the loop
  // rather than an effect (same reason as the uniforms - see FlightPath).
  const stateKey = `${activeId ?? ''}|${[...discovered].join(',')}`;
  const applied = useRef<{ key: string; mesh: InstancedMesh | null }>({ key: '', mesh: null });
  useFrame((_state, delta) => {
    const mesh = reticleRef.current;
    if (!mesh) return;
    if (applied.current.key !== stateKey || applied.current.mesh !== mesh) {
      applied.current = { key: stateKey, mesh };
      const attr = mesh.geometry.getAttribute('aState');
      zones.forEach((zone, i) => {
        attr.setX(i, zone.id === activeId ? 1 : discovered.has(zone.id) ? 0.45 : 0.75);
      });
      attr.needsUpdate = true;
    }
    const m = mesh.material as ShaderMaterial;
    if (!reducedMotion) m.uniforms.uTime.value += delta;
  });

  return (
    <>
      <primitive ref={reticleRef} object={reticles} />
      <primitive object={beams} />
    </>
  );
}
