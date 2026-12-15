/* Mood check-in: one tap a day ("How are you feeling?"), and after a week or so MOMO points out
   gentle patterns from your own data, like "you feel better on days you move".
   It's private to you and never medical advice. A run of low days gets a kind note and where to find support. */
(function (M) {
  'use strict';
  const U = M.util;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  const FACES = [[1, '😞', 'Low'], [2, '🙁', 'Not great'], [3, '😐', 'Okay'], [4, '🙂', 'Good'], [5, '😄', 'Great']];
  const face = n => (FACES.find(f => f[0] === Math.round(n)) || FACES[2])[1];

  function moodOn(k) { const d = S().log[k]; return d && typeof d.mood === 'number' ? d.mood : null; }
  function set(n) {
    const first = moodOn(U.today()) == null;
    M.Store.update(s => { const k = U.today(); s.log[k] = s.log[k] || { tasks: {}, doses: {}, earnedTasks: 0 }; s.log[k].mood = n; });
    M.Sound.play(n >= 4 ? 'yay' : 'soft');
    const b = M.Today.brain;
    if (b && first) {
      if (n <= 2) b.emote('supportive', { line: 'Thanks for telling me. Go gently today: one tiny step is plenty.', duration: 3200 });
      else if (n === 3) b.emote('happy', { line: 'Okay is okay. Let\'s keep it simple today.', duration: 2600 });
      else b.emote('celebrating', { line: 'Love that! Let\'s use the good energy.', duration: 2600 });
    }
    render();
  }

  /** The last `n` days that have a mood, with what else happened that day. */
  function days(n) {
    const out = [], tasks = S().tasks;
    for (let i = 0; i < n; i++) {
      const k = U.daysAgo(i), m = moodOn(k); if (m == null) continue;
      const d = S().log[k] || {}, done = Object.entries(d.tasks || {}).filter(([, v]) => v === 'done').map(([id]) => id);
      const sched = M.Week ? M.Week.scheduledOn(k).length : 0, taken = Object.values(d.doses || {}).filter(v => v === 'taken').length;
      out.push({ k, m, moved: done.some(id => (tasks.find(t => t.id === id) || {}).cat === 'fitness'), busy: done.length >= 3, meds: sched > 0 ? taken >= sched : null, rest: !!d.rest });
    }
    return out;
  }
  const avg = a => a.reduce((s, x) => s + x.m, 0) / a.length;

  /** The clearest pattern in the last 30 days (needs at least 5 days with a mood, 2 on each side). */
  function insight() {
    const ds = days(30); if (ds.length < 5) return null;
    const tests = [
      ['moved', 'on days you move', 'on days you don\'t'],
      ['busy', 'on days you finish 3 or more tasks', 'on lighter days'],
      ['meds', 'on days you take all your doses', 'on other days']
    ];
    let best = null;
    tests.forEach(([key, yes, no]) => {
      const a = ds.filter(d => d[key] === true), b = ds.filter(d => d[key] === false);
      if (a.length < 2 || b.length < 2) return;
      const diff = avg(a) - avg(b);
      if (Math.abs(diff) >= 0.5 && (!best || Math.abs(diff) > Math.abs(best.diff))) best = { key, diff, yes, no, a: avg(a), b: avg(b) };
    });
    if (!best) return { text: `Your average mood lately: ${face(avg(ds))}. Keep logging and I'll spot what helps you.`, avg: avg(ds) };
    return best.diff > 0
      ? { text: `You tend to feel better ${best.yes} (${face(best.a)} vs ${face(best.b)}).`, avg: avg(ds), key: best.key }
      : { text: `Interesting: you tend to feel a bit lower ${best.yes} (${face(best.a)} vs ${face(best.b)}). Maybe go lighter on those days.`, avg: avg(ds), key: best.key };
  }
  /** Three low days in a row (today included if logged). */
  function lowRun() { let n = 0; for (let i = 0; i < 3; i++) { const m = moodOn(U.daysAgo(i)); if (m != null && m <= 2) n++; else if (i > 0 || m != null) break; } return n >= 3; }

  let lastRender = 0;
  function render() {
    lastRender = performance.now();
    const box = $('mood-body'); if (!box) return;
    const m = moodOn(U.today()), ins = insight();
    if (m == null) {
      box.innerHTML = `<p class="mood-q">How are you feeling today?</p><div class="mood-row" role="group" aria-label="How are you feeling today?">${FACES.map(([n, e, l]) => `<button class="mood-btn" type="button" data-mood="${n}" aria-label="${l}"><span aria-hidden="true">${e}</span><small>${l}</small></button>`).join('')}</div>`;
    } else {
      const f = FACES.find(x => x[0] === m);
      box.innerHTML = `<div class="mood-done"><span class="mood-face" aria-hidden="true">${f[1]}</span><div><b>Feeling ${f[2].toLowerCase()} today</b><button class="link small link-btn" type="button" id="mood-change">Change</button></div></div>
        ${ins ? `<p class="mood-insight"><span aria-hidden="true">🍏</span> <span></span></p>` : '<p class="muted small">Log your mood for a few days and MOMO will show you what lifts it.</p>'}
        ${lowRun() ? '<p class="mood-care">A few low days in a row. Be kind to yourself. Talking to someone you trust can help, and in India Tele-MANAS (14416) is free and open 24/7.</p>' : ''}`;
      if (ins) box.querySelector('.mood-insight span:last-child').textContent = ins.text;
      $('mood-change').addEventListener('click', () => { M.Store.update(s => { delete s.log[U.today()].mood; }); render(); });
    }
    box.querySelectorAll('[data-mood]').forEach(b => b.addEventListener('click', () => set(+b.dataset.mood)));
  }

  M.Mood = {
    FACES, face, moodOn, set, insight, days, lowRun,
    init() { M.bus.on('store', U.batch(render, 'today', () => lastRender)); render(); },
    render
  };
})(window.Momentum = window.Momentum || {});
