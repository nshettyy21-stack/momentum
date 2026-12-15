/* Set up tasks, routines and medicine schedules. */
(function (M) {
  'use strict';
  const U = M.util, E = M.Economy;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  let editingTask = null, editingMed = null;

  const REPEAT = { daily: 'Every day', weekdays: 'Weekdays', once: 'Today only' };
  const SIZE = { s: 'Small', m: 'Medium', l: 'Big' };
  const CAT = { health: 'Health', fitness: 'Fitness', mind: 'Mind', chore: 'Chore', routine: 'Routine', work: 'Work' };

  /* ---------------- tasks ---------------- */
  function renderTasks() {
    const ul = $('manage-tasks');
    ul.innerHTML = '';
    $('manage-tasks-empty').hidden = S().tasks.length > 0;
    S().tasks.forEach(t => {
      const li = U.el('li', { class: 'm-row' });
      li.innerHTML = `<div class="ri-main"><div class="ri-title">${U.esc(t.title)}</div>
        <div class="ri-meta"><span class="cat cat-${t.cat}">${CAT[t.cat]}</span><span>${REPEAT[t.repeat]}</span>${t.time ? `<span class="tnum">${t.time}</span>` : ''}<span>${SIZE[t.size]} · <span class="pts">${Math.round(E.TASK_POINTS[t.size] * E.plan.multiplier)} pts</span></span></div></div>
        <div class="ri-actions"><button class="btn btn-ghost btn-sm" type="button" data-edit>Edit</button><button class="btn btn-ghost btn-sm" type="button" data-del>Delete</button></div>`;
      li.querySelector('[data-edit]').addEventListener('click', () => editTask(t));
      confirmDelete(li.querySelector('[data-del]'), () => M.Store.update(s => { s.tasks = s.tasks.filter(x => x.id !== t.id); }));
      ul.appendChild(li);
    });
    updateSizeHint();
  }

  function confirmDelete(btn, fn) {
    btn.addEventListener('click', () => {
      if (btn.dataset.armed) { fn(); render(); return; }
      btn.dataset.armed = '1'; btn.textContent = 'Confirm'; btn.classList.add('btn-danger-soft');
      setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = 'Delete'; btn.classList.remove('btn-danger-soft'); } }, 3000);
    });
  }

  function editTask(t) {
    editingTask = t.id;
    $('tf-title').value = t.title; $('tf-cat').value = t.cat; $('tf-size').value = t.size;
    $('tf-repeat').value = t.repeat; $('tf-time').value = t.time || ''; $('tf-tiny').value = t.tiny || ''; $('tf-timed').value = String(t.timed || 0);
    $('tf-submit').textContent = 'Save changes'; $('tf-cancel').hidden = false;
    $('task-form-h').textContent = 'Edit task';
    $('task-form').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    $('tf-title').focus();
    updateSizeHint();
  }

  function resetTaskForm() {
    editingTask = null; $('task-form').reset();
    $('tf-submit').textContent = 'Add task'; $('tf-cancel').hidden = true; $('task-form-h').textContent = 'Add a task or routine';
    updateSizeHint();
  }

  function updateSizeHint() {
    const sz = $('tf-size').value || 'm';
    $('tf-size-hint').textContent = `Earns ${Math.round(E.TASK_POINTS[sz] * E.plan.multiplier)} points on your ${E.plan.name} plan`;
  }

  /* ---------------- medicines ---------------- */
  function renderMeds() {
    const ul = $('manage-meds');
    ul.innerHTML = '';
    $('manage-meds-empty').hidden = S().meds.length > 0;
    S().meds.forEach(m => {
      const li = U.el('li', { class: 'm-row' + (m.paused ? ' paused' : '') });
      const fresh = m.addedOn >= U.today();
      li.innerHTML = `<div class="ri-main"><div class="ri-title">${U.esc(m.name)} <span class="muted">· ${U.esc(m.dose)}</span></div>
        <div class="ri-meta">${m.times.map(t => `<span class="time-chip tnum">${t}</span>`).join('')}${m.note ? `<span>${U.esc(m.note)}</span>` : ''}
        ${m.paused ? '<span class="state skipped">Paused</span>' : fresh ? '<span class="muted">Points start tomorrow</span>' : `<span class="pts">${Math.round(E.DOSE_POINTS * E.plan.multiplier)} pts per dose</span>`}</div></div>
        <div class="ri-actions"><button class="btn btn-ghost btn-sm" type="button" data-pause>${m.paused ? 'Resume' : 'Pause'}</button><button class="btn btn-ghost btn-sm" type="button" data-edit>Edit</button><button class="btn btn-ghost btn-sm" type="button" data-del>Delete</button></div>`;
      li.querySelector('[data-pause]').addEventListener('click', () => {
        M.Store.update(() => { m.paused = !m.paused; if (!m.paused) m.addedOn = U.today(); });
        M.UI.toast(m.paused ? `${m.name} paused. No reminders, nothing missed.` : `${m.name} resumed. Points start tomorrow.`);
        render();
      });
      li.querySelector('[data-edit]').addEventListener('click', () => editMed(m));
      confirmDelete(li.querySelector('[data-del]'), () => M.Store.update(s => { s.meds = s.meds.filter(x => x.id !== m.id); }));
      ul.appendChild(li);
    });
  }

  function timeInputs(times) {
    const box = $('mf-times');
    box.innerHTML = '';
    (times && times.length ? times : ['08:00']).forEach((t, i) => addTimeInput(t, i));
  }
  function addTimeInput(val) {
    const box = $('mf-times');
    if (box.children.length >= 4) return;
    const n = box.children.length + 1;
    const w = U.el('div', { class: 'time-input' });
    w.innerHTML = `<label class="sr-only" for="mf-time-${n}">Dose time ${n}</label><input type="time" id="mf-time-${n}" value="${val || '20:00'}" required>${n > 1 ? '<button class="btn btn-ghost btn-sm" type="button" aria-label="Remove time">Remove</button>' : ''}`;
    const rm = w.querySelector('button');
    if (rm) rm.addEventListener('click', () => w.remove());
    box.appendChild(w);
  }

  function editMed(m) {
    editingMed = m.id;
    $('mf-name').value = m.name; $('mf-dose').value = m.dose; $('mf-note').value = m.note || ''; $('mf-stock').value = m.stock == null ? '' : m.stock;
    timeInputs(m.times);
    $('mf-submit').textContent = 'Save changes'; $('mf-cancel').hidden = false; $('med-form-h').textContent = 'Edit medicine';
    $('med-form').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function resetMedForm() {
    editingMed = null; $('med-form').reset(); timeInputs();
    $('mf-submit').textContent = 'Add medicine'; $('mf-cancel').hidden = true; $('med-form-h').textContent = 'Add a medicine';
  }

  function render() { renderTasks(); renderMeds(); }

  M.Manage = {
    init() {
      $('tf-size').addEventListener('change', updateSizeHint);
      $('tf-cancel').addEventListener('click', resetTaskForm);
      $('task-form').addEventListener('submit', e => {
        e.preventDefault();
        const t = {
          title: $('tf-title').value.trim(), cat: $('tf-cat').value, size: $('tf-size').value,
          repeat: $('tf-repeat').value, time: $('tf-time').value, tiny: $('tf-tiny').value.trim(), timed: +$('tf-timed').value || 0
        };
        if (!t.title) return;
        if (t.repeat === 'once') t.date = U.today();
        M.Store.update(s => {
          if (editingTask) Object.assign(s.tasks.find(x => x.id === editingTask), t);
          else s.tasks.push(Object.assign({ id: U.uid('t'), createdOn: U.today() }, t));
        });
        M.UI.toast(editingTask ? 'Task updated' : 'Task added to today');
        if (!editingTask && M.Today.brain) M.Today.brain.emote('determined', { line: 'New task! Small and doable. I like it.', duration: 2400 });
        resetTaskForm(); render();
      });
      $('mf-add-time').addEventListener('click', () => addTimeInput());
      $('mf-cancel').addEventListener('click', resetMedForm);
      $('med-form').addEventListener('submit', e => {
        e.preventDefault();
        const times = [...$('mf-times').querySelectorAll('input')].map(i => i.value).filter(Boolean);
        const uniq = [...new Set(times)].sort();
        const stockRaw = $('mf-stock').value.trim();
        const m = { name: $('mf-name').value.trim(), dose: $('mf-dose').value.trim() || '1 dose', note: $('mf-note').value.trim(), times: uniq, stock: stockRaw === '' ? null : Math.max(0, Math.min(999, parseInt(stockRaw, 10) || 0)) };
        if (!m.name || !uniq.length) return;
        M.Store.update(s => {
          if (editingMed) {
            const cur = s.meds.find(x => x.id === editingMed);
            const changed = cur.times.join() !== uniq.join();
            Object.assign(cur, m);
            if (changed) cur.addedOn = U.today();       // schedule changes earn from tomorrow
          } else s.meds.push(Object.assign({ id: U.uid('m'), addedOn: U.today(), paused: false }, m));
        });
        M.UI.toast(editingMed ? 'Medicine updated' : 'Medicine added. Reminders start now, points start tomorrow.');
        if (!editingMed && M.Today.brain) M.Today.brain.emote('supportive', { context: { medication: true }, line: 'Added. I\'ll keep it calm and simple.', duration: 2400 });
        resetMedForm(); render();
      });
      timeInputs();
      const soon = U.batch(render, 'tasks');
      M.bus.on('store', soon);
      M.bus.on('plan', soon);
      render();
    }
  };
})(window.Momentum = window.Momentum || {});
