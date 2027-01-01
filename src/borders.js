// The borders you can put around the tank. Each one listed in Tank.BORDERS appears in the picker.
//
// Every number is in units: 1 unit is about a pixel on a screen 900 pixels wide. Settings:
//   rim, side, base   top trim, corner posts and bottom trim
//   look, color       trim made of "plastic", "wood", "metal" or "glass", in a light, middle and dark shade
//   air               gap between the rim and the water
//   fit               instead of rim, side and base: works out the four edges from the window's size
//   shape             "round" or "tube" for an opening that isn't square
//   frame             paints the whole frame itself, in place of the trim
//   over              paints on top of the frame and glass
//   parts             things that move: kinds are in Tank.PARTS, movements in css/style.css
//   spots             places to click, and what they do (see ACTS in src/antics.js). With "hold" it is told about
//                     the press and the release; "quiet" ones stay out of the usage log
//   marks, typed      how the old school view draws it: [rows, sides, corners], and words
//   screen            the old school view keeps the real frame, because it looks good on a screen
(() => {
  const { seeded } = Tank, { fade, trim, round, disc, box, text, rivet } = Tank.brush;
  const TAU = Math.PI * 2, SERIF = 'Georgia, "Times New Roman", serif', LOUD = 'Impact, "Arial Black", sans-serif', HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
  const BRASS = ['#ffe9a6', '#b9822f', '#573510'], STEEL = ['#fbfdfe', '#a9b4ba', '#5b666c'], WOOD = { look: 'wood', color: ['#a5683a', '#754221', '#3f2010'], grain: '#241005' };
  // A shape clipped to the page, turned, with a shadow under it: for paper and tape.
  const sheet = (g, x, y, turn, draw) => {
    g.save(); g.translate(x, y); g.rotate(turn);
    g.shadowColor = 'rgb(0 0 0 / .45)'; g.shadowBlur = 8 * g.getTransform().a; g.shadowOffsetY = 3 * g.getTransform().a;
    draw(() => { g.shadowColor = 'transparent'; });
    g.restore();
  };
  // Television and microwave: controls on the right, or below the screen when the window is tall.
  const wide = (w, h) => w > h;
  const controls = ({ w, h, bar, x1, y1 }, tall) => (wide(w, h) ? { x: x1, y: 0, w: w - x1, h, side: true } : { x: 0, y: h - bar - tall, w, h: tall });
  // Submarine and washing machine: the biggest circle that fits, sitting "low" units above the bottom.
  const circle = (w, h, { top, low, side }) => {
    const d = Math.min(w - side * 2, h - top - low), spare = h - top - low - d;
    return { top: top + spare / 2, bottom: low + spare / 2, left: (w - d) / 2, right: (w - d) / 2 };
  };
  const ring = (g, o, size, stops) => { // a round rim that catches the light from above
    g.strokeStyle = fade(g, 0, o.y0 - size, 0, o.y1 + size, stops); g.lineWidth = size * 2; o.edge(); g.stroke();
  };

  // --- pinball machine ---------------------------------------------------------------------
  // The playfield, the plunger and the words on the display are in src/pinball.js.
  Tank.pinParts = ({ w, h, x0, x1, y1 }) => ({
    sign: wide(w, h) ? { x: 10, y: 10, w: w * 0.55 - 14, h: 84 } : { x: 10, y: 10, w: w - 20, h: 88 },
    display: wide(w, h) ? { x: w * 0.55 + 6, y: 14, w: w * 0.45 - 20, h: 76 } : { x: 14, y: 108, w: w - 28, h: 62 },
    plunger: { x: x1 - 30, y: y1 + 42 },
    flippers: [{ x: x0 + 34, y: y1 + 32 }, { x: x1 - 96, y: y1 + 32 }],
  });
  const paintPinball = (g, o) => {
    const { w, h, x0, x1, y0, y1, k } = o, p = Tank.pinParts(o), s = g.getTransform().a, CREAM = '#fff1c9', RED = '#c4141f';
    // The cabinet: red with yellow bolts of lightning, and a steel rail either side of the glass.
    g.fillStyle = fade(g, 0, 0, 0, h, [[0, '#d21c27'], [1, '#7d0a12']]); g.fillRect(0, 0, w, h);
    for (const [edge, side] of [[0, x0], [w, x1]]) {
      const a = Math.min(edge, side), room = Math.abs(side - edge) - 12, x = edge ? a + 12 : a;
      g.fillStyle = '#ffc928';
      for (let y = y0 + 20; y < y1 - 60; y += 150) {
        g.beginPath();
        for (const [u, v] of [[0.62, 0], [0.12, 62], [0.46, 62], [0.3, 118], [0.9, 46], [0.54, 46], [0.86, 0]]) g.lineTo(x + room * u, y + v);
        g.closePath(); g.fill();
      }
      const rail = edge ? x1 : x0 - 12;
      g.fillStyle = fade(g, rail, 0, rail + 12, 0, [[0, '#5b666c'], [0.3, '#fbfdfe'], [0.6, '#a9b4ba'], [1, '#49545a']]); g.fillRect(rail, y0 - 8, 12, y1 - y0 + 16);
    }
    // The lit glass on top.
    g.fillStyle = '#14070a'; g.fillRect(0, 0, w, y0 - 4);
    g.fillStyle = fade(g, 0, y0 - 9, 0, y0, [[0, '#fbfdfe'], [0.5, '#a9b4ba'], [1, '#49545a']]); g.fillRect(0, y0 - 9, w, 9);
    const c = p.sign, cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    g.save();
    g.beginPath(); g.roundRect(c.x, c.y, c.w, c.h, 6); g.clip();
    g.fillStyle = fade(g, 0, c.y, 0, c.y + c.h, [[0, '#0b3a7a'], [1, '#0fa3a8']]); g.fillRect(c.x, c.y, c.w, c.h);
    g.fillStyle = 'rgb(255 214 92 / .3)';
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w); g.lineTo(cx + Math.cos(a + 0.17) * w, cy + Math.sin(a + 0.17) * w); g.fill(); }
    const big = Math.min(52, c.w * 0.135), tx = cx + Math.min(44, c.w * 0.08);
    g.save(); g.translate(tx, cy - 6); g.rotate(-0.03); g.lineJoin = 'round';
    g.font = `${big}px ${LOUD}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [color, size] of [['#3a0508', 13], [RED, 8]]) { g.strokeStyle = color; g.lineWidth = size; g.strokeText('TILTAPIA', 0, 0); }
    text(g, 'TILTAPIA', 0, 0, big, { color: fade(g, 0, -big / 2, 0, big / 2, [[0, '#fffbe0'], [0.5, '#ffd84a'], [1, '#ff9a1f']]), font: LOUD, weight: 'normal' });
    g.restore();
    text(g, 'STARRING GARY (he did not agree to this)', tx, c.y + c.h - 11, 12, { color: '#fff', max: c.w * 0.72 });
    // Gary, mid-flight and unhappy about it.
    g.save(); g.translate(c.x + Math.min(66, c.w * 0.12), cy + 2); g.rotate(-0.3); g.scale(0.9, 0.9);
    g.fillStyle = '#ff8a24'; g.strokeStyle = '#7a2c00'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(-18, 0); g.lineTo(-44, -20); g.lineTo(-36, 0); g.lineTo(-44, 20); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-10, -18); g.lineTo(-2, -32); g.lineTo(12, -18); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(4, 0, 27, 21, 0, 0, TAU); g.fill(); g.stroke();
    g.save(); g.translate(14, -6); disc(g, 9.5, '#7a2c00'); disc(g, 8, '#fff'); g.translate(1, 1); disc(g, 2.8, '#111'); g.restore();
    g.fillStyle = '#4a1200'; g.beginPath(); g.ellipse(22, 9, 4, 5.5, 0, 0, TAU); g.fill();
    g.restore();
    g.restore();
    box(g, c.x, c.y, c.w, c.h, 6, null, '#ffc928', 2.5);
    const d = p.display;
    box(g, d.x - 4, d.y - 4, d.w + 8, d.h + 8, 6, '#0a0302', '#8a949a', 2.5);
    // The apron: flipper buttons, the plunger's slot, and the fine print.
    g.fillStyle = fade(g, 0, y1, 0, h, [[0, '#3a3f4a'], [0.1, '#1a1d25'], [1, '#08090d']]); g.fillRect(0, y1, w, h - y1);
    g.fillStyle = fade(g, 0, y1, 0, y1 + 7, [[0, '#fbfdfe'], [0.5, '#a9b4ba'], [1, '#49545a']]); g.fillRect(0, y1, w, 7);
    p.flippers.forEach((b, i) => {
      g.save(); g.translate(b.x, b.y); disc(g, 22, '#000'); disc(g, 20, round(g, 20, '#fff', '#a9b4ba', '#49545a')); disc(g, 15, round(g, 15, '#ffb3a6', RED, '#6b0505'));
      g.fillStyle = CREAM; g.beginPath(); for (const [x, y] of [[-6, 0], [4, -6], [4, 6]]) g.lineTo(i ? -x : x, y); g.fill(); g.restore();
    });
    box(g, p.plunger.x - 17, y1 + 7, 34, Math.min(78, h - y1 - 9), 8, '#000', '#8a949a', 2);
    text(g, 'NO FISH WERE CONSULTED', w / 2, y1 + 32, 17, { color: '#ffc928', font: LOUD, weight: 'normal', max: w - 300 });
    const room = (w - 700 / k) / 2; // beside the row of buttons
    if (room > 190) {
      const card = (x, half, title, lines) => {
        g.save(); g.translate(x, h - 37); g.rotate(-0.012); box(g, -half, -31, half * 2, 62, 2, CREAM, '#8b7a45', 1);
        text(g, title, 0, -20, 13, { color: RED, font: LOUD, weight: 'normal' });
        lines.forEach((l, i) => text(g, l, 0, -4 + i * 13, 11, { color: '#222', max: half * 2 - 10 })); g.restore();
      };
      card(room / 2, 88, 'INSTRUCTIONS', ['1. Pull plunger. 2. Flip fish.', '3. Apologize to fish.', 'Shaking machine upsets Gary.']);
      card((w - room + p.plunger.x - 17) / 2, 70, '1 PLAY: 25\u00a2', ["Gary's share: 0\u00a2", 'Replay at 1,000,000', '(Gary is not worried)']);
    }
  };

  // --- Windows 95 -----------------------------------------------------------------------
  const bevel = (g, x, y, w, h, sunk) => {
    const t = 1.5, [a, b] = sunk ? ['#808080', '#fff'] : ['#fff', '#404040'];
    g.fillStyle = b; g.fillRect(x, y, w, h);
    g.fillStyle = a; g.fillRect(x, y, w - t, h - t);
    g.fillStyle = '#c0c0c0'; g.fillRect(x + t, y + t, w - t * 2, h - t * 2);
  };
  const paintWindow = (g, { w: W, h: H, x0, x1, y0, y1 }) => {
    // Four sides, so the water in the middle stays clear.
    g.fillStyle = '#c0c0c0';
    g.fillRect(0, 0, W, y0); g.fillRect(0, y1, W, H - y1); g.fillRect(0, 0, x0, H); g.fillRect(x1, 0, W - x1, H);
    const t = 1.5, line = (c, ...r) => { g.fillStyle = c; g.fillRect(...r); };
    line('#fff', 0, 0, W, t); line('#fff', 0, 0, t, H); line('#404040', 0, H - t, W, t); line('#404040', W - t, 0, t, H);
    line('#808080', x0 - t, y0 - t, x1 - x0 + t * 2, t); line('#808080', x0 - t, y0, t, y1 - y0);
    line('#fff', x0, y1, x1 - x0 + t, t); line('#fff', x1, y0, t, y1 - y0);

    // The blue header.
    const m = 4, bar = { x: m, y: m, w: W - m * 2, h: y0 - m * 1.9 }, mid = bar.y + bar.h / 2;
    g.fillStyle = fade(g, bar.x, 0, bar.x + bar.w, 0, [[0, '#000080'], [1, '#1084d0']]);
    g.fillRect(bar.x, bar.y, bar.w, bar.h);
    g.fillStyle = '#ff9a2e'; // a small fish for the icon
    g.beginPath(); g.ellipse(bar.x + 13, mid, 7, 5, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(bar.x + 18, mid); g.lineTo(bar.x + 25, mid - 5); g.lineTo(bar.x + 25, mid + 5); g.fill();
    g.fillStyle = '#000'; g.fillRect(bar.x + 8.5, mid - 2, 2, 2);
    const type = '"MS Sans Serif", "Microsoft Sans Serif", Tahoma, Arial, sans-serif';
    g.textBaseline = 'middle';
    g.font = `bold 15px ${type}`; g.fillStyle = '#fff';
    g.fillText('FISH.EXE', bar.x + 32, mid + 0.5);

    // Minimize, maximize, close.
    const bh = bar.h - 5, bw = bh * 1.12, by = bar.y + 2.5;
    [2.12, 1.12, 0].forEach((n, i) => {
      const x = bar.x + bar.w - 3 - bw * (n + 1), cx = x + bw / 2, cy = by + bh / 2, s = bh * 0.24;
      bevel(g, x, by, bw, bh);
      g.strokeStyle = g.fillStyle = '#000'; g.lineWidth = 2;
      if (i === 0) g.fillRect(cx - s, cy + s * 0.7, s * 1.6, 2.2);
      if (i === 1) { g.strokeRect(cx - s, cy - s, s * 2, s * 2); g.fillRect(cx - s, cy - s, s * 2, 3); }
      if (i === 2) { g.beginPath(); g.moveTo(cx - s, cy - s); g.lineTo(cx + s, cy + s); g.moveTo(cx + s, cy - s); g.lineTo(cx - s, cy + s); g.stroke(); }
    });

    // The status bar.
    const sy = y1 + 5, sh = H - sy - 5, cells = [[x0, Math.min(230, W * 0.45), 'Please do not tap the glass'], [Math.max(W * 0.55, x1 - 190), 0, '100% water']];
    g.font = `13px ${type}`;
    for (const [x, wide, text] of cells) {
      const w = wide || x1 - x;
      bevel(g, x, sy, w, sh, true);
      g.save(); g.beginPath(); g.rect(x, sy, w - 3, sh); g.clip();
      g.fillStyle = '#000'; g.fillText(text, x + 7, sy + sh / 2 + 0.5);
      g.restore();
    }
  };

  // --- steampunk ------------------------------------------------------------------------
  // Copper pipes with brass collars, along the posts.
  const pipes = (g, { w: W, h: H, x0, y0, y1 }) => {
    for (const x of [0, W - x0]) {
      const px = x + x0 * 0.24, pw = x0 * 0.52;
      g.fillStyle = fade(g, px, 0, px + pw, 0, [[0, '#4a1d0a'], [0.3, '#ffb487'], [0.5, '#c4683a'], [1, '#3b1505']]);
      g.fillRect(px, y0, pw, y1 - y0);
      const n = Math.max(2, Math.round((y1 - y0) / (150)));
      for (let i = 0; i <= n; i++) {
        const y = y0 + 8 + ((y1 - y0 - 16) * i) / n, h = 12;
        g.fillStyle = 'rgb(20 8 0 / .4)'; g.fillRect(x + x0 * 0.1, y - h / 2 + 3, x0 * 0.8, h);
        g.fillStyle = fade(g, x + x0 * 0.1, 0, x + x0 * 0.9, 0, [[0, '#573510'], [0.3, '#ffe9a6'], [0.55, '#b9822f'], [1, '#46290b']]);
        g.fillRect(x + x0 * 0.1, y - h / 2, x0 * 0.8, h);
      }
    }
    // Rivets along both rims.
    const n = Math.round(W / (46)), top = 15, low = H - 22;
    for (let i = 0; i < n; i++) for (const y of [top, low]) {
      g.save(); g.translate(((i + 0.5) * W) / n, y);
      g.save(); g.translate(0, 1.2); disc(g, 4.2, 'rgb(30 14 2 / .6)'); g.restore();
      disc(g, 3.6, round(g, 3.6, '#fff3c8', '#c08a34', '#573510'));
      g.restore();
    }
  };
  // --- old television ---------------------------------------------------------------------
  const paintTv = (g, o) => {
    const { w, h, x0, x1, y0, y1 } = o, top = 58;
    // The wallpaper behind it.
    g.fillStyle = '#6d4420'; g.fillRect(0, 0, w, top);
    for (let x = -10, i = 0; x < w + 40; x += 38, i++) for (let y = -4, j = 0; y < top + 20; y += 32, j++) {
      g.save(); g.translate(x + (j % 2) * 19, y);
      disc(g, 15, '#b8651b'); disc(g, 10.5, '#e2a03a'); disc(g, 5.5, '#6d4420');
      g.restore();
    }
    g.fillStyle = fade(g, 0, 0, 0, top, [[0, 'rgb(30 12 0 / .15)'], [1, 'rgb(30 12 0 / .6)']]); g.fillRect(0, 0, w, top);
    // Rabbit ears.
    const cx = w * 0.42;
    for (const [dx, wideBy] of [[-150, 1], [135, -1]]) {
      g.lineCap = 'round';
      for (const [c, t] of [['#3b3f42', 5], ['#d9dee0', 2.6]]) { g.strokeStyle = c; g.lineWidth = t; g.beginPath(); g.moveTo(cx + wideBy * -8, top - 4); g.lineTo(cx + dx, 9); g.stroke(); }
      rivet(g, cx + dx, 9, 5, STEEL);
    }
    box(g, cx - 34, top - 15, 68, 22, 11, fade(g, 0, top - 15, 0, top + 5, [[0, '#4a4a4a'], [1, '#111']]));
    // The cabinet.
    trim(g, WOOD, 0, top, w, h - top, 1, 12);
    g.fillStyle = fade(g, 0, top, 0, top + 14, [[0, 'rgb(255 220 170 / .4)'], [1, 'rgb(255 220 170 / 0)']]); g.fillRect(0, top, w, 14);
    // The mask around the tube.
    const stroke = (c, t) => { g.strokeStyle = c; g.lineWidth = t * 2; o.edge(); g.stroke(); };
    stroke('#1f0e05', 27); stroke('#c9a45c', 24); stroke('#6e5220', 21.5); stroke('#19150f', 20); stroke('#2d2820', 9); stroke('#050505', 3);
    const p = controls(o, 104);
    if (p.side) box(g, p.x + 30, y0 - 14, p.w - 48, y1 - y0 + 28, 10, '#2a1a0e', '#c9a45c', 2);
    else box(g, 16, p.y + 4, w - 32, p.h - 8, 10, '#2a1a0e', '#c9a45c', 2);
    const s = tvLayout(o);
    // The speaker, with its woven cloth.
    box(g, s.cloth[0], s.cloth[1], s.cloth[2], s.cloth[3], 6, '#8a6a3c');
    g.save(); g.beginPath(); g.rect(...s.cloth); g.clip();
    g.strokeStyle = 'rgb(40 22 6 / .75)'; g.lineWidth = 2.6;
    for (let y = s.cloth[1] + 5; y < s.cloth[1] + s.cloth[3]; y += 7) { g.beginPath(); g.moveTo(s.cloth[0], y); g.lineTo(s.cloth[0] + s.cloth[2], y); g.stroke(); }
    g.restore();
    // Numbers around the channel knob.
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; text(g, `${i + 2}`, s.x + Math.sin(a) * 42, s.y - Math.cos(a) * 42, 9.5, { color: '#f0dca8' }); }
    if (p.side) { text(g, 'CHANNEL', s.x, s.y + 58, 9.5, { color: '#f0dca8' }); text(g, 'AquaVision', s.x, s.y - 62, 17, { color: '#e8c878', font: SERIF, weight: 'italic bold', max: 92 }); }
  };
  const tvLayout = (o) => {
    const p = controls(o, 104);
    if (!p.side) return { x: o.w * 0.72, y: p.y + 52, x2: o.w * 0.72 + 82, y2: p.y + 52, cloth: [32, p.y + 18, o.w * 0.5, p.h - 36] };
    const x = p.x + 30 + (p.w - 48) / 2, y = o.y0 + 74, end = o.y1 + 2;
    return { x, y, x2: x, y2: y + 98, cloth: [p.x + 42, y + 138, p.w - 72, Math.max(20, end - y - 138)] };
  };
  Tank.PARTS.knob = (g, { r, color = ['#f4e2b6', '#a07a3c', '#3f2a0c'] }) => {
    g.beginPath();
    for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, d = i % 2 ? r : r * 0.93; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    g.closePath(); g.fillStyle = '#1c1509'; g.fill();
    disc(g, r * 0.86, round(g, r * 0.86, ...color));
    box(g, -r * 0.17, -r * 0.84, r * 0.34, r * 1.68, r * 0.12, color[2]);
    box(g, -r * 0.11, -r * 0.8, r * 0.22, r * 1.6, r * 0.09, color[1]);
    box(g, -r * 0.045, -r * 0.76, r * 0.09, r * 0.5, 1, '#fff');
  };

  // --- arcade cabinet -----------------------------------------------------------------------
  const paintArcade = (g, o) => {
    const { w, h, x0, x1, y0, y1 } = o;
    // Side art: stripes on purple.
    g.fillStyle = '#2b0f56'; g.fillRect(0, 0, w, h);
    g.save(); g.beginPath(); g.rect(0, 0, x0 - 12, h); g.rect(x1 + 12, 0, w, h); g.clip();
    for (let y = -80, i = 0; y < h + 80; y += 26, i++) {
      g.fillStyle = ['#ff2d95', '#ffb52d', '#22d3ee', '#2b0f56', '#2b0f56'][i % 5];
      for (const [a, b] of [[0, x0], [w, x1]]) { g.beginPath(); g.moveTo(a, y); g.lineTo(b, y + 40); g.lineTo(b, y + 58); g.lineTo(a, y + 18); g.fill(); }
    }
    g.restore();
    // The sign on top, lit from behind.
    const glow = g.createRadialGradient(w / 2, 40, 10, w / 2, 40, w * 0.55);
    glow.addColorStop(0, '#fff2a8'); glow.addColorStop(0.25, '#ff8a1f'); glow.addColorStop(0.62, '#e01e79'); glow.addColorStop(1, '#4b1180');
    g.fillStyle = '#111'; g.fillRect(0, 0, w, 88);
    box(g, 10, 8, w - 20, 68, 6, glow, '#ffe27a', 2);
    const s = g.getTransform().a;
    g.save(); g.shadowColor = '#00f0ff'; g.shadowBlur = 22 * s; g.lineJoin = 'round';
    text(g, 'FISH', w / 2, 44, 60, { color: '#fff', font: LOUD, weight: 'normal' });
    g.shadowBlur = 0; g.strokeStyle = '#0b2a8a'; g.lineWidth = 3; g.strokeText('FISH', w / 2, 44); g.fillText('FISH', w / 2, 44);
    g.restore();
    if (w > 620) for (const side of [-1, 1]) for (const [d, r] of [[150, 15], [205, 11], [250, 8]]) { // little fish
      g.save(); g.translate(w / 2 + side * d, 43); g.scale(side, 1); g.fillStyle = '#ffe27a';
      g.beginPath(); g.ellipse(0, 0, r * 1.4, r, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(r, 0); g.lineTo(r * 2.2, -r * 0.9); g.lineTo(r * 2.2, r * 0.9); g.fill();
      g.translate(-r * 0.75, -r * 0.2); disc(g, r * 0.2, '#4b1180'); g.restore();
    }
    // Black glass around the screen, then the deck with the controls.
    const deck = y1 + 14;
    g.fillStyle = fade(g, 0, 88, 0, deck, [[0, '#0a0a0f'], [1, '#23232c']]); g.fillRect(x0 - 12, 88, x1 - x0 + 24, deck - 88);
    g.fillStyle = fade(g, 0, deck, 0, h, [[0, '#4a4a57'], [0.08, '#1b1b23'], [1, '#07070b']]); g.fillRect(0, deck, w, h - deck);
    g.fillStyle = '#ff2d95'; g.fillRect(0, deck, w, 3);
    const cy = Math.min(h - 38, deck + 74), many = w > 1000;
    if (many) {
      // Joystick and buttons.
      g.save(); g.translate(96, cy + 12); disc(g, 32, '#000'); disc(g, 28, round(g, 28, '#666', '#222', '#000')); g.restore();
      g.strokeStyle = '#c8ced2'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(96, cy + 10); g.lineTo(106, cy - 24); g.stroke();
      g.save(); g.translate(107, cy - 28); disc(g, 17, round(g, 17, '#ff9a8a', '#e0201b', '#6b0505')); g.restore();
      [['#ffd23a', 0, 8], ['#22d3ee', 52, -6], ['#4ade80', 104, 4]].forEach(([c, dx, dy]) => {
        g.save(); g.translate(w - 200 + dx, cy + dy); disc(g, 21, '#000'); disc(g, 18, round(g, 18, '#fff', c, '#222')); disc(g, 12, c); g.restore();
      });
    }
  };
  Tank.PARTS.coin = (g, { r }) => {
    const s = g.getTransform().a;
    box(g, -r, -13, r * 2, 26, 5, '#160505', '#ff5a3c', 1.5);
    g.save(); g.shadowColor = '#ff3b1f'; g.shadowBlur = 9 * s;
    text(g, 'INSERT COIN TO FEED', 9, 1, 15, { color: '#ffb39c', font: '"Courier New", monospace', max: r * 2 - 40 }); g.restore();
    box(g, -r + 9, -8, 7, 16, 2, '#000', '#ffb39c', 1);
  };

  // --- submarine ------------------------------------------------------------------------------
  const paintHull = (g, o) => {
    const { w, h, x0, x1, y0, y1 } = o, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = (x1 - x0) / 2, rnd = seeded(8);
    g.fillStyle = fade(g, 0, 0, 0, h, [[0, '#7d8f8c'], [0.35, '#5c6e6d'], [1, '#2b3738']]); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { // rust and wear
      const x = rnd() * w, y = rnd() * h, long = 20 + rnd() * 70;
      g.fillStyle = fade(g, 0, y, 0, y + long, [[0, `rgb(120 62 24 / ${0.05 + rnd() * 0.16})`], [1, 'rgb(120 62 24 / 0)']]); g.fillRect(x, y, 2 + rnd() * 9, long);
    }
    // Plates, joined with rows of rivets.
    const seams = [cx - R - 72, cx + R + 72, cx - R - 420, cx + R + 420], rows = [h * 0.2, h * 0.8];
    for (const x of seams) { g.fillStyle = '#1f2a2b'; g.fillRect(x, 0, 2.5, h); g.fillStyle = 'rgb(255 255 255 / .2)'; g.fillRect(x + 2.5, 0, 1.5, h); for (let y = 16; y < h; y += 34) for (const d of [-13, 16]) rivet(g, x + d, y, 4, ['#b5c4c1', '#667876', '#2c3839']); }
    for (const y of rows) { g.fillStyle = '#1f2a2b'; g.fillRect(0, y, w, 2.5); g.fillStyle = 'rgb(255 255 255 / .2)'; g.fillRect(0, y + 2.5, w, 1.5); for (let x = 14; x < w; x += 34) for (const d of [-13, 16]) rivet(g, x, y + d, 4, ['#b5c4c1', '#667876', '#2c3839']); }
    // The window: a heavy brass ring held on with bolts.
    g.save(); g.shadowColor = 'rgb(0 0 0 / .7)'; g.shadowBlur = 26 * g.getTransform().a; ring(g, o, 44, [[0, '#ffe7a0'], [0.4, '#b9822f'], [1, '#4e2f0c']]); g.restore();
    ring(g, o, 13, [[0, '#4e2f0c'], [0.5, '#a8752a'], [1, '#ffe7a0']]); ring(g, o, 4, [[0, '#1c1004'], [1, '#5a3a10']]);
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) / 16) * TAU, x = cx + Math.cos(a) * (R + 28), y = cy + Math.sin(a) * (R + 28);
      rivet(g, x, y, 9.5, ['#fff3c8', '#c08a34', '#573510']);
      g.strokeStyle = 'rgb(60 32 4 / .7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - Math.cos(i) * 6, y - Math.sin(i) * 6); g.lineTo(x + Math.cos(i) * 6, y + Math.sin(i) * 6); g.stroke();
    }
    const s = hullLayout(o);
    text(g, 'U.S.S. GUPPY', s.name[0], s.name[1], s.name[2], { color: 'rgb(240 236 210 / .8)', font: LOUD, weight: 'normal' });
    if (s.sub) text(g, 'MAX CREW: 60 FISH', s.name[0], s.name[1] + 30, 13, { color: 'rgb(240 236 210 / .7)' });
  };
  const hullLayout = ({ w, h, x0, x1, y0, y1 }) => (x0 > 210
    ? { gauge: [x1 + 44 + (w - x1 - 44) / 2, h * 0.48, 62], name: [(x0 - 44) / 2, h * 0.47, 32], sub: true }
    : { gauge: [w / 2, Math.max(48, (y0 - 44) / 2), Math.min(62, Math.max(34, (y0 - 60) / 2))], name: [w / 2, y1 + 66, 26] });

  // --- museum -----------------------------------------------------------------------------------
  const GOLD = ['#fff2b0', '#d2a03a', '#6e4710'];
  const paintGallery = (g, o) => {
    const { w, h, x0, x1, y0, y1 } = o, F = 58, X0 = x0 - F, X1 = x1 + F, Y0 = y0 - F, Y1 = y1 + F, s = g.getTransform().a;
    // A dark red gallery wall, with a lamp's glow on it.
    g.fillStyle = '#5a1420'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgb(255 190 150 / .05)';
    for (let x = 0; x < w; x += 24) g.fillRect(x, 0, 12, h);
    g.save(); g.shadowColor = 'rgb(0 0 0 / .8)'; g.shadowBlur = 26 * s; g.shadowOffsetY = 8 * s;
    g.fillStyle = GOLD[1]; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0); g.restore();
    // Four lengths, cut at the corners like a real picture frame.
    const across = [[0, '#6e4710'], [0.06, '#ffeeb0'], [0.14, '#b9822f'], [0.24, '#7a4f14'], [0.32, '#d9a945'], [0.52, '#fff0b4'], [0.7, '#c08a34'], [0.8, '#6b430e'], [0.88, '#ffe9a0'], [1, '#7a4f14']];
    const sides = [[[X0, Y0], [X1, Y0], [x1, y0], [x0, y0], [0, Y0, 0, y0]], [[X1, Y1], [X0, Y1], [x0, y1], [x1, y1], [0, Y1, 0, y1]], [[X0, Y1], [X0, Y0], [x0, y0], [x0, y1], [X0, 0, x0, 0]], [[X1, Y0], [X1, Y1], [x1, y1], [x1, y0], [X1, 0, x1, 0]]];
    sides.forEach(([a, b, c, d, line], i) => {
      g.fillStyle = fade(g, ...line, across);
      g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.fill();
      if (i === 1 || i === 3) { g.fillStyle = 'rgb(50 24 0 / .2)'; g.fill(); }
    });
    // Carving: leaves along the middle, beads along the inside.
    const leaf = (x, y, turn, size) => {
      g.save(); g.translate(x, y); g.rotate(turn); g.scale(size, size);
      for (const [c, d] of [['rgb(70 38 4 / .75)', 1.6], ['#e9bd58', 0], ['#fff4c4', -1]]) {
        g.strokeStyle = c; g.lineWidth = d < 0 ? 1.1 : 3; g.lineCap = 'round';
        for (const k of [-1, 1]) {
          g.beginPath(); g.moveTo(-15, d); g.bezierCurveTo(-8, k * 14 + d, 8, k * 15 + d, 10, k * 5 + d); g.bezierCurveTo(10, k * 1 + d, 4, k * 2 + d, 5, k * 6 + d); g.stroke();
          g.beginPath(); g.moveTo(-4, d); g.quadraticCurveTo(6, k * 2 + d, 15, d); g.stroke();
        }
      }
      g.restore();
    };
    const run = (from, to, put, step) => { const n = Math.max(1, Math.round((to - from) / step)); for (let i = 0; i < n; i++) put(from + ((i + 0.5) * (to - from)) / n, i, n); };
    run(x0 + 34, x1 - 34, (x, i, n) => { for (const y of [y0 - 28, y1 + 28]) leaf(x, y, i < n / 2 ? Math.PI : 0, 1); }, 34);
    run(y0 + 34, y1 - 34, (y, i, n) => { for (const x of [x0 - 28, x1 + 28]) leaf(x, y, (i < n / 2 ? -1 : 1) * Math.PI / 2, 1); }, 34);
    run(x0, x1, (x) => { for (const y of [y0 - 6, y1 + 6]) rivet(g, x, y, 3.6, GOLD); }, 11);
    run(y0, y1, (y) => { for (const x of [x0 - 6, x1 + 6]) rivet(g, x, y, 3.6, GOLD); }, 11);
    // Corners and centers: scrolls around a shell.
    for (const [x, y] of [[x0 - 26, y0 - 26], [x1 + 26, y0 - 26], [x0 - 26, y1 + 26], [x1 + 26, y1 + 26], [(x0 + x1) / 2, y0 - 28]]) {
      const out = Math.atan2(y - (y0 + y1) / 2, x - (x0 + x1) / 2);
      g.save(); g.translate(x, y); g.rotate(Math.abs(x - (x0 + x1) / 2) < 2 ? -Math.PI / 2 : Math.sign(y - h / 2) * (x < w / 2 ? 0.75 : 0.25) * Math.PI);
      for (let i = -4; i <= 4; i++) {
        g.save(); g.rotate(i * 0.34);
        g.fillStyle = 'rgb(70 38 4 / .8)'; g.beginPath(); g.ellipse(21, 1, 17, 6.8, 0, 0, TAU); g.fill();
        g.fillStyle = fade(g, 4, 0, 38, 0, [[0, '#8a5a18'], [0.7, '#f6d274'], [1, '#fff6cf']]); g.beginPath(); g.ellipse(21, 0, 16, 5.4, 0, 0, TAU); g.fill();
        g.restore();
      }
      for (const k of [-1, 1]) for (const [c, t] of [['#5e3a08', 7], ['#ecc462', 4.5], ['#fff4c4', 1.4]]) {
        g.strokeStyle = c; g.lineWidth = t; g.beginPath();
        for (let a = 0; a < 9; a += 0.3) g.lineTo(-8 + Math.cos(a) * (13 - a * 1.25), k * (17 + Math.sin(a) * (13 - a * 1.25)));
        g.stroke();
      }
      disc(g, 12, '#5e3a08'); disc(g, 10.5, round(g, 10.5, '#fffbe0', '#dcae4c', '#7a4f14'));
      g.restore();
    }
    // The plaque.
    const pw = Math.min(330, (x1 - x0) * 0.8), cx = (x0 + x1) / 2, py = y1 + 30;
    box(g, cx - pw / 2, py - 20, pw, 40, 4, fade(g, 0, py - 20, 0, py + 20, [[0, '#fff3c0'], [0.5, '#dcb45a'], [1, '#a87a2a']]), '#4e2f0c', 2);
    box(g, cx - pw / 2 + 5, py - 15, pw - 10, 30, 2, null, 'rgb(78 47 12 / .6)');
    text(g, 'Goldfish, Unimpressed, 2026', cx, py + 1, 17, { color: '#3a2006', font: SERIF, weight: 'italic bold', max: pw - 34 });
    for (const d of [-1, 1]) rivet(g, cx + d * (pw / 2 - 10), py, 2.6, GOLD);
  };

  // --- washing machine ----------------------------------------------------------------------------
  const paintWasher = (g, o) => {
    const { w, h, x0, x1, y0, y1 } = o, cx = (x0 + x1) / 2, R = (x1 - x0) / 2, P = 92, s = washerDial(o);
    g.fillStyle = fade(g, 0, 0, w, 0, [[0, '#cfd6da'], [0.12, '#f6f9fa'], [0.8, '#eef2f4'], [1, '#b9c2c7']]); g.fillRect(0, 0, w, h);
    // The control panel.
    g.fillStyle = fade(g, 0, 0, 0, P, [[0, '#ffffff'], [1, '#dbe2e6']]); g.fillRect(0, 0, w, P);
    g.fillStyle = '#9aa6ac'; g.fillRect(0, P, w, 2); g.fillStyle = '#fff'; g.fillRect(0, P + 2, w, 2);
    const dw = Math.min(240, w * 0.3);
    box(g, 18, 14, dw, P - 28, 8, '#f3f6f8', '#aab5bb', 2); // soap drawer
    box(g, 18 + dw * 0.2, P - 34, dw * 0.6, 12, 6, '#aeb9bf');
    text(g, 'FishMaster 3000', 18 + dw / 2, 36, 18, { color: '#2a5d8f', font: SERIF, weight: 'italic bold', max: dw - 20 });
    // Settings around the dial.
    [['OFF', 0], ['DELICATES', 90], ['NORMAL', 180], ['SPIN!!', 270]].forEach(([words, a]) => {
      const t = (a / 180) * Math.PI, out = a % 180 ? 40 : 37;
      text(g, words, s.x + Math.sin(t) * out, s.y - Math.cos(t) * out, 10.5, { color: a === 270 ? '#c81e1e' : '#33424b', align: a === 90 ? 'left' : a === 270 ? 'right' : 'center' });
    });
    if (w > 760) {
      const lx = s.x - 250;
      box(g, lx, 22, 130, 46, 6, '#0b1a14', '#8a969c', 2);
      text(g, 'FISH: CLEAN', lx + 65, 46, 15, { color: '#59f0a0', font: '"Courier New", monospace' });
    }
    // The door: a chrome ring in a white one, with a hinge and a handle.
    const cy = (y0 + y1) / 2, sc = g.getTransform().a;
    box(g, cx - R - 62, cy - 48, 40, 96, 8, fade(g, cx - R - 62, 0, cx - R - 22, 0, [[0, '#8f9ba1'], [0.4, '#fff'], [1, '#7c888e']]));
    g.save(); g.shadowColor = 'rgb(20 40 50 / .6)'; g.shadowBlur = 24 * sc; ring(g, o, 40, [[0, '#ffffff'], [0.6, '#dfe6ea'], [1, '#a5b1b7']]); g.restore();
    ring(g, o, 26, [[0, '#8d999f'], [0.2, '#fbfdfe'], [0.45, '#7c888e'], [0.7, '#f1f5f7'], [1, '#69757b']]);
    ring(g, o, 9, [[0, '#23292c'], [1, '#596469']]);
    box(g, cx + R + 14, cy - 44, 20, 88, 10, fade(g, cx + R + 14, 0, cx + R + 34, 0, [[0, '#6b767c'], [0.4, '#fff'], [1, '#77838a']]), '#5d686e');
  };
  const washerDial = ({ w }) => ({ x: Math.max(w * 0.62, w - 170), y: 47 });

  // --- microwave ------------------------------------------------------------------------------------
  const paintMicrowave = (g, o) => {
    const { w, h, x0, x1, y0, y1 } = o, p = controls(o, 100), s = ovenLayout(o);
    g.fillStyle = fade(g, 0, 0, 0, h, [[0, '#eceae4'], [0.5, '#d9d6ce'], [1, '#a9a69d']]); g.fillRect(0, 0, w, h);
    // The door, dark glass with a mesh of dots.
    const dx = 14, dy = 12, dw = (p.side ? x1 + 38 : w - 14) - dx, dh = (p.side ? h - 14 : p.y - 2) - dy;
    box(g, dx, dy, dw, dh, 12, '#15171a', '#6f6d66', 2);
    g.fillStyle = '#3b4046';
    for (let x = x0 - 18; x < x1 + 20; x += 6) for (let y = y0 - 16; y < y1 + 18; y += 6) if (x < x0 || x > x1 || y < y0 || y > y1) g.fillRect(x, y, 2.4, 2.4);
    g.strokeStyle = '#000'; g.lineWidth = 6; o.edge(); g.stroke();
    if (p.side) { // handle
      const hx = x1 + 50;
      box(g, hx, 40, 17, h - 80, 8, fade(g, hx, 0, hx + 17, 0, [[0, '#77756d'], [0.35, '#fff'], [1, '#6a685f']]), '#5b5952');
    }
    box(g, s.clock[0] - 56, s.clock[1] - 22, 112, 44, 5, '#050a06', '#56544d', 2);
    const key = (x, y, kw, kh, words, c = '#f4f2ec', ink = '#33312b') => { box(g, x - kw / 2, y - kh / 2 + 2, kw, kh, 5, '#8b887e'); box(g, x - kw / 2, y - kh / 2, kw, kh, 5, c, '#a5a298'); text(g, words, x, y + 0.5, Math.min(13, kh * 0.5), { color: ink, max: kw - 8 }); };
    key(...s.popcorn, 112, 34, 'POPCORN', '#ffcf4a');
    if (!p.side) { if (w > 560) key(w - 90, s.clock[1], 120, 34, 'DEFROST'); return; }
    let y = s.popcorn[1] + 44;
    const room = h - 30, x = s.clock[0];
    for (const words of ['SUSHI (NO!)', 'DEFROST']) if (y + 17 < room) { key(x, y, 112, 30, words, words[0] === 'S' ? '#f3b6ae' : undefined); y += 40; }
    const rows = ['123', '456', '789', '-0+'];
    for (const r of rows) { if (y + 15 > room - 44) break; [...r].forEach((c, i) => key(x - 39 + i * 39, y, 34, 28, c)); y += 36; }
    if (y + 17 < room) key(x, y + 4, 112, 34, 'START', '#7ccf7a');
  };
  const ovenLayout = (o) => {
    const p = controls(o, 100);
    return p.side ? { clock: [p.x + 138, 58], popcorn: [p.x + 138, 112] } : { clock: [92, p.y + 50], popcorn: [226, p.y + 50] };
  };
  Tank.PARTS.clock = (g) => {
    const s = g.getTransform().a;
    g.save(); g.shadowColor = '#2dff7a'; g.shadowBlur = 10 * s;
    text(g, '12:00', 0, 2, 32, { color: '#5dffa0', font: '"Courier New", Consolas, monospace', max: 100 });
    g.restore();
  };

  // --- fish store --------------------------------------------------------------------------------------
  const paintStore = (g, { w, h, x0, x1, y0, y1 }) => {
    // The shelf label along the top, and price strip along the bottom.
    g.fillStyle = fade(g, 0, 0, 0, 46, [[0, '#2a7fd0'], [1, '#0e4c8c']]); g.fillRect(0, 0, w, 46);
    g.fillStyle = '#ffd23a'; g.fillRect(0, 42, w, 5);
    text(g, w > 760 ? 'FINS & THINGS  ·  FRESHWATER' : 'FINS & THINGS', 22, 22, 23, { font: LOUD, weight: 'normal', align: 'left', max: w * 0.6 });
    text(g, 'TANK 14', w - 24, 22, 23, { font: LOUD, weight: 'normal', align: 'right', color: '#ffd23a' });
    const strip = y1 + 12;
    g.fillStyle = '#f7f7f2'; g.fillRect(0, strip, w, h - strip - 8);
    if (w > 900) for (const [x, name, latin, price] of [[128, 'GOLDFISH', 'Assorted. Hungry.', '$3.99'], [w - 142, 'SNAIL', 'Free with everything', '$0.00']]) {
      const y = strip + (h - strip - 8) / 2;
      box(g, x - 112, strip + 3, 224, h - strip - 14, 3, '#fff', '#c22', 1.5);
      text(g, name, x - 104, y - 7, 14, { color: '#111', align: 'left' }); text(g, latin, x - 104, y + 9, 10.5, { color: '#444', align: 'left', weight: 'italic' });
      text(g, price, x + 105, y, 23, { color: '#c01818', align: 'right', font: LOUD, weight: 'normal' });
    }
    // The sign, printed out and taped to the glass.
    const n = w > 760 ? 1 : 0.8;
    sheet(g, x0 + 118 * n, y0 + 116 * n, -0.05, (flat) => {
      g.scale(n, n);
      g.fillStyle = '#fffef6'; g.fillRect(-92, -62, 184, 124); flat();
      g.strokeStyle = '#c01818'; g.lineWidth = 4; g.strokeRect(-84, -54, 168, 108);
      text(g, 'PLEASE', 0, -33, 21, { color: '#c01818', font: LOUD, weight: 'normal' });
      text(g, 'DO NOT TAP', 0, -6, 27, { color: '#111', font: LOUD, weight: 'normal' });
      text(g, 'ON GLASS', 0, 22, 24, { color: '#111', font: LOUD, weight: 'normal' });
      text(g, '(they talk about you after)', 0, 43, 11, { color: '#444', font: HAND, weight: 'normal' });
      for (const x of [-84, 84]) { g.save(); g.translate(x, -58); g.rotate(x < 0 ? -0.7 : 0.7); g.fillStyle = 'rgb(255 250 210 / .72)'; g.fillRect(-20, -7, 40, 14); g.restore(); }
    });
  };
  Tank.PARTS.tag = (g) => {
    g.strokeStyle = '#eee'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -66); g.lineTo(0, -30); g.stroke();
    g.beginPath(); g.moveTo(-34, 60); g.lineTo(-34, -22); g.lineTo(-16, -42); g.lineTo(16, -42); g.lineTo(34, -22); g.lineTo(34, 60); g.closePath();
    g.fillStyle = '#ffdf3d'; g.fill(); g.strokeStyle = '#a87b00'; g.lineWidth = 2; g.stroke();
    g.save(); g.translate(0, -30); disc(g, 5, '#0e4c8c'); g.restore();
    text(g, 'SALE', 0, -9, 17, { color: '#c01818', font: LOUD, weight: 'normal' });
    text(g, '$3.99', 0, 17, 25, { color: '#111', font: LOUD, weight: 'normal' });
    text(g, 'water extra', 0, 43, 11, { color: '#333', max: 60 });
  };

  // --- duct tape -----------------------------------------------------------------------------------------
  const tape = (g, x, y, long, turn, seed, high = 44) => sheet(g, x, y, turn, (flat) => {
    const rnd = seeded(seed), a = long / 2, b = high / 2;
    g.beginPath(); g.moveTo(-a, -b); g.lineTo(a, -b);
    for (let i = 1; i < 9; i++) g.lineTo(a + (rnd() - 0.5) * 9, -b + (i * high) / 9); // torn ends
    g.lineTo(a, b); g.lineTo(-a, b);
    for (let i = 8; i > 0; i--) g.lineTo(-a + (rnd() - 0.5) * 9, -b + (i * high) / 9);
    g.closePath();
    g.fillStyle = fade(g, 0, -b, 0, b, [[0, '#c9ced1'], [0.2, '#a4abaf'], [0.5, '#b7bdc1'], [0.8, '#8d9498'], [1, '#a9b0b4']]); g.fill(); flat();
    g.clip();
    g.strokeStyle = 'rgb(50 58 62 / .16)'; g.lineWidth = 0.8;
    for (let i = -a; i < a; i += 4) { g.beginPath(); g.moveTo(i, -b); g.lineTo(i, b); g.stroke(); }
    for (let i = 0; i < long / 45; i++) { // wrinkles
      const at = (rnd() - 0.5) * long, lean = (rnd() - 0.5) * 26;
      for (const [c, d] of [['rgb(40 46 50 / .35)', 0], ['rgb(255 255 255 / .5)', 1.6]]) { g.strokeStyle = c; g.lineWidth = 1.2; g.beginPath(); g.moveTo(at + d, -b + rnd() * 6); g.lineTo(at + lean + d, b * (rnd() * 0.9)); g.stroke(); }
    }
  });
  const paintTape = (g, { w, h, x0, x1, y0, y1 }) => {
    // The crack.
    const rnd = seeded(31), cx = x0 + 66, cy = y0 + 84;
    const lines = [];
    for (let i = 0; i < 13; i++) {
      let a = (i / 13) * TAU + rnd() * 0.3, x = cx, y = cy;
      const pts = [[x, y]], far = 5 + Math.floor(rnd() * 5);
      for (let j = 0; j < far; j++) { a += (rnd() - 0.5) * 0.7; x += Math.cos(a) * (14 + j * 5); y += Math.sin(a) * (14 + j * 5); pts.push([x, y]); }
      lines.push(pts);
    }
    for (let j = 1; j < 4; j++) for (let i = 0; i < 13; i++) if (rnd() < 0.6) lines.push([lines[i][j], lines[(i + 1) % 13][j]]);
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.lineJoin = 'round';
    for (const [c, t, d] of [['rgb(0 30 40 / .5)', 2.4, 1.4], ['rgb(255 255 255 / .92)', 1.4, 0]]) for (const pts of lines) {
      g.strokeStyle = c; g.lineWidth = t; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x + d, y + d)); g.stroke();
    }
    g.restore();
    // Lots of tape.
    tape(g, x0 + 58, y0 + 66, 250, -0.72, 1); tape(g, x0 + 76, y0 + 104, 190, 0.5, 2, 38);
    tape(g, w * 0.46, 20, 210, 0.04, 3); tape(g, x1 - 26, y0 + 26, 190, 0.8, 4);
    tape(g, x1 + 4, h * 0.56, 200, 1.52, 5); tape(g, x1 + 2, h * 0.61, 150, 1.35, 6, 40);
    tape(g, x0 + 34, y1 - 6, 210, 0.62, 7); tape(g, x1 - 60, y1 + 22, 230, -0.12, 8); tape(g, 12, h * 0.6, 120, 1.62, 9);
    // The note.
    const small = w < 760, n = small ? 0.8 : 1;
    sheet(g, small ? w * 0.68 : x0 + 262, y0 + (small ? 96 : 92), 0.09, (flat) => {
      g.scale(n, n);
      g.fillStyle = '#fff176'; g.fillRect(-62, -52, 124, 104); flat();
      g.fillStyle = fade(g, 0, 20, 0, 52, [[0, 'rgb(160 130 0 / 0)'], [1, 'rgb(160 130 0 / .25)']]); g.fillRect(-62, -52, 124, 104);
      text(g, "it's fine", 0, 2, 29, { color: '#20306b', font: HAND, max: 112 });
      g.strokeStyle = '#20306b'; g.lineWidth = 2; g.beginPath(); g.moveTo(-42, 24); g.quadraticCurveTo(0, 18, 40, 25); g.stroke();
    });
    tape(g, small ? w * 0.68 : x0 + 264, y0 + (small ? 52 : 40), 70, 0.02, 10, 24);
  };
  Tank.PARTS.drop = (g) => { g.beginPath(); g.moveTo(0, -9); g.bezierCurveTo(2, -3, 5.5, 0, 5.5, 4); g.arc(0, 4, 5.5, 0, Math.PI); g.bezierCurveTo(-5.5, 0, -2, -3, 0, -9); g.fillStyle = 'rgb(140 225 240 / .9)'; g.fill(); g.save(); g.translate(-1.8, 3); disc(g, 1.5, '#fff'); g.restore(); };

  // --- the list ---------------------------------------------------------------------------------------------
  Tank.BORDERS = {
    black: { name: 'Black acrylic', look: 'plastic', color: ['#59626a', '#15181b', '#050607'], rim: 36, side: 20, base: 52, marks: ['#', '#', '#'] },
    wood: { name: 'Wood', look: 'wood', color: ['#d29e60', '#ad7440', '#6f4522'], grain: '#55300f', rim: 42, side: 32, base: 58, marks: ['~', '}', '@'] },
    silver: {
      name: 'Silver metal', look: 'metal', color: STEEL, rim: 34, side: 24, base: 48, marks: ['-', '|', '+'],
      over: (g, { w, h, x0, y1 }) => { for (const x of [x0 / 2, w - x0 / 2]) for (const y of [12, y1 + 30]) rivet(g, x, y, 5, STEEL); },
    },
    steampunk: {
      name: 'Steampunk', look: 'metal', color: BRASS, rim: 44, side: 30, base: 58, marks: ['=', '|', '*'], turning: true, over: pipes,
      parts: ({ w, h }) => [
        { part: 'wheel', x: 17, y: h * 0.55, r: 25, spin: 40 },
        { part: 'gear', x: 34, y: 34, r: 42, teeth: 14, spin: 28 },
        { part: 'gear', x: 102, y: 23, r: 27, teeth: 9, spin: -18, dark: true },
        { part: 'gear', x: 147, y: 25, r: 18, teeth: 6, spin: 12 },
        { part: 'gauge', x: w - 46, y: 46, r: 42, label: 'FISH PSI', wobble: 5 },
        { part: 'gauge', x: w - 122, y: 27, r: 25, label: 'MOOD', wobble: 7 },
        { part: 'gauge', x: 44, y: h - 46, r: 38, label: 'BUBBLES', wobble: 3.4 },
        { part: 'gear', x: w - 36, y: h - 38, r: 48, teeth: 16, spin: -32, dark: true },
        { part: 'gear', x: w - 109, y: h - 24, r: 27, teeth: 9, spin: 18 },
      ],
    },
    win95: {
      name: 'Windows 95', rim: 36, side: 7, base: 32, air: 12, preview: 0.32, frame: paintWindow, marks: ['=', '|', '+'],
      typed: () => [{ words: 'FISH.EXE', x: 70, y: 18, h: 20 }],
      spots: ({ w }) => [{ x: w - 51, y: 18, w: 94, h: 34, label: 'Close', act: 'popup', mark: '[_][O][X]' }],
    },
    tv: {
      name: 'Old TV', shape: 'tube', air: 16, screen: true, frame: paintTv,
      fit: (w, h, bar) => (wide(w, h) ? { top: 94, left: 48, right: 176, bottom: 58 } : { top: 94, left: 42, right: 42, bottom: bar + 104 + 36 }),
      parts: (o) => { const s = tvLayout(o); return [{ part: 'knob', x: s.x, y: s.y, r: 31, dial: 'channel' }, { part: 'knob', x: s.x2, y: s.y2, r: 21 }]; },
      spots: (o) => { const s = tvLayout(o); return [{ x: s.x, y: s.y, w: 92, h: 92, label: 'Change the channel: day, dusk, night, old school', act: 'channel', mark: '(|)' }]; },
    },
    arcade: {
      name: 'Arcade', screen: true, frame: paintArcade,
      fit: (w, h, bar) => ({ top: 104, left: w > 760 ? 62 : 34, right: w > 760 ? 62 : 34, bottom: bar + 62 }),
      parts: ({ w, y1 }) => [{ part: 'coin', x: w / 2, y: y1 + 36, r: 122, move: 'blink', time: 2.4 }],
      spots: ({ w, y1 }) => [{ x: w / 2, y: y1 + 36, w: 250, h: 38, label: 'Insert coin to feed the fish', act: 'feed', mark: 'INSERT COIN' }],
    },
    pinball: {
      name: 'Pinball', frame: paintPinball, marks: ['=', '|', 'o'],
      // The plunger has to stay clear of the buttons, even on a phone held sideways. (Under 0.4 is the small picture.)
      fit: (w, h, bar, k) => ({ top: wide(w, h) ? 108 : 186, left: w > 760 ? 48 : 30, right: w > 760 ? 48 : 30, bottom: Math.max(bar, k > 0.4 ? 76 / k : 0) + (wide(w, h) ? 62 : 92) }),
      spots: (o) => {
        const { sign: s, plunger: p, flippers: [l, r] } = Tank.pinParts(o);
        return [
          { x: p.x, y: p.y + 6, w: 44, h: 76, label: 'Pull the plunger to launch a fish. Hold it for more power.', act: 'plunge', hold: true, mark: '[O]', high: 30 },
          { ...l, w: 50, h: 50, label: 'Left flipper', act: 'flipLeft', hold: true, quiet: true, mark: '[<]', high: 30 },
          { ...r, w: 50, h: 50, label: 'Right flipper', act: 'flipRight', hold: true, quiet: true, mark: '[>]', high: 30 },
          { x: s.x + s.w / 2, y: s.y + s.h / 2, w: s.w, h: s.h, label: 'Nudge the machine', act: 'nudge', mark: '*TILTAPIA*', high: 54 },
        ];
      },
      typed: (o) => Tank.pinball?.typed(o) || [],
    },
    porthole: {
      name: 'Submarine', shape: 'round', air: 44, frame: paintHull, marks: ['O'],
      fit: (w, h) => circle(w, h, { top: 54, low: 54, side: 54 }),
      parts: (o) => { const [x, y, r] = hullLayout(o).gauge; return [{ part: 'gauge', x, y, r, label: '2 FEET', wobble: 9 }]; },
      typed: (o) => { const s = hullLayout(o); return [{ words: 'U.S.S. GUPPY', x: s.name[0], y: s.name[1], h: 24 }, { words: '( DEPTH: 2 FT )', x: s.gauge[0], y: s.gauge[1], h: 20 }]; },
    },
    museum: {
      name: 'Museum', air: 14, frame: paintGallery, marks: ['%', '%', '@'],
      fit: (w, h, bar) => { const s = w > 760 ? 40 : 14; return { top: 58 + 18, left: 58 + s, right: 58 + s, bottom: bar + 58 + 10 }; },
      typed: ({ w, y1 }) => [{ words: '[ Goldfish, Unimpressed, 2026 ]', x: w / 2, y: y1 + 48, h: 18 }],
    },
    washer: {
      name: 'Washer', shape: 'round', air: 40, frame: paintWasher, marks: ['O'],
      fit: (w, h) => circle(w, h, { top: 92 + 48, low: 48, side: 66 }),
      parts: (o) => [{ part: 'knob', ...washerDial(o), r: 27, dial: 'wash', color: ['#ffffff', '#c3ccd1', '#54616a'] }],
      spots: (o) => { const s = washerDial(o); return [{ x: s.x, y: s.y, w: 88, h: 88, label: 'Spin setting: off, delicates, normal, spin', act: 'wash', mark: '(|)', high: 40 }]; },
      typed: (o) => { const s = washerDial(o); return [{ words: 'FishMaster 3000', x: 130, y: 46, h: 22 }, { words: ['OFF', 'DELICATES', 'NORMAL', 'SPIN!!'][Tank.washing || 0], x: s.x + 88, y: s.y, h: 18 }]; },
    },
    microwave: {
      name: 'Microwave', frame: paintMicrowave, marks: ['=', '|', '+'],
      fit: (w, h, bar) => (wide(w, h) ? { top: 46, left: 46, right: 210, bottom: 52 } : { top: 42, left: 42, right: 42, bottom: bar + 100 + 32 }),
      parts: (o) => { const [x, y] = ovenLayout(o).clock; return [{ part: 'clock', x, y, r: 54, move: 'clock', time: 1 }]; },
      spots: (o) => { const [x, y] = ovenLayout(o).popcorn; return [{ x, y, w: 116, h: 42, label: 'Popcorn (for the fish)', act: 'feed', mark: '[POPCORN]' }]; },
      typed: (o) => { const [x, y] = ovenLayout(o).clock; return [{ words: '12:00', x, y, h: 30, blink: true }]; },
    },
    store: {
      name: 'Fish store', look: 'metal', color: STEEL, rim: 58, side: 18, base: 70, marks: ['=', '|', '+'], over: paintStore,
      parts: ({ x1, y0 }) => [{ part: 'tag', x: x1 - 70, y: y0 + 54, r: 68, move: 'swing', time: 3.4, pin: -66 }],
      typed: ({ w, x0, x1, y0 }) => [{ words: 'PLEASE DO NOT TAP ON GLASS', x: Math.max(x0 + 190, 190), y: y0 + 96, h: 22 }, { words: '[$3.99]', x: x1 - 70, y: y0 + 96, h: 24 }],
    },
    tape: {
      name: 'Duct tape', look: 'plastic', color: ['#59626a', '#15181b', '#050607'], rim: 36, side: 20, base: 52, marks: ['#', 'X', 'X'], over: paintTape,
      parts: ({ x0, y1, h }) => [{ part: 'drop', x: x0 + 118, y: y1 + 4, r: 12, move: 'drip', time: 4 }],
      typed: ({ x0, y0 }) => [{ words: "it's fine", x: x0 + 230, y: y0 + 80, h: 26 }, { words: 'XXXXXXXXXXXX', x: x0 + 92, y: y0 + 80, h: 26, turn: -0.72 }, { words: 'XXXXXXXXX', x: x0 + 100, y: y0 + 110, h: 26, turn: 0.5 }],
    },
    glass: { name: 'All glass', look: 'glass', rim: 7, side: 9, base: 14, air: 26, marks: ['_', '|', '.'] },
    none: { name: 'No border' },
  };
})();
