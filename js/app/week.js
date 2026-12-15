/* Weekly check-in and rest days.
   Check-in: a calm look back at the last 7 days (doses, tasks, active days) with one helpful suggestion.
   Rest day: once a week, tasks pause for the day with no penalty. Medicines never pause on a rest day. */
(function (M) {
  'use strict';
  const U = M.util, E = M.Economy;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  const MS_DAY = 864e5;

  function dateOf(key) { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); }
  /** Monday of the week containing `d`, as a day key. */
  function weekKey(d) { d = new Date(d || Date.now()); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return U.dayKey(d); }
  function hmNow() { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); }

  function restUsedThisWeek() {
    const wk = weekKey();
    return Object.keys(S().log).find(k => S().log[k].rest && weekKey(dateOf(k)) === wk) || null;
  }
  function isRestDay(key) { const d = S().log[key || U.today()]; return !!(d && d.rest); }

  /** Doses that were on the schedule for a given day (only medicines that existed then and aren't paused). */
  function scheduledOn(key) {
    const out = [];
    const isToday = key === U.today(), hm = hmNow();
    S().meds.forEach(m => {
      if (m.paused || (m.addedOn && m.addedOn > key)) return;
      m.times.forEach(t => { if (!isToday || t <= hm || (S().log[key] && S().log[key].doses[m.id + '@' + t])) out.push({ key: m.id + '@' + t, med: m, time: t }); });
    });
    return out;
  }

  function summary() {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const key = U.daysAgo(i), log = S().log[key] || { tasks: {}, doses: {} };
      const sched = scheduledOn(key);
      const taken = sched.filter(d => log.doses[d.key] === 'taken').length;
      const missed = sched.filter(d => log.doses[d.key] === 'skipped:forgot' || (!log.doses[d.key] && i > 0));
      const tasks = Object.values(log.tasks).filter(v => v === 'done').length;
      const dt = dateOf(key);
      days.push({ key, label: i === 0 ? 'Today' : dt.toLocaleDateString('en-IN', { weekday: 'short' }), sched: sched.length, taken, missed, tasks, rest: !!log.rest, pts: Math.max(0, E.earnedOn(key)) });
    }
    const sched = days.reduce((s, d) => s + d.sched, 0), taken = days.reduce((s, d) => s + d.taken, 0);
    const tasks = days.reduce((s, d) => s + d.tasks, 0);
    const active = days.filter(d => d.tasks > 0 || d.taken > 0 || d.rest).length;
    const best = days.slice().sort((a, b) => b.tasks + b.taken - (a.tasks + a.taken))[0];
    // the dose time that slipped most often, if any slipped at least twice
    const miss = {};
    days.forEach(d => d.missed.forEach(x => { const k = x.med.name + '|' + x.time; miss[k] = (miss[k] || 0) + 1; }));
    const worst = Object.entries(miss).sort((a, b) => b[1] - a[1])[0];
    const slip = worst && worst[1] >= 2 ? { name: worst[0].split('|')[0], time: worst[0].split('|')[1], n: worst[1] } : null;
    const pct = sched ? Math.round(taken / sched * 100) : null;
    return { days, sched, taken, pct, tasks, active, best, slip, pts: days.reduce((s, d) => s + d.pts, 0) };
  }

  /** A calm, guilt-free line for the week. Never pressure about medicine. */
  function line(w) {
    if (w.pct == null && !w.tasks) return 'A quiet week. Whenever you\'re ready, one tiny step is enough.';
    if (w.pct != null && w.pct >= 90) return 'A steady week. This is what consistency looks like.';
    if (w.active >= 5) return 'Most days went to plan. Small steps really do add up.';
    return 'This week was harder, and that\'s okay. One dose and one tiny task at a time.';
  }

  function renderCard() {
    const w = summary();
    $('checkin-line').textContent = line(w);
    $('checkin-stats').innerHTML =
      `<span><b class="tnum">${w.pct == null ? '–' : w.pct + '%'}</b><small>doses taken</small></span>` +
      `<span><b class="tnum">${w.tasks}</b><small>tasks done</small></span>` +
      `<span><b class="tnum">${w.active}/7</b><small>active days</small></span>`;
    const due = new Date().getDay() === 0 || new Date().getDay() === 1;
    const fresh = due && S().weekSeen !== weekKey();
    $('checkin-chip').hidden = !fresh;
    $('checkin').classList.toggle('is-new', fresh);
  }

  function open() {
    const w = summary();
    M.Store.update(s => { s.weekSeen = weekKey(); });
    const node = U.el('div', { class: 'checkin-sheet' });
    const dayCells = w.days.map(d => {
      const f = d.sched ? d.taken / d.sched : null;
      const cls = d.rest ? 'rest' : f == null ? 'none' : f >= 1 ? 'full' : f > 0 ? 'part' : 'zero';
      return `<li class="cd ${cls}"><span class="cd-dot" aria-hidden="true">${d.rest ? 'R' : ''}</span><span class="cd-l">${U.esc(d.label)}</span><span class="cd-t tnum">${d.tasks}</span></li>`;
    }).join('');
    node.innerHTML = `<p class="checkin-momo"></p>
      <div class="checkin-grid">
        <div><b class="tnum">${w.pct == null ? '–' : w.pct + '%'}</b><span>doses taken<br>${w.taken} of ${w.sched}</span></div>
        <div><b class="tnum">${w.tasks}</b><span>tasks and routines done</span></div>
        <div><b class="tnum">${w.active}/7</b><span>active days, rest days included</span></div>
        <div><b class="tnum">${w.pts.toLocaleString('en-IN')}</b><span>points ≈ ${E.fmtINR(E.rupees(w.pts))}</span></div>
      </div>
      ${moodLine()}
      <ul class="checkin-days" aria-label="Your last 7 days: dose dots, tasks done underneath">${dayCells}</ul>
      <p class="muted small">Dots show doses: full green = all taken, light = some, R = rest day. The number is tasks done.</p>
      ${w.best && (w.best.tasks + w.best.taken) ? `<p><b>Best day:</b> ${U.esc(w.best.label)}, with ${w.best.tasks} tasks and ${w.best.taken} doses.</p>` : ''}
      <div class="row checkin-share"><button class="btn btn-primary btn-sm" type="button" data-share>📤 Share with family</button><span class="muted small">An image with your doses, tasks and active days. Nothing else.</span></div>
      ${w.slip ? `<div class="checkin-tip"><b>One idea for next week</b><p></p><a class="btn btn-ghost btn-sm" href="#tasks">Review dose times</a></div>` : ''}`;
    node.querySelector('.checkin-momo').textContent = 'MOMO: ' + line(w);
    if (w.slip) node.querySelector('.checkin-tip p').textContent = `Your ${w.slip.time} ${w.slip.name} slipped ${w.slip.n} times this week. If that time often clashes with your day, ask your doctor or pharmacist whether a different time works for you.`;
    node.querySelectorAll('a').forEach(a => a.addEventListener('click', () => M.UI.closeSheet()));
    node.querySelector('[data-share]').addEventListener('click', e => share(e.currentTarget));
    M.UI.sheet('Your week', { node });
    renderCard();
  }

  function moodLine() {
    if (!M.Mood) return '';
    const ds = M.Mood.days(7); if (!ds.length) return '';
    const a = ds.reduce((x, d) => x + d.m, 0) / ds.length, ins = M.Mood.insight();
    return `<p class="checkin-mood"><b>Mood this week:</b> ${M.Mood.face(a)} <span class="muted small">(${ds.length} day${ds.length === 1 ? '' : 's'} logged)</span>${ins && ins.key ? `<br><span class="small">${U.esc(ins.text)}</span>` : ''}</p>`;
  }

  /* ---------------- share the week (an image in MOMENTUM's colours) ---------------- */
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  /** MOMO's face, drawn (no image needed). */
  function momo(ctx, cx, cy, r) {
    const g = ctx.createRadialGradient(cx - r * .3, cy - r * .35, r * .1, cx, cy, r);
    g.addColorStop(0, '#D9F79A'); g.addColorStop(1, '#7CC22B');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, r, r * .95, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#3E6E10'; ctx.lineWidth = r * .09; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy - r * .95); ctx.quadraticCurveTo(cx + r * .05, cy - r * 1.25, cx + r * .22, cy - r * 1.3); ctx.stroke();
    ctx.fillStyle = '#1C3305';
    [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(cx + s * r * .33, cy - r * .08, r * .11, r * .15, 0, 0, 6.283); ctx.fill(); });
    ctx.beginPath(); ctx.arc(cx, cy + r * .18, r * .3, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
    ctx.fillStyle = 'rgba(255,120,120,.35)'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(cx + s * r * .58, cy + r * .2, r * .14, r * .09, 0, 0, 6.283); ctx.fill(); });
  }
  function weekImage(w) {
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'), name = (S().avatar && S().avatar.name) || '';
    const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#F2F4EC'); bg.addColorStop(1, '#E3F2C8');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(168,227,75,.35)'; ctx.beginPath(); ctx.arc(W - 120, 140, 260, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(84,104,255,.10)'; ctx.beginPath(); ctx.arc(80, H - 160, 300, 0, 6.283); ctx.fill();
    momo(ctx, 150, 170, 70);
    const disp = '"Fredoka", "Baloo 2", system-ui, sans-serif', body = '"Figtree", system-ui, sans-serif';
    ctx.fillStyle = '#161C12'; ctx.font = `700 46px ${disp}`; ctx.fillText('MOMENTUM', 250, 160);
    ctx.fillStyle = '#59624F'; ctx.font = `500 30px ${body}`; ctx.fillText('Small steps, real progress', 250, 205);
    const first = dateOf(w.days[0].key), last = dateOf(w.days[6].key), fmt = d => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    ctx.fillStyle = '#161C12'; ctx.font = `700 78px ${disp}`; ctx.fillText(name ? `${name}'s week` : 'My week', 80, 380);
    ctx.fillStyle = '#59624F'; ctx.font = `500 34px ${body}`; ctx.fillText(`${fmt(first)} – ${fmt(last)}`, 80, 435);
    const stats = [[w.pct == null ? '–' : w.pct + '%', 'doses taken', w.sched ? `${w.taken} of ${w.sched}` : 'no medicines'], [String(w.tasks), 'tasks done', 'tasks & routines'], [`${w.active}/7`, 'active days', 'rest days count']];
    stats.forEach(([big, label, sub], i) => {
      const x = 80 + i * 315, y = 500;
      ctx.fillStyle = '#FFFFFF'; rr(ctx, x, y, 290, 270, 36); ctx.fill();
      ctx.fillStyle = i === 0 ? '#5E9E1A' : '#161C12'; ctx.font = `700 86px ${disp}`; ctx.fillText(big, x + 32, y + 120);
      ctx.fillStyle = '#161C12'; ctx.font = `700 32px ${body}`; ctx.fillText(label, x + 32, y + 180);
      ctx.fillStyle = '#59624F'; ctx.font = `500 26px ${body}`; ctx.fillText(sub, x + 32, y + 222);
    });
    ctx.fillStyle = '#FFFFFF'; rr(ctx, 80, 810, W - 160, 250, 36); ctx.fill();
    w.days.forEach((d, i) => {
      const cx = 80 + 70 + i * ((W - 300) / 6), cy = 900, f = d.sched ? d.taken / d.sched : null;
      ctx.fillStyle = d.rest ? '#C9D4F5' : f == null ? (d.tasks ? '#D9F79A' : '#E3E7DA') : f >= 1 ? '#7CC22B' : f > 0 ? '#C8EA8E' : '#F3D9D3';
      ctx.beginPath(); ctx.arc(cx, cy, 40, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#161C12'; ctx.font = `700 30px ${body}`; ctx.textAlign = 'center';
      ctx.fillText(d.rest ? 'R' : String(d.tasks), cx, cy + 11);
      ctx.fillStyle = '#59624F'; ctx.font = `600 26px ${body}`; ctx.fillText(dateOf(d.key).toLocaleDateString('en-IN', { weekday: 'short' }), cx, cy + 78);
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = '#59624F'; ctx.font = `500 24px ${body}`; ctx.fillText('Circles: green = all doses taken · number = tasks done · R = rest day', 110, 1032);
    ctx.fillStyle = '#1C3305'; rr(ctx, 80, 1095, W - 160, 150, 36); ctx.fill();
    ctx.fillStyle = '#B6EE55'; ctx.font = `700 30px ${body}`; ctx.fillText('MOMO says', 120, 1150);
    ctx.fillStyle = '#F2F4EC'; ctx.font = `500 32px ${body}`;
    const words = line(w).split(' '); let ln = '', y = 1200;
    words.forEach(wd => { if (ctx.measureText(ln + wd).width > W - 260) { ctx.fillText(ln, 120, y); ln = ''; y += 40; } ln += wd + ' '; }); ctx.fillText(ln, 120, y);
    ctx.fillStyle = '#59624F'; ctx.font = `500 24px ${body}`; ctx.fillText('Shared from the MOMENTUM app', 80, H - 50);
    return c;
  }
  async function share(btn) {
    const w = summary();
    if (btn) { btn.disabled = true; btn.textContent = 'Making your image…'; }
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { /* fine */ }
    const blob = await new Promise(r => weekImage(w).toBlob(r, 'image/png'));
    const file = new File([blob], `momentum-week-${w.days[6].key}.png`, { type: 'image/png' });
    if (btn) { btn.disabled = false; btn.textContent = '📤 Share with family'; }
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'My week with MOMENTUM', text: `My week: ${w.pct == null ? '' : w.pct + '% of doses, '}${w.tasks} tasks, ${w.active}/7 active days 💚` }); return 'shared'; }
    } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
    const a = U.el('a', { href: URL.createObjectURL(blob), download: file.name }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    M.UI.toast('Saved the image. Send it to your family on WhatsApp or anywhere.');
    return 'saved';
  }

  /* ---------------- rest day ---------------- */
  function askRest() {
    if (isRestDay()) {
      M.UI.sheet('End your rest day?', {
        text: 'Your tasks will come back for today.',
        options: [{ title: 'Yes, show my tasks', desc: 'You can still take one rest day later this week.', onPick: () => { M.Store.update(() => { delete M.Store.day().rest; }); M.Today.render(); } },
          { title: 'Keep resting', desc: 'Rest counts as progress too.' }]
      });
      return;
    }
    const used = restUsedThisWeek();
    if (used) {
      M.UI.sheet('Rest day already used', { text: `You took a rest day on ${dateOf(used).toLocaleDateString('en-IN', { weekday: 'long' })}. You get one each week, starting Monday. You can still move any task to tomorrow with Later, with no penalty.`, options: [{ title: 'Okay' }] });
      return;
    }
    M.UI.sheet('Take a rest day?', {
      text: 'Your tasks pause for today. Nothing is lost and your week still counts this day as active. Medicines are not paused: take them as prescribed.',
      options: [
        { title: 'Yes, rest today', desc: 'One rest day per week.', onPick: () => {
          M.Store.update(() => { M.Store.day().rest = true; });
          M.Today.brain && M.Today.brain.emote && M.Today.brain.emote('relaxing', { line: 'Rest day. Recharging is part of the plan.', duration: 2600 });
          M.Today.render();
        } },
        { title: 'Not now', desc: 'Keep today as usual.' }
      ]
    });
  }

  M.Week = {
    weekKey, summary, isRestDay, restUsedThisWeek, scheduledOn, share, weekImage,
    init() {
      $('btn-checkin').addEventListener('click', open);
      $('btn-rest').addEventListener('click', askRest);
      M.bus.on('store', M.util.batch(renderCard, 'today'));
      renderCard();
    },
    renderCard, open
  };
})(window.Momentum = window.Momentum || {});
