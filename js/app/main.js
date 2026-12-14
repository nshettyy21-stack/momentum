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
  }

  function show(view) {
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
  }

  function renderHeader(bump) {
    const st = M.Store.state;
    $('hdr-points').textContent = st.points.toLocaleString('en-IN');
    $('hdr-worth').textContent = '≈ ' + E.fmtINR(E.rupees(st.points));
    if (bump) { const p = $('points-pill'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
  }

  function syncSound() { $('btn-sound').setAttribute('aria-pressed', String(!!S().sound)); $('p-sound').checked = !!S().sound; }

  function boot() {
    applyTheme();
    M.Today.init();
    M.Manage.init();
    M.Rewards.init();
    M.Account.init(applyMotion, applyTheme);
    M.Week.init();
    M.Habits.init();
    M.Privacy.init();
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
    M.bus.on('points', e => renderHeader(e.delta > 0));
    M.bus.on('store', () => renderHeader(false));
    renderHeader(false);

    window.addEventListener('hashchange', () => show(location.hash.slice(1)));
    show((location.hash || '#today').slice(1));
    M.I18n.init();
    M.Onboarding.init();
    M.Cloud.init();

    const prev = M.Store.state.lastVisit;
    if (S().companion && M.Store.state.onboarded) setTimeout(() => M.Today.brain.greet(prev), 700);
    M.Store.update(s => { s.lastVisit = new Date().toISOString(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window.Momentum = window.Momentum || {});
