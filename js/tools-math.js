/* Small Tools - maths pack: Graph lab, Linear equations, Quadratic, Cubic, Permutation, Combination */
(function () {
  'use strict';
  const { h, rows, register, seg, input, field, btn, copy } = ST;
  const M = ST.math;
  const kv = ST.store.data.kv;
  const f8 = (v) => M.fmt(v, 9);
  const withFrac = (v) => { const fr = Number.isFinite(v) ? M.fraction(v) : null; return f8(v) + (fr ? '  (' + fr + ')' : ''); };
  const empty = (t) => h('p', { class: 'empty' }, t);
  const cplx = (re, im) => {
    re = M.snap(re); im = M.snap(im);
    if (Math.abs(im) < 1e-12) return f8(re);
    const i = f8(Math.abs(im)) + 'i';
    if (Math.abs(re) < 1e-12) return (im < 0 ? '−' : '') + i;
    return f8(re) + (im < 0 ? ' − ' : ' + ') + i;
  };
  const pnum = (el) => { const t = el.value.trim(); if (!t) return NaN; try { const v = M.evaluate(t); return typeof v === 'number' ? v : NaN; } catch (e) { return NaN; } };
  const COLORS = ['#d9480f', '#1c7ed6', '#2f9e44'];
  const canvas = (hgt) => h('canvas', { class: 'plot', style: 'height:' + (hgt || 240) + 'px', 'aria-hidden': 'true' });
  // Draw once the canvas has a size, and again on resize.
  function watch(cv, draw) {
    const go = () => { if (cv.clientWidth) draw(); };
    const ro = new ResizeObserver(go); ro.observe(cv);
    const th = new MutationObserver(go); th.observe(document.documentElement, { attributes: true });
    requestAnimationFrame(go);
    return () => { ro.disconnect(); th.disconnect(); };
  }
  const bigText = (b) => {
    const s = b.toString();
    const g = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return g;
  };
  const sci = (b) => {
    const s = b.toString();
    if (s.length <= 15) return null;
    return s[0] + '.' + s.slice(1, 6) + '×10^' + (s.length - 1);
  };
  const BF = (n) => { let r = 1n; for (let i = 2n; i <= n; i++) r *= i; return r; };
  const BC = (n, r) => { if (r < 0n || r > n) return 0n; if (r > n - r) r = n - r; let v = 1n; for (let i = 1n; i <= r; i++) v = (v * (n - r + i)) / i; return v; };
  const BP = (n, r) => { if (r < 0n || r > n) return 0n; let v = 1n; for (let i = 0n; i < r; i++) v *= n - i; return v; };
  const bigOut = (label, b, extra) => {
    const list = [];
    const s = sci(b);
    if (s) list.push(['In short', s]);
    (extra || []).forEach((x) => list.push(x));
    return rows([label, bigText(b)], list);
  };
  const wholeNum = (el, name, max) => {
    const v = pnum(el);
    if (Number.isNaN(v)) return null;
    if (!Number.isInteger(v) || v < 0) throw new Error(name + ' must be a whole number, 0 or more.');
    if (v > max) throw new Error(name + ' can be at most ' + max + ' here.');
    return BigInt(v);
  };

  /* ================= Graph lab ================= */
  register({
    id: 'graph', name: 'Graph lab', desc: 'Plot up to three functions with sliders', cat: 'math', icon: 'graph',
    keywords: 'plot function curve chart equation sliders trace table y=',
    how: {
      steps: [
        'Type a function of x, such as sin(x) or x^2 − 3. Add a second or third line to compare.',
        'Use a, b and c as sliders: try a*sin(b*x). Sliders appear when you use them.',
        'Drag the graph to move, pinch or use + and − to zoom, and tap it to read a point.',
      ],
      tip: 'Angles are in radians. Fit shows the whole shape of the first function.',
    },
    render(root) {
      const saved = kv.graphFx || ['sin(x)', 'x^2/4', ''];
      const fxs = [0, 1, 2].map((i) => { const e = h('input', { class: 'inp mono', type: 'text', value: saved[i] || '', placeholder: i ? 'Another function (optional)' : 'y = sin(x)', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Function ' + (i + 1) }); return e; });
      const params = { a: 1, b: 1, c: 1 };
      const sliders = h('div', { class: 'stack' });
      const sliderEls = {};
      ['a', 'b', 'c'].forEach((p) => {
        const r = h('input', { type: 'range', min: -10, max: 10, step: 0.1, value: 1, 'aria-label': 'Value of ' + p });
        const o = h('b', { class: 'mono' }, '1');
        r.addEventListener('input', () => { params[p] = +r.value; o.textContent = r.value; draw(); });
        sliderEls[p] = h('div', { class: 'slider hidden' }, h('span', { class: 'mono' }, p + ' ='), r, o);
        sliders.append(sliderEls[p]);
      });
      const cv = canvas(300);
      cv.style.touchAction = 'none';
      const read = h('div', { class: 'plot-read' }, 'Tap the graph to read a point.');
      let view = { xmin: -10, xmax: 10, ymin: -6.5, ymax: 6.5 };
      let tracePt = null, compiled = [], errText = '';
      function compileAll() {
        compiled = []; errText = '';
        fxs.forEach((e, i) => {
          const t = e.value.trim();
          if (!t) return;
          try {
            const c = M.compile(t.replace(/^\s*y\s*=/i, ''));
            const bad = [...c.vars].filter((v) => !['x', 'a', 'b', 'c'].includes(v));
            if (bad.length) throw new Error('Unknown ' + bad.join(', '));
            compiled.push({ c, color: COLORS[i], i, f: (x) => c.f({ x, ...params }) });
          } catch (x) { errText = 'Line ' + (i + 1) + ': ' + x.message; }
        });
        const used = new Set(); compiled.forEach((k) => k.c.vars.forEach((v) => used.add(v)));
        ['a', 'b', 'c'].forEach((p) => sliderEls[p].classList.toggle('hidden', !used.has(p)));
        kv.graphFx = fxs.map((e) => e.value); ST.store.save();
      }
      function draw() {
        if (!cv.clientWidth) return;
        const pts = [];
        if (tracePt) compiled.forEach((k) => { const y = k.f(tracePt.x); if (Number.isFinite(y)) pts.push({ x: tracePt.x, y, color: k.color }); });
        ST.plot(cv, compiled.map((k) => ({ f: k.f, color: k.color })), view, { points: pts });
        legend.replaceChildren(...compiled.map((k) => h('span', { class: 'lg' }, h('i', { style: 'background:' + k.color }), 'y = ' + M.toText(k.c.ast))), errText ? h('span', { class: 'warn' }, errText) : '');
        if (tracePt) read.textContent = 'x = ' + f8(tracePt.x) + (pts.length ? '   ' + pts.map((p) => 'y = ' + f8(p.y)).join('   ') : '');
      }
      const legend = h('div', { class: 'legend' });
      function zoom(k, cx, cy) {
        const mx = cx == null ? (view.xmin + view.xmax) / 2 : cx, my = cy == null ? (view.ymin + view.ymax) / 2 : cy;
        view = { xmin: mx + (view.xmin - mx) * k, xmax: mx + (view.xmax - mx) * k, ymin: my + (view.ymin - my) * k, ymax: my + (view.ymax - my) * k };
        draw();
      }
      function reset() { view = { xmin: -10, xmax: 10, ymin: -6.5, ymax: 6.5 }; const asp = cv.clientHeight / (cv.clientWidth || 1); const w = 20; view.ymin = -w * asp / 2; view.ymax = w * asp / 2; draw(); }
      function fit() {
        const k = compiled[0]; if (!k) return;
        let lo = Infinity, hi = -Infinity;
        for (let i = 0; i <= 200; i++) { const y = k.f(view.xmin + ((view.xmax - view.xmin) * i) / 200); if (Number.isFinite(y) && Math.abs(y) < 1e6) { lo = Math.min(lo, y); hi = Math.max(hi, y); } }
        if (!Number.isFinite(lo)) return;
        if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
        const pad = (hi - lo) * 0.12; view.ymin = lo - pad; view.ymax = hi + pad; draw();
      }
      // pointer: one finger pans, two fingers pinch
      const ptrs = new Map(); let last = null, moved = 0, pinch0 = 0;
      const toData = (e) => { const r = cv.getBoundingClientRect(); return { x: view.xmin + ((e.clientX - r.left) / r.width) * (view.xmax - view.xmin), y: view.ymax - ((e.clientY - r.top) / r.height) * (view.ymax - view.ymin) }; };
      cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, e); last = e; moved = 0; pinch0 = 0; });
      cv.addEventListener('pointermove', (e) => {
        if (!ptrs.has(e.pointerId)) return;
        const r = cv.getBoundingClientRect();
        if (ptrs.size === 2) {
          ptrs.set(e.pointerId, e);
          const [p, q] = [...ptrs.values()]; const d = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY);
          if (pinch0) { const mid = toData({ clientX: (p.clientX + q.clientX) / 2, clientY: (p.clientY + q.clientY) / 2 }); zoom(pinch0 / d, mid.x, mid.y); }
          pinch0 = d; moved = 99; return;
        }
        const dx = ((e.clientX - last.clientX) / r.width) * (view.xmax - view.xmin), dy = ((e.clientY - last.clientY) / r.height) * (view.ymax - view.ymin);
        moved += Math.abs(e.clientX - last.clientX) + Math.abs(e.clientY - last.clientY);
        view = { xmin: view.xmin - dx, xmax: view.xmax - dx, ymin: view.ymin + dy, ymax: view.ymax + dy };
        ptrs.set(e.pointerId, e); last = e; draw();
      });
      const up = (e) => { if (ptrs.has(e.pointerId) && ptrs.size === 1 && moved < 6) { tracePt = toData(e); draw(); } ptrs.delete(e.pointerId); pinch0 = 0; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); });
      cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = toData(e); zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, p.x, p.y); }, { passive: false });
      fxs.forEach((e) => e.addEventListener('input', () => { compileAll(); tracePt = null; draw(); }));
      // table + evaluate
      const tFrom = input({ type: 'number', value: '-3' }), tStep = input({ type: 'number', value: '1' });
      const table = h('div', { class: 'card' });
      function paintTable() {
        const a = pnum(tFrom), s = pnum(tStep);
        if (!compiled.length || Number.isNaN(a) || !(s > 0)) { table.replaceChildren(empty('Add a function to see a table of values.')); return; }
        const head = h('div', { class: 'trow thead' }, h('span', {}, 'x'), ...compiled.map((k) => h('span', { style: 'color:' + k.color }, 'y' + (k.i + 1))));
        const body = Array.from({ length: 11 }, (_, i) => { const x = a + i * s; return h('div', { class: 'trow' }, h('span', {}, f8(M.snap(x))), ...compiled.map((k) => { const y = k.f(x); return h('span', {}, Number.isFinite(y) ? f8(M.snap(y)) : '—'); })); });
        table.replaceChildren(head, ...body);
      }
      [tFrom, tStep].forEach((e) => e.addEventListener('input', paintTable));
      fxs.forEach((e) => e.addEventListener('input', paintTable));
      const ctl = h('div', { class: 'mem-row' },
        h('button', { type: 'button', class: 'chip', onclick: () => zoom(1 / 1.4), 'aria-label': 'Zoom in' }, '+'),
        h('button', { type: 'button', class: 'chip', onclick: () => zoom(1.4), 'aria-label': 'Zoom out' }, '−'),
        h('button', { type: 'button', class: 'chip', onclick: fit }, 'Fit'),
        h('button', { type: 'button', class: 'chip', onclick: reset }, 'Reset'));
      root.append(h('div', { class: 'stack' }, ...fxs, sliders, cv, read, ctl, legend,
        h('div', { class: 'grid2' }, ST.field('Table starts at x', tFrom), ST.field('Step', tStep)), table));
      compileAll(); reset(); paintTable();
      const off = watch(cv, reset);
      return off;
    },
  });

  /* ================= Linear equations ================= */
  register({
    id: 'linear', name: 'Linear equations', desc: 'Solve 2 to 4 unknowns with steps', cat: 'math', icon: 'matrix',
    keywords: 'simultaneous system gauss elimination matrix solve equations determinant',
    how: {
      steps: [
        'Choose how many unknowns you have (2, 3 or 4).',
        'Enter each equation as its coefficients. For 2x + 3y = 8, type 2, 3 and 8.',
        'See the solution, or whether there is none or endless solutions, with the row steps.',
      ],
      tip: 'Fractions work in every box, for example 1/2. Leave a coefficient at 0 when a letter is missing.',
    },
    render(root) {
      let n = kv.linN || 3;
      const names = ['x', 'y', 'z', 'w'];
      const grid = h('div', { class: 'mat' });
      const out = h('div', { class: 'card' });
      let cells = [];
      const sample = { 2: [[2, 1, 5], [1, -1, 1]], 3: [[2, 1, -1, 8], [-3, -1, 2, -11], [-2, 1, 2, -3]], 4: [[1, 1, 1, 1, 10], [0, 2, 0, 1, 9], [1, 0, 3, 0, 14], [0, 1, 1, 4, 21]] };
      function build() {
        cells = [];
        grid.style.setProperty('--cols', n + 1);
        grid.replaceChildren(...Array.from({ length: n }, (_, r) => h('div', { class: 'mrow' },
          ...Array.from({ length: n + 1 }, (_, c) => {
            const e = h('input', { class: 'inp mcell', type: 'text', inputmode: 'text', placeholder: '0', autocomplete: 'off', 'aria-label': c < n ? `Equation ${r + 1}, ${names[c]}` : `Equation ${r + 1}, right side`, value: (kv.linData && kv.linData[n] && kv.linData[n][r] && kv.linData[n][r][c]) || '' });
            e.addEventListener('input', () => { save(); solve(); });
            cells.push(e);
            return h('span', { class: 'mwrap' }, e, h('span', { class: 'mlab' }, c < n ? names[c] + (c < n - 1 ? ' +' : ' =') : ''));
          }))));
        solve();
      }
      function save() { kv.linData = kv.linData || {}; kv.linData[n] = Array.from({ length: n }, (_, r) => Array.from({ length: n + 1 }, (_, c) => cells[r * (n + 1) + c].value)); ST.store.save(); }
      const readVal = (e) => { const t = e.value.trim(); if (!t) return 0; const v = pnum(e); return v; };
      function solve() {
        const A = Array.from({ length: n }, (_, r) => Array.from({ length: n + 1 }, (_, c) => readVal(cells[r * (n + 1) + c])));
        if (A.some((r) => r.some((v) => Number.isNaN(v)))) { out.replaceChildren(h('p', { class: 'warn' }, 'One of the boxes is not a number.')); return; }
        if (cells.every((e) => !e.value.trim())) { out.replaceChildren(empty('Enter the coefficients, or tap Fill in an example.')); return; }
        const steps = [];
        const show = (M2) => M2.map((r) => r.map((v, c) => (c === n ? '│ ' : '') + String(f8(M.snap(v))).padStart(8)).join(' ')).join('\n');
        steps.push('Start\n' + show(A));
        const eps = 1e-9; let row = 0; const pivots = [];
        for (let col = 0; col < n && row < n; col++) {
          let best = row; for (let r = row + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[best][col])) best = r;
          if (Math.abs(A[best][col]) < eps) continue;
          if (best !== row) { [A[best], A[row]] = [A[row], A[best]]; steps.push(`Swap row ${row + 1} and row ${best + 1}\n` + show(A)); }
          const p = A[row][col];
          if (Math.abs(p - 1) > eps) { A[row] = A[row].map((v) => v / p); steps.push(`Divide row ${row + 1} by ${f8(M.snap(p))}\n` + show(A)); }
          for (let r = 0; r < n; r++) if (r !== row && Math.abs(A[r][col]) > eps) { const k = A[r][col]; A[r] = A[r].map((v, c) => v - k * A[row][c]); steps.push(`Row ${r + 1} − ${f8(M.snap(k))} × row ${row + 1}\n` + show(A)); }
          pivots.push(col); row++;
        }
        const inconsistent = A.some((r) => r.slice(0, n).every((v) => Math.abs(v) < eps) && Math.abs(r[n]) > 1e-7);
        const stepBox = h('details', { class: 'steps' }, h('summary', {}, 'Show the row steps'), h('pre', {}, steps.join('\n\n')));
        if (inconsistent) { out.replaceChildren(rows(['Solution', 'none'], [['Why', 'The equations contradict each other']]), stepBox); return; }
        if (pivots.length < n) {
          const free = names.slice(0, n).filter((_, i) => !pivots.includes(i));
          out.replaceChildren(rows(['Solutions', 'infinitely many'], [['Rank', `${pivots.length} of ${n}`], ['Free to choose', free.join(', ')]]),
            h('p', { class: 'hint' }, 'The equations are not all independent, so some unknowns can take any value. The reduced rows below show how the others depend on them.'), h('pre', { class: 'plain' }, show(A)), stepBox);
          return;
        }
        const sol = A.map((r) => M.snap(r[n]));
        let det = 1; // determinant of the original, via a second pass
        const D = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => readVal(cells[r * (n + 1) + c])));
        for (let c = 0; c < n; c++) { let b = c; for (let r = c + 1; r < n; r++) if (Math.abs(D[r][c]) > Math.abs(D[b][c])) b = r; if (Math.abs(D[b][c]) < 1e-12) { det = 0; break; } if (b !== c) { [D[b], D[c]] = [D[c], D[b]]; det = -det; } det *= D[c][c]; for (let r = c + 1; r < n; r++) { const k = D[r][c] / D[c][c]; for (let j = c; j < n; j++) D[r][j] -= k * D[c][j]; } }
        out.replaceChildren(rows(['Unique solution', sol.map((v, i) => `${names[i]} = ${f8(v)}`).join(',  ')], [...sol.map((v, i) => [names[i], withFrac(v)]), ['Determinant', f8(M.snap(det))]]), stepBox,
          h('button', { type: 'button', class: 'linkish', onclick: () => copy(sol.map((v, i) => `${names[i]} = ${f8(v)}`).join(', ')) }, 'Copy answer'));
      }
      const nSeg = seg([['2', '2 unknowns'], ['3', '3 unknowns'], ['4', '4 unknowns']], String(n), (v) => { n = +v; kv.linN = n; ST.store.save(); build(); });
      const ex = h('button', { type: 'button', class: 'linkish', onclick: () => { cells.forEach((e, i) => { e.value = sample[n][Math.floor(i / (n + 1))][i % (n + 1)]; }); save(); solve(); } }, 'Fill in an example');
      root.append(h('div', { class: 'stack' }, nSeg, grid, ex, out));
      build();
    },
  });

  /* ================= Quadratic ================= */
  register({
    id: 'quadratic', name: 'Quadratic', desc: 'Roots, vertex and graph of ax² + bx + c', cat: 'math', icon: 'quad',
    keywords: 'parabola roots discriminant vertex factor complex solve ax2',
    how: {
      steps: ['Enter a, b and c from ax² + bx + c = 0.', 'Read the roots, the discriminant, the vertex and the factored form.', 'The graph shows where the curve crosses the x axis.'],
      tip: 'If the discriminant is negative the roots are complex numbers, shown with i.',
    },
    render(root) {
      const a = input({ type: 'text', inputmode: 'text', placeholder: 'a', value: kv.qa || '1' }), b = input({ type: 'text', inputmode: 'text', placeholder: 'b', value: kv.qb || '-3' }), c = input({ type: 'text', inputmode: 'text', placeholder: 'c', value: kv.qc || '2' });
      const out = h('div', { class: 'card' }); const cv = canvas(220); const plotWrap = h('div', { class: 'hidden' }, cv);
      let ctx = null;
      function update() {
        kv.qa = a.value; kv.qb = b.value; kv.qc = c.value; ST.store.save();
        const A = pnum(a), B = pnum(b), C = pnum(c);
        ctx = null; plotWrap.classList.add('hidden');
        if ([A, B, C].some(Number.isNaN)) { out.replaceChildren(empty('Enter a, b and c.')); return; }
        if (A === 0) {
          if (B === 0) { out.replaceChildren(rows(['Result', C === 0 ? 'every x works' : 'no solution'], [['Why', 'a and b are both 0']])); return; }
          out.replaceChildren(rows(['Linear: one root', 'x = ' + f8(-C / B)], [['Note', 'a = 0, so this is a straight line']])); return;
        }
        const D = B * B - 4 * A * C, vx = -B / (2 * A), vy = A * vx * vx + B * vx + C;
        const list = [['Discriminant b² − 4ac', f8(D)]];
        let hero, steps;
        if (D > 1e-12) {
          const s = Math.sqrt(D), x1 = (-B - s) / (2 * A), x2 = (-B + s) / (2 * A);
          hero = ['Two real roots', `${f8(Math.min(x1, x2))},  ${f8(Math.max(x1, x2))}`];
          list.push(['Factored form', `${f8(A)}(x ${x1 > 0 ? '−' : '+'} ${f8(Math.abs(M.snap(x1)))})(x ${x2 > 0 ? '−' : '+'} ${f8(Math.abs(M.snap(x2)))})`]);
          steps = `x = (−b ± √D) / 2a\n  = (${f8(-B)} ± √${f8(D)}) / ${f8(2 * A)}`;
        } else if (Math.abs(D) <= 1e-12) {
          hero = ['One repeated root', 'x = ' + f8(vx)]; steps = 'D = 0, so x = −b / 2a';
        } else {
          const s = Math.sqrt(-D) / (2 * Math.abs(A));
          hero = ['Two complex roots', `${cplx(vx, s)},  ${cplx(vx, -s)}`];
          steps = `D < 0, so x = −b/2a ± i√(−D)/2a\n  = ${f8(vx)} ± ${f8(s)}i`;
        }
        list.push(['Vertex', `(${f8(M.snap(vx))}, ${f8(M.snap(vy))})`], ['Axis of symmetry', 'x = ' + f8(M.snap(vx))], ['Opens', A > 0 ? 'upward (minimum)' : 'downward (maximum)'], ['Crosses y axis at', f8(C)], ['Sum of roots', f8(-B / A)], ['Product of roots', f8(C / A)]);
        out.replaceChildren(rows(hero, list), h('details', { class: 'steps' }, h('summary', {}, 'Show the working'), h('pre', {}, steps)));
        plotWrap.classList.remove('hidden');
        ctx = { A, B, C, vx, vy, D };
        requestAnimationFrame(draw);
      }
      function draw() {
        if (!ctx || !cv.clientWidth) return;
        const { A, B, C, vx, vy, D } = ctx;
        const span = Math.max(4, Math.sqrt(Math.abs(D)) / Math.abs(A) * 1.6 + 2, Math.abs(vx) * 0.5 + 3);
        const xmin = vx - span, xmax = vx + span;
        const f = (x) => A * x * x + B * x + C;
        const ys = [vy, f(xmin), f(xmax), 0]; let ymin = Math.min(...ys), ymax = Math.max(...ys);
        if (A > 0) ymax = Math.min(ymax, vy + span * span * Math.abs(A) * 0.9 + 1); else ymin = Math.max(ymin, vy - span * span * Math.abs(A) * 0.9 - 1);
        const padY = (ymax - ymin) * 0.15 + 0.5;
        const pts = [{ x: vx, y: vy, color: COLORS[1] }];
        if (D >= 0) [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)].forEach((x) => pts.push({ x, y: 0, color: COLORS[0] }));
        ST.plot(cv, [{ f, color: COLORS[1] }], { xmin, xmax, ymin: ymin - padY, ymax: ymax + padY }, { points: pts });
      }
      ST.live([a, b, c], update);
      root.append(h('div', { class: 'stack' }, h('p', { class: 'eq-title' }, 'ax² + bx + c = 0'), h('div', { class: 'grid3' }, field('a', a), field('b', b), field('c', c)), out, plotWrap));
      return watch(cv, draw);
    },
  });

  /* ================= Cubic ================= */
  register({
    id: 'cubic', name: 'Cubic', desc: 'All roots, turning points and graph', cat: 'math', icon: 'graph',
    keywords: 'cubic cardano third degree polynomial roots turning inflection ax3',
    how: {
      steps: ['Enter a, b, c and d from ax³ + bx² + cx + d = 0.', 'Read all three roots, real or complex, and the turning points.', 'The graph marks the real roots and turning points.'],
      tip: 'A cubic always has at least one real root. If a is 0 the tool treats it as a quadratic.',
    },
    render(root) {
      const mk = (k, ph, def) => input({ type: 'text', inputmode: 'text', placeholder: ph, value: kv[k] != null ? kv[k] : def });
      const a = mk('ca', 'a', '1'), b = mk('cb', 'b', '-6'), c = mk('cc', 'c', '11'), d = mk('cd', 'd', '-6');
      const out = h('div', { class: 'card' }); const cv = canvas(240); const plotWrap = h('div', { class: 'hidden' }, cv);
      let ctx = null;
      function roots3(A, B, C, D) {
        const p = (3 * A * C - B * B) / (3 * A * A), q = (2 * B ** 3 - 9 * A * B * C + 27 * A * A * D) / (27 * A ** 3), sh = -B / (3 * A);
        const disc = (q * q) / 4 + (p ** 3) / 27;
        if (Math.abs(p) < 1e-14 && Math.abs(q) < 1e-14) return [[sh, 0], [sh, 0], [sh, 0]];
        if (disc > 1e-12) {
          const s = Math.sqrt(disc), u = Math.cbrt(-q / 2 + s), v = Math.cbrt(-q / 2 - s), t = u + v;
          return [[t + sh, 0], [-t / 2 + sh, (Math.sqrt(3) / 2) * (u - v)], [-t / 2 + sh, -(Math.sqrt(3) / 2) * (u - v)]];
        }
        if (Math.abs(disc) <= 1e-12) { const u = Math.cbrt(-q / 2); return [[2 * u + sh, 0], [-u + sh, 0], [-u + sh, 0]]; }
        const r = Math.sqrt(-(p ** 3) / 27), phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r)))), m = 2 * Math.cbrt(r);
        return [0, 1, 2].map((k) => [m * Math.cos((phi + 2 * Math.PI * k) / 3) + sh, 0]);
      }
      function update() {
        kv.ca = a.value; kv.cb = b.value; kv.cc = c.value; kv.cd = d.value; ST.store.save();
        const [A, B, C, D] = [a, b, c, d].map(pnum);
        ctx = null; plotWrap.classList.add('hidden');
        if ([A, B, C, D].some(Number.isNaN)) { out.replaceChildren(empty('Enter a, b, c and d.')); return; }
        if (A === 0) { out.replaceChildren(h('p', { class: 'warn' }, 'a is 0, so this is a quadratic. Use the Quadratic tool, or set a to a non-zero number.')); return; }
        let r = roots3(A, B, C, D).map(([re, im]) => {
          // polish real roots with Newton steps
          if (Math.abs(im) < 1e-9) { let x = re; for (let i = 0; i < 4; i++) { const f = ((A * x + B) * x + C) * x + D, df = (3 * A * x + 2 * B) * x + C; if (Math.abs(df) > 1e-12) x -= f / df; } return [x, 0]; }
          return [re, im];
        });
        r.sort((p, q) => (Math.abs(p[1]) < 1e-9 ? 0 : 1) - (Math.abs(q[1]) < 1e-9 ? 0 : 1) || p[0] - q[0]);
        const realCount = r.filter((z) => Math.abs(z[1]) < 1e-9).length;
        const list = r.map((z, i) => ['Root ' + (i + 1), cplx(z[0], z[1])]);
        const disc18 = 18 * A * B * C * D - 4 * B ** 3 * D + B * B * C * C - 4 * A * C ** 3 - 27 * A * A * D * D;
        list.push(['Discriminant', f8(M.snap(disc18))]);
        const dd = 4 * B * B - 12 * A * C, turns = [];
        if (dd > 1e-12) [(-2 * B - Math.sqrt(dd)) / (6 * A), (-2 * B + Math.sqrt(dd)) / (6 * A)].forEach((x) => { const y = ((A * x + B) * x + C) * x + D; const s2 = 6 * A * x + 2 * B; turns.push({ x, y }); list.push([s2 > 0 ? 'Local minimum' : 'Local maximum', `(${f8(M.snap(x))}, ${f8(M.snap(y))})`]); });
        else list.push(['Turning points', 'none (always rising or falling)']);
        const ix = -B / (3 * A), iy = ((A * ix + B) * ix + C) * ix + D;
        list.push(['Inflection point', `(${f8(M.snap(ix))}, ${f8(M.snap(iy))})`], ['Crosses y axis at', f8(D)], ['Sum of roots', f8(-B / A)], ['Product of roots', f8(-D / A)]);
        out.replaceChildren(rows([realCount === 3 ? 'Three real roots' : 'One real, two complex roots', r.map((z) => cplx(z[0], z[1])).join(',  ')], list));
        plotWrap.classList.remove('hidden');
        ctx = { A, B, C, D, r, turns, ix, iy };
        requestAnimationFrame(draw);
      }
      function draw() {
        if (!ctx || !cv.clientWidth) return;
        const { A, B, C, D, r, turns, ix } = ctx;
        const xs = [...r.filter((z) => Math.abs(z[1]) < 1e-9).map((z) => z[0]), ...turns.map((t) => t.x), ix];
        let xmin = Math.min(...xs), xmax = Math.max(...xs); const w = Math.max(xmax - xmin, 2);
        xmin -= w * 0.4 + 0.5; xmax += w * 0.4 + 0.5;
        const f = (x) => ((A * x + B) * x + C) * x + D;
        let ymin = Infinity, ymax = -Infinity; [...xs, 0].forEach((x) => { const y = f(x); ymin = Math.min(ymin, y, 0); ymax = Math.max(ymax, y, 0); });
        const ext = Math.max(Math.abs(f(xmin)), Math.abs(f(xmax)));
        const lim = Math.max(ymax - ymin, 1) * 1.1; const pad = lim * 0.2 + 0.5;
        ST.plot(cv, [{ f, color: COLORS[1] }], { xmin, xmax, ymin: Math.max(ymin - pad, -ext), ymax: Math.min(ymax + pad, ext) }, { points: [...r.filter((z) => Math.abs(z[1]) < 1e-9).map((z) => ({ x: z[0], y: 0, color: COLORS[0] })), ...turns.map((t) => ({ x: t.x, y: t.y, color: COLORS[2] }))] });
      }
      ST.live([a, b, c, d], update);
      root.append(h('div', { class: 'stack' }, h('p', { class: 'eq-title' }, 'ax³ + bx² + cx + d = 0'), h('div', { class: 'grid2' }, field('a', a), field('b', b), field('c', c), field('d', d)), out, plotWrap));
      return watch(cv, draw);
    },
  });

  /* ================= Permutation ================= */
  register({
    id: 'permutation', name: 'Permutation', desc: 'nPr, repeats, word arrangements, circular', cat: 'math', icon: 'perm',
    keywords: 'arrangements order factorial npr anagram circular seating',
    how: {
      steps: ['Pick a kind: ordered picks (nPr), picks with repeats, arrangements of a word, or seating in a circle.', 'Enter the numbers or the word.', 'The count appears with the formula, even for very large answers.'],
      tip: 'Order matters in a permutation: choosing A then B is different from B then A. If order does not matter, use Combination.',
    },
    render(root) {
      let mode = kv.permMode || 'npr';
      const n = input({ type: 'number', placeholder: 'e.g. 10', value: kv.pn || '' }), r = input({ type: 'number', placeholder: 'e.g. 3', value: kv.pr || '' });
      const word = h('input', { class: 'inp mono', type: 'text', placeholder: 'e.g. BANANA', value: kv.pw || '', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false' });
      const fN = field('Items to choose from (n)', n), fR = field('Items chosen (r)', r), fW = field('Word or letters', word, 'Repeated letters are handled for you.');
      const out = h('div', { class: 'card' });
      function update() {
        kv.pn = n.value; kv.pr = r.value; kv.pw = word.value; kv.permMode = mode; ST.store.save();
        fN.classList.toggle('hidden', mode === 'word'); fR.classList.toggle('hidden', mode === 'word' || mode === 'circ'); fW.classList.toggle('hidden', mode !== 'word');
        fN.lab.textContent = mode === 'circ' ? 'People or objects (n)' : 'Items to choose from (n)';
        try {
          if (mode === 'word') {
            const w = word.value.replace(/\s+/g, '').toUpperCase();
            if (!w) return out.replaceChildren(empty('Type a word or some letters.'));
            if (w.length > 60) throw new Error('Use at most 60 letters here.');
            const cnt = {}; [...w].forEach((ch) => { cnt[ch] = (cnt[ch] || 0) + 1; });
            let den = 1n; Object.values(cnt).forEach((k) => { den *= BF(BigInt(k)); });
            const total = BF(BigInt([...w].length)) / den;
            const rep = Object.entries(cnt).filter(([, k]) => k > 1);
            return out.replaceChildren(bigOut('Different arrangements', total, [['Letters', String([...w].length)], ['Formula', rep.length ? `${[...w].length}! ÷ (${rep.map(([ch, k]) => k + '!').join(' × ')})` : `${[...w].length}!`], ...rep.map(([ch, k]) => ['Letter ' + ch, 'appears ' + k + ' times'])]));
          }
          const N = wholeNum(n, 'n', mode === 'rep' ? 100000 : 2000); const R = mode === 'circ' ? null : wholeNum(r, 'r', mode === 'rep' ? 2000 : 2000);
          if (N === null || (mode !== 'circ' && R === null)) return out.replaceChildren(empty('Fill in the numbers to see the answer.'));
          if (mode === 'circ') { if (N < 1n) throw new Error('Need at least 1.'); return out.replaceChildren(bigOut('Circular arrangements', BF(N - 1n), [['Formula', `(${N} − 1)! = ${N - 1n}!`], ['If flips count the same', N > 2n ? bigText(BF(N - 1n) / 2n) : bigText(BF(N - 1n))]])); }
          if (mode === 'rep') return out.replaceChildren(bigOut('Arrangements with repeats', N ** R, [['Formula', `${N}^${R}`], ['Meaning', `${R} places, each filled ${N} ways`]]));
          if (R > N) throw new Error('r cannot be larger than n when each item is used once.');
          out.replaceChildren(bigOut(`P(${N}, ${R})`, BP(N, R), [['Formula', `${N}! ÷ (${N} − ${R})!`], ['All ' + N + ' in order', bigText(BF(N))], ['Same picks, order ignored', bigText(BC(N, R))]]));
        } catch (e) { out.replaceChildren(h('p', { class: 'warn' }, e.message)); }
      }
      const s = seg([['npr', 'nPr'], ['rep', 'Repeats'], ['word', 'Word'], ['circ', 'Circle']], mode, (v) => { mode = v; update(); });
      ST.live([n, r, word], update);
      root.append(h('div', { class: 'stack' }, s, fN, fR, fW, out));
    },
  });

  /* ================= Combination ================= */
  register({
    id: 'combination', name: 'Combination', desc: 'nCr, repeats, Pascal row, lottery odds', cat: 'math', icon: 'comb',
    keywords: 'choose ncr binomial pascal triangle lottery odds probability committee',
    how: {
      steps: ['Pick a kind: nCr, choices with repeats, a row of Pascal’s triangle, or lottery odds.', 'Enter the numbers.', 'Get the count, the formula and, for the lottery, your odds.'],
      tip: 'In a combination order does not matter: picking A then B is the same as B then A.',
    },
    render(root) {
      let mode = kv.combMode || 'ncr';
      const n = input({ type: 'number', placeholder: 'e.g. 52', value: kv.cn || '' }), r = input({ type: 'number', placeholder: 'e.g. 5', value: kv.cr || '' }), m = input({ type: 'number', placeholder: 'e.g. 3', value: kv.cm || '' });
      const fN = field('Items to choose from (n)', n), fR = field('Items chosen (r)', r), fM = field('Numbers you need to match', m, 'Leave blank to match all of them.');
      const out = h('div', { class: 'card' });
      function update() {
        kv.cn = n.value; kv.cr = r.value; kv.cm = m.value; kv.combMode = mode; ST.store.save();
        fR.classList.toggle('hidden', mode === 'pascal'); fM.classList.toggle('hidden', mode !== 'lotto');
        fN.lab.textContent = mode === 'lotto' ? 'Numbers in the draw (N)' : mode === 'pascal' ? 'Row number (n)' : 'Items to choose from (n)';
        fR.lab.textContent = mode === 'lotto' ? 'Numbers drawn (k)' : 'Items chosen (r)';
        try {
          const N = wholeNum(n, 'n', mode === 'pascal' ? 40 : 5000);
          if (N === null) return out.replaceChildren(empty('Fill in the numbers to see the answer.'));
          if (mode === 'pascal') {
            const list = Array.from({ length: Number(N) + 1 }, (_, k) => BC(N, BigInt(k)));
            return out.replaceChildren(rows([`Row ${N} of Pascal’s triangle`, list.map(bigText).join('  ')], [['Sum of the row', bigText(2n ** N)], ['Number of terms', String(Number(N) + 1)], ['Meaning', `The coefficients of (a + b)^${N}`]]));
          }
          const R = wholeNum(r, 'r', 5000);
          if (R === null) return out.replaceChildren(empty('Fill in the numbers to see the answer.'));
          if (mode === 'rep') return out.replaceChildren(bigOut('Choices with repeats', BC(N + R - 1n, R), [['Formula', `C(${N} + ${R} − 1, ${R})`], ['Meaning', 'Items may be picked more than once']]));
          if (R > N) throw new Error('r cannot be larger than n.');
          if (mode === 'ncr') return out.replaceChildren(bigOut(`C(${N}, ${R})`, BC(N, R), [['Formula', `${N}! ÷ (${R}! × (${N} − ${R})!)`], ['As ordered picks', bigText(BP(N, R))], ['Complement C(n, n − r)', 'same value']]));
          // lottery: hypergeometric
          const K = R; const need = m.value.trim() ? wholeNum(m, 'Matches', 5000) : K;
          if (need > K) throw new Error('You cannot match more numbers than are drawn.');
          if (K > N) throw new Error('Numbers drawn cannot exceed the numbers in the draw.');
          const ways = BC(K, need) * BC(N - K, K - need), all = BC(N, K);
          if (ways === 0n) return out.replaceChildren(rows(['Chance', 'impossible'], []));
          const odds = Number(all) / Number(ways);
          const exact = need === K;
          out.replaceChildren(rows([exact ? 'Odds of the jackpot' : `Odds of exactly ${need} matches`, '1 in ' + (Number.isFinite(odds) ? (odds < 1e9 ? M.fmt(Math.round(odds), 12) : M.fmt(odds, 6)) : bigText(all / ways))],
            [['Possible tickets', bigText(all)], ['Winning tickets', bigText(ways)], ['Chance as a percent', Number.isFinite(odds) ? M.fmt(100 / odds, 4) + '%' : 'tiny']]));
        } catch (e) { out.replaceChildren(h('p', { class: 'warn' }, e.message)); }
      }
      const s = seg([['ncr', 'nCr'], ['rep', 'Repeats'], ['pascal', 'Pascal'], ['lotto', 'Lottery']], mode, (v) => { mode = v; update(); });
      ST.live([n, r, m], update);
      root.append(h('div', { class: 'stack' }, s, fN, fR, fM, out));
    },
  });
})();
