// The old school view: the same tank, drawn with glowing punctuation marks on a dark screen.
// The fish, food and tank contents are the real ones; only the drawing is different.
(() => {
  const { clamp, lerp, noise, seeded } = Tank;
  const TAU = Math.PI * 2, FONT = 'Consolas, Menlo, "DejaVu Sans Mono", "Courier New", monospace';

  // One screen color per light setting, like the old monitors: blue, amber, green.
  const SCREENS = {
    day: { back: ['#04050e', '#0c0e26'], fish: ['#1c9cff', '#2cb6ff', '#4cd2ff'], bubble: '#1a8cff', water: '#1f66ff', plant: '#14dcd2', decor: '#2a5fd0', food: '#d6f3ff' },
    dusk: { back: ['#0b0602', '#1f1006'], fish: ['#ff9a1f', '#ffb02e', '#ffc65a'], bubble: '#ff8a1a', water: '#e8650c', plant: '#ffd23a', decor: '#a8560f', food: '#fff0cc' },
    night: { back: ['#010703', '#05160b'], fish: ['#23d45c', '#3cec74', '#84f79a'], bubble: '#20c654', water: '#14994a', plant: '#b2f04a', decor: '#197a3c', food: '#e4ffe6' },
  };

  // Tank contents, as typed pictures. "@" in a rock is replaced by its filling.
  const R = String.raw;
  const ART = {
    rockBig: ['    .--~~-.', R`  .'@@@@@@@'-.`, R` (@@@@@@@@@@@)`, R`(@@@@@@@@@@@@@)`],
    rockSmall: ['  .-~-.', R` (@@@@@)`, R`(@@@@@@@)`],
    driftwood: [R`     \\        //`, R`  \\  \\  __.-//`, R`   \\-=~~==~~=~-.__`, R` .-=~~'     '~~==~-.`],
    bonsai: [R`    .:%%:.`, R`  .:%%%%%%:.  .::.`, R`   ':%%%%:'\ :%%%:`, R`       \\  \\/'`, R`        ))_//`, R`       //~'`, R`      ((`, R`    _/||\_`],
    castle: [R`           |>`, R`     |>   /^\   |>`, R`    /^\  [:::] /^\ `, R`   [_:_]_|: :|_[_:_]`, R`   |: :|"""""""|: :|`, R`   |:  |  .-.  |  :|`, R`   |:__|__| |__|__:|`],
    chest: [R`   .-----.`, R`  /_=_=_=_\ `, R`  *$*$*$*$*`, R` [===(#)===]`, R` [_________]`],
    urns: [R`   _`, R`  )=(`, R` /   \    _`, R`(     )  )=(`, R` \   /  (   )`, R`  '-'    '-'`],
  };
  const FILL = { stone: '.', lava: '#', quartz: '^', glass: '*' };
  const FLOOR = { sand: ['.', '.', ','], white: [':', '.', ':'], black: ['-', '.', '-'], gravel: ['o', '.', 'o'] };

  Tank.buildOldSchool = ({ canvas, life, decor }) => {
    const g = canvas.getContext('2d');
    let W = 1, H = 1, OX = 0, OY = 0, dots = 1; // the water: its size and its corner, in dots; and dots per pixel
    let unit = 1, half = 1; // unit: pixels per tank unit, half: half the visible width

    // --- marks -------------------------------------------------------------------
    // Each mark is drawn once with its glow, then stamped wherever it is needed.
    const stamps = new Map(), pen = document.createElement('canvas').getContext('2d');
    const stamp = (text, color, em) => {
      const key = `${em}|${color}|${text}`;
      let s = stamps.get(key);
      if (s) return s;
      if (stamps.size > 400) stamps.clear();
      const lines = text.split('\n'), glow = em * 0.2, step = em * 1.02, single = lines.length === 1;
      const ring = text === 'o', thick = ring ? 1 : single ? em * 0.075 : em * 0.02; // bubbles stay thin so the middle shows
      pen.font = `${ring ? 'normal' : 'bold'} ${em}px ${FONT}`;
      const box = pen.measureText(text), wide = Math.max(...lines.map((l) => pen.measureText(l).width));
      // A single mark is measured by its ink, so it can be fitted exactly in any font.
      const left = single ? box.actualBoundingBoxLeft : 0, up = single ? box.actualBoundingBoxAscent : em * 0.8;
      const w = (single ? left + box.actualBoundingBoxRight : wide) + thick, h = (single ? up + box.actualBoundingBoxDescent : step * lines.length) + thick;
      const c = document.createElement('canvas'), p = c.getContext('2d'), pad = glow * 2;
      c.width = Math.ceil(w + pad * 2); c.height = Math.ceil(h + pad * 2);
      Object.assign(p, { font: pen.font, fillStyle: color, strokeStyle: color, lineWidth: thick, lineJoin: 'round', shadowColor: color, shadowBlur: glow * 1.6 });
      lines.forEach((l, i) => {
        const x = pad + thick / 2 + left, y = pad + thick / 2 + up + i * step;
        p.strokeText(l, x, y);
        p.shadowBlur = 0; p.fillText(l, x, y); p.shadowBlur = glow * 1.6;
      });
      stamps.set(key, (s = { c, w, h, pad }));
      return s;
    };
    // Fit one mark into a w by h box centred on x, y.
    const mark = (ch, color, x, y, w, h, turn = 0, alpha = 1) => {
      const s = stamp(ch, color, Math.max(w, h) > 40 ? 140 : 56), kx = w / s.w, ky = h / s.h;
      const c = Math.cos(turn), n = Math.sin(turn);
      g.globalAlpha = alpha;
      g.setTransform(c * kx, n * kx, -n * ky, c * ky, x, y);
      g.drawImage(s.c, -s.w / 2 - s.pad, -s.h / 2 - s.pad);
    };
    // A typed picture standing on the floor. "at" runs from -1 (left glass) to 1 (right glass).
    const picture = (art, color, at, fill = '', alpha = 0.8) => {
      const em = Math.max(8, Math.round(unit * 0.3 * clamp(half / 8, 0.5, 1))), s = stamp(art.join('\n').replaceAll('@', fill), color, em);
      g.globalAlpha = alpha;
      g.setTransform(1, 0, 0, 1, clamp(X(at * half), OX + s.w / 2, OX + Math.max(s.w / 2, W - s.w / 2)), Y(0.42));
      g.drawImage(s.c, -s.w / 2 - s.pad, -s.h - s.pad);
    };

    // --- where things are ----------------------------------------------------------
    // A flat front view: nearer things spread out a little, heights stay put.
    const near = (z) => 15 / (15 - z);
    const X = (x, z = 0) => OX + W / 2 + x * near(z) * unit, Y = (y) => OY + H / 2 - (y - 4.75) * unit;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * ratio);
      canvas.height = Math.round(window.innerHeight * ratio);
      const o = Tank.opening();
      [W, H, OX, OY] = [o.w, o.h, o.x, o.y].map((v) => Math.round(v * ratio));
      dots = ratio;
      unit = H / (30 * Math.tan(Math.PI / 9)); // same scale as the 3D camera
      half = W / 2 / unit;
      stamps.clear();
    };
    window.addEventListener('resize', resize);
    resize();

    // --- fish ----------------------------------------------------------------------
    const kinds = Object.keys(Tank.SPECIES), moves = new WeakMap(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const drawFish = (f, dt, look) => {
      const shape = f.spec.shape || { deep: 0.2, belly: 0.2 }, thin = (shape.deep + shape.belly) * (f.fancy ? 1.3 : 1);
      const n = f.kind === 'shark' ? 9 : f.kind === 'kuhli' ? 7 : f.size < 0.72 ? 3 : thin > 0.6 ? 4 : 5;
      let m = moves.get(f);
      if (!m) moves.set(f, (m = { side: f.fwd.x < 0 ? -1 : 1, spin: 1, bend: null }));
      // Which way it faces on screen. Turning around, it curls through up or down, head first.
      const looping = f.act.loop > 0, quick = looping || !!f.act.stage;
      if (!looping && f.fwd.x * m.side < -0.2) { m.side *= -1; m.spin = (f.pos.y > 5 ? 1 : -1) * -m.side; }
      const tumbling = f.tumble > 0.4;
      if (tumbling) m.side = Math.cos(f.roll) < 0 ? -1 : 1;
      const aim = tumbling ? -f.roll : m.side > 0 ? -f.pitch : Math.PI + f.pitch;
      m.bend ||= new Array(n + 2).fill(aim);
      let d = wrap(aim - m.bend[0]);
      if (!tumbling && Math.abs(d) > 2 && Math.sign(d) !== m.spin) d += m.spin * TAU;
      m.bend[0] += clamp(d * (tumbling || quick ? 9 : 2.4), tumbling || quick ? -14 : -2.8, tumbling || quick ? 14 : 2.8) * dt;
      for (let i = 1; i < m.bend.length; i++) m.bend[i] += (m.bend[i - 1] - m.bend[i]) * (1 - Math.exp(-dt * 7.5));

      const scale = near(f.pos.z) * unit * Tank.smooth(0, 1, clamp(f.grow, 0, 1));
      const L = Math.max(f.size, 0.62) * 1.35 * scale, tall = Math.max(f.size, 0.62) * clamp(thin, 0.17, 0.8) * 1.3 * scale;
      if (L < 2) return;
      const color = look.fish[Math.max(0, kinds.indexOf(f.kind)) % look.fish.length], alpha = clamp(0.86 + f.pos.z * 0.07, 0.6, 1);
      // Walk from nose to tail, a mark at a time.
      const head = L * 0.23, seg = (L * 0.54) / n, tail = L * 0.23, spots = [];
      let x = 0, y = 0, cx = 0, cy = 0;
      for (let i = 0; i < n + 2; i++) {
        const long = i === 0 ? head : i > n ? tail : seg;
        const a = m.bend[i] + Math.sin(f.phase - i * 0.75) * (0.05 + 0.2 * (i / (n + 1)));
        const px = Math.cos(a) * long * 0.5, py = Math.sin(a) * long * 0.5;
        x -= px; y -= py;
        spots.push([x, y, a]);
        x -= px; y -= py;
      }
      cx = X(f.pos.x, f.pos.z) - x / 2; cy = Y(f.pos.y) - y / 2;
      // A dark body first, so a fish passing in front hides the one behind it.
      g.globalAlpha = 1;
      g.fillStyle = look.back[0];
      spots.forEach(([sx, sy, a], i) => {
        const long = i === 0 ? head : i > n ? tail * 0.6 : seg, high = i > n ? tall * 0.3 : i === 0 ? tall * 0.72 : tall * lerp(1, 0.42, Tank.smooth(0.3, 1.05, (i - 0.5) / n));
        g.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), cx + sx, cy + sy);
        g.beginPath();
        g.ellipse(0, 0, long * 0.8, high * 0.52, 0, 0, TAU);
        g.fill();
      });
      spots.forEach(([sx, sy, a], i) => {
        const px = cx + sx, py = cy + sy, c = Math.cos(a), s = Math.sin(a);
        const put = (ch, along, across, w, h, turn = 0) => mark(ch, color, px + c * along - s * across, py + s * along + c * across, w, h, a + turn, alpha);
        if (i === 0) {
          const h = tall * 0.74;
          put('(', -head * 0.2, 0, head * 0.42, h);
          if (f.gulp > 0 && Math.sin(f.gulp * 16) > -0.3) put('<', head * 0.24, 0, head * 0.44, h * 0.8); // munching
          else put(')', head * 0.26, 0, head * 0.42, h * 0.86);
          put('.', head * 0.04, 0, head * 0.13, head * 0.13);
        } else if (i > n) {
          put('<', tail * 0.24, 0, tail * 0.44, tall * 0.34);
          put('>', -tail * 0.22, 0, tail * 0.56, Math.max(tall * 0.62, tail * 0.7));
        } else {
          const u = (i - 0.5) / n, h = tall * lerp(1, 0.42, Tank.smooth(0.3, 1.05, u)); // fullest behind the head
          put(')', 0, 0, seg * 1.12, h);
          if (i === 4 && f.kind === 'shark') put('^', 0, m.side * -h * 0.95, seg * 2.4, h * 1.5, m.side > 0 ? 0 : Math.PI);
          if (i === 2 && thin > 0.6 && f.spec.tall) for (const k of [-1, 1]) put(k < 0 ? '\\' : '/', -seg, k * h * 0.72, seg * 1.2, h * 0.5); // tall fins
        }
      });
    };

    // --- plants, bubbles, floor, surface ----------------------------------------------
    const FLOORLINE = 0.42;
    const strand = (at, long, marks, color, t, seed, size = 0.5, wide = 0.15) => {
      const n = Math.round(long / size);
      for (let i = 0; i < n; i++) {
        const up = (i + 0.5) / n, sway = (Math.sin(t * 0.8 + seed - up * 2.4) * 0.34 + Math.sin(t * 0.47 + seed * 2) * 0.2) * up * up * long * 0.3;
        const lean = Math.sin(t * 0.8 + seed - up * 2.4) * 0.22 * up;
        mark(marks[i % marks.length], color, X(at * half + sway), Y(FLOORLINE + (i + 0.5) * size), unit * wide, unit * size * 1.06, lean, 0.95);
      }
    };
    const PLANTS = {
      tallGrass: [[-0.86, 3.6], [0.62, 4.4], [-0.8, 2.6], [0.68, 3.1], [0.92, 3.8], [-0.12, 2.4]],
      greenStems: [[-0.42, 2], [0.36, 1.6], [-0.38, 1.3], [0.4, 2.1]],
      redStems: [[0.8, 2.4], [-0.62, 1.8], [0.84, 1.7], [-0.66, 2.5]],
      broadLeaves: [[-0.24, 1], [0.5, 1.1], [-0.94, 0.9], [0.14, 0.8]],
    };
    const some = (list, amount) => list.slice(0, Math.ceil((amount * list.length) / (half < 5 ? 4 : 2))); // fewer on narrow screens

    const rnd = seeded(21), streams = [[0.19, 24], [-0.72, 9]].flatMap(([at, n]) =>
      Array.from({ length: n }, () => ({ at, a: rnd(), b: rnd(), c: rnd() })));
    const drawBubbles = (t, color) => {
      for (const b of streams) {
        const size = lerp(0.17, 0.46, b.b ** 2), p = (t * (0.045 + 0.02 * b.a + size * 0.05) + b.c) % 1, open = Tank.smooth(0, 0.6, p);
        const x = b.at * half + (Math.sin(t * (1.2 + b.a) + b.c * 40) * 0.12 + (b.a - 0.5) * 2.4) * open, w = unit * size * (0.7 + 0.4 * p);
        const px = X(x), py = Y(lerp(FLOORLINE + 0.2, Tank.SURFACE - 0.25, p)), a = Math.min(1, p * 20, (1 - p) * 30);
        mark('o', color, px, py, w, w, 0, a);
        if (size > 0.25) mark('.', color, px, py, w * 0.18, w * 0.18, 0, a);
      }
    };

    const drawFloor = (kind, carpet, look) => {
      const set = FLOOR[kind] || FLOOR.sand, step = 0.34, count = Math.ceil(half / step);
      for (let i = -count; i <= count; i++) {
        const k = Math.abs(noise(i * 7.3, 2)), ch = set[Math.abs(i * 7) % 3], big = ch === 'o' ? 0.15 : 0.075;
        mark(ch, look.decor, X(i * step), Y(0.3 - k * 0.24), unit * (ch === '-' ? 0.2 : big), unit * (ch === '-' ? 0.05 : ch === ':' ? 0.2 : ch === ',' ? 0.13 : big), 0, 0.8);
        if (carpet && noise(i * 0.31, 8) > (carpet > 1 ? -0.1 : 0.25)) mark(i % 2 ? '"' : "'", look.plant, X(i * step), Y(FLOORLINE + 0.08), unit * (i % 2 ? 0.16 : 0.06), unit * 0.2, 0, 0.6);
      }
    };

    // Rows of dashes that jump up and down a notch at a time, like an old game.
    const drawSurface = (t, color) => {
      const step = 0.44, count = Math.ceil(half / step);
      for (let i = -count; i <= count; i++) {
        const lift = Math.round(Math.sin(i * 0.62 + t * 1.1) * 1.2 + Math.sin(i * 0.23 - t * 0.7) * 0.8) * 0.07;
        for (const row of [0.07, -0.07]) mark('~', color, X(i * step), Y(Tank.SURFACE + lift + row), unit * 0.4, unit * 0.1, 0, 1);
      }
    };

    // The tank's border: a row of marks around the opening, over a dark band that hides what swims behind it.
    const drawBorder = (look, t) => {
      const { b, o, words } = Tank.typedBorder(), w = canvas.width, h = canvas.height, u = o.k * dots, color = look.water;
      if (!b.marks || b.screen) return;
      const middle = [OX + W / 2, OY + H / 2];
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.fillStyle = look.back[0];
      g.beginPath(); g.rect(0, 0, w, h);
      if (b.shape === 'round') g.ellipse(...middle, W / 2, H / 2, 0, 0, TAU); else g.rect(OX, OY, W, H);
      g.fill('evenodd');
      const [row, post, corner] = b.marks;
      if (b.shape === 'round') {
        const n = 40, r = W / 2 + 22 * u;
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU, s = u * (i % 4 ? 17 : 26); mark(row, i % 4 ? color : look.bubble, middle[0] + Math.cos(a) * r, middle[1] + Math.sin(a) * r, s, s, a); }
      } else {
        // How far each row sits from the opening: the middle of a thin border, close in on a thick one.
        const off = (v) => Math.min(v / 2, unit * 0.32), [l, r, top, low] = [OX, w - OX - W, OY, h - OY - H].map(off);
        const x0 = OX - l, x1 = OX + W + r, thin = !b.over && OY < unit * 0.2;
        const flat = { '-': 0.2, _: 0.2, '~': 0.45, '=': 0.6 }[row] || 1;
        for (const [y, d] of [[OY - top, top], [OY + H + low, low]]) {
          const high = Math.min(d * 1.24, unit * 0.3), n = Math.round(W / (high * 1.15)), step = W / n;
          for (let i = 0; i < n; i++) mark(row, color, OX + (i + 0.5) * step, y, step * 0.74, high * flat);
          if (!b.turning) for (const x of [x0, x1]) mark(corner, look.bubble, x, y, Math.min(l * 1.6, high * 1.2), thin ? high * 0.6 : high * 1.1);
        }
        const wide = Math.min(l * 1.24, unit * 0.26), n = Math.round(H / (unit * 0.36)), step = H / n;
        for (let i = 0; i < n; i++) for (const x of [x0, x1]) mark(post, color, x, OY + (i + 0.5) * step, post === '|' ? wide * 0.3 : wide, step * 0.74);
      }
      // Gears in the corners, turning.
      if (b.turning) for (const [x, y, d] of [[0, 0, 1], [1, 0, -1], [0, 1, -1], [1, 1, 1]]) {
        const r = OY * 0.62, px = lerp(r, w - r, x), py = lerp(r, h - r, y);
        for (let i = 0; i < 9; i++) {
          const a = d * t * 0.3 + (i / 9) * TAU;
          mark('=', look.bubble, px + Math.cos(a) * r * 0.86, py + Math.sin(a) * r * 0.86, r * 0.34, r * 0.3, a);
        }
        mark('O', look.bubble, px, py, r * 1.3, r * 1.3); mark('*', look.bubble, px, py, r * 0.7, r * 0.7, d * t * 0.3);
      }
      // Words: signs, titles and things to click. They keep inside the window.
      for (const s of words) {
        if (s.blink && t % 1 > 0.55) continue;
        const wide = Math.min(s.words.length * s.h * 0.56 * u, w * 0.9), high = Math.min(s.h * u, (wide / s.words.length) * 1.8), x = clamp(s.x * u, wide / 2 + 6 * u, w - wide / 2 - 6 * u), y = s.y * u;
        const c = Math.cos(s.turn || 0), n = Math.sin(s.turn || 0);
        g.setTransform(c, n, -n, c, x, y); g.globalAlpha = 1; g.fillStyle = look.back[0];
        g.fillRect(-wide / 2 - 5 * u, -high * 0.7, wide + 10 * u, high * 1.4);
        mark(s.words, look.food, x, y, wide, high * 0.8, s.turn || 0);
      }
    };

    return {
      draw(dt, t, mode) {
        const look = SCREENS[mode], now = decor.now;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = 1;
        const back = g.createLinearGradient(0, 0, 0, canvas.height);
        back.addColorStop(0, look.back[1]); back.addColorStop(1, look.back[0]);
        g.fillStyle = back;
        g.fillRect(0, 0, canvas.width, canvas.height);

        if (now.driftwood) picture(ART.driftwood, look.decor, -0.24);
        if (now.bonsai) picture(ART.bonsai, look.decor, 0.56);
        if (now.castle) picture(ART.castle, look.decor, 0.12);
        if (now.rocks && now.rocks !== 'none') {
          const glass = now.rocks === 'glass', own = glass && (Tank.GLASS_COLORS[now.glass] || (/^#/.test(now.glass) && now.glass));
          const tints = glass ? (own ? [own] : [Tank.GLASS_COLORS.ruby, Tank.GLASS_COLORS.amber, Tank.GLASS_COLORS.emerald]) : [look.decor];
          [['rockBig', -0.57], ['rockSmall', 0.8], ['rockSmall', -0.82]].forEach(([k, at], i) => picture(ART[k], tints[i % tints.length], at, FILL[now.rocks], glass ? 1 : 0.8));
        }
        if (now.urns) picture(ART.urns, look.decor, -0.4, '', 1);
        if (now.chest) picture(ART.chest, look.decor, 0.36, '', 1);
        drawFloor(now.floor, now.carpet, look);
        some(PLANTS.tallGrass, now.tallGrass).forEach(([at, h], i) => strand(at, h, [')', '('], look.plant, t, i * 1.7));
        some(PLANTS.greenStems, now.greenStems).forEach(([at, h], i) => strand(at, h, ['}', '{'], look.plant, t, i * 2.3 + 1));
        some(PLANTS.redStems, now.redStems).forEach(([at, h], i) => strand(at, h, ['*'], look.plant, t, i * 1.9 + 2, 0.26, 0.26));
        some(PLANTS.broadLeaves, now.broadLeaves).forEach(([at, h], i) => {
          for (const k of [-2, -1, 0, 1, 2]) {
            const a = k * 0.5 + Math.sin(t * 0.6 + i + k) * 0.06;
            mark(k < 0 ? '(' : k ? ')' : '|', look.plant, X(at * half + Math.sin(a) * h * 0.55), Y(FLOORLINE + Math.cos(a) * h * 0.5), unit * 0.14, unit * h * 0.8, a, 0.9);
          }
        });

        for (const f of [...life.fish, ...life.visitors].sort((a, b) => a.pos.z - b.pos.z)) drawFish(f, dt, look);
        if (now.bubbles) drawBubbles(t, look.bubble);
        for (const s of life.splashes.signs) mark(s.ch, look.food, X(s.x, s.z), Y(s.y), unit * s.size * 0.6, unit * s.size * 0.6, 0, s.alpha);
        // Splashes: bubbles dragged under, and drops flying up.
        for (const b of life.splashes.bits) mark(b.size > 0.06 ? 'o' : '.', look.bubble, X(b.x, b.z), Y(b.y), unit * b.size * 2.4, unit * b.size * 2.4);
        for (const r of life.splashes.rings) if (r.age > 0 && r.age < 0.7) for (let i = -3; i <= 3; i++) {
          const p = r.age / 0.7;
          mark(i ? "'" : '.', look.food, X(r.x + i * 0.5 * r.power * p, r.z), Y(Tank.SURFACE + (3 - Math.abs(i)) * 0.6 * r.power * p * (1 - p)), unit * 0.07, unit * 0.2, i * 0.3, 1 - p);
        }
        for (const p of life.flakes) mark('*', look.food, X(p.pos.x, p.pos.z), Y(p.pos.y), unit * 0.2 * p.size, unit * 0.2 * p.size, p.age * 0.6 + p.seed, clamp((45 - p.rest) / 4, 0, 1));
        drawSurface(t, look.water);
        drawBorder(look, t);
      },
    };
  };
})();
