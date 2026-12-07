/* Small Tools - daily tools: Counter, Stopwatch, Countdown Timer, Interval & Focus Timer, Decide,
   Screen Test, Notes, Calendar, Battery, Image Compressor. Built from our own design. */
(function () {
  'use strict';
  const { h, icon, register, pad, randInt, field, input, num, seg, chips, toggle, btn } = ST;
  const svgNS = 'http://www.w3.org/2000/svg';
  const kvs = () => ST.store.data.kv;
  const save = () => ST.store.save();

  Object.assign(ST.icons, {
    battery: '<rect x="6" y="5" width="12" height="17" rx="2"/><path d="M10 2h4M12 9l-2 4h4l-2 4"/>',
    compress: '<path d="M12 3v7M9 7l3 3 3-3M12 21v-7M9 17l3-3 3 3M4 12h16"/>',
    note: '<path d="M5 4h14v12l-5 5H5z"/><path d="M14 21v-5h5M8 9h8M8 13h4"/>',
    screen: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    focus: '<circle cx="12" cy="13" r="8"/><path d="M12 13l3-3M9 2h6"/>',
  });

  /* ---------- helpers ---------- */
  function awake() {
    let l = null;
    return {
      async on() { try { if (navigator.wakeLock && !l) { l = await navigator.wakeLock.request('screen'); l.addEventListener('release', () => { l = null; }); } } catch (e) { /* not allowed */ } },
      off() { if (l) { l.release().catch(() => {}); l = null; } },
    };
  }
  let ac = null;
  function chime(n) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      for (let i = 0; i < (n || 3); i++) {
        const t = ac.currentTime + i * 0.3, o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.25);
      }
    } catch (e) { /* audio unavailable */ }
  }
  const buzz = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* ignore */ } };
  const clock = (ms) => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const hms = (s) => { s = Math.max(0, Math.ceil(s)); const H = Math.floor(s / 3600), M = Math.floor(s / 60) % 60, S = s % 60; return H ? H + ':' + pad(M) + ':' + pad(S) : M + ':' + pad(S); };
  const bar = () => { const i = h('i'); return { el: h('div', { class: 'tbar' }, i), set: (f) => { i.style.width = Math.max(0, Math.min(1, f)) * 100 + '%'; } }; };
  const stepRow = (label, get, set, min, max, inc, fmtv) => {
    const val = h('b', { class: 'dv' });
    const paint = () => { val.textContent = fmtv ? fmtv(get()) : String(get()); };
    const mk = (sym, d, lab) => h('button', { type: 'button', class: 'step-btn', 'aria-label': lab + ' ' + label, onclick: () => { set(Math.max(min, Math.min(max, get() + d * inc))); paint(); } }, sym);
    paint();
    return h('div', { class: 'dstep' }, h('span', {}, label), mk('−', -1, 'Less'), val, mk('+', 1, 'More'));
  };
  const ask = (title, value, cb) => {
    const inp = input({ value }); inp.style.fontSize = '22px';
    const done = () => { const v = inp.value.trim(); close(); cb(v); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); });
    const close = ST.sheet(title, h('div', { class: 'stack' }, inp, btn('OK', done)));
    setTimeout(() => { inp.focus(); inp.select(); }, 50);
  };
  const note = (t) => h('p', { class: 'note', style: 'margin:0' }, t);

  /* ---------- Counter ---------- */
  register({
    id: 'counter', name: 'Counter', desc: 'Tap to count, with as many counters as you like', cat: 'prod', icon: 'plus', keywords: 'tally click count clicker',
    how: {
      steps: ['Tap anywhere on the big card to count one more.', 'Use minus and plus for corrections.', 'Tap + at the top for another counter, and tap a name to switch to it.', 'Reset, rename or delete the chosen counter with the buttons at the bottom.'],
      tip: 'Every tap is saved at once, so you can leave mid-count and come back. Browsers cannot read the volume keys, so counting is by touch only.',
    },
    render(root) {
      const kv = kvs();
      if (!kv.counters) { kv.counters = [{ name: 'Counter', n: kv.counter || 0 }]; kv.counterSel = 0; }
      let sel = Math.min(kv.counterSel || 0, kv.counters.length - 1);
      const cur = () => kv.counters[sel];
      const nameEl = h('div', { class: 'cnt-name' }), numEl = h('div', { class: 'cnt-num' });
      const card = h('div', { class: 'cnt-card', role: 'button', tabindex: '0', 'aria-label': 'Tap to count' }, nameEl, numEl, h('div', { class: 'cnt-hint' }, 'Tap anywhere to count'));
      const tabs = h('div', { class: 'cnt-tabs' });
      const del = btn('Delete', () => { if (kv.counters.length > 1 && confirm('Delete “' + cur().name + '”?')) { kv.counters.splice(sel, 1); sel = Math.max(0, sel - 1); paint(); } }, 'ghost');
      function paint() {
        kv.counterSel = sel; save();
        nameEl.textContent = cur().name; numEl.textContent = cur().n;
        tabs.replaceChildren(...kv.counters.map((c, i) => h('button', { type: 'button', class: 'chip' + (i === sel ? ' on' : ''), onclick: () => { sel = i; paint(); } }, c.name)),
          h('button', { type: 'button', class: 'chip', 'aria-label': 'Add a counter', onclick: () => { if (kv.counters.length >= 20) return ST.toast('20 counters is the most'); ask('Name the new counter', 'Counter ' + (kv.counters.length + 1), (nm) => { kv.counters.push({ name: nm || 'Counter ' + (kv.counters.length + 1), n: 0 }); sel = kv.counters.length - 1; paint(); }); } }, '+'));
        del.disabled = kv.counters.length < 2;
      }
      const bump = (d) => { cur().n += d; buzz(8); paint(); };
      card.addEventListener('click', () => bump(1));
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bump(1); } });
      root.append(tabs, card,
        h('div', { class: 'btns' }, btn('−', () => bump(-1), 'ghost'), btn('+', () => bump(1))),
        h('div', { class: 'btns' }, btn('Reset', () => { cur().n = 0; paint(); }, 'ghost'),
          btn('Rename', () => ask('Rename counter', cur().name, (nm) => { if (nm) { cur().name = nm; paint(); } }), 'ghost'), del));
      paint();
    },
  });

  /* ---------- Stopwatch ---------- */
  const fmtT = (ms) => {
    const hrs = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60, cs = Math.floor(ms / 10) % 100;
    return (hrs ? hrs + ':' : '') + pad(m) + ':' + pad(s) + '.' + pad(cs);
  };
  register({
    id: 'stopwatch', name: 'Stopwatch', desc: 'Start, pause, laps and sets', cat: 'prod', icon: 'stopwatch', keywords: 'timer lap time sets workout',
    how: {
      steps: ['Tap Start. The time keeps running when you leave this screen.', 'Tap Lap while it runs to record a lap. The fastest and slowest laps are marked.', 'Tap Pause to stop the time and Resume to carry on. Reset clears the time and the laps.', 'Sets counts each start and resume, handy for workouts. Reset sets puts it back to zero.'],
      tip: 'The screen stays on while the stopwatch runs. It is timed from the phone’s clock, so it stays right when the app is in the background.',
    },
    render(root) {
      const kv = kvs();
      const s = kv.sw = kv.sw || { acc: 0, at: 0, laps: [], last: 0, sets: 0 };
      const wl = awake(); let raf = 0;
      const now = () => s.acc + (s.at ? Date.now() - s.at : 0);
      const disp = h('div', { class: 'sw-time' }, '00:00.00');
      const setsN = h('b', {}), setsEl = h('div', { class: 'sw-sets' }, 'Sets ', setsN, ' ', h('button', { type: 'button', class: 'linkish', onclick: () => { s.sets = 0; paint(); } }, 'Reset sets'));
      const lapBox = h('div', { class: 'laps' });
      const left = btn('Reset', onLeft, 'ghost'), right = btn('Start', onRight);
      const frame = () => { disp.textContent = fmtT(now()); if (s.at) raf = requestAnimationFrame(frame); };
      function onRight() {
        if (s.at) { s.acc = now(); s.at = 0; wl.off(); } else { s.at = Date.now(); s.sets++; wl.on(); cancelAnimationFrame(raf); frame(); }
        paint();
      }
      function onLeft() {
        if (s.at) { const t = now(); s.laps.unshift({ n: s.laps.length + 1, split: t - s.last, total: t }); s.last = t; }
        else { s.acc = 0; s.at = 0; s.laps = []; s.last = 0; }
        paint();
      }
      function paint() {
        save(); frame();
        setsN.textContent = s.sets;
        const running = !!s.at, fresh = !running && s.acc === 0;
        left.textContent = running ? 'Lap' : 'Reset'; left.disabled = fresh;
        right.textContent = running ? 'Pause' : fresh ? 'Start' : 'Resume';
        let fast = -1, slow = -1;
        if (s.laps.length > 1) { fast = 0; slow = 0; s.laps.forEach((l, i) => { if (l.split < s.laps[fast].split) fast = i; if (l.split > s.laps[slow].split) slow = i; }); }
        lapBox.replaceChildren(...(s.laps.length ? [h('div', { class: 'lap head' }, h('span', {}, 'Lap'), h('span', {}, 'Lap time'), h('span', {}, 'Total'))] : []),
          ...s.laps.map((l, i) => h('div', { class: 'lap' }, h('span', {}, l.n, i === fast ? h('em', { class: 'tg good' }, 'Fastest') : i === slow ? h('em', { class: 'tg bad' }, 'Slowest') : null), h('span', { style: 'color:var(--ink)' }, fmtT(l.split)), h('span', {}, fmtT(l.total)))));
      }
      root.append(h('div', { class: 'card' }, disp, setsEl), h('div', { class: 'btns' }, left, right), lapBox);
      paint(); if (s.at) wl.on();
      const vis = () => { if (!document.hidden && s.at) { wl.on(); cancelAnimationFrame(raf); frame(); } };
      document.addEventListener('visibilitychange', vis);
      return () => { cancelAnimationFrame(raf); wl.off(); document.removeEventListener('visibilitychange', vis); };
    },
  });

  /* ---------- Countdown Timer (several at once) ---------- */
  register({
    id: 'timer', name: 'Countdown Timer', desc: 'Several timers at once, with labels', cat: 'prod', icon: 'hourglass', keywords: 'alarm countdown minutes kitchen cooking',
    how: {
      steps: ['Enter hours, minutes and seconds, or tap a preset.', 'Add a label if you like, then tap Start. Add keeps the timer in the list for later.', 'Pause, resume, reset or delete each timer on its card. Several timers can run at once.', 'When time is up the phone rings and vibrates for up to a minute. Tap Stop to silence it.'],
      tip: 'Timers ring only while this screen is open, so the screen stays on while one runs. If you leave, they keep counting and show “Time’s up” when you come back.',
    },
    render(root) {
      const kv = kvs(); kv.timers = kv.timers || [];
      const wl = awake(); let iv = 0, ringer = 0, ringUntil = 0;
      const hh = input({ type: 'number', placeholder: 'Hours' }), mm = input({ type: 'number', placeholder: 'Minutes' }), ss = input({ type: 'number', placeholder: 'Seconds' });
      const lab = input({ placeholder: 'Label (optional)' }); lab.style.fontSize = '19px';
      const list = h('div', { class: 'stack' });
      const cards = new Map();
      const total = () => Math.floor((num(hh) || 0) * 3600 + (num(mm) || 0) * 60 + (num(ss) || 0));
      const make = (run) => {
        const t = total(); if (t <= 0) return ST.toast('Set a time first');
        const o = { id: Date.now() + Math.random(), label: lab.value.trim(), total: t, left: t, endAt: 0, state: 'idle' };
        kv.timers.unshift(o); if (run) startT(o);
        hh.value = mm.value = ss.value = lab.value = ''; build(); sync();
      };
      function startT(o) { o.endAt = Date.now() + o.left * 1000; o.state = 'run'; }
      const remaining = (o) => (o.state === 'run' ? Math.max(0, (o.endAt - Date.now()) / 1000) : o.left);
      function ring() {
        if (ringer) return;
        ringUntil = Date.now() + 60000;
        const go = () => { chime(2); buzz([300, 150, 300]); if (Date.now() > ringUntil || !kv.timers.some((o) => o.state === 'done' && o.ringing)) stopRing(); };
        go(); ringer = setInterval(go, 1500);
      }
      function stopRing() { clearInterval(ringer); ringer = 0; kv.timers.forEach((o) => { o.ringing = false; }); sync(); }
      function build() {
        cards.clear();
        list.replaceChildren(...kv.timers.map((o) => {
          const time = h('div', { class: 'tc-time' }), b = bar(), sub = h('div', { class: 'tc-sub' });
          const a = btn('Reset', () => { o.left = o.total; o.state = 'idle'; o.endAt = 0; o.ringing = false; sync(); }, 'ghost');
          const m = btn('Pause', () => {
            if (o.state === 'done') { o.ringing = false; o.left = o.total; o.state = 'idle'; if (!kv.timers.some((x) => x.ringing)) stopRing(); }
            else if (o.state === 'run') { o.left = remaining(o); o.state = 'pause'; o.endAt = 0; } else startT(o);
            sync();
          });
          const x = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Delete timer', onclick: () => { kv.timers.splice(kv.timers.indexOf(o), 1); build(); sync(); } }, icon('close', 22));
          const el = h('div', { class: 'card tcard' }, h('div', { class: 'tc-head' }, h('b', {}, o.label || 'Timer'), x), time, b.el, sub, h('div', { class: 'btns' }, a, m));
          cards.set(o.id, { o, time, b, sub, m, a });
          return el;
        }));
        if (!kv.timers.length) list.replaceChildren(h('p', { class: 'empty' }, 'No timers yet. Set a time above, then tap Start.'));
      }
      function sync() {
        save();
        const anyRun = kv.timers.some((o) => o.state === 'run');
        anyRun ? wl.on() : wl.off();
        cards.forEach((c) => {
          const o = c.o, r = remaining(o);
          c.time.textContent = o.state === 'done' ? 'Time’s up' : hms(r);
          c.b.set(o.total ? r / o.total : 0);
          c.sub.textContent = o.state === 'run' ? 'Ends at ' + clock(o.endAt) : o.state === 'pause' ? 'Paused' : o.state === 'done' ? 'Finished' : 'Ready, ' + hms(o.total);
          c.m.textContent = o.state === 'done' ? 'Stop' : o.state === 'run' ? 'Pause' : o.state === 'pause' ? 'Resume' : 'Start';
          c.a.disabled = o.state === 'idle';
        });
      }
      function tick() {
        let fired = false;
        kv.timers.forEach((o) => { if (o.state === 'run' && o.endAt <= Date.now()) { o.state = 'done'; o.left = 0; o.endAt = 0; o.ringing = true; fired = true; } });
        if (fired) ring();
        sync();
      }
      // timers that finished while the screen was closed show "Time's up" without ringing
      kv.timers.forEach((o) => { if (o.state === 'run' && o.endAt <= Date.now()) { o.state = 'done'; o.left = 0; o.endAt = 0; } o.ringing = false; });
      root.append(h('div', { class: 'card stack' }, h('b', {}, 'New timer'), h('div', { class: 'grid2', style: 'grid-template-columns:repeat(3,1fr)' }, hh, mm, ss),
        chips([60, 180, 300, 600], -1, (v) => { hh.value = ''; mm.value = Math.floor(v / 60); ss.value = ''; }, (v) => v / 60 + ' min'), lab,
        h('div', { class: 'btns' }, btn('Add', () => make(false), 'ghost'), btn('Start', () => make(true)))),
        note('Timers ring only while this screen is open. The screen stays on while a timer runs.'), h('div', { class: 'h2' }, 'Timers'), list);
      build(); sync(); iv = setInterval(tick, 250);
      const vis = () => { if (!document.hidden) { tick(); if (kv.timers.some((o) => o.state === 'run')) wl.on(); } };
      document.addEventListener('visibilitychange', vis);
      return () => { clearInterval(iv); clearInterval(ringer); wl.off(); save(); document.removeEventListener('visibilitychange', vis); };
    },
  });

  /* ---------- Interval & Focus Timer ---------- */
  register({
    id: 'focus', name: 'Interval & Focus Timer', desc: 'Focus rounds with breaks, or work and rest intervals', cat: 'prod', icon: 'focus', keywords: 'pomodoro hiit workout interval rest study work break tabata',
    how: {
      steps: ['Choose Focus for study or work rounds with breaks, or Intervals for work and rest sets.', 'Use the minus and plus buttons to set the lengths. The total is shown above Start.', 'Tap Start. The phone sounds and vibrates at each change.', 'Pause, Skip to the next part, or Stop to go back.'],
      tip: 'The timer runs only while this screen is open, and it keeps the screen on. Leaving stops it. The usual focus pattern is 25 minutes of work, then a 5 minute break, and a longer break after the last round.',
    },
    render(root) {
      const kv = kvs();
      const c = kv.focusCfg = Object.assign({ mode: 'focus', f: 25, sb: 5, lb: 15, r: 4, w: 40, rs: 20, sets: 8, snd: true, vib: true }, kv.focusCfg);
      const wl = awake(); let iv = 0, phases = [], idx = 0, endAt = 0, paused = 0, state = 'setup';
      const box = h('div', { class: 'stack' });
      const mmss = (s) => Math.floor(s / 60) + ':' + pad(s % 60);
      function plan() {
        const p = [];
        if (c.mode === 'focus') {
          for (let i = 1; i <= c.r; i++) { p.push({ name: 'Focus', secs: c.f * 60, round: i, of: c.r, word: 'Round', cls: 'work' }); p.push({ name: i === c.r ? 'Long break' : 'Short break', secs: (i === c.r ? c.lb : c.sb) * 60, round: i, of: c.r, word: 'Round', cls: 'rest' }); }
        } else {
          for (let i = 1; i <= c.sets; i++) { p.push({ name: 'Work', secs: c.w, round: i, of: c.sets, word: 'Set', cls: 'work' }); if (i < c.sets) p.push({ name: 'Rest', secs: c.rs, round: i, of: c.sets, word: 'Set', cls: 'rest' }); }
        }
        return p;
      }
      const totalSecs = () => plan().reduce((a, x) => a + x.secs, 0);
      const fmtTotal = (s) => (s >= 3600 ? Math.floor(s / 3600) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60) : mmss(s));
      function setup() {
        state = 'setup'; clearInterval(iv); wl.off();
        const rows = c.mode === 'focus'
          ? [stepRow('Focus', () => c.f, (v) => { c.f = v; }, 1, 120, 1, (v) => v + ' min'), stepRow('Short break', () => c.sb, (v) => { c.sb = v; }, 1, 60, 1, (v) => v + ' min'), stepRow('Long break', () => c.lb, (v) => { c.lb = v; }, 1, 90, 1, (v) => v + ' min'), stepRow('Rounds', () => c.r, (v) => { c.r = v; }, 1, 12, 1)]
          : [stepRow('Work', () => c.w, (v) => { c.w = v; }, 5, 3600, 5, mmss), stepRow('Rest', () => c.rs, (v) => { c.rs = v; }, 0, 3600, 5, mmss), stepRow('Sets', () => c.sets, (v) => { c.sets = v; }, 1, 50, 1)];
        const tot = h('b', {}), upd = () => { tot.textContent = 'Total ' + fmtTotal(totalSecs()); };
        rows.forEach((r) => r.addEventListener('click', () => setTimeout(upd, 0)));
        upd();
        box.replaceChildren(
          seg([['focus', 'Focus'], ['intervals', 'Intervals']], c.mode, (m) => { c.mode = m; save(); setup(); }),
          h('div', { class: 'card stack' }, ...rows, h('div', { class: 'rule' }), tot, btn('▶  Start', start)),
          h('div', { class: 'card stack' }, toggle('Sound at each change', c.snd, (v) => { c.snd = v; save(); }), toggle('Vibrate at each change', c.vib, (v) => { c.vib = v; save(); })),
          note('The timer runs only while this screen is open, and keeps the screen on. Leaving stops it.'));
      }
      function start() { save(); phases = plan(); idx = 0; begin(); wl.on(); }
      function begin() { state = 'run'; endAt = Date.now() + phases[idx].secs * 1000; run(); }
      function run() { clearInterval(iv); iv = setInterval(tick, 200); draw(); }
      const left = () => (state === 'run' ? Math.max(0, (endAt - Date.now()) / 1000) : paused);
      function alertNow() { if (c.snd) chime(2); if (c.vib) buzz([250, 120, 250]); }
      function tick() { if (state === 'run' && endAt <= Date.now()) next(); else draw(); }
      function next() {
        if (idx + 1 >= phases.length) { clearInterval(iv); state = 'done'; alertNow(); draw(); wl.off(); return; }
        idx++; alertNow(); endAt = Date.now() + phases[idx].secs * 1000; state = 'run'; draw();
      }
      let ui = null;
      function draw() {
        if (state === 'setup') return;
        if (state === 'done') {
          box.replaceChildren(h('div', { class: 'card focus-card done' }, h('div', { class: 'fc-name' }, 'All done'), h('div', { class: 'fc-time' }, '✓'), h('div', { class: 'fc-sub' }, 'Session finished')), btn('Back to setup', setup));
          ui = null; return;
        }
        const p = phases[idx];
        if (!ui || ui.idx !== idx) {
          const b = bar(), timeEl = h('div', { class: 'fc-time' }), nextEl = h('div', { class: 'fc-sub' }), endEl = h('div', { class: 'fc-sub' });
          const pb = btn('Pause', () => { if (state === 'run') { paused = left(); state = 'pause'; } else { state = 'run'; endAt = Date.now() + paused * 1000; } draw(); });
          ui = { idx, b, timeEl, nextEl, endEl, pb };
          box.replaceChildren(
            h('div', { class: 'card focus-card ' + p.cls }, h('div', { class: 'fc-name' }, p.name), h('div', { class: 'fc-round' }, p.word + ' ' + p.round + ' of ' + p.of), timeEl, b.el, nextEl, endEl),
            h('div', { class: 'btns' }, pb, btn('Skip', () => { if (state === 'pause') state = 'run'; next(); }, 'ghost')),
            h('div', { class: 'btns' }, btn('Stop', () => { setup(); }, 'ghost')),
            note('The timer runs only while this screen is open, and keeps the screen on. Leaving stops it.'));
        }
        const r = left();
        ui.timeEl.textContent = mmss(Math.ceil(r)); ui.b.set(p.secs ? 1 - r / p.secs : 1);
        const nx = phases[idx + 1];
        ui.nextEl.textContent = nx ? 'Next: ' + nx.name + ', ' + mmss(nx.secs) : 'Last part';
        const rest = r + phases.slice(idx + 1).reduce((a, x) => a + x.secs, 0);
        ui.endEl.textContent = state === 'pause' ? 'Paused' : 'Session ends at ' + clock(Date.now() + rest * 1000);
        ui.pb.textContent = state === 'pause' ? 'Resume' : 'Pause';
      }
      root.append(box); setup();
      const vis = () => { if (!document.hidden && state === 'run') wl.on(); };
      document.addEventListener('visibilitychange', vis);
      return () => { clearInterval(iv); wl.off(); document.removeEventListener('visibilitychange', vis); };
    },
  });

  /* ---------- Decide: dice, coin, wheel ---------- */
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const face = (v, sides) => (sides === 6
    ? h('div', { class: 'die6' }, Array.from({ length: 9 }, (_, i) => h('i', { class: PIPS[v].includes(i) ? 'p' : '' })))
    : h('div', { class: 'dieN' }, String(v)));
  register({
    id: 'decide', name: 'Decide: Dice, Coin, Wheel', desc: 'Roll dice, flip a coin, or spin a wheel of your own options', cat: 'prod', icon: 'coin', keywords: 'coin flip dice yes no pick random choose wheel spin d20 raffle',
    how: {
      steps: ['Pick Dice, Coin or Wheel at the top.', 'Dice: choose how many and which type (d4 to d20), then Roll. You see the total and each die.', 'Coin: tap Flip. A tally counts heads and tails.', 'Wheel: edit the options, add or remove some, and tap Spin.'],
      tip: 'Every answer comes from your phone’s secure random number generator, so each side, face and wheel slice is equally likely.',
    },
    render(root) {
      const kv = kvs();
      const d = kv.decide = Object.assign({ mode: 'dice', n: 1, sides: 6, wheel: ['Yes', 'No', 'Maybe', 'Ask again'], heads: 0, tails: 0 }, kv.decide);
      const box = h('div', { class: 'stack' }); let busy = false, timer = 0;
      const result = (label, big, small) => h('div', { class: 'card result-card' + (typeof big === 'string' && big.length > 12 ? ' idle' : '') }, h('div', { class: 'rc-l' }, label), h('div', { class: 'rc-big' }, big), small ? h('div', { class: 'rc-s' }, small) : null);
      function dicePage() {
        const stage = h('div', { class: 'dice-stage' }), out = h('div');
        const showEmpty = () => { stage.replaceChildren(...Array.from({ length: d.n }, () => h('div', { class: 'die-box' }))); out.replaceChildren(result('Total', 'Tap Roll to throw the dice.')); };
        const roll = () => {
          if (busy) return; busy = true; let k = 0;
          const draw = (vals) => stage.replaceChildren(...vals.map((v) => h('div', { class: 'die-box' }, face(v, d.sides))));
          const iv = setInterval(() => {
            if (++k < 7) draw(Array.from({ length: d.n }, () => randInt(d.sides) + 1));
            else {
              clearInterval(iv); busy = false;
              const vals = Array.from({ length: d.n }, () => randInt(d.sides) + 1);
              draw(vals); buzz(15);
              out.replaceChildren(result('Total', vals.reduce((a, b) => a + b, 0), d.n > 1 ? vals.join(' + ') : null));
            }
          }, 60);
          timer = iv;
        };
        showEmpty();
        box.replaceChildren(stage, out, btn('Roll', roll),
          h('div', { class: 'h2' }, 'Number of dice'), stepRow('Dice', () => d.n, (v) => { d.n = v; save(); showEmpty(); }, 1, 6, 1),
          h('div', { class: 'h2' }, 'Dice type'), chips([4, 6, 8, 10, 12, 20], d.sides, (v) => { d.sides = v; save(); showEmpty(); }, (v) => 'd' + v),
          note('A d6 is the usual six-sided die. d20 is common in tabletop games, d10 and d12 in role-playing.'));
      }
      function coinPage() {
        const coin = h('div', { class: 'coinx' }, 'Heads'), out = h('div'), tally = () => 'Heads ' + d.heads + ' · Tails ' + d.tails;
        out.replaceChildren(result('Result', 'Tap Flip to toss the coin.'));
        const flip = () => {
          if (busy) return; busy = true; coin.classList.add('spin');
          setTimeout(() => {
            const head = randInt(2) === 0; head ? d.heads++ : d.tails++; save();
            coin.classList.remove('spin'); coin.textContent = head ? 'Heads' : 'Tails'; coin.classList.toggle('tails', !head);
            out.replaceChildren(result('Result', head ? 'Heads' : 'Tails', tally())); busy = false; buzz(15);
          }, 700);
        };
        box.replaceChildren(h('div', { class: 'coin-stage' }, coin), out, btn('Flip', flip),
          btn('Reset tally', () => { d.heads = d.tails = 0; save(); out.replaceChildren(result('Result', 'Tally cleared.')); }, 'ghost'));
      }
      function wheelPage() {
        const COLS = [['#F5C400', '#1a1a1a'], ['#2b2b2b', '#f5f5f5'], ['#8a8f98', '#111'], ['#d9d9d9', '#111'], ['#c98f00', '#111'], ['#4a4f57', '#fff']];
        const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('viewBox', '-150 -150 300 300'); svg.setAttribute('class', 'wheel-svg'); svg.setAttribute('aria-hidden', 'true');
        const g = document.createElementNS(svgNS, 'g'); g.setAttribute('class', 'wheel-g'); svg.append(g);
        let rot = 0; const out = h('div');
        const pol = (deg, r) => { const a = (deg * Math.PI) / 180; return [(r * Math.sin(a)).toFixed(2), (-r * Math.cos(a)).toFixed(2)]; };
        function draw() {
          const n = d.wheel.length, a = 360 / n; let s = '';
          d.wheel.forEach((t, i) => {
            const [c, tc] = COLS[i % COLS.length], p1 = pol(i * a, 140), p2 = pol((i + 1) * a, 140), big = a > 180 ? 1 : 0;
            s += n === 1 ? '' : `<path d="M0 0L${p1[0]} ${p1[1]}A140 140 0 ${big} 1 ${p2[0]} ${p2[1]}Z" fill="${c}" stroke="#111" stroke-width="1"/>`;
            const lab = (t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 14);
            const cdeg = (i + 0.5) * a, flip = cdeg > 180;
            s += `<text transform="rotate(${(cdeg - 90 + (flip ? 180 : 0)).toFixed(2)}) translate(${flip ? -48 : 48} 0)" text-anchor="${flip ? 'end' : 'start'}" fill="${tc}" font-size="${n > 8 ? 13 : 16}" font-weight="700" dominant-baseline="middle" font-family="inherit">${lab}</text>`;
          });
          s += '<circle r="16" fill="#111" stroke="#bbb" stroke-width="2"/>';
          g.innerHTML = s;
        }
        const spin = () => {
          if (busy) return;
          const n = d.wheel.length, a = 360 / n, i = randInt(n), jit = (Math.random() - 0.5) * a * 0.7;
          const target = -((i + 0.5) * a + jit);
          rot += 360 * 5 + ((((target - rot) % 360) + 360) % 360);
          busy = true; g.style.transition = 'transform 3.8s cubic-bezier(.12,.7,.1,1)'; g.style.transform = `rotate(${rot}deg)`;
          out.replaceChildren(result('Result', '…'));
          setTimeout(() => { busy = false; out.replaceChildren(result('Result', d.wheel[i] || '—')); buzz(20); }, 3900);
        };
        const opts = h('div', { class: 'stack' });
        function paintOpts() {
          opts.replaceChildren(...d.wheel.map((t, i) => {
            const inp = input({ placeholder: 'Option ' + (i + 1), value: t }); inp.style.fontSize = '20px';
            inp.addEventListener('input', () => { d.wheel[i] = inp.value; save(); draw(); });
            return h('div', { class: 'opt-row' }, field('Option ' + (i + 1), inp), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Remove option ' + (i + 1), onclick: () => { if (d.wheel.length > 2) { d.wheel.splice(i, 1); save(); paintOpts(); draw(); } else ST.toast('Keep at least two options'); } }, icon('close', 22)));
          }), btn('+  Add option', () => { if (d.wheel.length < 12) { d.wheel.push(''); save(); paintOpts(); draw(); } else ST.toast('12 options is the most'); }, 'ghost'));
        }
        draw(); out.replaceChildren(result('Result', 'Tap Spin to let the wheel choose.')); paintOpts();
        g.style.transform = 'rotate(0deg)';
        box.replaceChildren(h('div', { class: 'wheel-wrap' }, h('div', { class: 'wheel-ptr' }), svg), out, btn('Spin', spin), h('div', { class: 'h2' }, 'Options'), opts);
      }
      const pages = { dice: dicePage, coin: coinPage, wheel: wheelPage };
      root.append(seg([['dice', 'Dice'], ['coin', 'Coin'], ['wheel', 'Wheel']], d.mode, (m) => { if (busy) return; d.mode = m; save(); pages[m](); }), box);
      pages[d.mode]();
      return () => { clearInterval(timer); busy = false; };
    },
  });

  /* ---------- Screen Test ---------- */
  register({
    id: 'screentest', name: 'Screen Test', desc: 'Dead pixels, colour banding and touch', cat: 'prod', icon: 'screen', keywords: 'display pixel dead stuck touch multitouch banding amoled lcd',
    how: {
      steps: ['Pick a test. It fills the whole screen. Turn your brightness up first.', 'For dead or stuck pixels, look closely at each solid colour for a dot that does not match, then tap for the next colour.', 'For banding, each ramp from black should look smooth, with no stripes or steps.', 'For touch, draw over every square of the grid. Squares that stay empty may not respond. Put several fingers down to see how many it tracks.'],
      tip: 'Press back to finish a test. Clean the screen first, and test in a dim room for stuck pixels. A browser cannot force full brightness, and squares under a camera hole cannot be touched.',
    },
    render(root) {
      let ov = null, onPop = null, onKey = null, wl = awake();
      const COLORS = [['Black', '#000'], ['White', '#fff'], ['Red', '#f00'], ['Green', '#0f0'], ['Blue', '#00f'], ['Cyan', '#0ff'], ['Magenta', '#f0f'], ['Yellow', '#ff0'], ['Grey', '#808080']];
      const RAMPS = [['Black to white', 'to right', '#000', '#fff'], ['Black to red', 'to right', '#000', '#f00'], ['Black to green', 'to right', '#000', '#0f0'], ['Black to blue', 'to right', '#000', '#00f'], ['White to black', 'to bottom', '#fff', '#000']];
      function close() {
        if (!ov) return;
        ov.remove(); ov = null; wl.off();
        window.removeEventListener('popstate', onPop); document.removeEventListener('keydown', onKey);
      }
      function open(build) {
        ov = h('div', { class: 'stest' });
        document.getElementById('app').append(ov);
        try { history.pushState({ stest: 1 }, ''); } catch (e) { /* ignore */ }
        onPop = () => close(); onKey = (e) => { if (e.key === 'Escape') { close(); } };
        window.addEventListener('popstate', onPop); document.addEventListener('keydown', onKey);
        wl.on();
        build(ov);
      }
      function stepper(items, paintOne) {
        let i = 0;
        const label = h('div', { class: 'stest-pill' }), x = h('button', { type: 'button', class: 'stest-x', 'aria-label': 'Finish test', onclick: (e) => { e.stopPropagation(); history.back(); } }, '✕');
        const show = () => { paintOne(items[i], i); label.textContent = items[i][0] + ', ' + (i + 1) + ' of ' + items.length; const dark = /Black|Blue|Red|to/.test(items[i][0]); label.style.background = dark ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.7)'; };
        ov.append(label, x);
        ov.addEventListener('click', () => { if (++i >= items.length) { history.back(); } else show(); });
        show();
      }
      function pixels() { open(() => stepper(COLORS, (c) => { ov.style.background = c[1]; })); }
      function banding() { open(() => stepper(RAMPS, (r) => { ov.style.background = `linear-gradient(${r[1]}, ${r[2]}, ${r[3]})`; })); }
      function touch() {
        open(() => {
          ov.style.background = '#000'; ov.style.touchAction = 'none';
          const cv = h('canvas', { class: 'stest-cv' }); ov.append(cv);
          const info = h('div', { class: 'stest-info top' }), help = h('div', { class: 'stest-info bottom' }, h('b', {}, 'Touch'), h('div', {}, 'Draw over every square. Put several fingers down to test multi-touch. Press back to finish.'));
          ov.append(info, help);
          const W = ov.clientWidth || innerWidth, H = ov.clientHeight || innerHeight, cols = 10, cell = W / cols, rows = Math.ceil(H / cell);
          const dpr = Math.min(devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
          const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
          const filled = new Set(), ptrs = new Set(); let most = 0;
          const grid = () => { ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#2e7d32'; filled.forEach((k) => { const [c, r] = k.split(',').map(Number); ctx.fillRect(c * cell, r * cell, cell, cell); }); ctx.strokeStyle = '#5b5e66'; ctx.lineWidth = 1; ctx.beginPath(); for (let c = 0; c <= cols; c++) { ctx.moveTo(c * cell, 0); ctx.lineTo(c * cell, H); } for (let r = 0; r <= rows; r++) { ctx.moveTo(0, r * cell); ctx.lineTo(W, r * cell); } ctx.stroke(); };
          const stat = () => { info.replaceChildren(h('b', {}, ptrs.size + (ptrs.size === 1 ? ' touch point' : ' touch points')), h('div', {}, 'Most at once: ' + most)); };
          const mark = (e) => { const r = cv.getBoundingClientRect(), c = Math.floor((e.clientX - r.left) / cell), rw = Math.floor((e.clientY - r.top) / cell); if (c >= 0 && c < cols && rw >= 0 && rw < rows) { filled.add(c + ',' + rw); grid(); } };
          cv.addEventListener('pointerdown', (e) => { e.preventDefault(); ptrs.add(e.pointerId); most = Math.max(most, ptrs.size); mark(e); stat(); });
          cv.addEventListener('pointermove', (e) => { if (ptrs.has(e.pointerId)) mark(e); });
          const up = (e) => { ptrs.delete(e.pointerId); stat(); };
          cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
          grid(); stat();
        });
      }
      const opt = (ic, title, text, fn) => h('button', { type: 'button', class: 'card st-opt', onclick: fn }, h('span', { class: 'glyph' }, icon(ic, 28)), h('span', {}, h('b', {}, title), h('small', {}, text)));
      root.append(h('p', { class: 'lede' }, 'Check your display for dead or stuck pixels, colour banding and touch problems.'),
        opt('grid', 'Dead and stuck pixels', 'Solid colours fill the screen one after another. Look for dots that stay dark or stay lit.', pixels),
        opt('area', 'Colour banding', 'Smooth ramps from black show whether the screen draws steps or stripes instead.', banding),
        opt('phone', 'Touch', 'Draw over a grid to find spots that do not respond, and see how many fingers the screen tracks at once.', touch),
        note('Each test uses the whole screen. Tap to move on, or press back to finish. Turn your brightness up first.'));
      return close;
    },
  });

  /* ---------- Notes ---------- */
  register({
    id: 'notes', name: 'Notes', desc: 'Quick notes saved on this phone', cat: 'prod', icon: 'note', keywords: 'memo text write list jot',
    how: {
      steps: ['Tap New note, then write a title, the note, or both.', 'Tap the date to give the note another day. Tap Save to keep it.', 'Tap a note in the list to edit it. Copy, share or delete it with the buttons under the note.', 'Search finds words in titles and text. Sort by last edit, by the note’s date, or by title.'],
      tip: 'Notes stay on this phone only. Going back with unsaved changes asks first, so nothing is lost by accident. Clearing browser data erases them, so copy anything important somewhere safe.',
    },
    render(root) {
      const kv = kvs(); kv.notes = kv.notes || [];
      const box = h('div', { class: 'stack' });
      let q = '', sort = kv.noteSort || 'edit';
      const fmtD = (iso) => { const p = ST.parseDate(iso); return p ? p.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
      function listView() {
        const s = h('input', { type: 'search', class: 'inp', placeholder: 'Search notes', value: q, 'aria-label': 'Search notes' }); s.style.fontSize = '19px';
        const out = h('div', { class: 'stack' });
        const paint = () => {
          const t = q.toLowerCase();
          const items = kv.notes.filter((n) => !t || (n.title + ' ' + n.body).toLowerCase().includes(t)).sort((a, b) => sort === 'title' ? (a.title || a.body).localeCompare(b.title || b.body) : sort === 'date' ? (b.date || '').localeCompare(a.date || '') || b.edited - a.edited : b.edited - a.edited);
          out.replaceChildren(...(items.length ? items.map((n) => h('button', { type: 'button', class: 'card note-row', onclick: () => editor(n) }, h('b', {}, n.title || n.body.split('\n')[0].slice(0, 40) || 'Untitled'), h('small', {}, fmtD(n.date)), h('span', {}, n.body.slice(0, 120)))) : [h('p', { class: 'empty' }, kv.notes.length ? 'No note matches “' + q + '”.' : 'No notes yet. Tap New note to write your first one.')]));
        };
        s.addEventListener('input', () => { q = s.value.trim(); paint(); });
        box.replaceChildren(...[btn('+  New note', () => editor(null)), kv.notes.length ? s : null,
          kv.notes.length ? seg([['edit', 'Last edit'], ['date', 'Note date'], ['title', 'Title']], sort, (v) => { sort = kv.noteSort = v; save(); paint(); }) : null, out].filter(Boolean));
        paint();
      }
      function editor(n) {
        const title = input({ placeholder: 'Title', value: n ? n.title : '' }), date = h('input', { type: 'date', class: 'inp', value: n ? n.date : ST.todayISO() }), body = h('textarea', { class: 'inp msg', rows: 12, placeholder: 'Note' });
        title.style.fontSize = '22px'; date.style.fontSize = '19px'; body.value = n ? n.body : '';
        const snap = () => title.value + '|' + date.value + '|' + body.value; const start = snap();
        const back = () => { if (snap() !== start && !confirm('Discard your changes?')) return; listView(); };
        const text = () => (title.value ? title.value + '\n' : '') + body.value;
        box.replaceChildren(
          h('div', { class: 'btns' }, btn('← Notes', back, 'ghost'), btn('Save', () => {
            if (!title.value.trim() && !body.value.trim()) return ST.toast('Write something first');
            if (n) Object.assign(n, { title: title.value.trim(), body: body.value, date: date.value, edited: Date.now() });
            else kv.notes.unshift({ id: Date.now(), title: title.value.trim(), body: body.value, date: date.value, edited: Date.now() });
            save(); ST.toast('Saved'); listView();
          })),
          title, field('Date', date), body,
          h('div', { class: 'btns' }, btn('Copy', () => ST.copy(text()), 'ghost'),
            btn('Share', async () => { if (navigator.share) { try { await navigator.share({ title: title.value || 'Note', text: text() }); } catch (e) { /* cancelled */ } } else ST.copy(text()); }, 'ghost'),
            n ? btn('Delete', () => { if (confirm('Delete this note?')) { kv.notes.splice(kv.notes.indexOf(n), 1); save(); listView(); } }, 'ghost') : null));
        title.focus();
      }
      root.append(box); listView();
    },
  });

  /* ---------- Calendar ---------- */
  register({
    id: 'calendar', name: 'Calendar', desc: 'Month view, week numbers and day details', cat: 'prod', icon: 'calendar', keywords: 'month week number day of year date today weekday',
    how: {
      steps: ['Swipe sideways, or tap the arrows, to move between months.', 'Tap a day to see its weekday, its day of the year, its week number and how far it is from today.', 'Tap the month name to jump to any month and year.', 'Tap Today to come back to today.'],
      tip: 'Weeks start on the first day used in your region. Week numbers follow the ISO rule: week 1 is the week with the year’s first Thursday.',
    },
    render(root) {
      const MS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      let first = 1;
      try { const l = new Intl.Locale(navigator.language); const wi = l.getWeekInfo ? l.getWeekInfo() : l.weekInfo; if (wi && wi.firstDay) first = wi.firstDay % 7; } catch (e) { first = /-(US|CA|IN|JP|BR|MX|ZA|PH|AU)$/.test(navigator.language || '') ? 0 : 1; }
      const today = new Date(); today.setHours(0, 0, 0, 0);
      let y = today.getFullYear(), m = today.getMonth(), sel = new Date(today);
      const head = h('button', { type: 'button', class: 'cal-title' }), grid = h('div', { class: 'cal-grid' }), info = h('div', { class: 'card cal-info' });
      const isoWeek = (d) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); const ys = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - ys) / 86400000 + 1) / 7); };
      const doy = (d) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / 86400000) + 1;
      const yl = (yy) => ((yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0 ? 366 : 365);
      function paint() {
        head.textContent = MS[m] + ' ' + y + ' ▾';
        const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const cells = names.map((_, i) => names[(first + i) % 7]).map((n) => h('div', { class: 'cal-dow' }, n));
        const lead = (new Date(y, m, 1).getDay() - first + 7) % 7, dim = new Date(y, m + 1, 0).getDate();
        for (let i = 0; i < lead; i++) cells.push(h('div'));
        for (let dd = 1; dd <= dim; dd++) {
          const dt = new Date(y, m, dd), isT = +dt === +today, isS = +dt === +sel;
          cells.push(h('button', { type: 'button', class: 'cal-day' + (isT ? ' today' : '') + (isS ? ' sel' : ''), onclick: () => { sel = dt; paint(); } }, String(dd)));
        }
        grid.replaceChildren(...cells);
        const diff = Math.round((sel - today) / 86400000);
        info.replaceChildren(h('b', { class: 'ci-h' }, sel.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })),
          ...[['Weekday', sel.toLocaleDateString(undefined, { weekday: 'long' })], ['Day of the year', doy(sel) + ' of ' + yl(sel.getFullYear())], ['Week', 'ISO ' + isoWeek(sel)], ['From today', diff === 0 ? 'Today' : diff > 0 ? 'In ' + diff + (diff === 1 ? ' day' : ' days') : -diff + (diff === -1 ? ' day ago' : ' days ago')]]
            .map(([a, b]) => h('div', { class: 'row' }, h('span', {}, a), h('b', {}, b))));
      }
      const go = (d) => { m += d; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } paint(); };
      head.addEventListener('click', () => {
        const ms = ST.select(MS.map((n, i) => [i, n]), m), yi = input({ type: 'number', value: y });
        const close = ST.sheet('Go to month', h('div', { class: 'stack' }, field('Month', ms), field('Year', yi), btn('Go', () => { const yy = parseInt(yi.value, 10); if (yy >= 1 && yy <= 9999) { y = yy; m = +ms.value; paint(); close(); } })));
      });
      let x0 = null;
      grid.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      grid.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
      root.append(h('div', { class: 'cal-bar' }, h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Previous month', onclick: () => go(-1) }, icon('back', 24)), head,
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Next month', onclick: () => go(1), style: 'transform:scaleX(-1)' }, icon('back', 24))),
      grid, h('div', { class: 'btns' }, btn('Today', () => { y = today.getFullYear(); m = today.getMonth(); sel = new Date(today); paint(); }, 'ghost')), info);
      paint();
    },
  });

  /* ---------- Battery ---------- */
  register({
    id: 'battery', name: 'Battery Info', desc: 'Battery level and charging, as far as your browser shares it', cat: 'prod', icon: 'battery', keywords: 'charge charging level percent power',
    how: {
      steps: ['Open the tool to see the battery level and whether it is charging.', 'Plug in a charger to see the time until full. Unplug to see the time left.', 'Values update while this screen is open.'],
      tip: 'A web page can only see the level, charging state and time left. It cannot read temperature, health, voltage or capacity. Safari on iPhone shares none of it, so you will see a short notice instead.',
    },
    render(root) {
      const box = h('div', { class: 'stack' });
      if (!navigator.getBattery) { root.append(h('p', { class: 'warn' }, 'This browser does not share battery details with web pages. Chrome on Android does.')); return; }
      let b = null; const evs = ['levelchange', 'chargingchange', 'chargingtimechange', 'dischargingtimechange'];
      const dur = (s) => (!isFinite(s) || s <= 0 ? null : Math.floor(s / 3600) + ' h ' + Math.round((s % 3600) / 60) + ' min');
      function paint() {
        const pct = Math.round(b.level * 100), full = pct >= 100 && b.charging;
        const sym = h('div', { class: 'bat-sym' }, h('i', { style: 'height:' + Math.max(4, pct) + '%' }));
        const rows = [['Status', full ? 'Full' : b.charging ? 'Charging' : 'Discharging'], ['Power source', b.charging ? 'Charger or USB' : 'Battery only']];
        const t = b.charging ? dur(b.chargingTime) : dur(b.dischargingTime);
        if (t) rows.push([b.charging ? 'Time to full' : 'Time left (estimate)', t]);
        box.replaceChildren(
          h('div', { class: 'card bat-hero' }, h('div', {}, h('div', { class: 'rc-l' }, 'Battery level'), h('div', { class: 'rc-big' }, pct + '%'), h('div', { class: 'rc-s' }, full ? 'Full' : b.charging ? 'Charging' : 'Discharging')), sym),
          h('div', { class: 'h2' }, 'Charging'), h('div', { class: 'card' }, rows.map(([a, v]) => h('div', { class: 'row' }, h('span', {}, a), h('b', {}, v)))),
          note('Time left is the phone’s own estimate and can take a minute to settle after plugging in or out. Temperature, health and capacity are not available to a web page, so they are not shown.'));
      }
      root.append(box);
      let off = false;
      navigator.getBattery().then((bt) => { if (off) return; b = bt; evs.forEach((e) => b.addEventListener(e, paint)); paint(); }).catch(() => box.replaceChildren(h('p', { class: 'warn' }, 'The browser would not share battery details.')));
      return () => { off = true; if (b) evs.forEach((e) => b.removeEventListener(e, paint)); };
    },
  });

  /* ---------- Image Compressor ---------- */
  register({
    id: 'imgcompress', name: 'Image Compressor', desc: 'Make a photo’s file smaller, right on your phone', cat: 'prod', icon: 'compress', keywords: 'photo picture jpeg webp resize shrink size reduce kb mb',
    how: {
      steps: ['Tap Choose a photo and pick one. No permission is needed.', 'Set the quality, the longest side and the format. The result and how much smaller it is update as you go.', 'Switch between Before and After to compare.', 'Tap Save to gallery to keep it, or Share to send it.'],
      tip: 'Compressing removes the photo’s hidden details, such as its location. Your original stays as it was. The photo never leaves your phone.',
    },
    render(root) {
      const kv = kvs(); const o = kv.img = Object.assign({ q: 75, side: 1920, fmt: 'image/jpeg' }, kv.img);
      const box = h('div', { class: 'stack' }); let file = null, bmp = null, urlA = null, urlB = null, outBlob = null, view = 'after', timer = 0, seq = 0;
      const pick = h('input', { type: 'file', accept: 'image/*', class: 'hidden', 'aria-label': 'Choose a photo' });
      const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.round(n / 1024) + ' kB');
      const revoke = () => { if (urlA) URL.revokeObjectURL(urlA); if (urlB) URL.revokeObjectURL(urlB); urlA = urlB = null; };
      pick.addEventListener('change', async () => {
        const f = pick.files && pick.files[0]; if (!f) return;
        try { const bm = await createImageBitmap(f); if (bmp) bmp.close(); bmp = bm; file = f; revoke(); urlA = URL.createObjectURL(f); build(); run(); } catch (e) { ST.toast('That file could not be opened as a photo'); }
        pick.value = '';
      });
      const chooser = () => h('button', { type: 'button', class: 'btn', onclick: () => pick.click() }, file ? 'Choose another photo' : 'Choose a photo');
      const PRE = [['Email', 70, 1280], ['Messaging', 60, 1280], ['Web', 75, 1920], ['High quality', 90, 2560]];
      let prev, stats, actions, qv, qs;
      function build() {
        if (!file) { box.replaceChildren(h('div', { class: 'card stack', style: 'text-align:center' }, h('p', { class: 'lede', style: 'margin:0' }, 'Pick a photo to make its file smaller. You choose the size and quality.'), chooser()), note('Free for everyone, one photo at a time. Nothing is uploaded.')); return; }
        prev = h('div', { class: 'imgprev' }); stats = h('div', { class: 'card result-card' }); actions = h('div', { class: 'btns' });
        qv = h('b', {}, String(o.q)); qs = h('input', { type: 'range', min: 10, max: 100, step: 1, value: o.q, class: 'range', 'aria-label': 'Quality' });
        qs.addEventListener('input', () => { o.q = +qs.value; qv.textContent = o.q; save(); sched(); });
        box.replaceChildren(prev, seg([['before', 'Before'], ['after', 'After']], view, (v) => { view = v; showPrev(); }), stats, actions,
          h('div', { class: 'h2' }, 'Presets'), h('div', { class: 'chips' }, PRE.map((p) => h('button', { type: 'button', class: 'chip', onclick: () => { o.q = p[1]; o.side = p[2]; save(); qs.value = o.q; qv.textContent = o.q; sidesChips.set(o.side); sched(); } }, p[0]))),
          h('div', { class: 'h2' }, h('span', {}, 'Quality'), qv), qs, note('Lower quality makes a smaller file. Around 70 to 80 looks the same to most eyes.'),
          h('div', { class: 'h2' }, 'Longest side'), sidesChips,
          h('div', { class: 'h2' }, 'Format'), seg([['image/jpeg', 'JPEG'], ['image/webp', 'WebP']], o.fmt, (v) => { o.fmt = v; save(); sched(); }),
          chooser(), note('Compressed copies leave out the photo’s hidden details, such as where it was taken and which camera took it. Your original photo isn’t changed.'));
        showPrev();
      }
      const sidesChips = chips([1280, 1920, 2560, 3840], o.side, (v) => { o.side = v; save(); sched(); }, (v) => v + ' px');
      function showPrev() { if (!prev) return; const u = view === 'before' ? urlA : urlB; prev.replaceChildren(u ? h('img', { src: u, alt: view === 'before' ? 'Original photo' : 'Compressed photo' }) : h('p', { class: 'empty' }, 'Working…')); }
      const sched = () => { clearTimeout(timer); timer = setTimeout(run, 180); };
      async function run() {
        if (!bmp) return; const my = ++seq;
        const sc = Math.min(1, o.side / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * sc)), hh = Math.max(1, Math.round(bmp.height * sc));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = hh; const ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, hh); ctx.drawImage(bmp, 0, 0, w, hh);
        const blob = await new Promise((r) => cv.toBlob(r, o.fmt, o.q / 100));
        if (my !== seq || !blob) return;
        outBlob = blob; if (urlB) URL.revokeObjectURL(urlB); urlB = URL.createObjectURL(blob);
        const pct = Math.round((1 - blob.size / file.size) * 100), real = blob.type === o.fmt;
        stats.replaceChildren(...[h('div', { class: 'rc-l' }, pct >= 0 ? 'Smaller by' : 'Larger by'), h('div', { class: 'rc-big' }, Math.abs(pct) + '%'),
          h('div', { class: 'row' }, h('span', {}, 'Original'), h('b', {}, kb(file.size) + ' · ' + bmp.width + ' × ' + bmp.height + ' px')),
          h('div', { class: 'row' }, h('span', {}, 'Result'), h('b', {}, kb(blob.size) + ' · ' + w + ' × ' + hh + ' px')),
          real ? null : h('p', { class: 'warn' }, 'This browser cannot make WebP, so a PNG was made instead. Choose JPEG.')].filter(Boolean));
        const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg', name = (file.name.replace(/\.[^.]+$/, '') || 'photo') + '-small.' + ext;
        actions.replaceChildren(btn('Save to gallery', () => { const a = h('a', { href: urlB, download: name }); document.body.append(a); a.click(); a.remove(); ST.toast('Saved'); }),
          btn('Share', async () => { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: name }); } catch (e) { /* cancelled */ } } else ST.toast('Sharing a file is not supported here. Use Save to gallery.'); }, 'ghost'));
        showPrev();
      }
      root.append(pick, box); build();
      return () => { clearTimeout(timer); seq++; revoke(); if (bmp) bmp.close(); };
    },
  });
})();
