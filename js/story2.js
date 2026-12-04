/* V2 story layer: your flag going up over freed villages, quiet civilian moments you can stop
   and listen to, story choices (the game waits for you), and how your choices colour each ending.
   Every character is made up. No real person appears or speaks. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, Ev = FAS.Events, Camp = FAS.Camp;
  const W = C.view.w, G = C.view.ground;
  const V2 = FAS.V2 = {};

  /* ================= your flag on a pole ================= */
  // id: a flag name kept in S.flags (flag_<id>). If it is not up yet, the pole stands bare.
  Ev.flag = function (K, x, id, o) {
    o = o || {};
    const F = K.w.S.flags, key = 'flag_' + id;
    const ev = K.event({
      keep: true, raise: F[key] ? 1 : 0, target: F[key] ? 1 : 0,
      update(dt) { this.raise += U.clamp(this.target - this.raise, -dt * .35, dt * .35); },
      drawBack(c, cam) {
        const px = x - cam.x, py = G - cam.y; if (px < -200 || px > W + 300) return;
        Camp.drawFlagPole(c, px, py, 260, K.w.T, this.raise > .02 ? this.raise : 0, K.w.S.profile && K.w.S.profile.flag);
      }
    });
    ev.up = function (quiet) {
      if (F[key]) return; F[key] = true; ev.target = 1;
      const S = K.w.S; S.stats = S.stats || {}; S.stats.flags = (S.stats.flags || 0) + 1;
      if (!quiet) { Au.gate(); FAS.UI.toast(t('flag_raised', { place: t(o.placeKey || 'place_v1') }), 'good'); }
      // people from this village step forward to volunteer (V2)
      if (!quiet && o.vols) K.after(2.6, () => FAS.Game.villageVolunteers(o.vols, o.placeKey));
    };
    // auto: raise it now with a toast (the village was just freed). wait: leave it for a scene.
    // otherwise the village was freed earlier, so the flag is simply up.
    if (!F[key]) { if (o.auto) K.after(o.delay || 2.4, () => ev.up()); else if (!o.wait) { ev.up(true); ev.raise = 1; } }
    return ev;
  };

  // the first flag of your faction: a short scene in the first freed village of Idlib
  V2.founding = function (K, x, flagEv, placeKey) {
    const w = K.w, S = w.S;
    const elder = K.npc('villagerW', x - 120, { face: 1, id: 'elder' });
    const kid = K.npc('child', x - 170, { face: 1, id: 'fkid' });
    FAS.Story.beat({
      id: 'founding', dur: 15.5,
      cam: { x: x - W * .5, y: -60, z: 1.04, k: 1.6 },
      lines: [[.8, 'flag_n1'], [5.2, 'flag_c1'], [8.8, 'flag_p1'], [12.6, 'flag_s1']],
      events: [
        [.4, () => { w.P.autoWalk = U.sgn(x + 90 - w.P.x); }],
        [2.4, () => { flagEv.up(true); Au.swell && Au.swell(5); }],
        [7.8, () => { kid.anim = 'cheer'; }],
        [10.4, () => FAS.UI.banner(t('faction_founded_k'), S.profile.faction, t('faction_founded', { place: t(placeKey) }), 5200), true],
        [13.6, () => { kid.anim = 'idle'; }]
      ],
      update(tt) { if (w.P.autoWalk && Math.abs(w.P.x - (x + 90)) < 14) { w.P.autoWalk = 0; w.P.face = -1; } },
      end(skipped) { flagEv.up(true); if (skipped) FAS.UI.banner(t('faction_founded_k'), S.profile.faction, t('faction_founded', { place: t(placeKey) }), 4200); }
    });
  };

  /* ================= quiet civilian moments ================= */
  // a villager you can stop and listen to. Never pauses the game. Some give a small gift.
  Ev.civ = function (K, look, x, lines, o) {
    o = o || {};
    const w = K.w, F = w.S.flags, key = 'civ_' + o.id;
    const n = K.npc(look, x, { face: o.face || -1, id: o.id, anim: o.anim || 'idle' });
    if (F[key]) return n;
    n.talkMark = true;
    K.use({
      x, r: 70, key: 'use_talk',
      fn() {
        F[key] = true; n.talkMark = false; n.face = U.sgn(w.P.x - n.x) || -1; w.P.face = -n.face;
        const S = w.S; S.stats = S.stats || {}; S.stats.met = (S.stats.met || 0) + 1;
        FAS.Talk.play(lines, () => { if (o.after) o.after(n, K); });
        if (o.gift === 'water') K.after(1.2, () => { w.P.hp = Math.min(w.P.mhp, w.P.hp + 2); K.floatText(w.P.x, w.P.y - 140, t('civ_water'), '#9fe0ff'); Au.pickup(); FAS.UI.hud(); });
        if (o.gift === 'olives') K.after(1.6, () => { S.olives = Math.min(C.olives.max, S.olives + 2); K.floatText(w.P.x, w.P.y - 140, t('picked_olives', { n: 2 }), '#bfe8a0'); Au.pickup(); FAS.UI.hud(); });
      }
    });
    return n;
  };

  /* ================= story choices ================= */
  // def: { id, title, text, options: [{ key, label, desc, fx, line, run(K) }] }, done(opt)
  V2.ask = function (K, def, done) {
    const S = K.w.S, G0 = FAS.Game;
    S.story = S.story || Camp.newStory();
    if (S.story.choices[def.id]) { const k = S.story.choices[def.id]; if (done) done(def.options.find(o => o.key === k) || def.options[0]); return; }
    G0.setState('choice'); FAS.UI.prompt(null); FAS.UI.context(null);
    FAS.UI.choice({ title: t(def.title), text: t(def.text), options: def.options.map(o => ({ key: o.key, label: t(o.label), desc: t(o.desc), fx: o.fx, src: o })) }, pick => {
      Camp.choose(S, def.id, pick);
      FAS.UI.hide(); G0.setState('play'); FAS.Input.clear();
      FAS.Game.saveStory();
      const o = pick.src;
      FAS.UI.toast(t('choice_made', { trait: t('trait_' + Object.keys(o.fx)[0]) }), 'good');
      if (o.run) o.run(K);
      if (o.line) FAS.Talk.play([o.line]);
      if (done) done(o);
    });
  };

  // Idlib, the first village: a young conscript drops his baton and kneels
  V2.conscript = function (K, x, then) {
    const w = K.w;
    if (w.S.story && w.S.story.choices.conscript) { if (then) then(); return; }
    const c = K.npc('guard', x, { face: -1, anim: 'kneel', id: 'conscript' });
    c.weaponOverride = null;
    FAS.Story.beat({
      id: 'conscript', dur: 9.4,
      cam: { x: x - W * .55, y: -10, z: 1.08, k: 2 },
      walkTo: x - 110, face: 1,
      lines: [[.8, 'cons_1'], [5.6, 'cons_2']],
      end() {
        V2.ask(K, {
          id: 'conscript', title: 'ch_cons_t', text: 'ch_cons_x',
          options: [
            { key: 'home', label: 'ch_cons_a', desc: 'ch_cons_ad', fx: { mercy: 1 }, line: 'cons_go', run() { c.walkTo = x - 1400; c.walkSpeed = 120; c.anim = 'walk'; c.face = -1; c.hideAt = 1; } },
            { key: 'village', label: 'ch_cons_b', desc: 'ch_cons_bd', fx: { people: 1 }, line: 'cons_vil', run() { c.anim = 'idle'; c.walkTo = x + 500; c.walkSpeed = 80; } },
            { key: 'prisoner', label: 'ch_cons_c', desc: 'ch_cons_cd', fx: { iron: 1 }, line: 'cons_hold', run() { const S = w.S; S.prisoners = (S.prisoners || 0) + 1; c.anim = 'idle'; } }
          ]
        }, () => { if (then) K.after(2.6, then); });
      }
    });
    K.event({ keep: true, update() { if (c.hideAt && Math.abs(c.x - c.walkTo) < 20) { c.alpha = Math.max(0, c.alpha - .03); if (c.alpha <= 0) { c.gone = true; w.npcs = w.npcs.filter(n => !n.gone); this.done = true; this.keep = false; } } } });
  };

  // Aleppo, the souq: a store of flour the army left under the old khan
  V2.flour = function (K) {
    FAS.Story.beat({
      id: 'flour', dur: 6.6,
      lines: [[.6, 'flour_1'], [3.8, 'flour_2']],
      end() {
        V2.ask(K, {
          id: 'flour', title: 'ch_flour_t', text: 'ch_flour_x',
          options: [
            { key: 'city', label: 'ch_flour_a', desc: 'ch_flour_ad', fx: { people: 1 }, line: 'flour_city', run(K2) { const S = K2.w.S; S.olives = Math.min(C.olives.max, S.olives + 2); FAS.UI.hud(); } },
            { key: 'all', label: 'ch_flour_b', desc: 'ch_flour_bd', fx: { mercy: 1 }, line: 'flour_all' },
            { key: 'army', label: 'ch_flour_c', desc: 'ch_flour_cd', fx: { iron: 1 }, line: 'flour_army', run(K2) { K2.w.S.funds += 250; FAS.UI.hud(true); } }
          ]
        });
      }
    });
  };

  // Hama, after the mountain: what happens to the beaten commander (runs before the history card)
  V2.nidal = function (K, done) {
    V2.ask(K, {
      id: 'nidal', title: 'ch_nidal_t', text: 'ch_nidal_x',
      options: [
        { key: 'trial', label: 'ch_nidal_a', desc: 'ch_nidal_ad', fx: { people: 1 } },
        { key: 'swap', label: 'ch_nidal_b', desc: 'ch_nidal_bd', fx: { mercy: 1 }, run(K2) { const S = K2.w.S; S.stats = S.stats || {}; S.stats.families = (S.stats.families || 0) + 3; } },
        { key: 'base', label: 'ch_nidal_c', desc: 'ch_nidal_cd', fx: { iron: 1 }, run(K2) { const S = K2.w.S; S.prisoners = (S.prisoners || 0) + 1; } }
      ]
    }, () => done());
  };

  // a line that colours each chapter ending by the way your Thawra leans
  V2.leanLine = function (S) {
    const s = S.story; if (!s || !Object.keys(s.choices).length) return null;
    return 'lean_' + Camp.lean(S);
  };
})();

// Hama asks what happens to its beaten commander, before the history card
if (FAS.Chapters && FAS.Chapters.hama) FAS.Chapters.hama.afterEnd = (K, done) => FAS.V2.nidal(K, done);
