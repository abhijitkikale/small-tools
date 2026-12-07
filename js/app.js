/* Small Tools - app shell: router, Tools / Pinned / More tabs, tool screen, how-to sheet, offline worker */
(function () {
  'use strict';
  const { h, icon, store, cats, catOrder } = ST;
  const view = document.getElementById('view');
  const tabbar = document.getElementById('tabbar');
  const host = document.getElementById('sheet-host');
  let cleanup = null;
  let filter = 'all'; // remembered while the app is open

  ST.applyTheme(store.data.theme || 'auto');

  const matches = (q) => {
    q = q.toLowerCase();
    return ST.tools.filter((t) => (t.name + ' ' + (t.desc || '') + ' ' + (t.keywords || '') + ' ' + cats[t.cat].name).toLowerCase().includes(q));
  };

  const toolRow = (t) =>
    h('li', {}, h('a', { class: 'tool-row', href: '#/tool/' + t.id },
      h('span', { class: 'glyph' }, icon(t.icon, 30)),
      h('span', { class: 'tn' }, h('b', {}, t.name), h('small', {}, t.desc || '')),
      h('span', { class: 'go' }, icon('chevron', 20))));
  const toolList = (list) => h('ul', { class: 'tools' }, list.map(toolRow));

  /* ---------- Tools (home) ---------- */
  function home() {
    const body = h('div');
    let q = '';
    const inp = h('input', { type: 'search', placeholder: `Search ${ST.tools.length} tools`, 'aria-label': 'Search tools', autocomplete: 'off' });
    const searchbar = h('div', { class: 'searchbar hidden' }, icon('search', 22), inp);
    const searchBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Search tools', onclick: () => {
      searchbar.classList.toggle('hidden');
      if (!searchbar.classList.contains('hidden')) inp.focus(); else { inp.value = ''; q = ''; paint(); }
    } }, icon('search', 24));
    const opts = [['all', 'All'], ...catOrder.map((c) => [c, cats[c].name])];
    const tapeBtns = opts.map(([v, l]) => h('button', { type: 'button', onclick: () => { filter = v; paint(); } }, l));
    const tape = h('div', { class: 'tape', role: 'group', 'aria-label': 'Tool categories' }, h('div', { class: 'tape-scroll' }, tapeBtns), h('div', { class: 'ticks' }));

    function paint() {
      tapeBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(opts[i][0] === filter)));
      tape.classList.toggle('hidden', !!q);
      if (q) {
        const m = matches(q);
        body.replaceChildren(m.length ? toolList(m) : h('p', { class: 'empty', style: 'margin-top:18px' }, `No tool matches “${q}”. Try a shorter word.`));
        return;
      }
      const favs = store.data.fav.map((id) => ST.byId[id]).filter(Boolean);
      const parts = [];
      if (filter === 'all') {
        if (favs.length) parts.push(h('div', { class: 'h2' }, 'Pinned'), h('div', { class: 'pinned' }, favs.map((t) =>
          h('a', { class: 'block', href: '#/tool/' + t.id }, icon(t.icon, 28), h('b', {}, t.name)))));
        const last = ST.byId[store.data.recent[0]];
        if (last) parts.push(h('p', { class: 'recent-line' }, 'Last used: ', h('a', { href: '#/tool/' + last.id }, last.name)));
        catOrder.forEach((c) => {
          const list = ST.tools.filter((t) => t.cat === c);
          if (list.length) parts.push(h('div', { class: 'group-h' }, cats[c].name), toolList(list));
        });
      } else parts.push(toolList(ST.tools.filter((t) => t.cat === filter)));
      body.replaceChildren(...parts);
    }
    inp.addEventListener('input', () => { q = inp.value.trim(); paint(); });
    const shareBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Share Small Tools', onclick: () => ST.shareApp() }, icon('share', 24));
    view.append(
      h('div', { class: 'wordmark' }, h('div', { class: 'mark' }, icon('ruler', 28)),
        h('div', {}, h('h1', {}, 'Small Tools'), h('p', {}, `${ST.tools.length} tools, all offline`)), shareBtn, searchBtn),
      searchbar, tape, body);
    paint();
  }

  /* ---------- Pinned ---------- */
  function pinnedTab() {
    const favs = store.data.fav.map((id) => ST.byId[id]).filter(Boolean);
    view.append(h('div', { class: 'page-title' }, 'Pinned'),
      favs.length
        ? [h('p', { class: 'lede' }, 'Your quick-access tools. Open one and tap the pin to remove it.'), toolList(favs)]
        : h('p', { class: 'lede' }, 'Nothing pinned yet. Open a tool and tap the pin at the top to keep it here.'));
  }

  /* ---------- More ---------- */
  function moreTab() {
    const row = (title, sub, fn) => h('button', { type: 'button', onclick: fn }, h('span', {}, title, h('small', {}, sub)));
    view.append(h('div', { class: 'page-title' }, 'More'),
      h('div', { class: 'h2' }, 'Appearance'),
      ST.seg([['auto', 'Match phone'], ['light', 'Light'], ['dark', 'Dark']], store.data.theme || 'auto', (v) => { store.data.theme = v; store.save(); ST.applyTheme(v); }),
      h('div', { class: 'h2' }, 'Currency'),
      (() => { const sel = ST.select(ST.currencies.map((c) => [c[0], c[0] + ' · ' + c[2]]), ST.currencyCode()); sel.addEventListener('change', () => { ST.setCurrency(sel.value); ST.toast('Currency set to ' + sel.value); }); return h('div', { class: 'stack' }, sel, h('p', { class: 'note', style: 'margin:0' }, 'Used by the money tools: loan, savings, tax, tips, prices.')); })(),
      h('div', { class: 'h2' }, 'Saved results'),
      h('div', { class: 'list' }, row('Saved results', ST.saved().length ? ST.saved().length + ' saved from the Save buttons' : 'Nothing saved yet. Tap Save under a result.', () => openSaved())),
      h('div', { class: 'h2' }, 'Data on this phone'),
      h('div', { class: 'list' },
        row('Show tool guides again', 'The how-to sheet opens the next time you open each tool', () => { store.data.seen = {}; store.save(); ST.toast('Guides will show again'); }),
        row('Clear last used', 'Removes the “Last used” shortcut', () => { store.data.recent = []; store.save(); ST.toast('Cleared'); }),
        row('Unpin all tools', 'Empties Pinned', () => { store.data.fav = []; store.save(); ST.toast('All unpinned'); }),
        row('Erase everything', 'Pins, counter, theme and guides. This cannot be undone.', () => { if (confirm('Erase all Small Tools data on this phone?')) { localStorage.removeItem('smalltools.v1'); location.reload(); } })),
      h('div', { class: 'h2' }, 'App'),
      h('div', { class: 'list' },
        row('Add to home screen', ST.install.standalone() ? 'Already installed on this phone' : 'Open it like a normal app, even offline', () => ST.showInstall()),
        row('Share Small Tools', 'Help someone else find a free, ad-free app', () => ST.shareApp()),
        row('Privacy and disclaimer', 'How your data stays on this phone, and what may not work', () => ST.showPrivacy())),
      h('p', { class: 'note', style: 'margin-top:18px' }, `Small Tools 1.0.0. ${ST.tools.length} tools. No account, no ads, no tracking, and no data leaves this phone.`));
  }

  /* ---------- Share the app ---------- */
  ST.shareApp = () => {
    const url = location.origin + location.pathname;
    const text = 'Small Tools: calculators, converters and phone sensor tools in one free app. No ads, no account, works offline.';
    const go = async () => {
      if (navigator.share) { try { await navigator.share({ title: 'Small Tools', text, url }); } catch (e) { /* cancelled */ } }
      else ST.copy(text + ' ' + url);
    };
    ST.sheet('Share Small Tools', h('div', { class: 'stack' },
      h('p', { class: 'lede', style: 'margin:0' }, 'If Small Tools helps you, share it so it can help someone else too.'),
      h('p', { class: 'note', style: 'margin:0' }, 'Together we can build a world of apps that are free, with no ads and no catch.'),
      h('button', { type: 'button', class: 'btn block', onclick: go }, navigator.share ? 'Share the app' : 'Copy the link'),
      navigator.share ? h('button', { type: 'button', class: 'btn ghost block', onclick: () => ST.copy(url) }, 'Copy the link') : null));
  };

  function openSaved() {
    const body = h('div', { class: 'stack' });
    const paint = () => {
      const list = ST.saved();
      body.replaceChildren(...(list.length ? list.map((s, i) => h('div', { class: 'card' }, h('b', {}, s.tool), h('p', { class: 'note', style: 'margin:4px 0 8px' }, new Date(s.at).toLocaleString()), h('p', { style: 'margin:0 0 10px' }, s.text),
        h('div', { class: 'btns' }, h('button', { type: 'button', class: 'btn ghost sm', onclick: () => ST.copy(s.text) }, 'Copy'), h('button', { type: 'button', class: 'btn ghost sm', onclick: () => { list.splice(i, 1); store.save(); paint(); } }, 'Delete')))) : [h('p', { class: 'empty' }, 'Nothing saved yet.')]));
    };
    paint(); ST.sheet('Saved results', body);
  }

  /* ---------- Tool screen + how-to sheet ---------- */
  function toolScreen(id) {
    const t = ST.byId[id];
    if (!t) { location.hash = '#/'; return; }
    store.pushRecent(id);
    const pin = h('button', { type: 'button', class: 'icon-btn' }, icon('pin', 24));
    const paintPin = () => {
      const on = store.isFav(id);
      pin.classList.toggle('on', on);
      pin.setAttribute('aria-pressed', String(on));
      pin.setAttribute('aria-label', on ? 'Unpin tool' : 'Pin tool');
    };
    pin.addEventListener('click', () => { ST.toast(store.toggleFav(id) ? 'Pinned' : 'Unpinned'); paintPin(); });
    paintPin();
    const top = h('header', { class: 'topbar' },
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Back', onclick: () => (history.length > 1 ? history.back() : (location.hash = '#/')) }, icon('back', 26)),
      h('div', { class: 'tb-title' }, t.name), pin,
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'How to use ' + t.name, onclick: () => openHow(t) }, icon('help', 24)));
    const body = h('div', { class: 'tool-body' });
    view.append(top, body);
    const c = t.render(body);
    if (typeof c === 'function') cleanup = c;
    if (!store.data.seen[id]) { store.data.seen[id] = 1; store.save(); openHow(t); }
  }

  function closeSheet() { host.replaceChildren(); document.removeEventListener('keydown', onEsc); }
  function onEsc(e) { if (e.key === 'Escape') closeSheet(); }
  function openHow(t) {
    closeSheet();
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'How to use ' + t.name },
      h('div', { class: 'grab' }),
      h('div', { class: 'sh-head' }, h('span', { class: 'glyph' }, icon(t.icon, 34)), h('h2', {}, t.name),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: closeSheet }, icon('close', 24))),
      h('p', { class: 'sh-desc' }, t.desc || ''),
      h('ol', { class: 'steps' }, t.how.steps.map((s) => h('li', {}, s))),
      t.how.tip ? h('div', { class: 'tip' }, h('b', {}, 'Good to know'), h('p', {}, t.how.tip)) : null,
      h('button', { type: 'button', class: 'btn block', onclick: closeSheet }, 'Start'));
    host.append(h('div', { class: 'backdrop', onclick: closeSheet }), sheet);
    document.addEventListener('keydown', onEsc);
  }

  /* ---------- Tab bar + router ---------- */
  const tabs = [['tools', '#/', 'toolbox', 'Tools'], ['pinned', '#/pinned', 'pin', 'Pinned'], ['more', '#/more', 'sliders', 'More']];
  tabbar.append(...tabs.map(([r, href, ic, label]) => h('a', { href, 'data-r': r }, icon(ic, 24), label)));

  function route() {
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
    closeSheet();
    const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
    const isTool = name === 'tool';
    tabbar.classList.toggle('hidden', isTool);
    [...tabbar.children].forEach((a) => a.classList.toggle('on', a.dataset.r === (name || 'tools')));
    view.replaceChildren();
    view.scrollTop = 0;
    if (isTool) toolScreen(arg);
    else if (name === 'pinned') pinnedTab();
    else if (name === 'more') moreTab();
    else home();
  }
  window.addEventListener('hashchange', route);
  route();
  ST.showWelcome(); // first open: privacy promise, then how to add to the home screen

  /* ---------- Offline: cache the app files after the first visit ---------- */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloading) { reloading = true; location.reload(); } });
    // A new version waits until the person taps Update, like the gym app: nothing changes under them mid-use.
    const offer = (reg) => {
      if (!reg.waiting || !navigator.serviceWorker.controller || document.getElementById('update-bar')) return;
      const bar = h('div', { id: 'update-bar', class: 'update-bar', role: 'status' }, h('span', {}, 'A new version is ready.'),
        h('button', { type: 'button', class: 'btn sm', onclick: () => reg.waiting && reg.waiting.postMessage('SKIP_WAITING') }, 'Update'),
        h('button', { type: 'button', class: 'btn ghost sm', onclick: () => bar.remove() }, 'Later'));
      document.body.append(bar);
    };
    navigator.serviceWorker.register('sw.js').then((reg) => {
      offer(reg);
      reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') offer(reg); }); });
      const check = () => reg.update().then(() => offer(reg)).catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 60 * 60 * 1000);
    }).catch(() => { /* offline mode is optional */ });
  }
})();
