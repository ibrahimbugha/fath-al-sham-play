/* Interface: HUD, menus (mouse, keyboard, controller, touch), recruitment office, history card, map. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, I = FAS.Input;
  const $ = id => document.getElementById(id);
  const UI = FAS.UI = { screen: null, nav: [], navI: 0, touchHold: false };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ================= stage fit ================= */
  UI.fit = function () {
    // the layout viewport (html is position:fixed, inset 0), not the visual one: a pinch-zoom must not shrink the game.
    // Safe areas (iPad home bar, notches) are kept clear so every touch button can be reached.
    const de = document.documentElement, cs = getComputedStyle(de), px = k => parseFloat(cs.getPropertyValue(k)) || 0;
    const sl = px('--sal'), sr = px('--sar'), stp = px('--sat'), sb = px('--sab');
    const vw = (de.clientWidth || window.innerWidth) - sl - sr, vh = (de.clientHeight || window.innerHeight) - stp - sb;
    const s = Math.max(.1, Math.min(vw / 1280, vh / 720));
    const st = $('stage');
    st.style.left = (sl + vw / 2) + 'px'; st.style.top = (stp + vh / 2) + 'px';
    st.style.transform = 'translate(-50%,-50%) scale(' + s + ')'; st.style.transformOrigin = '50% 50%';
    UI.scale = s;
    return s;
  };
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });

  /* ================= HUD ================= */
  let hudKey = '';
  UI.hudFull = function () { hudKey = ''; UI.hud(); };
  UI.hud = function (coinBump, hide) {
    if (hide !== undefined) $('hud').classList.toggle('off', !!hide);
    const w = FAS.World.get(); if (!w) return;
    const S = w.S, P = w.P;
    const key = [P.hp, P.mhp, S.olives, S.funds, S.ammo, S.hasPistol, S.hasRifle, S.weapon, JSON.stringify(S.gear || {}), S.gearSel, w.allies.map(a => a.id + a.hp + a.state + (a.ref ? a.ref.lvl : '')).join()].join('|');
    if (key === hudKey) return; hudKey = key;
    const L = $('leaves');
    if (L.children.length !== P.mhp) { L.innerHTML = ''; for (let i = 0; i < P.mhp; i++) { const e = document.createElement('i'); e.className = 'leaf'; L.appendChild(e); } }
    [...L.children].forEach((e, i) => { const off = i >= P.hp; if (e.classList.contains('off') && !off) { e.classList.add('pop'); setTimeout(() => e.classList.remove('pop'), 250); } e.classList.toggle('off', off); });
    $('lowhp').hidden = !(P.hp > 0 && P.hp <= 2);
    $('oliveN').textContent = S.olives;
    const ln = $('liraN'); if (ln.textContent !== String(S.funds)) { ln.textContent = S.funds; if (coinBump) { $('lira').classList.add('bump'); setTimeout(() => $('lira').classList.remove('bump'), 120); } }
    $('wPistol').hidden = !S.hasPistol; $('ammoN').textContent = S.ammo; { const gk = FAS.Arms.gearSel(S), gn = gk ? FAS.Arms.gearCount(S, gk) : 0; $('wPistol').firstElementChild.textContent = t('gun_' + FAS.Arms.cur(S)) + (gn ? ' · ' + t('gear_' + gk) + ' ' + gn : ''); }
    $('tShoot').style.display = S.hasPistol ? '' : 'none';
    $('army').innerHTML = w.allies.map(a => {
      const k = a.state === 'wounded' ? 0 : U.clamp(a.hp / a.mhp, 0, 1);
      return '<div class="sol' + (a.state === 'wounded' ? ' down' : '') + '"><b>' + esc(FAS.nm(a.id)) + '</b><span class="bar"><i style="width:' + (k * 100) + '%"></i></span><span class="lv">' + t('lvl', { n: a.ref ? a.ref.lvl : 1 }) + '</span></div>';
    }).join('');
  };
  UI.ammoFirst = function () { const e = $('wPistol'); e.classList.add('glow'); UI.prompt(null); UI.banner(t('pistol'), t('hud_ammo') + ': ' + FAS.World.get().S.ammo, t('ammo_first'), 6500); setTimeout(() => e.classList.remove('glow'), 5200); };
  UI.hurtFlash = function () { const h = $('hurt'); h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 60); };

  let objKey = null;
  UI.objective = function (key, vars) {
    const el = $('objective');
    if (!key) { el.style.opacity = 0; objKey = null; return; }
    objKey = key; el.innerHTML = '<b>' + esc(FAS.Camp.chapterLabel((FAS.World.chapter() || FAS.Chapters.idlib).id)) + '</b>' + esc(t(key, vars)); el.style.opacity = 1;
  };
  let placeT = 0;
  UI.place = function (key) {
    $('placeAr').textContent = t(key + '_ar'); $('placeEn').textContent = t(key);
    const p = $('place'); p.classList.add('on'); clearTimeout(placeT); placeT = setTimeout(() => p.classList.remove('on'), 3600);
  };
  let bannerT = 0;
  UI.banner = function (k, ti, x, ms) {
    $('bk').textContent = k || ''; $('bt').textContent = ti || ''; $('bx').textContent = x || '';
    const b = $('banner'); b.hidden = false; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
    clearTimeout(bannerT); bannerT = setTimeout(() => { b.hidden = true; }, ms || 4200);
  };
  // one tutorial prompt at a time
  let promptT = 0, promptAct = null;
  UI.prompt = function (key, act) {
    const p = $('prompt');
    if (!key) { p.classList.add('hide'); promptAct = null; return; }
    promptAct = act;
    $('pk').textContent = I.glyph(act); $('pt').textContent = t(key);
    p.classList.remove('hide'); clearTimeout(promptT); promptT = setTimeout(() => p.classList.add('hide'), 6500);
  };
  UI.refreshGlyphs = function () { if (promptAct) $('pk').textContent = I.glyph(promptAct); };
  let ctxKey = null;
  UI.context = function (act, key) {
    const c = $('context');
    if (!act) { if (ctxKey) { c.hidden = true; ctxKey = null; } return; }
    const k = act + key + I.device; if (k === ctxKey) return; ctxKey = k;
    $('ck').textContent = I.glyph(act); $('ct').textContent = t(key); c.hidden = false;
  };
  UI.reviveRing = function (k) { const r = $('revive'); if (k < 0) { if (!r.hidden) r.hidden = true; return; } r.hidden = false; $('reviveI').style.width = (U.clamp(k, 0, 1) * 100) + '%'; };
  UI.toast = function (s, kind) {
    const box = $('toasts'), e = document.createElement('div'); e.className = 'toast ' + (kind || ''); e.textContent = s; box.appendChild(e);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 450); }, 3600);
  };
  let warnT = 0;
  UI.warn = function (text, kind) {
    const e = $('warn'); e.textContent = text; e.className = 'warn on ' + (kind === 'good' ? 'good' : '');
    clearTimeout(warnT); warnT = setTimeout(() => { e.className = 'warn'; }, 2200);
  };
  let timerKey = '';
  UI.timer = function (sec, label) {
    const e = $('timer');
    if (sec === null || sec === undefined) { if (!e.hidden) e.hidden = true; timerKey = ''; return; }
    const s = Math.ceil(sec), k = s + label; if (k === timerKey) return; timerKey = k;
    e.hidden = false; $('timerT').textContent = label || ''; $('timerN').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    e.classList.toggle('low', s <= 10);
  };
  let bossRef = null, lagK = 1;
  UI.bossBar = function (b, rage) {
    bossRef = b; const el = $('bossbar'); el.hidden = !b; document.body.classList.toggle('bossOn', !!b);   // subtitles move up above the bar
    el.classList.toggle('rage', !!(b && (rage || b.rage)));
    if (b && !rage) {
      const L = FAS.World.chapter(); $('bossEn').textContent = t(L.bossName); $('bossAr').textContent = t(L.bossName + '_ar');
      $('bossNotch').style.left = (C.bossFeel.rageAt * 100) + '%';
      el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
    }
  };
  // the bar jolts when he is hit
  UI.bossHit = function (big) { const el = $('bossbar'); el.classList.remove('hit', 'big'); void el.offsetWidth; el.classList.add('hit'); if (big) el.classList.add('big'); };
  // stamina bar under your health (world.js)
  let stamK = -1;
  UI.stam = function (k) { if (Math.abs(k - stamK) < .005) return; stamK = k; $('stamI').style.transform = 'scaleX(' + U.clamp(k, 0, 1) + ')'; $('stam').classList.toggle('low', k < .3); };
  UI.stamEmpty = function () { const e = $('stam'); e.classList.remove('empty'); void e.offsetWidth; e.classList.add('empty'); };
  UI.bossTick = function (b) {
    if (!bossRef || !b) return;
    const k = U.clamp(b.hp / b.mhp, 0, 1);
    $('bossFill').style.transform = 'scaleX(' + k + ')'; $('bossLag').style.transform = 'scaleX(' + k + ')';
    $('bossbar').classList.toggle('guard', !!b.guarded);
    $('bossTag').textContent = b.guarded ? '⛨ ' + t('tut_shield').split(',')[0] : b.state === 'stun' ? '★ ×2' : '';
  };

  /* ================= cinema ================= */
  UI.letterbox = on => $('cine').classList.toggle('cine', on);
  UI.fade = v => { $('fade').style.opacity = U.clamp(v, 0, 1); };
  UI.title = function (on, instant) {
    const el = $('title'); const L = (FAS.World.chapter() || FAS.Chapters.idlib); const Pf = FAS.Game && FAS.Game.S && FAS.Game.S.profile; $('titleCh').textContent = (Pf ? Pf.faction + '  ·  ' : '') + FAS.Camp.chapterLabel(L.id) + ' · ' + t(L.nameKey);
    if (instant) { el.style.transition = 'none'; el.classList.toggle('on', on); void el.offsetWidth; el.style.transition = ''; }
    else el.classList.toggle('on', on);
  };
  // bottom subtitles (narrator, radio, or a speaker not on screen); part = the words said so far (scenes.js)
  let subKey = '';
  UI.subtitle = function (L, part) {
    const s = $('subs');
    if (!L || !FAS.settings.subs || (part && !part.en && !part.ar)) { if (subKey) { s.classList.add('hide'); subKey = ''; } return; }
    const ar = part ? part.ar : L.ar, en = part ? part.en : L.en, key = L.en + '|' + en;
    if (key === subKey) return; subKey = key;
    $('sWho').textContent = t(L.name || FAS.SPEAKER[L.who]);
    $('sAr').textContent = FAS.settings.arSubs ? ar : ''; $('sAr').hidden = !FAS.settings.arSubs;
    $('sEn').textContent = en; $('sDraft').textContent = L.draft ? t('proposed') : '';
    s.classList.remove('hide');
  };
  UI.skipHint = function (on) { $('skip').hidden = !on; $('skipT').textContent = t('hold_skip') + ' · ' + I.glyph('skip'); UI.skipProgress(0); };
  UI.skipProgress = function (k) { $('skipC').style.strokeDashoffset = 75.4 * (1 - U.clamp(k, 0, 1)); };
  // tap and hold anywhere on the canvas to skip on touch
  $('c').addEventListener('pointerdown', () => { UI.touchHold = true; if (FAS.Talk) FAS.Talk.tap = true; });   // a tap also skips speech (scenes.js)
  addEventListener('pointerup', () => { UI.touchHold = false; }); addEventListener('pointercancel', () => { UI.touchHold = false; });
  UI.touchpad = on => $('touchpad').classList.toggle('show', on);

  /* ================= screens + navigation ================= */
  UI.show = function (html, opts) {
    opts = opts || {};
    const root = $('screens'); root.innerHTML = html ? '<div class="screen ' + (opts.cls || 'dim') + '">' + html + '</div>' : '';
    UI.screen = html ? root.firstChild : null; UI.onBack = opts.back || null;
    UI.nav = UI.screen ? [...UI.screen.querySelectorAll('.nav')] : [];
    UI.quietUntil = performance.now() + 180; I.clear();
    UI.navI = Math.max(0, UI.nav.findIndex(e => e.classList.contains('primary') && !e.disabled));
    if (opts.focus !== undefined) UI.navI = opts.focus;
    UI.nav.forEach((e, i) => e.addEventListener('mouseenter', () => { UI.navI = i; markFocus(); }));
    markFocus();
    return UI.screen;
  };
  UI.hide = () => UI.show(null);
  function markFocus() { UI.nav.forEach((e, i) => e.classList.toggle('focus', i === UI.navI && I.device !== 'touch')); }
  UI.navUpdate = function () {
    if (performance.now() < UI.quietUntil) return;
    if (I.typing()) return;
    if (!UI.screen || !UI.nav.length) { if (UI.screen && I.pressed.back && UI.onBack) UI.onBack(); return; }
    const cur = UI.nav[UI.navI];
    const isOpt = cur && cur.classList.contains('opt');
    if (isOpt && (I.pressed.left || I.pressed.right)) { cur.dispatchEvent(new CustomEvent('step', { detail: I.pressed.right ? 1 : -1 })); if (!I.pressed.up && !I.pressed.down) return; }
    if (cur && cur.tagName === 'INPUT' && I.pressed.confirm) { cur.focus(); return; }
    const isRange = cur && (cur.type === 'range' || isOpt);
    let mv = 0;
    if (I.pressed.down || (!isRange && I.pressed.right)) mv = 1;
    if (I.pressed.up || (!isRange && I.pressed.left)) mv = -1;
    if (mv) { UI.navI = (UI.navI + mv + UI.nav.length) % UI.nav.length; markFocus(); Au.ui('move'); const e = UI.nav[UI.navI]; if (e.scrollIntoView) e.scrollIntoView({ block: 'nearest' }); }
    if (isRange && (I.pressed.left || I.pressed.right)) { cur.value = U.clamp(+cur.value + (I.pressed.right ? 10 : -10), 0, 100); cur.dispatchEvent(new Event('input')); }
    if (I.pressed.confirm && cur && !isRange) { if (!cur.disabled) { cur.click(); } else Au.ui('deny'); }
    else if (I.pressed.back && UI.onBack) { Au.ui('back'); UI.onBack(); }
  };
  function bind(root, map) { root.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', e => { const f = map[b.dataset.a]; if (f) { Au.ui(); f(b, e); } })); }

  UI.boot = function (onGo) {
    const s = UI.show('<div class="titlescreen" style="display:grid;justify-items:center"><div class="logo"><div class="ar" lang="ar" dir="rtl">فتح الشام</div><div class="en">' + t('game_title_en') + '</div><div class="ch">' + esc(t('chapter1')) + ' · ' + esc(t('chapter1_name')) + '</div></div><div class="press">' + esc(t('press_start')) + '</div></div><div class="note" style="position:absolute;bottom:26px;left:0;right:0;text-align:center;font-size:12px;color:var(--muted)">' + esc(t('content_note')) + '</div>', { cls: 'dim titlescreen' });
    let gone = false;
    const go = () => { if (gone) return; gone = true; removeEventListener('keydown', go); removeEventListener('pointerdown', go); onGo(); };
    addEventListener('keydown', go); addEventListener('pointerdown', go);
    UI.bootPadCheck = () => { if (!gone && I.anyPressed && I.device === 'pad') go(); };
  };
  UI.titleMenu = function (hasSave, handlers) {
    const s = UI.show('<div class="titlescreen" style="display:grid;justify-items:center"><div class="logo"><div class="ar" lang="ar" dir="rtl">فتح الشام</div><div class="en">' + t('game_title_en') + '</div><div class="ch">' + esc(t('chapter1')) + ' · ' + esc(t('chapter1_name')) + '</div></div><div class="menu">'
      + (hasSave ? '<button class="btn primary nav" data-a="cont">' + t('menu_continue') + '</button><button class="btn nav" data-a="new">' + t('menu_new') + '</button>' : '<button class="btn primary nav" data-a="new">' + t('menu_new') + '</button>')
      + '<button class="btn nav" data-a="set">' + t('menu_settings') + '</button><button class="btn nav" data-a="ctl">' + t('menu_controls') + '</button>' + (FAS.PWA && FAS.PWA.canInstall() ? '<button class="btn small nav" data-a="install">' + t('menu_install') + '</button><div class="instline">' + esc(t('inst_line')) + '</div>' : '') + '</div></div><div class="note">' + esc(t('content_note')) + '</div>', { cls: 'dim titlescreen' });
    bind(s, handlers);
  };
  UI.confirm = function (msg, yes, no) {
    const s = UI.show('<div class="card"><p>' + esc(msg) + '</p><div class="menu" style="grid-auto-flow:column;justify-content:center"><button class="btn small nav" data-a="no">' + t('no') + '</button><button class="btn small primary nav" data-a="yes">' + t('yes') + '</button></div></div>', { back: no });
    bind(s, { yes, no });
  };
  UI.faction = function (onOwn, onBack) {
    const s = UI.show('<div class="card" style="width:min(820px,92%)"><h2>' + t('faction_title') + '</h2><div class="choices">'
      + '<button class="choice nav primary" data-a="own"><span class="tag">' + t('chapter1') + '</span><h3>' + t('faction_own') + '</h3><p>' + t('faction_own_d') + '</p></button>'
      + '<button class="choice nav" data-a="join" disabled><span class="tag">' + t('later') + '</span><h3>' + t('faction_join') + '</h3><p>' + t('faction_join_d') + '</p></button>'
      + '</div><div><button class="btn small nav" data-a="back">' + t('menu_back') + '</button></div></div>', { back: onBack });
    bind(s, { own: onOwn, back: onBack });
  };
  UI.settings = function (onBack) {
    const S = FAS.settings;
    const range = (k, label) => '<div class="set"><span>' + t(label) + '</span><input class="nav" type="range" min="0" max="100" value="' + Math.round(S[k] * 100) + '" data-k="' + k + '"><span class="v" id="v_' + k + '">' + Math.round(S[k] * 100) + '</span></div>';
    const tog = (k, label) => '<div class="set"><span>' + t(label) + '</span><span></span><button class="tog nav' + (S[k] ? ' on' : '') + '" data-tog="' + k + '">' + (S[k] ? t('on') : t('off')) + '</button></div>';
    const s = UI.show('<div class="card"><h2>' + t('menu_settings') + '</h2><div style="display:grid;gap:14px">' + range('master', 'set_master') + range('music', 'set_music') + range('sfx', 'set_sfx') + range('voice', 'set_voice') + tog('subs', 'set_subs') + tog('arSubs', 'set_ar_subs') + tog('shake', 'set_shake') + tog('tips', 'set_tips') + '<div class="set"><span>' + t('set_diff') + '</span><span></span><button class="tog nav on" data-diff="1">' + t('diff_' + (S.difficulty || 'normal')) + '</button></div>' + '<p class="muted" style="margin:0;font-size:13px">' + t('set_diff_d') + '</p></div><div><button class="btn small primary nav" data-a="back">' + t('menu_back') + '</button></div></div>', { back: onBack });
    s.querySelectorAll('input[type=range]').forEach(r => r.addEventListener('input', () => { S[r.dataset.k] = r.value / 100; $('v_' + r.dataset.k).textContent = r.value; FAS.Save.writeSettings(S); Au.applySettings(S); }));
    s.querySelectorAll('[data-tog]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.tog; S[k] = !S[k]; b.classList.toggle('on', S[k]); b.textContent = S[k] ? t('on') : t('off'); FAS.Save.writeSettings(S); Au.ui(); }));
    s.querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => { const L = ['easy', 'normal', 'hard'], i = L.indexOf(S.difficulty || 'normal'); S.difficulty = L[(i + 1) % 3]; b.textContent = t('diff_' + S.difficulty); FAS.Save.writeSettings(S); Au.ui(); }));
    bind(s, { back: onBack });
  };
  UI.controls = function (onBack) {
    const rows = [['ctl_move', 'kb_move', 'pad_move'], ['ctl_jump', 'kb_jump', 'pad_jump'], ['ctl_strike', 'kb_strike', 'pad_strike'], ['ctl_shoot', 'kb_shoot', 'pad_shoot'], ['ctl_cover', 'kb_cover', 'pad_cover'], ['ctl_olive', 'kb_olive', 'pad_olive'], ['ctl_use', 'kb_use', 'pad_use'], ['ctl_swap', 'kb_swap', 'pad_swap'], ['ctl_gear', 'kb_gear', 'pad_gear'], ['ctl_pause', 'kb_pause', 'pad_pause'], ['ctl_skip', 'kb_skip', 'pad_skip']];
    const s = UI.show('<div class="card"><h2>' + t('controls_title') + '</h2><div class="ctl"><span></span><span class="h">Keyboard</span><span class="h">Controller</span>' + rows.map(r => '<span>' + t(r[0]) + '</span><span class="key">' + esc(t(r[1])) + '</span><span class="key">' + esc(t(r[2])) + '</span>').join('') + '</div><div><button class="btn small primary nav" data-a="back">' + t('menu_back') + '</button></div></div>', { back: onBack });
    bind(s, { back: onBack });
  };
  UI.pause = function (h) {
    const s = UI.show('<div class="card" style="width:420px"><h2>' + t('paused') + '</h2><div class="menu"><button class="btn primary nav" data-a="resume">' + t('menu_resume') + '</button><button class="btn nav" data-a="cp">' + t('menu_checkpoint') + '</button><button class="btn nav" data-a="set">' + t('menu_settings') + '</button><button class="btn nav" data-a="ctl">' + t('menu_controls') + '</button><button class="btn nav" data-a="how">' + t('menu_howto') + '</button><button class="btn nav" data-a="quit">' + t('menu_title') + '</button></div></div>', { back: h.resume });
    bind(s, h);
  };
  UI.lose = function (h) {
    const tip = t('fallen_tip_' + (1 + Math.floor(Math.random() * 4)));
    const s = UI.show('<div class="card" style="width:560px"><h2>' + t('fallen_title') + '</h2><p>' + t('fallen_text') + '</p><p class="muted">' + esc(tip) + '</p><div class="menu"><button class="btn primary nav" data-a="cp">' + t('back_to_cp') + '</button><button class="btn nav" data-a="quit">' + t('menu_title') + '</button></div></div>');
    bind(s, h);
  };

  /* ================= recruitment office ================= */
  UI.office = function (S, offers, h) {
    const Camp = FAS.Camp, max = Camp.squadMax(S);
    const card = d => {
      const L = FAS.LINES[Camp.lineFor(d)] || { ar: '', en: '' };
      const tags = [t('role_' + d.role)];
      if (d.brings) tags.push(t('vol_brings', { n: d.brings }));
      if (d.gun) tags.push(t('vol_gun'));
      tags.push(t(d.raw ? 'vol_raw' : 'vol_vet'));
      if (d.trait && d.trait !== 'money' && d.trait !== 'rifle' && d.trait !== 'veteran') tags.push(t('vol_t_' + d.trait));
      const act = d.offer === 'open'
        ? '<button class="btn small nav primary" data-acc="' + d.id + '">' + t(Camp.squadCount(S) < max ? 'vol_accept' : 'vol_accept_base') + '</button><button class="btn small nav" data-ref="' + d.id + '">' + t('vol_refuse') + '</button>'
        : '<span class="price">' + t(d.offer === 'no' ? 'vol_went_home' : 'recruited') + '</span>';
      return '<div class="rec' + (d.offer === 'open' ? '' : ' done') + '" id="rec_' + d.id + '"><canvas data-por="' + d.id + '"></canvas><div><div class="nm">' + esc(FAS.nm(d.id)) + '</div><div class="role">' + tags.map(esc).join(' · ') + '</div>'
        + '<div class="line"><span class="ar" lang="ar">«' + esc(L.ar) + '»</span><span class="en">“' + esc(L.en) + '”</span></div>'
        + '<div class="row">' + act + '</div></div></div>';
    };
    const item = (id, ico, name, desc, price, state) => '<div class="item"><div class="ico">' + ico + '</div><div class="info" style="flex:1"><b>' + esc(name) + '</b><small>' + esc(desc) + '</small></div><button class="btn small nav" data-buy="' + id + '"' + (state ? ' disabled' : '') + '>' + (state || (t('buy') + ' · ' + price)) + '</button></div>';
    const P = C.pistol, Rf = C.rifle, sh = C.shop, maxA = FAS.Arms.maxAmmo(S);
    const items = !h.office ? '' : item('pistol', '🔫', t('item_pistol'), t('item_pistol_d'), P.price, S.hasPistol ? t('owned') : S.funds < P.price ? t('need_lira') : '')
      + (S.chapter !== 'idlib' ? item('rifle', '︻', t('item_rifle'), t('item_rifle_d'), Rf.price, S.hasRifle ? t('owned') : !S.hasPistol ? t('item_pistol') + '…' : S.funds < Rf.price ? t('need_lira') : '') : '')
      + item('ammo', '▮▮', t('item_ammo', { n: sh.ammoPack.amount }), t('item_ammo_d'), sh.ammoPack.price, !S.hasPistol ? t('item_pistol') + '…' : S.ammo >= maxA ? t('full') : S.funds < sh.ammoPack.price ? t('need_lira') : '')
      + item('olive', '🫒', t('item_olive'), t('item_olive_d'), sh.olive.price, S.olives >= C.olives.max ? t('full') : S.funds < sh.olive.price ? t('need_lira') : '');
    const count = '<p class="muted small">' + t('vol_count', { n: Camp.squadCount(S), max, base: Camp.atBase(S).length }) + '</p>';
    const intro = h.office ? t(S.chapter && S.chapter !== 'idlib' ? 'office_intro_' + S.chapter : 'office_intro') : t('vol_intro_village', { place: t(h.placeKey || 'place_v1') });
    const s = UI.show('<div class="office"><header><h2 lang="ar">' + t(h.office ? 'office_title_ar' : 'vol_title_ar') + '<small>' + t(h.office ? 'office_title' : 'vol_title') + '</small></h2><div class="funds"><span class="coin"></span>' + S.funds + ' <small style="font-size:13px;color:var(--muted)">' + t('hud_lira') + '</small></div></header>'
      + '<p class="intro">' + intro + '</p>' + count + '<div class="cols' + (h.office ? '' : ' one') + '"><div><h4>' + t('office_recruits') + '</h4>' + offers.map(card).join('') + '</div>' + (h.office ? '<div><h4>' + t('office_supplies') + '</h4>' + items + '</div>' : '') + '</div>'
      + '<footer><button class="btn nav" data-a="leave">' + t(h.office ? 'office_leave' : 'vol_leave') + '</button></footer></div>', { back: h.leave, focus: h.focus });
    s.querySelectorAll('canvas[data-por]').forEach(c => { const p = FAS.Rig.portrait(c.dataset.por, 110, 130); c.replaceWith(p); p.style.width = '110px'; p.style.height = '130px'; p.style.borderRadius = '10px'; });
    s.querySelectorAll('[data-acc]').forEach(b => b.addEventListener('click', () => h.accept(b.dataset.acc, UI.nav.indexOf(b))));
    s.querySelectorAll('[data-ref]').forEach(b => b.addEventListener('click', () => h.refuse(b.dataset.ref, UI.nav.indexOf(b))));
    s.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => h.buy(b.dataset.buy, UI.nav.indexOf(b))));
    bind(s, { leave: h.leave });
    if (FAS.Tips) FAS.Tips.guide(s);   // a glowing arrow on what to tap next, the first times
  };
  UI.officeTalk = function (id) { document.querySelectorAll('.rec').forEach(e => e.classList.toggle('talk', e.id === 'rec_' + id)); };

  /* ================= history card ================= */
  UI.history = function (id, onNext) {
    const p = id === 'idlib' ? 'history_' : 'history_' + id + '_';
    const body = t(p + 'body').map(e => '<div class="ev"><b>' + esc(e.date) + '</b>' + esc(e.text) + '</div>').join('');
    const s = UI.show('<div class="history"><div class="k">' + t(p + 'kick') + '</div><h2>' + t(p + 'title') + '</h2><div class="tl">' + body + '</div><div class="src">' + esc(t(p + 'source')) + '<br>' + esc(t('history_note')) + '</div><button class="btn primary nav" data-a="next">' + t('menu_map') + '</button></div>', { cls: 'dim' });
    bind(s, { next: onNext });
  };

  /* ================= campaign map ================= */
  const PROV = [
    { id: 'idlib', name: 'Idlib', ar: 'إدلب', x: 180, y: 150, adj: ['aleppo', 'latakia', 'hama'] },
    { id: 'aleppo', name: 'Aleppo', ar: 'حلب', x: 262, y: 125, adj: ['idlib', 'raqqa', 'hama'] },
    { id: 'latakia', name: 'Latakia', ar: 'اللاذقية', x: 112, y: 185, adj: ['idlib', 'hama', 'tartus'] },
    { id: 'hama', name: 'Hama', ar: 'حماة', x: 200, y: 232, adj: ['idlib', 'aleppo', 'latakia', 'tartus', 'homs', 'raqqa'] },
    { id: 'tartus', name: 'Tartus', ar: 'طرطوس', x: 124, y: 272, adj: ['latakia', 'hama', 'homs'] },
    { id: 'homs', name: 'Homs', ar: 'حمص', x: 232, y: 305, adj: ['hama', 'tartus', 'raqqa', 'deir', 'rif'] },
    { id: 'raqqa', name: 'Raqqa', ar: 'الرقة', x: 368, y: 172, adj: ['aleppo', 'hama', 'homs', 'deir', 'hasakah'] },
    { id: 'hasakah', name: 'Hasakah', ar: 'الحسكة', x: 505, y: 98, adj: ['raqqa', 'deir'] },
    { id: 'deir', name: 'Deir ez-Zor', ar: 'دير الزور', x: 438, y: 245, adj: ['raqqa', 'hasakah', 'homs', 'rif'] },
    { id: 'rif', name: 'Rif Dimashq', ar: 'ريف دمشق', x: 290, y: 372, adj: ['homs', 'deir', 'damascus', 'quneitra', 'daraa', 'suwayda'] },
    { id: 'damascus', name: 'Damascus', ar: 'دمشق', x: 200, y: 392, adj: ['rif'] },
    { id: 'quneitra', name: 'Quneitra', ar: 'القنيطرة', x: 150, y: 455, adj: ['rif', 'daraa'] },
    { id: 'daraa', name: 'Daraa', ar: 'درعا', x: 232, y: 470, adj: ['quneitra', 'rif', 'suwayda'] },
    { id: 'suwayda', name: 'Suwayda', ar: 'السويداء', x: 308, y: 430, adj: ['daraa', 'rif'] }
  ];
  UI.PROV = PROV;
  const OUTLINE = 'M90,150 L180,118 L270,92 L380,85 L460,60 L520,30 L585,52 L575,115 L545,175 L500,235 L455,290 L395,350 L345,400 L320,470 L240,510 L145,505 L112,455 L146,402 L146,350 L128,300 L100,255 L84,200 Z';
  UI.map = function (S, h) {
    const lib = new Set(S.liberated || ['idlib']);
    const byId = id => PROV.find(p => p.id === id);
    const status = p => lib.has(p.id) ? 'lib' : p.adj.some(a => lib.has(a)) ? 'next' : 'lock';
    let sel = h.sel || 'idlib', tab = 'prov';
    let svg = '<svg viewBox="0 0 600 520" role="group" aria-label="Map of Syria"><path class="land" d="' + OUTLINE + '"/>';
    for (const p of PROV) for (const a of p.adj) if (p.id < a) { const q = byId(a); svg += '<line class="link" x1="' + p.x + '" y1="' + p.y + '" x2="' + q.x + '" y2="' + q.y + '"/>'; }
    for (const p of PROV) { const r = p.id === 'damascus' ? 20 : 24; svg += '<g class="node ' + status(p) + '" data-p="' + p.id + '"><circle cx="' + p.x + '" cy="' + p.y + '" r="' + r + '"/><text class="ar" x="' + p.x + '" y="' + (p.y + 4) + '">' + p.ar + '</text><text class="en" x="' + p.x + '" y="' + (p.y + r + 13) + '">' + p.name + '</text></g>'; }
    svg += '</svg>';
    const s = UI.show('<div class="map"><div style="min-width:0;display:grid;place-items:center">' + svg + '</div><div class="side"><h2>' + t('map_title') + '<small>' + t('map_sub') + '</small></h2>'
      + '<div class="tabs"><button class="nav" data-tab="prov">' + t('map_province') + '</button><button class="nav" data-tab="army">' + t('map_army') + '</button><button class="nav" data-tab="cmd">' + t('map_commanders') + '</button></div>'
      + '<div class="pane" id="pane"></div><div class="foot">' + (h.base ? '<button class="btn small nav primary" data-a="base">' + t('map_base') + (FAS.Base.ensure(S).threat ? ' ⚠' : '') + '</button>' : '') + '<button class="btn small nav" data-a="replay">' + t('map_replay') + '</button><button class="btn small nav" data-a="title">' + t('menu_title') + '</button></div></div></div>', { cls: '', back: h.title });
    const render = () => {
      s.querySelectorAll('.node').forEach(g => g.classList.toggle('sel', g.dataset.p === sel));
      s.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
      const p = byId(sel), st = status(p); let html = '';
      if (tab === 'prov') {
        html = '<h3>' + p.name + ' <span lang="ar" style="font-family:var(--display)">' + p.ar + '</span></h3>';
        if (st === 'lib') html += '<p><b style="color:var(--olive)">' + t('map_liberated') + '.</b> ' + (FAS.Chapters[p.id] ? t(FAS.Chapters[p.id].nameKey) : '') + '</p><div class="row"><span>' + t('map_income') + '</span><b>+' + (S.villages || 0) * C.money.villageIncome + '</b></div><p class="muted">' + t('map_income_d', { n: S.villages || 0, v: C.money.villageIncome }) + '</p>';
        else if (st === 'next') html += '<p>' + t(FAS.Chapters[p.id] ? 'map_next' : 'map_next_later') + '</p><button class="btn small primary nav" data-attack="' + p.id + '"' + (FAS.Chapters[p.id] ? '' : ' disabled') + '>' + t('attack') + ' ' + p.name + '</button>';
        else html += '<p class="muted">' + t('map_locked', { list: p.adj.map(a => byId(a).name).join(', ') }) + '</p>';
      } else if (tab === 'army') {
        html = '<div class="row"><span>' + t('map_funds') + '</span><b>' + S.funds + ' ' + t('hud_lira') + '</b></div>';
        html += '<div class="row"><span>' + t('pistol') + '</span><b>' + (S.hasPistol ? S.ammo + ' ' + t('hud_ammo').toLowerCase() : '—') + '</b></div><div class="row"><span>' + t('hud_olives') + '</span><b>' + S.olives + '</b></div>';
        const ppl = S.people || [], row = a => '<div class="row"><span>' + esc(FAS.nm(a.id)) + ' · ' + t('role_' + a.role) + (a.raw ? ' · ' + t('vol_raw') : '') + '</span><b>' + t('lvl', { n: a.lvl }) + '</b></div>';
        const sq = ppl.filter(a => a.alive && a.status === 'squad'), bs = ppl.filter(a => a.alive && a.status === 'base');
        html += '<h3 style="font-size:20px;margin-top:6px">' + t('map_soldiers') + ' (' + sq.length + '/' + FAS.Camp.squadMax(S) + ')</h3>' + (sq.length ? sq.map(row).join('') : '<p class="muted">' + t('map_none') + '</p>');
        if (bs.length) html += '<h3 style="font-size:18px;margin-top:6px">' + t('map_at_base') + '</h3>' + bs.map(row).join('');
        const lost = ppl.filter(a => !a.alive); if (lost.length) html += '<p class="muted">' + lost.map(a => '† ' + esc(FAS.nm(a.id))).join(', ') + '</p>';
      } else {
        html = '<h3>' + t('map_commanders') + '</h3><p>' + t('commanders_stub', { max: C.commanders.max, price: C.commanders.price.toLocaleString('en') }) + '</p><p class="muted">' + t('commanders_later') + '</p>';
      }
      s.querySelector('#pane').innerHTML = html;
      s.querySelectorAll('[data-attack]').forEach(b => b.addEventListener('click', () => { if (h.attack) h.attack(b.dataset.attack); }));
      if (UI.navRefresh) UI.navRefresh();
    };
    s.querySelectorAll('.node').forEach(g => g.addEventListener('click', () => { sel = g.dataset.p; tab = 'prov'; Au.ui('move'); render(); }));
    s.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; Au.ui('move'); render(); }));
    bind(s, h);
    UI.mapCycle = function (d) { const order = PROV.map(p => p.id); sel = order[(order.indexOf(sel) + d + order.length) % order.length]; render(); };
    render();
  };
})();
