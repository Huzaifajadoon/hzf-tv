# HZF.TV Studio — Step 1 (Modules 0 + 1)

This folder is the **real foundation** of your free, AI-powered, PC + mobile video editor.

## What Works Right Now (Step 1)
- **Split-Brain State Stores (`src/stores/`)**: Keeps 60 fps playhead updates (`playbackStore`) separate from clips, media, and UI so future scrubbing never lags the editor.
- **100-Level Undo/Redo History** (wired inside `projectStore.ts`).
- **State-of-the-Art Theme Engine**: 6 presets (including optional **HZF Cinema Gold** & **Daylight Paper**), custom hex colors, glass blur, corner radius, UI density, font scale, RTL toggle (for Urdu/Arabic), and **Export/Import `.json` Theme & Workspace Presets**.
- **Dockable Desktop Workspace (`Dockview`) + Responsive Mobile Tabs**: Drag, split, tab, and resize panels on desktop/tablet; automatic clean bottom tabs on phones.
- **4-Tier Lock System**:
  1. Layout Lock (blocks dragging tabs/groups, drop overlays, and resizing splitters)
  2. Theme Lock (with optional casual 4-digit PIN)
  3. Track Lock (locks individual Video / Text / Image / Audio / Music tracks)
  4. Brand / Subtitle Style Lock (freezes logo safe zone + subtitle look)
- **Live Blend Mode & Glastic Subtitle Preview**: Test `Normal`, `Screen`, `Multiply`, `Overlay`, `Soft Light`, `Difference`, `Opacity`, `Fill`, and frosted glass blur right on the blank canvas monitor.
- **Free AI Hosting Ready**: `public/_headers` enables `SharedArrayBuffer` (`COOP`/`COEP`) on Cloudflare Pages and Netlify, and `vite.config.ts` enables it during local development too.

## What Comes Next (Modular Rooms)
- **Step 2 (Module 2)**: Real Video/Image/Audio upload & hardware-accelerated player/exporter using **Mediabunny**
- **Step 3 (Module 3)**: Full masking engine (shapes, freehand, Text-as-Mask, alpha/luma mattes)
- **Step 4 (Module 4)**: Interactive multi-track timeline (cut, trim, ripple, waveforms, keyframes)
- **Step 5 (Module 5)**: AI Auto-Subtitles & Transcript editing (`Transformers.js v4` Whisper — Urdu/Hindi/English + `.SRT`/`.VTT`)
- **Step 6 (Module 6)**: AI Background Removal, Stem Separation (`demucs-web`), AI Voiceover, Auto-Reframe
- **Step 7 (Module 7)**: MP4/WebM export presets + offline PWA service worker

## How to Run Locally (100% Free)
1. Install **Node.js v26 LTS** from `https://nodejs.org`
2. Open this `hzf-tv` folder inside **VS Code** (`https://code.visualstudio.com`)
3. Open VS Code's Terminal (`Terminal -> New Terminal`) and run:
   ```bash
   npm install
   npm run dev
   ```
4. Ctrl+Click the `http://localhost:5173` link in the terminal.
5. Check `F12 -> Console` and run `window.crossOriginIsolated` — it should print `true`.

## Free Online Deployment (Cloudflare Pages)
1. Push this folder to a **GitHub** repo (`main` branch).
2. In **Cloudflare Dashboard -> Workers & Pages -> Create -> Connect Git**, select the repo.
3. Use:
   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Production branch: `main`
   - Environment variable: `NODE_VERSION` = `22` (or `24`)
