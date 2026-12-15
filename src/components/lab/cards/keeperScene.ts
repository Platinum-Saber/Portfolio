import type { GlTheme } from '@/lib/gl/core';
import { createBatch2d, fit, rgba, setBlend, type Batch2d } from '@/lib/gl/batch2d';
import type { GlScene } from '@/lib/gl/loop';
import {
  ARM_LENGTH,
  BALL_RADIUS,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  LAUNCH_Z,
  createKeeperSim,
} from '@/lib/keeper/sim';
import { makeSeededRandom } from '@/lib/random';

/**
 * Lab card: the robot goalkeeper - R3.
 *
 * The /lab/keeper simulation seen from the kicker's spot, looking at the
 * goal. A shot flies in (the ball grows as it comes closer), the camera's
 * sightings appear as dots, the predicted crossing point is marked, and the
 * arm swings to it. Then the next shot.
 */
const PAUSE_AFTER = 1.1; // seconds between shots

export function createKeeperScene(): GlScene {
  const sim = createKeeperSim(7);
  const rand = makeSeededRandom(99);
  let batch: Batch2d | null = null;
  let theme: GlTheme | null = null;
  let lastT = 0;
  let settledAt = -1;

  const shoot = () =>
    sim.shoot({
      aimX: (rand() * 2 - 1) * GOAL_HALF_WIDTH * 0.9,
      aimY: 0.15 + rand() * (GOAL_HEIGHT - 0.3),
      speed: 7 + rand() * 6,
    });

  /** Ball's apparent size grows as it approaches - a cheap perspective. */
  const apparent = (z: number) => 1 + 2.2 * (1 - z / LAUNCH_Z);

  return {
    init(gl, t) {
      theme = t;
      batch = createBatch2d(gl);
    },
    theme(_gl, t) {
      theme = t;
    },
    frame(gl, t, w, h) {
      if (!batch || !theme) return;
      const dt = Math.min(Math.max(t - lastT, 0), 0.05);
      lastT = t;

      let s = sim.snapshot();
      if (s.phase === 'ready') {
        shoot();
      } else if (s.phase === 'settled') {
        if (settledAt < 0) settledAt = t;
        if (t - settledAt > PAUSE_AFTER) {
          settledAt = -1;
          shoot();
        }
      }
      sim.step(dt);
      s = sim.snapshot();

      const { fg, accent, copper } = theme;
      const xf = fit(0, GOAL_HEIGHT / 2, GOAL_HALF_WIDTH * 2 + 0.8, GOAL_HEIGHT + 0.6, w, h);
      setBlend(gl, theme.dark);
      const b = batch;

      // Ground and goal frame.
      b.line(-GOAL_HALF_WIDTH - 0.4, 0, GOAL_HALF_WIDTH + 0.4, 0, rgba(fg, 0.25));
      b.line(-GOAL_HALF_WIDTH, 0, -GOAL_HALF_WIDTH, GOAL_HEIGHT, rgba(fg, 0.7));
      b.line(GOAL_HALF_WIDTH, 0, GOAL_HALF_WIDTH, GOAL_HEIGHT, rgba(fg, 0.7));
      b.line(-GOAL_HALF_WIDTH, GOAL_HEIGHT, GOAL_HALF_WIDTH, GOAL_HEIGHT, rgba(fg, 0.7));
      // Net hint.
      for (let i = 1; i < 8; i++) {
        const x = -GOAL_HALF_WIDTH + (i / 8) * GOAL_HALF_WIDTH * 2;
        b.line(x, 0, x, GOAL_HEIGHT, rgba(fg, 0.06));
      }
      for (let i = 1; i < 4; i++) {
        const y = (i / 4) * GOAL_HEIGHT;
        b.line(-GOAL_HALF_WIDTH, y, GOAL_HALF_WIDTH, y, rgba(fg, 0.06));
      }

      // Arm: pivot at the goal mouth's centre, three strokes for weight.
      const ax = Math.sin(s.armAngle) * ARM_LENGTH;
      const ay = Math.cos(s.armAngle) * ARM_LENGTH;
      const nx = Math.cos(s.armAngle) * 0.025;
      const ny = -Math.sin(s.armAngle) * 0.025;
      for (const k of [-1, 0, 1]) b.line(k * nx, k * ny, ax + k * nx, ay + k * ny, rgba(accent, 0.95));

      // Predicted path and crossing point.
      const pred = s.ekf;
      if (pred) {
        for (let i = 1; i < pred.path.length; i++) {
          if (i % 2) continue; // dashed
          const p = pred.path[i - 1];
          const q = pred.path[i];
          b.line(p.x, p.y, q.x, q.y, rgba(accent, 0.45));
        }
        const c = pred.crossing;
        b.circle(c.x, c.y, 0.14, rgba(accent, 0.9), 24);
        b.line(c.x - 0.22, c.y, c.x - 0.08, c.y, rgba(accent, 0.9));
        b.line(c.x + 0.08, c.y, c.x + 0.22, c.y, rgba(accent, 0.9));
        b.line(c.x, c.y - 0.22, c.x, c.y - 0.08, rgba(accent, 0.9));
        b.line(c.x, c.y + 0.08, c.x, c.y + 0.22, rgba(accent, 0.9));
      }

      // Ball trail, then the ball.
      for (let i = 1; i < s.trail.length; i++) {
        const p = s.trail[i - 1];
        const q = s.trail[i];
        b.line(p.x, p.y, q.x, q.y, rgba(copper, (0.6 * i) / s.trail.length));
      }
      if (s.phase !== 'ready') {
        const r = BALL_RADIUS * apparent(s.ball.z);
        const saved = s.outcome?.saved;
        const col = s.outcome ? (saved ? accent : copper) : fg;
        b.circle(s.ball.x, s.ball.y, r, rgba(col, 0.95), 20);
        if (s.outcome) b.circle(s.ball.x, s.ball.y, r * 2.2, rgba(col, 0.5), 28);
      }
      b.flush('lines', xf);

      // Camera sightings: where it measured the ball.
      for (const m of s.sightings) b.point(m.at.x, m.at.y, rgba(copper, 1));
      b.flush('points', xf, 5 * Math.min(window.devicePixelRatio || 1, 1.5));
    },
    dispose() {
      batch?.dispose();
      batch = null;
    },
  };
}
