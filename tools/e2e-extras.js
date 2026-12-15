// The eight features added together: challenges, refills, the weekly report, mood, quick actions,
// limited-time offers and invites, the doctor PDF, and support quick answers + screenshots.
// Runs the app (and the admin console at /admin/) against the fake Supabase in tools/mock-supabase.js.
// Usage: node tools/e2e-extras.js [path-to-momentum-admin] [screenshotDir]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..');
const ADMIN = path.resolve(process.argv[2] || path.join(ROOT, '..', 'momentum-admin'));
const SHOTS = process.argv[3];
const MOCK = fs.readFileSync(path.join(__dirname, 'mock-supabase.js'));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
const results = []; const ok = (n, c, i = '') => results.push([c ? 'PASS' : 'FAIL', n, i]);
const srv = http.createServer((q, s) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  if (/supabase\.js$/.test(u)) { s.writeHead(200, { 'Content-Type': 'text/javascript' }); return s.end(MOCK); }
  let base = ROOT; if (u.startsWith('/admin/')) { base = ADMIN; u = u.slice(6); }
  if (u.endsWith('/')) u += 'index.html';
  const p = path.join(base, u);
  if (!p.startsWith(base) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s);
});
const PORT = 8794, BASE = `http://127.0.0.1:${PORT}`;
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };
const dk = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const ago = n => dk(new Date(Date.now() - n * 864e5));

/** A tiny real PNG (a red square), for the screenshot upload. */
function png(w, h) {
  const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return (~c) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w * 3 + 1) + 1 + x * 3] = 220;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
  await new Promise(r => srv.listen(PORT, '127.0.0.1', r));
  const b = await chromium.launch();
  const errs = [];
  const phone = async (init) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true }); ctx.setDefaultTimeout(10000);
    await ctx.route(/supabase\.co\/functions|fonts\.g/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    // record what the app puts on its icon
    await ctx.addInitScript(() => { window.__badge = []; navigator.setAppBadge = n => { window.__badge.push(n); return Promise.resolve(); }; navigator.clearAppBadge = () => { window.__badge.push(0); return Promise.resolve(); }; });
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    return p;
  };
  const db = p => p.evaluate(() => JSON.parse(localStorage.getItem('mockdb') || '{}'));
  const sheetOpts = p => p.evaluate(() => [...document.querySelectorAll('#sheet .sheet-option')].map(b => b.textContent.replace(/\s+/g, ' ').trim()));
  const pickOpt = (p, re) => p.evaluate(src => [...document.querySelectorAll('#sheet .sheet-option')].find(b => new RegExp(src).test(b.textContent)).click(), re.source);
  const toasts = p => p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | '));
  try {
    /* =================== on this phone, no account =================== */
    const p = await phone();
    await p.goto(BASE + '/index.html#today');
    await p.evaluate(() => { localStorage.setItem('mockdb', JSON.stringify({ auth: [], admins: [], rev: true, tables: {} })); Momentum.Store.state.onboarded = true; Momentum.Store.state.avatar.name = 'Priya'; Momentum.Store.saveNow(); });
    await p.reload(); await p.waitForFunction(() => window.Momentum && Momentum.Challenges && document.getElementById('ch-body').childElementCount);

    // ---- challenges
    await p.click('#ch-pick');
    const opts = await sheetOpts(p);
    ok('Challenges: five 7-day challenges with their bonus', opts.length >= 5 && /7-day streak · \+100 pts/.test(opts[0]) && opts.some(o => /Perfect medicine week · \+150/.test(o)), opts.join(' / '));
    await pickOpt(p, /Move 5 days/); await p.waitForTimeout(300);
    ok('Picking one shows its progress on Today', /Move 5 days/.test(await p.textContent('#ch-body')) && /0\/5 days · 6 days left/.test(await p.textContent('#ch-body')), await p.textContent('#ch-body'));
    await p.evaluate(() => { const S = Momentum.Store.state; S.challenges.active.start = Momentum.util.daysAgo(3); for (let i = 0; i < 4; i++) { const k = Momentum.util.daysAgo(i); S.log[k] = S.log[k] || { tasks: {}, doses: {} }; S.log[k].tasks['t-walk'] = 'done'; } Momentum.Store.save(); Momentum.Challenges.render(); });
    ok('Progress counts only days with a Fitness task', /4\/5 days · 3 days left/.test(await p.textContent('#ch-body')), await p.textContent('#ch-body'));
    ok('No claim button before the goal is met', !(await p.$('#ch-claim')));
    await p.evaluate(() => { const S = Momentum.Store.state; S.challenges.active.start = Momentum.util.daysAgo(4); const k = Momentum.util.daysAgo(4); S.log[k] = S.log[k] || { tasks: {}, doses: {} }; S.log[k].tasks['t-walk'] = 'done'; Momentum.Store.save(); Momentum.Challenges.render(); });
    await shot(p, 'x-challenge-ready');
    let pts = await p.evaluate(() => Momentum.Store.state.points);
    await p.evaluate(() => document.getElementById('ch-claim').click()); await p.waitForTimeout(400);
    ok('Claiming adds the bonus and celebrates', (await p.evaluate(() => Momentum.Store.state.points)) === pts + 100 && /Challenge won/.test(await p.textContent('#sheet-title')));
    await p.evaluate(() => Momentum.UI.closeSheet()); await p.waitForTimeout(250);
    await p.click('#ch-pick');
    ok('A won challenge waits 30 days before it can be won again', (await sheetOpts(p)).some(o => /Move 5 days.*Available again in 30 days/.test(o)));
    await pickOpt(p, /Early riser/); await p.waitForTimeout(250);
    await p.evaluate(() => { Momentum.Store.state.challenges.active.start = Momentum.util.daysAgo(8); Momentum.Store.save(); Momentum.Challenges.render(); });
    ok('An unfinished challenge ends kindly after 7 days', /Pick a challenge/.test(await p.textContent('#ch-body')) && /Early riser ended at 0\/5/.test(await toasts(p)));
    await p.evaluate(() => { const st = Momentum.Store.state; st.meds.forEach(m => { m.paused = true; }); Momentum.Store.save(); });
    await p.click('#ch-pick'); await pickOpt(p, /Perfect medicine week/); await p.waitForTimeout(250);
    ok('The medicine challenge needs a medicine first', !(await p.evaluate(() => Momentum.Store.state.challenges.active)) && /Add your medicines/.test(await toasts(p)));
    await p.evaluate(() => { Momentum.UI.closeSheet(); Momentum.Store.state.meds.forEach(m => { m.paused = false; }); Momentum.Store.save(); Momentum.Today.render(); });

    // ---- quick actions (the "✓ Taken" notification button, shortcuts, the icon badge)
    await p.evaluate(() => { location.hash = '#quick=dose:' + encodeURIComponent('m-vitd@09:00'); }); await p.waitForTimeout(900);
    ok('"✓ Taken" on a notification logs that dose', (await p.evaluate(() => Momentum.Store.day().doses['m-vitd@09:00'])) === 'taken' && (await p.evaluate(() => location.hash)) === '#today' && /Logged: Vitamin D/.test(await toasts(p)));
    await p.evaluate(() => { location.hash = '#quick=dose:' + encodeURIComponent('m-vitd@09:00'); }); await p.waitForTimeout(900);
    ok('…and doesn\'t log it twice', /already logged/.test(await toasts(p)));
    await p.evaluate(() => { location.hash = '#quick=dose:nope@10:00'; }); await p.waitForTimeout(900);
    ok('An unknown dose is refused politely', /isn't on today's schedule/.test(await toasts(p)));
    await p.evaluate(() => { location.hash = '#quick=doses'; }); await p.waitForTimeout(800);
    const dz = await sheetOpts(p);
    ok('"Log a dose" shortcut lists only today\'s doses not yet logged', /Log a dose/.test(await p.textContent('#sheet-title')) && dz.some(o => /Blood pressure tablet · 08:00/.test(o)) && !dz.some(o => /Vitamin D/.test(o)), dz.join(' / '));
    const badgeBefore = await p.evaluate(() => window.__badge[window.__badge.length - 1]);
    await pickOpt(p, /Blood pressure tablet · 08:00/); await p.waitForTimeout(500);
    const badgeAfter = await p.evaluate(() => window.__badge[window.__badge.length - 1]);
    ok('The app icon shows what\'s left today, and goes down', typeof badgeBefore === 'number' && badgeAfter === badgeBefore - 1, `${badgeBefore} → ${badgeAfter}`);
    const man = await (await p.request.get(BASE + '/manifest.webmanifest')).json();
    ok('Home-screen shortcuts include "Log a dose"', man.shortcuts.some(s => s.name === 'Log a dose' && /#quick=doses$/.test(s.url)) && man.shortcuts.length <= 4);

    // ---- refills
    await p.evaluate(() => { Momentum.Store.update(s => { s.meds.find(m => m.id === 'm-bp').stock = 4; }); Momentum.Today.render(); }); await p.waitForTimeout(200);
    ok('A low pill count shows "Refill in 2 days" on Today', /Refill in 2 days/.test(await p.textContent('#dose-list')));
    await p.click('#dose-list .chip-refill'); await p.waitForSelector('#sheet [data-n="30"]');
    ok('Tapping it opens "I got more"', /Refill Blood pressure tablet/.test(await p.textContent('#sheet-title')) && /You have 4 left/.test(await p.textContent('#sheet')));
    await shot(p, 'x-refill');
    await p.click('#sheet [data-n="30"]'); await p.waitForTimeout(300);
    const dbg30 = await p.evaluate(() => [Momentum.Store.state.meds.find(m => m.id === 'm-bp').stock, [...document.querySelectorAll('#dose-list .dose')].some(li => li.dataset.key.startsWith('m-bp@') && li.querySelector('.chip-refill'))]);
    ok('+30 updates the count and the chip goes away', dbg30[0] === 34 && !dbg30[1], JSON.stringify(dbg30)) || true;
    void ( 0);
    await p.evaluate(() => { location.hash = '#refill=m-vitd'; }); await p.waitForSelector('#refill-n');
    await p.fill('#refill-n', '15'); await p.click('.refill-other button[type=submit]'); await p.waitForTimeout(300);
    ok('A refill reminder opens the right medicine, and any amount can be added', (await p.evaluate(() => Momentum.Store.state.meds.find(m => m.id === 'm-vitd').stock)) === 4 - 1 + 15);
    await p.evaluate(() => { location.hash = '#refill=m-vitd'; }); await p.waitForSelector('#refill-n'); await p.fill('#refill-n', '-5'); await p.click('.refill-other button[type=submit]'); await p.waitForTimeout(250);
    const dbgN = [await p.evaluate(() => Momentum.Store.state.meds.find(m => m.id === 'm-vitd').stock), await toasts(p)];
    ok('Nonsense amounts are refused', dbgN[0] === 18 && !/-5/.test(dbgN[1]), JSON.stringify(dbgN));
    await p.evaluate(() => Momentum.UI.closeSheet());

    // ---- mood
    ok('Today asks "How are you feeling?" with five faces', /How are you feeling today/.test(await p.textContent('#mood-body')) && (await p.locator('[data-mood]').count()) === 5);
    const moodY = await p.evaluate(() => document.getElementById('mood-card').getBoundingClientRect().top), momoY = await p.evaluate(() => document.getElementById('companion').getBoundingClientRect().top);
    ok('On phones it sits near the top, above MOMO', moodY < momoY, `${moodY} vs ${momoY}`);
    await p.evaluate(() => { const S = Momentum.Store.state, U = Momentum.util; for (let i = 1; i <= 8; i++) { const k = U.daysAgo(i); S.log[k] = S.log[k] || { tasks: {}, doses: {} }; const walk = i % 2 === 0; if (walk) S.log[k].tasks['t-walk'] = 'done'; else delete S.log[k].tasks['t-walk']; S.log[k].mood = walk ? 5 : 2; } Momentum.Store.save(); });
    await p.click('[data-mood="4"]'); await p.waitForTimeout(300);
    ok('One tap logs today\'s mood', (await p.evaluate(() => Momentum.Store.day().mood)) === 4 && /Feeling good today/.test(await p.textContent('#mood-body')));
    ok('MOMO spots a pattern from your own days', /feel better on days you move/.test(await p.textContent('.mood-insight')), await p.textContent('#mood-body'));
    await shot(p, 'x-mood');
    await p.click('#mood-change');
    ok('Mood can be changed', (await p.evaluate(() => Momentum.Store.day().mood)) === undefined && (await p.locator('[data-mood]').count()) === 5);
    await p.evaluate(() => { const S = Momentum.Store.state, U = Momentum.util; [0, 1, 2].forEach(i => { S.log[U.daysAgo(i)].mood = 1; }); Momentum.Store.save(); Momentum.Mood.render(); });
    ok('Three low days in a row: a kind note and where to find support', /Tele-MANAS \(14416\)/.test(await p.textContent('.mood-care')));

    // ---- weekly report
    await p.evaluate(() => Momentum.Week.open()); await p.waitForSelector('[data-share]');
    ok('The week shows mood too', /Mood this week/.test(await p.textContent('.checkin-mood')));
    let dl = p.waitForEvent('download'); await p.click('[data-share]'); let file = await dl;
    const img = fs.readFileSync(await file.path());
    ok('"Share with family" makes a picture of the week', /^momentum-week-\d{4}-\d\d-\d\d\.png$/.test(file.suggestedFilename()) && img.slice(1, 4).toString() === 'PNG' && img.readUInt32BE(16) === 1080 && img.readUInt32BE(20) === 1350, file.suggestedFilename());
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'x-week-share.png'), img);
    await p.evaluate(() => Momentum.UI.closeSheet());
    await p.evaluate(() => { location.hash = '#settings'; }); await p.waitForTimeout(300);
    ok('Settings has a "Weekly report" switch, on by default', await p.isChecked('#p-weekly'));
    await p.click('#p-weekly + *', { force: true }).catch(() => p.evaluate(() => document.getElementById('p-weekly').click()));
    if (await p.isChecked('#p-weekly')) await p.evaluate(() => document.getElementById('p-weekly').click());
    ok('…and it can be turned off (the phone report respects it)', (await p.evaluate(() => Momentum.Store.state.settings.weeklyReport)) === false);
    await p.evaluate(() => { document.getElementById('p-weekly').click(); location.hash = '#today'; });

    // ---- doctor PDF
    await p.evaluate(() => document.getElementById('meds-h').scrollIntoView());
    await p.click('#meds-h + .head-links [data-report]'); await p.waitForSelector('#rp-go');
    ok('"Doctor report" asks for the name, the period and whether to include mood', (await p.inputValue('#rp-name')) === 'Priya' && (await p.locator('[data-days]').count()) === 3 && await p.isVisible('#rp-mood'));
    await shot(p, 'x-report-sheet');
    await p.fill('#rp-name', 'Priya Sharma'); await p.click('[data-days="14"]'); await p.check('#rp-mood');
    dl = p.waitForEvent('download', { timeout: 20000 }); await p.click('#rp-go'); file = await dl;
    const pdf = fs.readFileSync(await file.path());
    ok('It makes a real PDF, on the phone', /^momentum-medicine-report-\d{4}-\d\d-\d\d\.pdf$/.test(file.suggestedFilename()) && pdf.slice(0, 5).toString() === '%PDF-' && pdf.length > 30000, `${file.suggestedFilename()} ${pdf.length}`);
    ok('…in MOMENTUM\'s fonts', /Fredoka/.test(pdf.toString('latin1')) && /Figtree/.test(pdf.toString('latin1')));
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'x-report.pdf'), pdf);
    const rd = await p.evaluate(() => { const d = Momentum.Report.collect(14); return { days: d.keys.length, rows: d.rows.length, pct: d.pct, sched: d.sched, taken: d.taken }; });
    ok('The report covers the chosen days and every dose time', rd.days === 14 && rd.rows === 3 && rd.sched > 0 && rd.taken <= rd.sched, JSON.stringify(rd));
    ok('Settings → Your data can make it too', (await p.locator('.set-group [data-report]').count()) === 1);
    ok('No errors on this phone', !errs.length, errs.join(' | '));
    await p.context().close();

    /* =================== with accounts: verified points, offers, invites, support =================== */
    const A = { id: 'aaaaaaaa-0000-4000-8000-000000000001', email: 'priya@test.dev', created_at: new Date(Date.now() - 40 * 864e5).toISOString(), user_metadata: {} };
    const B = { id: 'bbbbbbbb-0000-4000-8000-000000000002', email: 'ravi@test.dev', created_at: new Date().toISOString(), user_metadata: {} };
    const seed = { auth: [{ email: A.email, password: 'goodpass123', user: A }, { email: B.email, password: 'goodpass123', user: B }, { email: 'admin@test.dev', password: 'adminpass123', user: { id: 'cccccccc-0000-4000-8000-000000000003', email: 'admin@test.dev', user_metadata: {} } }],
      admins: ['admin@test.dev'], rev: true,
      tables: { momentum_users: [], momentum_admin_log: [], momentum_admin_notes: [], momentum_announcements: [], momentum_settings: [{ id: 1, payout_pct: 50 }], momentum_tickets: [], momentum_ticket_msgs: [], momentum_admins: [], momentum_roles: [],
        momentum_points: [{ id: 1, user_id: A.id, at: new Date().toISOString(), day: ago(0), kind: 'opening', ref: 'opening', label: 'Opening balance', pts: 1000, status: 'ok', meta: {} }],
        momentum_rewards: [{ id: 'offer-cake', name: 'Free cake slice', partner: 'Bakery partners', kind: 'food', pts: 120, value_inr: 40, plus_only: false, limited: true, active: true, starts_on: ago(1), ends_on: ago(-3), stock: 2 },
          { id: 'offer-old', name: 'Old deal', partner: 'X', kind: 'food', pts: 10, value_inr: 5, limited: true, active: true, ends_on: ago(1), stock: null }] } };
    // five days of verified walks for Priya (the Move 5 days challenge)
    for (let i = 0; i < 5; i++) seed.tables.momentum_points.push({ id: 10 + i, user_id: A.id, at: new Date(Date.now() - i * 864e5).toISOString(), day: ago(i), kind: 'task', ref: `task:t-walk:${ago(i)}`, label: 'Walk', pts: 20, status: 'ok', meta: {} });
    const signIn = u => `localStorage.setItem('mock.session.momentum.auth', JSON.stringify({ user: ${JSON.stringify(u)}, access_token: 'x' }));`;
    const a = await phone();
    await a.goto(BASE + '/index.html#today');
    await a.evaluate(s => localStorage.setItem('mockdb', JSON.stringify(s)), seed);
    await a.evaluate(new Function(signIn(A) + `Momentum.Store.state.onboarded = true; Momentum.Store.state.avatar.name = 'Priya'; Momentum.Store.saveNow();`));
    await a.reload(); await a.waitForFunction(() => Momentum.Ledger && Momentum.Ledger.on && Momentum.Cloud.user);
    await a.waitForFunction(() => { const d = JSON.parse(localStorage.getItem('mockdb')); return d.tables.momentum_users.length > 0; });
    await a.waitForFunction(() => Momentum.Store.state.points === 1100, null, { timeout: 8000 }).catch(() => {});
    ok('Signed in: the balance is the verified one', (await a.evaluate(() => Momentum.Store.state.points)) === 1100, String(await a.evaluate(() => Momentum.Store.state.points)));

    // ---- a verified challenge
    await a.evaluate(() => { const S = Momentum.Store.state, U = Momentum.util; S.challenges = { active: { id: 'move5', start: U.daysAgo(4) }, won: {} }; for (let i = 0; i < 5; i++) { const k = U.daysAgo(i); S.log[k] = S.log[k] || { tasks: {}, doses: {} }; S.log[k].tasks['t-walk'] = 'done'; } Momentum.Store.save(); Momentum.Challenges.render(); });
    await a.evaluate(() => document.getElementById('ch-claim').click());
    await a.waitForFunction(() => /Challenge won/.test(document.getElementById('sheet-title').textContent), null, { timeout: 8000 }).catch(() => {});
    let d = await db(a);
    ok('The server checks the challenge against verified points before paying', d.tables.momentum_points.some(r => r.user_id === A.id && r.kind === 'challenge' && r.pts === 100) && (await a.evaluate(() => Momentum.Store.state.points)) === 1200);
    const again = await a.evaluate(async () => (await Momentum.Cloud.client.rpc('momentum_challenge_claim', { p_id: 'move5', p_start: Momentum.util.daysAgo(3) })).data);
    ok('…and won\'t pay the same challenge twice in a month', again.ok === false && /won this challenge recently/.test(again.reason), JSON.stringify(again));
    const early = await a.evaluate(async () => (await Momentum.Cloud.client.rpc('momentum_challenge_claim', { p_id: 'tasks25', p_start: Momentum.util.today() })).data);
    ok('…or one that isn\'t done yet', early.ok === false && /Not done yet/.test(early.reason));
    await a.evaluate(() => Momentum.UI.closeSheet()); await a.waitForTimeout(400);

    // ---- limited-time offers
    await a.evaluate(() => { location.hash = '#rewards'; }); await a.waitForSelector('#rw-offers:not([hidden]) .offer');
    const offerTxt = await a.textContent('#rw-offer-row');
    ok('Rewards shows limited-time offers with a countdown and how many are left', /Free cake slice/.test(offerTxt) && /Ends in 3 days/.test(offerTxt) && /Only 2 left/.test(offerTxt), offerTxt.replace(/\s+/g, ' '));
    ok('Ended offers are not shown', !/Old deal/.test(offerTxt));
    await shot(a, 'x-offers');
    await a.click('#rw-offer-row .offer .btn-primary'); await a.waitForSelector('#sheet .btn-primary');
    await a.evaluate(() => [...document.querySelectorAll('#sheet .btn-primary')].find(x => /Get coupon/.test(x.textContent)).click());
    await a.waitForFunction(() => /Enjoy your meal|Reward claimed/.test(document.getElementById('sheet-title').textContent), null, { timeout: 8000 });
    d = await db(a);
    ok('Claiming an offer is checked by the server and uses one up', d.tables.momentum_points.some(r => r.user_id === A.id && r.kind === 'redeem' && r.meta.reward === 'offer-cake') && d.tables.momentum_rewards.find(r => r.id === 'offer-cake').stock === 1);
    await a.evaluate(() => Momentum.UI.closeSheet()); await a.waitForTimeout(400);
    ok('…then it shows as claimed', /Claimed ✓/.test(await a.textContent('#rw-offer-row')));
    const twice = await a.evaluate(async () => (await Momentum.Cloud.client.rpc('momentum_redeem', { p_reward: 'offer-cake', p_ref: 'redeem:again' })).data);
    ok('…and can\'t be claimed twice', twice.ok === false && /already claimed/.test(twice.reason));

    // ---- invites
    await a.waitForSelector('#invite-code');
    const code = (await a.textContent('#invite-code')).trim();
    ok('Rewards shows your invite code', /^MOMO[0-9A-F]{5}$/.test(code), code);
    ok('An older account can\'t use a friend\'s code', !(await a.$('#invite-use')));
    await a.evaluate(() => document.getElementById('invite-card').scrollIntoView({ block: 'center' })); await shot(a, 'x-invite');
    const r = await phone();
    const share = async (from, to) => { const x = await db(from); await to.evaluate(v => localStorage.setItem('mockdb', v), JSON.stringify(x)); };
    await r.goto(BASE + '/index.html?ref=' + code.toLowerCase() + '#today');
    await share(a, r);
    await r.evaluate(() => { Momentum.Store.state.onboarded = true; Momentum.Store.saveNow(); });
    ok('A friend\'s link remembers the code until they have an account', (await r.evaluate(() => localStorage.getItem('momentum.refCode'))) === code && !/ref=/.test(await r.evaluate(() => location.href)));
    await r.evaluate(new Function(signIn(B)));
    await r.reload(); await r.waitForFunction(() => Momentum.Cloud.user);
    await r.waitForFunction(() => (JSON.parse(localStorage.getItem('mockdb')).tables.momentum_referrals || []).length === 1, null, { timeout: 8000 }).catch(() => {});
    d = await db(r);
    ok('Once they have an account, the code is used automatically', (d.tables.momentum_referrals || []).length === 1 && d.tables.momentum_referrals[0].referrer === A.id && d.tables.momentum_referrals[0].friend === B.id && !(await r.evaluate(() => localStorage.getItem('momentum.refCode'))));
    ok('No bonus before the friend has been active on 5 days', !d.tables.momentum_points.some(x => x.kind === 'referral'));
    await r.evaluate(() => { location.hash = '#rewards'; }); await r.waitForSelector('.invite-note');
    ok('The friend sees their welcome bonus is on its way', /200 bonus points arrive after 5 active days \(0\/5/.test(await r.textContent('.invite-note')), await r.textContent('.invite-note'));
    const self = await r.evaluate(async c => (await Momentum.Cloud.client.rpc('momentum_use_referral', { p_code: c })).data, code);
    ok('A code works once per person', self.ok === false && /already used/.test(self.reason));
    await r.evaluate(ids => { const x = JSON.parse(localStorage.getItem('mockdb')); for (let i = 0; i < 5; i++) { const k = new Date(Date.now() - i * 864e5); const day = k.getFullYear() + '-' + String(k.getMonth() + 1).padStart(2, '0') + '-' + String(k.getDate()).padStart(2, '0'); x.tables.momentum_points.push({ id: 900 + i, user_id: ids, at: k.toISOString(), day, kind: 'task', ref: 'task:t-read:' + day, label: 'Read', pts: 10, status: 'ok', meta: {} }); } localStorage.setItem('mockdb', JSON.stringify(x)); }, B.id);
    await share(r, a);
    await a.evaluate(() => Momentum.Referral.load(true)); await a.waitForTimeout(500);
    d = await db(a);
    ok('After 5 active days: 500 points to the inviter, 200 to the friend', d.tables.momentum_points.some(x => x.user_id === A.id && x.kind === 'referral' && x.pts === 500) && d.tables.momentum_points.some(x => x.user_id === B.id && x.kind === 'referral' && x.pts === 200) && /a friend you invited is now active/.test(await toasts(a)));
    ok('The invite card counts it', /1 joined · 1 bonus earned/.test(await a.textContent('.invite-stats')), await a.textContent('.invite-stats'));
    await a.evaluate(() => Momentum.Referral.load(true)); d = await db(a);
    ok('…and pays it only once', d.tables.momentum_points.filter(x => x.kind === 'referral').length === 2);
    await r.context().close();

    // ---- support: quick answers, then a chat with a screenshot
    await a.evaluate(() => { location.hash = '#account'; }); await a.waitForSelector('#sup-faq');
    await a.click('#sup-faq'); await a.waitForSelector('#faq-list');
    await a.fill('#faq-q', 'refill pills'); await a.waitForTimeout(150);
    ok('Quick answers find refills', /refill reminders/i.test(await a.textContent('#faq-list .faq-item summary')));
    await a.fill('#faq-q', 'zzzz qqqq'); await a.waitForTimeout(150);
    ok('…and say so when nothing matches', /No quick answer for that/.test(await a.textContent('#faq-list')));
    await a.fill('#faq-q', 'The app crashed'); await a.click('#faq-chat'); await a.waitForSelector('#sup-subj');
    ok('"Chat with us" carries over what they typed', (await a.inputValue('#sup-subj')) === 'The app crashed');
    await a.fill('#sup-msg', 'It closed when I opened Rewards');
    await a.setInputFiles('#sup-file', { name: 'screen.png', mimeType: 'image/png', buffer: png(60, 40) });
    ok('The form shows the chosen screenshot', /screen\.png/.test(await a.textContent('#sup-file-name')));
    await a.click('#sup-send'); await a.waitForSelector('#support-panel:not([hidden])');
    await a.waitForSelector('#sup-thread .sup-shot img[src]', { timeout: 8000 }).catch(() => {});
    d = await db(a);
    const shotMsg = d.tables.momentum_ticket_msgs.find(m => m.attachment);
    ok('The screenshot is saved privately in the person\'s own folder', !!shotMsg && shotMsg.attachment.startsWith(A.id + '/') && /\.jpg$/.test(shotMsg.attachment) && !!(d.storage || {})[shotMsg.attachment]);
    ok('…and shows in the chat', await a.evaluate(() => { const i = document.querySelector('#sup-thread .sup-shot img'); return !!(i && i.src && i.naturalWidth > 0); }));
    await a.setInputFiles('#sup-shot-in', { name: 'two.png', mimeType: 'image/png', buffer: png(30, 30) });
    await a.waitForFunction(() => document.querySelectorAll('#sup-thread .sup-shot').length === 2, null, { timeout: 8000 }).catch(() => {});
    ok('📎 in the chat sends another screenshot', (await a.locator('#sup-thread .sup-shot').count()) === 2);
    await a.setInputFiles('#sup-shot-in', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }); await a.waitForTimeout(300);
    ok('Only pictures can be sent', /isn't a picture/.test(await toasts(a)) && (await a.locator('#sup-thread .sup-shot').count()) === 2);
    await a.click('#sup-thread .sup-shot'); await a.waitForSelector('.shot-view img');
    ok('Tapping a screenshot opens it big', await a.isVisible('.shot-view img'));
    await shot(a, 'x-shot-view'); await a.click('.shot-view');
    await shot(a, 'x-support-shot');

    /* =================== admin console =================== */
    const adm = await (await b.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' })).newPage();
    adm.on('pageerror', e => errs.push(e.message));
    await adm.goto(BASE + '/admin/');
    await adm.evaluate(v => localStorage.setItem('mockdb', v), JSON.stringify(await db(a)));
    await adm.fill('#l-email', 'admin@test.dev'); await adm.fill('#l-pass', 'adminpass123'); await adm.click('#l-btn');
    await adm.waitForSelector('#app:not([hidden]) .stat', { timeout: 10000 }).catch(async e => { console.log('ADMIN', await adm.evaluate(() => document.body.innerText.slice(0, 400))); throw e; });
    await adm.click('a.nav[href="#/support"]'); await adm.click('[data-f="all"]').catch(() => {}); await adm.click('tr[data-t]'); await adm.waitForSelector('#thread .msg');
    await adm.waitForSelector('#thread .shot img[src]', { timeout: 8000 }).catch(() => {});
    ok('Support sees the screenshots in the ticket', (await adm.locator('#thread .shot img[src]').count()) === 2);
    await shot(adm, 'x-admin-shot');
    await adm.click('a.nav[href="#/offers"]'); await adm.waitForSelector('#offer-form');
    const offTxt = await adm.textContent('.main');
    ok('Offers & invites lists offers with what\'s left and how many were claimed', /Free cake slice/.test(offTxt) && /Old deal/.test(offTxt) && /ended/.test(offTxt) && /live/.test(offTxt));
    ok('…and who invited whom, and whether it was paid', /priya@test\.dev/.test(offTxt) && /ravi@test\.dev/.test(offTxt) && /paid/.test(offTxt));
    await adm.fill('#offer-form [name=name]', 'Diwali sweets box ₹100 off'); await adm.fill('#offer-form [name=partner]', 'Sweet shops');
    await adm.fill('#offer-form [name=pts]', '300'); await adm.fill('#offer-form [name=value]', '100'); await adm.fill('#offer-form [name=stock]', '50');
    await adm.click('#offer-form button[type=submit]'); await adm.waitForTimeout(600);
    d = await db(adm);
    const made = d.tables.momentum_rewards.find(o => /Diwali sweets/.test(o.name));
    ok('Publishing an offer saves it, limited and live, and logs it', !!made && made.limited && made.active && made.stock === 50 && made.pts === 300 && d.tables.momentum_admin_log.some(l => l.action === 'offer.created'));
    await shot(adm, 'x-admin-offers');
    await adm.evaluate(() => { window.confirm = () => true; });
    await adm.click(`[data-endoffer="${made.id}"]`); await adm.waitForTimeout(500);
    d = await db(adm);
    ok('"End now" stops it', d.tables.momentum_rewards.find(o => o.id === made.id).active === false);
    ok('No errors anywhere', !errs.length, errs.join(' | '));
  } catch (e) { ok('Test run finished', false, e.message.split('\n')[0]); }
  await b.close(); srv.close();
  const w = Math.max(...results.map(x => x[1].length));
  results.forEach(([s, n, i]) => console.log(`${s}  ${n.padEnd(w)}  ${s === 'FAIL' ? i : ''}`));
  const f = results.filter(x => x[0] === 'FAIL').length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})();
