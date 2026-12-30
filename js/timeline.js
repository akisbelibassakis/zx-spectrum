// The opening page: Sinclair's computers from 1980 to 1987, their boxes standing to scale on two shelves (one long column
// on a phone held upright), with what each cost. Shown on the first visit; afterwards the page opens on the computer used
// last, and the timeline comes back from the sign at the end of the shelf (or F12). Clicking a box unboxes that computer:
// the box comes forward, opens, and the desk appears.
'use strict';

const Timeline = (() => {
  const A = window.Art81;
  // [box, name, date, what it was, model on the desk (null: not yet)]
  const MACHINES = [
    ['zx80', 'ZX80', 'February 1980', '£99.95 built · 1K · Z80', 'zx80'],
    ['zx81', 'ZX81', 'March 1981', '£69.95 built · 1K · Z80', 'zx81'],
    ['spec48', 'ZX Spectrum', 'April 1982', '£175 · 48K · Z80A', '48'],
    ['md', 'Interface 1 + Microdrive', 'July 1983', '£49.95 each', 'if1'],
    ['ql', 'QL', 'January 1984', '£399 · 128K · 68008', 'ql'],
    ['plus', 'ZX Spectrum+', 'October 1984', '£179.95 · 48K', 'plus'],
    ['128', 'ZX Spectrum 128', 'February 1986', '£179.95 · 128K', '128'],
    ['plus2', 'ZX Spectrum +2', '1986, by Amstrad', '£149 · 128K · tape built in', 'plus2'],
    ['plus3', 'ZX Spectrum +3', '1987, by Amstrad', '£249 · 128K · 3" disk', 'plus3']];
  const LATER = { ql: 'Coming in version 2.1' };
  // what happened in the world between one computer and the next: GAPS[i] lies between MACHINES[i] and MACHINES[i + 1]
  const GAPS = ['<b>December 1980</b> John Lennon is killed in New York', '<b>April 1981</b> the first Space Shuttle, Columbia, flies', '<b>June 1982</b> the Falklands War ends',
    '<b>December 1983</b> Michael Jackson\'s Thriller video is first shown', '<b>June 1984</b> Tetris is first released', '<b>March 1985</b> Mikhail Gorbachev becomes the Soviet leader',
    '<b>April 1986</b> the Chernobyl disaster', '<b>April 1987</b> The Simpsons first appear on television, as short cartoons'];

  const el = document.createElement('div');
  el.id = 'timeline';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Sinclair 1980 to 1987: choose a computer');
  document.body.appendChild(el);

  const seen = () => { try { return !!localStorage.getItem('zxTimelineSeen'); } catch (e) { return true; } };
  const setSeen = () => { try { localStorage.setItem('zxTimelineSeen', '1'); } catch (e) { /* storage unavailable */ } };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');


  // The title: "zeddesk" in the letters of the font "Spec" by Blue91233 (FontStruct, CC BY 3.0, fonts/spec/): the font's outlines (y up,
  // baseline 0, ascender 1455, 2000 units to the em) drawn as paths [outline, advance].
  const GLYPH = {"z": ["M0 0V545H2000V727H0V909H2182V364H182V182H2182V0Z", 2363], "e": ["M1818 545V727H182V545ZM0 0V909H2000V364H182V182H2000V0Z", 2181], "d": ["M1818 182V727H182V182ZM0 0V909H1818V1455H2000V0Z", 2181], "s": ["M0 0V182H1818V364H0V909H2000V727H182V545H2000V0Z", 2181], "k": ["M0 0V1455H182V545H1455V909H1636V545H2000V0H1818V364H182V0Z", 2181]};
  function wordmark(width) {
    const word = 'zeddesk', H = 1455;
    let x = 0, body = '';
    for (const ch of word) { body += `<path transform="translate(${x} ${H}) scale(1 -1)" d="${GLYPH[ch][0]}"/>`; x += GLYPH[ch][1]; }
    const vw = x - 181;   // the last letter's own width, no space after it
    return `<svg class="tlword" viewBox="0 0 ${vw} ${H}" width="${width}" height="${(width * H / vw).toFixed(1)}" fill="currentColor" aria-hidden="true">${body}</svg>`;
  }
  const RAINBOW = '<svg class="tlrainbow" viewBox="0 0 40 40" aria-hidden="true"><path d="M40 4L4 40H12L40 12z" fill="#d9281d"/><path d="M40 13L13 40H21L40 21z" fill="#f5cf12"/><path d="M40 22L22 40H30L40 30z" fill="#4dae3e"/><path d="M40 31L31 40H40z" fill="#28a7b8"/></svg>';
  // the note's lines: no F12 on a phone (no keyboard); on a phone held upright the shelf is a long column
  const coarse = matchMedia('(pointer: coarse)');
  const note = portrait => '<b>How it works</b><ul><li>' + (coarse.matches ? 'Click a box to unbox a computer and play.' : 'Click a box, or choose with the arrow keys and press Enter, to unbox a computer and play.') + '</li>' + (portrait ? '<li>Swipe up for more machines and models.</li>' : '')
    + '<li>Everything on the desk can be dragged.</li><li>The magnifying glass brings the screen up close.</li>' + (coarse.matches ? '' : '<li>F12 brings you back here.</li>') + '</ul>'
    + '<p><b>Full instructions for every machine are in its own manual</b> - the booklet on its desk.</p>';
  const noteHeight = (w, fs, portrait) => { // how tall the note is at this width (measured off screen)
    const t = document.createElement('div');
    t.className = 'tlnote'; t.style.cssText = `position:fixed;visibility:hidden;left:0;top:0;width:${w}px;font-size:${fs}px`; t.innerHTML = note(portrait);
    document.body.appendChild(t);
    const hgt = t.offsetHeight; t.remove(); return hgt;
  };

  function build() {
    const W = innerWidth, H = innerHeight, portrait = W < H, low = !portrait && H < 500;
    // the title in its frame (smaller where the screen is small); the note "How it works" pinned beside it, or behind a ? button
    const hs = portrait ? Math.min(1, (W - 24) / 360) : low ? .55 : Math.max(1, Math.min(W / 1400, H / 950, 1.5));
    let h = `<div class="tlhead" style="--s:${hs}"><h1 class="tlframe" aria-label="Zeddesk">${wordmark(Math.round(280 * hs))}${low ? '' : '<p>Sinclair emulators in one 80s room</p>'}${RAINBOW}</h1></div>`;
    const noteW = portrait ? Math.min(W - 28, 520) : Math.min(360 * hs, W / 2 - 215 * hs - 28), noteFs = portrait ? 12.5 : 13 * hs;
    const noteH = noteHeight(noteW, noteFs, portrait), noteTop = portrait ? Math.round(96 * hs) + 8 : Math.round(22 * hs);
    let under = Infinity; // the top of the boxes under the note (landscape)
    // the shelves' measures (landscape): also used to see how big the pinned note can be
    const top = low ? 46 : Math.max(84, H * .1), rows = [MACHINES.slice(0, 5), MACHINES.slice(5)];
    const capH = low ? 24 : 70, evH = low ? 0 : 52, shelfH = (H - top - 2 * (capH + evH) - 46) / 2, gap = low ? 14 : 30;
    const k = Math.min((W - 60 - gap * 4) / 1891, (shelfH - 12) / 387);
    // the boxes of a shelf are spread over its whole length (the plank runs from 20px to W - 20px): the space between two boxes is
    // what is left after the boxes and a small margin at each end
    const spread = row => {
      const bws = row.reduce((t, m) => t + A.BOXMM[m[0]][0] * k, 0), mg = 14;
      const g = Math.max(gap, (W - 40 - 2 * mg - bws) / (row.length - 1));
      return { x0: Math.max(20 + mg, (W - bws - g * (row.length - 1)) / 2), g };
    };
    // the pinned note is always shown on a computer: if it would touch the boxes of the first shelf it is made smaller (to 72%)
    let nf = 1;
    if (!portrait && !low) {
      const touches = f => { // the top of the first shelf's boxes that stand under a note f times the size
        const sp = spread(rows[0]); let x = sp.x0, u = Infinity;
        for (const m of rows[0]) { const bw = A.BOXMM[m[0]][0] * k; if (x < 28 + noteW * f + 14) u = Math.min(u, top + shelfH - A.BOXMM[m[0]][1] * k); x += bw + sp.g; }
        return u;
      };
      for (; nf > .72 && noteTop + noteHeight(noteW * nf, noteFs * nf, portrait) + 4 > touches(nf); nf -= .04);
    }
    const box = (m, x, y, w, ht) => {
      const [k, name, date, spec, model] = m, later = !model;
      return `<button class="tlbox${later ? ' later' : ''}" data-model="${model || ''}" data-box="${k}" style="left:${x}px;top:${y}px;width:${w}px;height:${ht}px"`
        + ` aria-label="${name}, ${date}${later ? ': ' + LATER[k] : ''}">${A.BOX[k]().replace('<svg', '<svg preserveAspectRatio="none"')}</button>`;
    };
    const cap = (m, x, y, w, small) => {
      const [k, name, date, spec, model] = m;
      return `<div class="tlcap${small ? ' small' : ''}" data-box="${k}" style="left:${x}px;top:${y}px;width:${w}px"><b><span class="nr" title="Channel ${MACHINES.indexOf(m) + 1} on the television">${MACHINES.indexOf(m) + 1}</span>${name}</b><br>${date}${small ? '' : '<br>' + spec}${model ? '' : '<br><i>' + LATER[k] + '</i>'}</div>`;
    };
    if (!portrait) {
      // two shelves, 1980-84 and 1984-87; the boxes to scale (real sizes in mm: Art81.BOXMM); between two boxes a thin line runs
      // down from the plank to what happened in the world then
      const evt = (g, x, y) => {
        const off = Math.min(Math.max(x - 88, 6), W - 182) - x;
        return `<div class="tlev" style="left:${x}px;top:${y + 16}px;height:${capH + 24}px"><span style="left:${off}px">${g}</span></div>`;
      };
      rows.forEach((row, ri) => {
        const y0 = top + shelfH * (ri + 1) + (capH + evH) * ri;
        h += `<div class="tlplank" style="top:${y0}px;height:${low ? 9 : 16}px"></div>`;
        const sp = spread(row);
        let x = sp.x0;
        if (!low && ri === 1) h += evt(GAPS[4], x - 20, y0);   // between the QL, at the end of the first shelf, and the Spectrum+
        row.forEach((m, i) => {
          const [mw, mh] = A.BOXMM[m[0]], bw = mw * k, bh = mh * k;
          if (ri === 0 && x < 28 + noteW + 14) under = Math.min(under, y0 - bh);
          h += box(m, x, y0 - bh, bw, bh) + cap(m, x + bw / 2 - 95, y0 + (low ? 11 : 22), 190, low);
          if (!low && i < row.length - 1) h += evt(GAPS[ri ? 5 + i : i], x + bw + sp.g / 2, y0);
          x += bw + sp.g;
        });
      });
    } else {
      // a phone held upright: one long column, the year down the left, each box to scale beside its caption, and between two
      // boxes the line goes on to what happened in the world then
      let y = noteTop + noteH + 26;
      h += `<div class="tlnote" style="left:${(W - noteW) / 2}px;top:${noteTop}px;width:${noteW}px;font-size:${noteFs}px">${note(portrait)}</div>`;
      const sc = Math.min(.24, (W - 190) / 575);
      MACHINES.forEach((m, i) => {
        const [mw, mh] = A.BOXMM[m[0]], bw = mw * sc, bh = mh * sc, rowH = Math.max(64, bh + 16);
        h += `<div class="tlyear" style="top:${y + rowH / 2 - 12}px">${m[2].match(/\d{4}/)[0]}</div><div class="tlline" style="top:${y}px;height:${rowH}px"></div>`;
        h += box(m, 76, y + rowH - 8 - bh, bw, bh) + cap(m, 88 + bw, y + rowH / 2 - 26, W - 96 - bw, false).replace('class="tlcap', 'class="tlcap left');
        y += rowH;
        if (i < MACHINES.length - 1) { h += `<div class="tlevp" style="top:${y}px;height:46px"><span>${GAPS[i]}</span></div>`; y += 46; }
      });
      el.style.setProperty('--tlh', y + 30 + 'px');
    }
    if (!portrait) {
      if (!low && noteW * nf >= 240 && noteTop + noteHeight(noteW * nf, noteFs * nf, portrait) + 4 <= under) { // room beside the title: pinned on the wall
        h += `<div class="tlnote" style="left:28px;top:${noteTop}px;width:${noteW * nf}px;font-size:${noteFs * nf}px">${note(portrait)}</div>`;
      } else { // no room: behind a ? button
        const pw = Math.min(340, W - 28);
        h += `<button class="tlq" aria-label="How it works" aria-expanded="false">?</button><div class="tlnote pop" hidden style="left:14px;top:52px;width:${pw}px;font-size:${low ? 12 : 13}px">${note(portrait)}</div>`;
      }
    }
    el.innerHTML = `<div class="tlin">${h}</div>`;
    el.classList.toggle('portrait', portrait);
    for (const b of el.querySelectorAll('.tlbox')) b.onclick = () => unbox(b);
    const q = el.querySelector('.tlq'), pop = el.querySelector('.tlnote.pop');
    if (q) q.onclick = pop.onclick = e => { pop.hidden = e.currentTarget === pop || !pop.hidden; q.setAttribute('aria-expanded', String(!pop.hidden)); };
  }

  // ---- unboxing: the box comes off the shelf to the middle and tips back as if laid on a table; its lid swings open on a
  // white polystyrene tray holding the computer as a real body (its own size, thickness and sloping top, the picture of the
  // desk on its top). The body lifts out, turns in the air over its shadow, travels to its place and lands, its top turning
  // flat to you; then it is the desk's own picture. The Microdrive machine: the Interface 1 (a long low slab) and the
  // Microdrive (a tall block) come out; the 48K lifts, the Interface 1 slides in under it, the 48K comes down on it, the
  // Microdrive lands a hand away on its ribbon and slides in to plug into the computer's left side. A click or a key skips. ----
  const WALL = { zx80: '#dfe4ea', zx81: '#17181c', spec48: '#151515', md: '#141414', plus: '#121212', 128: '#c91b18', plus2: '#101010', plus3: '#101010' };
  const machineEl = m => m === 'ql' ? null : m === 'zx81' ? document.querySelector('#desk81 .zx81') : m === 'zx80' ? document.querySelector('#desk81 .zx80m')
    : document.getElementById(m === 'plus' || m === '128' ? 'spectrumPlus' : m === 'plus2' || m === 'plus3' ? 'spectrumPlus2' : 'spectrum48');
  // real sizes in mm. A shape is a list of parts: x0..x1 across and y0..y1 from back to front (fractions of the picture), `base`
  // the height of its underside, `prof` the height of its top at points [y, height] along its depth. The footprint's depth comes
  // from the picture's own shape. The +2, +3, ZX80 and ZX81 heights are estimates (the ZX80 and ZX81 from photos).
  const wedge = (hb, hf) => [{ x0: 0, x1: 1, y0: 0, y1: 1, base: 0, prof: [[0, hb], [1, hf]] }];
  const BODY = {
    // a thin plate (the keyboard) with the case raised on its back half, not so wide as the plate
    // a thin plate (the keyboard's), the case raised on it (its front a slope, the white rim of the plate round it), and the small vented
    // block at the back standing up from the case; the parts are placed on the picture's own white block, logo and vents
    zx80: [218, [{ x0: 0, x1: 1, y0: 0, y1: 1, base: 0, prof: [[0, 8], [1, 8]] },
      { x0: .06, x1: .94, y0: .03, y1: .65, base: 8, prof: [[.03, 28], [.575, 28], [.65, 9]] },
      { x0: .27, x1: .72, y0: .03, y1: .34, base: 28, prof: [[.03, 41], [.265, 41], [.34, 28]] }], 8],
    // flat and high at the back (the sockets), sloping down to the keyboard
    zx81: [167, [{ x0: 0, x1: 1, y0: 0, y1: 1, base: 0, prof: [[0, 27], [.22, 27], [.66, 13], [1, 11]] }], 13],
    // the rear block (the heatsink, flat on top) stands up from the keyboard, which slopes down to a rounded lip (from two photos)
    48: [233, [{ x0: 0, x1: 1, y0: 0, y1: .27, base: 0, prof: [[0, 30], [.27, 30]] }, { x0: 0, x1: 1, y0: .27, y1: 1, base: 0, prof: [[.27, 19], [1, 13]] }], 22], plus: [319, wedge(38, 20), 29], 128: [344, wedge(41, 22), 31], plus2: [439, wedge(70, 40), 55], plus3: [440, wedge(50, 28), 39],
  };
  const IF1_MM = 26, MD_BACK = 48, MD_FRONT = 36;   // the Interface 1's height, the Microdrive's heights (mm)
  const SIDES = { zx80: ['#eef0f2', '#d2d5da', '#c3c7cd'], plus2: ['#4a4b4f', '#2c2d30', '#38393c'] }, DARK = ['#2a2a2d', '#0c0c0d', '#232326'];
  const reset = () => document.getElementById('btnReset');
  // a copy of a thing on the desk, at its size there, in a wrapper carrying the sizes its CSS needs (ids stay: pictures refer to them)
  function copyOf(target) {
    const wrap = document.createElement('div'), from = target.parentElement, cs = getComputedStyle(from);
    wrap.className = target.closest('#desk81') ? 'umach z81' : 'umach ' + from.className;
    for (const v of ['--p', '--q', '--P', '--W', '--cq']) { const x = cs.getPropertyValue(v); if (x) wrap.style.setProperty(v, x); }
    const c = target.cloneNode(true);
    c.removeAttribute('id'); c.hidden = false;
    Object.assign(c.style, { position: 'static', left: '', top: '', margin: 0, width: target.offsetWidth + 'px', height: target.offsetHeight + 'px', visibility: 'visible' });
    Object.assign(wrap.style, { width: target.offsetWidth + 'px', height: target.offsetHeight + 'px', position: 'absolute', left: 0, top: 0, transform: 'none' });
    wrap.appendChild(c);
    return wrap;
  }
  // a body of footprint w x d px (centred on its own origin), made of the parts of `parts` (heights in mm, k px per mm); tex() gives a
  // new node w x d showing the picture of the thing seen from above (a part's own `node()` can give another); rb: the reset button on
  // its left side [x, y, w, h]; zref: the height (mm) whose level is the desk's picture plane when it has landed
  function makeBody({ w, d, k, parts, tex, shade, rb, zref }) {
    const el = document.createElement('div');
    el.className = 'ubody';
    el.style.cssText = `position:absolute;left:${-w / 2}px;top:${-d / 2}px;width:${w}px;height:${d}px;transform-style:preserve-3d`;
    const add = (css, child) => { const e = document.createElement('div'); e.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;' + css; if (child) e.appendChild(child); el.appendChild(e); return e; };
    add(`width:${w}px;height:${d}px;background:#0b0b0c`);
    for (const p of parts) {
      const X0 = p.x0 * w, X1 = p.x1 * w, W = X1 - X0, Y0 = p.y0 * d, Y1 = p.y1 * d, base = p.base * k, prof = p.prof.map(([y, h]) => [y * d, h * k]);
      const hmax = Math.max(...prof.map(q => q[1])), wall = `linear-gradient(${shade[2]},${shade[1]})`;
      for (let i = 1; i < prof.length; i++) {   // the top, a sloping face for each stretch of the profile
        const [ya, ha] = prof[i - 1], [yb, hb] = prof[i], dy = yb - ya, dh = hb - ha, L = Math.hypot(dy, dh);
        const f = add(`width:${W}px;height:${L}px;overflow:hidden;transform:matrix3d(1,0,0,0, 0,${dy / L},${dh / L},0, 0,${-dh / L},${dy / L},0, ${X0},${ya},${ha},1)`);
        const node = p.node ? p.node(W, L) : null;
        if (node) { f.style.background = 'linear-gradient(#2c2c30,#18181b)'; f.appendChild(node); }
        else {
          const inner = document.createElement('div');
          inner.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${d}px;transform-origin:0 0;transform:scale(1,${L / dy}) translate(${-X0}px,${-ya}px)`;
          inner.appendChild(tex()); f.appendChild(inner);
        }
      }
      const poly = prof.map(q => `${q[0] - Y0}px ${hmax - q[1]}px`).concat([`${Y1 - Y0}px ${hmax - base}px`, `0 ${hmax - base}px`]).join(',');
      for (const x of [X0, X1]) add(`width:${Y1 - Y0}px;height:${hmax - base}px;transform:matrix3d(0,1,0,0, 0,0,-1,0, -1,0,0,0, ${x},${Y0},${hmax},1);clip-path:polygon(${poly});background:${wall}`);
      const h0 = prof[0][1] - base, h1 = prof[prof.length - 1][1] - base;
      if (h0 > .5) add(`left:${X0}px;top:${Y0}px;width:${W}px;height:${h0}px;transform-origin:50% 0;transform:translateZ(${base}px) rotateX(90deg);background:${shade[1]}`);
      if (h1 > .5) add(`left:${X0}px;top:${Y1}px;width:${W}px;height:${h1}px;transform-origin:50% 0;transform:translateZ(${prof[prof.length - 1][1]}px) rotateX(-90deg);background:linear-gradient(${shade[0]},${shade[1]});border-top:1px solid rgba(255,255,255,.25)`);
    }
    if (rb) add(`left:${rb[0]}px;top:${rb[1]}px;width:${rb[2]}px;height:${rb[3]}px;border-radius:2px;background:linear-gradient(90deg,#4a4a4f,#202023);box-shadow:0 0 2px rgba(0,0,0,.6);transform:translateZ(${Math.min(...parts[0].prof.map(q => q[1])) * k * .5}px)`);
    const sh = document.createElement('div');
    sh.className = 'ushade';
    sh.style.cssText = `position:absolute;left:${-w / 2}px;top:${-d / 2}px;width:${w}px;height:${d}px;border-radius:50%;background:radial-gradient(rgba(0,0,0,.55),rgba(0,0,0,0) 70%)`;
    const zr = zref * k;
    let ground = -zr;
    return { el, sh, w, d, k, zr, parts,
      setGround(g) { ground = g; },
      // where it stands with its top (seen from above) as the desk's own picture, at the desk's place (cx, cy)
      rest(cx, cy) { return { x: cx, y: cy, z: -zr, rx: 0, rz: 0, s: 1 }; },
      pose({ x, y, z, rx, rz, s }) {
        el.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${s})`;
        const h = Math.max(0, z - ground + zr);
        sh.style.transform = `translate3d(${x + h * .25 + 10 * s}px,${y + h * .35 + 8 * s}px,${ground}px) rotateZ(${rz}deg) scale(${s * (1.02 + h / 900)})`;
        sh.style.opacity = Math.max(.25, .9 / (1 + h / 600)); sh.style.filter = `blur(${6 + h / 12}px)`;
      } };
  }
  const ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
  function track(keys, u) {   // keys [[t, pose], ...] with t rising to 1: smooth from one to the next
    if (u <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (u <= keys[i][0]) {
      const [t0, a] = keys[i - 1], [t1, b] = keys[i], f = ease((u - t0) / (t1 - t0)), o = {};
      for (const k in a) o[k] = lerp(a[k], b[k], f);
      return o;
    }
    return keys[keys.length - 1][1];
  }
  // the picture of a thing on the desk as the top of a body (the case starts `iy` below the picture's top, `ix` from its left)
  const picture = (target, w, d, ix, iy) => () => {
    const holder = document.createElement('div'), c = copyOf(target);
    holder.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${d}px;overflow:hidden`;
    Object.assign(c.style, { left: -ix + 'px', top: -iy + 'px' });
    holder.appendChild(c);
    return holder;
  };
  // the body of one computer from its place on the desk (the real thing there, measured); band: the top part of the picture that
  // is not the case (the Interface 1's band behind the 48K)
  function bodyOf(m, target, band = 0) {
    const [mm, parts, zref] = BODY[m], r = target.getBoundingClientRect(), z = target.closest('#desk81');
    const ins = z ? .025 : 0, ix = r.width * ins, iy = r.height * ins + band, w = r.width - 2 * ix, d = r.height - iy - r.height * ins, k = w / mm;
    const rs = reset(), rr = rs && rs.getBoundingClientRect();
    const rb = !z && rr && rr.width ? [rr.left - r.left - ix, rr.top - r.top - iy, rr.width, rr.height] : null;
    const B = makeBody({ w, d, k, parts, tex: picture(target, w, d, ix, iy), shade: SIDES[m] || DARK, rb, zref });
    B.cx = r.left + r.width / 2; B.cy = r.top + iy + d / 2;
    return B;
  }
  // a copy of a box picture with its own ids (clip paths, gradients): the shelf's copy is hidden while the box is out, and a picture
  // that points at ids inside a hidden copy loses what they draw (the Interface 1 and Microdrive boxes came out plain brown)
  const ownIds = (svg, tag) => svg.replace(/\bid="([^"]+)"/g, (m, id) => `id="${id}-${tag}"`).replace(/url\(#([^)]+)\)/g, (m, id) => `url(#${id}-${tag})`).replace(/href="#([^"]+)"/g, (m, id) => `href="#${id}-${tag}"`);
  let skip = null;
  function unbox(b) {
    const m = b.dataset.model;
    if (!m) { status(LATER[b.dataset.box]); return; }
    if (el.classList.contains('opening')) return;
    setSeen();
    if (m !== model) setModel(m); else showMachine(); // the desk is ready behind the timeline
    const target = machineEl(m);
    if (reduceMotion.matches || !target || !target.offsetWidth) { el.hidden = true; return; }
    el.classList.add('opening');
    const isIF = m === 'if1', md = isIF ? document.getElementById('microdrive') : null, cab = isIF ? document.querySelector('.mdcable') : null, rs = reset();
    const hideDesk = on => { for (const e of [target, md, cab, rs]) if (e) e.style.visibility = on ? 'hidden' : ''; };
    const r = b.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    // the boxes: one, or for the Microdrive machine the Interface 1's and the Microdrive's, which stood stacked on the shelf
    // (the stack's drawing: the Microdrive's box on top, 175 x 140 mm, the Interface 1's under it, 275 x 176 mm)
    const defs = [];
    if (!isIF) {
      const bw = Math.min(W * .5, H * .62 * r.width / r.height, 560), bh = bw * r.height / r.width;
      defs.push({ art: b.dataset.box, wall: WALL[b.dataset.box] || '#151515', bw, bh, x: (W - bw) / 2, y: (H - bh) / 2, from: r });
    } else {
      const port = W < H, sc = port ? Math.min(W * .86 / 275, H * .78 / 352, 1.9) : Math.min(W * .86 / 490, H * .55 / 176, 2.0), g = 36 * sc;
      const ifw = 275 * sc, ifh = 176 * sc, mw = 175 * sc, mh = 140 * sc;
      const ifx = port ? (W - ifw) / 2 : (W - ifw - mw - g) / 2, mx = port ? (W - mw) / 2 : ifx + ifw + g;
      const top = port ? (H - ifh - mh - g) / 2 : 0, ify = port ? top + mh + g : (H - ifh) / 2, my = port ? top : (H - mh) / 2;
      const sub = (fl, ft, fw, fh) => ({ left: r.left + r.width * fl, top: r.top + r.height * ft, width: r.width * fw, height: r.height * fh });
      defs.push({ art: 'if1', wall: '#141414', bw: ifw, bh: ifh, x: ifx, y: ify, from: sub(0, 140 / 332, 1, 192 / 332) },
        { art: 'mdrive', wall: '#141414', bw: mw, bh: mh, x: mx, y: my, from: sub(62 / 300, 0, 175 / 300, 140 / 332) });
    }
    for (const q of defs) q.depth = Math.min(q.bw, q.bh) * .22;
    const st = document.createElement('div');
    st.className = 'unbox';
    st.innerHTML = defs.map((q, i) => `<div class="ubox" style="width:${q.bw}px;height:${q.bh}px;left:${q.x}px;top:${q.y}px;--d:${q.depth}px;--wall:${q.wall}">
      <div class="ubase"><div class="utray"></div></div>
      <div class="uwall n"></div><div class="uwall s"></div><div class="uwall w"></div><div class="uwall e"></div>
      <div class="ulid"><div class="ufront">${ownIds(A.BOX[q.art]().replace('<svg', '<svg preserveAspectRatio="none"'), 'u' + i)}</div><div class="uinside"></div></div></div>`).join('')
      + '<div class="ushadow"></div><div class="uhint">click to skip</div>';
    document.body.appendChild(st);
    b.style.visibility = 'hidden';
    st.querySelectorAll('.ubox').forEach((e, i) => Object.assign(defs[i], { box: e, lid: e.querySelector('.ulid'), tray: e.querySelector('.utray') }));
    const depth = defs[0].depth;
    // the bodies: the one computer, or the Microdrive machine's Interface 1, 48K and Microdrive
    const stage = document.createElement('div');
    stage.className = 'unbox ustage';
    let bodies = [], B = null, SP = null, IF = null, MD = null, rib = null;
    if (!isIF) { B = bodyOf(m, target); B.setGround(-B.zr); bodies = [B]; }
    else {
      const sp = target.getBoundingClientRect(), mr = md.getBoundingClientRect(), band = (target.querySelector('.if1band') || { offsetHeight: 27 }).offsetHeight;
      SP = bodyOf('48', target, band);                       // the 48K without the Interface 1's band: the case starts below it
      const kk = SP.k, ifd = sp.height * .86, ifw = sp.width, ifm = IF1_MM, ifh = ifm * kk;
      // the Interface 1: a long low slab, the band of its back showing as on the desk, the wedge with its name raised at the back
      const slab = (Wd, L) => { const h = document.createElement('div'); h.style.cssText = `position:absolute;left:0;top:0;width:${Wd}px;height:${L}px;overflow:hidden`; h.appendChild(picture(target, ifw, band, 0, 0)()); h.firstChild.style.height = band + 'px'; return h; };
      // the lettering is the desk's own (css/retro.css .if1wedge): Arial, 0.18 units high on a tag 3.98 units wide, 0.2 from the left and
      // 0.16 from the bottom, so it keeps the same size relative to the tag when the desk takes over. Drawn as SVG text with a fixed
      // length (textLength): whatever font the phone has, it is never wider than that (it was cut to 'nterface 1' with a serif font)
      const tag = (W, L) => {
        const t = document.createElement('div'); t.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%';
        const u = W / 3.98;
        t.innerHTML = `<svg width="${W}" height="${L}" viewBox="0 0 ${W} ${L}" style="position:absolute;left:0;top:0"><text x="${u * .2}" y="${L - u * .16 - u * .03}" font-size="${u * .18}" font-family="Arial,Helvetica,sans-serif" fill="#f2f2f2" textLength="${u * 1.34}" lengthAdjust="spacingAndGlyphs">ZX Interface 1</text></svg>`;
        return t;
      };
      const parts = [{ x0: 0, x1: 1, y0: 0, y1: 1, base: 0, prof: [[0, ifm], [1, ifm]], node: slab },
        { x0: .51, x1: .865, y0: -14 / ifd, y1: 26 / ifd, base: ifm, prof: [[-14 / ifd, ifm + 12], [26 / ifd, ifm + 5]], node: tag }];
      IF = makeBody({ w: ifw, d: ifd, k: kk, parts, tex: () => document.createElement('div'), shade: ['#2b2b2f', '#0d0d0e', '#26262a'], zref: 22 });
      const mf = picture(md, mr.width, mr.height, 0, 0);
      MD = makeBody({ w: mr.width, d: mr.height, k: kk, parts: wedge(MD_BACK, MD_FRONT), tex: mf, shade: DARK, zref: 40 });
      MD.cx = mr.left + mr.width / 2; MD.cy = mr.top + mr.height / 2;
      IF.cx = sp.left + sp.width / 2; IF.cy = sp.top + ifd / 2;
      // the 48K stands on the Interface 1; the desk is the Interface 1's height lower
      const G = -SP.zr - ifh;
      for (const q of [IF, SP, MD]) q.setGround(G);
      SP.ifh = ifh; SP.G = G; SP.sp = sp;
      bodies = [IF, SP, MD];
      rib = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      rib.setAttribute('width', W); rib.setAttribute('height', H); rib.style.cssText = 'position:absolute;left:0;top:0;overflow:visible';
      rib.innerHTML = '<defs><pattern id="ribpl" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#1c1c1f"/><rect width="1.5" height="5" fill="#34343a"/></pattern></defs><path fill="url(#ribpl)" stroke="#0a0a0a" stroke-width="1.2"/>';
    }
    // the bodies in their trays, scaled to fit, lying flat; out of sight until the lid is open (they stand higher than the closed lid)
    const trayItems = [];
    for (const [i, q] of (isIF ? [IF, MD] : [B]).entries()) {
      const d0 = defs[i], f = Math.min(d0.bw * .7 / q.w, d0.bh * .64 / q.d);   // never the whole box: foam is left all round
      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:absolute;left:50%;top:50%;transform-style:preserve-3d';
      // the protective foam: a block round the machine, a pocket in its shape; it stands up round the back and the sides, lower in front
      // (so the machine can be seen from the front)
      const foam = document.createElement('div'), gap = 4, FOAM = '#f1efe8', SIDE = ['#dedbd1', '#cfccc1'];
      foam.style.cssText = 'position:absolute;left:50%;top:50%;width:0;height:0;transform-style:preserve-3d';
      const hm = Math.max(...q.parts.map(p => Math.max(...p.prof.map(r => r[1])))) * q.k * f, tw = d0.bw * .86, th = d0.bh * .86, mx = q.w * f / 2 + gap, my = q.d * f / 2 + gap;
      const face = (css, bg) => { const e = document.createElement('div'); e.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;background:' + bg + ';' + css; foam.appendChild(e); };
      const slab = (l, t, w, h, H, front, left, right) => {   // a block of foam: its top, and the faces that look towards you and the machine
        face(`left:${l}px;top:${t}px;width:${w}px;height:${h}px;transform:translateZ(${H}px);border-radius:3px`, `radial-gradient(rgba(0,0,0,.05) 1px,transparent 1.3px) 0 0/5px 5px,${FOAM}`);
        if (front) face(`left:${l}px;top:${t + h}px;width:${w}px;height:${H}px;transform-origin:50% 0;transform:translateZ(${H}px) rotateX(-90deg)`, `linear-gradient(${SIDE[0]},${SIDE[1]})`);
        if (left) face(`width:${h}px;height:${H}px;transform:matrix3d(0,1,0,0, 0,0,-1,0, -1,0,0,0, ${l},${t},${H},1)`, SIDE[1]);
        if (right) face(`width:${h}px;height:${H}px;transform:matrix3d(0,1,0,0, 0,0,-1,0, -1,0,0,0, ${l + w},${t},${H},1)`, SIDE[1]);
      };
      slab(-tw / 2, -th / 2, tw / 2 - mx, th, hm * 1.08, true, false, true);               // left of the machine
      slab(mx, -th / 2, tw / 2 - mx, th, hm * 1.08, true, true, false);                    // right of it
      slab(-mx, -th / 2, 2 * mx, th / 2 - my, hm * 1.08, true, false, false);              // behind it
      slab(-mx, my, 2 * mx, th / 2 - my, hm * 1.08, true, false, false);                    // in front of it, as tall
      // a round finger notch cut into the foam at each side of the machine, to take hold of it
      const nr = Math.min(q.d * f * .17, 28), hole = (x, side) => face(`left:${x - nr}px;top:${-nr}px;width:${2 * nr}px;height:${2 * nr}px;border-radius:50%;clip-path:inset(0 ${side < 0 ? 50 : 0}% 0 ${side < 0 ? 0 : 50}%);transform:translateZ(${hm * 1.08 + .6}px);box-shadow:inset 0 4px 9px rgba(0,0,0,.55)`, 'radial-gradient(circle at 50% 35%,#b9b6ab,#8d8a7f)');
      hole(-mx, -1); hole(mx, 1);   // half circles, cut into the foam only (the centre is on the machine's edge)
      // the pocket follows the machine: beside each part narrower than the whole, a ledge of foam up to part of its height
      for (const p of q.parts) {
        const ph = Math.max(...p.prof.map(r => r[1])) * q.k * f * .85, y0 = (p.y0 * q.d - q.d / 2) * f - gap, y1 = (p.y1 * q.d - q.d / 2) * f + gap;
        const xl = (p.x0 * q.w - q.w / 2) * f - gap, xr = (p.x1 * q.w - q.w / 2) * f + gap;
        if (xl + mx > 3) slab(-mx, y0, xl + mx, y1 - y0, ph, false, false, true);
        if (mx - xr > 3) slab(xr, y0, mx - xr, y1 - y0, ph, false, true, false);
      }
      d0.tray.appendChild(foam);
      wrap.style.transform = 'translateZ(1px)';
      q.el.style.transform = `scale(${f})`; wrap.appendChild(q.el); d0.tray.appendChild(wrap); trayItems.push({ B: q, f, wrap, d: d0 });
    }
    // the box is as deep as its computer is high (and a little more), so the closed lid covers it and the open lid shows it
    for (const t of trayItems) {
      const hmax = Math.max(...t.B.parts.map(p => Math.max(...p.prof.map(q => q[1])))) * t.B.k * t.f;
      t.d.depth = Math.max(t.d.depth, hmax * 1.3 + 6); t.d.box.style.setProperty('--d', t.d.depth + 'px');
    }
    for (const q of defs) q.fromShelf = `translate(${q.from.left + q.from.width / 2 - q.x - q.bw / 2}px, ${q.from.top + q.from.height / 2 - q.y - q.bh / 2}px) scale(${q.from.width / q.bw})`;
    const steps = []; let raf = 0;
    const run = (node, frames, opts) => { const a = node.animate(frames, Object.assign({ fill: 'forwards', easing: 'cubic-bezier(.45,0,.25,1)' }, opts)); steps.push(a); return a.finished; };
    const tween = (ms, fn) => new Promise(res => { const t0 = performance.now(); const step = n => { if (!st.isConnected) return res(); const u = Math.min(1, (n - t0) / ms); fn(u); if (u < 1) raf = requestAnimationFrame(step); else res(); }; raf = requestAnimationFrame(step); });
    const finish = () => {
      if (!st.isConnected) return;
      steps.forEach(a => { try { a.cancel(); } catch (e) { /* done */ } });
      cancelAnimationFrame(raf);
      st.remove(); stage.remove();
      hideDesk(false); b.style.visibility = '';
      el.hidden = true; el.classList.remove('fade', 'opening', 'dim');
      removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true);
    };
    skip = e => { e.preventDefault(); e.stopPropagation(); finish(); };
    setTimeout(() => { addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true); }, 50);
    hideDesk(true);
    el.classList.add('dim');
    // how big a body may be in the air (turned by rz) and still be wholly in the window; and keeping its centre where it fits
    const fitS = (Q, rz = 30) => { const a = rz * Math.PI / 180, sw = Q.w * Math.cos(a) + Q.d * Math.sin(a), sh = Q.w * Math.sin(a) + Q.d * Math.cos(a); return Math.min(1.7, .86 * W / sw, .74 * H / sh); };
    const inView = (Q, s, x, y, rz = 30) => { const a = rz * Math.PI / 180, hw = s * (Q.w * Math.cos(a) + Q.d * Math.sin(a)) / 2 + 8, hh = s * (Q.w * Math.sin(a) + Q.d * Math.cos(a)) / 2 + 8; return [Math.min(Math.max(x, hw), W - hw), Math.min(Math.max(y, hh), H - hh)]; };
    (async () => {
      // 1. off the shelf, to the middle, tipping back onto the table
      await Promise.all(defs.map(q => run(q.box, [{ transform: q.fromShelf + ' rotateX(0deg)' }, { offset: .55, transform: 'translate(0,-4%) scale(1.04) rotateX(8deg)' }, { transform: 'translate(0,4%) scale(1) rotateX(45deg)' }], { duration: 1100 })));
      // 2. the lids swing open on their back edges, right back (180 degrees; the Interface 1's first); what is in a tray shows as its lid comes clear
      await Promise.all(defs.map((q, i) => run(q.lid, [{ transform: 'translateZ(calc(var(--d) + 3px)) rotateX(0deg)' }, { transform: 'translateZ(calc(var(--d) + 3px)) rotateX(110deg)' }], { duration: 2000, delay: 300 * i, easing: 'cubic-bezier(.45,.05,.35,1)' })));
      // 3. the bodies lift out of the tray
      await Promise.all(trayItems.map(t => run(t.B.el, [{ transform: `translateZ(0) scale(${t.f})` }, { transform: `translateZ(${t.d.depth * 2.2}px) scale(${t.f * 1.05})` }], { duration: 600 })));
      if (!st.isConnected) return;
      // 4. they come out into the room: the timeline and the box fade, the desk shows behind, the bodies fly to their places
      const starts = trayItems.map(t => { const q = t.B.el.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, s: t.f * 1.05 }; });
      stage.append(...bodies.flatMap(q => [q.sh, q.el]));
      if (rib) stage.appendChild(rib);
      document.body.appendChild(stage);
      trayItems.forEach(t => { t.B.el.getAnimations().forEach(a => a.cancel()); });
      el.classList.add('fade');
      run(st, [{ opacity: 1 }, { opacity: 0 }], { duration: 450 });
      const tilt = 52;
      if (!isIF) {
        const a = starts[0], fin = B.rest(B.cx, B.cy), fit = fitS(B), z0 = -B.zr;
        const [hx, hy] = inView(B, fit, W * .5, H * .42), [mx, my] = inView(B, Math.max(.9, fit * .6), lerp(W * .5, B.cx, .6), lerp(H * .45, B.cy, .6), 2);
        const keys = [[0, { x: a.x, y: a.y, z: 40, rx: tilt, rz: 0, s: a.s }], [.22, { x: hx, y: hy, z: 100, rx: 60, rz: -30, s: fit }], [.45, { x: hx, y: hy, z: 120, rx: 50, rz: -10, s: fit * .95 }],
          [.7, { x: mx, y: my, z: z0 + 70, rx: 30, rz: -2, s: Math.max(.9, fit * .6) }], [.88, { x: B.cx, y: B.cy - 6, z: z0 + 22, rx: 10, rz: 0, s: 1.02 }], [1, fin]];
        await tween(3200, u => B.pose(track(keys, u)));
      } else {
        const spr = SP.rest(SP.cx, SP.cy), G = SP.G, ifh = SP.ifh, lift = ifh * 1.8, sp = SP.sp, fit = fitS(IF);
        const [ix, iy] = inView(IF, fit * .75, W * .5, H * .5), [mx, my] = inView(MD, fit * .9, W * .3, H * .66);
        const ifFin = { x: IF.cx, y: IF.cy, z: G, rx: 0, rz: 0, s: 1 };
        const mdFin = { x: MD.cx, y: MD.cy, z: G, rx: 0, rz: 0, s: 1 };
        const ifk = [[0, { x: starts[0].x, y: starts[0].y, z: 40, rx: tilt, rz: 0, s: starts[0].s }], [.16, { x: ix, y: iy, z: 100, rx: 56, rz: 6, s: fit * .75 }], [.38, { x: ix, y: iy, z: 90, rx: 50, rz: 2, s: fit * .7 }],
          [.5, { ...ifFin, x: IF.cx - Math.min(260, IF.cx * .5) }], [.64, ifFin]];
        const spk = [[0, { ...spr, z: spr.z - ifh }], [.4, { ...spr, z: spr.z - ifh }], [.5, { ...spr, y: spr.y - 10, z: spr.z + lift, rx: 7, s: 1.03 }], [.66, { ...spr, y: spr.y - 10, z: spr.z + lift, rx: 7, s: 1.03 }], [.8, spr]];
        const back = Math.max(0, Math.min(100, MD.cx - MD.w / 2 - 6));   // a hand away, as far as the window allows
        const mdk = [[0, { x: starts[1].x, y: starts[1].y, z: 40, rx: tilt, rz: 0, s: starts[1].s }], [.15, { x: mx, y: my, z: 110, rx: 56, rz: -16, s: fit * .9 }], [.4, { x: mx + 10, y: my + 4, z: 100, rx: 48, rz: -8, s: fit * .8 }],
          [.6, { ...mdFin, x: MD.cx - back, y: MD.cy + 40, z: G + 50, rx: 28, rz: -4, s: 1.2 }], [.76, { ...mdFin, x: MD.cx - back * .7 }], [.93, mdFin]];
        const mdTop = md.getBoundingClientRect().top, ribY = mdTop + 75, hh = 52;
        await tween(5400, u => {
          IF.pose(track(ifk, u)); SP.pose(track(spk, u)); MD.pose(track(mdk, u));
          // the ribbon from the Microdrive's plug to the computer's side, its slack shrinking as the Microdrive slides in
          const plugX = track(mdk, u).x + MD.w / 2 - 2, portX = sp.left + 2, gap = portX - plugX, sag = Math.min(30, gap * .43), mxx = (plugX + portX) / 2, tp = ribY - hh / 2, bt = ribY + hh / 2;
          rib.querySelector('path').setAttribute('d', u > .7 && gap > 40 ? `M${plugX} ${tp} C${mxx} ${tp + sag} ${mxx} ${tp + sag} ${portX} ${tp} L${portX} ${bt} C${mxx} ${bt + sag} ${mxx} ${bt + sag} ${plugX} ${bt} Z` : '');
        });
      }
      // the desk's own picture takes over: the real things show under the bodies, which melt away
      hideDesk(false);
      await run(stage, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
      finish();
    })().catch(finish);
  }
  // a highlighted computer: the arrow keys move it along the shelf (left, right; up and down to the other shelf, or along a phone's column),
  // Enter unboxes it; the mouse moves it too, so there is only ever one. It starts on the ZX Spectrum 48K.
  let sel = 2;
  function highlight(i, scroll) {
    sel = Math.max(0, Math.min(MACHINES.length - 1, i));
    const k = MACHINES[sel][0];
    el.querySelectorAll('.tlbox, .tlcap').forEach(n => n.classList.toggle('sel', n.dataset.box === k));
    const b = el.querySelector('.tlbox[data-box="' + k + '"]');
    if (scroll && b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function afterBuild() {
    el.querySelectorAll('.tlbox').forEach(b => { b.onmouseenter = () => { if (!el.classList.contains('opening')) highlight(MACHINES.findIndex(m => m[0] === b.dataset.box)); }; });
    highlight(sel);
  }
  function open() { build(); afterBuild(); el.hidden = false; el.scrollTop = 0; }
  function close() { setSeen(); el.hidden = true; }
  addEventListener('resize', () => { if (!el.hidden && !el.classList.contains('opening')) { build(); afterBuild(); } });
  addEventListener('keydown', e => {
    if (el.hidden) return;
    if (e.code === 'Escape' && seen()) { close(); return; }
    if (el.classList.contains('opening') || e.altKey || e.ctrlKey || e.metaKey) return;
    const portrait = el.classList.contains('portrait'), row1 = sel >= 5;
    let to = null;
    if (e.code === 'ArrowRight') to = sel + 1;
    else if (e.code === 'ArrowLeft') to = sel - 1;
    else if (e.code === 'ArrowDown') to = portrait ? sel + 1 : row1 ? sel : Math.min(sel + 5, MACHINES.length - 1);
    else if (e.code === 'ArrowUp') to = portrait ? sel - 1 : row1 ? Math.min(sel - 5, 4) : sel;
    else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      const b = el.querySelector('.tlbox[data-box="' + MACHINES[sel][0] + '"]');
      if (b) { e.preventDefault(); e.stopImmediatePropagation(); b.click(); }
      return;
    } else return;
    e.preventDefault(); e.stopImmediatePropagation();
    highlight(to, true);
  }, true);
  // the first visit (and ?timeline in the address) opens on the timeline
  const first = !seen() || new URLSearchParams(location.search).has('timeline');
  return { open, close, first, el };
})();
