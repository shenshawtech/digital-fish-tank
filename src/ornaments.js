// Ornaments: a castle, a treasure chest and old clay urns, built from simple shapes.
(() => {
  const { groundY, underwater, seeded, noise } = Tank;
  // Collects coloured, positioned shapes and joins them into one mesh.
  const kit = () => {
    const parts = [];
    return {
      add(geo, color, x, y, z, turn = [0, 0, 0]) {
        const g = geo.index ? geo : geo, n = g.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3);
        g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn))).translate(x, y, z);
        const p = g.attributes.position;
        for (let i = 0; i < n; i++) { // a little grime
          const k = 0.86 + 0.28 * noise(p.getX(i) * 3, p.getY(i) * 3, p.getZ(i) * 3);
          col.set([c.r * k, c.g * k, c.b * k], i * 3);
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        parts.push(g);
      },
      place(scene, material, x, z, scale, yaw, sink = 0.08) {
        const mesh = new THREE.Mesh(Tank.merge(parts), material);
        mesh.position.set(x, groundY(x, z) - sink, z);
        mesh.rotation.y = yaw;
        mesh.scale.setScalar(scale);
        mesh.castShadow = mesh.receiveShadow = true;
        scene.add(mesh);
        return mesh;
      },
    };
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d, 2, 2, 2), tube = (a, b, h, n = 28) => new THREE.CylinderGeometry(a, b, h, n, 4);

  Tank.ORNAMENTS = {
    castle(scene) {
      const k = kit(), wall = '#b8ac98', trim = '#d0c4ae', roof = '#8a3c34', dark = '#15181c';
      const tower = (x, z, r, h, pointed) => {
        k.add(tube(r * 0.92, r, h), wall, x, h / 2, z);
        k.add(tube(r * 1.16, r * 0.95, 0.16), trim, x, h, z);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * 6.283;
          k.add(box(r * 0.36, 0.17, 0.09), trim, x + Math.cos(a) * r * 1.05, h + 0.15, z + Math.sin(a) * r * 1.05, [0, -a + Math.PI / 2, 0]);
        }
        if (pointed) k.add(new THREE.ConeGeometry(r * 0.98, r * 2.3, 28, 4), roof, x, h + r * 1.15, z);
        for (const y of [0.45, 0.75]) {
          k.add(box(0.1, 0.26, 0.05), dark, x, h * y, z + r * 0.965);
          k.add(tube(0.05, 0.05, 0.05, 12), dark, x, h * y + 0.13, z + r * 0.965, [Math.PI / 2, 0, 0]);
        }
      };
      tower(-1.05, 0, 0.42, 2.3, true); tower(1.05, 0, 0.42, 1.9, true); tower(0.25, -0.55, 0.5, 3.1, true); tower(-0.5, 0.05, 0.27, 1.75, false);
      k.add(box(2.1, 1.25, 0.6), wall, 0, 0.62, -0.05);
      for (let i = 0; i < 6; i++) k.add(box(0.19, 0.18, 0.62), trim, -0.8 + i * 0.32, 1.33, -0.05);
      k.add(box(0.5, 0.55, 0.06), dark, 0.18, 0.3, 0.25);
      k.add(tube(0.25, 0.25, 0.06, 24), dark, 0.18, 0.57, 0.25, [Math.PI / 2, 0, 0]);
      const X = 0.5, Z = -2.9;
      k.place(scene, Tank.stoneMaterial, X, Z, 1.2, 0.12, 0.15);
      for (const [x, y, r] of [[-1.2, 1.2, 0.9], [1.2, 1.1, 0.9], [0, 0.9, 1.1], [0.3, 2.6, 0.95]]) Tank.block(scene, X + x, groundY(X, Z) + y, Z, r);
    },
    chest(scene) {
      const k = kit(), g = kit(), wood = '#7a4a26', band = '#c8a040', rnd = seeded(3);
      for (let i = 0; i < 4; i++) k.add(box(1.2, 0.135, 0.05), i % 2 ? wood : '#6a3e1e', 0, 0.08 + i * 0.14, 0.36);
      k.add(box(1.2, 0.55, 0.05), wood, 0, 0.28, -0.36);
      for (const s of [-1, 1]) { k.add(box(0.05, 0.55, 0.7), wood, 0.58 * s, 0.28, 0); g.add(box(0.09, 0.58, 0.8), band, 0.42 * s, 0.29, 0); }
      k.add(box(1.16, 0.05, 0.7), '#3a2412', 0, 0.03, 0);
      // The lid: half a barrel, tipped open.
      const lid = [new THREE.CylinderGeometry(0.38, 0.38, 1.22, 24, 2, false, -Math.PI / 2, Math.PI)], hoops = [-0.42, 0.42].map((x) => new THREE.CylinderGeometry(0.4, 0.4, 0.09, 24, 1, false, -Math.PI / 2, Math.PI).translate(0, x, 0));
      const open = (geo) => geo.rotateZ(Math.PI / 2).rotateX(0).translate(0, 0, 0.36).applyMatrix4(new THREE.Matrix4().makeRotationX(-1.15));
      const turned = (geo) => geo.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2).multiply(new THREE.Matrix4()));
      for (const l of lid) k.add(open(turned(l)), wood, 0, 0.56, -0.36);
      for (const h of hoops) g.add(open(turned(h)), band, 0, 0.56, -0.36);
      g.add(box(0.16, 0.18, 0.05), band, 0, 0.5, 0.4);
      for (let i = 0; i < 130; i++) { // treasure
        const x = (rnd() - 0.5) * 1.02, z = (rnd() - 0.5) * 0.58;
        g.add(new THREE.CylinderGeometry(0.06, 0.06, 0.016, 12), i % 9 ? '#ffc834' : '#e8e8f0', x, 0.4 + 0.2 * (1 - Math.abs(x)) * (1 - Math.abs(z)) + rnd() * 0.05, z, [rnd() - 0.5, rnd() * 3, rnd() - 0.5]);
      }
      for (let i = 0; i < 12; i++) g.add(new THREE.CylinderGeometry(0.06, 0.06, 0.016, 12), '#ffc834', (rnd() - 0.5) * 1.8, 0.1 + rnd() * 0.02, 0.5 + rnd() * 0.5, [rnd() * 0.5, 0, rnd() * 0.5]);
      const X = 1.3, Z = 0.7, wet = underwater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
      const gold = underwater(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.28, envMapIntensity: 1.8 }));
      k.place(scene, wet, X, Z, 0.95, -0.3); g.place(scene, gold, X, Z, 0.95, -0.3);
      Tank.block(scene, X, groundY(X, Z) + 0.4, Z, 0.8);
    },
    urns(scene) {
      const outline = [[0, 0], [0.17, 0], [0.2, 0.04], [0.3, 0.25], [0.4, 0.55], [0.4, 0.78], [0.28, 1.02], [0.15, 1.14], [0.14, 1.28], [0.22, 1.38], [0.2, 1.4], [0.12, 1.3], [0.12, 1.14], [0.25, 1], [0.35, 0.75]].map(([x, y]) => new THREE.Vector2(x, y));
      const clay = underwater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
      for (const [x, z, s, yaw, tip, color] of [[-1.1, -0.9, 1.05, 0.4, 0, '#b8683c'], [-0.1, -0.5, 0.85, -0.6, 1.35, '#c87a4c'], [-1.9, 0.5, 0.6, 2, 0.12, '#a85c38']]) {
        const k = kit(), t = [0, 0, tip];
        k.add(new THREE.LatheGeometry(outline, 36), color, 0, tip > 1 ? 0.36 : 0, 0, t);
        for (const side of [-1, 1]) {
          const h = new THREE.TorusGeometry(0.17, 0.032, 8, 18, Math.PI).rotateZ(side * -Math.PI / 2).translate(side * 0.2, 1.12, 0);
          k.add(h, color, 0, tip > 1 ? 0.36 : 0, 0, t);
        }
        k.place(scene, clay, x, z, s, yaw, 0.06);
        Tank.block(scene, x, groundY(x, z) + 0.5 * s, z, 0.55 * s);
      }
    },
  };
})();
