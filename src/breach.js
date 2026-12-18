// SITE-64 BREACH: the other four. SCP-173 (watch it while it's boxed), SCP-939 (stay quiet, lure it into the cage),
// SCP-106 (keep away from it while you power its chamber, then seal it in), SCP-682 (lead it from the air into the acid tank),
// SCP-2006 (be scared of it, then show it a cheap monster film so it copies something harmless).
// Everything the main game owns comes in through C; nothing here touches the 096 mission directly.
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export function createBreach(C) {
  const { THREE, V3, scene, camera, H, clamp, lerp, smooth, S } = C;
  const D = C.diff;               // difficulty knobs (easy / normal / hard), read live
  const foot = C.foot, heli = C.heli, key = C.key;
  const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const at = (c, dx, dz, up = 0) => new V3(c.x + dx, H(c.x + dx, c.z + dz) + up, c.z + dz);
  const rr = Math.random;
  const ops = [];

  // ───────────────────────────── shared materials ─────────────────────────────
  const concreteTex = C.canvasTex(512, 512, (g, w) => {
    g.fillStyle = '#8e8b84'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 9000; i++) { const c = 100 + rr() * 70; g.fillStyle = `rgba(${c},${c},${c - 6},.16)`; g.fillRect(rr() * w, rr() * w, 2, 2); }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(40,36,30,${rr() * 0.07})`; const x = rr() * w; g.fillRect(x, 0, 2 + rr() * 8, rr() * w); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(60,70,40,${rr() * 0.12})`; g.beginPath(); g.arc(rr() * w, w - rr() * 60, 6 + rr() * 30, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(30,28,24,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, w - 2);
  });
  concreteTex.wrapS = concreteTex.wrapT = THREE.RepeatWrapping;
  const concrete = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.93, envMapIntensity: 0.6 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x5f6266, roughness: 0.48, metalness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x232527, roughness: 0.6, metalness: 0.7 });
  const hazTex = C.canvasTex(512, 64, (g) => { g.fillStyle = '#d9b21a'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#111'; for (let x = -64; x < 512; x += 48) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 24, 64); g.lineTo(x + 88, 0); g.lineTo(x + 64, 0); g.fill(); } });
  hazTex.wrapS = THREE.RepeatWrapping;
  const hazard = new THREE.MeshStandardMaterial({ map: hazTex, roughness: 0.6 });
  function box(w, h, d, mat, parent, x, y, z, ry = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  }
  function board(lines, w, h, parent, x, z, ry, base = 1.1) {
    const grp = new THREE.Group(); grp.position.set(x, H(x, z), z); grp.rotation.y = ry;
    for (const sx of [-w * 0.42, w * 0.42]) box(0.08, base + h, 0.08, steel, grp, sx, (base + h) / 2, -0.03);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), [steel, steel, steel, steel, new THREE.MeshStandardMaterial({ map: C.noticeTex(lines), roughness: 0.7 }), steel]);
    b.position.y = base + h / 2; b.castShadow = true; grp.add(b); parent.add(grp); return grp;
  }
  // flashing red breach beacons
  const beacons = [];
  function beacon(parent, x, y, z) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: C.glowTex, color: new THREE.Color(1, 0.12, 0.05).multiplyScalar(6), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sp.position.set(x, y, z); sp.scale.setScalar(2.2); parent.add(sp); beacons.push(sp); return sp;
  }
  // a black, glossy, corroded stain (SCP-106's trail and its doorways)
  const stainTex = C.canvasTex(256, 256, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,.92)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(0,0,0,${0.3 + rr() * 0.6})`; g.beginPath(); g.arc(w / 2 + (rr() - 0.5) * w * 0.8, w / 2 + (rr() - 0.5) * w * 0.8, 4 + rr() * 22, 0, 7); g.fill(); }
  });
  const stainMat = new THREE.MeshStandardMaterial({ color: 0x0a0b08, map: stainTex, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0, envMapIntensity: 0.15, polygonOffset: true, polygonOffsetFactor: -4 });   // glossy enough to look wet, not a mirror
  function stain(r) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), stainMat); m.rotation.x = -Math.PI / 2; m.scale.setScalar(r); m.receiveShadow = true; scene.add(m); return m; }
  // model holders: base at y = 0, front turned to +Z
  function holder(gltfScene, size, axis, yaw) {
    const h = C.fitModel(gltfScene, size, axis); h.rotation.y = yaw;
    const root = new THREE.Group(); root.add(h);
    root.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; if (o.isMesh && o.material) { o.material.metalness = 0; o.material.envMapIntensity = 0.7; } });
    scene.add(root); return root;
  }
  function mixerFor(gl, root) {
    const mx = new THREE.AnimationMixer(root), acts = {};
    for (const c of gl.animations) acts[c.name] = mx.clipAction(c);
    const st = { mx, acts, cur: null };
    st.play = (name, fade = 0.35, ts = 1) => { const a = acts[name]; if (!a) return; a.timeScale = ts; if (st.cur === a) return; a.reset().setEffectiveWeight(1).fadeIn(fade).play(); if (st.cur) st.cur.fadeOut(fade); st.cur = a; };
    return st;
  }
  // spatial one-shots
  const say = (k, pos, vol = 1, rate = 1) => C.play3d(k, pos, vol, rate);
  const pick = (arr) => arr[Math.floor(rr() * arr.length)];

  // generic per-op hold-F progress
  function holdF(near, dt, secs) { if (near && key.KeyF) { foot.hold = Math.min(1, (foot.hold || 0) + dt / secs); return foot.hold >= 1; } return false; }

  // ═════════════════════════════ SCP-173 · Site-64 yard ═════════════════════════════
  const o173 = { id: '173', name: 'SCP-173', nick: 'The Sculpture', cls: 'Euclid', site: S.S173, lzR: 380, state: 'loose', step: 0,
    steps: ['Land in the Site-64 yard, 60 m or more from it', 'Keep it in sight. The crate team only moves while you watch', 'Blink (Space) while they\'re far from it, never when they\'re close', 'Hold it in view while they box it', 'Walk back to the helicopter'],
    rule: 'It moves when nobody is looking at it. Blink at the wrong time and it\'s on you.' };
  ops.push(o173);
  const yard = new THREE.Group(); scene.add(yard);
  const blockers = [];          // boxes that hide the statue from view
  (function buildSite64() {
    const c = S.S173;
    // the yard: a cracked concrete apron
    const apTex = concreteTex.clone(); apTex.repeat.set(10, 7); apTex.needsUpdate = true;
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(130, 90), new THREE.MeshStandardMaterial({ map: apTex, roughness: 0.95, color: 0xb9b5ad, polygonOffset: true, polygonOffsetFactor: -2 }));
    apron.rotation.x = -Math.PI / 2; apron.position.set(c.x, c.y + 0.04, c.z - 20); apron.receiveShadow = true; yard.add(apron);
    // the entrance block of Site-64: concrete, the emblem, a blast door forced half open
    const B = new THREE.Group(); B.position.set(c.x, c.y, c.z - 62); yard.add(B);
    const cTex = concreteTex.clone(); cTex.repeat.set(5, 2); cTex.needsUpdate = true; const wallM = new THREE.MeshStandardMaterial({ map: cTex, roughness: 0.92 });
    box(46, 13, 20, wallM, B, 0, 6.5, 0); box(48, 1, 22, concrete, B, 0, 13.4, 0);
    box(10, 2.4, 6, steel, B, -12, 15, 2); box(6, 2, 5, steel, B, 14, 14.9, -3);
    const door = box(7.5, 7, 0.6, dark, B, 2.6, 3.5, 10.35); door.rotation.y = 0.0;
    box(8.6, 0.6, 1.2, hazard, B, 0, 7.7, 10.3); box(0.6, 7.4, 1.2, hazard, B, -4.3, 3.7, 10.3); box(0.6, 7.4, 1.2, hazard, B, 4.3, 3.7, 10.3);
    const gap = box(3.6, 7, 0.3, new THREE.MeshBasicMaterial({ color: 0x050505 }), B, -2.3, 3.5, 10.12); gap.castShadow = false;
    const logo = C.decal(C.canvasTex(256, 256, (g) => C.drawLogo(g, 128, 128, 110, '#1b1a17')), 6, 6); logo.position.set(-13, 7.5, 10.02); B.add(logo);
    const name = C.decal(C.canvasTex(1024, 192, (g) => { g.fillStyle = '#1b1a17'; g.font = 'bold 120px Helvetica, Arial'; g.fillText('SITE-64', 20, 140); }), 12, 2.25); name.position.set(12, 9.2, 10.02); B.add(name);
    blockers.push(new THREE.Box3().setFromCenterAndSize(new V3(c.x, c.y + 6.5, c.z - 62), new V3(46, 13, 20)));
    beacon(B, -4.9, 8.3, 10.9); beacon(B, 4.9, 8.3, 10.9); beacon(B, -22, 14.5, 10.5); beacon(B, 22, 14.5, 10.5);
    // out-buildings from the base pack, floodlights, barriers, the crates people dropped
    const put = (n, x, z, yaw, hgt) => { const g = C.milPart(n); if (!g) return; const b = new THREE.Box3().setFromObject(g); g.scale.multiplyScalar(hgt / Math.max(0.01, b.max.y - b.min.y)); g.position.set(c.x + x, H(c.x + x, c.z + z), c.z + z); g.rotation.y = yaw; yard.add(g);
      const bb = new THREE.Box3().setFromObject(g); blockers.push(bb); };
    put('Garage', -48, -30, Math.PI / 2, 5.2); put('Watchtower_1', 56, -50, -0.6, 9); put('Watchtower_2', -60, 20, 2.2, 9);
    put('Military_Outpost_1', 44, 6, -1.4, 3.4); put('Roadway_Light_1', -20, 8, 0.4, 7); put('Roadway_Light_2', 24, -18, 2.4, 7);
    for (const [x, z, y] of [[-30, 2, 0.4], [30, 4, -0.5], [8, 22, 3.0]]) C.place('flood_lights', c.x + x, c.z + z, y, 1, yard);
    for (let i = 0; i < 7; i++) C.place('concrete_road_barrier_02', c.x - 18 + i * 6.2, c.z + 30 + (i % 2) * 1.5, (rr() - 0.5) * 0.3, 1.5, yard);
    [['wooden_military_crate', -8, -16], ['wooden_military_crate', -6.6, -16.4], ['old_military_crate', 14, -24], ['Barrel_01', 18, -8], ['Barrel_01', 18.8, -7.2], ['medical_box', -12, 4], ['ammo_box', 6, -30]]
      .forEach(([n, x, z]) => C.place(n, c.x + x, c.z + z, rr() * 6, 1.2, yard));
    board(['!SITE-64 · CONTAINMENT BREACH', 'ALL PERSONNEL EVACUATE', 'SCP-173 · SCP-939 · SCP-106', 'SCP-682 · SCP-096'], 2.6, 1.6, yard, c.x - 10, c.z + 24, 0.1);
    board(['!SCP-173 · EUCLID', 'DO NOT BREAK EYE CONTACT', 'ANNOUNCE EVERY BLINK', 'THREE PERSONNEL MINIMUM'], 1.8, 1.12, yard, c.x + 9, c.z - 48, 0.05);
  })();
  const statue = holder(C.models.g173.scene, 2.1, 'y', 0); const STATUE_HOME = at(S.S173, 2, -10); statue.position.copy(STATUE_HOME); o173.faceYaw = Math.PI; statue.rotation.y = Math.PI;   // the model's face is on its −Z side
  // the containment crate: a steel box with no floor, dropped over the statue
  const crate = new THREE.Group(); scene.add(crate); crate.visible = false;
  {
    const plate = C.canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#6a6d66'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) { const c = 80 + rr() * 50; g.fillStyle = `rgba(${c},${c},${c - 4},.25)`; g.fillRect(rr() * w, rr() * h, 2, 2); }
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(90,50,20,${rr() * 0.25})`; g.fillRect(rr() * w, rr() * h * 0.3 + h * 0.7, 3 + rr() * 10, 2 + rr() * 30); }
      g.strokeStyle = 'rgba(30,30,28,.8)'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
      for (let y = 0; y < 40; y += 20) { g.fillStyle = '#d9b21a'; g.fillRect(8, h - 70 + y, w - 16, 10); g.fillStyle = '#111'; g.fillRect(8, h - 60 + y, w - 16, 10); }
      g.fillStyle = '#e6e2d6'; g.font = 'bold 44px Helvetica, Arial'; g.textAlign = 'center'; g.fillText('SCP-173', w / 2, 120);
      g.font = 'bold 20px Helvetica, Arial'; g.fillText('EUCLID · DO NOT OPEN', w / 2, 152); g.fillText('KEEP EYE CONTACT', w / 2, 178);
      C.drawLogo(g, w / 2, 280, 58, '#e6e2d6');
    });
    const sideM = new THREE.MeshStandardMaterial({ map: plate, roughness: 0.55, metalness: 0.6 }), topM = new THREE.MeshStandardMaterial({ color: 0x55584f, roughness: 0.6, metalness: 0.6 });
    const W = 1.35, Hc = 2.6, T = 0.06;
    for (const [x, z, ry] of [[0, W / 2, 0], [0, -W / 2, Math.PI], [W / 2, 0, Math.PI / 2], [-W / 2, 0, -Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(W, Hc, T), [topM, topM, topM, topM, sideM, topM]); m.position.set(x, Hc / 2, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; crate.add(m); }
    const lid = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.1, W + 0.08), topM); lid.position.y = Hc; lid.castShadow = true; crate.add(lid);
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.32), dark); h.position.set(x * (W / 2 + 0.06), 1.1, z * 0.3); crate.add(h); }
  }
  const t173 = { eyes: 1, blinkT: 0, moving: false, bearers: [], box: 0, drop: 0, rattleAt: 0, target: null, crateAt: new V3() };
  function seen173() {
    if (!foot.active || foot.op !== o173 || t173.blinkT > 0 || key.KeyG) return false;
    const c = statue.position.clone(); c.y += 1.2;
    const d = camera.position.distanceTo(c); if (d > 170) return false;
    const q = c.clone().project(camera); if (q.z > 1 || Math.abs(q.x) > 0.82 || Math.abs(q.y) > 0.88) return false;
    if (C.occluded(camera.position, c)) return false;
    const ray = new THREE.Ray(camera.position.clone(), c.clone().sub(camera.position).normalize()), hit = new V3();
    for (const b of blockers) if (ray.intersectBox(b, hit) && hit.distanceTo(camera.position) < d - 0.5) return false;
    return true;
  }
  function victims173() { const v = t173.bearers.filter((m) => m.alive); if (foot.active && foot.op === o173) v.push({ player: true, pos: foot.pos, alive: true }); return v; }
  function snap(v) {
    say('s173snap', v.pos, 1.4);
    if (v.player) { C.startJumpscare('SCP-173 reached Hammer-1 during a blink', { root: statue, headH: 1.85, yawOff: o173.faceYaw || 0, sound: 's173snap', still: true }); return; }
    C.killVictim(v);
  }
  o173.footStart = () => {
    t173.eyes = 1; t173.blinkT = 0; t173.box = 0; t173.drop = 0; crate.visible = true; o173.step = 1;
    // two Site-64 security officers with the containment crate, out of the aircraft with you
    if (!t173.bearers.length) for (let i = 0; i < 2; i++) t173.bearers.push(C.makePerson(i ? 'Officer Reyes' : 'Officer Hale'));
    const side = new V3(Math.cos(heli.yaw), 0, -Math.sin(heli.yaw)), back = new V3(Math.sin(heli.yaw), 0, Math.cos(heli.yaw));
    t173.bearers.forEach((m, i) => { m.alive = true; m.fall = 0; m.state = 'op'; m.carry = 0; m.g.rotation.set(0, 0, 0); m.pos.copy(heli.pos).addScaledVector(side, 3.4).addScaledVector(back, 2.5 + i * 0.2).addScaledVector(side, (i - 0.5) * 1.4); m.pos.y = H(m.pos.x, m.pos.z); m.g.visible = true; });
    C.radio('Hale and Reyes from Site-64 security have the crate. They move only while you have eyes on it.', 'OVERWATCH');
    C.radio('Your eyes are the only thing holding it, Hammer-1. Space to blink. Blink early, never when they\'re next to it.', 'HAMMER ACTUAL', '', 5);
  };
  o173.footEnd = () => { if (o173.state !== 'contained') { t173.bearers.forEach((m) => { m.g.visible = false; }); crate.visible = false; t173.box = 0; } };
  o173.footStep = (dt) => {
    if (o173.state === 'contained') return;
    // eyes: a blink every ~9 s whether you like it or not
    if (t173.blinkT > 0) t173.blinkT -= dt;
    else { t173.eyes -= dt / D().blink; if (t173.eyes <= 0) blink(); }
    const seen = seen173();
    const living = victims173();
    // it moves when nobody is looking, straight for whoever is nearest
    if (!seen && living.length && hyp(foot.pos, statue.position) < 160) {
      let best = null, bd = Infinity; for (const v of living) { const d = hyp(v.pos, statue.position); if (d < bd) { bd = d; best = v; } }
      if (!t173.moving && C.now() > t173.rattleAt) { say(pick(['s173rattle1', 's173rattle2', 's173rattle3']), statue.position.clone(), 1.1); t173.rattleAt = C.now() + 0.4; }
      t173.moving = true;
      const to = new V3(best.pos.x - statue.position.x, 0, best.pos.z - statue.position.z), d = to.length();
      if (d > 0.01) { to.divideScalar(d); statue.position.addScaledVector(to, Math.min(Math.max(0, d - 0.6), 30 * dt)); statue.rotation.y = Math.atan2(to.x, to.z) + (o173.faceYaw || 0); }
      statue.position.y = H(statue.position.x, statue.position.z);
      if (d < 1.0) snap(best);
      if (t173.box > 0) { t173.box = 0; t173.drop = 0; C.radio('It moved! It\'s out of the box line!', 'HALE', 'red'); }
    } else t173.moving = false;
    // the bearers: toward it while it's watched, frozen when it isn't
    const alive = t173.bearers.filter((m) => m.alive);
    if (!alive.length && o173.state !== 'contained') { if (!t173.lost) { t173.lost = true; C.radio('Nobody left to carry the crate. Get out of there, Hammer-1. Base will send another team.', 'OVERWATCH', 'red'); } }
    const mid = new V3(); alive.forEach((m) => mid.add(m.pos)); if (alive.length) mid.divideScalar(alive.length);
    const toS = new V3(statue.position.x - mid.x, 0, statue.position.z - mid.z), dS = toS.length();
    if (alive.length && dS > 1.7 && t173.box === 0) {
      const go = seen ? 1 : 0, spd = (alive.length === 2 ? D().crate : D().crate * 0.43) * go;
      if (!seen && !t173.saidEyes && alive.length) { t173.saidEyes = true; C.radio(pick(['Eyes on it! EYES ON IT!', 'We\'ve lost visual, we\'re holding!', 'Hammer-1, are you watching it?!']), alive[0].name.split(' ')[1].toUpperCase(), 'red'); }
      if (seen) t173.saidEyes = false;
      toS.divideScalar(dS); const side = new V3(toS.z, 0, -toS.x);
      alive.forEach((m, i) => {
        const want = mid.clone().addScaledVector(toS, spd * dt).addScaledVector(side, alive.length === 2 ? (i - 0.5) * 1.5 : 0);
        m.pos.copy(want); m.pos.y = H(m.pos.x, m.pos.z);
        m.g.rotation.y = Math.atan2(toS.x, toS.z); m.moving = lerp(m.moving, go, Math.min(1, dt * 5)); m.phase += dt * spd * 2.9; m.carry = 0;
      });
      if (seen && o173.step < 2 && dS < 30) o173.step = 2;
    } else if (alive.length && t173.box >= 0 && dS <= 1.7) {
      // boxing: lift the crate up and over, only while it's watched
      if (t173.box === 0) { C.radio('In position. Lifting! Keep your eyes on it!', 'HALE', 'crew'); o173.step = 3; }
      if (seen) t173.box = Math.min(1, t173.box + dt / 1.9);
      alive.forEach((m) => { m.moving = lerp(m.moving, 0, Math.min(1, dt * 5)); m.carry = Math.sin(Math.min(1, t173.box * 1.25) * Math.PI) * 1 + (t173.box > 0.8 ? 0 : 0); });
      if (t173.box >= 1) contain173();
    }
    // the crate rides between them (or drops where a bearer fell)
    if (o173.state !== 'contained') {
      if (alive.length) {
        const lift = t173.box > 0 ? Math.sin(Math.min(1, t173.box * 1.25) * Math.PI / 2) * 2.4 : 0.15;
        const cp = t173.box > 0.8 ? statue.position.clone().lerp(mid, 1 - (t173.box - 0.8) / 0.2) : t173.box > 0 ? mid.clone().lerp(statue.position, t173.box * 0.6) : mid;
        crate.position.set(cp.x, H(cp.x, cp.z) + lift * (t173.box > 0.8 ? 1 - (t173.box - 0.8) / 0.2 : 1), cp.z); crate.rotation.y = alive[0].g.rotation.y;
      }
    }
    poseBearers(dt);
    if (o173.state !== 'contained') o173.step = Math.max(o173.step, 1);
  };
  function poseBearers(dt) {
    for (const m of t173.bearers) {
      if (!m.alive) { m.fall = Math.min(1, m.fall + dt * 3); m.g.rotation.x = -Math.PI / 2 * 0.96 * smooth(0, 1, m.fall); m.g.position.set(m.pos.x, m.pos.y + 0.18 * m.fall, m.pos.z); continue; }
      m.g.position.set(m.pos.x, m.pos.y + Math.abs(Math.cos(m.phase)) * 0.04 * m.moving, m.pos.z); C.poseOperator(m, dt);
    }
  }
  function blink() { t173.blinkT = 0.22; t173.eyes = 1; }
  function contain173() {
    o173.state = 'contained'; o173.step = 4; crate.position.copy(statue.position); crate.rotation.y = statue.rotation.y; say('s173drag', statue.position.clone(), 0.8, 1.3);
    t173.bearers.forEach((m) => { m.carry = 0; m.moving = 0; });
    C.radio('Box is down. Box is DOWN. Locks engaged. It\'s inside.', 'HALE', 'crew');
    C.radio('SCP-173 contained. Recovery truck is on its way to them. Get back to the aircraft, Hammer-1.', 'OVERWATCH', '', 3);
    C.contained(o173);
  }
  o173.footKey = (code) => { if (code === 'Space' && t173.blinkT <= 0) blink(); };
  o173.canExit = () => true;
  o173.onShot = (dir) => { const rel = statue.position.clone().add(new V3(0, 1, 0)).sub(camera.position), along = rel.dot(dir); if (along > 0 && rel.clone().addScaledVector(dir, -along).length() < 1.2) { say('s173rattle2', statue.position.clone(), 0.6, 1.4); if (rr() < 0.5) C.radio('Rounds bounce off it. It\'s concrete, Hammer-1!', 'HALE', 'red'); } };
  o173.blocks = (x, z) => Math.hypot(x - statue.position.x, z - statue.position.z) < 0.55 || (crate.visible && Math.hypot(x - crate.position.x, z - crate.position.z) < 0.8);
  o173.kit = () => [['SPACE', 'EYES', t173.blinkT > 0 ? 'BLINK' : `${Math.round(t173.eyes * 100)}%`, t173.eyes < 0.25], ['2', 'M4A1', C.ammoText()], ['3', '—', '']];
  o173.target = () => ({ pos: statue.position, label: 'SCP-173' });
  o173.hud = (g, W, Hh, d) => {
    if (t173.blinkT > 0) { g.fillStyle = '#000'; g.fillRect(0, 0, W, Hh); return { prompt: '' }; }
    // eyelids closing as the blink comes due
    const k = smooth(0.3, 0, t173.eyes);
    if (k > 0) { g.fillStyle = `rgba(0,0,0,${0.85 * k})`; g.fillRect(0, 0, W, Hh * 0.18 * k); g.fillRect(0, Hh * (1 - 0.18 * k), W, Hh * 0.18 * k); }
    const seen = seen173();
    const bw = 300 * d; g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(W / 2 - bw / 2, 64 * d, bw, 10 * d);
    g.fillStyle = t173.eyes < 0.25 ? '#ff4a3d' : '#e8efe9'; g.fillRect(W / 2 - bw / 2, 64 * d, bw * t173.eyes, 10 * d);
    g.font = `600 ${11 * d}px ${C.MONO}`; g.fillText(`EYES · BLINK IN ${(t173.eyes * D().blink).toFixed(1)} s · SPACE TO BLINK NOW`, W / 2, 90 * d);
    const alive = t173.bearers.filter((m) => m.alive), close = alive.some((m) => hyp(m.pos, statue.position) < 9);
    let prompt = o173.state === 'contained' ? 'CONTAINED · WALK BACK TO THE HELICOPTER' : !alive.length ? 'NO CRATE TEAM LEFT · GET BACK TO THE HELICOPTER' : seen ? (close ? 'DON\'T BLINK. THEY\'RE RIGHT NEXT TO IT' : 'EYES ON IT · THE TEAM IS MOVING') : 'LOOK AT IT. NOBODY IS WATCHING IT';
    return { prompt, promptCol: seen ? '#fff' : '#ff6b5e', bar: t173.box > 0 && o173.state !== 'contained' ? t173.box : 0, header: ['SCP-173 · DO NOT LOOK AWAY', seen ? '#8dffa0' : '#ff4a3d'] };
  };

  // ═════════════════════════════ SCP-939 · the pump station ═════════════════════════════
  const o939 = { id: '939', name: 'SCP-939', nick: 'With Many Voices', cls: 'Keter', site: S.S939, lzR: 110, state: 'loose', step: 0,
    steps: ['Land in the pump-station clearing (it\'s tight)', 'Put the lure (1) in the cage: stand inside, hold F', 'Get clear and stay quiet. C to crouch', 'When it\'s inside the cage, drop the door: remote (3), click', 'Walk back to the helicopter'],
    rule: 'Blind. It hunts by sound and calls out in the voices of people it has killed.' };
  ops.push(o939);
  const pump = new THREE.Group(); scene.add(pump);
  const CAGE = at(S.S939, -18, 12), PUMPH = at(S.S939, 24, -6);
  const cage = { door: null, doorY: 0, doorT: 0, down: false, reset: 0 };
  (function buildPump() {
    const c = S.S939;
    const P = new THREE.Group(); P.position.copy(PUMPH); P.rotation.y = 0.3; pump.add(P);
    const cTex = concreteTex.clone(); cTex.repeat.set(2, 1); cTex.needsUpdate = true; const wallM = new THREE.MeshStandardMaterial({ map: cTex, roughness: 0.92, color: 0xa29d92 });
    box(9, 4.5, 7, wallM, P, 0, 2.25, 0); box(9.6, 0.4, 7.6, dark, P, 0, 4.6, 0); box(1.6, 2.6, 0.2, dark, P, -2, 1.3, 3.55);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 6, 20), new THREE.MeshStandardMaterial({ color: 0x5d5a4c, roughness: 0.7, metalness: 0.5 })); tank.position.set(7.5, 3, -1); tank.castShadow = tank.receiveShadow = true; P.add(tank);
    for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 14, 10), steel); p.rotation.z = Math.PI / 2; p.position.set(-9, 0.5 + i * 0.7, -2 + i * 0.9); p.castShadow = true; P.add(p); }
    beacon(P, -2, 3.4, 3.7);
    // the trap: a steel-bar cage with a drop door facing the trees
    const G = new THREE.Group(); G.position.copy(CAGE); G.rotation.y = -0.4; pump.add(G);
    const bar = (x, z, h = 3.2) => box(0.07, h, 0.07, steel, G, x, h / 2, z);
    for (let i = 0; i <= 10; i++) { const u = -2 + i * 0.4; bar(u, -2); bar(-2, u); bar(2, u); }
    box(4.1, 0.15, 4.1, steel, G, 0, 3.25, 0); box(4.1, 0.08, 4.1, dark, G, 0, 0.04, 0);
    box(0.25, 6.7, 0.3, hazard, G, -2.15, 3.35, 2.05); box(0.25, 6.7, 0.3, hazard, G, 2.15, 3.35, 2.05); box(4.6, 0.3, 0.4, hazard, G, 0, 6.7, 2.05);   // guillotine frame: the door hangs up here until it drops
    const door = new THREE.Group(); G.add(door); for (let i = 0; i <= 10; i++) box(0.07, 3.2, 0.07, steel, door, -2 + i * 0.4, 1.6, 2.05); box(4, 0.12, 0.1, steel, door, 0, 0.06, 2.05); box(4, 0.12, 0.1, steel, door, 0, 3.15, 2.05);
    door.position.y = 3.2; cage.door = door; cage.G = G;
    board(['!SCP-939 · KETER', 'ACOUSTIC LURE TRAP', 'DO NOT RESPOND TO VOICES', 'YOU DO NOT KNOW WHO IS CALLING'], 1.8, 1.12, pump, c.x - 6, c.z + 26, Math.PI);
    C.place('flood_lights', c.x - 10, c.z + 20, -0.6, 1, pump); C.place('portable_generator', c.x - 14, c.z + 22, 0.4, 1.8, pump);
  })();
  const beast = holder(C.models.g939.scene, 3.4, 'z', 0); const B939 = mixerFor(C.models.g939, beast); B939.play('Idle 1', 0);
  const t939 = { st: 'roam', wp: null, alert: 0, quietT: 0, lastHeard: null, vocalAt: 20, lure: { placed: false, armT: 0, life: 0, pos: CAGE.clone() }, sniff: 0, shot: 0, lastPing: null, pingT: 0, voice: null };
  function spot939() { const a = rr() * Math.PI * 2, r = 70 + rr() * 80; return at(S.S939, Math.cos(a) * r, Math.sin(a) * r); }
  beast.position.copy(spot939());
  function vocal939() {
    const k = pick(['s939lure1', 's939lure2', 's939lure3', 's939lure4', 's939lure5', 's939lureb1', 's939lureb2', 's939lureb3', 's939lurec1', 's939lurec2']);
    say(k, beast.position, 1.25);
    t939.lastPing = beast.position.clone(); t939.pingT = 10;
    if (foot.active && foot.op === o939) {
      const d = Math.round(hyp(beast.position, foot.pos)), b = C.bearingOf(beast.position.x - foot.pos.x, beast.position.z - foot.pos.z), hdg = C.bearingOf(-Math.sin(foot.yaw), -Math.cos(foot.yaw)), rel = ((b - hdg + 540) % 360) - 180;
      C.caption(`[ a voice calls out ${Math.abs(rel) < 30 ? 'ahead of you' : Math.abs(rel) > 150 ? 'behind you' : rel > 0 ? 'to your right' : 'to your left'}, about ${d} m ]`);
      if (!t939.toldVoices) { t939.toldVoices = true; C.radio('That isn\'t one of ours. Nobody else is out there. Do NOT answer it.', 'HAMMER ACTUAL', 'red', 2.5); }
    }
  }
  o939.footStart = () => {
    o939.step = 1; t939.alert = 0; t939.st = 'roam'; if (hyp(beast.position, foot.pos) < 60) beast.position.copy(spot939());
    t939.vocalAt = C.t() + 9;
    C.radio('It\'s in those trees somewhere. Totally blind, hearing like nothing you\'ve met. Walk soft. C to crouch.', 'HAMMER ACTUAL');
    C.radio('The cage is west of the pump house. Lure in the cage (1, hold F). Then get out, stay quiet, and drop the door on it from the remote (3).', 'OVERWATCH', '', 5);
  };
  o939.footEnd = () => { if (o939.state !== 'contained') { t939.st = 'roam'; t939.alert = 0; } };
  o939.noise = () => {
    if (!foot.active || foot.op !== o939) return 0;
    const run = (key.ShiftLeft || key.ShiftRight) && !foot.crouch, mv = foot.moving > 0.3 ? (foot.crouch ? 0.12 : run ? 1 : 0.42) : 0;
    return Math.max(mv, t939.shot);
  };
  function step939(dt) {
    B939.mx.update(dt);
    if (o939.state === 'contained') { B939.play(t939.sniff > 0 ? 'Attack 2' : 'Idle 2', 0.4); t939.sniff = Math.max(0, t939.sniff - dt); return; }
    t939.shot = Math.max(0, t939.shot - dt * 1.5); t939.pingT = Math.max(0, t939.pingT - dt);
    const here = foot.active && foot.op === o939;
    const p = beast.position;
    // hearing the player
    let heard = 0;
    if (here) { const d = Math.max(4, hyp(p, foot.pos)); heard = o939.noise() * 55 * D().hear / d; if (heard > 0.3) { t939.lastHeard = foot.pos.clone(); t939.quietT = 0; } else t939.quietT += dt; }
    t939.alert = clamp(t939.alert + (heard > 0.3 ? (heard - 0.3) * 0.9 : -0.12) * dt, 0, 1);
    const nearRotor = here && heli.rotorRPM > 0.3 && hyp(foot.pos, heli.pos) < 14;
    // the lure
    const L = t939.lure;
    if (L.placed && L.armT > 0) { L.armT -= dt; if (L.armT <= 0) { L.life = 70; C.radio('Lure is live.', 'OVERWATCH', 'crew'); say('s939lurec1', CAGE.clone(), 1.2, 0.95); L.voiceAt = C.t() + 6; } }
    if (L.life > 0) { L.life -= dt; if (C.t() > L.voiceAt) { L.voiceAt = C.t() + 6 + rr() * 3; say(pick(['s939lurec1', 's939lurec2', 's939lureb1']), CAGE.clone(), 1.1, 0.95); } if (L.life <= 0) { L.placed = false; if (o939.step >= 3 && o939.state !== 'contained') { o939.step = 1; C.radio('Lure\'s dead. It didn\'t take it. Reset it in the cage.', 'OVERWATCH', 'red'); } } }
    // decide
    let goal = null, spd = 0;
    if (here && t939.alert >= 1 && t939.st !== 'hunt') { t939.st = 'hunt'; say(pick(['s939alert1', 's939alert2']), p, 1.4); C.radio('It heard you. IT HEARD YOU. MOVE!', 'HAMMER ACTUAL', 'red'); }
    if (t939.st === 'hunt') {
      if (!here) t939.st = 'roam';
      else if (t939.quietT > 4) { t939.st = 'investigate'; t939.alert = 0.6; }
      goal = t939.lastHeard || foot.pos; spd = D().hunt;
      if (nearRotor && hyp(p, heli.pos) < 32) { t939.st = 'roam'; t939.alert = 0.2; t939.wp = spot939(); C.radio('It\'s backing off from the rotor noise. Stay by the aircraft.', 'CREW CHIEF', 'crew'); }
      if (here && hyp(p, foot.pos) < 1.8) { B939.play('Attack 1', 0.1); say('s939attack', p, 1.4); C.startJumpscare('SCP-939 found Hammer-1', { root: beast, headH: 1.0, fwd: 1.55, yawOff: 0, sound: 's939attack', mixer: B939, anim: 'Attack 1' }); }
    } else if (L.life > 0 && t939.st !== 'trapped') {
      t939.st = 'lured'; goal = CAGE; spd = 3.4;
      if (hyp(p, CAGE) < 1.3) { goal = null; t939.sniff += dt; if (t939.sniff > 12) { L.life = 0.01; t939.sniff = 0; t939.st = 'roam'; t939.wp = spot939(); C.radio('It\'s lost interest. It knows it\'s a recording.', 'OVERWATCH', 'red'); } }
    } else if (t939.st === 'investigate') {
      goal = t939.lastHeard; spd = 3.4; if (!goal || hyp(p, goal) < 2) { t939.st = 'roam'; t939.lastHeard = null; }
    } else {
      t939.st = 'roam'; if (!t939.wp || hyp(p, t939.wp) < 3) t939.wp = spot939(); goal = t939.wp; spd = 1.9;
    }
    if (goal) {
      const to = new V3(goal.x - p.x, 0, goal.z - p.z), d = to.length();
      if (d > 0.3) { to.divideScalar(d); p.addScaledVector(to, Math.min(d, spd * dt)); const want = Math.atan2(to.x, to.z); let dy = ((want - beast.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; beast.rotation.y += dy * Math.min(1, dt * 6); }
      B939.play(spd > 6 ? 'Run' : 'Walk', 0.3, spd > 6 ? 1.1 : spd / 2.2);
    } else B939.play(t939.st === 'lured' ? 'Idle 2' : 'Idle 1', 0.4);
    p.y = H(p.x, p.z);
    // it calls out while it hunts the woods
    if (here && t939.st !== 'hunt' && C.t() > t939.vocalAt) { vocal939(); t939.vocalAt = C.t() + 13 + rr() * 12; }
    if (o939.step === 3 && t939.st === 'lured' && hyp(p, CAGE) < 1.4 && !t939.saidIn) { t939.saidIn = true; C.radio('It\'s in the cage. It\'s IN. Drop the door!', 'OVERWATCH', 'red'); o939.step = 3; }
    // the door
    if (cage.down) { cage.doorY = Math.max(0, cage.doorY - dt * 9); } else { cage.doorY = Math.min(3.2, cage.doorY + dt * 0.8); }
    cage.door.position.y = cage.doorY;
    if (cage.reset > 0) { cage.reset -= dt; if (cage.reset <= 0) { cage.down = false; } }
  }
  function dropDoor() {
    if (cage.down || o939.state === 'contained') return;
    if (!foot.active || hyp(foot.pos, CAGE) > 120) { C.radio('Out of range of the cage.', 'HAMMER-1', 'red'); return; }
    cage.down = true; say('s173drag', CAGE.clone(), 1.2, 1.8); C.sfx('lever', 0.5, 0.6);
    if (hyp(beast.position, CAGE) < 1.7) {
      o939.state = 'contained'; o939.step = 4; t939.st = 'trapped'; t939.sniff = 3; say('s939attack', beast.position, 1.2);
      C.radio('DOOR DOWN! It\'s throwing itself at the bars... the bars are holding. It\'s contained.', 'OVERWATCH', 'crew');
      C.radio('SCP-939 contained. Amnestic gas going in. Back to the aircraft, Hammer-1. Quietly.', 'HAMMER ACTUAL', '', 4);
      C.contained(o939);
    } else {
      cage.reset = 7; t939.lastHeard = CAGE.clone(); t939.st = 'investigate'; t939.alert = 0.7;
      C.radio('It wasn\'t inside! Door\'s resetting. And it heard that.', 'OVERWATCH', 'red');
    }
  }
  o939.footStep = (dt) => {
    if (o939.state === 'contained') return;
    const inCage = hyp(foot.pos, CAGE) < 1.9;
    if (foot.slot === 1 && !t939.lure.placed && inCage) {
      if (holdF(true, dt, 2)) { foot.hold = 0; t939.lure.placed = true; t939.lure.armT = 12; t939.saidIn = false; o939.step = 2; C.sfx('switch', 0.6); C.radio('Lure set. Twelve seconds. Get out of the cage and get quiet.', 'OVERWATCH', 'crew'); }
    } else if (!key.KeyF) foot.hold = 0;
    if (o939.step === 2 && t939.lure.life > 0) o939.step = 3;
  };
  o939.use = () => { if (foot.slot === 3) dropDoor(); };
  o939.footKey = (code) => { if (code === 'KeyF' && foot.slot === 3) dropDoor(); };
  o939.canExit = () => true;
  o939.onShot = (dir) => {
    t939.shot = 4;
    const rel = beast.position.clone().add(new V3(0, 0.8, 0)).sub(camera.position), along = rel.dot(dir);
    if (along > 0 && along < 300 && rel.clone().addScaledVector(dir, -along).length() < 1.3) { t939.alert = 1; t939.lastHeard = foot.pos.clone(); say('s939alert2', beast.position, 1.4, 1.1); C.radio('You only made it angry!', 'HAMMER ACTUAL', 'red'); }
  };
  o939.blocks = (x, z) => Math.hypot(x - PUMPH.x, z - PUMPH.z) < 5.5;
  o939.kit = () => [['1', 'LURE', t939.lure.placed ? (t939.lure.armT > 0 ? `ARMING ${Math.ceil(t939.lure.armT)}` : t939.lure.life > 0 ? 'LIVE' : 'SET') : 'READY'], ['2', 'M4A1', C.ammoText()], ['3', 'CAGE REMOTE', cage.down ? (o939.state === 'contained' ? 'LOCKED' : 'RESETTING') : 'CLICK: DROP']];
  o939.target = () => ({ pos: CAGE, label: 'CAGE' });
  o939.hud = (g, W, Hh, d) => {
    const n = o939.noise(), bw = 220 * d, x = W / 2 - bw / 2;
    g.font = `600 ${11 * d}px ${C.MONO}`; g.fillStyle = '#cfe0d3'; g.fillText(foot.crouch ? 'CROUCHED · QUIET' : 'NOISE', W / 2, 74 * d);
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x, 80 * d, bw, 8 * d); g.fillStyle = n > 0.6 ? '#ff4a3d' : n > 0.2 ? '#ffb347' : '#8dffa0'; g.fillRect(x, 80 * d, bw * clamp(n, 0, 1), 8 * d);
    const here = foot.active && foot.op === o939;
    if (here && t939.alert > 0.05) { g.fillStyle = '#ff6b5e'; g.fillText(t939.st === 'hunt' ? 'IT IS COMING' : `IT\'S LISTENING ${Math.round(t939.alert * 100)}%`, W / 2, 104 * d); }
    const inCage = hyp(foot.pos, CAGE) < 1.9;
    let prompt = '';
    if (o939.state === 'contained') prompt = 'CONTAINED · WALK BACK TO THE HELICOPTER';
    else if (t939.st === 'hunt') prompt = 'GET TO THE HELICOPTER. THE ROTOR SCARES IT OFF';
    else if (!t939.lure.placed) prompt = inCage ? (foot.slot === 1 ? 'HOLD F · SET THE LURE' : 'PRESS 1 · TAKE THE LURE') : 'GO TO THE CAGE WITH THE LURE';
    else if (t939.lure.armT > 0 || (t939.lure.life > 0 && hyp(foot.pos, CAGE) < 14)) prompt = 'GET OUT OF THE CAGE · STAY QUIET (C)';
    else if (t939.lure.life > 0) prompt = hyp(beast.position, CAGE) < 1.4 ? (foot.slot === 3 ? 'IT\'S INSIDE · CLICK TO DROP THE DOOR' : 'IT\'S INSIDE · PRESS 3, THEN CLICK') : 'WAIT. LET IT COME TO THE LURE';
    return { prompt, bar: foot.hold > 0 && !t939.lure.placed ? foot.hold : 0, header: ['SCP-939 · STAY QUIET', t939.st === 'hunt' ? '#ff4a3d' : '#8dffa0'] };
  };

  // ═════════════════════════════ SCP-106 · Annex C ═════════════════════════════
  const o106 = { id: '106', name: 'SCP-106', nick: 'The Old Man', cls: 'Keter', site: S.S106, lzR: 260, state: 'loose', step: 0,
    steps: ['Land at Annex C, by the field containment chamber', 'Start the generator (hold F)', 'Arm the lure on the chamber console (hold F)', 'Wait until it walks into the chamber', 'Pull the seal lever (hold F)', 'Walk back to the helicopter'],
    rule: 'Walks through solid matter. Anything it touches rots. Bullets only drive it under for a while.' };
  ops.push(o106);
  const annex = new THREE.Group(); scene.add(annex);
  const CH = at(S.S106, 0, -18), GEN = at(S.S106, -14, -8), CON = at(S.S106, 3.5, -12.5), LEV = at(S.S106, 12, -14);
  const t106 = { st: 'under', T: 6, pos: new V3(), hits: 0, gen: false, lure: false, seal: 0, door: null, doorX: 0, puddle: null, trail: [], trailI: 0, lastDrop: new V3(), far: 0, sinceTp: 0, breath: null, lights: [] };
  (function buildAnnex() {
    const c = S.S106;
    const G = new THREE.Group(); G.position.copy(CH); annex.add(G);
    // the chamber: a steel box ringed with magnetic coils, door on the +Z side
    box(3.6, 0.2, 3.6, dark, G, 0, 0.1, 0); box(3.6, 0.2, 3.6, steel, G, 0, 3.5, 0);
    box(0.2, 3.4, 3.6, steel, G, -1.7, 1.8, 0); box(0.2, 3.4, 3.6, steel, G, 1.7, 1.8, 0); box(3.6, 3.4, 0.2, steel, G, 0, 1.8, -1.7);
    for (const y of [0.7, 1.8, 2.9]) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.12, 8, 32), new THREE.MeshStandardMaterial({ color: 0xb06a2c, roughness: 0.35, metalness: 0.9 })); r.rotation.x = Math.PI / 2; r.position.y = y; r.castShadow = true; G.add(r); }
    const door = box(1.75, 3.2, 0.15, dark, G, 0.875, 1.7, 1.75); t106.door = door; t106.doorX = 2.6; door.position.x = 2.6;
    box(0.15, 3.4, 0.4, hazard, G, -1.8, 1.8, 1.8); box(0.15, 3.4, 0.4, hazard, G, 1.8, 1.8, 1.8);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshStandardMaterial({ map: C.noticeTex(['SCP-106 · KETER', '!FIELD CONTAINMENT UNIT', 'MAGNETIC SEAL · LURE ARRAY', 'NO ORGANIC MATERIAL INSIDE']), roughness: 0.7 }));
    lab.position.set(-1.82, 2.4, 0); lab.rotation.y = -Math.PI / 2; G.add(lab);
    // console, lever, generator and the cable runs between them
    const K = new THREE.Group(); K.position.copy(CON); annex.add(K); box(0.9, 1.1, 0.6, dark, K, 0, 0.55, 0);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.4), new THREE.MeshBasicMaterial({ color: 0x0d2a14 })); scr.position.set(0, 1.0, 0.31); scr.rotation.x = -0.3; K.add(scr); t106.screen = scr;
    const Lv = new THREE.Group(); Lv.position.copy(LEV); annex.add(Lv); box(0.5, 1.2, 0.5, hazard, Lv, 0, 0.6, 0);
    const arm = box(0.08, 0.9, 0.08, steel, Lv, 0, 1.4, 0); arm.rotation.z = 0.6; t106.arm = arm;
    C.place('portable_generator', GEN.x, GEN.z, 0.7, 2.2, annex);
    const cable = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
    for (const [a, b] of [[GEN, CON], [CON, CH], [LEV, CH]]) { const len = hyp(a, b), m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 6), cable); m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.05, (a.z + b.z) / 2); m.rotation.z = Math.PI / 2; m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); annex.add(m); }
    for (const [x, z, y] of [[-10, 2, 2.6], [10, 0, -2.6]]) C.place('flood_lights', c.x + x, c.z + z, y, 1, annex);
    for (let i = 0; i < 5; i++) C.place('concrete_road_barrier_02', c.x - 16 + i * 7, c.z + 14, 0, 1.5, annex);
    board(['!ANNEX C · SCP-106 BREACH', 'DO NOT LET IT TOUCH YOU', 'LURE ACTIVATION: CONSOLE', 'SEAL: LEVER, ONLY WHEN INSIDE'], 2.2, 1.35, annex, c.x - 6, c.z + 10, Math.PI);
    t106.lights = [beacon(G, -1.9, 3.8, 1.9), beacon(G, 1.9, 3.8, 1.9)];
    // where it has already been: stains across the clearing
    for (let i = 0; i < 9; i++) { const s = stain(0.8 + rr() * 1.6), p = at(c, (rr() - 0.5) * 50, (rr() - 0.5) * 40, 0.06); s.position.copy(p); }
  })();
  const oldman = holder(C.models.g106.scene, 1.95, 'y', 0); const M106 = mixerFor(C.models.g106, oldman); M106.play('Idle', 0); oldman.visible = false;
  t106.puddle = stain(0.01); t106.puddle.visible = false;
  for (let i = 0; i < 26; i++) { const s = stain(0.5 + rr() * 0.4); s.visible = false; t106.trail.push(s); }
  function rise106(p) { t106.st = 'rising'; t106.T = 2.6; t106.pos.copy(p); t106.pos.y = H(p.x, p.z); oldman.visible = true; t106.puddle.visible = true; t106.puddle.position.set(p.x, t106.pos.y + 0.07, p.z); say('s106decay', t106.pos.clone(), 1.2); if (rr() < 0.6) say('s106laugh', t106.pos.clone(), 1.0); }
  function sink106(under = 3) { t106.st = 'sinking'; t106.T = 2; t106.underT = under; say('s106decay1', t106.pos.clone(), 1); }
  function behindPlayer(r) { const back = new V3(Math.sin(foot.yaw), 0, Math.cos(foot.yaw)), a = (rr() - 0.5) * 1.4; back.applyAxisAngle(new V3(0, 1, 0), a); return foot.pos.clone().addScaledVector(back, r); }
  o106.footStart = () => {
    o106.step = Math.max(1, t106.gen ? (t106.lure ? 3 : 2) : 1); t106.hits = 0;
    if (t106.st === 'under' || !oldman.visible) { t106.st = 'under'; t106.T = 7; }
    C.radio('Annex C. The chamber is powered down. Generator first, then the lure on the console, then the seal lever once it\'s inside.', 'OVERWATCH');
    C.radio('It will come for you. Keep moving. Don\'t let it touch you. Rounds will drive it under for a bit.', 'HAMMER ACTUAL', '', 5);
  };
  o106.footEnd = () => { if (o106.state !== 'contained' && !t106.lure) { oldman.visible = false; t106.st = 'under'; t106.T = 6; t106.puddle.visible = false; } };
  function step106(dt) {
    if (o106.state === 'contained') { t106.door.position.x = lerp(t106.door.position.x, 0.875, Math.min(1, dt * 3)); return; }
    M106.mx.update(dt);
    const here = foot.active && foot.op === o106;
    const p = t106.pos;
    t106.T -= dt; t106.sinceTp += dt;
    if (t106.st === 'under') {
      if (t106.lure && t106.T <= 0) rise106(CH.clone().add(new V3(rr() * 4 - 2, 0, 9)));
      else if (here && t106.T <= 0) { const q = behindPlayer(10 + rr() * 5); t106.puddle.visible = true; t106.puddle.position.set(q.x, H(q.x, q.z) + 0.07, q.z); t106.puddle.scale.setScalar(0.2); t106.st = 'omen'; t106.T = 2; t106.omen = q; say('s106corr1', q, 0.9); }
    } else if (t106.st === 'omen') {
      t106.puddle.scale.setScalar(lerp(0.2, 1.6, 1 - t106.T / 2)); if (t106.T <= 0) rise106(t106.omen);
    } else if (t106.st === 'rising') {
      const k = 1 - t106.T / 2.6; oldman.position.set(p.x, p.y - 2.1 * (1 - smooth(0, 1, k)), p.z); M106.play('Idle', 0.3);
      t106.puddle.scale.setScalar(1.6);
      if (here) oldman.rotation.y = Math.atan2(foot.pos.x - p.x, foot.pos.z - p.z);
      if (t106.T <= 0) { t106.st = t106.lure ? 'lured' : 'stalk'; t106.sinceTp = 0; t106.far = 0; }
    } else if (t106.st === 'sinking') {
      const k = 1 - t106.T / 2; oldman.position.set(p.x, p.y - 2.1 * smooth(0, 1, k), p.z);
      if (t106.T <= 0) { oldman.visible = false; t106.puddle.visible = false; t106.st = 'under'; t106.T = t106.underT; }
    } else if (t106.st === 'stalk' || t106.st === 'lured') {
      let goal = t106.st === 'lured' ? CH : here ? foot.pos : null;
      if (t106.st === 'stalk' && !here) { sink106(6); goal = null; }
      if (goal) {
        const to = new V3(goal.x - p.x, 0, goal.z - p.z), d = to.length();
        const spd = t106.st === 'lured' ? 2.0 : D().oldman;
        if (t106.st === 'lured' && d > 25) { sink106(2); return; }          // far off: it takes the short way, through its own dimension
        if (d > (t106.st === 'lured' ? 0.15 : 0.6)) { to.divideScalar(d); p.addScaledVector(to, Math.min(d, spd * dt)); oldman.rotation.y = Math.atan2(to.x, to.z); M106.play('Walk', 0.3, spd / 1.2); }
        else { M106.play('Idle', 0.4); if (t106.st === 'lured') oldman.rotation.y = 0; }
        p.y = H(p.x, p.z); oldman.position.copy(p);
        if (t106.st === 'lured' && d < 0.5 && o106.step < 4) { o106.step = 4; C.radio('It\'s inside the chamber. PULL THE SEAL!', 'OVERWATCH', 'red'); }
        if (t106.st === 'lured' && d > 0.8 && o106.step === 4) o106.step = 3;
        // the trail
        if (p.distanceTo(t106.lastDrop) > 1.3) { const s = t106.trail[t106.trailI++ % t106.trail.length]; s.visible = true; s.position.set(p.x, p.y + 0.06, p.z); t106.lastDrop.copy(p); if (rr() < 0.25) say(pick(['s106corr1', 's106corr2']), p.clone(), 0.5); }
        // touch
        if (here && hyp(p, foot.pos) < 1.1 && C.scareT() < 0) { M106.play('Idle', 0.1); C.startJumpscare('SCP-106 took Hammer-1 into its pocket dimension', { root: oldman, headH: 1.72, yawOff: 0, sound: 's106laugh', rot: true }); }
        // it doesn't like being kept at arm's length: it goes under and comes up behind you
        if (t106.st === 'stalk') { const dd = hyp(p, foot.pos); t106.far = dd > 30 ? t106.far + dt : 0; if (t106.far > 5 || t106.sinceTp > D().tp) sink106(2.5); }
      }
    }
    // breathing when it's close
    if (here && oldman.visible && C.now() > (t106.breathAt || 0) && hyp(p, foot.pos) < 25) { say('s106breath', p.clone(), 0.9); t106.breathAt = C.now() + 3.2; }
    // the door: open until sealed; the lights spin while the lure runs
    t106.door.position.x = lerp(t106.door.position.x, 2.6, Math.min(1, dt * 2));
    t106.lights.forEach((l, i) => { l.visible = t106.lure && ((C.t() * 2 + i * 0.5) % 1) < 0.5; });
    t106.screen.material.color.setHex(t106.lure ? 0x2aff6a : t106.gen ? 0x1a5a2a : 0x0d1a10);
  }
  o106.footStep = (dt) => {
    if (o106.state === 'contained') return;
    const nG = hyp(foot.pos, GEN) < 2.6, nC = hyp(foot.pos, CON) < 2.2, nL = hyp(foot.pos, LEV) < 2.2;
    if (!t106.gen && nG) { if (holdF(true, dt, 3)) { foot.hold = 0; t106.gen = true; o106.step = 2; C.sfx('lever', 0.7, 0.7); C.radio('Generator\'s running. Chamber has power. Console next.', 'OVERWATCH', 'crew'); } }
    else if (t106.gen && !t106.lure && nC) { if (holdF(true, dt, 2.5)) { foot.hold = 0; t106.lure = true; o106.step = 3; C.sfx('switch', 0.8); C.radio('Lure array live. It\'ll hear it from anywhere. Get clear of the chamber door.', 'OVERWATCH', 'crew'); if (t106.st === 'stalk') t106.st = 'lured'; } }
    else if (t106.lure && nL) {
      if (key.KeyF) {
        if (hyp(t106.pos, CH) > 0.8 || t106.st !== 'lured') { if (!t106.toldWait) { t106.toldWait = true; C.radio('Not yet! It isn\'t inside. Seal it now and it walks straight through the door later.', 'OVERWATCH', 'red'); } }
        else if (holdF(true, dt, 2)) { foot.hold = 0; seal106(); }
      } else { foot.hold = 0; t106.toldWait = false; }
    } else if (!key.KeyF) foot.hold = 0;
    t106.arm.rotation.z = lerp(0.6, -0.6, o106.state === 'contained' ? 1 : (nL && t106.lure ? foot.hold || 0 : 0));
  };
  function seal106() {
    o106.state = 'contained'; o106.step = 5; t106.st = 'sealed'; C.sfx('lever', 1, 0.5); say('s106laugh', CH.clone(), 0.8, 0.8);
    setTimeout(() => { oldman.visible = false; }, 1600);
    C.radio('SEAL ENGAGED. Magnetic field up. It\'s pacing in there... it can\'t get through. SCP-106 is contained.', 'OVERWATCH', 'crew');
    C.radio('Nice work, Hammer-1. Back to the bird.', 'HAMMER ACTUAL', '', 4);
    C.contained(o106);
  }
  o106.canExit = () => true;
  o106.onShot = (dir) => {
    if (!oldman.visible || (t106.st !== 'stalk' && t106.st !== 'lured')) return;
    const rel = t106.pos.clone().add(new V3(0, 1.1, 0)).sub(camera.position), along = rel.dot(dir);
    if (along > 0 && along < 250 && rel.clone().addScaledVector(dir, -along).length() < 0.9) {
      t106.hits++; if (t106.st === 'stalk' && t106.hits >= 10) { t106.hits = 0; sink106(12); say('s106laugh', t106.pos.clone(), 1); C.radio('It went under! Twelve seconds, maybe. GO!', 'HAMMER ACTUAL', 'red'); }
    }
  };
  o106.blocks = (x, z) => Math.hypot(x - CH.x, z - CH.z) < 2.3 && z < CH.z + 1.6;
  o106.kit = () => [['1', 'TASKS', `${[t106.gen, t106.lure, o106.state === 'contained'].filter(Boolean).length}/3`], ['2', 'M4A1', C.ammoText()], ['3', '—', '']];
  o106.target = () => (!t106.gen ? { pos: GEN, label: 'GENERATOR' } : !t106.lure ? { pos: CON, label: 'CONSOLE' } : o106.state !== 'contained' ? { pos: LEV, label: 'SEAL LEVER' } : { pos: CH, label: 'CHAMBER' });
  o106.hud = (g, W, Hh, d) => {
    const near = oldman.visible ? hyp(t106.pos, foot.pos) : 99;
    if (near < 12) { const k = 1 - near / 12, vg = g.createRadialGradient(W / 2, Hh / 2, Math.min(W, Hh) * 0.2, W / 2, Hh / 2, Math.max(W, Hh) * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(10,14,4,${0.9 * k})`); g.fillStyle = vg; g.fillRect(0, 0, W, Hh); }
    const nG = hyp(foot.pos, GEN) < 2.6, nC = hyp(foot.pos, CON) < 2.2, nL = hyp(foot.pos, LEV) < 2.2;
    let prompt = '';
    if (o106.state === 'contained') prompt = 'CONTAINED · WALK BACK TO THE HELICOPTER';
    else if (t106.st === 'omen') prompt = 'SOMETHING IS COMING UP THROUGH THE GROUND';
    else if (!t106.gen) prompt = nG ? 'HOLD F · START THE GENERATOR' : 'GET TO THE GENERATOR';
    else if (!t106.lure) prompt = nC ? 'HOLD F · ARM THE LURE' : 'GET TO THE CHAMBER CONSOLE';
    else prompt = t106.st === 'lured' && hyp(t106.pos, CH) < 0.8 ? (nL ? 'HOLD F · SEAL IT IN' : 'IT\'S INSIDE · GET TO THE SEAL LEVER') : 'WAIT AT THE LEVER UNTIL IT\'S INSIDE';
    g.font = `600 ${11 * d}px ${C.MONO}`; g.fillStyle = near < 8 ? '#ff4a3d' : '#cfe0d3';
    if (oldman.visible && t106.st !== 'sinking') g.fillText(`SCP-106 · ${Math.round(near)} m`, W / 2, 74 * d);
    return { prompt, bar: foot.hold > 0 ? foot.hold : 0, header: ['SCP-106 · DON\'T LET IT TOUCH YOU', near < 8 ? '#ff4a3d' : '#8dffa0'] };
  };

  // ═════════════════════════════ SCP-682 · the acid tank ═════════════════════════════
  const o682 = { id: '682', name: 'SCP-682', nick: 'Hard-to-Destroy Reptile', cls: 'Keter', site: S.BASIN, lzR: 0, state: 'loose', step: 0, air: true,
    steps: ['It wakes when you fly within 900 m of its lair (or soon on its own)', 'Get it chasing you: 100–450 ft above the ground, within 500 m', 'Lead it to the acid tank west of the road', 'Hover over the tank until it climbs in', 'It must not reach the forward base'],
    rule: 'Can\'t be killed. Hates all life. Acid only slows it down. Keep out of its reach.' };
  ops.push(o682);
  const tankG = new THREE.Group(); scene.add(tankG);
  const TANK_R = 21;
  const acidU = { t: C.uTime, k: { value: 0 } };
  let lid = null; const steam = [];
  (function buildTank() {
    const c = S.BASIN;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(TANK_R + 0.6, TANK_R + 0.6, 2.6, 64, 1, true), concrete); wall.material = concrete.clone(); wall.material.side = THREE.DoubleSide;
    wall.position.set(c.x, c.y + 0.4, c.z); wall.castShadow = wall.receiveShadow = true; tankG.add(wall);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(TANK_R + 0.6, 0.45, 8, 64), concrete); rim.rotation.x = Math.PI / 2; rim.position.set(c.x, c.y + 1.7, c.z); tankG.add(rim);
    const acid = new THREE.Mesh(new THREE.CircleGeometry(TANK_R + 0.5, 64), new THREE.MeshStandardMaterial({ color: 0x6f9a12, emissive: 0x2c5a04, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.1 }));
    acid.material.onBeforeCompile = (sh) => { sh.uniforms.uT = C.uTime; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 q = vNormal.xy; float b = sin(gl_FragCoord.x*0.05 + uT*1.7)*sin(gl_FragCoord.y*0.047 - uT*1.3); totalEmissiveRadiance *= 0.8 + 0.4*b; }`); };
    acid.rotation.x = -Math.PI / 2; acid.position.set(c.x, c.y + 1.0, c.z); tankG.add(acid);
    lid = new THREE.Mesh(new THREE.CylinderGeometry(TANK_R + 0.4, TANK_R + 0.4, 0.4, 48), steel); lid.position.set(c.x + TANK_R * 2.4, c.y + 1.9, c.z); lid.castShadow = true; tankG.add(lid);
    const hz = new THREE.Mesh(new THREE.CylinderGeometry(TANK_R + 0.62, TANK_R + 0.62, 0.5, 64, 1, true), hazard); hz.material = hazard.clone(); hz.material.map = hazTex.clone(); hz.material.map.repeat.set(30, 1); hz.material.map.needsUpdate = true; hz.material.side = THREE.DoubleSide; hz.position.set(c.x, c.y + 1.2, c.z); tankG.add(hz);
    const hm = C.fitModel(C.models.gHaz.scene.clone(true), 1.8);
    [[30, 8, -1.8], [27, -12, -1.2], [-29, 6, 1.6]].forEach(([x, z, r]) => { const h = hm.clone(); h.position.set(c.x + x, H(c.x + x, c.z + z), c.z + z); h.rotation.y = r; tankG.add(h); });
    for (const [x, z, y] of [[32, 0, -1.5], [-30, -10, 1.3]]) C.place('flood_lights', c.x + x, c.z + z, y, 1, tankG);
    for (let i = 0; i < 6; i++) C.place('Barrel_01', c.x + 34 + (i % 3) * 0.8, c.z - 6 + Math.floor(i / 3) * 0.8, rr() * 6, 1.05, tankG);
    board(['!SCP-682 · ACID CONTAINMENT', 'HYDROCHLORIC ACID · 40 m³', 'DO NOT APPROACH THE RIM', 'LID CREW STAND BY'], 2.4, 1.5, tankG, c.x + 30, c.z + 14, -1.9);
    const sm = new THREE.SpriteMaterial({ map: C.glowTex, color: 0xd6e6c0, transparent: true, depthWrite: false, opacity: 0.18 });
    for (let i = 0; i < 22; i++) { const s = new THREE.Sprite(sm.clone()); s.userData = { a: rr() * 6.28, r: rr() * TANK_R * 0.9, t: rr() }; tankG.add(s); steam.push(s); }
  })();
  // the reptile: a static mesh, so the gait is in the vertex shader (legs trot, spine snakes, tail lashes)
  const lizard = holder(C.models.g682.scene, 22, 'x', Math.PI / 2);
  const U682 = { walk: { value: 0 }, amp: { value: 0 }, t: C.uTime };
  lizard.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone(); o.material.roughness = 0.72; o.material.envMapIntensity = 0.7; o.material.color.multiplyScalar(1.45);
    const pb = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox);
    const mn = pb.min, mx = pb.max, cx = (mn.x + mx.x) / 2, cy = (mn.y + mx.y) / 2, lh = (mx.x - mn.x) / 2, zh = mx.z - mn.z, L = mx.x - mn.x;
    o.material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uWalk: U682.walk, uAmp: U682.amp, uT: U682.t });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWalk, uAmp, uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 p = position;
          float hgt = (p.z - ${mn.z.toFixed(3)}) / ${zh.toFixed(3)};
          float lx = (p.x - ${cx.toFixed(3)}) / ${lh.toFixed(3)};          // -1 head .. +1 tail
          float side = sign(p.y - ${cy.toFixed(3)});
          float legW = (1.0 - smoothstep(0.04, 0.45, hgt)) * (1.0 - smoothstep(0.55, 0.8, abs(lx)));
          float ph = uWalk + (lx < 0.0 ? 0.0 : 3.14159) + (side > 0.0 ? 0.0 : 3.14159);
          transformed.x += sin(ph) * ${(L * 0.07).toFixed(3)} * legW * uAmp;
          transformed.z += max(0.0, cos(ph)) * ${(zh * 0.16).toFixed(3)} * legW * uAmp;
          float tail = smoothstep(0.25, 1.0, lx);
          transformed.y += sin(lx * 3.2 - uWalk) * ${(L * 0.018).toFixed(3)} * uAmp + tail * tail * sin(uT * 1.6 + lx * 4.0) * ${(L * 0.05).toFixed(3)};
          transformed.z += (1.0 - smoothstep(-1.0, -0.6, lx)) * sin(uT * 2.3) * ${(zh * 0.04).toFixed(3)};
        }`);
    };
    o.material.customProgramCacheKey = () => 'scp682-gait';
  });
  const LAIR = S.S682.clone(); LAIR.y = H(LAIR.x, LAIR.z); lizard.position.copy(LAIR);
  const t682 = { st: 'dormant', spd: 0, roarAt: 30, lostT: 0, last: null, leap: 0, sink: 0, warned: {} };
  function roar() { const h = say('s682roar', lizard.position, 2.2, 0.9 + rr() * 0.15); if (h) { try { h.s.stop(C.ctxTime() + 4.5); } catch (e) { /* offline ctx */ } } const d = camera.position.distanceTo(lizard.position); C.addShake(clamp(1 - d / 400, 0, 1) * 0.6); }
  function step682(dt) {
    const p = lizard.position, st = t682.st;
    U682.walk.value += dt * t682.spd * 0.55; U682.amp.value = lerp(U682.amp.value, clamp(t682.spd / 6, 0, 1), Math.min(1, dt * 3));
    steam.forEach((s) => { s.userData.t += dt * 0.25; const k = s.userData.t % 1, c = S.BASIN; s.position.set(c.x + Math.cos(s.userData.a) * s.userData.r, c.y + 1.2 + k * 7, c.z + Math.sin(s.userData.a) * s.userData.r); s.scale.setScalar(3 + k * 7); s.material.opacity = (1 - k) * (0.12 + (st === 'trapped' ? 0.3 : 0)); });
    if (o682.state === 'contained') { lid.position.lerp(new V3(S.BASIN.x, S.BASIN.y + 1.9, S.BASIN.z), Math.min(1, dt * 0.5)); return; }
    const hd = hyp(heli.pos, p), agl = heli.pos.y - H(heli.pos.x, heli.pos.z), dFob = hyp(p, S.FOB);
    if (st === 'dormant') {
      if (hd < 900 || C.t() > D().wake) { t682.st = 'roam'; roar(); C.radio(hd < 900 ? 'Movement in the lair. SCP-682 is up. It\'s seen you.' : 'Overwatch to all units: SCP-682 is moving. Heading for the forward base.', 'OVERWATCH', 'red'); o682.step = 1; }
      return;
    }
    if (C.t() > t682.roarAt) { roar(); t682.roarAt = C.t() + 16 + rr() * 14; }
    let goal = null, want = 0;
    const canSee = hd < 520 && agl < 150 && !heli.crashed && !foot.active;
    if (st === 'trapped') {
      t682.sink += dt; p.y = lerp(p.y, S.BASIN.y + 1 - 3.2, Math.min(1, dt * 0.6)); t682.spd = 0.5;
      if (t682.sink > 9) { o682.state = 'contained'; o682.step = 4; C.radio('Lid\'s on. It\'s down in the acid, regenerating slower than it dissolves. SCP-682 is contained.', 'OVERWATCH', 'crew'); C.radio('That\'s the big one. Outstanding flying, HAMMER 2.', 'HAMMER ACTUAL', '', 4); C.contained(o682); }
      lizard.position.copy(p); return;
    }
    if (canSee) { if (st !== 'chase') { t682.st = 'chase'; o682.step = Math.max(o682.step, 2); C.radio('It\'s locked onto us. It\'s following the aircraft. Lead it to the tank!', 'HAMMER ACTUAL', 'red'); } t682.lostT = 0; t682.last = heli.pos.clone(); }
    else if (st === 'chase') { t682.lostT += dt; if (agl >= 150 && !t682.warned.high) { t682.warned.high = true; C.radio('Too high, it\'s lost sight of us. Come down below four-fifty feet.', 'CREW CHIEF', 'crew'); } if (t682.lostT > 12) { t682.st = 'roam'; t682.warned.high = false; C.radio('It\'s lost us. It\'s going back toward the base.', 'OVERWATCH', 'red'); } }
    if (t682.st === 'chase') { goal = t682.last; want = hd < 30 ? 6 : 20; }
    else { goal = S.FOB; want = D().fobWalk; }
    if (goal) {
      const to = new V3(goal.x - p.x, 0, goal.z - p.z), d = to.length();
      t682.spd = lerp(t682.spd, d > 6 ? want : 0, Math.min(1, dt * 0.8));
      if (d > 1) { to.divideScalar(d); p.addScaledVector(to, Math.min(d, t682.spd * dt)); const yaw = Math.atan2(to.x, to.z); let dy = ((yaw - lizard.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; lizard.rotation.y += dy * Math.min(1, dt * 1.6); }
    }
    p.y = H(p.x, p.z) + (hyp(p, S.BASIN) < TANK_R + 1 ? 1.0 : 0);
    // the strike: it rears up and takes the tail off anything low enough
    if (t682.leap > 0) { t682.leap -= dt; lizard.rotation.x = -0.45 * Math.sin((1 - t682.leap / 1.2) * Math.PI); p.y += 7 * Math.sin((1 - t682.leap / 1.2) * Math.PI); }
    else { lizard.rotation.x = 0; if (!heli.crashed && !foot.active && hd < 26 && agl < D().reach) { t682.leap = 1.2; roar(); C.crashOut('SCP-682 reared up and tore the tail off!'); } }
    lizard.position.copy(p);
    // into the acid
    if (hyp(p, S.BASIN) < TANK_R - 4) { t682.st = 'trapped'; t682.sink = 0; o682.step = 3; roar(); C.radio('IT\'S IN THE ACID! Lid crew, GO GO GO!', 'OVERWATCH', 'red'); }
    if (t682.st === 'chase' && hyp(p, S.BASIN) < 300) o682.step = 3;
    // the base
    if (dFob < 1300 && !t682.warned.f1) { t682.warned.f1 = true; C.radio('SCP-682 is 1.3 kilometres from the forward base. Somebody draw it off!', 'OVERWATCH', 'red'); }
    if (dFob < 500 && !t682.warned.f2) { t682.warned.f2 = true; C.radio('It\'s at the wire in a minute. HAMMER 2, get its attention NOW!', 'OVERWATCH', 'red'); }
    if (dFob < 150) C.endMission(false, 'SCP-682 overran the forward base');
  }
  o682.target = () => (t682.st === 'dormant' ? { pos: LAIR, label: 'SCP-682 LAIR' } : t682.st === 'chase' ? { pos: S.BASIN, label: 'ACID TANK' } : { pos: lizard.position, label: 'SCP-682' });
  o682.heliWarn = (warn) => {
    if (t682.st === 'dormant' || o682.state === 'contained') return;
    const hd = Math.round(hyp(heli.pos, lizard.position)), agl = heli.pos.y - H(heli.pos.x, heli.pos.z);
    if (t682.st === 'trapped') { warn.push(['SCP-682 IN THE ACID · LID GOING ON', '#8dffa0']); return; }
    if (hd < 70 && agl < D().reach + 12) warn.push(['CLIMB! SCP-682 CAN REACH YOU', '#ff4a3d']);
    else if (t682.st === 'chase') warn.push([`SCP-682 FOLLOWING · ${hd} m · TANK ${(hyp(heli.pos, S.BASIN) / 1000).toFixed(1)} km`, '#ffb347']);
    else if (hd < 2500) warn.push([`SCP-682 ${hd} m · ${agl > 150 ? 'TOO HIGH FOR IT TO SEE YOU' : 'NOT FOLLOWING'}`, '#ffcf4a']);
  };

  // ═════════════════════════════ SCP-2006 · the old Kettle drive-in ═════════════════════════════
  // It wants to scare you more than anything, and it becomes whatever it thinks is scariest: here, the other escapees.
  // Give it the reaction it wants (look at it, hold F), and it gets attached. Then show it a cheap monster film, scream at the
  // right moments, and it copies the rubber-suit monster instead: harmless, delighted, and happy to walk into a trailer.
  const o2006 = { id: '2006', name: 'SCP-2006', nick: 'Too Spooky', cls: 'Keter', site: S.S2006, lzR: 200, state: 'loose', step: 0,
    steps: ['Land at the old drive-in', 'When it shows itself, look at it and ACT SCARED: hold F (0/3)', 'It\'s following you. Start the film: hold F at the projection booth', 'Watch the film. Scream (hold F) every time the monster jumps', 'It walks into the trailer. Hold F at the trailer door', 'Walk back to the helicopter'],
    rule: 'It wants to scare you more than anything. Give it what it wants.' };
  ops.push(o2006);
  const drive = new THREE.Group(); scene.add(drive);
  const L = (dx, dz, up = 0) => at(S.S2006, dx, dz, up);
  const SCREEN_C = L(0, -62), WATCH = L(0, -34), BOOTH = L(0, 24), BOOTH_DOOR = L(0, 28.4), TR_C = L(-38, -46), TR_DOOR = L(-30.4, -46), TR_IN = L(-36.5, -46), TR_MOUTH = L(-31.2, -46);
  const film = { on: false, t: 0, hits: 0, beat: -1, beatHold: 0, beatDone: false, done: false, draw: 0, snd: null };
  const BEATS = [10.5, 17.5, 24.5], FILM_LEN = 31;
  const filmCv = document.createElement('canvas'); filmCv.width = 512; filmCv.height = 216; const fg = filmCv.getContext('2d');
  const filmTex = new THREE.CanvasTexture(filmCv); filmTex.colorSpace = THREE.SRGBColorSpace;
  // the drive-in's monster: big round body, googly eyes, claws up, and a zipper you can see from the back row
  function drawMon(g, x, y, s, lunge) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = '#2a2a2a'; g.beginPath(); g.ellipse(0, -46, 30, 40, 0, 0, 7); g.fill();                 // body
    g.beginPath(); g.ellipse(0, -96, 22, 19, 0, 0, 7); g.fill();                                           // head
    for (const sx of [-1, 1]) {                                                                             // arms up, claws out
      g.lineWidth = 9; g.strokeStyle = '#2a2a2a'; g.beginPath(); g.moveTo(sx * 24, -66); g.quadraticCurveTo(sx * 46, -80, sx * 40, -112); g.stroke();
      g.lineWidth = 3; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(sx * 40, -112); g.lineTo(sx * 40 + k * 7, -124); g.stroke(); }
    }
    g.fillStyle = '#2a2a2a'; g.fillRect(-20, -12, 12, 14); g.fillRect(8, -12, 12, 14);                       // feet
    for (const sx of [-1, 1]) { g.fillStyle = '#eee'; g.beginPath(); g.arc(sx * 9, -102, 8, 0, 7); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(sx * 9 + Math.sin(film.t * 9 + sx) * 3, -100 + Math.cos(film.t * 7) * 2, 3.6, 0, 7); g.fill(); }
    g.strokeStyle = '#eee'; g.lineWidth = 2; g.beginPath(); for (let k = -10; k <= 10; k += 4) { g.lineTo(k, -86 + (k % 8 === 0 ? 4 : 0)); } g.stroke();   // teeth
    if (lunge) { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(-60, -140, 120, 150); }
    g.restore();
  }
  function drawFilm(t) {
    const g = fg, W = 512, Hh = 216; g.globalAlpha = 1;
    if (t < 3) {                                                                   // academy leader
      g.fillStyle = '#8a8a86'; g.fillRect(0, 0, W, Hh); const k = t % 1;
      g.fillStyle = '#5a5a56'; g.beginPath(); g.moveTo(W / 2, Hh / 2); g.arc(W / 2, Hh / 2, 150, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.fill();
      g.strokeStyle = '#eee'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, Hh / 2, 80, 0, 7); g.stroke(); g.beginPath(); g.arc(W / 2, Hh / 2, 64, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(0, Hh / 2); g.lineTo(W, Hh / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, Hh); g.stroke();
      g.fillStyle = '#111'; g.font = 'bold 88px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(3 - Math.floor(t)), W / 2, Hh / 2 + 4);
    } else if (t < 7) {                                                            // title card
      g.fillStyle = '#151515'; g.fillRect(0, 0, W, Hh); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#e8e6df'; g.font = 'bold 21px Georgia, serif'; g.fillText('KETTLE PICTURES presents', W / 2, 44);
      const wob = Math.sin(t * 5) * 2; g.font = 'italic bold 44px Georgia, serif'; g.fillText('THE THING', W / 2, 98 + wob); g.fillText('FROM KETTLE LAKE!', W / 2, 146 - wob);
      g.font = '15px Georgia, serif'; g.fillText('in glorious SPOOK-O-VISION', W / 2, 190);
    } else if (t < 28) {                                                           // the picture
      g.fillStyle = '#3c3c3a'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#6a6a66'; g.beginPath(); g.arc(410, 46, 22, 0, 7); g.fill();
      g.fillStyle = '#1d1d1c'; g.fillRect(0, 160, W, 56); for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 64 - 20, 160); g.lineTo(i * 64 + 12, 92 + (i % 3) * 14); g.lineTo(i * 64 + 44, 160); g.fill(); }
      g.fillStyle = '#121212'; g.fillRect(70, 138, 64, 18); g.fillRect(84, 126, 34, 14); g.beginPath(); g.arc(84, 158, 7, 0, 7); g.arc(122, 158, 7, 0, 7); g.fill();   // the couple's car
      const b = BEATS.find((x) => t >= x && t < x + 1.5);
      if (b != null) {
        const k = smooth(0, 0.25, t - b); drawMon(g, W / 2, Hh + 20 + k * 70, 0.9 + k * 1.9, true);
        g.fillStyle = '#f2f0e8'; g.font = 'italic bold 40px Georgia, serif'; g.textAlign = 'center'; g.fillText(['AAARGH!', 'RAAAWR!', 'GRAAAH!'][BEATS.indexOf(b)], W / 2, 44);
      } else { const p = ((t - 7) % 7) / 7; drawMon(g, -40 + p * (W + 80), 168 + Math.abs(Math.sin(t * 6)) * -4, 0.55, false); }
    } else {
      g.fillStyle = '#151515'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#e8e6df'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic bold 48px Georgia, serif'; g.fillText('THE END?', W / 2, Hh / 2);
    }
    // old print: grain, scratches, gate flicker
    for (let i = 0; i < 260; i++) { const c = rr() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${c},${c},${c},${rr() * 0.22})`; g.fillRect(rr() * W, rr() * Hh, 1.5, 1.5); }
    g.fillStyle = 'rgba(240,240,230,.28)'; for (let i = 0; i < 2; i++) if (rr() < 0.5) g.fillRect(rr() * W, 0, 1, Hh);
    g.fillStyle = `rgba(0,0,0,${rr() * 0.12})`; g.fillRect(0, 0, W, Hh);
    filmTex.needsUpdate = true;
  }
  function blankScreen(msg) { fg.fillStyle = '#d7d4ca'; fg.fillRect(0, 0, 512, 216); for (let i = 0; i < 900; i++) { fg.fillStyle = `rgba(80,74,60,${rr() * 0.16})`; fg.fillRect(rr() * 512, rr() * 216, 2 + rr() * 6, 2); } for (let i = 0; i < 12; i++) { fg.fillStyle = `rgba(90,80,60,${0.05 + rr() * 0.08})`; fg.fillRect(rr() * 512, 0, 3 + rr() * 10, 216); } if (msg) { fg.fillStyle = '#2a2722'; fg.font = 'bold 30px Georgia, serif'; fg.textAlign = 'center'; fg.textBaseline = 'middle'; fg.fillText(msg, 256, 108); } filmTex.needsUpdate = true; }
  blankScreen();
  const trailer = { door: null, close: 0 };
  let beam = null;
  (function buildDriveIn() {
    const D0 = new THREE.Group(); D0.position.set(S.S2006.x, 0, S.S2006.z); drive.add(D0);
    const gy = (dx, dz) => H(S.S2006.x + dx, S.S2006.z + dz);
    const paint = new THREE.MeshStandardMaterial({ color: 0x6d6a63, roughness: 0.9 }), wood = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.85 });
    // the screen: weathered board on a steel lattice
    const sy = gy(0, -62);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(26, 11), new THREE.MeshBasicMaterial({ map: filmTex, toneMapped: false, color: 0xd9d6cc })); scr.position.set(0, sy + 10.5, -61.7); D0.add(scr);
    box(26.8, 11.8, 0.3, paint, D0, 0, sy + 10.5, -62.0);
    for (const x of [-12, -6, 0, 6, 12]) { box(0.35, 16.5, 0.35, steel, D0, x, sy + 8.25, -63.2); box(0.2, 0.2, 5, steel, D0, x, sy + 5, -64.6).rotation.x = 0.9; }
    for (const y of [3, 8, 13]) box(26, 0.2, 0.2, steel, D0, 0, sy + y + 2, -63.2);
    // speaker posts in curved rows, a few abandoned cars
    for (const z of [-40, -28, -16, -4]) for (let x = -27; x <= 27; x += 9) {
      const xx = x * (1 + (z + 40) * 0.004), y = gy(xx, z);
      box(0.12, 1.2, 0.12, steel, D0, xx, y + 0.6, z); box(0.36, 0.28, 0.14, dark, D0, xx, y + 1.28, z - 0.02);
    }
    const carCols = [0x8a2f24, 0x2f5c7a, 0xc9b98a, 0x3f6a3a, 0x6b5a7a, 0xb3681f];
    [[-13.5, -34], [4.5, -22], [22, -34], [-22, -10], [13.5, -10], [-4.5, 2]].forEach(([x, z], i) => {
      const y = gy(x, z), c = new THREE.Group(); c.position.set(x, y, z); c.rotation.y = (rr() - 0.5) * 0.2; D0.add(c);
      const body = new THREE.MeshStandardMaterial({ color: carCols[i], roughness: 0.55, metalness: 0.3 }), glass = new THREE.MeshStandardMaterial({ color: 0x1a2024, roughness: 0.15, metalness: 0.4 });
      box(1.9, 0.7, 4.6, body, c, 0, 0.62, 0); box(1.7, 0.6, 2.2, glass, c, 0, 1.25, 0.2); box(1.72, 0.08, 2.0, body, c, 0, 1.58, 0.2);
      for (const [wx, wz] of [[-0.95, 1.5], [0.95, 1.5], [-0.95, -1.5], [0.95, -1.5]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 14), dark); w.rotation.z = Math.PI / 2; w.position.set(wx, 0.34, wz); c.add(w); }
    });
    // projection booth, window toward the screen
    const by = gy(0, 24), bm = new THREE.MeshStandardMaterial({ color: 0xb9b2a2, roughness: 0.9 });
    box(8, 4.2, 6, bm, D0, 0, by + 2.1, 24); box(8.6, 0.35, 6.6, dark, D0, 0, by + 4.35, 24); box(2.4, 1, 0.1, new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.2 }), D0, 0, by + 3, 20.97);
    box(1.2, 2.2, 0.1, wood, D0, 0, by + 1.1, 27.03);
    board(['PROJECTION', 'FILM LOADED BY OVERWATCH', '!HOLD F AT THE DOOR TO RUN IT', 'SCREAM AT THE SCARY PARTS'], 1.8, 1.12, drive, S.S2006.x + 2.6, S.S2006.z + 28.8, 0, 1.0);
    // marquee by the entrance, facing the road
    const mq = C.canvasTex(512, 256, (g) => { g.fillStyle = '#efe9d6'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#b8241a'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#efe9d6'; g.font = 'bold 44px Georgia, serif'; g.textAlign = 'center'; g.fillText('KETTLE DRIVE-IN', 256, 47); g.fillStyle = '#16140f'; g.font = 'bold 30px Helvetica, Arial'; g.fillText('TONITE: THE THING FROM', 256, 120); g.fillText('KETTLE LAKE', 256, 160); g.font = 'bold 22px Helvetica, Arial'; g.fillStyle = '#b8241a'; g.fillText('CLOSED · ORDER 05-ΔS', 256, 220); });
    const my = gy(52, 40); for (const zz of [36.8, 43.2]) box(0.3, 7, 0.3, steel, D0, 52, my + 3.5, zz);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.4, 7.2), [new THREE.MeshStandardMaterial({ map: mq, roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: mq, roughness: 0.7 }), paint, paint, paint, paint]); sign.position.set(52, my + 6.2, 40); sign.castShadow = true; D0.add(sign);
    box(2.2, 2.6, 2.2, new THREE.MeshStandardMaterial({ color: 0xcfc7b2, roughness: 0.85 }), D0, 46, gy(46, 32) + 1.3, 32);
    // the containment trailer: white box, door at the east end, Foundation markings
    const ty = gy(-38, -46), white = new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.55, metalness: 0.2 });
    const tr = new THREE.Group(); tr.position.set(-38, ty, -46); D0.add(tr);
    box(12, 0.15, 2.6, dark, tr, 0, 0.55, 0); box(12, 2.6, 0.08, white, tr, 0, 1.95, -1.3); box(12, 2.6, 0.08, white, tr, 0, 1.95, 1.3); box(0.08, 2.6, 2.6, white, tr, -6, 1.95, 0); box(12.1, 0.1, 2.7, white, tr, 0, 3.3, 0);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(11.8, 2.5, 2.5), new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.9, side: THREE.BackSide })); inner.position.set(0, 1.92, 0); tr.add(inner);
    for (const wz of [-1.0, 1.0]) for (const wx of [-4, -2.8]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.25, 14), dark); w.rotation.x = Math.PI / 2; w.position.set(wx, 0.4, wz * 1.4); tr.add(w); }
    const logo = C.decal(C.canvasTex(256, 256, (g) => C.drawLogo(g, 128, 128, 100, '#16140f')), 1.8, 1.8); logo.position.set(1.5, 2.1, 1.35); tr.add(logo);
    const nt = C.decal(C.canvasTex(512, 128, (g) => { g.fillStyle = '#16140f'; g.font = 'bold 54px Helvetica, Arial'; g.fillText('SCP-2006 · SCREENING ROOM', 10, 80); }), 5, 1.25); nt.position.set(-2.6, 2.4, 1.35); tr.add(nt);
    const door = new THREE.Group(); door.position.set(6.0, 0.62, -1.3); tr.add(door); box(0.08, 2.6, 2.6, white, door, 0.04, 1.3, 1.3); box(0.12, 0.12, 1.6, steel, door, 0.12, 1.3, 1.3);
    door.rotation.y = 1.75; trailer.door = door;
    board(['!SCP-2006 · KETER', 'BE SCARED OF IT.', 'IT WANTS A REACTION.', 'DO NOT LAUGH AT IT.'], 1.8, 1.12, drive, S.S2006.x - 24, S.S2006.z - 40, Math.PI / 2 + 0.4);
    const X0 = S.S2006.x, Z0 = S.S2006.z; C.place('flood_lights', X0 - 28, Z0 - 36, 2.4, 1, drive); C.place('Barrel_01', X0 + 30, Z0 + 12, 0, 1, drive); C.place('old_tyre', X0 - 40, Z0 + 6, 0.4, 1, drive); C.place('concrete_road_barrier_02', X0 + 40, Z0 + 46, 0.2, 1, drive);
    // the projector beam
    const p0 = new V3(S.S2006.x, by + 3, S.S2006.z + 21), p1 = new V3(S.S2006.x, sy + 10.5, S.S2006.z - 61.6), len = p0.distanceTo(p1);
    const bg = new THREE.CylinderGeometry(0.25, 7, len, 24, 1, true); bg.translate(0, -len / 2, 0); bg.rotateX(-Math.PI / 2);
    beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xe8e2cc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.copy(p0); beam.lookAt(p1); beam.rotateY(Math.PI); scene.add(beam); beam.visible = false;
  })();
  o2006.blocks = (x, z) => {
    const lx = x - S.S2006.x, lz = z - S.S2006.z;
    return (Math.abs(lx) < 4.4 && Math.abs(lz - 24) < 3.4) || (Math.abs(lx + 38) < 6.2 && Math.abs(lz + 46) < 1.6) || (Math.abs(lx) < 13.5 && Math.abs(lz + 62.5) < 1.2);
  };
  // its borrowed shapes: real copies of the other escapees with a shimmer that isn't quite right
  const spookU = { uT: { value: 0 }, uGlow: { value: 1 } };
  function spookMat(old) {
    if (Array.isArray(old)) return old.map(spookMat);
    const m = new THREE.MeshStandardMaterial({ map: old.map || null, normalMap: old.normalMap || null, color: old.color ? old.color.clone() : 0xffffff, roughness: 0.72, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = spookU.uT; sh.uniforms.uGlow = spookU.uGlow;
      sh.fragmentShader = 'uniform float uT;\nuniform float uGlow;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float fr = pow(1.0 - abs(dot(normal, geometryViewDir)), 2.4); float scan = 0.5 + 0.5 * sin(uT * 7.0 + gl_FragCoord.y * 0.09);
          totalEmissiveRadiance += vec3(0.55, 0.2, 1.0) * (fr * 1.25 + scan * 0.08) * uGlow; }`);
    };
    m.customProgramCacheKey = () => 'scp2006-shimmer';
    return m;
  }
  const FORMS = {};
  function addForm(id, gl, size, axis, yaw, o) {
    if (!gl) return;
    const cl = SkeletonUtils.clone(gl.scene); cl.position.set(0, 0, 0); cl.rotation.set(0, 0, 0); cl.scale.setScalar(1);
    cl.traverse((m) => { if (m.isMesh) { m.material = spookMat(m.material); m.visible = true; } });
    const root = holder(cl, size, axis, yaw); root.visible = false;
    root.traverse((m) => { if (m.isMesh && m.material) { m.material.metalness = 0; } });
    FORMS[id] = { id, root, mx: gl.animations && gl.animations.length ? mixerFor(gl, root) : null, ...o };
  }
  const a096 = C.models.g096 && C.models.g096.animations.map((c) => c.name);
  addForm('939', C.models.g939, 3.4, 'z', 0, { anim: 'Attack 1', walk: 'Walk', snd: 's939alert1', rate: 0.9, headH: 1.0, fwd: 1.55, label: 'SCP-939' });
  addForm('106', C.models.g106, 1.95, 'y', 0, { anim: 'Walk', walk: 'Walk', snd: 's106laugh', rate: 0.82, headH: 1.75, label: 'SCP-106' });
  addForm('173', C.models.g173, 2.1, 'y', Math.PI, { snd: 's173rattle1', rate: 0.88, headH: 1.9, still: true, label: 'SCP-173' });
  addForm('096', C.models.g096, 2.9 * 1.12, 'y', 0, { anim: a096 && (a096.find((n) => /panik/i.test(n)) || a096[0]), walk: a096 && a096.find((n) => /walk|run/i.test(n)), snd: 's96trig', rate: 1.06, headH: 2.6, label: 'SCP-096' });
  addForm('682', C.models.g682, 9, 'x', Math.PI / 2, { snd: 's682roar', rate: 1.4, headH: 1.4, still: true, label: 'a small SCP-682' });
  const FORM_IDS = Object.keys(FORMS);
  // what it turns into at the end: a man in a rubber suit, more or less
  const rubber = (function buildRubber() {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const skin = new THREE.MeshStandardMaterial({ color: 0x5c9440, roughness: 0.42, metalness: 0 }), belly = new THREE.MeshStandardMaterial({ color: 0xb2bd63, roughness: 0.5 });
    const white = new THREE.MeshStandardMaterial({ color: 0xfbfbf6, roughness: 0.25 }), black = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.3 }), zip = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.3, metalness: 0.9 });
    const M = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, par = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; par.add(m); return m; };
    M(new THREE.CapsuleGeometry(0.5, 0.75, 6, 16), skin, 0, 1.15, 0, 1, 1, 0.85);
    M(new THREE.SphereGeometry(0.42, 16, 12), belly, 0, 1.05, 0.22, 0.9, 1.25, 0.55);
    const head = M(new THREE.SphereGeometry(0.4, 18, 14), skin, 0, 2.0, 0.05, 1.1, 0.9, 1);
    M(new THREE.SphereGeometry(0.24, 14, 10), skin, 0, 1.9, 0.36, 1.2, 0.7, 1);
    for (let i = 0; i < 4; i++) M(new THREE.ConeGeometry(0.09, 0.32, 8), belly, 0, 2.38 - i * 0.28, -0.12 - i * 0.12, 1, 1, 1).rotation.x = -0.5 - i * 0.25;
    const pupils = [];
    for (const sx of [-1, 1]) { M(new THREE.SphereGeometry(0.13, 14, 10), white, sx * 0.17, 2.16, 0.33); pupils.push(M(new THREE.SphereGeometry(0.055, 10, 8), black, sx * 0.17, 2.16, 0.45)); }
    for (let k = -2; k <= 2; k++) M(new THREE.ConeGeometry(0.035, 0.09, 6), white, k * 0.07, 1.82, 0.52).rotation.x = Math.PI;
    const arms = [];
    for (const sx of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(sx * 0.52, 1.5, 0.05); body.add(piv); arms.push(piv);
      M(new THREE.CapsuleGeometry(0.12, 0.5, 4, 10), skin, 0, 0.32, 0.05, 1, 1, 1, piv);
      for (let k = -1; k <= 1; k++) M(new THREE.ConeGeometry(0.04, 0.16, 6), white, k * 0.06, 0.7, 0.06, 1, 1, 1, piv);
      piv.rotation.set(-0.4, 0, sx * -0.5);
    }
    for (const sx of [-1, 1]) { M(new THREE.CapsuleGeometry(0.17, 0.32, 4, 10), skin, sx * 0.25, 0.38, 0, 1, 1, 1, g); M(new THREE.BoxGeometry(0.3, 0.12, 0.42), skin, sx * 0.25, 0.06, 0.08, 1, 1, 1, g); }
    M(new THREE.ConeGeometry(0.22, 0.9, 10), skin, 0, 0.62, -0.55, 1, 1, 1).rotation.x = -1.9;
    M(new THREE.BoxGeometry(0.025, 0.95, 0.03), zip, 0, 1.25, -0.43); M(new THREE.BoxGeometry(0.06, 0.1, 0.03), zip, 0, 1.7, -0.45);
    g.userData = { body, arms, pupils, head }; g.visible = false; scene.add(g); return g;
  })();
  // its "real" self between shows: a wrongness in the air, a faint violet shimmer
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: C.glowTex, color: new THREE.Color(0.6, 0.3, 1).multiplyScalar(1.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); haze.scale.setScalar(2.2); scene.add(haze);
  const t2006 = { st: 'lurk', next: 0, form: null, last: null, win: 0, hold: 0, spawnT: 0, appear: 0, vt: 0, after: 'lurk', delight: 0, fr: 0, fPress: -99, fPressFilm: -99, pos: WATCH.clone(), behind: false, cycleT: 0, inTr: false, rageT: 0, glanceT: 0, hazeP: WATCH.clone() };
  const formNow = () => (t2006.form ? FORMS[t2006.form] : null);
  function hideForms() { for (const id of FORM_IDS) FORMS[id].root.visible = false; t2006.form = null; }
  function showForm(id, p, faceTo, sc = 0.01) {
    hideForms(); const f = FORMS[id]; if (!f) return; t2006.form = id; f.root.visible = true; f.root.scale.setScalar(sc);
    f.root.position.set(p.x, H(p.x, p.z), p.z); f.root.rotation.set(0, Math.atan2(faceTo.x - p.x, faceTo.z - p.z), 0);
    if (f.mx && f.anim) f.mx.play(f.anim, 0.05); t2006.pos.copy(f.root.position);
  }
  const here2006 = () => foot.active && foot.op === o2006;
  const fwdOf = () => new V3(-Math.sin(foot.yaw), 0, -Math.cos(foot.yaw));
  function onScreen(p, h) { const q = p.clone(); q.y += h; q.project(camera); return q.z < 1 && Math.abs(q.x) < 0.88 && Math.abs(q.y) < 0.95; }
  function stepsText() { o2006.steps[1] = `When it shows itself, look at it and ACT SCARED: hold F (${Math.min(3, t2006.delight)}/3)`; }
  function perform() {
    const choices = FORM_IDS.filter((i) => i !== t2006.last); const id = pick(choices.length ? choices : FORM_IDS);
    const behind = t2006.delight > 0 && rr() < 0.3; let p = null;
    for (let k = 0; k < 12 && !p; k++) {
      const a = Math.atan2(-fwdOf().x, -fwdOf().z) + (behind ? Math.PI : 0) + (rr() - 0.5) * 0.9, r = 9 + rr() * 5;
      const x = foot.pos.x + Math.sin(a + Math.PI) * r, z = foot.pos.z + Math.cos(a + Math.PI) * r;
      if (!o2006.blocks(x, z) && hyp({ x, z }, S.S2006) < 150) p = new V3(x, 0, z);
    }
    if (!p) p = foot.pos.clone().addScaledVector(fwdOf(), 10);
    showForm(id, p, foot.pos); t2006.last = id; t2006.st = 'perform'; t2006.behind = behind; t2006.appear = 0; t2006.hold = 0; t2006.spawnT = C.t();
    t2006.win = D().spook + (behind ? 1.5 : 0);
    const f = FORMS[id], h = say(f.snd, t2006.pos.clone().add(new V3(0, 1.5, 0)), 1.5, f.rate); if (h && id === '096') { try { h.s.stop(C.ctxTime() + 3.2); } catch (e) { /* offline ctx */ } }
    if (id === '682' && h) { try { h.s.stop(C.ctxTime() + 3); } catch (e) { /* offline ctx */ } }
    C.addShake(0.25);
    if (behind) C.caption('[ something roars right behind you ]');
    if (!t2006.toldForms) { t2006.toldForms = true; C.radio(`That's not really ${f.label}. Look at the shimmer. It's IT. Look at it and act terrified! Hold F!`, 'HAMMER ACTUAL', 'red', 0.6); }
  }
  function vanish(after, delay) { t2006.st = 'vanish'; t2006.vt = 0.5; t2006.after = after; t2006.next = C.t() + delay; }
  function scared() {
    t2006.delight++; stepsText(); C.addShake(0.35); C.sfx('switch', 0.3, 0.6);
    const away = foot.pos.clone().sub(t2006.pos); away.y = 0; if (away.lengthSq() > 0.01) { away.normalize(); const nx = foot.pos.x + away.x * 0.9, nz = foot.pos.z + away.z * 0.9; if (!o2006.blocks(nx, nz)) { foot.pos.x = nx; foot.pos.z = nz; } }
    say('s106laugh', t2006.pos.clone().add(new V3(0, 1.6, 0)), 0.9, 1.75);
    C.caption(t2006.delight >= 3 ? '[ you scream. It claps. It actually claps. ]' : pick(['[ you scream and stumble back. It giggles. ]', '[ you shriek. It looks thrilled. ]', '[ you cover your face. It does a little bow. ]']));
    if (t2006.delight >= 3) {
      vanish('follow', 2.2); o2006.step = 2;
      C.radio('It\'s following you now. It wants to see what else scares you. Good. Overwatch loaded a film in the projection booth.', 'HAMMER ACTUAL', '', 2.5);
      C.radio('Get to the booth and run the picture, hold F. When the monster on screen jumps, scream like you mean it. It copies whatever scares you.', 'OVERWATCH', '', 7);
    } else { vanish('lurk', 6 + rr() * 6); if (t2006.delight === 1) C.radio('It LOVED that. Keep it up. It\'ll be back with something else.', 'HAMMER ACTUAL', 'crew', 1.5); }
  }
  function annoyed(msg, vanishToo = true) {
    t2006.fr++; C.radio(msg, 'HAMMER ACTUAL', 'red');
    if (t2006.fr >= D().spookFails) { rage(); return; }
    C.radio(t2006.fr === D().spookFails - 1 ? 'It is running out of patience. One more and it stops pretending.' : 'It didn\'t get the reaction it wanted. It\'s sulking.', 'OVERWATCH', 'red', 3);
    if (vanishToo) vanish(t2006.delight >= 3 ? 'follow' : 'lurk', 4 + rr() * 3);
  }
  function rage() {
    film.on = false; beam.visible = false; if (film.snd) { C.filmAudio('stop', film.snd); film.snd = null; }
    const id = FORMS['939'] ? '939' : FORM_IDS[0], p = foot.pos.clone().addScaledVector(fwdOf(), 6);
    showForm(id, p, foot.pos, 1); t2006.st = 'rage'; t2006.rageT = 0.9;
    C.radio('It stopped playing. It\'s not pretending any more. RUN!', 'HAMMER ACTUAL', 'red');
  }
  function startFilm() {
    film.on = true; film.t = 0; film.hits = 0; film.beat = -1; film.beatDone = false; film.done = false; beam.visible = true; o2006.step = 3;
    t2006.st = 'watch'; film.snd = C.filmAudio('theremin', SCREEN_C.clone().add(new V3(0, 10, 0)), FILM_LEN);
    C.sfx('lever', 0.5, 0.8); C.radio('Picture\'s rolling. It\'s sitting right down to watch. Get where it can see you, and scream when that thing jumps.', 'OVERWATCH', 'crew');
  }
  function endFilm() {
    film.on = false; film.done = true; beam.visible = false; if (film.snd) { C.filmAudio('stop', film.snd); film.snd = null; }
    if (film.hits >= 2) {
      hideForms(); rubber.visible = true; rubber.position.copy(t2006.pos); rubber.position.y = H(t2006.pos.x, t2006.pos.z); rubber.rotation.y = Math.atan2(foot.pos.x - rubber.position.x, foot.pos.z - rubber.position.z);
      t2006.st = 'rubber'; o2006.step = 4; C.addShake(0.2); say('s106laugh', rubber.position.clone().add(new V3(0, 1.8, 0)), 1, 1.6); blankScreen('THE END');
      C.radio('It... changed. It\'s the monster from the film. Rubber suit and everything. Is that a ZIPPER?', 'HAMMER-1', 'crew', 0.5);
      C.radio('It thinks it\'s terrifying now. It\'s heading for the trailer to practise. When it\'s inside, hold F at the door.', 'OVERWATCH', '', 5);
    } else {
      blankScreen(); o2006.step = 2; t2006.st = 'follow';
      annoyed(film.hits === 1 ? 'You barely reacted. It doesn\'t believe that monster is scary.' : 'You didn\'t flinch once. It doesn\'t buy it.', false);
      if (t2006.st !== 'rage') C.radio('Run the film again from the booth. And this time SCREAM when it jumps.', 'OVERWATCH', '', 4);
    }
  }
  function walkTo(p, goal, spd, dt) { const to = new V3(goal.x - p.x, 0, goal.z - p.z), d = to.length(); if (d > 0.05) { to.divideScalar(d); p.addScaledVector(to, Math.min(d, spd * dt)); } p.y = H(p.x, p.z); return d; }
  function step2006(dt) {
    spookU.uT.value += dt; spookU.uGlow.value = 0.8 + Math.sin(spookU.uT.value * 13) * 0.2 + (rr() < 0.04 ? 0.8 : 0);
    const f = formNow(); if (f && f.mx && f.root.visible) f.mx.mx.update(dt);
    const here = here2006(), t = t2006;
    // the trailer door
    trailer.door.rotation.y = lerp(1.75, 0, smooth(0, 1, trailer.close)); if (o2006.state === 'contained') trailer.close = Math.min(1, trailer.close + dt * 1.6);
    // the film
    if (film.on) {
      film.t += dt; film.draw -= dt; const near = hyp(camera.position, SCREEN_C) < 700;
      if (near && film.draw <= 0) { film.draw = 1 / 15; drawFilm(film.t); }
      beam.material.opacity = 0.05 + rr() * 0.02;
      const bi = BEATS.findIndex((b) => film.t >= b - 0.2 && film.t < b + 2.2);
      if (bi !== film.beat) {
        if (film.beat >= 0 && !film.beatDone) { C.caption('[ it looks over at you. You didn\'t flinch. ]'); }
        film.beat = bi; film.beatDone = false; film.beatHold = 0;
        if (bi >= 0) { C.filmAudio('sting', SCREEN_C.clone().add(new V3(0, 10, 0))); t.glanceT = 2.2; }
      }
      if (bi >= 0 && !film.beatDone && here) {
        if (key.KeyF && t.fPressFilm >= BEATS[bi] - 0.25) film.beatHold += dt;
        if (film.beatHold >= 0.3) { film.beatDone = true; film.hits++; C.addShake(0.2); C.caption(pick(['[ you scream at the screen. It looks at you, then back at the monster. ]', '[ you yell. It nods slowly, taking notes. ]', '[ you jump out of your skin. It copies your jump. ]'])); }
      }
      if (film.t >= FILM_LEN) endFilm();
    }
    if (o2006.state === 'contained') { rubber.visible = trailer.close < 1; haze.material.opacity = 0; return; }
    // between shows: the shimmer drifts around you
    if (t.st === 'lurk' && here && o2006.step === 1) {
      const want = foot.pos.clone().addScaledVector(fwdOf(), 18).add(new V3(Math.sin(C.t() * 0.3) * 9, 0, Math.cos(C.t() * 0.23) * 9));
      t.hazeP.lerp(want, Math.min(1, dt * 0.4)); haze.position.set(t.hazeP.x, H(t.hazeP.x, t.hazeP.z) + 1.4 + Math.sin(C.t() * 2) * 0.2, t.hazeP.z);
      haze.material.opacity = 0.1 + Math.sin(C.t() * 5) * 0.04;
      if (C.t() > t.next) perform();
    } else haze.material.opacity = Math.max(0, haze.material.opacity - dt);
    if (t.st === 'perform' && f) {
      const R = f.root; t.appear = Math.min(1, t.appear + dt / 0.35); R.scale.setScalar(Math.max(0.01, smooth(0, 1, t.appear)));
      const inner = R.children[0]; if (inner) { if (rr() < 0.08) inner.position.set((rr() - 0.5) * 0.22, 0, (rr() - 0.5) * 0.22); else inner.position.multiplyScalar(0.8); }
      const d = hyp(R.position, foot.pos); if (d > 4.5) walkTo(R.position, foot.pos, 0.7, dt);
      R.rotation.y = Math.atan2(foot.pos.x - R.position.x, foot.pos.z - R.position.z); t.pos.copy(R.position);
      t.win -= dt;
      const seen = here && onScreen(R.position, f.headH * 0.6) && d < 30;
      if (here && key.KeyF && t.fPress >= t.spawnT && seen) t.hold += dt; else t.hold = Math.max(0, t.hold - dt * 0.5);
      if (t.hold >= 0.8) scared();
      else if (t.win <= 0) annoyed(seen || !t.behind ? 'Hammer-1, it wanted a REACTION. You just stood there.' : 'It was right behind you and you never turned round. It thinks you\'re ignoring it.');
    } else if (t.st === 'vanish') {
      t.vt -= dt; if (f) f.root.scale.setScalar(Math.max(0.01, t.vt / 0.5));
      if (t.vt <= 0) { hideForms(); t.st = t.after; if (t.after === 'follow') { t.cycleT = 0; } }
    } else if (t.st === 'follow' || t.st === 'watch') {
      // showing off for you: a new shape every few seconds, never far behind
      t.cycleT -= dt;
      if (!f || t.cycleT <= 0) {
        const id = pick(FORM_IDS.filter((i) => i !== t.form && i !== '682')) || FORM_IDS[0];
        const base = f ? f.root.position.clone() : foot.pos.clone().addScaledVector(fwdOf(), 8);
        showForm(id, base, t.st === 'watch' ? SCREEN_C : foot.pos, 1); t.cycleT = 6 + rr() * 3;
        if (FORMS[id].mx && FORMS[id].walk) FORMS[id].mx.play(FORMS[id].walk, 0.2, 0.8);
      }
      const g = formNow(); if (g) {
        const R = g.root;
        if (t.st === 'watch') { walkTo(R.position, WATCH, 3, dt); const lookP = t.glanceT > 0 ? foot.pos : SCREEN_C; t.glanceT -= dt; R.rotation.y = Math.atan2(lookP.x - R.position.x, lookP.z - R.position.z); }
        else if (here) { const d = hyp(R.position, foot.pos); if (d > 7) walkTo(R.position, foot.pos, d > 20 ? 5 : 2.6, dt); R.rotation.y = Math.atan2(foot.pos.x - R.position.x, foot.pos.z - R.position.z); }
        t.pos.copy(R.position);
      }
    } else if (t.st === 'rage' && f) {
      t.rageT -= dt; if (here) walkTo(f.root.position, foot.pos, 6, dt);
      if (t.rageT <= 0 && C.scareT() < 0 && here) C.startJumpscare('SCP-2006 got bored of playing with Hammer-1', { root: f.root, headH: f.headH, fwd: f.fwd || 0, yawOff: 0, sound: 's939attack', mixer: f.mx, anim: f.anim, still: !f.mx });
    } else if (t.st === 'rubber') {
      const R = rubber, u = R.userData, tt = C.t();
      if (hyp(R.position, TR_MOUTH) < 0.6) t.atMouth = true; const goal = t.atMouth ? TR_IN : TR_MOUTH, d = walkTo(R.position, goal, 1.8, dt);
      if (goal === TR_IN && d < 0.3) t.inTr = true;
      const moving = d > 0.3; if (moving) R.rotation.y = Math.atan2(goal.x - R.position.x, goal.z - R.position.z); else R.rotation.y = lerp(R.rotation.y, Math.PI / 2, dt * 2);
      u.body.rotation.z = moving ? Math.sin(tt * 7) * 0.09 : Math.sin(tt * 2) * 0.03; R.position.y += moving ? Math.abs(Math.sin(tt * 7)) * 0.05 : 0;
      u.arms.forEach((a, i) => { a.rotation.x = -0.4 - (t.inTr ? 0.9 + Math.sin(tt * 4 + i) * 0.5 : Math.sin(tt * 7 + i * Math.PI) * 0.35); });
      u.pupils.forEach((p, i) => { p.position.x = (i ? 0.17 : -0.17) + Math.sin(tt * 11 + i * 2) * 0.03; p.position.y = 2.16 + Math.cos(tt * 9 + i) * 0.03; });
    }
  }
  o2006.footStart = () => {
    if (o2006.state === 'contained') return;
    if (t2006.st === 'rubber') { o2006.step = 4; return; }
    if (t2006.delight >= 3) { o2006.step = 2; t2006.st = 'follow'; t2006.cycleT = 0; C.radio('It\'s still here, and it\'s happy to see you. Take it to the projection booth.', 'HAMMER ACTUAL'); return; }
    o2006.step = 1; t2006.st = 'lurk'; t2006.next = C.t() + 7; t2006.hazeP.copy(foot.pos).addScaledVector(fwdOf(), 25); stepsText();
    C.radio('SCP-2006. It wants to scare people more than anything, and it becomes whatever it thinks is scariest. Today that\'s the other escapees.', 'HAMMER ACTUAL');
    C.radio('So be scared. Every time it shows itself, look right at it and act terrified: hold F. Don\'t shoot it, and don\'t ignore it. It hates being ignored.', 'HAMMER ACTUAL', '', 6);
  };
  o2006.footEnd = () => {
    if (o2006.state === 'contained' || t2006.st === 'rubber') return;
    if (film.on) { film.on = false; beam.visible = false; if (film.snd) { C.filmAudio('stop', film.snd); film.snd = null; } blankScreen(); }
    hideForms(); t2006.st = t2006.delight >= 3 ? 'follow' : 'lurk';
  };
  o2006.footKey = (code) => { if (code === 'KeyF') { t2006.fPress = C.t(); t2006.fPressFilm = film.t; } };
  o2006.use = () => {};
  o2006.canExit = () => true;
  o2006.footStep = (dt) => {
    if (o2006.state === 'contained') return;
    const nearBooth = hyp(foot.pos, BOOTH_DOOR) < 2.8, nearDoor = hyp(foot.pos, TR_DOOR) < 2.6;
    if (o2006.step === 2 && !film.on && nearBooth) {
      if (hyp(t2006.pos, BOOTH_DOOR) > 45 && t2006.st === 'follow') { foot.hold = 0; }
      else if (holdF(true, dt, 2.5)) { foot.hold = 0; startFilm(); }
    } else if (o2006.step === 4 && t2006.inTr && nearDoor) {
      if (holdF(true, dt, 2)) {
        foot.hold = 0; o2006.state = 'contained'; o2006.step = 5; t2006.st = 'contained'; C.sfx('lever', 0.6, 0.7); C.addShake(0.15);
        C.radio('Door\'s shut. It\'s in there doing its monster walk for the camera. It looks so proud.', 'HAMMER-1', 'crew');
        C.radio('SCP-2006 contained. We\'ll keep the films coming. Back to the aircraft, Hammer-1.', 'HAMMER ACTUAL', '', 4);
        C.contained(o2006);
      }
    } else if (!key.KeyF) foot.hold = 0;
  };
  o2006.onShot = (dir) => {
    const f = formNow(); if (!f || !['perform', 'follow', 'watch'].includes(t2006.st)) return;
    const rel = f.root.position.clone().add(new V3(0, f.headH * 0.6, 0)).sub(camera.position), along = rel.dot(dir);
    if (along > 0 && along < 200 && rel.clone().addScaledVector(dir, -along).length() < 1.5) annoyed('CEASE FIRE! Bullets go straight through it, and now it thinks you\'re not taking it seriously.', t2006.st === 'perform');
  };
  o2006.kit = () => [['1', 'HANDS', 'HOLD F: ACT SCARED'], ['2', 'M4A1', 'DON\'T', true], ['3', 'BOOTH KEY', film.on ? 'FILM RUNNING' : o2006.step >= 4 ? 'USED' : 'READY']];
  o2006.target = () => {
    if (o2006.step === 2 || (o2006.step <= 1 && t2006.delight >= 3)) return { pos: BOOTH_DOOR, label: 'PROJECTOR' };
    if (o2006.step === 3) return { pos: WATCH, label: 'SCREEN' };
    if (o2006.step >= 4) return { pos: TR_DOOR, label: 'TRAILER' };
    if (t2006.st === 'perform') return { pos: t2006.pos, label: 'IT' };
    return { pos: WATCH, label: 'DRIVE-IN' };
  };
  o2006.hud = (g, W, Hh, d) => {
    const t = t2006, here = here2006();
    const pips = (n, of, x, y, col) => { for (let i = 0; i < of; i++) { g.fillStyle = i < n ? col : 'rgba(255,255,255,.18)'; g.fillRect(x + i * 14 * d, y, 10 * d, 10 * d); } };
    g.font = `600 ${11 * d}px ${C.MONO}`; g.textAlign = 'right'; g.fillStyle = '#cfe0d3'; g.fillText('IT\'S HAVING FUN', W / 2 - 8 * d, 84 * d); g.fillText('ITS PATIENCE', W / 2 - 8 * d, 102 * d); g.textAlign = 'left';
    pips(Math.min(3, t.delight), 3, W / 2 + 4 * d, 75 * d, '#c9a2ff'); const pm = D().spookFails; pips(pm - t.fr, pm, W / 2 + 4 * d, 93 * d, t.fr >= pm - 1 ? '#ff4a3d' : '#8dffa0'); g.textAlign = 'center';
    let prompt = '', col = '#fff', bar = 0;
    const f = formNow(), blinkOn = (C.now() * 3) % 1 < 0.6;
    if (o2006.state === 'contained') prompt = 'CONTAINED · WALK BACK TO THE HELICOPTER';
    else if (t.st === 'rage') { prompt = 'IT STOPPED PLAYING'; col = '#ff4a3d'; }
    else if (t.st === 'perform' && f) {
      const seen = onScreen(f.root.position, f.headH * 0.6);
      prompt = seen ? (t.fPress >= t.spawnT || !key.KeyF ? `ACT SCARED · HOLD F  ${Math.max(0, t.win).toFixed(1)}` : 'LET GO OF F, THEN HOLD IT AGAIN') : 'IT\'S BEHIND YOU · TURN AROUND'; col = blinkOn ? '#ffd36b' : '#fff'; bar = t.hold / 0.8;
    } else if (o2006.step === 1) prompt = t.delight ? 'WAIT. IT\'LL BE BACK WITH SOMETHING NEW' : 'SOMETHING IS WATCHING YOU. WAIT FOR IT';
    else if (o2006.step === 2) prompt = hyp(foot.pos, BOOTH_DOOR) < 2.8 ? (hyp(t.pos, BOOTH_DOOR) > 45 ? 'WAIT FOR IT TO CATCH UP' : 'HOLD F · RUN THE FILM') : 'TAKE IT TO THE PROJECTION BOOTH';
    else if (o2006.step === 3) { const bi = film.beat; if (bi >= 0 && !film.beatDone) { prompt = 'SCREAM! HOLD F'; col = blinkOn ? '#ff6b5e' : '#fff'; } else prompt = `WATCH THE FILM WITH IT · SCREAMS ${film.hits}/2`; }
    else if (o2006.step === 4) prompt = t.inTr ? (hyp(foot.pos, TR_DOOR) < 2.6 ? 'HOLD F · SHUT THE TRAILER DOOR' : 'IT\'S IN THE TRAILER · GO SHUT THE DOOR') : 'IT\'S GOING INTO THE TRAILER. LET IT';
    if (foot.hold > 0) bar = foot.hold;
    return { prompt, promptCol: col, bar, header: ['SCP-2006 · GIVE IT A SCARE', t.fr >= D().spookFails - 1 ? '#ff4a3d' : '#c9a2ff'] };
  };

  // ───────────────────────────── landing zones: a painted pad and orange smoke you can see from kilometres off ─────────────────────────────
  const lzs = [];
  const hTex = C.canvasTex(256, 256, (g) => { g.fillStyle = '#f2efe6'; g.fillRect(72, 40, 30, 176); g.fillRect(154, 40, 30, 176); g.fillRect(72, 113, 112, 30); });
  function lzAt(op, dx, dz, arrive) {
    const p = at(op.site, dx, dz); op.lz = p; op.arrive = arrive;
    const flat = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, opacity: 0.8 };
    const ring = new THREE.Mesh(new THREE.RingGeometry(10.4, 11.4, 56), new THREE.MeshBasicMaterial({ color: 0xf2efe6, ...flat })); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, p.y + 0.09, p.z); scene.add(ring);
    const hm = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: hTex, ...flat })); hm.rotation.x = -Math.PI / 2; hm.position.copy(ring.position); scene.add(hm);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0xc85a14, roughness: 0.6 })); can.position.set(p.x + 12, p.y + 0.15, p.z + 12); scene.add(can);
    const puffs = [];
    for (let i = 0; i < 16; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: C.glowTex, color: 0xd9864f, transparent: true, depthWrite: false, opacity: 0 })); sp.userData.t = i / 16; sp.userData.r = rr(); scene.add(sp); puffs.push(sp); }
    lzs.push({ op, p, ring, hm, can, puffs });
  }
  lzAt(o173, 0, 95, 'Site-64 ahead. The statue is out in the yard. Land on the marked pad, orange smoke, south of the yard.');
  lzAt(o939, 4, -24, 'Pump station clearing, orange smoke. It\'s tight, mind the trees. The rotor noise keeps it off you while you\'re by the aircraft.');
  lzAt(o106, -20, 30, 'Annex C, orange smoke. The field chamber is already set up. Put us on the pad.');
  lzAt(o2006, 12, 78, 'The old drive-in, orange smoke behind the projection booth. Something down there keeps changing shape. Land on the pad.');
  function stepLZ(dt) {
    for (const z of lzs) {
      const on = z.op.state !== 'contained' && !z.op.off;
      z.ring.visible = z.hm.visible = z.can.visible = on;
      z.puffs.forEach((sp, i) => {
        sp.visible = on; if (!on) return;
        sp.userData.t += dt * 0.07; const k = sp.userData.t % 1, r = sp.userData.r;
        sp.position.set(z.p.x + 12 + k * 16 + (r - 0.5) * 5 * k, z.p.y + 0.6 + k * 40, z.p.z + 12 + k * 10 + (r - 0.5) * 4 * k);
        sp.scale.setScalar(2.5 + k * 26); sp.material.opacity = 0.42 * (1 - k) * smooth(0, 0.06, k);
      });
      if (on && !z.op.arrived && hyp(heli.pos, z.p) < 1300 && !foot.active) { z.op.arrived = true; C.radio(z.op.arrive, 'HAMMER ACTUAL'); }
    }
  }
  // radio tips if you sit on one step too long (index = step)
  o173.hints = [null, 'Tip: it only matters that it\'s on your screen. Walk backwards if you need to; never turn your back on it.', 'Tip: blink while Hale and Reyes are more than fifteen metres from it. Then you have ten seconds of stare.', 'Tip: don\'t blink now. They need about two seconds with your eyes on it.'];
  o939.hints = [null, 'Tip: the cage is west of the pump house. Stand inside it with the lure (1) and hold F.', 'Tip: walk out of the cage crouched (C). Twenty metres is plenty.', 'Tip: when it walks into the cage, switch to the remote (3) and click. If it isn\'t inside, the door resets in a few seconds.'];
  o106.hints = [null, 'Tip: the generator is west of the chamber. Hold F next to it.', 'Tip: the console is just in front of the chamber door. If it\'s on you, put rounds into it first.', 'Tip: it walks into the chamber on its own once the lure runs. Wait at the lever, east of the chamber.', 'Tip: hold F at the seal lever while it\'s standing inside.'];
  o2006.hints = [null, 'Tip: when it shows up, turn to face it, then press and HOLD F about a second. Holding F before it appears doesn\'t count.', 'Tip: the projection booth is the small building behind the cars. Hold F at its door.', 'Tip: when the monster on screen lunges and the prompt says SCREAM, press and hold F. You need two of the three.', 'Tip: let it walk all the way into the trailer, then hold F at the trailer door.'];
  // what the card says when you step out
  o173.brief = { rule: 'It only moves when nobody is looking at it.', keys: ['Keep it on your screen. The crate team walks only while you watch', 'Your eyes close every 10 s. SPACE blinks early: do it while they\'re far away', 'Hold your stare while they lift the crate over it'] };
  o939.brief = { rule: 'It is blind. It hunts by sound, and it speaks in stolen voices.', keys: ['C to crouch. Walking is loud, running is very loud, gunfire is suicide', '1: set the lure inside the cage (hold F), then get out and go quiet', '3: when it\'s inside the cage, click to drop the door'] };
  o2006.brief = { rule: 'It wants to scare you more than anything. Give it what it wants.', keys: ['When it appears as another SCP, look right at it and HOLD F to act scared. Three times', 'Never shoot it and never ignore it. It loses patience', 'Run the film in the booth and scream (F) when the monster jumps. Then shut it in the trailer'] };
  o106.brief = { rule: 'It walks through anything and rises up behind you. One touch and you\'re gone.', keys: ['Hold F at the generator, then at the chamber console', 'Keep moving while you work. Ten rounds drive it under for a while', 'When it walks into the chamber, hold F at the seal lever'] };

  // ───────────────────────────── shared ─────────────────────────────
  const byId = Object.fromEntries(ops.map((o) => [o.id, o]));
  return {
    ops, byId,
    entities: { statue, beast, oldman, lizard, crate, rubber, forms: FORMS },
    step(dt) {
      beacons.forEach((b, i) => { b.visible = ((C.t() * 1.6 + i * 0.37) % 1) < 0.45; });
      if (!o939.off) step939(dt); if (!o106.off) step106(dt); if (!o682.off) step682(dt); if (!o2006.off) step2006(dt); stepLZ(dt);
      // far-off sites: skip their hundreds of small meshes entirely
      const cp = camera.position;
      for (const [g, c, r] of [[yard, S.S173, 2600], [pump, S.S939, 1800], [annex, S.S106, 2200], [tankG, S.BASIN, 3200], [drive, S.S2006, 2200]]) g.visible = Math.hypot(cp.x - c.x, cp.z - c.z) < r;
      beast.visible = !o939.off && Math.hypot(cp.x - beast.position.x, cp.z - beast.position.z) < 1500;
      statue.visible = !o173.off && Math.hypot(cp.x - statue.position.x, cp.z - statue.position.z) < 1800;
      lizard.visible = !o682.off;
      if (o173.state === 'contained' && !(foot.active && foot.op === o173)) poseBearers(dt);
    },
    // a landed helicopter inside one of the ground sites: which op does it start?
    landedAt(pos) {
      for (const o of [o173, o939, o106, o2006]) if (!o.off && o.state !== 'contained' && hyp(pos, o.site) < o.lzR) {
        if (o === o173 && hyp(pos, statue.position) < 60) return { msg: 'Too close to it. Lift and set down at least sixty metres from the statue.' };
        if (o === o173 && t173.lost) { t173.lost = false; t173.bearers.forEach((m) => { m.alive = true; m.fall = 0; m.g.rotation.x = 0; }); }
        return { op: o };
      }
      return null;
    },
    hunting() { return (t939.st === 'hunt') || (t106.st === 'stalk' && foot.active && foot.op === o106 && hyp(t106.pos, foot.pos) < 30) || t682.st === 'chase' || (t173.moving && foot.op === o173) || t2006.st === 'rage'; },
    cueTarget(p) {
      if (!o682.off && t682.st !== 'dormant' && o682.state !== 'contained' && hyp(p, lizard.position) < 2500) return lizard.position;
      const n = this.nearestFor(p); return n && n.d < 3000 ? (n.op === o173 ? statue.position : n.op === o939 ? CAGE : n.op === o106 ? CH : n.op === o2006 ? (t2006.st === 'rubber' ? rubber.position : SCREEN_C) : n.pos) : null;
    },
    nearestFor(p) {
      let best = null, bd = Infinity;
      for (const o of ops) { if (o.state === 'contained' || o.off) continue; const t = o.target(), d = hyp(p, t.pos); if (d < bd) { bd = d; best = { op: o, pos: t.pos, label: t.label, d }; } }
      return best;
    },
    mapMarks(mark) {
      for (const o of ops) {
        if (o.off) continue;
        const col = o.state === 'contained' ? '#8dffa0' : '#ff4a3d';
        const p = o === o682 ? lizard.position : o === o173 ? statue.position : o.site;
        mark(p.x, p.z, col, o.state === 'contained' ? `${o.id} ✓` : o.id, 3.5);
        if (o === o682 && t682.st !== 'dormant' && o.state !== 'contained') mark(S.BASIN.x, S.BASIN.z, '#b9e04a', 'ACID', 3);
      }
      if (t939.pingT > 0 && t939.lastPing) mark(t939.lastPing.x, t939.lastPing.z, `rgba(255,180,70,${t939.pingT / 10})`, 'voice', 2.5);
    },
    heliWarn(warn) { if (!o682.off) o682.heliWarn(warn); },
    // a solo mission: only this one is loose; the rest stay in their cells (switched off and hidden)
    setSolo(id) { for (const o of ops) o.off = o.id !== id; },
    t173, t939, t106, t682, t2006, film, seen173, dropDoor, CAGE, GEN, CON, LEV, CH, BOOTH_DOOR, TR_DOOR, WATCH, SCREEN_C,
    restore(ids) {
      for (const id of ids) {
        const o = byId[id]; if (!o) continue; o.state = 'contained';
        if (o === o173) { crate.visible = true; crate.position.copy(statue.position); }
        if (o === o939) { beast.position.copy(CAGE); cage.down = true; cage.doorY = 0; t939.st = 'trapped'; }
        if (o === o106) { oldman.visible = false; t106.st = 'sealed'; t106.door.position.x = 0.875; t106.gen = t106.lure = true; }
        if (o === o2006) { hideForms(); t2006.st = 'contained'; t2006.inTr = true; rubber.visible = false; rubber.position.copy(TR_IN); trailer.close = 1; blankScreen('THE END'); }
        if (o === o682) { lizard.position.set(S.BASIN.x, S.BASIN.y - 2.2, S.BASIN.z); t682.st = 'trapped'; lid.position.set(S.BASIN.x, S.BASIN.y + 1.9, S.BASIN.z); }
      }
    },
  };
}
