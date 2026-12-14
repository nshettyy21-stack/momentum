// Renders the MOMENTUM app icons (PNG) from the brand mark. Usage: node tools/make-icons.js
const { chromium } = require('playwright'); const path = require('path');
const mark = (pad, bg, r) => `<html><body style="margin:0"><div style="width:512px;height:512px;background:${bg};border-radius:${r}px;display:grid;place-items:center">
<svg viewBox="0 0 40 40" style="width:${512 - pad * 2}px;height:${512 - pad * 2}px"><path d="M20,7 C31,7 36,14 36,23 C36,32 29,36 20,36 C11,36 4,32 4,23 C4,14 9,7 20,7 Z" fill="#A8E34B" stroke="#161C12" stroke-width="2"/><path d="M20,7 C19,4 21,2 23,1" stroke="#161C12" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M22.5,2.5 C25,0.5 28,1.5 28.5,3.5 C26,5 23.5,4.5 22.5,2.5 Z" fill="#5E9E1A"/><circle cx="14.5" cy="21" r="2.6" fill="#161C12"/><circle cx="25.5" cy="21" r="2.6" fill="#161C12"/><circle cx="15.3" cy="20.1" r=".8" fill="#fff"/><circle cx="26.3" cy="20.1" r=".8" fill="#fff"/><ellipse cx="10.5" cy="25.5" rx="2.2" ry="1.3" fill="#FF9DB0" opacity=".7"/><ellipse cx="29.5" cy="25.5" rx="2.2" ry="1.3" fill="#FF9DB0" opacity=".7"/><path d="M16.5,27 Q20,30 23.5,27" stroke="#161C12" stroke-width="2" fill="none" stroke-linecap="round"/></svg></div></body></html>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 512, height: 512 } });
  const out = n => path.join(__dirname, '..', 'icons', n);
  await p.setContent(mark(70, '#F2F4EC', 112)); await p.screenshot({ path: out('icon-512.png'), omitBackground: true });
  await p.setContent(mark(120, '#F2F4EC', 0)); await p.screenshot({ path: out('icon-maskable-512.png') });
  await p.setViewportSize({ width: 512, height: 512 });
  await p.setContent(mark(70, '#F2F4EC', 112)); await p.screenshot({ path: out('icon-192-big.png'), omitBackground: true });
  await b.close();
})();
