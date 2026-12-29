import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import worker from '../worker.js';

const root = path.resolve(import.meta.dirname || path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const workerSrc = fs.readFileSync(path.join(root, 'worker.js'), 'utf8');
const wranglerSrc = fs.readFileSync(path.join(root, 'wrangler.toml'), 'utf8');
const headersSrc = fs.readFileSync(path.join(root, 'public', '_headers'), 'utf8');
const mainSrc = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const swSrc = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
const ciSrc = fs.readFileSync(path.join(root, '.github', 'workflows', 'build-all.yml'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const cap = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public', 'manifest.json'), 'utf8'));

// Extract real inline JS from public/index.html for syntax & function verification
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, 'Expected inline <script> in public/index.html');
const inlineJs = scriptMatch[1];

test('package.json, wrangler.toml, public/_headers & CI hygiene', () => {
  assert.equal(pkg.type, 'module');
  assert.equal(cap.bundledWebRuntime, undefined);
  assert.equal(pkg.dependencies, undefined);
  assert.ok(pkg.devDependencies['@capacitor/core']);
  assert.ok(fs.existsSync(path.join(root, 'public', '_headers')));
  assert.match(headersSrc, /Cross-Origin-Embedder-Policy:\s*credentialless/);
  assert.match(headersSrc, /X-Frame-Options:\s*DENY/);
  assert.match(headersSrc, /Content-Security-Policy:/);
  assert.match(wranglerSrc, /run_worker_first\s*=\s*true/);
  assert.match(ciSrc, /push:/);
  assert.doesNotMatch(ciSrc, /sed -i/);
  assert.equal(manifest.name, 'Jadoon Agency Studio');
});

test('inline script in public/index.html has valid JavaScript syntax', () => {
  assert.doesNotThrow(() => new vm.Script(inlineJs, { filename: 'public/index.html' }));
});

test('Electron main.js & service worker security hardening', () => {
  assert.match(mainSrc, /sandbox:\s*true/);
  assert.match(mainSrc, /contextIsolation:\s*true/);
  assert.match(mainSrc, /nodeIntegration:\s*false/);
  assert.match(mainSrc, /setWindowOpenHandler/);
  assert.match(mainSrc, /will-navigate/);
  assert.match(swSrc, /startsWith\("\/api\/"\)/);
  assert.match(swSrc, /req\.mode === "navigate"/);
  assert.match(swSrc, /fetch\(req\)/);
});

test('worker.js security headers, strict CORS, API_AUTH_TOKEN & SSRF protection', async () => {
  assert.doesNotMatch(workerSrc, /\?key=/);
  assert.match(workerSrc, /x-goog-api-key/);
  assert.doesNotMatch(workerSrc, /startsWith\("hzf-tv"\)/);
  assert.doesNotMatch(workerSrc, /Access-Control-Allow-Origin": "\*"/);

  // Every openai/gemini/anthropic https provider in index.html must be in worker.js ALLOWED_HOSTS
  const hostMatches = [...html.matchAll(/'(https:\/\/[^']+)',\s*'(?:openai|gemini|anthropic)'/g)];
  assert.ok(hostMatches.length >= 25, `Expected >=25 hosts, got ${hostMatches.length}`);
  for (const m of hostMatches) {
    const h = new URL(m[1]).hostname.toLowerCase();
    assert.ok(workerSrc.includes(`"${h}"`), `Missing ALLOWED_HOSTS entry for ${h}`);
  }

  const mockEnv = { AI: null, API_AUTH_TOKEN: 'secret-token', ASSETS: { fetch: async () => new Response('ok') } };

  // CORS must reject lookalike hzf-tv-evil.workers.dev
  const badCors = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
    method: 'OPTIONS',
    headers: { Origin: 'https://hzf-tv-evil.workers.dev' }
  }), mockEnv);
  assert.equal(badCors.headers.get('Access-Control-Allow-Origin'), null);

  // CORS must allow exact own origin
  const goodCors = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
    method: 'OPTIONS',
    headers: { Origin: 'https://hzf-tv.hs19113181.workers.dev' }
  }), mockEnv);
  assert.equal(goodCors.headers.get('Access-Control-Allow-Origin'), 'https://hzf-tv.hs19113181.workers.dev');

  // Workers AI requires X-Jadoon-Token when API_AUTH_TOKEN is set
  const unauth = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://hzf-tv.hs19113181.workers.dev' },
    body: JSON.stringify({ mode: 'workers', task: 'hello' })
  }), mockEnv);
  assert.equal(unauth.status, 401);

  // Webhook mode blocks private/loopback hosts (SSRF)
  const ssrf = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://hzf-tv.hs19113181.workers.dev', 'X-Jadoon-Token': 'secret-token' },
    body: JSON.stringify({ mode: 'webhook', apiUrl: 'https://127.0.0.1/v1/chat/completions', model: 'm', task: 'hi' })
  }), mockEnv);
  assert.equal(ssrf.status, 403);

  // Reject http:// and path-traversal models
  const badProto = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://hzf-tv.hs19113181.workers.dev' },
    body: JSON.stringify({ mode: 'openai', apiUrl: 'http://api.openai.com/v1/models', key: 'k', model: 'gpt-4.1-mini' })
  }), mockEnv);
  assert.equal(badProto.status, 400);

  const badModel = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://hzf-tv.hs19113181.workers.dev' },
    body: JSON.stringify({ mode: 'gemini', apiUrl: 'https://generativelanguage.googleapis.com/v1beta/models', key: 'k', model: '../evil?x=1' })
  }), mockEnv);
  assert.equal(badModel.status, 400);

  const assetRes = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/'), mockEnv);
  assert.equal(assetRes.headers.get('X-Frame-Options'), 'DENY');
  assert.equal(assetRes.headers.get('Cross-Origin-Embedder-Policy'), 'credentialless');
});

test('real extracted runtime functions behave correctly', () => {
  // 1. splitCommands + quoted (apostrophe preservation)
  const splitFnMatch = inlineJs.match(/function splitCommands\([\s\S]*?\n\}/);
  const quotedLineMatch = inlineJs.match(/const quoted=\(\)=>[^\n]+;/);
  assert.ok(splitFnMatch && quotedLineMatch);
  const ctx = {};
  vm.runInNewContext(splitFnMatch[0] + '\n' + 'function parseQuoted(line){' + quotedLineMatch[0] + 'return quoted();}', ctx);
  assert.deepEqual(Array.from(ctx.splitCommands('add text "Don\'t stop"; scale 120\nrotate 15')), ['add text "Don\'t stop"', 'scale 120', 'rotate 15']);
  assert.equal(ctx.parseQuoted('add text "Don\'t stop"'), "Don't stop");

  // 2. parseHexColor (#rgb, #rrggbb, linear-gradient, rgba)
  const parseColMatch = inlineJs.match(/function parseHexColor\([\s\S]*?\n\}/);
  assert.ok(parseColMatch);
  const ctx2 = {};
  vm.runInNewContext(parseColMatch[0], ctx2);
  assert.deepEqual(Array.from(ctx2.parseHexColor('#0f0')), [0, 255, 0]);
  assert.deepEqual(Array.from(ctx2.parseHexColor('#ff0088')), [255, 0, 136]);
  assert.deepEqual(Array.from(ctx2.parseHexColor('linear-gradient(135deg,#2a0e5a,#090412)')), [42, 14, 90]);
  assert.deepEqual(Array.from(ctx2.parseHexColor('rgba(12, 34, 56, 0.8)')), [12, 34, 56]);

  // 3. Purple & Arctic LUTs retain hue-rotate
  const lutBlock = inlineJs.match(/const LUT_BASES=[\s\S]*?\}\)\)\];/);
  assert.ok(lutBlock);
  const ctx3 = {};
  vm.runInNewContext(lutBlock[0] + '\nglobalThis.LUTS=LUTS;', ctx3);
  const purplePro = ctx3.LUTS.find(x => x.n === 'Purple Pro');
  const arcticPro = ctx3.LUTS.find(x => x.n === 'Arctic Pro');
  assert.match(purplePro.f, /hue-rotate\(260deg\)/);
  assert.match(arcticPro.f, /hue-rotate\(192deg\)/);

  // 4. Zero 10px fonts remain anywhere in index.html
  assert.equal(html.includes('font-size:10px'), false, 'Expected zero 10px font-size rules/styles');

  // 5. Key audit markers still intact
  assert.match(html, /DEFAULT_WORKER_API='https:\/\/hzf-tv\.hs19113181\.workers\.dev\/api\/ai'/);
  assert.match(html, /sourceOffset:0/);
  assert.match(html, /STUDIO V3\.1/);
  assert.match(html, /X-Jadoon-Token/);
  assert.doesNotMatch(html, /user-scalable=no/);
  assert.doesNotMatch(html, /AudioWide/);
  assert.doesNotMatch(html, /google@drive\.sync/);
});
