/* App shell: routing, header (points, plan), sound, theme, motion, boot. */
(function (M) {
  'use strict';
  const U = M.util, E = M.Economy;
  const S = () => M.Store.state.settings;
  const $ = id => document.getElementById(id);
  const VIEWS = ['today', 'tasks', 'momo', 'rewards', 'plans', 'account'];
  let current = null;

  const App = M.App = { get reduced() { return isReduced(); } };

  function isReduced() {
    const m = S().motion;
    if (m === 'reduce') return true;
    if (m === 'full') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function applyMotion() {
    const r = isReduced();
    document.documentElement.classList.toggle('reduce-motion', r);
    if (M.Today.momo) M.Today.momo.setReducedMotion(r);
    if (M.Room && M.Room.momo) M.Room.momo.setReducedMotion(r);
  }
  function applyTheme() {
    const t = S().theme;
    if (t === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
    let reduce = false; try { reduce = matchMedia('(prefers-reduced-transparency: reduce)').matches; } catch (e) { /* old browser */ }
    document.documentElement.classList.toggle('glass', S().glass !== false && !reduce);
  }

  /* Liquid glass: the highlight on a card follows the pointer, like light moving across glass. */
  function glassLight() {
    if (!window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let raf = 0, card = null, x = 0, y = 0;
    document.addEventListener('pointermove', e => {
      const c = e.target.closest && e.target.closest('.card');
      if (card && card !== c) { card.style.removeProperty('--mx'); card.style.removeProperty('--my'); }
      card = c; if (!card || !document.documentElement.classList.contains('glass')) return;
      x = e.clientX; y = e.clientY;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (!card) return; const r = card.getBoundingClientRect(); card.style.setProperty('--mx', ((x - r.left) / r.width * 100).toFixed(1) + '%'); card.style.setProperty('--my', ((y - r.top) / r.height * 100 - 30).toFixed(1) + '%'); });
    }, { passive: true });
  }

  function show(view) {
    // #settings is the Account page with the settings panel open (Back closes it)
    const settings = view === 'settings', panel = $('settings-panel');
    if (settings) view = 'account';
    if (panel) {
      const was = !panel.hidden;
      panel.hidden = !settings; document.body.classList.toggle('settings-open', settings);
      if (settings && !was) { panel.scrollTop = 0; M.Account.onShow(); }
    }
    if (VIEWS.indexOf(view) < 0) view = 'today';
    if (view === current) return;
    current = view;
    document.querySelectorAll('.view').forEach(v => { v.hidden = v.dataset.view !== view; });
    document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.view === view || (view === 'plans' && t.dataset.view === 'account'))));
    const companionOn = view === 'today' && S().companion;
    if (M.Today.momo) { M.Today.momo.setActive(companionOn); M.Today.brain.setAmbient(companionOn); }
    if (M.Room) M.Room.activate(view === 'momo');
    if (view === 'account') M.Account.onShow();
    window.scrollTo(0, 0);
    if (M.Motion) { M.Motion.enterView(view); M.Motion.placeLens(true); }
    M.bus.emit('view', view);
  }

  function renderHeader(bump) {
    const st = M.Store.state;
    if (M.Motion) M.Motion.countTo($('hdr-points'), st.points, n => n.toLocaleString('en-IN'));
    else $('hdr-points').textContent = st.points.toLocaleString('en-IN');
    $('hdr-worth').textContent = '≈ ' + E.fmtINR(E.rupees(st.points));
    if (bump) U.replay($('points-pill'), 'bump');
  }

  function syncSound() { $('btn-sound').setAttribute('aria-pressed', String(!!S().sound)); $('p-sound').checked = !!S().sound; }

  function boot() {
    applyTheme(); applyMotion(); glassLight();
    // a caregiver opening a confirm link sees only that page
    const care = /^#care=([\w-]+)/.exec(location.hash);
    if (care) { M.Ledger.careView(care[1]); return; }
    M.Today.init();
    M.Manage.init();
    M.Rewards.init();
    M.Referral.init();
    M.Account.init(applyMotion, applyTheme);
    M.Week.init();
    M.Report.init();
    M.Habits.init();
    M.Challenges.init();
    M.Mood.init();
    M.Privacy.init();
    M.Motion.init();
    M.Season.init();
    M.Sfx.init();
    M.Ledger.init();
    M.Support.init();
    M.About.init();
    M.Study.init();
    M.PWA.init();
    M.Room.init();
    applyMotion();
    if (window.matchMedia) window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', applyMotion);

    $('btn-sound').addEventListener('click', () => {
      M.Store.update(s => { s.settings.sound = !s.settings.sound; });
      if (S().sound) M.Sound.play('boop');
      syncSound();
    });
    syncSound();
    M.bus.on('sound', syncSound);
    let bump = false; const headerSoon = M.util.batch(() => { renderHeader(bump); bump = false; });
    M.bus.on('points', e => { if (e.delta > 0) bump = true; headerSoon(); });
    M.bus.on('store', headerSoon);
    renderHeader(false);

    window.addEventListener('hashchange', () => show(location.hash.slice(1)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('settings-open') && $('sheet').hidden) location.hash = '#account'; });
    show((location.hash || '#today').slice(1));
    M.I18n.init();
    M.Onboarding.init();
    M.Cloud.init();
    M.Quick.init();

    const prev = M.Store.state.lastVisit;
    if (S().companion && M.Store.state.onboarded) setTimeout(() => M.Today.brain.greet(prev), 700);
    M.Store.update(s => { s.lastVisit = new Date().toISOString(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window.Momentum = window.Momentum || {});
