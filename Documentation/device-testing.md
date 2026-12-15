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

## Camera & scanning

Pinch zoom was removed on 13.12.2026; leaning in works since the illustrated ticket.

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Two fingers do not zoom or scale anything | | | | |
| Switch to another app and back: camera runs again | | | | |
| Turn the phone: camera and tracking come back within ~1 s | | | | |
| Tap (not on the train) focuses there, yellow ring | | | | |
| Scan guide shows the right target picture until found | | | | |
| Move away from the target: island disappears within ~1 s (`?debug`: points fall below "needed") | | | | |
| Scan guide comes back with "lost" text | | | | |
| No timeline and no top-right buttons while scanning; they come in when found | | | | |
| "Drag to travel in time" + pulsing handle until first use | | | | |
| Timeline slides away when lost > 1 s, back when found | | | | |
| Build-up: the island rises out of the ticket on first sight | | | | |

## F5 · Sound (back 14.12.2026; station voices 15.12.2026)

Phone volume at about half, silent switch off (iPhone: Web Audio is muted by the switch).

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| No sound before the first tap; ambience fades in after it | | | | |
| Mute button (top right) silences everything; remembered after reload | | | | |
| Train passing: louder when near, moves left/right with it | | | | |
| 1902: steam chuffs slow down as the train brakes; hiss and bell at the stop | | | | |
| 1902 and 1964: conductor's “Einsteigen!” when the train stands, caption shows | | | | |
| 1964–2019: gong, then the arrival announcement while the train pulls in, caption shows | | | | |
| 1992–2019: “please board” once it stands, then the door chime | | | | |
| Voices never overlap or cut each other off; trains duck under them | | | | |
| Cars from 1964: one at a time, quieter than the train | | | | |
| Era change mid-announcement: the voice and its caption stop at once | | | | |
| Ticket lost / info card / inspect mode: no voice starts afterwards | | | | |
| App in the background or phone locked: silence; sound back on return | | | | |
| No clicks at loop points (ambience, crowd, rain) | | | | |

## Station stop & people (15.12.2026)

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| The train stops at the raised platform every lap (not in 1919) | | | | |
| It brakes smoothly, stands ~8.5 s, pulls away smoothly | | | | |
| Passengers walk to the doors and board; others get off to the stairs | | | | |
| People walk on the gravel paths, never half in the grass | | | | |
| From 1992: supermarket with shoppers, bus stop; 2019: cyclists on the road | | | | |
| Frame rate stays smooth with people (`?debug`, ≥ 30 FPS) | | | | |

## Weather (15.12.2026)

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| “Weather” button top right, ring and dot until first opened | | | | |
| Tip “Change the weather” appears once, fully on screen, points at the button | | | | |
| Menu drops down below the button, fully on screen; tap outside closes it | | | | |
| Clear → rain → snow → fog fade smoothly (~1.5 s) | | | | |
| Rain: streaks, darker light, lightning with thunder, umbrellas | | | | |
| Snow: roofs and fields turn white, flakes a sensible size in AR | | | | |
| Fog: mist stays over the island, does not hide the train | | | | |
| Weather sound changes with it (rain, wind); birds quiet in rain | | | | |
| Small phone (iPhone SE): nothing overlaps the era label or each other | | | | |
| Landscape: buttons, menu and timeline all usable | | | | |
| Frame rate with rain or snow in 2019 (`?debug`, ≥ 30 FPS) | | | | |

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

## Demo day (16.12.2026)

| Check | Done | Notes |
|---|---|---|
| Public site opens from the QR code on the printed ticket | | |
| Printed ticket at 100 %, matte, flat on the table, good light | | |
| Phones charged, volume at half, silent switch off, screen lock off | | |
| Backup video of the full AR run (scan, eras, stop with voices, weather, inspect) on the laptop | | |
| 3D view ready on the laptop as a fallback (`/?intro=0`) | | |
| Rehearsal: whole demo once within the time limit | | |

