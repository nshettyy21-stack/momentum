/* Installable app (PWA) and reminders.
   - Registers the service worker when served over http(s), so MOMENTUM installs to the home screen and works offline.
   - Reminders: at each task or dose time today, shows a notification (if allowed) or an in-app reminder.
     Medicine reminders stay neutral: name, dose and note only, no points or pressure.
   - Phone notifications when the app is closed: with an account, turning reminders on subscribes this
     device to Web Push. The momentum-push function (Supabase) sends dose and task reminders at their time.
     Same tags as the in-app reminders, so a phone never shows the same reminder twice. */
(function (M) {
  'use strict';
  const E = M.Economy;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  const web = /^https?:$/.test(location.protocol);
  let timers = [], deferred = null, reg = null;

  function canNotify() { return 'Notification' in window && web; }

  async function notify(title, body, tag) {
    if (M.Season) title = M.Season.title(title);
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

  /* ---------- Web Push (works when the app is closed) ---------- */
  let pushOn = false;
  const b64ToBytes = b => { const p = '='.repeat((4 - b.length % 4) % 4), r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const pushReady = () => web && 'PushManager' in window && 'serviceWorker' in navigator && M.Cloud && M.Cloud.ready && M.Cloud.user;
  async function syncPush() {
    try {
      if (!pushReady()) { pushOn = false; renderNote(); return; }
      const r = reg || await navigator.serviceWorker.ready;
      let sub = await r.pushManager.getSubscription();
      // reminders, or support replies (on unless turned off), both need this phone subscribed
      const want = (S().settings.reminders || S().settings.supportPush !== false) && Notification.permission === 'granted';
      const sb = M.Cloud.client;
      if (!want) {
        if (sub) { await sb.from('momentum_push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
        pushOn = false; renderNote(); return;
      }
      if (!sub) {
        const res = await fetch(M.Cloud.url + '/functions/v1/momentum-push?key');
        if (!res.ok) throw new Error('push not set up');
        const { publicKey } = await res.json();
        if (!publicKey) throw new Error('no key');
        sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
      }
      const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || 'Asia/Kolkata';
      const { error } = await sb.from('momentum_push_subs').upsert({ endpoint: sub.endpoint, user_id: M.Cloud.user.id, sub: sub.toJSON(), tz }, { onConflict: 'endpoint' });
      pushOn = !error;
    } catch (e) { pushOn = false; }
    renderNote();
  }

  function renderNote() {
    const n = $('notif-note');
    if (!S().settings.reminders) { n.hidden = true; return; }
    n.hidden = false;
    if (!canNotify()) n.textContent = 'Reminders show inside the app. Open MOMENTUM from a web address (or install it) to get phone notifications.';
    else if (Notification.permission === 'denied') n.textContent = 'Notifications are blocked in your browser settings, so reminders show inside the app.';
    else if (Notification.permission === 'granted' && pushOn) n.textContent = `Phone notifications are on, even when the app is closed. ${upcoming().length} reminder${upcoming().length === 1 ? '' : 's'} left for today.`;
    else if (Notification.permission === 'granted') n.textContent = `Notifications are on while the app is open. ${upcoming().length} reminder${upcoming().length === 1 ? '' : 's'} left for today.` + (M.Cloud && M.Cloud.ready && !M.Cloud.user ? ' Log in to get them when the app is closed too.' : /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? ' On iPhone, add MOMENTUM to your Home Screen to get them when it is closed.' : '');
    else n.textContent = 'Turn reminders off and on again to allow notifications.';
  }

  /** Ask to be notified about support replies (from the chat). Returns true when this phone will get them. */
  async function askSupportPush() {
    if (!canNotify()) return false;
    if (Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) { /* ignore */ } }
    if (Notification.permission !== 'granted') return false;
    M.Store.update(s => { s.settings.supportPush = true; });
    const t = $('p-supportpush'); if (t) t.checked = true;
    await syncPush();
    return pushOn;
  }

  M.PWA = {
    upcoming, schedule, notify, syncPush, askSupportPush, get pushOn() { return pushOn; },
    get canNotify() { return canNotify(); },
    init() {
      if (web && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(r => { reg = r; }).catch(() => {});
      window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('install-row').hidden = false; });
      window.addEventListener('appinstalled', () => { $('install-row').hidden = true; M.UI.toast('MOMENTUM is on your home screen'); });
      $('btn-install').addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('install-row').hidden = true; });
      $('p-reminders').addEventListener('change', async e => {
        if (e.target.checked && canNotify() && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (err) { /* ignore */ } }
        schedule(); renderNote(); syncPush();
      });
      const sp = $('p-supportpush');
      if (sp) {
        sp.checked = S().settings.supportPush !== false;
        sp.addEventListener('change', async e => {
          if (e.target.checked) { if (!(await askSupportPush())) { M.UI.toast('Allow notifications for MOMENTUM in your phone settings first.'); } }
          else { M.Store.update(s => { s.settings.supportPush = false; }); syncPush(); }
        });
      }
      // the service worker asks an open app to go somewhere (a tapped notification) or refresh the chat
      if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', ev => {
        const d = ev.data || {};
        if (d.type === 'open' && d.url) { const h = (d.url.split('#')[1] || ''); if (h) location.hash = '#' + h; }
        if (d.type === 'support-reply' && M.Support) M.Support.refresh();
      });
      M.bus.on('store', () => { schedule(); });
      // re-plan just after midnight and whenever the app comes back to the front
      document.addEventListener('visibilitychange', () => { if (!document.hidden) { schedule(); renderNote(); } });
      setInterval(schedule, 30 * 60000);
      schedule(); renderNote();
      setTimeout(syncPush, 1500);
    }
  };
})(window.Momentum = window.Momentum || {});
