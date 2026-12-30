// Dragging the things on a desk (the Spectrum desks, desk48.js, and the ZX80/ZX81 desk, desk81.js).
// - A thing is picked up by its body (the mouse does not pick it up by a key, a knob or a button; a finger can, with a
//   long press) and a short press is still a click.
// - Nothing may lie on another thing: let go on empty desk and it goes to the nearest free place; let go on another
//   thing and the two swap places if both fit (else it springs back).
// - Each machine remembers its places per window shape (pc / phone upright / phone sideways) in localStorage; the
//   automatic layout is the default, and "PUT BACK" (a sign beside the shelf's own) brings it back.
// Each desk gives a list of items { id, els (what moves), boxEls (what the item covers: default els), inset (fractions
// of its box that are only drawing: l, t, r, b) } and the script runs its own layout again for "put back".
'use strict';

const Drag = (() => {
  const GAP = 2;
  // ---- geometry (pure; boxes are { l, t, r, b }) ----
  const W = r => r.r - r.l, H = r => r.b - r.t, cx = r => (r.l + r.r) / 2, cy = r => (r.t + r.b) / 2;
  const hit = (a, b, gap = GAP) => a.l < b.r + gap && a.r > b.l - gap && a.t < b.b + gap && a.b > b.t - gap;
  const inside = (r, bd) => r.l >= bd.l - 1 && r.t >= bd.t - 1 && r.r <= bd.r + 1 && r.b <= bd.b + 1;
  const free = (r, others, bd) => inside(r, bd) && !others.some(o => hit(r, o));
  const at = (r, x, y) => ({ l: x - W(r) / 2, t: y - H(r) / 2, r: x + W(r) / 2, b: y + H(r) / 2 });
  // the free place nearest to a box wanted at (x, y) (its top-left), inside bd; null when there is none
  function nearestFree(w, h, x, y, others, bd) {
    const cl = (px, py) => [Math.min(Math.max(px, bd.l), bd.r - w), Math.min(Math.max(py, bd.t), bd.b - h)];
    const ok = (px, py) => !others.some(o => hit({ l: px, t: py, r: px + w, b: py + h }, o));
    [x, y] = cl(x, y);
    if (ok(x, y)) return { x, y };
    const xs = [x], ys = [y];
    for (const o of others) { xs.push(o.l - GAP - w, o.r + GAP); ys.push(o.t - GAP - h, o.b + GAP); }
    let best = null;
    for (const px of xs) for (const py of ys) {
      const [qx, qy] = cl(px, py);
      if (!ok(qx, qy)) continue;
      const d = (qx - x) ** 2 + (qy - y) ** 2;
      if (!best || d < best.d) best = { x: qx, y: qy, d };
    }
    return best && { x: best.x, y: best.y };
  }
  // the swap of a and b: they stand at the two ends of the space they use together (a where b's end was), or, failing that,
  // each on the other's centre; { na, nb } the new boxes, or null when they do not fit with the others
  function swapPlan(a, b, others, bd) {
    const U = { l: Math.min(a.l, b.l), t: Math.min(a.t, b.t), r: Math.max(a.r, b.r), b: Math.max(a.b, b.b) };
    const horiz = Math.abs(cx(a) - cx(b)) / W(U) > Math.abs(cy(a) - cy(b)) / H(U);
    let uni;
    if (horiz) {
      const aL = cx(a) < cx(b), lvl = Math.abs(a.b - b.b) < 24;
      const y = r => lvl ? { t: U.b - H(r), b: U.b } : { t: cy(r) - H(r) / 2, b: cy(r) + H(r) / 2 };
      uni = [{ l: aL ? U.r - W(a) : U.l, r: aL ? U.r : U.l + W(a), ...y(a) }, { l: aL ? U.l : U.r - W(b), r: aL ? U.l + W(b) : U.r, ...y(b) }];
    } else {
      const aT = cy(a) < cy(b);
      uni = [{ t: aT ? U.b - H(a) : U.t, b: aT ? U.b : U.t + H(a), l: cx(a) - W(a) / 2, r: cx(a) + W(a) / 2 },
        { t: aT ? U.t : U.b - H(b), b: aT ? U.t + H(b) : U.b, l: cx(b) - W(b) / 2, r: cx(b) + W(b) / 2 }];
    }
    for (const [na, nb] of [uni, [at(a, cx(b), cy(b)), at(b, cx(a), cy(a))]]) {
      if (free(na, others, bd) && free(nb, others, bd) && !hit(na, nb)) return { na, nb };
    }
    return null;
  }

  // ---- the dragging ----
  const CTL = 'button, a, input, select, textarea, .key, .key128, .knob, .k81, .chan, .pk81, .kq, .qcarts, [data-ctl]';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function create(cfg) {
    // cfg: host (the element the things are placed in), items() -> [item], key() -> storage key suffix, top() -> px the
    // shelf takes, zoomed() -> bool, active() -> bool (the desk is showing), relayout() -> run the automatic layout
    const host = cfg.host, store = () => 'zxDesk:' + cfg.key();
    const sign = document.createElement('button');
    sign.className = 'dskback'; sign.textContent = 'PUT BACK'; sign.hidden = true; sign.dataset.tip = 'Put everything back where it was';
    document.body.appendChild(sign);
    let st = null, ghosts = [], skipClick = false;
    const scale = () => host.getBoundingClientRect().width / (host.offsetWidth || 1) || 1;
    const hostR = () => host.getBoundingClientRect();
    const shown = e => e && e.isConnected && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
    const live = () => cfg.items().filter(it => it.els.some(shown));
    // an item's box in the host's coordinates (screen pixels)
    function boxOf(it) {
      const o = hostR(); let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
      for (const e of (it.boxEls || it.els).filter(shown)) { const a = e.getBoundingClientRect(); l = Math.min(l, a.left); t = Math.min(t, a.top); r = Math.max(r, a.right); b = Math.max(b, a.bottom); }
      if (l > r) return null;
      const f = it.inset || [0, 0, 0, 0], w = r - l, h = b - t;
      return { l: l - o.left + f[0] * w, t: t - o.top + f[1] * h, r: r - o.left - f[2] * w, b: b - o.top - f[3] * h };
    }
    const bounds = () => { const o = hostR(); return { l: 0, t: (cfg.top() || 0) * scale(), r: o.width, b: o.height }; };
    const px = (e, p) => parseFloat(e.style[p]) || 0;
    // ---- storage ----
    const read = () => { try { return JSON.parse(localStorage.getItem(store())); } catch (e) { return null; } };
    const write = v => { try { if (v) localStorage.setItem(store(), JSON.stringify(v)); else localStorage.removeItem(store()); } catch (e) { /* storage unavailable */ } };
    const saveAll = () => {
      const o = {}, w = host.offsetWidth, h = host.offsetHeight;
      for (const it of live()) it.els.forEach((e, i) => { if (e.style.left) o[it.id + '#' + i] = [px(e, 'left') / w, px(e, 'top') / h]; });
      write(o); updateSign();
    };
    function updateSign() {
      const custom = cfg.active() && !!read() && !cfg.zoomed();
      sign.hidden = !custom;
      if (!custom) return;
      const s = [...document.querySelectorAll('.tlsign')].find(e => e.offsetWidth > 0), r = s && s.getBoundingClientRect();
      if (r) Object.assign(sign.style, { left: r.left - sign.offsetWidth - 8 + 'px', top: r.top + (r.height - sign.offsetHeight) / 2 + 'px', right: 'auto' });
      else Object.assign(sign.style, { left: 'auto', right: '12px', top: '10px' });
    }
    // after an automatic layout: put the remembered places on top of it (only when they all fit; else the automatic one stays)
    function apply() {
      if (st || cfg.zoomed() || !cfg.active()) { updateSign(); return; }
      const saved = read();
      if (!saved) { updateSign(); return; }
      const its = live(), w = host.offsetWidth, h = host.offsetHeight, auto = [];
      for (const it of its) for (const [i, e] of it.els.entries()) {
        const p = saved[it.id + '#' + i];
        if (!p) continue;
        auto.push([e, e.style.left, e.style.top]);
        e.style.left = p[0] * w + 'px'; e.style.top = p[1] * h + 'px';
      }
      const boxes = its.map(boxOf), bd = bounds();
      const ok = boxes.every((b, i) => b && inside(b, bd) && boxes.every((c, j) => j <= i || !c || !hit(b, c)));
      if (!ok) { for (const [e, l, t] of auto) { e.style.left = l; e.style.top = t; } write(null); }
      updateSign();
    }
    sign.onclick = () => { write(null); sign.hidden = true; cfg.relayout(); };

    // ---- ghosts: the blue frame on the thing it would swap with, green dashes where things would go, red when no room ----
    const ghost = (r, cls, txt) => {
      const g = document.createElement('div'), s = scale();
      g.className = 'dskgh ' + cls;
      Object.assign(g.style, { left: r.l / s + 'px', top: r.t / s + 'px', width: W(r) / s + 'px', height: H(r) / s + 'px' });
      if (txt) g.textContent = txt;
      host.appendChild(g); ghosts.push(g);
    };
    const clearGhosts = () => { while (ghosts.length) ghosts.pop().remove(); };
    const move = (it, dx, dy) => {   // by dx, dy screen pixels
      const s = scale();
      it.els.forEach((e, i) => { e.style.left = st.start[i][0] + dx / s + 'px'; e.style.top = st.start[i][1] + dy / s + 'px'; });
    };
    const shift = (it, dl, dt) => {  // from where it is now, by dl, dt screen pixels
      const s = scale();
      for (const e of it.els) { e.style.left = px(e, 'left') + dl / s + 'px'; e.style.top = px(e, 'top') + dt / s + 'px'; }
    };
    const slide = (its, on) => { for (const it of its) for (const e of it.els) e.style.transition = on && !reduce.matches ? 'left .3s ease, top .3s ease' : ''; };

    // ---- pointer ----
    function begin(e) {
      if (e.button || st || cfg.zoomed() || !cfg.active()) return;
      const its = live(), o = hostR(), x = e.clientX - o.left, y = e.clientY - o.top;
      const it = its.find(i => i.els.some(el => el.contains(e.target)));
      if (!it) return;
      const b = boxOf(it);
      if (!b || x < b.l || x > b.r || y < b.t || y > b.b) return;       // on the item's own element but not on the thing itself
      const ctl = e.target.closest(CTL), onCtl = ctl && !it.els.includes(ctl) && (it.els.some(el => el.contains(ctl)));
      if (onCtl && e.pointerType === 'mouse') return;
      st = { id: e.pointerId, it, its, x0: e.clientX, y0: e.clientY, box: b, go: false, touch: e.pointerType !== 'mouse', onCtl,
        start: it.els.map(el => [px(el, 'left'), px(el, 'top')]), others: null, tgt: null, plan: null, want: null };
      // a long press picks it up, keys and all; not on a SHIFT key, which a finger holds down while the other hand types
      if (st.touch && onCtl && !e.target.closest('.k81[data-k="CAPS"], .key.shift')) st.timer = setTimeout(() => { if (st && !st.go) lift(); }, 450);
    }
    function lift() {
      st.go = true; st.others = st.its.filter(i => i !== st.it).map(i => ({ it: i, box: boxOf(i) })).filter(o => o.box);
      for (const e of st.it.els) e.classList.add('dskdrag');
      try { host.setPointerCapture(st.id); } catch (err) { /* the pointer is gone */ }
      if (navigator.vibrate && st.touch) navigator.vibrate(8);
    }
    function drag(e) {
      if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x0, dy = e.clientY - st.y0;
      if (!st.go) {
        if (Math.hypot(dx, dy) < (st.touch ? 10 : 6)) return;
        if (st.onCtl && st.touch) { clearTimeout(st.timer); st = null; return; }   // a swipe from a key is not a drag
        clearTimeout(st.timer); lift();
      }
      e.preventDefault();
      move(st.it, dx, dy);
      clearGhosts();
      const o = hostR(), x = e.clientX - o.left, y = e.clientY - o.top, bd = bounds();
      const tgt = st.others.find(q => x > q.box.l && x < q.box.r && y > q.box.t && y < q.box.b);
      st.tgt = tgt || null; st.plan = null; st.want = null;
      if (tgt) {
        const plan = swapPlan(st.box, tgt.box, st.others.filter(q => q !== tgt).map(q => q.box), bd);
        st.plan = plan;
        ghost(tgt.box, plan ? 't' : 'r', plan ? '' : 'NO ROOM');
        if (plan) { ghost(plan.na, 'g'); ghost(plan.nb, 'g'); } else ghost(st.box, 'rd');
      } else {
        const w = W(st.box), h = H(st.box), f = nearestFree(w, h, st.box.l + dx, st.box.t + dy, st.others.map(q => q.box), bd);
        st.want = f;
        if (f && (Math.abs(f.x - st.box.l - dx) > 3 || Math.abs(f.y - st.box.t - dy) > 3)) ghost({ l: f.x, t: f.y, r: f.x + w, b: f.y + h }, 'g');
      }
    }
    function drop(e) {
      if (!st || e.pointerId !== st.id) return;
      clearTimeout(st.timer);
      const s0 = st; st = null;
      if (!s0.go) return;
      skipClick = true; setTimeout(() => { skipClick = false; }, 0);
      clearGhosts();
      for (const el of s0.it.els) el.classList.remove('dskdrag');
      try { host.releasePointerCapture(s0.id); } catch (err) { /* already released */ }
      const all = [s0.it, ...(s0.tgt ? [s0.tgt.it] : [])];
      slide(all, true); setTimeout(() => slide(all, false), 400);
      const home = () => s0.it.els.forEach((el, i) => { el.style.left = s0.start[i][0] + 'px'; el.style.top = s0.start[i][1] + 'px'; });
      const dx = e.clientX - s0.x0, dy = e.clientY - s0.y0;
      st = s0;                                           // shift() and move() read the start places
      if (s0.tgt) {
        if (s0.plan) {
          home();
          shift(s0.it, s0.plan.na.l - s0.box.l, s0.plan.na.t - s0.box.t);
          shift(s0.tgt.it, s0.plan.nb.l - s0.tgt.box.l, s0.plan.nb.t - s0.tgt.box.t);
        } else home();
      } else if (s0.want) move(s0.it, s0.want.x - s0.box.l, s0.want.y - s0.box.t); else home();
      const moved = s0.it.els.some((el, i) => Math.abs(px(el, 'left') - s0.start[i][0]) > 1 || Math.abs(px(el, 'top') - s0.start[i][1]) > 1);
      st = null;
      if (moved) saveAll();
    }
    host.addEventListener('pointerdown', begin);
    addEventListener('pointermove', drag, { passive: false });
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', e => { if (st && e.pointerId === st.id) { clearTimeout(st.timer); const s0 = st; st = null; clearGhosts(); s0.it.els.forEach((el, i) => { el.classList.remove('dskdrag'); el.style.left = s0.start[i][0] + 'px'; el.style.top = s0.start[i][1] + 'px'; }); } });
    addEventListener('click', e => { if (skipClick) { e.stopPropagation(); e.preventDefault(); skipClick = false; } }, true);
    addEventListener('resize', () => requestAnimationFrame(updateSign));
    host.addEventListener('contextmenu', e => { if (st && st.go) e.preventDefault(); });
    return { apply, update: updateSign, get dragging() { return !!(st && st.go); } };
  }
  const api = { create, geom: { hit, free, nearestFree, swapPlan, inside } };
  if (typeof module !== 'undefined') module.exports = api;
  return api;
})();
