/* Background layer, part 1: a starfield of ~150 tiny dots that twinkle slowly
   on a fixed full-screen canvas. Part 2 (the charts) is inline SVG animated
   with SMIL; this script starts those only when reduced motion is off.
   - 30 fps is plenty for a slow twinkle; paused while the tab is hidden.
   - Reduced motion: stars drawn once, still; SVG charts never started. */
(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Chart SVGs: start only when motion is allowed ----------
     Every SMIL animation is timed from its SVG's <set begin="indefinite">, so
     the charts are still until beginElement() runs here. Without JS they
     simply stay still. */

  var svgs = Array.prototype.slice.call(document.querySelectorAll(".bg-charts svg"));
  var started = false;
  function syncCharts() {
    if (reduced.matches) {
      svgs.forEach(function (svg) { if (svg.pauseAnimations) svg.pauseAnimations(); });
      return;
    }
    svgs.forEach(function (svg) {
      if (svg.unpauseAnimations) svg.unpauseAnimations();
      if (!started) {
        var master = svg.querySelector("set[begin='indefinite']");
        if (master && master.beginElement) master.beginElement();
      }
    });
    started = true;
  }

  /* ---------- Starfield ---------- */

  var cv = document.getElementById("starfield");
  var ctx = cv && cv.getContext && cv.getContext("2d");
  var N = 150, FRAME_MS = 1000 / 30;
  var stars = [], W = 0, H = 0, dpr = 1, color = "#e8ecf4", tints = [];
  var k = 1, colK = 1, col = { l: 0, r: 0 };
  var raf = 0, last = 0;

  function num(v, fallback) { var n = parseFloat(v); return isNaN(n) ? fallback : n; }

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    color = cs.getPropertyValue("--star").trim() || "#e8ecf4";
    tints = [cs.getPropertyValue("--accent").trim() || "#f2b233", cs.getPropertyValue("--star-blue").trim() || "#5b9bff"];
    k = num(cs.getPropertyValue("--star-k"), 1);
    colK = num(cs.getPropertyValue("--star-col-k"), 1);  // 0 is valid: no dots behind the text
    // The text column, so dots behind it can be quieter (light mode).
    var wrap = document.querySelector(".wrap");
    if (wrap) {
      var r = wrap.getBoundingClientRect(), ws = getComputedStyle(wrap);
      col.l = r.left + parseFloat(ws.paddingLeft);
      col.r = r.right - parseFloat(ws.paddingRight);
    }
  }

  function seed() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    stars = [];
    for (var i = 0; i < N; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.5 + Math.random() * 0.5,                 // 1–2px dots
        base: 0.15 + Math.random() * 0.35,
        amp: 0.1 + Math.random() * 0.25,
        speed: (Math.PI * 2) / (3 + Math.random() * 6), // one twinkle every 3–9 s
        ph: Math.random() * Math.PI * 2,
        tint: Math.random() < 0.12 ? tints[i % 2] : null
      });
    }
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var a = (s.base + s.amp * Math.sin(t * s.speed + s.ph)) * k;
      if (s.x > col.l - 4 && s.x < col.r + 4) a *= colK;
      ctx.globalAlpha = Math.min(0.9, Math.max(0, a));
      ctx.fillStyle = s.tint || color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    raf = 0;
    if (document.hidden || reduced.matches) return;
    if (now - last >= FRAME_MS) { last = now; draw(now / 1000); }
    raf = requestAnimationFrame(frame);
  }
  function play() { if (ctx && !raf && !document.hidden && !reduced.matches) raf = requestAnimationFrame(frame); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function refresh() {
    if (!ctx) return;
    readColors(); seed();
    draw(performance.now() / 1000);
  }

  syncCharts();
  if (ctx) {
    refresh();
    play();
    document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else play(); });
    var rt = 0;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(refresh, 150); });
  }
  function onChange(mq, fn) { if (mq.addEventListener) mq.addEventListener("change", fn); else if (mq.addListener) mq.addListener(fn); }
  onChange(reduced, function () { syncCharts(); if (reduced.matches) stop(); else play(); });
  // Theme comes from html[data-theme] (controls.js), not just the system.
  document.addEventListener("themechange", refresh);
})();
