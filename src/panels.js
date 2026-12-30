// The side panel: pick the fish, and pick what's in the tank. Choices are remembered in this browser.
(() => {
  const KEY = 'digital-fish-tank';
  const el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    for (const [k, v] of Object.entries(props.attrs || {})) e.setAttribute(k, v);
    e.append(...kids);
    return e;
  };

  const MIXES = {
    'Goldfish': { goldfish: 8 },
    'Community': { neon: 10, guppy: 5, platy: 3, dwarfgourami: 1, cory: 5, harlequin: 6, angelfish: 1 },
    'Soft and slow': { angelfish: 4, pearlgourami: 3, cardinal: 12, kuhli: 3 },
    'Empty': {},
  };

  Tank.buildPanels = ({ life, decor }) => {
    const $ = (id) => document.getElementById(id);
    let state = { fish: { goldfish: 8 }, decor: {}, mode: 'day' };
    try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* first visit, or storage is off */ }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* still works, just not remembered */ } };

    decor.set(state.decor);
    for (const [kind, n] of Object.entries(state.fish)) if (Tank.SPECIES[kind]) life.setCount(kind, n, true);

    // --- fish -----------------------------------------------------------------
    const cards = {}, total = el('p', { id: 'total', attrs: { 'aria-live': 'polite' } });
    const refresh = () => {
      const full = life.fish.length >= Tank.MAX_FISH;
      total.textContent = `${life.fish.length} fish${full ? '. The tank is full' : `, room for ${Tank.MAX_FISH - life.fish.length} more`}`;
      state.fish = {};
      for (const [kind, c] of Object.entries(cards)) {
        const n = life.count(kind);
        if (n) state.fish[kind] = n;
        c.out.textContent = n;
        c.card.classList.toggle('on', n > 0);
        c.less.disabled = n === 0;
        c.more.disabled = full || n >= Tank.MAX_KIND;
      }
      save();
    };
    const change = (kind, by) => { life.setCount(kind, life.count(kind) + by); refresh(); };
    const grid = el('div', { className: 'grid' });
    for (const [kind, s] of Object.entries(Tank.SPECIES)) {
      const p = Tank.PHOTOS[kind];
      const out = el('output'), less = el('button', { textContent: '\u2212', attrs: { 'aria-label': `Remove one ${s.name}` }, onclick: () => change(kind, -1) });
      const more = el('button', { textContent: '+', attrs: { 'aria-label': `Add one ${s.name}` }, onclick: () => change(kind, 1) });
      const picture = el('img', { alt: s.name, loading: 'lazy', width: 320, height: 214 });
      if (p) picture.src = `photos/${kind}.jpg`;
      const card = el('article', {}, picture, el('h3', { textContent: s.name }), el('p', { textContent: s.latin }), el('div', { className: 'step' }, less, out, more));
      cards[kind] = { card, out, less, more, picture };
      grid.append(card);
    }
    const mixes = el('div', { className: 'chips' }, ...Object.entries(MIXES).map(([name, mix]) => el('button', { textContent: name, onclick: () => {
      for (const k of Object.keys(Tank.SPECIES)) life.setCount(k, 0);
      for (const [k, n] of Object.entries(mix)) life.setCount(k, n);
      refresh();
    } })));
    const link = (text, href) => el('a', { textContent: text, href, target: '_blank', rel: 'noopener' });
    const credits = el('details', {}, el('summary', { textContent: 'Photo credits' }), el('ul', {}, ...Object.entries(Tank.PHOTOS).map(([kind, p]) =>
      el('li', {}, `${Tank.SPECIES[kind].name}: `, link(p.title || 'photo', p.source), ` by ${p.author}, `, p.licenseUrl ? link(p.license, p.licenseUrl) : p.license, p.changes === false ? '' : ' (cropped and resized)'))));
    $('page-fish').append(mixes, total, grid, el('p', { className: 'note', textContent: 'Any mix gets along in here. Real fish are pickier: goldfish like cooler water, and an oscar will eat its small neighbors.' }), ...(Object.keys(Tank.PHOTOS).length ? [credits] : []));

    // --- tank -------------------------------------------------------------------
    const page = $('page-tank'), syncs = [];
    const setDecor = (c) => { decor.set(c); state.decor = { ...decor.now }; save(); syncs.forEach((f) => f()); };
    const section = (title, ...kids) => page.append(el('h2', { textContent: title }), ...kids);
    // One row of buttons where one choice is active.
    const choice = (key, options, label) => {
      const row = el('div', { className: 'chips', attrs: { role: 'group', 'aria-label': label } });
      for (const [value, name] of options) {
        const b = el('button', { textContent: name, onclick: () => setDecor({ [key]: value }) });
        syncs.push(() => b.setAttribute('aria-pressed', decor.now[key] === value));
        row.append(b);
      }
      return row;
    };
    const amount = (key, name) => el('div', { className: 'row' }, el('span', { textContent: name }), choice(key, [[0, 'None'], [1, 'Some'], [2, 'Lots']], name));
    const toggle = (key, name) => {
      const b = el('button', { textContent: name, onclick: () => setDecor({ [key]: !decor.now[key] }) });
      syncs.push(() => b.setAttribute('aria-pressed', !!decor.now[key]));
      return b;
    };
    const borders = el('div', { className: 'borders', attrs: { role: 'group', 'aria-label': 'Tank border' } });
    for (const [id, b] of Object.entries(Tank.BORDERS)) {
      const pick = el('button', { onclick: () => setDecor({ border: id }) }, Tank.borderPreview(id), b.name);
      syncs.push(() => pick.setAttribute('aria-pressed', decor.now.border === id));
      borders.append(pick);
    }
    section('Tank border', borders);
    section('Plants', amount('tallGrass', 'Tall grass'), amount('greenStems', 'Green stems'), amount('redStems', 'Red stems'), amount('broadLeaves', 'Broad leaves'), amount('carpet', 'Grass carpet'));

    const swatches = el('div', { className: 'swatches', attrs: { role: 'group', 'aria-label': 'Glass color' } });
    for (const [name, color] of [...Object.entries(Tank.GLASS_COLORS), ['mixed', 'conic-gradient(#c8142c, #e88a0c, #0c9048, #0fa8b8, #1238c8, #7424c0, #c8142c)']]) {
      const b = el('button', { title: name[0].toUpperCase() + name.slice(1), attrs: { 'aria-label': `${name} glass` }, onclick: () => setDecor({ glass: name }) });
      b.style.background = color;
      syncs.push(() => b.setAttribute('aria-pressed', decor.now.glass === name));
      swatches.append(b);
    }
    const own = el('input', { type: 'color', id: 'own-glass', value: '#1238c8', onchange: () => setDecor({ glass: own.value }) });
    const glass = el('div', { id: 'glass-colors' }, el('p', { textContent: 'Glass color' }), swatches, el('label', {}, own, 'Your own color'));
    syncs.push(() => {
      glass.hidden = decor.now.rocks !== 'glass';
      if (/^#/.test(decor.now.glass)) own.value = decor.now.glass;
    });
    section('Rocks', choice('rocks', [['stone', 'Stone'], ['lava', 'Lava'], ['quartz', 'Quartz'], ['glass', 'Glass'], ['none', 'None']], 'Rocks'), glass);
    section('Trees and wood', el('div', { className: 'chips' }, toggle('driftwood', 'Driftwood'), toggle('bonsai', 'Bonsai tree')));
    section('Ornaments', el('div', { className: 'chips' }, toggle('castle', 'Castle'), toggle('chest', 'Treasure chest'), toggle('urns', 'Clay urns'), toggle('bubbles', 'Bubbles')));
    section('Floor', choice('floor', [['sand', 'Sand'], ['white', 'White sand'], ['black', 'Black sand'], ['gravel', 'Gravel']], 'Floor'));
    page.append(el('button', { className: 'reset', textContent: 'Put everything back', onclick: () => setDecor({ ...Tank.DECOR_DEFAULTS }) }));
    syncs.forEach((f) => f());
    refresh();

    // --- opening and closing -------------------------------------------------------
    const panel = $('panel'), openers = { fish: $('open-fish'), tank: $('open-tank') };
    let tab = null;
    const show = (name) => {
      const from = tab;
      tab = name;
      panel.hidden = !name;
      document.body.classList.toggle('panel-open', !!name);
      for (const k of ['fish', 'tank']) {
        openers[k].setAttribute('aria-expanded', name === k);
        if (!name) continue;
        $(`page-${k}`).hidden = name !== k;
        $(`tab-${k}`).setAttribute('aria-selected', name === k);
      }
      if (!name && from) openers[from].focus({ preventScroll: true });
    };
    for (const k of ['fish', 'tank']) {
      openers[k].onclick = () => show(tab === k ? null : k);
      $(`tab-${k}`).onclick = () => show(k);
    }
    $('tabs').onkeydown = (e) => { if (/^Arrow(Left|Right)$/.test(e.key)) { show(tab === 'fish' ? 'tank' : 'fish'); $(`tab-${tab}`).focus(); } };
    $('close').onclick = () => show(null);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && tab) show(null); });

    return { state, isOpen: () => !!tab, show, saved: (part) => { Object.assign(state, part); save(); } };
  };
})();
