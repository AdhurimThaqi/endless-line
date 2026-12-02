# Endless Line – Technology Discussion

Why we chose each technology, what the alternatives were, and the evidence behind each choice.
Every topic follows the same structure: **question → options → facts (with sources) → decision → open points**.
Where a source is a third-party blog rather than the vendor itself, it is marked as such.

Author: Adhurim Thaqi · Started: 04.11.2026

| # | Topic | Status |
|---|---|---|
| 1 | [AR tracking: MindAR vs 8th Wall (and others)](#1-ar-tracking-mindar-vs-8th-wall) | **Decided: MindAR** – spike tested, 8th Wall dropped (10.11.2026) |

---

## 1. AR tracking: MindAR vs 8th Wall

**Question:** Which library should find the ticket card in the camera image and keep the train anchored on it?

**Context:** The professor's feedback: 8th Wall is better, especially when the phone is tilted and moved around.

### 1.1 Options

| Option | What it is |
|---|---|
| **MindAR** (image tracking) | Open-source (MIT) Web AR library. Detects and tracks a flat printed image in the camera feed, entirely in the browser. Has an A-Frame build. |
| **8th Wall** | Formerly a commercial, hosted Web AR platform (Niantic). Image targets, world tracking (SLAM), face effects. Since 2026 an open-source framework plus a separate SLAM binary. |
| **WebXR `immersive-ar`** | The browser standard for AR, using the phone's native AR (ARCore). |
| **AR.js** | Older open-source library (markers, location, image tracking via NFT). |
| **Commercial SDKs** (Zappar, Onirix, …) | Hosted platforms with licences/subscriptions. |

### 1.2 Where the professor is right

8th Wall's tracking **is** stronger than MindAR's in the situation the professor describes:

- **MindAR is image tracking only.** In every frame it must recognise the card's features. When the phone is tilted steeply, the card's image gets foreshortened, features stop matching, and tracking drops. When the card leaves the camera view, the content disappears (MindAR hides the target content on `targetLost`; we saw this in our own code, see `design-spec.md` §3 F3).
- **8th Wall has world tracking (SLAM).** It understands the room around the card, not just the card. Its migration docs say that image targets need the SLAM chunk loaded [5]. Our reading of that: image tracking runs on top of world tracking, which is what keeps content stable when tilting or when the card is partly out of view. *To be verified in the spike (§1.6).*
- **8th Wall also supports curved targets** (cylinders, cones, e.g. bottles and cans). MindAR only supports flat images. *(Not relevant for us: the ticket is flat.)*
- **MindAR is no longer actively developed.** The latest release is v1.2.5 from 16.01.2024. The last push to the repository was 11.06.2024, and 112 issues are open [7]. The new 8th Wall repository was created on 24.02.2026 and was still being updated on 01.11.2026 [3][7].

### 1.3 Why we still chose MindAR (and why the old reasons need updating)

When we chose (28.10 / 03.11), the reasoning was: *MindAR = free, open source, covered in SW02–SW04; 8th Wall = commercial and being retired.* The second half of that is now **out of date**: 8th Wall is no longer just "retired", it has been partly **open-sourced**. The honest comparison today:

| Criterion | MindAR | 8th Wall (2026, open-source edition) | Winner |
|---|---|---|---|
| Tracking when tilting / moving | Image only, drops at steep angles or when the card leaves the view | Image targets + SLAM, more stable | **8th Wall** |
| Cost | Free | Free; the hosted platform no longer exists [1][2] | Tie |
| Licence | MIT, full source [7] | Framework MIT; **SLAM is a binary-only licence**, source not public [1][3] | **MindAR** (fully open, auditable) |
| Hosting and workflow | Static files from any HTTPS host; target compiled in the browser | Must now be **self-hosted**; cloud editor, login and Studio closed on 28.02.2026 [1][2]; targets via a new CLI [3] | **MindAR** (simpler, already working) |
| Stability of the tooling | Unchanged since 2024: old, but predictable | In transition: docs being migrated, new releases still announced [1] | **MindAR** for a 6-week project |
| Active development / future | None since 2024 | Community-driven, active [1][3] | **8th Wall** |
| Course fit | Taught in SW02–SW04, A-Frame build used in class | Has A-Frame and three.js integrations [3], but not covered in the course | **MindAR** |
| Already working in our project | Yes: loading, start, camera, errors, fallback (F1/F2 done 04.11) | Would need a new integration | **MindAR** |
| iOS + Android in the browser | Yes (camera + its own computer vision in WebGL) | Yes | Tie |

**The other options are out:**
- **WebXR `immersive-ar`**: iOS Safari still does not support it in 2026, and Apple has announced no plans [6, secondary sources]. Half of our users (iPhone) would get no AR, so it fails the proposal's "iOS & Android" requirement.
- **AR.js**: its image tracking (NFT) is older and less stable than MindAR's; no advantage for us.
- **Commercial SDKs**: licence costs and vendor accounts for a student project; the same lock-in risk that just hit every 8th Wall customer.

### 1.4 Facts about the 8th Wall shutdown (with sources)

- **28.02.2026:** login, cloud editor, Studio, account creation and project export closed [1][2].
- **28.02.2026 – 28.02.2027:** existing *published* hosted projects keep running read-only; after that hosting is shut down and data deleted [2].
- **Open source:** "The framework, core modules, and supporting tools are available under the MIT License." Modules include Image Targets, Face Effects and Sky Effects [1][3].
- **SLAM:** "SLAM has not been open sourced and will only be available in the Distributed Engine Binary", under a binary-only licence that covers commercial and non-commercial use [1][3].
- **Removed:** VPS, Maps and Hand Tracking are not in the binary [1][5].
- **Status:** "8th Wall is now community-driven." [3]

So when someone says "8th Wall is better", the 8th Wall people remember (hosted, with a cloud editor) **no longer exists**. What exists now is a self-hosted engine with a closed-source SLAM part.

### 1.5 Decision

**Final (10.11.2026): MindAR.** The spike test (§1.7) showed no tracking advantage for 8th Wall that would justify its extra download, closed-source SLAM binary and new integration. The 8th Wall spike was removed from the repository; the comparison stays here as the reason for the decision.

Reasons:
1. The ticket card is a **flat image on a table**, which is exactly MindAR's strength. Users look *down* at the card from 30–60 cm, not around a room.
2. It is **fully open source (MIT)** and runs from plain static files, with no account, cloud service or binary-only component that could change licence or disappear. The 8th Wall shutdown shows this risk is real.
3. It is **taught in the course** and **already integrated and tested** (F1 and F2 done, 51 browser tests passing).
4. Switching to a platform whose own docs are still being migrated adds risk to a **6-week solo project**.

**Mitigations for the tilting weakness** (planned for F3):
- **Ticket design:** high contrast, sharp edges, many asymmetric details, so MindAR finds features even when foreshortened (SW04; MindAR's compiler shows the feature points).
- **Hold the train on short losses:** keep the last pose for ~1 s instead of hiding immediately, so brief tracking drops at steep angles don't flicker (already planned in F3: "Tracking lost > 1 s").
- **Tune the filters** (`filterMinCF`, `filterBeta`, `missTolerance`) on real phones and log the values in `device-testing.md`.
- **Guide the user:** the hint "Point your camera at the ticket" plus a scan frame steers people towards good viewing angles.

### 1.6 Open point: prove it with a test, not opinions

The professor's argument is about real-world tracking quality, so the fair answer is **a measurement**. Plan (timeboxed to 1 day, after the ticket card exists, before 18.11):

1. Build the same minimal scene twice: MindAR, and the 8th Wall open-source engine + SLAM binary with an image target.
2. Same printed ticket, same phones (iPhone + Android), same lighting.
3. Measure: maximum tilt angle before tracking drops, behaviour when the card is half out of view, jitter at rest, time to first detection, download size.
4. Record the results here (§1.7) with photos or screen recordings.
5. **Decision rule:** switch to 8th Wall only if it is clearly better on tilt/stability **and** the integration fits into the remaining schedule. Our tracking code is isolated (`src/scene/build-scene.js`, `destroyScene`), so a switch would stay contained.

Also to check before any switch: the **exact terms of the SLAM binary licence** (the README does not state them [3]). → Checked on 04.11, see §1.6.1.

#### 1.6.1 Licence of the 8th Wall engine binary (checked 04.11.2026)

The engine binary (`@8thwall/engine-binary`, contains SLAM and image targets) is under the **XR Engine License Agreement** by Niantic Spatial [8]:
- **Allowed:** "install, execute, and distribute the Software (solely in the original form distributed by Niantic Spatial)" with your own applications. The FAQ confirms self-hosting and deploying to end users [9].
- **Not allowed:** reverse engineering, modifying, derivative works, selling a product "whose value derives, entirely or substantially, from the functionality of the Software".
- **Required:** keep Niantic Spatial's copyright notices, name Niantic Spatial as the creator, refer to the licence and its disclaimer of warranties.
- **Risk:** the licence is "revocable"; either party may terminate it "with or without cause" on five days' written notice, after which all copies must be deleted.

**Result:** a free, non-commercial student project may use it, with attribution. The licence is less open than MindAR's MIT licence (closed source, revocable), which supports the lock-in argument in §1.5, but it does not block the test or a switch.

#### 1.6.2 How the spike is built

Folder [`spikes/`](../spikes/README.md), dev server only, not in the production build. During the test it held:
- `/spikes/mindar/` – MindAR 1.2.5 (as in the app) – **kept** for tuning MindAR's filters
- `/spikes/8thwall/` – 8th Wall, image tracking only – *removed after the decision*
- `/spikes/8thwall/?mode=slam` – 8th Wall, image tracking + SLAM; the train stays in place when the card is lost – *removed after the decision*

Same card, same ∞ track and steam train, same measurement overlay (viewing angle, steepest tracked angle, angle at loss, time to first detection, losses). 8th Wall used the official A-Frame setup from its example repository (8frame 1.5.0, `xrweb`, image target made with the official CLI) [10].

### 1.7 Spike results

#### 1.7.1 Synthetic test (desktop, 04.11.2026)

Same input for both: a rendered video of the card on a grey table, held still for 4 s, then tilting away from the camera at 2.5°/s up to 80°, fed into Chrome as a fake camera. Once around the horizontal axis (X), once around the vertical axis (Y). Image tracking only (SLAM does not run on desktop).

| Measure | MindAR 1.2.5 | 8th Wall (image only) |
|---|---|---|
| First detection | 0.1 s | 0.1 s |
| Tilt X: tracked up to | ≥ 80° (never lost) | 77° (first loss), flickers above |
| Tilt Y: tracked up to | ≥ 80° (never lost) | 75° (first loss), flickers above |
| Pose accuracy (estimated vs real angle) | within ≈ 3° (estimate leads by 2–4° on Y) | within ≈ 2° |

**Reading:** on a clean, sharp image, **both libraries track to very steep angles (75–80°), MindAR slightly further.** So pure image tracking is not where 8th Wall is better. If 8th Wall has an advantage in the professor's scenario, it comes from **SLAM**: keeping the train in place when the card leaves the view or the image breaks down (blur, glare, steep angle). That can only be tested on a phone (§1.7.2).

Limits of this test: a rendered video has no motion blur, noise, autofocus or glare, so real angles will be lower for both. It shows that the two libraries are equal on identical input; it is not a real-world number.

#### 1.7.2 Phone test

*To be filled in: printed card, same phone, same light. Procedure as in [`spikes/README.md`](../spikes/README.md).*

| Measure | MindAR | 8th Wall (image) | 8th Wall + SLAM | Notes |
|---|---|---|---|---|
| Angle at loss (3 runs) | | | | |
| Card half out of view | | | | |
| Card fully out of view | | | | |
| Jitter at rest (~40°) | | | | |
| Time to first detection | | | | |
| Phone(s) | | | | |

#### 1.7.3 Download size (measured 04.11.2026, gzip transfer)

| | MindAR | 8th Wall |
|---|---|---|
| A-Frame | 0.38 MB (A-Frame 1.6.0) | 0.37 MB (8frame 1.5.0) |
| Tracking | 0.30 MB (mindar-image-aframe) | 0.29 MB (xr.js) + 1.65 MB (xr-slam.js) + 0.03 MB (xrextras) |
| **Total** | **0.68 MB** | **2.34 MB** |

8th Wall's docs say image targets need the SLAM chunk loaded [5], so the 1.65 MB applies even without world tracking. Our total budget is 8 MB, so both fit, but 8th Wall adds ≈ 1.7 MB to the first load.

### Sources (topic 1)

1. Niantic Spatial – "Goodbye 8thwall.com. Hello 8thwall.org." https://info.nianticspatial.com/blog/8th-wall-open-source
2. Niantic Spatial – "Thank You For Building With Us: The Next Chapter for 8th Wall." https://info.nianticspatial.com/blog/next-chapter
3. 8th Wall GitHub repository, README. https://github.com/8thwall/8thwall
4. Road to VR – "Niantic's WebAR Creation Platform '8th Wall' Goes Open Source as Hosted Services Go Offline" (press). https://roadtovr.com/niantic-webar-platform-8th-wall-open-source/
5. 8th Wall docs – Migration: self-hosted. https://www.8thwall.com/docs/migration/self-hosted/
6. WebXR on iOS (secondary sources): https://vr.org/articles/webxr-interop-2026-cross-browser-standard · https://www.testmuai.com/learning-hub/webxr-compatible-browsers/
7. GitHub API data, read on 04.11.2026: `hiukim/mind-ar-js` (MIT, last release v1.2.5 on 16.01.2024, last push 11.06.2024, 112 open issues); `8thwall/8thwall` (created 24.02.2026, last push 01.11.2026). https://github.com/hiukim/mind-ar-js
8. XR Engine License Agreement (Niantic Spatial), `LICENSE` in the engine binary repository. https://github.com/8thwall/engine/blob/main/LICENSE
9. 8th Wall docs – FAQ, "Distributed Engine Binary License and Permitted Use". https://8thwall.org/docs/migration/faq
10. 8th Wall – official A-Frame image-target example (setup used for the spike). https://github.com/8thwall/aframe-image-targets-example


# First feedback with the professor
- We want something to show so the idea of having one train instead of a row of 5 different trains is better
- For next time we print out the target with the trackers and test it 
- Having a cta button which shows the card info for each train and some learning information 
- Add interactions to it. Example you can click on the train and the train will spawn in a new layer you can zoom in, rotate the train and kind of check each train seperately what is made of how it looks and kind of experince it.
- The infinit road is questionable so we need to make the illusion that the train is moving maybe 


# Second feedback with the professor 
- We want to change a bit the environment like for example when the train changes also the trees, houses, etc are changed added new mountains and so on like thing of changing something when the train changes. Something also like in black and white.
- Need to be careful with shiny image targets, its still the issue of size. The professor doesnt like the infinite rails cause it looks unnatural when the train goes to the curves area. Maybe increasing the size will help i dont know

# Third feedback with the professor
- The size scale is still a problem, we need to think of a tilting for no reason solution. 
- We need to think of a solution how to scale the object in a reasonable way like for example "The camera is going nearer the object the object gets bigger" by default the haptics of how the user wants to zoom-in would be the index finger and the thumb moving or so called the standard zoom-in u do in images. 
- The image target might be a problem as there are a lot of similar areas and the object sometimes glitches around or appears in a weird way. 
- Also we need to animate the rails so it looks as the trains is moving. We need to remove the vr option shown in the bottom right area. 
- We need some type of guideliness how everything works. Maybe we can add some weather conditions to the scene. And also we need to start working on the sound system.
 