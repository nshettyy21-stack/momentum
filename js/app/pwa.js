/* Installable app (PWA) and reminders.
   - Registers the service worker when served over http(s), so MOMENTUM installs to the home screen and works offline.
   - Reminders: at each task or dose time today, shows a notification (if allowed) or an in-app reminder.
     Medicine reminders stay neutral: name, dose and note only, no points or pressure.
   Prototype limit: reminders fire while the app is open or installed and running. Reminders when the app is
   fully closed need a push server, which a real launch would add. */
(function (M) {
  'use strict';
  const E = M.Economy;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  const web = /^https?:$/.test(location.protocol);
  let timers = [], deferred = null, reg = null;

  function canNotify() { return 'Notification' in window && web; }

  async function notify(title, body, tag) {
    if (canNotify() && Notification.permission === 'granted') {
      try {
        if (reg && reg.showNotification) { await reg.showNotification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }); return; }
        new Notification(title, { body, tag, icon: 'icons/icon-192.png' }); return;
      } catch (e) { /* fall back to in-app */ }
    }
    M.UI.toast(`${title}: ${body}`);
    if (M.Sound) M.Sound.play('ding');
  }

  /** Today's reminders that are still ahead of us. */
  function upcoming() {
    const now = new Date(), out = [];
    const at = hm => { const [h, m] = hm.split(':').map(Number); const d = new Date(now); d.setHours(h, m, 0, 0); return d - now; };
    const day = M.Store.day();
    E.dosesForToday().forEach(d => {
      const ms = at(d.time);
      if (ms > 0 && !day.doses[d.key]) out.push({ ms, tag: 'dose-' + d.key, title: `${d.med.name} · ${d.time}`, body: [d.med.dose, d.med.note].filter(Boolean).join(', ') || 'Scheduled dose' });
    });
    const rest = M.Week && M.Week.isRestDay();
    if (!rest) E.tasksForToday().forEach(t => {
      if (!t.time) return;
      const ms = at(t.time);
      if (ms > 0 && !day.tasks[t.id]) out.push({ ms, tag: 'task-' + t.id, title: t.title, body: t.tiny ? `Too much right now? ${t.tiny}.` : 'One small step is enough.' });
    });
    return out;
  }

  function schedule() {
    timers.forEach(clearTimeout); timers = [];
    if (!S().settings.reminders) return;
    upcoming().forEach(r => timers.push(setTimeout(() => {
      const day = M.Store.day(), key = r.tag.replace(/^(dose|task)-/, '');
      if (r.tag.startsWith('dose-') ? day.doses[key] : day.tasks[key]) return; // already done
      notify(r.title, r.body, r.tag);
    }, Math.min(r.ms, 2147483000))));
  }

  function renderNote() {
    const n = $('notif-note');
    if (!S().settings.reminders) { n.hidden = true; return; }
    n.hidden = false;
    if (!canNotify()) n.textContent = 'Reminders show inside the app. Open MOMENTUM from a web address (or install it) to get phone notifications.';
    else if (Notification.permission === 'denied') n.textContent = 'Notifications are blocked in your browser settings, so reminders show inside the app.';
    else if (Notification.permission === 'granted') n.textContent = `Notifications are on. ${upcoming().length} reminder${upcoming().length === 1 ? '' : 's'} left for today.`;
    else n.textContent = 'Turn reminders off and on again to allow notifications.';
  }

  M.PWA = {
    upcoming, schedule, notify,
    init() {
      if (web && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(r => { reg = r; }).catch(() => {});
      window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('install-row').hidden = false; });
      window.addEventListener('appinstalled', () => { $('install-row').hidden = true; M.UI.toast('MOMENTUM is on your home screen'); });
      $('btn-install').addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('install-row').hidden = true; });
      $('p-reminders').addEventListener('change', async e => {
        if (e.target.checked && canNotify() && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (err) { /* ignore */ } }
        schedule(); renderNote();
      });
      M.bus.on('store', () => { schedule(); });
      // re-plan just after midnight and whenever the app comes back to the front
      document.addEventListener('visibilitychange', () => { if (!document.hidden) { schedule(); renderNote(); } });
      setInterval(schedule, 30 * 60000);
      schedule(); renderNote();
    }
  };
})(window.Momentum = window.Momentum || {});
