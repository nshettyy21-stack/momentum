/* Privacy notice and terms (plain language, written with India's DPDP Act 2023 in mind).
   Opened from sign-up, the Account page, or #privacy. */
(function (M) {
  'use strict';
  const UPDATED = '14 December 2026';
  const HTML = `
    <p class="muted small">Last updated ${UPDATED}</p>
    <h3>What MOMENTUM stores</h3>
    <ul>
      <li>Your name (or nickname) and email, if you create an account.</li>
      <li>Your tasks, routines, medicines, dose times, and what you marked done, taken or skipped.</li>
      <li>Your daily mood, if you log it. It stays with your data, is only used to show you patterns, and is never used for ads or shared.</li>
      <li>Support chats, and screenshots you choose to attach to them. Screenshots are private to you and the support team.</li>
      <li>Your points, rewards claimed, badges, avatar and app settings.</li>
      <li>If you add a caregiver: their name and phone number, and only with your consent.</li>
      <li>If you turn on phone notifications: a technical address for your device so reminders can reach it.</li>
      <li>Proof photos you choose to add (a medicine strip, or a spot check). They are private to you and the admin team, never shared, and deleted after 30 days.</li>
      <li>A record of every point you earn or spend, so rewards are fair. It includes when you ticked things.</li>
    </ul>
    <h3>Why</h3>
    <p>Only to run the app for you: show your day, send your reminders, keep your points and rewards, back up your progress and sync it across your devices.</p>
    <h3>Who can see it</h3>
    <ul>
      <li>You.</li>
      <li>A small MOMENTUM support team, through an admin console, to help you and fix problems. Every change they make to your account is logged.</li>
      <li>Your caregiver gets alerts about missed doses only if you turn that on. If you send them a confirm link, they see today's and yesterday's medicine log (names and times) and can confirm doses. Nothing else.</li>
    </ul>
    <p>We don't sell your data and we don't show ads. We don't share it with reward partners: a reward code is all they see.</p>
    <h3>Where it's kept</h3>
    <p>Without an account: only on this device. With an account: also on our database provider (Supabase), with encrypted connections and access rules so each person can only read their own data.</p>
    <h3>Your choices and rights</h3>
    <ul>
      <li>Use MOMENTUM without an account. Nothing leaves your device.</li>
      <li>See and change your data in the app at any time.</li>
      <li>Delete everything: Account → Delete my account data. Your app data is removed from our servers straight away. Records of rewards you were paid are kept as long as the law requires for accounts and fraud checks.</li>
      <li>Turn notifications or caregiver alerts off whenever you like.</li>
      <li>Withdraw consent at any time by deleting your data. You can also ask us to correct or erase it, or raise a concern with the Data Protection Board of India.</li>
    </ul>
    <h3>Contact</h3>
    <p>Email <a class="link" href="mailto:nshettyy21@gmail.com">nshettyy21@gmail.com</a>, or chat with us in Account → Help &amp; support. Support messages are stored with your account so we can help you.</p>
    <h3>Health note</h3>
    <p>MOMENTUM helps you remember and keep going. It is not medical advice. Always follow your doctor's instructions about your medicines. Points are never given for extra doses.</p>
    <h3>Terms in short</h3>
    <ul>
      <li>Plans: Basic ₹299 and Plus ₹399 a month. Points are worth 10 points = ₹1 in rewards. Each month you can claim rewards worth up to half your plan's price (Basic ₹149, Plus ₹199).</li>
      <li>Points are checked by MOMENTUM's servers. A reward can be claimed only with an account and verified points. Some tasks may ask for a quick photo, and medicine doses earn full points with a photo or a caregiver's confirmation.</li>
      <li>Points have no cash value outside the rewards in the app and can be adjusted if they were earned by mistake or misuse.</li>
      <li>Please keep your password private. You're responsible for activity on your account.</li>
    </ul>`;
  /* A full-screen page with a Back button and its own scrolling (works on top of sign-up too). */
  let lastFocus = null;
  function close() {
    const p = document.getElementById('privacy-page'); if (!p || p.hidden) return;
    p.hidden = true; document.body.classList.remove('privacy-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function open() {
    lastFocus = document.activeElement;
    let p = document.getElementById('privacy-page');
    if (!p) {
      p = document.createElement('div'); p.id = 'privacy-page'; p.className = 'privacy-page';
      p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-labelledby', 'privacy-title');
      p.innerHTML = `<header class="pp-head"><button class="btn btn-ghost btn-sm" type="button" data-pp-close>← Back</button><h1 id="privacy-title">Privacy and terms</h1><button class="pp-x" type="button" data-pp-close aria-label="Close">✕</button></header>
        <div class="pp-body"><div class="privacy">${HTML}</div><button class="btn btn-primary pp-done" type="button" data-pp-close>Got it</button></div>`;
      p.addEventListener('click', e => { if (e.target.closest('[data-pp-close]')) close(); });
      p.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
      document.body.appendChild(p);
    }
    p.hidden = false; p.scrollTop = 0; document.body.classList.add('privacy-open');
    p.querySelector('[data-pp-close]').focus();
  }
  M.Privacy = {
    open, close,
    init() {
      document.addEventListener('click', e => { const a = e.target.closest('[data-privacy]'); if (a) { e.preventDefault(); open(); } });
      if (location.hash === '#privacy') { history.replaceState(null, '', '#today'); setTimeout(open, 400); }
    }
  };
})(window.Momentum = window.Momentum || {});
