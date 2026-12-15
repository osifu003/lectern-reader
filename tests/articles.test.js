// Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const A = require('../articles.js');
const S = require('../sync.js');
const seed = require('../atlas-seed.js');

const art = (id, o) => A.clean(Object.assign({ id, t: 10, title: 'Paper ' + id, doi: '10.1000/' + id, domain: '', dt: 0, slot: '', st: 0 }, o));

test('every one of the atlas papers comes in, each in a domain folder', () => {
  const items = A.seedItems(seed);
  assert.strictEqual(Object.keys(items).length, 44);
  for (const a of Object.values(items)) {
    assert.ok(a.domain, a.id + ' has a domain');
    assert.strictEqual(a.from, 'atlas');
    assert.strictEqual(a.t, A.SEED_T);
  }
  const basil = items['seed-16325694'];
  assert.strictEqual(basil.slot, 'btk-clti');
  assert.strictEqual(basil.domain, 'arterial');
  assert.strictEqual(items['seed-5079f0b99d'].domain, 'biliary');
});

test('details, domain and slot each keep their own newest change', () => {
  const l = art('x', { t: 50, takeaway: 'mine', domain: 'venous', dt: 60, slot: 'dvt', st: 5 });
  const r = art('x', { t: 40, takeaway: 'theirs', domain: 'chest', dt: 30, slot: 'pe', st: 70 });
  const m = A.merge({ x: l }, { x: r });
  const w = m.items.x;
  assert.strictEqual(w.takeaway, 'mine');
  assert.strictEqual(w.domain, 'venous');
  assert.strictEqual(w.slot, 'pe');
  assert.ok(m.remoteChanged && m.localChanged);
});

test('a removal wins only over older changes, and is kept so the paper never comes back by itself', () => {
  const live = art('x', { t: 10, domain: 'gu', dt: 100 });
  assert.ok(!A.merge({ x: live }, { x: { id: 'x', t: 50, gone: true } }).items.x.gone, 'a later domain move keeps it');
  const m = A.merge({ x: art('x', { t: 10 }) }, { x: { id: 'x', t: 50, gone: true } });
  assert.ok(m.items.x.gone);
  assert.ok(A.merge({ x: { id: 'x', t: 1, gone: true } }, {}).items.x.gone, 'old removals stay');
});

test('nothing to write when both sides agree', () => {
  const x = art('x');
  const m = A.merge({ x }, JSON.parse(JSON.stringify({ x })));
  assert.ok(!m.remoteChanged && !m.localChanged);
});

test('untrusted entries are cleaned: no unsafe links, unknown domains or PDF names', () => {
  const a = A.clean({ id: 'p1', title: 'T', url: 'javascript:alert(1)', domain: 'nowhere', pdf: { file: '../x.pdf' }, verifiedAt: 'http://x' });
  assert.strictEqual(a.url, ''); assert.strictEqual(a.domain, ''); assert.ok(!a.pdf); assert.ok(!a.verifiedAt);
  assert.strictEqual(A.clean({ id: 'bad id!', title: 'T' }), null);
  assert.strictEqual(A.clean({ id: 'p2' }), null, 'nothing to name it by');
});

test('the paper’s own DOI: the one repeated on its pages, not a reference', () => {
  const text = 'J Vasc Interv Radiol. doi: 10.1016/j.jvir.2020.01.001\nIntro ... see 10.1056/NEJMoa1234567 ...\nPage 2 10.1016/j.jvir.2020.01.001';
  assert.strictEqual(A.findRef(text).doi, '10.1016/j.jvir.2020.01.001');
  assert.strictEqual(A.findRef('PMID: 16325694').pmid, '16325694');
  assert.strictEqual(A.findRef('no reference here').doi, '');
});

test('only a PDF on its own with a DOI or PMID counts as a journal article', () => {
  const b = { id: 'b1', src: { file: 'paper.pdf' }, chapters: [{ title: 'Pages 1–10', paras: ['https://doi.org/10.1148/radiol.2019190001 Radiology'] }] };
  assert.strictEqual(A.isArticle(b, true).doi, '10.1148/radiol.2019190001');
  assert.strictEqual(A.isArticle(b, false), null, 'a chapter in a book folder');
  assert.strictEqual(A.isArticle(Object.assign({}, b, { src: { file: 'ch.md' } }), true), null, 'not a PDF');
  assert.strictEqual(A.isArticle(Object.assign({}, b, { notArticle: true }), true), null, 'taken out by hand');
});

test('the atlas’s own saved papers and removals come in once, never over a later change', () => {
  const items = A.seedItems(seed);
  const file = { atlas: 1, units: {
    'ashclare.evidence.v1#papers': { v: JSON.stringify([
      { id: 'p-mine', slot: 'tips', title: 'Early TIPS', doi: '10.1056/NEJMoa0910', by: 'you', added: '2026-11-30' },
      Object.assign({}, seed.find(p => p.id === 'seed-16325694'), { takeaway: 'edited in the atlas', edited: true })
    ]), t: 5 },
    'ashclare.evidence.v1#hidden': { v: JSON.stringify(['seed-5079f0b99d']), t: 5 } } };
  const saved = A.atlasSaved(file);
  const changed = A.addFromAtlas(items, null, saved);
  assert.deepStrictEqual(changed.sort(), ['p-mine', 'seed-16325694', 'seed-5079f0b99d'].sort());
  assert.strictEqual(items['p-mine'].domain, 'portal');
  assert.strictEqual(items['seed-16325694'].takeaway, 'edited in the atlas');
  assert.ok(items['seed-5079f0b99d'].gone);
  assert.deepStrictEqual(A.addFromAtlas(items, A.seedItems(seed), saved), [], 'nothing changes the second time');
  items['p-mine'] = Object.assign({}, items['p-mine'], { domain: 'gi', dt: A.SEED_T + 99 });
  A.addFromAtlas(items, null, saved);
  assert.strictEqual(items['p-mine'].domain, 'gi', 'a move made since stays');
});

test('plan: summaries for new papers, removals both ways, a full copy replaces the summary', () => {
  const items = { a: art('a'), b: art('b'), c: art('c'), g: { id: 'g', t: 9, gone: true } };
  const books = [
    { id: 'art-b', article: 'b', summary: true }, { id: 'b-full', article: 'b' },
    { id: 'art-g', article: 'g', summary: true }
  ];
  const p = A.plan(books, items, new Set(['c']));
  assert.deepStrictEqual(p.create, ['a']);
  assert.deepStrictEqual(p.gone, ['c'], 'removed on this device');
  assert.deepStrictEqual(p.drop, ['art-g'], 'removed elsewhere');
  assert.deepStrictEqual(p.summaries, ['art-b']);
});

test('a summary reads the study, the result and the takeaway', () => {
  const b = A.summaryBook(A.seedItems(seed)['seed-16325694']);
  assert.strictEqual(b.id, 'art-seed-16325694');
  assert.ok(b.summary);
  const text = b.chapters[0].paras.join(' ');
  assert.ok(/Design: RCT/.test(text) && /Result\./.test(text) && /Why it matters\./.test(text));
  assert.strictEqual(b.src.url, 'https://pubmed.ncbi.nlm.nih.gov/16325694/');
});

test('Europe PMC answer gives the details', () => {
  const j = { resultList: { result: [{ title: 'A <i>trial</i>.', authorString: 'A B, C D, E F, G H.', journalInfo: { journal: { isoabbreviation: 'Radiology' } }, pubYear: '2021', pmid: '12345678', doi: '10.1148/x', abstractText: '<h4>Purpose</h4>To test.' }] } };
  const r = A.fromEuropePmc(j);
  assert.strictEqual(r.title, 'A trial');
  assert.strictEqual(r.authors, 'A B, C D, E F, et al.');
  assert.strictEqual(r.journal, 'Radiology');
  assert.strictEqual(r.year, 2021);
  assert.strictEqual(r.abstract, 'Purpose To test.');
});

// A Drive app data folder in memory.
function fakeDrive(files) {
  let n = 0;
  const calls = [];
  return {
    files, calls,
    async list() { return Object.values(files).map(f => ({ id: f.id, name: f.name, appProperties: f.props })); },
    async read(id) { return JSON.parse(JSON.stringify(files[id].data)); },
    async write(id, name, data, props) { id = id || 'f' + (++n); files[id] = { id, name: files[id] ? files[id].name : name, data: JSON.parse(JSON.stringify(data)), props }; calls.push(['write', name]); return { id }; },
    async upload(id, name, blob, type, props) { id = id || 'f' + (++n); files[id] = { id, name, blob, props }; calls.push(['upload', name]); return { id }; },
    async remove(id) { delete files[id]; calls.push(['remove', id]); }
  };
}
function fakeStore(items, pending) {
  const st = { items, pending: pending || [], got: null, atlas: null };
  return Object.assign(st, {
    articles: () => ({ items: JSON.parse(JSON.stringify(st.items)) }),
    async setArticles(x) { st.items = x; },
    async pendingPdfs() { return st.pending; },
    async pdfDone(id) { st.pending = st.pending.filter(p => p.id !== id); },
    async fromAtlas(saved) { st.atlas = saved; A.addFromAtlas(st.items, null, saved); }
  });
}

test('sync: writes the shared library, sends a PDF added here, reads the atlas’s file without writing it', async () => {
  const atlasFile = { atlas: 1, units: { 'ashclare.evidence.v1#papers': { v: JSON.stringify([{ id: 'p-atlas', slot: 'pe', title: 'PEITHO', doi: '10.1056/NEJMoa1302097' }]), t: 1 } } };
  const drive = fakeDrive({ at: { id: 'at', name: 'ashclare-atlas-state.json', data: atlasFile } });
  const store = fakeStore({ mine: art('mine', { from: 'lectern' }) }, [{ id: 'mine', blob: { size: 1234 }, name: 'paper.pdf' }]);
  const result = {};
  await S.syncArticles(drive, store, await drive.list(), result, 1000);
  const shared = Object.values(drive.files).find(f => f.name === 'ir-articles.json');
  assert.ok(shared, 'shared library written');
  assert.strictEqual(shared.data.format, 'ir-articles');
  assert.ok(shared.data.items['p-atlas'], 'the atlas paper is in it');
  assert.strictEqual(shared.data.items['p-atlas'].domain, 'chest');
  assert.deepStrictEqual(shared.data.items.mine.pdf, { file: 'ir-article-mine.pdf', name: 'paper.pdf', size: 1234, type: 'application/pdf' });
  assert.ok(Object.values(drive.files).some(f => f.name === 'ir-article-mine.pdf'));
  assert.deepStrictEqual(store.pending, []);
  assert.deepStrictEqual(drive.files.at.data, atlasFile, 'the atlas file is untouched');
  assert.ok(result.pdfs.mine);
});

test('sync: an article removed in the other app is removed here, with its PDF', async () => {
  const drive = fakeDrive({
    s: { id: 's', name: 'ir-articles.json', data: { format: 'ir-articles', v: 1, items: { x: { id: 'x', t: 500, gone: true } } } },
    p: { id: 'p', name: 'ir-article-x.pdf', props: { article: 'x' } }
  });
  const store = fakeStore({ x: art('x', { t: 100 }) });
  const result = {};
  await S.syncArticles(drive, store, await drive.list(), result, 1000);
  assert.ok(store.items.x.gone);
  assert.ok(!drive.files.p, 'PDF removed');
  assert.deepStrictEqual(result.pdfs, {});
});

test('sync: an older shared file that is not the article library is left alone', async () => {
  const drive = fakeDrive({ s: { id: 's', name: 'ir-articles.json', data: { something: 'else' } } });
  const store = fakeStore({ x: art('x') });
  await S.syncArticles(drive, store, await drive.list(), {}, 1000);
  assert.strictEqual(drive.files.s.data.format, 'ir-articles');
  assert.ok(drive.files.s.data.items.x);
});

test('papers added on his ask come in once, from Lectern, filed by slot, ready to match his PDF', () => {
  const lib = require('../library-seed.js');
  const items = A.seedItems(seed);
  const add = A.librarySeedItems(lib);
  const a = add.a26169756;
  assert.ok(a, 'the caval penetration review is there');
  assert.strictEqual(a.from, 'lectern');
  assert.strictEqual(a.domain, 'venous');
  assert.strictEqual(a.slot, 'ivc-filter');
  assert.strictEqual(a.t, Date.parse('2026-12-03T12:00:00Z'));
  assert.ok(/Caval penetration is a frequent/.test(a.abstract));
  assert.deepStrictEqual(A.addFromAtlas(items, add, null), lib.map(p => p.id), 'every paper comes in');
  assert.deepStrictEqual(A.addFromAtlas(items, A.librarySeedItems(lib), null), [], 'only once');
  for (const p of lib) {
    const x = add[p.id];
    assert.ok(x && x.from === 'lectern' && x.domain && x.abstract.length > 200 && x.pmid && x.doi, p.id);
    if (p.slot) assert.strictEqual(x.domain, A.SLOT_DOMAIN[p.slot], p.id + ' is filed by its slot');
    else assert.strictEqual(x.domain, p.domain, p.id + ' is filed in the folder it names');
    if ((p.tags || []).includes('guideline')) assert.ok(/^Summary of the abstract/.test(x.abstract) && /^https:\/\//.test(p.verifiedAt), p.id + ' says its abstract is a summary');
    assert.strictEqual(x.id, 'a' + x.pmid, 'the id is the PMID, so it is never reused');
    assert.ok(!Object.values(A.seedItems(seed)).some(s => s.pmid === x.pmid || (s.doi && s.doi.toLowerCase() === x.doi.toLowerCase())), p.id + ' is not already an atlas paper');
  }
  assert.ok(/8-year follow-up is also in your library/.test(add.a9459643.design) && /2-year results are also in your library/.test(add.a16009794.design), 'the two PREPIC reports point to each other');
  assert.strictEqual(A.findSame(items, { doi: '10.1161/CIRCULATIONAHA.115.016468' }).id, 'a26169756', 'his PDF finds it by DOI');
  const ids = lib.map(p => p.id);
  assert.strictEqual(new Set(ids).size, ids.length, 'no paper twice');
  assert.strictEqual(add.a27184363.domain, 'biliary', 'a guideline with no slot goes in the folder it names');
  assert.strictEqual(add.a42223385.domain, 'gu', 'a guideline with a slot goes by its slot');
  items.a26169756 = { id: 'a26169756', t: Date.now(), gone: true };
  assert.deepStrictEqual(A.addFromAtlas(items, A.librarySeedItems(lib), null), [], 'removed stays removed');
  const b = A.summaryBook(add.a26169756);
  assert.ok(b.chapters.some(c => c.title === 'Abstract'));
});
