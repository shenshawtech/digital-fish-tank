// The pinball border's game. Pull the plunger and one of the fish becomes the ball.
// Until then there is nothing in the water but fish: the bumpers and flippers come and go with the game.
// Everything here is measured like the borders are (see src/borders.js), from the corner of the window.
(() => {
  const { clamp, lerp } = Tank, { fade, round, disc, box, text } = Tank.brush;
  const KEY = 'digital-fish-tank-pinball', BALLS = 3, PLANE = 1.6; // how near the front glass they play
  const REST = 0.42, UP = -0.5; // how a flipper lies, and how far it swings
  const MONO = 'Consolas, Menlo, "DejaVu Sans Mono", "Courier New", monospace', LOUD = 'Impact, "Arial Black", sans-serif';
  const RAIL = '<><'.repeat(8); // typed fish, nose to tail
  const pick = (list) => list[Math.floor(Math.random() * list.length)], between = (a, b) => a + Math.random() * (b - a);

  // --- what the display says -----------------------------------------------------
  const ATTRACT = ['HOLD THE PLUNGER, LET GO', 'HIGH SCORE', 'THE FISH ARE THE PINBALLS', 'GARY DID NOT AGREE TO THIS'];
  const WHO = ['GARY', 'LINDA', 'GARY AGAIN']; // one for each ball
  const NEIGHBORS = ['SORRY, LINDA', 'SORRY, DOUG', 'EXCUSE ME, BARB', 'PARDON US, CAROL', 'COMING THROUGH, KEVIN'];
  const SAVED = ['BALL SAVED. GARY SIGHS', 'NICE TRY, GARY. BACK YOU GO'];
  const OVER = ['GAME OVER. GARY WANTS A LAWYER', 'GAME OVER. GARY NEEDS A NAP', 'GAME OVER. THE ROOM IS SPINNING'];

  // --- where everything is --------------------------------------------------------
  const plan = (o) => {
    const { x0, x1, y0, y1 } = o, w = x1 - x0, h = y1 - y0, tall = h > w, mid = (x0 + x1) / 2;
    const long = clamp(Math.min(w, h) * 0.2, 84, 130), R = long * 0.27, L = clamp(w * 0.13, 84, 125); // the fish's length, the ball's radius, a flipper
    const px = R * 1.35 + 9 + L * Math.cos(REST), py = y1 - 26 - L * Math.sin(REST), rise = (w / 2 - px) * 0.28, cut = R * 3.2;
    const gravity = clamp(h * 1.25, 450, 1100);
    return {
      ...o, R, L, long, gravity, top: y0 + 10, drain: y1 - 4,
      V: Math.sqrt(2 * gravity * h), // just fast enough to reach the top from the bottom
      pivots: [{ x: mid - px, y: py, way: 1 }, { x: mid + px, y: py, way: -1 }],
      rails: [[x0, py - rise, mid - px, py], [x1, py - rise, mid + px, py]],
      corners: [[x0, y0 + cut, x0 + cut, y0], [x1, y0 + cut, x1 - cut, y0]],
      lane: { x: x1 - R - 3, y: py - rise - R - 4 },
      bumpers: (tall ? [[0.5, 0.24, 1], [0.24, 0.35], [0.76, 0.35], [0.5, 0.47]] : [[0.5, 0.37, 1], [0.33, 0.5], [0.67, 0.5], [0.16, 0.33], [0.84, 0.33]])
        .map(([x, y, best], i) => ({ x: x0 + w * x, y: y0 + h * y, r: clamp(h * 0.08, 32, 48), points: best ? 250 : 100, color: ['#ffc928', '#e8202c', '#12b5b0', '#12b5b0', '#e8202c'][i] })),
      letters: [...'GARY'].map((ch, i) => ({ ch, x: x0 + w * (0.2 + i * 0.2), y: y0 + h * 0.13, r: R * 0.95 })),
    };
  };

  Tank.buildPinball = ({ life, view, canvas, busy }) => {
    const g = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, where = new THREE.Vector3();
    let best = 0;
    try { best = Math.max(0, Math.floor(+localStorage.getItem(KEY)) || 0); } catch { /* storage is off */ }

    // stage: rest (nobody is playing), load (a fish is on its way to the plunger), play, next (waiting for the next ball)
    let stage = 'rest', ball = null, balls = 0, score = 0, since = 0, clock = 0, shown = 0, pull = 0, pulling = false, tilted = false, saved = false, stuck = 0, sorry = 0;
    let lit = [0, 0, 0, 0, 0], got = [false, false, false, false], party = 0, nudges = [], message = '', until = 0, field = null, painted = '', dirty = true;
    const flip = [0, 1].map(() => ({ held: false, at: REST, speed: 0 })); // at: its angle now
    const active = () => document.body.dataset.border === 'pinball';
    const sound = (name, how) => Tank.sound.act(name, how);
    const say = (words, seconds = 2) => { message = words; until = clock + seconds; };
    const award = (points) => { score += points; };

    // The words on the display, and the number under them.
    const display = () => {
      if (clock < until) return [message, score];
      if (stage !== 'rest') return [tilted && stage === 'play' ? 'TILT' : `BALL ${balls + 1}: ${WHO[balls]}`, score];
      const line = ATTRACT[Math.floor(clock / 5) % ATTRACT.length];
      return [line, line === 'HIGH SCORE' ? best : score];
    };

    // --- the fish ------------------------------------------------------------------
    // Shrinks a fish by pretending it hasn't grown up yet, so it grows back by itself afterwards.
    const shrink = (f, size) => { f.grow = 0.5 - Math.sin(Math.asin(1 - 2 * clamp(size, 0.05, 0.98)) / 3); };
    const carry = (f, dt) => { // called for the ball every frame, in place of swimming
      if (!ball || ball.f !== f) { f.act = {}; return; }
      view.at(ball.x * field.k, ball.y * field.k, lerp(ball.z, PLANE, ball.in), f.pos);
      f.yaw += Math.atan2(Math.sin(-f.yaw), Math.cos(-f.yaw)) * (1 - Math.exp(-dt * 8));
      f.turn = 0; f.speed = 2.5;
      f.pitch += ball.spin * dt;
      f.fwd.set(Math.cos(f.yaw) * Math.cos(f.pitch), Math.sin(f.pitch), -Math.sin(f.yaw) * Math.cos(f.pitch));
      shrink(f, lerp(1, ball.size, ball.in));
    };
    // Lets it go, a little dizzy.
    const release = (dizzy) => {
      if (!ball) return;
      const f = ball.f;
      ball = null;
      f.pitch = Math.atan2(Math.sin(f.pitch), Math.cos(f.pitch));
      f.mood = 'cruise'; f.moodLeft = 8; f.speed = 0;
      if (!dizzy || !life.fish.includes(f)) { f.act = {}; return; }
      life.splashes.stars(f);
      let time = 0;
      f.act = { stage: 'dizzy', move(f, dt) {
        const low = Tank.groundY(f.pos.x, f.pos.z) + f.size * 0.3 + 0.3;
        f.pos.y = lerp(f.pos.y, low, 1 - Math.exp(-dt * 2));
        f.pitch = lerp(f.pitch, 0.3 * Math.sin(time * 5), 1 - Math.exp(-dt * 4));
        f.fwd.set(Math.cos(f.yaw) * Math.cos(f.pitch), Math.sin(f.pitch), -Math.sin(f.yaw) * Math.cos(f.pitch));
        if ((time += dt) > 2.2) f.act = {};
      } };
    };
    const load = () => {
      const free = life.fish.filter((f) => !f.act.move);
      if (!free.length) { say('NO FISH? NO GAME. TRY "FISH"', 3); return false; }
      if (stage === 'rest') { balls = 0; score = 0; got.fill(false); }
      // Gary is a goldfish if there is one.
      const gold = free.filter((f) => f.kind === 'goldfish'), f = balls !== 1 && gold.length ? gold[0] : pick(free);
      view.see(f.pos, where);
      ball = { f, x: where.x / field.k, y: where.y / field.k, z: f.pos.z, vx: 0, vy: 0, spin: 0, in: 0, from: null, size: Math.min(1, field.long / (f.size * view.scale(PLANE) / field.k)) };
      ball.from = { x: ball.x, y: ball.y };
      f.act = { stage: 'ball', loop: 1, move: carry }; // "loop" tells the old school view it may be upside down
      f.squash = 0;
      stage = 'load'; since = 0; tilted = saved = false; nudges = [];
      say(balls ? `BALL ${balls + 1}: ${WHO[balls]}` : matchMedia('(pointer: coarse)').matches ? 'TAP LEFT OR RIGHT TO FLIP' : 'FLIP: CLICK A SIDE, OR ARROW KEYS', balls ? 2 : 4);
      document.getElementById('hint').classList.add('gone');
      return true;
    };
    const fire = () => {
      ball.in = 1; ball.x = field.lane.x; ball.y = field.lane.y;
      ball.vx = 0; ball.vy = -(0.86 + 0.4 * pull) * field.V; ball.spin = 5;
      stage = 'play'; since = 0; stuck = 0; pulling = false;
      sound('launch', pull);
    };
    const drain = () => {
      if (since < 9 && !saved && !tilted) { // too soon to be fair
        saved = true;
        ball.y = field.drain - field.R; ball.vy = -0.95 * field.V; ball.vx = between(-0.3, 0.3) * field.V;
        say(pick(SAVED)); sound('save');
        return;
      }
      release(true);
      for (const p of flip) p.held = false;
      since = 0;
      if (++balls < BALLS) { stage = 'next'; say(tilted ? 'GARY HAS LEFT THE MACHINE' : 'DOWN THE FILTER', 1.8); sound('drain'); return; }
      stage = 'rest'; clock = 0;
      if (score > best) {
        best = score;
        try { localStorage.setItem(KEY, best); } catch { /* still a high score */ }
        say('HIGH SCORE! GARY WANTS HALF', 8); sound('gary');
      } else { say(pick(OVER), 8); sound('over'); }
    };

    // --- the game --------------------------------------------------------------------
    // Keeps the ball off a wall from a to b. move: how the wall moves at a distance along it.
    const wall = (ax, ay, bx, by, thick, bounce, move) => {
      const dx = bx - ax, dy = by - ay, t = clamp(((ball.x - ax) * dx + (ball.y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      let nx = ball.x - (ax + dx * t), ny = ball.y - (ay + dy * t);
      const far = Math.hypot(nx, ny) || 0.01, over = field.R + thick - far;
      if (over <= 0) return 0;
      nx /= far; ny /= far;
      ball.x += nx * over; ball.y += ny * over;
      const [mx, my] = move ? move(t) : [0, 0], into = (ball.vx - mx) * nx + (ball.vy - my) * ny;
      if (into < 0) { ball.vx -= (1 + bounce) * into * nx; ball.vy -= (1 + bounce) * into * ny; }
      return -into;
    };
    const tip = (i) => { const p = field.pivots[i], a = flip[i].at; return [p.x + p.way * Math.cos(a) * field.L, p.y + Math.sin(a) * field.L]; };
    const swing = (dt) => flip.forEach((p, i) => {
      const was = p.at, rate = (field.V / field.L) * 1.05;
      p.at = p.held && !tilted ? Math.max(UP, p.at - rate * dt) : Math.min(REST, p.at + rate * 0.6 * dt);
      p.speed = ((p.at - was) / dt) * field.pivots[i].way;
    });
    const move = (dt) => {
      const { R, V, x0, x1, top, L } = field;
      ball.vy += field.gravity * dt;
      const fast = Math.hypot(ball.vx, ball.vy), most = V * 1.3;
      if (fast > most) { ball.vx *= most / fast; ball.vy *= most / fast; }
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      if (ball.x < x0 + R) { ball.x = x0 + R; ball.vx = Math.abs(ball.vx) * 0.7; }
      if (ball.x > x1 - R) { ball.x = x1 - R; ball.vx = -Math.abs(ball.vx) * 0.7; }
      if (ball.y < top + R) { ball.y = top + R; ball.vy = Math.abs(ball.vy) * 0.6; }
      for (const c of field.corners) wall(...c, 0, 0.95);
      for (const r of field.rails) wall(...r, 4, 0.35);
      field.pivots.forEach((p, i) => {
        const [tx, ty] = tip(i), turn = flip[i].speed;
        wall(p.x, p.y, tx, ty, 9, 0.3, (t) => [-turn * (ty - p.y) * t, turn * (tx - p.x) * t]);
      });
      field.bumpers.forEach((b, i) => {
        const nx = ball.x - b.x, ny = ball.y - b.y, far = Math.hypot(nx, ny) || 0.01;
        if (far >= b.r + R) return;
        const a = Math.atan2(ny, nx) + between(-0.12, 0.12), kick = V * 0.58; // never quite the same way twice
        ball.x = b.x + (nx / far) * (b.r + R); ball.y = b.y + (ny / far) * (b.r + R);
        ball.vx = Math.cos(a) * kick + ball.vx * 0.2; ball.vy = Math.sin(a) * kick + ball.vy * 0.2;
        ball.f.squash = 0.7; ball.f.gulp = 0.5;
        ball.spin = clamp(-ball.vx / R, -9, 9);
        if (tilted) return;
        lit[i] = 1; award(b.points);
        sound('bumper', { i, pan: clamp((b.x - x0) / (x1 - x0), 0, 1) * 1.2 - 0.6 });
      });
      if (!tilted) field.letters.forEach((l, i) => {
        if (got[i] || Math.hypot(ball.x - l.x, ball.y - l.y) > R + l.r) return;
        got[i] = true; award(500); sound('letter', i);
        if (got.every(Boolean)) { got.fill(false); party = 1.6; award(5000); say('G-A-R-Y! HE IS FURIOUS', 2.5); sound('gary'); }
      });
    };
    const bump = () => { // into the neighbors
      if (sorry > 0 || tilted) return;
      for (const o of life.fish) {
        if (o === ball.f || o.act.move) continue;
        view.see(o.pos, where);
        if (Math.hypot(where.x / field.k - ball.x, where.y / field.k - ball.y) > field.R * 1.6) continue;
        sorry = 4; o.squash = 0.6; o.gulp = 0.6; award(50);
        if (clock > until) say(pick(NEIGHBORS), 1.6);
        sound('bump');
        return;
      }
    };

    // --- drawing ---------------------------------------------------------------------
    const capsule = (ax, ay, bx, by, wide, color) => { g.strokeStyle = color; g.lineWidth = wide; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); };
    const glow = (x, y, r, color, a) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, color); f.addColorStop(1, 'rgb(255 255 255 / 0)'); g.globalAlpha = a; g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = shown; };
    const paintField = () => {
      g.globalAlpha = shown;
      for (const [ax, ay, bx, by] of [...field.rails, ...field.corners]) { // chrome wire
        capsule(ax, ay + 3, bx, by + 3, 9, 'rgb(0 20 30 / .35)'); capsule(ax, ay, bx, by, 8, '#6d7a82'); capsule(ax, ay - 1, bx, by - 1, 4, '#dfe8ec');
      }
      field.letters.forEach((l, i) => {
        const on = got[i] || (party > 0 && Math.floor(party * 8 + i) % 2);
        if (on) glow(l.x, l.y, l.r * 2.2, '#ffd84a', shown * 0.7);
        g.save(); g.translate(l.x, l.y); disc(g, l.r, '#dfe8ec'); disc(g, l.r * 0.86, on ? '#ffe066' : 'rgb(20 50 70)'); g.restore();
        text(g, l.ch, l.x, l.y + 1, l.r * 1.25, { color: on ? '#a3120f' : '#8fb4c4', font: LOUD, weight: 'normal' });
      });
      field.bumpers.forEach((b, i) => {
        const on = lit[i];
        if (on > 0.02) glow(b.x, b.y, b.r * 2.6, b.color, shown * on);
        g.save(); g.translate(b.x, b.y);
        g.save(); g.translate(0, b.r * 0.16); disc(g, b.r * 1.02, 'rgb(0 20 30 / .4)'); g.restore();
        disc(g, b.r, round(g, b.r, '#ffffff', '#cfd8dc', '#77858c'));
        disc(g, b.r * 0.84, b.color);
        g.fillStyle = 'rgb(255 255 255 / .92)'; g.beginPath(); // a star on the cap
        for (let j = 0; j < 16; j++) { const a = (j / 16) * Math.PI * 2, r = b.r * (j % 2 ? 0.5 : 0.78); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.fill();
        if (on > 0.02) { g.globalAlpha = shown * on * 0.75; disc(g, b.r, '#fffbe0'); g.globalAlpha = shown; }
        text(g, on > 0.15 ? 'DING' : b.points, 0, 1, b.r * 0.5, { color: '#7a0f14', font: LOUD, weight: 'normal' });
        g.restore();
      });
      field.pivots.forEach((p, i) => {
        const [x, y] = tip(i);
        capsule(p.x, p.y + 4, x, y + 4, 20, 'rgb(0 20 30 / .35)'); capsule(p.x, p.y, x, y, 20, tilted ? '#777' : '#d01722'); capsule(p.x, p.y, x, y, 11, '#fff6dd');
        g.save(); g.translate(p.x, p.y); disc(g, 9, round(g, 9, '#fff', '#aab4b9', '#59656b')); g.restore();
      });
      g.globalAlpha = 1;
    };
    const paintPlunger = () => {
      const { x, y } = Tank.pinParts(field).plunger, down = pull * 24;
      box(g, x - 3, y - 34, 6, 30 + down, 2, fade(g, x - 3, 0, x + 3, 0, [[0, '#7b878d'], [0.4, '#fff'], [1, '#59656b']]));
      g.strokeStyle = '#c9d3d8'; g.lineWidth = 2.5; g.beginPath(); // the spring bunches up
      for (let i = 0; i <= 8; i++) g.lineTo(x + (i % 2 ? 9 : -9), y - 32 + down * 0.9 + (i * (22 - down * 0.45)) / 8);
      g.stroke();
      g.save(); g.translate(x, y + down); disc(g, 15, '#300'); disc(g, 14, round(g, 14, '#ffb3a6', '#e0201b', '#6b0505')); g.restore();
    };
    const paintDisplay = ([words, number]) => {
      const s = Tank.pinParts(field).display, big = s.h * 0.5;
      const amber = '#ff9a1f', n = number.toLocaleString('en-US');
      text(g, words, s.x + s.w / 2, s.y + s.h * 0.27, s.h * 0.29, { color: amber, font: MONO, max: s.w - 20 });
      text(g, n, s.x + s.w / 2, s.y + s.h * 0.69, big, { color: '#ffb84d', font: MONO, max: s.w - 20 });
      // Made of dots.
      g.fillStyle = 'rgb(20 6 0 / .55)';
      for (let x = s.x; x < s.x + s.w; x += 2.6) g.fillRect(x, s.y, 0.8, s.h);
      for (let y = s.y; y < s.y + s.h; y += 2.6) g.fillRect(s.x, y, s.w, 0.8);
    };
    const paint = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(innerWidth * ratio), H = Math.round(innerHeight * ratio);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
      if (!active()) return;
      g.scale(ratio * field.k, ratio * field.k);
      if (shown > 0.01) paintField();
      paintPlunger();
      paintDisplay(display());
    };

    // --- playing it --------------------------------------------------------------------
    const live = () => active() && (stage === 'play' || stage === 'load');
    const hold = (side, down) => {
      const p = flip[side];
      if (down && !p.held && stage === 'play' && !tilted) sound('flip', side);
      p.held = down && live();
    };
    const plunge = (down) => {
      if (!down) { pulling = false; return; }
      if (!active() || !field || stage === 'play' || pulling) return;
      if (stage !== 'load' && !load()) return;
      pulling = true;
    };
    const nudge = () => {
      if (!active()) return;
      view.bonk(); sound('nudge');
      if (stage !== 'play') { if (stage === 'rest') say("TILT. YOU WEREN'T EVEN PLAYING", 3); return; }
      if (tilted) return;
      nudges = [...nudges.filter((t) => clock - t < 5), clock];
      if (nudges.length > 2) { tilted = true; say('TILT! GARY IS SEASICK', 4); sound('tilt'); return; }
      ball.vx += pick([-1, 1]) * field.V * 0.2; ball.vy -= field.V * 0.16;
      say(nudges.length > 1 ? 'GARY SAW THAT' : 'HEY. EASY', 1.5);
    };
    const KEYS = { ArrowLeft: 0, z: 0, Z: 0, ArrowRight: 1, '/': 1 };
    addEventListener('keydown', (e) => {
      if (!active() || busy() || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('textarea, input')) return;
      if (e.key in KEYS && live()) hold(KEYS[e.key], true);
      else if (e.key === 'ArrowDown') plunge(true);
      else if (e.key === 'ArrowUp' && stage === 'play') { if (!e.repeat) nudge(); } else return;
      e.preventDefault();
    });
    addEventListener('keyup', (e) => { if (e.key in KEYS) hold(KEYS[e.key], false); else if (e.key === 'ArrowDown') plunge(false); });
    const letGo = () => { hold(0, false); hold(1, false); plunge(false); };
    addEventListener('blur', letGo);

    return {
      hold, plunge, nudge,
      // A press on the water. While a fish is in play it works the flipper on that side instead of feeding.
      tap(e) {
        if (!active()) return false;
        if (stage !== 'play' && stage !== 'load') return stage !== 'rest' ? since < 1 : balls === BALLS && clock < 1; // a flip that came too late isn't dinner
        const side = e.clientX < innerWidth / 2 ? 0 : 1;
        hold(side, true);
        const up = (u) => { if (u.pointerId !== e.pointerId) return; hold(side, false); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
        addEventListener('pointerup', up); addEventListener('pointercancel', up);
        return true;
      },
      // A different border: everybody out.
      reset() {
        release(false);
        stage = 'rest'; clock = until = shown = pull = score = balls = party = 0; pulling = tilted = false; dirty = true;
        flip.forEach((p) => { p.held = false; p.at = REST; });
      },
      update(dt) {
        if (!active()) { if (dirty) { dirty = false; paint(); } return; }
        const o = Tank.borderLayout(), key = `${o.w} ${o.h} ${o.k}`, before = field;
        if (!field || field.key !== key) {
          field = { ...plan(o), key };
          if (ball && before) for (const p of [ball, ball.from]) { // the window changed size in the middle of a game
            p.x = lerp(field.x0, field.x1, (p.x - before.x0) / (before.x1 - before.x0));
            p.y = lerp(field.y0, field.y1, (p.y - before.y0) / (before.y1 - before.y0));
          }
          dirty = true;
        }
        clock += dt; since += dt; sorry -= dt; party = Math.max(0, party - dt);
        lit = lit.map((v) => v * Math.exp(-dt * 5));
        if (ball && !life.fish.includes(ball.f)) { ball = null; stage = 'next'; since = 0; say('THE BALL WAS REMOVED', 3); } // taken out of the tank
        if (stage === 'load') {
          ball.in = Math.min(1, since / 0.8);
          const s = Tank.smooth(0, 1, ball.in);
          ball.x = lerp(ball.from.x, field.lane.x, s); ball.y = lerp(ball.from.y, field.lane.y + pull * 8, s);
          ball.spin = lerp(ball.spin, 0, 0.1);
          if (pulling || pull < 0.35) pull = Math.min(1, pull + dt * 0.9); // a quick tap still pulls it back a little
          else if (ball.in === 1) fire();
        } else pull = Math.max(0, pull - dt * 9);
        if (stage === 'play') {
          const steps = Math.max(4, Math.ceil((field.V * 1.3 * dt) / (field.R * 0.4)));
          for (let i = 0; i < steps; i++) { swing(dt / steps); move(dt / steps); }
          ball.spin = lerp(ball.spin, clamp(-ball.vx / field.R, -7, 7), 1 - Math.exp(-dt * 2));
          stuck = Math.hypot(ball.vx, ball.vy) < 20 && !flip.some((p) => p.held) ? stuck + dt : 0;
          if (stuck > 1.5) { stuck = 0; ball.vy = -0.6 * field.V; ball.vx = between(-0.3, 0.3) * field.V; }
          bump();
          if (ball.y > field.drain) drain();
        } else swing(dt);
        if (stage === 'next' && since > 45) { stage = 'rest'; score = 0; clock = 0; } // they wandered off
        const want = stage === 'load' || stage === 'play' || (stage === 'next' && since < 5) || (stage === 'rest' && balls === BALLS && clock < 1.5) ? 1 : 0;
        shown = calm ? want : clamp(shown + Math.sign(want - shown) * dt * 2, 0, 1);
        // Nothing to repaint while it only waits.
        const now = `${display()} ${shown} ${pull}`;
        if (shown > 0 || dirty || now !== painted) { painted = now; dirty = false; if (!document.body.classList.contains('old-school')) paint(); else dirty = true; }
      },
      // The same game for the old school view.
      typed(o) {
        if (!field) return [];
        const s = Tank.pinParts(o).display, [words, number] = display(), digits = number.toLocaleString('en-US'), mid = s.x + s.w / 2;
        const list = [{ words, x: mid, y: s.y + s.h * 0.27, h: Math.min(22, (s.w / words.length) * 1.7) }];
        [...digits].forEach((ch, i) => list.push({ words: ch, x: mid + (i - (digits.length - 1) / 2) * 20, y: s.y + s.h * 0.72, h: ch === ',' ? 14 : 30 }));
        if (shown < 0.5) return list;
        for (const [ax, ay, bx, by] of field.rails) list.push({ words: RAIL, x: (ax + bx) / 2, y: (ay + by) / 2, h: Math.hypot(bx - ax, by - ay) / RAIL.length / 0.56, turn: Math.atan((by - ay) / (bx - ax)) });
        field.letters.forEach((l, i) => list.push({ words: got[i] || (party > 0 && Math.floor(party * 8 + i) % 2) ? `[${l.ch}]` : l.ch.toLowerCase(), x: l.x, y: l.y, h: 34 }));
        field.bumpers.forEach((b, i) => list.push({ words: lit[i] > 0.15 ? '*DING*' : `(${b.points})`, x: b.x, y: b.y, h: b.r * (lit[i] > 0.15 ? 0.8 : 0.7) }));
        field.pivots.forEach((p, i) => { const [x, y] = tip(i); list.push({ words: '(===)', x: (p.x + x) / 2, y: (p.y + y) / 2, h: field.L / 5 / 0.56, turn: Math.atan((y - p.y) / (x - p.x)) }); });
        return list;
      },
      get state() { return { stage, ball, score, balls, tilted, best, field }; },
    };
  };
})();
