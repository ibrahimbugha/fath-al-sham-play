/* V2 stage 4: spies (GAME-DESIGN 20.4).
   A spy is caught by behaviour and words only, never by looks or origin: a spy is drawn,
   named and talks exactly like everyone else, and comes from the same villages.
   Ways to catch one: soldiers' reports (not always right), watching (he slips off with a radio),
   questioning (his answers do not match what he told you when he joined), and the traps themselves.
   Accuse a loyal volunteer and he leaves for good. Catch the spy and you choose what happens.
   While a spy is with you the game is harder: tougher enemies, ambushes, fake rescues, base attacks. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, Camp = FAS.Camp, SP = C.spies;
  const Spy = FAS.Spy = {};
  const W = C.view.w;

  const here = p => p.alive && (p.status === 'squad' || p.status === 'base');
  Spy.who = S => (S.people || []).find(p => p.spy && here(p)) || null;
  Spy.active = S => !!(S && Spy.who(S));
  // a spy is already with you or waiting among unanswered volunteers
  Spy.pending = S => !!Spy.who(S) || Object.values(S.vols || {}).flat().some(d => d.spy && d.offer === 'open');
  // called by Camp.batch: maybe one of these volunteers is a spy (never in the very first village)
  Spy.roll = function (S, vk, list, R) {
    if (!list.length || vk === 'idlib_v1' || Spy.pending(S)) return;
    if (R() < SP.chance) list[Math.floor(R() * list.length)].spy = true;
  };
  // the place a person said he came from
  Spy.placeOf = function (from) {
    const m = /^(\w+)_(?:v(\d)|story)$/.exec(from || ''); if (!m) return 'place_v1';
    const ch = FAS.Chapters[m[1]]; return ch ? ch.cpPlace[+(m[2] || 1)] : 'place_v1';
  };
  Spy.note = function (S, k, s) {
    S.intel = S.intel || [];
    S.intel.unshift({ k, s, ch: (S.liberated || []).length });
    S.intel.length = Math.min(S.intel.length, 14);
    if (FAS.Tips && Spy.who(S)) FAS.Tips.show('spy');
  };
  const pick = (arr, R) => arr[Math.floor((R || Math.random)() * arr.length)];

  /* ---------- reports from other soldiers (once per chapter you finish) ---------- */
  Spy.tick = function (S, R) {
    const spy = Spy.who(S); if (!spy) return;
    const others = (S.people || []).filter(p => here(p) && !p.spy);
    if (!others.length) return;
    const about = Math.random() < SP.reportTrue ? spy : pick(others);
    const by = pick(others.filter(p => p !== about)) || pick(others);
    const s = t('spy_rep', { by: FAS.nm(by.id), name: FAS.nm(about.id), what: t(pick(['spy_r1', 'spy_r2', 'spy_r3', 'spy_r4', 'spy_r5'])) });
    Spy.note(S, 'report', s);
    if (R) R.push({ k: '', s });
  };

  /* ---------- questioning ---------- */
  const TRADE = { press: 'press', driver: 'driver', shepherd: 'shepherd', nurse: 'nurse', smith: 'smith', baker: 'baker' };
  const WRONG_TRADE = { press: 'office', driver: 'office', shepherd: 'city', nurse: 'shop', smith: 'office', baker: 'city' };
  const VILLAGES = ['place_v1', 'place_v2', 'place_v3', 'place2_v1', 'place2_v2', 'place2_v3', 'place3_v1', 'place3_v2', 'place3_v3'];
  Spy.answers = function (S, p) {
    const R = U.rng(Camp.hash(p.id + ':' + (S.liberated || []).length) | 0);
    const home = Spy.placeOf(p.from);
    let lie = -1; if (p.spy) lie = Math.floor(R() * 3);
    // 1) where are you from?
    let place = home; if (lie === 0) { const o = VILLAGES.filter(v => v !== home); place = o[Math.floor(R() * o.length)]; }
    const a1 = t('spy_a_from', { place: t(place) });
    // 2) what did you do before all this?
    let a2; const tr = TRADE[p.trait];
    if (lie === 1) a2 = tr ? t('spy_a_job_' + WRONG_TRADE[p.trait]) : t('spy_a_job_vague');
    else a2 = tr ? t('spy_a_job_' + tr) : t(pick(['spy_a_job_farm', 'spy_a_job_school', 'spy_a_job_build'], R));
    // 3) where were you last night? (a loyal man may also keep it to himself)
    let a3; if (lie === 2) a3 = t(pick(['spy_a_night_lie1', 'spy_a_night_lie2'], R));
    else a3 = t(R() < .25 ? 'spy_a_night_private' : pick(['spy_a_night_1', 'spy_a_night_2', 'spy_a_night_3'], R));
    return [[t('spy_q_from'), a1], [t('spy_q_job'), a2], [t('spy_q_night'), a3]];
  };
  Spy.canAsk = (S, p) => p.asked !== (S.liberated || []).length;

  /* ---------- accusing ---------- */
  // returns 'wrong' or 'caught'; for a caught spy, then(opt) runs after the player decides
  Spy.accuse = function (S, pid, then) {
    const p = (S.people || []).find(q => q.id === pid); if (!p) return;
    S.stats = S.stats || {};
    if (!p.spy) {
      p.status = 'left'; p.job = null; S.stats.wrong = (S.stats.wrong || 0) + 1;
      Spy.note(S, 'bad', t('spy_wrong', { name: FAS.nm(p.id) }));
      Camp.link(S); FAS.UI.toast(t('spy_wrong', { name: FAS.nm(p.id) }), 'bad'); Au.ui('deny');
      if (then) then(null);
      return 'wrong';
    }
    p.status = 'caught'; p.job = null; S.stats.spies = (S.stats.spies || 0) + 1;
    Camp.link(S); Au.checkpoint();
    const opts = [
      { key: 'court', label: t('spy_o_court'), desc: t('spy_o_court_d'), fx: { people: 1 } },
      { key: 'trade', label: t('spy_o_trade'), desc: t('spy_o_trade_d'), fx: { mercy: 1 } },
      { key: 'turn', label: t('spy_o_turn'), desc: t('spy_o_turn_d'), fx: { iron: 1 } }
    ];
    FAS.UI.choice({ title: t('spy_caught_t', { name: FAS.nm(p.id) }), text: t('spy_caught_x', { name: FAS.nm(p.id) }), options: opts }, o => {
      Camp.choose(S, 'spy_' + p.id, o);
      if (o.key === 'trade') { S.stats.rescued = (S.stats.rescued || 0) + SP.tradeFamilies; S.prisoners = Math.max(0, (S.prisoners || 0)); }
      if (o.key === 'turn') { const B = FAS.Base.ensure(S); B.calm = 1; }
      Spy.note(S, 'good', t('spy_done_' + o.key, { name: FAS.nm(p.id), n: SP.tradeFamilies }));
      FAS.UI.toast(t('spy_done_' + o.key, { name: FAS.nm(p.id), n: SP.tradeFamilies }), 'good');
      if (FAS.Game.saveStory) FAS.Game.saveStory();
      if (then) then(o);
    });
    return 'caught';
  };

  /* ---------- in a chapter: the spy's traps and what you can see him do ---------- */
  Spy.traps = function (K, from, startX) {
    const w = K.w, S = w.S; if (S.at) return;
    const spy = Spy.who(S); if (!spy) return;
    const L = FAS.Chapters[S.chapter], END = L.END, F = S.flags;
    const id = 'spy_' + S.chapter + '_' + from;
    // one trap in each part of the chapter: road ambush, then a fake rescue, and so on
    const kind = from % 2 ? 'rescue' : 'ambush';
    const x = Math.min(END - 1400, startX + (kind === 'ambush' ? SP.ambushAt : SP.rescueAt));
    if (x > startX + 300 && !F[id + 'Free']) {
      let state = 0;
      if (kind === 'rescue') K.after(6, () => { if (state) return; FAS.Talk.play(['spy_res_1']); FAS.UI.objective('obj_spy_rescue'); });
      K.event({ keep: true, update() {
        if (state || this.done) return;
        if (w.P.x < x || w.arena || FAS.Scene.active() || w.freeze || FAS.Game.state !== 'play') return;
        state = 1; this.done = true; this.keep = false;
        spring(K, id, kind);
      } });
    }
    // watching: a spy in your squad slips away with a radio, once a chapter (if you are looking)
    if (spy.status === 'squad' && Math.random() < SP.slipChance) {
      K.after(SP.slipAfter[0] + Math.random() * (SP.slipAfter[1] - SP.slipAfter[0]), () => {
        const a = w.allies.find(q => q.id === spy.id && q.state !== 'lost' && q.state !== 'gone');
        if (!a || w.arena || FAS.Game.state !== 'play') return;
        a.radioT = 4; K.floatText(a.x, a.y - 130, t('spy_radio_fx'), '#d8d0b0');
        const s = t('spy_watch', { name: FAS.nm(spy.id) });
        Spy.note(S, 'watch', s); FAS.UI.toast(s, 'info');
      });
    }
  };
  function spring(K, id, kind) {
    const w = K.w, S = w.S, L = FAS.Chapters[S.chapter];
    const l = Math.max(40, w.P.x - 520), r = Math.min(L.END - 40, w.P.x + 560);
    const waves = SP[kind === 'ambush' ? 'ambushWaves' : 'rescueWaves'];
    const go = () => K.startArena(id, l, r, waves, () => {
      S.flags[id + 'Free'] = true;
      const s = t(kind === 'ambush' ? 'spy_after_amb' : 'spy_after_res');
      Spy.note(S, 'trap', s); FAS.UI.toast(s, 'info'); FAS.UI.objective(null);
      Au.setIntensity(0);
    }, { showWaves: false });
    FAS.Story.beat({
      id: id, dur: 3.4,
      cam: { x: w.P.x - W * .5, y: -40, z: 1.08, k: 2.2 },
      lines: [[.2, kind === 'ambush' ? 'spy_amb_1' : 'spy_res_2']],
      start() { Au.setIntensity(1); K.shake(6); },
      end() { go(); }
    });
  }
})();
