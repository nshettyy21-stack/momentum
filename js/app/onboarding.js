/* First-run setup, shown once: welcome, your name, create your character, meet MOMO and pick its
   first outfit, then start fresh or explore with example data. Everything can be changed later
   in the MOMO screen's wardrobe. */
(function (M) {
  'use strict';
  const U = M.util;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  const STEPS = 5;
  let step = 0, draft = null, prevAv = null, momo = null, momoFit = {}, fresh = false;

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
      box.innerHTML = `<div class="ob-card">${dots()}<h1 id="ob-title">What should MOMO call you?</h1>
        <div class="field"><label for="ob-name">Your first name or a nickname</label><input id="ob-name" type="text" maxlength="24" autocomplete="given-name" value="${U.esc(draft.name || '')}" placeholder="e.g. Naam"></div>
        <p class="muted small">Optional. It stays on this device.</p>${nav('Next')}</div>`;
      setTimeout(() => $('ob-name') && $('ob-name').focus(), 50);
    } else if (step === 2) {
      const freeOf = slot => C.AV.filter(i => i.slot === slot && i.price === 0);
      box.innerHTML = `<div class="ob-card ob-wide">${dots()}<h1 id="ob-title">Create your character</h1>
        <div class="ob-create"><div class="ob-preview" id="ob-preview"><button class="btn btn-ghost btn-sm ob-dice" type="button" data-ob="random">Surprise me</button></div>
        <div class="ob-opts">
          <h4>Skin tone</h4>${sw(A.SKINS, draft.skin, 'skin', 'Skin tone')}
          <h4>Hairstyle</h4>${chips(A.HAIR_STYLES, draft.hairStyle, 'hairStyle', A.HAIR_NAMES)}
          <h4>Hair colour</h4>${sw(A.HAIR_COLORS, draft.hairColor, 'hairColor', 'Hair colour')}
          <h4>Top</h4>${chips(freeOf('top').map(i => i.id), draft.top, 'top', Object.fromEntries(freeOf('top').map(i => [i.id, i.name])))}${sw(A.COLORS, draft.topColor, 'topColor', 'Top colour')}
          <h4>Bottoms</h4>${chips(freeOf('bottom').map(i => i.id), draft.bottom, 'bottom', Object.fromEntries(freeOf('bottom').map(i => [i.id, i.name])))}${sw(A.COLORS, draft.bottomColor, 'bottomColor', 'Bottoms colour')}
          <h4>Shoes</h4>${chips(freeOf('shoes').map(i => i.id), draft.shoes, 'shoes', Object.fromEntries(freeOf('shoes').map(i => [i.id, i.name])))}
          <h4>Extras</h4><div class="chips"><button type="button" class="chip" data-k="eyes" data-v="glasses" aria-pressed="${draft.eyes === 'glasses'}">Glasses</button></div>
          <p class="muted small">More clothes, including Plus exclusives, are in the wardrobe on the MOMO screen.</p>
        </div></div>${nav('Next')}</div>`;
      mountAvatar($('ob-preview'));
    } else if (step === 3) {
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
    if (t.dataset.k) {
      const k = t.dataset.k; let v = t.dataset.v;
      if (k === 'skin') v = +v;
      if (k === 'eyes') v = draft.eyes === 'glasses' ? null : 'glasses';
      draft[k] = v; prevAv.tryOn(draft);
      const card = t.closest('.swatches, .chips');
      if (k === 'eyes') t.setAttribute('aria-pressed', String(!!v));
      else card.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === t)));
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
    const a = t.dataset.ob;
    if (a === 'random') {
      const A = M.Avatar, pick = l => l[Math.floor(Math.random() * l.length)];
      Object.assign(draft, { skin: Math.floor(Math.random() * 5), hairStyle: pick(A.HAIR_STYLES), hairColor: pick(A.HAIR_COLORS), top: pick(['tee', 'hoodie', 'kurta']), topColor: pick(A.COLORS), bottom: pick(['jeans', 'track']), bottomColor: pick(A.COLORS), shoes: pick(['sneakers', 'chappal']) });
      render(); return;
    }
    if (a === 'back') { step--; render(); return; }
    if (a === 'next') {
      if (step === 1) draft.name = ($('ob-name').value || '').trim().slice(0, 24);
      if (step < STEPS - 1) { step++; render(); } else finish();
    }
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

  M.Onboarding = {
    init() {
      if (S().onboarded) return;
      draft = M.Closet.normalizeAvatar(S().avatar); draft.name = draft.name || '';
      step = 0;
      const box = $('onboard');
      box.hidden = false; document.body.classList.add('onboarding');
      box.addEventListener('click', onClick);
      box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ob-name') { e.preventDefault(); box.querySelector('[data-ob="next"]').click(); } });
      render();
    }
  };
})(window.Momentum = window.Momentum || {});
