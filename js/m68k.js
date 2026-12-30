// Motorola 68008 (the Sinclair QL's CPU) in plain JavaScript: the 68000 instruction set on an 8-bit data bus.
// The 68008 runs the same programs as the 68000; the difference is the bus: every word is two byte accesses, so each word
// access costs 8 clocks instead of 4. `cyc` counts 68008 clocks; `wacc` counts word accesses, so the 68000 timing of the same
// instruction is cyc - 4 * wacc (the tests compare that with Musashi's 68000 timing).
// The bus object gives read8(addr) and write8(addr, value) (addresses are masked with opts.addrMask, default 24 bits), and may
// give reset() (the RESET instruction) and iack(level) (a vector number for an interrupt; default: the autovector 24 + level).
// There is no address error: the 68008 has no odd-address problem.
'use strict';
(function (global) {
  const MASK = [0xFF, 0xFFFF, 0xFFFFFFFF], MSB = [0x80, 0x8000, 0x80000000];
  const FX = 16, FN = 8, FZ = 4, FV = 2, FC = 1;
  const ILL = { illegal: true };   // thrown by an effective address that does not exist; step() turns it into the exception
  const sx = (v, sz) => sz === 0 ? (v << 24) >> 24 : sz === 1 ? (v << 16) >> 16 : v | 0;

  class M68k {
    constructor(bus, opts) {
      this.bus = bus; this.amask = (opts && opts.addrMask) || 0xFFFFFF;
      this.d = new Int32Array(8); this.a = new Int32Array(8);
      this.usp = 0; this.ssp = 0; this.pc = 0; this.sr = 0x2700; this.ppc = 0; this.c0 = 0; this.w0 = 0;
      this.cyc = 0; this.wacc = 0; this.stopped = false; this.halted = false; this.ipl = 0;
      this.exSeq = 0;           // counts the exceptions taken (a traced instruction that took one is not traced again)
      this.lastVector = 0;     // the vector of the last exception taken (for the tests)
    }
    reset() { // power-on reset: supervisor, interrupts masked, SSP and PC from the first two long words
      this.sr = 0x2700; this.usp = 0; this.stopped = false; this.halted = false;
      this.a[7] = this.r32(0) | 0; this.pc = this.r32(4); this.cyc = 0; this.wacc = 0;
    }

    // ---- the bus: byte accesses, 4 clocks each ----
    r8(a) { this.cyc += 4; return this.bus.read8(a & this.amask) & 255; }
    w8(a, v) { this.cyc += 4; this.bus.write8(a & this.amask, v & 255); }
    r16(a) { const b = this.bus, m = this.amask; this.cyc += 8; this.wacc++; return ((b.read8(a & m) & 255) << 8) | (b.read8((a + 1) & m) & 255); }
    w16(a, v) { const b = this.bus, m = this.amask; this.cyc += 8; this.wacc++; b.write8(a & m, (v >> 8) & 255); b.write8((a + 1) & m, v & 255); }
    r32(a) { return ((this.r16(a) << 16) | this.r16(a + 2)) >>> 0; }
    w32(a, v) { this.w16(a, (v >>> 16) & 0xFFFF); this.w16(a + 2, v & 0xFFFF); }
    rd(a, sz) { return sz === 0 ? this.r8(a) : sz === 1 ? this.r16(a) : this.r32(a); }
    wr(a, sz, v) { if (sz === 0) this.w8(a, v); else if (sz === 1) this.w16(a, v); else this.w32(a, v); }
    dummy(sz) { if (sz === 2) { this.cyc += 16; this.wacc += 2; } else if (sz === 1) { this.cyc += 8; this.wacc++; } else this.cyc += 4; } // a bus cycle the 68000 makes but whose data is not used
    idle(n) { this.cyc += n; }
    fetch() { const v = this.r16(this.pc); this.pc = (this.pc + 2) >>> 0; return v; }
    fetch32() { const h = this.fetch(); return ((h << 16) | this.fetch()) >>> 0; }

    // ---- registers ----
    setSR(v) {
      v &= 0xA71F;
      if ((v ^ this.sr) & 0x2000) { if (this.sr & 0x2000) { this.ssp = this.a[7]; this.a[7] = this.usp; } else { this.usp = this.a[7]; this.a[7] = this.ssp; } }
      this.sr = v;
    }
    push16(v) { this.a[7] -= 2; this.w16(this.a[7] >>> 0, v); }
    push32(v) { this.a[7] -= 4; this.w32(this.a[7] >>> 0, v); }
    pop16() { const v = this.r16(this.a[7] >>> 0); this.a[7] += 2; return v; }
    pop32() { const v = this.r32(this.a[7] >>> 0); this.a[7] += 4; return v; }

    // ---- exceptions ----
    // the 68000's own clocks for each exception (the instruction's clocks are replaced by these)
    static excClocks(vec) { return vec === 5 ? 38 : vec === 6 ? 40 : vec === 2 || vec === 3 ? 50 : vec >= 24 && vec < 32 ? 44 : 34; }
    exception(vec, pc) {
      const sr = this.sr;
      this.setSR((sr | 0x2000) & ~0x8000);
      this.push32(pc === undefined ? this.pc : pc); this.push16(sr);
      this.pc = this.r32(vec * 4); this.lastVector = vec; this.exSeq++;
      this.dummy(1); this.dummy(1); this.idle(M68k.excClocks(vec) - 28);
    }
    interrupt(level) {
      const sr = this.sr; this.setSR((sr | 0x2000) & ~0x8000); this.sr = (this.sr & ~0x0700) | (level << 8);
      this.push32(this.pc); this.push16(sr);
      const vec = this.bus.iack ? this.bus.iack(level) : 24 + level;
      this.pc = this.r32(vec * 4); this.lastVector = vec; this.exSeq++; this.dummy(1); this.dummy(1); this.idle(M68k.excClocks(24) - 28);
    }
    // an exception for the instruction at ppc: its clocks are the opcode fetch and the exception (the instruction's own work is dropped)
    trapAt(vec, pc) { this.cyc = this.c0; this.wacc = this.w0; this.exception(vec, pc === undefined ? this.ppc : pc); }
    illegal() { this.trapAt(4); }
    privilege() { this.trapAt(8); }

    // ---- one instruction; returns the clocks it took ----
    step() {
      const c0 = this.cyc;
      if (this.halted) { this.cyc += 4; return 4; }
      const ipl = this.ipl;
      if (ipl > 0 && (ipl === 7 || ipl > ((this.sr >> 8) & 7))) { this.stopped = false; this.interrupt(ipl); return this.cyc - c0; }
      if (this.stopped) { this.cyc += 4; return 4; }
      const trace = this.sr & 0x8000;
      this.ppc = this.pc; this.c0 = this.cyc; this.w0 = this.wacc;
      const seq = this.exSeq;
      try { this.exec(this.fetch()); } catch (e) { if (e !== ILL) throw e; this.illegal(); }
      if (trace && !this.stopped && seq === this.exSeq) this.exception(9);
      return this.cyc - c0;
    }
    // run until `cycles` clocks are used; returns the clocks used
    run(cycles) { let n = 0; while (n < cycles) n += this.step(); return n; }

    // ---- conditions ----
    cond(c) {
      const s = this.sr, n = (s & FN) !== 0, z = (s & FZ) !== 0, v = (s & FV) !== 0, k = (s & FC) !== 0;
      switch (c) {
        case 0: return true; case 1: return false;
        case 2: return !k && !z; case 3: return k || z;
        case 4: return !k; case 5: return k;
        case 6: return !z; case 7: return z;
        case 8: return !v; case 9: return v;
        case 10: return !n; case 11: return n;
        case 12: return n === v; case 13: return n !== v;
        case 14: return !z && n === v; default: return z || n !== v;
      }
    }

    // ---- effective addresses ----
    // the address for a memory mode (2-6, 7/0-3); modes 0, 1 and immediate are handled by the callers
    ea(mode, reg, sz) {
      switch (mode) {
        case 2: return this.a[reg] >>> 0;
        case 3: { const ad = this.a[reg] >>> 0; this.a[reg] += (sz === 0 && reg !== 7) ? 1 : sz === 2 ? 4 : 2; return ad; }
        case 4: this.idle(2); this.a[reg] -= (sz === 0 && reg !== 7) ? 1 : sz === 2 ? 4 : 2; return this.a[reg] >>> 0;
        case 5: { const dsp = this.fetch() << 16 >> 16; return (this.a[reg] + dsp) >>> 0; }
        case 6: return this.index(this.a[reg]);
        default:
          switch (reg) {
            case 0: return (this.fetch() << 16 >> 16) >>> 0;
            case 1: return this.fetch32();
            case 2: { const base = this.pc, dsp = this.fetch() << 16 >> 16; return (base + dsp) >>> 0; }
            case 3: { const base = this.pc; return this.index(base); }
            default: throw ILL;
          }
      }
      return 0;
    }
    index(base) {
      const ext = this.fetch(); let xn = (ext & 0x8000) ? this.a[(ext >> 12) & 7] : this.d[(ext >> 12) & 7];
      if (!(ext & 0x800)) xn = (xn << 16) >> 16;
      this.idle(2);
      return (base + ((ext << 24) >> 24) + xn) >>> 0;
    }
    // read an operand (unsigned, masked to its size)
    rdEA(mode, reg, sz) {
      if (mode === 0) return sz === 2 ? this.d[reg] >>> 0 : this.d[reg] & MASK[sz];
      if (mode === 1) return sz === 2 ? this.a[reg] >>> 0 : this.a[reg] & MASK[sz];
      if (mode === 7 && reg === 4) return sz === 2 ? this.fetch32() : sz === 1 ? this.fetch() : this.fetch() & 0xFF;
      if (mode === 7 && reg > 4) throw ILL;
      return this.rd(this.ea(mode, reg, sz), sz);
    }
    wrReg(r, sz, v) { // write a data register (byte and word leave the rest alone)
      if (sz === 2) this.d[r] = v; else if (sz === 1) this.d[r] = (this.d[r] & 0xFFFF0000) | (v & 0xFFFF); else this.d[r] = (this.d[r] & 0xFFFFFF00) | (v & 0xFF);
    }

    // ---- flags ----
    nz(r, sz) { this.sr = (this.sr & ~(FN | FZ | FV | FC)) | ((r & MSB[sz]) ? FN : 0) | (r === 0 ? FZ : 0); }
    flags(r, sz, c, v, x) { // N Z from r; C, V given; X set when x is true (ADD/SUB/shifts) or kept
      let s = this.sr & ~(FN | FZ | FV | FC | (x === undefined ? 0 : FX));
      if (r & MSB[sz]) s |= FN; if (r === 0) s |= FZ; if (v) s |= FV; if (c) s |= FC; if (x) s |= FX;
      this.sr = s;
    }
    add(s, d, sz, x) {
      const m = MASK[sz], res = s + d + x, r = sz === 2 ? res >>> 0 : res & m, c = res > m;
      this.flags(r, sz, c, ((s ^ r) & (d ^ r) & MSB[sz]) !== 0, c); return r;
    }
    sub(s, d, sz, x) { // d - s - x
      const m = MASK[sz], res = d - s - x, r = sz === 2 ? res >>> 0 : res & m, c = res < 0;
      this.flags(r, sz, c, ((d ^ s) & (d ^ r) & MSB[sz]) !== 0, c); return r;
    }
    cmp(s, d, sz) { // like sub, X untouched
      const m = MASK[sz], res = d - s, r = sz === 2 ? res >>> 0 : res & m;
      this.flags(r, sz, res < 0, ((d ^ s) & (d ^ r) & MSB[sz]) !== 0); return r;
    }
    // ADDX/SUBX: Z is only cleared, never set
    addx(s, d, sz) { const z = this.sr & FZ, x = (this.sr & FX) ? 1 : 0, r = this.add(s, d, sz, x); if (r === 0) this.sr = (this.sr & ~FZ) | z; return r; }
    subx(s, d, sz) { const z = this.sr & FZ, x = (this.sr & FX) ? 1 : 0, r = this.sub(s, d, sz, x); if (r === 0) this.sr = (this.sr & ~FZ) | z; return r; }
    logic(r, sz) { this.nz(r, sz); }

    // ---- the instructions ----
    exec(op) {
      switch (op >>> 12) {
        case 0: return this.group0(op);
        case 1: return this.move(op, 0);
        case 2: return this.move(op, 2);
        case 3: return this.move(op, 1);
        case 4: return this.group4(op);
        case 5: return this.group5(op);
        case 6: return this.branch(op);
        case 7: { if (op & 0x100) return this.illegal(); const v = (op << 24) >> 24; this.d[(op >> 9) & 7] = v; this.nz(v >>> 0, 2); return; }
        case 8: return this.group8(op);
        case 9: return this.addsub(op, true);
        case 10: return this.trapAt(10);
        case 11: return this.groupB(op);
        case 12: return this.groupC(op);
        case 13: return this.addsub(op, false);
        case 14: return this.shift(op);
        default: return this.trapAt(11);
      }
    }

    move(op, sz) { // sz given for the long and word groups; group 1 is the byte move
      const size = (op >>> 12) === 1 ? 0 : (op >>> 12) === 3 ? 1 : 2;
      const sm = (op >> 3) & 7, sr = op & 7, dm = (op >> 6) & 7, dr = (op >> 9) & 7;
      if (dm === 1) { // MOVEA
        if (size === 0) return this.illegal();
        const v = sx(this.rdEA(sm, sr, size), size); this.a[dr] = v; return;
      }
      if (sm === 1 && size === 0) return this.illegal();
      if (dm === 7 && dr > 1) return this.illegal();
      const v = this.rdEA(sm, sr, size);
      if (dm === 0) this.wrReg(dr, size, v);
      else { const ad = this.ea(dm, dr, size); if (dm === 4) this.cyc -= 2; this.wr(ad, size, v); }   // (MOVE to -(An) has no idle clocks)
      this.nz(v, size);
    }

    group0(op) {
      const mode = (op >> 3) & 7, reg = op & 7;
      if (op & 0x100) { // BTST, BCHG, BCLR, BSET with a register; MOVEP
        if (mode === 1) return this.movep(op);
        return this.bitop(op, this.d[(op >> 9) & 7], mode, reg);
      }
      const hi = (op >> 9) & 7, sz = (op >> 6) & 3;
      if (hi === 4) { const bn = this.fetch() & 0xFF; return this.bitop(op, bn, mode, reg); }
      if (op === 0x003C || op === 0x023C || op === 0x0A3C) { // ORI, ANDI, EORI to CCR
        const i = this.fetch() & 0xFF, c = this.sr & 0xFF;
        this.sr = (this.sr & 0xFF00) | (op === 0x003C ? c | i : op === 0x023C ? c & i : c ^ i) & 0x1F; this.idle(12); return;
      }
      if (op === 0x007C || op === 0x027C || op === 0x0A7C) { // to SR
        if (!(this.sr & 0x2000)) return this.privilege();
        const i = this.fetch(), s = this.sr;
        this.setSR(op === 0x007C ? s | i : op === 0x027C ? s & i : s ^ i); this.idle(12); return;
      }
      if (sz === 3 || hi === 7 || hi === 4) return this.illegal();
      if (mode === 1 || (mode === 7 && reg > 1)) return this.illegal();
      const s = this.rdEA(7, 4, sz);
      if (hi === 6) { // CMPI
        const d = this.rdEA(mode, reg, sz); this.cmp(s, d, sz); if (mode === 0 && sz === 2) this.idle(2); return;
      }
      let d, ad;
      if (mode === 0) { d = sz === 2 ? this.d[reg] >>> 0 : this.d[reg] & MASK[sz]; if (sz === 2) this.idle(hi === 1 ? 2 : 4); }   // (Musashi: ANDI.L #,Dn is 14, the others 16)
      else { ad = this.ea(mode, reg, sz); d = this.rd(ad, sz); }
      let r;
      switch (hi) {
        case 0: r = (d | s) >>> 0; this.logic(r, sz); break;
        case 1: r = (d & s) >>> 0; this.logic(r, sz); break;
        case 2: r = this.sub(s, d, sz, 0); break;
        case 3: r = this.add(s, d, sz, 0); break;
        default: r = (d ^ s) >>> 0; this.logic(r, sz); break;   // 5: EORI
      }
      if (mode === 0) this.wrReg(reg, sz, r); else this.wr(ad, sz, r);
    }
    bitop(op, bn, mode, reg) {
      const type = (op >> 6) & 3;
      if (mode === 0) {
        const m = 1 << (bn & 31), v = this.d[reg];
        this.sr = (this.sr & ~FZ) | ((v & m) === 0 ? FZ : 0);
        if (type === 0) { this.idle(2); return; }
        this.d[reg] = type === 1 ? v ^ m : type === 2 ? v & ~m : v | m;
        this.idle(type === 2 ? 6 : 4); return;
      }
      if (mode === 1 || (mode === 7 && reg > 4) || (type !== 0 && mode === 7 && reg > 1) || (mode === 7 && reg === 4 && (op & 0x100) === 0)) return this.illegal();
      let v, ad;
      if (mode === 7 && reg === 4) v = this.fetch() & 0xFF; else { ad = this.ea(mode, reg, 0); v = this.r8(ad); }
      const m = 1 << (bn & 7);
      this.sr = (this.sr & ~FZ) | ((v & m) === 0 ? FZ : 0);
      if (type === 0) return;
      this.w8(ad, type === 1 ? v ^ m : type === 2 ? v & ~m : v | m);
    }
    movep(op) {
      const dn = (op >> 9) & 7, an = op & 7, dsp = this.fetch() << 16 >> 16, ad = (this.a[an] + dsp) >>> 0, long = op & 0x40;
      if (op & 0x80) { // register to memory
        const v = this.d[dn];
        if (long) { this.w8(ad, v >>> 24); this.w8(ad + 2, v >>> 16); this.w8(ad + 4, v >>> 8); this.w8(ad + 6, v); }
        else { this.w8(ad, v >>> 8); this.w8(ad + 2, v); }
      } else if (long) {
        this.d[dn] = (this.r8(ad) << 24) | (this.r8(ad + 2) << 16) | (this.r8(ad + 4) << 8) | this.r8(ad + 6);
      } else this.wrReg(dn, 1, (this.r8(ad) << 8) | this.r8(ad + 2));
    }

    group4(op) {
      const mode = (op >> 3) & 7, reg = op & 7, sz = (op >> 6) & 3;
      if ((op & 0xF1C0) === 0x41C0) { // LEA
        if (mode < 2 || mode === 3 || mode === 4 || (mode === 7 && reg > 3)) return this.illegal();
        this.a[(op >> 9) & 7] = this.ea(mode, reg, 2); if (mode === 6 || (mode === 7 && reg === 3)) this.idle(2); return;
      }
      if ((op & 0xF1C0) === 0x4180) { // CHK (Z, V and C are undefined; Musashi's way: Z from the value, V and C cleared, N set only when it traps)
        if (mode === 1) return this.illegal();
        const b = sx(this.rdEA(mode, reg, 1), 1), v = (this.d[(op >> 9) & 7] << 16) >> 16;
        this.sr = (this.sr & ~(FZ | FV | FC)) | (v === 0 ? FZ : 0);
        if (v >= 0 && v <= b) { this.idle(6); return; }
        this.sr = (this.sr & ~FN) | (v < 0 ? FN : 0); this.trapAt(6, this.pc); return;
      }
      switch (op & 0xFF00) {
        case 0x4000: case 0x4200: case 0x4400: case 0x4600: {
          if (sz === 3) {
            if ((op & 0xFF00) === 0x4000) { // MOVE from SR
              if (mode === 1 || (mode === 7 && reg > 1)) return this.illegal();
              if (mode === 0) { this.wrReg(reg, 1, this.sr); this.idle(2); }
              else { const ad = this.ea(mode, reg, 1); this.dummy(1); this.w16(ad, this.sr); }
              return;
            }
            if ((op & 0xFF00) === 0x4200) return this.illegal();
            // MOVE to CCR (0x44C0) / to SR (0x46C0)
            if (mode === 1 || (mode === 7 && reg > 4)) return this.illegal();
            if ((op & 0xFF00) === 0x4600 && !(this.sr & 0x2000)) return this.privilege();
            const v = this.rdEA(mode, reg, 1);
            if ((op & 0xFF00) === 0x4400) this.sr = (this.sr & 0xFF00) | (v & 0x1F); else this.setSR(v);
            this.idle(8); return;
          }
          if (mode === 1 || (mode === 7 && reg > 1)) return this.illegal();
          const t = (op >> 9) & 3; // 0 NEGX, 1 CLR, 2 NEG, 3 NOT
          let ad = 0, d = 0;
          if (mode === 0) d = sz === 2 ? this.d[reg] >>> 0 : this.d[reg] & MASK[sz];
          else { ad = this.ea(mode, reg, sz); if (t === 1) this.dummy(sz); else d = this.rd(ad, sz); }
          let r;
          if (t === 0) r = this.subx(d, 0, sz);
          else if (t === 1) { r = 0; this.sr = (this.sr & ~(FN | FZ | FV | FC)) | FZ; }
          else if (t === 2) r = this.sub(d, 0, sz, 0);
          else { r = (~d & MASK[sz]) >>> 0; this.nz(r, sz); }
          if (mode === 0) { this.wrReg(reg, sz, r); if (sz === 2) this.idle(2); } else this.wr(ad, sz, r);
          return;
        }
        case 0x4800:
          if (sz === 3) { // 0x48C0: EXT.L / MOVEM.L; 0x4800 sz 0 is NBCD
          }
          break;
      }
      switch (op & 0xFFC0) {
        case 0x4800: return this.nbcd(op);
        case 0x4840:
          if (mode === 0) { const v = this.d[reg], r = ((v << 16) | (v >>> 16)) | 0; this.d[reg] = r; this.nz(r >>> 0, 2); return; }
          if (mode === 1 || mode === 3 || mode === 4 || (mode === 7 && reg > 3)) return this.illegal();
          { const ad = this.ea(mode, reg, 2); if (mode === 6 || (mode === 7 && reg === 3)) this.idle(2); this.push32(ad); return; } // PEA
        case 0x4880: case 0x48C0:
          if (mode === 0) { // EXT
            const long = op & 0x40, v = this.d[reg], r = long ? (v << 16) >> 16 : ((v << 24) >> 24) & 0xFFFF;
            if (long) this.d[reg] = r; else this.wrReg(reg, 1, r);
            this.nz(long ? r >>> 0 : r, long ? 2 : 1); return;
          }
          return this.movemToMem(op, mode, reg);
        case 0x4C80: case 0x4CC0: return this.movemToReg(op, mode, reg);
        case 0x4A00: case 0x4A40: case 0x4A80: { // TST
          if (mode === 1 || (mode === 7 && reg > 1)) return this.illegal();   // (68000: no An, no PC-relative, no immediate)
          this.nz(this.rdEA(mode, reg, sz), sz); return;
        }
        case 0x4AC0: { // TAS (0x4AFC is ILLEGAL)
          if (op === 0x4AFC || mode === 1 || (mode === 7 && reg > 1)) return this.illegal();
          if (mode === 0) { const v = this.d[reg] & 0xFF; this.nz(v, 0); this.d[reg] |= 0x80; return; }
          const ad = this.ea(mode, reg, 0), v = this.r8(ad); this.nz(v, 0); this.idle(6); this.w8(ad, v | 0x80); return;
        }
        case 0x4E80: case 0x4EC0: { // JSR, JMP
          if (mode < 2 || mode === 3 || mode === 4 || (mode === 7 && reg > 3)) return this.illegal();
          const ad = this.ea(mode, reg, 2);
          this.idle(mode === 2 ? 4 : mode === 5 ? 2 : mode === 6 ? 4 : reg === 0 ? 2 : reg === 1 ? 0 : reg === 2 ? 2 : 4);
          if (op & 0x40) this.pc = ad; else { this.push32(this.pc); this.pc = ad; }
          return;
        }
      }
      if ((op & 0xFFF0) === 0x4E40) return this.trapAt(32 + (op & 15), this.pc);
      if ((op & 0xFFF8) === 0x4E50) { // LINK
        const dsp = this.fetch() << 16 >> 16;
        this.a[7] -= 4; this.w32(this.a[7] >>> 0, (reg === 7 ? this.a[7] : this.a[reg]) >>> 0);   // (LINK A7 pushes the lowered A7)
        this.a[reg] = this.a[7]; this.a[7] += dsp; return;
      }
      if ((op & 0xFFF8) === 0x4E58) { this.a[7] = this.a[reg]; this.a[reg] = this.pop32(); return; } // UNLK
      if ((op & 0xFFF8) === 0x4E60) { if (!(this.sr & 0x2000)) return this.privilege(); this.usp = this.a[reg]; return; }
      if ((op & 0xFFF8) === 0x4E68) { if (!(this.sr & 0x2000)) return this.privilege(); this.a[reg] = this.usp; return; }
      switch (op) {
        case 0x4E70: if (!(this.sr & 0x2000)) return this.privilege(); if (this.bus.reset) this.bus.reset(); this.idle(128); return;
        case 0x4E71: return;
        case 0x4E72: { if (!(this.sr & 0x2000)) return this.privilege(); const v = this.fetch(); this.cyc -= 8; this.wacc--; this.setSR(v); this.stopped = true; return; }   // (STOP is 4 clocks)
        case 0x4E73: { if (!(this.sr & 0x2000)) return this.privilege(); const s = this.pop16(), p = this.pop32(); this.setSR(s); this.pc = p; this.idle(4); return; }
        case 0x4E75: this.pc = this.pop32(); this.idle(4); return;
        case 0x4E76: if (this.sr & FV) this.trapAt(7, this.pc); return;
        case 0x4E77: { const c = this.pop16(); this.sr = (this.sr & 0xFF00) | (c & 0x1F); this.pc = this.pop32(); this.idle(4); return; }
      }
      return this.illegal();
    }
    movemToMem(op, mode, reg) {
      const long = (op & 0x40) !== 0, sz = long ? 2 : 1, step = long ? 4 : 2, mask = this.fetch();
      if (mode === 0 || mode === 1 || mode === 3 || (mode === 7 && reg > 1)) return this.illegal();
      if (mode === 4) {
        let ad = this.a[reg] >>> 0; const init = this.a[reg];
        for (let i = 0; i < 16; i++) if (mask & (1 << i)) { // bit 0 is A7
          const r = 15 - i, v = r === 8 + reg ? init : (r < 8 ? this.d[r] : this.a[r - 8]);
          ad = (ad - step) >>> 0; this.wr(ad, sz, v >>> 0);
        }
        this.a[reg] = ad; return;
      }
      let ad = this.ea(mode, reg, sz);
      for (let i = 0; i < 16; i++) if (mask & (1 << i)) { this.wr(ad, sz, (i < 8 ? this.d[i] : this.a[i - 8]) >>> 0); ad = (ad + step) >>> 0; }
    }
    movemToReg(op, mode, reg) {
      const long = (op & 0x40) !== 0, sz = long ? 2 : 1, step = long ? 4 : 2, mask = this.fetch();
      if (mode === 0 || mode === 1 || mode === 4 || (mode === 7 && reg > 3)) return this.illegal();
      let ad = mode === 3 ? this.a[reg] >>> 0 : this.ea(mode, reg, sz);
      for (let i = 0; i < 16; i++) if (mask & (1 << i)) {
        const v = long ? this.r32(ad) | 0 : (this.r16(ad) << 16) >> 16;
        if (i < 8) this.d[i] = v; else this.a[i - 8] = v;
        ad = (ad + step) >>> 0;
      }
      this.dummy(1);
      if (mode === 3) this.a[reg] = ad;
    }

    group5(op) {
      const mode = (op >> 3) & 7, reg = op & 7, sz = (op >> 6) & 3;
      if (sz === 3) {
        const c = (op >> 8) & 15;
        if (mode === 1) { // DBcc
          const dsp = this.fetch() << 16 >> 16;
          if (this.cond(c)) { this.idle(4); return; }
          const w = ((this.d[reg] & 0xFFFF) - 1) & 0xFFFF; this.wrReg(reg, 1, w);
          if (w !== 0xFFFF) { this.pc = (this.pc - 2 + dsp) >>> 0; this.idle(2); } else this.idle(6);
          return;
        }
        if (mode === 7 && reg > 1) return this.illegal();
        const t = this.cond(c);
        if (mode === 0) { this.wrReg(reg, 0, t ? 0xFF : 0); if (t) this.idle(2); return; }
        const ad = this.ea(mode, reg, 0); this.dummy(0); this.w8(ad, t ? 0xFF : 0); return;
      }
      let q = (op >> 9) & 7; if (q === 0) q = 8;
      const sub = (op & 0x100) !== 0;
      if (mode === 1) { if (sz === 0) return this.illegal(); this.a[reg] += sub ? -q : q; if (sz === 2 || sub) this.idle(4); return; }   // (Musashi: ADDQ.W #,An is 4, SUBQ.W #,An 8)
      if (mode === 7 && reg > 1) return this.illegal();
      if (mode === 0) {
        const d = sz === 2 ? this.d[reg] >>> 0 : this.d[reg] & MASK[sz], r = sub ? this.sub(q, d, sz, 0) : this.add(q, d, sz, 0);
        this.wrReg(reg, sz, r); if (sz === 2) this.idle(4); return;
      }
      const ad = this.ea(mode, reg, sz), d = this.rd(ad, sz);
      this.wr(ad, sz, sub ? this.sub(q, d, sz, 0) : this.add(q, d, sz, 0));
    }

    branch(op) {
      const c = (op >> 8) & 15; let dsp = (op << 24) >> 24; const base = this.pc;
      const word = dsp === 0; if (word) dsp = this.fetch() << 16 >> 16;
      if (c === 1) { this.push32(this.pc); this.pc = (base + dsp) >>> 0; this.idle(2); if (!word) this.dummy(1); return; } // BSR
      if (c === 0 || this.cond(c)) { this.pc = (base + dsp) >>> 0; this.idle(2); if (!word) this.dummy(1); return; }
      this.idle(word ? 4 : 4);
    }

    group8(op) {
      const mode = (op >> 3) & 7, reg = op & 7, dn = (op >> 9) & 7, sz = (op >> 6) & 3;
      if (sz === 3) { // DIVU / DIVS
        if (mode === 1) return this.illegal();
        return this.div(op & 0x100, this.rdEA(mode, reg, 1), dn);
      }
      if ((op & 0x1F0) === 0x100) return this.bcd(op, 1); // SBCD
      return this.orAnd(op, mode, reg, dn, sz, true);
    }
    groupC(op) {
      const mode = (op >> 3) & 7, reg = op & 7, dn = (op >> 9) & 7, sz = (op >> 6) & 3;
      if (sz === 3) { // MULU / MULS
        if (mode === 1) return this.illegal();
        const s = this.rdEA(mode, reg, 1), signed = op & 0x100;
        let r, n = 0;
        if (signed) { r = (((s << 16) >> 16) * ((this.d[dn] << 16) >> 16)) | 0; let t = (s << 1) & 0x1FFFF; for (let i = 0; i < 16; i++) { const b = (t >> i) & 3; if (b === 1 || b === 2) n++; } }
        else { r = Math.imul(s, this.d[dn] & 0xFFFF); for (let i = 0; i < 16; i++) if (s & (1 << i)) n++; }
        this.d[dn] = r; this.nz(r >>> 0, 2); this.idle(34 + 2 * n); return;
      }
      if ((op & 0x1F0) === 0x100) return this.bcd(op, 0); // ABCD
      if ((op & 0x130) === 0x100 && sz !== 3) { // EXG: 0xC140 Dn,Dn / 0xC148 An,An / 0xC188 Dn,An
        const m = (op >> 3) & 31, rx = dn, ry = reg;
        if (m === 8) { const t = this.d[rx]; this.d[rx] = this.d[ry]; this.d[ry] = t; this.idle(2); return; }
        if (m === 9) { const t = this.a[rx]; this.a[rx] = this.a[ry]; this.a[ry] = t; this.idle(2); return; }
        if (m === 17) { const t = this.d[rx]; this.d[rx] = this.a[ry]; this.a[ry] = t; this.idle(2); return; }
        return this.illegal();
      }
      return this.orAnd(op, mode, reg, dn, sz, false);
    }
    orAnd(op, mode, reg, dn, sz, isOr) {
      const toEA = (op & 0x100) !== 0;
      if (toEA) {
        if (mode < 2 || (mode === 7 && reg > 1)) return this.illegal();
        const s = sz === 2 ? this.d[dn] >>> 0 : this.d[dn] & MASK[sz], ad = this.ea(mode, reg, sz), d = this.rd(ad, sz);
        const r = (isOr ? s | d : s & d) >>> 0; this.logic(r, sz); this.wr(ad, sz, r); return;
      }
      if (mode === 1) return this.illegal();
      const s = this.rdEA(mode, reg, sz), d = sz === 2 ? this.d[dn] >>> 0 : this.d[dn] & MASK[sz];
      const r = (isOr ? s | d : s & d) >>> 0; this.logic(r, sz); this.wrReg(dn, sz, r);
      this.erIdle(sz, mode, reg);
    }
    // the idle clocks of ADD/SUB/AND/OR <ea>,Dn (Musashi: long 6 with 2 more for an immediate source, byte and word 4 with 2 more for an immediate)
    erIdle(sz, mode, reg) { const imm = mode === 7 && reg === 4; if (sz === 2) this.idle(imm ? 4 : 2); else if (imm) this.idle(2); }

    addsub(op, isSub) { // groups 9 (SUB) and D (ADD)
      const mode = (op >> 3) & 7, reg = op & 7, dn = (op >> 9) & 7, sz = (op >> 6) & 3;
      if (sz === 3) { // SUBA / ADDA
        const size = (op & 0x100) ? 2 : 1, s = sx(this.rdEA(mode, reg, size), size);
        this.a[dn] = isSub ? this.a[dn] - s : this.a[dn] + s;
        { const imm = mode === 7 && reg === 4; this.idle(size === 2 ? (imm ? 4 : 2) : (imm ? 6 : 4)); } return;
      }
      if ((op & 0x130) === 0x100) { // SUBX / ADDX
        const rm = op & 8;
        if (!rm) {
          const s = sz === 2 ? this.d[reg] >>> 0 : this.d[reg] & MASK[sz], d = sz === 2 ? this.d[dn] >>> 0 : this.d[dn] & MASK[sz];
          this.wrReg(dn, sz, isSub ? this.subx(s, d, sz) : this.addx(s, d, sz)); if (sz === 2) this.idle(4); return;
        }
        const as = this.ea(4, reg, sz), s = this.rd(as, sz), ad = this.ea(4, dn, sz), d = this.rd(ad, sz);
        this.cyc -= 2; this.wr(ad, sz, isSub ? this.subx(s, d, sz) : this.addx(s, d, sz)); return;
      }
      if (op & 0x100) { // Dn op <ea> -> <ea>
        if (mode < 2 || (mode === 7 && reg > 1)) return this.illegal();
        const s = sz === 2 ? this.d[dn] >>> 0 : this.d[dn] & MASK[sz], ad = this.ea(mode, reg, sz), d = this.rd(ad, sz);
        this.wr(ad, sz, isSub ? this.sub(s, d, sz, 0) : this.add(s, d, sz, 0)); return;
      }
      if (mode === 1 && sz === 0) return this.illegal();
      const s = this.rdEA(mode, reg, sz), d = sz === 2 ? this.d[dn] >>> 0 : this.d[dn] & MASK[sz];
      this.wrReg(dn, sz, isSub ? this.sub(s, d, sz, 0) : this.add(s, d, sz, 0));
      this.erIdle(sz, mode, reg);
    }

    groupB(op) {
      const mode = (op >> 3) & 7, reg = op & 7, dn = (op >> 9) & 7, sz = (op >> 6) & 3;
      if (sz === 3) { // CMPA
        const size = (op & 0x100) ? 2 : 1, s = sx(this.rdEA(mode, reg, size), size);
        this.cmp(s >>> 0, this.a[dn] >>> 0, 2); this.idle(2); return;
      }
      if (!(op & 0x100)) { // CMP
        if (mode === 1 && sz === 0) return this.illegal();
        const s = this.rdEA(mode, reg, sz), d = sz === 2 ? this.d[dn] >>> 0 : this.d[dn] & MASK[sz];
        this.cmp(s, d, sz); if (sz === 2) this.idle(2); return;
      }
      if (mode === 1) { // CMPM (Ay)+,(Ax)+
        const as = this.ea(3, reg, sz), s = this.rd(as, sz), ad = this.ea(3, dn, sz), d = this.rd(ad, sz);
        this.cmp(s, d, sz); return;
      }
      // EOR Dn,<ea>
      if (mode === 7 && reg > 1) return this.illegal();
      const s = sz === 2 ? this.d[dn] >>> 0 : this.d[dn] & MASK[sz];
      if (mode === 0) { const d = sz === 2 ? this.d[reg] >>> 0 : this.d[reg] & MASK[sz], r = (s ^ d) >>> 0; this.logic(r, sz); this.wrReg(reg, sz, r); if (sz === 2) this.idle(4); return; }
      const ad = this.ea(mode, reg, sz), r = (s ^ this.rd(ad, sz)) >>> 0; this.logic(r, sz); this.wr(ad, sz, r);
    }

    div(signed, s, dn) {
      const dv = this.d[dn];
      if (s === 0) { this.trapAt(5, this.pc); return; }   // (flags are left as they were)
      let q, r;
      if (!signed) {
        const dd = dv >>> 0; q = Math.floor(dd / s); r = dd - q * s;
        if (q > 0xFFFF) { this.sr |= FV; this.idle(6); return; }   // overflow: V only (N, Z, C undefined; left alone)
        this.d[dn] = ((r << 16) | q) | 0; this.sr = (this.sr & ~(FN | FZ | FV | FC)) | ((q & 0x8000) ? FN : 0) | (q === 0 ? FZ : 0);
        this.idle(136); return;
      }
      const ds = (s << 16) >> 16; q = Math.trunc(dv / ds); r = dv - q * ds;
      if (q > 32767 || q < -32768) { this.sr |= FV; this.idle(8); return; }
      this.d[dn] = (((r & 0xFFFF) << 16) | (q & 0xFFFF)) | 0;
      this.sr = (this.sr & ~(FN | FZ | FV | FC)) | ((q & 0x8000) ? FN : 0) | ((q & 0xFFFF) === 0 ? FZ : 0);
      this.idle(154);
    }

    // ABCD (sub = 0) and SBCD (sub = 1), Dy,Dx or -(Ay),-(Ax); V and N are undefined on a real 68000, here as Musashi has them
    bcd(op, sub) {
      const rx = (op >> 9) & 7, ry = op & 7, mem = (op & 8) !== 0;
      let s, d, ad = 0;
      if (mem) { const as = this.ea(4, ry, 0); s = this.r8(as); ad = this.ea(4, rx, 0); d = this.r8(ad); this.cyc -= 2; }
      else { s = this.d[ry] & 0xFF; d = this.d[rx] & 0xFF; this.idle(2); }
      const x = (this.sr & FX) ? 1 : 0; let res, v, c;
      if (!sub) {
        res = (s & 15) + (d & 15) + x; v = ~res; if (res > 9) res += 6;
        res += (s & 0xF0) + (d & 0xF0); c = res > 0x99; if (c) res -= 0xA0;
      } else {
        res = ((d & 15) - (s & 15) - x) | 0; v = ~res; if ((res >>> 0) > 9) res -= 6;
        res += (d & 0xF0) - (s & 0xF0); c = (res >>> 0) > 0x99; if (c) res += 0xA0;
      }
      v &= res; const n = (res & 0x80) !== 0; res &= 0xFF;
      this.bcdFlags(res, c, (v & 0x80) !== 0, n);
      if (mem) this.w8(ad, res); else this.wrReg(rx, 0, res);
    }
    bcdFlags(r, c, v, n) { const z = this.sr & FZ; this.sr = (this.sr & ~(FN | FZ | FV | FC | FX)) | (n ? FN : 0) | (r === 0 ? z : 0) | (v ? FV : 0) | (c ? FC | FX : 0); }
    nbcd(op) {
      const mode = (op >> 3) & 7, reg = op & 7;
      if (mode === 1 || (mode === 7 && reg > 1)) return this.illegal();
      let ad = 0, d;
      if (mode === 0) { d = this.d[reg] & 0xFF; this.idle(2); } else { ad = this.ea(mode, reg, 0); d = this.r8(ad); }
      const x = (this.sr & FX) ? 1 : 0; let res = (0x9A - d - x) & 0xFF;
      if (res !== 0x9A) {
        let v = ~res; if ((res & 15) === 10) res = (res & 0xF0) + 0x10; res &= 0xFF; v &= res;
        this.bcdFlags(res, true, (v & 0x80) !== 0, (res & 0x80) !== 0);
        if (mode === 0) this.wrReg(reg, 0, res); else this.w8(ad, res);
      } else { // the result is zero: C and X clear
        this.sr = (this.sr & ~(FN | FV | FC | FX)) | ((res & 0x80) ? FN : 0);
        if (mode !== 0) this.w8(ad, d);
      }
    }

    shift(op) {
      const sz = (op >> 6) & 3;
      if (sz === 3) { // memory shift by one, word size
        const mode = (op >> 3) & 7, reg = op & 7;
        if (mode < 2 || (mode === 7 && reg > 1) || (op & 0x800)) return this.illegal();
        const ad = this.ea(mode, reg, 1), v = this.r16(ad), r = this.shiftOp((op >> 9) & 3, (op & 0x100) !== 0, v, 1, 1);
        this.w16(ad, r); return;
      }
      const reg = op & 7, regCount = (op & 0x20) !== 0;
      let n = (op >> 9) & 7; if (regCount) n = this.d[n] & 63; else if (n === 0) n = 8;
      const v = sz === 2 ? this.d[reg] >>> 0 : this.d[reg] & MASK[sz];
      const r = this.shiftOp((op >> 3) & 3, (op & 0x100) !== 0, v, sz, n);
      this.wrReg(reg, sz, r); this.idle(sz === 2 ? 4 + 2 * n : 2 + 2 * n);
    }
    // type: 0 AS, 1 LS, 2 ROX, 3 RO; left: direction; returns the result and sets the flags
    shiftOp(type, left, v, sz, n) {
      const bits = 8 << sz, m = MASK[sz], msb = MSB[sz];
      let r = v, c = 0, vf = 0, x = (this.sr & FX) !== 0;
      const keepX = type === 3 || n === 0;
      if (type === 0) {
        if (left) {
          if (n === 0) r = v;
          else if (n >= bits) { r = 0; c = n === bits ? v & 1 : 0; vf = v !== 0; }
          else {
            r = sz === 2 ? (v << n) >>> 0 : (v << n) & m; c = (v >>> (bits - n)) & 1;
            const top = n + 1 >= 32 ? 0xFFFFFFFF : ((1 << (n + 1)) - 1), t = (v >>> (bits - 1 - n)) & top; vf = t !== 0 && t !== top;
          }
        } else {
          const sg = (v & msb) !== 0;
          if (n === 0) r = v; else if (n >= bits) { r = sg ? m : 0; c = sg ? 1 : 0; r = r >>> 0; }
          else { r = (sx(v, sz) >> n) & m; r = r >>> 0; c = (sx(v, sz) >> (n - 1)) & 1; }
        }
      } else if (type === 1) {
        if (left) {
          if (n === 0) r = v; else if (n > bits) { r = 0; c = 0; } else if (n === bits) { r = 0; c = v & 1; }
          else { r = sz === 2 ? (v << n) >>> 0 : (v << n) & m; c = (v >>> (bits - n)) & 1; }
        } else {
          if (n === 0) r = v; else if (n > bits) { r = 0; c = 0; } else if (n === bits) { r = 0; c = (v & msb) ? 1 : 0; }
          else { r = v >>> n; c = (v >>> (n - 1)) & 1; }
        }
      } else if (type === 3) {
        const k = n % bits;
        if (n === 0) r = v;
        else if (left) { r = k === 0 ? v : (sz === 2 ? ((v << k) | (v >>> (bits - k))) >>> 0 : (((v << k) | (v >>> (bits - k))) & m)); c = r & 1; }
        else { r = k === 0 ? v : (sz === 2 ? ((v >>> k) | (v << (bits - k))) >>> 0 : (((v >>> k) | (v << (bits - k))) & m)); c = (r & msb) ? 1 : 0; }
      } else {
        // rotate through X: bits + 1 wide
        let xx = x ? 1 : 0; r = v;
        const k = n % (bits + 1);
        for (let i = 0; i < k; i++) {
          if (left) { const o = (r & msb) ? 1 : 0; r = sz === 2 ? ((r << 1) | xx) >>> 0 : (((r << 1) | xx) & m); xx = o; }
          else { const o = r & 1; r = sz === 2 ? ((r >>> 1) | (xx ? 0x80000000 : 0)) >>> 0 : ((r >>> 1) | (xx ? msb : 0)); xx = o; }
        }
        c = xx; x = xx === 1; this.sr = (this.sr & ~FX) | (x ? FX : 0);
        if (n === 0) c = (this.sr & FX) ? 1 : 0;
        this.flags(r, sz, c, 0); return r;
      }
      this.flags(r, sz, c, vf, keepX ? undefined : c);
      return r;
    }
  }
  global.M68k = M68k;
  if (typeof module !== 'undefined') module.exports = M68k;
})(typeof window !== 'undefined' ? window : globalThis);
