/* Programmed painted art: sky, parallax layers, props, light and atmosphere.
   Everything is drawn once into cached canvases, then composed each frame.
   Light goes from blue pre-dawn (t=0) to gold sunrise (t=1). */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, W = C.view.w, H = C.view.h, G = C.view.ground;
  const Art = FAS.Art = { ready: false, sprites: {}, layers: {}, cs: 1 };
  const TW = 1600;   // tile width of parallax layers (logical px)

  /* ================= LIGHT ================= */
  function keyed(keys, t) {
    if (t <= keys[0][0]) return U.hex(keys[0][1]);
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
      const a = keys[i - 1], b = keys[i], k = (t - a[0]) / (b[0] - a[0]);
      return U.mix(U.hex(a[1]), U.hex(b[1]), U.ease(k));
    }
    return U.hex(keys[keys.length - 1][1]);
  }
  function keyedN(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return U.lerp(a[1], b[1], U.ease((t - a[0]) / (b[0] - a[0]))); }
    return keys[keys.length - 1][1];
  }
  const K = {
    top: [[0, '#04081a'], [0.3, '#0b1638'], [0.55, '#26356e'], [0.78, '#5a73b4'], [1, '#86a6dc']],
    mid: [[0, '#0c1534'], [0.3, '#1d2858'], [0.55, '#5a5590'], [0.78, '#d88f80'], [1, '#ffc58f']],
    hor: [[0, '#1a2650'], [0.3, '#323a70'], [0.55, '#b07a86'], [0.78, '#ffb070'], [1, '#ffe0a8']],
    fog: [[0, '#23305e'], [0.35, '#3b4377'], [0.6, '#9a8098'], [0.8, '#e6ad8c'], [1, '#f7d8b0']],
    tint: [[0, '#14205a'], [0.4, '#2c2a64'], [0.65, '#9a5a6a'], [0.85, '#ff9848'], [1, '#ffb45a']],
    dark: [[0, 0.42], [0.3, 0.34], [0.6, 0.18], [0.85, 0.04], [1, 0]],
    darkPlane: [[0, 0.3], [0.3, 0.24], [0.6, 0.12], [0.85, 0.02], [1, 0]],
    tintA: [[0, 0.34], [0.4, 0.28], [0.7, 0.16], [1, 0.12]]
  };
  Art.light = function (t, fogBase) {
    t = U.clamp(t, 0, 1);
    return {
      t, top: keyed(K.top, t), mid: keyed(K.mid, t), hor: keyed(K.hor, t), fog: keyed(K.fog, t), tint: keyed(K.tint, t),
      dark: keyedN(K.dark, t), darkPlane: keyedN(K.darkPlane, t), tintA: keyedN(K.tintA, t),
      glow: U.clamp(1 - t * 1.25, 0, 1), stars: U.clamp(1 - t * 2.2, 0, 1),
      sun: U.clamp((t - 0.5) * 2, 0, 1), rays: U.clamp((t - 0.55) * 2.4, 0, 1),
      fogAmt: fogBase === undefined ? U.lerp(1, 0.35, U.clamp((t - 0.5) * 2, 0, 1)) : fogBase
    };
  };

  /* ================= CANVAS HELPERS ================= */
  function mk(w, h) {
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * Art.cs)); c.height = Math.max(1, Math.ceil(h * Art.cs));
    const x = c.getContext('2d'); x.setTransform(Art.cs, 0, 0, Art.cs, 0, 0); x.lw = w; x.lh = h; return x;
  }
  function circle(x, c, y, r) { x.beginPath(); x.arc(c, y, r, 0, Math.PI * 2); x.fill(); }
  function ell(x, cx, cy, rx, ry, rot) { x.beginPath(); x.ellipse(cx, cy, Math.max(.1, rx), Math.max(.1, ry), rot || 0, 0, Math.PI * 2); x.fill(); }
  function rr(x, a, b, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); x.fill(); }
  Art.rr = rr; Art.circle = circle; Art.ell = ell;
  // texture: many soft strokes
  function strokes(x, R, x0, y0, w, h, col, n, len, a, ang) {
    x.save(); x.strokeStyle = col; x.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const px = x0 + R() * w, py = y0 + R() * h, l = len * (0.5 + R()), an = (ang || 0) + (R() - 0.5) * 0.5;
      x.globalAlpha = a * (0.4 + R() * 0.6); x.lineWidth = 0.6 + R() * 1.6;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); x.stroke();
    }
    x.restore();
  }
  // seamless ridge across a tile, integer frequencies so it wraps
  function ridgeY(xx, base, parts) { let y = base; for (const [amp, k, ph] of parts) y -= amp * Math.sin(xx / TW * Math.PI * 2 * k + ph); return y; }
  function wrapDraw(x, px, w, fn) { fn(px); if (px + w > TW) fn(px - TW); if (px < 0) fn(px + TW); }

  /* ================= TREES, HOUSES (shared painters) ================= */
  function oliveTree(x, R, cx, gy, s, tone) {
    tone = tone || {};
    const trunk = tone.trunk || '#5a4636', trunkL = tone.trunkL || '#8a6e55';
    const dk = tone.dk || '#2e3f33', md = tone.md || '#53684b', lt = tone.lt || '#8c9f78', sil = tone.sil || '#c5cfb6';
    x.save(); x.translate(cx, gy); x.scale(s, s);
    // twisted trunk
    const lean = (R() - 0.5) * 30;
    x.fillStyle = trunk;
    x.beginPath(); x.moveTo(-22, 0); x.bezierCurveTo(-18, -30, -30 + lean * .3, -55, -8 + lean * .5, -92);
    x.lineTo(6 + lean * .5, -92); x.bezierCurveTo(14, -60, 30, -30, 24, 0); x.closePath(); x.fill();
    // trunk light side + bark lines
    x.fillStyle = trunkL; x.globalAlpha = .55;
    x.beginPath(); x.moveTo(8, 0); x.bezierCurveTo(16, -30, 10, -60, 4 + lean * .5, -90); x.lineTo(6 + lean * .5, -92); x.bezierCurveTo(14, -60, 30, -30, 24, 0); x.fill();
    x.globalAlpha = 1; x.strokeStyle = 'rgba(30,20,15,.45)'; x.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) { x.beginPath(); const bx = -14 + i * 6; x.moveTo(bx, -2); x.bezierCurveTo(bx + 3, -30, bx - 4 + lean * .2, -55, bx + lean * .4, -80 - R() * 10); x.stroke(); }
    // branches
    x.strokeStyle = trunk; x.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.5 + (R() - .5) * .3, l = 40 + R() * 40;
      x.lineWidth = 6 - i * .6; x.beginPath(); x.moveTo(lean * .5, -86); x.quadraticCurveTo(lean * .5 + Math.cos(a) * l * .5, -86 + Math.sin(a) * l * .3, lean * .5 + Math.cos(a) * l, -86 + Math.sin(a) * l * .8); x.stroke();
    }
    // canopy: a few loose lobes, filled with thousands of small leaves (olive leaves are long, thin and silver underneath)
    const cx0 = lean * .5, lobes = [];
    const nL = 5 + (R() * 3 | 0);
    for (let i = 0; i < nL; i++) {
      const u = i / (nL - 1) - .5;
      lobes.push({ x: cx0 + u * 150 + (R() - .5) * 26, y: -128 - (1 - Math.abs(u) * 2) * 30 - R() * 20, rx: 34 + R() * 24, ry: 24 + R() * 16 });
    }
    const inLobe = () => { const L = lobes[(R() * lobes.length) | 0], a = R() * Math.PI * 2, r = Math.sqrt(R()) * .98; return [L.x + Math.cos(a) * L.rx * r, L.y + Math.sin(a) * L.ry * r, L, r]; };
    // dark mass with a ragged edge
    x.fillStyle = dk;
    for (const L of lobes) ell(x, L.x, L.y + 5, L.rx * 1.02, L.ry * .95, 0);
    for (let i = 0; i < 260; i++) { const [px, py] = inLobe(); ell(x, px, py + 4, 5 + R() * 4, 2.4, R() * 3); }
    // sky holes
    x.save(); x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) { const [px, py, L, r] = inLobe(); if (r > .55) ell(x, px, py, 3 + R() * 5, 2 + R() * 3, R() * 3); }
    x.restore();
    // leaves: colour by height and by side (light from the right, the east)
    for (let i = 0; i < 1100; i++) {
      const [px, py, L] = inLobe();
      const up = U.clamp((L.y - py) / L.ry * .5 + .5, 0, 1), side = U.clamp((px - L.x) / L.rx * .5 + .5, 0, 1), k = up * .6 + side * .4 + (R() - .5) * .3;
      x.fillStyle = k > .72 ? lt : k > .38 ? md : dk;
      x.globalAlpha = .7 + R() * .3;
      ell(x, px, py, 3.2 + R() * 2.2, 1.2 + R() * .6, -.6 + (R() - .5) * 1.4);
    }
    // silver undersides catching the light
    x.fillStyle = sil;
    for (let i = 0; i < 220; i++) { const [px, py, L] = inLobe(); if (px < L.x - L.rx * .2 && R() < .6) continue; x.globalAlpha = .35 + R() * .45; ell(x, px, py, 2.6, .9, R() * 3); }
    x.globalAlpha = 1;
    x.restore();
  }
  Art.oliveTree = oliveTree;
  // stone house, bottom-left at (bx, gy). returns window list for night glow
  function stoneHouse(x, R, bx, gy, w, h, o) {
    o = o || {}; const lights = [];
    const wall = o.wall || '#cdbb9c', wallD = o.wallD || '#a8946f', line = 'rgba(80,60,40,.18)';
    const top = gy - h;
    const g = x.createLinearGradient(0, top, 0, gy); g.addColorStop(0, wall); g.addColorStop(1, wallD);
    x.fillStyle = g; x.fillRect(bx, top, w, h);
    // light on the right side
    const lg = x.createLinearGradient(bx, 0, bx + w, 0); lg.addColorStop(0, 'rgba(0,0,0,.12)'); lg.addColorStop(.7, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(255,240,210,.18)');
    x.fillStyle = lg; x.fillRect(bx, top, w, h);
    // stone blocks
    x.strokeStyle = line; x.lineWidth = 1;
    for (let yy = top + 14, row = 0; yy < gy; yy += 14, row++) {
      x.beginPath(); x.moveTo(bx, yy); x.lineTo(bx + w, yy); x.stroke();
      for (let xx = bx + (row % 2 ? 12 : 26); xx < bx + w; xx += 28 + R() * 10) { x.beginPath(); x.moveTo(xx, yy - 14); x.lineTo(xx, yy); x.stroke(); }
    }
    strokes(x, R, bx, top, w, h, 'rgba(60,45,30,1)', w * h / 260, 6, .12);
    // parapet + roof edge
    x.fillStyle = U.shade(wall, .82); x.fillRect(bx - 4, top - 10, w + 8, 12);
    x.fillStyle = 'rgba(255,245,220,.35)'; x.fillRect(bx - 4, top - 10, w + 8, 2);
    if (o.tank) { x.fillStyle = '#6b6f78'; rr(x, bx + w * .65, top - 40, 34, 28, 6); x.fillStyle = '#4b4f58'; x.fillRect(bx + w * .65 + 4, top - 14, 4, 6); x.fillRect(bx + w * .65 + 26, top - 14, 4, 6); }
    if (o.rebar) { x.strokeStyle = '#4a3a30'; x.lineWidth = 2; for (let i = 0; i < 4; i++) { const rx = bx + 10 + R() * (w - 20); x.beginPath(); x.moveTo(rx, top - 10); x.lineTo(rx + (R() - .5) * 8, top - 28 - R() * 14); x.stroke(); } }
    // door
    if (o.door !== false) {
      const dw = 34, dh = Math.min(64, h * .5), dx = bx + (o.doorX !== undefined ? o.doorX : w * .3);
      x.fillStyle = '#2b211b'; x.beginPath(); x.moveTo(dx, gy); x.lineTo(dx, gy - dh + dw / 2); x.arc(dx + dw / 2, gy - dh + dw / 2, dw / 2, Math.PI, 0); x.lineTo(dx + dw, gy); x.fill();
      x.fillStyle = o.doorCol || '#5d4330'; x.fillRect(dx + 4, gy - dh + 18, dw - 8, dh - 18);
      x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1; for (let i = 1; i < 3; i++) { x.beginPath(); x.moveTo(dx + 4 + i * (dw - 8) / 3, gy - dh + 18); x.lineTo(dx + 4 + i * (dw - 8) / 3, gy); x.stroke(); }
    }
    // windows
    const nw = Math.max(1, Math.floor(w / 70)), floors = Math.max(1, Math.floor(h / 80));
    for (let f = 0; f < floors; f++) for (let i = 0; i < nw; i++) {
      const wx = bx + 18 + i * (w - 36) / nw + (w - 36) / nw / 2 - 11, wy = top + 22 + f * 80;
      if (o.door !== false && f === floors - 1 && Math.abs(wx - (bx + (o.doorX !== undefined ? o.doorX : w * .3))) < 40) continue;
      x.fillStyle = '#1b1820'; x.beginPath(); x.moveTo(wx, wy + 30); x.lineTo(wx, wy + 9); x.arc(wx + 11, wy + 9, 11, Math.PI, 0); x.lineTo(wx + 22, wy + 30); x.fill();
      x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(wx + 2, wy + 12, 8, 16);
      x.strokeStyle = U.shade(wall, .7); x.lineWidth = 2; x.beginPath(); x.moveTo(wx + 11, wy); x.lineTo(wx + 11, wy + 30); x.stroke();
      x.fillStyle = U.shade(wall, .75); x.fillRect(wx - 3, wy + 30, 28, 4);
      if (R() < (o.lit === undefined ? .35 : o.lit)) lights.push({ x: wx + 11 - bx, y: wy + 17 - gy, r: 34 });
    }
    return lights;
  }
  Art.stoneHouse = stoneHouse;
  function ruinCut(x, R, bx, gy, w, h) {
    const top = gy - h;
    x.save(); x.globalCompositeOperation = 'destination-out';
    x.beginPath(); x.moveTo(bx + w * (.35 + R() * .2), top - 12);
    let px = bx + w * .5;
    for (let i = 0; i < 7; i++) { px += w * .08; x.lineTo(px, top + R() * h * .45 + i * 6); }
    x.lineTo(bx + w + 10, top + h * (.3 + R() * .3)); x.lineTo(bx + w + 10, top - 20); x.closePath(); x.fill();
    for (let i = 0; i < 3; i++) { const hx = bx + 20 + R() * (w - 50), hy = top + 30 + R() * (h - 80); x.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, r = 8 + R() * 12; x.lineTo(hx + Math.cos(a) * r, hy + Math.sin(a) * r); } x.fill(); }
    x.restore();
    // rubble at the base
    for (let i = 0; i < 40; i++) {
      const rx = bx + w * .4 + R() * w * .75, ry = gy - R() * 26 * (1 - Math.abs(rx - (bx + w * .8)) / (w * .6)), s = 4 + R() * 10;
      x.fillStyle = R() < .5 ? '#a8946f' : '#8a7a60'; x.beginPath(); x.moveTo(rx - s, ry); x.lineTo(rx - s * .3, ry - s * .8); x.lineTo(rx + s * .7, ry - s * .5); x.lineTo(rx + s, ry); x.fill();
    }
    x.strokeStyle = '#4a3a30'; x.lineWidth = 1.6; for (let i = 0; i < 6; i++) { const rx = bx + w * .5 + R() * w * .4, ry = top + R() * h * .4; x.beginPath(); x.moveTo(rx, ry + 10); x.quadraticCurveTo(rx + 6, ry, rx + (R() - .5) * 20, ry - 14); x.stroke(); }
  }
  // concrete apartment block (Aleppo): floors, balconies, shutters, tanks; optionally shell-damaged
  function apartment(x, R, bx, gy, w, h, o) {
    o = o || {}; const lights = [], top = gy - h, fl = 58;
    const wall = o.wall || (R() < .5 ? '#c9bfae' : '#bdb3a2'), wallD = U.shade(wall, .78);
    const g = x.createLinearGradient(0, top, 0, gy); g.addColorStop(0, wall); g.addColorStop(1, wallD);
    x.fillStyle = g; x.fillRect(bx, top, w, h);
    const lg = x.createLinearGradient(bx, 0, bx + w, 0); lg.addColorStop(0, 'rgba(0,0,0,.16)'); lg.addColorStop(.75, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(255,240,210,.16)');
    x.fillStyle = lg; x.fillRect(bx, top, w, h);
    strokes(x, R, bx, top, w, h, 'rgba(60,50,40,1)', w * h / 300, 7, .1, Math.PI / 2);
    // stains running down from the roof
    for (let i = 0; i < 5; i++) { const sx = bx + R() * w, sl = 30 + R() * h * .5; const sg = x.createLinearGradient(0, top, 0, top + sl); sg.addColorStop(0, 'rgba(70,60,50,.25)'); sg.addColorStop(1, 'rgba(70,60,50,0)'); x.fillStyle = sg; x.fillRect(sx, top, 3 + R() * 6, sl); }
    const floors = Math.max(2, Math.floor((h - 70) / fl)), cols = Math.max(2, Math.floor(w / 52));
    for (let f = 0; f < floors; f++) {
      const fy = gy - 70 - (f + 1) * fl;
      x.fillStyle = U.shade(wall, .86); x.fillRect(bx, fy + fl - 4, w, 4); // floor slab line
      for (let c = 0; c < cols; c++) {
        const wx = bx + 10 + c * (w - 20) / cols + 4, ww = (w - 20) / cols - 12, wh = 30, wy = fy + 12;
        x.fillStyle = '#1d1b22'; x.fillRect(wx, wy, ww, wh);
        if (R() < .55) { x.fillStyle = R() < .5 ? '#7a8a8e' : '#8e7c64'; x.fillRect(wx, wy, ww, wh * (.3 + R() * .7)); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 1; for (let k = 3; k < wh; k += 4) { x.beginPath(); x.moveTo(wx, wy + k); x.lineTo(wx + ww, wy + k); x.stroke(); } }
        else if (R() < (o.lit === undefined ? .3 : o.lit)) { x.fillStyle = 'rgba(255,214,150,.55)'; x.fillRect(wx + 2, wy + 2, ww - 4, wh - 4); lights.push({ x: wx + ww / 2 - bx, y: wy + wh / 2 - gy, r: 30 }); }
        // balcony
        if ((c + f) % 2 === 0) { x.fillStyle = U.shade(wall, .7); x.fillRect(wx - 4, wy + wh + 2, ww + 8, 5); x.strokeStyle = U.shade(wall, .55); x.lineWidth = 1.2; for (let k = 0; k <= ww + 8; k += 5) { x.beginPath(); x.moveTo(wx - 4 + k, wy + wh + 2); x.lineTo(wx - 4 + k, wy + wh - 10); x.stroke(); } x.beginPath(); x.moveTo(wx - 4, wy + wh - 10); x.lineTo(wx + ww + 4, wy + wh - 10); x.stroke(); }
        if (R() < .18) { x.fillStyle = '#d8d8d2'; x.fillRect(wx + ww - 2, wy + 4, 12, 9); x.fillStyle = '#9a9a96'; x.fillRect(wx + ww, wy + 6, 8, 5); }
        if (R() < .12) { x.strokeStyle = '#4a4a4a'; x.lineWidth = .8; x.beginPath(); x.moveTo(wx, wy + wh - 6); x.lineTo(wx + ww, wy + wh - 4); x.stroke(); x.fillStyle = ['#b84a3a', '#3a6a9a', '#e0d6c0'][(R() * 3) | 0]; x.fillRect(wx + 3, wy + wh - 6, 5, 7); x.fillRect(wx + 12, wy + wh - 5, 4, 6); }
      }
    }
    // shop floor with shutters
    const sy = gy - 66;
    x.fillStyle = U.shade(wall, .7); x.fillRect(bx, sy - 6, w, 6);
    for (let c = 0; c < Math.max(1, Math.floor(w / 70)); c++) { const sx = bx + 8 + c * 70; x.fillStyle = '#5a5e64'; x.fillRect(sx, sy + 4, 56, 62); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 1; for (let k = 6; k < 62; k += 4) { x.beginPath(); x.moveTo(sx, sy + 4 + k); x.lineTo(sx + 56, sy + 4 + k); x.stroke(); } }
    // roof clutter
    x.fillStyle = U.shade(wall, .8); x.fillRect(bx - 3, top - 8, w + 6, 9);
    x.fillStyle = '#5c616b'; rr(x, bx + w * .2, top - 32, 30, 24, 5); x.fillStyle = '#2c2f36'; x.fillRect(bx + w * .6, top - 30, 2, 22); x.strokeStyle = '#2c2f36'; x.lineWidth = 2; x.beginPath(); x.arc(bx + w * .6 + 8, top - 30, 9, Math.PI * .6, Math.PI * 1.6); x.stroke();
    if (o.broken) {
      x.save(); x.globalCompositeOperation = 'destination-out';
      x.beginPath(); x.moveTo(bx + w * .55, top - 12); x.lineTo(bx + w * .62, top + 40); x.lineTo(bx + w * .78, top + 30); x.lineTo(bx + w * .9, top + 110); x.lineTo(bx + w + 6, top + 90); x.lineTo(bx + w + 6, top - 12); x.fill();
      for (let i = 0; i < 2; i++) { const hx = bx + 20 + R() * (w - 40), hy = top + 70 + R() * (h - 170); x.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, r = 10 + R() * 14; x.lineTo(hx + Math.cos(a) * r, hy + Math.sin(a) * r); } x.fill(); }
      x.restore();
      x.strokeStyle = '#4a3a30'; x.lineWidth = 1.6; for (let i = 0; i < 6; i++) { const rx = bx + w * .6 + R() * w * .35, ry = top + R() * 90; x.beginPath(); x.moveTo(rx, ry + 10); x.lineTo(rx + (R() - .5) * 18, ry - 12); x.stroke(); }
    }
    return lights;
  }
  Art.apartment = apartment;
  function minaret(x, cx, gy, h, col) {
    x.fillStyle = col || '#d4c4a6';
    x.fillRect(cx - 7, gy - h, 14, h);
    x.fillRect(cx - 12, gy - h * .72, 24, 6);
    x.fillRect(cx - 9, gy - h * .72 - 14, 18, 3);
    x.beginPath(); x.moveTo(cx - 8, gy - h); x.quadraticCurveTo(cx, gy - h - 30, cx, gy - h - 40); x.quadraticCurveTo(cx, gy - h - 30, cx + 8, gy - h); x.fill();
    x.fillRect(cx - 1, gy - h - 52, 2, 14);
  }
  function dome(x, cx, gy, r, col) { x.fillStyle = col; x.beginPath(); x.arc(cx, gy, r, Math.PI, 0); x.fill(); x.fillStyle = 'rgba(255,240,210,.25)'; x.beginPath(); x.arc(cx + r * .2, gy - r * .1, r * .8, -1.2, -.1); x.lineTo(cx + r * .2, gy - r * .1); x.fill(); }

  /* ================= PARALLAX LAYERS ================= */
  function layerFar() {
    const y0 = 250, x = mk(TW, G + 20 - y0), R = U.rng(101); x.translate(0, -y0);
    const ridges = [
      { base: 470, parts: [[38, 1, 0.3], [22, 3, 1.1], [9, 7, 2.2]], top: '#7b7f9c', bot: '#9396ad' },
      { base: 515, parts: [[30, 2, 2.0], [14, 5, 0.4], [6, 11, 1.3]], top: '#6a7092', bot: '#8a8ca6' }
    ];
    for (const r of ridges) {
      const g = x.createLinearGradient(0, r.base - 70, 0, G + 20); g.addColorStop(0, r.top); g.addColorStop(1, r.bot);
      x.fillStyle = g; x.beginPath(); x.moveTo(0, G + 20);
      for (let xx = 0; xx <= TW; xx += 8) x.lineTo(xx, ridgeY(xx, r.base, r.parts)); x.lineTo(TW, G + 20); x.fill();
      // snowless sunlit edge
      x.strokeStyle = 'rgba(255,240,220,.18)'; x.lineWidth = 2; x.beginPath();
      for (let xx = 0; xx <= TW; xx += 8) x.lineTo(xx, ridgeY(xx, r.base, r.parts) + 1); x.stroke();
      strokes(x, R, 0, r.base - 40, TW, 120, 'rgba(50,50,80,1)', 500, 10, .08, -0.2);
    }
    return { c: x.canvas, y0, h: G + 20 - y0, p: 0.06 };
  }
  function layerHills() {
    const y0 = 380, x = mk(TW, G + 30 - y0), R = U.rng(202); x.translate(0, -y0);
    const parts = [[22, 2, 0.6], [12, 5, 2.4], [5, 9, 0.2]], base = 500;
    const g = x.createLinearGradient(0, 450, 0, G + 30); g.addColorStop(0, '#61755f'); g.addColorStop(1, '#4b5c4c');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, G + 30); for (let xx = 0; xx <= TW; xx += 8) x.lineTo(xx, ridgeY(xx, base, parts)); x.lineTo(TW, G + 30); x.fill();
    // terraces + small olive trees in rows
    for (let row = 0; row < 9; row++) {
      const off = 10 + row * 13;
      x.strokeStyle = 'rgba(200,190,160,.18)'; x.lineWidth = 1.2; x.beginPath();
      for (let xx = 0; xx <= TW; xx += 10) x.lineTo(xx, ridgeY(xx, base, parts) + off + 6); x.stroke();
      for (let xx = R() * 20; xx < TW; xx += 16 + R() * 8) {
        const yy = ridgeY(xx, base, parts) + off, r = 3.4 + R() * 2.4 + row * .25;
        x.fillStyle = '#3c5141'; circle(x, xx, yy + 1, r); x.fillStyle = '#6f8b70'; circle(x, xx - .8, yy - .8, r * .7);
        x.fillStyle = 'rgba(210,225,200,.35)'; circle(x, xx + r * .3, yy - r * .4, r * .3);
      }
    }
    return { c: x.canvas, y0, h: G + 30 - y0, p: 0.15 };
  }
  function layerVillage(kind) {
    const y0 = kind === 'city' ? 200 : 280, x = mk(TW, G + 30 - y0), R = U.rng(kind === 'grove' ? 303 : kind === 'ruin' ? 304 : kind === 'city' ? 306 : 305); x.translate(0, -y0);
    const gy = 560, lights = [];
    const g = x.createLinearGradient(0, 530, 0, G + 30); g.addColorStop(0, '#6d7a64'); g.addColorStop(1, '#55604f');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, G + 30); for (let xx = 0; xx <= TW; xx += 10) x.lineTo(xx, ridgeY(xx, 548, [[8, 3, 1], [4, 7, 0.4]])); x.lineTo(TW, G + 30); x.fill();
    const clusters = kind === 'grove' ? 4 : kind === 'ruin' ? 6 : kind === 'city' ? 11 : 8;
    for (let c = 0; c < clusters; c++) {
      const cx = (c + R() * .6) * TW / clusters, n = kind === 'grove' ? 3 + R() * 4 | 0 : 5 + R() * 6 | 0;
      for (let i = 0; i < n; i++) {
        const w = 28 + R() * 44, h = kind === 'city' ? 60 + R() * 150 : 22 + R() * (kind === 'town' ? 70 : 44), bx = cx + (i - n / 2) * 34 + (R() - .5) * 20, by = ridgeY(bx, 548, [[8, 3, 1], [4, 7, 0.4]]) + 6;
        const sd = (R() * 1e9) | 0;
        wrapDraw(x, bx, w, px => {
          const R = U.rng(sd);
          x.fillStyle = R() < .5 ? '#bfb19a' : '#b0a28a'; x.fillRect(px, by - h, w, h);
          x.fillStyle = 'rgba(255,240,215,.22)'; x.fillRect(px + w * .72, by - h, w * .28, h);
          x.fillStyle = '#9a8c76'; x.fillRect(px - 2, by - h - 3, w + 4, 4);
          if (kind === 'ruin' && R() < .6) { x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(px + w * .3, by - h - 5); x.lineTo(px + w * .55, by - h + h * .5); x.lineTo(px + w * .8, by - h + h * .2); x.lineTo(px + w + 3, by - h + h * .6); x.lineTo(px + w + 3, by - h - 5); x.fill(); x.restore(); }
          const nw = kind === 'city' ? (h / 14 | 0) * 2 : 3;
          for (let k = 0; k < nw; k++) { const wx = px + 5 + R() * (w - 12), wy = by - h + 6 + R() * (h - 16); x.fillStyle = '#2a2630'; x.fillRect(wx, wy, 4, 6); if (R() < (kind === 'ruin' ? .08 : kind === 'city' ? .22 : .3)) lights.push({ x: wx + 2, y: wy + 3, r: 14 }); }
          if (kind === 'city' && R() < .35) { x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(px - 2, by - h - 4); x.lineTo(px + w * .4, by - h + h * .25); x.lineTo(px + w * .2, by - h + h * .4); x.lineTo(px - 2, by - h + h * .35); x.fill(); x.restore(); }
        });
      }
      if (R() < (kind === 'grove' ? .5 : .8)) { const mx = cx + (R() - .5) * 80, mh = 70 + R() * 40, ml = R() < .6; wrapDraw(x, mx - 20, 40, px => { minaret(x, px + 20, gy - 4, mh, '#c9b99c'); if (ml) lights.push({ x: px + 20, y: gy - 4 - 70 * .72 - 4, r: 10, green: true }); }); }
      if (R() < .5) { const dx = cx + (R() - .5) * 60; wrapDraw(x, dx - 24, 48, px => dome(x, px + 24, gy - 30, 22, '#cbbd9f')); }
    }
    // power poles with sagging wires
    x.strokeStyle = 'rgba(40,40,50,.55)'; x.lineWidth = 1;
    for (let xx = 0; xx < TW; xx += 200) { x.fillStyle = 'rgba(40,40,50,.6)'; x.fillRect(xx, gy - 60, 2, 60); x.fillRect(xx - 6, gy - 58, 14, 2); x.beginPath(); x.moveTo(xx, gy - 57); x.quadraticCurveTo(xx + 100, gy - 40, xx + 200, gy - 57); x.stroke(); }
    return { c: x.canvas, y0, h: G + 30 - y0, p: 0.3, lights };
  }
  function layerNear(kind) {
    const y0 = kind === 'city' ? 120 : 220, x = mk(TW, G + 20 - y0), R = U.rng(kind === 'grove' ? 401 : kind === 'ruin' ? 402 : kind === 'city' ? 404 : 403); x.translate(0, -y0);
    const lights = [];
    const g = x.createLinearGradient(0, 560, 0, G + 20); g.addColorStop(0, '#5d6a52'); g.addColorStop(1, '#4a5442');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, G + 20); for (let xx = 0; xx <= TW; xx += 10) x.lineTo(xx, ridgeY(xx, 572, [[6, 2, .5], [3, 6, 1.5]])); x.lineTo(TW, G + 20); x.fill();
    // dry stone terrace wall
    for (let xx = 0; xx < TW; xx += 14) { x.fillStyle = R() < .5 ? '#8f8670' : '#7d7460'; rr(x, xx, ridgeY(xx, 572, [[6, 2, .5], [3, 6, 1.5]]) - 8, 15, 9, 3); }
    if (kind === 'grove') {
      for (let i = 0; i < 7; i++) { const tx = (i + R() * .7) * TW / 7, sd = (R() * 1e9) | 0, sc = .62 + R() * .2; wrapDraw(x, tx - 90, 180, px => oliveTree(x, U.rng(sd), px + 90, ridgeY(tx, 572, [[6, 2, .5], [3, 6, 1.5]]) + 2, sc)); }
    } else if (kind === 'ruin') {
      for (let i = 0; i < 5; i++) {
        const bx = (i + R() * .5) * TW / 5, w = 120 + R() * 90, h = 110 + R() * 90;
        const sd = (R() * 1e9) | 0;
        wrapDraw(x, bx, w + 40, px => { const R = U.rng(sd); const l = stoneHouse(x, R, px, 574, w, h, { lit: .05, rebar: true, door: R() < .5 }); ruinCut(x, R, px, 574, w, h); l.forEach(q => lights.push({ x: q.x + px, y: q.y + 574, r: 20 })); });
      }
      for (let i = 0; i < 3; i++) { const tx = R() * TW, sd = (R() * 1e9) | 0; wrapDraw(x, tx - 70, 140, px => oliveTree(x, U.rng(sd), px + 70, 576, .5)); }
    } else if (kind === 'city') {
      for (let i = 0; i < 7; i++) {
        const bx = (i + R() * .3) * TW / 7, w = 150 + R() * 70, h = 220 + R() * 200;
        const sd = (R() * 1e9) | 0;
        wrapDraw(x, bx, w + 20, px => { const R = U.rng(sd); const l = apartment(x, R, px, 576, w, h, { lit: .16, broken: R() < .4 }); l.forEach(q => lights.push({ x: q.x + px, y: q.y + 576, r: 20 })); });
      }
      wrapDraw(x, TW * .3, 40, px => minaret(x, px + 20, 572, 230, '#d2c3a4'));
    } else {
      for (let i = 0; i < 6; i++) {
        const bx = (i + R() * .4) * TW / 6, w = 120 + R() * 110, h = 90 + R() * 120;
        const sd = (R() * 1e9) | 0;
        wrapDraw(x, bx, w, px => { const R = U.rng(sd); const l = stoneHouse(x, R, px, 574, w, h, { lit: .4, tank: R() < .6 }); l.forEach(q => lights.push({ x: q.x + px, y: q.y + 574, r: 22 })); });
      }
      for (let i = 0; i < 4; i++) { const tx = R() * TW, sd = (R() * 1e9) | 0; wrapDraw(x, tx - 70, 140, px => oliveTree(x, U.rng(sd), px + 70, 578, .48)); }
      wrapDraw(x, TW * .55, 40, px => minaret(x, px + 20, 572, 170, '#d2c3a4'));
    }
    return { c: x.canvas, y0, h: G + 20 - y0, p: 0.55, lights };
  }

  /* ================= GROUND, CLOUDS, PARTICLE SPRITES ================= */
  function groundTile(kind) {
    const tw = 1024, th = H - G + 4, x = mk(tw, th), R = U.rng(kind === 'dirt' ? 501 : 502);
    const g = x.createLinearGradient(0, 0, 0, th);
    if (kind === 'dirt') { g.addColorStop(0, '#8a7458'); g.addColorStop(.25, '#6e5c46'); g.addColorStop(1, '#3e3328'); }
    else { g.addColorStop(0, '#7d766a'); g.addColorStop(.25, '#5f5a52'); g.addColorStop(1, '#35322e'); }
    x.fillStyle = g; x.fillRect(0, 0, tw, th);
    // ruts / cracks
    x.strokeStyle = 'rgba(40,30,22,.35)'; x.lineWidth = 2;
    for (const yy of [26, 58]) { x.beginPath(); x.moveTo(0, yy); for (let xx = 0; xx <= tw; xx += 32) x.lineTo(xx, yy + Math.sin(xx / tw * Math.PI * 4) * 3); x.stroke(); }
    if (kind === 'stone') { x.strokeStyle = 'rgba(20,20,20,.3)'; x.lineWidth = 1.2; for (let i = 0; i < 16; i++) { let px = R() * tw, py = 8 + R() * 90; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (R() - .3) * 30; py += (R() - .5) * 14; x.lineTo(px, py); } x.stroke(); } }
    // pebbles
    for (let i = 0; i < 420; i++) {
      const px = R() * tw, py = R() * th, s = .8 + R() * 2.6 * (py / th + .3);
      x.fillStyle = R() < .5 ? 'rgba(200,185,160,.5)' : 'rgba(30,24,20,.35)'; ell(x, px, py, s, s * .6, 0);
      if (px < 8) { ell(x, px + tw, py, s, s * .6, 0); }
    }
    strokes(x, R, 0, 0, tw, th, 'rgba(30,25,20,1)', 600, 8, .1);
    // top lip: grass along the edge
    x.fillStyle = 'rgba(210,190,150,.35)'; x.fillRect(0, 0, tw, 2);
    return { c: x.canvas, w: tw, h: th };
  }
  function cloudSprite(seed) {
    const x = mk(360, 120), R = U.rng(seed);
    for (let i = 0; i < 26; i++) {
      const cx = 60 + R() * 240, cy = 70 + (R() - .5) * 30 - Math.sin((cx - 60) / 240 * Math.PI) * 25, r = 18 + R() * 30;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    return x.canvas;
  }
  function blobSprite() {
    const x = mk(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return x.canvas;
  }
  function grainSprite() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 18; }
    x.putImageData(d, 0, 0); return c;
  }

  /* ================= PROP SPRITES (gameplay plane) ================= */
  function sprite(w, h, ox, oy, fn) {
    const x = mk(w, h); x.translate(ox, oy); const extra = fn(x) || {};
    return Object.assign({ c: x.canvas, w, h, ox, oy }, extra);
  }
  function buildProps() {
    const S = Art.sprites;
    for (let i = 0; i < 3; i++) S['olive' + i] = sprite(300, 260, 150, 250, x => { oliveTree(x, U.rng(600 + i), 0, 0, 1 + i * .08); });
    const houseDefs = [[220, 170, { tank: true }], [260, 150, {}], [180, 200, { tank: true }], [300, 180, { doorX: 180 }]];
    houseDefs.forEach((d, i) => { S['house' + i] = sprite(d[0] + 20, d[1] + 60, 10, d[1] + 50, x => ({ lights: stoneHouse(x, U.rng(700 + i), 0, 0, d[0], d[1], d[2]), roof: d[1] })); });
    // ruined houses with a usable roof (the left part of the roof stays whole)
    const ruinDefs = [[300, 170], [340, 160], [260, 175]];
    ruinDefs.forEach((d, i) => {
      S['ruin' + i] = sprite(d[0] + 80, d[1] + 70, 10, d[1] + 50, x => {
        const R = U.rng(800 + i), l = stoneHouse(x, R, 0, 0, d[0], d[1], { lit: .1, rebar: true, doorX: 30 });
        x.save(); x.globalCompositeOperation = 'destination-out';
        x.beginPath(); x.moveTo(d[0] * .62, -d[1] - 14); x.lineTo(d[0] * .66, -d[1] + 24); x.lineTo(d[0] * .78, -d[1] + 10); x.lineTo(d[0] * .86, -d[1] + 60); x.lineTo(d[0] + 12, -d[1] + 40); x.lineTo(d[0] + 12, -d[1] - 14); x.fill();
        x.beginPath(); x.arc(d[0] * .8, -d[1] * .45, 22, 0, 7); x.fill(); x.restore();
        for (let k = 0; k < 50; k++) { const rx = d[0] * .55 + R() * d[0] * .6, ry = -R() * 30 * (1 - Math.abs(rx - d[0] * .85) / (d[0] * .4)), s = 4 + R() * 10; x.fillStyle = R() < .5 ? '#b09c78' : '#8a7a60'; x.beginPath(); x.moveTo(rx - s, ry); x.lineTo(rx - s * .2, ry - s * .9); x.lineTo(rx + s, ry); x.fill(); }
        return { lights: l.filter(q => q.x < d[0] * .55), roof: d[1], roofW: d[0] * .6 };
      });
    });
    // recruitment office
    S.office = sprite(320, 260, 10, 250, x => {
      const R = U.rng(901), l = stoneHouse(x, R, 0, 0, 290, 190, { doorX: 120, lit: .9, doorCol: '#2f5a44' });
      // sign board with Arabic
      x.fillStyle = '#2b4a3a'; rr(x, 70, -190 + 26, 150, 34, 4);
      x.strokeStyle = '#c9a85c'; x.lineWidth = 2; x.strokeRect(73, -190 + 29, 144, 28);
      x.fillStyle = '#f2e6c8'; x.font = '700 20px "Reem Kufi", "Noto Kufi Arabic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.direction = 'rtl'; x.fillText('مكتب التجنيد', 145, -190 + 44);
      // olive branch emblem banner
      x.fillStyle = '#e8dcc0'; x.fillRect(236, -150, 3, 90); x.fillStyle = '#3a6a52'; x.beginPath(); x.moveTo(239, -150); x.lineTo(275, -146); x.lineTo(270, -128); x.lineTo(275, -110); x.lineTo(239, -114); x.fill();
      x.strokeStyle = '#d8e8c8'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(246, -122); x.quadraticCurveTo(256, -134, 266, -136); x.stroke();
      x.fillStyle = '#d8e8c8'; for (let i = 0; i < 4; i++) ell(x, 250 + i * 4, -126 - i * 2.5, 3, 1.4, -.6);
      // lantern by the door
      x.fillStyle = '#2a2a2a'; x.fillRect(104, -84, 6, 14);
      return { lights: l.concat([{ x: 107, y: -76, r: 60, warm: true }]) };
    });
    // the village well
    S.well = sprite(200, 190, 100, 180, x => {
      x.fillStyle = '#5a4636'; x.fillRect(-60, -120, 8, 120); x.fillRect(52, -120, 8, 120);
      x.fillRect(-66, -126, 132, 9); x.fillStyle = '#7a6048'; x.fillRect(-66, -126, 132, 3);
      x.strokeStyle = '#c8b48a'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, -117); x.lineTo(0, -60); x.stroke();
      x.fillStyle = '#6a5038'; rr(x, -9, -62, 18, 16, 3);
      const g = x.createLinearGradient(-70, 0, 70, 0); g.addColorStop(0, '#8d7d62'); g.addColorStop(1, '#c5b392');
      x.fillStyle = g; rr(x, -70, -52, 140, 52, 6);
      x.fillStyle = '#d8c8a6'; rr(x, -74, -58, 148, 10, 5);
      x.strokeStyle = 'rgba(60,45,30,.35)'; x.lineWidth = 1;
      for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) x.strokeRect(-70 + i * 24 + (r % 2) * 12, -46 + r * 15, 24, 15);
    });
    // checkpoint post: hut + sandbags + drum
    S.post = sprite(260, 200, 40, 190, x => {
      const R = U.rng(950);
      x.fillStyle = '#8a8a82'; x.fillRect(0, -130, 90, 130); x.fillStyle = '#6e6e68'; x.fillRect(-4, -136, 98, 10);
      x.fillStyle = '#20232a'; x.fillRect(16, -104, 44, 30); x.fillStyle = 'rgba(255,220,140,.5)'; x.fillRect(18, -102, 40, 26);
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, -130, 14, 130);
      for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - (r > 2 ? 1 : 0); i++) {
        const sx = 100 + i * 26 + (r % 2) * 13, sy = -14 - r * 13;
        x.fillStyle = R() < .5 ? '#b5a27c' : '#a8956f'; rr(x, sx, sy, 28, 15, 7);
        x.strokeStyle = 'rgba(60,50,30,.4)'; x.lineWidth = 1; x.beginPath(); x.moveTo(sx + 4, sy + 8); x.lineTo(sx + 24, sy + 8); x.stroke();
      }
      x.fillStyle = '#3a4a5a'; rr(x, -34, -44, 28, 44, 4); x.fillStyle = '#2a3a4a'; x.fillRect(-34, -34, 28, 3); x.fillRect(-34, -16, 28, 3);
      return { lights: [{ x: 38, y: -88, r: 46, warm: true }] };
    });
    // school
    S.school = sprite(680, 300, 20, 290, x => {
      const R = U.rng(980), l = stoneHouse(x, R, 0, 0, 640, 230, { wall: '#d8cbb0', wallD: '#b8a688', doorX: 300, lit: .5, tank: true });
      // painted mural: sun, tree, birds (children's drawings)
      x.globalAlpha = .75;
      x.fillStyle = '#f2b640'; circle(x, 90, -70, 20); x.strokeStyle = '#f2b640'; x.lineWidth = 3;
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; x.beginPath(); x.moveTo(90 + Math.cos(a) * 26, -70 + Math.sin(a) * 26); x.lineTo(90 + Math.cos(a) * 36, -70 + Math.sin(a) * 36); x.stroke(); }
      x.fillStyle = '#6a4a30'; x.fillRect(476, -70, 8, 44); x.fillStyle = '#5b9a5a'; circle(x, 480, -82, 22); circle(x, 466, -72, 14); circle(x, 494, -72, 14);
      x.strokeStyle = '#3a5a8a'; x.lineWidth = 2; for (let i = 0; i < 3; i++) { const bx = 560 + i * 20, by = -150 + i * 8; x.beginPath(); x.moveTo(bx - 6, by); x.quadraticCurveTo(bx - 3, by - 5, bx, by); x.quadraticCurveTo(bx + 3, by - 5, bx + 6, by); x.stroke(); }
      x.globalAlpha = 1;
      x.fillStyle = '#2f4f6a'; rr(x, 260, -222, 120, 30, 4); x.fillStyle = '#f2ead6'; x.font = '700 20px "Reem Kufi", "Noto Kufi Arabic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('مدرسة', 320, -207);
      return { lights: l, roof: 230 };
    });
    // the main road gate (towers + arch). doors are drawn live.
    S.gate = sprite(560, 420, 280, 410, x => {
      const R = U.rng(990);
      const tower = (cx) => {
        const g = x.createLinearGradient(cx - 60, 0, cx + 60, 0); g.addColorStop(0, '#8e7f68'); g.addColorStop(.7, '#bfae8e'); g.addColorStop(1, '#d6c4a0');
        x.fillStyle = g; x.fillRect(cx - 60, -340, 120, 340);
        for (let i = 0; i < 4; i++) x.fillRect(cx - 60 + i * 34, -362, 22, 24);
        x.strokeStyle = 'rgba(70,55,40,.25)'; x.lineWidth = 1;
        for (let yy = -330; yy < 0; yy += 16) { x.beginPath(); x.moveTo(cx - 60, yy); x.lineTo(cx + 60, yy); x.stroke(); }
        x.fillStyle = '#1e1a20'; x.fillRect(cx - 8, -280, 16, 34); x.fillRect(cx - 8, -190, 16, 34);
        strokes(x, R, cx - 60, -340, 120, 340, 'rgba(50,40,30,1)', 300, 7, .12);
      };
      tower(-200); tower(200);
      // arch over the road
      x.fillStyle = '#b3a283'; x.fillRect(-140, -330, 280, 70);
      for (let i = 0; i < 8; i++) x.fillRect(-140 + i * 36, -350, 22, 22);
      x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.ellipse(0, -262, 140, 26, 0, 0, Math.PI); x.fill(); x.restore();
      x.fillStyle = 'rgba(255,240,210,.2)'; x.fillRect(-140, -330, 280, 3);
      // sandbags at the tower feet
      for (let side of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { x.fillStyle = (i + r) % 2 ? '#b5a27c' : '#a08d68'; rr(x, side * 200 - 70 + i * 30 + (r % 2) * 12 + side * 40, -14 - r * 13, 30, 15, 7); }
      return { lights: [{ x: -200, y: -300, r: 60, warm: true }, { x: 200, y: -300, r: 60, warm: true }] };
    });
    // crate
    S.crate = sprite(70, 70, 3, 67, x => {
      const g = x.createLinearGradient(0, -64, 0, 0); g.addColorStop(0, '#9c7650'); g.addColorStop(1, '#6e5034'); x.fillStyle = g; x.fillRect(0, -64, 64, 64);
      x.fillStyle = 'rgba(255,230,190,.18)'; x.fillRect(48, -64, 16, 64);
      x.strokeStyle = '#4a3420'; x.lineWidth = 3; x.strokeRect(1.5, -62.5, 61, 61);
      x.lineWidth = 2; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(2, -64 + i * 16); x.lineTo(62, -64 + i * 16); x.stroke(); }
      x.lineWidth = 5; x.strokeStyle = '#5a4028'; x.beginPath(); x.moveTo(4, -4); x.lineTo(60, -60); x.stroke();
      x.fillStyle = '#2a2a2a'; [[6, -58], [58, -58], [6, -6], [58, -6]].forEach(([a, b]) => circle(x, a, b, 1.6));
    });
    // street lamp
    S.lamp = sprite(60, 200, 30, 195, x => {
      x.fillStyle = '#2a2c34'; x.fillRect(-2, -170, 4, 170); x.fillRect(-2, -170, 22, 3); x.fillRect(16, -170, 4, 10);
      x.fillStyle = '#ffe2a0'; rr(x, 12, -160, 12, 6, 2);
      return { lights: [{ x: 18, y: -156, r: 90, warm: true }] };
    });
    // Aleppo apartment blocks (gameplay plane). Roofs can be stood on.
    const blockDefs = [[260, 300, false], [230, 360, true], [290, 280, false]];
    blockDefs.forEach((d, i) => { S['block' + i] = sprite(d[0] + 30, d[1] + 70, 10, d[1] + 50, x => ({ lights: apartment(x, U.rng(1100 + i), 0, 0, d[0], d[1], { lit: .35, broken: d[2] }), roof: d[1], roofW: d[2] ? d[0] * .55 : d[0] })); });
    // a row of shops (souq): shutters, awnings, Arabic signs
    const shop = (name, sign, seed, col) => { S[name] = sprite(340, 230, 10, 220, x => {
      const R = U.rng(seed), l = stoneHouse(x, R, 0, 0, 320, 170, { door: false, lit: .3, wall: '#d6c9ad', wallD: '#b4a586' });
      for (let i = 0; i < 3; i++) { const sx = 16 + i * 100; x.fillStyle = '#55595f'; x.fillRect(sx, -88, 86, 88); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 1; for (let k = 4; k < 88; k += 5) { x.beginPath(); x.moveTo(sx, -88 + k); x.lineTo(sx + 86, -88 + k); x.stroke(); }
        x.fillStyle = col; x.beginPath(); x.moveTo(sx - 4, -96); x.lineTo(sx + 90, -96); x.lineTo(sx + 96, -80); x.lineTo(sx - 10, -80); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < 6; k++) x.fillRect(sx - 4 + k * 16, -96, 8, 16); }
      x.fillStyle = '#2e3a46'; rr(x, 90, -150, 140, 30, 4); x.fillStyle = '#f2e6c8'; x.font = '700 18px "Reem Kufi", "Noto Kufi Arabic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.fillText(sign, 160, -135);
      return { lights: l.concat([{ x: 160, y: -120, r: 50, warm: true }]), roof: 170 };
    }); };
    shop('shop0', 'سوق', 1201, '#a8453a'); shop('bakery', 'فرن', 1202, '#3a6a52');
    // the hidden shed (side moment): an old stone hut with a wooden door
    S.shed = sprite(190, 170, 10, 160, x => {
      const R = U.rng(1300), l = stoneHouse(x, R, 0, 0, 160, 110, { doorX: 64, lit: 0, doorCol: '#6a4a2e' });
      x.fillStyle = '#4a5a3a'; for (let i = 0; i < 30; i++) ell(x, R() * 160, -110 + R() * 16, 6 + R() * 6, 3 + R() * 2, R()); // vine on the roof
      return { lights: [], roof: 110 };
    });
    // the rescue pen at a checkpoint: post walls, wire, sandbags (the gate is drawn live)
    S.pen = sprite(360, 200, 10, 190, x => {
      const R = U.rng(1400);
      x.fillStyle = '#6a6a64'; for (const px of [0, 110, 220, 330]) x.fillRect(px, -150, 10, 150);
      x.strokeStyle = 'rgba(40,40,40,.85)'; x.lineWidth = 1.2;
      for (let yy = -146; yy < 0; yy += 12) { x.beginPath(); x.moveTo(0, yy); for (let px = 0; px <= 340; px += 10) x.lineTo(px, yy + (px / 10 % 2 ? 3 : -3)); x.stroke(); }
      x.strokeStyle = '#8a8a86'; x.lineWidth = 1; for (let k = 0; k < 2; k++) { x.beginPath(); for (let px = 0; px <= 340; px += 4) x.lineTo(px, -158 - k * 6 + Math.sin(px * .9) * 3); x.stroke(); }
      for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { x.fillStyle = (i + r) % 2 ? '#b5a27c' : '#a08d68'; rr(x, -60 + i * 26 + (r % 2) * 12, -14 - r * 13, 28, 15, 7); }
      return { lights: [{ x: 170, y: -168, r: 40, warm: true }] };
    });
    // sandbag nest (boss 2)
    S.nest = sprite(260, 120, 130, 110, x => {
      for (let r = 0; r < 5; r++) for (let i = 0; i < 8 - r; i++) { x.fillStyle = (i + r) % 2 ? '#b5a27c' : '#9d8a66'; rr(x, -120 + i * 30 + r * 15, -14 - r * 13, 32, 16, 7); x.strokeStyle = 'rgba(60,50,30,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-114 + i * 30 + r * 15, -6 - r * 13); x.lineTo(-94 + i * 30 + r * 15, -6 - r * 13); x.stroke(); }
    });
    // fence post & barrier stand are drawn live
  }

  /* ================= INIT ================= */
  Art.init = function (scale) {
    Art.cs = U.clamp(scale, 1, 1.6);
    const L = Art.layers;
    L.far = layerFar(); L.hills = layerHills();
    L.village = {}; L.near = {};
    Art.layerFor('grove');
    Art.ground = { dirt: groundTile('dirt'), stone: groundTile('stone') };
    Art.clouds = [cloudSprite(11), cloudSprite(12), cloudSprite(13)];
    Art.blob = blobSprite(); Art.grain = grainSprite();
    buildProps();
    Art.ready = true;
  };

  /* ================= FRAME COMPOSITION ================= */
  const stars = []; { const R = U.rng(77); for (let i = 0; i < 160; i++) stars.push({ x: R() * W, y: R() * 420, r: .4 + R() * 1.3, p: R() * 6, tw: .5 + R() * 2 }); }
  const cloudsPos = [{ x: 120, y: 90, s: 1.3, k: 0, v: 4 }, { x: 640, y: 150, s: 1, k: 1, v: 6 }, { x: 980, y: 70, s: 1.6, k: 2, v: 3 }, { x: 1500, y: 130, s: 1.1, k: 0, v: 5 }];
  Art.sunPos = function (Lt) { return { x: W * 0.78, y: G - 40 - Lt.sun * 210 }; };

  Art.drawSky = function (x, Lt, cam, T) {
    const cy = cam.y || 0;
    const g = x.createLinearGradient(0, -cy * .05 - 40, 0, G - cy * .08);
    g.addColorStop(0, U.rgb(Lt.top)); g.addColorStop(.62, U.rgb(Lt.mid)); g.addColorStop(1, U.rgb(Lt.hor));
    x.fillStyle = g; x.fillRect(-40, -40, W + 80, H + 80);
    if (Lt.stars > 0) {
      x.fillStyle = '#fff';
      for (const s of stars) { const y = s.y - cy * .03; x.globalAlpha = U.clamp(Lt.stars * (.45 + .55 * Math.sin(T * s.tw + s.p)) * (1 - y / 520), 0, 1); x.fillRect(s.x, y, s.r * 1.4, s.r * 1.4); }
      // a thin moon
      x.globalAlpha = Lt.stars * .9; x.fillStyle = '#f4ecd8'; x.beginPath(); x.arc(W * .18, 110 - cy * .03, 16, 0, Math.PI * 2); x.fill();
      x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(W * .18 + 7, 106 - cy * .03, 15, 0, Math.PI * 2); x.fill();
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    }
    // sun glow + disc
    const sp = Art.sunPos(Lt);
    const gl = x.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, 520);
    gl.addColorStop(0, U.rgb([255, 220, 160], .55 * (.25 + Lt.sun))); gl.addColorStop(.3, U.rgb([255, 170, 110], .25 * (.2 + Lt.sun))); gl.addColorStop(1, 'rgba(255,150,100,0)');
    x.fillStyle = gl; x.fillRect(0, 0, W, H);
    if (Lt.sun > 0) { x.fillStyle = U.rgb([255, 236, 190], U.clamp(Lt.sun * 1.5, 0, 1)); x.beginPath(); x.arc(sp.x, sp.y, 34, 0, Math.PI * 2); x.fill(); }
    // clouds
    for (const c of cloudsPos) {
      const px = ((c.x - cam.x * .02 + T * c.v) % (W + 600) + W + 600) % (W + 600) - 300;
      x.globalAlpha = .18 + Lt.t * .35;
      x.drawImage(Art.clouds[c.k], px, c.y - cy * .04, 360 * c.s, 120 * c.s);
    }
    x.globalAlpha = 1;
  };
  function drawTile(x, layer, cam, alpha, lightsOut) {
    if (!layer || alpha <= 0) return;
    const p = layer.p, off = -((cam.x * p) % TW + TW) % TW, y = layer.y0 - (cam.y || 0) * p;
    x.globalAlpha = alpha;
    for (let k = -1; k < 2; k++) { const px = off + k * TW; if (px > W || px + TW < 0) continue; x.drawImage(layer.c, px, y, TW, layer.h); }
    x.globalAlpha = 1;
    if (lightsOut && layer.lights) for (const l of layer.lights) for (let k = -1; k < 2; k++) { const px = off + k * TW + l.x; if (px > -40 && px < W + 40) lightsOut.push({ x: px, y: l.y - (cam.y || 0) * p, r: l.r, a: alpha * (l.green ? .7 : .85), green: l.green, small: true }); }
  }
  function fogBand(x, Lt, top, a) {
    if (a <= 0) return;
    const g = x.createLinearGradient(0, top, 0, G + 10);
    g.addColorStop(0, U.rgb(Lt.fog, 0)); g.addColorStop(.55, U.rgb(Lt.fog, a * .7)); g.addColorStop(1, U.rgb(Lt.fog, a));
    x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(-40, top, W + 80, H - top + 40); x.restore();
  }
  // background zones are set by each chapter: [[x, kind], ...] (kinds: grove, ruin, town, city)
  Art.zones = [[0, 'grove']];
  Art.layerFor = function (kind) {
    const L = Art.layers;
    if (!L.village[kind]) { L.village[kind] = layerVillage(kind); L.near[kind] = layerNear(kind); }
  };
  Art.setZones = function (z) { Art.zones = z; z.forEach(q => Art.layerFor(q[1])); };
  Art.zoneMix = function (cx) {
    const Z = Art.zones, m = { grove: 0, ruin: 0, town: 0, city: 0 }, B = 500;
    let i = 0; while (i < Z.length - 1 && cx >= Z[i + 1][0]) i++;
    const cur = Z[i][1], nx = Z[i + 1], pv = Z[i - 1];
    let k = 1;
    if (nx && cx > nx[0] - B) { const f = U.clamp((cx - (nx[0] - B)) / (2 * B), 0, 1); m[nx[1]] += f; k -= f; }
    if (pv && cx < Z[i][0] + B) { const f = U.clamp((Z[i][0] + B - cx) / (2 * B), 0, 1); m[pv[1]] += f; k -= f; }
    m[cur] += Math.max(0, k);
    return m;
  };
  Art.drawBackLayers = function (x, Lt, cam, lightsOut) {
    const cy = cam.y || 0, mix = Art.zoneMix(cam.x + W / 2);
    drawTile(x, Art.layers.far, cam, 1); fogBand(x, Lt, 360 - cy * .06, .62 * Lt.fogAmt + .15);
    drawTile(x, Art.layers.hills, cam, 1); fogBand(x, Lt, 430 - cy * .15, .5 * Lt.fogAmt + .1);
    for (const k in mix) if (mix[k] > 0) drawTile(x, Art.layers.village[k], cam, mix[k], lightsOut);
    fogBand(x, Lt, 420 - cy * .3, .38 * Lt.fogAmt + .06);
    for (const k in mix) if (mix[k] > 0) drawTile(x, Art.layers.near[k], cam, mix[k], lightsOut);
    fogBand(x, Lt, 380 - cy * .55, .26 * Lt.fogAmt + .03);
  };
  Art.grade = function (x, Lt, plane) {
    x.save(); x.globalCompositeOperation = 'source-atop';
    const d = plane ? Lt.darkPlane : Lt.dark;
    if (d > 0) { x.fillStyle = 'rgba(2,4,14,' + d.toFixed(3) + ')'; x.fillRect(-60, -60, W + 120, H + 120); }
    x.fillStyle = U.rgb(Lt.tint, plane ? Lt.tintA * .6 : Lt.tintA); x.fillRect(-60, -60, W + 120, H + 120);
    x.restore();
  };
  Art.drawGround = function (x, cam, kindMix) {
    const tiles = Art.ground, y = G - (cam.y || 0);
    for (const [k, a] of [['dirt', 1 - kindMix], ['stone', kindMix]]) {
      if (a <= 0) continue; const t = tiles[k], off = -((cam.x % t.w) + t.w) % t.w;
      x.globalAlpha = a; for (let px = off; px < W; px += t.w) x.drawImage(t.c, px, y, t.w, t.h);
    }
    x.globalAlpha = 1;
  };
  Art.glows = function (x, list, Lt) {
    if (!list.length) return;
    // V2: lit windows are many and small; keep only the strongest few so busy streets do not fill with dots
    const win = list.filter(l => l.win || (l.small && !l.always)), rest = list.filter(l => !(l.win || (l.small && !l.always)));
    if (win.length > Art.MAX_WIN) { win.sort((a, b) => b.r * (b.a || 1) - a.r * (a.a || 1)); win.length = Art.MAX_WIN; }
    list = rest.concat(win);
    x.save(); x.globalCompositeOperation = 'lighter';
    for (const l of list) {
      const a = (l.a === undefined ? 1 : l.a) * (l.always ? 1 : Lt.glow) * (l.flicker || 1); if (a <= 0.01) continue;
      const col = l.green ? [140, 255, 190] : l.cold ? [180, 210, 255] : [255, 196, 110];
      const g = x.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
      g.addColorStop(0, U.rgb(col, .55 * a)); g.addColorStop(.25, U.rgb(col, .22 * a)); g.addColorStop(1, U.rgb(col, 0));
      x.fillStyle = g; x.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
      if (!l.small) { x.fillStyle = U.rgb([255, 240, 200], .9 * a); x.fillRect(l.x - 1.5, l.y - 1.5, 3, 3); }
    }
    x.restore();
  };
  Art.MAX_WIN = 18;
  Art.rays = function (x, Lt, T) {
    if (Lt.rays <= 0) return;
    const sp = Art.sunPos(Lt);
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.62 + i * 0.075) + Math.sin(T * .2 + i) * .02, len = 1500, w = .028 + (i % 3) * .012;
      const g = x.createLinearGradient(sp.x, sp.y, sp.x + Math.cos(a) * len, sp.y + Math.sin(a) * len);
      g.addColorStop(0, U.rgb([255, 214, 150], .2 * Lt.rays)); g.addColorStop(1, 'rgba(255,214,150,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(sp.x, sp.y);
      x.lineTo(sp.x + Math.cos(a - w) * len, sp.y + Math.sin(a - w) * len); x.lineTo(sp.x + Math.cos(a + w) * len, sp.y + Math.sin(a + w) * len); x.fill();
    }
    x.restore();
  };
  Art.vignette = function (x, k) {
    const g = x.createRadialGradient(W / 2, H * .55, H * .35, W / 2, H * .55, H * .95);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,8,' + (k || .5) + ')');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  };
  Art.grainLayer = function (x, T) {
    const ox = (T * 977 % 256) | 0, oy = (T * 613 % 256) | 0;
    x.save(); x.globalAlpha = .55; x.globalCompositeOperation = 'overlay';
    for (let px = -ox; px < W; px += 256) for (let py = -oy; py < H; py += 256) x.drawImage(Art.grain, px, py);
    x.restore();
  };
  Art.drawSprite = function (x, name, wx, wy, cam, scale, flip) {
    const s = Art.sprites[name]; if (!s) return;
    const sc = scale || 1, sx = wx - cam.x, sy = wy - (cam.y || 0);
    if (sx + (s.w - s.ox) * sc < -50 || sx - s.ox * sc > W + 50) return;
    if (flip) { x.save(); x.translate(sx, sy); x.scale(-1, 1); x.drawImage(s.c, -s.ox * sc, -s.oy * sc, s.w * sc, s.h * sc); x.restore(); }
    else x.drawImage(s.c, sx - s.ox * sc, sy - s.oy * sc, s.w * sc, s.h * sc);
  };
  Art.TW = TW;
})();
