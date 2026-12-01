/* Language (EN/ES) and theme (light/dark) switches.

   Theme: the <head> script already set html[data-theme] before the first
   paint: dark for every first-time visitor, whatever the system setting.
   Light only after the visitor flips the switch; that choice is saved.

   Language: English is in the HTML, so it shows without JS. Elements with
   data-i18n="key" get the Spanish from window.I18N_ES (i18n-es.js); the
   English is captured from the page on first switch, so switching back is
   exact. Also swapped: meta tags (data-i18n-content), aria-labels
   (data-i18n-aria), CV links (data-cv), <html lang>, and internal links carry
   ?lang=es so the choice survives even without localStorage. ?lang=es in the
   URL opens the site in Spanish; the current choice is reflected in the URL.

   Fires "themechange" and "langchange" on document for other scripts. */
(function () {
  "use strict";

  var root = document.documentElement;
  var ES = window.I18N_ES || {};
  var CV = { en: "/assets/Ramon_Eppens_CV.pdf", es: "/assets/Ramon_Eppens_CV_ES.pdf" };
  var THEME_COLOR = { dark: "#070c18", light: "#f4f6fa" };

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode etc. */ } }

  function emit(name, detail) {
    var ev;
    try { ev = new CustomEvent(name, { detail: detail }); }
    catch (e) { ev = document.createEvent("CustomEvent"); ev.initCustomEvent(name, false, false, detail); }
    document.dispatchEvent(ev);
  }

  function each(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }

  /* ---------- Theme ---------- */

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", THEME_COLOR[theme]);
    each('[data-switch="theme"]', function (b) { b.setAttribute("aria-checked", String(theme === "dark")); });
    emit("themechange", theme);
  }

  function currentTheme() { return root.getAttribute("data-theme") === "dark" ? "dark" : "light"; }

  /* ---------- Language ---------- */

  var lang = root.lang === "es" ? "es" : "en";

  function withLang(href, l) {
    // Internal page links only (not assets, not in-page anchors).
    var m = /^(\/[^?#]*)(\?[^#]*)?(#.*)?$/.exec(href);
    if (!m) return href;
    var params = (m[2] || "").replace(/^\?/, "").split("&").filter(function (p) { return p && !/^lang=/.test(p); });
    if (l === "es") params.push("lang=es");
    return m[1] + (params.length ? "?" + params.join("&") : "") + (m[3] || "");
  }

  function applyLang(l) {
    lang = l;
    root.lang = l;

    each("[data-i18n]", function (el) {
      if (el.__en === undefined) el.__en = el.innerHTML;
      var es = ES[el.getAttribute("data-i18n")];
      el.innerHTML = l === "es" && es !== undefined ? es : el.__en;
    });
    each("[data-i18n-content]", function (el) {
      if (el.__en === undefined) el.__en = el.getAttribute("content");
      var es = ES[el.getAttribute("data-i18n-content")];
      el.setAttribute("content", l === "es" && es !== undefined ? es : el.__en);
    });
    each("[data-i18n-aria]", function (el) {
      if (el.__enAria === undefined) el.__enAria = el.getAttribute("aria-label");
      var es = ES[el.getAttribute("data-i18n-aria")];
      el.setAttribute("aria-label", l === "es" && es !== undefined ? es : el.__enAria);
    });

    // CV: the main link follows the language; the "also in…" link is the other one.
    each('[data-cv="main"]', function (a) { a.setAttribute("href", CV[l]); a.setAttribute("hreflang", l); });
    each('[data-cv="alt"]', function (a) { var o = l === "es" ? "en" : "es"; a.setAttribute("href", CV[o]); a.setAttribute("hreflang", o); });

    each('a[href^="/"]:not([href^="/assets/"])', function (a) {
      a.setAttribute("href", withLang(a.getAttribute("href"), l));
    });

    each('[data-switch="lang"]', function (b) { b.setAttribute("aria-checked", String(l === "es")); });

    // Reflect the choice in the URL so it can be shared as is.
    try {
      var url = withLang(location.pathname + location.search + location.hash, l);
      if (url !== location.pathname + location.search + location.hash) history.replaceState(null, "", url);
    } catch (e) { /* file:// etc. */ }

    root.classList.remove("i18n-pending");
    emit("langchange", l);
  }

  /* ---------- Switches ---------- */

  each('[data-switch="theme"]', function (b) {
    b.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      set("theme", next);
      applyTheme(next);
    });
  });
  each('[data-switch="lang"]', function (b) {
    b.addEventListener("click", function () {
      var next = lang === "es" ? "en" : "es";
      set("lang", next);
      applyLang(next);
    });
  });

  /* ---------- Init ---------- */

  // A ?lang= in the URL is an explicit choice: remember it.
  var q = /[?&]lang=(en|es)\b/.exec(location.search);
  if (q) set("lang", q[1]);

  applyTheme(currentTheme());

  if (lang === "es") applyLang("es");
  else each('[data-switch="lang"]', function (b) { b.setAttribute("aria-checked", "false"); });

  window.siteLang = function () { return lang; };
})();
