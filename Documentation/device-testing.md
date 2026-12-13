# Device testing

Manual checks on real phones, run weekly. Mark each cell with ✅ / ❌ and add a note for every ❌.

Devices:
- iPhone: _model, iOS version_ – Safari
- Android: _model, Android version_ – Chrome

## F1 · First impression & loading screen

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Logo + title visible ≤ 1 s, no blank screen | | | | |
| "Loading trains… %" bar shows progress | | | | |
| No flash of unstyled text / fonts | | | | |
| Shared link shows preview image + title (WhatsApp / Teams) | | | | |

## F2 · Start, permissions, errors & fallback

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Camera and sound start only after "Start AR" | | | | |
| Camera denied → message + how to re-enable | | | | |
| Airplane mode → message + Reload | | | | |
| "No ticket? View in 3D" opens the 3D view | | | | |
| Touch drag orbits the track | | | | |
| No path ends on a black or blank screen | | | | |

## F3 · Ticket tracking & endless loop

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Ticket recognised within 2 s | | | | |
| Tracking works at 30–60 cm | | | | |
| Scene stays centred on the ticket when moved | | | | |
| Train runs at constant speed, faces along the track | | | | |
| No jump or stutter at the crossing / loop start | | | | |
| "Ticket lost" hint after 1 s | | | | |
| ≥ 30 FPS (`?debug`) | | | | |

**Illustrated ticket (13.12.2026, the only target now; print `exports/Endless Line - A4.pdf` at 100 %, matte).** The guard share can be compared with `?keepShare=0.2` (default 0.14), one change at a time, same spot and light.

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Recognised within 2 s (30–40 cm) | | | | |
| Stays when leaning in to ~15 cm (each corner) | | | | |
| Stays when tilted ~45° | | | | |
| Under a desk lamp (glare) | | | | |
| Dim room | | | | |
| Old printed ticket is **not** recognised | | | | |
| Island disappears within ~1 s when moved off the ticket | | | | |

## F4 · Timeline

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Slider usable with one thumb, snaps to 5 eras | | | | |
| Train swap ≤ 600 ms, train keeps moving | | | | |
| Fast dragging never shows two trains or none | | | | |
| Year label counts to the new year | | | | |
| Colour mood changes per era | | | | |
| Play button runs through all eras | | | | |

## Pinch zoom & camera (replaces F5 sound, dropped 08.12.2026)

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| "Pinch to zoom in" hint after the ticket is first found | | | | |
| Pinch zooms the camera (Android) / scales the island (iPhone) | | | | |
| Island stays on the ticket while zoomed in (2–3×) | | | | |
| Picture sharp at 2–3× from ~30 cm | | | | |
| "2.0×" badge resets to 1× when tapped | | | | |
| Pinching never opens inspect mode | | | | |
| Switch to another app and back: camera runs again | | | | |
| Tap (not on the train) focuses there, yellow ring | | | | |
| Scan guide shows the right target picture until found | | | | |
| Move away from the target: island disappears within ~1 s (`?debug`: points fall below "needed") | | | | |
| Scan guide comes back with "lost" text | | | | |
| No timeline while scanning; it slides up when found | | | | |
| "Drag to travel in time" + pulsing handle until first use | | | | |
| Timeline slides away when lost > 1 s, back when found | | | | |
| Zoomed in 2–3×: island steady when holding still | | | | |

## F6 · Train info & polish

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Tapping the moving train opens the info card | | | | |
| Card text readable (≥ 16 px), ✕ / backdrop close it | | | | |
| "Ride again" + source link after the last era | | | | |
| Screen stays on during AR | | | | |
| No page scroll or pinch-zoom during AR | | | | |
| Opens via the QR code on the printed ticket card | | | | |

## MindAR filter values

| Date | filterMinCF | filterBeta | Result |
|---|---|---|---|
| | | | |
