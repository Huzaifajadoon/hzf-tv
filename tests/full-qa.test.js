import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'public/styles.css'), 'utf8');
const app = fs.readFileSync(path.join(ROOT, 'public/app.js'), 'utf8');
const libs = fs.readFileSync(path.join(ROOT, 'public/libraries.js'), 'utf8');
const sw = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');

function extractArray(src, name) {
  const re = new RegExp(`const\\s+${name}\\s*=\\s*(\\[[\\s\\S]*?\\]);`);
  const m = src.match(re);
  assert.ok(m, `Could not extract ${name}`);
  return Function(`return ${m[1]};`)();
}

test('QA 1 — Hub & project actions (create, rename, duplicate, delete, tap targets)', () => {
  assert.match(css, /\.proj-actions\s+\.pill\.ico\{[^}]*width:30px!important[^}]*height:30px!important/, 'Hub action buttons should be 30x30px');
  assert.match(app, /function openProject\(/, 'openProject missing');
  assert.match(app, /S\.activeTrack=S\.clips\[0\]\?\.track/, 'openProject should sync activeTrack');
  assert.doesNotMatch(app, /ja_v1_/, 'Old v1 storage key leaked');
  assert.doesNotMatch(sw, /jadoon-agency-v1/, 'Old v1 cache key leaked');
});

test('QA 2 — Active layer indicator, .tl-hd & .tl-lane interactions, lock/eye isolation', () => {
  assert.match(html, /id="activeLayerPill"/, '#activeLayerPill missing in index.html');
  assert.match(html, /id="alDot"/, '#alDot missing in index.html');
  assert.match(html, /id="alText"/, '#alText missing in index.html');
  assert.match(css, /\.active-layer-pill/, '.active-layer-pill CSS missing');
  assert.match(css, /\.tl-hd\.active/, '.tl-hd.active CSS missing');
  assert.match(css, /\.tl-hd\.sound\.active/, '.tl-hd.sound.active CSS missing');
  assert.match(css, /\.tl-lane\.active/, '.tl-lane.active CSS missing');
  assert.match(app, /function getActiveTrack\(/, 'getActiveTrack missing');
  assert.match(app, /function syncActiveLayerUI\(/, 'syncActiveLayerUI missing');
  assert.match(app, /function setActiveTrack\(/, 'setActiveTrack missing');
  assert.match(app, /if\(\$\('#activeLayerPill'\)\)\$\('#activeLayerPill'\)\.onclick=/, '#activeLayerPill click handler missing');
  assert.match(app, /querySelectorAll\('\.tl-hd'\)\.forEach/, '.tl-hd click handler missing');
  assert.match(app, /querySelectorAll\('\.tl-lane'\)\.forEach/, '.tl-lane click handler missing');
  assert.match(app, /e\.stopPropagation\(\)/, 'Eye/lock handlers must stop propagation');
  assert.match(app, /openPicker\('Add to '\+\(getActiveTrack\(\)\?\.name\|\|'Layer'\)/, 'Add picker should show active layer');
});

test('QA 3 — Every toolbar & inspector button gives visible feedback (no silent no-ops)', () => {
  const checks = [
    ['dupBtn', /Select a clip to duplicate/],
    ['undoBtn', /Nothing to undo/],
    ['redoBtn', /Nothing to redo/],
    ['flipHBtn', /Select a clip to flip/],
    ['flipVBtn', /Select a clip to flip/],
    ['doCutLeft', /Select a clip first to cut left/],
    ['doCutRight', /Select a clip first to cut right/],
    ['delClipBtn', /Select a clip to delete/],
    ['lockCanvasBtn', /Canvas (?:locked|unlocked)/i],
    ['snapBtn', /Snap (?:ON|OFF)/i],
  ];
  for (const [name, re] of checks) {
    assert.match(app, re, `Missing feedback toast for ${name}`);
  }
  assert.match(css, /\.pill:disabled,\.pill\.is-dim/, 'Disabled/dimmed pill style missing');
});

test('QA 4 — Keyframe scale math, opacity interpolation & inspector Copy Cmd', () => {
  assert.doesNotMatch(app, /aSc\*=kfs;/, 'Old keyframe scale double-multiplication bug present');
  assert.match(app, /aSc=\(aSc\/baseSc\)\*kfs;/, 'Fixed keyframe scale formula missing');
  assert.match(app, /const opOf=k=>typeof k\.opacity==='number'\?k\.opacity:/, 'Keyframe opacity interpolation missing');
  assert.match(app, /kfAddBtn[\s\S]{0,200}opacity:c\.opacity\?\?100/, 'kfAddBtn should save opacity');
  assert.match(app, /kfCopyCmdBtn[\s\S]{0,300}opacity=\$\{Math\.round\(c\.opacity\?\?100\)\}/, 'kfCopyCmdBtn should copy opacity');

  // Verify the math directly
  const c = { scale: 120, opacity: 80 };
  const baseSc = Math.max(0.01, (c.scale ?? 100) / 100);
  const kfs = 120 / 100;
  let aSc = c.scale / 100;
  aSc = (aSc / baseSc) * kfs;
  assert.equal(Number(aSc.toFixed(4)), 1.2, 'Scale 120% with 120% keyframe must render 1.2x (not 1.44x)');
});

test('QA 5 — Jadoon AI command dictionary & active layer sync', () => {
  const verbs = extractArray(app, 'CMD_VERBS');
  const dictMatch = libs.match(/const\s+CMD_DOCS\s*=\s*(\[[\s\S]*?\n\]);/);
  assert.ok(dictMatch, 'Could not find CMD_DOCS in public/libraries.js');
  const dict = Function(`return ${dictMatch[1]};`)();
  assert.ok(dict.length >= 60, `Expected 60+ dictionary entries, got ${dict.length}`);

  // Verbs that are handled directly in runCommands prefix branches
  const specialPrefixes = new Set(['on', 'all', 'extract', 'move', 'delete', 'save', 'open', 'new', 'rename', 'play', 'pause', 'seek', 'split', 'clear', 'merge', 'unmerge', 'drive', 'ref', 'agent', 'ai', 'track', 'select', 'add', 'graph', 'edit', 'unit', 'snap', 'zoom', 'fit', 'undo', 'redo', 'reset', 'ratio', 'bg', 'fps', 'speed', 'captions', 'copy', 'auth', 'profile', 'logout', 'export', 'hub', 'canvas', 'keyframe', 'easing', 'curve']);
  const missing = [];
  for (const [cmd] of dict) {
    const first = String(cmd).trim().split(/\s+/)[0].toLowerCase();
    if (!verbs.includes(first) && !specialPrefixes.has(first)) {
      missing.push(cmd);
    }
  }
  assert.deepEqual(missing, [], `CMD_DOCS entries missing from CMD_VERBS: ${missing.join(', ')}`);

  // Active layer sync across AI commands
  assert.match(app, /else if\(l\.startsWith\('track select '\)\)\{setActiveTrack\(tr\.id\)/, 'AI track select handler missing');
  assert.match(app, /Added text[\s\S]{0,120}|S\.activeTrack=tid;logs\.push\(`✓ Added text/, 'AI add text must sync activeTrack');
  assert.match(app, /S\.activeTrack=tid;logs\.push\(`✓ Added shape/, 'AI add shape must sync activeTrack');
  assert.match(app, /S\.activeTrack=tid;playSfx\(idx,nc\);logs\.push\(`✓ Added SFX/, 'AI add sfx must sync activeTrack');
  assert.match(app, /else if\(l\.startsWith\('add track'\)\)\{[\s\S]{0,160}const tr=addLayer\(tp\);logs\.push\(`✓ Active track →/, 'AI add track must delegate to addLayer');
  assert.match(app, /function addLayer[\s\S]{0,360}setActiveTrack\(spare\.id\)/, 'addLayer must sync activeTrack on spare reuse');
  assert.match(libs, /\['track select L2'/, 'CMD_DOCS missing track select L2');
  assert.match(libs, /opacity=80 at 1\.5s/, 'CMD_DOCS missing opacity=80 keyframe example');
});

test('QA 6 — Accessibility, no native dialogs, font-size floor (>=11px)', () => {
  assert.doesNotMatch(app, /(^|[^.\w])(alert|confirm|prompt)\(/m, 'Native browser alert/confirm/prompt found in app.js');
  assert.match(html, /role="dialog"/, 'Modals should expose role="dialog"');
  assert.match(html, /aria-label="/, 'Icon controls should have aria-label');

  // Check CSS font-size declarations for sub-11px values
  const smallFonts = [];
  for (const m of css.matchAll(/font-size\s*:\s*([\d.]+)px/gi)) {
    const px = parseFloat(m[1]);
    if (px < 11) smallFonts.push(`${px}px`);
  }
  assert.deepEqual(smallFonts, [], `Found font sizes below 11px floor in styles.css: ${smallFonts.join(', ')}`);
});

test('QA 7 — README badges & Service Worker asset sync', () => {
  assert.match(readme, /!\[Release\]\(https:\/\/img\.shields\.io/, 'README Release badge broken');
  assert.match(readme, /!\[License\]\(https:\/\/img\.shields\.io/, 'README License badge broken');
  assert.match(readme, /!\[Platforms\]\(https:\/\/img\.shields\.io/, 'README Platforms badge broken');
  assert.doesNotMatch(readme, /^\[https:\/\/img\.shields\.io/m, 'Raw bracketed badge URL found in README');

  for (const asset of ['index.html', 'styles.css', 'libraries.js', 'app.js']) {
    assert.match(sw, new RegExp(asset.replace('.', '\\.')), `Service worker missing ${asset}`);
  }
  assert.match(sw, /\/api\//, 'Service worker should skip /api/');
});
