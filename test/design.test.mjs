import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { stageCutout, cutouts } from '../app/design/posters.js';

const root = new URL('..', import.meta.url).pathname;
const read = path => readFileSync(join(root, path), 'utf8');
const cssFiles = dir => readdirSync(join(root, dir), { withFileTypes: true }).flatMap(entry =>
  entry.isDirectory() ? cssFiles(join(dir, entry.name)) : entry.name.endsWith('.css') ? [join(dir, entry.name)] : []);
const stripComments = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const declarations = (css, property) => [...stripComments(css).matchAll(new RegExp(`(?<![\\w-])${property}\\s*:\\s*([^;}]+)`, 'g'))]
  .map(match => match[1].trim());

const tokens = {
  parchment: '#FEFFFC', 'paper-white': '#FFFFFF', linen: '#F9FAF7', 'ink-black': '#171717', graphite: '#2C2C2C',
  charcoal: '#444141', ash: '#646464', 'fog-grey': '#B4B8B4', mist: '#DEE2DE', twilight: '#282834', dusk: '#1F1F29',
  signal: '#41A1CF', cerulean: '#0081C0'
};

test('palette defines the exact literary-journal tokens', () => {
  const palette = read('app/design/palette.css');
  for (const [name, hex] of Object.entries(tokens)) {
    assert.match(palette, new RegExp(`--${name}:\\s*${hex};`, 'i'), `--${name} should be ${hex}`);
  }
});

test('palette defines the radius scale: buttons 8px, cards 14px, surfaces 24px, pills 50px', () => {
  const palette = read('app/design/palette.css');
  for (const [name, value] of [['chip', '4px'], ['button', '8px'], ['card', '14px'], ['surface', '24px'], ['pill', '50px']]) {
    assert.match(palette, new RegExp(`--r-${name}:\\s*${value};`));
  }
});

test('both themes define every role', () => {
  const palette = stripComments(read('app/design/palette.css'));
  const light = palette.slice(palette.indexOf(':root.theme-light'));
  for (const role of ['wave-1', 'wave-4', 'canvas', 'card', 'raised', 'overlay', 'line', 'ink', 'head', 'muted', 'accent', 'fill', 'on-fill', 'glass']) {
    assert.match(palette, new RegExp(`--${role}:`), `dark --${role}`);
    assert.match(light, new RegExp(`--${role}:`), `light --${role}`);
  }
});

test('font stacks still resolve when the webfont variables are missing', () => {
  const palette = read('app/design/palette.css');
  for (const name of ['pixel', 'sans']) assert.match(palette, new RegExp(`var\\(--font-${name}, [^)]+\\)`));
});

test('raw colours appear only in the palette', () => {
  for (const file of cssFiles('app').filter(file => !file.endsWith('palette.css'))) {
    const css = stripComments(read(file)).replace(/url\("[^"]*"\)/g, '');
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, `${file} uses a raw hex colour`);
    assert.doesNotMatch(css, /rgba?\(|hsla?\(/i, `${file} uses a raw rgb or hsl colour`);
  }
});

test('corners come from the radius scale', () => {
  const allowed = /^((0|50%|var\(--r-(chip|button|card|glass|surface|pill)\))\s*)+$/;
  for (const file of cssFiles('app')) {
    for (const value of declarations(read(file), 'border-radius')) assert.match(value, allowed, `${file}: border-radius ${value}`);
  }
});

test('shadows come from the palette tokens or are zero-blur inset rings', () => {
  const allowed = /^(none|var\(--shadow-(soft|lift|hard|glass)\)|inset 0 0 0 [\d.]+px var\(--[\w-]+\))$/;
  for (const file of cssFiles('app').filter(file => !file.endsWith('palette.css'))) {
    for (const value of declarations(read(file), 'box-shadow')) assert.match(value, allowed, `${file}: box-shadow ${value}`);
  }
});

test('palette shadows stay soft and subtle', () => {
  for (const value of declarations(read('app/design/palette.css'), '--shadow-(?:soft|lift)')) {
    const alpha = Number(value.match(/rgba\([^)]*,\s*([\d.]+)\)/)[1]);
    assert.ok(alpha <= .45, `shadow ${value} is too heavy`);
  }
});

test('no gradients in CSS', () => {
  for (const file of cssFiles('app')) assert.doesNotMatch(read(file), /gradient\(/, file);
});

test('layout loads the pixel font and Inter from Google fonts', () => {
  const layout = read('app/layout.js');
  assert.match(layout, /from 'next\/font\/google'/);
  for (const part of ['Pixelify_Sans(', 'Inter(', '--font-pixel', '--font-sans', './design/stages.css']) {
    assert.ok(layout.includes(part), `layout.js should include ${part}`);
  }
});

test('stages.css defines stages A to D', () => {
  const stages = read('app/design/stages.css');
  for (const stage of ['a', 'b', 'c', 'd']) assert.match(stages, new RegExp(`\\.stage-${stage}\\b`));
  assert.match(stages, /height:\s*8px/);
  assert.match(stages, /gap:\s*6px/);
});

test('stageCutout returns null until a file is set', () => {
  for (const stage of ['a', 'b', 'c', 'd']) assert.equal(cutouts[stage].src, null);
  assert.equal(stageCutout('a'), null);
  assert.equal(stageCutout('z'), null);
});

test('poster folders exist for every stage', () => {
  for (const dir of ['conference', 'watercooler', 'rooftop', 'blinds']) {
    assert.ok(existsSync(join(root, 'public/posters', dir)), `public/posters/${dir}`);
  }
});

test('backdrop layers sit behind the page and stop for reduced motion', () => {
  const css = read('app/style.css');
  assert.match(css, /\.chroma-waves \{[^}]*z-index: -3/);
  assert.match(css, /\.cursor-wave \{[^}]*z-index: -2[^}]*pointer-events: none/);
  assert.match(css, /\.pixel-field \{[^}]*z-index: -1/);
  assert.match(css, /\.px-float, \.px-sway, \.px-twinkle \{ animation: none; \}/);
  assert.match(css, /\.px-rise \{ display: none; \}/);
});
