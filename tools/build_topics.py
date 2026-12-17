#!/usr/bin/env python3
"""Builds topics.js, the topic index for the IR book series, from the chapter files' own headings.

Usage: python3 tools/build_topics.py /path/to/ir-book-series [-v]
The folder holds one subfolder per volume, with files named "Volume - Chapter N - Title.md".
Each topic below lists its parts as P/M/I/R/Y/E (the volume), the chapter number, and optionally .N for the
section "N. ..." of that chapter; no section means the whole chapter. Every reference is checked against the
files, and the script stops if one doesn't match a heading.
"""
import os, re, json, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = next((a for a in sys.argv[1:] if not a.startswith('-')), None) or sys.exit(__doc__)
VOLS = ['Practice of IR', 'Mechanics of IR', 'Imaging and Anatomy', 'Periprocedural Medicine', 'Physiology of Intervention', 'Evidence and Judgment']
def sections():
    out = []
    for v in VOLS:
        for f in os.listdir(os.path.join(ROOT, v)):
            m = re.match(r'(.+) - Chapter (\d+) - (.+)\.md$', f)
            if not m: continue
            n = int(m.group(2)); ctitle = m.group(3)
            text = open(os.path.join(ROOT, v, f), encoding='utf-8').read()
            cur = None
            for line in text.split('\n'):
                h = re.match(r'^(#{2,3})\s+(.*)', line)
                if h:
                    cur = {'v': v, 'n': n, 'ct': ctitle, 'h': h.group(2).strip(), 'lvl': len(h.group(1)), 'body': []}
                    out.append(cur); continue
                if cur: cur['body'].append(line)
    for s in out:
        b = '\n'.join(s['body'])
        b = re.sub(r'\[[^\]]*\]', ' ', b)
        s['body'] = b
    return out
AB = {'P':'Practice of IR','M':'Mechanics of IR','I':'Imaging and Anatomy','R':'Periprocedural Medicine','Y':'Physiology of Intervention','E':'Evidence and Judgment'}
ORDER = 'PMIRYE'
TOP = [
 ('portal', [
  ('tips','TIPS','P1 E2.3 E2.4 E2.5 E2.6 E2.7 E2.12 I3.6 M3.7 M3.8 M5.8 R6.5 R6.6 R6.8 Y1.5 Y1.7 Y2.5 Y2.7 Y2.8'),
  ('brto','BRTO and gastric varices','P2 E2.8 E2.9 I3.8 R7.13 Y1.4 Y1.8'),
  ('budd','Budd-Chiari and hepatic vein obstruction','P3 Y3 E2.10'),
  ('pvt','Portal and splenic vein thrombosis','P4 E2.11 I3.2 Y1.9'),
  ('porthtn','Portal hypertension and portal pressures','Y1 E2.2 I3.7 M3.7 M3.8 P1.5'),
  ('ascites','Ascites, paracentesis and encephalopathy','Y2 E2.4 R6.4 R6.5 R6.6 P16.8'),
  ('cirrhosis','The patient with cirrhosis','R6 Y1.2 Y1.3'),
 ]),
 ('tumor', [
  ('tace','Chemoembolization (TACE)','P9 E3.3 E3.4 R3.6 R7.15 Y13.6 P10.11'),
  ('y90','Radioembolization (Y-90)','P10 E3.5 R8.7 Y13.7'),
  ('ablation','Tumor ablation (RFA, microwave, cryo)','P11 M8 E3.6 E3.7 Y13.8 P10.11'),
  ('pve','Portal vein embolization and liver growth','P12 E3.8 Y13.9'),
  ('hcc','Liver tumors: HCC and metastases','E3 Y13 P9.9 P11.4'),
 ]),
 ('gi', [
  ('gib','GI bleeding embolization','P5 E4.2 E4.3 I4.3 I4.4 I4.7 R7.8 Y9.2 Y9.7'),
  ('mesisch','Mesenteric ischemia','P6 E6.19 E6.20 I4.6 Y10.4 Y10.5'),
  ('vaa','Visceral and renal artery aneurysms','P7 E4.6 Y7.4 Y8.6 P5.9'),
  ('trauma','Trauma embolization','P8 E4.4 E4.5 E6.15'),
 ]),
 ('biliary', [
  ('biliary','Biliary drainage and stenting','P13 E8.2 E8.3 E8.4 E8.5 E8.6 E8.7 I9.2 I9.3 I9.4 I9.5 M5.8 M7.7 R3.5 Y13.5 Y14.3 Y14.4 Y14.5'),
  ('chole','Cholecystostomy','P14 E8.8 I9.6 Y14.6'),
  ('gtube','Gastrostomy, GJ and feeding tubes','P15 M7.8 M7.9 I9.7 I9.8 E8.11 R1.3 R3.3 R7.9'),
 ]),
 ('gu', [
  ('neph','Nephrostomy and ureteral stents','P18 E8.12 I5.6 M3.9 M7.7 R3.5 Y14.7 Y14.8'),
  ('renal','Renal artery stenosis and renal intervention','P19 E6.17 E6.18 I5.4 Y4.8 Y8.5'),
  ('avs','Adrenal vein sampling','P20 E8.15 I5.7'),
  ('uae','Uterine embolization and postpartum bleeding','P21 E5.2 E5.3 E5.4 E5.5 I6.4 Y10.8 Y10.9'),
  ('pae','Prostate artery embolization','P22 E5.6 I6.5'),
  ('pelvicv','Varicocele and pelvic venous disorders','P23 E5.7 E5.8 I5.5 I6.7 Y11.6'),
 ]),
 ('chest', [
  ('bae','Hemoptysis and bronchial artery embolization','P24 E4.7 I8.4 I8.5'),
  ('pe','Pulmonary embolism and the right ventricle','P25 Y12 E7.2'),
  ('pavm','Pulmonary AVMs and HHT','P26 E4.8 Y12.8'),
  ('spinal',"The spinal cord's blood supply",'I8.5 P24.8 P28.6 E6.16'),
 ]),
 ('arterial', [
  ('aaa','Abdominal aortic aneurysm and EVAR','P27 E6.10 E6.11 E6.12 M5.7 Y7.5'),
  ('tevar','Thoracic aorta: TEVAR and dissection','P28 E6.13 E6.14 E6.15 E6.16 I8.2 I8.3 Y7.6 Y7.7 Y7.8'),
  ('aneurysm','Aneurysm and dissection: how the wall fails','Y7 E6.12 Y8.6 P27.2 P28.2'),
  ('pad','Peripheral arterial disease','P29 E6.2 E6.3 E6.4 E6.5 E6.6 E6.7 E6.8 I7.2 I7.3 I7.4 I7.5 R2.6 R7.2 Y4.7 Y4.9'),
  ('ali','Acute limb ischemia','P30 E6.21 R2.7 R2.8 Y10.7'),
  ('athero','Atherosclerosis and how a stenosis behaves','Y4 M3.5 M4.5 M4.6'),
  ('restenosis','Restenosis and drug-coated devices','Y5 E6.6 M4.6'),
  ('vasculitis','Vasculitis, FMD and vascular malformations','Y8 E6.18 P19.8 P26.2'),
  ('ischemia','Ischemia, reperfusion and postembolization pain','Y10 E6.16 Y9.6 Y13.6'),
 ]),
 ('venous', [
  ('dvt','DVT and iliac vein stenting','P31 E7.3 I6.7 I7.7 Y11.5 P33.5'),
  ('ivcf','IVC filters','P32 E7.4 I5.8'),
  ('svc','Central venous obstruction and SVC syndrome','P33 E7.5 I8.7 I8.8 Y11.7'),
  ('cvc','Central lines, ports and foreign bodies','P34 E7.6 I2.4 I8.7 M2.8'),
  ('dialysis','Hemodialysis access','P35 E7.7 P33.7 P34.7 Y5.6 Y8.8 Y11.8'),
  ('svd','Varicose veins and superficial venous disease','P36 E7.8 I7.7 R7.11 Y11.3'),
  ('venhtn','Venous hypertension and the calf pump','Y11 P31.2 P31.10'),
 ]),
 ('drainage', [
  ('abscess','Abscess and fluid drainage','P16 E8.9 M7.2 M7.4 M7.5 M7.6 R3.7'),
  ('pleura','Pleural effusion and empyema','P16.7 P16.8 E8.10 Y2.4'),
  ('biopsy','Percutaneous biopsy','P17 E8.13 E8.14 I2.5 M2.3 R1.3'),
  ('obstruction','Blocked bile and urine: what pressure does','Y14 M3.9 M7.7'),
 ]),
 ('foundations', [
  ('access','Vascular access and closure','M1 I2.4 I7.2 I7.6 R1.8'),
  ('tools','Needles, wires, catheters and sheaths','M2'),
  ('pressure','Measuring pressures and gradients','M3 Y4.4 Y4.5 P1.5 P3.7 P4.8 P19.3'),
  ('balloon','Balloon angioplasty','M4 E6.6 E6.8 R7.2'),
  ('stents','Stents and stent-grafts','M5 E2.5 E6.6 E7.3'),
  ('embolics','Embolic agents: coils, plugs, particles, glue','M6 Y9 R7.10 R7.14'),
  ('drains','Drains, tracts and enteral tubes: the hardware','M7 P18.11'),
  ('coag','Bleeding risk, INR, platelets and anticoagulants','R1 R2.5 R6.3 Y9.4'),
  ('lysis','Heparin, antiplatelet and lytic drugs','R2'),
  ('abx','Antibiotic prophylaxis and infection','R3'),
  ('sedation','Sedation, pain and local anesthesia','R4'),
  ('contrast','Contrast, reactions and the kidney','R5 I2.8'),
  ('catheterdrugs','Drugs through the catheter','R7'),
  ('radiation','Radiation dose and safety','R8 I1.9'),
  ('angio','Angiography, fluoroscopy and cone-beam CT','I1'),
  ('guidance','Ultrasound, CT and MR guidance','I2'),
  ('bleedphys','How bleeding stops and why embolization works','Y9'),
  ('evidence','Reading outcomes: success, patency and harm','E1'),
 ]),
]
ALSO = {
 'tips': 'transjugular intrahepatic portosystemic shunt',
 'brto': 'balloon occluded retrograde transvenous obliteration PARTO CARTO gastric varices',
 'pvt': 'portal vein thrombosis recanalization splenic',
 'tace': 'TACE DEB-TACE drug eluting beads',
 'y90': 'Y90 yttrium SIRT radioembolization',
 'ablation': 'RFA radiofrequency microwave MWA cryoablation cryo',
 'pve': 'PVE future liver remnant FLR',
 'hcc': 'hepatocellular carcinoma metastases cancer',
 'gib': 'GI bleed hemorrhage gastrointestinal',
 'gtube': 'G tube GJ tube G-tube GJ-tube PEG PRG feeding jejunostomy gastrojejunostomy cecostomy enteral',
 'biliary': 'PTC PTBD cholangiography bile duct',
 'chole': 'gallbladder cholecystitis',
 'neph': 'PCN nephrostomy ureter nephroureteral',
 'renal': 'RAS renovascular',
 'avs': 'AVS aldosterone adrenal',
 'uae': 'UAE UFE fibroids postpartum hemorrhage PPH',
 'pae': 'PAE BPH prostate',
 'pelvicv': 'varicocele pelvic congestion nutcracker gonadal ovarian',
 'bae': 'BAE hemoptysis bronchial',
 'pe': 'PE pulmonary embolism thrombectomy catheter directed thrombolysis',
 'pavm': 'PAVM HHT',
 'aaa': 'AAA EVAR endoleak',
 'tevar': 'TEVAR dissection thoracic aortic',
 'pad': 'PAD CLTI CLI claudication angioplasty',
 'ali': 'ALI thrombolysis embolectomy',
 'dvt': 'DVT May-Thurner iliac vein compression',
 'ivcf': 'IVC filter vena cava',
 'svc': 'SVC syndrome superior vena cava',
 'cvc': 'CVC PICC port tunneled catheter foreign body retrieval',
 'dialysis': 'AV fistula graft AVF AVG declot',
 'svd': 'varicose veins EVLA RFA sclerotherapy saphenous',
 'abscess': 'abscess drain collection',
 'pleura': 'thoracentesis chest tube empyema',
 'coag': 'INR platelets anticoagulation',
 'lysis': 'tPA alteplase heparin thrombolytic',
 'abx': 'antibiotics',
 'sedation': 'moderate sedation analgesia',
 'contrast': 'CIN contrast allergy CO2',
 'radiation': 'dose fluoroscopy',
 'angio': 'DSA CBCT',
}
secs = sections()
ch = {}
for s in secs:
    ch.setdefault((s['v'], s['n']), []).append(s)
titles = {}
for v in AB.values():
    for f in os.listdir(os.path.join(ROOT, v)):
        m = re.match(r'(.+) - Chapter (\d+) - (.+)\.md$', f)
        if m: titles[(v, int(m.group(2)))] = m.group(3)
bad = 0; out = []
for dom, tops in TOP:
    for tid, title, refs in tops:
        items = []; seen = set()
        for r in refs.split():
            m = re.match(r'([PMIRYE])(\d+)(?:\.(\d+))?$', r)
            v = AB[m.group(1)]; n = int(m.group(2)); k = m.group(3)
            assert not (v == 'Physiology of Intervention' and n == 6)
            if (v, n) not in titles: print('NO CHAPTER', tid, r); bad += 1; continue
            if r in seen: continue
            seen.add(r)
            if k is None:
                items.append({'v': v, 'n': n, 'ct': titles[(v, n)]})
            else:
                hit = [s for s in ch[(v, n)] if re.match(rf'{k}\.\s', s['h'])]
                if len(hit) != 1: print('BAD', tid, r, len(hit)); bad += 1; continue
                items.append({'v': v, 'n': n, 'ct': titles[(v, n)], 'h': hit[0]['h']})
        items.sort(key=lambda it: ('h' in it, ORDER.index([a for a, b in AB.items() if b == it['v']][0]), it['n'], 'h' in it, int(re.match(r'\d+', it.get('h', '0')).group()) if 'h' in it else 0))
        out.append({'id': tid, 'domain': dom, 'title': title, 'items': items})
if '-v' in sys.argv:
    for t in out:
        print('##', t['title'])
        for it in t['items']: print('   ', it['v'][:12], it['n'], it.get('h', '(whole chapter) ' + it['ct'])[:70])
if bad: sys.exit(f'{bad} references did not match')
print('bad', bad, 'topics', len(out), 'refs', sum(len(t['items']) for t in out), file=sys.stderr)
compact = [{'id': t['id'], 'domain': t['domain'], 'title': t['title'], **({'also': ALSO[t['id']]} if t['id'] in ALSO else {}), 'items': [[it['v'], it['n']] + ([it['h']] if 'h' in it else []) for it in t['items']]} for t in out]
data = json.dumps(compact, ensure_ascii=False, separators=(',', ':'))[1:-1].replace('},{', '},\n    {')
js = open(os.path.join(HERE, 'topics.template.js')).read().replace('__DATA__', data)
open(os.path.join(HERE, '..', 'topics.js'), 'w').write(js)
