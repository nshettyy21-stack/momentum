/* Festival modes, switched on from the admin console (Settings → Festival mode).
   Christmas, Diwali, Holi, New Year, Halloween and Makar Sankranti each bring:
   - their own look: colours, lights along the top, a small mark on the logo, and a gentle moving
     effect (snow, rising sparkles, colour puffs, confetti, leaves and bats, or kites)
   - a festival card on Today with a countdown and a small daily gift (once a day)
   - festival outfits for you and MOMO: free while the festival runs, and you keep what you wear
   - "Dress up" in one tap, and "Back to my usual look" to undo it
   - festive touches on reminders, MOMO's greeting and the scratch card
   People can turn the effects off for themselves in Settings → Festival theme.
   The setting is cached on the device, so it shows instantly and offline.
   Preview any festival: add ?season=christmas (or diwali, holi, newyear, halloween, sankranti). */
(function (M) {
  'use strict';
  const KEY = 'momentum.season';
  const S = () => M.Store.state;
  const U = () => M.util;
  const $ = id => document.getElementById(id);

  /* Each festival. day: [month, date] for fixed dates; the admin can set the exact day (Diwali and
     Holi move every year). fx: the moving effect. avatar/momo: free outfits while it runs. */
  const EVENTS = {
    christmas: { name: 'Christmas', emoji: '🎄', day: [12, 25], fx: 'snow', hello: 'Ho ho ho! Christmas is here!', wish: 'Merry Christmas!', after: 'Happy holidays! ✨',
      dress: '🎅 Dress up for Christmas', avatar: { top: 'xmas-sweater', hat: 'santa-hat' }, avatarAlso: ['reindeer'], momo: { head: 'santa-hat', body: 'sweater-holiday', neck: 'scarf' },
      scratch: ['#B3202E', '#D7263D', '#2E8B3E'], scratchText: '🎁 Merry scratching!' },
    diwali: { name: 'Diwali', emoji: '🪔', fx: 'sparkle', hello: 'Happy Diwali! May your days be bright!', wish: 'Happy Diwali! ✨', after: 'Shubh Deepavali! 🪔',
      dress: '🪔 Dress up for Diwali', avatar: { top: 'diwali-kurta', extra: 'garland' }, momo: { neck: 'marigold', head: 'crown' },
      scratch: ['#E8590C', '#FFC23D', '#7B2CBF'], scratchText: '🪔 Scratch for sparkles!' },
    holi: { name: 'Holi', emoji: '🎨', fx: 'powder', hello: 'Happy Holi! Let\'s add some colour to today!', wish: 'Happy Holi! 🌈', after: 'Stay colourful! 🎨',
      dress: '🎨 Dress up for Holi', avatar: { top: 'holi-tee' }, momo: { face: 'holi-paint', eyes: 'sunglasses' },
      scratch: ['#E83E8C', '#FFC107', '#20C997'], scratchText: '🌈 Scratch the colours!' },
    newyear: { name: 'New Year', emoji: '🎉', day: [1, 1], fx: 'confetti', hello: 'Happy New Year! New year, tiny steps!', wish: 'Happy New Year! 🎉', after: 'Here\'s to a great year! 🥂',
      dress: '🎉 Dress up for New Year', avatar: { hat: 'party-hat' }, momo: { head: 'party-hat', neck: 'bowtie' },
      scratch: ['#1F2A44', '#6F42C1', '#FFD43B'], scratchText: '🎉 Scratch to celebrate!' },
    halloween: { name: 'Halloween', emoji: '🎃', day: [10, 31], fx: 'spooky', hello: 'Boo! Happy Halloween!', wish: 'Happy Halloween! 🎃', after: 'Spooky season! 🦇',
      dress: '🎃 Dress up for Halloween', avatar: { top: 'pumpkin-tee', hat: 'witch-hat' }, momo: { head: 'witch-hat', back: 'dino-tail' },
      scratch: ['#2B1838', '#4B2A6A', '#FF7518'], scratchText: '🎃 Trick or treat? Scratch!' },
    sankranti: { name: 'Makar Sankranti', emoji: '🪁', day: [1, 14], fx: 'kites', hello: 'Happy Makar Sankranti! Let\'s fly high!', wish: 'Happy Makar Sankranti! 🪁', after: 'Keep flying high! 🪁',
      dress: '🪁 Dress up for Sankranti', avatar: { top: 'kite-kurta', extra: 'garland' }, momo: { back: 'kite', neck: 'marigold' },
      scratch: ['#F59F00', '#FAB005', '#1C7ED6'], scratchText: '🪁 Scratch and fly!' }
  };
  const GIFTS = [5, 10, 10, 15, 15, 20];

  let cfg = null;
  try { cfg = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { cfg = null; }
  try { const q = new URLSearchParams(location.search).get('season'); if (q) cfg = q === 'off' || !EVENTS[q] ? null : { season: q, snow: true }; } catch (e) { /* ignore */ }

  const ev = () => (cfg && EVENTS[cfg.season]) || null;
  function running() {
    if (!ev()) return false;
    if (cfg.ends && U().today() > cfg.ends) return false;
    return true;
  }
  const on = () => running() && S().settings.festive !== false;
  /** Is this festival (or one of these festivals) running now? */
  const has = s => running() && (Array.isArray(s) ? s : [s]).includes(cfg.season);
  const avatarIds = e => Object.values(e.avatar).concat(e.avatarAlso || []);

  /* ---------- outfits ---------- */
  function gift(who, id) { const e = ev(); return running() && (who === 'avatar' ? avatarIds(e) : Object.values(e.momo)).includes(id); }
  function dressed() {
    const e = ev(); if (!e) return false;
    const a = S().avatar || {};
    return Object.entries(e.avatar).every(([k, v]) => a[k] === v);
  }
  function dressUp() {
    const e = ev(); if (!e) return;
    M.Store.update(s => {
      if (!s.settings.preXmas) s.settings.preXmas = { avatar: { top: s.avatar.top, topColor: s.avatar.topColor, hat: s.avatar.hat, extra: s.avatar.extra }, momo: Object.assign({}, s.wardrobe.equipped) };
      Object.assign(s.avatar, e.avatar);
      s.closet.owned = [...new Set((s.closet.owned || []).concat(Object.values(e.avatar)))];
      s.wardrobe.owned = [...new Set((s.wardrobe.owned || []).concat(Object.values(e.momo)))];
      s.wardrobe.equipped = Object.assign({}, s.wardrobe.equipped, e.momo);
    });
    M.bus.emit('look');
    if (M.Today.brain) M.Today.brain.emote('celebrating', { line: `${e.wish} We look so festive!`, duration: 3000 });
    M.UI.toast(`Dressed up for ${e.name} ${e.emoji}`);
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
    const e = ev(); if (!e || giftToday() != null || busy) return;
    let pts = GIFTS[Math.floor(Math.random() * GIFTS.length)], server = false;
    if (M.Ledger && M.Ledger.on) {
      busy = true; const r = await M.Ledger.earnNow('gift', 'xmas'); busy = false;
      if (r && r.ok === false) { M.UI.toast(r.reason || 'No gift right now.'); return; }
      if (r && r.ok) { pts = r.pts; server = true; }
    }
    if (giftToday() != null) return;
    M.Store.update(s => { s.settings.xmasGifts = Object.assign({}, s.settings.xmasGifts, { [U().today()]: pts }); });
    M.Store.addPoints(pts, `${e.name} gift`, 'earn');
    if (M.Ledger && M.Ledger.on) { if (server) M.Ledger.sync(); else M.Ledger.earn('gift', 'xmas', pts); }
    if (M.Sound) M.Sound.play('yay');
    if (M.Today.brain) M.Today.brain.emote('celebrating', { line: `A gift! +${pts} points. ${e.wish}`, duration: 2800 });
    const b = $('xmas-gift'); if (b && b.animate) b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15) rotate(-6deg)' }, { transform: 'scale(1)' }], { duration: 500 });
    render();
  }

  /* ---------- Today card ---------- */
  /** Days until the festival day: the admin's date if set, otherwise the fixed date. null if unknown. */
  function daysTo() {
    const e = ev(); if (!e) return null;
    const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let d = null;
    if (cfg.day) { const [y, m, dd] = cfg.day.split('-').map(Number); d = new Date(y, m - 1, dd); }
    else if (e.day) { d = new Date(now.getFullYear(), e.day[0] - 1, e.day[1]); if (today - d > 7 * 864e5) d.setFullYear(now.getFullYear() + 1); }
    return d ? Math.round((d - today) / 864e5) : null;
  }
  function render() {
    const host = $('xmas-card'); if (!host) return;
    const e = ev();
    if (!on() || !e) { host.hidden = true; host.innerHTML = ''; return; }
    host.hidden = false; host.dataset.ev = cfg.season;
    const d = daysTo(), g = giftToday(), isDressed = dressed();
    const title = d === 0 ? e.wish : d != null && d > 0 && d < 60 ? `${d} day${d === 1 ? '' : 's'} to ${e.name}` : d != null && d < 0 ? e.after : e.wish;
    host.innerHTML = `<div class="xmas-top"><div><span class="xmas-k">${U().esc(e.name)} at MOMENTUM</span><h2>${U().esc(title)}</h2></div><span class="xmas-tree" aria-hidden="true">${e.emoji}</span></div>
      <div class="row">
        ${g == null ? '<button class="btn btn-primary btn-sm" type="button" id="xmas-gift">🎁 Open today\'s gift</button>' : `<span class="small xmas-got">🎁 Today's gift: <b>+${g}</b> points. Another tomorrow!</span>`}
        ${isDressed && S().settings.preXmas ? '<button class="btn btn-ghost btn-sm" type="button" id="xmas-undress">Back to my usual look</button>' : !isDressed ? `<button class="btn btn-ghost btn-sm" type="button" id="xmas-dress">${U().esc(e.dress)}</button>` : ''}
      </div>
      <p class="small muted">${U().esc(e.name)} outfits for you and MOMO are free while it lasts, and you keep the ones you wear.</p>`;
    const gb = $('xmas-gift'); if (gb) gb.addEventListener('click', openGift);
    const db = $('xmas-dress'); if (db) db.addEventListener('click', dressUp);
    const ub = $('xmas-undress'); if (ub) ub.addEventListener('click', undress);
  }

  /* ---------- moving effects (one cheap canvas, pre-drawn sprites, 30 times a second) ---------- */
  let fx = null;
  function sprite(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c; }
  function dot(col) { return sprite(16, 16, g => { const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8); gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(.55, `rgba(${col},.9)`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, 16, 16); }); }
  function puff(hex) { return sprite(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, hex + 'cc'); gr.addColorStop(.6, hex + '55'); gr.addColorStop(1, hex + '00'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }); }
  function rect(hex) { return sprite(8, 14, g => { g.fillStyle = hex; g.fillRect(0, 0, 8, 14); }); }
  function leaf(hex) { return sprite(24, 24, g => { g.fillStyle = hex; g.beginPath(); g.moveTo(12, 1); g.quadraticCurveTo(24, 12, 12, 23); g.quadraticCurveTo(0, 12, 12, 1); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(12, 3); g.lineTo(12, 21); g.stroke(); }); }
  function bat() { return sprite(40, 20, g => { g.fillStyle = '#2B1838'; g.beginPath(); g.moveTo(20, 8); g.quadraticCurveTo(12, 0, 2, 6); g.quadraticCurveTo(8, 8, 6, 14); g.quadraticCurveTo(12, 10, 20, 14); g.quadraticCurveTo(28, 10, 34, 14); g.quadraticCurveTo(32, 8, 38, 6); g.quadraticCurveTo(28, 0, 20, 8); g.fill(); g.beginPath(); g.arc(20, 10, 4, 0, 6.3); g.fill(); }); }
  function kite(hex, hex2) { return sprite(40, 64, g => { g.fillStyle = hex; g.beginPath(); g.moveTo(20, 2); g.lineTo(36, 22); g.lineTo(20, 42); g.lineTo(4, 22); g.closePath(); g.fill(); g.fillStyle = hex2; g.beginPath(); g.moveTo(20, 2); g.lineTo(36, 22); g.lineTo(20, 22); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(20, 2); g.lineTo(20, 42); g.moveTo(4, 22); g.lineTo(36, 22); g.stroke(); g.strokeStyle = '#E5484D'; g.lineWidth = 2; g.beginPath(); g.moveTo(20, 42); g.quadraticCurveTo(12, 50, 20, 56); g.quadraticCurveTo(28, 60, 20, 64); g.stroke(); }); }

  function startFx() {
    stopFx();
    const e = ev();
    if (!on() || !e || (cfg && cfg.snow === false) || S().settings.snow === false) return;
    const calm = document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const c = document.createElement('canvas'); c.className = 'snow fx-' + e.fx; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
    const ctx = c.getContext('2d'); let W = 0, H = 0, raf = 0, last = 0;
    const size = () => { W = innerWidth; H = innerHeight; c.width = W; c.height = H; };
    size(); addEventListener('resize', size);
    const R = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];
    const dark = () => document.documentElement.getAttribute('data-theme') === 'dark' || (!document.documentElement.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
    const small = W < 700;
    // what each effect looks like and how it moves
    const kinds = {
      snow: { n: Math.min(small ? 40 : 60, W * H / 16000), make: () => ({ img: dark() ? 'snowD' : 'snow', size: R(2.6, 9.4), vy: R(12, 42), vx: 0, sway: 12, a: R(.45, .95) }) },
      sparkle: { n: small ? 34 : 50, make: () => ({ img: pick(['gold', 'amber', 'rose']), size: R(3, 9), vy: -R(10, 28), vx: 0, sway: 8, a: R(.5, 1), twinkle: R(1.5, 4) }) },
      powder: { n: small ? 12 : 18, make: () => ({ img: pick(['pink', 'yellow', 'green', 'blue', 'purple']), size: R(40, 110), vy: R(-6, 6), vx: R(8, 22) * (Math.random() < .5 ? -1 : 1), sway: 6, a: R(.25, .5) }) },
      confetti: { n: small ? 40 : 60, make: () => ({ img: pick(['c1', 'c2', 'c3', 'c4', 'c5']), size: R(6, 11), vy: R(30, 70), vx: 0, sway: 22, a: R(.75, 1), spin: R(-4, 4) }) },
      spooky: { n: small ? 18 : 26, make: () => Math.random() < .2 ? { img: 'bat', size: R(26, 40), vy: R(-8, 8), vx: R(40, 80) * (Math.random() < .5 ? -1 : 1), sway: 18, a: .85, bat: true } : { img: pick(['l1', 'l2', 'l3']), size: R(12, 20), vy: R(18, 40), vx: 0, sway: 26, a: R(.7, 1), spin: R(-1.5, 1.5) } },
      kites: { n: small ? 5 : 8, make: () => ({ img: pick(['k1', 'k2', 'k3', 'k4']), size: R(26, 44), vy: -R(8, 18), vx: R(6, 16) * (Math.random() < .5 ? -1 : 1), sway: 20, a: .95, tilt: R(-.3, .3) }) }
    };
    const IMG = {
      snow: dot('170,190,215'), snowD: dot('255,255,255'), gold: dot('255,200,60'), amber: dot('255,140,30'), rose: dot('255,120,160'),
      pink: puff('#E83E8C'), yellow: puff('#FFC107'), green: puff('#20C997'), blue: puff('#4C6EF5'), purple: puff('#7950F2'),
      c1: rect('#FFD43B'), c2: rect('#7950F2'), c3: rect('#FF6B9A'), c4: rect('#20C997'), c5: rect('#4C6EF5'),
      l1: leaf('#E8590C'), l2: leaf('#C2410C'), l3: leaf('#F59F00'), bat: bat(),
      k1: kite('#1C7ED6', '#F59F00'), k2: kite('#E5484D', '#FFD43B'), k3: kite('#2F9E44', '#FAB005'), k4: kite('#7950F2', '#FF6B9A')
    };
    const K = kinds[e.fx] || kinds.snow;
    const items = Array.from({ length: Math.round(K.n) }, () => Object.assign(K.make(), { x: Math.random() * W, y: Math.random() * H, w: Math.random() * 6.28, r: Math.random() * 6.28 }));
    const wrap = p => {
      const m = p.size + 20;
      if (p.y > H + m) { p.y = -m; p.x = Math.random() * W; }
      if (p.y < -m) { p.y = H + m; p.x = Math.random() * W; }
      if (p.x > W + m) p.x = -m; if (p.x < -m) p.x = W + m;
    };
    const frame = t => {
      if (!calm && last && t - last < 30) { raf = requestAnimationFrame(frame); return; }
      const dt = Math.min(.06, (t - (last || t)) / 1000); last = t;
      ctx.clearRect(0, 0, W, H);
      for (const p of items) {
        if (!calm) { p.w += dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.w) * p.sway) * dt; if (p.spin) p.r += p.spin * dt; wrap(p); }
        const img = IMG[p.img]; let a = p.a;
        if (p.twinkle) a *= .55 + .45 * Math.sin(p.w * p.twinkle);
        ctx.globalAlpha = Math.max(0, a);
        const w = p.size, h = p.size * img.height / img.width;
        if (p.spin || p.tilt != null) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.spin ? p.r : p.tilt + Math.sin(p.w) * .15); ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore(); }
        else if (p.bat) { const f = .6 + .4 * Math.abs(Math.sin(p.w * 9)); ctx.drawImage(img, p.x - w / 2, p.y - h * f / 2, w, h * f); }
        else ctx.drawImage(img, p.x - w / 2, p.y - h / 2, w, h);
      }
      ctx.globalAlpha = 1;
      if (!calm) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !calm) { last = 0; raf = requestAnimationFrame(frame); } };
    document.addEventListener('visibilitychange', vis);
    fx = () => { cancelAnimationFrame(raf); removeEventListener('resize', size); document.removeEventListener('visibilitychange', vis); c.remove(); };
  }
  function stopFx() { if (fx) { fx(); fx = null; } }

  const IDS = Object.keys(EVENTS);
  function apply() {
    const x = on(), e = ev();
    const root = document.documentElement;
    root.classList.toggle('festive', x);
    root.classList.toggle('xmas', x && cfg.season === 'christmas');
    IDS.forEach(id => root.classList.toggle('ev-' + id, x && cfg.season === id));
    const row = $('festive-row'); if (row) { row.hidden = !running(); const t = row.querySelector('.fest-name'); if (t && e) t.textContent = `${e.name} theme`; }
    const f = $('p-festive'); if (f) f.checked = S().settings.festive !== false;
    const sn = $('p-snow'); if (sn) { sn.checked = S().settings.snow !== false; sn.closest('label').hidden = !running(); }
    if (x) startFx(); else stopFx();
    render();
  }

  M.Season = {
    EVENTS,
    get config() { return cfg; },
    get event() { return running() ? Object.assign({ id: cfg.season }, ev()) : null; },
    running, on, has, gift, dressUp, undress, openGift, render, apply,
    /** Notification titles get the festival's emoji. */
    title(t) { const e = ev(); return on() && e ? e.emoji + ' ' + t : t; },
    set(row) {
      const next = row && row.season && EVENTS[row.season] ? { season: row.season, ends: row.season_ends || null, day: row.season_day || null, snow: row.snow !== false } : null;
      try { if (new URLSearchParams(location.search).get('season')) return; } catch (e) { /* ignore */ }
      if (JSON.stringify(next) === JSON.stringify(cfg)) return;
      cfg = next;
      try { if (cfg) localStorage.setItem(KEY, JSON.stringify(cfg)); else localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      apply();
      const hiKey = 'fest-hello-' + (cfg ? cfg.season : '');
      if (on() && M.Today.brain && !sessionStorage.getItem(hiKey)) { try { sessionStorage.setItem(hiKey, '1'); } catch (e) { /* ignore */ } setTimeout(() => M.Today.brain.emote('celebrating', { line: ev().hello, duration: 3000 }), 800); }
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
