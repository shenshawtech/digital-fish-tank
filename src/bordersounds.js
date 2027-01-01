// The sounds that come with a border. One switch in the Sound panel turns them all on or off.
//   repeat   sounds that keep coming back: how often, in seconds, and how to play one
//   start, follow   a sound that never stops, and what to change about it as things happen
//   anything else   played when that happens (see src/antics.js and src/pinball.js)
(() => {
  const { rnd, pick, tone, burst, blip, noise, filter } = Tank.synth;
  const notes = (out, t, list, how) => list.forEach(([f, at], i) => tone(out, t + at, { f, len: 0.12, loud: 0.03, rise: 0.004, type: 'square', ...how, ...(i === list.length - 1 && how.last) }));

  Tank.BORDER_SOUNDS = {
    washer: {
      // The motor winds up and down with the dial.
      start(out) {
        const ctx = out.context, o = ctx.createOscillator(), low = filter(ctx, 'lowpass', 260), g = ctx.createGain();
        const src = ctx.createBufferSource(), band = filter(ctx, 'bandpass', 500, 1.2), air = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = 24; g.gain.value = air.gain.value = 0;
        src.buffer = noise(ctx); src.loop = true;
        o.connect(low).connect(g).connect(out); src.connect(band).connect(air).connect(out);
        o.start(); src.start();
        out.motor = { o, band, g, air };
        out.done = () => { o.stop(); src.stop(); };
      },
      follow(out) {
        const w = Tank.washing || 0, t = out.context.currentTime, m = out.motor, slow = w ? 1.6 : 0.9;
        m.o.frequency.setTargetAtTime([24, 42, 58, 118][w], t, slow);
        m.g.gain.setTargetAtTime([0, 0.025, 0.04, 0.06][w], t, slow * 0.6);
        m.band.frequency.setTargetAtTime([300, 400, 600, 1500][w], t, slow);
        m.air.gain.setTargetAtTime([0, 0.004, 0.01, 0.035][w], t, slow);
      },
      repeat: [{
        often: () => [0.5, 1.7, 1.05, 0.5][Tank.washing || 0] * rnd(0.92, 1.08),
        play(out, t) {
          if (!Tank.washing) return;
          const pan = rnd(-0.4, 0.4);
          burst(out, t, { f: rnd(350, 550), to: rnd(900, 1300), len: 0.55, loud: 0.09, rise: 0.22, pan });
          blip(out, t + 0.2, { f: rnd(130, 210), len: 0.16, loud: 0.05, pan });
        },
      }],
      wash(out, t, setting) {
        burst(out, t, { f: 1800, len: 0.03, loud: 0.12, rise: 0.002, q: 3 }); // the dial clunks
        if (!setting) for (const at of [1.6, 2.3, 3]) for (const f of [311, 315]) tone(out, t + at, { f, len: 0.5, loud: 0.03, rise: 0.01, type: 'square' }); // done!
      },
    },
    microwave: {
      feed(out, t) {
        tone(out, t, { f: 1950, len: 0.1, loud: 0.05, rise: 0.005 });
        if (t < out.busy) return; // one bag at a time
        const len = 9;
        out.busy = t + len + 1;
        for (const [f, loud] of [[60, 0.03], [120, 0.025], [180, 0.01], [240, 0.008]]) {
          const ctx = out.context, o = ctx.createOscillator(), g = ctx.createGain();
          o.frequency.value = f;
          g.gain.setValueAtTime(0, t + 0.2); g.gain.linearRampToValueAtTime(loud, t + 0.5);
          g.gain.setValueAtTime(loud, t + len - 0.1); g.gain.linearRampToValueAtTime(0, t + len);
          o.connect(g).connect(out); o.start(t + 0.2); o.stop(t + len + 0.1);
        }
        // Pops start slowly, go wild, then tail off.
        for (let i = 0; i < 34; i++) {
          const at = t + 1.6 + (len - 2) * (Math.random() + Math.random() + Math.random()) / 3, pan = rnd(-0.3, 0.3);
          burst(out, at, { f: rnd(700, 1500), len: 0.045, loud: rnd(0.07, 0.2), rise: 0.002, q: 1.5, pan });
          tone(out, at, { f: rnd(260, 420), to: 110, len: 0.05, loud: 0.08, rise: 0.002, pan });
        }
        for (const [f, loud, ring] of [[2093, 0.09, 1.6], [4190, 0.03, 0.9], [6310, 0.012, 0.5]]) tone(out, t + len + 0.1, { f, len: ring, loud, rise: 0.003 }); // ding
      },
    },
    win95: {
      // A chime that says something has gone wrong, but not very.
      // Cut short when another window is right behind it.
      popup(out, t, more) {
        for (const [f, at] of [[233, 0], [349, 0], [440, 0.03], [587, 0.06]]) {
          tone(out, t + at, { f, len: more ? 0.2 : 0.9, loud: more ? 0.03 : 0.05, rise: 0.006, type: 'triangle' });
          tone(out, t + at, { f: f * 2, len: more ? 0.12 : 0.35, loud: more ? 0.01 : 0.015, rise: 0.004 });
        }
      },
    },
    arcade: {
      repeat: [{
        often: () => rnd(7, 16),
        play(out, t) {
          const root = pick([262, 330, 392]), pan = rnd(-0.5, 0.5);
          pick([
            () => notes(out, t, [0, 4, 7, 12].map((n, i) => [root * 2 ** (n / 12), i * 0.09]), { pan, loud: 0.018 }),
            () => [0, 1, 2].forEach((i) => tone(out, t + i * 0.14, { f: root * 3, to: root, len: 0.12, loud: 0.018, type: 'square', pan })),
            () => { for (let i = 0; i < 6; i++) tone(out, t + i * 0.07, { f: root * pick([1, 1.25, 1.5, 2, 2.5]), len: 0.06, loud: 0.018, rise: 0.003, type: 'square', pan }); },
          ])();
        },
      }],
      feed(out, t) {
        // The coin rattles down, then a credit.
        [0, 0.09, 0.2, 0.26].forEach((at) => { const f = rnd(2600, 3900); for (const k of [1, 1.47]) tone(out, t + at, { f: f * k, len: 0.09, loud: 0.03, rise: 0.002 }); });
        burst(out, t + 0.36, { f: 420, len: 0.07, loud: 0.15, rise: 0.003 });
        notes(out, t + 0.5, [[784, 0], [1175, 0.08]], { len: 0.09, last: { len: 0.4 } });
      },
    },
    // Silent until someone plays. Bells for the bumpers, clunks for everything else.
    pinball: {
      launch(out, t, power) {
        burst(out, t, { f: 500, len: 0.06, loud: 0.25, rise: 0.002, q: 1.5, pan: 0.6 });
        for (let i = 0; i < 4; i++) tone(out, t + 0.02 + i * 0.05, { f: 190 - i * 14, len: 0.05, loud: 0.05 / (i + 1), rise: 0.003, type: 'triangle', pan: 0.6 }); // the spring settles
        burst(out, t + 0.04, { f: 500, to: 1800 + power * 1500, len: 0.5, loud: 0.06, rise: 0.08, q: 2, pan: 0.5 });
      },
      bumper(out, t, { i, pan }) {
        burst(out, t, { f: 320, len: 0.05, loud: 0.2, rise: 0.002, q: 1.5, pan });
        const f = [1568, 1175, 1319, 988, 1047][i];
        for (const [times, loud, len] of [[1, 0.075, 0.9], [2.76, 0.025, 0.45], [5.4, 0.01, 0.2]]) tone(out, t + 0.01, { f: f * times, len, loud, rise: 0.002, pan }); // ding!
      },
      letter(out, t, i) { notes(out, t, [[[784, 988, 1175, 1568][i], 0], [[1175, 1319, 1568, 2093][i], 0.07]], { len: 0.1, loud: 0.025, last: { len: 0.25 } }); },
      gary(out, t) { notes(out, t, [[523, 0], [659, 0.09], [784, 0.18], [1047, 0.27], [784, 0.4], [1047, 0.5]], { loud: 0.035, last: { len: 0.6 } }); },
      flip(out, t, side) { burst(out, t, { f: 700, len: 0.035, loud: 0.2, rise: 0.002, q: 1.2, pan: side ? 0.3 : -0.3 }); tone(out, t, { f: 150, to: 90, len: 0.06, loud: 0.09, rise: 0.002, pan: side ? 0.3 : -0.3 }); },
      bump(out, t) { blip(out, t, { f: 300, len: 0.1, loud: 0.06 }); blip(out, t + 0.09, { f: 420, len: 0.08, loud: 0.04 }); },
      save(out, t) { notes(out, t, [[392, 0], [523, 0.07], [784, 0.14]], { loud: 0.025 }); },
      nudge(out, t) { burst(out, t, { f: 180, len: 0.14, loud: 0.3, rise: 0.003, q: 0.8 }); },
      tilt(out, t) { tone(out, t, { f: 196, to: 62, len: 1.1, loud: 0.06, type: 'sawtooth' }); },
      drain(out, t) { notes(out, t, [[392, 0], [349, 0.16], [311, 0.32]], { len: 0.18, loud: 0.022, type: 'triangle', last: { to: 220, len: 0.6 } }); },
      over(out, t) { notes(out, t, [[523, 0], [494, 0.18], [466, 0.36], [440, 0.54]], { len: 0.2, loud: 0.022, type: 'triangle', last: { to: 330, len: 0.9 } }); },
    },
    tv: {
      channel(out, t) {
        burst(out, t, { f: 900, len: 0.04, loud: 0.3, rise: 0.002, q: 2 }); // ker-chunk
        burst(out, t + 0.05, { f: 1200, len: 0.55, loud: 0.09, rise: 0.02, type: 'highpass' });
        burst(out, t + 0.12, { f: 3000, to: 900, len: 0.3, loud: 0.07, q: 4 });
      },
    },
    porthole: {
      repeat: [{
        often: () => 9,
        play(out, t) { [[0.06, 0, 0], [0.02, 1.1, -0.5], [0.008, 2.2, 0.6]].forEach(([loud, at, pan]) => tone(out, t + at, { f: 1080, to: 1050, len: 1.7, loud, pan })); },
      }],
    },
    steampunk: {
      repeat: [
        { often: () => 0.5, play: (out, t) => { const tock = Math.round(t * 2) % 2; burst(out, t, { f: tock ? 1900 : 2700, len: 0.022, loud: 0.26, rise: 0.002, q: 6, pan: -0.4 }); } },
        { often: () => rnd(6, 13), play: (out, t) => { for (let i = 0, n = pick([1, 1, 2]); i < n; i++) burst(out, t + i * 0.45, { f: 2600, to: 5200, len: i === n - 1 ? 0.8 : 0.3, loud: 0.05, rise: 0.05, q: 0.6, pan: 0.5 }); } },
      ],
    },
    tape: {
      // In time with the drop you can see.
      repeat: [{
        wait: true,
        often(_, ahead) {
          const now = document.querySelector('#fixtures .drip')?.getAnimations?.()[0]?.currentTime, fall = 2.9;
          if (typeof now !== 'number') return 4;
          const left = (((fall - now / 1000 - ahead) % 4) + 4) % 4;
          return left < 0.5 ? left + 4 : left;
        },
        play(out, t) { blip(out, t, { f: rnd(520, 640), len: 0.09, loud: 0.08, pan: -0.5 }); blip(out, t + 0.1, { f: 900, len: 0.05, loud: 0.02, pan: -0.5 }); },
      }],
    },
  };
})();
