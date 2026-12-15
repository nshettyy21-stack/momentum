/* MomoCharacter — the reusable, rigged, animated MOMO.
   Renders an SVG rig into any HTML element or SVG group. Face and pose are continuous
   parameters that are lerped every frame, so any emotion blends naturally into any other.
   Looping motion comes from CSS (see css/momo.css); particles come from emit(). */
(function (M) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const C = { line: '#3E7316', lid: '#B0E853', eye: '#1C2614', mouth: '#4B1D1A', tongue: '#FF7E8E', blush: '#FF7C9E', puff: '#ADE650' };
  const BODY = 'M100,28 C152,28 179,62 179,106 C179,136 169,153 160,163 C162,178 148,190 100,190 C52,190 38,178 40,163 C31,153 21,136 21,106 C21,62 48,28 100,28 Z';
  const VIEW = '-60 -70 320 300';
  let UID = 0;

  const lerp = (a, b, t) => a + (b - a) * t;

  function markup(id) {
    const eye = side => `
      <g data-r="eye${side}" transform="translate(${side === 'L' ? 70 : 130},98)">
        <g data-r="eyeWrap${side}">
          <ellipse data-r="white${side}" rx="18" ry="21" fill="#FFFFFF" stroke="${C.line}" stroke-width="2.5"/>
          <g clip-path="url(#${id}-clip${side})">
            <g data-r="pup${side}">
              <circle r="12.5" fill="${C.eye}"/>
              <circle r="8" fill="#2E3B22"/>
              <circle cx="-4.5" cy="-5.5" r="4.6" fill="#FFFFFF"/>
              <circle cx="4.5" cy="4.5" r="2.1" fill="#FFFFFF" opacity=".9"/>
            </g>
            <g data-r="lidT${side}"><rect x="-34" y="-80" width="68" height="60" fill="${C.lid}"/><line x1="-34" x2="34" y1="-20" y2="-20" stroke="${C.line}" stroke-width="3"/></g>
            <g data-r="lidB${side}"><rect x="-34" y="20" width="68" height="60" fill="${C.lid}"/></g>
          </g>
          <path data-r="lash${side}" d="M-16,1 Q0,10 16,1" fill="none" stroke="${C.eye}" stroke-width="4.5" stroke-linecap="round" opacity="0"/>
        </g>
        <path data-r="happy${side}" d="M-15,5 Q0,-15 15,5" fill="none" stroke="${C.eye}" stroke-width="5.5" stroke-linecap="round" opacity="0"/>
        <g data-r="spiral${side}" opacity="0"><g class="m-spin"><path d="M0,0 m-2,0 a2,2 0 1,1 4,0 a5,5 0 1,1 -9,0 a8,8 0 1,1 15,0 a11,11 0 1,1 -21,0 a14,14 0 1,1 27,0" fill="none" stroke="${C.eye}" stroke-width="3.2" stroke-linecap="round"/></g></g>
        <g data-r="heart${side}" opacity="0"><g class="m-pulse"><path d="M0,15 L-15,0 C-23,-9 -12,-21 0,-11 C12,-21 23,-9 15,0 Z" fill="#FF4D79" stroke="#C81E50" stroke-width="2.5"/><circle cx="-7" cy="-7" r="3" fill="#FFF" opacity=".7"/></g></g>
        <g data-r="star${side}" opacity="0"><g class="m-twinkle"><path d="M0,-18 L5,-6 18,-5 8,4 11,17 0,10 -11,17 -8,4 -18,-5 -5,-6 Z" fill="#FFD43B" stroke="#D99A00" stroke-width="2.5" stroke-linejoin="round"/></g></g>
      </g>`;

    const arm = side => `
      <g class="m-arm-${side.toLowerCase()}" transform="translate(${side === 'L' ? '40,136' : '160,136) scale(-1,1'})">
        <g data-r="arm${side}">
          <g class="m-arm-anim">
            <path d="M-7,0 A7,7 0 0 1 7,0 Q8.6,14 6.2,25 L-6.2,25 Q-8.6,14 -7,0 Z" fill="url(#${id}-g)" stroke="${C.line}" stroke-width="3" stroke-linejoin="round"/>
            <circle cx="0" cy="29" r="8.8" fill="#A4E04A" stroke="${C.line}" stroke-width="3"/>
            <g data-r="slotArm${side}"></g>
            <g data-r="hand${side}" transform="translate(0,31)"></g>
          </g>
        </g>
      </g>`;

    const leg = side => `
      <g class="m-leg-${side.toLowerCase()}" transform="translate(${side === 'L' ? '82,176' : '118,176) scale(-1,1'})">
        <g data-r="leg${side}">
          <g class="m-leg-anim">
            <path d="M-10,0 L-10,16 Q-10,27 0,27 Q10,27 10,16 L10,0 Z" fill="url(#${id}-g)" stroke="${C.line}" stroke-width="3"/>
            <ellipse cx="-3" cy="25" rx="13.5" ry="7.5" fill="#94D23E" stroke="${C.line}" stroke-width="3"/>
            <g data-r="slotFeet${side}"></g>
          </g>
        </g>
      </g>`;

    return `
    <defs>
      <radialGradient id="${id}-g" cx="36%" cy="26%" r="82%">
        <stop offset="0" stop-color="#E6FCA6"/><stop offset=".42" stop-color="#B2EA55"/><stop offset="1" stop-color="#7AB928"/>
      </radialGradient>
      <clipPath id="${id}-body"><path d="${BODY}"/></clipPath>
      <clipPath id="${id}-clipL"><ellipse data-r="clipL" rx="18" ry="21"/></clipPath>
      <clipPath id="${id}-clipR"><ellipse data-r="clipR" rx="18" ry="21"/></clipPath>
      <clipPath id="${id}-mclip"><path data-r="mclip" d="M90,136 L110,136 Z"/></clipPath>
    </defs>
    <ellipse data-r="shadow" cx="100" cy="207" rx="60" ry="9" fill="#1A2A0A" opacity=".18"/>
    <g data-r="pose">
      <g class="m-anim">
        <g data-r="squash">
          <g data-r="slotBack"></g>
          <g data-r="propCape" class="m-prop" style="opacity:0">
            <path d="M44,128 C14,160 -2,196 4,216 C40,206 70,214 100,208 C130,214 160,206 196,216 C202,196 186,160 156,128 Z" fill="#7C5CFF" stroke="${C.line}" stroke-width="3"/>
            <path d="M100,180 l5,10 11,1 -8,8 2,11 -10,-6 -10,6 2,-11 -8,-8 11,-1 Z" fill="#FFD43B" opacity=".0"/>
          </g>
          ${leg('L')}${leg('R')}
          <g data-r="puffs">
            <circle data-r="puffL" cx="27" cy="126" r="0" fill="${C.puff}" stroke="${C.line}" stroke-width="3"/>
            <circle data-r="puffR" cx="173" cy="126" r="0" fill="${C.puff}" stroke="${C.line}" stroke-width="3"/>
          </g>
          <path d="${BODY}" fill="url(#${id}-g)" stroke="${C.line}" stroke-width="3.5" stroke-linejoin="round"/>
          <ellipse cx="100" cy="160" rx="46" ry="24" fill="#EAFDB8" opacity=".5"/>
          <ellipse cx="64" cy="54" rx="21" ry="10" transform="rotate(-32 64 54)" fill="#FFFFFF" opacity=".5"/>
          <circle cx="91" cy="40" r="4.2" fill="#FFFFFF" opacity=".65"/>
          <g data-r="slotBody" clip-path="url(#${id}-body)"></g>
          <g data-r="sprout" transform="translate(100,30)">
            <g data-r="sproutRot"><g class="m-sprout-anim">
              <path d="M0,3 C-1,-6 1,-12 0,-19" fill="none" stroke="#4E8F1B" stroke-width="4" stroke-linecap="round"/>
              <path d="M0,-16 C-7,-27 -21,-27 -25,-20 C-19,-12 -7,-11 0,-16 Z" fill="#84CC2E" stroke="${C.line}" stroke-width="2.5" stroke-linejoin="round"/>
              <path d="M0,-19 C5,-31 21,-34 26,-27 C20,-17 7,-15 0,-19 Z" fill="#A6E04A" stroke="${C.line}" stroke-width="2.5" stroke-linejoin="round"/>
            </g></g>
          </g>
          <g data-r="face">
            <ellipse data-r="blushL" cx="50" cy="126" rx="13" ry="8" fill="${C.blush}" opacity=".4"/>
            <ellipse data-r="blushR" cx="150" cy="126" rx="13" ry="8" fill="${C.blush}" opacity=".4"/>
            <g data-r="blushLines" opacity="0" stroke="#E0557A" stroke-width="2.4" stroke-linecap="round">
              <path d="M42,130 L46,122 M49,131 L53,123 M56,132 L60,124"/><path d="M140,132 L144,124 M147,131 L151,123 M154,130 L158,122"/>
            </g>
            ${eye('L')}${eye('R')}
            <path data-r="browL" d="M-11,0 Q0,-3 11,0" fill="none" stroke="${C.eye}" stroke-width="4.8" stroke-linecap="round"/>
            <path data-r="browR" d="M-11,0 Q0,-3 11,0" fill="none" stroke="${C.eye}" stroke-width="4.8" stroke-linecap="round"/>
            <g data-r="mouthG">
              <path data-r="mouth" fill="${C.mouth}" stroke="${C.mouth}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
              <g clip-path="url(#${id}-mclip)">
                <ellipse data-r="tongue" cx="100" cy="150" rx="8" ry="6" fill="${C.tongue}"/>
                <rect data-r="teeth" x="80" y="128" width="40" height="7" fill="#FFFFFF" opacity="0"/>
              </g>
            </g>
            <g data-r="tears" opacity="0" fill="#7FD3FF">
              <path class="m-tear" d="M52,112 q-4,6 0,9 q4,-3 0,-9z"/><path class="m-tear b" d="M148,112 q-4,6 0,9 q4,-3 0,-9z"/>
            </g>
            <path data-r="sweat" d="M166,58 C160,68 158,74 164,77 C170,79 173,72 166,58 Z" fill="#9FDDFF" stroke="#5AA9D6" stroke-width="2" opacity="0"/>
            <g data-r="drool" opacity="0" transform="translate(111,141)"><g class="m-drip"><path d="M0,0 C-3,6 -3,11 0,12 C3,11 3,6 0,0 Z" fill="#BDE8FF" stroke="#7CC4EA" stroke-width="1.5"/></g></g>
          </g>
          <g data-r="slotNeck"></g><g data-r="slotFace"></g><g data-r="slotEyes"></g><g data-r="slotEars"></g><g data-r="slotHead"></g>
          <g data-r="propHeadband" class="m-prop" style="opacity:0">
            <path d="M30,66 Q100,40 170,66 L168,80 Q100,56 32,80 Z" fill="#E5484D" stroke="#A8242A" stroke-width="2.5"/>
            <path d="M166,70 C180,64 194,70 198,62 M166,74 C182,78 190,88 198,86" fill="none" stroke="#E5484D" stroke-width="6" stroke-linecap="round"/>
            <circle cx="100" cy="58" r="6" fill="#FFFFFF" stroke="#A8242A" stroke-width="2"/>
          </g>
          <g data-r="propVein" class="m-prop" style="opacity:0" transform="translate(150,44)">
            <g class="m-vein"><path d="M-9,-3 Q-3,-3 -3,-9 M3,-9 Q3,-3 9,-3 M9,3 Q3,3 3,9 M-3,9 Q-3,3 -9,3" fill="none" stroke="#E5484D" stroke-width="4" stroke-linecap="round"/></g>
          </g>
          ${arm('L')}${arm('R')}
          <g data-r="propCloud" class="m-prop" style="opacity:0">
            <g class="m-cloud">
              <path d="M62,-6 C56,-22 76,-30 86,-20 C92,-34 116,-32 118,-16 C132,-20 142,-6 132,2 L66,2 C56,2 54,-4 62,-6 Z" fill="#8C97A8" stroke="#5E6878" stroke-width="2.5"/>
              <g stroke="#7FB6FF" stroke-width="3" stroke-linecap="round"><path class="m-rain" d="M78,8 l-2,8"/><path class="m-rain b" d="M96,8 l-2,8"/><path class="m-rain" d="M114,8 l-2,8"/></g>
            </g>
          </g>
          <g data-r="propOrbit" class="m-prop" style="opacity:0"><g class="m-orbit">
            <path transform="translate(40,26)" d="M0,-8 L2.4,-2.4 8,0 2.4,2.4 0,8 -2.4,2.4 -8,0 -2.4,-2.4 Z" fill="#FFD43B" stroke="#D99A00" stroke-width="1.5"/>
            <path transform="translate(160,26)" d="M0,-8 L2.4,-2.4 8,0 2.4,2.4 0,8 -2.4,2.4 -8,0 -2.4,-2.4 Z" fill="#FFD43B" stroke="#D99A00" stroke-width="1.5"/>
            <path transform="translate(100,0) scale(.8)" d="M0,-8 L2.4,-2.4 8,0 2.4,2.4 0,8 -2.4,2.4 -8,0 -2.4,-2.4 Z" fill="#FFF3A6" stroke="#D99A00" stroke-width="1.5"/>
          </g></g>
          <g data-r="propBubble" class="m-prop" style="opacity:0" transform="translate(120,128)"><g class="m-bubble"><circle r="11" fill="#CFEFFF" fill-opacity=".55" stroke="#8ECFF0" stroke-width="2"/><circle cx="-4" cy="-4" r="3" fill="#FFFFFF" opacity=".9"/></g></g>
          <path data-r="hit" class="m-hit" d="${BODY}" fill="transparent" stroke="transparent" stroke-width="34" pointer-events="all"/>
        </g>
      </g>
      <g data-r="fx"></g>
    </g>`;
  }

  /* ---------- hand props (snacks, toys, tools) ---------- */
  const HAND = {
    cookie: `<g transform="translate(-2,-8)"><circle r="13" fill="#D9A15B" stroke="#8A5A2B" stroke-width="2.5"/><circle cx="-4" cy="-3" r="2.4" fill="#5A3417"/><circle cx="5" cy="2" r="2.4" fill="#5A3417"/><circle cx="-1" cy="6" r="2" fill="#5A3417"/></g>`,
    apple: `<g transform="translate(-2,-10)"><path d="M0,-8 C-14,-14 -18,4 -10,12 C-6,16 -2,14 0,12 C2,14 6,16 10,12 C18,4 14,-14 0,-8 Z" fill="#FF5A5F" stroke="#B3262B" stroke-width="2.5"/><path d="M0,-8 C0,-12 2,-15 4,-16" stroke="#6B4423" stroke-width="2.5" fill="none"/><path d="M2,-12 C8,-18 14,-14 12,-10 C8,-9 4,-10 2,-12Z" fill="#7FCB2A"/></g>`,
    donut: `<g transform="translate(-2,-8)"><circle r="14" fill="#E8B26A" stroke="#9A6A2E" stroke-width="2.5"/><circle r="12" fill="#FF8FC0"/><circle r="4.5" fill="#B2EA55" stroke="#9A6A2E" stroke-width="2"/><g stroke-width="2.4" stroke-linecap="round"><path d="M-7,-6 l3,1" stroke="#FFE27A"/><path d="M5,-8 l2,3" stroke="#5ED6B4"/><path d="M7,5 l-3,2" stroke="#7C5CFF"/><path d="M-8,5 l2,-2" stroke="#FFF"/></g></g>`,
    berries: `<g transform="translate(-2,-8)"><circle cx="-5" cy="2" r="7" fill="#5B5BD6" stroke="#2F2F8F" stroke-width="2"/><circle cx="6" cy="0" r="7" fill="#6E6EEA" stroke="#2F2F8F" stroke-width="2"/><circle cx="0" cy="-8" r="6.5" fill="#E8487A" stroke="#9E1F48" stroke-width="2"/></g>`,
    ball: `<g class="m-ball"><g transform="translate(0,-20)"><circle r="13" fill="#FF6B6B" stroke="#B83232" stroke-width="2.5"/><path d="M-13,0 Q0,-8 13,0 M-13,0 Q0,8 13,0" stroke="#FFE27A" stroke-width="3" fill="none"/></g></g>`,
    duck: `<g class="m-duck" transform="translate(-2,-14)"><path d="M-12,4 C-14,-6 -4,-8 0,-4 C0,-14 12,-14 12,-4 C12,0 10,2 8,3 C14,4 14,12 4,12 L-6,12 C-12,12 -14,8 -12,4 Z" fill="#FFD43B" stroke="#C99A00" stroke-width="2.5"/><path d="M12,-6 L19,-4 L12,-1 Z" fill="#FF8A3D"/><circle cx="6" cy="-7" r="1.8" fill="#1C2614"/></g>`,
    yoyo: `<g><path d="M0,0 L0,14" stroke="#555" stroke-width="1.5" class="m-yoyo"/><g class="m-yoyo"><g transform="translate(0,18)"><circle r="10" fill="#5ED6B4" stroke="#2E8F75" stroke-width="2.5"/><circle r="3" fill="#2E8F75"/></g></g></g>`,
    book: `<g transform="translate(-4,-12) rotate(-6)"><rect x="-18" y="-14" width="36" height="26" rx="3" fill="#7C5CFF" stroke="#4B2FC0" stroke-width="2.5"/><path d="M0,-14 L0,12" stroke="#4B2FC0" stroke-width="2"/><g class="m-page"><path d="M0,-12 L15,-12 L15,10 L0,10 Z" fill="#FFF8E6" stroke="#C9B88A" stroke-width="1.5"/></g></g>`,
    can: `<g transform="translate(-2,-14)"><path d="M-12,-6 L10,-6 L12,12 L-14,12 Z" fill="#5ED6B4" stroke="#2E8F75" stroke-width="2.5"/><path d="M10,-2 L26,-12" stroke="#2E8F75" stroke-width="4" stroke-linecap="round"/><path d="M-10,-6 Q0,-18 8,-6" fill="none" stroke="#2E8F75" stroke-width="2.5"/><g fill="#7FD3FF"><circle class="m-pour" cx="28" cy="-8" r="2.4"/><circle class="m-pour" cx="31" cy="-4" r="2" style="animation-delay:-.25s"/></g></g>`,
    phone: `<g transform="translate(-2,-10)"><rect x="-8" y="-13" width="16" height="26" rx="4" fill="#20252E" stroke="#0F1218" stroke-width="2"/><rect x="-5.5" y="-9.5" width="11" height="17" rx="2" fill="#7FD3FF"/></g>`,
    rock: `<g transform="translate(0,-2)"><circle r="11" fill="#A4E04A" stroke="${C.line}" stroke-width="3"/><path d="M-6,-3 Q0,-7 6,-3" stroke="${C.line}" stroke-width="2" fill="none"/></g>`,
    paper: `<g transform="translate(0,-8)"><rect x="-10" y="-16" width="20" height="26" rx="4" fill="#A4E04A" stroke="${C.line}" stroke-width="3"/><path d="M-4,-16 L-4,-2 M2,-16 L2,-2" stroke="${C.line}" stroke-width="2"/></g>`,
    scissors: `<g transform="translate(0,-8)"><path d="M-3,6 L-9,-18 M3,6 L9,-18" stroke="#A4E04A" stroke-width="8" stroke-linecap="round"/><path d="M-3,6 L-9,-18 M3,6 L9,-18" stroke="${C.line}" stroke-width="2" stroke-linecap="round" fill="none"/></g>`
  };

  /* ---------- particle shapes ---------- */
  const FX = {
    heart:    () => `<path d="M0,9 L-9,0 C-14,-6 -7,-13 0,-6 C7,-13 14,-6 9,0 Z" fill="#FF5C8A" stroke="#C81E50" stroke-width="1.5"/>`,
    sparkle:  () => `<path d="M0,-9 L2.2,-2.2 9,0 2.2,2.2 0,9 -2.2,2.2 -9,0 -2.2,-2.2 Z" fill="#FFF3A6" stroke="#E5B400" stroke-width="1.2"/>`,
    star:     () => `<path d="M0,-11 L3,-3.5 11,-3 5,2.5 7,10.5 0,6 -7,10.5 -5,2.5 -11,-3 -3,-3.5 Z" fill="#FFD43B" stroke="#D99A00" stroke-width="1.5"/>`,
    spark:    () => `<path d="M-6,0 L6,0 M0,-6 L0,6" stroke="#FF8A3D" stroke-width="3" stroke-linecap="round"/>`,
    note:     () => `<path d="M3,-12 L3,4 A5,4 0 1,1 -1,0.5 L-1,-12 L9,-14 L9,-9 L3,-8" fill="#7C5CFF" stroke="#4B2FC0" stroke-width="1"/>`,
    z:        () => `<text font-family="Fredoka, 'Baloo 2', system-ui, sans-serif" font-weight="700" font-size="20" fill="#7C8BFF" stroke="#FFFFFF" stroke-width="3" paint-order="stroke">z</text>`,
    question: () => `<text font-family="Fredoka, 'Baloo 2', system-ui, sans-serif" font-weight="700" font-size="30" fill="#5B8DEF" stroke="#FFFFFF" stroke-width="4" paint-order="stroke">?</text>`,
    exclaim:  () => `<text font-family="Fredoka, 'Baloo 2', system-ui, sans-serif" font-weight="700" font-size="34" fill="#E5484D" stroke="#FFFFFF" stroke-width="4" paint-order="stroke">!</text>`,
    ha:       () => `<text font-family="Fredoka, 'Baloo 2', system-ui, sans-serif" font-weight="700" font-size="17" fill="#FF8A3D" stroke="#FFFFFF" stroke-width="3" paint-order="stroke">${Math.random() < .5 ? 'HA' : 'ha'}</text>`,
    grr:      () => `<text font-family="Fredoka, 'Baloo 2', system-ui, sans-serif" font-weight="700" font-size="15" fill="#E5484D" stroke="#FFFFFF" stroke-width="3" paint-order="stroke">grr</text>`,
    grumble:  () => `<text font-family="Fredoka, 'Baloo 2', system-ui, sans-serif" font-weight="700" font-size="13" fill="#B27B2E" stroke="#FFFFFF" stroke-width="3" paint-order="stroke">grumble</text>`,
    sigh:     () => `<path d="M0,0 C6,-4 12,-2 14,-8 C16,-2 22,-2 24,-6" fill="none" stroke="#9AA6B6" stroke-width="3" stroke-linecap="round"/>`,
    steam:    () => `<circle r="8" fill="#FFFFFF" stroke="#D5DAE0" stroke-width="2"/>`,
    crumb:    () => `<circle r="2.2" fill="#C48A45"/>`,
    confetti: () => { const c = ['#FF5C8A', '#FFD43B', '#5ED6B4', '#7C5CFF', '#5B8DEF', '#FF8A3D', '#B8F04A']; return `<rect x="-3.5" y="-2" width="7" height="4.5" rx="1" fill="${c[Math.floor(Math.random() * c.length)]}"/>`; },
    dust:     () => `<circle r="7" fill="#E7E2D6" opacity=".8"/>`,
    clap:     () => `<path d="M0,-14 L3,-4 13,-6 5,1 11,9 1,5 -4,14 -4,4 -13,3 -5,-3 Z" fill="#FFE27A" stroke="#E5B400" stroke-width="1.5"/>`
  };

  class MomoCharacter {
    /**
     * @param {Element} container  HTML element or SVG <g>/<svg>
     * @param {object}  opts       { static, reducedMotion, outfit, emotion, label }
     */
    constructor(container, opts) {
      this.opts = Object.assign({ static: false, reducedMotion: false, outfit: {}, emotion: 'neutral', label: 'MOMO' }, opts);
      this.id = 'momo' + (++UID);
      this.face = Object.assign({}, M.NEUTRAL_FACE);
      this.faceT = Object.assign({}, M.NEUTRAL_FACE);
      this.pose = Object.assign({}, M.NEUTRAL_POSE);
      this.poseT = Object.assign({}, M.NEUTRAL_POSE);
      this.look = { x: 0, y: 0 };
      this.lookT = { x: 0, y: 0 };
      this.lookFollow = null;      // {x,y} set by host from pointer
      this.lookOverride = null;    // emotion-driven
      this.walkDir = 0;
      this.blink = 0; this.nextBlink = performance.now() + 1500;
      this.spring = { s: 0, v: 0 };
      this.talkUntil = 0; this.chewing = false;
      this.timers = []; this.fxTimer = null;
      this.emotion = null; this.listeners = {};
      this.active = true;
      this.build(container);
      this.setReducedMotion(this.opts.reducedMotion);
      this.setOutfit(this.opts.outfit);
      this.setEmotion(this.opts.emotion, { instant: true, silent: true });
      if (!this.opts.static) {
        this._loop = this.loop.bind(this);
        if ('IntersectionObserver' in window) { this._io = new IntersectionObserver(es => { this._onScreen = es[es.length - 1].isIntersecting; this._kick(); }); this._io.observe(this.svg); }
        this._vis = () => this._kick(); document.addEventListener('visibilitychange', this._vis);
        this._kick();
      } else this.render(performance.now());
    }

    on(evt, fn) { (this.listeners[evt] = this.listeners[evt] || []).push(fn); }
    emitEvt(evt, d) { (this.listeners[evt] || []).forEach(f => f(d)); }

    build(container) {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', VIEW);
      svg.setAttribute('class', 'momo-svg');
      svg.setAttribute('overflow', 'visible');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', this.opts.label);
      svg.innerHTML = markup(this.id);
      container.appendChild(svg);
      this.svg = svg;
      this.r = {};
      svg.querySelectorAll('[data-r]').forEach(n => { this.r[n.getAttribute('data-r')] = n; });
    }

    /* ---------------- public API ---------------- */
    setEmotion(name, o) {
      o = o || {};
      const def = M.Emotions[name] || M.Emotions.neutral;
      this.clearTimers();
      const variant = def.variants ? def.variants[Math.floor(Math.random() * def.variants.length)] : {};
      this.faceT = Object.assign({}, M.NEUTRAL_FACE, def.face, variant.face, o.face);
      this.poseT = Object.assign({}, M.NEUTRAL_POSE, def.pose, variant.pose, o.pose);
      this.faceT.sproutRot = def.faceSprout || 0;
      this.lookOverride = def.look ? Object.assign({}, def.look) : null;
      this.applyLoops(variant.anim || def.anim, variant.armL || def.armL, variant.armR || def.armR, def.legs, def.sprout);
      this.setProps(def.props || []);
      this.chewing = !!def.chew;
      if (o.instant) { Object.assign(this.face, this.faceT); Object.assign(this.pose, this.poseT); }

      if (def.fx && !this.opts.static) {
        const f = def.fx;
        if (f.burst) this.emit(f.type, f.burst);
        if (f.every) this.fxTimer = setInterval(() => this.emit(f.type, 1), f.every * (this.reduced ? 2 : 1));
      }
      (def.seq || []).forEach(step => {
        this.timers.push(setTimeout(() => {
          if (step.face) Object.assign(this.faceT, step.face);
          if (step.pose) Object.assign(this.poseT, step.pose);
          if (step.look) this.lookOverride = Object.assign({}, step.look);
          if (step.anim) this.applyLoops(step.anim, step.armL, step.armR, step.legs, step.sprout, true);
          if (step.fx) this.emit(step.fx, 1);
          if (step.sound && !o.silent) M.Sound.play(step.sound);
        }, step.t));
      });
      if (def.sound && !o.silent && !o.mute) M.Sound.play(def.sound);
      this.emotion = name;
      this.emitEvt('emotion', name);
    }

    applyLoops(anim, armL, armR, legs, sprout, partial) {
      const d = this.svg.dataset;
      const a = anim || 'breathe';
      const again = d.anim === a && (a === 'shock' || a === 'jelly' || a === 'grump');
      d.anim = a;
      // play a one-off reaction again without forcing a page layout
      if (again) this.svg.querySelectorAll('.m-anim').forEach(e => (e.getAnimations ? e.getAnimations() : []).forEach(x => { x.cancel(); x.play(); }));
      if (!partial || armL !== undefined) d.armL = armL || '';
      if (!partial || armR !== undefined) d.armR = armR || '';
      if (!partial || legs !== undefined) d.legs = legs || '';
      if (!partial || sprout !== undefined) d.sprout = sprout || '';
      this.baseLegs = d.legs; this.baseAnim = d.anim;
    }

    setProps(list) {
      const all = { cape: 'propCape', headband: 'propHeadband', vein: 'propVein', cloud: 'propCloud', orbit: 'propOrbit', zbubble: 'propBubble' };
      for (const k in all) { const on = list.indexOf(k) >= 0; this.r[all[k]].style.opacity = on ? 1 : 0; this.r[all[k]].style.display = on ? '' : 'none'; }
    }

    /** Walking overrides loops without forgetting the emotion. dir: -1 left, 1 right, 0 stop. */
    setWalking(dir) {
      this.walkDir = dir;
      const d = this.svg.dataset;
      if (dir) { d.anim = 'walk'; d.legs = 'walk'; }
      else { d.anim = this.baseAnim || 'breathe'; d.legs = this.baseLegs || ''; }
    }

    setOutfit(equipped) {
      this.outfit = Object.assign({}, equipped);
      const c = M.Wardrobe.compose(this.outfit);
      const r = this.r;
      r.slotBack.innerHTML = c.back;
      r.slotBody.innerHTML = c.body;
      r.slotNeck.innerHTML = c.neck;
      r.slotFace.innerHTML = c.face;
      r.slotEyes.innerHTML = c.eyes;
      r.slotEars.innerHTML = c.ears;
      r.slotHead.innerHTML = c.head;
      r.slotArmL.innerHTML = c.arms; r.slotArmR.innerHTML = c.arms;
      r.slotFeetL.innerHTML = c.feet; r.slotFeetR.innerHTML = c.feet;
      r.sprout.style.opacity = c.hidesSprout ? 0 : 1;
    }

    /** Put a prop in a hand: 'cookie' | 'ball' | 'book' | ... ; null to clear. */
    hold(prop, side) {
      const h = side === 'L' ? this.r.handL : this.r.handR;
      h.innerHTML = prop && HAND[prop] ? HAND[prop] : '';
    }

    talk(ms) { this.talkUntil = performance.now() + ms; }

    squash(amount) { this.spring.v += amount == null ? -2.6 : amount; }

    setLookFollow(p) { this.lookFollow = p; }

    setReducedMotion(on) { this.reduced = !!on; this.svg.classList.toggle('reduced', this.reduced); }

    setActive(on) {
      if (this.active === on) return;
      this.active = on;
      this._kick();
    }
    /** Runs the frame loop only while MOMO is active, on screen and the app is in front. */
    _kick() {
      const run = this.active && this._onScreen !== false && !document.hidden && !this.opts.static;
      this.svg.classList.toggle('m-paused', !run);
      if (run && !this._running) { this._running = true; this._last = performance.now(); requestAnimationFrame(this._loop); }
    }

    clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; clearInterval(this.fxTimer); this.fxTimer = null; }

    destroy() { this.active = false; this.clearTimers(); if (this._io) this._io.disconnect(); if (this._vis) document.removeEventListener('visibilitychange', this._vis); this.svg.remove(); }

    /** Emits n particles of a type near the relevant body part. */
    emit(type, n) {
      if (!FX[type] || !this.active) return;
      n = n || 1;
      if (this.reduced) n = Math.min(n, 3);
      const R = M.util.rand;
      for (let i = 0; i < n; i++) {
        let x = 100, y = 40, cls = 'fx-float', vars = {};
        switch (type) {
          case 'heart': x = R(55, 145); y = R(20, 60); vars = { dx: R(-30, 30) + 'px', dy: R(-90, -60) + 'px', s: R(.9, 1.4) }; break;
          case 'sparkle': x = R(20, 180); y = R(20, 170); vars = { dx: R(-10, 10) + 'px', dy: R(-30, -15) + 'px', dur: '1s' }; break;
          case 'star': x = R(30, 170); y = R(10, 60); vars = { dx: R(-50, 50) + 'px', dy: R(-80, -40) + 'px', s: R(.8, 1.3) }; break;
          case 'spark': x = R(150, 185); y = R(10, 60); vars = { dx: R(5, 25) + 'px', dy: R(-30, -10) + 'px', dur: '.7s' }; break;
          case 'note': x = R(20, 180); y = R(0, 60); vars = { dx: R(-30, 30) + 'px', dy: '-80px' }; break;
          case 'z': x = 150 + R(-6, 6); y = 30; vars = { dx: R(20, 40) + 'px', dy: '-70px', s: R(1.3, 1.8), dur: '2.4s' }; break;
          case 'question': x = R(150, 172); y = 26; cls = 'fx-pop'; vars = { dur: '1.4s' }; break;
          case 'exclaim': x = 160; y = 20; cls = 'fx-pop'; break;
          case 'ha': x = Math.random() < .5 ? R(0, 30) : R(170, 200); y = R(40, 100); vars = { dx: R(-20, 20) + 'px', dy: '-50px', dur: '1.1s' }; break;
          case 'grr': x = R(150, 180); y = R(20, 50); vars = { dx: '14px', dy: '-30px', dur: '1.1s' }; break;
          case 'grumble': x = R(110, 140); y = 175; vars = { dx: '30px', dy: '-10px', dur: '1.4s' }; break;
          case 'sigh': x = 140; y = 120; vars = { dx: '30px', dy: '-30px', dur: '1.8s' }; break;
          case 'steam': x = Math.random() < .5 ? R(44, 64) : R(136, 156); y = 30; cls = 'fx-steam'; vars = { dx: R(-14, 14) + 'px' }; break;
          case 'crumb': x = R(92, 112); y = 146; cls = 'fx-fall'; vars = { dx: R(-20, 20) + 'px' }; break;
          case 'confetti': x = R(60, 140); y = R(10, 50); cls = 'fx-burst'; vars = { dx: R(-140, 140) + 'px', dy: R(-140, -60) + 'px', rot: R(-540, 540) + 'deg', dur: R(1.3, 2) + 's' }; break;
          case 'dust': x = i % 2 ? R(40, 70) : R(130, 160); y = 204; cls = 'fx-steam'; vars = { dx: (i % 2 ? -1 : 1) * R(20, 40) + 'px', dur: '.7s' }; break;
          case 'clap': x = R(40, 160); y = R(0, 40); cls = 'fx-pop'; vars = { dur: '.8s' }; break;
        }
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
        const inner = document.createElementNS(NS, 'g');
        inner.setAttribute('class', 'fx ' + cls);
        let style = '';
        for (const k in vars) style += `--${k}:${vars[k]};`;
        inner.setAttribute('style', style);
        inner.innerHTML = FX[type]();
        g.appendChild(inner);
        this.r.fx.appendChild(g);
        const dur = parseFloat(vars.dur) || 1.8;
        setTimeout(() => g.remove(), dur * 1000 + 200);
      }
    }

    /* ---------------- frame loop ---------------- */
    loop(now) {
      if (!this.active || this._onScreen === false || document.hidden) { this._running = false; return; }
      // calm MOMO (just looking around) is drawn ~24 times a second; anything lively gets every frame
      const calm = this._settled && now >= this.talkUntil && !this.chewing && !this.walkDir && !this.lookFollow && this.blink < 0.01;
      if (calm && now - (this._drawn || 0) < 41) { requestAnimationFrame(this._loop); return; }
      this._drawn = now;
      const dt = Math.min(0.05, (now - this._last) / 1000);
      this._last = now;
      this.step(now, dt);
      this.render(now);
      requestAnimationFrame(this._loop);
    }

    step(now, dt) {
      const k = 1 - Math.pow(this.reduced ? 0.0005 : 0.004, dt); // frame-rate independent easing
      for (const p in this.faceT) this.face[p] = lerp(this.face[p], this.faceT[p], k);
      const kp = 1 - Math.pow(this.reduced ? 0.0005 : 0.01, dt);
      for (const p in this.poseT) this.pose[p] = lerp(this.pose[p], this.poseT[p], kp);
      let far = 0;
      for (const p in this.faceT) far = Math.max(far, Math.abs(this.face[p] - this.faceT[p]));
      for (const p in this.poseT) far = Math.max(far, Math.abs(this.pose[p] - this.poseT[p]));
      this._settled = far < 0.03;

      // look target: emotion override > walking direction > pointer follow > gentle saccades
      let lt;
      if (this.lookOverride) lt = this.lookOverride;
      else if (this.walkDir) lt = { x: this.walkDir * 0.9, y: 0 };
      else if (this.lookFollow) lt = this.lookFollow;
      else {
        if (!this._sacc || now > this._sacc.until) this._sacc = { x: M.util.rand(-0.4, 0.4), y: M.util.rand(-0.25, 0.25), until: now + M.util.rand(900, 2600) };
        lt = this._sacc;
      }
      const kl = 1 - Math.pow(0.0001, dt);
      this.look.x = lerp(this.look.x, M.util.clamp(lt.x, -1.2, 1.2), kl);
      this.look.y = lerp(this.look.y, M.util.clamp(lt.y, -1.2, 1.2), kl);

      // blink
      if (now > this.nextBlink) {
        this.blinkStart = now;
        this.nextBlink = now + M.util.rand(1800, 5200) + (Math.random() < 0.18 ? -1500 : 0);
      }
      if (this.blinkStart) {
        const t = (now - this.blinkStart) / 150;
        this.blink = t < 1 ? Math.sin(t * Math.PI) : 0;
        if (t >= 1) this.blinkStart = 0;
      }

      // squash spring
      const sp = this.spring;
      const a = -180 * sp.s - 14 * sp.v;
      sp.v += a * dt; sp.s += sp.v * dt;
      if (Math.abs(sp.s) < 0.0005 && Math.abs(sp.v) < 0.001) { sp.s = 0; sp.v = 0; }
    }

    render(now) {
      const f = this.face, p = this.pose, r = this.r;
      // only touch what changed; hidden parts are taken out (so their own animations stop too)
      const memo = this._memo || (this._memo = new WeakMap());
      const at = (n, k, v) => {
        let m = memo.get(n); if (!m) { m = {}; memo.set(n, m); }
        v = String(v); if (m[k] === v) return; m[k] = v;
        n.setAttribute(k, v);
        if (k === 'opacity') { const off = parseFloat(v) <= 0.001; if (m.off !== off) { m.off = off; if (off) n.setAttribute('display', 'none'); else n.removeAttribute('display'); } }
      };
      now = now || performance.now();

      // pose
      at(r.pose, 'transform', `translate(${p.dx.toFixed(2)},${p.dy.toFixed(2)}) rotate(${p.rot.toFixed(2)} 100 200)`);
      at(r.armL, 'transform', `rotate(${p.armL.toFixed(2)}) scale(1,${p.lenL.toFixed(3)})`);
      at(r.armR, 'transform', `rotate(${p.armR.toFixed(2)}) scale(1,${p.lenR.toFixed(3)})`);
      at(r.legL, 'transform', `rotate(${p.legL.toFixed(2)})`);
      at(r.legR, 'transform', `rotate(${p.legR.toFixed(2)})`);
      at(r.shadow, 'rx', Math.max(0, 60 * p.shadow).toFixed(1));
      at(r.sproutRot, 'transform', `rotate(${f.sproutRot.toFixed(2)})`);
      const s = M.util.clamp(this.spring.s, -0.35, 0.35);
      at(r.squash, 'transform', `translate(100,205) scale(${(1 - s * 0.7).toFixed(3)},${(1 + s).toFixed(3)}) translate(-100,-205)`);

      // face shifts toward look direction for a little 3D turn
      at(r.face, 'transform', `translate(${(this.look.x * 4).toFixed(2)},${(this.look.y * 2.5).toFixed(2)})`);

      // eyes
      const special = Math.max(f.happyEye, f.spiralEye, f.heartEye, f.starEye);
      const ry = Math.max(0.5, 21 * Math.max(0.05, f.open) * f.wide);
      const rx = Math.max(0.5, 18 * (1 + (f.wide - 1) * 0.55));
      const lidTop = Math.max(f.lidTop, this.blink * (special > 0.5 ? 0 : 1));
      ['L', 'R'].forEach((side, i) => {
        const sign = i === 0 ? 1 : -1;
        at(r['white' + side], 'rx', rx.toFixed(2)); at(r['white' + side], 'ry', ry.toFixed(2));
        at(r['clip' + side], 'rx', rx.toFixed(2)); at(r['clip' + side], 'ry', ry.toFixed(2));
        at(r['pup' + side], 'transform', `translate(${(this.look.x * 6.5).toFixed(2)},${(this.look.y * 7.5).toFixed(2)}) scale(${f.pupil.toFixed(3)})`);
        const yT = -ry - 3 + (2 * ry + 6) * lidTop;
        at(r['lidT' + side], 'transform', `rotate(${(f.lidAngle * sign).toFixed(2)}) translate(0,${(yT + 20).toFixed(2)})`);
        const yB = ry + 3 - (2 * ry + 6) * f.lidBottom;
        at(r['lidB' + side], 'transform', `translate(0,${(yB - 20).toFixed(2)})`);
        at(r['lash' + side], 'opacity', lidTop > 0.9 ? ((lidTop - 0.9) * 10).toFixed(2) : 0);
        at(r['eyeWrap' + side], 'opacity', (1 - special).toFixed(3));
        at(r['happy' + side], 'opacity', f.happyEye.toFixed(3));
        at(r['spiral' + side], 'opacity', f.spiralEye.toFixed(3));
        at(r['heart' + side], 'opacity', f.heartEye.toFixed(3));
        at(r['star' + side], 'opacity', f.starEye.toFixed(3));
        // brows
        const bx = i === 0 ? 70 : 130;
        const by = 69 + f.browY + f.browSkew * (i === 0 ? -5 : 5) - (f.wide - 1) * 14;
        at(r['brow' + side], 'transform', `translate(${bx},${by.toFixed(2)}) rotate(${(f.browAngle * sign).toFixed(2)})`);
        at(r['brow' + side], 'd', `M-11,0 Q0,${(-7 * f.browCurve).toFixed(2)} 11,0`);
        at(r['brow' + side], 'opacity', f.browOp.toFixed(2));
        at(r['blush' + side], 'opacity', M.util.clamp(f.blush, 0, 1).toFixed(3));
        at(r['puff' + side], 'r', Math.max(0, 15 * f.puff).toFixed(2));
      });
      at(r.blushLines, 'opacity', f.blushLines.toFixed(2));

      // mouth (parametric: width, open, curve, roundness, tilt)
      let open = f.mOpen;
      if (now < this.talkUntil) open = Math.max(open, 0.12 + 0.34 * (0.5 + 0.5 * Math.sin(now / 55)));
      if (this.chewing) open = 0.05 + 0.3 * (0.5 + 0.5 * Math.sin(now / 90));
      const w = f.mW, c = f.mCurve, t = f.mTilt, y = 136;
      const Lx = 100 - w, Ly = y - c * 7 + t * 3, Rx = 100 + w, Ry = y - c * 7 - t * 7;
      const tcx = 100 + t * 3, tcy = y + c * 5 - open * f.mRound * 18 - open * 2;
      const bcx = 100 + t * 3, bcy = y + c * 12 + open * 30;
      const d = `M${Lx.toFixed(1)},${Ly.toFixed(1)} Q${tcx.toFixed(1)},${tcy.toFixed(1)} ${Rx.toFixed(1)},${Ry.toFixed(1)} Q${bcx.toFixed(1)},${bcy.toFixed(1)} ${Lx.toFixed(1)},${Ly.toFixed(1)} Z`;
      at(r.mouth, 'd', d); at(r.mclip, 'd', d);
      at(r.tongue, 'cy', (y + c * 6 + open * 17).toFixed(1));
      at(r.tongue, 'rx', Math.max(0, w * 0.55).toFixed(1));
      at(r.tongue, 'ry', Math.max(0, 2 + 7 * open).toFixed(1));
      at(r.tongue, 'opacity', (open > 0.15 ? f.tongue : 0).toFixed(2));
      at(r.teeth, 'x', (100 - w).toFixed(1)); at(r.teeth, 'width', (2 * w).toFixed(1));
      at(r.teeth, 'y', (Math.min(Ly, Ry) - 2).toFixed(1));
      at(r.teeth, 'height', (4 + 5 * f.teeth).toFixed(1));
      at(r.teeth, 'opacity', f.teeth.toFixed(2));
      if (this.chewing) at(r.puffL, 'r', (6 + 5 * Math.sin(now / 90)).toFixed(1)), at(r.puffR, 'r', (6 + 5 * Math.sin(now / 90)).toFixed(1));

      at(r.tears, 'opacity', f.tears.toFixed(2));
      at(r.sweat, 'opacity', f.sweat.toFixed(2));
      at(r.drool, 'opacity', f.drool.toFixed(2));
    }

    /** Head position in client pixels (for speech bubbles). */
    headClientPoint() {
      const ctm = this.r.squash.getScreenCTM();
      if (!ctm) return null;
      const pt = this.svg.createSVGPoint ? this.svg.createSVGPoint() : new DOMPoint();
      pt.x = 100; pt.y = 10;
      const p = pt.matrixTransform(ctm);
      return { x: p.x, y: p.y };
    }

    /** Converts client coords to MOMO-local coords. */
    toLocal(cx, cy) {
      const ctm = this.r.squash.getScreenCTM();
      if (!ctm) return { x: 100, y: 100 };
      const pt = this.svg.createSVGPoint();
      pt.x = cx; pt.y = cy;
      const p = pt.matrixTransform(ctm.inverse());
      return { x: p.x, y: p.y };
    }
  }

  MomoCharacter.HAND_PROPS = Object.keys(HAND);
  MomoCharacter.VIEWBOX = VIEW;
  M.MomoCharacter = MomoCharacter;
})(window.Momentum = window.Momentum || {});
