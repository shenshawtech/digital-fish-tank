// What's in the tank besides fish. Each part is a layer that can be rebuilt on its own.
(() => {
  Tank.DECOR_DEFAULTS = {
    border: 'black',
    floor: 'sand', rocks: 'stone', glass: 'cobalt', driftwood: true, bonsai: false,
    tallGrass: 2, greenStems: 2, redStems: 2, broadLeaves: 2, carpet: 2,
    castle: false, chest: false, urns: false, bubbles: true,
  };
  const LAYERS = {
    border: [['border'], (g, c) => Tank.setBorder(c.border)], // around the screen, not in the scene
    floor: [['floor'], (g, c) => Tank.buildFloor(g, c.floor)],
    rocks: [['rocks', 'glass'], (g, c) => Tank.buildRocks(g, c.rocks, c.glass)],
    driftwood: [['driftwood'], (g) => Tank.buildDriftwood(g)],
    bonsai: [['bonsai'], (g) => Tank.buildBonsai(g)],
    tallGrass: [['tallGrass'], (g, c) => Tank.buildTallGrass(g, c.tallGrass)],
    greenStems: [['greenStems'], (g, c) => Tank.buildGreenStems(g, c.greenStems)],
    redStems: [['redStems'], (g, c) => Tank.buildRedStems(g, c.redStems)],
    // These also grow on the driftwood, so they follow it.
    broadLeaves: [['broadLeaves', 'driftwood'], (g, c) => Tank.buildBroadLeaves(g, c.broadLeaves, Tank.perches)],
    carpet: [['carpet'], (g, c) => Tank.buildCarpet(g, c.carpet)],
    castle: [['castle'], (g) => Tank.ORNAMENTS.castle(g)],
    chest: [['chest'], (g) => Tank.ORNAMENTS.chest(g)],
    urns: [['urns'], (g) => Tank.ORNAMENTS.urns(g)],
    bubbles: [['bubbles'], (g) => Tank.buildBubbles(g)],
  };

  Tank.buildDecor = (scene) => {
    const groups = {}, now = {};
    const set = (change) => {
      const next = { ...Tank.DECOR_DEFAULTS, ...now, ...change };
      for (const [name, [keys, build]] of Object.entries(LAYERS)) {
        if (keys.every((k) => k in now && now[k] === next[k])) continue;
        const old = groups[name];
        if (old) {
          scene.remove(old);
          old.traverse((o) => {
            o.geometry?.dispose();
            if (o.isInstancedMesh) o.dispose();
            if (o.material && o.material !== Tank.stoneMaterial) { o.material.map?.dispose(); o.material.dispose(); }
          });
        }
        const g = (groups[name] = new THREE.Group());
        if (next[keys[0]]) build(g, next);
        scene.add(g);
        if (name === 'driftwood') Tank.perches = g.userData.perches || [];
      }
      Object.assign(now, next);
      Tank.obstacles = Object.values(groups).flatMap((g) => g.userData.obstacles || []);
    };
    return { set, now };
  };
})();
