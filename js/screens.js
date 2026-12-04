/* V2 screens: the two modes, "Make your own Thawra" (name, look, faction; the flag is always the Thawra flag), story choices,
   and the epilogue. Every screen works with mouse, keyboard, controller and touch:
   option rows (.opt) change with left/right, the rest move with up/down. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, I = FAS.Input, UI = FAS.UI, Camp = FAS.Camp;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  UI.esc = esc;
  function bind(root, map) { root.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', e => { const f = map[b.dataset.a]; if (f) { Au.ui(); f(b, e); } })); }
  UI.bind = bind;

  /* ================= the two modes ================= */
  UI.modes = function (onOwn, onBack) {
    const s = UI.show('<div class="card" style="width:min(900px,94%)"><h2>' + t('mode_title') + '</h2><div class="choices">'
      + '<button class="choice nav primary" data-a="own"><span class="tag">' + t('mode_own_tag') + '</span><h3>' + t('mode_own') + '</h3><p>' + t('mode_own_d') + '</p></button>'
      + '<button class="choice nav" data-a="real" disabled><span class="tag">' + t('later') + '</span><h3>' + t('mode_real') + '</h3><p>' + t('mode_real_d') + '</p></button>'
      + '</div><div><button class="btn small nav" data-a="back">' + t('menu_back') + '</button></div></div>', { back: onBack });
    bind(s, { own: onOwn, back: onBack });
  };

  /* ================= Make your own Thawra ================= */
  UI.create = function (onBegin, onBack) {
    const p = Camp.preview = Camp.newProfile(), O = Camp.OPT;
    const row = (k, label) => '<div class="orow"><span>' + t(label) + '</span><button class="opt nav" data-opt="' + k + '"><i>◀</i><b id="ov_' + k + '"></b><i>▶</i></button></div>';
    const s = UI.show('<div class="create"><div class="cprev"><canvas id="cPor" width="300" height="340"></canvas><canvas id="cFlag" width="300" height="200"></canvas><div class="cfac" id="cFac"></div></div>'
      + '<div class="cform"><h2>' + t('create_title') + '<small>' + t('create_sub') + '</small></h2>'
      + '<label class="field"><span>' + t('create_name') + '</span><input id="iName" class="nav" maxlength="22" autocomplete="off" spellcheck="false"><button class="btn small nav" data-a="sugName">' + t('create_suggest') + '</button></label>'
      + '<div class="ogrid"><h4>' + t('create_look') + '</h4>' + row('head', 'opt_head') + row('jacket', 'opt_jacket') + row('scarf', 'opt_scarf') + row('skin', 'opt_skin') + row('beard', 'opt_beard') + '</div>'
      + '<label class="field"><span>' + t('create_faction') + '</span><input id="iFac" class="nav" maxlength="30" autocomplete="off" spellcheck="false"><button class="btn small nav" data-a="sugFac">' + t('create_suggest') + '</button></label>'
      + '<div class="cfoot"><button class="btn small nav" data-a="back">' + t('menu_back') + '</button><button class="btn primary nav" data-a="begin">' + t('create_begin') + '</button></div></div></div>', { cls: 'dim', back: onBack, focus: 0 });
    const iName = s.querySelector('#iName'), iFac = s.querySelector('#iFac');
    iName.value = p.name; iFac.value = p.faction;
    const label = k => {
      if (k === 'head') return t('head_' + O.head[p.head]);
      if (k === 'beard') return t(O.beard[p.beard] ? 'beard_' + p.beard : 'beard_none');
      return (p[k] + 1) + ' / ' + O[k].length;
    };
    const len = k => O[k].length;
    const step = (k, d) => {
      p[k] = (p[k] + d + len(k)) % len(k);
      Au.ui('move'); draw();
    };
    let por = null, raf = 0, T0 = performance.now();
    const draw = () => {
      s.querySelectorAll('[data-opt]').forEach(b => { s.querySelector('#ov_' + b.dataset.opt).innerHTML = label(b.dataset.opt); });
      Camp.applyLook(p);
      const pc = s.querySelector('#cPor'), x = pc.getContext('2d');
      por = FAS.Rig.portrait('player', 300, 340, 1.02, 1.05);
      x.clearRect(0, 0, 300, 340); x.drawImage(por, 0, 0, 300, 340);
      s.querySelector('#cFac').innerHTML = '<b>' + esc(p.name || '—') + '</b><span>' + esc(p.faction || '—') + '</span>';
    };
    const flagLoop = now => {
      if (!document.body.contains(s)) return;
      const fc = s.querySelector('#cFlag'), x = fc.getContext('2d'), T = (now - T0) / 1000;
      x.clearRect(0, 0, 300, 200);
      Camp.drawFlagPole(x, 40, 196, 190, T, 1, p.flag);
      raf = requestAnimationFrame(flagLoop);
    };
    raf = requestAnimationFrame(flagLoop);
    s.querySelectorAll('[data-opt]').forEach(b => {
      b.addEventListener('click', e => { const r = b.getBoundingClientRect(); step(b.dataset.opt, (e.clientX - r.left) < r.width / 2 ? -1 : 1); });
      b.addEventListener('step', e => step(b.dataset.opt, e.detail));
    });
    const sync = () => { p.name = iName.value.trim().slice(0, 22) || Camp.NAMES[0]; p.faction = iFac.value.trim().slice(0, 30) || Camp.FACTIONS[0]; draw(); };
    iName.addEventListener('input', sync); iFac.addEventListener('input', sync);
    [iName, iFac].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); i.blur(); } }));
    let ni = 0, fi = 0;
    bind(s, {
      sugName() { ni = (ni + 1) % Camp.NAMES.length; iName.value = Camp.NAMES[ni]; sync(); },
      sugFac() { fi = (fi + 1) % Camp.FACTIONS.length; iFac.value = Camp.FACTIONS[fi]; sync(); },
      back() { cancelAnimationFrame(raf); onBack(); },
      begin() { sync(); cancelAnimationFrame(raf); Camp.preview = null; onBegin(JSON.parse(JSON.stringify(p))); }
    });
    draw();
  };

  /* ================= a story choice (the game waits) =================
     o: { title, text, options: [{ key, label, desc, fx }] } */
  UI.choice = function (o, onPick) {
    const s = UI.show('<div class="card choicecard" style="width:min(860px,94%)"><span class="kick">' + t('choice_kick') + '</span><h2>' + esc(o.title) + '</h2><p>' + esc(o.text) + '</p><div class="choices">'
      + o.options.map((q, i) => '<button class="choice nav' + (i ? '' : ' primary') + '" data-pick="' + i + '"><h3>' + esc(q.label) + '</h3><p>' + esc(q.desc) + '</p></button>').join('')
      + '</div><p class="muted small">' + t('choice_note') + '</p></div>', { cls: 'dim' });
    s.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { Au.ui(); onPick(o.options[+b.dataset.pick]); }));
  };

  /* ================= the epilogue: how your Thawra is remembered ================= */
  UI.epilogue = function (S, onNext) {
    const lean = Camp.lean(S), P = S.profile || Camp.newProfile();
    const st = S.story || Camp.newStory();
    const bar = k => '<div class="trait"><span>' + t('trait_' + k) + '</span><span class="tb"><i style="width:' + Math.min(100, (st[k] || 0) * 34) + '%"></i></span></div>';
    const s = UI.show('<div class="history epi"><div class="k">' + t('epi_kick') + '</div><canvas id="eFlag" width="260" height="150"></canvas><h2>' + esc(t('end_' + lean + '_title', { faction: P.faction })) + '</h2>'
      + '<p class="epitext">' + esc(t('end_' + lean + '_text', { faction: P.faction, name: P.name })) + '</p>'
      + '<div class="traits">' + Camp.TRAITS.map(bar).join('') + '</div>'
      + '<div class="src">' + esc(t('epi_note')) + '</div><button class="btn primary nav" data-a="next">' + t('menu_map') + '</button></div>', { cls: 'dim' });
    const fc = s.querySelector('#eFlag'), x = fc.getContext('2d'), T0 = performance.now();
    const loop = now => { if (!document.body.contains(s)) return; x.clearRect(0, 0, 260, 150); Camp.drawFlagPole(x, 30, 148, 140, (now - T0) / 1000, 1, P.flag); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    bind(s, { next: onNext });
  };
})();
