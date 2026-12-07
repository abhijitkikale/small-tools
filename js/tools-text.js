/* Small Tools - text & security: Word Counter, Password Generator, Hash & Base64, Text Converter */
(function () {
  'use strict';
  const { h, fmt, field, seg, register, randInt, copy, toggle, btn } = ST;

  /* ---------- Word counter ---------- */
  register({
    id: 'words', desc: 'Words, characters and reading time', name: 'Word Counter', cat: 'text', icon: 'doc', keywords: 'characters sentences reading time count text',
    how: {
      steps: [
        'Type or paste your text into the box.',
        'Counts update instantly: words, characters, sentences and paragraphs.',
        'Reading and speaking time are estimated from the word count.',
      ],
      tip: 'Your text never leaves your device.',
    },
    render(root) {
      const ta = h('textarea', { class: 'inp', placeholder: 'Type or paste text here…', style: 'min-height:170px' });
      const stats = h('div', { class: 'stats' });
      const mins = (m) => (m < 1 ? Math.max(1, Math.round(m * 60)) + ' sec' : Math.floor(m) + ' min ' + Math.round((m % 1) * 60) + ' sec');
      function update() {
        const t = ta.value;
        const words = (t.trim().match(/\S+/g) || []).length;
        const sentences = (t.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).filter((s) => s.trim()).length;
        const paras = t.split(/\n\s*\n/).filter((s) => s.trim()).length;
        const cell = (v, l) => h('div', { class: 'stat' }, h('b', {}, v), h('span', {}, l));
        stats.replaceChildren(
          cell(fmt(words, 0), 'Words'), cell(fmt(t.length, 0), 'Characters'),
          cell(fmt(t.replace(/\s/g, '').length, 0), 'Characters (no spaces)'), cell(fmt(sentences, 0), 'Sentences'),
          cell(fmt(paras, 0), 'Paragraphs'), cell(words ? mins(words / 200) : '—', 'Reading time'),
          cell(words ? mins(words / 130) : '—', 'Speaking time'));
      }
      ta.addEventListener('input', update);
      root.append(ta, h('div', { class: 'btns' },
        btn('Paste', async () => { try { ta.value = await navigator.clipboard.readText(); update(); } catch (e) { ST.toast('Paste not allowed here'); } }, 'ghost'),
        btn('Clear', () => { ta.value = ''; update(); ta.focus(); }, 'ghost')), stats);
      update();
    },
  });

  /* ---------- Password generator ---------- */
  register({
    id: 'password', desc: 'Strong random passwords', name: 'Password Generator', cat: 'text', icon: 'key', keywords: 'random secure strong passphrase',
    how: {
      steps: [
        'Drag the slider to choose the length. Longer is stronger.',
        'Switch character types on or off.',
        'Tap Copy to use it, or Generate for a new one.',
      ],
      tip: 'Aim for 16 or more characters. Passwords are made on your device and are never stored or sent anywhere.',
    },
    render(root) {
      const sets = {
        upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower: 'abcdefghijklmnopqrstuvwxyz', digits: '0123456789', symbols: '!@#$%^&*()-_=+[]{};:,.?',
      };
      const opt = { upper: true, lower: true, digits: true, symbols: true, clear: false };
      let len = 16, pw = '';
      const out = h('div', { class: 'card mono', style: 'font-size:22px;word-break:break-all;text-align:center;min-height:84px;display:grid;place-items:center' });
      const lenLab = h('span', { class: 'field-l' }, '');
      const range = h('input', { type: 'range', min: 6, max: 64, value: len });
      const bar = h('i', {});
      const strengthLab = h('span', { class: 'field-l' }, '');
      function gen() {
        const strip = (s) => (opt.clear ? s.replace(/[O0Il1|]/g, '') : s);
        const act = Object.keys(sets).filter((k) => opt[k]).map((k) => strip(sets[k]));
        if (!act.length) { out.textContent = 'Pick at least one type'; bar.style.width = '0'; strengthLab.textContent = ''; pw = ''; return; }
        const pool = act.join('');
        const chars = act.map((s) => s[randInt(s.length)]);
        while (chars.length < len) chars.push(pool[randInt(pool.length)]);
        for (let i = chars.length - 1; i > 0; i--) { const j = randInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
        pw = chars.slice(0, len).join('');
        out.textContent = pw;
        const bits = len * Math.log2(pool.length);
        const lvl = bits < 40 ? ['Weak', 'var(--bad)', 25] : bits < 60 ? ['Fair', 'var(--tape)', 50] : bits < 80 ? ['Strong', 'var(--ok)', 75] : ['Very strong', 'var(--ok)', 100];
        bar.style.width = lvl[2] + '%'; bar.style.background = lvl[1];
        strengthLab.textContent = `Strength: ${lvl[0]} (~${Math.round(bits)} bits)`;
      }
      range.addEventListener('input', () => { len = +range.value; lenLab.textContent = 'Length: ' + len; gen(); });
      lenLab.textContent = 'Length: ' + len;
      const mk = (label, key) => toggle(label, opt[key], (v) => { opt[key] = v; gen(); });
      root.append(out, h('div', { class: 'btns' }, btn('Copy', () => pw && copy(pw)), btn('Generate', gen, 'ghost')),
        h('div', { class: 'stack' }, h('div', {}, lenLab, range), h('div', {}, strengthLab, h('div', { class: 'strength', style: 'margin-top:6px' }, bar))),
        h('div', { class: 'card' }, mk('Uppercase (A–Z)', 'upper'), mk('Lowercase (a–z)', 'lower'), mk('Numbers (0–9)', 'digits'), mk('Symbols (!@#…)', 'symbols'), mk('Avoid look-alikes (O 0 I l 1)', 'clear')));
      gen();
    },
  });

  /* ---------- Hash & Base64 ---------- */
  const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  function b64enc(s) {
    const bytes = new TextEncoder().encode(s);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function b64dec(s) {
    const bin = atob(s.replace(/\s+/g, ''));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }

  register({
    id: 'hash', desc: 'Base64 and SHA hashes', name: 'Hash & Base64', cat: 'text', icon: 'hash', keywords: 'sha256 sha1 sha512 encode decode checksum',
    how: {
      steps: [
        'Pick an operation: Base64 encode or decode, or a SHA hash.',
        'Type or paste your text.',
        'The result appears below. Tap Copy to use it.',
      ],
      tip: 'A hash is one-way: the same text always gives the same hash, but you cannot turn a hash back into text.',
    },
    render(root) {
      let mode = 'enc';
      const ta = h('textarea', { class: 'inp', placeholder: 'Type or paste text…', style: 'min-height:120px' });
      const out = h('div', { class: 'out-box mono' });
      const algo = { sha1: 'SHA-1', sha256: 'SHA-256', sha512: 'SHA-512' };
      let seq = 0;
      async function update() {
        const id = ++seq, t = ta.value;
        let res = '';
        try {
          if (mode === 'enc') res = b64enc(t);
          else if (mode === 'dec') res = t.trim() ? b64dec(t) : '';
          else if (!crypto.subtle) res = 'Hashing needs a secure (https or localhost) page.';
          else res = toHex(await crypto.subtle.digest(algo[mode], new TextEncoder().encode(t)));
        } catch (e) { res = 'That is not valid Base64.'; }
        if (id === seq) out.textContent = res;
      }
      ta.addEventListener('input', update);
      root.append(
        seg([['enc', 'Base64 ⇢'], ['dec', '⇠ Base64'], ['sha256', 'SHA-256'], ['sha1', 'SHA-1'], ['sha512', 'SHA-512']], mode, (m) => { mode = m; update(); }),
        field('Input', ta), field('Result', out), btn('Copy result', () => copy(out.textContent), 'ghost'));
      update();
    },
  });

  /* ---------- Text converter ---------- */
  const words = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').match(/[A-Za-z0-9]+/g) || [];
  const TF = [
    ['UPPERCASE', (s) => s.toUpperCase()],
    ['lowercase', (s) => s.toLowerCase()],
    ['Title Case', (s) => s.toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase())],
    ['Sentence case', (s) => s.toLowerCase().replace(/(^\s*|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase())],
    ['camelCase', (s) => words(s).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join('')],
    ['snake_case', (s) => words(s).map((w) => w.toLowerCase()).join('_')],
    ['kebab-case', (s) => words(s).map((w) => w.toLowerCase()).join('-')],
    ['Reverse', (s) => Array.from(s).reverse().join('')],
    ['Fix spaces', (s) => s.replace(/[ \t]+/g, ' ').replace(/^ +| +$/gm, '').trim()],
    ['Sort lines', (s) => s.split('\n').sort((a, b) => a.localeCompare(b)).join('\n')],
    ['Unique lines', (s) => [...new Set(s.split('\n'))].join('\n')],
  ];

  register({
    id: 'textconv', desc: 'UPPER, Title, camelCase, sort lines', name: 'Text Converter', cat: 'text', icon: 'aa', keywords: 'uppercase lowercase title case camel snake kebab reverse sort',
    how: {
      steps: [
        'Type or paste your text.',
        'Tap a style to convert it in place: UPPERCASE, Title Case, snake_case and more.',
        'Made a mistake? Tap Undo. Tap Copy when you are done.',
      ],
      tip: 'Sort lines and Unique lines are handy for cleaning lists.',
    },
    render(root) {
      const ta = h('textarea', { class: 'inp', placeholder: 'Type or paste text…', style: 'min-height:140px' });
      const hist = [];
      const apply = (fn) => { hist.push(ta.value); if (hist.length > 30) hist.shift(); ta.value = fn(ta.value); };
      root.append(ta,
        h('div', { class: 'chips' }, TF.map(([l, fn]) => h('button', { type: 'button', class: 'chip', onclick: () => apply(fn) }, l))),
        h('div', { class: 'btns' }, btn('Undo', () => { if (hist.length) ta.value = hist.pop(); }, 'ghost'), btn('Copy', () => copy(ta.value))));
    },
  });
})();
