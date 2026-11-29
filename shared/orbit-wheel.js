/* ORBIT Rad 1.5.1 – gemeinsamer Baustein für alle Räder (Launcher, Signal News, künftige Apps).
   Mechanik und Geometrie stammen 1:1 aus dem Rad-Launcher (Teilrad am unteren Rand, Auswahl oben in der Mitte).

   Layout bearbeiten:  /config/wheel.json
     "standard"            gilt für alle Räder
     "apps": { "<name>": {…} }   Abweichungen für einzelne Apps (überschreiben nur die genannten Werte)
   Farben: CSS-Variablen --ow-* (Standard in orbit-wheel.css, Apps überschreiben sie für ihr Rad)

   Verwendung:
     var w = OrbitWheel.create({ stage, app: "signal-news", renderItem(it,i) -> {tile: Node|String(HTML), label: String},
                                 onSelect(i, it, first), onActivate(i, it) });
     w.setItems(liste, startIndex);  w.go(i);  w.stepBy(±1);  w.cur();  w.rot();  w.relayout();

   legacy: true  → exakt der Aufbau des früheren Launcher-Rads (IDs #disc/#ticks/#items, Gradient #dg,
                   Klassen .item/.tile/.lab, .drag, Farben als SVG-Attribute). Damit greifen ältere Skripte
                   wie orbit-bg.js (Transparenz, Hintergrund) weiterhin.
*/
(function () {
  "use strict";
  if (window.OrbitWheel) return;

  var DEFAULTS = {
    paper: false, mirror: false,
    stageHeight: "clamp(300px,78vw,56vh)", // Höhe der Radfläche (CSS-Wert)
    step: "auto",        // Winkel je Eintrag in Grad; "auto" = 360 / Anzahl (Einträge füllen den ganzen Kreis)
    refStep: 30,         // unterhalb dieses Winkels werden die Kacheln anteilig kleiner
    wrap: true,          // true = Rad läuft rundum, false = Anfang und Ende (Listen wie Nachrichten)
    projection: "build", // Launcher: "none" | "cone" (Lichtkegel) | "build" (Kegel + Aufbau) | "tilt" (wie build, Tafel geneigt)
    half: false,
    visibleCount: 0,     // nur mit half: so viele Einträge vollständig sichtbar (z. B. 5); Radius und Höhe werden daraus berechnet, 0 = Halbrad mit halber Breite         // true = Halbrad: Mittelpunkt am unteren Rand, Bogen über die volle Breite, Höhe automatisch
    fullWidth: false,    // true = Radius so wählen, dass der Außenrand die volle Breite füllt (radiusMaxW/radiusDivH werden dann ignoriert)
    radiusMaxW: 0.5,     // Radius höchstens Bühnenbreite × Wert
    radiusDivH: 1.55,    // … und höchstens Bühnenhöhe ÷ Wert
    tileFactor: 0.38,    // Kachelgröße = Radius × Wert (begrenzt durch tileMin/tileMax)
    tileMin: 58, tileMax: 150,
    topGap: 8,           // Abstand der gewählten Kachel zum oberen Rand der Radfläche (px, zusätzlich 1,2 × Kachel)
    selScale: 1.5,       // Vergrößerung der gewählten Kachel
    visible: 2.6,        // sichtbare Einträge je Seite
    fade: 0.9,           // Breite des Ausblendbereichs (in Einträgen)
    labels: true,        // Beschriftung unter den Kacheln (false = alle Infos nur oberhalb des Rads)
    labelFactor: 0.17, labelMin: 12, // Beschriftung unter der Kachel
    rimFactor: 1.15,     // Außenrand des Rads = Radius + Kachel × Wert
    ticks: 4,            // Teilstriche je Eintrag
    pointer: true,       // Zeiger-Dreieck oben
    track: true,         // gestrichelte Laufbahn
    snapMs: 300, snapPerStep: 90, // Einrast-Animation
    fling: 0.22, flingMax: 5,     // Schwung nach dem Loslassen
    tapTolerance: 12,    // px Bewegung, die noch als Antippen zählt
    click: true          // Klickgeräusch (orbit-click.js), falls vorhanden
  };

  var cfgPromise = null;
  function loadConfig() {
    if (!cfgPromise) {
      cfgPromise = Promise.resolve({"standard":{},"apps":{"open-top":{"paper":true,"mirror":true,"step":14,"wrap":true,"flingMax":2,"snapMs":240,"snapPerStep":0},"open-bottom":{"paper":true,"mirror":false,"step":14,"wrap":false,"flingMax":2,"snapMs":240,"snapPerStep":0}}});
    }
    return cfgPromise;
  }
  function pick(src) {   // nur bekannte Schlüssel mit passendem Typ übernehmen
    var out = {};
    if (!src || typeof src !== "object") return out;
    Object.keys(DEFAULTS).forEach(function (k) {
      var v = src[k], d = DEFAULTS[k];
      if (v === undefined) return;
      if (k === "step") { if (v === "auto" || (typeof v === "number" && v > 2 && v <= 180)) out[k] = v; return; }
      if (typeof v === typeof d) out[k] = v;
    });
    return out;
  }
  function mod(a, n) { return ((a % n) + n) % n; }
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SVGNS = "http://www.w3.org/2000/svg";

  function Wheel(o) {
    var self = this;
    this.o = o; this.app = o.app || "";
    this.cfg = Object.assign({}, DEFAULTS, pick(o.config));
    var st = this.stage = o.stage;
    st.classList.add("ow-stage");
    st.style.visibility = "hidden";
    this.legacy = !!o.legacy;
    this.disc = document.createElementNS(SVGNS, "svg"); this.disc.setAttribute("class", "ow-disc"); this.disc.setAttribute("aria-hidden", "true");
    this.ticksEl = document.createElementNS(SVGNS, "svg"); this.ticksEl.setAttribute("class", "ow-ticks"); this.ticksEl.setAttribute("aria-hidden", "true");
    this.itemsEl = document.createElement("div"); this.itemsEl.className = "ow-items"; this.itemsEl.setAttribute("role", "listbox");
    if (this.legacy) { this.disc.id = "disc"; this.ticksEl.id = "ticks"; this.itemsEl.id = "items"; this.itemsEl.setAttribute("aria-label", "Apps"); }
    st.append(this.disc, this.ticksEl, this.itemsEl);
    this.items = []; this.els = []; this.N = 0; this.rotV = 0; this.curI = -1; this.selEl = null;
    this.W = 0; this.H = 0; this.R = 0; this.cx = 0; this.cy = 0; this.stepDeg = 30; this.base = 80;
    this.anim = null; this.drag = null;
    this.applyHeight();
    this.bind();
    var shown = false, reveal = function () { if (!shown) { shown = true; st.style.visibility = ""; self.layout(); } };
    loadConfig().then(function (c) {
      self.cfg = Object.assign({}, DEFAULTS, pick(c.standard), pick(c.apps && c.apps[self.app]), pick(o.config));
      self.applyHeight(); self.layout(); reveal();
      if (o.onConfig) o.onConfig(self.cfg);
    });
    setTimeout(reveal, 400);   // nie länger als 0,4 s unsichtbar
    if ("ResizeObserver" in window) new ResizeObserver(function () { self.layout(); }).observe(st);
    else window.addEventListener("resize", function () { self.layout(); });
  }

  Wheel.prototype.applyHeight = function () { this.stage.style.setProperty("--ow-h", this.cfg.stageHeight); };

  Wheel.prototype.setItems = function (items, at) {
    var self = this;
    this.items = items || []; this.N = this.items.length;
    this.itemsEl.textContent = ""; this.els = [];
    this.items.forEach(function (it, i) {
      var r = self.o.renderItem(it, i) || {};
      var lg = self.legacy;
      var d = document.createElement("div"); d.className = lg ? "item ow-item" : "ow-item"; d.setAttribute("role", "option"); d.dataset.i = i; d.setAttribute("aria-label",r.label || String(i+1));
      var t = document.createElement("div"); t.className = lg ? "tile ow-tile" : "ow-tile";
      if (typeof r.tile === "string") t.innerHTML = r.tile; else if (r.tile) t.appendChild(r.tile);
      var l = document.createElement("div"); l.className = lg ? "lab ow-lab" : "ow-lab"; l.textContent = r.label || "";
      d.append(t, l); self.itemsEl.appendChild(d); self.els.push(d);
    });
    this.rotV = Math.max(0, Math.min(this.N - 1, at || 0)); this.curI = -1; this.selEl = null;
    this.layout();
  };

  /* Geometrie: Rad-Mittelpunkt unter der Auswahl, Radius aus der Bühnengröße */
  Wheel.prototype.layout = function () {
    var c = this.cfg, st = this.stage;
    this.W = st.clientWidth; this.H = st.clientHeight;
    if (!this.W || !this.H || !this.N) { this.disc.innerHTML = ""; this.ticksEl.innerHTML = ""; return; }
    this.stepDeg = c.step === "auto" ? 360 / this.N : c.step;
    if(c.paper){
      this.base=Math.max(44,Math.min(64,(this.W-18)/6.7));
      this.R=Math.max(1,(this.W/2-this.base/2-10)/Math.sin(2*this.stepDeg*Math.PI/180));
      this.cx=this.W/2;
      var h=Math.ceil(this.base*1.3+this.R*(1-Math.cos(2*this.stepDeg*Math.PI/180))+12);
      st.style.setProperty("--ow-h",h+"px"); this.H=h;
      this.cy=this.base*.65+6+this.R;
      st.classList.add("ow-paper","ow-nolabels");
      st.style.setProperty("--b",this.base+"px");
      this.buildDisc();this.update();return;
    }
    var sf = Math.min(1, this.stepDeg / c.refStep);
    this.cyHalf = null;
    if (c.half && c.visibleCount > 0) {   // Halbrad mit fester Anzahl sichtbarer Einträge
      var kk = Math.max(1, Math.floor(c.visibleCount / 2)), ang = Math.min(kk * this.stepDeg * Math.PI / 180, Math.PI / 2), sk = Math.sin(ang);
      var kL = c.labels ? 0.75 : 0.5;   // halbe Breite von Kachel bzw. Beschriftung (max. 1,5 × Kachel)
      var edge = this.W / 2 - 8, rr = edge / (sk + kL * c.tileFactor * sf);
      this.base = Math.max(c.tileMin, Math.min(c.tileMax, rr * c.tileFactor)) * sf;
      this.R = Math.max(40, (edge - kL * this.base) / sk);
      var lab = c.labels ? Math.max(c.labelMin, this.base * c.labelFactor) * 1.5 + 6 : 0;
      var want2 = Math.round(this.R * (1 - Math.cos(ang)) + c.rimFactor * this.base + this.base / 2 + lab + 24);
      if (Math.abs(this.H - want2) > 1) { st.style.setProperty("--ow-h", want2 + "px"); this.H = want2; }
      this.cyHalf = this.H - (this.base / 2 + lab + 8) + this.R * Math.cos(ang);
    } else if (c.half) {        // Halbrad: Außenrand = halbe Breite, Mittelpunkt auf der Unterkante
      var rim0 = this.W / 2 - 1, r1 = rim0 / (1 + c.rimFactor * c.tileFactor * sf);
      this.base = Math.max(c.tileMin, Math.min(c.tileMax, r1 * c.tileFactor)) * sf;
      this.R = Math.max(40, rim0 - c.rimFactor * this.base);
      var want = Math.round(rim0 + 16);   // Platz für Rand und Zeiger
      if (Math.abs(this.H - want) > 1) { st.style.setProperty("--ow-h", want + "px"); this.H = want; }
    } else if (c.fullWidth) {   // Außenrand (Radius + Rand) = halbe Breite
      var r0 = (this.W / 2) / (1 + c.rimFactor * c.tileFactor * sf);
      this.base = Math.max(c.tileMin, Math.min(c.tileMax, r0 * c.tileFactor)) * sf;
      this.R = Math.max(40, this.W / 2 - c.rimFactor * this.base);
    } else {
      this.R = Math.min(this.W * c.radiusMaxW, this.H / c.radiusDivH);
      this.base = Math.max(c.tileMin, Math.min(c.tileMax, this.R * c.tileFactor)) * sf;
    }
    this.cx = this.W / 2; this.cy = c.half ? (this.cyHalf != null ? this.cyHalf : this.H) : this.base * 1.2 + c.topGap + this.R;
    st.classList.toggle("ow-nolabels", !c.labels);
    st.style.setProperty("--b", this.base + "px");
    st.style.setProperty("--lf", Math.max(c.labelMin, this.base * c.labelFactor) + "px");
    this.buildDisc(); this.update();
  };

  Wheel.prototype.buildDisc = function () {
    var c = this.cfg, cx = this.cx, cy = this.cy, W = this.W, H = this.H;
    if(c.paper){
      this.disc.setAttribute("viewBox","0 0 "+W+" "+H);
      this.disc.innerHTML='<circle cx="'+cx+'" cy="'+(c.mirror?H-cy:cy)+'" r="'+this.R+'" fill="none" stroke="var(--stone)" stroke-width="1"/>';
      this.ticksEl.innerHTML="";return;
    }
    var rim = this.R + this.base * c.rimFactor, maj = "", mnr = "", k, a;
    var nt = Math.round(360 / this.stepDeg) * c.ticks, ro = rim - 8, i1 = ro - 14, i2 = ro - 7;
    for (k = 0; k < nt; k++) {
      a = k * this.stepDeg / c.ticks * Math.PI / 180;
      var s = Math.sin(a), co = Math.cos(a), r1 = (k % c.ticks === 0) ? i1 : i2;
      var seg = "M" + (cx + ro * s).toFixed(1) + " " + (cy - ro * co).toFixed(1) + "L" + (cx + r1 * s).toFixed(1) + " " + (cy - r1 * co).toFixed(1);
      if (k % c.ticks === 0) maj += seg; else mnr += seg;
    }
    var ny = cy - rim;
    if (this.legacy) {   // wie früher: Farben als Attribute (von außen per CSS überschreibbar), feste IDs
      var cs = getComputedStyle(this.stage), v = function (n, d) { return (cs.getPropertyValue(n) || "").trim() || d; };
      var top = v("--ow-disc-top", "#14232E"), bot = v("--ow-disc-bottom", "#0D1822"), line = v("--ow-line", "#293C48"),
          tk = v("--ow-tick", "#293C48"), tkm = v("--ow-tick-major", "#4A6578"), acc = v("--ow-accent", "#74C7C2");
      this.disc.setAttribute("viewBox", "0 0 " + W + " " + H);
      this.disc.innerHTML = '<defs><linearGradient id="dg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + top + '"/><stop offset="1" stop-color="' + bot + '"/></linearGradient></defs>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + rim + '" fill="url(#dg)" stroke="' + line + '" stroke-width="1.5"/>' +
        (c.track ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + this.R + '" fill="none" stroke="' + line + '" stroke-width="1" stroke-dasharray="2 7"/>' : "") +
        (c.pointer ? '<path d="M' + (cx - 10) + ' ' + (ny - 2) + 'L' + (cx + 10) + ' ' + (ny - 2) + 'L' + cx + ' ' + (ny + 11) + 'Z" fill="' + acc + '"/>' : "");
      this.ticksEl.setAttribute("viewBox", "0 0 " + W + " " + H);
      this.ticksEl.style.transformOrigin = cx + "px " + cy + "px";
      this.ticksEl.innerHTML = '<path d="' + mnr + '" stroke="' + tk + '" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="' + maj + '" stroke="' + tkm + '" stroke-width="2" stroke-linecap="round" fill="none"/>';
      return;
    }
    var gid = "owg" + Math.random().toString(36).slice(2, 8);
    this.disc.setAttribute("viewBox", "0 0 " + W + " " + H);
    this.disc.innerHTML = '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ow-disc-top)"/><stop offset="1" style="stop-color:var(--ow-disc-bottom)"/></linearGradient></defs>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + rim + '" fill="url(#' + gid + ')" style="stroke:var(--ow-line)" stroke-width="1.5"/>' +
      (c.track ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + this.R + '" fill="none" style="stroke:var(--ow-line)" stroke-width="1" stroke-dasharray="2 7"/>' : "") +
      (c.pointer ? '<path d="M' + (cx - 10) + ' ' + (ny - 2) + 'L' + (cx + 10) + ' ' + (ny - 2) + 'L' + cx + ' ' + (ny + 11) + 'Z" style="fill:var(--ow-accent)"/>' : "");
    this.ticksEl.setAttribute("viewBox", "0 0 " + W + " " + H);
    this.ticksEl.style.transformOrigin = cx + "px " + cy + "px";
    this.ticksEl.innerHTML = '<path d="' + mnr + '" style="stroke:var(--ow-tick)" stroke-width="1.5" stroke-linecap="round" fill="none"/>' +
      '<path d="' + maj + '" style="stroke:var(--ow-tick-major)" stroke-width="2" stroke-linecap="round" fill="none"/>';
  };

  Wheel.prototype.dist = function (i) {
    return this.cfg.wrap ? mod(i - this.rotV + this.N / 2, this.N) - this.N / 2 : i - this.rotV;
  };

  /* Pro Bild: Position auf dem Bogen, Größe und Deckkraft nach Abstand zur Mitte */
  Wheel.prototype.update = function () {
    if (!this.N || !this.W) return;
    var c = this.cfg, sd = this.stepDeg * Math.PI / 180, best = 0, bd = 1e9, i, d, ad, th, x, y, sc, op, e;
    for (i = 0; i < this.N; i++) {
      d = this.dist(i); ad = Math.abs(d);
      th = d * sd; x = this.cx + this.R * Math.sin(th); y = this.cy - this.R * Math.cos(th);
      if(c.paper && c.mirror)y=this.H-y;
      sc = 1 + ((c.paper?1.3:c.selScale) - 1) * Math.max(0, 1 - ad);
      if(c.paper)op=ad>=2.55?0:Math.min(1,(2.55-ad)/.7);
      else if (c.half && this.cyHalf != null) {   // feste Anzahl: weich ausblenden an den Seiten und am unteren Rand
        var half = this.base * sc / 2, ex = this.W / 2 - (Math.abs(x - this.cx) + (c.labels ? Math.max(half, this.base * 0.75) : half));
        op = Math.abs(th) > 1.75 ? 0 : Math.max(0, Math.min(1, 1 + ex / (this.base * 0.5), (this.H - (y - half)) / (this.base * 0.6)));
      }
      else if (c.half) op = Math.abs(th) > 1.75 ? 0 : Math.max(0, Math.min(1, (this.H - y - this.base * 0.15) / (this.base * 0.85)));   // weich am Horizont
      else op = ad >= c.visible ? 0 : Math.min(1, (c.visible - ad) / c.fade);
      e = this.els[i];
      e.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) translate(-50%,-50%) scale(" + sc.toFixed(3) + ")";
      e.style.opacity = op.toFixed(2); e.style.visibility = op < .02 ? "hidden" : "visible"; e.style.zIndex = String(100 - Math.round(ad * 10));
      if (ad < bd) { bd = ad; best = i; }
    }
    this.ticksEl.style.transform = "translateZ(0) rotate(" + (-this.rotV * this.stepDeg).toFixed(2) + "deg)";
    if (best !== this.curI) {
      var first = (this.curI === -1);
      this.curI = best; if (this.selEl) this.selEl.classList.remove("sel");
      this.selEl = this.els[best]; this.selEl.classList.add("sel"); this.els.forEach(function(el,i){el.setAttribute("aria-selected",String(i===best));});
      if (this.o.onSelect) this.o.onSelect(best, this.items[best], first);
      if (!first && c.click && window.OrbitClick) window.OrbitClick.tick();
    }
  };

  /* Animation zum Einrasten */
  Wheel.prototype.stopAnim = function () { if (this.anim) { cancelAnimationFrame(this.anim.raf); this.anim = null; } };
  Wheel.prototype.animTo = function (target, dur) {
    var self = this;
    this.stopAnim();
    if (!this.cfg.wrap) target = Math.max(0, Math.min(this.N - 1, target));
    if (reduce || dur <= 0 || Math.abs(target - this.rotV) < .001) { this.rotV = target; this.update(); return; }
    var from = this.rotV, t0 = performance.now(); this.anim = {};
    (function f(now) {
      var t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
      self.rotV = from + (target - from) * e; self.update();
      if (t < 1 && self.anim) self.anim.raf = requestAnimationFrame(f); else self.anim = null;
    })(t0);
  };
  Wheel.prototype.go = function (i) {
    if (!this.N) return;
    var d = this.dist(i);
    this.animTo(this.rotV + d, this.cfg.snapMs + this.cfg.snapPerStep * Math.abs(d));
  };
  Wheel.prototype.stepBy = function (n, ms) { this.animTo(Math.round(this.rotV) + n, ms == null ? 260 : ms); };
  Wheel.prototype.cur = function () { return this.curI; };
  Wheel.prototype.rot = function () { return this.rotV; };
  Wheel.prototype.relayout = function () { this.layout(); };
  Wheel.prototype.config = function () { return this.cfg; };

  /* Bedienung: am Rad drehen (Winkel um den Radmittelpunkt), antippen */
  Wheel.prototype.bind = function () {
    var self = this, st = this.stage;
    function angle(e) {
      var r = st.getBoundingClientRect();
      return { a: Math.atan2(e.clientX - r.left - self.cx, self.cy - (e.clientY - r.top)), d: Math.hypot(e.clientX - r.left - self.cx, e.clientY - r.top - self.cy) };
    }
    st.addEventListener("pointerdown", function (e) {
      if (self.drag || !self.N) return; self.stopAnim();
      try { st.setPointerCapture(e.pointerId); } catch (x) {}
      var g = angle(e);
      self.drag = { id: e.pointerId, a: g.a, x: e.clientX, t: performance.now(), v: 0, moved: 0, item: e.target.closest ? e.target.closest(".ow-item") : null };
      st.classList.add("ow-drag"); if (self.legacy) st.classList.add("drag");
    });
    st.addEventListener("pointermove", function (e) {
      var dg = self.drag;
      if (!dg || e.pointerId !== dg.id) return;
      var g = angle(e), da = g.a - dg.a, now = performance.now(), dt = Math.max(1, now - dg.t) / 1000;
      if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      if (g.d < 60) da = (e.clientX - dg.x) / self.R;
      var dr = self.cfg.paper ? -(e.clientX-dg.x)/60 : -da / (self.stepDeg * Math.PI / 180);
      dg.moved += Math.abs(e.clientX - dg.x) + Math.abs(da * self.R);
      dg.v = .7 * dg.v + .3 * (dr / dt); dg.a = g.a; dg.x = e.clientX; dg.t = now;
      self.rotV += dr;
      if (!self.cfg.wrap) self.rotV = Math.max(-0.45, Math.min(self.N - 0.55, self.rotV));
      self.update();
    });
    function end(e) {
      var dg = self.drag;
      if (!dg || e.pointerId !== dg.id) return;
      self.drag = null; st.classList.remove("ow-drag", "drag");
      if (dg.moved < self.cfg.tapTolerance) {
        var i = dg.item ? +dg.item.dataset.i : -1;
        if (i < 0) self.animTo(Math.round(self.rotV), 200);
        else if (i === self.curI) { if (self.o.onActivate) self.o.onActivate(i, self.items[i]); }
        else self.go(i);
        return;
      }
      var c = self.cfg, v = Math.max(-14, Math.min(14, dg.v)), t = Math.round(self.rotV + v * c.fling);
      t = Math.max(Math.round(self.rotV) - c.flingMax, Math.min(Math.round(self.rotV) + c.flingMax, t));
      self.animTo(t, c.snapMs + (c.paper?0:20) + c.snapPerStep * Math.abs(t - self.rotV));
    }
    st.addEventListener("pointerup", end); st.addEventListener("pointercancel", function(e){if(self.drag){self.drag.moved=Infinity;self.drag.v=0;end(e);}});
    st.tabIndex=0;
    st.addEventListener("keydown",function(e){if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();self.stepBy(e.key==="ArrowLeft"?-1:1,240);}else if(e.key==="Enter"&&self.curI>=0){e.preventDefault();if(self.o.onActivate)self.o.onActivate(self.curI,self.items[self.curI]);}});
  };

  window.OrbitWheel = {
    version: "1.5.1",
    defaults: DEFAULTS,
    create: function (o) { return new Wheel(o); },
    reloadConfig: function () { cfgPromise = null; return loadConfig(); }
  };
})();
