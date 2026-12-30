// The QL's Microdrives (the tape side of the ZX8302), at sector level.
//
// A cartridge is kept as the QLAY ".mdv" image: 255 sectors of 686 bytes (174,930 bytes), each
//   0-9   ten zeroes (preamble)        10-11 FF FF (sync)       12 flag FF   13 sector number   14-23 medium name
//   24-25 random number                26-27 checksum of 12-25  28-37 zeroes 38-39 FF FF
//   40 file  41 block  42-43 checksum of 40-41                  44-49 zeroes  50-51 FF FF
//   52-563 the 512 bytes of data       564-565 checksum of 52-563     566-685 gap (5A)
// A checksum is 0F0F + the sum of the bytes, stored low byte first. A slot that holds no sector (a tape not
// recorded to its end) is all zeroes and counts as gap.
//
// The tape turns while a drive is selected. Time is counted in "ticks" of one byte time (40 us = 300 clocks of the
// 7.5 MHz 68008); one sector takes 715 ticks:
//   0-11 preamble   12-27 sector header   28-99 gap   100-115 preamble + block header   116-123 preamble
//   124-637 the data block   638-714 gap
// The ZX8302 shows "gap" (pc_ipcrd bit 3), "a byte is ready" (bit 2) and "transmit buffer full" (bit 1); the bytes
// themselves come from pc_trak1/pc_trak2. After the software resets the PLL (a write of pc.read to pc_mctrl) the
// hardware finds the next sync and then delivers the bytes of that run; a byte not read in time is lost, as on the
// real thing. Writing: the bytes the software sends while the write bit is set are collected and, when it drops,
// stored in the sector whose gap the tape was in.
(function (global) {
  'use strict';
  const SECS = 255, SLEN = 686, SIZE = SECS * SLEN, TICK = 300, PITCH = 715, LOOP = SECS * PITCH;
  const RUNS = [[12, 27, 0], [112, 115, 72], [124, 637, 72]];   // first tick, last tick, tick - byte offset in the sector

  function cks(b, from, to) { let s = 0x0F0F; for (let i = from; i < to; i++) s += b[i]; return s & 0xFFFF; }
  function put16(b, o, v) { b[o] = v & 255; b[o + 1] = v >> 8; }

  class Cart {
    constructor(bytes, name) { this.bytes = bytes; this.name = name || 'cartridge'; this.protect = false; this.dirty = false; }
    valid(s) { const o = s * SLEN, b = this.bytes; return b[o + 10] === 0xFF && b[o + 11] === 0xFF && b[o + 12] === 0xFF; }
    // a file of any of the usual sizes into a cartridge: QLAY (174,930 bytes), or null
    static fromFile(name, bytes) {
      if (bytes.length === SIZE) return new Cart(Uint8Array.from(bytes), name);
      return Cart.fromDump(name, bytes);
    }
    // Qemulator's "Mdump" images (1 and 2): a 46-byte header, then the sectors, each 528 (or 530) bytes: flag FF, sector number, name (10),
    // random (2), file, block, 512 data (Mdump 2 adds a checksum). Put into QLAY slots, in the order they come; the rest of the tape is empty.
    static fromDump(name, bytes) {
      if (bytes.length < 46 || String.fromCharCode.apply(null, bytes.subarray(0, 8)) !== 'Mdv*Dump') return null;
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const off = dv.getUint32(0x0C), bps = dv.getUint16(0x10), n = Math.min(bytes[0x12], SECS);
      if (bps < 528 || off + n * bps > bytes.length) return null;
      const b = new Uint8Array(SIZE).fill(0x5A);
      for (let s = 0; s < SECS; s++) {
        const o = s * SLEN;
        if (s >= n) { b.fill(0, o, o + SLEN); continue; }
        const q = off + s * bps;
        b.fill(0, o, o + 10); b[o + 10] = 0xFF; b[o + 11] = 0xFF;
        b.set(bytes.subarray(q, q + 14), o + 12);                    // flag, sector, name, random
        put16(b, o + 26, cks(b, o + 12, o + 26));
        b.fill(0, o + 28, o + 38); b[o + 38] = 0xFF; b[o + 39] = 0xFF;
        b[o + 40] = bytes[q + 14]; b[o + 41] = bytes[q + 15];
        put16(b, o + 42, cks(b, o + 40, o + 42));
        b.fill(0, o + 44, o + 50); b[o + 50] = 0xFF; b[o + 51] = 0xFF;
        b.set(bytes.subarray(q + 16, q + 528), o + 52);
        put16(b, o + 564, cks(b, o + 52, o + 564));
      }
      return new Cart(b, name);
    }
    // a new formatted cartridge, empty, with a medium name (up to 10 letters)
    static blank(label) {
      const b = new Uint8Array(SIZE).fill(0x5A);
      const name = (label || 'QL').slice(0, 10).padEnd(10, ' ');
      const rnd = (Math.random() * 65536) | 0, dirSec = 246;
      const map = new Uint8Array(512);
      for (let s = 0; s < SECS; s++) { map[s * 2] = 0xFD; map[s * 2 + 1] = 0; }
      map[0] = 0xF8; map[1] = 0; map[dirSec * 2] = 0; map[dirSec * 2 + 1] = 0;
      map[510] = (dirSec * 2) & 255; map[511] = (dirSec * 2) >> 8;
      for (let s = 0; s < SECS; s++) {
        const o = s * SLEN;
        b.fill(0, o, o + 10); b[o + 10] = 0xFF; b[o + 11] = 0xFF;
        b[o + 12] = 0xFF; b[o + 13] = s;
        for (let i = 0; i < 10; i++) b[o + 14 + i] = name.charCodeAt(i);
        put16(b, o + 24, rnd); put16(b, o + 26, cks(b, o + 12, o + 26));
        b.fill(0, o + 28, o + 38); b[o + 38] = 0xFF; b[o + 39] = 0xFF;
        b[o + 40] = map[s * 2]; b[o + 41] = map[s * 2 + 1];
        put16(b, o + 42, cks(b, o + 40, o + 42));
        b.fill(0, o + 44, o + 50); b[o + 50] = 0xFF; b[o + 51] = 0xFF;
        b.fill(0, o + 52, o + 564);
        if (s === 0) b.set(map, o + 52);
        if (s === dirSec) b[o + 52 + 3] = 64;                       // the empty directory: its own length, 64
        put16(b, o + 564, cks(b, o + 52, o + 564));
      }
      return new Cart(b, 'cartridge');
    }
  }

  // the controller: the drives, the tape model and the registers
  class Mdv {
    constructor(ql) {
      this.ql = ql;
      this.carts = [null, null, null, null, null, null, null, null];   // by drive (index 0 = mdv1_)
      this.pos = [0, 0, 0, 0, 0, 0, 0, 0];                             // the tape's place, in ticks, per drive
      this.sel = 0;                  // the drive that runs (1-8) or 0
      this.last = 0;                 // clock count of the last sync
      this.runS = -1; this.runE = -1; this.cons = -1;   // the run that delivers bytes (absolute ticks), and the last tick read
      this.wr = null; this.wrPos = 0; this.txBusy = 0; this.wmode = 0;
      this.skipGap = -1; this.skipSig = -1;                            // ROM addresses of the two polling loops (md_endgp), found in setROM
      this.onChange = null;          // called when a cartridge was written to
    }
    setROM(rom) {
      const hits = [];
      for (let i = 0; i < rom.length - 3; i++) if (rom[i] === 0x08 && rom[i + 1] === 0x13 && rom[i + 2] === 0 && rom[i + 3] === 3) hits.push(i);
      if (hits.length === 2) { this.skipGap = hits[0]; this.skipSig = hits[1]; }
    }
    cart() { return this.sel ? this.carts[this.sel - 1] : null; }
    insert(drive, cart) { this.sync(); this.carts[drive] = cart; this.pos[drive] = 0; if (drive + 1 === this.sel) this.rxReset(); this.ql.updateIrq(); }
    eject(drive) { this.insert(drive, null); }
    get active() { return this.sel > 0 && !!this.carts[this.sel - 1]; }
    now() { return this.ql.cpu.cyc; }

    // the drive that runs changed (the select chain on pc_mctrl)
    select(n) { this.sync(); this.sel = n; this.last = this.now(); this.rxReset(); this.wr = null; }

    // the tape turns with the CPU clock; the gap interrupt is latched when the tape passes the start of a gap
    sync() {
      const now = this.now(), c = this.cart();
      if (this.sel && c) {
        const d = this.sel - 1, old = this.pos[d], dt = (now - this.last) / TICK;
        if (dt > 0) {
          let np = old + dt;
          const k0 = Math.floor((old - 28) / PITCH), k1 = Math.floor((np - 28) / PITCH);
          let hit = k1 > k0;
          const j0 = Math.floor((old - 638) / PITCH), j1 = Math.floor((np - 638) / PITCH);
          if (j1 > j0) hit = true;
          this.pos[d] = np;
          if (hit) { this.ql.intr |= 1; this.ql.updateIrq(); }
        }
      }
      this.last = now;
      return this.sel && c ? this.pos[this.sel - 1] : 0;
    }
    // where in its sector the tape is, and which sector
    gapAt(p) {
      const s = Math.floor(p / PITCH) % SECS, o = p - Math.floor(p / PITCH) * PITCH;
      if (!this.cart().valid(s)) return true;
      return (o >= 28 && o < 100) || o >= 638;
    }
    // the next run (first tick of a stretch of bytes) after tick p, as absolute ticks [start, end]
    nextRun(p) {
      let base = Math.floor(p / PITCH) * PITCH;
      for (let n = 0; n < 4; n++, base += PITCH) {
        const s = Math.floor(base / PITCH) % SECS;
        if (!this.cart().valid(s)) continue;
        for (const r of RUNS) if (base + r[0] > p) return [base + r[0], base + r[1]];
      }
      return [-1, -1];
    }
    rxReset() {
      this.cons = -1; this.runS = this.runE = -1;
      if (this.active) { const r = this.nextRun(this.sync()); this.runS = r[0]; this.runE = r[1]; this.cons = r[0] - 1; }
    }
    // what pc_ipcrd shows of the Microdrive: gap 0x08, byte ready 0x04, transmit buffer full 0x02
    status() {
      let v = 0;
      if (!this.active) v |= 0x08;
      else {
        const p = this.sync();
        if (this.gapAt(p)) v |= 0x08;
        if (this.runS >= 0) { const t = Math.min(Math.floor(p), this.runE); if (t > this.cons) v |= 0x04; }
      }
      if (this.now() < this.txBusy) v |= 0x02;
      return v;
    }
    // a read of pc_trak1/pc_trak2: the byte of the tape place the software has reached
    track() {
      if (!this.active || this.runS < 0) return 0;
      const p = this.sync(), t = Math.min(Math.floor(p), this.runE);
      if (t < this.runS) return 0;
      this.cons = t;
      const s = Math.floor(t / PITCH) % SECS, o = t - Math.floor(t / PITCH) * PITCH, r = RUNS.find(x => o >= x[0] && o <= x[1]);
      if (!r) return 0;
      const i = o - r[2], b = this.cart().bytes, base = s * SLEN;
      // checksums are worked out here, not taken from the image (some images carry stale ones; the real drive always wrote right ones)
      if (i === 26 || i === 27) return (cks(b, base + 12, base + 26) >> (i - 26) * 8) & 255;
      if (i === 42 || i === 43) return (cks(b, base + 40, base + 42) >> (i - 42) * 8) & 255;
      if (i === 564 || i === 565) return (cks(b, base + 52, base + 564) >> (i - 564) * 8) & 255;
      return b[base + i];
    }
    // the ROM waits in two little loops, one for the start of a gap and one for its end: take the tape to there at once
    // (the real wait is up to 30 ms per sector, and would make every LOAD very slow)
    skipFor(pc) {
      if (!this.active) return;
      if (pc !== this.skipGap && pc !== this.skipSig) return;
      const c = this.cart(), d = this.sel - 1, p = this.sync();
      const gap = this.gapAt(p);
      if (pc === this.skipGap && !gap) {
        let q = Math.floor(p) + 1;
        for (let n = 0; n < PITCH * 2 && !this.gapAt(q); n++) q++;
        this.pos[d] = q % LOOP; this.ql.intr |= 1; this.ql.updateIrq();
      } else if (pc === this.skipSig && gap) {
        let q = Math.floor(p) + 1;
        for (let n = 0; n < PITCH * 2 && this.gapAt(q); n++) q++;
        this.pos[d] = q % LOOP;             // the end of the gap: the next reads see it gone
      }
      if (this.pos[d] > LOOP) this.pos[d] -= LOOP;
    }

    // ---- writing ----
    control(v) {   // pc_mctrl: bit 3 erase, bit 2 write
      const w = (v & 4) !== 0;
      if (w && !this.wr && this.active) { this.wr = []; this.wrPos = this.sync(); }
      else if (!w && this.wr) this.commit();
      if (!(v & 0x0C)) this.rxReset();
    }
    data(b) {
      this.txBusy = this.now() + TICK;
      if (this.wr) this.wr.push(b & 255);
    }
    commit() {
      const w = this.wr, c = this.cart(); this.wr = null;
      if (!c || c.protect || !w) return;
      // find: zeroes, FF FF, file, block, checksum (2), zeroes, FF FF, 512 bytes, checksum (2)
      let i = 0;
      const sync = () => { while (i + 1 < w.length && !(w[i] === 0xFF && w[i + 1] === 0xFF)) i++; if (i + 1 >= w.length) return false; i += 2; return true; };
      if (!sync() || i + 4 > w.length) return;
      const file = w[i], blk = w[i + 1];
      if ((w[i + 2] | (w[i + 3] << 8)) !== cks(w, i, i + 2)) return;
      i += 4;
      if (!sync() || i + 514 > w.length) return;
      const data = w.slice(i, i + 512);
      if ((w[i + 512] | (w[i + 513] << 8)) !== cks(data, 0, 512)) return;
      const s = Math.floor(this.wrPos / PITCH) % SECS, o = s * SLEN;
      if (!c.valid(s)) return;
      c.bytes[o + 40] = file; c.bytes[o + 41] = blk; put16(c.bytes, o + 42, cks(c.bytes, o + 40, o + 42));
      c.bytes.set(data, o + 52); put16(c.bytes, o + 564, cks(c.bytes, o + 52, o + 564));
      c.dirty = true;
      if (this.onChange) this.onChange(this.sel - 1, c);
    }
  }
  global.QLMdv = { Mdv, Cart, SECS, SLEN, SIZE };
  if (typeof module !== 'undefined') module.exports = global.QLMdv;
})(typeof window !== 'undefined' ? window : globalThis);
