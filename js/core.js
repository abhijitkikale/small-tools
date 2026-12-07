/* Small Tools - core: helpers, icons, store, registry, shared form builders */
(function () {
  'use strict';
  const ST = (window.ST = { tools: [], byId: {} });

  /* ---------- Categories (colour = tile background / icon colour) ---------- */
  ST.cats = {
    calc: { name: 'Calculate' },
    prod: { name: 'Time & chance' },
    text: { name: 'Text & codes' },
    conv: { name: 'Convert' },
    math: { name: 'Maths' },
    elec: { name: 'Electronics' },
    dir: { name: 'Direction & tilt' },
    mov: { name: 'Motion' },
    snd: { name: 'Sound' },
    where: { name: 'Location' },
    cam: { name: 'Camera & light' },
  };
  ST.catOrder = ['calc', 'math', 'elec', 'dir', 'mov', 'snd', 'where', 'cam', 'prod', 'text', 'conv'];

  /* ---------- Icons (24x24 stroke paths, drawn for this project) ---------- */
  const T = (x, y, size, s) =>
    `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" font-family="system-ui,sans-serif" fill="currentColor" stroke="none">${s}</text>`;
  ST.icons = {
    calc: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
    percent: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2"/><circle cx="17" cy="17" r="2"/>',
    bmi: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 10a5 4 0 0 1 8 0M12 10l2-2"/>',
    gst: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    tip: '<path d="M12 21v-7M12 14L6 8M12 14l6-6M6 4v4h4M18 4v4h-4"/>',
    discount: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1"/>',
    loan: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
    age: '<path d="M4 21h16M5 21v-7a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v7M12 13V9M12 5.5v.01"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    stopwatch: '<circle cx="12" cy="13" r="8"/><path d="M12 13V9M9 2h6M12 2v3"/>',
    hourglass: '<path d="M6 2h12M6 22h12M7 2v4a5 5 0 0 0 10 0V2M7 22v-4a5 5 0 0 1 10 0v4"/>',
    coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
    hash: '<path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16"/>',
    aa: T(2.5, 17, 14, 'Aa'),
    roman: T(3, 17, 14, 'IV'),
    digits: T(3, 16.5, 12, '123'),
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    convert: '<path d="M7 7h13M16 3l4 4-4 4M17 17H4M8 13l-4 4 4 4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    home: '<path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    sliders: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2.5"/><circle cx="9" cy="12" r="2.5"/><circle cx="17" cy="18" r="2.5"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>',
    star: '<path d="M12 3l2.8 6 6.2.8-4.5 4.4 1.2 6.8L12 17.8 6.3 21l1.2-6.8L3 9.8 9.2 9z"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
    ruler: '<rect x="2" y="7" width="20" height="10" rx="1.5"/><path d="M6 7v4M10 7v6M14 7v4M18 7v6"/>',
    pin: '<path d="M9 3h6l-1 6 3 3H7l3-3z"/><path d="M12 12v9"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    share: '<path d="M12 15V3M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>',
    graph: '<path d="M3 3v18h18"/><path d="M6 16c3-9 6-9 8-4s3 3 5-5"/>',
    matrix: '<path d="M8 4H5v16h3M16 4h3v16h-3"/><path d="M9 9h.01M15 9h.01M9 15h.01M15 15h.01"/>',
    quad: '<path d="M3 4c2 18 7 18 9 0M12 4c2 18 7 18 9 0" transform="translate(0 0) scale(1)"/><path d="M2 20h20"/>',
    perm: T(2, 17, 12, 'nPr'),
    comb: T(2, 17, 12, 'nCr'),
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    resistor: '<path d="M2 12h4l2-5 3 10 3-10 3 10 2-5h3"/>',
    led: '<path d="M8 5v14l9-7zM18 5v14"/><path d="M12 3l2-2M16 4l2-2"/>',
    cap: '<path d="M2 12h8M14 12h8M10 5v14M14 5v14"/>',
    coil: '<path d="M2 15h3a3 3 0 0 1 6 0 3 3 0 0 1 6 0h5"/><path d="M5 15a3 3 0 0 1 3-6M11 15a3 3 0 0 1 3-6M17 15a3 3 0 0 1 3-6" opacity=".0"/>',
    wire: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    where: { name: 'Location' },
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    level: '<rect x="2" y="8" width="20" height="8" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M7 8v3M17 8v3"/>',
    tilt: '<path d="M3 19h18M5 19l12-9"/><path d="M9 19a5 5 0 0 0-1-3"/>',
    motion: '<path d="M3 12h3l2-6 4 12 3-9 2 3h4"/>',
    steps: '<path d="M8 3c2 0 3 2 3 4s-1 3-3 3-3-1-3-3 1-4 3-4zM16 12c2 0 3 2 3 4s-1 5-3 5-3-1-3-3 1-6 3-6z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    pitch: '<path d="M3 12h2M7 7v10M11 4v16M15 8v8M19 10v4"/>',
    speed: '<path d="M4 18a9 9 0 1 1 16 0"/><path d="M12 14l4-5"/>',
    where: '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    torch: '<path d="M8 3h8l-1 6H9zM9 9l-1 12h8l-1-12M12 13v3"/>',
    swatch: '<circle cx="9" cy="9" r="5"/><circle cx="15" cy="9" r="5"/><circle cx="12" cy="15" r="5"/>',
    magnet: '<path d="M6 3v9a6 6 0 0 0 12 0V3h-4v9a2 2 0 0 1-4 0V3zM6 7h4M14 7h4"/>',
    toolbox: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V5h6v3M3 13h18M11 13v2h2v-2"/>',
  };
  ST.icon = (name, size) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', size || 24);
    s.setAttribute('height', size || 24);
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.9');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ST.icons[name] || '';
    return s;
  };

  /* ---------- DOM helper ---------- */
  const h = (ST.h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(2)) {
      if (c == null || c === false) continue;
      e.append(c.nodeType ? c : document.createTextNode(c));
    }
    return e;
  });

  /* ---------- Local storage ---------- */
  const KEY = 'smalltools.v1';
  let data = {};
  try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { data = {}; }
  if (!Array.isArray(data.fav)) data.fav = ['calculator', 'unit', 'stopwatch', 'password'];
  data.recent = Array.isArray(data.recent) ? data.recent : [];
  data.seen = data.seen || {};
  data.kv = data.kv || {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  ST.store = {
    data,
    save,
    isFav: (id) => data.fav.includes(id),
    toggleFav(id) {
      const i = data.fav.indexOf(id);
      if (i >= 0) data.fav.splice(i, 1); else data.fav.push(id);
      save();
      return i < 0;
    },
    pushRecent(id) {
      data.recent = [id, ...data.recent.filter((x) => x !== id)].slice(0, 8);
      save();
    },
  };

  /* ---------- Theme: auto follows the phone, light and dark override ---------- */
  ST.applyTheme = (pref) => {
    const root = document.documentElement;
    if (pref === 'light' || pref === 'dark') root.dataset.theme = pref; else delete root.dataset.theme;
    const dark = pref === 'dark' || (pref !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#121416' : '#e7e9e8');
  };

  /* ---------- Registry ---------- */
  ST.register = (t) => { ST.tools.push(t); ST.byId[t.id] = t; };

  /* ---------- Formatting / parsing / random ---------- */
  ST.fmt = (n, d) =>
    typeof n === 'number' && isFinite(n)
      ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: d == null ? 2 : d }).format(n)
      : '—';
  ST.sig = (n) => {
    if (!isFinite(n)) return '—';
    if (n === 0) return '0';
    const a = Math.abs(n);
    if (a >= 1e12 || a < 1e-4) return n.toExponential(4);
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 8 }).format(+n.toPrecision(10));
  };
  ST.num = (el) => { const v = parseFloat(el.value); return isNaN(v) ? NaN : v; };
  ST.pad = (n, w) => String(n).padStart(w || 2, '0');
  ST.todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${ST.pad(d.getMonth() + 1)}-${ST.pad(d.getDate())}`;
  };
  ST.parseDate = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  };
  ST.dstr = (d) =>
    d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  ST.randInt = (n) => {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] % n;
  };

  /* ---------- Toast + clipboard ---------- */
  let toastTimer = 0;
  ST.toast = (msg) => {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
  };
  ST.copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = h('textarea', { style: 'position:fixed;opacity:0' });
      ta.value = text;
      document.body.append(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e2) { /* ignore */ }
      ta.remove();
    }
    ST.toast('Copied');
  };

  /* ---------- Shared form builders ---------- */
  ST.input = (o) => {
    o = o || {};
    return h('input', {
      class: 'inp',
      type: o.type || 'text',
      inputmode: o.type === 'number' ? 'decimal' : o.inputmode,
      placeholder: o.placeholder || '',
      value: o.value == null ? null : o.value,
      min: o.min,
      max: o.max,
      step: o.type === 'number' ? 'any' : null,
      autocomplete: 'off',
    });
  };
  ST.field = (label, control, hint) => {
    const l = h('span', { class: 'field-l' }, label);
    const el = h('label', { class: 'field' }, l, control, hint ? h('span', { class: 'hint' }, hint) : null);
    el.lab = l;
    return el;
  };
  ST.select = (opts, value) => {
    const s = h('select', { class: 'inp' }, opts.map(([v, l]) => h('option', { value: v }, l)));
    s.value = value;
    return s;
  };
  ST.seg = (opts, val, on) => {
    const wrap = h('div', { class: 'seg', role: 'tablist' });
    const bs = opts.map(([v, l]) =>
      h('button', {
        type: 'button',
        role: 'tab',
        class: 'seg-b' + (v === val ? ' on' : ''),
        onclick: () => {
          val = v;
          bs.forEach((b, i) => b.classList.toggle('on', opts[i][0] === v));
          on(v);
        },
      }, l));
    wrap.append(...bs);
    return wrap;
  };
  ST.chips = (vals, cur, on, lab) => {
    const wrap = h('div', { class: 'chips' });
    const bs = vals.map((v) =>
      h('button', { type: 'button', class: 'chip', onclick: () => { wrap.set(v); on(v); } }, lab ? lab(v) : String(v)));
    wrap.set = (c) => bs.forEach((b, i) => b.classList.toggle('on', vals[i] === c));
    wrap.set(cur);
    wrap.append(...bs);
    return wrap;
  };
  ST.toggle = (label, checked, on) => {
    const cb = h('input', { type: 'checkbox' });
    cb.checked = !!checked;
    cb.addEventListener('change', () => on(cb.checked));
    const el = h('label', { class: 'toggle' }, h('span', {}, label), cb);
    el.cb = cb;
    return el;
  };
  ST.rows = (hero, list) => {
    const f = document.createDocumentFragment();
    if (hero) f.append(h('div', { class: 'hero' }, h('div', { class: 'hero-l' }, hero[0]), h('div', { class: 'hero-v' }, hero[1])));
    list.forEach(([l, v]) => f.append(h('div', { class: 'row' }, h('span', {}, l), h('b', {}, v))));
    return f;
  };
  ST.ref = (title, items, note) => {
    const rowsEl = items.map(([dot, label, val]) => h('div', { class: 'row ref-row' }, h('span', {}, dot ? h('i', { class: 'dot', style: 'background:' + dot }) : null, label), h('b', {}, val)));
    const el = h('div', { class: 'ref stack' }, h('div', { class: 'h2' }, title), h('div', { class: 'card ref-card' }, ...rowsEl), note ? h('p', { class: 'note' }, note) : null);
    el.mark = (i) => rowsEl.forEach((r, j) => r.classList.toggle('on', j === i));
    return el;
  };
  ST.live = (els, fn) => { els.forEach((e) => e.addEventListener('input', fn)); fn(); };
  ST.btn = (label, onclick, cls) => h('button', { type: 'button', class: 'btn ' + (cls || ''), onclick }, label);
})();
