// The ZX81's desk (and the ZX80's: the same desk without the RAM pack and printer, the ZX80 and its own manual): the shelf of boxed computers along the top, the black-and-white Monovision television, the ZX81 with
// its 16K RAM pack, the ZX Printer and the manual behind it, the tape rack and a plain cassette recorder (turned on its
// side) in a column at the left. Laid out for a PC, a phone held upright and a phone held sideways (the mock-ups the
// owner chose). The television's picture (#crt, with the on-screen menus) and the tape rack (#rack) are the Spectrum
// desk's own, moved here while the ZX81 is on the desk and put back after.
'use strict';

const Desk81 = (() => {
  const A = window.Art81;
  const el = document.createElement('div');
  el.id = 'desk81';
  el.hidden = true;
  document.body.insertBefore(el, document.body.firstChild);
  // the boxes on the shelf, in the order of the timeline, and the model each one brings to the desk
  const SHELF = [['zx80', 'zx80', 'Sinclair ZX80 (1980)'], ['zx81', 'zx81', 'Sinclair ZX81 (1981)'],
    ['spec48', '48', 'ZX Spectrum 48K (1982)'], ['md', 'if1', 'ZX Interface 1 and ZX Microdrive (1983)'],
    ['ql', 'ql', 'Sinclair QL (1984)'], ['plus', 'plus', 'ZX Spectrum+ (1984)'],
    ['128', '128', 'ZX Spectrum 128 (1986)'], ['plus2', 'plus2', 'ZX Spectrum +2 (1986)'], ['plus3', 'plus3', 'ZX Spectrum +3 (1987)']];

  el.innerHTML = `<div class="shelf81"><div class="boxes"></div><div class="plank"></div></div>
    <div class="tv81">${A.tvBW('')}<div class="slot81"></div></div>
    <div class="pack81" data-tip="16K RAM pack: click to take it out (1K)">${A.rampackTop().replace('<svg', '<svg preserveAspectRatio="none"')}</div>
    <div class="zx81 mach" data-tip="">${A.zx81svg()}</div>
    <div class="zx80m mach" data-tip="">${A.zx80svg()}</div>
    <div class="manual80" data-tip="ZX80 Operating Manual">${A.manual80(100).replace(/width="100"/, '')}</div>
    <div class="printer81" data-tip="ZX Printer">${A.printerSvg([])}</div>
    <div class="manual81" data-tip="ZX81 BASIC Programming (the manual)">${A.manual81(100).replace(/width="100"/, '')}</div>
    <div class="rackwrap81"></div>
    <div class="rec81"><div class="rot">${A.recorder()}</div></div>`;
  const q = s => el.querySelector(s);
  // the manual and the hover labels live in the room, which is hidden while the ZX81 is out: they move to the page itself
  document.body.append(document.getElementById('manual'), document.getElementById('dymo'));
  // a drawing used twice on the page (the two shelves) needs ids of its own in each copy, or its gradients go missing
  function uniqueIds(svg, tag) {
    const ids = [...svg.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
    for (const id of ids) svg = svg.split('id="' + id + '"').join('id="' + id + '-' + tag + '"').split('#' + id + ')').join('#' + id + '-' + tag + ')').split('"#' + id + '"').join('"#' + id + '-' + tag + '"');
    return svg;
  }
  // the shelf's boxes: a click brings that computer to the desk (a Spectrum's box: the Spectrum desk, on its channel)
  function fillShelf(boxes) {
    const sign = document.createElement('button'); // the sign at the shelf's end: back to the timeline
    sign.className = 'tlsign'; sign.textContent = 'TIMELINE'; sign.dataset.tip = 'The timeline of Sinclair\'s computers (F12)';
    sign.onclick = () => Timeline.open();
    boxes.parentNode.appendChild(sign);
    for (const [b, m, tip] of SHELF) {
      const d = document.createElement('button');
      d.className = 'box81' + (m ? '' : ' later');
      d.dataset.box = b; d.dataset.model = m || ''; d.dataset.tip = tip;
      d.innerHTML = uniqueIds(A.BOX[b]().replace('<svg', '<svg preserveAspectRatio="none"'), boxes.parentNode.id || 'd');
      d.onclick = () => { if (m === model) return; if (!m) { status(tip.split(': ')[1] || tip); return; } setModel(m); };
      boxes.appendChild(d);
    }
  }
  const boxes = q('.shelf81 .boxes');
  fillShelf(boxes);
  // the same shelf above the Spectrum desks (css/desk81.css keeps the room below it)
  const top = document.createElement('div');
  top.id = 'shelfTop';
  top.className = 'shelf81';
  top.innerHTML = '<div class="boxes"></div><div class="plank"></div>';
  document.body.insertBefore(top, document.body.firstChild);
  fillShelf(top.querySelector('.boxes'));
  // the box of the computer on the desk stands empty; the boxes sized from the shelf's height (real sizes, to scale)
  function sizeShelf(shelf, sh) {
    const k = (sh - 14) / 387;
    for (const d of shelf.querySelectorAll('.box81')) {
      const [mw, mh] = A.BOXMM[d.dataset.box];
      d.style.width = mw * k + 'px'; d.style.height = mh * k + 'px';
      d.classList.toggle('here', d.dataset.model === model);
    }
  }
  function topShelf() { sizeShelf(top, top.offsetHeight || 70); }
  addEventListener('resize', topShelf);

  // ---- the keyboard: a press on a key presses it on the ZX81 ----
  // SHIFT works two ways, as a finger does on a real keyboard: held (a finger stays on it while others press keys: it stays down
  // for every key until the finger lifts), or tapped on its own (a short touch with no key pressed meanwhile): it stays down for the next key
  let shiftLatched = false;
  const held = new Map(); // pointerId -> key name
  const shiftFingers = new Map(); // pointerId -> { t: when it went down, used: a key was pressed meanwhile }
  // the key shows dark while it is down; the frame loop (Desk81.sync) does that too, but it stops while the catalogue is on the screen
  const markKey = (name, on) => { for (const r of el.querySelectorAll('.k81[data-k="' + name + '"]')) r.classList.toggle('down', on); };
  const unlatch = () => { if (shiftLatched) { shiftLatched = false; virtualKey('CAPS', false); markKey('CAPS', false); } };
  // in a menu on the screen (the catalogue) SHIFT stays down while the list is moved through or deleted from (SHIFT + 5-8, 0)
  const navigating = name => typeof screenMenu !== 'undefined' && screenMenu && '56780'.includes(name) && name.length === 1;
  // a finger is much bigger than these keys on a phone (a few millimetres) and the gaps between keys do nothing: a touch that lands
  // in the keyboard but not on a key presses the nearest key, if one is close (within 0.6 of a key's size)
  const nearestKey = e => {
    if (e.pointerType !== 'touch') return null;
    const m = e.target.closest && e.target.closest('.zx81, .zx80m');
    if (!m) return null;
    let best = null, bd = Infinity;
    for (const r of m.querySelectorAll('.k81')) {
      const b = r.getBoundingClientRect();
      if (!b.width) continue;
      const d = Math.hypot(Math.max(b.left - e.clientX, 0, e.clientX - b.right), Math.max(b.top - e.clientY, 0, e.clientY - b.bottom));
      if (d < bd && d <= Math.max(5, Math.min(b.width, b.height) * .6)) { bd = d; best = r; }
    }
    return best;
  };
  el.addEventListener('pointerdown', e => {
    const k = e.target.closest('.k81') || nearestKey(e);
    if (!k) return;
    e.preventDefault();
    const name = k.dataset.k;
    if (name === 'CAPS') {
      if (shiftLatched) { unlatch(); return; } // a tap on a shift that is down lets it go
      shiftFingers.set(e.pointerId, { t: performance.now(), used: false });
      virtualKey('CAPS', true); markKey('CAPS', true);
      return;
    }
    for (const f of shiftFingers.values()) f.used = true;
    held.set(e.pointerId, name); markKey(name, true);
    if (name === 'ENTER') setTimeout(() => { enterCheck81 = zx81.frames + 20; }, 0);
    virtualKey(name, true);
  });
  const release = e => {
    const f = shiftFingers.get(e.pointerId);
    if (f) { // the finger on SHIFT lifts: a quick tap on its own keeps it down for the next key, otherwise it was held like a key
      shiftFingers.delete(e.pointerId);
      if (!f.used && performance.now() - f.t < 600 && e.type === 'pointerup') shiftLatched = true; else { virtualKey('CAPS', false); markKey('CAPS', false); }
      return;
    }
    const name = held.get(e.pointerId);
    if (!name) return;
    held.delete(e.pointerId);
    virtualKey(name, false); markKey(name, false);
    if (!(shiftLatched && navigating(name))) unlatch(); // the next key after a tapped SHIFT is done: it lets go (in the catalogue not while moving through the list)
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);

  // the RAM pack: out (1K) or in (16K); the computer starts again, as it would
  q('.pack81').onclick = () => {
    zx81.ramPack = !zx81.ramPack;
    zx81.reset();
    el.classList.toggle('nopack', !zx81.ramPack);
    q('.pack81').dataset.tip = zx81.ramPack ? '16K RAM pack: click to take it out (1K)' : 'No RAM pack (1K): click to plug it in';
    status(zx81.ramPack ? '16K RAM pack in' : 'RAM pack out: 1K');
  };
  q('.manual81').onclick = q('.manual80').onclick = () => document.getElementById('manualBook').click(); // the machine's booklet (F1)
  // ---- the ZX Printer's paper (js/printer.js) ----
  const printer = Printer.attach(q('.printer81'));
  const print = printer.print;
  // the recorder's keys
  q('.rec81').addEventListener('click', e => {
    const k = e.target.closest('.pk81');
    if (!k) return;
    const t = Z().tape;
    switch (k.dataset.act) {
      case 'stop': openFile(); break;
      case 'rew': if (t) { t.rewind(); status('Rewound'); } break;
      case 'ff': if (t && t.pos < t.progs.length) { t.pos++; status('Wound on'); } break;
      case 'play': status(t ? 'LOAD "" loads the tape (J, then SHIFT+P twice, NEWLINE)' : 'No tape: STOP/EJECT opens one'); break;
      case 'rec': status('SAVE "NAME" records onto the rack'); break;
      case 'pause': {   // holds the tape: a LOAD waits until PAUSE is pressed again
        if (!t) { status('No tape: STOP/EJECT opens one'); break; }
        const z = Z(); z.tapePaused = !z.tapePaused;
        status(z.tapePaused ? 'Tape paused: a LOAD waits. PAUSE again goes on' : 'Tape running');
        sync81Pause();
        break;
      }
      default: break;
    }
  });

  // ---- moving the television's picture and the rack here, and back ----
  const crt = document.getElementById('crt'), rack = document.getElementById('rack');
  const home = { crt: [crt.parentNode, crt.nextSibling], rack: [rack.parentNode, rack.nextSibling] };
  function show() {
    el.hidden = false;
    document.body.classList.add('m81');
    q('.slot81').appendChild(crt);
    q('.rackwrap81').appendChild(rack);
    layout();
    drag.update();
  }
  function hide() {
    el.hidden = true;
    drag.update();
    document.body.classList.remove('m81');
    home.crt[0].insertBefore(crt, home.crt[1]);
    home.rack[0].insertBefore(rack, home.rack[1]);
    rack.style.removeProperty('--P');
  }

  // ---- layout: positions in pixels from the window's size ----
  const put = (s, x, y, w, h) => { const e = q(s); e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.width = w + 'px'; if (h !== undefined) e.style.height = h + 'px'; else e.style.removeProperty('height'); };
  function layoutShelf(sh) {
    q('.shelf81').style.height = sh + 'px';
    sizeShelf(q('.shelf81'), sh);
  }
  // the ZX81 (square drawing) at x, y, w wide, with its RAM pack standing in the back
  const is80 = () => model === 'zx80', AR = () => (is80() ? 1700 / 1390 : 1); // the machine drawing's height / width
  // the 16K RAM pack: about 90 mm wide (from a photo of one in a ZX81: about half the ZX81's 167 mm), its right side
  // near the ZX81's right edge
  const PACK_W = .52, PACK_X = .44;
  function placeZX81(x, y, w) {
    put(is80() ? '.zx80m' : '.zx81', x, y, w, w * AR());
    put('.pack81', x + w * PACK_X, y - w * PACK_W * .42 + w * .006, w * PACK_W, w * PACK_W * .42);
  }
  // real sizes, for the PC desk: a 12-inch portable is about 320 mm wide (its 12-inch tube shows about 235 x 178 mm, the
  // opening in the drawing); the ZX81 is 167 mm wide, the ZX80 218 mm, and each fills about 95% of its drawing's width
  const TV_MM = 320, ZX81_DRAWN_MM = 167 / (1528 / 1600), ZX80_DRAWN_MM = 218 / (1320 / 1390);
  function placeTV(x, y, w) {
    put('.tv81', x, y, w, w * 410 / 500);
    const s = w / 500, slot = q('.slot81');
    Object.assign(slot.style, { left: 32 * s + 'px', top: 40 * s + 'px', width: 368 * s + 'px', height: 278 * s + 'px' });
    slot.style.setProperty('--cq', w * 1.4 / 100 + 'px');
  }
  function placeRack(x, y, w) {
    put('.rackwrap81', x, y, w);
    rack.style.setProperty('--P', w / 2.6 + 'px');
  }
  function placeFlat(s, x, y, w) { put(s, x, y, w); }
  // PC: everything to one scale, as in life, the biggest at which it all fits the window. The rack is a little wider
  // than a cassette; the recorder's cassette door (186 of its 340 units) is as wide as the rack
  const RACK_MM = 110, MAN_MM = { '.manual81': 150, '.manual80': 210 }, REC_AR = 509 / 330, REC_LEN = 185 / 110, REC_W = REC_LEN / REC_AR;
  // PC, the ZX80's desk: the column at the left holds the rack (top) and the manual (bottom, as on every desk); the
  // recorder lies flat under the television. To one scale, the rack, the recorder and the manual at 80%
  function pcDesk80(W, H, sh, ar) {
    placeRack(0, 0, 100); const rackR = q('.rackwrap81').offsetHeight / 100;
    placeFlat('.manual80', 0, 0, 100); const manR = q('.manual80').offsetHeight / 100;
    const C = .8, M = ZX80_DRAWN_MM, man = MAN_MM['.manual80'], recL = RACK_MM * REC_LEN, recH = recL * (1 / REC_AR), tvH = TV_MM * 410 / 500;
    const colMM = Math.max(man, RACK_MM) * C, colHMM = (RACK_MM * rackR + man * manR) * C;
    const s = Math.min((W - 100) / (colMM + Math.max(TV_MM, recL * C) + M), (H - sh - 40) / (tvH + recH * C), (H - sh - 16) / (M * ar), (H - sh - 40) / colHMM);
    const c = s * C, cw = colMM * s, mw = man * c, rw = RACK_MM * c;
    placeRack(14 + (cw - rw) / 2, sh + 16, rw);
    placeFlat('.manual80', 14 + (cw - mw) / 2, H - mw * manR - 14, mw);
    const zw = M * s, zx = W - zw - 24, zy = H - zw * ar - 8;
    placeZX81(zx, zy, zw);
    const tx = cw + 30, tw = TV_MM * s, th = tvH * s, lw = recL * c, lh = recH * c;
    const top = sh + Math.max(8, (H - sh - th - lh - 12) / 2), tvx = tx + (zx - tx - 20 - tw) / 2;
    placeTV(tvx, top, tw);
    flatRecorder(); put('.rec81', tvx + (tw - lw) / 2, top + th + 12, lw, lh);
    placeZoom(zx, zy, zw * ar);
  }
  // the ZX81's PC desk: the column holds the rack (top) and the manual (bottom); the ZX Printer, at its real size (about 160 mm wide, from a
  // photo of one beside a ZX81; the case is 400 of the drawing's 460 units), stands under the television; the recorder lies flat behind the
  // ZX81 and its RAM pack. To one scale, the rack, the recorder and the manual at 80%
  // the ZX81 drawn 10% bigger than life beside the television (the owner's choice: as if beside a 291 mm set, still a
  // 12-inch portable), so its keys are easier to use; the ZX80, a bigger machine, stays at its real size
  const ZX81_BOOST = 1.1;
  const PRINTER_DRAWN_MM = 160 * 460 / 400;
  function pcDesk81(W, H, sh) {
    placeRack(0, 0, 100); const rackR = q('.rackwrap81').offsetHeight / 100;
    placeFlat('.manual81', 0, 0, 100); const manR = q('.manual81').offsetHeight / 100;
    placeFlat('.printer81', 0, 0, 100); const prR = q('.printer81').offsetHeight / 100;
    const C = .8, M = ZX81_DRAWN_MM * ZX81_BOOST, P = PRINTER_DRAWN_MM, man = MAN_MM['.manual81'], recL = RACK_MM * REC_LEN, recH = recL * (1 / REC_AR);
    const packH = M * PACK_W * .42, paperRoom = P * .22;   // room above the printer for its paper
    const stackMM = M + packH + recH * C + 4, tvH = TV_MM * 410 / 500;
    // the column: the rack and the manual; the printer stands in front of the television, under it, its paper rising
    // over the television's lower front
    const colMM = Math.max(RACK_MM, man) * C, colHMM = (RACK_MM * rackR + man * manR) * C, midHMM = tvH + P * prR + paperRoom * .3;
    const s = Math.min((W - 88) / (colMM + TV_MM + M), (H - sh - 40) / colHMM, (H - sh - 24) / midHMM, (H - sh - 16) / stackMM);
    const c = s * C, cw = colMM * s, rw = RACK_MM * c, mw = man * c, manH = mw * manR;
    placeRack(14 + (cw - rw) / 2, sh + 16, rw);
    placeFlat('.manual81', 14 + (cw - mw) / 2, H - manH - 14, mw);
    const zw = M * s, zx = W - zw - 24, zy = H - zw - 8;
    placeZX81(zx, zy, zw);
    const lw = recL * c, lh = recH * c;
    flatRecorder(); put('.rec81', zx + (zw - lw) / 2, zy - packH * s - 4 - lh, lw, lh);
    const tx = cw + 30, tw = TV_MM * s, th = tvH * s, pw = P * s, ph = pw * prR;
    const midTop = sh + Math.max(8, (H - sh - (th + ph + paperRoom * .3 * s)) / 2), tvx = tx + (zx - tx - 20 - tw) / 2;
    placeTV(tvx, midTop, tw);
    placeFlat('.printer81', tvx + (tw - pw) / 2, midTop + th + paperRoom * .3 * s, pw);
    placeZoom(zx, zy, zw);
  }
  const flatRecorder = () => { q('.rec81 .rot').style.transform = ''; Object.assign(q('.rec81 .rot').style, { left: 0, top: 0, width: '100%' }); };
  // ---- the zoom: the machine brought up close, big enough to type on, beside the television; the rest put away ----
  let zoomed = false, animT = 0;
  const zoomBtn = document.createElement('button');
  zoomBtn.className = 'zoom81';
  el.appendChild(zoomBtn);
  // the rest of the desk slides out of the way, then the television and the computer come closer (and back the other way)
  zoomBtn.onclick = () => {
    zoomed = !zoomed;
    el.classList.add('anim'); clearTimeout(animT); animT = setTimeout(() => { animT = 0; el.classList.remove('anim'); }, 1300);
    layout();
    if (zoomed) fullHint();
  };
  // the first time up close, the hint appears on the television's picture in the computer's own letters, inverse
  // (white on black, like a Dymo strip): the characters are drawn from the ROM's character set (ZX81 at 1E00, ZX80 at 0E00)
  function fullHint() {
    try { if (localStorage.getItem('zxFullHint')) return; localStorage.setItem('zxFullHint', '1'); } catch (e) { return; }
    const text = 'DOUBLE CLICK FOR FULL SCREEN', m = Z(), base = is80() ? 0x0e00 : 0x1e00;
    const code = ch => ch === ' ' ? 0 : ch >= 'A' ? 0x26 + ch.charCodeAt(0) - 65 : 0x1c + ch.charCodeAt(0) - 48;
    const c = document.createElement('canvas');
    c.width = text.length * 8; c.height = 8; c.className = 'hint81';
    const x = c.getContext('2d'), img = x.createImageData(c.width, 8);
    [...text].forEach((ch, i) => { for (let r = 0; r < 8; r++) { const bits = m.read(base + code(ch) * 8 + r);
      for (let b = 0; b < 8; b++) { const o = (r * c.width + i * 8 + b) * 4, on = bits & (0x80 >> b), v = on ? 0 : 255; // inverse
        img.data[o] = img.data[o + 1] = img.data[o + 2] = 255 - v; img.data[o + 3] = 255; } } });
    x.putImageData(img, 0, 0);
    q('.slot81').appendChild(c);
    setTimeout(() => c.classList.add('on'), 1100);
    setTimeout(() => { c.classList.remove('on'); setTimeout(() => c.remove(), 600); }, 6500);
  }
  // the button is a magnifying glass lying on the desk, left of the computer's front; up close it lies in the corner
  zoomBtn.innerHTML = `<svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true"><defs><radialGradient id="mgl81" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#cfe3ef" stop-opacity=".35"/><stop offset="1" stop-color="#8fb0c4" stop-opacity=".45"/></radialGradient></defs>
    <g filter="drop-shadow(3px 6px 5px rgba(0,0,0,.6))"><rect x="70" y="66" width="16" height="52" rx="6" fill="#1b1b1d" transform="rotate(-45 78 92)"/><circle cx="48" cy="48" r="38" fill="url(#mgl81)" stroke="#2a2a2c" stroke-width="8"/><circle cx="48" cy="48" r="34" fill="none" stroke="#9a9a9f" stroke-width="1.5"/><path d="M28 34 Q36 22 50 20" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/></g></svg>`;
  const MAG = 145;
  function placeZoom(zx, zy, zh) {
    const W = innerWidth, H = innerHeight;
    Object.assign(zoomBtn.style, zoomed ? { left: '18px', top: H - MAG - 14 + 'px' } : { left: zx - MAG - 24 + 'px', top: zy + zh - MAG - 6 + 'px' });
    zoomBtn.dataset.tip = zoomed ? 'Back to the desk' : 'Look closer';
    zoomBtn.setAttribute('aria-label', zoomBtn.dataset.tip);
  }
  // up close: the television and the machine alone, still to the same scale as each other, as big as the window allows
  function pcZoom(W, H, sh) {
    const ar = AR(), M = is80() ? ZX80_DRAWN_MM : ZX81_DRAWN_MM * ZX81_BOOST, tall = is80() ? ar : ar + PACK_W * .42;
    const s = Math.min((W - 80) / (TV_MM + M), (H - 40) / (TV_MM * 410 / 500), (H - 30) / (M * tall));
    const zw = M * s, tw = TV_MM * s, x0 = (W - (tw + 40 + zw)) / 2, zx = x0 + tw + 40, zy = H - zw * ar - 12;
    placeZX81(zx, zy, zw);
    placeTV(x0, Math.max(14, zy + zw * ar - tw * 410 / 500), tw);   // standing on the same desk line as the computer
    placeZoom(zx, zy, zw * ar);
  }
  // on a phone, up close: the television and the computer fill the screen, one above the other (upright) or side by
  // side (sideways), at the phone desk's own sizes (the same width upright)
  function phoneZoom(W, H, portrait, sh) {
    const ar = AR(), tall = is80() ? ar : ar + PACK_W * .42, tvr = 410 / 500;
    if (portrait) {
      // only the television's screen in its frame, and only the computer's keyboard, each across the whole width,
      // spread over the screen with the magnifying glass between them (the rest of each is clipped away)
      const F = TVFRAME;
      const tw = (W - 8) / ((F[2] - F[0]) / 500), s = tw / 500, fh = (F[3] - F[1]) * s;
      const [k0, k1, kt, kb] = KEYS(), w = 1.12 * (W - 4) / (k1 - k0), mh = w * ar;   // 12% wider than the screen: the plate's edges run off, every key stays whole
      const kh = mh * (kb - kt), mag = Math.min(64, W * .16), g = Math.max(4, (H - fh - kh - mag) / 4);
      placeTV(4 - F[0] * s, g - F[1] * s, tw);
      placeZX81((W - w) / 2, H - g - mh * kb, w);
      zoomMag = { x: (W - mag) / 2, y: g + fh + g, size: mag };
      clipZoom([F[1] / 410, 1 - F[2] / 500, 1 - F[3] / 410, F[0] / 500], [kt, 1 - k1, 1 - kb, k0]);
    } else {
      // sideways: the screen in its frame at the left, the keyboard at the right
      const F = TVFRAME, [k0, k1, kt, kb] = KEYS(), fr = (F[2] - F[0]) / (F[3] - F[1]), kr = (k1 - k0) / ((kb - kt) * ar);
      // the magnifying glass above the keyboard, so the keyboard gets the width it would have taken
      const mag = Math.min(56, H * .16), room = W - 36, fw = Math.min((H - 16) * fr, room * .52), fh = fw / fr;
      const kw = Math.min(room - fw, (H - 24 - mag) * kr), kh = kw / kr, g = (W - fw - kw) / 3;
      const s = fw / (F[2] - F[0]), tw = 500 * s, w = kw / (k1 - k0), mh = w * ar, ky = (H - kh - mag - 8) / 2 + mag + 8;
      placeTV(g - F[0] * s, (H - fh) / 2 - F[1] * s, tw);
      placeZX81(W - g - kw - k0 * w, ky - kt * mh, w);
      zoomMag = { x: W - g - kw / 2 - mag / 2, y: ky - mag - 8, size: mag };
      clipZoom([F[1] / 410, 1 - F[2] / 500, 1 - F[3] / 410, F[0] / 500], [kt, 1 - k1, 1 - kb, k0]);
    }
  }
  // on a phone the magnifying glass lies under the television: in the strip (upright), below the set (sideways, when
  // there is room), else on its speaker grille
  let phoneMag = null, zoomMag = null;
  // the television's frame with a little of the cabinet round it, in its drawing's 500 x 410 units; the keyboard's
  // plate in the computer's drawing (left, right, top, bottom, as fractions)
  const TVFRAME = [16, 24, 416, 334], KEYS = () => is80() ? [.06, .94, .665, .985] : [.02, .98, .6, .99];
  // up close on a phone held upright: the television and the computer clipped to their screen and keyboard
  function clipZoom(tv, mc) {
    const ins = v => v ? 'inset(' + v.map(x => (x * 100).toFixed(2) + '%').join(' ') + ' round 2%)' : '';
    q('.tv81').style.clipPath = ins(tv);
    q(is80() ? '.zx80m' : '.zx81').style.clipPath = ins(mc);
  }
  function placePhoneMag(portrait) {
    const t = q('.tv81'), tw = parseFloat(t.style.width), tl = parseFloat(t.style.left), tt = parseFloat(t.style.top), th = tw * 410 / 500;
    let m = zoomed ? zoomMag : phoneMag;
    if (!m && !zoomed && !portrait && innerHeight - (tt + th) >= 44) { const size = Math.min(70, innerHeight - tt - th - 6); m = { x: tl + 8, y: tt + th + 3, size }; }
    if (!m) { const size = Math.max(40, tw * .13); m = { x: Math.max(6, tl + tw * .1), y: tt + th * .87 - size / 2, size }; }
    Object.assign(zoomBtn.style, { width: m.size + 'px', height: m.size + 'px', left: m.x + 'px', top: m.y + 'px' });
    zoomBtn.dataset.tip = zoomed ? 'Back to the desk' : 'Look closer';
    zoomBtn.setAttribute('aria-label', zoomBtn.dataset.tip);
  }
  // dragging (js/drag.js): the ZX81 is picked up with its RAM pack; the rest by their bodies
  const kindOf = () => ['portrait', 'landscape'].find(k => el.classList.contains(k)) || 'pc';
  const drag = Drag.create({
    host: el, key: () => (is80() ? 'zx80' : 'zx81') + '|' + kindOf(), top: () => q('.shelf81').offsetHeight, zoomed: () => zoomed, active: () => !el.hidden, relayout: () => layout(),
    items: () => [
      { id: 'tv', els: [q('.tv81')] }, { id: 'mach', els: [q(is80() ? '.zx80m' : '.zx81'), q('.pack81')] },
      { id: 'prn', els: [q('.printer81')], inset: [.04, 0, .04, 0] }, { id: 'man', els: [q(is80() ? '.manual80' : '.manual81')] },
      { id: 'rack', els: [q('.rackwrap81')] }, { id: 'rec', els: [q('.rec81')] }, { id: 'glass', els: [zoomBtn] }],
  });
  function layout() {
    if (el.hidden || drag.dragging) return;
    for (const e of el.querySelectorAll('.tv81, .zx81, .zx80m')) e.style.clipPath = '';
    phoneMag = null;
    layoutDesk();
    const W = innerWidth, H = innerHeight, portrait = W < H, phoneWide = !portrait && H < 500;
    if (portrait || phoneWide) { if (zoomed) phoneZoom(W, H, portrait, portrait ? 40 : 34); placePhoneMag(portrait); }
    else zoomBtn.style.removeProperty('height'), zoomBtn.style.removeProperty('width');
    drag.apply();
  }
  function layoutDesk() {
    const W = innerWidth, H = innerHeight, portrait = W < H, phoneWide = !portrait && H < 500;
    el.className = portrait ? 'portrait' : phoneWide ? 'landscape' : 'pc';
    if (!zx81.ramPack) el.classList.add('nopack');
    el.classList.toggle('m80', is80());
    el.classList.toggle('zoomed', zoomed);
    el.classList.toggle('anim', !!animT);
    if (is80()) return layout80(W, H, portrait, phoneWide);
    if (!portrait && !phoneWide) {
      const sh = 70; layoutShelf(sh);
      // the television and the ZX81 to the same scale as in life; the ZX81 as big as that and the room for the printer
      // and the RAM pack behind it allow
      // the ZX81 with the printer and the RAM pack behind it: 1.585 times as tall as wide
      if (zoomed) pcZoom(W, H, sh); else pcDesk81(W, H, sh);
    } else if (portrait) {
      const sh = 40; layoutShelf(sh);
      // a strip of gadgets between the television and the keyboard, tall enough to see them
      const rowh = 120, tall = 1 + PACK_W * .42, kk = Math.min(1, (H - sh - 12 - rowh) / ((W - 8) * 410 / 500 + (W - 8) * tall));
      const tw = (W - 8) * kk, th = tw * 410 / 500, zw = (W - 8) * kk, zy = H - zw - 4, zx = (W - zw) / 2;
      placeTV((W - tw) / 2, sh + 4, tw);
      placeZX81(zx, zy, zw);
      // left of the RAM pack: the rack and the manual as tall as the gap; above the pack: the recorder, the printer and
      // the magnifying glass
      const gy = sh + 4 + th + 6, gh = zy - gy - 6, px = zx + zw * PACK_X, ph = zw * PACK_W * .42;
      const lf = Math.min(1, (zw * PACK_X - 24) / (gh * 120 / 190 * .87 + gh * 301 / 400));
      placeRack(zx + 6, gy, gh * 120 / 190 * .87 * lf);
      placeFlat('.manual81', zx + 16 + gh * 120 / 190 * .87 * lf, gy, gh * 301 / 400 * lf);
      const rh2 = Math.max(20, zy - ph - gy - 8), f = Math.min(1, (W - px - 8) / ((REC_AR + 460 / 240) * rh2 + 8)), h2 = rh2 * f, y2 = gy + rh2 - h2;
      flatRecorder(); put('.rec81', px, y2, h2 * REC_AR, h2);
      placeFlat('.printer81', px + h2 * REC_AR + 8, y2, h2 * 460 / 240);
      // the magnifying glass left of the RAM pack, under the rack and the manual
      const lb = gy + gh * lf, mag = Math.max(36, Math.min(64, zy - lb - 4, zw * PACK_X - 12));
      phoneMag = { x: zx + (zw * PACK_X - mag) / 2, y: lb + (zy - lb - mag) / 2, size: mag };
    } else {
      const sh = 34; layoutShelf(sh);
      // the TV at the left, the ZX81 at the right (the magnifying glass behind it beside the RAM pack); between them,
      // at the bottom the manual with the rack to its right, and above them the printer over the recorder
      const tall = 1 + PACK_W * .42, zw = (H - sh - 8) / tall, zy = H - zw - 4, zx = W - zw - 4;
      const tw = Math.min(W - zw - 200, (H - sh - 8) * 500 / 410), th = tw * 410 / 500;
      placeTV(4, sh + 4 + (H - sh - 8 - th) / 2, tw);
      placeZX81(zx, zy, zw);
      const x0 = tw + 12, rw2 = zx - 8 - x0, cw = (rw2 - 8) / 2;
      placeRack(0, 0, 100); const rr = q('.rackwrap81').offsetHeight / 100;
      placeFlat('.manual81', 0, 0, 100); const mr = q('.manual81').offsetHeight / 100;
      placeFlat('.printer81', 0, 0, 100); const pr = q('.printer81').offsetHeight / 100;
      const room = H - sh - 8, bh = Math.min(room * .5, cw * Math.max(rr, mr)), rk = bh / rr, mw = Math.min(cw, bh / mr);
      placeFlat('.manual81', x0 + (cw - mw) / 2, H - 4 - mw * mr, mw);
      placeRack(x0 + cw + 8 + (cw - Math.min(cw, rk)) / 2, H - 4 - Math.min(cw, rk) * rr, Math.min(cw, rk));
      const top = room - bh - 10, lr = (1 / REC_AR), w = Math.min(rw2, top / (pr + lr + 8 / 100));
      const px = x0 + (rw2 - w) / 2;
      placeFlat('.printer81', px, sh + 4, w);
      flatRecorder(); put('.rec81', px, sh + 4 + w * pr + 6, w, w * lr);
      const mag = Math.max(36, Math.min(zw * PACK_X - 8, zy - sh - 2, 70)); phoneMag = { x: zx + (zw * PACK_X - mag) / 2, y: zy - mag + zw * .02, size: mag };
    }
  }
  // the ZX80's desk: no RAM pack or printer; the landscape manual stands behind the computer (PC), or beside the
  // recorder and the turned rack in the gap under the TV (phone upright), or in the column (phone sideways)
  function layout80(W, H, portrait, phoneWide) {
    const ar = AR(), rot = (sel, x, y, w, len) => { put(sel, x, y, w, len); Object.assign(q(sel + ' .rot').style, { left: (w - len) / 2 + 'px', top: (len - w) / 2 + 'px', width: len + 'px', transform: 'rotate(-90deg)' }); };
    if (!portrait && !phoneWide) {
      const sh = 70; layoutShelf(sh);
      if (zoomed) { pcZoom(W, H, sh); return; }
      pcDesk80(W, H, sh, ar);
    } else if (portrait) {
      const sh = 40; layoutShelf(sh);
      const rowh = 100, kk = Math.min(1, (H - sh - 12 - rowh) / ((W - 8) * 410 / 500 + (W - 8) * ar));
      const tw = (W - 8) * kk, th = tw * 410 / 500, zw = (W - 8) * kk, zy = H - zw * ar - 4, zx = (W - zw) / 2;
      placeTV((W - tw) / 2, sh + 4, tw);
      placeZX81(zx, zy, zw);
      // the strip under the TV: the manual, the rack on its side, the recorder, the magnifying glass
      placeRack(0, 0, 100); const rr = q('.rackwrap81').offsetHeight / 100;   // the rack's real height / width
      const gy = sh + 4 + th + 5, gh = Math.max(20, zy - gy - 6), items = rr * gh + REC_AR * gh + 1287 / 910 * gh + .8 * gh + 30, f = Math.min(1, (W - 16) / items), g = gh * f;
      let x = (W - items * f) / 2;
      placeFlat('.manual80', x, gy + (gh - g) / 2, g * 1287 / 910);   // the manual first, at the left as on every desk
      x += g * 1287 / 910 + 10 * f;
      const rw = g * rr; placeRack(x, gy + (gh - g) / 2, g);
      Object.assign(q('.rackwrap81').style, { transform: 'translate(' + (rw - g) / 2 + 'px,' + (g - rw) / 2 + 'px) rotate(-90deg)' });
      x += rw + 10 * f;
      flatRecorder(); put('.rec81', x, gy + (gh - g) / 2, g * REC_AR, g);
      x += g * REC_AR + 10 * f;
      phoneMag = { x, y: gy + (gh - g) / 2 + g * .1, size: g * .8 };
    } else {
      const sh = 34; layoutShelf(sh);
      // the TV at the left, the ZX80 at the right; between them the rack and the recorder on its side side by side, the
      // magnifying glass under the recorder, and the manual across the bottom (as big as the space allows)
      const zh = H - sh - 8, zw = zh / ar, zx = W - zw - 4;
      const tw = Math.min(W - zw - 200, (H - sh - 8) * 500 / 410), th = tw * 410 / 500;
      placeTV(4, sh + 4 + (H - sh - 8 - th) / 2, tw);
      placeZX81(zx, sh + 4, zw);
      const x0 = tw + 12, rw2 = zx - 8 - x0, cw = (rw2 - 8) / 2;
      placeRack(0, 0, 100); const rr = q('.rackwrap81').offsetHeight / 100;
      placeFlat('.manual80', 0, 0, 100); const mr = q('.manual80').offsetHeight / 100;
      const room = H - sh - 8, manW = Math.min(rw2 * .91, room * .4 / mr), manH = manW * mr, top = room - manH - 8;
      placeFlat('.manual80', x0 + (rw2 - manW) / 2, H - 4 - manH, manW);
      const w = Math.min(cw, top / rr); placeRack(x0 + (cw - w) / 2, sh + 4, w);
      const rw = Math.min(cw, top * (1 / REC_AR)), len = rw * REC_AR, rx = x0 + cw + 8 + (cw - rw) / 2;
      put('.rec81', rx, sh + 4, rw, len);
      Object.assign(q('.rec81 .rot').style, { left: (rw - len) / 2 + 'px', top: (len - rw) / 2 + 'px', width: len + 'px', transform: 'rotate(-90deg)' });
      const free = top - len - 8, mag = Math.min(cw * .8, 70, free);
      phoneMag = mag >= 36 ? { x: x0 + cw + 8 + (cw - mag) / 2, y: sh + 4 + len + 8 + (free - mag) / 2, size: mag } : null;
    }
  }
  addEventListener('resize', layout);
  // the rack fills in after the desk is laid out (its tapes come from the browser's storage): lay out again once it has
  let rackH = 0;
  new ResizeObserver(() => { const h = q('.rackwrap81').offsetHeight; if (h !== rackH) { rackH = h; requestAnimationFrame(layout); } }).observe(q('.rackwrap81'));

  // the keys light up while they are down (from the PC's keyboard too)
  const KEYPOS = { zx81: {}, zx80: {} };
  for (const r of q('.zx81').querySelectorAll('.k81')) KEYPOS.zx81[r.dataset.k] = r;
  for (const r of q('.zx80m').querySelectorAll('.k81')) KEYPOS.zx80[r.dataset.k] = r;
  const sync81Pause = () => { const k = q('.rec81 .pk81[data-act="pause"]'); if (k) k.classList.toggle('on', !!Z().tapePaused && !!Z().tape); };
  function sync(keys) {
    if (el.hidden) return;
    sync81Pause();
    for (const [name, rect] of Object.entries(KEYPOS[is80() ? 'zx80' : 'zx81'])) {
      const [row, bit] = K[name];
      rect.classList.toggle('down', !(keys[row] & (1 << bit)));
    }
  }
  // the channel knob (the dial's numbers turn with it): a click, or the wheel down, goes to the next channel; a right click, or the wheel up, to the one before
  const dial = q('.chdial');
  function setChannel(n) { if (dial && n) dial.setAttribute('transform', 'rotate(' + (120 - (n - 1) * 30) + ' 450 78)'); }
  const chk = q('.chk');
  if (chk) {
    chk.addEventListener('click', () => setChannel2(1));
    chk.addEventListener('contextmenu', e => { e.preventDefault(); setChannel2(-1); });
    chk.addEventListener('wheel', e => { e.preventDefault(); setChannel2(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  }
  function setChannel2(step) { window.setChannel(nextChannel(step)); }
  return { show, hide, layout, sync, topShelf, print, el, setChannel };
})();
