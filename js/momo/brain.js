/* MomoBrain — the "living mascot" controller.
   Owns: state machine, gesture reactions, idle life, contextual dialogue, activities.
   An optional `env` (the room) gives MOMO a world to walk around in; without one
   (dressing room, games) MOMO still reacts, emotes and talks in place. */
(function (M) {
  'use strict';
  const U = M.util;

  const ACTIVITY = {
    bed:      { emotion: 'sleeping', sleep: true, line: 'falling_asleep' },
    sofa:     { emotion: 'relaxing', time: [7000, 11000], line: 'avatar_sit' },
    tv:       { emotion: 'watching', time: [8000, 12000] },
    books:    { emotion: 'reading', hold: 'book', time: [7000, 10000] },
    plant:    { emotion: 'watering', hold: 'can', time: [4000, 5500] },
    toybox:   { emotion: 'playing', hold: 'ball', time: [4500, 6500], line: 'toy' },
    speaker:  { music: true },
    lamp:     { lamp: true },
    poster:   { emotion: 'curious', time: [2600, 2600], say: ['Wow. Art.', 'I think it\'s about feelings.', 'Very deep. Very green. Like me.'] },
    lights:   { emotion: 'affectionate', time: [2600, 2600], say: ['Twinkly! I love it here.', 'Fairy lights = instant cozy.'] },
    bowl:     { feed: true }
  };

  class MomoBrain {
    /**
     * @param {MomoCharacter} momo
     * @param {object} o { host, env, onSay, autoSleep, ambient, name }
     */
    constructor(momo, o) {
      this.momo = momo;
      this.o = Object.assign({ host: null, env: null, onSay: null, ambient: true, autoSleep: true, idleChatter: true }, o);
      this.env = this.o.env;
      this.bubble = this.o.host ? new M.Dialogue.Bubble(this.o.host, momo) : null;
      this.sm = new M.StateMachine('idle', { enter: (s, evt) => this.onEnter(s, evt) });
      this.taps = []; this.affection = 0; this.music = false;
      this.token = 0; this.emoteT = null;
      this.lastInteract = Date.now();
      this.nextIdle = Date.now() + U.rand(5000, 9000);
      this.nextChat = Date.now() + U.rand(35000, 60000);
      this.gestures = new M.MomoGestures(momo, {
        tap: d => this.onTap(d), doubleTap: d => this.onDoubleTap(d), longPress: d => this.onLongPress(d),
        pet: d => this.onPet(d), tickle: d => this.onTickle(d),
        dragStart: d => this.onDragStart(d), dragMove: d => this.onDragMove(d), dragEnd: d => this.onDragEnd(d),
        shake: d => this.onShake(d)
      });
      this.tickT = setInterval(() => this.tick(), 1000);
    }

    get settings() { return M.Store.state.settings; }
    get state() { return this.sm.state; }

    /* ======================= core verbs ======================= */
    say(catOrText, vars, o) {
      o = o || {};
      const text = M.Dialogue.LINES[catOrText] ? M.Dialogue.pick(catOrText, vars) : catOrText;
      if (this.bubble) this.bubble.say(text, o);
      else this.momo.talk(Math.min(2200, text.length * 28));
      if (this.o.onSay && !o.noLog) this.o.onSay(text);
      return text;
    }

    /** Show an emotion for its duration, then settle back to idle. */
    emote(name, o) {
      o = o || {};
      name = M.Safeguards.emotionFor(o.context, name);
      clearTimeout(this.emoteT);
      if (!this.sm.is('game', 'dragging')) this.sm.send('EMOTE');
      this.momo.setEmotion(name, { mute: o.mute });
      const def = M.Emotions[name] || {};
      const dur = o.duration != null ? o.duration : (def.duration != null ? def.duration : 3200);
      if (dur > 0) this.emoteT = setTimeout(() => this.settle(), dur);
      if (o.line) this.say(o.line, o.vars, o.sayOpts);
    }

    settle() {
      if (this.sm.is('game')) { this.momo.setEmotion('neutral', { silent: true }); return; }
      if (this.sm.is('emote', 'waking', 'activity')) this.sm.send('DONE');
    }

    onEnter(s) {
      this.momo.svg.classList.toggle('is-dragging', s === 'dragging');
      if (s === 'idle') {
        if (this.music) { this.momo.setEmotion('dancing', { silent: true }); return; }
        this.momo.setEmotion(this.baseMood(), { silent: true });
        this.momo.hold(null);
      }
    }

    baseMood() { return 'neutral'; }

    newBehavior() {
      this.token++;
      if (this.env) this.env.stopWalk();
      this.momo.setWalking(0);
      return this.token;
    }
    alive(tk) { return tk === this.token; }
    wait(ms) { return new Promise(r => setTimeout(r, ms)); }

    markInteract() {
      this.lastInteract = Date.now();
      this.nextIdle = Date.now() + U.rand(7000, 12000);
    }

    /* ======================= gestures ======================= */
    onTap() {
      this.markInteract();
      this.momo.squash(-2.2);
      M.Sound.play('pop');
      if (this.sm.is('sleeping')) return this.wake();
      if (this.sm.is('game')) { this.emote(U.pick(['happy', 'waving', 'smug']), { duration: 1500 }); return; }
      this.newBehavior();
      const now = Date.now();
      this.taps.push(now);
      this.taps = this.taps.filter(t => now - t < 4500);
      const n = this.taps.length;
      if (n >= 11) { this.taps = []; return this.emote('sulking', { line: 'tap_giveup', duration: 4200 }); }
      if (n >= 8) return this.emote('pissed', { line: 'tap_pissed', duration: 3000 });
      if (n >= 5) return this.emote(U.pick(['annoyed', 'angry', 'annoyed']), { line: 'tap_annoyed', duration: 3000 });
      const pool = [['waving', 3], ['happy', 3], ['embarrassed', 1], ['curious', 1], ['laughing', 1], ['smug', 1]];
      if (this.affection > 6) pool.push(['affectionate', 3]);
      if (U.timeOfDay() === 'night') pool.push(['sleepy', 2]);
      const mood = U.weighted(pool);
      this.emote(mood, { duration: mood === 'laughing' ? 1800 : 2400, mute: true, line: (n === 1 || Math.random() < 0.45) ? 'tap' : null });
    }

    onDoubleTap() {
      this.markInteract();
      this.momo.squash(-3.6);
      if (this.sm.is('sleeping')) return this.wake();
      if (this.sm.is('game')) return this.emote('shocked', { duration: 1200 });
      this.newBehavior();
      const now = Date.now();
      this.taps.push(now, now);
      if (this.taps.filter(t => now - t < 4500).length >= 5) return this.onTap();
      this.emote(U.pick(['shocked', 'excited', 'shocked']), { line: 'double_tap', duration: 2000 });
    }

    onLongPress() {
      this.markInteract();
      if (this.sm.is('sleeping')) return this.wake();
      this.newBehavior();
      this.emote(U.pick(['confused', 'confused', 'curious']), { line: 'long_press', duration: 2800 });
    }

    onPet(d) {
      this.markInteract();
      this.affection++;
      if (this.sm.is('sleeping')) {
        // a sleepy smile, but MOMO keeps sleeping
        this.momo.faceT.mCurve = 1; this.momo.faceT.blush = 1;
        this.momo.emit('heart', 2);
        return;
      }
      if (!d.repeat) this.newBehavior();
      this.emote('pet', { line: (!d.repeat || Math.random() < 0.3) ? 'pet' : null, duration: 2600, mute: !!d.repeat });
    }

    onTickle(d) {
      this.markInteract();
      if (this.sm.is('sleeping')) this.sm.send('WAKE');
      if (!d.repeat) this.newBehavior();
      this.emote('laughing', { line: (!d.repeat || Math.random() < 0.35) ? 'tickle' : null, duration: 2600, mute: !!d.repeat });
      if (d.repeat) M.Sound.play('giggle');
    }

    onDragStart(d) {
      this.markInteract();
      this.newBehavior();
      clearTimeout(this.emoteT);
      if (!this.sm.send('GRAB')) { if (this.sm.is('game')) return; }
      this.dragShaken = false;
      this.momo.setEmotion('dangling', { silent: true });
      M.Sound.play('whoosh');
      if (Math.random() < 0.6) this.say('drag');
      if (this.env) this.env.startDrag(d);
      else this.localDrag = { ox: d.ox, oy: d.oy };
    }

    onDragMove(d) {
      if (!this.sm.is('dragging')) return;
      if (this.env) this.env.dragTo(d);
      else if (this.localDrag) {
        const dx = U.clamp(d.x - this.localDrag.ox, -60, 60), dy = U.clamp(d.y - this.localDrag.oy, -60, 30);
        this.momo.svg.style.transform = `translate(${dx}px, ${dy}px)`;
      }
    }

    async onDragEnd(d) {
      if (!this.sm.is('dragging')) return;
      const shaken = d.shaken || this.dragShaken;
      if (this.env) await this.env.drop();
      else if (this.localDrag) {
        this.momo.svg.style.transition = 'transform .35s cubic-bezier(.3,1.6,.5,1)';
        this.momo.svg.style.transform = '';
        setTimeout(() => { this.momo.svg.style.transition = ''; }, 380);
        this.localDrag = null;
      }
      this.momo.squash(-4.2);
      this.momo.emit('dust', 4);
      M.Sound.play('squish');
      this.sm.send('DROP');
      if (shaken) this.emote('dizzy', { line: 'dizzy', duration: 3400 });
      else this.emote(U.weighted([['happy', 3], ['proud', 2], ['annoyed', 2], ['dramatic', 1]]), { line: 'drop', duration: 2600 });
    }

    onShake(d) {
      this.markInteract();
      if (d && d.during === 'drag') {
        this.dragShaken = true;
        this.momo.faceT.spiralEye = 1;
        M.Sound.play('dizzy');
        return;
      }
      if (this.sm.is('dragging', 'game')) return;
      if (this.sm.is('sleeping')) this.sm.send('WAKE');
      this.newBehavior();
      this.emote('dizzy', { line: 'dizzy', duration: 3400 });
    }

    /* ======================= sleep ======================= */
    async sleep(viaBed) {
      const tk = this.newBehavior();
      if (viaBed && this.env && this.env.spot('bed')) {
        this.sm.send('ACTIVITY');
        this.momo.setEmotion('sleepy', { silent: true });
        const ok = await this.env.walkTo(this.env.spot('bed'));
        if (!ok || !this.alive(tk)) return;
      }
      if (this.sm.send('SLEEP')) {
        this.momo.setEmotion('sleeping', { silent: true });
        if (this.settings.chattiness !== 'quiet' && Math.random() < 0.5) this.say('falling_asleep', null, { soft: true, noLog: true });
        M.Sound.play('snore');
      }
    }

    wake(happy) {
      if (!this.sm.is('sleeping')) return;
      this.sm.send('WAKE');
      clearTimeout(this.emoteT);
      if (happy) { this.momo.setEmotion('happy'); this.emoteT = setTimeout(() => this.settle(), 2000); return; }
      this.momo.setEmotion('grumpy');
      this.say('wake');
      this.emoteT = setTimeout(() => this.settle(), 3200);
      if (this.env && this.env.offFloor()) this.env.walkTo({ x: this.env.randomX(), y: this.env.floorY });
    }

    /* ======================= care & play ======================= */
    async feed(snack) {
      this.markInteract();
      if (this.sm.is('dragging')) return;
      if (this.sm.is('sleeping')) this.sm.send('WAKE'); // snacks wake MOMO up happy, not grumpy
      const tk = this.newBehavior();
      if (!this.sm.is('game')) this.sm.send('ACTIVITY');
      clearTimeout(this.emoteT);
      this.momo.hold(snack || 'cookie', 'R');
      this.momo.setEmotion('eating');
      const chomp = setInterval(() => M.Sound.play('chomp'), 380);
      await this.wait(2600);
      clearInterval(chomp);
      if (!this.alive(tk)) { this.momo.hold(null); return; }
      this.momo.hold(null);
      this.emote(U.pick(['happy', 'pet', 'affectionate']), { line: 'snack', duration: 2600 });
    }

    async giveToy(toy) {
      this.markInteract();
      if (this.sm.is('dragging')) return;
      if (this.sm.is('sleeping')) this.sm.send('WAKE');
      const tk = this.newBehavior();
      if (!this.sm.is('game')) this.sm.send('ACTIVITY');
      clearTimeout(this.emoteT);
      this.momo.hold(toy, 'R');
      this.momo.setEmotion('playing');
      this.say('toy');
      const sfx = setInterval(() => M.Sound.play(toy === 'duck' ? 'squeak' : toy === 'ball' ? 'boing' : 'boop'), toy === 'ball' ? 700 : 900);
      await this.wait(4800);
      clearInterval(sfx);
      if (!this.alive(tk)) return;
      this.momo.hold(null);
      this.emote(U.pick(['happy', 'laughing', 'excited']), { duration: 2200 });
    }

    setMusic(on) {
      this.music = on;
      this.markInteract();
      if (on) {
        if (this.sm.is('sleeping')) this.sm.send('WAKE');
        if (this.sm.is('game', 'dragging')) return;
        this.newBehavior();
        clearTimeout(this.emoteT);
        this.sm.send('ACTIVITY');
        this.momo.setEmotion('dancing');
        this.say('music_on');
      } else {
        if (this.momo.emotion === 'dancing') { this.sm.send('DONE'); this.momo.setEmotion('neutral'); this.say('music_off'); }
      }
    }

    /** Walk to a piece of furniture and use it. */
    async doActivity(id, o) {
      o = o || {};
      const a = ACTIVITY[id];
      if (!a || !this.env || this.sm.is('dragging', 'game')) return;
      if (!o.auto) this.markInteract();
      if (a.music) { this.env.toggleMusic(); return; }
      if (a.lamp) { this.env.toggleLamp(); this.emote('curious', { line: 'lamp', duration: 2200 }); return; }
      if (a.feed) { this.env.giveSnack(); return; }
      if (this.sm.is('sleeping')) { if (o.auto) return; this.sm.send('WAKE'); }
      const tk = this.newBehavior();
      clearTimeout(this.emoteT);
      if (a.sleep) return this.sleep(true);
      this.sm.send('ACTIVITY');
      this.momo.setEmotion('curious', { silent: true });
      const ok = await this.env.walkTo(this.env.spot(id));
      if (!ok || !this.alive(tk)) return;
      this.env.furnitureActive(id, true);
      this.momo.setEmotion(a.emotion, { silent: o.auto });
      if (a.hold) this.momo.hold(a.hold, 'R');
      if (a.say) this.say(U.pick(a.say));
      else if (!o.auto && a.line && Math.random() < 0.6) this.say(a.line);
      await this.wait(U.rand(a.time[0], a.time[1]) * (o.auto ? 0.7 : 1));
      this.env.furnitureActive(id, false);
      if (!this.alive(tk)) return;
      this.momo.hold(null);
      if (this.env.offFloor()) await this.env.walkTo({ x: this.env.spot(id).x + U.rand(-40, 40), y: this.env.floorY });
      if (!this.alive(tk)) return;
      this.sm.send('DONE');
    }

    /* ======================= idle life ======================= */
    tick() {
      if (!this.o.ambient || this.sm.is('game', 'dragging') || document.hidden) return;
      const now = Date.now();
      const idleFor = now - this.lastInteract;
      const night = U.timeOfDay() === 'night';
      if (this.music && this.sm.is('idle')) { this.momo.setEmotion('dancing', { silent: true }); this.sm.send('ACTIVITY'); return; }
      if (this.o.autoSleep && this.settings.autoSleep && !this.music && this.sm.is('idle', 'walking') && idleFor > (night ? 45000 : 95000)) {
        this.sleep(this.env && Math.random() < 0.6);
        return;
      }
      if (this.sm.is('idle') && now > this.nextIdle) {
        this.nextIdle = now + U.rand(6500, 13000);
        this.idleBehavior();
      }
      if (this.o.idleChatter && this.sm.is('idle', 'activity') && now > this.nextChat) {
        const ch = this.settings.chattiness;
        this.nextChat = now + (ch === 'chatty' ? U.rand(25000, 45000) : U.rand(55000, 95000));
        if (ch !== 'quiet') this.chatter();
      }
    }

    async idleBehavior() {
      const env = this.env, wander = env && this.settings.wander;
      const night = U.timeOfDay() === 'night';
      const pool = [['look', 3], ['stretch', 2], ['yawn', night ? 4 : 1], ['dance', 1.2], ['mischief', 1], ['bored', 0.6], ['snackJoke', 0.4], ['blink', 2]];
      if (wander) pool.push(['wander', 5], ['visit', 3.5]);
      if (wander && env.avatar) pool.push(['avatar', 1.6]);
      const b = U.weighted(pool);
      const tk = this.newBehavior();
      switch (b) {
        case 'wander': {
          this.sm.send('WALK');
          const ok = await env.walkTo({ x: env.randomX(), y: env.floorY });
          if (!ok || !this.alive(tk)) return;
          this.sm.send('ARRIVE');
          if (Math.random() < 0.4) this.emote('curious', { duration: 2200, mute: true });
          break;
        }
        case 'visit': {
          const spots = env.spots().filter(s => ['sofa', 'tv', 'books', 'plant', 'toybox', 'poster', 'lights'].indexOf(s.id) >= 0);
          if (spots.length) this.doActivity(U.pick(spots).id, { auto: true });
          break;
        }
        case 'avatar': {
          this.sm.send('WALK');
          const ok = await env.walkTo({ x: env.avatar.x + (env.avatar.x > 500 ? -90 : 90), y: env.floorY });
          if (!ok || !this.alive(tk)) return;
          this.sm.send('ARRIVE');
          env.faceAvatar && env.faceAvatar();
          this.emote('waving', { duration: 2000, mute: true });
          env.avatar.pose('wave', 1600);
          break;
        }
        case 'look': this.emote('curious', { duration: 2400, mute: true }); break;
        case 'stretch': this.emote('stretch', { mute: true }); break;
        case 'yawn': this.emote('sleepy', { duration: 2600 }); break;
        case 'dance': this.emote('dancing', { duration: 2600, mute: true }); break;
        case 'mischief': this.emote('mischievous', { duration: 2600, mute: true }); break;
        case 'bored': this.emote('bored', { duration: 4200, mute: true }); break;
        case 'snackJoke': this.emote('hungry', { duration: 2600, mute: true, line: 'idle_hungry' }); break;
        default: break;
      }
    }

    chatter() {
      const s = this.o.suggest && this.settings.suggestions ? this.o.suggest() : null;
      if (s && Math.random() < 0.5) {
        this.emote('curious', { duration: 2400, mute: true });
        this.say('nudge', { goal: s.title.toLowerCase(), min: s.minutes });
      } else {
        this.say('idle');
      }
    }

    /* ======================= context hooks ======================= */
    greet(lastVisit) {
      const last = lastVisit ? new Date(lastVisit) : null;
      const away = last ? (Date.now() - last.getTime()) / 86400000 : 0;
      const tod = U.timeOfDay();
      if (last && away > 2) { this.emote('excited', { line: 'greet_return', duration: 2600 }); return; }
      if (tod === 'morning') {
        // "I was totally not sleeping."
        this.momo.setEmotion('sleeping', { instant: true, silent: true });
        setTimeout(() => this.momo.setEmotion('shocked'), 1300);
        setTimeout(() => this.emote('waving', { line: 'greet_morning', duration: 2800 }), 1900);
        return;
      }
      this.emote(tod === 'night' ? 'sleepy' : 'waving', { line: 'greet_' + tod, duration: 2800 });
    }

    onGoal(kind, goal, extra) {
      this.markInteract();
      if (this.sm.is('sleeping')) this.wake(true);
      if (this.sm.is('dragging')) return;
      this.newBehavior();
      const ctx = { medication: !!goal.medication };
      if (goal.medication) {
        // Calm, neutral, no celebration and no pressure in either direction.
        if (kind === 'done') this.emote('happy', { context: ctx, line: 'med_done', duration: 2200, mute: true });
        else this.emote('neutral', { context: ctx, line: 'med_skip', duration: 2200 });
        return;
      }
      if (kind === 'done') {
        if (extra && extra.all) this.emote('celebrating', { line: 'goal_all', duration: 5200 });
        else this.emote(U.pick(['celebrating', 'excited', 'celebrating']), { line: 'goal_done', duration: 4000 });
      } else if (kind === 'missed') this.emote('determined', { line: 'goal_missed', duration: 3200 });
      else if (kind === 'later') this.emote(U.pick(['curious', 'mischievous']), { line: 'procrastinate', duration: 3200 });
      else if (kind === 'timer') this.emote('determined', { line: 'timer_start', duration: 0 });
    }

    onReward(kind) {
      this.markInteract();
      if (this.sm.is('sleeping')) this.wake(true);
      this.newBehavior();
      if (kind === 'food') this.emote('excited', { line: 'reward', duration: 3200 });
      else this.emote('happy', { line: 'reward_generic', duration: 2800 });
    }

    onOutfit(tryOn) {
      this.markInteract();
      if (this.sm.is('sleeping')) this.wake(true);
      this.emote(tryOn ? U.pick(['curious', 'smug', 'happy']) : 'proud', { line: tryOn ? (Math.random() < 0.5 ? 'outfit_try' : null) : 'outfit', duration: 2600 });
    }

    /** Free-text chat. Returns MOMO's reply. */
    chat(text) {
      this.markInteract();
      if (this.sm.is('sleeping')) this.sm.send('WAKE');
      if (!this.sm.is('dragging')) this.newBehavior();
      const intent = M.Dialogue.classify(text);
      const map = {
        crisis: null,
        med: ['neutral', 'med_chat'], struggle: ['supportive', 'struggle'], motivation: ['determined', 'motivation'],
        tired: ['sleepy', 'tired'], joke: ['laughing', 'joke'], bored: ['excited', 'bored'], food: ['hungry', 'food'],
        music: ['dancing', 'music_on'], thanks: ['affectionate', 'thanks'], mean: ['dramatic', 'mean'],
        compliment: ['embarrassed', 'compliment'], who: ['proud', 'who'], hello: ['waving', 'hello'], fallback: ['curious', 'fallback']
      };
      if (intent === 'crisis') {
        this.emote('supportive', { duration: 6000, mute: true });
        return this.say('I\'m really glad you told me. I\'m a tiny cartoon, so please reach out to someone who can help right now: a person you trust or a crisis line. In India, Tele-MANAS is free and open 24x7 on 14416. If you\'re in immediate danger, call 112.', null, { duration: 12000, soft: true });
      }
      if (intent === 'next') {
        const s = this.o.suggest && this.o.suggest();
        if (s) { this.emote('curious', { duration: 2600 }); return this.say('nudge', { goal: s.title.toLowerCase(), min: s.minutes }); }
        this.emote('celebrating', { duration: 3000 });
        return this.say('Everything\'s done today! Next step: rest and feel smug.');
      }
      const [emo, cat] = map[intent];
      this.emote(emo, { context: { medication: intent === 'med' }, duration: intent === 'music' ? 3000 : 3400, mute: intent === 'struggle' });
      return this.say(cat, null, { soft: intent === 'struggle' || intent === 'med' });
    }

    enterGame() { this.newBehavior(); clearTimeout(this.emoteT); if (this.sm.is('sleeping')) this.sm.send('WAKE'); this.sm.send('GAME'); this.momo.setEmotion('neutral', { silent: true }); }
    exitGame() { clearTimeout(this.emoteT); this.sm.send('EXIT'); }

    setAmbient(on) { this.o.ambient = on; if (on) this.markInteract(); }
  }

  M.MomoBrain = MomoBrain;
  M.ACTIVITIES = ACTIVITY;
})(window.Momentum = window.Momentum || {});
