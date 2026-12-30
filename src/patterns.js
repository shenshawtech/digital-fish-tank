// Swim patterns for the whole tank. Wild swimmers and jumpers (src/swim.js) keep doing their own thing on top.
// To add a pattern, describe it in Tank.PATTERNS. It shows up in the Fish panel by itself.
//   name, about           what the panel says
//   start(tank)           optional: called when it is picked
//   update(dt, t, tank)   optional: called once a frame, before the fish move. tank.crew is the fish in order
//   steer(f, want, dt, tank, t)  like a swimming style: returns { pace, turn, steep }, or nothing to swim normally
//   tight                 true when the fish have to hold their places close together
// Each fish has f.plan for a pattern's own notes, emptied when another pattern is picked.
(() => {
  const { clamp, lerp, noise, groundY } = Tank, { between, ease, inside } = Tank.swimTools;
  const TAU = Math.PI * 2, d = new THREE.Vector3(), spot = new THREE.Vector3(), way = new THREE.Vector3();

  // A closed path, measured along its length so fish can be spaced evenly on it.
  const path = (at) => {
    const N = 240, points = Array.from({ length: N + 1 }, (_, i) => new THREE.Vector3(...at((i % N) / N))), far = [0];
    for (let i = 1; i <= N; i++) far.push(far[i - 1] + points[i].distanceTo(points[i - 1]));
    const length = far[N];
    return {
      length,
      // Sets "spot" and "way" to the place and direction this far along.
      find(s) {
        s = ((s % length) + length) % length;
        let lo = 0, hi = N;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (far[mid] <= s) lo = mid; else hi = mid; }
        spot.lerpVectors(points[lo], points[hi], (s - far[lo]) / (far[hi] - far[lo] || 1));
        way.subVectors(points[(hi + 2) % N], points[(lo + N - 2) % N]).normalize();
      },
    };
  };
  // Swim to "spot" and carry on along "way" with it.
  const keepUp = (f, want, dt, speed) => {
    d.subVectors(spot, f.pos);
    const dist = d.length();
    want.addScaledVector(way, 2).addScaledVector(d, 1.6 / Math.max(dist, 0.8));
    if (dist < 3) f.pos.addScaledVector(d, ease(dist < 1 ? 4 : 0.9, dt)); // a nudge, so the shape reads clearly
    return { pace: speed + Math.min(dist * 0.9, f.top), turn: 3.2, steep: 1.3 };
  };
  const goTo = (f, want, to, pace, turn = 1.6, steep = 0.6) => {
    d.subVectors(to, f.pos);
    want.addScaledVector(d, 2 / Math.max(d.length(), 0.4));
    return { pace, turn, steep };
  };
  // Where each fish goes in a line, and how long the line is.
  const lineUp = (crew, gap) => { let s = 0; for (const f of crew) { f.plan.at = s; s += f.size * gap; } return s; };

  // --- shapes for synchronized swimming, about one unit in size ---
  const SHAPES = [
    (a) => [Math.sin(a), Math.cos(a), 0],
    (a) => [1.12 * Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 15, 0],
    (a) => [1.45 * Math.sin(a), 0.85 * Math.sin(2 * a), 0.25 * Math.cos(a)],
  ];

  const show = {}, conga = {}, lead = {}, road = {}, zoom = {}, hunt = { x: 0, wait: 3, on: false, calm: 0 };

  Tank.PATTERNS = {
    normal: { name: 'All normal', about: 'Everyone minds their own business.' },

    lazy: {
      name: 'Lazy Sunday', about: 'Slow drifting and lots of naps.',
      steer(f, want, dt, tank) {
        const p = f.plan;
        if ((p.left = (p.left ?? 0) - dt) < 0) {
          p.nap = Math.random() < 0.55;
          p.left = p.nap ? between(12, 24) : between(8, 15);
          p.z = between(1, 4);
          const x = p.nap ? clamp(f.pos.x + between(-1.5, 1.5), -inside(tank), inside(tank)) : between(-1, 1) * inside(tank), z = between(-1.5, 2.6);
          p.to = new THREE.Vector3(x, p.nap ? groundY(x, z) + f.size * 0.3 + between(0.5, 1.6) : between(2, 7.5), z);
        }
        const there = f.pos.distanceTo(p.to) < 0.7;
        if (!p.nap || !there) return goTo(f, want, p.to, f.cruise * (p.nap ? 0.6 : 0.4), 0.6, 0.35);
        if ((p.z -= dt) < 0) { p.z = between(1.6, 2.6); tank.splashes.nap(f); }
        want.addScaledVector(f.fwd, 1); want.y = 0;
        return { pace: 0.02, turn: 0.15, steep: 0.1 };
      },
    },

    zoomies: {
      name: 'Zoomies', about: 'All calm, until one fish loses its mind for ten seconds.',
      start() { zoom.wait = 2; zoom.who = null; },
      update(dt, t, tank) {
        if (zoom.who && (!tank.fish.includes(zoom.who) || (zoom.left -= dt) < 0)) { zoom.who.plan.zoom = false; zoom.who = null; zoom.wait = between(6, 14); }
        if (zoom.who && Math.random() < dt * 14) { const p = zoom.who.pos; tank.splashes.puff(p.x, p.y, p.z); }
        if (zoom.who || (zoom.wait -= dt) > 0) return;
        const calm = tank.fish.filter((f) => !f.style && Tank.STYLES.wild.suits(f));
        if (!calm.length) return;
        zoom.who = calm[Math.floor(Math.random() * calm.length)];
        zoom.who.plan.zoom = true; zoom.left = 10;
      },
      steer(f, want, dt, tank) {
        if (!f.plan.zoom) return null;
        const go = Tank.STYLES.wild.steer(f, want, dt, tank);
        return { ...go, pace: Math.max(go.pace, f.top * 0.7) * 1.45, turn: 4.6 };
      },
    },

    synchro: {
      name: 'Synchronized swimming', about: 'Circles, hearts and figure eights.', tight: true,
      start() { show.left = 26; show.shape = 0; show.s = 0; },
      update(dt, t, tank) {
        if ((show.left -= dt) < 0) { show.left = 26; show.shape = (show.shape + 1) % SHAPES.length; }
        const r = Math.min(3.1, inside(tank) / 1.5) * (0.88 + 0.24 * tank.spacing), key = `${r.toFixed(2)} ${show.shape}`;
        if (key !== show.key) { show.key = key; show.path = path((u) => { const [x, y, z] = SHAPES[show.shape](u * TAU); return [x * r, 5.1 + y * r, 1.1 + z * 2]; }); }
        show.s += 1.25 * dt;
        // A crowd swims in two or three layers.
        show.layers = clamp(Math.ceil((tank.crew.reduce((a, f) => a + f.size, 0) * 0.95) / show.path.length), 1, 3);
        tank.crew.forEach((f, i) => { f.plan.i = i; });
      },
      steer(f, want, dt, tank) {
        const layer = f.plan.i % show.layers, row = Math.ceil((tank.crew.length - layer) / show.layers);
        show.path.find(show.s - ((Math.floor(f.plan.i / show.layers) + layer * 0.5) / row) * show.path.length);
        const small = 1 - 0.3 * layer;
        spot.set(spot.x * small, 5.1 + (spot.y - 5.1) * small, spot.z - layer * 0.9);
        return keepUp(f, want, dt, 1.25 * small);
      },
    },

    conga: {
      name: 'Conga line', about: 'Single file around the tank, with a hop on every fourth beat.', tight: true,
      start() { conga.s = 0; },
      update(dt, t, tank) {
        const wide = inside(tank);
        if (conga.wide !== wide) { conga.wide = wide; conga.path = path((u) => { const a = u * TAU; return [wide * Math.sin(a), 4.9 + 1.7 * Math.sin(a * 3), 0.4 + 2.1 * Math.cos(a)]; }); }
        conga.s += 1.15 * dt;
        const beat = (t * 1.7) % 4;
        conga.hop = beat > 3 ? 0.42 * Math.sin((beat - 3) * Math.PI) : 0;
        const long = lineUp(tank.crew, 1.1 + 0.5 * tank.spacing);
        conga.fit = Math.min(1, (conga.path.length * 0.97) / (long || 1));
      },
      steer(f, want, dt) {
        conga.path.find(conga.s - f.plan.at * conga.fit);
        spot.y += conga.hop;
        return keepUp(f, want, dt, 1.15);
      },
    },

    leader: {
      name: 'Follow the leader', about: 'One fish leads, and the rest copy it badly.', tight: true,
      start() { lead.trail = []; lead.tick = 0; lead.who = null; lead.trick = 6; },
      update(dt, t, tank) {
        if (!tank.crew.includes(lead.who)) lead.who = tank.crew.find((f) => !f.style && !f.bottom) || tank.crew[0];
        const who = lead.who;
        if (!who) return;
        if ((lead.tick -= dt) < 0) { lead.tick += 0.1; lead.trail.unshift(who.pos.clone()); lead.trail.length = Math.min(lead.trail.length, 320); }
        const others = tank.crew.filter((f) => f !== who), gap = Math.min(0.75 + 0.7 * tank.spacing, 28 / (others.length || 1));
        others.forEach((f, i) => { f.plan.late = 1 + i * gap; });
        // The leader loops the loop. Most of the others remember to, more or less.
        if ((lead.trick -= dt) < 0) {
          lead.trick = between(11, 18);
          if (Tank.loop(who)) for (const f of others) if (Math.random() < 0.75) f.plan.trick = f.plan.late + between(-0.5, 1);
        }
      },
      steer(f, want, dt, tank, t) {
        const p = f.plan;
        if (f === lead.who) {
          if (!p.to || f.pos.distanceTo(p.to) < 1.2 || (p.left -= dt) < 0) {
            p.left = 9;
            (p.to ||= new THREE.Vector3()).set(-Math.sign(f.pos.x || 1) * between(0.3, 1) * inside(tank), between(2.8, 7.2), between(-1.5, 2.4));
          }
          return goTo(f, want, p.to, 1.25, 1.5, 0.7);
        }
        if (p.trick > 0 && (p.trick -= dt) <= 0) Tank.loop(f);
        if ((p.lost = (p.lost ?? 0) - dt) > 0) return goTo(f, want, p.to, 1.1); // took a wrong turn
        if (Math.random() < dt * 0.02) { p.lost = between(2, 3.5); p.to = new THREE.Vector3(between(-1, 1) * inside(tank), between(2, 7.5), between(-2, 2)); }
        const from = lead.trail[Math.min(Math.round(p.late * 10), lead.trail.length - 1)] || lead.who.pos;
        spot.copy(from);
        spot.x += noise(t * 0.3 + f.id * 13) * 0.8; spot.y += noise(t * 0.35 + f.id * 29, 3) * 0.9; spot.z += noise(t * 0.3 + f.id * 41, 6) * 0.8;
        return goTo(f, want, spot, Math.min(f.top, 0.5 + f.pos.distanceTo(spot) * 0.8), 2.4, 0.8);
      },
    },

    rush: {
      name: 'Rush hour', about: 'Two lanes of traffic, red lights, and one fish going the wrong way.', tight: true,
      start(tank) { road.t = 0; road.wide = 0; road.wrong = null; },
      update(dt, t, tank) {
        const wide = inside(tank), r = 1.5;
        if (road.wide !== wide) {
          road.wide = wide;
          const flat = Math.max(0.3, wide - r), arc = Math.PI * r, all = flat * 4 + arc * 2;
          road.path = path((u) => { // out along the top lane, back along the lower one
            let s = u * all;
            if (s < flat * 2) return [s - flat, 5 + r, 1];
            if ((s -= flat * 2) < arc) return [flat + Math.sin(s / r) * r, 5 + Math.cos(s / r) * r, 1];
            if ((s -= arc) < flat * 2) return [flat - s, 5 - r, 1];
            s -= flat * 2;
            return [-flat - Math.sin(s / r) * r, 5 - Math.cos(s / r) * r, 1];
          });
        }
        road.t += dt;
        if (!tank.crew.includes(road.wrong)) road.wrong = tank.crew.length > 2 ? tank.crew.find((f) => !f.style && !f.bottom) || null : null;
        const cars = tank.crew.filter((f) => f !== road.wrong), long = lineUp(cars, 1.25 + 0.8 * tank.spacing);
        cars.forEach((f, i) => { f.plan.late = Math.min(i * 0.14, 5); });
        road.fit = Math.min(1, (road.path.length * 0.85) / (long || 1));
      },
      steer(f, want, dt) {
        const SPEED = 1.7, GO = 8, STOP = 2.6; // green and red, in seconds; each fish sets off a moment after the one ahead
        if (f === road.wrong) {
          road.path.find(-road.t * 1.15);
          way.negate();
          return keepUp(f, want, dt, 1.15);
        }
        const time = Math.max(0, road.t - f.plan.late), part = time % (GO + STOP), go = part < GO;
        road.path.find(SPEED * (Math.floor(time / (GO + STOP)) * GO + Math.min(part, GO)) - f.plan.at * road.fit);
        const w = road.wrong?.pos;
        if (w) { // look out!
          const near = 1 - Tank.smooth(0.8, 2.6, Math.hypot(spot.x - w.x, spot.y - w.y));
          spot.y += near * (f.id % 2 ? 0.9 : -0.9); spot.z -= near * 0.8;
        }
        return keepUp(f, want, dt, go ? SPEED : 0.05);
      },
    },

    shark: {
      name: 'Shark!', about: 'Now and then a shark cruises past the top, and everyone hides in the plants.',
      start() { if (!hunt.on) hunt.wait = 4; },
      steer(f, want, dt, tank, t) {
        const p = f.plan;
        if (!tank.danger) { p.hide = null; return null; }
        if (!p.hide) {
          const x = (f.pos.x < 0 ? -1 : 1) * inside(tank) * between(0.62, 0.95), z = between(-2.6, -0.8);
          p.hide = new THREE.Vector3(x, groundY(x, z) + f.size * 0.3 + between(0.4, 2), z);
          p.jolt = between(0, 0.5);
        }
        if ((p.jolt -= dt) > 0) return null;
        const dist = f.pos.distanceTo(p.hide);
        if (dist > 0.8) return goTo(f, want, p.hide, Math.min(f.top * 1.3, 0.5 + dist), 4, 0.9);
        f.pos.x += Math.sin(t * 38 + f.id) * 0.12 * dt; // trembling
        want.addScaledVector(f.fwd, 1);
        return { pace: 0.02, turn: 0.3, steep: 0.2 };
      },
    },
  };

  // The shark itself. It finishes its lap even if another pattern is picked meanwhile.
  Tank.buildShark = (scene, tank, pose) => {
    let shark = null;
    return (dt, t, on) => {
      hunt.calm -= dt;
      if (!hunt.on) {
        tank.danger = on && hunt.calm > 0;
        if (!on || (hunt.wait -= dt) > 0) return;
        if (!shark) {
          const spec = Tank.VISITORS.shark;
          shark = Object.assign(Tank.makeFish('shark', 0), { kind: 'shark', spec, id: 1, tall: 0.1, phase: 0, speed: 0, turn: 0, pitch: 0, roll: 0, tumble: 0, mouth: 0, gulp: 0, grow: 1, squash: 0, act: {}, pos: new THREE.Vector3(), fwd: new THREE.Vector3() });
          shark.group.scale.setScalar(shark.size);
        }
        hunt.on = true; hunt.way = Math.random() < 0.5 ? 1 : -1; hunt.x = -tank.halfWidth(-1) - shark.size;
        scene.add(shark.group); tank.visitors.push(shark);
      }
      // Warned a little before it shows, and safe a little after it has gone.
      tank.danger = on;
      hunt.calm = 1.5;
      shark.speed = on ? 1.9 : 6;
      hunt.x += shark.speed * dt;
      shark.pos.set(hunt.x * hunt.way, 8.35 + Math.sin(t * 0.7) * 0.08, -1);
      shark.yaw = (hunt.way > 0 ? 0 : Math.PI) + Math.sin(t * 1.3) * 0.08;
      shark.fwd.set(hunt.way, 0, 0);
      const near = clamp(1 - Math.abs(hunt.x) / (tank.halfWidth(-1) + shark.size), 0, 1);
      if (on && (hunt.drum = (hunt.drum || 0) - dt) < 0) { hunt.drum = lerp(1.5, 0.48, near); Tank.sound.play('shark', { near, pan: tank.side(shark.pos) }); }
      pose(shark, dt, t);
      if (hunt.x > tank.halfWidth(-1) + shark.size) { hunt.on = false; hunt.wait = between(22, 40); scene.remove(shark.group); tank.visitors.length = 0; }
    };
  };
})();
