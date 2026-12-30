// Swaying plants. Each species is one small geometry, repeated many times.
// "aFlex" runs 0 at the root to 1 at the tip and controls how far the current bends it.
(() => {
  const { seeded, groundY, underwater, lerp } = Tank;

  // A ribbon-like leaf. path(t) gives the centre line and width(t) the half width, for t = 0..1.
  function leaf(path, width, { segs = 8, yaw = 0, flat = false, cup = 0.25, flex = (t) => t, shade = (t) => 0.35 + 0.65 * t } = {}) {
    const pos = [], col = [], fx = [], index = [], c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, p = path(t), w = width(t);
      for (const k of flat ? [-1, 1] : [-1, 0, 1]) {
        // Leaves grow along local +x/+y; k runs across the blade. The midrib sits lower.
        const x = p[0], y = p[1] - (k === 0 ? w * cup : 0), z = (p[2] || 0) + k * w;
        pos.push(x * c + z * s, y, -x * s + z * c);
        const b = shade(t) * (k === 0 ? 1.18 : 0.95);
        col.push(b, b, b);
        fx.push(flex(t));
      }
      if (i < segs) for (const o of flat ? [0] : [0, 1]) {
        const n = flat ? 2 : 3, a = i * n + o;
        index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aFlex', new THREE.Float32BufferAttribute(fx, 1));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  // spots: { x, y, z, s (scale or [x,y,z]), yaw, color }
  function plant(scene, geo, spots, { sway = 0.3, shadow = true, glow = 0.12 } = {}) {
    const mat = underwater(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 }), {
      head: 'attribute float aFlex; uniform float uSway;',
      world: Tank.SWAY, uniforms: { uSway: { value: sway } }, caustics: 0.8,
    });
    mat.envMapIntensity = 0.5 + glow;
    const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    spots.forEach((p, i) => {
      e.set(p.tilt || 0, p.yaw || 0, p.lean || 0);
      const s = Array.isArray(p.s) ? p.s : [p.s, p.s, p.s];
      m.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromEuler(e), new THREE.Vector3(...s));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(p.color));
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

  // amount 1 = some, 2 = lots
  const thin = (spots, amount) => (amount > 1 ? spots : spots.filter((_, i) => i % 5 < 2));
  const dice = (seed) => { const rnd = seeded(seed); return [rnd, (a, b) => lerp(a, b, rnd())]; };
  const ground = (x, z) => ({ x, z, y: groundY(x, z) - 0.05 });
  const makeTuft = (R) => Tank.merge([...Array(7).keys()].map((i) => {
    const lean = R(0.15, 0.6), h = R(0.6, 1);
    return leaf((t) => [lean * t * t, h * t], (t) => 0.045 * (1 - t * 0.85), { segs: 2, flat: true, yaw: i * 0.95 + R(-0.3, 0.3) });
  }));

  Tank.buildTallGrass = (scene, amount) => {
    const [rnd, R] = dice(42);
    // Vallisneria: the tall ribbons along the back.
    const val = Tank.merge([0, 1, 2, 3, 4, 5, 6].map((i) => {
      const lean = R(0.03, 0.16), h = R(0.65, 1), yaw = i * 0.9 + R(-0.3, 0.3);
      return leaf((t) => [lean * t + 0.25 * lean * t ** 4 * 4, h * (t - 0.12 * t ** 5)], (t) => 0.0105 * Math.min(1, (1 - t) * 6 + 0.1), { segs: 14, yaw, flex: (t) => t * h });
    }));
    const vals = [];
    for (const [cx, cz, w, n, h] of [[-9, -4.4, 3, 26, 9.4], [-1.6, -5.4, 2.4, 16, 7.6], [9.2, -4.6, 2.8, 25, 9.6], [4.6, -5.6, 1.8, 11, 6.4]]) {
      for (let i = 0; i < n; i++) {
        const x = cx + R(-w, w) * 0.8, z = cz + R(-0.9, 0.9), k = h * R(0.6, 1);
        vals.push({ ...ground(x, z), s: [k * 0.95, k, k * 0.95], yaw: R(0, 6.3), color: mix('#5f9e2c', '#a4cf4c', rnd()) });
      }
    }
    plant(scene, val, thin(vals, amount), { sway: 1.15 });

  };

  // Beds of stem plants: x, z, spread, how many, height, two leaf colours.
  const GREEN = [[-6.6, -3.6, 1.8, 34, 3.8, '#6da637', '#b9d860'], [2.9, -4.3, 1.3, 24, 2.7, '#8fbd3f', '#cfe070'], [9.6, -2.4, 1.1, 18, 3.1, '#79ad3a', '#c4dc66']];
  const RED = [[6.7, -3.7, 1.9, 44, 4.4, '#d2242a', '#ff7a50'], [-9.6, -2.2, 1.1, 20, 3.8, '#d93a30', '#ff9a60']];
  Tank.buildGreenStems = (scene, amount) => stemBeds(scene, amount, GREEN, 43);
  Tank.buildRedStems = (scene, amount) => stemBeds(scene, amount, RED, 44);
  function stemBeds(scene, amount, beds, seed) {
    const [rnd, R] = dice(seed);
    // Stem plants: whorls of small leaves up a stem, in green and in red.
    const stemParts = [leaf((t) => [0, t], () => 0.006, { segs: 10 })];
    for (let i = 1; i <= 19; i++) {
      const y = i / 19, len = 0.15 * (1 - 0.45 * y) * (i < 3 ? 0.7 : 1);
      for (let k = 0; k < 4; k++) {
        stemParts.push(leaf((t) => [len * t, y + len * (0.55 + y * 0.8) * t - len * 0.5 * t * t], (t) => len * 0.25 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)),
          { segs: 3, flat: true, yaw: k * 1.571 + i * 0.8, flex: () => y, shade: (t) => (0.3 + 0.75 * y) * (0.8 + 0.3 * t) }));
      }
    }
    const stem = Tank.merge(stemParts), stems = [];
    for (const [cx, cz, w, n, h, a, b] of beds) for (let i = 0; i < n; i++) {
      const x = cx + R(-w, w), z = cz + R(-0.7, 0.7), k = h * R(0.6, 1.05) * (1 - 0.25 * Math.abs(x - cx) / w);
      stems.push({ ...ground(x, z), s: [k * 0.35 + 1.5, k, k * 0.35 + 1.5], yaw: R(0, 6.3), color: mix(a, b, rnd()) });
    }
    plant(scene, stem, thin(stems, amount), { sway: 0.5 });

  }

  Tank.buildBroadLeaves = (scene, amount, perches) => {
    const [rnd, R] = dice(45);
    // Broad-leaved rosettes on the wood and between the rocks.
    const broad = Tank.merge([...Array(9).keys()].map((i) => {
      const reach = R(0.45, 0.8), rise = R(0.5, 0.95), yaw = i * 2.4;
      return leaf((t) => [reach * t, rise * (1.35 * t - 0.55 * t * t * t)], (t) => (t < 0.3 ? 0.014 : 0.15 * Math.sin(Math.PI * ((t - 0.28) / 0.74)) ** 0.7 + 0.004),
        { segs: 12, yaw, cup: 0.3, shade: (t) => 0.45 + 0.5 * t });
    }));
    const broads = [];
    perches.forEach((p, i) => {
      if (i % 3 === 1) return;
      broads.push({ x: p.x, y: p.y - 0.08, z: p.z, s: R(0.55, 0.95), yaw: R(0, 6.3), color: mix('#418a35', '#83c04a', rnd()) });
    });
    for (const [x, z, s] of [[-4.6, 0.7, 1.1], [-6.7, 0.7, 1], [5.5, -0.3, 1.1], [7.2, 0.3, 0.9], [-2.9, 0.5, 0.75], [3.9, -1.8, 1.2], [-8.7, 0.6, 1.2]]) {
      broads.push({ ...ground(x, z), s, yaw: R(0, 6.3), color: mix('#46923a', '#8bc84e', rnd()) });
    }
    plant(scene, broad, thin(broads, amount), { sway: 0.14 });

  };

  Tank.buildCarpet = (scene, amount) => {
    const [rnd, R] = dice(46);
    // Carpet of short grass, thick around the rocks and thinning toward open sand.
    const tuft = makeTuft(R);
    const tufts = [];
    for (let i = 0; i < 12000 && tufts.length < 3200; i++) {
      const x = R(-13, 13), z = R(-6.4, 2.6);
      const thick = Math.max(Math.exp(-(((x + 6) / 4) ** 2) - ((z + 0.2) / 2.3) ** 2), Math.exp(-(((x - 7) / 3) ** 2) - ((z + 0.9) / 2) ** 2),
        z < -4.2 ? 0.62 : 0); // hides the roots of the tall plants
      if (thick + 0.35 * Tank.noise(x * 1.1, 3, z * 1.4) < 0.2 + rnd() * 0.35) continue;
      const s = R(0.2, 0.42) * (0.7 + thick * 0.5);
      tufts.push({ ...ground(x, z), y: groundY(x, z) - 0.02, s: [s, s * R(0.8, 1.3), s], yaw: R(0, 6.3), color: mix('#5c9a2e', '#a8d34e', rnd()) });
    }
    plant(scene, tuft, thin(tufts, amount), { sway: 0.06, shadow: false });
  };

  // Round cushions of moss, used as the leaves of the bonsai tree.
  Tank.mossPads = (scene, pads) => {
    const [rnd, R] = dice(47), spots = [];
    const core = underwater(new THREE.MeshStandardMaterial({ color: '#2f5a1c', roughness: 1 }));
    for (const p of pads) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(p.r * 0.86, 20, 14).scale(1, 0.55, 0.9), core);
      ball.position.set(p.x, p.y, p.z);
      ball.castShadow = true;
      scene.add(ball);
      for (let i = 0; i < 420 * p.r; i++) {
        const a = R(0, 6.283), up = R(-0.55, 1), k = Math.sqrt(1 - up * up);
        const s = R(0.13, 0.24);
        spots.push({ x: p.x + Math.cos(a) * k * p.r * 0.84, y: p.y + up * p.r * 0.46, z: p.z + Math.sin(a) * k * p.r * 0.76, s, yaw: -a, lean: -k * 1.1, color: mix('#4f8a26', '#a4d048', rnd() * 0.6 + up * 0.35) });
      }
    }
    plant(scene, makeTuft(R), spots, { sway: 0.05, shadow: false });
  };
})();
