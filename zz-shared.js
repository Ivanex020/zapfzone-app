/*!
 * ZAPFZONE Shared Data Service · zz-shared.js
 * Contract: zapfzone.shared.demo.v1 · schemaVersion 1
 * (the key name keeps "demo" so existing data stays readable)
 *
 * Two sources:
 *  1. Draft: the admin's working copy in this browser's localStorage.
 *  2. Published: zapfzone-admin/data/live.json on GitHub Pages. This is what
 *     every customer device loads. It is updated by uploading the file that
 *     the admin's "Publish" button creates (protected by the GitHub login).
 * current() returns whichever of the two is newer.
 * No server. Never store secrets, passwords or personal customer data here.
 *
 * The SAME file is copied into all three repositories (admin, website, app).
 * Website and app only READ. Only the admin writes.
 */
(function (root) {
  "use strict";

  var NS = "zapfzone.shared.demo.v1";
  var SCHEMA_VERSION = 1;
  var SERVICE_VERSION = "1.0.0";
  var KEY_DOC = NS;
  var KEY_LOG = NS + ".log";
  var KEY_BACKUP_PREFIX = NS + ".backup.";
  var KEY_LIVE = "zapfzone.shared.live.v1";
  var LIVE_URL = "/zapfzone-admin/data/live.json";
  var PUBLISH_STRIP = ["orders", "customers"];
  var MAX_BACKUPS = 3;
  var MAX_LOG = 500;
  var SOFT_LIMIT_BYTES = 3.5 * 1024 * 1024; /* warn before the ~5 MB origin quota */
  var LANGS = ["de", "en", "ua", "ru"]; /* PL and TR switched off (texts stay in the dictionary) */
  var PLATFORMS = ["website", "app", "both"];
  var TZ = "Europe/Berlin";

  /* Fixed game and loyalty rules. Not editable in the admin. */
  var FIXED_RULES = Object.freeze({
    wheel: Object.freeze({ spinsPerDay: 1, timezone: TZ, paidExtraSpins: false }),
    reaction: Object.freeze({ attemptsPerDay: 3, timezone: TZ }),
    stammkarte: Object.freeze({ positions: 10, stampAsset: "original-logo" })
  });

  /* Keys of the existing products. The admin must never write them. */
  var FOREIGN_KEYS = Object.freeze([
    "zapfzone-app-v1", "zapfzone_demo_v2", "zapfzone-xp", "zapfzone-best",
    "zapfzone-fav", "zapfzone-quizbest"
  ]);

  var MODULES = ["settings", "categories", "brands", "products", "promotions", "banners",
    "websiteContent", "appContent", "events", "orders", "customers", "zclub", "rewards",
    "games", "notifications"];
  var LIST_MODULES = ["categories", "brands", "products", "promotions", "banners", "events",
    "orders", "customers", "rewards", "notifications"];

  /* ---------------- helpers ---------------- */
  function nowISO() { return new Date().toISOString(); }
  function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function uid(prefix) {
    var a = "abcdefghijkmnpqrstuvwxyz23456789", s = "";
    var buf = null;
    try { buf = new Uint8Array(10); root.crypto.getRandomValues(buf); } catch (e) { buf = null; }
    for (var i = 0; i < 10; i++) s += a[(buf ? buf[i] : Math.floor(Math.random() * 256)) % a.length];
    return (prefix || "id") + "_" + s;
  }
  function byteLength(str) {
    try { return new Blob([str]).size; } catch (e) { return String(str).length * 2; }
  }

  /* Day key (YYYY-MM-DD) in Europe/Berlin */
  function berlinDay(date) {
    var d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
    try {
      var parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
      var o = {};
      parts.forEach(function (p) { o[p.type] = p.value; });
      return o.year + "-" + o.month + "-" + o.day;
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  /* Localised text with fallback de -> en -> first value */
  function text(obj, lang) {
    if (obj == null) return "";
    if (typeof obj === "string") return obj;
    if (!isObj(obj)) return String(obj);
    if (obj[lang]) return obj[lang];
    if (lang === "uk" && obj.ua) return obj.ua;
    if (obj.de) return obj.de;
    if (obj.en) return obj.en;
    for (var k in obj) if (obj[k]) return obj[k];
    return "";
  }

  var LOCALES = { de: "de-DE", en: "en-GB", ua: "uk-UA", ru: "ru-RU", pl: "pl-PL", tr: "tr-TR" };
  function money(cents, lang) {
    var v = (Number(cents) || 0) / 100;
    try { return new Intl.NumberFormat(LOCALES[lang] || "de-DE", { style: "currency", currency: "EUR" }).format(v); }
    catch (e) { return v.toFixed(2).replace(".", ",") + " €"; }
  }

  /* ---------------- storage availability ---------------- */
  var _available = null;
  function available() {
    if (_available !== null) return _available;
    try {
      var k = NS + ".__probe";
      root.localStorage.setItem(k, "1");
      root.localStorage.removeItem(k);
      _available = true;
    } catch (e) { _available = false; }
    return _available;
  }
  function lsGet(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) {
    try { root.localStorage.setItem(k, v); return { ok: true }; }
    catch (e) { return { ok: false, error: (e && (e.name === "QuotaExceededError" || e.code === 22)) ? "quota" : "unavailable" }; }
  }
  function lsRemove(k) { try { root.localStorage.removeItem(k); } catch (e) { /* ignore */ } }

  /* ---------------- validation ---------------- */
  function validate(doc) {
    var errors = [], warnings = [];
    if (!isObj(doc)) return { valid: false, errors: ["root:not-an-object"], warnings: warnings };
    if (typeof doc.schemaVersion !== "number") errors.push("schemaVersion:missing");
    else if (doc.schemaVersion > SCHEMA_VERSION) errors.push("schemaVersion:newer-than-supported");
    LIST_MODULES.forEach(function (m) {
      if (doc[m] == null) return;
      if (!Array.isArray(doc[m])) { errors.push(m + ":not-an-array"); return; }
      var seen = {};
      doc[m].forEach(function (it, i) {
        if (!isObj(it)) { errors.push(m + "[" + i + "]:not-an-object"); return; }
        if (!it.id || typeof it.id !== "string") errors.push(m + "[" + i + "]:id-missing");
        else if (seen[it.id]) errors.push(m + "[" + i + "]:id-duplicate:" + it.id);
        else seen[it.id] = 1;
        if (it.visibility != null && PLATFORMS.indexOf(it.visibility) < 0) errors.push(m + "[" + i + "]:visibility-invalid");
      });
    });
    ["settings", "websiteContent", "appContent", "zclub", "games"].forEach(function (m) {
      if (doc[m] != null && !isObj(doc[m])) errors.push(m + ":not-an-object");
    });
    (doc.products || []).forEach(function (p, i) {
      if (!isObj(p)) return;
      if (p.price != null && (typeof p.price !== "number" || !isFinite(p.price) || p.price < 0)) errors.push("products[" + i + "]:price-invalid");
      if (p.salePrice != null && (typeof p.salePrice !== "number" || p.salePrice < 0)) errors.push("products[" + i + "]:salePrice-invalid");
      if (p.salePrice != null && p.price != null && p.salePrice >= p.price) warnings.push("products[" + i + "]:salePrice-not-lower");
      if (p.image && /^data:/.test(p.image) && p.image.length > 60000) warnings.push("products[" + i + "]:large-inline-image");
    });
    return { valid: errors.length === 0, errors: errors, warnings: warnings };
  }

  /* Enforce structure and fixed rules (never throws) */
  function normalize(doc) {
    var d = isObj(doc) ? doc : {};
    LIST_MODULES.forEach(function (m) { if (!Array.isArray(d[m])) d[m] = []; });
    ["settings", "websiteContent", "appContent", "zclub", "games"].forEach(function (m) { if (!isObj(d[m])) d[m] = {}; });
    d.games.rules = clone(FIXED_RULES);
    if (!isObj(d.zclub.stammkarte)) d.zclub.stammkarte = {};
    d.zclub.stammkarte.positions = FIXED_RULES.stammkarte.positions;
    d.schemaVersion = SCHEMA_VERSION;
    d.namespace = NS;
    if (!d.createdAt) d.createdAt = nowISO();
    if (!d.updatedAt) d.updatedAt = d.createdAt;
    if (typeof d.revision !== "number") d.revision = 0;
    return d;
  }

  /* ---------------- migrations ---------------- */
  /* Each step takes doc of version n and returns version n+1. */
  var MIGRATIONS = {
    /* 0 -> 1: documents written before versioning (no schemaVersion) */
    0: function (d) { d.schemaVersion = 1; return d; }
  };
  function needsMigration(doc) {
    return isObj(doc) && (typeof doc.schemaVersion !== "number" || doc.schemaVersion < SCHEMA_VERSION);
  }
  function migrate(doc) {
    var d = clone(doc), v = typeof d.schemaVersion === "number" ? d.schemaVersion : 0;
    while (v < SCHEMA_VERSION) {
      if (!MIGRATIONS[v]) throw new Error("No migration from schema " + v);
      d = MIGRATIONS[v](d);
      v = d.schemaVersion;
    }
    return normalize(d);
  }

  /* ---------------- backups ---------------- */
  function listBackups() {
    var out = [];
    try {
      for (var i = 0; i < root.localStorage.length; i++) {
        var k = root.localStorage.key(i);
        if (k && k.indexOf(KEY_BACKUP_PREFIX) === 0) {
          var raw = lsGet(k) || "";
          var meta = {};
          try { meta = JSON.parse(raw).__backup || {}; } catch (e) { meta = { corrupt: true }; }
          out.push({ key: k, createdAt: meta.createdAt || k.slice(KEY_BACKUP_PREFIX.length), reason: meta.reason || "", bytes: byteLength(raw) });
        }
      }
    } catch (e) { /* ignore */ }
    out.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
    return out;
  }
  function backup(reason, rawOverride) {
    var raw = rawOverride != null ? rawOverride : lsGet(KEY_DOC);
    if (!raw) return null;
    var payload;
    try { var parsed = JSON.parse(raw); payload = { __backup: { createdAt: nowISO(), reason: reason || "" }, doc: parsed }; }
    catch (e) { payload = { __backup: { createdAt: nowISO(), reason: (reason || "") + " (invalid-json)" }, raw: raw }; }
    var key = KEY_BACKUP_PREFIX + Date.now();
    var res = lsSet(key, JSON.stringify(payload));
    if (!res.ok) return null;
    var all = listBackups();
    all.slice(MAX_BACKUPS).forEach(function (b) { lsRemove(b.key); });
    return key;
  }
  function readBackup(key) {
    try { var p = JSON.parse(lsGet(key)); return p && p.doc ? p.doc : null; } catch (e) { return null; }
  }

  /* ---------------- read / write ---------------- */
  var _cache = { raw: null, result: null };

  /* read(): never writes, never throws. status: ok | empty | invalid | unavailable | migrated */
  function read() {
    if (!available()) return { status: "unavailable", doc: null, errors: ["localStorage-unavailable"] };
    var raw = lsGet(KEY_DOC);
    if (!raw) return { status: "empty", doc: null, errors: [] };
    if (raw === _cache.raw && _cache.result) return _cache.result;
    var parsed, result;
    try { parsed = JSON.parse(raw); }
    catch (e) {
      result = { status: "invalid", doc: null, errors: ["invalid-json"] };
      _cache = { raw: raw, result: result };
      return result;
    }
    var status = "ok";
    if (needsMigration(parsed)) {
      try { parsed = migrate(parsed); status = "migrated"; }
      catch (e) { result = { status: "invalid", doc: null, errors: ["migration-failed"] }; _cache = { raw: raw, result: result }; return result; }
    }
    var v = validate(parsed);
    if (!v.valid) result = { status: "invalid", doc: null, errors: v.errors, warnings: v.warnings };
    else result = { status: status, doc: normalize(parsed), errors: [], warnings: v.warnings };
    _cache = { raw: raw, result: result };
    return result;
  }
  function load() { var r = read(); return r.doc ? clone(r.doc) : null; }

  function save(doc, opts) {
    opts = opts || {};
    if (!available()) return { ok: false, error: "unavailable" };
    var d = normalize(clone(doc));
    var v = validate(d);
    if (!v.valid) return { ok: false, error: "invalid", errors: v.errors };
    var prev = read();
    if (prev.status === "migrated") backup("before-migration");
    if (!opts.keepMeta) {
      d.updatedAt = nowISO();
      d.updatedBy = opts.by || d.updatedBy || "admin";
      d.revision = (prev.doc && typeof prev.doc.revision === "number" ? prev.doc.revision : d.revision || 0) + 1;
    }
    var raw = JSON.stringify(d);
    var bytes = byteLength(raw);
    var res = lsSet(KEY_DOC, raw);
    if (!res.ok) return { ok: false, error: res.error, bytes: bytes };
    _cache = { raw: null, result: null };
    broadcast({ type: "doc", revision: d.revision });
    return { ok: true, bytes: bytes, warning: bytes > SOFT_LIMIT_BYTES ? "near-quota" : null, revision: d.revision, doc: d };
  }

  function update(mutator, opts) {
    var d = load();
    if (!d) return { ok: false, error: "empty" };
    var out = mutator(d);
    return save(out || d, opts);
  }

  function exportJSON(doc) {
    var d = doc || load();
    return JSON.stringify({ exportedAt: nowISO(), service: SERVICE_VERSION, namespace: NS, doc: d }, null, 2);
  }

  /* precheck(doc): structure check on raw data, before any migration or normalisation */
  function precheck(doc) {
    var errors = [];
    if (!isObj(doc)) return { valid: false, errors: ["root:not-an-object"] };
    if (!Array.isArray(doc.products)) errors.push("products:missing");
    LIST_MODULES.forEach(function (m) { if (doc[m] != null && !Array.isArray(doc[m])) errors.push(m + ":not-an-array"); });
    ["settings", "websiteContent", "appContent", "zclub", "games"].forEach(function (m) { if (doc[m] != null && !isObj(doc[m])) errors.push(m + ":not-an-object"); });
    if (typeof doc.schemaVersion === "number" && doc.schemaVersion > SCHEMA_VERSION) errors.push("schemaVersion:newer-than-supported");
    return { valid: !errors.length, errors: errors };
  }
  /* parseImport(text): returns { ok, doc } ready to save, or { ok:false, error, errors } */
  function parseImport(textValue) {
    var parsed;
    try { parsed = JSON.parse(textValue); } catch (e) { return { ok: false, error: "invalid-json" }; }
    var doc = isObj(parsed) && isObj(parsed.doc) ? parsed.doc : parsed;
    var pc = precheck(doc);
    if (!pc.valid) return { ok: false, error: "invalid", errors: pc.errors };
    try { if (needsMigration(doc)) doc = migrate(doc); } catch (e) { return { ok: false, error: "migration-failed" }; }
    var v = validate(doc);
    if (!v.valid) return { ok: false, error: "invalid", errors: v.errors };
    return { ok: true, doc: doc };
  }

  /* importJSON(text): validates first, backs up current data, then saves */
  function importJSON(textValue, opts) {
    var parsed;
    try { parsed = JSON.parse(textValue); } catch (e) { return { ok: false, error: "invalid-json" }; }
    var doc = isObj(parsed) && isObj(parsed.doc) ? parsed.doc : parsed;
    if (!isObj(doc)) return { ok: false, error: "invalid" };
    var pc = precheck(doc);
    if (!pc.valid) return { ok: false, error: "invalid", errors: pc.errors };
    try { if (needsMigration(doc)) doc = migrate(doc); } catch (e) { return { ok: false, error: "migration-failed" }; }
    var v = validate(doc);
    if (!v.valid) return { ok: false, error: "invalid", errors: v.errors };
    var bk = backup("before-import");
    var res = save(doc, opts);
    res.backupKey = bk;
    return res;
  }

  function reset(seedDoc, opts) {
    var bk = backup("before-reset");
    var res = save(seedDoc, opts);
    res.backupKey = bk;
    return res;
  }

  /* Remove only the shared document (keeps backups and log) */
  function clearShared() { backup("before-clear"); lsRemove(KEY_DOC); _cache = { raw: null, result: null }; broadcast({ type: "doc", revision: -1 }); }

  /* ---------------- activity log ---------------- */
  function readLog() {
    try { var l = JSON.parse(lsGet(KEY_LOG) || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; }
  }
  function log(action, detail, by) {
    var l = readLog();
    l.unshift({ id: uid("log"), at: nowISO(), action: String(action), detail: detail || null, by: by || "admin" });
    if (l.length > MAX_LOG) l = l.slice(0, MAX_LOG);
    lsSet(KEY_LOG, JSON.stringify(l));
    broadcast({ type: "log" });
    return l[0];
  }
  function clearLog() { lsRemove(KEY_LOG); broadcast({ type: "log" }); }

  /* ---------------- change notifications ---------------- */
  var _bc = null, _subs = [];
  try { if (root.BroadcastChannel) _bc = new root.BroadcastChannel(NS); } catch (e) { _bc = null; }
  function broadcast(msg) { try { if (_bc) _bc.postMessage(msg); } catch (e) { /* ignore */ } }
  function emit(msg) { _cache = { raw: null, result: null }; _subs.slice().forEach(function (fn) { try { fn(msg); } catch (e) { if (root.console) console.warn("ZZShared subscriber failed", e); } }); }
  /* trailing debounce: storage event + BroadcastChannel for the same write arrive together;
     the last one wins, nothing is dropped */
  var _deb = null;
  function debounced(msg) { clearTimeout(_deb); _deb = setTimeout(function () { emit(msg); }, 30); }
  if (root.addEventListener) {
    root.addEventListener("storage", function (e) {
      if (!e.key) { debounced({ type: "doc", source: "storage-clear" }); return; }
      if (e.key === KEY_DOC) debounced({ type: "doc", source: "storage" });
      else if (e.key === KEY_LIVE) debounced({ type: "doc", source: "live" });
      else if (e.key === KEY_LOG) emit({ type: "log", source: "storage" });
    });
  }
  if (_bc) _bc.onmessage = function (e) { var m = Object.assign({ source: "broadcast" }, e.data || {}); if (m.type === "doc") debounced(m); else emit(m); };
  function subscribe(fn) { _subs.push(fn); return function () { _subs = _subs.filter(function (f) { return f !== fn; }); }; }

  /* ---------------- platform view ---------------- */
  function visibleOn(item, platform) {
    var v = item.visibility || "both";
    return v === "both" || v === platform;
  }
  function inWindow(item, dayKey) {
    var s = item.startsAt ? String(item.startsAt).slice(0, 10) : null;
    var e = item.endsAt ? String(item.endsAt).slice(0, 10) : null;
    if (s && dayKey < s) return false;
    if (e && dayKey > e) return false;
    return true;
  }
  function isLive(item) { return item.status === "active" || item.status === "published"; }

  /* Effective price in cents incl. active promotions (best discount wins) */
  function effectivePrice(product, promotions, platform, dayKey) {
    if (product.price == null) return { price: null, regular: null, discounted: false, promotionId: null, percent: 0 };
    var base = product.price, best = product.salePrice != null && product.salePrice < base ? product.salePrice : base, promo = null;
    (promotions || []).forEach(function (pr) {
      if (!isLive(pr) || !visibleOn(pr, platform) || !inWindow(pr, dayKey)) return;
      if (pr.type !== "discount" && pr.type !== "limited" && pr.type !== "special") return;
      var hit = (pr.productIds || []).indexOf(product.id) >= 0 || (pr.categoryIds || []).indexOf(product.categoryId) >= 0;
      if (!hit || !pr.value) return;
      var p = pr.discountType === "fixed" ? Math.max(0, base - Math.round(pr.value)) : Math.round(base * (100 - Math.min(90, pr.value)) / 100);
      if (p < best) { best = p; promo = pr.id; }
    });
    return { price: best, regular: base, discounted: best < base, promotionId: promo, percent: base ? Math.round((1 - best / base) * 100) : 0 };
  }

  /* forPlatform(doc, "website"|"app"): live content for one platform */
  function forPlatform(doc, platform, date) {
    if (!doc) return null;
    var day = berlinDay(date || new Date());
    var cats = doc.categories.filter(function (c) { return isLive(c) && visibleOn(c, platform); });
    var catIds = {}; cats.forEach(function (c) { catIds[c.id] = c; });
    var promos = doc.promotions.filter(function (p) { return isLive(p) && visibleOn(p, platform) && inWindow(p, day); });
    var brands = {}; doc.brands.forEach(function (b) { brands[b.id] = b; });
    var products = doc.products.filter(function (p) {
      return isLive(p) && p.publication !== "draft" && visibleOn(p, platform) && (!p.categoryId || catIds[p.categoryId]);
    }).map(function (p) {
      var o = clone(p);
      o.category = catIds[p.categoryId] || null;
      o.brand = brands[p.brandId] || null;
      o.pricing = effectivePrice(p, doc.promotions, platform, day);
      return o;
    }).sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (a.sort || 0) - (b.sort || 0); });
    return {
      platform: platform,
      day: day,
      revision: doc.revision,
      settings: doc.settings,
      products: products,
      allProductIds: doc.products.map(function (p) { return p.id; }),
      allLegacyIds: doc.products.map(function (p) { return p.legacyIds && p.legacyIds[platform]; }).filter(Boolean),
      categories: cats,
      promotions: promos,
      banners: doc.banners.filter(function (b) { return isLive(b) && visibleOn(b, platform) && inWindow(b, day); }).sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); }),
      events: doc.events.filter(function (e) { return isLive(e) && visibleOn(e, platform) && (!e.date || e.date >= day); }).sort(function (a, b) { return (a.date + (a.time || "")) < (b.date + (b.time || "")) ? -1 : 1; }),
      notifications: doc.notifications.filter(function (n) { return n.status === "published" && visibleOn(n, platform); }),
      content: platform === "website" ? doc.websiteContent : doc.appContent,
      rules: FIXED_RULES
    };
  }

  /* ---------------- image assets (IndexedDB, same origin) ---------------- */
  var IDB_NAME = "zapfzone-shared-assets", IDB_STORE = "assets";
  var _dbp = null, _urlCache = {};
  function idb() {
    if (_dbp) return _dbp;
    _dbp = new Promise(function (resolve, reject) {
      if (!root.indexedDB) { reject(new Error("indexeddb-unavailable")); return; }
      var req = root.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = function () { req.result.createObjectStore(IDB_STORE); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("indexeddb-error")); };
    });
    _dbp.catch(function () { _dbp = null; });
    return _dbp;
  }
  function putAsset(blob, meta) {
    var id = uid("img");
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put({ blob: blob, meta: meta || {}, createdAt: nowISO() }, id);
        tx.oncomplete = function () { broadcast({ type: "asset", id: id }); resolve("asset:" + id); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function getAsset(ref) {
    var id = String(ref || "").replace(/^asset:/, "");
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        var req = db.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
      });
    }).catch(function () { return null; });
  }
  function deleteAsset(ref) {
    var id = String(ref || "").replace(/^asset:/, "");
    if (_urlCache[id]) { try { URL.revokeObjectURL(_urlCache[id]); } catch (e) { /* ignore */ } delete _urlCache[id]; }
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }
  /* Resolves "asset:..." to an object URL; plain URLs pass through. */
  function imageURL(ref) {
    if (!ref) return Promise.resolve(null);
    if (!/^asset:/.test(ref)) return Promise.resolve(ref);
    var id = ref.slice(6);
    if (_urlCache[id]) return Promise.resolve(_urlCache[id]);
    return getAsset(ref).then(function (rec) {
      if (!rec || !rec.blob) return null;
      _urlCache[id] = URL.createObjectURL(rec.blob);
      return _urlCache[id];
    });
  }
  function imageURLSync(ref) {
    if (!ref) return null;
    if (!/^asset:/.test(ref)) return ref;
    return _urlCache[ref.slice(6)] || null;
  }
  /* Preload all asset images of a document; resolves to number loaded */
  function preloadImages(doc) {
    if (!doc) return Promise.resolve(0);
    var refs = [];
    if (Array.isArray(doc)) refs = doc.filter(function (r) { return typeof r === "string" && /^asset:/.test(r); });
    else
    ["products", "categories", "brands", "banners", "events", "promotions"].forEach(function (m) {
      (doc[m] || []).forEach(function (it) {
        if (it.image && /^asset:/.test(it.image)) refs.push(it.image);
        if (it.logo && /^asset:/.test(it.logo)) refs.push(it.logo);
        (it.gallery || []).forEach(function (g) { if (/^asset:/.test(g)) refs.push(g); });
      });
    });
    return Promise.all(refs.map(imageURL)).then(function (r) { return r.filter(Boolean).length; });
  }
  function listAssets() {
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        var out = [], req = db.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).openCursor();
        req.onsuccess = function () {
          var c = req.result;
          if (c) { out.push({ ref: "asset:" + c.key, bytes: c.value && c.value.blob ? c.value.blob.size : 0, createdAt: c.value && c.value.createdAt }); c.continue(); }
          else resolve(out);
        };
        req.onerror = function () { resolve(out); };
      });
    }).catch(function () { return []; });
  }


  /* ---------------- published data (live.json) ---------------- */
  var _live = { raw: null, result: null };
  function checkDoc(parsed) {
    if (!isObj(parsed)) return null;
    var d = isObj(parsed.doc) ? parsed.doc : parsed;
    if (!precheck(d).valid) return null;
    try { if (needsMigration(d)) d = migrate(d); } catch (e) { return null; }
    if (!validate(d).valid) return null;
    return normalize(d);
  }
  /* readLive(): last published document this browser has loaded (or null) */
  function readLive() {
    var raw = lsGet(KEY_LIVE);
    if (!raw && _live.mem) raw = _live.mem;
    if (!raw) return null;
    if (raw === _live.raw) return _live.result ? clone(_live.result) : null;
    var d = null;
    try { d = checkDoc(JSON.parse(raw)); } catch (e) { d = null; }
    _live = { raw: raw, result: d, mem: _live.mem };
    return d ? clone(d) : null;
  }
  /* fetchLive(): loads live.json from GitHub Pages, caches it, notifies subscribers
     when it changed. Resolves { ok, doc, changed } and never rejects. */
  function fetchLive(url) {
    if (!root.fetch) return Promise.resolve({ ok: false, error: "no-fetch" });
    var u = (url || LIVE_URL) + (String(url || LIVE_URL).indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now();
    return root.fetch(u, { cache: "no-store" }).then(function (r) {
      if (r.status === 404) {
        /* the publication was removed: forget the cached copy so pages fall back to their own content */
        if (lsGet(KEY_LIVE) || _live.mem) { lsRemove(KEY_LIVE); _live = { raw: null, result: null }; emit({ type: "doc", source: "live" }); broadcast({ type: "doc", source: "live" }); }
        return { ok: false, error: "not-published" };
      }
      if (!r.ok) return { ok: false, error: "http-" + r.status };
      return r.text().then(function (raw) {
        var d = null;
        try { d = checkDoc(JSON.parse(raw)); } catch (e) { d = null; }
        if (!d) return { ok: false, error: "invalid" };
        var prev = lsGet(KEY_LIVE) || _live.mem || null;
        var changed = prev !== raw;
        if (changed) {
          if (!lsSet(KEY_LIVE, raw).ok) _live.mem = raw;
          _live.raw = null;
          emit({ type: "doc", source: "live" });
          broadcast({ type: "doc", source: "live" });
        }
        return { ok: true, doc: clone(d), changed: changed };
      });
    }).catch(function () { return { ok: false, error: "network" }; });
  }
  function stamp(d) { return d ? String(d.updatedAt || "") : ""; }
  /* current(): the document a page should show. The draft wins only when it is
     newer than the published version (so a stale draft on another device never
     hides a newer publication). */
  function current() {
    var r = read(), local = r.doc, live = readLive();
    if (local && live) return stamp(local) >= stamp(live) ? clone(local) : live;
    return local ? clone(local) : live;
  }
  /* currentSource(): "draft" | "live" | "none" */
  function currentSource() {
    var r = read(), local = r.doc, live = readLive();
    if (local && live) return stamp(local) >= stamp(live) ? "draft" : "live";
    return local ? "draft" : (live ? "live" : "none");
  }
  function blobToDataURL(blob) {
    return new Promise(function (resolve) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { resolve(null); };
      fr.readAsDataURL(blob);
    });
  }
  /* buildPublish(doc): JSON text for data/live.json. Removes orders and customers,
     embeds uploaded images so they work on every device. */
  function buildPublish(doc) {
    var d = normalize(clone(doc || load()));
    PUBLISH_STRIP.forEach(function (m) { d[m] = []; });
    /* internal fields never leave the Control Center */
    (d.products || []).forEach(function (p) { delete p.purchasePrice; });
    var refs = [];
    function walk(v) {
      if (Array.isArray(v)) v.forEach(walk);
      else if (isObj(v)) Object.keys(v).forEach(function (k) { if (typeof v[k] === "string" && /^asset:/.test(v[k])) refs.push(v[k]); else walk(v[k]); });
    }
    walk(d);
    var map = {};
    return Promise.all(refs.filter(function (r, i) { return refs.indexOf(r) === i; }).map(function (ref) {
      return getAsset(ref).then(function (rec) { return rec && rec.blob ? blobToDataURL(rec.blob) : null; }).then(function (url) { map[ref] = url || ""; });
    })).then(function () {
      function swap(v) {
        if (Array.isArray(v)) v.forEach(function (x, i) { if (typeof x === "string" && map[x] != null) v[i] = map[x]; else swap(x); });
        else if (isObj(v)) Object.keys(v).forEach(function (k) { if (typeof v[k] === "string" && map[v[k]] != null) v[k] = map[v[k]]; else swap(v[k]); });
      }
      swap(d);
      d.publishedAt = nowISO();
      return JSON.stringify({ publishedAt: d.publishedAt, service: SERVICE_VERSION, namespace: NS, doc: d });
    });
  }

  /* ---------------- usage ---------------- */
  function usage() {
    var shared = 0, total = 0;
    try {
      for (var i = 0; i < root.localStorage.length; i++) {
        var k = root.localStorage.key(i), v = lsGet(k) || "";
        var b = (k.length + v.length) * 2;
        total += b;
        if (k.indexOf(NS) === 0) shared += b;
      }
    } catch (e) { /* ignore */ }
    return { sharedBytes: shared, totalBytes: total, softLimit: SOFT_LIMIT_BYTES, approxQuota: 5 * 1024 * 1024 };
  }

  root.ZZShared = Object.freeze({
    NS: NS,
    SCHEMA_VERSION: SCHEMA_VERSION,
    SERVICE_VERSION: SERVICE_VERSION,
    KEYS: Object.freeze({ doc: KEY_DOC, log: KEY_LOG, backupPrefix: KEY_BACKUP_PREFIX, live: KEY_LIVE }),
    LIVE_URL: LIVE_URL,
    readLive: readLive,
    fetchLive: fetchLive,
    current: current,
    currentSource: currentSource,
    buildPublish: buildPublish,
    LANGS: LANGS,
    PLATFORMS: PLATFORMS,
    MODULES: MODULES,
    FIXED_RULES: FIXED_RULES,
    FOREIGN_KEYS: FOREIGN_KEYS,
    precheck: precheck,
    parseImport: parseImport,
    TZ: TZ,
    available: available,
    read: read,
    load: load,
    save: save,
    update: update,
    validate: validate,
    normalize: normalize,
    migrate: migrate,
    needsMigration: needsMigration,
    backup: backup,
    listBackups: listBackups,
    readBackup: readBackup,
    exportJSON: exportJSON,
    importJSON: importJSON,
    reset: reset,
    clearShared: clearShared,
    log: log,
    readLog: readLog,
    clearLog: clearLog,
    subscribe: subscribe,
    forPlatform: forPlatform,
    effectivePrice: effectivePrice,
    visibleOn: visibleOn,
    isLive: isLive,
    text: text,
    money: money,
    berlinDay: berlinDay,
    uid: uid,
    clone: clone,
    putAsset: putAsset,
    getAsset: getAsset,
    deleteAsset: deleteAsset,
    imageURL: imageURL,
    imageURLSync: imageURLSync,
    preloadImages: preloadImages,
    listAssets: listAssets,
    usage: usage
  });
})(typeof window !== "undefined" ? window : this);
