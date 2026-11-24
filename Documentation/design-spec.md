# Endless Line – Design Spec

Technical design for the features in `WebXR_Project-Proposal_Endless-Line_Adhurim-Thaqi.pdf`.
The proposal defines *what* (features F1–F6 and their acceptance criteria); this spec
defines *how*. Where they differ, the difference is called out explicitly.

Date: 03.11.2026 · Author: Adhurim Thaqi

---

## 1. Decisions

| Topic | Decision | Reason |
|---|---|---|
| AR tracking | **MindAR** (image tracking, A-Frame build) | WebXR `immersive-ar` is not available in iOS Safari. MindAR tracks via `getUserMedia` + its own computer vision in WebGL, so one build runs in Safari and Chrome. MIT licence, self-hosted. |
| 3D framework | **A-Frame 1.x** | Matches the proposal and SW02–SW04. Its events (`loaded`, `progress`, `targetFound`, `targetLost`) map directly onto the acceptance criteria. |
| Build | **Vite + vanilla JS (ES modules)** | Fast dev server with HTTPS, hashed production build. |
| Versions | A-Frame **1.6.0** + MindAR **1.2.5**, pinned in the script URLs; not installed from npm | MindAR's A-Frame build only works with specific A-Frame releases. Its npm package also pulls in a native `canvas` build that fails on many Windows setups. |
| Track curve | Own pure-JS curve built from curvature, like real track: straight → transition curve → arc (`src/track/infinity-curve.js`) | Curvature never jumps (no kinks), tightest radius as wide as the ticket allows (0.17 > train length 0.2 × bogie spacing), arc-length table → constant speed. No three.js inside → unit-testable. |
| Crossing | One half of the ∞ climbs onto a **stone arch viaduct** over the other | A flat figure-8 makes the train drive "through itself" and the rails z-fight at the crossing. A viaduct reads like a real flyover (and like the Landwasser Viaduct). |
| Sound | **Howler.js** (npm, exact version pinned when F5 starts) | Crossfades (`fade()`), loops, and handles the iOS audio unlock on the first tap. |
| Colour mood | Applied to the **virtual scene only** (light colour/intensity, material saturation, fog) | Tinting the camera feed would need a post-processing pass over MindAR's video – too costly for the gain. **Clarifies** the proposal's "sepia → full colour". |

## 2. Architecture

### 2.1 One scene, two modes

The 3D content (ticket base, ∞ track, one train, era state) is defined once and built into one of two modes:

- **AR mode** – `<a-scene mindar-image="…">`, content attached to `<a-entity mindar-image-target="targetIndex: 0">`, camera feed behind it.
- **3D mode (fallback, F2)** – the same content at the origin, normal camera, dark background, drag to orbit. No MindAR, no camera permission.

Both modes share the same components, timeline, sound, info cards and era state.

### 2.2 Loading order

1. `index.html` contains the start screen as plain HTML + CSS (logo, title, loading bar). It is visible before any JavaScript runs → F1 "logo + title ≤ 1 s".
2. `main.js` (small) runs feature detection (§3, F2).
3. A-Frame 1.6.0 and MindAR 1.2.5 are loaded as classic `<script>` tags, **from the CDN first** (aframe.io, jsdelivr). Only if the CDN fails, byte-identical emergency copies in `public/vendor/` are used.
4. The `<a-scene>` element is created by JavaScript **after** both libraries have loaded, so the browser never parses an unknown `<a-scene>`.
5. The track and the **first era's train** load through `<a-assets>`; their `progress` events drive the loading bar ("Loading trains… 70 %").
6. On the scene's `loaded` event, the loader is hidden and "Start AR" is enabled.
7. The other four trains and all era sounds are loaded **after** the first `targetFound` (3D mode: after the scene is ready) → F6 "first era preloaded, others deferred".

### 2.3 Folder layout

```
index.html              start screen, meta / Open Graph tags
legal.html              Impressum + privacy note + "not affiliated with SBB"
src/
  main.js               boot: feature detection → AR or 3D mode
  content.js            era data + info card texts (single source of truth)
  state.js              current era, mute state, "seen last era" flag
  scene/
    build-scene.js      creates <a-scene> and the shared content for a given mode
    ar-mode.js          MindAR config, start/stop, tracking events
    fallback-mode.js    orbit camera setup
  track/
    infinity-curve.js   the ∞ curve as pure math (arc length, frames, bridge profile)
    placement.js        where a vehicle sits on the curve (bogies → position + orientation)
  train/                train helpers: wheels, chimney, puffs, smoke
    track-geometry.js   embankment, viaduct (deck, arches, piers), sleepers, rails as three.js meshes
  components/           A-Frame components
    track.js            infinity-track (builds the mesh, exposes the curve)
    era-train.js        the train: loads, swaps per era, drives along the track, steam smoke
    era-mood.js         light colour and saturation per era
    drag-orbit.js       touch/mouse drag rotation for 3D mode
  audio/
    sound.js            Howler wrapper: era loops, crossfade, whistle, mute
  ui/
    loader.js           progress bar, hide on ready
    screens.js          start / scanning / error screens
    timeline.js         era slider, year counter, Play button
    card.js             info card overlay
    hints.js            "Point your camera at the ticket", "Ticket lost…"
  styles/
    tokens.css          palette, fonts, spacing as CSS variables
    ui.css
  assets/
    trains/             5 GLBs (Draco + WebP), imported → hashed
    sounds/             5 era loops + whistle/chime (AAC/MP3)
    ticket.mind         compiled MindAR target
public/                 favicon, og-image.png
tests/
  unit/                 Vitest
  e2e/                  Playwright
scripts/
  check-size.js         asset budget check
Documentation/
```

Models, sounds and the `.mind` target live in `src/assets/` and are imported, so Vite hashes them. Only the favicon and the OG image stay in `public/` (they need stable URLs).

### 2.4 Content model (`content.js`)

```js
export const eras = [
  { id: 'steam',    year: 1902, name: 'A 3/5',     nickname: null,        topSpeedKmh, builtFor, fact, model: 'trains/steam.glb',    sound: 'sounds/steam.mp3',    mood: { saturation: 0.15 } },
  { id: 'krokodil', year: 1919, name: 'Ce 6/8 II', nickname: 'Krokodil',  … },
  { id: 're44ii',   year: 1964, name: 'Re 4/4 II', nickname: null,        … },
  { id: 're460',    year: 1992, name: 'Re 460',    nickname: null,        … },
  { id: 'giruno',   year: 2019, name: 'Giruno',    nickname: null,        … },
];
export const sourceUrl = '…'; // "Ride again" end state link (e.g. SBB Historic)
```

Facts, top speeds and "built for" are written by Adhurim and checked against SBB Historic / Wikipedia (proposal footnote). Until then they are clearly marked placeholders.

## 3. Feature design

### F1 · First impression & loading screen

- `<title>`, favicon, `og:title`, `og:description`, `og:image` (1200×630) in `index.html`. `og:image` must be an absolute URL, so it is filled in once the hosting URL is known (milestone 09.12).
- Critical CSS for the start screen is inlined in `index.html`. The body stays hidden (`visibility: hidden`) until `document.fonts.ready` resolves, with a 1 s timeout so slow fonts never block the screen → no FOUC/FOUT.
- Loading bar driven by `<a-asset-item>` `progress` events (`loadedBytes / totalBytes`) of the track and the first train: "Loading trains… 70 %". Before the first byte, it shows "Loading…" without a number.
- The loader hides on the `<a-scene>` `loaded` event.

### F2 · Start, permissions, errors & fallback

**Feature detection on load** (pure function, unit-tested):

| Check | How |
|---|---|
| HTTPS | `window.isSecureContext` |
| Camera API | `navigator.mediaDevices?.getUserMedia` exists |
| WebGL | `canvas.getContext('webgl2') \|\| canvas.getContext('webgl')` |

- All pass → AR mode is prepared; the start screen shows **"Start AR"**, one sentence on why the camera is needed, "🔊 Best with sound on", and the link **"No ticket? View in 3D"**.
- Any fail → 3D mode is prepared; the start screen explains briefly that AR isn't available here and offers **"View in 3D"**. If WebGL itself is missing, a static message is shown (no 3D possible).

**Camera and sound start only after the tap:** MindAR runs with `autoStart: false`; the "Start AR" tap calls the MindAR system's `start()` and unlocks Howler's audio context in the same gesture (required on iOS Safari).

MindAR's own UI is turned off (`uiLoading: no; uiScanning: no; uiError: no`); all screens are our own.

**Error states** – every path ends on visible UI:

| Failure | Detected by | User sees |
|---|---|---|
| Camera denied / unavailable | MindAR `arError` event | Human message + how to re-enable the camera in Safari / Chrome settings + "View in 3D" + "Try again" |
| No internet / model fails | `<a-asset-item>` `error`, failed `import()` | "Couldn't load the trains. Check your connection." + **Reload** |
| No WebGL | feature detection | Static message, no reload loop |

**Fallback (3D mode):** built by `build-scene.js` with `mode: 'fallback'`. The `drag-orbit` component (own, small) rotates the content root around Y and tilts it within limits, via Pointer Events (touch + mouse). Reachable from the start screen and from the camera error screen. Switching from AR to 3D after a failure removes the AR scene and builds the fallback scene; GLBs come from the browser cache.

Failure paths tested: denied permission, airplane mode, broken file name.

### F3 · Track the ticket & the endless loop

**Tracking**
- AR state machine: `searching` → `tracking` → `lost` → `tracking` …
- `searching`: scan frame + hint "Point your camera at the ticket" (shown after `arReady`).
- `targetFound` → hide hint, show scene, resume sound.
- `targetLost` → start a 1 s timer; if no `targetFound` within 1 s, show "Ticket lost, point at it again" + scan frame and pause sound. A brief loss never flickers the UI.
  **Note:** MindAR hides the target's content immediately on `targetLost`; only the hint waits for 1 s.
- Smoothing: `filterMinCF` and `filterBeta` tuned on real devices; final values recorded in `device-testing.md`.

**The ∞ track (`infinity-track`)**
- Plan shape from curvature: straight through the crossing (≈ 80° crossing angle), transition curve (curvature eases in with smootherstep), circular arc around each lobe, mirrored. Size 0.8 × 0.35 target units (centre line), tightest radius 0.17.
- One half climbs to 0.11 over the crossing: level across it, even gradient with rounded ends, max 19 %. The other half stays on the ground.
- Built entirely in code, no Blender model: ballast on the ground, grass embankments where the track rises, a stone arch viaduct above 0.028 (deck with parapets, elliptical arches, tapered piers kept clear of the lower track). The arch over the lower track is limited so the tallest train (Krokodil, pantographs up) clears it.
- Rails: two swept profiles. Sleepers and piers: one `InstancedMesh` each. ≈ 25k triangles, 7 draw calls.
- Sized for the trains at scale 0.2: gauge 0.0168 matches the models' wheelsets.
- The component stores the curve on itself (`components['infinity-track'].curve`) so other components can read it.

**Scenery (`track-scenery`, 24.11.2026):** a low-poly island modelled in Blender by Adhurim: grass island with a lake, pines and broadleaf trees, bushes, flowers, rocks and four chalets, all clear of the track. `src/assets/scenery/scenery.glb` (≈ 310 KB, ≈ 11k triangles), loaded next to the first train; the era mood applies to it. The app keeps building the track in code. Workflow: export from Blender to `exports/endless-line-track-scenery.glb` (Y-up, 1 unit = ticket width, objects in a `scenery` group), then `npm run scenery` keeps only that group, centres it on the ticket and writes the asset. Design: [design-feedback-rework.md](design-feedback-rework.md) §5.4.

**The endless loop (in `era-train`)**
- Each frame the train advances by `speed · dt` along the track (`u` taken mod 1). Each vehicle sits between its two bogie points (u ± bogie distance) and faces along the chord between them (`src/track/placement.js`), so it stays on the rails in curves and pitches on the ramps.
- Wheels (`wheel_00…`) turn by distance / wheel radius, each with its own radius.
- `mod 1` on a closed curve → no jump at the loop start; arc-length sampling → constant speed through the crossing.
- `dt` is clamped (e.g. ≤ 100 ms) so the train doesn't teleport after a tab switch.
- Performance target ≥ 30 FPS on two mid-range phones, measured with A-Frame's `stats` component in a debug build (`?debug`).

### F4 · Timeline: travel through five eras

- `timeline.js`: a native `<input type="range">` (accessible, one-thumb friendly) with 5 snap stops and era year labels; handle ≥ 44 px via CSS.
- On change, `state.setEra(index)` notifies its listeners; `era-train`, `era-mood`, `sound.js` and the year label react to it.
- **One train per era (`era-train`, again since 24.11.2026 after the first feedback):** the slider swaps the train — the old one shrinks away, the new one grows in (≤ 600 ms) while it keeps driving; fast dragging always ends on the last picked era. Steam smoke while the 1902 engine is on the track. The coupled train of 17.11.2026 ([design-coupled-train.md](design-coupled-train.md)) was replaced; see [design-feedback-rework.md](design-feedback-rework.md).
- **Year counter:** the label tweens from the old to the new year over the transition duration.
- **Colour mood (`era-mood`):** per era `mood.saturation` (sepia 1902 → full colour 2019) applied to track/scene materials, plus light colour and fog tint.
- **Play button:** auto-advances every ≈ 5 s, stops on any manual slider input.
- **Play countdown (17.11.2026, approved):** so visitors can see when the next era comes. While Play runs, a lighter red segment grows on the slider from the current stop to the next over the 5 s; a thin ring around the Play button fills in the same rhythm; the next year's label brightens in the last second. Any slider input stops Play and clears the countdown. Reduced motion: ring and segment still show (they carry information), nothing pulses. Approaches considered: countdown number in the panel (rejected: more text to read, less glanceable) vs. the bar itself filling (chosen: the bar is where people already look).
- Models not loaded yet (deferred) → a short "Loading train…" on the label; the train swaps once it has loaded, if it is still wanted.

### F5 · Sound

- `sound.js` wraps Howler: one looping `Howl` per era (steam, early electric, modern), plus a short whistle / chime.
- Era change → `fade()` old loop out, new loop in, ≤ 1 s, and play the whistle once.
- Audio unlocked by the "Start AR" / "View in 3D" tap.
- Mute button always visible; the choice is stored in `sessionStorage` (try/catch) for the session.
- Pause on tracking lost (> 1 s) and on `visibilitychange` → hidden; resume when back.
- Files: CC0 or own recordings, AAC/MP3, ≤ 300 KB each (checked by `check-size.js`). Licences listed in `legal.html`.

### F6 · Train info, end state & production polish

- Tapping the train: `cursor="rayOrigin: mouse"` + `raycaster="objects: .train-hit"`; an invisible hit box around the train makes it easy to hit despite movement.
- **Info button (24.11.2026, after feedback):** an always-visible "Info" button in the timeline panel opens the card for the current train; the card follows the era while open and offers "Look closer" (inspect mode). See [design-feedback-rework.md](design-feedback-rework.md) §5.2.
- **Inspect mode (24.11.2026, after feedback):** a tap on the train (not a drag; invisible hit box 1.4 × the model) or "Look closer" opens the train on its own: a copy of the model in front of the camera on a dark backdrop, drag to turn (pitch ±60°), pinch / wheel to zoom (0.6–2.5×). Track hidden, Play stopped, MindAR paused (camera keeps running). Closes with ✕, Escape or the back gesture. Code: `src/inspect/`. See [design-feedback-rework.md](design-feedback-rework.md) §5.3.
- **Info card:** HTML bottom sheet above the canvas (`role="dialog"`, `aria-modal`), CSS transition ≤ 300 ms. Shows "ERA n / 5 · year", name, nickname, top speed, built for, one-sentence fact, "Now playing: …", and **"Next era → year"**. Closes with ✕ or a tap on the backdrop. Text ≥ 16 px, targets ≥ 44 px.
- **End state:** after reaching the last era, the card offers **"Ride again"** (back to era 1) and a link to the source (`target="_blank" rel="noopener"`).
- "Impressum · Privacy · not affiliated with SBB" link on every screen → `legal.html`. Privacy note: camera images stay on the device; no analytics, no cookies.
- Viewport: `width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`; `touch-action: none` and `overscroll-behavior: none` while in AR / 3D mode (except on the slider).
- Screen Wake Lock: requested after the start tap, re-requested on `visibilitychange`, ignored silently where unsupported.
- Budgets: all train GLBs Draco-compressed (+ WebP textures via `gltf-transform`), ≤ 3 MB total; each audio file ≤ 300 KB. Checked by `scripts/check-size.js` after each build.
- One design system: palette and font pair as CSS variables in `tokens.css`; one button class used everywhere. No SBB logos or wordmarks.

## 4. Testing

### 4.1 Automated

**Vitest (unit):**
- feature detection → correct mode for every combination of HTTPS / camera / WebGL;
- ∞ curve → closed, constant-speed sampling (equal step lengths), heading follows the tangent, no jump at `u = 0/1`;
- `state.js` → era changes, latest-wins token, end state after the last era, "Ride again" reset;
- `content.js` → 5 eras in year order, unique ids, each with name, model, sound and a one-sentence fact;
- `budgets.js` → GLB and audio limits.

**Playwright (end-to-end, against the production build):**
- fallback opens; the slider changes the year label; tapping the train opens a card (Chromium, Firefox, WebKit);
- fast slider input never leaves two trains or none in the scene;
- camera permission denied → error message and working "View in 3D";
- offline / broken model URL (request blocked via routing) → load error + Reload button.

Not automated on purpose: real tracking (faking a camera feed costs a lot and proves little), audio output, and visual screenshot comparisons.

### 4.2 Manual on real devices

`Documentation/device-testing.md` – a checklist per feature, run weekly on iPhone (Safari) and Android (Chrome). Results and the tuned MindAR values are written down there as evidence for the oral report.

## 5. Development workflow

- All work happens directly on `main`, in small commits per step. **Difference from the proposal:** no `feature/*` branches or merge requests.
- AI-assisted commits are tagged `[AI]` with a short note on what was generated (as stated in the proposal).
- HTTPS dev server: `@vitejs/plugin-basic-ssl` + `server.host: true`; open `https://<laptop-IP>:5173` on the phone (same Wi-Fi) and accept the certificate once. Backup if iOS refuses: a trusted local certificate via `mkcert`.

| Milestone | Content |
|---|---|
| 30.10 | revised proposal, repo, Vite + A-Frame + MindAR loading, test tooling |
| 04.11 | F1 loader · F2 start, errors, fallback |
| 18.11 | F3 ticket tracking + ∞ loop with 1 train |
| 25.11 | F4 timeline + all 5 trains |
| 02.12 | F5 sound · F6 info cards & polish |
| 09.12 | hosting, OG image URL, failure-path & device testing |
| 16.12 | demo station & oral report |

## 6. Inputs provided by Adhurim

- 5 low-poly train models (Blender → GLB), one shared base mesh. Until then: placeholder trains built from A-Frame primitives in the era's colour.
- Ticket card artwork (A6) and the compiled `ticket.mind` target. Until then: a placeholder target image.
- Era facts, top speeds, "built for", source link, Impressum / privacy text.
- Era sounds (CC0 or own recordings).
- Choice of hosting (SW08 approach, Netlify as fallback).

## 7. Out of scope

The stretch goals (scenery per era, DE/FR/IT/EN, pinch/rotate gestures) are not part of this spec. They start only once F1–F6 are done and get their own design then.
