/* Phone Sensors - more tools: Height & distance, Magnifier, Morse signal, Screen flash, Mirror, Light check, Altitude. */
(function () {
  'use strict';
  const { h, rows, register, seg, field, btn, ref } = ST;
  const X = ST.sx;
  const { runner, askMotion, f1, meanEl, silence, canvas, trace, geo, css, openTorch } = X;
  const kv = ST.store.data.kv;
  const camStream = (facing) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing || 'environment' } } });
  };
  const videoEl = (extra) => { const v = h('video', { class: 'cam', playsinline: '', muted: '', autoplay: '', ...(extra || {}) }); v.muted = true; return v; };

  /* ================= Height & distance ================= */
  const THINGS = [[0.5, 'a chair seat'], [1, 'a child’s height'], [1.8, 'an adult'], [2.5, 'a door and a bit'], [3.5, 'a single-storey building'], [7, 'a two-storey house'], [12, 'a three-storey building'], [25, 'a ten-storey tower block']];
  register({
    id: 'height', name: 'Height & distance', desc: 'Measure how far and how tall using the phone’s tilt', cat: 'dir', icon: 'ruler',
    keywords: 'height distance measure tree building clinometer trigonometry tilt angle how tall how far',
    how: {
      steps: ['Enter how high you hold the phone above the ground, about eye level.', 'Stand upright, aim the ring at the base of the object where it meets the ground, and tap Mark base. This gives the distance.', 'Aim at the top and tap Mark top. This gives the height.'],
      tip: 'It uses the phone’s tilt, so it assumes level ground and a steady hand. It is less accurate the farther the object is and the steeper you look up. Hold the phone upright, in portrait.',
    },
    render(root) {
      let elev = 0, got = false, baseElev = null, dist = null, hgt = null, unit = kv.hdUnit || 'm';
      const hIn = ST.input({ type: 'number', placeholder: unit === 'm' ? 'e.g. 1.5' : 'e.g. 5', value: kv.hdH || '' });
      const video = videoEl({ 'aria-label': 'Camera view' }), cross = h('i', { class: 'cross-big' }), tag = h('div', { class: 'cam-tag' }, 'Camera: —'), tip = h('div', { class: 'cam-tip' }, 'Start, then aim at the base of the object, where it meets the ground');
      const view = h('div', { class: 'cam-wrap tall' }, video, cross, tag, tip);
      const k = () => (unit === 'm' ? 1 : 0.3048);
      const camH = () => (parseFloat(hIn.value) || 0) * k();
      const fmt = (m) => (unit === 'm' ? f1(m, m < 10 ? 2 : 1) + ' m' : f1(m / 0.3048, 1) + ' ft');
      const res = h('div', { class: 'card' }), meanH = meanEl();
      const table = ref('How big is that?', THINGS.map((t) => [null, t[1], unit === 'm' ? '≈ ' + t[0] + ' m' : '≈ ' + f1(t[0] / 0.3048, 0) + ' ft']), 'Rough guides. A storey is usually about 3 m, or 10 ft, tall.');
      function paint() {
        tag.textContent = 'Camera: ' + f1(Math.abs(elev), 1) + '° ' + (elev < -0.5 ? 'down' : elev > 0.5 ? 'up' : 'level');
        tip.textContent = baseElev == null ? 'Aim at the base of the object, where it meets the ground, then tap Mark base' : 'Now aim at the top and tap Mark top';
        const ch = camH(), list = [];
        if (!ch) list.push(['Next step', 'Enter your camera height first']);
        if (dist != null) list.push(['Distance to base', fmt(dist)]);
        if (hgt != null) list.push(['Height', fmt(hgt)]);
        res.replaceChildren(list.length ? rows(null, list) : h('p', { class: 'empty' }, 'Enter your camera height, then mark the base.'));
        if (hgt != null) { let bi = 0; THINGS.forEach((t, i) => { if (Math.abs(Math.log(hgt / t[0])) < Math.abs(Math.log(hgt / THINGS[bi][0]))) bi = i; }); table.mark(bi); meanH.textContent = 'About the height of ' + THINGS[bi][1] + '.'; } else { table.mark(-1); meanH.textContent = ''; }
      }
      const run = runner({
        what: 'the tilt sensors', label: 'Start measuring', intro: ['Measure how far and how tall', 'Uses the camera to help you aim and the tilt sensors to measure angles. Nothing is recorded or sent. You will be asked to allow the camera.'],
        async start(api) {
          await askMotion('orientation');
          try { const st = await camStream('environment'); video.srcObject = st; await video.play().catch(() => {}); view.stream = st; } catch (e) { api.say('Camera not available, so you will aim by feel. The tilt still works.', true); }
          const on = (e) => { if (e.beta == null) return; got = true; elev = e.beta - 90; paint(); };
          window.addEventListener('deviceorientation', on);
          const cs = silence(api, () => got);
          return () => { window.removeEventListener('deviceorientation', on); cs(); if (view.stream) { view.stream.getTracks().forEach((x) => x.stop()); view.stream = null; video.srcObject = null; } };
        },
      });
      const mb = btn('Mark base', () => {
        const ch = camH(); if (!ch) return ST.toast('Enter your camera height first');
        if (elev > -2) return ST.toast('Tilt the camera down to the base first');
        baseElev = elev; dist = ch / Math.tan((-elev * Math.PI) / 180); hgt = null; paint();
      }, 'ghost');
      const mt = btn('Mark top', () => {
        if (baseElev == null) return ST.toast('Mark the base first');
        hgt = camH() + dist * Math.tan((elev * Math.PI) / 180); if (hgt < 0) hgt = 0; paint();
      }, 'ghost');
      const rs = btn('Start over', () => { baseElev = null; dist = null; hgt = null; paint(); }, 'ghost');
      const us = seg([['m', 'Metres'], ['ft', 'Feet']], unit, (v) => { unit = v; kv.hdUnit = v; ST.store.save(); hIn.placeholder = v === 'm' ? 'e.g. 1.5' : 'e.g. 5'; paint(); });
      hIn.addEventListener('input', () => { kv.hdH = hIn.value; ST.store.save(); paint(); });
      root.append(h('div', { class: 'stack' }, run.el, view, us, field('Camera height', hIn, 'How high you hold the phone above the ground, about your eye level'), h('div', { class: 'btns' }, mb, mt), res, meanH, rs, table,
        h('p', { class: 'hint' }, 'These are estimates from the phone’s tilt. They assume level ground and a steady hand, and get less accurate the farther away the object is and the steeper you look up.')));
      paint();
      return () => run.stop();
    },
  });

  /* ================= Magnifier ================= */
  register({
    id: 'magnifier', name: 'Magnifier', desc: 'Zoom in on small print, with high-contrast filters', cat: 'cam', icon: 'search',
    keywords: 'magnify zoom read small print camera low vision contrast reading glass',
    how: {
      steps: ['Tap Start camera and point at the small print.', 'Drag the zoom slider. Pick a filter if the text is hard to see: Yellow on black helps many people with low vision.', 'Tap Freeze to hold the picture steady while you read, or Photo to magnify a picture you already have.'],
      tip: 'Zoom here is digital, so very high zoom gets soft. Hold the phone steady, or rest it on something, and turn on the light if it is dim.',
    },
    render(root) {
      let zoom = 1, filter = kv.magFilter || 'normal', frozen = false, still = null, track = null, torchOn = false;
      const video = videoEl({ class: 'cam hidden' }); video.classList.add('hidden');
      const cv = h('canvas', { class: 'cam', 'aria-label': 'Magnified view' });
      const zl = h('div', { class: 'cam-tag' }, '1×');
      const view = h('div', { class: 'cam-wrap tall hidden' }, cv, zl, video);
      const FILT = [['normal', 'Normal'], ['contrast', 'High contrast'], ['yellow', 'Yellow on black'], ['inverted', 'Inverted'], ['grey', 'Greyscale']];
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      function render(src, sw, sh) {
        const w = Math.min(720, sw), hh = Math.round((w * 4) / 3); if (cv.width !== w) { cv.width = w; cv.height = hh; }
        const cw = sw / zoom, ch = Math.min(sh, (cw * 4) / 3), sx = (sw - cw) / 2, sy = (sh - ch) / 2;
        ctx.drawImage(src, sx, sy, cw, ch, 0, 0, cv.width, cv.height);
        if (filter === 'normal') return;
        const im = ctx.getImageData(0, 0, cv.width, cv.height), d = im.data;
        for (let i = 0; i < d.length; i += 4) {
          const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          if (filter === 'grey') { d[i] = d[i + 1] = d[i + 2] = l; }
          else if (filter === 'inverted') { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; }
          else if (filter === 'contrast') { const v = Math.max(0, Math.min(255, (l - 128) * 2.2 + 128)); d[i] = d[i + 1] = d[i + 2] = v; }
          else { const v = l < 120 ? 255 : 0; d[i] = v; d[i + 1] = v; d[i + 2] = 0; } // text is usually darker than paper: show it yellow on black
        }
        ctx.putImageData(im, 0, 0);
      }
      const run = runner({
        what: 'the camera', label: 'Start camera', intro: ['Magnify small print', 'The camera picture is zoomed and shown live on this phone. Nothing is recorded or sent. You will be asked to allow the camera.'],
        async start() {
          const st = await camStream('environment'); video.srcObject = st; await video.play().catch(() => {}); track = st.getVideoTracks()[0]; view.classList.remove('hidden');
          let raf; const tick = () => { raf = requestAnimationFrame(tick); if (frozen || !video.videoWidth) return; render(video, video.videoWidth, video.videoHeight); };
          raf = requestAnimationFrame(tick);
          return () => { cancelAnimationFrame(raf); if (torchOn && track) track.applyConstraints({ advanced: [{ torch: false }] }).catch(() => {}); st.getTracks().forEach((x) => x.stop()); video.srcObject = null; track = null; torchOn = false; };
        },
      });
      const zIn = h('input', { type: 'range', min: 1, max: 8, step: 0.1, value: 1, 'aria-label': 'Zoom' });
      zIn.addEventListener('input', () => { zoom = +zIn.value; zl.textContent = f1(zoom, 1).replace('.0', '') + '×'; zOut.textContent = zl.textContent; if (still) render(still, still.width, still.height); });
      const zOut = h('b', {}, '1×'); const zr = h('div', { class: 'slider wide' }, h('span', {}, 'Zoom'), zIn, zOut);
      const fs = seg(FILT, filter, (v) => { filter = v; kv.magFilter = v; ST.store.save(); if (still) render(still, still.width, still.height); });
      const fz = btn('Freeze', () => { frozen = !frozen; fz.textContent = frozen ? 'Unfreeze' : 'Freeze'; }, 'ghost');
      const tb = btn('Torch', async () => { if (!track) return ST.toast('Start the camera first'); torchOn = !torchOn; try { await track.applyConstraints({ advanced: [{ torch: torchOn }] }); } catch (e) { torchOn = false; ST.toast('This phone or browser does not let a web page switch the flash'); } tb.textContent = torchOn ? 'Torch off' : 'Torch'; }, 'ghost');
      const file = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
      file.addEventListener('change', () => {
        const f = file.files && file.files[0]; if (!f) return; run.stop(); const url = URL.createObjectURL(f), img = new Image();
        img.onload = () => { still = document.createElement('canvas'); const k = Math.min(1, 1600 / Math.max(img.width, img.height)); still.width = Math.round(img.width * k); still.height = Math.round(img.height * k); still.getContext('2d').drawImage(img, 0, 0, still.width, still.height); URL.revokeObjectURL(url); view.classList.remove('hidden'); render(still, still.width, still.height); run.say('Showing your picture. It stays on this phone.'); };
        img.src = url; file.value = '';
      });
      const ph = btn('Open photo', () => file.click(), 'ghost');
      const table = ref('Which filter helps?', [[null, 'Normal', 'everyday reading, good light'], [null, 'High contrast', 'faint or grey print'], [null, 'Yellow on black', 'low vision, small dark print'], [null, 'Inverted', 'bright pages that glare'], [null, 'Greyscale', 'removes distracting colour']], 'Filters are applied to the picture only. They do not change what is printed.');
      root.append(h('div', { class: 'stack' }, run.el, view, zr, h('div', { class: 'h2' }, 'Filter'), fs, h('div', { class: 'btns' }, fz, tb, ph), file, table));
      return () => run.stop();
    },
  });

  /* ================= Morse signal ================= */
  const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
  const toMorse = (t) => t.toUpperCase().split(/\s+/).filter(Boolean).map((w) => [...w].filter((c) => MORSE[c]).map((c) => MORSE[c]).join(' ')).filter(Boolean).join('   ');
  function frames(morse, unit) {
    const f = [];
    const words = morse.split('   ');
    words.forEach((w, wi) => { w.split(' ').forEach((l, li) => { [...l].forEach((s, si) => { f.push([true, (s === '.' ? 1 : 3) * unit]); if (si < l.length - 1) f.push([false, unit]); }); if (li < w.split(' ').length - 1) f.push([false, 3 * unit]); }); if (wi < words.length - 1) f.push([false, 7 * unit]); });
    return f;
  }
  register({
    id: 'morse', name: 'Morse signal', desc: 'Send a message in Morse with light or sound', cat: 'cam', icon: 'torch',
    keywords: 'morse code sos signal flash light torch sound message help danger',
    how: {
      steps: ['Type a message, or tap SOS, HELP or DANGER.', 'Choose how to send it: Torch, Screen or Sound. Set the speed.', 'Tap Send. Turn on Repeat until stopped to keep signalling.'],
      tip: 'One dot is one beat. A dash is three beats. Letters are spaced by three beats and words by seven. Slow is easier for others to read.',
    },
    render(root) {
      let via = kv.morseVia || 'screen', wpm = kv.morseWpm || 8, repeat = false, timer = null, playing = false, track = null, stream = null, ac = null, osc = null;
      const msg = h('input', { class: 'inp msg', type: 'text', value: kv.morseMsg || 'SOS', maxlength: 60, autocapitalize: 'characters', autocomplete: 'off', 'aria-label': 'Message' });
      const code = h('div', { class: 'card mono-big' }), meanMo = meanEl();
      const overlay = h('div', { class: 'screen-light morse-ov hidden', role: 'button', tabindex: 0, 'aria-label': 'Stop signalling' }, h('span', {}, 'Tap to stop'));
      const upd = () => { kv.morseMsg = msg.value; ST.store.save(); const m = toMorse(msg.value); code.replaceChildren(h('div', { class: 'hint' }, 'In Morse code'), h('div', { class: 'mono-line' }, m || '—')); const secs = m ? frames(m, 1200 / wpm).reduce((a, f) => a + f[1], 0) / 1000 : 0; meanMo.textContent = m ? 'About ' + f1(secs, 0) + ' seconds to send at ' + wpm + ' words a minute.' : 'Type letters or numbers.'; };
      const presets = h('div', { class: 'chips' }, ['SOS', 'HELP', 'DANGER'].map((p) => h('button', { type: 'button', class: 'chip', onclick: () => { msg.value = p; upd(); } }, p)));
      const out = (on) => {
        if (via === 'screen') { overlay.style.background = on ? '#fff' : '#000'; overlay.style.color = on ? '#555' : '#888'; }
        else if (via === 'torch' && track) track.set(on);
        else if (via === 'sound' && ac) { if (on) { osc = ac.createOscillator(); const g = ac.createGain(); g.gain.value = 0.15; osc.frequency.value = 650; osc.connect(g).connect(ac.destination); osc.start(); } else if (osc) { osc.stop(); osc = null; } }
      };
      async function send() {
        if (playing) return stopAll();
        const m = toMorse(msg.value); if (!m) return ST.toast('Type a message first');
        if (via === 'torch') { try { track = await openTorch(); } catch (e) { track = null; via = 'screen'; ST.toast('The flash cannot be switched from this browser, using the screen instead'); vseg.set('screen'); } }
        if (via === 'sound') { ac = new (window.AudioContext || window.webkitAudioContext)(); await ac.resume(); }
        if (via === 'screen') { overlay.classList.remove('hidden'); out(false); }
        playing = true; sendB.textContent = 'Stop';
        const fr = frames(m, 1200 / wpm); let i = 0;
        const go = () => { if (!playing) return; if (i >= fr.length) { out(false); if (repeat) { i = 0; timer = setTimeout(go, 7 * (1200 / wpm)); return; } return stopAll(); } const [on, d] = fr[i++]; out(on); timer = setTimeout(go, d); };
        go();
      }
      function stopAll() {
        playing = false; clearTimeout(timer); out(false); sendB.textContent = 'Send';
        if (osc) { try { osc.stop(); } catch (e) { /* ignore */ } osc = null; } if (ac) { ac.close(); ac = null; }
        if (track) { track.stop(); track = null; } overlay.classList.add('hidden');
      }
      overlay.addEventListener('click', stopAll);
      const vseg = seg([['torch', 'Torch'], ['screen', 'Screen'], ['sound', 'Sound']], via, (v) => { via = v; kv.morseVia = v; ST.store.save(); }); vseg.set = (v) => vseg.querySelectorAll('.seg-b').forEach((b) => b.classList.toggle('on', b.textContent.toLowerCase() === v));
      const wIn = h('input', { type: 'range', min: 5, max: 20, step: 1, value: wpm, 'aria-label': 'Speed in words a minute' }), wOut = h('b', {}, wpm + ' wpm');
      wIn.addEventListener('input', () => { wpm = +wIn.value; wOut.textContent = wpm + ' wpm'; kv.morseWpm = wpm; ST.store.save(); upd(); });
      const sendB = btn('Send', send);
      msg.addEventListener('input', upd);
      const table = ref('SOS and the Morse alphabet', [[null, 'S', '· · ·'], [null, 'O', '– – –'], [null, 'SOS', '· · ·   – – –   · · ·'], [null, 'A  B  C', '·–   –···   –·–·'], [null, 'E  T', '·   –'], [null, '1  2  3', '·––––   ··–––   ···––']], 'Every letter and number has its own pattern. Letters in the message that have no Morse pattern, such as punctuation, are skipped.');
      root.append(h('div', { class: 'stack' }, field('Message', msg), presets, code, meanMo, h('div', { class: 'h2' }, 'Send with'), vseg, h('div', { class: 'slider wide' }, h('span', {}, 'Speed'), wIn, wOut), ST.toggle('Repeat until stopped', false, (v) => { repeat = v; }), sendB, h('p', { class: 'hint' }, 'Flashing light can bother people who are sensitive to it. In a real emergency, call your local emergency number.'), table), overlay);
      upd();
      return () => stopAll();
    },
  });

  /* ================= Screen flash ================= */
  register({
    id: 'flash', name: 'Screen flash', desc: 'Full-screen signals, strobes and colours', cat: 'cam', icon: 'swatch',
    keywords: 'screen light strobe hazard signal turn arrow red blue police colour cycle party emergency visible',
    how: {
      steps: ['Pick a pattern, such as Hazard, Red and blue, or Colour cycle.', 'Set the speed. Slower is gentler on the eyes.', 'Tap Start flashing. Tap the screen to stop.'],
      tip: 'Use it to be seen at night, on the road or in a crowd. It does not replace a real warning light. Fast strobes can trigger seizures in people who are sensitive to flashing light, so keep it away from faces.',
    },
    render(root) {
      let pat = kv.flashPat || 'hazard', ms = kv.flashMs || 400, timer = null, rel = null;
      const P = {
        left: ['Left signal', '#111', [['#111', '⬅', '#ff9f1a'], ['#111', '', '#111']]], right: ['Right signal', '#111', [['#111', '➡', '#ff9f1a'], ['#111', '', '#111']]],
        parking: ['Parking', '#1558b8', [['#1558b8', 'P', '#fff'], ['#0a2f66', 'P', '#9bb8e8']]], red: ['Red', '#f01040', [['#f01040', '', ''], ['#2a0008', '', '']]],
        orange: ['Orange', '#ff7000', [['#ff7000', '', ''], ['#2a1200', '', '']]], green: ['Green', '#00e070', [['#00e070', '', ''], ['#002a14', '', '']]], blue: ['Blue', '#2850ff', [['#2850ff', '', ''], ['#060a2a', '', '']]],
        rb: ['Red and blue', '#f01040', [['#f01040', '', ''], ['#2850ff', '', '']]], fast: ['Fast strobe', '#fff', [['#fff', '', ''], ['#000', '', '']], 0.25], slow: ['Slow strobe', '#fff', [['#fff', '', ''], ['#000', '', '']]],
        hazard: ['Hazard', '#111', [['#111', '⬌', '#ff9f1a'], ['#111', '', '#111']]], cycle: ['Colour cycle', '#f01040', [['#f01040', '', ''], ['#ff7000', '', ''], ['#ffd400', '', ''], ['#00e070', '', ''], ['#2850ff', '', ''], ['#a040ff', '', '']]],
      };
      const ov = h('div', { class: 'flash-ov hidden', role: 'button', tabindex: 0, 'aria-label': 'Stop flashing' }, h('span', { class: 'flash-sym' }), h('span', { class: 'flash-hint' }, 'Tap to stop'));
      const sym = ov.querySelector('.flash-sym');
      function frameSet(p) {
        if (p === 'sos') { const u = ms / 2, fr = []; frames(toMorse('SOS'), u).forEach((f) => fr.push([f[0] ? '#fff' : '#000', f[1]])); return fr.map((f) => [f[0], '', '', f[1]]); }
        const d = P[p], k = d[3] || 1; return d[2].map((f) => [f[0], f[1], f[2], ms * k]);
      }
      const ARROW = { '⬅': '5,30 45,4 45,20 95,20 95,40 45,40 45,56', '➡': '95,30 55,4 55,20 5,20 5,40 55,40 55,56', '⬌': '2,30 30,4 30,20 70,20 70,4 98,30 70,56 70,40 30,40 30,56' };
      function setSym(t, color) {
        if (ARROW[t]) { sym.innerHTML = '<svg viewBox="0 0 100 60" style="width:96vw;height:64vh" aria-hidden="true"><polygon points="' + ARROW[t] + '" fill="' + color + '"/></svg>'; }
        else { sym.textContent = t; sym.style.color = color; }
      }
      async function start() {
        const fr = frameSet(pat); let i = 0; ov.classList.remove('hidden'); try { if (navigator.wakeLock) { const l = await navigator.wakeLock.request('screen'); rel = () => l.release().catch(() => {}); } } catch (e) { /* ignore */ }
        if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
        const go = () => { const f = fr[i % fr.length]; i++; ov.style.background = f[0]; setSym(f[1], f[2]); timer = setTimeout(go, f[3]); }; go();
      }
      function stop() { clearTimeout(timer); ov.classList.add('hidden'); if (rel) { rel(); rel = null; } if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
      ov.addEventListener('click', stop);
      const order = ['left', 'right', 'parking', 'red', 'orange', 'green', 'blue', 'rb', 'fast', 'slow', 'hazard', 'cycle', 'sos'];
      const chips = h('div', { class: 'chips' }, order.map((p) => { const b = h('button', { type: 'button', class: 'chip' + (p === pat ? ' on' : ''), onclick: () => { pat = p; kv.flashPat = p; ST.store.save(); chips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b)); } }, h('i', { class: 'dot', style: 'background:' + (p === 'sos' || p === 'fast' || p === 'slow' ? '#fff;box-shadow:inset 0 0 0 1.5px #888' : P[p][1]) }), p === 'sos' ? 'SOS' : P[p][0]); return b; }));
      const sl = h('input', { type: 'range', min: 100, max: 1000, step: 50, value: ms, 'aria-label': 'Speed' }), so = h('b', {}, ms + ' ms');
      sl.addEventListener('input', () => { ms = +sl.value; so.textContent = ms + ' ms'; kv.flashMs = ms; ST.store.save(); });
      const table = ref('When to use which', [['#ff9f1a', 'Left, right and hazard', 'cycling or walking at night'], ['#1558b8', 'Parking', 'show where you are parked'], ['#f01040', 'Red', 'be seen from behind'], ['#2850ff', 'Red and blue', 'attention in a crowd'], ['#fff', 'SOS', 'distress signal']], 'Rules about coloured flashing lights differ from place to place. Use them for fun or visibility on your own property or while walking, not on a vehicle.');
      root.append(h('div', { class: 'stack' }, h('div', { class: 'h2' }, 'Pattern'), chips, h('div', { class: 'slider wide' }, h('span', {}, 'Speed'), sl, so), btn('Start flashing', start), h('p', { class: 'hint' }, 'For being seen at night, on the road or in a crowd. It doesn’t replace a real warning light. Fast flashing can bother people who are sensitive to it.'), table), ov);
      return () => stop();
    },
  });

  /* ================= Mirror ================= */
  register({
    id: 'mirror', name: 'Mirror', desc: 'Front camera mirror with zoom and a ring light', cat: 'cam', icon: 'where',
    keywords: 'mirror selfie front camera face makeup check ring light',
    how: {
      steps: ['Tap Start camera. The front camera shows you the way a mirror does.', 'Use the zoom slider to look closer.', 'Tap Ring light to light your face with a bright white border, and Freeze to hold the picture.'],
      tip: 'Face a window or lamp for the truest colours. The ring light helps in the dark, and works best close up.',
    },
    render(root) {
      let zoom = 1, ring = false, frozen = false;
      const video = videoEl({ 'aria-label': 'Mirror view' }), view = h('div', { class: 'cam-wrap mirror' }, video), tag = h('div', { class: 'cam-tag' }, '1×'); view.append(tag);
      const run = runner({
        what: 'the camera', label: 'Start camera', intro: ['Use the front camera as a mirror', 'The picture is shown live on this phone and never saved or sent. You will be asked to allow the camera.'],
        async start() { const st = await camStream('user'); video.srcObject = st; await video.play().catch(() => {}); return () => { st.getTracks().forEach((x) => x.stop()); video.srcObject = null; }; },
      });
      const z = h('input', { type: 'range', min: 1, max: 4, step: 0.1, value: 1, 'aria-label': 'Zoom' }), zo = h('b', {}, '1×');
      z.addEventListener('input', () => { zoom = +z.value; video.style.transform = 'scaleX(-1) scale(' + zoom + ')'; zo.textContent = tag.textContent = f1(zoom, 1).replace('.0', '') + '×'; });
      const exitRing = h('button', { type: 'button', class: 'btn ring-exit', onclick: () => rb.click() }, 'Ring light off');
      view.append(exitRing);
      const rb = btn('Ring light', () => { ring = !ring; view.classList.toggle('ring-on', ring); rb.textContent = ring ? 'Ring light off' : 'Ring light'; }, 'ghost');
      const fz = btn('Freeze', () => { frozen = !frozen; if (frozen) video.pause(); else video.play(); fz.textContent = frozen ? 'Unfreeze' : 'Freeze'; }, 'ghost');
      const table = ref('Lighting tips', [[null, 'Face a window', 'soft, even daylight'], [null, 'Light behind you', 'makes your face dark'], [null, 'Ring light', 'adds soft white light at close range'], [null, 'Overhead light', 'casts shadows under the eyes']], 'The picture is flipped like a mirror, so left and right match what you are used to seeing.');
      root.append(h('div', { class: 'stack' }, run.el, view, h('div', { class: 'slider wide' }, h('span', {}, 'Zoom'), z, zo), h('div', { class: 'btns' }, rb, fz), table));
      return () => run.stop();
    },
  });

  /* ================= Light check ================= */
  const LUX = [[1, 'Dark', 'under 1 lx'], [20, 'Very dim', '1 to 20 lx'], [100, 'Dim room', '20 to 100 lx'], [300, 'Living room', '100 to 300 lx'], [750, 'Office or classroom', '300 to 750 lx'], [2000, 'Bright indoors', '750 to 2,000 lx'], [10000, 'Overcast daylight', '2,000 to 10,000 lx'], [30000, 'Daylight', '10,000 to 30,000 lx'], [1e12, 'Direct sunlight', '30,000 lx and more']];
  register({
    id: 'light', name: 'Light check', desc: 'How bright it is, from the light sensor or camera', cat: 'cam', icon: 'bolt',
    keywords: 'lux light meter brightness illuminance lamp reading light room',
    how: {
      steps: ['Tap Start. If your phone shares its light sensor with web pages you get a real lux reading. Otherwise the camera gives a relative brightness.', 'Point the top of the screen, or the camera, at the light. Keep your finger off the sensor.', 'Use Min and Max to compare two spots in a room.'],
      tip: 'Most browsers do not share the light sensor, so the camera estimate is for comparing places, not an exact lux number. Reading comfortably needs about 300 to 500 lx.',
    },
    render(root) {
      let mn = Infinity, mx = -Infinity, sum = 0, n = 0, real = false, hist = [];
      const cv = canvas(110), big = h('div', { class: 'big-read' }, '—'), meanLg = meanEl(), box = h('div', { class: 'card hidden' });
      cv.classList.add('hidden');
      const table = ref('Typical light levels', LUX.map((l) => [null, l[1], l[2]]), 'Lux (lx) measures how much light lands on a surface. Eyes need more light to read small print and less to watch a screen.');
      const set = (lux, rel) => {
        mn = Math.min(mn, lux); mx = Math.max(mx, lux); sum += lux; n++; hist.push(Math.log10(lux + 1)); if (hist.length > 120) hist.shift();
        const i = LUX.findIndex((l) => lux < l[0]); table.mark(i); box.classList.remove('hidden'); cv.classList.remove('hidden');
        big.textContent = real ? Math.round(lux).toLocaleString() + ' lx' : Math.round(rel) + ' / 100';
        meanLg.textContent = (real ? LUX[i][1] : ['Very dark', 'Dim', 'Moderate', 'Bright', 'Very bright'][Math.min(4, Math.floor(rel / 20))]) + (real && lux >= 300 && lux < 1000 ? '. Good for reading.' : real && lux < 100 ? '. Too dim for reading.' : '.');
        trace(cv, hist, 0, 5, css('--ink'));
        const f = (v) => (real ? Math.round(v).toLocaleString() + ' lx' : Math.round(v) + ' / 100');
        box.replaceChildren(rows(null, [['Lowest', f(mn)], ['Highest', f(mx)], ['Average', f(sum / n)], ['Source', real ? 'Light sensor' : 'Camera, relative']]));
      };
      const video = videoEl({ class: 'cam hidden' }); const c2 = document.createElement('canvas'); c2.width = 16; c2.height = 16; const cx = c2.getContext('2d', { willReadFrequently: true });
      const run = runner({
        what: 'the light sensor or camera', label: 'Start light check', intro: ['Check how bright it is', 'Uses the light sensor if your phone shares it, otherwise the camera, only while this screen is open. Nothing is recorded or sent.'],
        async start(api) {
          if ('AmbientLightSensor' in window) {
            try { const s = new AmbientLightSensor({ frequency: 5 }); await new Promise((res, rej) => { s.addEventListener('reading', function f() { s.removeEventListener('reading', f); res(); }); s.addEventListener('error', (e) => rej(e.error)); s.start(); setTimeout(() => rej(new Error('none')), 2500); }); real = true; s.addEventListener('reading', () => set(Math.max(0.01, s.illuminance))); return () => { try { s.stop(); } catch (e) { /* ignore */ } }; } catch (e) { real = false; }
          }
          const st = await camStream('environment'); video.srcObject = st; await video.play().catch(() => {}); api.say('Using the camera for a relative brightness. Point it at the light.');
          const iv = setInterval(() => { if (!video.videoWidth) return; cx.drawImage(video, 0, 0, 16, 16); const d = cx.getImageData(0, 0, 16, 16).data; let l = 0; for (let i = 0; i < d.length; i += 4) l += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; l /= d.length / 4; set(l, (l / 255) * 100); }, 400);
          return () => { clearInterval(iv); st.getTracks().forEach((x) => x.stop()); video.srcObject = null; };
        },
      });
      const reset = btn('Reset', () => { mn = Infinity; mx = -Infinity; sum = 0; n = 0; hist = []; }, 'ghost');
      root.append(h('div', { class: 'stack' }, run.el, big, meanLg, cv, box, reset, table));
      const ro = new ResizeObserver(() => hist.length && trace(cv, hist, 0, 5, css('--ink'))); ro.observe(cv);
      return () => { run.stop(); ro.disconnect(); };
    },
  });

  /* ================= Altitude ================= */
  const PLACES = [[-430, 'The Dead Sea shore, the lowest dry land', '−430 m'], [0, 'Sea level', '0 m'], [10, 'Central London', '≈ 10 m'], [220, 'Eiffel Tower’s top is about this above the ground', '≈ 330 m'], [1609, 'Denver, “the mile-high city”', '1,609 m'], [2240, 'Mexico City', '2,240 m'], [3650, 'Leh, in Ladakh', '3,650 m'], [5364, 'Everest base camp', '5,364 m'], [8849, 'Top of Mount Everest', '8,849 m'], [10600, 'A passenger jet cruising', '≈ 10,600 m']];
  register({
    id: 'altitude', name: 'Altitude', desc: 'Height above sea level from GPS, with climb and descent', cat: 'where', icon: 'speed',
    keywords: 'elevation height above sea level gps climb ascent descent hill mountain altimeter',
    how: {
      steps: ['Tap Start and allow location. Wait until the accuracy number gets small.', 'Read your height above sea level. Ascent and descent add up as you climb and go down.', 'If you know your true height, type it in Calibrate and tap Apply to correct small errors.'],
      tip: 'Browsers cannot read a phone’s air-pressure sensor, so this uses GPS height, which is less exact than position. Expect about ±10 to ±30 m, and it improves in open sky.',
    },
    render(root) {
      let off = kv.altOff || 0, cur = null, last = null, up = 0, down = 0, acc = null, min = Infinity, max = -Infinity;
      const big = h('div', { class: 'big-read' }, '—'), meanA = meanEl(), box = h('div', { class: 'card hidden' });
      const table = ref('How high is that?', PLACES.map((p) => [null, p[1], p[2]]), 'Heights are rounded. Air gets thinner as you climb: at about 2,500 m some people feel breathless or tired, and above 3,500 m altitude sickness becomes more likely.');
      const paint = () => {
        if (cur == null) return;
        const a = cur + off; box.classList.remove('hidden'); big.textContent = Math.round(a).toLocaleString() + ' m'; let bi = 0; PLACES.forEach((p, i) => { if (Math.abs(a - p[0]) < Math.abs(a - PLACES[bi][0])) bi = i; }); table.mark(bi);
        meanA.textContent = 'About ' + Math.round(a * 3.281).toLocaleString() + ' ft. Closest comparison: ' + PLACES[bi][1] + '.';
        box.replaceChildren(rows(null, [['In feet', Math.round(a * 3.281).toLocaleString() + ' ft'], ['Vertical accuracy', acc != null ? '±' + Math.round(acc) + ' m, ' + (acc <= 10 ? 'good' : acc <= 30 ? 'fair' : 'rough') : 'not reported'], ['Climbed', Math.round(up) + ' m'], ['Descended', Math.round(down) + ' m'], ['Lowest', f1(min + off, 0) + ' m'], ['Highest', f1(max + off, 0) + ' m']]));
      };
      const run = runner({
        what: 'your location', label: 'Start altitude', intro: ['Find your height above sea level', 'Uses GPS while this screen is open. Your position stays on this phone. You will be asked to allow location.'],
        async start(api) {
          return geo(api, (p) => {
            const c = p.coords; if (c.altitude == null) { api.say('This phone did not report a height. Try outdoors.', true); return; }
            cur = c.altitude; acc = c.altitudeAccuracy; min = Math.min(min, cur); max = Math.max(max, cur);
            if (last == null) last = cur; else if (Math.abs(cur - last) >= 3) { if (cur > last) up += cur - last; else down += last - cur; last = cur; }
            paint();
          });
        },
      });
      const ref2 = ST.input({ type: 'number', placeholder: 'e.g. 320' });
      const apply = btn('Apply', () => { const v = parseFloat(ref2.value); if (!Number.isFinite(v)) return ST.toast('Type your true height in metres'); if (cur == null) return ST.toast('Start first'); off = v - cur; kv.altOff = off; ST.store.save(); paint(); ST.toast('Calibrated'); }, 'ghost sm');
      const reset = btn('Reset climb and descent', () => { up = 0; down = 0; last = cur; min = max = cur == null ? Infinity : cur; paint(); }, 'ghost');
      root.append(h('div', { class: 'stack' }, run.el, big, meanA, box, reset, table, h('div', { class: 'card' }, h('div', { class: 'h2' }, 'Calibrate'), field('My true height (m)', ref2), apply)));
      return () => run.stop();
    },
  });
})();
