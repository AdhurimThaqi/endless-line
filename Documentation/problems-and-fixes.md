# Problems and fixes

What went wrong while testing with the printed ticket, why, and how it was fixed. Newest first.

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

- **"VR" button in Samsung Internet:** the floating "VR" button at the bottom right is Samsung Internet's own button for pages with a playing video (the camera feed), not part of the app (`vr-mode-ui` is off). It does not appear in Chrome.
