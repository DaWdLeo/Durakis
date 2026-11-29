/* OPEN ORBIT: native, user-initiated fullscreen for independent pages. */
(() => {
  'use strict';
  const d = document, root = d.documentElement;
  const buttons = Array.from(d.querySelectorAll('[data-orbit-fullscreen]'));
  if (!buttons.length) return;
  const expand = 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5';
  const collapse = 'M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5';
  const active = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
  const enter = () => typeof root.requestFullscreen === 'function' && d.fullscreenEnabled !== false
    ? root.requestFullscreen : typeof root.webkitRequestFullscreen === 'function' && d.webkitFullscreenEnabled !== false
      ? root.webkitRequestFullscreen : null;
  let busy = false;
  function sync() {
    const on = active(), supported = on || !!enter();
    for (const b of buttons) {
      const label = on ? 'Vollbild beenden' : 'Vollbild einschalten';
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', supported ? label : 'Vollbild nicht verfügbar');
      b.title = supported ? label : 'Dieser Browser unterstützt hier kein Vollbild.';
      b.disabled = !supported || busy;
      b.querySelector('span').textContent = on ? 'Beenden' : 'Vollbild';
      b.querySelector('path').setAttribute('d', on ? collapse : expand);
    }
  }
  async function toggle() {
    if (busy) return;
    const on = active();
    const fn = on ? (d.fullscreenElement ? d.exitFullscreen : d.webkitExitFullscreen) : enter();
    if (typeof fn !== 'function') return;
    busy = true;
    sync();
    try {
      // Request synchronously in the click handler to preserve user activation.
      await fn.call(on ? d : root);
    } catch {
      window.alert('Vollbild konnte nicht umgeschaltet werden. Bitte prüfe die Browser-Einstellungen.');
    } finally {
      busy = false;
      sync();
    }
  }
  for (const b of buttons) b.addEventListener('click', toggle);
  d.addEventListener('fullscreenchange', sync);
  d.addEventListener('webkitfullscreenchange', sync);
  window.addEventListener('pageshow', sync);
  sync();
})();
