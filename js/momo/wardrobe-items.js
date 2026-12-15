/* MOMO wardrobe catalogue.
   Each item is layered SVG drawn in MOMO-local coordinates, inserted into slot groups that
   live inside the animated rig, so clothes squash, stretch, wave and walk with MOMO:
     back  - behind the body (capes, hoods, wings)
     body  - clipped to the body silhouette (hoodies, pyjamas)
     arms  - rendered inside BOTH arm groups in arm-local coords (sleeves)
     feet  - rendered inside BOTH leg groups in leg-local coords (shoes)
     eyes / face / neck / head / ears - on top of the face
   Only one item per slot; `extra` layers ride along with the item. */
(function (M) {
  'use strict';
  const L = '#3E7316'; // MOMO outline colour, reused for a cohesive line weight

  function hoodie(main, dark, light) {
    return {
      back: `<path d="M12,156 C0,80 32,30 100,30 C168,30 200,80 188,156 Z" fill="${dark}" stroke="${L}" stroke-width="3"/>`,
      body: `<path d="M0,150 Q100,172 200,150 L200,230 L0,230 Z" fill="${main}"/>
             <path d="M0,150 Q100,172 200,150" fill="none" stroke="${dark}" stroke-width="5"/>
             <path d="M70,176 Q70,168 78,168 L122,168 Q130,168 130,176 L134,192 L66,192 Z" fill="${dark}" opacity=".55"/>
             <path d="M88,160 L86,178 M112,160 L114,178" stroke="${light}" stroke-width="3" stroke-linecap="round"/>
             <circle cx="86" cy="180" r="2.6" fill="${light}"/><circle cx="114" cy="180" r="2.6" fill="${light}"/>`,
      arms: `<path d="M-9.5,-5 L9.5,-5 L10,19 Q0,23 -10,19 Z" fill="${main}" stroke="${L}" stroke-width="2.5"/>
             <path d="M-10,16 Q0,21 10,16" stroke="${dark}" stroke-width="4" fill="none"/>`
    };
  }

  const ITEMS = [
    /* ---------- hoodies & body ---------- */
    { id: 'hoodie-violet', name: 'Violet hoodie', slot: 'body', cat: 'body', price: 120, color: '#7C5CFF', tags: ['cozy', 'cool', 'winter'],
      layers: hoodie('#7C5CFF', '#5B3FE0', '#E6E0FF') },
    { id: 'hoodie-tangerine', name: 'Tangerine hoodie', slot: 'body', cat: 'body', price: 120, color: '#FF8A3D', tags: ['cozy', 'halloween', 'music'],
      layers: hoodie('#FF8A3D', '#E0661C', '#FFE4CF') },
    { id: 'hoodie-ink', name: 'Midnight hoodie', slot: 'body', cat: 'body', price: 140, color: '#263046', tags: ['cozy', 'cool', 'music'],
      layers: hoodie('#2B3550', '#1B2236', '#B8F04A') },
    { id: 'pajamas', name: 'Star pyjamas', slot: 'body', cat: 'body', price: 90, color: '#5B8DEF', tags: ['cozy', 'sleep'],
      layers: {
        body: `<path d="M0,154 Q100,168 200,154 L200,230 L0,230 Z" fill="#6E9BF2"/>
               <path d="M100,160 L100,230" stroke="#4E79D6" stroke-width="3"/>
               <circle cx="100" cy="170" r="2.6" fill="#FFF6C9"/><circle cx="100" cy="182" r="2.6" fill="#FFF6C9"/>
               <g fill="#FFE27A"><path d="M66,170 l2,4.5 5,.6 -3.7,3.3 1,4.9 -4.3,-2.5 -4.3,2.5 1,-4.9 -3.7,-3.3 5,-.6Z"/>
               <path d="M138,176 l1.6,3.6 4,.5 -3,2.6 .8,3.9 -3.4,-2 -3.4,2 .8,-3.9 -3,-2.6 4,-.5Z"/>
               <circle cx="124" cy="164" r="1.8"/><circle cx="80" cy="186" r="1.8"/></g>
               <path d="M0,154 Q100,168 200,154" fill="none" stroke="#4E79D6" stroke-width="4"/>`,
        arms: `<path d="M-9.5,-5 L9.5,-5 L10,20 Q0,23 -10,20 Z" fill="#6E9BF2" stroke="${L}" stroke-width="2.5"/>
               <circle cx="0" cy="8" r="1.8" fill="#FFE27A"/>`
      } },
    { id: 'sweater-holiday', name: 'Holiday sweater', slot: 'body', cat: 'seasonal', price: 150, color: '#D7263D', tags: ['winter', 'cozy', 'festive'],
      layers: {
        body: `<path d="M0,150 Q100,168 200,150 L200,230 L0,230 Z" fill="#D7263D"/>
               <path d="M0,162 l10,-8 10,8 10,-8 10,8 10,-8 10,8 10,-8 10,8 10,-8 10,8 10,-8 10,8 10,-8 10,8 10,-8 10,8 10,-8 10,8 10,-8 10,8" fill="none" stroke="#FFF" stroke-width="3"/>
               <path d="M100,166 l12,18 h-7 l9,12 h-28 l9,-12 h-7 Z" fill="#2E9E4F"/><circle cx="100" cy="165" r="3" fill="#FFD43B"/>
               <circle cx="60" cy="182" r="3" fill="#FFF"/><circle cx="140" cy="182" r="3" fill="#FFF"/>`,
        arms: `<path d="M-9.5,-5 L9.5,-5 L10,20 Q0,23 -10,20 Z" fill="#D7263D" stroke="${L}" stroke-width="2.5"/>
               <path d="M-9,15 L9,15" stroke="#FFF" stroke-width="3"/>`
      } },
    { id: 'tee-momentum', name: 'Team MOMENTUM tee', slot: 'body', cat: 'body', price: 60, color: '#1F2A14', tags: ['sporty', 'cool'],
      layers: {
        body: `<path d="M0,152 Q100,166 200,152 L200,230 L0,230 Z" fill="#1F2A14"/>
               <path d="M84,186 L84,166 L100,180 L116,166 L116,186" fill="none" stroke="#B8F04A" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`,
        arms: `<path d="M-9.5,-5 L9.5,-5 L10,8 Q0,11 -10,8 Z" fill="#1F2A14" stroke="${L}" stroke-width="2.5"/>`
      } },

    /* ---------- head ---------- */
    { id: 'beanie-mint', name: 'Mint beanie', slot: 'head', cat: 'head', price: 50, color: '#5ED6B4', tags: ['cozy', 'winter', 'cool'], hidesSprout: true,
      layers: { head: `<path d="M36,64 C34,6 166,6 164,64 Z" fill="#5ED6B4" stroke="${L}" stroke-width="3"/>
        <path d="M60,22 L58,58 M80,14 L79,58 M100,12 L100,58 M120,14 L121,58 M140,22 L142,58" stroke="#43B896" stroke-width="3"/>
        <rect x="30" y="52" width="140" height="20" rx="10" fill="#43B896" stroke="${L}" stroke-width="3"/>
        <circle cx="100" cy="10" r="11" fill="#FFF6E0" stroke="${L}" stroke-width="3"/>` } },
    { id: 'beanie-berry', name: 'Berry beanie', slot: 'head', cat: 'head', price: 50, color: '#E8487A', tags: ['cozy', 'winter'], hidesSprout: true,
      layers: { head: `<path d="M36,64 C34,6 166,6 164,64 Z" fill="#E8487A" stroke="${L}" stroke-width="3"/>
        <path d="M60,22 L58,58 M80,14 L79,58 M100,12 L100,58 M120,14 L121,58 M140,22 L142,58" stroke="#C93062" stroke-width="3"/>
        <rect x="30" y="52" width="140" height="20" rx="10" fill="#C93062" stroke="${L}" stroke-width="3"/>
        <circle cx="100" cy="10" r="11" fill="#FFD6E3" stroke="${L}" stroke-width="3"/>` } },
    { id: 'cap-red', name: 'Sporty cap', slot: 'head', cat: 'head', price: 70, color: '#E5484D', tags: ['sporty', 'summer', 'cool'], hidesSprout: true,
      layers: { head: `<path d="M42,60 C40,12 160,12 158,60 Z" fill="#E5484D" stroke="${L}" stroke-width="3"/>
        <path d="M100,16 L100,58" stroke="#C2323A" stroke-width="3"/>
        <path d="M112,56 Q170,46 198,62 Q168,72 112,64 Z" fill="#C2323A" stroke="${L}" stroke-width="3"/>
        <circle cx="100" cy="16" r="5" fill="#C2323A" stroke="${L}" stroke-width="2"/>
        <path d="M60,40 Q70,30 82,32" stroke="#FFF" stroke-width="3" fill="none" stroke-linecap="round" opacity=".5"/>` } },
    { id: 'nightcap', name: 'Sleepy nightcap', slot: 'head', cat: 'head', price: 45, color: '#6E9BF2', tags: ['sleep', 'cozy'], hidesSprout: true,
      layers: { head: `<path d="M40,58 C44,20 90,6 130,14 C160,22 178,48 190,84 C172,64 158,52 150,50 C162,52 166,56 160,60 Z" fill="#6E9BF2" stroke="${L}" stroke-width="3"/>
        <rect x="36" y="48" width="128" height="18" rx="9" fill="#FFF6C9" stroke="${L}" stroke-width="3"/>
        <circle cx="190" cy="88" r="10" fill="#FFF6C9" stroke="${L}" stroke-width="3"/>` } },
    { id: 'crown', name: 'Tiny crown', slot: 'head', cat: 'fun', price: 160, color: '#FFC93C', tags: ['fancy', 'hero'],
      layers: { head: `<g transform="rotate(-10 100 20)"><path d="M70,36 L66,6 L84,20 L100,0 L116,20 L134,6 L130,36 Z" fill="#FFC93C" stroke="#B7820F" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="100" cy="24" r="4.5" fill="#E8487A"/><circle cx="82" cy="28" r="3" fill="#5ED6B4"/><circle cx="118" cy="28" r="3" fill="#5ED6B4"/></g>` } },
    { id: 'flower-crown', name: 'Flower crown', slot: 'head', cat: 'seasonal', price: 80, color: '#FF9CC2', tags: ['summer', 'spring', 'music', 'fancy'],
      layers: { head: `<path d="M38,56 Q100,26 162,56" fill="none" stroke="#3F8F3A" stroke-width="4"/>
        <g stroke="${L}" stroke-width="2">
        <circle cx="44" cy="52" r="8" fill="#FF9CC2"/><circle cx="66" cy="42" r="9" fill="#FFE27A"/><circle cx="88" cy="36" r="9" fill="#FFFFFF"/>
        <circle cx="112" cy="36" r="9" fill="#FF9CC2"/><circle cx="134" cy="42" r="9" fill="#C9B6FF"/><circle cx="156" cy="52" r="8" fill="#FFE27A"/></g>
        <g fill="#FFB800"><circle cx="44" cy="52" r="3"/><circle cx="66" cy="42" r="3"/><circle cx="88" cy="36" r="3"/><circle cx="112" cy="36" r="3"/><circle cx="134" cy="42" r="3"/><circle cx="156" cy="52" r="3"/></g>` } },
    { id: 'santa-hat', name: 'Festive hat', slot: 'head', cat: 'seasonal', price: 90, color: '#D7263D', tags: ['winter', 'festive'], hidesSprout: true,
      layers: { head: `<path d="M44,56 C48,14 110,0 150,20 C176,34 186,62 182,92 C172,70 162,56 152,50 Z" fill="#D7263D" stroke="${L}" stroke-width="3"/>
        <rect x="34" y="46" width="132" height="22" rx="11" fill="#FFFFFF" stroke="${L}" stroke-width="3"/>
        <circle cx="182" cy="96" r="11" fill="#FFFFFF" stroke="${L}" stroke-width="3"/>` } },
    { id: 'pumpkin-hat', name: 'Pumpkin hat', slot: 'head', cat: 'seasonal', price: 90, color: '#FF8A3D', tags: ['halloween', 'cozy'], hidesSprout: true,
      layers: { head: `<path d="M36,62 C30,14 82,8 100,12 C118,8 170,14 164,62 Z" fill="#FF8A3D" stroke="${L}" stroke-width="3"/>
        <path d="M70,16 C60,30 60,50 64,62 M100,12 L100,62 M130,16 C140,30 140,50 136,62" fill="none" stroke="#E0661C" stroke-width="3"/>
        <path d="M100,12 C98,2 104,-4 110,-6" fill="none" stroke="#4E7A1E" stroke-width="5" stroke-linecap="round"/>
        <path d="M106,2 C116,-8 130,-4 132,4 C122,8 112,8 106,2Z" fill="#7FCB2A" stroke="${L}" stroke-width="2"/>` } },

    /* ---------- ears ---------- */
    { id: 'headphones', name: 'Big headphones', slot: 'ears', cat: 'head', price: 110, color: '#2B3550', tags: ['music', 'cool'],
      layers: { ears: `<path d="M24,100 C20,10 180,10 176,100" fill="none" stroke="#2B3550" stroke-width="9" stroke-linecap="round"/>
        <path d="M24,100 C20,10 180,10 176,100" fill="none" stroke="#B8F04A" stroke-width="2.5" stroke-dasharray="3 9" stroke-linecap="round"/>
        <rect x="6" y="84" width="30" height="42" rx="14" fill="#2B3550" stroke="${L}" stroke-width="3"/>
        <rect x="164" y="84" width="30" height="42" rx="14" fill="#2B3550" stroke="${L}" stroke-width="3"/>
        <rect x="12" y="92" width="10" height="26" rx="5" fill="#B8F04A"/><rect x="178" y="92" width="10" height="26" rx="5" fill="#B8F04A"/>` } },

    /* ---------- eyes ---------- */
    { id: 'sunglasses', name: 'Cool shades', slot: 'eyes', cat: 'eyes', price: 80, color: '#1C1C1C', tags: ['summer', 'cool', 'music'],
      layers: { eyes: `<path d="M36,92 L24,86 M164,92 L176,86" stroke="#1C1C1C" stroke-width="4" stroke-linecap="round"/>
        <path d="M44,86 L96,86 L92,108 Q88,120 70,120 Q50,120 46,106 Z" fill="#1C1C1C" stroke="#1C1C1C" stroke-width="3" stroke-linejoin="round"/>
        <path d="M104,86 L156,86 L154,106 Q150,120 130,120 Q112,120 108,108 Z" fill="#1C1C1C" stroke="#1C1C1C" stroke-width="3" stroke-linejoin="round"/>
        <path d="M94,90 Q100,86 106,90" stroke="#1C1C1C" stroke-width="4" fill="none"/>
        <path d="M54,92 L64,92 L56,104" stroke="#FFFFFF" stroke-width="3" opacity=".45" fill="none" stroke-linecap="round"/>
        <path d="M114,92 L124,92 L116,104" stroke="#FFFFFF" stroke-width="3" opacity=".45" fill="none" stroke-linecap="round"/>` } },
    { id: 'heart-glasses', name: 'Heart glasses', slot: 'eyes', cat: 'fun', price: 70, color: '#FF4D79', tags: ['summer', 'fancy', 'music'],
      layers: { eyes: `<g fill="#FF4D79" fill-opacity=".8" stroke="#C81E50" stroke-width="3" stroke-linejoin="round">
        <path d="M70,120 L48,98 C38,86 50,72 62,80 L70,86 L78,80 C90,72 102,86 92,98 Z"/>
        <path d="M130,120 L108,98 C98,86 110,72 122,80 L130,86 L138,80 C150,72 162,86 152,98 Z"/></g>
        <path d="M94,92 L106,92" stroke="#C81E50" stroke-width="3"/>` } },
    { id: 'round-glasses', name: 'Bookworm specs', slot: 'eyes', cat: 'eyes', price: 60, color: '#8A5A2B', tags: ['smart', 'cozy', 'fancy'],
      layers: { eyes: `<g fill="#FFFFFF" fill-opacity=".12" stroke="#8A5A2B" stroke-width="4">
        <circle cx="70" cy="98" r="25"/><circle cx="130" cy="98" r="25"/></g>
        <path d="M95,96 Q100,90 105,96" stroke="#8A5A2B" stroke-width="4" fill="none"/>
        <path d="M45,94 L28,88 M155,94 L172,88" stroke="#8A5A2B" stroke-width="4" stroke-linecap="round"/>` } },

    /* ---------- face / neck ---------- */
    { id: 'mustache', name: 'Fancy mustache', slot: 'face', cat: 'fun', price: 40, color: '#3B2416', tags: ['fancy', 'funny'],
      layers: { face: `<path d="M100,124 C92,116 80,116 74,122 C68,128 60,128 56,122 C58,134 74,138 86,132 C92,129 97,127 100,128 C103,127 108,129 114,132 C126,138 142,134 144,122 C140,128 132,128 126,122 C120,116 108,116 100,124 Z" fill="#3B2416"/>` } },
    { id: 'clown-nose', name: 'Honk nose', slot: 'face', cat: 'fun', price: 30, color: '#E5484D', tags: ['funny'],
      layers: { face: `<circle cx="100" cy="120" r="9" fill="#E5484D" stroke="#A8242A" stroke-width="2"/><circle cx="97" cy="117" r="2.5" fill="#FFF" opacity=".7"/>` } },
    { id: 'bowtie', name: 'Bow tie', slot: 'neck', cat: 'fun', price: 50, color: '#7C5CFF', tags: ['fancy'],
      layers: { neck: `<path d="M100,160 L78,148 Q72,160 78,172 Z M100,160 L122,148 Q128,160 122,172 Z" fill="#7C5CFF" stroke="#4B2FC0" stroke-width="2.5" stroke-linejoin="round"/>
        <rect x="93" y="153" width="14" height="14" rx="4" fill="#5B3FE0" stroke="#4B2FC0" stroke-width="2"/>` } },
    { id: 'scarf', name: 'Knit scarf', slot: 'neck', cat: 'seasonal', price: 70, color: '#F2B428', tags: ['winter', 'cozy'],
      layers: { neck: `<path d="M34,150 Q100,170 166,150 L168,166 Q100,186 32,166 Z" fill="#F2B428" stroke="${L}" stroke-width="3"/>
        <path d="M128,166 L134,200 L150,198 L144,162 Z" fill="#E09A12" stroke="${L}" stroke-width="3"/>
        <path d="M134,200 L133,206 M140,199 L140,205 M146,198 L147,204" stroke="${L}" stroke-width="2"/>
        <path d="M50,160 L50,168 M70,164 L70,172 M90,166 L90,174 M110,166 L110,174" stroke="#E09A12" stroke-width="3"/>` } },

    /* ---------- feet ---------- */
    { id: 'sneakers-white', name: 'Comfy sneakers', slot: 'feet', cat: 'feet', price: 60, color: '#F4F4F0', tags: ['sporty', 'cool', 'summer'],
      layers: { feet: `<path d="M-18,27 Q-18,15 -6,14 L7,14 Q12,14 12,21 L12,29 Q12,33 7,33 L-14,33 Q-18,33 -18,27 Z" fill="#F4F4F0" stroke="${L}" stroke-width="2.5"/>
        <path d="M-18,29 L12,29" stroke="#C9CDD3" stroke-width="4"/>
        <path d="M-6,18 Q0,24 8,19" stroke="#E5484D" stroke-width="3" fill="none" stroke-linecap="round"/>` } },
    { id: 'rain-boots', name: 'Puddle boots', slot: 'feet', cat: 'feet', price: 70, color: '#FFC93C', tags: ['rain', 'winter'],
      layers: { feet: `<path d="M-11,4 L11,4 L12,29 Q12,33 7,33 L-15,33 Q-19,33 -19,28 Q-19,22 -11,20 Z" fill="#FFC93C" stroke="${L}" stroke-width="2.5"/>
        <rect x="-12" y="2" width="24" height="6" rx="3" fill="#E5A800" stroke="${L}" stroke-width="2"/>` } },
    { id: 'bunny-slippers', name: 'Bunny slippers', slot: 'feet', cat: 'fun', price: 65, color: '#FFD6E3', tags: ['cozy', 'sleep', 'funny'],
      layers: { feet: `<path d="M-12,14 C-16,0 -10,-4 -8,12 M2,14 C2,-2 8,-2 6,13" fill="#FFD6E3" stroke="${L}" stroke-width="2.5"/>
        <ellipse cx="-3" cy="25" rx="16" ry="10" fill="#FFD6E3" stroke="${L}" stroke-width="2.5"/>
        <circle cx="-9" cy="23" r="1.8" fill="#1C2614"/><circle cx="1" cy="23" r="1.8" fill="#1C2614"/><circle cx="-4" cy="27" r="2" fill="#FF7E8E"/>` } },

    /* ---------- back ---------- */
    { id: 'hero-cape', name: 'Superhero cape', slot: 'back', cat: 'back', price: 130, color: '#E5484D', tags: ['hero', 'fancy'],
      layers: {
        back: `<path d="M44,128 C14,160 -2,196 4,216 C40,206 70,214 100,208 C130,214 160,206 196,216 C202,196 186,160 156,128 Z" fill="#E5484D" stroke="${L}" stroke-width="3"/>
               <path d="M30,170 C24,186 20,200 22,210" stroke="#C2323A" stroke-width="4" fill="none"/><path d="M170,170 C176,186 180,200 178,210" stroke="#C2323A" stroke-width="4" fill="none"/>`,
        neck: `<circle cx="64" cy="150" r="6" fill="#FFC93C" stroke="#B7820F" stroke-width="2"/><circle cx="136" cy="150" r="6" fill="#FFC93C" stroke="#B7820F" stroke-width="2"/>`
      } },
    { id: 'backpack', name: 'Adventure backpack', slot: 'back', cat: 'back', price: 90, color: '#FFC93C', tags: ['sporty', 'adventure'],
      layers: {
        back: `<rect x="148" y="104" width="44" height="78" rx="16" fill="#FFC93C" stroke="${L}" stroke-width="3"/><rect x="8" y="104" width="44" height="78" rx="16" fill="#FFC93C" stroke="${L}" stroke-width="3"/>
               <rect x="178" y="130" width="16" height="28" rx="6" fill="#E5A800" stroke="${L}" stroke-width="2.5"/>`,
        body: `<path d="M58,118 Q56,150 62,186 M142,118 Q144,150 138,186" stroke="#E5A800" stroke-width="8" fill="none" stroke-linecap="round"/>
               <rect x="54" y="150" width="14" height="8" rx="2" fill="#8A6A10"/><rect x="132" y="150" width="14" height="8" rx="2" fill="#8A6A10"/>`
      } },
    { id: 'angel-wings', name: 'Fluffy wings', slot: 'back', cat: 'fun', price: 150, color: '#FFFFFF', tags: ['fancy', 'hero', 'funny'],
      layers: { back: `<g fill="#FFFFFF" stroke="#C9D3DC" stroke-width="3">
        <path d="M34,120 C0,90 -26,104 -24,124 C-34,132 -24,146 -12,144 C-18,156 -4,166 10,158 C14,170 30,168 36,152 Z"/>
        <path d="M166,120 C200,90 226,104 224,124 C234,132 224,146 212,144 C218,156 204,166 190,158 C186,170 170,168 164,152 Z"/></g>` } },
    { id: 'dino-tail', name: 'Dino costume tail', slot: 'back', cat: 'seasonal', price: 110, color: '#5ED6B4', tags: ['halloween', 'funny'],
      layers: { back: `<path d="M150,170 C180,176 204,190 226,206 C200,208 176,202 150,196 Z" fill="#5ED6B4" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M168,176 l6,-10 4,12 M188,184 l6,-9 3,12 M206,194 l6,-8 2,10" fill="#43B896" stroke="${L}" stroke-width="2.5" stroke-linejoin="round"/>`,
        head: `<path d="M64,30 l8,-14 8,12 M92,22 l8,-16 8,16 M120,26 l8,-12 8,14" fill="#5ED6B4" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>` } },
    /* festival outfits (free while their festival runs; season says which) */
    { id: 'marigold', name: 'Marigold garland', slot: 'neck', cat: 'seasonal', price: 90, color: '#FF9F1C', tags: ['festive', 'diwali'], season: ['diwali', 'sankranti'],
      layers: { neck: `<path d="M38,148 Q100,196 162,148" fill="none" stroke="#3F7A1E" stroke-width="3"/>
        <g stroke="${L}" stroke-width="1.6">${[[40,151,'#FF9F1C'],[52,161,'#FFD23F'],[64,169,'#FF9F1C'],[77,175,'#FFD23F'],[90,178,'#FF9F1C'],[103,179,'#FFD23F'],[116,177,'#FF9F1C'],[129,172,'#FFD23F'],[141,165,'#FF9F1C'],[152,157,'#FFD23F'],[161,149,'#FF9F1C']].map(([x,y,c]) => `<circle cx="${x}" cy="${y}" r="7.5" fill="${c}"/><circle cx="${x}" cy="${y}" r="2.6" fill="#E86A00" stroke="none"/>`).join('')}</g>
        <path d="M100,180 L100,200" stroke="#3F7A1E" stroke-width="3"/><circle cx="100" cy="204" r="6" fill="#E5484D" stroke="${L}" stroke-width="1.6"/>` } },
    { id: 'holi-paint', name: 'Holi colours', slot: 'face', cat: 'seasonal', price: 60, color: '#E83E8C', tags: ['festive', 'holi', 'funny'], season: 'holi',
      layers: { face: `<g opacity=".85"><path d="M50,98 c-8,-6 -6,-18 4,-18 c6,-8 18,-2 14,8 c8,4 2,16 -6,12 c-2,8 -14,6 -12,-2 Z" fill="#E83E8C"/>
        <path d="M140,94 c-6,-8 4,-18 12,-12 c8,-6 16,4 10,10 c6,8 -4,16 -10,10 c-6,6 -16,-2 -12,-8 Z" fill="#FFC107"/>
        <circle cx="132" cy="70" r="6" fill="#20C997"/><circle cx="64" cy="66" r="5" fill="#4C6EF5"/><circle cx="118" cy="148" r="7" fill="#7950F2"/><circle cx="76" cy="156" r="5" fill="#20C997"/></g>` } },
    { id: 'party-hat', name: 'Party hat', slot: 'head', cat: 'seasonal', price: 70, color: '#7950F2', tags: ['festive', 'newyear', 'fun'], season: 'newyear',
      layers: { head: `<g transform="rotate(-12 100 40)"><path d="M70,48 L100,-22 L130,48 Z" fill="#7950F2" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M80,26 L120,26 M74,40 L126,40 M88,8 L112,8" stroke="#FFD43B" stroke-width="5"/>
        <circle cx="100" cy="-24" r="8" fill="#FF6B9A" stroke="${L}" stroke-width="2.5"/><path d="M66,48 Q100,56 134,48" fill="none" stroke="${L}" stroke-width="3"/></g>` } },
    { id: 'witch-hat', name: 'Witch hat', slot: 'head', cat: 'seasonal', price: 90, color: '#4B2A6A', tags: ['halloween', 'spooky'], season: 'halloween', hidesSprout: true,
      layers: { head: `<ellipse cx="100" cy="50" rx="76" ry="13" fill="#2B1838" stroke="${L}" stroke-width="3"/>
        <path d="M62,48 C70,20 84,-8 120,-26 C108,-2 132,18 138,48 Z" fill="#4B2A6A" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M66,40 Q100,30 134,40 L136,48 Q100,38 64,48 Z" fill="#FF7518"/><rect x="92" y="34" width="14" height="12" rx="2" fill="none" stroke="#FFD43B" stroke-width="3"/>` } },
    { id: 'kite', name: 'Kite', slot: 'back', cat: 'seasonal', price: 80, color: '#1C7ED6', tags: ['festive', 'sankranti', 'sporty'], season: 'sankranti',
      layers: { back: `<path d="M168,128 C178,96 176,64 186,30" fill="none" stroke="#868E96" stroke-width="1.6" stroke-dasharray="3 3"/>
        <g transform="rotate(14 192 2)"><path d="M192,-40 L222,2 L192,44 L162,2 Z" fill="#1C7ED6" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M192,-40 L192,44 M162,2 L222,2" stroke="#FFD43B" stroke-width="3"/><path d="M192,-40 L222,2 L192,2 Z" fill="#F59F00"/>
        <path d="M192,44 q-8,10 0,16 q8,6 0,14" fill="none" stroke="#E5484D" stroke-width="3"/></g>` } },
  ];

  const byId = {};
  ITEMS.forEach(i => { byId[i.id] = i; });

  M.Wardrobe = {
    items: ITEMS,
    byId,
    SLOTS: ['back', 'body', 'neck', 'face', 'eyes', 'ears', 'head', 'feet'],
    CATS: [
      { id: 'all', name: 'All' }, { id: 'head', name: 'Hats & ears' }, { id: 'eyes', name: 'Eyewear' },
      { id: 'body', name: 'Tops' }, { id: 'feet', name: 'Shoes' }, { id: 'back', name: 'Backs' },
      { id: 'fun', name: 'Funny' }, { id: 'seasonal', name: 'Seasonal' }, { id: 'owned', name: 'Owned' }
    ],
    /** Turns {slot: itemId} into ordered layer strings per rig group. */
    compose(equipped) {
      const out = { back: '', body: '', arms: '', feet: '', neck: '', face: '', eyes: '', ears: '', head: '', hidesSprout: false };
      Object.keys(equipped || {}).forEach(slot => {
        const it = byId[equipped[slot]];
        if (!it) return;
        for (const k in it.layers) out[k] += it.layers[k];
        if (it.hidesSprout) out.hidesSprout = true;
      });
      return out;
    }
  };
})(window.Momentum = window.Momentum || {});
