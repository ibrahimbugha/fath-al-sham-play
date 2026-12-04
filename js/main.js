/* Game flow: boot, title, opening, play, office, pause, fall, checkpoints, chapter end, map. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, I = FAS.Input, UI = FAS.UI, World = FAS.World, Story = FAS.Story, Scene = FAS.Scene, Talk = FAS.Talk;
  const Game = FAS.Game = { state: 'boot', S: null };
  FAS.settings = FAS.Save.settings();
  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  const wcv = document.createElement('canvas'), wc = wcv.getContext('2d');
  const SEEN = /^(tut_|beat_|farmerSeen|bossSeen|walkSeen|ammoShown|coverWorked)/;
  const chapter = () => FAS.Chapters[(Game.S && (Game.S.at || Game.S.chapter)) || 'idlib'];
  FAS.recruitsNow = () => C.recruits[(Game.S && Game.S.chapter) || 'idlib'] || [];

  /* ---------- resolution ---------- */
  function resize() {
    const s = UI.fit(), dpr = window.devicePixelRatio || 1;
    // tablets and phones draw at most 1.25x: a 2x iPad screen at 1.6x drew 2.5 times the pixels and dropped frames in big fights
    const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    FAS.rs = U.clamp(s * dpr, .6, coarse ? C.view.touchScale : 1.6);
    const W = Math.round(1280 * FAS.rs), H = Math.round(720 * FAS.rs);
    if (cv.width !== W || cv.height !== H) { cv.width = wcv.width = W; cv.height = wcv.height = H; }   // resizing clears the canvas: only when it changes
  }
  I.lockPage(resize);   // iPad: no zoom or scroll; refit after rotation, resize and text boxes

  /* ---------- state ---------- */
  function newState() {
    return { chapter: 'idlib', funds: C.money.start, olives: 0, hasPistol: false, ammo: 0, hasRifle: false, rammo: 0, weapon: 'pistol', army: [], flags: {}, villages: 0, liberated: [], chapterDone: false, cp: 0, faction: 'own',
      mode: 'own', profile: null, story: FAS.Camp.newStory(), prisoners: 0, stats: {}, people: [], vols: {}, seed: (Math.random() * 1e9) | 0 };
  }
  // what a checkpoint brings back (your profile and story choices are never rolled back)
  function snapshot(S) { return JSON.parse(JSON.stringify({ chapter: S.chapter, funds: S.funds, olives: S.olives, hasPistol: S.hasPistol, ammo: S.ammo, hasRifle: S.hasRifle, rammo: S.rammo, weapon: S.weapon, people: S.people, vols: S.vols, seed: S.seed, flags: S.flags, villages: S.villages, prisoners: S.prisoners, stats: S.stats, chStart: S.chStart || null, base: S.base || null, guns: S.guns || {}, gear: S.gear || {}, gearSel: S.gearSel || null, bp: S.bp || {}, intel: S.intel || [] })); }
  function writeSave() {
    const S = Game.S;
    FAS.Save.write({ v: 2, cp: S.cp, snap: S.snap, liberated: S.liberated, chapterDone: S.chapterDone, faction: S.faction, mode: S.mode, profile: S.profile, story: S.story, final: S.chapterDone ? snapshot(S) : null, time: Date.now() });
  }
  Game.saveStory = function () { const save = FAS.Save.load(); if (!save || !Game.S) return; save.story = Game.S.story; save.profile = Game.S.profile; FAS.Save.write(save); };
  Game.setState = s => setState(s);
  Game.inPlay = () => Game.state === 'play';
  Game.checkpoint = function (n, x, silent) {
    const S = Game.S; S.cp = n;
    // soldiers come back healed at a checkpoint
    const w = World.get(); if (w) { w.allies.forEach(a => { if (a.state === 'wounded') { a.state = 'idle'; } a.hp = a.mhp; if (a.ref) a.ref.hp = a.mhp; }); w.P.hp = w.P.mhp; UI.hud(); }
    S.snap = snapshot(S);
    writeSave();
    if (!silent) { UI.banner(t('checkpoint'), t(chapter().cpPlace[n]), t('checkpoint_saved'), 3400); Au.checkpoint(); }
  };
  function restoreFrom(save) {
    const S = newState();
    Object.assign(S, JSON.parse(JSON.stringify(save.snap)));
    S.cp = save.cp; S.snap = save.snap; S.liberated = save.liberated || []; S.chapterDone = !!save.chapterDone; S.faction = save.faction || 'own';
    S.mode = save.mode || 'own'; S.profile = FAS.Camp.fixProfile(save.profile || FAS.Camp.newProfile()); S.story = save.story || FAS.Camp.newStory();
    FAS.Camp.applyLook(S.profile); FAS.Camp.link(S);
    return S;
  }

  /* ---------- flow ---------- */
  function setState(s) {
    Game.state = s;
    UI.touchpad(s === 'play');
    document.body.style.cursor = s === 'play' || s === 'scene' ? 'none' : '';
  }
  function titleBackdrop() {
    const S = newState(); World.build(S, 0);
    const w = World.get(); w.freeze = true; w.camScript = true; w.hideP = true; w.lightOverride = .05;
    w.cam.x = 900; w.cam.y = -60; UI.hud(false, true); UI.objective(null);
  }
  Game.boot = function () {
    resize();
    setState('title'); titleBackdrop();
    UI.boot(() => { Au.init(); Au.setMusic('calm'); Game.title(); });
  };
  Game.title = function () {
    setState('title'); Talk.clear(); UI.bossBar(null); Au.stopLoops(); UI.timer(null);
    titleBackdrop();
    const save = FAS.Save.load();
    UI.titleMenu(!!save, {
      cont: () => Game.continueGame(),
      new: () => { if (FAS.Save.load()) UI.confirm(t('confirm_new'), () => Game.chooseFaction(), () => Game.title()); else Game.chooseFaction(); },
      set: () => UI.settings(() => Game.title()),
      ctl: () => UI.controls(() => Game.title()),
      install: () => UI.install(() => Game.title())
    });
  };
  // V2: two modes, then "Make your own Thawra" (name, look, flag, faction)
  Game.chooseFaction = function () { UI.modes(() => Game.create(), () => Game.title()); };
  Game.create = function () { UI.create(p => Game.newGame(p), () => Game.chooseFaction()); };
  Game.newGame = function (profile) {
    FAS.Save.clear();
    const S = Game.S = newState();
    S.profile = FAS.Camp.fixProfile(profile || FAS.Camp.newProfile()); FAS.Camp.applyLook(S.profile); FAS.Victory.mark(S);
    UI.hide(); World.build(S, 0);
    setState('scene');
    Story.opening(() => {
      setState('play');
      Game.checkpoint(0, World.X.start, true);
      UI.place(chapter().cpPlace[0]);
    });
  };
  Game.continueGame = function () {
    const save = FAS.Save.load(); if (!save) return Game.title();
    if (save.chapterDone) { Game.S = restoreFrom(Object.assign({}, save, { snap: save.final || save.snap })); return Game.map(); }
    Game.S = restoreFrom(save); startAt(Game.S.cp);
  };
  function startAt(cp) {
    UI.hide(); Talk.clear(); Au.stopLoops(); UI.timer(null); UI.bossBar(null);
    World.build(Game.S, cp);
    setState('play'); UI.hud(false, false); UI.fade(0); UI.letterbox(false);
    Au.setMusic('calm');
    const L = chapter(), o = L.cpObj[cp];
    UI.place(L.cpPlace[cp]); UI.objective(typeof o === 'function' ? o(Game.S) : o);
  }
  Game.restoreCheckpoint = function () {
    const save = FAS.Save.load();
    const seen = {}; for (const k in Game.S.flags) if (SEEN.test(k)) seen[k] = Game.S.flags[k];
    Game.S = restoreFrom(save || { cp: 0, snap: snapshot(newState()) });
    Object.assign(Game.S.flags, seen);
    // V2: after two falls at the same checkpoint, local people bring a little food and ammunition
    const S = Game.S, key = S.chapter + ':' + S.cp; Game.falls = Game.falls || {}; Game.falls[key] = (Game.falls[key] || 0) + 1;
    let help = false;
    if (Game.falls[key] >= C.retry.after) {
      if (S.olives < C.retry.olives) { S.olives = C.retry.olives; help = true; }
      if (S.hasPistol && S.ammo < C.retry.ammo) { S.ammo = C.retry.ammo; help = true; }
    }
    startAt(S.cp);
    if (help) UI.toast(t('retry_help'), 'good');
  };
  Game.playerDown = function () {
    Au.setIntensity(0); Talk.clear();
    if (Game.S.at === 'base') return World.K.after(1.7, () => Game.baseLost());
    World.K.after(1.7, () => { if (Game.state !== 'play') return; setState('dead'); Au.lost(); UI.lose({ cp: () => Game.restoreCheckpoint(), quit: () => Game.title() }); });
  };
  Game.pause = function () {
    if (Game.state !== 'play') return;
    setState('pause'); Au.setDuck(true);
    const back = () => Game.pause2();
    UI.pause({
      resume: () => Game.resume(),
      cp: () => { Au.setDuck(false); if (Game.S.at === 'base') { UI.hide(); setState('play'); Game.leaveBase(); } else Game.restoreCheckpoint(); },
      set: () => UI.settings(back),
      ctl: () => UI.controls(back),
      how: () => UI.howto(back),
      quit: () => { Au.setDuck(false); Game.title(); }
    });
  };
  Game.pause2 = function () { setState('play'); Game.pause(); };
  Game.resume = function () { UI.hide(); setState('play'); Au.setDuck(false); I.clear(); };

  /* ---------- recruitment office: volunteers step forward (V2: nobody is bought) ---------- */
  Game.openOffice = function () {
    if (Game.state !== 'play') return;
    const S = Game.S, ch = S.chapter;
    const offers = FAS.Camp.storyOffers(S, ch).filter(o => !o.pen || S.flags.penOpen).concat(FAS.Camp.batch(S, ch + '_v1', C.volunteers.perVillage[0]));
    Game.volunteers(offers, { office: true, onLeave: () => {
      if (!S.flags.officeDone) { World.officeDone(); Game.checkpoint(1, World.X.cp1); }
      else if (S.cp === 1) { S.snap = snapshot(S); writeSave(); }
    } });
  };
  // the volunteer screen: accept or refuse each person. o: { office, onLeave, placeKey }
  Game.volunteers = function (offers, o) {
    o = o || {};
    if (Game.state !== 'play') return;
    const S = Game.S; FAS.Camp.link(S);
    setState('office'); UI.context(null); UI.prompt(null);
    if (o.office) FAS.Tips.show('shop'); if (offers.some(d => d.offer === 'open')) FAS.Tips.show('volunteer');
    const refresh = focus => UI.office(S, offers, { accept, refuse, buy, leave, focus, office: !!o.office, placeKey: o.placeKey });
    function accept(id, idx) {
      const d = offers.find(q => q.id === id); if (!d || d.offer !== 'open') { Au.ui('deny'); return; }
      const p = FAS.Camp.accept(S, d); if (!p) { Au.ui('deny'); return; }
      if (p.status === 'squad') World.addAlly(p);
      const w = World.get(); w.npcs = w.npcs.filter(n => n.id !== 'rec_' + id);
      Au.ui('buy'); UI.toast(FAS.nm(id) + ' · ' + t(p.status === 'squad' ? 'vol_joined' : 'vol_to_base') + (d.brings ? ' · +' + d.brings + ' ' + t('hud_lira') : ''), 'good');
      S.stats.volunteers = (S.stats.volunteers || 0) + 1;
      refresh(idx); UI.hud(true);
    }
    function refuse(id, idx) {
      const d = offers.find(q => q.id === id); if (!d || d.offer !== 'open') return;
      FAS.Camp.refuse(S, d); Au.ui('back');
      const w = World.get(), n = w.npcs.find(q => q.id === 'rec_' + id); if (n) { n.walkTo = n.x + 900; n.walkSpeed = 90; n.hideAt = 1; }
      UI.toast(t('vol_refused', { name: FAS.nm(d.id) }), 'info'); refresh(idx);
    }
    function buy(id, idx) {
      const P = C.pistol, sh = C.shop;
      if (id === 'pistol' && !S.hasPistol && S.funds >= P.price) { S.funds -= P.price; S.hasPistol = true; S.ammo = P.startAmmo; UI.toast(t('pistol_got'), 'good'); World.tutorial('shoot', 'tut_shoot', 'shoot'); }
      else if (id === 'rifle' && S.hasPistol && !S.hasRifle && S.funds >= C.rifle.price) { S.funds -= C.rifle.price; S.hasRifle = true; S.weapon = 'rifle'; S.ammo = Math.max(S.ammo, C.rifle.startAmmo); UI.toast(t('rifle_got'), 'good'); World.tutorial('rifle', 'tut_rifle', 'shoot'); }
      else if (id === 'ammo' && S.hasPistol && S.ammo < FAS.Arms.maxAmmo(S) && S.funds >= sh.ammoPack.price) { S.funds -= sh.ammoPack.price; S.ammo = Math.min(FAS.Arms.maxAmmo(S), S.ammo + sh.ammoPack.amount); }
      else if (id === 'olive' && S.olives < C.olives.max && S.funds >= sh.olive.price) { S.funds -= sh.olive.price; S.olives++; }
      else { Au.ui('deny'); return; }
      Au.ui('buy'); refresh(idx); UI.hud();
    }
    function leave() {
      Talk.clear(); UI.hide(); setState('play'); I.clear();
      // anyone you did not answer goes home
      offers.forEach(d => { if (d.offer === 'open' && !o.office) d.offer = 'no'; });
      if (o.onLeave) o.onLeave();
    }
    refresh();
    // each new face says one line
    const key = 'volTalk_' + offers.map(d => d.id).join();
    if (!S.flags[key]) {
      S.flags[key] = true;
      const lines = offers.filter(d => d.offer === 'open');
      const next = i => { if (i >= lines.length || Game.state !== 'office') return UI.officeTalk(null); UI.officeTalk(lines[i].id); Talk.play([FAS.Camp.lineFor(lines[i])], () => next(i + 1)); };
      next(0);
    }
  };
  // volunteers from a village freed later in the chapter (after its flag goes up)
  Game.villageVolunteers = function (vk, placeKey, count) {
    const S = Game.S, n = count || C.volunteers.perVillage[vk.slice(-1) === '3' ? 2 : 1];
    const offers = FAS.Camp.batch(S, S.chapter + '_' + vk, n);
    if (!offers.some(d => d.offer === 'open')) return;
    Scene.later(() => { if (Game.state === 'play' && !World.get().arena) Game.volunteers(offers, { placeKey }); });
  };

  /* ---------- chapter end ---------- */
  Game.chapterComplete = function () {
    const S = Game.S;
    S.chapterDone = true;
    const L = chapter();
    if (!S.liberated.includes(L.id)) S.liberated.push(L.id);
    const income = (S.villages || 0) * C.money.villageIncome, reward = C.money.chapterReward + income;
    S.funds += reward;
    S.people.forEach(a => { if (a.alive) { a.hp = a.mhp; if (a.status === 'squad') a.chapters = (a.chapters || 0) + 1; } });
    writeSave();
    setState('history'); UI.hud(false, true); Au.setMusic('calm');
    Au.stopLoops(); UI.timer(null);
    // when every chapter in this build is free, the epilogue shows how your Thawra is remembered
    const all = FAS.Camp.builtChapters().every(id => S.liberated.includes(id));
    // the base worked while you were away (V2 stage 3)
    const bp = S.lastBp = FAS.Arms.unlock(S, L.id + '_end');
    const vic = FAS.Victory.collect(S, L, reward);
    const R = FAS.Base.tick(S);
    if (bp) (R || []).unshift({ k: 'good', s: t('bp_found', { w: t('gun_' + bp) }) + ' ' + t('bp_where') });
    writeSave();
    const toMap = () => R ? UI.baseReport(R, () => Game.map()) : Game.map();
    UI.victory(S, L, vic, () => UI.history(L.id, () => all ? UI.epilogue(S, toMap) : toMap()));
    UI.fade(0);
  };
  Game.map = function () {
    setState('map'); UI.hud(false, true); Talk.clear(); FAS.Tips.show('map');
    UI.map(Game.S, {
      replay: () => UI.confirm(t('confirm_new'), () => Game.chooseFaction(), () => Game.map()),
      attack: id => Game.startChapter(id),
      sel: Game.S.chapter,
      base: FAS.Base.open(Game.S) ? () => Game.visitBase() : null,
      title: () => Game.title()
    });
  };

  /* ---------- the Idlib base (V2 stage 3): walk it from the map, manage it, defend it ---------- */
  let stash = null;
  Game.visitBase = function () {
    const S = Game.S; FAS.Base.ensure(S); FAS.Camp.link(S);
    stash = { flags: S.flags };
    const keep = {}; for (const k in S.flags) if (SEEN.test(k)) keep[k] = S.flags[k];
    S.at = 'base'; S.flags = keep;
    S.army.forEach(a => { a.hp = a.mhp; });
    UI.hide(); Talk.clear(); Au.stopLoops();
    World.build(S, 0);
    setState('play'); UI.hud(false, false); UI.fade(0); UI.letterbox(false); Au.setMusic('calm');
    const L = chapter(), o = L.cpObj[0];
    UI.place('base_name'); UI.objective(typeof o === 'function' ? o(S) : o);
  };
  Game.baseSave = function () { if (Game.S.chapterDone) writeSave(); };
  Game.leaveBase = function () {
    const S = Game.S; if (S.at !== 'base') return;
    const seen = {}; for (const k in S.flags) if (SEEN.test(k)) seen[k] = S.flags[k];
    S.at = null; S.flags = Object.assign(stash ? stash.flags : {}, seen); stash = null;
    S.people.forEach(p => { if (p.alive) p.hp = p.mhp; });
    FAS.Camp.link(S); Game.baseSave(); Talk.clear(); Au.stopLoops(); UI.bossBar(null);
    Game.map();
  };
  // you fell defending the base: your people carry you out and the attackers take what they can
  Game.baseLost = function () {
    const S = Game.S, R = [{ k: 'bad', s: t('base_r_you') }];
    if (FAS.Base.ensure(S).threat) FAS.Base.resolve(S, R);
    S.at = 'base'; Game.leaveBase(); UI.baseReport(R, () => Game.map());
  };
  // the management screen, opened at a building (sel) inside the base or from its gate
  Game.baseScreen = function (sel) {
    if (Game.state !== 'play') return;
    const S = Game.S; setState('office'); UI.context(null); UI.prompt(null); FAS.Tips.show('base');
    const B = FAS.Base, refresh = focus => { UI.base(S, { sel, focus, onBuild, onMove, onJob, onAsk, onAccuse, onMake, leave }); FAS.Tips.guide(UI.screen); };
    function onMake(k, idx) { if (!FAS.Arms.make(S, k)) return Au.ui('deny'); Au.ui('buy'); UI.toast(t('ws_made', { w: t('gun_' + k) }), 'good'); UI.hud(); Game.baseSave(); refresh(idx); }
    function onAsk(pid, idx) {
      const p = S.people.find(q => q.id === pid); if (!p || !FAS.Spy.canAsk(S, p)) return Au.ui('deny');
      const qa = FAS.Spy.answers(S, p); p.asked = S.liberated.length;
      FAS.Spy.note(S, 'answer', t('spy_asked', { name: FAS.nm(pid) }) + ' ' + qa.map(x => '“' + x[1] + '”').join(' '));
      UI.question(S, p, qa, () => refresh(idx));
    }
    function onAccuse(pid, idx) {
      UI.confirm(t('spy_accuse_q', { name: FAS.nm(pid) }), () => {
        FAS.Spy.accuse(S, pid, () => {
          const w = World.get(); w.npcs = w.npcs.filter(n => n.person !== pid); w.allies = w.allies.filter(a => a.id !== pid);
          Game.baseSave(); refresh(0);
        });
      }, () => refresh(idx));
    }
    function onBuild(id, idx) { const b = C.base.buildings[id]; if (S.funds < b.cost) return Au.ui('deny'); S.funds -= b.cost; B.ensure(S).built[id] = true; UI.toast(t('bld_built', { b: t('bld_' + id) }), 'good'); Au.checkpoint(); refresh(idx); }
    function onMove(pid, to, idx) {
      if (!FAS.Camp.move(S, pid, to)) return Au.ui('deny');
      const w = World.get(), p = S.people.find(q => q.id === pid);
      if (to === 'squad') { w.npcs = w.npcs.filter(n => n.person !== pid); World.addAlly(p); }
      else { const a = w.allies.find(q => q.id === pid); if (a) { w.allies = w.allies.filter(q => q !== a); w.npcs.push(World.K.mkActor('npc', pid, a.x, { face: -1, anim: 'idle', id: 'b_' + pid, person: pid })); } }
      refresh(idx);
    }
    function onJob(pid, d, idx) { if (B.cycle(S, pid, d) === undefined) Au.ui('deny'); else Au.ui('move'); refresh(idx); }
    function leave() { UI.hide(); setState('play'); I.clear(); Game.baseSave(); }
    refresh();
  };

  // the next chapter starts from what you carried out of the last one (money, olives, weapons, soldiers)
  Game.startChapter = function (id) {
    if (!FAS.Chapters[id]) return;
    const S = Game.S, keep = {};
    for (const k in S.flags) if (SEEN.test(k)) keep[k] = S.flags[k];
    S.chapter = id; S.chapterDone = false; S.cp = 0; S.flags = keep; FAS.Victory.mark(S);
    FAS.Camp.link(S); S.army.forEach(a => { a.hp = a.mhp; });
    S.snap = snapshot(S); writeSave();
    UI.hide(); Talk.clear(); Au.stopLoops();
    World.build(S, 0);
    const L = chapter();
    setState('scene');
    const go = () => { setState('play'); Game.checkpoint(0, World.X.start, true); UI.place(L.cpPlace[0]); UI.objective(L.cpObj[0]); };
    if (L.opening) L.opening(World.K, go); else go();
  };

  /* ---------- loop ---------- */
  let last = performance.now(), lastDevice = '';
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    tick(dt, true);
    requestAnimationFrame(frame);
  }
  function tick(dt, draw) {
    I.update();
    if (I.device !== lastDevice) { lastDevice = I.device; UI.refreshGlyphs(); UI.touchpad(Game.state === 'play'); }
    if (UI.bootPadCheck) UI.bootPadCheck();
    Au.update(dt);
    // hints while playing (tips.js): never pause
    FAS.Tips.frame(dt);
    const tipOpen = false, st = Game.state;
    if (UI.screen && !tipOpen) UI.navUpdate();
    if (st === 'play' && I.pressed.pause && !Scene.active()) Game.pause();
    Talk.update(st === 'pause' || st === 'tip' ? 0 : dt);
    if (st === 'play' && Game.S && !Game.S.at) { const s2 = Game.S.stats = Game.S.stats || {}; s2.time = (s2.time || 0) + dt; }
    if (Scene.active() && st !== 'pause' && st !== 'tip') Scene.update(dt);
    const w = World.get();
    if (w) {
      if (st === 'title') { w.cam.x += dt * 18; World.update(dt); }
      if (st === 'play' || st === 'scene' || st === 'dead') World.update(dt);
      if (draw && st !== 'map' && st !== 'history') {
        let custom = false;
        if (Scene.active()) custom = Scene.render(ctx, wc);
        if (!custom) World.render(ctx, wc);
      }
    }
  }
  addEventListener('blur', () => { if (Game.state === 'play') Game.pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && Game.state === 'play') Game.pause(); });
  I.bindTouch(document.getElementById('touchpad'));

  /* ---------- start ---------- */
  function start() {
    resize();
    FAS.Art.init(FAS.rs);
    // dev shortcuts for testing: ?start=1 | 2 | boss
    const q = new URLSearchParams(location.search), dev = q.get('start');
    if (dev) {
      Au.init();
      const S = Game.S = newState(); S.chapter = q.get('ch') || 'idlib';
      S.profile = FAS.Camp.newProfile(); FAS.Camp.applyLook(S.profile);
      if (S.chapter !== 'idlib') S.liberated = ['idlib'];
      S.funds = 200; S.olives = 3; S.flags.officeDone = true; S.flags.v1Free = true; S.villages = 1; S.flags.farmerSeen = true;
      S.hasPistol = true; S.ammo = 24;
      const so = FAS.Camp.storyOffers(S, 'idlib'); FAS.Camp.accept(S, so[0]);
      if (dev !== '1') { S.flags.v2Free = true; S.villages = 2; FAS.Camp.accept(S, so[1]); }
      S.cp = dev === '1' ? 1 : dev === '3' ? 3 : 2; S.snap = snapshot(S); writeSave();
      startAt(S.cp);
      if (dev === 'boss') { const w = World.get(), bx = World.X.bossTrig - 200; w.P.x = bx; w.allies.forEach((a, i) => { a.x = bx - 100 - i * 50; }); w.cam.x = bx - 560; }
    } else Game.boot();
    requestAnimationFrame(frame);
  }
  const fontsReady = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))]) : Promise.resolve();
  fontsReady.then(start);

  // test hook
  window.__fas = { FAS, Game, World, get w() { return World.get(); }, step(n, dt, draw) { for (let i = 0; i < n; i++) tick(dt || 1 / 60, draw !== undefined ? draw : i === n - 1); } };
})();
