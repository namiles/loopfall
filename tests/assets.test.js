// contracts/asset-manifest.md checks 1–5.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import manifest from '../assets/manifest.json' with { type: 'json' };

const root = new URL('../', import.meta.url);
const size = (f) => statSync(new URL(f, root)).size;
const list = (dir, re) => (existsSync(new URL(dir, root)) ? readdirSync(new URL(dir, root)).filter((f) => re.test(f)).map((f) => `${dir}${f}`) : []);
const shipped = [...list('assets/sprites/', /^[^.]/), ...list('assets/icons/', /^[^.]/), ...list('docs/', /\.(webp|png)$/)];
const files = manifest.assets.map((a) => a.file);

test('every shipped image has exactly one manifest entry, and every entry exists (check 1)', () => {
  for (const f of shipped) assert.equal(files.filter((x) => x === f).length, 1, f);
  for (const f of files) assert.ok(existsSync(new URL(f, root)), `missing ${f}`);
});

test('recorded bytes equal the size on disk (check 2)', () => {
  for (const a of manifest.assets) assert.equal(a.bytes, size(a.file), a.file);
});

test('provenance is complete, licence is original, AI-assisted entries record tool and prompt (check 3)', () => {
  const fields = ['tool', 'toolVersion', 'source', 'prompt', 'script', 'date', 'author', 'aiAssisted'];
  for (const a of manifest.assets) {
    for (const k of ['id', 'file', 'bytes', 'runtime', 'concept', 'alt', 'licence', 'provenance']) assert.ok(k in a, `${a.file}: ${k}`);
    for (const k of fields) assert.ok(k in a.provenance, `${a.file}: provenance.${k}`);
    assert.equal(a.licence, 'original', a.file);
    if (a.provenance.aiAssisted) assert.ok(a.provenance.tool && a.provenance.prompt, a.file);
  }
});

test('budgets hold (check 4)', () => {
  const b = manifest.budget;
  const code = ['index.html', 'style.css', 'main.js', 'data/levels.json', ...['engine', 'render', 'ui'].flatMap((d) => list(`${d}/`, /\.js$/))];
  const codeBytes = code.reduce((s, f) => s + size(f), 0);
  const runtimeArt = manifest.assets.filter((a) => a.runtime).reduce((s, a) => s + a.bytes, 0);
  assert.ok(codeBytes <= b.codeDataBytes, `code and data ${codeBytes} > ${b.codeDataBytes}`);
  assert.ok(runtimeArt <= b.runtimeArtBytes, `runtime art ${runtimeArt} > ${b.runtimeArtBytes}`);
  assert.ok(codeBytes + runtimeArt <= b.pageBytes, 'whole page over budget');
  // Any single sprite or sprite sheet (plan: ≤ 500 KB).
  for (const a of manifest.assets.filter((x) => x.file.startsWith('assets/sprites/'))) assert.ok(a.bytes <= b.sheetBytes, a.file);
  for (const a of manifest.assets.filter((x) => /card/.test(x.id))) assert.ok(a.bytes <= b.cardBytes, a.file);
  for (const a of manifest.assets.filter((x) => /screenshot/.test(x.id))) assert.ok(a.bytes <= b.screenshotBytes, a.file);
  const fonts = [...list('assets/', /\.(woff2?|ttf|otf)$/), ...list('assets/fonts/', /./)];
  assert.equal(fonts.length, b.fontBytes, 'no font files are shipped');
});

test('no SVG icon contains a technical value as text (check 5)', () => {
  for (const f of list('assets/icons/', /\.svg$/)) {
    const texts = [...readFileSync(new URL(f, root), 'utf8').matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]);
    for (const t of texts) assert.doesNotMatch(t, /\d|:|Mb|Gb|cost|priority/i, `${f}: "${t}"`);
  }
});

test('runtime sprites carry the layout data the illustrated board needs', () => {
  for (const a of manifest.assets.filter((x) => x.runtime && x.file.startsWith('assets/sprites/'))) {
    assert.ok(a.anchor && Number.isFinite(a.anchor.x) && Number.isFinite(a.anchor.y), `${a.file}: anchor`);
    assert.ok(a.size && a.size.width > 0 && a.size.height > 0, `${a.file}: size`);
  }
  const ids = new Set(manifest.assets.map((a) => a.id));
  for (const id of ['gatehouse-neutral', 'gatehouse-lantern', 'gatehouse-pennant', 'gatehouse-portcullis', 'beacon-idle', 'beacon-ignite',
    'bridge-forwarding', 'bridge-idle', 'bridge-snapping', 'island-round-large', 'island-long-large', 'island-craggy-large']) {
    assert.ok(ids.has(id), `missing sprite ${id}`);
  }
});
