/* Story: animated scenes, spoken lines with subtitles, and the in-world story beats of Chapter 1. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, Au = FAS.Audio, t = FAS.t;
  const W = C.view.w, H = C.view.h, G = C.view.ground;

  /* ================= TALK: one spoken line at a time =================
     The words wait for the voice to really start, then appear word by word in time with it,
     in a bubble over whoever speaks (narrator and radio: at the bottom).
     In a scene: J / Enter / Space / A / tap shows the whole sentence, the next press goes on. */
  const Talk = FAS.Talk = { q: [], cur: null, tap: false };
  Talk.play = function (ids, done) {
    ids.forEach((id, i) => Talk.q.push({ id, done: i === ids.length - 1 ? done : null }));
    if (!Talk.cur) next();
  };
  function stopVoice(c) { if (c && c.el) { try { c.el.pause(); } catch (_) { } } }
  Talk.clear = function () { stopVoice(Talk.cur); Talk.q = []; Talk.cur = null; FAS.UI.subtitle(null); Au.setDuck(false); };
  function next() {
    const n = Talk.q.shift();
    if (!n) { Talk.cur = null; FAS.UI.subtitle(null); Au.setDuck(false); return; }
    const L = FAS.LINES[n.id];
    const c = Talk.cur = { id: n.id, line: L, t: 0, wait: 0, dur: L.dur, done: n.done, started: false, full: false, vdur: 0 };
    c.el = Au.playVoice(n.id, d => { if (Talk.cur === c) { c.vdur = d; c.dur = Math.max(L.dur * .6, d + .6); } });
    if (c.el) {
      c.el.addEventListener('playing', () => { if (Talk.cur === c) start(c); });
      c.el.addEventListener('error', () => { if (Talk.cur === c) start(c); });
    } else start(c);
    Au.setDuck(true);
    FAS.UI.subtitle(null);
  }
  function start(c) {
    if (c.started) return; c.started = true;
    if (c.line.who === 'R') Au.radio(c.dur * .9, .8);
  }
  // how much of the sentence is showing (0..1): follows the voice, or the clock when there is none
  Talk.frac = function () {
    const c = Talk.cur; if (!c || !c.started) return 0;
    if (c.full) return 1;
    if (c.el && c.vdur && !c.el.paused) return Math.min(1, c.el.currentTime / (c.vdur * .92));
    return Math.min(1, c.t / Math.max(.6, (c.vdur || c.line.dur) * .85));
  };
  const words = (s, k) => { const p = s.split(' '); return p.slice(0, Math.ceil(p.length * k)).join(' '); };
  Talk.part = function () { const c = Talk.cur, k = Talk.frac(); return c ? { ar: words(c.line.ar, k), en: words(c.line.en, k), k } : null; };
  // the press to skip speech: only during a scene or a story moment (in a fight J is a strike)
  function skipWanted() {
    const I = FAS.Input, w = FAS.World.get();
    const story = Scene.active() || (w && w.freeze);
    const p = I.pressed.confirm || I.pressed.attack || I.pressed.jump || Talk.tap;
    Talk.tap = false;
    return story && p;
  }
  Talk.skip = function () {
    const c = Talk.cur;
    if (c && !c.full) { if (!c.started) start(c); c.full = true; return; }       // 1st press: the whole sentence
    if (c) { stopVoice(c); const d = c.done; next(); if (d) d(); }              // 2nd press: the next sentence and its voice
    if (!Talk.cur && Scene.cur) Scene.nextLine();                               // nothing queued: bring the scene's next line forward
  };
  Talk.update = function (dt) {
    if (skipWanted() && (Talk.cur || Scene.cur)) Talk.skip();
    const c = Talk.cur; if (!c) return;
    if (!c.started) { c.wait += dt; if (c.wait > .9) start(c); else return; }   // a voice that never starts: show the words anyway
    c.t += dt;
    if (c.t >= c.dur) { const d = c.done; next(); if (d) d(); }
    else if (!speakerOf(c.line)) FAS.UI.subtitle(c.line, Talk.part());
    else FAS.UI.subtitle(null);
  };
  Talk.busy = () => !!Talk.cur;

  // who is saying it, in the world (null: narrator, radio, or nobody on screen -> bottom subtitles)
  const LOOKS = { name_mother: ['villagerW'], name_teacher: ['villagerW'], name_oldwoman: ['villagerW'], name_grandmother: ['villagerW'], name_doctor: ['villagerW', 'villager'],
    name_child: ['child'], name_boy: ['child'], name_girl: ['child'], name_farmer: ['farmer', 'villager'], name_oldman: ['farmer', 'villager'] };
  function speakerOf(L) {
    const w = FAS.World.get(); if (!w || !w.P || !L) return null;
    const st = FAS.Game.state; if (st !== 'play' && st !== 'scene' && !Scene.cur) return null;
    if (L.who === 'N' || L.who === 'R') return null;
    if (L.who === 'P') return w.P;
    const near = list => { let best = null, bd = 900; for (const a of list) { if (!a || a.dead || a.state === 'gone' || a.alpha === 0) continue; const d = Math.abs(a.x - w.P.x); if (d < bd) { bd = d; best = a; } } return best; };
    if (L.name === 'name_muhammad' || L.who === 'S') return near(w.allies.filter(a => a.id === 'muhammad')) || near(w.npcs.filter(n => n.lookName === 'muhammad'));
    if (L.who === 'E') { if (w.boss && L.name === FAS.World.chapter().bossName) return w.boss; return near(w.enemies.concat(w.npcs).filter(a => a.lookName === 'guard' || a.ek === 'conscript')); }
    const looks = LOOKS[L.name];
    if (looks) return near(w.npcs.filter(n => looks.includes(n.lookName)));
    return near(w.npcs.filter(n => n.lookName === 'villager' || n.lookName === 'farmer'));
  }
  // the bubble over the speaker (drawn by World.render)
  function wrap(x, s, maxW) { const out = []; let line = ''; for (const wd of s.split(' ')) { const tr = line ? line + ' ' + wd : wd; if (x.measureText(tr).width > maxW && line) { out.push(line); line = wd; } else line = tr; } if (line) out.push(line); return out; }
  Talk.draw = function (x, cam) {
    const c = Talk.cur; if (!c || !c.started || (FAS.settings && FAS.settings.subs === false)) return;
    const a = speakerOf(c.line); if (!a) return;
    const p = Talk.part(); if (!p || (!p.en && !p.ar)) return;
    const showAr = !FAS.settings || FAS.settings.arSubs !== false;
    const name = t(c.line.name || FAS.SPEAKER[c.line.who]);
    x.save();
    const maxW = 360, pad = 12;
    x.font = '500 18px "Noto Naskh Arabic", "Reem Kufi", serif'; const arL = showAr && p.ar ? wrap(x, p.ar, maxW) : [];
    x.font = '500 15px Rubik, sans-serif'; const enL = p.en ? wrap(x, p.en, maxW) : [];
    let wMax = 0;
    x.font = '700 11px Rubik, sans-serif'; wMax = Math.max(wMax, x.measureText(name.toUpperCase()).width);
    x.font = '500 18px "Noto Naskh Arabic", "Reem Kufi", serif'; for (const l of arL) wMax = Math.max(wMax, x.measureText(l).width);
    x.font = '500 15px Rubik, sans-serif'; for (const l of enL) wMax = Math.max(wMax, x.measureText(l).width);
    const bw = Math.max(140, wMax + pad * 2), bh = pad * 2 + 14 + arL.length * 26 + enL.length * 20;
    const head = a.y - a.h * ((a.look && a.look.scale > 1.2) ? 1.12 : 1.05) - cam.y;
    let bx = a.x - cam.x - bw / 2, by = head - 26 - bh;
    bx = Math.max(10, Math.min(W - bw - 10, bx)); by = Math.max(70, by);
    const tipX = Math.max(bx + 16, Math.min(bx + bw - 16, a.x - cam.x));
    x.globalAlpha = Math.min(1, c.t * 6);
    x.fillStyle = 'rgba(12,16,34,.9)'; x.strokeStyle = 'rgba(243,201,107,.55)'; x.lineWidth = 1.5;
    x.beginPath(); x.roundRect ? x.roundRect(bx, by, bw, bh, 12) : x.rect(bx, by, bw, bh); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(tipX - 8, by + bh - .5); x.lineTo(tipX + 8, by + bh - .5); x.lineTo(tipX, by + bh + 10); x.closePath(); x.fill();
    let ty = by + pad + 8;
    x.font = '700 11px Rubik, sans-serif'; x.fillStyle = '#f3c96b'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(name.toUpperCase(), bx + bw / 2, ty); ty += 18;
    x.font = '500 18px "Noto Naskh Arabic", "Reem Kufi", serif'; x.fillStyle = '#fff'; x.direction = 'rtl';
    for (const l of arL) { x.fillText(l, bx + bw / 2, ty + 4); ty += 26; }
    x.direction = 'ltr'; x.font = '500 15px Rubik, sans-serif'; x.fillStyle = '#f3f0e8';
    for (const l of enL) { x.fillText(l, bx + bw / 2, ty + 2); ty += 20; }
    x.restore();
  };

  /* ================= SCENE engine ================= */
  const Scene = FAS.Scene = { cur: null };
  // def: { dur, start(), update(t,dt), draw(ctx,t) -> true if custom, events:[[t,fn]], finish(), letterbox }
  Scene.play = function (def) {
    Scene.cur = { def, t: 0, ev: 0, hold: 0, done: false };
    def.events = (def.events || []).sort((a, b) => a[0] - b[0]);
    if (def.letterbox !== false) FAS.UI.letterbox(true);
    FAS.UI.skipHint(def.skippable !== false);
    if (def.start) def.start();
  };
  Scene.active = () => !!Scene.cur;
  // a skip with nothing left to say: jump the scene clock to its next spoken line
  Scene.nextLine = function () {
    const s = Scene.cur; if (!s) return;
    for (let i = s.ev; i < s.def.events.length; i++) if (s.def.events[i][1].isLine) { s.t = Math.max(s.t, s.def.events[i][0]); return; }
  };
  // run fn once the scene playing now has ended (story moments never cut each other off)
  Scene.waiting = [];
  Scene.later = fn => { if (Scene.cur) Scene.waiting.push(fn); else fn(); };
  Scene.update = function (dt) {
    const s = Scene.cur; if (!s) return;
    s.t += dt;
    while (s.ev < s.def.events.length && s.def.events[s.ev][0] <= s.t) { s.def.events[s.ev][1](); s.ev++; }
    if (s.def.update) s.def.update(s.t, dt);
    // hold to skip
    const I = FAS.Input;
    if (s.def.skippable !== false && (I.held.confirm || I.held.attack || FAS.UI.touchHold)) s.hold += dt; else s.hold = Math.max(0, s.hold - dt * 2);
    FAS.UI.skipProgress(s.hold / 0.9);
    if (s.hold >= 0.9) { end(true); return; }
    // with voices, a story moment waits (up to 6 s) for its last spoken line to finish
    if (s.t >= s.def.dur && !(s.def.waitTalk && Talk.busy() && s.t < s.def.dur + 6)) end(false);
  };
  function end(skipped) {
    const s = Scene.cur; if (!s) return;
    Scene.cur = null;
    if (skipped) { Talk.clear(); while (s.ev < s.def.events.length) { const e = s.def.events[s.ev++]; if (e[2]) e[1](); } }
    FAS.UI.letterbox(false); FAS.UI.skipHint(false); FAS.UI.fade(0);
    if (s.def.finish) s.def.finish(skipped);
    if (!Scene.cur && Scene.waiting.length) Scene.waiting.shift()();
  }
  Scene.render = function (ctx, wc) {
    const s = Scene.cur; if (!s) return false;
    if (s.def.draw) return s.def.draw(ctx, wc, s.t);
    return false;
  };

  /* ================= the close-up: hands wrapping the staff ================= */
  const bokeh = []; { const R = U.rng(9); for (let i = 0; i < 26; i++) bokeh.push({ x: R() * W, y: 120 + R() * 360, r: 14 + R() * 46, a: .1 + R() * .25, warm: R() < .7, s: R() * 6 }); }
  function drawHands(x, k, T) {
    // k: 0..1 through the shot. Arms reach in from the bottom of the frame (his own view).
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#050918'); g.addColorStop(1, '#121a33'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.save(); x.globalCompositeOperation = 'lighter';
    for (const b of bokeh) { const bx = b.x - k * 50, rg = x.createRadialGradient(bx, b.y, 0, bx, b.y, b.r); const c = b.warm ? '255,190,110' : '140,170,255'; rg.addColorStop(0, 'rgba(' + c + ',' + (b.a * (.8 + .2 * Math.sin(T + b.s))) + ')'); rg.addColorStop(.7, 'rgba(' + c + ',' + (b.a * .4) + ')'); rg.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = rg; x.fillRect(bx - b.r, b.y - b.r, b.r * 2, b.r * 2); }
    x.restore();
    const cam = 1 + k * .05; x.save(); x.translate(W / 2, H / 2); x.scale(cam, cam); x.translate(-W / 2, -H / 2);
    const ang = -.2, cx = 640, cy = 420, ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
    const P = (s, n) => [cx + ux * s + nx * n, cy + uy * s + ny * n];
    const R = 24;                                  // staff radius on screen
    const grip = P(-300, 0);
    const wrapS0 = -170, wrapLen = 300 * U.ease(U.clamp(k * 1.12, 0, 1)), wrapEnd = wrapS0 + wrapLen;
    const orbit = T * 3.3, front = Math.sin(orbit) > 0;
    const hand2 = P(wrapEnd + 46, Math.cos(orbit) * 58 - 6);
    // --- behind the staff ---
    arm(x, [70, 800], grip, 1);
    palm(x, grip, ang, true);
    if (!front) { cloth(x, P, wrapEnd, hand2); arm(x, [1210, 820], hand2, .72); fist(x, hand2, ang + Math.sin(orbit) * .3, .72); }
    // --- the staff ---
    x.save(); x.translate(cx, cy); x.rotate(ang);
    const sg = x.createLinearGradient(0, -R, 0, R); sg.addColorStop(0, '#d0a874'); sg.addColorStop(.35, '#a37a4c'); sg.addColorStop(.8, '#5e4128'); sg.addColorStop(1, '#3a2817');
    x.fillStyle = sg; FAS.Art.rr(x, -900, -R, 1800, R * 2, R);
    x.strokeStyle = 'rgba(50,30,14,.3)'; x.lineWidth = 2;
    for (let i = 0; i < 22; i++) { const s = -880 + i * 80; x.beginPath(); x.moveTo(s, -R * .5 + (i % 3) * 7); x.bezierCurveTo(s + 30, -R * .7, s + 50, -R * .2, s + 76, -R * .45 + (i % 2) * 6); x.stroke(); }
    x.fillStyle = 'rgba(255,235,200,.18)'; x.fillRect(-900, -R + 4, 1800, 4);
    // cloth wrapped so far
    const band = 26;
    for (let s = wrapS0; s < wrapEnd; s += band * .78) {
      const gg = x.createLinearGradient(0, -R - 3, 0, R + 3); gg.addColorStop(0, '#f4ead2'); gg.addColorStop(.6, '#ddd0b0'); gg.addColorStop(1, '#a89a7a');
      x.fillStyle = gg; x.beginPath(); x.moveTo(s, -R - 3); x.lineTo(s + band, -R - 3); x.lineTo(s + band + 12, R + 3); x.lineTo(s + 12, R + 3); x.fill();
      x.strokeStyle = '#9c2f2f'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(s + 7, -R - 3); x.lineTo(s + 19, R + 3); x.stroke();
      x.strokeStyle = 'rgba(60,40,20,.25)'; x.lineWidth = 3; x.beginPath(); x.moveTo(s + band, -R - 3); x.lineTo(s + band + 12, R + 3); x.stroke();
    }
    x.restore();
    // --- in front of the staff ---
    fingers(x, grip, ang);
    if (front) { cloth(x, P, wrapEnd, hand2); arm(x, [1210, 820], hand2, 1); fist(x, hand2, ang + Math.sin(orbit) * .3, 1); }
    // breath in the cold air
    for (let i = 0; i < 3; i++) {
      const p = ((T * .32 + i / 3) % 1), bx = 260 + p * 300, by = 170 - p * 70;
      x.globalAlpha = Math.sin(p * Math.PI) * .2; x.drawImage(FAS.Art.blob, bx - 80 * (1 + p), by - 46 * (1 + p), 160 * (1 + p), 92 * (1 + p)); x.globalAlpha = 1;
    }
    x.restore();
    FAS.Art.vignette(x, .8);
  }
  const SK = '#c48a64', SKD = '#7a4e34', SKL = '#e6b48c';
  // forearm in a jacket sleeve, from a point off screen to the wrist
  function arm(x, base, wrist, light) {
    const dx = wrist[0] - base[0], dy = wrist[1] - base[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    const w0 = 74, w1 = 40, end = [wrist[0] - ux * 40, wrist[1] - uy * 40];
    const g = x.createLinearGradient(base[0] + nx * w0, base[1] + ny * w0, base[0] - nx * w0, base[1] - ny * w0);
    g.addColorStop(0, '#2a331f'); g.addColorStop(.5, '#4a5836'); g.addColorStop(1, '#6a7a4c');
    x.save(); x.globalAlpha = 1; x.fillStyle = g;
    x.beginPath(); x.moveTo(base[0] + nx * w0, base[1] + ny * w0); x.lineTo(end[0] + nx * w1, end[1] + ny * w1); x.lineTo(end[0] - nx * w1, end[1] - ny * w1); x.lineTo(base[0] - nx * w0, base[1] - ny * w0); x.fill();
    // sleeve folds
    x.strokeStyle = 'rgba(20,26,14,.45)'; x.lineWidth = 3;
    for (let i = 1; i < 4; i++) { const q = .25 + i * .17, px = base[0] + dx * q * .9, py = base[1] + dy * q * .9, ww = U.lerp(w0, w1, q) * .7; x.beginPath(); x.moveTo(px + nx * ww, py + ny * ww); x.quadraticCurveTo(px + ux * 14, py + uy * 14, px - nx * ww * .6, py - ny * ww * .6); x.stroke(); }
    // cuff
    x.fillStyle = '#3a4628'; x.beginPath(); x.moveTo(end[0] + nx * (w1 + 4), end[1] + ny * (w1 + 4)); x.lineTo(end[0] + ux * 16 + nx * (w1 + 2), end[1] + uy * 16 + ny * (w1 + 2)); x.lineTo(end[0] + ux * 16 - nx * (w1 + 2), end[1] + uy * 16 - ny * (w1 + 2)); x.lineTo(end[0] - nx * (w1 + 4), end[1] - ny * (w1 + 4)); x.fill();
    // wrist
    x.fillStyle = SKD; x.beginPath(); x.moveTo(end[0] + ux * 14 + nx * 28, end[1] + uy * 14 + ny * 28); x.lineTo(wrist[0] + nx * 30, wrist[1] + ny * 30); x.lineTo(wrist[0] - nx * 30, wrist[1] - ny * 30); x.lineTo(end[0] + ux * 14 - nx * 28, end[1] + uy * 14 - ny * 28); x.fill();
    if (light < 1) { x.globalAlpha = 1 - light; x.fillStyle = '#05070f'; x.beginPath(); x.moveTo(base[0] + nx * w0, base[1] + ny * w0); x.lineTo(wrist[0] + nx * 32, wrist[1] + ny * 32); x.lineTo(wrist[0] - nx * 32, wrist[1] - ny * 32); x.lineTo(base[0] - nx * w0, base[1] - ny * w0); x.fill(); }
    x.restore();
  }
  // gripping hand: palm behind the staff, fingers curl over the front
  function palm(x, p, ang) {
    x.save(); x.translate(p[0], p[1]); x.rotate(ang);
    const g = x.createLinearGradient(0, -60, 0, 60); g.addColorStop(0, SKL); g.addColorStop(.5, SK); g.addColorStop(1, SKD);
    x.fillStyle = g; x.beginPath(); x.ellipse(-4, 6, 52, 46, 0, 0, Math.PI * 2); x.fill();
    x.restore();
  }
  function fingers(x, p, ang) {
    x.save(); x.translate(p[0], p[1]); x.rotate(ang);
    for (let i = 0; i < 4; i++) {
      const fx = -34 + i * 22, g = x.createLinearGradient(fx, -30, fx + 20, 30); g.addColorStop(0, SKL); g.addColorStop(.6, SK); g.addColorStop(1, SKD);
      x.fillStyle = g; FAS.Art.rr(x, fx, -32 + (i === 0 || i === 3 ? 4 : 0), 21, 62 - (i === 3 ? 8 : 0), 10);
      x.fillStyle = 'rgba(90,50,30,.35)'; x.fillRect(fx + 3, -4, 15, 2); x.fillRect(fx + 3, 14, 15, 2);
      x.fillStyle = 'rgba(255,230,200,.35)'; FAS.Art.rr(x, fx + 4, -30 + (i === 0 || i === 3 ? 4 : 0), 6, 10, 3);
    }
    // thumb over the top
    x.fillStyle = SKL; x.beginPath(); x.ellipse(52, -22, 30, 13, -.25, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(255,240,220,.6)'; x.beginPath(); x.ellipse(72, -25, 7, 5, -.25, 0, Math.PI * 2); x.fill();
    x.restore();
  }
  // the wrapping hand: a loose fist holding the cloth
  function fist(x, p, ang, light) {
    x.save(); x.translate(p[0], p[1]); x.rotate(ang);
    const g = x.createLinearGradient(0, -40, 0, 40); g.addColorStop(0, SKL); g.addColorStop(.55, SK); g.addColorStop(1, SKD);
    x.fillStyle = g; FAS.Art.rr(x, -40, -34, 80, 68, 24);
    for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(255,230,200,.35)'; FAS.Art.ell(x, -26 + i * 18, -30, 7, 4, 0); x.fillStyle = 'rgba(90,50,30,.3)'; x.fillRect(-34 + i * 18, -10, 2, 26); }
    x.fillStyle = SKL; x.beginPath(); x.ellipse(-30, 18, 24, 12, .5, 0, Math.PI * 2); x.fill();
    if (light < 1) { x.globalAlpha = 1 - light; x.fillStyle = '#05070f'; FAS.Art.rr(x, -42, -36, 84, 72, 24); }
    x.restore();
  }
  function cloth(x, P, wrapEnd, h) {
    const a = P(wrapEnd, -22), b = P(wrapEnd + 10, 22);
    x.fillStyle = '#e8dcc0'; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo((a[0] + h[0]) / 2, (a[1] + h[1]) / 2 - 18, h[0] - 10, h[1] - 14);
    x.lineTo(h[0] + 6, h[1] + 12); x.quadraticCurveTo((b[0] + h[0]) / 2, (b[1] + h[1]) / 2 + 12, b[0], b[1]); x.fill();
    x.strokeStyle = '#9c2f2f'; x.lineWidth = 2; x.beginPath(); x.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); x.quadraticCurveTo((a[0] + h[0]) / 2, (a[1] + h[1]) / 2, h[0], h[1]); x.stroke();
  }

  /* ================= STORY ================= */
  const Story = FAS.Story = {};
  Story.say = ids => Talk.play(ids);

  /* A short in-world story beat (10-20 s): the game pauses around you, the camera frames the moment,
     made-up characters speak (Arabic voice slot + English subtitle). o: {
       id (flag so it plays once), dur, cam: {x,y,z,k} or fn(w), lines: [[t, lineId], ...],
       events: [[t, fn, essential]], start(w), update(t, dt, w), end(skipped, w), walkTo (player walks to x) } */
  Story.beat = function (o) {
    if (Scene.active()) return Scene.later(() => Story.beat(o));
    const w = FAS.World.get(), F = w.S.flags;
    if (o.id && F['beat_' + o.id]) { if (o.end) o.end(true, w, true); return; }
    if (o.id) F['beat_' + o.id] = true;
    w.freeze = true; w.allyHold = true; FAS.UI.prompt(null);
    if (o.walkTo !== undefined) w.P.autoWalk = U.sgn(o.walkTo - w.P.x) || 0;
    const ev = (o.events || []).slice();
    const gone = id => { const L = FAS.LINES[id]; return L && L.name === 'name_muhammad' && !w.allies.some(a => a.id === 'muhammad' && a.state !== 'lost' && a.state !== 'gone'); };
    (o.lines || []).forEach(([tt, id]) => { if (!gone(id)) { const f = () => Talk.play([id]); f.isLine = true; ev.push([tt, f]); } });
    if (o.music) Au.setMusic(o.music);
    Au.setIntensity(0);
    Scene.play({
      dur: o.dur, letterbox: true, waitTalk: true,
      start() { if (o.cam) w.camOverride = typeof o.cam === 'function' ? o.cam(w) : o.cam; if (o.start) o.start(w); },
      update(tt, dt) {
        if (o.walkTo !== undefined && w.P.autoWalk && Math.abs(w.P.x - o.walkTo) < 12) { w.P.autoWalk = 0; if (o.face) w.P.face = o.face; }
        // soldiers stand near you
        w.allies.forEach((a, i) => { const slot = w.P.x - w.P.face * (70 + i * 55); a.holdVx = a.state === 'wounded' ? 0 : Math.abs(slot - a.x) > 14 ? U.sgn(slot - a.x) * 150 : 0; if (!a.holdVx && a.state !== 'wounded') a.face = U.sgn(w.P.x - a.x) || 1; });
        if (o.update) o.update(tt, dt, w);
      },
      events: ev,
      finish(skipped) {
        w.freeze = false; w.allyHold = false; w.P.autoWalk = undefined; w.camOverride = null;
        w.allies.forEach(a => { a.holdVx = undefined; });
        if (o.music) Au.setMusic('calm');
        if (o.end) o.end(skipped, w);
      }
    });
  };

  // 17.3 Opening scene (about 20 seconds)
  Story.opening = function (onDone) {
    const w = FAS.World.get(), X = FAS.World.X;
    let swell = null;
    const camAt = (x, y, z) => { w.cam.x = x; w.cam.y = y; w.cam.z = z || 1; };
    w.freeze = true; w.camScript = true; w.lightOverride = 0; w.P.face = 1;
    Au.setMusic('silent'); Au.setIntensity(0);
    Scene.play({
      dur: 21.2, waitTalk: true,
      start() { FAS.UI.fade(1); camAt(0, -560, 1); FAS.UI.hud(false, true); },
      update(tt, dt) {
        if (tt < 4.2) { camAt(0, -560 + tt * 4, 1); FAS.UI.fade(1 - U.clamp(tt / 2.4, 0, 1)); }
        else if (tt < 9.2) { const k = U.ease((tt - 4.2) / 5); camAt(U.lerp(0, 820, k), U.lerp(-540, -40, k), U.lerp(1, 1.08, k)); FAS.UI.fade(tt > 8.8 ? (tt - 8.8) / .4 : tt < 4.6 ? 1 - (tt - 4.2) / .4 : 0); }
        else if (tt < 14.2) { FAS.UI.fade(tt < 9.6 ? 1 - (tt - 9.2) / .4 : tt > 13.8 ? (tt - 13.8) / .4 : 0); }
        else { const k = U.ease((tt - 14.2) / 6.4); camAt(U.lerp(-330, -40, k), U.lerp(-40, 0, k), U.lerp(1.45, 1, k)); FAS.UI.fade(tt < 14.6 ? 1 - (tt - 14.2) / .4 : 0); w.lightOverride = U.lerp(0, .04, k); }
      },
      draw(ctx, wc, tt) {
        if (tt >= 9.2 && tt < 14.2) {
          ctx.save(); ctx.setTransform(FAS.rs, 0, 0, FAS.rs, 0, 0); drawHands(ctx, (tt - 9.2) / 5, tt); ctx.restore();
          return true;
        }
        return false;
      },
      events: [
        [0.6, () => Talk.play(['open_n1'])],
        [1.6, () => Au.dog(-.5)],
        [3.2, () => Au.dog(.3)],
        [5.0, () => Talk.play(['open_r1'])],
        [9.3, () => { Talk.play(['open_n2']); Au.cloth(); }],
        [9.8, () => Au.heartbeat()], [10.8, () => Au.heartbeat()], [11.8, () => { Au.heartbeat(); Au.cloth(); }], [12.8, () => Au.heartbeat()], [13.2, () => Au.breath()],
        [14.2, () => { swell = Au.swell(6); w.P.face = 1; }],
        [15.0, () => FAS.UI.title(true)],
        [16.0, () => Talk.play(['open_p1'])],
        [20.4, () => { if (swell) swell.cut(); }],
        [20.6, () => FAS.UI.title(false), true]
      ],
      finish(skipped) {
        if (skipped && swell) swell.cut();
        FAS.UI.title(false, skipped);
        w.freeze = false; w.camScript = false; w.lightOverride = null; w.cam.z = 1;
        Au.setMusic('calm');
        FAS.UI.hud(false, false);
        if (onDone) onDone();
      }
    });
  };

  // Part A: the old olive farmer gives your first healing olives
  Story.farmer = function () {
    if (Scene.active()) return Scene.later(() => Story.farmer());
    const w = FAS.World.get(), S = w.S, X = FAS.World.X;
    const farmer = w.npcs.find(n => n.id === 'farmer'); if (!farmer) return;
    const give = () => {
      S.olives = Math.min(C.olives.max, S.olives + C.olives.farmerGift);
      for (let i = 0; i < C.olives.farmerGift; i++) FAS.World.part({ k: 'spark', x: farmer.x - 20, y: farmer.y - 80, vx: -120 - i * 40, vy: -200, g: 600, l: .6, ml: .6, col: [170, 230, 140] });
      FAS.World.floatText(w.P.x, w.P.y - 140, t('picked_olives', { n: C.olives.farmerGift }), '#bfe8a0'); Au.pickup(); FAS.UI.hud();
    };
    if (S.flags.farmerSeen) { give(); FAS.World.tutorial('olive', 'tut_olive', 'olive'); return; }
    S.flags.farmerSeen = true;
    w.freeze = true; w.P.autoWalk = 1;
    Scene.play({
      dur: 6.4, letterbox: true,
      start() { w.camOverride = { x: farmer.x - W * .55, y: -10, z: 1.08, k: 2 }; },
      update() { if (w.P.x >= farmer.x - 95) { w.P.autoWalk = 0; w.P.face = 1; } },
      events: [
        [0.8, () => { farmer.face = -1; farmer.anim = 'idle'; }],
        [1.1, () => Talk.play(['farmer_1'])],
        [4.0, () => { farmer.anim = 'give'; }],
        [4.5, () => give(), true],
        [5.6, () => { farmer.anim = 'idle'; }]
      ],
      finish() {
        w.P.autoWalk = undefined; w.freeze = false; w.camOverride = null; farmer.anim = 'idle';
        FAS.World.tutorial('olive', 'tut_olive', 'olive');
      }
    });
  };

  // Part B: your first soldier talks as you walk (no pause)
  Story.walkTalk = function () {
    const w = FAS.World.get();
    if (!w.allies.some(a => a.id === 'muhammad' && a.state !== 'lost')) return;
    if (w.S.flags.walkSeen) return; w.S.flags.walkSeen = true;
    Talk.play(['walk_s1', 'walk_p1', 'walk_s2']);
  };

  // Part C: the Warden speaks before the fight
  Story.bossIntro = function () {
    if (Scene.active()) return Scene.later(() => Story.bossIntro());
    const w = FAS.World.get(), b = w.boss;
    w.freeze = true; w.P.autoWalk = 0; w.allyHold = true;
    Au.setIntensity(0); Au.setMusic('silent');
    const shortV = w.S.flags.bossSeen; w.S.flags.bossSeen = true;
    Scene.play({
      dur: shortV ? 3.2 : 7.6,
      start() { w.camOverride = { x: b.x - 820, y: -20, z: 1.06, k: 1.8 }; FAS.UI.objective(FAS.World.chapter().bossObj || 'obj_boss'); },
      events: [
        [shortV ? .3 : 1.0, () => { b.anim = 'shout'; b.face = -1; Au.shout(.4); }],
        [shortV ? .5 : 1.3, () => Talk.play([FAS.World.chapter().bossLine || 'boss_1'])],
        [shortV ? 1.9 : 4.4, () => { if (!shortV) FAS.Bark.say('boss', true); }],
        [shortV ? 2.0 : 4.6, () => { b.anim = 'idle'; w.camOverride = null; }]
      ],
      finish() {
        w.freeze = false; w.allyHold = false; w.P.autoWalk = undefined; w.camOverride = null;
        FAS.World.startBoss();
      }
    });
  };

  // 17.5 Ending: the gate opens, the sun comes up
  Story.ending = function () {
    const w = FAS.World.get(), X = FAS.World.X, P = w.P, L = FAS.World.chapter();
    if (L.ending) return L.ending(FAS.World.K);
    w.freeze = true; w.allyHold = true; w.ended = true;
    FAS.UI.objective(null); FAS.UI.bossBar(null);
    const startT = FAS.World.dawnT();
    const villagers = [];
    // V2: your flag over the gate, petals, and the ruins rebuilt as the camera passes (victory.js)
    const vs = FAS.Victory ? FAS.Victory.scene(w, X) : null;
    Scene.play({
      dur: vs ? 21 : 16.5, skippable: true,
      start() {
        P.autoWalk = 1; P.atk = null;
        w.camOverride = { x: X.gate - 760, y: -20, z: 1.04, k: 1.2 };
        // the village gathers
        const looks = L.endLooks || ['farmer', 'villager', 'child', 'villagerW', 'villager', 'child', 'villagerW'];
        looks.forEach((l, i) => { const n = FAS.World.mkActor('npc', l, X.gate - 1300 - i * 70, { face: 1, walkTo: X.gate - 520 - i * 58, walkSpeed: 110 + (i % 3) * 14, endAnim: i % 2 ? 'cheer' : 'idle', id: 'end' + i }); villagers.push(n); w.npcs.push(n); });
        w.allies.forEach((a, i) => { a.state = a.state === 'wounded' ? 'idle' : a.state; a.hp = Math.max(a.hp, 1); });
      },
      update(tt, dt) {
        if (P.x >= X.gate - 300) { P.autoWalk = 0; P.face = 1; }
        w.storyLight = U.lerp(startT, 1, U.ease(U.clamp((tt - .6) / 7, 0, 1)));
        w.leafBoost = 1 + U.clamp(tt / 3, 0, 1) * 2.4;
        // your soldiers stand with you
        w.allies.forEach((a, i) => { const slot = P.x - 70 - i * 56; a.holdVx = Math.abs(slot - a.x) > 10 ? U.sgn(slot - a.x) * 150 : 0; if (!a.holdVx) a.face = 1; });
        if (tt > 9) w.camOverride = { x: X.gate - 760, y: -220, z: 1, k: .5 };
        if (vs) vs.update(tt, dt);
        const fadeAt = vs ? 19.4 : 14.6;
        if (tt > fadeAt) FAS.UI.fade((tt - fadeAt) / 1.6);
      },
      events: [
        [0.5, () => { w.gate.target = 1; Au.gate(); }],
        [2.2, () => { Au.victory(); Au.amb.birds = 1; }],
        [4.6, () => Talk.play([L.endLine || 'end_n1'])],
        [7.6, () => FAS.Bark.say('cheer', true)],
        [11.4, () => { const ln = FAS.V2 && FAS.V2.leanLine(w.S); if (ln) Talk.play([ln]); }],
        [10.2, () => FAS.UI.banner(FAS.Camp.chapterLabel(L.id), t(L.liberatedKey || 'liberated'), t(L.arKey), 4200)]
      ].concat(vs ? vs.events : []),
      finish(skipped) {
        if (vs && skipped) vs.rebuildAll();
        w.freeze = false; w.allyHold = false; P.autoWalk = undefined;
        // some chapters ask one last story question before the history card
        if (L.afterEnd) { w.freeze = true; L.afterEnd(FAS.World.K, () => FAS.Game.chapterComplete()); }
        else FAS.Game.chapterComplete();
      }
    });
  };
})();
