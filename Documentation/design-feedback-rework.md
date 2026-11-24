# Rework after the first feedback (24.11.2026)

Design for the changes that follow the first feedback round with the professor
(notes in [discussion.md](discussion.md), section "First feedback with the professor").

## 1. Intent

The feedback: five coupled locomotives are a lot to look at and hard to learn from. One train
at a time, with a clear way to learn about it and to look at it up close, tells the story of
Swiss rail better. The ∞ track was questioned ("fake the movement with a moving background");
we keep the track, because it is the core of the "Endless Line" idea, but make it look like a
small landscape instead of a track floating on a desk.

Success for the next feedback round: a printed ticket, tracked on a real phone, showing one
train on a decorated ∞ track; a visible button opens a card about that train; tapping the
train opens it on its own, where it can be rotated and zoomed.

## 2. Goals, non-goals, anti-goals

**Goals**
1. One train on the track at a time; the timeline swaps it per era (back to the original F4).
2. An always-visible **Info** button that opens the info card (F6) for the current train.
3. **Inspect mode:** tapping the train opens it in its own full-screen layer — drag to rotate,
   pinch (or mouse wheel) to zoom — to look at it up close.
4. **Track decoration**, built in code: trees, hills and a mountain backdrop around the ∞ track.
5. The real printed ticket as the AR target (replaces MindAR's placeholder card).

**Non-goals**
- Hotspots on parts of the model ("what it's made of" beyond looking closely). Asked again at
  the next feedback; the current models stay as they are.
- Different scenery per era (stays a stretch goal).
- Replacing the track with a scrolling background.

**Anti-goals** (would be a failure even if it works)
- The decoration hides the train or the track's crossing from the normal viewing angle.
- Frame rate on mid-range phones drops below 30 FPS.
- Inspect mode leaves AR broken (tracking doesn't come back, the train is gone after closing).

## 3. Constraints

- Stack stays: A-Frame 1.6 + MindAR 1.2.5, vanilla ES modules, no new libraries.
- Budgets stay: train GLBs ≤ 3 MB, total ≤ 8 MB; performance ≥ 30 FPS (measured with `?debug`).
- Ticket card is 1 × 0.55 target units; the ∞ track is 0.8 × 0.35 (centre line), so the free
  margin on the card is ≈ 0.1 per side. Decoration may extend beyond the card, but every extra
  unit makes the content leave the screen sooner.
- Deadline pressure: F5 (sound) and F6 are due 02.12.2026; this rework shares that week.

## 4. Approaches

**Inspect mode**
- **A · Same scene, train copy in front of the camera (chosen).** A copy of the current train
  model is placed in front of the camera on a dark backdrop that hides the camera image; MindAR
  is paused while it is open. One WebGL canvas, the model is already loaded, same code path in
  AR and 3D fallback.
- **B · Second canvas with its own three.js viewer on top.** Cleaner isolation, but two WebGL
  contexts next to MindAR on mid-range phones risk low FPS or a lost context. Rejected.

**Track decoration**
- **A · Built in code, like the track (chosen).** Instanced trees, low hills, layered ridgeline
  backdrop. Almost no download; the era mood (sepia → colour) applies automatically.
- **B · Diorama modelled in Blender (GLB).** More artistic control, but costs modelling time,
  budget, and separate mood handling. Rejected.

**Single train** — one sensible way: bring back the single-train swap (`era-train`, last in
commit `3fd6321`) and remove the coupled train.

**Info button** — one sensible way: a button in the HUD next to the timeline.

## 5. Design

### 5.1 One train at a time
- Restore `src/components/era-train.js` from `3fd6321` (swap with shrink/grow ≤ 600 ms,
  latest-wins, models cached, `preloadAll()`), adapted to today's code: the train drives with
  the bogie placement in `src/track/placement.js` (stays on the rails, pitches on ramps), wheels
  turn, steam smoke from the chimney only while the 1902 engine is on the track.
- `state.onChange` → `era-train` shows era `index` (instead of `setLength(index + 1)`).
- Remove `train-consist`, `consist-layout`, `spring`, `ui/train-labels.js` and their tests; drop
  the year-label container from `index.html`. The timeline's year/name already says which train
  it is.
- Docs: `design-spec.md` F3/F4 back to the single train; `design-coupled-train.md` gets a note at
  the top that it was replaced on 24.11.2026 (kept as a record of the earlier iteration).

### 5.2 Info button and info card (F6, first part)
- HUD button **"Info"** (ⓘ + label, ≥ 44 px), visible whenever the timeline is visible.
- Opens the bottom-sheet card from F6 for the **current** era: "Era n / 5 · year", name,
  nickname, top speed, built for, fact, and a **"Look closer"** button that opens inspect mode.
  "Next era → year" and "Ride again" as in F6. ("Now playing" waits for F5.)
- Changing era while the card is open updates it (Play keeps running).
- Texts come from `content.js`; they stay placeholders until Adhurim writes them.

### 5.3 Inspect mode
- **Open:** tap on the train (invisible hit box `.train-hit` around it, raycaster from the
  mouse/touch point), or "Look closer" on the card.
- **Layer:** a copy of the current era's model (`clone()` of the cached one — no new download)
  sits in front of the camera, centred and scaled to fill ≈ 70 % of the screen width. A dark
  backdrop covers the camera image and the ticket content; the track and the moving train are
  hidden while inspect is open. Era colour mood still applies.
- **Controls:** one-finger drag rotates (yaw freely, pitch limited to about ±60°), pinch or mouse
  wheel zooms (≈ 0.6× … 2.5×). Wheels don't turn, no smoke.
- **UI:** header with year and name, an ✕ "Close" button and an "Info" button (opens the same
  card over the inspect layer). Timeline and Play are hidden; Play stops when inspect opens.
- **AR:** MindAR pauses tracking while open (camera keeps running, so closing is instant) and
  resumes on close; the target state (found/lost) is re-read after resuming.
- **3D fallback:** same layer; `drag-orbit` on the scene content is disabled while open.
- **Close:** ✕, Escape key, or the back gesture (one `history` entry) → back to the track with the
  train driving where it was.

### 5.4 Track decoration (new component `track-scenery`)

> **Changed 24.11.2026:** first built in code as described below, then replaced by a diorama
> Adhurim modelled in Blender (option B under Track decoration): `src/assets/scenery/scenery.glb`,
> prepared by `npm run scenery`. Its size (≈ 310 KB, ≈ 11k triangles) stays within the budget
> below, and `era-mood` patches its materials like the trains'. The code-built version
> (`src/scenery/`) was removed. See design-spec.md, "Scenery".
- **Trees:** low-poly conifers (cone crown + trunk), one `InstancedMesh`, ≈ 60–120 instances, size
  varied ±30 %. Placed by a seeded scatter (same layout every load) inside both lobes and in the
  card margins, with a minimum clearance from the track centre line so they never touch the train
  (tallest train + viaduct are the limits). Pure placement maths in `src/scenery/` with unit tests.
- **Hills:** a few soft grass mounds in the margins and lobes (one merged mesh), kept below the
  track's clearance and away from the viaduct.
- **Backdrop:** 2–3 layered mountain ridgelines (generated profiles, snow-tinted top on the back
  layer) on a shallow arc behind the far long edge of the ticket, ≈ 0.25 high, so it frames the
  scene from the normal viewing angle. Seen from behind (3D fallback orbit) it must not block the
  view: one-sided rendering or a limited orbit range — builder's choice.
- **Budget:** ≤ 15k extra triangles, ≤ 4 extra draw calls; plain `MeshStandardMaterial`s so
  `era-mood` patches them like everything else.
- Decoration is built with the track (no network), so it is there from the first frame.

### 5.5 Printed ticket as the target
- Adhurim designs and prints the A6 ticket. From its image, `src/assets/targets/ticket.mind`
  is compiled (MindAR's image-target compiler) and replaces `placeholder.mind` in `main.js`.
- The fallback's stand-in ticket plane gets the ticket's look (image texture) once the design
  exists.
- Tested on two phones: detection distance, jitter (`filterMinCF` / `filterBeta`), FPS with the
  decoration; results in `device-testing.md`.

## 6. Testing
- Unit: tree scatter (deterministic, clearance from the curve, inside bounds), ridgeline
  generation, inspect zoom/pitch clamping.
- Browser (Playwright, 3D fallback): one train visible per era and swaps on slider input; Info
  opens the card for the current era and updates on era change; tapping the train opens inspect,
  ✕ / Escape closes it and the train is driving again; Play stops when inspect opens.
- Manual on devices: AR pause/resume around inspect, tap-to-hit on the moving train, FPS.

## 7. Calls made in this design
- Inspect approach A (same scene).
- Tap on the train → inspect; Info button → card; card ↔ inspect link each other.
- Track and moving train hidden while inspecting; Play stops.
- Coupled-train code removed, not kept behind a switch.
- Year labels over the train removed.
- Backdrop behind the far long edge of the ticket.

## 8. Inputs from Adhurim
- Printed ticket design (image for the `.mind` file).
- Info card texts in `content.js`.
- Next feedback: whether "what it's made of" means part hotspots.
