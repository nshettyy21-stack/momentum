/* Challenges: pick a 7-day goal and win a one-off bonus.
   With an account the server checks the goal against verified points before paying
   (momentum_challenge_claim in the admin console's Setup SQL); each challenge can be won once every 30 days.
   The phone shows progress from its own log so it updates straight away. */
(function (M) {
  'use strict';
  const U = M.util;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  const DAYS = 7, COOLDOWN = 30;

  const LIST = [
    { id: 'streak7', icon: '🔥', title: '7-day streak', desc: 'Do at least one task or take a dose every day for 7 days.', need: 7, unit: 'days', bonus: 100 },
    { id: 'meds7', icon: '💊', title: 'Perfect medicine week', desc: 'Log every scheduled dose as taken, 7 days in a row.', need: 7, unit: 'days', bonus: 150, meds: true },
    { id: 'tasks25', icon: '✅', title: '25 tasks in a week', desc: 'Finish 25 tasks or routines within 7 days.', need: 25, unit: 'tasks', bonus: 120 },
    { id: 'move5', icon: '🏃', title: 'Move 5 days', desc: 'Finish a Fitness task on 5 of the 7 days.', need: 5, unit: 'days', bonus: 100, fitness: true },
    { id: 'early5', icon: '🌅', title: 'Early riser', desc: 'Finish a task before 9 am on 5 of the 7 days.', need: 5, unit: 'days', bonus: 100 }
  ];
  const byId = id => LIST.find(c => c.id === id);

  const state = () => { const s = S(); if (!s.challenges) s.challenges = { active: null, won: {} }; if (!s.challenges.won) s.challenges.won = {}; return s.challenges; };
  const addDays = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return U.dayKey(d); };
  const between = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);

  /** The days of a challenge that have happened so far. */
  function window_(start) { const out = [], today = U.today(); for (let i = 0; i < DAYS; i++) { const k = addDays(start, i); if (k > today) break; out.push(k); } return out; }

  function scheduledCount() { return S().meds.filter(m => !m.paused).reduce((n, m) => n + (m.times || []).length, 0); }

  /** Progress from the phone's own log (the server re-checks with verified points). */
  function progress(c, start) {
    const log = S().log, tasks = S().tasks, days = window_(start);
    const doneIds = k => Object.entries((log[k] || {}).tasks || {}).filter(([, v]) => v === 'done').map(([id]) => id);
    const taken = k => Object.values((log[k] || {}).doses || {}).filter(v => v === 'taken').length;
    let got = 0;
    if (c.id === 'streak7') got = days.filter(k => doneIds(k).length || taken(k)).length;
    else if (c.id === 'tasks25') got = days.reduce((n, k) => n + doneIds(k).length, 0);
    else if (c.id === 'move5') got = days.filter(k => doneIds(k).some(id => (tasks.find(t => t.id === id) || {}).cat === 'fitness')).length;
    else if (c.id === 'early5') got = days.filter(k => Object.values((log[k] || {}).taskAt || {}).some(t => t < '09:00')).length;
    else if (c.id === 'meds7') { const need = scheduledCount(); got = need ? days.filter(k => taken(k) >= need).length : 0; }
    return Math.min(got, c.need);
  }

  function cooldownLeft(id) {
    const w = state().won[id];
    if (!w) return 0;
    return Math.max(0, COOLDOWN - between(w, U.today()));
  }

  function current() {
    const a = state().active;
    if (!a || !byId(a.id)) return null;
    const c = byId(a.id), got = progress(c, a.start), dayN = between(a.start, U.today()) + 1;
    return { c, start: a.start, got, met: got >= c.need, dayN, ended: dayN > DAYS, left: Math.max(0, DAYS - dayN) };
  }

  function start(id) {
    const c = byId(id);
    if (c.meds && !scheduledCount()) { M.UI.toast('Add your medicines in Tasks first.'); return; }
    M.Store.update(() => { state().active = { id, start: U.today() }; });
    M.Sound.play('boop');
    if (M.Today.brain) M.Today.brain.emote('excited', { line: `${c.title}: let's go! One day at a time.`, duration: 2600 });
    render();
  }

  function pick() {
    const options = LIST.map(c => {
      const wait = cooldownLeft(c.id);
      const off = wait > 0 || (c.meds && !scheduledCount());
      return {
        title: `${c.icon} ${c.title} · +${c.bonus} pts`,
        desc: wait ? `Won recently. Available again in ${wait} day${wait === 1 ? '' : 's'}.` : c.meds && !scheduledCount() ? 'Add a medicine first.' : c.desc,
        onPick: () => { if (off) { M.UI.toast(wait ? 'You won that one recently. Pick another!' : 'Add your medicines in Tasks first.'); return; } start(c.id); }
      };
    });
    M.UI.sheet('Pick a challenge', { text: 'Each lasts 7 days, starting today. Finish it for a bonus. One at a time.', options: options.concat([{ title: 'Not now' }]) });
  }

  let claiming = false;
  async function claim() {
    const cur = current(); if (!cur || !cur.met || claiming) return;
    claiming = true;
    const btn = $('ch-claim'); if (btn) { btn.disabled = true; btn.textContent = 'Checking…'; }
    let pts = cur.c.bonus;
    try {
      if (M.Ledger && M.Ledger.on) {
        await M.Ledger.flush();
        const { data: r, error } = await M.Cloud.client.rpc('momentum_challenge_claim', { p_id: cur.c.id, p_start: cur.start });
        if (error) throw error;
        if (!r || r.ok === false) { M.UI.toast((r && r.reason) || 'Not yet!'); claiming = false; render(); return; }
        pts = r.pts || pts;
        M.Store.update(() => { const st = state(); st.won[cur.c.id] = U.today(); st.active = null; });
        M.Store.addPoints(pts, `Challenge won: ${cur.c.title}`, 'earn');
        M.Ledger.adopt(r);
      } else {
        M.Store.update(() => { const st = state(); st.won[cur.c.id] = U.today(); st.active = null; });
        M.Store.addPoints(pts, `Challenge won: ${cur.c.title}`, 'earn');
      }
    } catch (e) { M.UI.toast('You seem to be offline. Try again when you are connected.'); claiming = false; render(); return; }
    claiming = false;
    M.Sound.play('yay');
    if (M.Today.brain) M.Today.brain.emote('celebrating', { line: `Challenge done! +${pts} points.`, duration: 3000 });
    M.UI.sheet(`${cur.c.icon} Challenge won!`, { text: `${cur.c.title}: +${pts} bonus points. Ready for the next one?`, options: [{ title: 'Pick another challenge', onPick: () => setTimeout(pick, 250) }, { title: 'Later' }] });
    render();
  }

  function giveUp() {
    M.UI.sheet('Stop this challenge?', { text: 'No points are lost. You can start it or another one again any time.', options: [
      { title: 'Yes, stop it', onPick: () => { M.Store.update(() => { state().active = null; }); render(); } }, { title: 'Keep going' }] });
  }

  let lastRender = 0;
  function render() {
    lastRender = performance.now();
    const body = $('ch-body'); if (!body) return;
    const cur = current();
    if (cur && cur.ended && !cur.met) {
      // it ran out: say so kindly, once, and clear it
      M.Store.update(() => { state().active = null; });
      M.UI.toast(`${cur.c.title} ended at ${cur.got}/${cur.c.need}. That still counts as progress. Try again any time!`);
      return render();
    }
    $('ch-bonus').hidden = !cur;
    if (!cur) {
      body.innerHTML = `<p class="muted small">Pick a 7-day goal and win bonus points.</p><button class="btn btn-primary btn-sm" type="button" id="ch-pick">🏁 Pick a challenge</button>`;
      $('ch-pick').addEventListener('click', pick);
      return;
    }
    $('ch-bonus').textContent = `+${cur.c.bonus} pts`;
    const pct = Math.round(cur.got / cur.c.need * 100);
    body.innerHTML = `<div class="ch-title"><span class="ch-ic" aria-hidden="true">${cur.c.icon}</span><div><b></b><span class="muted small ch-desc"></span></div></div>
      <div class="goal-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${cur.c.need}" aria-valuenow="${cur.got}" aria-label="Challenge progress"><i style="width:${pct}%"></i></div>
      <div class="ch-foot"><span class="small"><b class="tnum">${cur.got}/${cur.c.need}</b> ${cur.c.unit} · ${cur.met ? 'done!' : cur.left ? `${cur.left} day${cur.left === 1 ? '' : 's'} left` : 'last day'}</span>
      ${cur.met ? `<button class="btn btn-primary btn-sm goal-ready" type="button" id="ch-claim">🎉 Claim +${cur.c.bonus}</button>` : '<button class="link small link-btn" type="button" id="ch-stop">Stop</button>'}</div>`;
    body.querySelector('b').textContent = cur.c.title;
    body.querySelector('.ch-desc').textContent = cur.c.desc;
    const cl = $('ch-claim'); if (cl) cl.addEventListener('click', claim);
    const sp = $('ch-stop'); if (sp) sp.addEventListener('click', giveUp);
  }

  M.Challenges = {
    LIST, progress, current, start, claim, pick,
    init() {
      state();
      M.bus.on('store', U.batch(render, 'today', () => lastRender));
      render();
    },
    render
  };
})(window.Momentum = window.Momentum || {});
