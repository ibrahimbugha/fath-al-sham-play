/* V2 stage 3: the Idlib base (GAME-DESIGN 20.5).
   - FAS.Base: buildings, jobs, work done once per chapter you finish, attacks on the base.
   - FAS.Chapters.base: the base as a short walkable side view (isBase, so it is not a chapter).
   - UI.base: the management screen. UI.baseReport: what happened while you were away.
   People at the base (status 'base') get a job: a building or 'guard'. The squad fights with you. */
window.FAS = window.FAS || {};
FAS.Chapters = FAS.Chapters || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, Camp = FAS.Camp;
  const B = C.base, W = C.view.w, G = C.view.ground;
  const Base = FAS.Base = {};
  Base.IDS = ['smith', 'hospital', 'training', 'bakery', 'garage'];
  Base.JOBS = [null, 'guard'].concat(Base.IDS);

  Base.ensure = function (S) {
    if (!S.base) S.base = { built: { smith: true, hospital: true, training: true, bakery: true, garage: false }, threat: false, attacks: 0, held: 0, report: null, visited: false };
    return S.base;
  };
  Base.open = S => (S.liberated || []).includes('idlib');
  Base.workers = (S, id) => (S.people || []).filter(p => p.alive && p.status === 'base' && p.job === id && !p.wounded);
  Base.free = (S, id) => id === null || id === 'guard' ? Infinity : (Base.ensure(S).built[id] ? B.buildings[id].slots - Base.workers(S, id).length : 0);
  // set a job (null = rest); the building must be built and have room
  Base.assign = function (S, pid, job) {
    const p = S.people.find(q => q.id === pid); if (!p || !p.alive || p.status !== 'base') return false;
    if (job && job !== 'guard' && (!Base.ensure(S).built[job] || Base.workers(S, job).filter(q => q.id !== pid).length >= B.buildings[job].slots)) return false;
    p.job = job; return true;
  };
  // the next job a person can take, going one way through the list (for the ◀ ▶ control)
  Base.cycle = function (S, pid, d) {
    const p = S.people.find(q => q.id === pid); if (!p) return;
    let i = Base.JOBS.indexOf(p.job || null);
    for (let k = 0; k < Base.JOBS.length; k++) { i = (i + d + Base.JOBS.length) % Base.JOBS.length; if (Base.assign(S, pid, Base.JOBS[i])) return Base.JOBS[i]; }
  };
  const mult = (p, id) => (B.buildings[id] && B.buildings[id].trait && p.trait === B.buildings[id].trait) ? B.traitMult : 1;
  Base.guardPower = function (S) {
    const g = B.guard;
    return Base.workers(S, 'guard').reduce((n, p) => n + (p.raw ? g.raw : g.vet + (p.lvl - 1) * g.perLvl) + (p.trait === 'shepherd' ? g.shepherd : 0), 0);
  };
  Base.attackPower = S => B.attackPower[Math.min(B.attackPower.length - 1, (S.liberated || []).length)] + (FAS.Spy && FAS.Spy.active(S) ? C.spies.basePower : 0);
  Base.train = function (p) {
    const L = C.soldiers.xpLevels; if (p.lvl >= L.length - 1) return false;
    p.lvl++; p.xp = Math.max(p.xp || 0, L[p.lvl - 1]);
    if (!(p.raw && Camp.levelUp(p))) { p.mhp += C.soldiers.hpPerLevel; p.hp = p.mhp; }
    return true;
  };
  // an attack resolved without you: guards against the attack's strength
  Base.resolve = function (S, R) {
    const st = Base.ensure(S), pow = Base.attackPower(S), def = Base.guardPower(S);
    st.attacks++; st.threat = false;
    if (def >= pow) {
      st.held++; Base.workers(S, 'guard').forEach(p => Base.train(p));
      R.push({ k: 'good', s: t('base_r_held', { d: def, a: pow }) });
      if (FAS.Spy && FAS.Spy.active(S)) R.push({ k: '', s: t('base_r_knew') });
      return true;
    }
    const loss = Math.min(B.lossMax, Math.round(S.funds * B.lossShare / 10) * 10);
    S.funds -= loss;
    const pool = (S.people || []).filter(p => p.alive && p.status === 'base');
    const hurt = pool[Math.floor(Math.random() * pool.length)];
    if (hurt) hurt.wounded = true;
    R.push({ k: 'bad', s: t('base_r_fell', { d: def, a: pow, n: loss }) + (hurt ? ' ' + t('base_r_hurt', { name: FAS.nm(hurt.id) }) : '') });
    if (FAS.Spy && FAS.Spy.active(S)) { R.push({ k: '', s: t('base_r_knew') }); FAS.Spy.note(S, 'trap', t('base_r_knew')); }
    return false;
  };
  // once per chapter finished: work, healing, training, then maybe an attack
  Base.tick = function (S) {
    if (!Base.open(S)) return null;
    const st = Base.ensure(S), R = [];
    let lira = 0, ammo = 0, olives = 0;
    // a warned attack you did not go and fight comes in now
    if (st.threat) Base.resolve(S, R);
    // the hospital heals first, so the healed can work next time
    const hosp = Base.workers(S, 'hospital');
    const wounded = (S.people || []).filter(p => p.alive && p.wounded);
    if (wounded.length && hosp.length) { const n = hosp.reduce((a, p) => a + mult(p, 'hospital'), 0); wounded.slice(0, n * 2).forEach(p => { p.wounded = false; p.hp = p.mhp; }); R.push({ k: 'good', s: t('base_r_healed', { n: Math.min(wounded.length, n * 2) }) }); }
    olives = hosp.reduce((a, p) => a + B.hospitalOlives * mult(p, 'hospital'), 0);
    lira += Base.workers(S, 'bakery').reduce((a, p) => a + B.bakeryLira * mult(p, 'bakery'), 0);
    if (st.built.garage) lira += Base.workers(S, 'garage').reduce((a, p) => a + B.garageLira * mult(p, 'garage'), 0);
    ammo = Base.workers(S, 'smith').reduce((a, p) => a + B.smithAmmo * mult(p, 'smith'), 0);
    const trained = Base.workers(S, 'training').filter(p => Base.train(p));
    if (lira) { S.funds += lira; R.push({ k: 'good', s: t('base_r_lira', { n: lira }) }); }
    if (ammo && S.hasPistol) { const max = FAS.Arms.maxAmmo(S), got = Math.min(ammo, Math.max(0, max - S.ammo)); S.ammo += got; R.push({ k: 'good', s: t('base_r_ammo', { n: got }) }); }
    if (olives) { const got = Math.min(olives, C.olives.max - S.olives); S.olives += Math.max(0, got); if (got > 0) R.push({ k: 'good', s: t('base_r_olives', { n: got }) }); }
    if (trained.length) R.push({ k: 'good', s: t('base_r_trained', { list: trained.map(p => FAS.nm(p.id)).join(', ') }) });
    // the regime's army comes for the base
    if (FAS.Spy) FAS.Spy.tick(S, R);
    const done = (S.liberated || []).length, spy = FAS.Spy && FAS.Spy.active(S);
    let ch = spy ? 1 : B.attackChance[Math.min(B.attackChance.length - 1, done)];
    // a base that was only just set up gets one quiet round
    st.ticks = (st.ticks || 0) + 1; if (st.ticks === 1) ch = 0;
    if (st.calm) { st.calm = 0; ch = 0; R.push({ k: 'good', s: t('base_r_calm') }); }
    if (Math.random() < ch) {
      if (Math.random() < B.liveShare) { st.threat = true; R.push({ k: 'bad', s: t('base_r_warn') }); }
      else Base.resolve(S, R);
    }
    if (!R.length) R.push({ k: '', s: t('base_r_quiet') });
    st.report = R;
    return R;
  };

  /* ================= the base as a place you walk through ================= */
  const BX = { start: 260, exit: 120, smith: 620, hospital: 1120, training: 1640, bakery: 2160, garage: 2700, wall: 3250 };
  const L = FAS.Chapters.base = {
    id: 'base', isBase: true, num: 0, nameKey: 'base_name', arKey: 'base_name_ar', mapId: 'idlib',
    X: Object.assign({ gate: -5000, arenaL: -5000, arenaR: -4000 }, BX), END: 3700,
    cpX: [BX.start], cpPlace: ['base_name'], cpObj: [S => Base.ensure(S).threat ? 'obj_base_def' : 'obj_base'],
    villages: [], zones: [[0, 'town']], dawn: [{ x: 0, t: .9 }], tiers: [[0, 2]], radios: [BX.smith], canFallFrom: 9,
    build(K) {
      const w = K.w, S = w.S, st = Base.ensure(S);
      K.prop('gate', -150); K.prop('lamp', 380);
      const sign = (x, key, y) => K.event({ keep: true, drawTop(c, cam) {
        const px = x - cam.x, py = (y || G - 250) - cam.y; if (px < -200 || px > W + 200) return;
        c.save(); c.font = '600 18px ' + getComputedStyle(document.body).getPropertyValue('--display'); const s = t(key), tw = c.measureText(s).width + 24;
        c.fillStyle = 'rgba(20,24,22,.82)'; c.fillRect(px - tw / 2, py - 18, tw, 30); c.strokeStyle = 'rgba(243,201,107,.6)'; c.strokeRect(px - tw / 2, py - 18, tw, 30);
        c.fillStyle = '#f3e6c4'; c.textAlign = 'center'; c.fillText(s, px, py + 4); c.restore();
      } });
      const bld = (id, prop, dx) => {
        const x = BX[id];
        if (prop) K.prop(prop, x - (dx || 100));
        sign(x, 'bld_' + id);
        K.use({ x, r: 90, key: 'use_base', once: false, fn() { FAS.Game.baseScreen(id); } });
      };
      bld('smith', 'shed', 90); bld('hospital', 'house3', 140); bld('training', 'post', 120); bld('bakery', 'bakery', 120);
      if (st.built.garage) bld('garage', 'shed', 90); else { sign(BX.garage, 'bld_garage_plot'); K.use({ x: BX.garage, r: 90, key: 'use_base', once: false, fn() { FAS.Game.baseScreen('garage'); } }); }
      // the forge glows; the training ground has dummies
      K.event({ keep: true, drawBack(c, cam) {
        const fx = BX.smith + 40 - cam.x, gy = G - cam.y;
        if (fx > -100 && fx < W + 100) { const k = .6 + .4 * Math.sin(w.T * 7) * Math.sin(w.T * 3.1); const g = c.createRadialGradient(fx, gy - 30, 4, fx, gy - 30, 70); g.addColorStop(0, 'rgba(255,170,80,' + (.55 * k) + ')'); g.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g; c.fillRect(fx - 80, gy - 110, 160, 110); c.fillStyle = '#3a3330'; c.fillRect(fx - 22, gy - 34, 44, 34); c.fillStyle = '#26211f'; c.fillRect(fx - 30, gy - 40, 60, 8); }
        for (let i = 0; i < 3; i++) { const dx = BX.training + 60 + i * 70 - cam.x; if (dx < -60 || dx > W + 60) continue; c.fillStyle = '#6b5232'; c.fillRect(dx - 3, gy - 92, 6, 92); c.fillStyle = '#b89c6a'; c.beginPath(); c.ellipse(dx, gy - 70, 16, 24, 0, 0, 7); c.fill(); c.fillRect(dx - 26, gy - 78, 52, 8); }
        const wx = BX.wall - cam.x; if (wx > -80 && wx < W + 80) { c.fillStyle = '#7d6f5a'; for (let i = 0; i < 4; i++) { c.fillRect(wx - 30, gy - 30 - i * 26, 60, 24); } c.fillStyle = '#5d5243'; c.fillRect(wx - 34, gy - 116, 68, 10); }
      } });
      Ev_flag(K, BX.start + 140);
      sign(BX.wall, 'bld_wall', G - 160);
      K.use({ x: BX.exit + 40, r: 80, key: 'use_leave_base', once: false, fn() { if (!w.arena) FAS.Game.leaveBase(); } });
      // the people of the base, each at their work
      const spots = {}; let rest = 0;
      for (const p of (S.people || []).filter(q => q.alive && q.status === 'base')) {
        const job = p.wounded ? 'hospital' : (p.job || null);
        const base = job === 'guard' ? BX.wall - 90 : job ? BX[job] : 900 + rest * 46;
        if (!job) rest++;
        spots[job] = (spots[job] || 0) + 1;
        const n = K.npc(p.id, base + (job ? (spots[job] - 1) * 44 - 30 : 0), { face: job === 'guard' ? 1 : -1, id: 'b_' + p.id, anim: p.wounded ? 'kneel' : 'idle' });
        n.person = p.id;
        if (p.spy && !p.wounded && !S.flags['watched_' + p.id + '_' + (S.liberated || []).length]) {
          n.x = BX.wall + 140; n.face = 1; n.talkMark = true;
          K.use({ x: n.x, r: 80, key: 'use_watch', fn() {
            S.flags['watched_' + p.id + '_' + (S.liberated || []).length] = true; n.talkMark = false;
            const s = t('spy_watch_base', { name: FAS.nm(p.id) }); FAS.Spy.note(S, 'watch', s); FAS.UI.toast(s, 'info');
            K.floatText(n.x, n.y - 130, t('spy_radio_fx'), '#d8d0b0');
          } });
        }
      }
      // a warned attack: it starts once you walk toward the wall
      if (st.threat) K.trig(BX.training, () => Base.liveAttack(K), { always: true });
      if (!st.visited) { st.visited = true; K.after(1.2, () => FAS.Talk.play(['base_n1'])); }
    }
  };
  function Ev_flag(K, x) { if (FAS.Events.flag) { const S = K.w.S; S.flags.flag_base = true; FAS.Events.flag(K, x, 'base'); } }

  Base.liveAttack = function (K) {
    const w = K.w, S = w.S, st = Base.ensure(S);
    if (w.arena || !st.threat) return;
    FAS.UI.toast(t('base_attack_now'), 'bad'); Au.setIntensity && Au.setIntensity(1);
    // the guards come and fight beside you
    for (const p of Base.workers(S, 'guard')) { w.npcs = w.npcs.filter(n => n.person !== p.id); K.addAlly(p); }
    const waves = B.waves.slice(0, Math.min(B.waves.length, 1 + (S.liberated || []).length));
    K.startArena('baseDef', BX.training - 200, L.END - 40, waves, () => {
      st.threat = false; st.attacks++; st.held++;
      S.funds += B.defendReward; Base.workers(S, 'guard').forEach(p => Base.train(p));
      FAS.UI.banner(t('base_held_k'), t('base_name'), t('reward', { n: B.defendReward }));
      Au.checkpoint(); Au.setIntensity && Au.setIntensity(0);
      FAS.Game.baseSave();
    }, { showWaves: true });
  };

  /* ================= management screen ================= */
  const UI = FAS.UI, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // h: { focus, sel, onBuild(id), onMove(pid, status), onJob(pid, d), leave }
  UI.base = function (S, h) {
    const st = Base.ensure(S), max = Camp.squadMax(S);
    const bcard = id => {
      const b = B.buildings[id], built = st.built[id], ws = Base.workers(S, id);
      const out = id === 'smith' ? t('bld_out_smith', { n: B.smithAmmo }) : id === 'hospital' ? t('bld_out_hospital', { n: B.hospitalOlives }) : id === 'bakery' ? t('bld_out_bakery', { n: B.bakeryLira }) : id === 'garage' ? t('bld_out_garage', { n: B.garageLira }) : t('bld_out_training');
      return '<div class="bcard' + (h.sel === id ? ' sel' : '') + (built ? '' : ' off') + '"><b>' + t('bld_' + id) + '</b><small>' + t('bld_' + id + '_d') + '</small>'
        + '<span class="out">' + (built ? out + (b.trait ? ' · ' + t('bld_trait', { t: t('vol_t_' + b.trait) }) : '') : '') + '</span>'
        + (built ? '<span class="slots">' + t('bld_slots', { n: ws.length, m: b.slots }) + (ws.length ? ': ' + ws.map(p => esc(FAS.nm(p.id))).join(', ') : '') + '</span>'
          : '<button class="btn small nav primary" data-build="' + id + '"' + (S.funds < b.cost ? ' disabled' : '') + '>' + t('bld_build', { n: b.cost }) + '</button>') + '</div>';
    };
    const jobName = j => j ? t(j === 'guard' ? 'job_guard' : 'bld_' + j) : t('job_none');
    const person = p => {
      const tag = [t('role_' + p.role), p.raw ? t('vol_raw') : t('lvl', { n: p.lvl })]; if (p.trait && p.trait !== 'money' && p.trait !== 'rifle' && p.trait !== 'veteran') tag.push(t('vol_t_' + p.trait)); if (p.wounded) tag.push(t('base_wounded'));
      const ctl = p.status === 'squad'
        ? '<button class="btn small nav" data-move="' + p.id + '" data-to="base">' + t('base_to_base') + '</button>'
        : '<button class="opt nav" data-job="' + p.id + '"><i>◀</i><b>' + jobName(p.job) + '</b><i>▶</i></button><button class="btn small nav" data-move="' + p.id + '" data-to="squad"' + (Camp.squadCount(S) >= max ? ' disabled' : '') + '>' + t('base_to_squad') + '</button>';
      const sp = '<button class="btn small nav" data-ask="' + p.id + '"' + (FAS.Spy.canAsk(S, p) ? '' : ' disabled') + '>' + t('spy_ask') + '</button><button class="btn small nav" data-acc="' + p.id + '">' + t('spy_accuse') + '</button>';
      return '<div class="prow"><span><b>' + esc(FAS.nm(p.id)) + '</b><small>' + tag.map(esc).join(' · ') + '</small></span><span class="pctl">' + ctl + (p.story ? '' : sp) + '</span></div>';
    };
    const ppl = (S.people || []).filter(p => p.alive);
    const sq = ppl.filter(p => p.status === 'squad'), bs = ppl.filter(p => p.status === 'base');
    const def = Base.guardPower(S), pow = Base.attackPower(S);
    const s = UI.show('<div class="office basescr"><header><h2 lang="ar">' + t('base_name_ar') + '<small>' + t('base_name') + '</small></h2><div class="funds"><span class="coin"></span>' + S.funds + ' <small style="font-size:13px;color:var(--muted)">' + t('hud_lira') + '</small></div></header>'
      + '<p class="intro">' + t('base_intro') + '</p>'
      + '<div class="bgrid">' + Base.IDS.map(bcard).join('') + '</div>'
      + '<p class="' + (def >= pow ? 'muted' : 'warn') + ' small">' + t('base_guard', { d: def, a: pow }) + (st.threat ? ' ' + t('base_threat') : '') + '</p>'
      + '<div class="cols"><div><h4>' + t('base_people') + ' (' + bs.length + ')</h4>' + (bs.length ? bs.map(person).join('') : '<p class="muted">' + t('base_none') + '</p>') + '</div>'
      + '<div><h4>' + t('map_soldiers') + ' (' + sq.length + '/' + max + ')</h4>' + (sq.length ? sq.map(person).join('') : '<p class="muted">' + t('map_none') + '</p>') + '</div></div>'
      + '<h4>' + t('ws_title') + '</h4><p class="muted small">' + t('ws_note') + '</p><div class="bgrid ws">' + FAS.Arms.GUNS.concat(FAS.Arms.GEAR).filter(k => FAS.Arms.known(S, k)).map(k => {
          const why = FAS.Arms.canMake(S, k), m = C.weapons.make[k], gear = FAS.Arms.GEAR.includes(k);
          return '<div class="bcard"><b>' + t('gun_' + k) + '</b><small>' + t('ws_d_' + k) + '</small>' + (gear ? '<span class="slots">' + t('ws_have', { n: FAS.Arms.gearCount(S, k), m: m.max }) + '</span>' : '')
            + '<button class="btn small nav' + (why ? '' : ' primary') + '" data-make="' + k + '"' + (why ? ' disabled' : '') + '>' + (why ? t('ws_' + why) : t(gear ? 'ws_make_n' : 'ws_make', { n: m.cost, b: m.batch })) + '</button></div>';
        }).join('') + '</div>'
      + '<h4>' + t('spy_intel') + '</h4>' + ((S.intel || []).length ? '<ul class="report intel">' + S.intel.slice(0, 8).map(n => '<li class="' + (n.k === 'bad' ? 'bad' : n.k === 'good' ? 'good' : '') + '">' + esc(n.s) + '</li>').join('') + '</ul>' : '<p class="muted small">' + t('spy_intel_none') + '</p>')
      + '<footer><button class="btn nav" data-a="leave">' + t('base_close') + '</button></footer></div>', { back: h.leave, focus: h.focus, cls: 'dim' });
    s.querySelectorAll('[data-build]').forEach(b => b.addEventListener('click', () => { Au.ui(); h.onBuild(b.dataset.build, UI.nav.indexOf(b)); }));
    s.querySelectorAll('[data-move]').forEach(b => b.addEventListener('click', () => { Au.ui(); h.onMove(b.dataset.move, b.dataset.to, UI.nav.indexOf(b)); }));
    s.querySelectorAll('[data-make]').forEach(b => b.addEventListener('click', () => { h.onMake(b.dataset.make, UI.nav.indexOf(b)); }));
    s.querySelectorAll('[data-ask]').forEach(b => b.addEventListener('click', () => { Au.ui(); h.onAsk(b.dataset.ask, UI.nav.indexOf(b)); }));
    s.querySelectorAll('[data-acc]').forEach(b => b.addEventListener('click', () => { Au.ui(); h.onAccuse(b.dataset.acc, UI.nav.indexOf(b)); }));
    s.querySelectorAll('[data-job]').forEach(b => {
      b.addEventListener('click', e => { const r = b.getBoundingClientRect(); h.onJob(b.dataset.job, (e.clientX - r.left) < r.width / 2 ? -1 : 1, UI.nav.indexOf(b)); });
      b.addEventListener('step', e => h.onJob(b.dataset.job, e.detail, UI.nav.indexOf(b)));
    });
    UI.bind(s, { leave: h.leave });
  };
  // questioning: what he told you when he joined, then three questions
  UI.question = function (S, p, qa, onBack) {
    const L = FAS.LINES[Camp.lineFor(p)] || { en: '' };
    const s = UI.show('<div class="card qcard" style="width:min(640px,94%)"><span class="kick">' + t('spy_ask_k') + '</span><h2>' + esc(FAS.nm(p.id)) + '</h2>'
      + '<p class="muted small">' + t('spy_joined', { place: t(FAS.Spy.placeOf(p.from)) }) + ' “' + esc(L.en) + '”</p>'
      + '<dl class="qa">' + qa.map(([q, a]) => '<dt>' + esc(q) + '</dt><dd>“' + esc(a) + '”</dd>').join('') + '</dl>'
      + '<p class="muted small">' + t('spy_ask_note') + '</p><button class="btn primary nav" data-a="back">' + t('menu_back') + '</button></div>', { cls: 'dim', back: onBack });
    UI.bind(s, { back: onBack });
  };
  UI.baseReport = function (R, onNext) {
    const s = UI.show('<div class="card" style="width:min(640px,94%)"><span class="kick">' + t('base_report_k') + '</span><h2>' + t('base_name') + '</h2><ul class="report">'
      + R.map(r => '<li class="' + r.k + '">' + esc(r.s) + '</li>').join('') + '</ul><button class="btn primary nav" data-a="next">' + t('menu_map') + '</button></div>', { cls: 'dim' });
    UI.bind(s, { next: onNext });
  };
})();
