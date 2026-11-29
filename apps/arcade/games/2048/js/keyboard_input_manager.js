/* ORBIT ARCADE: Eingabe per Wischen (Touch) und Pfeiltasten. Grundlage: Gabriele Cirulli, MIT, siehe licenses/2048.txt */
function KeyboardInputManager() {
  this.events = {};
  this.listen();
}

KeyboardInputManager.prototype.on = function (event, callback) {
  if (!this.events[event]) this.events[event] = [];
  this.events[event].push(callback);
};

KeyboardInputManager.prototype.emit = function (event, data) {
  var callbacks = this.events[event];
  if (callbacks) callbacks.forEach(function (callback) { callback(data); });
};

KeyboardInputManager.prototype.listen = function () {
  var self = this;
  var map = { 38: 0, 39: 1, 40: 2, 37: 3, 87: 0, 68: 1, 83: 2, 65: 3 };

  document.addEventListener("keydown", function (event) {
    var modifiers = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
    var mapped = map[event.which];
    if (!modifiers && mapped !== undefined) {
      event.preventDefault();
      self.emit("move", mapped);
    }
  });

  /* Tasten per click (kein touchend-Doppelaufruf) */
  document.querySelector(".retry-button").addEventListener("click", function (e) { e.preventDefault(); self.emit("restart"); });
  document.querySelector(".restart-button").addEventListener("click", function (e) { e.preventDefault(); self.emit("restart"); });
  document.querySelector(".keep-playing-button").addEventListener("click", function (e) { e.preventDefault(); self.emit("keepPlaying"); });

  /* Wischen im ganzen Spielbereich */
  var area = document.querySelector(".swipe");
  var sx, sy, down = false;
  area.addEventListener("touchstart", function (e) {
    if (e.touches.length > 1) { down = false; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; down = true;
    e.preventDefault();
  }, { passive: false });
  area.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });
  area.addEventListener("touchend", function (e) {
    if (!down || e.touches.length > 0) return;
    down = false;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    var ax = Math.abs(dx), ay = Math.abs(dy);
    if (Math.max(ax, ay) > 24) self.emit("move", ax > ay ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  });
};
