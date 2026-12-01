/* Hero map: a sample of NYPD complaints reported in 2025, appearing hour by
   hour over one day, then holding still. Decoration only (aria-hidden).
   Data: assets/data/hero-points.bin, built by scripts/build_hero_points.py.
   Reduced motion: drawn complete, no animation. */
(function () {
  "use strict";

  var canvas = document.getElementById("hero-map");
  if (!canvas || !canvas.getContext || !window.fetch) return;

  var DAY_MS = 10000;     // one day of complaints in 10 seconds
  var FADE_MS = 700;      // each dot fades in over this time
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var dark = window.matchMedia("(prefers-color-scheme: dark)");

  var ctx = canvas.getContext("2d");
  var base = document.createElement("canvas");  // settled dots
  var bctx = base.getContext("2d");
  var caption = document.getElementById("hero-caption");
  var clock = document.getElementById("hero-clock");

  var pts = null;          // { x: Float32Array (0..1), y, t: start time in ms }
  var n = 0;
  var proj = null;         // screen positions
  var color = "", alpha = 0.55, fade = 1, radius = 1.5, dpr = 1;
  var elapsed = 0, last = 0, settledUpTo = 0, raf = 0;
  var visible = true, running = false, done = false;

  function readStyle() {
    var cs = getComputedStyle(document.documentElement);
    color = cs.getPropertyValue("--accent").trim() || "#9a6a00";
    alpha = (parseFloat(cs.getPropertyValue("--dot-alpha")) || 0.55) * fade;
  }

  function parse(buf) {
    var dv = new DataView(buf);
    var minLon = dv.getFloat32(0, true), minLat = dv.getFloat32(4, true);
    var maxLon = dv.getFloat32(8, true), maxLat = dv.getFloat32(12, true);
    n = (buf.byteLength - 16) / 5;
    var coords = new Uint16Array(buf.slice(16, 16 + n * 4));
    var hours = new Uint8Array(buf, 16 + n * 4, n);
    var x = new Float32Array(n), y = new Float32Array(n), t = new Float32Array(n);
    // Points are sorted by hour; spread each hour's points evenly across it.
    var start = 0;
    for (var i = 0; i <= n; i++) {
      if (i === n || hours[i] !== hours[start]) {
        var count = i - start;
        for (var j = start; j < i; j++) {
          t[j] = ((hours[j] + (j - start + 0.5) / count) / 24) * DAY_MS;
        }
        start = i;
      }
    }
    for (i = 0; i < n; i++) {
      x[i] = coords[i * 2] / 65535;
      y[i] = coords[i * 2 + 1] / 65535;
    }
    // Shape of the city in a local equirectangular projection.
    var k = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
    return { x: x, y: y, t: t, aspect: ((maxLon - minLon) * k) / (maxLat - minLat) };
  }

  function layout() {
    var rect = canvas.getBoundingClientRect();
    var w = rect.width, h = rect.height;
    if (!w || !h) return false;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = base.width = Math.round(w * dpr);
    canvas.height = base.height = Math.round(h * dpr);

    // Desktop: city on the right ~55%, clear of the text. Narrow: full width, behind the text.
    var wide = w >= 800;
    // Wide: map on the right, above the caption (bottom-right).
    // Narrow: map in the free space above the name; faded if that space is tiny.
    var top = wide ? 48 : 24, boxH;
    var boxW = wide ? w * 0.52 : w * 0.96;
    if (wide) {
      boxH = h - top - 200;
      fade = 1;
    } else {
      var inner = document.querySelector(".hero__inner");
      var free = inner ? inner.getBoundingClientRect().top - rect.top - top - 16 : 0;
      if (free >= h * 0.25) { boxH = free; fade = 1; }
      else { boxH = h * 0.5; fade = 0.35; }
    }
    var mapH = Math.min(boxH, boxW / pts.aspect);
    var mapW = mapH * pts.aspect;
    var ox = wide ? w - mapW - w * 0.05 : (w - mapW) / 2;
    var oy = top + (boxH - mapH) / 2;

    radius = Math.max(1.1, Math.min(2, mapH / 380));
    proj = new Float32Array(n * 2);
    for (var i = 0; i < n; i++) {
      proj[i * 2] = (ox + pts.x[i] * mapW) * dpr;
      proj[i * 2 + 1] = (oy + (1 - pts.y[i]) * mapH) * dpr;
    }
    return true;
  }

  function dot(c, i, a, r) {
    c.globalAlpha = a;
    c.beginPath();
    c.arc(proj[i * 2], proj[i * 2 + 1], r * dpr, 0, Math.PI * 2);
    c.fill();
  }

  // Redraw settled dots (all whose fade has finished by `upTo` ms).
  function rebuildBase(upTo) {
    bctx.clearRect(0, 0, base.width, base.height);
    bctx.fillStyle = color;
    settledUpTo = 0;
    for (var i = 0; i < n && pts.t[i] + FADE_MS <= upTo; i++) dot(bctx, i, alpha, radius);
    settledUpTo = i;
  }

  function setClock(ms) {
    if (!clock) return;
    if (done) { clock.textContent = "00:00–24:00"; return; }
    var h = Math.min(23, Math.floor((ms / DAY_MS) * 24));
    clock.textContent = (h < 10 ? "0" : "") + h + ":00";
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
    ctx.drawImage(base, 0, 0);
    ctx.fillStyle = color;
    // Dots still fading in: brighter and slightly larger at first, settling down.
    for (var i = settledUpTo; i < n && pts.t[i] <= elapsed; i++) {
      var p = Math.min(1, (elapsed - pts.t[i]) / FADE_MS);
      var e = 1 - Math.pow(1 - p, 3);
      var peak = Math.min(1, alpha + 0.4);
      dot(ctx, i, Math.min(1, p * 4) * (alpha + (peak - alpha) * (1 - e)), radius * (1.8 - 0.8 * e));
    }
    ctx.globalAlpha = 1;
  }

  function settle() {
    // Move finished dots onto the base layer.
    bctx.fillStyle = color;
    while (settledUpTo < n && pts.t[settledUpTo] + FADE_MS <= elapsed) {
      dot(bctx, settledUpTo, alpha, radius);
      settledUpTo++;
    }
  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    elapsed += Math.min(64, now - last);  // cap jumps after a stall
    last = now;
    settle();
    if (settledUpTo >= n) done = true;
    draw();
    setClock(elapsed);
    if (done) { running = false; return; }
    raf = requestAnimationFrame(frame);
  }

  function play() {
    if (running || done || !visible || document.hidden) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function pause() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function finish() {
    pause();
    done = true;
    elapsed = DAY_MS + FADE_MS;
    rebuildBase(elapsed);
    draw();
    setClock(elapsed);
  }

  function redraw() {
    if (!pts || !layout()) return;
    readStyle();
    rebuildBase(done ? Infinity : elapsed);
    draw();
  }

  fetch("/assets/data/hero-points.bin")
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(function (buf) {
      pts = parse(buf);
      if (!layout()) return;
      readStyle();
      if (caption) caption.hidden = false;
      if (reduced.matches) { finish(); return; }
      rebuildBase(0);
      play();
    })
    .catch(function () { /* decoration only: fail silently */ });

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(redraw, 120);
  });

  function onChange(mq, fn) {
    if (mq.addEventListener) mq.addEventListener("change", fn);
    else if (mq.addListener) mq.addListener(fn);
  }
  onChange(dark, redraw);
  onChange(reduced, function () { if (reduced.matches && pts) finish(); });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) pause(); else play();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) play(); else pause();
    }).observe(canvas);
  }
})();
