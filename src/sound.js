// Optional sound, made on the fly with Web Audio: no sound files.
// To add a sound, describe it in Tank.SOUNDS and the Sound panel gets a slider for it.
//   name    what the panel calls it
//   level   where its slider starts, 0 .. 1
//   gain    how loud it is with the slider all the way up
//   start   for a sound that never stops: (out) => set it going
//   play    for a sound that comes and goes: (out, when, how) => make one
//   often   how long until the next one, in seconds; leave it out if something in the tank sets it off
//   gap     for those, the shortest time between two
//   only    when it may play; always, if left out
//   ease    turn it down for now: 0 .. 1
//   retro   its own start or play for the old school view. Most don't need one: tone, blip and burst
//           already turn into game console sounds there
//   amounts, amount   an optional "how many" choice, passed to often, and where it starts
// Something in the tank sets one off with Tank.sound.play('splash', { size: 0 .. 1, pan: -1 .. 1 }), or 'bonk'.
// The sounds that belong to a border are in src/bordersounds.js.
(() => {
  const rnd = (a, b) => a + Math.random() * (b - a), pick = (list) => list[Math.floor(Math.random() * list.length)];

  // --- game console sound, for the old school view -----------------------------------
  let retro = false;
  const CHIP = 1 / 50, FRESH = 3000; // how often a chip changes its mind, and how fast the noise below was made
  // Every note lands on a five-note scale, so a tankful of bubbles turns into a tune.
  const SCALE = [0, 2, 4, 7, 9];
  const tuned = (f) => {
    const n = 12 * Math.log2(f / 65.41), octave = Math.floor(n / 12), rest = n - octave * 12;
    return 65.41 * 2 ** (octave + [...SCALE, 12].reduce((a, b) => (Math.abs(b - rest) < Math.abs(a - rest) ? b : a)) / 12);
  };
  const waves = {};
  const pulse = (ctx, duty) => (waves[duty] ||= ctx.createPeriodicWave(Float32Array.from({ length: 24 }, (_, n) => (n ? (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty) : 0)), new Float32Array(24)));
  let crunch; // noise that holds each value for a moment, so it has a pitch
  const crunchy = (ctx) => {
    if (crunch) return crunch;
    const hold = Math.round(ctx.sampleRate / FRESH);
    crunch = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = crunch.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = i % hold ? data[i - 1] : Math.floor(Math.random() * 16) / 7.5 - 1;
    return crunch;
  };
  // Volume and pitch move in steps, not curves.
  const stairs = (param, from, to, t, len, round = (v) => v) => {
    const n = Math.max(1, Math.min(15, Math.round(len / CHIP)));
    for (let i = 0; i < n; i++) param.setValueAtTime(round(from * (to / from) ** (n > 1 ? i / (n - 1) : 0)), t + (i * len) / n);
  };
  const chipShape = (out, t, { loud, len, rise = 0, pan = 0 }) => {
    const ctx = out.context, g = ctx.createGain(), p = ctx.createStereoPanner(), up = rise > 0.04 ? rise : 0;
    g.gain.setValueAtTime(0, 0);
    if (up) stairs(g.gain, loud * 0.1, loud, t, up);
    stairs(g.gain, loud, loud * 0.06, t + up, len - up);
    g.gain.setValueAtTime(0, t + len);
    p.pan.value = pan;
    g.connect(p).connect(out);
    return g;
  };
  const chipTone = (out, t, how) => {
    const o = out.context.createOscillator(), { f, to = f, len } = how;
    o.setPeriodicWave(pulse(out.context, f < 200 ? 0.5 : 0.25));
    stairs(o.frequency, f, to, t, to === f ? CHIP : len, tuned);
    o.connect(chipShape(out, t, { ...how, loud: how.loud * 0.55 }));
    o.start(t); o.stop(t + len + 0.02);
  };
  const chipBurst = (out, t, how) => {
    const src = out.context.createBufferSource(), { f, to = f, len } = how;
    src.buffer = crunchy(out.context); src.loop = true;
    stairs(src.playbackRate, f, to, t, to === f ? CHIP : len, (v) => Math.min(4, (v * 2.2) / FRESH));
    src.connect(chipShape(out, t, { ...how, loud: how.loud * 0.3 }));
    src.start(t, rnd(0, 1.5)); src.stop(t + len + 0.02);
  };
  // A sound that never stops, on a chip: a wave or noise with its volume ticking up and down.
  const chipLoop = (out, { f, noisy, loud, beat }) => {
    const ctx = out.context, g = ctx.createGain(), o = ctx.createOscillator(), depth = ctx.createGain();
    let src;
    if (noisy) { src = ctx.createBufferSource(); src.buffer = crunchy(ctx); src.loop = true; src.playbackRate.value = f / FRESH; }
    else { src = ctx.createOscillator(); src.type = 'triangle'; src.frequency.value = f; }
    g.gain.value = loud; o.type = 'triangle'; o.frequency.value = beat; depth.gain.value = loud * 0.4;
    o.connect(depth).connect(g.gain); o.start();
    src.connect(g).connect(out); src.start();
  };

  // --- building blocks --------------------------------------------------------
  const shape = (out, t, { loud, len, rise = 0.012, pan = 0 }) => {
    const ctx = out.context, g = ctx.createGain(), p = ctx.createStereoPanner();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    p.pan.value = pan;
    g.connect(p).connect(out);
    return g;
  };
  // One note, sliding from f to to.
  const tone = (out, t, how) => {
    if (retro) return chipTone(out, t, how);
    const o = out.context.createOscillator(), { f, to = f, len, type = 'sine' } = how;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
    o.connect(shape(out, t, how));
    o.start(t); o.stop(t + len + 0.02);
  };
  let hiss; // four seconds of white noise, shared
  const noise = (ctx) => {
    if (hiss) return hiss;
    hiss = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return hiss;
  };
  const filter = (ctx, type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  // A short rush of noise: swishes, clicks, steam.
  const burst = (out, t, how) => {
    if (retro) return chipBurst(out, t, how);
    const ctx = out.context, { f, to = f, len, type = 'bandpass', q = 0.8 } = how, src = ctx.createBufferSource(), band = filter(ctx, type, f, q);
    src.buffer = noise(ctx);
    band.frequency.setValueAtTime(f, t);
    if (to !== f) band.frequency.exponentialRampToValueAtTime(to, t + len);
    src.connect(band).connect(shape(out, t, how));
    src.start(t, rnd(0, 4 - len - 0.1), len + 0.05);
  };
  // A steady rush of noise that comes and goes a little, so it never sounds like a machine.
  const rush = (out, { type, f, q, loud, sway, slow }) => {
    const ctx = out.context, src = ctx.createBufferSource(), g = ctx.createGain(), o = ctx.createOscillator(), depth = ctx.createGain();
    src.buffer = noise(ctx); src.loop = true; g.gain.value = loud;
    o.frequency.value = slow; depth.gain.value = loud * sway;
    o.connect(depth).connect(g.gain); o.start();
    src.connect(filter(ctx, type, f, q)).connect(g).connect(out); src.start(0, rnd(0, 3));
  };
  // A bubble is a short note that slides upward.
  const blip = (out, t, how) => tone(out, t, { ...how, to: how.f * rnd(1.5, 2.3) });
  Tank.synth = { rnd, pick, tone, burst, blip, noise, filter };

  const night = () => document.body.dataset.light === 'night';

  // --- the sounds ---------------------------------------------------------------
  Tank.SOUNDS = {
    hum: {
      name: 'Pump hum', level: 0.4, gain: 0.6,
      ease: () => (night() ? 0.45 : 1), // quieter after dark
      retro: { start(out) { chipLoop(out, { f: 65.41, loud: 0.05, beat: 0.8 }); chipLoop(out, { f: 98, loud: 0.022, beat: 1.6 }); chipLoop(out, { f: 330, noisy: true, loud: 0.012, beat: 0.4 }); } },
      start(out) {
        // Brown noise through a low-pass filter: moving water.
        const ctx = out.context, buf = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate), data = buf.getChannelData(0), n = data.length;
        let b = 0;
        for (let i = 0; i < n; i++) { b = (b + (Math.random() * 2 - 1) * 0.02) / 1.02; data[i] = b * 3; }
        for (let i = 0; i < 4000; i++) data[n - 4000 + i] = Tank.lerp(data[n - 4000 + i], data[0], i / 4000); // no click at the loop
        const src = ctx.createBufferSource();
        src.buffer = buf; src.loop = true;
        src.connect(filter(ctx, 'lowpass', 420, 1)).connect(out); src.start();
      },
    },
    bubbles: {
      name: 'Bubbles', level: 0.7, gain: 2,
      amounts: ['A few', 'Steady', 'Lots'], amount: 1,
      // They come in little runs with a breath in between.
      often: (amount) => (Math.random() < 0.72 ? rnd(0.03, 0.14) : rnd(0.15, 0.6)) * [2.2, 0.85, 0.4][amount],
      play(out, t) {
        const big = Math.random() < 0.12; // now and then a deeper glug
        blip(out, t, { f: big ? rnd(150, 260) : rnd(280, 1000), len: big ? rnd(0.1, 0.17) : rnd(0.045, 0.13), loud: rnd(0.018, 0.065), pan: rnd(-0.6, 0.6) });
      },
    },
    trickle: {
      name: 'Water trickle', level: 0.4, gain: 3.5,
      // The filter pouring back in: a thin rush with lots of tiny drops in it.
      start(out) {
        rush(out, { type: 'bandpass', f: 900, q: 0.9, loud: 0.022, sway: 0.35, slow: 0.31 });
        rush(out, { type: 'bandpass', f: 2300, q: 1.1, loud: 0.014, sway: 0.45, slow: 0.47 });
      },
      retro: { start: (out) => chipLoop(out, { f: 5200, noisy: true, loud: 0.0035, beat: 3 }) },
      often: () => rnd(0.03, 0.16),
      play: (out, t) => blip(out, t, { f: rnd(600, 1900), len: rnd(0.025, 0.07), loud: rnd(0.006, 0.03), pan: rnd(0.2, 0.6) }),
    },
    splash: {
      name: 'Splashes', level: 0.6, gain: 1.6, gap: 0.16, // at feeding time they all come up, so leave a little room
      retro: {
        play(out, t, { size = 0.5, pan = 0 } = {}) {
          // The swish of water, then a few drops falling back in.
          const len = 0.16 + size * 0.3;
          burst(out, t, { f: rnd(1500, 2100) - size * 600, to: 480, len, loud: 0.05 + size * 0.12, rise: 0.025, pan });
          blip(out, t + 0.02, { f: 340 - size * 160, len: 0.11, loud: 0.05 + size * 0.06, pan });
          for (let i = 0, n = 2 + Math.round(size * 3); i < n; i++) blip(out, t + rnd(0.1, 0.2 + len), { f: rnd(650, 1500), len: rnd(0.03, 0.07), loud: rnd(0.01, 0.035), pan });
        },
      },
      play(out, t, { size = 0.5, pan = 0 } = {}) {
        // Water is bright: a crisp sheet of it goes up,
        const near = () => Tank.clamp(pan + rnd(-0.25, 0.25), -1, 1);
        burst(out, t, { type: 'highpass', f: 2600, to: 3800, len: 0.2 + size * 0.3, loud: 0.022 + size * 0.04, rise: 0.008, pan });
        burst(out, t, { f: 1500, to: 2300, q: 0.5, len: 0.14 + size * 0.22, loud: 0.03 + size * 0.05, rise: 0.012, pan });
        // breaks into spray,
        for (let i = 0, n = 10 + Math.round(size * 26); i < n; i++) {
          const at = Math.random() ** 1.6 * (0.25 + size * 0.5);
          burst(out, t + 0.02 + at, { f: rnd(2200, 6500), q: 2.5, len: rnd(0.012, 0.045), loud: rnd(0.02, 0.09) * (1 - at), rise: 0.002, pan: near() });
        }
        // the hole it left closes with a bloop,
        blip(out, t + 0.06 + size * 0.05, { f: rnd(520, 640) - size * 180, len: 0.07 + size * 0.05, loud: 0.022 + size * 0.03, pan });
        // and the drops come back down.
        for (let i = 0, n = 4 + Math.round(size * 9); i < n; i++) blip(out, t + rnd(0.14, 0.4 + size * 0.6), { f: rnd(900, 2600), len: rnd(0.02, 0.05), loud: rnd(0.006, 0.028), pan: near() });
      },
    },
    bonk: {
      name: 'Bonks', level: 0.6, gain: 1.6, gap: 0.1,
      retro: {
        // Hit, tumble down the scale, see stars.
        play(out, t, { size = 0.5, pan = 0 } = {}) {
          burst(out, t, { f: 700, to: 200, len: 0.09, loud: 0.3, pan });
          tone(out, t + 0.03, { f: 620 - size * 200, to: 110, len: 0.26, loud: 0.1, pan });
          [784, 1047, 784, 1047, 1319].forEach((f, i) => tone(out, t + 0.32 + i * 0.07, { f, len: 0.07, loud: 0.05 * 0.85 ** i, pan }));
        },
      },
      // A jumping fish meets the border. Metal ones ring.
      play(out, t, { size = 0.5, pan = 0 } = {}) {
        const low = 210 - size * 90, metal = /silver|steampunk|porthole|washer|microwave|store/.test(document.body.dataset.border);
        burst(out, t, { f: 900, len: 0.03, loud: 0.12, rise: 0.002, q: 1.5, pan });
        tone(out, t, { f: low * 1.7, to: low, len: 0.2, loud: 0.2, rise: 0.003, pan });
        if (metal) for (const [k, l, len] of [[1, 0.05, 0.9], [2.76, 0.03, 0.6], [5.4, 0.012, 0.35]]) tone(out, t, { f: (620 - size * 200) * k, len, loud: l, rise: 0.003, pan });
        // Seeing stars.
        for (let i = 0; i < 5; i++) tone(out, t + 0.16 + i * 0.075, { f: i % 2 ? 520 : 680, to: i % 2 ? 680 : 520, len: 0.09, loud: 0.028 * 0.75 ** i, type: 'triangle', pan });
      },
    },
    shark: {
      name: 'Shark warning', level: 0.6, gain: 2.4, gap: 0.2,
      // Two low notes. They come quicker as the shark gets nearer (see src/patterns.js).
      play(out, t, { near = 0, pan = 0 } = {}) {
        for (const [wait, f] of [[0, 73], [0.2, 69]]) for (const [k, l] of [[1, 0.12], [2, 0.07], [3, 0.025]]) tone(out, t + wait, { f: f * k, len: 0.19, loud: l * (0.4 + 0.6 * near), rise: 0.02, type: 'triangle', pan });
      },
    },
    feeding: {
      name: 'Feeding', level: 0.6, gain: 2.6, gap: 0.05,
      // flakes: how many just landed on the water. Without it, one gets nibbled.
      play(out, t, { flakes = 0, pan = 0 } = {}) {
        for (let i = 0; i < flakes; i++) blip(out, t + rnd(0, 0.7), { f: rnd(900, 1700), len: rnd(0.03, 0.06), loud: rnd(0.012, 0.04), pan: Tank.clamp(pan + rnd(-0.15, 0.15), -1, 1) });
        if (!flakes) for (const wait of [0, rnd(0.06, 0.1)]) {
          burst(out, t + wait, { f: rnd(1300, 1900), len: 0.03, loud: 0.05, rise: 0.004, q: 2, pan });
          tone(out, t + wait, { f: 420, to: 260, len: 0.035, loud: 0.03, rise: 0.004, pan });
        }
      },
    },
    gravel: {
      name: 'Gravel', level: 0.5, gain: 6, gap: 0.3,
      play(out, t, { pan = 0 } = {}) {
        for (let i = 0, n = pick([1, 2, 2, 3, 4]); i < n; i++) burst(out, t + rnd(0, 0.16), { f: rnd(2400, 5200), len: rnd(0.014, 0.03), loud: rnd(0.03, 0.09), rise: 0.002, q: 5, pan });
      },
    },
    crickets: {
      name: 'Night crickets', level: 0.5, gain: 3, only: night,
      often: () => rnd(0.35, 1.1),
      play(out, t) {
        const [f, pan] = pick([[4150, -0.7], [4480, 0.65], [3890, 0.1]]), loud = rnd(0.012, 0.03);
        for (let i = 0; i < 4; i++) tone(out, t + i * 0.048, { f, len: 0.036, loud, pan });
      },
    },
    rain: {
      name: 'Rain on window', level: 0, gain: 1.6,
      start(out) {
        rush(out, { type: 'bandpass', f: 1500, q: 0.4, loud: 0.03, sway: 0.25, slow: 0.07 });
        rush(out, { type: 'lowpass', f: 380, q: 0.5, loud: 0.045, sway: 0.3, slow: 0.11 });
      },
      retro: { start: (out) => chipLoop(out, { f: 3600, noisy: true, loud: 0.011, beat: 0.25 }) },
      often: () => rnd(0.02, 0.13),
      play: (out, t) => burst(out, t, { f: rnd(1300, 3800), len: rnd(0.012, 0.035), loud: rnd(0.01, 0.07), rise: 0.002, q: 3, pan: rnd(-0.9, 0.9) }),
    },
  };

  // --- playing them --------------------------------------------------------------
  // Everything exists twice, as the real thing and as a game console, and the view decides which one is heard.
  let ctx, out, real, chip, on = false, edge, edgeOn = true;
  const levels = {}, amounts = {}, outs = {}, chips = {}, due = {}, last = {};
  for (const [id, s] of Object.entries(Tank.SOUNDS)) { levels[id] = s.level; amounts[id] = s.amount; }

  const loud = (id) => levels[id] ** 2 * Tank.SOUNDS[id].gain * (Tank.SOUNDS[id].ease?.() ?? 1); // squared, so the slider feels even to the ear
  const glide = (param, v, slow) => param.setTargetAtTime(v, ctx.currentTime, slow);
  const fade = () => glide(out.gain, on ? 0.8 : 0, on ? 0.5 : 0.15);
  const live = () => on && ctx?.state === 'running';
  const bus = (id) => (retro ? chips : outs)[id];
  const make = (id) => (retro && Tank.SOUNDS[id].retro?.play) || Tank.SOUNDS[id].play;
  const setLoud = (id, slow) => { glide(outs[id].gain, loud(id), slow); glide(chips[id].gain, loud(id), slow); };
  const border = () => Tank.BORDER_SOUNDS[document.body.dataset.border];

  // Each border gets a fresh output, so nothing from the last one lingers.
  const changeBorder = () => {
    if (!ctx) return;
    const old = edge;
    if (old) { glide(old.gain, 0, 0.05); setTimeout(() => { old.disconnect(); old.done?.(); }, 500); }
    edge = ctx.createGain(); edge.gain.value = edgeOn ? 1 : 0; edge.connect(real); edge.connect(chip);
    for (const k of Object.keys(due)) if (k.startsWith('border')) delete due[k];
    border()?.start?.(edge);
  };
  const begin = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    real = ctx.createGain(); real.gain.value = retro ? 0 : 1; real.connect(out);
    chip = ctx.createGain(); chip.gain.value = retro ? 1 : 0;
    // The console's warm, slightly muffled sound, and its famous echo.
    const warm = filter(ctx, 'lowpass', 6500), echo = ctx.createDelay(1), again = ctx.createGain(), wet = ctx.createGain();
    echo.delayTime.value = 0.18; again.gain.value = 0.35; wet.gain.value = 0.3;
    chip.connect(warm).connect(out); warm.connect(echo).connect(again).connect(echo); echo.connect(wet).connect(out);
    for (const [id, s] of Object.entries(Tank.SOUNDS)) {
      for (const [set, to, start] of [[outs, real, s.start], [chips, chip, s.retro?.start]]) {
        set[id] = ctx.createGain(); set[id].gain.value = loud(id); set[id].connect(to);
        start?.(set[id]);
      }
    }
    changeBorder();
    setInterval(tick, 200);
    fade();
  };
  // Line up what is due soon. Hidden pages get fewer turns, so look further ahead there.
  const line = (id, s, play, to, heard, amount) => {
    const now = ctx.currentTime, until = now + (document.hidden ? 1.6 : 0.4);
    if (!(due[id] > now)) due[id] = now + (s.wait ? s.often(amount, 0) : 0.02);
    for (; due[id] < until; due[id] += s.often(amount, due[id] - now)) if (heard) play(to, due[id]);
  };
  const tick = () => {
    if (!live()) return;
    for (const [id, s] of Object.entries(Tank.SOUNDS)) {
      if (s.ease) setLoud(id, 0.6);
      if (s.often && (!s.only || s.only())) line(id, s, make(id), bus(id), levels[id] > 0, amounts[id]);
    }
    const b = border();
    b?.follow?.(edge);
    b?.repeat?.forEach((s, i) => line(`border${i}`, s, s.play, edge, edgeOn));
  };
  // Browsers keep a page silent until someone clicks or presses a key on it.
  // Listening early (capture) means the click that starts the sound is heard too.
  const wake = () => { if (on) { if (!ctx) begin(); if (ctx.state !== 'running') ctx.resume(); } };
  addEventListener('click', wake, true);
  addEventListener('keydown', wake, true);

  Tank.sound = {
    turn(v) {
      on = v;
      if (ctx) fade(); // before the first click there is nothing to fade
      if (navigator.userActivation?.isActive) wake();
    },
    level(id, v) {
      levels[id] = v;
      if (ctx) setLoud(id, 0.05);
    },
    amount(id, v) { amounts[id] = v; },
    // Make one now, for something that just happened in the tank.
    play(id, how) {
      if (!live() || !(levels[id] > 0)) return;
      const s = Tank.SOUNDS[id], now = ctx.currentTime;
      if (now - last[id] < (s.gap || 0)) return;
      last[id] = now;
      make(id)(bus(id), now + 0.01, how);
    },
    // The old school view sounds like an old game console.
    retro(v) {
      if (v === retro) return;
      retro = v;
      if (!ctx) return;
      glide(real.gain, v ? 0 : 1, 0.08); glide(chip.gain, v ? 1 : 0, 0.08);
      if (v && live()) [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(chip, ctx.currentTime + 0.05 + i * 0.07, { f, len: i === 5 ? 0.5 : 0.08, loud: 0.035 })); // power on
    },
    borders(v) { edgeOn = v; if (edge) glide(edge.gain, v ? 1 : 0, 0.1); },
    changeBorder,
    // Someone used the border: turned its knob, put in a coin.
    act(name, how) { if (live()) border()?.[name]?.(edge, ctx.currentTime + 0.01, how); },
  };
})();
