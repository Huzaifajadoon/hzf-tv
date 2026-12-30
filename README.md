<div align="center">

# Jadoon Agency Studio

### **Free, Fast, Privacy-First Browser Video Editor**

Unified timeline · Frame-by-frame previews · Precision gear sliders · AI command workflows

<br>

![Release](https://img.shields.io/badge/RELEASE-1.0.0-7c3aed?style=for-the-badge)
![License](https://img.shields.io/badge/LICENSE-MIT-10b981?style=for-the-badge)
![Platforms](https://img.shields.io/badge/WEB%20%7C%20WIN%20%7C%20MAC%20%7C%20ANDROID%20%7C%20IOS-38bdf8?style=for-the-badge)

</div>

<br>

## **Why It Feels Better**

- **One Unified Sound Layer** — Audio clips, sound effects, and extracted video sound live together. Detach video sound or merge it back anytime.
- **Clean Dynamic Layers** — Only shows what you need: **1 occupied → 2 visible**, **2 occupied → 3 visible**, and so on for both visual and sound lanes.
- **One-Tap Merge & Unmerge** — Combine visual, sound, or mixed clips into one clip, then break them back into editable layers whenever you want.
- **Built for Phones & Desktop** — Dedicated **☑ Select** toggle on phones for effortless tap-to-merge, plus `Shift+Click` on desktop.
- **Instant Color Recognition** — Every layer has its own color bar, and every clip type stands out: **Video** (violet) · **Photo** (sky blue) · **Text** (rose) · **Shape** (teal) · **Audio** (emerald) · **SFX** (amber) · **Merged** (gold).
- **Real Frame-by-Frame Previews** — Filmstrips for videos and photos, live waveforms for audio and SFX, and crisp text labels.
- **Fast & Local-First** — Instant startup, cached 60fps timeline playback, and private browser storage (**IndexedDB**) with JSON backup/import.

<br>

## **Editing & Effects**

- **Motion & Curves** — 3D tilt, keyframes, and an interactive **Cubic-Bezier smoothness graph**.
- **Color & Compositing** — **16 blend modes**, LUTs, shape masks with feathering, and Pro Chroma Key.
- **Audio Tools** — 3-band EQ, stereo pan, fade in/out, and **100+ synthesized sound effects**.
- **AI Workflows** — Run plain-text commands, saved Reference Groups, optional local Whisper captions, background matting, and stem separation.

<br>

## **Quick Text Command Example**

Paste into **✦ Jadoon AI → Free Commands**:

```text
add text "HELLO WORLD"
start 0.5
duration 4
font Oswald
size 64
color #ffffff
blend screen
keyframe x=-220 y=80 scale=80 rot=-12 at 0s
keyframe x=0 y=0 scale=100 rot=0 at 1.2s
easing smooth
```

<br>

## **Run It Anywhere**

### **Web / PWA**
Install straight from Chrome, Edge, or Safari on desktop and mobile.

### **Desktop & Mobile Builds**
- **Windows** `.exe` and **macOS** `.dmg` via Electron
- **Android** `.apk` and **iOS** `.ipa` via Capacitor

### **Developer Setup**

```bash
npm install
npm run check     # Check JS syntax
npm test          # Run automated tests
npm run dev       # Local Cloudflare Workers preview
npm run deploy    # Deploy to Cloudflare Workers
npm run desktop   # Launch Electron desktop app
```

<br>

## **Security & Privacy**

- **Zero forced accounts** — projects and media stay privately in your browser.
- **Hardened backend** — strict CORS, per-IP rate limiting, SSRF protection, CSP headers, and sandboxed Electron windows.

<br>

<div align="center">

### **MIT License · Built by Huzaifa Jadoon**

</div>
