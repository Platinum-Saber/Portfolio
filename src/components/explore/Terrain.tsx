'use client';

import { useMemo } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { makeSeededRandom } from '@/lib/random';
import { heightAt } from '@/lib/explore/terrain';
import { WORLD_HALF } from '@/lib/explore/zones';

/**
 * The ground of /explore - R4, docs/REDESIGN-TELEMETRY.md.
 *
 * A survey map rather than a city: contour lines every 30 cm of height,
 * a brighter line every 1.5 m, and a 4 m grid, all drawn in one fragment
 * shader on a displaced plane. `fwidth()` keeps every line one pixel wide at
 * any distance, so it neither shimmers up close nor fills in far away.
 *
 * Replaces three things: the matte ground plane, drei's <Grid>, and the
 * city.glb plate (a uniform tower grid that also cost a model download).
 *
 * Fog is done here by hand, matching the scene's FogExp2 (FOG_DENSITY), with
 * a faint scanline grain that grows with depth - the look of a depth camera's
 * noisy far range.
 */
export const FOG_COLOR = '#0b0e11';
export const FOG_DENSITY = 0.011;

const SIZE = 200;
const SEGMENTS = 200;

/** Shared GLSL: exponential fog plus depth grain. Expects vViewDepth. */
export const FOG_GLSL = /* glsl */ `
uniform vec3 uFogColor;
uniform float uFogDensity;
vec3 applyFog(vec3 col, float depth) {
  float f = 1.0 - exp(-uFogDensity * uFogDensity * depth * depth);
  // Scanline grain, strongest in the far range where a depth sensor is noisiest.
  float grain = (fract(gl_FragCoord.y * 0.5) < 0.5 ? 1.0 : 0.0) * 0.06 * smoothstep(20.0, 120.0, depth);
  return mix(col, uFogColor, clamp(f, 0.0, 1.0)) * (1.0 - grain);
}
`;

const GROUND_VERT = /* glsl */ `
varying float vHeight;
varying vec2 vXZ;
varying float vViewDepth;
void main() {
  vHeight = position.y;
  vXZ = position.xz;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const GROUND_FRAG = /* glsl */ `
varying float vHeight;
varying vec2 vXZ;
varying float vViewDepth;
uniform vec3 uBase;
uniform vec3 uContour;
uniform vec3 uMajor;
uniform vec3 uGrid;
${FOG_GLSL}
float lineAA(float v) {
  // Distance to the nearest integer of v, in pixels.
  float d = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-4);
  return 1.0 - min(d, 1.0);
}
void main() {
  float minor = lineAA(vHeight / 0.3);
  float major = lineAA(vHeight / 1.5);
  vec2 g = abs(fract(vXZ / 4.0 - 0.5) - 0.5) / max(fwidth(vXZ / 4.0), vec2(1e-4));
  float grid = 1.0 - min(min(g.x, g.y), 1.0);
  // Valleys a touch lighter than the flats, so the basin reads as a shape.
  vec3 col = uBase * (1.0 + clamp(-vHeight, 0.0, 6.0) * 0.05);
  col = mix(col, uGrid, grid * 0.5);
  col = mix(col, uContour, minor * 0.75);
  col = mix(col, uMajor, major * 0.8);
  gl_FragColor = vec4(applyFog(col, vViewDepth), 1.0);
}`;

function fogUniforms() {
  return {
    uFogColor: { value: new Color(FOG_COLOR) },
    uFogDensity: { value: FOG_DENSITY },
  };
}

function Ground() {
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
    plane.rotateX(-Math.PI / 2);
    const pos = plane.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
    }
    plane.computeBoundingSphere();
    return plane;
  }, []);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: GROUND_VERT,
        fragmentShader: GROUND_FRAG,
        uniforms: {
          uBase: { value: new Color('#0c1214') },
          uContour: { value: new Color('#256a5e') },
          uMajor: { value: new Color('#3fb095') },
          uGrid: { value: new Color('#16242a') },
          ...fogUniforms(),
        },
      }),
    [],
  );

  return <mesh geometry={geometry} material={material} renderOrder={-1} />;
}

/**
 * The ridges beyond the walls, as point clouds: copper on the west, blue on
 * the east, like two scans of the same landscape from different sensors.
 * Generated once, seeded, onto the same heightfield as the ground.
 */
function Ridge({ side, color, seed }: { side: -1 | 1; color: string; seed: number }) {
  const geometry = useMemo(() => {
    const random = makeSeededRandom(seed);
    const count = 9000;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      // Biased toward the wall so the near edge of the ridge is densest.
      const t = Math.pow(random(), 1.6);
      const x = side * (WORLD_HALF + 2 + t * 38);
      const z = (random() * 2 - 1) * 96;
      positions[i * 3] = x;
      positions[i * 3 + 1] = heightAt(x, z) + 0.15 + random() * 0.5;
      positions[i * 3 + 2] = z;
    }
    const buffer = new BufferGeometry();
    buffer.setAttribute('position', new BufferAttribute(positions, 3));
    return buffer;
  }, [side, seed]);

  return (
    <points geometry={geometry}>
      <pointsMaterial
        color={color}
        size={0.34}
        sizeAttenuation
        transparent
        opacity={0.8}
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}

export function Terrain() {
  return (
    <>
      <Ground />
      <Ridge side={-1} color="#e0a458" seed={4101} />
      <Ridge side={1} color="#4f9be8" seed={4102} />
    </>
  );
}
