/* V2 stage 7: victory (GAME-DESIGN 20.7).
   - Victory.mark(S): remember where the chapter started, so the screen can show what this chapter did.
   - Victory.scene(...): extra moments for the ending scene: your flag over the gate, people
     celebrating, and the ruins being rebuilt as the camera passes over them.
   - UI.victory: stats, honoured soldiers, the fallen, freed prisoners, rewards and what is unlocked. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, Camp = FAS.Camp, V = C.victory;
  const Victory = FAS.Victory = {};
  const G = C.view.ground, W = C.view.w;

  Victory.mark = function (S) {
    S.stats = S.stats || {};
    const kos = {}; (S.people || []).forEach(p => { kos[p.id] = p.kos || 0; });
    S.chStart = { stats: JSON.parse(JSON.stringify(S.stats)), kos, funds: S.funds };
  };
  const delta = (S, k) => ((S.stats && S.stats[k]) || 0) - ((S.chStart && S.chStart.stats[k]) || 0);

  // what this chapter did; also frees the prisoners from the army's prison in the province
  Victory.collect = function (S, L, reward) {
    const n = V.prisoners[L.id] || 0;
    S.stats.prisonersFreed = (S.stats.prisonersFreed || 0) + n;
    const start = (S.chStart && S.chStart.kos) || {};
    const ppl = S.people || [];
    const honoured = ppl.filter(p => p.alive && p.status === 'squad').map(p => ({ p, k: (p.kos || 0) - (start[p.id] || 0) }))
      .sort((a, b) => b.k - a.k || b.p.lvl - a.p.lvl).slice(0, 3);
    const fallen = ppl.filter(p => !p.alive && p.fellIn === L.id);
    const prov = (FAS.UI.PROV || []).find(p => p.id === L.id);
    const lib = new Set(S.liberated);
    const unlocked = prov ? prov.adj.filter(a => !lib.has(a)).map(a => FAS.UI.PROV.find(q => q.id === a).name) : [];
    return {
      time: Math.round(delta(S, 'time') / 60), kos: delta(S, 'kos'), villages: L.villages.length + 1, flags: delta(S, 'flags'),
      volunteers: delta(S, 'volunteers'), rescued: delta(S, 'rescued'), prisoners: n, met: delta(S, 'met'), spies: delta(S, 'spies'), carried: delta(S, 'carried'),
      place: prov ? prov.name : t(L.nameKey), honoured, fallen, reward, unlocked, bp: S.lastBp || null, squadMax: Camp.squadMax(S)
    };
  };

  /* ---------- the ending scene: flag, celebration, rebuilding ---------- */
  Victory.scene = function (w, X) {
    const S = w.S, K = FAS.World.K;
    // your flag over the open gate
    const flagEv = K.event({ keep: true, raise: 0, drawBack(c, cam) { const px = X.gate + 150 - cam.x, py = G - cam.y; if (px < -200 || px > W + 300) return; Camp.drawFlagPole(c, px, py, 330, w.T, this.raise, S.profile && S.profile.flag); } });
    // the ruins the camera will pass over on its way back
    const ruins = w.props.filter(p => /^ruin/.test(p.name) && p.x > X.gate - V.rebuildSpan && p.x < X.gate + 200).sort((a, b) => b.x - a.x);
    const near = ruins.slice(0, 8), panTo = near.length ? Math.max(0, X.gate - 760 - (near[near.length - 1].x - 300)) : 0;
    const fx = [];
    K.event({ keep: true, draw(c, cam) {
      for (const f of fx) {
        if (f.t > 1.6) continue; const px = f.x - cam.x, gy = G - cam.y, k = 1 - f.t / 1.6;
        c.save(); c.globalAlpha = k * .8; c.strokeStyle = '#d8c49a'; c.lineWidth = 3;
        for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(px + i * 50, gy); c.lineTo(px + i * 50, gy - 190 * (1 - k * .3)); c.stroke(); }
        for (let j = 1; j < 4; j++) { c.beginPath(); c.moveTo(px - 10, gy - j * 52); c.lineTo(px + 170, gy - j * 52); c.stroke(); }
        c.restore();
      }
    }, update(dt) { for (const f of fx) f.t += dt; } });
    const rebuild = p => {
      p.name = 'house' + (Math.abs(Math.round(p.x / 97)) % 4); p.s = p.s || 1;
      fx.push({ x: p.x, t: 0 }); K.dust(p.x + 120, G, 10); K.sparks(p.x + 120, G - 120, 10, [255, 230, 170], 160); Au.pickup && Au.pickup();
    };
    // petals in the Thawra flag's colours and people dancing
    const cols = Camp.FLAG_COLS.concat(Camp.STAR_COL);
    const petals = () => { for (let i = 0; i < 26; i++) K.part({ k: 'debris', g: 60, x: X.gate - 900 + Math.random() * 1200, y: w.cam.y + 40 - Math.random() * 120, vx: (Math.random() - .5) * 60, vy: 30 + Math.random() * 50, l: 7, ml: 7, s: 7 + Math.random() * 5, col: cols[i % cols.length], rot: Math.random() * 6, vr: (Math.random() - .5) * 6 }); };
    return {
      events: [
        [1.4, () => { flagEv.raise = .01; }],
        [3.0, petals], [6.0, petals],
        [12.4, () => FAS.UI.banner(t('vic_rebuild_k'), t(FAS.World.chapter().nameKey), t('vic_rebuild_t'), 4200)],
        // each ruin is rebuilt about when the camera passes it
        ...near.map(p => [12 + 6 * U.clamp((X.gate - 760 - p.x + 200) / (panTo || 1), 0, 1) * .85, () => rebuild(p)])
      ],
      update(tt, dt) {
        if (flagEv.raise > 0) flagEv.raise = Math.min(1, flagEv.raise + dt * .4);
        if (tt > 12 && tt < 18.5) { const k = U.ease(U.clamp((tt - 12) / 6, 0, 1)); w.camOverride = { x: X.gate - 760 - k * panTo, y: -60, z: 1, k: 1.4 }; }
      },
      rebuildAll() { ruins.forEach(p => { if (/^ruin/.test(p.name)) rebuild(p); }); }
    };
  };

  /* ---------- the victory screen ---------- */
  const UI = FAS.UI, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  UI.victory = function (S, L, r, onNext) {
    const stat = (k, v) => '<div class="vstat"><b>' + v + '</b><span>' + t('vic_' + k) + '</span></div>';
    const hon = r.honoured.map(h => '<div class="hon"><canvas data-por="' + h.p.id + '"></canvas><b>' + esc(FAS.nm(h.p.id)) + '</b><small>' + t('vic_hon_line', { k: h.k, n: h.p.lvl }) + '</small></div>').join('');
    const s = UI.show('<div class="card vcard" style="width:min(920px,95%)"><span class="kick">' + t('vic_kick') + '</span><h2>' + esc(t('vic_title', { place: r.place })) + '</h2><p class="muted">' + esc(t('vic_sub', { faction: (S.profile && S.profile.faction) || '' })) + '</p>'
      + '<div class="vstats">' + stat('time', r.time + ' ' + t('vic_min')) + stat('kos', r.kos) + stat('flags', r.flags) + stat('volunteers', r.volunteers) + stat('rescued', r.rescued) + stat('prisoners', r.prisoners) + stat('met', r.met) + (r.spies ? stat('spies', r.spies) : '') + '</div>'
      + (hon ? '<h4>' + t('vic_honoured') + '</h4><div class="hons">' + hon + '</div>' : '')
      + (r.fallen.length ? '<h4>' + t('vic_fallen') + '</h4><p class="fallen">' + r.fallen.map(p => esc(FAS.nm(p.id))).join(' · ') + '</p>' : (r.carried ? '' : '<p class="muted small">' + t('vic_none_fell') + '</p>'))
      + '<h4>' + t('vic_rewards') + '</h4><ul class="report">'
      + '<li class="good">' + t('vic_r_lira', { n: r.reward }) + '</li>'
      + (r.prisoners ? '<li class="good">' + t('vic_r_prison', { n: r.prisoners }) + '</li>' : '')
      + (r.bp ? '<li class="good">' + t('bp_found', { w: t('gun_' + r.bp) }) + '</li>' : '')
      + '<li>' + t('vic_r_squad', { n: r.squadMax }) + '</li>'
      + (r.unlocked.length ? '<li>' + t('vic_r_map', { list: r.unlocked.join(', ') }) + '</li>' : '')
      + (L.id === 'idlib' ? '<li class="good">' + t('vic_r_base_new') + '</li>' : FAS.Base.open(S) ? '<li>' + t('vic_r_base') + '</li>' : '')
      + '</ul><button class="btn primary nav" data-a="next">' + t('vic_next') + '</button></div>', { cls: 'dim' });
    s.querySelectorAll('canvas[data-por]').forEach(c => { const p = FAS.Rig.portrait(c.dataset.por, 96, 112); c.replaceWith(p); p.style.width = '96px'; p.style.height = '112px'; p.style.borderRadius = '10px'; });
    UI.bind(s, { next: onNext });
  };
})();
