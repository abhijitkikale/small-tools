/* Small Tools - electronics pack: Ohm's law, Resistor colour code, LED resistor, Capacitor code, Inductor, Wire (AWG) */
(function () {
  'use strict';
  const { h, rows, register, seg, field, chips } = ST;
  const M = ST.math;
  const kv = ST.store.data.kv;
  const E = (v, u, s) => ST.eng(v, u, s || 4);
  const empty = (t) => h('p', { class: 'empty' }, t);
  const warn = (t) => h('p', { class: 'warn' }, t);
  const tin = (ph, val, label) => h('input', { class: 'inp', type: 'text', inputmode: 'text', placeholder: ph || '', value: val == null ? '' : val, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': label || ph || 'value' });
  // null = empty, NaN = not understood
  const val = (el) => { const t = el.value.trim(); if (!t) return null; const v = M.parseEng(t); return v; };
  const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
  const E24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
  function nearest(v, series, up) {
    if (!(v > 0)) return NaN;
    const dec = Math.floor(Math.log10(v));
    let best = null;
    for (let d = dec - 1; d <= dec + 1; d++) for (const m of series) {
      const c = m * 10 ** d;
      if (up ? c >= v * 0.9999999 : true) { const dist = Math.abs(Math.log(c / v)); if (best === null || dist < best.dist) best = { c, dist }; }
    }
    return best.c;
  }
  const isStd = (v, series) => series.some((m) => { const d = Math.floor(Math.log10(v)); return Math.abs(v / 10 ** d - m) < 1e-6 || Math.abs(v / 10 ** (d - 1) / 10 - m) < 1e-6; });
  const parseList = (t) => t.split(/[\s,;+]+/).filter(Boolean).map((s) => M.parseEng(s));

  /* ================= Ohm's law ================= */
  register({
    id: 'ohm', name: "Ohm's law", desc: 'V, I, R, P plus series, parallel and dividers', cat: 'elec', icon: 'bolt',
    keywords: 'voltage current resistance power watts volts amps series parallel divider',
    how: {
      steps: ['Pick Ohm and power, Combine, or Divider.', 'Ohm and power: fill in any two of V, I, R and P and the other two appear.', 'Type values like 4k7, 2.2M or 100m. The letter after the number sets the size.'],
      tip: 'In Combine, list resistor values separated by spaces. In Divider, add a load to see how it pulls the output down.',
    },
    render(root) {
      let mode = kv.ohmMode || 'ohm';
      const body = h('div', { class: 'stack' });
      function ohm() {
        const names = [['V', 'Voltage', 'V'], ['I', 'Current', 'A'], ['R', 'Resistance', 'Ω'], ['P', 'Power', 'W']];
        const ins = {}; names.forEach(([k, l]) => { ins[k] = tin('', '', l); });
        const out = h('div', { class: 'card' });
        const update = () => {
          const v = {}; let filled = 0, bad = false;
          names.forEach(([k]) => { const x = val(ins[k]); if (x !== null) { filled++; if (Number.isNaN(x) || x < 0) bad = true; v[k] = x; } });
          if (bad) return out.replaceChildren(warn('One of the values is not understood. Try 4.7k or 100m.'));
          if (filled < 2) return out.replaceChildren(empty('Fill in any two values.'));
          if (filled > 2) return out.replaceChildren(warn('Fill in just two values and leave the rest blank.'));
          const k = Object.keys(v).sort().join('');
          let V, I, R, P;
          if (k === 'IV') { V = v.V; I = v.I; R = V / I; P = V * I; }
          else if (k === 'RV') { V = v.V; R = v.R; I = V / R; P = V * V / R; }
          else if (k === 'PV') { V = v.V; P = v.P; I = P / V; R = V * V / P; }
          else if (k === 'IR') { I = v.I; R = v.R; V = I * R; P = I * I * R; }
          else if (k === 'IP') { I = v.I; P = v.P; V = P / I; R = P / (I * I); }
          else { R = v.R; P = v.P; V = Math.sqrt(P * R); I = Math.sqrt(P / R); }
          if (![V, I, R, P].every(Number.isFinite)) return out.replaceChildren(warn('That combination divides by zero.'));
          const adv = [['Conductance', E(1 / R, 'S')]];
          out.replaceChildren(rows(['Solved', `${E(V, 'V')}  ·  ${E(I, 'A')}`], [['Voltage', E(V, 'V')], ['Current', E(I, 'A')], ['Resistance', E(R, 'Ω')], ['Power', E(P, 'W')], ...adv, ['Energy in one hour', E(P * 3600, 'J') + ' (' + M.fmt(P / 1000, 4) + ' kWh' + ')']]));
        };
        ST.live(Object.values(ins), update);
        return [h('div', { class: 'grid2' }, ...names.map(([k, l, u]) => field(`${l} (${u})`, ins[k]))), out];
      }
      function combine() {
        const t = h('textarea', { class: 'inp', rows: 2, placeholder: '100 220 4k7', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Resistor values' }, kv.ohmList || '');
        const out = h('div', { class: 'card' });
        const update = () => {
          kv.ohmList = t.value; ST.store.save();
          const vals = parseList(t.value);
          if (!vals.length) return out.replaceChildren(empty('List two or more resistor values.'));
          if (vals.some((x) => Number.isNaN(x) || x < 0)) return out.replaceChildren(warn('One of the values is not understood.'));
          const s = vals.reduce((a, b) => a + b, 0), p = vals.includes(0) ? 0 : 1 / vals.reduce((a, b) => a + 1 / b, 0);
          out.replaceChildren(rows(['In series', E(s, 'Ω')], [['In parallel', E(p, 'Ω')], ['Count', String(vals.length)], ['Nearest E24, series', E(nearest(s, E24), 'Ω')], ['Nearest E24, parallel', p ? E(nearest(p, E24), 'Ω') : '—']]));
        };
        t.addEventListener('input', update); update();
        return [field('Resistor values', t, 'Separate with spaces or commas.'), out];
      }
      function divider() {
        const vin = tin('e.g. 12', kv.dvIn || '12', 'Input voltage'), r1 = tin('e.g. 10k', kv.dv1 || '10k', 'R1'), r2 = tin('e.g. 4k7', kv.dv2 || '4k7', 'R2'), rl = tin('optional', kv.dvL || '', 'Load');
        const out = h('div', { class: 'card' });
        const update = () => {
          kv.dvIn = vin.value; kv.dv1 = r1.value; kv.dv2 = r2.value; kv.dvL = rl.value; ST.store.save();
          const [Vi, R1, R2, RL] = [vin, r1, r2, rl].map(val);
          if ([Vi, R1, R2].some((x) => x === null)) return out.replaceChildren(empty('Enter the input voltage, R1 and R2.'));
          if ([Vi, R1, R2, RL].some((x) => x !== null && (Number.isNaN(x) || x < 0)) || R1 + R2 === 0) return out.replaceChildren(warn('Check the values.'));
          const Vo = (Vi * R2) / (R1 + R2), I = Vi / (R1 + R2);
          const list = [['Ratio', M.fmt(R2 / (R1 + R2), 6)], ['Current', E(I, 'A')], ['Power in R1', E(I * I * R1, 'W')], ['Power in R2', E(I * I * R2, 'W')]];
          if (RL !== null && RL > 0) { const R2e = (R2 * RL) / (R2 + RL), Vl = (Vi * R2e) / (R1 + R2e); list.unshift(['With the load', E(Vl, 'V')], ['Drop caused by load', M.fmt(((Vo - Vl) / Vo) * 100, 3) + '%']); }
          out.replaceChildren(rows(['Output voltage', E(Vo, 'V')], list));
        };
        ST.live([vin, r1, r2, rl], update);
        return [h('div', { class: 'grid2' }, field('Input voltage', vin), field('R1 (top)', r1), field('R2 (bottom)', r2), field('Load (optional)', rl)), out];
      }
      const s = seg([['ohm', 'Ohm & power'], ['comb', 'Combine'], ['div', 'Divider']], mode, (v) => { mode = v; kv.ohmMode = v; ST.store.save(); mount(); });
      function mount() { body.replaceChildren(...(mode === 'ohm' ? ohm() : mode === 'comb' ? combine() : divider())); }
      root.append(h('div', { class: 'stack' }, s, body)); mount();
    },
  });

  /* ================= Resistor colour code ================= */
  const COL = {
    black: ['Black', '#111111', 0, 1, null, 250], brown: ['Brown', '#7a4a21', 1, 10, 1, 100], red: ['Red', '#d62828', 2, 100, 2, 50], orange: ['Orange', '#f77f00', 3, 1e3, null, 15],
    yellow: ['Yellow', '#f9d62e', 4, 1e4, null, 25], green: ['Green', '#2e9c4a', 5, 1e5, 0.5, 20], blue: ['Blue', '#1c6fd1', 6, 1e6, 0.25, 10], violet: ['Violet', '#8a45c8', 7, 1e7, 0.1, 5],
    grey: ['Grey', '#8d9499', 8, 1e8, 0.05, 1], white: ['White', '#f4f4f4', 9, 1e9, null, null], gold: ['Gold', '#c9a227', null, 0.1, 5, null], silver: ['Silver', '#bfc5c9', null, 0.01, 10, null],
  };
  const DIG = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];
  const MUL = [...DIG, 'gold', 'silver'];
  const TOL = ['brown', 'red', 'green', 'blue', 'violet', 'grey', 'gold', 'silver'];
  const TCO = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey'];
  register({
    id: 'resistor', name: 'Resistor colours', desc: '4, 5 and 6 band codes, both directions', cat: 'elec', icon: 'resistor',
    keywords: 'color code bands ohms tolerance e24 smd',
    how: {
      steps: ['Pick 4, 5 or 6 bands to match your resistor.', 'Tap the colour of each band, reading from the end with the bands closest together. The value appears at once.', 'Or switch to Value to colours, type a value like 4k7, and see the bands to look for.'],
      tip: 'The tolerance band is usually gold or silver and sits a little apart from the others. Dark brown and black look alike, so check in daylight.',
    },
    render(root) {
      let dir = kv.resDir || 'read', nb = kv.resBands || 4;
      const picks = kv.resPick || { 4: ['brown', 'black', 'red', 'gold'], 5: ['brown', 'black', 'black', 'red', 'brown'], 6: ['brown', 'black', 'black', 'red', 'brown', 'red'] };
      const body = h('div', { class: 'stack' });
      const draw = (names) => h('div', { class: 'resistor', role: 'img', 'aria-label': 'Resistor with bands ' + names.map((c) => COL[c][0]).join(', ') }, h('i', { class: 'lead' }), h('div', { class: 'rbody' }, ...names.map((c, i) => h('b', { class: 'band' + (i === names.length - (nb === 6 ? 2 : 1) ? ' gap' : ''), style: 'background:' + COL[c][1] }))), h('i', { class: 'lead' }));
      const layout = () => ({ 4: [DIG, DIG, MUL, TOL], 5: [DIG, DIG, DIG, MUL, TOL], 6: [DIG, DIG, DIG, MUL, TOL, TCO] }[nb]);
      const labels = () => ({ 4: ['Band 1, first digit', 'Band 2, second digit', 'Band 3, multiplier', 'Band 4, tolerance'], 5: ['Band 1, first digit', 'Band 2, second digit', 'Band 3, third digit', 'Band 4, multiplier', 'Band 5, tolerance'], 6: ['Band 1, first digit', 'Band 2, second digit', 'Band 3, third digit', 'Band 4, multiplier', 'Band 5, tolerance', 'Band 6, temperature'] }[nb]);
      function decode(names) {
        const nd = nb === 4 ? 2 : 3; let m = 0;
        for (let i = 0; i < nd; i++) m = m * 10 + COL[names[i]][2];
        const mult = COL[names[nd]][3], tol = COL[names[nd + 1]][4], R = m * mult;
        return { R, tol, tc: nb === 6 ? COL[names[5]][5] : null };
      }
      function explain(names) {
        const { R, tol, tc } = decode(names);
        const lo = R * (1 - tol / 100), hi = R * (1 + tol / 100);
        const list = [['Tolerance', '±' + tol + '%'], ['Real value lies between', `${E(lo, 'Ω')} and ${E(hi, 'Ω')}`], ['Written as', M.fmt(R, 10) + ' Ω']];
        if (tc != null) list.push(['Temperature drift', tc + ' ppm per °C']);
        list.push(['Standard value', isStd(R, E24) ? (isStd(R, E12) ? 'E12 and E24 series' : 'E24 series') : 'not in E24, check the bands']);
        return rows(['Resistance', `${E(R, 'Ω')}  ±${tol}%`], list);
      }
      function readMode() {
        const cur = picks[nb];
        const out = h('div', { class: 'card' }); const art = h('div', { class: 'res-art' });
        const pickers = layout().map((allowed, i) => {
          const sw = allowed.map((c) => h('button', { type: 'button', class: 'swatch', 'aria-label': COL[c][0], title: COL[c][0], style: 'background:' + COL[c][1], onclick: () => { cur[i] = c; kv.resPick = picks; ST.store.save(); mark(); upd(); } }));
          const lab = h('span', { class: 'field-l' }, labels()[i]);
          const name = h('b', { class: 'cname' }, '');
          const mark = () => { sw.forEach((b, j) => b.classList.toggle('on', allowed[j] === cur[i])); name.textContent = COL[cur[i]][0]; };
          mark();
          return h('div', { class: 'picker' }, h('div', { class: 'picker-h' }, lab, name), h('div', { class: 'swatches' }, ...sw));
        });
        const upd = () => { art.replaceChildren(draw(cur)); out.replaceChildren(explain(cur)); };
        upd();
        return [art, ...pickers, out];
      }
      function valueMode() {
        const v = tin('e.g. 4k7', kv.resVal || '4k7', 'Resistance value'); const tolSel = ST.select([['1', '±1%'], ['2', '±2%'], ['5', '±5%'], ['10', '±10%'], ['0.5', '±0.5%'], ['0.1', '±0.1%']], kv.resTol || '5');
        const out = h('div', { class: 'card' }); const art = h('div', { class: 'res-art' });
        const upd = () => {
          kv.resVal = v.value; kv.resTol = tolSel.value; ST.store.save();
          const R = val(v);
          if (R === null) { art.replaceChildren(); return out.replaceChildren(empty('Enter a resistance such as 4k7, 330 or 1M.')); }
          if (Number.isNaN(R) || R <= 0) { art.replaceChildren(); return out.replaceChildren(warn('That value is not understood.')); }
          const nd = nb === 4 ? 2 : 3, e = Math.floor(Math.log10(R)); let mexp = e - (nd - 1), mant = Math.round(R / 10 ** mexp);
          if (mant >= 10 ** nd) { mant = Math.round(mant / 10); mexp++; }
          if (mexp < -2 || mexp > 9) { art.replaceChildren(); return out.replaceChildren(warn('Too small or too large for a colour code with ' + nb + ' bands.')); }
          const ds = String(mant).padStart(nd, '0').split('').map((d) => DIG[+d]);
          const mc = mexp >= 0 ? DIG[mexp] : mexp === -1 ? 'gold' : 'silver';
          const tcol = TOL.find((c) => COL[c][4] === +tolSel.value);
          if (!tcol) { art.replaceChildren(); return out.replaceChildren(warn('No colour for that tolerance.')); }
          const names = [...ds, mc, tcol, ...(nb === 6 ? ['brown'] : [])];
          const exact = Math.abs(mant * 10 ** mexp - R) <= R * 1e-9;
          art.replaceChildren(draw(names));
          out.replaceChildren(rows(['Bands, left to right', names.slice(0, nb === 6 ? 5 : nb).map((c) => COL[c][0]).join(' · ')],
            [...(exact ? [] : [['Rounded to', E(mant * 10 ** mexp, 'Ω') + ', a code holds only ' + nd + ' digits']]), ['Value', E(mant * 10 ** mexp, 'Ω')], ['Standard value', isStd(mant * 10 ** mexp, E24) ? 'yes (E24)' : 'no, nearest E24 is ' + E(nearest(R, E24), 'Ω')], ...(nb === 6 ? [['Sixth band', 'Brown means 100 ppm per °C. Change it to suit.']] : [])]));
        };
        ST.live([v, tolSel], upd);
        return [field('Resistance', v, 'Use k for thousands and M for millions.'), field('Tolerance', tolSel), art, out];
      }
      const dSeg = seg([['read', 'Colours to value'], ['make', 'Value to colours']], dir, (x) => { dir = x; kv.resDir = x; ST.store.save(); mount(); });
      const nSeg = seg([['4', '4 bands'], ['5', '5 bands'], ['6', '6 bands']], String(nb), (x) => { nb = +x; kv.resBands = nb; ST.store.save(); mount(); });
      function mount() { body.replaceChildren(...(dir === 'read' ? readMode() : valueMode())); }
      root.append(h('div', { class: 'stack' }, dSeg, nSeg, body)); mount();
    },
  });

  /* ================= LED resistor ================= */
  register({
    id: 'led', name: 'LED resistor', desc: 'Pick the series resistor for LEDs', cat: 'elec', icon: 'led',
    keywords: 'led current limiting resistor forward voltage series',
    how: {
      steps: ['Enter your supply voltage, such as 5 for USB or 3.3 for many boards.', 'Pick the LED colour for a typical forward voltage, or type your own from the datasheet, and set the current.', 'Use the standard resistor suggested, then check the power rating it needs.'],
      tip: 'Most 5 mm LEDs are happy at 10 to 20 mA. Run them lower for a longer life and less heat.',
    },
    render(root) {
      const vs = tin('e.g. 5', kv.ledVs || '5', 'Supply voltage'), vf = tin('e.g. 2.0', kv.ledVf || '2.0', 'Forward voltage'), ifc = tin('e.g. 20m', kv.ledI || '15m', 'Current'), cnt = tin('1', kv.ledN || '1', 'Number of LEDs');
      const out = h('div', { class: 'card' });
      const types = [['Red', 2.0], ['Yellow', 2.1], ['Green', 2.2], ['Blue', 3.0], ['White', 3.2], ['IR', 1.3]];
      const cp = h('div', { class: 'chips' }, types.map(([n, v]) => h('button', { type: 'button', class: 'chip', onclick: () => { vf.value = v.toFixed(1); upd(); } }, n)));
      const mode = { v: kv.ledMode || 'series' }; let ser = kv.ledSeries || 'E24';
      function upd() {
        kv.ledVs = vs.value; kv.ledVf = vf.value; kv.ledI = ifc.value; kv.ledN = cnt.value; kv.ledMode = mode.v; kv.ledSeries = ser; ST.store.save();
        const [Vs, Vf, I, N] = [vs, vf, ifc, cnt].map(val);
        if ([Vs, Vf, I].some((x) => x === null)) return out.replaceChildren(empty('Fill in the supply, forward voltage and current.'));
        const n = N === null ? 1 : N;
        if ([Vs, Vf, I, n].some(Number.isNaN) || I <= 0 || !Number.isInteger(n) || n < 1 || n > 100) return out.replaceChildren(warn('Check the values. The LED count must be a whole number.'));
        const series = mode.v === 'series';
        const vdrop = series ? n * Vf : Vf, Itot = series ? I : I * n;
        if (Vs <= vdrop) return out.replaceChildren(warn(`The supply (${E(Vs, 'V')}) must be higher than the LED voltage (${E(vdrop, 'V')}).`));
        const R = (Vs - vdrop) / I, Rs = ST.stdValue(R, ser, 1), Ia = (Vs - vdrop) / Rs, Pr = Ia * Ia * Rs;
        const list = [['Exact resistor', E(R, 'Ω')], ['Use standard (' + ser + ', at or above)', E(Rs, 'Ω')], ['Real current then', E(Ia, 'A')], ['Resistor power', E(Pr, 'W')], ['Choose a rating of', Pr <= 0.125 ? '1/8 W or more' : Pr <= 0.25 ? '1/4 W or more' : Pr <= 0.5 ? '1/2 W or more' : Pr <= 1 ? '1 W or more' : '2 W or more'], ['Supply current', E(series ? Ia : Ia * n, 'A')], ['Total power from supply', E(Vs * (series ? Ia : Ia * n), 'W')]];
        if (!series) list.splice(1, 0, ['Each LED gets its own resistor', n + ' resistors']);
        out.replaceChildren(rows([series ? 'Resistor' : 'Resistor for each LED', E(Rs, 'Ω')], list), n > 1 && series && Vs < n * Vf + 0.5 ? warn('Leaves very little headroom. Current will wander with small voltage changes.') : '');
      }
      const m = seg([['series', 'In series'], ['para', 'In parallel']], mode.v, (x) => { mode.v = x; upd(); });
      const sr = h('div', { class: 'stack' }, h('div', { class: 'field-l' }, 'Resistor series'), ST.chips(['E12', 'E24', 'E96'], ser, (v) => { ser = v; upd(); }));
      ST.live([vs, vf, ifc, cnt], upd);
      root.append(h('div', { class: 'stack' }, h('div', { class: 'grid2' }, field('Supply (V)', vs), field('LED voltage (V)', vf)), cp, h('div', { class: 'grid2' }, field('LED current', ifc, 'Like 20m for 20 mA'), field('Number of LEDs', cnt)), m, sr, out, ST.ref('Typical LED voltage drop', [['#e0603a', 'Red', '1.8 to 2.2 V'], ['#e0b02a', 'Yellow, amber', '2.0 to 2.2 V'], ['#2e9c5a', 'Green', '2.0 to 3.2 V'], ['#4f7fe8', 'Blue', '2.8 to 3.4 V'], [null, 'White', '2.8 to 3.4 V'], [null, 'Infrared', '1.2 to 1.6 V']], 'Use the figure from the datasheet when you have it. The supply must be higher than the LED voltage, with a little spare.')));
    },
  });

  /* ================= Capacitor code ================= */
  const CAPTOL = { B: '±0.1 pF', C: '±0.25 pF', D: '±0.5 pF', F: '±1%', G: '±2%', J: '±5%', K: '±10%', M: '±20%', Z: '+80% / −20%' };
  register({
    id: 'capacitor', name: 'Capacitor code', desc: 'Read 104 style codes, and combine', cat: 'elec', icon: 'cap',
    keywords: 'capacitance 104 ceramic farad picofarad nanofarad microfarad series parallel code marking',
    how: {
      steps: ['Pick Read code, Make code, or Combine.', 'Read code: type what is printed on the part, such as 104 or 473K. Make code: type a value like 100n.', 'Combine: list values to see the total in series and in parallel.'],
      tip: 'The first two digits are the value and the third is how many zeros to add, in picofarads. So 104 is 10 followed by 4 zeros, which is 100,000 pF, or 100 nF.',
    },
    render(root) {
      let mode = kv.capMode || 'read';
      const body = h('div', { class: 'stack' });
      function read() {
        const c = tin('e.g. 104 or 473K', kv.capCode || '104', 'Code'); const out = h('div', { class: 'card' });
        const upd = () => {
          kv.capCode = c.value; ST.store.save();
          const t = c.value.trim().toUpperCase().replace(/\s+/g, '');
          if (!t) return out.replaceChildren(empty('Type the code printed on the capacitor.'));
          let m = /^(\d{2})(\d)([BCDFGJKMZ])?$/.exec(t), pf;
          const r = /^(\d)R(\d)([BCDFGJKMZ])?$/.exec(t);
          let tol = null;
          if (m) { const d = +m[1], e = +m[2]; pf = e === 8 ? d * 0.01 : e === 9 ? d * 0.1 : d * 10 ** e; tol = m[3]; }
          else if (r) { pf = +(r[1] + '.' + r[2]); tol = r[3]; }
          else if (/^\d{1,2}$/.test(t)) { pf = +t; }
          else return out.replaceChildren(warn('Codes look like 104, 473K or 4R7. Check what is printed.'));
          const F = pf * 1e-12;
          out.replaceChildren(rows(['Capacitance', E(F, 'F')], [['In picofarads', M.fmt(pf, 8) + ' pF'], ['In nanofarads', M.fmt(pf / 1e3, 8) + ' nF'], ['In microfarads', M.fmt(pf / 1e6, 8) + ' µF'], ...(tol ? [['Tolerance', CAPTOL[tol]]] : [['Tolerance', 'not printed']])]));
        };
        ST.live([c], upd);
        return [field('Printed code', c, 'A letter at the end, like K, is the tolerance.'), out];
      }
      function make() {
        const v = tin('e.g. 100n', kv.capVal || '100n', 'Capacitance'); const out = h('div', { class: 'card' });
        const upd = () => {
          kv.capVal = v.value; ST.store.save();
          const F = val(v);
          if (F === null) return out.replaceChildren(empty('Enter a value such as 100n, 4.7u or 22p.'));
          if (Number.isNaN(F) || F <= 0) return out.replaceChildren(warn('That value is not understood.'));
          const pf = F * 1e12; let code;
          if (pf < 10) code = pf < 1 ? '—' : String(Math.floor(pf)) + 'R' + String(Math.round((pf - Math.floor(pf)) * 10)).slice(0, 1);
          else { let e = Math.floor(Math.log10(pf)) - 1; let d = Math.round(pf / 10 ** e); if (d >= 100) { d = Math.round(d / 10); e++; } code = String(d) + e; }
          const back = /^\d{3}$/.test(code) ? +(code.slice(0, 2)) * 10 ** +code[2] : null;
          const exact = back !== null && Math.abs(back - pf) < pf * 1e-6;
          out.replaceChildren(rows(['Marking', code], [['Value', E(F, 'F')], ['With tolerance', 'add J (5%), K (10%) or M (20%), e.g. ' + code + 'K'], ...(exact || pf < 10 ? [] : [['Note', 'Needs more than two digits, so the code is rounded to ' + (back ? E(back * 1e-12, 'F') : '—')]])]));
        };
        ST.live([v], upd);
        return [field('Capacitance', v), out];
      }
      function combine() {
        const t = h('textarea', { class: 'inp', rows: 2, placeholder: '100n 220n 1u', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Capacitor values' }, kv.capList || ''); const out = h('div', { class: 'card' });
        const upd = () => {
          kv.capList = t.value; ST.store.save();
          const vals = parseList(t.value);
          if (!vals.length) return out.replaceChildren(empty('List two or more capacitor values.'));
          if (vals.some((x) => Number.isNaN(x) || x <= 0)) return out.replaceChildren(warn('One of the values is not understood.'));
          const par = vals.reduce((a, b) => a + b, 0), ser = 1 / vals.reduce((a, b) => a + 1 / b, 0);
          out.replaceChildren(rows(['In parallel', E(par, 'F')], [['In series', E(ser, 'F')], ['Count', String(vals.length)]]));
        };
        t.addEventListener('input', upd); upd();
        return [field('Capacitor values', t, 'Parallel adds up. Series is smaller than the smallest part.'), out];
      }
      const s = seg([['read', 'Read code'], ['make', 'Make code'], ['comb', 'Combine']], mode, (x) => { mode = x; kv.capMode = x; ST.store.save(); mount(); });
      function mount() { body.replaceChildren(...(mode === 'read' ? read() : mode === 'make' ? make() : combine())); }
      root.append(h('div', { class: 'stack' }, s, body)); mount();
    },
  });

  /* ================= Inductor ================= */
  register({
    id: 'inductor', name: 'Inductor', desc: 'Code, colour bands, reactance, resonance', cat: 'elec', icon: 'coil',
    keywords: 'coil henry reactance resonant frequency lc series parallel code microhenry',
    how: {
      steps: ['Pick Code, Colour bands, Reactance, Resonance or Combine.', 'Code: type the marking such as 101 (100 µH) or 4R7. Reactance: enter the inductance and a frequency.', 'Resonance: enter an inductor and capacitor to find where they ring together.'],
      tip: 'Small inductors are marked the same way as capacitors, but in microhenries. 101 is 10 followed by 1 zero, which is 100 µH.',
    },
    render(root) {
      let mode = kv.indMode || 'code';
      const body = h('div', { class: 'stack' });
      function code() {
        const c = tin('e.g. 101 or 4R7', kv.indCode || '101', 'Code'); const out = h('div', { class: 'card' });
        const upd = () => {
          kv.indCode = c.value; ST.store.save();
          const t = c.value.trim().toUpperCase().replace(/\s/g, '');
          if (!t) return out.replaceChildren(empty('Type the marking on the inductor.'));
          let uH, m;
          if ((m = /^(\d{2})(\d)$/.exec(t))) uH = +m[1] * 10 ** +m[2] / 1;
          else if ((m = /^(\d*)R(\d+)$/.exec(t))) uH = +((m[1] || '0') + '.' + m[2]);
          else return out.replaceChildren(warn('Codes look like 101, 222 or 4R7.'));
          if (/^\d{3}$/.test(t)) uH = +t.slice(0, 2) * 10 ** +t[2];
          const H = uH * 1e-6;
          out.replaceChildren(rows(['Inductance', E(H, 'H')], [['In microhenries', M.fmt(uH, 8) + ' µH'], ['In millihenries', M.fmt(uH / 1000, 8) + ' mH'], ['Reactance at 1 MHz', E(2 * Math.PI * 1e6 * H, 'Ω')]]));
        };
        ST.live([c], upd); return [field('Printed code', c, 'Value is in microhenries.'), out];
      }
      function react() {
        const l = tin('e.g. 10m', kv.indL || '10m', 'Inductance'), f = tin('e.g. 1k', kv.indF || '1k', 'Frequency'); const out = h('div', { class: 'card' });
        const upd = () => {
          kv.indL = l.value; kv.indF = f.value; ST.store.save();
          const [L, F] = [val(l), val(f)];
          if (L === null || F === null) return out.replaceChildren(empty('Enter an inductance and a frequency.'));
          if ([L, F].some((x) => Number.isNaN(x) || x <= 0)) return out.replaceChildren(warn('Check the values.'));
          const X = 2 * Math.PI * F * L;
          out.replaceChildren(rows(['Reactance X_L', E(X, 'Ω')], [['Angular frequency ω', M.fmt(2 * Math.PI * F, 8) + ' rad/s'], ['At 10× the frequency', E(X * 10, 'Ω')], ['Current at 5 V', E(5 / X, 'A')]]));
        };
        ST.live([l, f], upd); return [h('div', { class: 'grid2' }, field('Inductance (H)', l), field('Frequency (Hz)', f)), out];
      }
      function reson() {
        const l = tin('e.g. 100u', kv.rL || '100u', 'Inductance'), c = tin('e.g. 100n', kv.rC || '100n', 'Capacitance'); const out = h('div', { class: 'card' });
        const upd = () => {
          kv.rL = l.value; kv.rC = c.value; ST.store.save();
          const [L, C] = [val(l), val(c)];
          if (L === null || C === null) return out.replaceChildren(empty('Enter an inductance and a capacitance.'));
          if ([L, C].some((x) => Number.isNaN(x) || x <= 0)) return out.replaceChildren(warn('Check the values.'));
          const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C)), Z = Math.sqrt(L / C);
          out.replaceChildren(rows(['Resonant frequency', E(f0, 'Hz')], [['Period', E(1 / f0, 's')], ['Characteristic impedance', E(Z, 'Ω')], ['Reactance of each at f₀', E(2 * Math.PI * f0 * L, 'Ω')], ['Q with 10 Ω resistance', M.fmt(Z / 10, 4)]]));
        };
        ST.live([l, c], upd); return [h('div', { class: 'grid2' }, field('Inductor (H)', l), field('Capacitor (F)', c)), out];
      }
      function comb() {
        const t = h('textarea', { class: 'inp', rows: 2, placeholder: '10u 22u 100u', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Inductor values' }, kv.indList || ''); const out = h('div', { class: 'card' });
        const upd = () => {
          kv.indList = t.value; ST.store.save();
          const v = parseList(t.value);
          if (!v.length) return out.replaceChildren(empty('List two or more inductor values.'));
          if (v.some((x) => Number.isNaN(x) || x <= 0)) return out.replaceChildren(warn('One of the values is not understood.'));
          out.replaceChildren(rows(['In series', E(v.reduce((a, b) => a + b, 0), 'H')], [['In parallel', E(1 / v.reduce((a, b) => a + 1 / b, 0), 'H')], ['Note', 'Assumes the coils are far apart (no mutual coupling)']]));
        };
        t.addEventListener('input', upd); upd(); return [field('Inductor values', t), out];
      }
      function bands() {
        const COL = [['Black', 0, '#222'], ['Brown', 1, '#7a4a21'], ['Red', 2, '#d3392b'], ['Orange', 3, '#ef8a1f'], ['Yellow', 4, '#f1d12a'], ['Green', 5, '#2e9c5a'], ['Blue', 6, '#3f6fd6'], ['Violet', 7, '#8a4fc2'], ['Grey', 8, '#8f969b'], ['White', 9, '#f2f2f2'], ['Gold', 'g', '#c9a227'], ['Silver', 's', '#bfc5c9']];
        const TOL = { Brown: 1, Red: 2, Green: 0.5, Blue: 0.25, Violet: 0.1, Grey: 0.05, Gold: 5, Silver: 10 };
        let nb = kv.indBandN || 4; kv.indBands = kv.indBands || {};
        const host = h('div', { class: 'stack' }), out = h('div', { class: 'card' });
        const names = COL.map((c) => c[0]);
        function paint() {
          const sel = kv.indBands[nb] || (nb === 3 ? ['Red', 'Violet', 'Brown'] : nb === 4 ? ['Brown', 'Black', 'Brown', 'Silver'] : ['Silver', 'Brown', 'Black', 'Brown', 'Gold']);
          kv.indBands[nb] = sel; ST.store.save();
          const labs = nb === 3 ? ['Band 1', 'Band 2', 'Multiplier'] : nb === 4 ? ['Band 1', 'Band 2', 'Multiplier', 'Tolerance'] : ['Wide band', 'Band 1', 'Band 2', 'Multiplier', 'Tolerance'];
          host.replaceChildren(...labs.map((l, i) => { const e = ST.select(names.map((n) => [n, n]), sel[i]); e.addEventListener('change', () => { sel[i] = e.value; ST.store.save(); calc(); }); return h('div', { class: 'row', style: 'align-items:center;padding:4px 0' }, h('i', { class: 'dot', style: 'background:' + COL.find((c) => c[0] === sel[i])[2] + ';width:22px;height:22px' }), field(l, e)); }));
          calc();
        }
        function calc() {
          const sel = kv.indBands[nb].slice(); let wide = false;
          if (nb === 5) { wide = sel.shift() === 'Silver'; }
          const by = (n) => COL.find((c) => c[0] === n)[1];
          const d1 = by(sel[0]), d2 = by(sel[1]); let uH, tol;
          const multOf = (n) => { const v = by(n); return v === 'g' ? 0.1 : v === 's' ? 0.01 : 10 ** v; };
          if (typeof d1 !== 'number') return out.replaceChildren(warn('The first band must be a number colour, not gold or silver.'));
          if (nb === 3 && d2 === 'g') { // red, gold, violet = 2.7 uH
            const d3 = by(sel[2]); if (typeof d3 !== 'number') return out.replaceChildren(warn('After the decimal point gold, the next band must be a number colour.'));
            uH = +(d1 + '.' + d3); tol = 20;
          } else {
            if (typeof d2 !== 'number') return out.replaceChildren(warn('The second band must be a number colour here.'));
            uH = (d1 * 10 + d2) * multOf(sel[2]); tol = nb === 3 ? 20 : TOL[sel[3]];
            if (nb !== 3 && tol === undefined) return out.replaceChildren(warn('The tolerance band is usually gold, silver, brown or red.'));
          }
          if (nb === 5 && !wide) return out.replaceChildren(warn('A 5-band inductor starts with a wide silver band. Set the first colour to Silver.'));
          const H = uH * 1e-6;
          out.replaceChildren(rows(['Inductance', E(H, 'H')], [['In microhenries', M.fmt(uH, 8) + ' µH'], ['Tolerance', '±' + tol + '%'], ['Range', E(H * (1 - tol / 100), 'H') + ' to ' + E(H * (1 + tol / 100), 'H')]]));
        }
        paint();
        return [seg([['3', '3 bands'], ['4', '4 bands'], ['5', '5 bands']], String(nb), (x) => { nb = +x; kv.indBandN = nb; ST.store.save(); paint(); }), host, out, ST.ref('How it reads', [[null, 'Number colours', 'Black 0 … White 9'], [null, 'Gold between digits', 'Decimal point'], [null, 'Multiplier gold, silver', '×0.1, ×0.01'], [null, 'Three bands', '±20%'], [null, 'Gold, silver tolerance', '±5%, ±10%']], 'Values are in microhenries, so red, red, red is 2.2 mH. A wide silver band at the start marks a 5-band inductor. Each band count remembers its own colours.')];
      }
      const s = seg([['code', 'Code'], ['bands', 'Colour bands'], ['react', 'Reactance'], ['res', 'Resonance'], ['comb', 'Combine']], mode, (x) => { mode = x; kv.indMode = x; ST.store.save(); mount(); });
      function mount() { body.replaceChildren(...({ code, bands, react, res: reson, comb }[mode])()); }
      root.append(h('div', { class: 'stack' }, s, body)); mount();
    },
  });

  /* ================= Wire gauge (AWG) ================= */
  const awgDia = (n) => 0.127 * 92 ** ((36 - n) / 39); // mm
  const awgName = (n) => (n === -1 ? '00' : n === -2 ? '000' : n === -3 ? '0000' : n === 0 ? '0' : String(n));
  const awgNum = (t) => { t = t.trim(); if (/^0+$/.test(t)) return t.length === 1 ? 0 : -(t.length - 1); return Number(t); };
  register({
    id: 'awg', name: 'Wire gauge', desc: 'AWG size, resistance, current, drop', cat: 'elec', icon: 'wire',
    keywords: 'awg gauge copper wire diameter ampacity voltage drop cable',
    how: {
      steps: ['Enter an AWG size, such as 22 or 4/0 written as 0000.', 'See the diameter, area, resistance and a cautious current guide.', 'Add a run length and current to see the voltage lost along the wire, and the smallest wire that keeps it under your limit.'],
      tip: 'A smaller AWG number means thicker wire. Every 3 steps roughly doubles the area. Current guides are cautious and for bundled copper wire, always check the cable maker’s rating.',
    },
    render(root) {
      const g = tin('e.g. 18', kv.awgN || '18', 'AWG'), len = tin('e.g. 5', kv.awgLen || '5', 'Length in metres'), amp = tin('e.g. 3', kv.awgI || '3', 'Current'), vs = tin('e.g. 12', kv.awgV || '12', 'Supply voltage'), lim = tin('e.g. 3', kv.awgLim || '3', 'Allowed drop percent');
      const out = h('div', { class: 'card' });
      const rho = 1.68e-8; // ohm metre, copper at 20 C
      const area = (n) => (Math.PI / 4) * awgDia(n) ** 2; // mm2
      const rPerM = (n) => rho / (area(n) * 1e-6);
      const upd = () => {
        kv.awgN = g.value; kv.awgLen = len.value; kv.awgI = amp.value; kv.awgV = vs.value; kv.awgLim = lim.value; ST.store.save();
        const n = awgNum(g.value);
        if (!g.value.trim()) return out.replaceChildren(empty('Enter an AWG size from 0000 to 40.'));
        if (!Number.isInteger(n) || n < -3 || n > 40) return out.replaceChildren(warn('AWG sizes run from 0000 (thickest) to 40.'));
        const d = awgDia(n), A = area(n), R = rPerM(n);
        const list = [['Diameter', M.fmt(d, 5) + ' mm  (' + M.fmt(d / 25.4 * 1000, 5) + ' mil)'], ['Area', M.fmt(A, 5) + ' mm²'], ['Resistance, copper', M.fmt(R * 1000, 5) + ' Ω per km'], ['Per metre', E(R, 'Ω')], ['Cautious current, bundled', M.fmt(A * 3, 3) + ' A'], ['Current in free air', M.fmt(A * 6, 3) + ' A at most'], ['Weight of copper', M.fmt(A * 8.96, 4) + ' g per m']];
        const [L, I, V, P] = [len, amp, vs, lim].map((el) => (el.value.trim() ? Number(el.value) : null));
        const extra = [];
        if (L && I && L > 0 && I > 0) {
          const drop = I * R * 2 * L;
          extra.push(['Loss in the wire (out and back)', E(drop, 'V')], ['Heat in the wire', E(drop * I, 'W')]);
          if (V && V > 0) extra.push(['Drop as a share of supply', M.fmt((drop / V) * 100, 3) + '%']);
          if (V && P && V > 0 && P > 0) {
            let pick = null; for (let k = 40; k >= -3; k--) { if ((I * rPerM(k) * 2 * L) / V * 100 <= P) { pick = k; break; } }
            extra.push(['Thinnest wire within ' + P + '%', pick === null ? 'thicker than 0000, use a shorter run' : 'AWG ' + awgName(pick) + ' or thicker']);
          }
        }
        out.replaceChildren(rows(['AWG ' + awgName(n), M.fmt(d, 4) + ' mm'], [...list, ...extra]), warn('Current figures are rough guides for copper wire at room temperature. They are not a safety rating.'));
      };
      ST.live([g, len, amp, vs, lim], upd);
      const tableBtn = h('button', { type: 'button', class: 'btn ghost block', onclick: () => {
        const cur = awgNum(g.value); const rowsArr = [];
        for (let n = -3; n <= 40; n++) { const d = awgDia(n), A = area(n); rowsArr.push([(n === cur ? '▶ ' : '') + awgName(n), M.fmt(d, 4), M.fmt(A, 4), M.fmt(A * 1.9735, 4), M.fmt(rPerM(n) * 1000, 4), M.fmt(rPerM(n) * 304.8, 4)]); }
        ST.sheet('AWG table', h('div', { class: 'stack' }, h('p', { class: 'note', style: 'margin:0' }, 'Every 3 gauges halves the area. Copper at 20 °C. Current ratings are not shown here because they depend on insulation, bundling and temperature.'),
          ST.table(['AWG', 'mm', 'mm²', 'kcmil', 'Ω/km', 'Ω/1000 ft'], rowsArr)));
      } }, 'Show the full table, 4/0 to 40');
      const fu = ST.select([['mm', 'Diameter, mm'], ['in', 'Diameter, inch'], ['mm2', 'Area, mm²'], ['kcmil', 'Area, kcmil']], 'mm'), fv = tin('e.g. 1.0', '', 'Size to find'), fo = h('p', { class: 'note', style: 'margin:0' });
      const find = () => {
        const x = Number(fv.value); if (!(x > 0)) { fo.textContent = 'Type a size to find the closest AWG.'; return; }
        const dmm = fu.value === 'mm' ? x : fu.value === 'in' ? x * 25.4 : Math.sqrt((4 * (fu.value === 'mm2' ? x : x * 0.50671)) / Math.PI);
        const n = Math.round(36 - (39 * Math.log(dmm / 0.127)) / Math.log(92));
        if (n < -3 || n > 40) { fo.textContent = 'Outside the AWG range, 0000 to 40.'; return; }
        fo.textContent = `Closest is AWG ${awgName(n)}: ${M.fmt(awgDia(n), 4)} mm, ${M.fmt(area(n), 4)} mm².`;
      };
      fv.addEventListener('input', find); fu.addEventListener('change', find); find();
      root.append(h('div', { class: 'stack' }, field('AWG size', g, 'Type 0000 for 4/0, 000 for 3/0.'), h('div', { class: 'grid2' }, field('Run length (m, one way)', len), field('Current (A)', amp), field('Supply (V)', vs), field('Allowed drop (%)', lim)), out, tableBtn,
        h('div', { class: 'h2', style: 'margin:0' }, 'Find a gauge'), h('div', { class: 'grid2' }, field('Measured as', fu), field('Size', fv)), fo));
    },
  });
})();
