// The QL's Microdrive cartridges: what is in the two drives, and the cartridges you keep (in this browser's IndexedDB, so they work
// offline). A small panel on the QL desk (click the cartridge rack): drive 1 and drive 2 with Eject, the cartridges you keep with
// Insert / Download / Delete, a new blank cartridge, and a file of your own (.mdv). What the QL writes to a cartridge is kept a moment
// later, as it would be on the real tape. The drives and the tape are js/qlmdv.js.
'use strict';

const QLCarts = (() => {
  const Cart = QLMdv.Cart;
  const DB = 'zeddesk-ql', STORE = 'carts';
  let host = null, getQL = null, say = () => {}, db = null;
  const items = [];                 // kept cartridges: { id, title, name, bytes, added }
  const inDrive = [null, null];     // the item in drive 1 and drive 2
  const carts = new Map();          // item -> the Cart object the drives use (its bytes change as the QL writes)
  let panel = null, saveTimer = 0, fast = true;
  try { fast = localStorage.getItem('zxQLFast') !== '0'; } catch (e) { /* default */ }

  // ---- storage ----
  function openDB() {
    if (db || !window.indexedDB) return Promise.resolve(db);
    return new Promise(res => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      r.onsuccess = () => { db = r.result; res(db); };
      r.onerror = () => res(null);
    });
  }
  function put(item) {
    return openDB().then(d => { if (!d) return; return new Promise(res => {
      const t = d.transaction(STORE, 'readwrite'), rec = { title: item.title, name: item.name, bytes: item.bytes, added: item.added };
      if (item.id !== undefined) rec.id = item.id;
      const r = t.objectStore(STORE).put(rec);
      r.onsuccess = () => { item.id = r.result; };
      t.oncomplete = t.onerror = () => res();
    }); });
  }
  function del(item) {
    return openDB().then(d => { if (d && item.id !== undefined) d.transaction(STORE, 'readwrite').objectStore(STORE).delete(item.id); });
  }
  function loadAll() {
    return openDB().then(d => { if (!d) return; return new Promise(res => {
      const r = d.transaction(STORE).objectStore(STORE).getAll();
      r.onsuccess = () => { for (const x of r.result) if (x.bytes && x.bytes.length === QLMdv.SIZE) items.push({ id: x.id, title: x.title, name: x.name, bytes: x.bytes, added: x.added }); res(); };
      r.onerror = () => res();
    }); });
  }

  // ---- the drives ----
  function paint() { // the cartridges poking into the drawn drives
    document.querySelectorAll('#deskql .mdvc').forEach(g => { g.style.display = inDrive[+g.dataset.d] ? '' : 'none'; });
  }
  function remember() { paint(); try { localStorage.setItem('zxQLDrives', JSON.stringify(inDrive.map(i => i && i.id !== undefined ? i.id : null))); } catch (e) { /* private mode */ } }
  function flush() { // keep what the QL wrote (the tape's bytes are copied: a stored record is never changed behind IndexedDB's back)
    clearTimeout(saveTimer); saveTimer = 0;
    for (let d = 0; d < 2; d++) {
      const it = inDrive[d], c = it && carts.get(it);
      if (it && c && c.dirty) { it.bytes = c.bytes.slice(); c.dirty = false; put(it); }
    }
  }
  function attach() {
    const ql = getQL();
    ql.mdv.onChange = () => { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 1000); };
  }
  function insert(item, d) {
    const ql = getQL();
    for (let k = 0; k < 2; k++) if (inDrive[k] === item) eject(k, true);
    if (inDrive[d]) eject(d, true);
    let c = carts.get(item);
    if (!c) { c = new Cart(item.bytes.slice(), item.name); carts.set(item, c); }
    inDrive[d] = item;
    ql.mdv.insert(d, c);
    remember(); render();
    say('Drive ' + (d + 1) + ': ' + item.title);
  }
  function eject(d, quiet) {
    const it = inDrive[d]; if (!it) return;
    flush();
    getQL().mdv.eject(d);
    carts.delete(it); inDrive[d] = null;
    remember(); render();
    if (!quiet) say('Drive ' + (d + 1) + ' empty');
  }

  // ---- the cartridges you keep ----
  function add(name, bytes) {
    const c = Cart.fromFile(name, bytes);
    if (!c) { say('That is not a QL cartridge (a .mdv file of ' + QLMdv.SIZE.toLocaleString('en') + ' bytes)', true); return null; }
    const item = { title: name.replace(/\.[^.]+$/, ''), name, bytes: c.bytes, added: Date.now() };
    items.push(item); put(item); render();
    return item;
  }
  // a file of your own (.mdv): kept, and put into the first empty drive (drive 1 when both are full)
  function openFile(name, bytes) {
    const item = add(name, bytes); if (!item) return false;
    insert(item, inDrive[0] && !inDrive[1] ? 1 : 0);
    return true;
  }
  function blank() {
    const n = items.filter(x => x.blank).length + 1, label = 'CART' + n;
    const item = { title: 'My cartridge ' + n, name: 'My cartridge ' + n + '.mdv', bytes: Cart.blank(label).bytes, added: Date.now(), blank: true };
    items.push(item); put(item);
    insert(item, inDrive[0] && !inDrive[1] ? 1 : 0);
    say('A new cartridge, named ' + label + ': FORMAT is not needed');
  }
  function download(item) {
    flush();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([item.bytes], { type: 'application/octet-stream' }));
    a.download = item.name.replace(/\.[^.]+$/, '') + '.mdv';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function remove(item) {
    for (let d = 0; d < 2; d++) if (inDrive[d] === item) eject(d, true);
    items.splice(items.indexOf(item), 1); del(item); render();
  }

  // ---- games to try: Dilwyn Jones's "Freeware vDrive Images" on the archive.org copy of his QL pages. (ZXDB lists QL titles, but every
  // QL file in it sits under /zxdb/, which a web page cannot download.) Each was started here and runs under Minerva. ----
  const GAMES_URL = 'https://archive.org/download/SinclairQLHomepage/vdrive/Freeware%20vDrive%20Images/';
  const GAMES = [
    { title: 'Games Cartridge (menu of five games)', file: 'QLGames.mdv', start: 'LRUN mdv1_boot' },
    { title: 'Metropolis (Frogger)', file: 'Metropol.MDV', start: 'LRUN mdv1_met_boot' },
    { title: 'Cosmic (Medic Datasystems)', file: 'MCosmic.MDV', start: 'LRUN mdv1_cos_boot' },
    { title: 'Treasure (Medic Datasystems)', file: 'MTreasur.MDV', start: 'LRUN mdv1_treasure_boot' },
    { title: 'Packman', file: 'MCrunch.MDV', start: 'LRUN mdv1_Packman_boot' },
  ];
  async function getGame(g) {
    const name = g.file.replace(/\.mdv$/i, '') + '.mdv';
    const kept = items.find(x => x.name === name && x.game);
    if (kept) { insert(kept, inDrive[0] && !inDrive[1] ? 1 : 0); say('Type ' + g.start); return; }
    say('Fetching ' + g.title + ' from archive.org...');
    try {
      const r = await fetch(GAMES_URL + g.file);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const c = Cart.fromFile(name, new Uint8Array(await r.arrayBuffer()));
      if (!c) throw new Error('not a cartridge');
      const item = { title: g.title.replace(/ \(.*/, ''), name, bytes: c.bytes, added: Date.now(), game: true };
      items.push(item); put(item);
      insert(item, inDrive[0] && !inDrive[1] ? 1 : 0);
      say('In the drive. Type ' + g.start + ' (SuperBASIC, F1 or F2 first)');
    } catch (e) { say('Could not fetch it: ' + e.message + ' (offline?)', true); }
  }

  // ---- the panel ----
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function render() {
    if (!panel || panel.hidden) return;
    const drive = d => {
      const it = inDrive[d];
      return `<div class="qcrow"><b>Drive ${d + 1}</b> <span class="qcname">${it ? esc(it.title) : '(empty)'}</span>${it ? `<button data-a="eject" data-d="${d}">Eject</button>` : ''}</div>`;
    };
    const list = items.length ? items.map((it, i) => `<div class="qcrow"><span class="qcname">${esc(it.title)}</span>
        <button data-a="in" data-i="${i}" data-d="0">Drive 1</button><button data-a="in" data-i="${i}" data-d="1">Drive 2</button><button data-a="dl" data-i="${i}" title="Save it as a .mdv file">Save as file</button><button data-a="rm" data-i="${i}" title="Remove it from this browser">Delete</button></div>`).join('')
      : '<div class="qcrow qcnone">No cartridges kept yet</div>';
    panel.innerHTML = `<div class="qchead">Microdrive cartridges <button data-a="close" aria-label="Close">&times;</button></div>${drive(0)}${drive(1)}
      <div class="qctitle">My cartridges <span>(kept in this browser)</span></div>${list}
      <div class="qctitle">Games to try <span>(free, fetched from archive.org)</span></div>${GAMES.map((g, i) => `<div class="qcrow"><span class="qcname">${esc(g.title)}</span><code>${esc(g.start)}</code><button data-a="game" data-i="${i}">Get</button></div>`).join('')}
      <div class="qcfoot"><button data-a="new">New blank cartridge</button><button data-a="open">Open a .mdv file</button></div>
      <label class="qcfast"><input type="checkbox" data-a="fast"${fast ? ' checked' : ''}> Fast loading (the tape runs faster while a drive works)</label>
      <div class="qcnote">On the QL: <code>DIR mdv1_</code>, <code>LOAD mdv1_name</code>, <code>SAVE mdv1_name</code>. A cartridge with a file called <code>boot</code> starts by itself with F1 or F2.</div>`;
  }
  function open() { panel.hidden = false; render(); }
  function close() { if (panel) panel.hidden = true; }
  function toggle() { if (panel.hidden) open(); else close(); }

  function init(el, ql, status, openDialog) {
    host = el; getQL = ql; say = status;
    panel = document.createElement('div');
    panel.className = 'qcarts'; panel.hidden = true;
    el.appendChild(panel);
    panel.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const a = b.dataset.a, it = a === 'game' ? null : items[+b.dataset.i], d = +b.dataset.d;
      if (a === 'close') close();
      else if (a === 'eject') eject(d);
      else if (a === 'in') insert(it, d);
      else if (a === 'dl') download(it);
      else if (a === 'rm') { if (b.dataset.sure) remove(it); else { b.dataset.sure = 1; b.textContent = 'Sure?'; } }
      else if (a === 'game') getGame(GAMES[+b.dataset.i]);
      else if (a === 'new') blank();
      else if (a === 'open') openDialog();
    });
    panel.addEventListener('change', e => { if (e.target.dataset.a === 'fast') { fast = e.target.checked; try { localStorage.setItem('zxQLFast', fast ? '1' : '0'); } catch (x) { /* private mode */ } } });
    panel.addEventListener('pointerdown', e => e.stopPropagation());
    attach();
    // what was in the drives last time
    loadAll().then(() => {
      let ids = []; try { ids = JSON.parse(localStorage.getItem('zxQLDrives') || '[]'); } catch (e) { /* none */ }
      ids.forEach((id, d) => { const it = items.find(x => x.id === id); if (it && d < 2) insert(it, d); });
      render();
    });
    addEventListener('beforeunload', flush);
  }
  return { init, get fast() { return fast; }, open, close, toggle, openFile, flush, get items() { return items; } };
})();
