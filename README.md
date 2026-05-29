# Micro Mood

> 30 seconds a day. Discover your personal mood code.

A beautiful, calming, fully private mood tracking web app.  
Everything lives in your browser — no accounts, no cloud, no tracking.

## Features

- **Quick daily check-ins** with 7 universal calming emojis
- **Voice notes** (10–20 seconds) with automatic transcription + basic tone analysis (Web Speech + Web Audio API)
- **Context tags** (Sleep, Exercise, Work, Social, etc.)
- **Mood Blueprint** — After 10+ entries, automatically reveals your personal patterns with percentage impact (e.g. “Exercise +27%”, “Mondays -18%”)
- **Beautiful calendar + 12-week mood heatmap**
- **Streak tracking** with gentle encouragement
- **Monthly insights** + trend charts
- **Full data export** (JSON + CSV) + import
- **Dark + Light mode** with a soft, calming color palette
- **Works completely offline** after first load
- **Installable as a PWA** on iPhone and Android (feels like a native app)

## Privacy

Your data never leaves your device.  
All entries are stored in localStorage.  
Voice recordings (if used) are also kept locally.

## Getting Started (Development)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Install on Your Phone (Recommended)

Micro Mood is a Progressive Web App (PWA). You can install it directly on your phone without going through any app store.

### On iPhone (iOS)
1. Open this site in **Safari**
2. Tap the Share button
3. Scroll down and tap **"Add to Home Screen"**
4. Tap Add

### On Android
1. Open this site in Chrome
2. Tap the ⋮ menu
3. Tap **"Add to home screen"** or **"Install app"**

Once installed, it opens in fullscreen with its own icon and works completely offline.

## Tech Stack

- Next.js 15 (App Router) + TypeScript
- Tailwind CSS + shadcn/ui
- Recharts (charts)
- Framer Motion (animations)
- Fully local-first (localStorage + Web APIs)

## Deployment

This project is designed to be deployed easily on Vercel.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/your-username/micro-mood)

## License

Personal use. Feel free to fork and modify for your own tracking.

---

Made with care for gentle self-awareness.
