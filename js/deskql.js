// The Sinclair QL's desk: the Vision QL monitor over the QL, the cartridge rack and the User Guide, laid out in pixels from the window's
// size (the mock-ups the owner approved: tools/ql-mock/). The QL itself is js/ql.js; this file is its screen, keyboard (a PC's keys and a
// click on the drawn keys), sound and the desk. On a PC everything is to one real scale; on a phone the keyboard fills the width and
// the rest of the QL (the Microdrives) is pushed into view with a finger. Not done yet: the magnifying glass, dragging things about,
// the manual.
'use strict';

const DeskQL = (() => {
  const A = window.ArtQL;
  const el = document.createElement('div');
  el.id = 'deskql';
  el.hidden = true;
  document.body.insertBefore(el, document.body.firstChild);
  el.innerHTML = `<div class="mon" data-tip="Vision QL monitor">${A.monitor(false)}<div class="slot"><canvas width="512" height="256"></canvas><div class="osd"></div></div></div>
    <div class="rack" data-tip="Cartridges">${A.cartRack()}</div>
    <div class="man" data-tip="QL User Guide">${A.manualQL()}</div>
    <div class="qglass" data-tip="Look closer">${A.glass()}</div>
    <div class="clip"><div class="case" data-tip="">${A.qlcase()}</div></div><div class="hint"></div>`;
  const q = s => el.querySelector(s);
  const canvas = q('canvas'), g = canvas.getContext('2d'), img = g.createImageData(512, 256), px = new Uint32Array(img.data.buffer);

  // ---- the QL ----
  let ql = null;
  function machine() {
    if (ql) return ql;
    ql = new QL();
    const bin = atob(window.QL_ROM), rom = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) rom[i] = bin.charCodeAt(i);
    ql.loadROM(rom); ql.reset();
    ql.onSound = playSound;
    QLCarts.init(el, () => ql, (m, err) => status(m, err), () => openFile());
    return ql;
  }

  // ---- sound: the QL's one voice (the IPC's BEEP), a square wave. A BEEP pitch is about 11447 / (10.6 + pitch) Hz, a duration unit 72 microseconds;
  // the pitch can step from pitch 1 towards pitch 2, bouncing (wrap) ----
  let voice = null;
  const hz = p => 11447 / (9.6 + p);   // (the IPC is given the BEEP pitch plus one)
  function stopSound() { if (voice) { try { voice.stop(); } catch (e) { /* already stopped */ } voice = null; } }
  function playSound(s) {
    stopSound();
    if (!s || typeof audioCtx === 'undefined' || !audioCtx || !soundOn || audioCtx.state !== 'running') return;
    const t0 = audioCtx.currentTime + .01, len = s.duration ? s.duration * 72e-6 : 60, o = audioCtx.createOscillator(), gain = audioCtx.createGain();
    o.type = 'square'; gain.gain.value = .22;
    o.frequency.setValueAtTime(hz(s.pitch1), t0);
    if (s.step && s.pitch1 !== s.pitch2 && s.interval) {   // the pitch moves every `interval` units, bouncing between the two pitches
      const dt = Math.max(s.interval * 72e-6, .002); let p = s.pitch1, dir = s.pitch2 > s.pitch1 ? 1 : -1, t = t0, n = 0, bounces = 0;
      const st = Math.abs(s.step) || 1;
      while (t - t0 < Math.min(len, 4) && n++ < 4000) {
        t += dt; p += dir * st;
        if ((dir > 0 && p >= s.pitch2) || (dir < 0 && p <= s.pitch2)) { p = s.pitch2; dir = -dir; if (s.wrap && ++bounces > s.wrap && s.wrap < 15) break; [s.pitch1, s.pitch2] = [s.pitch2, s.pitch1]; }
        else if ((dir > 0 && p < Math.min(s.pitch1, s.pitch2)) || p < 0) p = Math.max(0, p);
        o.frequency.setValueAtTime(hz(Math.max(0, Math.min(255, p))), t);
      }
    }
    o.connect(gain); gain.connect(audioGain || audioCtx.destination);
    o.start(t0); o.stop(t0 + Math.min(len, 60));
    o.onended = () => { if (voice === o) voice = null; };
    voice = o;
  }

  // ---- the keyboard ----
  const CODES = { Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
    Backquote: '`', IntlBackslash: '`', Enter: 'ENTER', NumpadEnter: 'ENTER', Space: 'SPACE', Tab: 'TAB', Escape: 'ESC', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT',
    ArrowUp: 'UP', ArrowDown: 'DOWN', CapsLock: 'CAPSLOCK', F1: 'F1', F2: 'F2', F3: 'F3', F4: 'F4', F5: 'F5' };
  const nameOf = c => /^Key[A-Z]$/.test(c) ? c[3].toLowerCase() : /^(Digit|Numpad)\d$/.test(c) ? c.slice(-1) : CODES[c];
  const MODS = { ShiftLeft: 'shift', ShiftRight: 'shift', ControlLeft: 'ctrl', ControlRight: 'ctrl', AltLeft: 'alt', AltRight: 'alt' };
  const pcDown = new Map();                       // event.code -> { keys: the QL keys it pressed, ctrl: it also holds CTRL }
  const phys = { shift: false, ctrl: false, alt: false }, heldMods = { shift: false, ctrl: false, alt: false };  // the PC's modifier keys; the drawn ones tapped on
  const downKeys = new Map();                     // pointerId -> key name (a drawn key under a finger or the mouse)
  const markKey = (name, on) => { for (const k of el.querySelectorAll('.kq')) if (k.dataset.k === name || k.dataset.k === name.toUpperCase()) k.classList.toggle('down', on); };
  // SHIFT, CTRL and ALT are down while the PC's key is, or after a tap on the drawn one (until the next key is done), or while CTRL is part of a delete key
  function applyMods() {
    const m = machine(), ctrlKey = [...pcDown.values()].some(p => p.ctrl);
    for (const w of ['shift', 'ctrl', 'alt']) { const on = phys[w] || heldMods[w] || (w === 'ctrl' && ctrlKey); m.setModifier(w, on); markKey(w, on); }
  }
  // the PC's keys: by position (a PC's Shift+2 is the QL's Shift+2); Backspace is CTRL + left arrow, Delete CTRL + right arrow (the QL's delete keys)
  function onKey(e, down) {
    if (e.code in MODS) { phys[MODS[e.code]] = down; applyMods(); e.preventDefault(); return true; }
    let keys = null, ctrl = false;
    if (e.code === 'Backspace') { keys = ['LEFT']; ctrl = true; } else if (e.code === 'Delete') { keys = ['RIGHT']; ctrl = true; }
    else { const n = nameOf(e.code); if (n) keys = [n]; }
    if (!keys) return false;
    e.preventDefault();
    const m = machine();
    if (down) {
      if (e.repeat || pcDown.has(e.code)) return true;      // the ROM's own auto-repeat does it
      pcDown.set(e.code, { keys, ctrl }); applyMods();
      for (const k of keys) { m.key(k, true); markKey(k, true); }
    } else {
      const p = pcDown.get(e.code); if (!p) return true;
      for (const k of p.keys) { m.key(k, false); markKey(k, false); }
      pcDown.delete(e.code); applyMods();
    }
    return true;
  }
  function letGo() { if (!ql) return; for (const p of pcDown.values()) for (const k of p.keys) { ql.key(k, false); markKey(k, false); } pcDown.clear(); for (const w in phys) phys[w] = false; applyMods(); }
  addEventListener('blur', letGo);

  // a click (or a finger) on a drawn key; SHIFT, CTRL and ALT stay down after a tap until the next key is done
  el.addEventListener('pointerdown', e => {
    const k = e.target.closest && e.target.closest('.kq');
    if (!k || (panning && panning.moved)) return;
    const name = k.dataset.k, m = machine();
    if (typeof startAudio === 'function') startAudio();
    e.preventDefault();
    if (name === 'SHIFT' || name === 'CTRL' || name === 'ALT') { const w = name.toLowerCase(); heldMods[w] = !heldMods[w]; applyMods(); return; }
    downKeys.set(e.pointerId, name);
    m.key(name, true); markKey(name, true);
  });
  const up = e => {
    const name = downKeys.get(e.pointerId); if (!name) return;
    downKeys.delete(e.pointerId);
    machine().key(name, false); markKey(name, false);
    if (heldMods.shift || heldMods.ctrl || heldMods.alt) { heldMods.shift = heldMods.ctrl = heldMods.alt = false; applyMods(); }
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);

  // the rest of the desk
  q('.man').onclick = () => status('The QL manual: coming (the booklet is the last step of version 2.1)');
  q('.rack').onclick = () => { machine(); QLCarts.toggle(); };
  // the magnifying glass (PC): the monitor and the QL close up, to the full window; the rack, guide and glass wait
  let zoom = false, pcLayout = false;
  q('.qglass').onclick = () => {
    zoom = !zoom; el.classList.add('anim'); layout(); setTimeout(() => el.classList.remove('anim'), 500);
  };

  // ---- on a phone the QL is wider than the screen: a finger (or the mouse) pushes it along ----
  let panning = null, panX = 0, panMin = 0;
  const caseEl = q('.case'), clip = q('.clip');
  function setPan(x) { panX = Math.max(panMin, Math.min(0, x)); caseEl.style.transform = `translateX(${panX}px)`; }
  clip.addEventListener('pointerdown', e => {
    if (e.target.closest('.kq') && e.pointerType !== 'mouse') { panning = { x: e.clientX, p: panX, moved: false, id: e.pointerId, keyDown: true }; return; }
    if (e.target.closest('.kq') || panMin === 0) return;
    panning = { x: e.clientX, p: panX, moved: false, id: e.pointerId }; clip.setPointerCapture(e.pointerId);
  });
  clip.addEventListener('pointermove', e => {
    if (!panning || e.pointerId !== panning.id || panMin === 0) return;
    const dx = e.clientX - panning.x;
    if (Math.abs(dx) > 8 || panning.moved) { panning.moved = true; setPan(panning.p + dx); }
  });
  const endPan = () => { setTimeout(() => { panning = null; }, 0); };
  clip.addEventListener('pointerup', endPan); clip.addEventListener('pointercancel', endPan);

  // ---- the picture and the clock: called every animation frame while the QL is on the desk ----
  let debt = 0;
  function frame(dt) {
    const m = machine();
    const fast = QLCarts.fast && m.mdv.active;          // a Microdrive is running: the tape goes about 8 times faster than the real one (the real QL takes a minute to load a game)
    debt += dt * 50 / 1000 * (fast ? 8 : 1);
    const cap = turbo || fast ? 40 : 4;
    let n = Math.min(Math.floor(debt), cap);
    debt -= n; if (debt > cap) debt = 0;
    while (n-- > 0) m.runFrame();
    m.render(px); g.putImageData(img, 0, 0);
  }

  // ---- messages on the monitor ----
  let osdTimer = 0;
  function osd(msg, isError) {
    const o = q('.osd'); o.textContent = msg.toUpperCase(); o.classList.toggle('error', !!isError); o.classList.add('show');
    clearTimeout(osdTimer); osdTimer = setTimeout(() => o.classList.remove('show'), isError ? 5000 : 2500);
    return true;
  }

  // ---- layout ----
  const put = (s, x, y, w) => { const e = q(s); e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.width = w + 'px'; };
  const MON_R = 560 / 600, CASE_R = 300 / 940, RACK_R = 190 / 120, MAN_R = 300 / 272;
  function layout() {
    const W = innerWidth, shelf = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shelf')) || 70, H = innerHeight - shelf;
    const portrait = H > W, short = innerHeight <= 520;
    caseEl.style.transform = ''; panX = 0; panMin = 0; pcLayout = false;
    for (const c of ['.rack', '.man']) q(c).style.display = '';
    q('.qglass').style.display = 'none';
    const hint = q('.hint'); hint.textContent = ''; hint.style.display = 'none';
    clip.style.overflow = 'visible'; clip.style.height = ''; caseEl.style.removeProperty('width');
    el.style.fontSize = '';
    if (!portrait && !short) {
      // a PC (or a big tablet): everything at the real size of life, as big as the window allows. The monitor is 378 mm of drawing (340 of it
      // the cabinet), the QL 470, the rack 110, the User Guide 150; the rack over the guide at the left
      pcLayout = true;
      const colw = zoom ? 0 : 150, G = zoom ? 0 : 16, s = Math.min((W - 24) / (colw + G + 470 + 40), (H - 16) / (378 * MON_R + 8 + 470 * CASE_R));
      const mw = 378 * s, qw = 470 * s, mh = mw * MON_R, qh = qw * CASE_R, gap = 8 * s;
      const total = (colw + G) * s + qw, x0 = (W - total) / 2 + (colw + G) * s, top = Math.max(8, (H - (mh + gap + qh)) / 2);
      put('.mon', x0 + (qw - mw) / 2, top, mw);
      put('.clip', x0, top + mh + gap, qw); clip.style.height = qh + 'px'; put('.case', 0, 0, qw);
      const cx = x0 - (colw + G) * s, rw = 110 * s, mnw = 150 * s;
      put('.rack', cx + (colw * s - rw) / 2, top, rw);
      put('.man', cx, H - 16 - mnw * MAN_R, mnw);
      const gw = Math.max(36, 42 * s);                    // beside the monitor, in the free corner right of it
      put('.qglass', x0 + qw - gw - 2, top + mh - gw * 1.22, gw); q('.qglass').style.height = gw * 1.222 + 'px';
      for (const c of ['.rack', '.man']) q(c).style.display = zoom ? 'none' : '';
      q('.qglass').style.display = '';
      el.style.fontSize = mw / 40 + 'px';
      drag.apply();
      return;
    }
    // a phone: the monitor over a strip with the rack and the guide, over the keyboard, which fills the width
    const pad = 10;
    if (portrait) {
      const mw = W - 2 * pad, mh = mw * MON_R, gh = Math.min(100, Math.max(60, H - mh - 140));
      put('.mon', pad, 6, mw);
      put('.rack', pad, 6 + mh + 6, gh * 120 / 190);
      put('.man', pad + gh * 120 / 190 + 14, 6 + mh + 6, gh * 272 / 300);
      const qw = (W - 2 * pad) / .8, qh = qw * CASE_R, qy = 6 + mh + 6 + gh + 12;
      put('.clip', 0, qy, W); clip.style.height = qh + 6 + 'px'; clip.style.overflow = 'hidden';
      put('.case', pad, 0, qw); panMin = Math.min(0, W - pad * 2 - qw + pad);
      hint.style.display = ''; hint.textContent = '◄ push the QL along ►'; put('.hint', 0, qy + qh + 12, W);
      el.style.fontSize = mw / 40 + 'px';
    } else {
      const hh = H - 2 * pad, mw = Math.min(hh * 600 / 560, W * .44), mh = mw * MON_R;
      put('.mon', pad, pad, mw);
      const rx = pad + mw + pad, rw = W - rx - pad, gh = Math.min(hh * .33, 90);
      put('.rack', rx, pad, gh * 120 / 190); put('.man', rx + gh * 120 / 190 + 12, pad, gh * 272 / 300);
      const qw = rw / .8, qh = qw * CASE_R, qy = pad + gh + 10;
      put('.clip', rx, qy, rw); clip.style.height = qh + 6 + 'px'; clip.style.overflow = 'hidden';
      put('.case', 0, 0, qw); panMin = Math.min(0, rw - qw);
      hint.style.display = ''; hint.textContent = '◄ push the QL along ►'; put('.hint', rx, qy + qh + 8, rw);
      el.style.fontSize = mw / 40 + 'px';
    }
  }
  // dragging the things about (js/drag.js; PC only: on a phone a finger pushes the QL along)
  const drag = Drag.create({
    host: el, key: () => 'ql|pc', top: () => 0, zoomed: () => zoom, active: () => !el.hidden && pcLayout, relayout: () => layout(),
    items: () => [{ id: 'mon', els: [q('.mon')] }, { id: 'ql', els: [clip] }, { id: 'rack', els: [q('.rack')] }, { id: 'man', els: [q('.man')] }, { id: 'glass', els: [q('.qglass')] }],
  });
  addEventListener('resize', () => { if (!el.hidden) layout(); });
  addEventListener('orientationchange', () => { if (!el.hidden) setTimeout(layout, 200); });

  function show() { el.hidden = false; document.body.classList.add('mql'); layout(); machine(); }
  function hide() { el.hidden = true; document.body.classList.remove('mql'); stopSound(); letGo(); }
  function reset() { machine().reset(); osd('Reset'); }
  return { el, get carts() { machine(); return QLCarts; }, show, hide, frame, onKey, osd, reset, layout, get ql() { return machine(); } };
})();
