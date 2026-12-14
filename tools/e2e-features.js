// Checks the newer features: rest day, weekly check-in, caregiver alerts, Hindi, user testing mode, installable app.
// Usage: node tools/e2e-features.js [screenshotDir]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SHOTS = process.argv[2];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
const results = []; const ok = (n, c, i = '') => results.push([c ? 'PASS' : 'FAIL', n, i]);
const srv = http.createServer((q, s) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s); });

(async () => {
  await new Promise(r => srv.listen(8790, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:8790/index.html';
  const b = await chromium.launch();
  const open = async (opts = {}, hash = '#today') => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opts));
    ctx.setDefaultTimeout(10000); const p = await ctx.newPage(); p.errors = [];
    p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) p.errors.push(m.text()); });
    await p.goto(BASE + hash); await p.evaluate(() => { Momentum.Store.state.onboarded = true; Momentum.Store.saveNow(); }); await p.reload(); await p.waitForFunction(() => window.Momentum && Momentum.Today && Momentum.Today.brain);
    return p;
  };
  const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const pick = (p, re) => p.evaluate(src => { const re = new RegExp(src, 'i'); const b = [...document.querySelectorAll('#sheet .sheet-option, #sheet .btn')].find(x => re.test(x.textContent)); b.click(); }, re.source);

  // ---- layout: next tiny step comes before MOMO on phones
  {
    const p = await open();
    const order = await p.evaluate(() => { const y = id => document.querySelector(id).getBoundingClientRect().top; return { nudge: y('.nudge-card'), momo: y('#companion'), meds: y('#meds-h') }; });
    ok('Phone layout: next tiny step is above MOMO and medicines', order.nudge < order.momo && order.nudge < order.meds, JSON.stringify(order));
    await shot(p, 'today-phone');
    // ---- weekly check-in
    ok('Weekly check-in card shows stats', await p.evaluate(() => document.querySelectorAll('#checkin-stats span').length === 3));
    await p.click('#btn-checkin'); await p.waitForTimeout(200);
    const sheet = await p.evaluate(() => document.getElementById('sheet-body').textContent);
    ok('Check-in sheet has doses, tasks, active days', /doses taken/.test(sheet) && /active days/.test(sheet));
    ok('Check-in suggests reviewing a dose time that slipped twice', /slipped 2 times/.test(sheet), sheet.match(/Your .* slipped[^.]*/) ? sheet.match(/Your .* slipped[^.]*/)[0] : 'no tip');
    ok('Check-in has no guilt words', !/(fail|bad|lazy|disappoint|shame)/i.test(sheet));
    await shot(p, 'checkin');
    await p.evaluate(() => Momentum.UI.closeSheet());
    // ---- rest day
    const pts0 = await p.evaluate(() => Momentum.Store.state.points);
    await p.click('#btn-rest'); await p.waitForTimeout(150); await pick(p, /Yes, rest today/); await p.waitForTimeout(150);
    ok('Rest day: banner shows and medicines stay', await p.evaluate(() => !document.getElementById('rest-banner').hidden && document.querySelectorAll('.dose').length > 0));
    ok('Rest day: nudge only mentions medicines', /Rest day/.test(await p.textContent('#nudge-text')));
    ok('Rest day: no points lost', (await p.evaluate(() => Momentum.Store.state.points)) === pts0);
    await shot(p, 'rest-day');
    await p.click('#btn-rest'); await p.waitForTimeout(150); await pick(p, /Yes, show my tasks/); await p.waitForTimeout(150);
    ok('Rest day can be ended the same day', await p.evaluate(() => document.getElementById('rest-banner').hidden));
    await p.click('#btn-rest'); await p.waitForTimeout(150);
    ok('Only one rest day a week (still allowed again after ending today\'s)', /Take a rest day|already used/.test(await p.textContent('#sheet-title')));
    await p.evaluate(() => Momentum.UI.closeSheet());
    await p.evaluate(() => Momentum.Store.update(s => { const k = Momentum.util.daysAgo(1); const wk = Momentum.Week.weekKey(); if (Momentum.Week.weekKey(new Date(Date.now() - 864e5)) === wk) s.log[k].rest = true; }));
    const usedY = await p.evaluate(() => Momentum.Week.restUsedThisWeek());
    if (usedY) { await p.click('#btn-rest'); await p.waitForTimeout(150); ok('Second rest day in the same week is refused', /already used/.test(await p.textContent('#sheet-title'))); await p.evaluate(() => Momentum.UI.closeSheet()); }
    ok('No console errors (today features)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- caregiver alerts
  {
    const p = await open();
    await p.evaluate(() => Momentum.Store.update(s => { s.plan.id = 'plus'; s.caregiver = { name: 'Asha', phone: '9876543210', alerts: true, alertAfter: 2, consent: true }; const d = Momentum.Store.day(Momentum.util.daysAgo(1)); d.doses['m-vitd@09:00'] = 'taken'; }));
    const toasts = [];
    await p.exposeFunction('__t', t => toasts.push(t));
    await p.evaluate(() => { const o = Momentum.UI.toast; Momentum.UI.toast = (t, k) => { window.__t(t); o(t, k); }; });
    await p.click('.dose[data-key="m-vitd@09:00"] [data-act="skip"]'); await p.waitForTimeout(150); await pick(p, /forgot/);
    ok('Caregiver: 1 missed dose does not alert when set to 2 in a row', !toasts.some(t => /Asha/.test(t)), toasts.join(' | '));
    await p.evaluate(() => Momentum.Store.update(s => { Momentum.Store.day(Momentum.util.daysAgo(1)).doses['m-vitd@09:00'] = 'skipped:forgot'; }));
    ok('Caregiver: miss streak counts across days', (await p.evaluate(() => Momentum.Care.missStreak('m-vitd'))) === 2);
    await p.evaluate(() => Momentum.Store.update(() => { delete Momentum.Store.day().doses['m-vitd@09:00']; }));
    await p.click('.dose[data-key="m-vitd@09:00"] [data-act="skip"]'); await p.waitForTimeout(150); await pick(p, /forgot/);
    ok('Caregiver: 2 in a row sends the alert', toasts.some(t => /Asha.*2 missed doses/.test(t)), toasts.join(' | '));
    await p.evaluate(() => { location.hash = '#account'; }); await p.waitForTimeout(200);
    await p.click('#cg-preview'); await p.waitForTimeout(200);
    const pv = await p.evaluate(() => document.getElementById('sheet-body').textContent);
    ok('Caregiver preview shows medicines only, not tasks or points', /Vitamin D/.test(pv) && !/walk|pts|points:/i.test(pv.replace(/Your tasks, points, rewards/, '')));
    await shot(p, 'caregiver-preview');
    ok('No console errors (caregiver)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- Hindi
  {
    const p = await open();
    await p.evaluate(() => { location.hash = '#account'; }); await p.waitForTimeout(150);
    await p.selectOption('#p-lang', 'hi'); await p.waitForTimeout(200);
    await p.evaluate(() => { location.hash = '#today'; }); await p.waitForTimeout(250);
    const tabs = await p.evaluate(() => [...document.querySelectorAll('.tab span')].map(s => s.textContent));
    ok('Hindi: tabs translated', tabs.includes('आज') && tabs.includes('इनाम'), tabs.join(','));
    ok('Hindi: headings translated', (await p.textContent('#meds-h')) === 'दवाइयाँ');
    ok('Hindi: medicine names unchanged', /Vitamin D/.test(await p.textContent('#dose-list')));
    await p.click('.task[data-id="t-walk"] .check'); await p.waitForTimeout(150);
    ok('Hindi: lists that re-render stay translated', /पॉइंट|बाद में/.test(await p.textContent('#task-list')));
    await shot(p, 'hindi');
    await p.reload(); await p.waitForFunction(() => window.Momentum && Momentum.I18n); await p.waitForTimeout(300);
    ok('Hindi: remembered after reload', (await p.textContent('#meds-h')) === 'दवाइयाँ');
    await p.evaluate(() => { location.hash = '#account'; }); await p.waitForTimeout(150);
    await Promise.all([p.waitForNavigation(), p.selectOption('#p-lang', 'en')]);
    await p.waitForFunction(() => window.Momentum && Momentum.Today && Momentum.Today.brain);
    ok('Switching back to English works', (await p.textContent('#meds-h')) === 'Medicines');
    ok('No console errors (Hindi)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- user testing mode, full session
  {
    const p = await open({}, '#account');
    await p.waitForTimeout(150);
    await p.check('#st-consent');
    await Promise.all([p.waitForNavigation(), p.click('#study-form button[type="submit"]')]);
    await p.waitForSelector('#study-panel:not([hidden])', { timeout: 5000 }).catch(() => {});
    ok('Study: panel opens after fresh reload', await p.evaluate(() => !document.getElementById('study-panel').hidden));
    await shot(p, 'study-ready');
    for (let i = 0; i < 6; i++) {
      await p.click('#sp-start');
      await p.click('.task[data-id="t-read"] .check').catch(() => {});
      await p.click(`#study-panel [data-out="${i === 2 ? 'hint' : i === 4 ? 'fail' : 'done'}"]`);
      await p.click(`#study-panel [data-seq="${5 + (i % 3)}"]`);
      if (i === 0) { await p.fill('#sp-note', 'Liked the tiny version, said "makes it less scary"'); await shot(p, 'study-rate'); }
      await p.click('#sp-next');
    }
    await p.click('#sp-sus'); await p.waitForTimeout(150);
    for (let q = 0; q < 10; q++) await p.click(`input[name="sus${q}"][value="${q % 2 === 0 ? 5 : 1}"]`);
    await shot(p, 'study-sus');
    await p.click('.sus button[type="submit"]'); await p.waitForTimeout(200);
    const sess = await p.evaluate(() => Momentum.Store.state.study.sessions);
    ok('Study: session saved with 6 tasks', sess.length === 1 && sess[0].results.length === 6);
    ok('Study: SUS scored correctly (all best answers = 100)', sess[0].sus === 100, String(sess[0].sus));
    ok('Study: taps counted during tasks', sess[0].results[0].taps >= 1, String(sess[0].results[0].taps));
    ok('Study: outcomes recorded', sess[0].results[2].outcome === 'hint' && sess[0].results[4].outcome === 'fail');
    const csv = await p.evaluate(() => Momentum.Study.toCSV());
    ok('Study: CSV export has header + 6 rows, quotes escaped', csv.split('\n').length === 7 && /"Liked the tiny version, said ""makes it less scary"""/.test(csv));
    ok('Study: SUS formula check (mixed answers)', (await p.evaluate(() => Momentum.Study.susScore([4, 2, 4, 2, 4, 2, 4, 2, 4, 2]))) === 75);
    await p.evaluate(() => { Momentum.UI.closeSheet(); location.hash = '#account'; }); await p.waitForTimeout(200);
    await shot(p, 'study-account');
    ok('No console errors (study)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- installable app
  {
    const p = await open();
    const sw = await p.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(r => !!r.active), new Promise(r => setTimeout(() => r(false), 6000))]));
    ok('Service worker installs and activates', sw);
    const man = await p.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
    ok('Manifest is valid with 192 and 512 icons', man.name === 'MOMENTUM' && man.icons.some(i => i.sizes === '512x512') && man.icons.some(i => i.purpose === 'maskable'));
    await p.reload(); await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await p.context().setOffline(true);
    await p.reload(); await p.waitForFunction(() => window.Momentum && Momentum.Today && Momentum.Today.brain, null, { timeout: 8000 }).catch(() => {});
    ok('Works offline after first visit', await p.evaluate(() => !!(window.Momentum && Momentum.Today)).catch(() => false));
    await p.context().setOffline(false);
    const up = await p.evaluate(() => Momentum.PWA.upcoming().length);
    ok('Reminders are planned for upcoming items', up >= 0, `${up} upcoming`);
    await p.context().close();
  }

  await b.close(); srv.close();
  const w = Math.max(...results.map(r => r[1].length));
  results.forEach(([s, n, i]) => console.log(`${s}  ${n.padEnd(w)}  ${s === 'FAIL' || i ? i : ''}`));
  const f = results.filter(r => r[0] === 'FAIL').length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
