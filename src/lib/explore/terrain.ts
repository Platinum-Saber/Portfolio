/**
 * The /explore landscape and route - R4, docs/REDESIGN-TELEMETRY.md.
 *
 * Pure functions, no three.js: the contour ground, the waypoint reticles, the
 * beams and the mini-map all need the same answers, and only some of them
 * live in the scene.
 */
import type { Zone } from './zones';
import { WORLD_HALF } from './zones';

/**
 * Ground height at (x, z), in world units.
 *
 * Inside the flyable square it is a shallow basin, always below zero, so it
 * can never reach the drone's 1.2 m floor (`MIN_ALTITUDE` in flight.ts) and
 * nothing standing at y = 0 gets buried. Past the walls it climbs into hills,
 * which is where the point-cloud ridges sit.
 *
 * A few crossed sine waves rather than noise: smooth, cheap, deterministic,
 * and with long gentle slopes that give evenly spaced contour lines.
 */
export function heightAt(x: number, z: number): number {
  const n =
    0.5 * Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.06 - 0.4) +
    0.3 * Math.sin(x * 0.13 - z * 0.11 + 2.1) +
    0.2 * Math.sin(x * 0.23 + z * 0.19);
  const inside = -3.2 + 3.0 * n; // about -6.2 .. -0.2
  const edge = Math.max(Math.abs(x), Math.abs(z));
  const t = Math.min(1, Math.max(0, (edge - (WORLD_HALF - 4)) / 30));
  const rise = t * t * (3 - 2 * t);
  return inside + rise * rise * (15 + 5 * n);
}

/**
 * The order the flight path visits the markers: start at the one nearest the
 * drone's launch point, then always fly to the closest unvisited one. Greedy,
 * not optimal, but it never doubles back across the map, and it is stable -
 * the same zones always give the same route.
 */
export function tourOrder(zones: Zone[], start: [number, number, number] = [0, 7, 26]): Zone[] {
  const left = [...zones];
  const route: Zone[] = [];
  let [cx, cz] = [start[0], start[2]];
  while (left.length) {
    let best = 0;
    let bestD = Infinity;
    left.forEach((zone, i) => {
      const d = Math.hypot(zone.position[0] - cx, zone.position[2] - cz);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    const [next] = left.splice(best, 1);
    route.push(next);
    [cx, cz] = [next.position[0], next.position[2]];
  }
  return route;
}
