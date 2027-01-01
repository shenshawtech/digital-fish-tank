// Counts which borders, fish, sounds and so on get picked, in two places. Neither ever gets what a sticky note says.
// 1. The usage log, kept in this browser. To see it, open Tank and scroll to the end.
// 2. Visitor counts on the public site, to see what people enjoy. Anonymous, no cookies, and only if there is a site
//    code below. Copies of the tank that run anywhere else send nothing.
(() => {
  // --- SETTING ----------------------------------------------------------------
  // The code from goatcounter.com: for https://my-tank.goatcounter.com it is 'my-tank'. Empty means no visitor counts.
  const SITE_CODE = '';
  // ----------------------------------------------------------------------------
  const HOME = 'shenshawtech.github.io'; // the only place that sends visitor counts
  const KEY = 'digital-fish-tank-usage';
  const SETTLE = 5; // seconds a choice has to last, so flicking through the borders only counts the one you keep

  let kept = null; // { since, counts: { 'Border: Wood': 2 } }
  const fresh = () => ({ since: Date.now(), counts: {} });
  // Read every time, since the tank may be open in another tab too.
  const read = () => {
    try {
      const k = JSON.parse(localStorage.getItem(KEY));
      if (k && Number.isFinite(k.since) && k.counts && typeof k.counts === 'object') kept = k;
    } catch { /* storage is off, or unreadable */ }
    return (kept ??= fresh());
  };
  const save = (k) => {
    kept = k;
    try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* still works, just not remembered */ }
    show();
  };

  // --- visitor counts -----------------------------------------------------------
  const counting = SITE_CODE && location.hostname === HOME && !navigator.webdriver; // webdriver: a robot, not a visitor
  const sent = new Set();
  let next = 0;
  const send = (path, more) => {
    if (!counting || sent.has(path)) return; // once a visit is enough
    sent.add(path);
    const now = Date.now();
    next = Math.max(now, next + 500); // GoatCounter takes four a second
    setTimeout(() => {
      try { navigator.sendBeacon(`https://${SITE_CODE}.goatcounter.com/count?${new URLSearchParams({ p: path, ...more })}`); } catch { /* blocked, and the tank doesn't mind */ }
    }, next - now);
  };

  const waiting = {};
  const note = (what) => {
    const k = read();
    k.counts[what] = (k.counts[what] || 0) + 1;
    save(k);
  };
  const did = (what) => { note(what); send(what, { e: true }); };

  // --- the list in the side panel ---------------------------------------------
  const make = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text });
  const log = make('details', 'usage', ''), list = make('div', '', ''), wipe = make('button', 'reset', '');
  const show = () => {
    if (!log.open) return;
    const { since, counts } = read(), groups = {};
    for (const [what, n] of Object.entries(counts)) {
      const at = what.indexOf(': ');
      (groups[at < 0 ? 'Other' : what.slice(0, at)] ??= []).push([what.slice(at < 0 ? 0 : at + 2), n]);
    }
    const sum = (rows) => rows.reduce((t, [, n]) => t + n, 0);
    const names = Object.keys(groups).sort((a, b) => (b === 'Border') - (a === 'Border') || (a === 'Other') - (b === 'Other') || sum(groups[b]) - sum(groups[a]));
    list.replaceChildren(make('p', '', names.length ? `Counted since ${new Date(since).toLocaleDateString()}, in this browser.` : 'Nothing yet. Pick something and keep it for a few seconds.'));
    for (const name of names) {
      const rows = make('dl', '', '');
      for (const [what, n] of groups[name].sort((a, b) => b[1] - a[1])) rows.append(make('dt', '', what), make('dd', '', n));
      list.append(make('h3', '', name), rows);
    }
    wipe.hidden = !names.length;
    wipe.textContent = 'Clear the log';
  };
  wipe.onclick = () => {
    if (wipe.textContent === 'Clear the log') { wipe.textContent = 'Click again to clear it'; return; }
    for (const t of Object.values(waiting)) clearTimeout(t);
    save(fresh());
    log.firstElementChild.focus();
  };
  log.append(make('summary', '', 'Usage log'), list, wipe);
  log.ontoggle = show;

  Tank.usage = {
    // Something you did, like feeding the fish.
    did,
    // One choice out of several, like a border. Only the one you stay with counts.
    chose(what, pick) {
      clearTimeout(waiting[what]);
      waiting[what] = setTimeout(did, SETTLE * 1000, `${what}: ${pick}`);
    },
    log,
  };
  send('/', { t: 'Visits' });
  note('Opened the tank');
})();
