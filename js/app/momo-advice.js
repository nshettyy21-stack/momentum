/* MOMO's built-in advice, used when the AI server isn't available (for example when the app is opened
   as a file, or offline). Advice only: it never changes anything in the app.
   Each topic has a bag of replies that is shuffled and used up before any reply repeats. */
(function (M) {
  'use strict';
  const TOPICS = [
    { id: 'crisis', re: /suicid|kill myself|end (it|my life)|self[- ]?harm|hurt myself|want to die|no reason to live|unsafe/i },
    { id: 'emergency', re: /chest pain|can'?t breathe|trouble breathing|stroke|overdos|poison|fainted|severe bleeding/i },
    { id: 'do', re: /\b(add|delete|remove|change|edit|set|mark|complete|turn (on|off)|update)\b.*\b(task|reminder|setting|plan|alarm|routine)/i },
    { id: 'med', re: /medicin|tablet|pill|dose|dosage|capsule|insulin|prescri|skip.*(med|dose)|double/i },
    { id: 'sleep', re: /sleep|insomnia|tired|exhaust|nap|bed ?time|can'?t rest|neend/i },
    { id: 'stress', re: /stress|anxious|anxiety|overwhelm|panic|worried|nervous|tension|sad|low|lonely|depress/i },
    { id: 'start', re: /procrastinat|can'?t (get )?start|lazy|no motivation|unmotivated|keep putting|delay|stuck|kaam nahi/i },
    { id: 'motivation', re: /motivat|pep talk|inspire|encourag|cheer me|push me|hype/i },
    { id: 'focus', re: /focus|concentrat|distract|phone addict|scroll/i },
    { id: 'water', re: /water|hydrat|thirst|paani/i },
    { id: 'move', re: /exercis|workout|walk|gym|yoga|steps|run|stretch|fitness/i },
    { id: 'food', re: /eat|food|diet|junk|snack|breakfast|lunch|dinner|sugar/i },
    { id: 'points', re: /point|earn|cashback|reward|redeem|coupon|claim|rupee|₹|google pay|upi/i },
    { id: 'plans', re: /plan|plus|basic|subscri|price|cost|399|299|upgrade/i },
    { id: 'rest', re: /rest day|day off|break today/i },
    { id: 'care', re: /caregiver|family|parent|mom|dad|alert/i },
    { id: 'clothes', re: /cloth|outfit|wardrobe|dress|hair|avatar|shop/i },
    { id: 'thanks', re: /thank|thanks|shukriya|dhanyavad/i },
    { id: 'hello', re: /^(hi|hey|hello|namaste|yo|hii+|good (morning|evening|afternoon))\b/i },
    { id: 'who', re: /who are you|what are you|your name|are you (a )?(bot|ai|real)/i }
  ];
  const BANK = {
    crisis: ['I\'m really glad you told me, and I\'m sorry it feels this heavy. Please talk to someone right now: Tele-MANAS is free and open all day and night on 14416, in many Indian languages. If you\'re in immediate danger, call 112. You deserve support from a real person.'],
    emergency: ['That sounds like it needs help right now. Please call 112 or get someone near you to take you to the nearest hospital. I\'ll be right here afterwards.'],
    med: ['I can\'t give advice on taking, skipping or changing a medicine. Your doctor or pharmacist is the right person for that. What I can do is help you remember: try linking your dose to something you already do every day, like brushing your teeth.',
      'Questions about doses are best for your doctor or pharmacist, so please check with them before changing anything. A small trick that helps many people is keeping the strip next to something you use daily, like your toothbrush or kettle.',
      'I\'m not a doctor, so I won\'t guess about medicines. If a time keeps slipping, ask your doctor whether a different time works for you, and then change the reminder in Tasks.',
      'Medicine questions belong with your care team. Meanwhile, the weekly check-in can show you which dose time slips most, which is useful to take to your next appointment.'],
    sleep: ['Try a wind-down alarm 30 minutes before bed: dim the lights and put your phone across the room. Your body loves the same wake-up time every day, even on Sundays.',
      'Caffeine after about 3 pm can still be in your system at bedtime. Swap your evening chai for something without caffeine for a week and see how you sleep.',
      'If your mind races at night, write tomorrow\'s three most important things on paper. Once they\'re on the page, your brain can let go of them.',
      'Morning sunlight for ten minutes helps set your body clock, so you feel sleepy at the right time later. A short walk after breakfast counts.',
      'A cool, dark room helps a lot. If you can\'t sleep after twenty minutes, get up and do something calm in dim light, then try again.'],
    stress: ['Let\'s slow it down together. Breathe in for four counts, hold for four, out for six. Do that five times and notice your shoulders drop.',
      'When everything feels like too much, pick just one tiny thing you can finish in two minutes. Small wins tell your brain you\'re okay.',
      'It might help to say it out loud to someone you trust. A short call with a friend often makes the weight feel lighter.',
      'Try naming five things you can see, four you can hear and three you can touch. It pulls your mind back to the present.',
      'You don\'t have to fix the whole week today. What\'s the one thing that would make tonight a little easier?'],
    start: ['Make it so small it feels silly. Not "clean the room", just "pick up one thing". Starting is the hard part, and you\'re allowed to stop after two minutes.',
      'Try the 2-minute timer on Today. Promise yourself only two minutes. Most of the time, you\'ll keep going.',
      'Procrastination is usually a feeling, not laziness. Ask yourself what feels uncomfortable about the task, then shrink that part first.',
      'Pair the task with something you enjoy, like your favourite playlist only while you do it. Your brain starts looking forward to it.',
      'Put the first step where you can see it: shoes by the door, book on your pillow. Less friction means an easier start.'],
    motivation: ['You don\'t need to feel motivated to begin. Action comes first, and motivation follows it. One tiny step is enough for today.',
      'Every time you show up, even for two minutes, you\'re voting for the person you want to become. That adds up.',
      'Look how far you\'ve already come this week. Progress doesn\'t have to be loud to be real.',
      'Some days are for big wins, some days are just for showing up. Both count, and both move you forward.',
      'You can fool everyone, but you can\'t fool yourself, and that\'s good news. The small promises you keep to yourself build real confidence.'],
    focus: ['Put your phone in another room for one 25-minute block, then take a 5-minute break. Even one block a day trains your focus.',
      'Write down the single outcome you want from the next half hour. A clear target makes distractions easier to spot.',
      'Turn off non-essential notifications for an hour. Each ping costs more attention than it seems.',
      'Clear your desk of everything except what you need for this one task. Fewer visual cues, fewer detours.'],
    water: ['Keep a filled bottle where you can see it. Sipping is easier when you don\'t have to get up for it.',
      'Link water to habits you already have: a glass after brushing, one with each meal, one when you come home.',
      'If plain water feels boring, add lemon, mint or a few cucumber slices. Small changes help it stick.'],
    move: ['A 10-minute walk after a meal is one of the easiest healthy habits there is, and it helps with energy too.',
      'Start with the tiny version: put on your shoes and step outside. If you want to come back after five minutes, that still counts.',
      'Try "habit stacking": ten squats while the kettle boils, or a short stretch after you brush your teeth.',
      'Movement doesn\'t have to be a workout. Taking the stairs, dancing to two songs or a walking phone call all add up.'],
    food: ['Try adding before removing: one extra fruit or a bowl of dal and veggies is easier than cutting things out.',
      'Eating slowly and without your phone helps you notice when you\'re full. Even one mindful meal a day helps.',
      'Keep a healthy snack ready, like roasted chana, fruit or nuts, so the easy choice is also a good one.'],
    points: ['Every completed task earns points: 10 for small, 20 for medium and 35 for big ones, up to 8 tasks a day. Each scheduled dose earns 10 points once. 10 points are worth ₹1, and you can claim them in Rewards.',
      'You redeem points in the Rewards tab for Google Pay cashback or restaurant and food offers. Your plan sets how much you can claim each month: ₹200 on Basic, ₹600 on Plus.',
      'Points never go down for a skipped dose, and nothing decays while you\'re away. If you undo a task, its points come back off, so the system stays fair.'],
    plans: ['Basic is ₹299 a month and lets you claim up to ₹200 of rewards. Plus is ₹399 and adds 1.5× points, Google Pay cashback, premium restaurants, caregiver access and exclusive clothes, with up to ₹600 a month.',
      'You can compare plans in Account, then Plans. You switch or cancel through UPI AutoPay whenever you like.'],
    rest: ['You get one rest day each week. Tap "Rest day" on the Tasks card: tasks pause with no penalty, but please keep taking your medicines as prescribed.'],
    care: ['On Plus, a family member can see your medicine log, never your tasks or points, and get a gentle alert after the number of missed doses you choose. You can preview exactly what they see in Account.'],
    clothes: ['Tap Dress up on this screen to change your look or MOMO\'s. Basics are free, shop items cost points, Plus has exclusives, and MOMO unlocks special outfits as your level grows.'],
    do: ['I can only give advice, so I can\'t change anything in the app myself. You can do that in the Tasks tab, and it only takes a moment.',
      'That\'s something you control, not me. I\'m just here to talk. Head to Tasks or Account to change it.'],
    thanks: ['Anytime! I\'m proud of you for looking after yourself.', 'You\'re welcome! Tiny steps, every day.', 'Happy to help. Go get that next small win.'],
    hello: ['Hi! How are you feeling today?', 'Hey there! Want a tip, a pep talk, or help with the app?', 'Namaste! What\'s on your mind today?'],
    who: ['I\'m MOMO, your little companion in MOMENTUM. I can give wellbeing tips, motivation and answers about the app, but I\'m not a doctor and I can\'t change anything for you.'],
    fallback: ['I\'m best at tips for motivation, sleep, stress, focus and healthy habits, and at explaining how MOMENTUM works. What would help most right now?',
      'Hmm, I\'m not sure about that one. Want a tip to get started on something, or a quick pep talk?',
      'I\'ll stick to what I know: habits, motivation, wellbeing and the app. Ask me anything along those lines!']
  };
  const bags = {}; let last = null;
  function draw(id) {
    const all = BANK[id] || BANK.fallback;
    if (!bags[id] || !bags[id].length) {
      bags[id] = all.map((_, i) => i).sort(() => Math.random() - 0.5);
      if (all.length > 1 && all[bags[id][bags[id].length - 1]] === last) bags[id].unshift(bags[id].pop());
    }
    const r = all[bags[id].pop()];
    last = r; return r;
  }
  function topic(text) {
    for (const t of TOPICS) if (t.re.test(text)) return t.id;
    return 'fallback';
  }
  M.MomoAdvice = {
    topic,
    reply(text) { const id = topic(text); return { id, text: draw(id), safety: id === 'crisis' || id === 'emergency' }; },
    _bank: BANK
  };
})(window.Momentum = window.Momentum || {});
