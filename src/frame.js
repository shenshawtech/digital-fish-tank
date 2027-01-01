// The tank's border: fits the water inside it, paints it, and turns its moving parts.
// The borders themselves are described in src/borders.js.
(() => {
  const { clamp, seeded } = Tank;
  let kind = 'none'; // until the saved choice is loaded

  // --- fitting ------------------------------------------------------------------------
  // Borders are measured in units of k pixels, so they grow and shrink with the window.
  const scale = () => clamp(Math.min(window.innerWidth, window.innerHeight * 1.3) / 900, 0.5, 2);
  // The whole window and the opening in it, in units. "bar" is the height the row of buttons takes up.
  const measure = (id, W, H, k) => {
    const b = Tank.BORDERS[id], w = W / k, h = H / k, bar = Math.min(80, H * 0.12) / k;
    const f = b.fit ? b.fit(w, h, bar, k) : { top: b.rim || 0, left: b.side || 0, right: b.side || 0, bottom: b.base || 0 };
    const px = (v) => Math.round(v * k);
    const [top, left, right, bottom] = [f.top, f.left, f.right, f.bottom].map(px);
    return { w, h, bar, k, px: { top, left, right, bottom }, x0: left / k, x1: (W - right) / k, y0: top / k, y1: (H - bottom) / k };
  };
  // The part of the window inside the border, in CSS pixels. Everything that draws water fits itself to this.
  Tank.opening = () => {
    const { px } = measure(kind, window.innerWidth, window.innerHeight, scale());
    return { x: px.left, y: px.top, w: Math.max(1, window.innerWidth - px.left - px.right), h: Math.max(1, window.innerHeight - px.top - px.bottom), ...px };
  };
  // The outline of the opening: square, "round", or "tube" like an old television.
  const outline = (g, shape, x0, y0, x1, y1) => {
    if (!shape) return g.rect(x0, y0, x1 - x0, y1 - y0);
    const p = shape === 'round' ? 1 : 0.24, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = (x1 - x0) / 2, b = (y1 - y0) / 2;
    const at = (v) => Math.sign(v) * Math.abs(v) ** p;
    for (let i = 0; i < 180; i++) {
      const t = (i / 180) * Math.PI * 2, x = cx + a * at(Math.cos(t)), y = cy + b * at(Math.sin(t));
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
  };

  // --- painting ---------------------------------------------------------------------
  const fade = (g, x0, y0, x1, y1, stops) => {
    const f = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, color]) => f.addColorStop(at, color));
    return f;
  };
  // One length of trim. "a" runs along it and "b" across it, so rims and posts share the same code.
  const trim = (g, b, x, y, w, h, k, seed) => {
    const flat = w > h, long = flat ? w : h, thick = flat ? h : w, [light, mid, dark] = b.color;
    const across = (stops) => fade(g, x, y, flat ? x : x + w, flat ? y + h : y, stops);
    const band = (from, size, color) => { g.fillStyle = color; g.fillRect(flat ? x : x + from, flat ? y + from : y, flat ? w : size, flat ? size : h); };
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = across(b.look === 'metal'
      ? [[0, dark], [0.12, mid], [0.3, light], [0.42, mid], [0.62, dark], [0.8, mid], [0.9, light], [1, dark]]
      : [[0, light], [0.14, mid], [0.72, mid], [1, dark]]);
    g.fillRect(x, y, w, h);
    if (b.look === 'wood') {
      const rnd = seeded(seed), lines = Math.round(thick / k / 1.3);
      g.strokeStyle = b.grain;
      for (let i = 0; i < lines; i++) {
        const at = rnd() * thick, bow = (rnd() - 0.5) * 7 * k, turn = rnd() * 6, wave = (160 + rnd() * 240) * k;
        g.globalAlpha = 0.07 + rnd() * 0.2;
        g.lineWidth = (0.5 + rnd() * 1.3) * k;
        g.beginPath();
        for (let a = 0; a <= long + 12 * k; a += 12 * k) {
          const c = at + Math.sin(a / wave + turn) * bow;
          if (flat) g.lineTo(x + a, y + c); else g.lineTo(x + c, y + a);
        }
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    if (b.look === 'plastic') { band(thick * 0.18, thick * 0.16, 'rgb(255 255 255 / .13)'); band(thick * 0.18, Math.max(1, k), 'rgb(255 255 255 / .3)'); } // a polished shine
    band(0, Math.max(1, k), 'rgb(255 255 255 / .28)');
    g.restore();
  };

  const round = (g, r, light, mid, dark) => {
    const f = g.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.05, 0, 0, r * 1.05);
    f.addColorStop(0, light); f.addColorStop(0.55, mid); f.addColorStop(1, dark);
    return f;
  };
  const disc = (g, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
  const needle = (g, r) => {
    g.fillStyle = '#b3160e';
    g.beginPath(); g.moveTo(-r * 0.05, r * 0.18); g.lineTo(0, -r * 0.62); g.lineTo(r * 0.05, r * 0.18); g.fill();
  };
  const box = (g, x, y, w, h, r, fill, stroke, wide = 1) => {
    g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = wide; g.stroke(); }
  };
  const text = (g, words, x, y, size, { color = '#fff', font = 'Arial, sans-serif', align = 'center', weight = 'bold', max } = {}) => {
    g.font = `${weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color;
    g.fillText(words, x, y, max);
  };
  const rivet = (g, x, y, r, [light, mid, dark]) => {
    g.save(); g.translate(x, y + r * 0.3); disc(g, r * 1.15, 'rgb(0 0 0 / .4)');
    g.translate(0, -r * 0.3); disc(g, r, round(g, r, light, mid, dark)); g.restore();
  };
  Tank.brush = { fade, trim, round, disc, needle, box, text, rivet };

  const PARTS = (Tank.PARTS = {
    gear(g, { r, teeth, dark }) {
      const c = dark ? ['#e2a06a', '#8d4f26', '#42200c'] : ['#ffe9a6', '#c08a34', '#6a4313'], root = r - (r / teeth) * 1.35, tip = r + (r / teeth) * 1.05;
      g.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * Math.PI * 2, p = (Math.PI * 2) / teeth;
        for (const [q, d] of [[-0.29, root], [-0.15, tip], [0.15, tip], [0.29, root]]) g.lineTo(Math.sin(a + q * p) * d, -Math.cos(a + q * p) * d);
      }
      g.closePath();
      // Windows between the spokes.
      const spokes = teeth > 8 ? 5 : 0;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2, wide = Math.PI / spokes - 0.2;
        g.moveTo(Math.cos(a - wide) * root * 0.78, Math.sin(a - wide) * root * 0.78);
        g.arc(0, 0, root * 0.78, a - wide, a + wide);
        g.arc(0, 0, root * 0.4, a + wide * 0.75, a - wide * 0.75, true);
        g.closePath();
      }
      const f = g.createRadialGradient(0, 0, r * 0.1, 0, 0, tip); // even all round, as it turns
      f.addColorStop(0, c[1]); f.addColorStop(0.62, c[0]); f.addColorStop(0.8, c[1]); f.addColorStop(1, c[2]);
      g.fillStyle = f; g.fill('evenodd');
      g.strokeStyle = 'rgb(40 18 4 / .75)'; g.lineWidth = Math.max(0.5, r * 0.035); g.stroke();
      disc(g, r * 0.2, c[2]); disc(g, r * 0.14, c[0]);
    },
    wheel(g, { r }) {
      g.lineCap = 'round';
      for (const [color, wide] of [['#4a0c08', 0.26], ['#c02a1c', 0.17], ['#ff8a70', 0.04]]) {
        g.strokeStyle = color; g.lineWidth = r * wide;
        g.beginPath(); g.arc(0, 0, r * 0.84, 0, 7); g.stroke();
        for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); g.stroke(); }
      }
      disc(g, r * 0.24, '#573510'); disc(g, r * 0.17, '#ffe09a');
    },
    gauge(g, { r, label }, still) {
      disc(g, r, round(g, r, '#fff0b8', '#b9822f', '#4a2b0a'));
      disc(g, r * 0.84, '#4a2b0a'); disc(g, r * 0.79, round(g, r * 0.8, '#fffdf0', '#f6ecd0', '#d3bf8e'));
      g.lineWidth = r * 0.09;
      for (const [from, to, color] of [[-2.2, 0.9, '#4d7d3a'], [0.9, 1.6, '#d99a1c'], [1.6, 2.2, '#b3160e']]) {
        g.strokeStyle = color; g.beginPath(); g.arc(0, 0, r * 0.68, from - Math.PI / 2, to - Math.PI / 2); g.stroke();
      }
      g.strokeStyle = '#2b1a08'; g.lineWidth = r * 0.035;
      for (let i = 0; i <= 10; i++) {
        const a = -2.2 + i * 0.44, s = Math.sin(a), c = -Math.cos(a);
        g.beginPath(); g.moveTo(s * r * 0.5, c * r * 0.5); g.lineTo(s * r * 0.62, c * r * 0.62); g.stroke();
      }
      g.fillStyle = '#2b1a08'; g.textAlign = 'center';
      g.font = `bold ${r * 0.2}px Georgia, serif`;
      g.fillText(label, 0, r * 0.47, r * 0.95);
      if (still) { g.save(); g.rotate(0.5); needle(g, r); g.restore(); disc(g, r * 0.09, '#4a2b0a'); }
    },
  });
  const partsOf = (b, o) => (b.parts ? b.parts(o) : []);

  const paint = (g, W, H, id, k) => {
    const b = Tank.BORDERS[id], o = measure(id, W, H, k);
    g.clearRect(0, 0, W, H);
    if (id === 'none') return;
    const { top, left, bottom } = o.px, x0 = left, x1 = W - o.px.right, y0 = top, y1 = H - bottom, w = x1 - x0, h = y1 - y0;
    g.save();
    g.beginPath(); outline(g, b.shape, x0, y0, x1, y1); g.clip();

    // Air between the rim and the water, and the bright line where the water meets the glass.
    const air = Math.round((b.air || 17) * k), line = y0 + air, climb = 5 * k;
    const edge = () => { // the water climbs a little in the corners
      g.moveTo(x0, line - climb);
      g.quadraticCurveTo(x0 + climb, line, x0 + climb * 4, line);
      g.lineTo(x1 - climb * 4, line);
      g.quadraticCurveTo(x1 - climb, line, x1, line - climb);
    };
    g.beginPath(); edge(); g.lineTo(x1, y0); g.lineTo(x0, y0); g.closePath();
    g.fillStyle = fade(g, 0, y0, 0, line, [[0, 'rgb(205 232 235 / .5)'], [1, 'rgb(235 250 250 / .74)']]);
    g.fill();
    g.fillStyle = fade(g, 0, line, 0, line + 24 * k, [[0, 'rgb(0 40 52 / .42)'], [0.25, 'rgb(0 40 52 / .16)'], [1, 'rgb(0 40 52 / 0)']]);
    g.fillRect(x0, line, w, 24 * k);
    g.beginPath(); edge();
    g.strokeStyle = 'rgb(255 255 255 / .92)'; g.lineWidth = Math.max(1, 2 * k); g.stroke();

    // Reflections on the front glass: slanted, and barely there.
    for (const [at, wide, a] of [[0.07, 0.07, 0.075], [0.16, 0.02, 0.06], [0.84, 0.05, 0.05]]) {
      const x = x0 + w * at, s = w * wide, lean = h * 0.32;
      g.fillStyle = fade(g, 0, y0, 0, y1, [[0, `rgb(255 255 255 / ${a})`], [0.75, 'rgb(255 255 255 / 0)']]);
      g.beginPath(); g.moveTo(x + lean, y0); g.lineTo(x + lean + s, y0); g.lineTo(x + s, y1); g.lineTo(x, y1); g.fill();
    }
    // The frame's own shadow on the glass, and the sealed corners.
    const dim = b.look === 'glass' ? 0.12 : 0.38, reach = 16 * k;
    for (const [ax, bx] of [[x0, x0 + reach], [x1, x1 - reach]]) {
      g.fillStyle = fade(g, ax, 0, bx, 0, [[0, `rgb(0 14 20 / ${dim})`], [1, 'rgb(0 14 20 / 0)']]);
      g.fillRect(Math.min(ax, bx), y0, reach, h);
    }
    g.fillStyle = fade(g, 0, y0, 0, y0 + reach * 0.7, [[0, `rgb(0 14 20 / ${dim})`], [1, 'rgb(0 14 20 / 0)']]);
    g.fillRect(x0, y0, w, reach);
    g.fillStyle = fade(g, 0, y1, 0, y1 - reach, [[0, `rgb(0 14 20 / ${dim})`], [1, 'rgb(0 14 20 / 0)']]);
    g.fillRect(x0, y1 - reach, w, reach);

    g.restore();

    if (b.frame) {
      // A frame of its own, painted everywhere but the opening.
      g.save();
      g.beginPath(); g.rect(0, 0, W, H); outline(g, b.shape, x0, y0, x1, y1); g.clip('evenodd');
      g.scale(k, k);
      o.edge = () => { g.beginPath(); outline(g, b.shape, o.x0, o.y0, o.x1, o.y1); };
      b.frame(g, o);
      g.restore();
    } else if (b.look === 'glass') {
      // No trim at all: only the green edges of thick glass.
      const rim = [[0, '#e9fff8'], [0.25, '#7fc9b4'], [0.6, '#2f8473'], [1, '#a9e6d6']];
      g.fillStyle = fade(g, 0, 0, x0, 0, rim); g.fillRect(0, 0, x0, H);
      g.fillStyle = fade(g, W, 0, x1, 0, rim); g.fillRect(x1, 0, W - x1, H);
      g.fillStyle = fade(g, 0, 0, 0, top, rim); g.fillRect(0, 0, W, top);
      g.fillStyle = fade(g, 0, y1, 0, H, rim); g.fillRect(0, y1, W, bottom);
    } else {
      trim(g, b, 0, y0, x0, h, k, 3);
      trim(g, b, x1, y0, W - x1, h, k, 4);
      // The rims sit a little proud of the posts, so they cast a shadow on them.
      for (const [x, side] of [[0, x0], [x1, W - x1]]) {
        g.fillStyle = fade(g, 0, y0, 0, y0 + 9 * k, [[0, 'rgb(0 0 0 / .5)'], [1, 'rgb(0 0 0 / 0)']]);
        g.fillRect(x, y0, side, 9 * k);
        g.fillStyle = fade(g, 0, y1, 0, y1 - 5 * k, [[0, 'rgb(0 0 0 / .4)'], [1, 'rgb(0 0 0 / 0)']]);
        g.fillRect(x, y1 - 5 * k, side, 5 * k);
      }
      // Each rim is two steps: a wide band and a narrower lip next to the glass.
      const lip = Math.round(top * 0.28), foot = Math.round(bottom * 0.24);
      trim(g, b, 0, 0, W, top - lip, k, 1);
      trim(g, b, 0, top - lip, W, lip, k, 2);
      trim(g, b, 0, y1, W, foot, k, 5);
      trim(g, b, 0, y1 + foot, W, bottom - foot, k, 6);
      for (const [y, d] of [[top - lip, 4], [y1 + foot, 4]]) {
        g.fillStyle = fade(g, 0, y, 0, y + d * k, [[0, 'rgb(0 0 0 / .45)'], [1, 'rgb(0 0 0 / 0)']]);
        g.fillRect(0, y, W, d * k);
      }
    }
    if (b.over) { g.save(); g.scale(k, k); b.over(g, o); g.restore(); }
  };

  // --- on the page --------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);
  const canvas = $('frame'), fixtures = $('fixtures'), spots = $('spots'), page = document.documentElement.style;
  const turned = {}, dials = {}; // how far each dial has been turned, and its picture
  // Parts get a small canvas each, so the browser can move them without repainting anything.
  const sprite = (p, k, ratio, draw) => {
    const c = document.createElement('canvas'), half = Math.ceil(p.r * 1.2 * k);
    c.width = c.height = half * 2 * ratio;
    c.style.cssText = `left:${p.x * k - half}px;top:${p.y * k - half}px;width:${half * 2}px`;
    const g = c.getContext('2d');
    g.scale(ratio * k, ratio * k); g.translate(half / k, half / k);
    draw(g);
    fixtures.append(c);
    return c;
  };
  const fixParts = (o, ratio) => {
    fixtures.textContent = '';
    const k = o.k;
    for (const p of partsOf(Tank.BORDERS[kind], o)) {
      if (p.teeth || p.spin || p.wobble || p.dial) sprite({ ...p, y: p.y + p.r * 0.09 }, k, 1, (g) => {
        const f = g.createRadialGradient(0, 0, p.r * 0.75, 0, 0, p.r * 1.1);
        f.addColorStop(0, 'rgb(10 4 0 / .5)'); f.addColorStop(1, 'rgb(10 4 0 / 0)');
        disc(g, p.r * 1.1, f);
      });
      const c = sprite(p, k, ratio, (g) => PARTS[p.part](g, p));
      const move = (e, name, seconds) => { e.classList.add(name); e.style.animationDuration = `${seconds}s`; };
      if (p.spin) { move(c, 'spin', Math.abs(p.spin)); if (p.spin < 0) c.style.animationDirection = 'reverse'; }
      if (p.move) { move(c, p.move, p.time || 3); if (p.pin) c.style.transformOrigin = `50% ${50 + (p.pin / p.r) * 41.6}%`; }
      if (p.dial) { dials[p.dial] = c; c.classList.add('dial'); c.style.rotate = `${turned[p.dial] || 0}deg`; }
      if (p.wobble) move(sprite(p, k, ratio, (g) => { needle(g, p.r); disc(g, p.r * 0.09, '#4a2b0a'); }), 'wobble', p.wobble);
    }
  };
  Tank.turnDial = (name, degrees) => { turned[name] = degrees; if (dials[name]) dials[name].style.rotate = `${degrees}deg`; };

  // Parts of a border you can click. What they do is decided in src/main.js.
  const spotsOf = (b, o) => (b.spots ? b.spots(o) : []);
  Tank.act = () => {};
  const fixSpots = (o) => {
    spots.textContent = '';
    for (const s of spotsOf(Tank.BORDERS[kind], o)) {
      const e = document.createElement('button');
      e.title = s.label; e.setAttribute('aria-label', s.label);
      const w = Math.max(s.w * o.k, 40), h = Math.max(s.h * o.k, 40); // big enough for a finger
      e.style.cssText = `left:${s.x * o.k - w / 2}px;top:${s.y * o.k - h / 2}px;width:${w}px;height:${h}px`;
      const log = () => { if (!s.quiet) Tank.usage.did(`Border button: ${Tank.BORDERS[kind].name}`); };
      if (s.hold) { // pressed and let go, like a flipper
        const press = () => { Tank.act(s.act, true); log(); }, letGo = () => Tank.act(s.act, false);
        e.onpointerdown = (down) => {
          if (down.button) return;
          press();
          const up = (u) => { if (u.pointerId !== down.pointerId) return; letGo(); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
          addEventListener('pointerup', up); addEventListener('pointercancel', up);
        };
        e.onclick = (c) => { if (!c.detail) { press(); setTimeout(letGo, 160); } }; // from the keyboard
      } else e.onclick = () => { Tank.act(s.act); log(); };
      spots.append(e);
    }
  };

  const fit = () => {
    const W = window.innerWidth, H = window.innerHeight, k = scale(), o = measure(kind, W, H, k), ratio = Math.min(window.devicePixelRatio || 1, 2);
    for (const [part, v] of Object.entries(o.px)) page.setProperty(`--frame-${part}`, `${v}px`);
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    const g = canvas.getContext('2d');
    g.scale(ratio, ratio);
    paint(g, W, H, kind, k);
    fixParts(o, ratio);
    fixSpots(o);
  };
  window.addEventListener('resize', fit);

  Tank.setBorder = (id) => {
    kind = Object.hasOwn(Tank.BORDERS, id) ? id : 'black';
    document.body.dataset.border = kind;
    document.body.classList.toggle('screen', !!Tank.BORDERS[kind].screen);
    Tank.act('changed');
    window.dispatchEvent(new Event('resize')); // the water has a new size to fill
  };
  Tank.borderLayout = () => measure(kind, window.innerWidth, window.innerHeight, scale());
  // What the old school view needs: the opening, and the words to type around it.
  Tank.typedBorder = () => {
    const b = Tank.BORDERS[kind], o = Tank.borderLayout();
    return { b, o, words: [...(b.typed ? b.typed(o) : []), ...spotsOf(b, o).map((s) => ({ words: s.mark, x: s.x, y: s.y, h: s.high || 20 }))] };
  };

  // A small picture of a border, for the picker.
  Tank.borderPreview = (id) => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), w = 88, h = 62, k = Tank.BORDERS[id].preview || 0.2;
    c.width = w * 2; c.height = h * 2;
    g.scale(2, 2);
    paint(g, w, h, id, k);
    for (const p of partsOf(Tank.BORDERS[id], measure(id, w, h, k))) { g.save(); g.scale(k, k); g.translate(p.x, p.y); PARTS[p.part](g, p, true); g.restore(); }
    g.globalCompositeOperation = 'destination-over'; // the water goes in behind it
    g.fillStyle = '#e3cf9f'; g.fillRect(0, h * 0.76, w, h);
    g.fillStyle = fade(g, 0, 0, 0, h * 0.76, [[0, '#6fd0cc'], [1, '#0f6274']]); g.fillRect(0, 0, w, h * 0.76);
    return c;
  };
})();
