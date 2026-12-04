/* Chapter 1: Idlib, "First Dawn" (design file section 17).
   About 20 minutes: the grove road (teaching), the village well (rescue + recruitment office),
   the broken road (cover, sniper alley, a mortar spotter, the convoy), the school yard (defend), and the
   road to the gate at sunrise (barrel bombs, the escape run, a rooftop ambush, Jabir the Warden).
   Every character is made up. The enemy force is the regime's army. */
window.FAS = window.FAS || {};
FAS.Chapters = FAS.Chapters || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, Ev = FAS.Events;
  const G = C.view.ground, W = C.view.w;

  const X = {
    start: 300, post1: 1300, farmer: 1820, post2: 2600, shed: 4300, amb1: 4950, orchard: 6150,
    v1: 9000, well: 9700, office: 9960, pen: 10560, cp1: 11300, v1Exit: 12660,
    broken: 12900, alley0: 15350, alley1: 17300, walk: 17900, drones: 18500, convoy: 19950, v2: 23300, school: 23800, cp2: 26950,
    dawn: 36750, baba0: 37200, baba1: 38700, run0: 39050, run1: 40550, amb3: 40900,
    tower: 29300, amb2: 31500, shed2: 31950, v3: 32400, cp3: 34650,
    gate: 42600, bossTrig: 41500, arenaL: 41320, arenaR: 42440
  };

  const CH = FAS.Chapters.idlib = {
    id: 'idlib', num: 1, nameKey: 'chapter1_name', arKey: 'chapter1_name_ar', mapId: 'idlib',
    X, END: 43300,
    cpX: [X.start, X.cp1, X.cp2, X.cp3],
    cpPlace: ['place_grove', 'place_v1', 'place_v2', 'place_v3'],
    cpObj: ['obj_road', S => S.flags.officeDone ? 'obj_broken' : 'obj_office', 'obj_light', 'obj_gate'],
    villages: ['place_v1', 'place_v2'],
    // where the next goal is, for the arrow shown when you seem stuck (tips.js); null: on to the right
    goal: w => { const F = w.S.flags; return F.v1Free && !F.penOpen ? X.pen + 230 : F.penOpen && !F.officeDone ? X.office + 137 : null; },
    bossName: 'name_jabir', bossLine: 'boss_1', bossRage: 'boss_rage',
    zones: [[0, 'grove'], [12400, 'ruin'], [23000, 'town'], [36600, 'ruin'], [40600, 'town']],
    bridges: [{ l: 14100, r: 14960, gapL: 14460, gapR: 14600 }],
    radios: [1300, 2600, 10560, 12500, 42600],
    // light: blue pre-dawn -> gold sunrise at the gate
    dawn: [{ x: 0, t: 0 }, { x: 9000, t: .07 }, { x: 12900, t: .14 }, { x: 17500, t: .22 }, { x: 23300, t: .3 }, { x: 36000, t: .4 }, { x: 37200, t: .55 }, { x: 40000, t: .64 }, { x: 41400, t: .72 }],
    // difficulty climbs in steps (config.difficulty.tiers)
    tiers: [[0, 0], [9000, 1], [12900, 2], [23300, 3], [40600, 3]],
    canFallFrom: 2,

    build(K, from) {
      const w = K.w, F = w.S.flags, S = w.S, A = FAS.Art.sprites;
      const prop = K.prop, crate = K.crate, E = K.enemy, trig = K.trig, pick = K.pick;

      /* ===== PART A: the grove road. You are alone. One idea at a time. ===== */
      prop('olive0', 140); prop('olive1', 620, { s: .9 }); prop('olive2', 1040); prop('post', 1250); prop('lamp', 1420);
      prop('olive1', 1760, { s: 1.08 }); prop('olive0', 2120, { s: .92 }); prop('post', 2560); prop('olive2', 2950); prop('olive0', 3330, { s: .86 });
      prop('olive1', 3800, { s: .95 }); prop('shed', X.shed); prop('olive2', 4700, { s: .9 }); prop('olive0', 5500); prop('olive1', 5950, { s: .85 });
      prop('house1', 6350); prop('olive2', 6900, { s: .95 }); prop('olive0', 7550); prop('post', 7900); prop('olive1', 8300, { s: .9 }); prop('lamp', 8700);
      crate(560); crate(2860); crate(2924, 2); crate(4150); crate(5200); crate(5330); crate(6820); crate(7300); crate(7364, 2);
      K.wall(820, 70, 50);
      K.barrier(X.post1 + 90, 'p1', { deco: true }); K.barrier(2650, 'p2', { deco: true }); K.barrier(7950, 'p3', { deco: true });
      pick('olive', 2955, G - 175); pick('olive', 5900); pick('olive', 7400, G - 175); pick('olive', 8500);
      if (from === 0) {
        K.npc('farmer', X.farmer, { face: -1, id: 'farmer' });
        trig(X.start + 30, () => { FAS.UI.place('place_grove'); FAS.UI.objective('obj_road'); K.tutorial('move', 'tut_move', 'move'); });
        trig(700, () => K.tutorial('jump', 'tut_jump', 'jump'));
        trig(1000, () => K.tutorial('strike', 'tut_strike', 'attack'));
        E('guard', 1420, { post: 'p1' });
        trig(X.farmer - 170, () => FAS.Story.farmer());
        E('guard', 2700, { post: 'p2' });
        trig(2860, () => K.tutorial('combo', 'tut_combo', 'attack'));
        E('guard', 3240); E('guard', 3420);
        // side moment: an old shed off the road
        Ev.hidden(K, X.shed, { flag: 'hidden1', line: 'hid_1', doorX: 64 });
        trig(X.shed - 260, () => { if (!F.hidden1) FAS.UI.toast(t('ev_hidden_hint'), 'info'); });
        // first ambush: soldiers step out from behind crates
        Ev.ambush(K, X.amb1, [{ kind: 'guard', x: 5250, from: 'crate' }, { kind: 'guard', x: 5390, from: 'crate' }]);
        // story: a mother and her son hiding in the grove
        orchardBeat(K);
        E('guard', 6650); E('guard', 7120); E('guard', 7520, { post: 'p3' }); E('guard', 7700);
        E('gunner', 8150, { onCrate: false });
        trig(8000, () => K.tutorial('gun', 'tut_gunner', 'down'));
        trig(X.v1 - 40, () => { FAS.UI.place('place_v1'); FAS.UI.objective('obj_v1'); });
      }

      /* ===== CHECKPOINT VILLAGE 1: the village well. Free it, open the pen, visit the office. ===== */
      prop('house1', 9040); prop('house0', 9330); prop('well', X.well); prop('office', X.office); prop('lamp', 10450);
      prop('house2', 11250); prop('post', 11900); prop('house0', 12120, { s: .9 });
      crate(9560); crate(11000); crate(11760); crate(11824, 2);
      K.barrier(X.v1Exit, 'v1', { solid: !F.officeDone, open: F.officeDone ? 1 : 0 });
      const penDone = F.penOpen;
      const rescue = Ev.rescuePen(K, X.pen, penDone ? [] : ['muhammad', 'villagerW', 'child', 'villager'], {
        when: () => F.v1Free && !F.penOpen,
        onOpen: (pen, fam) => rescueBeat(K, pen, fam)
      });
      if (penDone) rescue.pen.open = rescue.pen.target = 1;
      if (from === 0) {
        E('guard', 9850, { arena: 'v1' }); E('guard', 10250, { arena: 'v1' }); E('gunner', 11824 + 32, { arena: 'v1', y: G - 128 });
        trig(9350, () => K.startArena('v1', 9100, 12400, [
          [],
          [['guard', 'R', .6], ['guard', 'R', 1.8], ['guard', 'L', 2.6]],
          [['guard', 'R', .5], ['shield', 'R', 1.4], ['guard', 'L', 2.2]]
        ], () => K.villageFreed(1), { showWaves: true }));
      }
      if (F.v1Free) placeVillage1(K, from === 0);

      /* ===== PART B: the broken road. Cover, a sniper, a mortar spotter, and a truck to stop. ===== */
      prop('ruin1', 12950); prop('olive2', 13450, { s: .8 }); const r1 = K.roofProp('ruin0', 13820); prop('ruin2', 15000, { s: .9 });
      prop('house3', 15700); prop('ruin1', 16350); const r2 = K.roofProp('ruin2', 17250); prop('olive1', 17900, { s: .85 });
      const r3 = K.roofProp('ruin0', 18350); const r4 = K.roofProp('ruin0', 19050); prop('lamp', 19700);
      prop('ruin1', 20300); prop('house3', 21000); prop('ruin2', 21700); prop('olive0', 22300, { s: .8 }); prop('lamp', 22900);
      crate(13150); crate(13520); crate(13700); crate(14700);
      [15450, 15800, 16150, 16520, 16880].forEach((x, i) => crate(x, i % 2 ? 1 : 2));
      crate(17150); crate(20400); crate(20900, 2); crate(21600); crate(22150); crate(22214, 2);
      Ev.awning(K, 18700, 220, '#3a6a52'); Ev.awning(K, 19420, 200, '#a8453a');
      pick('olive', 14000, r1 - 30); pick('ammo', 16200, G - 160); pick('olive', 17270, r2 - 30); pick('ammo', 19460, G - 200); pick('olive', 20930, G - 160); pick('ammo', 22200, G - 160);
      if (from <= 1) {
        trig(X.broken, () => { FAS.UI.place('place_broken'); FAS.UI.objective('obj_broken'); });
        E('shield', 13350);
        trig(13000, () => K.tutorial('cover', 'tut_cover', 'down'));
        E('gunner', 13900, { y: r1 });
        trig(13560, () => K.tutorial('climb', 'tut_climb', 'jump'));
        E('guard', 14300); E('shield', 14800);
        // sniper alley: a long open stretch, a rifle on the roof at the far end, crates to hide behind
        trig(X.alley0, () => { Ev.warn(K, 'ev_sniper'); K.tutorial('sniper', 'tut_sniper', 'down'); K.after(1.2, () => FAS.Bark.say('sniper', true)); FAS.UI.objective('obj_sniper'); });
        E('sniper', 17330, { y: r2, awake: true });
        Ev.ambush(K, 16300, [{ kind: 'guard', x: 16600, from: 'crate' }, { kind: 'guard', x: 16700, from: 'crate' }]);
        trig(17450, () => FAS.UI.objective('obj_broken'));
        trig(X.walk, () => FAS.Story.walkTalk());
        // mortar spotter: shells fall where you stand until you reach the man with the radio
        Ev.mortarTeam(K, X.drones, 19150);
        // the convoy: a truck rolls up from behind toward the school. Stop it.
        Ev.convoy(K, X.convoy, X.convoy - 1100, X.v2 + 300, { objKey: 'obj_convoy', afterKey: 'obj_v2' });
        E('shield', 20700); E('gunner', 20932, { y: G - 128 }); E('guard', 21300); E('guard', 21450); E('shield', 22000); E('gunner', 22246, { y: G - 128 });
        trig(X.v2 - 40, () => { FAS.UI.place('place_v2'); FAS.UI.objective('obj_v2'); });
      }

      /* ===== CHECKPOINT VILLAGE 2: the school yard. Hold it while the children get inside. ===== */
      prop('house0', 23350, { s: .95 }); prop('school', X.school); prop('house1', 24700); prop('house2', 25250); prop('lamp', 25800); prop('house0', 26300);
      K.plat(X.school + 10, G - 230, 250); K.plat(X.school + 390, G - 230, 250);
      crate(24060); crate(24124, 2); crate(24620); crate(25050, 2); crate(25114); crate(25600); crate(26100);
      if (from <= 1) trig(24300, () => defendBeat(K));
      if (F.v2Free) placeVillage2(K);

      /* ===== PART C1: the olive press road to Anjara (night, a searchlight, a watchtower) ===== */
      prop('olive0', 27200); prop('ruin1', 27750); prop('olive2', 28450, { s: .9 }); prop('olive1', 29900, { s: .85 }); prop('house0', 30700); prop('olive1', 31250);
      prop('shed', X.shed2); prop('house2', 32700); prop('house1', 33350); prop('lamp', 33950); prop('olive0', 34400); prop('house3', 35050); prop('olive2', 35750, { s: .85 });
      // crates to hide behind in the searchlight field, one every few steps
      [27700, 28050, 28400, 28750, 29100, 29600, 29950, 30300, 30650].forEach((x, i) => crate(x, i % 3 === 1 ? 2 : 1));
      crate(31600); crate(31700); crate(33150); crate(33214, 2); crate(34050); crate(35400);
      pick('olive', 28420, G - 175); pick('ammo', 30680); pick('olive', 33220, G - 175); pick('ammo', 35440);
      Ev.hidden(K, X.shed2, { flag: 'hidden1b', line: 'hid_3', doorX: 64, lira: 80 });
      if (from <= 2) {
        trig(27150, () => FAS.UI.place('place_olive_road'));
        Ev.searchlight(K, 27600, 31000, X.tower, { objKey: 'obj_light', speed: .5 });
        E('guard', 28900); E('gunner', 30020);
        trig(31150, () => FAS.UI.objective('obj_v3'));
        Ev.ambush(K, X.amb2, [{ kind: 'guard', x: 31650, from: 'crate' }, { kind: 'shield', x: 31760, from: 'crate' }, { kind: 'guard', x: 31900, from: 'side' }]);
        E('guard', 32500, { arena: 'v3' }); E('gunner', 33214 + 32, { arena: 'v3', y: G - 128 }); E('shield', 33500, { arena: 'v3' });
        trig(32800, () => K.startArena('v3', 32400, 34400, [
          [],
          [['guard', 'R', .5], ['shield', 'R', 1.4], ['gunner', 'L', 2.2]],
          [['shield', 'R', .4], ['guard', 'L', 1], ['guard', 'R', 1.8], ['shield', 'L', 2.6]]
        ], () => anjaraFreed(K), { showWaves: true }));
        trig(32420, () => { FAS.UI.place('place_v3'); });
      }
      if (F.v3Free) placeAnjara(K);

      /* ===== PART C: the road to the gate at sunrise ===== */
      prop('olive0', 36300); prop('house2', 36700); prop('ruin1', 37300); prop('ruin0', 37900); prop('olive2', 38500, { s: .9 }); prop('ruin2', 39200);
      prop('house3', 39800, { ruin: true }); prop('ruin1', 40300); const r5 = K.roofProp('ruin0', 40700); prop('lamp', 41150); prop('gate', X.gate);
      crate(37500); crate(38100); crate(38600); crate(40950);
      Ev.awning(K, 37700, 200, '#3a6a52');
      pick('olive', 36500); pick('ammo', 38150, G - 90); pick('olive', 40800, r5 - 30);
      trig(X.dawn, () => dawnBeat(K), { always: from === 2 });
      Ev.babaRain(K, X.baba0, X.baba1, { flag: 'bossDown' });
      E('guard', 37800); E('shield', 38300); E('guard', 38450);
      Ev.escape(K, X.run0, X.run1, { afterKey: 'obj_gate' });
      Ev.ambush(K, X.amb3, [{ kind: 'guard', x: 40780, from: 'roof', y: r5 }, { kind: 'shield', x: 41150, from: 'crate' }, { kind: 'guard', x: 40880, from: 'roof', y: r5 }], { warnKey: 'ev_ambush_roof' });
      // the commander
      w.bossCrates = [X.arenaL + 320, X.arenaL + 570, X.arenaL + 840];
      w.bossCrates.forEach(x => crate(x));
      w.boss = K.mkEnemy('boss', X.arenaR - 60); w.boss.state = 'wait'; w.boss.face = -1; w.enemies.push(w.boss);
      trig(X.bossTrig, () => FAS.Story.bossIntro());
      if (from === 3) { trig(X.cp3 + 20, () => { FAS.UI.place('place_gate'); FAS.UI.objective('obj_gate'); }, { always: true }); }
    },

    onVillage(K, n) {
      const w = K.w;
      if (n === 1) { placeVillage1(K, true); FAS.UI.objective('obj_pen'); K.after(1.6, () => FAS.V2.conscript(K, X.well + 420, () => K.tutorial('pen', 'tut_pen', 'use'))); }
      else { placeVillage2(K, true); K.after(1.8, () => FAS.Game.checkpoint(2, X.cp2)); FAS.UI.objective('obj_gate'); K.after(3.2, () => FAS.Story.beat({ id: 'teacher', dur: 6, cam: { x: X.school - 200, y: -10, z: 1.06, k: 2 }, lines: [[.5, 'v2_t1']] })); }
    },
    // V2: your faction's first flag goes up over the village
    onOfficeDone(K) { FAS.UI.objective('obj_broken'); K.after(1.2, () => FAS.V2.founding(K, X.well - 250, flag1, 'place_v1')); }
  };
  let flag1 = null;

  /* ---------- Anjara: the watchtower village (a checkpoint, not a full liberation) ---------- */
  function placeAnjara(K, fresh) {
    K.npc('villager', 33700, { id: 'anj1', anim: 'cheer' }); K.npc('farmer', 33790, { face: -1, id: 'anj2' });
    Ev.flag(K, 33560, 'i3', { auto: fresh, vols: 'v3', placeKey: 'place_v3' });
    Ev.civ(K, 'villager', 34120, ['civ_i3'], { id: 'i3' });
  }
  function anjaraFreed(K) {
    const w = K.w; w.S.flags.v3Free = true;
    FAS.UI.banner(t('village_freed'), t('place_v3'), t('place_v3_ar'), 3600); Au.checkpoint(); K.coins(w.P.x, w.P.y - 40, 120);
    FAS.Bark.say('cheer', true); placeAnjara(K, true); FAS.UI.objective('obj_gate');
    K.after(1.6, () => FAS.Game.checkpoint(3, X.cp3));
    K.after(3.6, () => FAS.Story.beat({ id: 'anjara', dur: 10, cam: { x: 33100, y: -10, z: 1.06, k: 2 }, lines: [[.6, 'anj_1'], [4.8, 'anj_2']] }));
  }
  /* ---------- village 1 after it is freed ---------- */
  function placeVillage1(K, fresh) {
    const w = K.w, F = w.S.flags;
    K.npc('villager', X.well - 70, { id: 'v1a' }); K.npc('child', X.well + 120, { face: -1, id: 'v1c' });
    Ev.civ(K, 'villagerW', X.well + 70, ['civ_i1'], { id: 'i1', gift: 'water' });
    flag1 = Ev.flag(K, X.well - 250, 'i1', { placeKey: 'place_v1', wait: !F.officeDone });
    if (F.penOpen) { K.npc('villagerW', X.well - 140, { id: 'fam1' }); K.npc('child', X.well - 110, { id: 'fam2' }); }
    FAS.Camp.officeNPCs(K, X.office + 200, F);   // V2: the volunteers waiting by the office
    w.office = { x: X.office + 137, open: true, when: () => F.penOpen };
    if (!F.officeDone && F.penOpen) FAS.UI.objective('obj_office');
  }
  function placeVillage2(K, fresh) {
    K.npc('child', X.school + 260, { anim: 'cheer', id: 'v2a' });
    K.npc('villagerW', X.school + 360, { face: -1, id: 'v2c' });
    Ev.civ(K, 'child', X.school + 700, ['civ_i2a', 'civ_i2b'], { id: 'i2' });
    Ev.flag(K, X.school - 120, 'i2', { auto: fresh, vols: 'v2', placeKey: 'place_v2' });
  }

  /* ---------- story beats ---------- */
  // Part A: a mother and her son hide behind the grove wall
  function orchardBeat(K) {
    const w = K.w;
    const mom = K.npc('villagerW', X.orchard + 120, { face: -1, anim: 'kneel', id: 'orch_m' });
    const kid = K.npc('child', X.orchard + 165, { face: -1, anim: 'kneel', id: 'orch_c' });
    K.trig(X.orchard - 120, () => FAS.Story.beat({
      id: 'orchard', dur: 14, walkTo: X.orchard, face: 1,
      cam: { x: X.orchard - W * .45, y: -10, z: 1.1, k: 2 },
      lines: [[1.2, 'orch_1'], [5.4, 'orch_2'], [9.4, 'orch_3']],
      events: [[.8, () => { mom.anim = 'idle'; }], [4.8, () => { kid.anim = 'idle'; kid.face = -1; }], [9, () => { mom.anim = 'give'; }],
        [10.2, () => { w.S.olives = Math.min(C.olives.max, w.S.olives + 1); K.floatText(w.P.x, w.P.y - 140, t('picked_olives', { n: 1 }), '#bfe8a0'); Au.pickup(); FAS.UI.hud(); }, true],
        [12, () => { mom.anim = 'kneel'; kid.anim = 'kneel'; }]]
    }));
  }
  // Village 1: open the pen. A family, and the man who will become your first friend.
  function rescueBeat(K, pen, fam) {
    const w = K.w, F = w.S.flags;
    F.penOpen = true; pen.target = 1; Au.gate();
    const [m, mom, kid, dad] = fam;
    FAS.Story.beat({
      id: 'rescue', dur: 16,
      cam: { x: X.pen - 220, y: -10, z: 1.08, k: 2 },
      lines: [[1.6, 'res_1'], [6.0, 'res_2'], [10.6, 'res_3']],
      events: [
        [.6, () => fam.forEach(n => { n.anim = 'idle'; })],
        [1.2, () => { mom.walkTo = X.well - 140; mom.walkSpeed = 80; kid.walkTo = X.well - 110; kid.walkSpeed = 95; }],
        [2.4, () => { dad.walkTo = X.well - 40; dad.walkSpeed = 70; }],
        [5.4, () => { m.walkTo = w.P.x + 90; m.walkSpeed = 90; m.endAnim = 'idle'; }],
        [9.8, () => { m.face = -1; }],
        [13.5, () => { m.walkTo = X.office + 210; m.walkSpeed = 110; m.id = 'rec_muhammad'; }, true]
      ],
      end(skipped) {
        if (skipped) { m.x = X.office + 210; mom.x = X.well - 140; kid.x = X.well - 110; dad.x = X.well - 40; m.id = 'rec_muhammad'; }
        // olives from the family
        w.S.olives = Math.min(C.olives.max, w.S.olives + C.events.rescueOlives); FAS.UI.hud();
        K.floatText(w.P.x, w.P.y - 140, t('picked_olives', { n: C.events.rescueOlives }), '#bfe8a0');
        FAS.UI.objective('obj_office'); K.tutorial('office', 'tut_office', 'use');
      }
    });
  }
  // Village 2: the teacher calls the children in. Hold the yard.
  function defendBeat(K) {
    const w = K.w, F = w.S.flags;
    if (F.v2Free) return;
    w.canFall = true;
    const kids = [], teacher = K.npc('villagerW', X.school + 900, { face: -1, id: 'teacher' });
    for (let i = 0; i < 4; i++) kids.push(K.npc('child', X.school + 980 + i * 50, { face: -1, id: 'kid' + i }));
    const startDefend = () => {
      // they run for the school door and go inside
      [teacher].concat(kids).forEach((n, i) => { n.walkTo = X.school + 300; n.walkSpeed = 150 + i * 12; n.endAnim = 'idle'; n.hideAt = X.school + 320; });
      const waves = [
        [['guard', 'R', .4], ['guard', 'R', 1.4], ['shield', 'R', 2.4], ['gunner', [X.school + 560, G - 230], .8]],
        [['shield', 'L', .4], ['shield', 'R', .8], ['gunner', [X.school + 120, G - 230], 1.2], ['guard', 'R', 2.0], ['guard', 'L', 2.8]],
        [['guard', 'R', .5], ['guard', 'L', .9], ['shield', 'R', 1.6], ['gunner', [X.school + 560, G - 230], 2.2], ['guard', 'R', 3]]
      ];
      if (F.convoyThrough) waves.splice(1, 0, [['gunner', 'R', .4], ['shield', 'R', 1], ['guard', 'R', 1.6], ['guard', 'R', 2.2]]);
      let babaT = 0, hurtDone = false;
      Ev.defend(K, 'v2', 23560, 26700, waves, C.events.defend.time, () => K.villageFreed(2), {
        timerKey: 'ev_hold',
        arena: { showWaves: false },
        onTick(left, total) {
          // the last third: barrel bombs on the yard
          if (left < total * .45) { babaT -= 1 / 60; if (babaT <= 0) { babaT = 6 + Math.random() * 3; if (!w.freeze) Ev.dropBarrel(K, U.clamp(w.P.x + (Math.random() - .5) * 500, 23700, 26500)); } }
          // Muhammad is knocked down by a blast: help him up
          if (!hurtDone && left < total * .55) {
            const m = w.allies.find(a => a.id === 'muhammad' && a.state !== 'wounded' && a.state !== 'lost');
            if (m) { hurtDone = true; Ev.dropBarrel(K, m.x + 20, { dmg: 99, friendly: true, tell: 1.4 }); }
          }
        }
      });
      Au.heli(false);
    };
    FAS.Story.beat({
      id: 'defend', dur: 12,
      cam: { x: X.school + 260, y: -20, z: 1.04, k: 2 },
      lines: [[.8, 'v2_d1'], [4.4, 'v2_d2'], [7.6, 'hold_s1']],
      events: [[1.2, () => kids.forEach(k => { k.face = -1; })]],
      end() {
        const s = C.events.defend.time, tm = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        FAS.UI.banner(t('hold_kick'), t('hold_k'), t('hold_x', { t: tm }), 4200); Au.boom(0, .5);
        startDefend();
      }
    });
    K.event({ keep: true, update() { for (const n of w.npcs) if (n.hideAt && Math.abs(n.x - n.walkTo) < 10) { n.alpha = Math.max(0, n.alpha - .05); if (n.alpha <= 0) n.gone = true; } w.npcs = w.npcs.filter(n => !n.gone); } });
  }
  // Part C: first light over the gate
  function dawnBeat(K) {
    const w = K.w;
    FAS.Story.beat({
      id: 'dawn', dur: 15,
      cam: w2 => ({ x: w2.P.x - 300, y: -200, z: 1, k: .6 }),
      lines: [[1.4, 'dawn_1'], [5.6, 'dawn_2'], [10, 'dawn_3']],
      update(tt) { w.camOverride = { x: w.P.x - 300 + U.ease(U.clamp((tt - 2) / 9, 0, 1)) * 1400, y: -200, z: 1, k: .8 }; },
      events: [[9.5, () => FAS.UI.place('place_gate'), true], [14.6, () => FAS.UI.objective('obj_gate'), true]]
    });
  }
})();
