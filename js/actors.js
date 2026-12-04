/* Character rig: jointed, shaded bodies with smooth pose blending.
   Poses are numbers that blend over time, so every move eases into the next.
   All characters are made up. No blood: knocked-out people just fall and fade. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, Art = FAS.Art;
  const Rig = FAS.Rig = { GS: 1.12 };   // global character size

  /* ---- looks ---- */
  Rig.LOOKS = {
    player: { scale: 1, build: 1, skin: '#c48a64', hair: '#1e1612', beard: '#241a14', jacket: '#4d5a3a', jacketL: '#6f7d52', pants: '#2e3342', boots: '#2a2018',
      scarf: '#e9dcc0', scarfStripe: '#9c2f2f', head: 'scarf', vest: '#3b4430', belt: '#2a2118', weapon: 'staff' },
    muhammad: { scale: 1.04, build: 1.12, skin: '#b67c58', hair: '#16110d', beard: '#1d1510', jacket: '#3e5468', jacketL: '#5d7890', pants: '#2c2f38', boots: '#231a14',
      scarf: '#c9c2b0', scarfStripe: '#4a4a4a', head: 'cap', cap: '#2b2b2f', belt: '#2a2118', weapon: 'staff' },
    yusuf: { scale: .98, build: .94, skin: '#c99470', hair: '#2a1d14', beard: '#2a1d14', jacket: '#56603e', jacketL: '#77825a', pants: '#3a3a36', boots: '#2a2018',
      scarf: '#4f7a5a', scarfStripe: '#2f4f3a', head: 'bare', belt: '#2a2118', weapon: 'rifle' },
    guard: { scale: 1, build: 1, skin: '#c7967a', hair: '#151515', beard: null, mustache: '#1a1410', jacket: '#5d6152', jacketL: '#7b806b', pants: '#4a4d42', boots: '#1d1d1b',
      camo: true, head: 'helmet', helmet: '#4f5446', belt: '#2a2a24', weapon: 'baton' },
    shield: { scale: 1.02, build: 1.08, skin: '#c7967a', hair: '#151515', beard: null, jacket: '#4b5160', jacketL: '#687083', pants: '#3b404c', boots: '#1d1d1b',
      camo: false, head: 'riot', helmet: '#3a3f4c', belt: '#22242a', weapon: 'baton', shield: true },
    gunner: { scale: 1, build: .95, skin: '#c7967a', hair: '#151515', beard: null, mustache: '#1a1410', jacket: '#5d6152', jacketL: '#7b806b', pants: '#4a4d42', boots: '#1d1d1b',
      camo: true, head: 'cap', cap: '#4a4e40', belt: '#2a2a24', weapon: 'rifle' },
    boss: { scale: 1.34, build: 1.22, skin: '#b98a6a', hair: '#141414', beard: null, mustache: '#151210', jacket: '#3f4636', jacketL: '#5c664c', pants: '#353a2e', boots: '#151515',
      head: 'beret', beret: '#7a2228', belt: '#1e1e1a', weapon: 'club', epaulette: '#d6b04a', coat: true },
    farmer: { scale: .97, build: .95, skin: '#b88462', hair: '#cfcac0', beard: '#d8d2c6', robe: '#8a7a62', robeL: '#a8977a', jacket: '#5a4c3c', jacketL: '#76644e', pants: '#4a3c30', boots: '#3a2a1e',
      head: 'shemagh', shemagh: '#ebe6da', agal: '#1e1e1e', weapon: 'cane', old: true },
    villager: { scale: .96, build: 1, skin: '#c08a66', hair: '#1e1612', beard: '#2a1f18', robe: '#6a6a72', robeL: '#86868e', jacket: '#555', jacketL: '#777', pants: '#3a3a3a', boots: '#2a2018',
      head: 'shemagh', shemagh: '#d8d2c6', agal: '#1e1e1e', weapon: null },
    villagerW: { scale: .92, build: .92, skin: '#c99470', hair: '#1e1612', beard: null, robe: '#3e4a6a', robeL: '#5a6a8e', jacket: '#3e4a6a', jacketL: '#5a6a8e', pants: '#2a2a3a', boots: '#2a2018',
      head: 'hijab', hijab: '#2e3550', weapon: null, robeLong: true },
    khalid: { scale: 1.02, build: .96, skin: '#bf8a66', hair: '#1a1410', beard: '#1e1712', jacket: '#4a4438', jacketL: '#6a624e', pants: '#30343c', boots: '#231a14',
      scarf: '#8a6a4a', scarfStripe: '#3a2a1e', head: 'cap', cap: '#3a3a30', belt: '#2a2118', weapon: 'rifle' },
    omar: { scale: 1.0, build: 1.1, skin: '#c48a64', hair: '#241a12', beard: '#2a1f16', jacket: '#5a3e36', jacketL: '#7a5a4e', pants: '#2e3036', boots: '#2a2018',
      scarf: '#d8cfb8', scarfStripe: '#5a3a2a', head: 'bare', belt: '#2a2118', weapon: 'staff' },
    sami: { scale: .95, build: .9, skin: '#cc9a74', hair: '#2a1d14', beard: null, jacket: '#e2dccd', jacketL: '#f4efe2', pants: '#4a4a52', boots: '#2a2018',
      scarf: '#b8a888', scarfStripe: '#7a6a4a', head: 'bare', belt: '#3a3026', weapon: 'staff' },
    colonel: { scale: 1.3, build: 1.18, skin: '#b4866a', hair: '#2a2a2a', beard: null, mustache: '#2a2420', jacket: '#3c4250', jacketL: '#596178', pants: '#30343e', boots: '#121212',
      head: 'beret', beret: '#2a3a5a', belt: '#1a1a1a', weapon: 'rifle', epaulette: '#d6b04a', coat: true },
    bilal: { scale: 1.0, build: .95, skin: '#b88462', hair: '#1a1410', beard: '#201812', jacket: '#4e5a46', jacketL: '#6e7a62', pants: '#34302a', boots: '#231a14',
      scarf: '#c8b088', scarfStripe: '#6a4a2a', head: 'shemagh', shemagh: '#d8cbb0', agal: '#1e1e1e', belt: '#2a2118', weapon: 'rifle' },
    hamza: { scale: 1.03, build: 1.1, skin: '#c08a66', hair: '#1e1612', beard: '#241a14', jacket: '#3a4a5a', jacketL: '#5a6a7e', pants: '#2c2f36', boots: '#2a2018',
      scarf: '#e0d6c0', scarfStripe: '#2a4a6a', head: 'bare', belt: '#2a2118', weapon: 'staff' },
    adnan: { scale: .96, build: .92, skin: '#c99470', hair: '#2a1d14', beard: '#2e2016', jacket: '#7a6a50', jacketL: '#9a8a6a', pants: '#3e3a34', boots: '#2a2018',
      scarf: '#a89878', scarfStripe: '#5a4a30', head: 'cap', cap: '#4a4038', belt: '#3a3026', weapon: 'staff' },
    keeper: { scale: 1.36, build: 1.26, skin: '#b4866a', hair: '#1a1a1a', beard: '#1c1a18', jacket: '#3f4636', jacketL: '#5c664c', pants: '#353a2e', boots: '#121212',
      head: 'helmet', helmet: '#3a3f30', belt: '#1a1a1a', weapon: 'baton', shield: true, epaulette: '#d6b04a', coat: true },
    miller: { scale: .97, build: 1.05, skin: '#bf8a66', hair: '#cfcac0', beard: '#d0c8bc', robe: '#d8d0bc', robeL: '#ece6d6', jacket: '#8a7a62', jacketL: '#a8977a', pants: '#4a3c30', boots: '#3a2a1e',
      head: 'shemagh', shemagh: '#e8e2d4', agal: '#1e1e1e', weapon: null, old: true },
    baker: { scale: .98, build: 1.08, skin: '#c08a66', hair: '#d8d2c6', beard: '#cfc8bc', robe: '#e8e2d4', robeL: '#f6f2e8', jacket: '#e8e2d4', jacketL: '#f6f2e8', pants: '#4a4a4a', boots: '#2a2018',
      head: 'shemagh', shemagh: '#f0ece2', agal: '#1e1e1e', weapon: null, old: true },
    child: { scale: .66, build: .9, skin: '#c99470', hair: '#2a1d14', beard: null, jacket: '#a8553a', jacketL: '#c8754a', pants: '#3a3a4a', boots: '#2a2018', head: 'bare', weapon: null }
  };

  /* ---- base poses (numbers only, so they blend) ---- */
  // hip/knee angles: 0 = straight down, + = forward. hands: relative to shoulder, x forward, y down.
  const BASE = { by: 0, lean: 0.04, head: 0, rot: 0, h0: 0.08, k0: 0.08, h1: -0.08, k1: 0.12, ax0: 6, ay0: 40, ax1: 10, ay1: 42, wa: -1.2, crouch: 0 };
  Rig.newPose = () => Object.assign({}, BASE);
  function P(o) { return Object.assign({}, BASE, o); }

  // procedural poses by state
  Rig.pose = function (a, T) {
    const s = a.anim || 'idle', ph = a.phase || 0, k = a.animK || 0;
    const weapon = a.look.weapon;
    let p;
    switch (s) {
      case 'idle': {
        const b = Math.sin(T * 2.2 + (a.seed || 0)) * 1.2;
        p = P({ by: b * .6, lean: .04 + b * .004, h0: .1, k0: .1, h1: -.12, k1: .14 });
        holdIdle(p, weapon, b);
        break;
      }
      case 'walk': case 'run': {
        const run = s === 'run', amp = run ? .78 : .5, sw = Math.sin(ph), sw2 = Math.sin(ph + Math.PI);
        p = P({ by: -Math.abs(Math.cos(ph)) * (run ? 5 : 3) + (run ? 2 : 0), lean: run ? .16 : .06,
          h0: sw * amp, k0: Math.max(0, -Math.cos(ph)) * (run ? 1.3 : .8) + .12,
          h1: sw2 * amp, k1: Math.max(0, -Math.cos(ph + Math.PI)) * (run ? 1.3 : .8) + .12 });
        holdIdle(p, weapon, 0);
        if (weapon === null || weapon === 'cane') { p.ax0 = -sw * 18; p.ay0 = 38; p.ax1 = sw * 18; p.ay1 = 38; if (weapon === 'cane') { p.ax1 = 16; p.ay1 = 36; p.wa = 1.45; } }
        else if (weapon === 'staff') { p.ax0 = 4 + sw * 4; p.ax1 = 14 + sw * 4; p.wa = -1.05 + sw * .06; }
        break;
      }
      case 'jump': p = P({ by: -4, lean: .12, h0: .9, k0: 1.5, h1: -.2, k1: .9, ax0: -8, ay0: 26, ax1: 24, ay1: 18, wa: -1.3 }); holdAir(p, weapon); break;
      case 'fall': p = P({ by: 0, lean: .04, h0: .4, k0: .5, h1: -.3, k1: .4, ax0: -16, ay0: 16, ax1: 24, ay1: 14, wa: -1.5 }); holdAir(p, weapon); break;
      case 'crouch': p = P({ by: 26, lean: .32, crouch: 1, h0: 1.35, k0: 2.3, h1: .4, k1: 2.0, ax0: 10, ay0: 30, ax1: 22, ay1: 26, wa: -1.35 }); if (weapon === 'shield' || a.hasShield) { } break;
      case 'staff': { // k = 0..1 through the swing, combo picks the shape
        const c = a.combo || 0;
        if (c === 0) { // overhead
          const ang = U.lerp(-2.6, .5, swingCurve(k));
          p = P({ lean: U.lerp(-.08, .3, swingCurve(k)), h0: .5, k0: .4, h1: -.4, k1: .3, by: 2 });
          handsOnArc(p, ang, 30); p.wa = ang + 1.3;
        } else if (c === 1) { // low sweep
          const ang = U.lerp(-1.8, 1.4, swingCurve(k));
          p = P({ lean: U.lerp(.0, .35, swingCurve(k)), h0: .7, k0: .9, h1: -.5, k1: .4, by: 8 });
          handsOnArc(p, ang * .6, 26); p.wa = U.lerp(-2.6, .2, swingCurve(k));
        } else if (c === 3) { // heavy: a long wind-up behind the head, then a hard overhead slam
          const e = k < .45 ? U.lerp(0, .18, k / .45) : U.lerp(.18, 1, swingCurve((k - .45) / .55));
          const ang = U.lerp(-3.1, .7, e);
          p = P({ lean: U.lerp(-.22, .45, e), h0: .6, k0: .6, h1: -.5, k1: .4, by: U.lerp(0, 8, e) });
          handsOnArc(p, ang, 32); p.wa = ang + 1.3;
        } else { // thrust
          const e = swingCurve(k);
          p = P({ lean: U.lerp(-.1, .42, e), h0: U.lerp(.2, .9, e), k0: .5, h1: -.6, k1: .2, by: 4 });
          p.ax1 = U.lerp(-6, 44, e); p.ay1 = U.lerp(18, 8, e); p.ax0 = p.ax1 - 20; p.ay0 = p.ay1 + 4; p.wa = -0.02;
        }
        break;
      }
      case 'swing': { // enemy / ally melee swing. k: 0 windup..1 done
        const e = swingCurve(k), ang = U.lerp(-2.5, .7, e);
        p = P({ lean: U.lerp(-.12, .34, e), h0: .45, k0: .35, h1: -.35, k1: .3 });
        handsOnArc(p, ang, 30); p.wa = ang + 1.2;
        break;
      }
      case 'windup': {
        const sh = Math.sin(T * 40) * .03;
        p = P({ lean: -.14 + sh, h0: .3, k0: .3, h1: -.4, k1: .3, by: 2 });
        handsOnArc(p, -2.6, 30); p.wa = -1.4;
        break;
      }
      case 'aim': p = P({ lean: .02, h0: .25, k0: .2, h1: -.3, k1: .2, ax1: 40, ay1: 2, ax0: 30, ay0: 6, wa: 0 }); break;
      case 'shoot': { const r = Math.max(0, 1 - k * 3); p = P({ lean: -.04 * r, h0: .25, k0: .2, h1: -.3, k1: .2, ax1: 38 - r * 6, ay1: 2 - r * 6, ax0: 28, ay0: 8, wa: -r * .4 }); break; }
      case 'pistol': { const r = Math.max(0, 1 - k * 4); p = P({ lean: -.03 * r, h0: .2, k0: .15, h1: -.28, k1: .2, ax1: 42 - r * 7, ay1: -2 - r * 7, ax0: 4, ay0: 40, wa: -r * .5 }); break; }
      case 'hurt': p = P({ lean: -.3, head: -.2, h0: -.2, k0: .3, h1: .3, k1: .3, ax0: -18, ay0: 18, ax1: -6, ay1: 26, wa: -2.2, by: 2 }); break;
      case 'stun': { const w = Math.sin(T * 5) * .12; p = P({ lean: .3 + w, head: .3, h0: .2, k0: .5, h1: -.1, k1: .5, ax0: 4, ay0: 44, ax1: 8, ay1: 46, wa: 1.3, by: 10 }); break; }
      case 'down': { // knocked out: fall back
        const e = U.easeOut(k);
        p = P({ rot: -1.52 * e, by: 0, lean: -.1 * e, head: -.3 * e, h0: .3 * e, k0: .4, h1: -.1, k1: .2, ax0: -20 * e, ay0: 10, ax1: 20 * e, ay1: 4, wa: -2.5 });
        break;
      }
      case 'wounded': { // ally down but can be helped up: sitting, one hand raised
        const b = Math.sin(T * 3) * 2;
        p = P({ by: 40, lean: -.25, head: -.1, h0: 1.5, k0: 1.0, h1: 1.4, k1: 1.6, ax0: -26, ay0: 30, ax1: 26, ay1: -20 + b, wa: 1.6 });
        break;
      }
      case 'charge': { const sw = Math.sin(ph); p = P({ lean: .5, by: -2, h0: sw * .9, k0: Math.max(0, -Math.cos(ph)) * 1.4 + .2, h1: -sw * .9, k1: Math.max(0, Math.cos(ph)) * 1.4 + .2, ax0: 26, ay0: 20, ax1: 34, ay1: 18, wa: .1 }); break; }
      case 'tell': { const sh = Math.sin(T * 30) * .04; p = P({ lean: .3 + sh, by: 14, h0: .9, k0: 1.4, h1: -.3, k1: .9, ax0: -10, ay0: 30, ax1: 30, ay1: 30, wa: .2 }); break; }
      case 'shout': p = P({ lean: -.12, head: -.25, h0: .3, k0: .2, h1: -.3, k1: .2, ax0: -14, ay0: -6, ax1: 30, ay1: -24, wa: -2.4 }); break;
      case 'eat': { const b = Math.sin(k * Math.PI * 3) * 4; p = P({ lean: .02, head: .1, h0: .1, k0: .1, h1: -.1, k1: .1, ax0: 6, ay0: 40, ax1: 14, ay1: -10 + b, wa: -1.2 }); break; }
      case 'kneel': p = P({ by: 30, lean: .2, h0: 1.4, k0: 2.6, h1: -.1, k1: 1.6, ax0: 20, ay0: 40, ax1: 30, ay1: 40, wa: -1.2 }); break;
      case 'give': p = P({ lean: .06, h0: .1, k0: .1, h1: -.1, k1: .1, ax0: 6, ay0: 40, ax1: 34, ay1: 18, wa: 1.45 }); break;
      case 'wrap': p = P({ lean: .1, h0: .1, k0: .1, h1: -.1, k1: .1, ax0: 24, ay0: 22, ax1: 30, ay1: 20, wa: -1.3 }); break;
      case 'cheer': { const b = Math.sin(T * 6 + (a.seed || 0)) * 6; p = P({ by: Math.min(0, b) * .5, lean: -.04, h0: .05, k0: .05, h1: -.05, k1: .05, ax0: -6, ay0: -30 + b, ax1: 12, ay1: -34 - b, wa: -2.6 }); break; }
      default: p = P({});
    }
    if (a.lookUp) p.head = -0.25;
    return p;
  };
  function swingCurve(k) { return k < .35 ? U.easeIn(k / .35) * .25 : .25 + U.easeOut((k - .35) / .65) * .75; }
  function handsOnArc(p, ang, r) { p.ax1 = Math.cos(ang) * r + 8; p.ay1 = Math.sin(ang) * r + 18; p.ax0 = p.ax1 - Math.cos(ang) * 16 - 4; p.ay0 = p.ay1 - Math.sin(ang) * 16 + 4; }
  function holdIdle(p, w, b) {
    if (w === 'staff') { p.ax1 = 16; p.ay1 = 34 + b * .5; p.ax0 = 6; p.ay0 = 40 + b * .5; p.wa = -1.22; }
    else if (w === 'rifle') { p.ax1 = 22; p.ay1 = 30; p.ax0 = 6; p.ay0 = 34; p.wa = -.4; }
    else if (w === 'baton' || w === 'club') { p.ax1 = 12; p.ay1 = 42; p.ax0 = 0; p.ay0 = 40; p.wa = .9; }
    else if (w === 'cane') { p.ax1 = 18; p.ay1 = 36; p.ax0 = -2; p.ay0 = 40; p.wa = 1.45; }
    else { p.ax0 = -4; p.ay0 = 42; p.ax1 = 6; p.ay1 = 42; }
  }
  function holdAir(p, w) { if (w === 'rifle') { p.ax1 = 22; p.ay1 = 26; p.ax0 = 6; p.ay0 = 30; p.wa = -.5; } }

  Rig.blend = function (cur, tgt, k) { for (const key in tgt) cur[key] = cur[key] === undefined ? tgt[key] : cur[key] + (tgt[key] - cur[key]) * k; return cur; };

  /* ---- drawing ---- */
  function lim(x, ax, ay, bx, by, wa, wb, col, dark, light) {
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const g = x.createLinearGradient(ax + nx * wa, ay + ny * wa, ax - nx * wa, ay - ny * wa);
    g.addColorStop(0, dark); g.addColorStop(.45, col); g.addColorStop(.85, col); g.addColorStop(1, light);
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(ax + nx * wa, ay + ny * wa); x.lineTo(bx + nx * wb, by + ny * wb);
    x.arc(bx, by, wb, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true);
    x.lineTo(ax - nx * wa, ay - ny * wa);
    x.arc(ax, ay, wa, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true);
    x.fill();
  }
  const dir = (a) => [Math.sin(a), Math.cos(a)];
  function ik(sx, sy, tx, ty, l1, l2, bendSign) {
    let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy);
    const maxd = l1 + l2 - .01; if (d > maxd) { dx *= maxd / d; dy *= maxd / d; d = maxd; }
    const a = Math.atan2(dy, dx), c = U.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), b = Math.acos(c) * bendSign;
    const ex = sx + Math.cos(a + b) * l1, ey = sy + Math.sin(a + b) * l1;
    return [ex, ey, sx + dx, sy + dy];
  }
  function F(look, k, flash) { return flash ? '#f6f2ea' : look[k]; }
  function darker(c, f) { return c[0] === '#' ? U.shade(c, f) : c; }

  // a = actor: {x, y(feet), face, look, pose, flash, alpha, scarf[]}
  Rig.draw = function (x, a, camx, camy, T) {
    const L = a.look, s = L.scale * (a.sizeMul || 1) * Rig.GS, p = a.pose, fl = a.flash > 0, b = L.build;
    const sx = a.x - camx, sy = a.y - (camy || 0);
    if (sx < -200 || sx > 1480) return;
    x.save();
    if (a.alpha !== undefined && a.alpha < 1) x.globalAlpha = Math.max(0, a.alpha);
    // ground shadow
    if (!a.noShadow) {
      const air = U.clamp((a.ground !== undefined ? a.ground - a.y : 0) / 200, 0, 1);
      x.fillStyle = 'rgba(0,0,0,' + (.32 * (1 - air)).toFixed(3) + ')';
      x.beginPath(); x.ellipse(sx, (a.ground !== undefined ? a.ground : a.y) - (camy || 0), 26 * s * (1 - air * .5) * (p.rot ? 1.7 : 1), 6 * s, 0, 0, Math.PI * 2); x.fill();
    }
    x.translate(sx, sy); x.scale(a.face * s, s);
    if (p.rot) { x.translate(0, -4); x.rotate(p.rot); }
    const thigh = 30, shin = 30, torso = 42, up = 24, fore = 22;
    const hipY = -(thigh + shin) + p.by + (p.rot ? 0 : 0);
    const hip = [0, hipY];
    const [ldx, ldy] = [Math.sin(p.lean), -Math.cos(p.lean)];
    const sh = [hip[0] + ldx * torso, hip[1] + ldy * torso];
    const neck = [hip[0] + ldx * (torso + 6), hip[1] + ldy * (torso + 6)];
    const head = [neck[0] + Math.sin(p.lean + p.head) * 13 + 2, neck[1] - Math.cos(p.lean + p.head) * 13];
    // legs
    const leg = (h, k) => { const [d1x, d1y] = dir(h), knee = [hip[0] + d1x * thigh, hip[1] + d1y * thigh]; const [d2x, d2y] = dir(h - k), foot = [knee[0] + d2x * shin, knee[1] + d2y * shin]; return [knee, foot, h - k]; };
    const L0 = leg(p.h1, p.k1), L1 = leg(p.h0, p.k0);   // L0 = back leg
    // arms via IK (hands relative to shoulder, in torso-upright space)
    const arm = (hx, hy, back) => { const tx = sh[0] + hx, ty = sh[1] + hy; const r = ik(sh[0] + (back ? -3 : 3), sh[1] + 2, tx, ty, up, fore, 1); return r; };
    const A0 = arm(p.ax0, p.ay0, true), A1 = arm(p.ax1, p.ay1, false);
    const jacket = F(L, 'jacket', fl), jacketL = F(L, 'jacketL', fl), jd = fl ? '#ddd' : darker(L.jacket, .62);
    const pants = F(L, 'pants', fl), pd = fl ? '#ddd' : darker(L.pants, .6), pl = fl ? '#fff' : darker(L.pants, 1.3);
    const skin = F(L, 'skin', fl), skd = fl ? '#ddd' : darker(L.skin, .7), skl = fl ? '#fff' : darker(L.skin, 1.15);
    const boots = F(L, 'boots', fl);
    const robe = L.robe;
    // back arm (behind body)
    lim(x, sh[0] - 3, sh[1] + 2, A0[0], A0[1], 6.5 * b, 5.5 * b, darker(jacket, .8), darker(jd, .8), darker(jacket, .9));
    lim(x, A0[0], A0[1], A0[2], A0[3], 5.5 * b, 4.5, darker(jacket, .8), darker(jd, .8), darker(jacket, .9));
    x.fillStyle = darker(skin, .8); Art.circle(x, A0[2], A0[3], 4.4);
    // back leg
    const drawLeg = (Lg, back) => {
      const c = back ? darker(pants, .78) : pants, d = back ? darker(pd, .8) : pd, l = back ? darker(pants, .95) : pl;
      lim(x, hip[0] + (back ? -3 : 3), hip[1], Lg[0][0], Lg[0][1], 8.5 * b, 7 * b, c, d, l);
      lim(x, Lg[0][0], Lg[0][1], Lg[1][0], Lg[1][1], 7 * b, 5.5, c, d, l);
      x.save(); x.translate(Lg[1][0], Lg[1][1]); x.rotate(-(Lg[2]) * .2);
      x.fillStyle = back ? darker(boots, .75) : boots; Art.rr(x, -6, -5, 19, 9, 4);
      x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(-4, -5, 14, 2); x.restore();
    };
    if (!robe || !L.robeLong) drawLeg(L0, true);
    if (!robe || !L.robeLong) drawLeg(L1, false);
    // scarf tail behind body (cloth physics, world space -> local)
    if (a.scarf && (L.scarf)) drawScarfTail(x, a, s);
    // torso
    x.save(); x.translate(hip[0], hip[1]); x.rotate(p.lean);
    const tw = 15 * b, tw2 = 17 * b;
    if (robe) {
      const rg = x.createLinearGradient(-tw2, 0, tw2, 0); rg.addColorStop(0, fl ? '#ddd' : darker(robe, .7)); rg.addColorStop(.6, fl ? '#eee' : robe); rg.addColorStop(1, fl ? '#fff' : L.robeL);
      x.fillStyle = rg; x.beginPath(); x.moveTo(-tw2, -torso + 2); x.lineTo(tw2, -torso + 2); x.lineTo(tw2 + 8, (L.robeLong ? 58 : 44)); x.lineTo(-tw2 - 6, (L.robeLong ? 58 : 44)); x.fill();
      x.strokeStyle = 'rgba(0,0,0,.15)'; x.lineWidth = 1.2; for (let i = -1; i <= 1; i++) { x.beginPath(); x.moveTo(i * 6, -torso + 10); x.lineTo(i * 9, 50); x.stroke(); }
    }
    const tg = x.createLinearGradient(-tw, 0, tw2, 0); tg.addColorStop(0, jd); tg.addColorStop(.55, jacket); tg.addColorStop(1, jacketL);
    x.fillStyle = tg;
    x.beginPath(); x.moveTo(-tw, 2); x.quadraticCurveTo(-tw - 2, -torso * .5, -tw + 1, -torso - 2); x.lineTo(tw2 - 2, -torso - 2); x.quadraticCurveTo(tw2 + 2, -torso * .5, tw, 4); x.closePath(); x.fill();
    if (L.camo && !fl) { x.save(); x.clip(); x.globalAlpha = .35; const R = U.rng(5); for (let i = 0; i < 14; i++) { x.fillStyle = R() < .5 ? '#3c4034' : '#8a8a6a'; Art.ell(x, -tw + R() * (tw + tw2), -torso + R() * torso, 5 + R() * 5, 3 + R() * 3, R() * 3); } x.restore(); }
    if (L.vest && !fl) { x.fillStyle = L.vest; Art.rr(x, -tw + 3, -torso + 8, tw + tw2 - 8, torso - 14, 4); x.fillStyle = 'rgba(0,0,0,.25)'; Art.rr(x, 2, -torso + 18, 9, 10, 2); Art.rr(x, -10, -torso + 18, 9, 10, 2); }
    if (L.coat && !fl) { x.fillStyle = darker(jacket, .8); x.beginPath(); x.moveTo(-tw, 0); x.lineTo(tw, 0); x.lineTo(tw + 6, 22); x.lineTo(-tw - 4, 22); x.fill(); x.fillStyle = '#c9a54a'; for (let i = 0; i < 3; i++) Art.circle(x, 6, -torso + 10 + i * 11, 1.8); }
    // belt
    x.fillStyle = fl ? '#ccc' : L.belt; x.fillRect(-tw, -4, tw + tw2 - 1, 6);
    x.fillStyle = fl ? '#fff' : '#a08a5a'; x.fillRect(3, -4, 6, 6);
    if (L.epaulette && !fl) { x.fillStyle = L.epaulette; Art.rr(x, -6, -torso - 4, 18, 5, 2); }
    x.restore();
    // scarf wrap around the neck
    if (L.scarf && L.head !== 'shemagh') {
      x.fillStyle = fl ? '#fff' : L.scarf; Art.ell(x, neck[0], neck[1] + 4, 11 * b, 6, p.lean);
      if (!fl) { x.strokeStyle = L.scarfStripe; x.lineWidth = 1.5; x.beginPath(); x.ellipse(neck[0], neck[1] + 4, 9 * b, 4, p.lean, 0, Math.PI); x.stroke(); }
    }
    // head
    drawHead(x, L, head, p.lean + p.head, fl, skin, skd, skl, a);
    // front leg is drawn above the robe for long robes? (robeLong hides legs)
    if (robe && L.robeLong) { /* legs hidden under the long dress */ x.fillStyle = boots; Art.rr(x, L1[1][0] - 5, L1[1][1] - 5, 16, 8, 4); Art.rr(x, L0[1][0] - 5, L0[1][1] - 5, 16, 8, 4); }
    // weapon (behind the front arm)
    drawWeapon(x, L, a, A1, p, fl);
    // front arm
    lim(x, sh[0] + 3, sh[1] + 2, A1[0], A1[1], 7 * b, 6 * b, jacket, jd, jacketL);
    lim(x, A1[0], A1[1], A1[2], A1[3], 6 * b, 4.8, jacket, jd, jacketL);
    x.fillStyle = skin; Art.circle(x, A1[2], A1[3], 4.8); x.fillStyle = skl; Art.circle(x, A1[2] + 1.2, A1[3] - 1.2, 1.8);
    // shield (in front of everything)
    if (L.shield && a.shieldUp !== undefined) drawShield(x, a, sh, A1, fl);
    x.restore();
    // remember the neck in world space for the scarf
    a._neck = toWorld(a, neck, s);
    a._head = toWorld(a, head, s);
    a._hand = toWorld(a, [A1[2], A1[3]], s);
  };
  function toWorld(a, pt, s) {
    let px = pt[0], py = pt[1];
    if (a.pose.rot) { py += 4; const c = Math.cos(a.pose.rot), sn = Math.sin(a.pose.rot); const qx = px * c - py * sn, qy = px * sn + py * c; px = qx; py = qy - 4; }
    return [a.x + px * a.face * s, a.y + py * s];
  }
  function drawHead(x, L, h, ang, fl, skin, skd, skl, a) {
    x.save(); x.translate(h[0], h[1]); x.rotate(ang * .6);
    // neck
    x.fillStyle = skd; x.fillRect(-4, 6, 8, 8);
    // head shape
    const g = x.createLinearGradient(-11, 0, 11, 0); g.addColorStop(0, skd); g.addColorStop(.6, skin); g.addColorStop(1, skl);
    x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 10.5, 12, 0, 0, Math.PI * 2); x.fill();
    // nose + jaw
    x.fillStyle = skin; x.beginPath(); x.moveTo(9, -2); x.lineTo(13.5, 3); x.lineTo(9, 4.5); x.fill();
    // ear
    x.fillStyle = skd; Art.ell(x, -2, 1, 2.6, 3.4, 0);
    // eye + brow
    if (!fl) { x.fillStyle = '#1a1412'; Art.ell(x, 6, -2, 1.3, 1.6, 0); x.fillStyle = L.old ? '#cfc8bc' : L.hair; x.fillRect(3.5, -5.5, 6, 1.6); }
    // beard / mustache
    if (L.beard && !fl) { x.fillStyle = L.beard; x.beginPath(); x.moveTo(-3, 3); x.quadraticCurveTo(0, 15, 9, 10); x.lineTo(12, 5); x.quadraticCurveTo(7, 8, 4, 6); x.quadraticCurveTo(1, 4, -3, 3); x.fill(); }
    if (L.mustache && !fl) { x.fillStyle = L.mustache; Art.rr(x, 6, 4.2, 7, 2.4, 1); }
    // headgear
    const hc = (k) => fl ? '#fff' : L[k];
    switch (L.head) {
      case 'scarf': // keffiyeh-style wrap, light cloth with red pattern
        x.fillStyle = hc('scarf'); x.beginPath(); x.ellipse(-1, -5, 12, 9, -.1, Math.PI * .9, Math.PI * 2.1); x.fill();
        x.fillRect(-12, -6, 6, 16);
        if (!fl) { x.strokeStyle = L.scarfStripe; x.lineWidth = 1.2; for (let i = 0; i < 3; i++) { x.beginPath(); x.ellipse(-1, -5, 11 - i * 3, 8 - i * 2.4, -.1, Math.PI * 1.05, Math.PI * 1.95); x.stroke(); } }
        x.fillStyle = hc('hair'); x.fillRect(4, -8, 6, 2);
        break;
      case 'cap': x.fillStyle = hc('cap'); x.beginPath(); x.ellipse(0, -6, 11, 7, 0, Math.PI, 0); x.fill(); x.fillRect(6, -7, 10, 2.6); break;
      case 'helmet': {
        const hg = x.createLinearGradient(-12, 0, 12, 0); hg.addColorStop(0, fl ? '#ddd' : U.shade(L.helmet, .7)); hg.addColorStop(1, fl ? '#fff' : U.shade(L.helmet, 1.3));
        x.fillStyle = hg; x.beginPath(); x.ellipse(0, -5, 13, 10, 0, Math.PI, 0); x.fill(); x.fillRect(-13, -6, 26, 3);
        if (!fl) { x.strokeStyle = '#222'; x.lineWidth = 1; x.beginPath(); x.moveTo(-6, -3); x.lineTo(5, 9); x.stroke(); }
        break;
      }
      case 'riot': {
        x.fillStyle = fl ? '#fff' : L.helmet; x.beginPath(); x.ellipse(0, -3, 13.5, 12, 0, Math.PI * .95, Math.PI * 2.05); x.fill();
        x.fillStyle = fl ? '#fff' : 'rgba(150,180,210,.45)'; x.beginPath(); x.moveTo(4, -6); x.lineTo(15, -4); x.lineTo(14, 8); x.lineTo(5, 8); x.fill();
        break;
      }
      case 'beret': x.fillStyle = hc('beret'); x.beginPath(); x.ellipse(-2, -8, 13, 6, -.2, 0, Math.PI * 2); x.fill(); x.fillStyle = fl ? '#fff' : '#d6b04a'; Art.circle(x, 6, -9, 2); x.fillStyle = hc('hair'); x.fillRect(-10, -5, 4, 8); break;
      case 'shemagh':
        x.fillStyle = hc('shemagh'); x.beginPath(); x.moveTo(-13, 14); x.quadraticCurveTo(-14, -14, 0, -13); x.quadraticCurveTo(12, -12, 11, -4); x.lineTo(7, -5); x.quadraticCurveTo(-4, -6, -6, 16); x.fill();
        x.fillStyle = hc('agal'); x.fillRect(-11, -10, 20, 2.6);
        break;
      case 'hijab':
        x.fillStyle = hc('hijab'); x.beginPath(); x.moveTo(-13, 16); x.quadraticCurveTo(-15, -14, 2, -13); x.quadraticCurveTo(13, -11, 11, 2); x.quadraticCurveTo(10, 10, 4, 12); x.lineTo(2, 8); x.quadraticCurveTo(7, 4, 6, -4); x.quadraticCurveTo(-4, -7, -5, 16); x.fill();
        break;
      default: x.fillStyle = hc('hair'); x.beginPath(); x.ellipse(-1, -6, 10.5, 7, -.1, Math.PI * .85, Math.PI * 2.05); x.fill();
    }
    // the KO stars
    if (a.stars) { x.rotate(-ang * .6); x.fillStyle = '#ffd36a'; for (let i = 0; i < 3; i++) { const q = a.T * 6 + i * 2.1; Art.circle(x, Math.cos(q) * 14, -18 + Math.sin(q) * 4, 2.4); } }
    x.restore();
  }
  function drawWeapon(x, L, a, A1, p, fl) {
    const w = a.weaponOverride !== undefined ? a.weaponOverride : L.weapon;
    if (!w) return;
    const hx = A1[2], hy = A1[3], ang = p.wa, c = Math.cos(ang), s = Math.sin(ang);
    x.save(); x.translate(hx, hy); x.rotate(ang);
    if (w === 'staff') {
      const g = x.createLinearGradient(0, -3, 0, 3); g.addColorStop(0, fl ? '#fff' : '#b38a5c'); g.addColorStop(1, fl ? '#ddd' : '#6e4f30');
      x.fillStyle = g; Art.rr(x, -36, -2.6, 92, 5.2, 2.6);
      if (!fl) { x.fillStyle = '#e4dccb'; x.fillRect(-6, -3, 12, 6); x.strokeStyle = '#9c2f2f'; x.lineWidth = 1; for (let i = -4; i < 6; i += 3) { x.beginPath(); x.moveTo(i, -3); x.lineTo(i + 2, 3); x.stroke(); } }
    } else if (w === 'pistol') {
      x.fillStyle = fl ? '#fff' : '#22252b'; x.fillRect(-2, -4, 18, 6); x.fillStyle = fl ? '#ddd' : '#33363d'; x.save(); x.rotate(1.2); x.fillRect(0, -3, 10, 6); x.restore();
    } else if (w === 'rifle') {
      x.fillStyle = fl ? '#fff' : '#2a2b2e'; x.fillRect(-26, -3, 64, 5); x.fillStyle = fl ? '#ddd' : '#5a4030'; x.fillRect(-36, -3, 14, 8); x.fillRect(-4, 2, 6, 10);
      x.fillStyle = fl ? '#ddd' : '#1a1b1e'; x.fillRect(6, 2, 5, 9);
    } else if (w === 'baton') {
      x.fillStyle = fl ? '#fff' : '#1f2024'; Art.rr(x, -8, -3, 48, 6, 3); x.fillStyle = fl ? '#ddd' : '#3a3b40'; x.fillRect(-8, -3, 10, 6);
    } else if (w === 'club') {
      x.fillStyle = fl ? '#fff' : '#2a2420'; x.beginPath(); x.moveTo(-10, -3); x.lineTo(54, -6); x.lineTo(56, 6); x.lineTo(-10, 3); x.fill(); x.fillStyle = fl ? '#ddd' : '#6a5a40'; x.fillRect(-10, -3.5, 12, 7);
    } else if (w === 'cane') {
      x.strokeStyle = fl ? '#fff' : '#6a4a2c'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.moveTo(-8, 0); x.lineTo(64, 0); x.stroke(); x.beginPath(); x.arc(-8, -6, 6, Math.PI * .5, Math.PI * 1.6); x.stroke();
    } else if (w === 'olives') {
      x.fillStyle = '#4a6a3a'; Art.circle(x, 4, -4, 4); x.fillStyle = '#5b7f45'; Art.circle(x, -2, -2, 3.6); Art.circle(x, 8, 2, 3.6);
    }
    x.restore();
    if (w === 'staff') { a._tip = [hx + c * 56, hy + s * 56]; }
  }
  function drawShield(x, a, sh, A1, fl) {
    const up = a.shieldUp;   // 1 = raised in front, 0 = lowered at the side
    x.save();
    const cx = U.lerp(sh[0] + 6, sh[0] + 22, up), cy = U.lerp(sh[1] + 58, sh[1] + 26, up), ang = U.lerp(.9, 0, up);
    x.translate(cx, cy); x.rotate(ang);
    const g = x.createLinearGradient(-6, 0, 10, 0); g.addColorStop(0, fl ? '#fff' : '#5c6a80'); g.addColorStop(.5, fl ? '#fff' : '#9fb0c8'); g.addColorStop(1, fl ? '#fff' : '#d6e0ee');
    x.fillStyle = g; Art.rr(x, -5, -38, 14, 76, 4);
    if (!fl) { x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(4, -34, 2.5, 68); x.fillStyle = 'rgba(20,24,34,.7)'; x.fillRect(-5, -6, 14, 4); }
    x.restore();
  }
  // ---- scarf cloth (verlet) ----
  Rig.initScarf = function (a) { a.scarf = []; for (let i = 0; i < 6; i++) a.scarf.push({ x: a.x, y: a.y - 100, px: a.x, py: a.y - 100 }); };
  Rig.updateScarf = function (a, dt, wind) {
    if (!a.scarf || !a._neck) return;
    const pts = a.scarf, seg = 7 * (a.look.scale || 1) * Rig.GS;
    pts[0].x = a._neck[0] - a.face * 6; pts[0].y = a._neck[1] + 2; pts[0].px = pts[0].x; pts[0].py = pts[0].y;
    const g = 600 * dt * dt, wx = (wind || 0) * dt * dt;
    for (let i = 1; i < pts.length; i++) {
      const q = pts[i], vx = (q.x - q.px) * .9, vy = (q.y - q.py) * .9;
      q.px = q.x; q.py = q.y; q.x += vx + wx * (1 + Math.sin(a.T * 7 + i) * .6); q.y += vy + g;
    }
    for (let it = 0; it < 3; it++) for (let i = 1; i < pts.length; i++) {
      const a1 = pts[i - 1], b1 = pts[i], dx = b1.x - a1.x, dy = b1.y - a1.y, d = Math.hypot(dx, dy) || 1, k = (d - seg) / d;
      if (i === 1) { b1.x -= dx * k; b1.y -= dy * k; } else { a1.x += dx * k * .5; a1.y += dy * k * .5; b1.x -= dx * k * .5; b1.y -= dy * k * .5; }
    }
  };
  function drawScarfTail(x, a, s) {
    const pts = a.scarf; if (!pts || !a._neck) return;
    x.save(); x.scale(1 / s, 1 / s); x.scale(a.face, 1);
    if (a.pose.rot) { x.restore(); return; }
    const toL = q => [q.x - a.x, q.y - a.y];
    x.fillStyle = a.flash > 0 ? '#fff' : a.look.scarf;
    x.beginPath();
    const L = pts.map(toL);
    for (let i = 0; i < L.length; i++) { const w = 4.5 - i * .55; const q = L[i]; if (i === 0) x.moveTo(q[0], q[1] - w); else x.lineTo(q[0], q[1] - w); }
    for (let i = L.length - 1; i >= 0; i--) { const w = 4.5 - i * .55; const q = L[i]; x.lineTo(q[0], q[1] + w); }
    x.fill();
    if (a.flash <= 0) { x.strokeStyle = a.look.scarfStripe; x.lineWidth = 1.2; x.beginPath(); L.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); }
    x.restore();
  }

  // portrait (for the recruitment office)
  Rig.portrait = function (lookName, w, h, yk, zk) {
    const c = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.scale(d, d);
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a2f4a'); g.addColorStop(1, '#151829'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const rg = x.createRadialGradient(w * .7, h * .3, 0, w * .7, h * .3, w); rg.addColorStop(0, 'rgba(255,190,120,.35)'); rg.addColorStop(1, 'rgba(255,190,120,0)'); x.fillStyle = rg; x.fillRect(0, 0, w, h);
    const a = { x: w * .5, y: h * (yk || 1.55), face: 1, look: Rig.LOOKS[lookName], pose: Rig.pose({ anim: 'idle', look: Rig.LOOKS[lookName] }, 0), flash: 0, noShadow: true, sizeMul: (zk || 2.1) * (h / 130) / Rig.GS };
    Rig.draw(x, a, 0, 0, 0);
    return c;
  };
})();
