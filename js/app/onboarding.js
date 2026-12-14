/* First-run setup, shown once: welcome, create an account or log in (optional), your name, create your
   character, meet MOMO and pick its first outfit, then start fresh or explore with example data. Everything can be changed later
   in the MOMO screen's wardrobe. */
(function (M) {
  'use strict';
  const U = M.util;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  const STEPS = 6;
  let accountOnly = false, acctMode = 'signup', acctErr = '';
  let obTab = 'body', step = 0, draft = null, prevAv = null, momo = null, momoFit = {}, fresh = false;

  function dots() { return `<div class="ob-dots" aria-label="Step ${step + 1} of ${STEPS}">${Array.from({ length: STEPS }, (_, i) => `<span class="${i === step ? 'on' : i < step ? 'done' : ''}"></span>`).join('')}</div>`; }
  function nav(nextLabel, canBack = true) { return `<div class="ob-nav">${canBack && step > 0 ? '<button class="btn btn-ghost" type="button" data-ob="back">Back</button>' : '<span></span>'}<button class="btn btn-primary" type="button" data-ob="next">${nextLabel}</button></div>`; }

  function mountAvatar(host) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 120 270'); svg.setAttribute('aria-label', 'Your character preview');
    host.appendChild(svg);
    prevAv = new M.Avatar(svg, { x: 60, y: 262, scale: 1 });
    prevAv.tryOn(draft); prevAv.pose('wave', 1600);
  }
  function sw(list, cur, key, label) {
    return `<div class="swatches">${list.map((c, i) => { const v = key === 'skin' ? i : c; return `<button type="button" class="swatch" data-k="${key}" data-v="${v}" aria-label="${label} ${i + 1}" aria-pressed="${cur === v}" style="background:${c}"></button>`; }).join('')}</div>`;
  }
  function tileHTML(look, area, name, key, val, on, extra) {
    return `<button type="button" class="dtile${extra || ''}" data-k="${key}" data-v="${U.esc(String(val))}" aria-pressed="${on}" aria-label="${U.esc(name)}"><span class="dtile-pic">${M.Avatar.thumb(Object.assign({}, draft, look), area)}</span><span class="dtile-name">${U.esc(name)}</span>${on ? '<span class="dtile-check" aria-hidden="true">✓</span>' : ''}</button>`;
  }
  function optsHTML() {
    const A = M.Avatar, C = M.Closet, freeOf = slot => C.AV.filter(i => i.slot === slot && i.price === 0), body = A.bodyOf(draft);
    const tabs = [['body', '🧍', 'Body'], ['hair', '💇', 'Hair'], ['clothes', '👕', 'Clothes']].map(([k, i, n]) => `<button type="button" class="dcat" data-obtab="${k}" aria-pressed="${obTab === k}"><span class="dcat-ic" aria-hidden="true">${i}</span><span>${n}</span></button>`).join('');
    let panel = '';
    if (obTab === 'body') {
      panel = `<h4>Body</h4><div class="dtiles dtiles-2">${[['m', 'Male'], ['f', 'Female']].map(([v, n]) => tileHTML({ body: v }, 'full', n, 'body', v, body === v, ' dtile-tall')).join('')}</div>
        <h4>Skin tone</h4>${sw(A.SKINS, draft.skin, 'skin', 'Skin tone')}`;
    } else if (obTab === 'hair') {
      panel = `<h4>Hairstyle</h4><div class="dtiles">${A.HAIR_STYLES.map(h => tileHTML({ hairStyle: h, hat: null }, 'head', A.HAIR_NAMES[h], 'hairStyle', h, draft.hairStyle === h)).join('')}</div>
        <h4>Hair colour</h4>${sw(A.HAIR_COLORS, draft.hairColor, 'hairColor', 'Hair colour')}`;
    } else {
      const row = (slot, title, colorKey) => `<h4>${title}</h4><div class="dtiles">${freeOf(slot).map(i => tileHTML({ [slot]: i.id }, slot === 'top' ? 'top' : slot === 'bottom' ? 'bottom' : 'shoes', i.name, slot, i.id, draft[slot] === i.id)).join('')}</div>${colorKey ? sw(A.COLORS, draft[colorKey], colorKey, title + ' colour') : ''}`;
      panel = row('top', 'Top', 'topColor') + row('bottom', 'Bottoms', 'bottomColor') + row('shoes', 'Shoes') +
        `<h4>Extras</h4><div class="dtiles">${tileHTML({ eyes: 'glasses' }, 'eyes', 'Glasses', 'eyes', 'glasses', draft.eyes === 'glasses')}</div>
        <p class="muted small">More clothes, including Plus exclusives, are in the wardrobe on the MOMO screen.</p>`;
    }
    return `<div class="dress-cats ob-tabs" role="group" aria-label="Choose what to change">${tabs}</div><div class="ob-panel">${panel}</div>`;
  }
  function chips(list, cur, key, names) {
    return `<div class="chips">${list.map(v => `<button type="button" class="chip" data-k="${key}" data-v="${v}" aria-pressed="${cur === v}">${names ? names[v] : v}</button>`).join('')}</div>`;
  }

  function render() {
    const box = $('onboard');
    const A = M.Avatar, C = M.Closet;
    if (momo) { momo.destroy(); momo = null; }
    if (step === 0) {
      box.innerHTML = `<div class="ob-card ob-hero">${dots()}<div class="ob-momo" id="ob-momo"></div>
        <h1 id="ob-title">Small steps.<br><span>Real rewards.</span></h1>
        <p>MOMENTUM helps you keep up your routines and medicines. Every small step earns points you can turn into cashback and food offers.</p>
        <p class="muted">Let's set you up. It takes under a minute.</p>${nav('Let\'s go', false)}</div>`;
      momo = new M.MomoCharacter($('ob-momo'), { outfit: {}, label: 'MOMO waving hello' });
      momo.setActive(true); momo.setReducedMotion(M.App.reduced); momo.setEmotion('waving');
    } else if (step === 1) {
      const up = acctMode === 'signup';
      box.innerHTML = `<div class="ob-card">${accountOnly ? '' : dots()}<h1 id="ob-title">${up ? 'Create your account' : 'Welcome back'}</h1>
        <div class="seg" role="group" aria-label="Account"><button type="button" class="seg-b" data-acct="signup" aria-pressed="${up}">Create account</button><button type="button" class="seg-b" data-acct="login" aria-pressed="${!up}">Log in</button></div>
        <form id="ob-acct" class="ob-acct" novalidate>
          <div class="field"><label for="ob-email">Email</label><input id="ob-email" type="email" autocomplete="email" required></div>
          <div class="field"><label for="ob-pass">Password</label><input id="ob-pass" type="password" minlength="8" autocomplete="${up ? 'new-password' : 'current-password'}" required></div>
          ${up ? '<label class="consent"><input type="checkbox" id="ob-consent" required> <span>I agree to the <a href="#privacy" data-privacy>privacy notice and terms</a>. MOMENTUM support can see my account to help me.</span></label>' : ''}
          <p class="form-err" id="ob-err" role="alert"${acctErr ? '' : ' hidden'}></p>
          <button class="btn btn-primary" type="submit" id="ob-acct-btn">${up ? 'Create account' : 'Log in'}</button>
        </form>
        <p class="muted small">${up ? 'Your progress is backed up and works on all your devices. MOMENTUM support can see your account to help you.' : 'Your progress comes back on this device.'}</p>
        <div class="ob-nav">${accountOnly ? '<button class="btn btn-ghost" type="button" data-ob="close">Not now</button>' : '<button class="btn btn-ghost" type="button" data-ob="back">Back</button><button class="link-btn link small" type="button" data-ob="skip">Use without an account</button>'}</div></div>`;
      if (acctErr) $('ob-err').textContent = acctErr;
      if (!M.Cloud.ready) { acctErr = ''; $('ob-acct').querySelectorAll('input,button').forEach(x => { x.disabled = true; }); $('ob-err').hidden = false; $('ob-err').textContent = 'Accounts work in the online app. You can use MOMENTUM without one.'; }
      $('ob-acct').addEventListener('submit', submitAccount);
    } else if (step === 2) {
      box.innerHTML = `<div class="ob-card">${dots()}<h1 id="ob-title">What should MOMO call you?</h1>
        <div class="field"><label for="ob-name">Your first name or a nickname</label><input id="ob-name" type="text" maxlength="24" autocomplete="given-name" value="${U.esc(draft.name || '')}" placeholder="e.g. Naam"></div>
        <p class="muted small">Optional. It stays on this device.</p>${nav('Next')}</div>`;
      setTimeout(() => $('ob-name') && $('ob-name').focus(), 50);
    } else if (step === 3) {
      box.innerHTML = `<div class="ob-card ob-wide">${dots()}<h1 id="ob-title">Create your character</h1>
        <div class="ob-create"><div class="ob-preview" id="ob-preview"><button class="btn btn-ghost btn-sm ob-dice" type="button" data-ob="random">🎲 Surprise me</button></div>
        <div class="ob-opts" id="ob-opts">${optsHTML()}</div></div>${nav('Next')}</div>`;
      mountAvatar($('ob-preview'));
    } else if (step === 4) {
      const opts = [{ id: null, name: 'Just MOMO' }].concat(M.Closet.MOMO_FREE.map(id => M.Wardrobe.byId[id]));
      box.innerHTML = `<div class="ob-card">${dots()}<h1 id="ob-title">Meet MOMO</h1>
        <div class="ob-meet"><div class="ob-av" id="ob-av"></div><div class="ob-momo" id="ob-momo"></div></div>
        <p>MOMO cheers you on and gives tips. Pick MOMO's first outfit:</p>
        <div class="chips">${opts.map(o => `<button type="button" class="chip" data-fit="${o.id || ''}" aria-pressed="${(Object.values(momoFit)[0] || '') === (o.id || '')}">${U.esc(o.name)}</button>`).join('')}</div>
        <p class="muted small">MOMO unlocks new outfits as you level up, like a scarf, a cap and a superhero cape.</p>${nav('Next')}</div>`;
      mountAvatar($('ob-av'));
      momo = new M.MomoCharacter($('ob-momo'), { outfit: momoFit, label: 'MOMO' });
      momo.setActive(true); momo.setReducedMotion(M.App.reduced); momo.setEmotion('happy');
    } else {
      box.innerHTML = `<div class="ob-card">${dots()}<h1 id="ob-title">How it works${draft.name ? ', ' + U.esc(draft.name) : ''}</h1>
        <ol class="ob-how"><li><b>Plan</b> tasks, routines and medicines.</li><li><b>Do</b> one small step at a time. Tired? Try the tiny version.</li><li><b>Earn</b> points: 10 points = ₹1.</li><li><b>Redeem</b> Google Pay cashback and food offers.</li></ol>
        <div class="ob-choice">
          <button type="button" class="sheet-option" data-start="sample" aria-pressed="${!fresh}"><b>Explore with example data</b><span>See a week of tasks, medicines and points. Clear it later in Account.</span></button>
          <button type="button" class="sheet-option" data-start="fresh" aria-pressed="${fresh}"><b>Start fresh</b><span>An empty plan. Add your first task next.</span></button>
        </div>${nav('Start')}</div>`;
    }
    box.querySelector('.ob-card').focus && box.querySelector('h1').setAttribute('tabindex', '-1');
    box.querySelector('h1').focus();
  }

  function onClick(e) {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.obtab) { obTab = t.dataset.obtab; const o = $('ob-opts'); if (o) { o.innerHTML = optsHTML(); o.scrollTop = 0; } return; }
    if (t.dataset.k) {
      const k = t.dataset.k; let v = t.dataset.v;
      if (k === 'skin') v = +v;
      if (k === 'eyes') v = draft.eyes === 'glasses' ? null : 'glasses';
      draft[k] = v; prevAv.tryOn(draft);
      const o = $('ob-opts');
      if (o) { const y = o.scrollTop, wy = window.scrollY; o.innerHTML = optsHTML(); o.scrollTop = y; window.scrollTo(0, wy); }
      return;
    }
    if (t.dataset.fit !== undefined) {
      const id = t.dataset.fit;
      momoFit = id ? { [M.Wardrobe.byId[id].slot]: id } : {};
      momo.setOutfit(momoFit); momo.setEmotion('proud');
      t.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === t)));
      return;
    }
    if (t.dataset.start) { fresh = t.dataset.start === 'fresh'; t.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === t))); return; }
    if (t.dataset.acct) { acctMode = t.dataset.acct; acctErr = ''; render(); return; }
    const a = t.dataset.ob;
    if (a === 'skip') { step = 2; render(); return; }
    if (a === 'close') { close(); return; }
    if (a === 'random') {
      const A = M.Avatar, pick = l => l[Math.floor(Math.random() * l.length)];
      Object.assign(draft, { body: pick(['m', 'f']), skin: Math.floor(Math.random() * 5), hairStyle: pick(A.HAIR_STYLES), hairColor: pick(A.HAIR_COLORS), top: pick(['tee', 'hoodie', 'kurta']), topColor: pick(A.COLORS), bottom: pick(['jeans', 'track']), bottomColor: pick(A.COLORS), shoes: pick(['sneakers', 'chappal']) });
      render(); return;
    }
    if (a === 'back') { step--; render(); return; }
    if (a === 'next') {
      if (step === 2) draft.name = ($('ob-name').value || '').trim().slice(0, 24);
      if (step < STEPS - 1) { step++; render(); } else finish();
    }
  }

  async function submitAccount(e) {
    e.preventDefault();
    const email = $('ob-email').value.trim(), pass = $('ob-pass').value, btn = $('ob-acct-btn'), label = btn.textContent;
    const fail = msg => { acctErr = msg; $('ob-err').textContent = msg; $('ob-err').hidden = false; btn.disabled = false; btn.textContent = label; };
    if ($('ob-consent') && !$('ob-consent').checked) return fail('Please read and agree to the privacy notice first.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Enter a valid email address.');
    if (pass.length < 8) return fail('Use at least 8 characters for your password.');
    btn.disabled = true; btn.textContent = 'Please wait…';
    try {
      if (acctMode === 'signup') {
        await M.Cloud.signUp(email, pass, draft ? draft.name : '');
        acctErr = '';
        if (accountOnly) { await M.Cloud.push(); close(); M.UI.toast('Account created. Your progress is backed up.'); return; }
        step = 2; render();
      } else {
        await M.Cloud.logIn(email, pass);
        const saved = await M.Cloud.load();
        acctErr = '';
        if (saved) {
          M.Store.replace(Object.assign(saved, { onboarded: true }));
          location.hash = '#today'; location.reload(); return;
        }
        if (accountOnly) { await M.Cloud.push(); close(); M.UI.toast('Logged in. Your progress is backed up.'); return; }
        step = 2; render();
      }
    } catch (err) {
      const m = String(err && err.message || err);
      fail(/already registered|already been registered/i.test(m) ? 'This email already has an account. Choose Log in.' : /invalid login|invalid credentials/i.test(m) ? 'That email and password don\'t match.' : /fetch|network/i.test(m) ? 'No connection. Try again, or use without an account.' : m);
    }
  }
  function close() {
    if (momo) { momo.destroy(); momo = null; }
    accountOnly = false;
    $('onboard').hidden = true; document.body.classList.remove('onboarding');
  }

  function finish() {
    if (momo) { momo.destroy(); momo = null; }
    M.Store.update(s => { s.avatar = Object.assign({}, draft); s.wardrobe.equipped = Object.assign({}, momoFit); s.onboarded = true; });
    if (fresh) M.Store.clearSample();
    M.Store.saveNow();
    $('onboard').hidden = true; document.body.classList.remove('onboarding');
    if (M.Today.avatar) M.Today.avatar.render();
    if (M.Today.momo) M.Today.momo.setOutfit(momoFit);
    M.bus.emit('look');
    location.hash = fresh ? '#tasks' : '#today';
    setTimeout(() => M.Today.brain && M.Today.brain.say(`Welcome${draft.name ? ', ' + draft.name : ''}! Let's start small.`), 400);
  }

  let bound = false;
  function bind() {
    if (bound) return; bound = true;
    const box = $('onboard');
    box.addEventListener('click', onClick);
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ob-name') { e.preventDefault(); box.querySelector('[data-ob="next"]').click(); } });
  }
  M.Onboarding = {
    /** Sign up or log in later, from Account. */
    openAccount() {
      bind(); accountOnly = true; acctMode = 'signup'; acctErr = ''; step = 1;
      draft = M.Closet.normalizeAvatar(S().avatar);
      $('onboard').hidden = false; document.body.classList.add('onboarding');
      render();
    },
    init() {
      if (S().onboarded) return;
      draft = M.Closet.normalizeAvatar(S().avatar); draft.name = draft.name || '';
      step = 0;
      const box = $('onboard');
      box.hidden = false; document.body.classList.add('onboarding');
      bind();
      render();
    }
  };
})(window.Momentum = window.Momentum || {});
