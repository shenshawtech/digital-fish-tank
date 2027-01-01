// How the fish live: simple rules for company, hunger, curiosity and rest.
(() => {
  const { clamp, lerp, noise, groundY } = Tank;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  Tank.MAX_FISH = 60;
  Tank.MAX_KIND = 20;

  Tank.buildLife = (scene, view) => {
    const fish = [], leaving = [], splashes = Tank.buildSplashes(scene);
    let nextId = 0, spacing = 0.5; // spacing: 0 all together .. 1 spread over the whole tank

    const add = (kind, n, settled) => {
      const spec = Tank.SPECIES[kind], f = Tank.makeFish(kind, n), id = nextId++;
      const side = Math.random() < 0.5 ? 1 : -1, wide = view.halfWidth(0) * 0.8, r = Math.random;
      Object.assign(f, {
        kind, n, spec, id, bottom: spec.bottom, tall: spec.tall || 0.13, social: 0.3 + spec.shoal * 0.7, curious: (id * 0.618) % 1,
        yaw: side > 0 ? 0.2 : Math.PI - 0.2, pitch: 0, speed: 0.3, turn: 0, phase: id * 2,
        cruise: spec.cruise * (f.fancy ? 0.7 : 1), top: spec.dash * (f.fancy ? 0.65 : 1),
        hunger: 0.4 + r() * 0.35, mood: 'cruise', moodLeft: 2 + r() * 12, goal: V(), style: null, act: {}, plan: {}, squash: 0, spot: null, spotLeft: 0, mouth: 0, gulp: 0, burst: 0, grow: settled ? 1 : 0,
        // Newcomers arrive from open water near the front, not on top of each other.
        pos: V((r() * 2 - 1) * wide, 0, r() * 5 - 2.4),
      });
      const [lo, hi] = spec.level;
      f.pos.y = f.bottom ? groundY(f.pos.x, f.pos.z) + 0.6 : lerp(1.8, 8.6, lerp(lo, hi, r()));
      f.fwd = V(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
      f.group.scale.setScalar(f.size * f.grow + 0.001);
      scene.add(f.group);
      fish.push(f);
    };

    // Ask for a number of one kind; fish arrive or leave to match.
    const count = (kind) => fish.reduce((c, f) => c + (f.kind === kind), 0);
    const setCount = (kind, want, settled = false) => {
      let have = count(kind);
      want = clamp(Math.round(want) || 0, 0, Math.min(Tank.MAX_KIND, have + Tank.MAX_FISH - fish.length));
      for (; have < want; have++) add(kind, have, settled);
      for (; have > want; have--) {
        const i = fish.findLastIndex((f) => f.kind === kind);
        leaving.push(...fish.splice(i, 1));
      }
      return want;
    };

    // --- food -----------------------------------------------------------------
    const MAX = 90, flakes = [];
    const flakeMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.055, 6), Tank.underwater(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 })), MAX);
    const tones = ['#d9622b', '#c98a2e', '#8f9a3a', '#b8402a'].map((c) => new THREE.Color(c));
    for (let i = 0; i < MAX; i++) flakeMesh.setColorAt(i, tones[i % 4]);
    flakeMesh.frustumCulled = false;
    flakeMesh.count = 0;
    scene.add(flakeMesh);

    const side = (p) => clamp(p.x / view.halfWidth(p.z), -1, 1) * 0.7; // which ear hears it
    const feed = (x, amount = 12) => {
      const h = view.halfWidth(0) * 0.85;
      x = clamp(x, -h, h);
      for (let i = 0; i < amount && flakes.length < MAX; i++) {
        flakes.push({ pos: V(x + (Math.random() - 0.5) * 1.8, Tank.SURFACE - 0.06, (Math.random() - 0.5) * 2.4 + 0.4), age: 0, float: 1.5 + Math.random() * 5, seed: Math.random() * 100, sink: 0.22 + Math.random() * 0.2, rest: 0, size: 0.7 + Math.random() * 0.7 });
      }
      Tank.sound.play('feeding', { flakes: amount, pan: side({ x, z: 0 }) });
    };

    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = V();
    const updateFood = (dt, t) => {
      for (let i = flakes.length - 1; i >= 0; i--) {
        const p = flakes[i], floor = groundY(p.pos.x, p.pos.z) + 0.03;
        p.age += dt;
        p.pos.x += Math.sin(t * 0.7 + p.seed) * 0.05 * dt;
        if (p.age > p.float && p.pos.y > floor) {
          p.pos.y = Math.max(floor, p.pos.y - p.sink * dt);
          p.pos.x += Math.sin(p.age * 2.2 + p.seed) * 0.22 * dt;
          p.pos.z += Math.cos(p.age * 1.8 + p.seed) * 0.16 * dt;
        }
        if (p.pos.y <= floor && (p.rest += dt) > 45) { flakes.splice(i, 1); }
      }
      flakes.forEach((p, i) => {
        const tumble = p.age > p.float && !p.rest ? 1 : 0.12;
        e.set(-Math.PI / 2 + Math.sin(p.age * 2 + p.seed) * tumble, p.seed, Math.cos(p.age * 1.6 + p.seed) * tumble);
        m.compose(p.pos, q.setFromEuler(e), s.setScalar(p.size * clamp((45 - p.rest) / 4, 0, 1)));
        flakeMesh.setMatrixAt(i, m);
      });
      flakeMesh.count = flakes.length;
      flakeMesh.instanceMatrix.needsUpdate = true;
    };

    // --- fish -------------------------------------------------------------------
    const herds = {}; // where each kind is loosely heading
    const want = V(), d = V(), mouth = V();

    const height = (spec, r) => (spec.bottom ? 0.9 + r * 0.8 : lerp(1.6, 8.7, lerp(spec.level[0], spec.level[1], r)));
    const pickMood = (f) => {
      let r = Math.random();
      // Now and then one goes up for a sip of air. Fewer each in a full tank, so it stays calm.
      if (!f.bottom && Math.random() < Math.min(0.14, 1 / fish.length)) { f.mood = 'sip'; f.moodLeft = 14; return; }
      if (f.bottom) r = f.spec.lazy ? 0.36 * r ** 0.6 : r < 0.75 ? r * 0.33 : r; // sand dwellers mostly sift and rest
      else if (f.kind !== 'goldfish') r = lerp(0.16, 1, r) + f.spec.shoal * 0.3; // the rest leave the sand alone
      const wide = view.halfWidth(0);
      if (r < 0.2) { // nose down, sifting the sand
        f.mood = 'forage'; f.moodLeft = 6 + Math.random() * 8;
        f.goal.set((Math.random() * 2 - 1) * wide * 0.8, 0, Math.random() * 3 - 0.6);
      } else if (r < 0.36) { f.mood = 'rest'; f.moodLeft = 4 + Math.random() * 7; }
      else if (r < 0.6) { // off exploring alone
        f.mood = 'explore'; f.moodLeft = 8 + Math.random() * 10;
        f.goal.set((Math.random() * 2 - 1) * wide * 0.9, height(f.spec, Math.random()), Math.random() * 6 - 3);
      } else { f.mood = 'cruise'; f.moodLeft = 10 + Math.random() * 14; }
    };

    // With more spacing, each fish has a spot of its own, away from everyone else's.
    const apart = (f) => spacing * (1 - f.spec.shoal * 0.6 * (1 - spacing)); // shoaling fish hold together longer
    const pickSpot = (f) => {
      const wide = view.halfWidth(0) * 0.85, spot = V();
      let best = -1;
      for (let i = 0; i < 8; i++) {
        spot.set((Math.random() * 2 - 1) * wide, height(f.spec, Math.random()), Math.random() * 5.4 - 2.7);
        let room = 99;
        for (const o of fish) if (o !== f) room = Math.min(room, spot.distanceTo(o.spot || o.pos));
        if (room > best) { best = room; (f.spot ||= V()).copy(spot); }
      }
      f.spotLeft = 9 + Math.random() * 12;
    };

    // What the swimming styles in src/swim.js need to know about the tank.
    const tank = {
      fish, splashes, visitors: [], crew: [], danger: false, // crew: the fish in a steady order, for lines and shapes
      halfWidth: view.halfWidth, top: view.top,
      get spacing() { return spacing; },
      bonk(f) { splashes.stars(f); view.bonk(); Tank.sound.play('bonk', { size: clamp(f.size / 2, 0.1, 1), pan: side(f.pos) }); },
      side,
      splash(f, power) {
        splashes.hit(f.pos.x, f.pos.z, power * clamp(0.5 + f.size * 0.4, 0.6, 1.2));
        Tank.sound.play('splash', { size: clamp(power * (0.45 + f.size * 0.3), 0, 1), pan: side(f.pos) });
        f.under = false; // that was its splash
      },
    };
    let pattern = Tank.PATTERNS.normal;

    // In the washing machine, fish go round and round the middle of the tank.
    const MIDDLE = 4.9, rolled = new THREE.Quaternion(), FRONT = V(0, 0, 1);
    const tumble = (f, dt) => {
      const spin = Tank.spin || 0;
      f.tumble = lerp(f.tumble || 0, spin ? 1 : 0, 1 - Math.exp(-dt * (spin ? 1.6 : 1.1)));
      f.whirl = lerp(f.whirl || 0, spin, 1 - Math.exp(-dt * 0.9)); // speeds up and slows down like a drum
      if (!spin && f.tumble < 0.01) { f.tumble = 0; return; }
      const wide = Math.min(view.halfWidth(0) * 0.8, 3.1), k = 1 - Math.exp(-dt * 1.2);
      const far = Math.hypot(f.pos.x, f.pos.y - MIDDLE), r = lerp(far, clamp(far, 1.1, wide), spin ? k : 0);
      const a = Math.atan2(f.pos.y - MIDDLE, f.pos.x) - f.whirl * (0.85 + (f.id % 5) * 0.07) * dt;
      f.pos.x = Math.cos(a) * r; f.pos.y = MIDDLE + Math.sin(a) * r;
      if (spin) f.pos.z = lerp(f.pos.z, 0.8 + (f.id % 4) * 0.5, k);
      f.roll = a - Math.PI / 2; // nose first, clockwise
      if (spin) { f.yaw = Math.cos(f.roll) < 0 ? Math.PI : 0; f.turn = 0; } // so they swim off the way they were going
    };

    const updateFish = (f, dt, t, calm) => {
      const len = f.size;
      f.hunger = Math.min(1, f.hunger + dt / 150);
      if ((f.moodLeft -= dt) < 0) pickMood(f);
      want.set(0, 0, 0);
      let pace = f.cruise, eager = 0, lively = null;
      if (f.act.move) { f.act.move(f, dt, tank); return pose(f, dt, t); } // in the middle of a leap or a loop
      const free = !Tank.spin && !f.tumble, style = free && !tank.danger && Tank.STYLES[f.style], spread = apart(f), firm = pattern.tight ? 0.3 : 1;

      // Company: keep a comfortable distance, drift the same way as neighbours.
      for (const o of fish) {
        if (o === f) continue;
        d.subVectors(f.pos, o.pos);
        const dist = d.length() || 0.01, room = (len + o.size) * (0.55 + 0.5 * spread);
        if (dist < room) want.addScaledVector(d, ((room - dist) / room) * 2.4 * firm / dist);
        else if (o.kind === f.kind && dist < 5 && f.mood === 'cruise') {
          want.addScaledVector(o.fwd, 0.07 * f.social * (1 - spread));
          want.addScaledVector(d, (0.16 * spread * (1 - dist / 5) - 0.05 * f.spec.shoal * (1 - spread)) / dist);
        }
        if (o.size > len * 2.2 && dist < 2) want.addScaledVector(d, (2 - dist) * 0.8 / dist); // small fish give big ones space
      }

      // Hunger: go for the nearest flake.
      let meal = null, best = 11;
      if (f.hunger > 0.2 && !tank.danger) for (const p of flakes) {
        if (f.bottom && p.pos.y > groundY(p.pos.x, p.pos.z) + 1.2) continue; // they wait for it to sink
        const dist = p.pos.distanceTo(f.pos) * (0.85 + 0.3 * ((p.seed * 7 + f.id * 0.37) % 1));
        if (dist < best && p.age > 0.4 + (f.id % 9) * 0.18) { best = dist; meal = p; }
      }
      if (meal) {
        d.subVectors(meal.pos, mouth.copy(f.pos).addScaledVector(f.fwd, len * 0.5));
        const dist = d.length();
        want.addScaledVector(d, 2.6 / (dist + 0.01));
        pace = lerp(f.top * 0.35, f.top, clamp(dist / 3, 0, 1)) * (0.6 + 0.4 * f.hunger);
        eager = 1;
        if (dist < 0.9) f.gulp = Math.max(f.gulp, 0.3);
        if (dist < 0.2) {
          flakes.splice(flakes.indexOf(meal), 1);
          f.hunger = Math.max(0, f.hunger - 0.14);
          f.gulp = 1.1; f.mood = 'cruise';
          Tank.sound.play('feeding', { pan: side(f.pos) });
        }
      } else if ((lively = (style && style.steer(f, want, dt, tank)) || (free && pattern.steer?.(f, want, dt, tank, t)))) {
        pace = lively.pace;
      } else if (view.pointer.still > 1.2 && view.pointer.still < 25 && f.curious > 0.4 && !f.bottom && f.pos.distanceTo(view.pointer.pos) < 3 + f.curious * 5) {
        // Curiosity: come and look at whoever is at the glass.
        d.subVectors(view.pointer.pos, f.pos);
        const dist = d.length();
        want.addScaledVector(d, (dist > len * 0.9 ? 1 : 0.15) / dist);
        pace = f.cruise * clamp((dist - len * 0.6) / 1.5, 0.12, 1.3);
      } else if (f.mood === 'sip') {
        d.copy(f.fwd).multiplyScalar(1.6); d.y = Tank.SURFACE - 0.05 - f.pos.y - f.fwd.y * len * 0.5;
        want.addScaledVector(d, 1.6 / d.length());
        pace = f.cruise * 1.3;
        if (d.y < 0.12) { f.gulp = 0.7; f.mood = 'cruise'; f.moodLeft = 8 + Math.random() * 10; }
      } else if (f.mood === 'forage') {
        const nose = Math.sin(clamp(-f.pitch, 0, 1)) * len * 0.5;
        d.copy(f.goal).sub(f.pos); d.y = groundY(f.pos.x + f.fwd.x * len * 0.5, f.pos.z) + 0.07 + nose - f.pos.y;
        const close = Math.abs(d.y) < 0.5;
        want.addScaledVector(d.normalize(), 1);
        if (close) { pace = f.bottom ? f.cruise * (0.3 + 0.7 * f.burst) : 0.16; want.y -= f.bottom ? 0.1 : 0.35; if (Math.random() < dt * 1.5) { f.gulp = 0.8; Tank.sound.play('gravel', { pan: side(f.pos) }); } }
      } else if (f.mood === 'rest') {
        want.addScaledVector(f.fwd, 0.5); want.y *= 0.2;
        pace = 0.08;
      } else {
        if (f.mood === 'explore') d.copy(f.goal);
        else {
          if (!f.spot || (f.spotLeft -= dt) < 0 || f.pos.distanceTo(f.spot) < 0.8) pickSpot(f);
          d.copy(herds[f.kind].at).lerp(f.spot, spread);
        }
        d.sub(f.pos);
        const dist = d.length();
        want.addScaledVector(d, (0.75 + f.spec.shoal * 0.5) / Math.max(dist, 1.5));
        if (f.mood === 'explore' && dist < 1.2) pickMood(f);
        want.addScaledVector(f.fwd, 0.55);
      }

      // A little wandering, always.
      want.x += noise(t * 0.16 + f.id * 31) * 0.35 * firm;
      want.y += noise(t * 0.2 + f.id * 57, 9) * 0.22 * firm;
      want.z += noise(t * 0.14 + f.id * 83, 4) * 0.3 * firm;

      // Rocks and wood.
      if (!((f.mood === 'forage' || f.bottom) && f.pos.y < 1.2) || f.kind !== 'goldfish') for (const o of Tank.obstacles) {
        d.set(f.pos.x - o.x + f.fwd.x * 0.5, f.pos.y - o.y, f.pos.z - o.z);
        const dist = d.length() || 0.01, room = o.r + len * 0.55;
        if (dist < room) { want.addScaledVector(d, ((room - dist) / room) * 4 * firm / dist); }
      }
      // Glass, sand and surface.
      const hx = view.halfWidth(f.pos.z) - len * 0.35, soft = 1.4;
      const wall = (v, limit) => { const over = Math.abs(v) - (limit - soft); return over > 0 ? -Math.sign(v) * (over / soft) ** 2 * 2.6 : 0; };
      want.x += wall(f.pos.x, Math.max(hx, 1.6));
      want.z += wall(f.pos.z, Tank.HALF_DEPTH - 0.6);
      const sand = groundY(f.pos.x, f.pos.z), near = f.bottom || f.mood === 'forage' || eager || lively;
      const floor = sand + (near ? 0.04 : 0.75) + len * Math.max(f.tall, 0.12);
      if (f.bottom && !eager && !lively) want.y -= clamp((f.pos.y - floor) * 0.6, 0, 1.2); // sink back to the sand
      if (f.pos.y < floor) want.y += (floor - f.pos.y) * 2.5;
      const up = eager || f.mood === 'sip';
      const roof = Tank.SURFACE - (up ? 0.12 : 0.8) - len * (up ? 0.12 : f.tall);
      if (f.pos.y > roof) want.y -= (f.pos.y - roof) * 3;

      // Turn like a fish: limited rate, and prefer showing the side over the nose.
      if (!eager && !lively) want.z *= 0.65;
      const flat = Math.hypot(want.x, want.z);
      const aim = flat > 0.02 ? Math.atan2(-want.z, want.x) : f.yaw;
      let diff = Math.atan2(Math.sin(aim - f.yaw), Math.cos(aim - f.yaw));
      const rate = lively ? lively.turn : (eager ? 2.6 : 1.25) * (f.mood === 'rest' && !eager ? 0.25 : 1);
      f.turn = lerp(f.turn, clamp(diff * 1.7, -rate, rate), 1 - Math.exp(-dt * (lively ? 7 : 3.5)));
      f.yaw += f.turn * dt;
      const steep = lively ? lively.steep : up || f.mood === 'forage' ? (f.bottom && !eager ? 0.3 : 0.85) : 0.38;
      const climb = clamp(Math.atan2(want.y, Math.max(flat, 0.35)), -steep, steep);
      f.pitch = lerp(f.pitch, climb, 1 - Math.exp(-dt * (eager || lively ? 3 : 1.6)));

      // Swim in strokes: a push, then a glide. Slow down in tight turns.
      f.burst = 0.5 + 0.5 * Math.sin(t * (0.9 + (f.id % 9) * 0.07) + f.id * 2);
      const target = pace * (eager || lively ? 1 : 0.7 + 0.6 * f.burst) * (1 - 0.45 * clamp(Math.abs(diff) / 2, 0, 1)) * calm;
      f.speed = lerp(f.speed, target, 1 - Math.exp(-dt * (target > f.speed ? 2.4 : 0.9)));
      f.fwd.set(Math.cos(f.yaw) * Math.cos(f.pitch), Math.sin(f.pitch), -Math.sin(f.yaw) * Math.cos(f.pitch));
      f.pos.addScaledVector(f.fwd, f.speed * dt * (1 - (f.tumble || 0)));
      tumble(f, dt);
      f.pos.y += want.y * 0.12 * dt * (1 - f.tumble); // small lift from the fins
      f.pos.y = clamp(f.pos.y, groundY(f.pos.x, f.pos.z) + len * (f.bottom ? 0.09 : 0.13), Tank.SURFACE - len * 0.1);
      // Breaking the surface makes a splash; it has to come back down before the next one.
      const top = Tank.SURFACE - f.pos.y - Math.max(0, f.fwd.y) * len * 0.5;
      if (top > 0.7) f.under = true;
      else if (top < 0.2 && f.under) {
        f.under = false;
        Tank.sound.play('splash', { size: clamp(len * 0.25 + f.speed * 0.15, 0.1, 1), pan: side(f.pos) });
      }

      pose(f, dt, t);
    };

    // Body language: tail, mouth and fins follow from how it is moving.
    const pose = (f, dt, t) => {
      const len = f.size;
      const pushy = Math.min(4, f.speed / Math.sqrt(len)); // small fish beat their tails faster
      const effort = clamp(0.35 + f.speed * 0.75 + Math.abs(f.turn) * 0.3, 0.3, 2);
      f.phase += dt * (1.9 + pushy * 5.6 + Math.abs(f.turn) * 1.3) * (f.fancy ? 1.15 : 1);
      f.gulp = Math.max(0, f.gulp - dt);
      const breath = 0.22 + 0.2 * Math.sin(t * 2.6 + f.id * 1.9);
      f.mouth = lerp(f.mouth, f.gulp > 0 ? 0.6 + 0.6 * Math.sin(t * 16) : breath, 1 - Math.exp(-dt * 14));
      f.uniforms.uSwim.value.set(f.phase, effort, -f.turn * 0.16, f.mouth);
      f.uniforms.uPaddle.value += dt * (3.2 + (1 - clamp(f.speed, 0, 1)) * 2.6);
      if (f.grow < 1) f.group.scale.setScalar(len * Tank.smooth(0, 1, (f.grow = Math.min(1, f.grow + dt * 1.4))) + 0.001);
      if (f.squash) { // nose first into something hard
        const len = f.size * Tank.smooth(0, 1, f.grow);
        f.squash = f.squash < 0.02 ? 0 : f.squash * Math.exp(-dt * 5);
        f.group.scale.set(len * (1 - 0.35 * f.squash), len * (1 + 0.25 * f.squash), len * (1 + 0.25 * f.squash));
      }
      f.group.position.copy(f.pos);
      f.group.position.y += Math.sin(t * 0.9 + f.id) * 0.03;
      f.group.rotation.set(-f.turn * 0.1, f.yaw, f.pitch);
      if (f.tumble) f.group.quaternion.slerp(rolled.setFromAxisAngle(FRONT, f.roll), f.tumble);
    };
    const shark = Tank.buildShark(scene, tank, pose);

    return {
      visitors: tank.visitors,
      fish, flakes, feed, count, setCount, splashes,
      setSpacing(v) { spacing = clamp(+v || 0, 0, 1); },
      setPattern(id) {
        pattern = Tank.PATTERNS[id] || Tank.PATTERNS.normal;
        for (const f of fish) f.plan = {};
        tank.crew.length = 0;
        pattern.start?.(tank);
      },
      setStyles: (wanted) => Tank.giveStyles(fish, wanted),
      update(dt, t, calm = 1) {
        for (const f of fish) {
          const h = (herds[f.kind] ||= { at: V(), left: 0 });
          if (h.lead === undefined || !fish.includes(h.lead)) h.lead = f;
          if (h.lead !== f) continue;
          if ((h.left -= dt) < 0 || h.at.distanceTo(f.pos) < 1.5) {
            h.left = 7 + Math.random() * 10;
            h.at.set((Math.random() * 2 - 1) * view.halfWidth(0) * 0.8, height(f.spec, Math.random()), Math.random() * 5 - 2);
          }
        }
        for (let i = leaving.length - 1; i >= 0; i--) {
          const f = leaving[i];
          if ((f.grow -= dt * 1.8) <= 0) { scene.remove(f.group); f.dispose(); leaving.splice(i, 1); }
          else f.group.scale.setScalar(f.size * f.grow);
        }
        updateFood(dt, t);
        splashes.update(dt);
        if (tank.crew.length !== fish.length || tank.crew.some((f) => !fish.includes(f))) {
          tank.crew = tank.crew.filter((f) => fish.includes(f));
          tank.crew.push(...fish.filter((f) => !tank.crew.includes(f)));
        }
        shark(dt, t, pattern === Tank.PATTERNS.shark);
        pattern.update?.(dt, t, tank);
        for (const f of fish) updateFish(f, dt, t, calm);
      },
    };
  };
})();
