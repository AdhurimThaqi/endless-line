# Endless Line

A handheld Web AR experience about the history of Swiss rail. Scan the ticket card and a looping figure-8 (∞) track appears on it. A train runs on it endlessly and changes era as you drag through time, from 1902 to 2019. It runs in the phone's browser; no app download is needed.

Unofficial student project for I.BA_WEBXR (HSLU, HS 2026), not affiliated with SBB.

**▶ Try it (public link):** **https://adhurimthaqi.github.io/endless-line/**

Open it on your phone (Chrome on Android, Safari on iPhone) and point the camera at the printed ticket. No ticket? Tap "View in 3D".

The GitLab Pages copy (https://im-tech-unfolded-559919.pages.switch.ch/) only opens for signed-in project members.

**Author:** Adhurim Thaqi · **Last updated:** 13.12.2026

---

## Status at a glance (15.12.2026)

| | |
|---|---|
| **Working now** | Tracking of the illustrated ticket, ∞ track on a modelled island that grows with the era (a landmark per era, with a pin to tap for a fact), cows, a village house and mountains as on the ticket, a build-up on first sight, a station stop with passengers who board, villagers on gravel footpaths, a supermarket, bus stop and cyclists in the newer eras, weather (clear, rain, snow, fog) from a labelled button top right with a tip that points it out, station voices at every stop with captions, sound that follows the movement in the scene, timeline through 5 eras (one train each, 1902 black and white → colour), info card with checked train facts, inspect mode, scan guide, tap to focus in AR |
| **In progress** | Phone tests of the station stop, weather and sound (device-testing.md) |
| **Next up** | Feature freeze 15.12.2026, backup video, presentation on 16.12.2026 |
| **Tracking library** | MindAR – final decision on 10.11.2026 (8th Wall was tested and dropped) |

## Features and progress

The features F1–F6 come from the [project proposal](Documentation/WebXR_Project-Proposal_Endless-Line_Adhurim-Thaqi.pdf).

| Feature | What it does | Planned | Status |
|---|---|---|---|
| **F1** Loading screen | Logo, title and a "Loading trains… %" bar | 04.11.2026 | ✅ Done 04.11.2026 |
| **F2** Start, errors, fallback | "Start AR" button, camera/offline error messages, "View in 3D" without a ticket | 04.11.2026 | ✅ Done 04.11.2026 |
| **F3** Tracking & endless loop | Ticket is recognised, ∞ track appears, train loops endlessly | 18.11.2026 | ✅ Illustrated ticket since 13.12.2026 (measured: tracks when tilted, leaning in and in dim light); phone test of the print still open |
| **F4** Timeline | Slider through 5 eras: train, colour mood and year change | 25.11.2026 | ✅ Done 17.11.2026 (coupled train added the same day) |
| **F5** Sound | Era sounds with crossfade, mute button | 02.12.2026 | ✅ Back 14.12.2026 with recorded clips, every sound triggered by movement in the scene; 15.12.2026: station stop, wheel beats, weather (the synthesised sound was dropped on 08.12.2026 for sounding artificial) |
| **F6** Train info & polish | Tap the train for an info card, "Ride again", QR code on the ticket | 02.12.2026 | ✅ Info card with checked facts, "Ride again", inspect mode, QR code on the A4 page, landmark pins (13.12.2026) |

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
| 17.11.2026 | **F4 timeline:** slider with 5 eras, year counter, sepia → colour mood, Play button; the other 4 trains preload in the background |
| 17.11.2026 | Fonts: Source Serif 4 + Source Sans 3 (self-hosted) |
| 17.11.2026 | **Coupled train** ([design](Documentation/design-coupled-train.md)): each era's locomotive couples in front instead of replacing the last, each keeps its own era colour, year labels above, steam smoke from the 1902 engine |
| 24.11.2026 | **After the first feedback** ([design](Documentation/design-feedback-rework.md)): back to one train per era; trees, hills and mountains around the track; Info button with a card per train; inspect mode (tap the train to turn and zoom it) |
| 24.11.2026 | **Modelled scenery:** the code-built trees and mountains replaced by a low-poly island modelled in Blender (lake, chalets, pines, flowers) |
| 25.11.2026 | **First test with the printed ticket:** real tracking target, steadier tracking, "Ticket lost" hint, works in both orientations, inspect animation ([problems and fixes](Documentation/problems-and-fixes.md)) |
| 02.12.2026 | **After the second feedback:** smaller train so it runs naturally through the curves; the island changes with the era (chalets, trees, gardens, overhead line from 1919); 1902 in black and white |
| 02.12.2026 | **Inspect mode transitions:** tapping the train flies it off the track onto a turntable with a piece of track, in front of a studio backdrop in the era's colours; closing flies it back to its place on the track |
| 02.12.2026 | **After the third feedback:** on the turntable the sleepers scroll under the train and its wheels turn, so it looks like it's driving (the "illusion of movement"); A-Frame's VR button removed |
| 08.12.2026 | **Close-ups and tracking:** pinch to zoom in AR (zooms the camera instead of leaning in, which blurred the picture); continuous focus; the camera restarts after switching apps; tap to focus; a scan guide that shows what to point at; the target is now lost when too few of its points match; two test targets (`?target=test`, `?target=random`); the timeline appears only once the ticket is found (UX stages Scan → Travel in time) and invites the first drag; steadier tracking when zoomed in; sound dropped |
| 09.12.2026 | **Public site on GitHub Pages:** https://adhurimthaqi.github.io/endless-line/ (repository [AdhurimThaqi/endless-line](https://github.com/AdhurimThaqi/endless-line)) |
| 13.12.2026 | **New ticket and a valley that grows:** illustrated ticket as the only AR target; verified train facts; each era visibly changes the valley (station, water tower, hay meadow and rowing boat; hydropower plant; a road with cars between two tunnels, street lamps and a petrol station; apartment blocks, a modern station, a bus and a sailing boat; wind turbines, solar roofs, a playground, and the petrol station turned charging station), with a pin to tap for a short fact; info card says "Top speed in service" |
| 14.12.2026 | **Sound and the ticket scene:** recorded sound (ambience, station, whistle, passing trains and cars, mute button); cows, a village house and snowy mountains as on the ticket; the island builds itself up on first sight; tunnels the cars drive into; PDF documentation |
| 15.12.2026 | **A living valley:** the train stops at the station (a raised platform at the viaduct) every lap except the 1919 freight train; passengers board and get off; villagers walk by the lake, a farmer by the pasture, people and children in town; weather menu with rain (lightning and thunder), snow that settles on roofs and fields, and fog; the 1919 power plant shows water running down its pipe, a turbine wheel and power pulses into the overhead line; more train sound: steam chuffs and rail-joint clacks synced to the wheels, rolling rumble, braking and pulling out recorded at a real station, station gong, door beeps, conductor's whistle; after the first phone test: station announcements (ElevenLabs) timed to the approach and the stop, rounder people with umbrellas in the rain, footpaths without grass, a supermarket, bus stop and cyclists, a weather tip; after the second phone test: weather and sound moved to the top-right corner (the buttons covered the era label on small phones), a voice at every stop (the conductor's call in 1902 and 1964), captions while a voice plays |

### What comes next

| Date | Milestone |
|---|---|
| 14.12.2026 | Phone test of the printed ticket and the landmarks; device test log on iPhone and Android |
| 16.12.2026 | **Demo day fixes:** station voices on a timer (first after 6 s, then every 20 s, taking turns) that also play after scanning; sound on iPhones with the silent switch on; back to Scan after the train view in AR; "Tap" on the landmark pins and a "Tap the train" tag; an alpine backdrop behind the train |
| 15.12.2026 | Feature freeze, backup video of AR, rehearsal |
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
4. Point the camera at the ticket: print `exports/Endless Line - A4.pdf` at 100 % on matte paper (rebuild it with `python scripts/make-ticket.py`).

No card at hand? Tap **"No ticket? View in 3D"** on the start screen.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | HTTPS dev server, reachable on the local network |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build over HTTPS |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests in Chromium, Firefox and WebKit (Playwright) |
| `npm run scenery` | Turn the Blender export (`exports/endless-line-track-scenery.glb`) into the app's scenery model |
| `npm run check:size` | Check the build against the size budgets (trains ≤ 3 MB, each sound ≤ 300 KB, total ≤ 8 MB) |

## Deployment

### GitHub Pages (public)

**Public URL:** https://adhurimthaqi.github.io/endless-line/ (first deployed 09.12.2026). Anyone can open it, so this is the link for the QR code, the presentation and testers.

Every push to `main` on GitHub ([AdhurimThaqi/endless-line](https://github.com/AdhurimThaqi/endless-line)) runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): unit tests, production build, size budgets, then GitHub's Pages deployment (no `gh-pages` branch; `main` is the only branch). It updates about a minute after the push; the status is under **Actions** on GitHub.

The repository has two remotes, so push to both:

```bash
git push origin main   # GitLab
git push github main   # GitHub (redeploys the public site)
```

### GitLab Pages (members only)

Every push to `main` runs the pipeline in [`.gitlab-ci.yml`](.gitlab-ci.yml) (set up 10.11.2026):

1. **test**: unit tests, production build, size budgets.
2. **pages**: builds the site and publishes it on GitLab Pages (HTTPS, so the camera works on phones).

**URL:** https://im-tech-unfolded-559919.pages.switch.ch/ (first deployed 10.11.2026; only signed-in project members can open it). It updates a few minutes after each push to `main`; the pipeline status is under **Build → Pipelines** in GitLab.

## Built with

- [A-Frame](https://aframe.io/) 1.6.0 – 3D scene in the browser
- [MindAR](https://github.com/hiukim/mind-ar-js) 1.2.5 – image tracking of the ticket card
- [Vite](https://vite.dev/) – dev server and build
- Vitest and Playwright – tests
- Blender – train models (GLB)
- Sounds from [Pixabay](https://pixabay.com/) (free to use): countryside ambience by alex_jauk; electric train passing and train entering and leaving a station by freesound_community; train whistle by soundsgoodmusic; car pass by universfield. steam train by scottishperson; crowd, station chime and announcement header by freesound_community. Station announcements and the conductor's call: voices made with [ElevenLabs](https://elevenlabs.io/). Rain, wind, thunder and wheel beats are synthesised in the browser (`src/audio/synth.js`)
- [Source Serif 4](https://github.com/adobe-fonts/source-serif) (years, headings) and [Source Sans 3](https://github.com/adobe-fonts/source-sans) (text) – self-hosted in `src/assets/fonts/`, SIL Open Font License

## How the trains are loaded

There is no `<a-scene>` or `src="…glb"` written in `index.html`. The scene is built in JavaScript, and a train's path is passed along like this:

1. The models are in `src/assets/trains/` (`steam.glb`, `krokodil.glb`, …).
2. `src/content.js` says which era uses which model, e.g. `model: 'trains/steam.glb'`.
3. `src/asset-urls.js` turns that short path into the real URL. Vite adds a hash to file names in the build (`steam-BxgYz2f7.glb`), so a path typed by hand would break after deploying.
4. `src/main.js` passes the URLs of all five trains to the scene builder.
5. `src/scene/build-scene.js` creates the `<a-asset-item>` (for the loading bar) and the `#train` entity with the `era-train` component, which loads the models and swaps the train per era.

Open the browser's developer tools to see the finished `<a-scene>` in the DOM.

**Why built in JavaScript?** The hashed URLs work after the build, all era data stays in one file (`content.js`), and AR mode and the 3D fallback share the same code instead of two copies of the scene.

**Loading order (option 2: background preload).** Only the first era's train loads before "Start AR" is enabled, so the app starts fast. Once the first train is on screen (AR: when the ticket is first found; 3D: when the view opens), the other four are downloaded quietly one after another. By the time someone drags the slider, they are usually ready and the train swaps at once. If one isn't ready yet, the timeline shows "Loading train…" and it swaps as soon as it has loaded. Each model is downloaded once (about 630 KB for all five).

## Project structure

```
Documentation/   Proposal, technical design, device test log, technology decisions
public/vendor/   A-Frame and MindAR (pinned versions)
scripts/         Size budget check, scenery preparation
spikes/          MindAR tracking test page (dev server only, not in the build)
src/
  assets/        Train and scenery models (.glb), fonts and the tracking target
  components/    A-Frame components (track, train, era colour mood, drag-to-orbit)
  scene/         Builds the AR scene and the 3D fallback scene
  track/         Maths and geometry of the ∞ track, placing a vehicle on it
  train/         Train helpers: wheels, chimney, smoke
  ui/            Screens, loading bar, timeline
  content.js     Era data (years, names, facts, colour mood)
  state.js       Current era, shared by the timeline, train and mood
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
| [Coupled train](Documentation/design-coupled-train.md) | Design of the coupled train, labels and steam smoke (17.11.2026, replaced 24.11.2026) |
| [Feedback rework](Documentation/design-feedback-rework.md) | One train per era, info card, inspect mode, track scenery (24.11.2026) |
| [Technology discussion](Documentation/discussion.md) | Why MindAR and not 8th Wall, with sources and test results (since 04.11.2026) |
| [Device test log](Documentation/device-testing.md) | Manual checks on iPhone and Android |
| [Problems and fixes](Documentation/problems-and-fixes.md) | What went wrong when testing with the printed ticket, why, and how it was fixed (since 25.11.2026) |
| [Spikes](spikes/README.md) | How to run the MindAR tracking test on a phone |

## Open points

- Phone tests (device-testing.md) of the printed illustrated ticket: distance, angles, light, leaning in, and that the old ticket is no longer recognised; the tracking guard share (`?keepShare=0.2` to compare).
- Phone tests of the landmarks: each era, the pins following their landmarks while moving and zoomed, tapping the train next to a pin, frame rate in 2019.
- Share preview image (`og:image`) – can now use the public URL.
- F4: phone test of the timeline; era light colours in `content.js` are first guesses.
- Phone tests of the new parts: the station stop and its sounds, weather in AR (snow particle size, fog at AR scale), frame rate with people and weather.

# While testing what i should look for:
- how big the island looks on the ticket;
- whether the train is easy to see and tap;
- whether tracking holds steady (once it's set up);
- anything on the page you'd add or remove.
