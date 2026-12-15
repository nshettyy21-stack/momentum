/* Rewards: Google Pay (UPI) cashback and partner coupons, paid for with points.
   Every redemption counts toward the plan's monthly claim limit (in rupees).
   Payouts and partner codes are simulated in this prototype. */
(function (M) {
  'use strict';
  const U = M.util, E = M.Economy;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  let filter = 'all', offers = [], offersAt = 0;

  const REWARDS = [
    { id: 'cash25', kind: 'cashback', name: '₹25 cashback', partner: 'Google Pay (UPI)', pts: 250, value: 25, premium: true },
    { id: 'cash50', kind: 'cashback', name: '₹50 cashback', partner: 'Google Pay (UPI)', pts: 480, value: 50, premium: true },
    { id: 'cash100', kind: 'cashback', name: '₹100 cashback', partner: 'Google Pay (UPI)', pts: 940, value: 100, premium: true },
    { id: 'cafe', kind: 'food', name: '20% off, up to ₹100', partner: 'Partner cafés', pts: 150, value: 100, premium: false },
    { id: 'bowl', kind: 'food', name: '₹75 off a healthy meal', partner: 'Salad & bowl partners', pts: 200, value: 75, premium: false },
    { id: 'thali', kind: 'food', name: '₹60 off a lunch thali', partner: 'Partner restaurants', pts: 170, value: 60, premium: false },
    { id: 'dine', kind: 'food', name: '₹150 off a dinner for two', partner: 'Premium restaurants', pts: 400, value: 150, premium: true },
    { id: 'grocery', kind: 'shopping', name: '₹50 off fresh groceries', partner: 'Grocery partners', pts: 180, value: 50, premium: false },
    { id: 'gym', kind: 'shopping', name: 'Free gym day pass', partner: 'Fitness partners', pts: 250, value: 150, premium: false },
    { id: 'movie', kind: 'shopping', name: '₹100 off a movie ticket', partner: 'Cinema partners', pts: 300, value: 100, premium: true }
  ];
  const KIND = { cashback: 'Cashback', food: 'Food & dining', shopping: 'Shopping & fun' };

  function code() {
    const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = 'MOMO-'; for (let i = 0; i < 6; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
  }

  function renderHead() {
    const pts = S().points;
    $('rw-points').textContent = pts.toLocaleString('en-IN');
    $('rw-worth').textContent = `worth about ${E.fmtINR(E.rupees(pts))}`;
    const used = E.claimedThisMonth(), lim = E.claimCap();
    $('rw-claim').textContent = `${E.fmtINR(used)} of ${E.fmtINR(lim)} claimed this month`;
    $('rw-claim-bar').style.width = Math.min(100, used / lim * 100).toFixed(1) + '%';
  }

  function renderFilters() {
    const f = $('rw-filters');
    f.innerHTML = '';
    [['all', 'All']].concat(Object.entries(KIND)).forEach(([id, name]) => {
      const b = U.el('button', { class: 'chip', type: 'button', 'aria-pressed': String(filter === id) }, name);
      b.addEventListener('click', () => { filter = id; renderFilters(); renderGrid(); });
      f.appendChild(b);
    });
  }

  /* ---------- limited-time offers (set by the team in the admin console) ---------- */
  const daysTo = d => Math.floor((new Date(d + 'T23:59:59') - Date.now()) / 864e5);
  async function loadOffers(force) {
    const sb = M.Cloud && M.Cloud.client;
    if (!sb || (!force && Date.now() - offersAt < 60000)) return;
    offersAt = Date.now();
    try {
      const { data, error } = await sb.from('momentum_rewards').select('*').eq('limited', true).eq('active', true);
      if (error) return;
      const today = U.today();
      offers = (data || []).filter(o => (!o.starts_on || o.starts_on <= today) && (!o.ends_on || o.ends_on >= today))
        .map(o => ({ id: o.id, kind: o.kind || 'food', name: o.name, partner: o.partner || '', pts: o.pts, value: o.value_inr, premium: !!o.plus_only, offer: true, ends: o.ends_on, stock: o.stock }))
        .sort((a, b) => (a.ends || '9') < (b.ends || '9') ? -1 : 1);
      renderOffers();
    } catch (e) { /* offline: keep what we had */ }
  }
  function renderOffers() {
    const box = $('rw-offers'), row = $('rw-offer-row'); if (!box) return;
    box.hidden = !offers.length; row.innerHTML = '';
    const plus = E.plan.premium, mine = new Set((S().redemptions || []).map(r => r.rewardId));
    offers.forEach(r => {
      const d = r.ends ? daysTo(r.ends) : null, out = r.stock != null && r.stock <= 0, got = mine.has(r.id), locked = r.premium && !plus;
      const card = U.el('div', { class: 'offer' + (out || got ? ' off' : '') + ' kind-' + r.kind });
      card.innerHTML = `<div class="offer-tags">${d != null ? `<span class="offer-time">${d <= 0 ? 'Ends today' : `Ends in ${d} day${d === 1 ? '' : 's'}`}</span>` : '<span class="offer-time">Limited time</span>'}${r.stock != null && !out ? `<span class="offer-left">Only ${r.stock} left</span>` : ''}${r.premium ? '<span class="badge-plus">Plus</span>' : ''}</div>
        <div class="reward-name"></div><div class="muted small offer-partner"></div>
        <div class="reward-foot"><span class="reward-pts tnum">${r.pts.toLocaleString('en-IN')} pts</span></div>`;
      card.querySelector('.reward-name').textContent = r.name;
      card.querySelector('.offer-partner').textContent = r.partner;
      const btn = U.el('button', { class: 'btn btn-sm btn-primary', type: 'button' });
      if (got) { btn.textContent = 'Claimed ✓'; btn.disabled = true; btn.className = 'btn btn-sm btn-ghost'; }
      else if (out) { btn.textContent = 'Sold out'; btn.disabled = true; btn.className = 'btn btn-sm btn-ghost'; }
      else if (locked) { btn.textContent = 'Unlock with Plus'; btn.className = 'btn btn-sm btn-ghost'; btn.addEventListener('click', () => { location.hash = '#plans'; }); }
      else {
        const short = r.pts - S().points, overLimit = r.value > E.claimLeft();
        btn.textContent = short > 0 ? `${short.toLocaleString('en-IN')} pts to go` : overLimit ? 'Over this month\'s limit' : 'Claim';
        btn.disabled = short > 0 || overLimit;
        btn.addEventListener('click', () => claim(r));
      }
      card.querySelector('.reward-foot').appendChild(btn);
      row.appendChild(card);
    });
  }
  const allRewards = () => REWARDS.concat(offers);

  function renderGrid() {
    const g = $('rw-grid');
    g.innerHTML = '';
    const plus = E.plan.premium;
    REWARDS.filter(r => filter === 'all' || r.kind === filter).forEach(r => {
      const locked = r.premium && !plus;
      const card = U.el('div', { class: 'reward' + (locked ? ' locked' : '') + ' kind-' + r.kind });
      card.innerHTML = `<div class="reward-top"><span class="reward-kind">${KIND[r.kind]}</span>${r.premium ? '<span class="badge-plus">Plus</span>' : ''}</div>
        <div class="reward-name">${U.esc(r.name)}</div>
        <div class="muted small">${U.esc(r.partner)}</div>
        <div class="reward-foot"><span class="reward-pts tnum">${r.pts.toLocaleString('en-IN')} pts</span></div>`;
      const btn = U.el('button', { class: 'btn btn-sm ' + (locked ? 'btn-ghost' : 'btn-primary'), type: 'button' });
      if (locked) { btn.textContent = 'Unlock with Plus'; btn.addEventListener('click', () => { location.hash = '#plans'; }); }
      else {
        const short = r.pts - S().points, overLimit = r.value > E.claimLeft();
        btn.textContent = short > 0 ? `${short.toLocaleString('en-IN')} pts to go` : overLimit ? 'Over this month\'s limit' : 'Claim';
        btn.disabled = short > 0 || overLimit;
        btn.addEventListener('click', () => claim(r));
      }
      card.querySelector('.reward-foot').appendChild(btn);
      g.appendChild(card);
    });
  }

  function renderHistory() {
    const ul = $('rw-history');
    ul.innerHTML = '';
    const items = S().history.slice(0, 25);
    $('rw-history-empty').hidden = items.length > 0;
    items.forEach(h => {
      const li = U.el('li', { class: 'hist' });
      const d = new Date(h.at);
      li.innerHTML = `<div><div class="hist-label">${U.esc(h.label)}</div><div class="muted small">${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</div></div>
        <span class="hist-pts tnum ${h.pts >= 0 ? 'plus' : 'minus'}">${h.pts >= 0 ? '+' : '−'}${Math.abs(h.pts).toLocaleString('en-IN')}</span>`;
      ul.appendChild(li);
    });
    const codes = $('rw-codes');
    codes.innerHTML = '';
    S().redemptions.slice(0, 6).forEach(x => {
      const r = allRewards().find(y => y.id === x.rewardId) || (x.title ? { name: x.title, partner: '' } : null);
      if (!r) return;
      const li = U.el('li', { class: 'hist' });
      li.innerHTML = `<div><div class="hist-label">${U.esc(r.name)}</div><div class="muted small">${U.esc(r.partner)}</div></div><span class="reward-code"></span>`;
      li.querySelector('.reward-code').textContent = x.upi ? 'Sent to ' + x.upi : x.code;
      codes.appendChild(li);
    });
    $('rw-codes-empty').hidden = S().redemptions.length > 0;
  }

  function claim(r) {
    // Rewards are paid only to accounts whose points the server has checked
    if (!(M.Ledger && M.Ledger.on)) {
      const signed = M.Cloud && M.Cloud.user;
      M.UI.sheet(signed ? 'Rewards are almost ready' : 'Create a free account to claim', {
        text: signed ? 'We\'re switching on verified points. Please try again a little later.' : 'We check every point on our side before paying out, so rewards stay fair for everyone. It takes a minute, and your progress comes with you.',
        options: signed ? [{ title: 'OK', onPick: () => {} }] : [{ title: 'Sign up or log in', desc: 'Keep your points and claim rewards.', onPick: () => M.Onboarding.openAccount() }, { title: 'Not now', onPick: () => {} }]
      });
      return;
    }
    const node = U.el('div');
    const isCash = r.kind === 'cashback';
    node.innerHTML = `<p class="muted">Use <b class="tnum">${r.pts.toLocaleString('en-IN')} points</b> for <b>${U.esc(r.name)}</b>. This counts ${E.fmtINR(r.value)} toward your monthly limit.</p>
      ${isCash ? '<div class="field"><label for="upi-id">Your UPI ID</label><input id="upi-id" type="text" inputmode="email" autocomplete="off" placeholder="name@okbank"><p class="field-err" id="upi-err" hidden>Enter a UPI ID like name@okbank</p></div>' : ''}
      <p class="muted small">Prototype: no real ${isCash ? 'money is sent' : 'coupon is issued'}.</p>`;
    const row = U.el('div', { class: 'row' });
    const yes = U.el('button', { class: 'btn btn-primary', type: 'button' }, isCash ? 'Send cashback' : 'Get coupon');
    const no = U.el('button', { class: 'btn btn-ghost', type: 'button' }, 'Cancel');
    yes.addEventListener('click', async () => {
      let upi = null;
      if (isCash) {
        upi = node.querySelector('#upi-id').value.trim();
        if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upi)) { node.querySelector('#upi-err').hidden = false; return; }
      }
      if (S().points < r.pts || r.value > E.claimLeft()) { M.UI.closeSheet(); return; }
      yes.disabled = true; yes.textContent = 'Checking…';
      const res = await M.Ledger.redeem({ id: r.id, upi });
      if (!res || res.ok === false) { yes.disabled = false; yes.textContent = isCash ? 'Send cashback' : 'Get coupon'; M.UI.toast((res && res.reason) || 'Couldn\'t claim right now.'); if (r.offer) loadOffers(true); return; }
      const c = code();
      M.Store.update(s => s.redemptions.unshift({ rewardId: r.id, title: (r.partner ? r.partner + ': ' : '') + r.name, code: c, upi, at: Date.now(), value: r.value, month: U.monthKey() }));
      if (r.offer) loadOffers(true);
      M.Store.addPoints(-r.pts, r.name, 'redeem');
      M.Ledger.adopt(res);
      M.Sound.play('yay');
      M.UI.closeSheet();
      done(r, c, upi);
      if (M.Today.brain) M.Today.brain.onReward(r.kind === 'food' ? 'food' : 'other');
    });
    no.addEventListener('click', () => M.UI.closeSheet());
    row.append(yes, no);
    node.appendChild(row);
    M.UI.sheet('Claim reward', { node });
  }

  function done(r, c, upi) {
    const node = U.el('div');
    if (upi) node.innerHTML = `<p>${U.esc(r.name)} is on its way to <b></b>. Cashback usually arrives within 48 hours.</p>`;
    else node.innerHTML = `<p>Show this code at checkout:</p><p><span class="reward-code big"></span></p>`;
    if (upi) node.querySelector('b').textContent = upi; else node.querySelector('.reward-code').textContent = c;
    const row = U.el('div', { class: 'row' });
    if (!upi) {
      const copy = U.el('button', { class: 'btn btn-ghost', type: 'button' }, 'Copy code');
      copy.addEventListener('click', () => {
        const sel = () => { const rg = document.createRange(); rg.selectNodeContents(node.querySelector('.reward-code')); getSelection().removeAllRanges(); getSelection().addRange(rg); copy.textContent = 'Code selected'; };
        try { navigator.clipboard.writeText(c).then(() => { copy.textContent = 'Copied'; }, sel); } catch (e) { sel(); }
      });
      row.appendChild(copy);
    }
    const ok = U.el('button', { class: 'btn btn-primary', type: 'button' }, 'Done');
    ok.addEventListener('click', () => M.UI.closeSheet());
    row.appendChild(ok);
    node.appendChild(row);
    M.UI.sheet(r.kind === 'food' ? 'Enjoy your meal!' : 'Reward claimed', { node });
  }

  let lastRender = 0;
  function render() { lastRender = performance.now(); renderHead(); renderOffers(); renderFilters(); renderGrid(); renderHistory(); }

  M.Rewards = {
    REWARDS,
    get offers() { return offers; }, loadOffers,
    init() {
      const soon = U.batch(render, 'rewards', () => lastRender); ['points', 'store', 'plan', 'ledger'].forEach(e => M.bus.on(e, soon)); render();
      M.bus.on('view', v => { if (v === 'rewards') loadOffers(); });
      setTimeout(() => loadOffers(true), 1500);
    }
  };
})(window.Momentum = window.Momentum || {});
