# Lectern Reader

A read-aloud book reader that runs entirely in the browser. It reads EPUB, PDF, Word, text, Markdown and HTML
files aloud with Google's Gemini speech models (Flash-Lite by default) or Chirp 3 HD voices, highlights the sentence and word being spoken, and can be installed
as an app on a phone or computer.

There is no server and no build step: the folder is a static site.

## Run it

Any static host works (Cloudflare Pages, Netlify, GitHub Pages, your own server): upload this folder as it is.
It must be served over `https://` (or `http://localhost`) for offline support and installation.

To try it on your own computer:

    cd lectern
    python3 -m http.server 8000
    # then open http://localhost:8000

## Turn on natural voices

Without a key the app uses the device's built-in voice. For Google's voices:

1. Open https://aistudio.google.com/apikey, sign in with a Google account and create an API key.
2. In the app, open Settings, paste the key and press Save.

The app asks Google which speech models the key offers and picks the cheapest (Gemini Flash-Lite when it is
offered). The same key reads scanned PDFs and page photos. If the Cloud Text-to-Speech API is also enabled in
the key's Google Cloud project, Chirp 3 HD appears as a second voice engine.

The key is stored only in the browser and is sent only to Google. Usage beyond Google's free allowance is
billed to the key's project.

## Sync across devices (Google Drive)

Books, chapters and reading positions can follow you to every device through your own Google Drive. They are
kept in Drive's hidden app data folder (scope `drive.appdata`), which only this app can open; nothing goes to
any other server. Your Google API key and voice settings (voice engine, voice, language, narration style and
speed, Skip text) travel the same way, so a new device has them as soon as you sign in. Saved audio and display settings
(font, size, theme, highlight options) stay on each device.

One-time setup, on a computer:

1. Open https://console.cloud.google.com/projectcreate and create a project (for example "Lectern").
2. In APIs & Services › Library, enable **Google Drive API**.
3. Open **Google Auth Platform**, press Get started: app name, your email as support and contact email,
   Audience **External**. Under Audience, add your own Gmail as a test user.
4. Under **Clients**, create a **Web application** client. Authorized JavaScript origins: the site's origin
   (for example `https://osifu003.github.io`). Authorized redirect URIs: the app's address
   (for example `https://osifu003.github.io/lectern-reader/`), used when the app runs from the home screen.
5. Copy the client ID. Either paste it in Settings › Sync on each device, or put it in `DRIVE_CLIENT_ID` at the
   top of the sync section in `app.js` so every device has it.

Then press **Sign in with Google** in Settings on each device. A Google sign-in lasts about an hour; after that
the app shows a Reconnect bar, and opening the Library reconnects by itself in a browser tab. Changes made while
disconnected or offline are kept and sent on the next sync.

How sync decides: a book added on one device is uploaded and appears on the others; a book changed later (more
scanned pages read) replaces the older copy; a book removed on one device is removed everywhere (kept for 180
days as a deletion record); for each book the most recent reading position wins. For the key and each voice setting, the most recent change
made by hand on any device wins (kept in `prefs.json`). In Settings, "Remove from this device" clears the key here
only (this device then stops taking it from Drive until you save a key here again); "Remove from all devices" clears
it everywhere on their next sync. Signing out keeps the key on that device.

## Book folders

The Library lists each book once. A book that came as separate chapter files is a folder: tap it and its chapters
open as a contents list, numbered the way the book numbers them (1, 2, 3 … 10, not 1, 10, 2), with front matter such
as a preface first and an index or appendix last. A book that is one file opens to the chapters inside it.

How chapters find their book (`shelf.js`):

- From the file name: "Kandarpa Handbook - Chapter 3 - Arterial Access", "Ch03_Arterial_Access", "Abrams Chapter IV
  Aortic Arch" give the book, the chapter number and a tidy title. ScienceDirect/ClinicalKey downloads
  (1-s2.0-B978…-main.pdf) are matched by the book's ISBN in the name, titled from the PDF's own title, and the book is
  named from the PDF's subject line.
- From the first page, when the name says nothing: a line such as "Chapter 12 Thoracic Duct Embolization".
- Two or more chapters of the same book become a folder by themselves; "Kandarpa" and "Kandarpa Handbook" count as the
  same book. Files added together that are numbered chapters, or share a name, go into one folder (named "New book"
  when they share nothing, ready to rename).
- A PDF with bookmarks is split at its bookmarks, so its chapters carry their real titles; other PDFs are read ten
  pages at a time as before.

In the reader, a chapter in a folder shows the book's title, "Chapter 3" and the chapter's title; the contents list at
the top lists the whole book, and Next chapter and continuous listening carry on into the next chapter file.

Edit on any book: rename it, change a chapter's number or title, move chapters up or down, move a chapter to another
book (or a new one, or on its own), add a chapter from the library, remove one, or take a folder apart (its chapters
stay in the library). "New book folder" starts an empty one.

"Remove duplicates" finds chapters that were added more than once (the same chapter number and title in one book, or
exactly the same text anywhere) and lists them, chapter by chapter, before anything is removed. The copy added most
recently stays; if an older copy holds a more recent reading place, that place moves to the copy that stays, and a
number, title or order set by hand on the old copy carries over. Removals reach other devices through sync like any
other removal. Books on their own that only share a name are left alone.

The arrangement is kept apart from the books (`lectern.lib` in the browser, `library.json` in Drive sync), so
reorganizing never re-uploads a book. Nothing is written until you change something: every device works out the same
folders from the same books, and a change made by hand wins on every device (newest change per folder and per chapter).
App versions from before folders ignore `library.json` and keep the plain list. Backup files include the folders.

## Domain folders

The Library has two views, switched at the top: Books (the folders above) and Domains. Domains files everything by
subject into ten folders: Liver and portal system; Liver and tumor therapy; GI and mesenteric; Biliary and enteral;
Genitourinary and pelvic; Chest and pulmonary; Aorta and arteries; Veins and access; Drainage and biopsy; Foundations.
A last folder, Not sorted, holds what fits none of them. Inside a domain, book chapters come first, grouped by book and
in chapter order, then articles and other files. Book folders keep working as before; domains are another way to browse
the same library.

Drop files anywhere on the page and each is filed to its best domain; a note shows where each one went, with a menu to
move it in one tap. Drop files on a domain folder itself to put them all there. Every item in the Domains view has the
same Move menu.

How a file finds its domain (`domains.js`):

- Chapters of the IR book series (by volume name and chapter number, even in a renamed folder) follow a table made for
  the series.
- Everything else is scored by words that belong to each domain: the file name counts most, then the PDF's own title,
  subject and keywords, then the opening pages. Capital terms such as TIPS or PE count only in capitals. Nothing is
  written for these; every device works out the same answer from the same file.
- When the words are not clear enough and a Google key is set, Gemini (the cheapest model already in use for scanned
  pages) is asked to pick the domain, at most 25 files per drop. "Sort the … left with Google" does the same for whatever
  is left in Not sorted. Without a key, unclear files go to Not sorted.

A domain chosen by hand or by Gemini is kept apart from the books (`lectern.domains` in the browser, `domains.json` in
Drive sync); the newest choice per item wins on every device, and removing a book removes its choice. Older app
versions leave `domains.json` alone. Backup files include domain choices.

## Top-level folders and the topic index

Books opens on three kinds of folder:

1. **Journal articles and trials**: every journal article, trial and guideline, in its organ-system domain.
2. **IR book series**: the procedure-first series, with a Topics folder first and then its six volumes in order
   (Practice, Mechanics, Imaging and Anatomy, Periprocedural, Physiology, Evidence and Judgment). A chapter counts as
   part of the series when its book name is one of the six volumes.
3. Every other book, in a folder of its own, as before.

Topics (`topics.js`) gathers one subject from all six volumes. Open a topic, such as "Gastrostomy, GJ and feeding
tubes", and it lists every part of the series that covers it, grouped by volume: whole chapters ("Whole chapter") and
single sections ("8. Enteral tubes: gastrostomy, jejunostomy and cecostomy", Mechanics of IR chapter 7). Tap a row and
the chapter opens at that section. A section can sit under several topics. The box at the top finds a topic by its
name, a common short form (G-tube, PEG, TACE, IVC filter) or a word in its sections' headings. A part whose chapter
isn't in this browser's library shows as "Not in your library".

The 67 topics follow the ten domains. They are built from the chapters' own "## N. Title" headings by
`tools/build_topics.py`, which checks every reference against the chapter files (`python3 tools/build_topics.py
<folder of volume folders>`). The index matches sections by their titles, so it works on chapters that are already
in the library, on every device, and nothing new is stored or synced. When a heading in a chapter file had no blank
line above it, earlier versions read it as part of the paragraph above; the index still finds it there and opens at
that sentence, and files added from now on make every heading a section of its own.

## Articles view

The Library has three views: Books, Articles and Domains. Journal articles (anything in the shared article library
below, including summaries waiting for their PDF) sit together in Books under one folder, Journal articles and trials,
which opens to the same organ-system domains as the Articles view.
Articles lists them on their own, in the same organ-system domains, showing only the domains that hold articles,
newest paper first, each with its journal and year. Every article keeps its Edit menu (plain-language version,
"Not a journal article", remove) and has a Move menu; a move is the same domain choice the Domains view and the atlas
use. "Sort the … articles left with Google" in this view sorts only the articles under Not sorted. Domains still shows
book chapters and articles together by subject.

## Journal article library (shared with the Ashclare Anatomy Atlas)

Journal articles live in one library that Lectern and the Ashclare Anatomy Atlas both read and write. Both apps sign in
with the same Google client, so they share the same hidden Drive app data folder, and the library is two kinds of file
there:

- `ir-articles.json`: `{ "format": "ir-articles", "v": 1, "items": { "<id>": Article } }`
- `ir-article-<id>.pdf`: the article's PDF, when one has been added (Drive appProperties `article=<id>`,
  `kind=article-pdf`).

An Article holds: `id`, `t` (ms, when its details last changed), `gone` (true once removed), `title`, `authors`,
`journal`, `year`, `pmid`, `doi`, `url`, `abstract`, `design`, `n`, `followUp`, `outcome`, `takeaway`, `tags`, `by`,
`verifiedAt`, `added`, `from` (`lectern` or `atlas`), `domain` + `dt` (one of Lectern's ten domains, and when it was set),
`slot` + `st` (the atlas's procedure slot, and when it was set; empty means the atlas should sort it), and `pdf`
(`{ file, name, size, type }`) + `pt`.

How the two copies merge (`articles.js`): the details, the domain, the slot and the PDF each keep their own newest change,
so a move in one app never undoes an edit in the other. A removal wins only over older changes and is kept for good, so
a removed article does not come back by itself. Each app writes its own field (Lectern the domain, the atlas the slot)
and fills the other one only while it is empty. Ids from the atlas are `seed-…` and `p-…`; ids made in Lectern start
with `a`.

What Lectern does:

- The atlas's 44 built-in papers (`atlas-seed.js`) are in the library from the start, each in its domain.
- Papers added on request from Lectern (`library-seed.js`, ids starting with `a`) come in the same way, once each: a
  summary filed by its atlas slot, replaced by the full text when the PDF is dropped in.
- Papers saved in the atlas, and atlas removals, are read once from the atlas's own `ashclare-atlas-state.json`.
  Lectern never writes that file.
- A PDF dropped on its own that carries a DOI or PMID joins the library: its details are looked up on Europe PMC, its
  PDF goes to Drive, and the atlas sees it next time it syncs. Edit on any PDF has "Add to article library" or
  "Not a journal article" to correct the guess.
- An article with no PDF yet is shown as a readable summary (study, result, why it matters, abstract). When a PDF for it
  reaches Drive from either app, Lectern swaps the summary for the full text.
- Removing an article in either app removes it, and its PDF, in both.

### Plain-language versions

Every journal article added in Lectern also gets a plain-language version: the whole paper rewritten in everyday words
by Gemini with the Google key saved in Settings (the cheapest Flash model the key offers, the same one used for scanned
pages). It is a translation, not a summary: every finding, figure, limitation and conclusion is kept, technical terms are
explained where they first appear, and reference lists are copied unchanged. `plain.js` checks each part for the
decimals, percentages and values after =, < or > of the original; a part missing any is asked for again, and figures
still missing are listed at the end of that part, so nothing is lost.

The plain version is its own item (`plain-<original id>`, with `plainOf` set), so it plays, keeps its place and syncs
like any book. The library lists it under its original in both views, and the contents menu at the top switches between
Original and Plain language. Removing an article removes its plain version too. Edit on an article has
"Make plain-language version", "Write it again" and "Remove plain version". Without a key, articles wait in a queue and
are written once a key is saved; a lost connection or a busy Google pauses the queue until the next visit.

A typical 8 to 10 page paper is cut into about 5 or 6 requests of about 1,400 words each.

### The original paper

An article whose PDF is in Lectern (dropped in here, or reached Drive from the atlas or another device) shows a bar over
the reader with Text | Original pages, and Download original. Original pages shows the PDF's real pages, figures and
tables as printed, drawn with pdf.js a few pages at a time, with − and + to zoom; it opens at the page where the chapter
being read starts, and narration keeps playing the text. Download original saves the PDF. Edit on the article has
Download original too. Neither is offered on plain-language versions, which have no PDF.

The PDF is kept on the device (IndexedDB store `originals`) once it has been dropped in or fetched from Drive once, so
it opens offline after that. On another device it is fetched from Drive the first time, which needs the Google sign-in
to be current. Removing the article in either app removes the kept copy.

### Looking up evidence

The OpenEvidence button at the top, and the link under "Add a book" in the Library, open OpenEvidence
(https://www.openevidence.com/) in a new tab. When it points you to a paper, download its PDF and drop it on Lectern (or
use Choose a file): it joins the article library, is filed in its domain, and gets its plain-language version, as above.

## Word highlight

Google's voices send audio only, with no word positions, so the word highlight is timed from the audio itself
(`align.js`): it finds where speech starts and ends and where the voice pauses, matches those pauses to the
passage's punctuation and paragraph breaks, and spreads the words between pauses by an estimate of how long each
takes to say. It follows the audio's own clock, so pausing and speed changes stay in step. It is still an estimate
within each stretch between pauses, usually within a word of the voice.

## Skip text

Settings › Skip text has six switches for text that is shown on the page but not read aloud: round, square and curly
brackets, web addresses, superscripts and subscripts, and vertical text. Skipped text stays visible, dimmed, and the word
highlight moves only over what is spoken. The choices travel with the voice settings through Drive sync.

How each is found (`skip.js`):

- Brackets: matched pairs, nested or not. A closing bracket with no opener (a list's "a)") is ignored, and a bracket
  that never closes is ignored, so a stray "(" never silences the rest of a paragraph.
- Web addresses: anything starting with http://, https://, ftp:// or www., a DOI, or a domain followed by a path
  (example.org/page). A bare name such as Amazon.com is read, since in prose it is usually a word.
- Superscripts and subscripts: in PDFs, from each piece of text's size and baseline compared with the full-size text
  beside it; in EPUB and HTML, from sup and sub tags and note links; in Word files, from raised and lowered runs; in
  scanned pages read by Gemini, from tags the model is asked to add; and ¹²³ typed as characters anywhere. Note and
  citation numbers are skipped; exponents and formulas (x², m³, H₂O) and ordinals (21st) are still read.
- Vertical text: PDFs only, text turned across the page's main direction (margin stamps, rotated side labels).

Superscripts and vertical text are recorded when a book is added, so books added before this feature need adding again
for those two; brackets and addresses work on every book.

Tests: `node --test tests/*.test.js`

## How it works

- `index.html`, `app.css`, `app.js`: the whole app.
- `sync.js`: Google Drive sync (merge rules and a small Drive client); `tests/` covers it.
- `skip.js`: Skip text (what is left out of narration, and sentence splitting); `tests/skip.test.js` covers it.
- `shelf.js`: book folders (which book a chapter belongs to, its number, the order); `tests/shelf.test.js` covers it.
- `domains.js`: domain folders (the ten domains, the series table, sorting by words, the Domains view); `tests/domains.test.js` covers it.
- `topics.js`: the topic index for the IR book series (built by `tools/build_topics.py`); `tests/topics.test.js` covers it.
- `sw.js`, `manifest.webmanifest`, `icons/`: offline support and installation.
- `vendor/`: pdf.js 3.11.174 and JSZip 3.10.1, used to open PDF, EPUB and Word files.

Speech is requested a passage at a time, a few passages ahead of the listener,
and played back to back. Every passage is saved in the browser after it is first heard, so replaying costs
nothing and saved chapters play offline. Playback speed is applied by the browser, so changing speed never
re-requests audio.

Books, reading positions and saved audio live in the browser's storage on each device. Drive sync, or "Save a
backup file" in the Library, moves a library to another device.
