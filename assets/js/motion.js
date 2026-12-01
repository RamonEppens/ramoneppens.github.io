/* Scroll motion.
   1. Reveals: [data-reveal] elements fade in and rise as they enter the
      viewport, once; [data-reveal="heading"] also goes from blur to sharp.
      Elements entering together are staggered by 80 ms.
   2. Hero: the intro text fades out and drifts up as the page scrolls.
   Only runs when <html> has the "motion" class, which the inline script in
   <head> adds when JS runs and reduced motion is off. Transform, opacity and
   filter only; no scroll-jacking. */
(function () {
  "use strict";

  var root = document.documentElement;
  if (!root.classList.contains("motion")) return;
  window.__motion = true;

  var STAGGER = 80, MAX_STEPS = 6;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  function showAll() {
    root.classList.remove("motion");
    if (heroText) heroText.style.cssText = "";
  }

  /* ---------- Reveals ---------- */

  var items = document.querySelectorAll("[data-reveal]");
  if (!("IntersectionObserver" in window)) { showAll(); return; }

  var io = new IntersectionObserver(function (entries) {
    var entering = entries.filter(function (e) { return e.isIntersecting; })
      .map(function (e) { return e.target; })
      .sort(function (a, b) {
        return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });
    entering.forEach(function (el, i) {
      el.style.setProperty("--d", Math.min(i, MAX_STEPS) * STAGGER + "ms");
      el.classList.add("is-in");
      io.unobserve(el);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });

  items.forEach(function (el) { io.observe(el); });

  /* ---------- Hero fade and drift ---------- */

  var heroEl = document.querySelector(".hero");
  var heroText = heroEl && heroEl.querySelector(".hero__inner");
  var ticking = false, lastP = -1;

  function updateHero() {
    ticking = false;
    var h = heroEl.offsetHeight || 1;
    var p = Math.min(1, Math.max(0, window.scrollY / h));
    if (p === lastP) return;
    lastP = p;
    heroText.style.transform = "translate3d(0," + (-48 * p).toFixed(1) + "px,0)";
    heroText.style.opacity = Math.max(0, 1 - p * 1.1).toFixed(3);
  }

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(updateHero); }
  }

  if (heroText) {
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    updateHero();
  }

  /* Reduced motion switched on mid-visit: show everything, stop moving. */
  function onReduced() {
    if (!reduced.matches) return;
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
    io.disconnect();
    showAll();
  }
  if (reduced.addEventListener) reduced.addEventListener("change", onReduced);
  else if (reduced.addListener) reduced.addListener(onReduced);
})();
