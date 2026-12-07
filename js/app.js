/* Small Tools - app shell: router, home, tools, saved, settings, tool screen, "how to use" sheet */
(function () {
  'use strict';
  const { h, icon, store, cats, catOrder } = ST;
  const view = document.getElementById('view');
  const tabbar = document.getElementById('tabbar');
  const host = document.getElementById('sheet-host');
  let cleanup = null;

  const catStyle = (t) => `--tbg:${cats[t.cat].bg};--tfg:${cats[t.cat].fg}`;
  const tile = (t) =>
    h('a', { class: 'tile', href: '#/tool/' + t.id, style: catStyle(t) },
      h('span', { class: 'ico' }, icon(t.icon, 28)), h('span', {}, t.name));
  const matches = (q) => {
    q = q.toLowerCase();
    return ST.tools.filter((t) => (t.name + ' ' + (t.keywords || '') + ' ' + cats[t.cat].name).toLowerCase().includes(q));
  };

  /* A search box that swaps `main` for a results grid while there is a query */
  function searchable(main, placeholder) {
    const results = h('div', { class: 'hidden' });
    const inp = h('input', { type: 'search', placeholder, 'aria-label': 'Search tools', autocomplete: 'off' });
    inp.addEventListener('input', () => {
      const q = inp.value.trim();
      main.classList.toggle('hidden', !!q);
      results.classList.toggle('hidden', !q);
      if (!q) return;
      const m = matches(q);
      results.replaceChildren(m.length ? h('div', { class: 'grid3', style: 'margin-top:22px' }, m.map(tile)) : h('p', { class: 'empty', style: 'margin-top:22px' }, `No tools match “${q}”.`));
    });
    return [h('div', { class: 'search' }, icon('search', 22), inp), results, main];
  }

  /* ---------- Home ---------- */
  function home() {
    const quick = [['calculator', 'Calculate'], ['stopwatch', 'Stopwatch'], ['password', 'Password'], ['unit', 'Convert']]
      .map(([id, label]) => [ST.byId[id], label]).filter(([t]) => t);
    const favs = store.data.fav.map((id) => ST.byId[id]).filter(Boolean);
    const recent = store.data.recent.map((id) => ST.byId[id]).filter(Boolean).slice(0, 6);
    const main = h('div', {},
      h('div', { class: 'quick' }, quick.map(([t, label]) =>
        h('a', { class: 'q', href: '#/tool/' + t.id, style: catStyle(t) }, icon(t.icon, 26), label))),
      h('div', { class: 'h2' }, 'Favourites'),
      favs.length
        ? h('div', { class: 'hscroll' }, favs.map(tile))
        : h('p', { class: 'empty' }, 'Tap the star inside any tool to pin it here.'),
      recent.length ? [h('div', { class: 'h2' }, 'Recent'),
        h('div', { class: 'recent' }, recent.map((t) =>
          h('a', { href: '#/tool/' + t.id, style: catStyle(t) }, h('span', { class: 'dot' }, icon(t.icon, 20)), t.name)))] : null,
      h('div', { class: 'h2' }, 'All tools', h('a', { href: '#/tools' }, 'See all')),
      h('div', { class: 'grid3' }, ST.tools.slice(0, 6).map(tile)));
    view.append(
      h('div', { class: 'hdr' }, h('div', { class: 'logo' }, icon('tools', 30)),
        h('div', {}, h('h1', {}, 'Small Tools'), h('p', {}, 'Multipurpose kit'))),
      ...searchable(main, `Search ${ST.tools.length} tools`));
  }

  /* ---------- Tools tab ---------- */
  function toolsTab() {
    const main = h('div', {}, catOrder.map((c) => {
      const list = ST.tools.filter((t) => t.cat === c);
      return list.length ? [h('div', { class: 'cat-h' }, cats[c].name), h('div', { class: 'grid3' }, list.map(tile))] : null;
    }));
    view.append(h('div', { class: 'page-title' }, 'All tools'), ...searchable(main, `Search ${ST.tools.length} tools`));
  }

  /* ---------- Saved tab ---------- */
  function savedTab() {
    const favs = store.data.fav.map((id) => ST.byId[id]).filter(Boolean);
    view.append(h('div', { class: 'page-title' }, 'Saved'),
      favs.length ? h('div', { class: 'grid3' }, favs.map(tile))
        : h('div', { class: 'card' }, h('p', { class: 'empty' }, 'Nothing saved yet. Open a tool and tap the star in the top bar to save it here.')));
  }

  /* ---------- Settings tab ---------- */
  function settingsTab() {
    const row = (title, sub, fn) => h('button', { type: 'button', onclick: fn }, h('span', {}, title, h('small', {}, sub)));
    view.append(h('div', { class: 'page-title' }, 'Settings'),
      h('div', { class: 'list' },
        row('Show tool intros again', 'The “How to use” sheet opens the next time you open each tool', () => { store.data.seen = {}; store.save(); ST.toast('Intros reset'); }),
        row('Clear recent tools', 'Empties the Recent list on Home', () => { store.data.recent = []; store.save(); ST.toast('Recent cleared'); }),
        row('Clear saved tools', 'Removes every star', () => { store.data.fav = []; store.save(); ST.toast('Saved cleared'); }),
        row('Reset all data', 'Saved, recent, counter and intros', () => { if (confirm('Reset all Small Tools data on this device?')) { localStorage.removeItem('smalltools.v1'); location.reload(); } })),
      h('p', { class: 'note', style: 'margin-top:20px' },
        `Small Tools ${ST.tools.length} tools · version 0.1`, h('br'),
        'Everything runs on your device. No account, no ads, no tracking. Your saved tools and counter stay in this browser.'));
  }

  /* ---------- Tool screen + how-to sheet ---------- */
  function toolScreen(id) {
    const t = ST.byId[id];
    if (!t) { location.hash = '#/tools'; return; }
    store.pushRecent(id);
    const star = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Save tool' }, icon('star', 24));
    const paintStar = () => { star.classList.toggle('on', store.isFav(id)); star.setAttribute('aria-pressed', store.isFav(id)); };
    star.addEventListener('click', () => { ST.toast(store.toggleFav(id) ? 'Saved' : 'Removed from saved'); paintStar(); });
    paintStar();
    const top = h('header', { class: 'topbar' },
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Back', onclick: () => (history.length > 1 ? history.back() : (location.hash = '#/')) }, icon('back', 26)),
      h('div', { class: 'tb-title' }, t.name), star,
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'How to use', onclick: () => openHow(t) }, icon('help', 24)));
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
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'How to use ' + t.name, style: catStyle(t) },
      h('div', { class: 'grab' }),
      h('div', { class: 'sh-head' },
        h('span', { class: 'ico' }, icon(t.icon, 30)),
        h('div', {}, h('div', { class: 'kicker' }, 'How to use'), h('h2', {}, t.name)),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: closeSheet }, icon('close', 24))),
      h('ol', { class: 'steps' }, t.how.steps.map((s) => h('li', {}, s))),
      t.how.tip ? h('div', { class: 'tip' }, icon('bulb', 22), h('div', {}, h('b', {}, 'Tips'), h('p', {}, t.how.tip))) : null,
      h('button', { type: 'button', class: 'btn block', onclick: closeSheet }, 'Got it'));
    host.append(h('div', { class: 'backdrop', onclick: closeSheet }), sheet);
    document.addEventListener('keydown', onEsc);
  }

  /* ---------- Tab bar + router ---------- */
  const tabs = [['home', '#/', 'home', 'Home'], ['tools', '#/tools', 'grid', 'Tools'], ['saved', '#/saved', 'bookmark', 'Saved'], ['settings', '#/settings', 'sliders', 'Settings']];
  tabbar.append(...tabs.map(([r, href, ic, label]) =>
    h('a', { href, 'data-r': r }, h('span', { class: 'pill' }, icon(ic, 24)), label)));

  function route() {
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
    closeSheet();
    const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
    const isTool = name === 'tool';
    tabbar.classList.toggle('hidden', isTool);
    [...tabbar.children].forEach((a) => a.classList.toggle('on', a.dataset.r === (name || 'home')));
    view.replaceChildren();
    view.scrollTop = 0;
    if (isTool) toolScreen(arg);
    else if (name === 'tools') toolsTab();
    else if (name === 'saved') savedTab();
    else if (name === 'settings') settingsTab();
    else home();
  }
  window.addEventListener('hashchange', route);
  route();
})();
