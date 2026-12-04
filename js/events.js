/* Set-piece events (أحداث) shared by every chapter: ambush, barrel bombs (Baba), mortar spotter,
   convoy truck, rescue pen, defend timer, escape run, hidden house; plus soldier barks.
   Each event is a small object pushed into the world with K.event({...}). No blood anywhere:
   blasts throw dust, sparks and debris, and people are knocked down. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, World = FAS.World;
  const W = C.view.w, H = C.view.h, G = C.view.ground;
  const Ev = FAS.Events = {};

  /* ================= soldier barks: short spoken reactions, never pause the game ================= */
  const Bark = FAS.Bark = { next: 0, used: {} };
  const BARKS = {
    ko: ['bark_ko1', 'bark_ko2', 'bark_ko3'], hurt: ['bark_hurt1', 'bark_hurt2'], down: ['bark_down1'], revived: ['bark_up1', 'bark_up2'],
    cheer: ['bark_cheer1', 'bark_cheer2'], ambush: ['bark_amb1'], baba: ['bark_baba1', 'bark_baba2'], sniper: ['bark_snip1'], mortar: ['bark_mortar1'], shaheen: ['bark_shaheen1'],
    truck: ['bark_truck1'], run: ['bark_run1'], boss: ['bark_boss1']
  };
  Bark.say = function (kind, force) {
    const w = World.get(); if (!w || w.ended) return;
    const m = w.allies.find(a => a.id === 'muhammad' && a.state !== 'lost' && a.state !== 'gone');
    if (!m) return;
    if (kind !== 'down' && kind !== 'revived' && m.state === 'wounded') return;
    const now = w.T; if (!force && now < Bark.next) return;
    if (FAS.Talk.busy()) return;
    const list = BARKS[kind]; if (!list) return;
    const n = (Bark.used[kind] || 0); Bark.used[kind] = n + 1;
    FAS.Talk.play([list[n % list.length]]);
    Bark.next = now + (kind === 'ko' ? 14 : 6);
    if (kind === 'cheer') { m.anim = 'cheer'; m.cheerT = 1.6; }
  };

  /* ================= helpers ================= */
  function warn(K, key, kind) { FAS.UI.warn(t(key), kind || 'alert'); }
  Ev.warn = warn;
  // is there a roof or a crate stack above this point? (cover from things falling)
  function covered(K, x, y) {
    const w = K.w;
    for (const p of w.plats) if (x > p.x && x < p.x + p.w && p.y < y - 40) return true;
    return false;
  }
  Ev.covered = covered;

  /* ================= 1. AMBUSH: a whistle, then enemies drop from roofs or step out from behind crates ================= */
  // list: [{ kind, x, from: 'roof'|'crate'|'side', y }]
  Ev.ambush = function (K, at, list, o) {
    o = o || {};
    K.trig(at, () => {
      const w = K.w;
      Au.whistle(); warn(K, o.warnKey || 'ev_ambush');
      K.after(500 / 1000, () => Bark.say('ambush', true));
      const n = K.count(list.length);
      const all = list.slice(); while (all.length < n) all.push(Object.assign({}, list[all.length % list.length], { x: list[all.length % list.length].x + 90 }));
      all.length = n;
      K.event({
        t: 0, list: all, i: 0,
        update(dt) {
          this.t += dt;
          while (this.i < this.list.length && this.t > C.events.ambushWarn + this.i * .45) {
            const q = this.list[this.i++];
            const e = K.spawn(q.kind, q.x, { awake: true, arena: o.arena });
            e.face = e.x > w.P.x ? -1 : 1;
            if (q.from === 'roof') { e.y = q.y || G - 230; e.vy = -200; e.onGround = false; e.dropIn = true; K.dust(e.x, e.y, 6, 12); Au.cloth(); }
            else if (q.from === 'crate') { e.alpha = 0; e.fadeIn = 1; e.vx = e.face * 160; Au.step('stone', K.pan(e.x), 1.2); }
            else { e.entering = true; }
          }
          if (this.i >= this.list.length) this.done = true;
        }
      });
    });
  };

  /* ================= 2. BABA: barrel bomb. Rotor thump, a growing shadow, then the blast ================= */
  function dropBarrel(K, x, o) {
    o = o || {};
    const cfg = Object.assign({}, C.events.baba, o);
    const w = K.w, gy = K.groundBelow(x, G - 1);
    Au.fallWhistle(K.pan(x), cfg.tell);
    return K.event({
      x, gy, t: 0, tell: cfg.tell, r: cfg.r, dmg: cfg.dmg,
      update(dt) {
        this.t += dt;
        if (this.t >= this.tell && !this.boomed) {
          this.boomed = true; this.done = true;
          blast(K, this.x, this.gy, this.r, this.dmg, o.friendly);
        }
      },
      drawBack(x, cam) {
        // the shadow grows and darkens as the barrel falls
        const k = U.clamp(this.t / this.tell, 0, 1), px = this.x - cam.x, py = this.gy - cam.y;
        x.save();
        x.fillStyle = 'rgba(10,6,4,' + (.15 + k * .45).toFixed(3) + ')';
        x.beginPath(); x.ellipse(px, py + 2, 18 + k * 46, 5 + k * 10, 0, 0, Math.PI * 2); x.fill();
        x.strokeStyle = 'rgba(255,80,60,' + (.35 + .45 * Math.abs(Math.sin(this.t * 12))).toFixed(3) + ')'; x.lineWidth = 2;
        x.beginPath(); x.ellipse(px, py + 2, this.r * .75, this.r * .16, 0, 0, Math.PI * 2); x.stroke();
        x.restore();
      },
      draw(x, cam) {
        // the barrel itself, tumbling in the last part of the fall
        const k = U.clamp((this.t - this.tell + .55) / .55, 0, 1); if (k <= 0) return;
        const px = this.x - cam.x, py = this.gy - cam.y - (1 - k * k) * 700;
        if (o.small) { x.save(); x.translate(px, py - 8); x.rotate(this.t * 9); x.fillStyle = '#3a4434'; x.beginPath(); x.ellipse(0, 0, 7, 9, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#22261e'; x.fillRect(-3, -12, 6, 4); x.restore(); return; }
        x.save(); x.translate(px, py - 26); x.rotate(this.t * 5);
        const g = x.createLinearGradient(-16, 0, 16, 0); g.addColorStop(0, '#2c3a2c'); g.addColorStop(.5, '#4f6450'); g.addColorStop(1, '#253125');
        x.fillStyle = g; x.fillRect(-16, -26, 32, 52); x.fillStyle = '#1b231b'; x.fillRect(-17, -16, 34, 4); x.fillRect(-17, 12, 34, 4);
        x.restore();
      }
    });
  }
  Ev.dropBarrel = dropBarrel;
  function blast(K, x, gy, r, dmg, friendly) {
    const w = K.w;
    Au.boom(K.pan(x), 1); K.shake(.55); K.hitStop(.05);
    K.ring(x, gy - 30, r * .9, [255, 210, 150]); K.ring(x, gy - 30, r * .5, [255, 240, 200]);
    K.sparks(x, gy - 20, 26, [255, 200, 120], 520); K.debris(x, gy, 22, '#7a6a52'); K.debris(x, gy, 10, '#3a3a36');
    for (let i = 0; i < 16; i++) K.part({ k: 'dust', x: x + (Math.random() - .5) * r * 1.4, y: gy - Math.random() * 40, vx: (Math.random() - .5) * 260, vy: -60 - Math.random() * 160, l: 1.6 + Math.random(), ml: 2.4, s: 40 + Math.random() * 40 });
    K.part({ k: 'flash', x, y: gy - 40, l: .18, ml: .18, s: r * 1.6 });
    // crates in the blast break
    for (const s of w.solids.slice()) if (s.crate && Math.abs(s.x + 32 - x) < r * .6) K.breakCrate(s);
    // anyone close is knocked over (friends and enemies alike)
    // your soldiers take a lighter hit than you, so a blast alone rarely costs a soldier
    for (const f of K.friends()) { const d = Math.abs(f.x - x); if (d < r && Math.abs(f.y - gy) < 140 && !(friendly && f.kind === 'player')) K.hurtFriend(f, f.kind === 'player' || dmg >= 99 ? dmg : Math.min(dmg, 1), U.sgn(f.x - x) || 1); }
    for (const e of w.enemies) { if (e.dead || e.isBoss || e.air) continue; const d = Math.abs(e.x - x); if (d < r && Math.abs(e.y - gy) < 140) K.hitEnemy(e, 3, U.sgn(e.x - x) * 420, { x, kind: 'blast' }, true); }
  }
  Ev.blast = blast;
  // barrels fall in a stretch of road while you are in it (aimed a little ahead of you)
  Ev.babaRain = function (K, x0, x1, o) {
    o = o || {};
    K.trig(x0, () => {
      warn(K, o.warnKey || 'ev_baba'); Au.heli(true);
      K.after(900 / 1000, () => Bark.say('baba', true));
      K.event({
        tNext: 1.2, n: 0,
        update(dt) {
          const w = K.w, P = w.P;
          if (P.x > x1 || w.S.flags[o.flag || '_none']) { this.done = true; Au.heli(false); return; }
          this.tNext -= dt;
          if (this.tNext <= 0) {
            this.tNext = (o.every || C.events.baba.every) * (.75 + Math.random() * .5) / Math.sqrt(K.diff().spawn);
            const lead = P.vx * (C.events.baba.tell * (.5 + Math.random() * .5));
            dropBarrel(K, U.clamp(P.x + lead + (Math.random() - .5) * 220, x0 - 200, x1 + 200));
            this.n++;
          }
        }
      });
    });
  };

  /* ================= 3. MORTAR SPOTTER: a soldier with a radio calls shells on you. Reach him and the shells stop =================
     (4 Dec, Ibrahim: drones are OUR weapon, the Shaheen. The army never uses drones in this game.)
     Shells fall where you stand, with a shadow first: keep moving. Get close and he drops the radio to fight. */
  Ev.mortarTeam = function (K, at, sx, o) {
    o = o || {};
    const M = C.events.mortar;
    K.trig(at, () => {
      const w = K.w;
      const sp = K.spawn('guard', sx, { arena: o.arena, spotter: true });
      sp.cfg = Object.assign({}, sp.cfg, { wakeRange: M.wake }); sp.face = -1;
      for (const q of (o.escort || [])) K.spawn(q[0], sx + q[1], { arena: o.arena });
      warn(K, 'ev_mortar'); Au.whistle();
      K.after(.8, () => Bark.say('mortar', true));
      K.event({
        tNext: M.first, n: 0, sp,
        update(dt) {
          const P = w.P;
          const off = sp.dead || sp.awake || P.x > sx + 300 || this.n >= M.max;
          if (off) {
            this.done = true;
            if (sp.dead || sp.awake) { FAS.UI.toast(t('ev_mortar_off'), 'good'); K.after(.4, () => Bark.say('cheer')); }
            return;
          }
          if (w.freeze) return;
          this.tNext -= dt;
          if (this.tNext <= 0) {
            this.tNext = M.every * (.8 + Math.random() * .4) / Math.sqrt(K.diff().spawn);
            const lead = P.vx * M.tell * (.4 + Math.random() * .5);
            dropBarrel(K, P.x + lead + (Math.random() - .5) * 160, { small: true, r: M.r, dmg: M.dmg, tell: M.tell });
            this.n++;
          }
        },
        // his radio: a long aerial with a blinking red light, so you can see who calls the shells
        draw(x, cam) {
          if (sp.dead || sp.awake) return;
          const px = sp.x - cam.x - sp.face * 14, py = sp.y - cam.y - 70;
          x.save(); x.strokeStyle = '#1e1e1a'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px - sp.face * 6, py - 70); x.stroke();
          const on = Math.sin(w.T * 9) > 0; x.fillStyle = on ? '#ff4a3a' : '#5a1a18'; x.beginPath(); x.arc(px - sp.face * 6, py - 72, 4, 0, 7); x.fill();
          if (on) { x.strokeStyle = 'rgba(255,90,70,.5)'; x.lineWidth = 2; for (const r of [12, 22]) { x.beginPath(); x.arc(px - sp.face * 6, py - 72, r, -2.4, -.7); x.stroke(); } }
          x.restore();
        }
      });
    });
  };

  // soldiers jump down from the rooftops (or walk in from the sides) right now, inside a fight
  Ev.dropIn = function (K, list, o) {
    o = o || {};
    const w = K.w;
    warn(K, o.warnKey || 'ev_roofs');
    list.forEach((q, i) => K.after(i * .7, () => {
      const x = q.side ? (q.side === 'L' ? w.cam.x - 60 : w.cam.x + W + 60) : U.clamp(w.P.x + q.dx, w.cam.x + 80, w.cam.x + W - 80);
      const e = K.spawn(q.kind, x, { awake: true, arena: o.arena });
      e.face = e.x > w.P.x ? -1 : 1;
      if (q.side) e.entering = true;
      else { e.y = G - 230; e.vy = -200; e.onGround = false; e.dropIn = true; K.dust(e.x, e.y, 6, 12); Au.cloth(); }
    }));
  };
  const Art = () => FAS.Art;

  /* ================= 4. CONVOY: a regime truck rolls along the road. Stop it before it reaches the village ================= */
  World.AI.truck = {
    init(e, K) { e.w = 250; e.h = 150; e.awake = true; e.noKnock = true; e.wheel = 0; e.draw = drawTruck; e.dropped = 0; e.face = 1; },
    update(e, dt, K) {
      const w = K.w, cfg = e.cfg; e.flash -= dt; e.t -= dt;
      if (e.state === 'hurt' && e.t <= 0) e.state = 'idle';
      if (e.dead) { e.deadT = (e.deadT || 0) + dt; if (e.deadT > 30) e.gone = true; e.smokeT = (e.smokeT || 0) - dt; if (e.smokeT <= 0) { e.smokeT = .08; K.part({ k: 'smoke', x: e.x + (Math.random() - .5) * 120, y: e.y - 120, vx: -20 + Math.random() * 30, vy: -60 - Math.random() * 40, l: 2.4, ml: 2.4, s: 30 + Math.random() * 30 }); } return; }
      if (e.stopped) { e.vx *= .9; return; }
      e.vx = cfg.speed * (e.state === 'hurt' ? .5 : 1);
      e.x += e.vx * dt; e.wheel += e.vx * dt / 22;
      Au.engine(true, K.pan(e.x), 1 - U.clamp(Math.abs(e.x - (w.cam.x + W / 2)) / 1300, 0, 1));
      if (Math.random() < dt * 8) K.part({ k: 'smoke', x: e.x - 130, y: e.y - 30, vx: -40, vy: -30, l: 1.4, ml: 1.4, s: 14 + Math.random() * 10 });
      // soldiers jump off the back as it takes damage
      const k = e.hp / e.mhp;
      if (e.dropped < 2 && k < (e.dropped === 0 ? .7 : .35)) { e.dropped++; const g = K.spawn(e.dropped === 1 ? 'guard' : 'shield', e.x - 120, { awake: true }); g.vy = -380; g.onGround = false; g.face = -1; Au.cloth(); }
      // knock aside anyone standing in front of the moving truck
      e.bumpT = (e.bumpT || 0) - dt;
      for (const f of K.friends()) { const dx = f.x - (e.x + 110); if (dx > -20 && dx < 40 && Math.abs(f.y - G) < 60) { if (e.bumpT <= 0) { e.bumpT = 1.2; K.hurtFriend(f, cfg.contactDmg, 1); } if (f.kind === 'player') { f.vx = 520; f.vy = -380; } } }
      if (e.x >= e.target) { e.stopped = true; Au.engine(false); if (e.onArrive) e.onArrive(e, K); }
    },
    idle(e) { }
  };
  function drawTruck(x, cam, glows, Lt) {
    const e = this, px = e.x - cam.x, py = e.y - cam.y;
    if (px < -300 || px > W + 300) return;
    x.save(); x.globalAlpha = e.alpha; x.translate(px, py);
    if (e.flash > 0) x.filter = 'brightness(1.8)';
    const dark = e.dead ? .45 : 1;
    // body: cab at the front (right), canvas-covered cargo bed at the back
    const sh = (c, k) => U.shade(c, k * dark);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(0, 2, 140, 10, 0, 0, Math.PI * 2); x.fill();
    let g = x.createLinearGradient(0, -150, 0, -40); g.addColorStop(0, sh('#6b6a4a', 1)); g.addColorStop(1, sh('#4a4a34', 1));
    x.fillStyle = g; x.beginPath(); x.moveTo(-130, -46); x.lineTo(-130, -128); x.quadraticCurveTo(-30, -150, 50, -128); x.lineTo(50, -46); x.fill();
    x.strokeStyle = sh('#3a3a28', 1); x.lineWidth = 2; for (let i = -110; i < 50; i += 32) { x.beginPath(); x.moveTo(i, -46); x.lineTo(i + 4, -134); x.stroke(); }
    x.fillStyle = sh('#3c3e32', 1); x.fillRect(-134, -50, 190, 12);
    g = x.createLinearGradient(56, -110, 128, -40); g.addColorStop(0, sh('#5e6448', 1)); g.addColorStop(1, sh('#3e4230', 1));
    x.fillStyle = g; x.beginPath(); x.moveTo(56, -40); x.lineTo(56, -112); x.lineTo(98, -112); x.lineTo(124, -74); x.lineTo(128, -40); x.fill();
    x.fillStyle = e.dead ? '#1a1a1a' : '#9fb0c0'; x.beginPath(); x.moveTo(84, -106); x.lineTo(98, -106); x.lineTo(116, -78); x.lineTo(84, -78); x.fill();
    x.fillStyle = sh('#2c2e26', 1); x.fillRect(120, -50, 14, 10);
    // wheels
    for (const wx of [-96, -52, 92]) { x.save(); x.translate(wx, -20); x.fillStyle = '#16161a'; x.beginPath(); x.arc(0, 0, 21, 0, Math.PI * 2); x.fill(); x.rotate(e.wheel); x.fillStyle = '#4a4a46'; x.beginPath(); x.arc(0, 0, 9, 0, Math.PI * 2); x.fill(); x.fillStyle = '#222'; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; x.fillRect(Math.cos(a) * 5 - 1.5, Math.sin(a) * 5 - 1.5, 3, 3); } x.restore(); }
    x.restore();
    if (!e.dead) {
      glows.push({ x: px + 130, y: py - 46, r: 90, a: .9, always: true });
      // health bar
      const k = U.clamp(e.hp / e.mhp, 0, 1);
      x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(px - 60, py - 170, 120, 7); x.fillStyle = '#e8644a'; x.fillRect(px - 59, py - 169, 118 * k, 5);
    } else glows.push({ x: px, y: py - 90, r: 120, a: .6 * Math.max(0, 1 - (e.deadT || 0) / 6), always: true });
  }
  Ev.convoy = function (K, at, fromX, targetX, o) {
    o = o || {};
    K.trig(at, () => {
      warn(K, 'ev_convoy'); FAS.UI.objective(o.objKey || 'obj_convoy');
      K.after(700 / 1000, () => Bark.say('truck', true));
      const e = K.spawn('truck', fromX, { awake: true });
      e.target = targetX;
      e.onKO = (e, K) => {
        e.deadT = 0; Au.engine(false);
        blast(K, e.x, G, 150, 2, true);
        K.coins(e.x, e.y, C.events.convoyReward); K.w.S.flags[o.flag || 'convoyStopped'] = true;
        FAS.UI.toast(t('ev_convoy_done'), 'good'); Bark.say('cheer', true);
        FAS.UI.objective(o.afterKey || 'obj_v2');
      };
      e.onArrive = () => { K.w.S.flags[o.failFlag || 'convoyThrough'] = true; FAS.UI.toast(t('ev_convoy_fail'), 'alert'); FAS.UI.objective(o.afterKey || 'obj_v2'); e.gone = true; };
    });
  };

  /* ================= 5. RESCUE: a family held in a pen at the checkpoint. Open the gate ================= */
  Ev.rescuePen = function (K, x, looks, o) {
    o = o || {};
    const w = K.w;
    K.prop('pen', x);
    const pen = { x, open: 0, target: 0 };
    const fam = looks.map((l, i) => K.npc(l, x + 60 + i * 60, { face: i % 2 ? -1 : 1, anim: 'kneel', id: 'fam' + i, tiedBy: pen }));
    // before you open it: they are tied (rope on the wrists, they struggle) and call for help when you come close
    let called = false;
    K.event({ keep: true, update() {
      if (called || pen.target || !o.when || !o.when()) return;
      if (Math.abs(w.P.x - (x + 200)) < 700 && !FAS.Scene.active() && !FAS.Talk.busy()) { called = true; FAS.Talk.play([o.helpLine || 'pen_help']); }
    } });
    K.event({
      keep: true,
      update(dt) { pen.open += (pen.target - pen.open) * Math.min(1, dt * 3); },
      draw(x2, cam) {
        // the gate (drawn live so it swings open)
        const px = x + 330 - cam.x, py = G - cam.y; if (px < -200 || px > W + 200) return;
        x2.save(); x2.translate(px, py); x2.scale(1 - pen.open * .85, 1);
        x2.strokeStyle = '#3a3a38'; x2.lineWidth = 4; x2.strokeRect(-100, -140, 100, 140);
        x2.lineWidth = 1.5; for (let i = -96; i < 0; i += 12) { x2.beginPath(); x2.moveTo(i, -138); x2.lineTo(i, -2); x2.stroke(); }
        x2.beginPath(); x2.moveTo(-100, -140); x2.lineTo(0, 0); x2.stroke();
        if (pen.open < .1) { x2.fillStyle = '#8a7a3a'; x2.fillRect(-14, -78, 10, 14); }
        x2.restore();
      }
    });
    K.use({
      x: x + 300, r: 80, key: 'use_pen', when: o.when,
      fn() { if (o.onOpen) o.onOpen(pen, fam); }
    });
    return { pen, fam };
  };

  /* ================= 6. DEFEND: hold a place for a set time while civilians run to shelter ================= */
  // waves are spawned by a normal arena; the timer must also run out before it can end
  Ev.defend = function (K, id, l, r, waves, seconds, onClear, o) {
    o = o || {};
    const sec = seconds || C.events.defend.time;
    const ev = K.event({
      left: sec, keep: true,
      update(dt) {
        if (!K.w.arena || K.w.arena.id !== id) { if (this.started) { this.done = true; this.keep = false; FAS.UI.timer(null); } return; }
        this.started = true;
        if (K.w.freeze) return;
        this.left = Math.max(0, this.left - dt);
        FAS.UI.timer(this.left, t(o.timerKey || 'ev_hold'));
        if (o.onTick) o.onTick(this.left, sec);
      }
    });
    K.startArena(id, l, r, waves, () => { FAS.UI.timer(null); onClear(); }, Object.assign({ hold: () => ev.left > 0, loopWaves: true }, o.arena || {}));
    return ev;
  };

  /* ================= 7. ESCAPE RUN: the street collapses behind you. Run ================= */
  Ev.escape = function (K, x0, x1, o) {
    o = o || {};
    K.trig(x0, () => {
      const w = K.w, cfg = C.events.escape;
      warn(K, 'ev_run'); Bark.say('run', true); Au.rumble(cfg.time);
      FAS.UI.objective('obj_run');
      K.event({
        front: x0 - 700, t: 0, fallT: 0, hitT: 0,
        update(dt) {
          const P = w.P; this.t += dt;
          if (w.freeze) return;
          const sp = cfg.speed * (P.x - this.front > 900 ? 1.4 : 1);
          this.front += sp * dt;
          K.shake(.08);
          // things fall just behind you
          this.fallT -= dt;
          if (this.fallT <= 0) { this.fallT = .35 + Math.random() * .3; const fx = this.front + 80 + Math.random() * 260; K.debris(fx, 200, 6, '#8a7a60'); K.part({ k: 'dust', x: fx, y: G - 20, vx: 0, vy: -40, l: 1.4, ml: 1.4, s: 50 }); if (Math.random() < .35) Au.crate(K.pan(fx)); }
          // the collapse front catches you
          this.hitT -= dt;
          if (P.x < this.front + 40 && this.hitT <= 0) { this.hitT = 1; K.hurtFriend(P, cfg.hitDmg, 1); P.vx = 560; P.vy = -420; this.front = P.x - 260; }
          for (const a of w.allies) if (a.x < this.front) { a.x = P.x - 60; K.dust(a.x, G, 6); }
          if (P.x >= x1) { this.done = true; Au.rumble(0); FAS.UI.objective(o.afterKey || 'obj_gate'); FAS.UI.toast(t('ev_run_done'), 'good'); for (let i = 0; i < 20; i++) K.part({ k: 'dust', x: this.front + Math.random() * 300, y: G - Math.random() * 200, vx: 60, vy: -30, l: 2.5, ml: 2.5, s: 80 }); }
        },
        drawTop(x, cam, Lt) {
          // a wall of dust rolling after you
          const px = this.front - cam.x; if (px < -400) return;
          const g = x.createLinearGradient(px - 500, 0, px + 120, 0);
          g.addColorStop(0, U.rgb(U.mix(Lt.fog, [120, 100, 80], .6), .95)); g.addColorStop(.8, U.rgb(U.mix(Lt.fog, [150, 130, 100], .5), .75)); g.addColorStop(1, 'rgba(150,130,100,0)');
          x.fillStyle = g; x.fillRect(-10, 0, px + 120, H);
        }
      });
      // the road behind is blocked
      w.lockBehind = x0 - 200;
    });
  };

  /* ================= 9. SEARCHLIGHT: a lamp on a watchtower sweeps the field. Crouch beside a crate when it passes ================= */
  Ev.searchlight = function (K, x0, x1, towerX, o) {
    o = o || {};
    const top = G - 330, ev = { keep: true, on: false, t: 0, seen: 0, cool: 0, alarms: 0, bx: towerX };
    // the tower is always drawn; the lamp only sweeps once you reach the field
    ev.drawBack = function (c, cam) {
      const px = towerX - cam.x, py = G - cam.y; if (px < -200 || px > W + 200) return;
      c.strokeStyle = '#2a2724'; c.lineWidth = 7; c.beginPath(); c.moveTo(px - 46, py); c.lineTo(px - 14, py - 300); c.moveTo(px + 46, py); c.lineTo(px + 14, py - 300); c.stroke();
      c.lineWidth = 3; for (let k = 0; k < 4; k++) { const y1 = py - 40 - k * 64, y2 = y1 - 64, w1 = 46 - (k * 64 + 40) * .107, w2 = 46 - (k * 64 + 104) * .107; c.beginPath(); c.moveTo(px - w1, y1); c.lineTo(px + w2, y2); c.moveTo(px + w1, y1); c.lineTo(px - w2, y2); c.stroke(); }
      c.fillStyle = '#3a3530'; c.fillRect(px - 44, py - 336, 88, 40); c.fillStyle = '#24211e'; c.fillRect(px - 50, py - 342, 100, 8);
      c.fillStyle = ev.on ? '#fff6d0' : '#6a6450'; c.beginPath(); c.arc(px + U.clamp((ev.bx - towerX) / 600, -1, 1) * 18, py - 316, 9, 0, Math.PI * 2); c.fill();
    };
    ev.drawGlow = function (c, cam) {
      if (!ev.on) return;
      const lx = towerX - cam.x, ly = top + 14 - cam.y, bx = ev.bx - cam.x, gy = G - cam.y, red = U.clamp(ev.seen / .6, 0, 1);
      const col = red > 0 ? '255,' + Math.round(230 - red * 170) + ',' + Math.round(170 - red * 130) : '255,244,200';
      const g = c.createLinearGradient(lx, ly, bx, gy); g.addColorStop(0, 'rgba(' + col + ',.8)'); g.addColorStop(1, 'rgba(' + col + ',.32)');
      c.fillStyle = g; c.beginPath(); c.moveTo(lx - 6, ly); c.lineTo(bx - 75, gy); c.lineTo(bx + 75, gy); c.lineTo(lx + 6, ly); c.fill();
      c.fillStyle = 'rgba(' + col + ',.25)'; c.beginPath(); c.ellipse(bx, gy - 2, 80, 12, 0, 0, Math.PI * 2); c.fill();
    };
    ev.update = function (dt) {
      const w = K.w, P = w.P;
      if (!ev.on) return;
      if (P.x > x1 + 150 || ev.stop) { ev.on = false; return; }
      if (w.freeze) return;
      ev.t += dt; ev.cool -= dt;
      const half = (x1 - x0) / 2, mid = x0 + half;
      ev.bx = mid + Math.sin(ev.t * (o.speed || .55)) * half;
      const inBeam = Math.abs(P.x - ev.bx) < 72 && P.x > x0 - 60 && P.x < x1 + 60;
      const hidden = P.crouch && w.solids.some(s => s.crate && Math.abs(s.x + 32 - P.x) < 95);
      if (inBeam && !hidden && ev.cool <= 0) { ev.seen += dt; if (ev.seen > .6) alarm(); } else ev.seen = Math.max(0, ev.seen - dt * 2);
    };
    function alarm() {
      const w = K.w; ev.seen = 0; ev.cool = 9; ev.alarms++;
      Au.whistle(); Au.beep(0); warn(K, 'ev_alarm'); Bark.say('ambush', true);
      const kinds = o.kinds || ['guard', 'guard', 'shield'];
      const n = K.count(kinds.length);
      for (let i = 0; i < n; i++) K.after(.4 + i * .5, () => { const side = i % 2 ? -1 : 1, x = side > 0 ? w.cam.x + W + 80 : w.cam.x - 80; const e = K.spawn(kinds[i % kinds.length], x, { awake: true }); e.entering = true; e.face = -side; });
    }
    K.event(ev);
    K.trig(x0 - 250, () => { ev.on = true; warn(K, 'ev_light'); K.tutorial('light', 'tut_light', 'down'); if (o.objKey) FAS.UI.objective(o.objKey); });
    return ev;
  };

  /* a cloth awning on poles: cover from things falling (shells, barrels). You can stand on it too. */
  Ev.awning = function (K, x, wd, col) {
    const y = G - 168; K.plat(x, y, wd);
    K.event({
      keep: true,
      drawBack(c, cam) {
        const px = x - cam.x, py = y - cam.y; if (px > W + 50 || px + wd < -50) return;
        c.fillStyle = '#3a3026'; c.fillRect(px + 4, py, 6, G - y); c.fillRect(px + wd - 10, py, 6, G - y);
        const n = Math.max(3, Math.round(wd / 34));
        for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#e2d6bc' : (col || '#a8453a'); c.beginPath(); const a = px + i * wd / n, b = px + (i + 1) * wd / n; c.moveTo(a, py - 6); c.lineTo(b, py - 6); c.lineTo(b, py + 10); c.quadraticCurveTo((a + b) / 2, py + 18, a, py + 10); c.fill(); }
        c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(px, py + 12, wd, 6);
      }
    });
  };

  /* ================= 8. HIDDEN HOUSE: an optional search for olives and lira ================= */
  Ev.hidden = function (K, x, o) {
    o = o || {};
    if (K.w.S.flags[o.flag]) return;
    K.use({
      x: x + (o.doorX || 82), r: 60, key: 'use_search',
      fn() {
        const w = K.w, S = w.S; S.flags[o.flag] = true;
        const ol = o.olives === undefined ? C.events.hiddenOlives : o.olives, li = o.lira === undefined ? C.events.hiddenLira : o.lira;
        S.olives = Math.min(C.olives.max, S.olives + ol); K.coins(w.P.x + 30, w.P.y - 20, li);
        Au.pickup(); Au.gate(); K.sparks(w.P.x + 20, w.P.y - 80, 12, [255, 230, 160], 160);
        FAS.UI.banner(t('ev_hidden'), t(o.titleKey || 'ev_hidden_t'), t('ev_hidden_x', { o: ol, l: li }), 3800);
        if (o.line) FAS.Talk.play([o.line]);
      }
    });
  };
})();
