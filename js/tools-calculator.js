/* Small Tools - Calculator: Simple, Scientific, Calculus and Programmer modes on one screen.
   Uses the maths engine in mathlib.js. */
(function () {
  'use strict';
  const { h, seg, btn, copy, register } = ST;
  const M = ST.math;
  const kv = ST.store.data.kv;
  const key = (label, onclick, cls, aria) => h('button', { type: 'button', class: 'key ' + (cls || ''), onclick, 'aria-label': aria || label }, label);
  const pad = (cols, keys) => h('div', { class: 'pad c' + cols }, keys);
  const isOpKey = (k) => /^[+−×÷^!%]$/.test(k);

  /* ================= Simple and Scientific ================= */
  function exprMode(sci) {
    const st = { expr: '', done: false, second: false, showErr: false };
    const exprEl = h('div', { class: 'calc-expr' });
    const resEl = h('div', { class: 'calc-res' }, '0');
    const errEl = h('div', { class: 'calc-err' });
    const tagEl = h('div', { class: 'calc-tag' });
    const histBox = h('div', { class: 'hist hidden' });
    const deg = () => kv.calcDeg !== false;
    const opts = () => ({ deg: deg(), smartPct: !sci });
    const closed = (e) => { let o = 0; for (const c of e) { if (c === '(') o++; else if (c === ')') o--; } return e + ')'.repeat(Math.max(0, o)); };
    function value() {
      const e = closed(st.expr.replace(/[+−×÷^]+$/, ''));
      if (!e) return null;
      try { const v = M.evaluate(e, { ans: kv.calcAns || 0 }, opts()); return typeof v === 'number' ? { v } : null; } catch (x) { return { err: x.message }; }
    }
    function paint() {
      exprEl.textContent = st.expr || ' ';
      const r = value();
      errEl.textContent = '';
      if (!r) resEl.textContent = st.expr ? '' : '0';
      else if (r.err) { resEl.textContent = ''; if (st.showErr) errEl.textContent = r.err; }
      else if (Number.isNaN(r.v)) resEl.textContent = 'Not a real number';
      else if (!isFinite(r.v)) resEl.textContent = r.v > 0 ? 'Cannot divide by zero' : '−∞';
      else resEl.textContent = M.fmt(r.v, 12);
      resEl.style.fontSize = resEl.textContent.length > 14 ? '34px' : '';
      tagEl.textContent = (sci ? (deg() ? 'DEG' : 'RAD') + '  ' : '') + (kv.calcMem ? 'M' : '');
      sci && degBtn && (degBtn.textContent = deg() ? 'DEG' : 'RAD');
    }
    function ins(text) {
      st.showErr = false;
      if (st.done) {
        if (!isOpKey(text)) st.expr = '';
        st.done = false;
      }
      if (isOpKey(text) && text !== '!' && text !== '%') {
        if (!st.expr) { if (text === '−') st.expr = '−'; else if (kv.calcAns !== undefined) st.expr = 'Ans' + text; return paint(); }
        if (/[+−×÷^]$/.test(st.expr)) st.expr = st.expr.slice(0, -1);
      }
      if ((text === '!' || text === '%') && !/[\d)πeAns]$/.test(st.expr)) return paint();
      if (text === '.' && /\d*\.\d*$/.test(st.expr)) return paint();
      st.expr += text;
      paint();
    }
    function back() { st.done = false; st.showErr = false; st.expr = /[a-zA-Z]+\($/.test(st.expr) ? st.expr.replace(/[a-zA-Z]+\($/, '') : /Ans$/.test(st.expr) ? st.expr.slice(0, -3) : st.expr.slice(0, -1); paint(); }
    function equals() {
      const r = value();
      if (!r || r.err || !isFinite(r.v) || Number.isNaN(r.v)) { st.showErr = true; paint(); return; }
      const shown = closed(st.expr);
      kv.calcAns = r.v;
      kv.calcHist = [{ e: shown, r: M.fmt(r.v, 12) }, ...(kv.calcHist || [])].slice(0, 30);
      ST.store.save();
      st.expr = M.fmt(r.v, 15, false);
      st.done = true;
      paint(); paintHist();
    }
    function negate() { if (!st.expr) return; st.done = false; st.expr = st.expr.startsWith('−(') && st.expr.endsWith(')') ? st.expr.slice(2, -1) : st.expr.startsWith('−') && !/[+−×÷^(]/.test(st.expr.slice(1)) ? st.expr.slice(1) : '−(' + st.expr + ')'; paint(); }
    function clearAll() { st.expr = ''; st.done = false; st.showErr = false; paint(); }
    function mem(op) {
      const r = value();
      if (op === 'MC') kv.calcMem = 0;
      else if (op === 'MR') { if (kv.calcMem) ins(M.fmt(kv.calcMem, 15, false)); return; }
      else if (r && !r.err && isFinite(r.v)) kv.calcMem = (kv.calcMem || 0) + (op === 'M+' ? r.v : -r.v);
      ST.store.save(); paint();
      ST.toast(kv.calcMem ? 'Memory ' + M.fmt(kv.calcMem, 8) : 'Memory cleared');
    }
    function paintHist() {
      const list = kv.calcHist || [];
      histBox.replaceChildren(list.length
        ? h('div', {}, list.map((x) => h('button', { type: 'button', class: 'hrow', onclick: () => { st.done = false; st.expr = x.r.replace(/,/g, ''); paint(); } }, h('span', {}, x.e), h('b', {}, '= ' + x.r))),
          h('button', { type: 'button', class: 'linkish', onclick: () => { kv.calcHist = []; ST.store.save(); paintHist(); } }, 'Clear history'))
        : h('p', { class: 'empty' }, 'Your calculations will appear here.'));
    }

    const memRow = h('div', { class: 'mem-row' },
      ['MC', 'MR', 'M+', 'M−'].map((m) => h('button', { type: 'button', class: 'chip', onclick: () => mem(m) }, m)),
      h('button', { type: 'button', class: 'chip', onclick: () => { histBox.classList.toggle('hidden'); paintHist(); } }, 'History'));
    const num = (cls) => (l, a, c) => key(l, a || (() => ins(l)), (cls || '') + ' ' + (c || ''));
    const nk = num('');
    const numGrid = pad(4, [
      key('C', clearAll, 'fn'), key('⌫', back, 'fn', 'Backspace'), sci ? key('±', negate, 'fn', 'Change sign') : key('%', () => ins('%'), 'fn', 'Percent'), key('÷', () => ins('÷'), 'op', 'Divide'),
      nk('7'), nk('8'), nk('9'), key('×', () => ins('×'), 'op', 'Multiply'),
      nk('4'), nk('5'), nk('6'), key('−', () => ins('−'), 'op', 'Minus'),
      nk('1'), nk('2'), nk('3'), key('+', () => ins('+'), 'op', 'Plus'),
      sci ? nk('0', null, 'wide') : key('±', negate, 'fn', 'Change sign'), ...(sci ? [] : [nk('0')]), nk('.'), key('=', equals, 'eq', 'Equals'),
    ]);

    let degBtn = null, secondBtn = null, fnKeys = [];
    let sciGrid = null;
    if (sci) {
      const f = (a, b, insA, insB) => {
        const k = key(a, () => ins(st.second ? insB : insA), 'sm fn');
        fnKeys.push({ k, a, b });
        return k;
      };
      secondBtn = key('2nd', () => { st.second = !st.second; secondBtn.setAttribute('aria-pressed', st.second); secondBtn.classList.toggle('on', st.second); fnKeys.forEach((x) => { x.k.textContent = st.second ? x.b : x.a; }); }, 'sm fn');
      degBtn = key('DEG', () => { kv.calcDeg = !deg(); ST.store.save(); paint(); }, 'sm fn', 'Switch degrees and radians');
      sciGrid = pad(5, [
        secondBtn, degBtn, key('π', () => ins('π'), 'sm fn'), key('e', () => ins('e'), 'sm fn'), key('Ans', () => ins('Ans'), 'sm fn'),
        f('sin', 'sin⁻¹', 'sin(', 'asin('), f('cos', 'cos⁻¹', 'cos(', 'acos('), f('tan', 'tan⁻¹', 'tan(', 'atan('), f('ln', 'eˣ', 'ln(', 'e^('), f('log', '10ˣ', 'log(', '10^('),
        f('x²', 'x³', '^2', '^3'), f('xʸ', 'ʸ√x', '^', 'root('), f('√', '∛', '√(', 'cbrt('), key('n!', () => ins('!'), 'sm fn'), key('1/x', () => { if (st.expr) { st.done = false; st.expr = '1÷(' + st.expr + ')'; paint(); } }, 'sm fn', 'Reciprocal'),
        key('(', () => ins('('), 'sm fn'), key(')', () => ins(')'), 'sm fn'), key('%', () => ins('%'), 'sm fn'), f('mod', 'gcd', 'mod(', 'gcd('), f('abs', '|x|→', 'abs(', 'abs('),
      ]);
    }
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const k = e.key;
      if (/^[0-9.]$/.test(k)) ins(k);
      else if (k === '+') ins('+'); else if (k === '-') ins('−'); else if (k === '*') ins('×'); else if (k === '/') { e.preventDefault(); ins('÷'); }
      else if (k === '^') ins('^'); else if (k === '(' || k === ')') ins(k); else if (k === '%') ins('%'); else if (k === '!' && sci) ins('!');
      else if (k === 'Enter' || k === '=') { e.preventDefault(); equals(); }
      else if (k === 'Backspace') back(); else if (k === 'Escape') clearAll(); else return;
    };
    document.addEventListener('keydown', onKey);
    const el = h('div', { class: 'stack' },
      h('div', { class: 'card calc-disp' }, tagEl, exprEl, resEl, errEl), memRow, histBox, ...(sci ? [sciGrid] : []), numGrid);
    paint(); paintHist();
    return { el, off: () => document.removeEventListener('keydown', onKey) };
  }

  /* ================= Calculus ================= */
  function calculusMode() {
    let sub = kv.calcSub || 'd';
    const fx = h('input', { class: 'inp mono', type: 'text', placeholder: 'x^3 − 2x + sin(x)', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Function of x' });
    fx.value = kv.calcFx || '';
    const insert = (t) => {
      const s = fx.selectionStart == null ? fx.value.length : fx.selectionStart, e = fx.selectionEnd == null ? s : fx.selectionEnd;
      fx.value = fx.value.slice(0, s) + t + fx.value.slice(e);
      const pos = s + t.length;
      fx.focus(); fx.setSelectionRange(pos, pos);
      kv.calcFx = fx.value; ST.store.save();
    };
    const tokens = [['x', 'x'], ['^', '^'], ['(', '('], [')', ')'], ['π', 'π'], ['e', 'e'], ['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['ln', 'ln('], ['√', '√('], ['eˣ', 'e^('], ['abs', 'abs(']];
    const chips = h('div', { class: 'fx-chips' }, tokens.map(([l, t]) => h('button', { type: 'button', class: 'chip', onclick: () => insert(t) }, l)));
    fx.addEventListener('input', () => { kv.calcFx = fx.value; ST.store.save(); });
    const mkIn = (ph, val) => { const i = h('input', { class: 'inp', type: 'text', placeholder: ph, autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', inputmode: 'text' }); if (val != null) i.value = val; return i; };
    const x0 = mkIn('x value (optional)'), lo = mkIn('lower, e.g. 0'), hi = mkIn('upper, e.g. pi or inf'), at = mkIn('0, 1, inf, −inf'), rlo = mkIn('', '-10'), rhi = mkIn('', '10');
    const out = h('div', { class: 'card' }, h('p', { class: 'empty' }, 'Type a function of x, then press Calculate.'));
    const panels = {
      d: h('div', { class: 'stack' }, ST.field('Point to evaluate at', x0, 'Leave blank for the formulas only.')),
      i: h('div', { class: 'stack' }, h('div', { class: 'grid2' }, ST.field('From', lo), ST.field('To', hi)), h('p', { class: 'hint' }, 'Leave both blank for the antiderivative. Use inf for infinity.')),
      l: h('div', { class: 'stack' }, ST.field('As x approaches', at)),
      s: h('div', { class: 'stack' }, h('div', { class: 'grid2' }, ST.field('Search from', rlo), ST.field('to', rhi)), h('p', { class: 'hint' }, 'Write f(x) = g(x) to solve an equation.')),
    };
    const sk = seg([['d', 'Derivative'], ['i', 'Integral'], ['l', 'Limit'], ['s', 'Solve']], sub, (v) => { sub = v; kv.calcSub = v; ST.store.save(); show(); });
    function show() {
      Object.keys(panels).forEach((k) => panels[k].classList.toggle('hidden', k !== sub));
      fx.placeholder = sub === 's' ? 'x^2 = 2x + 3' : 'x^3 − 2x + sin(x)';
      out.replaceChildren(h('p', { class: 'empty' }, 'Press Calculate to see the result.'));
    }
    const fmt = (v) => M.fmt(v, 10);
    const rows = (hero, list) => ST.rows(hero, list);
    const warn = (m) => out.replaceChildren(h('p', { class: 'warn' }, m));
    const num = (el, name) => { const v = M.parseNum(el.value); if (Number.isNaN(v)) throw new Error('Check ' + name + '.'); return v; };

    function run() {
      const text = fx.value.trim();
      if (!text) return warn('Type a function of x first.');
      try {
        if (sub === 's') return solve(text);
        const c = M.compile(text); // radians
        if ([...c.vars].some((v) => v !== 'x')) throw new Error('Only x can be used as a variable. Unknown: ' + [...c.vars].filter((v) => v !== 'x').join(', '));
        if (sub === 'd') derivative(c);
        else if (sub === 'i') integral(c);
        else limit(c);
      } catch (e) { warn(e.message); }
    }
    function derivative(c) {
      const d1 = M.derivative(c.ast, 'x'), d2 = M.derivative(d1, 'x');
      const f1 = M.compile(d1), f2 = M.compile(d2);
      const list = [['f(x)', M.toText(c.ast)], ['f′(x)', M.toText(d1)], ['f″(x)', M.toText(d2)]];
      let hero = ['Derivative f′(x)', M.toText(d1)];
      if (x0.value.trim()) {
        const a = num(x0, 'the point'), y = c.f({ x: a }), m = f1.f({ x: a });
        hero = [`f′(${fmt(a)})`, fmt(m)];
        list.push([`f(${fmt(a)})`, fmt(y)], [`f″(${fmt(a)})`, fmt(f2.f({ x: a }))], ['Tangent line', `y = ${fmt(m)}x ${m * a > y ? '+' : '−'} ${fmt(Math.abs(y - m * a))}`]);
      }
      const crit = M.roots((x) => f1.f({ x }), -10, 10).slice(0, 6);
      if (crit.length) crit.forEach((r) => { const s2 = f2.f({ x: r }); list.push([`Stationary at x = ${fmt(M.snap(r))}`, `f = ${fmt(M.snap(c.f({ x: r })))} (${Math.abs(s2) < 1e-7 ? 'flat' : s2 > 0 ? 'minimum' : 'maximum'})`]); });
      out.replaceChildren(rows(hero, list), h('p', { class: 'hint' }, 'Angles are in radians. Stationary points are searched from −10 to 10.'));
    }
    function integral(c) {
      const F = M.antiderivative(c.ast, 'x');
      const has = lo.value.trim() || hi.value.trim();
      if (!has) {
        if (!F) return warn('No simple closed form found for this function. Enter limits to get a numeric value.');
        return out.replaceChildren(rows(['Antiderivative', M.toText(F) + ' + C'], [['Check', 'its derivative is f(x)']]));
      }
      if (!lo.value.trim() || !hi.value.trim()) throw new Error('Fill in both limits, or leave both blank.');
      const a = num(lo, 'the lower limit'), b = num(hi, 'the upper limit');
      const r = M.integral((x) => c.f({ x }), a, b);
      let val = r.value, how = 'Numeric (adaptive Simpson)';
      if (F && isFinite(a) && isFinite(b)) { const Fc = M.compile(F); const exact = Fc.f({ x: b }) - Fc.f({ x: a }); if (isFinite(exact) && Math.abs(exact - r.value) <= 1e-6 * Math.max(1, Math.abs(exact))) { val = exact; how = 'Exact, from the antiderivative'; } }
      if (!isFinite(val)) return warn('The integral does not converge on this range.');
      const list = [['Method', how]];
      if (F) list.push(['Antiderivative', M.toText(F)]);
      if (isFinite(a) && isFinite(b) && a !== b) list.push(['Average value of f', fmt(val / (b - a))]);
      if (!r.ok) list.push(['Warning', 'Slow to converge, treat as approximate']);
      out.replaceChildren(rows([`∫ from ${fmt(a)} to ${fmt(b)}`, fmt(M.snap(val))], list));
    }
    function limit(c) {
      const a = num(at, 'the value x approaches');
      const L = M.limit((x) => c.f({ x }), a);
      if (L.exists) {
        const list = isFinite(a) ? [['From the left', fmt(L.left)], ['From the right', fmt(L.right)]] : [];
        return out.replaceChildren(rows([`Limit as x → ${fmt(a)}`, fmt(L.value)], list));
      }
      const side = (v) => (Number.isNaN(v) ? 'no settled value' : fmt(v));
      out.replaceChildren(rows(['Limit', 'does not exist'], isFinite(a) ? [['From the left', side(L.left)], ['From the right', side(L.right)]] : []),
        h('p', { class: 'hint' }, 'The two sides disagree or the values do not settle, so there is no single limit.'));
    }
    function solve(text) {
      const parts = text.split('=');
      if (parts.length > 2) throw new Error('Use at most one = sign.');
      const f = M.compile(parts[0]), g = parts[1] ? M.compile(parts[1]) : null;
      const bad = new Set([...f.vars, ...(g ? g.vars : [])]); bad.delete('x');
      if (bad.size) throw new Error('Only x can be used as a variable. Unknown: ' + [...bad].join(', '));
      const a = num(rlo, 'the start'), b = num(rhi, 'the end');
      if (!(a < b)) throw new Error('The start must be less than the end.');
      const fn = (x) => f.f({ x }) - (g ? g.f({ x }) : 0);
      const r = M.roots(fn, a, b);
      if (!r.length) return out.replaceChildren(rows(['Solutions', 'none found'], []), h('p', { class: 'hint' }, `No real solutions between ${fmt(a)} and ${fmt(b)}. Try a wider range.`));
      out.replaceChildren(rows([r.length === 1 ? 'Solution' : r.length + ' solutions', r.map((x) => fmt(M.snap(x))).join(',  ')], r.map((x, i) => [`x${r.length > 1 ? i + 1 : ''}`, `${fmt(M.snap(x))}   (error ${Math.abs(fn(x)).toExponential(1)})`])));
    }
    const go = btn('Calculate', run);
    [fx, x0, lo, hi, at, rlo, rhi].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); }));
    show();
    return { el: h('div', { class: 'stack' }, sk, ST.field('f(x)', fx), chips, ...Object.values(panels), go, out), off() {} };
  }

  /* ================= Programmer ================= */
  function programmerMode() {
    const st = { bits: kv.progBits || 32, base: 10, cur: 0n, acc: null, op: null, fresh: true, err: false };
    const mask = () => (1n << BigInt(st.bits)) - 1n;
    const signed = (v) => (v >= 1n << BigInt(st.bits - 1) ? v - (1n << BigInt(st.bits)) : v);
    const main = h('div', { class: 'calc-res mono' }, '0');
    const opEl = h('div', { class: 'calc-expr' });
    const rowsEl = h('div', { class: 'prog-rows' });
    const bitsEl = h('div', { class: 'bits' });
    const digitBtns = [];
    const grp = (s, n) => s.replace(new RegExp('(?=(?:.{' + n + '})+$)', 'g'), ' ').trim();
    function paint() {
      const v = st.cur & mask();
      st.cur = v;
      main.textContent = st.err ? 'Error' : v.toString(st.base).toUpperCase();
      opEl.textContent = st.op ? `${st.acc.toString(st.base).toUpperCase()} ${st.op}` : ' ';
      const hex = v.toString(16).toUpperCase();
      rowsEl.replaceChildren(...[
        ['HEX', grp(hex.padStart(st.bits / 4, '0'), 4)], ['DEC', v.toString(10)], ['DEC signed', signed(v).toString(10)],
        ['OCT', v.toString(8)], ['BIN', grp(v.toString(2).padStart(st.bits, '0'), 4)],
      ].map(([l, s]) => h('div', { class: 'row' }, h('span', {}, l), h('b', { class: 'mono', style: 'font-size:16px' }, s))));
      digitBtns.forEach(([b, d]) => { b.disabled = d >= st.base; });
      bitsEl.replaceChildren(...Array.from({ length: st.bits }, (_, i) => {
        const bit = st.bits - 1 - i;
        const on = (v >> BigInt(bit)) & 1n;
        return h('button', { type: 'button', class: 'bit' + (on ? ' on' : ''), 'aria-label': 'Bit ' + bit + ' is ' + on, 'aria-pressed': String(!!on), onclick: () => { st.cur ^= 1n << BigInt(bit); st.fresh = true; paint(); } }, String(on), h('small', {}, String(bit)));
      }));
    }
    function compute(a, op, b) {
      const m = mask();
      switch (op) {
        case '+': return (a + b) & m;
        case '−': return (a - b) & m;
        case '×': return (a * b) & m;
        case '÷': if (b === 0n) throw new Error('div'); return a / b;
        case 'mod': if (b === 0n) throw new Error('div'); return a % b;
        case 'AND': return a & b;
        case 'OR': return a | b;
        case 'XOR': return a ^ b;
        case '<<': return b >= BigInt(st.bits) ? 0n : (a << b) & m;
        default: return b >= BigInt(st.bits) ? 0n : a >> b;
      }
    }
    function digit(d) { st.err = false; st.cur = ((st.fresh ? 0n : st.cur) * BigInt(st.base) + BigInt(d)) & mask(); st.fresh = false; paint(); }
    function op(o) {
      try {
        if (st.op && !st.fresh) st.cur = compute(st.acc, st.op, st.cur);
        st.acc = st.cur; st.op = o; st.fresh = true; st.err = false;
      } catch (e) { st.err = true; st.op = null; st.cur = 0n; }
      paint();
    }
    function equals() {
      if (!st.op) return;
      try { st.cur = compute(st.acc, st.op, st.cur); st.err = false; } catch (e) { st.err = true; st.cur = 0n; }
      st.op = null; st.acc = null; st.fresh = true; paint();
    }
    const digitKey = (d) => { const b = key(d.toString(16).toUpperCase(), () => digit(d), 'sm'); digitBtns.push([b, d]); return b; };
    const hexRow = pad(6, [10, 11, 12, 13, 14, 15].map(digitKey));
    const opRow = pad(6, [['AND', 'AND'], ['OR', 'OR'], ['XOR', 'XOR'], ['NOT', null], ['<<', '<<'], ['>>', '>>']].map(([l, o]) =>
      key(l, o ? () => op(o) : () => { st.cur = ~st.cur & mask(); st.fresh = true; st.err = false; paint(); }, 'sm fn')));
    const dk = (d) => digitKey(d);
    const grid = pad(4, [
      key('C', () => { st.cur = 0n; st.acc = null; st.op = null; st.fresh = true; st.err = false; paint(); }, 'fn'),
      key('⌫', () => { st.cur = st.cur / BigInt(st.base); st.fresh = false; paint(); }, 'fn', 'Backspace'),
      key('mod', () => op('mod'), 'fn'), key('÷', () => op('÷'), 'op'),
      dk(7), dk(8), dk(9), key('×', () => op('×'), 'op'),
      dk(4), dk(5), dk(6), key('−', () => op('−'), 'op'),
      dk(1), dk(2), dk(3), key('+', () => op('+'), 'op'),
      (() => { const k = dk(0); k.classList.add('wide'); return k; })(), key('=', equals, 'eq', 'Equals'), key('Copy', () => copy(main.textContent), 'fn'),
    ]);
    const baseSeg = seg([['16', 'HEX'], ['10', 'DEC'], ['8', 'OCT'], ['2', 'BIN']], '10', (b) => { st.base = +b; st.fresh = true; paint(); });
    const sizeSeg = seg([['8', '8 bit'], ['16', '16 bit'], ['32', '32 bit'], ['64', '64 bit']], String(st.bits), (b) => { st.bits = +b; kv.progBits = +b; ST.store.save(); st.acc = null; st.op = null; paint(); });
    paint();
    return { el: h('div', { class: 'stack' }, h('div', { class: 'card calc-disp' }, opEl, main), baseSeg, sizeSeg, bitsEl, hexRow, opRow, grid, h('div', { class: 'card' }, rowsEl)), off() {} };
  }

  /* ================= The tool ================= */
  register({
    id: 'calculator', name: 'Calculator', desc: 'Simple, scientific, calculus and programmer', cat: 'calc', icon: 'calc',
    keywords: 'math add subtract percent scientific trig log derivative integral limit solve binary hex bitwise',
    how: {
      steps: [
        'Pick a mode: Simple for everyday sums, Scientific for trig, logs and powers, Calculus for derivatives, integrals, limits and equations, Coder for hex, binary and bitwise maths (programmer mode).',
        'Tap the keys or type on a keyboard. The answer shows live as you build the expression, and = saves it to History.',
        'In Calculus, type a function of x such as x^3 − 2x + sin(x), then press Calculate.',
      ],
      tip: 'Simple mode treats 200 + 10% as 220. Scientific mode reads % as ÷100. Calculus uses radians. Memory, the last answer (Ans) and History are kept on this phone.',
    },
    render(root) {
      let cur = null;
      const holder = h('div');
      const modes = { simple: () => exprMode(false), sci: () => exprMode(true), calc: calculusMode, prog: programmerMode };
      function mount(m) {
        if (cur) cur.off();
        kv.calcMode = m; ST.store.save();
        cur = modes[m]();
        holder.replaceChildren(cur.el);
      }
      const start = modes[kv.calcMode] ? kv.calcMode : 'simple';
      root.append(seg([['simple', 'Simple'], ['sci', 'Scientific'], ['calc', 'Calculus'], ['prog', 'Coder']], start, mount), holder);
      mount(start);
      return () => cur && cur.off();
    },
  });
})();
