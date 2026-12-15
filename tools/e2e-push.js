// Tests the phone-notification function (momentum-admin/setup/momentum-push.ts) under Deno,
// against a fake Supabase REST API and a fake push service. Needs `deno` (DENO env or PATH) and openssl.
// Usage: node tools/e2e-push.js [path/to/momentum-push.ts]
const http = require('http'), https = require('https'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn, execFileSync } = require('child_process');
const FN = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'momentum-admin', 'setup', 'momentum-push.ts'));
const DENO = process.env.DENO || 'deno';
const results = []; const ok = (n, c, i = '') => results.push([c ? 'PASS' : 'FAIL', n, i]);

/* ---------- fake PostgREST ---------- */
const T = { momentum_push_config: [{ id: 1, vapid_public: null, vapid_private: null, cron_secret: 'cron-123' }], momentum_push_subs: [], momentum_push_sent: [], momentum_users: [], momentum_announcements: [], momentum_tickets: [], momentum_ticket_msgs: [] };
function filt(rows, q) {
  for (const [k, v] of q) {
    if (k === 'select' || k === 'order') continue;
    const [op, ...rest] = v.split('.'); const val = rest.join('.');
    rows = rows.filter(r => {
      const x = r[k];
      if (op === 'eq') return String(x) === val;
      if (op === 'is') return val === 'null' ? x == null : String(x) === val;
      if (op === 'in') return val.replace(/^\(|\)$/g, '').split(',').includes(String(x));
      if (op === 'lt') return String(x) < val;
      return true;
    });
  }
  return rows;
}
const rest = http.createServer((q, s) => {
  let body = ''; q.on('data', c => body += c); q.on('end', () => {
    const u = new URL(q.url, 'http://x'), table = u.pathname.replace('/rest/v1/', '');
    if (!q.headers.apikey) { s.writeHead(401); return s.end('no key'); }
    // Supabase Auth: who is this login? (only the test user's token is valid)
    const logins = { 'Bearer user1-jwt': '11111111-1111-1111-1111-111111111111', 'Bearer staff-jwt': '99999999-9999-9999-9999-999999999999' };
    if (u.pathname === '/auth/v1/user') { const id = logins[q.headers.authorization]; if (id) { s.setHeader('Content-Type', 'application/json'); return s.end(JSON.stringify({ id })); } s.writeHead(401); return s.end('{}'); }
    const rows = T[table]; if (!rows) { s.writeHead(404); return s.end('no table ' + table); }
    const params = [...u.searchParams.entries()];
    const hit = filt(rows, params);
    s.setHeader('Content-Type', 'application/json');
    if (q.method === 'GET') return s.end(JSON.stringify(hit));
    if (q.method === 'POST') {
      const r = JSON.parse(body);
      if (table === 'momentum_push_sent' && rows.some(x => x.user_id === r.user_id && x.day === r.day && x.key === r.key)) { s.writeHead(409); return s.end('{"message":"duplicate"}'); }
      rows.push(r); s.writeHead(201); return s.end('');
    }
    if (q.method === 'PATCH') { hit.forEach(r => Object.assign(r, JSON.parse(body))); return s.end(''); }
    if (q.method === 'DELETE') { T[table] = rows.filter(r => !hit.includes(r)); return s.end(''); }
  });
});

/* ---------- fake push service (https, self-signed) ---------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'push-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(tmp, 'k.pem'), '-out', path.join(tmp, 'c.pem'), '-days', '1', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'], { stdio: 'ignore' });
const pushes = [];
const push = https.createServer({ key: fs.readFileSync(path.join(tmp, 'k.pem')), cert: fs.readFileSync(path.join(tmp, 'c.pem')) }, (q, s) => {
  const chunks = []; q.on('data', c => chunks.push(c)); q.on('end', () => {
    const body = Buffer.concat(chunks);
    pushes.push({ path: q.url, auth: q.headers.authorization || '', enc: q.headers['content-encoding'], ttl: q.headers.ttl, bytes: body.length, body });
    if (q.url.includes('gone')) { s.writeHead(410); return s.end(); }
    s.writeHead(201); s.end();
  });
});

/* ---------- a subscription with real P-256 keys ---------- */
const crypto = require('crypto');
const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const keys = { p256dh: b64u(ecdh.getPublicKey()), auth: b64u(crypto.randomBytes(16)) };

const istNow = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, h: +p.hour % 24, m: +p.minute }; };
const hm = mins => { mins = ((mins % 1440) + 1440) % 1440; return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0'); };

(async () => {
  await new Promise(r => rest.listen(8795, '127.0.0.1', r));
  await new Promise(r => push.listen(8796, '127.0.0.1', r));
  const n = istNow(), nowM = n.h * 60 + n.m;
  const U1 = '11111111-1111-1111-1111-111111111111', U2 = '22222222-2222-2222-2222-222222222222';
  T.momentum_users.push({ id: U1, plan: 'plus', data: {
    settings: { reminders: true },
    meds: [{ id: 'm-bp', name: 'BP tablet', dose: '1 tablet', note: 'After food', times: [hm(nowM - 3)], paused: false },
           { id: 'm-old', name: 'Old med', dose: '1', times: [hm(nowM - 40)], paused: false },
           { id: 'm-p', name: 'Paused med', dose: '1', times: [hm(nowM - 2)], paused: true }],
    tasks: [{ id: 't-walk', title: 'Walk', repeat: 'daily', time: hm(nowM - 1), tiny: 'Step outside' }, { id: 't-later', title: 'Later', repeat: 'daily', time: hm(nowM + 30) }],
    log: { [n.day]: { tasks: {}, doses: {} } }
  } });
  T.momentum_users.push({ id: U2, plan: 'basic', data: { settings: { reminders: false }, meds: [{ id: 'm1', name: 'X', dose: '1', times: [hm(nowM - 1)] }], tasks: [], log: {} } });
  T.momentum_push_subs.push({ endpoint: 'https://127.0.0.1:8796/sub/a', user_id: U1, tz: 'Asia/Kolkata', sub: { endpoint: 'https://127.0.0.1:8796/sub/a', keys } });
  T.momentum_push_subs.push({ endpoint: 'https://127.0.0.1:8796/sub/gone', user_id: U1, tz: 'Asia/Kolkata', sub: { endpoint: 'https://127.0.0.1:8796/sub/gone', keys } });
  T.momentum_push_subs.push({ endpoint: 'https://127.0.0.1:8796/sub/b', user_id: U2, tz: 'Asia/Kolkata', sub: { endpoint: 'https://127.0.0.1:8796/sub/b', keys } });
  T.momentum_announcements.push({ id: 7, title: 'Hello', body: 'News', audience: 'plus', active: true, push: true, pushed_at: null });

  const env = Object.assign({}, process.env, { SUPABASE_URL: 'http://127.0.0.1:8795', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_test', DENO_NO_UPDATE_CHECK: '1', NODE_TLS_REJECT_UNAUTHORIZED: '0', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' });
  const fn = spawn(DENO, ['run', '--allow-net', '--allow-env', '--allow-read', '--allow-sys', '--unsafely-ignore-certificate-errors=127.0.0.1', FN], { env });
  let out = ''; fn.stdout.on('data', d => out += d); fn.stderr.on('data', d => out += d);
  let port = null;
  for (let i = 0; i < 600 && !port; i++) { await new Promise(r => setTimeout(r, 200)); const m = out.match(/http:\/\/[^:]+:(\d+)/); if (m) port = +m[1]; }
  try {
    if (!port) throw new Error('function did not start: ' + out.slice(-400));
    const F = `http://127.0.0.1:${port}/`;
    const g = await (await fetch(F + '?key')).json();
    ok('GET returns a VAPID public key it created itself', /^[A-Za-z0-9_-]{80,}$/.test(g.publicKey || '') && T.momentum_push_config[0].vapid_private, g.publicKey);
    const again = await (await fetch(F + '?key')).json();
    ok('The key stays the same on later calls', again.publicKey === g.publicKey);
    ok('POST without the scheduler secret is refused', (await fetch(F, { method: 'POST' })).status === 403);
    const r1 = await (await fetch(F, { method: 'POST', headers: { 'x-cron': 'cron-123' } })).json();
    const toA = pushes.filter(p => p.path === '/sub/a');
    ok('Due dose, due task and the announcement are sent (3 to the phone)', toA.length === 3, JSON.stringify(r1) + ' ' + out.slice(-300));
    ok('Pushes are encrypted (aes128gcm) and signed (VAPID)', toA.every(p => p.enc === 'aes128gcm' && /^vapid t=/.test(p.auth) && p.bytes > 0));
    let ece = null; try { ece = require(require.resolve('http_ece', { paths: [process.env.ECE_PATH || __dirname] })); } catch (e) { /* optional */ }
    if (ece) {
      const msgs = toA.map(p => JSON.parse(ece.decrypt(p.body, { version: 'aes128gcm', privateKey: ecdh, authSecret: keys.auth }).toString()));
      ok('The phone can decrypt them: medicine name and dose, no points', msgs.some(m => m.title === 'BP tablet · ' + hm(nowM - 3) && m.body === '1 tablet, After food' && !/pts|points/.test(m.body)) && msgs.some(m => m.title === 'Walk') && msgs.some(m => m.title === 'Hello'), JSON.stringify(msgs));
    }
    ok('Old, future and paused items are not sent', T.momentum_push_sent.map(r => r.key).sort().join() === ['dose:m-bp@' + hm(nowM - 3), 'task:t-walk'].sort().join(), T.momentum_push_sent.map(r => r.key).join());
    ok('A user with reminders off gets nothing', !pushes.some(p => p.path === '/sub/b'));
    ok('A phone that is gone (410) is removed', !T.momentum_push_subs.some(s => s.endpoint.includes('gone')) && r1.removed === 1);
    ok('Announcement is marked as pushed', !!T.momentum_announcements[0].pushed_at);
    const before = pushes.length;
    await fetch(F, { method: 'POST', headers: { 'x-cron': 'cron-123' } });
    ok('Running again does not repeat reminders', pushes.length === before);
    // mark the dose taken in a fresh day: nothing new
    T.momentum_push_sent.length = 0; T.momentum_users[0].data.log[n.day] = { tasks: { 't-walk': 'done' }, doses: { ['m-bp@' + hm(nowM - 3)]: 'taken' } };
    await fetch(F, { method: 'POST', headers: { 'x-cron': 'cron-123' } });
    ok('Things already done are not reminded', pushes.length === before);

    // support replies: a notification for each new reply the person hasn't read yet
    const iso = ms => new Date(Date.now() + ms).toISOString();
    T.momentum_tickets.push({ id: 5, user_id: U1, subject: 'Points missing', last_from: 'admin', updated_at: iso(-60000), user_seen_at: iso(-3600000), user_pushed_at: null });
    T.momentum_tickets.push({ id: 6, user_id: U1, subject: 'Already read', last_from: 'admin', updated_at: iso(-60000), user_seen_at: iso(-1000), user_pushed_at: null });
    T.momentum_tickets.push({ id: 8, user_id: U1, subject: 'Waiting on us', last_from: 'user', updated_at: iso(-60000), user_seen_at: null, user_pushed_at: null });
    T.momentum_ticket_msgs.push({ id: 1, ticket_id: 5, from_admin: false, body: 'My points are missing', at: iso(-120000) });
    T.momentum_ticket_msgs.push({ id: 2, ticket_id: 5, from_admin: true, body: 'Fixed! I have added the missing points to your account.', at: iso(-60000) });
    T.momentum_users[1].data.settings.supportPush = false;
    T.momentum_tickets.push({ id: 7, user_id: U2, subject: 'Alerts off', last_from: 'admin', updated_at: iso(-60000), user_seen_at: null, user_pushed_at: null });
    const b2 = pushes.length;
    const r3 = await (await fetch(F, { method: 'POST', headers: { 'x-cron': 'cron-123' } })).json();
    const sup = pushes.slice(b2);
    ok('An unread support reply reaches the phone (the 5-minute check)', sup.length === 1 && sup[0].path === '/sub/a' && r3.supportSent === 1, JSON.stringify(r3));
    if (ece) {
      const m = JSON.parse(ece.decrypt(sup[0].body, { version: 'aes128gcm', privateKey: ecdh, authSecret: keys.auth }).toString());
      ok('It says support replied, shows the reply and opens that chat', m.title === '💬 MOMENTUM support replied' && /added the missing points/.test(m.body) && m.tag === 'support-5' && m.url === './index.html#chat=5', JSON.stringify(m));
    }
    ok('Replies already read, waiting on us, or with alerts off are not sent', !pushes.slice(b2).some(p => p.path === '/sub/b') && sup.length === 1);
    ok('The reply is remembered, so it is sent once', !!T.momentum_tickets.find(t => t.id === 5).user_pushed_at);
    await fetch(F, { method: 'POST', headers: { 'x-cron': 'cron-123' } });
    ok('Running again does not repeat it', pushes.length === b2 + 1);
    // a new reply, and the admin console asks for it straight away
    Object.assign(T.momentum_tickets.find(t => t.id === 5), { updated_at: iso(1000) });
    ok('An instant send needs a real login', (await fetch(F, { method: 'POST', body: JSON.stringify({ kind: 'support' }), headers: { 'Content-Type': 'application/json' } })).status === 403
      && (await fetch(F, { method: 'POST', body: JSON.stringify({ kind: 'support' }), headers: { 'Content-Type': 'application/json', Authorization: 'Bearer someone-else' } })).status === 403);
    const r4 = await (await fetch(F, { method: 'POST', body: JSON.stringify({ kind: 'support' }), headers: { 'Content-Type': 'application/json', Authorization: 'Bearer staff-jwt' } })).json();
    ok('The admin console\'s instant send delivers the new reply', r4.supportSent === 1 && pushes.length === b2 + 2, JSON.stringify(r4));
    // "Send a test notification" in the app's Settings: to your own phone only
    ok('A test notification needs you to be logged in', (await fetch(F, { method: 'POST', body: JSON.stringify({ kind: 'test' }), headers: { 'Content-Type': 'application/json' } })).status === 403);
    const b3 = pushes.length;
    const r5 = await (await fetch(F, { method: 'POST', body: JSON.stringify({ kind: 'test' }), headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user1-jwt' } })).json();
    ok('A test notification reaches your own phone (and nobody else\'s)', r5.sent === 1 && r5.phones === 1 && pushes.length === b3 + 1 && pushes[pushes.length - 1].path === '/sub/a', JSON.stringify(r5));
    // the app's service worker: every push shows a notification (iPhone turns push off after silent ones)
    {
      const vm = require('vm'), handlers = {}, shown = [], posted = [];
      const client = { visibilityState: 'visible', focused: true, postMessage: m => posted.push(m) };
      const self = { addEventListener: (t, f) => { handlers[t] = f; }, registration: { showNotification: async (title, o) => { shown.push({ title, ...o }); } }, clients: { matchAll: async () => [client], claim: async () => {} }, skipWaiting: () => {}, location: { origin: 'http://x' } };
      vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), { self, caches: {}, fetch: async () => ({}), URL, Promise, console });
      const fire = async m => { let p; handlers.push({ data: { json: () => m, text: () => '' }, waitUntil: x => { p = x; } }); await p; };
      await fire({ title: '💬 MOMENTUM support replied', body: 'Hi', tag: 'support-5', url: './index.html#chat=5' });
      ok('Service worker shows a support notification even while the app is open', shown.length === 1 && shown[0].tag === 'support-5' && shown[0].data.url === './index.html#chat=5', JSON.stringify(shown));
      ok('…and tells the open app, so it refreshes the chat (and closes it if that chat is on screen)', posted.length === 1 && posted[0].type === 'support-reply' && posted[0].tag === 'support-5');
      await fire({ title: 'Vitamin D · 08:00', body: '1 tablet', tag: 'dose-x' });
      ok('Reminders are shown too', shown.length === 2 && shown[1].tag === 'dose-x');
    }
    // streak nudge logic (pure function)
    fs.writeFileSync(path.join(tmp, 't.ts'), `import { dueReminders } from ${JSON.stringify('file://' + FN)};
const now = new Date('2026-12-14T14:35:00Z'); // 20:05 IST
const log: Record<string, unknown> = {}; for (const d of ['2026-12-11','2026-12-12','2026-12-13']) log[d] = { tasks: { a: 'done' } };
const a = dueReminders({ tasks: [], meds: [], log }, 'Asia/Kolkata', now);
const b = dueReminders({ tasks: [], meds: [], log: { ...log, '2026-12-14': { doses: { x: 'taken' } } } }, 'Asia/Kolkata', now);
const c = dueReminders({ tasks: [{ id: 'w', title: 'W', repeat: 'daily', time: '20:00' }], meds: [], log: { '2026-12-14': { rest: true } } }, 'Asia/Kolkata', now);
const d = dueReminders({ tasks: [{ id: 'w', title: 'W', repeat: 'weekdays', time: '20:00' }], meds: [], log: {} }, 'Asia/Kolkata', new Date('2026-12-13T14:35:00Z'));
console.log(JSON.stringify({ a: a.map(x => x.title), b: b.length, c: c.length, d: d.length }));`);
    const t = JSON.parse(execFileSync(DENO, ['run', '--allow-net', '--allow-env', '--allow-read', path.join(tmp, 't.ts')], { env: Object.assign({}, env, { MOMENTUM_NO_SERVE: '1' }) }).toString().trim().split('\n').pop());
    ok('8 pm streak nudge when nothing is done yet', t.a.length === 1 && /3-day streak/.test(t.a[0]), JSON.stringify(t.a));
    ok('No streak nudge once something is done', t.b === 0);
    ok('Rest day: no task reminders', t.c === 0);
    ok('Weekday tasks are not reminded on Sunday', t.d === 0);
    // refills, the weekly report and the "✓ Taken" button (pure function)
    fs.writeFileSync(path.join(tmp, 't2.ts'), `import { dueReminders } from ${JSON.stringify('file://' + FN)};
const meds = [{ id: 'bp', name: 'BP tablet', dose: '1', times: ['08:00', '20:00'], stock: 5 }, { id: 'vd', name: 'Vitamin D', times: ['09:00'], stock: 30 }, { id: 'zz', name: 'Old', times: ['09:00'], stock: 0, paused: true }];
const r10 = dueReminders({ tasks: [], meds, log: {} }, 'Asia/Kolkata', new Date('2026-12-15T04:35:00Z')); // 10:05 IST Tuesday
const r8 = dueReminders({ tasks: [], meds, log: {} }, 'Asia/Kolkata', new Date('2026-12-15T02:35:00Z'));  // 08:05 IST
const log: Record<string, any> = {};
for (const d of ['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12']) log[d] = { tasks: { a: 'done', b: 'done' }, doses: { 'bp@08:00': 'taken', 'bp@20:00': 'taken', 'vd@09:00': 'taken' } };
log['2026-12-13'] = { tasks: { a: 'done' }, doses: { 'bp@08:00': 'taken', 'vd@09:00': 'taken' } };
const sun = dueReminders({ tasks: [], meds: meds.map(m => ({ ...m, stock: 99 })), log }, 'Asia/Kolkata', new Date('2026-12-13T13:35:00Z')); // Sunday 19:05 IST
const off = dueReminders({ tasks: [], meds, log, settings: { weeklyReport: false } }, 'Asia/Kolkata', new Date('2026-12-13T13:35:00Z'));
console.log(JSON.stringify({ r10: r10.map(x => [x.title, x.body, x.url]), r8: r8.map(x => [x.title, x.actions]), sun: sun.map(x => [x.title, x.body, x.url]), off: off.length }));`);
    const t2 = JSON.parse(execFileSync(DENO, ['run', '--allow-net', '--allow-env', '--allow-read', path.join(tmp, 't2.ts')], { env: Object.assign({}, env, { MOMENTUM_NO_SERVE: '1' }) }).toString().trim().split('\n').pop());
    ok('Refill reminder at 10 am when 3 days or less are left (not for paused or well-stocked medicines)', t2.r10.length === 1 && /Refill soon: BP tablet/.test(t2.r10[0][0]) && /About 2 days left/.test(t2.r10[0][1]) && t2.r10[0][2] === './index.html#refill=bp', JSON.stringify(t2.r10));
    ok('Dose reminders carry a "✓ Taken" button that logs that dose', t2.r8.length === 1 && t2.r8[0][1][0].title === '✓ Taken' && t2.r8[0][1][0].url === './index.html#quick=dose:bp%4008%3A00', JSON.stringify(t2.r8));
    ok('Sunday 7 pm weekly report with doses, tasks and active days', t2.sun.length === 1 && t2.sun[0][0] === 'Your week with MOMENTUM 📊' && /20 of 20 doses · 13 tasks · 7\/7 active days/.test(t2.sun[0][1]) && t2.sun[0][2] === './index.html#week', JSON.stringify(t2.sun));
    ok('The weekly report can be turned off', t2.off === 0);
  } catch (e) { ok('Test run finished', false, e.message); }
  finally { fn.kill(); rest.close(); push.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  const w = Math.max(...results.map(r => r[1].length));
  results.forEach(([s, n2, i]) => console.log(`${s}  ${n2.padEnd(w)}  ${s === 'FAIL' ? i : ''}`));
  const f = results.filter(r => r[0] === 'FAIL').length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})();
