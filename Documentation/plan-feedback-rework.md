# Feedback Rework Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** One train per era on a decorated ∞ track, an Info button with an info card, and an inspect mode to rotate/zoom the current train.

**Architecture:** `era-train` (restored from `3fd6321`, driven with `placeOnCurve`) replaces `train-consist`. Scenery is generated in code from pure, unit-tested maths in `src/scenery/` and rendered by a `track-scenery` component. Inspect mode places a clone of the cached model in front of the camera in the same A-Frame scene; MindAR is paused meanwhile.

**Tech Stack:** A-Frame 1.6 (three.js), MindAR 1.2.5, Vite, vanilla ES modules, Vitest (unit), Playwright (browser, 3D fallback).

**Spec:** [design-feedback-rework.md](design-feedback-rework.md) (and F4/F6 in [design-spec.md](design-spec.md)).

## Global Constraints

- No new dependencies. ES modules, A-Frame components registered via `registerX(AFRAME)` with an "already registered" guard (as in `src/components/*.js`).
- Pure maths lives outside components (no DOM, no THREE) and gets Vitest tests in `tests/unit/`.
- Budgets: train GLBs ≤ 3 MB, total ≤ 8 MB (`npm run check:size`); ≥ 30 FPS on mid-range phones.
- Scenery: ≤ 15k extra triangles, ≤ 4 extra draw calls, `MeshStandardMaterial` only.
- UI: text ≥ 16 px, touch targets ≥ 44 px, transitions ≤ 300 ms, one `.btn` class; reduced motion respected.
- Ticket/content space: Y-up, ticket in XZ plane, card 1 × 0.55 (x ∈ [−0.5, 0.5], z ∈ [−0.275, 0.275]); far edge = −z (top of the ticket).
- Commits: subject in plain English; body lists AI-written code under an `[AI]` line (project rule from the proposal). No Co-Authored-By or tool names in commits or files.
- After every task: `npm test` and `npm run test:e2e` pass.

## Review Focus

1. **Tap vs. drag in the 3D fallback** — dragging to orbit over the train must not open inspect. Test in Task 5 (drag starting on the train → inspect stays closed).
2. **Era change while inspect is open (Play off, but slider hidden; or state changed by a rebuild)** — closing must show the *current* era's train, never two trains. Test in Task 5.
3. **Opening inspect before the current era's model has loaded** — inspect must wait or not open, never show an empty layer. Test in Task 5 (inspect on a not-yet-loaded era shows nothing until `era-shown`; the tap is ignored).
4. **Back gesture / Escape with the info card open over inspect** — Escape closes the card first, a second Escape closes inspect. Test in Task 5.
5. **Rebuilding the scene (`prepare()` after AR error → 3D) while the card or inspect is open** — both close, no orphan listeners. Test in Task 5.

---

### Task 1: One train at a time (`era-train`)

**Files:**
- Create: `src/components/era-train.js` (start from `git show 3fd6321:src/components/era-train.js`)
- Modify: `src/main.js`, `src/scene/build-scene.js`, `index.html` (remove `#train-labels`), `src/styles/ui.css` (remove `.train-labels` rules)
- Delete: `src/components/train-consist.js`, `src/train/consist-layout.js`, `src/train/spring.js`, `src/ui/train-labels.js`, `tests/unit/consist-layout.test.js`, `tests/unit/spring.test.js`
- Test: `tests/e2e/start.spec.js` (replace the "F4 · timeline and the coupled train" and "F4 · year labels" describes; adapt "F4 · steam smoke")
- Docs: `Documentation/design-spec.md` F3/F4, `Documentation/design-coupled-train.md` (note at top), `README.md` if it mentions coupling

**Interfaces:**
- Produces: component `era-train` on `#train`, schema `{ models: array, track: selector='#track', speed=0.075, start=0.5, bogies=0.3, era: int=0 }`. Methods: `show(index: number): Promise<void>`, `preloadAll(): Promise<void>`, `currentModel(): THREE.Object3D | null` (the model on the track, or null while none), getter `current: number | null`. Events: `model-loaded` (bubbles, first model and every new one), `model-error`, and non-bubbling `era-loading {index}`, `era-shown {index}`, `era-error {index}`.
- `buildScene` keeps its signature but drops `moods`; it sets `era-train="models: …; era: <era>"`.

- [x] **Step 1: Rewrite the F4 browser tests for a single train.** Keep from today: five stops / preload / Play / countdown / rebuild-stops-Play tests. Restore from `3fd6321` and adapt: `picking an era swaps the train, year and mood; the train keeps moving` (exactly one model under `#train` after the swap, its name matches the era's GLB), `fast dragging ends on the last picked era, with exactly one train`. Add `a rebuilt scene shows the current era's train`. Smoke tests: smoke visible at era 0, no smoke particles emitted at eras 1–4. Delete coupling, overlap, late-model-hole and label tests. Driving test (F3) unchanged: position changes over time, a `wheel*` node rotates.
- [x] **Step 2: Run** `npx playwright test tests/e2e/start.spec.js` — Expected: the new F4 tests FAIL (still coupled train).
- [x] **Step 3: Implement `era-train`.** Keep the old swap logic (OUT_MS 220 / IN_MS 330, latest-wins token, model cache). Driving in `tick`: arc distance `s += speed · dt` (dt clamped to 100 ms), `placeOnCurve(curve, s / curve.length, bogies · 0.2 / curve.length)` → basis matrix → group transform (same as `train-consist` today, model scale 0.2). Wheels: reuse `findWheels` from `train-consist` (move it into `src/train/wheels.js`), turn by distance / radius. Smoke: move `setUpSmoke`/`updateSmoke` over; create when era 0's model is shown, stop emitting (let puffs fade) when another era is on the track. Mood: no per-car uniform — the scene's `era-mood` patches the new model on `model-loaded`.
- [x] **Step 4: Wire it.** `main.js`: `state.onChange` → `trainOf(scene)?.show(index)` where `trainOf` reads `components['era-train']`; remove labels import/usage; `preloadOtherTrains` calls `preloadAll()`. `build-scene.js`: only `models[era]` is the `a-asset-item` for the loading bar.
- [x] **Step 5: Run** `npm test && npm run test:e2e` — Expected: all PASS.
- [x] **Step 6: Update docs** (spec F3 "endless loop now in `era-train`", F4 single-train swap; note in `design-coupled-train.md`: "Replaced on 24.11.2026 by one train per era after feedback, see design-feedback-rework.md").
- [x] **Step 7: Commit** — `One train per era again (after feedback)`.

### Task 2: Scenery maths (`src/scenery/`)

**Files:**
- Create: `src/scenery/random.js`, `src/scenery/scatter.js`, `src/scenery/ridgeline.js`
- Test: `tests/unit/scatter.test.js`, `tests/unit/ridgeline.test.js`

**Interfaces:**
- Produces:
  - `createRandom(seed: number): () => number` — deterministic, values in [0, 1) (mulberry32).
  - `distanceToPolyline(x: number, z: number, points: number[][]): number` — plan (XZ) distance to a closed polyline of `[x, y, z]` points.
  - `scatterTrees({ points: number[][], seed: number, count: number, bounds: {minX,maxX,minZ,maxZ}, clearance: number, spacing: number }): { x: number, z: number, scale: number, turn: number }[]` — rejection sampling, at most `count` results, every result ≥ `clearance` from the track and ≥ `spacing` from every other tree, `scale` ∈ [0.7, 1.3], `turn` ∈ [0, 2π).
  - `ridgeline({ seed: number, width: number, height: number, segments: number, roughness: number }): number[]` — `segments + 1` heights in [0, height], ends at ≤ 0.35·height (soft edges), at least one value ≥ 0.8·height.
  - Constants exported from `scatter.js`: `SCENERY = { bounds: { minX: -0.5, maxX: 0.5, minZ: -0.275, maxZ: 0.275 }, treeClearance: 0.06, hillClearance: 0.08, treeSpacing: 0.03, treeCount: 90, seed: 1902 }`.

- [x] **Step 1: Write failing tests.** `createRandom`: same seed → same first 10 values; different seed → different. `distanceToPolyline`: on a square polyline, point at the centre → half side; point on an edge → 0. `scatterTrees` with `createInfinityCurve()` sampled at 400 points and `SCENERY` values: deterministic (two calls deep-equal), all inside `bounds`, every tree's `distanceToPolyline ≥ 0.06`, pairwise distance ≥ 0.03, length between 60 and 90, scales in [0.7, 1.3]. `ridgeline({seed:1, width:1.2, height:0.25, segments:48, roughness:0.5})`: length 49, all in [0, 0.25], first and last ≤ 0.0875, max ≥ 0.2.
- [x] **Step 2: Run** `npx vitest run tests/unit/scatter.test.js tests/unit/ridgeline.test.js` — Expected: FAIL (modules missing).
- [x] **Step 3: Implement.** Ridgeline: sum of 3 octaves of seeded value noise (amplitudes 1, roughness, roughness²), normalised to [0, 1], multiplied by a smootherstep edge envelope (0.35 at the ends → 1 over the first/last 20 %), then scaled so the max is `height`.
- [x] **Step 4: Run** the same command — Expected: PASS.
- [x] **Step 5: Commit** — `Scenery maths: seeded tree scatter and ridgelines`.

### Task 3: `track-scenery` component

**Files:**
- Create: `src/components/track-scenery.js`, `src/scenery/scenery-geometry.js`
- Modify: `src/scene/build-scene.js` (add `el('a-entity', { id: 'scenery', 'track-scenery': '' })` after `#track` in `buildContent`), `src/main.js` (register)
- Test: `tests/e2e/start.spec.js` (new describe "Scenery")

**Interfaces:**
- Consumes: `scatterTrees`, `ridgeline`, `SCENERY`, `createRandom` (Task 2); the curve from `#track`'s `components['infinity-track'].curve` (`pointAt(u)`).
- Produces: `buildScenery(THREE, curve): THREE.Group` with children named `trees` (`InstancedMesh`), `hills` (`Mesh`), `backdrop` (`Mesh`, all ridge layers merged); `group.userData.materials` (array, for disposal). Component `track-scenery` with schema `{ track: selector='#track' }`, sets `setObject3D('mesh', group)` and disposes on `remove`.

- [x] **Step 1: Write failing browser tests** (3D fallback): `#scenery` has `trees` with `count` between 60 and 90, `hills`, `backdrop`; total triangles of the scenery group ≤ 15 000; ≤ 4 meshes; every backdrop vertex has z ≤ −0.25; colour mood: after moving to 1902 vs. 2019 the scenery materials have the mood uniform patched (same check the existing mood test uses for the track).
- [x] **Step 2: Run** `npx playwright test -g Scenery` — Expected: FAIL.
- [x] **Step 3: Implement `buildScenery`.**
  - Trees: one merged low-poly conifer geometry (6-sided trunk 0.004 × 0.012, two stacked 7-sided cones, total height 0.055 at scale 1, crown colour via vertex colours: dark green crown, brown trunk), `InstancedMesh` with `scatterTrees(...)` matrices (position y 0, uniform scale, Y rotation `turn`).
  - Hills: 5 flattened hemispheres (height ≤ 0.03, radius 0.05–0.09) at seeded positions with `hillClearance` from the track, merged, grass green.
  - Backdrop: 3 ridge layers from `ridgeline` (width 1.3 / 1.2 / 1.1, heights 0.25 / 0.19 / 0.13, seeds 1, 2, 3), each a vertical strip on an arc of radius 1.2 centred at z = +0.9 so it bows around the far edge, placed at z ≈ −0.28 / −0.27 / −0.26 (back to front); colours blue-grey → grey-green, back layer white vertex colour above 75 % of its height (snow). `side: THREE.FrontSide`, facing +z, so from behind it is invisible.
- [x] **Step 4: Run** `npm run test:e2e` — Expected: PASS. Then `npm run dev`, open `/?debug` → View in 3D, check by eye that no tree touches the track or sits under the viaduct, and that `stats` shows ≥ 30 FPS on desktop.
- [x] **Step 5: Commit** — `Track scenery: trees, hills and a mountain backdrop`.

### Task 4: Info button and info card

**Files:**
- Create: `src/ui/info-card.js`
- Modify: `index.html` (Info button in `#timeline .timeline-head`; `<section id="info-card" role="dialog" aria-modal="true" aria-labelledby="info-name" hidden>` with backdrop), `src/styles/ui.css`, `src/main.js`
- Test: `tests/unit/info-card.test.js`, `tests/e2e/start.spec.js` (new describe "F6 · info card")

**Interfaces:**
- Consumes: `eras`, `sourceUrl` from `content.js`; `state` (`index`, `isLast`, `rideAgain()`, `onChange`).
- Produces:
  - `cardFields(eras, index): { eraLine: string, name: string, nickname: string | null, topSpeed: string | null, builtFor: string, fact: string, next: string | null, isLast: boolean }` — e.g. index 1 → `eraLine: 'Era 2 / 5 · 1919'`, `next: 'Next era → 1964'`; `topSpeedKmh: null` → `topSpeed: null`, 140 → `'140 km/h'`; last era → `next: null, isLast: true`.
  - `createInfoCard({ eras, state, sourceUrl, onLookCloser: () => void }): { open(): void, close(): void, readonly isOpen: boolean }`.

- [x] **Step 1: Write failing unit tests** for `cardFields` with the examples above.
- [x] **Step 2: Write failing browser tests:** Info button visible with the timeline, ≥ 44 × 44 px; click → dialog visible with `Era 1 / 5 · 1902` and `A 3/5`; slider to 1964 while open → card shows `Re 4/4 II`; ✕ and a tap on the backdrop close it; on the last era the card shows "Ride again" (→ era 1, card shows 1902) and a source link with `target="_blank"` and `rel="noopener"`; "Look closer" calls through (assert it closes the card; inspect is tested in Task 5); rows with `null` values are hidden.
- [x] **Step 3: Run** `npx vitest run tests/unit/info-card.test.js && npx playwright test -g "info card"` — Expected: FAIL.
- [x] **Step 4: Implement.** Bottom sheet, `transform` transition 250 ms (none under reduced motion), focus moves to ✕ on open and back to the Info button on close, Escape closes. Texts via `textContent` only.
- [x] **Step 5: Run** `npm test && npm run test:e2e` — Expected: PASS.
- [x] **Step 6: Commit** — `Info button and info card for the current train`.

### Task 5: Inspect mode

**Files:**
- Create: `src/inspect/view-limits.js`, `src/inspect/inspect-view.js`
- Modify: `src/components/era-train.js` (hit box), `src/ui/timeline.js` (add `hide()`), `src/components/drag-orbit.js` (add `enabled` to the schema), `index.html` (`<section id="inspect" hidden>` with header `#inspect-year`, `#inspect-name`, ✕ `#inspect-close`, Info `#inspect-info`), `src/styles/ui.css`, `src/main.js`
- Test: `tests/unit/view-limits.test.js`, `tests/e2e/start.spec.js` (new describe "Inspect mode")

**Interfaces:**
- Consumes: `era-train.currentModel()`, `current`, `era-shown` (Task 1); `createInfoCard().open/close/isOpen` (Task 4); `timeline.stop()/hide()/show()`.
- Produces:
  - `view-limits.js`: `INSPECT = { minZoom: 0.6, maxZoom: 2.5, maxPitch: 60, fill: 0.7, tapMovePx: 8, tapMs: 300 }`; `clampZoom(z): number`; `clampPitch(deg): number`; `pinchZoom(zoom, startDist, dist): number` (= clampZoom(zoom · dist / startDist)); `fitDistance(width: number, fovDeg: number, aspect: number, fill = 0.7): number` (distance at which an object `width` wide fills `fill` of the screen width); `isTap({x, y, t}, {x, y, t}): boolean`.
  - `era-train` adds a child `.train-hit` box (model bounding box × 1.4, `material: transparent, opacity 0, depthWrite false`) that follows the train group.
  - `createInspectView({ scene, getModel: () => THREE.Object3D | null, eraOf: () => number, eras }): { open(): boolean, close(): void, readonly isOpen: boolean, onClose(fn): void }` — `open()` returns false and does nothing when `getModel()` is null.

- [x] **Step 1: Write failing unit tests:** `clampZoom(0.1) === 0.6`, `clampZoom(9) === 2.5`; `clampPitch(-90) === -60`; `pinchZoom(1, 100, 200) === 2`, `pinchZoom(2, 100, 200) === 2.5`; `fitDistance(1, 90, 1, 0.5)` ≈ 1 (half-width 1 at tan 45°); `isTap` true for 5 px / 200 ms, false for 12 px, false for 400 ms.
- [x] **Step 2: Write failing browser tests** (3D fallback, via `window.__endless`): a tap on the train's projected screen position opens `#inspect`, header shows the current year and name, timeline hidden, Play stopped, `#content` invisible, one model clone under the camera; drag on the layer changes the clone's yaw; wheel zooms within limits; ✕ closes → `#content` visible, train still driving, timeline visible; Escape closes; browser back closes; "Look closer" on the card opens it; plus the five Review Focus tests (drag starting on the train doesn't open; era changed while open → after close exactly one train of the current era; tap before the current era loaded is ignored; Escape closes card first then inspect; rebuilding the scene closes both).
- [x] **Step 3: Run** `npx vitest run tests/unit/view-limits.test.js && npx playwright test -g "Inspect"` — Expected: FAIL.
- [x] **Step 4: Implement `view-limits.js`**, run its unit test — Expected: PASS.
- [x] **Step 5: Implement `inspect-view.js`.** On open: `pushState({ inspect: true })`; hide `#content` (`object3D.visible = false`); disable `drag-orbit`; in AR `systems['mindar-image-system'].pause(true)` (camera keeps running); add to the camera's `object3D` a group with a dark backdrop (`MeshBasicMaterial #0f1420`, inside-out sphere radius 5, `depthWrite false`, `renderOrder -1`) and `getModel().clone()` (materials shared → mood stays), centred on its bounding box at distance `fitDistance(...)`; pointer handling on `#inspect` (one pointer → yaw/pitch at 0.4°/px, two pointers → `pinchZoom`, `wheel` → zoom × 1.1 per step). On close: remove the group, restore `#content` and `drag-orbit`, `unpause()` in AR, then call `onClose` listeners; `popstate` and Escape call close (Escape closes the info card first if it is open).
- [x] **Step 6: Wire in `main.js`.** Canvas `pointerdown`/`pointerup` → if `isTap` and the raycast from the camera through the point hits `.train-hit` → `inspect.open()`; on open: `timeline.stop(); timeline.hide()`; on close: `timeline.show()`. Card's `onLookCloser` → `card.close(); inspect.open()`. `#inspect-info` → `card.open()`. `prepare()` closes card and inspect before destroying the scene.
- [x] **Step 7: Run** `npm test && npm run test:e2e` — Expected: PASS.
- [x] **Step 8: Commit** — `Inspect mode: look at the train up close`.

### Task 6: Printed ticket as the AR target *(waits for Adhurim's ticket image)*

**Files:**
- Create: `src/assets/targets/ticket.mind`, `src/assets/targets/ticket.webp` (ticket image for the fallback plane)
- Modify: `src/main.js` (`TARGET = 'targets/ticket.mind'`), `src/scene/build-scene.js` (stand-in plane textured with `ticket.webp` instead of the two coloured planes), `Documentation/device-testing.md`

- [x] **Step 1:** Compile `ticket.mind` from Adhurim's ticket PNG with MindAR's image-target compiler (https://hiukim.github.io/mind-ar-js-doc/tools/compile), one target.
- [x] **Step 2:** Swap the target and the fallback plane texture; update the browser test that checks the target URL (if any) to `ticket.mind`.
- [x] **Step 3: Run** `npm test && npm run test:e2e && npm run build && npm run check:size` — Expected: PASS, within budget.
- [x] **Step 4: Manual device test** on two phones with the printed ticket: detection distance, jitter (tune `filterMinCF`/`filterBeta` on `mindar-image`), FPS with scenery (`?debug`), tap on the moving train, inspect open/close resumes tracking. Record in `device-testing.md`.
- [x] **Step 5: Commit** — `Printed ticket as the AR target`.
