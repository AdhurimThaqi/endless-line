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

## F4 · Timeline

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Slider usable with one thumb, snaps to 5 eras | | | | |
| Train swap ≤ 600 ms, train keeps moving | | | | |
| Fast dragging never shows two trains or none | | | | |
| Year label counts to the new year | | | | |
| Colour mood changes per era | | | | |
| Play button runs through all eras | | | | |

## F5 · Sound

| Check | iPhone (Safari) | Android (Chrome) | Date | Notes |
|---|---|---|---|---|
| Sound plays after "Start AR" (iOS unlock works) | | | | |
| Crossfade + whistle on era change | | | | |
| Mute button works and is kept for the session | | | | |
| Sound pauses on ticket lost / tab hidden | | | | |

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
