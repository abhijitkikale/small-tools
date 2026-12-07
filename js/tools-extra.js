/* Small Tools - Expression Evaluator, Periodic Table, Signal Generator */
(function () {
  'use strict';
  const { h, fmt, num, field, input, seg, chips, rows, register } = ST;
  const M = ST.math;
  const kv = ST.store.data.kv;
  const empty = (t) => h('p', { class: 'empty' }, t);
  const note = (t) => h('p', { class: 'note' }, t);

  /* ================= Expression Evaluator ================= */
  register({
    id: 'exprcalc', name: 'Expression Evaluator', desc: 'Type a whole expression, with x and y', cat: 'math', icon: 'fx', keywords: 'formula evaluate expression scientific calculator variables sqrt sin cos log',
    how: {
      steps: ['Type an expression such as 2(3+4)^2 or sin(30)+sqrt(16). The key row adds π, √(, ^, brackets, × ÷ and !.', 'Pick Degrees or Radians for sin, cos and tan.', 'Use x and y in your expression and give them values below it. The answer shows as you type.'],
      tip: 'Implied multiplication works: 2π and 3(4+1) are fine. Percent counts as ÷100, so 50% is 0.5. If the expression is not valid, the message says what to fix.',
    },
    render(root) {
      let deg = kv.exprDeg !== false;
      const ex = h('input', { class: 'inp mono', type: 'text', inputmode: 'text', placeholder: '2(3+4)^2 + sqrt(16)', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Expression' });
      const vx = input({ type: 'text', placeholder: '0' }), vy = input({ type: 'text', placeholder: '0' });
      const out = h('div', { class: 'card' });
      const err = h('p', { class: 'warn hidden' });
      const keys = ['π', '√(', '^', '(', ')', '×', '÷', '!', '%', 'sin(', 'cos(', 'tan(', 'ln(', 'log(', 'e', 'x', 'y'];
      const pad = h('div', { class: 'fx-keys' }, keys.map((k) => h('button', { type: 'button', class: 'key sm fn', onclick: () => {
        const a = ex.selectionStart == null ? ex.value.length : ex.selectionStart, b = ex.selectionEnd == null ? a : ex.selectionEnd;
        ex.value = ex.value.slice(0, a) + k + ex.value.slice(b); ex.focus(); const c = a + k.length; ex.setSelectionRange(c, c); update();
      } }, k)), h('button', { type: 'button', class: 'key sm', 'aria-label': 'Backspace', onclick: () => { ex.value = ex.value.slice(0, -1); update(); } }, '⌫'), h('button', { type: 'button', class: 'key sm', onclick: () => { ex.value = ''; update(); } }, 'C'));
      let last = '';
      function update() {
        const src = ex.value.trim(); last = ''; err.classList.add('hidden');
        if (!src) { out.replaceChildren(empty('Type an expression to see the answer.')); return; }
        const scope = { x: M.parseNum(vx.value), y: M.parseNum(vy.value) };
        if (Number.isNaN(scope.x)) scope.x = 0;
        if (Number.isNaN(scope.y)) scope.y = 0;
        try {
          const v = M.evaluate(src, scope, { deg });
          if (typeof v !== 'number') throw new Error('That does not give a number.');
          const t = M.fmt(v, 12); last = t;
          out.replaceChildren(rows(['Answer', t], Number.isFinite(v) && Math.abs(v) > 0 && (Math.abs(v) >= 1e9 || Math.abs(v) < 1e-4) ? [['Scientific', v.toExponential(8)]] : []));
        } catch (e) { out.replaceChildren(empty('Keep typing. Not a complete expression yet.')); err.textContent = e.message || 'Check the expression.'; err.classList.remove('hidden'); }
      }
      [ex, vx, vy].forEach((e) => e.addEventListener('input', update));
      const copy = h('button', { type: 'button', class: 'btn ghost', onclick: () => last && ST.copy(last) }, 'Copy answer');
      root.append(seg([['d', 'Degrees'], ['r', 'Radians']], deg ? 'd' : 'r', (v) => { deg = v === 'd'; kv.exprDeg = deg; ST.store.save(); update(); }),
        field('Expression', ex), pad, err, h('div', { class: 'grid2' }, field('x =', vx), field('y =', vy)), out, copy,
        ST.ref('Functions you can use', [[null, 'Roots and powers', 'sqrt  cbrt  ^  exp'], [null, 'Logs', 'ln  log  log2'], [null, 'Trig', 'sin cos tan asin acos atan'], [null, 'Hyperbolic', 'sinh cosh tanh'], [null, 'Other', 'abs  round  floor  ceil  !  ncr  npr  gcd'], [null, 'Constants', 'π  e']], 'Names are not case sensitive. Brackets must match.'));
      update();
    },
  });

  /* ================= Periodic Table ================= */
  const CATS = { nm: ['Nonmetal', '#6fbf8e'], ng: ['Noble gas', '#8f8fe0'], ak: ['Alkali metal', '#e0775f'], ae: ['Alkaline earth', '#e8a24a'], tm: ['Transition metal', '#6f9fd6'], pt: ['Post-transition', '#9fb4bf'], ml: ['Metalloid', '#c2b45a'], ha: ['Halogen', '#d98fc0'], la: ['Lanthanide', '#5fb7b0'], ac: ['Actinide', '#b28fd9'], un: ['Superheavy, predicted', '#9a9a9a'] };
  // symbol, name, mass (round brackets in the table mean no stable isotope: mass number of the longest-lived one), category
  const EL = ('H,Hydrogen,1.008,nm;He,Helium,4.0026,ng;Li,Lithium,6.94,ak;Be,Beryllium,9.0122,ae;B,Boron,10.81,ml;C,Carbon,12.011,nm;N,Nitrogen,14.007,nm;O,Oxygen,15.999,nm;F,Fluorine,18.998,ha;Ne,Neon,20.180,ng;' +
    'Na,Sodium,22.990,ak;Mg,Magnesium,24.305,ae;Al,Aluminium,26.982,pt;Si,Silicon,28.085,ml;P,Phosphorus,30.974,nm;S,Sulfur,32.06,nm;Cl,Chlorine,35.45,ha;Ar,Argon,39.948,ng;K,Potassium,39.098,ak;Ca,Calcium,40.078,ae;' +
    'Sc,Scandium,44.956,tm;Ti,Titanium,47.867,tm;V,Vanadium,50.942,tm;Cr,Chromium,51.996,tm;Mn,Manganese,54.938,tm;Fe,Iron,55.845,tm;Co,Cobalt,58.933,tm;Ni,Nickel,58.693,tm;Cu,Copper,63.546,tm;Zn,Zinc,65.38,tm;' +
    'Ga,Gallium,69.723,pt;Ge,Germanium,72.630,ml;As,Arsenic,74.922,ml;Se,Selenium,78.971,nm;Br,Bromine,79.904,ha;Kr,Krypton,83.798,ng;Rb,Rubidium,85.468,ak;Sr,Strontium,87.62,ae;Y,Yttrium,88.906,tm;Zr,Zirconium,91.224,tm;' +
    'Nb,Niobium,92.906,tm;Mo,Molybdenum,95.95,tm;Tc,Technetium,(98),tm;Ru,Ruthenium,101.07,tm;Rh,Rhodium,102.91,tm;Pd,Palladium,106.42,tm;Ag,Silver,107.87,tm;Cd,Cadmium,112.41,tm;In,Indium,114.82,pt;Sn,Tin,118.71,pt;' +
    'Sb,Antimony,121.76,ml;Te,Tellurium,127.60,ml;I,Iodine,126.90,ha;Xe,Xenon,131.29,ng;Cs,Caesium,132.91,ak;Ba,Barium,137.33,ae;' +
    'La,Lanthanum,138.91,la;Ce,Cerium,140.12,la;Pr,Praseodymium,140.91,la;Nd,Neodymium,144.24,la;Pm,Promethium,(145),la;Sm,Samarium,150.36,la;Eu,Europium,151.96,la;Gd,Gadolinium,157.25,la;Tb,Terbium,158.93,la;Dy,Dysprosium,162.50,la;Ho,Holmium,164.93,la;Er,Erbium,167.26,la;Tm,Thulium,168.93,la;Yb,Ytterbium,173.05,la;Lu,Lutetium,174.97,la;' +
    'Hf,Hafnium,178.49,tm;Ta,Tantalum,180.95,tm;W,Tungsten,183.84,tm;Re,Rhenium,186.21,tm;Os,Osmium,190.23,tm;Ir,Iridium,192.22,tm;Pt,Platinum,195.08,tm;Au,Gold,196.97,tm;Hg,Mercury,200.59,tm;Tl,Thallium,204.38,pt;Pb,Lead,207.2,pt;Bi,Bismuth,208.98,pt;Po,Polonium,(209),pt;At,Astatine,(210),ha;Rn,Radon,(222),ng;' +
    'Fr,Francium,(223),ak;Ra,Radium,(226),ae;Ac,Actinium,(227),ac;Th,Thorium,232.04,ac;Pa,Protactinium,231.04,ac;U,Uranium,238.03,ac;Np,Neptunium,(237),ac;Pu,Plutonium,(244),ac;Am,Americium,(243),ac;Cm,Curium,(247),ac;Bk,Berkelium,(247),ac;Cf,Californium,(251),ac;Es,Einsteinium,(252),ac;Fm,Fermium,(257),ac;Md,Mendelevium,(258),ac;No,Nobelium,(259),ac;Lr,Lawrencium,(266),ac;' +
    'Rf,Rutherfordium,(267),tm;Db,Dubnium,(268),tm;Sg,Seaborgium,(269),tm;Bh,Bohrium,(270),tm;Hs,Hassium,(277),tm;Mt,Meitnerium,(278),un;Ds,Darmstadtium,(281),un;Rg,Roentgenium,(282),un;Cn,Copernicium,(285),un;Nh,Nihonium,(286),un;Fl,Flerovium,(289),un;Mc,Moscovium,(290),un;Lv,Livermorium,(293),un;Ts,Tennessine,(294),un;Og,Oganesson,(294),un')
    .split(';').map((s, i) => { const [sy, nm, ms, ct] = s.split(','); return { n: i + 1, sy, nm, ms, ct }; });
  const GAS = new Set([1, 2, 7, 8, 9, 10, 17, 18, 36, 54, 86]), LIQ = new Set([35, 80]);
  function pos(n) { // [row, col] in an 18-column grid; f-block sits in rows 9 and 10
    if (n === 1) return [1, 1]; if (n === 2) return [1, 18];
    if (n <= 4) return [2, n - 2]; if (n <= 10) return [2, n + 8];
    if (n <= 12) return [3, n - 10]; if (n <= 18) return [3, n];
    if (n <= 36) return [4, n - 18]; if (n <= 54) return [5, n - 36];
    if (n <= 56) return [6, n - 54]; if (n <= 71) return [9, n - 54]; if (n <= 86) return [6, n - 68];
    if (n <= 88) return [7, n - 86]; if (n <= 103) return [10, n - 86]; return [7, n - 100];
  }
  function stateOf(e) { return e.n > 103 ? 'Unknown (predicted solid)' : GAS.has(e.n) ? 'Gas' : LIQ.has(e.n) ? 'Liquid' : 'Solid'; }
  function period(n) { return n <= 2 ? 1 : n <= 10 ? 2 : n <= 18 ? 3 : n <= 36 ? 4 : n <= 54 ? 5 : n <= 86 ? 6 : 7; }
  function groupOf(e) { const [r, c] = pos(e.n); return e.ct === 'la' || e.ct === 'ac' ? 'f-block' : String(c); }
  register({
    id: 'periodic', name: 'Periodic Table', desc: 'All 118 elements: search, groups, details', cat: 'math', icon: 'atom', keywords: 'chemistry element atomic number mass symbol group period',
    how: {
      steps: ['Tap any element for its name, atomic number, mass, group, period and state.', 'Search by name, symbol or number. Tap a group name below the table to highlight it.', 'The two shaded cells marked 57–71 and 89–103 jump to the lanthanide and actinide rows below the table.'],
      tip: 'Masses in brackets belong to elements with no stable form, so the number is the mass of the longest-lived known isotope. Atomic masses are rounded; check a data book for exact values.',
    },
    render(root) {
      let hi = null, q = '';
      const grid = h('div', { class: 'pt-grid' });
      const cells = {};
      EL.forEach((e) => {
        const [r, c] = pos(e.n);
        const b = h('button', { type: 'button', class: 'pt-cell', style: `grid-row:${r};grid-column:${c};--c:${CATS[e.ct][1]}`, 'aria-label': `${e.nm}, number ${e.n}`, onclick: () => detail(e) }, h('small', {}, e.n), h('b', {}, e.sy));
        cells[e.n] = b; grid.append(b);
      });
      [[6, 'La–Lu 57–71', 9], [7, 'Ac–Lr 89–103', 10]].forEach(([r, t, target]) => grid.append(h('button', { type: 'button', class: 'pt-cell ph', style: `grid-row:${r};grid-column:3`, 'aria-label': t, onclick: () => { document.querySelector('.pt-grid').scrollIntoView({ block: 'start' }); detail(EL[target === 9 ? 56 : 88]); } }, h('small', {}, target === 9 ? '57–71' : '89–103'))));
      const wrap = h('div', { class: 'pt-wrap' }, grid);
      const sf = h('input', { class: 'inp', type: 'search', placeholder: 'Search elements', autocomplete: 'off', 'aria-label': 'Search elements' });
      function paint() {
        const s = q.trim().toLowerCase(); let first = null;
        EL.forEach((e) => {
          const match = !s || e.nm.toLowerCase().includes(s) || e.sy.toLowerCase() === s || String(e.n) === s;
          const grp = !hi || e.ct === hi;
          cells[e.n].classList.toggle('dim', !(match && grp));
          if (match && s && !first) first = e;
        });
        if (first) cells[first.n].scrollIntoView({ block: 'nearest', inline: 'center' });
      }
      function detail(e) {
        const [r, c] = pos(e.n);
        const mass = e.ms.startsWith('(') ? e.ms.slice(1, -1) : e.ms;
        ST.sheet(e.nm, h('div', { class: 'stack' }, h('div', { class: 'pt-big', style: `--c:${CATS[e.ct][1]}` }, h('small', {}, e.n), h('b', {}, e.sy), h('span', {}, e.nm)),
          h('div', { class: 'card' }, rows(null, [['Atomic number', String(e.n)], ['Atomic mass', mass + ' u' + (e.ms.startsWith('(') ? ' (most stable isotope)' : '')], ['Category', CATS[e.ct][0]], ['Group', groupOf(e)], ['Period', String(period(e.n))], ['State at room temperature', stateOf(e)], ['Protons and electrons', String(e.n)], ['Neutrons (most common)', e.ms.startsWith('(') ? '—' : String(Math.round(parseFloat(mass)) - e.n)]])),
          note('Neutron counts vary between isotopes. This is the count for the most common one, from the rounded mass.')));
      }
      const legend = h('div', { class: 'chips' }, Object.keys(CATS).map((k) => h('button', { type: 'button', class: 'chip', onclick: (ev) => { hi = hi === k ? null : k; [...ev.currentTarget.parentNode.children].forEach((x) => x.classList.remove('on')); if (hi) ev.currentTarget.classList.add('on'); paint(); } }, h('i', { class: 'dot', style: 'background:' + CATS[k][1] }), CATS[k][0])));
      sf.addEventListener('input', () => { q = sf.value; paint(); });
      root.append(sf, wrap, h('div', { class: 'h2', style: 'margin:0' }, 'Groups'), legend);
    },
  });

  /* ================= Signal Generator ================= */
  const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const noteOf = (f) => { const n = Math.round(12 * Math.log2(f / 440) + 69); const cents = Math.round(1200 * Math.log2(f / (440 * Math.pow(2, (n - 69) / 12)))); return n < 0 || n > 127 ? '' : `${NOTES[n % 12]}${Math.floor(n / 12) - 1} ${cents >= 0 ? '+' : ''}${cents} cents`; };
  register({
    id: 'siggen', name: 'Signal Generator', desc: 'Play a pure tone or sweep, 10 Hz to 22 kHz', cat: 'snd', icon: 'wave', keywords: 'tone sine square sawtooth frequency generator hz sweep audio test speaker',
    how: {
      steps: ['Pick a waveform and drag the frequency slider, or tap Enter exact to type a number in hertz.', 'Use fine tune for small steps in cents (100 cents is one semitone). Keep the volume low at first.', 'Choose Sweep to glide between two frequencies. Tap Play. Save a frequency with the bookmark button to come back to it.'],
      tip: 'Sound stops when you leave this screen or lock the phone, because a web page cannot play in the background. Phone speakers cannot make very low notes, so below about 100 Hz you may only feel a click.',
    },
    render(root) {
      let ctx = null, osc = null, gain = null, playing = false, wave = 'sine', pos = 0.3, cents = 0, level = 0.25, mode = 'tone', wl = null, sweepTimer = 0, raf = 0, t0 = 0;
      let sa = 200, sb = 2000, sd = 5;
      const fOf = (p) => 10 * Math.pow(2200, p);
      const base = () => fOf(pos) * Math.pow(2, cents / 1200);
      const big = h('div', { class: 'hero-v', style: 'font-size:56px' }), nt = h('p', { class: 'note', style: 'margin:0' });
      const slider = h('input', { type: 'range', min: 0, max: 5000, value: Math.round(pos * 5000), 'aria-label': 'Frequency' });
      const fine = h('input', { type: 'range', min: -100, max: 100, value: 0, 'aria-label': 'Fine tune in cents' });
      const lvl = h('input', { type: 'range', min: 0, max: 100, value: 25, 'aria-label': 'Level' });
      const exact = h('input', { class: 'inp', type: 'number', inputmode: 'decimal', placeholder: 'Hz, 10 to 22000', 'aria-label': 'Exact frequency in hertz' });
      const exactF = h('div', { class: 'hidden' }, field('Exact frequency (Hz)', exact));
      const sweepBox = h('div', { class: 'stack hidden' }, h('div', { class: 'grid2' }, field('From (Hz)', input({ type: 'number', value: sa })), field('To (Hz)', input({ type: 'number', value: sb }))), field('Seconds per sweep', input({ type: 'number', value: sd })));
      const [fa, fb] = sweepBox.querySelectorAll('input'), fd = sweepBox.querySelectorAll('input')[2];
      const playBtn = h('button', { type: 'button', class: 'btn block', onclick: () => (playing ? stop() : start()) }, 'Play');
      const marks = h('div', { class: 'chips' });
      const keep = ST.toggle('Keep screen on', false, async (on) => { try { if (on && navigator.wakeLock) wl = await navigator.wakeLock.request('screen'); else if (wl) { wl.release(); wl = null; } } catch (e) { /* not allowed */ } });
      function paintMarks() {
        const list = Array.isArray(kv.sigMarks) ? kv.sigMarks : [];
        marks.replaceChildren(...list.map((f) => h('button', { type: 'button', class: 'chip', onclick: () => { setF(f); }, oncontextmenu: (e) => e.preventDefault() }, ST.eng(f, 'Hz', 4))), ...(list.length ? [h('button', { type: 'button', class: 'chip', onclick: () => { kv.sigMarks = []; ST.store.save(); paintMarks(); } }, 'Clear')] : []));
      }
      function setF(f) { f = Math.max(10, Math.min(22000, f)); pos = Math.log(f / 10) / Math.log(2200); cents = 0; slider.value = Math.round(pos * 5000); fine.value = 0; refresh(); }
      function refresh() {
        if (mode === 'tone') { const f = base(); big.textContent = ST.eng(f, 'Hz', 5); nt.textContent = noteOf(f) + (f > 16000 ? '. Very high: many adults cannot hear this.' : ''); if (osc) osc.frequency.setTargetAtTime(f, ctx.currentTime, 0.02); }
      }
      function ensure() {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { ST.toast('This browser has no audio support'); return false; }
        if (!ctx) ctx = new AC(); if (ctx.state === 'suspended') ctx.resume(); return true;
      }
      function start() {
        if (!ensure()) return;
        osc = ctx.createOscillator(); gain = ctx.createGain(); osc.type = wave; gain.gain.value = 0; osc.connect(gain); gain.connect(ctx.destination);
        const t = ctx.currentTime; gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(level * level * 0.6, t + 0.05);
        if (mode === 'tone') osc.frequency.value = base(); else sweep();
        osc.start(); playing = true; playBtn.textContent = 'Stop'; playBtn.classList.add('ghost');
      }
      function sweep() {
        const a = Math.max(10, Math.min(22000, +fa.value || 200)), b = Math.max(10, Math.min(22000, +fb.value || 2000)), d = Math.max(0.5, +fd.value || 5);
        const run = () => { const t = ctx.currentTime; osc.frequency.cancelScheduledValues(t); osc.frequency.setValueAtTime(a, t); osc.frequency.exponentialRampToValueAtTime(b, t + d); t0 = performance.now(); };
        run(); clearInterval(sweepTimer); sweepTimer = setInterval(run, d * 1000);
        cancelAnimationFrame(raf);
        const tick = () => { const k = Math.min(1, (performance.now() - t0) / (d * 1000)); const f = a * Math.pow(b / a, k); big.textContent = ST.eng(f, 'Hz', 4); nt.textContent = `Sweeping ${ST.eng(a, 'Hz', 3)} to ${ST.eng(b, 'Hz', 3)} every ${d} s`; raf = requestAnimationFrame(tick); };
        tick();
      }
      function stop() {
        clearInterval(sweepTimer); cancelAnimationFrame(raf);
        if (osc) { const t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, 0.02); const o = osc; setTimeout(() => { try { o.stop(); o.disconnect(); } catch (e) { /* done */ } }, 150); }
        osc = null; playing = false; playBtn.textContent = 'Play'; playBtn.classList.remove('ghost'); refresh();
      }
      slider.addEventListener('input', () => { pos = slider.value / 5000; refresh(); });
      fine.addEventListener('input', () => { cents = +fine.value; refresh(); });
      lvl.addEventListener('input', () => { level = lvl.value / 100; if (gain) gain.gain.setTargetAtTime(level * level * 0.6, ctx.currentTime, 0.02); });
      exact.addEventListener('input', () => { const f = parseFloat(exact.value); if (f >= 10 && f <= 22000) setF(f); });
      [fa, fb, fd].forEach((e) => e.addEventListener('change', () => { if (playing && mode === 'sweep') { stop(); start(); } }));
      const onHide = () => { if (document.hidden && playing) stop(); };
      document.addEventListener('visibilitychange', onHide);
      root.append(h('div', { class: 'card' }, h('div', { class: 'hero-l' }, 'Frequency'), big, nt),
        seg([['tone', 'Tone'], ['sweep', 'Sweep']], mode, (m) => { mode = m; sweepBox.classList.toggle('hidden', m !== 'sweep'); slider.parentNode.classList.toggle('hidden', m !== 'tone'); if (m === 'tone') { clearInterval(sweepTimer); cancelAnimationFrame(raf); if (osc) { osc.frequency.cancelScheduledValues(ctx.currentTime); } refresh(); } else if (playing) { clearInterval(sweepTimer); sweep(); } else { big.textContent = ST.eng(+fa.value, 'Hz', 4); nt.textContent = 'Press Play to start the sweep'; } }),
        seg([['sine', 'Sine'], ['square', 'Square'], ['triangle', 'Triangle'], ['sawtooth', 'Sawtooth']], wave, (w) => { wave = w; if (osc) osc.type = w; }),
        h('div', { class: 'stack' }, h('div', {}, slider, h('div', { class: 'row', style: 'padding:0' }, h('span', {}, '10 Hz'), h('b', { style: 'font-size:15px' }, '22 kHz'))),
          h('button', { type: 'button', class: 'linkish', onclick: () => exactF.classList.toggle('hidden') }, 'Enter exact'), exactF,
          h('div', {}, h('div', { class: 'field-l' }, 'Fine tune (cents)'), fine)),
        sweepBox,
        h('div', {}, h('div', { class: 'field-l' }, 'Level'), lvl), playBtn,
        h('div', { class: 'btns' }, h('button', { type: 'button', class: 'btn ghost', onclick: () => { const f = mode === 'tone' ? base() : +fa.value; kv.sigMarks = [...(Array.isArray(kv.sigMarks) ? kv.sigMarks : []).filter((x) => Math.abs(x - f) > 0.01), +f.toFixed(2)].slice(-12); ST.store.save(); paintMarks(); ST.toast('Bookmarked'); } }, 'Bookmark this frequency')),
        marks, keep,
        h('p', { class: 'warn' }, 'Keep it quiet. Loud tones can hurt your hearing, and high tones can upset pets. Do not hold the speaker to your ear, and do not use headphones until you have set a low level.'),
        ST.ref('What the frequencies mean', [[null, 'A4 (tuning note)', '440 Hz'], [null, 'Middle C', '261.6 Hz'], [null, 'Mains hum', '50 or 60 Hz'], [null, 'Human voice', '85 to 255 Hz'], [null, 'Hearing range (young adult)', '20 Hz to 20 kHz'], [null, 'Dog whistle', 'about 23 to 54 kHz'], [null, 'Mosquito tone', 'about 17 kHz']], 'A phone speaker is not a calibrated instrument. Use this for testing, tuning and curiosity, not for measurement.'));
      slider.parentNode.classList.remove('hidden'); refresh(); paintMarks();
      return () => { document.removeEventListener('visibilitychange', onHide); stop(); if (wl) { try { wl.release(); } catch (e) { /* ignore */ } } if (ctx) { try { ctx.close(); } catch (e) { /* ignore */ } } };
    },
  });
})();
