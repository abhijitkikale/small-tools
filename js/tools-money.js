/* Small Tools - money and health: Percentage, BMI, Calorie Needs, GST/VAT, Tip & Split, Loan & EMI, Savings & Interest, Unit Price Compare, Square Footage */
(function () {
  'use strict';
  const { h, fmt, num, field, input, seg, chips, rows, live, register, ref } = ST;
  const empty = (t) => h('p', { class: 'empty' }, t);
  const warn = (t) => h('p', { class: 'warn' }, t);
  const card = () => h('div', { class: 'card' });
  const cardOf = (...k) => { const e = card(); e.append(...k); return e; };
  const PRIMARY = 'var(--ink)', SECOND = 'var(--tape)';
  const note = (t) => h('p', { class: 'note' }, t);
  const kv = ST.store.data.kv;
  const optRadio = (name, items, cur, on) => {
    const wrap = h('div', { class: 'opts', role: 'radiogroup' });
    items.forEach(([v, l, s]) => {
      const r = h('input', { type: 'radio', name, value: v });
      r.checked = v === cur;
      r.addEventListener('change', () => on(v));
      wrap.append(h('label', { class: 'opt' }, r, h('span', {}, h('b', {}, l), s ? h('small', {}, s) : null)));
    });
    return wrap;
  };
  const stepper = (get, set, min, max) => {
    const v = h('b', { class: 'step-v' }, String(get()));
    const el = h('div', { class: 'stepper' },
      h('button', { type: 'button', class: 'step-btn', 'aria-label': 'Fewer', onclick: () => { set(Math.max(min, get() - 1)); v.textContent = get(); } }, '−'),
      v,
      h('button', { type: 'button', class: 'step-btn', 'aria-label': 'More', onclick: () => { set(Math.min(max, get() + 1)); v.textContent = get(); } }, '+'));
    return el;
  };
  const ago = (y) => `${Math.floor(y / 12)} yr ${Math.round(y % 12)} mo`;

  /* ================= Percentage ================= */
  register({
    id: 'percentage', name: 'Percentage', desc: 'Percent of, what percent, change, add or subtract', cat: 'calc', icon: 'percent', keywords: 'percent change increase decrease add subtract markup',
    how: {
      steps: ['Pick a sum: a percentage of a number, what percentage one number is of another, the percentage change, or adding or taking off a percentage.', 'Type the two numbers. The answer shows as you type.', 'Switch between sums at any time; the numbers you typed stay.'],
      tip: 'Very small and very large answers keep their significant digits, so 0.00001% of 1 shows as 0.0000001 rather than 0. Percentage change is measured from the first number: 50 to 75 is +50%.',
    },
    render(root) {
      let mode = 'of', sign = 1;
      const a = input({ type: 'number', placeholder: '0' }), b = input({ type: 'number', placeholder: '0' });
      const fa = field('Percent', a), fb = field('Of', b);
      const labels = { of: ['Percent', 'Of'], is: ['Value', 'Of total'], chg: ['From', 'To'], add: ['Number', 'Percent'] };
      const out = card();
      const acts = ST.actions('Percentage', () => text);
      let text = '';
      const addSign = h('div', {}, seg([['1', 'Add'], ['-1', 'Subtract']], '1', (v) => { sign = +v; update(); }));
      addSign.classList.add('hidden');
      function update() {
        fa.lab.textContent = labels[mode][0]; fb.lab.textContent = labels[mode][1];
        addSign.classList.toggle('hidden', mode !== 'add');
        const x = num(a), y = num(b); text = '';
        if (isNaN(x) || isNaN(y)) { out.replaceChildren(empty('Type both numbers to see the answer.')); acts.enable(false); return; }
        let hero, extra = [];
        if (mode === 'of') { const r = (x * y) / 100; hero = [`${ST.sigfmt(x)}% of ${ST.sigfmt(y)} is`, ST.sigfmt(r)]; text = `${ST.sigfmt(x)}% of ${ST.sigfmt(y)} = ${ST.sigfmt(r)}`; }
        else if (mode === 'is') {
          if (y === 0) { out.replaceChildren(warn('The total cannot be zero.')); acts.enable(false); return; }
          const r = (x / y) * 100; hero = [`${ST.sigfmt(x)} is what percent of ${ST.sigfmt(y)}`, ST.sigfmt(r) + '%']; text = `${ST.sigfmt(x)} is ${ST.sigfmt(r)}% of ${ST.sigfmt(y)}`;
        } else if (mode === 'chg') {
          if (x === 0) { out.replaceChildren(warn('The starting value cannot be zero.')); acts.enable(false); return; }
          const c = ((y - x) / Math.abs(x)) * 100; hero = [c >= 0 ? 'Increase' : 'Decrease', (c >= 0 ? '+' : '') + ST.sigfmt(c) + '%']; extra = [['Difference', ST.sigfmt(y - x)]];
          text = `${ST.sigfmt(x)} to ${ST.sigfmt(y)} is ${c >= 0 ? '+' : ''}${ST.sigfmt(c)}%`;
        } else {
          const amount = (x * y) / 100, r = x + sign * amount; hero = [`${ST.sigfmt(x)} ${sign > 0 ? 'plus' : 'minus'} ${ST.sigfmt(y)}%`, ST.sigfmt(r)]; extra = [[sign > 0 ? 'Amount added' : 'Amount taken off', ST.sigfmt(amount)]];
          text = `${ST.sigfmt(x)} ${sign > 0 ? '+' : '-'} ${ST.sigfmt(y)}% = ${ST.sigfmt(r)}`;
        }
        out.replaceChildren(rows(hero, extra)); acts.enable(true);
      }
      root.append(seg([['of', 'Percent of'], ['is', 'What percent'], ['chg', 'Percent change'], ['add', 'Add or subtract']], mode, (m) => { mode = m; update(); }),
        h('div', { class: 'grid2' }, fa, fb), addSign, out, acts);
      live([a, b], update);
    },
  });

  /* ================= BMI ================= */
  register({
    id: 'bmi', name: 'BMI', desc: 'Body mass index and a healthy weight range', cat: 'calc', icon: 'bmi', keywords: 'body mass index weight height health',
    how: {
      steps: ['Pick kg or lb for weight and cm or ft + in for height.', 'Type your weight and height.', 'Your BMI, its band and a healthy weight range for your height appear. The WHO bands are listed below, with yours marked.'],
      tip: 'BMI is a rough screening number. It does not tell fat from muscle, so it is not medical advice. Some health bodies use lower cut-offs for South and East Asian adults.',
    },
    render(root) {
      let wu = 'kg';
      const dg = ST.dimGroup('cm', () => update());
      const wt = input({ type: 'number', placeholder: '70' });
      const hd = dg.make('Height');
      const out = card();
      const BANDS = [['#4f7fe8', 'Underweight', 'Under 18.5', 0], ['#2e9c5a', 'Healthy weight', '18.5 to 24.9', 18.5], ['#e0b02a', 'Overweight', '25 to 29.9', 25], ['#e88a3a', 'Obese class I', '30 to 34.9', 30], ['#e0603a', 'Obese class II', '35 to 39.9', 35], ['#c2371d', 'Obese class III', '40 and over', 40]];
      const table = ref('WHO adult bands', BANDS.map((b) => [b[0], b[1], b[2]]), 'These bands are for adults 18 and over. For children and teenagers, BMI is read from BMI-for-age growth charts instead. BMI is a screening estimate, not medical advice. Talk to a health professional about your weight.');
      let text = '';
      const acts = ST.actions('BMI', () => text);
      function update() {
        const m = hd.get(); let w = num(wt); if (wu === 'lb') w *= 0.45359237;
        text = '';
        if (!(m > 0.5 && m < 2.8 && w > 0)) { table.mark(-1); out.replaceChildren(empty('Type your weight and height to see your BMI.')); acts.enable(false); return; }
        const b = w / (m * m); let bi = 0; BANDS.forEach((x, i) => { if (b >= x[3]) bi = i; });
        table.mark(bi);
        const k = wu === 'kg' ? 1 : 1 / 0.45359237;
        const lo = 18.5 * m * m * k, hi = 24.9 * m * m * k;
        const pct = Math.max(0, Math.min(1, (b - 10) / 30)) * 100;
        out.replaceChildren(rows(['Your BMI', b.toFixed(2)], []), h('p', { style: 'margin:0 0 4px;font-weight:700' }, BANDS[bi][1]),
          h('div', { class: 'gauge' }, h('i', { style: `left:${pct}%` })),
          rows(null, [['Healthy weight for this height', `${fmt(lo, 1)} to ${fmt(hi, 1)} ${wu}`],
            ...(b < 18.5 ? [['To reach healthy range', `gain ${fmt(lo - w * k, 1)} ${wu} or more`]] : b >= 25 ? [['To reach healthy range', `lose ${fmt(w * k - hi, 1)} ${wu} or more`]] : [])]));
        text = `BMI ${b.toFixed(2)} (${BANDS[bi][1]}). Healthy weight for this height: ${fmt(lo, 1)} to ${fmt(hi, 1)} ${wu}.`;
        acts.enable(true);
      }
      root.append(
        h('div', { class: 'h2', style: 'margin:0' }, 'Weight'), seg([['kg', 'kg'], ['lb', 'lb']], wu, (v) => { wu = v; wt.placeholder = v === 'kg' ? '70' : '154'; update(); }), field('Weight (' + 'kg or lb' + ')', wt),
        h('div', { class: 'h2', style: 'margin:0' }, 'Height'), seg([['cm', 'cm'], ['ftin', 'ft + in']], 'cm', (v) => dg.set(v)), hd.el, out, acts, table);
      live([wt, ...hd.inputs], update);
    },
  });

  /* ================= Calorie needs ================= */
  register({
    id: 'calories', name: 'Calorie Needs (BMR/TDEE)', desc: 'Daily calories to keep, lose or gain weight', cat: 'calc', icon: 'flame', keywords: 'bmr tdee calories diet weight loss gain maintenance mifflin energy',
    how: {
      steps: ['Choose your sex and type your age, weight and height. Pick kg or lb, and cm or feet and inches.', 'Pick the activity level that matches a usual week.', 'Your daily calories to keep your weight show at the top, with your resting rate (BMR) and targets to lose or gain weight underneath.'],
      tip: 'It uses the Mifflin-St Jeor equation, which suits most healthy adults. The weekly changes follow the usual rule of thumb that about 500 kcal a day makes about 0.5 kg (1 lb) a week; real bodies vary.',
    },
    render(root) {
      let sex = 'm', wu = 'kg', act = 2;
      const age = input({ type: 'number', placeholder: '30' }), wt = input({ type: 'number', placeholder: '70' });
      const dg = ST.dimGroup('cm', () => update()); const hd = dg.make('Height');
      const ACT = [['1.2', 'Sedentary', 'Little or no exercise, a desk job'], ['1.375', 'Lightly active', 'Light exercise 1 to 3 days a week'], ['1.55', 'Moderately active', 'Moderate exercise 3 to 5 days a week'], ['1.725', 'Very active', 'Hard exercise 6 to 7 days a week'], ['1.9', 'Extra active', 'Very hard exercise or a physical job, every day']];
      const out = card();
      let text = ''; const acts = ST.actions('Calorie Needs', () => text);
      function update() {
        const a = num(age); let w = num(wt); if (wu === 'lb') w *= 0.45359237; const cm = hd.get() * 100; text = '';
        if (!(a > 0 && w > 0 && cm > 50)) { out.replaceChildren(empty('Choose your sex and activity level, and enter your age, weight and height, to see your daily calories.')); acts.enable(false); return; }
        const bmr = 10 * w + 6.25 * cm - 5 * a + (sex === 'm' ? 5 : -161);
        const tdee = bmr * +ACT[act][0];
        const T = [['Lose about 0.5 kg a week', -500], ['Lose about 0.25 kg a week', -250], ['Keep your weight', 0], ['Gain about 0.25 kg a week', 250], ['Gain about 0.5 kg a week', 500]];
        const floor = sex === 'm' ? 1500 : 1200;
        out.replaceChildren(rows(['To keep your weight (TDEE)', fmt(tdee, 0) + ' kcal'], []), h('p', { class: 'note', style: 'margin:0 0 8px' }, `A day, or ${fmt(Math.round(tdee) * 4.184, 0)} kJ`),
          rows(null, [['Resting rate (BMR)', fmt(bmr, 0) + ' kcal']]), h('div', { class: 'h2', style: 'margin:14px 0 4px;font-size:18px' }, 'Daily targets'),
          rows(null, T.map(([l, d]) => [l, fmt(tdee + d, 0) + ' kcal'])),
          ...(tdee - 500 < floor ? [warn(`A target below about ${floor} kcal a day is hard to keep up safely without medical advice.`)] : []));
        text = `Calories to keep weight: ${fmt(tdee, 0)} kcal a day (BMR ${fmt(bmr, 0)}). Lose 0.5 kg a week: ${fmt(tdee - 500, 0)}. Gain 0.5 kg a week: ${fmt(tdee + 500, 0)}.`;
        acts.enable(true);
      }
      root.append(
        h('div', { class: 'h2', style: 'margin:0' }, 'Sex'), seg([['f', 'Female'], ['m', 'Male']], sex, (v) => { sex = v; update(); }),
        field('Age (years)', age),
        h('div', { class: 'h2', style: 'margin:0' }, 'Weight'), seg([['kg', 'kg'], ['lb', 'lb']], wu, (v) => { wu = v; update(); }), field('Weight', wt),
        h('div', { class: 'h2', style: 'margin:0' }, 'Height'), seg([['cm', 'cm'], ['ftin', 'ft + in']], 'cm', (v) => dg.set(v)), hd.el,
        h('div', { class: 'h2', style: 'margin:0' }, 'Activity level'),
        optRadio('act', ACT.map((x, i) => [String(i), x[1], x[2]]), String(act), (v) => { act = +v; update(); }),
        out, acts, note('For adults 18 and over. Children, teenagers, and anyone pregnant or breastfeeding need different amounts.'),
        note('This is an estimate, not medical advice. Real needs vary with body build, health and medicines. Talk to a doctor or dietitian before a big change in what you eat.'));
      live([age, wt, ...hd.inputs], update);
    },
  });

  /* ================= GST / VAT / Sales tax ================= */
  // Standard and common reduced rates. Rates change, so the screen says to check yours.
  const TAX = {
    'India': ['GST', [0, 3, 5, 18, 40], 18], 'United Kingdom': ['VAT', [0, 5, 20], 20], 'United States': ['Sales tax (varies by state)', [0, 4, 6, 7, 8.25, 10], 7],
    'Australia': ['GST', [0, 10], 10], 'New Zealand': ['GST', [0, 15], 15], 'Canada': ['GST (before provincial tax)', [0, 5], 5], 'Singapore': ['GST', [0, 9], 9],
    'United Arab Emirates': ['VAT', [0, 5], 5], 'Saudi Arabia': ['VAT', [0, 15], 15], 'Qatar': ['No VAT yet', [0], 0], 'Japan': ['Consumption tax', [8, 10], 10], 'South Korea': ['VAT', [0, 10], 10],
    'China': ['VAT', [0, 6, 9, 13], 13], 'Switzerland': ['VAT', [2.6, 3.8, 8.1], 8.1], 'Norway': ['VAT', [12, 15, 25], 25], 'Iceland': ['VAT', [11, 24], 24], 'Turkey': ['VAT', [1, 10, 20], 20],
    'South Africa': ['VAT', [0, 15], 15], 'Nigeria': ['VAT', [0, 7.5], 7.5], 'Kenya': ['VAT', [0, 16], 16], 'Egypt': ['VAT', [5, 14], 14], 'Mexico': ['IVA', [0, 16], 16], 'Chile': ['IVA', [19], 19],
    'Argentina': ['IVA', [10.5, 21], 21], 'Colombia': ['IVA', [5, 19], 19], 'Israel': ['VAT', [0, 18], 18], 'Thailand': ['VAT', [0, 7], 7], 'Indonesia': ['VAT', [0, 11], 11], 'Philippines': ['VAT', [0, 12], 12],
    'Vietnam': ['VAT', [5, 8, 10], 10], 'Malaysia': ['Sales tax', [5, 10], 10], 'Pakistan': ['GST', [0, 18], 18], 'Bangladesh': ['VAT', [5, 7.5, 10, 15], 15], 'Sri Lanka': ['VAT', [0, 18], 18], 'Nepal': ['VAT', [0, 13], 13],
    'Russia': ['VAT', [0, 10, 20], 20], 'Ukraine': ['VAT', [0, 7, 14, 20], 20],
    'Austria': ['VAT', [10, 13, 20], 20], 'Belgium': ['VAT', [6, 12, 21], 21], 'Bulgaria': ['VAT', [9, 20], 20], 'Croatia': ['VAT', [5, 13, 25], 25], 'Cyprus': ['VAT', [5, 9, 19], 19],
    'Czechia': ['VAT', [12, 21], 21], 'Denmark': ['VAT', [25], 25], 'Estonia': ['VAT', [9, 13, 24], 24], 'Finland': ['VAT', [10, 14, 25.5], 25.5], 'France': ['VAT', [5.5, 10, 20], 20],
    'Germany': ['VAT', [7, 19], 19], 'Greece': ['VAT', [6, 13, 24], 24], 'Hungary': ['VAT', [5, 18, 27], 27], 'Ireland': ['VAT', [9, 13.5, 23], 23], 'Italy': ['VAT', [4, 5, 10, 22], 22],
    'Latvia': ['VAT', [5, 12, 21], 21], 'Lithuania': ['VAT', [5, 9, 21], 21], 'Luxembourg': ['VAT', [3, 8, 14, 17], 17], 'Malta': ['VAT', [5, 7, 18], 18], 'Netherlands': ['VAT', [9, 21], 21],
    'Poland': ['VAT', [5, 8, 23], 23], 'Portugal': ['VAT', [6, 13, 23], 23], 'Romania': ['VAT', [11, 21], 21], 'Slovakia': ['VAT', [5, 19, 23], 23], 'Slovenia': ['VAT', [5, 9.5, 22], 22],
    'Spain': ['VAT', [4, 10, 21], 21], 'Sweden': ['VAT', [6, 12, 25], 25], 'Other (type your own rate)': ['Tax', [0, 5, 10, 15, 20], 10],
  };
  register({
    id: 'gst', name: 'GST / VAT / Sales Tax', desc: 'Add or remove tax, with rates for many countries', cat: 'calc', icon: 'gst', keywords: 'tax sales vat gst consumption iva country',
    how: {
      steps: ['Type the amount.', 'Choose Add tax if the amount is before tax, or Remove tax if it already includes it.', 'Pick a country or region to see its usual rates, then tap one or type your own.'],
      tip: 'Rates change and some goods have special rates, so check the rate that applies to you. For Indian GST the tax splits equally into CGST and SGST for sales inside one state.',
    },
    render(root) {
      let mode = 'add', country = kv.gstCountry && TAX[kv.gstCountry] ? kv.gstCountry : 'India';
      const amt = input({ type: 'number', placeholder: '1000' });
      const sel = ST.select(Object.keys(TAX).map((c) => [c, c]), country);
      const rt = input({ type: 'number', value: TAX[country][2] });
      const chipHost = h('div'); let rc;
      const rateField = field('Rate (%)', rt);
      const out = card(); let text = ''; const acts = ST.actions('GST / VAT', () => text);
      function pickCountry(c) {
        country = c; kv.gstCountry = c; ST.store.save(); const [name, rates, def] = TAX[c];
        rc = chips(rates, def, (v) => { rt.value = v; update(); }, (v) => v + '%'); chipHost.replaceChildren(rc); rt.value = def; rateField.lab.textContent = name.split(' (')[0] + ' rate (%)'; update();
      }
      function update() {
        const a = num(amt), r = num(rt); rc.set(r); text = '';
        if (isNaN(a) || isNaN(r)) { out.replaceChildren(empty('Enter an amount and a rate.')); acts.enable(false); return; }
        const net = mode === 'add' ? a : a / (1 + r / 100), tax = mode === 'add' ? (a * r) / 100 : a - net, total = net + tax;
        out.replaceChildren(rows([mode === 'add' ? 'Total with tax' : 'Amount before tax', ST.money(mode === 'add' ? total : net)], [
          ['Net amount', ST.money(net)], [`Tax (${fmt(r, 3)}%)`, ST.money(tax)], ...(country === 'India' ? [['  Half (CGST / SGST)', ST.money(tax / 2)]] : []), ['Gross amount', ST.money(total)]]));
        text = `${country} ${TAX[country][0].split(' (')[0]} at ${fmt(r, 3)}%: net ${ST.money(net)}, tax ${ST.money(tax)}, total ${ST.money(total)}.`; acts.enable(true);
      }
      sel.addEventListener('change', () => pickCountry(sel.value));
      root.append(field('Amount (' + ST.sym() + ')', amt), seg([['add', 'Add tax'], ['remove', 'Remove tax']], mode, (m) => { mode = m; update(); }),
        field('Country or region', sel), chipHost, rateField, note('Rates change. Check the rate that applies to you.'), out, acts);
      pickCountry(country); live([amt, rt], () => update());
    },
  });

  /* ================= Tip & Split ================= */
  register({
    id: 'tip', name: 'Tip & Split', desc: 'Split a bill with a tip', cat: 'calc', icon: 'tip', keywords: 'bill restaurant share split gratuity',
    how: {
      steps: ['Type the bill, in the currency chosen in More.', 'Pick a tip, or tap Custom and type your own percentage.', 'Set how many people are paying with the minus and plus buttons.', 'Turn on Round each share up so everyone pays a whole amount; the extra goes to the tip.'],
      tip: 'Change the currency in More. Customs differ: in some places service is already on the bill.',
    },
    render(root) {
      let people = 2, pct = 15, custom = false, round = false;
      const bill = input({ type: 'number', placeholder: '1200' }), cp = input({ type: 'number', placeholder: '12' });
      const cpf = field('Custom tip (%)', cp); cpf.classList.add('hidden');
      const tc = chips([10, 15, 18, 20, 'custom'], pct, (v) => { custom = v === 'custom'; if (!custom) pct = v; cpf.classList.toggle('hidden', !custom); update(); }, (v) => (v === 'custom' ? 'Custom' : v + '%'));
      const out = card(); let text = ''; const acts = ST.actions('Tip & Split', () => text);
      const rnd = ST.toggle('Round each share up', false, (v) => { round = v; update(); });
      function update() {
        const b = num(bill), t = custom ? num(cp) : pct; text = '';
        if (isNaN(b) || isNaN(t)) { out.replaceChildren(empty('Type the bill to see the tip and each share.')); acts.enable(false); return; }
        let tip = (b * t) / 100, total = b + tip, share = total / people;
        if (round) { share = Math.ceil(share - 1e-9); total = share * people; tip = total - b; }
        out.replaceChildren(rows(['Each person pays', ST.money(share)], [['Bill', ST.money(b)], ['Tip', ST.money(tip) + ` (${fmt((tip / b) * 100 || 0, 1)}%)`], ['Tip per person', ST.money(tip / people)], ['Total', ST.money(total)]]));
        text = `Bill ${ST.money(b)}, tip ${ST.money(tip)}, total ${ST.money(total)}. ${people} people pay ${ST.money(share)} each.`; acts.enable(true);
      }
      root.append(field('Bill (' + ST.sym() + ')', bill), h('div', { class: 'h2', style: 'margin:0' }, 'Tip'), tc, cpf,
        h('div', { class: 'row', style: 'align-items:center' }, h('b', { style: 'font:700 21px var(--display)' }, 'People'), stepper(() => people, (v) => { people = v; update(); }, 1, 99)),
        rnd, note('Everyone pays a whole amount; what is left over goes to the tip.'), out, acts);
      live([bill, cp], update);
    },
  });

  /* ================= Loan & EMI ================= */
  function schedule(P, i, emi, extraFn) {
    const list = []; let bal = P, m = 0, ti = 0;
    while (bal > 0.005 && m < 1200) {
      m++; const int = bal * i; let princ = Math.max(0, emi - int); let ex = extraFn ? extraFn(m) : 0, pay = emi;
      if (princ + ex >= bal) { princ = Math.min(princ, bal); ex = bal - princ; pay = int + princ; }
      bal -= princ + ex; ti += int;
      list.push({ m, pay: pay + ex, princ: princ + ex, int, bal: bal < 0.005 ? 0 : bal });
      if (bal < 0.005) break;
    }
    return { list, ti, months: m };
  }
  register({
    id: 'emi', name: 'Loan & EMI', desc: 'Monthly instalment, schedule and prepayment', cat: 'calc', icon: 'loan', keywords: 'mortgage interest installment repayment prepayment schedule amortization',
    how: {
      steps: ['Type the loan amount, the yearly interest rate and the tenure in years or months.', 'See your monthly EMI, the total interest and how much of what you pay is interest.', 'Tap Schedule for every payment, by month or by year.', 'Open the Prepayment planner to try an extra payment: every month, every quarter, every year, or once.'],
      tip: 'A longer tenure lowers the EMI but raises the total interest. Even a small extra payment early on saves a lot of interest. Lenders round differently, so their figures may differ by a little.',
    },
    render(root) {
      let tu = 'years', fq = 'm';
      const p = input({ type: 'number', placeholder: '1000000' }), r = input({ type: 'number', placeholder: '8.5' }), t = input({ type: 'number', placeholder: '5' });
      const out = card(); let text = '', cur = null;
      const acts = ST.actions('Loan & EMI', () => text);
      const schedBtn = h('button', { type: 'button', class: 'btn ghost', disabled: true, onclick: () => cur && openSchedule(cur) }, 'Schedule');
      const ex = input({ type: 'number', placeholder: '0' }), at = input({ type: 'number', placeholder: '12', value: 12 });
      const atF = field('In month number', at); atF.classList.add('hidden');
      const pre = card(); pre.classList.add('hidden');
      const preOut = h('div');
      const preBtn = h('button', { type: 'button', class: 'btn ghost block', onclick: () => pre.classList.toggle('hidden') }, 'Prepayment planner');
      function calc() {
        const P = num(p), R = num(r), N = Math.round(num(t) * (tu === 'years' ? 12 : 1));
        if (!(P > 0) || isNaN(R) || R < 0 || !(N > 0)) return null;
        const i = R / 1200; const emi = i === 0 ? P / N : (P * i * Math.pow(1 + i, N)) / (Math.pow(1 + i, N) - 1);
        return { P, R, N, i, emi, base: schedule(P, i, emi) };
      }
      function update() {
        const c = cur = calc(); text = '';
        schedBtn.disabled = !c; acts.enable(!!c);
        if (!c) { out.replaceChildren(empty('Enter the amount, rate and tenure.')); preOut.replaceChildren(); return; }
        const total = c.emi * c.N, interest = total - c.P, pp = (c.P / total) * 100;
        out.replaceChildren(rows(['Monthly EMI', ST.money(c.emi)], []), h('div', { class: 'split' }, h('i', { style: `width:${pp}%;background:var(--ink)` }), h('i', { style: `width:${100 - pp}%;background:var(--tape)` })),
          h('div', { class: 'legend' }, h('span', {}, h('b', { style: 'background:var(--ink)' }), 'Principal'), h('span', {}, h('b', { style: 'background:var(--tape)' }), 'Interest')),
          rows(null, [['Principal', ST.money(c.P)], ['Total interest', ST.money(interest)], ['Total payment', ST.money(total)], ['Number of payments', fmt(c.N, 0)]]));
        text = `Loan ${ST.money(c.P)} at ${c.R}% for ${c.N} months. EMI ${ST.money(c.emi)}. Total interest ${ST.money(interest)}. Total payment ${ST.money(total)}.`;
        prepay(c);
      }
      function prepay(c) {
        const e = num(ex);
        if (!(e > 0)) { preOut.replaceChildren(empty('Type an extra amount to see how much sooner you finish.')); return; }
        const when = Math.max(1, Math.round(num(at) || 1));
        const fn = fq === 'm' ? () => e : fq === 'q' ? (m) => (m % 3 === 0 ? e : 0) : fq === 'y' ? (m) => (m % 12 === 0 ? e : 0) : (m) => (m === when ? e : 0);
        const s = schedule(c.P, c.i, c.emi, fn), saved = c.base.ti - s.ti, sooner = c.base.list.length - s.months;
        preOut.replaceChildren(rows(['Interest saved', ST.money(saved)], [['New tenure', `${s.months} months (${ago(s.months)})`], ['Finish sooner by', `${sooner} months (${ago(sooner)})`], ['Total interest now', ST.money(s.ti)], ['Total you pay', ST.money(s.list.reduce((x, y) => x + y.pay, 0))]]));
      }
      function openSchedule(c) {
        let by = 'month'; const body = h('div'); const L = c.base.list;
        const paint = () => {
          if (by === 'month') {
            const rowsArr = []; L.forEach((x, k) => { if (k % 12 === 0) rowsArr.push({ group: 'Year ' + (k / 12 + 1) }); rowsArr.push([x.m, fmt(x.pay, 0), fmt(x.princ, 0), fmt(x.int, 0), fmt(x.bal, 0)]); });
            body.replaceChildren(ST.table(['No.', 'Payment', 'Principal', 'Interest', 'Balance'], rowsArr));
          } else {
            const ys = []; for (let k = 0; k < L.length; k += 12) { const ch = L.slice(k, k + 12); ys.push([k / 12 + 1, fmt(ch.reduce((a, x) => a + x.pay, 0), 0), fmt(ch.reduce((a, x) => a + x.princ, 0), 0), fmt(ch.reduce((a, x) => a + x.int, 0), 0), fmt(ch[ch.length - 1].bal, 0)]); }
            body.replaceChildren(ST.table(['Year', 'Payment', 'Principal', 'Interest', 'Balance'], ys));
          }
        };
        paint();
        ST.sheet('Repayment schedule', h('div', { class: 'stack' }, note("Figures are rounded for display, so your lender's schedule may differ by a little."),
          seg([['month', 'By month'], ['year', 'By year']], by, (v) => { by = v; paint(); }),
          h('button', { type: 'button', class: 'btn ghost', onclick: () => ST.csv('repayment-schedule.csv', [['No', 'Payment', 'Principal', 'Interest', 'Balance'], ...L.map((x) => [x.m, x.pay.toFixed(2), x.princ.toFixed(2), x.int.toFixed(2), x.bal.toFixed(2)])]) }, 'Save as CSV'),
          note('Amounts in ' + ST.sym()), body));
      }
      pre.append(h('div', { class: 'h2', style: 'margin:0 0 8px' }, 'Prepayment planner'), note('See how an extra payment ends the loan sooner and saves interest.'),
        h('div', { class: 'stack' }, seg([['m', 'Every month'], ['q', 'Every quarter'], ['y', 'Every year'], ['o', 'One lump sum']], fq, (v) => { fq = v; atF.classList.toggle('hidden', v !== 'o'); update(); }),
          field('Extra payment (' + ST.sym() + ')', ex), atF, preOut));
      root.append(field('Loan amount (' + ST.sym() + ')', p), h('div', { class: 'grid2' }, field('Interest (% a year)', r), field('Tenure', t)),
        seg([['years', 'Years'], ['months', 'Months']], tu, (v) => { tu = v; update(); }), out,
        h('div', { class: 'btns' }, schedBtn), acts, preBtn, pre);
      live([p, r, t, ex, at], update);
    },
  });

  /* ================= Savings & Interest ================= */
  register({
    id: 'savings', name: 'Savings & Interest', desc: 'Compound interest, SIP, lump sum, FD, RD and goals', cat: 'calc', icon: 'piggy', keywords: 'compound interest sip lump sum fixed deposit fd recurring rd goal investment savings maturity',
    how: {
      steps: ['Pick a calculation: compound interest, SIP, lump sum, fixed deposit, recurring deposit, or a goal.', 'Enter the amount, the yearly rate and the period in years or months.', 'For compound interest and deposits, choose how often interest is added. Fixed and recurring deposits start at quarterly, as Indian banks do.', 'See what you put in, what it earns and what it is worth at the end, with a table for every year.'],
      tip: "SIP and lump sum results assume a steady return, which real investments don't have. Banks may round deposits a little differently.",
    },
    render(root) {
      const MODES = {
        comp: { n: 'Compound interest', a: 'Principal', r: 'Interest rate', res: 'Future value', gain: 'Interest earned', comp: 1, kind: 'lump', nc: 1 },
        sip: { n: 'SIP', a: 'Monthly investment', r: 'Expected return', res: 'Future value', gain: 'Estimated returns', kind: 'monthly', est: true },
        lump: { n: 'Lump sum', a: 'Amount invested', r: 'Expected return', res: 'Future value', gain: 'Estimated returns', kind: 'lump', nc: 1, est: true },
        fd: { n: 'Fixed deposit', a: 'Deposit amount', r: 'Interest rate', res: 'Maturity value', gain: 'Interest earned', comp: 1, kind: 'lump', nc: 4, bank: true },
        rd: { n: 'Recurring deposit', a: 'Monthly deposit', r: 'Interest rate', res: 'Maturity value', gain: 'Interest earned', comp: 1, kind: 'monthly', nc: 4, bank: true },
        goal: { n: 'Goal planner', a: 'Goal amount', r: 'Expected return', res: 'Monthly investment needed', gain: 'Estimated returns', kind: 'goal', est: true },
      };
      let mode = 'comp', pu = 'years', nc = 1;
      const a = input({ type: 'number', placeholder: '10000' }), r = input({ type: 'number', placeholder: '7' }), per = input({ type: 'number', placeholder: '5' });
      const fa = field('Principal', a), fr = field('Interest rate (% per year)', r);
      const compWrap = h('div', { class: 'stack' }, h('div', { class: 'h2', style: 'margin:0' }, 'Compounding'));
      const cc = chips([1, 2, 4, 12], nc, (v) => { nc = v; update(); }, (v) => ({ 1: 'Yearly', 2: 'Half-yearly', 4: 'Quarterly', 12: 'Monthly' }[v])); compWrap.append(cc);
      const out = h('div', { class: 'stack' }); let text = ''; const acts = ST.actions('Savings & Interest', () => text);
      let tbl = null;
      const modeSeg = chips(Object.keys(MODES), mode, (m) => {
        mode = m; const M = MODES[m]; nc = M.nc || 1; cc.set(nc); fa.lab.textContent = M.a + ' (' + ST.sym() + ')'; fr.lab.textContent = M.r + ' (% per year)'; compWrap.classList.toggle('hidden', !M.comp); update();
      }, (k) => MODES[k].n);
      const money = (n) => ST.money(n, 0);
      function monthlySim(P, q, months) { let bal = 0; const ys = []; for (let m = 1; m <= months; m++) { bal = (bal + P) * q; if (m % 12 === 0 || m === months) ys.push({ y: Math.ceil(m / 12), inv: P * m, bal }); } return ys; }
      function update() {
        const M = MODES[mode], A = num(a), R = num(r), months = Math.round(num(per) * (pu === 'years' ? 12 : 1)); text = ''; tbl = null;
        if (!(A > 0) || isNaN(R) || R < 0 || !(months > 0)) { out.replaceChildren(cardOf(empty('Enter the amount, the rate and the period.'))); acts.enable(false); return; }
        let ys, fv, inv, label = M.res, sub = `Over ${pu === 'years' ? num(per) + ' years' : months + ' months'} at ${R}% a year`;
        if (M.kind === 'lump') {
          const g = (1 + R / 100 / nc); ys = []; for (let k = 1; k <= Math.ceil(months / 12); k++) { const t = Math.min(12 * k, months) / 12; ys.push({ y: k, inv: A, bal: A * Math.pow(g, nc * t) }); }
          fv = ys[ys.length - 1].bal; inv = A;
        } else if (M.kind === 'monthly') {
          const q = M.comp ? Math.pow(1 + R / 100 / nc, nc / 12) : 1 + R / 1200; ys = monthlySim(A, q, months); fv = ys[ys.length - 1].bal; inv = A * months;
        } else {
          const i = R / 1200, f = i === 0 ? months : ((Math.pow(1 + i, months) - 1) / i) * (1 + i), need = A / f, lumpNow = A / Math.pow(1 + R / 100, months / 12);
          ys = monthlySim(need, 1 + i, months); fv = need; inv = need * months; label = M.res;
          out.replaceChildren(cardOf(rows([label, ST.money(need, 0)], [['Goal amount', money(A)], ['You put in', money(inv)], [M.gain, money(A - inv)], ['Or one lump sum today', money(lumpNow)]])),
            note('This is an estimate at a steady rate. Real returns go up and down and are not guaranteed.'), acts, yearBlock(ys));
          text = `To reach ${money(A)} in ${months} months at ${R}% a year, invest ${money(need)} a month, or ${money(lumpNow)} today.`; acts.enable(true); return;
        }
        const gain = fv - inv;
        const top = card(); top.classList.add('donut-row');
        top.append(h('div', { style: 'flex:1;min-width:0' }, rows([label, money(fv)], []), h('p', { class: 'note', style: 'margin:0' }, sub)), ST.donut([{ v: inv, color: PRIMARY }, { v: gain, color: SECOND }]));
        const det = card(); det.append(ST.legendRow(PRIMARY, `Invested · ${Math.round((inv / fv) * 100)}%`, money(inv)), ST.legendRow(SECOND, `${M.gain} · ${Math.round((gain / fv) * 100)}%`, money(gain)), h('div', { class: 'row' }, h('span', {}, label), h('b', {}, money(fv))));
        out.replaceChildren(top, det, ...(M.est ? [note('This is an estimate at a steady rate. Real returns go up and down and are not guaranteed.')] : M.bank ? [note('Banks may round differently or pay simple interest for part of a period, so check with your bank.')] : []), acts, yearBlock(ys));
        text = `${M.n}: ${label} ${money(fv)} after ${months} months at ${R}% a year. Invested ${money(inv)}, ${M.gain.toLowerCase()} ${money(gain)}.`; acts.enable(true);
      }
      function yearBlock(ys) {
        const body = ys.map((y) => [y.y, fmt(y.inv, 0), fmt(y.bal - y.inv, 0), fmt(y.bal, 0)]);
        return h('div', { class: 'stack' }, h('div', { class: 'h2', style: 'margin:0' }, 'Year by year', h('button', { type: 'button', class: 'btn ghost sm', onclick: () => ST.csv('year-by-year.csv', [['Year', 'Invested', 'Earnings', 'Balance'], ...ys.map((y) => [y.y, y.inv.toFixed(2), (y.bal - y.inv).toFixed(2), y.bal.toFixed(2)])]) }, 'CSV')),
          note('Amounts in ' + ST.sym()), ST.table(['Year', 'Invested', 'Earnings', 'Balance'], body));
      }
      const pf = field('Period', per);
      root.append(modeSeg, fa, fr, h('div', { class: 'stack' }, pf, seg([['years', 'Years'], ['months', 'Months']], pu, (v) => { pu = v; update(); })), compWrap, out);
      compWrap.classList.remove('hidden'); fa.lab.textContent = 'Principal (' + ST.sym() + ')';
      live([a, r, per], update);
    },
  });

  /* ================= Unit Price Compare ================= */
  const UNITS = { g: ['mass', 0.001], kg: ['mass', 1], oz: ['mass', 0.028349523], lb: ['mass', 0.45359237], ml: ['vol', 0.001], L: ['vol', 1], 'fl oz': ['vol', 0.0295735296], items: ['count', 1] };
  const PER = { mass: 'kg', vol: 'litre', count: 'item' };
  register({
    id: 'unitprice', name: 'Unit Price Compare', desc: 'Which pack is cheapest per kg, litre or item', cat: 'calc', icon: 'cart', keywords: 'price compare grocery cheaper per kg litre best value shopping',
    how: {
      steps: ['For each pack, enter its price and how much it holds, and pick the unit.', 'Add up to six packs. Remove one with its delete button.', 'Each pack shows its price per kilogram, litre or item, and the cheapest is marked.', 'Share or save the comparison with the buttons under the result.'],
      tip: "Grams, kilograms, ounces and pounds compare with each other, and so do millilitres, litres and fluid ounces. A pack sold by weight can't be compared with one sold by volume. Fluid ounces are US fluid ounces.",
    },
    render(root) {
      const packs = []; const list = h('div', { class: 'stack' }); const out = card(); let text = ''; const acts = ST.actions('Unit Price Compare', () => text);
      const addBtn = h('button', { type: 'button', class: 'btn ghost', onclick: () => { if (packs.length < 6) { add(); update(); } } }, '+ Add pack');
      function add() {
        const price = input({ type: 'number', placeholder: '0' }), qty = input({ type: 'number', placeholder: '0' }), unit = ST.select(Object.keys(UNITS).map((u) => [u, u]), 'g');
        const per = h('p', { class: 'note', style: 'margin:0' });
        const tag = h('span', { class: 'tag hidden' }, 'Cheapest');
        const del = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Delete pack', onclick: () => { packs.splice(packs.indexOf(p), 1); box.remove(); relabel(); update(); } }, ST.icon('close', 20));
        const title = h('b', { style: 'font:700 20px var(--display)' }, '');
        const box = h('div', { class: 'card pack' }, h('div', { class: 'row', style: 'padding:0;align-items:center' }, title, tag, del), field('Price (' + ST.sym() + ')', price), h('div', { class: 'grid2' }, field('Quantity', qty), field('Unit', unit)), per);
        const p = { price, qty, unit, per, tag, box, title, del };
        [price, qty].forEach((e) => e.addEventListener('input', update)); unit.addEventListener('change', update);
        packs.push(p); list.append(box); relabel();
      }
      function relabel() { packs.forEach((p, i) => { p.title.textContent = 'Pack ' + (i + 1); p.del.classList.toggle('hidden', packs.length <= 2); }); addBtn.classList.toggle('hidden', packs.length >= 6); }
      function update() {
        const vals = packs.map((p) => { const pr = num(p.price), q = num(p.qty), U = UNITS[p.unit.value]; return pr >= 0 && q > 0 ? { dim: U[0], per: pr / (q * U[1]) } : null; });
        packs.forEach((p, i) => { const v = vals[i]; p.per.textContent = v ? `${ST.money(v.per)} per ${PER[v.dim]}` : ''; p.tag.classList.add('hidden'); p.box.classList.remove('best'); });
        const ok = vals.filter(Boolean); text = '';
        if (ok.length < 2) { out.replaceChildren(empty('Enter the price and quantity of at least two packs to compare them.')); acts.enable(false); return; }
        if (new Set(ok.map((v) => v.dim)).size > 1) { out.replaceChildren(warn("These packs can't be compared: one is sold by weight, one by volume or by count.")); acts.enable(false); return; }
        const best = Math.min(...ok.map((v) => v.per)), worst = Math.max(...ok.map((v) => v.per)); let bi = vals.findIndex((v) => v && v.per === best);
        packs[bi].tag.classList.remove('hidden'); packs[bi].box.classList.add('best');
        out.replaceChildren(rows(['Cheapest', 'Pack ' + (bi + 1)], [['Price per ' + PER[ok[0].dim], ST.money(best)], ['Saves up to', worst > best ? fmt((1 - best / worst) * 100, 1) + '% against the dearest' : 'Same price']]));
        text = vals.map((v, i) => (v ? `Pack ${i + 1}: ${ST.money(v.per)} per ${PER[v.dim]}` : null)).filter(Boolean).join('. ') + `. Pack ${bi + 1} is cheapest.`; acts.enable(true);
      }
      add(); add(); root.append(list, addBtn, out, acts); update();
    },
  });

  /* ================= Square Footage ================= */
  register({
    id: 'sqft', name: 'Square Footage', desc: 'Area of a floor, wall or plot, with cost', cat: 'calc', icon: 'area', keywords: 'area square feet metres floor room flooring paint plot rectangle circle triangle trapezoid cost',
    how: {
      steps: ['Pick the shape of the floor, wall or plot.', 'Choose feet and inches, metres or centimetres, and enter each size.', 'Add a price per square foot or per square metre to see the total cost.', 'The area shows in square feet and square metres as you type. Share or save it with the buttons under the result.'],
      tip: 'With feet and inches, you can leave either one empty, as in 12 ft or 8 in. For an L-shaped room, work out two rectangles and add them. Buy a little extra flooring or paint for offcuts.',
    },
    render(root) {
      let shape = 'rect', pu = 'sqm';
      const dg = ST.dimGroup('m', () => update());
      const d = { len: dg.make('Length'), wid: dg.make('Width'), dia: dg.make('Diameter'), base: dg.make('Base'), hgt: dg.make('Height'), p1: dg.make('Parallel side 1'), p2: dg.make('Parallel side 2'), th: dg.make('Height') };
      const SHAPES = { rect: ['Rectangle', ['len', 'wid']], circle: ['Circle', ['dia']], tri: ['Triangle', ['base', 'hgt']], trap: ['Trapezoid', ['p1', 'p2', 'th']] };
      const box = h('div', { class: 'stack' }); const price = input({ type: 'number', placeholder: '0' });
      const out = card(); let text = ''; const acts = ST.actions('Square Footage', () => text);
      function show() { box.replaceChildren(...SHAPES[shape][1].map((k) => d[k].el)); update(); }
      function update() {
        const v = SHAPES[shape][1].map((k) => d[k].get()); text = '';
        if (v.some(isNaN) || v.some((x) => x < 0)) { out.replaceChildren(empty('Enter every size of the shape to see its area.')); acts.enable(false); return; }
        const area = shape === 'rect' ? v[0] * v[1] : shape === 'circle' ? (Math.PI * v[0] * v[0]) / 4 : shape === 'tri' ? (v[0] * v[1]) / 2 : ((v[0] + v[1]) / 2) * v[2];
        const sqft = area / 0.09290304, big = dg.unit === 'ftin';
        const pr = num(price), cost = isNaN(pr) ? NaN : pr * (pu === 'sqm' ? area : sqft);
        const f4 = (n) => fmt(n, 4);
        out.replaceChildren(rows(['Area · ' + SHAPES[shape][0], big ? f4(sqft) + ' sq ft' : f4(area) + ' m²'], [[big ? 'Area' : 'Area', big ? f4(area) + ' m²' : f4(sqft) + ' sq ft'], ...(isNaN(cost) ? [] : [['Total cost', ST.money(cost, 2)]])]));
        text = `${SHAPES[shape][0]}: ${f4(area)} m² (${f4(sqft)} sq ft)${isNaN(cost) ? '' : '. Total cost ' + ST.money(cost, 2)}.`; acts.enable(true);
      }
      root.append(h('div', { class: 'h2', style: 'margin:0' }, 'Shape'), seg(Object.keys(SHAPES).map((k) => [k, SHAPES[k][0]]), shape, (v) => { shape = v; show(); }),
        h('div', { class: 'h2', style: 'margin:0' }, 'Measure in'), seg([['ftin', 'ft + in'], ['m', 'm'], ['cm', 'cm']], 'm', (v) => dg.set(v)), box,
        h('div', { class: 'grid2', style: 'align-items:end' }, field('Price (' + ST.sym() + ', optional)', price), seg([['sqft', 'per sq ft'], ['sqm', 'per m²']], pu, (v) => { pu = v; update(); })),
        note('Optional. Adds the total cost.'), out, acts);
      price.addEventListener('input', update); Object.values(d).forEach((x) => x.inputs.forEach((e) => e.addEventListener('input', update))); show();
    },
  });
})();
