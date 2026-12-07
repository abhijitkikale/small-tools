/* Phone Sensors - tools batch 3: Screen light, Protractor, Ruler, Camera measure, Location beacon. */
(function () {
  'use strict';
  const { h, rows, register, seg, field, btn, ref } = ST;
  const { runner, f1, meanEl, canvas, css, geo, fdist } = ST.sx;
  const kv = ST.store.data.kv;
  Object.assign(ST.icons, {
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    angle: '<path d="M4 20h16M4 20L15 6"/><path d="M11 20a7 7 0 0 0-2.5-5.3"/>',
    beacon: '<circle cx="12" cy="11" r="3"/><path d="M12 21s7-6 7-10a7 7 0 0 0-14 0c0 4 7 10 7 10z"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  });
  const copy = async (t, msg) => { try { await navigator.clipboard.writeText(t); ST.toast(msg || 'Copied'); } catch (e) { ST.toast('Could not copy on this browser'); } };
  const camStream = (facing) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing || 'environment' } } });
  };
  // Pointer drag on a canvas: calls on(kind, x, y) with CSS-pixel coordinates.
  function drag(cv, on) {
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let down = false;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', (e) => { down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } on('down', ...pos(e)); });
    cv.addEventListener('pointermove', (e) => { if (down) on('move', ...pos(e)); });
    const up = (e) => { if (down) { down = false; on('up', ...pos(e)); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  const fit = (cv) => { const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (!W) return null; if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); } const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); return [g, W, H]; };

  /* ================= Screen light ================= */
  const LIGHTS = [['#ffffff', 'White'], ['#fff1dc', 'Soft white'], ['#ffb566', 'Warm'], ['#ff1744', 'Red'], ['#ff8c00', 'Orange'], ['#ffeb3b', 'Yellow'], ['#69f0ae', 'Green'], ['#40c4ff', 'Blue'], ['#b388ff', 'Violet']];
  register({
    id: 'screenlight', name: 'Screen light', desc: 'Use the whole screen as a lamp in any colour', cat: 'cam', icon: 'bulb',
    keywords: 'lamp screen light night reading red light darkroom torch colour',
    how: {
      steps: ['Tap Turn on, then pick a colour from the circles.', 'Tap the light to hide or show the controls.', 'Turn your phone’s brightness all the way up for the strongest light.'],
      tip: 'A web page cannot change your phone’s brightness, so use the brightness slider yourself. Red or warm light is easier on your eyes at night and keeps you better adapted to the dark.',
    },
    render(root) {
      let col = kv.slColor || LIGHTS[1][0], rel = null, showCtl = true;
      const ov = h('div', { class: 'sl-ov hidden', role: 'button', tabindex: 0, 'aria-label': 'Screen light. Tap to hide or show controls' });
      const panel = h('div', { class: 'sl-panel' });
      const dots = LIGHTS.map(([c, n]) => { const b = h('button', { type: 'button', class: 'sl-dot' + (c === col ? ' on' : ''), style: 'background:' + c, 'aria-label': n, onclick: (e) => { e.stopPropagation(); col = c; kv.slColor = c; ST.store.save(); ov.style.background = c; dots.forEach((d) => d.classList.toggle('on', d === b)); } }); return b; });
      const keep = ST.toggle('Keep screen on', true, () => {});
      const off = btn('Turn off', (e) => { e.stopPropagation(); stop(); }, 'ghost');
      panel.append(h('p', { class: 'hint' }, 'Tap the light to hide or show the controls.'), h('div', { class: 'sl-dots' }, ...dots), keep, off);
      panel.addEventListener('click', (e) => e.stopPropagation());
      ov.append(panel);
      ov.addEventListener('click', () => { showCtl = !showCtl; panel.classList.toggle('hidden', !showCtl); });
      async function start() { ov.style.background = col; ov.classList.remove('hidden'); showCtl = true; panel.classList.remove('hidden'); try { if (navigator.wakeLock) { const l = await navigator.wakeLock.request('screen'); rel = () => l.release().catch(() => {}); } } catch (e) { /* ignore */ } }
      function stop() { ov.classList.add('hidden'); if (rel) { rel(); rel = null; } }
      const table = ref('Which colour for what', [['#ffffff', 'White', 'brightest, for finding things'], ['#fff1dc', 'Soft white', 'reading, gentler than white'], ['#ffb566', 'Warm', 'evening light that helps you wind down'], ['#ff1744', 'Red', 'keeps your eyes adapted to the dark'], ['#40c4ff', 'Blue', 'alert, but harsh late at night']], 'The light is only as strong as your screen. Do not hold it close to your eyes.');
      root.append(h('div', { class: 'stack' }, btn('Turn on', start), h('p', { class: 'hint' }, 'Your phone’s own brightness setting decides how strong it is.'), table), ov);
      return () => stop();
    },
  });

  /* ================= Protractor ================= */
  const angName = (a) => (a < 0.5 || a > 359.5 ? 'No angle' : a < 89.5 ? 'An acute angle (under 90°)' : a < 90.5 ? 'A right angle, like a corner' : a < 179.5 ? 'An obtuse angle (between 90° and 180°)' : a < 180.5 ? 'A straight line' : 'A reflex angle (over 180°)');
  register({
    id: 'protractor', name: 'Protractor', desc: 'Drag two arms to measure any angle', cat: 'dir', icon: 'angle',
    keywords: 'angle degrees radians measure corner geometry right angle camera',
    how: {
      steps: ['Drag the round handles at the end of each arm, or drag the centre dot to move the whole thing.', 'Read the angle between the two arms. Other side and To a straight line update as you move.', 'Tap Camera to see through the lens and line the arms up with a real corner.'],
      tip: 'For a real object, hold the phone flat above it and look straight down so the corner is not distorted.',
    },
    render(root) {
      let cx = 0, cy = 0, a1 = 0, a2 = 60, r1 = 0, r2 = 0, held = false, unit = kv.prUnit || 'deg', drag1 = null, ready = false, stream = null;
      const cv = h('canvas', { class: 'plot proto', style: 'height:340px', 'aria-label': 'Protractor' });
      const video = h('video', { class: 'cam proto-cam hidden', playsinline: '', muted: '', autoplay: '' }); video.muted = true;
      const wrap = h('div', { class: 'proto-wrap' }, video, cv);
      const big = h('div', { class: 'hero' }), box = h('div', { class: 'grid2' }), meanP = meanEl();
      const norm = (a) => ((a % 360) + 360) % 360;
      const val = (d) => (unit === 'deg' ? f1(d, 1) + '°' : f1((d * Math.PI) / 180, 3) + ' rad');
      function paint() {
        const f = fit(cv); if (!f) return; const [g, W, H] = f;
        if (!ready) { ready = true; cx = W / 2; cy = H / 2; r1 = r2 = Math.min(W, H) * 0.46; }
        const R = Math.min(W, H) * 0.4, ink = css('--ink'), tape = css('--tape') || '#ffc10a';
        g.fillStyle = 'rgba(255,255,255,.35)'; if (video.classList.contains('hidden')) { g.fillStyle = css('--surface') || '#fff'; g.fillRect(0, 0, W, H); }
        g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 1;
        g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
        for (let d = 0; d < 360; d++) { const t = (d * Math.PI) / 180, L = d % 10 === 0 ? 14 : d % 5 === 0 ? 9 : 5; g.beginPath(); g.moveTo(cx + R * Math.cos(t), cy - R * Math.sin(t)); g.lineTo(cx + (R - L) * Math.cos(t), cy - (R - L) * Math.sin(t)); g.stroke(); }
        g.font = '600 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let d = 0; d < 360; d += 30) { const t = (d * Math.PI) / 180; g.fillText(d, cx + (R - 26) * Math.cos(t), cy - (R - 26) * Math.sin(t)); }
        const ang = norm(a2 - a1), A = (a1 * Math.PI) / 180, B = (a2 * Math.PI) / 180;
        g.fillStyle = 'rgba(255,193,10,.35)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R * 0.35, -A, -(A + (ang * Math.PI) / 180), true); g.closePath(); g.fill();
        g.lineWidth = 3;
        const hs = [[a1, r1, '#00796b'], [a2, r2, '#1565c0']];
        hs.forEach(([a, r, c]) => { const t = (a * Math.PI) / 180; g.strokeStyle = c; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r * 1.12 * Math.cos(t), cy - r * 1.12 * Math.sin(t)); g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(cx + r * Math.cos(t), cy - r * Math.sin(t), 13, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + r * Math.cos(t), cy - r * Math.sin(t), 4, 0, 7); g.fill(); });
        g.fillStyle = ink; g.beginPath(); g.arc(cx, cy, 11, 0, 7); g.fill(); g.fillStyle = tape; g.beginPath(); g.arc(cx, cy, 4, 0, 7); g.fill();
        if (!held) text(ang);
      }
      function text(ang) {
        big.replaceChildren(h('div', { class: 'hero-l' }, 'Angle'), h('div', { class: 'hero-v' }, val(ang)));
        box.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'hint' }, 'Other side'), h('b', {}, val(norm(360 - ang)))), h('div', { class: 'card' }, h('div', { class: 'hint' }, 'To a straight line'), h('b', {}, val(Math.abs(180 - ang)))));
        meanP.textContent = angName(ang);
        table.mark(ang < 0.5 || ang > 359.5 ? -1 : ang < 89.5 ? 0 : ang < 90.5 ? 1 : ang < 179.5 ? 2 : ang < 180.5 ? 3 : 4);
      }
      drag(cv, (k, x, y) => {
        if (held) return;
        if (k === 'down') {
          const d = (a, r) => Math.hypot(x - (cx + r * Math.cos((a * Math.PI) / 180)), y - (cy - r * Math.sin((a * Math.PI) / 180)));
          drag1 = d(a1, r1) < 28 ? 1 : d(a2, r2) < 28 ? 2 : Math.hypot(x - cx, y - cy) < 28 ? 3 : null;
          if (!drag1) { const n = [d(a1, r1), d(a2, r2)]; drag1 = n[0] < n[1] ? 1 : 2; }
        }
        if (k === 'up') { drag1 = null; return; }
        const ang = (Math.atan2(cy - y, x - cx) * 180) / Math.PI, r = Math.max(60, Math.hypot(x - cx, y - cy));
        if (drag1 === 1) { a1 = ang; r1 = r; } else if (drag1 === 2) { a2 = ang; r2 = r; } else if (drag1 === 3) { cx = x; cy = y; }
        paint();
      });
      const hold = btn('Hold', () => { held = !held; hold.textContent = held ? 'Release' : 'Hold'; }, 'ghost');
      const cam = btn('Camera', async () => {
        if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null; video.classList.add('hidden'); cam.textContent = 'Camera'; paint(); return; }
        try { stream = await camStream('environment'); video.srcObject = stream; await video.play().catch(() => {}); video.classList.remove('hidden'); cam.textContent = 'Camera off'; paint(); } catch (e) { ST.toast('Camera not available. You can still use the protractor on the screen.'); }
      }, 'ghost');
      const us = seg([['deg', 'Degrees'], ['rad', 'Radians']], unit, (v) => { unit = v; kv.prUnit = v; ST.store.save(); paint(); });
      const table = ref('Kinds of angle', [[null, 'Acute', 'under 90°'], [null, 'Right', 'exactly 90°, a square corner'], [null, 'Obtuse', 'between 90° and 180°'], [null, 'Straight', 'exactly 180°'], [null, 'Reflex', 'over 180°']], 'A full turn is 360° or about 6.283 radians. Angles in a triangle always add up to 180°.');
      root.append(h('div', { class: 'stack' }, wrap, big, meanP, box, h('div', { class: 'btns' }, hold, cam), us, h('p', { class: 'hint' }, 'Drag the arms or the centre dot. Tap Camera for things you can’t lay on the screen.'), table));
      const ro = new ResizeObserver(paint); ro.observe(cv); paint(); text(norm(a2 - a1));
      return () => { ro.disconnect(); if (stream) stream.getTracks().forEach((t) => t.stop()); };
    },
  });

  /* ================= Ruler ================= */
  register({
    id: 'ruler', name: 'Ruler', desc: 'On-screen ruler in cm and inches, with calibration', cat: 'dir', icon: 'ruler',
    keywords: 'ruler measure length cm mm inch inches screen centimetre calibrate card',
    how: {
      steps: ['Lay the phone against a small object and drag the two lines to its edges.', 'Read the length in the middle. Centimetres are on the left, inches on the right.', 'For best accuracy tap Calibrate and match the bar to a bank card, which is 85.6 mm long.'],
      tip: 'Browsers do not know your screen’s exact size, so out of the box it can be a few per cent off. Calibrating once with a bank card fixes that and is remembered.',
    },
    render(root) {
      const CARD = 85.6, base = 96 / 25.4; // CSS pixels per millimetre by default
      let ppm = kv.rulerPpm || base, y1 = 40, y2 = 40 + 40 * base, active = null, inited = false;
      const cv = h('canvas', { class: 'plot ruler-cv', style: 'height:460px', 'aria-label': 'Ruler' });
      const out = h('div', { class: 'hero' }), meanR = meanEl();
      function paint() {
        const f = fit(cv); if (!f) return; const [g, W, H] = f;
        g.fillStyle = css('--surface') || '#fff'; g.fillRect(0, 0, W, H);
        const ink = css('--ink'); g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 1; g.font = '600 12px sans-serif'; g.textBaseline = 'middle';
        for (let mm = 0; mm * ppm < H; mm++) { const y = mm * ppm + 0.5, L = mm % 10 === 0 ? 30 : mm % 5 === 0 ? 20 : 11; g.beginPath(); g.moveTo(0, y); g.lineTo(L, y); g.stroke(); if (mm % 10 === 0) { g.textAlign = 'left'; g.fillText(mm / 10, 36, y + (mm ? 0 : 7)); } }
        const inPx = 25.4 * ppm;
        for (let s = 0; (s * inPx) / 16 < H; s++) { const y = (s * inPx) / 16 + 0.5, L = s % 16 === 0 ? 30 : s % 8 === 0 ? 24 : s % 4 === 0 ? 17 : s % 2 === 0 ? 12 : 7; g.beginPath(); g.moveTo(W, y); g.lineTo(W - L, y); g.stroke(); if (s % 16 === 0) { g.textAlign = 'right'; g.fillText(s / 16, W - 36, y + (s ? 0 : 7)); } }
        const tape = css('--tape-deep') || '#c79200'; g.fillStyle = 'rgba(255,193,10,.18)'; g.fillRect(0, Math.min(y1, y2), W, Math.abs(y2 - y1));
        [y1, y2].forEach((y) => { g.strokeStyle = tape; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.fillStyle = tape; g.beginPath(); g.arc(W / 2, y, 13, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, y, 4, 0, 7); g.fill(); });
        const mm = Math.abs(y2 - y1) / ppm; out.replaceChildren(h('div', { class: 'hero-l' }, 'Length'), h('div', { class: 'hero-v' }, f1(mm / 10, 2) + ' cm'), h('div', { class: 'hero-s' }, f1(mm / 25.4, 2) + ' in  ·  ' + f1(mm, 1) + ' mm'));
        meanR.textContent = mm < 1 ? 'Drag the lines apart.' : 'About ' + (mm >= 1000 ? f1(mm / 1000, 2) + ' m' : mm >= 100 ? f1(mm / 10, 1) + ' cm' : f1(mm, 0) + ' mm') + '. A bank card is 85.6 mm long.';
      }
      drag(cv, (k, x, y) => {
        if (k === 'down') active = Math.abs(y - y1) < Math.abs(y - y2) ? 1 : 2;
        if (k === 'up') return;
        const H = cv.clientHeight; y = Math.max(0, Math.min(H, y)); if (active === 1) y1 = y; else y2 = y; paint();
      });
      // calibration
      const calBar = h('div', { class: 'cal-bar' }, h('span', {}, 'bank card, 85.6 mm')), sl = h('input', { type: 'range', min: 60, max: 200, step: 0.5, value: ppm / base * 100, 'aria-label': 'Match the bar to a bank card' });
      const calBox = h('div', { class: 'card hidden stack' }, h('div', { class: 'h2' }, 'Calibrate'), h('p', { class: 'hint' }, 'Lay a bank card flat on the screen. Drag the slider until the bar below is exactly as long as the card.'), calBar, sl, h('div', { class: 'btns' }, btn('Save', () => { kv.rulerPpm = ppm; ST.store.save(); calBox.classList.add('hidden'); ST.toast('Calibrated'); paint(); }), btn('Use default', () => { ppm = base; delete kv.rulerPpm; ST.store.save(); sl.value = 100; setBar(); calBox.classList.add('hidden'); paint(); }, 'ghost')));
      const setBar = () => { calBar.style.width = CARD * ppm + 'px'; };
      sl.addEventListener('input', () => { ppm = (+sl.value / 100) * base; setBar(); paint(); });
      setBar();
      const calB = btn('Calibrate', () => { calBox.classList.toggle('hidden'); setBar(); }, 'ghost');
      const table = ref('Handy sizes', [[null, 'Bank card', '85.6 × 54 mm'], [null, 'A4 paper', '297 × 210 mm'], [null, 'US letter', '11 × 8.5 in'], [null, 'Credit-card thickness', '0.76 mm'], [null, 'Coin (€1)', '23.25 mm wide']], 'Rulers show the real scale only when calibrated. 25.4 mm is exactly 1 inch.');
      root.append(h('div', { class: 'stack' }, cv, out, meanR, calB, calBox, table));
      const ro = new ResizeObserver(paint); ro.observe(cv); paint();
      return () => ro.disconnect();
    },
  });

  /* ================= Camera measure ================= */
  register({
    id: 'measure', name: 'Camera measure', desc: 'Measure length, angle and area from a photo or the camera', cat: 'dir', icon: 'target',
    keywords: 'measure camera length area angle photo size distance reference ar',
    how: {
      steps: ['Tap Start camera, aim straight at a flat surface, then tap Take picture. Or tap Choose photo.', 'Calibrate: tap the two ends of something you know, such as a bank card (85.6 mm), and type its real length.', 'Pick Length, Angle or Area and tap points on the picture. Undo or Clear to start again.'],
      tip: 'This is not 3D augmented reality. It measures flat things that face the camera straight on, and the object and the reference must be at the same distance. Results are estimates.',
    },
    render(root) {
      let img = null, scale = null, mode = 'cal', pts = [], calPts = [], stream = null;
      const cv = h('canvas', { class: 'plot meas-cv hidden', style: 'height:360px;aspect-ratio:4/3', 'aria-label': 'Picture to measure' });
      const video = h('video', { class: 'cam hidden', playsinline: '', muted: '', autoplay: '' }); video.muted = true;
      const vwrap = h('div', { class: 'cam-wrap hidden' }, video);
      const res = h('div', { class: 'hero' }), stat = h('p', { class: 'hint' }, 'Take a picture or choose a photo to begin.');
      const L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      const fmtL = (px) => { const mm = px * scale; return mm >= 1000 ? f1(mm / 1000, 2) + ' m' : mm >= 100 ? f1(mm / 10, 1) + ' cm' : f1(mm, 1) + ' mm'; };
      function draw() {
        if (!img) return; const w = cv.clientWidth || 340; const hh = Math.round((w * img.height) / img.width); cv.style.height = hh + 'px'; cv.style.aspectRatio = 'auto';
        const f = fit(cv); if (!f) return; const [g] = f; g.drawImage(img, 0, 0, w, hh);
        const dot = (p, c) => { g.fillStyle = c; g.beginPath(); g.arc(p[0], p[1], 7, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); };
        const line = (a, b, c) => { g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
        const lab = (p, t) => { g.font = '700 14px sans-serif'; const m = g.measureText(t).width + 12; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(p[0] - m / 2, p[1] - 22, m, 22); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(t, p[0], p[1] - 6); };
        if (mode === 'cal') { calPts.forEach((p) => dot(p, '#ff1744')); if (calPts.length === 2) line(calPts[0], calPts[1], '#ff1744'); return; }
        if (scale && calPts.length === 2) { line(calPts[0], calPts[1], 'rgba(255,23,68,.6)'); }
        if (mode === 'len') { for (let i = 0; i + 1 < pts.length; i += 2) { line(pts[i], pts[i + 1], '#ffc10a'); lab([(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2], fmtL(L(pts[i], pts[i + 1]))); } }
        if (mode === 'ang' && pts.length > 1) { line(pts[1], pts[0], '#ffc10a'); if (pts.length > 2) { line(pts[1], pts[2], '#ffc10a'); } }
        if (mode === 'area' && pts.length > 1) { g.fillStyle = 'rgba(255,193,10,.3)'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); pts.forEach((p, i) => line(p, pts[(i + 1) % pts.length], '#ffc10a')); }
        pts.forEach((p) => dot(p, '#ffc10a'));
      }
      function result() {
        if (mode === 'cal') return;
        let t = '—', sub = 'Tap points on the picture.';
        if (mode === 'len') { const n = Math.floor(pts.length / 2); if (n) { const l = L(pts[2 * n - 2], pts[2 * n - 1]) * scale; t = f1(l / 10, 2) + ' cm'; sub = f1(l / 25.4, 2) + ' in  ·  ' + f1(l, 1) + ' mm'; } else sub = 'Tap two points.'; }
        if (mode === 'ang') { if (pts.length === 3) { const a = Math.atan2(pts[0][1] - pts[1][1], pts[0][0] - pts[1][0]), b = Math.atan2(pts[2][1] - pts[1][1], pts[2][0] - pts[1][0]); let d = Math.abs(((a - b) * 180) / Math.PI); if (d > 180) d = 360 - d; t = f1(d, 1) + '°'; sub = 'Tap the corner second.'; } else sub = 'Tap three points: one end, the corner, the other end.'; }
        if (mode === 'area') { if (pts.length >= 3) { let s = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; s += p[0] * q[1] - q[0] * p[1]; }); const mm2 = (Math.abs(s) / 2) * scale * scale; t = mm2 >= 1e6 ? f1(mm2 / 1e6, 3) + ' m²' : f1(mm2 / 100, 1) + ' cm²'; sub = 'Shape with ' + pts.length + ' corners'; } else sub = 'Tap at least three corners.'; }
        res.replaceChildren(h('div', { class: 'hero-l' }, { len: 'Length', ang: 'Angle', area: 'Area' }[mode]), h('div', { class: 'hero-v' }, t), h('div', { class: 'hero-s' }, sub));
      }
      const refIn = ST.input({ type: 'number', placeholder: 'e.g. 85.6', value: kv.measRef || '85.6' });
      const calBox = h('div', { class: 'card stack hidden' }, h('div', { class: 'h2' }, 'Calibrate with something you know'), h('p', { class: 'hint' }, 'Tap both ends of the object on the picture, then type its real length in millimetres. A bank card is 85.6 mm.'), field('Real length (mm)', refIn), btn('Set scale', () => {
        const r = parseFloat(refIn.value); if (calPts.length < 2) return ST.toast('Tap both ends of the object first'); if (!(r > 0)) return ST.toast('Type the real length first');
        scale = r / L(calPts[0], calPts[1]); kv.measRef = refIn.value; ST.store.save(); mode = 'len'; pts = []; modeSeg.querySelectorAll('.seg-b').forEach((b, i) => b.classList.toggle('on', i === 0)); calBox.classList.add('hidden'); stat.textContent = 'Scale set. Measure things at the same distance and facing the camera.'; draw(); result();
      }));
      drag(cv, (k, x, y) => {
        if (k !== 'down' || !img) return;
        if (mode === 'cal') { if (calPts.length >= 2) calPts = []; calPts.push([x, y]); }
        else { if (mode === 'ang' && pts.length >= 3) pts = []; pts.push([x, y]); }
        draw(); result();
      });
      const modeSeg = seg([['len', 'Length'], ['area', 'Area'], ['ang', 'Angle']], 'len', (v) => { mode = v; pts = []; draw(); result(); });
      const setImg = (src) => { img = src; cv.classList.remove('hidden'); calPts = []; pts = []; scale = null; mode = 'cal'; calBox.classList.remove('hidden'); modeSeg.querySelectorAll('.seg-b').forEach((b) => b.classList.remove('on')); stat.textContent = 'First calibrate: tap both ends of something you know the size of.'; res.replaceChildren(); draw(); };
      const run = runner({
        what: 'the camera', label: 'Start camera', intro: ['Measure from a picture', 'The camera picture is used only on this phone. Nothing is recorded or sent. You will be asked to allow the camera.'],
        async start() { stream = await camStream('environment'); video.srcObject = stream; await video.play().catch(() => {}); vwrap.classList.remove('hidden'); video.classList.remove('hidden'); shot.classList.remove('hidden'); return () => { if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null; vwrap.classList.add('hidden'); shot.classList.add('hidden'); }; },
      });
      const shot = btn('Take picture', () => { if (!video.videoWidth) return; const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video, 0, 0); run.stop(); setImg(c); }, '');
      shot.classList.add('hidden');
      const file = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
      file.addEventListener('change', () => { const f = file.files && file.files[0]; if (!f) return; run.stop(); const url = URL.createObjectURL(f), im = new Image(); im.onload = () => { const k = Math.min(1, 1400 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); setImg(c); }; im.src = url; file.value = ''; });
      const undo = btn('Undo', () => { if (mode === 'cal') calPts.pop(); else pts.pop(); draw(); result(); }, 'ghost'), clear = btn('Clear', () => { pts = []; if (mode === 'cal') calPts = []; draw(); result(); }, 'ghost'), recal = btn('Recalibrate', () => { mode = 'cal'; calPts = []; pts = []; scale = null; calBox.classList.remove('hidden'); modeSeg.querySelectorAll('.seg-b').forEach((b) => b.classList.remove('on')); draw(); res.replaceChildren(); }, 'ghost');
      const table = ref('Things you can use to calibrate', [[null, 'Bank or ID card', '85.6 mm long'], [null, 'A4 sheet', '297 mm long'], [null, 'US letter sheet', '279 mm long'], [null, 'Credit card thickness', '0.76 mm'], [null, 'A €1 coin', '23.25 mm wide']], 'The object you measure must sit at the same distance as the reference, and face the camera straight on.');
      root.append(h('div', { class: 'stack' }, run.el, vwrap, shot, btn('Choose photo', () => file.click(), 'ghost'), file, stat, cv, calBox, modeSeg, res, h('div', { class: 'btns' }, undo, clear, recal), h('p', { class: 'hint' }, 'Results are estimates. Measure things that lie flat and face the camera straight on.'), table));
      const ro = new ResizeObserver(draw); ro.observe(cv);
      return () => { run.stop(); ro.disconnect(); };
    },
  });

  /* ================= Location beacon ================= */
  const OLC = '23456789CFGHJMPQRVWX';
  function plusCode(lat, lon) {
    lat = Math.min(90, Math.max(-90, lat)) + 90; lon = ((lon + 180) % 360 + 360) % 360;
    if (lat >= 180) lat = 180 - 1e-9;
    let la = Math.floor(lat * 40000 + 1e-6), lo = Math.floor(lon * 32000 + 1e-6); // 10 pair digits + 1 grid digit
    let grid = '';
    const la5 = la % 5, lo4 = lo % 4; // last grid step: 5 rows x 4 columns
    grid = OLC[la5 * 4 + lo4]; la = Math.floor(la / 5); lo = Math.floor(lo / 4);
    let code = '';
    for (let i = 0; i < 5; i++) { code = OLC[lo % 20] + code; lo = Math.floor(lo / 20); code = OLC[la % 20] + code; la = Math.floor(la / 20); }
    return code.slice(0, 8) + '+' + code.slice(8) + grid;
  }
  ST.plusCode = plusCode;
  register({
    id: 'beacon', name: 'Location beacon', desc: 'Your exact position, ready to share or open in a map', cat: 'where', icon: 'beacon',
    keywords: 'gps coordinates latitude longitude plus code share location map position where am i',
    how: {
      steps: ['Tap Find my position and allow location. Wait for the accuracy number to settle.', 'Share it, copy it, or open it in a map app. The Plus Code is a short code you can paste into a map search.', 'Tap Refresh for a new reading.'],
      tip: 'Accuracy is the radius of the circle your phone is sure you are inside. Outdoors it is often 5 to 20 m; indoors it can be much worse.',
    },
    render(root) {
      let p = null;
      const hero = h('div', { class: 'hero' }), plus = h('div', { class: 'card' }), meanB = meanEl(), acts = h('div', { class: 'stack hidden' });
      const txt = () => 'Latitude ' + p.lat.toFixed(6) + ', longitude ' + p.lon.toFixed(6) + ' (accuracy ±' + Math.round(p.acc) + ' m). Plus Code ' + plusCode(p.lat, p.lon) + '. https://www.google.com/maps?q=' + p.lat.toFixed(6) + ',' + p.lon.toFixed(6);
      function paint() {
        acts.classList.remove('hidden');
        hero.replaceChildren(h('div', { class: 'hero-l' }, 'Your position'), h('div', { class: 'hero-s' }, 'Latitude'), h('div', { class: 'hero-v sm' }, p.lat.toFixed(6)), h('div', { class: 'hero-s' }, 'Longitude'), h('div', { class: 'hero-v sm' }, p.lon.toFixed(6)),
          rows(null, [['Accuracy', '±' + Math.round(p.acc) + ' m'], ['Time', new Date(p.t).toLocaleTimeString()]]));
        const code = plusCode(p.lat, p.lon);
        plus.replaceChildren(h('div', { class: 'hint' }, 'Plus Code'), h('div', { class: 'row' }, h('b', { class: 'mono-line' }, code), h('button', { type: 'button', class: 'copy-b', 'aria-label': 'Copy Plus Code', onclick: () => copy(code, 'Plus Code copied') }, 'Copy')));
        meanB.textContent = p.acc <= 10 ? 'Very precise, good enough to find a doorway.' : p.acc <= 30 ? 'Precise enough to find a building.' : p.acc <= 100 ? 'Rough, within about a street. Move outdoors for a better fix.' : 'Very rough. Go outdoors and wait a moment.';
      }
      const get = () => new Promise((res, rej) => { if (!navigator.geolocation) return rej(new Error('unsupported')); navigator.geolocation.getCurrentPosition((x) => res(x), rej, { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 }); });
      const status = h('p', { class: 'hint' }, 'Tap the button to find your position. It stays on this phone unless you share it.');
      const findB = btn('Find my position', async () => { findB.disabled = true; status.textContent = 'Finding you…'; status.classList.remove('bad'); try { const x = await get(); p = { lat: x.coords.latitude, lon: x.coords.longitude, acc: x.coords.accuracy, t: x.timestamp }; status.textContent = 'Done.'; paint(); } catch (e) { status.textContent = ST.sx.explain(e, 'your location'); status.classList.add('bad'); } findB.disabled = false; });
      const share = btn('Share location', async () => { if (!p) return; if (navigator.share) { try { await navigator.share({ title: 'My location', text: txt() }); } catch (e) { /* cancelled */ } } else copy(txt(), 'Location copied'); });
      const open = btn('Open in Maps', () => { if (!p) return; window.open('https://www.google.com/maps?q=' + p.lat.toFixed(6) + ',' + p.lon.toFixed(6), '_blank', 'noopener'); }, 'ghost');
      const all = btn('Copy all', () => p && copy(txt()), 'ghost');
      acts.append(share, open, h('div', { class: 'btns' }, all, btn('Refresh', () => findB.click(), 'ghost')));
      const table = ref('How accurate is it?', [[null, 'Under 10 m', 'open sky, a very good fix'], [null, '10 to 30 m', 'typical outdoors, between buildings'], [null, '30 to 100 m', 'indoors or in a street canyon'], [null, 'Over 100 m', 'phone is guessing from Wi-Fi or mobile masts']], 'The first number is latitude (north or south of the equator), the second longitude (east or west of Greenwich). Positive means north or east.');
      root.append(h('div', { class: 'stack' }, findB, status, hero, meanB, plus, acts, table, h('p', { class: 'hint' }, 'Open in Maps opens an external map site in your browser, and shares your coordinates with it. Everything else stays on this phone.')));
      return () => {};
    },
  });
})();
