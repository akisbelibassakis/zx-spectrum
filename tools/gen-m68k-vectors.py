#!/usr/bin/env python3
"""Makes 68000 test vectors for test/m68k-test.js by running random instructions through Musashi.

Needs the Python package `machine68k` (it carries the Musashi 68000 core):
    python3 -m venv /tmp/ve && /tmp/ve/bin/pip install machine68k
    /tmp/ve/bin/python tools/gen-m68k-vectors.py OUT.json [cases-per-opcode] [seed] [opcode-step]

One case = a random machine state, ONE instruction, and what Musashi says afterwards (registers, the bytes that were
written, and the 68000 clocks). Only the bytes the instruction touched are listed; every other byte is zero.
Cases where Musashi takes an address error are dropped (the 68008 has no address errors).
"""
import json, random, sys
import machine68k as m

R = m.Register
out = sys.argv[1]
per = int(sys.argv[2]) if len(sys.argv) > 2 else 1
rng = random.Random(int(sys.argv[3]) if len(sys.argv) > 3 else 1)
step = int(sys.argv[4]) if len(sys.argv) > 4 else 1   # 7 = every 7th opcode (the committed sample)

mach = m.Machine(m.CPUType.M68000, 16384)
cpu, mem = mach.cpu, mach.mem
log = []
def trace(ev, size, addr, val):
    log.append((ev, size, addr, val)); return 0
mem.set_trace_func(trace)
mem.set_trace_mode(True)

def rnd_data():
    k = rng.random()
    if k < .35: return rng.getrandbits(32)
    if k < .6: return rng.randrange(0, 0x100)
    if k < .8: return rng.randrange(0, 0x10000)
    if k < .9: return (-rng.randrange(1, 0x100)) & 0xFFFFFFFF
    return rng.choice([0, 0x7F, 0x80, 0xFF, 0x7FFF, 0x8000, 0xFFFF, 0x7FFFFFFF, 0x80000000, 0xFFFFFFFF])

def rnd_addr():  # even or odd, inside the random 64K RAM
    return rng.randrange(0x1000, 0xE000)

def make(op):
    pc = rng.randrange(0x400, 0x800) & ~1
    sr = rng.choice([0x2000, 0x0000, 0x2000, 0x0000, 0x2700, 0x0700]) | rng.getrandbits(5) | (rng.randrange(8) << 8 if rng.random() < .3 else 0)
    st = {'d': [rnd_data() for _ in range(8)], 'a': [rnd_addr() if rng.random() < .85 else rnd_data() for _ in range(7)],
          'usp': rnd_addr(), 'ssp': rnd_addr(), 'sr': sr, 'pc': pc}
    return st

def load_state(st, op, ext):
    mem.w_block(0, ram_init)           # all 64K random, the rest is zero
    cpu.pulse_reset(); cpu.execute(1)  # (an earlier STOP would leave it stopped)
    cpu.w_sr(0x2700)                   # supervisor first, so both stack pointers can be set
    cpu.w_usp(st['usp']); cpu.w_isp(st['ssp'])
    # a real MOVE #imm,SR switches the stack pointers like the hardware (w_sr does not); T is set afterwards
    mem.w16(0xFF00, 0x46FC); mem.w16(0xFF02, st['sr'] & ~0x8000)
    cpu.w_pc(0xFF00); cpu.execute(1)
    if st['sr'] & 0x8000: cpu.w_sr(cpu.r_sr() | 0x8000)
    mem.w_block(0, ram_init)
    for i in range(8): cpu.w_reg(R(i), st['d'][i])
    for i in range(7): cpu.w_reg(R(8 + i), st['a'][i])
    mem.w16(st['pc'], op)
    for i, e in enumerate(ext): mem.w16(st['pc'] + 2 + 2 * i, e)
    cpu.w_pc(st['pc'])

def new_image():  # 64K of random bytes, but the vector table is fixed: vector n points to 0x1000 + 16 n (test/m68k-test.js has the same table)
    b = bytearray(rng.getrandbits(8) for _ in range(0x10000))
    for n in range(256): b[n * 4:n * 4 + 4] = (0x1000 + 16 * n).to_bytes(4, 'big')
    return bytes(b)

cases = []
ram_init = new_image()
skipped = 0
dirty = []
for op in range(0, 0x10000, step):
    if 0xF620 <= op <= 0xF62F: continue   # machine68k uses these for its own host traps
    for _ in range(per):
        if rng.random() < .05: ram_init = new_image()
        for a in dirty:
            if a >= 0x10000: mem.w8(a, 0)   # (memory above the 64K image must be zero again for the next case)
        dirty = []
        st = make(op); ext = [rng.getrandbits(16) for _ in range(5)]
        # the instruction sits at pc; its words are the opcode and the random extension words
        load_state(st, op, ext)
        log.clear()
        res = cpu.execute(1)
        dirty = [(addr + k) & 0xFFFFFF for ev, size, addr, val in log if ev == 'W' for k in range(1 << size)]
        if any(e[2] in (12, 14) and e[0] == 'R' for e in log):   # address error vector read
            skipped += 1; continue
        if any(e[2] >= 0xFF0000 for e in log):  # the top 64K of machine68k's 16 MB is reserved for its own traps, not plain RAM
            skipped += 1; continue
        touched = {}
        for ev, size, addr, val in log:
            n = 1 << size
            for k in range(n):
                a = (addr + k) & 0xFFFFFF
                b = (val >> (8 * (n - 1 - k))) & 255
                if ev == 'R' and a not in touched: touched[a] = b
        # initial bytes = what was read first (or, for a write first, the byte that was there before)
        init_mem = {}
        for ev, size, addr, val in log[:1]: pass
        # the initial byte of every touched address: from the loaded image
        addrs = set()
        writes = {}
        for ev, size, addr, val in log:
            n = 1 << size
            for k in range(n):
                a = (addr + k) & 0xFFFFFF
                addrs.add(a)
                if ev == 'W': writes[a] = (val >> (8 * (n - 1 - k))) & 255
        def img(a, src=None):
            return ram_init[a] if a < 0x10000 else 0
        # the code words are in memory too (opcode and ext words)
        code = {st['pc'] + k: v for k, v in enumerate(op.to_bytes(2, 'big') + b''.join(e.to_bytes(2, 'big') for e in ext))}
        initial_ram = {}
        for a in addrs:
            initial_ram[a] = code[a] if a in code else img(a)
        final = {'d': [cpu.r_reg(R(i)) for i in range(8)], 'a': [cpu.r_reg(R(8 + i)) for i in range(7)],
                 'sr': cpu.r_sr(), 'pc': cpu.r_pc()}
        final['usp'] = cpu.r_usp(); final['ssp'] = cpu.r_isp()
        final['ram'] = sorted([a, v] for a, v in writes.items())
        cases.append({'op': op, 'initial': {**st, 'ram': sorted([a, v] for a, v in initial_ram.items())}, 'final': final, 'cycles': res.cycles})
with open(out, 'w') as f: json.dump(cases, f, separators=(',', ':'))
print(len(cases), 'cases,', skipped, 'dropped (address errors)')
