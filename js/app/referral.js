/* Invite friends: everyone with an account gets a code. A friend who joins with it (a link with
   ?ref=CODE, or typing it in their first 14 days) and is active on 5 days earns the inviter 500 points
   and themselves 200. The server checks and pays it (momentum_referral / momentum_use_referral). */
(function (M) {
  'use strict';
  const U = M.util;
  const $ = id => document.getElementById(id);
  const KEY = 'momentum.refCode';
  let info = null, loadedAt = 0, loading = null;

  const sb = () => M.Cloud && M.Cloud.client;
  const signedIn = () => !!(M.Cloud && M.Cloud.user);
  const pending = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const setPending = c => { try { if (c) localStorage.setItem(KEY, c); else localStorage.removeItem(KEY); } catch (e) { /* private mode */ } };
  const link = code => location.origin + location.pathname.replace(/index\.html$/, '') + '?ref=' + encodeURIComponent(code);

  /** A friend's link: remember the code until they have an account, then use it. */
  function readLink() {
    const m = /[?&]ref=([A-Za-z0-9]{4,16})/.exec(location.search) || /#ref=([A-Za-z0-9]{4,16})/.exec(location.hash);
    if (!m) return;
    setPending(m[1].toUpperCase());
    try { const u = new URL(location.href); u.searchParams.delete('ref'); history.replaceState(null, '', u.pathname + u.search + (/^#ref=/.test(location.hash) ? '#today' : location.hash)); } catch (e) { /* fine */ }
    if (!signedIn()) setTimeout(() => M.UI.toast('🎁 Friend code saved. Create your free account and you both get bonus points.'), 1500);
  }

  async function use(code, quiet) {
    if (!signedIn()) return { ok: false, reason: 'login' };
    try {
      const { data, error } = await sb().rpc('momentum_use_referral', { p_code: code });
      if (error) throw error;
      if (data && data.ok) {
        setPending('');
        if (M.Ledger) M.Ledger.adopt(data);
        M.UI.toast('🎁 Friend code added! You both get your bonus once you\'ve been active on 5 days.');
      } else {
        // a definite "no" (used already, own code, too late): forget it, so we don't ask again
        if (data && data.reason) setPending('');
        if (!quiet || (data && !/already used/.test(data.reason || ''))) M.UI.toast((data && data.reason) || 'Couldn\'t add that code.');
      }
      await load(true);
      return data || {};
    } catch (e) { if (!quiet) M.UI.toast('You seem to be offline. Try again when you are connected.'); return { ok: false }; }
  }

  async function load(force) {
    if (!signedIn() || !sb()) { info = null; render(); return null; }
    if (!force && info && Date.now() - loadedAt < 30000) return info;
    if (loading) return loading;
    loading = (async () => {
      try {
        const { data, error } = await sb().rpc('momentum_referral');
        if (error) throw error;
        info = data; loadedAt = Date.now();
        if (data && data.paid_now > 0) {
          M.Sound.play('yay');
          M.UI.toast(`🎁 +500 points: a friend you invited is now active. Thank you for sharing!`);
          if (M.Ledger) M.Ledger.adopt(data);
        }
      } catch (e) { info = info || { unavailable: true }; }
      loading = null; render(); return info;
    })();
    return loading;
  }

  async function share() {
    if (!info || !info.code) return;
    const url = link(info.code);
    const text = `I use MOMENTUM to stay on top of my routine and medicines, and I earn cashback for it. Join with my code ${info.code} and we both get bonus points:`;
    try { if (navigator.share) { await navigator.share({ title: 'Join me on MOMENTUM', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(`${text} ${url}`); M.UI.toast('Invite link copied. Paste it into WhatsApp or anywhere.'); }
    catch (e) { M.UI.sheet('Your invite link', { text: `${text} ${url}` }); }
  }

  function render() {
    const body = $('invite-body'); if (!body) return;
    if (!signedIn()) {
      body.innerHTML = `<button class="btn btn-ghost btn-sm" type="button" id="invite-login">Log in to get your code</button>${pending() ? `<p class="small invite-note">🎁 Friend code <b>${U.esc(pending())}</b> saved. It's added when you create your account.</p>` : ''}`;
      $('invite-login').addEventListener('click', () => M.Onboarding.openAccount());
      return;
    }
    if (!info) { body.innerHTML = '<p class="muted small">Loading your code…</p>'; return; }
    if (info.unavailable || !info.code) { body.innerHTML = '<p class="muted small">Invites are being set up. Check back soon.</p>'; return; }
    const waiting = Math.max(0, (info.joined | 0) - (info.rewarded | 0));
    body.innerHTML = `<div class="invite-code"><span class="small muted">Your code</span><b class="mono" id="invite-code"></b></div>
      <div class="row invite-actions"><button class="btn btn-primary" type="button" id="invite-share">📤 Share invite</button></div>
      <p class="small invite-stats"><b class="tnum">${info.joined | 0}</b> joined · <b class="tnum">${info.rewarded | 0}</b> bonus${info.rewarded === 1 ? '' : 'es'} earned${waiting ? ` · ${waiting} waiting for 5 active days` : ''}</p>
      ${info.used ? `<p class="small invite-note">You joined with a friend's code${info.welcome_paid ? ' and got your welcome bonus 🎉' : `: your 200 bonus points arrive after 5 active days (${Math.min(5, info.active_days | 0)}/5 so far).`}</p>` : ''}
      ${!info.used && info.can_use ? `<form class="invite-use" id="invite-use"><label class="small" for="invite-in">Got a friend's code?</label><div class="row"><input id="invite-in" type="text" maxlength="16" autocomplete="off" autocapitalize="characters" placeholder="MOMO…" value="${U.esc(pending())}"><button class="btn btn-ghost" type="submit">Add</button></div></form>` : ''}`;
    $('invite-code').textContent = info.code;
    $('invite-share').addEventListener('click', share);
    const f = $('invite-use');
    if (f) f.addEventListener('submit', e => { e.preventDefault(); const v = $('invite-in').value.trim(); if (v) use(v); });
  }

  M.Referral = {
    load, use, share, link, get info() { return info; }, get pending() { return pending(); },
    init() {
      readLink();
      render();
      M.bus.on('auth', async u => {
        info = null; render();
        if (!u) return;
        const p = pending();
        if (p) await use(p, true); else load(true);
      });
      M.bus.on('view', v => { if (v === 'rewards') load(); });
    }
  };
})(window.Momentum = window.Momentum || {});
