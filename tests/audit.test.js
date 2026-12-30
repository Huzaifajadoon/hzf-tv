import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import worker from '../worker.js';

const root = path.resolve(import.meta.dirname || path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'public', 'styles.css'), 'utf8');
const libsSrc = fs.readFileSync(path.join(root, 'public', 'libraries.js'), 'utf8');
const appSrc = fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8');
const workerSrc = fs.readFileSync(path.join(root, 'worker.js'), 'utf8');
const wranglerSrc = fs.readFileSync(path.join(root, 'wrangler.toml'), 'utf8');
const headersSrc = fs.readFileSync(path.join(root, 'public', '_headers'), 'utf8');
const mainSrc = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const swSrc = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
const ciSrc = fs.readFileSync(path.join(root, '.github', 'workflows', 'build-all.yml'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const cap = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public', 'manifest.json'), 'utf8'));

test('package.json, wrangler.toml, public/_headers & CI hygiene', () => {
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.version, '1.0.0');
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

test('modular frontend files exist, link cleanly & pass JS syntax checks', () => {
  assert.match(html, /href="\.\/styles\.css"/);
  assert.match(html, /src="\.\/libraries\.js"/);
  assert.match(html, /src="\.\/app\.js"/);
  assert.doesNotThrow(() => new vm.Script(libsSrc, { filename: 'public/libraries.js' }));
  assert.doesNotThrow(() => new vm.Script(appSrc, { filename: 'public/app.js' }));
  assert.ok(html.split('\n').length < 350, 'index.html should stay a slim semantic shell');
});

test('service worker caches every split asset and skips /api/', () => {
  assert.match(swSrc, /"\.\/styles\.css"/);
  assert.match(swSrc, /"\.\/libraries\.js"/);
  assert.match(swSrc, /"\.\/app\.js"/);
  assert.match(swSrc, /startsWith\("\/api\/"\)/);
  assert.match(swSrc, /req\.mode === "navigate"/);
  assert.match(swSrc, /fetch\(req\)/);
});

test('Electron main.js security hardening', () => {
  assert.match(mainSrc, /sandbox:\s*true/);
  assert.match(mainSrc, /contextIsolation:\s*true/);
  assert.match(mainSrc, /nodeIntegration:\s*false/);
  assert.match(mainSrc, /setWindowOpenHandler/);
  assert.match(mainSrc, /will-navigate/);
});

test('enterprise proxy providers do not fall back to web console URLs', () => {
  const forbidden = [
    'console.cloud.google.com/',
    'portal.azure.com/',
    'console.aws.amazon.com/bedrock/',
    'accounts.cloud.databricks.com/',
    'app.snowflake.com/',
    'api.replicate.com/v1/account'
  ];
  for (const url of forbidden) {
    assert.ok(!libsSrc.includes(`'https://${url}','proxy'`), `Proxy fallback still present: ${url}`);
  }
  const hostMatches = [...libsSrc.matchAll(/'(https:\/\/[^']+)',\s*'(?:openai|gemini|anthropic)'/g)];
  assert.ok(hostMatches.length >= 25, `Expected >=25 hosts, got ${hostMatches.length}`);
  for (const m of hostMatches) {
    const h = new URL(m[1]).hostname.toLowerCase();
    assert.ok(workerSrc.includes(`"${h}"`), `Missing ALLOWED_HOSTS entry for ${h}`);
  }
});

test('worker.js security headers, strict CORS, API_AUTH_TOKEN & expanded SSRF protection', async () => {
  assert.doesNotMatch(workerSrc, /\?key=/);
  assert.match(workerSrc, /x-goog-api-key/);
  assert.doesNotMatch(workerSrc, /startsWith\("hzf-tv"\)/);
  assert.doesNotMatch(workerSrc, /Access-Control-Allow-Origin": "\*"/);

  const mockEnv = { AI: null, API_AUTH_TOKEN: 'secret-token', ASSETS: { fetch: async () => new Response('ok') } };

  const badCors = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
    method: 'OPTIONS',
    headers: { Origin: 'https://hzf-tv-evil.workers.dev' }
  }), mockEnv);
  assert.equal(badCors.headers.get('Access-Control-Allow-Origin'), null);

  const goodCors = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
    method: 'OPTIONS',
    headers: { Origin: 'https://hzf-tv.hs19113181.workers.dev' }
  }), mockEnv);
  assert.equal(goodCors.headers.get('Access-Control-Allow-Origin'), 'https://hzf-tv.hs19113181.workers.dev');

  const unauth = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://hzf-tv.hs19113181.workers.dev' },
    body: JSON.stringify({ mode: 'workers', task: 'hello' })
  }), mockEnv);
  assert.equal(unauth.status, 401);

  for (const blocked of [
    'https://127.0.0.1/v1/chat/completions',
    'https://[::1]/v1/chat/completions',
    'https://[fc00::1]/v1/chat/completions',
    'https://[fe80::1]/v1/chat/completions',
    'https://[::ffff:127.0.0.1]/v1/chat/completions',
    'https://2130706433/v1/chat/completions',
    'https://0x7f000001/v1/chat/completions'
  ]) {
    const res = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '10.0.0.99',
        Origin: 'https://hzf-tv.hs19113181.workers.dev',
        'X-Jadoon-Token': 'secret-token'
      },
      body: JSON.stringify({ mode: 'webhook', apiUrl: blocked, model: 'm', task: 'hi' })
    }), mockEnv);
    assert.equal(res.status, 403, `Expected 403 SSRF block for ${blocked}, got ${res.status}`);
  }

  const badProto = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.98', Origin: 'https://hzf-tv.hs19113181.workers.dev' },
    body: JSON.stringify({ mode: 'openai', apiUrl: 'http://api.openai.com/v1/models', key: 'k', model: 'gpt-4.1-mini' })
  }), mockEnv);
  assert.equal(badProto.status, 400);

  const badModel = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.97', Origin: 'https://hzf-tv.hs19113181.workers.dev' },
    body: JSON.stringify({ mode: 'gemini', apiUrl: 'https://generativelanguage.googleapis.com/v1beta/models', key: 'k', model: '../evil?x=1' })
  }), mockEnv);
  assert.equal(badModel.status, 400);

  const assetRes = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/'), mockEnv);
  assert.equal(assetRes.headers.get('X-Frame-Options'), 'DENY');
  assert.equal(assetRes.headers.get('Cross-Origin-Embedder-Policy'), 'credentialless');
});

test('worker.js enforces per-IP rate limiting (429 after 30 requests)', async () => {
  const mockEnv = { AI: null, API_AUTH_TOKEN: 'secret-token', ASSETS: { fetch: async () => new Response('ok') } };
  let lastStatus = 0;
  for (let i = 0; i < 31; i++) {
    const res = await worker.fetch(new Request('https://hzf-tv.hs19113181.workers.dev/api/ai', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '203.0.113.42',
        Origin: 'https://hzf-tv.hs19113181.workers.dev'
      },
      body: '{}'
    }), mockEnv);
    lastStatus = res.status;
  }
  assert.equal(lastStatus, 429);
});

test('real extracted runtime functions behave correctly', () => {
  const splitFnMatch = appSrc.match(/function splitCommands\([\s\S]*?\n\}/);
  const quotedLineMatch = appSrc.match(/const quoted=\(\)=>[^\n]+;/);
  assert.ok(splitFnMatch && quotedLineMatch);
  const ctx = {};
  vm.runInNewContext(splitFnMatch[0] + '\nfunction parseQuoted(line){' + quotedLineMatch[0] + 'return quoted();}', ctx);
  assert.deepEqual(Array.from(ctx.splitCommands('add text "Don\'t stop"; scale 120\nrotate 15')), ['add text "Don\'t stop"', 'scale 120', 'rotate 15']);
  assert.equal(ctx.parseQuoted('add text "Don\'t stop"'), "Don't stop");

  const parseColMatch = appSrc.match(/function parseHexColor\([\s\S]*?\n\}/);
  assert.ok(parseColMatch);
  const ctx2 = {};
  vm.runInNewContext(parseColMatch[0], ctx2);
  assert.deepEqual(Array.from(ctx2.parseHexColor('#0f0')), [0, 255, 0]);
  assert.deepEqual(Array.from(ctx2.parseHexColor('#ff0088')), [255, 0, 136]);
  assert.deepEqual(Array.from(ctx2.parseHexColor('linear-gradient(135deg,#2a0e5a,#090412)')), [42, 14, 90]);
  assert.deepEqual(Array.from(ctx2.parseHexColor('rgba(12, 34, 56, 0.8)')), [12, 34, 56]);

  const lutBlock = libsSrc.match(/const LUT_BASES=[\s\S]*?\}\)\)\];/);
  assert.ok(lutBlock);
  const ctx3 = {};
  vm.runInNewContext(lutBlock[0] + '\nglobalThis.LUTS=LUTS;', ctx3);
  assert.match(ctx3.LUTS.find(x => x.n === 'Purple Pro').f, /hue-rotate\(260deg\)/);
  assert.match(ctx3.LUTS.find(x => x.n === 'Arctic Pro').f, /hue-rotate\(192deg\)/);

  const dimsMatch = appSrc.match(/function getExportDims\(q\)\{[\s\S]*?\n\}/);
  const scaleMatch = appSrc.match(/function getExportScale\(q\)\{[^\n]+\}/);
  assert.ok(dimsMatch && scaleMatch);
  const ctx4 = { S: { w: 540, h: 960 } };
  vm.runInNewContext(dimsMatch[0] + '\n' + scaleMatch[0], ctx4);
  assert.deepEqual(ctx4.getExportDims('720p HD').w, 720);
  assert.deepEqual(ctx4.getExportDims('720p HD').h, 1280);
  assert.deepEqual(ctx4.getExportDims('1080p HD').w, 1080);
  assert.deepEqual(ctx4.getExportDims('1080p HD').h, 1920);
  assert.deepEqual(ctx4.getExportDims('4K UHD').w, 2160);
  assert.deepEqual(ctx4.getExportDims('4K UHD').h, 3840);
});

test('core bug fixes & accessibility invariants remain intact', () => {
  assert.equal(css.includes('font-size:10px'), false);
  assert.equal(html.includes('font-size:10px'), false);
  assert.match(appSrc, /clientWidth\|\|S\.w/); // #selBox pinch-zoom fix
  assert.match(appSrc, /createImageData\(ow,oh\)/); // true RGB split
  assert.match(appSrc, /monitorGain\.gain\.value=0/); // silent export
  assert.match(appSrc, /captureStream\(0\)/); // deterministic frame capture
  assert.match(appSrc, /pointercancel/); // clean gesture release
  assert.match(appSrc, /DEFAULT_WORKER_API='https:\/\/hzf-tv\.hs19113181\.workers\.dev\/api\/ai'/);
  assert.match(appSrc, /sourceOffset:0/);
  assert.doesNotMatch(html, /user-scalable=no/);
  assert.doesNotMatch(libsSrc, /AudioWide/);
  assert.doesNotMatch(html, /google@drive\.sync/);
});

test('live timeline previews, smoothness graphs, agent groups, full commands & Google/Agent Auth', () => {
  // 1. Live timeline previews & keyframe diamonds
  assert.match(appSrc, /function shapePreviewSvg\(/);
  assert.match(appSrc, /function buildClipPreviewHtml\(/);
  assert.match(appSrc, /function extractVideoThumb\(/);
  assert.match(appSrc, /clip-kf-dot/);
  assert.match(appSrc, /clip-film/);
  assert.match(appSrc, /clip-wave/);
  assert.match(css, /\.tl-lane\{height:46px\}/);

  // 2. Smoothness graph Cubic-Bezier solver math
  const bezierFn = appSrc.match(/function evalCubicBezier\([\s\S]*?\n\}/);
  assert.ok(bezierFn, 'evalCubicBezier must exist');
  const clampFn = 'const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));';
  const ctx = {};
  vm.runInNewContext(clampFn + '\n' + bezierFn[0], ctx);
  assert.equal(ctx.evalCubicBezier(0.42, 0, 0.58, 1, 0), 0);
  assert.equal(ctx.evalCubicBezier(0.42, 0, 0.58, 1, 1), 1);
  assert.ok(Math.abs(ctx.evalCubicBezier(0, 0, 1, 1, 0.35) - 0.35) < 1e-4);
  assert.ok(Math.abs(ctx.evalCubicBezier(0.42, 0, 0.58, 1, 0.5) - 0.5) < 1e-2);
  assert.ok(ctx.evalCubicBezier(0.42, 0, 1, 1, 0.5) < 0.5, 'ease-in should be slower at midpoint');
  assert.ok(ctx.evalCubicBezier(0, 0, 0.58, 1, 0.5) > 0.5, 'ease-out should be faster at midpoint');
  assert.ok(ctx.evalCubicBezier(0.34, 1.56, 0.64, 1, 0.7) > 1, 'overshoot should exceed 1');
  assert.match(html, /id="graphBtn"/);

  // 3. Providers grouped into free / free-limit / paid with freeLimit labels
  const libsCtx = {};
  vm.runInNewContext(libsSrc + '\nglobalThis.PROVIDERS=PROVIDERS;globalThis.CMD_DOCS=CMD_DOCS;globalThis.EASING_PRESETS=EASING_PRESETS;', libsCtx);
  assert.ok(libsCtx.EASING_PRESETS.length >= 10);
  assert.ok(libsCtx.PROVIDERS.length >= 45);
  const groups = { free: 0, 'free-limit': 0, paid: 0 };
  for (const p of libsCtx.PROVIDERS) {
    assert.ok(['free', 'free-limit', 'paid'].includes(p.billingGroup), `Invalid billingGroup for ${p.id}`);
    assert.ok(p.freeLimit && p.freeLimit.length > 0, `Missing freeLimit for ${p.id}`);
    groups[p.billingGroup]++;
  }
  assert.ok(groups.free >= 5, `Expected >=5 free agents, got ${groups.free}`);
  assert.ok(groups['free-limit'] >= 10, `Expected >=10 free-limit agents, got ${groups['free-limit']}`);
  assert.ok(groups.paid >= 5, `Expected >=5 paid agents, got ${groups.paid}`);

  // 4. Full categorized CMD_DOCS & new commands present in runCommands()
  assert.ok(libsCtx.CMD_DOCS.length >= 90, `Expected >=90 commands, got ${libsCtx.CMD_DOCS.length}`);
  for (const entry of libsCtx.CMD_DOCS) {
    assert.equal(entry.length, 3, `CMD_DOCS entry missing category: ${entry[0]}`);
  }
  for (const requiredCmd of [
    'easing smooth',
    'curve 0.22 1 0.36 1',
    'graph open',
    'agent tier free-limit',
    'agent select workers_llama4',
    'auth',
    'export srt',
    'fit',
    'new project "Reel 1"',
    'captions "First line | Second line"'
  ]) {
    assert.ok(libsCtx.CMD_DOCS.some(d => d[0] === requiredCmd), `Missing CMD_DOCS entry: ${requiredCmd}`);
  }
  assert.match(appSrc, /l\.startsWith\('easing '\)/);
  assert.match(appSrc, /l\.startsWith\('curve '\)/);
  assert.match(appSrc, /l\.startsWith\('agent tier '\)/);
  assert.match(appSrc, /l\.startsWith\('agent select '\)/);
  assert.match(appSrc, /l==='auth'/);
  assert.match(appSrc, /l==='fit'/);

  // 5. Real Google Identity Services Login + Agent Auth Manager + CSP
  assert.match(html, /id="authModal"/);
  assert.match(html, /id="googleAuthSetupBtn"/);
  assert.match(appSrc, /https:\/\/accounts\.google\.com\/gsi\/client/);
  assert.match(appSrc, /function decodeJwtPayload\(/);
  assert.match(appSrc, /function openAuthModal\(/);
  assert.match(workerSrc, /https:\/\/accounts\.google\.com/);
  assert.match(headersSrc, /https:\/\/accounts\.google\.com/);
  assert.doesNotMatch(appSrc, /name:'Studio V3\.1'/);
  assert.ok(!css.includes('font-size:10px'), 'Zero 10px font-size floor preserved');
});

test('models, browser ML, OAuth/Drive CSP, 3-tier cmd parser, presets, N+1, filmstrip/waveform & export', () => {
  // COOP & CSP
  assert.match(workerSrc, /Cross-Origin-Opener-Policy": "same-origin-allow-popups"/);
  assert.match(headersSrc, /Cross-Origin-Opener-Policy:\s*same-origin-allow-popups/);
  assert.match(workerSrc, /'wasm-unsafe-eval'/);
  assert.match(workerSrc, /https:\/\/apis\.google\.com/);
  assert.match(headersSrc, /'wasm-unsafe-eval'/);
  assert.match(headersSrc, /https:\/\/apis\.google\.com/);
  assert.match(swSrc, /jadoon-agency-studio/);
  assert.match(swSrc, /Stale-while-revalidate/i);

  // Late-2026 models & Browser ML registry
  for (const m of [
    'gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6-luna',
    'claude-fable-5-2', 'claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5',
    'gemini-4-carbon', 'gemini-4-neon', 'gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-omni-1.2-flash',
    'deepseek-flash', 'deepseek-v4-pro',
    'mistral-large-4', 'mistral-5-flash', 'Voxtral',
    'Grok 4.7',
    'onnx-community/whisper-large-v3-turbo', 'onnx-community/whisper-base',
    'timcsy/demucs-web', 'pq-yang/matanyone2'
  ]) {
    assert.ok(libsSrc.includes(m), `Missing model ID: ${m}`);
  }

  // Runtime test: levenshtein, normalizeCommandTier, matchPreset
  const levFn = appSrc.match(/function levenshtein\([\s\S]*?\n\}/);
  const verbsLine = appSrc.match(/const CMD_VERBS=[^\n]+;/);
  const synLine = appSrc.match(/const CMD_SYNONYMS=[^\n]+;/);
  const normFn = appSrc.match(/function normalizeCommandTier\([\s\S]*?\n\}/);
  const matchFn = appSrc.match(/function matchPreset\([\s\S]*?\n\}/);
  assert.ok(levFn && verbsLine && synLine && normFn && matchFn);
  const ctx = {};
  vm.runInNewContext([levFn[0], verbsLine[0], synLine[0], normFn[0], matchFn[0]].join('\n'), ctx);
  assert.equal(ctx.normalizeCommandTier('scal 120').cmd, 'scale 120');
  assert.equal(ctx.normalizeCommandTier('delte').cmd, 'delete');
  assert.equal(ctx.normalizeCommandTier('chorma #00ff00').cmd, 'chroma #00ff00');
  assert.equal(ctx.normalizeCommandTier('make the title bigger').cmd, 'scale 125');
  assert.equal(ctx.matchPreset([{n:'Glow Low'},{n:'Glow Mid'},{n:'Glow High'}], 'glow', 'Mid').n, 'Glow Mid');

  // Key structural fixes in app.js, index.html, styles.css
  assert.match(appSrc, /function ensureSpareTracks\(/);
  assert.match(appSrc, /function nextTrackNum\(/);
  assert.match(appSrc, /function generateVideoFilmstrip\(/);
  assert.match(appSrc, /function decodeAudioPeaks\(/);
  assert.match(appSrc, /function saveProjDebounced\(/);
  assert.match(appSrc, /const SEEK_DRIFT_SEC=/);
  assert.match(appSrc, /JaWebmMuxer/);
  assert.match(appSrc, /renderOfflineAudioMix/);
  assert.match(appSrc, /vp09\.00\.10\.08/);
  assert.match(appSrc, /compatibility mode/i);
  assert.match(appSrc, /google\.accounts\.oauth2\.initTokenClient/);
  assert.match(appSrc, /drive\.file/);
  assert.match(appSrc, /editing-open/);
  assert.doesNotMatch(appSrc, /text=\(await f\.text\(\)\)\.slice\(0,400\)/);
  assert.match(html, /id="editDragHandle"/);
  assert.match(html, /id="driveSyncBadge"/);
  assert.match(css, /\.editing-open/);
  assert.match(css, /100dvh/);
});

test('public release audit: zero old version traces, real compound/matte/stems/drive-PATCH/export-clock/LLM-fallback', () => {
  // Zero legacy branding or storage keys
  assert.doesNotMatch(html, /STUDIO V3\.2/i);
  assert.doesNotMatch(appSrc, /STUDIO V3\.2/i);
  assert.doesNotMatch(appSrc, /ja_v[0-9]_/);
  assert.doesNotMatch(css, /\.clip-pv\{/);
  assert.doesNotMatch(css, /\.clip-meta\{/);

  // Real export clock (no setPlay(true) race, proper clearTimeout)
  const expBlock = appSrc.slice(appSrc.indexOf('function exportWebm('), appSrc.indexOf('/* ====== GOOGLE LOGIN'));
  assert.match(expBlock, /clearTimeout\(expTimer\)/);
  assert.doesNotMatch(expBlock, /setPlay\(true\)/);

  // Real compound clip rendering in renderFrame()
  const rfBlock = appSrc.slice(appSrc.indexOf('function renderFrame('), appSrc.indexOf('function fmtTime('));
  assert.match(rfBlock, /c\.kind==='compound'/);
  assert.match(rfBlock, /_matteCache\.get\(c\.id\)/);

  // Real WAV stem encoding & IDB persistence
  assert.match(appSrc, /function audioBufferToWavBlob\(/);
  assert.match(appSrc, /IDB\.put\(sid,wav,'audio\/wav'/);

  // Real AI matting inference (not just pipeline load)
  assert.match(appSrc, /await seg\(rawIn\)/);
  assert.match(appSrc, /_matteCache\.set\(c\.id,outCv\)/);

  // Real Google Drive PATCH upsert + binary ref blob upload
  assert.match(appSrc, /method:fid\?'PATCH':'POST'/);
  assert.match(appSrc, /IDB\.get\('ref_'\+r\.id\)/);

  // Global pinned AI prompt bar + LLM fallback across all tabs
  assert.match(appSrc, /id="globalAiPrompt"/);
  assert.match(appSrc, /async function runLlmCommandFallback\(/);
});

test('Reference Groups, Skill Folders, AI Instructions & AI-chatbot command parsing', () => {
  assert.ok(html.includes('data-aitab="refs"'), 'index.html must expose References tab');
  assert.ok(css.includes('.ref-grp-card'), 'styles.css must style Reference Group cards');
  assert.ok(!css.includes('font-size:10px'), 'no 10px font sizes allowed');

  for (const c of ['ai refs', 'copy ai prompt', 'ref list', 'ref select', 'ref clear', 'ref save']) {
    assert.ok(libsSrc.includes(c), `libraries.js CMD_DOCS missing ${c}`);
  }

  assert.ok(appSrc.includes('ensureSub(g.name'), 'Drive sync must create per-group subfolders');
  assert.ok(appSrc.includes("'SKILL.md'"), 'Drive sync must save SKILL.md inside each group folder');
  assert.ok(appSrc.includes("'skill.json'"), 'Drive sync must save skill.json inside each group folder');
  assert.ok(appSrc.includes('saveWorkflowAsRefGroup'), 'Must support saving complete workflow as a Reference Group');
  assert.ok(appSrc.includes('buildFullAiInstructions'), 'Must build complete self-contained AI chatbot instructions');

  const splitStart = appSrc.indexOf('function splitCommands(raw){');
  const splitEnd = appSrc.indexOf('function levenshtein(a,b){');
  assert.ok(splitStart > 0 && splitEnd > splitStart, 'Could not slice splitCommands');
  const splitFn = new Function(appSrc.slice(splitStart, splitEnd) + '; return splitCommands;')();
  const parsed = splitFn([
    '```bash',
    '# Step 1: setup',
    '1. ratio 16:9',
    '- add text "Hello; World"',
    '// comment to ignore',
    '* add sfx whoosh',
    '```'
  ].join('\n'));
  assert.deepStrictEqual(parsed, ['ratio 16:9', 'add text "Hello; World"', 'add sfx whoosh']);
});

test('public release architecture: unified sound layer, N+1 dynamic rule, single Merge/Unmerge, phone Select mode & clean defaults', () => {
  // Unified sound layer (single sound track type, zero separate sfx track in defTracks)
  assert.match(appSrc, /type:'sound'/);
  assert.doesNotMatch(appSrc.slice(appSrc.indexOf('function defTracks('), appSrc.indexOf('function mkClip(')), /type:'sfx'|type:'audio'/);
  assert.match(appSrc, /function extractVideoAudio\(/);
  assert.match(appSrc, /function reattachVideoAudio\(/);

  // Single Group/Merge button + Unmerge support + Phone-only Select button
  assert.match(html, /id="groupMergeBtn"/);
  assert.doesNotMatch(html, /id="groupBtn"/);
  assert.doesNotMatch(html, /id="mergeBtn"/);
  assert.match(html, /id="selectModeBtn"[^>]*phone-only/);
  assert.match(appSrc, /function groupOrMergeSelected\(/);
  assert.match(appSrc, /function ungroupOrUnmergeSelected\(/);

  // Clean empty default project & zero agent tutorial junk
  assert.doesNotMatch(appSrc, /EXAMPLE_3D_TUTORIAL/);
  assert.doesNotMatch(appSrc, /grp_vox/);
  assert.doesNotMatch(appSrc, /load3dExBtn/);
  assert.match(appSrc, /function seedProject[\s\S]*?clips:\[\]/);

  // Zero native browser prompt() dialogs (Google GSI .prompt() is allowed)
  const nonGsiPrompts = appSrc.match(/(?<!\.id\.)prompt\(/g) || [];
  assert.equal(nonGsiPrompts.length, 0, 'Must use custom openConfirm() instead of native prompt()');

  // Zero old version traces
  assert.doesNotMatch(html, /STUDIO V1/i);
  assert.doesNotMatch(appSrc, /ja_v1_/);
  assert.doesNotMatch(swSrc, /jadoon-agency-v1/);

  // Performance invariants: lazy color wheel, parallel IDB hydration, cached timeline DOM map, fast splash
  assert.match(appSrc, /let _cwInited=false;/);
  assert.match(appSrc, /Promise\.all\(toLoad\.map/);
  assert.match(appSrc, /_tlClipEls=new Map\(\)/);
  assert.doesNotMatch(appSrc, /\},1150\);/);
});

test('pre-launch UX audit: active layer selection, visual feedback, keyframe scale/opacity, README badges', () => {
  const html = fs.readFileSync(path.join(process.cwd(), 'public/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(process.cwd(), 'public/styles.css'), 'utf8');
  const app = fs.readFileSync(path.join(process.cwd(), 'public/app.js'), 'utf8');
  const readme = fs.readFileSync(path.join(process.cwd(), 'README.md'), 'utf8');

  assert.match(html, /id="activeLayerPill"/, 'Active layer indicator pill missing in index.html');
  assert.match(css, /\.tl-hd\.active/, 'Active layer header style missing in styles.css');
  assert.match(css, /\.tl-lane\.active/, 'Active layer lane style missing in styles.css');
  assert.match(css, /\.active-layer-pill/, 'Active layer pill style missing in styles.css');

  assert.match(app, /function setActiveTrack\(/, 'setActiveTrack helper missing');
  assert.match(app, /function syncActiveLayerUI\(/, 'syncActiveLayerUI helper missing');
  assert.match(app, /querySelectorAll\('\.tl-hd'\)\.forEach/, 'tl-hd click handler missing');
  assert.match(app, /querySelectorAll\('\.tl-lane'\)\.forEach/, 'tl-lane click handler missing');
  assert.doesNotMatch(app, /track:'L1',kind:'shape'/, 'Hardcoded L1 in inspector shape grid');

  assert.doesNotMatch(app, /aSc\*=kfs;/, 'Keyframe scale multiplication bug still present');
  assert.match(app, /aSc=\(aSc\/baseSc\)\*kfs/, 'Keyframe scale replacement fix missing');
  assert.match(app, /\(\?:opacity\|op\)=/, 'Keyframe opacity parsing missing');

  assert.match(app, /Select a clip to duplicate/, 'dupBtn silent no-op not fixed');
  assert.match(app, /Nothing to undo/, 'undoBtn silent no-op not fixed');
  assert.match(app, /Select a clip to flip/, 'flipH/V silent no-op not fixed');
  assert.match(app, /Select a clip first to cut left/, 'doCutLeft silent no-op not fixed');

  assert.match(readme, /!\[Release\]\(https:\/\/img\.shields\.io/, 'README Release badge broken');
  assert.match(readme, /!\[License\]\(https:\/\/img\.shields\.io/, 'README License badge broken');
  assert.match(readme, /!\[Platforms\]\(https:\/\/img\.shields\.io/, 'README Platforms badge broken');
  const libs = fs.readFileSync(path.join(process.cwd(), 'public/libraries.js'), 'utf8');
  assert.match(app, /track select /, 'Jadoon AI track select command missing');
  assert.match(libs, /track select L2/, 'Jadoon AI dict missing track select');
  assert.match(libs, /opacity=80 at 1\.5s/, 'Jadoon AI dict missing keyframe opacity');
});
