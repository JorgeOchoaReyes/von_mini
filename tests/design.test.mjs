// How an app written in code looks (its own design or von mini's) and how it is held.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSpec } from '../src/spec/validate.ts';
import { htmlPatchSystem, htmlSystem, HTML_SYSTEM } from '../src/ai/prompts.ts';
import { asFullApp } from '../src/ai/requestRules.ts';
import { stylesFor } from '../src/ai/htmlSafety.ts';

const base = { name: 'Dash', emoji: '🏎️', accent: 'teal', description: '', code: 'A racing game', components: [{ type: 'input', id: 'x', label: 'X' }] };

test('an app of its own design is never told about von mini classes or variables', () => {
  const own = htmlSystem('own');
  assert.ok(!/\.vm-|--vm-/.test(own), own.split('\n').find((l) => /\.vm-|--vm-/.test(l)));
  assert.match(own, /data-scheme="dark"/);
  assert.equal(HTML_SYSTEM, own, 'the default is its own design');
});

test('an app in von mini style still gets the whole design system', () => {
  const vm = htmlSystem('vonmini');
  for (const cls of ['.vm-card', '.vm-btn-block', '.vm-tabs', '.vm-empty', '.vm-stat', '--vm-accent']) assert.ok(vm.includes(cls), cls);
});

test('the orientation shapes the layout rules', () => {
  assert.match(htmlSystem('own', 'landscape'), /LANDSCAPE/);
  assert.match(htmlSystem('own', 'auto'), /orientation: landscape/);
  assert.ok(!/LANDSCAPE/.test(htmlSystem('own', 'portrait')));
  const patch = htmlPatchSystem('vonmini', 'landscape');
  assert.match(patch, /output ONLY edit blocks/);
  assert.ok(!/Plan before you code/.test(patch) && /LANDSCAPE/.test(patch));
});

test('design and orientation survive validation; nonsense is dropped', () => {
  const spec = sanitizeSpec({ ...base, design: 'own', orientation: 'landscape' });
  assert.equal(spec.design, 'own');
  assert.equal(spec.orientation, 'landscape');
  const odd = sanitizeSpec({ ...base, design: 'fancy', orientation: 'portrait' });
  assert.equal(odd.design, undefined);
  assert.equal(odd.orientation, undefined, 'portrait is the default, so it is not stored');
});

test('a new code app designs itself, and is held sideways when that is how it is used', () => {
  assert.deepEqual([asFullApp('a racing game', base).design, asFullApp('a racing game', base).orientation], ['own', 'landscape']);
  assert.equal(asFullApp('a habit tracker', base).orientation, undefined);
  assert.equal(asFullApp('a quiz, in landscape mode please', base).orientation, 'landscape');
  assert.equal(asFullApp('a hug that keeps embracing you', base).orientation, undefined, 'whole words only');
  assert.equal(asFullApp('a racing game', { ...base, orientation: 'auto' }).orientation, 'auto', 'the design’s own choice wins');
  assert.equal(asFullApp('x', { ...base, design: 'vonmini' }).design, 'vonmini');
});

test('the code decides which styles it runs with, so a restyle in progress never looks broken', () => {
  const themed = '<div class="vm-card"><button class="vm-btn vm-btn-block">Go</button></div>';
  const own = '<style>:root{--accent:#e85d3a}.card{border-radius:16px}</style><div class="card">Hi</div>';
  assert.equal(stylesFor(undefined, own), 'vonmini', 'apps from before the choice keep the theme');
  assert.equal(stylesFor('own', themed), 'vonmini', 'still the themed code while its new look is written');
  assert.equal(stylesFor('own', own), 'own');
  assert.equal(stylesFor('vonmini', own), 'own', 'own code until the themed version arrives');
  assert.equal(stylesFor('vonmini', themed), 'vonmini');
});
