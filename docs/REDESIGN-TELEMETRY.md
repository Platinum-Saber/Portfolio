# Redesign — "Spatial Telemetry" direction

**Date:** 2026-12-15 · **Status:** proposed, nothing built
**Source:** `gemini_generated_video_a3eee5ae.mp4` (10 s, 1280×720, AI-generated concept) +
the WebGL2/Three.js notes pasted with it. Compared against the live site at
<https://sansikawaduge.dev/> and this repo.

> The video is a *mood reference*, not a spec. Its copy is generated gibberish, its
> hardware renders are invented, and it ignores every budget in `PLAN.md` §2. This
> document keeps its look and drops what would make the site slower or less honest.

---

# Part A — How the design should change

## A1. What the video shows (frame by frame)

| t | Screen | What is new compared to the live site |
|---|---|---|
| 0–2 s | **Hero** | Huge uppercase two-line name `SANSIKA / WADUGE`, role line *Hardware & Robotics Engineer / Operator*, a filled mint CTA (*Explore Dossier*) + ghost button. Right half: a PCB/chip with **amber copper traces** sitting inside a **teal point-cloud terrain**, a glowing ring on the die. Thin vertical rails: altimeter ticks left, social icons right. |
| 2–3 s | **Scroll transition** | The terrain tilts flat into a **wireframe topographic plane** and the page scrolls "over" it into the next section — the 3D is a floor, not a picture. |
| 3–6 s | **The Lab** | A 2×2 grid of **instrument cards**: Drone Frame (exploded view with leader-line callouts — Jetson Orin Nano, Orbbec Gemini 336, carbon frame), Sobel FPGA (monitor with green edge output), ASCILAM (occupancy grid with red/blue LiDAR cones), Goalkeeper (telemetry dashboard). Each card: title, mono tag chip (`WebGL2`), one mono caption line, one action button. Hovered card gets a teal hairline glow. A **live-looking numeric readout column** runs down the left margin; faint CAD arcs/grid behind. |
| 6–10 s | **/explore** | Retitled *Spatial Telemetry Flight Path*. Perspective ground with **topographic contour lines**, a **glowing cyan spline** linking waypoints, **reticle rings** at each waypoint, **callout labels** (Autonomous Drone → ASCILAM → Sobel FPGA), point-cloud ridges either side (amber left, blue right). Full HUD: heading tape top-centre, readout block top-left, mini lab panel bottom-left, Goalkeeper chart bottom-right. |

## A2. Gap against the live site

| Area | Live today | Video direction |
|---|---|---|
| Home first screen | Name in 3xl sentence case + Operator console card (portrait, fields, CV/GitHub) over CSS dust | Display-scale name, role line, two CTAs, ambient 3D on the right |
| Home "The lab" | One console card with four glass pill links | 2×2 grid of visual instrument cards |
| Visual vocabulary | Dark glass, mint accent `#3ddba0`, mono labels | Same base **plus** a second accent (amber copper), hairline grids, CAD brackets, numeric readouts |
| Nav | Projects · About · Contact · Explore | About · The Lab · Explore · Contact (Lab promoted) |
| /explore | Dark city grid, floating markers with beams, one `<Html>` panel at a time, linear fog | Contour ground, visible spline route, proximity callouts, HUD frame, depth-style fog |

## A3. Design decisions (what we adopt, adapt or reject)

**Adopt**
1. **Display hero.** Name at `clamp(3rem, 9vw, 7.5rem)`, weight 700, uppercase, tight leading (0.9), two lines. Role line *Embedded Systems & Robotics Engineer* under it in `--fg-muted`. Primary CTA filled `--accent` with dark text; secondary is a glass ghost button.
2. **Second accent — "copper".** New tokens `--copper: #e8a23a` (dark) / `#9a5b00` (light) and `--copper-soft`. Rule: **mint = interactive/live, copper = hardware/physical** (PCB traces, frame parts, the left point-cloud ridge). Never on text links.
3. **Instrument-card grid for The Lab.** Four cards, 2×2 ≥ md, 1 column below. Anatomy: `title` · mono tag chip · 16:10 media slot · one mono caption · one action. Hover: 1 px mint border + soft outer glow, media nudges 2 %.
4. **HUD furniture as a reusable layer.** Left readout rail (mono numbers), corner CAD brackets, hairline grid — a `TelemetryRail` / `HudFrame` component family, decorative, `aria-hidden`.
5. **/explore as a flight path.** Contour ground, a visible spline route through the markers, reticle rings, proximity-faded callouts, HUD frame (heading tape + readout block). Title it *Spatial Telemetry Flight Path*.
6. **Nav:** About · The Lab · Explore · Contact; Projects stays reachable from the hero, chapter 2 and the footer (A5-1).

**Adapt**
7. **Hero 3D → ambient, raw WebGL2, lazy.** The video's PCB-in-terrain becomes a single-draw-call point-cloud heightmap with copper trace lines (2–3 draw calls total), written in raw WebGL2 — **no three.js on `/`**. It mounts after `requestIdleCallback`, behind a static WebP poster of the same frame, so LCP stays the text.
8. **Scroll "terrain flattens" transition** → a CSS scroll-driven `rotateX` on the hero canvas container (same mechanism as `.rise`, progressive enhancement, no JS).
9. **Card media are live mini-canvases** (A5-4), simplified real-time versions of each lab piece — never invented renders. A WebP still captured from the actual lab route is the poster and the fallback (same re-shoot rule as `HomePortal.tsx`: a new filename each time).
10. **The Operator card survives**, moved to the About-lite second chapter rather than deleted — recruiters still want the summary fields, CV and GitHub on `/`.

**Reject**
- Gibberish copy, the fake *Three.js* CTA, the avatar/account chip in the explore header, invented component renders.
- Auto-mounting three.js on the home page (rejected before in DESIGN-LANGUAGE §6.5 — still right).
- Bloom/post-processing everywhere; glow is done with additive blending and emissive colour.

## A4. Tokens to add (globals.css)

```css
[data-theme='dark'] {
  --copper: #e8a23a;   --copper-soft: rgba(232,162,58,.14);
  --grid-line: rgba(140,200,190,.07);
  --hud-text: #8fb9b0; /* mono readouts */
  --glow: 0 0 0 1px var(--accent), 0 0 24px -4px var(--accent);
}
:root { --copper: #9a5b00; --copper-soft: rgba(154,91,0,.1);
        --grid-line: rgba(20,40,40,.07); --hud-text: #4b6b65; }
```
Type: add a `--text-display` step; readouts use `--font-mono` with `tabular-nums`.

## A5. Decisions — settled 2026-12-15

| # | Question | Decision |
|---|---|---|
| 1 | Nav | **About · The Lab · Explore · Contact.** Projects leaves the nav; it is linked from the hero, the "What I've built" chapter and the footer. |
| 2 | Hero role line | **Embedded Systems & Robotics Engineer** (matches the Operator card's ROLE field, not the video). |
| 3 | Light theme | **Full light + dark parity**, hero and canvases included. |
| 4 | Lab card media | **Live mini-canvases.** Each card runs a small real-time render. This overrides A3-9; stills remain only as the fallback. |

---

# Part B — How to implement it

Phased so each phase ships on its own and nothing regresses the budgets in `PLAN.md` §2.
Every phase ends with: `npm run build` route-size table compared to the last one,
Lighthouse mobile on `/` (perf ≥ 95, LCP < 2.0 s), reduced-motion pass, WebGL-off pass.

## Phase R1 — Tokens and HUD furniture *(no JS cost)* — ✅ done 2026-12-15
> Built as planned, two differences: `HudFrame` is always a `<div>` (no polymorphic `as`), and
> the scratch route was deleted after checking. Reference: DESIGN-LANGUAGE §10.

- `src/app/globals.css`: tokens from A4; `.hud-grid` background utility; `.cad-bracket` corners; `.btn-primary` (filled mint).
- New server components: `src/components/hud/TelemetryRail.tsx` (seeded numbers via `lib/random.ts`, CSS-animated digits, `aria-hidden`), `HudFrame.tsx` (corner brackets + hairline border).
- Update `docs/DESIGN-LANGUAGE.md` with a §10 "Telemetry layer" pointing here.
- **Done when:** components render in a scratch route; `/` JS unchanged.

## Phase R2 — Home hero — ✅ done 2026-12-15
> **Measured** (local production build, desktop): `/` JS 466 KB → 487 KB uncompressed; the
> scene itself (`lib/gl` + `heroScene`) is ~19 KB / ~9 KB over the wire, loaded after idle.
> LCP is the name (`<h1>` span, 172 ms). Context loss → poster; restore → live again.
>
> **Changed from the plan while building:**
> - The poster is a **fallback only**. Shown on every load it became the LCP element (measured),
>   so the scene now fades in over empty space; the poster appears for reduced motion, no WebGL2,
>   data saver, a shader that will not link, or a lost context. Normal loads download no image.
> - Posters are **flattened onto `--bg`, 960 px** (`hero-terrain-{dark,light}-960.webp`, 72 / 62 KB).
>   With alpha they were ~600 KB each: WebP keeps alpha lossless.
> - Capture script: `scripts/capture-hero-posters.mjs` (runs the system Edge through Playwright;
>   no browser download).
> - The layout's `<main>` caps every route at 48rem, so the hero breaks out to 100vw;
>   `html { overflow-x: clip }` stops the scrollbar-width overshoot from scrolling sideways.
> - Home is now **six chapters**: the Operator card is chapter 1 *At a glance*, with the full name
>   added (the hero shows the short one).
> - Hero copy per CLAUDE.md: lede *"I build drones, robots and the electronics inside them, and
>   the software that helps them see where they're going."*; buttons *Fly through my work* and
>   *See projects*.
> - Terrain density is per device: 320² points on desktop, 180² under 900 px.
> - Not done here: the rest of the home copy (the "What I build" paragraphs, Operator fields) is
>   still in the old voice. (The mascot crossing the hero lede at rest was fixed the same day: it now parks over the chip and takes off into its orbit - `mascot-takeoff`.)

- `src/app/page.tsx` chapter 0: display name, role line *Embedded Systems & Robotics Engineer*, CTAs (`.btn-primary` *Explore dossier* → `/explore?fly=1`; glass ghost *Projects* → `/projects`, since Projects leaves the nav), `TelemetryRail` left, socials rail right. Operator card moves to chapter 1 (A3-10).
- **Light parity (A5-3):** the canvas reads its colours from CSS variables (`--bg`, `--accent`, `--copper`, `--grid-line`) on mount and again on a `MutationObserver` of `<html data-theme>`, passing them as uniforms, so a theme toggle repaints without a reload. Light mode uses normal (not additive) blending, because additive glow washes out on a pale background. Two posters: `hero-terrain-dark-<w>.webp` and `hero-terrain-light-<w>.webp`, picked in CSS by theme.
- `src/components/hero/HeroCanvas.tsx` (`'use client'`, loaded with `next/dynamic`, `ssr:false`, mounted on idle):
  - Raw WebGL2: one `gl.POINTS` draw for a ~20k-point heightmap (vertex shader displaces a grid with layered noise, slow rotation, pointer parallax), one `gl.LINES` draw for copper traces baked into a `Float32Array`, one quad for the die ring. ≤ 3 draw calls, target ≤ 12 KB gzipped.
  - `canvas.getContext('webgl2')` null **or** `prefers-reduced-motion: reduce` → keep the poster, never mount.
  - DPR `Math.min(devicePixelRatio, 1.5)`; `IntersectionObserver` + `visibilitychange` pause the rAF loop.
  - `webglcontextlost` → `preventDefault()`, stop loop, show poster; `webglcontextrestored` → rebuild buffers/programs.
- Shared raw-WebGL2 helpers go in `src/lib/gl/` (`createProgram`, `useGlCanvas` lifecycle: DPR cap, visibility pause, context loss, theme uniforms). R3's mini-canvases reuse them.
- CSS scroll-driven tilt on the hero container (A3-8).
- **Done when:** `/` first-load JS grows ≤ 15 KB, LCP element is the `<h1>`, poster shown with WebGL disabled.

## Phase R3 — Lab instrument grid with live mini-canvases — ✅ done 2026-12-15
Live cards (A5-4) are the biggest budget change in this redesign: four animated scenes on a
content page. The design below keeps that to **one WebGL2 context and no three.js** on `/`.

**Structure**
- `src/components/lab/LabCard.tsx` (server): `HudFrame` wrapper, title, tag chip, 16:10 media slot holding the WebP poster, caption, action. Hover glow in CSS.
- Chapter 3 in `page.tsx` becomes the 2×2 grid; all four links keep `prefetch={false}`.
- `src/components/lab/LabCanvases.tsx` (`'use client'`, `next/dynamic`, `ssr:false`): **one** fixed, full-viewport, transparent canvas behind the grid. Each frame it reads each card's media-slot rect and draws that card's scene into it with `gl.viewport` + `gl.scissor` (the drei `<View>` technique, done in raw WebGL2). One context instead of four avoids the mobile limit on live contexts (often 8–16) and shares buffers and programs.
- A card only draws while its slot is on screen (`IntersectionObserver`); the whole loop stops when no card is visible or the tab is hidden.

**The four scenes**, each a simplified live version of the real lab piece:

| Card | Scene | Data source | Draw calls |
|---|---|---|---|
| Drone Frame | Wireframe of the actual airframe edges, slow turntable; parts drift apart and back on hover (teaser for R5's exploded view). Frame edges copper, electronics mint. | Build-time script extracts feature edges from the drone GLB into `public/data/airframe-edges.bin` (target ≤ 25 KB) | 2 |
| Sobel FPGA | The real 3×3 Sobel fragment shader (shared with `EdgeDetector.tsx`) on a small looping sample texture; a split line sweeps RGB → edges. No camera on the home page. | Reuse the Sobel shader source; 256×160 sample WebP | 1 |
| ASCILAM | Occupancy grid as an `R8` texture filled in by two scouts' sweeping LiDAR rays (red / blue), the map building up then resetting. | Seeded procedural floor plan (`lib/random.ts`) | 2–3 |
| Goalkeeper | Telemetry plot: ball trajectory arc + predicted intercept point, with a scrolling strip chart. | Procedural, seeded | 2 |

**Budget and guardrails**
- `/` JS for hero + cards together ≤ **35 KB gzipped**, loaded after idle; GPU work only for cards on screen. Measured in R6, not assumed.
- Fallback to the poster (no mount) when: no WebGL2, `prefers-reduced-motion: reduce`, `navigator.connection.saveData`, or `deviceMemory < 4`.
- Light parity: same CSS-variable uniforms and theme observer as the hero (R2).
- Context loss: posters show again, the loop stops, and it rebuilds on restore.
- Hover pre-warm: on `pointerenter`/`focus`, `import()` that lab route's scene chunk (no GPU work). The real `compileAsync` stays inside the route (R5).

**Also in R3**
- `scripts/capture-lab-posters.mjs` (Playwright, already a dev-dep) captures dark and light posters per card from the mini-canvases, with new filenames on each re-shoot.
- Nav change (A5-1) in `src/lib/site.ts` (the nav list), plus a Projects link in the footer.
- **Done when:** the grid matches the video at 1440 and 375 widths in both themes; 60 fps desktop and ≥ 45 fps on the mid-range Android with all four cards visible; no three.js in `/`'s bundle; budget above met.

> **As built (2026-12-15).** Where it differs from the plan above:
> - **Route move.** `/lab` is now an index page holding the same card grid; the drone explorer moved to `/lab/drone` (links in `/explore`, `/lab/sobel`, `/lab/ascilam` and the sitemap updated). A nav item called "The Lab" that opened one of four pieces would have hidden the other three.
> - **Rendering.** `src/components/lab/LabGrid.tsx` (server) + `LabCanvases.tsx` (client, no `next/dynamic`). Instead of one fixed canvas behind the grid, `src/lib/gl/views.ts` draws each scene into ONE hidden WebGL2 canvas and copies it into a plain 2D canvas inside each card (`drawImage`). Same single context, but the pictures scroll with the page with no lag, and it needs no per-frame layout reads.
> - **Scenes** in `src/components/lab/cards/`: the drone is a real feature-edge wireframe (`scripts/build-airframe-edges.mjs` → 22.5 KB, 13.8 KB gzipped; it explodes on a 10 s cycle and on hover/focus); the edge finder runs the *exported* Sobel fragment shader from `lib/sobel/renderer.ts` on the existing synthetic test target, not a sample photo; the mapping and goalkeeper cards drive the real `lib/slam/sim` and `lib/keeper/sim` code. 1 draw call each, plus 1-2 for overlays.
> - **Layout.** Phones: 1 column; 640px+: 2. In the pinned home chapter (`LabGrid compact`, wide chapter): horizontal cards at 900–1279px, four in a row at 1280px+, so the chapter fits one screen.
> - **Copy** follows CLAUDE.md: Drone / Edge finder / Mapping robots / Robot goalkeeper, with plain one-sentence captions and a "Try it" action. The table above keeps its working titles.
> - **Hover pre-warm skipped.** The route chunks are three.js-sized (~1.4 MB for the drone); loading them on hover would spend a visitor's data on a guess.
> - **Posters:** `scripts/capture-lab-posters.mjs` → `public/images/lab-<scene>-<theme>-640.webp`, 8 files, 63 KB total; fetched only on fallback.
>
> **Measured** (prod build, `next start`, desktop Edge, 1440×900): JS loaded after first paint for hero + cards = **28.7 KB** transferred (9 chunks, 320–470 ms), under the 35 KB cap; no three.js on `/`; LCP still the h1 at 236 ms; 60 fps (worst frame 17 ms) with all four cards on screen; no horizontal overflow at 375px.
> **Not yet checked:** the mid-range Android fps target, reduced-motion in a real browser, and the context-loss path for the cards (it shares the hero's tested code). All three go to R6.
> **Known cost:** the card scene code and `airframe-edges.bin` load after idle even if the visitor never scrolls to the lab chapter (~20 KB JS + 22.5 KB data). Gating that load on the chapter coming near the screen is a cheap follow-up if R6 shows it matters.

## Phase R4 — /explore → Spatial Telemetry Flight Path — ✅ done 2026-12-15
Files: `src/components/explore/World.tsx`, `Scene.tsx`, `Explorer.tsx`, new `explore/hud/*`, `explore/FlightPath.tsx`.
- **Contour ground:** replace the matte ground with a `ShaderMaterial` plane drawing iso-lines of a heightfield with `fract()` + `fwidth()` anti-aliasing; grid in `--grid-line` colour.
- **Flight path:** `CatmullRomCurve3` through marker positions in tour order → `TubeGeometry` (or drei `Line` with `lineWidth`) with an additive emissive material and a scrolling dash uniform for "data flow". One draw call.
- **Reticles:** one `InstancedMesh` of rings at every marker; scale/opacity pulse in the vertex shader.
- **Point-cloud ridges:** two `Points` clouds (copper left, blue right) generated once into a `BufferGeometry`.
- **Proximity callouts:** a single DOM overlay layer; each frame project marker positions with `Vector3.project(camera)`, show only markers within radius *r* and inside the frustum, opacity = smoothstep(distance). Keep the existing one-`<Html>`-panel rule for the detail panel.
- **Depth fog:** replace `<fog>` with a fog chunk override (`onBeforeCompile`) giving exponential falloff + faint scanline grain keyed to view depth — the "depth camera" look.
- **HUD:** heading tape (camera yaw), readout block (speed, altitude, heading, waypoint n/N), mini-map bottom-left, waypoint card bottom-right. DOM, `aria-hidden`, throttled to 10 Hz via a ref, not React state per frame.
- Keep the text fallback underneath untouched.
- **Done when:** ≤ 60 draw calls (check `renderer.info`), 60 fps on desktop, ≥ 45 fps on the mid-range Android, no new >50 KB dependency.

> **As built (2026-12-15).**
> - **Ground** (`explore/Terrain.tsx`): a displaced 200×200 plane whose height comes from `heightAt()` in `src/lib/explore/terrain.ts`, a shallow basin (−6.2 to −0.2 m) inside the walls, so it can never reach the drone's 1.2 m floor, rising into hills beyond them. One shader draws contours every 30 cm (brighter every 1.5 m) and a 4 m grid, anti-aliased with `fwidth`. It **replaces three things**: the matte floor, drei `<Grid>`, and the `city.glb` plate (no longer downloaded). The seeded wireframe skyline went too. Its boxes stood at y = 0 and would have floated over the basin, and the contours, ridges and route now give the parallax it was there for.
> - **Ridges:** two 9,000-point clouds on the same heightfield past the walls, copper west and blue east.
> - **Route** (`explore/FlightPath.tsx`): one `TubeGeometry` along a centripetal Catmull-Rom curve through every marker. Tour order is greedy nearest-neighbour from the launch point (`tourOrder()`), stable for a given set of zones. Dashes flow along it; they hold still under reduced motion.
> - **Waypoints:** reticles on the ground and beams up to each marker, as two `InstancedMesh`es with per-instance colour and found/active state. This replaced each marker's landing ring and beam meshes, so a marker went from 4 draw calls to 2.
> - **Fog:** `FogExp2` (density 0.011) for the stock materials. The custom shaders apply the same curve, plus a faint scanline grain that grows with depth. That is a plain shader function rather than an `onBeforeCompile` chunk override, because overriding `ShaderChunk` is global and would leak into `/lab/drone` within the same visit.
> - **Instruments** (`explore/hud/FlightHud.tsx` + `driveHud.ts`): heading tape top centre, a name tag on every marker within 60 m that fades with distance, and a north-up mini-map bottom left showing the route, the markers and the craft. Everything is DOM and `aria-hidden`, written straight from the render loop: positions every frame, text and the map at 10 Hz, never a React re-render. The tape and tags step back while a marker's panel is open. The mini-map is off on touch screens, where the left thumb stick sits, and moves up in fullscreen.
> - **Not done, on purpose:**
>   - *Spatial Telemetry Flight Path* as the page title: it fails the CLAUDE.md read-aloud test, so the title stays "Explore".
>   - A separate waypoint card bottom right: the existing marker panel already is one, and bottom right holds the key legend and right thumb stick.
>   - Restyling the existing alt/speed/heading readout, which still updates through React state at 5 Hz as before.
>
> **Measured** (dev build, desktop, 1440×900): **40 draw calls** with the drone, panel and everything on screen (budget 60); **60 fps**, worst frame 18 ms; no new dependency; no horizontal overflow at 375px; `city.glb` no longer requested. Production build passes.
> **Not yet checked:** mid-range Android fps, and reduced motion in a real browser. Both go to R6.

## Phase R5 — Lab route upgrades (the pasted list, scoped to what is missing) — ✅ done 2026-12-15
Already done: Sobel as a WebGL2 shader on camera; ASCILAM drift/fusion arena. Add:
1. **Drone Frame exploded view** (`src/components/lab/Airframe*.tsx`): per-part target offsets, a 0→1 `explode` value damped in `useFrame`, leader-line callouts (Jetson Orin Nano, Orbbec Gemini 336, ESCs, carbon plates) labelled with the bus each uses (USB 3.0, UART, PWM). Toggle button + keyboard.
2. **Sobel split-view slider**: RGB | Gx/Gy magnitude | thresholded output, one shader with a `u_split` uniform.
3. **ASCILAM occupancy grid** as an `R8` `DataTexture` updated with `texSubImage2D` per scan; LiDAR rays as additive line segments; expose the existing drift as an "Odometry drift / gyro bias" slider if it is not already one.
4. **All R3F canvases:** shared `useContextLossGuard(gl)` hook (lost → pause + overlay, restored → `invalidate()`), and `gl.compileAsync(scene, camera)` behind the loader before the first visible frame.
5. Draco/Meshopt the drone GLB through the existing `scripts/build-assets.mjs` (this un-parks PLAN Phase 3).

> **As built (2026-12-15).**
> 1. **Drone exploded view.** A "Take it apart" / "Put it back together" button above the scene (a real button, so Tab + Enter/Space is the keyboard route; no extra shortcut).
>    - Each component in `src/lib/drone.ts` gained `explode` (a hand-set offset in scene metres) and `wire` (one plain-language line, e.g. "Depth video to the computer by USB 3.0").
>    - `SchematicModel` (`explore/LoadedModel.tsx`) takes the offsets and a 0..1 amount, and moves each component's topmost node. For a rotor it moves the spin pivot instead, so the offset does not turn with the propeller.
>    - One eased value (`ExplodeDriver` in `lab/Scene.tsx`) drives the model, the camera frustum and every marker. Markers and their leader lines ride with their part; the wire label hangs beside each marker; the camera pulls back ×1.45 while apart.
>    - Offsets were tuned so all labels read from the default angle. At other angles during auto-rotate, labels can still overlap.
> 2. **Edge finder.** The 50/50 compare toggle became one slider (and drag-on-picture) sweeping three bands: the photo | raw edge strength | the finished outlines. It is one shader with a second divider uniform (`uSplit2`, 0 = no middle band, so the home card is unchanged). Bands are labelled on the picture.
> 3. **Mapping robots.** The grid was already a `DataTexture` re-uploaded only when it changes, and the rays were already line segments.
>    - **Added:** a "wheel slip" slider (×0–×3, odometry drift explained in plain words beside it) through `SlamSim.setSlip()`; additive blending on the rays.
>    - **Kept RGBA, not `R8`:** the "Both, unaligned" view paints two maps in two colours into one texture, which one red channel cannot hold.
> 4. **Context loss.** `src/lib/r3f/ContextLossGuard.tsx`, one line inside all seven `<Canvas>`es: a plain notice while the context is gone, and `invalidate()` on restore (three re-uploads its own resources). Tested on `/lab/drone`: notice appears, goes on restore, scene redraws.
>    **`compileAsync` not added:** r3f draws the first frame in the same commit a model mounts, so warming shaders ahead of it would mean hiding the canvas until compile finishes. Every material on these routes is three's stock unlit Basic/Line material. Revisit only if R6 measures a first-frame stall.
> 5. **Already done** before R5: `scripts/build-assets.mjs` quantises and meshopt-compresses every GLB (PLAN Phase 3, 2026-08-23).
>
> **Checked:** each change in the dev browser at 1280px (dark); tsc, eslint and the production build pass. **Not checked:** phones, light theme on these routes, reduced motion. All go to R6.

## Phase R6 — Verification and docs — 🟡 done except the device pass (2026-12-15)
- Playwright screenshots at 1440×900 and 375×812, dark + light, for `/`, `/explore`, each lab route; diff against the video frames by eye.
- Lighthouse mobile on `/` and `/projects`; route-size table appended to `PLAN.md`.
- Device pass on a real mid-range Android (also clears the outstanding PLAN §1 item).
- Decision Log entries in `PLAN.md` for: second accent, hero WebGL on `/`, nav change.

> **As run (2026-12-15).** `scripts/r6-check.mjs` against `next start`, system Edge.
> - **Screenshots:** 34 in `docs/screens/r6/` (8 routes × 1440/375 × dark/light, plus the home Lab chapter), 3.3 MB of JPEG.
>   - **Found and fixed:** at 375px the nav's last item ("Contact") was cut off on every page. Below 400px the name beside the logo now hides (it stays in the link's accessible name), and all four items fit with no scrolling.
>   - Otherwise both themes hold; `/explore` and the lab canvases stay dark on purpose.
> - **Numbers:** per-route JS, LCP and models are in PLAN §6 and the §1 lab table. `/` is 538 KB uncompressed / 171 KB transferred, against 466 KB on the live site before the redesign; the hero and cards account for ~29 KB transferred. LCP is text on every route.
> - **Reduced motion** (`/`, `/lab`): hero and all four card posters show, no WebGL scene code or data is fetched, no canvas goes live.
> - **Context loss** (`/`, `/lab`): every WebGL2 context the page made was lost and restored. Hero and cards fell back to posters and came back live. The 3D routes' guard was checked by hand in R5.
> - **Lighthouse (mobile, local, headless Edge; `docs/lighthouse/`):** accessibility, best practices and SEO **100** on `/` and `/projects`. Performance varies a lot run to run on this machine: `/` 64–72, `/projects` 70–95. The live pre-redesign `/` scored 80.
>   - **Fixed from it:** chapter labels on `/` are now `<h2>` (headings jumped h1 → h3); the portal picture moved out of the field list into `ConsoleCard`'s `lead` slot (it was an invalid `<dl>` child). The hero and cards no longer create a throwaway WebGL2 context just to test support (the real one returns null anyway); that took `/` blocking time from 3.5 s to 1.2–2.5 s. The hero now also falls back under 4 GB of device memory, like the cards.
>   - **Shaders now link in parallel** (`src/lib/gl/core.ts`). `compileProgram` only starts the work; uniform locations are looked up on first use; the hero loop and the card renderer draw nothing until `programsReady()` says every program on their context is done (asked without waiting via `KHR_parallel_shader_compile`; without it, one wait for all of them). A failed link still falls back to the posters. The sobel card's one attribute is pinned to location 0 in the shader instead of being asked for. Measured by timing every WebGL call from a cold browser: link waits went from 670–800 ms to ~2 ms. What remains is ~900 ms inside the first `getContext` - the browser starting its GPU process, the same for any WebGL page - so Lighthouse barely moves (51–79). The phone test is still where this gets judged.
>   - **R2's gate is not met:** it asked for performance ≥ 95 and LCP < 2.0 s on `/`. Measured here: 64–72 and 2.6–3.0 s. LCP is the name heading and lands at the same time on `/projects` (2.4–2.8 s), which has no 3D, so LCP comes from the shared page shell, not the redesign. The performance gap is the GPU wait above.
> - **Decision Log:** one entry in PLAN §4 covering copper, WebGL on `/`, the nav, the `/lab` move, the contour ground and the copy rule.
> - **Not done, and why:**
>   - **Real mid-range Android:** needs the device; it is also the open PLAN §1 item. On the phone, check: `/` scroll smoothness with the hero and cards live, `/explore` fps flying (target ≥ 45), and the lab card frame rate.
>   - **Gating the card code on scroll:** skipped. On desktop the pinned stage keeps every chapter inside the viewport box, so an IntersectionObserver would fire at once and save nothing. On phones it could save ~20 KB of JS and the 22.5 KB wireframe file; worth doing only if the device pass shows it matters.

## Ordering and risk

| Phase | Depends on | Risk | Size |
|---|---|---|---|
| R1 | — | low | S |
| R2 | R1 | **medium** — first JS on `/`; mitigated by idle-mount + poster + 15 KB cap | M |
| R3 | R1, R2 (`lib/gl` helpers) | **medium-high**: four live scenes on `/`; mitigated by one shared context, on-screen-only drawing, the 35 KB cap and the poster fallbacks | L |
| R4 | R1 | medium — draw calls / fps on Android | L |
| R5 | — | low per item, independent | M–L |
| R6 | all | — | S |

R3 now builds on R2's `lib/gl` helpers, so the order is R2 → R3. R4 and R5 touch separate
files and can run in parallel with either. The Decision Log entry for R6 also covers live
canvases on `/`, which reverses the "nothing 3D in the home graph" rule in DESIGN-LANGUAGE §6.5.
