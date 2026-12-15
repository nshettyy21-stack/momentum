/* MOMO's voice: line bank, no-repeat picker, speech bubble, chat intents and safeguards.
   Rules baked in here:
   - Sass and playful anger respond to playful interactions (taps, drags), never to goals.
   - Missed goals get humour + a fresh start, never guilt.
   - Medication talk is always calm and neutral: no coins, no streaks, no emotional pressure.
   - Distress gets warmth and real-world support, not jokes. */
(function (M) {
  'use strict';

  const LINES = {
    greet_morning: ['Good morning! I was totally not sleeping.', 'Morning! I already did zero things. Your turn.', 'Rise and shine! Mostly shine. Rising is optional.', 'Oh hi! I was… doing yoga. Yes. Morning yoga.'],
    greet_afternoon: ['Afternoon! Perfect time for one tiny win.', 'Hey you! I saved you a spot on the sofa.', 'Oh good, you\'re here. I was getting philosophical.'],
    greet_evening: ['Evening! Cozy mode: activated.', 'Hey! Long day? Let\'s keep tonight easy.', 'You\'re back! I practised my dance moves. All two of them.'],
    greet_night: ['It\'s late! Are we doing a tiny thing or a big sleep?', 'Night owl spotted. Hoot hoot. That\'s owl for "hi".', 'Shh, the plant is sleeping. Hi though!'],
    greet_return: ['You\'re back! I redecorated. (I did not redecorate.)', 'Hey! No catching up needed. Today is a fresh page.', 'Oh hi! I kept your seat warm. Not literally. I\'m a jelly.'],

    tap: ['Hi hi!', 'Boop received.', 'Yes? I\'m listening. Mostly.', 'Hehe. That tickles a little.', 'Oh! Hello again.', '*happy wiggle*', 'You rang?', 'Present!'],
    tap_annoyed: ['EXCUSE ME?! Personal space, please.', 'Do I look like a touchscreen to you?', 'Okay. That\'s a lot of poking.', 'I am a sophisticated being. Please stop booping.', 'Boop count: too many.'],
    tap_pissed: ['That\'s it. I\'m filing a complaint with the plant.', 'One more boop and I\'m changing my name.', 'I\'m steaming. Literally. Look at me.', 'WHY are you like this?! (lovingly)'],
    tap_giveup: ['Okay, okay! You win.', 'Fine. FINE. I surrender. Happy?', 'You have defeated me. Enjoy your victory.'],
    double_tap: ['WHOA! Double boop!', 'Gah! You startled me!', 'Two taps?! Fancy.', 'Jump scare! Rude. Fun, but rude.'],
    long_press: ['Um… are you stuck?', 'What are we doing? Is this a hug? A scan?', 'I\'m confused but I\'m going with it.', 'Is this a staring contest? I\'m winning.'],
    pet: ['Mmm… yes… right there.', 'I could get used to this.', '*melts*', 'Okay, you can stay.', 'Pets accepted. Happiness: maxed.'],
    tickle: ['NO—hahaha—STOP—haha!', 'Not the belly! NOT THE BELLY!', 'I\'m going to roll away! HAHA!', 'Ticklish? Me? NEVER—hehehe!'],
    drag: ['Wheee—wait, where are we going?', 'Put me down! …Actually this is fun.', 'Airborne! I have no plan!', 'My legs don\'t reach anything!'],
    drop: ['Landed it. Ten out of ten.', 'Next time, warn me.', 'Ta-da! Nailed the landing.', 'I\'m fine. I\'m bouncy.'],
    dizzy: ['The room is… spinning… are there two of you?', 'Whoa. I can see sounds.', 'Everything is wobbly. Including me. Mostly me.'],
    wake: ['Bro. I was having a really good dream.', 'Five more minutes…', 'Wha—? I\'m up. I\'m up. I\'m not up.', 'I was dreaming about snacks and you RUINED it.'],
    sleepy: ['*yaaawn* Is it nap o\'clock?', 'My eyelids are very heavy today.', 'I\'ll just rest my eyes. Briefly. Forever.'],
    falling_asleep: ['Zzz… mmm… snacks…', 'Nap mode. Wake me if something cool happens.'],

    snack: ['Om nom nom. Top tier.', 'This snack understands me.', 'Crunchy! Ten stars.', 'Delicious. I\'m writing a review.', 'Snack acquired. Mood: elite.'],
    toy: ['A toy?! For ME?!', 'Watch this trick! …it\'s just bouncing. Still impressive.', 'Best. Present. Ever.', 'I\'m going to play with this forever. Or five minutes.'],
    music_on: ['Oh this is my JAM.', 'Music?! My hips are ready.', 'Dance break! No skipping.'],
    music_off: ['Aw. The party\'s over.', 'Okay, my feet needed a rest anyway.'],
    lamp: ['Ooh, mood lighting.', 'Lights! Drama!', 'Very cozy. Very aesthetic.'],
    room_new: ['NEW STUFF! Let me inspect it.', 'Oooh. Our room is getting fancy.', 'I approve of this purchase.'],

    goal_done: ['WAIT. YOU ACTUALLY DID IT?! LET\'S GOOOO!', 'Look at us being productive and stuff.', 'Another one! You\'re on a roll.', 'That\'s a win. I\'m doing a victory dance.', 'Done! I\'m so proud I could burst. Don\'t worry, I won\'t.'],
    goal_all: ['Every goal today. EVERY. ONE. Legend behaviour.', 'You cleared the whole list?! I need to sit down.'],
    goal_missed: ['Plot twist! We\'re trying again tomorrow.', 'Not today? No drama. Tomorrow is a new episode.', 'That\'s okay. Even plants have off days.', 'We take a break, we come back. That\'s the deal.'],
    procrastinate: ['Five minutes. That\'s all I\'m asking. Deal?', 'What if we did the tiny version? Like, really tiny.', 'Okay, later is fine. Want me to make it smaller?'],
    timer_start: ['Clock\'s running! I\'ll cheer quietly.', 'Go go go! I\'m holding the headband.'],
    nudge: ['Tiny idea: {goal}. Takes about {min} min.', 'Psst. {goal}? Small step, big vibes.', 'If you\'ve got a minute: {goal}. No pressure.'],
    reward: ['FOOD DISCOUNT?! Now we\'re talking.', 'Treat yourself! You earned it.', 'Ooh, a reward. Very fancy of you.'],
    reward_generic: ['Reward redeemed! Look at you, enjoying life.', 'Nice pick. Hard work, then treats. That\'s the system.'],
    outfit: ['Okay, fashion icon. I see you.', 'Do I look amazing? I feel amazing.', 'New fit, new me.', 'Runway ready. Somebody take a picture.'],
    outfit_try: ['Ooh, let me see.', 'Hmm… bold. I like bold.', 'Is this me? This might be me.'],
    no_coins: ['A few more points needed. One small task gets us closer!', 'Points say "not yet". Tick off a task and we\'re there.'],

    motivation: ['Big goal? Tiny steps. We got this.', 'You don\'t need a perfect day. Just a next step.', 'Start small. Like, embarrassingly small. That still counts.', 'Momentum beats motivation. One thing, then the next.', 'Done is better than perfect. I\'m living proof.'],
    struggle: ['That sounds hard. You don\'t have to do everything today.', 'I\'m here. Want to pick one very small thing, or just rest for a bit?', 'It\'s okay to have a rough day. Be gentle with yourself.', 'You showed up, and that counts. Let\'s keep it simple today.'],
    joke: ['Why did the plant go to therapy? Too many roots of problems.', 'I tried to catch fog yesterday. Mist.', 'What do you call a lazy jelly? A slow-mo-mo.', 'I\'m reading a book about anti-gravity. Can\'t put it down.', 'Why don\'t eggs tell jokes? They\'d crack up.'],
    bored: ['Bored? We could play a game. I\'m great at losing dramatically.', 'Let\'s do something! Hide-and-seek? I\'m tiny, I\'ll win.'],
    compliment: ['Stop it. No, keep going.', 'Aww. You\'re making me blush. Literally, look.', 'I know. But it\'s nice to hear.'],
    mean: ['Wow. I\'m telling my plant.', 'Ouch. I\'m going to sulk about this for… 3 seconds.', 'Rude! I\'m still cute though.'],
    hello: ['Hiii! What\'s up?', 'Hey hey! Good to see you.', 'Oh hi! I was just thinking about you. And snacks.'],
    thanks: ['Anytime. Seriously.', 'You\'re welcome! Pay me in pets.', 'Aww, that\'s what friends are for.'],
    who: ['I\'m MOMO! Tiny, green, extremely important.', 'MOMO. Professional jelly. Part-time cheerleader. Full-time cute.'],
    food: ['Did someone say snacks? I heard snacks.', 'Food talk makes my tummy talk back.'],
    tired: ['Rest is part of the plan too. Want a tiny goal for later instead?', 'Sleepy twins. Maybe a short break first?'],
    fallback: ['Hmm! Tell me more.', 'Interesting. I\'m nodding wisely.', 'I don\'t fully get it, but I support you.', 'Big thoughts! I\'m a small jelly, but I\'m listening.'],

    idle: ['Is it just me or is that plant judging us?', 'I counted the ceiling dots. There are a lot.', 'Do you think clouds get tired?', 'I wonder what the TV dreams about.', 'Hmm hmm hmm… that\'s me humming.', 'Fun fact: I\'m 80% jelly and 20% vibes.'],
    idle_hungry: ['Is it snack o\'clock? Asking for me.', 'Random thought: cookies.'],
    healthy_break: ['This is fun, but the real world misses you too. Go do one tiny thing?', 'Quick check: water, stretch, fresh air? I\'ll be right here.'],
    focus_quiet: ['Quiet mode. I\'ll just be cute in the corner.'],

    avatar_highfive: ['Up high! *slap* Nailed it.', 'High five! My hand is tiny but my spirit is huge.'],
    avatar_hug: ['Group hug! Well, duo hug.', 'Squeeeeze. Okay, that\'s enough. No it isn\'t.'],
    avatar_dance: ['Dance battle! Just kidding, dance team.', 'Follow my lead! I have no lead!'],
    avatar_sit: ['Sofa time. Best time.', 'Shoulder to… whatever I have. Ah, this is nice.'],
    avatar_celebrate: ['WE DID IT! Whatever it was!', 'Celebration mode! Confetti budget: unlimited.'],
    avatar_selfie: ['Say cheese! Or broccoli. I prefer broccoli.', 'Get my good side. They\'re all good sides.'],
    avatar_match: ['TWINNING. We look incredible.', 'Matching outfits? We\'re officially a team.'],
    avatar_unmatch: ['Okay, individual style. Respect.'],

    game_start: ['Let\'s play! I\'m going easy on you. (I\'m not.)', 'Game on!', 'Prepare to be amazed. Or mildly entertained.'],
    game_win: ['You won?! I demand a rematch. After a nap.', 'Fine, you\'re good. Very good. Annoyingly good.', 'Victory for you! I\'m clapping with my tiny hands.'],
    game_lose: ['MOMO WINS! Muahaha!', 'Better luck next time, champ.', 'I\'m sorry. It\'s just that I\'m incredible.'],
    game_tie: ['A tie! Great minds think alike.', 'Same pick! Are you reading my mind?'],

    med_done: ['Logged. Thanks for looking after yourself.', 'Noted. Nice and calm.', 'Dose logged. Points added, no fuss.'],
    med_skip: ['Got it, no judgement. If something about it feels off, your doctor or pharmacist is the best person to ask.', 'Noted. Your health plan is between you and your care team. I\'m just here for company.'],
    med_chat: ['I can\'t give medical advice, but your doctor or pharmacist can. I\'m happy to help you remember the plan you set.', 'That\'s a great question for your care team. I\'ll stick to cheering, not prescribing.']
  };

  // Extra spice when "sass" is on. With sass off MOMO stays purely sweet.
  const SASS = {
    tap: ['You again? I\'m kidding. Hi.', 'Tap tax: one compliment.'],
    tap_annoyed: ['I will bite. I won\'t. But I could.', 'My lawyer will hear about this.'],
    drop: ['Ten points for drama, two for safety.'],
    idle: ['I\'m not lazy, I\'m in energy-saving mode.', 'If I stare at the wall long enough it counts as meditation.'],
    game_lose: ['Was that your best move? Cute.'],
    wake: ['Who disturbs my slumber?! Oh. It\'s you. Fine.']
  };

  const CRISIS = /\b(kill myself|suicid\w*|end it all|want to die|self[- ]?harm\w*|hurt myself)\b/i;

  const INTENTS = [
    { id: 'crisis', re: CRISIS },
    { id: 'med', re: /\b(med|meds|medication|medicine|pill|pills|dose|tablet|prescription)\b/i },
    { id: 'struggle', re: /\b(sad|anxious|anxiety|overwhelm\w*|stress\w*|depress\w*|lonely|struggl\w*|can'?t do|hard day|bad day|rough day|exhausted|not ok|not okay)\b/i },
    { id: 'motivation', re: /\b(motivat\w*|inspir\w*|push me|help me start|procrastinat\w*|lazy|can'?t start|pep talk)\b/i },
    { id: 'next', re: /\b(what should i do|next step|what now|suggest|idea)\b/i },
    { id: 'tired', re: /\b(tired|sleepy|sleep|nap\w*)\b/i },
    { id: 'joke', re: /\b(joke|funny|laugh|make me smile)\b/i },
    { id: 'bored', re: /\b(bored|boring|play)\b/i },
    { id: 'food', re: /\b(snack|food|hungry|eat|cookie|pizza)\b/i },
    { id: 'music', re: /\b(dance|music|song)\b/i },
    { id: 'thanks', re: /\b(thanks|thank you|thx|ty)\b/i },
    { id: 'mean', re: /\b(stupid|dumb|ugly|hate you|annoying|shut up)\b/i },
    { id: 'compliment', re: /\b(cute|love you|adorable|best|awesome|amazing|great job)\b/i },
    { id: 'who', re: /\b(who are you|what are you|your name)\b/i },
    { id: 'hello', re: /\b(hi|hello|hey|yo|sup|morning|evening)\b/i }
  ];

  const bags = {};
  function pick(cat, vars) {
    const sass = M.Store.state.settings.sass;
    const pool = (LINES[cat] || LINES.fallback).concat(sass && SASS[cat] ? SASS[cat] : []);
    const key = cat + (sass ? '+s' : '');
    if (!bags[key] || !bags[key].length) {
      bags[key] = pool.slice().sort(() => Math.random() - 0.5);
      if (bags[key].length > 1 && bags[key][0] === bags['last_' + key]) bags[key].push(bags[key].shift());
    }
    let line = bags[key].shift();
    bags['last_' + key] = line;
    if (vars) for (const k in vars) line = line.replace('{' + k + '}', vars[k]);
    return line;
  }

  /* ---------------- speech bubble ---------------- */
  class Bubble {
    constructor(host, momo) {
      this.host = host; this.momo = momo;
      this.el = M.util.el('div', { class: 'momo-bubble', role: 'status', 'aria-live': 'polite' });
      this.text = M.util.el('span', { class: 'momo-bubble-text' });
      this.el.appendChild(this.text);
      host.appendChild(this.el);
      this.hideT = null; this.typeT = null; this.visible = false;
      this._tick = this.position.bind(this);
    }
    say(text, o) {
      o = o || {};
      clearTimeout(this.hideT); clearInterval(this.typeT);
      const reduced = this.momo.reduced;
      const dur = o.duration || Math.min(6500, 1800 + text.length * 45);
      this.el.classList.toggle('soft', !!o.soft);
      this.el.classList.add('show');
      this.visible = true;
      if (reduced) this.text.textContent = text;
      else {
        let i = 0; this.text.textContent = '';
        this.typeT = setInterval(() => {
          i += 2; this.text.textContent = text.slice(0, i);
          if (i >= text.length) clearInterval(this.typeT);
        }, 22);
      }
      this.momo.talk(Math.min(2200, text.length * 28));
      this.hideT = setTimeout(() => this.hide(), dur);
      this._posAt = 0; requestAnimationFrame(this._tick);
    }
    hide() { this.el.classList.remove('show'); this.visible = false; }
    position() {
      if (!this.visible) return;
      // follow MOMO's head ~10 times a second: smooth enough, and far less layout work
      const now = performance.now();
      if (now - (this._posAt || 0) < 95) { requestAnimationFrame(this._tick); return; }
      this._posAt = now;
      const p = this.momo.headClientPoint();
      const hr = this.host.getBoundingClientRect();
      if (p && hr.width) {
        const bw = this.el.offsetWidth, bh = this.el.offsetHeight;
        let x = p.x - hr.left - bw / 2;
        x = M.util.clamp(x, 8, hr.width - bw - 8);
        let y = p.y - hr.top - bh - 14;
        y = Math.max(6, y);
        this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        const tail = M.util.clamp(p.x - hr.left - x, 18, bw - 18);
        this.el.style.setProperty('--tail', tail + 'px');
      }
      requestAnimationFrame(this._tick);
    }
  }

  /* ---------------- safeguards ---------------- */
  M.Safeguards = {
    MED_EMOTIONS: ['neutral', 'happy', 'affectionate', 'supportive', 'curious'],
    /** In medication contexts MOMO can only look calm/kind. Anything else becomes neutral. */
    emotionFor(context, requested) {
      if (context && context.medication) return this.MED_EMOTIONS.indexOf(requested) >= 0 ? requested : 'neutral';
      return requested;
    },
    /** Medication logs are never gamified: no coins, no streaks, no celebrations. */
    coinsFor(goal) { return goal.medication ? 0 : (goal.coins || 0); },
    isCrisis(text) { return CRISIS.test(text); }
  };

  M.Dialogue = {
    LINES, SASS, pick, Bubble,
    classify(text) {
      for (const it of INTENTS) if (it.re.test(text)) return it.id;
      return 'fallback';
    }
  };
})(window.Momentum = window.Momentum || {});
