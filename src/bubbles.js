// Bubble streams from the air stones. All the motion happens in the vertex shader.
(() => {
  Tank.airStones = [{ x: 2.3, z: -2.7, n: 110, spread: 0.2 }, { x: -8.6, z: -2.9, n: 34, spread: 0.12 }];

  Tank.buildBubbles = (scene) => {
    const rnd = Tank.seeded(9), pos = [], seed = [];
    for (const s of Tank.airStones) {
      const y = Tank.groundY(s.x, s.z) + 0.12;
      for (let i = 0; i < s.n; i++) {
        pos.push(s.x + (rnd() - 0.5) * s.spread, y, s.z + (rnd() - 0.5) * s.spread);
        seed.push(rnd(), rnd(), rnd());
      }
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.2, 20), Tank.underwater(new THREE.MeshStandardMaterial({ color: '#55606a', roughness: 1 })));
      stone.position.set(s.x, y - 0.06, s.z);
      stone.castShadow = true;
      scene.add(stone);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 3));
    const points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { ...Tank.uniforms, uScale: Tank.pointScale },
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed; uniform float uTime, uScale; varying vec3 vP; varying float vFade;
        void main() {
          vec3 p = position;
          float rise = ${Tank.SURFACE.toFixed(1)} - p.y;
          float size = mix(0.045, 0.16, pow(aSeed.y, 2.5));
          float speed = 0.13 + 0.05 * aSeed.x + size * 0.35;
          float t = fract(uTime * speed + aSeed.z);
          float a = uTime * (2.5 + aSeed.x * 2.0) + aSeed.z * 40.0, open = smoothstep(0.0, 0.7, t);
          p.x += sin(a) * (0.05 + 0.1 * open) + (aSeed.x - 0.5) * open * 1.1 + sin(uTime * 0.4 + t * 5.0) * open * 0.25;
          p.z += cos(a * 0.8) * 0.08 + (aSeed.y - 0.5) * open * 0.7;
          p.y += rise * t;
          size *= 0.65 + 0.5 * t; // less pressure, bigger bubble
          vFade = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.985, 1.0, t));
          vP = p;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uScale * size * 2.0 / -mv.z;
        }`,
      fragmentShader: `varying vec3 vP; varying float vFade; ${Tank.GLSL}
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q);
          if (r > 1.0) discard;
          float rim = pow(r, 3.5) * (0.65 - 0.35 * q.y);
          float glint = smoothstep(0.32, 0.05, length(q - vec2(-0.35, -0.42))) + 0.45 * smoothstep(0.35, 0.05, length(q - vec2(0.3, 0.5)));
          vec3 c = mix(uTop * 1.5 + 0.1, vec3(1.0) * (0.35 + 0.65 * uRays), glint * 0.8);
          float a = (rim * 0.75 + glint * 0.85 + 0.07) * smoothstep(1.0, 0.9, r) * vFade;
          gl_FragColor = vec4(mix(c, waterColor(vP), haze(vP) * 0.6), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    points.frustumCulled = false;
    points.renderOrder = 7;
    scene.add(points);
  };
})();
