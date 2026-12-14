# Problems and fixes

What went wrong while testing with the printed ticket, why, and how it was fixed. Newest first.

---

## 14.12.2026 · Cars popping up in front of the tunnels; grass over the road ends

**Seen (phone test, Android and iPhone):** at both ends of the village road the grass covered the asphalt, and cars and the bus appeared and vanished in the open just before the tunnels.

**Why:** the portals stood 4 mm from the road's end, but vehicles were only hidden in the last 16.5 mm, so they switched on and off 12 mm in front of the portal. The last stretch also climbed the corner hills steeply, where the hill's grass showed through the road on phones.

**Fix:** the road ends at the foot of the hills, and each portal stands 3 cm from the road's end. Those 3 cm run inside the rock. Vehicles drive into the dark opening and are switched off only 1.4 cm deep, behind the portal and rock, so they disappear smoothly. Checked over 60 s of driving: vehicles stay on the asphalt, and their tilt changes by at most 0.026 rad a step.

## 13.12.2026 · Island stuck after closing the info card; green blobs at the tunnels

**Seen (phone test):** after opening and closing Info, the island sat in an odd place and no longer followed the ticket. At both road ends a green cap hung over the rock beside the tunnel.

**Why:** not reproduced in the simulated camera; there taps on ✕ and on the backdrop work. One cause found: the card had no history entry, so Android's back gesture (a natural way to close a sheet) left the app and left the camera and island behind. The tunnel cap was a separate, wider grass shape sitting on the rock.

**Fix:** the card pushes a history entry; back closes the card and the app stays. "Look closer" waits for that entry to go before inspect pushes its own. The cap is gone; each portal is built into one rock outcrop. Browser tests for back and for Look closer.

## 13.12.2026 · Road and cars broken on the phone; trees in the wrong places

**Seen (phone test):** the village road had jagged edges and vanished into the grass before the tunnels; cars sank into it and nodded; trees stood on the road.

**Why:**
- The road lay a hair above the low-poly grass. Phones have less depth precision than a laptop, so the grass showed through.
- Raising the road to the highest ground around it left the cars at plain ground height, so they drove partly under the asphalt. Their tilt came from the bumpy ground, so they nodded.
- Every tree's position was measured while the scene was still being turned (25° in the 3D view, tipped onto the ticket in AR). The clearing rules for landmarks then checked the wrong trees.

**Fix:**
- The road follows one smooth height line, flat across like a real road, with a gravel verge down to the grass. It is drawn in front of the grass it lies on (polygon offset).
- Cars ride that same line, so they can't sink into it and tilt smoothly. Checked over 60 s of driving: never below the asphalt, tilt changes by at most 0.017 rad a step.
- Tree positions are computed from their own transforms relative to the island, not from world matrices. A browser test checks one tree's position and that it clears for the road.

## 13.12.2026 · New ticket: the flat design was too poor a target

**Problem:** The island flickered and was easily lost. The high-contrast test ticket tracked better but looked bad.

**Cause:** MindAR follows corners and texture. The old ticket (cream background, one big ∞, text, a QR code) gave it only about 12 points to track at arm's length and 8 from further away.

**Fix:** A new ticket built from an illustrated alpine poster, which has small, non-repeating detail almost everywhere (`scripts/make-ticket.py`, artwork `src/assets/targets/ticket-artwork.jpg`). The name tag is the only flat area. The QR code moved out of the ticket onto the page. The ticket keeps its 1542 × 848 shape, so the island sits on it as before. `ticket.png`, `ticket.mind`, `ticket-preview.webp` and `exports/Endless Line - A4.pdf` were rebuilt.

The tracking guard (`src/ar/track-guard.js`) now needs 14 % of the points instead of 20 %. The new ticket has 71 points at the near scale, so 20 % would have meant 15, and leaning in with half the ticket in view keeps only 13–14. `?keepShare=0.2` brings back the old value to compare on a phone. No other tracking value changed.

**Checked:** a synthetic test in headless Chromium using MindAR 1.2.5's own detector and tracker (frames rendered with true perspective plus camera noise, 40 frames per case, same conditions for both tickets):

| Case | Old ticket | New ticket |
|---|---|---|
| Arm's length, flat | 40/40 frames, 12 points | 40/40, 44 points |
| Far away | 40/40, 8 points, visible jitter | 40/40, 38 points, no jitter |
| Tilted 45° | not found | 40/40 |
| Rotated 35° | found, then lost | 40/40 |
| Leaning in, half visible (2 corners) | not found | 40/40 |
| Dim + noisy | 4/40 | 40/40 |
| Blur, desk-lamp glare | 40/40 | 40/40 |

Other surfaces matched 0–1 points while the guard needs 10. **Still to do:** test the printed ticket (matte paper) on the demo phone.

---

## 08.12.2026 · Samsung Internet showed the logo in the wrong colours

**Problem:** On the Samsung phone, the start screen looked different: pure black background, grey rails, dark red sleepers, a darker Start button.

**Cause:** Samsung Internet's dark mode recolours every website that doesn't declare itself dark. Our page is dark, but never told the browser.

**Fix:** `<meta name="color-scheme" content="dark">` in `index.html` and `legal.html`, and `color-scheme: dark` in `tokens.css`. Samsung Internet (and Chrome's auto dark mode) then leave the colours as designed.

---

## 08.12.2026 · Timeline shown from the start; island shaking when zoomed in

**Problem 1:** The timeline panel ("Era 1 of 5") was on screen from the first second of AR, before there was a train to control, and competed with the scan guide.

**Cause:** `startAr()` showed the timeline straight away. That breaks the proposal's UX concept, **Start → Scan → Travel in time → Learn**, where the Scan stage has only "a scan frame and hint until the ticket is recognised".

**Fix:** the timeline follows the stages:
- **Scan:** only the scan guide.
- **Found (Travel in time):** the timeline slides up. The first time, its label reads "Drag to travel in time" (the proposal mockup's wording) and the handle pulses until the slider or Play is first used; after that it shows "Era 2 of 5".
- **Lost for over 1 s:** back to Scan. The timeline slides away and Play stops, since nobody sees the train.
- **3D view:** no scan stage, so the timeline enters as soon as the view is ready.
- **One instruction at a time:** "Pinch to zoom in" no longer appears together with the timeline, but once, after the timeline has been used. The "lost" scan guide repeats it.
- Reduced motion: no slide, no pulse.

**Problem 2:** Zoomed in, the island shook.

**Cause:** zoom magnifies every small error of the estimated pose along with the picture, while MindAR's smoothing (a One Euro filter, `filterMinCF` / `filterBeta`) is tuned for 1×.

**Fix:** the smoothing grows with the zoom: both filter values ÷ zoom², at most ÷ 6 (`src/ar/track-guard.js`). At 1× nothing changes. At 2× it's 4× steadier, with a little more lag, which matters less because people hold still when zoomed in. MindAR's documentation (tracking config) describes the same trade-off: lower `filterMinCF` → less jitter, higher `filterBeta` → less delay.

**Tuning on the phone without a rebuild:** `?filterMinCF=0.0001&filterBeta=0.01&missTolerance=15&warmupTolerance=5` are the current values; change one at a time and note the result in device-testing.md.

---

## 08.12.2026 · Phone test of the test ticket: the island never disappeared, nobody knew what to do, no tap to focus

**Problem 1:** With the detailed test ticket, the island stayed on screen after the phone moved away from the paper. It never disappeared.

**Cause:** MindAR keeps tracking as long as **4** points of the target still match the camera picture, whatever the target. MindAR tracks the target at one image scale: 16 points on the old ticket, 46 on the test ticket, 57 on the random target. The new targets are full of small dots and ticks that look like ordinary texture, so a table or floor kept 4 of them "matching" and the target was never lost.

**Fix:** `src/ar/track-guard.js` wraps MindAR's tracker: it keeps tracking only while **20 %** of the points match, never fewer than 4. That's 4 for the old ticket (unchanged), 10 for the test ticket and 12 for the random target. A close-up with half the target in view stays well above that. With `?debug`, the screen shows "points matched / needed" live, to check this on the phone.

**Problem 2:** After Start AR, people didn't know what to do.

**Fix:** a scan guide (`src/ui/scan-guide.js`). While the target isn't found: a frame in the middle with a faint picture of the exact target to point at, a moving scan line, a small phone-over-paper drawing, and "Point your camera at the ticket · Hold your phone flat above it, about 30 cm away". It disappears when the target is found. It comes back with "Ticket lost, point at it again · Pinch to zoom instead of moving closer" once the target has been lost for 1 s.

**Problem 3:** Tapping the screen didn't focus the camera there, like the camera app does.

**Fix:** tapping the AR view (not the train) asks the camera to focus on that spot once, then keep focusing there (`pointsOfInterest` with `focusMode: single-shot`, then `continuous`), with a yellow ring where you tapped. Only browsers that let websites do this react (Chrome on Android); the others ignore it.

**Also:** a third test target, `?target=random`: an abstract greyscale pattern unrelated to the ticket (`scripts/make-random-target.py`, `exports/Endless Line - random target A4.pdf`). It has detail at every size and only greys, so a black-and-white print matches it exactly. It was recognised in **9 / 9** simulated photos in 3 runs out of 3, the best result of all targets (test ticket 6–9 / 9, old ticket 4 / 9).

---

## 08.12.2026 · Samsung S26: blurry and lost when leaning in; frozen after switching apps

**Problem 1:** Moving the phone closer to see details made the picture blurry, and the ticket was lost.

**Cause:** MindAR opens the camera with no settings (`facingMode: environment` only), so the browser gives a 640 × 480 picture from the main camera. Large phone main cameras can't focus closer than about 15–20 cm; the Samsung camera app hides this by switching to another lens, which a website can't do.

**Fix:** pinch to zoom (`src/ar/camera-zoom.js`). Two fingers zoom the **camera** (up to 4×) where the browser allows it (Chrome on Android). The phone stays at a distance it can focus, while the ticket gets bigger and sharper in the picture. MindAR sees a bigger ticket and draws the island bigger, so it still sits on the ticket. Where the camera can't zoom (Safari on iPhone), pinching scales the island instead. The zoom shows top right ("2.0×"); tap it to go back to 1×. A short "Pinch to zoom in" hint appears the first time the ticket is found. The camera is also asked for continuous autofocus where it supports it.

**Problem 2 (from a checklist review):** after switching to another app and back, the camera could stay frozen.

**Cause:** Android may end the camera stream while the browser is in the background; nothing restarted it.

**Fix:** when the page is shown again (or the stream reports it ended), MindAR restarts, the same way as after turning the phone (`src/ar/camera-shape.js`).

---

## 08.12.2026 · Test ticket with high contrast (does the artwork fix the close-up drops?)

**Problem:** The ticket still drops out when the phone gets close (see 25.11.2026 below). The suspected cause is the artwork: large areas of one colour (the cream background, the red ∞) give MindAR nothing to recognise.

**Test:** a high-contrast test ticket, same size and layout as the real one. The red header and the info column with the QR code stay; the main area becomes a low-poly landscape (neighbouring triangles differ clearly in brightness, never a repeating pattern), with the ∞ as a railway track with sleepers, station names, year badges and small irregular marks in every triangle. Generated by `scripts/make-test-ticket.py`, compiled with MindAR 1.2.5 into `src/assets/targets/ticket-test.mind`.

Simulated phone photos (tilted, sensor noise, slight blur; 3 full views incl. dim light and lamp glare, 6 close-ups ≈ 2× zoom), 3 runs each:

| | Current ticket | Landscape only | + track and labels | **+ small marks (used)** |
|---|---|---|---|---|
| Tracking points | 48 | 111 | 104 | **110** |
| Matching points | 2246 | 4025 | 4317 | **4640** |
| Recognised | 4 / 9 | 6 / 9 | 7 / 9 | **7–9 / 9** |
| Close-ups recognised | 1 / 6 (QR column only) | 3 / 6 | 4 / 6 | **4–6 / 6** |

**How to test on the phone:** print `exports/Endless Line - test ticket A4.pdf` at 100 % on **matte** paper, cut it out, and open the app with **`?target=test`** at the end of the address. Without it, the app looks for the normal ticket, so both can be compared with the same build.

**If it is clearly better:** the final ticket keeps this kind of detail everywhere (the look can be calmer, but no large plain areas). Then it replaces `ticket.png` / `ticket.mind`, and `?target=test` can go.

---

## 02.12.2026 · Second feedback: the train looked unnatural in the curves, the island never changed

**Problem 1:** The professor found the endless track unnatural: in the curves, the train swings round like a toy.

**Cause:** Measured: the ∞'s tightest curve has a radius of **0.17** ticket widths, but the train was **0.20** long (scale 0.2), so the curve was tighter than the train was long. On a real railway the radius is hundreds of locomotive lengths. The train was also more than twice as tall as the chalets (0.07 vs 0.03).

Printing the ticket bigger does **not** change this: the whole scene is sized from the ticket, so the track, train and island grow together and the ratio stays the same. A bigger print helps the tracking, not the look. Wider loops were checked too: at 0.45 instead of 0.4 the track would run through 31 of the Blender island's trees, bushes and flowers, so the track shape stays.

**Fix:** The train is smaller: scale **0.12** (`src/train-scale.js`). The curve radius is now ≈ 1.4 train lengths, and the train is about as tall as a chalet. The rails, sleepers and ballast are sized from the same value (`trackSize()` in `src/track/track-geometry.js`), so the wheels stay on the rails, and the tap area stays as big as before. For comparing on a phone: `?trainScale=0.15` (allowed 0.06–0.25).

**Problem 2:** "When the train changes, the trees, houses … should change too. Something in black and white."

**Fix:** The island changes with the era, without a new Blender model: the code shows, hides and grows the named objects (`src/scenery/era-scenery.js`, `src/components/track-scenery.js`). They grow out of the ground or sink into it one after another.

| Era | Island | Colour |
|---|---|---|
| 1902 | Forest, one chalet, no gardens | **black and white** |
| 1919 | Second chalet; **overhead line** (masts and wire) along the track, since the Krokodil was electric | sepia |
| 1964 | Third chalet, first trees cleared, gardens | colour fades in |
| 1992 | All four chalets, more trees gone | almost full colour |
| 2019 | Full village | full colour |

The overhead line is built in code (`src/track/catenary.js`): masts on the outside of the loops, none near the crossing, never through a chalet (trees and bushes in the way are cleared from 1919). Black and white is a second value in the colour mood (`tone` in `src/content.js`: 0 = black and white, 1 = sepia).

**Checked:** unit tests (`tests/unit/era-scenery.test.js`, `tests/unit/train-scale.test.js`), a browser test (1902: 1 chalet, no line, black and white → 1992: 4 chalets, line up) and screenshots of every era.

**Still open from this feedback:** shiny targets. Print the ticket on **matte** paper, not laminated: light reflections wipe out the tracking points. Reprint together with the new ticket artwork (see the next entry), ideally A5 or bigger.

---

## 25.11.2026 · The island disappears when leaning in close

**Problem:** Moving the phone closer to look at the train, or around the island, quickly loses the ticket and the island disappears. A friend's 8th Wall project keeps the scene in place.

**Cause, part 1, the library:** 8th Wall has world tracking (SLAM): it understands the room, so the scene stays even without the image. MindAR only tracks the image; with the ticket out of view it has nothing to hold on to. We stay with MindAR (too late to switch, see [discussion.md](discussion.md)), so the ticket itself has to stay recognisable at close range.

**Cause, part 2, the artwork:** MindAR keeps only **48 tracking points** for the whole ticket, in the header text, the info column, the QR code and the year labels. The big ∞ area has 4 (all at the crossing) and **none in either loop**: a smooth red shape on a plain background has no corners to track. Close-up "phone photos" (about 15 cm above the ticket):

| Close-up | Current ticket | Prototype with sleepers + contour lines |
|---|---|---|
| Left ∞ loop | ❌ not found (29 feature points in the frame) | ✅ found (240) |
| Middle of the ∞ | ❌ (0) | ❌ (69) |
| QR corner | ✅ | ✅ |

Extra targets cut from parts of the current ticket (left half, right half, middle …) did **not** help: those parts have no features either.

**Fix, part 1 (done, code):** MindAR's `missTolerance` raised from 5 frames (≈ 0.2 s) to 15 (≈ 0.5 s) in `src/tracking-filter.js`. Short drops (blur, quick moves) now recover from the last pose instead of hiding the island and starting a slow re-detection.

**Fix, part 2 (pending, artwork):** a ticket with fine, high-contrast detail across the whole card: sleepers across the ∞ (it becomes a railway track) and contour lines in the background (an alpine map). Then reprint and compile `ticket.mind` again. The middle needs stronger detail than the prototype (e.g. darker contour lines, small station names).

---

## 25.11.2026 · Showcase (inspect mode) had no animation

**Problem:** Tapping the train opened inspect mode, but the train just stood still. It felt broken.

**Cause:** Inspect mode showed a static copy of the train. Nothing moved unless you dragged it.

**Fix:** `src/inspect/showcase-motion.js` (used by `src/inspect/inspect-view.js`):
- **Fly-in:** the train grows from 55 % to full size with a half turn (0.7 s, ease-out).
- **Turntable:** afterwards it turns slowly (14°/s). Dragging, pinching or the mouse wheel pause it; it picks up again 2.5 s after the last gesture.
- With *reduce motion* switched on in the phone's settings, there is neither.

**Checked:** unit tests (`tests/unit/showcase-motion.test.js`), all inspect-mode browser tests, and screenshots at 0.15 s (small, turned) and 3 s (full size, turning).

---

## 25.11.2026 · Tracking only worked in the orientation AR was started in

**Problem:** The ticket was only found while the phone was held upright (portrait). After turning the phone, the island no longer appeared.

**Cause:** MindAR sizes its tracker once, from the camera image at start (`inputWidth` / `inputHeight`). Turning the phone swaps the camera image between portrait and landscape, and the old tracker can no longer match it. MindAR 1.2.5 does not handle this itself.

**Fix:** `src/ar/camera-shape.js` watches the camera image. When it changes shape, MindAR is stopped and started again (about 1 s, "Starting camera…" shows meanwhile). While inspect mode is open, the restart waits until it closes.

A second bug showed up while testing the fix: the old tracker's last frame can mark the ticket as found *after* it was stopped. MindAR only sends `targetFound` on a change, so the new tracker never sent one, and the hint kept saying "Point your camera at the ticket". Fix: on every `arReady` the target is reset to "not found" (`src/main.js`, `startAr`).

**Checked:** unit tests (`tests/unit/camera-shape.test.js`) and a browser test with a fake camera: "phone turned" → restart → ticket found again after about 1 s.

---

## 25.11.2026 · The island shook a lot

**Problem:** On the laptop webcam and on the phone, the island jittered constantly, even with the ticket lying still.

**Cause:** MindAR smooths the ticket position with a One Euro filter. Its defaults (`filterMinCF 0.001`, `filterBeta 1000`) barely smooth at all: a beta of 1000 turns the smoothing almost off as soon as anything moves, so camera noise shows up directly. The values had never been tuned. The large island, which reaches beyond the ticket and up into the air, makes every small error more visible. A laptop webcam (low resolution, hand-held paper) adds more noise.

**Fix:** `src/tracking-filter.js`:
- New defaults **`filterMinCF 0.0001`, `filterBeta 0.01`**: much steadier, slightly more lag when moving fast.
- The values can be overridden in the URL to tune on a phone without a rebuild, e.g. `?filterMinCF=0.0001&filterBeta=0.001` (steadier still, more lag). Allowed: `filterMinCF`, `filterBeta`, `missTolerance`, `warmupTolerance`, positive numbers only.

**Still to do:** compare on two phones and write the final values in the table in [device-testing.md](device-testing.md#mindar-filter-values).

---

## 25.11.2026 · "Point your camera at the ticket" stayed on screen

**Problem:** The hint stayed visible while the train was already running on the ticket.

**Cause:** The hint was shown on `arReady` but never hidden. The "Ticket lost" hint from the design spec was not built yet.

**Fix:** `src/ui/tracking-hint.js`: found → hint hidden; lost for more than 1 s → "Ticket lost, point at it again"; a short loss does not make it flicker. As in the [design spec](design-spec.md) (AR state machine).

**Checked:** unit tests (`tests/unit/tracking-hint.test.js`) and a browser test with a fake camera where the ticket disappears and comes back.

---

## 25.11.2026 · The printed ticket was not recognised at all

**Problem:** Holding the camera over the printed ticket showed nothing.

**Cause:** The app still used MindAR's example image (`targets/placeholder.mind`, a blue "MindSoft" card) as its target. The printed ticket was never compiled into a target.

**Fix:** The ticket card (the area inside the dashed line on `exports/Endless Line - A4.pdf`) was rendered at high resolution, saved as `src/assets/targets/ticket.png` and compiled with MindAR 1.2.5's compiler into `src/assets/targets/ticket.mind`. `src/main.js` now loads `targets/ticket.mind`.

**If the ticket design changes:** export the new ticket card as PNG and compile it again, e.g. with MindAR's online compiler (<https://hiukim.github.io/mind-ar-js-doc/tools/compile>), then replace both files. The `.mind` file must match the printed ticket exactly.

**Checked:** MindAR finds the ticket in a tilted, darkened "phone photo" of the page, but not with the old placeholder target; in a browser test with a fake camera it is found after about 3 s.

---

## 25.11.2026 · Scanning the QR code shows a GitLab 404

**Problem:** The QR code on the ticket opens `im-tech-unfolded-559919.pages.switch.ch`, which shows *404 – The page you're looking for could not be found*.

**Cause:** Not a broken deploy. GitLab Pages **access control** is on: only signed-in project members may see the site, and GitLab shows a 404 to everyone else. Signing in on gitlab.switch.ch is not always enough on a phone: each Pages site runs its own sign-in step, which QR-scanner browsers and Samsung Internet often break.

**Fix (pending):** In GitLab, *Settings → General → Visibility, project features, permissions → Pages → Everyone*. This needs a maintainer or the course admin; we cannot change it ourselves yet. Until then, visitors who are not project members get the 404.

**Workaround for testing on a phone:** run the dev server and open it over the local network (see below).

---

## 25.11.2026 · Phone could not reach the dev server ("site is not responding")

**Problem:** `npm run dev` on the laptop, `https://<laptop-ip>:5173/` on the phone → *This site is not responding*.

**Cause:** Windows Firewall only allowed Node.js on **Public** networks, but the phone hotspot was a **Private** network, so the phone's requests were dropped.

**Fix:** a firewall rule for the dev-server port on private networks (PowerShell as administrator):

```powershell
New-NetFirewallRule -DisplayName "Vite dev server (5173)" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow -Profile Private
```

**How to test on a phone:**
1. Phone hotspot on, laptop connected to it. University Wi-Fi often blocks devices from reaching each other.
2. `npm run dev` and note the **Network** address it prints.
3. On the phone, open that address in Chrome and accept the certificate warning (*Advanced → Proceed*). The dev certificate is self-signed; the camera still works because it is HTTPS.

---

## 25.11.2026 · Deployed site still showed the old version

**Problem:** After pushing, the GitLab Pages site still did not track the ticket while `npm run dev` did.

**Cause:** The browser still had the old page cached. GitLab Pages lets browsers keep pages for up to 10 minutes.

**Fix:** wait until the pipeline (`test`, `pages`, `pages:deploy`) is green, then hard-reload (**Ctrl+Shift+R**) or use a private window. To see which version is live: DevTools → Network → filter `mind` → `ticket-….mind` is new, `placeholder-….mind` is old.

---

## Notes

- **"VR" button at the bottom right (corrected 02.12.2026):** this note first said the button was Samsung Internet's own. That was wrong: it is A-Frame's "Enter VR" button. A-Frame 1.6 renamed the setting that hides it to `xr-mode-ui`; the old `vr-mode-ui: enabled: false` in `src/scene/build-scene.js` did nothing. Fixed by using `xr-mode-ui`; a browser test checks the button is gone.
