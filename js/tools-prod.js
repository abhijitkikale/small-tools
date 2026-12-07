/* Small Tools - productivity: Counter, Stopwatch, Countdown Timer, Decide, Random Number */
(function () {
  'use strict';
  const { h, fmt, num, field, input, seg, chips, register, pad, randInt, copy, toggle, btn } = ST;

  /* ---------- Random number ---------- */
  register({
    id: 'random', desc: 'Random numbers, with or without repeats', name: 'Random Number', cat: 'prod', icon: 'dice', keywords: 'lottery raffle draw integer',
    how: {
      steps: [
        'Set the smallest and largest number (both can be picked).',
        'Choose how many numbers you want.',
        'Turn on “No repeats” for a raffle-style draw, then tap Generate.',
      ],
      tip: 'With “No repeats” you cannot ask for more numbers than the size of the range.',
    },
    render(root) {
      let unique = false, last = [];
      const lo = input({ type: 'number', value: 1 }), hi = input({ type: 'number', value: 100 }), cnt = input({ type: 'number', value: 1 });
      const out = h('div', { class: 'card' }, h('p', { class: 'empty' }, 'Tap Generate.'));
      function generate() {
        let a = Math.floor(num(lo)), b = Math.floor(num(hi)), n = Math.floor(num(cnt));
        if (isNaN(a) || isNaN(b) || isNaN(n) || n < 1) { ST.toast('Check the numbers'); return; }
        if (a > b) [a, b] = [b, a];
        n = Math.min(n, 200);
        const size = b - a + 1;
        if (unique && n > size) { ST.toast(`Only ${fmt(size, 0)} different numbers fit`); return; }
        const res = [], seen = new Set();
        while (res.length < n) {
          const v = a + randInt(size);
          if (unique && seen.has(v)) continue;
          seen.add(v); res.push(v);
        }
        last = res;
        out.replaceChildren(
          res.length === 1 ? h('div', { class: 'num-big' }, String(res[0])) : h('div', { class: 'nums' }, res.map((v) => h('span', {}, String(v)))),
          h('div', { class: 'btns', style: 'margin-top:14px' }, btn('Copy', () => copy(res.join(', ')), 'ghost sm')));
      }
      root.append(h('div', { class: 'grid2' }, field('From', lo), field('To', hi)), field('How many', cnt),
        toggle('No repeats', false, (v) => { unique = v; }), btn('Generate', generate), out);
    },
  });
})();
