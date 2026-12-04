/* V2 stage 6: real content that makes each chapter 25 to 30 minutes, and harder after the first village.
   - Rescues: the regime's army holds families in a guarded house by the road. Beat the guards,
     open the door, the families walk home (they count for the chapter's victory), and one of them
     may ask to join you. Two per chapter (config.js: side).
   - Counterattack: after the second village is freed, the army comes back to take it. Hold it.
   Placed from config numbers; each one waits until no other fight or scene is running. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio;
  const G = C.view.ground, W = C.view.w;
  const Side = FAS.Side = {};

  // wait for a quiet moment (no fight, no scene, game running), then run fn once
  function whenFree(K, test, fn, delay) {
    let wait = delay || 0;
    K.event({ keep: true, update(dt) {
      if (this.done) return;
      const w = K.w; wait -= dt;
      if (wait > 0 || w.arena || FAS.Scene.active() || w.freeze || FAS.Game.state !== 'play' || (test && !test())) return;
      this.done = true; this.keep = false; fn();
    } });
  }

  Side.build = function (K, from, startX) {
    const w = K.w, S = w.S, F = S.flags, L = FAS.Chapters[S.at || S.chapter];
    if (!L || L.isBase) return;
    (C.side.rescues[L.id] || []).forEach((r, i) => { if (r.at > startX + 400 && !F['res_' + L.id + i]) rescue(K, L, r, i); });
    // the counterattack after village 2, if it was not beaten before this checkpoint
    if (F.v2Free && !F.counterFree && from === 2) whenFree(K, null, () => Side.counter(K), 5);
  };
  // called when village n is freed during play
  Side.onVillage = function (K, n) {
    const F = K.w.S.flags;
    if (n === 2 && !F.counterFree) whenFree(K, null, () => Side.counter(K), C.side.counterDelay);
  };

  /* ---------- the army comes back for the second village ---------- */
  Side.counter = function (K) {
    const w = K.w, S = w.S, F = S.flags, L = FAS.Chapters[S.chapter];
    if (F.counterFree || w.arena) return;
    FAS.UI.warn(t('side_counter_warn')); FAS.UI.toast(t('side_counter_sub'), 'alert');
    FAS.Talk.play(['side_counter_1']); FAS.Tips.show('counter');
    FAS.UI.objective('obj_side_counter');
    FAS.UI.banner(t('obj_side_counter'), t('counter_k'), t('counter_x'), 3800);
    const l = Math.max(40, w.P.x - 640), r = Math.min(L.END - 300, w.P.x + 640);
    K.startArena('counter', l, r, C.side.counterWaves, () => {
      F.counterFree = true; S.funds += C.side.counterReward;
      FAS.UI.banner(t('side_counter_done_k'), t(L.villages[1]), t('reward', { n: C.side.counterReward }));
      Au.checkpoint(); Au.setIntensity(0); if (FAS.Bark) FAS.Bark.say('cheer');
      FAS.UI.objective(L.cpObj[2] && typeof L.cpObj[2] !== 'function' ? L.cpObj[2] : null);
    }, { showWaves: true });
  };

  /* ---------- a guarded house with families inside ---------- */
  function rescue(K, L, r, i) {
    const w = K.w, S = w.S, F = S.flags, key = 'res_' + L.id + i, x = r.at;
    K.prop('house0', x - 110);
    // the guards step out when you come close and no other fight is running (so they never join a village fight)
    let guards = null;
    whenFree(K, () => w.P.x > x - 950 && w.P.x < x + 600, () => { if (F[key]) return; guards = r.guards.map(([kind, dx]) => { const e = K.spawn(kind, x + dx, { face: dx > 0 ? -1 : 1, site: key }); e.alpha = 0; e.fadeIn = 1; return e; }); });
    const clear = () => !!guards && !guards.some(e => !e.dead);
    let open = 0;
    // the barred door and window, and a sign the army hung on it
    K.event({ keep: true, drawBack(c, cam) {
      const px = x - cam.x, gy = G - cam.y; if (px < -300 || px > W + 300) return;
      c.save();
      c.fillStyle = '#2a2622'; c.fillRect(px - 26, gy - 92, 52, 92);
      c.fillStyle = open ? '#5a4632' : '#3a3632'; c.fillRect(px - 22 - open * 18, gy - 88, 44, 88);
      if (!open) { c.strokeStyle = '#8a8f96'; c.lineWidth = 4; for (let k = -16; k <= 16; k += 8) { c.beginPath(); c.moveTo(px + k, gy - 86); c.lineTo(px + k, gy - 2); c.stroke(); } c.fillStyle = '#c9a860'; c.fillRect(px + 8, gy - 52, 12, 10); }
      c.fillStyle = '#1e1c1a'; c.fillRect(px + 46, gy - 120, 34, 26); c.strokeStyle = '#8a8f96'; c.lineWidth = 3; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(px + 50 + k * 9, gy - 120); c.lineTo(px + 50 + k * 9, gy - 94); c.stroke(); }
      c.restore();
    } });
    K.trig(x - 1200, () => { if (F[key]) return; FAS.Talk.play(['side_res_r']); FAS.UI.objective('obj_side_rescue'); FAS.Tips.show('rescue'); });
    K.use({ x, r: 80, key: 'use_free', when: () => !F[key] && clear(), fn() {
      F[key] = true; open = 1; Au.gate && Au.gate();
      S.stats = S.stats || {}; S.stats.rescued = (S.stats.rescued || 0) + r.families;
      FAS.UI.banner(t('side_res_k'), t('side_res_t', { n: r.families }), t('side_res_x'), 4200);
      FAS.Talk.play([r.line || 'side_res_1']);
      const looks = ['villagerW', 'child', 'villager', 'villagerW', 'child', 'villager'];
      for (let k = 0; k < r.families * 2; k++) {
        const n = K.npc(looks[k % looks.length], x + 4 + k * 6, { face: -1, id: key + '_' + k });
        n.walkTo = x - 260 - k * 46; n.walkSpeed = 70 + k * 6; n.endAnim = k % 3 === 1 ? 'cheer' : 'idle';
      }
      if (FAS.Bark) K.after(2, () => FAS.Bark.say('cheer'));
      FAS.UI.objective(null);
      // someone from these families asks to stand with you
      if (r.volunteer) K.after(5.5, () => FAS.Game.villageVolunteers('r' + i, L.cpPlace[r.from || 1], 1));
    } });
  }
})();
