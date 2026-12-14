/* The user's customizable human avatar (drawn in a 120 x 262 box).
   Hair: every style has a full skull cap plus its own fringe, so no scalp shows through.
   Clothes: tops, bottoms, shoes, hats, eyewear and extras come from M.Closet; basics take any colour. */
(function (M) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const SKINS = ['#FBE0C8', '#F1C29B', '#D9A070', '#A86F45', '#6E4528'];
  const HAIR_STYLES = ['short', 'side', 'long', 'bob', 'bun', 'ponytail', 'curly', 'afro', 'buzz'];
  const HAIR_NAMES = { short: 'Short', side: 'Side part', long: 'Long', bob: 'Bob', bun: 'Bun', ponytail: 'Ponytail', curly: 'Curly', afro: 'Afro', buzz: 'Buzz cut' };
  const HAIR_COLORS = ['#1E1510', '#3B2418', '#6B3E26', '#A0652F', '#D9A55B', '#B94E48', '#5B5F97', '#D9D9D9'];
  const COLORS = ['#5468FF', '#E5484D', '#2F9E77', '#F2B428', '#7C5CFF', '#1F2A14', '#FF8FB1', '#F4F4F0', '#2B3040', '#41597A', '#6B4F3A', '#8A9A5B'];

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v + amt * (amt < 0 ? v : 255 - v)))));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  }

  // Skull cap that fully covers the head above the hairline (head: centre 60,54, radius 27).
  const CAP = 'M31,62 C28,34 42,24 60,24 C78,24 92,34 89,62 L86.5,62 C86,54 84,48 81,45 C72,42 48,42 39,45 C36,48 34,54 33.5,62 Z';
  function hair(style, c) {
    const d = shade(c, -0.25), hi = shade(c, 0.25);
    const cap = `<path d="${CAP}" fill="${c}"/>`;
    const shine = `<path d="M46,30 C52,27 60,26 66,27" stroke="${hi}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".55"/>`;
    switch (style) {
      case 'side': return { back: '', front: cap + `<path d="M33,58 C31,38 44,27 62,27 C74,27 84,33 87,44 C78,38 66,37 56,42 C50,45 42,46 36,52 Z" fill="${c}"/><path d="M57,28 C55,34 54,38 56,42" stroke="${d}" stroke-width="1.8" fill="none"/>` + shine };
      case 'long': return {
        back: `<path d="M31,52 C28,24 92,24 89,52 L93,128 Q78,136 60,134 Q42,136 27,128 Z" fill="${d}"/>`,
        front: cap + `<path d="M33,60 C32,40 42,30 52,30 C50,38 46,44 38,50 C36,54 35,57 33,60 Z M87,60 C88,40 78,30 66,30 C70,38 76,44 82,50 C84,54 85,57 87,60 Z" fill="${c}"/><path d="M38,46 C46,42 52,36 56,30 C60,36 70,42 82,46 L81,45 L39,45 Z" fill="${c}"/>` + shine };
      case 'bob': return {
        back: `<path d="M30,52 C27,24 93,24 90,52 L92,86 Q60,94 28,86 Z" fill="${d}"/>`,
        front: cap + `<path d="M36,47 C46,44 54,40 60,34 C66,40 74,44 84,47 L84,44 C76,36 44,36 36,44 Z" fill="${c}"/><path d="M31,60 L29,86 Q33,88 37,86 L35,60 Z M89,60 L91,86 Q87,88 83,86 L85,60 Z" fill="${c}"/>` + shine };
      case 'bun': return { back: `<circle cx="60" cy="20" r="12" fill="${d}"/><circle cx="60" cy="20" r="9" fill="${c}"/>`, front: cap + `<path d="M39,45 C48,40 54,38 60,38 C66,38 72,40 81,45 Z" fill="${c}"/>` + shine };
      case 'ponytail': return { back: `<path d="M80,36 C98,40 100,70 94,96 C92,104 86,104 86,96 C90,74 88,54 78,44 Z" fill="${d}"/><circle cx="84" cy="40" r="5" fill="#E5484D"/>`, front: cap + `<path d="M39,45 C50,41 62,40 81,45 Z" fill="${c}"/>` + shine };
      case 'curly': return { back: `<g fill="${d}"><circle cx="34" cy="66" r="7"/><circle cx="86" cy="66" r="7"/></g>`, front: cap + `<g fill="${c}"><circle cx="36" cy="46" r="9"/><circle cx="45" cy="34" r="10"/><circle cx="58" cy="28" r="11"/><circle cx="72" cy="31" r="10"/><circle cx="83" cy="41" r="9"/><circle cx="33" cy="57" r="6.5"/><circle cx="87" cy="55" r="6.5"/><circle cx="46" cy="45" r="6"/><circle cx="60" cy="42" r="6"/><circle cx="74" cy="45" r="6"/></g>` };
      case 'afro': return { back: `<circle cx="60" cy="44" r="38" fill="${d}"/>`, front: `<path d="M27,60 C22,26 40,12 60,12 C80,12 98,26 93,60 L86,62 C86,52 84,48 81,45 L39,45 C36,48 34,52 34,62 Z" fill="${c}"/><g fill="${hi}" opacity=".25"><circle cx="44" cy="24" r="3"/><circle cx="62" cy="18" r="3"/><circle cx="78" cy="26" r="3"/></g>` };
      case 'buzz': return { back: '', front: `<path d="M32,58 C30,34 44,26 60,26 C76,26 90,34 88,58 C86,50 83,46 80,44 L40,44 C37,46 34,50 32,58 Z" fill="${c}" opacity=".9"/>` };
      default: return { back: '', front: cap + `<path d="M37,48 C42,40 50,38 54,42 C58,36 66,36 70,40 C74,38 80,40 84,47 L81,45 L39,45 Z" fill="${c}"/>` + shine };
    }
  }

  /* Two clearly different bodies. Male: broad shoulders, straight torso, strong brows.
     Female: narrower shoulders, a waist and hips, slimmer arms and legs, lashes and fuller lips.
     Every outfit is drawn once and fitted to the body with transforms and a body-shaped clip. */
  let uidN = 0;
  const FEMININE_HAIR = ['long', 'bob', 'bun', 'ponytail'];
  const bodyOf = a => a.body === 'f' || a.body === 'm' ? a.body : (FEMININE_HAIR.includes(a.hairStyle) ? 'f' : 'm');
  // the shape clothes are clipped to (female: shoulders in, waist, hips out)
  const FEM_CLIP = 'M38,86 L82,86 L82,106 C78,120 74,130 74,140 C74,152 85,162 88,176 L96,226 L24,226 L32,176 C35,162 46,152 46,140 C46,130 42,120 38,106 Z';
  function markup(a, id) {
    const C = M.Closet, skin = SKINS[a.skin] || SKINS[1], fem = bodyOf(a) === 'f';
    const h = hair(a.hairStyle, a.hairColor);
    const top = C.draw('top', a.top, a.topColor), bot = C.draw('bottom', a.bottom, a.bottomColor), shoe = C.draw('shoes', a.shoes, a.shoesColor);
    const hat = C.draw('hat', a.hat), eyes = C.draw('eyes', a.eyes), extra = C.draw('extra', a.extra);
    // fit: male widens the upper body, female narrows it and widens the hips
    const sx = (k, cx) => `translate(${cx},0) scale(${k},1) translate(${-cx},0)`;
    const torsoT = fem ? sx(1, 60) : sx(1.14, 60);
    const armShift = fem ? 0.5 : -4.5, armW = fem ? 0.8 : 1.2;
    const legT = side => fem ? sx(0.86, side === 'l' ? 52 : 68) : sx(1.08, side === 'l' ? 52 : 68);
    const leg = side => `<g class="av-leg av-leg-${side}"><g transform="${legT(side)}"><rect x="${side === 'l' ? 45 : 61}" y="168" width="14" height="80" rx="7" fill="${skin}"/>${bot.leg ? bot.leg(side) : ''}</g>${shoe.shoe ? shoe.shoe(side) : ''}</g>`;
    const arm = side => {
      const x = side === 'l' ? 30 : 77, cx = x + 6.5, dx = side === 'l' ? armShift : -armShift;
      return `<g class="av-arm av-arm-${side}"><g transform="translate(${dx},0) ${sx(armW, cx)}"><rect x="${x}" y="98" width="13" height="58" rx="6.5" fill="${skin}"/>${top.sleeve ? top.sleeve(side) : ''}</g><circle cx="${cx + dx}" cy="160" r="${fem ? 6 : 7.5}" fill="${skin}"/>${side === 'r' ? `<g class="av-phone" transform="translate(${dx},0)"><rect x="76" y="160" width="15" height="24" rx="3" fill="#20252E"/><rect x="78.5" y="163" width="10" height="16" rx="2" fill="#7FD3FF"/></g>` : ''}${extra.arm ? `<g transform="translate(${dx},0)">${extra.arm(side)}</g>` : ''}</g>`;
    };
    const brow = shade(a.hairColor || '#2B1D16', -0.2);
    const face = fem
      ? `<path d="M45,50 Q50,46.5 55,49.5 M65,49.5 Q70,46.5 75,50" stroke="${brow}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
         <path d="M45.5,55.5 l-3,-2.2 M46.6,54.2 l-2.2,-2.8 M74.5,55.5 l3,-2.2 M73.4,54.2 l2.2,-2.8" stroke="#1E1A24" stroke-width="1.2" stroke-linecap="round"/>
         <ellipse cx="44" cy="67" rx="5.5" ry="3.2" fill="#FF7FA0" opacity=".55"/><ellipse cx="76" cy="67" rx="5.5" ry="3.2" fill="#FF7FA0" opacity=".55"/>
         <path d="M54,68.5 Q57,67 60,68.5 Q63,67 66,68.5 Q60,75.5 54,68.5 Z" fill="#D9536F"/>`
      : `<path d="M45,51 L55,50 M65,50 L75,51" stroke="${brow}" stroke-width="3" fill="none" stroke-linecap="round"/>
         <ellipse cx="44" cy="67" rx="5" ry="3" fill="#FF8FA8" opacity=".25"/><ellipse cx="76" cy="67" rx="5" ry="3" fill="#FF8FA8" opacity=".25"/>
         <path d="M53,68 Q60,74 67,68" fill="none" stroke="#7A3B2E" stroke-width="2.6" stroke-linecap="round"/>
         <path d="M42,74 Q60,86 78,74" fill="none" stroke="${shade(skin, -0.12)}" stroke-width="1.6" opacity=".6"/>`;
    const clip = fem ? `<defs><clipPath id="${id}-fem"><path d="${FEM_CLIP}"/></clipPath></defs>` : '';
    const torso = top.torso ? `<g transform="${torsoT}"${fem ? ` clip-path="url(#${id}-fem)"` : ''}>${top.torso}</g>` : '';
    const hips = bot.hip ? `<g transform="${fem ? sx(1.14, 60) : sx(1.04, 60)}">${bot.hip}</g>` : '';
    return `${clip}
        <ellipse cx="60" cy="256" rx="34" ry="6" fill="#1A1430" opacity=".16"/>
        <g class="av-body-anim" data-body="${fem ? 'f' : 'm'}"><g class="av-sitter">
          ${extra.back || ''}
          ${leg('l')}${leg('r')}
          ${hips}
          ${h.back}
          <rect x="${fem ? 55 : 52.5}" y="78" width="${fem ? 10 : 15}" height="16" rx="5" fill="${skin}"/>
          ${torso}
          ${extra.neck || ''}
          ${arm('l')}${arm('r')}
          <ellipse cx="60" cy="54" rx="${fem ? 26 : 27.5}" ry="27" fill="${skin}"/>
          <circle cx="33" cy="58" r="5" fill="${skin}"/><circle cx="87" cy="58" r="5" fill="${skin}"/>
          ${fem ? '<circle cx="33" cy="64" r="1.8" fill="#F5BE2E"/><circle cx="87" cy="64" r="1.8" fill="#F5BE2E"/>' : ''}
          ${h.front}
          <circle cx="50" cy="58" r="3.3" fill="#1E1A24"/><circle cx="70" cy="58" r="3.3" fill="#1E1A24"/>
          <circle cx="51" cy="57" r="1" fill="#FFF"/><circle cx="71" cy="57" r="1" fill="#FFF"/>
          ${face}
          ${eyes.face || ''}
          ${hat.head || ''}
        </g></g>`;
  }
  /** A small picture of a look (for wardrobe tiles). area: 'head', 'top', 'bottom', 'shoes' or 'full'. */
  const AREAS = { head: '18 4 84 92', top: '14 72 92 112', bottom: '20 150 80 100', shoes: '24 214 72 46', full: '0 0 120 262', extra: '14 72 92 112', hat: '10 -6 100 92', eyes: '30 34 60 44' };
  function thumb(look, area) {
    const a = Object.assign({}, M.Closet.normalizeAvatar(M.Store.state.avatar), look);
    return `<svg viewBox="${AREAS[area] || AREAS.full}" aria-hidden="true" focusable="false">${markup(a, 'th' + (++uidN))}</svg>`;
  }

  class Avatar {
    constructor(parent, o) {
      this.o = Object.assign({ x: 320, y: 503, scale: 0.92 }, o);
      this.x = this.o.x; this.y = this.o.y; this.s = this.o.scale;
      this.svg = document.createElementNS(NS, 'svg');
      this.svg.setAttribute('viewBox', '0 0 120 262');
      this.svg.setAttribute('overflow', 'visible');
      this.svg.setAttribute('class', 'av-svg');
      this.svg.setAttribute('width', 120 * this.s);
      this.svg.setAttribute('height', 262 * this.s);
      this.svg.dataset.pose = 'idle';
      parent.appendChild(this.svg);
      this.walkTok = 0;
      this.preview = null;
      this.render();
      this.place();
    }

    get look() {
      const a = Object.assign({}, M.Closet ? M.Closet.normalizeAvatar(M.Store.state.avatar) : M.Store.state.avatar);
      if (this.preview) Object.assign(a, this.preview);
      return a;
    }
    /** Show a look without saving it (for try-on). Pass null to go back to the saved look. */
    tryOn(partial) { this.preview = partial; this.render(); }

    render() { this.svg.innerHTML = markup(this.look, 'av' + (this.uid || (this.uid = ++uidN))); }

    place() {
      this.svg.setAttribute('x', (this.x - 60 * this.s).toFixed(1));
      this.svg.setAttribute('y', (this.y - 258 * this.s).toFixed(1));
    }

    pose(name, ms) {
      clearTimeout(this.poseT);
      this.svg.dataset.pose = name;
      if (ms) this.poseT = setTimeout(() => { this.svg.dataset.pose = 'idle'; }, ms);
    }

    walkTo(x, y) {
      const tok = ++this.walkTok;
      y = y == null ? this.y : y;
      return new Promise(res => {
        const sx = this.x, sy = this.y, dist = Math.hypot(x - sx, y - sy);
        if (dist < 3) { res(true); return; }
        const dur = dist / 170 * 1000, t0 = performance.now();
        this.pose('walk');
        const step = now => {
          if (tok !== this.walkTok) { res(false); return; }
          const t = Math.min(1, (now - t0) / dur);
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          this.x = sx + (x - sx) * e; this.y = sy + (y - sy) * e;
          this.place();
          if (t < 1) requestAnimationFrame(step);
          else { this.pose('idle'); res(true); }
        };
        requestAnimationFrame(step);
      });
    }
  }

  Object.assign(Avatar, { SKINS, HAIR_STYLES, HAIR_NAMES, HAIR_COLORS, COLORS, shade, thumb, bodyOf });
  M.Avatar = Avatar;
})(window.Momentum = window.Momentum || {});
