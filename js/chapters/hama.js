/* Chapter 3: Hama, "The Mountain and the River" (design file section 19).
   About 25 minutes, from a late afternoon to the next dawn:
   the farms north of Hama, Souran (a grain store held by the army), the Taybat al-Imam road
   (a canal bridge, a sniper alley, a truck), Taybat al-Imam (hold the square while the clinic
   moves its patients), the fields of Qamhana at night (a searchlight, a mortar spotter, a watchtower), and
   Jabal Zayn al-Abidin at first light (barrel bombs, a landslide, the Keeper of the Mountain).
   The villages are real places; every character is made up. The enemy force is the regime's army. */
window.FAS = window.FAS || {};
FAS.Chapters = FAS.Chapters || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, Ev = FAS.Events, World = FAS.World;
  const G = C.view.ground, W = C.view.w;

  const X = {
    start: 300, drones1: 3000, amb1: 5200, shed: 6300, v1: 8300, grain: 9600, office: 10400, cp1: 11000, v1Exit: 12300,
    road: 12600, canal: 13900, alley0: 15200, alley1: 17200, convoy: 18600, v2: 22100, square: 22600, cp2: 26000,
    fields: 26300, light0: 26900, light1: 30300, tower: 28600, drones2: 30700, amb3: 31400, v3: 32000, shed2: 34200, cp3: 34600,
    mount: 35100, baba0: 35800, baba1: 37500, run0: 37800, run1: 39400, amb4: 39700,
    bossTrig: 40500, arenaL: 40300, arenaR: 41500, gate: 41750
  };

  const CH = FAS.Chapters.hama = {
    id: 'hama', num: 3, nameKey: 'chapter3_name', arKey: 'chapter3_name_ar', mapId: 'hama',
    X, END: 42500,
    cpX: [X.start, X.cp1, X.cp2, X.cp3],
    cpPlace: ['place3_farms', 'place3_v1', 'place3_v2', 'place3_v3'],
    cpObj: ['obj3_road', S => S.flags.officeDone ? 'obj3_tay' : 'obj_office', 'obj_light', 'obj3_mount'],
    villages: ['place3_v1', 'place3_v2'],
    goal: w => { const F = w.S.flags; return F.v1Free && !F.penOpen ? X.grain + 230 : F.penOpen && !F.officeDone ? X.office + 137 : null; },   // for the arrow when stuck (tips.js)
    bossName: 'name_nidal', bossLine: 'boss3_1', bossRage: 'boss3_rage', bossObj: 'obj_boss3',
    endLine: 'end3_n1', liberatedKey: 'liberated3',
    endLooks: ['miller', 'villager', 'child', 'villagerW', 'villager', 'child', 'villagerW', 'villager'],
    zones: [[0, 'grove'], [7800, 'town'], [12600, 'grove'], [15000, 'ruin'], [21800, 'town'], [26300, 'grove'], [31800, 'town'], [35000, 'ruin']],
    bridges: [{ l: 13600, r: 14460, gapL: 13960, gapR: 14100 }],
    radios: [1500, 10400, 12600, 22600, 34600, 41750],
    // late afternoon -> sunset -> night -> first light on the mountain
    dawn: [{ x: 0, t: .95 }, { x: 8000, t: .86 }, { x: 12600, t: .72 }, { x: 18000, t: .55 }, { x: 22000, t: .38 }, { x: 26000, t: .16 }, { x: 30000, t: .02 }, { x: 34600, t: .06 }, { x: 37000, t: .3 }, { x: 40300, t: .58 }],
    tiers: [[0, 2], [8300, 3], [35000, 4]],
    canFallFrom: 0,

    opening(K, done) {
      FAS.Story.beat({
        id: 'hama_in', dur: 13,
        update(tt, dt, w) { const k = U.ease(U.clamp((tt - 1) / 9, 0, 1)); w.camOverride = { x: w.P.x - 300 + k * 800, y: -170 + k * 150, z: 1, k: .8 }; },
        lines: [[.8, 'h3_n1'], [5, 'h3_s1'], [9, 'h3_p1']],
        events: [[.4, () => FAS.UI.place('place3_farms'), true]],
        end() { done(); }
      });
    },

    build(K, from) {
      const w = K.w, F = w.S.flags;
      const prop = K.prop, crate = K.crate, E = K.enemy, trig = K.trig, pick = K.pick;

      /* ===== PART A: the farms north of Hama (late afternoon) ===== */
      prop('olive1', 150); prop('house1', 700); prop('olive0', 1300, { s: .9 }); prop('post', 1700); prop('olive2', 2200); prop('house0', 2650);
      prop('olive1', 3700, { s: .95 }); prop('house3', 4300); prop('olive0', 4900); prop('shed', X.shed); prop('olive2', 6900, { s: .9 }); prop('house2', 7400); prop('lamp', 7900);
      crate(1100); crate(1900); crate(2500); crate(2564, 2); crate(3900); crate(4700); crate(5400); crate(5520); crate(6800); crate(7600);
      Ev.awning(K, 2950, 220, '#3a6a52'); Ev.awning(K, 3450, 200, '#a8453a');
      K.barrier(1800, 'h1', { deco: true }); K.barrier(7700, 'h2', { deco: true });
      pick('olive', 2570, G - 175); pick('ammo', 4720); pick('olive', 7000);
      Ev.hidden(K, X.shed, { flag: 'hidden3', line: 'hid_5', doorX: 64, lira: 100 });
      if (from === 0) {
        trig(X.start + 30, () => FAS.UI.objective('obj3_road'));
        E('guard', 1950, { post: 'h1' }); E('shield', 2300); E('gunner', 2564 + 32, { y: G - 128 });
        Ev.mortarTeam(K, X.drones1, 3700);
        E('guard', 4100); E('guard', 4250); E('shield', 4600);
        Ev.ambush(K, X.amb1, [{ kind: 'guard', x: 5450, from: 'crate' }, { kind: 'shield', x: 5600, from: 'crate' }, { kind: 'guard', x: 5750, from: 'side' }]);
        trig(X.shed - 260, () => { if (!F.hidden3) FAS.UI.toast(t('ev_hidden_hint'), 'info'); });
        E('gunner', 6600); E('guard', 7300); E('shield', 7750, { post: 'h2' }); E('gunner', 7950);
        trig(X.v1 - 40, () => { FAS.UI.place('place3_v1'); FAS.UI.objective('obj3_v1'); });
      }

      /* ===== CHECKPOINT 1: Souran. Free it, open the grain store, visit the office ===== */
      prop('house0', 8350); prop('house2', 8750); prop('bakery', 9100); prop('lamp', 9550); prop('office', X.office); prop('house1', 11100); prop('house3', 11600);
      crate(8650); crate(10900); crate(11450); crate(11514, 2);
      K.barrier(X.v1Exit, 'v1', { solid: !F.officeDone, open: F.officeDone ? 1 : 0 });
      const rescue = Ev.rescuePen(K, X.grain, F.penOpen ? [] : ['adnan', 'miller', 'child', 'villagerW'], {
        when: () => F.v1Free && !F.penOpen, helpLine: 'pen_help3',
        onOpen: (pen, fam) => grainBeat(K, pen, fam)
      });
      if (F.penOpen) rescue.pen.open = rescue.pen.target = 1;
      if (from === 0) {
        E('guard', 8900, { arena: 'v1' }); E('shield', 9300, { arena: 'v1' }); E('gunner', 11514 + 32, { arena: 'v1', y: G - 128 });
        trig(8600, () => K.startArena('v1', 8350, 12000, [
          [],
          [['guard', 'R', .5], ['shield', 'R', 1.4], ['gunner', 'L', 2.2], ['guard', 'L', 2.8]],
          [['shield', 'R', .4], ['shield', 'L', 1.1], ['guard', 'R', 1.8], ['gunner', 'R', 2.5], ['guard', 'L', 3]]
        ], () => K.villageFreed(1), { showWaves: true }));
      }
      if (F.v1Free) placeSouran(K);

      /* ===== PART B: the Taybat al-Imam road (sunset) ===== */
      prop('olive2', 12700, { s: .85 }); prop('ruin1', 13100); prop('olive0', 14700); const r1 = K.roofProp('ruin0', 15050);
      prop('house3', 15700); prop('ruin1', 16300); const r2 = K.roofProp('ruin2', 17250); prop('olive1', 17900, { s: .85 });
      prop('ruin0', 18600); prop('house2', 19300); prop('ruin2', 20000); prop('lamp', 20700); prop('house1', 21200); prop('olive2', 21700, { s: .8 });
      crate(13300); crate(13450); crate(14600);
      [15400, 15750, 16100, 16450, 16800].forEach((x, i) => crate(x, i % 2 ? 2 : 1));
      crate(18200); crate(19000); crate(19900); crate(19964, 2); crate(20900); crate(21400);
      pick('ammo', 13460, G - 90); pick('olive', 15070, r1 - 30); pick('ammo', 16460, G - 160); pick('olive', 17270, r2 - 30); pick('ammo', 19970, G - 160);
      if (from <= 1) {
        trig(X.road, () => { FAS.UI.place('place3_road'); FAS.UI.objective('obj3_tay'); });
        E('shield', 13250); E('guard', 13450); E('gunner', 15110, { y: r1 }); E('guard', 14800);
        trig(X.alley0, () => { Ev.warn(K, 'ev_sniper'); K.after(1.2, () => FAS.Bark.say('sniper', true)); FAS.UI.objective('obj_sniper'); });
        E('sniper', 17330, { y: r2, awake: true });
        Ev.ambush(K, 16200, [{ kind: 'guard', x: 16500, from: 'crate' }, { kind: 'shield', x: 16650, from: 'crate' }, { kind: 'guard', x: 16900, from: 'side' }]);
        trig(X.alley1 + 300, () => FAS.UI.objective('obj3_tay'));
        Ev.convoy(K, X.convoy, X.convoy - 1200, X.v2 + 400, { objKey: 'obj_convoy3', afterKey: 'obj3_v2' });
        E('shield', 19500); E('gunner', 19964 + 32, { y: G - 128 }); E('guard', 20400); E('guard', 20550); E('shield', 21100); E('gunner', 21500);
        trig(X.v2 - 40, () => { FAS.UI.place('place3_v2'); FAS.UI.objective('obj3_v2'); });
      }

      /* ===== CHECKPOINT 2: Taybat al-Imam. Hold the square while the clinic moves its patients ===== */
      prop('house0', 22150); prop('shop0', X.square); prop('bakery', X.square + 360); prop('school', X.square + 800); prop('lamp', X.square + 1550); prop('shop0', X.square + 1700); prop('house2', 24800); prop('house1', 25400);
      K.plat(X.square + 810, G - 230, 250); K.plat(X.square + 1190, G - 230, 250);
      Ev.awning(K, X.square + 40, 260, '#a8453a'); Ev.awning(K, X.square + 1740, 260, '#3a6a52');
      crate(X.square + 330); crate(X.square + 700, 2); crate(X.square + 1600); crate(X.square + 2200); crate(X.square + 2264, 2); crate(25300);
      if (from <= 1) trig(X.square + 300, () => squareBeat(K));
      if (F.v2Free) placeSquare(K);

      /* ===== PART C: the fields of Qamhana at night ===== */
      prop('olive0', 26500); prop('olive2', 27300, { s: .9 }); prop('olive1', 29400, { s: .85 }); prop('ruin1', 30400); prop('house0', 31000);
      prop('house2', 32100); prop('house3', 32800); prop('lamp', 33400); prop('house1', 33700); prop('shed', X.shed2); prop('olive0', 34700, { s: .9 });
      [27100, 27450, 27800, 28150, 28900, 29250, 29600, 29950].forEach((x, i) => crate(x, i % 3 === 1 ? 2 : 1));
      crate(30800); crate(31600); crate(31700); crate(32600); crate(32664, 2); crate(33600);
      Ev.awning(K, 30950, 220, '#3a6a52');
      pick('olive', 27460, G - 175); pick('ammo', 29960); pick('olive', 32670, G - 175); pick('ammo', 33620);
      Ev.hidden(K, X.shed2, { flag: 'hidden3b', line: 'hid_6', doorX: 64, lira: 140 });
      if (from <= 2) {
        trig(X.fields, () => FAS.UI.place('place3_fields'));
        Ev.searchlight(K, X.light0, X.light1, X.tower, { objKey: 'obj_light', speed: .62, kinds: ['guard', 'shield', 'gunner', 'guard'] });
        E('guard', 27950); E('gunner', 29050); E('guard', 29800);
        Ev.mortarTeam(K, X.drones2, 31250);
        Ev.ambush(K, X.amb3, [{ kind: 'guard', x: 31650, from: 'crate' }, { kind: 'shield', x: 31800, from: 'side' }, { kind: 'gunner', x: 31950, from: 'side' }]);
        trig(X.v3 + 50, () => { FAS.UI.place('place3_v3'); FAS.UI.objective('obj3_v3'); });
        E('guard', 32400, { arena: 'v3' }); E('gunner', 32664 + 32, { arena: 'v3', y: G - 128 }); E('shield', 33000, { arena: 'v3' });
        trig(32300, () => K.startArena('v3', 32000, 34400, [
          [],
          [['guard', 'R', .5], ['shield', 'L', 1.2], ['gunner', 'R', 2], ['guard', 'L', 2.6]],
          [['shield', 'R', .4], ['shield', 'L', 1], ['guard', 'R', 1.8], ['gunner', 'L', 2.4], ['guard', 'R', 3]]
        ], () => qamhanaFreed(K), { showWaves: true }));
      }
      if (F.v3Free) placeQamhana(K);

      /* ===== PART D: Jabal Zayn al-Abidin at first light ===== */
      prop('ruin1', 35300); prop('ruin0', 35900); prop('olive2', 36500, { s: .8 }); prop('ruin2', 37100); prop('ruin1', 37800); prop('house3', 38500, { ruin: true });
      prop('ruin0', 39100); const r5 = K.roofProp('ruin0', 39600); prop('lamp', 40050); prop('gate', X.gate);
      crate(35700); crate(36300); crate(36900); crate(39950);
      Ev.awning(K, 36000, 220, '#3a6a52'); Ev.awning(K, 36700, 200, '#a8453a');
      pick('olive', 35400); pick('ammo', 36320, G - 90); pick('olive', 39650, r5 - 30);
      trig(X.mount, () => mountBeat(K), { always: from === 3 });
      Ev.babaRain(K, X.baba0, X.baba1, { flag: 'bossDown', every: 2.6 });
      E('guard', 36100); E('shield', 36500); E('gunner', 37000); E('guard', 37300);
      Ev.escape(K, X.run0, X.run1, { afterKey: 'obj3_mount' });
      Ev.ambush(K, X.amb4, [{ kind: 'guard', x: 39660, from: 'roof', y: r5 }, { kind: 'shield', x: 40150, from: 'crate' }, { kind: 'guard', x: 39760, from: 'roof', y: r5 }, { kind: 'gunner', x: 40250, from: 'side' }], { warnKey: 'ev_ambush_roof' });
      // the Keeper's ground: crates to stop his charge, two ledges on the ridge for his snipers
      w.bossCrates = [X.arenaL + 280, X.arenaL + 600, X.arenaL + 900];
      w.bossCrates.forEach(x => crate(x));
      K.plat(X.arenaL + 20, G - 210, 130); K.plat(X.arenaR - 150, G - 210, 130);
      w.boss = K.mkEnemy('boss3', X.arenaR - 100, { look: 'keeper' }); w.boss.state = 'wait'; w.boss.face = -1; w.enemies.push(w.boss);
      trig(X.bossTrig, () => FAS.Story.bossIntro());
      if (from === 3) trig(X.cp3 + 20, () => { FAS.UI.place('place3_mount'); FAS.UI.objective('obj3_mount'); }, { always: true });
      // the water wheels of the Orontes turn behind the last ridge
      K.event({ keep: true, drawBack(c, cam) { for (const nx of [40700, 41150]) drawNoria(c, nx - cam.x, G - 150 - cam.y, 150, K.w.T * .25 * (nx > 41000 ? -1 : 1)); } });
    },

    onVillage(K, n) {
      if (n === 1) { placeSouran(K, true); FAS.UI.objective('obj3_pen'); K.after(1.4, () => K.tutorial('pen', 'tut_pen', 'use')); }
      else { placeSquare(K, true); K.after(1.8, () => FAS.Game.checkpoint(2, X.cp2)); FAS.UI.objective('obj_light'); K.after(3.2, () => FAS.Story.beat({ id: 'clinic_after', dur: 7, cam: { x: X.square + 500, y: -10, z: 1.06, k: 2 }, lines: [[.5, 't3_after'], [3.8, 't3_s2']] })); }
    },
    onOfficeDone(K) { FAS.UI.objective('obj3_tay'); K.after(.6, () => FAS.Bark.say('cheer', true)); }
  };

  /* a noria: the great wooden water wheel of Hama */
  function drawNoria(c, x, y, r, a) {
    if (x < -r - 40 || x > W + r + 40) return;
    c.save(); c.translate(x, y);
    c.fillStyle = '#3a3226'; c.fillRect(-12, -10, 24, r + 160); c.fillRect(-r - 30, r - 6, 2 * r + 60, 16);
    c.rotate(a);
    c.strokeStyle = '#5a4630'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r - 18, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#6a5438'; c.lineWidth = 4;
    for (let i = 0; i < 16; i++) { const q = i / 16 * Math.PI * 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(q) * r, Math.sin(q) * r); c.stroke(); }
    c.fillStyle = '#4a3a28'; for (let i = 0; i < 32; i++) { const q = i / 32 * Math.PI * 2; c.save(); c.rotate(q); c.fillRect(r - 4, -7, 16, 14); c.restore(); }
    c.fillStyle = '#2a2218'; c.beginPath(); c.arc(0, 0, 14, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function placeSouran(K, fresh) {
    const w = K.w, F = w.S.flags;
    K.npc('child', 9060, { face: -1, id: 'h2' });
    Ev.civ(K, 'farmer', 8700, ['civ_h1'], { id: 'h1', face: 1 });
    Ev.flag(K, 8480, 'h1', { auto: fresh, placeKey: 'place3_v1' });
    if (F.penOpen) { K.npc('miller', 9200, { id: 'miller' }); K.npc('villagerW', 8900, { id: 'h3' }); }
    FAS.Camp.officeNPCs(K, X.office + 200, F);   // V2: the volunteers waiting by the office
    w.office = { x: X.office + 137, open: true, when: () => F.penOpen };
    if (!F.officeDone && F.penOpen) FAS.UI.objective('obj_office');
  }
  function placeSquare(K, fresh) { K.npc('villager', X.square + 500, { anim: 'cheer', id: 'tq1' }); K.npc('child', X.square + 560, { face: -1, id: 'tq2' }); Ev.civ(K, 'villager', X.square + 900, ['civ_h2'], { id: 'h2' }); Ev.flag(K, X.square + 260, 'h2', { auto: fresh, vols: 'v2', placeKey: 'place3_v2' }); }
  function placeQamhana(K, fresh) { K.npc('villager', 33300, { id: 'qm1', anim: 'cheer' }); K.npc('farmer', 33380, { face: -1, id: 'qm2' }); Ev.civ(K, 'villagerW', 33700, ['civ_h3'], { id: 'h3', gift: 'olives' }); Ev.flag(K, 33120, 'h3', { auto: fresh, vols: 'v3', placeKey: 'place3_v3' }); }

  function grainBeat(K, pen, fam) {
    const w = K.w, F = w.S.flags;
    F.penOpen = true; pen.target = 1; Au.gate();
    const [adnan, miller, kid, mom] = fam;
    FAS.Story.beat({
      id: 'grain', dur: 15,
      cam: { x: X.grain - 220, y: -10, z: 1.08, k: 2 },
      lines: [[1.4, 'm3_1'], [5.6, 'm3_2'], [10.2, 'm3_3']],
      events: [
        [.6, () => fam.forEach(n => { n.anim = 'idle'; })],
        [1.2, () => { miller.walkTo = 9200; miller.walkSpeed = 60; kid.walkTo = 9060; kid.walkSpeed = 80; mom.walkTo = 8900; mom.walkSpeed = 90; }],
        [5, () => { adnan.walkTo = w.P.x + 90; adnan.walkSpeed = 100; }],
        [9.6, () => { miller.face = 1; miller.anim = 'give'; }],
        [12.6, () => { miller.anim = 'idle'; adnan.walkTo = X.office + 300; adnan.walkSpeed = 120; adnan.id = 'rec_adnan'; }, true]
      ],
      end(skipped) {
        if (skipped) { adnan.x = X.office + 300; miller.x = 9200; kid.x = 9060; mom.x = 8900; adnan.id = 'rec_adnan'; }
        w.S.olives = Math.min(C.olives.max, w.S.olives + C.events.rescueOlives); FAS.UI.hud();
        K.floatText(w.P.x, w.P.y - 140, t('picked_olives', { n: C.events.rescueOlives }), '#bfe8a0');
        FAS.UI.objective('obj_office'); K.tutorial('office3', 'tut_office3', 'use');
      }
    });
  }
  // Taybat al-Imam: the clinic moves its patients to the school while you hold the square
  function squareBeat(K) {
    const w = K.w, F = w.S.flags;
    if (F.v2Free) return;
    const doc = K.npc('villagerW', X.square + 1500, { face: -1, id: 'doctor' }), people = [];
    for (let i = 0; i < 5; i++) people.push(K.npc(i % 3 === 2 ? 'child' : i % 2 ? 'villagerW' : 'villager', X.square + 1580 + i * 50, { face: -1, id: 'tp' + i }));
    const start = () => {
      [doc].concat(people).forEach((n, i) => { n.walkTo = X.square + 1100; n.walkSpeed = 110 + i * 8; n.endAnim = 'idle'; n.hideAt = 1; });
      const waves = [
        [['guard', 'R', .4], ['shield', 'R', 1.2], ['gunner', [X.square + 820, G - 230], .9], ['guard', 'L', 2]],
        [['shield', 'L', .4], ['guard', 'R', .8], ['gunner', [X.square + 1200, G - 230], 1.3], ['shield', 'R', 2.2], ['guard', 'L', 2.8]],
        [['guard', 'R', .4], ['guard', 'L', .8], ['shield', 'R', 1.4], ['gunner', 'L', 2], ['shield', 'L', 2.6], ['guard', 'R', 3.2]]
      ];
      if (F.convoyThrough) waves.splice(1, 0, [['gunner', 'R', .4], ['shield', 'R', 1], ['guard', 'R', 1.6], ['guard', 'R', 2.2]]);
      let babaT = 0, roofDone = false;
      Ev.defend(K, 'v2', X.square - 300, X.square + 3000, waves, C.events.defend.time + 15, () => K.villageFreed(2), {
        timerKey: 'ev_hold3', arena: { showWaves: false },
        onTick(left, total) {
          if (left < total * .55) { babaT -= 1 / 60; if (babaT <= 0) { babaT = 5 + Math.random() * 3; if (!w.freeze) Ev.dropBarrel(K, U.clamp(w.P.x + (Math.random() - .5) * 600, X.square, X.square + 2800)); } }
          if (!roofDone && left < total * .75) { roofDone = true; Ev.dropIn(K, [{ kind: 'guard', dx: 380 }, { kind: 'guard', dx: -380 }].slice(0, K.count(2)), { arena: 'v2' }); }
        }
      });
    };
    FAS.Story.beat({
      id: 'clinic', dur: 12,
      cam: { x: X.square + 900, y: -20, z: 1.04, k: 2 },
      lines: [[.8, 't3_d1'], [4.6, 't3_d2'], [7.6, 'hold3_s1']],
      end() {
        const s = C.events.defend.time + 15, tm = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        FAS.UI.banner(t('hold_kick'), t('hold3_k'), t('hold_x', { t: tm }), 4200); Au.boom(0, .5);
        start();
      }
    });
    K.event({ keep: true, update() { for (const n of w.npcs) if (n.hideAt && Math.abs(n.x - n.walkTo) < 10) { n.alpha = Math.max(0, n.alpha - .05); if (n.alpha <= 0) n.gone = true; } w.npcs = w.npcs.filter(n => !n.gone); } });
  }
  function qamhanaFreed(K) {
    const w = K.w; w.S.flags.v3Free = true;
    FAS.UI.banner(t('village_freed'), t('place3_v3'), t('place3_v3_ar'), 3600); Au.checkpoint(); K.coins(w.P.x, w.P.y - 40, 160);
    FAS.Bark.say('cheer', true); placeQamhana(K, true); FAS.UI.objective('obj3_mount');
    K.after(1.6, () => FAS.Game.checkpoint(3, X.cp3));
    K.after(3.6, () => FAS.Story.beat({ id: 'qamhana', dur: 10, cam: { x: 32800, y: -10, z: 1.06, k: 2 }, lines: [[.6, 'q3_1'], [4.8, 'q3_2']] }));
  }
  function mountBeat(K) {
    const w = K.w;
    FAS.Story.beat({
      id: 'mount', dur: 14,
      update(tt) { const k = U.ease(U.clamp((tt - 2) / 9, 0, 1)); w.camOverride = { x: w.P.x - 300 + k * 1500, y: -220, z: 1, k: .8 }; },
      lines: [[1.2, 'md_1'], [5.2, 'md_2'], [9.4, 'md_3']],
      events: [[9, () => FAS.UI.place('place3_mount'), true], [13.6, () => FAS.UI.objective('obj3_mount'), true]]
    });
  }

  /* ================= BOSS 3: Nidal, the Keeper of the Mountain =================
     A big man behind a steel shield:
     - SHIELD: blows from the front are stopped. Get behind him (he turns slowly), or break his
       guard with the heavy third strike of a combo.
     - CHARGE: he lowers the shield and runs. Put a crate in his way: he hits it and is dazed.
     - GRENADES: he lobs three; their marks show on the ground. Move.
     - Below half health two snipers join from the ridge ledges. */
  World.AI.boss3 = {
    init(e) { e.chargeT = 5; e.nadeT = 7; e.turnT = 0; e.snipers = false; },
    block(e, d, front, heavy, src) {
      if (e.state === 'stun' || e.state === 'charge' || e.state === 'throw') return false;
      if (!front) return false;
      if (heavy && src && src.kind === 'player') { e.state = 'stun'; e.t = 1.0; FAS.UI.toast(t('boss3_broken'), 'good'); return false; }
      return true;
    },
    update(e, dt, K) {
      const w = K.w, cfg = e.cfg, P = w.P, X2 = World.X;
      e.t -= dt; e.cool -= dt; e.flash -= dt; e.chargeT -= dt; e.nadeT -= dt;
      if (e.state === 'wait') { e.anim = 'idle'; e.face = -1; K.physics(e, dt, false); K.animate(e, dt); return; }
      const tg = K.nearestFriend(e) || P, dx = tg.x - e.x, ad = Math.abs(dx);
      const angry = e.hp < e.mhp * cfg.snipersAt;
      if (angry && !e.snipers) {
        e.snipers = true; FAS.Talk.play(['boss3_sn']); Ev.warn(K, 'ev_sniper');
        for (const [sx, i] of [[X2.arenaL + 80, 0], [X2.arenaR - 90, 1]]) K.after(.6 + i * .8, () => { const s = K.spawn('sniper', sx, { y: G - 210, awake: true, arena: 'boss', look: 'gunner' }); s.alpha = 0; s.fadeIn = 1; });
      }
      // he turns slowly: get behind him
      const want = U.sgn(dx) || e.face;
      if (want !== e.face && (e.state === 'idle' || e.state === 'recover')) { e.turnT += dt; if (e.turnT > cfg.turn * (angry ? .75 : 1)) { e.face = want; e.turnT = 0; } } else e.turnT = 0;
      switch (e.state) {
        case 'intro': e.anim = 'shout'; e.vx = 0; break;
        case 'idle': {
          if (ad < cfg.reach + 40 && Math.abs(tg.y - e.y) < 80 && e.cool <= 0 && want === e.face) { e.state = 'windup'; e.t = cfg.windup; e.vx = 0; break; }
          if (e.chargeT <= 0 && ad > 220 && want === e.face) { e.state = 'tell'; e.t = cfg.chargeTell; e.vx = 0; Au.shout(.4); FAS.UI.toast(t('boss3_charge'), 'alert'); break; }
          if (e.nadeT <= 0) { e.state = 'throw'; e.t = .55; e.vx = 0; break; }
          e.vx = ad > cfg.reach + 20 ? want * cfg.speed : 0; e.anim = e.vx ? 'walk' : 'idle';
          if (want !== e.face) e.vx = 0;
          break;
        }
        case 'tell': e.anim = 'windup'; e.vx = 0; if (e.t <= 0) { e.state = 'charge'; e.t = 2.2; Au.swing(K.pan(e.x), true); } break;
        case 'charge': {
          e.anim = 'walk'; e.vx = e.face * cfg.chargeSpeed;
          if (Math.random() < .5) K.dust(e.x - e.face * 30, G, 1, 10);
          for (const f of K.friends()) if (Math.abs(f.x - e.x) < 60 && Math.abs(f.y - e.y) < 90 && !f.inv) { K.hurtFriend(f, cfg.dmg, e.face); if (f.kind === 'player') { f.vx = e.face * 600; f.vy = -380; } }
          const crate = w.solids.find(s => s.crate && Math.abs(s.x + 32 - (e.x + e.face * 50)) < 40 && s.y >= G - 70);
          if (crate) { K.breakCrate(crate); e.state = 'stun'; e.t = cfg.stunTime; e.vx = -e.face * 120; K.shake(.4); Au.boom(K.pan(e.x), .5); K.floatText(e.x, e.y - e.h - 30, t('boss3_dazed'), '#ffd27a'); }
          else if (e.t <= 0 || e.x <= X2.arenaL + 60 || e.x >= X2.arenaR - 40) { e.state = 'recover'; e.t = cfg.recover; e.chargeT = cfg.chargeEvery * (angry ? .8 : 1); }
          if (e.state !== 'charge' && e.state !== 'recover') e.chargeT = cfg.chargeEvery * (angry ? .8 : 1);
          break;
        }
        case 'stun': e.anim = 'hurt'; e.vx *= .9; if (e.t <= 0) { e.state = 'idle'; e.cool = .3; } break;
        case 'throw': {
          e.anim = 'shout'; e.vx = 0;
          if (e.t <= 0) {
            e.state = 'idle'; e.nadeT = cfg.grenadeEvery * (angry ? .8 : 1); Ev.warn(K, 'boss3_nade');
            for (let i = 0; i < cfg.grenades; i++) K.after(i * .35, () => Ev.dropBarrel(K, U.clamp(P.x + P.vx * .5 + (i - 1) * 130, X2.arenaL + 60, X2.arenaR - 60), { r: cfg.grenadeR, dmg: cfg.grenadeDmg, tell: 1.1, small: true }));
          }
          break;
        }
        case 'windup': e.anim = 'windup'; e.vx = 0; if (e.t <= 0) { e.state = 'swing'; e.t = .26; e.didHit = false; Au.swing(K.pan(e.x), true); } break;
        case 'swing':
          e.anim = 'swing'; e.vx = e.face * 140;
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
    idle() { }
  };
})();
