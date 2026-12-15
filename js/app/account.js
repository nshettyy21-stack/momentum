/* Plans (₹299 Basic / ₹399 Plus), caregiver access, avatar customization and settings. */
(function (M) {
  'use strict';
  const U = M.util, E = M.Economy;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);

  /* ---------------- plans ---------------- */
  function renderPlans() {
    const host = $('plan-cards');
    host.innerHTML = '';
    Object.values(E.PLANS).forEach(p => {
      const cur = S().plan.id === p.id;
      const card = U.el('div', { class: 'plan' + (cur ? ' current' : '') + (p.id === 'plus' ? ' plan-plus' : '') });
      card.innerHTML = `<div class="plan-head"><h3>${p.name}</h3>${cur ? '<span class="chip-soft">Your plan</span>' : ''}</div>
        <div class="plan-price"><span class="tnum">₹${p.price}</span><span class="muted">/month</span></div>
        <ul class="plan-perks">${p.perks.map(x => `<li>${U.esc(x)}</li>`).join('')}</ul>`;
      const btn = U.el('button', { class: 'btn ' + (cur ? 'btn-ghost' : 'btn-primary'), type: 'button' }, cur ? `Renews ${new Date(S().plan.renews).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : (p.price > E.plan.price ? `Upgrade to ${p.name}` : `Switch to ${p.name}`));
      btn.disabled = cur;
      btn.addEventListener('click', () => switchPlan(p));
      card.appendChild(btn);
      host.appendChild(card);
    });
    $('plan-badge').textContent = E.plan.name;
    $('plan-badge').classList.toggle('is-plus', E.plan.id === 'plus');
  }

  function switchPlan(p) {
    const node = U.el('div');
    const up = p.price > E.plan.price;
    node.innerHTML = `<p>${up ? 'Upgrade' : 'Switch'} to <b>${p.name}</b> for <b>₹${p.price}/month</b>, paid by UPI AutoPay. Cancel anytime.</p>
      ${!up && S().caregiver.consent ? '<p class="muted small">Caregiver access is a Plus feature and will be turned off.</p>' : ''}
      <p class="muted small">Prototype: no payment is taken.</p>`;
    const row = U.el('div', { class: 'row' });
    const yes = U.el('button', { class: 'btn btn-primary', type: 'button' }, up ? `Pay ₹${p.price} with UPI` : 'Confirm switch');
    const no = U.el('button', { class: 'btn btn-ghost', type: 'button' }, 'Not now');
    yes.addEventListener('click', () => {
      M.Store.update(s => { s.plan.id = p.id; s.plan.since = U.today(); if (!p.caregiver) s.caregiver.consent = false; });
      M.UI.closeSheet();
      M.UI.toast(`You're on ${p.name}`);
      M.bus.emit('plan', p);
      if (up && M.Today.brain) M.Today.brain.emote('excited', { line: 'PLUS?! 1.5x points! Let\'s gooo!', duration: 2800 });
    });
    no.addEventListener('click', () => M.UI.closeSheet());
    row.append(yes, no);
    node.appendChild(row);
    M.UI.sheet(`${up ? 'Upgrade' : 'Switch'} plan`, { node });
  }

  /* ---------------- caregiver ---------------- */
  function adherence(days) {
    let sched = 0, taken = 0;
    for (let i = 0; i < days; i++) {
      const d = S().log[U.daysAgo(i)];
      if (!d) continue;
      Object.values(d.doses).forEach(v => { sched++; if (v === 'taken') taken++; });
    }
    return { sched, taken, pct: sched ? Math.round(taken / sched * 100) : null };
  }

  function renderCaregiver() {
    const box = $('cg-body');
    const cg = S().caregiver;
    if (!E.plan.caregiver) {
      box.innerHTML = `<p class="muted">On Plus, a family member or caregiver can see your medicine log and get an alert when a dose is missed. You decide what they see, and you can remove them anytime.</p>`;
      const b = U.el('button', { class: 'btn btn-primary', type: 'button' }, 'See Plus');
      b.addEventListener('click', () => { location.hash = '#plans'; });
      box.appendChild(b);
      return;
    }
    if (!cg.consent) {
      box.innerHTML = `<form id="cg-form" class="stack">
        <div class="field"><label for="cg-name">Caregiver's name</label><input id="cg-name" type="text" maxlength="40" required></div>
        <div class="field"><label for="cg-phone">Their mobile number</label><input id="cg-phone" type="tel" inputmode="tel" placeholder="98765 43210" required></div>
        <label class="check-row"><input type="checkbox" id="cg-ok" required> I agree to share my medicine log and missed-dose alerts with this person.</label>
        <div class="row"><button class="btn btn-primary" type="submit">Invite caregiver</button><button class="btn btn-ghost" type="button" id="cg-preview0">Preview what they'd see</button></div></form>`;
      box.querySelector('#cg-preview0').addEventListener('click', () => M.Care.preview());
      box.querySelector('#cg-form').addEventListener('submit', e => {
        e.preventDefault();
        const phone = $('cg-phone').value.replace(/\D/g, '');
        if (phone.length < 10) { M.UI.toast('Enter a 10-digit mobile number'); return; }
        M.Store.update(s => { s.caregiver = { name: $('cg-name').value.trim(), phone, alerts: true, alertAfter: 2, consent: true }; });
        M.UI.toast(`Invite sent to ${S().caregiver.name} (simulated)`);
        renderCaregiver();
      });
      return;
    }
    const w = adherence(7);
    box.innerHTML = `<div class="cg-who"><div><b></b><div class="muted small">+91 ${U.esc(cg.phone.slice(-10, -5))} ${U.esc(cg.phone.slice(-5))}</div></div><span class="chip-soft">Connected</span></div>
      <div class="cg-stat"><span class="tnum">${w.pct == null ? '–' : w.pct + '%'}</span><span class="muted small">doses taken in the last 7 days (${w.taken}/${w.sched})</span></div>
      <div class="cg-confirm"><p class="small muted">Doses they confirm earn full points.</p><button class="btn btn-primary btn-sm" type="button" id="cg-link">💊 Send them a confirm link</button></div>
      <label class="pref"><span>Alert them when I mark a dose as missed</span><input type="checkbox" class="switch" id="cg-alerts" ${cg.alerts ? 'checked' : ''}></label>
      <label class="pref"><span>When to alert<small>Fewer alerts feel less like being watched</small></span><select id="cg-after"><option value="1">After 1 missed dose</option><option value="2">After 2 in a row</option><option value="3">After 3 in a row</option></select></label>
      <div class="row"><button class="btn btn-ghost btn-sm" type="button" id="cg-preview">Preview what they see</button><button class="btn btn-danger-ghost btn-sm" type="button" id="cg-remove">Remove caregiver</button></div>`;
    box.querySelector('b').textContent = cg.name;
    $('cg-alerts').addEventListener('change', e => M.Store.update(s => { s.caregiver.alerts = e.target.checked; }));
    $('cg-after').value = String(cg.alertAfter || 2);
    $('cg-after').addEventListener('change', e => M.Store.update(s => { s.caregiver.alertAfter = +e.target.value; }));
    $('cg-preview').addEventListener('click', () => M.Care.preview());
    $('cg-link').addEventListener('click', () => M.Ledger.shareCareLink());
    $('cg-remove').addEventListener('click', () => { M.Store.update(s => { s.caregiver = { name: '', phone: '', alerts: true, alertAfter: 2, consent: false }; }); renderCaregiver(); });
  }

  /* ---------------- avatar ---------------- */
  let avPrev = null;
  function renderAvatar() { if (avPrev) avPrev.render(); }
  
  /* ---------------- settings ---------------- */
  function initSettings(applyMotion, applyTheme) {
    const s = S().settings;
    const bind = (id, key, kind) => {
      const el = $(id);
      if (kind === 'check') el.checked = !!s[key]; else el.value = s[key];
      el.addEventListener(kind === 'range' ? 'input' : 'change', () => {
        const v = kind === 'check' ? el.checked : kind === 'range' ? parseFloat(el.value) : el.value;
        M.Store.update(st => { st.settings[key] = v; });
        if (key === 'motion') applyMotion();
        if (key === 'theme' || key === 'glass') applyTheme();
        if (key === 'textSize') M.Motion.applyTextSize();
        if (key === 'companion') M.Today.applyCompanion();
        if (key === 'sound' || key === 'volume') { M.Sound.play('boop'); M.bus.emit('sound'); }
      });
    };
    bind('p-companion', 'companion', 'check');
    bind('p-sound', 'sound', 'check');
    bind('p-volume', 'volume', 'range');
    bind('p-chat', 'chattiness');
    bind('p-sass', 'sass', 'check');
    bind('p-sugg', 'suggestions', 'check');
    bind('p-sleep', 'autoSleep', 'check');
    bind('p-reminders', 'reminders', 'check');
    bind('p-weekly', 'weeklyReport', 'check');
    bind('p-motion', 'motion');
    bind('p-theme', 'theme');
    bind('p-glass', 'glass', 'check');
    bind('p-text', 'textSize');
    $('btn-clear-sample').addEventListener('click', () => {
      M.Store.clearSample(); M.UI.toast('Example data cleared. Add your first task!');
      location.hash = '#tasks';
    });
    const conf = $('reset-confirm');
    $('btn-reset').addEventListener('click', () => { conf.hidden = false; });
    $('btn-reset-no').addEventListener('click', () => { conf.hidden = true; });
    $('btn-reset-yes').addEventListener('click', () => { M.Store.reset(); location.hash = '#today'; location.reload(); });
  }

  M.Account = {
    init(applyMotion, applyTheme) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 120 270');
      $('avatar-stage').appendChild(svg);
      avPrev = new M.Avatar(svg, { x: 60, y: 262, scale: 1 });
      renderPlans(); renderCaregiver(); renderAvatar();
      $('btn-open-wardrobe').addEventListener('click', () => { setTimeout(() => M.Room && M.Room.openDress('avatar'), 0); });
      M.bus.on('look', renderAvatar);
      initSettings(applyMotion, applyTheme);
      M.bus.on('plan', () => { renderPlans(); renderCaregiver(); });
      M.bus.on('store', () => { $('btn-clear-sample').hidden = !S().sample; });
      $('btn-clear-sample').hidden = !S().sample;
    },
    onShow() {
      renderCaregiver(); if (avPrev) avPrev.pose('wave', 1500);
      const s = M.Store.state, n = document.getElementById('profile-name'), pl = document.getElementById('profile-plan');
      if (n) n.textContent = (s.avatar && s.avatar.name) || 'Hello there';
      if (pl) pl.textContent = `${M.Economy.plan.name} plan · ${s.points.toLocaleString('en-IN')} points`;
    }
  };
})(window.Momentum = window.Momentum || {});
