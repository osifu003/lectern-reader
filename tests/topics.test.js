// Run with: node --test tests/topics.test.js
const test = require('node:test');
const assert = require('node:assert');
const T = require('../topics.js');
const Sh = require('../shelf.js');
const D = require('../domains.js');

// A chapter as Lectern imports the series' Markdown: the title line, then one section per "## N. Title" heading.
const chap = (title, heads) => [{ title, paras: ['Opening.'] }].concat(heads.map(h => ({ title: h, paras: ['Text of ' + h + '.'] })));
const book = (id, title, chapters) => ({ id, title, chapters });

test('every topic is filed in one of the ten domains, has a title, and lists parts', () => {
  const ids = new Set();
  for (const t of T.TOPICS) {
    assert.ok(D.IDS.has(t.domain), t.id + ' domain');
    assert.ok(t.title && t.items.length, t.id);
    assert.ok(!ids.has(t.id), 'duplicate ' + t.id); ids.add(t.id);
    for (const [vol, n, h] of t.items) {
      assert.ok(T.volumeOf(vol), t.id + ': ' + vol);
      assert.ok(Number.isInteger(n) && n > 0, t.id + ' chapter number');
      assert.ok(h == null || /^\d+\.\s/.test(h), t.id + ' heading ' + h);
    }
  }
});

test('the volumes of the series are recognised however the name is written', () => {
  assert.strictEqual(T.volumeOf('Practice of IR'), 'practice of ir');
  assert.strictEqual(T.volumeOf('practice-of-IR'), 'practice of ir');
  assert.strictEqual(T.volumeOf('The Evidence & Judgment'), 'evidence and judgment');
  assert.strictEqual(T.volumeOf('Kandarpa Handbook'), '');
  assert.ok(T.volumeOrder('practice of ir') < T.volumeOrder('evidence and judgment'));
  // the volume keys are the same names the domain folders use for the series
  for (const v of T.VOLUMES) assert.ok(D.SERIES[v.key], v.key);
});

test('the gastrostomy topic gathers sections from five volumes, and none is Physiology chapter 6', () => {
  const g = T.TOPICS.find(t => t.id === 'gtube');
  const vols = new Set(g.items.map(x => T.volumeOf(x[0])));
  assert.ok(vols.size >= 5);
  assert.deepStrictEqual(g.items[0], ['Practice of IR', 15]); // the procedure chapter itself comes first
  assert.ok(g.items.some(x => x[0] === 'Evidence and Judgment' && x[1] === 8 && /Gastrostomy and gastrojejunostomy/.test(x[2])));
  for (const t of T.TOPICS) for (const [vol, n] of t.items) assert.ok(!(T.volumeOf(vol) === 'physiology of intervention' && n === 6), t.id);
  assert.ok(T.matches(g, 'gj tube') && T.matches(g, 'G-tube') && T.matches(g, 'peg') && !T.matches(g, 'tips'));
});

test('a section can sit under more than one topic', () => {
  const where = T.TOPICS.filter(t => t.items.some(x => x[0] === 'Mechanics of IR' && x[1] === 7 && x[2] === '7. Drains in the bile ducts and the kidney')).map(t => t.id);
  assert.ok(where.includes('biliary') && where.includes('neph'), where.join());
});

test('locate finds a section by its title, and a heading that was read into the paragraph above it', () => {
  const ch = chap('Mechanics of IR, Chapter 7', ['7. Drains in the bile ducts and the kidney', '8. Enteral tubes: gastrostomy, jejunostomy and cecostomy']);
  assert.deepStrictEqual(T.locate(ch, '8. Enteral tubes: gastrostomy, jejunostomy and cecostomy'), { c: 2, p: 0, exact: true });
  assert.deepStrictEqual(T.locate(ch, '8. Enteral tubes: gastrostomy, jejunostomy & cecostomy [T]'), { c: 2, p: 0, exact: true });
  // "## 4. ..." right under a line of text, with no blank line between, joins that paragraph on import
  const merged = [{ title: '3. Tissue clocks', paras: ['Muscle dies first.', '[Sources used: IR14] ## 4. Collaterals decide whether an occlusion matters', 'The single most important fact...'] }];
  assert.deepStrictEqual(T.locate(merged, '4. Collaterals decide whether an occlusion matters'), { c: 0, p: 1, exact: false });
  // a heading tidied on the way in still matches by number and first word
  assert.deepStrictEqual(T.locate([{ title: '9 The track and the tube', paras: ['x'] }], '9. The track, the dislodged tube and what goes wrong'), { c: 0, p: 0, exact: true });
  assert.strictEqual(T.locate(ch, '12. Something else entirely'), null);
});

test('rows resolve against the chapters in the library, and say what is missing', () => {
  const books = [
    book('a', 'Practice of IR - Chapter 15 - Gastrostomy and enteral access', chap('Practice of IR, Chapter 15: Gastrostomy and enteral access', ['1. The consult'])),
    book('b', 'Mechanics of IR - Chapter 7 - Drainage catheters, tracts and enteral tubes', chap('Mechanics of IR, Chapter 7', ['8. Enteral tubes: gastrostomy, jejunostomy and cecostomy', '9. The track, the dislodged tube and what goes wrong'])),
    book('c', 'Evidence and Judgment - Chapter 8 - Nonvascular procedures', chap('Evidence and Judgment, Chapter 8', ['10. Taps, empyema', '11. Gastrostomy and gastrojejunostomy']))
  ];
  const idx = T.index(books.map(b => { const d = Sh.detect(b); return { vol: T.volumeOf(d.book), n: d.n, b }; }));
  const g = T.TOPICS.find(t => t.id === 'gtube'), rows = T.rows(g, idx);
  assert.strictEqual(rows.length, g.items.length);
  const at = (vol, n) => rows.filter(r => r.vol === vol && r.n === n);
  assert.deepStrictEqual(at('practice of ir', 15).map(r => [r.whole, r.b.id, r.c]), [[true, 'a', 0]]);
  assert.deepStrictEqual(at('mechanics of ir', 7).map(r => [r.b.id, r.c, r.found]), [['b', 1, true], ['b', 2, true]]);
  assert.deepStrictEqual(at('evidence and judgment', 8).map(r => [r.b.id, r.c]), [['c', 2]]);
  assert.ok(at('imaging and anatomy', 9).every(r => !r.have && r.b === null));
  const sum = T.summary(g, idx);
  assert.strictEqual(sum.have, 4); assert.strictEqual(sum.parts, g.items.length); assert.ok(sum.volumes >= 5);
});

test('the same chapter added twice: the copy with text wins', () => {
  const empty = book('x', 'Practice of IR - Chapter 1 - TIPS', []), full = book('y', 'Practice of IR - Chapter 1 - TIPS', chap('TIPS', ['1. The consult']));
  const idx = T.index([{ vol: 'practice of ir', n: 1, b: empty }, { vol: 'practice of ir', n: 1, b: full }]);
  assert.strictEqual(idx.get('practice of ir#1').id, 'y');
});
