/* MOMENTUM core: namespace, event bus, helpers, persisted state (localStorage). */
(function (M) {
  'use strict';

  const listeners = {};
  M.bus = {
    on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); return () => M.bus.off(evt, fn); },
    off(evt, fn) { listeners[evt] = (listeners[evt] || []).filter(f => f !== fn); },
    emit(evt, data) { (listeners[evt] || []).slice().forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); }
  };

  const pad = n => String(n).padStart(2, '0');
  M.util = {
    rand: (a, b) => a + Math.random() * (b - a),
    randInt: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    pick: arr => arr[Math.floor(Math.random() * arr.length)],
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    dayKey: d => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); },
    today() { return M.util.dayKey(); },
    daysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return M.util.dayKey(d); },
    monthKey: d => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); },
    uid: p => (p || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c])),
    weighted(list) {
      const total = list.reduce((s, [, w]) => s + w, 0);
      let r = Math.random() * total;
      for (const [item, w] of list) { if ((r -= w) <= 0) return item; }
      return list[list.length - 1][0];
    },
    el(tag, attrs, html) {
      const e = document.createElement(tag);
      if (attrs) for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
      if (html != null) e.innerHTML = html;
      return e;
    },
    /** Restart a CSS class animation without forcing the browser to lay out the whole page. */
    replay(el, cls) {
      if (!el) return;
      if (!el.classList.contains(cls)) { el.classList.add(cls); return; }
      const as = el.getAnimations ? el.getAnimations() : [];
      if (as.length) as.forEach(a => { a.cancel(); a.play(); });
      else { el.classList.remove(cls); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add(cls))); }
    },
    /** Redraw at most once per frame, and only while its screen is showing (a hidden screen
        catches up when it's opened). lastRun: when the screen last drew itself directly. */
    batch(fn, view, lastRun) {
      let pending = 0, dirty = false, at = 0;
      const el = () => view && document.querySelector(`.view[data-view="${view}"]`);
      const run = () => {
        pending = 0;
        if (lastRun && lastRun() > at) return;
        const v = el(); if (v && v.hidden) { dirty = true; return; }
        dirty = false; fn();
      };
      if (view) M.bus.on('view', v => { if (v === view && dirty) { dirty = false; fn(); } });
      return () => { at = performance.now(); if (!pending) pending = requestAnimationFrame(run); };
    },
    timeOfDay(date) {
      const h = (date || new Date()).getHours();
      if (h >= 5 && h < 12) return 'morning';
      if (h >= 12 && h < 17) return 'afternoon';
      if (h >= 17 && h < 22) return 'evening';
      return 'night';
    }
  };

  const KEY = 'momentum.app.v2';
  const U = M.util;

  /** Example data so the app opens in a realistic state. Clearly flagged and removable. */
  function sample() {
    const tasks = [
      { id: 't-water', title: 'Drink a glass of water after waking up', cat: 'health', size: 's', repeat: 'daily', time: '07:30', tiny: 'Just fill the glass' },
      { id: 't-walk', title: '15-minute walk', cat: 'fitness', size: 'm', repeat: 'daily', time: '18:30', tiny: 'Walk to the end of the street' },
      { id: 't-read', title: 'Read 10 pages', cat: 'mind', size: 's', repeat: 'daily', time: '21:30', tiny: 'Read one page' },
      { id: 't-tidy', title: 'Tidy the desk', cat: 'chore', size: 'm', repeat: 'weekdays', time: '', tiny: 'Clear just one corner' },
      { id: 't-plan', title: 'Plan tomorrow in 3 lines', cat: 'routine', size: 's', repeat: 'daily', time: '22:00', tiny: 'Write one line' },
      { id: 't-bills', title: 'Pay the electricity bill', cat: 'chore', size: 'l', repeat: 'once', date: U.today(), time: '', tiny: 'Open the bill and check the amount' }
    ].map(t => Object.assign({ createdOn: U.daysAgo(10) }, t));
    const meds = [
      { id: 'm-bp', name: 'Blood pressure tablet', dose: '1 tablet', times: ['08:00', '20:00'], note: 'After food', addedOn: U.daysAgo(30), paused: false },
      { id: 'm-vitd', name: 'Vitamin D', dose: '1 capsule', times: ['09:00'], note: '', addedOn: U.daysAgo(30), paused: false, stock: 4 }
    ];
    // a believable past week so the progress views aren't empty
    const log = {}, history = [];
    const earned = [180, 145, 210, 95, 175, 230];
    earned.forEach((pts, i) => {
      const k = U.daysAgo(6 - i);
      log[k] = { tasks: {}, doses: {}, earnedTasks: 0 };
      ['m-bp@08:00', 'm-bp@20:00', 'm-vitd@09:00'].forEach((d, j) => { log[k].doses[d] = ((i === 3 || i === 5) && j === 1) ? 'skipped:forgot' : 'taken'; });
      const doneN = [4, 3, 5, 2, 4, 5][i];
      tasks.filter(t => t.repeat !== 'once').slice(0, doneN).forEach(t => { log[k].tasks[t.id] = 'done'; });
      log[k].earnedTasks = doneN;
      history.push({ day: k, at: Date.now() - (6 - i) * 864e5, label: 'Tasks and doses', pts, kind: 'earn' });
    });
    history.push({ day: U.daysAgo(3), at: Date.now() - 3 * 864e5 + 3600e3, label: 'Café partner: 20% off', pts: -150, kind: 'redeem' });
    return { tasks, meds, log, history, points: 1240, lifetime: 2190 };
  }

  const DEFAULTS = () => Object.assign({
    version: 2,
    sample: true,
    plan: { id: 'basic', since: U.today(), renews: (() => { const d = new Date(); d.setMonth(d.getMonth() + 1); return U.dayKey(d); })() },
    redemptions: [{ rewardId: 'cafe', code: 'MOMO-CF7Q2K', at: Date.now() - 3 * 864e5, value: 100, month: U.monthKey() }],
    caregiver: { name: '', phone: '', alerts: true, alertAfter: 2, consent: false },
    study: { sessions: [], active: null },
    weekSeen: null,
    avatar: { name: '', skin: 1, hairStyle: 'short', hairColor: '#1E1510', top: 'tee', topColor: '#5468FF', bottom: 'jeans', bottomColor: '#2B3040', shoes: 'sneakers', shoesColor: '#F4F4F0', hat: null, eyes: null, extra: null },
    closet: { owned: [] },
    onboarded: false,
    wardrobe: { owned: [], equipped: {} },
    settings: { companion: true, sound: true, volume: 0.5, motion: 'system', chattiness: 'normal', sass: true, suggestions: true, reminders: true, supportPush: true, weeklyReport: true, theme: 'system', glass: true, textSize: 1, festive: true, snow: true, wander: false, autoSleep: true, language: 'en' },
    lastVisit: null,
    adminRev: 0,
    habits: { freezes: 0, badges: {}, refillWarned: {} }
  }, sample());

  function merge(base, extra) {
    if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return extra === undefined ? base : extra;
    const out = Object.assign({}, base);
    for (const k in extra) out[k] = (base && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) ? merge(base[k], extra[k]) : extra[k];
    return out;
  }

  let state = DEFAULTS();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const saved = JSON.parse(raw); state = merge(DEFAULTS(), saved); if (saved.log) state.log = saved.log; } // the day log is the user's own: never mix example days back in
  } catch (e) { /* storage blocked */ }

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { saveTimer = null; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }, 100);
  }

  // Write any pending change straight away when the page is closed, reloaded or sent to the background.
  const flush = () => { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } } };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  M.Store = {
    get state() { return state; },
    save,
    update(fn) { fn(state); save(); M.bus.emit('store', state); },
    /** Today's log entry (created on demand). */
    day(key) {
      key = key || U.today();
      if (!state.log[key]) state.log[key] = { tasks: {}, doses: {}, earnedTasks: 0 };
      return state.log[key];
    },
    addPoints(pts, label, kind) {
      state.points += pts;
      if (pts > 0 && kind === 'earn') state.lifetime += pts;
      if (kind === 'undo') state.lifetime = Math.max(0, state.lifetime + pts);
      state.history.unshift({ day: U.today(), at: Date.now(), label, pts, kind });
      state.history = state.history.slice(0, 200);
      save();
      M.bus.emit('points', { delta: pts, total: state.points });
    },
    clearSample() {
      state.tasks = []; state.meds = []; state.log = {}; state.history = []; state.redemptions = [];
      state.points = 0; state.lifetime = 0; state.sample = false;
      save(); M.bus.emit('store', state); M.bus.emit('points', { delta: 0, total: 0 });
    },
    /** Fresh example data, keeping settings and user-testing sessions (used between test participants). */
    resetDemo() {
      const keep = { study: state.study, settings: state.settings, onboarded: true, avatar: state.avatar };
      state = Object.assign(DEFAULTS(), keep);
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
    },
    /** Replace everything with another copy of the app data (an account's cloud copy). */
    replace(data) {
      state = merge(DEFAULTS(), data || {}); if (data && data.log) state.log = data.log;
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
      M.bus.emit('store', state);
    },
    saveNow() { clearTimeout(saveTimer); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } },
    reset() {
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      state = DEFAULTS(); save();
    }
  };
})(window.Momentum = window.Momentum || {});
