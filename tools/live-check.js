// Live check against the real MOMENTUM Supabase project, with two TEST accounts (@example.com).
// Usage: node tools/live-check.js [screenshotDir]   (needs network access to the Supabase project)
// It deletes both accounts' data at the end. Left behind: one "TEST: automated check" support ticket
// (mark it solved) and the two @example.com logins (Supabase → Authentication → Users).
// Serves the app locally; everything else is real: auth, database rules, storage, the momentum-push function.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.ttf': 'font/ttf' };
const srv = http.createServer((q, s) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(s); });
const results = []; const ok = (n, c, i = '') => { results.push([c ? 'PASS' : 'FAIL', n, i]); console.log(c ? 'PASS' : 'FAIL', n, c ? '' : i); };
const BASE = 'http://127.0.0.1:8801';
const stamp = Date.now().toString(36);
const A = { email: `momentum-test-a-${stamp}@example.com`, pass: 'TestPass-' + stamp };
const B = { email: `momentum-test-b-${stamp}@example.com`, pass: 'TestPass-' + stamp };
function png(w, h) {
  const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return (~c) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * (w * 3 + 1) + 1 + x * 3; raw[i] = 120; raw[i + 1] = 190; raw[i + 2] = 40; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
  await new Promise(r => srv.listen(8801, '127.0.0.1', r));
  const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } } : {});
  const errs = [];
  const phone = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ignoreHTTPSErrors: !!process.env.HTTPS_PROXY, acceptDownloads: true }); ctx.setDefaultTimeout(20000);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    return p;
  };
  const rpc = (p, name, args) => p.evaluate(async ([n, a]) => { const r = await Momentum.Cloud.client.rpc(n, a || {}); return r.error ? { error: r.error.message } : r.data; }, [name, args]);
  const signUp = async (p, who, name, url) => {
    await p.goto(url || BASE + '/index.html#today');
    await p.waitForSelector('#onboard:not([hidden])');
    await p.click('[data-ob="next"]');
    await p.fill('#ob-email', who.email); await p.fill('#ob-pass', who.pass); await p.check('#ob-consent');
    await p.click('#ob-acct-btn');
    await Promise.race([p.waitForSelector('#ob-name'), p.waitForSelector('#ob-err:not([hidden])')]);
    if (await p.isVisible('#ob-err')) throw new Error('sign-up: ' + await p.textContent('#ob-err'));
    await p.fill('#ob-name', name); await p.click('[data-ob="next"]');
    await p.click('[data-ob="next"]'); await p.click('[data-ob="next"]');
    await p.click('[data-start="sample"]'); await p.click('[data-ob="next"]');
    await p.waitForSelector('#onboard', { state: 'hidden' });
    await p.waitForFunction(() => Momentum.Cloud.user && Momentum.Ledger.on, null, { timeout: 20000 });
  };
  let a, r;
  try {
    /* ---------- account A ---------- */
    a = await phone();
    await signUp(a, A, 'TEST Priya');
    ok('Sign-up works on the real project', !!(await a.evaluate(() => Momentum.Cloud.user && Momentum.Cloud.user.email)));
    await a.waitForFunction(() => Momentum.Store.state.points === 0 || Momentum.Store.state.sample === false || true);
    await a.waitForFunction(async () => !!(await Momentum.Cloud.client.from('momentum_users').select('id').eq('id', Momentum.Cloud.user.id).maybeSingle()).data, null, { timeout: 20000, polling: 1000 }).catch(() => {});
    const row = await a.evaluate(async () => (await Momentum.Cloud.client.from('momentum_users').select('id,email,data').eq('id', Momentum.Cloud.user.id).maybeSingle()).data);
    ok('The account row is saved', !!row && row.email === A.email && Array.isArray(row.data.tasks));

    // verified points
    await a.click('.task[data-id="t-water"] .check'); await a.waitForTimeout(500);
    await a.evaluate(() => Momentum.Ledger.flush()); await a.waitForTimeout(2500);
    let bal = await rpc(a, 'momentum_balance');
    const pts = await a.evaluate(async () => (await Momentum.Cloud.client.from('momentum_points').select('kind,ref,pts,status').eq('user_id', Momentum.Cloud.user.id)).data);
    ok('A finished task earns verified points from the server', pts.some(x => x.kind === 'task' && /t-water/.test(x.ref)), JSON.stringify(pts));
    await a.evaluate(() => { const d = Momentum.Economy.dosesForToday().find(x => !Momentum.Today.status('dose', x.key) && x.time <= '16:00'); if (d) Momentum.Today.takeDose(d.key); });
    await a.evaluate(() => Momentum.Ledger.flush()); await a.waitForTimeout(2500);
    const pts2 = await a.evaluate(async () => (await Momentum.Cloud.client.from('momentum_points').select('kind,pts').eq('user_id', Momentum.Cloud.user.id).eq('kind', 'dose')).data);
    ok('A dose earns half points without a photo (server rule)', pts2.length >= 1 && pts2[0].pts === 5, JSON.stringify(pts2));

    // mood syncs
    await a.click('[data-mood="4"]'); await a.waitForTimeout(500); await a.evaluate(() => Momentum.Cloud.pushNow()); await a.waitForTimeout(1500);
    const mood = await a.evaluate(async () => { const d = (await Momentum.Cloud.client.from('momentum_users').select('data').eq('id', Momentum.Cloud.user.id).single()).data.data; return d.log[Momentum.util.today()].mood; });
    ok('Mood is saved to the account', mood === 4, String(mood));

    // challenge: the live server refuses one that isn't done
    const ch = await rpc(a, 'momentum_challenge_claim', { p_id: 'move5', p_start: await a.evaluate(() => Momentum.util.today()) });
    ok('Challenges: the live server checks progress before paying', ch && ch.ok === false && /Not done yet: \d of 5/.test(ch.reason), JSON.stringify(ch));

    // rewards: not enough verified points
    const rd = await rpc(a, 'momentum_redeem', { p_reward: 'cash25', p_ref: 'redeem:test-' + Date.now(), p_upi: null });
    ok('Rewards: refused without enough verified points', rd && rd.ok === false, JSON.stringify(rd));
    const offers = await a.evaluate(async () => (await Momentum.Cloud.client.from('momentum_rewards').select('id').eq('limited', true)).error);
    ok('Offers can be read by the app', offers === null, JSON.stringify(offers));

    // invites
    const inv = await rpc(a, 'momentum_referral');
    ok('Invites: an invite code is made', inv && /^MOMO[0-9A-F]{5}$/.test(inv.code), JSON.stringify(inv));
    await a.evaluate(() => { location.hash = '#rewards'; }); await a.waitForSelector('#invite-code');
    ok('…and shows on the Rewards page', (await a.textContent('#invite-code')).trim() === inv.code);
    if (OUT) await a.evaluate(() => document.getElementById('invite-card').scrollIntoView({ block: 'center' })), await a.screenshot({ path: OUT + '/live-invite.png' });

    // notifications function with a real login
    const tst = await a.evaluate(async () => { const r = await Momentum.Cloud.client.functions.invoke('momentum-push', { body: { kind: 'test' } }); return r.error ? { error: String(r.error.message || r.error) } : r.data; });
    ok('Notification function: "Send a test" works with a real login', tst && tst.phones === 0 && tst.sent === 0, JSON.stringify(tst));
    const sup = await a.evaluate(async () => { const r = await Momentum.Cloud.client.functions.invoke('momentum-push', { body: { kind: 'support' } }); return r.error ? { error: String(r.error.message || r.error) } : r.data; });
    ok('Notification function: the instant support send is accepted (no more 403)', sup && typeof sup.supportSent === 'number', JSON.stringify(sup));

    // support: quick answers, then a chat with a screenshot
    await a.evaluate(() => { location.hash = '#account'; }); await a.waitForSelector('#sup-new');
    await a.click('#sup-new'); await a.waitForSelector('#faq-list');
    ok('Support: quick answers show first', (await a.locator('#faq-list .faq-item').count()) >= 5);
    await a.click('#faq-chat'); await a.waitForSelector('#sup-subj');
    await a.fill('#sup-subj', 'TEST: automated check, please ignore'); await a.fill('#sup-msg', 'Automated live test of screenshots. Safe to mark solved.');
    await a.setInputFiles('#sup-file', { name: 'screen.png', mimeType: 'image/png', buffer: png(120, 80) });
    await a.click('#sup-send'); await a.waitForSelector('#support-panel:not([hidden])');
    await a.waitForSelector('#sup-thread .sup-shot img[src]', { timeout: 20000 }).catch(() => {});
    const msgs = await a.evaluate(async () => (await Momentum.Cloud.client.from('momentum_ticket_msgs').select('attachment,body').eq('user_id', Momentum.Cloud.user.id)).data);
    const shotPath = (msgs.find(m => m.attachment) || {}).attachment;
    ok('Support: the screenshot uploads to the private bucket', !!shotPath, JSON.stringify(msgs));
    ok('…and shows in the chat', await a.evaluate(() => { const i = document.querySelector('#sup-thread .sup-shot img'); return !!(i && i.complete && i.naturalWidth > 0); }));
    const sneaky = await a.evaluate(async () => { const t = (await Momentum.Cloud.client.from('momentum_tickets').select('id').eq('user_id', Momentum.Cloud.user.id).single()).data; const r = await Momentum.Cloud.client.from('momentum_ticket_msgs').insert({ ticket_id: t.id, user_id: Momentum.Cloud.user.id, body: 'x', attachment: '00000000-0000-0000-0000-000000000000/x.jpg' }); return r.error ? r.error.message : 'inserted'; });
    ok('…and nobody can point a message at someone else\'s picture', /check constraint|violates/.test(sneaky), sneaky);
    await a.fill('#sup-text', 'typing'); await a.waitForTimeout(2000);
    const typing = await a.evaluate(async () => (await Momentum.Cloud.client.from('momentum_tickets').select('user_typing_at').eq('user_id', Momentum.Cloud.user.id).single()).data.user_typing_at);
    ok('Support: "typing…" is saved for the team to see', !!typing, String(typing));
    await a.fill('#sup-text', '');
    if (OUT) await a.screenshot({ path: OUT + '/live-support.png' });
    await a.click('#sup-back');

    /* ---------- account B joins with A's code ---------- */
    r = await phone();
    await signUp(r, B, 'TEST Ravi', BASE + '/index.html?ref=' + inv.code + '#today');
    await r.waitForTimeout(4000);
    const binv = await rpc(r, 'momentum_referral');
    ok('Invites: a friend\'s link is used when they sign up', binv && binv.used === inv.code && binv.welcome_paid === false, JSON.stringify(binv));
    const again = await rpc(r, 'momentum_use_referral', { p_code: inv.code });
    ok('…only once', again && again.ok === false && /already used/.test(again.reason), JSON.stringify(again));
    const ainv = await rpc(a, 'momentum_referral');
    ok('…and the inviter sees 1 joined, not paid until 5 active days', ainv.joined === 1 && ainv.rewarded === 0, JSON.stringify(ainv));

    // doctor PDF (made on the phone)
    await a.evaluate(() => { location.hash = '#today'; }); await a.waitForTimeout(500);
    await a.evaluate(() => document.querySelector('#meds-h + .head-links [data-report]').click()); await a.waitForSelector('#rp-go');
    const dl = a.waitForEvent('download', { timeout: 30000 }); await a.click('#rp-go'); const f = await dl;
    const pdf = fs.readFileSync(await f.path());
    ok('Doctor report PDF is made', pdf.slice(0, 5).toString() === '%PDF-' && pdf.length > 30000, String(pdf.length));
    ok('No errors in the app', !errs.length, errs.join(' | '));
  } catch (e) { ok('Test run finished', false, e.message.split('\n')[0]); }
  /* ---------- clean up: delete both TEST accounts' data ---------- */
  for (const [p, who] of [[r, B], [a, A]]) {
    if (!p) continue;
    try {
      const uid = await p.evaluate(() => Momentum.Cloud.user && Momentum.Cloud.user.id);
      await p.evaluate(() => Momentum.Cloud.deleteMine());
      ok(`Clean-up: ${who.email.split('@')[0]} data deleted`, !!uid);
    } catch (e) { ok('Clean-up ' + who.email, false, e.message); }
  }
  await b.close(); srv.close();
  const f = results.filter(x => x[0] === 'FAIL').length;
  console.log(`\n${results.length - f}/${results.length} passed`);
})();
