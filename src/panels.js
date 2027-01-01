// The side panel: pick the fish, what's in the tank, and what you hear. Choices are remembered in this browser.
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
    let state = { fish: { goldfish: 8 }, decor: {}, mode: 'day', spacing: 0.5, pattern: 'normal', swim: {} };
    try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* first visit, or storage is off */ }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* still works, just not remembered */ } };

    decor.set(state.decor);
    for (const [kind, n] of Object.entries(state.fish)) if (Tank.SPECIES[kind]) life.setCount(kind, n, true);

    // --- how they swim ----------------------------------------------------------
    // Fish swim normally unless they are given a style from src/swim.js.
    const styles = Object.entries(Tank.STYLES), swimRows = {};
    let swimmers = {};
    const setSwim = (wanted) => {
      state.swim = wanted;
      swimmers = life.setStyles(wanted);
      const free = life.fish.filter((f) => !f.style);
      for (const [id, s] of styles) {
        const row = swimRows[id];
        row.out.textContent = swimmers[id];
        row.less.disabled = !swimmers[id];
        row.more.disabled = !free.some(s.suits);
      }
      save();
    };
    const about = el('p', { className: 'about', attrs: { 'aria-live': 'polite' } }), picks = [];
    const setPattern = (id) => {
      state.pattern = Tank.PATTERNS[id] ? id : 'normal';
      life.setPattern(state.pattern);
      about.textContent = Tank.PATTERNS[state.pattern].about;
      picks.forEach(([k, b]) => b.setAttribute('aria-pressed', k === state.pattern));
      save();
    };
    for (const [id, p] of Object.entries(Tank.PATTERNS)) picks.push([id, el('button', { textContent: p.name, onclick: () => { setPattern(id); Tank.usage.chose('Swim pattern', p.name); } })]);
    const spacing = el('input', { type: 'range', id: 'spacing', min: 0, max: 100, value: Math.round(state.spacing * 100), oninput: () => { state.spacing = spacing.value / 100; life.setSpacing(state.spacing); save(); }, onchange: () => Tank.usage.did('Spacing slider') });
    life.setSpacing(state.spacing);
    const swimPage = [el('h2', { textContent: 'Swimming' }),
      el('label', { className: 'slider', htmlFor: 'spacing' }, el('span', { textContent: 'Spacing' }), spacing, el('small', { attrs: { 'aria-hidden': true } }, el('span', { textContent: 'Best friends' }), el('span', { textContent: 'Personal space' }))),
      el('div', { className: 'chips', attrs: { role: 'group', 'aria-label': 'Swim pattern' } }, ...picks.map(([, b]) => b)), about, el('h3', { textContent: 'Troublemakers' })];
    for (const [id, s] of styles) {
      const by = (n) => () => setSwim({ ...state.swim, [id]: swimmers[id] + n });
      const out = el('output'), less = el('button', { textContent: '\u2212', attrs: { 'aria-label': `One ${s.one} fewer` }, onclick: by(-1) }), more = el('button', { textContent: '+', attrs: { 'aria-label': `One more ${s.one}` }, onclick: () => { by(1)(); Tank.usage.did(`Troublemakers: ${s.name}`); } });
      swimRows[id] = { out, less, more };
      swimPage.push(el('div', { className: 'row swim' }, el('span', { textContent: s.name }), el('div', { className: 'step' }, less, out, more)));
    }

    setPattern(state.pattern);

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
      setSwim(state.swim); // also saves
    };
    const change = (kind, by) => { life.setCount(kind, life.count(kind) + by); refresh(); };
    const grid = el('div', { className: 'grid' });
    for (const [kind, s] of Object.entries(Tank.SPECIES)) {
      const p = Tank.PHOTOS[kind];
      const out = el('output'), less = el('button', { textContent: '\u2212', attrs: { 'aria-label': `Remove one ${s.name}` }, onclick: () => change(kind, -1) });
      const more = el('button', { textContent: '+', attrs: { 'aria-label': `Add one ${s.name}` }, onclick: () => { change(kind, 1); Tank.usage.did(`Fish: ${s.name}`); } });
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
      Tank.usage.chose('Fish mix', name);
    } })));
    const link = (text, href) => el('a', { textContent: text, href, target: '_blank', rel: 'noopener' });
    const credits = el('details', {}, el('summary', { textContent: 'Photo credits' }), el('ul', {}, ...Object.entries(Tank.PHOTOS).map(([kind, p]) =>
      el('li', {}, `${Tank.SPECIES[kind].name}: `, link(p.title || 'photo', p.source), ` by ${p.author}, `, p.licenseUrl ? link(p.license, p.licenseUrl) : p.license, p.changes === false ? '' : ' (cropped and resized)'))));
    $('page-fish').append(...swimPage, el('h2', { textContent: 'Which fish' }), mixes, total, grid, el('p', { className: 'note', textContent: 'Any mix gets along in here. Real fish are pickier: goldfish like cooler water, and an oscar will eat its small neighbors.' }), ...(Object.keys(Tank.PHOTOS).length ? [credits] : []));

    // --- tank -------------------------------------------------------------------
    const page = $('page-tank'), syncs = [];
    const setDecor = (c) => { decor.set(c); state.decor = { ...decor.now }; save(); syncs.forEach((f) => f()); };
    const section = (title, ...kids) => page.append(el('h2', { textContent: title }), ...kids);
    // One row of buttons where one choice is active.
    const choice = (key, options, label) => {
      const row = el('div', { className: 'chips', attrs: { role: 'group', 'aria-label': label } });
      for (const [value, name] of options) {
        const b = el('button', { textContent: name, onclick: () => { setDecor({ [key]: value }); Tank.usage.chose(label, name); } });
        syncs.push(() => b.setAttribute('aria-pressed', decor.now[key] === value));
        row.append(b);
      }
      return row;
    };
    const amount = (key, name) => el('div', { className: 'row' }, el('span', { textContent: name }), choice(key, [[0, 'None'], [1, 'Some'], [2, 'Lots']], name));
    const toggle = (key, name) => {
      const b = el('button', { textContent: name, onclick: () => { setDecor({ [key]: !decor.now[key] }); Tank.usage.chose(name, decor.now[key] ? 'On' : 'Off'); } });
      syncs.push(() => b.setAttribute('aria-pressed', !!decor.now[key]));
      return b;
    };
    const borders = el('div', { className: 'borders', attrs: { role: 'group', 'aria-label': 'Tank border' } });
    for (const [id, b] of Object.entries(Tank.BORDERS)) {
      const pick = el('button', { onclick: () => { setDecor({ border: id }); Tank.usage.chose('Border', b.name); } }, Tank.borderPreview(id), b.name);
      syncs.push(() => pick.setAttribute('aria-pressed', decor.now.border === id));
      borders.append(pick);
    }
    // How long the Windows 95 error windows stay. The far end of the slider leaves them until they are clicked.
    const STAY = 11, wait = el('input', { type: 'range', id: 'popup-time', min: 1, max: STAY }), waitSays = el('span'), waitAll = el('span');
    const setWait = (v) => {
      state.popupSeconds = Tank.popupSeconds = Number.isInteger(v) && v >= 0 && v < STAY ? v : Tank.POPUP_SECONDS;
      const s = Tank.popupSeconds, all = s * Tank.popupCount, min = Math.floor(all / 60);
      wait.value = s || STAY;
      waitSays.textContent = s ? `${s} second${s === 1 ? '' : 's'} each` : 'Until you click';
      waitAll.textContent = s ? `all gone in ${[min && `${min} min`, all % 60 && `${all % 60} sec`].filter(Boolean).join(' ')}` : 'good luck';
      wait.setAttribute('aria-valuetext', `${waitSays.textContent}, ${waitAll.textContent}`);
      Tank.act('popupTiming');
      save();
    };
    wait.oninput = () => setWait(wait.value % STAY);
    wait.onchange = () => Tank.usage.did('Pop-up timing slider');
    const waiting = el('label', { className: 'slider', id: 'popup-timing', htmlFor: 'popup-time' }, el('span', { textContent: 'Error windows' }), wait, el('small', { attrs: { 'aria-hidden': true } }, waitSays, waitAll));
    syncs.push(() => { waiting.hidden = decor.now.border !== 'win95'; });
    setWait(state.popupSeconds);
    section('Tank border', borders, waiting);
    section('Plants', amount('tallGrass', 'Tall grass'), amount('greenStems', 'Green stems'), amount('redStems', 'Red stems'), amount('broadLeaves', 'Broad leaves'), amount('carpet', 'Grass carpet'));

    const swatches = el('div', { className: 'swatches', attrs: { role: 'group', 'aria-label': 'Glass color' } });
    for (const [name, color] of [...Object.entries(Tank.GLASS_COLORS), ['mixed', 'conic-gradient(#c8142c, #e88a0c, #0c9048, #0fa8b8, #1238c8, #7424c0, #c8142c)']]) {
      const b = el('button', { title: name[0].toUpperCase() + name.slice(1), attrs: { 'aria-label': `${name} glass` }, onclick: () => { setDecor({ glass: name }); Tank.usage.chose('Glass color', name); } });
      b.style.background = color;
      syncs.push(() => b.setAttribute('aria-pressed', decor.now.glass === name));
      swatches.append(b);
    }
    const own = el('input', { type: 'color', id: 'own-glass', value: '#1238c8', onchange: () => { setDecor({ glass: own.value }); Tank.usage.chose('Glass color', 'their own'); } });
    const glass = el('div', { id: 'glass-colors' }, el('p', { textContent: 'Glass color' }), swatches, el('label', {}, own, 'Your own color'));
    syncs.push(() => {
      glass.hidden = decor.now.rocks !== 'glass';
      if (/^#/.test(decor.now.glass)) own.value = decor.now.glass;
    });
    section('Rocks', choice('rocks', [['stone', 'Stone'], ['lava', 'Lava'], ['quartz', 'Quartz'], ['glass', 'Glass'], ['none', 'None']], 'Rocks'), glass);
    section('Trees and wood', el('div', { className: 'chips' }, toggle('driftwood', 'Driftwood'), toggle('bonsai', 'Bonsai tree')));
    section('Ornaments', el('div', { className: 'chips' }, toggle('castle', 'Castle'), toggle('chest', 'Treasure chest'), toggle('urns', 'Clay urns'), toggle('bubbles', 'Bubbles')));
    section('Floor', choice('floor', [['sand', 'Sand'], ['white', 'White sand'], ['black', 'Black sand'], ['gravel', 'Gravel']], 'Floor'));
    page.append(el('button', { className: 'reset', textContent: 'Put everything back', onclick: () => { setDecor({ ...Tank.DECOR_DEFAULTS }); setWait(Tank.POPUP_SECONDS); } }));
    page.append(Tank.usage.log);
    syncs.forEach((f) => f());
    refresh();

    // --- sound --------------------------------------------------------------------
    const heard = { levels: {}, amounts: {}, ...state.sound }, tunes = [];
    const setSound = (on) => {
      heard.on = on;
      Tank.sound.turn(on);
      for (const [b, v] of power) b.setAttribute('aria-pressed', v === on);
      $('open-sound').classList.toggle('lit', on);
    };
    const keepSound = () => { state.sound = heard; save(); };
    const onOff = (title, set) => {
      const pair = [[true, 'On'], [false, 'Off']].map(([v, name]) => [el('button', { textContent: name, onclick: () => { set(v); keepSound(); Tank.usage.chose(title, name); } }), v]);
      $('page-sound').append(el('div', { className: 'row' }, el('h2', { textContent: title }), el('div', { className: 'chips', attrs: { role: 'group', 'aria-label': title } }, ...pair.map(([b]) => b))));
      return pair;
    };
    const power = onOff('Sound', (v) => setSound(v));
    for (const [id, s] of Object.entries(Tank.SOUNDS)) {
      const out = el('output'), slider = el('input', { type: 'range', min: 0, max: 100, id: `level-${id}` });
      const setLevel = (v) => { heard.levels[id] = v; Tank.sound.level(id, v / 100); slider.value = v; out.textContent = v ? `${v}%` : 'Off'; };
      // Reaching for a slider means you want to hear it.
      slider.oninput = () => { setLevel(+slider.value); if (!heard.on) setSound(true); };
      slider.onchange = () => { keepSound(); Tank.usage.did(`Sound slider: ${s.name}`); if (!s.start && (!s.often || (s.only && !s.only()))) Tank.sound.play(id); }; // let them hear one
      const row = el('div', { className: 'sound' }, el('label', { textContent: s.name, htmlFor: slider.id }), slider, out);
      let setAmount = () => {};
      if (s.amounts) {
        const picks = s.amounts.map((name, i) => el('button', { textContent: name, onclick: () => { setAmount(i); keepSound(); Tank.usage.chose(`${s.name} amount`, name); } }));
        setAmount = (n) => { heard.amounts[id] = n; Tank.sound.amount(id, n); picks.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); };
        row.append(el('div', { className: 'chips', attrs: { role: 'group', 'aria-label': `${s.name}: how many` } }, ...picks));
      }
      $('page-sound').append(row);
      tunes.push((fresh) => { if (fresh) { delete heard.levels[id]; delete heard.amounts[id]; } setLevel(heard.levels[id] ?? Math.round(s.level * 100)); setAmount(heard.amounts[id] ?? s.amount); });
    }
    const setBorders = (v) => { heard.borders = v; Tank.sound.borders(v); for (const [b, is] of edges) b.setAttribute('aria-pressed', is === v); };
    const edges = onOff('Border sounds', setBorders);
    tunes.push((fresh) => setBorders(fresh || heard.borders !== false));
    $('page-sound').append(el('p', { className: 'note', textContent: 'Some borders make a noise of their own: steampunk, Windows 95, old TV, arcade, pinball, submarine, washer, microwave and duct tape.' }),
      el('button', { className: 'reset', textContent: 'Put the sounds back', onclick: () => { tunes.forEach((f) => f(true)); keepSound(); } }));
    tunes.forEach((f) => f());
    if (heard.on !== undefined) setSound(heard.on);

    // --- opening and closing -------------------------------------------------------
    const panel = $('panel'), openers = { fish: $('open-fish'), tank: $('open-tank'), sound: $('open-sound') }, names = Object.keys(openers);
    let tab = null;
    const show = (name) => {
      const from = tab;
      tab = name;
      panel.hidden = !name;
      document.body.classList.toggle('panel-open', !!name);
      for (const k of names) {
        openers[k].setAttribute('aria-expanded', name === k);
        if (!name) continue;
        $(`page-${k}`).hidden = name !== k;
        $(`tab-${k}`).setAttribute('aria-selected', name === k);
      }
      if (name === 'sound' && heard.on === undefined) { setSound(true); keepSound(); Tank.usage.chose('Sound', 'On'); } // the first visit starts it
      if (!name && from) openers[from].focus({ preventScroll: true });
    };
    for (const k of names) {
      openers[k].onclick = () => show(tab === k ? null : k);
      $(`tab-${k}`).onclick = () => show(k);
    }
    $('tabs').onkeydown = (e) => { if (/^Arrow(Left|Right)$/.test(e.key)) { show(names[(names.indexOf(tab) + (e.key === 'ArrowLeft' ? names.length - 1 : 1)) % names.length]); $(`tab-${tab}`).focus(); } };
    $('close').onclick = () => show(null);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && tab) show(null); });

    return { state, isOpen: () => !!tab, show, saved: (part) => { Object.assign(state, part); save(); } };
  };
})();
