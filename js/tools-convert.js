/* Small Tools - converters: Unit Converter, Roman Numerals, Number to Words, Unix Timestamp */
(function () {
  'use strict';
  const { h, fmt, sig, num, field, input, select, seg, register, copy, btn, toggle, pad } = ST;

  /* ---------- Unit converter ---------- */
  const U = {
    length: { name: 'Length', base: 'm', u: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 } },
    weight: { name: 'Weight', base: 'kg', u: { mg: 1e-6, g: 0.001, kg: 1, t: 1000, oz: 0.028349523125, lb: 0.45359237, st: 6.35029318 } },
    volume: { name: 'Volume', base: 'L', u: { mL: 0.001, L: 1, tsp: 0.00492892159375, tbsp: 0.01478676478125, 'fl oz': 0.0295735295625, cup: 0.2365882365, pint: 0.473176473, 'gal (US)': 3.785411784 } },
    area: { name: 'Area', base: 'm²', u: { 'cm²': 1e-4, 'm²': 1, ha: 1e4, 'km²': 1e6, 'in²': 6.4516e-4, 'ft²': 0.09290304, 'yd²': 0.83612736, acre: 4046.8564224 } },
    speed: { name: 'Speed', base: 'm/s', u: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knot: 1852 / 3600, 'ft/s': 0.3048 } },
    temp: { name: 'Temperature', u: { '°C': 0, '°F': 0, K: 0 } },
  };
  const toC = { '°C': (v) => v, '°F': (v) => ((v - 32) * 5) / 9, K: (v) => v - 273.15 };
  const fromC = { '°C': (v) => v, '°F': (v) => (v * 9) / 5 + 32, K: (v) => v + 273.15 };
  function convert(cat, v, from, to) {
    if (cat === 'temp') return fromC[to](toC[from](v));
    const t = U[cat].u;
    return (v * t[from]) / t[to];
  }

  register({
    id: 'unit', desc: 'Length, weight, volume, area, speed, temperature', name: 'Converter', cat: 'conv', icon: 'convert', keywords: 'unit length weight temperature volume area speed metric imperial',
    how: {
      steps: [
        'Pick a category such as Length, Weight or Temperature.',
        'Enter a value and choose the units to convert from and to.',
        'Use the swap button to reverse the units. All other units are listed below.',
      ],
      tip: 'Very large or very small answers switch to scientific notation (like 1.2e-5).',
    },
    render(root) {
      let cat = 'length';
      const val = input({ type: 'number', placeholder: '1', value: 1 });
      const from = select([], ''), to = select([], '');
      const out = h('div', { class: 'card' });
      function fill() {
        const names = Object.keys(U[cat].u);
        [from, to].forEach((s) => s.replaceChildren(...names.map((n) => h('option', { value: n }, n))));
        from.value = names[Math.min(2, names.length - 1)];
        to.value = names[cat === 'temp' ? 1 : Math.min(3, names.length - 1)];
      }
      function update() {
        const v = num(val);
        if (isNaN(v)) { out.replaceChildren(h('p', { class: 'empty' }, 'Enter a value to convert.')); return; }
        const r = convert(cat, v, from.value, to.value);
        out.replaceChildren(
          ST.rows([`${sig(v)} ${from.value} =`, `${sig(r)} ${to.value}`], []),
          ...Object.keys(U[cat].u).filter((n) => n !== from.value).map((n) => h('div', { class: 'row' }, h('span', {}, n), h('b', {}, sig(convert(cat, v, from.value, n))))));
      }
      const swap = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Swap units', onclick: () => { const t = from.value; from.value = to.value; to.value = t; update(); } }, ST.icon('convert', 22));
      root.append(
        seg(Object.keys(U).map((k) => [k, U[k].name]), cat, (c) => { cat = c; fill(); update(); }),
        field('Value', val),
        h('div', { style: 'display:grid;grid-template-columns:1fr 44px 1fr;gap:6px;align-items:end' }, field('From', from), swap, field('To', to)),
        out);
      fill();
      ST.live([val, from, to], update);
      from.addEventListener('change', update); to.addEventListener('change', update);
    },
  });

  /* ---------- Roman numerals ---------- */
  const RT = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  const toRoman = (n) => { let s = ''; for (const [v, r] of RT) while (n >= v) { s += r; n -= v; } return s; };
  const fromRoman = (s) => {
    const map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    let n = 0;
    for (let i = 0; i < s.length; i++) { const a = map[s[i]], b = map[s[i + 1]] || 0; n += a < b ? -a : a; }
    return toRoman(n) === s ? n : NaN;
  };

  register({
    id: 'roman', desc: 'Numbers and Roman numerals, both ways', name: 'Roman Numerals', cat: 'conv', icon: 'roman', keywords: 'roman numeral convert',
    how: {
      steps: [
        'Type a number from 1 to 3999 to see it in Roman numerals.',
        'Or type a Roman numeral such as XIV to see the number.',
        'Each box updates the other as you type.',
      ],
      tip: 'Only correctly written numerals are accepted, so IIII is not valid but IV is.',
    },
    render(root) {
      const n = input({ type: 'number', placeholder: '2025' });
      const r = h('input', { class: 'inp', type: 'text', placeholder: 'MMXXV', autocapitalize: 'characters', autocomplete: 'off' });
      const msg = h('p', { class: 'empty' }, ' ');
      n.addEventListener('input', () => {
        const v = num(n);
        if (isNaN(v)) { r.value = ''; msg.textContent = ' '; return; }
        if (!Number.isInteger(v) || v < 1 || v > 3999) { r.value = ''; msg.textContent = 'Use a whole number from 1 to 3999.'; return; }
        r.value = toRoman(v); msg.textContent = ' ';
      });
      r.addEventListener('input', () => {
        const s = r.value.toUpperCase().replace(/\s/g, '');
        if (!s) { n.value = ''; msg.textContent = ' '; return; }
        const v = /^[IVXLCDM]+$/.test(s) ? fromRoman(s) : NaN;
        if (isNaN(v)) { n.value = ''; msg.textContent = 'That is not a valid Roman numeral.'; return; }
        n.value = v; msg.textContent = ' ';
      });
      root.append(field('Number', n), field('Roman numeral', r), msg,
        h('div', { class: 'card' }, ST.rows(null, [['I = 1', 'V = 5'], ['X = 10', 'L = 50'], ['C = 100', 'D = 500'], ['M = 1000', '']].map(([a, b]) => [a, b]))));
    },
  });

  /* ---------- Number to words ---------- */
  const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const b100 = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''));
  const b1000 = (n) => { const a = Math.floor(n / 100), r = n % 100; return (a ? ONES[a] + ' hundred' + (r ? ' ' : '') : '') + (r ? b100(r) : ''); };
  function wordsIntl(n) {
    if (n === 0) return 'zero';
    const sc = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion'];
    const parts = []; let i = 0;
    while (n > 0) { const c = n % 1000; if (c) parts.unshift(b1000(c) + (sc[i] ? ' ' + sc[i] : '')); n = Math.floor(n / 1000); i++; }
    return parts.join(' ');
  }
  function wordsIndian(n) {
    if (n === 0) return 'zero';
    const sc = ['thousand', 'lakh', 'crore', 'arab', 'kharab', 'neel'];
    const first = n % 1000; n = Math.floor(n / 1000);
    const parts = []; let i = 0;
    while (n > 0) { const c = n % 100; if (c) parts.unshift(b100(c) + ' ' + sc[i]); n = Math.floor(n / 100); i++; }
    if (first) parts.push(b1000(first));
    return parts.join(' ');
  }

  register({
    id: 'numwords', desc: 'Spell out a number, cheque style', name: 'Number to Words', cat: 'conv', icon: 'digits', keywords: 'spell cheque check amount lakh crore million words',
    how: {
      steps: [
        'Type a number. Commas and spaces are fine.',
        'Choose the Indian system (lakh, crore) or the International system (million, billion).',
        'Turn on cheque style to write the amount in rupees and paise.',
      ],
      tip: 'Works up to 15 digits. Decimals are read digit by digit, or as paise in cheque style.',
    },
    render(root) {
      let sys = 'in', cheque = false;
      const inp = input({ type: 'text', inputmode: 'decimal', placeholder: '1,25,000.50' });
      const out = h('div', { class: 'card' });
      function update() {
        const raw = inp.value.replace(/[,\s]/g, '');
        const m = /^(-?)(\d*)(?:\.(\d*))?$/.exec(raw);
        if (!raw) { out.replaceChildren(h('p', { class: 'empty' }, 'Type a number to see it in words.')); return; }
        if (!m || (!m[2] && !m[3])) { out.replaceChildren(h('p', { class: 'empty' }, 'That is not a number.')); return; }
        const ip = (m[2] || '0').replace(/^0+(?=\d)/, '');
        if (ip.length > 15) { out.replaceChildren(h('p', { class: 'empty' }, 'Too large. Use 15 digits or fewer.')); return; }
        const n = Number(ip), f = sys === 'in' ? wordsIndian : wordsIntl;
        let text;
        if (cheque) {
          const paise = Number(((m[3] || '') + '00').slice(0, 2));
          text = (m[1] ? 'Minus ' : '') + 'Rupees ' + f(n) + (paise ? ' and ' + f(paise) + ' paise' : '') + ' only';
        } else {
          text = (m[1] ? 'minus ' : '') + f(n) + (m[3] ? ' point ' + [...m[3]].map((d) => ONES[+d]).join(' ') : '');
        }
        text = text.charAt(0).toUpperCase() + text.slice(1);
        out.replaceChildren(h('div', { style: 'font-size:22px;line-height:1.4' }, text),
          h('div', { class: 'btns', style: 'margin-top:14px' }, btn('Copy', () => copy(text), 'ghost sm')));
      }
      root.append(seg([['in', 'Indian'], ['intl', 'International']], sys, (v) => { sys = v; update(); }),
        field('Number', inp), toggle('Cheque style (rupees and paise)', false, (v) => { cheque = v; update(); }), out);
      ST.live([inp], update);
    },
  });

  /* ---------- Unix timestamp ---------- */
  register({
    id: 'unix', desc: 'Unix time to a date, and back', name: 'Unix Timestamp', cat: 'conv', icon: 'clock', keywords: 'epoch time date seconds milliseconds utc',
    how: {
      steps: [
        'The top card shows the current Unix time, ticking every second.',
        'Paste a timestamp to see the date. Seconds and milliseconds are detected automatically.',
        'Or pick a date and time to get its timestamp.',
      ],
      tip: 'A Unix timestamp counts the seconds since 1 January 1970 UTC.',
    },
    render(root) {
      const nowEl = h('div', { class: 'hero-v mono', style: 'font-size:34px' });
      const ts = input({ type: 'text', inputmode: 'numeric', placeholder: '1700000000' });
      const out = h('div', { class: 'card' });
      const dt = h('input', { class: 'inp', type: 'datetime-local' });
      const dout = h('div', { class: 'card' });
      const tick = () => { nowEl.textContent = String(Math.floor(Date.now() / 1000)); };
      const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
      function rel(ms) {
        const s = (ms - Date.now()) / 1000, a = Math.abs(s);
        if (a < 60) return rtf.format(Math.round(s), 'second');
        if (a < 3600) return rtf.format(Math.round(s / 60), 'minute');
        if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour');
        if (a < 2592000) return rtf.format(Math.round(s / 86400), 'day');
        if (a < 31536000) return rtf.format(Math.round(s / 2592000), 'month');
        return rtf.format(Math.round(s / 31536000), 'year');
      }
      function fromTs() {
        const v = Number(ts.value.trim());
        if (!ts.value.trim() || !isFinite(v)) { out.replaceChildren(h('p', { class: 'empty' }, ts.value.trim() ? 'That is not a valid timestamp.' : 'Paste a timestamp above.')); return; }
        const ms = Math.abs(v) > 1e11 ? v : v * 1000, d = new Date(ms);
        if (isNaN(d)) { out.replaceChildren(h('p', { class: 'empty' }, 'Out of range.')); return; }
        out.replaceChildren(ST.rows(null, [
          ['Treated as', Math.abs(v) > 1e11 ? 'milliseconds' : 'seconds'], ['Local', d.toLocaleString()], ['UTC', d.toUTCString()], ['ISO 8601', d.toISOString()], ['Relative', rel(ms)],
        ]));
      }
      function fromDt() {
        if (!dt.value) { dout.replaceChildren(h('p', { class: 'empty' }, 'Pick a date and time above.')); return; }
        const ms = new Date(dt.value).getTime();
        dout.replaceChildren(ST.rows(null, [['Seconds', String(Math.floor(ms / 1000))], ['Milliseconds', String(ms)]]),
          h('div', { class: 'btns', style: 'margin-top:10px' }, btn('Copy seconds', () => copy(String(Math.floor(ms / 1000))), 'ghost sm')));
      }
      root.append(
        h('div', { class: 'card hero' }, h('div', { class: 'hero-l' }, 'Current Unix time (seconds)'), nowEl,
          h('div', { class: 'btns', style: 'margin-top:10px;justify-content:center' }, btn('Copy', () => copy(nowEl.textContent), 'ghost sm'), btn('Use', () => { ts.value = nowEl.textContent; fromTs(); }, 'ghost sm'))),
        field('Timestamp to date', ts), out, field('Date and time to timestamp', dt), dout);
      tick(); fromTs(); fromDt();
      ts.addEventListener('input', fromTs); dt.addEventListener('input', fromDt);
      const iv = setInterval(tick, 1000);
      return () => clearInterval(iv);
    },
  });
})();
