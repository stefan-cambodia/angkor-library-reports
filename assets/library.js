// Angkor library: the navigation's current page, a filter above long lists, and a viewer for the pictures.
(function () {
  "use strict";
  var main = document.querySelector("main");
  if (!main) return;
  var W = window.LIBRARY || {};
  var say = function (key, n, fallback) { return (W[key] || fallback).replace("{n}", n); };

  // the light and dark themes, as on the Chantrea site: the choice is kept under the same key
  var root = document.documentElement, mq = window.matchMedia("(prefers-color-scheme: dark)");
  var theme = function () { return root.dataset.theme || (mq.matches ? "dark" : "light"); };
  function syncTheme() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme() === "dark" ? "#0b1220" : "#f3efe6";
    document.querySelectorAll(".theme-toggle").forEach(function (b) {
      b.setAttribute("aria-label", theme() === "dark" ? b.dataset.labelLight : b.dataset.labelDark);
    });
  }
  document.querySelectorAll(".theme-toggle").forEach(function (b) {
    b.addEventListener("click", function () {
      var next = theme() === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
      syncTheme();
    });
  });
  if (mq.addEventListener) mq.addEventListener("change", syncTheme);
  syncTheme();

  // the language menu closes when one clicks elsewhere
  document.addEventListener("click", function (e) {
    document.querySelectorAll(".lang-switcher[open]").forEach(function (d) { if (!d.contains(e.target)) d.open = false; });
  });

  // the libraries' own GitHub links lead to their pages here
  if (location.hostname.endsWith("github.io")) {
    main.querySelectorAll('a[href^="https://github.com/stefan-cambodia/angkor-library"]').forEach(function (a) {
      var m = a.getAttribute("href").match(/^https:\/\/github\.com\/stefan-cambodia\/(angkor-library[\w-]*)(?:\/tree\/main\/(fr|km|ru|zh))?\/?$/);
      if (m) a.href = "https://stefan-cambodia.github.io/" + m[1] + "/" + (m[2] ? m[2] + "/" : "");
    });
  }

  // the navigation marks where the reader is: the longest link the address starts with
  var here = location.href.split("#")[0], best = null;
  document.querySelectorAll(".main-nav a").forEach(function (a) {
    var h = a.href.split("#")[0];
    if (a.hash) return;
    if (here.indexOf(h) === 0 && (!best || h.length > best.href.length)) best = a;
  });
  if (!best && /\/collections\//.test(location.pathname)) best = document.querySelector('.main-nav a[href$="#collections"]');
  if (best) best.setAttribute("aria-current", "page");

  // a filter above any list or gallery of more than 12 entries
  main.querySelectorAll("table").forEach(function (table) {
    var gallery = !!table.querySelector("img");
    var items = gallery ? table.querySelectorAll("td") : table.querySelectorAll("tbody tr");
    if (items.length <= 12) return;
    var box = document.createElement("div");
    box.className = "filter";
    box.innerHTML = '<input type="search"><span aria-live="polite"></span>';
    table.parentNode.insertBefore(box, table);
    var input = box.querySelector("input"), out = box.querySelector("span");
    input.placeholder = say("filter", items.length, "Filter these {n} entries");
    input.setAttribute("aria-label", input.placeholder);
    var fold = function (s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); };
    var texts = Array.prototype.map.call(items, function (el) { return fold(el.textContent); });
    input.addEventListener("input", function () {
      var words = fold(input.value).split(/\s+/).filter(Boolean), shown = 0;
      items.forEach(function (el, i) {
        var ok = words.every(function (w) { return texts[i].indexOf(w) >= 0; });
        el.style.display = ok ? "" : "none";
        if (ok) shown++;
      });
      out.textContent = words.length ? say("shown", shown, "{n} shown") : "";
    });
  });

  // the viewer: a picture's reading copy over the page, zoom with the wheel, a click or a pinch, drag to move
  var links = Array.prototype.filter.call(main.querySelectorAll("td > a:first-child"), function (a) {
    return a.querySelector("img") && /\.jpe?g$/i.test(a.getAttribute("href"));
  });
  if (!links.length) return;

  var v = document.createElement("div");
  v.className = "viewer";
  v.hidden = true;
  v.setAttribute("role", "dialog");
  v.setAttribute("aria-modal", "true");
  v.innerHTML =
    '<div class="viewer-bar"><span class="count"></span><span class="spacer"></span>' +
    '<button type="button" class="fit"></button><a class="full" target="_blank" rel="noopener"></a>' +
    '<button type="button" class="close"></button></div>' +
    '<div class="viewer-stage"><button type="button" class="prev">‹</button>' +
    '<img alt=""><button type="button" class="next">›</button></div>' +
    '<div class="viewer-caption"></div>';
  v.querySelector(".fit").textContent = say("fit", "", "Fit");
  v.querySelector(".full").textContent = say("reading_copy", "", "Reading copy");
  v.querySelector(".close").textContent = say("close", "", "Close") + " ✕";
  v.querySelector(".prev").setAttribute("aria-label", say("previous", "", "Previous"));
  v.querySelector(".next").setAttribute("aria-label", say("next", "", "Next"));
  document.body.appendChild(v);
  var stage = v.querySelector(".viewer-stage"), img = stage.querySelector("img");
  var index = 0, scale = 1, x = 0, y = 0, last = null;

  function apply() {
    img.style.transform = scale === 1 ? "" : "translate(" + x + "px," + y + "px) scale(" + scale + ")";
    stage.classList.toggle("zoomed", scale > 1);
  }
  function reset() { scale = 1; x = 0; y = 0; apply(); }
  // zoom by k about the stage point (px, py)
  function zoom(k, px, py) {
    var r = img.getBoundingClientRect(), base = img.offsetLeft, top = img.offsetTop;
    var next = Math.min(8, Math.max(1, scale * k));
    if (next === 1) return reset();
    // point under the cursor, in the picture's unscaled pixels
    var ux = (px - r.left) / scale, uy = (py - r.top) / scale;
    var s = stage.getBoundingClientRect();
    x = px - s.left - base - ux * next;
    y = py - s.top - top - uy * next;
    scale = next;
    apply();
  }
  function show(i) {
    index = (i + links.length) % links.length;
    var a = links[index], cell = a.parentNode;
    reset();
    img.src = a.href;
    img.alt = (a.querySelector("img") || {}).alt || "";
    v.querySelector(".full").href = a.href;
    v.querySelector(".count").textContent = (index + 1) + " / " + links.length;
    var cap = cell.cloneNode(true);
    cap.removeChild(cap.querySelector("a"));
    v.querySelector(".viewer-caption").innerHTML = cap.innerHTML.replace(/^(\s*<br>)+/, "");
    var lone = links.length < 2;
    v.querySelector(".prev").hidden = lone;
    v.querySelector(".next").hidden = lone;
  }
  function open(i) {
    show(i);
    v.hidden = false;
    document.body.style.overflow = "hidden";
    v.querySelector(".close").focus();
  }
  function close() {
    v.hidden = true;
    img.removeAttribute("src");
    document.body.style.overflow = "";
    links[index].focus();
  }
  links.forEach(function (a, i) {
    a.addEventListener("click", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault();
      open(i);
    });
  });
  v.querySelector(".close").onclick = close;
  v.querySelector(".fit").onclick = reset;
  v.querySelector(".prev").onclick = function (e) { e.stopPropagation(); show(index - 1); };
  v.querySelector(".next").onclick = function (e) { e.stopPropagation(); show(index + 1); };
  document.addEventListener("keydown", function (e) {
    if (v.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") show(index - 1);
    else if (e.key === "ArrowRight") show(index + 1);
    else if (e.key === "+" || e.key === "=") { var r = stage.getBoundingClientRect(); zoom(1.5, r.left + r.width / 2, r.top + r.height / 2); }
    else if (e.key === "-") { var q = stage.getBoundingClientRect(); zoom(1 / 1.5, q.left + q.width / 2, q.top + q.height / 2); }
    else if (e.key === "0") reset();
  });
  stage.addEventListener("wheel", function (e) {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY);
  }, { passive: false });

  // pointers: one drags, two pinch; a click without a drag zooms in, or out when zoomed
  var pointers = {}, moved = false, pinch = 0;
  stage.addEventListener("pointerdown", function (e) {
    if (e.target.tagName === "BUTTON") return;
    stage.setPointerCapture(e.pointerId);
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    moved = false;
    last = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 2) {
      var p = pointers[ids[0]], q = pointers[ids[1]];
      pinch = Math.hypot(p.x - q.x, p.y - q.y);
    }
  });
  stage.addEventListener("pointermove", function (e) {
    if (!pointers[e.pointerId]) return;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 2) {
      var p = pointers[ids[0]], q = pointers[ids[1]], d = Math.hypot(p.x - q.x, p.y - q.y);
      if (pinch) zoom(d / pinch, (p.x + q.x) / 2, (p.y + q.y) / 2);
      pinch = d;
      moved = true;
      return;
    }
    var dx = e.clientX - last.x, dy = e.clientY - last.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
    if (scale > 1 && moved) {
      x += dx; y += dy; apply();
      stage.classList.add("dragging");
    }
    last = { x: e.clientX, y: e.clientY };
  });
  function up(e) {
    if (!pointers[e.pointerId]) return;
    delete pointers[e.pointerId];
    stage.classList.remove("dragging");
    if (Object.keys(pointers).length) return;
    pinch = 0;
    if (!moved && e.type === "pointerup") {
      var r = img.getBoundingClientRect();     // the stage captures the pointer: the picture is found by position
      var onImg = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!onImg) { if (scale === 1) close(); return; }
      if (scale > 1) reset(); else zoom(2.5, e.clientX, e.clientY);
    }
  }
  stage.addEventListener("pointerup", up);
  stage.addEventListener("pointercancel", up);
})();
