/* Easter egg: tap the version line at the bottom of Account 7 times (like Android's hidden developer
   menu) to open "The story of MOMENTUM": the goal, the vision, who made it, with confetti and a MOMO cheer. */
(function (M) {
  'use strict';
  const $ = id => document.getElementById(id);
  let taps = 0, timer = null;

  const STORY = `
    <div class="about-hero"><div class="about-momo" aria-hidden="true">🌱</div><p class="about-found">You found the secret page! 🎉</p></div>
    <h3>Our goal</h3>
    <p>Make looking after yourself feel light. Small daily steps, medicines on time, and real rewards for showing up.</p>
    <h3>Why we built it</h3>
    <p>Most of us already know what's good for us. The hard part is doing it every day. MOMENTUM makes the first tiny step easy, celebrates it, and never shames you for a missed day.</p>
    <h3>Our vision</h3>
    <p>A kind companion in every pocket in India that helps people, and the people who care for them, build healthy routines that last.</p>
    <h3>What we believe</h3>
    <ul>
      <li><b>Kind, not pushy.</b> Rest days count. No guilt.</li>
      <li><b>Safe with medicines.</b> Points never reward extra doses.</li>
      <li><b>Private by default.</b> Your data is yours, and you can delete it any time.</li>
      <li><b>Worth it.</b> Points turn into real cashback and food offers.</li>
    </ul>
    <h3>Made by</h3>
    <p><b>Naamier Shettyy</b>, founder, who designed and built MOMENTUM.<br>With <b>MOMO</b>, chief motivation officer. 🌱</p>
    <p class="small muted">Say hi: <a class="link" href="mailto:nshettyy21@gmail.com">nshettyy21@gmail.com</a></p>
    <p class="small muted about-ver"></p>`;

  function confetti() {
    if (document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const host = document.createElement('div'); host.className = 'confetti'; host.setAttribute('aria-hidden', 'true');
    const colors = ['#A8E34B', '#F5BE2E', '#5B6FE0', '#E8487A', '#5ED6B4', '#FF8A3D'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + 'vw'; c.style.background = colors[i % colors.length];
      c.style.animationDelay = (Math.random() * .4) + 's'; c.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
      c.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px'); c.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      host.appendChild(c);
    }
    document.body.appendChild(host); setTimeout(() => host.remove(), 3600);
  }

  function openStory() {
    const n = document.createElement('div'); n.className = 'about'; n.innerHTML = STORY;
    const b = document.querySelector('meta[name="app-build"]');
    n.querySelector('.about-ver').textContent = `MOMENTUM 1.0 · build ${b ? b.content.slice(0, 7) : 'dev'}`;
    M.UI.sheet('The story of MOMENTUM', { node: n });
    confetti();
    if (M.Sound) M.Sound.play('yay');
    if (M.Today && M.Today.brain) M.Today.brain.emote('celebrating', { line: 'You found my secret! 🌱', duration: 3000 });
    try { M.Store.update(s => { s.habits = s.habits || {}; s.habits.secret = s.habits.secret || M.util.today(); }); } catch (e) { /* ignore */ }
  }

  function tap() {
    taps++; clearTimeout(timer); timer = setTimeout(() => { taps = 0; }, 1800);
    if (M.Sound) M.Sound.play('note', taps);
    if (taps >= 7) { taps = 0; openStory(); return; }
    if (taps >= 4) M.UI.toast(`${7 - taps} more tap${7 - taps === 1 ? '' : 's'}…`);
  }

  M.About = {
    open: openStory,
    init() {
      const v = $('about-ver'); if (!v) return;
      const b = document.querySelector('meta[name="app-build"]');
      v.textContent = `MOMENTUM · version 1.0${b && b.content !== 'dev' ? ' (' + b.content.slice(0, 7) + ')' : ''}`;
      v.addEventListener('click', tap);
    }
  };
})(window.Momentum = window.Momentum || {});
