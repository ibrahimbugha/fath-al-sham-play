/* Hints while playing. Nothing ever pauses or covers the screen.
   - The first time something new appears, a small hint floats above the player (or above the new
     enemy): the button for the device in use (keyboard, controller, touch) and at most six words.
   - It goes away when the player does it ("Nice!", a spark and a sound). If not done, it fades after
     a few seconds and comes back only if the player seems stuck (has not got on). At most 3 times.
   - One hint at a time, and none while a heavy attack is on (they wait).
   - Some hints are shouted by a soldier in one short line (bubble over him).
   - On the base screen (jobs, building, spies, weaponsmith) and the office, a glowing arrow marks
     what to tap next; it goes once tapped.
   - World.mkEnemy asks Tips.easyFirst(kind): the first enemy of a new kind is weak and slow, with a big !.
   - Full cards only in "How to play" (pause menu).
   Text (text.js): hint_<id> (short hint, max 6 words), shout_<id> (soldier line), hint_nice,
   guide_<id> (arrow label); How to play uses tipT_ tipW_ tipD_ (or the old tut_ prompt). */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const t = FAS.t, I = FAS.Input, Au = FAS.Audio;
  const Tips = FAS.Tips = {};
  const KEY = 'fath-al-sham.tips.v1';

  // id: [button action or null, how it is done: 'act' (press the button) | 'see' (just shown) | 'menu' (an arrow on a screen), old tut_ key for How to play]
  const DEF = {
    move: ['move', 'act'], jump: ['jump', 'act'], strike: ['attack', 'act'], heavy: ['heavy', 'act'], tell: ['attack', 'act', 'tut_tell'], combo: ['attack', 'act', 'tut_combo'],
    olive: ['olive', 'act', 'tut_olive'], cover: ['down', 'act', 'tut_cover'], climb: ['jump', 'act', 'tut_climb'],
    revive: ['use', 'act', 'tut_revive'], roof: [null, 'see', 'tut_roof'], light: ['down', 'act', 'tut_light'],
    office: ['use', 'act', 'tut_office'], office2: ['use', 'act', 'tut_office2'], office3: ['use', 'act', 'tut_office3'], pen: ['use', 'act', 'tut_pen'],
    shoot: ['shoot', 'act', 'tut_shoot'], rifle: ['shoot', 'act', 'tut_rifle'],
    w_pistol: ['shoot', 'act'], w_rifle: ['shoot', 'act'], w_mg: ['shoot', 'act'], w_sniper: ['shoot', 'act'],
    swap: ['swap', 'act'], gear: ['gear', 'act'],
    e_guard: ['attack', 'act'], e_shield: ['attack', 'act', 'tut_shield'], e_gunner: ['down', 'act', 'tut_gunner'],
    e_sniper: ['down', 'act', 'tut_sniper'], e_spotter: [null, 'see'], e_truck: [null, 'see'],
    shaheen: ['gear', 'act'],
    crate: ['move', 'act', 'tut_crate'], sweep: ['down', 'act', 'tut_sweep'],
    fight: ['attack', 'act'], hold: [null, 'see'], rescue: ['use', 'act'], counter: ['attack', 'act'],
    hospital: [null, 'see'], blueprint: [null, 'see'],
    shop: [null, 'menu'], volunteer: [null, 'menu'], base: [null, 'menu'], map: [null, 'menu'], spy: [null, 'menu']
  };
  // the ones listed in How to play, in order (the rest share a card)
  Tips.ORDER = ['move', 'jump', 'strike', 'heavy', 'tell', 'olive', 'cover', 'climb', 'revive', 'roof', 'light', 'office', 'w_pistol', 'w_rifle', 'w_mg', 'w_sniper', 'swap', 'gear', 'shaheen',
    'e_guard', 'e_shield', 'e_gunner', 'e_sniper', 'e_spotter', 'e_truck', 'fight', 'hold', 'rescue', 'counter', 'shop', 'volunteer', 'base', 'map', 'spy', 'hospital', 'blueprint'];
  const SAME = { gun: 'e_gunner', sniper: 'e_sniper', shield: 'e_shield' };      // old tutorial ids
  const ENEMY = { guard: 'e_guard', shield: 'e_shield', wallguard: 'e_shield', gunner: 'e_gunner', sniper: 'e_sniper', truck: 'e_truck' };
  // the hint shows above this enemy kind instead of the player
  const ON_ENEMY = { e_guard: 'guard', e_shield: 'shield', e_gunner: 'gunner', e_sniper: 'sniper', tell: 'guard' };
  // hints a soldier shouts (text shout_<id>)
  const SHOUT = { tell: 1, e_shield: 1, e_gunner: 1, e_sniper: 1, e_spotter: 1, olive: 1, climb: 1, revive: 1, hold: 1, roof: 1, cover: 1, e_truck: 1 };
  // arrows on screens, in the order they are taught: [id, CSS selector, only when this tip was asked for]
  const GUIDE = [
    ['g_vol', '.rec [data-acc]:not([disabled])', 'volunteer'], ['g_buy', '[data-buy]:not([disabled])', 'shop'],
    ['g_job', '[data-job]', 'base'], ['g_build', '[data-build]:not([disabled])', 'base'],
    ['g_ask', '[data-ask]:not([disabled])', 'spy'], ['g_make', '[data-make]:not([disabled])', 'base']
  ];
  const SHOW_S = 7, WAIT_S = 14, MAX_SHOWS = 3;

  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { seen = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (_) { } };
  const has = k => !!(FAS.TEXT[FAS.lang] || FAS.TEXT.en)[k];
  Tips.on = () => !FAS.settings || FAS.settings.tips !== false;
  Tips.seen = id => !!seen[id];
  Tips.reset = () => { seen = {}; save(); };
  const mark = id => { seen[id] = 1; save(); };

  // the full card text (How to play only)
  Tips.text = function (id) {
    const d = DEF[id] || [];
    const doKey = has('tipD_' + id) ? 'tipD_' + id : d[2] && has(d[2]) ? d[2] : null;
    return { title: t('tipT_' + id), what: t('tipW_' + id), todo: doKey ? t(doKey) : '', act: d[0] || null };
  };

  /* ---------- in-game hints ---------- */
  const queue = [], asked = {};
  let cur = null;            // { id, a: alpha, shown: s, shows, hidden: true while waiting, wait, px, done }
  let shout = null;          // { who, s, l }
  let pollT = 0;
  const W = () => FAS.World.get();

  Tips.show = function (id) {
    id = SAME[id] || id;
    const d = DEF[id]; if (!d || seen[id] || !Tips.on()) return false;
    asked[id] = 1;
    if (d[1] === 'menu') return false;               // shown as an arrow when that screen opens
    if (queue.includes(id) || (cur && cur.id === id)) return false;
    queue.push(id); return true;
  };
  Tips.now = Tips.show;
  Tips.isOpen = () => false;        // nothing ever pauses now (the bot still asks)
  Tips.close = () => { };
  Tips.current = () => cur && !cur.hidden ? cur.id : null;

  // a heavy attack: many fighters close, a boss up, or a set piece running
  function heavy(w) {
    if (!w || !w.P) return true;
    let n = 0;
    for (const e of w.enemies) {
      if (e.dead || !e.awake) continue;
      if (e.isBoss) return true;
      if (Math.abs(e.x - w.P.x) < 800) n++;
    }
    return n >= 3;
  }
  function canRun() {
    const w = W(), scene = FAS.Scene && FAS.Scene.active();
    return !scene && FAS.Game.state === 'play' && w && !w.freeze && w.S && !w.S.at;
  }

  // the player did what the hint asked
  function done() {
    const w = W(), id = cur.id, P = w.P;
    mark(id); cur.done = true; cur.doneT = 0;
    if (DEF[id][1] === 'act') {
      if (Au.ready) Au.pickup();
      FAS.World.sparks(P.x, P.y - P.h - 10, 14, [255, 222, 130], 260);
      FAS.World.floatText(P.x, P.y - P.h - 40, t('hint_nice'), '#ffe39a');
    }
  }
  function actDone(act) {
    const P = I.pressed;
    if (act === 'move') return I.held.left || I.held.right;
    if (act === 'down' || act === 'use' || act === 'shoot') return P[act] || I.held[act];
    return P[act];
  }
  function stuck(w) { return Math.abs(w.P.x - cur.px) < 260; }

  // what to notice without a hook: weapons, gear, enemies on screen, locked fights
  function poll(w) {
    const S = w.S, A = FAS.Arms;
    if (S.hasPistol) Tips.show('w_pistol');
    if (S.hasRifle) Tips.show('w_rifle');
    if (S.guns && S.guns.mg) Tips.show('w_mg');
    if (S.guns && S.guns.sniper) Tips.show('w_sniper');
    if (A && A.GUNS.filter(k => A.owned(S, k)).length > 1) Tips.show('swap');
    if (A && A.GEAR.some(k => A.gearCount(S, k) > 0)) Tips.show('gear');
    if (S.olives > 0 && w.P.hp < w.P.mhp * .6) Tips.show('olive');
    const cx = w.cam.x + FAS.CONFIG.view.w / 2;
    for (const e of w.enemies) if (!e.dead && e.awake && ENEMY[e.ek] && Math.abs(e.x - cx) < 620 && (e.alpha === undefined || e.alpha > .5)) Tips.show(ENEMY[e.ek]);
    // a mortar spotter calling shells: a soldier shouts where he is
    if (w.enemies.some(e => e.spotter && !e.dead && !e.awake && Math.abs(e.x - cx) < 900)) Tips.show('e_spotter');
    // the Shaheen: when you carry one and a group of three or more is ahead, pick it and show the button (never pauses)
    if (A && A.gearCount(S, 'drone') > 0 && !seen.shaheen) {
      const crowd = w.enemies.filter(e => !e.dead && e.awake && !e.isBoss && (e.x - w.P.x) * w.P.face > 0 && Math.abs(e.x - w.P.x) < 900).length;
      if (crowd >= 3) { if (S.gearSel !== 'drone') { S.gearSel = 'drone'; FAS.UI.hud(); } if (!seen.gear) mark('gear'); Tips.show('shaheen'); }
    }
    if (seen.e_shield || seen.strike) Tips.show('heavy');
    if (w.arena && w.arena.id !== 'counter') { const tm = document.getElementById('timer'); Tips.show(tm && !tm.hidden ? 'hold' : 'fight'); }
  }

  function nearAlly(w) {
    let best = null, bd = 1e9;
    for (const a of w.allies) { if (a.state === 'lost' || a.state === 'gone' || a.state === 'wounded') continue; const d = Math.abs(a.x - w.P.x); if (d < bd && d < 700) { bd = d; best = a; } }
    return best;
  }

  /* ---------- the way on: an arrow, only when you seem stuck (no progress for a while, no fight) ---------- */
  const STUCK_S = 15;
  let stuckT = 0, stuckX = null, arrowOn = false;
  function stuckCheck(w, dt, busy) {
    const P = w.P;
    if (stuckX === null || Math.abs(P.x - stuckX) > 220) { stuckX = P.x; stuckT = 0; arrowOn = false; }
    const calm = !busy && !w.arena && !w.enemies.some(e => !e.dead && e.awake && Math.abs(e.x - P.x) < 700);
    if (calm) stuckT += dt; else stuckT = 0;
    if (stuckT > STUCK_S) arrowOn = true;
  }
  Tips.arrowOn = () => arrowOn;
  function drawArrow(x, w, cam, T) {
    const L = FAS.World.chapter(), gx = L && L.goal ? L.goal(w) : null;
    if (gx === null && w.lock) return;
    const VW = FAS.CONFIG.view.w, G0 = FAS.CONFIG.view.ground, bob = Math.sin(T * 5) * 6;
    x.save(); x.globalAlpha = .92; x.fillStyle = '#ffd98a'; x.strokeStyle = 'rgba(20,12,4,.8)'; x.lineWidth = 3;
    const sx = gx === null ? null : gx - cam.x;
    if (sx !== null && sx > 40 && sx < VW - 40) {
      // the goal is on screen: a bouncing arrow over it
      const y = G0 - cam.y - 190 + bob;
      x.beginPath(); x.moveTo(sx - 16, y); x.lineTo(sx + 16, y); x.lineTo(sx, y + 22); x.closePath(); x.fill(); x.stroke();
      x.font = '700 15px Rubik, sans-serif'; x.textAlign = 'center'; x.strokeText(t('goal_here'), sx, y - 12); x.fillText(t('goal_here'), sx, y - 12);
    } else {
      const right = sx === null || sx >= VW - 40, ex = right ? VW - 46 + bob : 46 - bob, y = 300, d = right ? 1 : -1;
      x.beginPath(); x.moveTo(ex + d * 22, y); x.lineTo(ex - d * 8, y - 20); x.lineTo(ex - d * 8, y + 20); x.closePath(); x.fill(); x.stroke();
    }
    x.restore();
  }

  // called every frame by main.js; never pauses anything
  Tips.frame = function (dt) {
    if (shout) { shout.l -= dt; if (shout.l <= 0) shout = null; }
    if (canRun()) stuckCheck(W(), dt, heavy(W())); else { stuckT = 0; }
    if (!Tips.on()) { queue.length = 0; cur = null; return false; }
    if (!canRun()) return false;
    const w = W();
    pollT -= dt; if (pollT <= 0) { pollT = .25; poll(w); }
    // the Shaheen hint is the answer to a crowd, so it goes first and is never held back by one
    if (queue.includes('shaheen') && !seen.shaheen && (!cur || cur.id !== 'shaheen')) {
      queue.splice(queue.indexOf('shaheen'), 1);
      if (cur && !cur.done && !seen[cur.id]) queue.unshift(cur.id);
      cur = null; queue.unshift('shaheen');
    }
    const busy = heavy(w) && !(cur && cur.id === 'shaheen') && queue[0] !== 'shaheen';
    if (cur) {
      const d = DEF[cur.id];
      if (cur.done) { cur.doneT += dt; cur.a = Math.max(0, cur.a - dt * 4); if (cur.a <= 0) cur = null; return false; }
      if (cur.hidden) {
        // waiting: back only if the player seems stuck, and never into a heavy attack
        cur.wait -= dt;
        if (cur.wait <= 0 && !busy) {
          if (cur.shows >= MAX_SHOWS || !stuck(w)) { mark(cur.id); cur = null; }
          else { cur.hidden = false; cur.shown = 0; cur.shows++; }
        }
        return false;
      }
      cur.shown += dt; cur.a = Math.min(1, cur.a + dt * 4);
      if (d[1] === 'act' && cur.shown > .25 && actDone(d[0])) { done(); return false; }
      if (busy && cur.shown > .5) { cur.hidden = true; cur.wait = 4; cur.a = 0; cur.px = w.P.x; return false; }
      if (cur.shown > SHOW_S) {
        if (d[1] === 'see') { cur.done = true; cur.doneT = 0; mark(cur.id); return false; }
        cur.hidden = true; cur.wait = WAIT_S; cur.a = 0; cur.px = w.P.x;
      }
      return false;
    }
    if (busy) return false;
    while (queue.length) {
      const id = queue.shift(); if (seen[id]) continue;
      cur = { id, a: 0, shown: 0, shows: 1, hidden: false, done: false, px: w.P.x };
      if (SHOUT[id] && has('shout_' + id)) { const al = nearAlly(w); if (al) { shout = { who: al, s: t('shout_' + id), l: 2.6 }; if (Au.ready) Au.shout(0); } }
      break;
    }
    return false;
  };

  /* ---------- first time against something new: one weak, slow enemy with a big ! ---------- */
  // one easy enemy per kind in each built level (a restart from a checkpoint builds a new one)
  let easyGiven = {}, easyW = null;
  const fresh = () => { const w = W(); if (w !== easyW) { easyW = w; easyGiven = {}; } };
  Tips.easyFirst = function (kind) {
    fresh();
    const k = kind === 'wallguard' ? 'shield' : kind;
    if (!ENEMY[kind] || seen['met_' + k] || easyGiven[k]) return false;
    easyGiven[k] = true; return true;
  };
  Tips.isNew = kind => { fresh(); const k = kind === 'wallguard' ? 'shield' : kind; return !!ENEMY[kind] && !seen['met_' + k] && !easyGiven[k]; };
  Tips.met = kind => { const k = kind === 'wallguard' ? 'shield' : kind; if (!seen['met_' + k]) mark('met_' + k); };

  /* ---------- drawing (screen layer, called by World.render) ---------- */
  function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  function target(w, id) {
    const kind = ON_ENEMY[id];
    if (kind) {
      let best = null, bd = 1e9;
      for (const e of w.enemies) if (!e.dead && (e.ek === kind || (kind === 'shield' && e.ek === 'wallguard')) && Math.abs(e.x - w.P.x) < bd) { bd = Math.abs(e.x - w.P.x); best = e; }
      if (best && bd < 700) return best;
    }
    return w.P;
  }
  function bubble(x, px, py, a, key, text, col) {
    x.save(); x.globalAlpha = a;
    x.font = '600 17px Rubik, sans-serif'; x.textBaseline = 'middle';
    const kw = key ? Math.max(30, x.measureText(key).width + 16) : 0, tw = x.measureText(text).width;
    const w = kw + tw + (key ? 30 : 24), h = 38, X = Math.round(px - w / 2), Y = Math.round(py - h);
    x.fillStyle = 'rgba(10,14,32,.88)'; rr(x, X, Y, w, h, 12); x.fill();
    x.strokeStyle = col || 'rgba(255,214,140,.75)'; x.lineWidth = 1.5; x.stroke();
    x.beginPath(); x.moveTo(px - 7, Y + h - .5); x.lineTo(px + 7, Y + h - .5); x.lineTo(px, Y + h + 8); x.closePath(); x.fillStyle = 'rgba(10,14,32,.88)'; x.fill();
    let cx = X + 12;
    if (key) {
      x.fillStyle = '#ffd98a'; rr(x, cx, Y + 7, kw, h - 14, 6); x.fill();
      x.fillStyle = '#1a1206'; x.textAlign = 'center'; x.fillText(key, cx + kw / 2, Y + h / 2 + 1);
      cx += kw + 8;
    }
    x.fillStyle = '#f4ecd8'; x.textAlign = 'left'; x.fillText(text, cx, Y + h / 2 + 1);
    x.restore();
  }
  Tips.draw = function (x, cam, T) {
    const w = W(); if (!w || !w.P) return;
    if (arrowOn && canRun()) drawArrow(x, w, cam, T);
    if (shout && shout.who && !shout.who.dead) {
      const a = Math.min(1, shout.l * 3), s = shout.who;
      bubble(x, s.x - cam.x, s.y - s.h - 26 - cam.y, a, '', shout.s, 'rgba(160,220,255,.8)');
    }
    if (!cur || cur.hidden || cur.a <= 0 || !Tips.on()) return;
    const tg = target(w, cur.id), d = DEF[cur.id];
    const bob = Math.sin(T * 4) * 3, onEnemy = tg !== w.P;
    let py = tg.y - tg.h * (onEnemy && tg.look && tg.look.scale > 1.2 ? 1.12 : 1.05) - cam.y - (onEnemy ? 52 : 30) + bob;
    // above the soldier's shout if both are over the player's side
    if (shout && shout.who && Math.abs(shout.who.x - tg.x) < 160) py -= 46;
    bubble(x, tg.x - cam.x, py, cur.a, d[0] ? I.glyph(d[0]) : '', t('hint_' + cur.id));
  };

  /* ---------- glowing arrows on screens ---------- */
  Tips.guide = function (root) {
    if (!root || !Tips.on()) return;
    root.querySelectorAll('.nextglow').forEach(e => e.classList.remove('nextglow'));
    root.querySelectorAll('.nextarrow').forEach(e => e.remove());
    for (const [id, sel, need] of GUIDE) {
      if (seen[id] || (need === 'spy' && !asked.spy)) continue;
      const el = root.querySelector(sel); if (!el) continue;
      el.classList.add('nextglow');
      const tag = document.createElement('span'); tag.className = 'nextarrow'; tag.textContent = t('guide_' + id);
      el.insertAdjacentElement('afterend', tag);
      el.addEventListener('click', () => {
        if (seen[id]) return; mark(id); tag.remove(); el.classList.remove('nextglow');
        if (Au.ready) Au.pickup();
        if (FAS.UI.toast) FAS.UI.toast(t('hint_nice'), 'good');
      }, { once: true, capture: true });   // before the screen's own click, which may redraw it
      return;    // one arrow at a time
    }
  };

  /* ---------- "How to play" (pause menu): the full cards live only here ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const keyHtml = act => act ? '<div class="tipkey"><span>' + t('tip_button') + '</span><b class="key">' + esc(I.glyph(act)) + '</b></div>' : '';
  FAS.UI.howto = function (onBack) {
    const dev = t('dev_' + (I.device === 'pad' ? 'pad' : I.device === 'touch' ? 'touch' : 'kb'));
    const rows = Tips.ORDER.map(id => {
      const x = Tips.text(id);
      return '<div class="howrow' + (seen[id] ? '' : ' new') + '"><h4>' + esc(x.title) + ' <small>' + t(seen[id] ? 'howto_seen' : 'howto_new') + '</small></h4><p>' + esc(x.what) + (x.todo ? ' ' + esc(x.todo) : '') + '</p>' + keyHtml(x.act) + '</div>';
    }).join('');
    const s = FAS.UI.show('<div class="card howto"><h2>' + t('howto_title') + '</h2><p class="muted small">' + esc(t('howto_sub', { dev })) + '</p><div class="howlist">' + rows + '</div><div><button class="btn small primary nav" data-a="back">' + t('menu_back') + '</button></div></div>', { back: onBack });
    FAS.UI.bind(s, { back: onBack });
  };
})();
