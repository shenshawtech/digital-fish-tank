// Everything made of light and water: backdrop, surface, light rays, caustics, floating specks.
(() => {
  const U = Tank.uniforms;
  const VERT = /* glsl */ `
    varying vec3 vP;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vP = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;
  const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>';

  Tank.buildWater = (scene, renderer) => {
    // Caustics: the rippling net of light. Drawn once per frame into a small
    // tiling texture that all the other materials sample.
    const target = new THREE.WebGLRenderTarget(384, 384, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    target.texture.wrapS = target.texture.wrapT = THREE.RepeatWrapping;
    target.texture.anisotropy = 4;
    U.uCaustic.value = target.texture;
    const causticScene = new THREE.Scene();
    const causticCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    causticScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime;
        vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
        // Tiling cell noise with drifting points; bright where cells meet.
        float cells(vec2 p, float n, float t) {
          p *= n; vec2 i = floor(p), f = fract(p); float a = 8.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(x, y), o = h2(mod(i + g, n));
            o = 0.5 + 0.42 * sin(t + 6.2831 * o);
            a = min(a, length(g + o - f));
          }
          return a;
        }
        void main() {
          const float TAU = 6.28318;
          vec2 p = vUv + 0.025 * vec2(sin(vUv.y * TAU * 2.0 + uTime * 0.5), cos(vUv.x * TAU * 2.0 + uTime * 0.4));
          float a = cells(p, 5.0, uTime * 0.7), b = cells(p + 0.37, 8.0, -uTime * 0.85);
          float c = pow(a, 3.0) * 0.9 + pow(b, 3.0) * 0.55 + pow(a * b * 1.5, 2.5) * 1.1;
          gl_FragColor = vec4(vec3(clamp(c, 0.0, 1.0)), 1.0);
        }`,
    })));

    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.ShaderMaterial({
      uniforms: U, vertexShader: VERT, depthWrite: false,
      fragmentShader: `varying vec3 vP; ${Tank.GLSL}
        void main() {
          vec3 c = waterColor(vP);
          c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) - 0.5) * 0.004; // hides banding
          gl_FragColor = vec4(max(c, 0.0), 1.0); ${OUT}
        }`,
    }));
    backdrop.position.set(0, 6, -18);
    backdrop.renderOrder = -10;
    scene.add(backdrop);

    // The surface seen from below.
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(70, 24).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: U, vertexShader: VERT, side: THREE.DoubleSide,
      fragmentShader: `varying vec3 vP; ${Tank.GLSL}
        void main() {
          vec2 q = vP.xz * vec2(0.055, 0.11);
          float n = texture2D(uCaustic, q + uTime * 0.004).r;
          float m = texture2D(uCaustic, q * 2.3 - uTime * 0.006 + n * 0.08).r;
          vec3 c = waterColor(vP) * (0.75 + n * 0.8) + uTop * (n * m * 1.5 + m * 0.15);
          c = mix(c, waterColor(vP), haze(vP) * 0.9);
          gl_FragColor = vec4(c, 1.0); ${OUT}
        }`,
    }));
    surface.position.set(0, Tank.SURFACE, -7);
    scene.add(surface);

    // Light rays: a few glowing sheets at different depths, fanning out from the lamp.
    for (const [z, power, seed] of [[-6, 0.19, 0], [-2.5, 0.13, 31], [1.2, 0.07, 77]]) {
      const rays = new THREE.Mesh(new THREE.PlaneGeometry(46, 13), new THREE.ShaderMaterial({
        uniforms: { ...U, uPower: { value: power }, uSeed: { value: seed } },
        vertexShader: VERT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        fragmentShader: `varying vec3 vP; uniform float uPower, uSeed; ${Tank.GLSL}
          float h1(float x) { return fract(sin(x * 91.17 + uSeed) * 4375.85); }
          float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
          void main() {
            float a = (vP.x + 3.5) / (25.0 - vP.y) * 26.0;
            float r = n1(a * 0.8 + uTime * 0.07) * n1(a * 1.9 - uTime * 0.11) * (0.55 + 0.45 * n1(a * 5.5 + uTime * 0.19));
            r = smoothstep(0.08, 0.85, r);
            float fall = smoothstep(-0.5, 9.0, vP.y) * smoothstep(9.6, 7.0, vP.y); // fades with depth, and into the surface
            float side = (vP.x + 1.5) / 10.0, edge = exp(-side * side);
            gl_FragColor = vec4(uTop * r * fall * edge * uPower * uRays, 1.0); ${OUT}
          }`,
      }));
      rays.position.set(0, 5, z);
      rays.renderOrder = 5;
      scene.add(rays);
    }

    // Tiny specks drifting in the light.
    const rnd = Tank.seeded(5), N = 260, pos = new Float32Array(N * 3), seedA = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos.set([(rnd() - 0.5) * 24, rnd() * 10, (rnd() - 0.6) * 11], i * 3);
      seedA[i] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seedA, 1));
    const specks = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { ...U, uScale: Tank.pointScale }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uTime, uScale; varying float vA;
        void main() {
          vec3 p = position; float s = aSeed * 6.283;
          p.x += sin(uTime * 0.11 + s) * 1.2; p.z += cos(uTime * 0.09 + s * 3.0) * 0.8;
          p.y = mod(p.y - uTime * (0.02 + aSeed * 0.05), 10.0);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uScale * (0.025 + aSeed * 0.035) / -mv.z;
          vA = 0.12 + 0.3 * pow(0.5 + 0.5 * sin(uTime * 0.5 + s * 5.0), 3.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4((uTop + 0.15) * vA * smoothstep(1.0, 0.0, d), 1.0); ${OUT}
        }`,
    }));
    specks.frustumCulled = false;
    specks.renderOrder = 6;
    scene.add(specks);

    return {
      update() {
        renderer.setRenderTarget(target);
        renderer.render(causticScene, causticCam);
        renderer.setRenderTarget(null);
      },
    };
  };
  Tank.pointScale = { value: 1000 }; // pixels per world unit at distance 1, set on resize
})();
