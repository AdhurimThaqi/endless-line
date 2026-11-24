# Design: the coupled train (F4 extension)

> **Replaced on 24.11.2026** by one train per era after the first feedback round, see [design-feedback-rework.md](design-feedback-rework.md). Kept as a record of the earlier iteration.

**Status:** approved and built 17.11.2026 · **Extends:** design-spec.md §F4

> Built as described, with one tuning change: the smoke puffs are larger (0.018 → 0.075 wide, rising 0.09) and twice as frequent as first estimated, because at the original size they were barely visible.

## 1. Why

Watching the timeline should make people *feel* 124 years of Swiss rail: nostalgia for the old engines, a sense of time moving on, a bit of joy, and motion that is smooth enough to feel crafted. Today the timeline swaps one train for the next; history replaces itself. With the coupled train, history **adds up**: every era stays on the track and the next one couples in front.

## 2. What the visitor sees

```
 1902 alone            slider → 1964                       slider → 2019
                                                      2019   1992   1964   1919   1902
  1902               1964   1919   1902               [Giruno][Re460][Re4/4][Kroko][A3/5]~~ smoke
  [A3/5]~~           [Re4/4][Kroko][A3/5]~~             full colour  ───────────→  sepia
```

- **The slider is the length of the train.** Era *n* = the first *n* locomotives coupled together. 1902 is the steam engine alone; 2019 is all five.
- **Newest in front.** The present pulls the past along; the 1902 steam engine is always the last vehicle.
- **Each locomotive keeps its own era's colour.** The steam engine stays sepia, the Giruno is in full colour: the train itself is a gradient through time. Track, ticket and light follow the current (front) era, as now.
- **Coupling (slider forward):** the new locomotive appears on the track a short way ahead of the train, growing in. It runs a little slower than the train, so the train catches up and the gap closes smoothly. On contact, a small buffer "bump" ripples back through the train. Its year label rises in above it.
- **Uncoupling (slider back):** the front locomotive detaches, pulls away ahead and shrinks out while its label fades.
- **Year labels** float above every locomotive, in the timeline's serif font, always facing the viewer. The front one is highlighted.
- **Steam smoke** puffs from the black chimney of the 1902 engine: soft grey puffs, in rhythm with the wheels, rising, growing and drifting back before fading (≈ 1.5 s). Only the steam engine smokes.
- **Play** works as now (next era every 5 s), so Play builds the full train step by step.

## 3. Goals, non-goals, anti-goals

**Goals**
- Coupling and uncoupling look smooth at 60 fps on a mid-range phone, in AR and 3D.
- Fast dragging back and forth never produces popping, overlapping, missing or doubled trains; every animation can be reversed mid-way from where it is.
- The train never visibly intersects itself; cars follow the curve correctly (also on the viaduct).

**Non-goals (separate work)**
- Decorations around the viaduct (next design).
- Sound (F5) — but coupling is a natural moment for a "clunk" later.
- Tapping a locomotive for its info card (F6) — each locomotive will be its own tap target then.

**Anti-goals (a failure even if it "works")**
- Jerky, linear or snapping motion; anything that looks like a model just being swapped.
- Labels that jitter, overlap into an unreadable pile, or cover the train.
- Smoke that looks like flat grey squares or tanks the frame rate.

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Coupling only during Play; slider keeps the single-train swap | Show stays special and the slider simple, but two behaviours, and people who only drag never see it |
| **B** | **Coupling everywhere: the slider sets how many locomotives are coupled, each in its own era colour** | One consistent idea that every interaction shows; fast dragging needs careful animation (handled by springs, §5.3) |
| C | B, but all cars share the current era's colour | Simpler, but loses the visible "gradient through time" |

**Chosen: B** (Adhurim, 17.11.2026: "go your pick, I want something high quality").

## 5. How it is built (builder's calls, stated)

### 5.1 Structure
- `#train` becomes a **consist**: one A-Frame entity with a new `train-consist` component, which replaces `era-train`. It owns one three.js group per locomotive (not one entity each), so a whole train is placed in one tick with no event overhead.
- `follow-track`'s placement maths (bogie chord → position + orientation) moves into a pure function in `src/track/` so every car uses it and it can be unit-tested. `follow-track` itself is retired; `train-consist` advances the track position.
- The rear vehicle (1902) is the **anchor**: it moves at the constant track speed, as the single train does now. Every car ahead is placed at a fixed arc-length offset in front of it. Adding or removing cars at the front therefore never moves the cars behind.
- Car spacing = model length (all models are 1.0 long → 0.2 ticket units at scale 0.2) + a coupling gap of 0.008. Five cars ≈ 1.03 units of a 2.29-unit loop (45 %): the front and rear are always far enough apart, and the viaduct keeps the two branches of the ∞ apart.

### 5.2 Per-locomotive colour
- Each car's materials are patched with **its own** saturation uniform (its era's `mood.saturation`), before the car is added to the scene. `era-mood` already skips materials that are patched, so the track, ticket and light keep following the current era.

### 5.3 Animation: springs, not fixed tweens
- Every car has two animated values: `lead` (extra distance ahead of its coupled slot; 0 = coupled) and `size` (0…1).
- Each value follows a **critically damped spring** towards a target. A spring always continues from where it is, so reversing a half-finished coupling is smooth by construction. This is what makes fast dragging safe; no token or "finish now" logic is needed.
- Targets: coupled → `lead 0, size 1`. Joining starts at `lead 0.3, size 0`. Leaving → `lead 0.35, size 0`, then the car is hidden once `size < 0.01`.
- When several cars join at once (fast drag forward), they start staggered by ≈ 120 ms, so they arrive as a little convoy rather than all at once.
- **Bump:** when a joining car reaches `lead < 0.002`, a short damped oscillation (amplitude 0.003, ≈ 350 ms) is added to the gaps behind it, front to back, delayed 40 ms per car.
- Wheels turn by each car's actual distance travelled per frame (joining cars roll slower, leaving cars faster).
- Reduced motion (`prefers-reduced-motion`): no bump, stiffer springs (≈ 250 ms), labels and smoke still shown.
- Tuning targets: a coupling takes ≈ 1.1 s from appearance to contact; an uncoupling ≈ 0.8 s until gone. Both well under the 5 s Play interval.

### 5.4 Loading
- Unchanged in spirit: the first era loads before Start, the rest preload in the background (AR: after the first `targetFound`; 3D: when the view opens).
- A car that should join but isn't loaded yet joins when its model arrives, if it is still wanted. The timeline shows "Loading train…" meanwhile, as now.

### 5.5 Year labels
- **HTML labels over the canvas**, not 3D text: crisp at any size, same serif font as the timeline, styled with CSS.
- Each frame, the point 0.025 units above each car's roof is projected to the screen and the label is moved with `transform` (no layout work). Hidden when the point is behind the camera, the car's `size` < 0.5, or tracking is lost (AR `targetLost`).
- Labels fade with the car's `size`. The front label is highlighted (white, slightly larger); the others are muted.
- In AR, labels move with the (smoothed) tracking; if they visibly jitter more than the train, they get their own light smoothing.
- Text is the year only (as Adhurim described it); the train's name stays in the timeline panel.
- `aria-hidden="true"`: the slider's `aria-valuetext` already announces the era.

### 5.6 Smoke
- Emission point = the top of the 1902 engine's chimney, read from the model at load time: the highest vertices of the `smoke_box` material (currently at model x 0, y 0.335, z 0.393, radius 0.029). Fallback to those numbers if the model changes and nothing is found. No Blender change needed.
- A pool of ~24 billboard sprites sharing one soft round texture (drawn on a canvas at start-up; no image file). Puffs live in the track's space, not the engine's, so they trail behind as the train moves on.
- Puff life ≈ 1.5 s: starts 0.012 wide at the chimney, rises ≈ 0.06, grows to ≈ 0.05, drifts slightly back, fades out with an ease-out curve. One puff per ~quarter wheel turn, with small random size and timing variation so it doesn't look mechanical.
- Smoke colour is warm light grey, desaturated with the steam engine's own sepia uniform so it matches it.
- Transparent, no depth writes, rendered after the train.

### 5.7 What else changes
- `main.js`: the era state drives `train-consist.setLength(index + 1)` instead of `era-train.show(index)`.
- Timeline, year counter, Play, colour mood of the scene: unchanged.
- `era-train.js` and its swap transition are removed (superseded). Tests are updated to match.
- design-spec.md §F4 and the README get a short update. The proposal said the train *changes* between eras; this design keeps every era on the track instead. Worth one sentence in the oral report.

## 6. Testing
- **Unit:** car slot offsets and order; spring step (converges, no overshoot when critically damped, reversible mid-way); which cars join/leave for a given target length; chimney point extraction from vertex data; smoke puff life curve.
- **Browser (Playwright):** slider to 1964 → 3 cars in order 1964/1919/1902, labels "1964 1919 1902"; back to 1919 → 2 cars once the leaving car has gone; fast drag sequence → final count matches, no car at partial size after settling; steam smoke sprites exist and move; cars never overlap (distance between neighbours ≥ car length).
- **Phone:** AR with the printed card on iPhone and Android; frame rate with all five cars + smoke; label legibility.

## 7. Left to the builder
- Exact spring stiffness and timings, within the targets in §5.3.
- Label styling details within the timeline's design system.
- Smoke texture softness and puff count, within the frame-rate goal.
