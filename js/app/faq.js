/* Quick answers: the common questions, searchable, shown before someone starts a support chat
   (most questions are answered here in seconds) and from Help & support. */
(function (M) {
  'use strict';
  const U = M.util;
  const E = () => M.Economy;

  const LIST = () => [
    { q: 'How do points work?', k: 'points earn rupee value worth', a: `10 points = ₹1. Tasks earn 10, 20 or 35 points (small, medium, big), up to 8 point-earning tasks a day. Each scheduled dose earns 10 once. With an account, a plain tick on a dose earns half and a photo of the strip (or your caregiver confirming) earns the rest. Plus members get 1.5× points.` },
    { q: 'My points didn\'t update', k: 'missing points sync verified offline balance', a: 'With an account, our servers check every point. If you were offline, they sync when you\'re back online. Now and then a task gets a spot check: add a quick photo within 48 hours to keep those points. Points for a new medicine start the day after you add it.' },
    { q: 'How do I claim cashback or a coupon?', k: 'claim reward cashback upi coupon redeem', a: () => `Open Rewards, pick a reward and tap Claim. For cashback, enter your UPI ID; it usually arrives within 48 hours. Coupons show a code to use at checkout. You can claim up to ₹${E().plan.monthlyClaim} of rewards a month on your plan.` },
    { q: 'Why can\'t I claim a reward?', k: 'cannot claim locked limit plus', a: 'Rewards need a free account and verified points. A reward also can\'t take you over your monthly limit, and rewards marked Plus need the Plus plan. Limited-time offers can be claimed once each, until they end or run out.' },
    { q: 'I\'m not getting notifications', k: 'notification reminder alert push iphone android', a: 'Go to Account → ⚙️ Settings → Notifications on this phone, tap Allow notifications, then Send a test notification. It tells you what\'s missing. On iPhone, first add MOMENTUM to your Home Screen (Share → Add to Home Screen) and open it from there.' },
    { q: 'How do refill reminders work?', k: 'refill pills stock running out', a: 'In Tasks, edit a medicine and enter how many pills you have. MOMENTUM counts down as you log doses, shows "Refill in 3 days" on Today, and sends a reminder at 10 am when 3 days or less are left. After you refill, tap the chip and choose how many you got.' },
    { q: 'What are challenges?', k: 'challenge bonus streak week', a: 'On Today, pick a 7-day challenge, like a 7-day streak or a perfect medicine week. Finish it for a bonus of 100 to 150 points. One at a time, and each can be won once a month.' },
    { q: 'How do invites work?', k: 'invite friend referral code share', a: 'In Rewards, share your invite code. When a friend joins with it and is active on 5 days, you get 500 points (₹50) and they get 200.' },
    { q: 'What are rest days and streak freezes?', k: 'rest day freeze streak break', a: 'A rest day pauses your tasks for one day a week with no penalty (medicines continue as prescribed). A streak freeze costs 200 points and saves your streak automatically if you miss a day.' },
    { q: 'How do I make a report for my doctor?', k: 'doctor pdf report history', a: 'On Today, next to Medicines, tap 📄 Doctor report. Choose 14, 30 or 90 days and you get a PDF of what you took, missed and skipped, made on your phone.' },
    { q: 'How do I change or cancel my plan?', k: 'plan cancel subscription basic plus price', a: 'Account → Your plan shows Basic (₹299) and Plus (₹399). You can switch there. Your points stay with you.' },
    { q: 'Is my health data private?', k: 'privacy data health delete account', a: 'Your medicines, doses and mood are only used to run the app for you. The support team can see your account to help you. You can delete your account and data any time in Settings → Your data. See Privacy and terms for everything.' }
  ];
  const ans = x => typeof x.a === 'function' ? x.a() : x.a;
  const words = s => String(s || '').toLowerCase().split(/[^a-z0-9₹]+/).filter(w => w.length > 2);

  function search(q) {
    const list = LIST(), ws = words(q);
    if (!ws.length) return list;
    return list.map(x => { const hay = (x.q + ' ' + x.k + ' ' + ans(x)).toLowerCase(); return [x, ws.filter(w => hay.includes(w)).length]; })
      .filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([x]) => x);
  }

  function listHtml(items) {
    return items.map(x => `<details class="faq-item"><summary>${U.esc(x.q)}</summary><p>${U.esc(ans(x))}</p></details>`).join('') || '<p class="muted small">No quick answer for that. Chat with us below.</p>';
  }

  /** The "How can we help?" sheet. onChat: start a chat (with whatever they typed). */
  function sheet(onChat) {
    const node = U.el('div', { class: 'faq' });
    node.innerHTML = `<div class="field"><label for="faq-q" class="sr-only">Search quick answers</label><input id="faq-q" type="search" placeholder="🔍 Search, e.g. points, cashback, notifications" autocomplete="off"></div>
      <div class="faq-list" id="faq-list">${listHtml(LIST().slice(0, 6))}</div>
      <div class="faq-more"><button class="link small link-btn" type="button" id="faq-all">Show all questions</button></div>
      <div class="faq-chat"><p class="small"><b>Still need help?</b> A real person on the MOMENTUM team will reply.</p><button class="btn btn-primary" type="button" id="faq-chat">💬 Chat with us</button></div>`;
    const q = node.querySelector('#faq-q'), list = node.querySelector('#faq-list');
    q.addEventListener('input', () => { list.innerHTML = listHtml(search(q.value)); node.querySelector('.faq-more').hidden = !!q.value.trim(); });
    node.querySelector('#faq-all').addEventListener('click', e => { list.innerHTML = listHtml(LIST()); e.currentTarget.parentNode.hidden = true; });
    list.addEventListener('toggle', e => { if (e.target.open && M.Sound) M.Sound.play('boop'); }, true);
    node.querySelector('#faq-chat').addEventListener('click', () => { const typed = q.value.trim(); M.UI.closeSheet(); setTimeout(() => onChat(typed), 250); });
    M.UI.sheet('How can we help?', { node });
  }

  M.Faq = { LIST, search, sheet };
})(window.Momentum = window.Momentum || {});
