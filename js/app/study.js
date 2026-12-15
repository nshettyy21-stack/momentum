/* User testing mode: runs moderated test sessions inside the app and records the results.
   Per task: outcome (done / done with a hint / not done), time, taps, Single Ease Question (1-7) and a note.
   After the last task: the System Usability Scale (SUS, 10 items). Results export as CSV or JSON.
   Everything stays on this device until the researcher exports it. */
(function (M) {
  'use strict';
  const U = M.util;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);

  const TASKS = [
    { id: 'T1', title: 'Add a routine', text: 'Add an evening routine you would really like to do, with a tiny version for low-energy days.' },
    { id: 'T2', title: 'Complete a task', text: 'You just drank a glass of water. Record it in the app.' },
    { id: 'T3', title: 'Postpone kindly', text: 'You don\'t feel like going for your walk right now. Use the app to make it easier, or move it.' },
    { id: 'T4', title: 'Medicines', text: 'Log your morning blood pressure tablet as taken. Then record that you forgot your Vitamin D.' },
    { id: 'T5', title: 'Mood', text: 'Tell the app how you are feeling today, then find what MOMO has noticed about your mood.' },
    { id: 'T6', title: 'Start a challenge', text: 'Start a 7-day challenge you think you could really finish this week.' },
    { id: 'T7', title: 'Refill', text: 'You just bought 30 more Vitamin D capsules. Update the app.' },
    { id: 'T8', title: 'Redeem points', text: 'Use your points to get a discount on a lunch thali.' },
    { id: 'T9', title: 'Report and share', text: 'Your doctor\'s appointment is tomorrow. Make a report to show them, then share your week with someone in your family.' }
  ];
  const SUS = [
    'I think that I would like to use this app frequently.',
    'I found the app unnecessarily complex.',
    'I thought the app was easy to use.',
    'I think that I would need the support of a technical person to be able to use this app.',
    'I found the various functions in this app were well integrated.',
    'I thought there was too much inconsistency in this app.',
    'I would imagine that most people would learn to use this app very quickly.',
    'I found the app very cumbersome to use.',
    'I felt very confident using the app.',
    'I needed to learn a lot of things before I could get going with this app.'
  ];
  const OUT = { done: 'Done', hint: 'Done with a hint', fail: 'Not done' };

  let tick = null, taps = 0;
  const st = () => S().study;
  const active = () => st().active;

  function susScore(ans) {
    let sum = 0;
    ans.forEach((v, i) => { sum += i % 2 === 0 ? v - 1 : 5 - v; });
    return Math.round(sum * 2.5 * 10) / 10;
  }

  /* ---------------- account card ---------------- */
  function renderCard() {
    const box = $('study-body');
    const ss = st().sessions;
    const next = 'P' + (ss.length + 1);
    box.innerHTML = `<p class="muted">For running moderated user tests (9 tasks, about 30 minutes). Times, taps, ease ratings and the SUS questionnaire are recorded on this device.</p>
      <form class="stack" id="study-form">
        <div class="field-row">
          <div class="field"><label for="st-pid">Participant ID</label><input id="st-pid" type="text" maxlength="12" value="${next}" required></div>
          <div class="field"><label for="st-age">Age group</label><select id="st-age"><option>18–24</option><option>25–34</option><option>35–44</option><option>45–59</option><option>60+</option></select></div>
        </div>
        <div class="field"><label for="st-meds">Takes a medicine every day?</label><select id="st-meds"><option value="yes">Yes</option><option value="no">No</option></select></div>
        <label class="check-row"><input type="checkbox" id="st-fresh" checked> Start from fresh example data (recommended)</label>
        <label class="check-row"><input type="checkbox" id="st-consent" required> The participant agreed to take part and to have their answers recorded anonymously.</label>
        <button class="btn btn-primary" type="submit">Start session</button>
      </form>
      ${ss.length ? `<h3 class="study-h3">Sessions (${ss.length})</h3><ul class="list study-list">${ss.map((x, i) => {
        const ok = x.results.filter(r => r.outcome !== 'fail').length;
        return `<li class="row-item"><div class="ri-main"><div class="ri-title">${U.esc(x.pid)} · ${new Date(x.startedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div><div class="ri-meta"><span>${ok}/${x.results.length} tasks done</span><span>SUS ${x.sus == null ? '–' : x.sus}</span></div></div><div class="ri-actions"><button class="btn btn-ghost btn-sm" type="button" data-del="${i}" aria-label="Delete session ${U.esc(x.pid)}">Delete</button></div></li>`;
      }).join('')}</ul>
      <p class="muted small" id="study-avg"></p>
      <div class="row"><button class="btn btn-ghost btn-sm" type="button" id="st-csv">Export CSV</button><button class="btn btn-ghost btn-sm" type="button" id="st-json">Export JSON</button></div>` : ''}`;
    box.querySelector('#study-form').addEventListener('submit', e => { e.preventDefault(); start(); });
    if (ss.length) {
      const sus = ss.filter(x => x.sus != null).map(x => x.sus);
      const done = ss.reduce((s, x) => s + x.results.filter(r => r.outcome !== 'fail').length, 0), all = ss.reduce((s, x) => s + x.results.length, 0);
      $('study-avg').textContent = `Average SUS ${sus.length ? (sus.reduce((a, b) => a + b, 0) / sus.length).toFixed(1) : '–'} · task success ${all ? Math.round(done / all * 100) : 0}% across ${ss.length} participant${ss.length > 1 ? 's' : ''}.`;
      $('st-csv').addEventListener('click', () => download('momentum-user-tests.csv', toCSV(), 'text/csv'));
      $('st-json').addEventListener('click', () => download('momentum-user-tests.json', JSON.stringify(ss, null, 2), 'application/json'));
      box.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
        M.UI.sheet('Delete this session?', { text: 'Its results will be removed from this device.', options: [
          { title: 'Delete', onPick: () => { M.Store.update(s => { s.study.sessions.splice(+b.dataset.del, 1); }); renderCard(); } },
          { title: 'Keep it' }] });
      }));
    }
  }

  function toCSV() {
    const rows = [['participant', 'date', 'age_group', 'takes_daily_medicine', 'task', 'task_title', 'outcome', 'seconds', 'taps', 'seq_1to7', 'note', 'sus_score']];
    st().sessions.forEach(x => x.results.forEach(r => rows.push([x.pid, new Date(x.startedAt).toISOString().slice(0, 10), x.age, x.meds, r.id, r.title, OUT[r.outcome], r.seconds, r.taps, r.seq == null ? '' : r.seq, r.note || '', x.sus == null ? '' : x.sus])));
    return rows.map(r => r.map(v => { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\n');
  }
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function start() {
    const a = { pid: $('st-pid').value.trim() || 'P?', age: $('st-age').value, meds: $('st-meds').value, startedAt: Date.now(), idx: 0, phase: 'ready', results: [], run: null };
    const fresh = $('st-fresh').checked;
    M.Store.update(s => { s.study.active = a; });
    if (fresh) { M.Store.resetDemo(); location.hash = '#today'; location.reload(); return; }
    location.hash = '#today';
    renderPanel();
  }

  /* ---------------- floating panel ---------------- */
  function renderPanel() {
    const p = $('study-panel'), a = active();
    clearInterval(tick);
    if (!a) { p.hidden = true; document.body.classList.remove('studying'); return; }
    p.hidden = false; document.body.classList.add('studying');
    const t = TASKS[a.idx];
    const head = `<div class="sp-head"><b>${U.esc(a.pid)} · Task ${a.idx + 1} of ${TASKS.length}</b><button class="sp-x" type="button" id="sp-min" aria-label="${p.classList.contains('min') ? 'Expand' : 'Minimise'} test panel">${p.classList.contains('min') ? '▴' : '▾'}</button></div>`;
    if (a.phase === 'ready') {
      p.innerHTML = head + `<p class="sp-task"><b>${t.id} · ${t.title}</b><br>${U.esc(t.text)}</p><p class="muted small">Read this aloud, then start when they're ready.</p>
        <div class="row"><button class="btn btn-primary btn-sm" type="button" id="sp-start">Start task</button><button class="btn btn-ghost btn-sm" type="button" id="sp-end">End session</button></div>`;
      $('sp-start').addEventListener('click', () => { M.Store.update(() => { a.phase = 'run'; a.run = { t0: Date.now() }; }); taps = 0; renderPanel(); });
      $('sp-end').addEventListener('click', endEarly);
    } else if (a.phase === 'run') {
      p.innerHTML = head + `<p class="sp-task"><b>${t.id} · ${t.title}</b><br>${U.esc(t.text)}</p><p class="sp-time tnum" id="sp-time">0:00</p>
        <div class="row"><button class="btn btn-primary btn-sm" type="button" data-out="done">Done</button><button class="btn btn-ghost btn-sm" type="button" data-out="hint">Done with a hint</button><button class="btn btn-ghost btn-sm" type="button" data-out="fail">Not done</button></div>`;
      const upd = () => { const s = Math.floor((Date.now() - a.run.t0) / 1000); const el = $('sp-time'); if (el) el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · ${taps} taps`; };
      upd(); tick = setInterval(upd, 1000);
      p.querySelectorAll('[data-out]').forEach(b => b.addEventListener('click', () => {
        M.Store.update(() => { a.run.outcome = b.dataset.out; a.run.seconds = Math.round((Date.now() - a.run.t0) / 1000); a.run.taps = taps; a.phase = 'rate'; });
        renderPanel();
      }));
    } else if (a.phase === 'rate') {
      p.innerHTML = head + `<p class="sp-task"><b>Ask: "Overall, how easy or difficult was this task?"</b></p>
        <div class="seq" role="radiogroup" aria-label="Ease rating from 1, very difficult, to 7, very easy">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button type="button" role="radio" aria-checked="false" data-seq="${n}">${n}</button>`).join('')}</div>
        <div class="seq-ends muted small"><span>Very difficult</span><span>Very easy</span></div>
        <div class="field"><label for="sp-note">Note or quote <span class="muted">(optional)</span></label><input id="sp-note" type="text" maxlength="200" placeholder="What did they say or struggle with?"></div>
        <button class="btn btn-primary btn-sm" type="button" id="sp-next" disabled>${a.idx + 1 < TASKS.length ? 'Next task' : 'Finish tasks'}</button>`;
      let seq = null;
      p.querySelectorAll('[data-seq]').forEach(b => b.addEventListener('click', () => {
        seq = +b.dataset.seq; p.querySelectorAll('[data-seq]').forEach(x => x.setAttribute('aria-checked', String(x === b))); $('sp-next').disabled = false;
      }));
      $('sp-next').addEventListener('click', () => {
        M.Store.update(() => {
          a.results.push({ id: t.id, title: t.title, outcome: a.run.outcome, seconds: a.run.seconds, taps: a.run.taps, seq, note: $('sp-note').value.trim() });
          a.run = null;
          if (a.idx + 1 < TASKS.length) { a.idx++; a.phase = 'ready'; } else a.phase = 'sus';
        });
        M.UI.closeSheet();
        renderPanel();
      });
    } else if (a.phase === 'sus') {
      p.innerHTML = head + `<p class="sp-task"><b>All ${TASKS.length} tasks done.</b> Hand the phone to the participant for a 10-question survey.</p><button class="btn btn-primary btn-sm" type="button" id="sp-sus">Open survey</button>`;
      $('sp-sus').addEventListener('click', susSheet);
    }
    const mn = $('sp-min');
    if (mn) mn.addEventListener('click', () => { p.classList.toggle('min'); renderPanel(); });
  }

  function susSheet() {
    const node = U.el('form', { class: 'sus' });
    node.innerHTML = `<p class="muted">How much do you agree? 1 = strongly disagree, 5 = strongly agree.</p>` + SUS.map((q, i) => `<fieldset class="sus-q"><legend>${i + 1}. ${q}</legend><div class="sus-scale">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="sus${i}" value="${n}" required><span>${n}</span></label>`).join('')}</div></fieldset>`).join('') + `<button class="btn btn-primary" type="submit">Submit answers</button>`;
    node.addEventListener('submit', e => {
      e.preventDefault();
      const ans = SUS.map((q, i) => +node.querySelector(`input[name="sus${i}"]:checked`).value);
      finish(ans);
    });
    M.UI.sheet('About the app', { node });
  }

  function finish(ans) {
    const a = active();
    const rec = { pid: a.pid, age: a.age, meds: a.meds, startedAt: a.startedAt, results: a.results, susAnswers: ans || null, sus: ans ? susScore(ans) : null };
    M.Store.update(s => { s.study.sessions.push(rec); s.study.active = null; });
    M.Store.saveNow();
    M.UI.closeSheet();
    renderPanel(); renderCard();
    const ok = rec.results.filter(r => r.outcome !== 'fail').length;
    M.UI.sheet(`Thanks, ${rec.pid}!`, { text: `${ok} of ${rec.results.length} tasks done${rec.sus != null ? ` · SUS score ${rec.sus}` : ''}. Saved on this device. Export all sessions from Account → User testing mode.`, options: [{ title: 'Close' }] });
  }

  function endEarly() {
    M.UI.sheet('End this session?', { text: 'Tasks finished so far are saved, without a SUS score.', options: [
      { title: 'End and save', onPick: () => finish(null) },
      { title: 'Delete this session', onPick: () => { M.Store.update(s => { s.study.active = null; }); renderPanel(); } },
      { title: 'Keep going' }] });
  }

  M.Study = {
    TASKS, SUS, susScore, toCSV,
    init() {
      renderCard(); renderPanel();
      document.addEventListener('click', e => {
        const a = active();
        if (a && a.phase === 'run' && !e.target.closest('#study-panel')) taps++;
      }, true);
    }
  };
})(window.Momentum = window.Momentum || {});
