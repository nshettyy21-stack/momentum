/* Today: medicines, routines and tasks, points, the next-tiny-step nudge, weekly progress,
   and the companion card (your avatar + MOMO). */
(function (M) {
  'use strict';
  const U = M.util, E = M.Economy;
  let brain = null, momo = null, avatar = null, timer = null;

  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  const CAT = { health: 'Health', fitness: 'Fitness', mind: 'Mind', chore: 'Chore', routine: 'Routine', work: 'Work' };

  function status(kind, key) { const d = M.Store.day(); return (kind === 'task' ? d.tasks : d.doses)[key]; }

  /* ---------------- companion ---------------- */
  function initCompanion() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 120 270');
    svg.setAttribute('class', 'duo-avatar');
    svg.setAttribute('aria-label', 'Your avatar');
    $('duo-avatar').appendChild(svg);
    avatar = new M.Avatar(svg, { x: 60, y: 262, scale: 1 });
    M.bus.on('look', () => { avatar.render(); momo.setOutfit(S().wardrobe.equipped); });
    momo = new M.MomoCharacter($('duo-momo'), { outfit: S().wardrobe.equipped, label: 'MOMO, your companion. Tap or stroke me.' });
    brain = new M.MomoBrain(momo, {
      host: null, autoSleep: true, idleChatter: true,
      onSay: t => { const l = $('momo-line'); l.textContent = t; U.replay(l, 'pop'); },
      suggest: () => { const t = suggestion(); return t ? { title: t.title, minutes: t.size === 'l' ? 20 : t.size === 'm' ? 10 : 2 } : null; }
    });
    applyCompanion();
  }

  function applyCompanion() {
    const on = S().settings.companion;
    $('companion').hidden = !on;
    momo.setActive(on); brain.setAmbient(on);
  }

  function cheer(kind) {
    if (!avatar) return;
    avatar.pose(kind === 'big' ? 'cheer' : 'wave', 1800);
  }

  function renderLevel() {
    const lv = E.level(S().lifetime);
    $('level-name').textContent = `Level ${lv.n} · ${lv.name}`;
    $('level-bar').style.width = (lv.progress * 100).toFixed(1) + '%';
    $('level-next').textContent = lv.next ? `${(lv.next.at - S().lifetime).toLocaleString('en-IN')} pts to ${lv.next.name}` : 'Top level reached';
  }

  /* ---------------- suggestion (Fogg: easiest thing first) ---------------- */
  function suggestion() {
    const order = { s: 0, m: 1, l: 2 };
    return E.tasksForToday().filter(t => !status('task', t.id)).sort((a, b) => order[a.size] - order[b.size])[0] || null;
  }

  function renderNudge() {
    const t = suggestion();
    const box = $('nudge-actions');
    box.innerHTML = '';
    if (M.Week && M.Week.isRestDay()) {
      const pendingDoses = E.dosesForToday().filter(d => !status('dose', d.key)).length;
      $('nudge-text').textContent = pendingDoses ? 'Rest day. Tasks are paused, so only your medicines are on the list today.' : 'Rest day. Nothing else is needed today. Recharge.';
      return;
    }
    if (!t) {
      const pendingDoses = E.dosesForToday().filter(d => !status('dose', d.key)).length;
      $('nudge-text').textContent = pendingDoses ? 'All tasks done. Only your scheduled medicines are left for today.' : 'Everything for today is done. Rest counts as progress too.';
      return;
    }
    $('nudge-text').textContent = t.tiny ? `${t.title}. Too much right now? ${t.tiny}.` : t.title;
    const pts = E.taskPoints(t);
    const done = U.el('button', { class: 'btn btn-primary', type: 'button' }, t.timed ? `Start ${t.timed}-min timer` : pts ? `Done · +${pts} pts` : 'Done');
    done.addEventListener('click', () => completeTask(t.id));
    const tmr = U.el('button', { class: 'btn btn-ghost', type: 'button' }, 'Start a 2-min timer');
    tmr.addEventListener('click', () => startTimer(t.id, 2));
    box.append(done, tmr);
  }

  /* ---------------- lists ---------------- */
  function renderDoses() {
    const ul = $('dose-list');
    ul.innerHTML = '';
    const doses = E.dosesForToday();
    $('dose-empty').hidden = doses.length > 0;
    const now = new Date(), hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    doses.forEach(d => {
      const st = status('dose', d.key);
      const pts = E.dosePoints(d.med);
      const li = U.el('li', { class: 'row-item dose', 'data-key': d.key, 'data-state': st ? st.split(':')[0] : (d.time <= hm ? 'due' : 'later') });
      li.innerHTML = `<div class="ri-time tnum">${d.time}</div>
        <div class="ri-main"><div class="ri-title">${U.esc(d.med.name)}</div>
          <div class="ri-meta">${M.Habits ? M.Habits.refillChip(d.med) : ''}${U.esc(d.med.dose)}${d.med.note ? ' · ' + U.esc(d.med.note) : ''} · ${pts ? `<span class="pts">+${pts} pts</span>${M.Ledger && M.Ledger.on ? `<span class="muted"> · 📷 ${E.dosePoints(d.med, true)}</span>` : ''}` : '<span class="muted">Earns points from tomorrow</span>'}</div></div>
        <div class="ri-actions"></div>`;
      const act = li.querySelector('.ri-actions');
      if (!st) {
        act.innerHTML = `<button class="btn btn-primary btn-sm" type="button" data-act="take">Taken</button><button class="btn btn-ghost btn-sm" type="button" data-act="skip">Skip</button>`;
        if (d.time <= hm) li.querySelector('.ri-meta').insertAdjacentHTML('afterbegin', '<span class="chip-due">Due</span> ');
      } else {
        const [s, reason] = st.split(':');
        const unproven = s === 'taken' && pts && M.Ledger && M.Ledger.on && ((M.Ledger.last || {}).proofless || []).some(x => x.ref === M.Ledger.ref('dose', d.key));
        act.innerHTML = `<span class="state ${s}">${s === 'taken' ? 'Taken' : 'Skipped' + (reason ? ' · ' + ({ doctor: 'doctor\'s advice', forgot: 'missed', out: 'ran out', other: 'other' })[reason] : '')}</span>${unproven ? '<button class="btn btn-ghost btn-sm" type="button" data-act="photo" aria-label="Add a photo for full points">📷</button>' : ''}<button class="btn btn-ghost btn-sm" type="button" data-act="undo">Undo</button>`;
      }
      ul.appendChild(li);
    });
  }

  function renderTasks() {
    const ul = $('task-list');
    ul.innerHTML = '';
    const rest = M.Week && M.Week.isRestDay();
    $('rest-banner').hidden = !rest;
    $('btn-rest').textContent = rest ? 'End rest day' : 'Rest day';
    ul.classList.toggle('is-resting', !!rest);
    const tasks = E.tasksForToday();
    $('task-empty').hidden = tasks.length > 0;
    const left = E.DAILY_TASK_LIMIT - M.Store.day().earnedTasks;
    $('task-limit').textContent = left > 0 ? `${left} of ${E.DAILY_TASK_LIMIT} point-earning tasks left today` : 'Daily points limit reached. Tasks still count toward your progress.';
    tasks.forEach(t => {
      const st = status('task', t.id);
      const li = U.el('li', { class: 'row-item task', 'data-id': t.id, 'data-state': st || 'todo' });
      const pts = E.taskPoints(t);
      li.innerHTML = `<button class="check" type="button" data-act="${st === 'done' ? 'undo' : 'done'}" aria-label="${st === 'done' ? 'Undo ' : 'Complete '}${U.esc(t.title)}"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <div class="ri-main"><div class="ri-title">${U.esc(t.title)}</div>
          <div class="ri-meta"><span class="cat cat-${t.cat}">${CAT[t.cat] || 'Task'}</span>${t.time ? `<span class="tnum">${t.time}</span>` : ''}${t.timed && !st ? `<span class="muted">⏱ ${t.timed} min</span>` : ''}${st ? '' : (pts ? `<span class="pts">+${pts} pts</span>` : '<span class="muted">0 pts (limit)</span>')}${st === 'missed' ? '<span class="muted">Tomorrow</span>' : ''}</div></div>
        <div class="ri-actions"></div>`;
      const act = li.querySelector('.ri-actions');
      if (!st) act.innerHTML = `<button class="btn btn-ghost btn-sm" type="button" data-act="later">Later</button>`;
      else if (st === 'missed') act.innerHTML = `<button class="btn btn-ghost btn-sm" type="button" data-act="undo">Undo</button>`;
      if (timer && timer.id === t.id) {
        const tm = U.el('div', { class: 'ri-timer' });
        tm.innerHTML = `<span class="tnum" data-left></span><div class="bar"><i></i></div><button class="btn btn-ghost btn-sm" type="button" data-act="stop">Stop</button>`;
        li.appendChild(tm);
      }
      ul.appendChild(li);
    });
  }

  function renderSummary() {
    const tasks = E.tasksForToday(), doses = E.dosesForToday();
    const total = tasks.length + doses.length;
    const done = tasks.filter(t => status('task', t.id) === 'done').length + doses.filter(d => (status('dose', d.key) || '').startsWith('taken')).length;
    const earned = E.earnedOn(U.today());
    $('sum-earned').textContent = '+' + earned.toLocaleString('en-IN');
    $('sum-done').textContent = `${done}/${total}`;
    const ring = $('sum-ring');
    const c = 2 * Math.PI * 34;
    ring.setAttribute('stroke-dasharray', c.toFixed(1));
    ring.setAttribute('stroke-dashoffset', (c * (1 - (total ? done / total : 0))).toFixed(1));
    $('sum-mult').textContent = E.plan.multiplier > 1 ? `${E.plan.name} plan · ${E.plan.multiplier}x points` : `${E.plan.name} plan`;
  }

  function renderWeek() {
    const host = $('week-chart');
    const days = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push({ key: U.dayKey(d), label: d.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2), today: i === 0 }); }
    const vals = days.map(d => Math.max(0, E.earnedOn(d.key)));
    const max = Math.max(50, ...vals);
    const W = 300, H = 120, bw = 26, gap = (W - bw * 7) / 6;
    let svg = `<svg viewBox="0 0 ${W} ${H + 34}" role="img" aria-label="Points earned in the last 7 days">`;
    svg += `<line x1="0" x2="${W}" y1="${H}" y2="${H}" stroke="var(--line)" stroke-width="1"/>`;
    days.forEach((d, i) => {
      const h = Math.max(vals[i] ? 4 : 0, vals[i] / max * (H - 18));
      const x = i * (bw + gap);
      svg += `<rect x="${x}" y="${H - h}" width="${bw}" height="${h}" rx="6" fill="${d.today ? 'var(--lime-deep)' : 'var(--lime)'}"/>`;
      if (vals[i]) svg += `<text x="${x + bw / 2}" y="${H - h - 5}" text-anchor="middle" class="bar-val">${vals[i]}</text>`;
      svg += `<text x="${x + bw / 2}" y="${H + 20}" text-anchor="middle" class="bar-day${d.today ? ' on' : ''}">${d.today ? 'Today' : d.label}</text>`;
    });
    host.innerHTML = svg + '</svg>';
    const week = vals.reduce((s, v) => s + v, 0);
    $('week-total').textContent = `${week.toLocaleString('en-IN')} pts ≈ ${E.fmtINR(E.rupees(week))}`;
  }

  let lastRender = 0;
  function render() {
    lastRender = performance.now();
    $('today-date').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    $('today-hello').textContent = { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', night: 'Still up?' }[U.timeOfDay()];
    $('sample-note').hidden = !S().sample;
    renderDoses(); renderTasks(); renderSummary(); renderNudge(); renderWeek(); renderLevel();
    tickTimer();
  }

  /* ---------------- actions ---------------- */
  function toastPts(pts, label) { if (pts) { M.Sound.play('coin'); M.UI.toast(`+${pts} points · ${label}`, 'coin'); } }

  function completeTask(id, opts) {
    const t = S().tasks.find(x => x.id === id);
    if (!t || status('task', id) === 'done') return;
    if (t.timed && !(opts && opts.timer)) { if (!timer || timer.id !== id) startTimer(id, t.timed, true); else M.UI.toast('Keep going! It counts when the timer ends.'); return; }
    const pts = E.taskPoints(t);
    M.Store.update(() => {
      const d = M.Store.day();
      d.tasks[id] = 'done';
      d.taskPts = d.taskPts || {}; d.taskPts[id] = pts;
      const n = new Date(); d.taskAt = d.taskAt || {}; d.taskAt[id] = String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0');
      if (pts) d.earnedTasks++;
    });
    if (pts) M.Store.addPoints(pts, t.title, 'earn');
    else M.UI.toast('Done! Today\'s points limit is reached, but this still counts.');
    if (M.Ledger) M.Ledger.earn('task', id, pts);
    if (timer && timer.id === id) stopTimer();
    toastPts(pts, t.title);
    const allDone = E.tasksForToday().every(x => status('task', x.id) === 'done');
    brain.onGoal('done', t, { all: allDone });
    cheer(allDone || t.size === 'l' ? 'big' : 'small');
    render();
  }

  function undo(kind, key) {
    const d = M.Store.day();
    const pts = (kind === 'task' ? (d.taskPts || {}) : (d.dosePts || {}))[key] || 0;
    if (pts > S().points) { M.UI.toast('Those points were already spent, so this can\'t be undone.'); return; }
    M.Store.update(() => {
      if (kind === 'task') { delete d.tasks[key]; if (pts) d.earnedTasks--; if (d.taskPts) delete d.taskPts[key]; }
      else {
        const med = S().meds.find(m => m.id === key.split('@')[0]);
        if (d.doses[key] === 'taken' && med && typeof med.stock === 'number') med.stock++;
        delete d.doses[key]; if (d.dosePts) delete d.dosePts[key];
      }
    });
    if (pts) M.Store.addPoints(-pts, 'Undone', 'undo');
    if (M.Ledger && pts) M.Ledger.undo(kind, key, pts);
    render();
  }

  function later(id) {
    const t = S().tasks.find(x => x.id === id);
    brain.onGoal('later', t);
    M.UI.sheet('Not right now?', {
      text: 'That\'s fine. Pick whatever feels doable.',
      options: [
        { title: `Tiny version: ${t.tiny || 'just 2 minutes'}`, desc: 'Start so small it feels silly. Finishing it still earns the full points.', onPick: () => startTimer(id, 2) },
        { title: 'Five minutes, deal?', desc: 'MOMO holds the timer. Stop whenever you like.', onPick: () => startTimer(id, 5) },
        { title: 'Not today', desc: 'Move it to tomorrow. No penalty, no lost points.', onPick: () => { M.Store.update(() => { M.Store.day().tasks[id] = 'missed'; }); brain.onGoal('missed', t); render(); } }
      ]
    });
  }

  function startTimer(id, minutes, proof) {
    stopTimer(true);
    let start = Date.now();
    if (proof) {
      const d = M.Store.day(); d.timers = d.timers || {};
      if (d.timers[id]) start = d.timers[id]; else { d.timers[id] = start; M.Store.save(); if (M.Ledger) M.Ledger.timerStart(id); }
    }
    timer = { id, end: start + minutes * 60000, total: minutes * 60000, proof };
    timer.iv = setInterval(tickTimer, 1000);
    brain.onGoal('timer', S().tasks.find(x => x.id === id) || {});
    render();
  }
  function stopTimer(silent) {
    if (timer) clearInterval(timer.iv);
    timer = null;
    if (!silent && brain) brain.settle();
  }
  function tickTimer() {
    if (!timer) return;
    const li = document.querySelector(`.task[data-id="${timer.id}"]`);
    const left = Math.max(0, timer.end - Date.now());
    if (li) {
      const l = li.querySelector('[data-left]');
      if (l) l.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
      const b = li.querySelector('.bar i'); if (b) b.style.width = (100 - left / timer.total * 100).toFixed(1) + '%';
    }
    if (left <= 0) {
      const id = timer.id; stopTimer(true); M.Sound.play('ding');
      M.UI.sheet('Time\'s up!', {
        text: 'How did it go?',
        options: [
          { title: 'I did it', desc: 'Mark it done and collect the points.', onPick: () => completeTask(id, { timer: true }) },
          { title: 'I started, that\'s enough for now', desc: 'Starting is the hard part. Keep it open for later.', onPick: () => { brain.emote('proud', { line: 'Starting is the hardest part. Proud of you.', duration: 2600 }); render(); } }
        ]
      });
    }
  }

  function takeDose(key) {
    const d = E.dosesForToday().find(x => x.key === key);
    if (!d || status('dose', key)) return;
    const pts = E.dosePoints(d.med);
    M.Store.update(() => { const day = M.Store.day(); day.doses[key] = 'taken'; day.dosePts = day.dosePts || {}; day.dosePts[key] = pts; if (typeof d.med.stock === 'number') { if (d.med.stock === 0) { day.noStock = day.noStock || {}; day.noStock[key] = 1; } d.med.stock = Math.max(0, d.med.stock - 1); } });
    if (M.Habits) M.Habits.checkRefill(d.med);
    if (pts) M.Store.addPoints(pts, `${d.med.name} (${d.time})`, 'earn');
    if (M.Ledger && pts) M.Ledger.earn('dose', key, pts);
    toastPts(pts, d.med.name);
    if (pts && M.Ledger && M.Ledger.on) setTimeout(() => M.UI.toast(`Tip: tap 📷 and snap the strip for +${E.dosePoints(d.med, true) - pts} more`), 1800);
    brain.onGoal('done', { medication: true });
    render();
  }

  function skipDose(key) {
    const d = E.dosesForToday().find(x => x.key === key);
    const node = U.el('p', { class: 'muted small' }, 'Points never go down for a skipped dose. If your doctor changed or stopped this medicine, pause or edit it in <a href="#tasks">Tasks</a> so your schedule stays accurate. Never take a dose just for points.');
    const pick = reason => {
      M.Store.update(() => { M.Store.day().doses[key] = 'skipped:' + reason; });
      brain.onGoal('missed', { medication: true });
      if (reason === 'forgot' && M.Care) M.Care.onMissed(d.med);
      render();
    };
    M.UI.sheet(`Skip ${d.med.name} (${d.time})?`, {
      node,
      options: [
        { title: 'My doctor advised it', desc: 'Logged as advised.', onPick: () => pick('doctor') },
        { title: 'I forgot or missed it', desc: 'It happens. Ask your doctor or pharmacist if you\'re unsure whether to take it late.', onPick: () => pick('forgot') },
        { title: 'I ran out', desc: 'Logged. Maybe add "Refill medicine" as a task?', onPick: () => pick('out') },
        { title: 'Other reason', desc: 'Logged without detail.', onPick: () => pick('other') }
      ]
    });
  }

  M.Today = {
    init() {
      initCompanion();
      $('task-list').addEventListener('click', e => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const id = b.closest('.task').dataset.id, a = b.dataset.act;
        if (a === 'done') completeTask(id);
        else if (a === 'undo') undo('task', id);
        else if (a === 'later') later(id);
        else if (a === 'stop') { stopTimer(); brain.say('Stopped. Starting at all was the hard part.'); render(); }
      });
      $('dose-list').addEventListener('click', e => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const key = b.closest('.dose').dataset.key, a = b.dataset.act;
        if (a === 'refill' && M.Habits) { const med = S().meds.find(m => key.startsWith(m.id + '@')); if (med) M.Habits.refillSheet(med); return; }
        if (a === 'take') takeDose(key); else if (a === 'skip') skipDose(key); else if (a === 'undo') undo('dose', key);
        else if (a === 'photo' && M.Ledger) M.Ledger.photo(M.Ledger.ref('dose', key)).then(render);
      });
      M.bus.on('store', U.batch(render, 'today', () => lastRender));
      M.bus.on('ledger', U.batch(renderDoses, 'today'));
      render();
      setInterval(() => { if (!document.hidden) renderDoses(); }, 60000);
    },
    render, applyCompanion, takeDose, status,
    get brain() { return brain; }, get momo() { return momo; }, get avatar() { return avatar; }
  };
})(window.Momentum = window.Momentum || {});
