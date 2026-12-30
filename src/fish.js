// Builds a fish from its description: body, fins, eyes and painted skin. No model files.
// Model space: nose at x = +0.5, tail base at x = -0.5, up is +y.
(() => {
  const { lerp, clamp, noise, fbm, smooth } = Tank;

  // Goldfish outline: distance from nose, back height, belly depth, half width.
  const PROFILE = [
    [0, 0.012, -0.03, 0.02], [0.03, 0.045, -0.055, 0.042], [0.1, 0.095, -0.095, 0.075], [0.2, 0.15, -0.142, 0.1],
    [0.32, 0.187, -0.178, 0.115], [0.45, 0.19, -0.19, 0.115], [0.6, 0.158, -0.168, 0.095], [0.75, 0.108, -0.115, 0.063],
    [0.88, 0.07, -0.073, 0.034], [1, 0.06, -0.062, 0.018],
  ];

  // The kinds of goldfish. "deep" and "wide" round the body out; "patches" is the painted pattern.
  Tank.VARIETIES = {
    comet: { deep: 0.95, wide: 1, tail: 'single', flow: 1.15, base: '#ff7a12', back: '#e0480a', belly: '#ffc65c', fin: '#ff8a2a', patches: null },
    common: { deep: 1.02, wide: 1.05, tail: 'single', flow: 0.8, base: '#ffa01e', back: '#e8700c', belly: '#ffe08a', fin: '#ffb04a', patches: null },
    sarasa: { deep: 0.97, wide: 1, tail: 'single', flow: 1.15, base: '#fff3e6', back: '#ffe9d8', belly: '#ffffff', fin: '#ffd9c4', patches: [['#ee3a12', 0.02]] },
    shubunkin: { deep: 0.97, wide: 1, tail: 'single', flow: 1.1, base: '#b9c6d8', back: '#6f86ad', belly: '#f3efe8', fin: '#d9dbe2', patches: [['#f07a22', 0.12], ['#1d2230', 0.3]] },
    fantail: { deep: 1.38, wide: 1.55, tail: 'double', flow: 1, base: '#ff8216', back: '#ea4d08', belly: '#ffd070', fin: '#ff9a3c', patches: null },
    ryukin: { deep: 1.45, wide: 1.5, tail: 'double', flow: 1.15, base: '#fff4ea', back: '#fff0e2', belly: '#ffffff', fin: '#ffe3d2', patches: [['#f0390f', -0.04]] },
    moor: { deep: 1.35, wide: 1.5, tail: 'double', flow: 1.1, base: '#2b2a33', back: '#15151b', belly: '#5a5048', fin: '#26252d', patches: null, eyes: 1.5 },
  };

  // Everything else is shaped by a handful of numbers (see src/species.js).
  const shaped = ({ deep, belly, wide, peak, stem, nose = 0, blunt = 1 }, u) => {
    const rise = Math.sin(Math.min(1, u / peak) * Math.PI / 2) ** (0.6 * blunt), x = clamp((u - peak) / (1 - peak), 0, 1);
    const fall = 0.5 + 0.5 * Math.cos(Math.PI * x ** 1.1);
    const side = (h) => (u < peak ? h * rise : lerp(stem, h, fall));
    const mid = nose * (1 - smooth(0, peak * 0.9, u));
    return { top: mid + side(deep) + 0.004, bottom: mid - side(belly) - 0.004, half: u < peak ? wide * rise ** 0.85 + 0.004 : lerp(Math.min(0.02, wide * 0.4), wide, fall) };
  };

  const at = (v, u) => {
    if (v.shape) return shaped(v.shape, u);
    let i = 0;
    while (i < PROFILE.length - 2 && PROFILE[i + 1][0] < u) i++;
    const P = (k) => PROFILE[clamp(k, 0, PROFILE.length - 1)];
    const a = P(i), b = P(i + 1), h = b[0] - a[0], t = clamp((u - a[0]) / h, 0, 1);
    // Hermite interpolation keeps the outline smooth.
    const f = (k) => {
      const m0 = i === 0 ? (b[k] - a[k]) / h * 1.6 : (b[k] - P(i - 1)[k]) / (b[0] - P(i - 1)[0]);
      const m1 = i + 2 >= PROFILE.length ? (b[k] - a[k]) / h : (P(i + 2)[k] - a[k]) / (P(i + 2)[0] - a[0]);
      const t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * h * m1;
    };
    // Round bodies still taper to a slim tail base.
    const taper = 1 - smooth(0.7, 1, u) * 0.75;
    const deep = 1 + (v.deep - 1) * taper, wide = 1 + (v.wide - 1) * taper;
    return { top: f(1) * deep, bottom: f(2) * deep, half: f(3) * wide };
  };

  const geometry = (pos, uv, flex, flap, mouth, index, color) => {
    const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute, n = pos.length / 3;
    const fill = (a) => (Array.isArray(a) ? a : new Array(n).fill(a));
    g.setAttribute('position', new F(pos, 3));
    g.setAttribute('uv', new F(uv, 2));
    g.setAttribute('aFlex', new F(fill(flex), 1));
    g.setAttribute('aFlap', new F(fill(flap), 1));
    g.setAttribute('aMouth', new F(fill(mouth), 1));
    if (color) g.setAttribute('color', new F(color, 4));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };

  // The skin texture: the top 3/4 is the body (v = 0 back, 0.75 belly); the strip below holds eyes and lips.
  const BODY_V = 0.75;
  const EYE = { u: 0.125, v: 0.875, r: 0.11 };

  const mouthY = (v) => (v.shape ? v.shape.nose || 0 : -0.009);

  function body(v) {
    const [N, M] = v.fine ? [56, 32] : [34, 18], pos = [], uv = [], index = [];
    for (let i = 0; i <= N; i++) {
      const u = (i / N) ** 1.35, p = at(v, u), cy = (p.top + p.bottom) / 2, h = (p.top - p.bottom) / 2;
      for (let j = 0; j <= M; j++) {
        const a = (j / M) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
        pos.push(0.5 - u, cy + c * h, Math.sign(s) * Math.abs(s) ** 0.9 * p.half);
        uv.push(u, (a <= Math.PI ? a / Math.PI : 2 - a / Math.PI) * BODY_V);
        if (i < N && j < M) {
          const A = i * (M + 1) + j, B = A + M + 1;
          index.push(A, B, A + 1, A + 1, B, B + 1);
        }
      }
    }
    const g = geometry(pos, uv, 0, 0, 0, index), n = g.attributes.normal;
    for (let i = 0; i <= N; i++) { // close the lighting seam along the back
      const A = i * (M + 1), B = A + M;
      const x = n.getX(A) + n.getX(B), y = n.getY(A) + n.getY(B), l = Math.hypot(x, y) || 1;
      n.setXYZ(A, x / l, y / l, 0); n.setXYZ(B, x / l, y / l, 0);
    }
    const parts = [g];
    const part = (geo, mouth, paint) => {
      const p = geo.attributes.position, q = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) q.setXY(i, ...paint(p.getX(i), p.getY(i)));
      const none = new Float32Array(p.count);
      geo.setAttribute('aFlex', new THREE.BufferAttribute(none, 1));
      geo.setAttribute('aFlap', new THREE.BufferAttribute(none.slice(), 1));
      geo.setAttribute('aMouth', new THREE.BufferAttribute(none.slice().fill(mouth), 1));
      parts.push(geo);
    };
    const gold = !v.shape, eu = v.eyeU || (gold ? 0.135 : 0.12), E = at(v, eu), mid = (E.top + E.bottom) / 2, high = (E.top - E.bottom) / 2;
    const r = gold ? 0.033 * (v.eyes || 1) * (v.tail === 'double' ? 1.1 : 1) : 0.036 * (v.eye || 1);
    const ey = gold ? E.top * 0.26 : mid + high * (v.eyeY ?? 0.18), ez = gold ? (v.eyes ? 0.98 : 0.86) : Math.sqrt(1 - (v.eyeY ?? 0.18) ** 2) * 0.88;
    for (const side of [-1, 1]) {
      const eye = new THREE.SphereGeometry(r, v.fine ? 20 : 12, v.fine ? 14 : 8).scale(1, 1, v.eyes ? 0.9 : 0.6);
      part(eye, 0, (x, y) => [EYE.u + (x / r) * EYE.r * 0.48, EYE.v - (y / r) * EYE.r]);
      eye.rotateY(side * -0.22).translate(0.5 - eu, ey, side * E.half * ez);
    }
    const L = v.lips || (gold ? 1 : 0.75), my = mouthY(v);
    part(new THREE.TorusGeometry(0.0165 * L, 0.0085 * L, 6, 12).rotateY(Math.PI / 2).translate(0.5, my, 0), 1, () => [0.45, 0.88]);
    part(new THREE.SphereGeometry(0.015 * L, 8, 6).scale(0.4, 1, 1).translate(0.4995, my, 0), 1, () => [0.7, 0.88]);
    // Whiskers (and the bristles on a bristlenose).
    for (const [u, y, len, up] of v.barbels || []) for (const side of [-1, 1]) {
      const p = at(v, u + 0.01), dir = new THREE.Vector3(up ? 0.55 : 0.35, up ? 0.75 : -0.75, side * 0.6).normalize();
      const whisker = new THREE.ConeGeometry(0.006, len, 5, 3).translate(0, len / 2, 0);
      whisker.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)).translate(0.5 - u, up ? p.top * 0.6 + y * 0.3 : my + y * 0.4, side * p.half * 0.7);
      part(whisker, 0, () => [0.45, 0.88]);
    }
    return Tank.merge(parts);
  }

  // --- fins -----------------------------------------------------------------
  const sample = (line, t) => {
    const f = t * (line.length - 1), i = Math.min(line.length - 2, Math.floor(f)), k = f - i;
    const P = (n) => line[clamp(n, 0, line.length - 1)], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    return [0, 1, 2].map((n) => {
      const q = [a[n] || 0, b[n] || 0, c[n] || 0, d[n] || 0];
      return 0.5 * (2 * q[1] + (q[2] - q[0]) * k + (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3]) * k * k + (3 * q[1] - q[0] - 3 * q[2] + q[3]) * k * k * k);
    });
  };

  // A fin is a sheet stretched between a root line and a tip line.
  function fin(root, tip, { rays = 12, flap = 0, flex = 1, color, edge, solid = 0.95, sheer = 0.55, fine = true }) {
    const [S, R] = fine ? [30, 10] : [16, 5], pos = [], uv = [], fx = [], fl = [], col = [], index = [];
    const stops = (Array.isArray(color) ? color : [color, edge || color]).map((x) => new THREE.Color(x)), c = new THREE.Color();
    for (let i = 0; i <= S; i++) {
      const s = i / S, p = sample(root, s), q = sample(tip, s);
      const scallop = 1 - 0.035 * Math.abs(Math.sin(s * rays * Math.PI));
      for (let j = 0; j <= R; j++) {
        const r = (j / R) * scallop;
        pos.push(lerp(p[0], q[0], r), lerp(p[1], q[1], r), lerp(p[2], q[2], r));
        uv.push(s * rays / 12, j / R);
        fx.push(r * flex); fl.push(r * flap);
        const k = Math.min(r * (stops.length - 1), stops.length - 1.001), n = Math.floor(k);
        c.copy(stops[n]).lerp(stops[n + 1] || stops[n], k - n);
        col.push(c.r, c.g, c.b, lerp(solid, sheer, r));
        if (i < S && j < R) {
          const A = i * (R + 1) + j, B = A + R + 1;
          index.push(A, A + 1, B, A + 1, B + 1, B);
        }
      }
    }
    return geometry(pos, uv, fx, fl, 0, index, col);
  }

  // Tail outlines: [distance behind the tail base, height], top to bottom.
  const TAILS = {
    fork: [[0.1, 0.11], [0.28, 0.25], [0.4, 0.25], [0.27, 0.09], [0.21, 0], [0.27, -0.09], [0.4, -0.25], [0.28, -0.25], [0.1, -0.11]],
    round: [[0.05, 0.09], [0.16, 0.15], [0.26, 0.11], [0.29, 0], [0.26, -0.11], [0.16, -0.15], [0.05, -0.09]],
    truncate: [[0.07, 0.09], [0.2, 0.16], [0.29, 0.17], [0.27, 0.05], [0.27, -0.05], [0.29, -0.17], [0.2, -0.16], [0.07, -0.09]],
    fan: [[0.08, 0.1], [0.35, 0.3], [0.62, 0.36], [0.7, 0.14], [0.71, 0], [0.7, -0.14], [0.62, -0.36], [0.35, -0.3], [0.08, -0.1]],
    veil: [[0.05, 0.14], [0.22, 0.4], [0.52, 0.46], [0.78, 0.26], [0.88, -0.05], [0.86, -0.38], [0.62, -0.58], [0.26, -0.44], [0.05, -0.16]],
    sword: [[0.05, 0.09], [0.18, 0.15], [0.26, 0.1], [0.28, 0.02], [0.3, -0.06], [0.62, -0.13], [0.95, -0.17], [0.55, -0.175], [0.2, -0.15], [0.05, -0.09]],
    streamer: [[0.08, 0.1], [0.28, 0.22], [0.62, 0.3], [0.37, 0.15], [0.35, 0], [0.37, -0.15], [0.62, -0.3], [0.28, -0.22], [0.08, -0.1]],
  };

  function shapedFins(v) {
    const parts = [], F = v.fins, fine = v.fine, body = v.colors[3];
    const line = (list, side) => {
      const edge = (u) => { const p = at(v, u); return side > 0 ? p.top - 0.01 : p.bottom + 0.01; };
      const u0 = list[0][0], u1 = list[list.length - 1][0];
      return [[0, 0.25, 0.5, 0.75, 1].map((k) => { const u = lerp(u0, u1, k); return [0.5 - u, edge(u), 0]; }), list.map(([u, dx, dy]) => [0.5 - u - dx, edge(u) + side * dy, 0])];
    };
    const soft = v.flutter || 0.6;
    parts.push(fin(...line(F.top, 1), { color: F.topColor || body, rays: 14, flex: soft * 0.8, sheer: 0.7, fine }));
    parts.push(fin(...line(F.bottom, -1), { color: F.bottomColor || body, rays: 12, flex: soft * 0.8, sheer: 0.7, fine }));
    const [shape, len, high] = v.tail, h = at(v, 1).top;
    parts.push(fin([1, 0.5, 0, -0.5, -1].map((k) => [-0.485 - 0.02 * (1 - Math.abs(k)), h * 0.95 * k, 0]), TAILS[shape].map(([x, y]) => [-0.5 - x * len, y * high, 0]),
      { color: v.tailColor || body, rays: 24, flex: v.flutter || 1, fine }));
    const small = F.small || 1, pc = at(v, 0.27), pv = at(v, 0.44);
    for (const s of [-1, 1]) {
      const y = lerp(pc.top, pc.bottom, 0.66), w = pc.half * 0.85, k = small * (F.pectoral || 1), low = F.pectoral ? 0.35 : 1;
      parts.push(fin([[0.235, y + 0.012 * k, w * s], [0.225, y, w * s], [0.215, y - 0.014 * k, w * 0.96 * s]],
        [[0.15, y + 0.02 * k, (w + 0.06 * k) * s], [0.09, y - 0.02 * k * low, (w + 0.09 * k) * s], [0.09, y - 0.05 * k * low, (w + 0.075 * k) * s], [0.15, y - 0.06 * k * low, (w + 0.03 * k) * s]],
        { color: body, rays: 8, flap: s * small, flex: 0.3, solid: 0.8, sheer: 0.35, fine }));
      const root = [[0.09, pv.bottom + 0.012, pv.half * 0.3 * s], [0.065, pv.bottom + 0.01, pv.half * 0.3 * s], [0.045, pv.bottom + 0.01, pv.half * 0.28 * s]];
      if (F.threads) { // gouramis feel their way with two long threads
        parts.push(fin(root.map(([x, a, z], i) => [0.15 - i * 0.006, a, z]), [[-0.1, pv.bottom - 0.3, 0.05 * s], [-0.105, pv.bottom - 0.303, 0.05 * s], [-0.11, pv.bottom - 0.3, 0.05 * s]], { color: F.threads, rays: 1, flex: 0.9, sheer: 0.95, fine }));
      } else {
        const L = F.pelvic || 0.11 * small;
        parts.push(fin(root, [[0.05 - L * 0.35, pv.bottom - L * 0.85, (pv.half * 0.4 + 0.035) * s], [0.03 - L * 0.55, pv.bottom - L, (pv.half * 0.4 + 0.045) * s], [0.01 - L * 0.5, pv.bottom - L * 0.45, (pv.half * 0.4 + 0.02) * s]], { color: body, rays: 6, flap: s * 0.25, flex: 0.5, fine }));
      }
    }
    return Tank.merge(parts);
  }

  function fins(v) {
    if (v.shape) return shapedFins(v);
    const f = v.flow, edge = new THREE.Color(v.fin).lerp(new THREE.Color('#fff6e8'), v.eyes ? 0.08 : 0.4), c = { color: v.fin, edge };
    const back = (u, inset = 0.012) => [0.5 - u, at(v, u).top - inset, 0], belly = (u, inset = 0.012) => [0.5 - u, at(v, u).bottom + inset, 0];
    const D = v.deep, parts = [];
    const up = (u, dx, dy) => { const p = back(u); return [p[0] - dx, p[1] + dy, 0]; };
    const down = (u, dx, dy, z = 0) => { const p = belly(u); return [p[0] - dx, p[1] - dy, z]; };
    // Dorsal: tall at the front, sloping back.
    parts.push(fin([0.34, 0.44, 0.54, 0.64, 0.73].map((u) => back(u)),
      [up(0.34, 0.035, 0.09), up(0.4, 0.09, 0.17 * D ** 0.5), up(0.52, 0.11, 0.135), up(0.63, 0.12, 0.1), up(0.73, 0.12, 0.055)], { ...c, rays: 16, flex: 0.45, sheer: 0.7 }));

    if (v.tail === 'single') {
      parts.push(fin([[-0.47, 0.056, 0], [-0.5, 0.03, 0], [-0.505, 0, 0], [-0.5, -0.03, 0], [-0.47, -0.058, 0]],
        [[-0.62, 0.12, 0], [-0.76 - 0.1 * f, 0.2 + 0.05 * f, 0], [-0.74 - 0.2 * f, 0.19 + 0.05 * f, 0], [-0.7 - 0.06 * f, 0.075, 0], [-0.655 - 0.03 * f, 0, 0], [-0.7 - 0.06 * f, -0.08, 0], [-0.74 - 0.18 * f, -0.19 - 0.05 * f, 0], [-0.75 - 0.09 * f, -0.205 - 0.05 * f, 0], [-0.62, -0.125, 0]],
        { ...c, rays: 24 }));
      parts.push(fin([0.7, 0.75, 0.8].map((u) => belly(u)), [down(0.7, 0.05, 0.08), down(0.76, 0.1, 0.105), down(0.8, 0.1, 0.04)], { ...c, rays: 7, flex: 0.6 }));
    } else {
      // Fancy goldfish carry two full tails, spread apart and drooping at the ends.
      for (const s of [-1, 1]) {
        parts.push(fin([[-0.46, 0.055, 0.004 * s], [-0.495, 0.03, 0.006 * s], [-0.505, 0, 0.008 * s], [-0.5, -0.03, 0.01 * s], [-0.46, -0.056, 0.012 * s]],
          [[-0.6, 0.15, 0.02 * s], [-0.74 - 0.08 * f, 0.235, 0.06 * s], [-0.78 - 0.18 * f, 0.19, 0.11 * s], [-0.76 - 0.15 * f, 0.05, 0.13 * s], [-0.7 - 0.09 * f, -0.05, 0.13 * s], [-0.76 - 0.13 * f, -0.18, 0.18 * s], [-0.76 - 0.12 * f, -0.31, 0.21 * s], [-0.66, -0.29, 0.19 * s], [-0.56, -0.16, 0.12 * s]],
          { ...c, rays: 24, flex: 1.25 }));
        parts.push(fin([0.76, 0.8, 0.84].map((u) => belly(u)), [down(0.77, 0.05, 0.09, 0.04 * s), down(0.82, 0.1, 0.12, 0.05 * s), down(0.85, 0.09, 0.05, 0.03 * s)], { ...c, rays: 7, flex: 0.6 }));
      }
    }
    for (const s of [-1, 1]) {
      const w = at(v, 0.27).half, y = at(v, 0.27).bottom, b = at(v, 0.47);
      // Pectoral pair: small paddles behind the gills.
      parts.push(fin([[0.235, y * 0.5, w * 0.84 * s], [0.225, y * 0.58, w * 0.82 * s], [0.21, y * 0.66, w * 0.78 * s]],
        [[0.13, y * 0.5 - 0.015, (w + 0.075) * s], [0.075, y * 0.62 - 0.05, (w + 0.09) * s], [0.09, y * 0.7 - 0.09, (w + 0.075) * s], [0.15, y * 0.78 - 0.08, (w + 0.04) * s]], { ...c, rays: 9, flap: s, flex: 0.3, sheer: 0.4 }));
      // Pelvic pair under the belly.
      parts.push(fin([[0.06, b.bottom * 0.93, b.half * 0.32 * s], [0.03, b.bottom * 0.95, b.half * 0.32 * s], [0, b.bottom * 0.95, b.half * 0.3 * s]],
        [[-0.02, b.bottom - 0.09, (b.half * 0.4 + 0.05) * s], [-0.08, b.bottom - 0.105, (b.half * 0.4 + 0.06) * s], [-0.11, b.bottom - 0.05, (b.half * 0.4 + 0.035) * s]], { ...c, rays: 8, flap: s * 0.35, flex: 0.5 }));
    }
    return Tank.merge(parts);
  }

  // --- painted skin -----------------------------------------------------------
  // Strength (0..1) of one painted mark at a point on the skin.
  const markAt = ([kind, , a, b, c, e, f], u, d, seed) => {
    const o = [c, e, f].find((x) => x && typeof x === 'object') || {}, soft = o.soft ? 0.05 : 0.7;
    if (u < (o.u0 ?? -1) - 0.02 || u > (o.u1 ?? 2) + 0.02 || d < (o.d0 ?? -1) - 0.05 || d > (o.d1 ?? 2) + 0.05) return 0;
    const ends = smooth((o.u0 ?? -1) - 0.02, (o.u0 ?? -1) + 0.02, u) * (1 - smooth((o.u1 ?? 2) - 0.02, (o.u1 ?? 2) + 0.02, u)) * smooth((o.d0 ?? -1) - 0.05, (o.d0 ?? -1) + 0.05, d) * (1 - smooth((o.d1 ?? 2) - 0.05, (o.d1 ?? 2) + 0.05, d));
    const inside = (x) => 1 - smooth(soft, 1, x);
    let k = 0;
    if (kind === 'bar') k = inside(Math.abs(u - a - (o.slant || 0) * (d - 0.5) + noise(d * 5, a * 40, seed) * b * (o.wave ? 0.5 : 0.18)) / b);
    else if (kind === 'line') k = inside(Math.abs(d - a + noise(u * (o.wave ? 26 : 4), a * 30, seed) * (o.wave ? 0.03 * o.wave : 0.008)) / b);
    else if (kind === 'spot') k = inside(Math.hypot((u - a) / b, (d - c) / e));
    else if (kind === 'blotch') { const F = o.f || 1; k = smooth(a, a + 0.05, fbm(u * 3.6 * F + seed * 3.1 + a * 50, d * 2.1 * F + seed, a * 9, 4)); }
    else if (kind === 'dots') {
      const x = u * a, row = Math.round(d * a * 0.5), X = x + (row % 2 ? 0.5 : 0);
      const cx = Math.round(X), jx = noise(cx * 7.3, row * 3.1) * 0.22, jy = noise(cx * 2.7, row * 9.1, 5) * 0.22;
      k = 1 - smooth(b * 0.6, b, Math.hypot(X - cx - jx, d * a * 0.5 - row - jy));
    } else if (kind === 'worms') k = smooth(-0.12, 0.12, Math.sin((d * a + noise(u * 7, d * 4, seed) * 2.6 + noise(u * 17, d * 9, seed) * 0.8) * 3.1));
    else if (kind === 'wedge') k = smooth(a, a + 0.015, u) * inside(Math.abs(d - 0.52) / (0.36 * (1 - (u - a) / (b - a)) ** 0.8 + 0.05));
    else if (kind === 'fade') k = smooth(a, b, u + noise(d * 6, u * 9, seed) * 0.05);
    return k * ends * (o.a ?? 1);
  };

  const W = 1024, H = 512, BH = H * BODY_V;

  // Returns [colour map, glow map or null].
  function skin(v, seed) {
    if (v.shape) return shapedSkin(v, seed);
    return [goldSkin(v, seed), null];
  }

  function shapedSkin(v, seed) {
    const w = v.fine ? 768 : 512, h = w / 2, bh = h * BODY_V, C = (x) => new THREE.Color(x).convertLinearToSRGB();
    const [back, base, belly] = v.colors.map((x) => (Array.isArray(x) ? null : C(x))), marks = (v.marks || []).map((m) => [m, C(m[1]), (m.find((x) => x && typeof x === 'object') || {}).glow || 0]);
    const glows = marks.some((m) => m[2]), glow = new Uint8ClampedArray(w * h * 4), c = new THREE.Color();
    const map = Tank.canvasTexture(w, h, (g) => {
      const img = g.createImageData(w, h);
      for (let y = 0; y < bh; y++) for (let x = 0; x < w; x++) {
        const u = x / w, d = y / bh, i = (y * w + x) * 4;
        c.copy(base).lerp(back, 1 - smooth(0.05, 0.42, d + noise(u * 9, d * 4, seed) * 0.05)).lerp(belly, smooth(0.55, 0.92, d));
        let gr = 0, gg = 0, gb = 0;
        for (const [m, mc, gl] of marks) {
          const k = markAt(m, u, d, seed);
          if (k <= 0) continue;
          c.lerp(mc, k);
          gr = lerp(gr, mc.r * gl, k); gg = lerp(gg, mc.g * gl, k); gb = lerp(gb, mc.b * gl, k);
        }
        const k = 255 * (1 + noise(u * 60, d * 40, seed) * 0.04);
        img.data.set([c.r * k, c.g * k, c.b * k, 255], i);
        glow.set([gr * 255, gg * 255, gb * 255, 255], i);
      }
      g.putImageData(img, 0, 0);
      g.save(); g.scale(w / W, h / H);
      const dark = back.getHSL({}).l < 0.2 ? '#000' : '#' + back.clone().multiplyScalar(0.45).convertSRGBToLinear().getHexString();
      paintDetails(g, v, dark, v.scales ?? 0.8);
      g.restore();
    });
    const lit = glows ? Tank.canvasTexture(w, h, (g) => g.putImageData(new ImageData(glow, w, h), 0, 0)) : null;
    return [map, lit];
  }

  // Scales, gill cover, eye and mouth: shared by every fish.
  function paintDetails(g, v, dark, strength) {
    if (strength) scales((x, y, w, h, fade) => {
      g.globalAlpha = 0.17 * fade * strength; g.strokeStyle = dark; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(x, y, w, h, 0, -1.35, 1.35); g.stroke();
      g.globalAlpha = 0.18 * fade * strength; g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(x - 3, y, w, h, 0, -1, 1); g.stroke();
    });
    const gill = v.eyeU && v.eyeU < 0.1 ? 0 : 0.34;
    g.globalAlpha = gill; g.strokeStyle = dark; g.lineWidth = 4;
    g.beginPath(); g.ellipse(W * 0.165, BH * 0.56, W * 0.075, BH * 0.28, 0, -1.25, 1.35); g.stroke();
    g.globalAlpha = 1;
    const side = v.colors[1];
    g.fillStyle = side; g.fillRect(0, BH, W, H - BH);
    const ex = EYE.u * W, ey = EYE.v * H, er = EYE.r * H, iris = new THREE.Color(v.iris || '#d8c888');
    const disc = (r, fill, dx = 0, dy = 0) => { g.fillStyle = fill; g.beginPath(); g.ellipse(ex + dx, ey + dy, r * 0.96, r, 0, 0, 7); g.fill(); };
    disc(er * 1.1, '#1c1814'); disc(er * 0.88, '#' + iris.getHexString()); disc(er * 0.74, '#' + iris.clone().lerp(new THREE.Color('#fff'), 0.25).getHexString());
    disc(er * 0.56, '#050507'); disc(er * 0.14, '#fff', er * 0.2, -er * 0.26);
    g.fillStyle = side; g.fillRect(W * 0.38, BH + 4, W * 0.14, H - BH);
    g.fillStyle = '#2a1210'; g.fillRect(W * 0.63, BH + 4, W * 0.14, H - BH);
  }

  function goldSkin(v, seed) {
    return Tank.canvasTexture(W, H, (g) => {
      const img = g.createImageData(W, H), C = (x) => new THREE.Color(x).convertLinearToSRGB();
      const base = C(v.base), back = C(v.back), belly = C(v.belly), patches = (v.patches || []).map(([c, cut]) => [C(c), cut]), c = new THREE.Color();
      for (let y = 0; y < BH; y++) for (let x = 0; x < W; x++) {
        const u = x / W, d = y / BH; // d: 0 back .. 1 belly
        c.copy(base).lerp(back, 1 - smooth(0.02, 0.42, d + noise(u * 9, d * 4, seed) * 0.05)).lerp(belly, smooth(0.55, 0.95, d));
        for (const [pc, cut] of patches) {
          const n = fbm(u * 3.6 + seed * 3.1 + cut * 50, d * 2.1 + seed, cut * 9, 4) - d * 0.12;
          c.lerp(pc, smooth(cut, cut + 0.045, n));
        }
        const k = 1 + noise(u * 60, d * 40, seed) * 0.035, i = (y * W + x) * 4;
        img.data[i] = c.r * 255 * k; img.data[i + 1] = c.g * 255 * k; img.data[i + 2] = c.b * 255 * k; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      const dark = v.eyes ? '#000' : '#7a2200';
      scales((x, y, w, h, fade) => {
        g.globalAlpha = 0.17 * fade; g.strokeStyle = dark; g.lineWidth = 1.6;
        g.beginPath(); g.ellipse(x, y, w, h, 0, -1.35, 1.35); g.stroke();
        g.globalAlpha = 0.2 * fade; g.strokeStyle = '#fff'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(x - 3, y, w, h, 0, -1.0, 1.0); g.stroke();
      });
      // Gill cover and a soft cheek.
      g.globalAlpha = 0.34; g.strokeStyle = dark; g.lineWidth = 4;
      g.beginPath(); g.ellipse(W * 0.165, BH * 0.56, W * 0.075, BH * 0.3, 0, -1.25, 1.35); g.stroke();
      g.globalAlpha = 0.28; g.strokeStyle = '#fff'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(W * 0.16, BH * 0.56, W * 0.073, BH * 0.29, 0, -1.2, 1.3); g.stroke();
      g.globalAlpha = 1;
      // Bottom strip: eye, lips, inside of the mouth.
      g.fillStyle = v.base; g.fillRect(0, BH, W, H - BH);
      const ex = EYE.u * W, ey = EYE.v * H, er = EYE.r * H;
      const disc = (r, fill, dx = 0, dy = 0) => { g.fillStyle = fill; g.beginPath(); g.ellipse(ex + dx, ey + dy, r * 0.96, r, 0, 0, 7); g.fill(); };
      disc(er * 1.1, v.eyes ? '#17161b' : '#5a2a08');
      disc(er * 0.86, v.eyes ? '#6b5a35' : '#e9b548'); disc(er * 0.74, v.eyes ? '#8a7440' : '#ffdf8a'); disc(er * 0.56, '#050507');
      disc(er * 0.14, '#fff', er * 0.2, -er * 0.26);
      g.fillStyle = v.eyes ? '#2c2a30' : v.patches ? '#ffc9b0' : '#ffb35c'; g.fillRect(W * 0.38, BH + 4, W * 0.14, H - BH);
      g.fillStyle = '#3a1210'; g.fillRect(W * 0.63, BH + 4, W * 0.14, H - BH);
    });
  }

  // Overlapping rows of scales from the gills to the tail.
  function scales(draw) {
    const rows = 15, step = BH / rows;
    for (let i = 0; i < 40; i++) for (let j = -1; j <= rows; j++) {
      const x = W * (0.2 + i * 0.0205), y = (j + (i % 2 ? 0.5 : 0)) * step;
      const fade = smooth(0.23, 0.3, x / W) * (1 - 0.5 * smooth(0.75, 1, y / BH));
      if (fade > 0.01) draw(x, y, step * 0.62, step * 0.56, fade);
    }
  }

  let scaleBump, rayTexture;
  const bump = () => (scaleBump ||= Tank.canvasTexture(W, H, (g) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(0, 0, W, BH); g.clip();
    scales((x, y, w, h, fade) => {
      const s = g.createRadialGradient(x - w * 0.3, y, 0, x, y, w * 1.15);
      s.addColorStop(0, '#b8b8b8'); s.addColorStop(0.8, '#8c8c8c'); s.addColorStop(1, '#4a4a4a');
      g.globalAlpha = fade * 0.85; g.fillStyle = s;
      g.beginPath(); g.ellipse(x, y, w * 1.05, h * 1.08, 0, -1.57, 1.57); g.fill();
    });
    g.restore();
  }, false));
  const finRays = () => (rayTexture ||= (() => {
    const t = Tank.canvasTexture(256, 64, (g, w, h) => {
      g.fillStyle = 'rgb(255,255,255)'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) {
        const x = ((i + 0.5) / 12) * w;
        const s = g.createLinearGradient(x - 9, 0, x + 9, 0);
        s.addColorStop(0, 'rgba(150,110,90,0)'); s.addColorStop(0.5, 'rgba(150,105,85,0.6)'); s.addColorStop(1, 'rgba(150,110,90,0)');
        g.fillStyle = s; g.fillRect(x - 9, 0, 18, h);
      }
    });
    t.wrapS = THREE.RepeatWrapping;
    return t;
  })());

  // Swimming: a wave that grows toward the tail, plus bend for turns, fin ripple and mouth movement.
  const HEAD = /* glsl */ `
    attribute float aFlex, aFlap, aMouth;
    uniform vec4 uSwim; // phase, strength, bend, mouth
    uniform float uPaddle;
    uniform vec4 uStyle; // waves along the body, head sway, mouth height, how much it wiggles`;
  const SWIM = /* glsl */ `
    float b = 0.5 - transformed.x;
    transformed.y = mix(transformed.y, (transformed.y - uStyle.z) * (0.55 + uSwim.w * 0.75) + uStyle.z, aMouth);
    transformed.x += aMouth * uSwim.w * 0.008;
    transformed.y += aFlap * sign(aFlap) * sin(uPaddle) * 0.045;
    transformed.z += aFlap * (0.5 + 0.5 * cos(uPaddle)) * 0.035;
    transformed.z += uSwim.y * uStyle.w * (uStyle.y + 0.095 * b * b) * sin(b * uStyle.x - uSwim.x) + uSwim.z * b * b;
    transformed.z += aFlex * aFlex * (0.03 + 0.03 * uSwim.y) * sin(uSwim.x * 0.8 - b * 8.0 + transformed.y * 9.0);
    transformed.y += aFlex * aFlex * 0.016 * sin(uSwim.x * 0.5 - b * 5.0);`;

  const cache = {};
  const cached = (key, make) => (cache[key] ||= make());

  // The nth fish of a kind. Fish that look alike share geometry and skin.
  Tank.makeFish = (kind, n) => {
    const spec = Tank.SPECIES[kind] || Tank.VISITORS[kind], pick = spec.variants ? n % spec.variants.length : 0;
    let v = spec.variants?.[pick], size = spec.size, look = 0;
    if (typeof v === 'string') { // goldfish
      size = spec.sizes[pick];
      const patched = Tank.VARIETIES[v].patches;
      look = patched ? n % 24 : 0; // every patterned goldfish is one of a kind
      v = { ...Tank.VARIETIES[v], fine: true, id: v };
    } else {
      v = { ...spec, ...v, fine: spec.size > 0.95, id: pick };
      if (JSON.stringify(v.marks || '').includes('blotch')) look = n % 12;
      size *= 0.92 + ((n * 0.37) % 1) * 0.16;
    }
    const id = `${kind}/${v.id}`;
    const [bodyGeo, finGeo] = cached(`${id}/shape`, () => [body(v), fins(v)]);
    const [map, glow] = cached(`${id}/skin/${look}`, () => skin(v, look * 2.37 + 1.4));
    const uniforms = {
      uSwim: { value: new THREE.Vector4() }, uPaddle: { value: n },
      uStyle: { value: new THREE.Vector4(v.wave || 3.9, v.wave > 6 ? 0.03 : 0.012, mouthY(v), v.wiggle || 1) },
    };
    const patch = { head: HEAD, local: SWIM, uniforms, caustics: 0.75 }, scaly = (v.scales ?? 1) > 0.3;
    const skinMat = new THREE.MeshStandardMaterial({ map, bumpMap: scaly ? bump() : null, bumpScale: v.shape ? 0.9 : 1.6, metalness: 0.22, roughness: v.rough || 0.34, envMapIntensity: 1.1 });
    if (glow) { skinMat.emissiveMap = glow; skinMat.emissive.set('#fff'); }
    const finMat = new THREE.MeshStandardMaterial({ map: finRays(), vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.5, envMapIntensity: 1.2 });
    const b = new THREE.Mesh(bodyGeo, Tank.underwater(skinMat, patch));
    const f = new THREE.Mesh(finGeo, Tank.underwater(finMat, { ...patch, caustics: 0.6 }));
    b.castShadow = f.castShadow = true;
    f.renderOrder = 2;
    const group = new THREE.Group();
    group.add(b, f);
    group.rotation.order = 'YZX';
    return { group, uniforms, size, fancy: v.tail === 'double', dispose: () => { skinMat.dispose(); finMat.dispose(); } };
  };
})();
