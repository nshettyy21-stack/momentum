/* Tiny synthesized sound kit (WebAudio, no files). Optional: respects settings.sound. */
(function (M) {
  'use strict';
  let ctx = null, master = null;

  // Browsers only allow audio after a user gesture, so nothing is created before one.
  let unlocked = false;
  ['pointerdown', 'keydown', 'touchstart'].forEach(t => window.addEventListener(t, () => { unlocked = true; }, { capture: true, passive: true }));

  function ensure() {
    if (!M.Store.state.settings.sound || !unlocked) return null;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      master.gain.value = M.Store.state.settings.volume * 0.5;
      return ctx;
    } catch (e) { return null; }
  }

  function tone(freq, dur, opt) {
    const c = ensure(); if (!c) return;
    const o = Object.assign({ type: 'sine', vol: 0.35, slide: null, delay: 0, attack: 0.008 }, opt);
    const t0 = c.currentTime + o.delay;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type;
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol, t0 + o.attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, opt) {
    const c = ensure(); if (!c) return;
    const o = Object.assign({ vol: 0.2, delay: 0, freq: 1200 }, opt);
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = o.freq;
    const g = c.createGain(); g.gain.value = o.vol;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(c.currentTime + o.delay);
  }

  const P = {
    boop()    { tone(520, .12, { type: 'sine', slide: 780, vol: .3 }); },
    boop2()   { tone(660, .1, { slide: 990, vol: .28 }); tone(880, .1, { slide: 1200, delay: .07, vol: .2 }); },
    squish()  { tone(240, .18, { type: 'triangle', slide: 120, vol: .35 }); },
    boing()   { tone(180, .35, { type: 'triangle', slide: 520, vol: .3 }); },
    pop()     { tone(900, .06, { type: 'square', slide: 1500, vol: .12 }); },
    giggle()  { [0, .08, .16, .24, .32].forEach((d, i) => tone(700 + i * 60 + Math.random() * 80, .07, { delay: d, slide: 950 + i * 40, vol: .2 })); },
    huff()    { noise(.25, { freq: 500, vol: .25 }); tone(150, .2, { type: 'sawtooth', slide: 90, vol: .08 }); },
    grr()     { tone(110, .4, { type: 'sawtooth', slide: 85, vol: .09 }); },
    gasp()    { tone(400, .22, { slide: 1100, vol: .25 }); },
    yawn()    { tone(500, .9, { type: 'triangle', slide: 220, vol: .18, attack: .2 }); },
    snore()   { noise(.6, { freq: 300, vol: .12 }); },
    chomp()   { noise(.07, { freq: 2200, vol: .3 }); tone(300, .06, { type: 'square', vol: .05 }); },
    squeak()  { tone(1300, .14, { type: 'square', slide: 1800, vol: .08 }); },
    whoosh()  { noise(.3, { freq: 900, vol: .18 }); },
    ding()    { tone(1046, .5, { vol: .25 }); tone(1568, .6, { delay: .05, vol: .12 }); },
    coin()    { tone(988, .08, { type: 'square', vol: .1 }); tone(1319, .25, { type: 'square', delay: .08, vol: .1 }); },
    sad()     { tone(440, .25, { type: 'triangle', slide: 330, vol: .2 }); tone(330, .4, { type: 'triangle', delay: .22, slide: 260, vol: .18 }); },
    yay()     { [523, 659, 784, 1046].forEach((f, i) => tone(f, .18, { type: 'triangle', delay: i * .08, vol: .25 })); },
    dizzy()   { [0, .1, .2, .3].forEach((d, i) => tone(700 - i * 90, .12, { delay: d, slide: 500 - i * 70, vol: .15 })); },
    sparkle() { [1568, 2093, 2637].forEach((f, i) => tone(f, .15, { delay: i * .05, vol: .08 })); },
    clap()    { noise(.08, { freq: 1800, vol: .4 }); noise(.08, { freq: 1500, vol: .3, delay: .03 }); },
    shutter() { noise(.05, { freq: 3000, vol: .35 }); noise(.08, { freq: 1800, vol: .25, delay: .06 }); },
    tick()    { tone(1200, .03, { type: 'square', vol: .06 }); },
    wrong()   { tone(220, .18, { type: 'square', vol: .07 }); tone(180, .22, { type: 'square', delay: .14, vol: .07 }); },
    note(i)   { const s = [523, 587, 659, 784, 880, 1046]; tone(s[(i || 0) % s.length], .22, { type: 'triangle', vol: .25 }); },
    /* soft interface sounds (used by sfx.js) */
    tap()     { tone(880, .045, { type: 'sine', slide: 1320, vol: .07 }); },
    soft()    { tone(620, .04, { type: 'sine', slide: 760, vol: .05 }); },
    swish()   { noise(.12, { freq: 2600, vol: .07 }); tone(700, .09, { type: 'sine', slide: 1050, vol: .05 }); },
    toggleOn()  { tone(660, .06, { type: 'sine', vol: .08 }); tone(990, .08, { type: 'sine', delay: .05, vol: .08 }); },
    toggleOff() { tone(880, .06, { type: 'sine', vol: .07 }); tone(587, .09, { type: 'sine', delay: .05, vol: .07 }); },
    sheetUp()   { tone(392, .14, { type: 'sine', slide: 784, vol: .07 }); noise(.1, { freq: 1600, vol: .04 }); },
    sheetDown() { tone(700, .12, { type: 'sine', slide: 350, vol: .06 }); },
    scratch() { noise(.05, { freq: 3500 + Math.random() * 1500, vol: .09 }); },
    notify()  { tone(1175, .09, { vol: .08 }); tone(1568, .14, { delay: .07, vol: .07 }); },
    check()   { tone(784, .07, { type: 'triangle', vol: .14 }); tone(1175, .12, { type: 'triangle', delay: .06, vol: .14 }); },
    bell()    { [1568, 2093].forEach((f, i) => tone(f, .5, { delay: i * .03, vol: .07 })); tone(3136, .3, { delay: .02, vol: .03 }); },
    jingle()  { [0, .07, .14, .3, .37, .44].forEach((d, i) => { tone(i % 3 === 2 ? 2349 : 2093, .25, { delay: d, vol: .06 }); noise(.04, { freq: 7000, delay: d, vol: .05 }); }); [659, 659, 659, 0, 659, 659, 659].forEach((f, i) => f && tone(f, .18, { type: 'triangle', delay: .55 + i * .13, vol: .14 })); }
  };

  /* ---------------- room music: a tiny looping chiptune ---------------- */
  let musicTimer = null, step = 0;
  const MEL = [659, 0, 784, 659, 523, 0, 587, 659, 784, 0, 880, 784, 659, 0, 587, 523];
  const BASS = [131, 131, 165, 165, 147, 147, 196, 196];
  function musicTick() {
    if (!ensure()) return;
    const m = MEL[step % MEL.length];
    if (m) tone(m, .16, { type: 'square', vol: .045 });
    if (step % 2 === 0) tone(BASS[(step / 2) % BASS.length], .28, { type: 'triangle', vol: .12 });
    if (step % 4 === 2) noise(.04, { freq: 6000, vol: .05 });
    step++;
  }

  M.Sound = {
    play(name, arg) { try { if (P[name]) P[name](arg); } catch (e) { /* ignore */ } },
    unlock() { ensure(); },
    startMusic() { if (musicTimer) return; step = 0; musicTimer = setInterval(musicTick, 190); },
    stopMusic() { clearInterval(musicTimer); musicTimer = null; },
    get musicOn() { return !!musicTimer; }
  };
})(window.Momentum = window.Momentum || {});
