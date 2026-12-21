/* ZAPFZONE App · Shared demo data adapter
 *
 * Reads the shared demo document written by the ZAPFZONE Control Center
 * (localStorage key "zapfzone.shared.demo.v1", same origin) and applies it to
 * the existing app data (PRODUCTS, BANNERS, EVENTS, PROMOS, texts).
 *
 * - If there is no valid shared document, NOTHING changes: the app keeps its
 *   built-in demo data exactly as before.
 * - The adapter never writes the shared document and never touches the app's
 *   own state key except through the app's own save() (inbox entries).
 * - Demo only: no backend, no sync between devices.
 *
 * Hooks (called from index.html):
 *   ZZApp.applyCatalog()  right before the app loads its state (PRODUCTS ready)
 *   ZZApp.applyRest()     at the end of the main script (TX, EVENTS ready)
 *   ZZApp.knownId(id)     used by migrateState to keep favourites of products
 *                         that are hidden for now
 */
(function () {
  "use strict";
  var ZS = window.ZZShared;
  var LANGS = ["de", "en", "ua", "ru", "pl", "tr"];
  var params = new URLSearchParams(location.search);
  var PREVIEW = params.get("zz-preview") === "1" && window.top !== window;
  var state = { doc: null, view: null, known: {}, txBackup: {}, txAdded: [], applied: false, origProducts: null, origBanners: null, origBannerKeys: null, origEvents: null, origPromos: null, origCats: null };

  /* preview inside the Control Center shows the draft; everywhere else the newer of draft and published data */
  function readDoc() {
    if (!ZS) return null;
    if (PREVIEW || !ZS.current) { var r = ZS.read(); return r.doc && (r.status === "ok" || r.status === "migrated") ? r.doc : null; }
    return ZS.current();
  }
  /* published data: load on start, again every 5 minutes and when the screen becomes visible (kiosk) */
  function watchLive() {
    if (!ZS || !ZS.fetchLive || PREVIEW) return;
    ZS.fetchLive();
    setInterval(function () { ZS.fetchLive(); }, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) ZS.fetchLive(); });
  }

  function lang() { try { return (S && S.lang) || "de"; } catch (e) { return "de"; } }
  function txt(o) { if (!o) return ""; if (typeof o === "string") return o; return o[lang()] || o.de || o.en || ""; }
  function row(o) { return LANGS.map(function (l) { return (o && (o[l] || o.de || o.en)) || ""; }); }
  function hasText(o) { return !!(o && Object.keys(o).some(function (k) { return o[k]; })); }
  function safeColor(c, fb) { return /^#[0-9a-fA-F]{3,8}$/.test(String(c || "")) ? c : fb; }
  function safeGradient(g, fb) { g = String(g || ""); return /^(linear|radial)-gradient\([#(),.%\w\s-]+\)$/.test(g) && g.length < 200 ? g : fb; }
  function safeURL(u) { u = String(u || ""); return /^(blob:|https:\/\/|data:image\/|\.{0,2}\/)[^"'()<>\s]*$/.test(u) ? u : null; }
  function img(ref) { if (!ref) return null; var u = ZS.imageURLSync(ref); return safeURL(u); }
  function setTX(key, values) {
    if (!(key in state.txBackup)) { state.txBackup[key] = Object.prototype.hasOwnProperty.call(TX, key) ? TX[key] : undefined; }
    TX[key] = values;
  }
  function restoreTX() {
    Object.keys(state.txBackup).forEach(function (k) { if (state.txBackup[k] === undefined) delete TX[k]; else TX[k] = state.txBackup[k]; });
    state.txBackup = {};
  }
  function replaceArray(arr, items) { arr.length = 0; Array.prototype.push.apply(arr, items); }
  function daysBetween(a, b) { return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5); }

  /* ---------------- catalog (before loadState) ---------------- */
  function catKey(c) { return c ? ((c.legacyKeys && c.legacyKeys.app) || c.key || c.id) : "other"; }
  function toAppProduct(p) {
    var id = (p.legacyIds && p.legacyIds.app) || p.id;
    var cat = catKey(p.category);
    var o = {
      id: id, cat: cat, size: p.unit || "", kind: (p.appearance && p.appearance.kind) || "box",
      c: safeColor(p.appearance && p.appearance.color, "#7c3aed"),
      price: p.pricing.regular == null ? null : Math.round(p.pricing.regular) / 100,
      stock: p.availability === "out_of_stock" ? 0 : (p.stock == null ? 999 : Math.max(0, Math.floor(+p.stock || 0))),
      stockKnown: p.stock != null || p.availability === "out_of_stock",
      zc: true, flavour: p.flavour || "", sub: p.subcategory || "", age: +p.ageRestriction || 0, country: p.countryOfOrigin || (p.attributes && p.attributes.country) || null,
      deposit: p.deposit == null ? null : p.deposit / 100, ean: p.ean || null, tier: p.tier || "core", featured: !!p.featured, sort: +p.sort || 0,
      img: null, imgSrc: p.imageSource ? { barcode: (String(p.imageSource).match(/\b\d{8,14}\b/) || [""])[0] } : null,
      _zzDesc: hasText(p.description) ? p.description : p.shortDescription,
      _zz: true, _zzId: p.id, _zzImage: p.image || null,
      _zzPrice: p.pricing.discounted ? Math.round(p.pricing.price) / 100 : null,
      _zzOff: p.pricing.discounted ? p.pricing.percent : 0,
      _zzBrand: p.brand ? p.brand.name : "Zone Basics",
      _zzPop: Math.max(1, Math.min(10, +p.popularity || 1)),
      _zzName: p.name, _zzSort: +p.sort || 0
    };
    Object.defineProperty(o, "name", { enumerable: true, configurable: true, get: function () { return txt(o._zzName) || o.id; } });
    Object.defineProperty(o, "desc", { enumerable: true, configurable: true, get: function () { return txt(o._zzDesc); } });
    Object.defineProperty(o, "icon", { configurable: true, get: function () {
      o.img = img(o._zzImage) || null;
      return '<span class="pk">' + pack(o) + "</span>";
    } });
    o.img = img(o._zzImage);
    o.alc = cat === "beer" || cat === "spirits" || !!p.alcohol || o.age > 0;
    o.ship = cat !== "eis" && !o.alc;
    o.brand = o._zzBrand; o.pop = o._zzPop; o.off = o._zzOff;
    return o;
  }
  function buildView(doc) {
    var v = ZS.forPlatform(doc, "app");
    /* app shows prices: skip products without a real price */
    /* products without a price are shown with "Preis noch nicht festgelegt"; tobacco is never listed in the app */
    v.products = v.products.filter(function (p) { return p.pricing && !(p.category && catKey(p.category) === "tabak"); });
    /* same order as the built-in range: featured first, then recommended additions, then by sort */
    var rank = function (p) { return p.featured ? 0 : (p.tier === "recommended" ? 1 : 2); };
    v.products.sort(function (a, b) { return rank(a) - rank(b) || (a.sort || 0) - (b.sort || 0); });
    return v;
  }
  function arrangeHome(list, content) {
    var feat = (content && content.featuredProductIds) || [], rec = (content && content.recommendedProductIds) || [];
    if (!feat.length && !rec.length) return list;
    var byZz = {}; list.forEach(function (p) { byZz[p._zzId] = p; });
    var used = {}, head = [], mid = [];
    feat.forEach(function (id) { var p = byZz[id]; if (p && p.stock > 0 && head.length < 8 && !used[p.id]) { head.push(p); used[p.id] = 1; } });
    if (feat.length) list.forEach(function (p) { if (head.length < 8 && p.stock > 0 && !used[p.id]) { head.push(p); used[p.id] = 1; } });
    if (!feat.length) { list.forEach(function (p) { if (head.length < 8 && p.stock > 0 && !used[p.id]) { head.push(p); used[p.id] = 1; } }); }
    rec.forEach(function (id) { var p = byZz[id]; if (p && mid.length < 6 && !used[p.id]) { mid.push(p); used[p.id] = 1; } });
    var rest = list.filter(function (p) { return !used[p.id]; });
    /* home "popular" = in-stock products 0..7, "new" = positions 8..13 */
    var out = head.slice();
    if (rec.length) { out = out.concat(mid, rest); } else { out = out.concat(rest); }
    return out;
  }
  function applyCatalog() {
    state.doc = readDoc();
    if (!state.doc) return false;
    if (!state.origProducts) state.origProducts = PRODUCTS.slice();
    state.view = buildView(state.doc);
    state.known = {};
    state.doc.products.forEach(function (p) { state.known[p.id] = 1; if (p.legacyIds && p.legacyIds.app) state.known[p.legacyIds.app] = 1; });
    /* an empty Control Center catalog means "not entered yet": keep the built-in list */
    if (!state.doc.products.length) { replaceArray(PRODUCTS, state.origProducts); state.applied = true; return true; }
    var list = state.view.products.map(toAppProduct);
    replaceArray(PRODUCTS, arrangeHome(list, state.view.content));
    state.applied = true;
    return true;
  }

  /* ---------------- everything that needs TX / EVENTS ---------------- */
  function applyTexts() {
    restoreTX();
    var v = state.view, doc = state.doc;
    /* categories */
    if (!state.origCats) state.origCats = SH_CATS.slice();
    var cats = state.origCats.slice();
    v.categories.forEach(function (c) {
      var k = catKey(c);
      if (hasText(c.name)) setTX("cat_" + k, row(c.name));
      if (hasText(c.description)) setTX("cd_" + k, row(c.description));
      if (cats.indexOf(k) < 0) cats.splice(Math.max(1, cats.length - 1), 0, k);
    });
    replaceArray(SH_CATS, cats.filter(function (k) { return k === "all" || k === "other" || state.origCats.indexOf(k) >= 0 || PRODUCTS.some(function (p) { return p.cat === k; }); }));
    /* banners (app home) */
    if (!state.origBanners) { state.origBanners = BANNERS.slice(); state.origBannerKeys = BANNER_KEYS.slice(); }
    var bans = v.banners.filter(function (b) { return b.placement === "app-home"; });
    var nb = [], nk = [];
    bans.forEach(function (b) {
      var key = (b.legacyIds && b.legacyIds.app) || ("zzb_" + b.id.replace(/\W/g, ""));
      setTX(key + "_t", row(b.title)); setTX(key + "_p", row(b.text));
      var u = img(b.image), g = safeGradient(b.gradient, "linear-gradient(150deg,#6d28d9,#09080D 70%)");
      nb.push({ t: txt(b.title), p: txt(b.text), g: u ? "linear-gradient(180deg,rgba(0,0,0,.05),rgba(0,0,0,.7)),url(" + u + ") center/cover" : g });
      nk.push(key);
    });
    replaceArray(BANNERS, nb); replaceArray(BANNER_KEYS, nk);
    if (typeof bIdx !== "undefined" && bIdx >= BANNERS.length) bIdx = 0;
    /* events */
    if (!state.origEvents) state.origEvents = EVENTS.slice();
    var today = ZS.berlinDay();
    replaceArray(EVENTS, v.events.filter(function (e) { return e.date; }).map(function (e) {
      var id = (e.legacyIds && e.legacyIds.app) || ("zze_" + e.id.replace(/\W/g, ""));
      setTX(id + "_t", row(e.title)); setTX(id + "_g", row(e.category)); setTX(id + "_d", row(e.description));
      return { id: id, off: daysBetween(today, e.date), time: /^\d{1,2}:\d{2}$/.test(e.time || "") ? e.time : "19:00", _zz: true };
    }));
    /* promo codes */
    if (!state.origPromos) state.origPromos = JSON.parse(JSON.stringify(PROMOS));
    Object.keys(PROMOS).forEach(function (k) { delete PROMOS[k]; });
    v.promotions.forEach(function (p) {
      if (p.code && p.discountType !== "fixed" && p.value > 0) PROMOS[p.code] = { pct: Math.min(90, p.value), label: txt(p.title) || p.code, _zz: true };
    });
    /* Z-Club levels: names and point thresholds (first level always starts at 0) */
    try {
      if (!state.origLevels) state.origLevels = LEVELS.map(function (l) { return { xp: l.xp, name: l.name }; });
      var lv = ((doc.zclub && doc.zclub.levels) || []).filter(function (l) { return l && l.name; }).slice()
        .sort(function (a, b) { return (a.minPoints || 0) - (b.minPoints || 0); })
        .map(function (l) { return { xp: Math.max(0, Math.round(Number(l.minPoints) || 0)), name: String(l.name).slice(0, 24) }; });
      if (lv.length) { lv[0].xp = 0; replaceArray(LEVELS, lv); }
    } catch (e) { /* LEVELS not available in this app version */ }
    /* Glücksrad segments: kind and value (the 1 spin/day rule stays in the app code) */
    try {
      if (!state.origWSEG) state.origWSEG = WSEG.map(function (x) { return Object.assign({}, x); });
      var segs = ((doc.games && doc.games.wheel && doc.games.wheel.segments) || []).filter(function (x) { return x && (x.kind === "pts" || x.kind === "disc" || x.kind === "surp"); });
      if (segs.length >= 4 && segs.length <= 12) {
        replaceArray(WSEG, segs.map(function (x) {
          var o = { k: x.kind };
          if (x.kind === "pts") o.v = Math.max(0, Math.min(1000, Math.round(Number(x.value) || 0)));
          if (x.kind === "disc") o.v = Math.max(1, Math.min(50, Math.round(Number(x.value) || 0)));
          if (x.kind === "surp" && hasText(x.label)) o.l = x.label;
          return o;
        }));
      }
      var wcfg = (doc.games && doc.games.wheel) || {};
      setTX("wh_r_disc", ["{v} % Rabatt", "{v}% off", "Знижка {v} %", "Скидка {v} %", "Rabat {v}%", "%{v} indirim"]);
      setTX("wh_r_surp", ["Überraschung", "Surprise", "Сюрприз", "Сюрприз", "Niespodzianka", "Sürpriz"]);
      if (wcfg.redeemable) setTX("not_redeem", hasText(wcfg.redeemNote) ? row(wcfg.redeemNote) : ["Heute im Kiosk vorzeigen", "Show it in the kiosk today", "Покажіть сьогодні в кіоску", "Покажите сегодня в киоске", "Pokaż dziś w kiosku", "Bugün kioskta göster"]);
      else setTX("not_redeem", ["Nicht einlösbar", "Not redeemable", "Не можна використати", "Нельзя использовать", "Nie do wykorzystania", "Kullanılamaz"]);
    } catch (e) { /* WSEG not available in this app version */ }
    /* prices only when the admin says they are real */
    try { FEATURES.showPrices = !!(doc.appContent && doc.appContent.showPrices); if (window.kioskStyle) kioskStyle(); } catch (e) { /* ignore */ }
    /* home hero */
    var c = v.content || {};
    if (c.homeHero && hasText(c.homeHero.title)) setTX("home_hero_h", row(c.homeHero.title));
    if (c.homeHero && hasText(c.homeHero.text)) setTX("home_hero_p", row(c.homeHero.text));
    /* brand / popularity / offer (the app's own META table runs later and would overwrite them) */
    PRODUCTS.forEach(function (p) { if (p._zz) { p.brand = p._zzBrand; p.pop = p._zzPop; p.off = p._zzOff; } });
    /* activities visibility: hide entry points of disabled activities */
    var act = c.activities || {}, hide = [];
    if (act.wheel === false) hide.push("spin");
    if (act.reaction === false) hide.push("reaction");
    if (act.quiz === false) hide.push("quiz");
    if (act.events === false) hide.push("events");
    var st = document.getElementById("zz-adapter-style");
    if (!st) { st = document.createElement("style"); st.id = "zz-adapter-style"; document.head.appendChild(st); }
    st.textContent = hide.map(function (k) { return '[data-go="' + k + '"]'; }).join(",") + (hide.length ? "{display:none!important}" : "");
    /* notifications + announcement -> app inbox (once per id) */
    var items = v.notifications.filter(function (n) { return !n.language || n.language === "all" || n.language === lang(); }).map(function (n) { return { id: n.id + "@" + (n.publishedAt || n.updatedAt || ""), title: n.title, message: n.message, type: n.type }; });
    if (c.announcement && c.announcement.active && hasText(c.announcement.title)) items.push({ id: "ann_" + (c.announcement.id || ""), title: c.announcement.title, message: c.announcement.text, type: "info" });
    try {
      if (!Array.isArray(S.zzSeen)) S.zzSeen = [];
      var added = false;
      items.forEach(function (n) {
        var key = "zzn_" + n.id.replace(/\W/g, "_");
        setTX(key, LANGS.map(function (l) { var t1 = (n.title && (n.title[l] || n.title.de)) || "", m = (n.message && (n.message[l] || n.message.de)) || ""; return m ? t1 + " · " + m : t1; }));
        if (S.zzSeen.indexOf(n.id) < 0) {
          S.zzSeen.push(n.id); S.zzSeen = S.zzSeen.slice(-100);
          S.inbox = [{ id: "zz" + Math.random().toString(36).slice(2, 9), t: Date.now(), k: key, p: {}, type: n.type === "promo" ? "promo" : n.type === "event" ? "event" : "info", read: false }].concat(S.inbox || []).slice(0, 60);
          added = true;
        }
      });
      if (added) { save(); if (typeof updateBell === "function") updateBell(); }
    } catch (e) { /* state not ready: ignore */ }
  }

  function restoreBuiltIn() {
    /* shared data was removed or became invalid: go back to the app's own data */
    if (!state.applied) return;
    restoreTX();
    if (state.origProducts) replaceArray(PRODUCTS, state.origProducts);
    if (state.origBanners) { replaceArray(BANNERS, state.origBanners); replaceArray(BANNER_KEYS, state.origBannerKeys); }
    if (state.origEvents) replaceArray(EVENTS, state.origEvents);
    if (state.origPromos) { Object.keys(PROMOS).forEach(function (k) { delete PROMOS[k]; }); Object.assign(PROMOS, state.origPromos); }
    if (state.origCats) replaceArray(SH_CATS, state.origCats);
    try { FEATURES.showPrices = false; if (window.kioskStyle) kioskStyle(); } catch (e) { /* ignore */ }
    try { if (state.origLevels) replaceArray(LEVELS, state.origLevels); if (state.origWSEG) replaceArray(WSEG, state.origWSEG); } catch (e) { /* ignore */ }
    var st = document.getElementById("zz-adapter-style"); if (st) st.textContent = "";
    state.applied = false; state.doc = null; state.view = null;
  }

  function wrapFunctions() {
    /* exact sale price from the shared pricing (fixed discounts, rounding) */
    var origPrice = window.price;
    if (typeof origPrice === "function") window.price = function (p) { return p && p._zz && p._zzPrice != null && p.off ? p._zzPrice : origPrice(p); };
    /* no banners active: render home without the banner block */
    var origHome = window.renderHome;
    if (typeof origHome === "function") window.renderHome = function () {
      if (BANNERS.length) return origHome.apply(this, arguments);
      BANNERS.push({ t: "", p: "", g: "transparent" }); BANNER_KEYS.push("__zz_none");
      try { origHome.apply(this, arguments); } finally {
        BANNERS.length = 0; BANNER_KEYS.length = 0;
        var b = document.getElementById("banner");
        if (b) { var dots = b.nextElementSibling, sec = b.previousElementSibling; b.remove(); if (dots && dots.classList.contains("dots")) dots.remove(); if (sec && sec.classList.contains("sec")) sec.remove(); }
      }
    };
    var origPaint = window.paintBanner;
    if (typeof origPaint === "function") window.paintBanner = function () { if (BANNERS.length) origPaint.apply(this, arguments); };
    /* product details: show the shared description when there is one */
    var origShow = window.showProduct;
    if (typeof origShow === "function") window.showProduct = function (id) {
      var p = PRODUCTS.find(function (x) { return x.id === id; });
      var r = origShow.apply(this, arguments);
      if (p && p._zz && p.desc) { var lead = document.querySelector("#sheetBody .lead"); if (lead) lead.textContent = p.desc; }
      return r;
    };
  }

  function refresh() {
    var doc = readDoc();
    if (!doc) { restoreBuiltIn(); }
    else { applyCatalog(); applyTexts(); }
    preload();
    try { if (typeof render === "function" && typeof cur !== "undefined" && !document.getElementById("app").hidden) render(cur); if (typeof updateBell === "function") updateBell(); } catch (e) { console.warn("ZAPFZONE adapter: re-render failed", e); }
  }
  function preload() {
    if (!state.doc) return;
    var refs = [];
    state.doc.products.forEach(function (p) { if (p.image) refs.push(p.image); });
    state.doc.banners.forEach(function (b) { if (b.image) refs.push(b.image); });
    var pending = refs.filter(function (r) { return /^asset:/.test(r) && !ZS.imageURLSync(r); });
    if (!pending.length) return;
    ZS.preloadImages(pending).then(function () { try { if (!document.getElementById("app").hidden) render(cur); } catch (e) { /* ignore */ } });
  }

  function applyRest() {
    if (PREVIEW) {
      /* inside the Control Center preview: never write the visitor's app data */
      window.save = function () {};
      try { S.onboarded = true; if (!S.name) S.name = "Demo"; } catch (e) { /* ignore */ }
    }
    wrapFunctions();
    if (state.applied) { applyTexts(); preload(); }
    var t = null;
    ZS.subscribe(function (msg) {
      if (msg && msg.type !== "doc") return;
      clearTimeout(t); t = setTimeout(refresh, 60);
    });
    watchLive();
  }

  window.ZZApp = Object.freeze({
    applyCatalog: function () { try { return applyCatalog(); } catch (e) { console.warn("ZAPFZONE adapter: catalog not applied", e); state.applied = false; return false; } },
    applyRest: function () { try { applyRest(); } catch (e) { console.warn("ZAPFZONE adapter: texts not applied", e); } },
    knownId: function (id) { return !!state.known[id]; },
    connected: function () { return state.applied; },
    preview: PREVIEW
  });
  window.__ZZ_ADAPTER__ = { platform: "app", version: 1 };
})();
