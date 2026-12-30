// Optional sound: a filter hum and soft bubbles, made on the fly with Web Audio.
(() => {
  let ctx, out, timer;
  const blip = () => {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), pan = ctx.createStereoPanner();
    const f = 280 + Math.random() * 620, len = 0.05 + Math.random() * 0.09;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * (1.5 + Math.random()), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.02 + Math.random() * 0.05, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    pan.pan.value = Math.random() * 1.2 - 0.6;
    o.connect(g).connect(pan).connect(out);
    o.start(t); o.stop(t + len + 0.02);
  };
  const start = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    // Brown noise through a low-pass filter: moving water.
    const buf = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate), data = buf.getChannelData(0), n = data.length;
    let b = 0;
    for (let i = 0; i < n; i++) { b = (b + (Math.random() * 2 - 1) * 0.02) / 1.02; data[i] = b * 3; }
    for (let i = 0; i < 4000; i++) data[n - 4000 + i] = Tank.lerp(data[n - 4000 + i], data[0], i / 4000); // no click at the loop
    const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; src.loop = true; low.type = 'lowpass'; low.frequency.value = 420; g.gain.value = 0.3;
    src.connect(low).connect(g).connect(out); src.start();
  };
  const bubbles = () => {
    if (!document.hidden) blip();
    timer = setTimeout(bubbles, Math.random() < 0.65 ? 40 + Math.random() * 120 : 300 + Math.random() * 900);
  };
  Tank.setSound = (on) => {
    if (on && !ctx) start();
    if (!ctx) return;
    clearTimeout(timer);
    ctx.resume();
    out.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.5);
    if (on) bubbles();
  };
})();
