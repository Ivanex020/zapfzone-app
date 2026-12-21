/* =====================================================================
   ZAPFZONE · Bewegung und Mikro-Interaktionen
   Läuft nach dem App-Skript. Ändert keine Daten, keine Spielregeln und
   keine Ergebnisse: Glücksrad und Z-REACTION speichern ihr Ergebnis vorher,
   die Animation zeigt es nur an.
   ===================================================================== */
(function () {
  "use strict";
  if (typeof go !== "function" || typeof render !== "function") return;
  var RM = function () { return matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var q = function (s, r) { return (r || document).querySelector(s); };
  var qa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var MAINV = ["home", "shop", "club", "activities"]; /* profile: round button top-left (Ivan) */
  var desk = function () { return window.innerWidth >= 1024; };

  /* ---------- tab indicator ---------- */
  function placeInd(instant) {
    var nav = q(".tabbar"), ind = q(".tab-ind"), on = nav && nav.querySelector(".tab.on");
    if (ind && !on) { ind.classList.remove("ready"); return; }
    if (!ind || !on || !on.offsetWidth) return;
    var d = desk(), w = d ? on.offsetWidth : Math.min(on.offsetWidth - 6, 74), h = d ? on.offsetHeight : 56;
    var x = on.offsetLeft + (on.offsetWidth - w) / 2, y = on.offsetTop + (on.offsetHeight - h) / 2;
    if (instant) ind.style.transition = "none";
    ind.style.width = w + "px"; ind.style.height = h + "px";
    ind.style.transform = "translate(" + x + "px," + y + "px)";
    if (instant) { void ind.offsetWidth; ind.style.transition = ""; }
    ind.classList.add("ready");
  }
  window.addEventListener("resize", function () { placeInd(true); });

  /* ---------- count-up numbers ---------- */
  function countUp(el) {
    var to = +el.getAttribute("data-count");
    if (!isFinite(to) || to <= 0 || RM()) return;
    var t0 = performance.now(), dur = Math.min(1400, 600 + to * 2);
    el.textContent = "0";
    (function step(t) {
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = String(Math.round(to * e));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  /* ---------- scroll-triggered staggered reveal (only when a view is entered) ---------- */
  var io = null, batch = 0, batchT = 0;
  function onSeen(entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target; io.unobserve(el);
      var now = performance.now();
      if (now - batchT > 120) { batch = 0; batchT = now; }
      el.style.setProperty("--rd", Math.min(batch++, 8) * 55 + "ms");
      el.classList.add("in");
      qa("[data-count]", el).forEach(countUp);
      qa(".skc:not(.skm) .sks.on", el).forEach(function (s, i) { s.style.setProperty("--d2", i * 70 + "ms"); });
    });
  }
  /* Robust on iOS Safari: what is on screen at entry appears at once (staggered), the rest when
     scrolled into view; whatever scroll container the browser uses, a safety timer shows
     everything after 1.2 s so nothing can stay invisible (empty gaps were reported on iPhone). */
  var revealT = 0;
  function reveal(view) {
    if (!view || RM() || !("IntersectionObserver" in window)) return;
    if (io) io.disconnect();
    clearTimeout(revealT);
    var own = view.scrollHeight > view.clientHeight + 4;
    io = new IntersectionObserver(onSeen, { root: own ? view : null, rootMargin: "0px 0px -4% 0px", threshold: 0.01 });
    batch = 0; batchT = performance.now();
    var vh = window.innerHeight || 800, kids = Array.prototype.filter.call(view.children, function (c) { return !c.classList.contains("back"); });
    kids.forEach(function (c) {
      c.classList.add("rv"); c.classList.remove("in");
      var r = c.getBoundingClientRect();
      if (r.top < vh) onSeen([{ isIntersecting: true, target: c }]); else io.observe(c);
    });
    revealT = setTimeout(function () { kids.forEach(function (c) { if (!c.classList.contains("in")) { c.style.setProperty("--rd", "0ms"); c.classList.add("in"); } }); }, 1200);
  }

  /* ---------- Z-Club card: live border while visible, tilt on hover ---------- */
  var cardIO = ("IntersectionObserver" in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.classList.toggle("live", e.isIntersecting && !RM()); });
  }) : null;
  function bindCards(root) {
    qa(".zcard", root).forEach(function (c) {
      if (c._zz) return; c._zz = 1;
      if (cardIO) cardIO.observe(c);
      if (!matchMedia("(hover:hover)").matches || RM()) return;
      c.addEventListener("pointermove", function (e) {
        var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        c.style.setProperty("--ry", (x * 8).toFixed(2) + "deg"); c.style.setProperty("--rx", (-y * 8).toFixed(2) + "deg");
      });
      c.addEventListener("pointerleave", function () { c.style.setProperty("--ry", "0deg"); c.style.setProperty("--rx", "0deg"); });
    });
  }

  /* ---------- view transitions ---------- */
  var _go = window.go;
  window.go = function (v) {
    var prev = typeof cur !== "undefined" ? cur : null, back = v === "back";
    _go.apply(this, arguments);
    if (typeof cur === "undefined") return;
    var now = cur, el = q("#v-" + now);
    placeInd(false);
    if (typeof updateProfBtn === "function") updateProfBtn();
    var top = q(".top"); if (top) top.classList.remove("scrolled");
    if (!el || now === prev) { bindCards(el); return; }
    var pi = MAINV.indexOf(prev), ni = MAINV.indexOf(now), cls;
    if (pi >= 0 && ni >= 0) cls = ni > pi ? "vt-r" : "vt-l";
    else if (back || (ni >= 0 && pi < 0)) cls = "vt-l";
    else cls = "vt-r";
    el.classList.remove("vt-r", "vt-l", "vt-t"); void el.offsetWidth; el.classList.add(cls);
    reveal(el); bindCards(el);
    if (ni >= 0) {
      var tab = q('.tab[data-go="' + now + '"]');
      if (tab && !RM()) { tab.classList.remove("pop"); void tab.offsetWidth; tab.classList.add("pop"); }
    }
    if (now === "home") homeExtras();
  };
  qa(".tab").forEach(function (t) { t.addEventListener("animationend", function () { t.classList.remove("pop"); }); });

  /* re-renders of the current view (language, data refresh) keep their state without replaying entrances */
  var _render = window.render;
  window.render = function (v) {
    var r = _render.apply(this, arguments);
    var el = q("#v-" + v);
    if (el) { bindCards(el); qa(".rv", el).forEach(function (c) { c.classList.add("in"); }); }
    if (v === "home") homeExtras(true);
    if (typeof updateProfBtn === "function") updateProfBtn();
    return r;
  };

  /* ---------- header + parallax on scroll ---------- */
  var raf = 0;
  document.addEventListener("scroll", function (e) {
    var v = e.target;
    if (!v || !v.classList || !v.classList.contains("view")) return;
    if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      var top = q(".top"); if (top) top.classList.toggle("scrolled", v.scrollTop > 8);
      if (v.id === "v-home" && !RM()) {
        var a = q(".hx-aura", v); if (a) a.style.transform = "translate3d(0," + Math.min(160, v.scrollTop * .35).toFixed(1) + "px,0)";
      }
    });
  }, true);

  /* ---------- ripple on buttons ---------- */
  document.addEventListener("pointerdown", function (e) {
    var b = e.target.closest && e.target.closest(".btn,.mbtn.claim,.zf-send");
    if (!b || b.disabled || RM()) return;
    var r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2, sp = document.createElement("span");
    sp.className = "rp"; sp.style.width = sp.style.height = s + "px";
    sp.style.left = (e.clientX - r.left) + "px"; sp.style.top = (e.clientY - r.top) + "px";
    if (getComputedStyle(b).position === "static") b.style.position = "relative";
    b.appendChild(sp); setTimeout(function () { sp.remove(); }, 650);
  }, { passive: true });

  /* ---------- bursts ---------- */
  function burst(host, x, y, opt) {
    if (RM()) return;
    opt = opt || {};
    var n = opt.n || 10, wrap = document.createElement("span");
    wrap.className = "zb"; wrap.style.left = x + "px"; wrap.style.top = y + "px";
    if (opt.abs) wrap.style.position = "absolute";
    var cols = opt.cols || ["#c084fc", "#A855F7", "#f3e8ff", "#ffffff"];
    var h = opt.ring === false ? "" : "<b></b>";
    for (var i = 0; i < n; i++) h += '<i style="--a:' + (i * 360 / n + Math.random() * 18) + 'deg;--d:' + ((opt.d || 34) + Math.random() * 14) + 'px;--c:' + cols[i % cols.length] + '"></i>';
    wrap.innerHTML = h; (host || document.body).appendChild(wrap);
    setTimeout(function () { wrap.remove(); }, 800);
  }
  window.zzBurst = function (arena, x, y, big) { if (arena) burst(arena, x, y, { abs: true, n: big ? 14 : 9, d: big ? 46 : 34, cols: big ? ["#fde68a", "#c084fc", "#ffffff"] : null }); };

  function centerOf(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

  /* favourites = the kiosk shopping list: heart pops, flies to the profile tab */
  function flyTo(from, toEl, glyph) {
    if (RM() || !toEl || !toEl.getBoundingClientRect().width) return;
    var a = centerOf(from), b = centerOf(toEl), f = document.createElement("span");
    f.className = "zfly"; f.textContent = glyph; document.body.appendChild(f);
    var mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - 80;
    var anim = f.animate([
      { transform: "translate(" + (a.x - 10) + "px," + (a.y - 12) + "px) scale(1)", opacity: 1 },
      { transform: "translate(" + (mx - 10) + "px," + (my - 12) + "px) scale(1.5)", opacity: 1, offset: .45 },
      { transform: "translate(" + (b.x - 10) + "px," + (b.y - 12) + "px) scale(.4)", opacity: .2 }
    ], { duration: 700, easing: "cubic-bezier(.45,.05,.3,1)" });
    anim.onfinish = function () {
      f.remove();
      var tab = q('.tab[data-go="profile"]') || q("#profBtn");
      if (tab) { tab.classList.remove("pop"); void tab.offsetWidth; tab.classList.add("pop"); }
    };
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-fav],[data-zfav],#pdFav");
    if (!b) return;
    var id = b.getAttribute("data-fav") || b.getAttribute("data-zfav"), wasOn = id ? (S.favs || []).indexOf(id) >= 0 : b.classList.contains("on");
    setTimeout(function () {
      var nowOn = id ? (S.favs || []).indexOf(id) >= 0 : b.classList.contains("on");
      if (nowOn === wasOn) return;
      qa(id ? '[data-fav="' + id + '"],[data-zfav="' + id + '"]' : "#pdFav").forEach(function (x) {
        x.classList.remove("fav-pop"); void x.offsetWidth; x.classList.add("fav-pop");
      });
      if (nowOn && b.isConnected) {
        var c = centerOf(b); burst(null, c.x, c.y, { n: 8, d: 26 });
        var tab = q('.tab[data-go="profile"]') || q("#profBtn"), zf = q("#zf");
        if (zf && zf.hidden === false) return;
        flyTo(b, tab, "♥");
      }
    }, 0);
  }, true);
  document.addEventListener("animationend", function (e) { if (e.target.classList && e.target.classList.contains("fav-pop")) e.target.classList.remove("fav-pop"); });

  /* rewards: burst where the reward was claimed (the app's own handler then re-renders) */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".mbtn.claim,#dcClaim:not([disabled]),[data-sk-new]");
    if (!b) return;
    var c = centerOf(b); burst(null, c.x, c.y, { n: 16, d: 56, cols: ["#fde68a", "#c084fc", "#A855F7", "#ffffff"] });
  }, true);

  /* chips: spring when selected */
  document.addEventListener("click", function (e) {
    var c = e.target.closest && e.target.closest(".chip");
    if (!c) return;
    requestAnimationFrame(function () { if (c.classList.contains("on")) { c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump"); } });
  });

  /* ---------- sheets: smooth close, swipe down to close, no replay on refresh ---------- */
  var _open = window.openSheet, _close = window.closeSheet, closing = 0;
  window.openSheet = function () {
    var sh = q("#sheet"), wasOpen = sh && !sh.hidden && !sh.classList.contains("closing");
    if (closing) { clearTimeout(closing); closing = 0; }
    if (sh) sh.classList.remove("closing");
    var r = _open.apply(this, arguments);
    var body = q("#sheetBody");
    if (body) { body.classList.toggle("flip", !!wasOpen); body.style.transform = ""; }
    if (sh && !wasOpen) { sh.style.animation = "none"; void sh.offsetWidth; sh.style.animation = ""; }
    return r;
  };
  window.closeSheet = function () {
    var sh = q("#sheet");
    if (!sh || sh.hidden || closing) return;
    if (RM()) { _close(); return; }
    sh.classList.add("closing");
    closing = setTimeout(function () { closing = 0; sh.classList.remove("closing"); var b = q("#sheetBody"); if (b) b.style.transform = ""; _close(); }, 300);
  };
  (function drag() {
    var body = q("#sheetBody"); if (!body) return;
    var y0 = 0, dy = 0, t0 = 0, on = false;
    body.addEventListener("pointerdown", function (e) {
      if (window.innerWidth >= 700 || e.button > 0) return;
      var r = body.getBoundingClientRect();
      if (body.scrollTop > 0 || e.clientY - r.top > 48) return;
      on = true; y0 = e.clientY; dy = 0; t0 = performance.now(); body.style.transition = "none";
    });
    window.addEventListener("pointermove", function (e) {
      if (!on) return; dy = Math.max(0, e.clientY - y0);
      body.style.transform = "translate3d(0," + dy + "px,0)";
    }, { passive: true });
    function end() {
      if (!on) return; on = false;
      var v = dy / Math.max(1, performance.now() - t0);
      body.style.transition = "transform .45s cubic-bezier(.22,1,.36,1)";
      if (dy > 110 || (v > .6 && dy > 30)) { body.style.transform = "translate3d(0,100%,0)"; setTimeout(function () { body.style.transition = ""; _close(); body.style.transform = ""; }, 280); }
      else { body.style.transform = ""; setTimeout(function () { body.style.transition = ""; }, 460); }
    }
    window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  })();

  /* ---------- language switch: soft crossfade ---------- */
  var _setLang = window.setLang;
  window.setLang = function () {
    var app = q("#app"); if (app && !RM()) { app.classList.remove("lang-swap"); void app.offsetWidth; app.classList.add("lang-swap"); setTimeout(function () { app.classList.remove("lang-swap"); }, 500); }
    var r = _setLang.apply(this, arguments);
    setTimeout(function () { placeInd(true); }, 30);
    return r;
  };

  /* ---------- home: banner swipe, animated dots ---------- */
  var _paint = window.paintBanner;
  window.paintBanner = function () {
    var r = _paint.apply(this, arguments);
    var b = q("#banner"); if (b && !RM()) { b.classList.remove("swap"); void b.offsetWidth; b.classList.add("swap"); }
    restartDots();
    return r;
  };
  function restartDots() {
    var d = q("#v-home .dots"); if (!d || RM()) return;
    d.classList.remove("auto"); void d.offsetWidth; d.classList.add("auto");
  }
  function homeExtras(rerender) {
    var b = q("#banner");
    if (b && !b._zz) {
      b._zz = 1; var x0 = null;
      b.addEventListener("pointerdown", function (e) { x0 = e.clientX; });
      b.addEventListener("pointerup", function (e) {
        if (x0 == null || typeof BANNERS === "undefined" || BANNERS.length < 2) return;
        var dx = e.clientX - x0; x0 = null;
        if (Math.abs(dx) < 40) return;
        bIdx = (bIdx + (dx < 0 ? 1 : -1) + BANNERS.length) % BANNERS.length; paintBanner();
        if (typeof haptic === "function") haptic(8);
      });
    }
    if (!rerender) restartDots();
  }

  /* ---------- Glücksrad: wind-up, long deceleration, ticking pointer ---------- */
  var justWon = false;
  window.zzWheelSpin = function (canvas, from, to, dur, n) {
    var ptr = q("#wbox .wheelptr"), step = 360 / n, last = -1, lastT = 0, t0 = performance.now();
    var anim = canvas.animate([
      { transform: "rotate(" + from + "deg)", easing: "cubic-bezier(.45,0,.55,1)" },
      { transform: "rotate(" + (from - 14) + "deg)", offset: .07, easing: "cubic-bezier(.1,.55,.06,1)" },
      { transform: "rotate(" + to + "deg)" }
    ], { duration: dur, fill: "forwards" });
    anim.onfinish = function () { canvas.style.transform = "rotate(" + to + "deg)"; try { anim.cancel(); } catch (e) { /* ignore */ } };
    justWon = true;
    (function tick(t) {
      if (!canvas.isConnected || t - t0 > dur + 50) return;
      var m = getComputedStyle(canvas).transform, ang = 0;
      if (m && m !== "none") { var v = m.split("(")[1].split(")")[0].split(","); ang = Math.atan2(+v[1], +v[0]) * 180 / Math.PI; }
      var idx = Math.floor((((360 - ang) % 360) + 360) % 360 / step);
      if (idx !== last) {
        last = idx;
        if (ptr && t - lastT > 45) { lastT = t; ptr.classList.remove("tick"); void ptr.offsetWidth; ptr.classList.add("tick"); if (typeof haptic === "function" && t - t0 > dur * .55) haptic(4); }
      }
      requestAnimationFrame(tick);
    })(t0);
  };
  window.zzWheelWin = function () {
    if (!justWon) return; justWon = false;
    var bx = q("#wbox"); if (bx && !RM()) { bx.classList.add("win"); }
  };

  /* ---------- images: shimmer until loaded ---------- */
  function watchImgs(root) {
    qa(".pk img:not(.ld)", root).forEach(function (img) {
      if (img.complete && img.naturalWidth) { img.classList.add("ld"); return; }
      var pk = img.parentElement; if (pk) pk.classList.add("loading");
      var done = function () { img.classList.add("ld"); if (pk) pk.classList.remove("loading"); };
      img.addEventListener("load", done, { once: true }); img.addEventListener("error", done, { once: true });
    });
  }
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) { var n = ms[i].addedNodes[j]; if (n.nodeType === 1) watchImgs(n); }
  }).observe(document.body, { childList: true, subtree: true });

  /* ---------- on-screen keyboard: keep nav out of the way ---------- */
  document.addEventListener("focusin", function (e) {
    if (window.innerWidth >= 1024) return;
    if (e.target.matches && e.target.matches("input:not([type=checkbox]):not([type=radio]),textarea,select")) document.body.classList.add("kb");
  });
  document.addEventListener("focusout", function () { setTimeout(function () { var a = document.activeElement; if (!a || !a.matches || !a.matches("input,textarea,select")) document.body.classList.remove("kb"); }, 60); });

  /* ---------- first paint ---------- */
  function boot() {
    placeInd(true);
    var v = typeof cur !== "undefined" && q("#v-" + cur);
    if (v && !q("#app").hidden) { reveal(v); bindCards(v); if (cur === "home") homeExtras(); }
  }
  var appEl = q("#app");
  if (appEl) new MutationObserver(function () { if (!appEl.hidden) boot(); }).observe(appEl, { attributes: true, attributeFilter: ["hidden"] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placeInd(true); });
  boot();
})();
