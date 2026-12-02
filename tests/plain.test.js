// Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const P = require('../plain.js');

const words = n => Array.from({ length: n }, (_, i) => 'w' + i).join(' ');

test('requests stay near the size limit, never split a paragraph and never cross a chapter', () => {
  const chapters = [
    { title: 'Pages 1–10', paras: [words(900), words(900), words(100)] },
    { title: 'Pages 11–12', paras: [words(50)] }
  ];
  const b = P.batches(chapters, s => s);
  assert.deepStrictEqual(b.map(x => [x.c, x.part, x.of, x.paras.length]), [[0, 1, 2, 1], [0, 2, 2, 2], [1, 1, 1, 1]]);
});

test('superscript citation marks are taken out before the text goes to Google', () => {
  const b = P.batches([{ title: 'x', paras: ['Patency was 80%<sup>12</sup>.'] }], s => s.replace(/<sup>.*?<\/sup>/g, ''));
  assert.strictEqual(b[0].paras[0], 'Patency was 80%.');
});

test('the figures that must survive: decimals, percentages and values after = < >', () => {
  const f = P.figures('In 1,234 patients (n = 61), patency was 82.5% vs 70 % (p < 0.001; HR 0.45) in 2019, page 12.');
  for (const x of ['61', '82.5', '70', '0.001', '0.45']) assert.ok(f.includes(x), x);
  assert.ok(!f.includes('2019') && !f.includes('12'), 'years and page numbers are not checked');
});

test('a figure counts as kept only when the same number is there', () => {
  assert.deepStrictEqual(P.missing('HR 0.45, p = 0.03', 'The risk ratio was 0.45 and p was 0.03.'), []);
  assert.deepStrictEqual(P.missing('patency 82.5%', 'patency was 82.55 percent'), ['82.5']);
  assert.deepStrictEqual(P.missing('n = 1,234', 'one group of 1234 people'), []);
});

test('the prompt asks for a full translation and names figures left out before', () => {
  const t = P.prompt('BASIL', { part: 2, of: 3, paras: ['A.', 'B.'] }, ['0.45']);
  assert.ok(/not a summary/.test(t) && /part 2 of 3/.test(t) && /0\.45/.test(t) && /A\.\n\nB\./.test(t));
  assert.ok(!/earlier attempt/.test(P.prompt('BASIL', { part: 1, of: 1, paras: ['A.'] })));
});

test('markdown and preambles are taken out of the answer', () => {
  assert.deepStrictEqual(P.parse('Here is the plain-language version:\n\n## Results\n\n**Most** people got better.\n- One line\n\n'), ['Results', 'Most people got better. One line']);
});

test('the plain item: linked to its original, same chapters, opening note, and what it was made from', () => {
  const orig = { id: 'b1', title: 'Paper', src: { file: 'p.pdf', title: 'A Trial', url: 'https://doi.org/10.1/x' }, chapters: [{ title: 'Pages 1–10', paras: ['x'] }, { title: 'Pages 11–12', paras: ['y'] }] };
  const pb = P.build(orig, [{ c: 0, paras: ['one'] }, { c: 0, paras: ['two'] }, { c: 1, paras: ['three'] }], 'gemini-x');
  assert.strictEqual(pb.id, 'plain-b1');
  assert.strictEqual(pb.plainOf, 'b1');
  assert.ok(P.isPlain(pb));
  assert.deepStrictEqual(pb.chapters.map(c => c.title), ['Pages 1–10', 'Pages 11–12']);
  assert.deepStrictEqual(pb.chapters[0].paras.slice(1), ['one', 'two']);
  assert.ok(/plain-language version of “A Trial”/.test(pb.chapters[0].paras[0]));
  assert.strictEqual(pb.plain.from, P.sourceKey(orig));
  assert.strictEqual(pb.src.url, 'https://doi.org/10.1/x');
});

test('due: whole articles with no plain version or one made from an older text', () => {
  const a = { id: 'a', article: 'x', chapters: [{ paras: ['abc'] }] };
  const s = { id: 's', article: 'y', summary: true, chapters: [] };
  const n = { id: 'n', chapters: [{ paras: ['abc'] }] };
  const off = { id: 'o', article: 'z', noPlain: true, chapters: [] };
  assert.deepStrictEqual(P.due([a, s, n, off]), ['a']);
  const pa = P.build(a, [{ c: 0, paras: ['p'] }]);
  assert.deepStrictEqual(P.due([a, pa]), []);
  a.chapters[0].paras.push('more');
  assert.deepStrictEqual(P.due([a, pa]), ['a'], 'the original changed');
});
