/* Education map: a small dot-matrix world with one pin per place.
   Hovering an education item highlights its pin. Decoration only; all
   content stays in the list. SVG built by scripts/build_world_dots.py
   (equirectangular, x = lon + 125, y = 72 - lat). */
(function () {
  "use strict";

  var fig = document.getElementById("edu-map");
  if (!fig || !window.fetch) return;

  var PLACES = {
    "buenos-aires": { lon: -58.38, lat: -34.6, label: "Buenos Aires", anchor: "start", dx: 5 },
    "munich": { lon: 11.58, lat: 48.14, label: "Munich", es: "Múnich", anchor: "end", dx: -5 }
    // TODO: New York pin (listed in BRIEF.md) once it is clear which item it marks.
  };
  var NS = "http://www.w3.org/2000/svg";
  function label(p) { return document.documentElement.lang === "es" && p.es ? p.es : p.label; }

  fetch("/assets/img/world-dots.svg")
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(function (text) {
      var doc = new DOMParser().parseFromString(text, "image/svg+xml");
      var svg = fig.appendChild(document.importNode(doc.documentElement, true));
      svg.setAttribute("focusable", "false");
      var pins = {};
      Object.keys(PLACES).forEach(function (key) {
        var p = PLACES[key], x = p.lon + 125, y = 72 - p.lat;
        var c = svg.appendChild(document.createElementNS(NS, "circle"));
        c.setAttribute("class", "pin");
        c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", "2.2");
        var t = svg.appendChild(document.createElementNS(NS, "text"));
        t.setAttribute("class", "pin-label");
        t.setAttribute("x", x + p.dx); t.setAttribute("y", y + 2.4);
        t.setAttribute("text-anchor", p.anchor);
        t.textContent = label(p);
        pins[key] = [c, t];
      });

      document.addEventListener("langchange", function () {
        Object.keys(pins).forEach(function (key) { pins[key][1].textContent = label(PLACES[key]); });
      });

      function set(key, on) {
        (pins[key] || []).forEach(function (el) { el.classList.toggle("is-active", on); });
      }
      document.querySelectorAll("[data-place]").forEach(function (item) {
        var key = item.getAttribute("data-place");
        item.addEventListener("mouseenter", function () { set(key, true); });
        item.addEventListener("mouseleave", function () { set(key, false); });
      });
    })
    .catch(function () { /* decoration only */ });
})();
