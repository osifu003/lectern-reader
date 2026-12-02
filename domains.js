// Domain folders: a second way to browse the library, by organ system, cutting across the book folders.
// A book folder keeps a book's chapters together in order; a domain gathers everything on one area of practice,
// chapters from several books and journal articles alike, so one area reads as one path.
// Pure logic (no DOM), so it can be tested without a browser; app.js draws the Domains view from view().
//
// What is kept (lectern.domains in the browser, domains.json in Drive sync): { items: { bookId: { d, t, by? } } }
//   d: domain id ('' = not sorted), t: when it was set, by: 'gemini' when Google chose it (otherwise set by hand).
// Anything without an entry is sorted automatically, the same way on every device: the IR book series by its own
// chapter table, everything else by the words in its title, the PDF's own title, subject and keywords, and its opening
// pages. Nothing is written until the reader moves something, or Google picks a domain for a file the words left unsure.
(function (root) {
  'use strict';

  const DOMAINS = [
    { id: 'portal', title: 'Liver and portal system', blurb: 'TIPS, BRTO, Budd-Chiari, portal vein work' },
    { id: 'tumor', title: 'Liver and tumor therapy', blurb: 'Chemoembolization, Y-90, ablation, portal vein embolization' },
    { id: 'gi', title: 'GI and mesenteric', blurb: 'GI bleeding, mesenteric ischemia, visceral aneurysms' },
    { id: 'biliary', title: 'Biliary and enteral', blurb: 'Biliary drainage, cholecystostomy, gastrostomy' },
    { id: 'gu', title: 'Genitourinary and pelvic', blurb: 'Nephrostomy, renal, adrenal, UAE, PAE, varicocele' },
    { id: 'chest', title: 'Chest and pulmonary', blurb: 'Bronchial embolization, PE, pulmonary AVMs' },
    { id: 'arterial', title: 'Aorta and arteries', blurb: 'AAA, TEVAR, PAD, limb ischemia, trauma' },
    { id: 'venous', title: 'Veins and access', blurb: 'DVT, filters, central veins, lines, dialysis, varicose veins' },
    { id: 'drainage', title: 'Drainage and biopsy', blurb: 'Abscess and fluid drainage, biopsy' },
    { id: 'foundations', title: 'Foundations', blurb: 'Access, devices, imaging, radiation, sedation, contrast, drugs, evidence' }
  ];
  const IDS = new Set(DOMAINS.map(d => d.id));
  const titleOf = id => (DOMAINS.find(d => d.id === id) || {}).title || 'Not sorted';

  // The procedure-first IR series: every chapter's domain, by volume and chapter number.
  const SERIES = {
    'practice of ir': ['portal', 'portal', 'portal', 'portal', 'gi', 'gi', 'gi', 'arterial', 'tumor', 'tumor', 'tumor', 'tumor',
      'biliary', 'biliary', 'biliary', 'drainage', 'drainage', 'gu', 'gu', 'gu', 'gu', 'gu', 'gu', 'chest', 'chest', 'chest',
      'arterial', 'arterial', 'arterial', 'arterial', 'venous', 'venous', 'venous', 'venous', 'venous', 'venous'],
    'physiology of intervention': ['portal', 'portal', 'portal', 'arterial', 'arterial', 'venous', 'arterial', 'arterial', 'gi',
      'arterial', 'venous', 'chest', 'tumor', 'biliary'],
    'mechanics of ir': ['foundations', 'foundations', 'foundations', 'foundations', 'foundations', 'foundations', 'drainage', 'tumor'],
    'imaging and anatomy': ['foundations', 'foundations', 'portal', 'gi', 'arterial', 'gu', 'arterial', 'chest', 'biliary'],
    'periprocedural medicine': ['foundations', 'foundations', 'foundations', 'foundations', 'foundations', 'portal', 'foundations', 'foundations'],
    'evidence and judgment': ['foundations', 'portal', 'tumor', 'gi', 'gu', 'arterial', 'venous', 'drainage']
  };

  // Words that point to each domain, with a weight: 3 names a procedure or condition that belongs there, 2 is strongly
  // linked, 1 leans that way. Written in lower case; terms in capitals (TIPS, PE) only count when written in capitals,
  // so "tips for beginners" or "pe" inside a word never count.
  const TERMS = {
    portal: [
      [3, 'transjugular intrahepatic portosystemic shunt', 'portosystemic shunt', 'TIPS', 'TIPSS', 'BRTO', 'PARTO', 'CARTO', 'balloon occluded retrograde transvenous obliteration',
        'budd chiari', 'hepatic venous outflow', 'portal hypertension', 'portal vein thrombosis', 'portal vein recanalization', 'gastric varices', 'esophageal varices', 'oesophageal varices',
        'variceal bleeding', 'variceal hemorrhage', 'gastrorenal shunt', 'refractory ascites', 'hepatic hydrothorax', 'hepatic encephalopathy', 'hepatic venous pressure gradient', 'HVPG',
        'splenic vein thrombosis', 'portosystemic', 'DIPS', 'sinusoidal obstruction'],
      [2, 'cirrhosis', 'cirrhotic', 'varices', 'ascites', 'portal vein', 'hepatic vein', 'meld', 'child pugh', 'splenorenal', 'paracentesis', 'transplant hepatology'],
      [1, 'liver', 'hepatic', 'splenic vein', 'mesenteric vein', 'portal']
    ],
    tumor: [
      [3, 'chemoembolization', 'chemoembolisation', 'TACE', 'DEB-TACE', 'radioembolization', 'radioembolisation', 'TARE', 'SIRT', 'yttrium 90', 'y 90', 'Y90', 'therasphere', 'sir spheres',
        'radiation segmentectomy', 'radiation lobectomy', 'portal vein embolization', 'portal vein embolisation', 'PVE', 'future liver remnant', 'liver venous deprivation',
        'hepatocellular carcinoma', 'HCC', 'radiofrequency ablation', 'RFA', 'microwave ablation', 'MWA', 'cryoablation', 'irreversible electroporation', 'histotripsy',
        'thermal ablation', 'tumor ablation', 'tumour ablation', 'liver metastases', 'hepatic metastases', 'colorectal liver metastases', 'cholangiocarcinoma', 'bclc', 'milan criteria', 'lipiodol'],
      [2, 'ablation', 'oncology', 'oncologic', 'tumor', 'tumour', 'neoplasm', 'metastases', 'metastasis', 'microspheres', 'drug eluting beads', 'dosimetry', 'mRECIST', 'li rads', 'renal cell carcinoma', 'lung cancer'],
      [1, 'cancer', 'carcinoma', 'malignancy', 'malignant', 'liver']
    ],
    gi: [
      [3, 'gastrointestinal bleeding', 'gastrointestinal hemorrhage', 'gi bleeding', 'gi bleed', 'upper gi', 'lower gi', 'mesenteric ischemia', 'mesenteric ischaemia',
        'visceral artery aneurysm', 'visceral aneurysm', 'splenic artery aneurysm', 'hepatic artery aneurysm', 'splenic artery pseudoaneurysm', 'pancreaticoduodenal', 'gastroduodenal artery', 'GDA',
        'superior mesenteric artery', 'inferior mesenteric artery', 'SMA', 'celiac artery', 'coeliac artery', 'celiac axis', 'coeliac axis', 'median arcuate ligament',
        'diverticular bleeding', 'angiodysplasia', 'hemorrhoidal', 'haemorrhoidal', 'hemorrhoids', 'haemorrhoids', 'empiric embolization', 'provocative angiography', 'hemobilia', 'haemobilia', 'splenic embolization', 'partial splenic embolization'],
      [2, 'mesenteric', 'visceral', 'gastrointestinal', 'bowel ischemia', 'bowel ischaemia', 'duodenal', 'colonic', 'small bowel', 'pancreatitis', 'pseudoaneurysm', 'melena', 'hematochezia', 'hematemesis'],
      [1, 'bleeding', 'hemorrhage', 'haemorrhage', 'splenic', 'gastric', 'bowel']
    ],
    biliary: [
      [3, 'biliary drainage', 'percutaneous transhepatic biliary drainage', 'PTBD', 'PTC', 'percutaneous transhepatic cholangiography', 'biliary stent', 'biliary stricture', 'biliary obstruction',
        'cholecystostomy', 'gallbladder drainage', 'acute cholecystitis', 'cholangitis', 'malignant biliary', 'hilar obstruction', 'bile leak', 'bile duct injury',
        'gastrostomy', 'gastrojejunostomy', 'jejunostomy', 'PEG', 'enteral access', 'enteral feeding', 'feeding tube', 'cecostomy', 'caecostomy', 'g tube', 'gj tube', 'biloma'],
      [2, 'biliary', 'bile duct', 'bile ducts', 'cholangiography', 'cholangiogram', 'gallbladder', 'jaundice', 'enteral', 'gastropexy', 'choledocholithiasis', 'bilioenteric', 'hepaticojejunostomy'],
      [1, 'bile', 'stomach', 'duodenum', 'jejunum']
    ],
    gu: [
      [3, 'nephrostomy', 'nephroureteral', 'ureteral stent', 'ureteric stent', 'hydronephrosis', 'pyonephrosis', 'renal artery stenosis', 'renovascular hypertension', 'renal artery stent',
        'adrenal vein sampling', 'AVS', 'primary aldosteronism', 'hyperaldosteronism', 'uterine artery embolization', 'uterine artery embolisation', 'uterine fibroid', 'fibroid', 'leiomyoma',
        'UAE', 'UFE', 'adenomyosis', 'postpartum hemorrhage', 'postpartum haemorrhage', 'placenta accreta', 'prostate artery embolization', 'prostatic artery embolization',
        'prostate artery embolisation', 'PAE', 'benign prostatic hyperplasia', 'BPH', 'LUTS', 'varicocele', 'pelvic congestion', 'pelvic venous disorder', 'pelvic venous insufficiency',
        'ovarian vein', 'gonadal vein', 'nutcracker', 'renal angiomyolipoma', 'angiomyolipoma', 'priapism', 'kidney transplant', 'renal transplant', 'urinoma', 'ureteral'],
      [2, 'renal artery', 'renal', 'kidney', 'ureter', 'ureteric', 'bladder', 'adrenal', 'uterine', 'uterus', 'prostate', 'prostatic', 'pelvic', 'ovarian', 'testicular', 'scrotal', 'urologic', 'obstetric', 'gynecologic', 'gynaecologic'],
      [1, 'pelvis', 'urinary', 'urine']
    ],
    chest: [
      [3, 'bronchial artery embolization', 'bronchial artery embolisation', 'BAE', 'hemoptysis', 'haemoptysis', 'pulmonary embolism', 'pulmonary embolus', 'pulmonary emboli',
        'PE', 'submassive', 'intermediate risk pe', 'massive pe', 'pulmonary artery thrombectomy', 'pulmonary arteriovenous malformation', 'PAVM', 'PAVMs', 'hereditary hemorrhagic telangiectasia',
        'hereditary haemorrhagic telangiectasia', 'HHT', 'right ventricular dysfunction', 'rv lv ratio', 'pesi', 'thoracic duct embolization', 'thoracic duct embolisation', 'chylothorax',
        'pulmonary hypertension', 'cteph', 'empyema', 'pleural effusion', 'pleurodesis', 'pneumothorax', 'lung biopsy'],
      [2, 'pulmonary', 'bronchial', 'lung', 'lungs', 'pleural', 'thoracic duct', 'right ventricle', 'right ventricular', 'chest tube', 'thoracentesis', 'mediastinal'],
      [1, 'chest', 'thoracic', 'thorax']
    ],
    arterial: [
      [3, 'abdominal aortic aneurysm', 'AAA', 'EVAR', 'endovascular aneurysm repair', 'endoleak', 'TEVAR', 'thoracic endovascular aortic repair', 'aortic dissection', 'type b dissection',
        'thoracic aortic aneurysm', 'peripheral arterial disease', 'peripheral artery disease', 'PAD', 'claudication', 'critical limb ischemia', 'chronic limb threatening ischemia',
        'chronic limb threatening ischaemia', 'CLTI', 'acute limb ischemia', 'acute limb ischaemia', 'ALI', 'femoropopliteal', 'infrapopliteal', 'below the knee', 'tibial artery',
        'superficial femoral artery', 'SFA', 'iliac artery', 'aortoiliac', 'drug coated balloon', 'atherectomy', 'trauma embolization', 'splenic injury', 'pelvic trauma', 'pelvic fracture',
        'traumatic injury', 'REBOA', 'carotid', 'subclavian artery', 'vertebral artery', 'popliteal artery aneurysm', 'arteriovenous malformation', 'vascular malformation', 'vasculitis',
        'fibromuscular dysplasia', 'atherosclerosis', 'restenosis', 'malperfusion'],
      [2, 'aorta', 'aortic', 'aneurysm', 'aneurysms', 'dissection', 'limb ischemia', 'limb ischaemia', 'revascularization', 'revascularisation', 'amputation',
        'trauma', 'traumatic', 'endograft', 'stent graft', 'femoral artery', 'popliteal'],
      [1, 'stenosis', 'occlusion', 'angioplasty', 'arterial', 'artery', 'arteries', 'vascular', 'endovascular', 'ischemia', 'ischaemia']
    ],
    venous: [
      [3, 'deep vein thrombosis', 'deep venous thrombosis', 'DVT', 'iliofemoral', 'iliac vein', 'may thurner', 'post thrombotic syndrome', 'postthrombotic syndrome', 'phlegmasia',
        'venous thromboembolism', 'VTE', 'IVC filter', 'inferior vena cava filter', 'vena cava filter', 'filter retrieval', 'SVC syndrome', 'superior vena cava', 'central venous stenosis',
        'central venous obstruction', 'central venous catheter', 'central venous access', 'PICC', 'port placement', 'implanted port', 'tunneled catheter', 'tunnelled catheter',
        'hemodialysis access', 'haemodialysis access', 'av fistula', 'av graft', 'dialysis fistula', 'dialysis circuit', 'declot', 'dialysis access', 'arteriovenous fistula', 'arteriovenous graft', 'AVF', 'AVG', 'fistulogram', 'fistula maturation',
        'varicose veins', 'varicose vein', 'chronic venous insufficiency', 'venous insufficiency', 'great saphenous vein', 'small saphenous vein', 'GSV', 'endovenous', 'sclerotherapy',
        'venous ulcer', 'foreign body retrieval', 'paget schroetter', 'thoracic outlet', 'venous stent', 'venous stenting'],
      [2, 'venous', 'vein', 'veins', 'thrombosis', 'IVC', 'SVC', 'vena cava', 'dialysis', 'hemodialysis', 'haemodialysis', 'saphenous', 'thrombolysis', 'thrombectomy', 'anticoagulation', 'catheter related'],
      [1, 'thrombus', 'clot', 'catheter']
    ],
    drainage: [
      [3, 'abscess drainage', 'percutaneous drainage', 'image guided drainage', 'catheter drainage', 'abscess', 'abscesses', 'fluid collection', 'fluid collections', 'percutaneous biopsy',
        'image guided biopsy', 'core needle biopsy', 'core biopsy', 'fine needle aspiration', 'FNA', 'ct guided biopsy', 'ultrasound guided biopsy', 'transjugular liver biopsy',
        'liver biopsy', 'renal biopsy', 'bone biopsy', 'lymph node biopsy', 'paracentesis', 'thoracentesis', 'walled off necrosis', 'pancreatic necrosis', 'lymphocele', 'seroma',
        'drainage catheter', 'transgluteal', 'transrectal drainage', 'transvaginal drainage', 'nonvascular', 'non vascular'],
      [2, 'biopsy', 'biopsies', 'drainage', 'drain', 'aspiration', 'collection', 'cyst', 'cysts', 'sclerosis', 'tract'],
      [1, 'needle', 'percutaneous']
    ],
    foundations: [
      [3, 'radiation dose', 'radiation safety', 'radiation exposure', 'occupational exposure', 'dose reduction', 'fluoroscopy time', 'kerma', 'deterministic effects', 'cone beam ct', 'cone beam computed tomography',
        'contrast media', 'contrast medium', 'contrast reaction', 'contrast induced', 'contrast associated', 'iodinated contrast', 'gadolinium', 'moderate sedation', 'procedural sedation',
        'conscious sedation', 'local anesthesia', 'local anaesthesia', 'periprocedural', 'peri procedural', 'antibiotic prophylaxis', 'coagulation', 'coagulopathy', 'bleeding risk',
        'anticoagulant', 'antiplatelet', 'heparin', 'inr', 'platelet', 'closure device', 'vascular closure', 'arterial access', 'radial access', 'transradial', 'femoral access',
        'micropuncture', 'guidewire', 'guidewires', 'sheath', 'sheaths', 'microcatheter', 'embolic agent', 'embolic agents', 'coils', 'detachable coils', 'vascular plug', 'nbca', 'onyx',
        'gelfoam', 'informed consent', 'quality improvement', 'reporting standards', 'meta analysis', 'systematic review', 'randomized controlled trial', 'randomised controlled trial',
        'adverse event classification', 'statistics', 'evidence based', 'training', 'residency', 'education', 'simulation', 'artificial intelligence', 'machine learning'],
      [2, 'radiation', 'fluoroscopy', 'angiography', 'ultrasound guidance', 'contrast', 'sedation', 'analgesia', 'anesthesia', 'anaesthesia', 'antibiotic', 'antibiotics', 'consent'],
      [1, 'interventional radiology', 'drug', 'drugs', 'embolic', 'embolization', 'embolisation', 'catheters', 'devices', 'device', 'stents', 'balloon', 'balloons']
    ]
  };

  // Comparison form: accents and punctuation become spaces, so "Budd-Chiari" and "budd chiari" match.
  const flat = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, ' ');
  const caps = t => t === t.toUpperCase() && /[A-Z]/.test(t);
  // Every term, indexed by its first word, so a text is read once however many terms there are.
  const INDEX = new Map(); // first word → [{ d, w, words, cs }]
  for (const d of Object.keys(TERMS)) {
    for (const [w, ...ts] of TERMS[d]) {
      for (const t of ts) {
        const cs = caps(t), words = flat(t).trim().split(/\s+/).map(x => cs ? x : x.toLowerCase());
        const k = words[0].toLowerCase();
        if (!INDEX.has(k)) INDEX.set(k, []);
        INDEX.get(k).push({ d, w, words, cs });
      }
    }
  }
  const same = (tok, word, last) => tok === word || (last && (tok === word + 's' || tok === word + 'es' || tok === word + 'S' || tok === word + 'ES'));

  // How strongly a piece of text points to each domain. fields: [{ text, weight, max }]; max caps repeats of a term.
  // A term is a whole word or phrase, with an optional plural; terms in capitals only count when written in capitals.
  function scores(fields) {
    const out = {};
    for (const f of fields) {
      const raw = flat(f.text).trim();
      if (raw.length < 2) continue;
      const toks = raw.split(/\s+/), low = toks.map(x => x.toLowerCase());
      const seen = new Map();
      for (let i = 0; i < toks.length; i++) {
        const list = INDEX.get(low[i]) || INDEX.get(low[i].replace(/e?s$/, ''));
        if (!list) continue;
        for (const t of list) {
          const src = t.cs ? toks : low, n = t.words.length;
          if (i + n > toks.length) continue;
          let ok = true;
          for (let j = 0; j < n && ok; j++) ok = same(src[i + j], t.words[j], j === n - 1);
          if (!ok) continue;
          const c = seen.get(t) || 0;
          if (c >= (f.max || 1)) continue;
          seen.set(t, c + 1);
          out[t.d] = (out[t.d] || 0) + t.w * f.weight;
        }
      }
    }
    return out;
  }
  // The domain the words point to: { d, score, next, sure }. d is '' when nothing points anywhere clearly.
  function classify(fields) {
    const sc = scores(fields);
    const ranked = Object.keys(sc).sort((a, b) => sc[b] - sc[a]);
    const top = ranked[0] || '', score = top ? sc[top] : 0, next = ranked[1] ? sc[ranked[1]] : 0;
    if (score < 6) return { d: '', score, next, sure: false, ranked };
    return { d: top, score, next, sure: score >= 12 && score >= next * 1.5, ranked };
  }

  // The text that says what a library item is about: its name first, then the opening of its text.
  function fieldsOf(b, det, bare) {
    bare = bare || (x => x);
    const src = b.src || {};
    const name = [det && det.title, det && det.book, b.title, src.file].filter(Boolean).join(' · ');
    const body = [];
    let len = 0;
    for (const c of (b.chapters || []).slice(0, 3)) {
      for (const p of [c.title].concat(c.paras || [])) {
        const t = bare(String(p || '')); body.push(t); len += t.length;
        if (len > 9000) break;
      }
      if (len > 9000) break;
    }
    return [
      { text: name, weight: 5, max: 1 },
      { text: [src.title, src.subject, src.keywords].filter(Boolean).join(' · '), weight: 3, max: 1 },
      { text: body.join(' ').slice(0, 9000), weight: 1, max: 3 }
    ];
  }

  const normBook = s => String(s || '').toLowerCase().replace(/^the\s+/, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  // The domain a book chapter or article belongs in when nobody has chosen one: { d, how, sure }.
  // how: 'series' (the IR book series' own table), 'words' (title and text), or '' (not sorted).
  function auto(b, det, bare, shelfTitle) {
    for (const name of [det && det.book, shelfTitle]) {
      const row = SERIES[normBook(name)];
      if (row && det && det.n != null && row[det.n - 1]) return { d: row[det.n - 1], how: 'series', sure: true };
    }
    const c = classify(fieldsOf(b, det, bare));
    return { d: c.d, how: c.d ? 'words' : '', sure: c.sure, ranked: c.ranked };
  }

  // The Domains view. shelfView: the result of LecternShelf.view (for book folders, chapter numbers and labels).
  // dom: { items: { bookId: { d, t } } }. autoOf(b, entry): cached auto() for one item.
  // Returns { domains: [{ id, title, blurb, groups: [{ title, book, items: [{ b, n, label, how }] }], count }], where: Map(bookId → domain id) }.
  // The last domain, id '', holds what is not sorted.
  function view(shelfView, dom, autoOf) {
    const E = (dom && dom.items) || {};
    const byId = new Map(DOMAINS.map(d => [d.id, Object.assign({ groups: new Map(), count: 0 }, d)]));
    byId.set('', { id: '', title: 'Not sorted', blurb: 'Files the words did not place. Move each one to its domain.', groups: new Map(), count: 0 });
    const where = new Map();
    for (const sh of shelfView.shelves) {
      for (const x of sh.items) {
        const e = E[x.b.id];
        let d, how;
        if (e && (e.d === '' || IDS.has(e.d))) { d = e.d; how = e.by === 'gemini' ? 'gemini' : 'hand'; }
        else { const a = autoOf(x, sh); d = a.d; how = a.how; }
        const dd = byId.get(d);
        const gkey = sh.single ? '' : sh.id;
        if (!dd.groups.has(gkey)) dd.groups.set(gkey, { title: sh.single ? 'Articles and other files' : sh.title, book: !sh.single, items: [] });
        dd.groups.get(gkey).items.push({ b: x.b, n: sh.single ? null : x.n, label: x.label, how });
        dd.count++;
        where.set(x.b.id, d);
      }
    }
    const byTitle = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    const domains = [...byId.values()].map(d => {
      const gs = [...d.groups.values()];
      for (const g of gs) if (!g.book) g.items.sort((a, b) => byTitle(a.label, b.label));
      gs.sort((a, b) => (a.book === b.book ? byTitle(a.title, b.title) : a.book ? -1 : 1)); // books first, then articles
      return { id: d.id, title: d.title, blurb: d.blurb, groups: gs, count: d.count };
    });
    return { domains, where };
  }

  // The question for Google when the words leave a file unsure. Returns the prompt text.
  function prompt(b, det, bare) {
    const f = fieldsOf(b, det, bare);
    const list = DOMAINS.map(d => `${d.id}: ${d.title} (${d.blurb})`).join('\n');
    return 'Sort this document into one interventional radiology domain for a reading library.\n' +
      'Domains:\n' + list + '\nnone: not about interventional radiology or medicine\n\n' +
      'Title and file name: ' + f[0].text.slice(0, 300) + '\n' +
      (f[1].text ? 'Document details: ' + f[1].text.slice(0, 400) + '\n' : '') +
      'Opening text:\n' + f[2].text.slice(0, 3500) + '\n\n' +
      'Answer with the one domain id that best fits the main subject, and nothing else.';
  }
  // Google's answer, as a domain id, '' for none, or null when the answer was not one of them.
  function answer(text) {
    const t = String(text || '').toLowerCase();
    const m = /\b(portal|tumor|gi|biliary|gu|chest|arterial|venous|drainage|foundations|none)\b/.exec(t);
    return m ? (m[1] === 'none' ? '' : m[1]) : null;
  }

  const api = { DOMAINS, SERIES, IDS, titleOf, scores, classify, fieldsOf, auto, view, prompt, answer, normBook };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.LecternDomains = api;
})(typeof self !== 'undefined' ? self : this);
