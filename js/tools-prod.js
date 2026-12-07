/* Small Tools - productivity: Counter, Stopwatch, Countdown Timer, Decide, Random Number */
(function () {
  'use strict';
  const { h, fmt, num, field, input, seg, chips, register, pad, randInt, copy, toggle, btn } = ST;

  /* ---------- Counter ---------- */
  register({
    id: 'counter', desc: 'Tap to count, saved on this phone', name: 'Counter', cat: 'prod', icon: 'plus', keywords: 'tally click count',
    how: {
      steps: [
        'Tap the big circle to add to the count.',
        'Use the minus button to go back if you tapped too many.',
        'Pick a step size to count in 1s, 5s or 10s. Reset sets it back to zero.',
      ],
      tip: 'Your count is saved on this device, so you can leave and come back to it.',
    },
    render(root) {
      const kv = ST.store.data.kv;
      let n = kv.counter || 0, step = kv.counterStep || 1;
      const big = h('button', { type: 'button', class: 'count-btn', 'aria-label': 'Add to count' });
      function paint() { big.textContent = n; kv.counter = n; kv.counterStep = step; ST.store.save(); }
      const bump = (d) => { n += d; if (navigator.vibrate) navigator.vibrate(8); paint(); };
      big.addEventListener('click', () => bump(step));
      root.append(h('div', { class: 'count-wrap' }, big,
        h('div', { class: 'btns', style: 'width:100%' }, btn('− ' + 'Step back', () => bump(-step), 'ghost'), btn('Reset', () => { n = 0; paint(); }, 'ghost')),
        seg([['1', 'Step 1'], ['5', 'Step 5'], ['10', 'Step 10']], String(step), (v) => { step = +v; paint(); })));
      paint();
    },
  });

  /* ---------- Stopwatch ---------- */
  const fmtT = (ms) => {
    const hrs = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60, cs = Math.floor(ms / 10) % 100;
    return (hrs ? hrs + ':' : '') + pad(m) + ':' + pad(s) + '.' + pad(cs);
  };

  register({
    id: 'stopwatch', desc: 'Start, stop and record laps', name: 'Stopwatch', cat: 'prod', icon: 'stopwatch', keywords: 'timer lap time',
    how: {
      steps: [
        'Press Start to begin timing and Stop to pause.',
        'Press Lap while running to record a split without stopping the clock.',
        'Press Reset when stopped to clear the time and laps.',
      ],
      tip: 'Each lap shows the split time and the total, so you can compare your pace.',
    },
    render(root) {
      let start = 0, acc = 0, run = false, raf = 0, laps = [], lastLap = 0;
      const disp = h('div', { class: 'sw-time' }, '00:00.00');
      const lapBox = h('div', { class: 'laps' });
      const now = () => acc + (run ? performance.now() - start : 0);
      function tick() { disp.textContent = fmtT(now()); if (run) raf = requestAnimationFrame(tick); }
      const main = btn('Start', toggleRun);
      const side = btn('Lap', sideClick, 'ghost');
      function paintBtns() {
        main.textContent = run ? 'Stop' : 'Start';
        side.textContent = run ? 'Lap' : 'Reset';
        side.disabled = !run && acc === 0;
        side.style.opacity = side.disabled ? '.4' : '1';
      }
      function toggleRun() {
        if (run) { acc += performance.now() - start; run = false; cancelAnimationFrame(raf); tick(); }
        else { start = performance.now(); run = true; tick(); }
        paintBtns();
      }
      function sideClick() {
        if (run) {
          const t = now();
          laps.unshift({ n: laps.length + 1, split: t - lastLap, total: t });
          lastLap = t;
        } else { acc = 0; laps = []; lastLap = 0; tick(); }
        paintLaps(); paintBtns();
      }
      function paintLaps() {
        lapBox.replaceChildren(...laps.map((l) => h('div', { class: 'lap' }, h('span', {}, '#' + l.n), h('span', { style: 'color:var(--tx)' }, fmtT(l.split)), h('span', {}, fmtT(l.total)))));
      }
      root.append(h('div', { class: 'card' }, disp), h('div', { class: 'btns' }, side, main), lapBox);
      paintBtns();
      return () => cancelAnimationFrame(raf);
    },
  });

  /* ---------- Countdown Timer ---------- */
  function beep() {
    try {
      const c = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35, 0.7].forEach((t) => {
        const o = c.createOscillator(), g = c.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(c.destination);
        g.gain.setValueAtTime(0.2, c.currentTime + t);
        o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.2);
      });
    } catch (e) { /* audio unavailable */ }
  }

  register({
    id: 'timer', desc: 'Countdown with a sound at zero', name: 'Timer', cat: 'prod', icon: 'hourglass', keywords: 'alarm countdown minutes',
    how: {
      steps: [
        'Set hours, minutes and seconds, or tap a quick preset.',
        'Press Start. The ring shows how much time is left.',
        'You get a sound and a vibration when it reaches zero. Pause or reset at any time.',
      ],
      tip: 'Keep this screen open while the timer runs. The browser may pause timers in a background tab.',
    },
    render(root) {
      let total = 0, remaining = 0, endAt = 0, state = 'idle', iv = 0;
      const hh = input({ type: 'number', placeholder: '0' });
      const mm = input({ type: 'number', placeholder: '5' });
      const ss = input({ type: 'number', placeholder: '0' });
      const setup = h('div', { class: 'stack' },
        h('div', { class: 'grid2', style: 'grid-template-columns:repeat(3,1fr)' }, field('Hours', hh), field('Min', mm), field('Sec', ss)),
        chips([1, 5, 10, 15, 30], -1, (v) => { hh.value = ''; mm.value = v; ss.value = ''; }, (v) => v + ' min'));
      // 60 ticks around a dial: they empty as time runs out, the leading tick is marked
      const ringSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ringSvg.setAttribute('width', 264); ringSvg.setAttribute('height', 264); ringSvg.setAttribute('viewBox', '0 0 264 264');
      ringSvg.setAttribute('aria-hidden', 'true');
      let svg = '';
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * 2 * Math.PI - Math.PI / 2, major = i % 5 === 0, r1 = major ? 100 : 108, r2 = 124;
        svg += `<line class="tk" x1="${(132 + Math.cos(a) * r1).toFixed(2)}" y1="${(132 + Math.sin(a) * r1).toFixed(2)}" x2="${(132 + Math.cos(a) * r2).toFixed(2)}" y2="${(132 + Math.sin(a) * r2).toFixed(2)}"/>`;
      }
      ringSvg.innerHTML = svg;
      const tickEls = [...ringSvg.querySelectorAll('.tk')];
      const rt = h('div', { class: 'rt' }, '00:00');
      const ring = h('div', { class: 'dial hidden', role: 'timer' }, ringSvg, rt);
      const main = btn('Start', onMain);
      const reset = btn('Reset', doReset, 'ghost');
      const fmtR = (s) => { const t = Math.ceil(s); const H = Math.floor(t / 3600), M = Math.floor(t / 60) % 60, S = t % 60; return (H ? H + ':' + pad(M) : pad(M)) + ':' + pad(S); };
      function paint() {
        rt.textContent = fmtR(remaining);
        const lit = total ? Math.ceil((remaining / total) * 60) : 0;
        tickEls.forEach((t, i) => {
          // ticks run clockwise from 12 o'clock; the last lit tick is the leading edge, the rest go dark
          t.classList.toggle('on', i < lit);
          t.classList.toggle('lead', i === lit - 1 && lit > 0 && lit < 60);
        });
      }
      function finish() {
        clearInterval(iv); state = 'done'; remaining = 0; paint();
        rt.textContent = 'Time’s up'; rt.style.fontSize = '30px';
        beep(); if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
        buttons();
      }
      function tick() { remaining = (endAt - Date.now()) / 1000; if (remaining <= 0) finish(); else paint(); }
      function buttons() {
        main.textContent = state === 'run' ? 'Pause' : state === 'pause' ? 'Resume' : 'Start';
        main.style.display = state === 'done' ? 'none' : '';
        reset.style.display = state === 'idle' ? 'none' : '';
        setup.classList.toggle('hidden', state !== 'idle');
        ring.classList.toggle('hidden', state === 'idle');
      }
      function onMain() {
        if (state === 'idle') {
          total = (num(hh) || 0) * 3600 + (num(mm) || 0) * 60 + (num(ss) || 0);
          if (total <= 0) { ST.toast('Set a time first'); return; }
          remaining = total; rt.style.fontSize = '';
        }
        if (state === 'run') { clearInterval(iv); state = 'pause'; }
        else { endAt = Date.now() + remaining * 1000; state = 'run'; iv = setInterval(tick, 200); }
        paint(); buttons();
      }
      function doReset() { clearInterval(iv); state = 'idle'; remaining = 0; rt.style.fontSize = ''; buttons(); }
      root.append(setup, ring, h('div', { class: 'btns' }, reset, main));
      buttons();
      return () => clearInterval(iv);
    },
  });

  /* ---------- Decide ---------- */
  register({
    id: 'decide', desc: 'Coin, dice, yes or no, or pick from a list', name: 'Decide', cat: 'prod', icon: 'coin', keywords: 'coin flip dice yes no pick random choose',
    how: {
      steps: [
        'Choose a mode: Coin, Dice, Yes / No or Pick from a list.',
        'Tap the button to get an answer.',
        'In List mode, type one option per line, then tap Pick.',
      ],
      tip: 'Answers come from your device’s secure random number generator, so every option is equally likely.',
    },
    render(root) {
      let mode = 'coin', dice = 2;
      const stage = h('div', { class: 'stage' });
      const list = h('textarea', { class: 'inp', placeholder: 'Pizza\nSushi\nBurgers', rows: 5 });
      const diceBox = h('div', { class: 'hidden' }, chips([1, 2, 3], dice, (v) => { dice = v; }, (v) => v + (v === 1 ? ' die' : ' dice')));
      const listBox = h('div', { class: 'hidden' }, field('Options (one per line)', list));
      const go = btn('Flip the coin', run);
      const labels = { coin: 'Flip the coin', dice: 'Roll', yn: 'Ask', list: 'Pick one' };
      const hints = { coin: 'Heads or tails?', dice: 'Roll the dice', yn: 'Ask a yes / no question', list: 'Add some options, then pick' };
      function show(...nodes) {
        stage.replaceChildren(...nodes);
        stage.classList.remove('pop'); void stage.offsetWidth; stage.classList.add('pop');
      }
      function run() {
        if (mode === 'coin') show(h('div', { class: 'coin' }, randInt(2) ? 'HEADS' : 'TAILS'));
        else if (mode === 'dice') {
          const v = Array.from({ length: dice }, () => randInt(6) + 1);
          show(...v.map((x) => h('div', { class: 'die' }, x)), h('div', { style: 'width:100%;font-size:18px;color:var(--mu)' }, 'Total ' + v.reduce((a, b) => a + b, 0)));
        } else if (mode === 'yn') show(randInt(2) ? 'YES' : 'NO');
        else {
          const items = list.value.split('\n').map((s) => s.trim()).filter(Boolean);
          if (items.length < 2) { show(h('span', { style: 'font-size:16px;color:var(--mu);font-weight:400' }, 'Add at least two options.')); return; }
          show(items[randInt(items.length)]);
        }
      }
      stage.append(h('span', { style: 'font-size:16px;color:var(--mu);font-weight:400' }, hints.coin));
      root.append(
        seg([['coin', 'Coin'], ['dice', 'Dice'], ['yn', 'Yes / No'], ['list', 'List']], mode, (m) => {
          mode = m; go.textContent = labels[m];
          diceBox.classList.toggle('hidden', m !== 'dice'); listBox.classList.toggle('hidden', m !== 'list');
          show(h('span', { style: 'font-size:16px;color:var(--mu);font-weight:400' }, hints[m]));
        }),
        h('div', { class: 'card' }, stage), diceBox, listBox, go);
    },
  });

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
