# Jadoon Agency Studio v4.0 — Deploy & Install Guide

## Folder Contents (Upload EVERYTHING inside this zip to your GitHub repo `Huzaifajadoon/hzf-tv`)
- `package.json` (root)
- `worker.js` (root)
- `wrangler.toml` (root)
- `public/index.html` (complete rebuilt v4.0 editor)
- `public/_headers` (Cloudflare headers)
- `public/manifest.json` (PWA install config)
- `public/sw.js` (offline caching service worker)
- `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png` (JA icons)

## Step 1: Replace Your Repo on GitHub
1. Open https://github.com/Huzaifajadoon/hzf-tv
2. Delete the old files (or upload and replace them) so the repo matches the exact structure above.
3. Cloudflare Workers auto-deploys from `main` to `https://hzf-tv.hs19113181.workers.dev/`.

## Step 2: Install as a Real App Everywhere (100% Free!)
- **Android (Free `.APK` file!):**
  1. Go to https://www.pwabuilder.com/
  2. Paste your live URL `https://hzf-tv.hs19113181.workers.dev/` and click **Start**.
  3. Click **Package for Stores → Android → Download**.
  4. You get a real signed **`.APK`** file you can install or share directly on Android phones!
- **Android (Instant Install, no APK needed):**
  Open your link in Chrome → tap **3-dot menu → Install app**.
- **iPhone / iPad (iOS — `.IPA` alternative for $0):**
  Apple charges $99/year for signed `.IPA` files, so use free Safari install: open your link in **Safari → Share → Add to Home Screen → Add**. It opens full-screen like a native iOS app!
- **Windows PC (`.exe` / MSIX alternative):**
  In Chrome or Edge click the **Install** icon in the right side of the address bar (or download the Windows package from PWABuilder!).
- **Mac:**
  In Safari choose **File → Add to Dock** (or Chrome → Address bar Install icon).

## Zero-Budget Free AI Bridge (Works Without Paid API Keys!)
1. Open **Jadoon AI → Free AI Bridge (Paste-to-Edit)**.
2. Tap **1. Copy Timeline + AI Prompt**.
3. Paste into any free chat AI (ChatGPT, Gemini, Claude, DeepSeek, Meta AI) and describe your edit.
4. Paste the reply back and tap **Apply All Changes** — if AI makes a mistake, fix it in 1 tap with the **Undo** button or precision **Gear Sliders**!
