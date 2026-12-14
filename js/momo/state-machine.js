/* A small explicit finite-state machine for MOMO's behaviour.
   Emotions are the *look*; states are what MOMO is *doing*. Only transitions in the table
   are legal, which keeps interruptions predictable (you can't start a snack mid-drag). */
(function (M) {
  'use strict';

  const TABLE = {
    idle:     { EMOTE: 'emote', SLEEP: 'sleeping', GRAB: 'dragging', ACTIVITY: 'activity', GAME: 'game', WALK: 'walking' },
    walking:  { ARRIVE: 'idle', EMOTE: 'emote', GRAB: 'dragging', SLEEP: 'sleeping', ACTIVITY: 'activity', GAME: 'game', WALK: 'walking' },
    emote:    { DONE: 'idle', EMOTE: 'emote', GRAB: 'dragging', SLEEP: 'sleeping', ACTIVITY: 'activity', GAME: 'game', WALK: 'walking' },
    activity: { DONE: 'idle', EMOTE: 'emote', GRAB: 'dragging', ACTIVITY: 'activity', GAME: 'game', SLEEP: 'sleeping', WALK: 'walking' },
    sleeping: { WAKE: 'waking', GRAB: 'dragging', GAME: 'game', ACTIVITY: 'waking' },
    waking:   { DONE: 'idle', EMOTE: 'emote', GRAB: 'dragging', ACTIVITY: 'activity', GAME: 'game' },
    dragging: { DROP: 'emote' },
    game:     { EXIT: 'idle' }
  };

  class StateMachine {
    constructor(initial, hooks) {
      this.state = initial || 'idle';
      this.hooks = hooks || {};
      this.since = performance.now();
      this.history = [];
    }
    can(evt) { return !!(TABLE[this.state] && TABLE[this.state][evt]); }
    send(evt, payload) {
      const next = TABLE[this.state] && TABLE[this.state][evt];
      if (!next) return false;
      const prev = this.state;
      if (this.hooks.exit) this.hooks.exit(prev, evt, payload);
      this.state = next;
      this.since = performance.now();
      this.history.push({ from: prev, to: next, evt, at: Date.now() });
      if (this.history.length > 30) this.history.shift();
      if (this.hooks.enter) this.hooks.enter(next, evt, payload, prev);
      return true;
    }
    is(...states) { return states.indexOf(this.state) >= 0; }
    get elapsed() { return performance.now() - this.since; }
  }

  StateMachine.TABLE = TABLE;
  M.StateMachine = StateMachine;
})(window.Momentum = window.Momentum || {});
