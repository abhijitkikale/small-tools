/* Small Tools - maths engine (no DOM except ST.plot). Used by Calculator, Graph, equation solvers and electronics tools.
   Parser -> AST -> compiled closure. Symbolic derivative, limited symbolic integral, numeric integral, limit, roots. */
(function () {
  'use strict';
  const M = (ST.math = {});
  const err = (m) => new Error(m);

  /* ---------- special functions ---------- */
  function gamma(z) {
    if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
    z -= 1;
    const C = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    let x = C[0];
    for (let i = 1; i < 9; i++) x += C[i] / (z + i);
    const t = z + 7.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }
  function fact(x) {
    if (Number.isInteger(x)) {
      if (x < 0) return NaN;
      if (x > 170) return Infinity;
      let r = 1;
      for (let i = 2; i <= x; i++) r *= i;
      return r;
    }
    return gamma(x + 1);
  }
  function ncr(n, r) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || r < 0 || r > n) return r === 0 ? 1 : 0;
    r = Math.min(r, n - r);
    let v = 1;
    for (let i = 1; i <= r; i++) v = (v * (n - r + i)) / i;
    return Math.round(v);
  }
  function npr(n, r) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || r < 0 || r > n) return 0;
    let v = 1;
    for (let i = 0; i < r; i++) v *= n - i;
    return v;
  }
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  M.gamma = gamma; M.fact = fact; M.ncr = ncr; M.npr = npr; M.gcd = gcd;

  /* ---------- functions and constants ---------- */
  const rad = (x, c) => (c.deg ? (x * Math.PI) / 180 : x);
  const unrad = (x, c) => (c.deg ? (x * 180) / Math.PI : x);
  const CONST = { pi: Math.PI, e: Math.E, phi: (1 + Math.sqrt(5)) / 2, tau: 2 * Math.PI };
  // name -> [arity (-1 = any), fn(ctx, ...args)]
  const FN = {
    sin: [1, (c, x) => (c.deg && x % 180 === 0 ? 0 : Math.sin(rad(x, c)))],
    cos: [1, (c, x) => (c.deg && (x - 90) % 180 === 0 ? 0 : Math.cos(rad(x, c)))],
    tan: [1, (c, x) => (c.deg && x % 180 === 0 ? 0 : c.deg && (x - 90) % 180 === 0 ? NaN : Math.tan(rad(x, c)))],
    sec: [1, (c, x) => 1 / Math.cos(rad(x, c))],
    csc: [1, (c, x) => 1 / Math.sin(rad(x, c))],
    cot: [1, (c, x) => 1 / Math.tan(rad(x, c))],
    asin: [1, (c, x) => unrad(Math.asin(x), c)],
    acos: [1, (c, x) => unrad(Math.acos(x), c)],
    atan: [1, (c, x) => unrad(Math.atan(x), c)],
    atan2: [2, (c, y, x) => unrad(Math.atan2(y, x), c)],
    sinh: [1, (c, x) => Math.sinh(x)], cosh: [1, (c, x) => Math.cosh(x)], tanh: [1, (c, x) => Math.tanh(x)],
    asinh: [1, (c, x) => Math.asinh(x)], acosh: [1, (c, x) => Math.acosh(x)], atanh: [1, (c, x) => Math.atanh(x)],
    ln: [1, (c, x) => Math.log(x)],
    log: [-1, (c, x, b) => (b === undefined ? Math.log10(x) : Math.log(x) / Math.log(b))],
    log2: [1, (c, x) => Math.log2(x)],
    exp: [1, (c, x) => Math.exp(x)],
    sqrt: [1, (c, x) => Math.sqrt(x)],
    cbrt: [1, (c, x) => Math.cbrt(x)],
    root: [2, (c, x, n) => (x < 0 && n % 2 !== 0 ? -Math.pow(-x, 1 / n) : Math.pow(x, 1 / n))],
    abs: [1, (c, x) => Math.abs(x)],
    sign: [1, (c, x) => Math.sign(x)],
    floor: [1, (c, x) => Math.floor(x)], ceil: [1, (c, x) => Math.ceil(x)], round: [1, (c, x) => Math.round(x)], trunc: [1, (c, x) => Math.trunc(x)],
    min: [-1, (c, ...a) => Math.min(...a)], max: [-1, (c, ...a) => Math.max(...a)],
    pow: [2, (c, a, b) => Math.pow(a, b)],
    mod: [2, (c, a, b) => ((a % b) + b) % b],
    gcd: [2, (c, a, b) => gcd(a, b)],
    lcm: [2, (c, a, b) => (a && b ? Math.abs(a * b) / gcd(a, b) : 0)],
    fact: [1, (c, x) => fact(x)], gamma: [1, (c, x) => gamma(x)],
    ncr: [2, (c, n, r) => ncr(n, r)], npr: [2, (c, n, r) => npr(n, r)],
    deg: [1, (c, x) => (x * 180) / Math.PI], rad: [1, (c, x) => (x * Math.PI) / 180],
    rand: [0, () => Math.random()],
  };
  M.functionNames = Object.keys(FN);

  /* ---------- tokenizer ---------- */
  function tokenize(src) {
    const s = String(src).replace(/×|·/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/π/g, ' pi ').replace(/√/g, ' sqrt ').replace(/∞/g, ' inf ');
    const t = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === ' ' || c === '\t') { i++; continue; }
      const rest = s.slice(i);
      let m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(rest);
      if (m) { t.push({ k: 'num', v: parseFloat(m[0]), s: m[0] }); i += m[0].length; continue; }
      m = /^[a-zA-Z_][a-zA-Z0-9_]*/.exec(rest);
      if (m) { t.push({ k: 'id', v: m[0].toLowerCase() }); i += m[0].length; continue; }
      if ('+-*/^()!%,'.includes(c)) { t.push({ k: 'op', v: c }); i++; continue; }
      throw err('Unexpected "' + c + '"');
    }
    return t;
  }

  /* ---------- parser (precedence climbing) ---------- */
  function parse(src) {
    const t = tokenize(src);
    let p = 0;
    const isOp = (v) => t[p] && t[p].k === 'op' && t[p].v === v;
    const startsPrimary = () => t[p] && (t[p].k === 'num' || t[p].k === 'id' || (t[p].k === 'op' && t[p].v === '('));
    function expr() {
      let a = term();
      while (isOp('+') || isOp('-')) { const op = t[p++].v; a = { t: 'bin', op, a, b: term() }; }
      return a;
    }
    function term() {
      let a = unary();
      for (;;) {
        if (isOp('*') || isOp('/')) { const op = t[p++].v; a = { t: 'bin', op, a, b: unary() }; }
        else if (startsPrimary()) a = { t: 'bin', op: '*', a, b: unary() };
        else break;
      }
      return a;
    }
    function unary() {
      if (isOp('-')) { p++; return { t: 'un', op: '-', a: unary() }; }
      if (isOp('+')) { p++; return unary(); }
      return power();
    }
    function power() {
      const base = postfix();
      if (isOp('^')) { p++; return { t: 'bin', op: '^', a: base, b: unary() }; }
      return base;
    }
    function postfix() {
      let a = primary();
      for (;;) {
        if (isOp('!')) { p++; a = { t: 'post', op: '!', a }; }
        else if (isOp('%')) { p++; a = { t: 'post', op: '%', a }; }
        else break;
      }
      return a;
    }
    function primary() {
      const k = t[p++];
      if (!k) throw err('The expression ends too soon');
      if (k.k === 'num') return { t: 'num', v: k.v };
      if (k.k === 'op' && k.v === '(') {
        const e = expr();
        if (!isOp(')')) throw err('Missing )');
        p++;
        return e;
      }
      if (k.k === 'id') {
        if (k.v === 'inf') return { t: 'num', v: Infinity, name: 'inf' };
        if (FN[k.v]) {
          if (isOp('(')) {
            p++;
            const args = [];
            if (!isOp(')')) for (;;) { args.push(expr()); if (isOp(',')) { p++; continue; } break; }
            if (!isOp(')')) throw err('Missing )');
            p++;
            return { t: 'call', f: k.v, args };
          }
          return { t: 'call', f: k.v, args: [unary()] };
        }
        if (CONST[k.v] !== undefined) return { t: 'num', v: CONST[k.v], name: k.v };
        return { t: 'var', n: k.v };
      }
      throw err('Unexpected "' + k.v + '"');
    }
    const ast = expr();
    if (p < t.length) throw err('Unexpected "' + (t[p].v === undefined ? t[p].s : t[p].v) + '"');
    return ast;
  }
  M.parse = parse;

  const dependsOn = (n, v) => {
    switch (n.t) {
      case 'var': return n.n === v;
      case 'un': case 'post': return dependsOn(n.a, v);
      case 'bin': return dependsOn(n.a, v) || dependsOn(n.b, v);
      case 'call': return n.args.some((a) => dependsOn(a, v));
      default: return false;
    }
  };
  const collect = (n, set) => {
    if (n.t === 'var') set.add(n.n);
    else if (n.t === 'un' || n.t === 'post') collect(n.a, set);
    else if (n.t === 'bin') { collect(n.a, set); collect(n.b, set); }
    else if (n.t === 'call') n.args.forEach((a) => collect(a, set));
  };

  /* ---------- compile to closure ---------- */
  function build(n, c, o) {
    switch (n.t) {
      case 'num': { const v = n.v; return () => v; }
      case 'var': { const k = n.n; return (s) => { const v = s[k]; if (v === undefined) throw err('Unknown "' + k + '"'); return v; }; }
      case 'un': { const a = build(n.a, c, o); return (s) => -a(s); }
      case 'post': {
        const a = build(n.a, c, o);
        return n.op === '!' ? (s) => fact(a(s)) : (s) => a(s) / 100;
      }
      case 'bin': {
        const a = build(n.a, c, o), b = build(n.b, c, o);
        if (o.smartPct && (n.op === '+' || n.op === '-') && n.b.t === 'post' && n.b.op === '%') {
          const x = build(n.b.a, c, o); // 200 + 10%  means 200 + 10% of 200
          return (s) => { const L = a(s), P = x(s); return n.op === '+' ? L + (L * P) / 100 : L - (L * P) / 100; };
        }
        switch (n.op) {
          case '+': return (s) => a(s) + b(s);
          case '-': return (s) => a(s) - b(s);
          case '*': return (s) => a(s) * b(s);
          case '/': return (s) => a(s) / b(s);
          default: return (s) => Math.pow(a(s), b(s));
        }
      }
      default: {
        const def = FN[n.f];
        if (def[0] >= 0 && n.args.length !== def[0]) throw err(n.f + ' needs ' + def[0] + ' value' + (def[0] === 1 ? '' : 's'));
        const args = n.args.map((x) => build(x, c, o));
        return (s) => def[1](c, ...args.map((g) => g(s)));
      }
    }
  }
  M.compile = (src, opt) => {
    opt = opt || {};
    const ast = typeof src === 'string' ? parse(src) : src;
    const f = build(ast, { deg: !!opt.deg }, opt);
    const vars = new Set();
    collect(ast, vars);
    return { ast, vars, f: (scope) => f(scope || {}) };
  };
  M.evaluate = (src, scope, opt) => M.compile(src, opt).f(scope);
  // Number from a text box: blank or invalid gives NaN. Accepts 1/3, sqrt(2), 2pi.
  M.parseNum = (s) => { s = String(s == null ? '' : s).trim(); if (!s) return NaN; try { return M.evaluate(s); } catch (e) { return NaN; } };

  /* ---------- engineering notation and units ---------- */
  M.parseEng = (str) => {
    let s = String(str == null ? '' : str).trim().replace(/[ΩΩ]|ohms?|[FHVAW]$/gi, '').replace(/\s+/g, '');
    if (!s) return NaN;
    const mult = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9, R: 1, r: 1 };
    let m = /^(\d+)([pnuµmkKMGRr])(\d+)$/.exec(s); // 4k7, 2R2, 4n7
    if (m) return parseFloat(m[1] + '.' + m[3]) * mult[m[2]];
    m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(meg|[pnuµmkKMG])?$/i.exec(s);
    if (!m) return NaN;
    const unit = m[2] ? (/^meg$/i.test(m[2]) ? 'M' : m[2]) : '';
    return parseFloat(m[1]) * (unit ? mult[unit] : 1);
  };
  const PRE = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  ST.eng = (v, unit, sig) => {
    unit = unit || ''; sig = sig || 4;
    if (!isFinite(v)) return '—';
    if (v === 0) return '0 ' + unit;
    const a = Math.abs(v);
    const [f, p] = PRE.find(([x]) => a >= x * 0.9999999) || PRE[PRE.length - 1];
    return String(+(v / f).toPrecision(sig)) + ' ' + p + unit;
  };

  /* ---------- number display ---------- */
  M.fmt = (v, sig, group) => {
    sig = sig || 12;
    if (Number.isNaN(v)) return 'Not a number';
    if (!isFinite(v)) return v > 0 ? '∞' : '−∞';
    if (v === 0) return '0';
    const a = Math.abs(v);
    const opts = { useGrouping: group !== false };
    if (Number.isInteger(v) && a < 2 ** 53) return new Intl.NumberFormat('en-US', opts).format(v).replace('-', '−');
    if (a >= 1e12 || a < 1e-6) return v.toExponential(Math.min(sig - 1, 11)).replace(/\.?0+e/, 'e').replace('e+', 'e').replace('e', '×10^').replace('-', '−');
    return new Intl.NumberFormat('en-US', { ...opts, maximumSignificantDigits: sig }).format(v).replace('-', '−');
  };
  // plain text of a number inside an expression string
  const num2s = (v) => (Number.isInteger(v) ? String(v) : String(+v.toPrecision(10)));

  /* ---------- symbolic: simplify, differentiate, integrate ---------- */
  const N = (v) => ({ t: 'num', v });
  const isNum = (n, v) => n.t === 'num' && !n.name && (v === undefined || n.v === v);
  const neg = (a) => (isNum(a) ? N(-a.v) : a.t === 'un' ? a.a : { t: 'un', op: '-', a });
  const call = (f, ...args) => ({ t: 'call', f, args });
  function mk(op, a, b) {
    if (isNum(a) && isNum(b)) {
      switch (op) {
        case '+': return N(a.v + b.v);
        case '-': return N(a.v - b.v);
        case '*': return N(a.v * b.v);
        case '/': if (b.v !== 0) return N(a.v / b.v); break;
        default: { const r = Math.pow(a.v, b.v); if (isFinite(r)) return N(r); }
      }
    }
    switch (op) {
      case '+': if (isNum(a, 0)) return b; if (isNum(b, 0)) return a; break;
      case '-': if (isNum(b, 0)) return a; if (isNum(a, 0)) return neg(b); break;
      case '*':
        if (isNum(a, 0) || isNum(b, 0)) return N(0);
        if (isNum(a, 1)) return b;
        if (isNum(b, 1)) return a;
        if (isNum(a, -1)) return neg(b);
        if (isNum(b, -1)) return neg(a);
        if (isNum(b)) return mk('*', b, a); // numbers go first
        if (isNum(a) && b.t === 'bin' && b.op === '*' && isNum(b.a)) return mk('*', N(a.v * b.a.v), b.b);
        break;
      case '/': if (isNum(a, 0)) return N(0); if (isNum(b, 1)) return a; break;
      default: if (isNum(b, 0)) return N(1); if (isNum(b, 1)) return a;
    }
    return { t: 'bin', op, a, b };
  }
  function diff(n, v) {
    switch (n.t) {
      case 'num': return N(0);
      case 'var': return N(n.n === v ? 1 : 0);
      case 'un': return neg(diff(n.a, v));
      case 'post':
        if (n.op === '%') return mk('/', diff(n.a, v), N(100));
        throw err('Cannot differentiate a factorial');
      case 'bin': {
        const a = n.a, b = n.b;
        switch (n.op) {
          case '+': return mk('+', diff(a, v), diff(b, v));
          case '-': return mk('-', diff(a, v), diff(b, v));
          case '*': return mk('+', mk('*', diff(a, v), b), mk('*', a, diff(b, v)));
          case '/': return mk('/', mk('-', mk('*', diff(a, v), b), mk('*', a, diff(b, v))), mk('^', b, N(2)));
          default: {
            const hA = dependsOn(a, v), hB = dependsOn(b, v);
            if (!hB) return mk('*', mk('*', b, mk('^', a, mk('-', b, N(1)))), diff(a, v));
            if (!hA) return mk('*', mk('*', n, call('ln', a)), diff(b, v));
            return mk('*', n, mk('+', mk('*', diff(b, v), call('ln', a)), mk('/', mk('*', b, diff(a, v)), a)));
          }
        }
      }
      default: {
        const u = n.args[0];
        const du = () => diff(u, v);
        const chain = (d) => mk('*', d, du());
        const sq = (x) => mk('^', x, N(2));
        switch (n.f) {
          case 'sin': return chain(call('cos', u));
          case 'cos': return chain(neg(call('sin', u)));
          case 'tan': return chain(mk('/', N(1), sq(call('cos', u))));
          case 'asin': return chain(mk('/', N(1), call('sqrt', mk('-', N(1), sq(u)))));
          case 'acos': return chain(neg(mk('/', N(1), call('sqrt', mk('-', N(1), sq(u))))));
          case 'atan': return chain(mk('/', N(1), mk('+', N(1), sq(u))));
          case 'sinh': return chain(call('cosh', u));
          case 'cosh': return chain(call('sinh', u));
          case 'tanh': return chain(mk('/', N(1), sq(call('cosh', u))));
          case 'exp': return chain(n);
          case 'ln': return mk('/', du(), u);
          case 'log': if (n.args.length === 1) return mk('/', du(), mk('*', u, N(Math.LN10))); break;
          case 'log2': return mk('/', du(), mk('*', u, N(Math.LN2)));
          case 'sqrt': return mk('/', du(), mk('*', N(2), n));
          case 'cbrt': return mk('/', du(), mk('*', N(3), sq(n)));
          case 'abs': return chain(call('sign', u));
          default: break;
        }
        throw err('Cannot differentiate ' + n.f);
      }
    }
  }
  const slope = (e, v) => { try { const d = diff(e, v); return isNum(d) && d.v !== 0 ? d.v : null; } catch (x) { return null; } };
  function integ(n, v) {
    if (!dependsOn(n, v)) return mk('*', n, { t: 'var', n: v });
    switch (n.t) {
      case 'var': return mk('/', mk('^', n, N(2)), N(2));
      case 'un': { const r = integ(n.a, v); return r && neg(r); }
      case 'bin': {
        if (n.op === '+' || n.op === '-') { const a = integ(n.a, v), b = integ(n.b, v); return a && b ? mk(n.op, a, b) : null; }
        if (n.op === '*') {
          if (!dependsOn(n.a, v)) { const r = integ(n.b, v); return r && mk('*', n.a, r); }
          if (!dependsOn(n.b, v)) { const r = integ(n.a, v); return r && mk('*', n.b, r); }
          return null;
        }
        if (n.op === '/') {
          if (!dependsOn(n.b, v)) { const r = integ(n.a, v); return r && mk('/', r, n.b); }
          if (dependsOn(n.a, v)) return null;
          const d = n.b;
          const recip = d.t === 'bin' && d.op === '^' && isNum(d.b) ? { t: 'bin', op: '^', a: d.a, b: N(-d.b.v) } : { t: 'bin', op: '^', a: d, b: N(-1) };
          return integ(mk('*', n.a, recip), v);
        }
        const base = n.a, ex = n.b;
        if (!dependsOn(ex, v)) {
          const k = slope(base, v);
          if (k === null) return null;
          if (isNum(ex)) return ex.v === -1 ? mk('/', call('ln', call('abs', base)), N(k)) : mk('/', mk('^', base, N(ex.v + 1)), N(k * (ex.v + 1)));
          return null;
        }
        if (!dependsOn(base, v)) {
          const k = slope(ex, v);
          if (k === null) return null;
          return base.t === 'num' && base.name === 'e' ? mk('/', n, N(k)) : mk('/', n, mk('*', N(k), call('ln', base)));
        }
        return null;
      }
      case 'call': {
        const u = n.args[0], k = slope(u, v);
        if (k === null || n.args.length !== 1) return null;
        const d = (x) => mk('/', x, N(k));
        switch (n.f) {
          case 'sin': return d(neg(call('cos', u)));
          case 'cos': return d(call('sin', u));
          case 'tan': return d(neg(call('ln', call('abs', call('cos', u)))));
          case 'sinh': return d(call('cosh', u));
          case 'cosh': return d(call('sinh', u));
          case 'exp': return d(n);
          case 'sqrt': return mk('/', mk('^', u, N(1.5)), N(1.5 * k));
          case 'ln': return d(mk('-', mk('*', u, call('ln', u)), u));
          default: return null;
        }
      }
      default: return null;
    }
  }

  /* ---------- AST to text ---------- */
  function str(n, p) {
    p = p || 0;
    switch (n.t) {
      case 'num': {
        const r = n.name ? (n.name === 'pi' ? 'π' : n.name === 'inf' ? '∞' : n.name) : num2s(n.v);
        return n.v < 0 && p > 0 ? '(' + r + ')' : r;
      }
      case 'var': return n.n;
      case 'un': { const s = '-' + str(n.a, 3); return p >= 3 ? '(' + s + ')' : s; }
      case 'post': return str(n.a, 5) + n.op;
      case 'bin': {
        const op = n.op, prec = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 }[op];
        const l = str(n.a, op === '^' ? 5 : prec);
        const r = str(n.b, op === '^' ? 4 : op === '-' || op === '/' ? prec + 1 : prec);
        let s;
        if (op === '*' && isNum(n.a) && n.a.v >= 0 && (n.b.t === 'var' || n.b.t === 'call' || (n.b.t === 'bin' && n.b.op === '^' && (n.b.a.t === 'var' || n.b.a.t === 'call')))) s = l + r;
        else if (op === '*') s = l + '·' + r;
        else if (op === '^') s = l + '^' + r;
        else s = l + ' ' + (op === '-' ? '−' : op) + ' ' + r;
        return p > prec ? '(' + s + ')' : s;
      }
      default: return n.f + '(' + n.args.map((a) => str(a, 0)).join(', ') + ')';
    }
  }
  M.toText = (ast) => str(ast, 0);
  // d/dv of an expression, as text. Radians. Throws if it cannot.
  M.derivative = (src, v) => { const ast = typeof src === 'string' ? parse(src) : src; return diff(ast, v || 'x'); };
  M.antiderivative = (src, v) => { const ast = typeof src === 'string' ? parse(src) : src; return integ(ast, v || 'x'); };

  /* ---------- numeric calculus ---------- */
  M.derivativeAt = (f, x) => {
    // Richardson-extrapolated central difference
    const D = (h) => (f(x + h) - f(x - h)) / (2 * h);
    const h = Math.max(1e-3, Math.abs(x) * 1e-3);
    const a = D(h), b = D(h / 2);
    return (4 * b - a) / 3;
  };
  M.integral = (f, a, b, tol) => {
    tol = tol || 1e-10;
    if (a === b) return { value: 0, ok: true };
    let sign = 1;
    if (a > b) { [a, b] = [b, a]; sign = -1; }
    let g = f, lo = a, hi = b;
    if (!isFinite(a) && !isFinite(b)) { g = (t) => { const d = 1 - t * t; return f(t / d) * (1 + t * t) / (d * d); }; lo = -1 + 1e-9; hi = 1 - 1e-9; }
    else if (!isFinite(b)) { g = (t) => { const d = 1 - t; return f(a + t / d) / (d * d); }; lo = 0; hi = 1 - 1e-9; }
    else if (!isFinite(a)) { g = (t) => { const d = 1 - t; return f(b - t / d) / (d * d); }; lo = 0; hi = 1 - 1e-9; }
    let ok = true;
    const val = (x) => {
      let y = g(x);
      if (!isFinite(y)) y = g(x + (x <= lo ? 1 : -1) * (hi - lo) * 1e-9);
      return isFinite(y) ? y : 0;
    };
    const simp = (fa, fm, fb, x0, x1) => ((x1 - x0) / 6) * (fa + 4 * fm + fb);
    function rec(x0, x1, fa, fm, fb, whole, t, depth) {
      const m = (x0 + x1) / 2, lm = (x0 + m) / 2, rm = (m + x1) / 2;
      const flm = val(lm), frm = val(rm);
      const left = simp(fa, flm, fm, x0, m), right = simp(fm, frm, fb, m, x1);
      const delta = left + right - whole;
      if (depth <= 0) { if (Math.abs(delta) > 15 * t * 1e3) ok = false; return left + right + delta / 15; }
      if (Math.abs(delta) <= 15 * t) return left + right + delta / 15;
      return rec(x0, m, fa, flm, fm, left, t / 2, depth - 1) + rec(m, x1, fm, frm, fb, right, t / 2, depth - 1);
    }
    const parts = 16;
    let total = 0;
    for (let i = 0; i < parts; i++) {
      const x0 = lo + ((hi - lo) * i) / parts, x1 = lo + ((hi - lo) * (i + 1)) / parts, m = (x0 + x1) / 2;
      const fa = val(x0), fm = val(m), fb = val(x1);
      total += rec(x0, x1, fa, fm, fb, simp(fa, fm, fb, x0, x1), tol / parts, 24);
    }
    return { value: sign * total, ok: ok && isFinite(total) };
  };
  M.limit = (f, a) => {
    const seq = [1e-2, 1e-3, 1e-4, 1e-5, 1e-6, 1e-7];
    const side = (dir) => {
      const vals = seq.map((h) => { try { return a === Infinity ? f(1 / h) : a === -Infinity ? f(-1 / h) : f(a + dir * h); } catch (e) { return NaN; } });
      const last = vals.slice(-3);
      if (last.every((x) => Number.isFinite(x))) {
        const d = Math.abs(last[2] - last[1]);
        if (d <= 1e-5 * Math.max(1, Math.abs(last[2])) || d <= Math.abs(last[1] - last[0]) * 0.3) return { v: last[2] };
      }
      if (last.every((x) => Math.abs(x) > 1e4 && Math.sign(x) === Math.sign(last[0]) && Math.abs(x) >= Math.abs(vals[vals.length - 4] || 0))) return { v: Math.sign(last[0]) * Infinity };
      return { v: NaN };
    };
    const snap = (x) => (Number.isFinite(x) && Math.abs(x - Math.round(x)) < 1e-5 ? Math.round(x) : x);
    if (!isFinite(a)) { const s = side(1); return { value: snap(s.v), exists: !Number.isNaN(s.v) }; }
    const l = side(-1), r = side(1);
    const same = (x, y) => x === y || (Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= 1e-5 * Math.max(1, Math.abs(x)));
    if (!Number.isNaN(l.v) && !Number.isNaN(r.v) && same(l.v, r.v)) return { left: snap(l.v), right: snap(r.v), value: snap((l.v + r.v) / 2 === Infinity ? l.v : Number.isFinite(l.v) ? (l.v + r.v) / 2 : l.v), exists: true };
    return { left: snap(l.v), right: snap(r.v), value: NaN, exists: false };
  };
  M.roots = (f, lo, hi) => {
    const n = 4000, out = [];
    const push = (r) => { if (!out.some((x) => Math.abs(x - r) < 1e-6 * Math.max(1, Math.abs(r)))) out.push(r); };
    const safe = (x) => { try { const y = f(x); return Number.isFinite(y) ? y : NaN; } catch (e) { return NaN; } };
    const xs = [], ys = [];
    for (let i = 0; i <= n; i++) { const x = lo + ((hi - lo) * i) / n; xs.push(x); ys.push(safe(x)); }
    const scale = Math.max(1e-12, ...ys.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b).slice(0, Math.ceil(n / 2)));
    for (let i = 0; i < n; i++) {
      const y0 = ys[i], y1 = ys[i + 1];
      if (Number.isNaN(y0) || Number.isNaN(y1)) continue;
      if (y0 === 0) { push(xs[i]); continue; }
      if (y0 * y1 < 0) {
        let a = xs[i], b = xs[i + 1], fa = y0;
        for (let k = 0; k < 100; k++) { const m = (a + b) / 2, fm = safe(m); if (Number.isNaN(fm)) break; if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
        const r = (a + b) / 2, fr = safe(r);
        if (Math.abs(fr) <= 1e-6 * scale || Math.abs(fr) < Math.min(Math.abs(y0), Math.abs(y1))) push(r);
      } else if (i > 0 && !Number.isNaN(ys[i - 1]) && Math.abs(y0) < Math.abs(ys[i - 1]) && Math.abs(y0) <= Math.abs(y1)) {
        // touching root (even multiplicity): refine the minimum of |f|
        let a = xs[i - 1], b = xs[i + 1];
        for (let k = 0; k < 100; k++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (Math.abs(safe(m1)) < Math.abs(safe(m2))) b = m2; else a = m1; }
        const r = (a + b) / 2;
        if (Math.abs(safe(r)) < 1e-9 * Math.max(1, scale)) push(r);
      }
    }
    if (ys[n] === 0) push(xs[n]);
    return out.sort((a, b) => a - b).slice(0, 24);
  };
  M.snap = (x) => (Number.isFinite(x) && Math.abs(x - Math.round(x)) < 1e-9 * Math.max(1, Math.abs(x)) ? Math.round(x) : x);

  /* ---------- fractions (for nice solver output) ---------- */
  M.fraction = (x, maxDen) => {
    maxDen = maxDen || 1000;
    if (!Number.isFinite(x)) return null;
    if (Number.isInteger(x)) return null;
    let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = Math.abs(x);
    for (let i = 0; i < 20; i++) {
      const a = Math.floor(b);
      [h1, h0] = [a * h1 + h0, h1];
      [k1, k0] = [a * k1 + k0, k1];
      if (k1 > maxDen) return null;
      if (Math.abs(Math.abs(x) - h1 / k1) < 1e-9 * Math.max(1, Math.abs(x))) return (x < 0 ? '−' : '') + h1 + '/' + k1;
      b = 1 / (b - a);
      if (!isFinite(b)) break;
    }
    return null;
  };

  /* ---------- plotting helper (canvas) ---------- */
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const niceStep = (range, target) => {
    const raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
  };
  M.niceStep = niceStep;
  ST.plot = (canvas, fns, view, opts) => {
    opts = opts || {};
    const dpr = window.devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const X = (x) => ((x - view.xmin) / (view.xmax - view.xmin)) * W;
    const Y = (y) => H - ((y - view.ymin) / (view.ymax - view.ymin)) * H;
    const rule = css('--rule'), ink = css('--ink'), muted = css('--muted');
    g.font = '600 11px ' + css('--body');
    const sx = niceStep(view.xmax - view.xmin, 6), sy = niceStep(view.ymax - view.ymin, 6);
    g.lineWidth = 1; g.strokeStyle = rule; g.fillStyle = muted;
    g.beginPath();
    for (let x = Math.ceil(view.xmin / sx) * sx; x <= view.xmax; x += sx) { g.moveTo(Math.round(X(x)) + .5, 0); g.lineTo(Math.round(X(x)) + .5, H); }
    for (let y = Math.ceil(view.ymin / sy) * sy; y <= view.ymax; y += sy) { g.moveTo(0, Math.round(Y(y)) + .5); g.lineTo(W, Math.round(Y(y)) + .5); }
    g.stroke();
    const ax = Math.min(Math.max(X(0), 0), W), ay = Math.min(Math.max(Y(0), 0), H);
    g.strokeStyle = ink; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(0, ay); g.lineTo(W, ay); g.moveTo(ax, 0); g.lineTo(ax, H); g.stroke();
    const lab = (v) => String(+v.toPrecision(6));
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (let x = Math.ceil(view.xmin / sx) * sx; x <= view.xmax; x += sx) if (Math.abs(x) > sx / 2) g.fillText(lab(x), Math.min(Math.max(X(x), 14), W - 14), Math.min(ay + 3, H - 14));
    g.textAlign = ax > W - 30 ? 'right' : 'left'; g.textBaseline = 'middle';
    for (let y = Math.ceil(view.ymin / sy) * sy; y <= view.ymax; y += sy) if (Math.abs(y) > sy / 2) g.fillText(lab(y), ax > W - 30 ? ax - 4 : ax + 4, Math.min(Math.max(Y(y), 8), H - 8));
    fns.forEach((fn) => {
      g.strokeStyle = fn.color; g.lineWidth = 2.4; g.lineJoin = 'round';
      g.beginPath();
      let pen = false, py = 0;
      for (let px = 0; px <= W; px += 1) {
        const x = view.xmin + ((view.xmax - view.xmin) * px) / W;
        let y;
        try { y = fn.f(x); } catch (e) { y = NaN; }
        if (!Number.isFinite(y) || Math.abs(Y(y)) > H * 20) { pen = false; continue; }
        const Yp = Y(y);
        if (pen && Math.abs(Yp - py) > H * 1.2) pen = false;
        if (pen) g.lineTo(px, Yp); else g.moveTo(px, Yp);
        pen = true; py = Yp;
      }
      g.stroke();
    });
    (opts.points || []).forEach((p) => {
      g.fillStyle = p.color || ink; g.strokeStyle = css('--bg'); g.lineWidth = 2;
      g.beginPath(); g.arc(X(p.x), Y(p.y), 4.5, 0, 6.2832); g.fill(); g.stroke();
    });
    return { X, Y };
  };
})();
