// The hardscape: sand, pebbles, rocks and driftwood.
(() => {
  const { noise, fbm, groundY, seeded, underwater } = Tank;

  // Spheres that fish steer around. Each layer of the tank keeps its own list.
  Tank.obstacles = [];
  // Points on the wood where plants can attach.
  Tank.perches = [];
  const block = (group, x, y, z, r) => (group.userData.obstacles ||= []).push({ x, y, z, r });

  const setColors = (geo, fn) => {
    const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3), col = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      fn(col, p.getX(i), p.getY(i), p.getZ(i), n.getY(i));
      col.toArray(c, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  };

  const FLOORS = {
    sand: { base: '#d9c39a', tones: ['#f3e4c1', '#b99a6b', '#fff6de', '#8f7650', '#cdb283', '#e8d3a6'] },
    white: { base: '#e6e4de', tones: ['#ffffff', '#d2d0ca', '#f6f4ee', '#bdbbb4', '#efede8'] },
    black: { base: '#2a2b2f', tones: ['#3c3e44', '#17181b', '#4c4e55', '#0e0f11', '#33353a'] },
    gravel: { base: '#8a7760', tones: ['#c9b190', '#6a5a48', '#a8876a', '#e0d0b4', '#4e463c', '#b56a48'], stones: true },
  };

  Tank.buildFloor = (scene, kind) => {
    const look = FLOORS[kind];
    const geo = new THREE.PlaneGeometry(56, 26, 170, 90).rotateX(-Math.PI / 2).translate(0, 0, -5);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i)));
    geo.computeVertexNormals();
    const rnd = seeded(2);
    const grains = Tank.canvasTexture(512, 512, (g, w, h) => {
      g.fillStyle = look.base; g.fillRect(0, 0, w, h);
      const tones = look.tones;
      for (let i = 0; i < 26000; i++) {
        g.fillStyle = tones[(rnd() * tones.length) | 0];
        g.globalAlpha = 0.25 + rnd() * 0.5;
        const s = 0.8 + rnd() * 1.9;
        g.fillRect(rnd() * w, rnd() * h, s, s);
      }
      if (look.stones) for (let i = 0; i < 2600; i++) { // rounded gravel with a shadow under each stone
        const x = rnd() * w, y = rnd() * h, a = 5 + rnd() * 6, b = a * (0.6 + rnd() * 0.3), t = rnd() * 3;
        for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
          g.globalAlpha = 0.6; g.fillStyle = '#2a221a'; g.beginPath(); g.ellipse(x + ox, y + oy + 2, a, b, t, 0, 7); g.fill();
          g.globalAlpha = 1; g.fillStyle = tones[i % tones.length]; g.beginPath(); g.ellipse(x + ox, y + oy, a * 0.94, b * 0.92, t, 0, 7); g.fill();
          g.globalAlpha = 0.25; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + ox - a * 0.2, y + oy - b * 0.3, a * 0.5, b * 0.4, t, 0, 7); g.fill();
        }
      }
    });
    grains.wrapS = grains.wrapT = THREE.RepeatWrapping;
    grains.repeat.set(20, 9);
    const mesh = new THREE.Mesh(geo, underwater(new THREE.MeshStandardMaterial({
      map: grains, bumpMap: grains, bumpScale: look.stones ? 3 : 1.2, roughness: look.stones ? 0.7 : 1,
    }), { caustics: 1.15 }));
    mesh.receiveShadow = true;
    scene.add(mesh);
  };

  function pebbles(scene, tones, material, big = 1) {
    const rnd = seeded(11), N = 420, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), material, N);
    tones = tones.map((c) => new THREE.Color(c));
    const spots = [[-4.6, 0.4, 3.2], [6, -0.6, 2.4], [1.5, 0, 9]];
    for (let i = 0; i < N; i++) {
      const [cx, cz, r] = spots[i % 5 < 2 ? 0 : i % 5 < 4 ? 1 : 2];
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r;
      const x = cx + Math.cos(a) * d, z = Tank.clamp(cz + Math.sin(a) * d * 0.6, -6, 3.4);
      const s = (0.03 + 0.11 * rnd() ** 3) * big;
      e.set(rnd() * 0.5, rnd() * 6, rnd() * 0.5);
      m.compose(new THREE.Vector3(x, groundY(x, z) + s * 0.15, z), q.setFromEuler(e), new THREE.Vector3(s * (1 + rnd() * 0.6), s * 0.6, s));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, tones[(rnd() * tones.length) | 0]);
    }
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // Kinds of rock: dark and light tones, how mossy, and the pebbles around them.
  Tank.ROCKS = {
    stone: { dark: '#5b5a5c', light: '#b9b2a6', moss: 0.75, pebbles: ['#8a8378', '#b7a48a', '#5e5a55', '#d6c7ac', '#7a6248'] },
    lava: { dark: '#4a1f18', light: '#b0523a', moss: 0.35, pebbles: ['#7a3426', '#4a2018', '#a04a34', '#2e1a18'] },
    quartz: { dark: '#c8bcb4', light: '#fff8f2', moss: 0.12, pebbles: ['#ffffff', '#e8dcd2', '#f4ece6', '#d8c8c0'] },
  };
  Tank.GLASS_COLORS = { cobalt: '#1238c8', aqua: '#0fa8b8', emerald: '#0c9048', amber: '#e88a0c', ruby: '#c8142c', violet: '#7424c0', rose: '#f0609a', clear: '#c4dce0' };

  // Chunky faceted glass boulders.
  function glassRock(scene, x, z, size, squash, seed, color, material) {
    const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 0.92 + 0.34 * noise(v.x * 1.4 + seed, v.y * 1.4, v.z * 1.4) + 0.12 * noise(v.x * 4 + seed, v.y * 4, v.z * 4);
      p.setXYZ(i, v.x * k * size, v.y * k * size * squash, v.z * k * size * 0.8);
    }
    geo.computeVertexNormals();
    setColors(geo, (c, X, Y) => c.set(color).multiplyScalar(0.75 + 0.4 * Tank.smooth(-size, size, Y)));
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, groundY(x, z) + size * squash * 0.32, z);
    mesh.rotation.y = seed * 1.7;
    mesh.castShadow = true;
    mesh.renderOrder = 1;
    scene.add(mesh);
    block(scene, x, mesh.position.y, z, size * (0.5 + squash * 0.5));
  }

  function rock(scene, x, z, size, squash, seed, look) {
    // Icosphere pushed around by noise, with flattened facets so it reads as stone.
    const geo = Tank.weld(new THREE.IcosahedronGeometry(1, size > 1 ? 22 : 13));
    const p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const ridge = 1 - Math.abs(fbm(v.x * 1.5 + seed, v.y * 1.5, v.z * 1.5, 3)) * 1.5;
      const strata = noise(v.x * 0.6 + seed, v.y * 7 + v.x * 1.5, v.z * 0.6) * 0.045;
      const r = 0.72 + 0.32 * ridge + 0.3 * noise(v.x * 1.1 + seed, v.y * 1.1, v.z * 1.1) + strata + 0.05 * fbm(v.x * 6, v.y * 6 + seed, v.z * 6, 3);
      v.multiplyScalar(r);
      p.setXYZ(i, v.x * size, v.y * size * squash, v.z * size * 0.8);
    }
    geo.computeVertexNormals();
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) uv.set([(p.getX(i) + p.getZ(i) * 0.8) * 0.42, (p.getY(i) + p.getZ(i) * 0.35) * 0.42], i * 2);
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const moss = new THREE.Color('#4f7a2a'), dark = new THREE.Color(look.dark), light = new THREE.Color(look.light);
    setColors(geo, (c, X, Y, Z, ny) => {
      const s = 1 / size;
      c.copy(dark).lerp(light, Tank.clamp(0.5 + fbm(X * s * 3 + seed, Y * s * 5, Z * s * 3) * 1.1, 0, 1));
      c.lerp(moss, Tank.smooth(0.45, 0.95, ny + fbm(X * 1.7, seed, Z * 1.7) * 0.9) * look.moss);
    });
    const mesh = new THREE.Mesh(geo, rock.material);
    mesh.position.set(x, groundY(x, z) + size * squash * 0.32, z);
    mesh.rotation.set(0, seed * 1.7, (noise(seed * 9) * 0.35));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    block(scene, x, mesh.position.y, z, size * (0.5 + squash * 0.5));
  }
  // Speckled, pitted stone: used for both colour and bumps.
  const grit = Tank.canvasTexture(512, 512, (g, w, h) => {
    const img = g.createImageData(w, h);
    const stone = (x, y) => {
      const crack = 1 - Math.abs(fbm(x * 0.013, y * 0.013, 2, 4)) * 9;
      return 200 + fbm(x * 0.03, y * 0.03, 7, 5) * 110 + noise(x * 0.6, y * 0.6) * 14 - Math.max(0, crack) * 75;
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      // Blend with a shifted copy so the edges line up when it tiles.
      const u = x / w, k = y / h, i = (y * w + x) * 4;
      const v = (stone(x, y) * (1 - u) + stone(x - w, y) * u) * (1 - k) + (stone(x, y - h) * (1 - u) + stone(x - w, y - h) * u) * k;
      img.data[i] = v; img.data[i + 1] = v * 0.985; img.data[i + 2] = v * 0.95; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  grit.wrapS = grit.wrapT = THREE.RepeatWrapping;
  rock.material = underwater(new THREE.MeshStandardMaterial({ map: grit, bumpMap: grit, bumpScale: 3, vertexColors: true, roughness: 1, envMapIntensity: 0.5 }));

  // Icosahedrons come without shared vertices; weld them so normals are smooth.
  Tank.weld = (geo) => {
    const p = geo.attributes.position, seen = new Map(), pos = [], index = [];
    for (let i = 0; i < p.count; i++) {
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join();
      if (!seen.has(k)) { seen.set(k, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
      index.push(seen.get(k));
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setIndex(index);
    return out;
  };

  // A gnarled, tapering branch through the given points.
  function branch(scene, points, r0, r1, seed) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const S = 70, R = 16, frames = curve.computeFrenetFrames(S), pos = [], index = [], v = new THREE.Vector3();
    for (let i = 0; i <= S; i++) {
      const t = i / S, c = curve.getPointAt(t);
      const end = Math.min(1, (1 - t) * 14 + 0.05);
      const base = Tank.lerp(r0, r1, t ** 0.8) * Math.sqrt(end) * (1 + 0.22 * noise(t * 9 + seed, seed));
      for (let j = 0; j < R; j++) {
        const a = (j / R) * Math.PI * 2, tw = a + t * 3;
        const r = base * (1 + 0.2 * Math.abs(noise(Math.cos(tw) * 2.4 + seed, Math.sin(tw) * 2.4, t * 2.5)) * 2 - 0.1 + 0.1 * noise(Math.cos(tw) * 6, Math.sin(tw) * 6, t * 7 + seed));
        v.copy(frames.normals[i]).multiplyScalar(Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r).add(c);
        pos.push(v.x, v.y, v.z);
        if (i < S) {
          const A = i * R + j, B = i * R + ((j + 1) % R);
          index.push(A, B, A + R, B, B + R, A + R);
        }
      }
      if (i % 7 === 3) {
        block(scene, c.x, c.y, c.z, base * 1.1);
        (scene.userData.perches ||= []).push({ x: c.x, y: c.y + base * 0.75, z: c.z + base * 0.35, r: base });
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
  }

  const driftwood = (scene) => wood(scene, [
      branch(scene, [[-7.4, 0.6, -2.4], [-5.8, 1.9, -1.9], [-4, 3.1, -1.5], [-2.2, 4.1, -1.2], [-0.5, 4.5, -0.6], [0.9, 5.3, -0.4]], 0.58, 0.07, 1),
      branch(scene, [[-4.4, 2.8, -1.6], [-4.2, 4.1, -2], [-3.6, 5.3, -2.3], [-3.7, 6.5, -2.1], [-3.1, 7.3, -1.9]], 0.32, 0.04, 4),
      branch(scene, [[-2.6, 3.9, -1.3], [-1.6, 3.5, -0.4], [-0.6, 2.7, 0.2], [0.4, 2.3, 0.5]], 0.24, 0.04, 8),
      branch(scene, [[-5.6, 2, -1.9], [-6.4, 3.3, -1.5], [-7.4, 4.2, -1.3], [-8, 5.3, -1.5]], 0.28, 0.04, 12),
      branch(scene, [[-3.6, 3.3, -1.5], [-2.9, 2.2, -0.8], [-2.4, 0.7, -0.5]], 0.26, 0.2, 15),
  ]);

  // An aquarium bonsai: a twisted trunk with pads of moss for leaves.
  const bonsai = (scene) => {
    const X = 3.7, Z = -1.2, Y = groundY(X, Z) - 0.1, P = (list) => list.map(([x, y, z]) => [X + x, Y + y, Z + z]);
    wood(scene, [
      branch(scene, P([[0.1, 0, 0], [-0.25, 0.8, 0.1], [0.25, 1.6, 0], [0, 2.4, -0.1], [0.35, 3.3, 0]]), 0.34, 0.09, 31),
      branch(scene, P([[0.1, 1.3, 0], [0.8, 1.8, 0.15], [1.3, 2.3, 0.1]]), 0.17, 0.05, 34),
      branch(scene, P([[0.1, 1.9, 0], [-0.7, 2.3, 0.2], [-1.35, 2.6, 0.2]]), 0.15, 0.05, 37),
      branch(scene, P([[0, 0.25, 0], [0.5, 0.12, 0.3], [0.85, -0.1, 0.45]]), 0.18, 0.06, 40),
      branch(scene, P([[0, 0.25, 0], [-0.55, 0.12, 0.25], [-0.9, -0.1, 0.4]]), 0.18, 0.06, 43),
    ]);
    scene.userData.perches = [];
    const pads = [[0.35, 3.45, 0, 0.95], [-0.45, 3.15, 0.1, 0.6], [1.35, 2.4, 0.1, 0.72], [-1.45, 2.7, 0.2, 0.72], [0.95, 3, -0.2, 0.55]].map(([x, y, z, r]) => ({ x: X + x, y: Y + y, z: Z + z, r }));
    for (const p of pads) block(scene, p.x, p.y, p.z, p.r * 0.75);
    Tank.mossPads(scene, pads);
  };

  function wood(scene, parts) {
    const geo = Tank.merge(parts);
    const bark = new THREE.Color('#3a2415'), worn = new THREE.Color('#8a6340'), moss = new THREE.Color('#4a6d24');
    setColors(geo, (c, x, y, z, ny) => {
      c.copy(bark).lerp(worn, Tank.clamp(0.42 + fbm(x * 1.6, y * 5, z * 5) * 1.3, 0, 1));
      c.lerp(moss, Tank.smooth(0.55, 1.1, ny + noise(x * 1.3, y * 1.3, z) * 0.7) * 0.7);
    });
    const mesh = new THREE.Mesh(geo, underwater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const PLACES = [ // x, z, size, squash, seed
    [-5.7, -0.9, 1.35, 0.95, 3.1], [-3.7, -0.1, 0.8, 0.8, 7.4], [-7.6, 0.2, 0.75, 0.7, 5.2], [6.4, -1.9, 1.55, 1.25, 9.6],
    [4.8, -1.1, 0.85, 0.75, 12.3], [7.9, -0.4, 0.8, 0.75, 14.9], [3.5, -0.3, 0.38, 0.7, 17.2], [-2.2, 0.8, 0.35, 0.7, 21.5],
  ];

  Tank.buildRocks = (scene, kind, glassColor) => {
    if (kind === 'none') return;
    if (kind !== 'glass') {
      const look = Tank.ROCKS[kind];
      pebbles(scene, look.pebbles, underwater(new THREE.MeshStandardMaterial({ roughness: 0.75 })));
      for (const p of PLACES) rock(scene, ...p, look);
      return;
    }
    const all = Object.values(Tank.GLASS_COLORS), pick = (i) => (glassColor === 'mixed' ? all[(i * 3) % all.length] : Tank.GLASS_COLORS[glassColor] || glassColor);
    const glass = (more) => underwater(new THREE.MeshStandardMaterial({ roughness: 0.04, metalness: 0, envMapIntensity: 2.2, transparent: true, ...more }), { glass: true, caustics: 0.5 });
    const chunk = glass({ vertexColors: true, flatShading: true });
    PLACES.forEach((p, i) => glassRock(scene, ...p, pick(i), chunk));
    // Glass gems scattered around the boulders.
    const c = new THREE.Color(pick(0)), hsl = c.getHSL({}), tone = (d) => new THREE.Color().setHSL(hsl.h, hsl.s, Tank.clamp(hsl.l + d, 0.05, 0.95));
    pebbles(scene, glassColor === 'mixed' ? all : [c, tone(0.08), tone(-0.06)], glass(), 1.35);
  };

  Tank.buildDriftwood = driftwood;
  Tank.buildBonsai = bonsai;
  Tank.stoneMaterial = rock.material;
  Tank.block = block;
})();
