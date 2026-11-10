# Spikes: MindAR tracking test

Throw-away test page for the tracking evaluation in [`Documentation/discussion.md`](../Documentation/discussion.md) §1.6–1.7.
It is **not part of the app**: the production build (`npm run build`) does not include it. It only runs on the dev server.

| Folder | Page | What it tests |
|---|---|---|
| `mindar/` | `/spikes/mindar/` | MindAR 1.2.5, the library the app uses. Optional filter tuning: `?minCF=0.0001&beta=0.001&miss=5&warmup=5` |
| `shared/` | – | The measurement overlay (`hud.js`) |
| `print-card.png` | – | The placeholder card to print (MindAR's example card, upright) |

The 8th Wall comparison pages were removed after the test; the results are kept in `discussion.md` §1.7.

## How to test on the phone

1. Print `spikes/print-card.png` at about A6 height (≈ 15 cm tall), matt paper if possible. A screen works too, but glare makes tracking worse.
2. Run `npm run dev` and open `https://<laptop-IP>:5173/spikes/mindar/` on the phone (accept the certificate warning once).
3. Put the card flat on a table, do these moves and read the numbers in the overlay:
   - **Max tilt:** start straight above the card, slowly lower the phone until the train disappears. Read "Angle at last loss" (0° = straight down, 90° = flat along the table). Do it 3× and press **Reset** between runs.
   - **Half out of view:** move the phone so half the card leaves the screen. Does the train stay?
   - **Jitter:** hold the phone still at ~40° for 5 s. Does the train shake?
   - **First detection:** reload, point at the card, read "First detection".
4. Write the results into `Documentation/discussion.md` §1.7.

## What the overlay measures

- **Viewing angle**: angle between the line of sight and the card's surface normal, from the pose MindAR reports.
- **Steepest tracked**: largest viewing angle while the card was tracked.
- **Angle at last loss**: viewing angle in the frame before tracking was lost.
- **First detection**: from "camera ready" to the first detection.
- **Losses**: how often tracking dropped.
