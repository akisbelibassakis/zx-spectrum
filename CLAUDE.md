# Notes for Claude

A browser emulator of Sinclair's computers in plain JavaScript (no build step). Run `node serve.js` → http://localhost:8048
(`?machine=zx81`, `?machine=zx80`, `?timeline` to see the opening timeline again).

## Rules from the owner
- Work on branch **`v2`** (version 2.0). Never commit to `master`: GitHub Pages serves `master` (version 1.0) to people who
  have installed it. **Ask the owner before merging `v2` into `master`.** Merge `master` into `v2` now and then.
- Never remove or degrade a Spectrum feature.
- Bump `CACHE` in `sw.js` and add new files to its list whenever files change or are added.
- The owner (non-native English speaker) gives feedback on drawings from photos. Send few screenshots; batch work.

## Layout
- `js/z80.js` CPU · `js/spectrum.js` Spectrums · `js/zx81.js` ZX81 + ZX80 (class ZX80 extends ZX81) · `js/rom*.js` ROMs as base64
- `js/main.js` machine switching, keys, frame loop, file loading · `js/retro.js` Spectrum room + the booklet (page flow)
- `js/desk48.js` the 48K desk (PC real scale, phones, magnifying glass) · `js/printer.js` the ZX Printer's paper (shared by both desks)
- `js/drag.js` dragging on both desks (swap places, free places, remembered per machine + window shape in localStorage `zxDesk:<machine>|<kind>`, PUT BACK sign) · `js/desk81.js` the ZX80/ZX81 desk · `js/art81.js` SVG drawings (machines, boxes, TV, recorder, manual covers)
- `js/timeline.js` opening timeline: shelf of boxes to scale, 3D unboxing · `js/tapes.js` tape racks (IndexedDB v5)
- `js/catalogue.js` ZXInfo/ZXDB search (F2) · `css/room.css`, `css/desk81.css`
- Booklets in `index.html`: `<article class="page" data-in="zx81|zx80">`; figures from `tools/manual-figures81.js`
- Tests: `node test/sanity.js`, `node test/tape-test.js`, `node test/zx81-test.js`, `node test/printer-test.js`, `node test/drag-test.js` (all must pass)

## Decisions already made
- ROMs shipped with credit (Nine Tiles / Amstrad permission). QL comes in 2.1, with the Minerva ROM.
- Timeline shows only on the first visit (localStorage `zxTimelineSeen`), then straight to the last machine; F12 / shelf sign reopens it.
- One box per model, to scale; Interface 1 + Microdrive boxes stacked (no gap).
- ZX80/ZX81 desk on a PC: everything to one real scale (`pcDesk` in desk81.js: TV 320 mm, ZX81 167, ZX80 218, rack 110,
  manuals 150/210; rack, recorder and manual drawn at 80% of that scale); ZX80: column = rack (top) + manual (bottom left, as on every desk), recorder flat under the TV. ZX81 drawn 10% bigger than life (ZX81_BOOST). ZX81: column = rack + manual; ZX Printer
  at real size (~160 mm, from a photo; RAM pack ~90 mm) in front of/under the TV; recorder flat behind the machine. A magnifying glass on the desk (PC) brings the TV and machine up close (animated, to scale). Phones keep big TV/keyboard.
- Phones (desk81.js): upright = TV full width, a strip of gadgets (taller, ~100-120px) with the magnifying glass,
  machine full width; sideways = TV left, gadgets filling the space between, machine right; manual leftmost/bottom-left.
  Up close on phones: only the TV screen in its frame + only the keyboard (clip-path), magnifying glass between them
  (upright: keyboard 12% wider than the screen, edges off; sideways: glass above the keyboard). First time up close, a
  hint in the machine's own ROM font appears on the TV picture: "DOUBLE CLICK FOR FULL SCREEN" (double-click = fullscreen).
- How the owner likes to work: mock first (screenshots), then apply; test layouts at 1920x1080, 1400x900, 2560x1440,
  Pixel 7 upright/sideways; for "biggest machine" questions compute all arrangements (scratch script) before mocking.
- ZX80/ZX81 desk: cream "Monovision 12" B&W TV; ZX81 has RAM pack (click to remove) and ZX Printer (paper tears off as PNG).
- Each machine has its own booklet styled like its original manual (ZX81: Arial, "Chapter N - Title", Summary;
  ZX80: Helvetica Light, CHAPTER + big numeral, running heads). Opening page = quick-start instructions.

- 48K, Spectrum+ (319 mm), 128K "toastrack" (344 mm, from the Sinclair Collection's spec: 344 x 151 x 41) and Microdrive ('if1': 48K + Interface 1 + Microdrive laid out as one group, no Datacorder) desk (desk48.js, models '48', 'plus', '128', 'if1'; the other Spectrums keep room.css's grid): PC = everything real size (TV 380 mm, 48K 233 under the TV,
  rack 110, manual 150, Datacorder 157 (was 201: its cassette was drawn 128 mm; a real compact cassette is 100 x 64 mm, so 157 puts the cassette at real size; owner chose this, 2026-12-09; the desk scale did NOT grow, the printer + joystick row beside the 48K binds the width), ZX Printer case 160, Multiface 98, joystick ~108; the last two are estimates from photos), no 80%;
  left column rack over manual; right Datacorder over Multiface; beside the 48K the printer then the joystick; glass left of the 48K. The ZX Printer
  works on the 48K (port FB in spectrum.js, `zx.printer`). Phones: upright = TV, two rows of gadgets, keyboard (rows `ROW1`/`ROW2`);
  sideways = big TV left, 48K bottom right, gadgets above it. Phone sideways up close: the screen takes the whole height, the keyboard what is left. Up close: on PC the whole TV with the 48K under it, to scale, using the full window height (shelf slides away); on phones only the TV screen in its frame (.bezel) and the keyboard (.kbd); hint `zxFullHint48`. The Datacorder has a speaker grille that shakes with the tape sound.

- Datacorder (owner-approved from mocks, 2026-12-09): drawn after the **Philips D6620/30P data recorder** (about 1984; owner's photo; brand stays fictional "Datacorder"), NOT the D6260 table recorder. Size 120 x 185 mm (radiomuseum lists the D6620/30P as 120 x 35 x 185, the D6620/00 as 116 x 32 x 188, W x H x D; no Philips datasheet found), upright: silver perforated speaker grille on top (`.rspk`, shakes with the sound), smoked cassette lid (cassette 100 x 64 mm real), silver strip (speed slider, auto load, key captions), six black keys. CSS: end of css/room.css (`body.d48 .recorder:not(.builtin)`, 1em = width/330, 1 mm = 2.75em); the +2's built-in deck (`.builtin`) and the old grid rooms keep the old drawing. ZX80/ZX81: `Art81.recorder()` draws the same upright picture turned a quarter turn left (landscape 509 x 330, `REC_AR` in desk81.js), upright (turned back) on phones sideways. (The old notes above about 157 mm and the 201 mm drawing are history.)
- PC desk of the 48K / Spectrum+ / 128K (`pcL()` in desk48.js, owner-approved; found with a packing search, only the Datacorder and the rack may turn, the Multiface/printer/joystick/manual stay flat): left of the TV the Datacorder over the Multiface over the printer (printer against the computer's left side); right: the manual beside the TV, the glass under it, the joystick right of the computer, the rack beyond. About +6 to +10% scale at 1400x900 and 2560x1440 (cap 3.1 raised to 3.6); at 1920x1080 the height limits. The desk is now tight, so a drop often says NO ROOM (by design). Other desks (+2, +3, Microdrive) still use the older `pc()` layout.
- Spectrum phone sideways (`land()`): the Datacorder stands upright, as tall as both rows of gadgets together, at the left of the gadget column (about twice as big as before).

- Dragging (js/drag.js, agreed with the owner from mocks): pick up by the body, not by keys/knobs (touch: long press anywhere); drop on empty desk = nearest free
  place; drop on another thing = swap (the two stand at the two ends of the space they used together, else on each other's centre) or spring back
  ("NO ROOM"); never overlapping (tight boxes: printer/joystick insets, no shadows or drawing margins); the computer carries its reset button (not the 48K and the Microdrive machine: see below) (the reset
  button is on the machine); the Microdrive desk's computer + Interface 1 + Microdrive + ribbon are ONE piece; the ZX81 carries its RAM pack. Up close is not draggable.
- Unboxing (timeline.js): the computer is a 3D body (CSS 3D: footprint from the desk picture; `BODY` = parts with a height profile: ZX80 = thin plate + raised case on its back half,
  ZX81 = flat high back sloping to the keyboard, Spectrums = wedges; +2/+3/ZX80/ZX81 heights are estimates from photos) with the desk picture (a clone, ids kept)
  as its top face and its reset button; it stays hidden until the lid is open; sizes are fitted so it is wholly in the window on phones; at the end the real desk takes over under a 0.26 s melt; it lifts out of the tray, turns, flies and lands with its top flat to you. Microdrive machine:
  the Interface 1 is a long low slab (26 mm), the Microdrive a tall block (48/36 mm), the 48K sits ON the Interface 1 (lifts, slab slides in, comes down),
  the Microdrive lands a hand away and slides in on its ribbon. The shelf has one stacked box; it splits into the two boxes (Interface 1 275 x 176 mm, Microdrive 175 x 140 mm) that open one after the other, each with its own body in its tray.

- Timeline (owner's idea): between every two computers a thin line runs from the shelf plank (down the column on a phone upright) to a real historic event of
  that time (`GAPS` in timeline.js; instead of the C5 / Amstrad text). Box pictures (not +2, +3, QL) are the desk's own machine pictures (`boxart/*.png`, screenshots of the desk
  at 2x, placed in the box art's perspective in art81.js). Unboxing: bodies stay `display:none` until the lids are fully open (180 degrees); two boxes for the Microdrive machine.

- Unboxing box (owner-approved from mocks, js/timeline.js + css/desk81.css): the lid opens up and back on its rear hinge and STOPS AT 110 degrees (2 s, slow start), the camera
  (`perspective-origin: 50% -300px`) is high so the lid never shows edge-on; the machine rests in raised polystyrene (grain, as tall as the machine all round, pockets follow the
  machine's parts, half-circle finger notches each side, no accessories) and is uncovered as the lid rises, then lifts out and flies to its desk. Machines use 70% x 64% of the box.
  OPEN POINTS (next session): check all machines + phone upright/sideways + the Microdrive pair (left edge of the Microdrive box looked cut), +2/+3/Spectrum+/128 bodies and
  foam are still simple; real 3D models (Sketchfab/MakerWorld) were NOT used (no libraries allowed).

- App name (owner chose): **Zeddesk - Sinclair emulators in one 80s room** (title, meta, og, manifest; short_name "Zeddesk"). Sky owns the "Sinclair"/"ZX Spectrum" marks,
  so the name has neither; README says fan project. Internal names (repo, IndexedDB `zx-spectrum`, tape export format, installer) were NOT renamed. Icon + og image: see the Opening screen / icon note at the end.
- Opening screen (timeline.js `wordmark`, `NOTE`, desk81.css `.tlframe`, `.tlnote`): title framed as a black Sinclair panel with chrome rim and the rainbow in the corner; "zeddesk" is drawn
  from the real Sinclair logo (photo from the owner): wide flat letters, thin bars, close together, only i and l tall. The same shapes now draw the "sinclair" on all box art (`LOGOX` in art81.js; colours unchanged).
  The pinned paper note sits top left; with no room (short windows, narrow screens) it opens from a ? button; phone upright: under the title.
- Manuals (retro.js): open on the Quick guide (not the last page); two index tabs (cream "? Quick guide", tan "≡ Contents") above the chapter tabs, in every book; search box above the book (`.bsbox`; phone upright: left of the close
  button; short phone sideways: behind a magnifier button) searches `allPages()` = the current machine's booklet only, lists "Chapter N - Title · page", click = turn + yellow `<mark>`s (cleared on repagination/close).

- On-screen shifts latch (retro.js attachKey); both latched = Extended mode key: the ROM switches mode, then both are released after 250 ms (`unlatchBoth`), because with two shifts down the ROM ignores the next key.

- Catalogue (catalogue.js): its list belongs to a kind of computer (`listFor` = `deskMedia()`: tapes / disks / carts / tapes81 / tapes80). `machineChanged()` (called from `showMachine()` while it is open, and from `openCatalogue()` when reopened for another kind) searches the same words again for the new one. Spectrum resets while closed still send it home (`zx.onReset`).
- ZX80/ZX81 ROM files (main.js `loadFile`): recognised by their first bytes (ZX81 D3 FD 01, 8192; ZX80 21 FF 7F, 4096), also padded/mirrored to 16K/8K, also `.bin`; on the ZX80/ZX81 desk an unknown `.rom` gives an error and is never taken for a Spectrum ROM.

- ZX80/ZX81 on-screen SHIFT (desk81.js): held by a finger = down for every key until the finger lifts; a short tap on its own (under 0.6 s, no key meanwhile) = down for the next key only. drag.js: the touch long-press pickup (450 ms) is not started from a SHIFT key (`.k81[data-k="CAPS"]`, `.key.shift`).

- Keys into the catalogue/Multiface menu (screenmenu.js `screenMenuSpectrumKey`): it remembers CAPS (`menuCaps`: the ZX80/ZX81 SHIFT held or tapped, or the Spectrum's latch) so SHIFT+5-8 move, SHIFT+0 deletes, SHIFT+SPACE is BREAK, SHIFT+1 EDIT; on the ZX80/ZX81 the '.' key (named SYM) types '.' (SHIFT: ',').

- ZX80/ZX81 keys in the catalogue: the frame loop (and `Desk81.sync`, the key highlight) stops while a menu is on the screen, so desk81.js marks pressed keys itself (`markKey`); a tapped SHIFT stays down while the list is moved through (SHIFT + 5-8, 0; `navigating`), and drops after any other key. SHIFT signs are typeable in the search (`SIGNS81`/`SIGNS80` in screenmenu.js). The Spectrum's SYMBOL SHIFT signs are not (yet).

- Manuals, per machine (owner-approved from mocks): Chapter 1 of every booklet combines the machine (history, price, what is special, checked on the web) and "Using the emulator"; each Spectrum model has its own title and machine text in the one Spectrum chapter (data-for). Chapter 2 has a desk diagram + numbered list per machine, generated: `node tools/measure-desks.js` (needs Playwright + `node serve.js`; writes `tools/desk-layouts.json`), then `node tools/desk-diagrams.js` (writes into index.html between `<!-- desk:NAME -->` markers; words in `tools/desk-items.js`, shapes in `tools/desk-shapes.js`). "What every key does" tables: `node tools/key-tables.js`.
- About chapter in six parts: What this is / The people behind the machine (dedication to Sir Clive Sinclair, 1940-2021, then that machine's designers) / What the emulator stands on / The small print / The emulator / A note from the author. Names checked on the web; the year of the knighthood was not confirmed, so it is not given.
- "Keep it on your desk" (install as an app: Chrome or Edge, Safari on a Mac, Android, iPhone or iPad) is the last section of Chapter 1 (in a `div.together` so it never splits across pages) and the Quick start points to it. The Windows installer is deliberately NOT mentioned in the manuals yet.
- Search/running heads read the text as it shows (`shownText` in retro.js), not hidden data-for text.

- TV channels (owner-approved from mocks): nine, numbered by date (`CHANNELS` in main.js): 1 ZX80, 2 ZX81, 3 48K, 4 Microdrive machine, 5 QL (coming), 6 Spectrum+, 7 128, 8 +2, 9 +3; the shelf captions carry the numbers. Colour 14 TV: buttons 1-9 (PC) / on a phone upright a slim strip with left-right arrows around a 7-segment number window (`buildDigits`, retro.js); +2 TV: no buttons, the remote has 1-9, bigger screen (thin frame); +3 monitor: SOURCE (next channel); B&W TV: a numbered CHANNEL knob (art81.js `.chdial`; click = next, right click/wheel); Alt+1..9 everywhere. Channel change = a flash of static + OSD "CH n NAME". No post-it in the UI; the channels table is in Chapter 2 of every booklet (`channels()` in tools/desk-diagrams.js).
- One Spectrum object per model, made on first tuning and kept (`spectrums`, `spectrumFor`, `romStore` shared ROMs in main.js; `zx` is the one on the desk, reassigned in `setModel`; only it is run, others wait paused; ZX80/ZX81 are no longer reset on channel change). `setModel(m, true)` = start it afresh (a file loaded into it). Loading a Spectrum ROM discards the other machines (they start again when tuned).
- Opening screen: a highlighted computer (starts on the 48K): arrow keys move it, up/down the other shelf (a phone's column: up/down along it), Enter unboxes, hover moves it; QL says "coming in 2.1".

- +2 TV (owner-approved from a photo of a Sony Trinitron KV-21XRTA of 1986; brand kept fictional: SPECTROVISION, three dots + COLOUR 21): champagne-silver cabinet, thick flat black bezel, long silver flap + a small black control panel (VOLUME, COLOUR, ZOOM, POWER) along the bottom, no side speakers (owner removed them), no channel buttons (the remote has 1-9). `MM.tv` 440 mm for the +2 in desk48.js keeps the computer the same size as before (the screen is 2% smaller on a 1400 x 900 window: everything shares one scale limited by the window height). Phone up close: the +2's remote stands between the glass and the joystick (desk48.js `phoneZoom`, `if (p2)`).

## Left for 2.0
- Extra machine chapters (owner said yes): 128 menu and sound, +3 disks and +3 BASIC, Microdrive commands; chapter numbers must then differ per machine (renumber visible chapters in setManualBook, cross-references as spans).
- README: ZX80/ZX81, ROM credits, new files, tests (partly done: opening screen and manuals added).
- The logos on the desk machines themselves (index.html inline SVG, 10 copies of the old logo) could take the new flat logo too (owner asked only for the boxes).
- ZX80/ZX81 programs in the user's own libraries (folders and zips).
- Real-speed tape loading with sound (NORMAL/FAST).
- TO DO (owner, later): ZX80 and ZX81 downloads. spectrumcomputing.co.uk serves the ZXDB `/zxdb/...` files (tested: 1KBreakout.o.zip, 677 bytes, valid) but sends NO CORS headers, so the page cannot fetch them. ZXDB has 33 Available ZX80 programs (~81 KB). Idea: ship them in the repo (`zx80/`, same for the ZX81 files that are not on the archive.org mirror) and let the catalogue load them locally; needs the owner's OK on redistributing (ZXDB "Available" = distribution allowed). Until then the ZX80 catalogue shows no ZXDB titles.
- +2/+3 desks (desk48.js + css/tvs.css): +2 = 'Spectrovision Colour 21' black set (560 mm) with a remote (keys work power, channels, volume, full), case 439 mm; +3 = 'Datavision RGB 14' monitor (365 mm, tube over a control strip, no channel keys), case 440 mm; no ZX Printer on either. Sizes from the Sinclair Collection / Rigpix; the TV sizes are my estimates (CTM644 monitor ~365 mm).
- Unconfirmed proposals: ZX80/81 joystick in Cursor mode; RAM pack wobble option (off by default).
- Then ask the owner about merging `v2` → `master`.

## 2.1: the QL (plan approved by the owner; full plan: scratchpad PLAN-2.1-QL.md, no code yet)
68008 core, Minerva ROM, Vision QL monitor (front view), two Microdrives on the right of the keyboard, keyboard visible
with the rest of the machine draggable into view, cartridge rack.
- Decisions: ship Minerva 1.98 with credit + GPL notice (GPL source from 1.89; Dilwyn Jones says OK for emulators worldwide; NOT confirmed by the author Laurence Reeves: write to him / the QL Forum, remove the ROM if he says no; never ship original Sinclair QDOS). RAM: 128K default + a 640K choice. Microdrives: sector level first (QL `.mdr` is 174,930 bytes, not the Spectrum's 137,922), bit level only if a program needs it. IPC (8049) emulated as a protocol, not as a chip.
- Order (owner chose): DESK MOCK FIRST (Vision QL monitor, case, drives, rack: a few screenshots), then M1 `js/m68k.js` + `test/m68k-test.js` (Tom Harte 680x0 JSON tests, small sample committed), M2 ZX8301/ZX8302/IPC, Minerva boots, M3 keyboard/sound/clock, M4 Microdrives + rack, M5 catalogue (spike first: ZXDB/ZXInfo QL machine type and archive.org files not confirmed), M6 desk finish (drag, phones, glass, unboxing), M7 booklet, README, tests, `sw.js` CACHE.
- Desk + unboxing MOCKS approved by the owner (drawn from his photos; files in `tools/ql-mock/`: `mock.html?m=pc|up|side` desk, `unbox.html?m=box|open`, drawings in `art.js`): Vision QL monitor (slate-black, recessed bezel with two tabs, strip with small sinclair logo + VISION QL, BRIGHT knob, POWER knob + yellow light); QL case 470 mm (all matte black, round dished keys, F1-F5 column, L-shaped ENTER, curved space bar, grooved lid over the two Microdrives with the drive slots on the FRONT edge, vent ribs, embossed "QL"); cartridge rack over the manual on the left, glass on the right; the manual is the upright slate-black ring binder (silver sinclair label + white "QL / User Guide" top right; booklet pages later: white pages, black logo box top right, big QL + chapter name, narrow light justified text, blue dividers, grey side tabs). Phones: keyboard as wide as the screen, the lid/drives off the edge, draggable into view. Unboxing: box art after the owner's photo (pale grey box, black "Sinclair QL", black sinclair label, yellow guarantee sticker, QL picture), wide open box, white foam, finger notch each side, QL (long low body: keyboard wedge + flat lid) lifts out and flies to its desk; monitor, rack, manual just appear. Foam (owner-approved, 2nd mock): ONE moulded white block (bead grain) with a pocket following the machine (3 px gap, machine flush a little under the foam top) and a small shallow half-round finger notch at each END of the pocket (radius ~22 px = 19 mm, ~14 px = 12 mm deep, own foam floor); built in `tools/ql-mock/unbox.html` (foam top = one clip-path slab; walls are split in 100 px pieces because Chrome clips wide rotated layers).
- Not in 2.1: networks, serial/printer ports, disk/hard disk interfaces, snapshots.

## Known limits
- ZX80 titles in ZXDB are all under `/zxdb/` paths (post-2017) and can't be downloaded; the catalogue lists them only.
- The claude.ai artifact copy can't reach the catalogue (its CSP blocks outside APIs).

- Reset button (owner-approved): the 48K and the Microdrive machine ('if1') have NO reset button (the real 48K had none); Spectrum+, 128, +2, +3 keep it. `showKeyboard()` (retro.js) puts class `mnr` on `.desk` for 48/if1; css/room.css hides `.resetbtn` there and zeroes `.mdcable` right margin (the ribbon used to reach over the button's room). The button element stays in index.html (drag/timeline code still look it up; the unboxing skips it when its width is 0). F8 and RESET in the Multiface menu still restart every model; manuals say so per model (data-for), tools/desk-items.js `COMPUTER(.., {noreset:true})`.
- ZXDB catalogue (owner-approved): searches ask ZXDB for `availability=Available` (size 100) and show only titles that can really be loaded here (yours, or a file on the archive.org mirror); at most 40 from ZXDB. ZX81 has ~60% of its files on the mirror (`/pub/sinclair/zx81/`); ZX80 programs exist only under `/zxdb/` (spectrumcomputing.co.uk, not on the mirror, host not tested), so the ZX80 catalogue shows none from ZXDB for now.
- Title lettering (owner's final choice, after trying both): "zeddesk" in `wordmark()` (timeline.js) is the outlines of the FontStruct font "Spec" by Blue91233, **CC BY 3.0** (files + licence in `fonts/spec/`; credit in the manuals' small print and README). The Sinclair logo font (CC BY-SA 3.0) was tried and dropped.
- Opening screen (owner, latest): the pinned note "How it works" is always shown on a computer (timeline.js `build()`: if it would touch the first shelf's boxes it is made smaller, down to 72%; the ? button only where it still cannot fit, i.e. phones sideways and small/short windows, about under 1366x768); the arrow-keys hint (`.keyhint`) was removed.
- Icon and share image: the Spec letters are not readable as an icon (the Z looks like a 2; tried "zed/esk", "ze", "z", "zd"), so by the owner's rule the OLD icon is kept (black, rainbow, "ZX" in the Spectrum's font; installer icon too). `icons/og.png` is new: the desk darkened with the title panel in the middle. Icon files carry `?v=3` in index.html/manifest/sw.js.
- Opening screen when you come back (owner): no round ✕ button; leave with a click on a machine, Esc or F12. The Interface 1 / Microdrive boxes lost their pictures when pulled off the shelf (their SVG ids clashed with the hidden shelf copy): `ownIds()` in timeline.js gives the unboxing copy its own ids. +2 remote: POWER text fits (font .8em, button 4.25em x 2.5em).
- The shelf's "TIMELINE" sign (was "1980 – 1987") (desk81.css `.tlsign`, owner-approved from mocks, option C): bigger (15px), dark with four rainbow stripes at 45 degrees on its right end (`--st` = one stripe's width, 10px; 4px and 10px text on phones: portrait or height <= 520px).
- Name (owner, final): **Zeddesk** (was Zedesk; "Zed" + "desk", so it is read correctly). Name checks done: no GitHub org of that name; one small unrelated repo SamHambunan/ZedDesk; domains and trademark registers NOT checked (owner to check zeddesk.com/.app and UK IPO / EUIPO TMview). The `promo/` videos still say Zedesk and need re-recording or their end card changed.
- Repo/address (owner, final): the new public repo is **zeddesk** (`https://akisbelibassakis.github.io/zeddesk/`; source `github.com/akisbelibassakis/zeddesk`); addresses in index.html (og, "Source code"), README, docs, promo end cards and tools/key-tables.js already point there. The old repo `zx-spectrum` stays. REDIRECT DONE (owner approved, commit `bc0cd5b` on `zx-spectrum` `master`, 2026-12-09): its `index.html` is now a "This app has moved" page (list of what is new, 3 s countdown, goes to the zeddesk address with ?query and #hash, removes the old app's service worker and `zx-spectrum-*` caches, leaves IndexedDB/localStorage alone). v1 is kept as tags `v1.0` (= `904fb34`) and `v1-tv-keyboard`; to go back, revert `bc0cd5b` or reset `master` to `v1.0`. DO NOT merge `master` into `v2` any more (it would replace v2's index.html with the redirect page); the rule "merge master into v2 now and then" and the plan "ask before merging v2 into master" no longer apply. Work stays on `v2` (pushed to `zx-spectrum` `v2` and `zeddesk` `main`, owner's standing rule: push every fix to both after checking for new commits). v1 and the preview share one browser origin (akisbelibassakis.github.io): test v2 in a separate browser profile. CACHE name is now `zeddesk-vN`.
