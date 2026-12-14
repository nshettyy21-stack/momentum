/* Verified points. When someone is signed in, the database decides every point (see the
   momentum_earn function in the admin console's Setup SQL). The phone shows points straight away,
   queues the request (so it works offline), and then takes the database's balance as the truth.
   - Tasks: checked against the person's schedule, 8 point-earning tasks a day, a daily maximum.
     Tasks with a timer only count after the timer has really run (the server keeps the start time).
     Now and then a task gets a spot check: a photo keeps the points.
   - Medicines: a plain tick earns half; a photo of the strip, or the caregiver confirming, earns full.
   - Scratch cards and Christmas gifts: the server draws the prize.
   - Rewards: need verified points, an account, and stay under the monthly payout cap. */
(function (M) {
  'use strict';
  const U = M.util;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  let off = false, flushing = null, last = null;

  const client = () => M.Cloud && M.Cloud.client;
  const on = () => !!(M.Cloud && M.Cloud.ready && M.Cloud.user) && !off;
  const Q = () => { const s = S(); if (!Array.isArray(s.ledgerQ)) s.ledgerQ = []; return s.ledgerQ; };
  const ref = (kind, id, day) => `${kind}:${id}:${day || U.today()}`;

  async function rpc(name, args) {
    const { data, error } = await client().rpc(name, args || {});
    if (error) {
      if (/Could not find the function|schema cache|does not exist/.test(error.message)) off = true;
      throw error;
    }
    return data;
  }

  /** Make the phone's balance match the database (plus anything still waiting to be sent). */
  function adopt(b, label) {
    if (!b || typeof b.balance !== 'number') return;
    last = b;
    const want = b.balance + Q().reduce((s, q) => s + (q.pts || 0), 0);
    const diff = want - S().points;
    if (diff) M.Store.addPoints(diff, label || (diff < 0 ? (S().sample ? 'Example points (not real points)' : 'Points check: not verified') : 'Points check'), 'adjust');
    M.bus.emit('ledger', b);
    renderVerify();
  }

  async function flush() {
    if (!on() || !Q().length) return;
    if (flushing) return flushing;
    flushing = (async () => {
      try {
        await M.Cloud.pushNow();
        let heldNote = null;
        while (Q().length && on()) {
          const q = Q()[0];
          let r;
          try {
            if (q.op === 'undo') r = await rpc('momentum_undo', { p_ref: q.ref });
            else if (q.op === 'spend') r = await rpc('momentum_spend', { p_ref: q.ref, p_pts: -q.pts, p_label: q.label });
            else {
              r = await rpc('momentum_earn', { p_kind: q.kind, p_id: q.id, p_day: q.day, p_proof: q.proof || null });
              if (r && r.retry && !q.retried) { q.retried = true; await M.Cloud.pushNow(); continue; }
            }
          } catch (e) { if (off) Q().length = 0; break; }       // offline: try again later
          Q().shift(); M.Store.save();
          if (r && r.ok === false && r.reason) M.UI.toast(r.reason);
          if (r && r.status === 'held' && !r.again) heldNote = r;
        }
        if (heldNote) M.UI.toast(`📸 Spot check! Add a photo within 48 hours to keep +${heldNote.pts} points.`);
        await sync(heldNote ? 'Waiting for a spot-check photo' : null);
      } finally { flushing = null; }
    })();
    return flushing;
  }

  async function sync(label) {
    if (!on()) return null;
    try { const b = await rpc('momentum_balance'); if (!Q().length) adopt(b, label); else last = b; renderVerify(); return b; } catch (e) { return null; }
  }

  /** Queue points for something done on the phone. localPts is what the phone already added. */
  function earn(kind, id, localPts, proof) {
    if (!on()) return;
    Q().push({ kind, id, day: U.today(), pts: localPts || 0, proof: proof || null, ref: ref(kind, id) });
    M.Store.save(); flush();
  }
  function undo(kind, id, localPts) {
    if (!on()) return;
    const r = ref(kind, id), i = Q().findIndex(q => q.ref === r && !q.op);
    if (i >= 0) Q().splice(i, 1);                     // never sent: just drop it
    else Q().push({ op: 'undo', ref: r, pts: -(localPts || 0) });
    M.Store.save(); flush();
  }
  function spend(pts, label) {
    if (!on() || !pts) return;
    Q().push({ op: 'spend', ref: 'spend:' + U.uid('s'), pts: -pts, label });
    M.Store.save(); flush();
  }

  /** Ask the server first (scratch cards, gifts): it draws the prize. Null when offline. */
  async function earnNow(kind, id) {
    if (!on()) return null;
    try { await flush(); await M.Cloud.pushNow(); return await rpc('momentum_earn', { p_kind: kind, p_id: id, p_day: U.today(), p_proof: null }); } catch (e) { return null; }
  }

  async function redeem(reward) {
    if (!on()) return { ok: false, reason: off ? 'Rewards are being set up. Please try again later.' : 'login' };
    try {
      await flush();
      return await rpc('momentum_redeem', { p_reward: reward.id, p_ref: 'redeem:' + U.uid('r'), p_upi: reward.upi || null });
    } catch (e) { return { ok: false, reason: 'You seem to be offline. Try again when you are connected.' }; }
  }

  /* ---------------- photos ---------------- */
  function pickPhoto() {
    return new Promise(res => {
      const i = U.el('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: '' });
      i.addEventListener('change', () => { res(i.files && i.files[0]); i.remove(); });
      document.body.appendChild(i); i.click();
    });
  }
  async function shrink(file) {
    try {
      const img = await createImageBitmap(file), k = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = U.el('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', 0.72));
    } catch (e) { return file; }
  }
  /** Take or choose a photo for one item (a spot check or a dose). file is for tests. */
  async function photo(refId, file) {
    if (!on()) return false;
    file = file || await pickPhoto(); if (!file) return false;
    M.UI.toast('Uploading your photo…');
    try {
      await flush();
      const path = `${M.Cloud.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
      const up = await client().storage.from('momentum-proof').upload(path, await shrink(file), { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const r = await rpc('momentum_prove', { p_ref: refId, p_proof: path });
      if (!r || r.ok === false) { M.UI.toast((r && r.reason) || 'That didn\'t work. Try again.'); return false; }
      adopt(r, 'Photo verified'); M.Sound.play('coin'); M.UI.toast('Thanks! Photo verified ✓', 'coin');
      return true;
    } catch (e) { M.UI.toast('Couldn\'t upload. Check your connection and try again.'); return false; }
  }

  /* ---------------- "Verify" card on Today ---------------- */
  function renderVerify() {
    const host = $('verify-card'); if (!host) return;
    const held = (last && last.held) || [], doses = ((last && last.proofless) || []).filter(d => d.ref.endsWith(U.today()));
    if (!on() || (!held.length && !doses.length)) { host.hidden = true; host.innerHTML = ''; return; }
    host.hidden = false;
    host.innerHTML = `<h2>Quick check 📸</h2>
      <ul class="verify-list">${held.map(h => `<li><span><b>${U.esc(h.label)}</b><span class="small muted">Spot check · show it to keep +${h.pts}</span></span><button class="btn btn-primary btn-sm" type="button" data-ref="${U.esc(h.ref)}">Add photo</button></li>`).join('')}
      ${doses.map(d => `<li><span><b>${U.esc(d.label)}</b><span class="small muted">Photo of the strip · +${d.more} more</span></span><button class="btn btn-ghost btn-sm" type="button" data-ref="${U.esc(d.ref)}">📷 Add</button></li>`).join('')}</ul>`;
    host.querySelectorAll('[data-ref]').forEach(b => b.addEventListener('click', () => photo(b.dataset.ref)));
  }

  /* ---------------- caregiver confirmation ---------------- */
  async function shareCareLink() {
    if (!on()) { M.UI.toast('Sign in first, so your caregiver can confirm doses.'); return; }
    try {
      const token = await rpc('momentum_care_link');
      const url = location.origin + location.pathname + '#care=' + token;
      const text = `${S().caregiver.name ? 'Hi ' + S().caregiver.name + '! ' : ''}Please confirm my medicine doses on MOMENTUM: ${url}`;
      if (navigator.share) { try { await navigator.share({ title: 'MOMENTUM', text }); return url; } catch (e) { /* fall back to copy */ } }
      try { await navigator.clipboard.writeText(url); M.UI.toast('Link copied. Send it to your caregiver.'); } catch (e) { M.UI.sheet('Caregiver link', { text: url }); }
      return url;
    } catch (e) { M.UI.toast('Couldn\'t make the link. Try again later.'); return null; }
  }

  /** The page a caregiver sees when they open the link. No account needed. */
  async function careView(token) {
    document.body.classList.add('care-mode');
    let p = $('care-page');
    if (!p) { p = U.el('div', { id: 'care-page', class: 'care-page', role: 'main' }); document.body.appendChild(p); }
    p.innerHTML = '<div class="care-box"><p class="muted">Loading…</p></div>';
    const load = async () => {
      let v = null; try { v = await rpc('momentum_care_view', { p_token: token }); } catch (e) { v = null; }
      if (!v) { p.innerHTML = '<div class="care-box"><h1>Link not found</h1><p class="muted">Ask for a new link from the MOMENTUM app.</p></div>'; return; }
      p.innerHTML = `<div class="care-box"><span class="care-logo" aria-hidden="true">💊</span><h1>Confirm ${U.esc(v.name)}'s medicines</h1>
        <p class="muted">You only see the medicine log. Confirm a dose only if you saw it taken.</p>
        ${v.doses.length ? `<ul class="care-list">${v.doses.map(d => `<li><span><b>${U.esc(d.label)}</b><span class="small muted">${new Date(d.at).toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</span></span>${d.confirmed ? '<span class="state taken">Confirmed ✓</span>' : `<button class="btn btn-primary btn-sm" type="button" data-ref="${U.esc(d.ref)}">I saw it</button>`}</li>`).join('')}</ul>` : '<p class="empty">No doses logged today or yesterday yet.</p>'}
        <button class="btn btn-ghost btn-sm" type="button" id="care-refresh">Refresh</button></div>`;
      p.querySelectorAll('[data-ref]').forEach(b => b.addEventListener('click', async () => { b.disabled = true; try { await rpc('momentum_care_confirm', { p_token: token, p_ref: b.dataset.ref }); } catch (e) { /* ignore */ } load(); }));
      $('care-refresh').addEventListener('click', load);
    };
    load();
  }

  M.Ledger = {
    get on() { return on(); },
    get last() { return last; },
    get queue() { return Q(); },
    ref, earn, undo, spend, earnNow, redeem, flush, sync, adopt, photo, shareCareLink, careView, renderVerify,
    /** Is the timer for this task started on the server (or start it now)? */
    async timerStart(taskId) { if (!on()) return; try { await rpc('momentum_timer_start', { p_task: taskId, p_day: U.today() }); } catch (e) { /* offline */ } },
    init() {
      window.addEventListener('online', () => flush());
      document.addEventListener('visibilitychange', () => { if (!document.hidden && on()) flush().then(() => sync()); });
    }
  };
})(window.Momentum = window.Momentum || {});
