/* The playable world engine: physics, combat, enemies, your soldiers, effects.
   Each chapter's level (layout, events, story triggers) lives in js/chapters/<id>.js. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, Art = FAS.Art, Rig = FAS.Rig, Au = FAS.Audio, I = FAS.Input, t = FAS.t;
  const W = C.view.w, H = C.view.h, G = C.view.ground, PH = C.physics;
  const World = FAS.World = { AI: {} };
  FAS.Chapters = FAS.Chapters || {};
  // the current chapter's length and key places (set by World.build)
  let END = 14400, X = {}, L = null;
  Object.defineProperty(World, 'X', { get: () => X });
  Object.defineProperty(World, 'END', { get: () => END });
  World.chapter = () => L;

  let w;                     // live world state
  World.get = () => w;

  /* ================= helpers ================= */
  const box = a => ({ x: a.x - a.w / 2, y: a.y - a.h, w: a.w, h: a.h });
  function actor(kind, look, x, extra) {
    const a = Object.assign({ kind, look: Rig.LOOKS[look], lookName: look, x, y: G, vx: 0, vy: 0, face: 1, onGround: true, w: 34, h: 112,
      hp: 3, mhp: 3, anim: 'idle', phase: Math.random() * 6, animK: 0, pose: Rig.newPose(), flash: 0, alpha: 1, state: 'idle', t: 0, cool: 0,
      seed: Math.random() * 10, T: 0, ground: G, inv: 0 }, extra || {});
    a.h = Math.round(112 * a.look.scale * Rig.GS); a.w = Math.round(34 * a.look.build * a.look.scale * Rig.GS);
    return a;
  }
  function overPit(x) { for (const p of w.pits) if (x > p.x0 && x < p.x1) return true; return false; }
  function friends() { const f = [w.P]; for (const a of w.allies) if (a.state !== 'wounded' && a.state !== 'gone' && a.state !== 'lost') f.push(a); return f; }
  function aliveEnemies() { return w.enemies.filter(e => !e.dead); }
  // an enemy shot along a line: stopped by crates, hits the first friend on the line
  function enemyShot(e, mx, my, ax, ay, dmg, o) {
    const dxl = ax - mx, dyl = ay - my, L = Math.hypot(dxl, dyl) || 1, ex = mx + dxl / L * 1600, ey = my + dyl / L * 1600;
    let best = 1e9, block = null, victim = null;
    for (const s of w.solids) if (s.crate && U.segRect(mx, my, ex, ey, s)) { const d = Math.abs(s.x + s.w / 2 - mx); if (d < best) { best = d; block = s; } }
    for (const f of friends()) { const b = box(f); if (U.segRect(mx, my, ex, ey, b)) { const d = Math.abs(f.x - mx); if (d < best) { best = d; victim = f; block = null; } } }
    let hx = ex, hy = ey;
    if (victim) { hurtFriend(victim, victim.kind === 'player' ? dmg : Math.max(1, dmg - 1), U.sgn(victim.x - e.x)); hx = victim.x; hy = my + dyl / L * Math.abs(victim.x - mx) / (Math.abs(dxl / L) || 1); }
    else if (block) { hx = block.x + (mx < block.x ? 0 : block.w); hy = my + dyl / L * Math.abs(hx - mx) / (Math.abs(dxl / L) || 1); sparks(hx, hy, 6, [255, 220, 150], 220); }
    part({ k: 'tracer', x: mx, y: my, x2: hx, y2: hy, l: .07, ml: .07 });
    if (!(o && o.quiet)) part({ k: 'muzzle', x: mx, y: my, l: .06, ml: .06, s: 22 });
    return victim;
  }
  function los(ax, ay, bx, by) { for (const s of w.solids) if (s.crate && U.segRect(ax, ay, bx, by, s)) return false; return true; }
  World.los = los;
  function pan(x) { return U.clamp((x - w.cam.x - W / 2) / (W / 2), -1, 1); }
  function onScreen(x, m) { return x > w.cam.x - (m || 100) && x < w.cam.x + W + (m || 100); }
  function shake(v) { if (FAS.settings.shake && !U.RM) w.shake = Math.max(w.shake, v); }
  function hitStop(v) { w.hitStop = Math.max(w.hitStop, v); }
  World.toast = (s, k) => FAS.UI.toast(s, k);

  /* ================= particles ================= */
  function part(o) { w.parts.push(Object.assign({ vx: 0, vy: 0, l: .5, ml: .5, g: 0 }, o)); return o; }
  function dust(x, y, n, s) { for (let i = 0; i < n; i++) part({ k: 'dust', x: x + (Math.random() - .5) * 20, y: y - Math.random() * 6, vx: (Math.random() - .5) * 80, vy: -Math.random() * 40, l: .6 + Math.random() * .4, ml: 1, s: (s || 10) * (.6 + Math.random() * .6) }); }
  function sparks(x, y, n, col, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (sp || 300) * (.4 + Math.random()); part({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, l: .25 + Math.random() * .25, ml: .5, g: 900, col: col || [255, 214, 120] }); } }
  function ring(x, y, r, col) { part({ k: 'ring', x, y, r: r || 30, l: .28, ml: .28, col: col || [255, 255, 255] }); }
  function debris(x, y, n, col) { for (let i = 0; i < n; i++) part({ k: 'debris', x, y: y - Math.random() * 40, vx: (Math.random() - .5) * 420, vy: -150 - Math.random() * 380, l: 1.6, ml: 1.6, g: 1500, s: 4 + Math.random() * 8, rot: Math.random() * 6, vr: (Math.random() - .5) * 14, col: col || '#8a6a46' }); }
  function floatText(x, y, s, col) { part({ k: 'text', x, y, vy: -40, l: 1.4, ml: 1.4, s, col: col || '#ffe3a0' }); }
  World.floatText = floatText;

  function coins(x, y, value) {
    const n = Math.max(1, Math.round(value / C.money.coinValue));
    for (let i = 0; i < n; i++) w.coins.push({ x, y: y - 40, vx: (Math.random() - .5) * 260, vy: -260 - Math.random() * 260, v: C.money.coinValue, t: 0, spin: Math.random() * 6 });
  }

  /* ================= LEVEL BUILD ================= */
  World.build = function (S, from) {
    from = from || 0;
    L = FAS.Chapters[S.at || S.chapter || 'idlib'];
    X = L.X; END = L.END;
    Art.setZones(L.zones);
    const startX = L.cpX[from] || X.start;
    w = {
      S, cp: from, T: 0, cam: { x: startX - W * .4, y: 0, z: 1 }, camOverride: null, lightOverride: null, shake: 0, hitStop: 0, slow: 1, slowT: 0,
      solids: [], plats: [], pits: [], props: [], barriers: [], pickups: [], enemies: [], allies: [], npcs: [], bullets: [], parts: [], coins: [],
      triggers: [], arena: null, lock: null, boss: null, gate: { open: 0, target: 0 }, revive: null, office: null, uses: [], events: [], bridges: L.bridges || [],
      wisps: [], leaves: [], canFall: from >= (L.canFallFrom || 2), flags: S.flags, story: 0, lastSafe: startX, ended: false, freeze: false,
      prompts: {}, music: 'calm', startX
    };
    // ---------- player ----------
    const php = K.diff().playerHp || C.player.hp;
    w.P = actor('player', 'player', startX, { hp: php, mhp: php, atk: null, queued: false, comboCd: 0, shootCd: 0, eatT: 0, crouch: false, coyote: 0, buf: 0, stepPh: 0, breathT: 2, pistolT: 0 });
    Rig.initScarf(w.P);
    // ---------- your soldiers ----------
    S.army.forEach((s, i) => { if (s.alive) spawnAlly(s, startX - 70 - i * 50); });
    // ---------- the chapter's level ----------
    for (const p of w.bridges) w.pits.push({ x0: p.gapL, x1: p.gapR });
    L.build(K, from, startX);
    if (FAS.Spy) FAS.Spy.traps(K, from, startX);
    if (FAS.Side) FAS.Side.build(K, from, startX);
    // ambient
    for (let i = 0; i < 16; i++) w.wisps.push({ x: Math.random() * 2600, y: 470 + Math.random() * 120, s: 220 + Math.random() * 260, v: 8 + Math.random() * 14, p: .35 + Math.random() * .3, a: .5 + Math.random() * .5 });
    for (let i = 0; i < 8; i++) w.wisps.push({ x: Math.random() * 2600, y: 640 + Math.random() * 60, s: 260 + Math.random() * 200, v: 14 + Math.random() * 14, p: 1.25, a: .4 + Math.random() * .4, front: true });
    for (let i = 0; i < 40; i++) w.leaves.push(newLeaf(true));
    buildForeground();
    w.cam.x = U.clamp(w.P.x - W * .4, 0, END - W);
    FAS.UI.hudFull();
    return w;
  };
  /* ---------- level-building kit, handed to each chapter's build() and to the events ---------- */
  const K = World.K = {
    get w() { return w; }, get X() { return X; }, G, W, H, C, U, Art, Au, t, Rig,
    prop(name, x, o) { w.props.push(Object.assign({ name, x, y: G, s: 1 }, o || {})); },
    // a sprite with a flat roof you can stand on; returns the roof height (y)
    roofProp(name, x, o) { K.prop(name, x, o); const s = Art.sprites[name]; w.plats.push({ x: x + 6, y: G - s.roof, w: (s.roofW || (s.w - 40)) - 12 }); return G - s.roof; },
    plat(x, y, wd) { w.plats.push({ x, y, w: wd }); },
    crate(x, n) { for (let i = 0; i < (n || 1); i++) w.solids.push({ x, y: G - 64 * (i + 1), w: 64, h: 64, crate: true }); },
    wall(x, wd, h) { w.solids.push({ x, y: G - h, w: wd, h, wall: true }); },
    pick(k, x, y) { if (x > w.startX - 40) w.pickups.push({ k, x, y: y || G - 30, got: false, t: Math.random() * 6 }); },
    enemy(kind, x, o) { if (x < w.startX + 200) return null; const e = mkEnemy(kind, x, o); w.enemies.push(e); return e; },
    spawn(kind, x, o) { const e = mkEnemy(kind, x, o); w.enemies.push(e); return e; },
    trig(x, fn, o) { if (x < w.startX + 10 && !(o && o.always)) return; w.triggers.push({ x, fn, fired: false }); },
    npc(look, x, o) { const n = actor('npc', look, x, Object.assign({ face: 1, anim: 'idle' }, o || {})); w.npcs.push(n); return n; },
    barrier(x, id, o) { const b = Object.assign({ x, open: 0, id }, o || {}); w.barriers.push(b); if (b.solid) w.solids.push({ x: x - 10, y: G - 160, w: 20, h: 160, barrier: id }); return b; },
    openBarrier(id) { const b = w.barriers.find(q => q.id === id); if (b) { b.target = 1; b.solid = false; } w.solids = w.solids.filter(s => s.barrier !== id); },
    // something you can [use]: { x, r, key, fn, once, when() }
    use(o) { const u = Object.assign({ r: 70, done: false }, o); w.uses.push(u); return u; },
    event(ev) { w.events.push(ev); return ev; },
    // run fn after sec seconds of game time (pauses with the game, unlike setTimeout)
    after(sec, fn) { const ww = w; return K.event({ t: sec, update(dt) { this.t -= dt; if (this.t <= 0) { this.done = true; if (w === ww) fn(); } } }); },
    startArena: (...a) => startArena(...a), tutorial: (...a) => tutorial(...a),
    mkActor: (...a) => actor(...a), mkEnemy: (...a) => mkEnemy(...a), addAlly: s => World.addAlly(s),
    hurtPlayer: (...a) => hurtPlayer(...a), hurtFriend: (...a) => hurtFriend(...a), hitEnemy: (...a) => hitEnemy(...a), knockOut: (...a) => knockOut(...a),
    woundAlly: (...a) => woundAlly(...a), reviveAlly: (...a) => reviveAlly(...a),
    friends: () => friends(), box: a => box(a), los: (...a) => los(...a), pan: x => pan(x), onScreen: (x, m) => onScreen(x, m),
    part: o => part(o), dust: (...a) => dust(...a), sparks: (...a) => sparks(...a), ring: (...a) => ring(...a), debris: (...a) => debris(...a), floatText: (...a) => floatText(...a),
    shake: v => shake(v), hitStop: v => hitStop(v), coins: (...a) => coins(...a), physics: (...a) => physics(...a), animate: (...a) => animate(...a),
    enemyShot: (...a) => enemyShot(...a), bossDefeated: e => bossDefeated(e),
    groundBelow: (...a) => groundBelow(...a), breakCrate: s => breakCrate(s), nearestFriend: e => nearestFriend(e), overPit: x => overPit(x),
    // difficulty: preset (from settings) x tier (where you are in the chapter)
    diff() { return C.difficulty.presets[FAS.settings.difficulty] || C.difficulty.presets.normal; },
    // fight rules (stamina, how many one swing reaches, boss rage) with the preset's own overrides (Hard keeps the older, harder ones)
    fight(k) { const o = (K.diff().fight || {})[k], b = k === 'maxTargets' ? C.player.staff.maxTargets : k === 'bossFeel' ? C.bossFeel : C.player.stamina; return Array.isArray(b) ? (o || b) : Object.assign({}, b, o || {}); },
    tier(x) { const T = (L && L.tiers) || [[0, 0]]; let k = T[0][1]; for (const q of T) if (x >= q[0]) k = q[1]; return C.difficulty.tiers[k]; },
    // noTier: timed holds loop their waves anyway, so they do not get the tier's extra fighters
    count(n, noTier) { return Math.max(1, Math.round(n * K.diff().spawn * ((!noTier && w && K.tier(w.P.x).spawn) || 1))); }
  };
  function buildForeground() {
    fg.length = 0; const R = U.rng(31); let xx = 0;
    while (xx < END + 400) { fg.push({ x: xx, k: R() < .2 ? 'post' : R() < .6 ? 'grass' : 'rock', s: .7 + R() * .7, r: R() }); xx += 60 + R() * 160; }
  }
  function spawnAlly(s, x) {
    const cfg = C.soldiers[s.role];
    const a = actor('ally', s.id, x, { id: s.id, role: s.role, ref: s, hp: s.hp > 0 ? s.hp : s.mhp, mhp: s.mhp, dmg: cfg.dmg + (s.lvl >= 3 ? 1 : 0), face: 1, downT: 0 });
    Rig.initScarf(a); w.allies.push(a); return a;
  }
  World.addAlly = function (s) { const a = spawnAlly(s, w.P.x - 60); a.alpha = 0; a.fadeIn = 1; dust(a.x, G, 6); };
  // enemy numbers = base (config) x difficulty preset x tier of the place it stands in
  function scaled(base, x, boss) {
    const D = K.diff(), T = K.tier(x), c = Object.assign({}, base);
    if (c.hp) c.hp = Math.max(1, Math.round(c.hp * D.hp * (boss && T.bossHp ? T.bossHp * (D.bossHp || 1) : T.hp)));
    if (c.dmg) c.dmg = Math.max(1, Math.round(c.dmg * D.dmg * T.dmg));
    if (c.speed) c.speed *= D.speed * T.speed;
    if (c.windup) c.windup *= D.react * T.react;
    if (c.aim) c.aim *= D.react * T.react;
    if (c.cool) c.cool *= D.cool * T.cool;
    if (c.shotCool) c.shotCool *= D.cool * T.cool;
    // a spy is with you: they know you are coming (V2 stage 4)
    if (FAS.Spy && w && FAS.Spy.active(w.S)) { const H = C.spies.hard; if (c.hp) c.hp = Math.max(1, Math.round(c.hp * H.hp)); if (c.cool) c.cool *= H.cool; if (c.shotCool) c.shotCool *= H.cool; if (c.windup) c.windup *= H.react; if (c.aim) c.aim *= H.react; }
    return c;
  }
  World.scaled = scaled;
  function mkEnemy(kind, x, o) {
    const baseKey = kind === 'wallguard' ? 'shield' : kind;
    const cfg = scaled(C.enemies[baseKey] || C.enemies.guard, x, /^boss/.test(kind));
    const look = (o && o.look) || (kind === 'wallguard' ? 'shield' : kind === 'sniper' ? 'gunner' : kind);
    if (o && o.look) { o = Object.assign({}, o); delete o.look; }
    const e = actor('enemy', Rig.LOOKS[look] ? look : 'guard', x, Object.assign({ ek: kind, hp: cfg.hp, mhp: cfg.hp, face: -1, awake: false, cool: .4 + Math.random() * .6, dead: false, cfg, shieldUp: (kind === 'shield' || kind === 'wallguard') ? 1 : undefined, seen: true, lastSeenX: 0 }, o || {}));
    if (o && o.y) { e.y = o.y; e.ground = o.y; e.roof = true; }
    if (o && o.onCrate) { e.y = G - 64; e.ground = G - 64; e.roof = true; }
    if (/^boss/.test(kind)) e.isBoss = true;
    if (kind === 'boss') { e.slamT = 3; e.walls = 0; e.guarded = false; }
    if (kind === 'wallguard') { e.wallGuard = true; e.hp = e.mhp = Math.max(1, cfg.hp - 1); }
    if (World.AI[kind] && World.AI[kind].init) World.AI[kind].init(e, K);
    // the first one ever of a new kind: weak, slow to strike, with a big ! (tips.js)
    if (!e.isBoss && FAS.Tips && FAS.Tips.easyFirst(kind)) {
      const E = C.firstMeet; e.easy = true; e.hp = e.mhp = Math.max(1, Math.round(e.mhp * E.hp));
      const c = e.cfg = Object.assign({}, e.cfg); if (c.windup) c.windup *= E.slow; if (c.aim) c.aim *= E.slow; if (c.cool) c.cool *= E.slow; if (c.shotCool) c.shotCool *= E.slow; if (c.speed) c.speed *= E.speed; if (c.dmg) c.dmg = Math.max(1, Math.round(c.dmg * E.dmg));
    }
    return e;
  }

  /* ================= tutorial prompts (one at a time) ================= */
  function tutorial(id, key, act) {
    const F = w.S.flags; if (F['tut_' + id]) return;
    F['tut_' + id] = true;
    if (FAS.Tips) FAS.Tips.show(id);   // a small hint above the player (tips.js); nothing pauses
  }
  World.tutorial = tutorial;

  /* ================= arenas, waves, villages ================= */
  function startArena(id, l, r, waves, onClear, o) {
    if (w.S.flags[id + 'Free']) return;
    w.arena = Object.assign({ id, l, r, waves, wave: -1, onClear, nextT: 0, pending: [] }, o || {});
    w.lock = { l, r };
    nextWave();
  }
  function nextWave() {
    const A = w.arena; A.wave++;
    if (A.wave >= A.waves.length) {
      if (A.hold && A.hold()) A.wave = A.waves.length - 1;      // still holding: the last wave comes again
      else { const fn = A.onClear; w.arena = null; w.lock = null; fn(); return; }
    }
    if (A.waves.length > 1 && A.showWaves) FAS.UI.objective('obj_wave', { n: A.wave + 1, m: A.waves.length });
    const list = A.waves[A.wave].slice();
    // harder settings add a fighter to each wave, easier ones drop one
    const extra = list.length ? K.count(list.length, A.loopWaves) - list.length : 0;
    if (extra > 0) for (let i = 0; i < extra; i++) { const q = list[i % list.length]; list.push([q[0] === 'gunner' || q[0] === 'sniper' ? 'guard' : q[0], q[1] === 'L' ? 'L' : 'R', q[2] + 1.2 + i * .7]); }
    else if (extra < 0) list.length = Math.max(1, list.length + extra);
    // the first time against a new kind: that one fighter alone (tips.js)
    if (FAS.Tips && !A.hold) { const nw = list.find(q => FAS.Tips.isNew(q[0])); if (nw) list.splice(0, list.length, nw); }
    for (const [kind, side, delay, o] of list) A.pending.push({ kind, side, at: w.T + delay, o });
    if (A.onWave) A.onWave(A.wave);
  }
  function updateArena() {
    const A = w.arena; if (!A) return;
    for (let i = A.pending.length - 1; i >= 0; i--) {
      const p = A.pending[i]; if (w.T < p.at) continue; A.pending.splice(i, 1);
      let x, o = Object.assign({ arena: A.id, awake: true }, p.o || {});
      // fighters enter just off the edge of the screen (never further than the arena's ends)
      if (p.side === 'R') { x = Math.min(A.r + 80, w.cam.x + W + 90); for (const s of w.solids) if (s.barrier && s.x > x - 40 && s.x < x + 40) x = Math.min(x, s.x - 40); }
      else if (p.side === 'L') x = Math.max(A.l - 80, w.cam.x - 90);
      else { x = p.side[0]; o.y = p.side[1]; }
      // gunners and snipers never walk: one placed outside the fight would wait there forever
      const still = p.kind === 'gunner' || p.kind === 'sniper';
      if (still && !o.y && (x > A.r - 40 || x < A.l + 40)) { x = U.clamp(x, A.l + 60, A.r - 60); o.fade = true; }
      const e = mkEnemy(p.kind, x, o); e.awake = true; e.face = x > w.P.x ? -1 : 1; e.entering = !o.fade;
      if (o.y || o.fade) { e.alpha = 0; e.fadeIn = 1; }
      w.enemies.push(e);
    }
    const alive = w.enemies.some(e => e.arena === A.id && !e.dead);
    if (!alive && !A.pending.length) {
      const holding = A.hold && A.hold();
      if (!holding || A.loopWaves) { if (!A.clearT) A.clearT = w.T + (holding ? 2.2 : 1.4); else if (w.T > A.clearT) { A.clearT = 0; nextWave(); } }
    }
  }
  // a checkpoint village is free: reward, banner, then the chapter decides what happens next
  function villageFreed(n) {
    const S = w.S, F = S.flags, key = 'v' + n + 'Free'; if (F[key]) return;
    const reward = C.money.villageReward['v' + n] || 150;
    F[key] = true; S.villages = (S.villages || 0) + 1;
    S.funds += reward;
    FAS.UI.banner(t('village_freed'), t(L.villages[n - 1]), t('reward', { n: reward }));
    Au.checkpoint(); Au.setIntensity(0);
    floatText(w.P.x, w.P.y - 140, t('reward', { n: reward }), '#ffd27a');
    if (FAS.Bark) FAS.Bark.say('cheer');
    if (FAS.Arms && FAS.Arms.unlock(S, L.id + '_v' + n)) FAS.UI.toast(t('bp_where'), 'info');
    if (L.onVillage) L.onVillage(K, n);
    if (FAS.Side) FAS.Side.onVillage(K, n);
  }
  K.villageFreed = villageFreed;
  World.officeDone = function () {
    const F = w.S.flags; if (F.officeDone) return;
    F.officeDone = true; K.openBarrier('v1');
    if (L.onOfficeDone) L.onOfficeDone(K);
  };

  /* ================= INPUT -> PLAYER ================= */
  function updatePlayer(dt) {
    const P = w.P, S = w.S, cfg = C.player;
    P.inv = Math.max(0, P.inv - dt); P.flash -= dt; P.comboCd -= dt; P.tiredT = (P.tiredT || 0) - dt; P.chainT = (P.chainT || 0) - dt; if (P.chainT <= 0) P.chainNext = 0; P.shootCd -= dt; P.pistolT -= dt;
    if (P.dead) { P.vx *= .9; physics(P, dt, true); return; }
    const locked = w.freeze || w.lockInput;
    let dir = P.autoWalk !== undefined ? P.autoWalk : locked ? 0 : (I.held.right ? 1 : 0) - (I.held.left ? 1 : 0);
    const wantCrouch = !locked && I.held.down && P.onGround && !P.atk && P.eatT <= 0;
    P.crouch = wantCrouch;
    if (P.crouch) { dir = 0; P.h = Math.round(76 * Rig.GS); } else P.h = Math.round(112 * Rig.GS);
    if (dir && !P.atk && P.eatT <= 0) P.face = dir;
    const SC = C.player.staff;
    // walking while swinging eases back in as the swing ends
    const atkMove = P.atk ? U.lerp(SC.moveIn[0], SC.moveIn[1], U.clamp((P.atk.k - .4) / .6, 0, 1)) : 1;
    const speed = PH.runSpeed * (P.eatT > 0 ? .3 : atkMove);
    P.vx += (dir * speed - P.vx) * Math.min(1, (P.onGround ? PH.accelGround : PH.accelAir) * dt);
    // jump
    P.coyote = P.onGround ? PH.coyote : P.coyote - dt;
    P.buf = (!locked && I.pressed.jump) ? PH.jumpBuffer : P.buf - dt;
    if (P.buf > 0 && P.coyote > 0 && !P.crouch) { P.vy = PH.jumpVel; P.onGround = false; P.coyote = 0; P.buf = 0; Au.jump(pan(P.x)); dust(P.x, P.y, 4, 8); }
    if (!I.held.jump && P.vy < PH.jumpCut) P.vy = PH.jumpCut;
    // staff combo: a press is remembered for a moment, so a strike pressed a little early is never lost
    P.atkBuf = (!locked && I.pressed.attack) ? SC.buffer : Math.max(0, (P.atkBuf || 0) - dt);
    if (locked) P.atkBuf = 0;
    P.heavyBuf = (!locked && I.pressed.heavy) ? SC.buffer : Math.max(0, (P.heavyBuf || 0) - dt); if (locked) P.heavyBuf = 0;
    P.heavyCd = Math.max(0, (P.heavyCd || 0) - dt);
    // stamina: comes back after a short rest from swinging; an empty bar means a longer rest
    const ST = K.fight('stamina');
    if (P.stam === undefined) P.stam = ST.max;
    P.stamWait = Math.max(0, (P.stamWait || 0) - dt);
    if (!P.atk && P.stamWait <= 0) P.stam = Math.min(ST.max, P.stam + ST.regen * dt);
    const canPay = c => P.stam >= (c === 3 ? ST.heavyCost : ST.cost[c]);
    if (P.heavyBuf > 0 && P.eatT <= 0 && P.heavyCd <= 0 && (!P.atk || (P.atk.c < 3 && P.atk.k >= SC.cancelAt))) { P.heavyBuf = 0; P.atkBuf = 0; if (canPay(3)) startSwing(3); else tired(); }
    if (P.atkBuf > 0 && P.eatT <= 0 && !P.atk && P.comboCd <= 0) { P.atkBuf = 0; const c = P.chainNext || 0; P.chainNext = 0; if (canPay(c)) startSwing(c); else tired(); }
    if (P.atk) {
      const a = P.atk; a.t += dt; a.k = a.t / a.dur;
      if (a.c === 3 ? (a.k > .46 && a.k < .78) : (a.k > .3 && a.k < .72)) staffHits();   // the heavy blow lands later
      // the next hit flows straight on from this one, without waiting for the swing to finish
      if (P.atkBuf > 0 && a.c < 2 && a.k >= SC.chainAt) { P.atkBuf = 0; if (canPay(a.c + 1)) startSwing(a.c + 1); else tired(); }
      else if (a.k >= SC.cancelAt && !locked && (I.pressed.jump || I.pressed.shoot || I.pressed.gear || (dir && dir !== P.face && a.k > .85))) { endSwing(a); }   // cut short: jump, shoot, gear, turn away
      else if (a.k >= 1) endSwing(a);
    }
    // pistol
    // weapons (V2 stage 5): swap gun, choose gear (down + swap), use gear
    P.gearCd = Math.max(0, (P.gearCd || 0) - dt);
    if (!locked && I.pressed.swap) FAS.Arms.swap(S, I.held.down);
    if (!locked && I.pressed.gear && !P.atk && P.eatT <= 0) FAS.Arms.useGear(K);
    if (!locked && (I.pressed.shoot || (FAS.Arms.cfg(S).auto && I.held.shoot))) {
      if (!S.hasPistol) { }
      else if (S.ammo <= 0) { if (P.shootCd <= 0 && I.pressed.shoot) { Au.click(); P.shootCd = .3; FAS.UI.toast(t('no_ammo'), 'warn'); } }
      else if (P.shootCd <= 0 && !P.atk && P.eatT <= 0) firePistol();
    }
    // eat an olive
    if (!locked && I.pressed.olive && P.eatT <= 0 && S.olives > 0 && P.hp < P.mhp && !P.atk) { P.eatT = cfg.eatTime; Au.eat(); }
    if (P.eatT > 0) { P.eatT -= dt; if (P.eatT <= 0) { S.olives--; P.hp = Math.min(P.mhp, P.hp + C.olives.heal); floatText(P.x, P.y - 130, '+' + C.olives.heal, '#a8e08a'); sparks(P.x, P.y - 80, 8, [170, 230, 140], 120); FAS.UI.hud(); } }
    // use: office, help a soldier up
    updateUse(dt, locked);
    physics(P, dt, true);
    // keep inside arena / level
    let lo = 40, hi = END - 60;
    if (w.lock) { lo = w.lock.l + 30; hi = w.lock.r - 30; }
    if (!w.S.flags.bossDown && X.gate > 0) hi = Math.min(hi, X.gate - 120);   // the base has no boss gate (it keeps it off the map)
    if (w.lockBehind) lo = Math.max(lo, w.lockBehind);
    P.x = U.clamp(P.x, lo, hi);
    if (P.onGround && !overPit(P.x) && P.y >= G - 1) w.lastSafe = P.x;
    // fell into the river
    if (P.y > H + 80) {
      P.y = G; P.vy = 0; P.x = w.lastSafe;
      for (const p of w.pits) { if (w.lastSafe > p.x0 - 200 && w.lastSafe < p.x0 + 10) P.x = p.x0 - 60; else if (w.lastSafe > p.x1 - 10 && w.lastSafe < p.x1 + 200) P.x = p.x1 + 60; }
      hurtPlayer(PH.fallDamage, 0, true); dust(P.x, G, 8);
    }
    // footsteps
    const ph = P.phase;
    animate(P, dt);
    if (P.onGround && Math.abs(P.vx) > 60 && Math.floor(P.phase / Math.PI) !== Math.floor(ph / Math.PI)) {
      Au.step(Art.zoneMix(P.x).grove > .5 ? 'gravel' : 'stone', pan(P.x), .9); if (Math.random() < .5) dust(P.x - P.face * 10, P.y, 1, 6);
    }
    // cold breath before dawn
    P.breathT -= dt;
    if (P.breathT <= 0) { P.breathT = 2.6 + Math.random(); if (w.light && w.light.t < .45 && P._head) part({ k: 'breath', x: P._head[0] + P.face * 14, y: P._head[1] + 6, vx: P.face * 22, vy: -8, l: 1.4, ml: 1.4, s: 8 }); }
    Rig.updateScarf(P, dt, -60 - Math.abs(P.vx) * .8 * P.face);
  }
  // not enough stamina for a strike: a short puff, the bar shakes, and a longer rest before it refills
  function tired() {
    const P = w.P; if ((P.tiredT || 0) > 0) return;
    P.tiredT = .5; P.stamWait = K.fight('stamina').emptyWait;
    part({ k: 'breath', x: P.x + P.face * 18, y: P.y - P.h + 10, vx: P.face * 30, vy: -10, l: .9, ml: .9, s: 10 });
    FAS.UI.stamEmpty();
  }
  // a swing ends; a press in the short gap after it still carries on the combo
  function endSwing(a) {
    const P = w.P; P.atk = null; P.comboCd = .05; if (a.c === 3) P.heavyCd = C.player.staff.heavy.cool;
    P.chainNext = a.c < 2 ? a.c + 1 : 0; P.chainT = C.player.staff.comboWindow;
  }
  function startSwing(c) {
    const P = w.P, cfg = C.player.staff;
    // face the way you press; with nothing pressed, turn to a soldier right behind you (none in front)
    const dir = (I.held.right ? 1 : 0) - (I.held.left ? 1 : 0);
    if (dir && !w.freeze) P.face = dir;
    else {
      let front = false, back = null;
      for (const e of w.enemies) {
        if (e.dead || (e.isBoss && e.state === 'wait')) continue;
        const d = e.x - P.x, ad = Math.abs(d); if (ad > cfg.turnTo || Math.abs(e.y - P.y) > 90) continue;
        if (Math.sign(d) === P.face) front = true; else back = e;
      }
      if (!front && back) P.face = -P.face;
    }
    P.trail = [];   // the white streak starts fresh with each swing
    const ST = K.fight('stamina'); P.stam = Math.max(0, (P.stam === undefined ? ST.max : P.stam) - (c === 3 ? ST.heavyCost : ST.cost[c])); P.stamWait = ST.delay;
    P.atk = { c, t: 0, k: 0, dur: c === 3 ? cfg.heavy.time : cfg.time[c], hit: new Set() };
    P.combo = c; Au.swing(pan(P.x), c >= 2);
    if (P.onGround) P.vx += P.face * (c === 3 ? 160 : c === 2 ? 220 : 90);
  }
  function staffHits() {
    const P = w.P, a = P.atk, cfg = C.player.staff;
    const reach = a.c === 3 ? cfg.heavy.reach : cfg.reach + (a.c === 2 ? 14 : 0);
    const r = { x: P.face > 0 ? P.x : P.x - reach - 18, y: P.y - (P.crouch ? 80 : 118), w: reach + 18, h: P.crouch ? 80 : 112 };
    // one swing reaches only the nearest few (config maxTargets), never a whole crowd
    const room = K.fight('maxTargets')[a.c] - a.hit.size; if (room <= 0) return;
    const list = w.enemies.filter(e => !e.dead && !a.hit.has(e) && U.ov(r, box(e))).sort((p, q) => Math.abs(p.x - P.x) - Math.abs(q.x - P.x)).slice(0, room);
    for (const e of list) {
      a.hit.add(e);
      if (a.c === 3) hitEnemy(e, cfg.heavy.dmg, cfg.heavy.knock * P.face, P, true);   // heavy: breaks a raised shield
      else hitEnemy(e, cfg.dmg[a.c], cfg.knock[a.c] * P.face, P, a.c === 2);
    }
    // break nothing else; crates are solid cover
  }
  function firePistol() {
    const P = w.P, S = w.S, cfg = FAS.Arms.cfg(S);
    S.ammo--; P.shootCd = cfg.cooldown; P.pistolT = .45;
    const hx = P.x + P.face * 46, hy = P.y - (P.crouch ? 64 : 92);
    let vx = P.face * cfg.speed, vy = 0;
    if (cfg.spread) { const a = (Math.random() - .5) * cfg.spread * 2, c = Math.cos(a), s2 = Math.sin(a); const nvx = vx * c - vy * s2; vy = vx * s2 + vy * c; vx = nvx; }
    w.bullets.push({ x: hx, y: hy, vx, vy, l: cfg.range * 1.2 / cfg.speed, dmg: cfg.dmg, from: 'P', src: P, pierce: cfg.pierce || 0, hit: cfg.pierce ? new Set() : null });
    if (cfg.pierce) { shake(.18); Au.boom && Au.boom(pan(P.x), .2); }
    part({ k: 'muzzle', x: hx + P.face * 8, y: hy, l: .07, ml: .07, s: 26 });
    part({ k: 'casing', x: hx - P.face * 10, y: hy - 4, vx: -P.face * (80 + Math.random() * 60), vy: -220, g: 1400, l: 1.2, ml: 1.2, rot: 0, vr: 18 });
    Au.shot(pan(P.x)); Au.casing(pan(P.x)); shake(.08);
    FAS.UI.hud();
    if (!S.flags.ammoShown) { S.flags.ammoShown = true; FAS.UI.ammoFirst(); }
  }
  function updateUse(dt, locked) {
    const P = w.P;
    // chapter things you can use: a hidden door, a pen gate, ...
    for (const u of w.uses) {
      if (u.done || (u.when && !u.when()) || Math.abs(P.x - u.x) > u.r || !P.onGround) continue;
      FAS.UI.context('use', u.key);
      if (!locked && I.pressed.use) { if (u.once !== false) u.done = true; FAS.UI.context(null); u.fn(u, K); }
      return;
    }
    // office door
    if (w.office && Math.abs(P.x - w.office.x) < 70 && P.onGround && (!w.office.when || w.office.when())) {
      FAS.UI.context('use', 'office_title');
      if (!locked && I.pressed.use) { FAS.Game.openOffice(); }
      return;
    }
    // fallen soldier nearby
    const ally = w.allies.find(a => a.state === 'wounded' && Math.abs(a.x - P.x) < C.player.reviveRange);
    if (ally) {
      FAS.UI.context('use', 'tut_revive');
      if (!locked && I.held.use) {
        w.revive = { a: ally, k: (w.revive && w.revive.a === ally ? w.revive.k : 0) + dt / C.player.reviveTime };
        P.vx = 0;
        if (w.revive.k >= 1) { reviveAlly(ally); w.revive = null; }
      } else w.revive = null;
      return;
    }
    w.revive = null; FAS.UI.context(null);
  }

  /* ================= PHYSICS ================= */
  function physics(e, dt, isPlayer) {
    const prevBottom = e.y;
    // x
    e.x += e.vx * dt;
    let blocked = false;
    for (const s of w.solids) {
      const b = box(e);
      if (U.ov(b, s) && b.y + b.h > s.y + 6) {
        blocked = true;
        if (e.x < s.x + s.w / 2) e.x = s.x - e.w / 2 - .01; else e.x = s.x + s.w + e.w / 2 + .01;
        if (isPlayer) e.vx = 0;
      }
    }
    // y
    e.vy += PH.gravity * dt;
    if (e.vy > 1600) e.vy = 1600;
    e.y += e.vy * dt;
    e.onGround = false;
    const half = e.w / 2 - 2;
    for (const s of w.solids) {
      if (e.x + half <= s.x || e.x - half >= s.x + s.w) continue;
      if (e.vy >= 0 && prevBottom <= s.y + 2 && e.y >= s.y) { e.y = s.y; e.vy = 0; e.onGround = true; }
      else if (e.vy < 0 && e.y - e.h < s.y + s.h && prevBottom - e.h >= s.y + s.h - 2) { e.y = s.y + s.h + e.h; e.vy = 0; }
    }
    const dropping = isPlayer && I.held.down && I.pressed.jump;
    if (!dropping) for (const p of w.plats) {
      if (e.x + half <= p.x || e.x - half >= p.x + p.w) continue;
      if (e.vy >= 0 && prevBottom <= p.y + 2 && e.y >= p.y) { e.y = p.y; e.vy = 0; e.onGround = true; }
    }
    if (!overPit(e.x) && e.y >= G) { e.y = G; e.vy = 0; e.onGround = true; }
    if (e.onGround && !e.wasGround && isPlayer && e.vy === 0) { Au.land(pan(e.x), .8); dust(e.x, e.y, 3, 8); e.landT = .14; }
    e.wasGround = e.onGround;
    e.ground = groundBelow(e.x, e.y);
    return blocked;
  }
  function groundBelow(x, y) {
    let g = overPit(x) ? H + 200 : G;
    for (const s of w.solids) if (x > s.x && x < s.x + s.w && s.y >= y - 2 && s.y < g) g = s.y;
    for (const p of w.plats) if (x > p.x && x < p.x + p.w && p.y >= y - 2 && p.y < g) g = p.y;
    return g;
  }

  /* ================= ANIMATION ================= */
  function animate(a, dt) {
    a.T = w.T;
    let anim = 'idle', k = 0;
    if (a.kind === 'player') {
      const P = a;
      if (P.dead) { anim = 'down'; k = U.clamp(P.deadT / .8, 0, 1); }
      else if (P.inv > C.player.invuln - .25) anim = 'hurt';
      else if (P.atk) { anim = 'staff'; k = P.atk.k; }
      else if (P.eatT > 0) { anim = 'eat'; k = 1 - P.eatT / C.player.eatTime; }
      else if (P.pistolT > 0) { anim = 'pistol'; k = 1 - P.pistolT / .45; }
      else if (P.crouch) anim = 'crouch';
      else if (!P.onGround) anim = P.vy < 0 ? 'jump' : 'fall';
      else if (Math.abs(P.vx) > 40) anim = Math.abs(P.vx) > 200 ? 'run' : 'walk';
      a.weaponOverride = (P.pistolT > 0) ? (w.S.hasRifle ? 'rifle' : 'pistol') : P.eatT > 0 ? 'olives' : undefined;
      if (P.forceAnim) anim = P.forceAnim;
    } else anim = a.anim;
    a.anim = anim; a.animK = a.animK2 !== undefined ? a.animK2 : k;
    if (anim === 'walk' || anim === 'run' || anim === 'charge') a.phase += Math.abs(a.vx) * dt * (anim === 'charge' ? .05 : .042);
    const tgt = Rig.pose(a, w.T);
    const fast = anim === 'staff' || anim === 'swing' || anim === 'pistol' || anim === 'shoot' || anim === 'down' || anim === 'hurt';
    Rig.blend(a.pose, tgt, 1 - Math.exp(-dt * (fast ? 34 : 14)));
    if (anim === 'down') a.pose.rot = tgt.rot;
    // a short knee bend when you land, so a jump settles instead of stopping dead
    if (a.landT > 0) { a.landT -= dt; if (anim !== 'staff' && anim !== 'crouch') a.pose.by += 1.6 * (a.landT / .14); }
  }

  /* ================= COMBAT ================= */
  function hitEnemy(e, dmg, knock, src, heavy) {
    if (e.dead) return false;
    const fromX = src.x, d = U.sgn(e.x - fromX), front = (-d) === e.face;
    // shields block from the front
    if ((e.ek === 'shield' || e.ek === 'wallguard') && e.shieldUp > .6 && front && !heavy) { blockFx(e, d, src); return 'block'; }
    if ((e.ek === 'shield' || e.ek === 'wallguard') && e.shieldUp > .6 && front && heavy) { blockFx(e, d, src); e.shieldUp = .2; e.state = 'stagger'; e.t = .7; return 'block'; }
    if (e.ek === 'boss' && e.guarded) { blockFx(e, d, src); return 'block'; }
    const AIk = World.AI[e.ek]; if (AIk && AIk.block && AIk.block(e, d, front, heavy, src, K)) { blockFx(e, d, src); return 'block'; }
    if (e.isBoss && e.state === 'wait') return false;
    const mult = (e.state === 'stun' || e.state === 'reload') ? 2 : 1;
    e.hp -= dmg * mult; e.flash = .1; e.awake = true;
    hitStop(C.player.staff.hitStop * (heavy ? 1.6 : 1));
    Au.hit(pan(e.x), heavy || mult > 1);
    const hy = e.y - e.h * .6;
    sparks(e.x - d * 10, hy, heavy ? 12 : 7, [255, 220, 150], heavy ? 380 : 280); ring(e.x - d * 6, hy, heavy ? 46 : 30); dust(e.x, e.y, 2, 8);
    shake(heavy ? .22 : .1);
    if (mult > 1) floatText(e.x, e.y - e.h - 20, '×2', '#ffd27a');
    if (e.hp <= 0) { knockOut(e, d, src); return true; }
    if (e.isBoss) {
      e.vx = d * Math.abs(knock) * .25;
      bossHitFx(e, heavy || mult > 1);
      if (e.ek !== 'boss') return true;
      const frac = e.hp / e.mhp, at = C.enemies.boss.shieldWallAt;
      if (e.walls < at.length && frac <= at[e.walls] && e.state !== 'charge') { e.walls++; bossShieldWall(e); }
      return true;
    }
    e.vx = d * Math.abs(knock); e.vy = heavy ? -260 : -120;
    if (e.state !== 'charge') { e.state = 'hurt'; e.t = heavy ? .5 : .3; e.anim = 'hurt'; }
    if (e.ek === 'shield' || e.ek === 'wallguard') e.shieldUp = Math.min(e.shieldUp, .3);
    return true;
  }
  function blockFx(e, d, src) {
    Au.clang(pan(e.x)); sparks(e.x - d * 24, e.y - e.h * .55, 10, [210, 230, 255], 320); ring(e.x - d * 24, e.y - e.h * .55, 26, [200, 220, 255]);
    hitStop(.04);
    if (src && src.kind === 'player') { src.vx = -d * 260; if (!w.S.flags.tut_shield) tutorial('shield', 'tut_shield', 'down'); }
    e.vx = d * 40;
  }
  function knockOut(e, d, src) {
    e.dead = true; e.state = 'down'; e.anim = 'down'; e.animK2 = 0; e.t = 0; e.vx = d * 220; e.vy = -300; e.stars = true;
    if (FAS.Tips) FAS.Tips.met(e.ek);
    Au.ko(pan(e.x)); dust(e.x, e.y, 8, 14);
    const loot = C.money.loot[e.ek] || 20; coins(e.x, e.y, loot);
    if (e.ek === 'gunner' && Math.random() < .5) w.pickups.push({ k: 'ammo', x: e.x, y: Math.min(e.y, G) - 30, got: false, t: 0, vy: -200, fall: true });
    if (src && src.kind === 'ally') { giveXp(src, C.soldiers.xpPerKO); if (src.ref) src.ref.kos = (src.ref.kos || 0) + 1; }
    w.S.stats = w.S.stats || {}; w.S.stats.kos = (w.S.stats.kos || 0) + 1;
    if (e.post) { const b = w.barriers.find(b => b.id === e.post); if (b) b.target = 1; }
    if (e.isBoss) bossDefeated(e);
    if (e.onKO) e.onKO(e, K);
    if (w.arena && e.arena === w.arena.id && FAS.Bark && Math.random() < .25) FAS.Bark.say('ko');
  }
  function giveXp(a, n) {
    const s = a.ref; if (!s) return;
    s.xp += n; const L = C.soldiers.xpLevels;
    while (s.lvl < L.length - 1 && s.xp >= L[s.lvl]) {
      s.lvl++;
      // a raw volunteer becomes a real fighter at level 2 (V2 volunteers)
      if (s.raw && FAS.Camp.levelUp(s)) { a.mhp = s.mhp; a.hp = s.mhp; FAS.UI.toast(t('raw_done', { name: FAS.nm(s.id) }), 'good'); }
      else { s.mhp += C.soldiers.hpPerLevel; a.mhp = s.mhp; a.hp = Math.min(a.mhp, a.hp + C.soldiers.hpPerLevel); }
      if (s.lvl >= 3) a.dmg = C.soldiers[s.role].dmg + 1;
      Au.levelUp(); floatText(a.x, a.y - 140, t('level_up', { name: FAS.nm(s.id), n: s.lvl }), '#9fe0ff');
    }
    FAS.UI.hud();
  }
  function hurtPlayer(dmg, dir, noKnock) {
    const P = w.P;
    if (P.inv > 0 || P.dead || w.freeze) return false;
    P.hp -= dmg; P.inv = C.player.invuln; P.flash = .12; P.atk = null; P.eatT = 0;
    if (!noKnock) { P.vx = dir * C.player.knockback; P.vy = -340; P.onGround = false; }
    Au.hurt(); shake(.3); hitStop(.06); FAS.UI.hurtFlash();
    FAS.UI.hud();
    if (P.hp <= 0) { P.hp = 0; P.dead = true; P.deadT = 0; w.slow = .35; w.slowT = 1.2; FAS.Game.playerDown(); }
    return true;
  }
  function hurtFriend(f, dmg, dir) {
    if (f.kind === 'player') return hurtPlayer(dmg, dir);
    if (f.state === 'wounded' || f.inv > 0) return false;
    f.hp -= dmg; f.flash = .12; f.inv = .5; f.vx = dir * 240; Au.hit(pan(f.x));
    sparks(f.x, f.y - 70, 5);
    if (f.hp <= 0) woundAlly(f); else { f.state = 'hurt'; f.t = .3; }
    FAS.UI.hud();
    return true;
  }
  function woundAlly(a) {
    a.hp = 0; a.state = 'wounded'; a.anim = 'wounded'; a.vx = 0; a.downT = w.canFall ? C.soldiers.downTime : 3;
    Au.ko(pan(a.x));
    if (w.canFall) { FAS.UI.toast(t('soldier_down', { name: FAS.nm(a.id) }), 'alert'); tutorial('revive', 'tut_revive', 'use'); }
  }
  function reviveAlly(a) {
    a.state = 'idle'; a.anim = 'idle'; a.hp = Math.max(1, Math.round(a.mhp * C.soldiers.reviveHp)); a.inv = 1;
    Au.revive(); sparks(a.x, a.y - 60, 10, [170, 230, 255], 160); FAS.UI.toast(t('soldier_up', { name: FAS.nm(a.id) }), 'good'); FAS.UI.hud();
  }
  // V2 stage 5: carried to the base hospital; too late, or no one there to treat him, and he is gone
  function carryAlly(a) {
    const S = w.S, Hc = C.hospital, p = a.ref;
    let ch = Hc.noStaff;
    if (FAS.Base && FAS.Base.open(S)) { const hs = FAS.Base.workers(S, 'hospital'); if (hs.length) ch = Math.min(Hc.max, Hc.staffed + hs.reduce((n, q) => n + Hc.perWorker * (q.trait === 'nurse' ? 2 : 1), 0)); }
    if (p && Math.random() < ch) {
      a.state = 'lost'; a.lostT = 0; p.status = 'base'; p.job = null; p.wounded = true;
      S.stats = S.stats || {}; S.stats.carried = (S.stats.carried || 0) + 1; if (FAS.Tips) FAS.Tips.show('hospital');
      Au.ko(pan(a.x)); FAS.UI.toast(t('soldier_carried', { name: FAS.nm(a.id) }), 'info'); FAS.UI.hud();
      return;
    }
    loseAlly(a);
  }
  function loseAlly(a) {
    a.state = 'lost'; a.lostT = 0; a.ref.alive = false; a.ref.fellIn = w.S.chapter;
    Au.lost(); FAS.UI.toast(t('soldier_lost', { name: FAS.nm(a.id) }), 'alert'); FAS.UI.hud();
  }

  /* ================= ENEMY AI ================= */
  function nearestFriend(e) {
    let best = w.P, bd = 1e9;
    for (const f of friends()) { const d = Math.abs(f.x - e.x) + (Math.abs(f.y - e.y) > 60 ? 300 : 0); if (d < bd) { bd = d; best = f; } }
    return best;
  }
  function updateEnemy(e, dt) {
    e.t -= dt; e.cool -= dt; e.flash -= dt; e.T = w.T;
    if (e.fadeIn) { e.alpha = Math.min(1, e.alpha + dt * 2); if (e.alpha >= 1) e.fadeIn = 0; }
    if (e.dead) {
      e.animK2 = U.clamp((e.animK2 || 0) + dt * 1.6, 0, 1);
      e.vx *= .92; physics(e, dt, false);
      e.t += 0; e.deadT = (e.deadT || 0) + dt;
      if (e.deadT > 1.6) e.alpha = Math.max(0, 1 - (e.deadT - 1.6) / .9);
      if (e.deadT > 2.6 && !e.isBoss) e.gone = true;
      animate(e, dt); return;
    }
    if (e.ek === 'boss') { updateBoss(e, dt); return; }
    if (World.AI[e.ek]) { World.AI[e.ek].update(e, dt, K); return; }
    const P = w.P, cfg = e.cfg;
    if (!e.awake) { if (Math.abs(P.x - e.x) < cfg.wakeRange && w.P.x > e.x - cfg.wakeRange) e.awake = true; else { e.anim = 'idle'; animate(e, dt); return; } }
    const tg = nearestFriend(e), dx = tg.x - e.x, ad = Math.abs(dx);
    // shields: lower while swinging or when the target hides behind cover
    if (e.shieldUp !== undefined) {
      const eye = [e.x, e.y - 96], tc = [tg.x, tg.y - (tg.crouch ? 40 : 70)];
      const canSee = !(tg.crouch && !los(eye[0], eye[1], tc[0], tc[1]));
      if (!canSee && e.seen) { e.seen = false; e.searchT = cfg.searchTime; e.lastSeenX = tg.x; if (!w.S.flags.tut_shield) tutorial('shield', 'tut_shield', 'down'); }
      if (canSee && !e.seen) { e.seen = true; e.raiseT = cfg.raiseTime; }
      e.raiseT = Math.max(0, (e.raiseT || 0) - dt);
      const want = (e.state === 'idle' || e.state === 'walk') && e.seen && e.raiseT <= 0 ? 1 : 0;
      e.shieldUp += (want - e.shieldUp) * Math.min(1, dt * (want ? 6 : 10));
    }
    if (e.ek === 'gunner' || e.ek === 'sniper') { updateGunner(e, dt, tg, dx, ad); return; }
    const reach = cfg.reach + (tg.w + e.w) / 2;
    switch (e.state) {
      case 'hurt': e.vx *= .88; e.anim = 'hurt'; if (e.t <= 0) e.state = 'idle'; break;
      case 'stagger': e.vx *= .85; e.anim = 'stun'; if (e.t <= 0) e.state = 'idle'; break;
      case 'windup':
        e.vx = 0; e.anim = 'windup';
        if (e.t <= 0) { e.state = 'swing'; e.t = .22; Au.swing(pan(e.x)); }
        break;
      case 'swing': {
        e.anim = 'swing'; e.animK2 = 1 - e.t / .22; e.vx = e.face * 40;
        if (!e.didHit && e.animK2 > .4) {
          e.didHit = true;
          for (const f of friends()) { const fd = f.x - e.x; if (U.sgn(fd) === e.face && Math.abs(fd) < reach + 14 && Math.abs(f.y - e.y) < 60) hurtFriend(f, cfg.dmg, e.face); }
        }
        if (e.t <= 0) { e.state = 'recover'; e.t = cfg.recover; e.cool = cfg.cool; e.animK2 = undefined; }
        break;
      }
      case 'recover': e.vx *= .8; e.anim = 'idle'; if (e.t <= 0) e.state = 'idle'; break;
      default: {
        let goal = tg.x;
        if (e.shieldUp !== undefined && !e.seen) { goal = e.lastSeenX; e.searchT -= dt; if (e.searchT <= 0) { e.seen = true; e.raiseT = 0; } }
        const gx = goal - e.x;
        e.face = U.sgn(gx);
        const sp = cfg.speed * (e.shieldUp !== undefined && !e.seen ? .5 : 1);
        if (Math.abs(gx) > reach - 6) { e.vx = e.face * sp; e.anim = 'walk'; }
        else { e.vx = 0; e.anim = 'idle'; }
        if (ad < reach && e.cool <= 0 && Math.abs(tg.y - e.y) < 60 && (e.seen !== false)) {
          e.state = 'windup'; e.t = cfg.windup; e.didHit = false; e.face = U.sgn(dx);
          if (!w.S.flags.tut_tell && e.ek === 'guard') tutorial('tell', 'tut_tell', 'attack');
        }
      }
    }
    const blocked = physics(e, dt, false);
    if (blocked && e.onGround && e.ek === 'guard' && e.state === 'idle') e.vy = -760;
    // never walk into the river, and stay near the fight
    if (overPit(e.x + e.face * 30) && e.onGround) { e.x -= e.face * 4; e.vx = 0; }
    if (w.lock && !e.entering) e.x = U.clamp(e.x, w.lock.l + 30, w.lock.r - 30);
    if (e.entering && w.lock && e.x > w.lock.l + 40 && e.x < w.lock.r - 40) e.entering = false;
    animate(e, dt);
  }
  function updateGunner(e, dt, tg, dx, ad) {
    const cfg = e.cfg;
    e.face = U.sgn(dx);
    e.vx = 0;
    const mx = e.x + e.face * 40, my = e.y - 88;
    // close: rifle butt
    if (ad < 70 && Math.abs(tg.y - e.y) < 60 && e.state !== 'aim') {
      if (e.state !== 'windup' && e.state !== 'swing' && e.cool <= 0) { e.state = 'windup'; e.t = .5; e.didHit = false; }
    }
    switch (e.state) {
      case 'hurt': e.anim = 'hurt'; if (e.t <= 0) e.state = 'idle'; e.vx *= .8; break;
      case 'windup': e.anim = 'windup'; if (e.t <= 0) { e.state = 'swing'; e.t = .2; Au.swing(pan(e.x)); } break;
      case 'swing': e.anim = 'swing'; e.animK2 = 1 - e.t / .2; if (!e.didHit && e.animK2 > .4) { e.didHit = true; if (Math.abs(tg.x - e.x) < 80) hurtFriend(tg, 1, e.face); } if (e.t <= 0) { e.state = 'idle'; e.cool = 1.2; e.animK2 = undefined; } break;
      case 'aim': {
        e.anim = 'aim';
        e.aimX += (tg.x - e.aimX) * Math.min(1, dt * 3); e.aimY += ((tg.y - (tg.crouch ? 40 : 70)) - e.aimY) * Math.min(1, dt * 3);
        if (e.t <= 0) {
          e.state = 'fire'; e.t = .25; e.cool = cfg.shotCool;
          // the shot: blocked by crates
          let hitX = e.aimX, hitY = e.aimY, blockedBy = null;
          const dxl = e.aimX - mx, dyl = e.aimY - my, L = Math.hypot(dxl, dyl) || 1;
          const ex = mx + dxl / L * 1400, ey = my + dyl / L * 1400;
          let best = 1e9;
          for (const s of w.solids) if (s.crate && U.segRect(mx, my, ex, ey, s)) { const d = Math.hypot(s.x + s.w / 2 - mx, s.y - my); if (d < best) { best = d; blockedBy = s; } }
          let victim = null;
          for (const f of friends()) {
            const b = box(f); if (U.segRect(mx, my, ex, ey, b)) { const d = Math.hypot(f.x - mx, f.y - 60 - my); if (d < best) { best = d; victim = f; blockedBy = null; } }
          }
          if (victim) { hurtFriend(victim, cfg.dmg, U.sgn(victim.x - e.x)); hitX = victim.x; hitY = victim.y - 70; }
          else if (blockedBy) { hitX = blockedBy.x + (e.face > 0 ? 0 : blockedBy.w); hitY = U.clamp(my + dyl / L * Math.abs((hitX - mx) / (dxl / L || 1)), blockedBy.y, blockedBy.y + blockedBy.h); sparks(hitX, hitY, 8, [255, 220, 150], 240); Au.whiz(pan(hitX)); dust(hitX, hitY, 2, 6); if (!w.S.flags.coverWorked && w.P.crouch) { w.S.flags.coverWorked = true; } }
          else { hitX = ex; hitY = ey; Au.whiz(pan(w.P.x)); }
          part({ k: 'tracer', x: mx, y: my, x2: hitX, y2: hitY, l: .09, ml: .09 });
          part({ k: 'muzzle', x: mx, y: my, l: .07, ml: .07, s: 22 });
          Au.shot(pan(e.x), true);
        }
        break;
      }
      case 'fire': e.anim = 'shoot'; e.animK2 = 1 - e.t / .25; if (e.t <= 0) { e.state = 'idle'; e.animK2 = undefined; } break;
      default: {
        e.anim = 'aim';
        const visible = ad < cfg.range && (!tg.crouch || los(mx, my, tg.x, tg.y - 40));
        if (visible && e.cool <= 0 && onScreen(e.x, e.ek === 'sniper' ? 520 : 40)) { e.state = 'aim'; e.t = cfg.aim; e.aimX = tg.x; e.aimY = tg.y - 70; Au.aim(pan(e.x)); }
      }
    }
    physics(e, dt, false);
    animate(e, dt);
  }

  /* ================= BOSS: Jabir, the Warden of Idlib ================= */
  function updateBoss(e, dt) {
    const cfg = C.enemies.boss, P = w.P;
    e.T = w.T;
    if (e.state === 'wait') { e.anim = 'idle'; e.face = -1; animate(e, dt); physics(e, dt, false); return; }
    const tg = nearestFriend(e), dx = tg.x - e.x, ad = Math.abs(dx);
    const angry = e.hp < e.mhp * .5;
    e.slamT -= dt;
    // below half health Jabir radios for barrel bombs on the yard
    if (angry && cfg.babaEvery && FAS.Events) { e.babaT = (e.babaT === undefined ? 2 : e.babaT) - dt; if (e.babaT <= 0) { e.babaT = cfg.babaEvery * K.diff().cool; if (!e.babaSaid) { e.babaSaid = true; FAS.Bark.say('baba', true); Au.heli(true); K.after(6, () => Au.heli(false)); } FAS.Events.dropBarrel(K, U.clamp(P.x + P.vx * .8, X.arenaL + 80, X.arenaR - 80)); } }
    switch (e.state) {
      case 'intro': e.anim = 'shout'; e.vx = 0; break;
      case 'hurt': e.state = 'idle'; break;
      case 'windup': e.anim = 'windup'; e.vx = 0; if (e.t <= 0) { e.state = 'swing'; e.t = .26; Au.swing(pan(e.x), true); e.didHit = false; } break;
      case 'swing': e.anim = 'swing'; e.animK2 = 1 - e.t / .26; e.vx = e.face * 70;
        if (!e.didHit && e.animK2 > .4) { e.didHit = true; for (const f of friends()) { const fd = f.x - e.x; if (U.sgn(fd) === e.face && Math.abs(fd) < cfg.reach + 50 && Math.abs(f.y - e.y) < 80) hurtFriend(f, cfg.dmg, e.face); } shake(.12); }
        if (e.t <= 0) { e.state = 'recover'; e.t = cfg.recover; e.cool = cfg.cool * (angry ? .8 : 1); e.animK2 = undefined; } break;
      case 'recover': e.anim = 'idle'; e.vx *= .8; if (e.t <= 0) e.state = 'idle'; break;
      case 'tell':
        e.anim = 'tell'; e.vx = 0; e.face = U.sgn(dx);
        if (Math.random() < dt * 20) dust(e.x - e.face * 30, e.y, 1, 10);
        if (e.t <= 0) { e.state = 'charge'; e.t = cfg.slamTime; e.hitSet = new Set(); Au.stomp(pan(e.x)); shake(.15); if (!w.S.flags.tut_crate) tutorial('crate', 'tut_crate', 'move'); }
        break;
      case 'charge': {
        e.anim = 'charge'; e.vx = e.face * cfg.slamSpeed;
        if (Math.random() < dt * 30) dust(e.x - e.face * 20, e.y, 1, 12);
        for (const f of friends()) if (!e.hitSet.has(f) && U.ov(box(e), box(f))) { e.hitSet.add(f); hurtFriend(f, cfg.slamDmg, e.face); if (f.kind === 'player') { f.vx = e.face * 640; f.vy = -420; } }
        // crate: he slams into it and is dazed
        for (const s of w.solids) if (s.crate && U.ov({ x: e.x - e.w / 2 + e.face * 10, y: e.y - e.h, w: e.w, h: e.h }, s)) {
          breakCrate(s); e.state = 'stun'; e.t = cfg.crateStun; e.vx = -e.face * 120; shake(.45); Au.boom(pan(e.x), .8); hitStop(.12);
          FAS.UI.toast(t('tut_crate'), 'good');
          break;
        }
        if (e.state === 'charge') {
          const lo = X.arenaL + 50, hi = X.arenaR - 30;
          if ((e.x < lo && e.face < 0) || (e.x > hi && e.face > 0)) { e.x = U.clamp(e.x, lo, hi); e.state = 'stun'; e.t = cfg.wallStun; e.vx = 0; shake(.3); Au.stomp(pan(e.x)); dust(e.x + e.face * 30, e.y, 8, 16); }
          else if (e.t <= 0) { e.state = 'recover'; e.t = .6; e.vx = 0; }
        }
        break;
      }
      case 'stun': e.anim = 'stun'; e.vx *= .85; e.stars = true; if (e.t <= 0) { e.state = 'idle'; e.stars = false; e.slamT = cfg.slamEvery; } break;
      case 'wall': {
        // stays back behind his shield guards until they fall
        e.anim = e.t > 0 ? 'shout' : 'idle'; e.face = U.sgn(dx);
        const home = X.arenaR - 140; e.vx = Math.abs(home - e.x) > 10 ? U.sgn(home - e.x) * 160 : 0;
        if (e.vx) e.anim = 'walk';
        const left = w.enemies.some(q => q.wallGuard && !q.dead);
        if (!left) { e.guarded = false; e.state = 'idle'; e.slamT = 1.2; dropCrates(); Au.shout(pan(e.x)); }
        break;
      }
      default: {
        e.face = U.sgn(dx);
        const reach = cfg.reach + (tg.w + e.w) / 2;
        if (ad > reach - 8) { e.vx = e.face * (angry ? cfg.angrySpeed : cfg.speed); e.anim = 'walk'; } else { e.vx = 0; e.anim = 'idle'; }
        if (e.slamT <= 0 && ad > 200) { e.state = 'tell'; e.t = cfg.slamTell; e.slamT = cfg.slamEvery; Au.shout(pan(e.x)); }
        else if (ad < reach && e.cool <= 0) { e.state = 'windup'; e.t = cfg.windup * (angry ? .85 : 1); }
      }
    }
    physics(e, dt, false);
    if (e.state !== 'charge') e.x = U.clamp(e.x, X.arenaL + 50, X.arenaR - 30);
    animate(e, dt);
  }
  function bossShieldWall(e) {
    e.state = 'wall'; e.t = 1.4; e.guarded = true; e.vx = 0;
    FAS.Story.say(['boss_wall']); Au.shout(pan(e.x));
    // guards march in from the gate side straight away (spaced out so they arrive one after the other)
    for (const dx of [90, 260]) { const g = mkEnemy('wallguard', X.arenaR + dx, { arena: 'boss', awake: true }); g.entering = true; g.face = -1; w.enemies.push(g); }
  }
  function breakCrate(s) {
    w.solids = w.solids.filter(q => q !== s);
    debris(s.x + s.w / 2, s.y + s.h / 2, 16); dust(s.x + s.w / 2, G, 10, 18); Au.crate(pan(s.x));
  }
  function dropCrates() {
    for (const x of w.bossCrates) if (!w.solids.some(s => s.crate && s.x === x)) {
      const s = { x, y: G - 64, w: 64, h: 64, crate: true, drop: 1 }; w.solids.push(s);
      setTimeout(() => { if (w) { dust(x + 32, G, 8, 14); Au.land(pan(x), 2); } }, 260);
    }
  }
  function bossDefeated(e) {
    const S = w.S; S.flags.bossDown = true; w.lock = null;
    w.slow = .25; w.slowT = 1.9; shake(.7); Au.boom(0, 1); Au.setIntensity(0); Au.setMusic('silent');
    // the last blow: white flash, the camera leans in, a burst, then the name card
    w.flashT = .45; w.punch = .12; hitStop(.18);
    const hy = e.y - e.h * .6;
    ring(e.x, hy, 120, [255, 230, 170]); ring(e.x, hy, 70, [255, 255, 255]); sparks(e.x, hy, 40, [255, 214, 120], 520); dust(e.x, e.y, 16, 24);
    K.after(1.1, () => { Au.levelUp(); FAS.UI.banner(t('boss_down_k'), t(L.bossName), t('boss_down_x'), 2600); });
    for (const q of w.enemies) if (!q.dead && q !== e) { knockOut(q, U.sgn(q.x - e.x), null); }
    FAS.UI.bossBar(null);
    K.after(2.6, () => FAS.Story.ending());
  }
  World.startBoss = function () {
    const b = w.boss; b.state = 'idle'; b.awake = true; b.slamT = 2.5; b.cool = 1;
    w.lock = { l: X.arenaL, r: X.arenaR };
    FAS.UI.bossBar(b); FAS.UI.objective(L.bossObj || 'obj_boss'); Au.setMusic('boss');
    // the fight begins: his name slams in
    FAS.UI.banner(t('boss_k'), t(L.bossName), t(L.bossName + '_ar'), 2800);
    Au.boom(0, .7); Au.shout(0); shake(.35); w.punch = .06; Au.setIntensity(.75);
  };
  // every hit on a boss lands harder: a longer freeze, the camera leans in, the bar shakes
  function bossHitFx(e, big) {
    const F = C.bossFeel;
    hitStop(C.player.staff.hitStop * F.hitStop * (big ? 1.5 : 1));
    w.punch = Math.max(w.punch || 0, big ? .035 : .018);
    FAS.UI.bossHit(big);
    if (!e.rage && e.hp / e.mhp <= F.rageAt) bossRage(e);
  }
  // half his health gone: he roars, glows red and fights faster
  function bossRage(e) {
    const F = K.fight('bossFeel'); e.rage = true;
    const c = e.cfg = Object.assign({}, e.cfg);
    for (const k in c) {
      if (typeof c[k] !== 'number') continue;
      if (/speed/i.test(k)) c[k] *= F.rageSpeed;
      else if (/cool|every|tell|windup|aim|wait|rest|recover/i.test(k)) c[k] *= F.rageQuick;
    }
    const hy = e.y - e.h * .6;
    Au.shout(pan(e.x)); Au.boom(pan(e.x), .6); shake(.5); hitStop(.22); w.punch = .07;
    ring(e.x, hy, 110, [255, 90, 70]); sparks(e.x, hy, 24, [255, 110, 80], 420);
    e.anim = 'shout';
    FAS.UI.warn(t('boss_rage_warn')); FAS.UI.bossBar(e, true);
    if (L.bossRage) { FAS.Talk.clear(); FAS.Talk.play([L.bossRage]); }
    Au.setIntensity(1);
  }

  /* ================= YOUR SOLDIERS ================= */
  function updateAlly(a, dt, i) {
    a.t -= dt; a.cool -= dt; a.flash -= dt; a.inv = Math.max(0, a.inv - dt); a.T = w.T;
    if (a.fadeIn) { a.alpha = Math.min(1, a.alpha + dt * 2); if (a.alpha >= 1) a.fadeIn = 0; }
    const P = w.P, cfg = C.soldiers[a.role];
    if (a.state === 'lost') { a.lostT += dt; a.alpha = Math.max(0, 1 - a.lostT / 1.6); a.anim = 'wounded'; if (a.lostT > 1.7) a.state = 'gone'; animate(a, dt); return; }
    if (a.state === 'wounded') {
      a.anim = 'wounded'; a.vx = 0; a.downT -= dt;
      if (a.downT <= 0) { if (w.canFall) carryAlly(a); else { a.state = 'idle'; a.hp = Math.max(1, Math.round(a.mhp * .5)); } }
      physics(a, dt, false); animate(a, dt); return;
    }
    if (w.freeze || w.allyHold) { a.vx = a.holdVx !== undefined ? a.holdVx : a.vx * .8; a.anim = Math.abs(a.vx) > 20 ? 'walk' : 'idle'; physics(a, dt, false); animate(a, dt); Rig.updateScarf(a, dt, -60); return; }
    // target: closest awake enemy near the leader
    let tg = null, bd = a.role === 'gunner' ? cfg.range : 420;
    for (const e of w.enemies) { if (e.dead || !e.awake || e.noTarget || e.isBoss && e.state === 'wait') continue; const d = Math.abs(e.x - a.x); if (d < bd && Math.abs(e.x - P.x) < 700 && (Math.abs(e.y - a.y) < 90 || (e.air && a.role === 'gunner'))) { bd = d; tg = e; } }
    if (a.state === 'hurt') { a.vx *= .85; a.anim = 'hurt'; if (a.t <= 0) a.state = 'idle'; }
    else if (a.state === 'swing') {
      a.vx = 0; a.anim = 'swing'; a.animK2 = 1 - a.t / .28;
      if (!a.didHit && a.animK2 > .45) { a.didHit = true; if (tg && Math.abs(tg.x - a.x) < cfg.reach + (tg.w + a.w) / 2 + 12) hitEnemy(tg, a.dmg, a.face * 200, a); }
      if (a.t <= 0) { a.state = 'idle'; a.cool = cfg.cool * (a.ref && a.ref.raw ? C.volunteers.rawCool : 1); a.animK2 = undefined; }
    } else if (a.state === 'shoot') {
      a.vx = 0; a.anim = 'shoot'; a.animK2 = 1 - a.t / .3;
      if (a.t <= 0) { a.state = 'idle'; a.animK2 = undefined; }
    } else if (tg) {
      a.face = U.sgn(tg.x - a.x);
      if (a.role === 'gunner') {
        const d = Math.abs(tg.x - a.x);
        if (d < 150) { a.vx = -a.face * cfg.speed * .7; a.anim = 'walk'; }
        else if (d > cfg.range * .8) { a.vx = a.face * cfg.speed; a.anim = 'run'; }
        else { a.vx = 0; a.anim = 'aim'; }
        if (a.cool <= 0 && d < cfg.range) {
          const mx = a.x + a.face * 40, my = a.y - 88;
          if (los(mx, my, tg.x, tg.y - 70)) {
            a.state = 'shoot'; a.t = .3; a.cool = cfg.cool * (a.ref && a.ref.raw ? C.volunteers.rawCool : 1);
            w.bullets.push({ x: mx, y: my, vx: a.face * 1400, vy: ((tg.y - 70) - my) / (d / 1400 + .001), l: .9, dmg: a.dmg, from: 'A', src: a });
            part({ k: 'muzzle', x: mx, y: my, l: .07, ml: .07, s: 20 }); Au.shot(pan(a.x), true);
          }
        }
      } else {
        const gap = Math.abs(tg.x - a.x) - (tg.w + a.w) / 2;
        if (gap > cfg.reach - 8) { a.vx = a.face * cfg.speed; a.anim = 'run'; }
        else { a.vx = 0; a.anim = 'idle'; if (a.cool <= 0) { a.state = 'swing'; a.t = .28; a.didHit = false; Au.swing(pan(a.x)); } }
      }
    } else {
      // formation behind the leader
      const slot = P.x - P.face * (70 + i * 55), dx = slot - a.x;
      if (Math.abs(dx) > 14) { a.vx = U.clamp(dx * 3, -cfg.speed, cfg.speed); a.face = U.sgn(dx); a.anim = Math.abs(a.vx) > 180 ? 'run' : 'walk'; }
      else { a.vx = 0; a.face = P.face; a.anim = 'idle'; }
    }
    // jump crates and the bridge gap
    const ahead = a.x + U.sgn(a.vx) * 50;
    const blocked = physics(a, dt, false);
    if (a.onGround && Math.abs(a.vx) > 20 && (blocked || overPit(ahead))) { a.vy = -820; }
    if (a.y > H + 80) { a.x = P.x - P.face * 60; a.y = G; a.vy = 0; dust(a.x, G, 6); }
    let lo = 30, hi = END - 60; if (w.lock) { lo = w.lock.l + 30; hi = w.lock.r - 30; }
    a.x = U.clamp(a.x, lo, hi);
    animate(a, dt);
    Rig.updateScarf(a, dt, -60 - Math.abs(a.vx) * .6 * a.face);
  }

  /* ================= bullets, pickups, coins ================= */
  function updateBullets(dt) {
    for (const b of w.bullets) {
      const px = b.x, py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt;
      for (const s of w.solids) if (s.crate && U.segRect(px, py, b.x, b.y, s)) { b.l = 0; sparks(b.x, b.y, 5, [255, 220, 150], 200); dust(b.x, b.y, 1, 5); break; }
      if (b.l <= 0) continue;
      for (const e of w.enemies) {
        if (e.dead || (e.isBoss && e.state === 'wait')) continue;
        if (b.hit && b.hit.has(e)) continue;
        if (U.segRect(px, py, b.x, b.y, box(e))) { hitEnemy(e, b.dmg, U.sgn(b.vx) * (b.pierce ? 260 : 120), b.src, false); if (b.hit && b.pierce > 0) { b.hit.add(e); b.pierce--; continue; } b.l = 0; break; }
      }
    }
    w.bullets = w.bullets.filter(b => b.l > 0);
  }
  function updatePickups(dt) {
    const P = w.P, S = w.S;
    for (const p of w.pickups) {
      if (p.got) continue; p.t += dt;
      if (p.fall) { p.vy += 1500 * dt; p.y += p.vy * dt; const g = groundBelow(p.x, p.y) - 20; if (p.y >= g) { p.y = g; p.vy = 0; p.fall = false; } }
      if (Math.abs(P.x - p.x) < 34 && Math.abs((P.y - 50) - p.y) < 70) {
        p.got = true;
        if (p.k === 'olive') { S.olives = Math.min(C.olives.max, S.olives + 1); floatText(p.x, p.y - 20, '+1 🫒', '#bfe8a0'); Au.pickup(); if (P.hp < P.mhp) tutorial('olive', 'tut_olive', 'olive'); }
        else if (p.k === 'ammo') { if (S.hasPistol) { S.ammo = Math.min(FAS.Arms.maxAmmo(S), S.ammo + (S.hasRifle ? 12 : 6)); floatText(p.x, p.y - 20, '+6', '#ffd27a'); } else { S.funds += 10; floatText(p.x, p.y - 20, '+10', '#ffd27a'); } Au.pickup(); }
        sparks(p.x, p.y, 8, [200, 240, 170], 140); FAS.UI.hud();
      }
    }
    for (const c of w.coins) {
      c.t += dt; c.spin += dt * 10;
      const dx = P.x - c.x, dy = (P.y - 60) - c.y, d = Math.hypot(dx, dy);
      if (c.t > .45 && d < 170) { c.vx += dx / d * 2600 * dt; c.vy += dy / d * 2600 * dt; c.vx *= .9; c.vy *= .9; }
      else { c.vy += 1500 * dt; c.vx *= .99; }
      c.x += c.vx * dt; c.y += c.vy * dt;
      const g = groundBelow(c.x, c.y - 2) - 6; if (c.y > g) { c.y = g; c.vy *= -.4; c.vx *= .7; }
      if (c.t > .45 && d < 30) { c.got = true; S.funds += c.v; Au.coin(); FAS.UI.hud(true); }
      if (c.t > 12) c.got = true;
    }
    w.coins = w.coins.filter(c => !c.got);
  }


  /* ================= leaves, wisps ================= */
  function newLeaf(anywhere) { return { x: Math.random() * (W + 200) - 100, y: anywhere ? Math.random() * H : -20 - Math.random() * 80, vx: -20 - Math.random() * 40, vy: 30 + Math.random() * 40, r: Math.random() * 6, vr: (Math.random() - .5) * 4, s: .6 + Math.random() * .9, ph: Math.random() * 6, d: .5 + Math.random() * .8 }; }
  function updateAmbient(dt) {
    const mix = Art.zoneMix(w.cam.x + W / 2);
    const day = w.light ? .45 + .55 * U.clamp(w.light.t, 0, 1) : 1;   // fewer leaves in streets and at night (V2: calmer city scenes)
    const want = Math.round((mix.grove * 26 + mix.ruin * 4 + mix.town * 6) * day * (w.leafBoost || 1));
    while (w.leaves.length < want) w.leaves.push(newLeaf(false));
    for (const l of w.leaves) {
      l.ph += dt * 2.2; l.x += (l.vx + Math.sin(l.ph) * 40 - (w.camDX || 0) * l.d * 60) * dt; l.y += (l.vy + Math.cos(l.ph * 1.3) * 20) * dt; l.r += l.vr * dt;
      if (l.y > H + 20 || l.x < -140) { if (w.leaves.length > want) l.dead = true; else Object.assign(l, newLeaf(false)); }
    }
    w.leaves = w.leaves.filter(l => !l.dead);
    for (const q of w.wisps) q.x -= q.v * dt;
  }

  /* ================= MAIN UPDATE ================= */
  World.update = function (dt) {
    if (!w) return;
    let rdt = dt;
    if (w.slowT > 0) { w.slowT -= dt; rdt = dt * w.slow; if (w.slowT <= 0) w.slow = 1; }
    if (w.hitStop > 0) { w.hitStop -= dt; rdt = 0; }
    if (w.punch) w.punch = Math.max(0, w.punch - dt * .35);
    if (w.flashT > 0) w.flashT -= dt;
    w.T += rdt;
    w.x = w.P.x;
    if (rdt > 0) {
      if (w.P.dead) w.P.deadT += rdt;
      updatePlayer(rdt);
      for (const e of w.enemies) { if (w.freeze && !e.dead) { e.vx = 0; e.T = w.T; if (e.draw) { if (World.AI[e.ek] && World.AI[e.ek].idle) World.AI[e.ek].idle(e, rdt, K); } else { animate(e, rdt); physics(e, rdt, false); } } else updateEnemy(e, rdt); }
      w.enemies = w.enemies.filter(e => !e.gone);
      w.allies.forEach((a, i) => updateAlly(a, rdt, i));
      w.allies = w.allies.filter(a => a.state !== 'gone');
      for (const n of w.npcs) { n.T = w.T; if (n.walkTo !== undefined) { const d = n.walkTo - n.x; n.vx = Math.abs(d) > 8 ? U.sgn(d) * (n.walkSpeed || 90) : 0; if (n.vx) { n.face = U.sgn(d); n.anim = 'walk'; } else if (n.anim === 'walk') n.anim = n.endAnim || 'idle'; n.x += n.vx * rdt; } animate(n, rdt); }
      updateBullets(rdt); updatePickups(rdt); updateArena();
      for (const ev of w.events) if (!ev.done && ev.update) ev.update(rdt, K);
      w.events = w.events.filter(ev => !ev.done || ev.keep);
      // triggers
      for (const tr of w.triggers) if (!tr.fired && w.P.x >= tr.x && !w.freeze) { tr.fired = true; tr.fn(); }
      // barriers
      for (const b of w.barriers) { if (b.target !== undefined) b.open += (b.target - b.open) * Math.min(1, rdt * 3); }
      w.gate.open += (w.gate.target - w.gate.open) * Math.min(1, rdt * .7);
    }
    // particles
    for (const p of w.parts) { p.l -= dt; p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.rot += p.vr * dt; if (p.k === 'casing' || p.k === 'debris') { const g = G; if (p.y > g) { p.y = g; p.vy *= -.35; p.vx *= .6; p.vr *= .5; } } }
    w.parts = w.parts.filter(p => p.l > 0);
    updateAmbient(dt);
    // camera
    updateCamera(dt);
    // music: builds only when there is a fight
    const fight = w.enemies.some(e => !e.dead && e.awake && Math.abs(e.x - w.P.x) < 900 && !(e.isBoss && e.state === 'wait'));
    if (!w.freeze) Au.setIntensity(fight ? 1 : 0);
    // ambience follows the light
    const Lt = w.light || Art.light(0);
    Au.amb.night = U.clamp(1 - Lt.t * 1.6, 0, 1); Au.amb.birds = U.clamp((Lt.t - .4) * 2, 0, 1); Au.amb.wind = .6 + (1 - Lt.t) * .4;
    let radio = 0; for (const x of (L.radios || [])) radio = Math.max(radio, 1 - Math.abs(w.P.x - x) / 700);
    Au.amb.radio = U.clamp(radio, 0, 1) * (w.S.flags.bossDown ? 0 : 1);
    FAS.UI.bossTick(w.boss);
    FAS.UI.stam((w.P.stam === undefined ? C.player.stamina.max : w.P.stam) / C.player.stamina.max);
    if (w.revive) FAS.UI.reviveRing(w.revive.k); else FAS.UI.reviveRing(-1);
  };
  function updateCamera(dt) {
    const c = w.cam, prev = c.x;
    if (w.camScript) { w.camDX = 0; w.shake = Math.max(0, w.shake - dt); return; }
    if (w.camOverride) { const o = w.camOverride; c.x += (o.x - c.x) * Math.min(1, dt * (o.k || 2.5)); c.y += ((o.y || 0) - c.y) * Math.min(1, dt * (o.k || 2.5)); c.z += ((o.z || 1) - c.z) * Math.min(1, dt * (o.k || 2.5)); }
    else {
      const P = w.P;
      w.look = U.lerp(w.look || 0, P.face * 90, Math.min(1, dt * 1.5));
      let tx = P.x - W * .45 + w.look;
      let lo = 0, hi = END - W;
      if (w.lock) { lo = Math.max(lo, w.lock.l - 20); hi = Math.min(hi, w.lock.r - W + 20); if (hi < lo) hi = lo; }
      tx = U.clamp(tx, lo, hi);
      c.x += (tx - c.x) * Math.min(1, dt * 5);
      const ty = Math.min(0, (P.y - G) * .35);
      c.y += (ty - c.y) * Math.min(1, dt * 3); c.z += (1 - c.z) * Math.min(1, dt * 3);
    }
    w.camDX = (c.x - prev) / Math.max(dt, .001) / 300;
    w.shake = Math.max(0, w.shake - dt);
  }
  World.dawnT = function () {
    const D = L.dawn, x = w.P.x; let v = D[0].t;
    for (let i = 1; i < D.length; i++) { if (x >= D[i].x) v = D[i].t; else { const a = D[i - 1], b = D[i]; v = U.lerp(a.t, b.t, U.ease((x - a.x) / (b.x - a.x))); break; } }
    return w.storyLight !== undefined ? w.storyLight : v;
  };

  /* ================= RENDER ================= */
  World.render = function (ctx, wc) {
    const Lt = w.light = w.lightOverride !== null && w.lightOverride !== undefined ? Art.light(w.lightOverride, w.fogOverride) : Art.light(World.dawnT());
    const cam = w.cam, T = w.T;
    let sx = 0, sy = 0; if (w.shake > 0) { sx = (Math.random() - .5) * w.shake * 26; sy = (Math.random() - .5) * w.shake * 16; }
    const cx = cam.x + sx, cy = cam.y + sy, camS = { x: cx, y: cy };
    const glows = [];
    // ----- world canvas -----
    wc.save(); wc.setTransform(FAS.rs, 0, 0, FAS.rs, 0, 0); wc.clearRect(0, 0, W, H);
    Art.drawBackLayers(wc, Lt, camS, glows);
    // back fog wisps
    for (const q of w.wisps) if (!q.front) drawWisp(wc, q, camS, Lt, q.a * .28 * Lt.fogAmt);
    Art.grade(wc, Lt, false);
    // back plane props
    for (const p of w.props) drawProp(wc, p, camS, glows, Lt);
    // ground
    Art.drawGround(wc, camS, U.clamp(1 - Art.zoneMix(cx + W / 2).grove, 0, 1));
    for (const B of w.bridges) drawBridge(wc, B, camS, T);
    for (const ev of w.events) if (ev.drawBack) ev.drawBack(wc, camS, glows, Lt);
    // platforms (roof edges)
    // barriers
    for (const b of w.barriers) drawBarrier(wc, b, camS, glows);
    drawGateDoors(wc, camS, glows, Lt);
    // crates
    for (const s of w.solids) {
      if (s.crate) Art.drawSprite(wc, 'crate', s.x, s.y + s.h, camS);
      else if (s.wall) drawStoneWall(wc, s, camS);
    }
    // pickups
    for (const p of w.pickups) if (!p.got) drawPickup(wc, p, camS, glows);
    // coins
    for (const c of w.coins) { const x = c.x - cx, y = c.y - cy; const sw = Math.abs(Math.cos(c.spin)); wc.fillStyle = '#c99a2e'; Art.ell(wc, x, y, 5 * sw + 1, 5); wc.fillStyle = '#ffd86a'; Art.ell(wc, x - sw, y - 1, 3.5 * sw + .5, 3.5); glows.push({ x, y, r: 12, a: .5, always: true, small: true }); }
    // characters: npcs, enemies, allies, player
    const drawA = a => { Rig.draw(wc, a, cx, cy, T); };
    for (const n of w.npcs) {
      // a prisoner struggles against the rope: a wiggle for this frame only (never added up, so a pause cannot spin him)
      const tied = n.tiedBy && !n.tiedBy.target, lean0 = n.pose.lean;
      if (tied) n.pose.lean = lean0 + Math.sin(T * 9 + n.seed) * .05;
      drawA(n); if (tied) { n.pose.lean = lean0; drawRope(wc, n, camS, T); }
      if (n.talkMark && !w.freeze) drawTalkMark(wc, n, camS, T);
    }
    for (const e of w.enemies) { if (e.rage && !e.dead) drawRage(wc, e, camS, T); if (e.draw) { e.draw(wc, camS, glows, Lt); continue; } if (e.guarded) drawGuardAura(wc, e, camS, T); drawA(e); drawEnemyTell(wc, e, camS, T, glows); }
    for (const ev of w.events) if (ev.draw) ev.draw(wc, camS, glows, Lt);
    for (const a of w.allies) { drawA(a); drawAllyMarks(wc, a, camS, T); }
    if (!w.hideP && !(w.P.inv > 0 && !w.P.dead && Math.floor(w.T * 18) % 2)) drawA(w.P);
    // staff trail
    if (w.P.atk && w.P.atk.k > .2 && w.P.atk.k < .8) drawTrail(wc, w.P, camS);
    // non-glow particles
    for (const p of w.parts) drawPart(wc, p, camS, false);
    // foreground grass and fence posts
    drawForeground(wc, camS);
    Art.grade(wc, Lt, true);
    wc.restore();
    // ----- compose -----
    ctx.save(); ctx.setTransform(FAS.rs, 0, 0, FAS.rs, 0, 0);
    Art.drawSky(ctx, Lt, camS, T);
    const z = (cam.z || 1) * (1 + (w.punch || 0));
    if (z !== 1) { ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2); }
    ctx.drawImage(wc.canvas, 0, 0, W, H);
    Art.glows(ctx, glows, Lt);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const p of w.parts) drawPart(ctx, p, camS, true);
    for (const b of w.bullets) { const x = b.x - cx, y = b.y - cy; ctx.strokeStyle = 'rgba(255,230,170,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - U.sgn(b.vx) * 26, y - b.vy * .018); ctx.stroke(); }
    for (const e of w.enemies) if (e.state === 'aim' && (e.ek === 'gunner' || e.ek === 'sniper') && !e.dead) drawLaser(ctx, e, camS, T);
    for (const ev of w.events) if (ev.drawGlow) ev.drawGlow(ctx, camS, Lt);
    ctx.restore();
    for (const ev of w.events) if (ev.drawTop) ev.drawTop(ctx, camS, Lt);
    Art.rays(ctx, Lt, T);
    for (const q of w.wisps) if (q.front) drawWisp(ctx, q, camS, Lt, q.a * .22 * Lt.fogAmt);
    drawLeaves(ctx, Lt);
    if (FAS.Tips) FAS.Tips.draw(ctx, camS, T);   // hints and soldier shouts over the world
    if (FAS.Talk && FAS.Talk.draw) FAS.Talk.draw(ctx, camS);   // speech bubble over whoever is talking
    ctx.restore();
    ctx.save(); ctx.setTransform(FAS.rs, 0, 0, FAS.rs, 0, 0);
    Art.vignette(ctx, .55 - Lt.t * .2);
    if (w.flashT > 0) { ctx.fillStyle = 'rgba(255,248,230,' + Math.min(.85, w.flashT * 2.2) + ')'; ctx.fillRect(0, 0, W, H); }
    if (!U.RM) Art.grainLayer(ctx, T);
    ctx.restore();
  };
  // rope tied round the wrists of a prisoner, easy to see from far away
  function drawRope(x, n, cam, T) {
    if (!n._hand) return;
    const hx = n._hand[0] - cam.x, hy = n._hand[1] - cam.y;
    x.save(); x.strokeStyle = '#d9b77a'; x.lineWidth = 3; x.lineCap = 'round';
    for (let i = 0; i < 3; i++) { x.beginPath(); x.ellipse(hx + (i - 1) * 4, hy, 5, 7, .3, 0, Math.PI * 2); x.stroke(); }
    x.beginPath(); x.moveTo(hx, hy + 6); x.quadraticCurveTo(hx + 10 * n.face, hy + 24, hx + 4 * n.face + Math.sin(T * 3 + n.seed) * 3, hy + 34); x.stroke();
    x.restore();
  }
  // an enraged boss: a red heat around him
  function drawRage(x, e, cam, T) {
    const px = e.x - cam.x, py = e.y - e.h * .55 - cam.y, r = e.h * .75 * (1 + Math.sin(T * 7) * .06);
    const g = x.createRadialGradient(px, py, r * .2, px, py, r);
    g.addColorStop(0, 'rgba(255,80,50,.32)'); g.addColorStop(1, 'rgba(255,60,40,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
  }
  // a small speech mark over a villager you can talk to
  function drawTalkMark(x, n, cam, T) {
    const px = n.x - cam.x, py = n.y - n.h - 26 - cam.y + Math.sin(T * 3 + n.seed) * 3;
    if (px < -50 || px > W + 50) return;
    const near = Math.abs(n.x - w.P.x) < 200;
    x.save(); x.globalAlpha = near ? .95 : .55;
    x.fillStyle = 'rgba(12,16,30,.8)'; Art.rr(x, px - 15, py - 11, 30, 20, 9);
    x.beginPath(); x.moveTo(px - 4, py + 8); x.lineTo(px, py + 15); x.lineTo(px + 4, py + 8); x.fill();
    x.fillStyle = '#f3c96b'; for (let i = -1; i <= 1; i++) Art.circle(x, px + i * 7, py - 1, 2.2);
    x.restore();
  }
  function drawWisp(x, q, cam, Lt, a) {
    if (a <= .005) return;
    const span = 2600, px = ((q.x - cam.x * q.p) % span + span) % span - 400, py = q.y - (cam.y || 0) * q.p;
    x.save(); x.globalAlpha = Math.min(1, a); x.filter = 'none';
    // tint the white blob with the fog colour
    x.globalCompositeOperation = 'source-over';
    x.drawImage(tintBlob(Lt), px - q.s, py - q.s * .3, q.s * 2, q.s * .6);
    x.restore();
  }
  let tbCache = { key: '', c: null };
  function tintBlob(Lt) {
    const key = Lt.fog.join(',');
    if (tbCache.key === key) return tbCache.c;
    const c = tbCache.c || document.createElement('canvas'); c.width = 128; c.height = 128;
    const x = c.getContext('2d'); x.clearRect(0, 0, 128, 128); x.drawImage(Art.blob, 0, 0, 128, 128);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = U.rgb(Lt.fog); x.fillRect(0, 0, 128, 128); x.globalCompositeOperation = 'source-over';
    tbCache = { key, c }; return c;
  }
  function drawProp(x, p, cam, glows, Lt) {
    const s = Art.sprites[p.name]; if (!s) return;
    const sx = p.x - cam.x;
    if (sx + (s.w - s.ox) * p.s < -60 || sx - s.ox * p.s > W + 60) return;
    Art.drawSprite(x, p.name, p.x, p.y, cam, p.s);
    if (s.lights) for (const l of s.lights) glows.push({ x: p.x + l.x * p.s - cam.x, y: p.y + l.y * p.s - cam.y, r: l.r * p.s, a: l.warm ? .9 : .5, small: !l.warm, win: !l.warm, flicker: l.warm ? .9 + Math.sin(w.T * 9 + p.x) * .06 : 1 });
  }
  function drawBridge(x, B, cam, T) {
    const l = B.l - cam.x, r = B.r - cam.x, gy = G - cam.y;
    if (r < -100 || l > W + 100) return;
    // river below the gap
    const gl = B.gapL - cam.x, gr = B.gapR - cam.x;
    const rg = x.createLinearGradient(0, gy, 0, H); rg.addColorStop(0, '#1d2a3a'); rg.addColorStop(1, '#0d141e');
    x.fillStyle = rg; x.fillRect(gl, gy, gr - gl, H - gy + 10);
    x.fillStyle = '#2a3a4e'; x.fillRect(gl, gy + 86, gr - gl, H);
    x.strokeStyle = 'rgba(170,200,230,.25)'; x.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) { const yy = gy + 92 + i * 6, o = (T * 30 + i * 20) % 30; x.beginPath(); x.moveTo(gl + o, yy); x.lineTo(gl + o + 20, yy); x.moveTo(gl + o + 60, yy); x.lineTo(gl + o + 75, yy); x.stroke(); }
    // broken deck edges
    x.fillStyle = '#6b6457';
    x.beginPath(); x.moveTo(gl, gy); x.lineTo(gl + 8, gy + 10); x.lineTo(gl - 4, gy + 24); x.lineTo(gl + 6, gy + 40); x.lineTo(gl - 20, gy + 60); x.lineTo(gl - 30, gy); x.fill();
    x.beginPath(); x.moveTo(gr, gy); x.lineTo(gr - 10, gy + 14); x.lineTo(gr + 2, gy + 28); x.lineTo(gr - 6, gy + 44); x.lineTo(gr + 24, gy + 62); x.lineTo(gr + 30, gy); x.fill();
    // stone arches under the deck (visible from the side, in the ground band)
    x.fillStyle = 'rgba(60,56,50,.55)';
    for (let ax = B.l + 80; ax < B.r - 60; ax += 220) { if (ax > B.gapL - 120 && ax < B.gapR + 40) continue; const px = ax - cam.x; x.beginPath(); x.arc(px, gy + 120, 60, Math.PI, 0); x.lineTo(px + 60, gy + 70); x.lineTo(px - 60, gy + 70); x.fill(); }
    // railing
    x.strokeStyle = '#8a8170'; x.lineWidth = 4;
    for (const [a, b] of [[l, gl - 14], [gr + 14, r]]) {
      x.beginPath(); x.moveTo(a, gy - 34); x.lineTo(b, gy - 34); x.stroke();
      for (let px = a; px < b; px += 40) { x.fillStyle = '#7a7262'; x.fillRect(px - 3, gy - 38, 6, 38); }
    }
    // bent rail at the break
    x.strokeStyle = '#6a6255'; x.lineWidth = 3; x.beginPath(); x.moveTo(gl - 14, gy - 34); x.quadraticCurveTo(gl, gy - 20, gl + 6, gy + 6); x.stroke();
  }
  function drawBarrier(x, b, cam, glows) {
    const px = b.x - cam.x, gy = G - cam.y; if (px < -200 || px > W + 200) return;
    x.fillStyle = '#3a3a40'; x.fillRect(px - 5, gy - 70, 10, 70);
    x.save(); x.translate(px, gy - 64); x.rotate(-b.open * 1.35);
    for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#e8e2d6' : '#b03a32'; x.fillRect(i * 26 - 150, -4, 26, 8); }
    x.restore();
    x.fillStyle = '#c03a32'; Art.circle(x, px, gy - 74, 4);
    glows.push({ x: px, y: gy - 74, r: 26, a: .6 + Math.sin(w.T * 4) * .3, cold: false });
  }
  function drawGateDoors(x, cam, glows, Lt) {
    const gx = X.gate - cam.x, gy = G - cam.y; if (gx < -500 || gx > W + 500) return;
    const o = w.gate.open, dw = 138, dh = 250;
    // light behind the gate
    if (o > 0.01) {
      const g = x.createLinearGradient(gx, gy - dh, gx, gy); g.addColorStop(0, U.rgb([255, 226, 170], .9 * o)); g.addColorStop(1, U.rgb([255, 180, 110], .9 * o));
      x.fillStyle = g; x.fillRect(gx - dw, gy - dh, dw * 2, dh);
      glows.push({ x: gx, y: gy - 120, r: 260 * o + 20, a: o, always: true });
    } else { x.fillStyle = '#20202a'; x.fillRect(gx - dw, gy - dh, dw * 2, dh); }
    for (const side of [-1, 1]) {
      const width = dw * (1 - o * .86);
      const left = side < 0 ? gx - dw : gx + dw - width;
      const g = x.createLinearGradient(left, 0, left + width, 0); g.addColorStop(0, '#3d4048'); g.addColorStop(1, '#5a5e68');
      x.fillStyle = g; x.fillRect(left, gy - dh, width, dh);
      x.strokeStyle = 'rgba(20,20,26,.6)'; x.lineWidth = 2;
      for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(left, gy - dh + i * dh / 5); x.lineTo(left + width, gy - dh + i * dh / 5); x.stroke(); }
      x.fillStyle = '#8a8f9c'; for (let i = 0; i < 5; i++) { Art.circle(x, left + width * .2, gy - dh + 20 + i * 50, 2.4); Art.circle(x, left + width * .8, gy - dh + 20 + i * 50, 2.4); }
    }
  }
  function drawStoneWall(x, s, cam) {
    const px = s.x - cam.x, py = s.y - cam.y; if (px > W || px + s.w < 0) return;
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { x.fillStyle = (i + r) % 2 ? '#9a8f78' : '#857a66'; Art.rr(x, px + i * 18 - (r % 2) * 8, py + r * 17, 20, 17, 4); }
    x.fillStyle = 'rgba(255,240,210,.2)'; x.fillRect(px, py, s.w, 3);
  }
  function drawPickup(x, p, cam, glows) {
    const px = p.x - cam.x, py = p.y - cam.y + Math.sin(p.t * 3) * 4; if (px < -40 || px > W + 40) return;
    if (p.k === 'olive') {
      x.save(); x.translate(px, py); x.rotate(-.5);
      x.strokeStyle = '#5a4630'; x.lineWidth = 2; x.beginPath(); x.moveTo(-16, 0); x.lineTo(16, 0); x.stroke();
      for (let i = 0; i < 4; i++) { x.fillStyle = '#7f9e6a'; Art.ell(x, -10 + i * 7, (i % 2 ? 5 : -5), 6, 2.4, i % 2 ? .5 : -.5); }
      x.fillStyle = '#3d5a2e'; Art.circle(x, 4, 3, 4.2); Art.circle(x, -3, -2, 3.8); x.fillStyle = 'rgba(255,255,255,.4)'; Art.circle(x, 5, 1.6, 1.2);
      x.restore();
      glows.push({ x: px, y: py, r: 34, a: .5, always: true, green: true });
    } else {
      x.fillStyle = '#4a5034'; Art.rr(x, px - 14, py - 10, 28, 20, 3); x.fillStyle = '#c9a54a'; x.fillRect(px - 10, py - 4, 20, 4);
      x.fillStyle = '#e8d8a0'; x.font = '700 9px Rubik, sans-serif'; x.textAlign = 'center'; x.fillText('AMMO', px, py + 8);
      glows.push({ x: px, y: py, r: 30, a: .45, always: true });
    }
  }
  function drawEnemyTell(x, e, cam, T, glows) {
    if (e.dead) return;
    const px = e.x - cam.x, top = e.y - e.h * (e.look.scale > 1.2 ? 1.12 : 1.05) - cam.y - 14;
    if (e.state === 'windup' || e.state === 'tell' || (e.easy && e.state === 'aim')) {
      const big = e.state === 'tell' || e.easy;
      const s = 1 + Math.sin(T * 30) * .08;
      x.save(); x.translate(px, top - 8); x.scale(s, s);
      x.fillStyle = big ? '#ff5a4a' : '#ffd36a'; x.font = '800 ' + (big ? 34 : 28) + 'px Rubik, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.strokeStyle = 'rgba(20,10,10,.8)'; x.lineWidth = 4; x.strokeText(big ? '!!' : '!', 0, 0); x.fillText(big ? '!!' : '!', 0, 0);
      x.restore();
      glows.push({ x: px, y: top - 8, r: 40, a: .8, always: true });
    }
    if (e.shieldUp !== undefined && e.seen === false) {
      x.fillStyle = '#cfe0ff'; x.font = '700 22px Rubik, sans-serif'; x.textAlign = 'center'; x.fillText('?', px, top);
    }
    if (e.ek === 'boss' && e.guarded) { x.fillStyle = '#b8c8ff'; x.font = '700 14px Rubik, sans-serif'; x.textAlign = 'center'; x.fillText('⛨', px, top - 8); }
  }
  function drawGuardAura(x, e, cam, T) {
    const px = e.x - cam.x, py = e.y - e.h * .6 - cam.y;
    x.save(); x.strokeStyle = 'rgba(170,200,255,' + (.35 + Math.sin(T * 5) * .15).toFixed(2) + ')'; x.lineWidth = 3;
    x.beginPath(); x.ellipse(px, py, e.w * 1.4, e.h * .7, 0, 0, Math.PI * 2); x.stroke(); x.restore();
  }
  function drawAllyMarks(x, a, cam, T) {
    if (a.state === 'wounded' && w.canFall) {
      const px = a.x - cam.x, py = a.y - 110 - cam.y, k = U.clamp(a.downT / C.soldiers.downTime, 0, 1);
      x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.arc(px, py, 16, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = k > .4 ? '#ffd36a' : '#ff6a5a'; x.beginPath(); x.arc(px, py, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); x.stroke();
      x.fillStyle = '#fff'; x.font = '700 14px Rubik, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('✋', px, py + 1);
    }
  }
  function drawTrail(x, P, cam) {
    if (!P._tip) return;
    const a = P.atk; P.trail = P.trail || [];
    P.trail.push([P._tip[0], P._tip[1]]); if (P.trail.length > 7) P.trail.shift();
    x.save(); x.lineCap = 'round';
    for (let i = 1; i < P.trail.length; i++) {
      const p0 = P.trail[i - 1], p1 = P.trail[i];
      x.strokeStyle = 'rgba(255,244,220,' + (i / P.trail.length * .55).toFixed(2) + ')'; x.lineWidth = 2 + i * 1.4 * (a.c === 2 ? 1.4 : 1);
      x.beginPath(); x.moveTo(p0[0] - cam.x, p0[1] - cam.y); x.lineTo(p1[0] - cam.x, p1[1] - cam.y); x.stroke();
    }
    x.restore();
  }
  function drawPart(x, p, cam, glowPass) {
    const k = p.l / p.ml, px = p.x - cam.x, py = p.y - cam.y;
    if (glowPass) {
      if (p.k === 'spark') { x.strokeStyle = U.rgb(p.col, k); x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px - p.vx * .03, py - p.vy * .03); x.stroke(); }
      else if (p.k === 'ring') { x.strokeStyle = U.rgb(p.col, k * .8); x.lineWidth = 3 * k; x.beginPath(); x.arc(px, py, p.r * (1.4 - k * .9), 0, Math.PI * 2); x.stroke(); }
      else if (p.k === 'muzzle') { const g = x.createRadialGradient(px, py, 0, px, py, p.s); g.addColorStop(0, 'rgba(255,240,200,' + k + ')'); g.addColorStop(1, 'rgba(255,160,60,0)'); x.fillStyle = g; x.fillRect(px - p.s, py - p.s, p.s * 2, p.s * 2); }
      else if (p.k === 'tracer') { x.strokeStyle = 'rgba(255,220,150,' + k + ')'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(p.x2 - cam.x, p.y2 - cam.y); x.stroke(); }
      else if (p.k === 'text') { x.save(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = U.clamp(k * 2, 0, 1); x.font = '700 18px Rubik, sans-serif'; x.textAlign = 'center'; x.strokeStyle = 'rgba(10,10,20,.7)'; x.lineWidth = 4; x.strokeText(p.s, px, py); x.fillStyle = p.col; x.fillText(p.s, px, py); x.restore(); }
      else if (p.k === 'flash') { const g = x.createRadialGradient(px, py, 0, px, py, p.s); g.addColorStop(0, 'rgba(255,245,220,' + k + ')'); g.addColorStop(.4, 'rgba(255,190,110,' + (k * .6) + ')'); g.addColorStop(1, 'rgba(255,120,60,0)'); x.fillStyle = g; x.fillRect(px - p.s, py - p.s, p.s * 2, p.s * 2); }
      else if (p.k === 'breath') { x.save(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = .18 * k; x.drawImage(Art.blob, px - p.s * (2 - k), py - p.s * (2 - k), p.s * 2 * (2 - k), p.s * 2 * (2 - k)); x.restore(); }
      return;
    }
    if (p.k === 'smoke') { const r = p.s * (2 - k); x.globalAlpha = .45 * k; x.filter = 'none'; x.drawImage(smokeBlob(), px - r, py - r, r * 2, r * 2); x.globalAlpha = 1; return; }
    if (p.k === 'dust') { x.globalAlpha = .35 * k; x.drawImage(Art.blob, px - p.s * (1.6 - k * .6), py - p.s * (1.6 - k * .6), p.s * 2 * (1.6 - k * .6), p.s * 2 * (1.6 - k * .6)); x.globalAlpha = 1; }
    else if (p.k === 'debris') { x.save(); x.globalAlpha = U.clamp(k * 3, 0, 1); x.translate(px, py); x.rotate(p.rot); x.fillStyle = p.col; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }
    else if (p.k === 'casing') { x.save(); x.translate(px, py); x.rotate(p.rot); x.fillStyle = '#d8b45a'; x.fillRect(-3, -1.5, 6, 3); x.restore(); }
  }
  let smokeC = null;
  function smokeBlob() {
    if (smokeC) return smokeC;
    smokeC = document.createElement('canvas'); smokeC.width = smokeC.height = 64; const x = smokeC.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(70,64,60,.9)'); g.addColorStop(.6, 'rgba(60,56,52,.45)'); g.addColorStop(1, 'rgba(60,56,52,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return smokeC;
  }
  function drawLaser(x, e, cam, T) {
    const mx = e.x + e.face * 40 - cam.x, my = e.y - 88 - cam.y, tx = e.aimX - cam.x, ty = e.aimY - cam.y;
    const k = 1 - U.clamp(e.t / e.cfg.aim, 0, 1);
    x.strokeStyle = 'rgba(255,60,50,' + (.25 + k * .55 + Math.sin(T * 40) * .1).toFixed(2) + ')'; x.lineWidth = 1 + k * 1.5;
    const dx = tx - mx, dy = ty - my, L = Math.hypot(dx, dy) || 1;
    x.beginPath(); x.moveTo(mx, my); x.lineTo(mx + dx / L * 1400, my + dy / L * 1400); x.stroke();
    x.fillStyle = 'rgba(255,80,60,' + (.5 + k * .5) + ')'; Art.circle(x, tx, ty, 3 + k * 2);
  }
  function drawLeaves(x, Lt) {
    const c = U.mix([60, 78, 70], [150, 160, 90], Lt.t), c2 = U.mix([90, 110, 100], [215, 200, 120], Lt.t);
    for (const l of w.leaves) {
      x.save(); x.translate(l.x, l.y); x.rotate(l.r); x.scale(l.s, l.s * Math.abs(Math.cos(l.ph)) + .2);
      x.fillStyle = U.rgb(c); x.beginPath(); x.ellipse(0, 0, 7, 2.6, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = U.rgb(c2, .7); x.beginPath(); x.ellipse(1, -.6, 5, 1.2, 0, 0, Math.PI * 2); x.fill();
      x.restore();
    }
  }
  const fg = []; { const R = U.rng(31); let xx = 0; while (xx < END + 400) { fg.push({ x: xx, k: R() < .2 ? 'post' : R() < .6 ? 'grass' : 'rock', s: .7 + R() * .7, r: R() }); xx += 60 + R() * 160; } }
  function drawForeground(x, cam) {
    const p = 1.25, gy = H - 6 - (cam.y || 0) * p * .2;
    for (const f of fg) {
      const px = f.x - cam.x * p; if (px < -100 || px > W + 100) continue;
      x.save(); x.translate(px, gy); x.scale(f.s, f.s);
      if (f.k === 'grass') { x.strokeStyle = '#1e2418'; x.lineWidth = 2.4; x.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * .17 + Math.sin(w.T * 1.6 + f.x + i) * .06; x.beginPath(); x.moveTo(i * 3 - 12, 4); x.quadraticCurveTo(i * 3 - 12 + Math.cos(a) * 14, Math.sin(a) * 22, i * 3 - 12 + Math.cos(a) * 26, Math.sin(a) * 44 * (.6 + f.r * .5)); x.stroke(); } }
      else if (f.k === 'post') { x.fillStyle = '#231c16'; x.fillRect(-5, -82, 10, 90); x.strokeStyle = 'rgba(30,26,22,.8)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-200, -60); x.quadraticCurveTo(-100, -52, 0, -60); x.quadraticCurveTo(100, -52, 200, -60); x.moveTo(-200, -34); x.quadraticCurveTo(-100, -28, 0, -34); x.quadraticCurveTo(100, -28, 200, -34); x.stroke(); }
      else { x.fillStyle = '#272620'; x.beginPath(); x.moveTo(-26, 6); x.quadraticCurveTo(-20, -18, 0, -20); x.quadraticCurveTo(22, -16, 28, 6); x.fill(); }
      x.restore();
    }
  }

  // expose for story and tests
  World.mkActor = actor; World.part = part; World.dust = dust; World.sparks = sparks; World.hurtPlayer = hurtPlayer;
  World.knockOut = knockOut; World.coins = coins; World.box = box;
})();
