/* Auto-update: every release carries a build stamp. If the published page has a different stamp,
   reload (or offer a one-tap update if the person is busy typing). Same link forever. */
(function () {
  if (location.protocol !== 'https:') return;
  const meta = document.querySelector('meta[name="app-build"]');
  if (!meta) return;
  const mine = meta.content;
  let shown = false, checking = false;
  const busy = () => {
    const a = document.activeElement;
    return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.value) || !!document.querySelector('.sheet.open, .sheet[open], [role="dialog"]:not([hidden]) input:focus');
  };
  function offer() {
    if (shown) return; shown = true;
    const bar = document.createElement('div');
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9999;display:flex;gap:12px;align-items:center;background:#1F2A14;color:#F2F4EC;padding:10px 12px 10px 16px;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.3);font:600 14px/1.3 system-ui,sans-serif;max-width:calc(100% - 24px)';
    bar.innerHTML = '<span>A new version is ready</span><button type="button" style="border:0;border-radius:10px;padding:8px 14px;background:#B6EE55;color:#13220A;font:700 14px system-ui,sans-serif;cursor:pointer">Update</button>';
    bar.querySelector('button').addEventListener('click', () => location.reload());
    document.body.appendChild(bar);
  }
  async function check() {
    if (checking || !navigator.onLine) return; checking = true;
    try {
      const r = await fetch(location.pathname + '?build=' + Date.now(), { cache: 'no-store' });
      if (r.ok) {
        const m = (await r.text()).match(/<meta name="app-build" content="([^"]+)"/);
        if (m && m[1] !== mine) {
          if (navigator.serviceWorker) { try { const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) { /* ignore */ } }
          if (document.hidden || !busy()) location.reload(); else offer();
        }
      }
    } catch (e) { /* offline: try again later */ }
    checking = false;
  }
  setTimeout(check, 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  window.addEventListener('online', check);
  setInterval(check, 10 * 60 * 1000);
})();
