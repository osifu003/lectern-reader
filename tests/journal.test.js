// Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const J = require('../journal.js');
const A = require('../articles.js');

// A Europe PMC result in the shape its REST API returns (resultType=core).
const epmc = (o) => Object.assign({
  pmid: '33308526', doi: '10.1016/j.tvir.2020.100696',
  title: 'Current Debates Regarding Optimal Patient Evaluation and Procedural Technique for Prostatic Artery Embolization.',
  authorString: 'Powell T, Bhatia S, Ayyagari R, Smith J.', pubYear: '2020', pageInfo: '100696', isOpenAccess: 'N',
  firstPublicationDate: '2020-11-21',
  journalInfo: { volume: '23', issue: '4', journal: { title: 'Techniques in vascular and interventional radiology', isoabbreviation: 'Tech Vasc Interv Radiol', issn: '1089-2516', essn: '1557-9808' } },
  abstractText: 'There are active debates surrounding <i>patient evaluation</i> and procedural techniques of prostate artery embolization.'
}, o);

test('the search is limited to the journal and keeps what was typed safe', () => {
  const u = new URL(J.epmcUrl('radial access'));
  const q = u.searchParams.get('query');
  assert.match(q, /^\(JOURNAL:"Tech Vasc Interv Radiol" OR ISSN:"1089-2516" OR ISSN:"1557-9808"\) AND \(radial access\)$/);
  assert.strictEqual(u.searchParams.get('resultType'), 'core');
  assert.strictEqual(u.searchParams.get('cursorMark'), '*');
  assert.strictEqual(u.searchParams.get('sort'), null, 'typed words are best match first');
  assert.strictEqual(new URL(J.epmcUrl('')).searchParams.get('sort'), 'P_PDATE_D desc', 'nothing typed: newest first');
  assert.strictEqual(J.terms('TIPS) OR ISSN:"x'), 'TIPS OR ISSN x');
  assert.strictEqual(J.terms('“balloon occlusion” BRTO'), '"balloon occlusion" BRTO');
  assert.strictEqual(J.terms('   '), '');
});

test('a Europe PMC answer becomes results, and papers from other journals are left out', () => {
  const other = epmc({ doi: '10.3348/jksr.2025.0055', pmid: '41669730', journalInfo: { journal: { title: 'Journal of the Korean Society of Radiology', isoabbreviation: 'J Korean Soc Radiol', issn: '1738-2637' } } });
  const res = J.epmcParse({ hitCount: 41, nextCursorMark: 'AoE', request: { cursorMark: '*' }, resultList: { result: [epmc(), other] } });
  assert.strictEqual(res.hits.length, 1);
  assert.strictEqual(res.total, 41);
  assert.strictEqual(res.next, '', 'fewer than a page: no more');
  const h = res.hits[0];
  assert.strictEqual(h.title, 'Current Debates Regarding Optimal Patient Evaluation and Procedural Technique for Prostatic Artery Embolization');
  assert.strictEqual(h.authors, 'Powell T, Bhatia S, Ayyagari R, et al.');
  assert.strictEqual(h.year, 2020);
  assert.strictEqual(J.where(h), 'Vol 23, issue 4 · 2020');
  assert.ok(!/<i>/.test(h.abstract));
  const full = J.epmcParse({ hitCount: 900, nextCursorMark: 'AoE', request: { cursorMark: '*' }, resultList: { result: Array.from({ length: 20 }, (_, i) => epmc({ pmid: String(10000000 + i) })) } });
  assert.strictEqual(full.next, 'AoE');
  assert.deepStrictEqual(J.epmcParse(null), { hits: [], total: 0, next: '' });
});

test('PubMed answers the search when Europe PMC does not', () => {
  const u = new URL(J.pubmedSearchUrl('coil', 20));
  assert.strictEqual(u.searchParams.get('term'), '"Tech Vasc Interv Radiol"[ta] AND (coil)');
  assert.strictEqual(u.searchParams.get('retstart'), '20');
  assert.deepStrictEqual(J.pubmedIds({ esearchresult: { count: '120', idlist: ['30545507', 'x'] } }), { ids: ['30545507'], total: 120 });
  const hits = J.pubmedParse({ result: { uids: ['30545507'], 30545507: {
    title: 'How to "Get Out of Trouble" During Prostatic Artery Embolization.', authors: [{ name: 'Isaacson AJ' }, { name: 'Piechowiak RL' }],
    source: 'Tech Vasc Interv Radiol', pubdate: '2018 Sep', volume: '21', issue: '3', pages: '181-192', sortpubdate: '2018/09/01 00:00',
    articleids: [{ idtype: 'pubmed', value: '30545507' }, { idtype: 'doi', value: '10.1053/j.tvir.2018.07.010' }] } } }, ['30545507', '1']);
  assert.strictEqual(hits.length, 1);
  assert.strictEqual(hits[0].doi, '10.1053/j.tvir.2018.07.010');
  assert.strictEqual(hits[0].year, 2018);
  assert.strictEqual(hits[0].abstract, '');
});

test('a chosen paper is a valid library article, and the same paper is found again by DOI', () => {
  const h = J.epmcParse({ resultList: { result: [epmc()] } }).hits[0];
  const a = A.clean(J.toArticle(h, 'aTEST1', 'gu', 1000));
  assert.ok(a);
  assert.strictEqual(a.from, 'lectern');
  assert.strictEqual(a.domain, 'gu'); assert.strictEqual(a.dt, 1000);
  assert.strictEqual(a.journal, 'Tech Vasc Interv Radiol');
  assert.strictEqual(a.url, 'https://doi.org/10.1016/j.tvir.2020.100696');
  assert.strictEqual(A.findSame({ aTEST1: a }, { doi: '10.1016/J.TVIR.2020.100696' }).id, 'aTEST1');
  // Without an abstract, the journal stays empty so Lectern looks the abstract up later.
  const bare = A.clean(J.toArticle(Object.assign({}, h, { abstract: '' }), 'aTEST2', '', 1000));
  assert.strictEqual(bare.journal, ''); assert.strictEqual(bare.dt, 0);
  // Its summary item reads the abstract.
  const s = A.summaryBook(a);
  assert.ok(s.summary);
  assert.strictEqual(s.chapters[1].title, 'Abstract');
  // A PDF with the journal's DOI printed on it joins this article (the same rule a drop anywhere uses).
  const ref = A.findRef('Tech Vasc Interv Radiol 23 (2020) 100696\nhttps://doi.org/10.1016/j.tvir.2020.100696\n… doi.org/10.1016/j.tvir.2020.100696');
  assert.strictEqual(ref.doi, '10.1016/j.tvir.2020.100696');
  assert.ok(J.samePaper(a, ref));
  assert.ok(!J.samePaper(a, { doi: '10.1016/j.tvir.2021.100700', pmid: '' }));
  assert.ok(J.samePaper(a, { doi: '', pmid: '' }), 'no DOI in the PDF: taken as the paper it was added for');
});

test('the PDF page goes through the library sign-in only when one is given', () => {
  const h = { doi: '10.1053/j.tvir.2018.07.010', pmid: '30545507' };
  assert.strictEqual(J.pdfPage(h, ''), 'https://doi.org/10.1053/j.tvir.2018.07.010');
  assert.strictEqual(J.pdfPage(h, 'https://login.proxy.example.edu/login?url='), 'https://login.proxy.example.edu/login?url=https://doi.org/10.1053/j.tvir.2018.07.010');
  assert.strictEqual(J.pdfPage(h, 'javascript:alert(1)//'), 'https://doi.org/10.1053/j.tvir.2018.07.010');
  assert.strictEqual(J.cleanProxy('http://insecure.example.edu/login?url='), '');
  assert.strictEqual(J.pdfPage({ pmid: '30545507', doi: '' }, ''), 'https://pubmed.ncbi.nlm.nih.gov/30545507/');
});
