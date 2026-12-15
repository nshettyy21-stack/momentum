/* Cloud accounts: Supabase sign-up / log-in and one row of app data per user, read and edited
   by the MOMENTUM admin console. Works offline: changes sync when the connection is back.
   Admin edits bump admin_rev on the row; the app adopts the cloud copy whenever admin_rev is
   newer than the one it last applied, so an admin change is never overwritten by the phone. */
(function (M) {
  'use strict';
  const SB_URL = 'https://jjekohxdlpojvkmxbzcn.supabase.co', SB_KEY = 'sb_publishable_t8LA6oC_XRIGLFz8Wcvq_g_MIrzYfKA';
  const TABLE = 'momentum_users';
  let sb = null, user = null, timer = null, busy = false;
  try { if (window.supabase && /^https?:$/.test(location.protocol)) sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, storageKey: 'momentum.auth' } }); } catch (e) { sb = null; }

  const S = () => M.Store.state;
  const dayOf = s => (s.log && s.log[M.util.today()]) || {};
  const count = (o, v) => Object.values(o || {}).filter(x => x === v).length;

  function row() {
    const s = S();
    return {
      id: user.id, email: user.email, name: (s.avatar && s.avatar.name) || (user.user_metadata || {}).name || '',
      goals: s.goals || [], plan: (s.plan || {}).id || 'basic', points: s.points | 0, lifetime: s.lifetime | 0,
      tasks_count: (s.tasks || []).length, meds_count: (s.meds || []).length,
      done_today: count(dayOf(s).tasks, 'done'), doses_today: count(dayOf(s).doses, 'taken'),
      avatar: s.avatar || {}, data: s, updated_at: new Date().toISOString(), last_seen: new Date().toISOString()
    };
  }

  /** Take the cloud copy if an admin changed it since we last looked. Returns true when it did. */
  async function pullAdminEdits() {
    const { data, error } = await sb.from(TABLE).select('*').eq('id', user.id).maybeSingle();
    if (error || !data) return false;
    const rev = data.admin_rev | 0;
    if (rev > (S().adminRev | 0) && data.data) {
      M.Store.replace(Object.assign({}, data.data, { adminRev: rev, onboarded: true }));
      M.UI.toast('Your account was updated by MOMENTUM support.');
      setTimeout(() => location.reload(), 1200);
      return true;
    }
    return false;
  }

  const C = M.Cloud = {
    get ready() { return !!sb; },
    get client() { return sb; },
    url: SB_URL,
    get user() { return user; },
    async init() {
      if (!sb) return null;
      try { const { data } = await sb.auth.getSession(); user = data.session ? data.session.user : null; } catch (e) { user = null; }
      sb.auth.onAuthStateChange((_e, s) => { const was = user; user = s ? s.user : null; renderAccount(); if (!!was !== !!user || (was && user && was.id !== user.id)) setTimeout(() => M.bus.emit('auth', user), 0); if (!was && user && M.PWA) M.PWA.syncPush(); if (M.Support && !!was !== !!user) M.Support.refresh(); if (!was && user && M.Ledger) setTimeout(() => M.Ledger.flush().then(() => M.Ledger.sync()), 800); });
      renderAccount();
      if (user) { try { if (!(await pullAdminEdits())) { await C.pushNow(); if (M.Ledger) { await M.Ledger.flush(); await M.Ledger.sync(); } } } catch (e) { /* offline */ } }
      M.bus.emit('auth', user);
      return user;
    },
    async signUp(email, password, name) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name } } });
      if (error) throw error;
      if (!data.session) throw new Error('Check your inbox to confirm your email, then log in.');
      user = data.user; return user;
    },
    async logIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      user = data.user; return user;
    },
    /** The saved app data for this account, or null for a new account. */
    async load() {
      const { data, error } = await sb.from(TABLE).select('*').eq('id', user.id).maybeSingle();
      if (error) throw error;
      return data && data.data ? Object.assign({}, data.data, { adminRev: data.admin_rev | 0 }) : null;
    },
    async push() {
      if (!sb || !user || busy) return;
      clearTimeout(timer); busy = true;
      try {
        if (await pullAdminEdits()) return;
        const { error } = await sb.from(TABLE).upsert(row());
        if (error) console.warn('MOMENTUM sync:', error.message);
      } catch (e) { /* offline: the next change retries */ } finally { busy = false; }
    },
    /** Save now and wait for it (verified points need the latest tasks and medicines on the server). */
    async pushNow() {
      if (!sb || !user) return;
      for (let i = 0; busy && i < 50; i++) await new Promise(r => setTimeout(r, 100));
      clearTimeout(timer); busy = true;
      try { if (await pullAdminEdits()) return; await sb.from(TABLE).upsert(row()); } catch (e) { /* offline */ } finally { busy = false; }
    },
    schedule() { if (!sb || !user) return; clearTimeout(timer); timer = setTimeout(C.push, 1500); },
    async logOut() { if (sb) { try { await C.push(); if (M.PWA && M.PWA.forgetPhone) await M.PWA.forgetPhone(); await sb.auth.signOut(); } catch (e) { /* ignore */ } } user = null; renderAccount(); },
    async deleteMine() {
      if (sb && user) {
        try { // proof photos and the points record (records of paid rewards stay, see Privacy)
          const { data } = await sb.from('momentum_points').select('proof').eq('user_id', user.id);
          const paths = (data || []).map(r => r.proof).filter(Boolean);
          if (paths.length) await sb.storage.from('momentum-proof').remove(paths);
          // support chat screenshots too
          try { const sh = await sb.from('momentum_ticket_msgs').select('attachment').eq('user_id', user.id).not('attachment', 'is', null); const sp = (sh.data || []).map(r => r.attachment).filter(Boolean); if (sp.length) await sb.storage.from('momentum-support').remove(sp); } catch (e) { /* ignore */ }
          await sb.rpc('momentum_forget_me');
        } catch (e) { /* ignore */ }
        try { await sb.from('momentum_push_subs').delete().eq('user_id', user.id); } catch (e) { /* ignore */ } try { await sb.from(TABLE).delete().eq('id', user.id); } catch (e) { /* ignore */ } }
      if (sb) { try { await sb.auth.signOut(); } catch (e) { /* ignore */ } }
      user = null;
    },
    row
  };

  function renderAccount() {
    const el = document.getElementById('acct-body'); if (!el) return;
    if (!sb) { el.innerHTML = '<p class="muted">Accounts need the online app. Your data is saved on this device.</p>'; return; }
    if (!user) {
      el.innerHTML = '<p class="muted">Not signed in. Your data is only on this device.</p><button class="btn btn-primary" type="button" id="acct-login">Sign up or log in</button>';
      el.querySelector('#acct-login').addEventListener('click', () => M.Onboarding.openAccount());
      return;
    }
    el.innerHTML = `<p><b></b><br><span class="muted small">Signed in. Your progress is backed up and syncs across devices.</span></p>
      <div class="row"><button class="btn btn-ghost" type="button" id="acct-out">Log out</button><button class="btn btn-danger-ghost" type="button" id="acct-del">Delete my account data</button></div>`;
    el.querySelector('b').textContent = user.email;
    el.querySelector('#acct-out').addEventListener('click', async () => { await C.logOut(); M.Store.reset(); location.hash = '#today'; location.reload(); });
    el.querySelector('#acct-del').addEventListener('click', () => M.UI.sheet('Delete your account data?', {
      text: 'This removes your tasks, medicines, points and history from MOMENTUM\'s servers and this device. It can\'t be undone.',
      options: [{ title: 'Delete everything', desc: 'Remove my data now.', onPick: async () => { await C.deleteMine(); M.Store.reset(); location.reload(); } }, { title: 'Keep my account', onPick: () => {} }]
    }));
  }

  /* Seasonal event (Christmas etc.), set in the admin console */
  async function loadSeason() {
    if (!sb) return;
    try { const { data, error } = await sb.from('momentum_settings').select('*').eq('id', 1).maybeSingle(); if (!error && M.Season) M.Season.set(data); if (!error && data && data.payout_pct && M.Economy) { M.Economy.payoutPct = data.payout_pct; M.bus.emit('plan'); } } catch (e) { /* offline: keep the cached setting */ }
  }

  /* Announcements sent from the admin console: a banner on Today, dismissible. */
  let notes = [];
  async function loadAnnouncements() {
    if (!sb) return;
    try {
      const { data, error } = await sb.from('momentum_announcements').select('*').eq('active', true).order('at', { ascending: false }).limit(5);
      if (error || !data) return;
      notes = data; renderAnnouncements();
    } catch (e) { /* offline */ }
  }
  function renderAnnouncements() {
    const host = document.getElementById('announce'); if (!host) return;
    const plan = (S().plan || {}).id || 'basic', gone = S().dismissed || [];
    const n = notes.find(a => !gone.includes(a.id) && (!a.audience || a.audience === 'all' || a.audience === plan));
    host.innerHTML = '';
    if (!n) return;
    const el = M.util.el('div', { class: 'announce', role: 'status' });
    el.innerHTML = '<span aria-hidden="true">📣</span><div><b></b><p></p></div><button class="btn btn-ghost btn-sm" type="button">Got it</button>';
    el.querySelector('b').textContent = n.title || 'News from MOMENTUM';
    el.querySelector('p').textContent = n.body || '';
    el.querySelector('button').addEventListener('click', () => { M.Store.update(s => { s.dismissed = (s.dismissed || []).concat(n.id).slice(-50); }); renderAnnouncements(); });
    host.appendChild(el);
  }
  C.loadAnnouncements = loadAnnouncements;
  setTimeout(loadAnnouncements, 600);
  setTimeout(loadSeason, 300);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadSeason(); });
  M.bus.on('plan', renderAnnouncements);

  M.bus.on('store', () => C.schedule());
  M.bus.on('points', () => C.schedule());
  document.addEventListener('visibilitychange', () => { if (!sb || !user) return; if (document.hidden) C.push(); else pullAdminEdits().catch(() => {}); });
  window.addEventListener('online', () => C.push());
})(window.Momentum = window.Momentum || {});
