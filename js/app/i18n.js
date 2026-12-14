/* Hindi language option. Translates the app's interface text in place (static screens and the lists
   that render later), plus placeholders and labels for screen readers. Medicine names and the user's
   own task titles are never changed. Switching back to English reloads the page. */
(function (M) {
  'use strict';
  const HI = {
    // navigation and headings
    'Today': 'आज', 'Tasks': 'काम', 'Rewards': 'इनाम', 'Account': 'खाता', 'MOMO': 'MOMO',
    'Good morning': 'सुप्रभात', 'Good afternoon': 'नमस्ते', 'Good evening': 'शुभ संध्या', 'Still up?': 'अभी तक जाग रहे हैं?',
    'Next tiny step': 'अगला छोटा कदम', 'Medicines': 'दवाइयाँ', 'Tasks and routines': 'काम और दिनचर्या',
    'This week': 'यह हफ़्ता', 'Weekly check-in': 'हफ़्ते का हाल', 'See your week': 'अपना हफ़्ता देखें', 'Your week': 'आपका हफ़्ता',
    'Edit schedule': 'समय बदलें', 'Add task': 'काम जोड़ें', 'Rest day': 'आराम का दिन', 'End rest day': 'आराम ख़त्म करें',
    'done today': 'आज पूरे', 'points today': 'आज के पॉइंट', 'doses taken': 'खुराक ली', 'tasks done': 'काम पूरे', 'active days': 'सक्रिय दिन',
    'Turn points into rewards': 'पॉइंट को इनाम में बदलें', 'Google Pay cashback, restaurant and café offers': 'Google Pay कैशबैक, रेस्टोरेंट और कैफ़े ऑफ़र',
    'Tap, stroke, tickle or drag MOMO.': 'MOMO को छुएँ, सहलाएँ या खींचें।', 'Hi! I\'m MOMO.': 'नमस्ते! मैं MOMO हूँ।',
    'Taken': 'ले ली', 'Skip': 'छोड़ें', 'Undo': 'वापस लें', 'Later': 'बाद में', 'Due': 'समय हो गया', 'Stop': 'रोकें',
    'Start a 2-min timer': '2 मिनट का टाइमर', 'Health': 'सेहत', 'Fitness': 'फ़िटनेस', 'Mind': 'मन', 'Routine': 'दिनचर्या', 'Chore': 'घर का काम', 'Work': 'काम-काज',
    'Tomorrow': 'कल', 'Rest day: tasks are paused with no penalty. Medicines continue as prescribed.': 'आराम का दिन: काम बिना किसी नुकसान के रुके हैं। दवाइयाँ डॉक्टर की सलाह के अनुसार जारी रखें।',
    // tasks screen
    'Your plan': 'आपकी योजना', 'Add a task or routine': 'काम या दिनचर्या जोड़ें', 'What do you want to do?': 'आप क्या करना चाहते हैं?',
    'Category': 'श्रेणी', 'Repeats': 'दोहराएँ', 'Every day': 'हर दिन', 'Weekdays': 'सोम–शुक्र', 'Today only': 'सिर्फ़ आज',
    'Effort': 'मेहनत', 'Small (under 5 min)': 'छोटा (5 मिनट से कम)', 'Medium (5–20 min)': 'मध्यम (5–20 मिनट)', 'Big (20+ min)': 'बड़ा (20+ मिनट)',
    'Reminder time': 'याद दिलाने का समय', '(optional)': '(वैकल्पिक)', 'Tiny version for low-energy days': 'थकान वाले दिनों के लिए छोटा रूप',
    'Add a medicine': 'दवा जोड़ें', 'Medicine name': 'दवा का नाम', 'Dose': 'खुराक', 'Note': 'नोट', 'Times each day': 'रोज़ का समय',
    'Add another time': 'एक और समय', 'Add medicine': 'दवा जोड़ें', 'Cancel': 'रद्द करें', 'Edit': 'बदलें', 'Delete': 'हटाएँ', 'Pause': 'रोकें', 'Resume': 'फिर शुरू',
    'How medicine points work': 'दवा के पॉइंट कैसे मिलते हैं',
    // rewards and plans
    'Your points': 'आपके पॉइंट', 'All': 'सभी', 'Cashback': 'कैशबैक', 'Food & dining': 'खाना-पीना', 'Shopping & fun': 'शॉपिंग और मज़ा',
    'Claim': 'लें', 'Unlock with Plus': 'Plus से खोलें', 'Claimed rewards': 'लिए गए इनाम', 'Points history': 'पॉइंट का हिसाब',
    'Claim reward': 'इनाम लें', 'Get coupon': 'कूपन लें', 'Copy code': 'कोड कॉपी करें', 'Done': 'हो गया', 'Enjoy your meal!': 'खाने का आनंद लें!',
    'Plans': 'प्लान', 'Upgrade to Plus': 'Plus लें', 'Switch to Basic': 'Basic पर जाएँ', 'Your plan': 'आपका प्लान',
    'Monthly limits depend on your plan': 'मासिक सीमा आपके प्लान पर निर्भर है',
    // account
    'Caregiver access': 'देखभाल करने वाले की पहुँच', 'Your avatar': 'आपका अवतार', 'Settings': 'सेटिंग्स', 'Our promises': 'हमारे वादे',
    'Daily reminders': 'रोज़ की याद', 'Show MOMO companion': 'MOMO को दिखाएँ', 'How chatty is MOMO?': 'MOMO कितना बोले?',
    'Quiet': 'कम', 'Normal': 'सामान्य', 'Chatty': 'ज़्यादा', 'Sound effects': 'आवाज़ें', 'Volume': 'आवाज़', 'Motion': 'एनिमेशन', 'Theme': 'थीम',
    'Match my device': 'डिवाइस जैसा', 'Light': 'हल्की', 'Dark': 'गहरी', 'Reduced': 'कम', 'Full animation': 'पूरा एनिमेशन',
    'Clear example data': 'उदाहरण डेटा हटाएँ', 'Reset everything': 'सब कुछ रीसेट करें', 'Keep my data': 'मेरा डेटा रखें',
    'Preview what they see': 'वे क्या देखते हैं', 'Remove caregiver': 'हटाएँ', 'Invite caregiver': 'आमंत्रित करें', 'See Plus': 'Plus देखें',
    'User testing mode': 'यूज़र टेस्टिंग मोड', 'Start session': 'सत्र शुरू करें', 'Install': 'इंस्टॉल करें', 'Install MOMENTUM': 'MOMENTUM इंस्टॉल करें',
    'Not now': 'अभी नहीं', 'Okay': 'ठीक है', 'Close': 'बंद करें',
    'Take a rest day?': 'आज आराम करें?', 'Yes, rest today': 'हाँ, आज आराम', 'Keep resting': 'आराम जारी रखें',
    // MOMO screen and wardrobe
    'Talk to MOMO': 'MOMO से बात करें', 'Hold to talk': 'बोलने के लिए दबाएँ', 'Send': 'भेजें', 'Wardrobe': 'कपड़े', 'Shop': 'दुकान',
    'Wear': 'पहनें', 'Wearing': 'पहना है', 'Buy': 'ख़रीदें', 'Owned': 'आपका', 'Plus exclusive': 'सिर्फ़ Plus'
  };
  const PATTERNS = [
    [/^(\d+) of (\d+) point-earning tasks left today$/, '$2 में से $1 पॉइंट वाले काम आज बाकी'],
    [/^Done · \+(\d+) pts$/, 'हो गया · +$1 पॉइंट'],
    [/^\+(\d+) pts$/, '+$1 पॉइंट'],
    [/^(\d[\d,]*) pts to (.+)$/, '$2 तक $1 पॉइंट'],
    [/^Level (\d+) · (.+)$/, 'लेवल $1 · $2'],
    [/^Renews (.+)$/, '$1 को रिन्यू'],
    [/^(.+) plan · ([\d.]+)x points$/, '$1 प्लान · $2x पॉइंट'],
    [/^(.+) plan$/, '$1 प्लान'],
    [/^(\d+) pts$/, '$1 पॉइंट']
  ];
  const ATTRS = ['placeholder', 'aria-label', 'title'];
  let on = false;

  function tr(text) {
    const t = text.trim();
    if (!t) return null;
    if (HI[t]) return text.replace(t, HI[t]);
    for (const [re, rep] of PATTERNS) if (re.test(t)) return text.replace(t, t.replace(re, rep));
    return null;
  }
  function walk(root) {
    if (root.nodeType === 3) { const v = tr(root.nodeValue); if (v != null && v !== root.nodeValue) root.nodeValue = v; return; }
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE|INPUT|TEXTAREA)$/.test(root.tagName) || root.closest('.no-tr, .ri-title, #momo-chat-log')) {
      if (root.nodeType === 1 && root.tagName === 'INPUT') ATTRS.forEach(a => { const v = root.getAttribute(a); const t = v && tr(v); if (t) root.setAttribute(a, t); });
      return;
    }
    ATTRS.forEach(a => { const v = root.getAttribute(a); const t = v && tr(v); if (t) root.setAttribute(a, t); });
    root.childNodes.forEach(walk);
  }

  M.I18n = {
    get lang() { return on ? 'hi' : 'en'; },
    t(en) { return on && HI[en] ? HI[en] : en; },
    init() {
      const sel = document.getElementById('p-lang');
      sel.value = M.Store.state.settings.language || 'en';
      sel.addEventListener('change', () => {
        M.Store.update(s => { s.settings.language = sel.value; });
        M.Store.saveNow();
        if (sel.value === 'en') location.reload(); else apply();
      });
      if ((M.Store.state.settings.language || 'en') === 'hi') apply();
    }
  };
  function apply() {
    if (on) return;
    on = true;
    document.documentElement.lang = 'hi';
    document.documentElement.classList.add('lang-hi');
    walk(document.body);
    new MutationObserver(ms => ms.forEach(m => {
      if (m.type === 'characterData') walk(m.target);
      else m.addedNodes.forEach(walk);
    })).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
})(window.Momentum = window.Momentum || {});
