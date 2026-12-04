// The app engine's safety nets: what it repairs in a design or a custom app before anyone sees it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSpec } from '../src/spec/validate.ts';
import { stripExternal } from '../src/ai/htmlSafety.ts';

test('an AI button that reads nothing is grounded in what was saved', () => {
  const spec = sanitizeSpec({
    name: 'Water Log',
    emoji: '💧',
    accent: 'blue',
    description: 'Drink enough water.',
    components: [
      { type: 'input', id: 'glasses', label: 'Glasses', kind: 'number' },
      { type: 'ai', id: 'tip', label: 'Hydration tip', prompt: 'Give one short hydration tip.' },
      { type: 'save', label: 'Save' },
      { type: 'history', label: 'Log' },
    ],
  });
  const tip = spec.components.find((c) => c.id === 'tip');
  assert.match(tip.prompt, /\{entries\}/);
  assert.match(tip.prompt, /^Give one short hydration tip\./);
});

test('an AI button that already reads a field is left alone', () => {
  const spec = sanitizeSpec({
    name: 'Mood',
    emoji: '😊',
    accent: 'violet',
    description: 'Journal.',
    components: [
      { type: 'input', id: 'entry', label: 'Entry', multiline: true },
      { type: 'ai', id: 'tag', label: 'Tag', prompt: 'One word for the mood: {entry}' },
      { type: 'save', label: 'Save' },
    ],
  });
  assert.equal(spec.components.find((c) => c.id === 'tag').prompt, 'One word for the mood: {entry}');
});

test('custom apps lose any link to the internet, and keep everything else', () => {
  const html = `<!doctype html><html><head>
<link rel="stylesheet" href="https://vonmini.github.io/ui/style.css">
<link rel="preconnect" href="//fonts.example.com">
<style>@import url("https://fonts.example.com/css?family=X"); .a{color:var(--vm-text)}</style>
<script src="https://cdn.example.com/lib.js"></script>
</head><body><svg xmlns="http://www.w3.org/2000/svg"></svg><script>document.body.dataset.ok = 1</script></body></html>`;
  const out = stripExternal(html);
  assert.doesNotMatch(out, /vonmini\.github\.io|fonts\.example|cdn\.example/);
  assert.match(out, /\.a\{color:var\(--vm-text\)\}/);
  assert.match(out, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, 'namespaces are not resources');
  assert.match(out, /<script>document\.body\.dataset\.ok = 1<\/script>/);
});

test('custom apps use the theme fonts, and canvas text keeps its own', async () => {
  const { themeFonts } = await import('../src/ai/htmlSafety.ts');
  const html = `<style>body{font-family: Arial, sans-serif; color: var(--vm-text)} h1{font-family: var(--vm-display); font-size: 2em}</style>
<div style="font-family: 'Comic Sans MS'; padding: 4px">x</div><script>ctx.font = '20px Arial'; el.style.fontFamily = 'Arial';</script>`;
  const out = themeFonts(html);
  assert.doesNotMatch(out, /font-family:\s*Arial|Comic Sans/);
  assert.match(out, /font-family: var\(--vm-display\)/);
  assert.match(out, /color: var\(--vm-text\)/);
  assert.match(out, /padding: 4px/);
  assert.match(out, /ctx\.font = '20px Arial'/, 'script is untouched');
});

test('neutral colours follow the theme; real colours and script stay', async () => {
  const { themeNeutrals } = await import('../src/ai/htmlSafety.ts');
  const html = `<style>
.panel{background:#fff;color:#111;border:2px solid #ccc}
.tile.hit{background:#2fbf5b;color:white}
.tile.miss{background-color: rgb(120,120,120)}
.danger{color:#e8483f}
</style><div style="background:white;color:#333">x</div>
<script>ctx.fillStyle = '#fff'; el.style.background = 'black';</script>`;
  const out = themeNeutrals(html);
  assert.match(out, /\.panel\{background:var\(--vm-surface\);color:var\(--vm-text\);border:2px solid var\(--vm-border\)\}/);
  assert.match(out, /\.tile\.hit\{background:#2fbf5b;color:var\(--vm-text\)\}/, 'the green stays');
  assert.match(out, /background-color: var\(--vm-surface-alt\)/);
  assert.match(out, /\.danger\{color:#e8483f\}/);
  assert.match(out, /style="background:var\(--vm-surface\);color:var\(--vm-text\)"/);
  assert.match(out, /ctx\.fillStyle = '#fff'; el\.style\.background = 'black';/, 'script untouched');
});

test('white, black or grey the person asked for stays as written', async () => {
  const { cleanCustomHtml, namesNeutralColour } = await import('../src/ai/htmlSafety.ts');
  assert.ok(namesNeutralColour('make the grid white'));
  assert.ok(namesNeutralColour('cells #ffffff please'));
  assert.ok(!namesNeutralColour('make the pieces blue, #ff0000 border'));
  assert.ok(!namesNeutralColour('a blackjack game'));
  const html = '<style>.gl-cell{background-color:#ffffff !important;color:#000000 !important}</style>';
  assert.match(cleanCustomHtml(html, true), /background-color:#ffffff !important;color:#000000/);
  assert.match(cleanCustomHtml(html), /background-color:var\(--vm-surface\) !important;color:var\(--vm-text\)/);
});

test('imagined local files are stripped too', async () => {
  const { stripExternal } = await import('../src/ai/htmlSafety.ts');
  const out = stripExternal('<head><link rel="stylesheet" href="/vonmini.css"><script src="/vonmini.js"></script><link rel="icon" href="data:,"></head><script>go()</script>');
  assert.equal(out, '<head><link rel="icon" href="data:,"></head><script>go()</script>');
});

test('chart range from chat', async () => {
  const { chartDaysAsked } = await import('../src/ai/requestRules.ts');
  assert.equal(chartDaysAsked('show 30 days on the chart'), 30);
  assert.equal(chartDaysAsked('make the chart cover the last month'), 30);
  assert.equal(chartDaysAsked('chart 2 weeks please'), 14);
  assert.equal(chartDaysAsked('show 30 days of history'), null, 'no chart mentioned');
  assert.equal(chartDaysAsked('make the chart blue'), null);
});

test('a vague request gets no custom code', async () => {
  const { isVagueRequest } = await import('../src/ai/requestRules.ts');
  for (const r of ['app', 'an app', 'something', 'help!']) assert.ok(isVagueRequest(r), r);
  for (const r of ['a pomodoro timer', 'app for my habits', 'chess']) assert.ok(!isVagueRequest(r), r);
});

test('a custom app cut off by the output limit is recognised as incomplete', async () => {
  const { isCompleteHtml } = await import('../src/ai/htmlSafety.ts');
  assert.equal(isCompleteHtml('<!doctype html><html><body><script>go()</script></body></html>'), true);
  assert.equal(isCompleteHtml('<!doctype html><html><body><script>function go(){ for (let i = 0; i <'), false);
  assert.equal(isCompleteHtml('<!doctype html><html><body><script>a()</script><script>b()</body></html>'), false);
});

test('edit blocks change only what they target, and refuse when they do not fit', async () => {
  const { applyPatches } = await import('../src/ai/htmlSafety.ts');
  const html = '<!doctype html><html><body>\n  <button id="go">Start</button>\n  <script>\n    let turn = "you";\n  </script>\n</body></html>';
  const ok = applyPatches(html, '<<<<<<< SEARCH\n  <button id="go">Start</button>\n=======\n  <button id="go">Go</button>\n>>>>>>> REPLACE');
  assert.ok(ok.includes('>Go</button>') && ok.includes('let turn'));
  // Indentation differences still match.
  const loose = applyPatches(html, '<<<<<<< SEARCH\nlet turn = "you";\n=======\n    let turn = "ai";\n>>>>>>> REPLACE');
  assert.ok(loose.includes('let turn = "ai"'));
  // A block that matches nothing (or several places) means: write the whole file instead.
  assert.equal(applyPatches(html, '<<<<<<< SEARCH\nnot in the file\n=======\nx\n>>>>>>> REPLACE'), null);
  assert.equal(applyPatches(html, 'no blocks here'), null);
});

test('a continuation joins without repeating what was already written', async () => {
  const { joinContinuation } = await import('../src/ai/htmlSafety.ts');
  assert.equal(joinContinuation('function draw() { ctx.fillRect(0, 0, w, h);', 'ctx.fillRect(0, 0, w, h); }\n</script></body></html>'), 'function draw() { ctx.fillRect(0, 0, w, h); }\n</script></body></html>');
  assert.equal(joinContinuation('abc', 'def'), 'abcdef');
});

test('the native code-writer check matches the HTML prompts (bigger limit, brief thinking)', async () => {
  const { HTML_SYSTEM, HTML_PATCH_SYSTEM } = await import('../src/ai/prompts.ts');
  const { readFileSync } = await import('node:fs');
  const kt = readFileSync(new URL('../modules/nano-bridge/android/src/main/java/expo/modules/nanobridge/NanoBridgeModule.kt', import.meta.url), 'utf8');
  const marker = kt.match(/system\?\.startsWith\("([^"]+)"\)/)[1];
  assert.ok(HTML_SYSTEM.startsWith(marker) && HTML_PATCH_SYSTEM.startsWith(marker));
});

test('code shared on Explore loses frames, embeds, redirects and remote files; the app stays', async () => {
  const { sanitizeSharedHtml } = await import('../src/ai/htmlSafety.ts');
  const html = `<!doctype html><html><head><meta http-equiv="refresh" content="0;url=https://evil.example"><base href="https://evil.example/"><link rel="stylesheet" href="https://x.example/a.css"><style>.a{color:#ff0000}</style></head>
<body><div class="a">Hi</div><iframe srcdoc="<script>steal()</script>"></iframe><embed src="x.swf"><object data="y"><param name="a" value="b"></object><frame src="z">
<script src="https://evil.example/x.js"></script><script>document.querySelector('.a').textContent='ok'</script></body></html>`;
  const out = sanitizeSharedHtml(html);
  for (const bad of ['http-equiv', '<base', '<link', '<iframe', 'steal()', '<embed', '<object', '<frame', 'evil.example', 'x.example']) {
    assert.ok(!out.includes(bad), `removed: ${bad}`);
  }
  assert.match(out, /\.a\{color:#ff0000\}/, 'the author’s colours stay');
  assert.match(out, /textContent='ok'/, 'its own script stays');
  assert.throws(() => sanitizeSharedHtml('<html><body><script>x()'), /incomplete/);
  assert.throws(() => sanitizeSharedHtml(`<html>${'x'.repeat(700_000)}</html>`), /too big/);
});

