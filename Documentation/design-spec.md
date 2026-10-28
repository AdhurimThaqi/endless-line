# ImTech Unfolded – Design Spec

Technical design for the features in `WebXR_Project-Proposal_Adhurim-Thaqi.pdf`.
The proposal defines *what* (features F1–F6 and their acceptance criteria); this spec
defines *how*. Where they differ, the difference is called out explicitly.

Date: 28.10.2026 · Author: Adhurim Thaqi

---

## 1. Decisions

| Topic | Decision | Reason |
|---|---|---|
| AR tracking | **MindAR** (image tracking, A-Frame build) | WebXR `immersive-ar` is not available in iOS Safari. MindAR tracks via `getUserMedia` + its own computer vision in WebGL, so one build runs in Safari and Chrome. MIT licence, self-hosted. 8th Wall is commercial and being retired; AR.js image tracking is older and less stable. |
| 3D framework | **A-Frame 1.x** | Matches the proposal and SW02–SW04. Its events (`loaded`, `progress`, `targetFound`, `targetLost`) map directly onto the acceptance criteria. |
| Build | **Vite + vanilla JS (ES modules)** | Fast dev server with HTTPS, hashed production build. |
| Versions | A-Frame **1.6.0** + MindAR **1.2.5**, pinned in the script URLs; not installed from npm | MindAR's A-Frame build only works with specific A-Frame releases. Its npm package also pulls in a native `canvas` build that fails on many Windows setups. |

## 2. Architecture

### 2.1 One scene, two modes

The 3D content (headset, three hotspots) is defined once and built into one of two modes:

- **AR mode** – `<a-scene mindar-image="…">`, content attached to `<a-entity mindar-image-target="targetIndex: 0">`, camera feed behind it.
- **3D mode (fallback, F3)** – the same content at the origin, normal camera, dark background, drag to orbit. No MindAR, no camera permission.

Both modes share the same hotspot component, the same info cards and the same progress state. This satisfies F3 "Fallback reuses the same 3D scene, hotspots and info cards".

### 2.2 Loading order

1. `index.html` contains the start screen as plain HTML + CSS (logo, title, loading bar). It is visible before any JavaScript runs → F1 "logo + title ≤ 1 s".
2. `main.js` (small) runs feature detection (§3.2).
3. A-Frame 1.6.0 and MindAR 1.2.5 are loaded as classic `<script>` tags, **from the CDN first** (aframe.io, jsdelivr). Only if the CDN fails, byte-identical emergency copies in `public/vendor/` are used. Both are loaded in both modes (simpler; the fallback carries ~1.7 MB it doesn't use, still within budget).
4. The `<a-scene>` element is created by JavaScript **after** both libraries have loaded, so the browser never parses an unknown `<a-scene>`.
5. The GLB loads through `<a-assets>`; its `progress` events drive the loading bar ("Loading 3D model… 72 %").
6. On the scene's `loaded` event, the loader is hidden and the start button is enabled.

### 2.3 Folder layout

```
index.html              start screen, meta / Open Graph tags
legal.html              Impressum + privacy note
src/
  main.js               boot: feature detection → AR or 3D mode
  content.js            hotspot data + card texts (single source of truth)
  state.js              progress state (visited hotspots, end state)
  scene/
    build-scene.js      creates <a-scene> and the shared content for a given mode
    ar-mode.js          MindAR config, start/stop, tracking events
    fallback-mode.js    orbit camera setup
  components/           A-Frame components, one per file
    hotspot.js          pulse, tap feedback, visited look, emits "hotspot-tap"
    drag-orbit.js       touch/mouse drag rotation for 3D mode
  ui/
    loader.js           progress bar, hide on ready
    screens.js          start / scanning / error screens
    card.js             info card overlay
    hints.js            "Point your camera…", "Tap a hotspot…", "Flyer lost…"
  styles/
    tokens.css          --main-color, --font and all palette/spacing variables
    ui.css
  assets/               headset.glb, flyer.mind, card icons (imported → hashed)
public/                 favicon, og-image.png
tests/
  unit/                 Vitest
  e2e/                  Playwright
scripts/
  check-size.js         asset budget check
Documentation/
```

**Difference from the proposal:** the proposal says "files in public/ renamed on update". Instead, models, the `.mind` target and icons live in `src/assets/` and are imported, so Vite hashes them automatically. Only the favicon and OG image stay in `public/` (they need stable URLs).

### 2.4 Content model (`content.js`)

```js
export const hotspots = [
  { id: 'vr',    label: 'VR',         title: 'Virtual Reality',            body: '…', icon: 'vr.svg',    tags: ['…'], position: '-0.6 0.4 0' },
  { id: 'ar',    label: 'AR',         title: 'Augmented Reality',          body: '…', icon: 'ar.svg',    tags: ['…'], position: '0.6 0.4 0' },
  { id: 'games', label: '3D & Games', title: '3D & Game Development',      body: '…', icon: 'games.svg', tags: ['…'], position: '0 0.9 0' },
];
export const programmeUrl = '…';
```

Card texts, tags and the programme URL are written by Adhurim; until then they are clearly marked placeholders. Positions are tuned once the real headset model exists.

## 3. Feature design

### F1 · First impression & loading screen

- `<title>`, favicon, `og:title`, `og:description`, `og:image` (1200×630) in `index.html`. `og:image` must be an absolute URL, so it is filled in once the hosting URL is known (milestone 09.12).
- Critical CSS for the start screen is inlined in `index.html`. The body stays hidden (`visibility: hidden`) until `document.fonts.ready` resolves, with a 1 s timeout so slow fonts never block the screen → no FOUC/FOUT.
- Loading bar driven by `<a-asset-item>` `progress` events (`loadedBytes / totalBytes`). Before the GLB starts, the bar shows "Loading…" without a number.
- The loader hides on the `<a-scene>` `loaded` event.

### F2 · Start, permissions & error handling

**Feature detection on load** (pure function in `main.js`, unit-tested):

| Check | How |
|---|---|
| HTTPS | `window.isSecureContext` |
| Camera API | `navigator.mediaDevices?.getUserMedia` exists |
| WebGL | `canvas.getContext('webgl2') \|\| canvas.getContext('webgl')` |

- All pass → AR mode is prepared; the start screen shows **"Start AR"** plus one sentence explaining why the camera is needed, and the link **"No flyer? View in 3D"**.
- Any fail → 3D mode is prepared; the start screen explains briefly that AR isn't available here and offers **"View in 3D"**. If WebGL itself is missing, a static message is shown instead (no 3D at all is possible).

**Camera starts only after the tap:** MindAR runs with `autoStart: false`; the "Start AR" tap calls the MindAR system's `start()`.

MindAR's own UI is turned off (`uiLoading: no; uiScanning: no; uiError: no`); all screens are our own.

**Error states** – every path ends on visible UI:

| Failure | Detected by | User sees |
|---|---|---|
| Camera denied / unavailable | MindAR `arError` event | Human message + how to re-enable the camera in Safari / Chrome settings + "View in 3D" + "Try again" |
| No internet / model fails | `<a-asset-item>` `error` event, failed dynamic `import()` | "Couldn't load the 3D content. Check your connection." + **Reload** |
| No WebGL | feature detection | Static message, no reload loop |

Switching from AR to 3D mode after a failure removes the AR scene and builds the fallback scene; the GLB comes from the browser cache.

### F3 · Fallback: 3D view without AR

- Built by `build-scene.js` with `mode: 'fallback'`.
- `drag-orbit` component (own, small – avoids a third-party orbit-controls package with its own A-Frame version constraints): pointer drag rotates the content root around the Y axis and tilts it within limits. Works with touch and mouse via Pointer Events.
- Reachable from the start screen ("No flyer? View in 3D") and from the camera error screen.
- Must work in desktop Chrome, Safari and Firefox without a camera.

### F4 · Track the flyer & guide the user

- AR state machine: `searching` → `tracking` → `lost` → `tracking` …
- `searching`: scan frame + hint "Point your camera at the flyer" (shown after `arReady`).
- `targetFound` → hide hint, show content, show "Tap a hotspot to explore" (until the first tap).
- `targetLost` → start a 1 s timer; if no `targetFound` within 1 s, show "Flyer lost, point at it again" + scan frame. A brief loss therefore never flickers the UI.
  **Note:** MindAR hides the target's content immediately on `targetLost`; only the hint waits for 1 s.
- Smoothing: `filterMinCF` and `filterBeta` are set in `ar-mode.js` and tuned on real devices; the final values are recorded in `device-testing.md`.
- Performance target ≥ 30 FPS on two mid-range phones, measured with A-Frame's `stats` component in a debug build (`?debug` in the URL).

### F5 · Interactive hotspots & info cards

- `hotspot` component on each hotspot entity:
  - idle: gentle pulse animation (scale), clearly tappable look;
  - tap (within 100 ms): scale + colour change, `navigator.vibrate?.(15)`;
  - visited: check mark / different colour.
- Tapping uses `cursor="rayOrigin: mouse"` + `raycaster="objects: .hotspot"` on the scene (touch produces mouse events). Each hotspot has an invisible hit sphere sized so its on-screen target is ≥ 44 × 44 px at 30–60 cm.
- A tap emits `hotspot-tap` with the hotspot `id`; `state.js` marks it visited, `card.js` opens the card.
- **Info card:** HTML bottom sheet above the canvas (`role="dialog"`, `aria-modal`), opens with a CSS transition ≤ 300 ms. Only one card at a time. Closes with ✕ or a tap on the backdrop. Contents: icon, title, body (≤ 40 words), tags, and "FOCUS n / 3".
- Progress counter "n / 3 explored" at the top of the AR / 3D screen.
- Text ≥ 16 px, touch targets ≥ 44 × 44 px, colours checked against WCAG AA.

### F6 · End state, legal & production polish

- When all 3 are visited: an end card with **"Discover the programme ↗"** (`target="_blank" rel="noopener"`) and **"Explore again"** (resets `state.js`).
- A small "Impressum · Privacy" link on every screen → `legal.html` (a second Vite page). Privacy note: camera images stay on the device; no analytics, no cookies. Text written by Adhurim.
- Viewport: `width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`; `touch-action: none` and `overscroll-behavior: none` while in AR / 3D mode.
- Screen Wake Lock: requested after "Start AR", re-requested on `visibilitychange`, ignored silently where unsupported.
- Deferred loading: card icons and end-state assets are loaded after the first `targetFound` (in 3D mode: after the scene is ready).
- Budgets: all GLBs Draco-compressed (+ WebP textures via `gltf-transform`), ≤ 2 MB total; initial load ≤ 5 MB. Checked by `scripts/check-size.js` after each build.
- One design system: palette and font pair as CSS variables in `tokens.css`; one button class used everywhere.

## 4. Testing

### 4.1 Automated

**Vitest (unit):**
- feature detection → correct mode for every combination of HTTPS / camera / WebGL;
- `state.js` → visiting, "n / 3", end state after 3/3, reset by "Explore again";
- `content.js` → each card has title, icon and ≤ 40 words; exactly 3 hotspots with unique ids.

**Playwright (end-to-end, against the production build):**
- fallback opens and a hotspot opens a card in Chromium, Firefox and WebKit;
- camera permission denied → error message and working "View in 3D";
- offline / broken model URL (request blocked via routing) → load error + Reload button;
- every failure path ends on visible UI (no blank screen).

**Size check:** `scripts/check-size.js` fails the build check if GLBs > 2 MB or the initial load > 5 MB.

Not automated on purpose: real tracking (faking a camera feed costs a lot and proves little) and visual screenshot comparisons.

### 4.2 Manual on real devices

`Documentation/device-testing.md` – a checklist per feature, run weekly on iPhone (Safari) and Android (Chrome):
recognition ≤ 2 s, 30–60 cm range, "lost" hint after 1 s, ≥ 30 FPS, touch targets, vibration, wake lock, no pinch-zoom, airplane mode, camera denied. Results and the tuned MindAR values are written down there as evidence for the oral report.

## 5. Development workflow

- All work happens directly on `main`, in small commits per step. **Difference from the proposal:** no `feature/*` branches or merge requests.
- AI-assisted commits are tagged `[AI]` with a short note on what was generated (as stated in the proposal).
- HTTPS dev server: `@vitejs/plugin-basic-ssl` + `server.host: true`; open `https://<laptop-IP>:5173` on the phone (same Wi-Fi) and accept the certificate once. Backup if iOS refuses: a trusted local certificate via `mkcert`.

| Milestone | Content |
|---|---|
| 28.10 | this spec, Vite + A-Frame + MindAR install, folder layout, tokens, test tooling |
| 04.11 | F1, F2 |
| 18.11 | F4 + first 3D scene |
| 25.11 | F5 |
| 02.12 | F3, F6 |
| 09.12 | hosting, OG image URL, failure-path + device testing |

## 6. Inputs provided by Adhurim

- Headset model (Blender → GLB). Until then: a placeholder built from A-Frame primitives.
- Flyer artwork and the compiled `flyer.mind` target. Until then: a placeholder target image.
- Final card texts, tags, icons, programme URL, Impressum / privacy text.
- Choice of hosting (SW08 approach, Netlify as fallback).

## 7. Out of scope

The stretch goals (multiple targets, DE/EN toggle, intro animation & sound) are not part of this spec. They start only once F1–F6 are done and get their own design then.
