/* Small Tools - first-open guidance: privacy promise, then "put it on your home screen".
   Flow and wording adapted from the Gym Tracker app. */
(function () {
  'use strict';
  const { h, icon, store } = ST;

  /* ---------- install detection ---------- */
  let deferred = null; // Android Chrome's install prompt, kept so a button can trigger it
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
  window.addEventListener('appinstalled', () => { deferred = null; });

  const standalone = () =>
    (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  function guessPhone() {
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1)) return 'iphone';
    if (/Android/.test(ua)) return 'android';
    return null;
  }
  const iosNotSafari = () => /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|YaBrowser/.test(navigator.userAgent);
  ST.install = { standalone, hasPrompt: () => !!deferred };

  /* ---------- privacy ---------- */
  const PRIVACY_VERSION = 2; // bump when the wording changes in a way people should read again
  ST.privacyAccepted = () => (store.data.privacyV || 0) >= PRIVACY_VERSION;

  const know = (lead, text) => h('li', {}, h('b', {}, lead), h('span', {}, text));
  const privacyNodes = () => [
    h('h2', {}, 'Your data stays on your phone'),
    h('p', {}, 'Small Tools runs on your phone. What you type, and what the sensor tools read from your camera, microphone, motion and location, stays on this phone. Nothing is recorded, saved or sent to anyone, including the person who made the app. There are no accounts, no tracking and no ads.'),
    h('h3', {}, 'Good to know'),
    h('ul', { class: 'know' },
      know('Works offline', 'After your first visit the app opens without internet, and it makes no network requests while you use it.'),
      know('Sensors ask first', 'Your phone asks permission before the camera, microphone or location is used, and only when you open a tool that needs it. You can say no and the other tools still work. Sensors switch off when you leave the tool.'),
      know('Saved on this phone', 'Pins, your counter, calculator history and theme are kept in this browser only. Clearing browser data or uninstalling the app erases them.'),
      know('The website', 'The app files come from a website (GitHub Pages). It can see that your phone downloaded the app, but never what you type or calculate.'),
      know('Passwords and hashes', 'They are made on your phone and are never stored or sent.'),
      know('Camera and microphone', 'The picture and sound are processed live on your phone and are never kept or uploaded.'),
      know('Some tools may not work', 'This is a web app, not an installed phone app. A tool that needs a sensor your phone does not have (for example a compass, barometer, light sensor or flash), or a browser that blocks it, will say so or show nothing. Results are estimates, not certified instruments.'),
      know('Copy buttons', 'They put text on your clipboard only when you tap them.')),
  ];

  /* ---------- the gate (full-screen, above everything) ---------- */
  function openGate(render) {
    closeGate();
    const gate = h('div', { class: 'gate', role: 'dialog', 'aria-modal': 'true' });
    document.getElementById('app').append(gate);
    const api = { set(nodes, label) { gate.setAttribute('aria-label', label); gate.replaceChildren(h('div', { class: 'gate-body' }, nodes)); gate.scrollTop = 0; }, close: closeGate };
    render(api);
  }
  function closeGate() { document.querySelectorAll('.gate').forEach((g) => g.remove()); }

  const mark = (name) => h('div', { class: 'mark', style: 'width:52px;height:52px' }, icon(name, 30));

  function privacyStep(g, onDone, acceptRequired) {
    g.set([mark('shield'), ...privacyNodes(),
      h('button', { type: 'button', class: 'btn block', onclick: () => {
        if (acceptRequired) { store.data.privacyV = PRIVACY_VERSION; store.save(); }
        onDone();
      } }, acceptRequired ? 'I understand' : 'Close')], 'Your data stays on your phone');
  }

  function installStep(g, onDone) {
    let phone = guessPhone();
    const guessed = phone !== null;
    const done = () => { store.data.installAsked = 1; store.save(); onDone(); };

    function chooser() {
      const nodes = [mark('phone'), h('h2', {}, 'Keep it on your home screen')];
      if (phone === null) {
        nodes.push(h('p', {}, 'Which phone do you use? You will see the right steps.'),
          h('div', { class: 'btns' },
            h('button', { type: 'button', class: 'btn ghost', onclick: () => { phone = 'android'; chooser(); } }, 'Android'),
            h('button', { type: 'button', class: 'btn ghost', onclick: () => { phone = 'iphone'; chooser(); } }, 'iPhone'),
            h('button', { type: 'button', class: 'btn ghost', onclick: () => { phone = 'other'; chooser(); } }, 'Computer')));
      } else {
        nodes.push(h('p', {}, phone === 'other'
          ? 'You can use the app right here in your browser. On a phone, open this link there to add it to the home screen.'
          : 'Add it to your home screen to open it like a normal app: full screen and faster. It works offline and your data stays on this phone.'));
        const btns = [];
        if (phone !== 'other') btns.push(h('button', { type: 'button', class: 'btn', onclick: addNow }, 'Add to home screen'));
        btns.push(h('button', { type: 'button', class: 'btn ghost', onclick: done }, phone === 'other' ? 'Continue' : 'Continue in the browser'));
        nodes.push(h('div', { class: 'btns' }, btns));
        if (guessed) nodes.push(h('p', { class: 'note' }, `Not on ${phone === 'android' ? 'Android' : phone === 'iphone' ? 'an iPhone' : 'this device'}? `,
          h('button', { type: 'button', class: 'linkish', onclick: () => { phone = null; chooser(); } }, 'Change')));
      }
      g.set(nodes, 'Add to home screen');
    }
    async function addNow() {
      if (phone === 'android' && deferred) {
        const e = deferred; deferred = null;
        try { await e.prompt(); } catch (err) { /* closed or refused */ }
        return done();
      }
      steps();
    }
    function steps() {
      const share = icon('share', 18); share.style.verticalAlign = '-3px';
      const li = (...k) => h('li', {}, ...k);
      const list = phone === 'iphone'
        ? h('ol', { class: 'steps' },
          li('Tap the Share button at the bottom of Safari (a square with an arrow) ', share, '. If you do not see it, tap the three dots first.'),
          li('Scroll down and tap ', h('b', {}, 'Add to Home Screen'), '.'),
          li('Tap ', h('b', {}, 'Add'), ' at the top right.'),
          li('Open the app from your home screen from now on.'))
        : h('ol', { class: 'steps' },
          li('In Chrome, tap the three dots at the top right.'),
          li('Tap ', h('b', {}, 'Install app'), ' or ', h('b', {}, 'Add to Home screen'), '.'),
          li('Tap ', h('b', {}, 'Install'), ' (or ', h('b', {}, 'Add'), ').'),
          li('Open the app from your home screen from now on.'));
      g.set([mark('phone'), h('h2', {}, phone === 'iphone' ? 'Add it on iPhone' : 'Add it on Android'),
        phone === 'iphone' && iosNotSafari() ? h('p', { class: 'warn' }, 'Open this link in Safari first. Other browsers on iPhone cannot add it reliably.') : null,
        list,
        h('div', { class: 'btns' },
          h('button', { type: 'button', class: 'btn', onclick: done }, 'Done'),
          h('button', { type: 'button', class: 'btn ghost', onclick: chooser }, 'Back'))], 'Add to home screen');
    }
    chooser();
  }

  /* ---------- entry points ---------- */
  // First open: privacy (must accept), then install help unless already installed or already shown.
  ST.showWelcome = () => {
    const needPrivacy = !ST.privacyAccepted();
    const needInstall = !standalone() && !store.data.installAsked;
    if (!needPrivacy && !needInstall) return;
    openGate((g) => {
      const toInstall = () => (needInstall ? installStep(g, closeGate) : closeGate());
      if (needPrivacy) privacyStep(g, toInstall, true); else toInstall();
    });
  };
  ST.showInstall = () => openGate((g) => installStep(g, closeGate));
  ST.showPrivacy = () => openGate((g) => privacyStep(g, closeGate, false));
})();
