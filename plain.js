/* Lectern Reader: the plain-language version of a journal article.
   Each article added in Lectern can have a second copy, written in everyday words by Gemini, that keeps every finding,
   figure and limitation of the original. The copy is its own item (id 'plain-<original id>', plainOf: the original's
   id), so it plays, saves its place and syncs like any book, and the library shows it under the original.
   Pure functions only, so they can be tested. */
(function (root) {
  'use strict';

  const PREFIX = 'plain-';
  const WORDS = 1400; // per request: long enough to keep context, short enough that nothing gets squeezed out
  const idFor = id => PREFIX + id;
  const isPlain = b => !!(b && b.plainOf);
  const count = s => (String(s).match(/\S+/g) || []).length;

  // What a plain version was made from, so a changed original (a summary that became the whole paper) is noticed.
  function sourceKey(b) {
    let n = 0;
    for (const c of b.chapters || []) for (const p of c.paras || []) n += p.length;
    return (b.chapters || []).length + ':' + n;
  }

  // The original cut into requests of about WORDS words, never splitting a paragraph and never crossing a chapter.
  // bare: removes superscripts and margin marks (skip.js). Returns [{ c, part, of, paras }].
  function batches(chapters, bare) {
    const out = [];
    (chapters || []).forEach((ch, c) => {
      const mine = []; let cur = [], n = 0;
      for (const raw of ch.paras || []) {
        const p = String(bare ? bare(raw) : raw).replace(/\s+/g, ' ').trim();
        if (!p) continue;
        const w = count(p);
        if (cur.length && n + w > WORDS) { mine.push(cur); cur = []; n = 0; }
        cur.push(p); n += w;
      }
      if (cur.length) mine.push(cur);
      mine.forEach((paras, k) => out.push({ c, part: k + 1, of: mine.length, paras }));
    });
    return out;
  }

  // The figures a lay reader most needs kept: decimals, percentages and anything after =, <, >, ≤ or ≥ (p values,
  // group sizes, ratios). Page numbers and years are left out of the check, since a rewrite may drop them.
  function figures(text) {
    const s = String(text).replace(/(\d),(?=\d{3}\b)/g, '$1'); // 1,234 → 1234
    const found = new Set();
    const add = x => { if (x) found.add(x.replace(/^0+(?=\d)/, '')); };
    let m;
    const re = /(?:[=<>≤≥]\s?)(\d+(?:\.\d+)?)|(\d+\.\d+)|(\d+(?:\.\d+)?)\s?%/g;
    while ((m = re.exec(s))) add(m[1] || m[2] || m[3]);
    return [...found];
  }
  // Figures in the original that the plain version does not contain.
  function missing(src, out) {
    const have = String(out).replace(/(\d),(?=\d{3}\b)/g, '$1');
    return figures(src).filter(f => !new RegExp('(^|[^\\d.])' + f.replace('.', '\\.') + '(?![\\d])').test(have));
  }

  function prompt(title, batch, miss) {
    const where = batch.of > 1 ? ` This is part ${batch.part} of ${batch.of} of one section.` : '';
    return `Rewrite the passage below, from the research article “${title}”, in plain language for a reader with no medical or research training.${where}

Rules:
- This is a translation, not a summary. Keep every piece of information: each finding, number, percentage, p value, confidence interval, group size, time span, drug, device, method, limitation and conclusion. The plain version may be longer than the original.
- Write every number exactly as the passage writes it, in digits.
- Explain each technical term, abbreviation and statistic in everyday words where it first appears, keeping the original term in brackets once so the reader can match it to the original.
- Use short sentences and everyday words, and keep the original order of ideas and paragraphs.
- Add nothing that is not in the passage: no advice, opinions or background facts.
- Keep a heading as a line of its own. Copy any reference list, author list or funding note unchanged.
- Leave out repeated page headers and footers.
- Output plain text only: one paragraph per line, a blank line between paragraphs, no markdown, no bullet symbols, no comments about the task.` +
      (miss && miss.length ? `\n\nAn earlier attempt left out these figures, which must appear: ${miss.join(', ')}.` : '') +
      '\n\nPassage:\n\n' + batch.paras.join('\n\n');
  }

  // Gemini's answer as paragraphs, without markdown it may add anyway.
  function parse(answer) {
    return String(answer || '').replace(/\r/g, '').split(/\n\s*\n+/)
      .map(p => p.replace(/^\s*#+\s*/, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*[-*•]\s+/gm, '').replace(/\s*\n\s*/g, ' ').trim())
      .filter(p => p && !/^(here is|here's)\b.*plain/i.test(p));
  }

  // A note that keeps figures the rewrite still left out, so nothing in the original is lost.
  const keptNote = miss => `Figures from the original that this part does not mention: ${miss.join(', ')}.`;

  // The plain-language item for an original. parts: [{ c, paras }] in batch order.
  function build(orig, parts, model) {
    const title = (orig.src && orig.src.title) || orig.title;
    const chapters = (orig.chapters || []).map(ch => ({ title: ch.title, paras: [] }));
    for (const p of parts) if (chapters[p.c]) chapters[p.c].paras.push(...p.paras);
    const kept = chapters.filter(c => c.paras.length);
    if (kept.length) kept[0].paras.unshift(`A plain-language version of “${title}”. Every finding and figure of the original is kept; the original is beside it in your library.`);
    return {
      id: idFor(orig.id), plainOf: orig.id, title: orig.title + ' (plain language)',
      src: { file: '', title: title ? title + ' (plain language)' : '', url: (orig.src && orig.src.url) || '' },
      chapters: kept, plain: { model: model || '', from: sourceKey(orig), t: Date.now() }
    };
  }

  // Which items should get a plain version now: articles that are whole papers (not summaries), with none yet or
  // one made from an older text.
  function due(books) {
    const by = new Map(books.map(b => [b.id, b]));
    return books.filter(b => !isPlain(b) && b.article && !b.summary && !b.noPlain && (() => {
      const p = by.get(idFor(b.id));
      return !p || !p.plain || p.plain.from !== sourceKey(b);
    })()).map(b => b.id);
  }

  const api = { PREFIX, WORDS, idFor, isPlain, sourceKey, batches, figures, missing, prompt, parse, keptNote, build, due };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.LecternPlain = api;
})(typeof self !== 'undefined' ? self : this);
