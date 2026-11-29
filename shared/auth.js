/* Durakis: local, deliberately bypassable UI gate. No server authentication. */
(() => {
  'use strict';
  const root = document.documentElement;
  const home = new URL('../', document.currentScript.src);
  const atHome = location.pathname === home.pathname || location.pathname === home.pathname + 'index.html';
  const key = 'durakis:ui-session:v1';
  if (atHome && new URLSearchParams(location.search).get('login') === '1') {
    try { sessionStorage.removeItem(key); } catch {}
    const clean = new URL(location.href); clean.searchParams.delete('login'); history.replaceState(null, '', clean.href);
  }
  const hashes = new Set([
    '9022f9e08d5010778a53d13f2aad7fe2ad460df1507ed4a6600aafb53f39bb89',
    '16a8bd48286db38b782c15d13dfcdb10921ee8af570196620cce608929d33d69',
    '706a50ff059ef168723383b3c67062dc7196dc66f0565c5c210a9e6ba59db93b'
  ]);
  const salt = Uint8Array.from('7728d1830dc7f73523fce9c329eb096f'.match(/../g), x => parseInt(x, 16));
  const active = () => { try { return sessionStorage.getItem(key) === '1'; } catch { return false; } };
  const lock = () => root.setAttribute('data-durakis-locked', '');
  const unlock = () => root.removeAttribute('data-durakis-locked');
  const style = document.createElement('style');
  style.textContent = 'html[data-durakis-locked] body > :not(#durakis-login){display:none!important} html[data-durakis-locked] body{height:auto!important;min-height:100dvh;overflow:auto!important} #durakis-login{width:min(100%,430px);margin:auto;padding:32px 24px;flex:1;display:flex;flex-direction:column;justify-content:center;gap:18px} #durakis-login form{display:grid;gap:16px} #durakis-login p{line-height:1.5} #durakis-login [role=status]{min-height:1.5em} #durakis-login[hidden]{display:none!important}';
  document.head.append(style);
  if (!active()) { lock(); if (!atHome) location.replace(home.href); } else { unlock(); }
  function logout() { try { sessionStorage.removeItem(key); } catch {} lock(); location.replace(home.href); }
  async function verify(name, password) {
    const raw = new TextEncoder().encode(name.trim().toLowerCase() + '\0' + password);
    const k = await crypto.subtle.importKey('raw', raw, 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000}, k, 256);
    return hashes.has(Array.from(new Uint8Array(bits), b=>b.toString(16).padStart(2,'0')).join(''));
  }
  document.addEventListener('DOMContentLoaded', () => {
    if (!atHome) { if (!active()) location.replace(home.href); return; }
    const panel = document.getElementById('durakis-login');
    if (!panel) return;
    const form = panel.querySelector('form'), status = panel.querySelector('[role=status]'), button = form.querySelector('button');
    button.disabled = false;
    status.textContent = '';
    const actions = document.querySelector('.head-actions');
    const out = document.createElement('button'); out.type = 'button'; out.textContent = 'Abmelden'; out.addEventListener('click', logout); actions.append(out);
    function sync() { const on = active(); panel.hidden = on; if(on) unlock(); else lock(); }
    form.addEventListener('submit', async e => {
      e.preventDefault(); button.disabled = true; status.textContent = 'Anmeldung wird geprüft …';
      try {
        if (!await verify(form.elements.username.value, form.elements.password.value)) { status.textContent = 'Benutzername oder Passwort falsch.'; form.elements.password.value = ''; return; }
        sessionStorage.setItem(key,'1'); form.reset(); status.textContent = ''; sync();
      } catch { status.textContent = 'Anmeldung nicht verfügbar. Bitte HTTPS und Browserspeicher prüfen.'; }
      finally { button.disabled = false; }
    });
    window.addEventListener('pageshow', sync); sync();
  });
  window.addEventListener('pageshow', () => { if (!active() && !atHome) { lock(); location.replace(home.href); } });
})();
