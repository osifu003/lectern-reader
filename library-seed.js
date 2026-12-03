// Papers Anthony asked to have in the article library, added from Lectern (not from the atlas). Each is checked on PubMed
// on the day it was added. Lectern puts them in the shared article library (articles.js) the same way as the atlas's
// built-in papers: a summary to read until the PDF is dropped in, filed by its atlas slot. A paper removed later stays
// removed. Ids start with "a", like every article made in Lectern.
(function (root) {
  'use strict';
  const papers = [
    {
      id: 'a26169756',
      slot: 'ivc-filter',
      title: 'Caval Penetration by Inferior Vena Cava Filters: A Systematic Literature Review of Clinical Significance and Management',
      authors: 'Jia Z, Wu A, Tam M, Spain J, McKinney JM, Wang W',
      journal: 'Circulation',
      year: 2015,
      pmid: '26169756',
      doi: '10.1161/circulationaha.115.016468',
      url: '',
      design: 'systematic review (88 clinical studies, 112 case reports, MEDLINE 1970 to 2014)',
      n: '9002 patients, 15 filter types',
      followUp: '',
      outcome: 'Penetration in 19% of patients (1699 of 9002), with organ or structure involvement in 19% of those (322 of 1699). Of patients with penetration, 8% had symptoms (most often pain), 45% had none and 47% were unknown. Major complications in 83 (5%), mostly treated by surgical filter removal (63); 2 deaths.',
      takeaway: 'Caval penetration is common and often unrecognized; the roughly 1 in 10 penetrations that cause symptoms usually involve an organ and mostly needed endovascular retrieval or surgery.',
      abstract: 'Background: Limited penetration into the caval wall is an important securing mechanism for inferior vena cava (IVC) filters; however, caval penetration can also cause unintentional complications. The aim of this study was to assess the incidence, severity, clinical consequences, and management of filter penetration across a range of commercially available IVC filters. Methods and results: The MEDLINE database was searched for all studies (1970-2014) related to IVC filters. A total of 88 clinical studies and 112 case reports qualified for analysis; these studies included 9002 patients and 15 types of IVC filters. Overall, penetration was reported in 19% of patients (1699 of 9002), and 19% of those penetrations (322 of 1699) showed evidence of organ/structure involvement. Among patients with penetration, 8% were symptomatic, 45% were asymptomatic, and 47% had unknown symptomatology. The most frequently reported symptom was pain (77%, 108 of 140). Major complications were reported in 83 patients (5%). These complications required interventions including surgical removal of the IVC filter (n=63), endovascular stent placement or embolization (n=11), endovascular retrieval of the permanent filter (n=4), and percutaneous nephrostomy or ureteral stent placement (n=3). Complications led to death in 2 patients. A total of 87% of patients (127 of 146) underwent premature filter retrieval or interventions for underlying symptoms or penetration-related complications. Conclusions: Caval penetration is a frequent but clinically underrecognized complication of IVC filter placement. Symptomatic patients accounted for nearly 1/10th of all penetrations; most of these cases had organ/structure involvement. Interventions with endovascular retrieval and surgery were required in most of these symptomatic patients.',
      tags: ['IVC filter', 'complications'],
      by: 'claude',
      verifiedAt: 'https://pubmed.ncbi.nlm.nih.gov/26169756/',
      added: '2026-12-03'
    }
  ];
  if (typeof module === 'object' && module.exports) module.exports = papers; else root.LecternLibrarySeed = papers;
})(typeof self !== 'undefined' ? self : this);
