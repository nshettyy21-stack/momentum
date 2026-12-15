/* Doctor report: a PDF of your medicine history in MOMENTUM's look (lime, MOMO, Fredoka and Figtree).
   Made on the phone (nothing is uploaded), for the last 14, 30 or 90 days: adherence for each medicine,
   a day-by-day grid, missed and skipped doses with reasons, pills left, and optionally mood.
   jsPDF and the fonts load only when someone makes a report. */
(function (M) {
  'use strict';
  const U = M.util;
  const S = () => M.Store.state;
  const C = { ink: [22, 28, 18], ink2: [89, 98, 79], line: [220, 226, 208], lime: [168, 227, 75], limeDeep: [94, 158, 26], limeSoft: [236, 246, 220], bg: [242, 244, 236],
    taken: [124, 194, 43], missed: [229, 83, 61], skipped: [245, 190, 46], doctor: [140, 150, 255], none: [255, 255, 255] };
  const REASON = { doctor: 'Doctor advised', forgot: 'Forgot or missed', out: 'Ran out', other: 'Other reason' };
  const MOOD = ['', 'Low', 'Not great', 'Okay', 'Good', 'Great'];

  let lib = null;
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); }); }
  async function b64(url) {
    const b = new Uint8Array(await (await fetch(url)).arrayBuffer()); let s = '';
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  }
  async function ready() {
    if (!lib) {
      if (!window.jspdf) await loadScript('js/vendor/jspdf.umd.min.js');
      const [r, bd, h] = await Promise.all(['fonts/pdf/figtree-400.ttf', 'fonts/pdf/figtree-700.ttf', 'fonts/pdf/fredoka-600.ttf'].map(b64));
      lib = { jsPDF: window.jspdf.jsPDF, fonts: { r, bd, h } };
    }
    const doc = new lib.jsPDF({ unit: 'mm', format: 'a4' });
    doc.addFileToVFS('Figtree-Regular.ttf', lib.fonts.r); doc.addFont('Figtree-Regular.ttf', 'Figtree', 'normal');
    doc.addFileToVFS('Figtree-Bold.ttf', lib.fonts.bd); doc.addFont('Figtree-Bold.ttf', 'Figtree', 'bold');
    doc.addFileToVFS('Fredoka.ttf', lib.fonts.h); doc.addFont('Fredoka.ttf', 'Fredoka', 'normal');
    return doc;
  }

  /* ---------- the numbers ---------- */
  const dayDate = k => new Date(k + 'T12:00:00');
  const fmtD = (k, o) => dayDate(k).toLocaleDateString('en-IN', o || { day: 'numeric', month: 'short' });
  function collect(days) {
    const today = U.today(), now = new Date(), hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const keys = []; for (let i = days - 1; i >= 0; i--) keys.push(U.daysAgo(i));
    const rows = [], events = [];
    S().meds.forEach(m => (m.times || []).slice().sort().forEach(t => {
      const key = m.id + '@' + t, cells = keys.map(k => {
        const v = ((S().log[k] || {}).doses || {})[key];
        if (m.addedOn && m.addedOn > k) return null;                      // before it was added
        if (!v && m.paused) return null;                                  // paused, nothing logged
        if (v === 'taken') return 'taken';
        if (v && v.startsWith('skipped:')) return 'skip:' + v.slice(8);
        if (k === today && t > hm) return null;                           // later today
        return 'missed';
      });
      cells.forEach((c, i) => { if (c && c !== 'taken') events.push({ k: keys[i], med: m, t, c }); });
      rows.push({ med: m, t, cells });
    }));
    const per = S().meds.map(m => {
      const mine = rows.filter(r => r.med === m), all = mine.flatMap(r => r.cells).filter(Boolean);
      const taken = all.filter(c => c === 'taken').length, advised = all.filter(c => c === 'skip:doctor').length, sched = all.length - advised;
      return { m, sched, taken, missed: all.filter(c => c === 'missed').length, skipped: all.filter(c => c.startsWith('skip:')).length, advised, pct: sched ? Math.round(taken / sched * 100) : null };
    }).filter(x => x.sched || x.advised || !x.m.paused);
    const sched = per.reduce((s, x) => s + x.sched, 0), taken = per.reduce((s, x) => s + x.taken, 0);
    const moods = keys.map(k => (S().log[k] || {}).mood).map(v => typeof v === 'number' ? v : null);
    return { keys, rows, per, events: events.sort((a, b) => a.k < b.k ? -1 : 1), sched, taken, pct: sched ? Math.round(taken / sched * 100) : null,
      missed: per.reduce((s, x) => s + x.missed, 0), skipped: per.reduce((s, x) => s + x.skipped, 0), advised: per.reduce((s, x) => s + x.advised, 0), moods };
  }

  /* ---------- drawing ---------- */
  function momo(doc, cx, cy, r) {
    doc.setFillColor(124, 194, 43); doc.ellipse(cx, cy, r, r * .95, 'F');
    doc.setFillColor(217, 247, 154); doc.ellipse(cx - r * .32, cy - r * .38, r * .32, r * .22, 'F');
    doc.setDrawColor(62, 110, 16); doc.setLineWidth(r * .09); doc.setLineCap('round');
    doc.line(cx, cy - r * .93, cx + r * .2, cy - r * 1.28);
    doc.setFillColor(28, 51, 5); doc.ellipse(cx - r * .33, cy - r * .06, r * .1, r * .14, 'F'); doc.ellipse(cx + r * .33, cy - r * .06, r * .1, r * .14, 'F');
    doc.setDrawColor(28, 51, 5); doc.setLineWidth(r * .08);
    const pts = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * (.18 + .64 * i / 10); pts.push([cx + Math.cos(a) * r * .32, cy + r * .12 + Math.sin(a) * r * .3]); }
    for (let i = 1; i < pts.length; i++) doc.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
  }
  function text(doc, s, x, y, o) {
    o = o || {};
    doc.setFont(o.font || 'Figtree', o.bold ? 'bold' : 'normal'); doc.setFontSize(o.size || 10); doc.setTextColor(...(o.color || C.ink));
    doc.text(String(s), x, y, { align: o.align || 'left', maxWidth: o.max });
  }
  function footer(doc, made) {
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      doc.setDrawColor(...C.line); doc.setLineWidth(.3); doc.line(14, 284, 196, 284);
      text(doc, `MOMENTUM · Self-reported medicine log, not a medical record · Made ${made}`, 14, 289, { size: 7.5, color: C.ink2 });
      text(doc, `Page ${i} of ${n}`, 196, 289, { size: 7.5, color: C.ink2, align: 'right' });
    }
  }

  async function build(opts) {
    const days = opts.days || 30, d = collect(days), doc = await ready();
    const W = 210, L = 14, R = 196;
    const made = new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    // header band
    doc.setFillColor(...C.limeSoft); doc.rect(0, 0, W, 44, 'F');
    doc.setFillColor(...C.lime); doc.circle(W - 8, 4, 30, 'F');
    doc.setFillColor(205, 238, 150); doc.circle(W - 40, 40, 10, 'F');
    momo(doc, 24, 21, 9);
    text(doc, 'MOMENTUM', 38, 19, { font: 'Fredoka', size: 18 });
    text(doc, 'Medicine history', 38, 26.5, { size: 11, color: C.ink2 });
    text(doc, opts.name ? opts.name : 'Medicine report', L, 58, { font: 'Fredoka', size: 22 });
    text(doc, `${fmtD(d.keys[0], { day: 'numeric', month: 'short', year: 'numeric' })} – ${fmtD(d.keys[d.keys.length - 1], { day: 'numeric', month: 'short', year: 'numeric' })}  (${days} days)`, L, 65.5, { size: 10.5, color: C.ink2 });

    // summary boxes
    const boxes = [[d.pct == null ? '–' : d.pct + '%', 'Doses taken', d.sched ? `${d.taken} of ${d.sched} scheduled` : 'No doses scheduled'],
      [String(d.missed), 'Missed', 'Not logged as taken'], [String(d.skipped - d.advised), 'Skipped', 'With a reason, see below'], [String(d.advised), 'Doctor advised', 'Skipped on advice']];
    const bw = (R - L - 9) / 4;
    boxes.forEach(([big, label, sub], i) => {
      const x = L + i * (bw + 3), y = 72;
      doc.setFillColor(255, 255, 255); doc.setDrawColor(...C.line); doc.setLineWidth(.35); doc.roundedRect(x, y, bw, 25, 3, 3, 'FD');
      text(doc, big, x + 4, y + 10.5, { font: 'Fredoka', size: 17, color: i === 0 ? C.limeDeep : i === 1 && d.missed ? C.missed : C.ink });
      text(doc, label, x + 4, y + 17, { bold: true, size: 9 });
      text(doc, sub, x + 4, y + 21.5, { size: 7.5, color: C.ink2 });
    });

    // medicines table
    let y = 108;
    text(doc, 'Medicines', L, y, { font: 'Fredoka', size: 13 }); y += 4;
    const cols = [[L, 'Medicine'], [L + 52, 'Dose'], [L + 80, 'Times'], [L + 108, 'Note'], [L + 140, 'Left'], [L + 156, 'Taken']];
    doc.setFillColor(...C.ink); doc.roundedRect(L, y, R - L, 7, 1.5, 1.5, 'F');
    cols.forEach(([x, h]) => text(doc, h, x + 2, y + 4.8, { bold: true, size: 8.5, color: [242, 244, 236] }));
    y += 7;
    d.per.forEach((p, i) => {
      const m = p.m, h = 9;
      if (i % 2 === 0) { doc.setFillColor(...C.limeSoft); doc.rect(L, y, R - L, h, 'F'); }
      text(doc, m.name + (m.paused ? ' (paused)' : ''), L + 2, y + 5.8, { bold: true, size: 9, max: 49 });
      text(doc, m.dose || '', L + 54, y + 5.8, { size: 8.5, max: 26 });
      text(doc, (m.times || []).join(', '), L + 82, y + 5.8, { size: 8.5, max: 26 });
      text(doc, m.note || '–', L + 110, y + 5.8, { size: 8.5, max: 30, color: C.ink2 });
      text(doc, typeof m.stock === 'number' ? String(m.stock) : '–', L + 142, y + 5.8, { size: 8.5 });
      text(doc, p.pct == null ? '–' : `${p.taken}/${p.sched}  (${p.pct}%)`, L + 158, y + 5.8, { bold: true, size: 8.5, color: p.pct != null && p.pct < 80 ? C.missed : C.ink });
      y += h;
    });
    if (!d.per.length) { text(doc, 'No medicines added.', L + 2, y + 6, { size: 9, color: C.ink2 }); y += 9; }

    // day-by-day grid
    y += 9;
    const newPage = need => { if (y + need > 278) { doc.addPage(); y = 20; } };
    newPage(30);
    text(doc, 'Day by day', L, y, { font: 'Fredoka', size: 13 }); y += 3;
    const labelW = 46, cw = Math.min(4.6, (R - L - labelW) / d.keys.length), ch = 4.6;
    const head = () => {
      d.keys.forEach((k, i) => { const dt = dayDate(k); if (d.keys.length <= 31 || dt.getDate() === 1 || dt.getDay() === 1) text(doc, String(dt.getDate()), L + labelW + i * cw + cw / 2, y + 3.4, { size: 6, color: C.ink2, align: 'center' }); });
      y += 5;
    };
    head();
    d.rows.forEach(r => {
      if (!r.cells.some(Boolean)) return;
      newPage(ch + 2); if (y === 20) head();
      text(doc, `${r.med.name} ${r.t}`, L, y + 3.5, { size: 7.5, max: labelW - 2 });
      r.cells.forEach((c, i) => {
        const x = L + labelW + i * cw;
        const col = !c ? null : c === 'taken' ? C.taken : c === 'missed' ? C.missed : c === 'skip:doctor' ? C.doctor : C.skipped;
        if (col) { doc.setFillColor(...col); doc.roundedRect(x + .35, y + .35, cw - .7, ch - .7, .6, .6, 'F'); }
        else { doc.setDrawColor(...C.line); doc.setLineWidth(.2); doc.roundedRect(x + .35, y + .35, cw - .7, ch - .7, .6, .6, 'S'); }
      });
      y += ch + .6;
    });
    y += 3; newPage(8);
    [[C.taken, 'Taken'], [C.missed, 'Missed'], [C.skipped, 'Skipped'], [C.doctor, 'Doctor advised'], [null, 'Not scheduled']].forEach(([col, l], i) => {
      const x = L + i * 34;
      if (col) { doc.setFillColor(...col); doc.roundedRect(x, y, 3.6, 3.6, .6, .6, 'F'); } else { doc.setDrawColor(...C.line); doc.roundedRect(x, y, 3.6, 3.6, .6, .6, 'S'); }
      text(doc, l, x + 5.5, y + 3, { size: 8, color: C.ink2 });
    });
    y += 11;

    // missed and skipped doses
    newPage(20);
    text(doc, 'Missed and skipped doses', L, y, { font: 'Fredoka', size: 13 }); y += 6;
    if (!d.events.length) { text(doc, 'None in this period.', L, y, { size: 9, color: C.ink2 }); y += 6; }
    d.events.slice(-60).forEach(e => {
      newPage(6);
      const why = e.c === 'missed' ? 'Missed' : 'Skipped: ' + (REASON[e.c.slice(5)] || 'Other reason');
      text(doc, fmtD(e.k, { weekday: 'short', day: 'numeric', month: 'short' }), L, y, { size: 8.5, color: C.ink2 });
      text(doc, `${e.med.name} (${e.t})`, L + 30, y, { size: 8.5, bold: true, max: 90 });
      text(doc, why, L + 125, y, { size: 8.5, color: e.c === 'missed' ? C.missed : C.ink });
      y += 5;
    });
    if (d.events.length > 60) { text(doc, `…and ${d.events.length - 60} earlier.`, L, y, { size: 8, color: C.ink2 }); y += 5; }

    // mood (only when chosen)
    const moodDays = d.moods.filter(v => v != null);
    if (opts.mood && moodDays.length) {
      y += 6; newPage(40);
      text(doc, 'Mood (self-reported)', L, y, { font: 'Fredoka', size: 13 });
      const avg = moodDays.reduce((s, v) => s + v, 0) / moodDays.length;
      text(doc, `Average: ${MOOD[Math.round(avg)]} · ${moodDays.length} day${moodDays.length === 1 ? '' : 's'} logged (1 = low, 5 = great)`, L + 52, y, { size: 8.5, color: C.ink2 });
      y += 4;
      const gx = L + labelW, gh = 20, step = cw;
      doc.setDrawColor(...C.line); doc.setLineWidth(.2); [1, 3, 5].forEach(v => { const yy = y + gh - (v - 1) / 4 * gh; doc.line(gx, yy, gx + step * d.keys.length, yy); text(doc, MOOD[v], gx - 2, yy + 1, { size: 6.5, color: C.ink2, align: 'right' }); });
      d.moods.forEach((v, i) => { if (v == null) return; const x = gx + i * step + step / 2, yy = y + gh - (v - 1) / 4 * gh; doc.setFillColor(...(v >= 4 ? C.taken : v === 3 ? C.skipped : C.missed)); doc.circle(x, yy, 1.1, 'F'); });
      y += gh + 6;
    }

    // notes for the visit
    newPage(36); y += 4;
    doc.setFillColor(...C.bg); doc.roundedRect(L, y, R - L, 30, 3, 3, 'F');
    text(doc, 'Notes and questions for my doctor', L + 4, y + 7, { bold: true, size: 9.5 });
    doc.setDrawColor(...C.line); doc.setLineWidth(.3); [15, 21, 27].forEach(o => doc.line(L + 4, y + o, R - 4, y + o));
    footer(doc, made);
    return { doc, data: d };
  }

  async function save(opts) {
    const { doc } = await build(opts);
    const blob = doc.output('blob'), name = `momentum-medicine-report-${U.today()}.pdf`;
    const file = new File([blob], name, { type: 'application/pdf' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'My medicine report' }); return 'shared'; } }
    catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
    const a = U.el('a', { href: URL.createObjectURL(blob), download: name }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    M.UI.toast('Report saved. Open it from your downloads.');
    return 'saved';
  }

  /** Ask a few things, then make the PDF. */
  function open() {
    if (!S().meds.length) return M.UI.toast('Add your medicines first, then you can make a report.');
    const hasMood = Object.values(S().log).some(l => typeof l.mood === 'number');
    const node = U.el('div', { class: 'report-form' });
    node.innerHTML = `<p class="muted">A PDF of your medicine history to show your doctor: what you took, missed and skipped, and why. It's made on your phone; nothing is uploaded.</p>
      <div class="field"><label for="rp-name">Name on the report</label><input id="rp-name" type="text" maxlength="60" autocomplete="name" placeholder="Your full name"></div>
      <div class="field"><span class="small">Period</span><div class="chips" role="group" aria-label="Period">${[14, 30, 90].map(n => `<button class="chip" type="button" data-days="${n}" aria-pressed="${n === 30}">${n} days</button>`).join('')}</div></div>
      ${hasMood ? '<label class="check-row"><input type="checkbox" id="rp-mood"> Include my mood check-ins</label>' : ''}
      <div class="row"><button class="btn btn-primary" type="button" id="rp-go">📄 Make PDF</button></div>`;
    node.querySelector('#rp-name').value = (S().avatar && S().avatar.name) || '';
    let days = 30;
    node.querySelectorAll('[data-days]').forEach(b => b.addEventListener('click', () => { days = +b.dataset.days; node.querySelectorAll('[data-days]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
    node.querySelector('#rp-go').addEventListener('click', async e => {
      const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Making your PDF…';
      try { await save({ days, name: node.querySelector('#rp-name').value.trim(), mood: !!(node.querySelector('#rp-mood') || {}).checked }); M.UI.closeSheet(); }
      catch (err) { btn.disabled = false; btn.textContent = '📄 Make PDF'; M.UI.toast('Couldn\'t make the PDF. Check your connection and try again.'); }
    });
    M.UI.sheet('Doctor report', { node });
  }

  M.Report = {
    build, save, open, collect,
    init() { document.querySelectorAll('[data-report]').forEach(b => b.addEventListener('click', open)); }
  };
})(window.Momentum = window.Momentum || {});
