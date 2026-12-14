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
  paper: '#F2EFE4', newsprint: '#E4E0D3', ink: '#1C1D1B', slate: '#52534F', cyan: '#5AB5AC',
  coral: '#D97E63', cobalt: '#3478C6', ochre: '#B68B38', steel: '#5B8BA0', navy: '#1D3C63'
};

test('palette defines the exact Swiss-80s tokens', () => {
  const palette = read('app/design/palette.css');
  for (const [name, hex] of Object.entries(tokens)) {
    assert.match(palette, new RegExp(`--${name}:\\s*${hex};`, 'i'), `--${name} should be ${hex}`);
  }
});

test('font stacks still resolve when the webfont variables are missing', () => {
  const palette = read('app/design/palette.css');
  for (const name of ['archivo', 'dm-sans', 'plex-mono']) assert.match(palette, new RegExp(`var\\(--font-${name}, [^)]+\\)`));
});

test('hex colours appear only in the palette', () => {
  for (const file of cssFiles('app').filter(file => !file.endsWith('palette.css'))) {
    const css = stripComments(read(file)).replace(/url\("[^"]*"\)/g, '');
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, `${file} uses a raw hex colour`);
  }
});

test('corners are square: border-radius at most 2px', () => {
  for (const file of cssFiles('app')) {
    for (const value of declarations(read(file), 'border-radius')) {
      assert.ok(['0', '0px', '2px', '50%'].includes(value), `${file}: border-radius ${value}`);
    }
  }
});

test('shadows are hard with zero blur', () => {
  const hard = /^(none|var\(--shadow-hard\)|-?[\d.]+(px|rem)? -?[\d.]+(px|rem)? 0 [^,]+)$/;
  for (const file of cssFiles('app')) {
    for (const value of declarations(read(file), 'box-shadow')) assert.match(value, hard, `${file}: box-shadow ${value}`);
  }
});

test('no gradients anywhere', () => {
  for (const file of cssFiles('app')) assert.doesNotMatch(read(file), /gradient\(/, file);
});

test('layout loads the three Google fonts', () => {
  const layout = read('app/layout.js');
  assert.match(layout, /from 'next\/font\/google'/);
  for (const part of ['Archivo(', 'DM_Sans(', 'IBM_Plex_Mono(', "['700', '800', '900']", "['400', '500', '700']",
    "['500', '600']", '--font-archivo', '--font-dm-sans', '--font-plex-mono', './design/stages.css']) {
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
