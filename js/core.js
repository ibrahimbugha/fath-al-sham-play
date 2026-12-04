/* Core helpers, input (keyboard, touch, controller) and browser saving. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U = {};
  U.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  U.easeOut = t => 1 - Math.pow(1 - U.clamp(t, 0, 1), 3);
  U.easeIn = t => Math.pow(U.clamp(t, 0, 1), 3);
  U.sgn = v => v < 0 ? -1 : 1;
  U.ov = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  U.rng = function (seed) {
    let a = seed | 0;
    return function () {
      a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  U.hex = h => {
    if (Array.isArray(h)) return h;
    if (h[0] !== '#') { const m = h.match(/\d+(\.\d+)?/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2]]; }
    if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  };
  U.mix = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
  U.rgb = (c, a) => a === undefined ? 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')' : 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (+a).toFixed(3) + ')';
  U.shade = (h, k) => { const c = U.hex(h); return U.rgb(c.map(v => U.clamp(Math.round(v * k), 0, 255))); };
  // segment vs rectangle (Liang-Barsky) - used for line of sight and bullets
  U.segRect = function (x1, y1, x2, y2, r) {
    let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1;
    const p = [-dx, dx, -dy, dy], q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
    for (let i = 0; i < 4; i++) {
      if (p[i] === 0) { if (q[i] < 0) return false; }
      else { const t = q[i] / p[i]; if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
    }
    return t0 <= t1;
  };
  U.RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ================= INPUT ================= */
  const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'attack', 'shoot', 'use', 'olive', 'pause', 'confirm', 'back', 'swap', 'gear', 'heavy'];
  const KEYMAP = {
    ArrowLeft: ['left'], KeyA: ['left'], ArrowRight: ['right'], KeyD: ['right'],
    ArrowUp: ['up', 'jump'], KeyW: ['up', 'jump'], Space: ['jump', 'confirm'], ArrowDown: ['down'], KeyS: ['down'],
    KeyJ: ['attack'], KeyX: ['attack'], KeyK: ['shoot'], KeyL: ['heavy'], KeyE: ['use'], KeyF: ['use'], KeyQ: ['olive'], KeyH: ['olive'], Tab: ['swap'], KeyR: ['swap'], KeyG: ['gear'],
    Escape: ['pause', 'back'], KeyP: ['pause'], Enter: ['confirm'], NumpadEnter: ['confirm'], Backspace: ['back']
  };
  const I = FAS.Input = {
    held: {}, pressed: {}, prev: {}, taps: {}, device: 'kb', touchOn: false, anyPressed: false,
    keys: new Set(), touch: {}, padPrev: {}, padHeld: {}
  };
  ACTIONS.forEach(a => { I.held[a] = false; I.pressed[a] = false; I.prev[a] = false; I.taps[a] = false; I.touch[a] = false; I.padHeld[a] = false; });

  const typing = e => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
  I.typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
  addEventListener('keydown', e => {
    if (typing(e)) return;     // letters go into the text box, not to the game
    if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Tab' && FAS.Game && FAS.Game.inPlay && FAS.Game.inPlay()) e.preventDefault();
    I.device = 'kb'; I.anyPressed = true;
    if (e.repeat) return;
    I.keys.add(e.code);
    (KEYMAP[e.code] || []).forEach(a => { I.taps[a] = true; });
  });
  addEventListener('keyup', e => I.keys.delete(e.code));
  addEventListener('blur', () => { I.keys.clear(); ACTIONS.forEach(a => { I.touch[a] = false; }); });
  addEventListener('pointerdown', e => { I.anyPressed = true; if (e.pointerType === 'touch') { I.device = 'touch'; I.setTouch(true); } }, true);
  addEventListener('touchstart', () => { I.device = 'touch'; I.setTouch(true); }, { passive: true, capture: true });

  /* ---------- iPad / phone: the page never zooms, scrolls or selects; the game refits after any change ---------- */
  // iPad Safari ignores user-scalable=no, so pinch, double-tap and gesture events are blocked here as well.
  const isField = el => !!(el && el.closest && el.closest('input,textarea,select,[contenteditable]'));
  // an element that really scrolls (a long list in a menu) may pan; everything else may not
  const scroller = el => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      if (e.scrollHeight > e.clientHeight + 2) { const o = getComputedStyle(e).overflowY; if (o === 'auto' || o === 'scroll') return e; }
    }
    return null;
  };
  I.lockPage = function (refit) {
    const opt = { passive: false };
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(k => document.addEventListener(k, e => e.preventDefault(), opt));
    // decide at touch start (the browser picks pan or no pan then): a real scroller pans up and down only
    document.addEventListener('touchstart', e => { const sc = scroller(e.target); if (sc) sc.classList.add('scrolly'); if (e.touches.length > 1) e.preventDefault(); }, opt);
    document.addEventListener('touchmove', e => {
      if (e.touches.length > 1 || (e.scale && e.scale !== 1)) { e.preventDefault(); return; }
      const sc = scroller(e.target);
      if (!sc && !isField(e.target)) e.preventDefault();
    }, opt);
    // a second tap within 350 ms would zoom on iPad: cancel it (touch buttons use pointer events, so they still work)
    let lastTap = 0;
    document.addEventListener('touchend', e => {
      const now = e.timeStamp || Date.now();
      if (now - lastTap < 350 && !isField(e.target)) e.preventDefault();
      lastTap = now;
    }, opt);
    document.addEventListener('dblclick', e => e.preventDefault(), opt);
    document.addEventListener('selectstart', e => { if (!isField(e.target)) e.preventDefault(); });
    document.addEventListener('contextmenu', e => { if (!isField(e.target)) e.preventDefault(); });
    addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, opt);   // trackpad pinch
    // refit: rotation, resize, the on-screen keyboard closing, zoom left over by the browser
    const vp = document.getElementById('vp'), vpBase = vp ? vp.content : '';
    let tm = 0;
    const settle = () => {
      if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
      document.body.scrollTop = document.documentElement.scrollTop = 0;
      refit();
    };
    I.refit = function () {
      clearTimeout(tm); settle();
      // iPad applies rotation and keyboard changes late: fit again once it has settled
      tm = setTimeout(() => { settle(); setTimeout(settle, 350); }, 120);
    };
    // re-applying the viewport tag makes iPad Safari drop a zoom it kept after a text box
    I.unzoom = function () { if (vp) { vp.content = vpBase + ',shrink-to-fit=no'; setTimeout(() => { vp.content = vpBase; I.refit(); }, 60); } else I.refit(); };
    addEventListener('resize', I.refit);
    addEventListener('orientationchange', I.refit);
    if (window.visualViewport) {
      visualViewport.addEventListener('resize', () => { if (visualViewport.scale > 1.01 && !isField(document.activeElement)) I.unzoom(); else I.refit(); });
      visualViewport.addEventListener('scroll', () => { if (!isField(document.activeElement)) settle(); });
    }
    document.addEventListener('focusout', e => { if (isField(e.target)) setTimeout(I.unzoom, 30); });
    addEventListener('pageshow', I.refit);
    // the page itself never scrolls (a focused text box can push it): put it back
    addEventListener('scroll', () => { if (!isField(document.activeElement)) settle(); }, { passive: true });
  };

  I.setTouch = function (on) {
    if (I.touchOn === on) return; I.touchOn = on;
    document.documentElement.classList.toggle('touch', on);
  };
  I.bindTouch = function (root) {
    root.querySelectorAll('[data-touch]').forEach(b => {
      const a = b.dataset.touch;
      const down = e => { e.preventDefault(); I.touch[a] = true; I.taps[a] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (_) { } };
      const up = () => { I.touch[a] = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    });
  };
  function readPad() {
    const o = {}; ACTIONS.forEach(a => { o[a] = false; });
    let pads = [];
    try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (_) { }
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      o.left = ax < -0.45 || b(14); o.right = ax > 0.45 || b(15);
      o.up = ay < -0.55 || b(12); o.down = ay > 0.55 || b(13);
      o.jump = b(0); o.confirm = b(0); o.attack = b(2); o.shoot = b(5) || b(7); o.swap = b(4); o.gear = b(6);
      o.use = b(1); o.back = b(1); o.heavy = b(3); o.olive = b(12); o.pause = b(9);   // Y heavy, D-pad up olive
      const any = ACTIONS.some(a => o[a]);
      if (any) { I.device = 'pad'; I.anyPressed = true; }
      break;
    }
    return o;
  }
  I.update = function () {
    const k = c => I.keys.has(c);
    const pad = readPad();
    for (const a of ACTIONS) {
      let h = false;
      for (const code in KEYMAP) if (KEYMAP[code].includes(a) && k(code)) { h = true; break; }
      h = h || I.touch[a] || pad[a];
      const padEdge = pad[a] && !I.padPrev[a];
      I.pressed[a] = I.taps[a] || (h && !I.prev[a]) || padEdge;
      I.prev[a] = h; I.held[a] = h; I.taps[a] = false;
    }
    I.padPrev = pad;
  };
  I.clear = function () { for (const a of ACTIONS) { I.pressed[a] = false; I.taps[a] = false; } };
  // name of the key / button for the current device, used in prompts
  I.glyph = function (a) {
    const t = FAS.t, d = I.device;
    const map = {
      kb: { move: t('kb_move'), jump: t('kb_jump'), attack: 'J', shoot: 'K', down: t('kb_cover'), olive: 'Q', use: 'E', swap: 'Tab', gear: 'G', heavy: 'L', pause: 'Esc', skip: t('kb_skip') },
      pad: { move: t('pad_move'), jump: 'A', attack: 'X', shoot: 'RB', down: '↓', olive: 'D-pad ↑', heavy: 'Y', use: 'B', swap: 'LB', gear: 'LT', pause: 'Start', skip: t('pad_skip') },
      touch: { move: '◀ ▶', jump: '⤒', attack: '✊', shoot: '•', down: '▼', olive: '🫒', use: '✋', heavy: '💥', swap: '⇄', gear: '✹', pause: 'II', skip: 'Hold' }
    };
    return (map[d] || map.kb)[a] || a;
  };

  /* ================= SAVE (browser, this device) ================= */
  const KEY = 'fath-al-sham.save.v2', SKEY = 'fath-al-sham.settings.v1';
  FAS.Save = {
    load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { return null; } },
    write(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (_) { return false; } },
    clear() { try { localStorage.removeItem(KEY); } catch (_) { } },
    has() { return !!this.load(); },
    settings() {
      const def = { master: 0.9, music: 0.7, sfx: 0.85, voice: 1, subs: true, arSubs: true, shake: true, difficulty: 'normal', tips: true };
      try { return Object.assign(def, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (_) { return def; }
    },
    writeSettings(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (_) { } }
  };
})();
