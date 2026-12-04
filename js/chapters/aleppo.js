/* Chapter 2: Aleppo, "The Ring Road" (design file section 18).
   You arrive at dusk with the soldiers you kept from Idlib and fight through the night:
   the western streets (a bakery held by the army), the souq alleys (sniper, a mortar spotter, an armored
   truck), the souq itself (hold it while families shelter in the old khan), and the ring road
   at first light (barrel bombs, a collapsing overpass, the Colonel's checkpoint).
   Every character is made up. The enemy force is the regime's army. */
window.FAS = window.FAS || {};
FAS.Chapters = FAS.Chapters || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, Ev = FAS.Events, World = FAS.World;
  const G = C.view.ground, W = C.view.w;

  const X = {
    start: 300, amb1: 3500, shed: 4700, v1: 7600, bakery: 8350, pen: 9000, office: 9700, cp1: 10300, v1Exit: 11700,
    streets: 12000, alley0: 13500, alley1: 15500, drones: 16700, convoy: 18200, v2: 21200, souq: 21600, cp2: 25000,
    dawn: 34700, baba0: 35200, baba1: 36800, run0: 37100, run1: 38700, amb3: 39000,
    depot0: 25700, depot1: 29000, tower2: 27450, amb2: 29800, shed2: 33750, cp3: 33450,
    bossTrig: 39700, arenaL: 39500, arenaR: 40700, gate: 40950
  };

  FAS.Chapters.aleppo = {
    id: 'aleppo', num: 2, nameKey: 'chapter2_name', arKey: 'chapter2_name_ar', mapId: 'aleppo',
    X, END: 41700,
    cpX: [X.start, X.cp1, X.cp2, X.cp3],
    cpPlace: ['place2_west', 'place2_v1', 'place2_v2', 'place2_v3'],
    cpObj: ['obj2_road', S => S.flags.officeDone ? 'obj2_souq' : 'obj_office', 'obj_light', 'obj2_ring'],
    villages: ['place2_v1', 'place2_v2'],
    goal: w => { const F = w.S.flags; return F.v1Free && !F.penOpen ? X.pen + 230 : F.penOpen && !F.officeDone ? X.office + 137 : null; },   // for the arrow when stuck (tips.js)
    bossName: 'name_mazen', bossLine: 'boss2_1', bossRage: 'boss2_rage', bossObj: 'obj_boss2',
    endLine: 'end2_n1', liberatedKey: 'liberated2',
    zones: [[0, 'town'], [4800, 'city'], [34400, 'ruin'], [38800, 'city']],
    bridges: [],
    radios: [1500, 9000, 12000, 21600, 40950],
    // dusk -> deep night -> first light at the ring road
    dawn: [{ x: 0, t: .5 }, { x: 5000, t: .32 }, { x: 10000, t: .14 }, { x: 15000, t: .02 }, { x: 21000, t: 0 }, { x: 25000, t: .08 }, { x: 36000, t: .3 }, { x: 39000, t: .5 }, { x: 40500, t: .6 }],
    tiers: [[0, 1], [7600, 2], [21200, 3]],
    canFallFrom: 1,

    // a short arrival scene: the city at dusk
    opening(K, done) {
      FAS.Story.beat({
        id: 'aleppo_in', dur: 13,
        cam: w => ({ x: w.P.x - 300, y: -180, z: 1, k: .8 }),
        update(tt, dt, w) { w.camOverride = { x: w.P.x - 300 + U.ease(U.clamp((tt - 1) / 9, 0, 1)) * 900, y: -180 + U.ease(U.clamp((tt - 1) / 9, 0, 1)) * 160, z: 1, k: .8 }; },
        lines: [[.8, 'a2_n1'], [5, 'a2_s1'], [9, 'a2_p1']],
        events: [[.4, () => FAS.UI.place('place2_west'), true]],
        end() { done(); }
      });
    },

    build(K, from) {
      const w = K.w, F = w.S.flags;
      const prop = K.prop, crate = K.crate, E = K.enemy, trig = K.trig, pick = K.pick;

      /* ===== PART A: the western streets at dusk ===== */
      prop('house1', 150); prop('lamp', 600); prop('house3', 900); prop('block0', 1500); prop('ruin1', 2200); prop('lamp', 2700);
      prop('block2', 3000); prop('house2', 3800); prop('shed', X.shed); prop('block1', 5200); prop('lamp', 5800); prop('ruin0', 6200); prop('block0', 6800);
      crate(1100); crate(2050); crate(2114, 2); crate(3400); crate(3700); crate(4300); crate(5600); crate(5664, 2); crate(6600); crate(7200);
      K.barrier(1700, 'a1', { deco: true }); K.barrier(6500, 'a2', { deco: true });
      pick('olive', 2120, G - 175); pick('ammo', 4400); pick('olive', 5660, G - 175);
      if (from === 0) {
        trig(X.start + 30, () => { FAS.UI.objective('obj2_road'); });
        E('guard', 1850, { post: 'a1' }); E('guard', 2000); E('shield', 2600);
        E('gunner', 3064, { y: K.groundBelow(3064, 0) });
        Ev.ambush(K, X.amb1, [{ kind: 'guard', x: 3780, from: 'crate' }, { kind: 'shield', x: 3900, from: 'side' }, { kind: 'guard', x: 4020, from: 'crate' }]);
        Ev.hidden(K, X.shed, { flag: 'hidden2', line: 'hid_2', doorX: 64, lira: 90 });
        trig(X.shed - 260, () => { if (!F.hidden2) FAS.UI.toast(t('ev_hidden_hint'), 'info'); });
        E('guard', 5400); E('gunner', 5664 + 32, { y: G - 128 }); E('shield', 6000); E('guard', 6650, { post: 'a2' }); E('guard', 6800); E('gunner', 7250);
        trig(X.v1 - 40, () => { FAS.UI.place('place2_v1'); FAS.UI.objective('obj2_v1'); });
      }

      /* ===== CHECKPOINT 1: the bakery square ===== */
      prop('block2', 7650); prop('bakery', X.bakery); prop('lamp', 8800); prop('office', X.office); prop('block1', 10500); prop('shop0', 11100);
      crate(8200); crate(10200); crate(10900); crate(10964, 2);
      K.barrier(X.v1Exit, 'v1', { solid: !F.officeDone, open: F.officeDone ? 1 : 0 });
      const rescue = Ev.rescuePen(K, X.pen, F.penOpen ? [] : ['sami', 'baker', 'child', 'villagerW'], {
        when: () => F.v1Free && !F.penOpen,
        onOpen: (pen, fam) => bakeryBeat(K, pen, fam)
      });
      if (F.penOpen) rescue.pen.open = rescue.pen.target = 1;
      if (from === 0) {
        E('guard', 8500, { arena: 'v1' }); E('shield', 8800, { arena: 'v1' }); E('gunner', 10964 + 32, { arena: 'v1', y: G - 128 });
        trig(8000, () => K.startArena('v1', 7700, 11400, [
          [],
          [['guard', 'R', .6], ['shield', 'R', 1.6], ['guard', 'L', 2.4], ['gunner', 'R', 3]],
          [['shield', 'R', .5], ['shield', 'L', 1.2], ['guard', 'R', 2], ['guard', 'L', 2.6]]
        ], () => K.villageFreed(1), { showWaves: true }));
      }
      if (F.v1Free) placeSquare(K);

      /* ===== PART B: the souq alleys at night ===== */
      prop('block0', 12100); const r1 = K.roofProp('ruin0', 12800); prop('block2', 13400); prop('block1', 14300); prop('house3', 15000);
      const r2 = K.roofProp('ruin2', 15550); prop('block0', 16300); const r3 = K.roofProp('ruin1', 17000); prop('block2', 17700);
      prop('lamp', 18400); prop('block1', 18900); prop('ruin0', 19600); prop('shop0', 20200); prop('block0', 20700);
      crate(12600); crate(12700); crate(12764, 2);
      [13700, 14000, 14300, 14600, 14900, 15200].forEach((x, i) => crate(x, i % 2 ? 2 : 1));
      crate(16200); crate(17500); crate(19300); crate(19800); crate(19864, 2); crate(20500);
      Ev.awning(K, 16650, 220, '#a8453a'); Ev.awning(K, 17250, 220, '#3a6a52'); Ev.awning(K, 17950, 200, '#a8453a');
      pick('ammo', 12780, G - 160); pick('olive', 14310, G - 160); pick('ammo', 15560, r2 - 30); pick('olive', 17020, r3 - 30); pick('ammo', 19870, G - 160);
      if (from <= 1) {
        trig(X.streets, () => { FAS.UI.place('place2_alleys'); FAS.UI.objective('obj2_souq'); });
        E('shield', 12400); E('gunner', 12850, { y: r1 }); E('guard', 13100);
        // sniper alley: two snipers this time, one on each end
        trig(X.alley0, () => { Ev.warn(K, 'ev_sniper'); K.after(1.2, () => FAS.Bark.say('sniper', true)); FAS.UI.objective('obj_sniper'); });
        E('sniper', 15600, { y: r2, awake: true });
        E('sniper', 14420, { y: G - 128, awake: true, look: 'gunner' });
        Ev.ambush(K, 14200, [{ kind: 'guard', x: 14650, from: 'crate' }, { kind: 'shield', x: 14950, from: 'crate' }]);
        trig(X.alley1 + 100, () => FAS.UI.objective('obj2_souq'));
        trig(15900, () => FAS.Story.beat({ id: 'khalid_roof', dur: 7, lines: [[.5, 'a2_k1'], [3.6, 'a2_s2']], cam: w2 => ({ x: w2.P.x - 640, y: -60, z: 1.06, k: 2 }) }));
        Ev.mortarTeam(K, X.drones, 17500, { escort: [['shield', 300]] });
        E('guard', 17400);
        // the armored truck: more armor, more soldiers on the back
        Ev.convoy(K, X.convoy, X.convoy - 1200, X.v2 + 400, { objKey: 'obj_convoy2', afterKey: 'obj2_v2' });
        E('shield', 19000); E('gunner', 19864 + 32, { y: G - 128 }); E('guard', 20100); E('guard', 20300); E('shield', 20600);
        trig(X.v2 - 40, () => { FAS.UI.place('place2_v2'); FAS.UI.objective('obj2_v2'); });
      }

      /* ===== CHECKPOINT 2: the souq. Hold it while families shelter in the old khan ===== */
      prop('shop0', X.souq); prop('bakery', X.souq + 360); prop('shop0', X.souq + 720); prop('lamp', X.souq + 1110); prop('shop0', X.souq + 1200); prop('block2', X.souq + 1600); prop('shop0', X.souq + 2000); prop('block1', 24300);
      Ev.awning(K, X.souq + 40, 260, '#a8453a'); Ev.awning(K, X.souq + 770, 240, '#3a6a52'); Ev.awning(K, X.souq + 1240, 260, '#a8453a');
      crate(X.souq + 330); crate(X.souq + 700, 2); crate(X.souq + 1180); crate(X.souq + 1560); crate(X.souq + 1624, 2); crate(X.souq + 2400);
      if (from <= 1) trig(X.souq + 500, () => souqBeat(K));
      if (F.v2Free) placeSouq(K);

      /* ===== PART B2: the bus depot and Salah al-Din (deep night, a searchlight, a watchtower) ===== */
      prop('block1', 25200); prop('ruin2', 25950); prop('lamp', 26650); prop('block0', 28650); prop('ruin1', 29250); prop('block2', 30450);
      prop('shop0', 31200); prop('block1', 31950); prop('lamp', 32550); prop('block0', 32950); prop('shed', X.shed2);
      // burned-out buses and crates across the depot
      [25800, 26150, 26500, 26850, 27200, 27750, 28100, 28450, 28800].forEach((x, i) => crate(x, i % 3 === 2 ? 2 : 1));
      crate(29900); crate(30000); crate(31500); crate(31564, 2); crate(32300); crate(33000);
      Ev.awning(K, 30850, 220, '#a8453a');
      pick('ammo', 26520); pick('olive', 28460, G - 175); pick('ammo', 31570, G - 160); pick('olive', 32320);
      Ev.hidden(K, X.shed2, { flag: 'hidden2b', line: 'hid_4', doorX: 64, lira: 120 });
      if (from <= 2) {
        trig(25250, () => FAS.UI.place('place2_lot'));
        Ev.searchlight(K, X.depot0, X.depot1, X.tower2, { objKey: 'obj_light', speed: .6, kinds: ['guard', 'shield', 'gunner'] });
        E('guard', 27000); E('gunner', 28300);
        Ev.mortarTeam(K, 29050, 29550);
        Ev.ambush(K, X.amb2, [{ kind: 'guard', x: 30100, from: 'crate' }, { kind: 'shield', x: 30250, from: 'side' }, { kind: 'gunner', x: 30500, from: 'side' }]);
        trig(30550, () => { FAS.UI.place('place2_v3'); FAS.UI.objective('obj2_v3'); });
        E('guard', 31000, { arena: 'v3' }); E('gunner', 31564 + 32, { arena: 'v3', y: G - 128 }); E('shield', 31800, { arena: 'v3' });
        trig(30950, () => K.startArena('v3', 30600, 33300, [
          [],
          [['guard', 'R', .5], ['shield', 'L', 1.2], ['gunner', 'R', 2], ['guard', 'L', 2.6]],
          [['shield', 'R', .4], ['shield', 'L', 1], ['guard', 'R', 1.8], ['gunner', 'L', 2.4]]
        ], () => salahFreed(K), { showWaves: true }));
      }
      if (F.v3Free) placeSalah(K);

      /* ===== PART C: the ring road at first light ===== */
      prop('ruin1', 34300); prop('block0', 34900); prop('ruin2', 35600); prop('ruin0', 36300); prop('block2', 37000); prop('ruin1', 37800);
      prop('block1', 38400); const r5 = K.roofProp('ruin0', 38900); prop('lamp', 39300); prop('gate', X.gate);
      crate(35400); crate(36000); crate(36600); crate(39150);
      Ev.awning(K, 35800, 220, '#3a6a52'); Ev.awning(K, 36500, 200, '#a8453a');
      pick('olive', 34600); pick('ammo', 36050, G - 90); pick('olive', 38950, r5 - 30);
      trig(X.dawn, () => dawnBeat(K), { always: from === 2 });
      Ev.babaRain(K, X.baba0, X.baba1, { flag: 'bossDown', every: 2.8 });
      E('guard', 35700); E('shield', 36100); E('gunner', 36650); E('guard', 36900);
      Ev.escape(K, X.run0, X.run1, { afterKey: 'obj2_ring' });
      Ev.ambush(K, X.amb3, [{ kind: 'guard', x: 38960, from: 'roof', y: r5 }, { kind: 'shield', x: 39350, from: 'crate' }, { kind: 'guard', x: 39060, from: 'roof', y: r5 }, { kind: 'gunner', x: 39420, from: 'side' }], { warnKey: 'ev_ambush_roof' });
      // the Colonel of the Ring Road
      w.bossCrates = [X.arenaL + 260, X.arenaL + 560, X.arenaL + 860];
      w.bossCrates.forEach((x, i) => crate(x, i === 1 ? 2 : 1));
      w.boss = K.mkEnemy('boss2', X.arenaR - 80, { look: 'colonel' }); w.boss.state = 'wait'; w.boss.face = -1; w.enemies.push(w.boss);
      trig(X.bossTrig, () => FAS.Story.bossIntro());
      if (from === 3) trig(X.cp3 + 20, () => { FAS.UI.place('place2_ring'); FAS.UI.objective('obj2_ring'); }, { always: true });
    },

    onVillage(K, n) {
      if (n === 1) { placeSquare(K, true); FAS.UI.objective('obj2_pen'); K.after(1.4, () => K.tutorial('pen', 'tut_pen', 'use')); }
      else { placeSouq(K, true); K.after(1.8, () => FAS.Game.checkpoint(2, X.cp2)); K.after(3.4, () => FAS.V2.flour(K)); FAS.UI.objective('obj2_ring'); K.after(3.2, () => FAS.Story.beat({ id: 'souq_after', dur: 7, cam: { x: X.souq + 200, y: -10, z: 1.06, k: 2 }, lines: [[.5, 'a2_q3'], [3.8, 'a2_o2']] })); }
    },
    onOfficeDone(K) { FAS.UI.objective('obj2_souq'); K.after(.6, () => FAS.Bark.say('cheer', true)); }
  };

  /* ---------- Salah al-Din: the watchtower quarter (a checkpoint) ---------- */
  function placeSalah(K, fresh) { K.npc('child', 32650, { anim: 'cheer', id: 'sal2' }); K.npc('villager', 32720, { face: -1, id: 'sal3' }); Ev.civ(K, 'villagerW', 32980, ['civ_a3'], { id: 'a3' }); Ev.flag(K, 32420, 'a3', { auto: fresh, vols: 'v3', placeKey: 'place2_v3' }); }
  function salahFreed(K) {
    const w = K.w; w.S.flags.v3Free = true;
    FAS.UI.banner(t('village_freed'), t('place2_v3'), t('place2_v3_ar'), 3600); Au.checkpoint(); K.coins(w.P.x, w.P.y - 40, 140);
    FAS.Bark.say('cheer', true); placeSalah(K, true); FAS.UI.objective('obj2_ring');
    K.after(1.6, () => FAS.Game.checkpoint(3, X.cp3));
    K.after(3.6, () => FAS.Story.beat({ id: 'salah', dur: 10, cam: { x: 32100, y: -10, z: 1.06, k: 2 }, lines: [[.6, 'sal_1'], [4.8, 'sal_2']] }));
  }
  function placeSquare(K, fresh) {
    const w = K.w, F = w.S.flags;
    K.npc('child', X.bakery + 120, { face: -1, id: 's2' });
    Ev.civ(K, 'villager', X.bakery - 260, ['civ_a1'], { id: 'a1', face: 1 });
    Ev.flag(K, X.bakery + 520, 'a1', { auto: fresh, placeKey: 'place2_v1' });
    if (F.penOpen) { K.npc('baker', X.bakery + 200, { id: 'baker' }); K.npc('villagerW', X.bakery - 60, { id: 's3' }); }
    FAS.Camp.officeNPCs(K, X.office + 200, F);   // V2: the volunteers waiting by the office
    w.office = { x: X.office + 137, open: true, when: () => F.penOpen };
    if (!F.officeDone && F.penOpen) FAS.UI.objective('obj_office');
  }
  function placeSouq(K, fresh) {
    K.npc('villager', X.souq + 300, { anim: 'cheer', id: 'q1' }); K.npc('villagerW', X.souq + 420, { face: -1, id: 'q3' });
    Ev.civ(K, 'child', X.souq + 820, ['civ_a2'], { id: 'a2', anim: 'kneel' });
    Ev.flag(K, X.souq + 80, 'a2', { auto: fresh, vols: 'v2', placeKey: 'place2_v2' });
  }

  // the bakery pen: the baker, his grandson, a mother and Sami, the baker's apprentice
  function bakeryBeat(K, pen, fam) {
    const w = K.w, F = w.S.flags;
    F.penOpen = true; pen.target = 1; Au.gate();
    const [sami, baker, kid, mom] = fam;
    FAS.Story.beat({
      id: 'bakery', dur: 15,
      cam: { x: X.pen - 220, y: -10, z: 1.08, k: 2 },
      lines: [[1.4, 'a2_b1'], [5.6, 'a2_b2'], [10.2, 'a2_b3']],
      events: [
        [.6, () => fam.forEach(n => { n.anim = 'idle'; })],
        [1.2, () => { baker.walkTo = X.bakery + 200; baker.walkSpeed = 60; kid.walkTo = X.bakery + 170; kid.walkSpeed = 80; mom.walkTo = X.bakery - 60; mom.walkSpeed = 90; }],
        [5, () => { sami.walkTo = w.P.x + 90; sami.walkSpeed = 100; }],
        [9.6, () => { baker.face = 1; baker.anim = 'give'; }],
        [12.6, () => { baker.anim = 'idle'; sami.walkTo = X.office + 300; sami.walkSpeed = 120; sami.id = 'rec_sami'; }, true]
      ],
      end(skipped) {
        if (skipped) { sami.x = X.office + 300; baker.x = X.bakery + 200; kid.x = X.bakery + 170; mom.x = X.bakery - 60; sami.id = 'rec_sami'; }
        w.S.olives = Math.min(C.olives.max, w.S.olives + C.events.rescueOlives); FAS.UI.hud();
        K.floatText(w.P.x, w.P.y - 140, t('picked_bread'), '#ffe2a0');
        FAS.UI.objective('obj_office'); K.tutorial('office2', 'tut_office2', 'use');
      }
    });
  }
  // the souq: shopkeepers pull the shutters down and lead families to the khan
  function souqBeat(K) {
    const w = K.w, F = w.S.flags;
    if (F.v2Free) return;
    const keeper = K.npc('villager', X.souq + 1400, { face: -1, id: 'keeper' }), fams = [];
    for (let i = 0; i < 5; i++) fams.push(K.npc(i % 2 ? 'child' : 'villagerW', X.souq + 1480 + i * 50, { face: -1, id: 'qf' + i }));
    const start = () => {
      [keeper].concat(fams).forEach((n, i) => { n.walkTo = X.souq + 2100; n.walkSpeed = 140 + i * 10; n.endAnim = 'idle'; n.hideAt = 1; });
      const waves = [
        [['guard', 'R', .4], ['shield', 'R', 1.2], ['guard', 'L', 2], ['gunner', [X.souq + 1180 + 16, G - 64], 1]],
        [['shield', 'L', .4], ['guard', 'R', .8], ['gunner', 'R', 1.4], ['guard', 'L', 2.2], ['shield', 'R', 3]],
        [['guard', 'R', .4], ['guard', 'L', .8], ['shield', 'R', 1.4], ['gunner', 'L', 2], ['guard', 'R', 2.6], ['shield', 'L', 3.2]]
      ];
      if (F.convoyThrough) waves.splice(1, 0, [['gunner', 'R', .4], ['shield', 'R', 1], ['guard', 'R', 1.6], ['guard', 'R', 2.2]]);
      let babaT = 0, roofDone = false;
      Ev.defend(K, 'v2', X.souq - 200, X.souq + 2800, waves, C.events.defend.time + 10, () => K.villageFreed(2), {
        timerKey: 'ev_hold2', arena: { showWaves: false },
        onTick(left, total) {
          if (left < total * .5) { babaT -= 1 / 60; if (babaT <= 0) { babaT = 5 + Math.random() * 3; if (!w.freeze) Ev.dropBarrel(K, U.clamp(w.P.x + (Math.random() - .5) * 600, X.souq, X.souq + 2600)); } }
          if (!roofDone && left < total * .7) { roofDone = true; Ev.dropIn(K, [{ kind: 'guard', dx: 380 }, { kind: 'guard', dx: -380 }].slice(0, K.count(2)), { arena: 'v2' }); }
        }
      });
    };
    FAS.Story.beat({
      id: 'souq', dur: 12,
      cam: { x: X.souq + 700, y: -20, z: 1.04, k: 2 },
      lines: [[.8, 'a2_q1'], [4.6, 'a2_o1'], [7.6, 'hold2_s1']],
      end() {
        const s = C.events.defend.time + 10, tm = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        FAS.UI.banner(t('hold_kick'), t('hold2_k'), t('hold_x', { t: tm }), 4200); Au.boom(0, .5);
        start();
      }
    });
    K.event({ keep: true, update() { for (const n of w.npcs) if (n.hideAt && Math.abs(n.x - n.walkTo) < 10) { n.alpha = Math.max(0, n.alpha - .05); if (n.alpha <= 0) n.gone = true; } w.npcs = w.npcs.filter(n => !n.gone); } });
  }
  function dawnBeat(K) {
    const w = K.w;
    FAS.Story.beat({
      id: 'aleppo_dawn', dur: 14,
      cam: w2 => ({ x: w2.P.x - 300, y: -200, z: 1, k: .6 }),
      lines: [[1.2, 'a2_d1'], [5.2, 'a2_d2'], [9.4, 'a2_d3']],
      update(tt) { w.camOverride = { x: w.P.x - 300 + U.ease(U.clamp((tt - 2) / 9, 0, 1)) * 1300, y: -200, z: 1, k: .8 }; },
      events: [[9, () => FAS.UI.place('place2_ring'), true], [13.6, () => FAS.UI.objective('obj2_ring'), true]]
    });
  }

  /* ================= BOSS 2: Mazen, the Colonel of the Ring Road =================
     Keeps his distance and fights with a machine gun:
     - SWEEP: a red line, then a long burst at standing height. Crouch, or put a crate stack between you.
     - RELOAD: after a sweep he is open for a moment (double damage). That is your chance.
     - MORTARS: he radios a call; shells land where you stand. Keep moving.
     - Below half health: two of his men run in from the sides. Close in and he swings the gun stock. */
  World.AI.boss2 = {
    init(e, K) { e.sweepT = 4; e.mortT = 7; e.helpSent = false; e.keep = 380; },
    update(e, dt, K) {
      const w = K.w, cfg = e.cfg, P = w.P, X2 = World.X;
      e.t -= dt; e.cool -= dt; e.flash -= dt;
      if (e.dead) { e.anim = 'down'; K.physics(e, dt, false); K.animate(e, dt); return; }
      if (e.state === 'wait') { e.anim = 'idle'; e.face = -1; K.physics(e, dt, false); K.animate(e, dt); return; }
      const tg = K.nearestFriend(e) || P, dx = tg.x - e.x, ad = Math.abs(dx);
      const angry = e.hp < e.mhp * cfg.helpAt;
      if (angry && !e.helpSent) { e.helpSent = true; FAS.Talk.play(['boss2_dr']); FAS.Events.dropIn(K, [{ kind: 'guard', side: 'L' }, { kind: 'guard', side: 'R' }], { arena: 'boss', warnKey: 'ev_sides' }); }
      e.sweepT -= dt; e.mortT -= dt;
      const gunX = () => e.x + e.face * 60, gunY = () => e.y - 100;
      switch (e.state) {
        case 'intro': e.anim = 'shout'; e.vx = 0; break;
        case 'idle': {
          e.face = U.sgn(dx) || e.face;
          // melee if you get close
          if (ad < cfg.reach + 50 && Math.abs(tg.y - e.y) < 80 && e.cool <= 0) { e.state = 'windup'; e.t = cfg.windup; e.vx = 0; break; }
          if (e.sweepT <= 0 && ad < 1100) { e.state = 'tell'; e.t = cfg.sweepTell; e.vx = 0; Au.aim(K.pan(e.x)); FAS.UI.toast(t('boss2_sweep_tip'), 'alert'); if (!w.S.flags.tut_sweep) K.tutorial('sweep', 'tut_sweep', 'down'); break; }
          if (e.mortT <= 0) { e.state = 'radio'; e.t = 1.2; e.vx = 0; FAS.Talk.play(['boss2_mo']); break; }
          // keep his distance
          const want = ad < e.keep - 60 ? -U.sgn(dx) : ad > e.keep + 120 ? U.sgn(dx) : 0;
          e.vx = want * cfg.speed; e.anim = want ? 'walk' : 'idle';
          break;
        }
        case 'tell': e.anim = 'aim'; e.vx = 0; e.face = U.sgn(dx) || e.face; if (e.t <= 0) { e.state = 'sweep'; e.t = cfg.sweepTime; e.fireT = 0; } break;
        case 'sweep': {
          e.anim = 'shoot'; e.vx = 0; e.fireT -= dt;
          if (e.fireT <= 0) {
            e.fireT = .09; Au.shot(K.pan(e.x), true);
            // a level burst at standing height: crouching takes you under it
            const y = G - 96 + Math.sin(w.T * 9) * 6;
            K.enemyShot(e, gunX(), gunY(), gunX() + e.face * 400, y + (gunY() < y ? 30 : 0), cfg.sweepDmg, {});
          }
          if (e.t <= 0) { e.state = 'reload'; e.t = cfg.reloadStun; e.sweepT = cfg.sweepEvery; Au.click(); K.floatText(e.x, e.y - e.h - 30, t('boss2_reload'), '#ffd27a'); }
          break;
        }
        case 'reload': e.anim = 'hurt'; e.vx = 0; if (e.t <= 0) { e.state = 'idle'; e.cool = .4; } break;
        case 'radio': {
          e.anim = 'shout'; e.vx = 0;
          if (e.t <= 0) {
            e.state = 'idle'; e.mortT = cfg.mortarEvery * (angry ? .8 : 1);
            Ev.warn(K, 'ev_mortar'); Au.whistle();
            for (let i = 0; i < cfg.mortarShells; i++) K.after(.3 + i * .55, () => Ev.dropBarrel(K, U.clamp(P.x + P.vx * .6 + (i - 1) * 120, X2.arenaL + 60, X2.arenaR - 60), { r: cfg.mortarR, dmg: cfg.mortarDmg, tell: 1.3 }));
          }
          break;
        }
        case 'windup': e.anim = 'windup'; e.vx = 0; if (e.t <= 0) { e.state = 'swing'; e.t = .26; e.didHit = false; Au.swing(K.pan(e.x), true); } break;
        case 'swing':
          e.anim = 'swing'; e.vx = e.face * 120;
          if (!e.didHit) for (const f of K.friends()) { if (U.sgn(f.x - e.x) === e.face && Math.abs(f.x - e.x) < cfg.reach + 60 && Math.abs(f.y - e.y) < 90) { e.didHit = true; K.hurtFriend(f, cfg.dmg, e.face); if (f.kind === 'player') { f.vx = e.face * 520; f.vy = -320; } } }
          if (e.t <= 0) { e.state = 'recover'; e.t = cfg.recover; e.cool = cfg.cool; }
          break;
        case 'recover': e.anim = 'idle'; e.vx *= .8; if (e.t <= 0) e.state = 'idle'; break;
        default: e.state = 'idle';
      }
      K.physics(e, dt, false);
      e.x = U.clamp(e.x, X2.arenaL + 50, X2.arenaR - 30);
      K.animate(e, dt);
    },
    idle(e, dt) { }
  };
  // the red sight line before a sweep
  FAS.Chapters.aleppo.drawBoss = null;
  const sightEv = {
    keep: true,
    drawGlow(x, cam) {
      const w = World.get(), b = w && w.boss; if (!b || b.ek !== 'boss2' || b.state !== 'tell' && b.state !== 'sweep') return;
      const gx = b.x + b.face * 60 - cam.x, gy = b.y - 100 - cam.y, ty = G - 96 - cam.y;
      const k = b.state === 'tell' ? 1 - b.t / b.cfg.sweepTell : 1;
      x.strokeStyle = 'rgba(255,60,40,' + (.25 + .6 * k).toFixed(3) + ')'; x.lineWidth = 2 + k * 2;
      x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx + b.face * 160, ty); x.lineTo(gx + b.face * 1400, ty); x.stroke();
    }
  };
  // attach the sight line once the level is built
  const build0 = FAS.Chapters.aleppo.build;
  FAS.Chapters.aleppo.build = function (K, from) { build0(K, from); K.event(Object.assign({}, sightEv)); };
})();
