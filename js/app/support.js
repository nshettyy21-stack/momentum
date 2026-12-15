/* Help & support: people open a ticket and chat live with the MOMENTUM team, who answer from the
   admin console. Messages refresh every few seconds while the chat is open, and a badge on Account
   shows when support has replied. Needs an account; anyone can also email support. */
(function (M) {
  'use strict';
  const EMAIL = 'nshettyy21@gmail.com';
  const TOPICS = [['app', 'Something isn\'t working'], ['points', 'Points and rewards'], ['meds', 'Medicines and reminders'], ['account', 'Account and privacy'], ['plan', 'Plans and payments'], ['idea', 'An idea or feedback'], ['other', 'Something else']];
  const U = () => M.util;
  const $ = id => document.getElementById(id);
  const sb = () => M.Cloud && M.Cloud.client;
  const me = () => M.Cloud && M.Cloud.user;
  let tickets = [], open = null, msgs = [], poll = null, bgPoll = null, available = true, shownState = "";
  let typingSeen = { id: null, at: null }, typingUntil = 0, lastPing = 0;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const when = t => { const d = new Date(t); const today = new Date().toDateString() === d.toDateString(); return today ? d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
  const unread = t => t.last_from === 'admin' && (!t.user_seen_at || new Date(t.updated_at) > new Date(t.user_seen_at));

  async function loadTickets() {
    if (!sb() || !me()) { tickets = []; return; }
    const { data, error } = await sb().from('momentum_tickets').select('*').eq('user_id', me().id).order('updated_at', { ascending: false });
    available = !error;
    tickets = error ? [] : (data || []);
  }

  function badge() {
    const n = tickets.filter(unread).length;
    const tab = document.querySelector('.tab[data-view="account"]');
    if (tab) { let b = tab.querySelector('.tab-dot'); if (n && !b) { b = U().el('span', { class: 'tab-dot', 'aria-label': 'New reply from support' }); tab.appendChild(b); } if (!n && b) b.remove(); }
    // a gentle heads-up for each new reply, once
    let seen = {}; try { seen = JSON.parse(localStorage.getItem('momentum.support.seen') || '{}'); } catch (e) { /* ignore */ }
    tickets.filter(unread).forEach(t => {
      if (seen[t.id] === t.updated_at || (open && open.id === t.id)) return;
      seen[t.id] = t.updated_at; M.UI.toast(`Support replied: ${t.subject}`);
    });
    try { localStorage.setItem('momentum.support.seen', JSON.stringify(seen)); } catch (e) { /* ignore */ }
  }

  /* ---------- Account card ---------- */
  function render() {
    const el = $('support-body'); if (!el) return;
    const mail = `<p class="small muted">Or email us at <a class="link" href="mailto:${EMAIL}?subject=MOMENTUM%20support">${EMAIL}</a>. We usually reply within a day.</p>`;
    if (!M.Cloud || !M.Cloud.ready || !me()) {
      el.innerHTML = `<p class="muted">Questions, a problem, or an idea? Log in to chat with the MOMENTUM team.</p>${M.Cloud && M.Cloud.ready ? '<button class="btn btn-ghost" type="button" id="sup-login">Log in to chat</button>' : ''}${mail}`;
      const b = $('sup-login'); if (b) b.addEventListener('click', () => M.Onboarding.openAccount());
      return;
    }
    if (!available) { el.innerHTML = `<p class="muted">Live chat is being set up. Please email us for now.</p>${mail}`; return; }
    el.innerHTML = `<p class="muted">Questions, a problem, or an idea? Chat with the MOMENTUM team. A real person answers.</p>
      <div class="row"><button class="btn btn-primary" type="button" id="sup-new">💬 Start a chat</button><button class="btn btn-ghost" type="button" id="sup-faq">❓ Quick answers</button></div>
      ${tickets.length ? `<ul class="sup-list">${tickets.map(t => `<li><button type="button" class="sup-item${unread(t) ? ' unread' : ''}" data-id="${t.id}"><span><b>${esc(t.subject)}</b><span class="small muted">${esc((TOPICS.find(x => x[0] === t.category) || [0, 'Other'])[1])} · ${when(t.updated_at)}</span></span><span class="sup-st ${t.status}">${unread(t) ? 'New reply' : t.status === 'closed' ? 'Solved' : t.last_from === 'admin' ? 'Answered' : 'Waiting'}</span></button></li>`).join('')}</ul>` : ''}
      ${mail}`;
    $('sup-new').addEventListener('click', () => newTicket());
    $('sup-faq').addEventListener('click', () => M.Faq ? M.Faq.sheet(t => newTicket(false, t || '')) : newTicket());
    el.querySelectorAll('.sup-item').forEach(b => b.addEventListener('click', () => openChat(tickets.find(t => String(t.id) === b.dataset.id))));
  }

  /* ---------- new ticket ---------- */
  /** Starting a chat while another is still open: say so first, and offer to continue that one. */
  function newTicket(force, typed) {
    const openOne = !force && tickets.find(t => t.status !== 'closed');
    if (openOne) {
      return M.UI.sheet('You already have an open chat', {
        text: `"${openOne.subject}" is still open${openOne.last_from === 'admin' ? ' and support has replied' : ''}. It's usually quickest to continue there, so the team has the whole story.`,
        options: [
          { title: 'Continue that chat', desc: 'Add your new question there.', onPick: () => openChat(openOne) },
          { title: 'Start a new chat anyway', desc: 'For a different problem.', onPick: () => setTimeout(() => newTicket(true, typed), 250) }
        ]
      });
    }
    // quick answers first (most questions are answered in seconds), unless they've just seen them
    if (typeof typed === 'string' || !M.Faq) return ticketForm(typed || '');
    M.Faq.sheet(ticketForm);
  }
  function ticketForm(typed) {
    const f = U().el('form', { class: 'sup-form' });
    f.innerHTML = `<div class="field"><label for="sup-cat">What's it about?</label><select id="sup-cat">${TOPICS.map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <div class="field"><label for="sup-subj">Short title</label><input id="sup-subj" maxlength="80" required placeholder="e.g. My points didn't update"></div>
      <div class="field"><label for="sup-msg">Tell us more</label><textarea id="sup-msg" rows="4" maxlength="2000" required placeholder="What happened? What did you expect?"></textarea></div>
      <div class="field"><label class="sup-attach-lbl" for="sup-file">📎 Add a screenshot <span class="muted">(optional)</span></label><input id="sup-file" type="file" accept="image/*"><p class="small muted sup-file-name" id="sup-file-name" hidden></p></div>
      <p class="form-err" id="sup-err" hidden></p>
      <button class="btn btn-primary" type="submit" id="sup-send">Send to support</button>`;
    M.UI.sheet('Chat with support', { node: f });
    if (typed) $('sup-subj').value = typed.slice(0, 80);
    $('sup-file').addEventListener('change', () => { const fl = $('sup-file').files[0]; $('sup-file-name').hidden = !fl; $('sup-file-name').textContent = fl ? '✓ ' + fl.name : ''; });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const subject = $('sup-subj').value.trim(), body = $('sup-msg').value.trim(), btn = $('sup-send'), file = $('sup-file').files[0];
      if (!subject || !body) { $('sup-err').hidden = false; $('sup-err').textContent = 'Add a title and a message.'; return; }
      btn.disabled = true; btn.textContent = 'Sending…';
      const u = me(), name = (M.Store.state.avatar || {}).name || '';
      const { data: t, error } = await sb().from('momentum_tickets').insert({ user_id: u.id, email: u.email, name, subject, category: $('sup-cat').value, status: 'open', last_from: 'user', user_seen_at: new Date().toISOString() }).select().single();
      if (error || !t) { btn.disabled = false; btn.textContent = 'Send to support'; $('sup-err').hidden = false; $('sup-err').textContent = 'Could not send. Check your connection, or email ' + EMAIL + '.'; return; }
      await sb().from('momentum_ticket_msgs').insert({ ticket_id: t.id, user_id: u.id, from_admin: false, author: name || u.email, body });
      if (file) await sendShot(t, file);
      M.UI.closeSheet(); M.UI.toast('Sent! The MOMENTUM team will reply here.');
      await loadTickets(); render(); openChat(tickets.find(x => x.id === t.id) || t);
    });
  }

  /* ---------- screenshots ---------- */
  async function shrinkShot(file) {
    // re-drawing the picture also drops hidden details such as location from the photo
    const img = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(img.width, img.height));
    const c = U().el('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
  }
  /** Upload a screenshot to the private support folder and post it in the chat. */
  async function sendShot(t, file, text) {
    if (!t || t.status === 'closed') return false;
    if (!/^image\//.test(file.type || '')) { M.UI.toast('That isn\'t a picture. Choose a screenshot or photo.'); return false; }
    if (file.size > 15e6) { M.UI.toast('That picture is too big. Try a screenshot instead.'); return false; }
    const u = me();
    try {
      const blob = await shrinkShot(file);
      const path = `${u.id}/${t.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
      const up = await sb().storage.from('momentum-support').upload(path, blob, { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const { error } = await sb().from('momentum_ticket_msgs').insert({ ticket_id: t.id, user_id: u.id, from_admin: false, author: (M.Store.state.avatar || {}).name || u.email, body: text || '📷 Screenshot', attachment: path });
      if (error) throw error;
      await sb().from('momentum_tickets').update({ updated_at: new Date().toISOString(), last_from: 'user', user_seen_at: new Date().toISOString() }).eq('id', t.id);
      return true;
    } catch (e) { M.UI.toast(/closed/i.test((e && e.message) || '') ? 'This chat was closed. Start a new chat for more help.' : 'The screenshot didn\'t send. Check your connection and try again.'); return false; }
  }
  const shotUrls = {};
  async function shotUrl(path) {
    if (shotUrls[path]) return shotUrls[path];
    const { data } = await sb().storage.from('momentum-support').createSignedUrl(path, 3600);
    return (shotUrls[path] = data && data.signedUrl);
  }
  function fillShots(root) {
    root.querySelectorAll('img[data-shot]:not([src])').forEach(async img => {
      const url = await shotUrl(img.dataset.shot);
      if (url) img.src = url; else img.replaceWith(Object.assign(document.createElement('span'), { className: 'small muted', textContent: '(screenshot no longer available)' }));
    });
  }
  function viewShot(src) {
    const bg = U().el('div', { class: 'shot-view', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Screenshot' });
    bg.innerHTML = '<img alt="Screenshot"><button class="btn btn-ghost" type="button" aria-label="Close">✕ Close</button>';
    bg.querySelector('img').src = src;
    const close = () => bg.remove();
    bg.addEventListener('click', close); bg.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    document.body.appendChild(bg); bg.querySelector('button').focus();
  }

  /* ---------- live chat ---------- */
  async function loadMsgs() {
    if (!open) return;
    const { data } = await sb().from('momentum_ticket_msgs').select('*').eq('ticket_id', open.id).order('at', { ascending: true });
    const fresh = data || [];
    const grew = fresh.length !== msgs.length;
    msgs = fresh;
    const { data: t } = await sb().from('momentum_tickets').select('*').eq('id', open.id).maybeSingle();
    if (t) open = t;
    if (grew || !$('sup-thread').childElementCount || (t && (t.status + t.rating) !== shownState)) drawThread();
    // only counts as read when the chat is really on screen (not in a locked phone's background)
    if (t && unread(t) && !document.hidden) await sb().from('momentum_tickets').update({ user_seen_at: new Date().toISOString() }).eq('id', open.id);
    if (!document.hidden) closeShown(open.id);
    // "typing…": shown for a few seconds whenever the team's typing mark changes (no clocks compared)
    const tk = t && t.admin_typing_at;
    if (tk && typingSeen.id === open.id && typingSeen.at !== null && tk !== typingSeen.at && !grew) typingUntil = Date.now() + 7000;
    if (grew && msgs.length && msgs[msgs.length - 1].from_admin) typingUntil = 0;
    typingSeen = { id: open.id, at: tk || '' };
    const typing = open.status !== 'closed' && Date.now() < typingUntil;
    $('sup-status').textContent = open.status === 'closed' ? 'Solved and closed' : typing ? 'MOMENTUM support is typing…' : 'The team usually replies within a day';
    $('sup-status').classList.toggle('sup-typing', typing);
    // a closed chat stays closed: no more writing here (start a new chat instead)
    $('sup-compose').hidden = open.status === 'closed';
    if ($('sup-push') && open.status === 'closed') $('sup-push').hidden = true;
  }
  /* a support notification for a chat that is already open on screen is closed straight away */
  function closeShown(id) {
    try {
      if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistration) return;
      navigator.serviceWorker.getRegistration().then(r => r && r.getNotifications && r.getNotifications({ tag: 'support-' + id })).then(ns => (ns || []).forEach(n => n.close())).catch(() => {});
    } catch (e) { /* ignore */ }
  }
  /* tell the team "typing…" (at most every 3 seconds) */
  function typingPing() {
    if (!open || open.status === 'closed' || Date.now() - lastPing < 3000) return;
    lastPing = Date.now();
    sb().from('momentum_tickets').update({ user_typing_at: new Date().toISOString() }).eq('id', open.id).then(() => {}, () => {});
  }
  function drawThread() {
    const th = $('sup-thread');
    const atBottom = th.scrollHeight - th.scrollTop - th.clientHeight < 60;
    const wasN = th.childElementCount;
    th.innerHTML = msgs.map(m => `<div class="sup-msg ${m.from_admin ? 'them' : 'me'}">${m.from_admin ? '<span class="sup-who">MOMENTUM support</span>' : ''}${m.attachment ? `<button class="sup-shot" type="button" aria-label="Open screenshot"><img data-shot="${esc(m.attachment)}" alt="Screenshot"></button>` : ''}${m.attachment && /^📷 Screenshot$/.test(m.body) ? '' : `<p>${esc(m.body).replace(/\n/g, '<br>')}</p>`}<span class="sup-time">${when(m.at)}</span></div>`).join('');
    fillShots(th);
    th.querySelectorAll('.sup-shot').forEach(b => b.addEventListener('click', () => { const i = b.querySelector('img'); if (i.src) viewShot(i.src); }));
    shownState = open ? open.status + open.rating : '';
    if (open && open.status === 'closed') {
      // a big, friendly note so nobody misses that the chat is solved, and how to reopen it
      const card = U().el('div', { class: 'sup-solved', role: 'status' });
      card.innerHTML = `<span class="sup-solved-ic" aria-hidden="true">✅</span><b>This chat is solved</b>
        <p>${open.rating ? 'Thanks for your feedback! 💚' : 'Did we help you?'}</p>
        ${open.rating ? '' : '<div class="sup-rate"><button class="btn btn-ghost" type="button" data-rate="1">👍 Yes</button><button class="btn btn-ghost" type="button" data-rate="-1">👎 Not really</button></div>'}
        <p class="small muted">This chat is closed, so it can't be continued. Need more help? Start a new chat.</p>
        <button class="btn btn-primary btn-sm" type="button" data-newchat>💬 Start a new chat</button>`;
      card.querySelector('[data-newchat]').addEventListener('click', () => { closeChat().then(() => newTicket()); });
      card.querySelectorAll('[data-rate]').forEach(b => b.addEventListener('click', async () => {
        const rating = +b.dataset.rate; open.rating = rating;
        await sb().from('momentum_tickets').update({ rating, rated_at: new Date().toISOString() }).eq('id', open.id);
        if (M.Sound) M.Sound.play(rating > 0 ? 'yay' : 'soft');
        drawThread();
      }));
      th.appendChild(card);
    }
    if (wasN && msgs.length > wasN && msgs[msgs.length - 1].from_admin && M.Sound) M.Sound.play('notify');
    if (atBottom || !wasN) th.scrollTop = th.scrollHeight;
  }
  /* "Notify me when they reply": shown in the chat until this phone gets support notifications */
  const ASKED = 'momentum.supportPushAsk';
  function pushPrompt() {
    const p = $('support-panel'); if (!p) return;
    let bar = $('sup-push');
    if (!bar) { bar = U().el('div', { id: 'sup-push', class: 'sup-push', role: 'status' }); p.insertBefore(bar, $('sup-compose')); }
    const iosNotInstalled = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
    let dismissed = false; try { dismissed = localStorage.getItem(ASKED) === 'no'; } catch (e) { /* ignore */ }
    const P = M.PWA, granted = typeof Notification !== 'undefined' && Notification.permission === 'granted';
    const done = P && P.pushOn && granted && M.Store.state.settings.supportPush !== false;
    if (done || dismissed || !(M.Cloud && M.Cloud.user) || (open && open.status === 'closed')) { bar.hidden = true; return; }
    bar.hidden = false;
    if (iosNotInstalled && !(P && P.canNotify)) {
      bar.innerHTML = '<span>🔔 To get a notification when we reply on iPhone, add MOMENTUM to your Home Screen (Share → Add to Home Screen).</span><button class="sup-push-x" type="button" aria-label="Hide">✕</button>';
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
      bar.innerHTML = '<span>🔕 Notifications are blocked for MOMENTUM. Allow them in your phone\'s settings to hear when we reply.</span><button class="sup-push-x" type="button" aria-label="Hide">✕</button>';
    } else if (P && P.canNotify) {
      bar.innerHTML = '<span>🔔 Get a notification when we reply, even when your phone is locked.</span><button class="btn btn-primary btn-sm" type="button" id="sup-push-on">Turn on</button><button class="sup-push-x" type="button" aria-label="Not now">✕</button>';
      $('sup-push-on').addEventListener('click', async () => {
        const ok = await P.askSupportPush();
        M.UI.toast(ok ? '🔔 You\'ll get a notification when support replies.' : granted || Notification.permission === 'granted' ? 'Notifications are on while the app is open. Try again in a moment.' : 'Notifications weren\'t allowed.');
        pushPrompt();
      });
    } else { bar.hidden = true; return; }
    bar.querySelector('.sup-push-x').addEventListener('click', () => { try { localStorage.setItem(ASKED, 'no'); } catch (e) { /* ignore */ } bar.hidden = true; });
  }
  /** A tapped notification opens the app at #chat=<ticket>: open that conversation. */
  async function openFromHash() {
    const m = /^#chat=(\d+)/.exec(location.hash); if (!m) return;
    history.replaceState(null, '', '#account');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    // the login may still be loading: try for a few seconds
    for (let i = 0; i < 12; i++) {
      if (M.Cloud && M.Cloud.user) { await loadTickets(); render(); const t = tickets.find(x => String(x.id) === m[1]); if (t) return openChat(t); }
      await new Promise(r => setTimeout(r, 500));
    }
  }
  function openChat(t) {
    if (!t) return;
    open = t; msgs = []; typingSeen = { id: null, at: null }; typingUntil = 0;
    let p = $('support-panel');
    if (!p) {
      p = U().el('div', { id: 'support-panel', class: 'sup-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sup-title' });
      p.innerHTML = `<header class="sup-head"><button class="btn btn-ghost btn-sm" type="button" id="sup-back" aria-label="Close chat">← Back</button><div><h2 id="sup-title"></h2><p class="small muted" id="sup-status"></p></div></header>
        <div class="sup-thread" id="sup-thread" aria-live="polite"></div>
        <form class="sup-compose" id="sup-compose"><label class="btn btn-ghost sup-clip" title="Send a screenshot" aria-label="Send a screenshot">📎<input id="sup-shot-in" type="file" accept="image/*" hidden></label><textarea id="sup-text" rows="1" maxlength="2000" placeholder="Write a message…" aria-label="Message"></textarea><button class="btn btn-primary" type="submit" id="sup-reply">Send</button></form>`;
      document.body.appendChild(p);
      $('sup-back').addEventListener('click', closeChat);
      p.addEventListener('keydown', e => { if (e.key === 'Escape') closeChat(); });
      $('sup-text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('sup-compose').requestSubmit(); } });
      $('sup-text').addEventListener('input', () => { if ($('sup-text').value.trim()) typingPing(); });
      $('sup-shot-in').addEventListener('change', async () => {
        const f = $('sup-shot-in').files[0]; $('sup-shot-in').value = '';
        if (!f || !open) return;
        if (open.status === 'closed') { M.UI.toast('This chat is closed. Start a new chat for more help.'); return; }
        M.UI.toast('Sending your screenshot…');
        if (await sendShot(open, f)) loadMsgs();
      });
      $('sup-compose').addEventListener('submit', async e => {
        e.preventDefault();
        const body = $('sup-text').value.trim(); if (!body || !open) return;
        if (open.status === 'closed') { M.UI.toast('This chat is closed. Start a new chat for more help.'); return; }
        $('sup-text').value = ''; const u = me();
        msgs.push({ from_admin: false, body, at: new Date().toISOString() }); drawThread();
        const { error } = await sb().from('momentum_ticket_msgs').insert({ ticket_id: open.id, user_id: u.id, from_admin: false, author: (M.Store.state.avatar || {}).name || u.email, body });
        if (error) { M.UI.toast(/closed/i.test(error.message) ? 'This chat was closed. Start a new chat for more help.' : 'Not sent. Check your connection.'); $('sup-text').value = body; loadMsgs(); return; }
        await sb().from('momentum_tickets').update({ updated_at: new Date().toISOString(), last_from: 'user', user_seen_at: new Date().toISOString() }).eq('id', open.id);
        loadMsgs();
      });
    }
    $('sup-title').textContent = t.subject;
    $('sup-thread').innerHTML = '';
    p.hidden = false; document.body.classList.add('sup-open');
    if (p.animate && !document.documentElement.classList.contains('reduce-motion')) p.animate([{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.9,.25,1.08)' });
    pushPrompt();
    loadMsgs(); clearInterval(poll); poll = setInterval(loadMsgs, 4000);
    setTimeout(() => $('sup-text').focus(), 50);
  }
  async function closeChat() {
    clearInterval(poll); poll = null; open = null;
    const p = $('support-panel'); if (p) p.hidden = true; document.body.classList.remove('sup-open');
    await refresh();
  }
  async function refresh() { await loadTickets(); render(); badge(); }

  M.Support = {
    EMAIL, refresh, openChat, newTicket, get tickets() { return tickets; }, get openId() { return open ? open.id : null; },
    init() {
      render();
      setTimeout(refresh, 1200);
      clearInterval(bgPoll); bgPoll = setInterval(() => { if (!document.hidden && !open) refresh(); }, 45000);
      document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (open) loadMsgs(); else refresh(); });
      M.bus.on('account', refresh);
      window.addEventListener('hashchange', () => { if (/^#chat=/.test(location.hash)) openFromHash(); });
      if (/^#chat=/.test(location.hash)) setTimeout(openFromHash, 1400);
    }
  };
})(window.Momentum = window.Momentum || {});
