// Browser front end: canvas, keyboard, audio, file loading, controls.
'use strict';

const $ = id => document.getElementById(id);
// The TV's control panel is sized in --cq, a hundredth of the TV's width (css/retro.css). Browsers without container
// units (Chrome before 105, Safari before 16) get it in pixels from here, kept up to date as the TV changes size.
if (!(window.CSS && CSS.supports('width', '1cqw'))) {
  // set after the layout, in the next frame, and only on a real change: setting it inside the observer's callback
  // makes Chrome report "ResizeObserver loop limit exceeded" while the tablet turns
  const tv = $('tv');
  let cq = '', queued = false;
  const setCq = () => { queued = false; const v = tv.clientWidth / 100 + 'px'; if (v !== cq) tv.style.setProperty('--cq', cq = v); };
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(setCq); } };
  setCq();
  if (window.ResizeObserver) new ResizeObserver(later).observe(tv); else addEventListener('resize', later);
}
const canvas = $('screen'), ctx2d = canvas.getContext('2d');
canvas.width = SCREEN_W; canvas.height = SCREEN_H;
const image = ctx2d.createImageData(SCREEN_W, SCREEN_H);
const imageU32 = new Uint32Array(image.data.buffer);

let audioCtx = null, nextAudioTime = 0, soundOn = true;
// Models: the Spectrum+ is a 48K in the Spectrum+ case, with the 128's keyboard layout; the +2 is a 128K with
// Amstrad's ROMs in a grey case with the Datacorder built in; the +3 has Amstrad's gate array, four ROMs and the 3-inch
// disk drive in a black case, and here takes disks only; the Microdrive machine is the 48K with the Interface 1 and a
// Microdrive, and takes cartridges only. rom: the ROM set it runs (spectrum.js)
const MODELS = { 48: { name: 'ZX Spectrum 48K', hw: 48, rom: 48 }, plus: { name: 'ZX Spectrum+', hw: 48, rom: 48 },
  128: { name: 'ZX Spectrum 128K', hw: 128, rom: 128 }, plus2: { name: 'ZX Spectrum +2', hw: 128, rom: 'plus2' },
  plus3: { name: 'ZX Spectrum +3', hw: 128, rom: 'plus3' }, if1: { name: 'ZX Spectrum + Microdrive', hw: 48, rom: 'if1' },
  zx81: { name: 'Sinclair ZX81', hw: 'zx81', rom: 'zx81' }, zx80: { name: 'Sinclair ZX80', hw: 'zx80', rom: 'zx80' },
  ql: { name: 'Sinclair QL', hw: 'ql', rom: 'ql' } };
let model = savedModel();
// the Spectrum (all six models) and the ZX81 (js/zx81.js), which has a desk of its own (js/desk81.js); M() is the one on the desk
const on81 = () => model === 'zx81' || model === 'zx80'; // the ZX80 and ZX81 share the black-and-white desk (desk81.js)
const on80 = () => model === 'zx80';
const onQL = () => model === 'ql';  // the QL has a desk of its own (js/deskql.js) and its own machine (js/ql.js)
const offSpectrum = () => on81() || onQL();   // a computer on the desk that is not a Spectrum
// Every Spectrum model is a computer of its own (its memory, screen, tape, disk or cartridge), made the first time its channel is
// tuned and kept after: `zx` is the one on the desk, the others wait, paused, exactly as they were left (only the one on the desk is
// run, see frame()). The ZX80 and ZX81 are separate machines too. All Spectrums share one set of ROMs (`romStore`).
let zx = new Spectrum(44100, offSpectrum() ? MODELS[lastSpectrum()].rom : MODELS[model].rom);
const spectrums = { [offSpectrum() ? lastSpectrum() : model]: zx };
const romStore = zx.roms;
const SPECTRUM_HOOKS = ['onPrint', 'onSave', 'onNothingToLoad', 'onTapeEnd', 'onReset']; // handlers every Spectrum shares (set further down)
function spectrumFor(m) {
  if (spectrums[m]) return spectrums[m];
  const first = Object.values(spectrums)[0], s = new Spectrum(audioCtx ? audioCtx.sampleRate : 44100, MODELS[m].rom);
  s.roms = romStore;
  s.setMachine(MODELS[m].rom);                 // now with the ROMs
  s.fastLoad = settings.speed === 2;
  for (const h of SPECTRUM_HOOKS) s[h] = first[h];
  return (spectrums[m] = s);
}
const everyMachine = () => [...Object.values(spectrums), zx81, zx80];
const zx81 = new ZX81(44100), zx80 = new ZX80(44100);
const Z = () => on80() ? zx80 : zx81; // the ZX80 or ZX81 on the desk
const M = () => on81() ? Z() : zx;
// the Spectrum model used last: a Spectrum's box on the ZX81's shelf brings it back
function lastSpectrum() { try { const m = localStorage.getItem('zxSpecModel'); if (MODELS[m] && m !== 'zx81' && m !== 'zx80' && m !== 'ql') return m; } catch (e) { /* storage unavailable */ } return '48'; }
let paused = false, turbo = false, lastTime = 0, frameDebt = 0, lastName = '';
// recorder and joystick settings, remembered in this browser
const settings = Object.assign({ speed: 2, autoLoad: true, joy: false, volume: 0.7, colour: 0.5, picture: 'colour' }, (() => {
  try { return JSON.parse(localStorage.getItem('zxSettings')) || {}; } catch (e) { return {}; }
})());
function saveSettings() { try { localStorage.setItem('zxSettings', JSON.stringify(settings)); } catch (e) { /* storage unavailable */ } }

// the model from the address (?machine=48, plus, 128, plus2, plus3 or if1) or the one used last time
function savedModel() {
  const asked = new URLSearchParams(location.search).get('machine');
  if (MODELS[asked]) return asked;
  try {
    const m = localStorage.getItem('zxModel') || localStorage.getItem('zxMachine');
    if (MODELS[m]) return m;
  } catch (e) { /* storage unavailable */ }
  return '48';
}
const modelName = () => MODELS[model].name;
// TV channels 1-9, numbered in the order the computers came out (the shelf reads 1 to 9); 5 is the QL, coming in 2.1
const CHANNELS = ['zx80', 'zx81', '48', 'if1', 'ql', 'plus', '128', 'plus2', 'plus3'];
const channelOf = m => CHANNELS.indexOf(m) + 1;
const onPlus3 = () => model === 'plus3';
const onMicrodrive = () => model === 'if1';
// what the computer on the desk loads from: tapes, the +3's disks, or Microdrive cartridges
const mediaKind = () => on80() ? 'tapes80' : on81() ? 'tapes81' : onPlus3() ? 'disks' : onMicrodrive() ? 'carts' : 'tapes';
const noTapes = () => mediaKind() !== 'tapes';

// ---------- keyboard ----------
const K = {
  CAPS: [0, 0], Z: [0, 1], X: [0, 2], C: [0, 3], V: [0, 4],
  A: [1, 0], S: [1, 1], D: [1, 2], F: [1, 3], G: [1, 4],
  Q: [2, 0], W: [2, 1], E: [2, 2], R: [2, 3], T: [2, 4],
  1: [3, 0], 2: [3, 1], 3: [3, 2], 4: [3, 3], 5: [3, 4],
  0: [4, 0], 9: [4, 1], 8: [4, 2], 7: [4, 3], 6: [4, 4],
  P: [5, 0], O: [5, 1], I: [5, 2], U: [5, 3], Y: [5, 4],
  ENTER: [6, 0], L: [6, 1], K: [6, 2], J: [6, 3], H: [6, 4],
  SPACE: [7, 0], SYM: [7, 1], M: [7, 2], N: [7, 3], B: [7, 4],
};
const keyMap = {
  ShiftLeft: [K.CAPS], ShiftRight: [K.SYM], ControlLeft: [K.SYM], ControlRight: [K.SYM], AltRight: [K.SYM],
  Enter: [K.ENTER], NumpadEnter: [K.ENTER], Space: [K.SPACE],
  Backspace: [K.CAPS, K[0]], Escape: [K.CAPS, K.SPACE], Tab: [K.CAPS, K.SYM], CapsLock: [K.CAPS, K[2]],
  ArrowLeft: [K.CAPS, K[5]], ArrowDown: [K.CAPS, K[6]], ArrowUp: [K.CAPS, K[7]], ArrowRight: [K.CAPS, K[8]],
  Comma: [K.SYM, K.N], Period: [K.SYM, K.M], Semicolon: [K.SYM, K.O], Quote: [K.SYM, K.P],
  Minus: [K.SYM, K.J], Equal: [K.SYM, K.L], Slash: [K.SYM, K.V],
};
for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') keyMap['Key' + ch] = [K[ch]];
// the 128's extra keys: each presses two keys of the 48K matrix
const COMBOS = {
  TRUEVID: ['CAPS', 3], INVVID: ['CAPS', 4], BREAK: ['CAPS', 'SPACE'], DELETE: ['CAPS', 0], GRAPH: ['CAPS', 9],
  EXTEND: ['CAPS', 'SYM'], EDIT: ['CAPS', 1], CAPSLOCK: ['CAPS', 2],
  LEFT: ['CAPS', 5], DOWN: ['CAPS', 6], UP: ['CAPS', 7], RIGHT: ['CAPS', 8],
  SEMI: ['SYM', 'O'], QUOTE: ['SYM', 'P'], DOT: ['SYM', 'M'], COMMA: ['SYM', 'N'],
};
for (const d of '0123456789') { keyMap['Digit' + d] = [K[d]]; keyMap['Numpad' + d] = [K[d]]; }
// the ZX81's keys from a PC keyboard: SHIFT is the ZX81's SHIFT, its '.' is where the Spectrum has SYMBOL SHIFT; the
// symbols are SHIFTed keys (RUBOUT = SHIFT+0, EDIT = SHIFT+1, the arrows SHIFT+5-8, BREAK = SHIFT+SPACE)
const keyMap81 = {
  ShiftLeft: [K.CAPS], ShiftRight: [K.CAPS], ControlLeft: [K.CAPS], ControlRight: [K.CAPS],
  Enter: [K.ENTER], NumpadEnter: [K.ENTER], Space: [K.SPACE], Period: [K.SYM], NumpadDecimal: [K.SYM],
  Backspace: [K.CAPS, K[0]], Escape: [K.CAPS, K.SPACE], Tab: [K.CAPS, K[1]], CapsLock: [K.CAPS, K[9]],
  ArrowLeft: [K.CAPS, K[5]], ArrowDown: [K.CAPS, K[6]], ArrowUp: [K.CAPS, K[7]], ArrowRight: [K.CAPS, K[8]],
  Comma: [K.CAPS, K.SYM], Semicolon: [K.CAPS, K.X], Quote: [K.CAPS, K.P], Minus: [K.CAPS, K.J], Equal: [K.CAPS, K.L],
  Slash: [K.CAPS, K.V], NumpadAdd: [K.CAPS, K.K], NumpadSubtract: [K.CAPS, K.J], NumpadMultiply: [K.CAPS, K.B], NumpadDivide: [K.CAPS, K.V],
};
for (const c in keyMap) if (/^(Key|Digit|Numpad\d)/.test(c)) keyMap81[c] = keyMap[c];
const keysFor = code => code.startsWith('vk:') || code.startsWith('joy:') ? keyMap[code] : on81() ? keyMap81[code] : keyMap[code];

const kempstonMap = { ArrowRight: 1, ArrowLeft: 2, ArrowDown: 4, ArrowUp: 8, AltLeft: 16 }; // PC key -> joystick bit (right, left, down, up, fire)
// Key events are applied in order, at most as fast as the ROM's 50 Hz keyboard scan can see them:
// a key stays down for at least MIN_HOLD_FRAMES, and after such a short press the next key waits
// GAP_FRAMES, so fast typing (or pasted/automated input) is not lost or merged into a 2-key chord.
const pressed = new Map(); // event.code -> { keys, since: frame number } currently on the key matrix
const keyEvents = [];      // pending { code, down, blocked }
const MIN_HOLD_FRAMES = 3, GAP_FRAMES = 2;
let shortReleaseFrame = -100;

function applyMatrix() {
  const m = M();
  m.keys.fill(0xff);
  for (const p of pressed.values()) for (const [r, b] of p.keys) m.setKey(r, b, true);
}
function processKeyEvents() {
  let changed = false;
  while (keyEvents.length) {
    const ev = keyEvents[0];
    if (ev.down) {
      if (!pressed.has(ev.code)) {
        if (M().frames < shortReleaseFrame + GAP_FRAMES) break;
        pressed.set(ev.code, { keys: keysFor(ev.code), since: M().frames });
        changed = true;
      }
    } else {
      const p = pressed.get(ev.code);
      if (p) {
        if (M().frames < p.since + MIN_HOLD_FRAMES) { ev.blocked = true; break; }
        if (ev.blocked) shortReleaseFrame = M().frames;
        pressed.delete(ev.code);
        changed = true;
      }
    }
    keyEvents.shift();
  }
  if (changed) applyMatrix();
}

// on-screen keyboard: name is a key of K, e.g. 'J' or 'CAPS', or of COMBOS, e.g. 'DELETE'
function virtualKey(name, down) {
  if (typeof screenMenuSpectrumKey === 'function' && screenMenuSpectrumKey(name, down)) return; // a menu is on the screen
  const code = 'vk:' + name;
  keyMap[code] = COMBOS[name] ? COMBOS[name].map(n => K[n]) : [K[name]];
  keyEvents.push({ code, down, blocked: false });
  processKeyEvents();
  if (down) startAudio();
}

function onKey(e, down) {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.altKey && !e.ctrlKey && /^(Digit|Numpad)[1-9]$/.test(e.code) && Timeline.el.hidden) { // Alt + 1 to 9: that channel
    e.preventDefault();
    if (down && !e.repeat) setChannel(+e.code.slice(-1));
    return;
  }
  if (SHORTCUTS[e.code] && !e.ctrlKey && !e.altKey && !(onQL() && /^F[1-5]$/.test(e.code))) {   // (on the QL desk F1-F5 are the QL's own keys) // emulator shortcuts on the function keys
    e.preventDefault();
    if (down && !e.repeat) SHORTCUTS[e.code][1]();
    return;
  }
  if (!Timeline.el.hidden) return; // the timeline is open: the computers wait
  if (typeof overlayKey === 'function' && overlayKey(e, down)) return; // the manual or a menu on the screen is open
  if (onQL() && DeskQL.onKey(e, down)) return;                           // the QL's keyboard
  if (settings.joy && !on81() && kempstonMap[e.code] !== undefined) {
    setJoyBits(down ? joyBits | kempstonMap[e.code] : joyBits & ~kempstonMap[e.code]);
    e.preventDefault();
    return;
  }
  if (!keysFor(e.code)) return;
  e.preventDefault();
  if (on81() && down && (e.code === 'Enter' || e.code === 'NumpadEnter')) enterCheck81 = Z().frames + 20;
  if (down && e.repeat) return; // the ROM does its own auto-repeat
  keyEvents.push({ code: e.code, down, blocked: false });
  processKeyEvents();
  if (down) startAudio();
}
window.addEventListener('keydown', e => onKey(e, true));
window.addEventListener('keyup', e => onKey(e, false));
window.addEventListener('blur', () => { pressed.clear(); keyEvents.length = 0; for (const x of everyMachine()) x.keys.fill(0xff); zx.kempston = 0; joyBits = 0; });

// ---------- audio ----------
function startAudio() {
  if (audioCtx || !soundOn) { if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    for (const x of Object.values(spectrums)) x.setSampleRate(audioCtx.sampleRate);
    audioGain = audioCtx.createGain();
    audioGain.gain.value = volume;
    audioGain.connect(audioCtx.destination);
    nextAudioTime = 0;
  } catch (e) { audioCtx = null; }
}
let audioGain = null, volume = 0.7;
function setVolume(v) {
  volume = v;
  if (audioGain) audioGain.gain.value = v;
}
function playAudio(samples) {
  if (!audioCtx || !soundOn || audioCtx.state !== 'running' || !samples.length) return;
  const now = audioCtx.currentTime;
  if (nextAudioTime < now + 0.02 || nextAudioTime > now + 0.3) nextAudioTime = now + 0.06;
  const buf = audioCtx.createBuffer(1, samples.length, audioCtx.sampleRate);
  buf.getChannelData(0).set(samples);
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  src.connect(audioGain);
  src.start(nextAudioTime);
  nextAudioTime += buf.duration;
}

// ---------- main loop ----------
function frame(now) {
  requestAnimationFrame(frame);
  if (!lastTime) lastTime = now;
  const dt = Math.min(now - lastTime, 100);
  lastTime = now;
  updateTapeStatus();
  if (paused || frozen) return;
  if (onQL()) { DeskQL.frame(dt); return; }   // the QL: its own machine, 50 pictures a second
  if (on81()) { // the ZX81: 50 pictures a second, made by the machine itself
    if (!Z().romLoaded) return;
    frameDebt += dt * 50 / 1000;
    let n = Math.min(Math.floor(frameDebt), turbo ? 40 : 4);
    frameDebt -= n;
    if (frameDebt > 4) frameDebt = 0;
    while (n-- > 0) { processKeyEvents(); Z().runFrame(); }
    if (enterCheck81 && Z().frames >= enterCheck81) { enterCheck81 = 0; lineRejected81(); }
    imageU32.set(Z().screen);
    ctx2d.putImageData(image, 0, 0);
    Desk81.sync(Z().keys);
    return;
  }
  if (!zx.romLoaded) return;
  const FPS = zx.cpuHz / zx.frameT;

  const fast = turbo || (settings.speed >= 1 && ((zx.tape && zx.tape.playing) || zx.saving));
  if (fast && settings.speed === 2 && !turbo && zx.tape && zx.tape.playing) {
    // INSTANT with a loader of its own (the ROM's are trapped): as many frames as fit, without sound
    // or pictures, until the tape stops; then one picture
    const end = performance.now() + 30;
    do { processKeyEvents(); zx.runFrame(true); } while (performance.now() < end && zx.tape && zx.tape.playing && !frozen);
    zx.renderScreen();
  } else if (fast) {
    const end = performance.now() + 12;
    do { processKeyEvents(); zx.runFrame(); } while (performance.now() < end);
  } else {
    frameDebt += dt * FPS / 1000;
    let n = Math.min(Math.floor(frameDebt), 4);
    frameDebt -= n;
    if (frameDebt > 4) frameDebt = 0;
    while (n-- > 0) { processKeyEvents(); playAudio(zx.runFrame()); }
  }
  imageU32.set(zx.screen);
  ctx2d.putImageData(image, 0, 0);
}
requestAnimationFrame(frame);

// ---------- files ----------
function extOf(name) { const m = /\.([^.]+)$/.exec(name); return m ? m[1].toLowerCase() : ''; }

// messages appear briefly on the TV picture
let osdTimer = 0;
function status(msg, isError) {
  if (onQL() && DeskQL.osd(msg, isError)) return;   // a message on the QL's monitor
  const el = $('osd');
  el.textContent = msg.toUpperCase();
  el.classList.toggle('error', !!isError);
  el.classList.add('show');
  clearTimeout(osdTimer);
  osdTimer = setTimeout(() => el.classList.remove('show'), isError ? 5000 : 2500);
}

function bootFast(in48) {
  // run the ROM start-up instantly so the auto-typed command is not lost; in48: a 128K in 48 BASIC
  if (in48) zx.boot48(); else zx.reset();
  for (let i = 0; i < (zx.is128 && !in48 ? 150 : 120); i++) zx.runFrame();
}
// AUTO LOAD: reset and load the tape. A tape in parts starts at the part for this model (48K or 128K version);
// on the 128K and +2 a tape for the 48K loads in 48 BASIC, as many 48K games need. machine: what the tape is for, if known
function autoLoad(tape, machine) {
  let part = -1;
  if (tape.parts.length) {
    part = tape.parts.findIndex(p => partMachine(p.name) === zx.machine);
    if (part < 0) part = tape.parts.findIndex(p => partMachine(p.name) !== (zx.is128 ? 48 : 128));
    if (part < 0) part = 0;
  }
  const forModel = (part >= 0 && partMachine(tape.parts[part].name)) || machine || partMachine(tape.name);
  const in48 = zx.is128 && forModel === 48;
  bootFast(in48);
  if (part > 0) tape.windTo(tape.parts[part].block);
  // 128K and +2: ENTER picks "Tape Loader" on the start-up menu; 48K (and 48 BASIC): LOAD "" ENTER (J, then SYMBOL SHIFT+P twice)
  if (zx.is128 && !in48) zx.typeKeys([{ keys: [K.ENTER] }]);
  else zx.typeKeys([{ keys: [K.J] }, { keys: [K.SYM, K.P] }, { keys: [K.SYM, K.P] }, { keys: [K.ENTER] }]);
  renderTapeBlocks();
  if (!zx.is128 && forModel === 128) status('This tape is for the 128K (channel 3 or 4)', true);
  else status(part >= 0 ? 'Loading: ' + tape.parts[part].name : in48 ? 'Loading in 48 BASIC' : 'Tape inserted');
}

// NEW LINE on the ZX81 and the line is still there: the ROM turned it down (a syntax error, shown with an inverse S).
// Usually it is a keyword typed letter by letter, which the ZX81 does not take: say so, once in a while.
let enterCheck81 = 0, rejectHintAt = -1e9;
function lineRejected81() {
  if (on80()) return; // the ZX80 leaves its edit line differently (and its keywords are on other keys)
  const e = Z().read(0x4014) | (Z().read(0x4015) << 8);
  let text = false;
  for (let a = e; a < e + 200; a++) { const c = Z().read(a); if (c === 0x76) break; if (c !== 0x7f) { text = true; break; } }
  if (!text || Z().frames < rejectHintAt + 50 * 30) return;
  rejectHintAt = Z().frames;
  status('Keywords are one key: P = PRINT', true);
}

// AUTO LOAD on the ZX81: reset and LOAD "" (J, SHIFT+P twice, NEWLINE); the ROM's LOAD takes the tape at once
function autoLoad81() {
  Z().reset();
  for (let i = 0; i < 150; i++) Z().runFrame();
  // ZX81: LOAD "" (J, SHIFT+P twice); the ZX80's LOAD (the W key) takes no name
  Z().typeKeys(on80() ? [{ keys: [K.W] }, { keys: [K.ENTER] }] : [{ keys: [K.J] }, { keys: [K.CAPS, K.P] }, { keys: [K.CAPS, K.P] }, { keys: [K.ENTER] }]);
}

// AUTO LOAD for a disk (the +3): reset and pick Loader on the start-up menu, which boots the disk in drive A
function autoLoadDisk() {
  bootFast(false);
  zx.typeKeys([{ keys: [K.ENTER] }]);
  status('Loading: ' + (zx.fdc.disk ? zx.fdc.disk.name.replace(/\.dsk$/i, '') : 'disk'));
}

// ---------- the +3's disk drive: drive A ----------
let diskItem = null; // the rack entry of the disk in the drive: what the computer writes is kept there
function insertDisk(name, bytes, rackItem) {
  const disk = new Disk(bytes, name);
  zx.fdc.insert(disk);
  diskItem = rackItem || null;
  showDisk();
  return disk;
}
function ejectDisk() {
  zx.fdc.eject(); diskItem = null;
  showDisk();
}
function showDisk() {
  const d = zx.fdc.disk;
  $('diskPanel').dataset.tip = d ? 'Drive A: ' + d.name.replace(/\.dsk$/i, '') + '. Click: take it out' : 'Drive A: no disk. Click: my disks';
}
zx.fdc.onWrite = disk => { if (diskItem && typeof keepDisk === 'function') keepDisk(diskItem, disk); };
// the panel is the drive (its slot, in the front edge, is not seen from above): a click takes the disk out, or with no
// disk in shows the disk rack's list
$('diskPanel').onclick = () => {
  if (zx.fdc.disk) { const n = zx.fdc.disk.name.replace(/\.dsk$/i, ''); ejectDisk(); status('Disk out: ' + n); }
  else if (typeof openTapesMenu === 'function') openTapesMenu(); else openFile();
};

// AUTO LOAD for a cartridge (the Interface 1): reset and RUN, which with no program loads "run" from Microdrive 1
function autoLoadCart() {
  bootFast(false);
  zx.typeKeys([{ keys: [K.R] }, { keys: [K.ENTER] }]);
  status('Loading: ' + (zx.if1.cart ? zx.if1.cart.name.replace(/\.mdr$/i, '') : 'cartridge'));
}

// ---------- the Microdrive: drive 1 ----------
let cartItem = null; // the rack entry of the cartridge in the Microdrive: what the computer writes is kept there
function insertCart(name, bytes, rackItem) {
  const cart = new Cartridge(bytes, name);
  zx.if1.insert(cart);
  cartItem = rackItem || null;
  showCart();
  return cart;
}
function ejectCart() { zx.if1.eject(); cartItem = null; showCart(); }
function showCart() {
  const c = zx.if1.cart, el = $('microdrive');
  el.classList.toggle('cartin', !!c);
  el.dataset.tip = c ? 'Microdrive 1: ' + c.name.replace(/\.mdr$/i, '') + '. Click: take it out' : 'Microdrive 1: no cartridge. Click: my cartridges';
}
zx.if1.onWrite = cart => { if (cartItem && typeof keepDisk === 'function') keepDisk(cartItem, cart); };
zx.if1.onMotor = on => $('microdrive').classList.toggle('busy', on);
$('microdrive').onclick = () => {
  if (zx.if1.cart) { const n = zx.if1.cart.name.replace(/\.mdr$/i, ''); ejectCart(); status('Cartridge out: ' + n); }
  else if (typeof openTapesMenu === 'function') openTapesMenu(); else openFile();
};

// switch model: the computer of that channel comes on the desk just as it was left (made, and started, the first time); `fresh`
// starts it again, for a file loaded into it. A Spectrum's keys, a joystick, a held tape button: all let go.
function setModel(m, fresh) {
  const was = model;
  model = MODELS[m] ? String(m) : '48';
  pressed.clear(); keyEvents.length = 0; for (const x of everyMachine()) x.keys.fill(0xff); zx.kempston = 0;
  frameDebt = 0;
  if (typeof frozen !== 'undefined' && frozen && screenMenu !== catalogue) { try { freeze(false); } catch (e) { /* no menu */ } } // a Multiface menu belongs to the machine it froze
  if (on81()) { if (fresh) Z().reset(); }
  else if (onQL()) { if (fresh) DeskQL.reset(); }
  else { zx = spectrumFor(model); if (fresh) zx.reset(); }
  showMachine();
  try { localStorage.setItem('zxModel', model); if (!offSpectrum()) localStorage.setItem('zxSpecModel', model); } catch (e) { /* storage unavailable */ }
}
// after a ROM or snapshot changed the hardware: the model follows it (a Spectrum+ stays a Spectrum+ on 48K hardware)
function followHardware() {
  if (offSpectrum() || MODELS[model].rom === zx.romSet) return;
  if (spectrums[model] === zx) delete spectrums[model];   // this machine became another model: it moves to that channel
  model = typeof zx.romSet === 'string' ? zx.romSet : zx.machine === 128 ? '128' : '48';
  spectrums[model] = zx;
  try { localStorage.setItem('zxModel', model); } catch (e) { /* storage unavailable */ }
}
function showMachine() {
  document.title = modelName();
  if (typeof catalogue !== 'undefined' && screenMenu === catalogue) catalogue.machineChanged(); // its list was for the machine before
  Desk81.topShelf();
  if (!onQL()) DeskQL.hide();
  if (onQL()) {   // the QL: its own desk (js/deskql.js), on its own channel
    Desk48.setOn(false);
    if (!Desk81.el.hidden) Desk81.hide();
    DeskQL.show();
    status('CH ' + channelOf(model) + '  ' + modelName());
    return;
  }
  if (typeof useShelf === 'function') useShelf(mediaKind());
  if (on81()) {
    Desk48.setOn(false);
    Desk81.show();
    if (typeof setManualBook === 'function') setManualBook(model);
    if (typeof tuneTo === 'function') tuneTo(channelOf(model));
    if (!Z().romLoaded) status('No ' + modelName() + ' ROM yet - open or drop it', true); else status('CH ' + channelOf(model) + '  ' + modelName());
    return;
  }
  if (!Desk81.el.hidden) Desk81.hide();
  zx.printer = ['48', 'plus', '128', 'if1'].includes(model); // these desks have the ZX Printer
  // the +3 takes disks: the tape comes out of the recorder (which leaves the desk) and the rack shows the disks
  if (noTapes() && zx.tape) { zx.tape = null; renderTapeBlocks(); }
  if (typeof useShelf === 'function') useShelf(mediaKind());
  if (typeof showKeyboard === 'function') showKeyboard(model);
  Desk48.setOn(['48', 'plus', '128', 'if1', 'plus2', 'plus3'].includes(model), model);
  if (typeof tuneTo === 'function') tuneTo(channelOf(model));
  if (typeof renderTapeBlocks === 'function') renderTapeBlocks();
  if (!zx.romLoaded) { $('romNote').hidden = false; status('No ' + zx.name + ' ROM yet - open or drop it.', true); }
  else { $('romNote').hidden = true; status('CH ' + channelOf(model) + '  ' + modelName()); }
}

// opts.machine: the model the file is for, when the catalogue or the rack knows it (48, 128 or 0);
// opts.rackItem: the rack entry it came from (a disk written to is kept there)
function loadFile(name, bytes, opts = {}) {
  const ext = extOf(name);
  try {
    // the ZX81's ROM (8192 bytes, starting D3 FD 01) and the ZX80's (4096, starting 21 FF 7F); dumps come padded or mirrored to a
    // bigger size too (16K images), so only the first bytes and the first 8K / 4K count, as long as the rest is a copy of it or blank
    const rom8x = (n, sig) => bytes.length >= n && sig.every((b, i) => bytes[i] === b) && bytes.length % n === 0
      && bytes.subarray(n).every((b, i) => b === bytes[i % n] || b === 0xff || b === 0);
    if (rom8x(8192, [0xd3, 0xfd, 0x01])) { // the ZX81's ROM
      zx81.loadROM(bytes.slice(0, 8192)); saveROM('zx81', bytes.slice(0, 8192)); setModel('zx81', true); status('ZX81 ROM loaded: ' + name);
      return;
    }
    if (rom8x(4096, [0x21, 0xff, 0x7f])) { // the ZX80's ROM
      zx80.loadROM(bytes.slice(0, 4096)); saveROM('zx80', bytes.slice(0, 4096)); setModel('zx80', true); status('ZX80 ROM loaded: ' + name);
      return;
    }
    if (on81() && (ext === 'rom' || ext === 'bin')) { // a ROM file, but not a ZX81's or ZX80's: it must not become a Spectrum ROM
      status('Not a ' + (on80() ? 'ZX80 ROM (4096 bytes, starts 21 FF 7F)' : 'ZX81 ROM (8192 bytes, starts D3 FD 01)') + ': ' + name + ' is ' + bytes.length + ' bytes', true);
      return false;
    }
    if (ext === 'o' || ext === '80') { // a ZX80 program: onto the ZX80's desk
      if (!on80()) setModel('zx80', true);
      if (!zx80.romLoaded) { status('Load the ZX80 ROM first.', true); return false; }
      zx80.insertTape(ZX81Tape.fromP(bytes, name));
      if (settings.autoLoad) { autoLoad81(); status('Loading: ' + name.replace(/\.[^.]+$/, '')); } else status('Tape in: LOAD (the W key, NEWLINE)');
      lastName = name; startAudio();
      return true;
    }
    if (ext === 'p' || ext === '81' || ext === 'p81') { // a ZX81 program: onto the ZX81's desk
      if (model !== 'zx81') setModel('zx81', true);
      if (!Z().romLoaded) { status('Load the ZX81 ROM first.', true); return false; }
      Z().insertTape(ext === 'p81' ? ZX81Tape.fromP81(bytes, name) : ZX81Tape.fromP(bytes, name));
      if (settings.autoLoad) { autoLoad81(); status('Loading: ' + name.replace(/\.[^.]+$/, '')); } else status('Tape in: LOAD "" (J, SHIFT+P twice, NEWLINE)');
      lastName = name; startAudio();
      return true;
    }
    if (ext === 'mdv') { // a QL Microdrive cartridge: onto the QL's desk, into a drive
      if (!onQL()) setModel('ql', true);
      return DeskQL.carts.openFile(name, bytes);
    }
    if (onQL() && ext === 'mdr') { status('That is a Spectrum cartridge (.mdr). The QL uses .mdv files.', true); return false; }
    if (offSpectrum() && ['tap', 'tzx', 'sna', 'z80', 'mdr'].includes(ext)) setModel(lastSpectrum(), true); // a Spectrum file: back to the Spectrum
    if (ext === 'rom' || ([8192, 16384, 32768, 65536].includes(bytes.length) && !['tap', 'tzx', 'sna', 'z80', 'dsk', 'mdr'].includes(ext))) {
      const m = zx.loadROM(bytes);
      for (const k of Object.keys(spectrums)) if (spectrums[k] !== zx) delete spectrums[k]; // the others start again, with the new ROM, when tuned
      saveROM(m, bytes);
      if (zx.romSet !== m) { zx.setMachine(m); followHardware(); } else zx.reset();
      showMachine();
      status('ROM loaded: ' + name);
      return;
    }
    if (ext === 'zxtapes') { const msg = loadBackup(bytes); status(msg.replace(/^!/, ''), msg.startsWith('!')); return false; } // a backup of the rack
    if (!zx.romLoaded) { status('Load the ' + zx.name + ' ROM first.', true); return; }
    if (ext === 'dsk' || (Disk.isDSK(bytes) && !['tap', 'tzx', 'sna', 'z80'].includes(ext))) { // a disk: the +3's drive A
      if (!onPlus3()) {
        if (!zx.roms.plus3) { status('Disks need the +3 ROM (channel 9)', true); return false; }
        setModel('plus3', true);
      }
      insertDisk(name, bytes, opts.rackItem);
      if (settings.autoLoad) autoLoadDisk(); else status('Disk in drive A');
      lastName = name; startAudio();
      return true;
    }
    if (ext === 'mdr' || (Cartridge.looksLikeMDR(bytes) && !['tap', 'tzx', 'sna', 'z80', 'dsk'].includes(ext))) { // a Microdrive cartridge
      if (!onMicrodrive()) {
        if (!zx.roms.if1 || !zx.roms[48]) { status('Cartridges need the Interface 1 ROM (channel 4)', true); return false; }
        setModel('if1', true);
      }
      insertCart(name, bytes, opts.rackItem);
      if (settings.autoLoad) autoLoadCart(); else status('Cartridge in Microdrive 1');
      lastName = name; startAudio();
      return true;
    }
    if ((ext === 'tap' || ext === 'tzx') && onPlus3()) { status('The +3 takes disks: tapes on channels 3, 6, 7 and 8', true); return false; }
    if ((ext === 'tap' || ext === 'tzx') && onMicrodrive()) { status('The Microdrive takes cartridges: tapes on channels 3, 6, 7 and 8', true); return false; }
    if (ext === 'tap' || ext === 'tzx') {
      const tape = ext === 'tap' ? Tape.fromTAP(bytes, name) : Tape.fromTZX(bytes, name);
      zx.insertTape(tape);
      renderTapeBlocks();
      if (settings.autoLoad) autoLoad(tape, opts.machine || 0);
      else status(tape.parts.length ? 'Tape inserted: ' + tape.parts.length + ' parts' : 'Tape inserted');
    } else if (ext === 'sna' || ext === 'z80') {
      const before = zx.romSet;
      if (ext === 'sna') zx.loadSNA(bytes); else zx.loadZ80(bytes);
      if (zx.romSet !== before) { followHardware(); showMachine(); }
      status('Snapshot loaded: ' + name + (zx.romSet !== before ? ' (switched to the ' + modelName() + ')' : ''));
    } else {
      status('Unknown file type: ' + name, true);
      return;
    }
    lastName = name;
  } catch (e) {
    status(e.message, true);
    return false;
  }
  startAudio();
  return true;
}

function readFile(file) {
  const fr = new FileReader();
  fr.onload = () => {
    const bytes = new Uint8Array(fr.result);
    if (loadFile(file.name, bytes) && /\.(tap|tzx|sna|z80|dsk|mdr|p|81|p81|o|80)$/i.test(file.name)) rackOffer({ name: file.name, bytes, source: 'file' });
  };
  fr.readAsArrayBuffer(file);
}

$('fileInput').addEventListener('change', e => { for (const f of e.target.files) readFile(f); e.target.value = ''; });
document.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drag'); });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drag'); });
document.addEventListener('drop', e => {
  e.preventDefault();
  document.body.classList.remove('drag');
  // ROMs first, so a ROM and a game can be dropped together
  const files = [...e.dataTransfer.files].sort((a, b) => (extOf(b.name) === 'rom') - (extOf(a.name) === 'rom'));
  for (const f of files) readFile(f);
});

// ROMs: remembered in this browser; otherwise from js/rom48.js / rom128.js / romplus2.js / romplus3.js (pages opened
// from disk can't fetch()) or from roms/48.rom / roms/128.rom / roms/plus2.rom / roms/plus3.rom / roms/if1.rom
// (romif1.js: the Interface 1's 8K ROM)
const ROM_SOURCES = { 48: { key: 'zx48rom', script: 'ZX48_ROM', file: 'roms/48.rom' },
  128: { key: 'zx128rom', script: 'ZX128_ROM', file: 'roms/128.rom' },
  plus2: { key: 'zxplus2rom', script: 'ZXPLUS2_ROM', file: 'roms/plus2.rom' },
  plus3: { key: 'zxplus3rom', script: 'ZXPLUS3_ROM', file: 'roms/plus3.rom' },
  if1: { key: 'zxif1rom', script: 'ZXIF1_ROM', file: 'roms/if1.rom' },
  zx81: { key: 'zx81rom', script: 'ZX81_ROM', file: 'roms/zx81.rom' },
  zx80: { key: 'zx80rom', script: 'ZX80_ROM', file: 'roms/zx80.rom' } };
const fromBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function saveROM(m, bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  try { localStorage.setItem(ROM_SOURCES[m].key, btoa(s)); } catch (e) { /* storage unavailable */ }
}
async function findROM(m) {
  const src = ROM_SOURCES[m];
  try { const s = localStorage.getItem(src.key); if (s) return fromBase64(s); } catch (e) { /* ignore */ }
  if (window[src.script]) return fromBase64(window[src.script]);
  try {
    const r = await fetch(src.file);
    if (r.ok) return new Uint8Array(await r.arrayBuffer());
  } catch (e) { /* file:// or missing */ }
  return null;
}
async function initROMs() {
  for (const m of [48, 128, 'plus2', 'plus3', 'if1']) {
    const bytes = await findROM(m);
    if (bytes) { zx.loadROM(bytes); saveROM(m, bytes); }
  }
  if (Timeline.first) Timeline.open();
  const rom81 = await findROM('zx81');
  if (rom81) { zx81.loadROM(rom81); saveROM('zx81', rom81); }
  const rom80 = await findROM('zx80');
  if (rom80) { zx80.loadROM(rom80); saveROM('zx80', rom80); }
  zx.reset();
  showMachine();
}
initROMs();

// ---------- controls: everything is a piece of hardware on the desk ----------
function reset() { frozen && freeze(false); if (on81()) Z().reset(); else if (onQL()) DeskQL.reset(); else zx.reset(); renderTapeBlocks(); startAudio(); lastTitle = ''; } // a fresh start: what you SAVE now goes on My programs
$('btnReset').onclick = reset;
// the snapshot of the machine as it is: .SNA, or on the +3 .Z80 (an .SNA cannot hold its port 0x1FFD)
const snapshotBytes = () => zx.isPlus3 ? zx.saveZ80() : zx.saveSNA();
const snapshotExt = () => zx.isPlus3 ? '.z80' : '.sna';
function saveSnapshot() {
  if (!zx.romLoaded) return;
  const blob = new Blob([snapshotBytes()], { type: 'application/octet-stream' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (lastName.replace(/\.[^.]+$/, '') || 'snapshot') + snapshotExt();
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const openFile = () => $('fileInput').click();
function fullScreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if ($('crt').requestFullscreen) $('crt').requestFullscreen();
}
$('btnZoom').onclick = fullScreen;
// full screen shows only the TV picture: the touch joystick goes in with it, and comes back out after
document.addEventListener('fullscreenchange', () => {
  const tj = $('touchJoy');
  if (document.fullscreenElement === $('crt')) $('crt').appendChild(tj); else document.body.insertBefore(tj, document.body.querySelector('script'));
});
canvas.addEventListener('dblclick', fullScreen);

// recorder: SPEED switch (normal / fast / instant) and AUTO LOAD
function setSpeed(n) { settings.speed = n; zx.fastLoad = n === 2; $('speed').dataset.pos = n; saveSettings(); }
// a click on a word picks that speed; on the knob it moves one step along; on the slot it jumps to the nearest position
$('speed').addEventListener('click', e => {
  const mark = e.target.closest('.marks [data-pos]'); // not #speed itself, which also carries data-pos
  if (mark) { setSpeed(+mark.dataset.pos); return; }
  if (e.target.closest('.sknob')) { setSpeed((settings.speed + 1) % 3); return; }
  const r = $('speed').querySelector('.slot').getBoundingClientRect();
  if (!r.width || !r.height) { setSpeed((settings.speed + 1) % 3); return; }
  // the recorder may be turned 90 degrees (phones in portrait): then the slot runs downwards
  const t = r.height > r.width ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
  setSpeed(Math.max(0, Math.min(2, Math.round(t * 2))));
});
function setAutoLoad(on) { settings.autoLoad = on; $('autoLoad').setAttribute('aria-pressed', on); saveSettings(); }
$('autoLoad').onclick = () => setAutoLoad(!settings.autoLoad);
setSpeed(settings.speed);
setAutoLoad(settings.autoLoad);

let tapePaused = false;
function playTape() { if (zx.tape) { tapePaused = false; zx.tape.held = false; zx.playTape(false); } startAudio(); }
$('btnPlay').onclick = playTape;
$('btnTapePause').onclick = () => {
  if (!zx.tape) return;
  if (zx.tape.playing) { zx.tape.playing = false; zx.tape.held = tapePaused = true; } else if (tapePaused) playTape();
};
$('btnFF').onclick = () => { if (zx.tape) zx.tape.skipBlock(); };
$('btnRewind').onclick = () => { setRec(false); if (zx.tape) { zx.tape.rewind(); tapePaused = false; } };
// STOP/EJECT: stops a playing tape; pressed again it ejects the tape and opens another
$('btnEject').onclick = () => {
  if (recArmed) { setRec(false); status('Recording stopped'); return; }
  if (zx.tape && (zx.tape.playing || tapePaused)) { zx.tape.playing = false; zx.tape.held = true; tapePaused = false; return; } // stays stopped until PLAY
  if (zx.tape) { zx.tape = null; renderTapeBlocks(); }
  openFile();
};
// the cassette door: shows the tape's contents, or with no tape in opens the software catalogue
$('door').onclick = () => { if (zx.tape) $('tapeBlocks').hidden = !$('tapeBlocks').hidden; else openCatalogue(); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('#door, #tapeBlocks')) $('tapeBlocks').hidden = true; });

// tape counter and the tape packs on the reels follow the tape position
let counterZero = 0, shownCount = -1, shownF = -1;
const tapeFraction = () => { const t = zx.tape; return t && t.pulses.length ? Math.min(1, t.pos / t.pulses.length) : 0; };
function updateCounter() {
  const f = tapeFraction();
  if (Math.abs(f - shownF) > .002) { $('deck').style.setProperty('--f', f.toFixed(3)); shownF = f; }
  const c = zx.tape ? (Math.floor(f * 999) - counterZero + 1000) % 1000 : 0;
  if (c === shownCount) return;
  shownCount = c;
  const d = String(c).padStart(3, '0');
  [...$('counter').children].forEach((el, i) => { el.textContent = d[i]; });
}
$('counterReset').onclick = () => { counterZero = Math.floor(tapeFraction() * 999); };

let shownBlock = -1, shownPlaying = null;
function renderTapeBlocks() {
  const list = $('tapeBlocks');
  list.innerHTML = '';
  list.hidden = true;
  shownBlock = -1; shownPlaying = null; counterZero = 0; tapePaused = false;
  if (!zx.tape) {
    $('tapeState').textContent = '';
    $('deck').classList.remove('loaded', 'playing');
    $('btnPlay').classList.remove('on');
    $('btnTapePause').classList.remove('on');
    return;
  }
  $('deck').classList.add('loaded');
  const head = document.createElement('li');
  head.className = 'head';
  head.textContent = zx.tape.name;
  list.appendChild(head);
  zx.tape.blocks.forEach((b, i) => {
    const part = zx.tape.parts.find(p => p.block === i);
    if (part) { // a part of the tape (48K or 128K version, a side): a heading that winds to it
      const h = document.createElement('li');
      h.className = 'part';
      h.textContent = part.name;
      h.onclick = () => { zx.tape.windTo(i); updateTapeStatus(); status('Wound to: ' + part.name); };
      list.appendChild(h);
    }
    const li = document.createElement('li');
    li.textContent = b.desc;
    li.dataset.block = i;
    li.onclick = () => { zx.tape.windTo(i); updateTapeStatus(); };
    list.appendChild(li);
  });
  updateTapeStatus();
}
function updateTapeStatus() {
  updateCounter();
  const t = zx.tape;
  if (!t) return;
  const state = t.playing + ':' + tapePaused + ':' + recArmed + ':' + !!zx.saving;
  if (t.blockIdx === shownBlock && state === shownPlaying) return;
  shownBlock = t.blockIdx; shownPlaying = state;
  const items = $('tapeBlocks').children;
  for (const li of items) if (li.dataset.block) li.classList.toggle('current', +li.dataset.block === t.blockIdx);
  const part = t.parts[t.partAt(t.blockIdx)];
  $('tapeState').textContent = (t.name.replace(/\.[^.]+$/, '') + (part ? ' - ' + part.name : '')).toUpperCase();
  $('btnPlay').classList.toggle('on', t.playing || tapePaused || recArmed);
  $('btnTapePause').classList.toggle('on', tapePaused);
  $('deck').classList.toggle('playing', t.playing || !!zx.saving);
  $('deck').classList.toggle('hear', soundOn && settings.speed === 0 && (t.playing || !!zx.saving)); // the speaker shakes with the tape's sound (heard at normal speed only)
}

// ---------- recording, as in 1982: press REC (REC and PLAY go down together), then let the computer SAVE ----------
// The recorder holds a tape of your own while it records: this game's saves tape, or My programs after a reset.
let recArmed = false, declineSaveUntil = 0, declineLoadUntil = 0;
function setRec(on) {
  recArmed = on;
  $('btnRec').classList.toggle('on', on);
  if (!on) $('btnPlay').classList.toggle('on', !!(zx.tape && (zx.tape.playing || tapePaused)));
  shownPlaying = null; // redraw the keys
}
function pressRec() {
  if (!zx.romLoaded) return;
  if (recArmed) { setRec(false); status('Recording stopped'); return; }
  const title = startRecording(); // tapes.js: puts the tape to record on into the recorder, wound to its end
  setRec(true);
  status('REC: ' + title);
  startAudio();
}
$('btnRec').onclick = pressRec;
zx81.onPrint = row => Desk81.print(row); // the ZX Printer's paper on the desk
zx.onPrint = row => Desk48.print(row);
// SAVE on the ZX81 (instant, through its ROM): the program goes onto the ZX81's tape rack as a .p file
zx81.onSave = prog => {
  const title = prog.name || 'Program';
  rackOffer({ title, name: title + '.p', bytes: prog.data.slice(), source: 'saved81' });
  status('Saved: ' + title);
};
// SAVE on the ZX80: no name, so it is called after the time it was saved
zx80.onSave = prog => {
  const d = new Date(), title = 'Program ' + d.toTimeString().slice(0, 5).replace(':', '.');
  rackOffer({ title, name: title + '.o', bytes: prog.data.slice(), source: 'saved81' });
  status('Saved: ' + title);
};
const headerName = b => b.length === 19 && b[0] === 0 ? String.fromCharCode(...b.subarray(2, 12)).trim() : '';
zx.onSave = cpu => {
  if (frozen) return zx.holdHere(cpu);
  if (noTapes()) return false; // SAVE "t:" on the +3 (or SAVE on the Microdrive machine): no recorder here, the ROM saves to nothing
  if (!recArmed) {
    if (zx.frames < declineSaveUntil) return zx.skipTapeRoutine(cpu, true); // "do not record": nothing goes on tape
    openScreenMenu(recordMenu); // REC is not pressed: ask, on the screen (works in full screen too)
    return zx.holdHere(cpu);
  }
  const block = zx.saveBlock(cpu);
  recordBlock(block); // tapes.js: onto the tape in the recorder, and the rack
  const name = headerName(block);
  status(name ? 'Recording: ' + name : 'Recorded ' + (block.length - 2) + ' bytes');
  if (zx.fastLoad) return zx.skipTapeRoutine(cpu, true); // INSTANT: done
  zx.saving = true; // NORMAL / FAST: the ROM saves in its own time, stripes and all
  return false;
};
// the computer wants to LOAD but there is nothing to load: the screen offers a tape (or to rewind this one)
const isTapeFile = t => t && /\.(tap|tzx)$/i.test(t.name);
zx.onNothingToLoad = cpu => {
  if (frozen) return zx.holdHere(cpu);
  if (noTapes()) return false; // no tapes on the +3 or the Microdrive machine
  if (zx.frames < declineLoadUntil || (!(zx.tape && zx.tape.blocks.length) && !tapes.some(isTapeFile))) return false;
  setRec(false);
  loadMenu.sel = 0;
  openScreenMenu(loadMenu);
  return zx.holdHere(cpu);
};
// a game's own loader waits at the end of the tape (a multi-load wanting a level, or the other side): the same offer,
// with the tape's parts; once declined it is not offered again until the tape moves
let endDeclined = null;
zx.onTapeEnd = () => {
  if (frozen || screenMenuOpen() || (zx.tape && endDeclined === zx.tape && zx.tape.atEnd)) return;
  setRec(false);
  loadMenu.sel = 0; loadMenu.atEnd = true;
  openScreenMenu(loadMenu);
};
const recordMenu = {
  sel: 0,
  draw(s) {
    const c = 3, w = 26, top = 7;
    s.bar(top, 2 + 8, c, w); s.print(c + 1, top, 'Datacorder', 7 + 8, 2 + 8);
    s.bar(top + 1, 7, c, w); s.print(c + 1, top + 1, 'The computer is saving,', 0);
    s.bar(top + 2, 7, c, w); s.print(c + 1, top + 2, 'but REC is not pressed.', 0);
    s.bar(top + 3, 7, c, w);
    ['REC   record it', 'BREAK do not record'].forEach((label, i) => {
      const paper = i === this.sel ? 5 + 8 : 7;
      s.bar(top + 4 + i, paper, c, w); s.print(c + 1, top + 4 + i, label, i ? 1 : 2, paper);
    });
    s.bar(top + 6, 7, c, w);
    s.bar(top + 7, 0, c, w); s.print(c + 1, top + 7, 'ENTER pick', 7, 0);
  },
  key(k) {
    if (k === 'UP' || k === 'DOWN') this.sel ^= 1;
    else if (k === 'ENTER') this.choose(this.sel);
    else if (k === 'BREAK' || k === 'CHAR:n' || k === 'CHAR:N') this.choose(1);
    else if (k === 'CHAR:r' || k === 'CHAR:R') this.choose(0);
  },
  click(col, row) { if (row === 11) this.choose(0); else if (row === 12) this.choose(1); },
  choose(i) {
    closeScreenMenu();
    if (i === 0) pressRec(); else { declineSaveUntil = zx.frames + 250; status('Not recorded'); }
    this.sel = 0;
  },
};
const loadMenu = {
  full: true, sel: 0, atEnd: false,
  // this tape: rewind, or wind to one of its parts; then the rack's tapes (this bank first), as many as fit
  items() {
    const list = [];
    if (zx.tape && zx.tape.blocks.length) {
      list.push({ act: 'rewind', label: 'Rewind: ' + zx.tape.name.replace(/\.[^.]+$/, '') });
      zx.tape.parts.forEach((p, i) => { if (p.block > 0) list.push({ act: 'part', part: i, label: 'Wind to: ' + p.name }); });
    }
    rackOrder().forEach(i => { if (isTapeFile(tapes[i]) && list.length < 16) list.push({ slot: i, label: slotName(i) + ' ' + tapes[i].title }); });
    return list;
  },
  draw(s) {
    s.bar(0, 0); s.print(1, 0, 'Datacorder', 7, 0); s.stripes(27, 0);
    s.print(1, 2, this.atEnd ? 'The tape has run out, but the' : 'The computer is waiting to', 0);
    s.print(1, 3, this.atEnd ? 'game wants more. Which part?' : 'LOAD. Which tape goes in?', 0);
    this.items().forEach((it, i) => {
      const paper = i === this.sel ? 5 + 8 : 7;
      s.bar(5 + i, paper); s.print(1, 5 + i, fit(it.label, 30), it.act ? 1 : 0, paper);
    });
    s.bar(23, 0); s.print(0, 23, 'ENTER put it in   BREAK wait', 7, 0);
  },
  key(k) {
    const n = this.items().length;
    if (k === 'UP') this.sel = (this.sel + n - 1) % n;
    else if (k === 'DOWN') this.sel = (this.sel + 1) % n;
    else if (k === 'ENTER') this.choose(this.sel);
    else if (k === 'BREAK') this.choose(-1);
    else if (/^CHAR:[1-8]$/.test(k)) { const i = this.items().findIndex(x => x.slot === rackBank * RACK_SIZE + +k.slice(5) - 1); if (i >= 0) this.choose(i); }
  },
  click(col, row) { const i = row - 5; if (i >= 0 && i < this.items().length) this.choose(i); },
  choose(i) {
    const it = this.items()[i];
    closeScreenMenu();
    if (!it) { // wait: the ROM listens for a tape, BREAK stops it; a game's loader just goes on waiting
      if (this.atEnd) endDeclined = zx.tape; else declineLoadUntil = zx.frames + 50;
      this.atEnd = false;
      return;
    }
    this.atEnd = false;
    if (it.act === 'rewind') { zx.tape.rewind(); renderTapeBlocks(); status('Rewound'); }
    else if (it.act === 'part') { const p = zx.tape.parts[it.part]; zx.tape.windTo(p.block); renderTapeBlocks(); status('Wound to: ' + p.name); }
    else insertRackTape(tapes[it.slot]); // tapes.js: in, rewound, without resetting the computer
  },
};

// Multiface One: the red button freezes the computer and shows its menu on the screen (screenmenu.js)
let frozen = false; // true while any menu is on the screen
function freeze(on) {
  if (on) { multifaceMenu.sel = 0; openScreenMenu(multifaceMenu); } else closeScreenMenu();
}
$('mfButton').onclick = () => { if (!frozen || screenMenu === multifaceMenu) freeze(!frozen); };
function mfAction(act) {
  if (act === 'turbo') { turbo = !turbo; return; }
  freeze(false);
  if (act === 'save') {
    saveSnapshot();
    if (zx.romLoaded) rackOffer({ title: (lastTitle || 'Snapshot') + ' (saved)', name: (lastName.replace(/\.[^.]+$/, '') || 'snapshot') + '-save' + snapshotExt(), bytes: snapshotBytes(), source: 'multiface' });
  }
  else if (act === 'load') openFile();
  else if (act === 'reset') reset();
}

// joystick: plugged in, the arrow keys and Left Alt (or the touch stick and FIRE) work it. Three kinds, as games asked for them:
// Kempston has its own port (31); Sinclair (Interface 2, player 1) and Cursor (Protek/AGF) press number keys
const JOY_TYPES = ['kempston', 'sinclair', 'cursor'];
const JOY_NAMES = { kempston: 'KEMPSTON', sinclair: 'SINCLAIR', cursor: 'CURSOR' };
const JOY_KEYS = { // joystick bit -> Spectrum key
  sinclair: { 1: '7', 2: '6', 4: '8', 8: '9', 16: '0' },
  cursor:   { 1: '8', 2: '5', 4: '6', 8: '7', 16: '0' },
};
let joyBits = 0; // from the PC keys or the touch stick: right 1, left 2, down 4, up 8, fire 16
let padBits = 0; // from a real joystick or gamepad
function setJoyBits(bits) {
  joyBits = bits;
  bits |= padBits;
  const map = JOY_KEYS[settings.joy];
  if (!map) { zx.kempston = settings.joy ? bits : 0; return; }
  for (const bit in map) {
    const code = 'joy:' + bit;
    if (bits & bit) { if (!pressed.has(code)) pressed.set(code, { keys: [K[map[bit]]], since: zx.frames }); }
    else pressed.delete(code);
  }
  applyMatrix();
}
function setJoy(type) {
  if (type === true) type = 'kempston'; // settings saved before there were three kinds
  if (!JOY_TYPES.includes(type)) type = false;
  padBits = 0; setJoyBits(0); // let go of everything with the old kind
  settings.joy = type;
  const j = $('joystick'), next = JOY_TYPES[JOY_TYPES.indexOf(type) + 1];
  j.classList.toggle('on', !!type);
  j.setAttribute('aria-pressed', !!type);
  j.querySelector('.jtype').textContent = type ? JOY_NAMES[type] : '';
  j.dataset.tip = (type ? 'Joystick: ' + JOY_NAMES[type] + '. Click: ' + (next ? JOY_NAMES[next] : 'unplug') : 'Joystick: plug in (Kempston)') + ' (F10)';
  showTouchJoy();
  saveSettings();
}
// each click: Kempston, Sinclair, Cursor, unplugged
function nextJoy() {
  const next = settings.joy ? JOY_TYPES[JOY_TYPES.indexOf(settings.joy) + 1] || false : 'kempston';
  setJoy(next);
  status(next ? 'JOYSTICK: ' + JOY_NAMES[next] : 'JOYSTICK OFF');
}

// the touch joystick: drag the stick (8 directions), hold FIRE; both at once with two thumbs
const touchScreen = matchMedia('(pointer: coarse)');
function showTouchJoy() { $('touchJoy').hidden = !(settings.joy && touchScreen.matches && !gamepadOn()); } // not with a real one

// a real joystick or gamepad (USB or Bluetooth): d-pad or left stick, any of the main buttons fires.
// It works as the kind chosen on the desk; the first touch of it plugs in a Kempston if none is plugged in.
const gamepads = () => { try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []); } catch (e) { return []; } };
const gamepadOn = () => gamepads().some(Boolean);
let padLoop = 0;
function pollGamepads() {
  padLoop = 0;
  let bits = 0;
  for (const g of gamepads()) {
    if (!g) continue;
    const b = i => g.buttons[i] && g.buttons[i].pressed, x = g.axes[0] || 0, y = g.axes[1] || 0;
    if (b(15) || x > .5) bits |= 1;
    if (b(14) || x < -.5) bits |= 2;
    if (b(13) || y > .5) bits |= 4;
    if (b(12) || y < -.5) bits |= 8;
    if ([0, 1, 2, 3, 4, 5, 6, 7].some(b)) bits |= 16;
  }
  if (bits && !settings.joy) { setJoy('kempston'); status('JOYSTICK: KEMPSTON'); }
  if (bits !== padBits) { padBits = bits; setJoyBits(joyBits); }
  if (gamepadOn()) padLoop = requestAnimationFrame(pollGamepads);
}
window.addEventListener('gamepadconnected', e => {
  status('GAMEPAD: ' + (e.gamepad.id.replace(/\s*\(.*$/, '') || 'connected').slice(0, 30).toUpperCase());
  showTouchJoy();
  if (!padLoop) padLoop = requestAnimationFrame(pollGamepads);
});
window.addEventListener('gamepaddisconnected', () => {
  if (!gamepadOn()) { padBits = 0; setJoyBits(joyBits); status('GAMEPAD UNPLUGGED'); }
  showTouchJoy();
});
touchScreen.addEventListener && touchScreen.addEventListener('change', showTouchJoy);
{
  const stick = $('touchJoy').querySelector('.tjstick'), knob = stick.firstElementChild, fire = $('touchJoy').querySelector('.tjfire');
  const move = e => {
    const r = stick.getBoundingClientRect(), half = r.width / 2;
    let dx = e.clientX - r.left - half, dy = e.clientY - r.top - half;
    const d = Math.hypot(dx, dy);
    let bits = 0;
    if (d > half * .25) { // outside the dead centre: cos 67.5 degrees splits the circle into 8 directions
      const nx = dx / d, ny = dy / d;
      if (nx > .38) bits |= 1; if (nx < -.38) bits |= 2; if (ny > .38) bits |= 4; if (ny < -.38) bits |= 8;
    }
    if (d > half) { dx *= half / d; dy *= half / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    setJoyBits((joyBits & 16) | bits);
  };
  let finger = null; // the touch that holds the stick
  const release = e => { if (e.pointerId !== finger) return; finger = null; knob.style.transform = ''; setJoyBits(joyBits & 16); };
  stick.addEventListener('pointerdown', e => { finger = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (_) {} move(e); e.preventDefault(); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === finger) move(e); });
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);
  const fireOff = () => { setJoyBits(joyBits & ~16); fire.classList.remove('down'); };
  fire.addEventListener('pointerdown', e => { try { fire.setPointerCapture(e.pointerId); } catch (_) {} setJoyBits(joyBits | 16); fire.classList.add('down'); e.preventDefault(); });
  fire.addEventListener('pointerup', fireOff);
  fire.addEventListener('pointercancel', fireOff);
  for (const el of [stick, fire]) el.addEventListener('contextmenu', e => e.preventDefault());
  $('touchJoy').querySelector('.tjoff').onclick = () => { setJoy(false); status('JOYSTICK OFF'); }; // the desk's joystick may be under FIRE
}
$('joystick').onclick = nextJoy;
setJoy(settings.joy);

canvas.addEventListener('click', startAudio);
document.addEventListener('pointerdown', startAudio, { once: true });

// ---------- shortcuts: the function keys, which the Spectrum never had, work the desk ----------
// [label for the manual, action]
const SHORTCUTS = {
  F1: ['The manual', () => { const m = document.getElementById('manual'); if (m.open) m.close(); else $('manualBook').click(); }],
  F2: ['Software catalogue', () => { if (screenMenu === catalogue) closeCatalogue(); else openCatalogue(); }],
  F3: ['Open a tape, disk, cartridge, snapshot or ROM', () => openFile()],
  F4: ['Multiface menu', () => $('mfButton').click()],
  F5: ['Tape REC (record) / STOP', () => pressRec()],
  F6: ['Tape PLAY / STOP', () => {
    if (!zx.tape) { status('No tape', true); return; }
    if (zx.tape.playing) { zx.tape.playing = false; zx.tape.held = true; tapePaused = false; status('Tape stopped'); } else { playTape(); status('Tape playing'); }
  }],
  F7: ['Rewind the tape', () => { $('btnRewind').click(); if (zx.tape) status('Tape rewound'); }],
  F8: ['Reset the computer', () => { reset(); status('Reset'); }],
  F9: ['Tape SPEED: normal, fast, instant', () => { setSpeed((settings.speed + 1) % 3); status('Speed: ' + ['normal', 'fast', 'instant'][settings.speed]); }],
  F10: ['Joystick: Kempston, Sinclair, Cursor, unplugged', () => $('joystick').click()],
  F11: ['Full screen', () => fullScreen()],
  F12: ['The timeline of Sinclair\'s computers', () => Timeline.open()],
  Pause: ['Pause (the POWER button)', () => $('btnPower').click()],
  NumpadAdd: ['Volume up', () => tvVolume(0.1)],
  NumpadSubtract: ['Volume down', () => tvVolume(-0.1)],
  NumpadMultiply: ['Sound off / on', () => tvMute()],
  NumpadDivide: ['Picture: colour, black & white, green screen', () => tvPicture()],
  // the same on keys every keyboard has (laptops without a number pad); in the catalogue PgUp/PgDn page the list
  PageUp: ['Volume up', () => (screenMenuOpen() ? menuKey('PGUP') : tvVolume(0.1))],
  PageDown: ['Volume down', () => (screenMenuOpen() ? menuKey('PGDN') : tvVolume(-0.1))],
  Home: ['Sound off / on', () => tvMute()],
  End: ['Picture: colour, black & white, green screen', () => tvPicture()],
};
// hover labels show the key, e.g. "Software catalogue (F2)"
for (const [id, key] of [['manualBook', 'F1'], ['rack', 'F2'], ['mfButton', 'F4'], ['btnEject', 'F3'], ['btnPlay', 'F6'], ['btnRec', 'F5'], ['btnRewind', 'F7'], ['btnReset', 'F8'], ['speed', 'F9'], ['btnZoom', 'F11'], ['btnPower', 'Pause']]) {
  const el = $(id);
  if (el && el.dataset.tip) el.dataset.tip += ' (' + key + ')';
}

// the installed app (and offline use): register the cache when served over http(s), not from disk
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
