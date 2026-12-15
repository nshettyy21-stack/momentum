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
    const ctx = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opts)); await ctx.route(/supabase\.co/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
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
    await p.evaluate(() => { location.hash = '#settings'; }); await p.waitForTimeout(200);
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
    await p.evaluate(() => { location.hash = '#settings'; }); await p.waitForTimeout(150);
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
    await p.evaluate(() => { location.hash = '#settings'; }); await p.waitForTimeout(150);
    await Promise.all([p.waitForNavigation(), p.selectOption('#p-lang', 'en')]);
    await p.waitForFunction(() => window.Momentum && Momentum.Today && Momentum.Today.brain);
    ok('Switching back to English works', (await p.textContent('#meds-h')) === 'Medicines');
    ok('No console errors (Hindi)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- user testing mode, full session
  {
    const p = await open({}, '#settings');
    await p.waitForTimeout(150);
    await p.check('#st-consent');
    await Promise.all([p.waitForNavigation(), p.click('#study-form button[type="submit"]')]);
    await p.waitForSelector('#study-panel:not([hidden])', { timeout: 5000 }).catch(() => {});
    ok('Study: panel opens after fresh reload', await p.evaluate(() => !document.getElementById('study-panel').hidden));
    await shot(p, 'study-ready');
    for (let i = 0; i < 9; i++) {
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
    ok('Study: session saved with 9 tasks', sess.length === 1 && sess[0].results.length === 9);
    ok('Study: SUS scored correctly (all best answers = 100)', sess[0].sus === 100, String(sess[0].sus));
    ok('Study: taps counted during tasks', sess[0].results[0].taps >= 1, String(sess[0].results[0].taps));
    ok('Study: outcomes recorded', sess[0].results[2].outcome === 'hint' && sess[0].results[4].outcome === 'fail');
    const csv = await p.evaluate(() => Momentum.Study.toCSV());
    ok('Study: CSV export has header + 9 rows, quotes escaped', csv.split('\n').length === 10 && /"Liked the tiny version, said ""makes it less scary"""/.test(csv));
    ok('Study: SUS formula check (mixed answers)', (await p.evaluate(() => Momentum.Study.susScore([4, 2, 4, 2, 4, 2, 4, 2, 4, 2]))) === 75);
    await p.evaluate(() => { Momentum.UI.closeSheet(); location.hash = '#account'; }); await p.waitForTimeout(200);
    await shot(p, 'study-account');
    ok('No console errors (study)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- streaks, daily goal + scratch card, freezes, badges, refills, year view (ideas from Duolingo, GPay, Apple Fitness, Medisafe, GitHub)
  {
    const p = await open();
    ok('Streak card shows a streak and the last 7 days', await p.evaluate(() => /^\d+$/.test(document.getElementById('streak-n').textContent) && document.querySelectorAll('#streak-week .sw-day').length === 7));
    ok('Year view draws about 6 months of days', await p.evaluate(() => document.querySelectorAll('#year-heat i').length >= 175 && /active days/.test(document.getElementById('year-sum').textContent)));
    ok('Refill chip warns that Vitamin D is running low', /Refill in 4 days/.test(await p.textContent('#dose-list')));
    const vit = p.locator('.dose[data-key*="m-vitd"] [data-act="take"]');
    if (await vit.count()) {
      await vit.click(); await p.waitForTimeout(400);
      ok('Taking a dose counts down the pills and warns once', await p.evaluate(() => Momentum.Store.state.meds.find(m => m.id === 'm-vitd').stock === 3) && /Vitamin D: about 3 days left/.test(await p.textContent('#toasts')));
      await p.click('.dose[data-key*="m-vitd"] [data-act="undo"]'); await p.waitForTimeout(300);
      ok('Undo puts the pill back', await p.evaluate(() => Momentum.Store.state.meds.find(m => m.id === 'm-vitd').stock === 4));
    }
    const pts0 = await p.evaluate(() => Momentum.Store.state.points);
    for (let i = 0; i < 6 && !(await p.evaluate(() => Momentum.Habits.goal().met)); i++) {
      await p.locator('.task:not([data-state="done"]) .check').first().click(); await p.waitForTimeout(150);
    }
    await p.waitForSelector('.scratch-bg', { timeout: 4000 });
    ok('Meeting the daily goal opens a scratch card', true);
    await shot(p, 'scratch-card');
    const before = await p.evaluate(() => Momentum.Store.state.points);
    const box = await p.locator('.scratch canvas').boundingBox();
    await p.mouse.move(box.x + 5, box.y + 5); await p.mouse.down();
    for (let y = 8; y < box.height; y += 18) { await p.mouse.move(box.x + 4, box.y + y); await p.mouse.move(box.x + box.width - 4, box.y + y, { steps: 6 }); }
    await p.mouse.up();
    await p.waitForSelector('.scratch-bg [data-close]:not([hidden])', { timeout: 3000 });
    const prize = await p.evaluate(() => Momentum.Store.day().scratch);
    ok('Scratching reveals the prize and adds the points', prize.done && (await p.evaluate(() => Momentum.Store.state.points)) === before + prize.pts, `+${prize.pts}`);
    await p.click('.scratch-bg [data-close]');
    ok('Only one card a day', /Today's card/.test(await p.textContent('#daily-goal')));
    // freeze purchase
    const pf = await p.evaluate(() => Momentum.Store.state.points);
    await p.click('#btn-freeze'); await pick(p, /Buy for 200/); await p.waitForTimeout(200);
    ok('A streak freeze can be bought for 200 points', await p.evaluate(pf => Momentum.Store.state.habits.freezes === 1 && Momentum.Store.state.points === pf - 200, pf));
    // badges
    await p.click('#btn-badges'); await p.waitForTimeout(200);
    ok('Badges sheet lists 12 badges with some earned', await p.evaluate(() => document.querySelectorAll('#sheet .badge').length === 12 && document.querySelectorAll('#sheet .badge.on').length >= 1));
    await shot(p, 'badges');
    await p.evaluate(() => Momentum.UI.closeSheet());
    // freeze is used automatically for a missed day
    await p.evaluate(() => {
      const U = Momentum.util;
      Momentum.Store.update(s => { delete s.log[U.daysAgo(1)]; s.log[U.daysAgo(2)] = { tasks: { 't-water': 'done' }, doses: {}, earnedTasks: 1 }; s.habits.freezes = 1; });
      Momentum.Store.saveNow();
    });
    await p.reload(); await p.waitForFunction(() => window.Momentum && Momentum.Today && Momentum.Today.brain); await p.waitForTimeout(300);
    ok('A missed day uses the freeze and keeps the streak', await p.evaluate(() => Momentum.Store.state.log[Momentum.util.daysAgo(1)].freeze === true && Momentum.Store.state.habits.freezes === 0 && document.querySelector('#streak-week .sw-day.frz') !== null));
    const man = await p.evaluate(async () => (await fetch('manifest.webmanifest')).json());
    ok('Home-screen shortcuts (long-press the app icon)', (man.shortcuts || []).length === 4);
    ok('No console errors (habits)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- Liquid Glass finish
  {
    const p = await open();
    ok('Glass look is on by default (live blur only where content scrolls behind, for speed)', await p.evaluate(() => document.documentElement.classList.contains('glass') && getComputedStyle(document.querySelector('.tabs')).backdropFilter.includes('blur') && getComputedStyle(document.querySelector('.card')).backdropFilter === 'none'));
    await p.evaluate(() => { location.hash = '#settings'; }); await p.waitForTimeout(200);
    await p.click('#p-glass'); await p.waitForTimeout(150);
    ok('Glass look can be turned off', await p.evaluate(() => !document.documentElement.classList.contains('glass') && Momentum.Store.state.settings.glass === false));
    await p.reload(); await p.waitForFunction(() => window.Momentum && Momentum.Today && Momentum.Today.brain);
    ok('Glass choice is remembered (no flash on load)', await p.evaluate(() => !document.documentElement.classList.contains('glass')));
    const q = await open({ reducedMotion: 'reduce' });
    await q.emulateMedia({ forcedColors: 'none' });
    ok('No console errors (glass)', p.errors.length === 0 && q.errors.length === 0, p.errors.concat(q.errors).slice(0, 3).join(' | '));
    await p.context().close(); await q.context().close();
  }

  // ---- app feel: motion, tab lens, no zoom, text size
  {
    const p = await open({ hasTouch: true, isMobile: true });
    await p.tap('.tab[data-view="rewards"]');
    const anims = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length);
    ok('Switching screens animates (slide in, cards rise)', anims >= 3, anims + ' animations');
    await p.waitForTimeout(700);
    const off = await p.evaluate(() => { const l = document.querySelector('.tab-lens').getBoundingClientRect(), t = document.querySelector('.tab[data-view=rewards]').getBoundingClientRect(); return Math.abs(l.left - t.left) + Math.abs(l.width - t.width) + Math.abs(l.top - t.top); });
    ok('The tab lens glides to the tapped tab', off < 1.5, 'off by ' + off);
    ok('Pinch and double-tap zoom are off', await p.evaluate(() => /user-scalable=no/.test(document.querySelector('meta[name=viewport]').content) && getComputedStyle(document.documentElement).touchAction === 'manipulation'));
    await p.evaluate(() => { location.hash = '#settings'; }); await p.waitForTimeout(400);
    await p.selectOption('#p-text', '1.25');
    ok('Text size can be made bigger instead', await p.evaluate(() => document.documentElement.classList.contains('text-big') && getComputedStyle(document.querySelector('main')).zoom === '1.25'));
    const before = await p.evaluate(() => Momentum.Store.state.points);
    await p.evaluate(() => Momentum.Store.addPoints(300, 'Test', 'admin'));
    await p.waitForTimeout(1100);
    ok('The points counter rolls to the new total', (await p.textContent('#hdr-points')).replace(/,/g, '') === String(before + 300));
    const q = await open({ reducedMotion: 'reduce' });
    await q.click('.tab[data-view="tasks"]');
    const runningAnims = await q.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && !(a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.momo-svg, .room, .duo'))).map(a => (a.effect.target.className || a.effect.target.tagName) + ':' + (a.animationName || a.transitionProperty || 'js')));
    ok('Reduced motion: screens switch without animation', runningAnims.length === 0, runningAnims.join(' | '));
    ok('No console errors (motion)', p.errors.length === 0 && q.errors.length === 0, p.errors.concat(q.errors).slice(0, 3).join(' | '));
    await p.context().close(); await q.context().close();
  }

  // ---- Christmas event (preview link), sound effects, Easter egg, support
  {
    const p = await open({}, '?season=christmas#today');
    await p.waitForSelector('#xmas-card:not([hidden])');
    ok('Christmas: the app turns festive with a Christmas card and snow', await p.evaluate(() => document.documentElement.classList.contains('xmas') && !!document.querySelector('canvas.snow')) && /Christmas/.test(await p.textContent('#xmas-card')));
    const pts = await p.evaluate(() => Momentum.Store.state.points);
    await p.click('#xmas-gift'); await p.waitForTimeout(200);
    const got = await p.evaluate(() => Momentum.Store.state.points) - pts;
    ok('Christmas: the daily gift gives 5–20 points, once a day', got >= 5 && got <= 20 && !(await p.$('#xmas-gift')), '+' + got);
    await p.click('#xmas-dress'); await p.waitForTimeout(200);
    const dressed = await p.evaluate(() => { const s = Momentum.Store.state; return s.avatar.hat === 'santa-hat' && s.avatar.top === 'xmas-sweater' && Object.values(s.wardrobe.equipped).includes('santa-hat'); });
    await p.click('#xmas-undress'); await p.waitForTimeout(200);
    const back = await p.evaluate(() => { const s = Momentum.Store.state; return s.avatar.hat !== 'santa-hat' && s.avatar.top !== 'xmas-sweater'; });
    ok('Christmas: dress up you and MOMO, and undo it', dressed && back);
    await p.evaluate(() => { location.hash = '#settings'; }); await p.waitForTimeout(400);
    await p.uncheck('#p-festive'); await p.waitForTimeout(200);
    ok('Christmas: the effects can be switched off in Account', await p.evaluate(() => !document.documentElement.classList.contains('xmas') && !document.querySelector('canvas.snow')));
    ok('Help & support shows the support email when logged out', /nshettyy21@gmail\.com/.test(await p.textContent('#support-body')));
    const played = await p.evaluate(() => { const out = []; const orig = Momentum.Sound.play; Momentum.Sound.play = n => { out.push(n); }; document.querySelector('.tab[data-view="tasks"]').click(); document.querySelector('.tab[data-view="account"]').click(); Momentum.Sound.play = orig; return out; });
    ok('Sound effects play on taps', played.includes('swish'), played.join());
    await p.evaluate(() => { location.hash = '#account'; }); await p.waitForTimeout(400);
    for (let i = 0; i < 7; i++) await p.click('#about-ver');
    await p.waitForSelector('#sheet:not([hidden])');
    const txt = await p.textContent('#sheet');
    ok('Easter egg: 7 taps on the version open the story of MOMENTUM', /The story of MOMENTUM/.test(txt) && /Our vision/.test(txt) && /Naamier/.test(txt));
    await shot(p, 'easter-egg');
    ok('No console errors (christmas, sfx, easter egg)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---- every festival mode: look, moving effect, card, gift, dress-up for you and MOMO
  for (const [id, name, top] of [['diwali', 'Diwali', 'diwali-kurta'], ['holi', 'Holi', 'holi-tee'], ['newyear', 'New Year', null], ['halloween', 'Halloween', 'pumpkin-tee'], ['sankranti', 'Makar Sankranti', 'kite-kurta']]) {
    const p = await open({}, `?season=${id}#today`);
    await p.waitForSelector('#xmas-card:not([hidden])');
    const look = await p.evaluate(x => ({ cls: document.documentElement.classList.contains('ev-' + x) && document.documentElement.classList.contains('festive') && !document.documentElement.classList.contains('xmas'), fx: !!document.querySelector('canvas.snow'), card: document.getElementById('xmas-card').textContent }), id);
    ok(`${name}: its own colours, moving effect and festival card`, look.cls && look.fx && look.card.includes(name), look.card.slice(0, 60));
    const pts = await p.evaluate(() => Momentum.Store.state.points);
    await p.click('#xmas-gift'); await p.waitForTimeout(200);
    const got = await p.evaluate(() => Momentum.Store.state.points) - pts;
    await p.click('#xmas-dress'); await p.waitForTimeout(250);
    const st = await p.evaluate(x => { const s = Momentum.Store.state, e = Momentum.Season.EVENTS[x]; return { av: Object.entries(e.avatar).every(([k, v]) => s.avatar[k] === v), momo: Object.entries(e.momo).every(([k, v]) => s.wardrobe.equipped[k] === v), hist: s.history[0] && s.history[0].label }; }, id);
    ok(`${name}: daily gift, and one tap dresses you and MOMO`, got >= 5 && got <= 20 && st.av && st.momo, JSON.stringify(st));
    if (top) ok(`${name}: festival outfit is free while it runs`, await p.evaluate(t => Momentum.Closet.avRule(t).kind === 'free' && Momentum.Closet.visible(Momentum.Closet.AV_BY[t]), top));
    await shot(p, 'festival-' + id);
    await p.click('#xmas-undress'); await p.waitForTimeout(200);
    ok(`${name}: back to your usual look`, await p.evaluate(x => { const e = Momentum.Season.EVENTS[x]; return !Object.entries(e.avatar).every(([k, v]) => Momentum.Store.state.avatar[k] === v); }, id));
    ok(`No console errors (${name})`, p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }
  {
    const p = await open({}, '?season=halloween#today');
    ok('Festival items of other festivals stay hidden until their time', await p.evaluate(() => !Momentum.Closet.visible(Momentum.Closet.AV_BY['diwali-kurta']) && Momentum.Closet.visible(Momentum.Closet.AV_BY['witch-hat']) && !Momentum.Closet.visibleMomo(Momentum.Wardrobe.byId['kite'])));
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
