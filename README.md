# Jadoon Agency Studio (`hzf-tv`)

Hybrid Free Open-Source & Paid AI Agentic + Manual Browser Video Editor — installable as a PWA, deployable free on Cloudflare Workers, and buildable for Windows (`.exe`), macOS (`.dmg`), Android (`.apk`), and iOS (`.ipa`).

## What Was Fixed (v3.1.0 Complete Audit Overhaul)
- **Security**: Eliminated XSS across all `innerHTML` writes (`esc()` helper), locked down `worker.js` CORS, added per-IP rate limiting + optional `API_AUTH_TOKEN` gate, moved Gemini API key to `x-goog-api-key` header, validated `https://` + sanitized model identifiers against path traversal, added full CSP/COOP/COEP/X-Frame-Options/Referrer-Policy/Permissions-Policy headers in both `worker.js` and `public/_headers`, enabled Electron `sandbox: true` with `setWindowOpenHandler` and `will-navigate` guards, replaced fake Google Drive login copy with honest Local-Only Studio mode, and added Session-only vs Remember-locally API key storage.
- **AI Agent Hub (Free Open-Source + Paid SOTA 2026)**: Routed Verify & Run through `/api/ai` (direct fetch kept for local hosts like Ollama/LM Studio/Jan), synced every single provider host in `worker.js` (including `api.cohere.ai` and `models.github.ai`), added category filter pills (**All / Free · No Key / Free Tier / Open Source / Paid SOTA / Local**), editable model ID selector per provider, and 1-click offline editing agent recipes.
- **Rendering, Audio & Export Engine**: Fixed `Audiowide` font casing, hollow `frame` shape (`evenodd`), keyframe scale blending (`aSc *= kfs`), rotated `#selBox`, cached single offscreen canvas for `chromaKey`, implemented all missing FX (`RGB Split`, `Vignette`, `Halftone`, `Echo`, `Scanline`, `Lens`), missing transitions (`Flip X/Y`, `Wipe L/R`, `Blur`, `Iris`), mask feathering, calibrated real LUT color-grading recipes, `<video>` playback/scrub sync, real Web Audio API routing (`GainNode` + `StereoPannerNode` + 3-band `BiquadFilterNode` + Voice/Music isolator + `MediaStreamAudioDestinationNode` mix bus), **IndexedDB media persistence**, full-duration/full-resolution (`720p`/`1080p`/`2K`/`4K`) audio+video export, and `URL.revokeObjectURL()` cleanup.
- **State, Undo/Redo, Accessibility & UI**: Quote-aware command splitter, full state snapshot undo/redo (`Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y`), `snapHist()` across all mutations, project rename/duplicate/delete-confirm modal, JSON export/import preserving `tracks`/`dur`/`w`/`h`/`qual`, accessible `:focus-visible`, `aria-label` on all icon buttons, `role="dialog"`/`aria-modal="true"` + Escape-to-close, readable `11px+` font floor, enlarged `.gsl-knob` touch target, pinch-to-zoom viewport, PWA manifest/SW (network-first HTML, skips `/api/`), `.ico`/`.icns` desktop icons, and automated unit tests (`npm test`).

## Quick Start
```bash
npm install
npm run check
npm test
npm run dev      # Cloudflare Workers local preview
npm run deploy   # Deploy to Cloudflare Workers
npm run desktop  # Launch Electron desktop app
```
