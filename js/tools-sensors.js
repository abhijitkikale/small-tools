/* Phone Sensors - tools: Compass, Level, Motion meter, Steps, Sound meter, Tuner, Speed, Location, Torch, Colour finder, Metal finder.
   Every tool starts only when you tap Start (phones require that), and switches its sensor off when you leave. Nothing is recorded or sent. */
(function () {
  'use strict';
  const { h, rows, register, seg, field, btn, ref } = ST;
  const kv = ST.store.data.kv;
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v)); kids.forEach((k) => e.append(k)); return e; };
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const G = 9.80665;
  const warn = (t) => h('p', { class: 'warn' }, t);
  const f1 = (v, d) => (Number.isFinite(v) ? v.toFixed(d == null ? 1 : d).replace('-', '−') : '—');

  /* ---------- permission, errors, wake lock ---------- */
  async function askMotion(kind) {
    const X = kind === 'motion' ? window.DeviceMotionEvent : window.DeviceOrientationEvent;
    if (!X) { const e = new Error('unsupported'); throw e; }
    if (typeof X.requestPermission === 'function') {
      const r = await X.requestPermission();
      if (r !== 'granted') { const e = new Error('denied'); e.name = 'NotAllowedError'; throw e; }
    }
  }
  function explain(e, what) {
    const n = e && e.name;
    if (n === 'x') return e.message;
    if (n === 'NotAllowedError' || n === 'SecurityError' || (e && e.code === 1 && typeof e.PERMISSION_DENIED === 'number')) return `Permission was declined. To use ${what}, allow it in your browser’s site settings for this page, then tap Start again.`;
    if (e && e.message === 'unsupported') return `This browser or phone can’t give ${what} to web pages. Chrome on Android and Safari on iPhone support the most.`;
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No suitable device was found on this phone.';
    if (n === 'NotReadableError') return 'Another app is using it. Close that app and try again.';
    if (e && e.code === 2) return 'The phone could not work out where it is. Try near a window or outdoors.';
    if (e && e.code === 3) return 'Finding your location took too long. Try again outdoors.';
    return 'Could not start: ' + ((e && e.message) || 'unknown error');
  }
  async function wake() { try { if (navigator.wakeLock) { const l = await navigator.wakeLock.request('screen'); return () => l.release().catch(() => {}); } } catch (e) { /* ignore */ } return () => {}; }
  // Start/Stop bar. start() returns a stop function. noData(ms) can be called by the tool to report silence.
  const INTRO = {
    'Start compass': ['Find your direction', 'Uses the phone’s orientation sensors while this screen is open. Nothing is recorded or sent.'],
    'Start level': ['Check if a surface is level', 'Uses the tilt sensors while this screen is open. Nothing is recorded or sent.'],
    'Start motion meter': ['Feel how much it moves', 'Uses the motion sensors while this screen is open. Nothing is recorded or sent.'],
    'Start counting': ['Count your steps', 'Uses the motion sensors while this screen is open. Nothing is recorded or sent.'],
    'Start sound meter': ['Measure how loud it is', 'Uses the microphone to estimate loudness while this screen is open. Sound is never recorded or saved. You will be asked to allow the microphone.'],
    'Start tuner': ['Find the note you are playing', 'Uses the microphone to hear one note at a time. Sound is never recorded or saved. You will be asked to allow the microphone.'],
    'Start speedometer': ['See how fast you are moving', 'Uses GPS while this screen is open. Your position stays on this phone. You will be asked to allow location.'],
    'Start location': ['See exactly where you are', 'Uses GPS while this screen is open. Your position stays on this phone. You will be asked to allow location.'],
    'Start torch': ['Use the camera flash as a torch', 'Needs the camera only to switch the flash on. No picture is taken or shown. You will be asked to allow the camera.'],
    'Start camera': ['Look through the camera', 'The picture is processed live on this phone and never saved or sent. You will be asked to allow the camera.'],
    'Start metal finder': ['Find iron, steel and magnets', 'Uses the magnetic sensor while this screen is open. Nothing is recorded or sent.'],
  };
  // Opens the rear camera and checks the flash can really be switched. Resolves {set, stop}; rejects with a clear message.
  async function openTorch() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
    const track = stream.getVideoTracks()[0];
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.srcObject = stream; v.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none'; document.body.append(v);
    try { await v.play(); } catch (e) { /* some browsers still allow the torch */ }
    await new Promise((r) => setTimeout(r, 400)); // some phones only report the flash once the camera is running
    const set = (on) => track.applyConstraints({ advanced: [{ torch: on }] }).catch(() => track.applyConstraints({ torch: on }));
    const stop = () => { try { set(false); } catch (e) { /* ignore */ } stream.getTracks().forEach((x) => x.stop()); v.remove(); };
    try { await set(true); await set(false); } catch (e) { stop(); const er = new Error('This phone or browser does not let a web page switch the flash. Chrome on Android usually does; iPhone browsers do not. Use Screen light instead.'); er.name = 'x'; throw er; }
    return { set, stop };
  }
  function runner(o) {
    let stopFn = null, running = false, rel = null;
    const intro = INTRO[o.label] || o.intro;
    const introEl = intro ? h('div', { class: 'card intro-card' }, h('h3', {}, intro[0]), h('p', {}, intro[1])) : null;
    const status = h('p', { class: 'hint run-status' }, o.idle || 'Tap Start to begin.');
    const b = btn(o.label || 'Start', toggle, '');
    b.classList.add('block');
    const api = {
      el: h('div', { class: 'stack run-bar' }, introEl, b, status),
      get running() { return running; },
      say(t, bad) { status.textContent = t; status.classList.toggle('bad', !!bad); },
      stop,
    };
    async function toggle() {
      if (running) return stop();
      b.disabled = true; api.say('Starting…');
      try {
        stopFn = await o.start(api);
        rel = await wake();
        running = true; if (introEl) introEl.classList.add('hidden'); b.textContent = o.stopLabel || 'Stop'; b.classList.add('ghost'); api.say(o.live || 'Running. Readings stay on this phone.');
      } catch (e) { api.say(explain(e, o.what || 'this sensor'), true); }
      b.disabled = false;
    }
    function stop() {
      if (stopFn) { try { stopFn(); } catch (e) { /* ignore */ } stopFn = null; }
      if (rel) { rel(); rel = null; }
      running = false; if (introEl) introEl.classList.remove('hidden'); b.textContent = o.label || 'Start'; b.classList.remove('ghost');
      if (o.idleAfter !== false) api.say(o.idle || 'Stopped.');
    }
    return api;
  }
  // If nothing arrives soon, the device probably has no such sensor (a desktop, for example).
  function silence(run, got, msg) { let shown = false; const t = setInterval(() => { if (!run.running) return; if (!got() && !shown) { shown = true; run.say(msg || 'Nothing is arriving from the sensor. This device may not have one.', true); } else if (got() && shown) { shown = false; run.say('Running. Readings stay on this phone.'); } }, 1500); return () => clearInterval(t); }
  function trace(cv, arr, lo, hi, color) {
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (!W) return;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.strokeStyle = css('--rule'); g.lineWidth = 1; g.beginPath();
    for (let i = 1; i < 4; i++) { const y = Math.round((H * i) / 4) + 0.5; g.moveTo(0, y); g.lineTo(W, y); }
    g.stroke();
    if (arr.length < 2) return;
    g.strokeStyle = color || css('--ink'); g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
    arr.forEach((v, i) => { const x = (i / (arr.length - 1)) * W, y = H - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * H; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke();
  }
  const canvas = (hgt) => h('canvas', { class: 'plot', style: 'height:' + (hgt || 120) + 'px', 'aria-hidden': 'true' });
  const FULL = ['North', 'North-northeast', 'Northeast', 'East-northeast', 'East', 'East-southeast', 'Southeast', 'South-southeast', 'South', 'South-southwest', 'Southwest', 'West-southwest', 'West', 'West-northwest', 'Northwest', 'North-northwest'];
  const meanEl = () => h('div', { class: 'mean' });
  const CARD = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const card = (d) => CARD[Math.round((((d % 360) + 360) % 360) / 22.5) % 16];

  /* ================= Compass ================= */
  const compassHeading = (alpha, beta, gamma) => {
    const r = Math.PI / 180, a = alpha * r, b = beta * r, g = gamma * r;
    const cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
    const rA = -cA * sG - sA * sB * cG, rB = -sA * sG + cA * sB * cG;
    if (Math.hypot(rA, rB) < 0.2) return (360 - alpha + 360) % 360; // lying flat: the top edge gives the heading
    let hd = Math.atan2(rA, rB); if (hd < 0) hd += 2 * Math.PI;
    return (hd * 180) / Math.PI;
  };
  register({
    id: 'compass', name: 'Compass', desc: 'Magnetic heading with a turning dial', cat: 'dir', icon: 'compass',
    keywords: 'north direction heading bearing magnetic orientation',
    how: {
      steps: ['Tap Start. On iPhone, allow Motion and Orientation when asked.', 'Hold the phone flat, or upright, and turn. The dial turns so N always points north.', 'Tap Hold reading to freeze the number while you write it down.'],
      tip: 'This shows magnetic north, which differs a little from true north depending on where you are. Keep away from magnets, speaker cases and metal. If it drifts, wave the phone in a slow figure of eight.',
    },
    render(root) {
      let heading = null, held = false, sx = 0, sy = 0, first = true, got = false;
      const dial = sv('g', {});
      for (let d = 0; d < 360; d += 5) {
        const long = d % 30 === 0, a = (d * Math.PI) / 180, r1 = long ? 96 : 104, r2 = 112;
        dial.append(sv('line', { x1: 120 + r1 * Math.sin(a), y1: 120 - r1 * Math.cos(a), x2: 120 + r2 * Math.sin(a), y2: 120 - r2 * Math.cos(a), stroke: 'currentColor', 'stroke-width': d % 90 === 0 ? 3 : long ? 2 : 1 }));
      }
      [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([t, d]) => {
        const a = (d * Math.PI) / 180, x = 120 + 78 * Math.sin(a), y = 120 - 78 * Math.cos(a);
        const tx = sv('text', { x, y: y + 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 800, fill: t === 'N' ? css('--bad') || '#c2371d' : 'currentColor', 'font-family': 'inherit' });
        tx.textContent = t; dial.append(tx);
      });
      const svg = sv('svg', { viewBox: '0 0 240 240', class: 'dial-svg', role: 'img', 'aria-label': 'Compass dial' }, sv('circle', { cx: 120, cy: 120, r: 116, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }), dial, sv('path', { d: 'M120 2 l-9 16 h18 z', fill: css('--tape') || '#ffc20e', stroke: 'currentColor', 'stroke-width': 1.5 }));
      const hero = h('div', { class: 'big-read' }, '—'), sub = h('div', { class: 'hint center' }, 'Waiting for a reading'), meanC = meanEl();
      const extra = h('div', { class: 'card' });
      const holdB = btn('Hold reading', () => { held = !held; holdB.textContent = held ? 'Release' : 'Hold reading'; }, 'ghost');
      function paint(note) {
        if (heading == null) return;
        dial.setAttribute('transform', `rotate(${-heading} 120 120)`); table.mark(Math.round(heading / 45) % 8);
        hero.textContent = Math.round(heading) % 360 + '° ' + card(heading);
        sub.textContent = note || 'Magnetic north'; meanC.textContent = 'You are facing ' + FULL[Math.round(heading / 22.5) % 16].toLowerCase() + '.';
      }
      const table = ref('Directions on the dial', [[null, 'North (N)', '0°'], [null, 'North-east (NE)', '45°'], [null, 'East (E)', '90°'], [null, 'South-east (SE)', '135°'], [null, 'South (S)', '180°'], [null, 'South-west (SW)', '225°'], [null, 'West (W)', '270°'], [null, 'North-west (NW)', '315°']], 'Magnetic north is where a compass needle points. True north, the geographic pole, differs by a few degrees depending on where you are. This difference is called declination.');
      const run = runner({
        what: 'the compass', label: 'Start compass', idle: 'Tap Start to begin.',
        async start(api) {
          await askMotion('orientation');
          const abs = 'ondeviceorientationabsolute' in window, ev = abs ? 'deviceorientationabsolute' : 'deviceorientation';
          let warned = false;
          const on = (e) => {
            let hd = null, acc = null;
            if (e.webkitCompassHeading != null) { hd = e.webkitCompassHeading; acc = e.webkitCompassAccuracy; }
            else if (e.alpha != null && (abs || e.absolute)) hd = compassHeading(e.alpha, e.beta, e.gamma);
            else if (e.alpha != null && !warned) { warned = true; api.say('This phone gives no true compass data to web pages, so the heading would be wrong.', true); return; }
            if (hd == null) return;
            got = true;
            hd = (hd + ((screen.orientation && screen.orientation.angle) || 0) + 360) % 360;
            const r = (hd * Math.PI) / 180;
            if (first) { sx = Math.sin(r); sy = Math.cos(r); first = false; } else { sx += (Math.sin(r) - sx) * 0.2; sy += (Math.cos(r) - sy) * 0.2; }
            if (held) return;
            heading = ((Math.atan2(sx, sy) * 180) / Math.PI + 360) % 360;
            paint(acc != null && acc > 25 ? `Magnetic north, accuracy about ±${Math.round(acc)}°. Try a figure of eight.` : null);
            extra.replaceChildren(rows(null, [['Degrees', f1(heading, 1) + '°'], ['Direction', card(heading)], ['Opposite way', f1((heading + 180) % 360, 0) + '° ' + card(heading + 180)]]));
          };
          window.addEventListener(ev, on, true);
          const cs = silence(api, () => got);
          return () => { window.removeEventListener(ev, on, true); cs(); };
        },
      });
      root.append(h('div', { class: 'stack' }, run.el, h('div', { class: 'dial-wrap' }, svg), hero, meanC, sub, holdB, extra, table));
      return () => run.stop();
    },
  });

  /* ================= Level ================= */
  register({
    id: 'level', name: 'Level', desc: 'Bubble level, edge level and slope angle', cat: 'dir', icon: 'level',
    keywords: 'bubble spirit level tilt angle slope inclinometer grade flat horizontal vertical plumb',
    how: {
      steps: ['Pick Flat to check a table or floor, Edge to check a picture or shelf by its edge, or Slope to measure the angle of a surface.', 'Tap Start and put the phone on the surface. For Edge, hold the long or short side against it.', 'Tap Zero here on a surface you know is level to correct the phone’s own error.'],
      tip: 'The bubble moves toward the high side, like a real level. Phone cases and camera bumps can add a small error, which Zero here removes.',
    },
    render(root) {
      let mode = kv.lvlMode || 'flat', edgeSide = kv.lvlEdge || 'long', got = false;
      const off = { fx: 0, fy: 0, e: 0 };
      let raw = { beta: 0, gamma: 0 }, acc = { x: 0, y: 0, z: G }, holdV = null;
      const bubble = h('i', { class: 'bubble' });
      const disc = h('div', { class: 'lvl-disc', role: 'img', 'aria-label': 'Bubble level' }, h('i', { class: 'cross h' }), h('i', { class: 'cross v' }), h('i', { class: 'ring' }), bubble);
      const tubeB = h('i', { class: 'bubble tube-b' });
      const tube = h('div', { class: 'lvl-tube', role: 'img', 'aria-label': 'Edge level' }, h('i', { class: 'tmark l' }), h('i', { class: 'tmark r' }), tubeB);
      const hero = h('div', { class: 'hero' }), list = h('div', { class: 'card' }), holdInfo = h('p', { class: 'hint' }), meanL = meanEl();
      const tiltWord = (deg) => { const mm = Math.round(Math.tan((deg * Math.PI) / 180) * 1000); return deg < 0.6 ? 'Level. Safe to put things down here.' : deg < 2 ? 'Almost level. Raise the low side a touch.' : 'Clearly tilted: about ' + mm + ' mm of drop per metre.'; };
      const slopeWord = (a) => (a < 1 ? 'Flat ground.' : a < 5 ? 'Gentle slope. Easy to walk or wheel.' : a < 10 ? 'Noticeable slope. A steep wheelchair ramp is about 5°.' : a < 20 ? 'Steep, like a steep road or a roof.' : a < 35 ? 'Very steep, like a staircase.' : 'Close to vertical.');
      const wrap = h('div', { class: 'stack center-col' });
      const wrapAngle = (a) => { while (a > 90) a -= 180; while (a < -90) a += 180; return a; };
      function paint() {
        disc.classList.toggle('hidden', mode !== 'flat'); tube.classList.toggle('hidden', mode !== 'edge');
        if (mode === 'flat') {
          const tx = -(raw.gamma - off.fx), ty = raw.beta - off.fy; // bubble sits on the high side
          const tot = Math.hypot(tx, ty), lim = 20, k = tot > lim ? lim / tot : 1;
          bubble.style.transform = `translate(${(tx * k * 100) / lim * 0.42}%, ${(-ty * k * 100) / lim * 0.42}%)`;
          const lvl = tot < 0.6;
          disc.classList.toggle('ok', lvl);
          hero.replaceChildren(h('div', { class: 'hero-l' }, lvl ? 'Level' : 'Off level by'), h('div', { class: 'hero-v' }, f1(tot, 1) + '°'));
          meanL.textContent = tiltWord(tot);
          list.replaceChildren(rows(null, [['Left–right', f1(-tx, 1) + '°'], ['Front–back', f1(ty, 1) + '°']]));
        } else if (mode === 'edge') {
          const s = isIOS ? -1 : 1, ax = s * acc.x, ay = s * acc.y;
          let a = edgeSide === 'long' ? Math.atan2(ay, ax) : Math.atan2(ax, ay);
          a = wrapAngle((a * 180) / Math.PI) - off.e;
          const lim = 15, c = Math.max(-lim, Math.min(lim, a));
          tubeB.style.left = 50 + (c / lim) * 40 + '%';
          const lvl = Math.abs(a) < 0.6;
          tube.classList.toggle('ok', lvl);
          hero.replaceChildren(h('div', { class: 'hero-l' }, lvl ? 'Level' : 'Off level by'), h('div', { class: 'hero-v' }, f1(Math.abs(a), 1) + '°'));
          meanL.textContent = tiltWord(Math.abs(a));
          list.replaceChildren(rows(null, [['Angle', f1(a, 1) + '°'], ['Drop per metre', f1(Math.tan((a * Math.PI) / 180) * 1000, 0) + ' mm']]));
        } else {
          const m = Math.hypot(acc.x, acc.y, acc.z) || G;
          let a = (Math.acos(Math.min(1, Math.abs(acc.z) / m)) * 180) / Math.PI - off.e;
          if (a < 0) a = 0;
          const shown = holdV != null ? holdV : a, t = Math.tan((shown * Math.PI) / 180);
          hero.replaceChildren(h('div', { class: 'hero-l' }, holdV != null ? 'Slope angle (held)' : 'Slope angle'), h('div', { class: 'hero-v' }, f1(shown, 1) + '°'));
          meanL.textContent = slopeWord(shown);
          list.replaceChildren(rows(null, [['Grade', f1(t * 100, 1) + '%'], ['Rise over run', t > 0.005 ? '1 in ' + f1(1 / t, 1) : 'flat'], ['Rise per metre', f1(t * 1000, 0) + ' mm']]));
        }
      }
      const table = ref('Slopes you will meet', [[null, 'Drain or patio fall (1 in 100)', '0.6° · 1%'], [null, 'Wheelchair ramp, steepest (1 in 12)', '4.8° · 8.3%'], [null, 'Steep road sign', '10° · 17.6%'], [null, 'Roof pitch 4 in 12', '18.4° · 33%'], [null, 'Typical staircase', '30° to 35°'], [null, 'Steep ladder', '70° to 75°']], 'Ramp and stair limits differ between countries and building codes. Check your local rules before building.');
      const run = runner({
        what: 'the tilt sensors', label: 'Start level',
        async start(api) {
          await askMotion('orientation'); if (window.DeviceMotionEvent) try { await askMotion('motion'); } catch (e) { /* orientation may still work */ }
          const so = (e) => { if (e.beta == null) return; got = true; raw = { beta: e.beta, gamma: e.gamma }; paint(); };
          const sm = (e) => { const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; got = true; acc = { x: a.x, y: a.y, z: a.z }; paint(); };
          window.addEventListener('deviceorientation', so); window.addEventListener('devicemotion', sm);
          const cs = silence(api, () => got);
          return () => { window.removeEventListener('deviceorientation', so); window.removeEventListener('devicemotion', sm); cs(); };
        },
      });
      const modeSeg = seg([['flat', 'Flat'], ['edge', 'Edge'], ['slope', 'Slope']], mode, (v) => { mode = v; kv.lvlMode = v; ST.store.save(); holdV = null; sideRow.classList.toggle('hidden', v !== 'edge'); paint(); });
      const sideRow = seg([['long', 'Long side'], ['short', 'Short side']], edgeSide, (v) => { edgeSide = v; kv.lvlEdge = v; ST.store.save(); paint(); });
      sideRow.classList.toggle('hidden', mode !== 'edge');
      const zero = btn('Zero here', () => {
        if (mode === 'flat') { off.fx = raw.gamma; off.fy = raw.beta; }
        else if (mode === 'edge') { const s = isIOS ? -1 : 1; off.e = 0; const ax = s * acc.x, ay = s * acc.y; off.e = wrapAngle((((edgeSide === 'long' ? Math.atan2(ay, ax) : Math.atan2(ax, ay)) * 180) / Math.PI)); }
        else { const m = Math.hypot(acc.x, acc.y, acc.z) || G; off.e = (Math.acos(Math.min(1, Math.abs(acc.z) / m)) * 180) / Math.PI; }
        ST.toast('Zeroed'); paint();
      }, 'ghost');
      const hold = btn('Hold angle', () => { if (mode !== 'slope') return ST.toast('Hold works in Slope mode'); if (holdV != null) { holdV = null; hold.textContent = 'Hold angle'; } else { const m = Math.hypot(acc.x, acc.y, acc.z) || G; holdV = Math.max(0, (Math.acos(Math.min(1, Math.abs(acc.z) / m)) * 180) / Math.PI - off.e); hold.textContent = 'Release'; } paint(); }, 'ghost');
      const reset = btn('Clear zero', () => { off.fx = off.fy = off.e = 0; paint(); ST.toast('Zero cleared'); }, 'ghost');
      wrap.append(disc, tube);
      root.append(h('div', { class: 'stack' }, run.el, modeSeg, sideRow, wrap, hero, meanL, list, h('div', { class: 'btns' }, zero, hold), reset, table));
      paint();
      return () => run.stop();
    },
  });

  /* ================= Motion meter ================= */
  register({
    id: 'motion', name: 'Motion meter', desc: 'Live g-force, peak and vibration graph', cat: 'mov', icon: 'motion',
    keywords: 'accelerometer g force vibration shake seismograph free fall acceleration impact',
    how: {
      steps: ['Tap Start and keep the phone still to see about 1 g, which is gravity.', 'Move, shake or place it on something that vibrates. The graph shows the last ten seconds.', 'Peak keeps the biggest reading. If the phone is dropped, the free fall timer runs.'],
      tip: 'Hold the phone firmly and never throw or drop it on purpose. Readings come from the phone’s own accelerometer and depend on how it is held.',
    },
    render(root) {
      const buf = []; let peak = 0, got = false, ff = null, ffLast = 0, lin = [];
      const cv = canvas(140), now = h('div', { class: 'big-read' }, '—'), box = h('div', { class: 'card' }), meanM = meanEl();
      const VIB = [[0.1, 'Calm'], [1, 'Gentle'], [3, 'Mild'], [6, 'High'], [10, 'Very high'], [1e9, 'Extreme']];
      const vtable = ref('Vibration strength', [[null, 'Calm', 'under 0.1 m/s²'], [null, 'Gentle', '0.1 to 1 m/s²'], [null, 'Mild', '1 to 3 m/s²'], [null, 'High', '3 to 6 m/s²'], [null, 'Very high', '6 to 10 m/s²'], [null, 'Extreme', '10 m/s² and more']], 'Vibration here means how much the phone is shaking, ignoring gravity. A phone on a running washing machine is usually Mild to High.');
      let last = 0;
      function paint() { trace(cv, buf, 0, 4, css('--ink')); }
      const table = ref('How big is a g?', [[null, 'Sitting still', '1 g'], [null, 'Lift starting upward', 'about 1.1 g'], [null, 'Hard braking in a car', '0.8 to 1 g'], [null, 'Fast roller coaster', '3 to 5 g'], [null, 'Fighter pilot turn', 'up to 9 g'], [null, 'Phone dropped on a hard floor', '100 g or more']], '1 g is the pull of Earth’s gravity, 9.8 m/s². Weightless free fall reads close to 0 g.');
      const run = runner({
        what: 'the motion sensors', label: 'Start motion meter',
        async start(api) {
          await askMotion('motion');
          const on = (e) => {
            const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; got = true;
            const m = Math.hypot(a.x, a.y, a.z) / G; buf.push(m); if (buf.length > 600) buf.shift();
            const l = e.acceleration && e.acceleration.x != null ? Math.hypot(e.acceleration.x, e.acceleration.y, e.acceleration.z) : Math.abs(m * G - G);
            lin.push(l); if (lin.length > 60) lin.shift();
            if (m > peak) peak = m;
            const t = performance.now();
            if (m < 0.3) { if (ff == null) ff = t; ffLast = t - ff; } else if (ff != null) { if (t - ff < 120) ffLast = 0; ff = null; }
            if (t - last < 80) return; last = t;
            const rms = Math.sqrt(lin.reduce((s, v) => s + v * v, 0) / lin.length);
            now.textContent = f1(m, 2) + ' g';
            const vi = VIB.findIndex((x) => rms < x[0]); vtable.mark(vi);
            meanM.textContent = m < 0.3 ? 'Free fall: the phone is weightless right now.' : m > 2.5 ? 'A hard knock or shake.' : VIB[vi][1] + ' vibration. ' + (rms < 0.1 ? 'The phone is still.' : rms < 1 ? 'Like walking with it in your hand.' : rms < 3 ? 'Like a running appliance.' : 'Strong shaking.');
            paint();
            box.replaceChildren(rows(null, [['Peak', f1(peak, 2) + ' g'], ['Vibration (last second)', f1(rms, 2) + ' m/s²'], ['Free fall', ffLast > 120 ? f1(ffLast / 1000, 2) + ' s' + (ff != null ? ' and counting' : ' (last)') : 'none'], ...(ffLast > 120 ? [['Fall height if free', f1(0.5 * G * (ffLast / 1000) ** 2, 2) + ' m']] : [])]));
          };
          window.addEventListener('devicemotion', on);
          const cs = silence(api, () => got);
          return () => { window.removeEventListener('devicemotion', on); cs(); };
        },
      });
      const clear = btn('Reset peak', () => { peak = 0; ffLast = 0; ff = null; buf.length = 0; ST.toast('Reset'); }, 'ghost');
      root.append(h('div', { class: 'stack' }, run.el, now, meanM, cv, h('p', { class: 'hint' }, 'Graph runs from 0 to 4 g, last ten seconds'), box, clear, vtable, table));
      const ro = new ResizeObserver(paint); ro.observe(cv);
      return () => { run.stop(); ro.disconnect(); };
    },
  });

  /* ================= Steps ================= */
  register({
    id: 'steps', name: 'Steps', desc: 'Step counter with distance and pace', cat: 'mov', icon: 'steps',
    keywords: 'pedometer walking steps distance cadence walk run counter',
    how: {
      steps: ['Set your stride length, or keep the usual 0.75 m.', 'Tap Start, then put the phone in a pocket or hold it as you walk. Keep this page open with the screen on.', 'Steps, distance, pace and time update as you go.'],
      tip: 'A web page cannot count in the background, so counting stops when the screen turns off or you switch apps. It is a good estimate, not a medical device.',
    },
    render(root) {
      const stride = ST.input({ type: 'number', value: kv.stride || '0.75' });
      let steps = 0, t0 = 0, times = [], got = false, avg = G, s = 0, prev = 0, lastStep = 0, armed = true, timer = null;
      const hero = h('div', { class: 'hero' }), box = h('div', { class: 'card' }), meanS = meanEl();
      const paint = () => {
        const len = parseFloat(stride.value) || 0.75, el = t0 ? (Date.now() - t0) / 1000 : 0;
        const rec = times.slice(-10), cad = rec.length > 2 ? ((rec.length - 1) / ((rec[rec.length - 1] - rec[0]) / 1000)) * 60 : 0;
        hero.replaceChildren(h('div', { class: 'hero-l' }, 'Steps'), h('div', { class: 'hero-v' }, String(steps)));
        const dist = steps * len;
        const pi = !cad ? -1 : cad < 80 ? 0 : cad < 100 ? 1 : cad < 130 ? 2 : cad < 170 ? 3 : 4; table.mark(pi);
        meanS.textContent = pi < 0 ? (steps ? 'Keep walking to see your pace.' : 'Start walking to count steps.') : ['A slow stroll.', 'An easy walk.', 'A brisk walk, which counts as moderate exercise.', 'Jogging pace.', 'Running fast.'][pi];
        box.replaceChildren(rows(null, [['Distance', dist >= 1000 ? f1(dist / 1000, 2) + ' km' : f1(dist, 0) + ' m'], ['Time', Math.floor(el / 60) + ':' + String(Math.floor(el % 60)).padStart(2, '0')], ['Pace', cad ? f1(cad, 0) + ' steps/min' : '—'], ['Speed', el > 5 ? f1((dist / el) * 3.6, 1) + ' km/h' : '—'], ['Rough energy', f1(steps * 0.04, 0) + ' kcal']]));
      };
      const table = ref('Pace guide', [[null, 'Slow stroll', 'under 80 steps/min'], [null, 'Easy walk', '80 to 100'], [null, 'Brisk walk (moderate effort)', 'about 100 to 130'], [null, 'Jogging', '150 to 170'], [null, 'Running fast', '170 to 190']], 'Many studies link about 7,000 to 8,000 steps a day with better health than very low activity, and more helps most people up to a point. Aim for what suits your own health and ask a professional if unsure.');
      const run = runner({
        what: 'the motion sensors', label: 'Start counting',
        async start(api) {
          await askMotion('motion');
          kv.stride = stride.value; ST.store.save();
          t0 = Date.now();
          const on = (e) => {
            const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; got = true;
            const m = Math.hypot(a.x, a.y, a.z); avg += (m - avg) * 0.02;
            const v = m - avg; s = s * 0.6 + v * 0.4;
            const t = performance.now();
            if (armed && s > 1.1 && prev <= 1.1 && t - lastStep > 280) { steps++; lastStep = t; times.push(Date.now()); armed = false; }
            if (s < 0.2) armed = true;
            prev = s;
          };
          window.addEventListener('devicemotion', on);
          timer = setInterval(paint, 500);
          const cs = silence(api, () => got);
          return () => { window.removeEventListener('devicemotion', on); clearInterval(timer); cs(); };
        },
      });
      const clear = btn('Reset', () => { steps = 0; times = []; t0 = run.running ? Date.now() : 0; paint(); }, 'ghost');
      root.append(h('div', { class: 'stack' }, field('Stride length (m)', stride, 'About 0.4 × your height'), run.el, hero, meanS, box, clear, table));
      paint();
      return () => { run.stop(); };
    },
  });

  /* ================= Sound meter ================= */
  const micStream = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const level = (db) => (db < 30 ? 'Very quiet' : db < 45 ? 'Quiet room' : db < 60 ? 'Normal talking' : db < 75 ? 'Busy room or traffic' : db < 85 ? 'Loud' : db < 100 ? 'Very loud, protect your ears' : 'Harmful, leave or wear protection');
  register({
    id: 'sound', name: 'Sound meter', desc: 'Noise level in decibels with min, max and average', cat: 'snd', icon: 'mic',
    keywords: 'decibel db noise loudness microphone volume noise level',
    how: {
      steps: ['Tap Start and allow the microphone.', 'Read the level, the quietest, the loudest and the average since you started.', 'To correct it, hold a known sound source next to a trusted meter, type its reading in Calibrate, and tap Apply.'],
      tip: 'Phone microphones are not made for measuring, so treat the number as a guide. Quiet room is about 35 dB, talking about 60 dB, and 85 dB or more can harm hearing over time.',
    },
    render(root) {
      let off = kv.sndOff != null ? kv.sndOff : 90, cur = 0, mn = Infinity, mx = -Infinity, sum = 0, n = 0, got = false, lastDbfs = -90;
      const hist = []; const cv = canvas(120), big = h('div', { class: 'big-read' }, '—'), tag = h('div', { class: 'hint center' }, ''), box = h('div', { class: 'card' });
      const paint = () => {
        big.textContent = f1(cur, 0) + ' dB'; tag.textContent = level(cur); mk();
        trace(cv, hist, 20, 110, css('--ink'));
        box.replaceChildren(rows(null, [['Quietest', mn === Infinity ? '—' : f1(mn, 0) + ' dB'], ['Loudest', mx === -Infinity ? '—' : f1(mx, 0) + ' dB'], ['Average (energy)', n ? f1(10 * Math.log10(sum / n), 0) + ' dB' : '—'], ['Readings', String(n)]]));
      };
      const DB = [[20, 'Rustling leaves', '20 dB'], [30, 'Whisper, quiet bedroom', '30 dB'], [45, 'Quiet library', '40 to 50 dB'], [60, 'Normal conversation', '60 dB'], [72, 'Busy traffic, vacuum cleaner', '70 to 75 dB'], [85, 'Heavy traffic, hearing risk over hours', '85 dB'], [100, 'Motorbike, nightclub', '95 to 105 dB'], [112, 'Rock concert, power tools', '110 dB'], [125, 'Siren nearby, pain threshold', '120 dB or more']];
      const table = ref('How loud is that?', DB.map((d) => [null, d[1], d[2]]), 'Hearing can be damaged by 85 dB for about 8 hours, and loud sounds do harm much faster: about 15 minutes at 100 dB. Phone microphones are approximate, so use a calibrated meter for workplace checks.');
      const mk = () => { let i = 0; DB.forEach((d, j) => { if (cur >= d[0] - 5) i = j; }); table.mark(cur > 5 ? i : -1); };
      const run = runner({
        what: 'the microphone', label: 'Start sound meter',
        async start(api) {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
          const stream = await micStream();
          const ctx = new (window.AudioContext || window.webkitAudioContext)(); await ctx.resume();
          const an = ctx.createAnalyser(); an.fftSize = 2048; ctx.createMediaStreamSource(stream).connect(an);
          const data = new Float32Array(an.fftSize); let raf, lastT = 0, smooth = null;
          const tick = (t) => {
            raf = requestAnimationFrame(tick); an.getFloatTimeDomainData(data);
            let s2 = 0; for (let i = 0; i < data.length; i++) s2 += data[i] * data[i];
            const rms = Math.sqrt(s2 / data.length), dbfs = 20 * Math.log10(Math.max(rms, 1e-7)); lastDbfs = dbfs; got = true;
            const db = Math.max(0, Math.min(130, dbfs + off)); smooth = smooth == null ? db : smooth + (db - smooth) * 0.35; cur = smooth;
            if (t - lastT > 250) { lastT = t; hist.push(cur); if (hist.length > 200) hist.shift(); mn = Math.min(mn, cur); mx = Math.max(mx, cur); sum += 10 ** (cur / 10); n++; paint(); }
          };
          raf = requestAnimationFrame(tick);
          return () => { cancelAnimationFrame(raf); stream.getTracks().forEach((x) => x.stop()); ctx.close(); };
        },
      });
      const refIn = ST.input({ type: 'number', placeholder: 'e.g. 60' });
      const cal = btn('Apply', () => { const r = parseFloat(refIn.value); if (!Number.isFinite(r)) return ST.toast('Type the reference reading'); if (lastDbfs < -80) return ST.toast('Start the meter first'); off = r - lastDbfs; kv.sndOff = off; ST.store.save(); ST.toast('Calibrated'); }, 'ghost sm');
      const reset = btn('Reset min and max', () => { mn = Infinity; mx = -Infinity; sum = 0; n = 0; hist.length = 0; paint(); }, 'ghost');
      root.append(h('div', { class: 'stack' }, run.el, big, tag, cv, box, reset, table, h('div', { class: 'card' }, h('div', { class: 'h2' }, 'Calibrate'), field('Reference meter reads (dB)', refIn), cal)));
      paint(); const ro = new ResizeObserver(paint); ro.observe(cv);
      return () => { run.stop(); ro.disconnect(); };
    },
  });

  /* ================= Tuner ================= */
  const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  function autoCorrelate(buf, sr) {
    let rms = 0; for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / buf.length); if (rms < 0.008) return -1;
    let r1 = 0, r2 = buf.length - 1; const th = 0.2;
    for (let i = 0; i < buf.length / 2; i++) if (Math.abs(buf[i]) < th) { r1 = i; break; }
    for (let i = 1; i < buf.length / 2; i++) if (Math.abs(buf[buf.length - i]) < th) { r2 = buf.length - i; break; }
    const b = buf.slice(r1, r2), n = b.length, c = new Array(n).fill(0);
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) c[i] += b[j] * b[j + i];
    let d = 0; while (d < n - 1 && c[d] > c[d + 1]) d++;
    let mx = -1, pos = -1; for (let i = d; i < n; i++) if (c[i] > mx) { mx = c[i]; pos = i; }
    if (pos < 1 || mx / c[0] < 0.5) return -1;
    const x1 = c[pos - 1], x2 = c[pos], x3 = c[pos + 1] || c[pos], a = (x1 + x3 - 2 * x2) / 2, bb = (x3 - x1) / 2;
    if (a) pos -= bb / (2 * a);
    return sr / pos;
  }
  register({
    id: 'tuner', name: 'Tuner', desc: 'Find the note and how sharp or flat', cat: 'snd', icon: 'pitch',
    keywords: 'pitch note guitar violin ukulele tune frequency hertz cents microphone',
    how: {
      steps: ['Tap Start and allow the microphone.', 'Play one note at a time, close to the phone. Wait for the note name to settle.', 'If the needle is left, the note is flat. If it is right, it is sharp. Centre it and the colour turns yellow.'],
      tip: 'Works best in a quiet room with a single sustained note. Change A4 if your group tunes to something other than 440 Hz.',
    },
    render(root) {
      let a4 = kv.a4 || 440, recent = [];
      const name = h('div', { class: 'big-read' }, '—'), freq = h('div', { class: 'hint center' }, 'Play a note'), needle = h('i', { class: 'needle' });
      const gauge = h('div', { class: 'tgauge', role: 'img', 'aria-label': 'Tuning needle' }, h('i', { class: 'gm l' }), h('i', { class: 'gm c' }), h('i', { class: 'gm r' }), needle);
      const strings = [['E2', 82.41], ['A2', 110], ['D3', 146.83], ['G3', 196], ['B3', 246.94], ['E4', 329.63]];
      const sRow = h('div', { class: 'chips' }, strings.map(([n]) => h('span', { class: 'chip static', 'data-n': n }, n)));
      const table = ref('Standard tuning', [[null, 'Guitar, strings 6 to 1', 'E2 A2 D3 G3 B3 E4'], [null, 'Bass guitar, strings 4 to 1', 'E1 A1 D2 G2'], [null, 'Ukulele (soprano)', 'G4 C4 E4 A4'], [null, 'Violin, strings 4 to 1', 'G3 D4 A4 E5'], [null, 'Concert pitch A4', '440 Hz']], 'Each note is 12 steps (semitones) per octave. Every semitone is split into 100 cents. Most people notice an error of more than about 5 cents.');
      const run = runner({
        what: 'the microphone', label: 'Start tuner',
        async start(api) {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
          const stream = await micStream(); const ctx = new (window.AudioContext || window.webkitAudioContext)(); await ctx.resume();
          const an = ctx.createAnalyser(); an.fftSize = 4096; ctx.createMediaStreamSource(stream).connect(an);
          const data = new Float32Array(an.fftSize); let raf, lastT = 0, miss = 0;
          const tick = (t) => {
            raf = requestAnimationFrame(tick); if (t - lastT < 70) return; lastT = t;
            an.getFloatTimeDomainData(data); const f = autoCorrelate(data, ctx.sampleRate);
            if (f < 40 || f > 2200) { if (++miss > 8) { name.textContent = '—'; freq.textContent = 'Play a note'; needle.style.left = '50%'; gauge.classList.remove('ok'); sRow.querySelectorAll('.chip').forEach((c) => c.classList.remove('on')); } return; }
            miss = 0; recent.push(f); if (recent.length > 5) recent.shift();
            const med = [...recent].sort((x, y) => x - y)[Math.floor(recent.length / 2)];
            const midi = 69 + 12 * Math.log2(med / a4), r = Math.round(midi), cents = (midi - r) * 100;
            name.textContent = NOTES[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1);
            freq.textContent = f1(med, 1) + ' Hz   ' + (Math.abs(cents) < 3 ? 'in tune' : f1(Math.abs(cents), 0) + ' cents ' + (cents < 0 ? 'flat. Raise the pitch (tighten the string).' : 'sharp. Lower the pitch (loosen the string).'));
            needle.style.left = 50 + (Math.max(-50, Math.min(50, cents)) / 50) * 45 + '%'; gauge.classList.toggle('ok', Math.abs(cents) < 5);
            let bestN = null, bd = 1e9; strings.forEach(([n, fr]) => { const dd = Math.abs(Math.log2(med / fr)); if (dd < bd) { bd = dd; bestN = n; } });
            sRow.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', bd < 0.06 && c.dataset.n === bestN));
          };
          raf = requestAnimationFrame(tick);
          return () => { cancelAnimationFrame(raf); stream.getTracks().forEach((x) => x.stop()); ctx.close(); };
        },
      });
      const refIn = ST.input({ type: 'number', value: a4 }); refIn.addEventListener('input', () => { const v = parseFloat(refIn.value); if (v > 400 && v < 480) { a4 = v; kv.a4 = v; ST.store.save(); } });
      root.append(h('div', { class: 'stack' }, run.el, name, freq, gauge, sRow, field('A4 reference (Hz)', refIn, 'Usually 440'), table));
      return () => run.stop();
    },
  });

  /* ================= Speed ================= */
  const R_E = 6371000, rad = (d) => (d * Math.PI) / 180;
  const hav = (a, b) => { const dLa = rad(b.lat - a.lat), dLo = rad(b.lon - a.lon), x = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R_E * Math.asin(Math.sqrt(x)); };
  const bearing = (a, b) => { const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat)), x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon)); return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360; };
  const fdist = (m) => (m >= 1000 ? f1(m / 1000, 2) + ' km' : f1(m, 0) + ' m');
  function geo(api, onPos) {
    if (!navigator.geolocation) throw new Error('unsupported');
    return new Promise((resolve, reject) => {
      let first = true;
      const id = navigator.geolocation.watchPosition((p) => { if (first) { first = false; resolve(() => navigator.geolocation.clearWatch(id)); } onPos(p); }, (e) => { if (first) { first = false; reject(e); } else api.say(explain(e, 'your location'), true); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    });
  }
  register({
    id: 'speed', name: 'Speedometer', desc: 'GPS speed, top speed and trip distance', cat: 'where', icon: 'speed',
    keywords: 'gps velocity kmh mph knots trip distance odometer walking cycling driving',
    how: {
      steps: ['Tap Start and allow location. Go outside or near a window for a clear sky view.', 'Pick km/h, mph, knots or m/s.', 'Top speed, average moving speed, trip distance and time build up until you tap Reset.'],
      tip: 'Speed comes from GPS, so it needs a moment to lock on and can lag a second or two. Use it as a passenger, never while driving. It does not run when the screen is off.',
    },
    render(root) {
      let unit = kv.spUnit || 'kmh', prev = null, top = 0, dist = 0, moving = 0, started = 0, cur = 0;
      const U = { kmh: ['km/h', 3.6], mph: ['mph', 2.23694], kn: ['knots', 1.94384], ms: ['m/s', 1] };
      const hero = h('div', { class: 'hero' }), box = h('div', { class: 'card' }), meanSp = meanEl();
      const paint = (acc, hd) => {
        const kmh = cur * 3.6; const si = kmh < 1 ? -1 : kmh < 5.5 ? 0 : kmh < 8 ? 1 : kmh < 15 ? 2 : kmh < 30 ? 3 : kmh < 70 ? 4 : kmh < 140 ? 5 : kmh < 500 ? 6 : 7; if (typeof table !== 'undefined') table.mark(si === 6 ? 5 : si);
        meanSp.textContent = kmh < 1 ? 'Standing still.' : ['Walking pace.', 'A brisk walk.', 'Jogging pace.', 'Cycling speed.', 'Town traffic speed.', 'Open-road or motorway speed.', 'Faster than any road vehicle.', 'Aircraft speed.'][si];
        const [lab, k] = U[unit];
        hero.replaceChildren(h('div', { class: 'hero-l' }, 'Speed in ' + lab), h('div', { class: 'hero-v' }, f1(cur * k, cur * k < 10 ? 1 : 0)));
        const el = started ? (Date.now() - started) / 1000 : 0;
        box.replaceChildren(rows(null, [['Top speed', f1(top * k, 1) + ' ' + lab], ['Average moving', moving > 3 ? f1((dist / moving) * k, 1) + ' ' + lab : '—'], ['Trip distance', fdist(dist)], ['Trip time', Math.floor(el / 60) + ':' + String(Math.floor(el % 60)).padStart(2, '0')], ['Heading', hd != null && Number.isFinite(hd) ? Math.round(hd) + '° ' + card(hd) : '—'], ['GPS accuracy', acc != null ? '±' + f1(acc, 0) + ' m' : '—']]));
      };
      const table = ref('Typical speeds', [[null, 'Walking', '5 km/h · 3 mph'], [null, 'Brisk walk', '6.5 km/h · 4 mph'], [null, 'Jogging', '10 km/h · 6 mph'], [null, 'Cycling', '15 to 25 km/h'], [null, 'Town speed limit', '50 km/h · 30 mph'], [null, 'Motorway', '100 to 130 km/h'], [null, 'Fastest human sprint (peak)', 'about 44 km/h'], [null, 'Passenger jet', 'about 900 km/h']], '1 knot is one nautical mile an hour, about 1.85 km/h. Speed readings from GPS are most reliable when you are moving steadily outdoors.');
      const run = runner({
        what: 'your location', label: 'Start speedometer',
        async start(api) {
          started = Date.now();
          const stop = await geo(api, (p) => {
            const c = p.coords, here = { lat: c.latitude, lon: c.longitude, t: p.timestamp };
            let v = c.speed;
            if ((v == null || Number.isNaN(v)) && prev) { const dt = (here.t - prev.t) / 1000; if (dt > 0.5) v = hav(prev, here) / dt; }
            cur = v > 0.3 ? v : 0;
            if (c.accuracy <= 40) {
              if (prev) { const d = hav(prev, here), dt = (here.t - prev.t) / 1000; if (cur > 0.5 && d > 1) { dist += d; moving += dt; } }
              if (cur > top) top = cur;
              prev = here;
            } else api.say('Weak GPS signal (±' + Math.round(c.accuracy) + ' m). Trip totals pause until it improves.', true);
            if (c.accuracy <= 40) api.say('Running. Readings stay on this phone.');
            paint(c.accuracy, c.heading);
          });
          return stop;
        },
      });
      const us = seg([['kmh', 'km/h'], ['mph', 'mph'], ['kn', 'knots'], ['ms', 'm/s']], unit, (v) => { unit = v; kv.spUnit = v; ST.store.save(); paint(); });
      const reset = btn('Reset trip', () => { top = 0; dist = 0; moving = 0; prev = null; started = Date.now(); paint(); }, 'ghost');
      root.append(h('div', { class: 'stack' }, run.el, us, hero, meanSp, box, reset, table)); paint();
      return () => run.stop();
    },
  });

  /* ================= Location ================= */
  const dms = (v, pos, neg) => { const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60), s = ((a - d) * 60 - m) * 60; return `${d}° ${m}′ ${s.toFixed(1)}″ ${v >= 0 ? pos : neg}`; };
  register({
    id: 'location', name: 'Location', desc: 'Coordinates, altitude, and find your way back', cat: 'where', icon: 'where',
    keywords: 'gps latitude longitude coordinates altitude elevation find my car mark spot bearing distance',
    how: {
      steps: ['Tap Start and allow location. Wait until the accuracy number gets small.', 'Copy the coordinates, or tap Mark this spot to save where you are on this phone.', 'Walk away. The distance and direction back to the spot update, so you can find your car or camp.'],
      tip: 'Altitude from GPS is less exact than position. Your marked spot is saved only in this browser, and the coordinates are never sent anywhere.',
    },
    render(root) {
      let pos = null; const info = h('div', { class: 'card' }), back = h('div', { class: 'card hidden' });
      let mark = kv.mark || null;
      const paint = () => {
        if (!pos) { info.replaceChildren(h('p', { class: 'empty' }, 'Start to see where you are.')); }
        else {
          const c = pos; table.mark(c.acc <= 12 ? 4 : c.acc > 20 ? 5 : -1);
          info.replaceChildren(rows(['Latitude, longitude', f1(c.lat, 6) + ', ' + f1(c.lon, 6)], [['Degrees, minutes', dms(c.lat, 'N', 'S') + '   ' + dms(c.lon, 'E', 'W')], ['Accuracy', '±' + f1(c.acc, 0) + ' m, ' + (c.acc <= 5 ? 'excellent' : c.acc <= 15 ? 'good' : c.acc <= 50 ? 'fair, move to open sky' : 'weak')], ['Altitude', c.alt != null ? f1(c.alt, 0) + ' m' + (c.altAcc ? ' (±' + f1(c.altAcc, 0) + ')' : '') : 'not available'], ['Heading', c.hd != null && Number.isFinite(c.hd) ? Math.round(c.hd) + '° ' + card(c.hd) : '—']]));
        }
        back.classList.toggle('hidden', !mark);
        if (mark) {
          const lines = [['Saved spot', f1(mark.lat, 5) + ', ' + f1(mark.lon, 5)], ['Saved', new Date(mark.t).toLocaleString()]];
          if (pos) { const d = hav(pos, mark), b = bearing(pos, mark); lines.unshift(['Walk', Math.round(b) + '° ' + card(b)]); back.replaceChildren(rows(['Distance to saved spot', fdist(d)], lines)); }
          else back.replaceChildren(rows(['Saved spot', f1(mark.lat, 5) + ', ' + f1(mark.lon, 5)], lines.slice(1)));
        }
      };
      const table = ref('Reading coordinates', [[null, 'Latitude', '−90° (south) to 90° (north)'], [null, 'Longitude', '−180° (west) to 180° (east)'], [null, '1° of latitude', 'about 111 km'], [null, '0.0001° of latitude', 'about 11 m'], [null, 'GPS in open sky', 'usually ±3 to 10 m'], [null, 'GPS between tall buildings', '±20 m or worse']], 'Positive latitude is north and positive longitude is east. Coordinates here are shown as decimal degrees, and also as degrees, minutes and seconds.');
      const run = runner({
        what: 'your location', label: 'Start location',
        async start(api) { return geo(api, (p) => { const c = p.coords; pos = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, alt: c.altitude, altAcc: c.altitudeAccuracy, hd: c.heading }; paint(); }); },
      });
      const copyB = btn('Copy coordinates', () => { if (pos) ST.copy(f1(pos.lat, 6) + ', ' + f1(pos.lon, 6)); else ST.toast('Start first'); }, 'ghost');
      const markB = btn('Mark this spot', () => { if (!pos) return ST.toast('Start first and wait for a position'); mark = { lat: pos.lat, lon: pos.lon, t: Date.now() }; kv.mark = mark; ST.store.save(); ST.toast('Spot saved on this phone'); paint(); });
      const clr = btn('Forget saved spot', () => { mark = null; kv.mark = null; ST.store.save(); paint(); }, 'ghost');
      root.append(h('div', { class: 'stack' }, run.el, info, h('div', { class: 'btns' }, markB, copyB), back, clr, table)); paint();
      return () => run.stop();
    },
  });

  /* ================= Torch ================= */
  register({
    id: 'torch', name: 'Torch', desc: 'Steady light, SOS and strobe', cat: 'cam', icon: 'torch',
    keywords: 'flashlight flash light led sos strobe lamp',
    how: {
      steps: ['Tap Start and allow the camera. The camera is only used to switch on the flash and shows nothing.', 'Choose Steady, SOS or Strobe.', 'If your phone cannot switch the flash from a web page, use Screen light instead.'],
      tip: 'Android Chrome can switch the flash. iPhone Safari cannot, so use Screen light there. Flashing lights can trigger seizures in some people, so use Strobe with care.',
    },
    render(root) {
      let mode = 'steady', track = null, timer = null, on = false, hz = 4, tr = null;
      const set = async (v) => { on = v; try { await tr.set(v); } catch (e) { /* ignore */ } };
      const clear = () => { clearTimeout(timer); timer = null; };
      function pattern() {
        clear(); if (!tr) return;
        if (mode === 'steady') return set(true);
        if (mode === 'strobe') { const tick = () => { set(!on); timer = setTimeout(tick, 500 / hz); }; return tick(); }
        const U = 220;
        const flat = []; [1, 1, 1, 3, 3, 3, 1, 1, 1].forEach((u, k) => { flat.push([true, u * U]); flat.push([false, k === 8 ? 7 * U : (k === 2 || k === 5 ? 3 * U : U)]); });
        let p = 0; const go = () => { const [o, d] = flat[p]; set(o); p = (p + 1) % flat.length; timer = setTimeout(go, d); }; go();
      }
      const table = ref('SOS in Morse code', [[null, 'S', 'dot dot dot'], [null, 'O', 'dash dash dash'], [null, 'S', 'dot dot dot'], [null, 'Dot length', '1 beat'], [null, 'Dash length', '3 beats']], 'The international distress signal is three short, three long, three short, then a pause. Call your local emergency number first if you can.');
      const screenLight = h('div', { class: 'screen-light hidden', role: 'button', tabindex: 0, 'aria-label': 'Close screen light' }, h('span', {}, 'Tap to close'));
      screenLight.addEventListener('click', () => screenLight.classList.add('hidden'));
      const run = runner({
        what: 'the camera flash', label: 'Start torch',
        async start(api) {
          tr = await openTorch();
          pattern();
          return () => { clear(); if (tr) { tr.stop(); tr = null; } };
        },
      });
      const ms = seg([['steady', 'Steady'], ['sos', 'SOS'], ['strobe', 'Strobe']], mode, (v) => { mode = v; hzRow.classList.toggle('hidden', v !== 'strobe'); pattern(); });
      const hzIn = h('input', { type: 'range', min: 1, max: 10, step: 1, value: hz, 'aria-label': 'Flashes per second' }), hzOut = h('b', {}, hz + '/s');
      hzIn.addEventListener('input', () => { hz = +hzIn.value; hzOut.textContent = hz + '/s'; if (mode === 'strobe') pattern(); });
      const hzRow = h('div', { class: 'slider hidden' }, h('span', {}, 'Rate'), hzIn, hzOut);
      const scr = btn('Screen light', () => screenLight.classList.remove('hidden'), 'ghost');
      root.append(h('div', { class: 'stack' }, run.el, ms, hzRow, scr, h('p', { class: 'hint' }, 'Strobe above 3 flashes a second can bother people who are sensitive to flashing light.'), table), screenLight);
      return () => { run.stop(); };
    },
  });

  /* ================= Colour finder ================= */
  const NAMED = [['Black', 0, 0, 0], ['White', 255, 255, 255], ['Grey', 128, 128, 128], ['Light grey', 200, 200, 200], ['Dark grey', 64, 64, 64], ['Red', 220, 30, 30], ['Dark red', 140, 20, 20], ['Orange', 245, 130, 20], ['Yellow', 250, 220, 30], ['Lime', 160, 220, 40], ['Green', 40, 160, 60], ['Dark green', 20, 90, 40], ['Teal', 20, 150, 150], ['Cyan', 40, 210, 230], ['Sky blue', 120, 190, 240], ['Blue', 30, 80, 210], ['Navy', 20, 30, 110], ['Purple', 130, 50, 180], ['Violet', 170, 110, 230], ['Pink', 245, 130, 190], ['Magenta', 210, 30, 150], ['Brown', 120, 70, 30], ['Tan', 205, 170, 120], ['Beige', 235, 220, 190], ['Maroon', 110, 20, 40], ['Olive', 120, 120, 30]];
  const toHsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let hh = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; } return [Math.round(hh), Math.round(s * 100), Math.round(l * 100)]; };
  const toCmyk = (r, g, b) => { const k = 1 - Math.max(r, g, b) / 255; if (k >= 1) return [0, 0, 0, 100]; const f = (v) => Math.round(((1 - v / 255 - k) / (1 - k)) * 100); return [f(r), f(g), f(b), Math.round(k * 100)]; };
  const lightWord = (l) => (l < 15 ? 'very dark' : l < 35 ? 'dark' : l < 65 ? 'medium' : l < 85 ? 'light' : 'very light');
  register({
    id: 'color', name: 'Colour finder', desc: 'Camera or photo colours with HEX, RGB, HSL, CMYK and a palette', cat: 'cam', icon: 'swatch',
    keywords: 'colour color picker camera hex rgb hsl cmyk paint match eyedropper palette photo',
    how: {
      steps: ['Tap Start camera and point the ring at a colour, or tap Photo to pick one from a picture on your phone.', 'Read the name, HEX, RGB, HSL and CMYK. Tap the copy button next to any of them.', 'Tap Add to palette to keep up to 20 colours on this phone.'],
      tip: 'Colours depend on the light, so a reading is close, not exact. Aim at something steady and avoid glare. Pictures you pick stay on the phone.',
    },
    render(root) {
      let frozen = false, cur = { r: 0, g: 0, b: 0 }, have = false;
      const video = h('video', { class: 'cam', playsinline: '', muted: '', autoplay: '', 'aria-label': 'Camera view' }); video.muted = true;
      const photoCv = h('canvas', { class: 'cam hidden', 'aria-label': 'Picked photo, tap to choose a colour' });
      const target = h('i', { class: 'cam-target' }), view = h('div', { class: 'cam-wrap hidden' }, video, photoCv, target);
      const sw = h('div', { class: 'swatch-big' }, h('span', {}, 'Point at a colour')), box = h('div', { class: 'card' }), pal = h('div', { class: 'stack' }), meanC = meanEl();
      let palette = kv.palette || [];
      const hexOf = (c) => '#' + [c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
      const nameOf = (c) => { let best = NAMED[0], bd = 1e9; NAMED.forEach((n) => { const dd = (n[1] - c.r) ** 2 + (n[2] - c.g) ** 2 + (n[3] - c.b) ** 2; if (dd < bd) { bd = dd; best = n; } }); return best[0]; };
      function show(c) {
        cur = c; have = true; const hex = hexOf(c), [hh, ss, ll] = toHsl(c.r, c.g, c.b), cm = toCmyk(c.r, c.g, c.b);
        sw.style.background = hex; sw.style.color = ll > 55 ? '#111' : '#fff'; sw.replaceChildren(h('span', {}, hex));
        meanC.textContent = 'A ' + lightWord(ll) + (ss < 8 ? ' grey' : ' ' + nameOf(c).toLowerCase()) + '.';
        const line = (l, v) => h('div', { class: 'row' }, h('span', {}, l), h('b', {}, v), h('button', { type: 'button', class: 'copy-b', 'aria-label': 'Copy ' + l, onclick: () => ST.copy(v) }, ST.icon('doc', 18)));
        box.replaceChildren(line('HEX', hex), line('RGB', 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')'), line('HSL', 'hsl(' + hh + ', ' + ss + '%, ' + ll + '%)'), line('CMYK', 'cmyk(' + cm.join('%, ') + '%)'), h('div', { class: 'row' }, h('span', {}, 'Closest name'), h('b', {}, nameOf(c))));
      }
      function drawPal() {
        pal.replaceChildren(h('div', { class: 'h2' }, 'My palette  ·  ' + palette.length + ' of 20'), palette.length ? h('div', { class: 'pal' }, palette.map((hx, i) => h('button', { type: 'button', class: 'pal-sw', style: 'background:' + hx, 'aria-label': 'Palette colour ' + hx + '. Tap to copy, long press to remove.', onclick: () => ST.copy(hx), oncontextmenu: (e) => { e.preventDefault(); palette.splice(i, 1); save(); } }))) : h('p', { class: 'empty' }, 'Tap Add to palette to keep colours here.'), palette.length ? h('div', { class: 'btns' }, btn('Copy all', () => ST.copy(palette.join(', ')), 'ghost sm'), btn('Clear palette', () => { palette = []; save(); }, 'ghost sm')) : null, palette.length ? h('p', { class: 'hint' }, 'Tap a colour to copy it. Press and hold to remove it.') : null);
      }
      const save = () => { kv.palette = palette; ST.store.save(); drawPal(); };
      const cv = document.createElement('canvas'); cv.width = 32; cv.height = 32; const cx = cv.getContext('2d', { willReadFrequently: true });
      const run = runner({
        what: 'the camera', label: 'Start camera',
        async start() {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
          view.classList.remove('hidden'); photoCv.classList.add('hidden'); video.classList.remove('hidden'); target.classList.remove('hidden');
          video.srcObject = stream; await video.play().catch(() => {});
          const iv = setInterval(() => {
            if (frozen || !video.videoWidth) return;
            const sz = Math.min(video.videoWidth, video.videoHeight) * 0.12, sx = video.videoWidth / 2 - sz / 2, sy = video.videoHeight / 2 - sz / 2;
            cx.drawImage(video, sx, sy, sz, sz, 0, 0, 32, 32); const d = cx.getImageData(0, 0, 32, 32).data; let r = 0, g = 0, b = 0;
            for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
            const n = d.length / 4; show({ r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) });
          }, 200);
          return () => { clearInterval(iv); stream.getTracks().forEach((x) => x.stop()); video.srcObject = null; };
        },
      });
      const file = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
      file.addEventListener('change', () => {
        const f = file.files && file.files[0]; if (!f) return;
        run.stop(); const url = URL.createObjectURL(f), img = new Image();
        img.onload = () => {
          const mx = 900, k = Math.min(1, mx / Math.max(img.width, img.height)); photoCv.width = Math.round(img.width * k); photoCv.height = Math.round(img.height * k);
          photoCv.getContext('2d').drawImage(img, 0, 0, photoCv.width, photoCv.height); URL.revokeObjectURL(url);
          view.classList.remove('hidden'); video.classList.add('hidden'); target.classList.add('hidden'); photoCv.classList.remove('hidden'); frozen = true;
          run.say('Tap the picture to choose a colour. Nothing leaves this phone.');
        };
        img.src = url; file.value = '';
      });
      photoCv.addEventListener('click', (e) => {
        const r = photoCv.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * photoCv.width, y = ((e.clientY - r.top) / r.height) * photoCv.height;
        const d = photoCv.getContext('2d').getImageData(Math.max(0, x - 3), Math.max(0, y - 3), 6, 6).data; let rr = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { rr += d[i]; g += d[i + 1]; b += d[i + 2]; }
        const n = d.length / 4; show({ r: Math.round(rr / n), g: Math.round(g / n), b: Math.round(b / n) });
      });
      const table = ref('Reading a HEX code', [['#FF0000', 'Red', '#FF0000'], ['#00A000', 'Green', '#00FF00'], ['#0000FF', 'Blue', '#0000FF'], ['#FFD400', 'Yellow (red + green)', '#FFFF00'], ['#000000', 'Black', '#000000'], ['#FFFFFF', 'White', '#FFFFFF']], 'A HEX code is three pairs of digits: red, green and blue, each from 00 (none) to FF (full). Equal amounts of all three give a grey. CMYK is the mix used in printing.');
      const fz = btn('Freeze', () => { frozen = !frozen; fz.textContent = frozen ? 'Unfreeze' : 'Freeze'; }, 'ghost sm');
      const ph = btn('Photo', () => file.click(), 'ghost sm');
      const add = btn('Add to palette', () => { if (!have) return ST.toast('Pick a colour first'); const hx = hexOf(cur); if (palette.includes(hx)) return ST.toast('Already in your palette'); if (palette.length >= 20) return ST.toast('Palette is full (20)'); palette.push(hx); save(); }, 'sm');
      root.append(h('div', { class: 'stack' }, run.el, view, sw, meanC, box, h('div', { class: 'btns' }, add, fz, ph), file, pal, table));
      drawPal();
      return () => run.stop();
    },
  });

  /* ================= Metal finder (magnetometer) ================= */
  register({
    id: 'metal', name: 'Metal finder', desc: 'Detect iron and steel with the magnetic sensor', cat: 'dir', icon: 'magnet',
    keywords: 'magnetometer magnetic field metal detector stud finder iron steel microtesla',
    how: {
      steps: ['Tap Start and keep the phone away from metal for a moment so it can learn the normal field.', 'Move it slowly over the surface. The number and beeps rise when iron or steel, or a magnet, is near.', 'Tap Reset baseline whenever you move to a new area.'],
      tip: 'It senses magnetic metal such as iron, steel and magnets. It will not find gold, copper or aluminium. Keep magnetic phone cases away. Chrome on Android supports it, iPhone does not.',
    },
    render(root) {
      let base = null, got = false, snd = true, sens = 1, ac = null, lastBeep = 0;
      const buf = []; const cv = canvas(120), big = h('div', { class: 'big-read' }, '—'), box = h('div', { class: 'card' });
      const paint = () => trace(cv, buf, 0, 40, css('--ink'));
      const beep = (d) => { if (!snd) return; const t = performance.now(); if (t - lastBeep < Math.max(90, 600 - d * 30)) return; lastBeep = t; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 400 + Math.min(d, 40) * 25; g.gain.value = 0.1; o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.06); } catch (e) { /* ignore */ } };
      const table = ref('What the numbers look like', [[null, 'Earth’s own field', '25 to 65 µT'], [null, 'Steel pipe or stud, close', 'about 2 to 20 µT'], [null, 'Steel tool or nail, touching', '10 to 100 µT'], [null, 'Speaker or small magnet nearby', '100 µT or more'], [null, 'Fridge magnet, touching', '1,000 µT or more']], 'These are rough guides. Real readings depend on size, distance and the metal. Reading near a laptop, phone case magnet or power cable will be higher.');
      const run = runner({
        what: 'the magnetic sensor', label: 'Start metal finder',
        async start(api) {
          if (!('Magnetometer' in window)) throw new Error('unsupported');
          try { const q = await navigator.permissions.query({ name: 'magnetometer' }); if (q.state === 'denied') { const e = new Error('denied'); e.name = 'NotAllowedError'; throw e; } } catch (e) { if (e.name === 'NotAllowedError') throw e; }
          const s = new Magnetometer({ frequency: 30 });
          await new Promise((res, rej) => { s.addEventListener('reading', function f() { s.removeEventListener('reading', f); res(); }); s.addEventListener('error', (ev) => rej(ev.error)); s.start(); setTimeout(() => rej(Object.assign(new Error('unsupported'))), 4000); });
          base = null; let last = 0;
          s.addEventListener('reading', () => {
            const f = Math.hypot(s.x, s.y, s.z); got = true; base = base == null ? f : base + (f - base) * 0.01;
            const d = Math.abs(f - base) * sens; buf.push(d); if (buf.length > 300) buf.shift();
            if (d > 1.5) beep(d);
            const t = performance.now(); if (t - last < 100) return; last = t;
            big.textContent = f1(d, 1) + ' µT'; paint(); table.mark(d < 3 && f < 70 ? 0 : d < 20 ? 1 : d < 100 ? 2 : d < 1000 ? 3 : 4);
            box.replaceChildren(rows(null, [['Field strength', f1(f, 1) + ' µT'], ['Normal for here', f1(base, 1) + ' µT'], ['Change', d > 6 ? 'Strong, metal very close' : d > 2 ? 'Something magnetic nearby' : 'Nothing detected']]));
          });
          s.addEventListener('error', (ev) => api.say(explain(ev.error, 'the magnetic sensor'), true));
          return () => { try { s.stop(); } catch (e) { /* ignore */ } if (ac) { ac.close(); ac = null; } };
        },
      });
      const reset = btn('Reset baseline', () => { base = null; ST.toast('Learning the normal field'); }, 'ghost');
      const sg = seg([['0.5', 'Low'], ['1', 'Normal'], ['2', 'High']], '1', (v) => { sens = +v; });
      const snT = ST.toggle('Beep', true, (v) => { snd = v; });
      root.append(h('div', { class: 'stack' }, run.el, big, cv, box, h('div', { class: 'h2' }, 'Sensitivity'), sg, snT, reset, table));
      const ro = new ResizeObserver(paint); ro.observe(cv);
      return () => { run.stop(); ro.disconnect(); };
    },
  });
  ST.sx = { openTorch, runner, askMotion, explain, wake, trace, canvas, f1, meanEl, silence, card, FULL, hav, bearing, fdist, geo, toHsl, isIOS, css, warn };
})();
