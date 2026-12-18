// Scripted regression for the Site-64 breach. Paste-run in the page (index.html?autostart&mute&q=low, or &solo=<id> for a solo mission), then:
//   await __regress.run('173')   (or '939', '106', '682', '2006', '096', 'bait')
// Each test teleports the aircraft / player and drives the sim with __game.step. Reload between tests.
(() => {
  const G = window.__game, H = G.H, BR = G.BR;
  const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const land = (x, z) => { G.heli.pos.set(x, H(x, z), z); G.heli.vel.set(0, 0, 0); G.heli.landed = true; G.heli.col = 0.2; G.heli.liftedSinceFoot = true; G.heli.altHold = null; G.heli.hover = false; };
  const fly = (x, z, agl) => { G.heli.pos.set(x, H(x, z) + agl, z); G.heli.vel.set(0, 0, 0); G.heli.landed = false; G.heli.col = 0.55; G.heli.altHold = null; };
  const aim = (p, h = 1.1) => { const c = G.camera.position, f = G.foot; const dx = p.x - c.x, dz = p.z - c.z; f.yaw = Math.atan2(-dx, -dz); f.pitch = Math.atan2(p.y + h - c.y, Math.hypot(dx, dz)); };
  const put = (p, dx = 0, dz = 0) => { G.foot.pos.set(p.x + dx, 0, p.z + dz); G.foot.pos.y = H(G.foot.pos.x, G.foot.pos.z); };
  const T = {
    '173'() {
      const st = BR.entities.statue.position, t = BR.t173, z = BR.byId['173'].lz; land(z.x, z.z); G.step(1.7);
      for (let i = 0; i < 700 && BR.byId['173'].state !== 'contained' && G.scare.t < 0; i++) {
        aim(st); const alive = t.bearers.filter((m) => m.alive), dB = alive.length ? Math.min(...alive.map((m) => hyp(m.pos, st))) : 99;
        if (t.eyes < 0.8 && dB > 14 && t.blinkT <= 0 && t.box === 0) G.foot.op.footKey('Space');
        G.step(0.1, 1 / 30);
      }
      return { ok: BR.byId['173'].state === 'contained', dead: G.scare.t >= 0, bearers: t.bearers.map((m) => m.alive) };
    },
    '939'() {
      const t = BR.t939, cage = BR.CAGE, z = BR.byId['939'].lz; land(z.x, z.z); G.step(2);
      put(cage); G.foot.slot = 1; G.foot.swap = 0; G.key.KeyF = true; G.step(2.4); G.key.KeyF = false;
      put(cage, 22, 12); G.foot.slot = 3;
      for (let i = 0; i < 90 && hyp(BR.entities.beast.position, cage) > 1.3 && G.scare.t < 0; i++) G.step(1, 1 / 20);
      G.step(0.4); G.foot.swap = 0; G.foot.op.use(); G.step(1);
      return { ok: BR.byId['939'].state === 'contained', dead: G.scare.t >= 0, st: t.st };
    },
    '106'() {
      const t = BR.t106, z = BR.byId['106'].lz; land(z.x, z.z); G.step(2);
      put(BR.GEN, 0.5, 1.2); G.key.KeyF = true; G.step(3.3); G.key.KeyF = false;
      put(BR.CON, 0.5, 1.2); G.key.KeyF = true; G.step(2.8); G.key.KeyF = false; put(BR.LEV, 0.5, 1.2);
      for (let i = 0; i < 50 && !(t.st === 'lured' && hyp(t.pos, BR.CH) < 0.5) && G.scare.t < 0; i++) G.step(1, 1 / 20);
      G.key.KeyF = true; G.step(2.3); G.key.KeyF = false;
      return { ok: BR.byId['106'].state === 'contained', dead: G.scare.t >= 0 };
    },
    '682'() {
      const L = BR.entities.lizard.position, B = BR.byId['682'].site; fly(L.x + 400, L.z, 80); G.step(0.5, 1 / 20);
      for (let i = 0; i < 800 && BR.byId['682'].state !== 'contained' && !G.heli.crashed; i++) {
        const dx = B.x - L.x, dz = B.z - L.z, d = Math.hypot(dx, dz);
        if (d > 230) fly(L.x + dx / d * 200, L.z + dz / d * 200, 80); else fly(B.x, B.z, 80);
        G.step(0.25, 1 / 20);
      }
      return { ok: BR.byId['682'].state === 'contained', crashed: G.heli.crashed };
    },
    '096'() {
      const T0 = G.TGT, s = G.s096, f = G.foot; G.setFace(0); G.mission.stage = 'insert'; land(T0.x + 10, T0.z + 200); G.step(2.5, 1 / 20);
      const hp = s.root.position; put(hp, 0, 1.4); f.slot = 3; f.swap = 0; G.key.KeyF = true; G.step(4, 1 / 20); G.key.KeyF = false;
      put(G.heli.pos, 3, 0); G.step(1, 1 / 20); land(T0.x + 10, T0.z + 40); G.step(11, 1 / 20); land(G.FOB.x, G.FOB.z); G.step(3, 1 / 20);
      return { ok: s.state === 'contained' && !G.mission.flags.enragedContain };
    },
    '2006'() {
      const o = BR.byId['2006'], t = BR.t2006, film = BR.film; land(o.lz.x, o.lz.z); G.step(2.5, 1 / 30);
      for (let k = 0; k < 3; k++) {   // three good scares: look at it, press F, hold
        for (let i = 0; i < 400 && t.st !== 'perform'; i++) G.step(0.1, 1 / 30);
        const f = BR.entities.forms[t.form]; G.step(0.4, 1 / 30); aim(f.root.position, f.headH * 0.6); G.step(0.05, 1 / 30);
        G.foot.op.footKey('KeyF'); G.key.KeyF = true; for (let j = 0; j < 12; j++) { aim(f.root.position, f.headH * 0.6); G.step(0.1, 1 / 30); } G.key.KeyF = false;
      }
      G.step(3, 1 / 30); put(BR.BOOTH_DOOR, 0, 1.2); G.step(4, 1 / 30); G.key.KeyF = true; G.step(2.8, 1 / 30); G.key.KeyF = false;
      put(BR.WATCH, 6, 10);
      for (const b of [10.5, 17.5, 24.5]) { for (let i = 0; i < 500 && film.t < b + 0.05; i++) G.step(0.1, 1 / 30); G.foot.op.footKey('KeyF'); G.key.KeyF = true; G.step(0.6, 1 / 30); G.key.KeyF = false; }
      G.step(7, 1 / 30); for (let i = 0; i < 400 && !t.inTr; i++) G.step(0.25, 1 / 30);
      put(BR.TR_DOOR, 0.6, 0); G.key.KeyF = true; G.step(2.4, 1 / 30); G.key.KeyF = false;
      return { ok: o.state === 'contained', hits: film.hits, fr: t.fr, dead: G.scare.t >= 0 };
    },
    bait() {
      const C = G.FOB_CELL, T0 = G.TGT; fly(T0.x + 300, T0.z + 400, 90); G.step(0.3, 1 / 20); G.trigger('canopy');
      for (let i = 0; i < 240 && G.s096.state !== 'contained' && !G.heli.crashed; i++) { fly(C.x + 3, C.z, 70); G.step(0.5, 1 / 20); }
      return { ok: G.s096.state === 'contained' && !!G.mission.flags.enragedContain };
    },
  };
  window.__regress = { run: async (k) => { const t0 = performance.now(); const r = T[k](); r.secs = +((performance.now() - t0) / 1000).toFixed(1); r.simT = Math.round(G.mission.t); return r; } };
})();
