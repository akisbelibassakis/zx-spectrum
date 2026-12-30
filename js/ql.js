// The Sinclair QL: a 68008 (js/m68k.js) with the ZX8301 (screen) and ZX8302 (clock, interrupts, Microdrive and serial parts) chips,
// the 8049 keyboard/sound controller (the IPC, here in software: its command protocol, not its chip), 128K or 640K of RAM and
// the Minerva ROM (js/romql.js). Hardware details are from the Minerva 1.98 source (roms/minerva/): inc/pc, inc/mc, inc/ipcmd.
//
// Memory map (the 68008 has 20 address lines; everything is mirrored above 1 MB):
//   00000-0BFFF ROM (48K)          0C000-0FFFF ROM port (empty: reads 0)      18000-1BFFF the chips (see ioRead/ioWrite)
//   20000-3FFFF screen (32K, or a second screen at 28000) + RAM = the 128K    40000-BFFFF the memory expansion (to 640K)
'use strict';
(function (global) {
  const M68k = global.M68k || (typeof require !== 'undefined' ? require('./m68k.js') : null);
  const QLMdv = global.QLMdv || (typeof require !== 'undefined' ? require('./qlmdv.js') : null);

  // The keyboard matrix ("keyrow": row 7 = SHIFT CTRL ALT in bits 0-2, then x v / n , in bits 3-7), taken from Minerva's keytab in tb/kbenc.asm.
  // KEYS[name] = [row, column]; SHIFT, CTRL and ALT are separate (see setModifier).
  const ROWS = [
    ['x', 'v', '/', 'n', ','].map((k, i) => [k, 7, 3 + i]),
    ['8', '2', '6', 'q', 'e', '0', 't', 'u'].map((k, i) => [k, 6, i]),
    ['9', 'w', 'i', 'TAB', 'r', '-', 'y', 'o'].map((k, i) => [k, 5, i]),
    ['l', '3', 'h', '1', 'a', 'p', 'd', 'j'].map((k, i) => [k, 4, i]),
    ['[', 'CAPSLOCK', 'k', 's', 'f', '=', 'g', ';'].map((k, i) => [k, 3, i]),
    [']', 'z', '.', 'c', 'b', '`', 'm', "'"].map((k, i) => [k, 2, i]),
    ['ENTER', 'LEFT', 'UP', 'ESC', 'RIGHT', '\\', 'SPACE', 'DOWN'].map((k, i) => [k, 1, i]),
    ['F4', 'F1', '5', 'F2', 'F3', 'F5', '4', '7'].map((k, i) => [k, 0, i]),
  ];
  const KEYS = {};
  for (const r of ROWS) for (const [k, row, col] of r) KEYS[k] = [row, col];

  class QL {
    constructor(opts) {
      opts = opts || {};
      this.rom = new Uint8Array(0xC000);
      this.setRAM(opts.ramKB || 128);
      const self = this;
      this.cpu = new M68k({ read8(a) { return self.read8(a); }, write8(a, v) { self.write8(a, v); }, reset() { self.resetPeripherals(); } }, { addrMask: 0xFFFFF });
      // ZX8302
      this.intr = 0;            // pending interrupts (bits 4..0, as pc_intr reads them)
      this.intrMask = 0;        // the three mask bits (7..5) last written to pc_intr, as 0..7: bit 2 transmit, bit 1 interface, bit 0 gap
      this.seconds = 0;         // the clock (QL time: seconds since 1 January 1961)
      this.tctrl = 0; this.mctrl = 0; this.tdata = 0;
      this.mdvChain = [0, 0, 0, 0, 0, 0, 0, 0]; this.mdvSel = 0;   // the Microdrive select chain: a 1 is clocked along it; mdvSel = the drive selected (1-8, or 0)
      this.baud = 0;
      this.mdv = new QLMdv.Mdv(this);   // the Microdrives (js/qlmdv.js)
      // ZX8301
      this.mcStat = 0;
      // the IPC
      this.keysDown = new Set(); this.shift = false; this.ctrl = false; this.alt = false;
      this.kq = [];             // keydefs waiting for the next keyboard read
      this.held = null;         // the last key pressed, while it is still down
      this.ipcSt = 0; this.ipcN = 0; this.ipcCmd = 0; this.ipcPar = 0; this.ipcNeed = 0; this.ipcBits = []; this.ipcReply = []; this.ipcPos = 0; this.ipcOut = 0;
      this.sound = null;        // the last sound parameters (a hook for the audio code)
      this.soundLeft = 0;       // frames of sound still to go (the IPC's "sound still running" bit)
      this.onSound = null;
      this.frame = 0; this.flash = false; this.frameClocks = 150000;
      this.rdToggle = 0;
      this.clockFromHost();
    }
    setRAM(kb) { this.ramKB = kb; this.ram = new Uint8Array(kb * 1024); }
    loadROM(bytes) { this.rom.fill(0); this.rom.set(bytes.subarray(0, 0xC000)); this.mdv.setROM(this.rom); }
    clockFromHost() { // the QL counts seconds from 1 January 1961; the host's own local time is used
      const d = new Date(); this.seconds = Math.floor(d.getTime() / 1000) - d.getTimezoneOffset() * 60 + 283996800;
    }
    resetPeripherals() { // the RESET instruction, and the power-on reset
      this.intr = 0; this.intrMask = 0; this.mcStat = 0; this.mdvChain.fill(0); this.mdvSel = 0; this.mdv.select(0); this.kq = []; this.held = null; this.ipcSt = 0; this.ipcN = 0; this.soundLeft = 0; this.cpu.ipl = 0;
    }
    reset() { this.ram.fill(0); this.resetPeripherals(); this.cpu.reset(); }

    // ---- the bus (the 68008 reads and writes bytes) ----
    read8(a) {
      a &= 0xFFFFF;
      if (a < 0xC000) return this.rom[a];
      if (a >= 0x20000) return a - 0x20000 < this.ram.length ? this.ram[a - 0x20000] : 0;
      if (a >= 0x18000 && a < 0x1C000) return this.ioRead(a);
      return 0;
    }
    write8(a, v) {
      a &= 0xFFFFF;
      if (a >= 0x20000) { if (a - 0x20000 < this.ram.length) this.ram[a - 0x20000] = v; return; }
      if (a >= 0x18000 && a < 0x1C000) this.ioWrite(a, v);
    }

    // ---- ZX8302 and ZX8301 ----
    ioRead(a) {
      switch (a & 0x23) {
        case 0x00: return (this.seconds >>> 24) & 255;
        case 0x01: return (this.seconds >>> 16) & 255;
        case 0x02: return (this.seconds >>> 8) & 255;
        case 0x03: return this.seconds & 255;
        case 0x20: this.mdv.skipFor(this.cpu.ppc); return (this.ipcOut ? 0x80 : 0) | this.mdv.status();   // IPC data bit, then the Microdrive's gap / byte ready / buffer full
        case 0x21: { this.rdToggle ^= 1; return (this.rdToggle ? 0x80 : 0) | (this.mdvSel ? 0 : 0x40) | ((this.frame & 1) ? 0x20 : 0) | (this.intr & 0x1F); }
        case 0x22: case 0x23: return this.mdv.track();                            // the Microdrive tracks
        default: return 0;
      }
    }
    ioWrite(a, v) {
      if (a & 0x40) { this.mcStat = v; return; }                                   // the ZX8301's status register (mc_stat = 18063)
      switch (a & 0x23) {
        case 0x00: this.seconds = 0; break;
        case 0x01: for (let i = 0; i < 4; i++) if (!(v & (0x10 >> i))) this.seconds = (this.seconds + (1 << (24 - 8 * i))) >>> 0; break;
        case 0x02: this.tctrl = v; break;
        case 0x03: this.ipcWrite(v); break;
        case 0x20: this.mdvControl(v); break;
        case 0x21: this.intr &= ~(v & 0x1F); this.intrMask = v >> 5; this.updateIrq(); break;
        case 0x22: this.tdata = v; this.mdv.data(v); break;
        default: this.mcStat = v; break;                                           // (older QLs decode mc_stat here too)
      }
    }
    // pc_mctrl: bit 0 select, bit 1 select clock (a falling edge shifts the select bit along the chain of drives), bit 2 write, bit 3 erase
    mdvControl(v) {
      if ((this.mctrl & 2) && !(v & 2)) {
        this.mdvChain.pop(); this.mdvChain.unshift(v & 1);
        const sel = this.mdvChain.indexOf(1) + 1;
        if (sel !== this.mdvSel) { this.mdvSel = sel; this.mdv.select(sel); }
      }
      this.mctrl = v; this.mdv.control(v); this.updateIrq();
    }
    updateIrq() { // all the ZX8302's interrupts are level 2; transmit, interface and gap need their mask bits
      if (this.mdvSel && !this.mdv.active) this.intr |= 1; // with no cartridge in the drive there is only gap (the driver reads it, finds nothing and gives up)
      let on = this.intr & 0x18;
      if ((this.intr & 4) && (this.intrMask & 4)) on |= 4;
      if ((this.intr & 2) && (this.intrMask & 2)) on |= 2;
      if ((this.intr & 1) && (this.intrMask & 1)) on |= 1;
      this.cpu.ipl = on ? 2 : 0;
    }

    // ---- the IPC (keyboard and sound controller): its bit-serial protocol, see Minerva's inc/ipcmd ----
    ipcWrite(v) { if ((v & 0x0C) === 0x0C) this.ipcClock((v >> 1) & 1); }   // %11x0: one bit, data in bit 1; other values do nothing
    ipcClock(x) {
      switch (this.ipcSt) {
        case 0: // the command nibble
          this.ipcCmd = ((this.ipcCmd << 1) | x) & 15; this.ipcOut = 0;
          if (++this.ipcN === 4) { this.ipcN = 0; this.ipcStart(this.ipcCmd); }
          break;
        case 1: // parameter bits
          this.ipcBits.push(x); this.ipcOut = 0;
          if (this.ipcBits.length === this.ipcNeed) this.ipcParams();
          break;
        default: // reply bits, most significant first; the first comes with the write after the last command or parameter bit
          this.ipcOut = this.ipcReply[this.ipcPos++];
          if (this.ipcPos >= this.ipcReply.length) this.ipcSt = 0;
      }
    }
    ipcNeeds(bits) { this.ipcSt = 1; this.ipcNeed = bits; this.ipcBits = []; }
    ipcReplies(bits) { this.ipcSt = 2; this.ipcReply = bits; this.ipcPos = 0; }
    static bitsOf(v, n) { const b = []; for (let i = n - 1; i >= 0; i--) b.push((v >> i) & 1); return b; }
    ipcStart(cmd) {
      this.ipcSt = 0;
      switch (cmd) {
        case 1: { // status: bit 0 keyboard data or key held, bit 1 sound running
          const s = ((this.kq.length || this.held) ? 1 : 0) | (this.soundLeft > 0 ? 2 : 0);
          this.ipcReplies(QL.bitsOf(s, 8)); break;
        }
        case 6: case 7: this.ipcReplies(QL.bitsOf(0, 8)); break;      // read RS232: nothing waiting
        case 8: this.ipcReplies(this.keyReply()); break;
        case 9: this.ipcNeeds(4); break;                              // keyboard direct read: the row
        case 10: this.ipcNeeds(64); break;                            // sound
        case 11: this.soundLeft = 0; if (this.onSound) this.onSound(null); break;
        case 12: case 13: this.ipcNeeds(4); break;
        case 14: this.ipcReplies(QL.bitsOf((Math.random() * 65536) | 0, 16)); break;
        case 15: this.ipcNeeds(8); break;
        case 0: this.kq = []; break;
        default: break;                                               // 2-5: open/close the serial channels
      }
    }
    ipcParams() {
      let v = 0; for (const b of this.ipcBits) v = v * 2 + b;
      const cmd = this.ipcCmd, bits = this.ipcBits; this.ipcSt = 0;
      if (cmd === 9) this.ipcReplies(QL.bitsOf(this.rowBits(v & 7), 8));
      else if (cmd === 15) this.ipcReplies(QL.bitsOf(~v & 255, 8));
      else if (cmd === 10) {
        const by = []; for (let i = 0; i < 8; i++) { let b = 0; for (let k = 0; k < 8; k++) b = b * 2 + bits[i * 8 + k]; by.push(b); }
        const nib = (n, hi) => hi ? by[n] >> 4 : by[n] & 15;
        this.sound = { pitch1: by[0], pitch2: by[1], interval: by[2] | (by[3] << 8), duration: by[4] | (by[5] << 8), step: nib(6, true) > 7 ? nib(6, true) - 16 : nib(6, true), wrap: nib(6, false), random: nib(7, true), fuzzy: nib(7, false) };
        // the duration is in units of 72 microseconds; 0 means until stopped
        this.soundLeft = this.sound.duration === 0 ? 1e9 : Math.max(1, Math.ceil(this.sound.duration * 72e-6 * 50));
        if (this.onSound) this.onSound(this.sound);
      }
    }
    // a key row as the direct read gives it: bit n = the key in column n is down (row 7: bits 0-2 SHIFT CTRL ALT)
    rowBits(row) {
      let b = 0;
      for (const k of this.keysDown) { const [r, c] = KEYS[k]; if (r === row) b |= 1 << c; }
      if (row === 7) b |= (this.shift ? 1 : 0) | (this.ctrl ? 2 : 0) | (this.alt ? 4 : 0);
      return b;
    }
    // the keyboard read command: a nibble (key still held, number of keydefs), then for each a nibble (lost, shift, ctrl, alt) and a byte: Minerva's "column" (bits 5-3) is 7 minus the KEYROW row, its "row" (bits 2-0) the bit in that KEYROW byte
    keyReply() {
      const n = Math.min(this.kq.length, 7), taken = this.kq.splice(0, n);
      const last = taken.length ? taken[taken.length - 1] : this.held;
      const heldBit = this.held && last === this.held ? 1 : 0;
      let bits = QL.bitsOf((heldBit << 3) | n, 4);
      for (const k of taken) bits = bits.concat(QL.bitsOf((k.shift ? 4 : 0) | (k.ctrl ? 2 : 0) | (k.alt ? 1 : 0), 4), QL.bitsOf(((7 - k.row) << 3) | k.col, 8));
      return bits;
    }

    // ---- keys ----
    setModifier(which, down) { this[which] = !!down; }   // 'shift', 'ctrl', 'alt'
    key(name, down) {
      const k = KEYS[name]; if (!k) return;
      if (down) {
        if (this.keysDown.has(name)) return;
        this.keysDown.add(name);
        const def = { row: k[0], col: k[1], shift: this.shift, ctrl: this.ctrl, alt: this.alt, name };
        if (this.kq.length < 7) this.kq.push(def);
        this.held = def;
      } else {
        this.keysDown.delete(name);
        if (this.held && this.held.name === name) this.held = null;
      }
    }

    // ---- running ----
    // one 50 Hz frame: run the CPU for 150,000 clocks (7.5 MHz), then the frame interrupt
    runFrame() {
      const cpu = this.cpu, target = cpu.cyc + this.frameClocks;
      const mdv = this.mdv;
      while (cpu.cyc < target) {
        if (mdv.active) { const t = Math.min(target, cpu.cyc + 300); while (cpu.cyc < t) cpu.step(); mdv.sync(); }   // the tape turns: gap interrupts come on time
        else cpu.step();
      }
      this.frame++;
      if (this.soundLeft > 0 && this.soundLeft < 1e8) this.soundLeft--;
      if (!(this.frame % 50)) this.seconds = (this.seconds + 1) >>> 0;
      if (!(this.frame % 16)) this.flash = !this.flash;
      this.intr |= 8; this.updateIrq();
    }

    // ---- the picture: 512 x 256 pixels as 0xAABBGGRR (little-endian RGBA) in a Uint32Array ----
    render(out) {
      const COL = [0xFF000000, 0xFF0000FF, 0xFF00FF00, 0xFFFFFFFF];
      if (this.mcStat & 2) { out.fill(0xFF000000); return; }                      // blank
      const base = (this.mcStat & 0x80) ? 0x8000 : 0, ram = this.ram, hi = 0xFF, mode8 = (this.mcStat & 8) !== 0, flashOn = this.flash;
      let o = 0;
      const P8 = [0xFF000000, 0xFFFF0000, 0xFF0000FF, 0xFFFF00FF, 0xFF00FF00, 0xFFFFFF00, 0xFF00FFFF, 0xFFFFFFFF];   // by GRB: black, blue, red, magenta, green, cyan, yellow, white
      for (let y = 0; y < 256; y++) {
        let a = base + y * 128;
        for (let x = 0; x < 64; x++, a += 2) {
          const g = ram[a], r = ram[a + 1];
          if (!mode8) {                                                           // 8 pixels per word: green byte, red byte (bit 7 = leftmost)
            for (let p = 7; p >= 0; p--) out[o++] = COL[(((g >> p) & 1) << 1) | ((r >> p) & 1)];
          } else {                                                                // 4 pixels per word: in the first byte G and flash, in the second R and B
            for (let p = 3; p >= 0; p--) {
              const G = (g >> (p * 2 + 1)) & 1, F = (g >> (p * 2)) & 1, R = (r >> (p * 2 + 1)) & 1, B = (r >> (p * 2)) & 1;
              const c = (F && flashOn) ? 0xFF000000 : P8[(G << 2) | (R << 1) | B];
              out[o++] = c; out[o++] = c;
            }
          }
        }
      }
    }
  }
  QL.KEYS = KEYS;
  global.QL = QL;
  if (typeof module !== 'undefined') module.exports = QL;
})(typeof window !== 'undefined' ? window : globalThis);
