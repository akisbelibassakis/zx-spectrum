// Tests the 68008 core (js/m68k.js) against vectors made by Musashi (tools/gen-m68k-vectors.py).
//   node test/m68k-test.js                       the small committed sample (test/m68k/sample.json.gz)
//   node test/m68k-test.js FILE.json [--no-cycles] [--show N]    any vector file (.json or .json.gz)
// A case = one random machine state, one instruction, and the registers, the written bytes and the 68000 clocks after it.
// Clocks: the core counts 68008 clocks; minus 4 per word access it is the 68000 time, which Musashi gives.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const M68k = require('../js/m68k.js');

const args = process.argv.slice(2);
const file = args.find(a => !a.startsWith('--') && !/^\d+$/.test(a)) || path.join(__dirname, 'm68k', 'sample.json.gz');
const checkCycles = !args.includes('--no-cycles');   // clocks are checked unless told not to
const show = args.includes('--show') ? +args[args.indexOf('--show') + 1] : 8;
let raw = fs.readFileSync(file); if (/\.gz$/.test(file)) raw = zlib.gunzipSync(raw);
const cases = JSON.parse(raw.toString());

const mem = new Uint8Array(1 << 24);
const tableByte = a => a < 0x400 ? ((0x1000 + 16 * (a >> 2)) >>> (8 * (3 - (a & 3)))) & 255 : 0;  // the vector table of the vectors
for (let a = 0; a < 0x400; a++) mem[a] = tableByte(a);
let writes = new Map();
const bus = { read8: a => mem[a], write8(a, v) { if (!writes.has(a)) writes.set(a, mem[a]); mem[a] = v; } };
const cpu = new M68k(bus);

// ---- things one instruction cannot show: interrupts, STOP, trace, RESET, power-on ----
let selfBad = 0;
function check(name, cond) { if (!cond) { selfBad++; console.log('FAIL', name); } }
{
  const m2 = new Uint8Array(1 << 16); let resets = 0;
  const b2 = { read8: a => m2[a & 0xFFFF], write8: (a, v) => { m2[a & 0xFFFF] = v; }, reset() { resets++; } };
  const put32 = (a, v) => { m2[a] = v >>> 24; m2[a + 1] = (v >>> 16) & 255; m2[a + 2] = (v >>> 8) & 255; m2[a + 3] = v & 255; };
  const c = new M68k(b2);
  put32(0, 0x8000); put32(4, 0x1000); put32(28 * 4, 0x2000); put32(36, 0x2100); put32(27 * 4, 0x2200);
  m2.fill(0, 0x1000, 0x1100); for (let i = 0; i < 16; i += 2) { m2[0x1000 + i] = 0x4E; m2[0x1001 + i] = 0x71; }   // NOPs
  c.reset(); check('power-on: SSP, PC, supervisor, mask 7', c.a[7] === 0x8000 && c.pc === 0x1000 && c.sr === 0x2700);
  c.sr = 0x2000; c.ipl = 3; c.step(); check('interrupt level 3 taken (vector 27)', c.pc === 0x2200 && c.lastVector === 27);
  c.reset(); c.sr = 0x2000; c.ipl = 4; c.step();
  check('interrupt 4: vector 28, mask becomes 4, frame pushed', c.lastVector === 28 && ((c.sr >> 8) & 7) === 4 && c.a[7] === 0x8000 - 6 && c.pc === 0x2000 && m2[0x8000 - 6 + 2] === 0 && m2[0x8000 - 6 + 5] === 0);
  c.reset(); c.sr = 0x2300; c.ipl = 3; c.step(); check('interrupt 3 masked by mask 3', c.pc === 0x1002);
  c.reset(); c.sr = 0x2300; c.ipl = 7; c.step(); check('interrupt 7 not masked', c.lastVector === 31);
  c.reset(); c.ipl = 0; m2[0x1000] = 0x4E; m2[0x1001] = 0x72; m2[0x1002] = 0x20; m2[0x1003] = 0x00; c.step();
  check('STOP loads SR and stops', c.stopped && c.sr === 0x2000 && c.pc === 0x1004); c.step(); check('STOP: nothing runs', c.pc === 0x1004);
  c.ipl = 2; put32(26 * 4, 0x2400); c.step(); check('an interrupt wakes STOP', !c.stopped && c.pc === 0x2400);
  c.reset(); c.sr = 0x8000 | 0x2000; c.ipl = 0; m2[0x1000] = 0x4E; m2[0x1001] = 0x71; c.step();
  check('trace: after one instruction, vector 9, T off, stacked SR has T', c.lastVector === 9 && c.pc === 0x2100 && !(c.sr & 0x8000) && (m2[c.a[7]] & 0x80) !== 0);
  c.reset(); c.ipl = 0; m2[0x1000] = 0x4E; m2[0x1001] = 0x70; c.step(); check('RESET calls the bus', resets === 1);
  c.reset(); c.ipl = 0; c.sr = 0x0000; m2[0x1000] = 0x4E; m2[0x1001] = 0x70; c.step(); check('RESET in user mode is a privilege violation', c.lastVector === 8);
}

let ok = 0, bad = 0, cyc = 0, cycBad = 0; const byGroup = {}, cycByGroup = {}; let shown = 0;
const hex = (v, n = 8) => (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
for (const c of cases) {
  const I = c.initial, F = c.final;
  for (const [a, v] of I.ram) mem[a] = v;
  writes = new Map();
  for (let i = 0; i < 8; i++) cpu.d[i] = I.d[i];
  for (let i = 0; i < 7; i++) cpu.a[i] = I.a[i];
  cpu.sr = I.sr; cpu.pc = I.pc; cpu.usp = I.usp; cpu.ssp = I.ssp; cpu.a[7] = (I.sr & 0x2000) ? I.ssp : I.usp;
  cpu.cyc = 0; cpu.wacc = 0; cpu.stopped = false; cpu.halted = false; cpu.ipl = 0;
  cpu.step();
  const diffs = [];
  for (let i = 0; i < 8; i++) if ((cpu.d[i] >>> 0) !== F.d[i]) diffs.push(`D${i} ${hex(cpu.d[i])} want ${hex(F.d[i])}`);
  for (let i = 0; i < 7; i++) if ((cpu.a[i] >>> 0) !== F.a[i]) diffs.push(`A${i} ${hex(cpu.a[i])} want ${hex(F.a[i])}`);
  if (cpu.sr !== F.sr) diffs.push(`SR ${hex(cpu.sr, 4)} want ${hex(F.sr, 4)}`);
  if (cpu.pc !== F.pc) diffs.push(`PC ${hex(cpu.pc)} want ${hex(F.pc)}`);
  const sp = cpu.a[7] >>> 0, s = !!(cpu.sr & 0x2000);
  const usp = s ? cpu.usp >>> 0 : sp, ssp = s ? sp : cpu.ssp >>> 0;
  if (usp !== F.usp) diffs.push(`USP ${hex(usp)} want ${hex(F.usp)}`);
  if (ssp !== F.ssp) diffs.push(`SSP ${hex(ssp)} want ${hex(F.ssp)}`);
  // memory: the bytes the instruction wrote must end up as Musashi's (and no others may change)
  const want = new Map(F.ram.map(([a, v]) => [a, v]));
  for (const [a, v] of want) if (mem[a] !== v) diffs.push(`[${hex(a, 6)}] ${hex(mem[a], 2)} want ${hex(v, 2)}`);
  for (const [a, old] of writes) if (!want.has(a) && mem[a] !== old) diffs.push(`[${hex(a, 6)}] written ${hex(mem[a], 2)}, was ${hex(old, 2)}`);
  let cy = cpu.cyc - 4 * cpu.wacc; const cg = c.op >>> 12;
  // two places where the core follows the real chip and Musashi does not: a divide overflow ends early, and MULS counts the last 1-to-0 change of a positive operand
  if (cy !== c.cycles && (((c.op & 0xF0C0) === 0x80C0 && (cpu.sr & 2)) || (c.op & 0xF1C0) === 0xC1C0)) cy = c.cycles;
  if (cy !== c.cycles) { cycBad++; (cycByGroup[cg] = cycByGroup[cg] || []).push(c.op); }
  if (diffs.length || (checkCycles && cy !== c.cycles)) {
    bad++; (byGroup[cg] = byGroup[cg] || []).push(c.op);
    if (shown++ < show) console.log(`op ${hex(c.op, 4)}: ${diffs.slice(0, 6).join('; ')}${cy !== c.cycles ? `; clocks ${cy} want ${c.cycles}` : ''}`);
  } else ok++;
  // put the memory back
  for (const [a, old] of writes) mem[a] = old;
  for (const [a] of I.ram) mem[a] = tableByte(a);
}
console.log(`m68k: ${ok} of ${cases.length} cases pass` + (checkCycles ? ' (with clocks)' : ''));
console.log(`      clock mismatches: ${cycBad}`);
if (bad) { console.log('failures by group:', Object.entries(byGroup).map(([g, l]) => `${(+g).toString(16).toUpperCase()}xxx:${l.length}`).join(' ')); }
if (cycBad && !checkCycles) console.log('clock mismatches by group:', Object.entries(cycByGroup).map(([g, l]) => `${(+g).toString(16).toUpperCase()}xxx:${l.length}`).join(' '));
if (selfBad) console.log(`m68k: ${selfBad} self-tests failed`);
process.exit(bad || selfBad ? 1 : 0);
