/* Small Tools - shared pieces: currency, Share and Save buttons, sheets, tables, donut chart, length inputs, E-series */
(function () {
  'use strict';
  const { h, input, field, num } = ST;
  const kv = ST.store.data.kv;

  /* ---------- Extra icons ---------- */
  Object.assign(ST.icons, {
    flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>',
    piggy: '<path d="M4 12a7 6 0 0 1 12-4h3v3l-1 1 1 3h-2l-1 2h-3l-1-1H9l-1 1H5l-1-3z"/><path d="M15 10h.01"/>',
    cart: '<path d="M3 4h3l2 11h10l2-8H7"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
    area: '<path d="M4 4v16h16z"/><path d="M8 12v.01M8 16v.01M12 16v.01"/>',
    table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    wave: '<path d="M2 12c3-8 5-8 7 0s4 8 7 0 4-6 6-3"/>',
    atom: '<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>',
    fx: T('fx'),
  });
  function T() { return '<text x="2" y="17" font-size="13" font-weight="700" font-family="system-ui,sans-serif" fill="currentColor" stroke="none">f(x)</text>'; }
  ST.icons.fx = T();

  /* ---------- Currency (one choice in More, used by every money tool) ---------- */
  ST.currencies = [
    ['INR', 'en-IN', 'Indian rupee'], ['USD', 'en-US', 'US dollar'], ['EUR', 'de-DE', 'Euro'], ['GBP', 'en-GB', 'British pound'],
    ['JPY', 'ja-JP', 'Japanese yen'], ['AUD', 'en-AU', 'Australian dollar'], ['CAD', 'en-CA', 'Canadian dollar'], ['CHF', 'de-CH', 'Swiss franc'],
    ['CNY', 'zh-CN', 'Chinese yuan'], ['AED', 'en-AE', 'UAE dirham'], ['SAR', 'en-SA', 'Saudi riyal'], ['QAR', 'en-QA', 'Qatari riyal'],
    ['KWD', 'en-KW', 'Kuwaiti dinar'], ['SGD', 'en-SG', 'Singapore dollar'], ['NZD', 'en-NZ', 'New Zealand dollar'], ['ZAR', 'en-ZA', 'South African rand'],
    ['BRL', 'pt-BR', 'Brazilian real'], ['MXN', 'es-MX', 'Mexican peso'], ['KRW', 'ko-KR', 'South Korean won'], ['TRY', 'tr-TR', 'Turkish lira'],
    ['SEK', 'sv-SE', 'Swedish krona'], ['NOK', 'nb-NO', 'Norwegian krone'], ['DKK', 'da-DK', 'Danish krone'], ['PLN', 'pl-PL', 'Polish zloty'],
    ['THB', 'th-TH', 'Thai baht'], ['MYR', 'ms-MY', 'Malaysian ringgit'], ['IDR', 'id-ID', 'Indonesian rupiah'], ['PHP', 'en-PH', 'Philippine peso'],
    ['PKR', 'en-PK', 'Pakistani rupee'], ['BDT', 'bn-BD', 'Bangladeshi taka'], ['LKR', 'en-LK', 'Sri Lankan rupee'], ['NPR', 'ne-NP', 'Nepalese rupee'],
    ['EGP', 'ar-EG', 'Egyptian pound'], ['NGN', 'en-NG', 'Nigerian naira'], ['KES', 'en-KE', 'Kenyan shilling'], ['ILS', 'he-IL', 'Israeli shekel'],
    ['RUB', 'ru-RU', 'Russian rouble'], ['HKD', 'en-HK', 'Hong Kong dollar'], ['CZK', 'cs-CZ', 'Czech koruna'], ['HUF', 'hu-HU', 'Hungarian forint'],
  ];
  const byRegion = { IN: 'INR', US: 'USD', GB: 'GBP', AU: 'AUD', CA: 'CAD', JP: 'JPY', CN: 'CNY', CH: 'CHF', AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', SG: 'SGD', NZ: 'NZD', ZA: 'ZAR', BR: 'BRL', MX: 'MXN', KR: 'KRW', TR: 'TRY', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', TH: 'THB', MY: 'MYR', ID: 'IDR', PH: 'PHP', PK: 'PKR', BD: 'BDT', LK: 'LKR', NP: 'NPR', EG: 'EGP', NG: 'NGN', KE: 'KES', IL: 'ILS', RU: 'RUB', HK: 'HKD', CZ: 'CZK', HU: 'HUF' };
  const euro = 'DE FR IT ES NL BE AT IE PT FI GR LU SK SI EE LV LT MT CY HR'.split(' ');
  ST.currencyCode = () => {
    if (kv.cur && ST.currencies.some((c) => c[0] === kv.cur)) return kv.cur;
    const m = /-([A-Za-z]{2})\b/.exec(navigator.language || '');
    const r = m ? m[1].toUpperCase() : '';
    return byRegion[r] || (euro.includes(r) ? 'EUR' : 'USD');
  };
  ST.setCurrency = (c) => { kv.cur = c; ST.store.save(); };
  const curInfo = () => ST.currencies.find((c) => c[0] === ST.currencyCode()) || ST.currencies[1];
  ST.sym = () => {
    try {
      const p = new Intl.NumberFormat(curInfo()[1], { style: 'currency', currency: curInfo()[0], currencyDisplay: 'narrowSymbol' }).formatToParts(1).find((x) => x.type === 'currency');
      return p ? p.value : curInfo()[0];
    } catch (e) { return curInfo()[0]; }
  };
  ST.money = (n, dec) => {
    if (!isFinite(n)) return '—';
    try {
      const o = { style: 'currency', currency: curInfo()[0], currencyDisplay: 'narrowSymbol' };
      if (dec != null) { o.minimumFractionDigits = dec; o.maximumFractionDigits = dec; }
      return new Intl.NumberFormat(curInfo()[1], o).format(n);
    } catch (e) { return ST.sym() + ' ' + n.toFixed(dec == null ? 2 : dec); }
  };
  ST.plain = (n, dec) => new Intl.NumberFormat(curInfo()[1], { maximumFractionDigits: dec == null ? 0 : dec, minimumFractionDigits: dec == null ? 0 : dec }).format(n);
  ST.sigfmt = (n) => (isFinite(n) ? (Math.abs(n) >= 1e15 ? n.toExponential(6) : new Intl.NumberFormat('en-IN', { maximumSignificantDigits: 10 }).format(n)) : '—');

  /* ---------- Sheet (same look as the how-to sheet) ---------- */
  ST.sheet = (title, node) => {
    const host = document.getElementById('sheet-host');
    const close = () => { host.replaceChildren(); document.removeEventListener('keydown', esc); };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    host.replaceChildren(
      h('div', { class: 'backdrop', onclick: close }),
      h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'grab' }),
        h('div', { class: 'sh-head' }, h('h2', {}, title), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: close }, ST.icon('close', 24))),
        node));
    document.addEventListener('keydown', esc);
    return close;
  };

  /* ---------- Share and Save under a result ---------- */
  ST.saved = () => (Array.isArray(kv.saved) ? kv.saved : (kv.saved = []));
  ST.actions = (tool, getText) => {
    const share = h('button', { type: 'button', class: 'btn ghost', onclick: async () => {
      const t = getText(); if (!t) return;
      if (navigator.share) { try { await navigator.share({ title: 'Small Tools: ' + tool, text: t }); } catch (e) { /* cancelled */ } } else ST.copy(t);
    } }, 'Share');
    const save = h('button', { type: 'button', class: 'btn ghost', onclick: () => {
      const t = getText(); if (!t) return;
      ST.saved().unshift({ tool, text: t, at: Date.now() }); kv.saved = ST.saved().slice(0, 60); ST.store.save(); ST.toast('Saved. Find it in More.');
    } }, 'Save');
    const el = h('div', { class: 'btns' }, share, save);
    el.enable = (on) => { share.disabled = save.disabled = !on; };
    el.enable(false);
    return el;
  };
  ST.csv = (name, rowsArr) => {
    const text = rowsArr.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  /* ---------- Table and donut ---------- */
  ST.table = (head, body, opts) => {
    const t = h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, head.map((c) => h('th', {}, c)))),
      h('tbody', {}, body.map((r) => (r.group ? h('tr', { class: 'grp' }, h('td', { colspan: head.length }, r.group)) : h('tr', {}, r.map((c) => h('td', {}, c)))))));
    return h('div', { class: 'tbl-wrap' }, t);
  };
  ST.donut = (parts, size) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('width', size || 110); svg.setAttribute('height', size || 110); svg.setAttribute('aria-hidden', 'true');
    const tot = parts.reduce((a, p) => a + Math.max(0, p.v), 0) || 1;
    const C = 2 * Math.PI * 38; let off = 0;
    parts.forEach((p) => {
      const len = (Math.max(0, p.v) / tot) * C;
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', 50); c.setAttribute('cy', 50); c.setAttribute('r', 38); c.setAttribute('fill', 'none');
      c.setAttribute('stroke', p.color); c.setAttribute('stroke-width', 16);
      c.setAttribute('stroke-dasharray', `${len} ${C - len}`); c.setAttribute('stroke-dashoffset', -off);
      c.setAttribute('transform', 'rotate(-90 50 50)');
      svg.append(c); off += len;
    });
    return svg;
  };
  ST.legendRow = (color, label, value) => h('div', { class: 'row' }, h('span', {}, h('i', { class: 'dot', style: 'background:' + color }), label), h('b', {}, value));

  /* ---------- Length inputs that follow one shared unit: ft + in, m or cm ---------- */
  ST.dimGroup = (initial, onChange) => {
    let u = initial; const list = [];
    return {
      get unit() { return u; },
      set(v) { u = v; list.forEach((d) => d.paint()); if (onChange) onChange(); },
      make(label) {
        const m = input({ type: 'number', placeholder: '0' }), ft = input({ type: 'number', placeholder: '0' }), inch = input({ type: 'number', placeholder: '0' });
        const single = field(label, m);
        const pair = h('div', { class: 'grid2' }, field(label + ' (ft)', ft), field('(in)', inch));
        const d = {
          el: h('div', {}, single, pair), inputs: [m, ft, inch],
          paint() { single.classList.toggle('hidden', u === 'ftin'); pair.classList.toggle('hidden', u !== 'ftin'); single.lab.textContent = label + ' (' + u + ')'; },
          get() {
            if (u === 'ftin') { const a = num(ft), b = num(inch); return isNaN(a) && isNaN(b) ? NaN : ((a || 0) * 12 + (b || 0)) * 0.0254; }
            const v = num(m); return isNaN(v) ? NaN : u === 'cm' ? v / 100 : v;
          },
        };
        d.paint(); list.push(d); return d;
      },
    };
  };

  /* ---------- Standard resistor series (E12, E24, E96) ---------- */
  ST.E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
  ST.E24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
  ST.E96 = [1.00, 1.02, 1.05, 1.07, 1.10, 1.13, 1.15, 1.18, 1.21, 1.24, 1.27, 1.30, 1.33, 1.37, 1.40, 1.43, 1.47, 1.50, 1.54, 1.58, 1.62, 1.65, 1.69, 1.74, 1.78, 1.82, 1.87, 1.91, 1.96, 2.00, 2.05, 2.10, 2.15, 2.21, 2.26, 2.32, 2.37, 2.43, 2.49, 2.55, 2.61, 2.67, 2.74, 2.80, 2.87, 2.94, 3.01, 3.09, 3.16, 3.24, 3.32, 3.40, 3.48, 3.57, 3.65, 3.74, 3.83, 3.92, 4.02, 4.12, 4.22, 4.32, 4.42, 4.53, 4.64, 4.75, 4.87, 4.99, 5.11, 5.23, 5.36, 5.49, 5.62, 5.76, 5.90, 6.04, 6.19, 6.34, 6.49, 6.65, 6.81, 6.98, 7.15, 7.32, 7.50, 7.68, 7.87, 8.06, 8.25, 8.45, 8.66, 8.87, 9.09, 9.31, 9.53, 9.76];
  ST.series = { E12: ST.E12, E24: ST.E24, E96: ST.E96 };
  // nearest standard value to v; dir: 0 nearest, 1 at or above, -1 at or below
  ST.stdValue = (v, name, dir) => {
    if (!(v > 0)) return NaN;
    const s = ST.series[name] || ST.E24; const dec = Math.floor(Math.log10(v)); let best = null;
    for (let d = dec - 1; d <= dec + 1; d++) for (const m of s) {
      const c = +(m * 10 ** d).toPrecision(6);
      if (dir === 1 && c < v * 0.999999) continue;
      if (dir === -1 && c > v * 1.000001) continue;
      const dist = Math.abs(Math.log(c / v));
      if (!best || dist < best.dist) best = { c, dist };
    }
    return best ? best.c : NaN;
  };
})();
