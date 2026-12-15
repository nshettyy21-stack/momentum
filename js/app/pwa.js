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
      if (!pushReady()) { pushOn = false; renderNote(); renderBox(); return; }
      const r = reg || await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('no sw')), 3000))]);
      let sub = await r.pushManager.getSubscription();
      // reminders, or support replies (on unless turned off), both need this phone subscribed
      const want = (S().settings.reminders || S().settings.supportPush !== false) && Notification.permission === 'granted';
      const sb = M.Cloud.client;
      if (!want) {
        if (sub) { await sb.from('momentum_push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
        pushOn = false; renderNote(); renderBox(); return;
      }
      const res = await fetch(M.Cloud.url + '/functions/v1/momentum-push?key');
      if (!res.ok) throw new Error('push not set up');
      const { publicKey } = await res.json();
      if (!publicKey) throw new Error('no key');
      const key = b64ToBytes(publicKey);
      // a subscription made with an older server key can never receive anything: make a new one
      if (sub && sub.options && sub.options.applicationServerKey) {
        const had = new Uint8Array(sub.options.applicationServerKey);
        if (had.length !== key.length || had.some((x, i) => x !== key[i])) { try { await sub.unsubscribe(); } catch (e) { /* ignore */ } sub = null; }
      }
      if (!sub) sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || 'Asia/Kolkata';
      // claim the phone for whoever is signed in now (it may have been connected under another account before)
      let { error } = await sb.rpc('momentum_claim_phone', { p_endpoint: sub.endpoint, p_sub: sub.toJSON(), p_tz: tz });
      if (error) ({ error } = await sb.from('momentum_push_subs').upsert({ endpoint: sub.endpoint, user_id: M.Cloud.user.id, sub: sub.toJSON(), tz }, { onConflict: 'endpoint' }));
      pushOn = !error; pushErr = error ? error.message : '';
    } catch (e) { pushOn = false; pushErr = e && e.message || 'failed'; }
    renderNote(); renderBox();
  }

  /** Logging out: this phone stops getting that person's notifications. */
  async function forgetPhone() {
    try {
      if (web && 'serviceWorker' in navigator && 'PushManager' in window) {
        const r = reg || await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('no sw')), 3000))]);
        const sub = r && await r.pushManager.getSubscription();
        if (sub) {
          if (M.Cloud && M.Cloud.client && M.Cloud.user) { try { await M.Cloud.client.from('momentum_push_subs').delete().eq('endpoint', sub.endpoint); } catch (e) { /* ignore */ } }
          await sub.unsubscribe();
        }
      }
    } catch (e) { /* ignore */ }
    pushOn = false; renderNote(); renderBox();
  }

  /* ---------- Settings → "Notifications on this phone": plain status, Allow, and a test ---------- */
  let pushErr = '';
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
  const installedIOS = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
  function renderBox(msg) {
    const box = $('notif-box'); if (!box) return;
    const dot = $('notif-dot'), text = $('notif-text'), allow = $('notif-allow'), test = $('notif-test'), res = $('notif-result');
    let state = 'idle', t = '', a = '', showTest = false;
    if (isIOS() && !installedIOS()) { t = 'On iPhone, notifications only work from the Home Screen app: tap Share → Add to Home Screen, open MOMENTUM from there, then come back here.'; }
    else if (!canNotify()) { t = 'This browser can\'t show notifications. Open MOMENTUM in Chrome or Safari (or install it).'; }
    else if (Notification.permission === 'denied') { state = 'off'; t = 'Blocked. Allow notifications for MOMENTUM in your phone\'s settings (Settings → Notifications, or the site settings in your browser), then come back.'; }
    else if (Notification.permission !== 'granted') { state = 'wait'; t = 'Not allowed yet. Allow them to get reminders and support replies.'; a = 'Allow notifications'; }
    else if (pushOn) { state = 'on'; t = 'On. Reminders and support replies reach this phone, even when it\'s locked.'; showTest = true; }
    else if (!(M.Cloud && M.Cloud.ready && M.Cloud.user)) { state = 'wait'; t = 'Allowed while the app is open. Log in to also get them when it\'s closed.'; showTest = true; }
    else { state = 'wait'; t = pushErr === 'push not set up' || pushErr === 'no key' ? 'Allowed, but MOMENTUM\'s notification service isn\'t switched on yet, so they only work while the app is open.' : 'Allowed, but this phone isn\'t connected yet for when the app is closed.'; a = 'Connect this phone'; showTest = true; }
    dot.className = 'notif-dot ' + state; text.textContent = t;
    allow.hidden = !a; if (a) allow.textContent = a;
    test.hidden = !showTest;
    if (msg !== undefined) { res.hidden = !msg; res.textContent = msg || ''; }
  }
  async function allowNotifications() {
    if (canNotify() && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) { /* ignore */ } }
    if (Notification.permission !== 'granted') { renderBox('Notifications weren\'t allowed.'); return; }
    M.Store.update(s => { s.settings.supportPush = s.settings.supportPush !== false; });
    renderBox('Connecting this phone…');
    await syncPush();
    renderBox(pushOn ? '✓ Done. This phone will get notifications.' : M.Cloud && M.Cloud.user ? 'Allowed. Phone notifications need MOMENTUM\'s notification service; until then they show while the app is open.' : '✓ Allowed.');
  }
  async function sendTest() {
    renderBox('Sending…');
    let local = false;
    const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
    try { const r = reg || await within(navigator.serviceWorker.ready, 3000); await within(r.showNotification('🔔 MOMENTUM', { body: 'This is how MOMENTUM notifications look on this phone.', tag: 'local-test', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }), 4000); local = true; } catch (e) { local = false; }
    if (!(pushOn && M.Cloud && M.Cloud.user && M.Cloud.client && M.Cloud.client.functions)) {
      renderBox(local ? '✓ A test notification was shown. (When the app is closed you\'ll only get them once this phone is connected.)' : 'Couldn\'t show a notification on this phone.');
      return;
    }
    try {
      const { data, error } = await M.Cloud.client.functions.invoke('momentum-push', { body: { kind: 'test' } });
      if (error) throw error;
      renderBox(data && data.sent ? `✓ Sent from the server to ${data.sent} phone${data.sent === 1 ? '' : 's'}. Lock your phone: it should arrive in a few seconds.` : 'The server found no connected phone. Tap "Connect this phone" and try again.');
      if (data && !data.sent) { pushOn = false; renderBox(); }
    } catch (e) {
      renderBox((local ? '✓ Shown on this phone, but ' : '') + 'the server couldn\'t send it. MOMENTUM\'s notification service may not be switched on yet.');
    }
  }

  function renderNote() {
    const n = $('notif-note');
    if (!S().settings.reminders) { n.hidden = true; return; }
    n.hidden = false;
    // the "Notifications on this phone" box above explains permission and connection; this line just counts
    const left = upcoming().length, txt = `${left} reminder${left === 1 ? '' : 's'} left for today.`;
    if ($('notif-box')) { n.textContent = txt; n.hidden = !left; return; }
    if (!canNotify()) n.textContent = 'Reminders show inside the app. Open MOMENTUM from a web address (or install it) to get phone notifications.';
    else if (Notification.permission === 'denied') n.textContent = 'Notifications are blocked in your browser settings, so reminders show inside the app.';
    else n.textContent = (Notification.permission === 'granted' && pushOn ? 'Phone notifications are on, even when the app is closed. ' : 'Reminders show inside the app. ') + txt;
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
    upcoming, schedule, notify, syncPush, forgetPhone, askSupportPush, allowNotifications, sendTest, renderBox, get pushOn() { return pushOn; },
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
      if ($('notif-allow')) { $('notif-allow').addEventListener('click', allowNotifications); $('notif-test').addEventListener('click', sendTest); }
      document.addEventListener('visibilitychange', () => { if (!document.hidden) renderBox(); });
      M.bus.on('view', v => { if (v === 'account') renderBox(); });
      renderBox();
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
        if (d.type === 'support-reply' && M.Support) {
          // the chat is already open in front of them: no need for the notification too
          const id = (String(d.tag || '').match(/^support-(.+)$/) || [])[1];
          if (id && !document.hidden && String(M.Support.openId) === id && reg && reg.getNotifications) reg.getNotifications({ tag: d.tag }).then(ns => ns.forEach(n => n.close())).catch(() => {});
          M.Support.refresh();
        }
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
