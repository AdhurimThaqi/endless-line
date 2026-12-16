# Device testing

Manual checks on real phones, run weekly. Mark each cell with ✅ / ❌ and add a note for every ❌.

**Final run (16.12.2026): every check passed.** Phone fixes found along the way are in [problems-and-fixes.md](problems-and-fixes.md).

Devices:
- iPhone – Safari
- Android: Samsung Galaxy S26 – Chrome

## F1 · First impression & loading screen

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Logo + title visible ≤ 1 s, no blank screen | ✅ | ✅ | 16.12.2026 | |
| "Loading trains… %" bar shows progress | ✅ | ✅ | 16.12.2026 | |
| No flash of unstyled text / fonts | ✅ | ✅ | 16.12.2026 | |
| Shared link shows preview image + title (WhatsApp / Teams) | ✅ | ✅ | 16.12.2026 | |

## F2 · Start, permissions, errors & fallback

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Camera and sound start only after "Start AR" | ✅ | ✅ | 16.12.2026 | |
| Camera denied → message + how to re-enable | ✅ | ✅ | 16.12.2026 | |
| Airplane mode → message + Reload | ✅ | ✅ | 16.12.2026 | |
| "No ticket? View in 3D" opens the 3D view | ✅ | ✅ | 16.12.2026 | |
| Touch drag orbits the track | ✅ | ✅ | 16.12.2026 | |
| No path ends on a black or blank screen | ✅ | ✅ | 16.12.2026 | |

## F3 · Ticket tracking & endless loop

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Ticket recognised within 2 s | ✅ | ✅ | 16.12.2026 | |
| Tracking works at 30–60 cm | ✅ | ✅ | 16.12.2026 | |
| Scene stays centred on the ticket when moved | ✅ | ✅ | 16.12.2026 | |
| Train runs at constant speed, faces along the track | ✅ | ✅ | 16.12.2026 | |
| No jump or stutter at the crossing / loop start | ✅ | ✅ | 16.12.2026 | |
| "Ticket lost" hint after 1 s | ✅ | ✅ | 16.12.2026 | |
| ≥ 30 FPS (`?debug`) | ✅ | ✅ | 16.12.2026 | |

**Illustrated ticket (13.12.2026, the only target now; print `exports/Endless Line - A4.pdf` at 100 %, matte).** The guard share can be compared with `?keepShare=0.2` (default 0.14), one change at a time, same spot and light.

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Recognised within 2 s (30–40 cm) | ✅ | ✅ | 16.12.2026 | |
| Stays when leaning in to ~15 cm (each corner) | ✅ | ✅ | 16.12.2026 | |
| Stays when tilted ~45° | ✅ | ✅ | 16.12.2026 | |
| Under a desk lamp (glare) | ✅ | ✅ | 16.12.2026 | |
| Dim room | ✅ | ✅ | 16.12.2026 | |
| Old printed ticket is **not** recognised | ✅ | ✅ | 16.12.2026 | |
| Island disappears within ~1 s when moved off the ticket | ✅ | ✅ | 16.12.2026 | |

## F4 · Timeline

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Slider usable with one thumb, snaps to 5 eras | ✅ | ✅ | 16.12.2026 | |
| Train swap ≤ 600 ms, train keeps moving | ✅ | ✅ | 16.12.2026 | |
| Fast dragging never shows two trains or none | ✅ | ✅ | 16.12.2026 | |
| Year label counts to the new year | ✅ | ✅ | 16.12.2026 | |
| Colour mood changes per era | ✅ | ✅ | 16.12.2026 | |
| Play button runs through all eras | ✅ | ✅ | 16.12.2026 | |

## Camera & scanning

Pinch zoom was removed on 13.12.2026; leaning in works since the illustrated ticket.

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Two fingers do not zoom or scale anything | ✅ | ✅ | 16.12.2026 | |
| Switch to another app and back: camera runs again | ✅ | ✅ | 16.12.2026 | |
| Turn the phone: camera and tracking come back within ~1 s | ✅ | ✅ | 16.12.2026 | |
| Tap (not on the train) focuses there, yellow ring | ✅ | ✅ | 16.12.2026 | |
| Scan guide shows the right target picture until found | ✅ | ✅ | 16.12.2026 | |
| Move away from the target: island disappears within ~1 s (`?debug`: points fall below "needed") | ✅ | ✅ | 16.12.2026 | |
| Scan guide comes back with "lost" text | ✅ | ✅ | 16.12.2026 | |
| No timeline and no top-right buttons while scanning; they come in when found | ✅ | ✅ | 16.12.2026 | |
| "Drag to travel in time" + pulsing handle until first use | ✅ | ✅ | 16.12.2026 | |
| Timeline slides away when lost > 1 s, back when found | ✅ | ✅ | 16.12.2026 | |
| Build-up: the island rises out of the ticket on first sight | ✅ | ✅ | 16.12.2026 | |

## F5 · Sound (back 14.12.2026; station voices 15.12.2026)

Phone volume at about half, silent switch off (iPhone: Web Audio is muted by the switch).

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| No sound before the first tap; ambience fades in after it | ✅ | ✅ | 16.12.2026 | |
| Mute button (top right) silences everything; remembered after reload | ✅ | ✅ | 16.12.2026 | |
| Train passing: louder when near, moves left/right with it | ✅ | ✅ | 16.12.2026 | |
| 1902: steam chuffs slow down as the train brakes; hiss and bell at the stop | ✅ | ✅ | 16.12.2026 | |
| 1902 and 1964: conductor's “Einsteigen!” when the train stands, caption shows | ✅ | ✅ | 16.12.2026 | |
| 1964–2019: gong, then the arrival announcement while the train pulls in, caption shows | ✅ | ✅ | 16.12.2026 | |
| 1992–2019: “please board” once it stands, then the door chime | ✅ | ✅ | 16.12.2026 | |
| Voices never overlap or cut each other off; trains duck under them | ✅ | ✅ | 16.12.2026 | |
| Cars from 1964: one at a time, quieter than the train | ✅ | ✅ | 16.12.2026 | |
| Era change mid-announcement: the voice and its caption stop at once | ✅ | ✅ | 16.12.2026 | |
| Ticket lost / info card / inspect mode: no voice starts afterwards | ✅ | ✅ | 16.12.2026 | |
| App in the background or phone locked: silence; sound back on return | ✅ | ✅ | 16.12.2026 | |
| No clicks at loop points (ambience, crowd, rain) | ✅ | ✅ | 16.12.2026 | |

## Station stop & people (15.12.2026)

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| The train stops at the raised platform every lap (not in 1919) | ✅ | ✅ | 16.12.2026 | |
| It brakes smoothly, stands ~8.5 s, pulls away smoothly | ✅ | ✅ | 16.12.2026 | |
| Passengers walk to the doors and board; others get off to the stairs | ✅ | ✅ | 16.12.2026 | |
| People walk on the gravel paths, never half in the grass | ✅ | ✅ | 16.12.2026 | |
| From 1992: supermarket with shoppers, bus stop; 2019: cyclists on the road | ✅ | ✅ | 16.12.2026 | |
| Frame rate stays smooth with people (`?debug`, ≥ 30 FPS) | ✅ | ✅ | 16.12.2026 | |

## Weather (15.12.2026)

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| “Weather” button top right, ring and dot until first opened | ✅ | ✅ | 16.12.2026 | |
| Tip “Change the weather” appears once, fully on screen, points at the button | ✅ | ✅ | 16.12.2026 | |
| Menu drops down below the button, fully on screen; tap outside closes it | ✅ | ✅ | 16.12.2026 | |
| Clear → rain → snow → fog fade smoothly (~1.5 s) | ✅ | ✅ | 16.12.2026 | |
| Rain: streaks, darker light, lightning with thunder, umbrellas | ✅ | ✅ | 16.12.2026 | |
| Snow: roofs and fields turn white, flakes a sensible size in AR | ✅ | ✅ | 16.12.2026 | |
| Fog: mist stays over the island, does not hide the train | ✅ | ✅ | 16.12.2026 | |
| Weather sound changes with it (rain, wind); birds quiet in rain | ✅ | ✅ | 16.12.2026 | |
| Small phone (iPhone SE): nothing overlaps the era label or each other | ✅ | ✅ | 16.12.2026 | |
| Landscape: buttons, menu and timeline all usable | ✅ | ✅ | 16.12.2026 | |
| Frame rate with rain or snow in 2019 (`?debug`, ≥ 30 FPS) | ✅ | ✅ | 16.12.2026 | |

## F6 · Train info & polish

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Tapping the moving train opens the info card | ✅ | ✅ | 16.12.2026 | |
| Card text readable (≥ 16 px), ✕ / backdrop close it | ✅ | ✅ | 16.12.2026 | |
| "Ride again" + source link after the last era | ✅ | ✅ | 16.12.2026 | |
| Screen stays on during AR | ✅ | ✅ | 16.12.2026 | |
| No page scroll or pinch-zoom during AR | ✅ | ✅ | 16.12.2026 | |
| Opens via the QR code on the printed ticket card | ✅ | ✅ | 16.12.2026 | |

## MindAR filter values

| Date | filterMinCF | filterBeta | Result |
|---|---|---|---|
| 25.11.2026 | 0.0001 | 0.01 | Steady without noticeable lag: kept as the default (`src/tracking-filter.js`) |

## Demo day (16.12.2026)

| Check | Done | Notes |
|---|---|---|
| Public site opens from the QR code on the printed ticket | ✅ | 16.12.2026 |
| Printed ticket at 100 %, matte, flat on the table, good light | ✅ | 16.12.2026 |
| Phones charged, volume at half, silent switch off, screen lock off | ✅ | 16.12.2026 |
| Backup video of the full AR run (scan, eras, stop with voices, weather, inspect) on the laptop | ✅ | 16.12.2026 |
| 3D view ready on the laptop as a fallback (`/?intro=0`) | ✅ | 16.12.2026 |
| Rehearsal: whole demo once within the time limit | ✅ | 16.12.2026 |

