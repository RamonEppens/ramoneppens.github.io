/* Navigation: mobile menu toggle and scroll spy.
   Smooth scrolling comes from CSS (scroll-behavior), off with reduced motion. */
(function () {
  "use strict";

  /* ---------- Mobile menu ---------- */

  var button = document.querySelector(".topbar__menu");
  var panel = document.getElementById("menu");

  function setOpen(open, returnFocus) {
    button.setAttribute("aria-expanded", String(open));
    setLabel();
    panel.classList.toggle("is-open", open);
    if (open) {
      var first = panel.querySelector("a");
      if (first) first.focus();
    } else if (returnFocus) {
      button.focus();
    }
  }

  // Visible label follows the open state and the page language.
  var LABELS = { en: ["Menu ", "Close "], es: ["Menú ", "Cerrar "] };
  function setLabel() {
    if (!button) return;
    var l = document.documentElement.lang === "es" ? "es" : "en";
    button.firstChild.nodeValue = LABELS[l][button.getAttribute("aria-expanded") === "true" ? 1 : 0];
  }
  document.addEventListener("langchange", setLabel);

  if (button && panel) {
    setLabel();
    button.addEventListener("click", function () {
      setOpen(button.getAttribute("aria-expanded") !== "true", false);
    });
    panel.addEventListener("click", function (e) {
      if (e.target.closest("a")) setOpen(false, false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && panel.classList.contains("is-open")) setOpen(false, true);
    });
    // Close if focus leaves the bar (e.g. tabbing past the last link).
    document.querySelector(".topbar").addEventListener("focusout", function (e) {
      if (panel.classList.contains("is-open") && !e.currentTarget.contains(e.relatedTarget)) setOpen(false, false);
    });
    // Leaving the narrow layout: reset.
    var wide = window.matchMedia("(min-width: 1024px)");
    var onWide = function () { if (wide.matches) setOpen(false, false); };
    if (wide.addEventListener) wide.addEventListener("change", onWide); else if (wide.addListener) wide.addListener(onWide);
  }

  /* ---------- Scroll spy ---------- */

  var links = Array.prototype.slice.call(document.querySelectorAll("[data-spy]"));
  if (!links.length) {
    // Pages without sections (e.g. /projects/): mark the current page's link.
    var ind = document.querySelector(".sidebar__indicator");
    var here = document.querySelector('.sidebar__nav [aria-current="page"]');
    if (ind && here) {
      ind.style.transform = "translateY(" + (here.offsetTop + (here.offsetHeight - ind.offsetHeight) / 2) + "px)";
      ind.classList.add("is-on");
    }
    return;
  }
  var ids = [];
  links.forEach(function (a) {
    var id = a.getAttribute("data-spy");
    if (ids.indexOf(id) < 0) ids.push(id);
  });
  var sections = ids.map(function (id) { return document.getElementById(id); }).filter(Boolean);
  var current, ticking = false;  // undefined, so the first update always runs

  var indicator = document.querySelector(".sidebar__indicator");
  var nameLink = document.querySelector(".sidebar__name");

  // Slide the sidebar indicator to the current link (or hide it in the hero).
  function moveIndicator() {
    if (!indicator) return;
    var link = current && document.querySelector('.sidebar__nav [data-spy="' + current + '"]');
    if (!link) { indicator.classList.remove("is-on"); return; }
    var y = link.offsetTop + (link.offsetHeight - indicator.offsetHeight) / 2;
    indicator.style.transform = "translateY(" + y + "px)";
    indicator.classList.add("is-on");
  }

  function setCurrent(id) {
    if (id === current) return;
    current = id;
    links.forEach(function (a) {
      if (a.getAttribute("data-spy") === id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    moveIndicator();
    // In the hero (no section current yet), the name itself is "where we are".
    if (nameLink) nameLink.classList.toggle("is-here", !id);
  }

  function update() {
    ticking = false;
    var line = window.innerHeight * 0.35;  // a section is current once its top passes 35% of the viewport
    var id = null;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top <= line) id = sections[i].id;
    }
    // At the very bottom, the last section is current even if it is short.
    var doc = document.documentElement;
    if (window.innerHeight + window.scrollY >= doc.scrollHeight - 2 && sections.length) {
      id = sections[sections.length - 1].id;
    }
    setCurrent(id);
  }

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () { onScroll(); moveIndicator(); }, { passive: true });
  update();
})();
