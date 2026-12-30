// Shared helpers: seeded randomness, noise, and the "underwater" shader patch
// that every material in the tank goes through.
window.Tank = {};
(() => {
  // Tank interior, in world units. The camera looks along -z through the front glass.
  Tank.SURFACE = 9.7;
  Tank.HALF_DEPTH = 4;

  // --- randomness -----------------------------------------------------------
  // Seeded, so the planting looks the same on every visit.
  Tank.seeded = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  Tank.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  Tank.lerp = (a, b, t) => a + (b - a) * t;
  Tank.smooth = (a, b, v) => {
    const t = Tank.clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const hash = (x, y, z) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // Value noise, -1..1
  Tank.noise = (x, y = 0, z = 0) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const s = (t) => t * t * (3 - 2 * t), l = Tank.lerp;
    const u = s(x - X), v = s(y - Y), w = s(z - Z);
    const row = (j, k) => l(hash(X, Y + j, Z + k), hash(X + 1, Y + j, Z + k), u);
    return l(l(row(0, 0), row(1, 0), v), l(row(0, 1), row(1, 1), v), w) * 2 - 1;
  };
  Tank.fbm = (x, y, z, octaves = 4) => {
    let sum = 0, amp = 0.5;
    for (let i = 0; i < octaves; i++) {
      sum += amp * Tank.noise(x, y, z);
      x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; amp *= 0.5;
    }
    return sum;
  };

  // Height of the sand: gentle dunes, rising to the back and under the two rock groups.
  Tank.groundY = (x, z) => {
    const mound = (mx, mz, r, h) => h * Math.exp(-((x - mx) ** 2 + ((z - mz) * 1.3) ** 2) / (r * r));
    return 0.3 + 1.1 * Tank.smooth(3, -7, z)
      + mound(-4.6, -1.6, 3.4, 0.75) + mound(6.2, -2, 2.6, 0.55)
      + 0.16 * Tank.noise(x * 0.45, 0, z * 0.6) + 0.035 * Tank.noise(x * 2.1, 5, z * 2.6);
  };

  // --- shared shader state --------------------------------------------------
  Tank.uniforms = {
    uTime: { value: 0 },
    uCaustic: { value: null },
    uDeep: { value: new THREE.Color() },
    uMid: { value: new THREE.Color() },
    uTop: { value: new THREE.Color() },
    uCausticPower: { value: 1 },
    uRays: { value: 1 },
  };

  Tank.GLSL = /* glsl */ `
    uniform float uTime, uCausticPower, uRays;
    uniform sampler2D uCaustic;
    uniform vec3 uDeep, uMid, uTop;
    // Colour of open water at a world position: dark below, glowing near the lamp.
    vec3 waterColor(vec3 p) {
      float h = p.y / ${Tank.SURFACE.toFixed(1)};
      vec3 c = mix(uDeep, uMid, smoothstep(-0.05, 0.6, h));
      c = mix(c, uTop, smoothstep(0.45, 1.25, h) * 0.8);
      vec2 g = (p.xy - vec2(-1.5, 10.5)) / vec2(11.0, 7.0);
      return c + uTop * 0.2 * exp(-dot(g, g) * 1.6);
    }
    float haze(vec3 p) {
      float d = max(0.0, distance(p, cameraPosition) - 13.0);
      return 1.0 - exp(-pow(d * 0.125, 1.5));
    }
    float caustic(vec3 p) {
      return texture2D(uCaustic, p.xz * 0.15 + p.y * vec2(0.06, 0.035)).r;
    }`;

  // Current that bends plants. Two slow swells plus a small flutter.
  Tank.SWAY = /* glsl */ `
    float w = aFlex * aFlex;
    float ph = wp.x * 0.35 + wp.z * 0.5;
    wp.x += w * uSway * (sin(uTime * 0.55 + ph) * 0.6 + sin(uTime * 0.93 + ph * 1.7 + wp.y * 0.5) * 0.35 + 0.15);
    wp.z += w * uSway * 0.45 * sin(uTime * 0.7 + ph * 1.3 + wp.y * 0.4);
    wp.y -= w * uSway * 0.12 * (0.5 + 0.5 * sin(uTime * 0.55 + ph));`;

  // Coloured glass: see-through in the middle, bright at the rim, light dancing inside.
  const GLASS = /* glsl */ `
    float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
    vec3 tint = diffuseColor.rgb;
    float inner = caustic(vTank * 2.3 + normal * 0.8);
    gl_FragColor.rgb += tint * (0.16 + 0.5 * rim + inner * 0.9) * (0.35 + 0.65 * uCausticPower);
    gl_FragColor.a = mix(0.72, 0.97, clamp(rim + inner * 0.3, 0.0, 1.0));`;

  // Patch a built-in three.js material so it sits in the water: haze, caustic
  // light on upward faces, and optional extra vertex motion.
  //   head  - extra vertex declarations
  //   local - GLSL run on "transformed" (model space)
  //   world - GLSL run on "wp" (world space)
  Tank.underwater = (material, { head = '', local = '', world = '', caustics = 1, uniforms = {}, glass = false } = {}) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, Tank.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vTank;\nuniform float uTime;\n${head}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${local}`)
        .replace('#include <project_vertex>', /* glsl */ `
          vec4 wp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
          #endif
          wp = modelMatrix * wp;
          ${world}
          vTank = wp.xyz;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vTank;\n${Tank.GLSL}`)
        .replace('#include <opaque_fragment>', /* glsl */ `#include <opaque_fragment>
          ${glass ? GLASS : ''}
          float up = clamp(dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) * 0.8 + 0.3, 0.0, 1.0);
          gl_FragColor.rgb *= 1.0 + uCausticPower * ${caustics.toFixed(2)} * up * (caustic(vTank) * 2.4 - 0.35);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, waterColor(vTank), haze(vTank));`);
    };
    material.customProgramCacheKey = () => head + local + world + caustics + glass;
    return material;
  };

  // Join simple geometries (same attributes) into one.
  Tank.merge = (parts) => {
    const out = new THREE.BufferGeometry(), index = [];
    let base = 0;
    for (const g of parts) {
      const n = g.attributes.position.count;
      const idx = g.index ? g.index.array : [...Array(n).keys()];
      for (const i of idx) index.push(i + base);
      base += n;
    }
    for (const name of Object.keys(parts[0].attributes)) {
      const size = parts[0].attributes[name].itemSize;
      const data = new Float32Array(base * size);
      let at = 0;
      for (const g of parts) { data.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
      out.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    out.setIndex(index);
    return out;
  };

  Tank.canvasTexture = (w, h, draw, srgb = true) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
})();
