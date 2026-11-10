# Endless Line

A handheld Web AR experience about the history of Swiss rail. Scan the ticket card and a looping figure-8 (∞) track appears on it. A train runs on it endlessly and changes era as you drag through time, from 1902 to today. It runs in the phone's browser; no app download is needed.

Unofficial student project for I.BA_WEBXR (HSLU, HS 2026), not affiliated with SBB.

**Live:** https://im-tech-unfolded-559919.pages.switch.ch/ (open it on your phone)

**Author:** Adhurim Thaqi · **Last updated:** 10.11.2026

---

## Status at a glance (10.11.2026)

| | |
|---|---|
| **Working now** | Loading screen, start screen, error screens, 3D fallback view, ∞ track with arch viaduct, one train looping on it |
| **In progress** | F3: ticket card artwork, tracking hints ("Ticket lost"), MindAR filter tuning on real phones |
| **Next up** | F4 timeline with all 5 trains (due 25.11.2026) |
| **Tracking library** | MindAR – final decision on 10.11.2026 (8th Wall was tested and dropped) |

## Features and progress

The features F1–F6 come from the [project proposal](Documentation/WebXR_Project-Proposal_Endless-Line_Adhurim-Thaqi.pdf).

| Feature | What it does | Planned | Status |
|---|---|---|---|
| **F1** Loading screen | Logo, title and a "Loading trains… %" bar | 04.11.2026 | ✅ Done 04.11.2026 |
| **F2** Start, errors, fallback | "Start AR" button, camera/offline error messages, "View in 3D" without a ticket | 04.11.2026 | ✅ Done 04.11.2026 |
| **F3** Tracking & endless loop | Ticket is recognised, ∞ track appears, train loops endlessly | 18.11.2026 | 🟡 Track + loop done 04.11.2026; real ticket, hints and tuning still open |
| **F4** Timeline | Slider through 5 eras: train, colour mood and year change | 25.11.2026 | ⏳ Not started (5 train models already added 03.11.2026) |
| **F5** Sound | Era sounds with crossfade, mute button | 02.12.2026 | ⏳ Not started |
| **F6** Train info & polish | Tap the train for an info card, "Ride again", QR code on the ticket | 02.12.2026 | ⏳ Not started |

Legend: ✅ done · 🟡 in progress · ⏳ not started

### The five eras

| Year | Train |
|---|---|
| 1902 | A 3/5 steam locomotive |
| 1919 | Ce 6/8 II "Krokodil" |
| 1964 | Re 4/4 II |
| 1992 | Re 460 |
| 2019 | Giruno |

## Timeline

### What has been done

| Date | What happened |
|---|---|
| 28.10.2026 | Repository created, first project proposal ("ImTech Unfolded") added |
| 28.10.2026 | **Milestone 1:** project setup – Vite, A-Frame + MindAR loading, unit and browser tests |
| 03.11.2026 | **Concept change** from "ImTech Unfolded" to "Endless Line" (approved by the professor); new proposal PDF |
| 03.11.2026 | The 5 train models added (steam, Krokodil, Re 4/4 II, Re 460, Giruno) |
| 04.11.2026 | **F1** loading screen and **F2** start, errors and 3D fallback finished |
| 04.11.2026 | Technology discussion written: MindAR vs 8th Wall ([discussion.md](Documentation/discussion.md)) |
| 04.11.2026 | **F3 (part 1):** ∞ track with stone arch viaduct, train follows the loop at constant speed |
| 04.11.2026 | Tracking test (spike): MindAR and 8th Wall compared on the same video input |
| 10.11.2026 | **Decision: stay with MindAR.** 8th Wall test pages removed; MindAR test page kept for tuning |
| 10.11.2026 | New logo (animated on the start screen) and favicon |
| 10.11.2026 | **Site live on GitLab Pages:** https://im-tech-unfolded-559919.pages.switch.ch/ |

### What comes next

| Date | Milestone |
|---|---|
| 18.11.2026 | F3 finished: ticket tracking + ∞ loop with 1 train |
| 25.11.2026 | F4 timeline + all 5 trains |
| 02.12.2026 | F5 sound · F6 info cards & polish |
| 09.12.2026 | Hosting, share preview image, failure-path and device testing |
| 16.12.2026 | Demo station & oral report |

## Getting started

Requires **Node.js 22** or newer.

```bash
npm install
npm run dev
```

Then open the `https://localhost:5173/` URL shown in the terminal and accept the certificate warning.

### Testing on a phone

The camera only works over HTTPS, so the dev server uses a self-signed certificate.

1. Connect the phone to the same Wi-Fi as the laptop.
2. Run `npm run dev` and open the `Network: https://<laptop-IP>:5173/` URL on the phone.
3. Accept the certificate warning once (iPhone: "Show Details" → "visit this website").
4. Until the real ticket card exists, point the camera at the placeholder card: print [`spikes/print-card.png`](spikes/print-card.png) or show it on a second screen.

No card at hand? Tap **"No ticket? View in 3D"** on the start screen.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | HTTPS dev server, reachable on the local network |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build over HTTPS |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests in Chromium, Firefox and WebKit (Playwright) |
| `npm run check:size` | Check the build against the size budgets (trains ≤ 3 MB, each sound ≤ 300 KB, total ≤ 8 MB) |

## Deployment (GitLab Pages)

Every push to `main` runs the pipeline in [`.gitlab-ci.yml`](.gitlab-ci.yml) (set up 10.11.2026):

1. **test**: unit tests, production build, size budgets.
2. **pages**: builds the site and publishes it on GitLab Pages (HTTPS, so the camera works on phones).

**Live URL:** https://im-tech-unfolded-559919.pages.switch.ch/ (first deployed 10.11.2026). It updates a few minutes after each push to `main`; the pipeline status is under **Build → Pipelines** in GitLab.

## Built with

- [A-Frame](https://aframe.io/) 1.6.0 – 3D scene in the browser
- [MindAR](https://github.com/hiukim/mind-ar-js) 1.2.5 – image tracking of the ticket card
- [Vite](https://vite.dev/) – dev server and build
- Vitest and Playwright – tests
- Blender – train models (GLB)

## Project structure

```
Documentation/   Proposal, technical design, device test log, technology decisions
public/vendor/   A-Frame and MindAR (pinned versions)
scripts/         Size budget check
spikes/          MindAR tracking test page (dev server only, not in the build)
src/
  assets/        Train models (.glb) and the tracking target
  components/    A-Frame components (track, drag-to-orbit)
  scene/         Builds the AR scene and the 3D fallback scene
  track/         Maths and geometry of the ∞ track
  ui/            Screens and loading bar
  content.js     Era data (years, names, facts)
  main.js        Entry point
tests/
  unit/          Vitest tests
  e2e/           Playwright browser tests
```

## Documentation

| Document | What's in it |
|---|---|
| [Project proposal (PDF)](Documentation/WebXR_Project-Proposal_Endless-Line_Adhurim-Thaqi.pdf) | Concept, features F1–F6, schedule |
| [Technical design](Documentation/design-spec.md) | How each feature is built (since 03.11.2026) |
| [Technology discussion](Documentation/discussion.md) | Why MindAR and not 8th Wall, with sources and test results (since 04.11.2026) |
| [Device test log](Documentation/device-testing.md) | Manual checks on iPhone and Android |
| [Spikes](spikes/README.md) | How to run the MindAR tracking test on a phone |

## Open points

- Ticket card artwork (A6) and its compiled tracking target – the app still uses MindAR's example card.
- Era facts, info texts, sounds and the source link – placeholders for now.
- Phone test of the tracking (discussion.md §1.7.2) and MindAR filter values (device-testing.md).
- Share preview image (`og:image`) – can now use the live URL.
