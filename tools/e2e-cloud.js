// Accounts + admin console, end to end, against a fake Supabase (tools/mock-supabase.js).
// Serves the app at / and the admin console at /admin/ on one origin so both share the fake database.
// Usage: node tools/e2e-cloud.js [path-to-momentum-admin] [screenshotDir]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const ADMIN = path.resolve(process.argv[2] || path.join(ROOT, '..', 'momentum-admin'));
const SHOTS = process.argv[3];
const MOCK = fs.readFileSync(path.join(__dirname, 'mock-supabase.js'));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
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
const PORT = 8793, BASE = `http://127.0.0.1:${PORT}`;
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };

(async () => {
  await new Promise(r => srv.listen(PORT, '127.0.0.1', r));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' }); ctx.setDefaultTimeout(10000);
  await ctx.route(/supabase\.co\/functions/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"error":"Requested function was not found"}' }));
  const errs = [];
  const page = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|favicon/.test(m.text())) errs.push(m.text()); }); return p; };
  const db = p => p.evaluate(() => JSON.parse(localStorage.getItem('mockdb') || '{}'));
  try {
    /* ---------- user signs up in the app ---------- */
    const app = await page();
    await app.goto(BASE + '/index.html#today');
    await app.evaluate(() => localStorage.setItem('mockdb', JSON.stringify({ auth: [], admins: ['admin@test.dev'], rev: true, tables: { momentum_users: [], momentum_admin_log: [], momentum_admin_notes: [], momentum_announcements: [], momentum_settings: [{ id: 1, spot_check_pct: 0 }] } })));
    await app.waitForSelector('#onboard:not([hidden])');
    await app.click('[data-ob="next"]');
    ok('Setup asks to create an account', /Create your account/.test(await app.textContent('#ob-title')));
    await app.fill('#ob-email', 'priya@test.dev'); await app.fill('#ob-pass', 'goodpass123');
    await app.click('#ob-acct-btn');
    ok('Sign-up asks for consent to the privacy notice', /agree to the privacy notice/.test(await app.textContent('#ob-err')));
    await app.click('.consent a[data-privacy]');
    await app.waitForSelector('#privacy-page:not([hidden])');
    ok('Privacy notice opens from sign-up as a full page, on top', /Who can see it/.test(await app.textContent('#privacy-page')) && /Delete my account data/.test(await app.textContent('#privacy-page')) && await app.evaluate(() => { const r = document.querySelector('#privacy-page .privacy').getBoundingClientRect(); return !!document.elementFromPoint(r.left + 20, r.top + 20).closest('#privacy-page'); }));
    const pps = await app.evaluate(() => { const p = document.getElementById('privacy-page'); p.scrollTop = 99999; return { scrolled: p.scrollTop > 200, head: document.elementFromPoint(innerWidth / 2, 20).closest('.pp-head') !== null }; });
    ok('The privacy page scrolls, and Back stays visible', pps.scrolled && pps.head, JSON.stringify(pps));
    await app.click('.pp-head [aria-label="Close"]'); await app.waitForSelector('#privacy-page', { state: 'hidden' });
    ok('Closing the privacy page goes back to sign-up', await app.isVisible('#ob-consent'));
    await app.check('#ob-consent');
    await app.fill('#ob-pass', 'short'); await app.click('#ob-acct-btn');
    ok('Short password is rejected', /8 characters/.test(await app.textContent('#ob-err')));
    await app.fill('#ob-pass', 'goodpass123'); await app.click('#ob-acct-btn');
    await app.waitForSelector('#ob-name');
    await app.fill('#ob-name', 'Priya'); await app.click('[data-ob="next"]');
    await app.click('[data-ob="next"]'); await app.click('[data-ob="next"]');
    await app.click('[data-start="sample"]'); await app.click('[data-ob="next"]');
    await app.waitForSelector('#onboard', { state: 'hidden' });
    await app.click('.task[data-id="t-walk"] .check');
    await app.waitForFunction(() => { const d = JSON.parse(localStorage.getItem('mockdb')); const r = d.tables.momentum_users[0]; return r && r.data && r.data.log && Object.values(r.data.log).some(l => l.tasks && l.tasks['t-walk'] === 'done'); }, null, { timeout: 8000 });
    let d = await db(app), row = d.tables.momentum_users[0];
    ok('Account row is saved with the user\'s data', row.email === 'priya@test.dev' && row.name === 'Priya' && row.points === 1260 && row.data.avatar.name === 'Priya', `${row.email} ${row.name} ${row.points}`);
    await app.goto(BASE + '/index.html#account');
    ok('Account page shows the signed-in email', /priya@test\.dev/.test(await app.textContent('#acct-body')));

    /* ---------- admin ---------- */
    const adm = await page();
    await adm.goto(BASE + '/admin/');
    await adm.click('#l-switch'); await adm.fill('#l-email', 'nobody@test.dev'); await adm.fill('#l-pass', 'password123'); await adm.click('#l-btn');
    await adm.waitForSelector('#l-err:not([hidden])');
    ok('Non-admin is refused', /does not have admin access/.test(await adm.textContent('#l-err')));
    await adm.goto(BASE + '/admin/'); await adm.click('#l-switch');
    await adm.fill('#l-email', 'admin@test.dev'); await adm.fill('#l-pass', 'adminpass123'); await adm.click('#l-btn');
    await adm.waitForSelector('#app:not([hidden]) .stat');
    ok('Admin sees the overview', (await adm.locator('.stat').count()) >= 6);
    await shot(adm, 'admin-overview');
    await adm.click('a.nav[href="#/users"]');
    await adm.waitForSelector('.crumbs:has-text("~/users")');
    ok('Admin sees the user in the list', /priya@test\.dev/.test(await adm.textContent('tbody')));
    await adm.click('tr.click');
    await adm.waitForSelector('.u-head');
    for (const t of ['overview', 'timeline', 'notes', 'points', 'tasks', 'meds', 'log', 'rewards', 'wardrobe', 'settings', 'admin', 'raw']) {
      await adm.click(`.tab[data-tab="${t}"]`);
      await adm.waitForSelector(`.tab[data-tab="${t}"][aria-selected="true"]`);
    }
    ok('Every user tab opens', true);
    await adm.click('.tab[data-tab="meds"]');
    ok('Medicines tab lists the user\'s medicines', /Blood pressure tablet/.test(await adm.textContent('#u-body')));
    await adm.click('.tab[data-tab="log"]');
    ok('Daily log shows the task done today', /15-minute walk: done/.test(await adm.textContent('#u-body')));
    await shot(adm, 'admin-user');

    await adm.click('[data-act="points"]'); await adm.fill('.modal input[name="n"]', '100'); await adm.fill('.modal input[name="why"]', 'Thanks for testing'); await adm.click('.modal button[type="submit"]');
    await adm.waitForSelector('.modal-bg', { state: 'detached' });
    await adm.fill('#cmd', 'plan priya plus'); await adm.press('#cmd', 'Enter');
    await adm.waitForFunction(() => /plan · priya@test\.dev/.test(document.getElementById('term-out').textContent));
    await adm.click('.tab[data-tab="tasks"]');
    await adm.click('[data-edit="t-read"]'); await adm.fill('.modal input[name="title"]', 'Read 5 pages'); await adm.click('.modal button[type="submit"]');
    await adm.waitForSelector('.modal-bg', { state: 'detached' });
    d = await db(adm); row = d.tables.momentum_users[0];
    ok('Admin edits are saved with a new revision', row.points === 1360 && row.plan === 'plus' && row.admin_rev === 3 && row.data.tasks.find(t => t.id === 't-read').title === 'Read 5 pages', `${row.points} ${row.plan} rev ${row.admin_rev}`);
    ok('Every admin change is in the admin log', d.tables.momentum_admin_log.filter(a => a.action !== 'admin.login').map(a => a.action).join(',') === 'points,plan,task.edit', d.tables.momentum_admin_log.map(a => a.action).join(','));
    ok('Admin logins are logged', d.tables.momentum_admin_log.some(a => a.action === 'admin.login' && a.admin_email === 'admin@test.dev'));
    await adm.fill('#cmd', 'points nobody 5'); await adm.press('#cmd', 'Enter');
    ok('Terminal reports unknown users', /no user matches "nobody"/.test(await adm.textContent('#term-out')));
    await adm.fill('#cmd', 'help'); await adm.press('#cmd', 'Enter');
    ok('Terminal help lists commands', /points <email>/.test(await adm.textContent('#term-out')));
    for (const v of ['insights', 'support', 'news', 'activity', 'rewards', 'medicines', 'audit', 'team', 'settings', 'setup']) { await adm.click(`a.nav[href="#/${v}"]`); await adm.waitForSelector('.crumbs:has-text("~/' + v + '")'); }
    ok('Every admin page opens', true);
    await adm.click('a.nav[href="#/audit"]'); await adm.waitForSelector('.crumbs:has-text("~/audit")');
    ok('Admin log page shows changes', /task\.edit/.test(await adm.textContent('.main')));

    /* ---------- insights, tags, notes, timeline, announcements ---------- */
    await adm.click('a.nav[href="#/insights"]'); await adm.waitForSelector('.crumbs:has-text("~/insights")');
    await shot(adm, 'admin-insights');
    const ins = await adm.textContent('.main');
    ok('Insights shows the funnel, active users and retention', /Signed up/.test(ins) && /Did a first task/.test(ins) && /Weekly retention/.test(ins) && (await adm.locator('svg.chart rect').count()) === 30);
    ok('Insights counts today\'s active user', (await adm.textContent('.stat b')) === '1');
    await adm.keyboard.press('Control+k');
    ok('Ctrl+K focuses the command bar', await adm.evaluate(() => document.activeElement.id === 'cmd'));
    await adm.fill('#cmd', 'tag priya vip'); await adm.press('#cmd', 'Enter');
    await adm.waitForFunction(() => /tags: vip/.test(document.getElementById('term-out').textContent));
    await adm.click('a.nav[href="#/users"]'); await adm.waitForSelector('.crumbs:has-text("~/users")');
    ok('Users list shows the tag and streak', /#vip/.test(await adm.textContent('tbody')) && /🔥\d+/.test(await adm.textContent('tbody')));
    await adm.selectOption('#utag', 'vip');
    ok('Users can be filtered by tag', (await adm.locator('tbody tr.click').count()) === 1);
    await adm.click('tr.click'); await adm.waitForSelector('.u-head');
    await adm.click('.tab[data-tab="notes"]');
    await adm.fill('#note-in', 'Prefers reminders in Hindi'); await adm.click('#note-save');
    await adm.waitForFunction(() => /Last saved/.test(document.getElementById('u-body').textContent));
    d = await db(adm);
    ok('Private note and tags are saved', d.tables.momentum_admin_notes.length === 1 && d.tables.momentum_admin_notes[0].note === 'Prefers reminders in Hindi' && d.tables.momentum_admin_notes[0].tags.join() === 'vip');
    await adm.click('.tab[data-tab="timeline"]');
    const tl = await adm.textContent('#u-body');
    ok('Timeline merges sign-up, points and admin actions', /Signed up/.test(tl) && /15-minute walk/.test(tl) && /Admin points by admin@test\.dev/.test(tl), tl.slice(0, 120));
    await adm.click('a.nav[href="#/news"]'); await adm.waitForSelector('.crumbs:has-text("~/news")');
    await adm.fill('#news-form input[name="title"]', 'New: streak freezes'); await adm.fill('#news-form textarea[name="body"]', 'Protect your streak on busy days.');
    ok('Announcement can also go to phones', await adm.isChecked('#news-form input[name="push"]'));
    await adm.click('#news-form button[type="submit"]');
    await adm.waitForSelector('.pill.ok:has-text("live")');
    ok('Announcement is sent and listed as live', /New: streak freezes/.test(await adm.textContent('.main')));

    /* ---------- test users ---------- */
    await adm.click('a.nav[href="#/setup"]'); await adm.waitForSelector('.crumbs:has-text("~/setup")');
    await adm.waitForFunction(() => /not deployed yet/.test(document.getElementById('st-push').textContent));
    ok('Setup shows the notifications function is not deployed yet', true);
    await adm.click('#tu-add');
    await adm.waitForFunction(() => /10 in the database/.test(document.querySelector('.main').textContent), null, { timeout: 8000 });
    ok('Adding test users puts 10 people in the database', (await db(adm)).tables.momentum_users.length === 11);
    await adm.click('a.nav[href="#/users"]'); await adm.waitForSelector('.crumbs:has-text("~/users")');
    await adm.selectOption('#utag', '');
    ok('Users list marks test users', (await adm.locator('tbody .pill.test').count()) === 10 && (await adm.locator('tbody tr.click').count()) === 11, `${await adm.locator('tbody .pill.test').count()} / ${await adm.locator('tbody tr.click').count()}`);
    await adm.click('a.nav[href="#/insights"]'); await adm.waitForSelector('.crumbs:has-text("~/insights")');
    ok('Insights uses the test users (cohorts over several weeks)', (await adm.locator('table.cohort tbody tr').count()) >= 4 && /Ananya|Kavya|Rohan|Aarav/.test(await adm.textContent('.main')));
    await shot(adm, 'admin-insights-test');
    await adm.fill('#cmd', 'open rohan'); await adm.press('#cmd', 'Enter'); await adm.waitForSelector('.u-head');
    await adm.click('.tab[data-tab="meds"]');
    const meds = await adm.textContent('#u-body');
    await adm.click('.tab[data-tab="timeline"]');
    const tl2 = await adm.textContent('#u-body');
    ok('Test user Rohan has medicines and a long timeline', /Metformin 500 mg/.test(meds) && (tl2.match(/Timeline \((\d+)/) || [0, 0])[1] > 50, tl2.slice(0, 40));
    await shot(adm, 'admin-testuser');
    await adm.click('a.nav[href="#/setup"]'); await adm.waitForSelector('#tu-show');
    await adm.uncheck('#tu-show'); await adm.waitForFunction(() => document.getElementById('n-users').textContent === '1');
    ok('Test users can be hidden everywhere', true);
    await adm.check('#tu-show'); await adm.waitForFunction(() => document.getElementById('n-users').textContent === '11');
    adm.once('dialog', dlg => dlg.accept());
    await adm.click('#tu-del');
    await adm.waitForFunction(() => document.getElementById('n-users').textContent === '1', null, { timeout: 8000 });
    ok('Removing test users leaves real users alone', (await db(adm)).tables.momentum_users.map(u => u.email).join() === 'priya@test.dev');

    /* ---------- the user's app picks up the admin changes ---------- */
    await app.goto(BASE + '/index.html#today'); await app.reload();
    await app.waitForFunction(() => Momentum.Store.state.adminRev === 3, null, { timeout: 8000 });
    await app.waitForTimeout(1600);
    await app.waitForFunction(() => window.Momentum && Momentum.Today && Momentum.Today.brain);
    const st = await app.evaluate(() => ({ pts: Momentum.Store.state.points, plan: Momentum.Store.state.plan.id, h: Momentum.Store.state.history.some(x => x.label === 'Thanks for testing'), t: Momentum.Store.state.tasks.find(t => t.id === 't-read').title }));
    ok('User\'s app adopts the admin changes (example points aren\'t verified: 20 + 100)', st.pts === 120 && st.plan === 'plus' && st.h && st.t === 'Read 5 pages', JSON.stringify(st));
    await app.waitForSelector('#announce .announce', { timeout: 6000 });
    ok('App shows the announcement banner', /New: streak freezes/.test(await app.textContent('#announce')));
    await app.click('#announce button');
    await app.waitForFunction(() => !document.querySelector('#announce .announce'));
    await app.reload(); await app.waitForTimeout(1200);
    ok('A dismissed announcement stays hidden', !(await app.$('#announce .announce')));
    await app.click('.task[data-id="t-water"] .check');
    await app.waitForFunction(() => JSON.parse(localStorage.getItem('mockdb')).tables.momentum_users[0].points === 120 + 15, null, { timeout: 8000 });
    ok('User keeps syncing after an admin change (Plus 1.5×)', true);

    /* ---------- support tickets, answered live ---------- */
    await app.goto(BASE + '/index.html#account'); await app.waitForSelector('#sup-new');
    await app.click('#sup-new'); await app.waitForSelector('#faq-list');
    ok('Starting a chat shows quick answers first', /How can we help/.test(await app.textContent('#sheet-title')) && (await app.locator('#faq-list .faq-item').count()) >= 5);
    await app.fill('#faq-q', 'cashback upi'); await app.waitForTimeout(150);
    ok('Quick answers can be searched', /claim cashback/i.test(await app.textContent('#faq-list .faq-item summary')), await app.textContent('#faq-list'));
    await app.click('#faq-list .faq-item summary');
    ok('A quick answer opens in place', /UPI ID/.test(await app.textContent('#faq-list .faq-item[open]')));
    await app.fill('#faq-q', ''); await app.click('#faq-chat'); await app.waitForSelector('#sup-subj');
    await app.selectOption('#sup-cat', 'points');
    await app.fill('#sup-subj', 'Points missing'); await app.fill('#sup-msg', 'My walk points did not show up');
    await app.click('#sup-send'); await app.waitForSelector('#support-panel:not([hidden])');
    ok('User opens a support ticket and a chat opens', /did not show up/.test(await app.textContent('#sup-thread')));
    ok('If notifications are blocked, the chat says how to allow them', await app.isVisible('#sup-push') && /blocked/.test(await app.textContent('#sup-push')), await app.textContent('#sup-push'));
    // a phone that hasn't been asked yet (headless browsers always say "blocked", so this stands in for the real prompt)
    await ctx.addInitScript(() => {
      let perm = 'default';
      const N = function () {}; Object.defineProperty(N, 'permission', { get: () => perm });
      N.requestPermission = async () => { perm = 'granted'; return perm; };
      window.Notification = N;
    });
    await app.reload(); await app.waitForSelector('.sup-item'); await app.click('.sup-item'); await app.waitForSelector('#support-panel:not([hidden])');
    ok('The chat offers a notification when support replies', await app.isVisible('#sup-push') && /notification when we reply/.test(await app.textContent('#sup-push')) && await app.isVisible('#sup-push-on'), await app.textContent('#sup-push'));
    await app.click('#sup-push-on'); await app.waitForTimeout(400);
    ok('Turning it on saves the choice (and subscribes this phone)', await app.evaluate(() => Momentum.Store.state.settings.supportPush === true && Notification.permission === 'granted'));
    d = await db(app);
    ok('Ticket and first message are saved', d.tables.momentum_tickets.length === 1 && d.tables.momentum_tickets[0].subject === 'Points missing' && d.tables.momentum_ticket_msgs.length === 1);
    await app.click('#sup-back'); await app.click('#sup-new'); await app.waitForSelector('#sheet:not([hidden])');
    await app.waitForTimeout(450); await shot(app, 'app-open-chat-warning');
    ok('Starting a new chat while one is open warns first', /already have an open chat/.test(await app.textContent('#sheet')) && /Continue that chat/.test(await app.textContent('#sheet')));
    await app.evaluate(() => [...document.querySelectorAll('#sheet .sheet-option')].find(b => /Continue that chat/.test(b.textContent)).click());
    await app.waitForSelector('#support-panel:not([hidden])');
    ok('"Continue that chat" goes back to the open chat', (await app.textContent('#sup-title')) === 'Points missing');
    await adm.click('a.nav[href="#/support"]'); await adm.waitForSelector('tr[data-t]');
    ok('Admin inbox shows the ticket with a "needs reply" badge', /Points missing/.test(await adm.textContent('.main')) && (await adm.textContent('#n-support')) === '1');
    await adm.click('tr[data-t]'); await adm.waitForSelector('#thread .msg');
    await adm.fill('#reply-text', 'Added them back, sorry about that!');
    await app.waitForFunction(() => /support is typing/.test(document.getElementById('sup-status').textContent), null, { timeout: 9000 }).catch(() => {});
    ok('The person sees "MOMENTUM support is typing…" while the team writes', /support is typing/.test(await app.textContent('#sup-status')), await app.textContent('#sup-status'));
    await adm.press('#reply-text', 'Enter');
    await app.waitForFunction(() => /Added them back/.test(document.getElementById('sup-thread').textContent), null, { timeout: 9000 });
    ok('The reply shows up live in the user\'s chat', true);
    await adm.waitForTimeout(200);
    ok('Replying asks the server to notify their phone straight away', ((await db(adm)).fnCalls || []).some(c => c.name === 'momentum-push' && c.body && c.body.kind === 'support' && c.by === 'admin@test.dev'));
    await shot(app, 'app-support-chat'); await shot(adm, 'admin-support-ticket');
    await app.fill('#sup-text', 'Thank you!');
    await adm.waitForSelector('#sup-typing:not([hidden])', { timeout: 9000 }).catch(() => {});
    ok('The team sees "Priya is typing…" while the person writes', /Priya is typing/.test(await adm.textContent('#sup-typing')), await adm.textContent('#sup-typing'));
    await app.click('#sup-reply');
    await adm.waitForFunction(() => /Thank you!/.test(document.getElementById('thread').textContent), null, { timeout: 9000 });
    ok('The user\'s answer shows up live for the admin', true);
    // introduce myself: the name only appears when this button is pressed
    adm.once('dialog', dlg => dlg.accept('Sam'));
    await adm.click('[data-q="intro"]'); await adm.waitForTimeout(400);
    ok('"Introduce myself" asks for a name once, then types the intro', /Hi Priya, I'm Sam from the MOMENTUM team/.test(await adm.inputValue('#reply-text')), await adm.inputValue('#reply-text'));
    await adm.fill('#reply-text', '');
    const before = (await db(adm)).tables.momentum_ticket_msgs.length;
    ok('Quick replies type into the box without sending', (await db(adm)).tables.momentum_ticket_msgs.length === before);
    adm.once('dialog', dlg => dlg.accept());
    await adm.click('#sup-bye'); await adm.waitForSelector('.solved-banner');
    d = await db(adm);
    ok('"Close with a goodbye" sends the goodbye and solves the ticket', d.tables.momentum_tickets[0].status === 'closed' && d.tables.momentum_tickets[0].solved_by === 'admin@test.dev' && /hope we were able to help/.test(d.tables.momentum_ticket_msgs[d.tables.momentum_ticket_msgs.length - 1].body) && d.tables.momentum_admin_log.some(a => a.action === 'support.solved'));
    await shot(adm, 'admin-closed-ticket');
    ok('A solved ticket is closed for good: banner, no reply box, no reopen', /can't be reopened/.test(await adm.textContent('.solved-banner')) && !(await adm.$('#reply')) && !(await adm.$('#sup-toggle')));
    const dl = adm.waitForEvent('download'); await adm.click('#sup-export'); const file = await dl;
    const exported = JSON.parse(require('fs').readFileSync(await file.path(), 'utf8'));
    ok('Export JSON saves the whole conversation and its history', exported.tickets.length === 1 && exported.tickets[0].subject === 'Points missing' && exported.tickets[0].messages.length >= 4 && exported.tickets[0].messages.some(m => m.from === 'person') && exported.history.some(h => h.action === 'support.solved') && /\.json$/.test(file.suggestedFilename()), file.suggestedFilename());
    await shot(adm, 'admin-ticket-solved');
    await app.waitForSelector('.sup-solved', { timeout: 9000 });
    await shot(app, 'app-chat-closed');
    ok('The person sees the chat is closed: no writing, and a "Start a new chat" button', /can't be continued/.test(await app.textContent('.sup-solved')) && await app.isHidden('#sup-compose') && await app.isVisible('.sup-solved [data-newchat]'));
    await app.click('.sup-solved [data-rate="1"]'); await app.waitForTimeout(300);
    ok('The user can rate the help 👍', (await db(app)).tables.momentum_tickets[0].rating === 1 && /Thanks for your feedback/.test(await app.textContent('.sup-solved')));
    await shot(app, 'app-ticket-solved');
    const sneak = await app.evaluate(async () => { const c = window.supabase.createClient('x', 'y', { auth: { storageKey: 'momentum.auth' } }); const t = JSON.parse(localStorage.getItem('mockdb')).tables.momentum_tickets[0]; const m = await c.from('momentum_ticket_msgs').insert({ ticket_id: t.id, user_id: t.user_id, from_admin: false, body: 'sneaky' }); const r = await c.from('momentum_tickets').update({ status: 'open' }).eq('id', t.id); return { msg: !!m.error, reopen: !!r.error }; });
    d = await db(app);
    ok('The database refuses writing in or reopening a closed chat', sneak.msg && sneak.reopen && d.tables.momentum_tickets[0].status === 'closed' && !d.tables.momentum_ticket_msgs.some(m => m.body === 'sneaky'), JSON.stringify(sneak));
    ok('Solving a ticket records who solved it', d.tables.momentum_tickets[0].status === 'closed' && d.tables.momentum_tickets[0].solved_by === 'admin@test.dev' && d.tables.momentum_admin_log.some(a => a.action === 'support.solved'));
    await app.click('#sup-back');
    const tid = (await db(app)).tables.momentum_tickets[0].id;
    await app.goto(BASE + '/index.html#chat=' + tid); await app.waitForSelector('#support-panel:not([hidden])', { timeout: 9000 });
    ok('Tapping the notification opens that support chat', (await app.textContent('#sup-title')) === 'Points missing' && /#account$/.test(app.url()));
    await app.click('#sup-back');
    await app.goto(BASE + '/index.html#settings'); await app.waitForTimeout(300);
    ok('Settings has a "Support replies" notification switch', await app.isChecked('#p-supportpush'));
    ok('Settings shows whether notifications work on this phone', await app.isVisible('#notif-box') && (await app.textContent('#notif-text')).length > 10, await app.textContent('#notif-text'));
    await app.click('#notif-allow'); await app.waitForFunction(() => !/Connecting/.test(document.getElementById('notif-result').textContent), null, { timeout: 8000 });
    ok('"Allow notifications" asks the phone and says what happened', /Allowed|Done/.test(await app.textContent('#notif-result')) && await app.isVisible('#notif-test'), await app.textContent('#notif-result'));
    await app.evaluate(() => document.getElementById('notif-box').scrollIntoView({ block: 'center' })); await shot(app, 'app-notif-settings');
    if (await app.isVisible('#notif-test')) {
      await app.click('#notif-test'); await app.waitForFunction(() => !document.getElementById('notif-result').hidden && !/Sending/.test(document.getElementById('notif-result').textContent), null, { timeout: 6000 }).catch(async () => console.log('DBG', await app.evaluate(async () => { const t = Date.now(); try { await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('x')), 1000))]); } catch (e) { return 'rej ' + (Date.now() - t) + ' ' + window.Momentum.PWA.pushOn; } return 'res'; }), await app.textContent('#notif-result'), await app.evaluate(() => document.getElementById('notif-result').hidden)));
      ok('"Send a test notification" reports what happened', /✓|server|connected|phone|Couldn't/.test(await app.textContent('#notif-result')), await app.textContent('#notif-result'));
    }
    await app.goto(BASE + '/index.html#today');

    /* ---------- admin team: a support agent ---------- */
    await adm.click('a.nav[href="#/team"]'); await adm.waitForSelector('#team-add');
    await adm.fill('#team-add [name=email]', 'helper@test.dev'); await adm.fill('#team-add [name=name]', 'Asha'); await adm.selectOption('#team-add [name=role]', 'support');
    await adm.click('#team-add button[type=submit]'); await adm.waitForSelector('tr[data-email="helper@test.dev"]');
    d = await db(adm);
    ok('Admin adds a support agent, and it is logged', d.tables.momentum_admins[0].role === 'support' && d.tables.momentum_admin_log.some(a => a.action === 'team.added' && a.user_email === 'helper@test.dev'));
    const c3 = await b.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' }); c3.setDefaultTimeout(10000);
    const sp = await c3.newPage(); sp.on('pageerror', e => errs.push(e.message));
    { const t0 = d.tables.momentum_tickets[0], now = new Date().toISOString();
      d.tables.momentum_tickets.push({ ...t0, id: 't-second', subject: 'Streak question', status: 'open', solved_by: null, solved_at: null, claimed_by: null, rating: null, rated_at: null, created_at: now, updated_at: now, user_msg_at: now, admin_msg_at: null });
      d.tables.momentum_ticket_msgs.push({ id: 'm-second', ticket_id: 't-second', user_id: t0.user_id, from_admin: false, body: 'Did my streak reset?', created_at: now }); }
    await sp.goto(BASE + '/admin/'); await sp.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(d)); await sp.reload();
    await sp.click('#l-switch'); await sp.fill('#l-email', 'helper@test.dev'); await sp.fill('#l-pass', 'helperpass1'); await sp.click('#l-btn');
    await sp.waitForSelector('[data-f="all"]'); await sp.click('[data-f="all"]'); await sp.waitForSelector('tr[data-t]');
    const navs = await sp.$$eval('.side .nav', ns => ns.filter(n => n.offsetParent).map(n => n.getAttribute('href')));
    ok('A support agent only sees the Support inbox', navs.join() === '#/support', navs.join());
    await sp.goto(BASE + '/admin/#/users'); await sp.waitForTimeout(300);
    ok('A support agent can\'t open other pages', /#\/support/.test(sp.url()));
    await sp.fill('#cmd', 'points priya 5'); await sp.press('#cmd', 'Enter');
    ok('A support agent can\'t use admin commands', /Your role can't use/.test(await sp.textContent('#term-out')));
    const leak = await sp.evaluate(async () => { const c = window.supabase.createClient('x', 'y', { auth: { storageKey: 'momentum.admin.auth' } }); const u = await c.from('momentum_users').select('*'); const up = await c.from('momentum_users').update({ points: 1 }).eq('email', 'priya@test.dev'); const after = JSON.parse(localStorage.getItem('mockdb')).tables.momentum_users.find(x => x.email === 'priya@test.dev'); return { n: (u.data || []).length, unchanged: after.points !== 1 }; });
    ok('A support agent can\'t read or change user data', leak.n === 0 && leak.unchanged, JSON.stringify(leak));
    await sp.waitForSelector('[data-f="all"]'); await sp.click('[data-f="all"]'); await sp.click('tr[data-t="t-second"]'); await sp.waitForSelector('#thread .msg');
    await sp.fill('#reply-text', 'Following up: all good now?'); await sp.press('#reply-text', 'Enter'); await sp.waitForTimeout(300);
    await shot(sp, 'admin-support-agent');
    await adm.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(await db(sp)));
    await c3.close();
    await adm.click('#refresh'); await adm.waitForTimeout(300);
    await adm.click('a.nav[href="#/support"]'); await adm.click('a.nav[href="#/team"]'); await adm.waitForSelector('tr[data-email="helper@test.dev"]');
    const hrow = await adm.$$eval('tr[data-email="helper@test.dev"] td', tds => tds.map(t => t.textContent.trim()));
    const arow = await adm.$$eval('tr[data-email="admin@test.dev"] td', tds => tds.map(t => t.textContent.trim()));
    ok('Team page counts each person\'s replies, solved tickets and logins', hrow[3] === '1' && hrow[5] === '1' && arow[2] === '1' && arow[3] === '2', hrow.join('|') + ' / ' + arow.join('|'));
    ok('Team activity shows who logged in', /helper@test\.dev logged in/.test(await adm.textContent('.feed')));
    await shot(adm, 'admin-team');

    /* ---------- custom roles: view/edit per area, masked details, approvals ---------- */
    await adm.click('#role-new'); await adm.waitForSelector('.modal .perm-grid');
    await adm.fill('.modal input[name="rname"]', 'Viewer');
    for (const [a, n] of [['support', 1], ['users', 1], ['points', 1]]) await adm.click(`.modal input[name="p-${a}"][value="${n}"] + span`);
    await shot(adm, 'admin-role-editor');
    await adm.click('.modal button[type="submit"]'); await adm.waitForSelector('.modal-bg', { state: 'detached' });
    d = await db(adm);
    const viewer = d.tables.momentum_roles.find(r => r.name === 'Viewer');
    ok('Admin creates a custom role with view/edit per area', viewer && viewer.perms.support === 1 && viewer.perms.users === 1 && viewer.perms.health === 0 && viewer.perms.points === 1 && d.tables.momentum_admin_log.some(a => a.action === 'role.created'));
    await adm.fill('#team-add [name=email]', 'vee@test.dev'); await adm.fill('#team-add [name=name]', 'Vee'); await adm.selectOption('#team-add [name=role]', viewer.id);
    await adm.click('#team-add button[type=submit]'); await adm.waitForSelector('tr[data-email="vee@test.dev"]');
    await shot(adm, 'admin-team-roles');
    // a "Points lead" who can change points but not the team, added straight into the database
    await adm.evaluate(() => { const d = JSON.parse(localStorage.getItem('mockdb')); d.tables.momentum_roles.push({ id: 'lead', name: 'Points lead', perms: { users: 2, health: 1, points: 2 }, builtin: false }); d.tables.momentum_admins.push({ email: 'lee@test.dev', name: 'Lee', role: 'lead', active: true, owner: false }); localStorage.setItem('mockdb', JSON.stringify(d)); });

    const loginAs = async (email, pass) => {
      const c = await b.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' }); c.setDefaultTimeout(10000);
      const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
      await p.goto(BASE + '/admin/'); await p.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(await db(adm))); await p.reload();
      await p.click('#l-switch'); await p.fill('#l-email', email); await p.fill('#l-pass', pass); await p.click('#l-btn');
      await p.waitForSelector('.crumbs'); await p.waitForTimeout(400);
      return p;
    };
    const vp = await loginAs('vee@test.dev', 'veepass123');
    const vnav = await vp.$$eval('.side .nav', ns => ns.filter(n => n.offsetParent).map(n => n.getAttribute('href').slice(2)));
    ok('The Viewer only sees the areas their role allows', vnav.includes('users') && vnav.includes('support') && vnav.includes('safety') && !vnav.includes('medicines') && !vnav.includes('team') && !vnav.includes('settings') && !vnav.includes('news') && !vnav.includes('audit'), vnav.join());
    await vp.goto(BASE + '/admin/#/users'); await vp.waitForSelector('tr.click[data-id]');
    ok('View-only: emails are masked', /p\*\*\*\*@test\.dev/.test(await vp.textContent('.main')) && !/priya@test\.dev/.test(await vp.textContent('.main')));
    await vp.click('tr.click[data-id]'); await vp.waitForSelector('.u-head');
    const vtabs = await vp.$$eval('.tabs .tab', ts => ts.map(t => t.dataset.tab));
    ok('Without health access there\'s no medicines tab and no medicine data', !vtabs.includes('meds') && !vtabs.includes('log') && (await vp.evaluate(() => document.querySelector('.kv').textContent)).includes('Medicines0'), vtabs.join());
    ok('View-only: no edit buttons', !(await vp.$('[data-act="points"]')) && !(await vp.$('[data-act="plan"]')) && !(await vp.$('[data-act="delete"]')));
    await vp.click('#reveal'); await vp.waitForFunction(() => /priya@test\.dev/.test(document.querySelector('.u-head').textContent));
    ok('Reveal shows the real email and is logged', (await db(vp)).tables.momentum_admin_log.some(a => a.action === 'reveal' && a.admin_email === 'vee@test.dev'));
    await shot(vp, 'admin-viewer-user');
    await vp.goto(BASE + '/admin/#/support'); await vp.waitForSelector('[data-f="all"]'); await vp.click('[data-f="all"]'); await vp.click('tr[data-t]'); await vp.waitForSelector('#thread .msg');
    ok('Support view-only: can read the chat but not reply', !(await vp.$('#reply')) && /View only/.test(await vp.textContent('.sup-card')));
    const vleak = await vp.evaluate(async () => { const c = window.supabase.createClient('x', 'y', { auth: { storageKey: 'momentum.admin.auth' } }); const u = await c.from('momentum_users').select('*'); const pts = await c.from('momentum_points').insert({ user_id: 'x', day: '2026-01-01', kind: 'admin', ref: 'hack', label: 'hack', pts: 50 }); const role = await c.from('momentum_roles').insert({ id: 'mine', name: 'Mine', perms: { team: 2 } }); return { users: (u.data || []).length, pts: !!pts.error, role: !!role.error }; });
    ok('The database refuses a viewer reading raw users, adding points or making roles', vleak.users === 0 && vleak.pts && vleak.role, JSON.stringify(vleak));
    await vp.context().close();

    const lp = await loginAs('lee@test.dev', 'leepass123');
    await lp.goto(BASE + '/admin/#/users'); await lp.waitForSelector('tr.click[data-id]'); await lp.click('tr.click[data-id]'); await lp.waitForSelector('[data-act="points"]');
    await lp.click('[data-act="points"]'); await lp.fill('.modal input[name="n"]', '5000'); await lp.fill('.modal input[name="why"]', 'Goodwill'); await lp.click('.modal button[type="submit"]');
    await lp.waitForSelector('.modal-bg', { state: 'detached' }); await lp.waitForTimeout(300);
    d = await db(lp);
    ok('A big point change becomes an approval request instead', d.tables.momentum_approvals.length === 1 && d.tables.momentum_approvals[0].status === 'pending' && !d.tables.momentum_points.some(r => r.pts === 5000));
    await lp.goto(BASE + '/admin/#/approvals'); await lp.waitForSelector('tr[data-ap]');
    ok('You can\'t approve your own request', !(await lp.$('tr[data-ap] [data-ok]')) && /waiting for someone else/.test(await lp.textContent('tr[data-ap]')));
    await adm.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(d));
    await lp.context().close();
    await adm.click('#refresh'); await adm.waitForTimeout(300);
    ok('Pending approvals show a badge', (await adm.textContent('#n-approvals')) === '1');
    await adm.click('a.nav[href="#/approvals"]'); await adm.waitForSelector('tr[data-ap] [data-ok]');
    adm.once('dialog', dlg => dlg.accept());
    await adm.click('tr[data-ap] [data-ok]'); await adm.waitForSelector('.pill.ok:has-text("approved")');
    d = await db(adm);
    ok('A second admin approves, and only then are the points added', d.tables.momentum_approvals[0].status === 'approved' && d.tables.momentum_points.some(r => r.pts === 5000 && r.meta.approved_by === 'admin@test.dev') && d.tables.momentum_admin_log.some(a => a.action === 'approval.approved'));
    await shot(adm, 'admin-approvals');
    d.tables.momentum_points.filter(r => /^admin:approval:/.test(r.ref)).forEach(r => { r.status = 'void'; }); // keep the later points tests independent
    await adm.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(d)); await app.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(d));

    /* ---------- Christmas, switched on from the admin ---------- */
    await adm.click('a.nav[href="#/settings"]'); await adm.waitForSelector('#season-form');
    await adm.click('.fest-pick[data-fest="diwali"]');
    ok('Picking Diwali fills in its date and end date', (await adm.inputValue('#season-form [name=day]')) !== '' && (await adm.inputValue('#season-form [name=ends]')) > (await adm.inputValue('#season-form [name=day]')));
    await adm.click('.fest-pick[data-fest="christmas"]');
    await adm.click('#season-form button[type=submit]'); await adm.waitForTimeout(300);
    d = await db(adm);
    ok('Admin turns on Christmas for everyone', d.tables.momentum_settings[0].season === 'christmas' && /-12-25$/.test(d.tables.momentum_settings[0].season_day || '') && d.tables.momentum_admin_log.some(a => a.action === 'settings.season'));
    await app.goto(BASE + '/index.html#today'); await app.reload(); await app.waitForSelector('html.xmas', { timeout: 6000 });
    ok('The app turns festive', await app.isVisible('#xmas-card') && await app.isVisible('canvas.snow'));
    await shot(app, 'app-christmas');

    /* ---------- same account on a new device ---------- */
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); c2.setDefaultTimeout(10000);
    const ph = await c2.newPage(); ph.on('pageerror', e => errs.push(e.message));
    await ph.goto(BASE + '/index.html#today');
    await ph.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(await db(app)));
    await ph.reload();
    await ph.click('[data-ob="next"]'); await ph.click('[data-acct="login"]');
    await ph.fill('#ob-email', 'priya@test.dev'); await ph.fill('#ob-pass', 'wrongpass1'); await ph.click('#ob-acct-btn');
    await ph.waitForSelector('#ob-err:not([hidden])');
    ok('Wrong password is explained', /don't match/.test(await ph.textContent('#ob-err')));
    await ph.fill('#ob-pass', 'goodpass123'); await ph.click('#ob-acct-btn');
    await ph.waitForFunction(() => window.Momentum && Momentum.Store.state.onboarded && Momentum.Store.state.points === 135, null, { timeout: 8000 });
    ok('Logging in on a new phone brings the data back', true);
    await shot(ph, 'app-restored');
    await c2.close();

    /* ---------- verified points: no loopholes ---------- */
    const L = () => app.evaluate(() => Momentum.Ledger.sync().then(b => b && b.balance));
    const raw = (name, args) => app.evaluate(([n, a]) => window.supabase.createClient('x', 'y', { auth: { storageKey: 'momentum.auth' } }).rpc(n, a).then(r => r.data), [name, args]);
    const photoOf = refArgs => app.evaluate(async ([k, id]) => { const c = document.createElement('canvas'); c.width = 40; c.height = 30; c.getContext('2d').fillRect(0, 0, 40, 30); const b = await new Promise(r => c.toBlob(r, 'image/jpeg')); return Momentum.Ledger.photo(Momentum.Ledger.ref(k, id), new File([b], 'proof.jpg', { type: 'image/jpeg' })); }, refArgs);
    await app.goto(BASE + '/index.html#today'); await app.reload(); await app.waitForFunction(() => window.Momentum && Momentum.Ledger && Momentum.Ledger.on, null, { timeout: 8000 });
    const v0 = await L();
    await app.evaluate(() => Momentum.Store.update(s => { s.points = 99999; }));
    await L();
    ok('Editing points on the phone does nothing: the server balance wins', await app.evaluate(() => Momentum.Store.state.points) === v0, String(await app.evaluate(() => Momentum.Store.state.points)));
    const today = await app.evaluate(() => Momentum.util.today()), old = await app.evaluate(() => Momentum.util.daysAgo(3));
    let r = await raw('momentum_earn', { p_kind: 'task', p_id: 't-walk', p_day: today });
    ok('The same task can\'t earn twice in a day', r.ok && r.again && r.balance === v0, JSON.stringify(r).slice(0, 120));
    r = await raw('momentum_earn', { p_kind: 'task', p_id: 't-walk', p_day: old });
    ok('Old days can\'t be claimed', r.ok === false && /today and yesterday/.test(r.reason));
    r = await raw('momentum_earn', { p_kind: 'task', p_id: 'fake-task', p_day: today });
    ok('Made-up tasks earn nothing', r.ok === false && (await L()) === v0);
    r = await raw('momentum_earn', { p_kind: 'scratch', p_id: 'card', p_day: today });
    ok('The scratch card needs the daily goal, checked by the server', r.ok === false && /daily goal/.test(r.reason));
    r = await raw('momentum_redeem', { p_reward: 'cash100', p_ref: 'redeem:x1' });
    ok('Rewards need enough verified points', r.ok === false && /verified points/.test(r.reason));

    // medicines: a plain tick earns half, a photo earns the rest
    await app.click('.dose[data-key="m-bp@08:00"] [data-act="take"]'); await app.waitForTimeout(700);
    const v1 = await L();
    ok('A dose without proof earns half (8 of 15 on Plus)', v1 - v0 === 8, `${v1 - v0}`);
    await app.waitForSelector('.dose[data-key="m-bp@08:00"] [data-act="photo"]');
    const shotOk = await photoOf(['dose', 'm-bp@08:00']);
    const v2 = await L();
    ok('A photo of the strip upgrades it to full points', shotOk && v2 - v1 === 7, `${v2 - v1}`);
    await shot(app, 'app-verified-dose');

    // caregiver confirm link
    const tok = await raw('momentum_care_link', {});
    await app.click('.dose[data-key="m-bp@20:00"] [data-act="take"]'); await app.waitForTimeout(700);
    const v3 = await L();
    const cg = await ctx.newPage(); cg.on('pageerror', e => errs.push(e.message));
    await cg.goto(BASE + '/index.html#care=' + tok); await cg.waitForSelector('.care-list [data-ref]');
    ok('The caregiver link shows only the medicine log', /Confirm Priya's medicines/.test(await cg.textContent('#care-page')) && !(await cg.isVisible('#onboard')));
    await shot(cg, 'care-confirm');
    await cg.click('.care-list [data-ref*="20:00"]'); await cg.waitForSelector('.care-list li:has-text("20:00") .state');
    const v3b = await L();
    ok('A dose the caregiver confirms earns full points', v3b - v3 === 7, `${v3b - v3}`);
    await cg.close();

    // timer tasks: points only after the timer has really run
    await app.evaluate(() => Momentum.Store.update(s => { s.tasks.push({ id: 't-focus', title: 'Focus block', cat: 'work', size: 'm', repeat: 'daily', time: '', timed: 15, createdOn: Momentum.util.today() }); }));
    await app.evaluate(() => Momentum.Cloud.pushNow());
    await app.click('.task[data-id="t-focus"] .check'); await app.waitForTimeout(500);
    ok('Ticking a timer task starts the timer instead of giving points', await app.isVisible('.task[data-id="t-focus"] .ri-timer') && await app.evaluate(() => !Momentum.Store.day().tasks['t-focus']));
    r = await raw('momentum_earn', { p_kind: 'task', p_id: 't-focus', p_day: today });
    ok('The server refuses a timer task before the time is up', r.ok === false && /timer/.test(r.reason));
    await app.evaluate(() => { const d = JSON.parse(localStorage.getItem('mockdb')); d.tables.momentum_timers.forEach(t => { t.started_at = new Date(Date.now() - 16 * 60000).toISOString(); }); localStorage.setItem('mockdb', JSON.stringify(d)); });
    const v4 = await L();
    await app.evaluate(() => { Momentum.Store.day().timers['t-focus'] = Date.now() - 16 * 60000; });
    await app.click('.task[data-id="t-focus"] [data-act="stop"]');
    await app.click('.task[data-id="t-focus"] .check'); await app.waitForSelector('#sheet:not([hidden])');
    await app.evaluate(() => [...document.querySelectorAll('#sheet button')].find(b => /I did it/.test(b.textContent)).click()); await app.waitForTimeout(800);
    const v4b = await L();
    ok('After the timer, the task earns verified points', v4b - v4 === 30, `${v4b - v4}`);

    // random spot checks (open today's scratch card first, so its prize doesn't land mid-check)
    await app.evaluate(() => Momentum.Habits.openScratch()); await app.waitForTimeout(1800);
    await app.evaluate(() => document.querySelectorAll('.scratch-bg').forEach(b => b.remove()));
    await app.evaluate(() => { const d = JSON.parse(localStorage.getItem('mockdb')); d.tables.momentum_settings[0].spot_check_pct = 100; localStorage.setItem('mockdb', JSON.stringify(d)); });
    const v5 = await L();
    await app.click('.task[data-id="t-read"] .check'); await app.waitForSelector('#verify-card:not([hidden]) [data-ref]', { timeout: 6000 });
    ok('A spot check holds the points until a photo is added', (await L()) === v5 && /Spot check/.test(await app.textContent('#verify-card')));
    await shot(app, 'app-spot-check');
    await photoOf(['task', 't-read']);
    const v5b = await L();
    ok('The photo releases the spot-check points', v5b - v5 === 15 && await app.isHidden('#verify-card'), `${v5b - v5} ${JSON.stringify((await db(app)).tables.momentum_points.slice(-4).map(r => [r.kind, r.ref, r.pts, r.status]))}`);
    await app.evaluate(() => { const d = JSON.parse(localStorage.getItem('mockdb')); d.tables.momentum_settings[0].spot_check_pct = 0; localStorage.setItem('mockdb', JSON.stringify(d)); });

    // the monthly payout cap keeps it profitable (Plus ₹399 → at most ₹199 a month)
    await adm.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(await db(app)));
    await adm.click('#refresh'); await adm.waitForTimeout(400);
    await adm.fill('#cmd', 'points priya +3000 Test credit'); await adm.press('#cmd', 'Enter'); await adm.waitForTimeout(600);
    await app.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(await db(adm)));
    r = await raw('momentum_redeem', { p_reward: 'dine', p_ref: 'redeem:t1', p_upi: null });
    ok('A reward within the cap can be claimed', r.ok === true && r.claimed_inr === 150 && r.cap_inr === 199, JSON.stringify(r).slice(0, 140));
    r = await raw('momentum_redeem', { p_reward: 'cash100', p_ref: 'redeem:t2', p_upi: 'priya@okaxis' });
    ok('Going over ₹199 of rewards in a month is refused', r.ok === false && /limit/.test(r.reason));
    r = await raw('momentum_redeem', { p_reward: 'dine', p_ref: 'redeem:t1' });
    ok('Replaying a claim doesn\'t pay twice', r.again === true && r.claimed_inr === 150);

    // admin: red flags, photo proof, payouts
    await app.evaluate(() => { const d = JSON.parse(localStorage.getItem('mockdb')); d.tables.momentum_users[0].points = 99999; localStorage.setItem('mockdb', JSON.stringify(d)); });
    await adm.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(await db(app)));
    await adm.click('#refresh'); await adm.waitForTimeout(400);
    await adm.click('a.nav[href="#/safety"]'); await adm.waitForSelector('.crumbs:has-text("~/safety")'); await adm.waitForSelector('.proofs img');
    const sf = await adm.textContent('.main');
    ok('Points safety flags a phone showing more points than verified', /more points than verified/.test(sf));
    ok('Points safety shows photo proof, payouts and blocked attempts', /dine/.test(sf) && /Finish the timer first/.test(sf) && (await adm.$$('.proofs img')).length >= 2);
    await shot(adm, 'admin-safety');
    await adm.click('a.nav[href="#/settings"]'); await adm.waitForSelector('#rules-form');
    await adm.fill('#rules-form [name=pct]', '40'); await adm.click('#rules-form button[type=submit]'); await adm.waitForTimeout(300);
    ok('Admin can change the payout cap', (await db(adm)).tables.momentum_settings[0].payout_pct === 40);

    /* ---------- editing before the setup SQL ---------- */
    await adm.evaluate(() => { const d = JSON.parse(localStorage.getItem('mockdb')); d.rev = false; d.tables.momentum_users.forEach(r => delete r.admin_rev); localStorage.setItem('mockdb', JSON.stringify(d)); });
    await adm.click('#refresh'); await adm.waitForTimeout(300);
    await adm.fill('#cmd', 'points priya 5'); await adm.press('#cmd', 'Enter');
    await adm.waitForSelector('.crumbs:has-text("~/setup")');
    ok('Without the setup SQL, edits are blocked and Setup explains why', /run the SQL below/.test(await adm.textContent('.main')));
    await shot(adm, 'admin-setup');

    /* ---------- deleting the account removes the points record and photos ---------- */
    // the admin edited this account above, so the app reloads itself once to pick that up: wait for it to settle
    await app.goto(BASE + '/index.html#today'); await app.waitForTimeout(1800);
    await app.waitForFunction(() => window.Momentum && Momentum.Cloud && Momentum.Cloud.user, null, { timeout: 8000 });
    const uidP = await app.evaluate(() => Momentum.Cloud.user.id);
    await app.evaluate(() => Momentum.Cloud.deleteMine());
    d = await db(app);
    ok('Deleting your account removes your points record and proof photos (paid rewards stay)', d.tables.momentum_points.filter(r => r.user_id === uidP).every(r => r.kind === 'redeem') && !Object.keys(d.storage || {}).some(k => k.startsWith(uidP)) && !d.tables.momentum_users.some(r => r.id === uidP));

    ok('No console errors (app and admin)', errs.length === 0, errs.slice(0, 4).join(' | '));
  } catch (e) {
    ok('Test run finished', false, e.message.split('\n')[0]);
  } finally { await b.close(); srv.close(); }
  const w = Math.max(...results.map(r => r[1].length));
  results.forEach(([s, n, i]) => console.log(`${s}  ${n.padEnd(w)}  ${i}`));
  const pass = results.filter(r => r[0] === 'PASS').length;
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
