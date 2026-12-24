(function () {
  "use strict";
  var K = window.Kit, D = document, $ = function (s, r) { return (r || D).querySelector(s); }, $$ = function (s) { return [].slice.call(D.querySelectorAll(s)); };
  var canvas = $("canvas.stage"), body = D.body, root = D.documentElement, wide = function () { return innerWidth > 860; };
  if (!K || !canvas) return; root.classList.add("js-ready");
  function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function lum(c) { var l = c.map(function (v) { v /= 255; return v < .04 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; }
  function ink(a, b, bg) { var L = lum(bg), r = function (h) { var l = lum(hex(h)); return (Math.max(l, L) + .05) / (Math.min(l, L) + .05); }; return r(b) >= r(a) ? b : a; }      // whichever text color reads better on the color of this moment
  function tint(a, b, k) {
    var A = K.THEMES[a], B = K.THEMES[b], x = hex(A.bg), y = hex(B.bg), T = k < .5 ? A : B;
    var m = x.map(function (v, i) { var c = v + (y[i] - v) * k; return Math.round(c + (255 - c) * 1.5 * k * (1 - k)); }); root.style.setProperty("--bg", "rgb(" + m.join(",") + ")");
    root.style.setProperty("--ink", ink(A.ink, B.ink, m)); root.style.setProperty("--hi", T.hi); root.dataset.theme = k < .5 ? a : b;
  }
  function right() { var r = $(".right").getBoundingClientRect(); return { x: r.left, w: r.width }; }
  var tags = $(".tags");
  function room(sel, H, off) { var t = H; $$(sel).forEach(function (p) { t = Math.min(t, p.getBoundingClientRect().top + off); }); return Math.min(H * .715, t - H * .135 - H * .02); }      // height left above the caption

  /* The card that says what you are pointing at */
  var layer = D.createElement("div"), card = D.createElement("div"); layer.className = "tips" + (canvas.classList.contains("fixed") ? " fixed" : ""); layer.setAttribute("aria-hidden", "true");
  card.className = "card"; card.appendChild(D.createElement("b")); card.appendChild(D.createElement("span")); layer.appendChild(card); body.appendChild(layer);
  var num = function (n) { return n.toLocaleString("en-US"); }, rank = {}, MON = "January February March April May June July August September October November December".split(" ");
  function share(name, v, i) { var r = rank[name] || (rank[name] = v.slice().sort(function (a, b) { return a - b; })), lo = 0, hi = r.length; while (lo < hi) { var m = lo + hi >> 1; r[m] < v[i] ? lo = m + 1 : hi = m; } return Math.floor(lo / r.length * 100); }
    var SAY = {
    "nyc-crime-map": function (i, d) { var p = share("nyc", d.v, i); return [d.names[d.n[i]], num(d.v[i]) + (d.v[i] === 1 ? " crime" : " crimes") + " reported in ten years" + (d.v[i] === Math.max.apply(null, d.v) ? ", the most in the city" : p >= 50 ? ", more than in " + p + "% of the city’s areas" : "")]; },
    "commercial-prioritization": function (i) { return i < 200 ? ["Call number " + (i + 1), "On this month’s list"] : ["Not this month", "This client can wait"]; },
    "la-nacion": function (i, d) { return [d.names[d.n[i]], num(d.v[i]) + (d.v[i] === 1 ? " complaint" : " complaints") + " about parked cars in this area, in one year" + (d.v[i] === Math.max.apply(null, d.v) ? ". One block has 3,233 of them" : "")]; },
    "deputies-topics": function (i, d) { return [d.names[i], d.v[i].toFixed(1) + "% of the debate, from 2008 to 2025"]; },
    "boardgame-ratings": function (i, d) { return ["Score " + d.a[i].toFixed(1), num(d.v[i]) + (d.v[i] === 1 ? " game: " : " games, like ") + d.best[i]]; },
    "nyc-311": function (i, d) { var m = d.m[i].split("-"); return [MON[m[1] - 1] + " " + m[0], num(d.v[i]) + " calls" + (d.h[i] > d.v[i] * .03 ? ", " + num(d.h[i]) + " of them about no heating" : "")]; }
  };
  var words = function (name, i, d) { return SAY[name] ? SAY[name](i, d) : null; };

  /* Home */
  if (body.classList.contains("home")) {
    // The models follow one another by themselves; only the project's title is shown.
    var P = JSON.parse($("#models").textContent), i = 0, timer = 0, name = $(".now"), messy = false, going = false;
    var c = K.Stage(canvas, { card: card, words: words, mess: !K.reduce, tint: tint, loose: function (W, H) { if (!wide()) return [0, H * .24, W, H * .36]; var q = right(), t = H * .13; return [q.x + 12, t, q.w - 24, $(".lede").getBoundingClientRect().top - t - H * .05]; }, box: function (W, H, n) {
      if (!wide()) { var t = $(".display").getBoundingClientRect().bottom + 8, b = $(".lede").getBoundingClientRect().top - 10; return [10, t, W - 20, Math.max(180, b - t)]; }
      var q = right(), top = H * .13; return [q.x + W * .01, top, q.w - W * .035, $(".lede").getBoundingClientRect().top - top - H * .03];
    } });
    var say = function () { name.classList.add("off"); setTimeout(function () { name.textContent = P[i].t; name.classList.remove("off"); }, 600); };
    var wait = function () { clearTimeout(timer); timer = setTimeout(function () { D.hidden || messy || c.hovering() ? wait() : next(); }, K.reduce ? 9000 : 5500); };
    var next = function () { if (going) return; going = true; i = (i + 1) % P.length; K.load(P[i].s, function () { say(); c.go(P[i].s, function () { going = false; if (!K.reduce) c.wave(0, 0, .8); wait(); }); }, function () { going = false; wait(); }); K.load(P[(i + 1) % P.length].s); };
    if (c) {
      c.set(P[0].s); K.load(P[0].s, function () { setTimeout(function () { c.scatter(false); K.load(P[1].s); wait(); if (!K.reduce) setTimeout(function () { c.wave(0, 0, .8); }, 2300); }, K.reduce ? 0 : 900); });
      addEventListener("pointerdown", function () { if (!going) wait(); });       /* turning a model gives you more time with it */
      if (!K.reduce) {
        var h = $(".display");                                 /* point at the headline: everything falls apart */
        h.addEventListener("pointerenter", function (e) { if (e.pointerType === "touch") return; messy = true; c.scatter(true); });
        h.addEventListener("click", function () { if (messy) return; messy = true; c.scatter(true); setTimeout(function () { messy = false; next(); c.scatter(false); }, 1500); });
        h.addEventListener("pointerleave", function () { if (!messy) return; messy = false; next(); c.scatter(false); });
      }
      if (D.fonts) D.fonts.ready.then(c.refit);
    }
    return;
  }

  /* Work: scrolling rebuilds the model */
  var projs = $$(".proj");
  if (projs.length) {
    var slugs = projs.map(function (p) { return p.id; }), still = false, idle = 0, pos = 0, shown = -1, items = $$(".index li");
    var where = function () {
      var vh = innerHeight, y = vh * .5, k = 0; for (var j = 0; j < projs.length; j++) if (projs[j].getBoundingClientRect().top <= y) k = j;
      var f = Math.max(0, Math.min(1, 1 - (projs[k].getBoundingClientRect().bottom - y) / (vh * .5))), at = k === projs.length - 1 ? k : k + f; return still ? Math.round(at) : at;
    };
    var paint = function (p) {
      var n = Math.round(p); body.classList.toggle("moving", Math.abs(p - n) > .2); if (n === shown) return; shown = n;
      items.forEach(function (li, j) { li.classList.toggle("on", j === n); var l = $("a", li); j === n ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current"); });
      projs.forEach(function (el, j) { el.classList.toggle("on", j === n); }); $$(".dots a").forEach(function (a, j) { a.classList.toggle("on", j === n); });
      if (!w) tint(slugs[n], slugs[n], 0); else w.center();
      [n, n + 1, n - 1].forEach(function (j) { if (slugs[j]) K.load(slugs[j], function () { w && w.kick(); }); });
    };
    var w = null; w = K.Stage(canvas, { card: card, words: words, tint: tint, tags: tags, box: function (W, H, n) {
        if (!wide()) { var pt = $(".ptext", D.getElementById(n)).getBoundingClientRect().top; return [10, 74, W - 20, Math.max(170, pt - 92)]; }
        var q = right(); return [q.x + W * .01, H * .135, q.w - W * .035, room("#" + n + " .ptext p:not(.pline)", H, 0)];
      },
      scrub: function (me, dt) {
        var to = where(), d = to - pos; pos = K.reduce ? Math.round(to) : pos + d * (1 - Math.pow(.9, dt / 16)); if (Math.abs(d) < .006) pos = to; paint(pos);
        var k = Math.floor(pos), f = pos - k, A = slugs[k], B = slugs[Math.min(k + 1, slugs.length - 1)];
        var el = projs[Math.round(pos)].getBoundingClientRect(); me.spin = K.reduce ? 0 : Math.max(-12, Math.min(12, el.top / innerHeight * 12));
        if (!K.form(A)) { K.load(A, me.kick); return false; } if (!K.form(B)) { B = A; f = 0; }
        me.a = A; me.b = f === 0 ? A : B; me.t = f === 0 ? 1 : f; return Math.abs(d) >= .006;
      } });
    pos = where(); paint(pos); var sl = slugs[Math.floor(pos)];
    if (w) { K.load(sl, function () { w.b = sl; w.kick(); }); addEventListener("scroll", function () { still = false; clearTimeout(idle); idle = setTimeout(function () { still = true; w.kick(); }, 170); w.kick(); }, { passive: true }); if (D.fonts) D.fonts.ready.then(w.refit); }
    else addEventListener("scroll", function () { paint(where()); }, { passive: true });
    return;
  }

  /* One project, and contact */
  var v = $(".view"), sy = function () { if (v && !wide()) root.style.setProperty("--sy", v.getBoundingClientRect().top + scrollY + "px"); }; sy(); addEventListener("resize", sy); if (D.fonts) D.fonts.ready.then(sy);
  var form = canvas.dataset.form, from = D.referrer.indexOf("/projects/") > -1 && form !== "hola", bars = $$(".chart");
  var one = K.Stage(canvas, { card: card, words: words, tags: tags, mess: !K.reduce && !from, zone: $(".view") || D, loose: function (W, H) { if (!wide()) return [0, 0, W, H]; var q = right(); return [q.x + W * .02, H * .12, q.w - W * .04, form === "hola" || form === "r" ? H * .4 : H * .6]; }, box: function (W, H) {
    if (!wide()) return [10, 6, W - 20, H - 12];
    var q = right(); return form === "r" ? [q.x + W * .02, H * .15, q.w - W * .06, H * .58] : form === "hola" ? [q.x + W * .02, H * .13, q.w - W * .05, $(".clist").getBoundingClientRect().top + scrollY - H * .16] : [q.x + W * .01, H * .135, q.w - W * .035, room(".cap p", H, scrollY)];
  } });
  if (one) { one.set(form); K.load(form, function () { setTimeout(function () { one.scatter(false); }, 350); setTimeout(function () { one.wave(0, 0, .8); }, from ? 500 : 2700); }); }
  if (one && v) {
    canvas.tabIndex = 0; layer.removeAttribute("aria-hidden"); card.setAttribute("role", "status");
    canvas.addEventListener("keydown", function (e) { var k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); one.step(k[0], k[1]); } else if (e.key === "Escape") one.release(); });
    canvas.addEventListener("blur", one.release);
  }
  if (!K.reduce && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -15% 0px" });
    bars.forEach(function (f) { if (f.getBoundingClientRect().top > innerHeight) { f.classList.add("pre"); io.observe(f); } });
  }
  /* The story: the arrow takes you there, the white line fills as you read, and the logo stands in for the name once it is gone */
  var story = $(".story");
  if (story) {
    var line = D.createElement("i"); line.className = "read"; line.setAttribute("aria-hidden", "true"); $(".left").appendChild(line);
    var onScroll = function () {
      var y = scrollY, end = $(".nextp").offsetTop + ($(".right").offsetTop || 0) - innerHeight * .55; root.style.setProperty("--read", Math.max(0, Math.min(1, y / Math.max(1, end))).toFixed(4));
      body.classList.toggle("reading", y > innerHeight * .12); body.classList.toggle("past", y > innerHeight * .55);
    };
    addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onScroll); onScroll();
    $(".peek").addEventListener("click", function (e) { e.preventDefault(); scrollTo({ top: story.getBoundingClientRect().top + scrollY - (wide() ? 0 : 62), behavior: K.reduce ? "auto" : "smooth" }); });
  }

  /* The flat map of New York: the circle and the chart follow the pointer */
  var cm = $(".cm");
  if (cm) {
    var svg = $(".cm>svg"), ring = $$(".ring,.dot"), pill = $(".find"), pt = $("span", pill), chart = $(".city+.chart"), cap = $("figcaption", chart), cols = [].slice.call(chart.querySelectorAll("li")), city = null;
    var home = { x: +ring[0].getAttribute("cx"), y: +ring[0].getAttribute("cy"), n: cols.map(function (l) { return +$("b", l).textContent.replace(/,/g, ""); }) }, title = cap.textContent, cur = home, kept = home;
    var show = function (o) {
      if (o === cur) return; cur = o; ring.forEach(function (e) { e.style.transform = "translate(" + (o.x - home.x) + "px," + (o.y - home.y) + "px)"; }); var m = Math.max.apply(null, o.n.concat(10)) * 1.07;
      cols.forEach(function (l, k) { var h = o.n[k] / m * 100 + "%"; $("b", l).textContent = num(o.n[k]); $("b", l).style.bottom = h; $("i", l).style.height = h; });
      cap.textContent = o === home ? title : title.replace("the Empire State Building", "the place you picked"); pt.textContent = o === home ? "350 5th Ave" : "Back to 350 5th Ave"; pill.classList.toggle("away", o !== home);
    };
    var find = function (e) {
      if (!city || e.target.closest(".find")) return; var m = svg.getScreenCTM(), x = (e.clientX - m.e) / m.a, y = (e.clientY - m.f) / m.d, best = -1, d = 420;
      for (var k = 0; k < city.x.length; k++) { var q = (city.x[k] - x) * (city.x[k] - x) + (city.y[k] - y) * (city.y[k] - y); if (q < d) { d = q; best = k; } }
      if (best >= 0) show(cur.k === best ? cur : { k: best, x: city.x[best], y: city.y[best], n: city.n[best] });
    };
    // pointing previews a place, clicking keeps it
    cm.addEventListener("pointermove", function (e) { if (e.pointerType !== "touch") find(e); }); cm.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch") show(kept); });
    cm.addEventListener("click", function (e) { if (e.target.closest(".find")) return; find(e); kept = cur; }); pill.addEventListener("click", function () { kept = home; show(home); });
    svg.tabIndex = 0; svg.addEventListener("keydown", function (e) {
      var k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], b = -1, m = 1e9; if (!k || !city) return; e.preventDefault();
      city.x.forEach(function (x, i) { var dx = x - cur.x, dy = city.y[i] - cur.y, go = dx * k[0] + dy * k[1], off = Math.abs(dx * k[1]) + Math.abs(dy * k[0]); if (go > 4 && off <= go && go + 2 * off < m) { m = go + 2 * off; b = i; } });
      if (b >= 0) { show({ k: b, x: city.x[b], y: city.y[b], n: city.n[b] }); kept = cur; }
    });
    var sc = D.createElement("script"); sc.src = $('script[src*="site.js"]').src.replace(/js\/site\.js.*/, "forms/city-points.js"); sc.onload = function () { city = window.CITY; cm.classList.add("live"); }; D.head.appendChild(sc);
  }
  var b = $("#copy"); if (b) b.addEventListener("click", function () {
    var t = $("#addr"); (navigator.clipboard ? navigator.clipboard.writeText(t.textContent) : Promise.reject()).then(function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1800); },
      function () { var r = D.createRange(); r.selectNodeContents(t); var s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  });
})();
