// Looking up papers in Techniques in Vascular and Interventional Radiology (Elsevier, on ScienceDirect).
// ScienceDirect itself cannot be searched or downloaded from a web page on another site, and most of the journal is
// behind a subscription. So the search runs on Europe PMC (and PubMed when Europe PMC does not answer), which index every
// paper of the journal with its title, authors, abstract, DOI and PMID. A chosen paper goes into the article library
// (articles.js) at once, as a summary with its abstract. Its PDF comes from ScienceDirect, through the publisher's page or
// the reader's own library sign-in; once added, the summary becomes the whole paper and its plain-language version is
// written (plain.js).
// Pure logic (no DOM), so it can be tested without a browser.
(function (root) {
  'use strict';

  const JOURNAL = {
    title: 'Techniques in Vascular and Interventional Radiology',
    short: 'Tech Vasc Interv Radiol',
    issn: ['1089-2516', '1557-9808'],
    home: 'https://www.sciencedirect.com/journal/techniques-in-vascular-and-interventional-radiology'
  };
  const PAGE = 20;
  // The journal's own DOIs: 10.1053/j.tvir.… (to 2019) and 10.1016/j.tvir.… (since).
  const OWN_DOI = /^10\.10(53|16)\/j\.tvir\./i;

  const str = (x, max) => (typeof x === 'string' ? x : x == null ? '' : String(x)).slice(0, max || 4000);
  const strip = s => str(s, 8000).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();

  // What someone typed, made safe to put inside a search query: words, numbers, hyphens and quoted phrases only.
  function terms(q) {
    let s = str(q, 300).normalize('NFKC').replace(/[“”]/g, '"').replace(/[^\p{L}\p{N}\s"'\-/.]+/gu, ' ');
    if ((s.match(/"/g) || []).length % 2) s = s.replace(/"/g, ' ');
    s = s.replace(/""/g, ' ').replace(/\s+/g, ' ').trim();
    return s;
  }

  // ---------- Europe PMC ----------
  function epmcQuery(q) {
    const j = `(JOURNAL:"${JOURNAL.short}" OR ${JOURNAL.issn.map(x => 'ISSN:"' + x + '"').join(' OR ')})`;
    const t = terms(q);
    return t ? `${j} AND (${t})` : j;
  }
  // The search, newest first when nothing was typed and best match first otherwise. cursor: from the previous page.
  function epmcUrl(q, cursor) {
    const p = new URLSearchParams({ query: epmcQuery(q), resultType: 'core', format: 'json', pageSize: String(PAGE), cursorMark: cursor || '*' });
    if (!terms(q)) p.set('sort', 'P_PDATE_D desc');
    return 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?' + p.toString();
  }
  function authorsShort(list) {
    const names = list.map(s => str(s, 200).trim()).filter(Boolean);
    return names.length > 3 ? names.slice(0, 3).join(', ') + ', et al.' : names.join(', ');
  }
  function epmcHit(r) {
    if (!r || typeof r !== 'object') return null;
    const ji = r.journalInfo || {}, jj = ji.journal || {};
    const y = +r.pubYear;
    const doi = str(r.doi, 200).trim();
    const hit = {
      title: strip(r.title).replace(/\.$/, '').slice(0, 500),
      authors: authorsShort(str(r.authorString, 2000).replace(/\.$/, '').split(/,\s*/)),
      journal: str(jj.isoabbreviation || JOURNAL.short, 200),
      year: Number.isInteger(y) ? y : null,
      volume: str(ji.volume, 20), issue: str(ji.issue, 20), pages: str(r.pageInfo, 40),
      date: str(r.firstPublicationDate || ji.printPublicationDate, 20),
      pmid: /^\d{5,9}$/.test(str(r.pmid, 12)) ? str(r.pmid, 12) : '',
      doi: /^10\.\d{4,9}\/\S+$/.test(doi) ? doi : '',
      abstract: strip(r.abstractText).slice(0, 8000),
      open: r.isOpenAccess === 'Y',
      type: Array.isArray(r.pubTypeList && r.pubTypeList.pubType) ? r.pubTypeList.pubType.map(x => str(x, 60)) : []
    };
    // Only this journal's own papers: a search term can match another journal that cites it.
    const issns = [jj.issn, jj.essn].map(x => str(x, 12));
    const mine = OWN_DOI.test(hit.doi) || issns.some(x => JOURNAL.issn.includes(x)) || /^tech vasc interv radiol$/i.test(str(jj.isoabbreviation, 60)) ||
      /techniques in vascular and interventional radiology/i.test(str(jj.title, 200));
    return mine && hit.title ? hit : null;
  }
  // { hits, total, next } from a Europe PMC answer; next is the cursor for more, or '' at the end.
  function epmcParse(json) {
    const list = (json && json.resultList && Array.isArray(json.resultList.result)) ? json.resultList.result : [];
    const hits = list.map(epmcHit).filter(Boolean);
    const total = +(json && json.hitCount) || 0;
    const next = json && json.nextCursorMark && json.nextCursorMark !== (json.request && json.request.cursorMark) && list.length >= PAGE ? str(json.nextCursorMark, 200) : '';
    return { hits, total, next };
  }

  // ---------- PubMed, when Europe PMC does not answer ----------
  function pubmedSearchUrl(q, start) {
    const t = terms(q);
    const p = new URLSearchParams({ db: 'pubmed', term: `"${JOURNAL.short}"[ta]` + (t ? ` AND (${t})` : ''), retmode: 'json', retmax: String(PAGE), retstart: String(start || 0) });
    if (!t) p.set('sort', 'pub_date');
    return 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?' + p.toString();
  }
  function pubmedIds(json) {
    const r = json && json.esearchresult;
    return { ids: (r && Array.isArray(r.idlist) ? r.idlist : []).map(String).filter(x => /^\d{5,9}$/.test(x)), total: +(r && r.count) || 0 };
  }
  const pubmedSummaryUrl = ids => 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=' + ids.join(',');
  // PubMed's summaries have no abstract; it is filled in from Europe PMC once the paper is in the library.
  function pubmedParse(json, ids) {
    const res = (json && json.result) || {};
    return ids.map(id => {
      const r = res[id]; if (!r || typeof r !== 'object') return null;
      const doiRow = Array.isArray(r.articleids) ? r.articleids.find(a => a && a.idtype === 'doi') : null;
      const doi = str(doiRow && doiRow.value, 200).trim();
      const y = parseInt(str(r.pubdate || r.epubdate, 20), 10);
      const hit = {
        title: strip(r.title).replace(/\.$/, '').slice(0, 500),
        authors: authorsShort((Array.isArray(r.authors) ? r.authors : []).map(a => a && a.name)),
        journal: str(r.source, 200) || JOURNAL.short,
        year: Number.isInteger(y) && y > 1800 ? y : null,
        volume: str(r.volume, 20), issue: str(r.issue, 20), pages: str(r.pages, 40), date: str(r.sortpubdate, 20).slice(0, 10).replace(/\//g, '-'),
        pmid: id, doi: /^10\.\d{4,9}\/\S+$/.test(doi) ? doi : '', abstract: '', open: false,
        type: Array.isArray(r.pubtype) ? r.pubtype.map(x => str(x, 60)) : []
      };
      return hit.title ? hit : null;
    }).filter(Boolean);
  }

  // ---------- from a search result to the library ----------
  // "Vol 23, issue 4 · 2020" and the like.
  function where(h) {
    const vol = h.volume ? 'Vol ' + h.volume + (h.issue ? ', issue ' + h.issue : '') : '';
    return [vol, h.year].filter(Boolean).join(' · ');
  }
  // An article for the shared library (articles.js shape). id: a new Lectern id; domain: '' when not sure yet.
  function toArticle(h, id, domain, now) {
    const t = now || Date.now();
    return {
      id, t, title: h.title, authors: h.authors,
      // Without an abstract the journal is left empty, so Lectern fills in the abstract from Europe PMC later.
      journal: h.abstract ? (h.journal || JOURNAL.short) : '',
      year: h.year, pmid: h.pmid, doi: h.doi, url: h.doi ? 'https://doi.org/' + h.doi : '', abstract: h.abstract,
      design: '', n: '', followUp: '', outcome: '', takeaway: '', tags: [], by: 'you',
      added: new Date(t).toISOString().slice(0, 10), from: 'lectern',
      domain: domain || '', dt: domain ? t : 0, slot: '', st: 0, pt: 0
    };
  }
  // A library proxy prefix the reader typed, such as "https://login.ezproxy.example.edu/login?url=", or '' if it is not one.
  function cleanProxy(p) {
    const s = str(p, 300).trim();
    if (!s) return '';
    try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password ? s : ''; } catch { return ''; }
  }
  // Where the PDF is: the paper's page on ScienceDirect (by its DOI), through the reader's library sign-in when given.
  function pdfPage(h, proxy) {
    const base = h.doi ? 'https://doi.org/' + h.doi : h.pmid ? 'https://pubmed.ncbi.nlm.nih.gov/' + h.pmid + '/' : JOURNAL.home;
    const px = cleanProxy(proxy);
    return px && h.doi ? px + base : base;
  }
  // Whether a PDF's own DOI matches the paper it is being added to. Unknown (no DOI in the PDF) counts as a match.
  function samePaper(a, ref) {
    if (!ref || !ref.doi || !a.doi) return !(ref && ref.pmid && a.pmid && ref.pmid !== a.pmid);
    return ref.doi.toLowerCase() === a.doi.toLowerCase();
  }

  const api = { JOURNAL, PAGE, OWN_DOI, terms, epmcQuery, epmcUrl, epmcHit, epmcParse, pubmedSearchUrl, pubmedIds, pubmedSummaryUrl,
    pubmedParse, where, toArticle, cleanProxy, pdfPage, samePaper };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.LecternJournal = api;
})(typeof self !== 'undefined' ? self : this);
