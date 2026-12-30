# Zeddesk - Sinclair emulators in one 80s room

ZX80, ZX81, ZX Spectrum 48K / + / 128K / +2 / +3 and Microdrive emulators.

A ZX80, ZX81, ZX Spectrum 48K, Spectrum+, 128K, +2 and +3 emulator, with the ZX Interface 1 and Microdrive and the ZX Printer, in plain JavaScript that runs in the browser, with no build step and no dependencies. Each computer sits on its own desk, with its own manual; the QL is planned for version 2.1.

## Run

```bash
node serve.js
```

Then open http://localhost:8048 (add `?machine=zx80`, `?machine=zx81`, `?machine=plus`, `?machine=128`, `?machine=plus2`, `?machine=plus3` or `?machine=if1` to start on another model; `?timeline` shows the opening timeline again). Opening `index.html` directly also works: the ROMs then come from `js/rom48.js`, `js/rom128.js`, `js/romplus2.js`, `js/romplus3.js` `js/romif1.js`, `js/romzx80.js` and `js/romzx81.js`.

**ROMs:** the original ROMs are in `roms/48.rom` (16,384 bytes) and `roms/128.rom` (32,768 bytes: the 128 editor ROM followed by its 48 BASIC ROM) and `roms/plus2.rom` (32,768 bytes: Amstrad's +2 editor ROM with its start-up menu, then its 48 BASIC ROM; `plus2-0.rom` and `plus2-1.rom` as shipped with the Fuse emulator) and `roms/plus3.rom` (65,536 bytes: the +3's four ROMs, editor with the +3 menu, syntax checker, +3DOS and 48 BASIC; `plus3-0.rom` to `plus3-3.rom` as shipped with Fuse, version 4.0) and `roms/if1.rom` (8,192 bytes: the ZX Interface 1's ROM, edition 2, `if1-2.rom` as shipped with Fuse, here from the Debian `spectrum-roms` package on the World of Spectrum mirror); Amstrad allows them to be distributed with emulators. `roms/zx81.rom` (8,192 bytes) and `roms/zx80.rom` (4,096 bytes) are the ZX81's and the ZX80's ROMs, written by John Grant and Steven Vickers (the ZX81) and John Grant (the ZX80) of Nine Tiles, who keep their copyright; they too are distributed with Amstrad's permission for emulators. The ROMs are kept in the browser's local storage once loaded.

**Everything on the desk can be moved.** Pick a thing up by its body (not by a key or a knob; on a phone a long press picks up anything) and drop it. On empty desk it goes to the nearest free place; on another thing the two swap places if both fit, otherwise it springs back. Things never lie on each other. The computer moves with its reset button (and on the Microdrive desk with its Interface 1, Microdrive and ribbon, as one piece), the ZX81 with its RAM pack. Each machine remembers its places for each window shape (PC, phone upright, phone sideways); the PUT BACK sign beside the shelf's own sign brings the automatic layout back. Up close (the magnifying glass) always uses its own layout.

**The opening screen:** the title "zeddesk" is set in the "Spec" font (see the credit below) in a black frame with the Spectrum's rainbow in the corner; a pinned note tells how it works (click a box, drag things on the desk, the magnifying glass, F12) and that every machine's full instructions are in its own manual (on a short phone screen the note opens from a ? button).

**TV channels:** nine channels in the order the computers came out (1 ZX80 ... 9 +3); every computer keeps its state while you watch another. Alt + 1 to 9, the TV's own controls, the +2's remote, the +3 monitor's SOURCE button, the black and white set's channel knob. On the opening screen choose a computer with the arrow keys and press Enter.

**The manuals:** a manual opens on its Quick guide. Two index tabs, ? Quick guide and ≡ Contents, stand above the chapter tabs on every page. The search box above the book finds words in the chapters of that machine's own manual only, lists them with their page, and a click turns to the page and shows the words in yellow.

**The timeline and the shelf:** the first visit opens a timeline, a shelf with a box for each of Sinclair's computers to scale (ZX80, ZX81, Spectrum 48K, Interface 1 with the Microdrive, QL, Spectrum+, 128, +2, +3), and unboxes the computer you pick in 3D (it comes out of its box as a real body with thickness and a sloping top, turns in the air over its shadow, and lands in its own place on the desk; the Microdrive machine unboxes the Interface 1 and the Microdrive, the 48K lifts, the Interface 1 slides in under it and the Microdrive plugs in on its ribbon); later visits go straight to the last one used. The same shelf of boxes stands above every desk: a click on a box brings that computer to the desk, and the sign at its end (or F12) reopens the timeline.

**The desks** of the 48K, the Spectrum+, the 128K and the Microdrive machine (with its Datacorder left off the desk) are laid out to the real scale of life on a PC: the television (a 14-inch set, 380 mm) with the computer under it (the 48K is 233 mm wide, the Spectrum+ 319 mm, the 128K "toastrack" 344 mm), the cassette rack, the manual, the Datacorder, the Multiface One, the joystick and the ZX Printer all at their real sizes (the Multiface and the joystick measured from photos, so about). The ZX80 and ZX81 have their own desk, a cream Monovision 12 black-and-white television with the same kind of real scale (the rack, recorder and manual at 80%); the ZX81 has its 16K RAM pack (a click takes it out and leaves 1K) and a ZX Printer.

**The ZX Printer** (ZX81, 48K, Spectrum+, 128K and the Microdrive machine; port FB, the same on all of them): LPRINT, LLIST or COPY print on silver paper that comes out of the printer at its real speed, line by line, and curls over; a click on the paper tears it off and saves a picture (a PNG).

**The magnifying glass** on each of these desks brings the television and the computer up close: the rest of the desk slides away, the two grow, still to scale; the first time, a hint appears on the television's picture, in the computer's own ROM font: DOUBLE CLICK FOR FULL SCREEN. On a phone it shows only the screen in its frame and the keyboard.

**Phones:** held upright the television is full width, the gadgets are in a strip (two rows on the Spectrums) and the keyboard is full width; held sideways the television is on the left, the computer at the right with the gadgets above it (the ZX80 and ZX81: the gadgets between them). The manual's Chapter 2 shows the desk diagram that fits: one for a PC, one for a phone held upright and one for a phone held sideways, with the same numbers; it changes when you turn the phone.

**The controls:** there are no ordinary buttons; every control is a piece of 80s hardware. Hover over one for a label.

- TV channels 1-9 pick the computers in the order they came out: 1 ZX80, 2 ZX81, 3 ZX Spectrum 48K, 4 the Microdrive machine (the 48K on the ZX Interface 1 with a ZX Microdrive; cartridges only), 5 the QL (coming in 2.1), 6 the Spectrum+ (a 48K in the Spectrum+ case), 7 the 128K, 8 the +2 (Amstrad's grey 128K with its own ROMs and the Datacorder built in), 9 the +3 (Amstrad's black 128K with the 3-inch disk drive; disks only); the choice is remembered. Loading a 128K snapshot switches to the 128K by itself (on the +2 it stays a +2; a .Z80 made on a +2 picks the +2, one made on a +3 or +2A picks the +3). ZOOM (or a double-click on the picture) is full screen; POWER pauses.
- The Datacorder: STOP/EJECT opens a tape, snapshot or ROM; PLAY, REW, FF (next block), PAUSE; the counter and the tape on the reels follow the tape. The SPEED switch is NORMAL (real time), FAST (full speed while the tape plays) or INSTANT (ROM trap for standard blocks; games with loaders of their own run flat out without sound or pictures, with their edge-waiting loops skipped). AUTO LOAD resets and starts the tape on insert, at the part for the model (48K or 128K version); on the 128K and +2 a tape for the 48K only loads in 48 BASIC. Click the cassette to see its parts and blocks, and click one to wind there.
- The tape plays when a loader listens for it and stops at the end of a block when it stops listening (loader detection, after Fuse), so multi-load games find their next part waiting; when the tape has run out and a game keeps waiting, the screen offers to rewind, wind to a part or put in another tape. STOP keeps the tape still until PLAY.
- The reset button is on the side of the Spectrum+, 128, +2 and +3. The 48K and the Microdrive machine have none (the real 48K had none: you pulled the plug); F8 or RESET in the Multiface menu restarts them.
- Multiface One: the red button freezes the machine and shows its menu on the TV screen, in the Spectrum's font: SAVE (.SNA download), LOAD, TURBO, RESET, RETURN.
- The Datacorder has a speaker grille that shakes with the tape's sound (at normal speed).
- The joystick (drawn after a Competition Pro): click it to plug it in on the arrow keys (Left Alt = fire); each click (or F10) changes the kind, shown on its base: Kempston, Sinclair (Interface 2, keys 6-0), Cursor (keys 5-8, fire 0), then unplugged.
- The manual is the computer's own: each channel has its booklet, with its cover on the desk, its look and its text (tapes, disks or cartridges, keyword or 128 BASIC): the 48K's typeset like the 1982 Introduction booklet; the Spectrum+ (and the 128) after the ZX Spectrum+ User Guide (black cover, colour-coded chapters, thumb tabs); the +2 and +3 after Amstrad's manuals (the keyboard drawn in rainbow lines, a book face inside); the Microdrive machine after the Microdrive and Interface 1 manual. Each has its drawn TV screens: a quick start, getting started, the desk, the PC keys, guides to finding and loading games (catalogue, your libraries, the rack, tapes in parts) and to saving, a short course in Spectrum BASIC (every key and example checked on the emulator), and the settings. `?manual=<chapter>` (using, desk, keys, games, saving, basic, settings, about) opens it there.
- Shortcuts on the function keys: F1 manual, F2 software catalogue, F3 open a file, F4 Multiface, F6 tape play/stop, F7 rewind, F8 reset, F9 tape speed, F10 joystick, F11 full screen, Pause pauses. Volume and picture: PgUp/PgDn (or Num + -) volume, Home (or Num *) sound off/on, End (or Num /) picture: colour, black & white, green screen. The mouse wheel over the TV sets the volume (with Shift, the colour); clicking the words VOLUME and COLOUR mutes and changes the picture. The TV remembers these settings.
- On a phone or tablet, plugging in the joystick shows a touch stick (left thumb) and FIRE (right thumb). A real joystick or gamepad (USB or Bluetooth, through the Gamepad API) works as the chosen kind and hides the touch stick: press one of its buttons first so the browser sees it.
- Saving, as in 1982: press REC (F5), then SAVE from BASIC or a game's save option; it records onto a tape of your own on the rack ("<game> saves", or "My programs" after a reset). If REC is not pressed the screen asks; when a LOAD finds nothing in the recorder, the screen offers the rack's tapes. Works in full screen too.
- The cassette rack holds 32 tapes in four banks of 8 (A-D, the buttons under it), kept in the browser so they work offline: catalogue downloads, files you open and Multiface saves go onto it (when it is full the TV asks which tape makes room); MY TAPES lists them and saves or loads a `.zxtapes` backup of the whole rack. An empty place on the rack (or F2, or the empty cassette window) opens a software catalogue on the TV, drawn in the Spectrum's own font like the 128's menu (type, arrows or CAPS SHIFT+5-8, ENTER, DELETE, BREAK, or click): it searches ZXDB through the [ZXInfo API](https://api.zxinfo.dk/v5/) and loads titles whose makers allow distribution straight from the World of Spectrum mirror on archive.org. `?find=<title>` in the address opens it with a search. Your own libraries (a folder of games on a PC, or a zip on any device) are added on its first page and searched together with ZXDB, your file preferred; only the zips holding something the computer on the desk takes are offered (tapes and snapshots, on the +3 disks, on the Microdrive machine cartridges: each zip is looked inside once and what it holds is kept in the index); only their index is kept in the browser, the games stay in your folder or zip, and between visits a library is listed but not connected until you choose Reconnect (R): Chrome and Edge keep the folder or zip (File System Access) and ask for permission, other browsers have it picked again. Titles added after 2017 are listed but cannot be downloaded from a web page yet. A download holding several tapes (two sides, a levels tape, or the 48K and 128K versions) becomes one tape in parts, named after what tells the files apart.

The +2 has a black 21-inch "Spectrovision Colour 21" set with a remote, the +3 a 14-inch "Datavision RGB 14" monitor (tubes, as in the 80s), both on desks of the same kind, without the ZX Printer. The Microdrive desk is as above; elsewhere the earlier layout is left: on a PC the TV stands over the computer with the gadgets and recorder beside it; on a phone in landscape the TV sits beside the keyboard; in portrait everything is stacked.

**The +3** takes disks only: no Datacorder on the desk, a tape opened on it is refused (channels 1-4 take tapes), and the rack becomes a disk rack (32 places of its own, MY DISKS, N for a new blank +3 disk); the catalogue offers only the titles released on disk, and loads their first disk. A `.dsk` opened or dropped on any channel goes into drive A of the +3 (switching to it), and AUTO LOAD picks Loader on the menu, which boots it. A disk the computer writes to is kept on the rack as it is. The case is drawn after a photo of a real one: black, the strip with sinclair, 128K, the power light and ZX Spectrum+3, black keys in a frame further in from the left, and on the right the drive's panel with the outlined 128K and the rainbow FDD band; the drive's slot is in the front edge, not seen from above, so the panel stands for the drive: a click takes the disk out, or with none in lists the disks.

**The Microdrive machine** (channel 6, a little Microdrive drawn on its button) is the 48K on the ZX Interface 1 with a ZX Microdrive beside it on its ribbon cable, drawn after a photo of the real set: the Interface 1 shows behind the computer with its embossed logo and the raised block saying ZX Interface 1; the Microdrive has its embossed logo, ZX Microdrive and the rainbow over its front corner, and a cartridge's ridged end shows at its front when one is in (a click takes it out, or lists the cartridges). Cartridges only, as on the +3: no Datacorder, tapes refused, a cartridge rack (CARTRIDGES, N for a new cartridge, formatted exactly as the Interface 1's FORMAT leaves one), the catalogue offering the titles released on Microdrive; an `.mdr` opened on any channel goes into Microdrive 1 (switching to it), and AUTO LOAD types RUN, which loads the cartridge's `run` program.

**The +2** is drawn as one machine, as Amstrad made it: the grey case with the keyboard on the left and the Datacorder built into the right (its window, the rainbow DATACORDER label and the six square keys in the +2's order, REC, PLAY, REW, F.FWD, STOP/EJECT, PAUSE). The recorder itself moves into the case, with its counter, AUTO LOAD and SPEED switch, and the separate Datacorder leaves the desk, on the PC and on phones alike: two recorders would make it unclear which one plays, and the +2 never had a second one. The case is wider than the 128's, so its keys are a little smaller: about 15% in portrait and 20% on a phone held sideways, where the TV keeps the full height.

## Look and feel

The picture runs inside an 80s wood-cabinet colour TV with a CRT look: scanlines, a curved and vignetted glass, power on/off animation, and VOLUME and COLOUR knobs (drag or scroll; COLOUR at minimum gives a black-and-white set).
Below it sits the original rubber-key 48K keyboard with all its legends, or the Spectrum+ keyboard in either the black Spectrum+ case or the Spectrum 128's case with its heatsink and 128K badge, or the +2's grey case with grey keys, Amstrad's sparser legends and the tape deck on the right, or the same case in black for the +3 with black keys and the disk drive on the right (their extra keys such as DELETE, EDIT and the arrows press the two 48K keys they stand for). The keys can be clicked or tapped and light up when pressed from the PC keyboard; a click on CAPS SHIFT or SYMBOL SHIFT holds it for the next key.
Tapes go in the cassette recorder beside it, whose reels turn while the tape plays.

## Features

- Z80 core: all documented and undocumented opcodes (IXh/IXl, SLL, DDCB register copies), undocumented flag bits 3/5, IM 0/1/2, HALT, EI delay, per-instruction T-state counts.
- ZX80 and ZX81: the same Z80 core with the picture made by the CPU as in the real machines (FAST and SLOW), the keyboard, SAVE and LOAD of `.O` and `.80` (ZX80), `.P`, `.81` and `.P81` (ZX81) files through the ROM, the ZX Printer (port FB), the 16K RAM pack (click to remove it), and the ROMs recognised by their first bytes when you open them. Own desk, own black-and-white television and own manual for each.
- +3: Amstrad's gate array, four ROMs, port 0x1FFD (the all-RAM configurations, the high ROM bit, the disk motor) as well as 0x7FFD, the +3's own port decoding.
- The Interface 1 and Microdrive: the shadow ROM paged in on fetching 0x0008 or 0x1708 and out after 0x0700; ports 0xE7 (data), 0xEF (control and status: motor bits shifted along eight drives, GAP, SYNC, write protect) and 0xF7, after Fuse; `.MDR` cartridges (up to 254 sectors of 543 bytes and the write-protect byte), read and written as fast as the computer asks. FORMAT, CAT, SAVE and LOAD work.
- The +3's disk drive: a uPD765A controller (status 0x2FFD, data 0x3FFD) with the commands +3DOS uses (specify, sense drive and interrupt status, recalibrate, seek, read ID, read and write data and deleted data, read track, format), without DMA and with every byte ready at once, so disks load instantly; as on the real +3 the terminal count is not wired, so a transfer ends with "end of cylinder". `.DSK` images in the standard and extended CPC/+3 formats, with CRC-error and deleted sectors and weak sectors (several copies); Speedlock's +3 weak sector works with images that keep only one copy of it (after Fuse). Drive B is not fitted.
- 128K and +2: memory paging through port 0x7FFD (eight RAM banks, two ROMs, shadow screen, paging lock), 70,908 T-states per frame, AY-3-8912 sound chip (three tones, noise, envelopes).
- ULA: 69,888 T-states per frame (48K), 50 Hz interrupt, border changes drawn at their T-state (loading stripes), FLASH, BRIGHT.
- Keyboard with PC mappings (see the manual), cursor keys or Kempston joystick on the arrows.
- Beeper sound through Web Audio, plus tape noise while loading.
- Tapes: `.TAP` and `.TZX` (standard, turbo, pure tone, pulses, pure data, direct recording, pauses, loops, stop the tape, stop the tape if in 48K mode, select block for parts).
  Standard blocks load instantly through a ROM trap at `LD-BYTES`; turbo and custom loaders play the tape, run at full speed without pictures in INSTANT, where loops that only wait for the next edge are skipped up to just before it.
  On insert, the machine resets and types `LOAD ""` (on the 128K and +2 it picks Tape Loader from the start-up menu, or starts in 48 BASIC for a 48K-only tape).
- Snapshots: load `.SNA` and `.Z80` (v1/v2/v3) for the 48K, 128K and +3, save `.SNA` of the 48K and 128K, `.Z80` of the +3.

Not yet: the QL (version 2.1, with the Minerva ROM), the +2A, drive B, the Interface 1's RS232 and network, writing a disk back to a `.dsk` file (written disks stay on the rack and in its backup), memory/IO contention (some timing-critical demos and multicolour effects are off), and beam-racing paper rendering (the paper is drawn once per frame).

## Files

| File | Purpose |
|---|---|
| `index.html` | The page: the desk, the TV, the gadgets, the recorder and the manual's text |
| `js/z80.js` | Z80 CPU: all documented and undocumented opcodes and flags |
| `js/zx81.js` | The ZX81 and (class `ZX80`) the ZX80: the Z80 with the display made by the CPU as in the real machines, keyboard, SAVE and LOAD through the ROM, the ZX Printer (port FB), the 16K RAM pack |
| `js/desk81.js`, `js/art81.js`, `css/desk81.css` | The ZX80 and ZX81 desk (pictures placed in pixels; the television, the machine, the RAM pack, printer, rack, recorder, the manual) and its drawings (the boxes on the shelf, the machines, the television, manual covers) |
| `js/desk48.js`, `js/printer.js` | The 48K and Spectrum+ desk (real scale on a PC, phone layouts, the magnifying glass) and the ZX Printer's paper, shared with the ZX81 desk |
| `js/timeline.js` | The opening timeline: the shelf of boxes to scale and the 3D unboxing |
| `js/drag.js` | Dragging the things on every desk: free places, swapping places, remembered per machine and window shape, PUT BACK |
| `js/spectrum.js` | The 48K, 128K, +2 and +3 machines (the +2 is the 128K hardware with its own ROM set; the +3 adds port 0x1FFD, four ROMs and the disk controller): memory paging, ULA (video, keyboard, beeper, EAR), the ZX Printer on port FB, tape trap, loader detection and edge-loop skipping, snapshots |
| `js/inflate.js` | Loaded first: shows any error in a strip at the bottom of the screen (an installed app has no console), and unpacks zips (the browser's own `deflate-raw` where it has one, else a small decoder for older browsers such as Chrome before 103) |
| `js/fdc.js` | The +3's disk drive: the uPD765A floppy disk controller and `.DSK` disk images (read, written, saved back as extended DSK) |
| `js/microdrive.js` | The ZX Interface 1 and its Microdrives: the ports, `.MDR` cartridges, new formatted cartridges |
| `js/ay.js` | AY-3-8912 sound chip of the 128K: three tones, noise and envelopes |
| `js/tape.js` | TAP/TZX parsing into an EAR pulse stream, the standard blocks for instant loading, tape parts, and joining several tape files into one tape in parts |
| `js/main.js` | Browser front end: picture, PC keyboard, audio output, joysticks and gamepads, file loading, tape controls, function keys |
| `js/retro.js` | The TV (power, channels, knobs, static), the on-screen 48K, Spectrum+, 128, +2 and +3 keyboards (the Microdrive and the Interface 1 beside the 48K) (and moving the recorder into the +2's case), and the manual (fixed-shape pages, one or two at a time, longer chapters flowed onto more pages) |
| `js/screenmenu.js` | Menus drawn on the Spectrum's own screen in the ROM font: the Multiface menu and the catalogue |
| `js/catalogue.js` | Software catalogue: searches ZXDB through the ZXInfo API and loads games from the World of Spectrum mirror on archive.org |
| `js/library.js` | Your libraries: folders and zips of your own games, indexed (names and places only, ZIP64 too), searched with ZXDB, reconnected on request |
| `js/tapes.js` | The cassette rack: four banks of 8 tapes kept in the browser (IndexedDB), recording SAVEs, `.zxtapes` backups; on the +3 the disk rack and on the Microdrive machine the cartridge rack (their own 32 places, written disks and cartridges kept, new blank ones) |
| `js/textfix.js` | Undoes the text enlargement of in-app browsers (Messenger and others) |
| `js/rom48.js`, `js/rom128.js`, `js/romplus2.js`, `js/romplus3.js`, `js/romif1.js`, `js/romzx81.js`, `js/romzx80.js` | The ROMs as scripts, so `index.html` also works opened straight from disk |
| `roms/48.rom`, `roms/128.rom`, `roms/plus2.rom`, `roms/plus3.rom`, `roms/if1.rom`, `roms/zx81.rom`, `roms/zx80.rom` | The original ROMs |
| `css/retro.css` | TV, keyboards, the computers' cases (the +2 with its built-in Datacorder, the +3 with its disk drive, the Microdrive and the Interface 1) and cassette recorder styling |
| `css/room.css` | The room's layout for PC, phone in landscape and phone in portrait; the gadgets, the manual, the rack, the touch joystick; the 48K desk's magnifying glass and slide-away |
| `test/zx81-test.js` | ZX81 and ZX80: boot, BASIC, SAVE and LOAD, LPRINT and COPY on the ZX Printer: `node test/zx81-test.js` |
| `test/drag-test.js` | The geometry of dragging: nearest free place and swapping places: `node test/drag-test.js` |
| `js/deskql.js`, `js/artql.js`, `css/deskql.css`, `test/ql-desk-test.js` | The QL's desk (the Vision QL monitor, the keyboard, sound) and its drawings; `node test/ql-desk-test.js` drives the page with Playwright |
| `js/qlmdv.js`, `js/qlcarts.js` | The QL's Microdrives: the cartridge images (`.mdv`, 174,930 bytes) and the tape model (gaps, bytes, writing), and the cartridge panel on the QL desk (two drives, your kept cartridges, a new blank one, open / save as a file) |
| `js/ql.js`, `js/romql.js`, `test/ql-test.js`, `tools/ql-test.html` | The QL itself (68008 + ZX8301/ZX8302 chips + the keyboard controller in software + the Minerva ROM), not yet in the room: `node test/ql-test.js` boots it, presses F1, types `PRINT 2+2` and checks the picture; `tools/ql-test.html` runs it in a browser page |
| `js/m68k.js`, `test/m68k-test.js` | The 68008 CPU for the coming QL, and its test against Musashi's results (`test/m68k/`, made by `tools/gen-m68k-vectors.py`): `node test/m68k-test.js` |
| `test/printer-test.js` | The ZX Printer on the 48K: COPY prints the screen as 176 rows of 256 dots: `node test/printer-test.js` |
| `boxart/` | Pictures of the desks' computers (screenshots at 2x) used on the boxes of the shelf |
| `fonts/spec/` | The "Spec" font (Blue91233, CC BY 3.0) and its licence, the source of the title lettering |
| `promo/` | Scripts and clips for the promo videos (see its own README) |
| `docs/` | Design mock-ups and notes |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installable app: offline cache, app details and icons |
| `tools/desk-diagrams.js`, `desk-items.js`, `desk-shapes.js`, `measure-desks.js`, `desk-layouts.json` | The desk diagrams and numbered lists in the booklets, drawn from the real desks |
| `tools/key-tables.js` | The "What every key does" tables in the booklets |
| `serve.js` | Tiny static file server: `node serve.js [port]` |
| `installer/` | Windows installer: `build.ps1` makes `dist\ZX-Spectrum-Setup.exe` with IExpress; `install.ps1` / `uninstall.ps1` install for the current user without admin rights |
| `manual/` | The manual's TV-screen figures, taken from the emulator in black and white (`fig-menu128.png`, `fig-menuplus2.png`, `fig-menuplus3.png`: the menus) (`fig-catalogue.png` and `fig-search.png` from the catalogue in the browser) |
| `tools/manual-figures.js` | Makes the manual's TV-screen figures: types on a 48K as the manual says and saves each screen in black and white: `node tools/manual-figures.js` |
| `tools/list-basic.js` | Lists the blocks of a TAP/TZX file and prints any BASIC program in it as text |
| `test/sanity.js` | Quick CPU checks: `node test/sanity.js` |
| `test/cpm.js` | CP/M harness for the ZEX exercisers: `node test/cpm.js test/zex/zexall.com` (about 5 minutes) |
| `test/tape-test.js` | Builds `hello.tap` and loads it both instantly and in real time: `node test/tape-test.js` |
| `test/shot.html` | Screenshot helper: shows the page with a tape in (`?state=tape`), the Multiface menu (`menu`), the manual (`manual`) or the catalogue (`catalogue`); `&w=390&h=844` sets the frame size |
| `test/headless.js` | Run a game without a browser and save the screen as BMP |

## Test status

- ZEXDOC and ZEXALL: all 67 groups pass (documented and undocumented flags).
- The ZX81 and ZX80 boot, run BASIC, SAVE and LOAD, and print on the ZX Printer; the 48K prints too (`node test/zx81-test.js`, `node test/printer-test.js`).
- ROM boots to the copyright screen; BASIC accepts typed input. The +2 boots to its menu ("(c)1986, (c)1982 Amstrad Consumer Electronics plc") and 128 BASIC prints. The +3 boots to its menu ("(c)1982, 1986, 1987 Amstrad Plc.", "Drives A: and M: available.") and +3 BASIC prints.
- `hello.tap` loads and auto-runs through the instant ROM trap, through real-time pulse loading (about 10 s emulated, with loading stripes) and as a loader of its own with edge loops skipped; tapes in parts and stop blocks are checked too (`node test/tape-test.js`).
- With the Microdrive: FORMAT, SAVE, CAT and LOAD on a new cartridge; Sudoku and Bridge Player 3 load from the catalogue and start with RUN.
- On the +3, from disk: RoboCop (Speedlock's weak sector), Chase H.Q. (downloaded through the catalogue) and Rainbow Islands load and run.
- Checked from the catalogue: Zynaps, Renegade, Target: Renegade, NARC and Sai Combat load on the 48K and the 128K (Speedlock 4 and 7, Hewson and turbo loaders, multi-load levels); on the +2, Where Time Stood Still (128K) and Zynaps (48K, in 48 BASIC).

## Install it

On https://akisbelibassakis.github.io/zeddesk/ Edge and Chrome offer **Install** (the icon at the end of the address bar, or the menu); phones offer **Add to Home screen**. The installed app has its own window and icon (on phones and tablets it opens full screen, without the status and navigation bars), works offline (except the catalogue), and updates itself.

## ROM credits

Zeddesk needs the computers' own ROMs, so they are in the repository (`roms/`, and as scripts in `js/rom*.js`). They are not mine. Who made each one, and why it may be here:

| Computer | File | Made by | Permission |
|---|---|---|---|
| ZX Spectrum 48K | `roms/48.rom` | Sinclair Research (BASIC by Steve Vickers of Nine Tiles) | Amstrad allows it with emulators |
| ZX Spectrum 128 | `roms/128.rom` | Sinclair Research and Investrónica | Amstrad allows it with emulators |
| ZX Spectrum +2 | `roms/plus2.rom` | Amstrad | Amstrad allows it with emulators |
| ZX Spectrum +3 | `roms/plus3.rom` | Amstrad | Amstrad allows it with emulators |
| ZX Interface 1 | `roms/if1.rom` | Sinclair Research | Amstrad allows it with emulators |
| ZX81 | `roms/zx81.rom` | John Grant and Steven Vickers, Nine Tiles | Nine Tiles keep the copyright; shared with Amstrad's permission for emulators |
| ZX80 | `roms/zx80.rom` | John Grant, Nine Tiles | Nine Tiles keep the copyright; shared with Amstrad's permission for emulators |
| Sinclair QL (coming in 2.1) | `roms/minerva.rom` | Laurence Reeves (Minerva 1.98, a re-write of QDOS) | Free software, GNU General Public License version 2 or later: his notice, the licence and the complete source are in `roms/minerva/` |

The files are the ones that come with the Fuse emulator (the Interface 1 ROM through the Debian `spectrum-roms` package). If a rights holder wants a ROM removed, open an issue and it goes at once; Zeddesk then asks the visitor to load the file by hand (F3). The QL's Minerva ROM (version 2.1) will be added with its own GPL notice and its author's credit.

## Licence

The Zeddesk code is released under the MIT licence (see `LICENSE`). The licence covers the Zeddesk code only: the ROMs, the "Spec" font and anything else credited in this README keep their own terms.

## Disclaimer

The title lettering is adapted from the font "Spec" by Blue91233 (https://fontstruct.com/fontstructions/show/1448628), licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/): the letters were drawn as shapes. The font and its licence are in `fonts/spec/`.

"Zeddesk" is a fan project, not made, endorsed or supported by Sky, Sinclair Research or Amstrad; ZX Spectrum and Sinclair are trademarks of their owners. The ROMs are copyright Amstrad, who allow them to be distributed for use with emulators. Games come from the World of Spectrum archive and only titles whose makers allow distribution are offered. Catalogue searches go to [ZXInfo](https://zxinfo.dk); there is no tracking.
