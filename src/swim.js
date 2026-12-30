// Swimming styles: what some of the fish do instead of swimming normally, and the splashes they make.
// Patterns for the whole tank, such as the conga line, are in src/patterns.js.
// To add a style, describe it in Tank.STYLES. It shows up in the Fish panel by itself.
//   name, one   what the panel calls the style, and one of its fish
//   suits(f)    which fish can do it
//   steer(f, want, dt, tank)  adds where the fish wants to go to "want"; returns { pace, turn, steep },
//               or nothing to let it swim normally. To take over completely (a leap, a loop) it sets
//               f.act.move, a function that moves the fish every frame until it removes itself.
(() => {
  const { clamp, lerp } = Tank;
  const TAU = Math.PI * 2, GRAVITY = 9.5;
  const between = (a, b) => a + Math.random() * (b - a);
  const ease = (k, dt) => 1 - Math.exp(-dt * k);
  const d = new THREE.Vector3();
  const face = (f) => f.fwd.set(Math.cos(f.yaw) * Math.cos(f.pitch), Math.sin(f.pitch), -Math.sin(f.yaw) * Math.cos(f.pitch));
  const turnTo = (f, yaw, k) => { f.yaw += Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)) * k; };
  const inside = (tank) => tank.halfWidth(0) * 0.82; // well clear of the glass
  Tank.swimTools = { between, ease, inside };

  // Loop the loop.
  Tank.loop = (f) => {
    if (f.act.move || f.pos.y < 2 || f.pos.y > 6.8) return false;
    f.act.loop = TAU;
    f.act.move = (f, dt) => {
      const s = f.act, by = Math.min(s.loop, 4.4 * dt);
      s.loop -= by;
      f.pitch += by;
      f.turn = lerp(f.turn, 0, ease(6, dt));
      f.speed = lerp(f.speed, 2.6, ease(5, dt));
      f.pos.addScaledVector(face(f), f.speed * dt);
      if (s.loop <= 0) { s.loop = 0; s.move = null; f.pitch = Math.atan2(Math.sin(f.pitch), Math.cos(f.pitch)); }
    };
    return true;
  };

  // The parts of a leap. s is the fish's notes on it (f.act).
  const LEAP = {
    run(f, s, dt, tank) {
      f.turn = lerp(f.turn, 0, ease(5, dt));
      turnTo(f, s.along, ease(5, dt));
      f.pitch = lerp(f.pitch, 1.12, ease(3.2, dt));
      f.speed = Math.min(8, f.speed + 6.5 * dt);
      f.pos.addScaledVector(face(f), f.speed * dt);
      const top = s.bonk && tank.top(f.pos.x, f.pos.z);
      if (top && f.pos.y + f.size * 0.45 > top) { // misjudged it: straight into the border
        s.stage = 'dazed'; s.time = 0; f.squash = 1; f.speed = 0;
        tank.bonk(f);
      } else if (f.pos.y > Tank.SURFACE) {
        s.stage = 'air';
        s.up = between(6, 8);
        const room = inside(tank); // land somewhere inside the glass
        s.over = ((clamp(f.pos.x + s.way * between(1.8, 4.2), -room, room) - f.pos.x) * GRAVITY) / (2 * s.up);
        tank.splash(f, 0.55);
      }
    },
    air(f, s, dt, tank) {
      s.up -= GRAVITY * dt;
      f.pos.x += s.over * dt; f.pos.y += s.up * dt;
      f.speed = 1.5;
      f.yaw = s.along;
      f.pitch = Math.atan2(s.up, Math.max(Math.abs(s.over), 0.9));
      face(f);
      if (s.up < 0 && f.pos.y < Tank.SURFACE) { s.stage = 'dive'; f.speed = -s.up * 0.85; s.time = 0; tank.splash(f, 1); }
    },
    // The water slows the fall, and it levels out.
    dive(f, s, dt) {
      f.speed = lerp(f.speed, f.cruise, ease(1.9, dt));
      f.pitch = lerp(f.pitch, -0.1, ease(1.3, dt));
      f.pos.addScaledVector(face(f), f.speed * dt);
      return (s.time += dt) > 1.7;
    },
    // Seeing stars: it sinks, tipping from side to side, until it comes round.
    dazed(f, s, dt) {
      s.time += dt;
      f.pos.y = Math.max(2, f.pos.y - 1.5 * Math.min(1, s.time * 2) * dt);
      f.pitch = lerp(f.pitch, s.time < 2 ? 0.35 * Math.sin(s.time * 5) : 0, ease(3, dt));
      face(f);
      return s.time > 2.6;
    },
  };
  const leap = (f, dt, tank) => {
    const s = f.act, done = LEAP[s.stage](f, s, dt, tank), room = inside(tank);
    f.pos.x = clamp(f.pos.x, -room, room);
    if (done) { f.act = { wait: between(5, 15) }; f.mood = 'cruise'; f.moodLeft = between(6, 12); }
  };

  Tank.STYLES = {
    // Darts all over the tank, stops dead, and sometimes loops the loop.
    wild: {
      name: 'Wild swimmers', one: 'wild swimmer',
      suits: (f) => !f.spec.lazy,
      steer(f, want, dt, tank) {
        const s = f.act;
        if ((s.left = (s.left ?? 0) - dt) < 0 || (s.fast && f.pos.distanceTo(f.goal) < 1)) {
          s.fast = s.left === -dt || Math.random() > 0.18;
          s.left = s.fast ? between(0.8, 2.6) : between(0.3, 0.9);
          s.pace = s.fast ? f.top * between(0.65, 1.15) : 0.1;
          for (let i = 0; i < 6; i++) { // always somewhere well away from here
            f.goal.set(between(-1, 1) * inside(tank), between(1.8, 8.4), between(-2.4, 2.4));
            if (f.goal.distanceTo(f.pos) > Math.min(5, inside(tank))) break;
          }
          if (s.fast && Math.random() < 0.3) Tank.loop(f);
        }
        d.subVectors(f.goal, f.pos);
        want.addScaledVector(d, 2.4 / (d.length() + 0.01));
        return { pace: s.pace, turn: 3.6, steep: 0.95 };
      },
    },

    // Swims normally, then takes a run at the surface, leaps out of the tank and dives back in.
    // About one leap in four hits the border instead, if there is one.
    jump: {
      name: 'Jumpers', one: 'jumper',
      suits: (f) => !f.bottom,
      steer(f, want, dt, tank) {
        const s = f.act;
        s.wait ??= between(0.5, 5);
        if ((s.wait -= dt) > 0) return null;
        if (!s.from) { // a starting point with room to jump toward the middle of the tank
          const side = Math.sign(f.pos.x) || 1, x = Math.min(Math.abs(f.pos.x), inside(tank) * 0.75) * side;
          s.bonk = Math.random() < 0.25 && tank.top(0, 2) !== null;
          s.from = new THREE.Vector3(x, between(2.8, 4), s.bonk ? 2.1 : between(-0.4, 1.7));
          s.way = Math.abs(x) > inside(tank) * 0.35 ? -side : Math.sign(f.fwd.x) || 1;
          s.along = s.way > 0 ? 0 : Math.PI;
          s.tries = 5;
        }
        d.subVectors(s.from, f.pos);
        const dist = d.length();
        want.addScaledVector(d, 2 / (dist + 0.01));
        if ((dist < 0.9 || (s.tries -= dt) < 0) && f.pos.y < 6) { s.stage = 'run'; s.move = leap; }
        return { pace: f.cruise * 1.7, turn: 2, steep: 0.8 };
      },
    },
  };

  // Hand out the styles: "wanted" is how many fish should have each one. A fish keeps its style where it can.
  // Returns how many there really are, since not every fish suits every style.
  Tank.giveStyles = (fish, wanted) => {
    const have = {};
    for (const [id, style] of Object.entries(Tank.STYLES)) {
      const n = Math.max(0, Math.round(wanted[id]) || 0), now = fish.filter((f) => f.style === id);
      for (const f of now.slice(n)) f.style = null;
      // Spread over the kinds of fish instead of taking them in order.
      const free = fish.filter((f) => !f.style && style.suits(f)).sort((a, b) => a.curious - b.curious);
      for (const f of free.slice(0, Math.max(0, n - now.length))) { f.style = id; if (!f.act.move) f.act = {}; }
      have[id] = fish.reduce((c, f) => c + (f.style === id), 0);
    }
    return have;
  };

  // --- splashes ---------------------------------------------------------------------------
  // Bubbles dragged under, rings spreading over the surface, and little signs: "z" for a nap, "*" for seeing stars.
  Tank.buildSplashes = (scene) => {
    const MAX = 160, RINGS = 12, SIGNS = 48, bits = [], rings = [], signs = [];
    const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), Tank.underwater(new THREE.MeshStandardMaterial({ color: '#e8ffff', roughness: 0.15, transparent: true, opacity: 0.5, depthWrite: false })), MAX);
    const circles = new THREE.InstancedMesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), RINGS);
    for (const m of [bubbles, circles]) { m.frustumCulled = false; m.count = 0; m.renderOrder = 6; scene.add(m); }
    const picture = (ch, color, size) => Tank.canvasTexture(64, 64, (g) => {
      g.translate(0, 64); g.scale(1, -1);
      Object.assign(g, { font: `bold ${size}px "Segoe UI", system-ui, sans-serif`, textAlign: 'center', textBaseline: 'middle', fillStyle: color, shadowColor: 'rgb(0 30 45 / .8)', shadowBlur: 6 });
      g.fillText(ch, 32, 32);
    });
    const pictures = { z: picture('z', '#ffffff', 48), '*': picture('\u2605', '#ffe14a', 44) };
    const sprites = Array.from({ length: SIGNS }, () => {
      const p = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, map: pictures.z }));
      p.visible = false; p.renderOrder = 8;
      scene.add(p);
      return p;
    });
    const m = new THREE.Matrix4(), tint = new THREE.Color();

    return {
      bits, rings, signs,
      nap(f) { if (signs.length < SIGNS) signs.push({ ch: 'z', f, x: f.pos.x + f.fwd.x * f.size * 0.45, y: f.pos.y + f.size * 0.3, z: f.pos.z, age: 0, last: 3, size: 0.4, seed: Math.random() * TAU }); },
      stars(f) { for (let i = 0; i < 5 && signs.length < SIGNS; i++) signs.push({ ch: '*', f, x: 0, y: 0, z: 0, age: 0, last: 2.4, size: 0.36, seed: (i / 5) * TAU }); },
      puff(x, y, z) { if (bits.length < MAX) bits.push({ x, y, z, vx: 0, vy: 0, size: between(0.02, 0.06), age: 0, seed: Math.random() * TAU }); },
      hit(x, z, power) {
        for (let i = 0; i < 26 * power && bits.length < MAX; i++) {
          const deep = Math.random();
          bits.push({ x: x + between(-0.35, 0.35), y: Tank.SURFACE - 0.1, z: z + between(-0.3, 0.3), vx: between(-0.7, 0.7), vy: -between(0.5, 5.5) * power * deep, size: between(0.025, 0.09), age: 0, seed: Math.random() * TAU });
        }
        for (const wait of power > 0.8 ? [0, 0.22, 0.5] : [0]) if (rings.length < RINGS) rings.push({ x, z, age: -wait, power });
      },
      update(dt) {
        for (let i = bits.length - 1; i >= 0; i--) {
          const b = bits[i];
          b.age += dt;
          b.vy = lerp(b.vy, 0.9 + b.size * 7, ease(2.6, dt)); b.vx = lerp(b.vx, 0, ease(2, dt));
          b.x += (b.vx + Math.sin(b.age * 7 + b.seed) * 0.22) * dt; b.y += b.vy * dt;
          if (b.age > 0.2 && b.y > Tank.SURFACE - 0.06) bits.splice(i, 1);
        }
        for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].age += dt) > 1.8) rings.splice(i, 1);
        for (let i = signs.length - 1; i >= 0; i--) {
          const s = signs[i], p = (s.age += dt) / s.last;
          if (p >= 1) { signs.splice(i, 1); continue; }
          s.alpha = Math.min(1, p * 8, (1 - p) * 3);
          if (s.ch === 'z') { s.y += 0.42 * dt; s.x += Math.sin(s.age * 2.4 + s.seed) * 0.25 * dt; } else { // round and round its head
            const a = s.seed + s.age * 4.5, f = s.f;
            s.x = f.pos.x + f.fwd.x * f.size * 0.4 + Math.cos(a) * f.size * 0.42; s.y = f.pos.y + f.size * 0.42 + Math.sin(a) * f.size * 0.13; s.z = f.pos.z + Math.sin(a) * 0.3;
          }
        }
        sprites.forEach((p, i) => {
          const s = signs[i];
          p.visible = !!s;
          if (!s) return;
          p.material.map = pictures[s.ch]; p.material.opacity = s.alpha;
          p.position.set(s.x, s.y, s.z); p.scale.setScalar(s.size * (s.ch === 'z' ? 0.6 + 0.5 * (s.age / s.last) : 1));
        });
        bits.forEach((b, i) => bubbles.setMatrixAt(i, m.makeScale(b.size, b.size, b.size).setPosition(b.x, b.y, b.z)));
        rings.forEach((r, i) => {
          const p = clamp(r.age / 1.8, 0, 1), wide = 0.15 + 2.4 * r.power * Math.sqrt(p);
          circles.setMatrixAt(i, m.makeScale(wide, 1, wide).setPosition(r.x, Tank.SURFACE - 0.03, r.z));
          circles.setColorAt(i, tint.setScalar(r.age < 0 ? 0 : 0.32 * r.power * (1 - p) ** 1.5));
        });
        bubbles.count = bits.length; circles.count = rings.length;
        bubbles.instanceMatrix.needsUpdate = circles.instanceMatrix.needsUpdate = true;
        if (circles.instanceColor) circles.instanceColor.needsUpdate = true;
      },
    };
  };
})();
