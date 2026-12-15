/* The MOMO screen: a big MOMO next to your avatar, with two panels.
   Talk: chat with MOMO by text or voice. Advice only - replies are shown and read aloud, never acted on.
         Needs the AI server (MOMO_AI=1); otherwise the panel shows "AI chat coming soon".
   Dress up: clothes for you and for MOMO. Basics free, shop items cost points, Plus exclusives,
             and MOMO outfits that unlock as your level grows. */
(function (M) {
  'use strict';
  const U = M.util, E = M.Economy;
  const S = () => M.Store.state;
  const $ = id => document.getElementById(id);
  let momo = null, brain = null, avatar = null, bubbleT = null;
  let ai = false, busy = false, history = [], rec = null, listening = false;
  let who = 'avatar', cat = 'body', lastLevel = 0;

  /* ---------------- stage ---------------- */
  function bubble(text, ms) {
    const b = $('room-bubble');
    b.textContent = text; b.hidden = false;
    clearTimeout(bubbleT); bubbleT = setTimeout(() => { b.hidden = true; }, ms || Math.min(12000, 2500 + text.length * 45));
  }
  function renderLevel() {
    const lv = E.level(S().lifetime);
    const next = Object.entries(M.Closet.MOMO_LEVEL).filter(([, l]) => l > lv.n).sort((a, b) => a[1] - b[1])[0];
    $('room-level').innerHTML = `<b>Level ${lv.n} · ${U.esc(lv.name)}</b>${next ? `<span>Next MOMO outfit: ${U.esc(M.Wardrobe.byId[next[0]].name)} at level ${next[1]}</span>` : '<span>All MOMO level outfits unlocked</span>'}`;
  }
  function refreshLooks() {
    avatar.tryOn(null);
    if (M.Today.avatar) M.Today.avatar.render();
    const eq = S().wardrobe.equipped;
    momo.setOutfit(eq); if (M.Today.momo) M.Today.momo.setOutfit(eq);
    M.bus.emit('look');
  }

  /* ---------------- talk ---------------- */
  function addMsg(role, text, extra) {
    const li = U.el('li', { class: 'chat-msg ' + (role === 'user' ? 'me' : 'momo') + (extra ? ' ' + extra : '') });
    li.textContent = text;
    $('momo-chat-log').appendChild(li);
    li.scrollIntoView({ block: 'nearest' });
    return li;
  }
  function speak(text) {
    momo.talk(Math.min(14000, 900 + text.length * 55));
    if (!$('chat-speak').checked || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const hi = /[ऀ-ॿ]/.test(text);
      const voices = speechSynthesis.getVoices();
      u.voice = voices.find(v => v.lang === (hi ? 'hi-IN' : 'en-IN')) || voices.find(v => v.lang.startsWith(hi ? 'hi' : 'en')) || null;
      u.lang = hi ? 'hi-IN' : 'en-IN'; u.pitch = 1.35; u.rate = 1.03;
      speechSynthesis.speak(u);
    } catch (e) { /* voice not available */ }
  }
  async function send(text) {
    text = (text || '').trim().slice(0, 500);
    if (!text || busy || !ai) return;
    busy = true;
    addMsg('user', text);
    history.push({ role: 'user', content: text });
    $('chat-input').value = '';
    const local = M.MomoAdvice.reply(text);
    if (local.safety) addMsg('momo', 'Tele-MANAS (free, 24x7): 14416 · Emergency: 112', 'safety');
    const wait = addMsg('momo', '…', 'typing');
    brain.emote('curious', { duration: 1500, mute: true });
    let reply = null;
    if (ai) {
      try {
        const r = await fetch('api/momo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history.slice(-12), lang: M.I18n ? M.I18n.lang : 'en' }) });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.reply) reply = j.reply;
        else if (r.status === 429 && j.error) reply = j.error;
        else if (j.error === 'offline') setMode(false);
      } catch (e) { setMode(false); }
    }
    if (!reply) reply = local.text;
    wait.remove();
    addMsg('momo', reply);
    history.push({ role: 'assistant', content: reply });
    history = history.slice(-16);
    busy = false;
    brain.emote(local.id === 'crisis' || local.id === 'stress' ? 'supportive' : local.id === 'motivation' ? 'determined' : local.id === 'sleep' ? 'sleepy' : 'happy', { duration: 3200, mute: true });
    bubble(reply);
    speak(reply);
  }
  function setMode(on) {
    ai = on;
    // Without the AI server the chat is shown blurred with a "coming soon" card.
    $('chat-soon').hidden = on;
    $('room-talk').classList.toggle('is-soon', !on);
    const body = $('chat-body');
    body.setAttribute('aria-hidden', String(!on)); body.inert = !on;
    $('chat-mode').textContent = on ? 'AI chat' : 'Built-in tips';
    $('chat-mode').title = on ? 'Replies come from Claude, limited to advice only' : 'Start the MOMENTUM server with an Anthropic key for AI replies';
  }
  function initVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const mic = $('chat-mic');
    if (!SR) { mic.disabled = true; mic.title = 'Voice input isn\'t supported in this browser'; return; }
    rec = new SR(); rec.interimResults = true; rec.continuous = false;
    let finalText = '';
    rec.onresult = e => {
      let t = ''; finalText = '';
      for (const r of e.results) { t += r[0].transcript; if (r.isFinal) finalText += r[0].transcript; }
      $('chat-input').value = t;
    };
    rec.onend = () => { listening = false; mic.setAttribute('aria-pressed', 'false'); mic.classList.remove('on'); if (finalText) send(finalText); };
    rec.onerror = e => { if (e.error === 'not-allowed') M.UI.toast('Allow microphone access to talk to MOMO'); };
    mic.addEventListener('click', () => {
      if (listening) { rec.stop(); return; }
      try { speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* ignore */ }
      rec.lang = M.I18n && M.I18n.lang === 'hi' ? 'hi-IN' : 'en-IN';
      try { rec.start(); listening = true; mic.setAttribute('aria-pressed', 'true'); mic.classList.add('on'); brain.emote('curious', { line: 'I\'m listening…', duration: 2500 }); } catch (e) { /* already started */ }
    });
  }
  function initTalk() {
    const chips = ['I can\'t get started today', 'Tips for better sleep', 'I keep forgetting my medicine', 'How do points work?', 'Give me a pep talk', 'I feel stressed'];
    chips.forEach(c => { const b = U.el('button', { class: 'chip', type: 'button' }, c); b.addEventListener('click', () => send(c)); $('chat-chips').appendChild(b); });
    $('chat-form').addEventListener('submit', e => { e.preventDefault(); send($('chat-input').value); });
    $('chat-speak').checked = S().settings.momoVoice !== false;
    $('chat-speak').addEventListener('change', e => { M.Store.update(s => { s.settings.momoVoice = e.target.checked; }); if (!e.target.checked) try { speechSynthesis.cancel(); } catch (x) { /* ignore */ } });
    addMsg('momo', `Hi${S().avatar.name ? ' ' + S().avatar.name : ''}! Ask me for a tip, a pep talk, or anything about how MOMENTUM works. I can only give advice, so I'll never change anything in your app.`);
    initVoice();
    $('soon-dress').addEventListener('click', () => { setPanel('dress'); setWho('momo'); });
    if (/^https?:$/.test(location.protocol) && document.querySelector('meta[name="momo-ai"]')) fetch('api/momo/health').then(r => r.ok ? r.json() : null).then(j => setMode(!!(j && j.ai))).catch(() => setMode(false));
    else setMode(false);
  }

  /* ---------------- dress up ---------------- */
  // One scrolling row of categories with icons; tiles show each item on you, so it's easy to see what you pick.
  const AV_CATS = () => [{ id: 'body', name: 'Body', icon: '🧍' }, { id: 'hair', name: 'Hair', icon: '💇' }].concat(M.Closet.AV_SLOTS.map(c => Object.assign({ icon: { top: '👕', bottom: '👖', shoes: '👟', hat: '🧢', eyes: '🕶️', extra: '✨' }[c.id] }, c)));
  const MOMO_CATS = [{ id: 'all', name: 'All', icon: '🌟' }, { id: 'level', name: 'Levels', icon: '🏆' }, { id: 'head', name: 'Hats', icon: '🎩' }, { id: 'eyes', name: 'Eyewear', icon: '🕶️' }, { id: 'body', name: 'Tops', icon: '👕' }, { id: 'feet', name: 'Shoes', icon: '👟' }, { id: 'back', name: 'Backs', icon: '🎒' }, { id: 'fun', name: 'Funny', icon: '🤪' }, { id: 'seasonal', name: 'Festivals', icon: '🎉' }];
  const MOMO_ICON = { head: '🎩', eyes: '🕶️', body: '👕', feet: '👟', back: '🎒', neck: '🧣', fun: '🤪', seasonal: '🎄' };
  const AREA = { top: 'top', bottom: 'bottom', shoes: 'shoes', hat: 'hat', eyes: 'eyes', extra: 'extra' };

  function renderCats() {
    const host = $('dress-cats'); host.innerHTML = '';
    (who === 'avatar' ? AV_CATS() : MOMO_CATS).forEach(c => {
      const b = U.el('button', { class: 'dcat', type: 'button', 'aria-pressed': String(cat === c.id) });
      b.innerHTML = `<span class="dcat-ic" aria-hidden="true">${c.icon || '•'}</span><span>${U.esc(c.name)}</span>`;
      b.addEventListener('click', () => { cat = c.id; renderDress(); });
      host.appendChild(b);
    });
    const on = host.querySelector('[aria-pressed="true"]');
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
  }
  function section(title, node) {
    const s = U.el('div', { class: 'dsec' });
    s.appendChild(U.el('h4', { class: 'dress-h' }, title)); s.appendChild(node); return s;
  }
  function swatchRow(list, cur, onPick, label) {
    const w = U.el('div', { class: 'swatches' });
    list.forEach((c, i) => {
      const v = typeof cur === 'number' ? i : c;
      const b = U.el('button', { class: 'swatch', type: 'button', 'aria-label': `${label} ${i + 1}`, 'aria-pressed': String(cur === v) });
      b.style.background = c;
      b.addEventListener('click', () => onPick(v));
      w.appendChild(b);
    });
    return w;
  }
  /** A picture tile: the item drawn on you (or an icon for MOMO), its name, and wearing / free / price. */
  function tile(pic, name, tag, opts) {
    opts = opts || {};
    const b = U.el('button', { class: 'dtile' + (opts.on ? ' on' : '') + (opts.locked ? ' locked' : ''), type: 'button', 'aria-pressed': String(!!opts.on), 'aria-label': `${name}${tag ? ', ' + tag : ''}` });
    b.innerHTML = `<span class="dtile-pic">${pic}</span><span class="dtile-name"></span>${tag ? '<span class="dtile-tag"></span>' : ''}${opts.badge || ''}${opts.on ? '<span class="dtile-check" aria-hidden="true">✓</span>' : ''}`;
    b.querySelector('.dtile-name').textContent = name;
    if (tag) b.querySelector('.dtile-tag').textContent = tag;
    return b;
  }
  const tagFor = (wearing, lock, rule) => wearing ? 'Wearing' : !lock ? (rule.kind === 'free' ? 'Free' : rule.kind === 'level' ? 'Unlocked' : 'Yours') : lock.text;
  const badgeFor = rule => rule.kind === 'plus' ? '<span class="badge-plus">Plus</span>' : rule.kind === 'level' ? `<span class="badge-lv">Lv ${rule.level}</span>` : '';
  function confirmBuy(name, l, onYes, onNo) {
    M.UI.sheet(`Get ${name}?`, {
      text: `This uses ${l.price} points (≈ ${E.fmtINR(E.rupees(l.price))} of rewards). You'll have ${(S().points - l.price).toLocaleString('en-IN')} points left.`,
      options: [{ title: `Buy for ${l.price} points`, desc: 'It stays in your wardrobe for good.', onPick: onYes }, { title: 'Not now', desc: 'Keep my points.', onPick: onNo }]
    });
  }
  function handleLocked(l, name, revert, buyIt) {
    if (l.type === 'buy') return confirmBuy(name, l, buyIt, revert);
    if (l.type === 'plus') {
      return M.UI.sheet('Plus exclusive', { text: `${name} is part of the Plus wardrobe. Plus is ₹399 a month and also gives 1.5× points, cashback and caregiver access.`, options: [{ title: 'See Plus', onPick: () => { revert(); location.hash = '#plans'; } }, { title: 'Maybe later', onPick: revert }] });
    }
    M.UI.toast(l.type === 'level' ? `${name}: ${l.text}. Keep completing tasks!` : `${name}: you need ${l.price - S().points} more points`);
    setTimeout(revert, 1800);
  }

  function renderDress() {
    renderCats();
    const body = $('dress-body'); body.innerHTML = '';
    $('dress-note').textContent = `You have ${S().points.toLocaleString('en-IN')} points. Clothes use the same points as rewards.`;
    if (who === 'avatar') {
      const a = M.Closet.normalizeAvatar(S().avatar), A = M.Avatar;
      const setA = patch => { M.Store.update(s => { s.avatar = Object.assign(M.Closet.normalizeAvatar(s.avatar), patch); }); refreshLooks(); renderDress(); };
      if (cat === 'body' || cat === 'look') {
        const g = U.el('div', { class: 'dtiles dtiles-2' }), cur = A.bodyOf(a);
        [['m', 'Male'], ['f', 'Female']].forEach(([v, n]) => { const t = tile(A.thumb({ body: v }, 'full'), n, '', { on: cur === v }); t.classList.add('dtile-tall'); t.addEventListener('click', () => setA({ body: v })); g.appendChild(t); });
        body.appendChild(section('Body', g));
        body.appendChild(section('Skin tone', swatchRow(A.SKINS, a.skin, v => setA({ skin: v }), 'Skin tone')));
        return;
      }
      if (cat === 'hair') {
        const g = U.el('div', { class: 'dtiles' });
        A.HAIR_STYLES.forEach(h => { const t = tile(A.thumb({ hairStyle: h, hat: null }, 'head'), A.HAIR_NAMES[h], '', { on: a.hairStyle === h }); t.addEventListener('click', () => setA({ hairStyle: h })); g.appendChild(t); });
        body.appendChild(section('Hairstyle', g));
        body.appendChild(section('Hair colour', swatchRow(A.HAIR_COLORS, a.hairColor, v => setA({ hairColor: v }), 'Hair colour')));
        return;
      }
      const g = U.el('div', { class: 'dtiles' });
      M.Closet.AV.filter(i => i.slot === cat && M.Closet.visible(i)).forEach(it => {
        const wearing = a[cat] === it.id, l = M.Closet.lock('avatar', it.id), rule = M.Closet.avRule(it.id);
        const t = tile(A.thumb({ [cat]: it.id, [cat + 'Color']: it.tint ? (a[cat + 'Color'] || it.color) : it.color, hat: cat === 'hat' ? it.id : null }, AREA[cat] || 'full'), it.name, tagFor(wearing, l, rule), { on: wearing, locked: !!l, badge: badgeFor(rule) });
        t.addEventListener('click', () => {
          if (!l) { setA({ [cat]: wearing && M.Closet.OPTIONAL.includes(cat) ? null : it.id }); brain.emote('happy', { line: wearing ? null : 'outfit', duration: 2000 }); return; }
          avatar.tryOn({ [cat]: it.id });
          handleLocked(l, it.name, () => avatar.tryOn(null), () => { if (M.Closet.buy('avatar', it.id)) { setA({ [cat]: it.id }); brain.emote('celebrating', { line: 'Looking sharp!', duration: 2600 }); } });
        });
        g.appendChild(t);
      });
      body.appendChild(g);
      const cur = M.Closet.AV_BY[a[cat]];
      if (cur && cur.tint) body.appendChild(section(`${cur.name} colour`, swatchRow(A.COLORS, a[cat + 'Color'], v => setA({ [cat + 'Color']: v }), 'Colour')));
      return;
    }
    // MOMO
    const eq = S().wardrobe.equipped;
    const g = U.el('div', { class: 'dtiles' });
    M.Wardrobe.items.filter(i => M.Closet.visibleMomo(i)).filter(i => cat === 'all' || (cat === 'level' ? M.Closet.MOMO_LEVEL[i.id] : i.cat === cat)).forEach(it => {
      const wearing = eq[it.slot] === it.id, l = M.Closet.lock('momo', it.id), rule = M.Closet.momoRule(it.id);
      const pic = `<span class="dtile-icon" style="background:${U.esc(it.color || '#C9CFC0')}">${MOMO_ICON[it.cat] || MOMO_ICON[it.slot] || '✨'}</span>`;
      const t = tile(pic, it.name, tagFor(wearing, l, rule), { on: wearing, locked: !!l, badge: badgeFor(rule) });
      const wear = () => { M.Store.update(s => { if (s.wardrobe.equipped[it.slot] === it.id) delete s.wardrobe.equipped[it.slot]; else s.wardrobe.equipped[it.slot] = it.id; }); refreshLooks(); brain.onOutfit(false); renderDress(); };
      t.addEventListener('click', () => {
        if (!l) return wear();
        momo.setOutfit(Object.assign({}, eq, { [it.slot]: it.id })); brain.onOutfit(true);
        handleLocked(l, it.name, () => momo.setOutfit(S().wardrobe.equipped), () => { if (M.Closet.buy('momo', it.id)) wear(); });
      });
      g.appendChild(t);
    });
    body.appendChild(g);
  }
  function setWho(w) {
    who = w; cat = w === 'avatar' ? 'body' : 'all';
    $('dw-avatar').setAttribute('aria-pressed', String(w === 'avatar'));
    $('dw-momo').setAttribute('aria-pressed', String(w === 'momo'));
    renderDress();
  }
  function setPanel(p) {
    $('rt-talk').setAttribute('aria-selected', String(p === 'talk'));
    $('rt-dress').setAttribute('aria-selected', String(p === 'dress'));
    $('room-talk').hidden = p !== 'talk'; $('room-dress').hidden = p !== 'dress';
    const grid = document.querySelector('.room-grid'); if (grid) grid.classList.toggle('dressing', p === 'dress');
    if (p === 'dress') renderDress();
  }

  /* ---------------- level-up unlocks ---------------- */
  function checkLevel() {
    const n = E.level(S().lifetime).n;
    if (lastLevel && n > lastLevel) {
      const items = Object.entries(M.Closet.MOMO_LEVEL).filter(([, l]) => l > lastLevel && l <= n).map(([id]) => M.Wardrobe.byId[id].name);
      if (items.length) { M.UI.toast(`Level up! MOMO unlocked: ${items.join(', ')}`); if (brain) brain.emote('celebrating', { line: 'New outfit unlocked! Come dress me up!', duration: 3200 }); }
    }
    lastLevel = n; renderLevel();
  }

  M.Room = {
    init() {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 120 270'); svg.setAttribute('aria-label', 'Your avatar');
      $('room-avatar').appendChild(svg);
      avatar = new M.Avatar(svg, { x: 60, y: 262, scale: 1 });
      momo = new M.MomoCharacter($('room-momo'), { outfit: S().wardrobe.equipped, label: 'MOMO. Tap, stroke, tickle or drag me.' });
      brain = new M.MomoBrain(momo, { host: null, autoSleep: false, idleChatter: true, onSay: t => bubble(t) });
      momo.setActive(false); brain.setAmbient(false);
      $('rt-talk').addEventListener('click', () => setPanel('talk'));
      $('rt-dress').addEventListener('click', () => setPanel('dress'));
      $('dw-avatar').addEventListener('click', () => setWho('avatar'));
      $('dw-momo').addEventListener('click', () => setWho('momo'));
      initTalk();
      lastLevel = E.level(S().lifetime).n; renderLevel();
      // outfits changed elsewhere (festival dress-up, sign-up, an admin edit): show them here too
      M.bus.on('look', () => { if (avatar) avatar.render(); if (momo) momo.setOutfit(S().wardrobe.equipped); if (!$('room-dress').hidden) renderDress(); });
      M.bus.on('points', () => { checkLevel(); if (!$('room-dress').hidden) renderDress(); });
      M.bus.on('plan', () => { if (!$('room-dress').hidden) renderDress(); });
    },
    activate(on) {
      if (!momo) return;
      momo.setActive(on); brain.setAmbient(on);
      if (on) { momo.setReducedMotion(M.App.reduced); refreshLooks(); renderLevel(); }
      else try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    },
    openDress(w) { setPanel('dress'); setWho(w || 'avatar'); },
    send,
    get momo() { return momo; }, get brain() { return brain; }, get avatar() { return avatar; }
  };
})(window.Momentum = window.Momentum || {});
