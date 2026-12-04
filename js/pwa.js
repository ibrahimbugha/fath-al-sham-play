/* Install and offline (PWA): registers sw.js, shows "New version, tap to update" (never reloading
   during a fight), and the Install help card on the title menu (with the iPad steps). */
window.FAS = window.FAS || {};
(function () {
  'use strict';
  const t = FAS.t;
  const P = FAS.PWA = { standalone: false, prompt: null, waiting: null };
  P.standalone = (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) || navigator.standalone === true;
  document.documentElement.classList.toggle('standalone', P.standalone);
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // Chrome / Edge / Android offer their own install prompt; keep it for the Install button
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); P.prompt = e; });
  addEventListener('appinstalled', () => { P.prompt = null; });

  /* ---------- the update message ---------- */
  let pill = null;
  function inFight() {
    const G = FAS.Game, w = FAS.World && FAS.World.get();
    if (!G || !w) return false;
    if (G.state !== 'play' && G.state !== 'scene' && G.state !== 'pause') return false;
    // a locked fight, or a boss that is awake and near (bosses wait off-screen from the start of a chapter)
    const cx = w.cam ? w.cam.x + 640 : 0;
    return !!(w.arena || (w.enemies || []).some(e => !e.dead && e.isBoss && e.awake && e.state !== 'wait' && Math.abs(e.x - cx) < 1400));
  }
  function showPill(key) {
    if (!pill) {
      pill = document.createElement('button'); pill.className = 'updpill'; pill.type = 'button';
      document.body.appendChild(pill);
      pill.addEventListener('click', apply);
    }
    pill.textContent = t(key); pill.hidden = false;
  }
  function apply() {
    if (!P.waiting) return;
    if (inFight()) {   // never during a fight: wait, then offer it again
      showPill('upd_wait');
      const iv = setInterval(() => { if (!inFight()) { clearInterval(iv); showPill('upd_new'); } }, 1000);
      return;
    }
    pill.hidden = true;
    P.waiting.postMessage('update');
  }
  function watch(reg) {
    const offer = w => { P.waiting = w; showPill('upd_new'); };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing; if (!nw) return;
      nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) offer(nw); });
    });
    // look for a new version now and then (and when the game comes back to the front)
    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // only after the player tapped "update" (a first install takes control quietly)
      if (reloaded || !P.waiting) return; reloaded = true; location.reload();
    });
    // dev test starts (?start=...) run without the offline cache, so a test always gets the newest files
    if (/[?&]start=/.test(location.search)) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
    else addEventListener('load', () => { navigator.serviceWorker.register('sw.js').then(watch).catch(() => {}); });
  }

  /* ---------- Install help (title menu) ---------- */
  P.canInstall = () => !P.standalone;
  FAS.UI.install = function (onBack) {
    const UI = FAS.UI, esc = UI.esc;
    const steps = k => '<ol class="isteps">' + [1, 2, 3, 4].map(i => t(k + i)).filter(s => s && s.indexOf(k) !== 0).map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
    const ipad = '<h4>' + t('inst_ipad') + '</h4>' + steps('inst_ipad_'), other = '<h4>' + t('inst_other') + '</h4>' + steps('inst_other_');
    const s = UI.show('<div class="card install" style="width:min(720px,94%)"><h2>' + t('inst_title') + '</h2><p class="muted">' + t('inst_sub') + '</p>'
      + (isIOS ? ipad + other : other + ipad)   // this device's steps first
      + '<div class="menu" style="grid-auto-flow:column;justify-content:start">' + (P.prompt ? '<button class="btn primary nav" data-a="go">' + t('inst_now') + '</button>' : '') + '<button class="btn nav' + (P.prompt ? '' : ' primary') + '" data-a="back">' + t('menu_back') + '</button></div></div>', { back: onBack });
    UI.bind(s, {
      back: onBack,
      go: () => { const e = P.prompt; if (!e) return; P.prompt = null; e.prompt(); (e.userChoice || Promise.resolve()).finally(onBack); }
    });
  };
})();
