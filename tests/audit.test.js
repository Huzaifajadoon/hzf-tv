import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import worker from '../worker.js';

const root = path.resolve(import.meta.dirname || path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const workerSrc = fs.readFileSync(path.join(root, 'worker.js'), 'utf8');
const mainSrc = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const swSrc = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const cap = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public', 'manifest.json'), 'utf8'));

test('package.json & capacitor config hygiene', () => {
  assert.equal(pkg.type, 'module');
  assert.equal(cap.bundledWebRuntime, undefined);
  assert.equal(pkg.dependencies, undefined);
  assert.ok(pkg.devDependencies['@capacitor/core']);
  assert.ok(pkg.build.win.icon.endsWith('.ico'));
  assert.ok(pkg.build.mac.icon.endsWith('.icns'));
  assert.ok(fs.existsSync(path.join(root, pkg.build.win.icon)));
  assert.ok(fs.existsSync(path.join(root, pkg.build.mac.icon)));
  assert.equal(manifest.name, 'Jadoon Agency Studio');
});

test('Electron main.js security hardening', () => {
  assert.match(mainSrc, /sandbox:\s*true/);
  assert.match(mainSrc, /contextIsolation:\s*true/);
  assert.match(mainSrc, /nodeIntegration:\s*false/);
  assert.match(mainSrc, /setWindowOpenHandler/);
  assert.match(mainSrc, /will-navigate/);
});

test('Service worker network-first HTML & skips /api/', () => {
  assert.match(swSrc, /startsWith\("\/api\/"\)/);
  assert.match(swSrc, /req\.mode === "navigate"/);
  assert.match(swSrc, /fetch\(req\)/);
});

test('worker.js security headers, no Gemini ?key=, and synced ALLOWED_HOSTS', async () => {
  assert.doesNotMatch(workerSrc, /\?key=/);
  assert.match(workerSrc, /x-goog-api-key/);
  assert.match(workerSrc, /Content-Security-Policy/);
  assert.match(workerSrc, /X-Frame-Options/);
  assert.match(workerSrc, /Referrer-Policy/);
  assert.match(workerSrc, /Permissions-Policy/);
  assert.match(workerSrc, /credentialless/);
  assert.doesNotMatch(workerSrc, /Access-Control-Allow-Origin": "\*"/);

  // Every openai-mode https provider in index.html must be in worker.js ALLOWED_HOSTS
  const hostMatches = [...html.matchAll(/'(https:\/\/[^']+)',\s*'(?:openai|gemini|anthropic)'/g)];
  assert.ok(hostMatches.length >= 25, `Expected >=25 hosts, got ${hostMatches.length}`);
  for (const m of hostMatches) {
    const h = new URL(m[1]).hostname.toLowerCase();
    assert.ok(workerSrc.includes(`"${h}"`), `Missing ALLOWED_HOSTS entry for ${h}`);
  }

  // Test worker rejects http:// URLs and path traversal models
  const mockEnv = { AI: null, ASSETS: { fetch: async () => new Response('ok') } };
  const badProto = await worker.fetch(new Request('https://hzf-tv.test.workers.dev/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://hzf-tv.test.workers.dev' },
    body: JSON.stringify({ mode: 'openai', apiUrl: 'http://api.openai.com/v1/models', key: 'k', model: 'gpt-6-luna' })
  }), mockEnv);
  assert.equal(badProto.status, 400);

  const badModel = await worker.fetch(new Request('https://hzf-tv.test.workers.dev/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://hzf-tv.test.workers.dev' },
    body: JSON.stringify({ mode: 'gemini', apiUrl: 'https://generativelanguage.googleapis.com/v1beta/models', key: 'k', model: '../evil?x=1' })
  }), mockEnv);
  assert.equal(badModel.status, 400);

  const assetRes = await worker.fetch(new Request('https://hzf-tv.test.workers.dev/'), mockEnv);
  assert.equal(assetRes.headers.get('X-Frame-Options'), 'DENY');
  assert.equal(assetRes.headers.get('Cross-Origin-Embedder-Policy'), 'credentialless');
});

test('public/index.html audit fixes verification', () => {
  assert.doesNotMatch(html, /user-scalable=no/);
  assert.doesNotMatch(html, /AudioWide/);
  assert.match(html, /Audiowide/);
  assert.doesNotMatch(html, /google@drive\.sync/);
  assert.match(html, /rel="manifest" href="\.\/manifest\.json"/);
  assert.match(html, /rel="apple-touch-icon" href="\.\/apple-touch-icon\.png"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.match(html, /ctx\.fill\('evenodd'\)/);
  assert.match(html, /aSc\*=kfs/);
  assert.match(html, /sb\.style\.transform=`rotate\(/);
  assert.match(html, /URL\.revokeObjectURL/);
  assert.match(html, /indexedDB\.open\('ja_studio_media_db'/);
  assert.match(html, /function splitCommands\(/);
  assert.match(html, /const esc=s=>/);
  assert.match(html, /role="dialog" aria-modal="true"/);
  assert.match(html, /fetch\('\/api\/ai'/);
  assert.match(html, /workers_llama4/);
  assert.match(html, /claude-sonnet-5-6/);
  assert.match(html, /gpt-6-luna/);
  assert.match(html, /gemini-3\.8-flash/);
  assert.match(html, /grok-4\.7/);
  assert.match(html, /deepseek-v4\.1-flash/);
  assert.match(html, /qwen3\.6-plus/);
  assert.match(html, /MiniMax-M3/);
  assert.match(html, /kimi-k2\.7-code/);
  assert.match(html, /glm-5\.3/);
});
