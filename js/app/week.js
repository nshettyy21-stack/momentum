/* Weekly check-in and rest days.
   Check-in: a calm look back at the last 7 days (doses, tasks, active days) with one helpful suggestion.
   Rest day: once a week, tasks pause for the day with no penalty. Medicines never pause on a rest day. */
(function (M) {
  'use strict';
  const U = M.util, E = M.Economy;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  const MS_DAY = 864e5;

  function dateOf(key) { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); }
  /** Monday of the week containing `d`, as a day key. */
  function weekKey(d) { d = new Date(d || Date.now()); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return U.dayKey(d); }
  function hmNow() { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); }

  function restUsedThisWeek() {
    const wk = weekKey();
    return Object.keys(S().log).find(k => S().log[k].rest && weekKey(dateOf(k)) === wk) || null;
  }
  function isRestDay(key) { const d = S().log[key || U.today()]; return !!(d && d.rest); }

  /** Doses that were on the schedule for a given day (only medicines that existed then and aren't paused). */
  function scheduledOn(key) {
    const out = [];
    const isToday = key === U.today(), hm = hmNow();
    S().meds.forEach(m => {
      if (m.paused || (m.addedOn && m.addedOn > key)) return;
      m.times.forEach(t => { if (!isToday || t <= hm || (S().log[key] && S().log[key].doses[m.id + '@' + t])) out.push({ key: m.id + '@' + t, med: m, time: t }); });
    });
    return out;
  }

  function summary() {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const key = U.daysAgo(i), log = S().log[key] || { tasks: {}, doses: {} };
      const sched = scheduledOn(key);
      const taken = sched.filter(d => log.doses[d.key] === 'taken').length;
      const missed = sched.filter(d => log.doses[d.key] === 'skipped:forgot' || (!log.doses[d.key] && i > 0));
      const tasks = Object.values(log.tasks).filter(v => v === 'done').length;
      const dt = dateOf(key);
      days.push({ key, label: i === 0 ? 'Today' : dt.toLocaleDateString('en-IN', { weekday: 'short' }), sched: sched.length, taken, missed, tasks, rest: !!log.rest, pts: Math.max(0, E.earnedOn(key)) });
    }
    const sched = days.reduce((s, d) => s + d.sched, 0), taken = days.reduce((s, d) => s + d.taken, 0);
    const tasks = days.reduce((s, d) => s + d.tasks, 0);
    const active = days.filter(d => d.tasks > 0 || d.taken > 0 || d.rest).length;
    const best = days.slice().sort((a, b) => b.tasks + b.taken - (a.tasks + a.taken))[0];
    // the dose time that slipped most often, if any slipped at least twice
    const miss = {};
    days.forEach(d => d.missed.forEach(x => { const k = x.med.name + '|' + x.time; miss[k] = (miss[k] || 0) + 1; }));
    const worst = Object.entries(miss).sort((a, b) => b[1] - a[1])[0];
    const slip = worst && worst[1] >= 2 ? { name: worst[0].split('|')[0], time: worst[0].split('|')[1], n: worst[1] } : null;
    const pct = sched ? Math.round(taken / sched * 100) : null;
    return { days, sched, taken, pct, tasks, active, best, slip, pts: days.reduce((s, d) => s + d.pts, 0) };
  }

  /** A calm, guilt-free line for the week. Never pressure about medicine. */
  function line(w) {
    if (w.pct == null && !w.tasks) return 'A quiet week. Whenever you\'re ready, one tiny step is enough.';
    if (w.pct != null && w.pct >= 90) return 'A steady week. This is what consistency looks like.';
    if (w.active >= 5) return 'Most days went to plan. Small steps really do add up.';
    return 'This week was harder, and that\'s okay. One dose and one tiny task at a time.';
  }

  function renderCard() {
    const w = summary();
    $('checkin-line').textContent = line(w);
    $('checkin-stats').innerHTML =
      `<span><b class="tnum">${w.pct == null ? '–' : w.pct + '%'}</b><small>doses taken</small></span>` +
      `<span><b class="tnum">${w.tasks}</b><small>tasks done</small></span>` +
      `<span><b class="tnum">${w.active}/7</b><small>active days</small></span>`;
    const due = new Date().getDay() === 0 || new Date().getDay() === 1;
    const fresh = due && S().weekSeen !== weekKey();
    $('checkin-chip').hidden = !fresh;
    $('checkin').classList.toggle('is-new', fresh);
  }

  function open() {
    const w = summary();
    M.Store.update(s => { s.weekSeen = weekKey(); });
    const node = U.el('div', { class: 'checkin-sheet' });
    const dayCells = w.days.map(d => {
      const f = d.sched ? d.taken / d.sched : null;
      const cls = d.rest ? 'rest' : f == null ? 'none' : f >= 1 ? 'full' : f > 0 ? 'part' : 'zero';
      return `<li class="cd ${cls}"><span class="cd-dot" aria-hidden="true">${d.rest ? 'R' : ''}</span><span class="cd-l">${U.esc(d.label)}</span><span class="cd-t tnum">${d.tasks}</span></li>`;
    }).join('');
    node.innerHTML = `<p class="checkin-momo"></p>
      <div class="checkin-grid">
        <div><b class="tnum">${w.pct == null ? '–' : w.pct + '%'}</b><span>doses taken<br>${w.taken} of ${w.sched}</span></div>
        <div><b class="tnum">${w.tasks}</b><span>tasks and routines done</span></div>
        <div><b class="tnum">${w.active}/7</b><span>active days, rest days included</span></div>
        <div><b class="tnum">${w.pts.toLocaleString('en-IN')}</b><span>points ≈ ${E.fmtINR(E.rupees(w.pts))}</span></div>
      </div>
      <ul class="checkin-days" aria-label="Your last 7 days: dose dots, tasks done underneath">${dayCells}</ul>
      <p class="muted small">Dots show doses: full green = all taken, light = some, R = rest day. The number is tasks done.</p>
      ${w.best && (w.best.tasks + w.best.taken) ? `<p><b>Best day:</b> ${U.esc(w.best.label)}, with ${w.best.tasks} tasks and ${w.best.taken} doses.</p>` : ''}
      ${w.slip ? `<div class="checkin-tip"><b>One idea for next week</b><p></p><a class="btn btn-ghost btn-sm" href="#tasks">Review dose times</a></div>` : ''}`;
    node.querySelector('.checkin-momo').textContent = 'MOMO: ' + line(w);
    if (w.slip) node.querySelector('.checkin-tip p').textContent = `Your ${w.slip.time} ${w.slip.name} slipped ${w.slip.n} times this week. If that time often clashes with your day, ask your doctor or pharmacist whether a different time works for you.`;
    node.querySelectorAll('a').forEach(a => a.addEventListener('click', () => M.UI.closeSheet()));
    M.UI.sheet('Your week', { node });
    renderCard();
  }

  /* ---------------- rest day ---------------- */
  function askRest() {
    if (isRestDay()) {
      M.UI.sheet('End your rest day?', {
        text: 'Your tasks will come back for today.',
        options: [{ title: 'Yes, show my tasks', desc: 'You can still take one rest day later this week.', onPick: () => { M.Store.update(() => { delete M.Store.day().rest; }); M.Today.render(); } },
          { title: 'Keep resting', desc: 'Rest counts as progress too.' }]
      });
      return;
    }
    const used = restUsedThisWeek();
    if (used) {
      M.UI.sheet('Rest day already used', { text: `You took a rest day on ${dateOf(used).toLocaleDateString('en-IN', { weekday: 'long' })}. You get one each week, starting Monday. You can still move any task to tomorrow with Later, with no penalty.`, options: [{ title: 'Okay' }] });
      return;
    }
    M.UI.sheet('Take a rest day?', {
      text: 'Your tasks pause for today. Nothing is lost and your week still counts this day as active. Medicines are not paused: take them as prescribed.',
      options: [
        { title: 'Yes, rest today', desc: 'One rest day per week.', onPick: () => {
          M.Store.update(() => { M.Store.day().rest = true; });
          M.Today.brain && M.Today.brain.emote && M.Today.brain.emote('relaxing', { line: 'Rest day. Recharging is part of the plan.', duration: 2600 });
          M.Today.render();
        } },
        { title: 'Not now', desc: 'Keep today as usual.' }
      ]
    });
  }

  M.Week = {
    weekKey, summary, isRestDay, restUsedThisWeek, scheduledOn,
    init() {
      $('btn-checkin').addEventListener('click', open);
      $('btn-rest').addEventListener('click', askRest);
      M.bus.on('store', M.util.batch(renderCard, 'today'));
      renderCard();
    },
    renderCard, open
  };
})(window.Momentum = window.Momentum || {});
