// Run with: node --test tests/domains.test.js
const test = require('node:test');
const assert = require('node:assert');
const D = require('../domains.js');
const Sh = require('../shelf.js');
const Sy = require('../sync.js');

const bk = (id, title, extra) => Object.assign({ id, title, added: +id.replace(/\D/g, '') || 1, chapters: [{ title: 'Pages 1–10', paras: ['Some text.'] }] }, extra || {});
const autoOf = (x, sh) => { const det = Sh.detect(x.b); if (!sh.single) det.n = x.n; return D.auto(x.b, det, null, sh.single ? '' : sh.title); };
const domView = (books, lib, dom) => D.view(Sh.view(books, lib || { folders: {}, items: {} }), dom || { items: {} }, autoOf);
const title = s => D.classify([{ text: s, weight: 5, max: 1 }]).d;

test('ten domains, and the IR book series has a domain for every chapter', () => {
  assert.strictEqual(D.DOMAINS.length, 10);
  const vols = { 'practice of ir': 36, 'physiology of intervention': 14, 'mechanics of ir': 8, 'imaging and anatomy': 9, 'periprocedural medicine': 8, 'evidence and judgment': 8 };
  for (const [v, n] of Object.entries(vols)) {
    assert.strictEqual(D.SERIES[v].length, n, v);
    for (const d of D.SERIES[v]) assert.ok(D.IDS.has(d), v + ': ' + d);
  }
});

test('series chapters go by the series table, by file name, even in a renamed folder', () => {
  const det = b => Sh.detect(b);
  const a = bk('a1', 'Practice of IR - Chapter 21 - Uterine artery embolization');
  assert.deepStrictEqual([D.auto(a, det(a)).d, D.auto(a, det(a)).how], ['gu', 'series']);
  const tips = bk('a2', 'Practice of IR - Chapter 1 - TIPS');
  assert.strictEqual(D.auto(tips, det(tips), null, 'My IR book').d, 'portal');
  const ch8 = bk('a3', 'Imaging and Anatomy - Chapter 8 - Chest, central veins and the spinal cord’s blood supply');
  assert.strictEqual(D.auto(ch8, det(ch8)).d, 'chest'); // the words alone lean to veins; the table decides
  const m8 = bk('a4', 'Mechanics of IR - Chapter 8 - Ablation energy');
  assert.strictEqual(D.auto(m8, det(m8)).d, 'tumor');
});

test('journal articles are filed by their title', () => {
  assert.strictEqual(title('Transjugular intrahepatic portosystemic shunt for refractory ascites: a randomized trial'), 'portal');
  assert.strictEqual(title('Y-90 radioembolization versus TACE for hepatocellular carcinoma'), 'tumor');
  assert.strictEqual(title('Splenic artery aneurysm embolization outcomes'), 'gi');
  assert.strictEqual(title('Percutaneous cholecystostomy in elderly patients with acute cholecystitis'), 'biliary');
  assert.strictEqual(title('Prostatic artery embolization for BPH'), 'gu');
  assert.strictEqual(title('Catheter-directed thrombolysis for submassive PE'), 'chest');
  assert.strictEqual(title('Endovascular repair of ruptured abdominal aortic aneurysm'), 'arterial');
  assert.strictEqual(title('IVC filter retrieval: a 10-year review'), 'venous');
  assert.strictEqual(title('Balloon angioplasty of AV fistula stenosis'), 'venous');
  assert.strictEqual(title('CT-guided abscess drainage: technique'), 'drainage');
  assert.strictEqual(title('Contrast-induced nephropathy after CT'), 'foundations');
  assert.strictEqual(title('Moby Dick'), '');
});

test('capital terms count only in capitals; plurals count', () => {
  assert.strictEqual(title('tips for beginners'), '');
  assert.strictEqual(title('Outcomes after TIPS'), 'portal');
  assert.strictEqual(title('Hepatic abscesses in children'), 'drainage');
  assert.strictEqual(title('Fibroid embolization: three cases'), 'gu');
});

test('the opening pages and the PDF details count when the file name says nothing', () => {
  const art = bk('p1', '1-s2.0-S1051044321000123-main', { src: { file: '1-s2.0-S1051044321000123-main.pdf', title: '', subject: 'Journal of Vascular and Interventional Radiology, 32 (2021) 400-410', keywords: 'prostatic artery embolization; benign prostatic hyperplasia' },
    chapters: [{ title: 'Pages 1–10', paras: ['Abstract', 'Purpose: To compare prostatic artery embolization with transurethral resection in men with lower urinary tract symptoms.', 'Materials and methods: 80 men with BPH…'] }] });
  const a = D.auto(art, Sh.detect(art));
  assert.strictEqual(a.d, 'gu');
  assert.strictEqual(a.how, 'words');
});

test('the Domains view: books first, then articles; a domain chosen by hand wins; Not sorted holds the rest', () => {
  const books = [
    bk('b1', 'Practice of IR - Chapter 1 - TIPS'), bk('b2', 'Practice of IR - Chapter 2 - BRTO'), bk('b3', 'Practice of IR - Chapter 9 - Chemoembolization'),
    bk('b4', 'Physiology of Intervention - Chapter 1 - Portal hypertension'), bk('b5', 'Physiology of Intervention - Chapter 2 - Ascites and hepatic encephalopathy'),
    bk('b6', 'Early TIPS in variceal bleeding'), bk('b7', 'Moby Dick'), bk('b8', 'A paper I want in Foundations about portal hypertension')
  ];
  const dom = { items: { b8: { d: 'foundations', t: 5 } } };
  const v = domView(books, null, dom);
  const portal = v.domains.find(d => d.id === 'portal');
  assert.deepStrictEqual(portal.groups.map(g => g.title), ['Physiology of Intervention', 'Practice of IR', 'Articles and other files']);
  assert.deepStrictEqual(portal.groups[1].items.map(x => [x.n, x.label]), [[1, 'TIPS'], [2, 'BRTO']]);
  assert.strictEqual(portal.count, 5);
  assert.strictEqual(v.where.get('b3'), 'tumor');
  assert.strictEqual(v.where.get('b8'), 'foundations');
  assert.strictEqual(v.domains.find(d => d.id === 'foundations').groups[0].items[0].how, 'hand');
  const none = v.domains[v.domains.length - 1];
  assert.deepStrictEqual([none.id, none.count, none.groups[0].items[0].label], ['', 1, 'Moby Dick']);
  // moved to Not sorted by hand, and an entry naming a domain this version doesn't know is ignored
  const v2 = domView(books, null, { items: { b6: { d: '', t: 1 }, b7: { d: 'neuro', t: 1 } } });
  assert.strictEqual(v2.where.get('b6'), '');
  assert.strictEqual(v2.where.get('b7'), '');
});

test('Google’s answer is read as a domain id', () => {
  assert.strictEqual(D.answer('venous'), 'venous');
  assert.strictEqual(D.answer('  Arterial\n'), 'arterial');
  assert.strictEqual(D.answer('none'), '');
  assert.strictEqual(D.answer('I am not sure'), null);
  const p = D.prompt(bk('x', 'Some article', { chapters: [{ title: 'Abstract', paras: ['Text.'] }] }), null);
  for (const d of D.DOMAINS) assert.ok(p.includes(d.id + ': ' + d.title));
});

// Drive sync of domain choices: the same fake appDataFolder as tests/sync.test.js.
function fakeDrive() {
  const files = new Map(); let n = 0;
  async function fetchImpl(url, opts = {}) {
    const u = new URL(url), m = opts.method || 'GET';
    const json = (o, status = 200) => ({ ok: status < 400, status, json: async () => o, headers: { get: () => null } });
    if (u.pathname === '/drive/v3/files' && m === 'GET') return json({ files: [...files.values()].map(f => ({ id: f.id, name: f.name, modifiedTime: f.mod, appProperties: f.props })) });
    const mm = u.pathname.match(/\/files\/([^/]+)$/);
    if (mm && m === 'GET') { const f = files.get(mm[1]); return f ? json(JSON.parse(f.body)) : json({ error: { message: 'nf' } }, 404); }
    if (mm && m === 'DELETE') { files.delete(mm[1]); return json({}, 204); }
    const b = opts.headers['Content-Type'].split('boundary=')[1];
    const parts = opts.body.split('--' + b).slice(1, -1).map(p => p.split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, ''));
    const meta = JSON.parse(parts[0]);
    let f;
    if (mm) { f = files.get(mm[1]); f.body = parts[1]; f.props = Object.assign({}, f.props, meta.appProperties); }
    else { f = { id: 'f' + (++n), name: meta.name, body: parts[1], props: meta.appProperties }; files.set(f.id, f); }
    f.mod = new Date(1e12 + n * 1000).toISOString();
    return json({ id: f.id, modifiedTime: f.mod, appProperties: f.props });
  }
  return { files, fetchImpl };
}
function device(books, dom) {
  const st = { books, positions: {}, tombs: {}, dom: dom || { items: {} } };
  st.store = {
    books: () => st.books, positions: () => st.positions, tombs: () => st.tombs,
    async putBook(b) { st.books = st.books.filter(x => x.id !== b.id).concat(b); },
    async dropBook(id) { st.books = st.books.filter(x => x.id !== id); },
    async markSynced(id, v) { const b = st.books.find(x => x.id === id); if (b) { b.synced = true; b.updated = v; } },
    setPositions(p) { st.positions = p; }, clearTombs(ids) { ids.forEach(id => delete st.tombs[id]); },
    domains: () => JSON.parse(JSON.stringify(st.dom)),
    async setDomains(d) { st.dom = d; }
  };
  return st;
}

test('a domain chosen on one device reaches the others; the newest choice wins; removed books take theirs along', async () => {
  const now = 1_800_000_000_000;
  const fd = fakeDrive(), drive = Sy.createDrive(() => 'tok', fd.fetchImpl);
  const art = { id: 'a1', title: 'Some article', added: 10, chapters: [{ title: 'p', paras: ['x'] }] };
  const laptop = device([art], { items: { a1: { d: 'venous', t: 100 } } }), phone = device([]);
  await Sy.runSync(drive, laptop.store, now);
  const r = await Sy.runSync(drive, phone.store, now);
  assert.ok(r.domains);
  assert.deepStrictEqual(phone.dom.items.a1, { d: 'venous', t: 100 });
  assert.ok([...fd.files.values()].some(f => f.name === Sy.DOMS));

  phone.dom.items.a1 = { d: 'chest', t: 200 }; // moved again on the phone
  await Sy.runSync(drive, phone.store, now);
  await Sy.runSync(drive, laptop.store, now);
  assert.strictEqual(laptop.dom.items.a1.d, 'chest');

  laptop.books = []; laptop.tombs = { a1: now - 5 }; delete laptop.dom.items.a1; // removed on the laptop
  await Sy.runSync(drive, laptop.store, now);
  await Sy.runSync(drive, phone.store, now);
  assert.deepStrictEqual(phone.books, []);
  assert.ok(!('a1' in phone.dom.items));
});

test('a device without domain folders leaves domains.json alone', async () => {
  const now = 1_800_000_000_000;
  const fd = fakeDrive(), drive = Sy.createDrive(() => 'tok', fd.fetchImpl);
  const art = { id: 'a1', title: 'Some article', added: 10, chapters: [{ title: 'p', paras: ['x'] }] };
  await Sy.runSync(drive, device([art], { items: { a1: { d: 'gu', t: 5 } } }).store, now);
  const before = [...fd.files.values()].find(f => f.name === Sy.DOMS).body;
  const old = device([art]); delete old.store.domains; delete old.store.setDomains;
  await Sy.runSync(drive, old.store, now);
  assert.strictEqual([...fd.files.values()].find(f => f.name === Sy.DOMS).body, before);
});
