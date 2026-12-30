// The 25 kinds of fish. Each entry describes looks and habits; src/fish.js turns it into a model.
//
// Looks
//   size     body length in the tank (nose to tail base)
//   shape    deep/belly: height above and below the middle, wide: half width, peak: where the
//            body is tallest (0 nose .. 1 tail), stem: half height at the tail base,
//            nose: how high the mouth sits, blunt: lower is rounder in front
//   colors   back, base (sides), belly, fin (one colour or a list from root to tip)
//   marks    painted on the skin. Positions are u (0 nose .. 1 tail) and d (0 back .. 1 belly)
//              ['bar', color, u, halfWidth, options]    upright band
//              ['line', color, d, halfWidth, options]   lengthwise stripe
//              ['spot', color, u, d, radiusU, radiusD, options]
//              ['dots', color, columns, radius, options]
//              ['blotch', color, cut, options]          random patches
//            options: u0 u1 d0 d1 (limits), slant, soft, glow, wave
//   fins     top / bottom: [[u, back, height], ...] along the fin's edge
//   variants colour forms; fish of one kind take turns through them
// Habits
//   level    preferred height, 0 sand .. 1 surface;  bottom: lives on the sand
//   shoal    0 loner .. 1 always together;  cruise / dash: speeds
(() => {
  // A few common fin outlines: [position along the body, how far it trails, how tall].
  const TOP = {
    small: [[0.42, 0.03, 0.1], [0.46, 0.08, 0.17], [0.52, 0.12, 0.12], [0.56, 0.1, 0.04]],
    low: [[0.36, 0.02, 0.07], [0.45, 0.06, 0.1], [0.6, 0.08, 0.1], [0.72, 0.13, 0.09], [0.76, 0.1, 0.03]],
    long: [[0.26, 0.02, 0.06], [0.4, 0.05, 0.09], [0.6, 0.08, 0.11], [0.78, 0.18, 0.14], [0.84, 0.1, 0.04]],
  };
  const LOW = {
    small: [[0.66, 0.03, 0.09], [0.7, 0.08, 0.13], [0.77, 0.1, 0.08], [0.82, 0.08, 0.03]],
    long: [[0.46, 0.02, 0.07], [0.6, 0.06, 0.1], [0.76, 0.1, 0.11], [0.88, 0.16, 0.1], [0.92, 0.08, 0.03]],
  };
  const tetra = { deep: 0.13, belly: 0.14, wide: 0.075, peak: 0.36, stem: 0.045 };
  const live = { deep: 0.14, belly: 0.17, wide: 0.1, peak: 0.36, stem: 0.085, nose: 0.03 };
  const clear = '#dfeaf0';

  // Drops by, but can't be picked.
  Tank.VISITORS = {
    shark: {
      name: 'Shark', size: 4.4, shoal: 0, cruise: 1.9, dash: 1.9, wiggle: 0.6,
      shape: { deep: 0.1, belly: 0.085, wide: 0.075, peak: 0.36, stem: 0.022, nose: 0.012 }, tail: ['fork', 1.15, 1.5], scales: 0, iris: '#1a2024', eye: 0.42,
      fins: { top: [[0.4, 0.05, 0.08], [0.43, 0.12, 0.16], [0.47, 0.17, 0.17], [0.52, 0.1, 0.03]], bottom: [[0.76, 0.03, 0.03], [0.79, 0.06, 0.05], [0.83, 0.05, 0.01]] },
      colors: ['#4d6474', '#7d95a3', '#eef3f3', '#5b7282'],
    },
  };

  Tank.SPECIES = {
    goldfish: {
      name: 'Goldfish', latin: 'Carassius auratus', size: 1.5, level: [0.15, 0.85], shoal: 0.35, cruise: 0.72, dash: 2.7,
      variants: ['comet', 'sarasa', 'comet', 'common', 'shubunkin', 'fantail', 'ryukin', 'moor'],
      sizes: [1.75, 1.65, 1.4, 1.5, 1.6, 1.35, 1.45, 1.3],
    },
    betta: {
      name: 'Betta', latin: 'Betta splendens', size: 0.85, level: [0.5, 0.95], shoal: 0, cruise: 0.4, dash: 1.6, flutter: 1.8,
      shape: { deep: 0.115, belly: 0.125, wide: 0.075, peak: 0.34, stem: 0.075, nose: 0.02 }, iris: '#c9a24a',
      tail: ['veil', 1, 1],
      fins: { top: [[0.5, 0.08, 0.16], [0.56, 0.2, 0.38], [0.64, 0.36, 0.42], [0.72, 0.42, 0.25]], bottom: [[0.4, 0.04, 0.14], [0.52, 0.12, 0.3], [0.7, 0.22, 0.42], [0.88, 0.34, 0.5], [0.95, 0.24, 0.24]], pelvic: 0.34 },
      variants: [
        { colors: ['#4a0a1c', '#c4142c', '#a01028', ['#8c0f28', '#e01e34', '#f0404a']] },
        { colors: ['#0c1650', '#1c46c8', '#2a2a80', ['#141c70', '#2a62e8', '#48b8e8']] },
        { colors: ['#0a3a44', '#12959a', '#2c4a70', ['#0f5a68', '#1ab4a8', '#c8304a']] },
        { colors: ['#e8d8d0', '#fff2ea', '#ffe6e0', ['#ffeee8', '#ffd8e0', '#f08aa8']] },
      ],
      marks: [['line', '#7fd6ff', 0.4, 0.03, { u0: 0.3, u1: 0.95, soft: 1, a: 0.3 }]],
    },
    guppy: {
      name: 'Guppy', latin: 'Poecilia reticulata', size: 0.5, level: [0.5, 0.95], shoal: 0.5, cruise: 0.65, dash: 1.9, flutter: 1.5,
      shape: { deep: 0.09, belly: 0.12, wide: 0.07, peak: 0.34, stem: 0.06, nose: 0.03 }, tail: ['fan', 1, 1],
      fins: { top: [[0.5, 0.06, 0.12], [0.53, 0.2, 0.22], [0.57, 0.34, 0.16], [0.6, 0.24, 0.03]], bottom: [[0.6, 0.06, 0.08], [0.64, 0.12, 0.08], [0.68, 0.06, 0.02]] },
      variants: [
        { colors: ['#8a9a72', '#c8d0b8', '#f0eedc', ['#f0a040', '#f26a1c', '#d8280e']], marks: [['spot', '#e8541c', 0.68, 0.45, 0.16, 0.2], ['spot', '#1c2430', 0.5, 0.42, 0.04, 0.09], ['spot', '#38b8c8', 0.86, 0.5, 0.1, 0.2]] },
        { colors: ['#5a7a92', '#a8c0cc', '#eef0ea', ['#3a78c8', '#2450d0', '#141c60']], marks: [['spot', '#2440b8', 0.8, 0.5, 0.28, 0.5], ['spot', '#58d0e0', 0.55, 0.4, 0.12, 0.13]] },
        { colors: ['#a89a5a', '#e0d4a0', '#f8f0dc', ['#f8d848', '#f4c020', '#2a2418']], marks: [['spot', '#f0b010', 0.75, 0.5, 0.26, 0.4], ['spot', '#241c18', 0.52, 0.5, 0.05, 0.09]] },
      ],
    },
    neon: {
      name: 'Neon tetra', latin: 'Paracheirodon innesi', size: 0.5, level: [0.25, 0.65], shoal: 1, cruise: 0.75, dash: 2.2, shape: tetra, iris: '#5cc8e8', eye: 1.25,
      colors: ['#4a5a4a', '#aeb8b0', '#eef2f0', clear], tail: ['fork', 0.75, 0.8], fins: { top: TOP.small, bottom: LOW.small },
      marks: [['line', '#e01c20', 0.62, 0.17, { u0: 0.5, u1: 1.1, glow: 0.35 }], ['line', '#18c8f4', 0.38, 0.075, { u0: 0.05, u1: 0.84, glow: 0.8 }]],
    },
    cardinal: {
      name: 'Cardinal tetra', latin: 'Paracheirodon axelrodi', size: 0.55, level: [0.2, 0.6], shoal: 1, cruise: 0.75, dash: 2.2, shape: { ...tetra, deep: 0.125, belly: 0.13 }, iris: '#5cc8e8', eye: 1.25,
      colors: ['#4a3c34', '#c02424', '#f2e8e4', [clear, '#e8c8c4']], tail: ['fork', 0.75, 0.8], fins: { top: TOP.small, bottom: LOW.small },
      marks: [['line', '#e2181e', 0.64, 0.2, { u0: 0.08, u1: 1.1, glow: 0.4 }], ['line', '#20b8ff', 0.37, 0.075, { u0: 0.05, u1: 0.96, glow: 0.8 }]],
    },
    angelfish: {
      name: 'Angelfish', latin: 'Pterophyllum scalare', size: 1.05, level: [0.35, 0.8], shoal: 0.3, cruise: 0.42, dash: 1.8, tall: 0.6, wiggle: 0.45,
      shape: { deep: 0.4, belly: 0.4, wide: 0.075, peak: 0.52, stem: 0.085, blunt: 1.25 }, iris: '#e0492c', eye: 1.1,
      tail: ['streamer', 1.05, 1],
      fins: { top: [[0.42, 0.12, 0.16], [0.52, 0.32, 0.34], [0.66, 0.56, 0.62], [0.78, 0.4, 0.34], [0.88, 0.22, 0.12]], bottom: [[0.42, 0.14, 0.16], [0.52, 0.34, 0.38], [0.66, 0.58, 0.72], [0.78, 0.4, 0.36], [0.88, 0.22, 0.12]], pelvic: 0.62 },
      variants: [
        { colors: ['#a89a60', '#dfe4e4', '#f6f8f8', ['#c8ccc4', '#a8b4b8', '#dce6ea']], marks: [['bar', '#15181c', 0.13, 0.035], ['bar', '#15181c', 0.46, 0.05], ['bar', '#15181c', 0.8, 0.075], ['bar', '#4a4c50', 0.3, 0.012, { d1: 0.45 }], ['bar', '#4a4c50', 0.63, 0.014, { d1: 0.45 }]] },
        { colors: ['#f0a830', '#fff4e4', '#ffffff', ['#fff0d8', '#f8f4f0']], marks: [['blotch', '#f59a1c', 0.12, { d1: 0.55 }], ['blotch', '#16161a', 0.2]] },
      ],
    },
    molly: {
      name: 'Molly', latin: 'Poecilia sphenops', size: 0.85, level: [0.4, 0.9], shoal: 0.4, cruise: 0.6, dash: 2, shape: live, tail: ['round', 1, 1],
      fins: { top: [[0.36, 0.03, 0.12], [0.42, 0.1, 0.2], [0.55, 0.16, 0.18], [0.62, 0.12, 0.05]], bottom: LOW.small },
      variants: [
        { colors: ['#101014', '#1c1c22', '#26262c', '#17171b'], iris: '#6a6250' },
        { colors: ['#e8e4da', '#f8f6f0', '#ffffff', '#ecebe6'], marks: [['blotch', '#17171b', 0.16, { f: 2.6 }]] },
        { colors: ['#d88a1c', '#f8b43c', '#fde0a0', '#f8c060'] },
      ],
    },
    platy: {
      name: 'Platy', latin: 'Xiphophorus maculatus', size: 0.68, level: [0.3, 0.85], shoal: 0.4, cruise: 0.6, dash: 2, shape: { ...live, deep: 0.17, belly: 0.19 }, tail: ['round', 0.9, 1], fins: { top: TOP.small, bottom: LOW.small },
      variants: [
        { colors: ['#c8340c', '#f0541a', '#ff9a50', '#f0602a'] },
        { colors: ['#e0a020', '#f8c838', '#fff0b0', ['#f8d060', '#f8e0a0']], marks: [['spot', '#1a1a20', 0.99, 0.5, 0.08, 0.5]] },
        { colors: ['#3a5a80', '#7aa4c8', '#e8eef0', ['#a8c0d0', '#d0dce0']], marks: [['line', '#54c0e0', 0.45, 0.14, { u0: 0.3, soft: 1, a: 0.6 }]] },
      ],
    },
    swordtail: {
      name: 'Swordtail', latin: 'Xiphophorus hellerii', size: 0.95, level: [0.35, 0.9], shoal: 0.3, cruise: 0.7, dash: 2.4, shape: { ...live, deep: 0.12, belly: 0.135 }, tail: ['sword', 1, 1], fins: { top: TOP.low, bottom: LOW.small },
      variants: [
        { colors: ['#b82a10', '#ea4a1e', '#ff9468', ['#ea4a1e', '#f07838']], marks: [['line', '#a01c10', 0.5, 0.025, { u0: 0.12, soft: 1 }]] },
        { colors: ['#5a7a44', '#a0b87c', '#f0ecd0', ['#c8d088', '#f0c840']], marks: [['line', '#c03424', 0.48, 0.03, { u0: 0.1 }], ['line', '#58c8b0', 0.38, 0.05, { u0: 0.15, soft: 1 }]] },
      ],
    },
    danio: {
      name: 'Zebra danio', latin: 'Danio rerio', size: 0.6, level: [0.45, 0.95], shoal: 0.9, cruise: 1.15, dash: 3, shape: { deep: 0.085, belly: 0.105, wide: 0.065, peak: 0.36, stem: 0.045, nose: 0.02 },
      colors: ['#8a7c40', '#e8dca0', '#fbf8ea', ['#e8e2b8', '#dfe6e0']], tail: ['fork', 0.85, 0.75], fins: { top: [[0.54, 0.03, 0.08], [0.58, 0.08, 0.13], [0.65, 0.1, 0.06]], bottom: LOW.small },
      marks: [0.3, 0.44, 0.58, 0.72].map((d) => ['line', '#1c3a90', d, 0.042, { u0: 0.2, u1: 1.1 }]),
    },
    cory: {
      name: 'Bronze corydoras', latin: 'Corydoras aeneus', size: 0.78, level: [0, 0.1], bottom: true, shoal: 0.7, cruise: 0.45, dash: 1.7,
      shape: { deep: 0.19, belly: 0.1, wide: 0.115, peak: 0.34, stem: 0.06, nose: -0.045, blunt: 0.8 }, eyeY: 0.45, scales: 0.35,
      colors: ['#6a5a3a', '#b08a5c', '#f0d8bc', ['#c8a880', '#e0ccb0']], tail: ['fork', 0.75, 0.9],
      fins: { top: [[0.3, 0.04, 0.12], [0.34, 0.1, 0.2], [0.44, 0.13, 0.1], [0.5, 0.1, 0.03]], bottom: [[0.68, 0.04, 0.07], [0.74, 0.07, 0.06], [0.78, 0.04, 0.02]] },
      marks: [['line', '#3c5a48', 0.42, 0.13, { u0: 0.26, u1: 0.95, soft: 1, a: 0.75 }], ['spot', '#5cae84', 0.22, 0.5, 0.05, 0.14, { a: 0.7 }]], barbels: [[0.01, -0.02, 0.09], [0.02, -0.03, 0.07]],
    },
    cherrybarb: {
      name: 'Cherry barb', latin: 'Puntius titteya', size: 0.62, level: [0.15, 0.6], shoal: 0.6, cruise: 0.6, dash: 2, shape: { ...tetra, deep: 0.12 },
      tail: ['fork', 0.8, 0.8], fins: { top: TOP.small, bottom: LOW.small },
      variants: [
        { colors: ['#8a1c18', '#d02c28', '#f06a58', '#d83a34'], marks: [['line', '#4a1414', 0.45, 0.05, { u0: 0.02, soft: 1, a: 0.7 }]] },
        { colors: ['#8a6430', '#d8a860', '#f8e8cc', '#e8b088'], marks: [['line', '#3a2818', 0.45, 0.06, { u0: 0.02 }]] },
      ],
    },
    tigerbarb: {
      name: 'Tiger barb', latin: 'Puntigrus tetrazona', size: 0.8, level: [0.25, 0.7], shoal: 0.85, cruise: 0.9, dash: 2.8, shape: { deep: 0.2, belly: 0.2, wide: 0.095, peak: 0.42, stem: 0.07 },
      colors: ['#a86c20', '#ecc070', '#fbf0d8', ['#e8502c', '#f07848']], tail: ['fork', 0.85, 0.85], fins: { top: [[0.42, 0.02, 0.1], [0.46, 0.08, 0.2], [0.56, 0.12, 0.13], [0.62, 0.1, 0.03]], topColor: ['#17201c', '#17201c', '#e2421c'], bottom: LOW.small },
      marks: [['bar', '#14221c', 0.13, 0.04], ['bar', '#14221c', 0.36, 0.05], ['bar', '#14221c', 0.68, 0.05], ['bar', '#14221c', 0.96, 0.035]],
    },
    harlequin: {
      name: 'Harlequin rasbora', latin: 'Trigonostigma heteromorpha', size: 0.58, level: [0.4, 0.85], shoal: 1, cruise: 0.75, dash: 2.2, shape: { deep: 0.17, belly: 0.18, wide: 0.075, peak: 0.4, stem: 0.05 },
      colors: ['#a0602c', '#f08a50', '#fbd8c0', ['#f07038', '#f8b890']], tail: ['fork', 0.85, 0.85], fins: { top: TOP.small, bottom: LOW.small },
      marks: [['wedge', '#10182c', 0.44, 1.02]],
    },
    dwarfgourami: {
      name: 'Dwarf gourami', latin: 'Trichogaster lalius', size: 0.92, level: [0.5, 0.95], shoal: 0.2, cruise: 0.4, dash: 1.6, shape: { deep: 0.21, belly: 0.23, wide: 0.075, peak: 0.42, stem: 0.095 }, iris: '#e0502c',
      colors: ['#2c6a90', '#3ab4d0', '#58c4d8', ['#3a98b8', '#e06030', '#f08a40']], tail: ['round', 0.85, 1.1], fins: { top: TOP.long, bottom: LOW.long, threads: '#e87838' },
      marks: [...Array(11).keys()].map((i) => ['bar', '#d8381c', 0.24 + i * 0.075, 0.017, { slant: 0.09, soft: 1, wave: 1 }]),
    },
    pearlgourami: {
      name: 'Pearl gourami', latin: 'Trichopodus leerii', size: 1.15, level: [0.45, 0.9], shoal: 0.3, cruise: 0.42, dash: 1.7, shape: { deep: 0.17, belly: 0.2, wide: 0.075, peak: 0.42, stem: 0.08, nose: 0.02 }, iris: '#d87038',
      colors: ['#7a6448', '#b09a80', '#e08a4c', ['#b8a690', '#e0d6c8']], tail: ['fork', 0.7, 0.9], fins: { top: TOP.low, bottom: LOW.long, bottomColor: ['#d88048', '#ecc8a4'], threads: '#e88a4c' },
      marks: [['dots', '#f6f0ea', 34, 0.36, { u0: 0.12 }], ['line', '#2a201a', 0.47, 0.03, { u0: 0.02, u1: 0.95, wave: 1.4 }], ['spot', '#e0702c', 0.24, 0.88, 0.2, 0.18, { soft: 1 }]],
    },
    discus: {
      name: 'Discus', latin: 'Symphysodon aequifasciatus', size: 1.45, level: [0.35, 0.75], shoal: 0.5, cruise: 0.4, dash: 1.8, tall: 0.42, wiggle: 0.45, shape: { deep: 0.42, belly: 0.42, wide: 0.085, peak: 0.47, stem: 0.1, blunt: 0.85 }, iris: '#e0301c', eye: 0.95,
      tail: ['round', 0.75, 1.15], fins: { top: [[0.2, 0.02, 0.05], [0.4, 0.06, 0.1], [0.65, 0.12, 0.13], [0.86, 0.2, 0.14], [0.96, 0.08, 0.05]], bottom: [[0.36, 0.02, 0.06], [0.55, 0.08, 0.11], [0.75, 0.14, 0.13], [0.9, 0.18, 0.12], [0.96, 0.08, 0.05]] },
      variants: [
        { colors: ['#2a80a8', '#38a8c8', '#58bcd0', ['#2a88b0', '#48c0d8', '#c85c30']], marks: [['worms', '#c8522c', 15]] },
        { colors: ['#e0602c', '#f0803c', '#f8b070', ['#e86c30', '#f4a868', '#f8e8d8']], marks: [['worms', '#fbe6d0', 17]] },
        { colors: ['#7a5228', '#b8803c', '#d8a860', ['#8a6030', '#3c98b0', '#b84c28']], marks: [...[0.12, 0.26, 0.4, 0.54, 0.68, 0.82, 0.95].map((u) => ['bar', '#4a2c18', u, 0.03, { soft: 1, a: 0.7 }]), ['line', '#38a8c0', 0.12, 0.05, { wave: 1.5, a: 0.8 }], ['line', '#38a8c0', 0.86, 0.04, { wave: 1.5, a: 0.8 }]] },
      ],
    },
    oscar: {
      name: 'Oscar', latin: 'Astronotus ocellatus', size: 2, level: [0.2, 0.6], shoal: 0.1, cruise: 0.5, dash: 2.3, wiggle: 0.8, shape: { deep: 0.21, belly: 0.22, wide: 0.12, peak: 0.4, stem: 0.115, nose: 0.01, blunt: 0.7 }, iris: '#d8401c', eye: 0.85, lips: 1.6,
      colors: ['#1c211e', '#2c332e', '#3e423a', ['#262c28', '#1e2320']], tail: ['round', 0.9, 1.35], fins: { top: TOP.long, bottom: [[0.6, 0.03, 0.07], [0.72, 0.1, 0.13], [0.86, 0.2, 0.15], [0.92, 0.1, 0.04]] },
      marks: [['blotch', '#e8541c', 0.13, { u0: 0.22, d0: 0.25, f: 1.7 }], ['spot', '#f06a1c', 0.955, 0.4, 0.045, 0.23], ['spot', '#0c0e0c', 0.955, 0.4, 0.028, 0.14]],
    },
    ram: {
      name: 'German blue ram', latin: 'Mikrogeophagus ramirezi', size: 0.78, level: [0.08, 0.4], shoal: 0.3, cruise: 0.45, dash: 1.7, shape: { deep: 0.2, belly: 0.19, wide: 0.085, peak: 0.36, stem: 0.09, blunt: 0.8 }, iris: '#e8402c', eye: 1.15,
      colors: ['#a8a040', '#e8c848', '#e890a0', ['#e8b050', '#68b8d8', '#e87850']], tail: ['round', 0.9, 1.1],
      fins: { top: [[0.24, 0.02, 0.16], [0.3, 0.06, 0.26], [0.4, 0.09, 0.15], [0.65, 0.12, 0.15], [0.8, 0.2, 0.14], [0.86, 0.1, 0.04]], bottom: LOW.small },
      marks: [['line', '#40a0e0', 0.45, 0.5, { u0: 0.42, u1: 1.1, soft: 1, a: 0.45 }], ['bar', '#141820', 0.13, 0.025], ['spot', '#141c30', 0.46, 0.36, 0.07, 0.17], ['dots', '#58c8f8', 26, 0.3, { u0: 0.3, glow: 0.25 }]],
    },
    blackskirt: {
      name: 'Black skirt tetra', latin: 'Gymnocorymbus ternetzi', size: 0.7, level: [0.3, 0.7], shoal: 0.85, cruise: 0.7, dash: 2.1, shape: { deep: 0.21, belly: 0.25, wide: 0.075, peak: 0.4, stem: 0.055 },
      colors: ['#5a6068', '#c0c8cc', '#e4e8ea', ['#2c2e34', '#1c1d22']], tail: ['fork', 0.8, 0.8], tailColor: ['#8a9096', clear], fins: { top: TOP.small, bottom: [[0.5, 0.05, 0.14], [0.6, 0.12, 0.22], [0.78, 0.14, 0.14], [0.94, 0.08, 0.05]] },
      marks: [['spot', '#1c1d22', 0.86, 0.5, 0.34, 0.75, { soft: 1 }], ['bar', '#1c1d22', 0.24, 0.022, { d1: 0.75 }], ['bar', '#1c1d22', 0.42, 0.028, { d1: 0.75 }]],
    },
    rummynose: {
      name: 'Rummy-nose tetra', latin: 'Petitella bleheri', size: 0.58, level: [0.3, 0.65], shoal: 1, cruise: 0.95, dash: 2.4, shape: { ...tetra, deep: 0.115, belly: 0.12 }, iris: '#e8482c',
      colors: ['#7a8a68', '#c8d0c4', '#f0f4f2', clear], tail: ['fork', 0.85, 0.85], tailColor: ['#f4f4f4', '#17191c', '#f4f4f4'], fins: { top: TOP.small, bottom: LOW.small },
      marks: [['spot', '#dc1c18', 0.06, 0.5, 0.2, 1.2, { glow: 0.25 }], ['line', '#1c2024', 0.5, 0.05, { u0: 0.8, u1: 1.1 }]],
    },
    pleco: {
      name: 'Bristlenose pleco', latin: 'Ancistrus cirrhosus', size: 1.15, level: [0, 0.05], bottom: true, lazy: true, shoal: 0, cruise: 0.32, dash: 1.4, shape: { deep: 0.13, belly: 0.05, wide: 0.17, peak: 0.27, stem: 0.05, nose: -0.03, blunt: 0.6 }, scales: 0.25, eyeY: 0.72, eye: 0.7, eyeU: 0.17, rough: 0.8,
      colors: ['#3a3226', '#4a4030', '#8a7c62', ['#4a4030', '#3a3226']], tail: ['truncate', 1.1, 1.15], fins: { top: [[0.32, 0.04, 0.16], [0.4, 0.12, 0.27], [0.54, 0.17, 0.2], [0.6, 0.12, 0.05]], bottom: [[0.72, 0.03, 0.04], [0.76, 0.05, 0.03]], pectoral: 2.1 },
      marks: [['dots', '#b8aa80', 24, 0.3, { a: 0.8 }]], barbels: [[0.02, 0.06, 0.09, 1], [0.03, 0.09, 0.08, 1], [0.05, 0.05, 0.1, 1], [0.08, 0.1, 0.07, 1]],
    },
    clownloach: {
      name: 'Clown loach', latin: 'Chromobotia macracanthus', size: 1.45, level: [0, 0.22], bottom: true, shoal: 0.75, cruise: 0.6, dash: 2.2, wave: 5, shape: { deep: 0.125, belly: 0.115, wide: 0.085, peak: 0.36, stem: 0.06, nose: -0.045 }, scales: 0,
      colors: ['#d8701c', '#f89a30', '#fcd08c', ['#e0301c', '#e8502c']], tail: ['fork', 0.8, 0.9], fins: { top: TOP.small, topColor: ['#1a1a1c', '#e8a050'], bottom: LOW.small },
      marks: [['bar', '#121214', 0.13, 0.055, { slant: 0.05 }], ['bar', '#121214', 0.4, 0.085, { slant: 0.05 }], ['bar', '#121214', 0.8, 0.1, { slant: -0.04 }]], barbels: [[0.0, -0.03, 0.07], [0.015, -0.04, 0.06]],
    },
    kuhli: {
      name: 'Kuhli loach', latin: 'Pangio kuhlii', size: 1.3, level: [0, 0.05], bottom: true, shoal: 0.4, cruise: 0.42, dash: 1.7, wave: 11, wiggle: 0.95, shape: { deep: 0.042, belly: 0.042, wide: 0.034, peak: 0.25, stem: 0.03, nose: -0.012, blunt: 0.6 }, scales: 0, eye: 0.42, eyeU: 0.04, lips: 0.5,
      colors: ['#c8804c', '#f0b080', '#fbdcc4', clear], tail: ['round', 0.3, 0.42], fins: { top: [[0.66, 0.02, 0.025], [0.69, 0.03, 0.03], [0.72, 0.02, 0.01]], bottom: [[0.78, 0.02, 0.02], [0.81, 0.03, 0.02], [0.83, 0.02, 0.01]], small: 0.4 },
      marks: [...Array(12).keys()].map((i) => ['bar', '#2c1810', 0.06 + i * 0.083, 0.025, { d1: 0.78 }]), barbels: [[0.0, -0.01, 0.035], [0.01, -0.015, 0.03]],
    },
    rainbow: {
      name: 'Boeseman’s rainbowfish', latin: 'Melanotaenia boesemani', size: 1.1, level: [0.35, 0.85], shoal: 0.8, cruise: 0.95, dash: 2.8, shape: { deep: 0.19, belly: 0.2, wide: 0.08, peak: 0.44, stem: 0.06, nose: 0.01, blunt: 1.2 }, iris: '#e8d8b0',
      colors: ['#46587e', '#6a86b4', '#b4c0d4', ['#f0982c', '#f8c860']], tail: ['fork', 0.7, 0.8], fins: { top: [[0.4, 0.04, 0.1], [0.5, 0.08, 0.1], [0.7, 0.1, 0.09], [0.84, 0.12, 0.05]], bottom: LOW.long },
      marks: [['fade', '#f09020', 0.42, 0.62]],
    },
  };
})();
