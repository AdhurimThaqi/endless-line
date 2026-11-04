# Endless Line

A handheld Web AR experience about the history of Swiss rail. Scan the ticket card and a looping figure-8 track appears on it. A train runs on it endlessly and changes era as you drag through time, from 1902 to today. It runs in the phone's browser; no app download is needed.

Unofficial student project for I.BA_WEBXR (HSLU), not affiliated with SBB.

Built with A-Frame 1.6.0, MindAR 1.2.5 (image tracking) and Vite.

- Project proposal: [`Documentation/WebXR_Project-Proposal_Endless-Line_Adhurim-Thaqi.pdf`](Documentation/WebXR_Project-Proposal_Endless-Line_Adhurim-Thaqi.pdf)
- Technical design: [`Documentation/design-spec.md`](Documentation/design-spec.md)
- Device test log: [`Documentation/device-testing.md`](Documentation/device-testing.md)
- Technology decisions and evidence: [`Documentation/discussion.md`](Documentation/discussion.md)

## Getting started

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

### Testing on a phone

The camera only works over HTTPS, so the dev server uses a self-signed certificate.

1. Connect the phone to the same Wi-Fi as the laptop.
2. Run `npm run dev` and open the `Network: https://<laptop-IP>:5173/` URL on the phone.
3. Accept the certificate warning once (iPhone: "Show Details" → "visit this website").

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | HTTPS dev server, reachable on the local network |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build over HTTPS |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests in Chromium, Firefox and WebKit (Playwright) |
| `npm run check:size` | Check the build against the size budgets (trains ≤ 3 MB, each sound ≤ 300 KB, total ≤ 8 MB) |

Author: Adhurim Thaqi
