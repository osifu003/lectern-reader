// Topic index for the procedure-first IR book series: one entry per topic, listing every part of the six volumes
// that covers it, so one subject (gastrostomy, TIPS, IVC filters...) reads as one list instead of a hunt through
// six books. Pure logic and data (no DOM), so it can be tested without a browser; app.js draws the Topics folder.
//
// Each item is [volume, chapter] for a whole chapter, or [volume, chapter, heading] for one section of it. The
// headings are the chapters' own "## N. Title" lines, which Lectern turns into the sections of an imported chapter,
// so an item finds its section in the reader's library by that title. A section may sit under several topics.
// The list is built from the chapter files by tools/build_topics.py (template: tools/topics.template.js); nothing about it is stored or synced, so every
// device works it out from the same books.
(function (root) {
  'use strict';

  const VOLUMES = [
    { key: 'practice of ir', title: 'Practice of IR' },
    { key: 'mechanics of ir', title: 'Mechanics of IR' },
    { key: 'imaging and anatomy', title: 'Imaging and Anatomy' },
    { key: 'periprocedural medicine', title: 'Periprocedural Medicine' },
    { key: 'physiology of intervention', title: 'Physiology of Intervention' },
    { key: 'evidence and judgment', title: 'Evidence and Judgment' }
  ];

  const TOPICS = [
    __DATA__
  ];

  // Comparison forms: a volume's name, and a section heading (case, citations and punctuation don't matter).
  const vnorm = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/^the\s+/, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  const hnorm = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\[[^\]]*\]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const KEYS = new Map(VOLUMES.map((v, i) => [v.key, i]));

  // The series volume a book name belongs to ('' if none): "Practice of IR", "practice-of-ir", "The Practice of IR".
  function volumeOf(name) { const k = vnorm(name); return KEYS.has(k) ? k : ''; }
  const volumeTitle = key => (VOLUMES[KEYS.get(key)] || {}).title || key;
  const volumeOrder = key => KEYS.has(key) ? KEYS.get(key) : VOLUMES.length;

  // Where a heading sits in an imported chapter: { c, p, exact }. c: the section (Lectern makes one per heading);
  // p: the paragraph to start at within it. exact: the heading is a section's own title. Otherwise the heading was
  // read as text (a heading line with no blank line before it joins the paragraph above it), and p is the paragraph
  // that holds it. Failing both, a section with the same number and first word (a heading tidied on the way in).
  // null when the chapter has none of these.
  function locate(chapters, heading) {
    const list = chapters || [], want = hnorm(heading);
    if (!want) return null;
    let i = list.findIndex(c => hnorm(c && c.title) === want);
    if (i >= 0) return { c: i, p: 0, exact: true };
    for (let c = 0; c < list.length; c++) {
      const paras = (list[c] && list[c].paras) || [];
      for (let p = 0; p < paras.length; p++) if ((' ' + hnorm(paras[p]) + ' ').includes(' ' + want + ' ')) return { c, p, exact: false };
    }
    const m = /^(\d+)\s+(\S+)/.exec(want);
    if (!m) return null;
    i = list.findIndex(c => { const x = /^(\d+)\s+(\S+)/.exec(hnorm(c && c.title)); return !!x && x[1] === m[1] && x[2] === m[2]; });
    return i >= 0 ? { c: i, p: 0, exact: true } : null;
  }
  const findSection = (chapters, heading) => { const at = locate(chapters, heading); return at ? at.c : -1; };

  // The series chapters the reader has, by volume and chapter number. entries: [{ vol, n, b }] where b is a book
  // ({ id, chapters }); the first with chapters wins when the same chapter was added twice.
  function index(entries) {
    const out = new Map();
    for (const e of entries || []) {
      if (!e || !e.vol || e.n == null || !e.b) continue;
      const k = e.vol + '#' + e.n, had = out.get(k);
      if (!had || (!(had.chapters || []).length && (e.b.chapters || []).length)) out.set(k, e.b);
    }
    return out;
  }

  // One topic's rows, in the order to show them: { vol, volTitle, n, heading, whole, b, c, p, exact, have, found }.
  // have: the chapter is in the library. c, p: the section and paragraph to open at (the chapter's start when the
  // heading isn't found). exact: the heading starts section c; otherwise it sits inside paragraph p of it.
  function rows(topic, idx) {
    return (topic.items || []).map(([volName, n, heading]) => {
      const vol = volumeOf(volName), b = idx ? idx.get(vol + '#' + n) : null;
      const whole = heading == null;
      let c = null, p = 0, exact = true, found = whole;
      if (b) {
        const at = whole ? { c: 0, p: 0, exact: true } : locate(b.chapters, heading);
        found = !!at; c = at ? at.c : 0; p = at ? at.p : 0; exact = at ? at.exact : true;
      }
      return { vol, volTitle: volumeTitle(vol), n, heading: heading || '', whole, b: b || null, c, p, exact, have: !!b, found };
    });
  }

  // How many parts a topic has, how many the reader has, and how many volumes they come from.
  function summary(topic, idx) {
    const r = rows(topic, idx);
    return { parts: r.length, have: r.filter(x => x.have).length, volumes: new Set(r.map(x => x.vol)).size };
  }

  // Whether a topic matches what the reader typed: its title, its id, or the headings of its sections.
  function matches(topic, q) {
    const words = hnorm(q).split(' ').filter(Boolean);
    if (!words.length) return true;
    const hay = ' ' + hnorm([topic.title, topic.id, topic.also || ''].concat((topic.items || []).map(x => x[2] || '')).join(' ')) + ' ';
    return words.every(w => hay.includes(' ' + w));
  }

  const api = { VOLUMES, TOPICS, volumeOf, volumeTitle, volumeOrder, locate, findSection, index, rows, summary, matches, hnorm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LecternTopics = api;
})(typeof window !== 'undefined' ? window : this);
