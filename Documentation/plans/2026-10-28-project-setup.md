# Project Setup Implementation Plan (Milestone 28.10)

Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working Vite project with A-Frame + MindAR loadable on demand, HTTPS dev server for phone testing, the folder layout from the spec, design tokens, and both test runners (Vitest, Playwright) plus the asset-size check running.

**Architecture:** Plain HTML start-screen shell in `index.html`; `src/main.js` (a module script, so it runs after the start screen has painted) boots. A-Frame and MindAR are loaded as classic `<script>` tags injected by `src/load-libs.js`: **CDN first, local copy in `public/vendor/` only if the CDN fails** (emergency fallback). A-Frame always loads before MindAR, and the `<a-scene>` is created only after both are loaded.

**Tech Stack:** Vite 8, vanilla JS (ES modules), A-Frame 1.6.0, MindAR 1.2.5, Vitest, Playwright.

**Spec:** `Documentation/design-spec.md`

## Global Constraints

- All npm dependency versions pinned exactly in `package.json` (no `^` / `~`). Use `npm install --save-exact`.
- A-Frame **1.6.0** and MindAR **1.2.5**, neither installed from npm. CDN URLs:
  - `https://aframe.io/releases/1.6.0/aframe.min.js`
  - `https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-aframe.prod.js`
- Emergency copies, byte-identical to the CDN files, at `public/vendor/aframe-1.6.0.min.js` and `public/vendor/mindar-image-aframe-1.2.5.prod.js` (version in the file name = renamed on update).
- Work directly on `main`, small commits. Commit messages for AI-assisted work start with `[AI]` plus one line on what was generated. No tool names, no Co-Authored-By lines, anywhere in the repo.
- Folder layout as in spec §2.3. Own assets imported from `src/assets/` (hashed); `public/` holds only favicon, `og-image.png` and `vendor/`.
- Budgets: GLBs ≤ 2 MB total, whole `dist/` ≤ 5 MB (decimal MB: 2 000 000 / 5 000 000 bytes).
- Line endings: LF in the repo (`.gitattributes`: `* text=auto eol=lf`).

## Review Focus

1. **Loading the libraries twice** (two calls to `loadLibraries()`, e.g. AR start after a retry) → must reuse the first load: one A-Frame and one MindAR `<script>` tag, no "already registered" error. Pinned by `smoke.spec.js › loads libraries once`.
2. **CDN blocked or down** (school network, demo station) → the local copies load instead and AR still works. Pinned by `smoke.spec.js › falls back to local copies when the CDN is blocked`.
3. **CDN and local copy both fail** (offline) → `loadLibraries()` rejects with a readable `Error`, it does not hang. Pinned by `smoke.spec.js › rejects when all sources fail`.
4. **Phone on the same Wi-Fi** → the dev server must be reachable on the LAN IP over HTTPS, not only on `localhost`. Pinned by the manual check in Task 1.
5. **Placeholder card texts violating the content rules** → the ≤ 40 words / 3 unique ids rule must already hold for placeholders, so the test protects the final texts later. Pinned by `content.test.js`.

---

### Task 1: Vite scaffold, folder layout, tokens, HTTPS dev server

**Files:**
- Create: `package.json`, `.gitignore`, `.gitattributes`, `vite.config.js`, `index.html`, `legal.html`, `src/main.js`, `src/styles/tokens.css`, `src/styles/ui.css`, `public/favicon.svg`, `Documentation/device-testing.md`
- Create empty-folder keepers: `src/assets/.gitkeep`, `src/components/.gitkeep`, `src/ui/.gitkeep`
- Modify: `README.md`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `preview`; CSS variables `--main-color`, `--accent-color`, `--bg-color`, `--text-color`, `--font`, `--font-heading`, `--radius`, `--space`; element `#start-screen` containing `h1` with text "ImTech Unfolded" and `#status` (`aria-live="polite"`).

- [ ] **Step 1:** `npm init -y`, set `"name": "imtech-unfolded"`, `"private": true`, `"type": "module"`. Install exact: `vite`, `@vitejs/plugin-basic-ssl`.
- [ ] **Step 2:** `vite.config.js`: `basicSsl()` plugin, `server: { host: true }`, `preview: { host: true }`, multi-page input `{ main: 'index.html', legal: 'legal.html' }` (Vite 8: `build.rolldownOptions.input`; use `rollupOptions` only if the installed version rejects it).
- [ ] **Step 3:** `index.html`: `lang="en"`, `<title>ImTech Unfolded</title>`, viewport meta from spec F6, favicon link, `#start-screen` as in Interfaces with `#status` text "Loading…", footer link "Impressum · Privacy" → `legal.html`, `<script type="module" src="/src/main.js">`. `legal.html`: same head, heading "Impressum & Privacy", placeholder paragraph "Text by Adhurim – placeholder."
- [ ] **Step 4:** `tokens.css` with the variables from Interfaces. Starting values taken from the proposal mockups (dark navy `--bg-color: #0b1020`, cyan `--main-color: #22c5e8`, purple `--accent-color: #a78bfa`, `--text-color: #f4f6fb`); fonts are system stacks until Adhurim picks the font pair. `ui.css` imports nothing; styles the start screen and one `.btn` class using only tokens. `main.js` imports both CSS files.
- [ ] **Step 5:** `.gitignore`: `node_modules/`, `dist/`, `test-results/`, `playwright-report/`, `.env*`. `.gitattributes` per Global Constraints.
- [ ] **Step 6:** `Documentation/device-testing.md`: table per feature F1–F6 with the manual checks listed in spec §4.2, columns `Check | iPhone (Safari) | Android (Chrome) | Date | Notes`, plus a section "MindAR filter values" (empty).
- [ ] **Step 7:** `README.md`: what the project is (one paragraph), `npm install`, `npm run dev`, how to open on the phone (`https://<laptop-IP>:5173`, accept certificate once), `npm test`, `npm run test:e2e`, `npm run check:size`.
- [ ] **Step 8: Verify build** — Run: `npm run build`. Expected: exits 0; `dist/index.html` and `dist/legal.html` exist.
- [ ] **Step 9: Verify phone access (manual)** — Run: `npm run dev`. Expected: output lists a `Network: https://<LAN-IP>:5173/` URL; opening it on the phone (same Wi-Fi) shows "ImTech Unfolded" after accepting the certificate.
- [ ] **Step 10: Commit** — `git add -A && git commit -m "[AI] Set up Vite project, folder layout and design tokens" -m "AI-assisted: scaffold, config and placeholder pages generated."`

### Task 2: Vitest + content model

**Files:**
- Create: `src/content.js`, `tests/unit/content.test.js`, `vitest.config.js`
- Modify: `package.json` (script `test`)

**Interfaces:**
- Produces: `export const hotspots: Array<{ id: 'vr'|'ar'|'games', label: string, title: string, body: string, icon: string, tags: string[], position: string }>` and `export const programmeUrl: string` in `src/content.js` (shape from spec §2.4).

- [ ] **Step 1:** Install exact `vitest`. `vitest.config.js`: `test.include: ['tests/unit/**/*.test.js']`. Script `"test": "vitest run"`.
- [ ] **Step 2: Write the failing test** `tests/unit/content.test.js`:
  - `has exactly three hotspots with ids vr, ar, games` → `expect(hotspots.map(h => h.id)).toEqual(['vr', 'ar', 'games'])`
  - `every card has a title, label and icon` → each non-empty string
  - `every card body is at most 40 words` → `body.trim().split(/\s+/).length <= 40`
  - `programmeUrl is an https URL` → `new URL(programmeUrl).protocol === 'https:'`
- [ ] **Step 3: Run** `npm test` — Expected: FAIL, cannot resolve `src/content.js`.
- [ ] **Step 4:** Create `src/content.js` with the three hotspots (labels/titles from the proposal: "VR"/"Virtual Reality", "AR"/"Augmented Reality", "3D & Games"/"3D & Game Development"), bodies `"Placeholder – card text by Adhurim."`, icons `vr.svg`/`ar.svg`/`games.svg`, positions from spec §2.4, `programmeUrl = 'https://www.hslu.ch/'` with a `// placeholder: real programme page URL from Adhurim` comment.
- [ ] **Step 5: Run** `npm test` — Expected: 4 passed.
- [ ] **Step 6: Commit** — `git commit -m "[AI] Add content model and Vitest setup" -m "AI-assisted: content structure with placeholder texts and its tests."`

### Task 3: A-Frame + MindAR loading (CDN first, local fallback), Playwright smoke tests

**Files:**
- Create: `src/load-libs.js`, `public/vendor/aframe-1.6.0.min.js`, `public/vendor/mindar-image-aframe-1.2.5.prod.js`, `playwright.config.js`, `tests/e2e/smoke.spec.js`
- Modify: `src/main.js`, `package.json` (script `test:e2e`)

**Interfaces:**
- Consumes: `#status` from Task 1.
- Produces, in `src/load-libs.js`:
  - `loadScript(urls: string[]): Promise<string>` — appends a classic `<script src>` for `urls[0]`; on `error` removes that tag and tries the next URL; resolves with the URL that loaded; rejects with `new Error('Could not load ' + urls[0])` when all fail.
  - `loadLibraries(): Promise<void>` — `loadScript([AFRAME_CDN, '/vendor/aframe-1.6.0.min.js'])`, then `loadScript([MINDAR_CDN, '/vendor/mindar-image-aframe-1.2.5.prod.js'])`. Memoized (same promise on every call); a rejected load clears the memo so "Reload / Try again" can retry.
- Produces in `main.js`: when the URL has `?debug`, `window.__imtech = { loadLibraries }`.

- [ ] **Step 1:** Download both files from the CDN URLs in Global Constraints into `public/vendor/` (`curl -fL -o …`). Install exact `@playwright/test`; run `npx playwright install chromium firefox webkit`.
- [ ] **Step 2:** `playwright.config.js`: `testDir: 'tests/e2e'`, `use: { baseURL: 'https://localhost:4173', ignoreHTTPSErrors: true }`, projects chromium / firefox / webkit, `webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: 'https://localhost:4173', ignoreHTTPSErrors: true, reuseExistingServer: !process.env.CI }`. Script `"test:e2e": "playwright test"`.
- [ ] **Step 3: Write the failing tests** `tests/e2e/smoke.spec.js` (all open `/?debug`):
  - `shows the start screen` → `h1` has text "ImTech Unfolded"; page title is "ImTech Unfolded".
  - `registers A-Frame and MindAR from the CDN` → after `await window.__imtech.loadLibraries()`: `AFRAME.version === '1.6.0'`, `!!AFRAME.systems['mindar-image-system']`, `!!AFRAME.components['mindar-image-target']`; no `script[src^="/vendor/"]` in the page.
  - `falls back to local copies when the CDN is blocked` → `page.route(/aframe\.io|cdn\.jsdelivr\.net/, r => r.abort())`; `loadLibraries()` resolves; MindAR system registered; two `script[src^="/vendor/"]` present.
  - `rejects when all sources fail` → abort CDN hosts and `**/vendor/**`; `loadLibraries()` rejects with message starting "Could not load".
  - `loads libraries once` → `Promise.all([loadLibraries(), loadLibraries()])`; exactly one `script[src*="aframe"]` and one `script[src*="mindar"]`; no console error containing "already registered".
- [ ] **Step 4: Run** `npm run test:e2e` — Expected: FAIL (`window.__imtech` undefined).
- [ ] **Step 5:** Implement `load-libs.js` per Interfaces; in `main.js` expose the debug hook and set `#status` to "Ready" (temporary until F1).
- [ ] **Step 6: Run** `npm run test:e2e` — Expected: 15 passed (5 tests × 3 browsers). If MindAR fails to register with A-Frame 1.6.0, stop and report the error; do not switch versions without approval.
- [ ] **Step 7: Verify build output** — Run: `npm run build && ls dist/vendor`. Expected: both vendor files present, unchanged in size.
- [ ] **Step 8: Commit** — `git commit -m "[AI] Load A-Frame and MindAR from CDN with local fallback, add Playwright smoke tests" -m "AI-assisted: script loader, debug hook and e2e tests. Library files copied unchanged."`

### Task 4: Asset size check

**Files:**
- Create: `scripts/budgets.js`, `scripts/check-size.js`, `tests/unit/check-size.test.js`
- Modify: `package.json` (script `check:size`), `vitest.config.js` if needed

**Interfaces:**
- Produces in `scripts/budgets.js`: `checkBudgets(files: Array<{ name: string, bytes: number }>, limits = { glbBytes: 2_000_000, totalBytes: 5_000_000 }): { ok: boolean, errors: string[] }`. GLB = names ending in `.glb`. Error strings name the budget and the measured size in MB with one decimal, e.g. `"GLB total 2.4 MB exceeds 2.0 MB"`.
- `scripts/check-size.js`: walks `dist/` recursively, calls `checkBudgets`, prints totals, exits 1 if not ok. Exits 1 with "Run npm run build first" if `dist/` is missing.

- [ ] **Step 1: Write the failing tests** `tests/unit/check-size.test.js`:
  - `passes when under both budgets` → `[{name:'a.js', bytes:1_000_000}, {name:'m.glb', bytes:1_500_000}]` → `ok: true`, `errors: []`
  - `fails when GLBs exceed 2 MB` → two GLBs of 1_200_000 → `ok: false`, errors contain `"GLB total 2.4 MB exceeds 2.0 MB"`
  - `fails when total exceeds 5 MB` → one file 5_100_000 → errors contain `"Total 5.1 MB exceeds 5.0 MB"`
  - `counts .GLB case-insensitively` → `'M.GLB'` of 2_100_000 → `ok: false`
- [ ] **Step 2: Run** `npm test` — Expected: FAIL, cannot resolve `scripts/budgets.js`.
- [ ] **Step 3:** Implement `checkBudgets` and `check-size.js`; script `"check:size": "node scripts/check-size.js"`.
- [ ] **Step 4: Run** `npm test` — Expected: all passed (content + budgets).
- [ ] **Step 5: Run** `npm run build && npm run check:size` — Expected: exits 0, prints total (≈ 3 MB, mostly the vendor copies) and GLB total 0.0 MB.
- [ ] **Step 6: Commit** — `git commit -m "[AI] Add asset size budget check" -m "AI-assisted: budget function, script and tests."`
