// End-to-end check of the MOMENTUM prototype in a real browser.
// Usage: node tools/e2e.js        (prints PASS/FAIL per check, exits 1 on any failure)
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
const results = [];
const ok = (name, cond, info = '') => { results.push([cond ? 'PASS' : 'FAIL', name, info]); };

(async () => {
  const b = await chromium.launch();
  const fresh = async (opts = {}) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opts)); await ctx.route(/supabase\.co/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    const p = await ctx.newPage();
    p.errors = [];
    p.on('pageerror', e => p.errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') p.errors.push(m.text()); });
    await p.goto(URL + '#today');
    await p.evaluate(() => { Momentum.Store.state.onboarded = true; Momentum.Store.saveNow(); }); // skip first-run setup
    await p.reload();
    await p.waitForFunction(() => window.Momentum && Momentum.Today && Momentum.Today.brain);
    p.on('dialog', d => d.accept());
    return p;
  };
  const pts = p => p.evaluate(() => Momentum.Store.state.points);
  const closeSheet = p => p.evaluate(() => { const s = document.getElementById('sheet'); if (s) s.hidden = true; });

  // ---------- load + layout ----------
  for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1280, 800]]) {
    const p = await fresh({ viewport: { width: w, height: h } });
    for (const v of ['today', 'tasks', 'rewards', 'plans', 'account']) {
      await p.evaluate(v => { location.hash = '#' + v; }, v); await p.waitForTimeout(150);
      const visible = await p.evaluate(v => { const s = document.querySelector(`section.view[data-view="${v}"]`); return s && !s.hidden; }, v);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      ok(`${w}px · ${v} view shows, no sideways scroll`, visible && over <= 1, `overflow ${over}px`);
    }
    ok(`${w}px · no console errors`, p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---------- tasks: points, undo, cap ----------
  {
    const p = await fresh();
    const p0 = await pts(p);
    await p.click('.task[data-id="t-walk"] .check');
    ok('Medium task earns 20 points on Basic', (await pts(p)) - p0 === 20, `${p0} → ${await pts(p)}`);
    await p.click('.task[data-id="t-walk"] [data-act="undo"], .task[data-id="t-walk"] .check');
    ok('Undo removes the points again', (await pts(p)) === p0, `${await pts(p)}`);
    // daily cap: add 4 extra tasks so there are 10 today, complete all
    await p.evaluate(() => Momentum.Store.update(s => { for (let i = 0; i < 4; i++) s.tasks.push({ id: 'x' + i, title: 'Extra ' + i, cat: 'chore', size: 's', repeat: 'daily', time: '', tiny: '', createdOn: '2026-01-01' }); }));
    await p.waitForTimeout(100);
    const ids = await p.evaluate(() => Momentum.Economy.tasksForToday().map(t => t.id));
    for (const id of ids) { await closeSheet(p); await p.click(`.task[data-id="${id}"] .check`).catch(() => {}); }
    const earned = await p.evaluate(() => Momentum.Store.day().earnedTasks);
    ok('Daily cap: only 8 tasks earn points', earned === 8 && ids.length > 8, `${ids.length} tasks, ${earned} earned`);
    const zero = await p.evaluate(() => Object.values(Momentum.Store.day().taskPts).filter(v => v === 0).length);
    ok('Tasks past the cap still count, with 0 points', zero === ids.length - 8, `${zero} at 0`);
    ok('No console errors (tasks)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---------- medicine safeguards ----------
  {
    const p = await fresh();
    const p0 = await pts(p);
    await p.click('.dose[data-key="m-vitd@09:00"] [data-act="take"]');
    ok('Scheduled dose earns 10 points', (await pts(p)) - p0 === 10);
    const again = await p.$('.dose[data-key="m-vitd@09:00"] [data-act="take"]');
    ok('A dose cannot be logged twice', !again);
    await p.evaluate(() => Momentum.Today.render && Momentum.Today.render());
    const before = await pts(p);
    await p.click('.dose[data-key="m-bp@08:00"] [data-act="skip"]'); await p.waitForTimeout(150);
    await p.evaluate(() => [...document.querySelectorAll('#sheet .sheet-option')].find(b => /forgot/i.test(b.textContent)).click());
    ok('Skipping a dose never removes points', (await pts(p)) === before);
    // new medicine added today earns nothing today
    await p.evaluate(() => { location.hash = '#tasks'; });
    await p.fill('#mf-name', 'Test med'); await p.fill('#mf-dose', '1 tablet');
    await p.evaluate(() => { const i = document.querySelector('#mf-times input'); i.value = '23:00'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.click('#mf-submit'); await p.waitForTimeout(100);
    const newMed = await p.evaluate(() => Momentum.Store.state.meds.find(m => m.name === 'Test med'));
    ok('New medicine is saved', !!newMed);
    ok('New medicine earns 0 points on its first day', newMed && (await p.evaluate(m => Momentum.Economy.dosePoints(m), newMed)) === 0);
    await p.evaluate(() => { location.hash = '#today'; }); await p.waitForTimeout(100);
    const b2 = await pts(p);
    await p.click(`.dose[data-key="${newMed.id}@23:00"] [data-act="take"]`);
    ok('Taking a new medicine today gives 0 points', (await pts(p)) === b2);
    // paused medicine disappears from today
    await p.evaluate(() => Momentum.Store.update(s => { s.meds.find(m => m.id === 'm-bp').paused = true; }));
    await p.waitForTimeout(100);
    ok('Paused medicine is hidden from Today', !(await p.$('.dose[data-key^="m-bp@"]')));
    ok('Paused medicine earns 0', (await p.evaluate(() => Momentum.Economy.dosePoints(Momentum.Store.state.meds.find(m => m.id === 'm-bp')))) === 0);
    ok('No console errors (medicines)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---------- plans ----------
  {
    const p = await fresh();
    await p.evaluate(() => Momentum.Store.update(s => { s.plan.id = 'plus'; }));
    const p0 = await pts(p);
    await p.click('.task[data-id="t-walk"] .check');
    ok('Plus gives 1.5x (medium task = 30)', (await pts(p)) - p0 === 30, `${(await pts(p)) - p0}`);
    ok('Plus claim limit is ₹199 (50% of ₹399)', (await p.evaluate(() => Momentum.Economy.plan.monthlyClaim)) === 199);
    await p.evaluate(() => Momentum.Store.update(s => { s.plan.id = 'basic'; }));
    ok('Basic claim limit is ₹149 (50% of ₹299)', (await p.evaluate(() => Momentum.Economy.plan.monthlyClaim)) === 149);
    await p.context().close();
  }

  // ---------- rewards ----------
  {
    const p = await fresh();
    await p.evaluate(() => { location.hash = '#rewards'; }); await p.waitForTimeout(150);
    const prem = await p.evaluate(() => [...document.querySelectorAll('.reward')].filter(r => /Unlock with Plus/.test(r.textContent)).length);
    ok('Premium rewards locked on Basic', prem > 0, `${prem} locked`);
    await p.evaluate(() => Momentum.Store.update(s => { s.redemptions = []; })); await p.waitForTimeout(100);
    await p.evaluate(() => [...document.querySelectorAll('.reward')].find(x => x.textContent.includes('lunch thali')).querySelector('.btn').click());
    await p.waitForTimeout(150);
    ok('Without an account, claiming asks you to sign up (points are verified first)', /Create a free account to claim/.test(await p.textContent('#sheet')));
    await closeSheet(p);
    // signed in with verified points (the server side is tested in e2e-cloud)
    await p.evaluate(() => { Object.defineProperty(Momentum.Ledger, 'on', { get: () => true }); Momentum.Ledger.redeem = async () => ({ ok: true }); Momentum.Ledger.adopt = () => {}; Momentum.Store.update(s => { s.redemptions = []; }); });
    await p.waitForTimeout(100);
    const p0 = await pts(p);
    await p.evaluate(() => [...document.querySelectorAll('.reward')].find(x => x.textContent.includes('lunch thali')).querySelector('.btn').click());
    await p.waitForTimeout(150);
    await p.evaluate(() => [...document.querySelectorAll('#sheet .btn')].find(b => /get coupon/i.test(b.textContent)).click());
    await p.waitForTimeout(150);
    const codeTxt = await p.evaluate(() => (document.querySelector('#sheet .reward-code') || {}).textContent || '');
    ok('Claiming a coupon spends 170 points', p0 - (await pts(p)) === 170, `${p0} → ${await pts(p)}`);
    ok('Coupon code is shown', /^MOMO-/.test(codeTxt), codeTxt);
    const left = await p.evaluate(() => Momentum.Economy.claimLeft());
    ok('Monthly limit tracks claims (₹149 − ₹60 = ₹89)', left === 89, `left ₹${left}`);
    await closeSheet(p);
    const blocked = await p.evaluate(() => [...document.querySelectorAll('.reward')].find(x => x.textContent.includes('gym day pass')).querySelector('.btn').disabled);
    ok('Reward over the monthly limit cannot be claimed', blocked);
    // cashback on Plus: UPI validation
    await p.evaluate(() => Momentum.Store.update(s => { s.plan.id = 'plus'; })); await p.waitForTimeout(100);
    await p.evaluate(() => [...document.querySelectorAll('.reward')].find(x => x.textContent.includes('₹25 cashback')).querySelector('.btn').click());
    await p.waitForTimeout(150);
    await p.fill('#upi-id', 'not a upi');
    const before = await pts(p);
    await p.evaluate(() => [...document.querySelectorAll('#sheet .btn')].find(b => /claim|send|get/i.test(b.textContent) && !/cancel/i.test(b.textContent)).click());
    ok('Invalid UPI ID is rejected', (await pts(p)) === before && await p.evaluate(() => !document.getElementById('upi-err').hidden));
    await p.fill('#upi-id', 'test.user@okaxis');
    await p.evaluate(() => [...document.querySelectorAll('#sheet .btn')].find(b => /claim|send|get/i.test(b.textContent) && !/cancel/i.test(b.textContent)).click());
    ok('Valid UPI ID claims ₹25 cashback (250 points)', before - (await pts(p)) === 250, `${before} → ${await pts(p)}`);
    // undo blocked when points already spent
    await closeSheet(p);
    await p.evaluate(() => Momentum.Store.update(s => { s.points = 0; }));
    await p.evaluate(() => { location.hash = '#today'; }); await p.waitForTimeout(100);
    await p.click('.task[data-id="t-read"] .check');
    await p.evaluate(() => Momentum.Store.update(s => { s.points = 5; }));
    await p.click('.task[data-id="t-read"] .check');
    ok('Undo is blocked once points are spent (no negative balance)', (await pts(p)) >= 0 && (await p.evaluate(() => Momentum.Store.day().tasks['t-read'])) === 'done');
    ok('No console errors (rewards)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---------- persistence, reset ----------
  {
    const p = await fresh();
    await p.click('.task[data-id="t-walk"] .check');
    const v = await pts(p);
    await p.waitForTimeout(800);
    await p.reload(); await p.waitForFunction(() => window.Momentum && Momentum.Today && Momentum.Today.brain);
    ok('Progress survives a reload', (await pts(p)) === v && (await p.evaluate(() => Momentum.Store.day().tasks['t-walk'])) === 'done', JSON.stringify([v, await pts(p), await p.evaluate(() => Momentum.Store.day().tasks['t-walk'])]));
    await p.evaluate(() => Momentum.Store.clearSample()); await p.waitForTimeout(100);
    ok('Clearing example data leaves an empty, working app', (await p.evaluate(() => Momentum.Store.state.tasks.length + Momentum.Store.state.meds.length)) === 0 && (await pts(p)) === 0);
    ok('Empty state message shows', await p.evaluate(() => !document.getElementById('task-empty').hidden));
    ok('No console errors (persistence)', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
    await p.context().close();
  }

  // ---------- accessibility basics ----------
  {
    const p = await fresh({ reducedMotion: 'reduce' });
    const unnamed = [];
    for (const v of ['today', 'tasks', 'rewards', 'plans', 'account']) {
      await p.evaluate(v => { location.hash = '#' + v; }, v); await p.waitForTimeout(120);
      unnamed.push(...await p.evaluate(() => [...document.querySelectorAll('button, a[href], input, select')].filter(e => e.offsetParent !== null).filter(e => {
        const t = (e.getAttribute('aria-label') || e.textContent || e.title || '').trim();
        if (e.tagName === 'INPUT' || e.tagName === 'SELECT') return !(e.labels && e.labels.length) && !e.getAttribute('aria-label');
        return !t && !e.getAttribute('aria-labelledby');
      }).map(e => e.outerHTML.slice(0, 80))));
    }
    ok('Every visible control has an accessible name', unnamed.length === 0, unnamed.slice(0, 4).join(' | '));
    const running = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && (a.effect && a.effect.getTiming().iterations === Infinity)).length);
    ok('Reduced motion: no endless animations', running === 0, `${running} looping`);
    // keyboard: tab focus visible
    await p.evaluate(() => { location.hash = '#today'; });
    await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
    const outline = await p.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return e !== document.body && (s.outlineStyle !== 'none' || s.boxShadow !== 'none'); });
    ok('Keyboard focus is visible', outline);
    const imgs = await p.evaluate(() => [...document.querySelectorAll('img')].filter(i => !i.hasAttribute('alt')).length);
    ok('All images have alt text', imgs === 0, `${imgs} missing`);
    await p.context().close();
  }

  await b.close();
  const w = Math.max(...results.map(r => r[1].length));
  results.forEach(([s, n, i]) => console.log(`${s}  ${n.padEnd(w)}  ${s === 'FAIL' ? i : ''}`));
  const fails = results.filter(r => r[0] === 'FAIL').length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
