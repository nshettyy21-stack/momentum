/* MOMO emotion library.
   Each emotion is data: face params + pose params (both lerped by the character),
   CSS loop names for body/arms/legs/sprout, attached props, particle emitters,
   timed sequences, and random variants so repeated reactions don't look identical.

   Arm angle convention: degrees, positive = outward/up, negative = inward/across.
   len scales arm length (MOMO is jelly; arms stretch). */
(function (M) {
  'use strict';

  M.NEUTRAL_FACE = {
    open: 1, wide: 1, pupil: 1, lidTop: 0.06, lidBottom: 0, lidAngle: 0,
    happyEye: 0, spiralEye: 0, heartEye: 0, starEye: 0,
    browY: 0, browAngle: 0, browCurve: 0.5, browSkew: 0, browOp: 1,
    mW: 11, mOpen: 0, mCurve: 0.65, mRound: 0, mTilt: 0, teeth: 0, tongue: 0,
    blush: 0.62, blushLines: 0, puff: 0, tears: 0, sweat: 0, drool: 0, sproutRot: 0
  };
  M.NEUTRAL_POSE = { rot: 0, dx: 0, dy: 0, armL: 20, armR: 20, lenL: 1, lenR: 1, legL: 0, legR: 0, shadow: 1 };

  const SIT = { dy: 12, legL: 76, legR: 76 };
  const CROSSED = { armL: -75, armR: -75, lenL: 1.5, lenR: 1.5 };
  const LIE_RIGHT = { rot: 88, dx: -88, dy: -66, shadow: 1.5 };
  const LIE_LEFT = { rot: -86, dx: 88, dy: -64, shadow: 1.5 };

  const E = {
    neutral: {
      label: 'Chill', face: {}, pose: {}, anim: 'breathe', duration: 0
    },

    /* ======================= the 20 core moods ======================= */
    happy: {
      label: 'Happy',
      face: { mW: 17, mOpen: 0.45, mCurve: 1, lidBottom: 0.28, blush: 0.7, tongue: 0.6, browY: -3 },
      pose: { armL: 48, armR: 48 },
      anim: 'bounce', sprout: 'perk', fx: { type: 'sparkle', every: 900 }, sound: 'boop2',
      variants: [{}, { face: { happyEye: 1 } }, { pose: { armR: 160 }, armR: 'wave' }]
    },
    excited: {
      label: 'Excited',
      face: { starEye: 1, mW: 21, mOpen: 0.95, mCurve: 1, tongue: 1, browY: -9, blush: 0.8 },
      pose: { armL: 165, armR: 165 },
      anim: 'hop-fast', armL: 'cheer', armR: 'cheer', sprout: 'perk',
      fx: { type: 'star', every: 380, burst: 6 }, sound: 'yay'
    },
    angry: {
      label: 'Angry',
      face: { lidTop: 0.36, lidAngle: 24, browAngle: 30, browY: 7, browCurve: 0, mW: 11, mOpen: 0.18, mCurve: -0.75, puff: 1, blush: 0.95 },
      pose: { armL: 8, armR: 8, lenL: 0.9, lenR: 0.9 },
      anim: 'stomp', legs: 'stomp', props: ['vein'], fx: { type: 'grr', every: 1100 }, sound: 'grr'
    },
    annoyed: {
      label: 'Annoyed',
      face: { lidTop: 0.48, browAngle: 8, browY: 4, browCurve: 0.1, mW: 9, mOpen: 0, mCurve: -0.25, mTilt: 0.55, blush: 0.3 },
      pose: Object.assign({}, CROSSED),
      anim: 'breathe', legs: 'tap', sound: 'huff',
      seq: [
        { t: 150, look: { x: -0.8, y: -1 } },
        { t: 450, look: { x: 0, y: -1.1 } },
        { t: 750, look: { x: 0.8, y: -1 } },
        { t: 1100, look: { x: 0, y: 0.1 } }
      ]
    },
    pissed: {
      label: 'Pissed off',
      face: { lidTop: 0.4, lidAngle: 32, browAngle: 40, browY: 9, browCurve: -0.2, mW: 15, mOpen: 0.34, mCurve: -0.55, teeth: 1, puff: 0.85, blush: 1 },
      pose: { armL: 4, armR: 4, lenL: 0.85, lenR: 0.85 },
      anim: 'rage', legs: 'stomp', props: ['vein'], fx: { type: 'steam', every: 260 }, sound: 'grr'
    },
    sulking: {
      label: 'Sulking',
      face: { lidTop: 0.38, lidAngle: -12, browAngle: -16, browY: 2, mW: 8, mOpen: 0.05, mCurve: -0.7, puff: 0.55, blush: 0.6 },
      pose: Object.assign({}, SIT, CROSSED),
      look: { x: -0.7, y: 0.3 }, anim: 'sulk', props: ['cloud'], sprout: 'still', sound: 'sad',
      faceSprout: -24
    },
    shocked: {
      label: 'Shocked',
      face: { wide: 1.28, pupil: 0.55, lidTop: 0, browY: -13, mW: 8, mOpen: 1, mRound: 1, mCurve: 0, sweat: 1, blush: 0.2 },
      pose: { armL: 125, armR: 125, lenL: 1.1, lenR: 1.1 },
      anim: 'shock', sprout: 'perk', fx: { type: 'exclaim', burst: 1 }, sound: 'gasp'
    },
    confused: {
      label: 'Confused',
      face: { browSkew: 1, browAngle: -4, mW: 8, mOpen: 0.08, mCurve: -0.1, mTilt: 0.7, pupil: 0.9 },
      pose: { rot: -11, armR: 155, lenR: 1.0 },
      look: { x: 0.5, y: -0.7 }, armR: 'scratch', anim: 'breathe', fx: { type: 'question', every: 900, burst: 1 }, sound: 'boop'
    },
    sleepy: {
      label: 'Sleepy',
      face: { lidTop: 0.62, browY: 3, browAngle: -6, mW: 8, mCurve: 0.2, blush: 0.55 },
      pose: { armL: 14, armR: 14 },
      anim: 'sway', sprout: 'still', faceSprout: -18, fx: { type: 'z', every: 1400 },
      seq: [
        { t: 0, face: { mOpen: 1, mRound: 0.85, mW: 12, lidTop: 0.85 }, pose: { armL: 168, armR: 168, lenL: 1.15, lenR: 1.15 }, sound: 'yawn' },
        { t: 1500, face: { mOpen: 0, mRound: 0, lidTop: 0.66 }, pose: { armL: 14, armR: 14, lenL: 1, lenR: 1 } }
      ]
    },
    embarrassed: {
      label: 'Embarrassed',
      face: { blush: 1, blushLines: 1, lidBottom: 0.3, mW: 7, mOpen: 0.12, mCurve: 0.3, mTilt: -0.3, sweat: 0.9, browAngle: -10 },
      pose: { armL: -150, armR: -150, lenL: 1.2, lenR: 1.2, rot: -4 },
      look: { x: 0.8, y: 0.7 }, anim: 'shiver', sound: 'squeak',
      variants: [{}, { pose: { armL: 20, armR: -150, lenL: 1, lenR: 1.2 } }]
    },
    proud: {
      label: 'Proud',
      face: { lidTop: 0.3, lidBottom: 0.18, browY: -5, mW: 16, mOpen: 0.15, mCurve: 1, mTilt: 0.3, blush: 0.5 },
      pose: { armL: 30, armR: 30, lenL: 0.8, lenR: 0.8 },
      anim: 'proud', props: ['cape'], sprout: 'perk', fx: { type: 'sparkle', every: 700 }, sound: 'ding'
    },
    mischievous: {
      label: 'Mischievous',
      face: { lidTop: 0.44, lidBottom: 0.24, lidAngle: 12, browSkew: 0.7, browAngle: 10, mW: 14, mOpen: 0.08, mCurve: 0.95, mTilt: 0.95, blush: 0.5 },
      pose: { armL: -62, armR: -62, lenL: 1.25, lenR: 1.25 },
      look: { x: -0.75, y: 0.1 }, armL: 'rub', armR: 'rub', anim: 'tiptoe', sound: 'giggle',
      seq: [{ t: 900, look: { x: 0.75, y: 0.1 } }, { t: 1800, look: { x: -0.4, y: 0 } }]
    },
    laughing: {
      label: 'Laughing',
      face: { happyEye: 1, mW: 21, mOpen: 1, mCurve: 1, tongue: 1, tears: 1, blush: 0.9, browY: -6 },
      pose: { armL: -70, armR: -70, lenL: 1.05, lenR: 1.05 },
      anim: 'roll', legs: 'kick', fx: { type: 'ha', every: 500 }, sound: 'giggle'
    },
    curious: {
      label: 'Curious',
      face: { wide: 1.1, pupil: 1.12, browY: -7, mW: 6, mOpen: 0.32, mRound: 1, mCurve: 0.1 },
      pose: { rot: 7, dy: -4, armR: -110, lenR: 1.15 },
      anim: 'tiptoe', sprout: 'perk', sound: 'boop',
      seq: [
        { t: 0, look: { x: -1, y: -0.2 } },
        { t: 800, look: { x: 1, y: -0.3 }, pose: { rot: -7 } },
        { t: 1700, look: { x: 0.2, y: 0.2 }, pose: { rot: 4 } }
      ]
    },
    bored: {
      label: 'Bored',
      face: { lidTop: 0.55, mW: 10, mCurve: -0.15, browAngle: -5, blush: 0.3 },
      pose: Object.assign({ armL: 160, armR: 10, lenL: 0.9 }, LIE_RIGHT),
      look: { x: -0.2, y: 0.5 }, anim: 'breathe', legs: 'swing', sprout: 'still', faceSprout: -10,
      fx: { type: 'sigh', every: 2600 }, sound: 'huff', duration: 5000
    },
    celebrating: {
      label: 'Celebrating',
      face: { happyEye: 1, mW: 21, mOpen: 0.85, mCurve: 1, tongue: 1, blush: 0.9, browY: -8 },
      pose: { armL: 160, armR: 160 },
      anim: 'dance', armL: 'cheer', armR: 'cheer', legs: 'dance', sprout: 'perk',
      fx: { type: 'confetti', every: 520, burst: 26 }, sound: 'yay', duration: 4200
    },
    affectionate: {
      label: 'Affectionate',
      face: { lidBottom: 0.38, lidTop: 0.12, blush: 1, mW: 12, mOpen: 0.18, mCurve: 1, browAngle: -8 },
      pose: { armL: -78, armR: -78, lenL: 1.35, lenR: 1.35 },
      anim: 'sway', armL: 'squeeze', armR: 'squeeze', fx: { type: 'heart', every: 450 }, sound: 'boop2',
      variants: [{}, { face: { heartEye: 1, lidBottom: 0 } }, { pose: { armL: 100, armR: 100, lenL: 1, lenR: 1 } }]
    },
    hungry: {
      label: 'Hungry',
      face: { mOpen: 0.3, mW: 10, mCurve: 0.3, drool: 1, browAngle: -12, wide: 1.05, pupil: 1.15 },
      pose: { armL: -70, armR: -70, lenL: 1.05, lenR: 1.05 },
      look: { x: 0.45, y: -0.5 }, anim: 'rumble', fx: { type: 'grumble', every: 1600 }, sound: 'grr'
    },
    determined: {
      label: 'Determined',
      face: { lidTop: 0.22, lidAngle: 14, browAngle: 20, browY: 4, browCurve: 0.2, mW: 14, mOpen: 0.2, mCurve: 0.45, teeth: 0.7 },
      pose: { armL: 18, armR: 160 },
      anim: 'hop', armR: 'pump', props: ['headband'], sprout: 'perk', fx: { type: 'spark', every: 650 }, sound: 'boing'
    },
    dramatic: {
      label: 'Dramatic',
      face: { lidTop: 0.6, browAngle: -26, mW: 10, mOpen: 0.42, mRound: 0.5, mCurve: -0.5, blush: 0.6 },
      pose: { armL: 30, armR: -160, lenR: 1.3 },
      anim: 'wobble', sound: 'sad', duration: 4200,
      seq: [
        { t: 1000, face: { lidTop: 1, mOpen: 0.3, mCurve: -0.3 }, pose: Object.assign({ armL: 150, armR: 160, lenR: 1 }, LIE_LEFT), anim: 'breathe', armL: 'flop', sound: 'squish' },
        { t: 2800, face: { lidTop: 0.7 }, look: { x: 0.7, y: 0 } },
        { t: 3300, face: { lidTop: 1 } }
      ]
    },

    /* ======================= interaction states ======================= */
    waving: {
      label: 'Waving',
      face: { mW: 15, mOpen: 0.3, mCurve: 1, lidBottom: 0.22, blush: 0.6 },
      pose: { armR: 165 }, armR: 'wave', anim: 'breathe', sprout: 'perk', sound: 'boop', duration: 2200
    },
    pet: {
      label: 'Blissful',
      face: { happyEye: 1, blush: 1, mW: 10, mOpen: 0.06, mCurve: 1, browY: -2, browAngle: -6 },
      pose: { armL: 10, armR: 10, lenL: 0.9, lenR: 0.9 },
      anim: 'melt', fx: { type: 'heart', every: 700 }, sprout: 'perk', sound: 'boop2', duration: 2600
    },
    dizzy: {
      label: 'Dizzy',
      face: { spiralEye: 1, mOpen: 0.35, mW: 11, mCurve: -0.2, mTilt: -0.6, tongue: 0.6, browAngle: -10, blush: 0.5 },
      pose: { armL: 60, armR: 50 },
      anim: 'dizzy', props: ['orbit'], sound: 'dizzy', duration: 3200
    },
    sleeping: {
      label: 'Sleeping',
      face: { lidTop: 1, mW: 5, mOpen: 0.18, mRound: 1, mCurve: 0, blush: 0.6, browY: 2 },
      pose: Object.assign({ armL: -40, armR: -40, lenL: 1.1, lenR: 1.1 }, SIT),
      anim: 'sleep', sprout: 'still', faceSprout: -22, props: ['zbubble'], fx: { type: 'z', every: 1500 }, duration: 0
    },
    grumpy: {
      label: 'Grumpy',
      face: { lidTop: 0.55, lidAngle: 12, browAngle: 16, browY: 3, mW: 10, mOpen: 0.05, mCurve: -0.5, mTilt: -0.3, puff: 0.45, blush: 0.6 },
      pose: { armL: 12, armR: 12 },
      anim: 'grump', faceSprout: -16, sound: 'huff', duration: 3000
    },
    dangling: {
      label: 'Whoa',
      face: { wide: 1.2, pupil: 0.7, mW: 8, mOpen: 0.6, mRound: 0.8, mCurve: 0.2, browY: -10, sweat: 0.6 },
      pose: { armL: 150, armR: 150 },
      anim: 'dangle', armL: 'flail', armR: 'flail', legs: 'kick', sprout: 'perk', duration: 0
    },
    eating: {
      label: 'Eating',
      face: { lidBottom: 0.32, mW: 10, mCurve: 0.8, puff: 0.5, blush: 0.75 },
      pose: { armR: -110, lenR: 1.3, armL: 25 },
      anim: 'chew', armR: 'feed', fx: { type: 'crumb', every: 420 }, chew: true, duration: 2800
    },
    playing: {
      label: 'Playing',
      face: { mW: 15, mOpen: 0.4, mCurve: 1, lidBottom: 0.2, blush: 0.7, tongue: 0.5 },
      pose: { armR: 95, lenR: 1, armL: 40 },
      anim: 'bounce', look: { x: 0.4, y: -0.8 }, sprout: 'perk', duration: 4000
    },
    dancing: {
      label: 'Dancing',
      face: { happyEye: 0.7, mW: 16, mOpen: 0.5, mCurve: 1, blush: 0.75 },
      pose: { armL: 120, armR: 120 },
      anim: 'dance', armL: 'dance', armR: 'dance', legs: 'dance', sprout: 'perk', fx: { type: 'note', every: 600 }, duration: 0
    },
    reading: {
      label: 'Reading',
      face: { lidTop: 0.25, mW: 6, mOpen: 0.15, mRound: 0.6, mCurve: 0.2, browY: -2 },
      pose: Object.assign({ armL: -60, armR: -60, lenL: 1.2, lenR: 1.2 }, SIT),
      look: { x: 0, y: 0.75 }, anim: 'breathe', duration: 0
    },
    watching: {
      label: 'Watching TV',
      face: { wide: 1.05, mW: 7, mOpen: 0.25, mRound: 0.6, mCurve: 0.3 },
      pose: Object.assign({ armL: -40, armR: -40 }, SIT),
      look: { x: -1, y: -0.35 }, anim: 'breathe', duration: 0,
      seq: [{ t: 2600, face: { happyEye: 1, mOpen: 0.7, mCurve: 1, mRound: 0 }, fx: 'ha' }, { t: 3600, face: { happyEye: 0, mOpen: 0.25, mRound: 0.6 } }]
    },
    watering: {
      label: 'Gardening',
      face: { lidBottom: 0.2, mW: 12, mOpen: 0.12, mCurve: 0.9 },
      pose: { armR: 95, lenR: 1.1, rot: 6 },
      look: { x: 1, y: 0.3 }, armR: 'water', anim: 'breathe', duration: 0
    },
    relaxing: {
      label: 'Relaxing',
      face: { lidTop: 0.4, lidBottom: 0.2, mW: 11, mCurve: 0.9, blush: 0.6 },
      pose: Object.assign({ armL: 70, armR: 70, lenL: 0.9, lenR: 0.9 }, SIT),
      anim: 'breathe', legs: 'swing', duration: 0
    },
    supportive: {
      label: 'Supportive',
      face: { lidBottom: 0.15, browAngle: -14, browY: -2, mW: 10, mOpen: 0.05, mCurve: 0.55, blush: 0.65 },
      pose: { armL: 100, armR: 100, lenL: 1.05, lenR: 1.05 },
      anim: 'sway', fx: { type: 'heart', every: 1400 }, duration: 4200
    },
    smug: {
      label: 'Smug',
      face: { lidTop: 0.5, lidBottom: 0.1, browSkew: -0.8, mW: 13, mCurve: 0.85, mTilt: -0.9, blush: 0.4 },
      pose: Object.assign({}, CROSSED),
      anim: 'proud', look: { x: 0.5, y: -0.3 }, duration: 2600
    },
    stretch: {
      label: 'Stretching',
      face: { lidTop: 0.7, mW: 9, mOpen: 0.35, mRound: 0.6, mCurve: 0.3 },
      pose: { armL: 175, armR: 175, lenL: 1.35, lenR: 1.35, dy: -6 },
      anim: 'jelly', sound: 'yawn', duration: 1800,
      seq: [{ t: 1100, face: { lidTop: 0.06, mOpen: 0, mRound: 0, mCurve: 0.9 }, pose: { armL: 20, armR: 20, lenL: 1, lenR: 1, dy: 0 } }]
    }
  };

  // The 20 headline moods, in display order (Mood Theatre + QA).
  M.CORE_MOODS = ['happy', 'excited', 'angry', 'annoyed', 'pissed', 'sulking', 'shocked', 'confused', 'sleepy', 'embarrassed',
    'proud', 'mischievous', 'laughing', 'curious', 'bored', 'celebrating', 'affectionate', 'hungry', 'determined', 'dramatic'];
  M.EXTRA_MOODS = ['waving', 'pet', 'dizzy', 'sleeping', 'grumpy', 'dangling', 'eating', 'dancing', 'supportive', 'smug', 'stretch'];

  M.Emotions = E;
})(window.Momentum = window.Momentum || {});
