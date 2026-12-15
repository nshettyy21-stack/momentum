/* Habit features:
   - Streak: days in a row with at least one task done or dose taken (rest days and freezes count).
   - Streak freeze: bought with points, used automatically on a missed day so the streak survives.
   - Daily goal + scratch card: finish 3 tasks (or all of them on a lighter day) to scratch a card for bonus points.
   - Badges for milestones.
   - Refill reminders from the "pills left" count on a medicine.
   - Your year: a calendar of active days. */
(function (M) {
  'use strict';
  const U = M.util, E = M.Economy;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  const FREEZE_PRICE = 200, FREEZE_MAX = 2;
  const H = () => { const s = S(); if (!s.habits) s.habits = { freezes: 0, badges: {}, refillWarned: {} }; return s.habits; };

  /* ---------------- streak ---------------- */
  function active(k) {
    const d = S().log[k];
    if (!d) return false;
    return !!(d.rest || d.freeze || Object.values(d.tasks || {}).includes('done') || Object.values(d.doses || {}).includes('taken'));
  }
  function streakEnding(k) {
    let n = 0; const d = new Date(k + 'T12:00:00');
    while (n < 3660) { const key = U.dayKey(d); if (!active(key)) break; n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function streak() { return active(U.today()) ? streakEnding(U.today()) : streakEnding(U.daysAgo(1)); }
  function best() { let b = 0; Object.keys(S().log).forEach(k => { if (!active(U.dayKey(new Date(new Date(k + 'T12:00:00').getTime() + 864e5)))) b = Math.max(b, streakEnding(k)); }); return Math.max(b, streak()); }

  /** Use freezes for missed days (up to 2 days back) so a streak isn't lost while the app was closed. */
  function applyFreezes() {
    const used = [];
    [2, 1].forEach(n => {
      const k = U.daysAgo(n);
      if (active(k) || H().freezes <= 0 || streakEnding(U.daysAgo(n + 1)) === 0) return;
      M.Store.update(s => { s.log[k] = s.log[k] || { tasks: {}, doses: {}, earnedTasks: 0 }; s.log[k].freeze = true; s.habits.freezes--; });
      used.push(k);
    });
    if (used.length) setTimeout(() => M.UI.toast(`Streak freeze used for ${used.length === 1 ? 'yesterday' : used.length + ' days'}. Your ${streak()}-day streak is safe ❄️`), 900);
  }
  function buyFreeze() {
    if (H().freezes >= FREEZE_MAX) return M.UI.toast(`You can hold up to ${FREEZE_MAX} freezes.`);
    if (S().points < FREEZE_PRICE) return M.UI.toast(`A freeze costs ${FREEZE_PRICE} points. You need ${FREEZE_PRICE - S().points} more.`);
    M.UI.sheet('Get a streak freeze?', {
      text: `If you miss a day, a freeze keeps your streak going. It costs ${FREEZE_PRICE} points (≈ ${E.fmtINR(E.rupees(FREEZE_PRICE))} of rewards). You can hold ${FREEZE_MAX}.`,
      options: [{ title: `Buy for ${FREEZE_PRICE} points`, desc: 'Used automatically on a missed day.', onPick: () => { M.Store.update(s => { s.habits.freezes++; }); M.Store.addPoints(-FREEZE_PRICE, 'Streak freeze', 'spend'); if (M.Ledger) M.Ledger.spend(FREEZE_PRICE, 'Streak freeze'); M.UI.toast('Streak freeze ready ❄️'); render(); } }, { title: 'Not now', onPick: () => {} }]
    });
  }

  /* ---------------- daily goal + scratch card ---------------- */
  function goal() {
    const todays = E.tasksForToday().length;
    const need = Math.min(3, todays);
    const done = Object.values(M.Store.day().tasks || {}).filter(v => v === 'done').length;
    return { need, done: Math.min(done, need), met: need > 0 && done >= need };
  }
  const PRIZES = [[5, 30], [10, 30], [15, 20], [20, 12], [30, 6], [50, 2]];
  function drawPrize() { let r = Math.random() * 100; for (const [p, w] of PRIZES) { if ((r -= w) < 0) return p; } return 5; }
  function card() { return M.Store.day().scratch || null; }
  async function openScratch() {
    const g = goal();
    if (!g.met) return;
    let c = card();
    if (!c) {
      // with an account the server draws the prize (and checks the goal was really met)
      let pts = drawPrize(), server = false;
      if (M.Ledger && M.Ledger.on) {
        const r = await M.Ledger.earnNow('scratch', 'card');
        if (r && r.ok === false) { M.UI.toast(r.reason || 'Not yet!'); return; }
        if (r && r.ok) { pts = r.pts; server = true; }
      }
      if (card()) return;
      M.Store.update(() => { M.Store.day().scratch = { pts, done: false, server, credited: server }; }); c = card();
      // the server has already counted it: credit it now so the balance never shows it twice
      if (server) { M.Store.addPoints(pts, 'Scratch card', 'earn'); M.Ledger.sync(); }
    }
    if (c.done) return M.UI.toast(`Today's card: +${c.pts} points. A new one tomorrow!`);
    const bg = U.el('div', { class: 'scratch-bg', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'scratch-h' });
    bg.innerHTML = `<div class="scratch-box"><h2 id="scratch-h">Daily goal done!</h2><p class="muted">Scratch your card</p>
      <div class="scratch"><div class="scratch-prize" aria-live="polite"><b>+${c.pts}</b><span>points</span></div><canvas width="260" height="160" aria-hidden="true"></canvas></div>
      <button class="btn btn-ghost btn-sm" type="button" data-reveal>Reveal without scratching</button><button class="btn btn-primary" type="button" data-close hidden>Collect</button></div>`;
    document.body.appendChild(bg);
    const cv = bg.querySelector('canvas'), ctx = cv.getContext('2d');
    const fest = M.Season && M.Season.on() && M.Season.event, xm = !!fest;
    const grad = ctx.createLinearGradient(0, 0, 260, 160);
    const cols = fest ? fest.scratch : ['#C9CFC0', '#E8ECDF', '#B4BBA8'];
    grad.addColorStop(0, cols[0]); grad.addColorStop(.5, cols[1]); grad.addColorStop(1, cols[2]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 260, 160);
    ctx.fillStyle = xm ? '#FFF4E0' : '#6B7562'; ctx.font = '700 18px Figtree, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(xm ? fest.scratchText : 'Scratch here', 130, 86);
    if (xm) { ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc((i * 53) % 260, (i * 37) % 160, 1.5 + (i % 3), 0, 6.283); ctx.fill(); } }
    let revealed = false, down = false;
    const reveal = () => {
      if (revealed) return; revealed = true;
      cv.style.transition = 'opacity .4s'; cv.style.opacity = '0';
      M.Store.update(() => { M.Store.day().scratch.done = true; });
      if (!c.credited) {
        M.Store.addPoints(c.pts, 'Scratch card', 'earn');
        if (M.Ledger && M.Ledger.on) M.Ledger.earn('scratch', 'card', c.pts);
      }
      M.Sound.play('coin');
      if (M.Today.brain) M.Today.brain.emote('celebrating', { line: `+${c.pts}! Nice one.`, duration: 2600 });
      bg.querySelector('[data-reveal]').hidden = true; const cl = bg.querySelector('[data-close]'); cl.hidden = false; cl.focus();
      render();
    };
    const scratchAt = e => {
      const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * 260 / r.width, y = (e.clientY - r.top) * 160 / r.height;
      ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
      const px = ctx.getImageData(0, 0, 260, 160).data; let clear = 0;
      for (let i = 3; i < px.length; i += 64) if (px[i] === 0) clear++;
      if (clear / (px.length / 64) > 0.45) reveal();
    };
    cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); scratchAt(e); });
    cv.addEventListener('pointermove', e => { if (down) scratchAt(e); });
    cv.addEventListener('pointerup', () => { down = false; });
    bg.querySelector('[data-reveal]').addEventListener('click', reveal);
    const close = () => { bg.remove(); };
    bg.querySelector('[data-close]').addEventListener('click', close);
    bg.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!revealed) reveal(); close(); } });
    bg.querySelector('[data-reveal]').focus();
  }

  /* ---------------- badges ---------------- */
  const doneDays = () => Object.values(S().log).filter(d => Object.values(d.tasks || {}).includes('done'));
  const BADGES = [
    { id: 'first', icon: '🌱', name: 'First step', desc: 'Complete your first task', test: () => doneDays().length > 0 },
    { id: 'streak3', icon: '🔥', name: 'On a roll', desc: '3-day streak', test: () => best() >= 3 },
    { id: 'streak7', icon: '⚡', name: 'One whole week', desc: '7-day streak', test: () => best() >= 7 },
    { id: 'streak30', icon: '🏆', name: 'Unstoppable month', desc: '30-day streak', test: () => best() >= 30 },
    { id: 'meds7', icon: '💊', name: 'Steady care', desc: 'Every scheduled dose logged as taken for 7 days', test: () => {
      for (let i = 1; i <= 7; i++) { const d = S().log[U.daysAgo(i)]; if (!d) return false; const v = Object.values(d.doses || {}); if (!v.length || v.some(x => x !== 'taken')) return false; } return true; } },
    { id: 'goal5', icon: '🎯', name: 'Goal getter', desc: 'Hit the daily goal on 5 days', test: () => Object.values(S().log).filter(d => d.scratch).length >= 5 },
    { id: 'early', icon: '🌅', name: 'Early bird', desc: 'Finish a task before 8 am', test: () => !!H().early },
    { id: 'reward', icon: '🎁', name: 'Treat yourself', desc: 'Claim your first reward', test: () => (S().redemptions || []).some(r => r.code !== 'MOMO-CF7Q2K') },
    { id: 'style', icon: '👕', name: 'Fresh fit', desc: 'Buy something in the wardrobe', test: () => ((S().closet || {}).owned || []).length + ((S().wardrobe || {}).owned || []).length > 0 },
    { id: 'level3', icon: '🌳', name: 'Growing strong', desc: 'Reach level 3', test: () => E.level(S().lifetime).n >= 3 },
    { id: 'planner', icon: '🗂️', name: 'Planner', desc: 'Have 5 tasks or routines set up', test: () => (S().tasks || []).length >= 5 },
    { id: 'rest', icon: '🛋️', name: 'Rest is progress', desc: 'Take a rest day', test: () => Object.values(S().log).some(d => d.rest) }
  ];
  let checking = false;
  function checkBadges(silent) {
    if (checking) return; checking = true;
    const got = H().badges, fresh = BADGES.filter(b => !got[b.id] && b.test());
    if (fresh.length) {
      M.Store.update(s => { fresh.forEach(b => { s.habits.badges[b.id] = U.today(); }); });
      if (!silent) fresh.forEach((b, i) => setTimeout(() => {
        M.UI.toast(`${b.icon} Badge unlocked: ${b.name}`);
        if (M.Today.brain && i === 0) M.Today.brain.emote('celebrating', { line: `New badge: ${b.name}!`, duration: 2600 });
      }, 700 + i * 1200));
    }
    checking = false;
  }
  function showBadges() {
    const got = H().badges, n = Object.keys(got).length;
    const wrap = U.el('div', { class: 'badge-grid' });
    BADGES.forEach(b => {
      const has = !!got[b.id];
      const el = U.el('div', { class: 'badge' + (has ? ' on' : '') });
      el.innerHTML = `<span class="badge-ic" aria-hidden="true">${has ? b.icon : '🔒'}</span><b></b><span class="muted small"></span>`;
      el.querySelector('b').textContent = b.name;
      el.querySelector('.muted').textContent = has ? `${b.desc} · ${new Date(got[b.id] + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : b.desc;
      wrap.appendChild(el);
    });
    M.UI.sheet(`Badges · ${n} of ${BADGES.length}`, { node: wrap });
  }

  /* ---------------- refills ---------------- */
  function daysLeft(m) {
    if (typeof m.stock !== 'number' || m.paused) return null;
    const perDay = (m.times || []).length || 1;
    return Math.floor(m.stock / perDay);
  }
  function refillChip(m) {
    const d = daysLeft(m);
    if (d == null || d > 5) return '';
    return `<button class="chip-refill" type="button" data-act="refill" title="Update your pill count after a refill">${d === 0 ? 'Refill now' : `Refill in ${d} day${d === 1 ? '' : 's'}`}</button> `;
  }
  /** "I got more": add pills to a medicine's count in one tap. */
  function refillSheet(m) {
    const add = n => {
      n = Math.round(Number(n));
      if (!(n > 0 && n <= 1000)) return M.UI.toast('Enter how many you got, like 30.');
      M.Store.update(s => { const x = s.meds.find(y => y.id === m.id); if (x) x.stock = (typeof x.stock === 'number' ? x.stock : 0) + n; delete s.habits.refillWarned[m.id]; });
      const x = S().meds.find(y => y.id === m.id), d = daysLeft(x);
      M.Sound.play('ding');
      M.UI.toast(`${m.name}: ${x.stock} left${d != null ? `, about ${d} day${d === 1 ? '' : 's'}` : ''}.`);
      M.Today.render();
    };
    const node = U.el('div');
    node.innerHTML = `<p class="muted">You have <b class="tnum">${typeof m.stock === 'number' ? m.stock : '?'}</b> left. How many did you get?</p>
      <div class="refill-row"><button class="btn btn-ghost" type="button" data-n="10">+10</button><button class="btn btn-ghost" type="button" data-n="30">+30</button><button class="btn btn-ghost" type="button" data-n="60">+60</button></div>
      <form class="refill-other"><label class="small" for="refill-n">Another amount</label><div class="row"><input id="refill-n" type="number" inputmode="numeric" min="1" max="1000" placeholder="e.g. 15"><button class="btn btn-primary" type="submit">Add</button></div></form>`;
    node.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => { M.UI.closeSheet(); add(b.dataset.n); }));
    node.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const v = node.querySelector('#refill-n').value; if (Number(v) > 0) M.UI.closeSheet(); add(v); });
    M.UI.sheet(`Refill ${m.name}`, { node });
  }
  function checkRefill(m) {
    const d = daysLeft(m);
    if (d == null || d > 5) return;
    const w = H().refillWarned;
    if (w[m.id] === U.today()) return;
    M.Store.update(s => { s.habits.refillWarned[m.id] = U.today(); });
    M.UI.toast(d === 0 ? `${m.name}: you're out. Time to refill.` : `${m.name}: about ${d} day${d === 1 ? '' : 's'} left. Time to refill soon.`);
  }

  /* ---------------- render ---------------- */
  function render() {
    if (!$('streak-card')) return;
    const n = streak(), todayOn = active(U.today());
    $('streak-n').textContent = n;
    $('streak-sub').textContent = n === 0 ? 'Do one small thing today to start a streak' : todayOn ? `Best: ${best()} days` : 'Do one small thing today to keep it going';
    $('streak-card').classList.toggle('lit', todayOn && n > 0);
    const wk = $('streak-week'); wk.innerHTML = '';
    for (let i = 6; i >= 0; i--) {
      const k = U.daysAgo(i), d = S().log[k] || {}, on = active(k);
      const dd = U.el('span', { class: 'sw-day' + (on ? ' on' : '') + (d.freeze ? ' frz' : '') + (i === 0 ? ' today' : ''), title: k });
      dd.innerHTML = `<i aria-hidden="true">${d.freeze ? '❄️' : on ? '🔥' : ''}</i><small>${new Date(k + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'narrow' })}</small>`;
      wk.appendChild(dd);
    }
    wk.setAttribute('aria-label', `Last 7 days: ${Array.from({ length: 7 }, (_, i) => active(U.daysAgo(6 - i)) ? 'active' : 'missed').join(', ')}`);
    const f = H().freezes;
    $('freeze-info').textContent = f ? `❄️ ${f} streak freeze${f > 1 ? 's' : ''} ready` : 'No streak freeze';
    $('btn-freeze').hidden = f >= FREEZE_MAX;
    const g = goal(), c = card(), box = $('daily-goal');
    if (!g.need) { box.innerHTML = '<span class="muted small">Add a task for today to unlock a daily scratch card.</span>'; }
    else if (!g.met) box.innerHTML = `<div class="goal-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${g.need}" aria-valuenow="${g.done}" aria-label="Daily goal"><i style="width:${g.done / g.need * 100}%"></i></div><span class="small">Daily goal: <b>${g.done}/${g.need}</b> tasks · unlocks a scratch card 🎟️</span>`;
    else if (!c || !c.done) box.innerHTML = '<button class="btn btn-primary btn-sm goal-ready" type="button" id="btn-scratch">🎟️ Scratch your card</button><span class="small">Daily goal done!</span>';
    else box.innerHTML = `<span class="small">🎟️ Today's card: <b>+${c.pts}</b> points. New card tomorrow.</span>`;
    const b = $('btn-scratch'); if (b) b.addEventListener('click', openScratch);
    $('badge-count').textContent = `${Object.keys(H().badges).length}/${BADGES.length}`;
    renderYear();
  }
  function renderYear() {
    const host = $('year-heat'); if (!host) return;
    const weeks = 26, end = new Date(); end.setHours(12, 0, 0, 0);
    const start = new Date(end); start.setDate(start.getDate() - (weeks * 7 - 1) - start.getDay());
    let html = '', days = 0;
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const k = U.dayKey(d), l = S().log[k] || {};
      const n = Object.values(l.tasks || {}).filter(v => v === 'done').length + Object.values(l.doses || {}).filter(v => v === 'taken').length;
      if (n) days++;
      const lv = l.freeze ? 'f' : n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : 3;
      html += `<i class="h${lv}" title="${k}: ${n} done"></i>`;
    }
    host.innerHTML = html;
    $('year-sum').textContent = `${days} active days in the last 6 months`;
  }

  M.Habits = {
    init() {
      const first = !S().habits || !S().habits.badgesInit;
      H();
      applyFreezes();
      checkBadges(first);
      if (first) M.Store.update(s => { s.habits.badgesInit = true; });
      $('btn-freeze').addEventListener('click', buyFreeze);
      $('btn-badges').addEventListener('click', showBadges);
      let t = null;
      const onChange = () => {
        clearTimeout(t);
        t = setTimeout(() => {
          const d = M.Store.day();
          if (new Date().getHours() < 8 && Object.values(d.tasks || {}).includes('done') && !H().early) M.Store.update(s => { s.habits.early = true; });
          checkBadges(false); render();
          if (goal().met && !card() && !document.querySelector('.scratch-bg') && location.hash.replace('#', '') === 'today' && M.Habits._autoShown !== U.today()) { M.Habits._autoShown = U.today(); setTimeout(openScratch, 1400); }
        }, 250);
      };
      M.bus.on('store', onChange); M.bus.on('points', onChange);
      render();
    },
    render, streak, best, active, goal, openScratch, refillChip, refillSheet, checkRefill, daysLeft, BADGES, FREEZE_PRICE
  };
})(window.Momentum = window.Momentum || {});
