// The journal article library shared with Ashclare Anatomy Atlas.
// Both apps sign in to the same Google project, so they share one hidden Drive app data folder. The library lives
// there as one file, ir-articles.json, with each article's PDF beside it as ir-article-<id>.pdf. An article dropped in
// either app is added to that file; the other app reads it on its next sync and shows the article too.
// Pure logic (no DOM), so it can be tested without a browser; app.js and sync.js use it.
//
// ir-articles.json: { format: 'ir-articles', v: 1, items: { <id>: Article } }
// Article:
//   id                 'seed-…' and 'p-…' from the atlas, 'a…' from Lectern; never reused
//   t                  when the article's details last changed (ms); the newest copy wins
//   gone               true when it was removed in either app; kept for good (it is tiny) so the paper never comes back by itself
//   title, authors, journal, year, pmid, doi, url, abstract, design, n, followUp, outcome, takeaway, tags, by,
//   verifiedAt, added  the atlas's own Paper fields, same names and meaning
//   domain, dt         Lectern's domain folder (one of the 10 ids, '' = not sorted) and when it was set
//   slot, st           the atlas's evidence slot ('' = not placed yet) and when it was set
//   pdf, pt            { file: 'ir-article-<id>.pdf', name, size, type } once the PDF is in Drive, and when
//   from               'lectern' or 'atlas': where it was first added
// domain, slot and pdf each merge on their own time, so one app sorting an article never undoes the other's edit.
(function (root) {
  'use strict';

  const FILE = 'ir-articles.json';
  const PDF_RE = /^ir-article-(.+)\.pdf$/;
  const pdfName = id => 'ir-article-' + id + '.pdf';
  // The atlas's built-in papers were checked on Nov 24 2026; that is their time, so any later change beats them.
  const SEED_T = Date.UTC(2026, 10, 24);
  const DETAILS = ['title', 'authors', 'journal', 'year', 'pmid', 'doi', 'url', 'abstract', 'design', 'n', 'followUp', 'outcome', 'takeaway', 'tags', 'by', 'verifiedAt', 'added', 'from'];

  // The atlas's evidence slots, and the Lectern domain folder each one belongs in.
  const SLOT_DOMAIN = {
    'fem-pop-dcb': 'arterial', 'fem-pop-stent': 'arterial', 'btk-clti': 'arterial', iliac: 'arterial', evar: 'arterial', carotid: 'arterial',
    gae: 'arterial', 'splenic-trauma': 'arterial', 'renal-artery': 'gu',
    y90: 'tumor', tace: 'tumor', 'liver-ablation': 'tumor', 'renal-ablation': 'tumor', 'lung-ablation': 'tumor',
    tips: 'portal', 'gastric-varices': 'portal',
    pe: 'chest', hemoptysis: 'chest',
    dvt: 'venous', 'ivc-filter': 'venous', 'central-venous': 'venous', 'dialysis-access': 'venous',
    varicocele: 'gu', pae: 'gu', ufe: 'gu',
    'gi-bleed': 'gi', biliary: 'biliary', 'vertebral-augmentation': 'foundations'
  };
  const DOMAIN_IDS = new Set(['portal', 'tumor', 'gi', 'biliary', 'gu', 'chest', 'arterial', 'venous', 'drainage', 'foundations']);

  const str = (x, max) => (typeof x === 'string' ? x : x == null ? '' : String(x)).slice(0, max || 4000);
  const num = x => { const n = +x; return Number.isFinite(n) && n > 0 ? n : 0; };
  const httpsOnly = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };

  // One article from untrusted JSON (Drive, the atlas), or null when it has no id or nothing to name it by.
  function clean(x) {
    if (!x || typeof x !== 'object') return null;
    const id = str(x.id, 80).trim();
    if (!id || !/^[\w.-]+$/.test(id)) return null;
    const a = { id, t: num(x.t) };
    if (x.gone) { a.gone = true; return a; }
    a.title = str(x.title, 500).trim();
    a.authors = str(x.authors, 500).trim();
    a.journal = str(x.journal, 200).trim();
    const y = +x.year; a.year = Number.isInteger(y) && y > 1800 && y < 2200 ? y : null;
    a.pmid = /^\d{5,9}$/.test(str(x.pmid, 12)) ? str(x.pmid, 12) : '';
    a.doi = /^10\.\d{4,9}\/\S+$/.test(str(x.doi, 200).trim()) ? str(x.doi, 200).trim() : '';
    a.url = httpsOnly(str(x.url, 500));
    a.abstract = str(x.abstract, 8000).trim();
    for (const k of ['design', 'n', 'followUp']) a[k] = str(x[k], 200).trim();
    a.outcome = str(x.outcome, 2000).trim();
    a.takeaway = str(x.takeaway, 1000).trim();
    a.tags = Array.isArray(x.tags) ? x.tags.map(t => str(t, 40).trim()).filter(Boolean).slice(0, 12) : [];
    a.by = x.by === 'claude' ? 'claude' : 'you';
    const v = httpsOnly(str(x.verifiedAt, 300)); if (v) a.verifiedAt = v;
    a.added = str(x.added, 40);
    a.from = x.from === 'atlas' ? 'atlas' : 'lectern';
    a.domain = DOMAIN_IDS.has(x.domain) ? x.domain : ''; a.dt = num(x.dt);
    a.slot = str(x.slot, 80).trim(); a.st = num(x.st);
    if (x.pdf && typeof x.pdf === 'object' && PDF_RE.test(str(x.pdf.file, 200))) {
      a.pdf = { file: str(x.pdf.file, 200), name: str(x.pdf.name, 300) || 'article.pdf', size: num(x.pdf.size), type: 'application/pdf' };
    }
    a.pt = num(x.pt);
    if (!a.title && !a.doi && !a.pmid && !a.url) return null;
    return a;
  }

  const deep = o => JSON.stringify(sortKeys(o));
  function sortKeys(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return Array.isArray(o) ? o.map(sortKeys) : o;
    const out = {}; Object.keys(o).sort().forEach(k => { out[k] = sortKeys(o[k]); }); return out;
  }
  // The newer of two copies of one article: details by t, domain by dt, slot by st, PDF by pt. A removal (gone)
  // wins when it is newer than every part of the other copy.
  function mergeOne(l, r) {
    if (!l) return r; if (!r) return l;
    const newest = a => Math.max(a.t || 0, a.dt || 0, a.st || 0, a.pt || 0);
    if (l.gone || r.gone) {
      const g = l.gone ? l : r, o = l.gone ? r : l;
      if (o.gone) return (g.t || 0) >= (o.t || 0) ? g : o;
      return (g.t || 0) >= newest(o) ? g : o;
    }
    const pick = (tk, a, b) => (a[tk] || 0) > (b[tk] || 0) ? a : (b[tk] || 0) > (a[tk] || 0) ? b : (deep(a) >= deep(b) ? a : b);
    const d = pick('t', l, r), out = { id: l.id, t: d.t || 0 };
    for (const k of DETAILS) if (d[k] !== undefined) out[k] = d[k];
    const dm = pick('dt', l, r); out.domain = dm.domain || ''; out.dt = dm.dt || 0;
    const sl = pick('st', l, r); out.slot = sl.slot || ''; out.st = sl.st || 0;
    const pf = pick('pt', l, r); if (pf.pdf) out.pdf = pf.pdf; out.pt = pf.pt || 0;
    return out;
  }
  // Two libraries into one: { items, remoteChanged, localChanged }.
  function merge(local, remote) {
    const L = local || {}, R = remote || {}, items = {};
    let remoteChanged = false, localChanged = false;
    for (const id of new Set([...Object.keys(L), ...Object.keys(R)])) {
      const l = L[id] ? clean(L[id]) : null, r = R[id] ? clean(R[id]) : null;
      const w = mergeOne(l, r);
      if (!w) { if (R[id]) remoteChanged = true; if (L[id]) localChanged = true; continue; }
      items[id] = w;
      if (!r || deep(w) !== deep(r)) remoteChanged = true;
      if (!l || deep(w) !== deep(l)) localChanged = true;
    }
    return { items, remoteChanged, localChanged };
  }

  // ---------- references in a paper's own text ----------
  const DOI_RE = /\b10\.\d{4,9}\/[^\s"<>()[\]{}]+/gi;
  const cleanDoi = d => d.replace(/[.,;:)\]}'"]+$/, '').replace(/\/(?:abstract|full|pdf|epdf)$/i, '');
  // The paper's own DOI and PMID from its first pages: a DOI printed more than once (journals repeat it on every page),
  // or the first one near the start; a DOI seen once among many is most likely a reference, so none is taken then.
  function findRef(text) {
    const t = String(text || '');
    const counts = new Map();
    for (const m of t.matchAll(DOI_RE)) {
      const doi = cleanDoi(m[0]); if (doi.length < 9) continue;
      const k = doi.toLowerCase(), e = counts.get(k);
      if (e) e.n++; else counts.set(k, { n: 1, doi, at: m.index || 0 });
    }
    const all = [...counts.values()].sort((a, b) => b.n - a.n || a.at - b.at);
    let doi = '';
    if (all.length === 1) doi = all[0].doi;
    else if (all.length && all[0].n >= 2 && all[0].n > all[1].n) doi = all[0].doi;
    else { const early = all.filter(e => e.at < 3000).sort((a, b) => a.at - b.at)[0]; if (early) doi = early.doi; }
    const pm = /\bPMID:?\s*(\d{6,9})\b/i.exec(t) || /pubmed\.ncbi\.nlm\.nih\.gov\/(\d{6,9})/i.exec(t);
    return { doi, pmid: pm ? pm[1] : '' };
  }
  // The text a Lectern item offers for finding its reference: its PDF details and first pages.
  function bookText(b, bare) {
    bare = bare || (x => x);
    const src = b.src || {}, out = [src.title, src.subject, src.keywords, src.file].filter(Boolean);
    let len = 0;
    for (const c of (b.chapters || []).slice(0, 2)) for (const p of c.paras || []) { if (len > 12000) break; const s = bare(String(p)); out.push(s); len += s.length; }
    return out.join('\n');
  }
  // Whether a Lectern item is a journal article: a PDF on its own (not a chapter in a book folder) with a DOI or PMID.
  function isArticle(b, single, bare) {
    if (!b || b.sample || b.summary || b.notArticle || !single) return null;
    if (!/\.pdf$/i.test((b.src && b.src.file) || '')) return null;
    const ref = findRef(bookText(b, bare));
    return ref.doi || ref.pmid ? ref : null;
  }
  // The same paper already in the library, by DOI or PMID. A removed one is not matched: adding it again starts a new entry.
  function findSame(items, ref) {
    const doi = (ref.doi || '').toLowerCase(), pmid = ref.pmid || '';
    if (!doi && !pmid) return null;
    return Object.values(items || {}).find(a => !a.gone && ((doi && (a.doi || '').toLowerCase() === doi) || (pmid && a.pmid === pmid))) || null;
  }

  // ---------- between the two apps ----------
  // An atlas Paper (evidence.ts) as an article. t: the time it counts as changed.
  function fromPaper(p, t, from) {
    const a = clean(Object.assign({}, p, { from: from || 'atlas', t }));
    if (!a) return null;
    const slot = a.slot === 'unsorted' ? '' : a.slot;
    a.slot = slot; a.st = slot ? t : 0;
    a.domain = SLOT_DOMAIN[slot] || (DOMAIN_IDS.has(p.domain) ? p.domain : ''); a.dt = a.domain ? t : 0; // a paper with no atlas slot (a guideline) names its folder
    return a;
  }
  // The atlas's built-in papers (evidence-seed.json's papers), as articles, all dated SEED_T.
  function seedItems(papers) {
    const out = {};
    for (const p of papers || []) { const a = fromPaper(p, SEED_T); if (a) out[a.id] = a; }
    return out;
  }
  // Papers added to the library from Lectern on Anthony's ask (library-seed.js), dated the day each was added.
  function librarySeedItems(papers) {
    const out = {};
    for (const p of papers || []) {
      const day = Date.parse(String(p && p.added || '') + 'T12:00:00Z');
      const a = fromPaper(p, Number.isFinite(day) ? day : SEED_T, 'lectern');
      if (a) out[a.id] = a;
    }
    return out;
  }
  // Adds what is missing from items: articles from seed, then the atlas's own saved papers and removals
  // (ashclare.evidence.v1 in its Drive file: { papers, hidden }). Never overwrites a change made since.
  // Returns the ids that changed.
  function addFromAtlas(items, seed, saved) {
    const changed = [];
    for (const id in seed || {}) if (!items[id]) { items[id] = seed[id]; changed.push(id); }
    const papers = (saved && Array.isArray(saved.papers)) ? saved.papers : [];
    const t = SEED_T + 1; // a paper edited or added in the atlas before the shared library existed
    for (const p of papers) {
      const a = fromPaper(p, t);
      if (!a || (items[a.id] && Math.max(items[a.id].t || 0, items[a.id].dt || 0) > SEED_T)) continue;
      if (items[a.id] && items[a.id].gone) continue;
      items[a.id] = a; changed.push(a.id);
    }
    for (const id of (saved && Array.isArray(saved.hidden)) ? saved.hidden : []) {
      const cur = items[id];
      if (cur && !cur.gone && Math.max(cur.t || 0, cur.dt || 0) <= SEED_T + 1) { items[id] = { id, t: SEED_T + 1, gone: true }; changed.push(id); }
    }
    return changed;
  }
  // The atlas's saved papers from its Drive file (ashclare-atlas-state.json), or null.
  function atlasSaved(file) {
    const u = file && file.atlas === 1 && file.units;
    if (!u || typeof u !== 'object') return null;
    const val = k => { try { return u[k] && u[k].v != null ? JSON.parse(u[k].v) : null; } catch { return null; } };
    const papers = val('ashclare.evidence.v1#papers'), hidden = val('ashclare.evidence.v1#hidden');
    return { papers: Array.isArray(papers) ? papers : [], hidden: Array.isArray(hidden) ? hidden.map(String) : [] };
  }

  // Where the article opens on the web: PubMed, then its DOI, then its own link.
  function link(a) {
    if (a.pmid) return 'https://pubmed.ncbi.nlm.nih.gov/' + a.pmid + '/';
    if (a.doi) return 'https://doi.org/' + a.doi;
    return a.url || '';
  }
  function cite(a) { // "Duan F, Cui L, Bai Y, et al. Cancer Imaging 2017."
    const bits = [a.authors, [a.journal, a.year || ''].filter(Boolean).join(' ')].filter(Boolean);
    return bits.length ? bits.join('. ').replace(/\.\./g, '.') + '.' : '';
  }
  const sentence = s => { s = String(s || '').trim(); return s && !/[.!?]$/.test(s) ? s + '.' : s; };
  // A readable summary for an article Lectern has no PDF for yet: what the atlas knows about it.
  function summaryBook(a) {
    const paras = [sentence(a.title)];
    const c = cite(a); if (c) paras.push(c);
    const study = [a.design && 'Design: ' + a.design, a.n && 'Patients: ' + a.n, a.followUp && 'Follow-up: ' + a.followUp].filter(Boolean).join('. ');
    if (study) paras.push(sentence(study));
    if (a.outcome) paras.push('Result. ' + sentence(a.outcome));
    if (a.takeaway) paras.push('Why it matters. ' + sentence(a.takeaway));
    const chapters = [{ title: 'Summary', paras }];
    if (a.abstract) chapters.push({ title: 'Abstract', paras: a.abstract.split(/\n{2,}|\r?\n/).map(s => s.trim()).filter(Boolean) });
    if (paras.length === 1 && chapters.length === 1) paras.push('Only the title is known so far. Add the PDF in Lectern or the atlas to read the whole paper.');
    return { id: 'art-' + a.id, title: a.title || a.doi || a.pmid || 'Article', article: a.id, summary: true, src: { file: '', title: a.title, url: link(a) }, chapters };
  }

  // What to do so every article has one Lectern item and every Lectern article is in the library.
  // books: [{ id, article?, summary? }] (not the sample); items: the library; had: ids that had an item on this device.
  // Returns { create: [article ids needing a summary item], drop: [book ids whose article was removed], gone: [article ids
  // whose item was removed here], summaries: [summary book ids to drop because a full copy of the same article exists] }.
  function plan(books, items, had) {
    const byArt = new Map();
    for (const b of books) if (b.article) { if (!byArt.has(b.article)) byArt.set(b.article, []); byArt.get(b.article).push(b); }
    const out = { create: [], drop: [], gone: [], summaries: [] };
    for (const id in items) {
      const a = items[id], bs = byArt.get(id) || [];
      if (a.gone) { for (const b of bs) out.drop.push(b.id); continue; }
      if (!bs.length) { if (had && had.has(id)) out.gone.push(id); else out.create.push(id); continue; }
      if (bs.some(b => !b.summary)) for (const b of bs) if (b.summary) out.summaries.push(b.id);
    }
    return out;
  }

  // ---------- Europe PMC (title, authors, journal, year and abstract for a DOI or PMID) ----------
  function europePmcUrl(ref) {
    const q = ref.pmid ? `EXT_ID:${ref.pmid} AND SRC:MED` : ref.doi ? `DOI:"${ref.doi}"` : '';
    return q ? 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=' + encodeURIComponent(q) + '&resultType=core&format=json' : '';
  }
  function fromEuropePmc(json) {
    const r = json && json.resultList && json.resultList.result && json.resultList.result[0];
    if (!r) return null;
    const names = str(r.authorString, 2000).replace(/\.$/, '').split(/,\s*/).filter(Boolean);
    const y = +r.pubYear;
    const strip = s => str(s, 8000).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();
    return {
      title: strip(r.title).replace(/\.$/, '').slice(0, 500),
      authors: names.length > 3 ? names.slice(0, 3).join(', ') + ', et al.' : names.join(', '),
      journal: str((r.journalInfo && r.journalInfo.journal && r.journalInfo.journal.isoabbreviation) || r.journalTitle, 200),
      year: Number.isInteger(y) ? y : null,
      pmid: /^\d{5,9}$/.test(str(r.pmid, 12)) ? str(r.pmid, 12) : '',
      doi: str(r.doi, 200),
      abstract: strip(r.abstractText).slice(0, 8000)
    };
  }

  const newId = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const api = { FILE, PDF_RE, pdfName, SEED_T, SLOT_DOMAIN, clean, merge, mergeOne, findRef, bookText, isArticle, findSame,
    fromPaper, seedItems, librarySeedItems, addFromAtlas, atlasSaved, link, cite, summaryBook, plan, europePmcUrl, fromEuropePmc, newId };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.LecternArticles = api;
})(typeof self !== 'undefined' ? self : this);
