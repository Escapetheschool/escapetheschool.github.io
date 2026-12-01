// Main Game Loop, Articulated NPCs, Physics & Logic Puzzles
(() => {
'use strict';

const canvas = document.querySelector('#c');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8faab8);
scene.fog = new THREE.FogExp2(0x8faab8, 0.0062);

const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 240);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

scene.add(new THREE.HemisphereLight(0xeef6ff, 0x6b5c4c, 0.88));
const sun = new THREE.DirectionalLight(0xfff0d4, 1.45);
sun.position.set(-34, 54, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -65; sun.shadow.camera.right = 65;
sun.shadow.camera.top = 65; sun.shadow.camera.bottom = -65;
sun.shadow.bias = -0.0005;
scene.add(sun);

for (const [lx, lz] of [[0, 0], [-22, 0], [22, 0], [0, -22], [0, 22]]) {
  const pl = new THREE.PointLight(0xffe6b3, 0.42, 34);
  pl.position.set(lx, 4.8, lz);
  scene.add(pl);
}

const { floorY, walls, exits, fans, cameras, interactables, M } = World.build(scene);
const enemies = [];
let active = false, pausedForPuzzle = false, clock = new THREE.Clock(), yaw = 0, pitch = 0, keys = {};
let sprintTouch = false, sneakTouch = false, joy = { x: 0, y: 0 };
let player = { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, onGround: true, level: 0, bob: 0, stamina: 100, hiding: null };
let tasks = { breaker: false, safe: false };
let closeCalls = 0, started = 0, lastDanger = 0, nearInteract = null;

// ==========================================
// ARTICULATED MULTI-JOINTED 3D HUMANOID
// ==========================================
function createArticulatedNPC(kind, name) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skin = new THREE.MeshStandardMaterial({ color: 0xb67c5a, roughness: 0.68 });
  const shirt = new THREE.MeshStandardMaterial({
    color: kind === 'father' ? 0x2e282e : kind === 'sister' ? 0x161a26 : kind === 'discipline' ? 0x4b3d30 : 0xf0ead6,
    roughness: 0.78
  });
  const pants = kind === 'student' ? new THREE.MeshStandardMaterial({ color: 0x25364a, roughness: 0.8 }) : shirt;
  const hair = new THREE.MeshStandardMaterial({ color: 0x221914, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a18, roughness: 0.6 });

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  function part(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(boxGeo, mat);
    m.scale.set(w, h, d); m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // Torso & Pelvis
  const torso = new THREE.Group(); torso.position.set(0, 0.92, 0); body.add(torso);
  part(0.5, 0.64, 0.28, shirt, 0, 0.32, 0, torso);
  part(0.44, 0.2, 0.26, pants, 0, -0.04, 0, torso);

  // Head & Neck
  const headGroup = new THREE.Group(); headGroup.position.set(0, 0.68, 0); torso.add(headGroup);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), skin);
  head.position.set(0, 0.16, 0); head.castShadow = true; headGroup.add(head);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.14, 14), hair);
  cap.position.set(0, 0.28, 0); headGroup.add(cap);

  if (kind === 'father') {
    part(0.11, 0.45, 0.04, M.white, 0, 0.34, 0.15, torso);
  } else if (kind === 'sister') {
    const veil = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.72), M.white);
    veil.position.set(0, 0.18, -0.02); headGroup.add(veil);
  } else if (kind === 'student') {
    part(0.08, 0.32, 0.04, M.red, 0, 0.35, 0.15, torso);
  }

  // Articulated Arms (Shoulder -> Upper Arm -> Elbow -> Forearm)
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.31, 0.56, 0);
    torso.add(shoulder);
    part(0.14, 0.28, 0.14, shirt, 0, -0.14, 0, shoulder);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);
    part(0.12, 0.26, 0.12, skin, 0, -0.13, 0, elbow);
    arms.push({ shoulder, elbow });
  }

  // Articulated Legs (Hip -> Thigh -> Knee -> Shin + Shoe)
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.13, 0.88, 0);
    body.add(hip);
    part(0.17, 0.42, 0.18, pants, 0, -0.21, 0, hip);
    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);
    part(0.15, 0.42, 0.16, pants, 0, -0.21, 0, knee);
    part(0.16, 0.1, 0.28, shoeMat, 0, -0.42, 0.05, knee);
    legs.push({ hip, knee });
  }

  // Vision cone
  const coneGeo = new THREE.ConeGeometry(3.6, 9.5, 16, 1, true);
  coneGeo.translate(0, -4.75, 0);
  coneGeo.rotateX(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({ color: 0xffaa33, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false });
  root.add(new THREE.Mesh(coneGeo, coneMat)).position.set(0, 0.25, 0);

  return { group: root, body, torso, headGroup, arms, legs, coneMat, name, kind, phase: Math.random() * 6.28 };
}

function animateNPCWalk(e, dt, moving, speedFactor) {
  if (!moving) {
    e.body.position.y += (0 - e.body.position.y) * Math.min(1, 10 * dt);
    e.torso.rotation.x += (0 - e.torso.rotation.x) * Math.min(1, 10 * dt);
    e.legs.forEach(l => {
      l.hip.rotation.x *= 0.85;
      l.knee.rotation.x *= 0.85;
    });
    e.arms.forEach(a => {
      a.shoulder.rotation.x *= 0.85;
      a.elbow.rotation.x *= 0.85;
    });
    return;
  }

  e.phase += dt * 7.2 * speedFactor;
  const p = e.phase;
  // Natural vertical stride bob (2x per cycle)
  e.body.position.y = Math.abs(Math.sin(p)) * 0.055;
  // Slight forward lean when chasing
  e.torso.rotation.x = e.chasing ? 0.14 : 0.05;
  e.torso.rotation.y = Math.sin(p) * 0.06;

  // Legs with realistic knee flexion on swing-through
  e.legs.forEach((leg, i) => {
    const lp = p + i * Math.PI;
    const swing = Math.sin(lp) * 0.62;
    leg.hip.rotation.x = swing;
    leg.knee.rotation.x = Math.max(0, -Math.cos(lp)) * 0.85;
  });

  // Arms counter-swing with natural elbow bend
  e.arms.forEach((arm, i) => {
    const ap = p + (1 - i) * Math.PI;
    arm.shoulder.rotation.x = Math.sin(ap) * 0.52;
    arm.elbow.rotation.x = -0.35 - Math.max(0, Math.sin(ap)) * 0.4;
  });
}

function spawnNPC(name, kind, x, z, level, route, speed, range) {
  const n = createArticulatedNPC(kind, name);
  Object.assign(n, { x, z, level, y: floorY[level], route, idx: 0, speed, baseSpeed: speed, range, angle: 0, chasing: false, lost: 0 });
  scene.add(n.group);
  n.group.position.set(x, n.y, z);
  enemies.push(n);
}

// ==========================================
// LOGIC PUZZLES
// ==========================================
let currentPuzzle = null;
function openPuzzle(item) {
  pausedForPuzzle = true;
  if (document.pointerLockElement) document.exitPointerLock();
  const modal = document.getElementById('puzzleModal');
  const body = document.getElementById('puzBody');
  const title = document.getElementById('puzTitle');
  const desc = document.getElementById('puzDesc');

  if (item.type === 'safe') {
    const seqs = [
      { q: '2,  6,  12,  20,  30,  ?', a: '42' },
      { q: '3,  5,  9,  17,  33,  ?', a: '65' },
      { q: '1,  4,  9,  16,  25,  ?', a: '36' }
    ];
    const pick = seqs[Math.floor(Math.random() * seqs.length)];
    title.textContent = 'PRINCIPAL SAFE';
    desc.textContent = 'Complete the number sequence to crack the electronic lock:';
    body.innerHTML = `<div class="puzzle-seq">${pick.q}</div><input id="safeIn" class="puzzle-input" type="number" placeholder="?" autofocus>`;
    currentPuzzle = { item, check: () => document.getElementById('safeIn').value.trim() === pick.a };
  } else {
    const target = [1, 0, 1, 1], state = [0, 0, 0, 0];
    title.textContent = 'SECURITY BREAKER';
    desc.textContent = 'Match the target voltage pattern [ ON · OFF · ON · ON ] to disable gate locks:';
    body.innerHTML = `<div class="switches">${state.map((_, i) => `<button class="sw" data-i="${i}"><span>SW ${i + 1}</span><small>OFF</small></button>`).join('')}</div>`;
    body.querySelectorAll('.sw').forEach(btn => {
      btn.onclick = () => {
        const i = +btn.dataset.i;
        state[i] = state[i] ? 0 : 1;
        btn.classList.toggle('on', !!state[i]);
        btn.querySelector('small').textContent = state[i] ? 'ON' : 'OFF';
        sfx.playTone(state[i] ? 520 : 320, 0.08, 'sine', 0.1);
      };
    });
    currentPuzzle = { item, check: () => state.every((v, i) => v === target[i]) };
  }
  modal.classList.add('show');
}

function closePuzzle() {
  pausedForPuzzle = false;
  document.getElementById('puzzleModal').classList.remove('show');
  if (active && innerWidth > 700 && canvas.requestPointerLock) canvas.requestPointerLock();
}

document.getElementById('puzSubmit').onclick = () => {
  if (!currentPuzzle) return;
  if (currentPuzzle.check()) {
    sfx.unlock();
    currentPuzzle.item.done = true;
    currentPuzzle.item.orb.material.color.setHex(0x6bf0a6);
    if (currentPuzzle.item.type === 'breaker') {
      tasks.breaker = true;
      document.getElementById('objBreaker').classList.add('done');
      document.getElementById('objBreaker').querySelector('span').textContent = '[✓]';
    } else {
      tasks.safe = true;
      document.getElementById('objSafe').classList.add('done');
      document.getElementById('objSafe').querySelector('span').textContent = '[✓]';
    }
    if (tasks.breaker && tasks.safe) {
      document.getElementById('exits').textContent = 'GATES: UNLOCKED';
      document.getElementById('exits').classList.add('unlocked');
      exits.forEach(e => e.beam.material = M.beaconOpen);
      enemies.forEach(e => e.speed = e.baseSpeed * 1.28);
      toast('ALL GATES UNLOCKED! Patrols are on HIGH ALERT!');
      sfx.alert();
    } else {
      toast('Objective complete! 1 task remaining.');
    }
    closePuzzle();
  } else {
    sfx.caught();
    toast('Incorrect! Try again.');
  }
};
document.getElementById('puzCancel').onclick = closePuzzle;

// ==========================================
// PHYSICS, COLLISION & AI
// ==========================================
function blocked(x, z, r, l) {
  for (const w of walls) {
    if (w.level !== l) continue;
    const nx = Math.max(w.x - w.w / 2, Math.min(x, w.x + w.w / 2));
    const nz = Math.max(w.z - w.d / 2, Math.min(z, w.z + w.d / 2));
    if ((x - nx) ** 2 + (z - nz) ** 2 < r * r) return true;
  }
  return false;
}

function levelAt(x, z, current) {
  for (const sx of [-20, 20]) {
    if (Math.abs(x - sx) < 1.6 && z > -4.8 && z < 6.0) {
      const t = (z + 4.8) / 10.8;
      return { level: t > 0.5 ? 1 : 0, y: t * 5.4 };
    }
  }
  return { level: current, y: floorY[current] };
}

function tryJump() {
  if (active && !pausedForPuzzle && !player.hiding && player.onGround) {
    player.vy = 6.3; player.onGround = false; sfx.jump();
  }
}

function interact() {
  if (!active || pausedForPuzzle) return;
  if (player.hiding) {
    player.hiding = null;
    document.getElementById('vignette').classList.remove('hidden');
    toast('Exited locker.');
    return;
  }
  if (!nearInteract) return;
  if (nearInteract.type === 'locker') {
    player.hiding = nearInteract;
    document.getElementById('vignette').classList.add('hidden');
    toast('Hidden in locker. Press [E] to exit.');
  } else if (!nearInteract.done) {
    openPuzzle(nearInteract);
  }
}

function move(dt) {
  if (player.hiding) { player.vx = 0; player.vz = 0; return; }
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y;
  let s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
  const len = Math.hypot(f, s), moving = len > 0.05;
  if (moving) { f /= Math.max(1, len); s /= Math.max(1, len); }

  const crouch = keys.ControlLeft || keys.ControlRight || sneakTouch;
  const wantSprint = (keys.ShiftLeft || keys.ShiftRight || sprintTouch) && !crouch && moving;
  const sprint = wantSprint && player.stamina > 2;
  if (sprint) player.stamina = Math.max(0, player.stamina - 28 * dt);
  else player.stamina = Math.min(100, player.stamina + 18 * dt);

  const targetSpd = crouch ? 2.2 : sprint ? 6.6 : 4.1;
  const tvx = moving ? (-Math.sin(yaw) * f + Math.cos(yaw) * s) * targetSpd : 0;
  const tvz = moving ? (-Math.cos(yaw) * f - Math.sin(yaw) * s) * targetSpd : 0;
  const accel = player.onGround ? 14 : 6;
  player.vx += (tvx - player.vx) * Math.min(1, accel * dt);
  player.vz += (tvz - player.vz) * Math.min(1, accel * dt);

  const nx = player.x + player.vx * dt;
  if (!blocked(nx, player.z, 0.38, player.level)) player.x = nx; else player.vx = 0;
  const nz = player.z + player.vz * dt;
  const st = levelAt(player.x, nz, player.level);
  if (!blocked(player.x, nz, 0.38, st.level)) { player.z = nz; player.level = st.level; } else player.vz = 0;

  if (!player.onGround || player.y > st.y + 0.02) {
    player.vy -= 18 * dt; player.y += player.vy * dt;
    if (player.y <= st.y) { player.y = st.y; if (player.vy < -2.5) sfx.land(); player.vy = 0; player.onGround = true; }
  } else player.y = st.y;

  if (Math.hypot(player.vx, player.vz) > 0.4 && player.onGround) {
    player.bob += dt * (sprint ? 14 : crouch ? 7 : 10);
    sfx.footstep(sprint, crouch);
  }
  camera.fov += ((sprint ? 78 : crouch ? 68 : 72) - camera.fov) * Math.min(1, 8 * dt);
  camera.updateProjectionMatrix();
  document.querySelector('#stamina').style.width = player.stamina + '%';
  document.querySelector('#vignette').classList.toggle('sneak', crouch);
}

function delta(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
function los(ax, az, bx, bz, l) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
  for (let i = 1; i < n; i++) if (blocked(ax + (bx - ax) * (i / n), az + (bz - az) * (i / n), 0.06, l)) return false;
  return true;
}

function updateAI(dt) {
  let danger = 0, caught = null;
  for (const cam of cameras) {
    cam.phase += dt * 0.9;
    const ang = cam.baseAngle + Math.sin(cam.phase) * 0.75;
    cam.group.rotation.y = ang;
    if (!player.hiding && cam.level === player.level) {
      const dx = player.x - cam.x, dz = player.z - cam.z, dist = Math.hypot(dx, dz);
      if (dist < 9.5 && Math.abs(delta(Math.atan2(dx, dz), ang)) < 0.45 && los(cam.x, cam.z, player.x, player.z, cam.level)) {
        danger = Math.max(danger, 0.85); cam.mat.opacity = 0.28;
      } else cam.mat.opacity = 0.11;
    }
  }

  for (const e of enemies) {
    const dx = player.x - e.x, dz = player.z - e.z, dist = Math.hypot(dx, dz), same = e.level === player.level;
    const range = e.range * ((keys.ShiftLeft || sprintTouch) ? 1.45 : (keys.ControlLeft || sneakTouch) ? 0.52 : 1);
    const seen = !player.hiding && same && dist < range && (Math.abs(delta(Math.atan2(dx, dz), e.angle)) < 1.35 || dist < 2.1) && los(e.x, e.z, player.x, player.z, e.level);
    if (seen) { e.chasing = true; e.lost = 0; danger = Math.max(danger, 1 - dist / range); }
    else if (e.chasing && (e.lost += dt) > 3.5) e.chasing = false;
    e.coneMat.color.setHex(e.chasing ? 0xff3322 : 0xffaa33);
    e.coneMat.opacity = e.chasing ? 0.18 : 0.08;

    let wp = e.chasing ? [player.x, player.z] : e.route[e.idx];
    let tx = wp[0], tz = wp[1];
    const vx = tx - e.x, vz = tz - e.z, dd = Math.hypot(vx, vz);
    if (!e.chasing && dd < 0.8) { e.idx = (e.idx + 1) % e.route.length; wp = e.route[e.idx]; tx = wp[0]; tz = wp[1]; }
    const isMoving = dd > 0.12;
    if (isMoving) {
      e.angle += delta(Math.atan2(vx, vz), e.angle) * Math.min(1, dt * 5.2);
      const step = Math.min(dd, e.speed * (e.chasing ? 1.38 : 1) * dt);
      const nx = e.x + Math.sin(e.angle) * step, nz = e.z + Math.cos(e.angle) * step;
      if (!blocked(nx, e.z, 0.34, e.level)) e.x = nx;
      if (!blocked(e.x, nz, 0.34, e.level)) e.z = nz;
    }
    e.group.position.set(e.x, e.y, e.z);
    e.group.rotation.y = e.angle;
    animateNPCWalk(e, dt, isMoving, e.chasing ? 1.38 : 1.0);
    if (!player.hiding && same && dist < 0.9 && Math.abs(player.y - e.y) < 1.2) caught = e;
  }
  return { danger, caught };
}

function drawMap() {
  const c = document.querySelector('#mm'), x = c.getContext('2d'), s = c.width, k = s / 88;
  x.clearRect(0, 0, s, s); x.fillStyle = '#18251e'; x.fillRect(0, 0, s, s);
  x.fillStyle = '#d4c6a3'; x.fillRect(2 * k, 2 * k, 84 * k, 84 * k);
  x.fillStyle = '#422f2a';
  for (const w of walls) if (w.level === player.level) x.fillRect((w.x - w.w / 2 + 44) * k, (w.z - w.d / 2 + 44) * k, w.w * k, w.d * k);
  x.fillStyle = (tasks.breaker && tasks.safe) ? '#5be4a1' : '#ff5555';
  exits.forEach(e => { x.beginPath(); x.arc((e.x + 44) * k, (e.z + 44) * k, 3.2, 0, 7); x.fill(); });
  for (const it of interactables) if (it.level === player.level && !it.done && it.type !== 'locker') {
    x.fillStyle = '#facc15'; x.fillRect((it.x + 44) * k - 2, (it.z + 44) * k - 2, 5, 5);
  }
  for (const e of enemies) if (e.level === player.level) {
    x.fillStyle = e.chasing ? '#ff342d' : '#ea9c45';
    x.beginPath(); x.arc((e.x + 44) * k, (e.z + 44) * k, 2.8, 0, 7); x.fill();
  }
  x.fillStyle = '#37b7ff'; x.beginPath(); x.arc((player.x + 44) * k, (player.z + 44) * k, 3.2, 0, 7); x.fill();
}

let toastTimer;
function toast(t) {
  const el = document.querySelector('#toast'); el.textContent = t; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2400);
}

function update(dt) {
  fans.forEach(f => f.rotation.y += dt * 5.5);
  interactables.forEach(it => { if (it.orb) { it.orb.rotation.y += dt * 2.2; it.orb.position.y = 0.38 + Math.sin(performance.now() * 0.004) * 0.08; } });
  if (!active || pausedForPuzzle) return;

  move(dt);
  const crouch = keys.ControlLeft || keys.ControlRight || sneakTouch;
  const eyeH = (crouch ? 0.95 : 1.65) + Math.sin(player.bob) * (player.onGround ? 0.045 : 0);
  camera.position.set(player.x, player.y + eyeH, player.z);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');

  nearInteract = null;
  for (const it of interactables) {
    if (it.level === player.level && !it.done && Math.hypot(player.x - it.x, player.z - it.z) < 2.4) { nearInteract = it; break; }
  }
  const pr = document.getElementById('prompt');
  if (player.hiding) { pr.style.display = 'block'; pr.textContent = '[E] EXIT LOCKER'; }
  else if (nearInteract) { pr.style.display = 'block'; pr.textContent = nearInteract.label; }
  else pr.style.display = 'none';

  const { danger: d, caught } = updateAI(dt);
  document.querySelector('#danger').style.width = (d * 100) + '%';
  document.querySelector('#vignette').classList.toggle('danger', d > 0.55);
  const inCage = player.level === 0 && (Math.abs(player.x) + Math.abs(player.z) < 15.5);
  document.querySelector('#floorTag').textContent = player.level ? 'FIRST FLOOR · GALLERY' : (inCage ? 'CENTRAL CAGED ATRIUM' : 'GROUND FLOOR · CORRIDORS');
  sfx.heartbeat(d);

  if (d > 0.72 && lastDanger <= 0.72) { closeCalls++; sfx.alert(); toast('SPOTTED! Hide in a locker or break line of sight!'); }
  lastDanger = d;

  for (const ex of exits) {
    if (!ex.reached && player.level === 0 && Math.hypot(player.x - ex.x, player.z - ex.z) < 3.4) {
      if (!(tasks.breaker && tasks.safe)) toast('GATE LOCKED! Complete both objectives first.');
      else {
        ex.reached = true; active = false; sfx.victory();
        document.querySelector('#winText').textContent = 'You escaped through the ' + ex.name + '!';
        document.querySelector('#stats').textContent = 'Time ' + Math.floor((Date.now() - started) / 1000) + 's · Close calls ' + closeCalls;
        document.querySelector('#win').classList.add('show');
        if (document.pointerLockElement) document.exitPointerLock();
        return;
      }
    }
  }

  if (caught) {
    active = false; sfx.caught();
    document.querySelector('#caughtBy').textContent = caught.name + ' caught you on patrol!';
    document.querySelector('#caught').classList.add('show');
    if (document.pointerLockElement) document.exitPointerLock();
    return;
  }
  drawMap();
}

function loop() { requestAnimationFrame(loop); update(Math.min(clock.getDelta(), 0.04)); renderer.render(scene, camera); }

function reset() {
  // Spawn player INSIDE the Grand Caged Central Hall!
  player = { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, onGround: true, level: 0, bob: 0, stamina: 100, hiding: null };
  tasks = { breaker: false, safe: false };
  yaw = 0; pitch = 0; closeCalls = 0; lastDanger = 0;
  exits.forEach(e => { e.reached = false; e.beam.material = M.beaconLock; });
  enemies.forEach(e => { e.x = e.route[0][0]; e.z = e.route[0][1]; e.level = e.route[0][2] ?? 0; e.y = floorY[e.level]; e.idx = 0; e.chasing = false; e.speed = e.baseSpeed; e.group.position.set(e.x, e.y, e.z); });
  interactables.forEach(it => { if (it.orb) { it.done = false; it.orb.material.color.setHex(it.type === 'breaker' ? 0x38bdf8 : 0xfacc15); } });
  document.getElementById('objBreaker').classList.remove('done'); document.getElementById('objBreaker').querySelector('span').textContent = '[ ]';
  document.getElementById('objSafe').classList.remove('done'); document.getElementById('objSafe').querySelector('span').textContent = '[ ]';
  document.getElementById('exits').textContent = 'GATES: LOCKED'; document.getElementById('exits').classList.remove('unlocked');
  document.getElementById('vignette').classList.remove('hidden');
  started = Date.now(); active = true;
  document.querySelector('#caught').classList.remove('show');
  document.querySelector('#win').classList.remove('show');
  toast('Exit the central cage via any archway. Hack Computer Lab & Principal Safe!');
}

function start() {
  sfx.init(); sfx.bell();
  document.querySelector('#start').classList.remove('show');
  reset();
  if (innerWidth > 700 && canvas.requestPointerLock) canvas.requestPointerLock();
}

camera.position.set(0, 2.2, 6); camera.lookAt(0, 7.5, -10);
spawnNPC('FATHER', 'father', 11, -11, 0, [[11, -11], [11, 11], [-11, 11], [-11, -11]], 1.45, 11);
spawnNPC('SISTER', 'sister', 0, -28, 0, [[0, -28], [0, -19], [22, -4], [22, 12]], 1.85, 8.5);
spawnNPC('DISCIPLINE SIR', 'discipline', -28, 28, 0, [[-28, 28], [-22, 6], [-22, -4], [-28, 28]], 1.55, 12);
spawnNPC('STUDENT', 'student', -2, 20, 1, [[-2, 20], [22, 20], [22, -20], [-2, -20]], 1.4, 8);
spawnNPC('PREFECT', 'student', -24, -20, 1, [[-24, -20], [0, -20], [0, 18], [-24, 18]], 1.5, 9);

const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
if (isTouch) document.querySelector('#mobile').style.display = 'block';
document.querySelector('#startBtn').onclick = start;
document.querySelector('#retry1').onclick = () => { sfx.init(); reset(); };
document.querySelector('#retry2').onclick = () => { sfx.init(); reset(); };
document.querySelector('#muteBtn').onclick = () => { sfx.init(); document.querySelector('#muteBtn').textContent = sfx.toggle() ? 'SFX: ON' : 'SFX: OFF'; };

window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); tryJump(); }
  if (e.code === 'KeyE') interact();
  if (e.code === 'Enter' && pausedForPuzzle) document.getElementById('puzSubmit').click();
  if (e.code === 'Escape' && pausedForPuzzle) closePuzzle();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => keys[e.code] = false);
window.addEventListener('blur', () => keys = {});
canvas.addEventListener('click', () => { if (active && !pausedForPuzzle && innerWidth > 700 && canvas.requestPointerLock) canvas.requestPointerLock(); });
document.addEventListener('mousemove', e => {
  if (active && !pausedForPuzzle && document.pointerLockElement === canvas) {
    yaw -= e.movementX * 0.0024;
    pitch = Math.max(-0.58, Math.min(0.58, pitch - e.movementY * 0.0018));
  }
});

const joyEl = document.querySelector('#joy'), stick = document.querySelector('#stick');
let jt = null, jc = { x: 0, y: 0 };
joyEl.addEventListener('pointerdown', e => { jt = e.pointerId; joyEl.setPointerCapture(jt); jc = { x: e.clientX, y: e.clientY }; });
joyEl.addEventListener('pointermove', e => {
  if (e.pointerId !== jt) return;
  let dx = e.clientX - jc.x, dy = e.clientY - jc.y, d = Math.hypot(dx, dy), m = 34;
  if (d > m) { dx *= m / d; dy *= m / d; }
  joy.x = dx / m; joy.y = dy / m; stick.style.transform = `translate(${dx}px,${dy}px)`;
});
joyEl.addEventListener('pointerup', () => { jt = null; joy = { x: 0, y: 0 }; stick.style.transform = ''; });
document.getElementById('useBtn').addEventListener('pointerdown', e => { e.preventDefault(); interact(); });
document.getElementById('jumpBtn').addEventListener('pointerdown', e => { e.preventDefault(); tryJump(); });
for (const [id, set] of [['sprint', v => sprintTouch = v], ['sneak', v => sneakTouch = v]]) {
  const b = document.getElementById(id);
  b.addEventListener('pointerdown', e => { set(true); b.setPointerCapture(e.pointerId); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, () => set(false)));
}
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
});
loop();
})();
