/* V2 stage 5: weapons (GAME-DESIGN 20.6).
   Guns: pistol, rifle, machine gun, sniper rifle. Gear: grenades, rockets, the Shaheen drone.
   Each needs a blueprint (found as you free places) and materials (lira), and is made at the
   weaponsmith in the Idlib base, which needs at least one worker. Guns share one ammo pool.
   Keys: swap gun (Tab / R, pad LB, touch ⇄); hold down + swap to choose gear; use gear (G, pad LT, touch ✹). */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t, Au = FAS.Audio, WP = C.weapons, G = C.view.ground;
  const A = FAS.Arms = {};
  A.GUNS = ['pistol', 'rifle', 'mg', 'sniper'];
  A.GEAR = ['grenade', 'rocket', 'drone'];

  A.owned = (S, k) => k === 'pistol' ? !!S.hasPistol : k === 'rifle' ? !!S.hasRifle : !!(S.guns && S.guns[k]);
  A.cfg = function (S) {
    const k = A.owned(S, S.weapon) ? S.weapon : ['sniper', 'mg', 'rifle', 'pistol'].find(q => A.owned(S, q)) || 'pistol';
    return C[k] || C.pistol;
  };
  A.cur = S => A.owned(S, S.weapon) ? S.weapon : (['rifle', 'pistol'].find(q => A.owned(S, q)) || 'pistol');
  A.maxAmmo = S => Math.max(C.pistol.maxAmmo, ...A.GUNS.filter(k => A.owned(S, k)).map(k => C[k].maxAmmo));
  A.gearCount = (S, k) => (S.gear && S.gear[k]) || 0;
  A.gearSel = S => { const k = S.gearSel; if (k && A.gearCount(S, k)) return k; return A.GEAR.find(q => A.gearCount(S, q)) || k || null; };

  // swap: next owned gun; with down held, next gear you carry
  A.swap = function (S, gear) {
    if (gear) {
      const have = A.GEAR.filter(k => A.gearCount(S, k)); if (!have.length) return;
      S.gearSel = have[(have.indexOf(A.gearSel(S)) + 1) % have.length];
      FAS.UI.toast(t('gear_' + S.gearSel) + ' · ' + A.gearCount(S, S.gearSel), 'info'); Au.ui('move'); FAS.UI.hud(); return;
    }
    const have = A.GUNS.filter(k => A.owned(S, k)); if (have.length < 2) return;
    S.weapon = have[(have.indexOf(A.cur(S)) + 1) % have.length];
    Au.click(); FAS.UI.toast(t('gun_' + S.weapon), 'info'); FAS.UI.hud();
  };

  /* ---------- blueprints ---------- */
  const K_toast = () => setTimeout(() => FAS.UI.toast(t('bp_gift'), 'good'), 1600);
  A.known = (S, k) => k === 'pistol' || k === 'rifle' || !!(S.bp && S.bp[k]);
  A.unlock = function (S, key) {
    const k = WP.unlock[key]; if (!k || (S.bp && S.bp[k])) return null;
    S.bp = S.bp || {}; S.bp[k] = true;
    FAS.UI.toast(t('bp_found', { w: t('gun_' + k) }), 'good'); if (FAS.Tips) FAS.Tips.show('blueprint');
    // the Shaheen comes with one ready to fly, so you can feel it straight away
    if (k === 'drone' && !A.gearCount(S, 'drone')) { S.gear = S.gear || {}; S.gear.drone = 1; S.gearSel = 'drone'; K_toast(); }
    return k;
  };
  // make at the weaponsmith. Returns a reason string if it cannot be made.
  A.canMake = function (S, k) {
    const m = WP.make[k];
    if (!A.known(S, k)) return 'need_bp';
    if (!FAS.Base.open(S) || !FAS.Base.workers(S, 'smith').length) return 'need_smith';
    if (A.GUNS.includes(k) && A.owned(S, k)) return 'owned';
    if (k === 'rifle' && !S.hasPistol) return 'need_pistol';
    if (A.GEAR.includes(k) && A.gearCount(S, k) >= m.max) return 'full';
    if (S.funds < m.cost) return 'need_lira';
    return '';
  };
  A.make = function (S, k) {
    if (A.canMake(S, k)) return false;
    const m = WP.make[k]; S.funds -= m.cost;
    if (k === 'pistol') { S.hasPistol = true; S.ammo = Math.max(S.ammo, C.pistol.startAmmo); }
    else if (k === 'rifle') { S.hasRifle = true; S.weapon = 'rifle'; S.ammo = Math.max(S.ammo, C.rifle.startAmmo); }
    else if (A.GUNS.includes(k)) { S.guns = S.guns || {}; S.guns[k] = true; S.weapon = k; S.ammo = Math.max(S.ammo, C[k].startAmmo); }
    else { S.gear = S.gear || {}; S.gear[k] = Math.min(m.max, A.gearCount(S, k) + m.batch); S.gearSel = S.gearSel || k; }
    return true;
  };

  /* ---------- using gear in a fight ---------- */
  // a blast that only hurts the regime's soldiers (your own grenade does not knock your people over)
  function boom(K, x, gy, r, dmg) {
    const w = K.w;
    Au.boom(K.pan(x), .9); K.shake(.45); K.hitStop(.04);
    K.ring(x, gy - 30, r * .9, [255, 210, 150]); K.ring(x, gy - 30, r * .5, [255, 240, 200]);
    K.sparks(x, gy - 20, 22, [255, 200, 120], 480); K.debris(x, gy, 16, '#7a6a52');
    for (let i = 0; i < 12; i++) K.part({ k: 'dust', x: x + (Math.random() - .5) * r * 1.3, y: gy - Math.random() * 40, vx: (Math.random() - .5) * 240, vy: -60 - Math.random() * 150, l: 1.4 + Math.random(), ml: 2.2, s: 36 + Math.random() * 36 });
    K.part({ k: 'flash', x, y: gy - 40, l: .16, ml: .16, s: r * 1.5 });
    for (const s of w.solids.slice()) if (s.crate && Math.abs(s.x + 32 - x) < r * .6) K.breakCrate(s);
    for (const e of w.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - x, (e.y - 60) - (gy - 40)); if (d > r + 30) continue;
      K.hitEnemy(e, e.isBoss ? Math.ceil(dmg / 2) : dmg, U.sgn(e.x - x) * 420 || 300, { x, kind: 'blast' }, true);
    }
  }
  A.useGear = function (K) {
    const w = K.w, S = w.S, P = w.P, k = A.gearSel(S);
    if (!k || !A.gearCount(S, k)) { FAS.UI.toast(t('gear_none'), 'warn'); Au.click(); return; }
    if (P.gearCd > 0) return;
    S.gear[k]--; P.gearCd = WP.gearCool; P.pistolT = .35; FAS.UI.hud();
    const g = WP[k], hx = P.x + P.face * 30, hy = P.y - 100;
    if (k === 'grenade') {
      Au.swing(K.pan(P.x), false);
      K.event({ x: hx, y: hy, vx: P.face * g.throwX + P.vx * .4, vy: -g.throwY, t: 0, bounced: false,
        update(dt) {
          this.t += dt; this.vy += 1500 * dt; this.x += this.vx * dt; this.y += this.vy * dt;
          const gy = K.groundBelow(this.x, this.y - 10);
          if (this.y >= gy) { this.y = gy; if (!this.bounced) { this.bounced = true; this.vy = -this.vy * .35; this.vx *= .45; K.dust(this.x, gy, 2); } else { this.vy = 0; this.vx *= .8; } }
          if (this.t >= g.fuse) { this.done = true; boom(K, this.x, gy, g.radius, g.dmg); }
        },
        draw(c, cam) { const px = this.x - cam.x, py = this.y - cam.y; c.save(); c.fillStyle = '#3c4a32'; c.beginPath(); c.arc(px, py - 7, 8, 0, 7); c.fill(); c.fillStyle = '#9aa38a'; c.fillRect(px - 2, py - 18, 4, 5); if ((this.t * 8 | 0) % 2) { c.fillStyle = 'rgba(255,120,80,.9)'; c.beginPath(); c.arc(px, py - 7, 2.4, 0, 7); c.fill(); } c.restore(); }
      });
    } else if (k === 'rocket') {
      Au.boom(K.pan(P.x), .35); K.shake(.2); K.part({ k: 'muzzle', x: hx + P.face * 20, y: hy + 6, l: .1, ml: .1, s: 40 });
      K.event({ x: hx, y: hy + 6, vx: P.face * g.speed, d: 0,
        update(dt) {
          const st = this.vx * dt; this.x += st; this.d += Math.abs(st);
          if (Math.random() < .8) K.part({ k: 'dust', x: this.x - Math.sign(this.vx) * 20, y: this.y, vx: -this.vx * .05, vy: -20, l: .7, ml: .9, s: 18 });
          let hit = this.d > g.range || this.x < 0 || this.x > FAS.World.END;
          for (const e of w.enemies) { if (e.dead) continue; const b = K.box(e); if (this.x > b.x && this.x < b.x + b.w && this.y > b.y - 10 && this.y < b.y + b.h + 10) { hit = true; break; } }
          for (const s of w.solids) if (this.x > s.x && this.x < s.x + s.w && this.y > s.y && this.y < s.y + s.h) hit = true;
          if (hit) { this.done = true; boom(K, this.x, K.groundBelow(this.x, this.y), g.radius, g.dmg); }
        },
        draw(c, cam) { const px = this.x - cam.x, py = this.y - cam.y, f = Math.sign(this.vx); c.save(); c.fillStyle = '#4a4f46'; c.fillRect(px - 16, py - 4, 32, 8); c.fillStyle = '#c84'; c.beginPath(); c.arc(px - 18 * f, py, 6 + Math.random() * 3, 0, 7); c.fill(); c.restore(); }
      });
    } else if (k === 'drone') {
      // the Shaheen (ours only; the army never has drones): it finds the biggest group of soldiers ahead,
      // paints them with a green mark, then dives in low and lays a line of bombs across them
      const foes = w.enemies.filter(e => !e.dead && (e.x - P.x) * P.face > 40 && Math.abs(e.x - P.x) < g.range);
      let tx = P.x + P.face * 520, bestN = 0;
      for (const a of foes) { const n = foes.filter(b => Math.abs(b.x - a.x) < g.spread * 2).length + (a.isBoss ? 2 : 0); if (n > bestN) { bestN = n; tx = a.x; } }
      const drops = []; for (let i = 0; i < g.bombs; i++) drops.push(tx + (i - (g.bombs - 1) / 2) * g.spread);
      const first = drops[P.face > 0 ? 0 : drops.length - 1];
      FAS.UI.toast(t('gear_drone_go'), 'good'); Au.droneLoop(true, 0, 1);
      if (FAS.Bark) FAS.Bark.say('shaheen', true);
      K.event({ x: P.x - P.face * 760, y: w.cam.y + 40, f: P.face, t: 0, mark: g.mark, drops: drops.slice(), bombs: [], left: g.bombs, first,
        update(dt) {
          this.t += dt;
          Au.droneLoop(true, K.pan(this.x), 1);
          if (this.mark > 0) { this.mark -= dt; this.x += this.f * g.speed * .35 * dt; return; }
          // dive in, low and fast over the group
          const low = w.cam.y + 150;
          this.y += (low - this.y) * Math.min(1, dt * 4);
          this.x += this.f * g.speed * dt;
          const next = this.f > 0 ? Math.min(...this.drops) : Math.max(...this.drops);
          if (this.drops.length && (this.x - next) * this.f >= 0) {
            this.drops.splice(this.drops.indexOf(next), 1);
            this.bombs.push({ x: this.x, y: this.y + 12, vx: this.f * 220, vy: 120 });
            Au.click();
          }
          for (const b of this.bombs) {
            b.vy += 1700 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
            const gy = K.groundBelow(b.x, b.y);
            if (b.y >= gy && !b.done) { b.done = true; this.left--; boom(K, b.x, gy, g.radius, g.dmg); K.hitStop(g.slow); K.shake(.7); }
          }
          this.bombs = this.bombs.filter(b => !b.done);
          if (!this.drops.length && !this.bombs.length) { this.y -= 260 * dt; if (this.y < w.cam.y - 160 || this.t > 9) { this.done = true; Au.droneLoop(false); } }
          if (this.t > 12) { this.done = true; Au.droneLoop(false); }
        },
        drawBack(c, cam) {
          // the green target mark on the ground where the bombs will fall
          if (!this.drops.length && this.mark <= 0) return;
          const a = this.mark > 0 ? .5 + .5 * Math.abs(Math.sin(this.t * 14)) : .35;
          c.save(); c.strokeStyle = 'rgba(110,255,140,' + a.toFixed(3) + ')'; c.lineWidth = 3;
          for (const dx of (this.mark > 0 ? drops : this.drops)) {
            const px = dx - cam.x, py = K.groundBelow(dx, G - 1) - cam.y;
            c.beginPath(); c.ellipse(px, py + 2, 46, 11, 0, 0, 7); c.stroke();
            c.beginPath(); c.moveTo(px - 12, py + 2); c.lineTo(px + 12, py + 2); c.moveTo(px, py - 6); c.lineTo(px, py + 10); c.stroke();
          }
          if (this.mark > 0) { const px = this.x - cam.x, py = this.y - cam.y; c.strokeStyle = 'rgba(110,255,140,.25)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px, py + 6); c.lineTo(this.first - cam.x, K.groundBelow(this.first, G - 1) - cam.y); c.stroke(); }
          c.restore();
        },
        draw(c, cam) {
          const px = this.x - cam.x, py = this.y - cam.y, f = this.f; c.save();
          c.translate(px, py); c.rotate(this.mark > 0 ? 0 : f * .12);
          // a delta-wing shape with a small engine glow behind
          c.fillStyle = '#2f3a2a'; c.beginPath(); c.moveTo(f * 34, 0); c.lineTo(-f * 22, -16); c.lineTo(-f * 14, 0); c.lineTo(-f * 22, 16); c.closePath(); c.fill();
          c.fillStyle = '#4a5a40'; c.fillRect(-12, -3, 30, 6);
          c.fillStyle = 'rgba(255,190,110,' + (.6 + Math.random() * .4).toFixed(2) + ')'; c.beginPath(); c.arc(-f * 18, 0, 4 + Math.random() * 2, 0, 7); c.fill();
          c.fillStyle = 'rgba(120,255,140,.95)'; c.fillRect(f * 20 - 2, 3, 4, 3);
          c.restore();
          for (const b of this.bombs) { c.fillStyle = '#3b3f36'; c.beginPath(); c.ellipse(b.x - cam.x, b.y - cam.y, 5, 9, 0, 0, 7); c.fill(); }
        }
      });
    }
  };
})();
