# TJ Home

A hub of tiles linking to everything I've made: https://kodabigvoice.github.io/tj-home/

Small pages without their own site live here in their own folders:

| Folder | Page |
|---|---|
| `wheel-of-names/` | Wheel of Names |
| `board-calculator/` | Board Calculator |
| `pdf-switchyard/` | PDF Switchyard |
| `hyde-park-3d/` | Hyde Park Circuit 3D |
| `hyde-park-lap/` | Hyde Park Lap Viewer |
| `vic-lap/` | VIC Lap Viewer |
| `engine-note-lab/` | Engine Note Lab |
| `family-tree/` | Family Tree (redesign: stone/teal palette, Fraunces + Inter; Linked .json file that autosaves like Prep Tracker (Ctrl+S to link, Open / drag-and-drop, "Reopen last file" bar; browser copy kept too); relationship finder; minimap; focus view; collapse/expand branches; drag cards to reorder siblings; kept in this browser as well) |
| `skyreach/` | Redirect to Skyreach at https://skyreach-game.netlify.app/ (game repo: KodaBigVoice/skyreach) |
| `skyreach-dex/` | Redirect to the Skyreach Dex at https://skyreach-game.netlify.app/dex/ (built from the game's data) |
| `lunch-queue/` | Matchday Queues |
| `timetable-maker/` | Timetable Maker |
| `reports-viewer/` | Reports Viewer (reads a form’s iSAMS “All Reports” export in the browser: reports by pupil/subject, grades grids; remembered in this browser only; staff names from Timetable Maker) |
| `mysams/` | mySAMS (prototype; `reportbook/` redirects here) |
| `house-points/` | House Points (prototype: positives and negatives with group/pupil search, category buttons and reasons for negatives, half-term totals; sample data only, saved in this browser) |
| `register/` | Register (prototype: morning register with pre-filled home-time plans, Home Time board, one-off changes, weekly patterns; sample data only, saved in this browser) |
| `prep-tracker/` | Prep Tracker, formerly Prep Scores (prep marks with live percentages, question marks and topic tracking; holds no data itself — opens and saves the user’s own .json file) |
| `assessment-tracker/` | Assessment Tracker (L.I.S.T. and test marks per question, sets compared, distributions, question analysis, re-teach list; reads Prep Tracker files and can send a test to one; holds no data itself — opens and saves the user’s own .json file) |
| `prep-scores/` | Redirect to `prep-tracker/` |
| `prep-generator/` | Prep Generator (weekly retrieval preps + answer copy): Y6 (`index.html`) and Y8B CE Core mini-exams (`y8.html`, generators in `gen8.js`) |
| `find/` | Forwards to Find…, which now lives in the **ls-tools** repo at https://ls-find.netlify.app/find/ |
| `where-is/` | Forwards old links to Find… on Netlify |

Apps with their own site (PMU, Morning Slide, Crooket, MusicLAMDA, Simple Track Builder, Vobiscum Configurator) are only linked.

**Adding a tile:** add one line to `APPS` in `index.html` (and optionally a picture to `PICS`). Tiles can be dragged into any order within their section; the order is saved per browser (`tjhome-order-v1`), and new tiles appear first in their section.

All pages on `kodabigvoice.github.io` share browser storage, so each app uses its own storage key names.
