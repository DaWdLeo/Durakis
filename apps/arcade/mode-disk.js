/* Modus-Disk fuer Spielmenues (ORBIT ARCADE). Nutzt /shared/orbit-wheel.js unveraendert.
   Fehlt der Baustein, bleiben die Knoepfe sichtbar. Gewaehlter Modus: durakis.public.arcade.<id>.mode */
(function () {
  var I = {
    one: '<circle cx="24" cy="16" r="7"/><path d="M11 40c1-8 6-12 13-12s12 4 13 12"/>',
    two: '<circle cx="17" cy="17" r="6"/><path d="M5 39c1-7 5-10 12-10s11 3 12 10"/><circle cx="32" cy="14" r="5"/><path d="M30 25c7 0 11 3 13 10"/>',
    cpu: '<rect x="12" y="12" width="24" height="24" rx="4"/><path d="M18 6v6M24 6v6M30 6v6M18 36v6M24 36v6M30 36v6M6 18h6M6 30h6M36 18h6M36 30h6"/>',
    easy: '<rect x="12" y="12" width="24" height="24" rx="4"/><path d="M18 6v6M30 6v6M18 36v6M30 36v6M6 18h6M6 30h6M36 18h6M36 30h6M20 24h8"/>',
    hard: '<rect x="12" y="12" width="24" height="24" rx="4"/><path d="M18 6v6M30 6v6M18 36v6M30 36v6M6 18h6M6 30h6M36 18h6M36 30h6M19 20l10 8M29 20l-10 8"/>'
  };
  window.ArcadeModeDisk = function (o) {
    if (!window.OrbitWheel) return null;
    var ov = document.getElementById(o.overlay), key = "durakis.public.arcade." + o.game + ".mode";
    var btns = o.modes.map(function (m) { return document.getElementById(m.btn); });
    var stage = document.createElement("div"); stage.className = "md-stage";
    var nm = document.createElement("div"); nm.className = "md-name";
    ov.insertBefore(nm, btns[0]); ov.insertBefore(stage, btns[0]);
    var start = 0; try { var s = localStorage.getItem(key); o.modes.forEach(function (m, i) { if (m.btn === s) start = i; }); } catch (e) {}
    var w = OrbitWheel.create({
      stage: stage, app: "arcade", config: { labels: true, half: false, fullWidth: false, step: 36, wrap: false, stageHeight: "250px", selScale: 1.3 },
      renderItem: function (m, i) { return { tile: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[m.icon] + '</svg>', label: btns[i].textContent }; },
      onSelect: function (i, m) { nm.textContent = btns[i].textContent; try { localStorage.setItem(key, m.btn); } catch (e) {} },
      onActivate: function (i) { btns[i].click(); }
    });
    w.setItems(o.modes, start); var c0 = w.cur(); nm.textContent = btns[c0 >= 0 ? c0 : start].textContent;
    ov.classList.add("md-on");
    btns.forEach(function (b) { b.classList.add("md-btn"); });
    function sync() {
      var vis = !ov.hidden && btns.some(function (b) { return !b.hidden; });
      stage.hidden = nm.hidden = !vis;
      if (vis) { var c = w.cur(); if (!(c >= 0)) c = start; w.setItems(o.modes, c); nm.textContent = btns[c].textContent; }
    }
    var mo = new MutationObserver(sync);
    mo.observe(ov, { attributes: true, attributeFilter: ["hidden"] });
    btns.forEach(function (b) { mo.observe(b, { attributes: true, attributeFilter: ["hidden"], childList: true, characterData: true, subtree: true }); });
    sync();
    return w;
  };
})();
