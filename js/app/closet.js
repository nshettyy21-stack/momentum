/* Clothes for your avatar and for MOMO, and how you get them.
   - Basics are free and come in any colour.
   - Shop items cost points (the same points as rewards, so the price shows its rupee value too).
   - Plus exclusives: only on the Plus plan (bought with points).
   - MOMO's level outfits unlock for free as you level up. */
(function (M) {
  'use strict';
  const E = () => M.Economy;
  const S = () => M.Store.state;
  const sh = (c, a) => M.Avatar.shade(c, a);

  /* ---------------- avatar drawing helpers (120 x 262 box) ---------------- */
  const TORSO = 'M36,106 Q36,92 52,90 L68,90 Q84,92 84,106 L86,174 Q60,182 34,174 Z';
  const armX = s => (s === 'l' ? 30 : 77);
  const sleeve = (c, len, extra = '') => s => `<rect x="${armX(s) - 0.5}" y="96" width="14" height="${len}" rx="6.5" fill="${c}"/>${extra ? extra(s) : ''}`;
  const legX = s => (s === 'l' ? 45 : 61);
  const pants = (c, len, extra = '') => ({
    hip: `<path d="M43,162 L77,162 L79,184 L41,184 Z" fill="${c}"/>`,
    leg: s => `<rect x="${legX(s) - 0.5}" y="170" width="15" height="${len}" rx="6" fill="${c}"/>${extra ? extra(s) : ''}`
  });
  const shoeAt = (s, body) => body(s === 'l' ? 50 : 70);

  const AV = [
    /* tops */
    { id: 'tee', slot: 'top', name: 'T-shirt', price: 0, tint: true, draw: c => ({ torso: `<path d="${TORSO}" fill="${c}"/><path d="M52,90 Q60,98 68,90" fill="none" stroke="${sh(c, -0.3)}" stroke-width="3"/>`, sleeve: sleeve(c, 26) }) },
    { id: 'hoodie', slot: 'top', name: 'Hoodie', price: 0, tint: true, draw: c => ({ torso: `<path d="M40,96 C38,80 82,80 80,96 Z" fill="${sh(c, -0.25)}"/><path d="${TORSO}" fill="${c}"/><path d="M48,140 L72,140 L74,158 L46,158 Z" fill="${sh(c, -0.15)}"/><path d="M55,94 L54,116 M65,94 L66,116" stroke="#FFFFFFAA" stroke-width="2" stroke-linecap="round"/>`, sleeve: sleeve(c, 60, s => `<rect x="${armX(s) - 0.5}" y="150" width="14" height="6" rx="3" fill="${sh(c, -0.25)}"/>`) }) },
    { id: 'kurta', slot: 'top', name: 'Kurta', price: 0, tint: true, draw: c => ({ torso: `<path d="M36,106 Q36,92 52,90 L68,90 Q84,92 84,106 L88,204 Q60,212 32,204 Z" fill="${c}"/><path d="M60,92 L60,124" stroke="${sh(c, -0.3)}" stroke-width="2"/><g fill="${sh(c, 0.6)}"><circle cx="60" cy="100" r="1.6"/><circle cx="60" cy="108" r="1.6"/><circle cx="60" cy="116" r="1.6"/></g><path d="M33,196 Q60,204 87,196" stroke="${sh(c, 0.4)}" stroke-width="2.5" fill="none"/>`, sleeve: sleeve(c, 52) }) },
    { id: 'shirt', slot: 'top', name: 'Check shirt', price: 120, color: '#C8463E', draw: () => ({ torso: `<path d="${TORSO}" fill="#C8463E"/><g stroke="#8E2A24" stroke-width="2" opacity=".6"><path d="M36,112 H84 M35,130 H85 M35,148 H85 M35,166 H85 M46,92 V178 M60,94 V180 M74,92 V178"/></g><path d="M52,90 L60,100 L68,90" fill="#F4F4F0"/><path d="M60,100 V176" stroke="#F4F4F0" stroke-width="1.5"/>`, sleeve: sleeve('#C8463E', 58, s => `<path d="M${armX(s)},112 h14 M${armX(s)},130 h14" stroke="#8E2A24" stroke-width="2" opacity=".6"/>`) }) },
    { id: 'jersey', slot: 'top', name: 'Sports jersey', price: 150, color: '#1F6FEB', draw: () => ({ torso: `<path d="${TORSO}" fill="#1F6FEB"/><path d="M38,104 L46,92 M82,104 L74,92" stroke="#FFD43B" stroke-width="4"/><text x="60" y="146" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="26" fill="#FFF">7</text>`, sleeve: sleeve('#1F6FEB', 22, s => `<rect x="${armX(s) - 0.5}" y="114" width="14" height="4" fill="#FFD43B"/>`) }) },
    { id: 'denim', slot: 'top', name: 'Denim jacket', price: 180, color: '#4A6FA5', draw: () => ({ torso: `<path d="${TORSO}" fill="#F4F4F0"/><path d="M36,106 Q36,92 52,90 L56,90 L54,178 Q44,178 34,174 Z M84,106 Q84,92 68,90 L64,90 L66,178 Q76,178 86,174 Z" fill="#4A6FA5"/><path d="M40,118 h12 M68,118 h12" stroke="#33507A" stroke-width="2.5"/><circle cx="51" cy="140" r="1.6" fill="#D9A55B"/><circle cx="69" cy="140" r="1.6" fill="#D9A55B"/>`, sleeve: sleeve('#4A6FA5', 60, s => `<rect x="${armX(s) - 0.5}" y="150" width="14" height="6" rx="3" fill="#33507A"/>`) }) },
    { id: 'varsity', slot: 'top', name: 'Varsity jacket', price: 200, color: '#2B3550', draw: () => ({ torso: `<path d="${TORSO}" fill="#2B3550"/><path d="M60,92 V178" stroke="#F4F4F0" stroke-width="2" stroke-dasharray="3 5"/><text x="46" y="124" font-family="Fredoka, sans-serif" font-weight="700" font-size="16" fill="#B8F04A">M</text><path d="M35,170 Q60,180 85,170" stroke="#B8F04A" stroke-width="4" fill="none"/>`, sleeve: sleeve('#F4F4F0', 60, s => `<rect x="${armX(s) - 0.5}" y="146" width="14" height="5" fill="#B8F04A"/>`) }) },
    { id: 'bandhgala', slot: 'top', name: 'Gold-trim bandhgala', price: 300, plus: true, color: '#3A1F5C', draw: () => ({ torso: `<path d="${TORSO}" fill="#3A1F5C"/><path d="M60,90 V178" stroke="#F5BE2E" stroke-width="2.5"/><g fill="#F5BE2E"><circle cx="60" cy="102" r="2"/><circle cx="60" cy="116" r="2"/><circle cx="60" cy="130" r="2"/><circle cx="60" cy="144" r="2"/></g><path d="M52,90 Q60,94 68,90" stroke="#F5BE2E" stroke-width="3" fill="none"/><path d="M35,172 Q60,180 85,172" stroke="#F5BE2E" stroke-width="2.5" fill="none"/>`, sleeve: sleeve('#3A1F5C', 60, s => `<rect x="${armX(s) - 0.5}" y="150" width="14" height="4" fill="#F5BE2E"/>`) }) },
    { id: 'neon-run', slot: 'top', name: 'Neon run jacket', price: 250, plus: true, color: '#B8F04A', draw: () => ({ torso: `<path d="${TORSO}" fill="#1F2A14"/><path d="M40,100 L80,140 M40,140 L56,156" stroke="#B8F04A" stroke-width="6" stroke-linecap="round"/><path d="M60,92 V178" stroke="#B8F04A" stroke-width="2"/>`, sleeve: sleeve('#1F2A14', 60, s => `<rect x="${armX(s) - 0.5}" y="120" width="14" height="5" fill="#B8F04A"/>`) }) },
    { id: 'xmas-sweater', slot: 'top', name: 'Christmas sweater', price: 150, season: 'christmas', color: '#B3202E', draw: () => ({ torso: `<path d="${TORSO}" fill="#B3202E"/><path d="M35,118 l6,-6 6,6 6,-6 6,6 6,-6 6,6 6,-6 6,6 6,-6 6,6" fill="none" stroke="#F4F4F0" stroke-width="3" stroke-linejoin="round"/><path d="M35,166 l6,-6 6,6 6,-6 6,6 6,-6 6,6 6,-6 6,6 6,-6 6,6" fill="none" stroke="#F4F4F0" stroke-width="3" stroke-linejoin="round"/><path d="M60,124 L70,146 L50,146 Z" fill="#2E8B3E"/><path d="M60,132 L72,154 L48,154 Z" fill="#2E8B3E"/><rect x="57" y="154" width="6" height="5" fill="#7A4A22"/><circle cx="60" cy="123" r="2.6" fill="#F5BE2E"/><circle cx="55" cy="144" r="1.8" fill="#F5BE2E"/><circle cx="65" cy="150" r="1.8" fill="#F4F4F0"/>`, sleeve: sleeve('#B3202E', 58, s => `<path d="M${armX(s)},144 h14" stroke="#F4F4F0" stroke-width="3"/>`) }) },
    { id: 'diwali-kurta', slot: 'top', name: 'Diwali kurta', price: 150, season: 'diwali', color: '#8E1B3A', draw: () => ({ torso: `<path d="M36,106 Q36,92 52,90 L68,90 Q84,92 84,106 L88,204 Q60,212 32,204 Z" fill="#8E1B3A"/><path d="M52,90 Q60,96 68,90 L66,96 Q60,100 54,96 Z" fill="#F5BE2E"/><path d="M60,96 L60,140" stroke="#F5BE2E" stroke-width="2.5"/><g fill="#F5BE2E"><circle cx="60" cy="106" r="1.8"/><circle cx="60" cy="116" r="1.8"/><circle cx="60" cy="126" r="1.8"/></g><path d="M33,192 Q60,202 87,192 M34,198 Q60,208 86,198" stroke="#F5BE2E" stroke-width="2" fill="none"/><g fill="#F5BE2E" opacity=".7"><circle cx="44" cy="150" r="1.6"/><circle cx="76" cy="160" r="1.6"/><circle cx="50" cy="176" r="1.6"/><circle cx="72" cy="128" r="1.6"/></g>`, sleeve: sleeve('#8E1B3A', 56, s => `<rect x="${armX(s) - 0.5}" y="148" width="14" height="4" fill="#F5BE2E"/>`) }) },
    { id: 'holi-tee', slot: 'top', name: 'Holi splash tee', price: 100, season: 'holi', color: '#F8F9FA', draw: () => ({ torso: `<path d="${TORSO}" fill="#F8F9FA"/><g opacity=".9"><circle cx="46" cy="112" r="8" fill="#E83E8C"/><circle cx="72" cy="104" r="6" fill="#FFC107"/><circle cx="66" cy="140" r="9" fill="#20C997"/><circle cx="44" cy="156" r="6" fill="#4C6EF5"/><circle cx="76" cy="166" r="5" fill="#7950F2"/><circle cx="54" cy="130" r="3" fill="#FFC107"/></g><path d="M52,90 Q60,98 68,90" fill="none" stroke="#CED4DA" stroke-width="3"/>`, sleeve: sleeve('#F8F9FA', 26, s => `<circle cx="${armX(s) + 7}" cy="108" r="3.5" fill="${s === 'l' ? '#E83E8C' : '#20C997'}"/>`) }) },
    { id: 'pumpkin-tee', slot: 'top', name: 'Pumpkin tee', price: 100, season: 'halloween', color: '#FF7518', draw: () => ({ torso: `<path d="${TORSO}" fill="#FF7518"/><path d="M46,124 l6,-6 6,6 Z M62,124 l6,-6 6,6 Z" fill="#2B1838"/><path d="M44,140 q16,14 32,0 l-4,4 -4,-4 -4,4 -4,-4 -4,4 -4,-4 -4,4 Z" fill="#2B1838"/><path d="M52,90 Q60,98 68,90" fill="none" stroke="#C95A0F" stroke-width="3"/>`, sleeve: sleeve('#FF7518', 26) }) },
    { id: 'kite-kurta', slot: 'top', name: 'Kite kurta', price: 120, season: 'sankranti', color: '#FAB005', draw: () => ({ torso: `<path d="M36,106 Q36,92 52,90 L68,90 Q84,92 84,106 L88,204 Q60,212 32,204 Z" fill="#FAB005"/><path d="M60,92 L60,124" stroke="#E67700" stroke-width="2"/><g transform="translate(66,150) rotate(15)"><path d="M0,-10 L8,0 L0,10 L-8,0 Z" fill="#1C7ED6"/><path d="M0,-10 L0,10 M-8,0 L8,0" stroke="#FFF" stroke-width="1"/></g><g transform="translate(46,176) rotate(-12)"><path d="M0,-7 L6,0 L0,7 L-6,0 Z" fill="#E5484D"/></g><path d="M66,160 q-6,10 -18,14" fill="none" stroke="#FFF" stroke-width="1" stroke-dasharray="2 2"/>`, sleeve: sleeve('#FAB005', 52) }) },
    /* bottoms */
    { id: 'jeans', slot: 'bottom', name: 'Jeans', price: 0, tint: true, draw: c => pants(c, 72, s => `<path d="M${legX(s) + 3},180 v60" stroke="${sh(c, 0.2)}" stroke-width="1.2"/>`) },
    { id: 'track', slot: 'bottom', name: 'Track pants', price: 0, tint: true, draw: c => pants(c, 74, s => `<rect x="${legX(s) + (s === 'l' ? 0 : 10)}" y="172" width="3" height="70" fill="#FFFFFFCC"/>`) },
    { id: 'shorts', slot: 'bottom', name: 'Shorts', price: 80, tint: true, draw: c => pants(c, 26) },
    { id: 'skirt', slot: 'bottom', name: 'Skirt', price: 100, tint: true, draw: c => ({ hip: `<path d="M43,162 L77,162 L86,212 Q60,220 34,212 Z" fill="${c}"/><path d="M48,170 L44,212 M60,170 V216 M72,170 L76,212" stroke="${sh(c, -0.2)}" stroke-width="1.5"/>` }) },
    { id: 'cargo', slot: 'bottom', name: 'Cargo pants', price: 120, color: '#6B6A3A', draw: () => pants('#6B6A3A', 72, s => `<rect x="${legX(s) + 1}" y="200" width="12" height="12" rx="2" fill="#57562E"/>`) },
    { id: 'gold-joggers', slot: 'bottom', name: 'Gold-stripe joggers', price: 220, plus: true, color: '#1B1B22', draw: () => pants('#1B1B22', 74, s => `<rect x="${legX(s) + (s === 'l' ? 0 : 10)}" y="172" width="4" height="70" fill="#F5BE2E"/>`) },
    /* shoes */
    { id: 'sneakers', slot: 'shoes', name: 'Sneakers', price: 0, tint: true, draw: c => ({ shoe: s => shoeAt(s, x => `<ellipse cx="${x}" cy="249" rx="12" ry="6.5" fill="${c}" stroke="#00000022"/><path d="M${x - 11},252 h22" stroke="#FFFFFF" stroke-width="2.5"/>`) }) },
    { id: 'chappal', slot: 'shoes', name: 'Chappals', price: 0, color: '#8A5A2B', draw: () => ({ shoe: s => shoeAt(s, x => `<ellipse cx="${x}" cy="252" rx="12" ry="3.5" fill="#8A5A2B"/><path d="M${x - 5},252 L${x},245 L${x + 5},252" stroke="#8A5A2B" stroke-width="2.5" fill="none"/>`) }) },
    { id: 'boots', slot: 'shoes', name: 'Boots', price: 120, color: '#5A3A22', draw: () => ({ shoe: s => shoeAt(s, x => `<rect x="${x - 8}" y="226" width="16" height="22" rx="4" fill="#5A3A22"/><ellipse cx="${x + 1}" cy="249" rx="12" ry="6" fill="#5A3A22"/><path d="M${x - 11},253 h24" stroke="#2E1D10" stroke-width="3"/>`) }) },
    { id: 'hightops', slot: 'shoes', name: 'High-tops', price: 150, color: '#E5484D', draw: () => ({ shoe: s => shoeAt(s, x => `<rect x="${x - 8}" y="234" width="16" height="14" rx="4" fill="#E5484D"/><ellipse cx="${x + 1}" cy="249" rx="12" ry="6" fill="#E5484D"/><path d="M${x - 11},253 h24" stroke="#FFFFFF" stroke-width="3"/><circle cx="${x - 3}" cy="240" r="3" fill="#FFF"/>`) }) },
    { id: 'glow', slot: 'shoes', name: 'Glow runners', price: 200, plus: true, color: '#B8F04A', draw: () => ({ shoe: s => shoeAt(s, x => `<ellipse cx="${x}" cy="249" rx="12.5" ry="6.5" fill="#1F2A14"/><path d="M${x - 12},252 h24" stroke="#B8F04A" stroke-width="3"/><path d="M${x - 6},246 l6,-3 l6,3" stroke="#B8F04A" stroke-width="2" fill="none"/>`) }) },
    /* hats */
    { id: 'cap', slot: 'hat', name: 'Cap', price: 60, tint: true, draw: c => ({ head: `<path d="M31,46 C30,22 90,22 89,46 Z" fill="${c}"/><path d="M60,46 L98,46 Q100,51 94,52 L60,50 Z" fill="${sh(c, -0.25)}"/><circle cx="60" cy="25" r="2.5" fill="${sh(c, -0.25)}"/>` }) },
    { id: 'beanie', slot: 'hat', name: 'Beanie', price: 60, tint: true, draw: c => ({ head: `<path d="M31,48 C29,20 91,20 89,48 Z" fill="${c}"/><rect x="29" y="42" width="62" height="10" rx="5" fill="${sh(c, -0.2)}"/><circle cx="60" cy="18" r="6" fill="${sh(c, 0.3)}"/>` }) },
    { id: 'santa-hat', slot: 'hat', name: 'Santa hat', price: 90, season: 'christmas', color: '#D7263D', draw: () => ({ head: `<path d="M31,46 C32,14 74,6 100,32 C86,24 74,28 89,46 Z" fill="#D7263D"/><rect x="28" y="39" width="64" height="12" rx="6" fill="#F4F4F0"/><circle cx="100" cy="34" r="7" fill="#F4F4F0"/>` }) },
    { id: 'reindeer', slot: 'hat', name: 'Reindeer antlers', price: 80, season: 'christmas', color: '#7A4A22', draw: () => ({ head: `<g fill="none" stroke="#7A4A22" stroke-width="4" stroke-linecap="round"><path d="M42,34 C38,22 30,16 26,6 M36,22 L26,22 M33,14 L40,8"/><path d="M78,34 C82,22 90,16 94,6 M84,22 L94,22 M87,14 L80,8"/></g><path d="M33,44 C40,32 80,32 87,44" stroke="#3B2A1A" stroke-width="5" fill="none" stroke-linecap="round"/>` }) },
    { id: 'halo-band', slot: 'hat', name: 'Gold headband', price: 180, plus: true, color: '#F5BE2E', draw: () => ({ head: `<path d="M33,44 C40,32 80,32 87,44" stroke="#F5BE2E" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M60,30 l3,6 6,1 -4.5,4 1,6 -5.5,-3 -5.5,3 1,-6 -4.5,-4 6,-1 Z" fill="#F5BE2E"/>` }) },
    { id: 'party-hat', slot: 'hat', name: 'Party hat', price: 70, season: 'newyear', color: '#7950F2', draw: () => ({ head: `<g transform="rotate(-10 60 30)"><path d="M42,34 L60,-14 L78,34 Z" fill="#7950F2"/><path d="M48,20 L72,20 M45,28 L75,28 M53,8 L67,8" stroke="#FFD43B" stroke-width="3"/><circle cx="60" cy="-15" r="5" fill="#FF6B9A"/></g>` }) },
    { id: 'witch-hat', slot: 'hat', name: 'Witch hat', price: 90, season: 'halloween', color: '#4B2A6A', draw: () => ({ head: `<ellipse cx="60" cy="40" rx="40" ry="8" fill="#2B1838"/><path d="M38,38 C44,18 52,-2 76,-14 C68,4 80,18 84,38 Z" fill="#4B2A6A"/><path d="M40,32 Q60,26 82,32 L83,38 Q60,32 39,38 Z" fill="#FF7518"/>` }) },
    /* eyewear */
    { id: 'glasses', slot: 'eyes', name: 'Glasses', price: 0, draw: () => ({ face: '<g fill="none" stroke="#2B2B33" stroke-width="2.4"><circle cx="50" cy="58" r="8"/><circle cx="70" cy="58" r="8"/><path d="M58,58 L62,58 M42,57 L34,55 M78,57 L86,55"/></g>' }) },
    { id: 'shades', slot: 'eyes', name: 'Sunglasses', price: 80, draw: () => ({ face: '<g><path d="M40,53 h18 v6 q-1,7 -9,7 q-8,0 -9,-7 Z M62,53 h18 v6 q-1,7 -9,7 q-8,0 -9,-7 Z" fill="#1C1C1C"/><path d="M58,55 h4" stroke="#1C1C1C" stroke-width="2.5"/><path d="M44,56 l4,0" stroke="#FFFFFF66" stroke-width="2" stroke-linecap="round"/></g>' }) },
    { id: 'star-shades', slot: 'eyes', name: 'Star shades', price: 150, plus: true, draw: () => ({ face: '<g fill="#F5BE2E" stroke="#B37F00" stroke-width="1.2"><path d="M50,48 l3,6 6.5,1 -4.7,4.4 1.2,6.4 -6,-3.2 -6,3.2 1.2,-6.4 -4.7,-4.4 6.5,-1 Z"/><path d="M70,48 l3,6 6.5,1 -4.7,4.4 1.2,6.4 -6,-3.2 -6,3.2 1.2,-6.4 -4.7,-4.4 6.5,-1 Z"/></g>' }) },
    /* extras */
    { id: 'garland', slot: 'extra', name: 'Marigold garland', price: 90, season: ['diwali', 'sankranti'], color: '#FF9F1C', draw: () => ({ neck: `<path d="M44,92 Q60,128 76,92" fill="none" stroke="#3F7A1E" stroke-width="1.6"/>${[[45,96],[48,104],[52,111],[56,116],[60,118],[64,116],[68,111],[72,104],[75,96]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${i % 2 ? '#FFD23F' : '#FF9F1C'}"/>`).join('')}` }) },
    { id: 'watch', slot: 'extra', name: 'Smartwatch', price: 70, draw: () => ({ arm: s => s === 'l' ? '<rect x="29" y="146" width="15" height="8" rx="2" fill="#20252E"/><rect x="32" y="147.5" width="9" height="5" rx="1" fill="#7FD3FF"/>' : '' }) },
    { id: 'backpack', slot: 'extra', name: 'Backpack', price: 120, color: '#F2B428', draw: () => ({ back: '<rect x="30" y="98" width="60" height="62" rx="14" fill="#C98F12"/>', neck: '<path d="M42,92 L44,150 M78,92 L76,150" stroke="#C98F12" stroke-width="5" stroke-linecap="round"/>' }) },
    { id: 'dupatta', slot: 'extra', name: 'Dupatta', price: 90, color: '#E8487A', draw: () => ({ neck: '<path d="M46,92 Q60,104 76,92 L82,150 Q78,156 74,150 L70,104 Q60,110 50,104 Z" fill="#E8487A" opacity=".92"/><path d="M74,150 l2,6 M78,150 l2,6" stroke="#F5BE2E" stroke-width="2"/>' }) },
    { id: 'medal', slot: 'extra', name: 'Gold medal', price: 200, plus: true, color: '#F5BE2E', draw: () => ({ neck: '<path d="M50,90 L60,118 L70,90" stroke="#E5484D" stroke-width="4" fill="none"/><circle cx="60" cy="124" r="8" fill="#F5BE2E" stroke="#B37F00" stroke-width="2"/><path d="M60,119 l1.6,3.3 3.6,.5 -2.6,2.5 .6,3.6 -3.2,-1.7 -3.2,1.7 .6,-3.6 -2.6,-2.5 3.6,-.5 Z" fill="#FFF3C4"/>' }) }
  ];
  const AV_BY = {}; AV.forEach(i => { AV_BY[i.id] = i; });

  /* ---------------- MOMO: how each item is earned ---------------- */
  const MOMO_LEVEL = { 'scarf': 2, 'cap-red': 3, 'hoodie-ink': 4, 'hero-cape': 5, 'crown': 6 };
  const MOMO_PLUS = ['angel-wings', 'headphones', 'dino-tail', 'flower-crown'];
  const MOMO_FREE = ['tee-momentum', 'sneakers-white', 'beanie-mint'];

  function momoRule(id) {
    if (M.Season && M.Season.gift('momo', id)) return { kind: 'free' };
    if (MOMO_FREE.includes(id)) return { kind: 'free' };
    if (MOMO_LEVEL[id]) return { kind: 'level', level: MOMO_LEVEL[id], name: E().LEVELS[MOMO_LEVEL[id] - 1].name };
    const it = M.Wardrobe.byId[id];
    return { kind: MOMO_PLUS.includes(id) ? 'plus' : 'shop', price: it ? it.price : 0 };
  }
  function avRule(id) { const it = AV_BY[id]; if (M.Season && M.Season.gift('avatar', id)) return { kind: 'free' }; return it.price === 0 ? { kind: 'free' } : { kind: it.plus ? 'plus' : 'shop', price: it.price }; }

  const curLevel = () => E().level(S().lifetime).n;
  function owned(who, id) {
    if (who === 'avatar') return avRule(id).kind === 'free' || (S().closet.owned || []).includes(id);
    const r = momoRule(id);
    return r.kind === 'free' || (r.kind === 'level' && curLevel() >= r.level) || (S().wardrobe.owned || []).includes(id);
  }
  /** What stands between the user and an item: null if they own it. */
  function lock(who, id) {
    if (owned(who, id)) return null;
    const r = who === 'avatar' ? avRule(id) : momoRule(id);
    if (r.kind === 'level') return { type: 'level', text: `Unlocks at level ${r.level} · ${r.name}` };
    if (r.kind === 'plus' && !E().plan.premium) return { type: 'plus', text: 'Plus exclusive', price: r.price };
    if (S().points < r.price) return { type: 'points', text: `${r.price} pts · need ${r.price - S().points} more`, price: r.price };
    return { type: 'buy', text: `${r.price} pts`, price: r.price, plus: r.kind === 'plus' };
  }
  function buy(who, id) {
    const l = lock(who, id);
    if (!l || l.type !== 'buy') return false;
    const name = who === 'avatar' ? AV_BY[id].name : M.Wardrobe.byId[id].name;
    M.Store.update(s => { const list = who === 'avatar' ? s.closet.owned : s.wardrobe.owned; if (!list.includes(id)) list.push(id); });
    M.Store.addPoints(-l.price, `Wardrobe: ${name}${who === 'momo' ? ' for MOMO' : ''}`, 'spend');
    if (M.Ledger) M.Ledger.spend(l.price, `Wardrobe: ${name}`);
    return true;
  }

  function normalizeAvatar(a) {
    a = Object.assign({}, a);
    if (!a.top || a.top[0] === '#') { a.topColor = a.top && a.top[0] === '#' ? a.top : (a.topColor || '#5468FF'); a.top = 'tee'; }
    if (!a.bottom || a.bottom[0] === '#') { a.bottomColor = a.bottom && a.bottom[0] === '#' ? a.bottom : (a.bottomColor || '#2B3040'); a.bottom = 'jeans'; }
    if (!a.shoes || a.shoes[0] === '#') { a.shoesColor = a.shoes && a.shoes[0] === '#' ? a.shoes : (a.shoesColor || '#F4F4F0'); a.shoes = 'sneakers'; }
    if (a.glasses === true && !a.eyes) a.eyes = 'glasses';
    if (!M.Avatar.HAIR_STYLES.includes(a.hairStyle)) a.hairStyle = 'short';
    return a;
  }
  function draw(slot, id, color) {
    const it = AV_BY[id];
    if (!it || it.slot !== slot) return {};
    return it.draw(color || it.color || '#5468FF');
  }

  M.Closet = {
    AV, AV_BY, MOMO_LEVEL, MOMO_PLUS, MOMO_FREE,
    AV_SLOTS: [{ id: 'top', name: 'Tops' }, { id: 'bottom', name: 'Bottoms' }, { id: 'shoes', name: 'Shoes' }, { id: 'hat', name: 'Hats' }, { id: 'eyes', name: 'Eyewear' }, { id: 'extra', name: 'Extras' }],
    OPTIONAL: ['hat', 'eyes', 'extra'],
    owned, lock, buy, draw, normalizeAvatar, momoRule, avRule,
    /** Seasonal items show only during their event, or once you own them. */
    visible(it) { return !it.season || (M.Season && M.Season.has(it.season)) || (S().closet.owned || []).includes(it.id); },
    /** MOMO's festival outfits show during their festival, or once you own them. */
    visibleMomo(it) { return !it.season || (M.Season && M.Season.has(it.season)) || (S().wardrobe.owned || []).includes(it.id) || Object.values(S().wardrobe.equipped || {}).includes(it.id); }
  };
})(window.Momentum = window.Momentum || {});
