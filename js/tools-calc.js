/* Small Tools - calculators: Discount, Age, Date */
(function () {
  'use strict';
  const { h, fmt, num, field, input, seg, chips, rows, live, register, pad, parseDate, todayISO, dstr, ref } = ST;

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
