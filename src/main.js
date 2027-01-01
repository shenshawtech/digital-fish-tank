// Puts the tank together: camera, lights, time of day, input and the frame loop.
(() => {
  const { lerp, clamp } = Tank, U = Tank.uniforms;
  const canvas = document.getElementById('tank');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    document.getElementById('sorry').hidden = false;
    return;
  }
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 80);
  const CAM = new THREE.Vector3(0, 4.9, 15);

  // --- time of day ------------------------------------------------------------
  const C = (x) => new THREE.Color(x);
  const MODES = {
    day: { deep: C('#04303d'), mid: C('#10697a'), top: C('#7cc9c4'), sun: C('#fff3d6'), sunPower: 3.4, sky: C('#a8e6ec'), floor: C('#6b5a3c'), fill: 1.5, caustic: 1, rays: 1, env: 0.75 },
    dusk: { deep: C('#1b1838'), mid: C('#7a3f63'), top: C('#f2a184'), sun: C('#ffb070'), sunPower: 2.7, sky: C('#d99bb0'), floor: C('#4a3442'), fill: 1.15, caustic: 0.8, rays: 0.8, env: 0.55 },
    night: { deep: C('#020716'), mid: C('#07224f'), top: C('#3d78c8'), sun: C('#86b4ff'), sunPower: 1.25, sky: C('#4b78c4'), floor: C('#101a33'), fill: 0.75, caustic: 0.65, rays: 0.45, env: 0.3 },
  };
  let mode = 'day', classic = false;
  const sun = new THREE.DirectionalLight(), fill = new THREE.HemisphereLight(), front = new THREE.DirectionalLight('#ffffff', 0);
  sun.position.set(-3, 18, 5);
  sun.target.position.set(0, 1, -1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 4, far: 26 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
  front.position.set(2, 7, 16);
  scene.add(sun, sun.target, fill, front);

  // Soft surroundings for scales and fins to reflect.
  {
    const room = new THREE.Scene(), box = (c, w, h, x, y, z) => {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1), side: THREE.DoubleSide }));
      b.position.set(x, y, z); b.lookAt(0, 0, 0); room.add(b); return b;
    };
    room.background = new THREE.Color('#1c6474');
    box('#fff', 7, 3, 0, 5, 0).material.color.multiplyScalar(6);
    box('#dff', 5, 3, -3, 3, 5).material.color.multiplyScalar(1.6);
    box('#c9a878', 12, 12, 0, -5, 0).material.color.multiplyScalar(0.7);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(room, 0.05).texture;
    pmrem.dispose();
  }

  const applyMode = (k) => {
    const m = MODES[mode], mixN = (o, key, v) => (o[key] = lerp(o[key], v, k));
    U.uDeep.value.lerp(m.deep, k); U.uMid.value.lerp(m.mid, k); U.uTop.value.lerp(m.top, k);
    sun.color.lerp(m.sun, k); fill.color.lerp(m.sky, k); fill.groundColor.lerp(m.floor, k); front.color.lerp(m.sky, k);
    mixN(sun, 'intensity', m.sunPower); mixN(fill, 'intensity', m.fill); mixN(front, 'intensity', m.fill * 0.55);
    mixN(U.uCausticPower, 'value', m.caustic); mixN(U.uRays, 'value', m.rays); mixN(scene, 'environmentIntensity', m.env);
  };
  applyMode(1);

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  // --- view -------------------------------------------------------------------
  const view = {
    halfWidth: (z) => Math.min(12, (CAM.z - z) * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect),
    pointer: { pos: new THREE.Vector3(), still: 99 },
    // How high the border's edge looks from here, for jumpers that hit it. Nothing if there is no border.
    top(x, z) {
      const kind = document.body.dataset.border;
      if (!kind || kind === 'none') return null;
      const high = (CAM.z - z) * Math.tan((camera.fov * Math.PI) / 360), round = Tank.BORDERS[kind].shape === 'round';
      const middle = classic ? 4.75 : CAM.y - (CAM.z - z) * 0.009;
      return middle + (classic ? 5.4 : high) * (round ? Math.sqrt(Math.max(0, 1 - (x / (high * camera.aspect)) ** 2)) : 1);
    },
    // From a place on the screen, in pixels, to one in the tank at depth z, and back again. Both views, as each draws it.
    at(x, y, z, out) {
      if (!classic) return toWorld({ clientX: x, clientY: y }, z, out);
      const o = Tank.opening(), unit = o.h / (30 * Math.tan(Math.PI / 9));
      return out.set(((x - o.x - o.w / 2) * (15 - z)) / (15 * unit), 4.75 - (y - o.y - o.h / 2) / unit, z);
    },
    see(p, out) {
      const o = Tank.opening(), unit = o.h / (30 * Math.tan(Math.PI / 9));
      if (classic) return out.set(o.x + o.w / 2 + (p.x * 15 * unit) / (15 - p.z), o.y + o.h / 2 - (p.y - 4.75) * unit, 0);
      out.copy(p).project(camera);
      return out.set(o.x + ((out.x + 1) * o.w) / 2, o.y + ((1 - out.y) * o.h) / 2, 0);
    },
    scale: (z) => Tank.opening().h / (2 * (CAM.z - z) * Math.tan((camera.fov * Math.PI) / 360)), // pixels to a tank unit
    bonk() {
      if (still.matches) return;
      for (const id of ['border', 'playfield', 'stickies', classic && 'old']) if (id) document.getElementById(id).animate([{ translate: '0 0' }, { translate: '0 -7px' }, { translate: '0 3px' }, { translate: '0 -2px' }, { translate: '0 0' }], 320);
    },
  };
  let maxRatio = Math.min(window.devicePixelRatio || 1, 2), ratio = maxRatio;
  const resize = () => {
    const { w, h } = Tank.opening();
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    Tank.pointScale.value = (h * ratio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  };
  window.addEventListener('resize', resize);
  resize();

  // --- build --------------------------------------------------------------------
  const water = Tank.buildWater(scene, renderer);
  const decor = Tank.buildDecor(scene);
  const life = Tank.buildLife(scene, view);
  const oldSchool = Tank.buildOldSchool({ canvas: document.getElementById('old'), life, decor });

  // --- input ----------------------------------------------------------------------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), glance = { x: 0, y: 0 };
  const toWorld = (e, z, out) => {
    const o = Tank.opening();
    ndc.set(((e.clientX - o.x) / o.w) * 2 - 1, 1 - ((e.clientY - o.y) / o.h) * 2);
    ray.setFromCamera(ndc, camera);
    return out.copy(ray.ray.origin).addScaledVector(ray.ray.direction, (z - ray.ray.origin.z) / ray.ray.direction.z);
  };
  const hint = document.getElementById('hint'), bar = document.getElementById('bar');
  const spot = new THREE.Vector3();
  const feedAt = (x) => { life.feed(x); hint.classList.add('gone'); };
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 0 && !pinball.tap(e)) { feedAt(toWorld(e, 0.4, spot).x); Tank.usage.did('Fed the fish'); } });

  let barTimer;
  const showBar = () => {
    bar.classList.remove('gone'); document.body.classList.remove('idle');
    clearTimeout(barTimer);
    barTimer = setTimeout(() => {
      if (panels.isOpen()) return;
      if (bar.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) return;
      bar.classList.add('gone'); document.body.classList.add('idle');
    }, 4500);
  };
  window.addEventListener('pointermove', (e) => {
    toWorld(e, 2.4, view.pointer.pos);
    view.pointer.still = 0;
    if (e.pointerType === 'mouse') { glance.x = ndc.x; glance.y = ndc.y; }
    showBar();
  });
  window.addEventListener('pointerdown', showBar);
  document.addEventListener('pointerleave', () => { view.pointer.still = 99; glance.x = glance.y = 0; });
  bar.addEventListener('focusin', showBar);
  setTimeout(() => hint.classList.add('gone'), 14000);

  const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
  const panels = Tank.buildPanels({ life, decor });
  const stickies = Tank.buildStickies({ layer: document.getElementById('stickies'), button: document.getElementById('add-sticky') });
  const pinball = (Tank.pinball = Tank.buildPinball({ life, view, canvas: document.getElementById('playfield'), busy: panels.isOpen }));
  const setMode = (m) => {
    mode = m;
    document.body.dataset.light = m; // dims the border too
    document.getElementById('light').textContent = { day: 'Day', dusk: 'Dusk', night: 'Night' }[m];
    panels.saved({ mode });
  };
  const feedSomewhere = () => feedAt((Math.random() - 0.5) * view.halfWidth(0));
  on('feed', () => { feedSomewhere(); Tank.usage.did('Fed the fish'); });
  on('light', () => { setMode({ day: 'dusk', dusk: 'night', night: 'day' }[mode]); Tank.usage.chose('Light', mode); });
  setMode(MODES[panels.state.mode] ? panels.state.mode : 'day');
  applyMode(1);
  const setClassic = (v) => {
    classic = v;
    document.body.classList.toggle('old-school', v);
    document.getElementById('classic').setAttribute('aria-pressed', v);
    Tank.sound.retro(v);
    stickies.fit(); // typed words take a different space than handwriting
    panels.saved({ classic });
  };
  on('classic', () => { setClassic(!classic); Tank.usage.chose('Old school', classic ? 'On' : 'Off'); });
  setClassic(panels.state.classic === true);
  // The channel knob on the old TV goes through day, dusk, night and old school.
  Tank.buildAntics({ feed: feedSomewhere, busy: panels.isOpen, nextChannel() {
    if (classic) { setClassic(false); setMode('day'); } else if (mode === 'night') setClassic(true); else setMode(mode === 'day' ? 'dusk' : 'night');
  } });
  const full = document.getElementById('full');
  if (!document.fullscreenEnabled) full.hidden = true;
  on('full', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().then(() => Tank.usage.did('Full screen'))).catch(() => {}));

  showBar();

  // --- frame loop -------------------------------------------------------------------
  let time = 20, last = 0, slow = 0, frames = 0, lastStep = 0;
  const step = (dt) => {
    time += dt; lastStep = dt;
    U.uTime.value = time;
    view.pointer.still += dt;
    applyMode(1 - Math.exp(-dt * 0.9));
    pinball.update(dt);
    life.update(dt, time, mode === 'night' ? 0.65 : 1);
    // Drift a little, and lean toward the pointer for depth.
    const drift = still.matches ? 0 : 1, k = 1 - Math.exp(-dt * 1.5);
    CAM.x = lerp(CAM.x, drift * (glance.x * 0.7 + Math.sin(time * 0.06) * 0.35), k);
    CAM.y = lerp(CAM.y, 4.9 + drift * (glance.y * 0.3 + Math.sin(time * 0.083) * 0.12), k);
    camera.position.copy(CAM);
    camera.lookAt(CAM.x * 0.3, 4.75, -2);
  };
  const draw = () => {
    if (classic) return oldSchool.draw(lastStep, time, mode);
    water.update(); renderer.render(scene, camera);
  };
  const frame = (now) => {
    const real = (now - last) / 1000;
    last = now;
    step(clamp(real, 0.001, 0.05));
    draw();
    // On slower machines, trade a little sharpness for smooth motion.
    if (classic) { slow = frames = 0; return; }
    if (real < 0.5) { slow = lerp(slow || real, real, 0.05); frames++; }
    if (frames > 90 && slow > 1 / 38 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.82); frames = 0; resize(); }
  };
  document.body.classList.add('ready');
  if (!location.hash.includes('paused')) renderer.setAnimationLoop(frame);

  // Handy in the browser console: tank.feed(0), tank.setMode('night')
  window.tank = { life, decor, camera, scene, renderer, view, step, draw, feed: feedAt, setMode, setClassic };
})();
