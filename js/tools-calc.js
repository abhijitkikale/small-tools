/* Small Tools - calculators: Calculator, Percentage, BMI, GST/VAT, Tip & Split, Discount, Loan & EMI, Age, Date */
(function () {
  'use strict';
  const { h, fmt, num, field, input, seg, chips, rows, live, register, pad, parseDate, todayISO, dstr } = ST;

  /* ---------- Calculator ---------- */
  function evalExpr(s) {
    const t = s.match(/\d*\.?\d+(?:e[+-]?\d+)?|[+\-*/()%]/gi) || [];
    let i = 0;
    const peek = () => t[i];
    const next = () => t[i++];
    function expr() { let v = term(); while (peek() === '+' || peek() === '-') { const o = next(); const r = term(); v = o === '+' ? v + r : v - r; } return v; }
    function term() { let v = unary(); while (peek() === '*' || peek() === '/') { const o = next(); const r = unary(); v = o === '*' ? v * r : v / r; } return v; }
    function unary() { if (peek() === '-') { next(); return -unary(); } if (peek() === '+') { next(); return unary(); } return post(); }
    function post() { let v = prim(); while (peek() === '%') { next(); v /= 100; } return v; }
    function prim() {
      const x = next();
      if (x === '(') { const v = expr(); if (peek() === ')') next(); return v; }
      const n = parseFloat(x);
      if (isNaN(n)) throw new Error('bad');
      return n;
    }
    const v = expr();
    if (i < t.length) throw new Error('bad');
    return v;
  }

  register({
    id: 'calculator', desc: 'Add, subtract and work out percentages', name: 'Calculator', cat: 'calc', icon: 'calc', keywords: 'math add subtract multiply divide',
    how: {
      steps: [
        'Tap digits and operators to build your expression.',
        'The answer previews live above the keys. Press = to lock it in and keep calculating from it.',
        'Use % for percentages, ⌫ to delete one character and C to clear everything.',
      ],
      tip: '% divides the number before it by 100, so 50% × 80 is 40.',
    },
    render(root) {
      let expr = '';
      let done = false;
      const exprEl = h('div', { class: 'calc-expr' });
      const resEl = h('div', { class: 'calc-res' }, '0');
      const pretty = (s) => s.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−');
      function value() {
        const clean = expr.replace(/[+\-*/]+$/, '');
        if (!clean) return null;
        try { const v = evalExpr(clean); return isFinite(v) ? +v.toPrecision(12) : null; } catch (e) { return null; }
      }
      function paint() {
        exprEl.textContent = pretty(expr) || ' ';
        const v = value();
        resEl.textContent = v === null ? (expr ? '' : '0') : fmt(v, 10);
      }
      function press(k) {
        if (/\d|\./.test(k)) {
          if (done) { expr = ''; done = false; }
          if (k === '.' && /\d*\.\d*$/.test(expr)) return;
          expr += k;
        } else if ('+-*/'.includes(k)) {
          done = false;
          if (!expr) { if (k === '-') expr = '-'; return; }
          if (/[+\-*/]$/.test(expr)) expr = expr.slice(0, -1);
          expr += k;
        } else if (k === '%') {
          if (/[\d)]$/.test(expr)) expr += '%';
        } else if (k === 'C') { expr = ''; done = false; }
        else if (k === '⌫') { expr = expr.slice(0, -1); done = false; }
        else if (k === '=') {
          const v = value();
          if (v !== null) { expr = String(v); done = true; }
        }
        paint();
      }
      const layout = [
        ['C', 'fn'], ['⌫', 'fn'], ['%', 'fn'], ['/', 'op', '÷'],
        ['7'], ['8'], ['9'], ['*', 'op', '×'],
        ['4'], ['5'], ['6'], ['-', 'op', '−'],
        ['1'], ['2'], ['3'], ['+', 'op'],
        ['0', 'wide'], ['.'], ['=', 'eq'],
      ];
      const keys = h('div', { class: 'keys' }, layout.map(([k, cls, label]) =>
        h('button', { type: 'button', class: 'key ' + (cls || ''), onclick: () => press(k), 'aria-label': label || k }, label || k)));
      root.append(h('div', { class: 'card calc-disp' }, exprEl, resEl), keys);
      paint();
    },
  });

  /* ---------- Percentage ---------- */
  register({
    id: 'percentage', desc: 'X% of Y, and percent change', name: 'Percentage', cat: 'calc', icon: 'percent', keywords: 'percent change increase decrease',
    how: {
      steps: [
        'Pick what you want to work out: a percentage of a number, what percent one number is of another, or a percentage change.',
        'Fill in the two numbers.',
        'The result updates as you type.',
      ],
      tip: 'Percentage change is measured from the first number, so going from 50 to 75 is +50%.',
    },
    render(root) {
      let mode = 'of';
      const a = input({ type: 'number', placeholder: '0' });
      const b = input({ type: 'number', placeholder: '0' });
      const fa = field('Percentage (%)', a);
      const fb = field('Of value', b);
      const out = h('div', { class: 'card' });
      const labels = { of: ['Percentage (%)', 'Of value'], is: ['Value', 'Total'], chg: ['From', 'To'] };
      function update() {
        fa.lab.textContent = labels[mode][0];
        fb.lab.textContent = labels[mode][1];
        const x = num(a), y = num(b);
        if (isNaN(x) || isNaN(y)) { out.replaceChildren(h('p', { class: 'empty' }, 'Enter both numbers to see the result.')); return; }
        if (mode === 'of') out.replaceChildren(rows([`${fmt(x, 6)}% of ${fmt(y, 6)} is`, fmt((x * y) / 100, 6)], []));
        else if (mode === 'is') out.replaceChildren(y === 0 ? h('p', { class: 'empty' }, 'The total cannot be zero.') : rows([`${fmt(x, 6)} is what % of ${fmt(y, 6)}`, fmt((x / y) * 100, 4) + '%'], []));
        else {
          if (x === 0) { out.replaceChildren(h('p', { class: 'empty' }, 'The starting value cannot be zero.')); return; }
          const c = ((y - x) / Math.abs(x)) * 100;
          out.replaceChildren(rows([c >= 0 ? 'Increase' : 'Decrease', (c >= 0 ? '+' : '') + fmt(c, 4) + '%'], [['Difference', fmt(y - x, 6)]]));
        }
      }
      root.append(
        seg([['of', 'X% of Y'], ['is', 'X is ?% of Y'], ['chg', '% change']], mode, (m) => { mode = m; update(); }),
        h('div', { class: 'grid2' }, fa, fb), out);
      live([a, b], update);
    },
  });

  /* ---------- BMI ---------- */
  register({
    id: 'bmi', desc: 'Body mass index and a healthy range', name: 'BMI', cat: 'calc', icon: 'bmi', keywords: 'body mass index weight height health',
    how: {
      steps: [
        'Choose metric (cm, kg) or imperial (ft, in, lb).',
        'Enter your height and weight.',
        'Your BMI, its category and a healthy weight range for your height appear below.',
      ],
      tip: 'BMI is a rough screening number. It does not measure body fat or muscle, so it is not medical advice.',
    },
    render(root) {
      let unit = 'metric';
      const cm = input({ type: 'number', placeholder: '170' });
      const kg = input({ type: 'number', placeholder: '65' });
      const ft = input({ type: 'number', placeholder: '5' });
      const inch = input({ type: 'number', placeholder: '7' });
      const lb = input({ type: 'number', placeholder: '143' });
      const metric = h('div', { class: 'grid2' }, field('Height (cm)', cm), field('Weight (kg)', kg));
      const imp = h('div', { class: 'stack hidden' }, h('div', { class: 'grid2' }, field('Height (ft)', ft), field('Height (in)', inch)), field('Weight (lb)', lb));
      const out = h('div', { class: 'card' });
      function update() {
        let m, w;
        if (unit === 'metric') { m = num(cm) / 100; w = num(kg); }
        else { m = ((num(ft) || 0) * 12 + (num(inch) || 0)) * 0.0254; w = num(lb) * 0.45359237; }
        if (!(m > 0.5 && m < 2.8 && w > 0)) { out.replaceChildren(h('p', { class: 'empty' }, 'Enter your height and weight to see your BMI.')); return; }
        const b = w / (m * m);
        const cat = b < 18.5 ? 'Underweight' : b < 25 ? 'Normal weight' : b < 30 ? 'Overweight' : 'Obese';
        const k = unit === 'metric' ? 1 : 1 / 0.45359237;
        const u = unit === 'metric' ? 'kg' : 'lb';
        const pct = Math.max(0, Math.min(1, (b - 10) / 30)) * 100;
        out.replaceChildren(
          rows(['Your BMI', b.toFixed(1)], []),
          h('div', { class: 'gauge' }, h('i', { style: `left:${pct}%` })),
          rows(null, [
            ['Category', cat],
            ['Healthy range for your height', `${fmt(18.5 * m * m * k, 1)} – ${fmt(24.9 * m * m * k, 1)} ${u}`],
          ]));
      }
      root.append(
        seg([['metric', 'Metric'], ['imperial', 'Imperial']], unit, (v) => {
          unit = v; metric.classList.toggle('hidden', v !== 'metric'); imp.classList.toggle('hidden', v === 'metric'); update();
        }),
        metric, imp, out);
      live([cm, kg, ft, inch, lb], update);
    },
  });

  /* ---------- GST / VAT ---------- */
  register({
    id: 'gst', desc: 'Add or remove GST and VAT', name: 'GST / VAT', cat: 'calc', icon: 'gst', keywords: 'tax sales vat',
    how: {
      steps: [
        'Enter the amount.',
        'Pick a tax rate or type your own.',
        'Choose Add tax if the amount is before tax, or Remove tax if the amount already includes it.',
      ],
      tip: 'For Indian GST the tax splits equally into CGST and SGST for sales inside one state.',
    },
    render(root) {
      let mode = 'add', rate = 18;
      const amt = input({ type: 'number', placeholder: '1000' });
      const rt = input({ type: 'number', value: rate });
      const rc = chips([5, 12, 18, 28], rate, (v) => { rt.value = v; update(); }, (v) => v + '%');
      const out = h('div', { class: 'card' });
      function update() {
        const a = num(amt), r = num(rt);
        rc.set(r);
        if (isNaN(a) || isNaN(r)) { out.replaceChildren(h('p', { class: 'empty' }, 'Enter an amount and a rate.')); return; }
        const net = mode === 'add' ? a : a / (1 + r / 100);
        const tax = mode === 'add' ? (a * r) / 100 : a - net;
        const total = net + tax;
        out.replaceChildren(rows([mode === 'add' ? 'Total with tax' : 'Amount before tax', fmt(mode === 'add' ? total : net)], [
          ['Net amount', fmt(net)],
          [`Tax (${fmt(r, 2)}%)`, fmt(tax)],
          ['  Half (CGST / SGST)', fmt(tax / 2)],
          ['Gross amount', fmt(total)],
        ]));
      }
      root.append(
        seg([['add', 'Add tax'], ['remove', 'Remove tax']], mode, (m) => { mode = m; update(); }),
        field('Amount', amt), field('Tax rate (%)', rt), rc, out);
      live([amt, rt], update);
    },
  });

  /* ---------- Tip & Split ---------- */
  register({
    id: 'tip', desc: 'Split a bill with a tip', name: 'Tip & Split', cat: 'calc', icon: 'tip', keywords: 'bill restaurant share split',
    how: {
      steps: [
        'Enter the bill total.',
        'Choose a tip percentage or type your own.',
        'Set how many people are sharing. You will see the amount each person pays.',
      ],
      tip: 'Set the tip to 0 to just split the bill evenly.',
    },
    render(root) {
      let people = 2, tipPct = 10;
      const bill = input({ type: 'number', placeholder: '1200' });
      const tp = input({ type: 'number', value: tipPct });
      const tc = chips([0, 5, 10, 15, 20], tipPct, (v) => { tp.value = v; update(); }, (v) => v + '%');
      const ppl = h('div', { class: 'row', style: 'border:0;align-items:center' });
      const pv = h('b', { style: 'font-size:22px;min-width:30px;text-align:center' }, String(people));
      const out = h('div', { class: 'card' });
      function update() {
        pv.textContent = people;
        const b = num(bill), t = num(tp);
        tc.set(t);
        if (isNaN(b) || isNaN(t)) { out.replaceChildren(h('p', { class: 'empty' }, 'Enter the bill and a tip.')); return; }
        const tip = (b * t) / 100, total = b + tip;
        out.replaceChildren(rows(['Each person pays', fmt(total / people)], [
          ['Tip', fmt(tip)], ['Tip per person', fmt(tip / people)], ['Total with tip', fmt(total)],
        ]));
      }
      ppl.append(h('span', { style: 'color:var(--tx)' }, 'People'), h('div', { class: 'btns', style: 'flex:none;flex-wrap:nowrap;align-items:center' },
        h('button', { type: 'button', class: 'btn ghost sm', onclick: () => { people = Math.max(1, people - 1); update(); }, 'aria-label': 'Fewer people' }, '−'),
        pv,
        h('button', { type: 'button', class: 'btn ghost sm', onclick: () => { people = Math.min(99, people + 1); update(); }, 'aria-label': 'More people' }, '+')));
      root.append(field('Bill amount', bill), field('Tip (%)', tp), tc, ppl, out);
      live([bill, tp], update);
    },
  });

  /* ---------- Discount ---------- */
  register({
    id: 'discount', desc: 'Price after one or two discounts', name: 'Discount', cat: 'calc', icon: 'discount', keywords: 'sale offer price off coupon',
    how: {
      steps: [
        'Enter the original price.',
        'Enter the discount percentage.',
        'Add an extra discount (like a coupon) if there is one. It applies after the first.',
      ],
      tip: 'Two discounts of 20% and 10% are not the same as 30%. The second applies to the already reduced price.',
    },
    render(root) {
      const price = input({ type: 'number', placeholder: '2499' });
      const d1 = input({ type: 'number', placeholder: '20' });
      const d2 = input({ type: 'number', placeholder: '0 (optional)' });
      const out = h('div', { class: 'card' });
      function update() {
        const p = num(price), a = num(d1) || 0, b = num(d2) || 0;
        if (isNaN(p) || isNaN(num(d1))) { out.replaceChildren(h('p', { class: 'empty' }, 'Enter a price and a discount.')); return; }
        const f = p * (1 - a / 100) * (1 - b / 100);
        out.replaceChildren(rows(['You pay', fmt(f)], [
          ['You save', fmt(p - f)], ['Effective discount', fmt(p ? ((p - f) / p) * 100 : 0, 2) + '%'],
        ]));
      }
      root.append(field('Original price', price), h('div', { class: 'grid2' }, field('Discount (%)', d1), field('Extra discount (%)', d2)), out);
      live([price, d1, d2], update);
    },
  });

  /* ---------- Loan & EMI ---------- */
  register({
    id: 'emi', desc: 'Monthly instalment and total interest', name: 'Loan & EMI', cat: 'calc', icon: 'loan', keywords: 'mortgage interest installment',
    how: {
      steps: [
        'Enter the loan amount and the yearly interest rate.',
        'Enter the tenure and choose years or months.',
        'See your monthly EMI, the total interest and how much of what you pay is interest.',
      ],
      tip: 'A longer tenure lowers the EMI but raises the total interest you pay. Try both to compare.',
    },
    render(root) {
      let tu = 'years';
      const p = input({ type: 'number', placeholder: '1000000' });
      const r = input({ type: 'number', placeholder: '8.5' });
      const t = input({ type: 'number', placeholder: '5' });
      const out = h('div', { class: 'card' });
      function update() {
        const P = num(p), R = num(r), N = num(t) * (tu === 'years' ? 12 : 1);
        if (!(P > 0) || isNaN(R) || !(N > 0)) { out.replaceChildren(h('p', { class: 'empty' }, 'Enter the amount, rate and tenure.')); return; }
        const i = R / 12 / 100;
        const emi = i === 0 ? P / N : (P * i * Math.pow(1 + i, N)) / (Math.pow(1 + i, N) - 1);
        const total = emi * N, interest = total - P;
        const pp = (P / total) * 100;
        out.replaceChildren(
          rows(['Monthly EMI', fmt(emi)], []),
          h('div', { class: 'split' }, h('i', { style: `width:${pp}%;background:var(--ink)` }), h('i', { style: `width:${100 - pp}%;background:var(--tape)` })),
          h('div', { class: 'legend' }, h('span', {}, h('b', { style: 'background:var(--ink)' }), 'Principal'), h('span', {}, h('b', { style: 'background:var(--tape)' }), 'Interest')),
          rows(null, [['Principal', fmt(P)], ['Total interest', fmt(interest)], ['Total payment', fmt(total)], ['Number of payments', fmt(N, 0)]]));
      }
      root.append(field('Loan amount', p), h('div', { class: 'grid2' }, field('Interest (% / year)', r), field('Tenure', t)),
        seg([['years', 'Years'], ['months', 'Months']], tu, (v) => { tu = v; update(); }), out);
      live([p, r, t], update);
    },
  });

  /* ---------- Age ---------- */
  function ymd(a, b) {
    let y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), d = b.getDate() - a.getDate();
    if (d < 0) { m--; d += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
    if (m < 0) { y--; m += 12; }
    return { y, m, d };
  }
  const daysBetween = (a, b) => Math.round((b - a) / 864e5);

  register({
    id: 'age', desc: 'Exact age and days to next birthday', name: 'Age', cat: 'calc', icon: 'age', keywords: 'birthday date of birth',
    how: {
      steps: [
        'Pick the date of birth.',
        'Leave “Age on” as today, or pick another date to see the age then.',
        'You get the age in years, months and days, plus days until the next birthday.',
      ],
      tip: 'Change “Age on” to a past or future date to answer questions like “how old was I in 2015?”.',
    },
    render(root) {
      const dob = h('input', { class: 'inp', type: 'date', max: todayISO() });
      const on = h('input', { class: 'inp', type: 'date', value: todayISO() });
      const out = h('div', { class: 'card' });
      function update() {
        const a = parseDate(dob.value), b = parseDate(on.value);
        if (!a || !b) { out.replaceChildren(h('p', { class: 'empty' }, 'Pick a date of birth.')); return; }
        if (a > b) { out.replaceChildren(h('p', { class: 'empty' }, 'The date of birth must be before the “Age on” date.')); return; }
        const { y, m, d } = ymd(a, b);
        let nb = new Date(b.getFullYear(), a.getMonth(), a.getDate());
        if (nb < b) nb = new Date(b.getFullYear() + 1, a.getMonth(), a.getDate());
        const total = daysBetween(a, b);
        out.replaceChildren(
          rows(['Age', `${y} years`], [['Months and days', `${m} months, ${d} days`]]),
          h('div', { class: 'stats', style: 'margin-top:12px' },
            h('div', { class: 'stat' }, h('b', {}, fmt(total, 0)), h('span', {}, 'Days lived')),
            h('div', { class: 'stat' }, h('b', {}, fmt(Math.floor(total / 7), 0)), h('span', {}, 'Weeks lived')),
            h('div', { class: 'stat' }, h('b', {}, fmt(y * 12 + m, 0)), h('span', {}, 'Months lived')),
            h('div', { class: 'stat' }, h('b', {}, nb.getTime() === b.getTime() ? 'Today!' : fmt(daysBetween(b, nb), 0)), h('span', {}, 'Days to next birthday'))),
          rows(null, [['Born on a', a.toLocaleDateString(undefined, { weekday: 'long' })]]));
      }
      root.append(field('Date of birth', dob), field('Age on', on), out);
      live([dob, on], update);
    },
  });

  /* ---------- Date calculator ---------- */
  function addYMD(date, y, m, d, sign) {
    const day = date.getDate();
    const t = new Date(date.getFullYear() + sign * y, date.getMonth() + sign * m, 1);
    const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    t.setDate(Math.min(day, last));
    t.setDate(t.getDate() + sign * d);
    return t;
  }

  register({
    id: 'date', desc: 'Days between dates, or add and subtract', name: 'Date Calculator', cat: 'calc', icon: 'calendar', keywords: 'days between add subtract weeks',
    how: {
      steps: [
        'Choose Difference to count the time between two dates.',
        'Or choose Add / subtract to move a date forward or back by years, months and days.',
        'Results show the weekday too.',
      ],
      tip: 'The difference counts the days between the dates, not including the end day.',
    },
    render(root) {
      let mode = 'diff', sign = 1;
      const d1 = h('input', { class: 'inp', type: 'date', value: todayISO() });
      const d2 = h('input', { class: 'inp', type: 'date', value: todayISO() });
      const yy = input({ type: 'number', placeholder: '0' });
      const mm = input({ type: 'number', placeholder: '0' });
      const dd = input({ type: 'number', placeholder: '0' });
      const f2 = field('End date', d2);
      const addBox = h('div', { class: 'stack hidden' },
        seg([['1', 'Add'], ['-1', 'Subtract']], '1', (v) => { sign = +v; update(); }),
        h('div', { class: 'grid2', style: 'grid-template-columns:repeat(3,1fr)' }, field('Years', yy), field('Months', mm), field('Days', dd)));
      const out = h('div', { class: 'card' });
      function update() {
        const a = parseDate(d1.value);
        if (!a) { out.replaceChildren(h('p', { class: 'empty' }, 'Pick a start date.')); return; }
        if (mode === 'diff') {
          let b = parseDate(d2.value);
          if (!b) { out.replaceChildren(h('p', { class: 'empty' }, 'Pick an end date.')); return; }
          let x = a, y = b;
          if (x > y) [x, y] = [y, x];
          const { y: Y, m: M, d: D } = ymd(x, y);
          const days = daysBetween(x, y);
          out.replaceChildren(rows(['Difference', `${fmt(days, 0)} days`], [
            ['In years, months, days', `${Y}y ${M}m ${D}d`], ['In weeks', `${fmt(Math.floor(days / 7), 0)} weeks, ${days % 7} days`],
          ]));
        } else {
          const r = addYMD(a, num(yy) || 0, num(mm) || 0, num(dd) || 0, sign);
          out.replaceChildren(rows(['Result', dstr(r)], []));
          out.firstChild.querySelector('.hero-v').style.fontSize = '26px';
        }
      }
      root.append(
        seg([['diff', 'Difference'], ['add', 'Add / subtract']], mode, (m) => {
          mode = m; f2.classList.toggle('hidden', m !== 'diff'); addBox.classList.toggle('hidden', m === 'diff'); update();
        }),
        field('Start date', d1), f2, addBox, out);
      live([d1, d2, yy, mm, dd], update);
    },
  });
})();
