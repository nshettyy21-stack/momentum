/* Quick actions, the closest a web app gets to a home-screen widget:
   - "✓ Taken" on a dose reminder notification logs that dose (#quick=dose:<med@time>)
   - home-screen icon shortcuts (long-press the MOMENTUM icon): "Log a dose" (#quick=doses)
   - refill reminders open "I got more" (#refill=<med>), the weekly report opens your week (#week)
   - the app icon shows how many doses and tasks are still left today (where the phone supports it) */
(function (M) {
  'use strict';
  const U = M.util, E = M.Economy;
  const S = () => M.Store.state;

  const done = (kind, key) => M.Today.status(kind, key);
  function clearHash() { try { history.replaceState(null, '', location.pathname + location.search + '#today'); } catch (e) { location.hash = '#today'; } }

  function logDose(key) {
    const d = E.dosesForToday().find(x => x.key === key);
    if (!d) return M.UI.toast('That dose isn\'t on today\'s schedule any more.');
    if (done('dose', key)) return M.UI.toast(`${d.med.name} (${d.time}) is already logged ✓`);
    M.Today.takeDose(key);
    M.UI.toast(`✓ Logged: ${d.med.name} (${d.time})`);
  }

  /** "Log a dose": today's doses that aren't logged yet, one tap each. */
  function doseSheet() {
    const open = E.dosesForToday().filter(d => !done('dose', d.key));
    if (!open.length) return M.UI.toast(E.dosesForToday().length ? 'All of today\'s doses are logged ✓' : 'No medicines scheduled today.');
    M.UI.sheet('Log a dose', {
      text: 'Tap the one you just took.',
      options: open.map(d => ({ title: `${d.med.name} · ${d.time}`, desc: d.med.dose || '', onPick: () => logDose(d.key) })).concat([{ title: 'Not now' }])
    });
  }

  function handle() {
    const h = decodeURIComponent(location.hash || '');
    let m;
    if ((m = /^#quick=dose:(.+)$/.exec(h))) { clearHash(); setTimeout(() => logDose(m[1]), 300); return true; }
    if (/^#quick=doses$/.test(h)) { clearHash(); setTimeout(doseSheet, 300); return true; }
    if ((m = /^#refill=(.+)$/.exec(h))) {
      clearHash();
      const med = S().meds.find(x => x.id === m[1]);
      setTimeout(() => med ? M.Habits.refillSheet(med) : M.UI.toast('That medicine isn\'t in your list any more.'), 300);
      return true;
    }
    if (/^#week$/.test(h)) { clearHash(); setTimeout(() => M.Week.open(), 300); return true; }
    return false;
  }

  /** The number on the app icon: doses and tasks still to do today. */
  function badge() {
    if (!('setAppBadge' in navigator)) return;
    const rest = M.Week && M.Week.isRestDay();
    const left = E.dosesForToday().filter(d => !done('dose', d.key)).length + (rest ? 0 : E.tasksForToday().filter(t => done('task', t.id) !== 'done').length);
    try { (left ? navigator.setAppBadge(left) : navigator.clearAppBadge()).catch(() => {}); } catch (e) { /* not supported */ }
  }

  M.Quick = {
    handle, logDose, doseSheet, badge,
    init() {
      window.addEventListener('hashchange', handle);
      // after the app has drawn and the account has loaded
      setTimeout(handle, 600);
      M.bus.on('store', U.batch(badge));
      badge();
    }
  };
})(window.Momentum = window.Momentum || {});
