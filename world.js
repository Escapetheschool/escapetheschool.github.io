// Procedural 3D World & Grand St. Paul Indore Architecture
window.World = (() => {
  const floorY = [0, 5.4];
  const walls = [];
  const exits = [];
  const fans = [];
  const cameras = [];
  const interactables = [];

  function makeTex(w, h, drawFn, rx = 1, ry = 1) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    drawFn(cv.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  const texTile = makeTex(128, 128, (c, w, h) => {
    c.fillStyle = '#83887e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#757a70'; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2);
    c.strokeStyle = '#62675e'; c.lineWidth = 2; c.strokeRect(0, 0, w, h);
  }, 32, 32);

  const texCream = makeTex(128, 128, (c, w, h) => {
    c.fillStyle = '#d8cba9'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      c.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(100,80,50,0.05)';
      c.fillRect(Math.random() * w, Math.random() * h, 4, 4);
    }
  }, 4, 2);

  const texRust = makeTex(128, 128, (c, w, h) => {
    c.fillStyle = '#914d3d'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,0,0,0.14)'; c.lineWidth = 2;
    for (let y = 0; y < h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  }, 4, 2);

  const texGrass = makeTex(128, 128, (c, w, h) => {
    c.fillStyle = '#315943'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) {
      c.fillStyle = Math.random() > 0.5 ? '#3b6b50' : '#274936';
      c.fillRect(Math.random() * w, Math.random() * h, 3, 6);
    }
  }, 26, 26);

  const texWood = makeTex(128, 128, (c, w, h) => {
    c.fillStyle = '#684631'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(30,15,5,0.22)'; c.lineWidth = 2;
    for (let y = 0; y < h; y += 10) {
      c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + 3, w * 0.7, y - 3, w, y); c.stroke();
    }
  }, 1, 1);

  const texBoard = makeTex(256, 128, (c, w, h) => {
    c.fillStyle = '#183e38'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.6)'; c.font = 'bold 16px monospace'; c.fillText('ST. PAUL INDORE', 20, 38);
    c.font = '12px monospace'; c.fillText('1. HACK COMPUTER LAB', 20, 70); c.fillText('2. CRACK PRINCIPAL SAFE', 20, 98);
  }, 1, 1);

  const M = {
    cream: new THREE.MeshStandardMaterial({ map: texCream, roughness: 0.86 }),
    lime: new THREE.MeshStandardMaterial({ color: 0xbac5a2, roughness: 0.85 }),
    rust: new THREE.MeshStandardMaterial({ map: texRust, roughness: 0.72 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x222421, metalness: 0.72, roughness: 0.4 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe8e3d6, roughness: 0.7 }),
    tile: new THREE.MeshStandardMaterial({ map: texTile, roughness: 0.28, metalness: 0.08 }),
    wood: new THREE.MeshStandardMaterial({ map: texWood, roughness: 0.56 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x242622, roughness: 0.78 }),
    green: new THREE.MeshStandardMaterial({ map: texGrass, roughness: 0.85 }),
    board: new THREE.MeshStandardMaterial({ map: texBoard, roughness: 0.9 }),
    red: new THREE.MeshStandardMaterial({ color: 0x7e1f25, roughness: 0.75 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x89adac, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.6 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc2a05a, metalness: 0.68, roughness: 0.3 }),
    beaconLock: new THREE.MeshBasicMaterial({ color: 0xff4b4b, transparent: true, opacity: 0.32, side: THREE.DoubleSide }),
    beaconOpen: new THREE.MeshBasicMaterial({ color: 0x5be4a1, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
  };

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);

  function build(scene) {
    function box(w, h, d, mat, x, y, z, cast = true, receive = true, parent = scene) {
      const o = new THREE.Mesh(boxGeo, mat);
      o.scale.set(w, h, d);
      o.position.set(x, y, z);
      o.castShadow = cast;
      o.receiveShadow = receive;
      parent.add(o);
      return o;
    }

    function cyl(rt, rb, h, mat, x, y, z, n = 12, parent = scene) {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, n), mat);
      o.position.set(x, y, z);
      o.castShadow = true;
      o.receiveShadow = true;
      parent.add(o);
      return o;
    }

    function floorRect(w, d, x, z, y, mat = M.tile) {
      box(w, 0.18, d, mat, x, y - 0.09, z, false, true);
    }

    function wallSeg(x1, z1, x2, z2, y = 2.5, h = 5, mat = M.cream, thick = 0.34, collide = true) {
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      const o = box(thick, h, len, mat, (x1 + x2) / 2, y, (z1 + z2) / 2);
      o.rotation.y = Math.atan2(dx, dz);
      if (collide) {
        walls.push({
          x: (x1 + x2) / 2, z: (z1 + z2) / 2,
          w: Math.abs(dx) < 0.01 ? thick : len,
          d: Math.abs(dx) < 0.01 ? len : thick,
          level: Math.round((y - h / 2) / 5.4)
        });
      }
      return o;
    }

    function diamondFloor(y, mat, hasAtriumHole) {
      const sh = new THREE.Shape();
      sh.moveTo(-42, -42); sh.lineTo(42, -42); sh.lineTo(42, 42); sh.lineTo(-42, 42); sh.closePath();
      if (hasAtriumHole) {
        const hole = new THREE.Path();
        hole.moveTo(0, -15.5); hole.lineTo(15.5, 0); hole.lineTo(0, 15.5); hole.lineTo(-15.5, 0); hole.closePath();
        sh.holes.push(hole);
      }
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }

    function latticeBand(x1, z1, x2, z2, y, segments = 32) {
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), theta = Math.atan2(dx, dz);
      const g = new THREE.Group();
      g.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
      g.rotation.y = theta;
      scene.add(g);
      box(len, 0.72, 0.16, M.rust, 0, 0, 0, false, true, g);
      box(len, 0.1, 0.3, M.gold, 0, -0.38, 0, false, true, g);
      box(len, 0.1, 0.3, M.white, 0, 0.38, 0, false, true, g);
      for (let i = 0; i < segments; i++) {
        const x = -len / 2 + (i + 0.5) * len / segments;
        box(len / segments * 0.78, 0.08, 0.08, M.white, x, 0, 0, false, true, g).rotation.z = 0.73;
        box(len / segments * 0.78, 0.08, 0.08, M.white, x, 0, 0, false, true, g).rotation.z = -0.73;
        box(0.06, 0.62, 0.1, M.white, x, 0, 0.025, false, true, g);
      }
    }

    // Grand 3-Tier Jail-Style Caged Central Atrium (R = 15.5m, Height = 16m)
    // Open archways on Ground Floor so player starts INSIDE the cage and can walk in & out!
    function buildGrandCagedAtrium() {
      const R = 15.5;
      const p = [[0, -R], [R, 0], [0, R], [-R, 0], [0, -R]];
      for (let i = 0; i < 4; i++) {
        const [x1, z1] = p[i], [x2, z2] = p[i + 1];
        const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz), theta = Math.atan2(dx, dz);
        const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;

        // Ground floor: Left & Right jail segments with a wide 4.4m open archway in the center!
        for (const seg of [[0, 0.38], [0.62, 1.0]]) {
          const sx1 = x1 + dx * seg[0], sz1 = z1 + dz * seg[0];
          const sx2 = x1 + dx * seg[1], sz2 = z1 + dz * seg[1];
          const sdx = sx2 - sx1, sdz = sz2 - sz1, sL = Math.hypot(sdx, sdz);
          // Dado wall + collision
          wallSeg(sx1, sz1, sx2, sz2, 0.7, 1.4, M.rust, 0.28, true);
          // Tall jail bars from dado to 1st floor soffit
          const nBars = Math.ceil(sL / 0.36);
          const geo = new THREE.BoxGeometry(0.07, 3.8, 0.07);
          const im = new THREE.InstancedMesh(geo, M.iron, nBars + 1), o = new THREE.Object3D();
          for (let j = 0; j <= nBars; j++) {
            const t = j / nBars;
            o.position.set(sx1 + sdx * t, 3.3, sz1 + sdz * t);
            o.updateMatrix();
            im.setMatrixAt(j, o.matrix);
          }
          im.castShadow = true;
          scene.add(im);
        }
        // Archway header beam
        box(L * 0.28, 1.1, 0.32, M.rust, mx, 4.7, mz, true, true).rotation.y = theta;

        // Tier 1 (y = 5.4m): Gallery soffit, lattice band, and towering jail cage
        box(L, 0.38, 0.8, M.rust, mx, 5.32, mz, false, true).rotation.y = theta;
        latticeBand(x1, z1, x2, z2, 5.95, Math.floor(L / 0.5));
        const nUpper = Math.ceil(L / 0.38);
        const cageGeo = new THREE.BoxGeometry(0.075, 4.2, 0.075);
        const cageBars = new THREE.InstancedMesh(cageGeo, M.iron, nUpper + 1), o2 = new THREE.Object3D();
        for (let j = 0; j <= nUpper; j++) {
          const t = j / nUpper;
          o2.position.set(x1 + dx * t, 8.3, z1 + dz * t);
          o2.updateMatrix();
          cageBars.setMatrixAt(j, o2.matrix);
        }
        cageBars.castShadow = true;
        scene.add(cageBars);

        // Tier 2 (y = 10.6m): Upper ornamental balcony & top jail grille
        box(L, 0.34, 0.75, M.rust, mx, 10.55, mz, false, true).rotation.y = theta;
        latticeBand(x1, z1, x2, z2, 11.15, Math.floor(L / 0.52));
        const topBars = new THREE.InstancedMesh(cageGeo, M.iron, nUpper + 1);
        for (let j = 0; j <= nUpper; j++) {
          const t = j / nUpper;
          o2.position.set(x1 + dx * t, 13.5, z1 + dz * t);
          o2.updateMatrix();
          topBars.setMatrixAt(j, o2.matrix);
        }
        topBars.castShadow = true;
        scene.add(topBars);

        // Towering support piers
        for (let j = 0; j <= 4; j++) {
          const t = j / 4, px = x1 + dx * t, pz = z1 + dz * t;
          cyl(0.22, 0.28, 15.8, M.rust, px, 7.9, pz, 12);
          cyl(0.32, 0.36, 0.24, M.gold, px, 5.3, pz, 12);
          cyl(0.32, 0.36, 0.24, M.gold, px, 10.5, pz, 12);
        }
      }

      // Luminous Skylight Monitor Roof at y = 16.0m
      const skyMat = new THREE.MeshStandardMaterial({ color: 0xd4f0ef, roughness: 0.2, metalness: 0.05, transparent: true, opacity: 0.26, side: THREE.DoubleSide });
      const skylight = new THREE.Mesh(new THREE.PlaneGeometry(84, 84), skyMat);
      skylight.rotation.x = -Math.PI / 2; skylight.position.y = 16.0; scene.add(skylight);
      for (let q = -40; q <= 40; q += 6) {
        box(0.14, 0.16, 84, M.white, q, 15.9, 0, false);
        box(84, 0.16, 0.14, M.white, 0, 15.9, q, false);
      }
    }

    function addClassroom(cx, cz, level, name, type = 'class') {
      const y = floorY[level], sx = 10, sz = 9;
      floorRect(sx, sz, cx, cz, y, M.lime);
      const south = cz + sz / 2, north = cz - sz / 2;
      wallSeg(cx - sx / 2, north, cx + sx / 2, north, y + 2.45, 4.9, M.cream);
      wallSeg(cx - sx / 2, south, cx - 1.1, south, y + 2.45, 4.9, M.cream);
      wallSeg(cx + 1.1, south, cx + sx / 2, south, y + 2.45, 4.9, M.cream);
      wallSeg(cx - sx / 2, north, cx - sx / 2, south, y + 2.45, 4.9, M.cream);
      wallSeg(cx + sx / 2, north, cx + sx / 2, south, y + 2.45, 4.9, M.cream);
      box(3.4, 1.5, 0.1, M.board, cx, y + 2.5, north + 0.22, false);
      box(3.6, 0.08, 0.16, M.wood, cx, y + 1.72, north + 0.26);

      if (type === 'class' || type === 'lab' || type === 'computer') {
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
          const x = cx - 2.8 + c * 2.5, z = cz - 1.4 + r * 2.2;
          box(1.5, 0.12, 0.72, M.wood, x, y + 0.82, z);
          for (const a of [-0.65, 0.65]) for (const b of [-0.27, 0.27]) box(0.08, 0.78, 0.08, M.dark, x + a, y + 0.39, z + b, false);
          box(1.15, 0.1, 0.48, M.rust, x, y + 0.49, z + 0.95);
          if (type === 'computer') box(0.5, 0.36, 0.08, M.dark, x, y + 1.06, z - 0.18);
        }
      }
      if (type === 'office') {
        box(2.2, 0.12, 1.1, M.wood, cx, y + 0.82, cz - 1);
        for (let i = 0; i < 3; i++) box(1.2, 0.62, 0.55, M.green, cx - 2.8 + i * 2.5, y + 0.35, cz + 2);
      }
      if (type === 'library') {
        for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
          const x = cx - 3.2 + i * 2.1, z = cz - 2 + r * 4;
          box(0.25, 2.4, 0.45, M.wood, x, y + 1.2, z);
          for (let j = 0; j < 5; j++) box(0.38, 0.27, 0.4, [M.red, M.green, M.gold, M.rust][j % 4], x, y + 0.35 + j * 0.38, z - 0.3, false);
        }
      }

      const fanGroup = new THREE.Group();
      fanGroup.position.set(cx, y + 4.58, cz);
      cyl(0.09, 0.12, 0.16, M.dark, 0, 0.08, 0, 8, fanGroup);
      for (let a = 0; a < 3; a++) box(1.3, 0.03, 0.18, M.iron, 0, 0, 0, false, false, fanGroup).rotation.y = a * Math.PI / 1.5;
      scene.add(fanGroup);
      fans.push(fanGroup);
    }

    function addLocker(x, z, level) {
      const y = floorY[level];
      box(0.95, 2.15, 0.75, M.iron, x, y + 1.08, z);
      box(0.85, 1.95, 0.05, M.dark, x, y + 1.08, z + 0.39);
      walls.push({ x, z, w: 0.95, d: 0.75, level });
      interactables.push({ type: 'locker', x, z: z + 0.95, level, label: '[E] HIDE IN LOCKER' });
    }

    function addCamera(x, z, level, baseAngle) {
      const y = floorY[level] + 4.2;
      const g = new THREE.Group(); g.position.set(x, y, z);
      box(0.25, 0.2, 0.45, M.dark, 0, 0, 0, false, false, g);
      const coneGeo = new THREE.ConeGeometry(2.8, 9, 12, 1, true);
      coneGeo.translate(0, -4.5, 0); coneGeo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ color: 0xff3322, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false });
      const cone = new THREE.Mesh(coneGeo, mat); cone.rotation.x = 0.45; g.add(cone);
      scene.add(g);
      cameras.push({ group: g, x, z, level, baseAngle, phase: Math.random() * 6, mat });
    }

    function addTerminal(x, z, level, type, label) {
      const y = floorY[level];
      const g = new THREE.Group(); g.position.set(x, y + 1.1, z);
      box(0.7, 0.9, 0.5, M.dark, 0, -0.45, 0, true, true, g);
      const screenMat = new THREE.MeshBasicMaterial({ color: type === 'breaker' ? 0x38bdf8 : 0xfacc15 });
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), screenMat);
      orb.position.set(0, 0.38, 0); g.add(orb);
      scene.add(g);
      interactables.push({ type, x, z, level, label, orb, done: false });
    }

    function stair(x) {
      for (let i = 0; i < 18; i++) {
        const t = (i + 0.5) / 18;
        box(3.4, 0.18, 0.62, M.rust, x, t * 5.4 - 0.05, -4.5 + t * 10.5);
        box(3.4, 0.1, 0.6, M.white, x, t * 5.4 + 0.07, -4.5 + t * 10.5, false);
      }
      box(4.2, 0.22, 2.8, M.tile, x, 0, -5.8);
      box(4.2, 0.22, 2.8, M.tile, x, 5.3, 6.8);
    }

    // Build Campus
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), M.green);
    yard.rotation.x = -Math.PI / 2; yard.position.y = -0.22; yard.receiveShadow = true; scene.add(yard);
    for (const x of [-58, 58]) wallSeg(x, -58, x, 58, -0.2, 3.2, M.cream, 0.6, false);
    for (const z of [-58, 58]) { wallSeg(-58, z, -4.5, z, -0.2, 3.2, M.cream, 0.6, false); wallSeg(4.5, z, 58, z, -0.2, 3.2, M.cream, 0.6, false); }
    for (const [x, z, n] of [[0, 58, 'MAIN GATE'], [-58, 0, 'SIDE GATE'], [0, -58, 'CANTEEN EXIT']]) {
      const gate = box(4.6, 0.16, 0.22, M.gold, x, 2.3, z);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.8, 14, 16, 1, true), M.beaconLock);
      beam.position.set(x, 7, z); scene.add(beam);
      exits.push({ x, z, name: n, mesh: gate, beam, reached: false });
    }

    for (let level = 0; level < 2; level++) {
      const y = floorY[level];
      diamondFloor(y, M.tile, level === 1);
      for (const z of [-42, 42]) {
        wallSeg(-42, z, -4.5, z, y + 2.45, 4.9, M.cream);
        wallSeg(4.5, z, 42, z, y + 2.45, 4.9, M.cream);
        for (let x = -38; x <= 38; x += 5) box(1.5, 2.0, 0.12, M.glass, x, y + 2.55, z);
      }
      for (const x of [-42, 42]) {
        wallSeg(x, -42, x, -5, y + 2.45, 4.9, M.cream);
        wallSeg(x, 5, x, 42, y + 2.45, 4.9, M.cream);
      }
      for (const z of [-31, 31]) {
        [[-30, 'IX-E', 'class'], [-16, 'STAFF', 'office'], [16, 'LIBRARY', 'library'], [30, 'LAB', 'lab']].forEach(a => addClassroom(a[0], z, level, a[1], a[2]));
      }
    }

    addClassroom(-30, 0, 0, 'COMPUTER LAB', 'computer');
    addClassroom(30, 0, 0, 'SCIENCE LAB', 'lab');
    addClassroom(-30, -24, 1, 'PRINCIPAL', 'office');
    addClassroom(30, 0, 1, 'STAFF ROOM', 'office');

    buildGrandCagedAtrium();
    stair(-20);
    stair(20);

    // Interactive Terminals, Lockers & Security Cameras
    addTerminal(-30, -1.5, 0, 'breaker', '[E] HACK SECURITY BREAKER');
    addTerminal(-30, -25.5, 1, 'safe', '[E] CRACK PRINCIPAL SAFE');
    addLocker(-16, -18, 0); addLocker(16, 18, 0); addLocker(-16, 18, 1); addLocker(16, -18, 1);
    addCamera(0, -18, 0, 0); addCamera(0, 18, 0, Math.PI); addCamera(-18, 0, 1, Math.PI / 2);

    return { floorY, walls, exits, fans, cameras, interactables, M };
  }

  return { build };
})();
