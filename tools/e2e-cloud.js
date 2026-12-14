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
    await app.evaluate(() => localStorage.setItem('mockdb', JSON.stringify({ auth: [], admins: ['admin@test.dev'], rev: true, tables: { momentum_users: [], momentum_admin_log: [], momentum_admin_notes: [], momentum_announcements: [] } })));
    await app.waitForSelector('#onboard:not([hidden])');
    await app.click('[data-ob="next"]');
    ok('Setup asks to create an account', /Create your account/.test(await app.textContent('#ob-title')));
    await app.fill('#ob-email', 'priya@test.dev'); await app.fill('#ob-pass', 'goodpass123');
    await app.click('#ob-acct-btn');
    ok('Sign-up asks for consent to the privacy notice', /agree to the privacy notice/.test(await app.textContent('#ob-err')));
    await app.click('.consent a[data-privacy]');
    await app.waitForSelector('#sheet .privacy');
    ok('Privacy notice opens from sign-up, on top', /Who can see it/.test(await app.textContent('#sheet')) && /Delete my account data/.test(await app.textContent('#sheet')) && await app.evaluate(() => { const r = document.querySelector('#sheet .privacy').getBoundingClientRect(); return !!document.elementFromPoint(r.left + 20, r.top + 20).closest('#sheet'); }));
    await app.evaluate(() => Momentum.UI.closeSheet());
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
    const st = await app.evaluate(() => ({ pts: Momentum.Store.state.points, plan: Momentum.Store.state.plan.id, h: Momentum.Store.state.history[0].label, t: Momentum.Store.state.tasks.find(t => t.id === 't-read').title }));
    ok('User\'s app adopts the admin changes', st.pts === 1360 && st.plan === 'plus' && st.h === 'Thanks for testing' && st.t === 'Read 5 pages', JSON.stringify(st));
    await app.waitForSelector('#announce .announce', { timeout: 6000 });
    ok('App shows the announcement banner', /New: streak freezes/.test(await app.textContent('#announce')));
    await app.click('#announce button');
    await app.waitForFunction(() => !document.querySelector('#announce .announce'));
    await app.reload(); await app.waitForTimeout(1200);
    ok('A dismissed announcement stays hidden', !(await app.$('#announce .announce')));
    await app.click('.task[data-id="t-water"] .check');
    await app.waitForFunction(() => JSON.parse(localStorage.getItem('mockdb')).tables.momentum_users[0].points === 1360 + 15, null, { timeout: 8000 });
    ok('User keeps syncing after an admin change (Plus 1.5×)', true);

    /* ---------- support tickets, answered live ---------- */
    await app.goto(BASE + '/index.html#account'); await app.waitForSelector('#sup-new');
    await app.click('#sup-new'); await app.selectOption('#sup-cat', 'points');
    await app.fill('#sup-subj', 'Points missing'); await app.fill('#sup-msg', 'My walk points did not show up');
    await app.click('#sup-send'); await app.waitForSelector('#support-panel:not([hidden])');
    ok('User opens a support ticket and a chat opens', /did not show up/.test(await app.textContent('#sup-thread')));
    d = await db(app);
    ok('Ticket and first message are saved', d.tables.momentum_tickets.length === 1 && d.tables.momentum_tickets[0].subject === 'Points missing' && d.tables.momentum_ticket_msgs.length === 1);
    await adm.click('a.nav[href="#/support"]'); await adm.waitForSelector('tr[data-t]');
    ok('Admin inbox shows the ticket with a "needs reply" badge', /Points missing/.test(await adm.textContent('.main')) && (await adm.textContent('#n-support')) === '1');
    await adm.click('tr[data-t]'); await adm.waitForSelector('#thread .msg');
    await adm.fill('#reply-text', 'Added them back, sorry about that!'); await adm.press('#reply-text', 'Enter');
    await app.waitForFunction(() => /Added them back/.test(document.getElementById('sup-thread').textContent), null, { timeout: 9000 });
    ok('The reply shows up live in the user\'s chat', true);
    await shot(app, 'app-support-chat'); await shot(adm, 'admin-support-ticket');
    await app.fill('#sup-text', 'Thank you!'); await app.click('#sup-reply');
    await adm.waitForFunction(() => /Thank you!/.test(document.getElementById('thread').textContent), null, { timeout: 9000 });
    ok('The user\'s answer shows up live for the admin', true);
    await adm.click('#sup-toggle'); await adm.waitForTimeout(300);
    d = await db(adm);
    ok('Solving a ticket records who solved it', d.tables.momentum_tickets[0].status === 'closed' && d.tables.momentum_tickets[0].solved_by === 'admin@test.dev' && d.tables.momentum_admin_log.some(a => a.action === 'support.solved'));
    await app.click('#sup-back');

    /* ---------- admin team: a support agent ---------- */
    await adm.click('a.nav[href="#/team"]'); await adm.waitForSelector('#team-add');
    await adm.fill('#team-add [name=email]', 'helper@test.dev'); await adm.fill('#team-add [name=name]', 'Asha'); await adm.selectOption('#team-add [name=role]', 'support');
    await adm.click('#team-add button[type=submit]'); await adm.waitForSelector('tr[data-email="helper@test.dev"]');
    d = await db(adm);
    ok('Admin adds a support agent, and it is logged', d.tables.momentum_admins[0].role === 'support' && d.tables.momentum_admin_log.some(a => a.action === 'team.added' && a.user_email === 'helper@test.dev'));
    const c3 = await b.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' }); c3.setDefaultTimeout(10000);
    const sp = await c3.newPage(); sp.on('pageerror', e => errs.push(e.message));
    await sp.goto(BASE + '/admin/'); await sp.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(d)); await sp.reload();
    await sp.click('#l-switch'); await sp.fill('#l-email', 'helper@test.dev'); await sp.fill('#l-pass', 'helperpass1'); await sp.click('#l-btn');
    await sp.waitForSelector('[data-f="all"]'); await sp.click('[data-f="all"]'); await sp.waitForSelector('tr[data-t]');
    const navs = await sp.$$eval('.side .nav', ns => ns.filter(n => n.offsetParent).map(n => n.getAttribute('href')));
    ok('A support agent only sees the Support inbox', navs.join() === '#/support', navs.join());
    await sp.goto(BASE + '/admin/#/users'); await sp.waitForTimeout(300);
    ok('A support agent can\'t open other pages', /#\/support/.test(sp.url()));
    await sp.fill('#cmd', 'points priya 5'); await sp.press('#cmd', 'Enter');
    ok('A support agent can\'t use admin commands', /Support agents can use/.test(await sp.textContent('#term-out')));
    const leak = await sp.evaluate(async () => { const c = window.supabase.createClient('x', 'y', { auth: { storageKey: 'momentum.admin.auth' } }); const u = await c.from('momentum_users').select('*'); const up = await c.from('momentum_users').update({ points: 1 }).eq('email', 'priya@test.dev'); return { n: (u.data || []).length, upErr: !!up.error }; });
    ok('A support agent can\'t read or change user data', leak.n === 0 && leak.upErr, JSON.stringify(leak));
    await sp.waitForSelector('[data-f="all"]'); await sp.click('[data-f="all"]'); await sp.click('tr[data-t]'); await sp.waitForSelector('#thread .msg');
    await sp.fill('#reply-text', 'Following up: all good now?'); await sp.press('#reply-text', 'Enter'); await sp.waitForTimeout(300);
    await shot(sp, 'admin-support-agent');
    await adm.evaluate(x => localStorage.setItem('mockdb', x), JSON.stringify(await db(sp)));
    await c3.close();
    await adm.click('#refresh'); await adm.waitForTimeout(300);
    await adm.click('a.nav[href="#/support"]'); await adm.click('a.nav[href="#/team"]'); await adm.waitForSelector('tr[data-email="helper@test.dev"]');
    const hrow = await adm.$$eval('tr[data-email="helper@test.dev"] td', tds => tds.map(t => t.textContent.trim()));
    const arow = await adm.$$eval('tr[data-email="admin@test.dev"] td', tds => tds.map(t => t.textContent.trim()));
    ok('Team page counts each person\'s replies, solved tickets and logins', hrow[3] === '1' && hrow[5] === '1' && arow[2] === '1' && arow[3] === '1', hrow.join('|') + ' / ' + arow.join('|'));
    ok('Team activity shows who logged in', /helper@test\.dev logged in/.test(await adm.textContent('.feed')));
    await shot(adm, 'admin-team');

    /* ---------- Christmas, switched on from the admin ---------- */
    await adm.click('a.nav[href="#/settings"]'); await adm.waitForSelector('#season-form');
    await adm.check('#season-form [name=on]'); await adm.click('#season-form button[type=submit]'); await adm.waitForTimeout(300);
    d = await db(adm);
    ok('Admin turns on Christmas for everyone', d.tables.momentum_settings[0].season === 'christmas' && d.tables.momentum_admin_log.some(a => a.action === 'settings.season'));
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
    await ph.waitForFunction(() => window.Momentum && Momentum.Store.state.onboarded && Momentum.Store.state.points === 1375, null, { timeout: 8000 });
    ok('Logging in on a new phone brings the data back', true);
    await shot(ph, 'app-restored');
    await c2.close();

    /* ---------- editing before the setup SQL ---------- */
    await adm.evaluate(() => { const d = JSON.parse(localStorage.getItem('mockdb')); d.rev = false; d.tables.momentum_users.forEach(r => delete r.admin_rev); localStorage.setItem('mockdb', JSON.stringify(d)); });
    await adm.click('#refresh'); await adm.waitForTimeout(300);
    await adm.fill('#cmd', 'points priya 5'); await adm.press('#cmd', 'Enter');
    await adm.waitForSelector('.crumbs:has-text("~/setup")');
    ok('Without the setup SQL, edits are blocked and Setup explains why', /run the SQL below/.test(await adm.textContent('.main')));
    await shot(adm, 'admin-setup');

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
