import { Vector3, type Camera } from 'three';
import { WORLD_HALF, ZONE_RADIUS, type Zone } from '@/lib/explore/zones';
import { TAPE_ORIGIN, TAPE_PX_PER_DEG } from './FlightHud';

/**
 * Per-frame writer for FlightHud's elements - R4.
 *
 * Called from the scene's useFrame. Positions and opacities change every
 * frame (they track the camera); text and the mini-map change at 10 Hz,
 * because rewriting text 60 times a second costs layout and nobody can read
 * a number that fast anyway.
 */
const CALLOUT_NEAR = 15;
const CALLOUT_FAR = 60;
const MAP_SCALE = 150 / (WORLD_HALF * 2 + 8);

type Cache = {
  root: HTMLElement;
  tape: HTMLElement | null;
  map: HTMLCanvasElement | null;
  callouts: Map<string, { el: HTMLElement; dist: HTMLElement | null; shown: boolean }>;
  sinceText: number;
};

export type HudDriver = (args: {
  camera: Camera;
  width: number;
  height: number;
  delta: number;
  drone: { x: number; y: number; z: number; yaw: number };
  zones: Zone[];
  route: Zone[];
  activeId: string | null;
  discovered: ReadonlySet<string>;
}) => void;

export function createHudDriver(getRoot: () => HTMLElement | null): HudDriver {
  let cache: Cache | null = null;
  const v = new Vector3();

  const build = (root: HTMLElement): Cache => {
    const callouts = new Map<string, { el: HTMLElement; dist: HTMLElement | null; shown: boolean }>();
    root.querySelectorAll<HTMLElement>('[data-callout]').forEach((el) => {
      callouts.set(el.dataset.callout!, {
        el,
        dist: el.querySelector<HTMLElement>('[data-dist]'),
        shown: false,
      });
    });
    return {
      root,
      tape: root.querySelector('[data-hud="tape"]'),
      map: root.querySelector('[data-hud="map"]'),
      callouts,
      sinceText: 1,
    };
  };

  return ({ camera, width, height, delta, drone, zones, route, activeId, discovered }) => {
    const root = getRoot();
    if (!root) return;
    // Rebuild when the DOM was swapped (fullscreen, the map toggling).
    if (!cache || cache.root !== root || (cache.map && !cache.map.isConnected) || (!cache.map && root.querySelector('[data-hud="map"]')))
      cache = build(root);

    cache.sinceText += delta;
    const textTick = cache.sinceText >= 0.1;
    if (textTick) cache.sinceText = 0;

    const heading = ((-drone.yaw * 180) / Math.PI + 360) % 360;
    if (cache.tape) {
      const tx = -(heading - TAPE_ORIGIN) * TAPE_PX_PER_DEG;
      cache.tape.style.transform = `translateX(${tx.toFixed(1)}px)`;
    }

    for (const zone of zones) {
      const c = cache.callouts.get(zone.id);
      if (!c) continue;
      const [x, y, z] = zone.position;
      const dist = Math.hypot(drone.x - x, drone.y - y, drone.z - z);
      v.set(x, y + 1.6, z).project(camera);
      const visible =
        zone.id !== activeId &&
        dist > ZONE_RADIUS &&
        dist < CALLOUT_FAR &&
        v.z < 1 &&
        Math.abs(v.x) < 1.05 &&
        Math.abs(v.y) < 1.05;
      if (!visible) {
        if (c.shown) {
          c.el.style.opacity = '0';
          c.shown = false;
        }
        continue;
      }
      // Full strength up close, a readable 35% at range, then a quick fade
      // over the last 8 m so tags do not pop in at the edge.
      const smooth = (a: number, b: number, x: number) => {
        const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
        return u * u * (3 - 2 * u);
      };
      const opacity =
        (1 - 0.65 * smooth(CALLOUT_NEAR, CALLOUT_FAR - 8, dist)) *
        (1 - smooth(CALLOUT_FAR - 8, CALLOUT_FAR, dist));
      const px = ((v.x + 1) / 2) * width;
      const py = ((1 - v.y) / 2) * height;
      c.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      c.el.style.opacity = opacity.toFixed(2);
      c.shown = true;
      if (textTick && c.dist) c.dist.textContent = `${dist.toFixed(0)} m`;
    }

    if (textTick && cache.map) drawMap(cache.map, drone, zones, route, discovered, activeId);
  };
}

function drawMap(
  canvas: HTMLCanvasElement,
  drone: { x: number; z: number; yaw: number },
  zones: Zone[],
  route: Zone[],
  discovered: ReadonlySet<string>,
  activeId: string | null,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const toX = (x: number) => w / 2 + x * MAP_SCALE;
  const toY = (z: number) => h / 2 + z * MAP_SCALE;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(11,14,17,0.72)';
  ctx.fillRect(0, 0, w, h);

  // The flyable square.
  ctx.strokeStyle = 'rgba(140,200,190,0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(toX(-WORLD_HALF) + 0.5, toY(-WORLD_HALF) + 0.5, WORLD_HALF * 2 * MAP_SCALE, WORLD_HALF * 2 * MAP_SCALE);

  // The route.
  ctx.strokeStyle = 'rgba(61,219,160,0.45)';
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  route.forEach((zone, i) => {
    const [x, , z] = zone.position;
    if (i === 0) ctx.moveTo(toX(x), toY(z));
    else ctx.lineTo(toX(x), toY(z));
  });
  ctx.stroke();
  ctx.setLineDash([]);

  for (const zone of zones) {
    const [x, , z] = zone.position;
    const project = zone.kind === 'project';
    const found = discovered.has(zone.id);
    ctx.fillStyle = project ? '#3ddba0' : '#e0a458';
    ctx.globalAlpha = zone.id === activeId ? 1 : found ? 0.45 : 0.9;
    ctx.beginPath();
    ctx.arc(toX(x), toY(z), zone.id === activeId ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The craft: a small arrow along its heading. yaw 0 faces -z (up on the map).
  const cx = toX(drone.x);
  const cy = toY(drone.z);
  const s = Math.sin(drone.yaw);
  const c = Math.cos(drone.yaw);
  const pt = (fx: number, fz: number) => [cx + (fx * c + fz * s) * 1, cy + (-fx * s + fz * c) * 1] as const;
  ctx.fillStyle = '#e8eef0';
  ctx.beginPath();
  const tip = pt(0, -7);
  const l = pt(-4, 4);
  const r = pt(4, 4);
  ctx.moveTo(tip[0], tip[1]);
  ctx.lineTo(l[0], l[1]);
  ctx.lineTo(r[0], r[1]);
  ctx.closePath();
  ctx.fill();
}
