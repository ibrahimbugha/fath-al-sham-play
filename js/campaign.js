/* V2 campaign layer ("Make your own Thawra"): your profile (name, look, faction; the flag is always the revolution flag),
   story choices and endings, chapter numbering in the order YOU chose, and name lookups.
   Later stages add volunteers, the base, spies and the weaponsmith on top of this file.
   Every person here is made up. */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const U = FAS.U, C = FAS.CONFIG, t = FAS.t;
  const Camp = FAS.Camp = {};

  /* ================= profile: who you are ================= */
  // options the create screen cycles through (all colours code-drawn, nothing real or branded)
  Camp.OPT = {
    head: ['scarf', 'shemagh', 'cap', 'bare'],
    jacket: [['#4d5a3a', '#6f7d52'], ['#3e4a5a', '#5d6a80'], ['#5a4636', '#7a624e'], ['#2f3a2e', '#4a5a46'], ['#5a5a52', '#7a7a70'], ['#3a2e3e', '#5a4a5e']],
    scarf: [['#e9dcc0', '#9c2f2f'], ['#e9dcc0', '#1f1f1f'], ['#d8cfb8', '#2f5a3a'], ['#c9c2b0', '#3a4a7a'], ['#e0d0b0', '#8a5a2a']],
    skin: ['#c48a64', '#b67c58', '#d09a74', '#a8704e', '#c99470'],
    beard: ['#241a14', '#1a1410', '#3a2a1e', null],
  };
  // the flag is always the flag of the Thawra (4 Dec, Ibrahim): green, white, black, three red stars. Not a choice.
  Camp.FLAG_COLS = ['#1f7a3a', '#f4f1e6', '#1a1a1a'];
  Camp.STAR_COL = '#c8252e';
  Camp.thawraFlag = () => ({ c: [0, 1, 2], e: 0 });
  // old saves may hold another flag (colour and emblem pickers were removed): always set the Thawra flag back
  Camp.fixProfile = function (p) { if (p) p.flag = Camp.thawraFlag(); return p; };
  Camp.NAMES = ['Abu Ubaida', 'Abu Hamza', 'Abu Khalid', 'Abu Yaman', 'Abu Omar', 'Abu Zaid', 'Abu Bakr al-Shami', 'Abu Layth'];
  Camp.FACTIONS = ['The Free Dawn', 'The Olive Brigade', 'The Sons of the Road', 'The People of the Grove', 'The First Light', 'The Northern Gate', 'The Patient Tree'];

  Camp.newProfile = function () {
    return { name: Camp.NAMES[0], faction: Camp.FACTIONS[0], head: 0, jacket: 0, scarf: 0, skin: 0, beard: 0, flag: Camp.thawraFlag() };
  };
  Camp.profile = () => (FAS.Game && FAS.Game.S && FAS.Game.S.profile) || Camp.preview || Camp.newProfile();

  // dress the player in the chosen look (Rig.LOOKS.player is shared by the player, scenes and portraits)
  Camp.applyLook = function (p) {
    p = p || Camp.profile();
    const L = FAS.Rig.LOOKS.player, O = Camp.OPT;
    L.head = O.head[p.head % O.head.length];
    const j = O.jacket[p.jacket % O.jacket.length]; L.jacket = j[0]; L.jacketL = j[1]; L.vest = U.shade(j[0], .78);
    const s = O.scarf[p.scarf % O.scarf.length]; L.scarf = s[0]; L.scarfStripe = s[1];
    L.shemagh = s[0]; L.agal = '#1e1e1e'; L.cap = U.shade(j[0], .6);
    L.skin = O.skin[p.skin % O.skin.length];
    L.beard = O.beard[p.beard % O.beard.length];
  };

  /* ================= names: story people, volunteers and you ================= */
  Camp.names = {};   // id -> display name for people made at runtime (volunteers)
  Camp.nm = function (id) {
    if (!id) return '';
    if (typeof id === 'object') id = id.id;
    if (Camp.names[id]) return Camp.names[id];
    return t('name_' + id);
  };
  FAS.nm = Camp.nm;

  /* ================= chapter order (you choose it) ================= */
  // the number of a chapter is the order you played it in: 1 for Idlib, then 2 and 3 in your order
  Camp.chapterNum = function (id) {
    const S = FAS.Game && FAS.Game.S; if (!S) return (FAS.Chapters[id] || {}).num || 1;
    const i = (S.liberated || []).indexOf(id);
    return i >= 0 ? i + 1 : (S.liberated || []).length + 1;
  };
  Camp.chapterLabel = id => t('chapter_n', { n: Camp.chapterNum(id) });
  Camp.builtChapters = () => Object.keys(FAS.Chapters).filter(k => FAS.Chapters[k].build && !FAS.Chapters[k].isBase);

  /* ================= story choices and endings ================= */
  // three ways a Thawra can lean. Every option is honourable: no cruelty is ever offered.
  Camp.TRAITS = ['mercy', 'people', 'iron'];
  Camp.newStory = () => ({ mercy: 0, people: 0, iron: 0, choices: {} });
  Camp.choose = function (S, id, opt) {
    S.story = S.story || Camp.newStory();
    if (S.story.choices[id]) return;
    S.story.choices[id] = opt.key;
    for (const k in (opt.fx || {})) S.story[k] = (S.story[k] || 0) + opt.fx[k];
  };
  // the trait that leads (ties go to the people)
  Camp.lean = function (S) {
    const s = (S && S.story) || Camp.newStory();
    let best = 'people', v = s.people;
    if (s.mercy > v) { best = 'mercy'; v = s.mercy; }
    if (s.iron > v) { best = 'iron'; v = s.iron; }
    return best;
  };

  /* ================= the flag ================= */
  // draws the Thawra flag waving (the flag argument is ignored: it is always the same flag). x,y = top-left of the cloth, w,h = size, T = time for the wave
  Camp.drawFlag = function (c, flag, x, y, w, h, T, wave) {
    const cols = Camp.FLAG_COLS;
    const amp = wave === undefined ? h * .06 : wave, N = 14;
    const yOff = k => Math.sin(T * 3.2 - k * 4.2) * amp * k;
    c.save();
    // three stripes, drawn as strips so the cloth waves
    for (let s = 0; s < 3; s++) {
      c.fillStyle = cols[s];
      c.beginPath();
      for (let i = 0; i <= N; i++) { const k = i / N; c.lineTo(x + k * w, y + s * h / 3 + yOff(k)); }
      for (let i = N; i >= 0; i--) { const k = i / N; c.lineTo(x + k * w, y + (s + 1) * h / 3 + yOff(k) + (s < 2 ? .6 : 0)); }
      c.fill();
    }
    // shading of the folds
    for (let i = 0; i < N; i++) {
      const k = i / N, sh = Math.cos(T * 3.2 - k * 4.2) * .14 * Math.min(1, k * 3);
      c.fillStyle = sh > 0 ? 'rgba(255,255,255,' + sh.toFixed(3) + ')' : 'rgba(0,0,0,' + (-sh).toFixed(3) + ')';
      c.fillRect(x + k * w, y + yOff(k + .5 / N), w / N + .5, h);
    }
    // three red stars on the white stripe, each riding the wave where it sits
    const r = h * .11;
    c.fillStyle = Camp.STAR_COL;
    const star = (sx, sy, sr) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? sr * .42 : sr; c.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); } c.fill(); };
    for (const k of [.3, .5, .7]) star(x + w * k, y + h * .5 + yOff(k), r);
    c.restore();
  };
  // a flag on a pole standing on the ground at (gx, gy). raise: 0..1 how far up the cloth is
  Camp.drawFlagPole = function (c, gx, gy, hgt, T, raise, flag) {
    raise = raise === undefined ? 1 : raise;
    c.fillStyle = '#2a2622'; c.fillRect(gx - 2.5, gy - hgt, 5, hgt);
    c.fillStyle = '#c9a23a'; c.beginPath(); c.arc(gx, gy - hgt - 4, 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(gx, gy, 14, 4, 0, 0, Math.PI * 2); c.fill();
    const fw = hgt * .5, fh = hgt * .32, top = gy - 12 - fh - (hgt - fh - 20) * raise;
    Camp.drawFlag(c, flag, gx + 2, top, fw, fh, T);
  };

  /* ================= VOLUNTEERS (design 20.3) =================
     Nobody is bought. People step forward in villages you free, and you accept or refuse each one.
     S.people is everyone who ever joined. S.army is the squad that fights with you (status 'squad').
     The rest wait at the Idlib base. */
  const FIRST = ['Ammar', 'Fadi', 'Rami', 'Tariq', 'Anas', 'Wael', 'Hussam', 'Ziad', 'Majd', 'Yaman', 'Iyad', 'Salem', 'Jamal', 'Kareem', 'Ghaith',
    'Hadi', 'Laith', 'Nabil', 'Qusay', 'Rakan', 'Saeed', 'Taher', 'Walid', 'Yahya', 'Zakariya', 'Firas', 'Muhannad', 'Hassan', 'Mustafa', 'Abdullah', 'Shadi', 'Ayham'];
  // what they say tells you who they are (and, later, gives a spy away)
  Camp.QUOTES = [
    { id: 'vq1', trait: 'press' }, { id: 'vq2' }, { id: 'vq3' }, { id: 'vq4' }, { id: 'vq5', trait: 'veteran' }, { id: 'vq6' },
    { id: 'vq7', trait: 'rifle' }, { id: 'vq8', trait: 'money' }, { id: 'vq9', trait: 'driver' }, { id: 'vq10' }, { id: 'vq11', trait: 'shepherd' }, { id: 'vq12', trait: 'nurse' },
    { id: 'vq13', trait: 'smith' }, { id: 'vq14', trait: 'baker' }
  ];
  Camp.hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  // a made-up look for a volunteer, from the same palette as everyone else
  Camp.makeLook = function (R, role) {
    const pick = a => a[Math.floor(R() * a.length)];
    const jk = pick([['#4a4438', '#6a624e'], ['#3a4a5a', '#5a6a7e'], ['#5a3e36', '#7a5a4e'], ['#4e5a46', '#6e7a62'], ['#56603e', '#77825a'], ['#3e3a4a', '#5e5a6e'], ['#6a5a40', '#8a7a5a']]);
    const sc = pick([['#d8cfb8', '#5a3a2a'], ['#c8b088', '#6a4a2a'], ['#e0d6c0', '#2a4a6a'], ['#a89878', '#5a4a30'], ['#4f7a5a', '#2f4f3a'], ['#8a6a4a', '#3a2a1e']]);
    const head = pick(['bare', 'cap', 'shemagh', 'bare', 'cap']);
    return {
      scale: .95 + R() * .1, build: .9 + R() * .22, skin: pick(['#c48a64', '#b67c58', '#c99470', '#bf8a66', '#cc9a74', '#b88462']),
      hair: pick(['#1a1410', '#241a12', '#2a1d14', '#16110d']), beard: R() < .7 ? pick(['#1e1712', '#2a1f16', '#201812']) : null,
      jacket: jk[0], jacketL: jk[1], pants: pick(['#30343c', '#2e3036', '#3a3a36', '#34302a']), boots: '#231a14',
      scarf: sc[0], scarfStripe: sc[1], head, cap: pick(['#3a3a30', '#4a4038', '#2b2b2f']), shemagh: pick(['#d8cbb0', '#e0d6c0', '#ebe6da']), agal: '#1e1e1e',
      belt: '#2a2118', weapon: role === 'gunner' ? 'rifle' : 'staff'
    };
  };
  Camp.newPerson = function (o) {
    const cfg = C.soldiers[o.role] || C.soldiers.fighter, V = C.volunteers;
    const raw = !!o.raw, mhp = raw ? Math.max(2, Math.round(cfg.hp * V.rawHp)) : cfg.hp;
    return Object.assign({ lvl: 1, xp: 0, hp: mhp, mhp, alive: true, status: 'squad', job: null, raw, brings: 0, kos: 0, chapters: 0 }, o);
  };
  // the people who step forward in one village (made once, then kept in the save)
  Camp.batch = function (S, vk, n) {
    S.vols = S.vols || {};
    if (S.vols[vk]) return S.vols[vk];
    const R = U.rng(((S.seed || 1) ^ Camp.hash(vk)) | 0), V = C.volunteers, list = [];
    const used = new Set((S.people || []).map(p => p.name).concat(Object.values(S.vols).flat().map(p => p.name)));
    for (let i = 0; i < n; i++) {
      let name = FIRST[Math.floor(R() * FIRST.length)], guard = 0;
      while (used.has(name) && guard++ < 40) name = FIRST[Math.floor(R() * FIRST.length)];
      used.add(name);
      const q = Camp.QUOTES[Math.floor(R() * Camp.QUOTES.length)];
      const gun = q.trait === 'rifle' || R() < V.rifleChance, role = gun ? 'gunner' : 'fighter';
      const money = q.trait === 'money' ? V.money[1] : R() < V.moneyChance ? Math.round((V.money[0] + R() * (V.money[1] - V.money[0])) / 10) * 10 : 0;
      const id = 'v_' + vk + '_' + i;
      list.push({ id, name, role, brings: money, gun, quote: q.id, trait: q.trait || null, raw: q.trait !== 'veteran', look: Camp.makeLook(R, role), from: vk, offer: 'open' });
    }
    if (FAS.Spy) FAS.Spy.roll(S, vk, list, R);
    S.vols[vk] = list;
    return list;
  };
  // make runtime names and looks known to the game (after a load, a new batch, or a new person)
  Camp.link = function (S) {
    S.people = S.people || [];
    for (const p of S.people.concat(Object.values(S.vols || {}).flat())) {
      if (p.name) Camp.names[p.id] = p.name;
      if (p.look && FAS.Rig) FAS.Rig.LOOKS[p.id] = p.look;
    }
    S.army = S.people.filter(p => p.alive && p.status === 'squad');
    return S;
  };
  Camp.squadMax = function (S) {
    const V = C.volunteers, flags = (S.stats && S.stats.flags) || 0;
    return Math.min(V.squadMax, V.squadStart + Math.floor(flags / 2));
  };
  Camp.squadCount = S => (S.people || []).filter(p => p.alive && p.status === 'squad').length;
  Camp.atBase = S => (S.people || []).filter(p => p.alive && p.status === 'base');
  // accept a volunteer: into the squad if there is room, otherwise to the base
  Camp.accept = function (S, d) {
    if (S.people.some(p => p.id === d.id)) return null;
    const p = Camp.newPerson({ id: d.id, name: d.name, role: d.role, raw: !!d.raw, look: d.look, from: d.from, quote: d.quote, trait: d.trait, story: !!d.story, spy: !!d.spy });
    p.status = Camp.squadCount(S) < Camp.squadMax(S) ? 'squad' : 'base';
    if (d.brings) S.funds += d.brings;
    d.offer = 'yes';
    S.people.push(p); Camp.link(S);
    return p;
  };
  Camp.refuse = function (S, d) { d.offer = 'no'; };
  // story volunteers of a chapter (Muhammad, Sami, Adnan and the others), as offers
  // the spoken line for an offer; generic quotes get this person's name as the speaker
  Camp.lineFor = function (d) {
    if (d.story) return d.quote;
    const k = 'vq_' + d.id;
    if (!FAS.LINES[k] && FAS.LINES[d.quote]) FAS.LINES[k] = Object.assign({}, FAS.LINES[d.quote], { name: 'name_' + d.id });
    return k;
  };
  Camp.storyOffers = function (S, chapter) {
    S.vols = S.vols || {};
    const key = chapter + '_story';
    if (!S.vols[key]) S.vols[key] = (C.recruits[chapter] || []).map(r => ({ id: r.id, name: null, role: r.role, brings: r.brings || 0, gun: !!r.gun, quote: r.line, story: true, raw: false, from: key, offer: 'open', pen: !!r.pen }));
    return S.vols[key];
  };
  Camp.move = function (S, id, status) {
    const p = S.people.find(q => q.id === id); if (!p || !p.alive) return false;
    if (status === 'squad' && p.status !== 'squad' && (p.wounded || Camp.squadCount(S) >= Camp.squadMax(S))) return false;
    p.status = status; if (status === 'squad') p.job = null;
    Camp.link(S); return true;
  };
  // a raw recruit who reaches level 2 is a real fighter now
  Camp.levelUp = function (p) {
    const cfg = C.soldiers[p.role] || C.soldiers.fighter;
    if (p.raw && p.lvl >= 2) { p.raw = false; p.mhp = cfg.hp + (p.lvl - 1) * C.soldiers.hpPerLevel; p.hp = p.mhp; return true; }
    return false;
  };
})();

/* volunteers waiting by the office door in a chapter's first village (V2) */
FAS.Camp.officeNPCs = function (K, x, F) {
  const S = K.w.S, Camp = FAS.Camp;
  const offers = Camp.storyOffers(S, S.chapter).concat(Camp.batch(S, S.chapter + '_v1', FAS.CONFIG.volunteers.perVillage[0]));
  Camp.link(S);
  let i = 0;
  for (const d of offers) {
    if (d.offer !== 'open') continue;
    if (d.pen && !F.penOpen) continue;          // still locked in the pen
    if (K.w.npcs.some(n => n.id === 'rec_' + d.id)) continue;
    K.npc(d.id, x + i * 58, { face: -1, id: 'rec_' + d.id }); i++;
  }
};
