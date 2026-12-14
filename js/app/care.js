/* Caregiver support (Plus): missed-dose alerts after N misses in a row, and a preview of exactly
   what the caregiver sees. They see the medicine log only: never tasks, points, rewards or MOMO chats. */
(function (M) {
  'use strict';
  const U = M.util;
  const S = () => M.Store.state;

  /** Doses of one medicine marked "forgot" in a row, most recent first, across the last 3 days. */
  function missStreak(medId) {
    const seq = [];
    for (let i = 2; i >= 0; i--) {
      const log = S().log[U.daysAgo(i)];
      if (!log) continue;
      Object.keys(log.doses).filter(k => k.split('@')[0] === medId).sort().forEach(k => seq.push(log.doses[k]));
    }
    let n = 0;
    for (let i = seq.length - 1; i >= 0; i--) { if (seq[i] === 'skipped:forgot') n++; else break; }
    return n;
  }

  /** Called after a dose is marked as forgotten. Returns the alert text if one was sent. */
  function onMissed(med) {
    const cg = S().caregiver;
    if (!M.Economy.plan.caregiver || !cg.consent || !cg.alerts || !cg.name) return null;
    const n = missStreak(med.id), need = cg.alertAfter || 2;
    if (n < need) return null;
    const msg = need === 1 ? `Missed-dose alert sent to ${cg.name} (simulated)` : `${cg.name} was told about ${n} missed doses of ${med.name} in a row (simulated)`;
    M.UI.toast(msg);
    return msg;
  }

  function preview() {
    const cg = S().caregiver, who = cg.name || 'Your caregiver';
    const days = [];
    for (let i = 6; i >= 0; i--) days.push(U.daysAgo(i));
    const node = U.el('div', { class: 'cg-preview' });
    const rows = S().meds.filter(m => !m.paused).map(m => {
      const cells = days.map(k => {
        const log = S().log[k] || { doses: {} };
        const vals = m.times.map(t => log.doses[m.id + '@' + t]);
        const taken = vals.filter(v => v === 'taken').length, forgot = vals.filter(v => v === 'skipped:forgot').length, adv = vals.filter(v => (v || '').startsWith('skipped:') && v !== 'skipped:forgot').length;
        const cls = forgot ? 'miss' : taken === m.times.length ? 'ok' : adv ? 'adv' : taken ? 'part' : 'none';
        const label = { miss: 'missed', ok: 'all taken', adv: 'skipped on advice', part: 'some taken', none: 'not logged' }[cls];
        return `<span class="cgp-c ${cls}" title="${k}: ${label}"><span class="sr-only">${k}: ${label}</span></span>`;
      }).join('');
      return `<div class="cgp-row"><div><b>${U.esc(m.name)}</b><span class="muted small">${m.times.join(', ')}</span></div><div class="cgp-cells">${cells}</div></div>`;
    }).join('') || '<p class="muted">No medicines on the schedule yet.</p>';
    node.innerHTML = `<p class="muted">This is the only thing ${U.esc(who)} sees. Your tasks, points, rewards and chats with MOMO stay private.</p>
      <div class="cgp-days">${days.map(k => `<span>${new Date(k + 'T12:00').toLocaleDateString('en-IN', { weekday: 'narrow' })}</span>`).join('')}</div>
      ${rows}
      <p class="cgp-legend"><span class="cgp-c ok"></span> all taken <span class="cgp-c part"></span> some <span class="cgp-c miss"></span> missed <span class="cgp-c adv"></span> skipped on doctor's advice <span class="cgp-c none"></span> not logged</p>
      <p class="muted small">Alerts: ${cg.alerts ? `after ${cg.alertAfter === 1 ? 'a missed dose' : (cg.alertAfter || 2) + ' missed doses of the same medicine in a row'}` : 'off'}. Alerts are a gentle check-in, never a punishment.</p>`;
    M.UI.sheet(`What ${who} sees`, { node });
  }

  M.Care = { missStreak, onMissed, preview };
})(window.Momentum = window.Momentum || {});
