/* Seasonal events, switched on from the admin console (Settings → Seasonal theme).
   Christmas brings:
   - a festive look: snowfall, twinkling lights, red-green-gold glass, a Santa hat on the logo
   - a Christmas card on Today with a countdown and a small daily gift (advent style, once a day)
   - Christmas outfits: free for you and MOMO while the event runs, and you keep the ones you wear
   - "Dress up for Christmas" in one tap, and "Back to my usual look" to undo it
   - festive touches on reminders and the scratch card
   People can turn the effects off for themselves in Account → Christmas theme.
   The event setting is cached on the device, so it shows instantly and offline. Preview: add ?season=christmas. */
(function (M) {
  'use strict';
  const KEY = 'momentum.season';
  const S = () => M.Store.state;
  const U = () => M.util;
  const $ = id => document.getElementById(id);
  let cfg = null;
  try { cfg = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { cfg = null; }
  try { const q = new URLSearchParams(location.search).get('season'); if (q) cfg = q === 'off' ? null : { season: q, snow: true }; } catch (e) { /* ignore */ }

  const XMAS_AVATAR = ['xmas-sweater', 'santa-hat', 'reindeer'];
  const XMAS_MOMO = ['santa-hat', 'sweater-holiday', 'scarf'];
  const GIFTS = [5, 10, 10, 15, 15, 20];

  function running() {
    if (!cfg || cfg.season !== 'christmas') return false;
    if (cfg.ends && U().today() > cfg.ends) return false;
    return true;
  }
  const on = () => running() && S().settings.festive !== false;

  /* ---------- outfits ---------- */
  function gift(who, id) { return running() && (who === 'avatar' ? XMAS_AVATAR : XMAS_MOMO).includes(id); }
  function dressUp() {
    M.Store.update(s => {
      s.settings.preXmas = { avatar: { top: s.avatar.top, topColor: s.avatar.topColor, hat: s.avatar.hat }, momo: Object.assign({}, s.wardrobe.equipped) };
      s.avatar.top = 'xmas-sweater'; s.avatar.hat = 'santa-hat';
      s.closet.owned = [...new Set((s.closet.owned || []).concat(['xmas-sweater', 'santa-hat']))];
      s.wardrobe.owned = [...new Set((s.wardrobe.owned || []).concat(XMAS_MOMO))];
      s.wardrobe.equipped = Object.assign({}, s.wardrobe.equipped, { head: 'santa-hat', body: 'sweater-holiday', neck: 'scarf' });
    });
    M.bus.emit('look');
    if (M.Today.brain) M.Today.brain.emote('celebrating', { line: 'Ho ho ho! We look so festive!', duration: 3000 });
    M.UI.toast('Dressed up for Christmas 🎄');
    render();
  }
  function undress() {
    const p = S().settings.preXmas; if (!p) return;
    M.Store.update(s => { Object.assign(s.avatar, p.avatar); s.wardrobe.equipped = p.momo; delete s.settings.preXmas; });
    M.bus.emit('look'); M.UI.toast('Back to your usual look'); render();
  }

  /* ---------- daily gift ---------- */
  let busy = false;
  function giftToday() { return (S().settings.xmasGifts || {})[U().today()]; }
  async function openGift() {
    if (giftToday() != null || busy) return;
    let pts = GIFTS[Math.floor(Math.random() * GIFTS.length)], server = false;
    if (M.Ledger && M.Ledger.on) {
      busy = true; const r = await M.Ledger.earnNow('gift', 'xmas'); busy = false;
      if (r && r.ok === false) { M.UI.toast(r.reason || 'No gift right now.'); return; }
      if (r && r.ok) { pts = r.pts; server = true; }
    }
    if (giftToday() != null) return;
    M.Store.update(s => { s.settings.xmasGifts = Object.assign({}, s.settings.xmasGifts, { [U().today()]: pts }); });
    M.Store.addPoints(pts, 'Christmas gift', 'earn');
    if (M.Ledger && M.Ledger.on) { if (server) M.Ledger.sync(); else M.Ledger.earn('gift', 'xmas', pts); }
    if (M.Sound) M.Sound.play('yay');
    if (M.Today.brain) M.Today.brain.emote('celebrating', { line: `A gift! +${pts} points. Merry Christmas!`, duration: 2800 });
    const b = $('xmas-gift'); if (b && b.animate) b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15) rotate(-6deg)' }, { transform: 'scale(1)' }], { duration: 500 });
    render();
  }

  /* ---------- Today card ---------- */
  function daysTo() {
    const now = new Date(); const xmas = new Date(now.getFullYear(), 11, 25);
    if (now > new Date(now.getFullYear(), 11, 26)) xmas.setFullYear(now.getFullYear() + 1);
    return Math.ceil((xmas - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  }
  function render() {
    const host = $('xmas-card'); if (!host) return;
    if (!on()) { host.hidden = true; host.innerHTML = ''; return; }
    host.hidden = false;
    const d = daysTo(), g = giftToday(), dressed = S().avatar.top === 'xmas-sweater' || (S().wardrobe.equipped || {}).head === 'santa-hat';
    const title = d === 0 ? 'Merry Christmas! 🎄' : d === -1 || d > 330 ? 'Happy holidays! ✨' : `${d} day${d === 1 ? '' : 's'} to Christmas`;
    host.innerHTML = `<div class="xmas-top"><div><span class="xmas-k">Christmas at MOMENTUM</span><h2>${title}</h2></div><span class="xmas-tree" aria-hidden="true">🎄</span></div>
      <div class="row">
        ${g == null ? '<button class="btn btn-primary btn-sm" type="button" id="xmas-gift">🎁 Open today\'s gift</button>' : `<span class="small xmas-got">🎁 Today's gift: <b>+${g}</b> points. Another tomorrow!</span>`}
        ${dressed && S().settings.preXmas ? '<button class="btn btn-ghost btn-sm" type="button" id="xmas-undress">Back to my usual look</button>' : !dressed ? '<button class="btn btn-ghost btn-sm" type="button" id="xmas-dress">🎅 Dress up for Christmas</button>' : ''}
      </div>
      <p class="small muted">Christmas outfits for you and MOMO are free until the holidays end, and you keep the ones you wear.</p>`;
    const gb = $('xmas-gift'); if (gb) gb.addEventListener('click', openGift);
    const db = $('xmas-dress'); if (db) db.addEventListener('click', dressUp);
    const ub = $('xmas-undress'); if (ub) ub.addEventListener('click', undress);
  }

  /* ---------- snow ---------- */
  let snow = null;
  function startSnow() {
    stopSnow();
    if (!on() || (cfg && cfg.snow === false) || S().settings.snow === false) return;
    const calm = document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const c = document.createElement('canvas'); c.className = 'snow'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
    const ctx = c.getContext('2d'); let W = 0, H = 0, raf = 0, last = 0;
    const size = () => { const r = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; c.width = W * r; c.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0); };
    size(); addEventListener('resize', size);
    const n = Math.round(Math.min(70, W * H / 14000));
    const flakes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.6, s: 12 + Math.random() * 30, w: Math.random() * 6.28, a: .45 + Math.random() * .5 }));
    const dark = () => document.documentElement.getAttribute('data-theme') === 'dark' || (!document.documentElement.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
    const frame = t => {
      const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
      ctx.clearRect(0, 0, W, H);
      const col = dark() ? '255,255,255' : '170,190,215';
      flakes.forEach(f => {
        if (!calm) { f.y += f.s * dt; f.w += dt; f.x += Math.sin(f.w) * 12 * dt; if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; } }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fillStyle = `rgba(${col},${f.a})`; ctx.fill();
      });
      if (!calm) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !calm) { last = 0; raf = requestAnimationFrame(frame); } };
    document.addEventListener('visibilitychange', vis);
    snow = () => { cancelAnimationFrame(raf); removeEventListener('resize', size); document.removeEventListener('visibilitychange', vis); c.remove(); };
  }
  function stopSnow() { if (snow) { snow(); snow = null; } }

  function apply() {
    const x = on();
    document.documentElement.classList.toggle('xmas', x);
    const row = $('festive-row'); if (row) row.hidden = !running();
    const f = $('p-festive'); if (f) f.checked = S().settings.festive !== false;
    const sn = $('p-snow'); if (sn) { sn.checked = S().settings.snow !== false; sn.closest('label').hidden = !running(); }
    if (x) startSnow(); else stopSnow();
    render();
  }

  M.Season = {
    get config() { return cfg; },
    running, on, gift, dressUp, undress, openGift, render, apply, XMAS_AVATAR, XMAS_MOMO,
    title(t) { return on() ? '🎄 ' + t : t; },
    set(row) {
      const next = row && row.season ? { season: row.season, ends: row.season_ends || null, snow: row.snow !== false } : null;
      try { if (new URLSearchParams(location.search).get('season')) return; } catch (e) { /* ignore */ }
      if (JSON.stringify(next) === JSON.stringify(cfg)) return;
      cfg = next;
      try { if (cfg) localStorage.setItem(KEY, JSON.stringify(cfg)); else localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      apply();
      if (on() && M.Today.brain && !sessionStorage.getItem('xmas-hello')) { try { sessionStorage.setItem('xmas-hello', '1'); } catch (e) { /* ignore */ } setTimeout(() => M.Today.brain.emote('celebrating', { line: 'Ho ho ho! Christmas is here!', duration: 3000 }), 800); }
    },
    init() {
      const f = $('p-festive'), sn = $('p-snow');
      if (f) f.addEventListener('change', () => { M.Store.update(s => { s.settings.festive = f.checked; }); apply(); });
      if (sn) sn.addEventListener('change', () => { M.Store.update(s => { s.settings.snow = sn.checked; }); apply(); });
      M.bus.on('store', () => { if (on()) render(); });
      apply();
    }
  };
})(window.Momentum = window.Momentum || {});
