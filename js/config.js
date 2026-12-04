/* Fath al-Sham: every tunable number lives here.
   All values are PLACEHOLDERS (design file 15d: numbers are tuned last, by testing). */
window.FAS = window.FAS || {};
FAS.CONFIG = {
  view: { w: 1280, h: 720, ground: 600, touchScale: 1.25 },   // touchScale: highest drawing scale on tablets and phones (frame rate)

  physics: {
    gravity: 2300,
    runSpeed: 300,
    accelGround: 14,
    accelAir: 7,
    jumpVel: -830,        // about 150 px high
    jumpCut: -340,        // release jump early = shorter hop
    coyote: 0.1,
    jumpBuffer: 0.12,
    crouchSpeed: 0,       // you do not move while in cover
    fallDamage: 1         // falling into the river below the bridge
  },

  player: {
    hp: 6,
    invuln: 1.1,
    knockback: 320,
    staff: {               // never runs out
      dmg: [1, 1, 2],      // 3-hit combo, last hit is strongest
      time: [0.30, 0.30, 0.40],
      comboWindow: 0.32,
      reach: 78,
      knock: [180, 180, 420],
      hitStop: 0.055,
      // smooth fighting (world.js): a press is kept this long; the next hit starts this far into a swing;
      // past cancelAt a swing can be cut short by a jump, a shot or walking; turnTo: snap to a foe this close behind
      buffer: 0.28, chainAt: 0.72, cancelAt: 0.68, turnTo: 110,
      moveIn: [0.25, 0.6],  // how much you can walk while swinging: at the start, near the end
      // heavy strike (L / Y / 💥): slow, a bit stronger than a normal hit (not double), breaks a raised shield
      heavy: { dmg: 1.5, time: 0.55, knock: 340, cool: 0.45, reach: 92 },
      // how many soldiers one swing can reach: the nearest first (combo hits 1, 2, 3, then the heavy blow)
      maxTargets: [1, 1, 2, 3]   // 4 Dec eased from [1,1,2,2]; Hard keeps the old values (difficulty.presets.hard.fight)
    },
    // stamina (world.js, bar under your health): strikes use it, it comes back when you stop swinging.
    // With too little left you cannot strike, so mashing J runs dry.
    stamina: { max: 100, cost: [12, 12, 18], heavyCost: 30, regen: 46, delay: 0.5, emptyWait: 0.65 },   // 4 Dec eased (was 14/14/20, 34, 40, .55, .8)
    eatTime: 0.55,
    reviveTime: 1.4,
    reviveRange: 80
  },

  rifle: {               // Chapter 2: hold to fire
    price: 450, dmg: 1, cooldown: 0.13, speed: 1700, range: 1050, spread: 0.035, startAmmo: 60, maxAmmo: 120, auto: true
  },

  // V2 stage 5: more guns (hold to fire the machine gun; the sniper shot goes through two men)
  mg: { dmg: 1, cooldown: 0.085, speed: 1600, range: 950, spread: 0.07, startAmmo: 90, maxAmmo: 200, auto: true },
  sniper: { dmg: 4, cooldown: 1.05, speed: 2600, range: 1800, spread: 0, startAmmo: 20, maxAmmo: 120, pierce: 2 },
  weapons: {
    // blueprint found when you free a place (chapter_v2) or a whole province (chapter_end)
    unlock: { idlib_v2: 'grenade', idlib_end: 'mg', aleppo_v2: 'rocket', aleppo_end: 'sniper', hama_v2: 'drone' },
    // made at the weaponsmith: materials in lira; gear is made in batches up to a carry limit
    make: {
      pistol: { cost: 120 }, rifle: { cost: 450 }, mg: { cost: 650 }, sniper: { cost: 700 },
      grenade: { cost: 90, batch: 3, max: 6 }, rocket: { cost: 160, batch: 2, max: 4 }, drone: { cost: 260, batch: 1, max: 2 }
    },
    gearCool: 0.7,
    grenade: { throwX: 560, throwY: 520, fuse: 1.15, radius: 150, dmg: 4 },
    rocket: { speed: 1300, range: 1200, radius: 170, dmg: 6 },
    // the Shaheen (ours only): marks the biggest group ahead, then a run of bombs across it
    drone: { speed: 1000, range: 1300, radius: 175, dmg: 6, bombs: 3, spread: 150, mark: .7, slow: .1 }
  },
  // V2 stage 5: a soldier nobody helps up in time is carried to the base hospital
  hospital: { noStaff: 0.35, staffed: 0.6, perWorker: 0.15, max: 0.92 },

  pistol: {
    price: 120,
    dmg: 1,
    cooldown: 0.3,
    speed: 1500,
    range: 950,
    startAmmo: 24,
    maxAmmo: 60
  },

  shop: {
    ammoPack: { price: 30, amount: 12 },
    olive: { price: 20 }
  },

  olives: { max: 6, heal: 2, farmerGift: 3 },

  money: {
    start: 0,
    coinValue: 5,
    loot: { guard: 20, shield: 30, gunner: 35, sniper: 60, truck: 0, wallguard: 25, boss: 400, boss2: 600, boss3: 800 },
    villageReward: { v1: 150, v2: 250 },
    chapterReward: 300,
    villageIncome: 40      // per liberated village, paid after each chapter
  },

  // boss fight feel (world.js): at rageAt of his health a boss roars and fights faster
  bossFeel: { rageAt: .5, rageSpeed: 1.1, rageQuick: .86, hitStop: 1.4 },   // 4 Dec eased (was 1.15, .8)
  // the first enemy ever of a new kind (tips.js): weaker and slower so the player can learn it
  firstMeet: { hp: .5, slow: 1.7, speed: .8, dmg: .6 },
  enemies: {
    guard:  { hp: 4, speed: 95,  reach: 34, windup: 0.5,  recover: 0.45, cool: 1.3, dmg: 1, wakeRange: 760 },
    shield: { hp: 6, speed: 62,  reach: 36, windup: 0.55, recover: 0.6,  cool: 1.6, dmg: 1, wakeRange: 760,
              raiseTime: 0.6, searchTime: 2.6 },
    gunner: { hp: 4, aim: 1.05, shotCool: 2.4, dmg: 1, range: 820, wakeRange: 900 },
    sniper: { hp: 4, aim: 1.7, shotCool: 3.2, dmg: 2, range: 1500, wakeRange: 1500 },
    truck: { hp: 18, speed: 78, contactDmg: 1, boom: 160, wakeRange: 3000 },
    boss: {
      hp: 50, speed: 88, angrySpeed: 118, reach: 52, windup: 0.6, recover: 0.6, cool: 1.15, dmg: 2,
      slamTell: 0.85, slamSpeed: 720, slamTime: 1.3, slamDmg: 2, crateStun: 2.6, wallStun: 1.0,
      slamEvery: 4.2,
      shieldWallAt: [0.66, 0.33],  // calls two shield guards at these health fractions
      babaEvery: 8                 // below half health he radios for barrel bombs this often (seconds)
    },
    // Chapter 2 commander: Mazen, the Colonel of the Ring Road
    boss2: {
      hp: 70, speed: 70, reach: 50, windup: 0.55, recover: 0.6, cool: 1.2, dmg: 2,
      sweepTell: 1.1, sweepTime: 2.2, sweepDmg: 2, sweepEvery: 7,      // machine-gun sweep (crouch behind a crate)
      mortarEvery: 9, mortarShells: 3, mortarDmg: 2, mortarR: 110,      // mortar call (shadows on the ground)
      reloadStun: 2.4,                                                   // after a sweep he reloads: double damage
      helpAt: 0.5                                                        // below this health two of his men run in (the army has no drones)
    },
    // Chapter 3 commander: Nidal, the Keeper of the Mountain
    boss3: {
      hp: 64, speed: 80, reach: 56, windup: 0.6, recover: 0.7, cool: 1.1, dmg: 2,
      turn: 0.75,                                                        // seconds before he turns to face you (get behind him)
      chargeTell: 0.85, chargeSpeed: 640, chargeEvery: 6.5, stunTime: 2.2, // shield charge: stunned if he hits a crate
      grenadeEvery: 8, grenades: 3, grenadeDmg: 2, grenadeR: 90,          // lobbed grenades (marks on the ground)
      snipersAt: 0.5                                                     // below this health two snipers join from the ridge
    }
  },

  soldiers: {
    fighter: { hp: 5, dmg: 1, speed: 230, reach: 34, cool: 0.85 },
    gunner:  { hp: 4, dmg: 1, speed: 220, range: 520, cool: 1.25 },
    downTime: 12,          // seconds you have to help a fallen soldier up
    reviveHp: 0.5,         // fraction of health after being helped up
    xpPerKO: 10,
    xpLevels: [0, 30, 80, 150, 250],
    hpPerLevel: 1
  },

  // V2: story volunteers at each chapter's first village (nobody is bought).
  // brings: lira they bring with them. gun: they bring their own rifle (they fight as gunners).
  recruits: {
    idlib: [
      { id: 'muhammad', role: 'fighter', brings: 0,   line: 'rec_c1', nameKey: 'name_muhammad', pen: true },
      { id: 'yusuf',    role: 'gunner',  brings: 0,   line: 'rec_c2', nameKey: 'name_yusuf', gun: true }
    ],
    aleppo: [
      { id: 'khalid', role: 'gunner',  brings: 0,   line: 'rec2_c1', nameKey: 'name_khalid', gun: true },
      { id: 'omar',   role: 'fighter', brings: 120, line: 'rec2_c2', nameKey: 'name_omar' },
      { id: 'sami',   role: 'fighter', brings: 0,   line: 'rec2_c3', nameKey: 'name_sami', pen: true }
    ],
    hama: [
      { id: 'bilal', role: 'gunner',  brings: 0,   line: 'rec3_c1', nameKey: 'name_bilal', gun: true },
      { id: 'hamza', role: 'fighter', brings: 160, line: 'rec3_c2', nameKey: 'name_hamza' },
      { id: 'adnan', role: 'fighter', brings: 0,   line: 'rec3_c3', nameKey: 'name_adnan', pen: true }
    ]
  },

  // V2 volunteers (design 20.3)
  // V2: after this many falls at one checkpoint, you start again with at least this much
  retry: { after: 2, olives: 2, ammo: 20 },
  // V2 stage 7: victory. Prisoners freed from the army's prison when a province is free (made-up numbers).
  victory: { prisoners: { idlib: 14, aleppo: 32, hama: 21 }, rebuildSpan: 6000 },
  // V2 stage 6: side content that makes a chapter 25 to 30 minutes (rescues, a counterattack)
  // rescue spots: outside every village fight, no river gap or wall; guards appear only when you walk up and no other fight runs
  side: {
    rescues: {
      idlib:  [{ at: 28000, from: 2, families: 2, volunteer: true, guards: [['guard', -260], ['guard', 180], ['gunner', 340]] },
               { at: 35300, from: 3, families: 3, volunteer: false, guards: [['shield', -240], ['guard', 160], ['gunner', 300], ['guard', 420]] }],
      aleppo: [{ at: 26150, from: 2, families: 2, volunteer: true, guards: [['guard', -240], ['shield', 200], ['gunner', 360]] },
               { at: 34200, from: 3, families: 3, volunteer: false, guards: [['shield', -260], ['guard', 160], ['gunner', 320], ['sniper', 520]] }],
      hama:   [{ at: 20300, from: 1, families: 2, volunteer: true, guards: [['guard', -240], ['guard', 180], ['gunner', 340], ['shield', 460]] },
               { at: 35000, from: 3, families: 3, volunteer: false, guards: [['shield', -260], ['guard', 160], ['gunner', 300], ['sniper', 520], ['guard', 600]] }]
    },
    counterDelay: 14, counterReward: 120,
    counterWaves: [
      [['guard', 'R', 0], ['guard', 'R', 0.8], ['gunner', 'R', 1.8]],
      [['guard', 'L', 0], ['shield', 'R', 0.6], ['gunner', 'R', 1.6], ['guard', 'L', 2.2]],
      [['shield', 'R', 0], ['guard', 'R', 0.6], ['guard', 'L', 1.2], ['gunner', 'R', 2], ['gunner', 'L', 2.6]]
    ]
  },
  // V2 stage 4: spies. A spy looks and talks like everyone else; only what he does and says gives him away.
  spies: {
    chance: 0.4,                // chance a batch of village volunteers hides a spy (one spy at a time, never in the first village)
    reportTrue: 0.7,            // share of soldiers' reports that are about the real spy
    slipChance: 0.6, slipAfter: [70, 150],   // a spy in your squad slips off with a radio once a chapter (seconds into a part)
    hard: { hp: 1.25, dmg: 1, cool: 0.85, react: 0.9 },   // enemies while a spy is with you
    basePower: 3,               // extra strength of base attacks while a spy is with you (and they always come)
    ambushAt: 1500, rescueAt: 2300,
    ambushWaves: [[['guard', 'L', 0], ['guard', 'R', 0.3], ['gunner', 'R', 1.2]], [['shield', 'L', 0], ['guard', 'R', 0.6], ['gunner', 'L', 1.4]]],
    rescueWaves: [[['guard', 'R', 0], ['guard', 'R', 0.5], ['gunner', 'R', 1]], [['guard', 'L', 0], ['shield', 'R', 0.6], ['gunner', 'R', 1.2], ['guard', 'L', 1.8]]],
    tradeFamilies: 3
  },
  // V2 stage 3: the Idlib base. Work is counted once per chapter you finish.
  base: {
    buildings: {
      smith:    { slots: 2, trait: 'smith' },     // makes ammo, and weapons from blueprints (needs a worker)
      hospital: { slots: 2, trait: 'nurse' },     // heals the wounded, makes healing olives
      training: { slots: 3 },                     // everyone here gains one level
      bakery:   { slots: 3, trait: 'baker' },     // feeds the base and sells bread: lira
      garage:   { slots: 2, trait: 'driver', cost: 400 }   // must be built; drivers bring in goods
    },
    smithAmmo: 8, hospitalOlives: 1, bakeryLira: 40, garageLira: 30, traitMult: 2,
    // attacks on the base: chance per chapter finished (by how many chapters are done)
    attackChance: [0, 0.6, 0.75, 0.85, 0.9],
    liveShare: 0.5,                 // share of attacks you get warned about and can go and fight yourself
    attackPower: [0, 5, 8, 11, 14], // strength of the attack, by chapters done
    guard: { raw: 1, vet: 2, perLvl: 1, shepherd: 1 },
    lossShare: 0.3, lossMax: 300,   // lira taken if the attack gets in
    defendReward: 150,
    waves: [
      [['guard', 'R', 0], ['guard', 'R', 1.2], ['gunner', 'R', 2.4]],
      [['guard', 'R', 0], ['shield', 'R', 1], ['guard', 'R', 2], ['gunner', 'R', 3]],
      [['guard', 'R', 0], ['guard', 'R', .8], ['shield', 'R', 1.6], ['gunner', 'R', 2.6], ['guard', 'R', 3.4]]
    ]
  },
  volunteers: {
    squadStart: 5, squadMax: 10,   // squad size grows by one for every two villages that fly your flag
    perVillage: [1, 2, 2],         // new faces who step forward in village 1 (besides the story ones), 2 and 3
    rawHp: 0.6,                    // a raw recruit has this share of normal health...
    rawCool: 1.4,                  // ...and is this much slower between attacks, until he reaches level 2
    moneyChance: 0.3, money: [60, 180],
    rifleChance: 0.25
  },

  commanders: { price: 5000, max: 4 },   // stub, built in a later version

  /* ---------- DIFFICULTY ----------
     One knob for the player (Settings > Difficulty) and one curve through each chapter.
     Enemy number = base number above x preset x tier.  hp/dmg/speed: bigger = harder.
     react: wind-up and aim times (smaller = faster enemies).  cool: rest between attacks (smaller = more attacks).
     spawn: how many fighters each wave and ambush brings. */
  difficulty: {
    presets: {
      easy:   { hp: 0.8, dmg: 1.0, speed: 0.9,  react: 1.25, cool: 1.3,  spawn: 0.75, playerHp: 8 },
      normal: { hp: 1.0, dmg: 1.0, speed: 1.05, react: 0.9,  cool: 0.82, spawn: 1.1,  playerHp: 6, bossHp: 0.92 },   // 4 Dec eased (was speed 1.1, react .85, cool .75, spawn 1.2, bossHp 1)
      hard:   { hp: 1.3, dmg: 1.5, speed: 1.2,  react: 0.7,  cool: 0.6,  spawn: 1.5,  playerHp: 6,
                // Hard keeps the fight rules from before the 4 Dec easing
                fight: { stamina: { cost: [14, 14, 20], heavyCost: 34, regen: 40, delay: 0.55, emptyWait: 0.8 }, maxTargets: [1, 1, 2, 2], bossFeel: { rageSpeed: 1.15, rageQuick: .8 } } }
    },
    // tiers rise through a chapter: 0 = teaching start, 1 = first village, 2 = broken road, 3 = second village and the boss
    tiers: [
      // soldiers take 3 to 5 hits at every tier (Ibrahim, 3 Dec): base hp 4-5 x tier hp below. Bosses use bossHp.
      { hp: 0.8,  bossHp: 0.8,  dmg: 1, speed: 0.85, react: 1.35, cool: 1.4,  spawn: 1 },
      { hp: 1.0,  bossHp: 1.0,  dmg: 1, speed: 1.0,  react: 1.1,  cool: 1.15, spawn: 1 },
      { hp: 1.1,  bossHp: 1.25, dmg: 1, speed: 1.1,  react: 0.92, cool: 0.95, spawn: 1.15 },   // V2: clearly harder after the first village
      { hp: 1.2,  bossHp: 1.4,  dmg: 1, speed: 1.15, react: 0.85, cool: 0.85, spawn: 1.2 },
      { hp: 1.25, bossHp: 1.6,  dmg: 2, speed: 1.2,  react: 0.8,  cool: 0.8,  spawn: 1.25 }
    ]
  },

  // set-piece events (all placeholders)
  events: {
    ambushWarn: 0.9,          // seconds between the warning whistle and the attack
    baba: { tell: 1.8, dmg: 2, r: 140, every: 3.2 },          // barrel bomb: shadow time, damage, blast radius
    // mortar spotter (replaces the old drone raids): a shell with a shadow, until you reach the man with the radio
    mortar: { first: 1.6, every: 2.6, tell: 1.35, r: 95, dmg: 1, max: 14, wake: 240 },
    escape: { speed: 255, hitDmg: 1, time: 28 },              // the collapse that chases you
    defend: { time: 120 },                                   // seconds to hold the school yard
    convoyReward: 120, hiddenLira: 60, hiddenOlives: 2, rescueOlives: 2
  },

  // light through a chapter is set per chapter in js/chapters/<id>.js (dawn)
  _end: 0
};
