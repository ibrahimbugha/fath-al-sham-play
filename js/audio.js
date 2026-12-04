/* Generated sound: ambience, effects, music (maqam Hijaz on D) and voice playback.
   No sound files are needed. Voice files are optional (see text.js). */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U;
  const A = FAS.Audio = { ready: false, ctx: null, intensity: 0, target: 0, mstate: 'silent', duck: 1 };
  let ctx, master, busMusic, busSfx, busAmb, busVoice, reverb, revSend, noiseBuf, brownBuf;
  const st = { nextStep: 0, step: 0, bar: 0, lastCalm: 0, dogT: 4, cricketT: 0, birdT: 3, windT: 0, phrase: null };

  // browsers block sound until a click or key press (a controller button does not count), so retry on every one
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { if (ctx && ctx.state === 'suspended') ctx.resume(); }, true));
  A.init = function () {
    if (A.ready) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = A.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return; }
    master = ctx.createGain(); master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.disconnect(); master.connect(comp); comp.connect(ctx.destination);
    busMusic = gain(0.7, master); busSfx = gain(0.85, master); busAmb = gain(0.8, master); busVoice = gain(1, master);
    // generated reverb (a stone village at night)
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    reverb.buffer = ir; revSend = gain(0.5, master); reverb.connect(revSend);
    // noise buffers
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    brownBuf = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate);
    { const d = brownBuf.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } }
    startAmbience(); startDrone();
    A.ready = true;
    A.applySettings(FAS.settings || FAS.Save.settings());
  };
  A.applySettings = function (s) {
    if (!A.ready) return;
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(s.master, now, 0.05);
    busMusic.gain.setTargetAtTime(s.music, now, 0.05);
    busSfx.gain.setTargetAtTime(s.sfx, now, 0.05);
    busAmb.gain.setTargetAtTime(0.8 * s.sfx, now, 0.05);
    A.voiceVol = s.voice;
  };
  function gain(v, to) { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  /* ---------- keeping the sound engine light (big fights) ----------
     Every effect is built from fresh nodes. Without limits a big fight made 100-250 nodes a second,
     with many copies of the same sound on the same frame, which overloads the audio thread on iPad.
     - one shared reverb send per level (not a new gain node for every layer)
     - nodes are disconnected when their sound ends
     - each named effect has a minimum gap and a cap on copies playing at once (LIMITS)
     - past VOICE_MAX playing layers, small sounds (steps, casings, ambience) are skipped first */
  const revSends = new Map();
  function sendRev(v) {
    const k = Math.round(v * 20) / 20; let g = revSends.get(k);
    if (!g) { g = gain(k, reverb); revSends.set(k, g); }
    return g;
  }
  let voices = 0;
  const VOICE_MAX = 56;
  function track(src, nodes) {
    voices++;
    src.onended = () => { voices--; for (const n of nodes) { try { n.disconnect(); } catch (_) { } } };
  }
  A.voices = () => voices;
  function now() { return ctx.currentTime; }
  function pan(node, p) {
    if (!ctx.createStereoPanner) return node;
    const s = ctx.createStereoPanner(); s.pan.value = U.clamp(p || 0, -1, 1); node.connect(s); return s;
  }
  // one-shot helpers ------------------------------------------------------
  function osc(type, f0, f1, dur, vol, out, t0, p, rev) {
    if (!A.ready) return;
    const t = t0 || now(), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); const o2 = pan(g, p); o2.connect(out || busSfx); if (rev) o2.connect(sendRev(rev));
    track(o, [o, g, o2]);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, ftype, f0, f1, q, out, t0, p, rev, attack) {
    if (!A.ready) return;
    const t = t0 || now(), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.6;
    f.type = ftype || 'bandpass'; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = q || 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); const o = pan(g, p); o.connect(out || busSfx); if (rev) o.connect(sendRev(rev));
    track(s, [s, f, g, o]);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  // Karplus-Strong pluck: an oud-like string
  const ksCache = new Map();
  function ksBuffer(f, bright) {
    const key = Math.round(f * 10) + (bright ? 'b' : '');
    if (ksCache.has(key)) return ksCache.get(key);
    const sr = ctx.sampleRate, len = Math.floor(sr * 1.8), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    const N = Math.max(2, Math.round(sr / f)), ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = (Math.random() * 2 - 1) * (bright ? 1 : 0.8);
    let idx = 0, prev = 0; const decay = bright ? 0.9965 : 0.995;
    for (let i = 0; i < len; i++) {
      const cur = ring[idx], nxt = ring[(idx + 1) % N];
      const v = decay * 0.5 * (cur + nxt);
      ring[idx] = v * 0.7 + prev * 0.3; prev = v; d[i] = cur; idx = (idx + 1) % N;
    }
    ksCache.set(key, buf); return buf;
  }
  function pluck(f, vol, t0, out, p, bright) {
    if (!A.ready) return;
    const t = t0 || now(), s = ctx.createBufferSource(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    s.buffer = ksBuffer(f, bright); lp.type = 'lowpass'; lp.frequency.value = bright ? 4200 : 2600;
    g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0.0001, t + 1.1, 0.25);
    s.connect(lp); lp.connect(g); const o = pan(g, p || 0); o.connect(out || busMusic); o.connect(sendRev(0.35));
    track(s, [s, lp, g, o]);
    s.start(t); s.stop(t + 1.8);
  }
  function bowed(f, dur, vol, t0, out, attack) {
    if (!A.ready) return;
    const t = t0 || now(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.7;
    const oscs = [0, -6, 7].map(dt => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(lp); return o; });
    const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5; vg.gain.value = f * 0.004; vib.connect(vg); oscs.forEach(o => vg.connect(o.frequency));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.6)); g.gain.setValueAtTime(vol, t + dur - 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); g.connect(out || busMusic); g.connect(sendRev(0.4));
    track(vib, [vib, vg, ...oscs, lp, g]);
    oscs.forEach(o => { o.start(t); o.stop(t + dur + 0.1); }); vib.start(t); vib.stop(t + dur + 0.1);
    return { stop(at) { const s = at || now(); g.gain.cancelScheduledValues(s); g.gain.setValueAtTime(g.gain.value, s); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.05); } };
  }

  /* ================= AMBIENCE ================= */
  let windGain, windFilter, cricketGain;
  function startAmbience() {
    const s = ctx.createBufferSource(); s.buffer = brownBuf; s.loop = true;
    windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 420; windFilter.Q.value = 0.6;
    windGain = gain(0.0, busAmb);
    s.connect(windFilter); windFilter.connect(windGain); s.start();
    // a second, airy layer
    const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf; s2.loop = true;
    const f2 = ctx.createBiquadFilter(); f2.type = 'highpass'; f2.frequency.value = 3500;
    const g2 = gain(0.006, windGain); s2.connect(f2); f2.connect(g2); s2.start();
    cricketGain = gain(0.0, busAmb);
  }
  A.amb = { wind: 0.5, night: 1, dogs: true, birds: 0, radio: 0 };
  function updateAmbience(dt) {
    const a = A.amb, t = now();
    st.windT -= dt;
    if (st.windT <= 0) {
      st.windT = 1.5 + Math.random() * 3;
      const gust = a.wind * (0.05 + Math.random() * 0.06) * A.duck;
      windGain.gain.setTargetAtTime(gust, t, 0.9);
      windFilter.frequency.setTargetAtTime(280 + Math.random() * 380, t, 1.2);
    }
    // crickets fade out as the sun comes
    st.cricketT -= dt;
    if (st.cricketT <= 0 && a.night > 0.15 && !A.busy()) {
      st.cricketT = 0.5 + Math.random() * 0.9;
      const f = 4300 + Math.random() * 500, v = 0.012 * a.night, p = Math.random() * 1.6 - 0.8;
      for (let i = 0; i < 3; i++) osc('sine', f, f, 0.03, v, busAmb, t + i * 0.055, p);
    }
    // dogs far away in the dark
    st.dogT -= dt;
    if (st.dogT <= 0) {
      st.dogT = 7 + Math.random() * 12;
      if (a.dogs && a.night > 0.3) A.dog(Math.random() * 1.6 - 0.8);
    }
    // birds at sunrise
    st.birdT -= dt;
    if (st.birdT <= 0) {
      st.birdT = 0.8 + Math.random() * 2.5 / Math.max(0.2, a.birds);
      if (a.birds > 0.05) A.bird(Math.random() * 1.6 - 0.8, a.birds);
    }
    // radio crackle near checkpoints
    if (a.radio > 0.05 && Math.random() < dt * 1.6) {
      noise(0.08 + Math.random() * 0.25, 0.025 * a.radio, 'bandpass', 1800 + Math.random() * 1500, 0, 3, busAmb, 0, 0.3);
    }
  }
  A.dog = function (p) {
    if (!A.ready) return; const t = now();
    const n = 1 + (Math.random() * 3 | 0);
    for (let i = 0; i < n; i++) {
      const tt = t + i * (0.32 + Math.random() * 0.12), f = 520 + Math.random() * 120;
      noise(0.16, 0.02, 'bandpass', f * 1.6, f, 4, busAmb, tt, p, 0.9);
      osc('sawtooth', f * 0.62, f * 0.4, 0.14, 0.006, busAmb, tt, p, 0.9);
    }
  };
  A.bird = function (p, v) {
    if (!A.ready) return; const t = now(), n = 2 + (Math.random() * 4 | 0), base = 2400 + Math.random() * 1600;
    for (let i = 0; i < n; i++) { const f = base * (0.85 + Math.random() * 0.4); osc('sine', f, f * (1.2 + Math.random() * 0.4), 0.07, 0.012 * v, busAmb, t + i * 0.1, p); }
  };
  A.radio = function (dur, vol) {
    if (!A.ready) return; const t = now(); dur = dur || 1.2;
    noise(dur, 0.05 * (vol || 1), 'bandpass', 2200, 1500, 2.5, busSfx, t, 0.2);
    for (let i = 0; i < 8; i++) noise(0.04, 0.06 * (vol || 1), 'highpass', 4000, 0, 1, busSfx, t + Math.random() * dur, 0.2);
    osc('square', 1200, 1200, 0.05, 0.015, busSfx, t);
  };
  A.heartbeat = function (t0) {
    if (!A.ready) return; const t = t0 || now();
    osc('sine', 70, 40, 0.18, 0.14, busSfx, t); osc('sine', 62, 38, 0.16, 0.09, busSfx, t + 0.22);
  };
  A.cloth = function () { noise(0.5, 0.03, 'bandpass', 900, 2400, 0.8, busSfx, 0, 0, 0, 0.15); };
  A.breath = function () { noise(0.9, 0.02, 'bandpass', 600, 380, 0.7, busSfx, 0, 0, 0, 0.35); };

  /* ================= EFFECTS ================= */
  A.step = function (surface, p, v) {
    const vv = (v || 1) * 0.05;
    if (surface === 'stone') noise(0.05, vv * 0.8, 'bandpass', 2600, 1800, 1.5, busSfx, 0, p);
    else { noise(0.07, vv, 'bandpass', 1500 + Math.random() * 900, 900, 1.2, busSfx, 0, p); noise(0.03, vv * 0.6, 'highpass', 5000, 0, 1, busSfx, now() + 0.02, p); }
  };
  A.jump = function (p) { noise(0.12, 0.03, 'bandpass', 700, 1600, 0.8, busSfx, 0, p); };
  A.land = function (p, h) { noise(0.12, 0.05 * (h || 1), 'lowpass', 800, 200, 0.7, busSfx, 0, p); };
  A.swing = function (p, heavy) { noise(heavy ? 0.24 : 0.17, heavy ? 0.07 : 0.045, 'bandpass', 500, heavy ? 2600 : 2000, 1.4, busSfx, 0, p, 0, 0.05); };
  A.hit = function (p, heavy) {
    osc('sine', heavy ? 160 : 130, 45, 0.18, heavy ? 0.34 : 0.24, busSfx, 0, p, 0.15);
    noise(0.09, heavy ? 0.22 : 0.14, 'lowpass', 1800, 300, 0.8, busSfx, 0, p);
    noise(0.025, 0.08, 'highpass', 3000, 0, 1, busSfx, 0, p);
  };
  A.clang = function (p) {
    const t = now();
    [523, 1347, 2211, 3123].forEach((f, i) => osc('sine', f * (0.97 + Math.random() * 0.06), f, 0.5 - i * 0.08, 0.06 / (i + 1), busSfx, t, p, 0.5));
    noise(0.03, 0.15, 'highpass', 2500, 0, 1, busSfx, t, p);
  };
  A.shot = function (p, far) {
    const t = now(), v = far ? 0.35 : 1;
    noise(0.18, 0.5 * v, 'lowpass', far ? 1600 : 5200, 300, 0.7, busSfx, t, p, far ? 1.0 : 0.6, 0.002);
    osc('sine', 170, 40, 0.16, 0.35 * v, busSfx, t, p);
    noise(0.02, 0.2 * v, 'highpass', 6000, 0, 1, busSfx, t, p);
  };
  A.casing = function (p) { const t = now() + 0.25; osc('triangle', 4200, 3800, 0.04, 0.02, busSfx, t, p); osc('triangle', 3900, 3500, 0.03, 0.012, busSfx, t + 0.09, p); };
  A.click = function () { osc('square', 900, 700, 0.03, 0.03); };
  A.whiz = function (p) { noise(0.12, 0.04, 'bandpass', 3500, 1200, 6, busSfx, 0, p); };
  A.aim = function (p) { osc('sine', 1400, 2200, 0.9, 0.018, busSfx, 0, p); };
  A.hurt = function () { osc('sawtooth', 220, 90, 0.22, 0.07); noise(0.15, 0.12, 'lowpass', 900, 200, 0.6); };
  A.ko = function (p) { noise(0.35, 0.12, 'lowpass', 600, 120, 0.6, busSfx, 0, p, 0.3); osc('sine', 90, 40, 0.3, 0.18, busSfx, now() + 0.05, p); };
  A.coin = function () { const t = now(); osc('triangle', 1320, 1320, 0.07, 0.035, busSfx, t); osc('triangle', 1980, 1980, 0.12, 0.03, busSfx, t + 0.06); };
  A.pickup = function () { if (!A.ready) return; pluck(587, 0.25, 0, busSfx, 0, true); pluck(880, 0.18, now() + 0.08, busSfx, 0, true); };
  A.eat = function () { noise(0.08, 0.05, 'bandpass', 1800, 1200, 2); noise(0.08, 0.05, 'bandpass', 1600, 1100, 2, busSfx, now() + 0.15); if (A.ready) pluck(440, 0.18, now() + 0.3, busSfx, 0, true); };
  A.crate = function (p) { noise(0.35, 0.25, 'lowpass', 1400, 200, 0.8, busSfx, 0, p, 0.3); for (let i = 0; i < 4; i++) noise(0.05, 0.1, 'bandpass', 900 + Math.random() * 900, 0, 3, busSfx, now() + 0.04 + i * 0.05, p); };
  A.boom = function (p, v) {
    v = v || 1; const t = now();
    osc('sine', 75, 28, 1.1, 0.45 * v, busSfx, t, p, 0.4);
    noise(1.0, 0.35 * v, 'lowpass', 700, 90, 0.7, busSfx, t, p, 0.8);
  };
  A.stomp = function (p) { osc('sine', 95, 35, 0.35, 0.35, busSfx, 0, p, 0.3); noise(0.3, 0.15, 'lowpass', 500, 100, 0.7, busSfx, 0, p); };
  A.shout = function (p) { noise(0.5, 0.06, 'bandpass', 380, 520, 3, busSfx, 0, p, 0.5, 0.05); osc('sawtooth', 140, 120, 0.45, 0.025, busSfx, 0, p, 0.5); };
  A.ui = function (k) {
    if (!A.ready) return;
    if (k === 'move') osc('sine', 880, 880, 0.04, 0.025);
    else if (k === 'back') osc('sine', 520, 400, 0.08, 0.03);
    else if (k === 'buy') { pluck(587, 0.25, 0, busSfx, 0, true); pluck(740, 0.2, now() + 0.07, busSfx, 0, true); pluck(880, 0.2, now() + 0.14, busSfx, 0, true); }
    else if (k === 'deny') osc('square', 180, 140, 0.12, 0.03);
    else osc('sine', 660, 990, 0.08, 0.04);
  };
  A.levelUp = function () { if (!A.ready) return; [0, 0.08, 0.16, 0.26].forEach((d, i) => pluck([587, 740, 880, 1175][i], 0.22, now() + d, busSfx, 0, true)); };
  A.checkpoint = function () {
    if (!A.ready) return; const t = now();
    [293.7, 370, 440].forEach((f, i) => pluck(f, 0.25, t + i * 0.12, busSfx, 0, true));
    bowed(146.8, 2.4, 0.05, t, busSfx, 0.5);
  };
  A.revive = function () { if (!A.ready) return; pluck(440, 0.2, 0, busSfx, 0, true); pluck(659, 0.2, now() + 0.1, busSfx, 0, true); };
  A.lost = function () { if (!A.ready) return; bowed(146.8, 3, 0.07, now(), busSfx, 0.3); bowed(155.6, 3, 0.04, now() + 0.4, busSfx, 0.6); };
  A.gate = function () {
    if (!A.ready) return; const t = now();
    noise(3.2, 0.06, 'bandpass', 220, 140, 6, busSfx, t, 0, 0.5, 0.6);   // long metal groan
    osc('sawtooth', 58, 52, 3.0, 0.03, busSfx, t, 0, 0.5);
    A.boom(0, 0.5);
  };

  // drone: a looping buzz that follows a position
  let droneNodes = null;
  A.droneLoop = function (on, p, v) {
    if (!A.ready) return;
    if (on && !droneNodes) {
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = gain(0);
      o1.type = 'sawtooth'; o2.type = 'sawtooth'; o1.frequency.value = 180; o2.frequency.value = 183.5;
      f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8;
      o1.connect(f); o2.connect(f); f.connect(g);
      const pn = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pn) { g.connect(pn); pn.connect(busSfx); } else g.connect(busSfx);
      o1.start(); o2.start(); droneNodes = { o1, o2, g, pn };
    }
    if (!droneNodes) return;
    const t = now();
    if (!on) { droneNodes.g.gain.setTargetAtTime(0, t, 0.3); const d = droneNodes; droneNodes = null; setTimeout(() => { try { d.o1.stop(); d.o2.stop(); } catch (_) { } }, 1500); return; }
    droneNodes.g.gain.setTargetAtTime(0.035 * (v || 1), t, 0.1);
    if (droneNodes.pn) droneNodes.pn.pan.setTargetAtTime(U.clamp(p, -1, 1), t, 0.1);
  };

  /* ================= MUSIC ================= */
  // Hijaz on D: D Eb F# G A Bb C D
  const HIJAZ = [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 261.63, 293.66, 311.13, 369.99, 392.0, 440.0];
  const PHRASES = [
    [[7, 0], [8, 1], [9, 2], [8, 3], [7, 4], [6, 6]],
    [[4, 0], [5, 1], [4, 2], [3, 3], [2, 4], [1, 5], [0, 6]],
    [[0, 0], [2, 1], [3, 2], [4, 3], [5, 5], [4, 6], [3, 7]],
    [[9, 0], [8, 1], [7, 2], [6, 3], [5, 4], [4, 5], [3, 6], [2, 7]],
    [[4, 0], [4, 1], [5, 2], [4, 3], [2, 4], [2, 5], [1, 6], [0, 7]]
  ];
  let droneG, droneF;
  function startDrone() {
    droneF = ctx.createBiquadFilter(); droneF.type = 'lowpass'; droneF.frequency.value = 420;
    droneG = gain(0, busMusic); droneF.connect(droneG);
    [[73.42, 0], [73.42, 8], [110, -5]].forEach(([f, d]) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(droneF); o.start(); });
    const r = gain(0.3, reverb); droneG.connect(r);
  }
  A.setMusic = function (state) { A.mstate = state; };
  A.setIntensity = function (v) { A.target = U.clamp(v, 0, 1); };
  function doum(t, v) { osc('sine', 95, 50, 0.32, 0.32 * v, busMusic, t); noise(0.04, 0.08 * v, 'lowpass', 900, 300, 0.8, busMusic, t); }
  function tek(t, v) { noise(0.05, 0.12 * v, 'highpass', 3200, 0, 1, busMusic, t, 0.1); osc('sine', 820, 700, 0.04, 0.05 * v, busMusic, t); }
  function frame(t, v) { osc('sine', 62, 32, 0.7, 0.4 * v, busMusic, t, 0, 0.4); noise(0.12, 0.12 * v, 'lowpass', 400, 120, 0.7, busMusic, t); }
  const MAQSUM = { d: [0, 5], t: [2, 3, 6] };
  function updateMusic(dt) {
    const k = A.intensity;
    const boss = A.mstate === 'boss';
    A.intensity += (A.target - A.intensity) * Math.min(1, dt * (A.target > A.intensity ? 0.9 : 0.35));
    const t = now();
    const dv = (A.mstate === 'silent' ? 0 : (A.mstate === 'calm' ? 0.012 : 0)) + k * (boss ? 0.1 : 0.07);
    droneG.gain.setTargetAtTime(dv * A.duck, t, 0.4);
    droneF.frequency.setTargetAtTime(300 + k * 700, t, 0.5);
    const tempo = boss ? 112 : 100, stepDur = 60 / tempo / 2;
    // schedule 0.35 s ahead so a slow frame does not make the drums stumble; after a long stall, start again on time
    if (st.nextStep < t) st.nextStep = t + 0.05;
    while (st.nextStep < t + 0.35) {
      const s = st.step % 8, tt = st.nextStep;
      if (k > 0.18 && A.mstate !== 'silent') {
        const pv = U.clamp((k - 0.18) * 1.4, 0, 1) * A.duck;
        if (MAQSUM.d.includes(s)) doum(tt, pv);
        if (MAQSUM.t.includes(s)) tek(tt, pv * (s === 6 ? 1 : 0.7));
        if (k > 0.75 && (s === 1 || s === 7)) tek(tt, pv * 0.35);
        if (boss && (s === 0 || s === 4)) frame(tt, pv);
      }
      if (k > 0.45 && A.mstate !== 'silent') {
        if (s === 0) { st.bar++; st.phrase = (st.bar % 2 === 0 || boss) ? PHRASES[(Math.random() * PHRASES.length) | 0] : null; }
        if (st.phrase) for (const [deg, at] of st.phrase) if (at === s) pluck(HIJAZ[deg] * (boss && Math.random() < 0.3 ? 0.5 : 1), 0.32 * U.clamp((k - 0.45) * 2, 0, 1) * A.duck, tt, busMusic, (Math.random() - 0.5) * 0.4);
        if (boss && s === 0 && st.bar % 2 === 0) bowed(HIJAZ[0] * (st.bar % 4 === 0 ? 1 : 1.5), stepDur * 7, 0.045 * A.duck, tt, busMusic, 0.08);
      }
      st.nextStep += stepDur; st.step++;
    }
    // calm: a single low oud or string note now and then (design 17.2)
    if (A.mstate === 'calm' && k < 0.15 && t - st.lastCalm > 9 + Math.random() * 6) {
      st.lastCalm = t;
      if (Math.random() < 0.6) pluck(HIJAZ[Math.random() < 0.5 ? 0 : 4] * 0.5, 0.28 * A.duck, t, busMusic, 0);
      else bowed(HIJAZ[0] * 0.5, 4.5, 0.05 * A.duck, t, busMusic, 1.5);
    }
  }
  A.swell = function (dur) {           // opening: one string note swells, then cuts
    if (!A.ready) return null; const t = now();
    const a = bowed(73.42, dur + 0.5, 0.11, t, busMusic, dur * 0.85);
    const b = bowed(110, dur + 0.5, 0.05, t + 0.6, busMusic, dur * 0.7);
    return { cut() { a.stop(); b.stop(); A.boom(0, 0.25); } };
  };
  A.victory = function () {
    if (!A.ready) return; const t = now();
    [[0, 0], [2, 0.18], [4, 0.36], [7, 0.6]].forEach(([d, at]) => pluck(HIJAZ[d], 0.32, t + at, busMusic, 0, true));
    bowed(146.83, 5, 0.06, t + 0.6, busMusic, 1.2); bowed(185, 5, 0.04, t + 0.9, busMusic, 1.2); bowed(220, 5, 0.04, t + 1.1, busMusic, 1.2);
  };

  /* ================= VOICE ================= */
  const missing = new Set();
  A.playVoice = function (id, onDur) {
    if (missing.has(id)) return null;
    if (Array.isArray(FAS.VOICES) && !FAS.VOICES.includes(id)) return null;
    let el;
    try { el = new Audio(FAS.voiceFile(id)); } catch (_) { return null; }
    el.volume = U.clamp((A.voiceVol === undefined ? 1 : A.voiceVol) * ((FAS.settings && FAS.settings.master) || 1), 0, 1);
    el.addEventListener('error', () => { missing.add(id); });
    el.addEventListener('loadedmetadata', () => { if (onDur && isFinite(el.duration)) onDur(el.duration); });
    const p = el.play(); if (p && p.catch) p.catch(() => { missing.add(id); });
    return el;
  };
  A.setDuck = function (on) { A.duck = on ? 0.5 : 1; };

  /* ---------- limits on repeated effects ----------
     gap: seconds before the same effect may start again; max: copies at once (within 'win' seconds);
     small: skipped first when the engine is busy. The sounds themselves are unchanged. */
  const LIMITS = {
    shot: { gap: 0.045, max: 5, win: 0.25 }, hit: { gap: 0.04, max: 4, win: 0.2 }, clang: { gap: 0.09, max: 2, win: 0.4 },
    ko: { gap: 0.07, max: 3, win: 0.35 }, whiz: { gap: 0.08, max: 2, win: 0.2, small: 1 }, casing: { gap: 0.07, max: 3, win: 0.3, small: 1 },
    step: { gap: 0.05, max: 4, win: 0.25, small: 1 }, land: { gap: 0.06, max: 3, win: 0.25, small: 1 }, jump: { gap: 0.06, max: 3, win: 0.25, small: 1 },
    swing: { gap: 0.05, max: 4, win: 0.25 }, coin: { gap: 0.06, max: 3, win: 0.3 }, pickup: { gap: 0.08, max: 2, win: 0.3 },
    crate: { gap: 0.08, max: 2, win: 0.3 }, boom: { gap: 0.1, max: 3, win: 0.6 }, stomp: { gap: 0.1, max: 2, win: 0.4 },
    shout: { gap: 0.25, max: 2, win: 0.8 }, aim: { gap: 0.2, max: 2, win: 0.9, small: 1 }, hurt: { gap: 0.08, max: 2, win: 0.3 },
    eat: { gap: 0.2, max: 1, win: 0.4 }, click: { gap: 0.03, max: 3, win: 0.15 }, dog: { gap: 1, max: 1, win: 2, small: 1 },
    bird: { gap: 0.4, max: 2, win: 1, small: 1 }, radio: { gap: 0.3, max: 1, win: 1, small: 1 }, cloth: { gap: 0.2, max: 1, win: 0.5, small: 1 },
    breath: { gap: 0.5, max: 1, win: 0.9, small: 1 }, heartbeat: { gap: 0.3, max: 1, win: 0.4 }
  };
  const lastAt = {}, recent = {};
  A.dropped = 0;
  Object.keys(LIMITS).forEach(k => {
    const fn = A[k], L = LIMITS[k]; if (typeof fn !== 'function') return;
    recent[k] = [];
    A[k] = function () {
      if (!A.ready) return;
      const t = ctx.currentTime, r = recent[k];
      while (r.length && t - r[0] > L.win) r.shift();
      if (t - (lastAt[k] || -9) < L.gap || r.length >= L.max || (voices > VOICE_MAX && (L.small || voices > VOICE_MAX * 1.5))) { A.dropped++; return; }
      lastAt[k] = t; r.push(t);
      return fn.apply(this, arguments);
    };
  });
  // the crickets in updateAmbience are the busiest ambient sound: skip them while the engine is busy
  A.busy = () => voices > VOICE_MAX * 0.7;

  A.update = function (dt) {
    if (!A.ready) return;
    updateAmbience(dt); updateMusic(dt);
  };
  /* ---------- set-piece sounds (events.js) ---------- */
  A.whistle = function () { const t = now(); osc('sine', 2100, 2700, 0.16, 0.06, busSfx, t, 0, 0.3); osc('sine', 2700, 2000, 0.28, 0.06, busSfx, t + 0.18, 0, 0.4); };
  A.fallWhistle = function (p, dur) { osc('sine', 1900, 420, Math.max(0.3, dur), 0.03, busSfx, now() + 0.05, p, 0.3); };
  A.beep = function (p) { const t = now(); for (let i = 0; i < 3; i++) osc('square', 1760, 1760, 0.06, 0.025, busSfx, t + i * 0.12, p); };
  function loopNoise(buf, ftype, f, q) {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = gain(0);
    s.buffer = buf; s.loop = true; fl.type = ftype; fl.frequency.value = f; fl.Q.value = q || 0.8; s.connect(fl); fl.connect(g); s.start();
    const pn = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (pn) { g.connect(pn); pn.connect(busSfx); } else g.connect(busSfx);
    return { s, fl, g, pn };
  }
  let heliN = null;
  A.heli = function (on) {
    const t = now();
    if (on && !heliN) {
      heliN = loopNoise(noiseBuf, 'lowpass', 420, 1);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.type = 'square'; lfo.frequency.value = 11; lg.gain.value = 0.05; lfo.connect(lg); lg.connect(heliN.g.gain); lfo.start(); heliN.lfo = lfo;
      heliN.g.gain.setTargetAtTime(0.05, t, 1.2);
    } else if (!on && heliN) { const h = heliN; heliN = null; h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0, t, 1.2); setTimeout(() => { try { h.s.stop(); h.lfo.stop(); } catch (_) { } }, 4000); }
  };
  let engN = null;
  A.engine = function (on, p, v) {
    const t = now();
    if (on && !engN) {
      engN = loopNoise(brownBuf, 'lowpass', 260, 2);
      const o = ctx.createOscillator(), og = gain(0.5); o.type = 'sawtooth'; o.frequency.value = 46; o.connect(og); og.connect(engN.fl); o.start(); engN.o = o;
    }
    if (!engN) return;
    if (!on) { const e = engN; engN = null; e.g.gain.setTargetAtTime(0, t, 0.4); setTimeout(() => { try { e.s.stop(); e.o.stop(); } catch (_) { } }, 2000); return; }
    engN.g.gain.setTargetAtTime(0.16 * (v || 0), t, 0.2); if (engN.pn) engN.pn.pan.setTargetAtTime(U.clamp(p || 0, -1, 1), t, 0.2);
    engN.o.frequency.setTargetAtTime(44 + Math.sin(t * 3) * 3, t, 0.2);
  };
  let rumN = null;
  A.rumble = function (dur) {
    const t = now();
    if (rumN) { const r = rumN; rumN = null; r.g.gain.cancelScheduledValues(t); r.g.gain.setTargetAtTime(0, t, 0.8); setTimeout(() => { try { r.s.stop(); } catch (_) { } }, 3500); }
    if (dur > 0) { rumN = loopNoise(brownBuf, 'lowpass', 110, 1.5); rumN.g.gain.setTargetAtTime(0.5, t, 0.4); }
  };
  // stop every looping set-piece sound (on restart, title, chapter end)
  A.stopLoops = function () { A.heli(false); A.engine(false); A.rumble(0); A.droneLoop(false); };
  // every sound call is safe before the audio context exists (no user gesture yet)
  const SAFE = { init: 1, applySettings: 1, update: 1, setMusic: 1, setIntensity: 1, setDuck: 1, playVoice: 1 };
  Object.keys(A).forEach(k => {
    const f = A[k]; if (typeof f !== 'function' || SAFE[k]) return;
    A[k] = function () { if (!A.ready) return k === 'swell' ? { cut() { } } : undefined; return f.apply(A, arguments); };
  });
})();
