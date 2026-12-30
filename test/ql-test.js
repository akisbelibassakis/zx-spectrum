// The QL (js/ql.js): boots the Minerva ROM headless, presses keys, checks the screen. `node test/ql-test.js [--png out.png] [--frames N]`
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const QL = require('../js/ql.js');
const args = process.argv.slice(2), arg = n => (args.includes(n) ? args[args.indexOf(n) + 1] : null);

const ql = new QL();
ql.loadROM(new Uint8Array(fs.readFileSync(path.join(__dirname, '..', 'roms', 'minerva.rom'))));
ql.reset();
const frames = n => { for (let i = 0; i < n; i++) ql.runFrame(); };
const press = (name, frames_ = 3) => { ql.key(name, true); frames(frames_); ql.key(name, false); frames(frames_); };
const type = text => { // the keys of a text; capitals and the shifted signs hold SHIFT
  const SH = { '!': '1', '"': "'", '£': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', '_': '-', '+': '=', ':': ';', '<': ',', '>': '.', '?': '/', '{': '[', '}': ']', '|': '\\' };
  for (const ch of text) {
    let k = ch, shift = false;
    if (ch === '\n') k = 'ENTER'; else if (ch === ' ') k = 'SPACE';
    else if (ch >= 'A' && ch <= 'Z') { k = ch.toLowerCase(); shift = true; } else if (SH[ch]) { k = SH[ch]; shift = true; }
    ql.setModifier('shift', shift); press(k); ql.setModifier('shift', false);
  }
};
const png = (file, px, w, h) => { // a plain RGBA PNG
  const raw = Buffer.alloc(h * (w * 4 + 1)); const b = Buffer.from(px.buffer, px.byteOffset, px.byteLength);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; b.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = buf => { let c = 0xFFFFFFFF; for (const x of buf) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
};
const shot = file => { const px = new Uint32Array(512 * 256); ql.render(px); png(file, px, 512, 256); };
const hash = () => { let h = 2166136261; for (let i = 0; i < 0x8000; i++) h = Math.imul(h ^ ql.ram[i], 16777619) >>> 0; return h; };

let bad = 0; const check = (n, c) => { if (!c) { bad++; console.log('FAIL', n); } else console.log('ok  ', n); };
const RED = 0xFF0000FF, GREEN = 0xFF00FF00, WHITE = 0xFFFFFFFF, BLACK = 0xFF000000;
// count the pixels of a colour in a rectangle of the 512 x 256 picture
const count = (col, x0, y0, x1, y1) => { const px = new Uint32Array(512 * 256); ql.render(px); let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (px[y * 512 + x] === col) n++; return n; };

ql.seconds = 2082624000;                     // a fixed clock, so the boot screen does not change from run to run
frames(+arg('--frames') || 250);
if (arg('--png')) shot(arg('--png').replace(/\.png$/, '-boot.png'));
check('boot: the monitor/TV menu is drawn (red box, white text)', count(RED, 0, 190, 512, 256) > 1500 && count(WHITE, 0, 190, 512, 256) > 400);
check('boot: the RAM test found 128K (sv_ramt = 40000)', ql.read8(0x28000 + 32) === 0 && ql.read8(0x28000 + 33) === 4);
press('F1', 4); frames(500);                       // F1: monitor mode; Minerva looks for a boot file on mdv1 and finds no cartridge
if (arg('--png')) shot(arg('--png').replace(/\.png$/, '-basic.png'));
check('SuperBASIC: window #2 white, window #1 red, command window black', count(WHITE, 8, 8, 248, 190) > 40000 && count(RED, 264, 8, 504, 190) > 40000 && count(BLACK, 0, 215, 512, 256) > 8000);
type('PRINT 2+2\n'); frames(60);
if (arg('--png')) shot(arg('--png').replace(/\.png$/, '-print.png'));
check('typed text is echoed in green in the command window', count(GREEN, 0, 200, 100, 230) > 20);
check('PRINT 2+2 prints a 4 (white on red, top of window #1)', count(WHITE, 258, 0, 272, 12) > 6);
type('MODE 8\n'); frames(60); check('MODE 8 sets the ZX8301 to 256 pixels', (ql.mcStat & 8) !== 0);
type('BLOCK 60,40,20,20,4\n'); frames(30); check('mode 8: a green BLOCK is drawn', count(GREEN, 0, 0, 512, 256) > 1500);
type('MODE 4\n'); frames(60); check('MODE 4 goes back to 512 pixels', (ql.mcStat & 8) === 0);
type('BLOCK 60,40,20,20,4\n'); frames(30); check('mode 4: a green BLOCK is drawn', count(GREEN, 0, 0, 512, 256) > 1500);
if (arg('--png')) { type('MODE 8:PAPER 0:CLS\nFOR i=0 TO 7:BLOCK 28,60,i*30+8,20,i:NEXT i\n'); frames(80); shot(arg('--png').replace(/\.png$/, '-colours.png')); }

// ---- Microdrives: a new cartridge (made by js/qlmdv.js) is saved to, read back, and kept; then the same in a second QL ----
{
  const QLMdv = require('../js/qlmdv.js');
  const rom = new Uint8Array(fs.readFileSync(path.join(__dirname, '..', 'roms', 'minerva.rom')));
  const mk = cart => { // a QL, F2 (TV mode) pressed, with a cartridge in drive 1
    const q = new QL(); q.loadROM(rom); q.reset(); q.seconds = 2082624000;
    if (cart) q.mdv.insert(0, cart);
    return q;
  };
  const cart = QLMdv.Cart.blank('TEST');
  let q = mk(cart);
  const go = n => { for (let i = 0; i < n; i++) q.runFrame(); };
  const tap = (name, f = 3) => { q.key(name, true); go(f); q.key(name, false); go(f); };
  const typ = text => { const SH = { '"': "'", '_': '-', '=': '=' }; for (const ch of text) { let k = ch, sh = false; if (ch === '\n') k = 'ENTER'; else if (ch === ' ') k = 'SPACE'; else if (ch >= 'A' && ch <= 'Z') { k = ch.toLowerCase(); sh = true; } else if (ch === '"') { k = "'"; sh = true; } else if (ch === '_') { k = '-'; sh = true; } q.setModifier('shift', sh); tap(k); q.setModifier('shift', false); } };
  const cnt = (col, x0, y0, x1, y1) => { const px = new Uint32Array(512 * 256); q.render(px); let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (px[y * 512 + x] === col) n++; return n; };
  go(300); tap('F2', 4); go(500);
  typ('DIR mdv1_\n'); go(500);
  check('Microdrive: DIR of a new cartridge shows its name and 253/255 sectors (red bar, white text)', cnt(RED, 30, 14, 215, 36) > 2500 && cnt(WHITE, 30, 14, 215, 36) > 150);
  typ('10 PRINT "hello"\n'); typ('SAVE mdv1_prog\n'); go(900);
  typ('SBYTES mdv1_blob,0,3000\n'); go(900);
  go(1200);                                           // the drive runs down and the map is written
  check('Microdrive: the QL wrote to the cartridge', cart.dirty === true);
  const hay = Buffer.from(cart.bytes), blob = Buffer.from(rom.subarray(0, 3000));
  check('Microdrive: SBYTES put the 3000 bytes of the file on the tape (in several sectors)', [0, 1024, 2048, 2900].every(o => hay.indexOf(blob.subarray(o, o + 64)) >= 0));
  // a second QL reads it back from the image alone
  const img = Uint8Array.from(cart.bytes);
  q = mk(new QLMdv.Cart(img));
  go(300); tap('F2', 4); go(500);
  typ('LOAD mdv1_prog\n'); go(600); typ('LIST\n'); go(200);
  check('Microdrive: a new QL LOADs the program from the saved image and LISTs it', cnt(WHITE, 30, 8, 230, 26) > 100);
  typ('LBYTES mdv1_blob,196608\n'); go(1200);
  let same = true; for (let i = 0; i < 3000; i++) if (q.ram[196608 - 0x20000 + i] !== rom[i]) { same = false; break; }
  check('Microdrive: LBYTES brings the 3000 bytes back unchanged', same);
  // a Qemulator "Mdump 2" image (made here from the cartridge) is read into the same layout
  { const n = 200, dump = new Uint8Array(46 + n * 530), dv = new DataView(dump.buffer);
    dump.set(Buffer.from('Mdv*Dump'), 0); dv.setUint32(8, 34); dv.setUint32(12, 46); dv.setUint16(16, 530); dump[18] = n; dump[19] = n;
    for (let s = 0; s < n; s++) { const o = 46 + s * 530, i = s * 686; dump.set(img.subarray(i + 12, i + 26), o); dump[o + 14] = img[i + 40]; dump[o + 15] = img[i + 41]; dump.set(img.subarray(i + 52, i + 564), o + 16); }
    const c = QLMdv.Cart.fromFile('x.mdv', dump);
    check('Microdrive: a Qemulator Mdump image is read (200 sectors, names and data as the original)', !!c && c.valid(199) && !c.valid(200) && Buffer.from(c.bytes.subarray(52, 564)).equals(Buffer.from(img.subarray(52, 564))) && Buffer.from(c.bytes.subarray(14, 24)).equals(Buffer.from(img.subarray(14, 24)))); }
  // reading is by the byte and the gap, as the ROM expects: no byte of a sector is lost
  check('Microdrive: with no cartridge in the drive the QL does not hang', (() => { const e = mk(null); for (let i = 0; i < 300; i++) e.runFrame(); e.key('F2', true); for (let i = 0; i < 4; i++) e.runFrame(); e.key('F2', false); for (let i = 0; i < 700; i++) e.runFrame(); return e.frame > 900; })());
}
console.log('frames', ql.frame, 'pc', ql.cpu.pc.toString(16), 'mc_stat', ql.mcStat.toString(16));
process.exit(bad ? 1 : 0);
