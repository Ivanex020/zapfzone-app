/* =====================================================================
   ZAPFZONE APP V2 · Shop-Startseite, Z-Club mit QR an erster Stelle,
   ein einziger Z-Points-Stand, Profil, Z-FINDER für das ganze Sortiment,
   Pull-to-Refresh, Navigation.
   Wird als letztes Skript geladen (nach zz-motion.js). Ersetzt nur
   Darstellungen; gespeicherte Daten (S, Konto) bleiben unverändert.
   Texte: window.ZZ_V2_TX (DE · EN · UA · RU) → werden in TX eingetragen.
   ===================================================================== */
(function () {
  "use strict";
  if (typeof S === "undefined" || typeof TX === "undefined") return;
  var B = window.ZZB || { configured: false, signedIn: function () { return false; }, onChange: function () {} };
  var D = window.ZZ_V2_TX || {};
  var V2 = window.ZZV2 = { stamps: null, stampsFor: null, cpTab: "avail", open: {} };

  /* ---------------- Texte registrieren (pl/tr → englisch, werden nicht mehr angeboten) ---------------- */
  Object.keys(D).forEach(function (k) { var r = D[k]; TX[k] = [r[0], r[1], r[2], r[3], r[1], r[1]]; });
  function h(s) { return esc(s == null ? "" : String(s)); }
  function lang() { return S.lang || "de"; }
  function num(n) { try { return Number(n || 0).toLocaleString(locale()); } catch (e) { return String(n); } }
  function signed() { return !!(B.signedIn && B.signedIn()); }

  /* ---------------- Keine Beispielinhalte als echte Inhalte ----------------
     Eingebaute Beispiel-Banner, -Events und -News sind erfunden. Angezeigt wird
     nur, was im Control Center veröffentlicht wurde (zz-adapter füllt die Listen). */
  function publishedBanners() { return BANNERS.filter(function (b, i) { return BANNER_KEYS[i] && BANNER_KEYS[i] !== "__zz_none" && !/^bn\d$/.test(BANNER_KEYS[i]); }); }
  function publishedEvents() { return EVENTS.filter(function (e) { return e._zz && e.off >= 0; }).sort(function (a, b) { return a.off - b.off; }); }

  /* ---------------- Ein Z-Points-Stand ----------------
     Echte Z-Points gibt es nur auf dem Server (10 Z-Points pro 1 € Einkauf,
     gebucht vom Personal). Die früheren Geräte-Punkte (S.xp) bleiben gespeichert,
     werden aber nicht mehr angezeigt und nicht mehr erhöht. */
  window.addXP = function () { /* keine Geräte-Punkte mehr (siehe docs/ZPOINTS-MIGRATION.md) */ };
  window.spend = function () { };
  function realBalance() { return signed() && B.zclub ? B.zclub : null; }

  /* ---------------- Geschmacksrichtungen übersetzen (Markennamen bleiben) ---------------- */
  var FLAV = window.ZZ_V2_FLAVOURS || {};
  function trFlavour(de) {
    if (!de) return "";
    var l = lang(); if (l === "de") return de;
    var hit = FLAV[de]; if (hit) return hit[{ en: 0, ua: 1, ru: 2 }[l]] || de;
    return de.split(/,\s*/).map(function (part) { var x = FLAV[part]; return x ? x[{ en: 0, ua: 1, ru: 2 }[l]] || part : part; }).join(", ");
  }
  function patchFlavours() {
    PRODUCTS.forEach(function (p) {
      if (p._v2fl) return;
      var raw = p.flavour || "";
      try {
        Object.defineProperty(p, "flavour", { configurable: true, enumerable: true, get: function () { return trFlavour(raw); }, set: function (v) { raw = v; } });
        p._v2fl = true; p.flavourDe = raw;
      } catch (e) { /* leave as is */ }
    });
  }
  patchFlavours();

  /* ---------------- QR: nur die Mitgliedsnummer ---------------- */
  function memberNo() { var z = realBalance(); return z ? z.member_no : (S.memberId || ""); }
  function qrBig(text) {
    try { var q = qrcode(0, "M"); q.addData(String(text)); q.make(); return q.createSvgTag({ cellSize: 8, margin: 32, scalable: true }); }
    catch (e) { return '<div class="muted" style="padding:30px;text-align:center">' + h(text) + "</div>"; }
  }

  /* ---------------- kleine Bausteine ---------------- */
  function secH(title, right) { return '<div class="sec"><h2>' + h(title) + "</h2>" + (right || "") + "</div>"; }
  function moreList(id, rows, emptyText) {
    if (!rows.length) return '<p class="v2-empty-line">' + h(emptyText) + "</p>";
    var open = !!V2.open[id], shown = open ? rows : rows.slice(0, 3);
    return '<div class="v2-list" id="' + id + '">' + shown.join("") + "</div>" +
      (rows.length > 3 ? '<button class="v2-more" data-more="' + id + '" aria-expanded="' + open + '">' + h(L(open ? "v2_less" : "v2_all")) + (open ? "" : " (" + rows.length + ")") + "</button>" : "");
  }
  function bindMore(root, rerender) {
    root.querySelectorAll("[data-more]").forEach(function (b) {
      b.onclick = function () { var id = b.dataset.more; V2.open[id] = !V2.open[id]; haptic(8); var v = root.closest(".view") || root, sc = v.scrollTop; rerender(); v.scrollTop = sc; var nb = document.querySelector('[data-more="' + id + '"]'); if (nb) nb.focus({ preventScroll: true }); };
    });
  }
  function txRow(t) {
    var pos = t.delta > 0;
    return '<div class="v2-row"><span class="v2-dot ' + (pos ? "pos" : "neg") + '" aria-hidden="true">' + (pos ? "+" : "−") + '</span><div class="v2-row-tx"><b>' + h(srcLabel(t)) + "</b><span>" + h(fmtDT(Date.parse(t.created_at))) + (t.reason ? " · " + h(t.reason) : "") + '</span></div><span class="v2-amt ' + (pos ? "pos" : "neg") + '">' + (pos ? "+" : "−") + num(Math.abs(t.delta)) + "</span></div>";
  }
  function srcLabel(t) { return L("v2_src_" + (["purchase", "admin", "reward", "correction", "redeem"].indexOf(t.source) >= 0 ? t.source : "admin")); }

  /* ---------------- Startseite: Shop zuerst ---------------- */
  var HOME_CATS = ["energy", "intl", "beer", "snack", "soft", "eis", "water", "sweet", "icetea", "durst", "spirits", "gum"];
  function catImg(k) { var p = PRODUCTS.find(function (x) { return x.cat === k && x.img; }); return p ? p.img : null; }
  function homeCats() {
    var ks = HOME_CATS.filter(function (k) { return PRODUCTS.some(function (p) { return p.cat === k; }); });
    SH_CATS.forEach(function (k) { if (k !== "all" && k !== "tabak" && ks.indexOf(k) < 0 && PRODUCTS.some(function (p) { return p.cat === k; })) ks.push(k); });
    return ks;
  }
  function goCat(k) { Object.assign(SH, { q: "", cat: k, price: 0, stock: false, offer: false, brand: "", size: "", flav: "", country: "", noalc: false }); go("shop"); }
  /* Home: premium hero (logo world, aura, gradient headline) + shop first (search, categories with
     photos, product rails) + "Heute in der Zone" with real statuses + explore tiles. No Z-Points here. */
  function ring(f) { return '<svg class="ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" class="rg-bg"/><circle cx="20" cy="20" r="18" class="rg-fg" style="--f:' + Math.max(0, Math.min(1, f)) + '"/></svg>'; }
  function apTile(go, ic, name, status, on, f) { return '<button class="ap' + (on ? " on" : "") + '" data-go="' + go + '"><span class="ap-ic">' + ring(f) + ic + "</span><b>" + h(name) + "</b><span>" + h(status) + "</span></button>"; }
  function todayTiles() {
    var G = window.ZZGames, ws = window.ZZV1 && ZZV1.wheelStatus ? ZZV1.wheelStatus() : null;
    var wsTxt = !ws ? L("g2_wh_ready") : ws.done ? L("g2_wh_done", { p: ws.total }) : ws.failed ? L("g2_wh_over", { p: ws.total }) : ws.n === 0 ? L("g2_wh_ready") : L("g2_wh_next", { r: ws.next });
    var rxM = G ? G.LIM.reaction : 3, rxL = G ? G.left("reaction") : rxM, qd = G ? G.used("quiz") > 0 : false;
    var st = V2.stamps, n = st && !st.na ? st.list.length % 10 : 0;
    return '<div class="apgrid">' +
      apTile("spin", ICON("wheel", 20), L("wh_name"), wsTxt, !ws || ws.can, !ws || ws.can ? 1 : 0) +
      apTile("reaction", '<img alt="" src="' + DROP_IMG + '">', "Z-REACTION", L("g2_left", { n: rxL, m: rxM }), rxL > 0, rxL / rxM) +
      apTile("quiz", '<span class="q">?</span>', "Z-QUIZ", qd ? L("g2_qz_done") : L("g2_qz_open"), !qd, qd ? 0 : 1) +
      apTile("club", ICON("gift", 20), L("v3_sk_tile"), L("v3_sk_tile_s", { n: n }), true, n / 10) +
      "</div>";
  }
  window.renderHome = function () {
    patchFlavours();
    var v = $("#v-home"); if (!v) return;
    var withImg = PRODUCTS.filter(function (p) { return p.img; });
    var featured = PRODUCTS.filter(function (p) { return p.featured; });
    var highlight = (featured.length ? featured : withImg).slice(0, 10);
    var recent = (S.recent || []).map(function (id) { return PRODUCTS.find(function (x) { return x.id === id; }); }).filter(Boolean).slice(0, 10);
    var favs = (S.favs || []).map(function (id) { return PRODUCTS.find(function (x) { return x.id === id; }); }).filter(Boolean).slice(0, 10);
    var bans = publishedBanners(), evs = publishedEvents().slice(0, 3);
    var cats = homeCats();
    var html =
      '<div class="hx-wrap"><section class="hhero hx"><div class="hx-aura" aria-hidden="true"><i class="o1"></i><i class="o2"></i><i class="gridl"></i></div>' +
      '<div class="hx-greet"><span class="hx-dot" aria-hidden="true"></span>' + h(homeGreet()) + (S.name ? ", " + h(S.name) : "") + "</div>" +
      '<h1 class="t-display hx-title">' + gradLast(L("home_hero_h")) + '</h1><p class="lead hx-lead">' + h(L("home_hero_p")) + "</p>" +
      '<button class="v2-search v3-search" id="v2Search" aria-label="' + h(L("v2_search_ph")) + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>' + h(L("v2_search_ph")) + "</span></button>" +
      '<div class="hhero-cta"><button class="btn primary" data-go="shop">' + h(L("home_cta_shop")) + '<span class="btn-arr" aria-hidden="true">→</span></button><button class="btn" data-go="activities">' + h(L("tl_activities")) + "</button></div>" +
      '<span class="v3-open"><span class="hx-dot" aria-hidden="true"></span>' + h(L("v3_open_chip")) + "</span></section></div>";
    if (bans.length) html += '<div class="v2-banners" role="region" aria-label="' + h(L("home_promo")) + '">' + bans.map(function (b, i) { return '<div class="v2-banner" style="background:' + b.g + '"><span class="bn-tag">' + h(L("promo_tag")) + "</span><h2>" + h(b.t || L(BANNER_KEYS[i] + "_t")) + "</h2><p>" + h(b.p || L(BANNER_KEYS[i] + "_p")) + "</p></div>"; }).join("") + "</div>";
    html += secH(L("v2_cats"), '<button class="mbtn" data-go="shop">' + h(L("v2_see_all")) + "</button>") +
      '<div class="v2-cats">' + cats.map(function (k, i) {
        var im = catImg(k), n = PRODUCTS.filter(function (p) { return p.cat === k; }).length;
        return '<button class="v2-cat" data-cat="' + h(k) + '" style="--i:' + i + '">' + (im ? '<img alt="" src="' + h(im) + '" loading="lazy" decoding="async">' : '<span class="v2-cat-ph" aria-hidden="true"><img alt="" src="' + DROP_IMG + '"></span>') + "<b>" + h(catName(k)) + "</b><small>" + h(L("v2_n_products", { n: n })) + "</small></button>";
      }).join("") + "</div>";
    if (highlight.length) html += secH(L(featured.length ? "v2_featured" : "v2_range"), '<button class="mbtn" data-go="shop">' + h(L("v2_see_all")) + "</button>") + '<div class="hscroll">' + highlight.map(function (p, i) { return pcard(p, i); }).join("") + "</div>";
    html += '<div class="sec"><h2>' + h(L("home_act")) + "</h2><span>" + h(L("reset_info")) + "</span></div>" + todayTiles();
    if (recent.length) html += secH(L("home_recent")) + '<div class="hscroll">' + recent.map(function (p, i) { return pcard(p, i); }).join("") + "</div>";
    if (favs.length) html += secH(L("pr_favs"), '<span>' + favs.length + "</span>") + '<div class="hscroll">' + favs.map(function (p, i) { return pcard(p, i); }).join("") + "</div>";
    if (evs.length) html += secH(L("tl_events"), '<button class="mbtn" data-go="events">' + h(L("v2_see_all")) + "</button>") + '<div class="hscroll">' + evs.map(evCard).join("") + "</div>";
    html += (typeof homeTiles === "function" ? homeTiles() : "") +
      '<div class="v2-info"><div class="eyebrow">ZAPFZONE · Braunschweig</div><b>' + h(L("v2_open_t")) + "</b><p>" + h(L("v2_open_p")) + "</p></div>";
    if (v._zzHtml === html && v.firstChild) return;
    v._zzHtml = html;
    v.innerHTML = html;
    bindCards(v); bindGo(v);
    v.querySelectorAll("[data-cat]").forEach(function (b) { b.onclick = function () { haptic(8); goCat(b.dataset.cat); }; });
    v.querySelectorAll("[data-ev]").forEach(function (b) { b.onclick = function () { evSheet(b.dataset.ev); }; });
    var sb = $("#v2Search"); if (sb) sb.onclick = function () { go("shop"); setTimeout(function () { var i = document.querySelector("#v-shop input[type=search], #v-shop input"); if (i) i.focus(); }, 380); };
  };

  function finderIcon(s) {
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="zfg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9d5ff"/><stop offset=".55" stop-color="#A855F7"/><stop offset="1" stop-color="#6E00FF"/></linearGradient></defs><circle cx="14" cy="14" r="9" fill="none" stroke="url(#zfg)" stroke-width="3"/><path d="M21 21l7 7" stroke="url(#zfg)" stroke-width="3.4" stroke-linecap="round"/><path d="M14 8.5l1.5 3.6 3.6 1.4-3.6 1.4L14 18.5l-1.5-3.6-3.6-1.4 3.6-1.4z" fill="#fff"/></svg>';
  }

  /* ---------------- Z-Club ---------------- */
  function loadStamps(force) {
    if (!signed() || !B.client) { V2.stamps = null; return Promise.resolve(); }
    var uid = B.user.id;
    if (!force && V2.stampsFor === uid && V2.stamps) return Promise.resolve();
    return Promise.all([
      B.client.from("zclub_stamps").select("id,source,ref,created_at").order("created_at", { ascending: false }).limit(200),
      B.client.from("zclub_stamp_redemptions").select("card_no,redeemed_at").order("card_no", { ascending: true })
    ]).then(function (r) {
      if (r[0].error) { V2.stamps = { na: true, list: [], red: [] }; }
      else V2.stamps = { na: false, list: r[0].data || [], red: (r[1] && !r[1].error && r[1].data) || [] };
      V2.stampsFor = uid;
    }).catch(function () { V2.stamps = { na: true, list: [], red: [] }; V2.stampsFor = uid; });
  }
  function couponList() {
    if (!signed() || !B.data) return [];
    var now = Date.now();
    return (B.data.coupons || []).map(function (c) {
      var d = c.coupons || {}, until = d.valid_until ? Date.parse(d.valid_until) : null;
      var st = c.used_at ? "used" : (until && until < now) || d.active === false ? "expired" : "avail";
      var desc = d.description && (d.description[lang()] || d.description.de) || "";
      return { code: c.code, pct: d.percent_off, desc: desc, until: until, from: d.valid_from ? Date.parse(d.valid_from) : null, used: c.used_at ? Date.parse(c.used_at) : null, granted: Date.parse(c.granted_at), st: st, test: !!d.is_test };
    });
  }
  function couponCard(c) {
    return '<div class="v2-cp ' + c.st + '"><div class="v2-cp-l"><b>' + (c.pct ? h(c.pct) + " %" : "🎟") + '</b><small>' + h(L("v2_cp_off")) + '</small></div><div class="v2-cp-r"><b>' + h(c.desc || L("v2_cp_generic", { p: c.pct || "" })) + "</b>" +
      '<span class="v2-cp-meta">' + h(c.until ? L("v2_cp_until", { d: fmtD(c.until) }) : L("v2_cp_nolimit")) + (c.test ? " · " + h(L("v2_cp_test")) : "") + "</span>" +
      '<span class="v2-cp-meta">' + h(c.st === "used" ? L("v2_cp_used_on", { d: fmtD(c.used) }) : c.st === "expired" ? L("v2_cp_expired") : L("v2_cp_how")) + "</span>" +
      '<div class="v2-cp-code"><code>' + h(c.code) + "</code>" + (c.st === "avail" ? '<button class="mbtn" data-copy="' + h(c.code) + '">' + h(L("v2_copy")) + "</button>" : "") + "</div></div></div>";
  }
  /* Z-Club card (premium design of the first Z-Club version) with REAL data only:
     server Z-Points, level from lifetime points, server stamps. Without account: "–". */
  function zcardReal(z) {
    var lt = z ? (z.lifetime_points || 0) : 0, li = levelOf(lt), lv = LEVELS[li], nx = LEVELS[li + 1], base = lv.xp;
    var pct = nx ? Math.min(100, (lt - base) / (nx.xp - base) * 100) : 100;
    var st = V2.stamps, all = st && !st.na ? st.list.length : 0, red = st && st.red ? st.red.length : 0;
    var n = all % 10 === 0 && Math.floor(all / 10) > red ? 10 : all % 10, dots = "";
    for (var i = 0; i < 10; i++) dots += '<i class="' + (i < n ? "on" : "") + (i === 9 ? " last" : "") + '" style="--i:' + i + '">' + (i < n ? '<img alt="" src="' + DROP_IMG + '">' : i === 9 ? ICON("gift", 11) : "") + "</i>";
    var logo = (document.querySelector(".sp-logo") || {}).src || "";
    return '<div class="zcard big" aria-label="Z-Club · ' + h(lv.name) + " · " + (z ? num(z.points) : "–") + ' Z-Points">' +
      '<span class="zc-border" aria-hidden="true"></span><span class="zc-sheen" aria-hidden="true"></span><span class="zc-grain" aria-hidden="true"></span>' +
      '<span class="zc-top">' + (logo ? '<img class="zc-logo" alt="" src="' + h(logo) + '">' : "") + '<span class="zc-chip">Z-CLUB</span></span>' +
      '<span class="zc-mid"><span class="zc-pts">' + (z ? '<b data-count="' + (z.points || 0) + '">' + num(z.points) + "</b>" : "<b>–</b>") + '<small>Z-Points</small></span><span class="zc-lv"><small>' + h(L("cl_level", { n: li + 1 })) + "</small><b>" + h(lv.name) + "</b></span></span>" +
      '<span class="zc-bar" role="progressbar" aria-valuemin="' + base + '" aria-valuemax="' + (nx ? nx.xp : base) + '" aria-valuenow="' + lt + '"><i style="--w:' + (z ? pct.toFixed(1) : 0) + '%"></i></span>' +
      '<span class="zc-scale"><span>' + h(lv.name) + " · " + num(base) + "</span><span>" + (nx ? h(nx.name) + " · " + num(nx.xp) : "") + "</span></span>" +
      '<span class="zc-sub">' + (z ? (nx ? h(L("v2_next_lv", { n: num(nx.xp - lt), lv: nx.name })) : h(L("v2_top_lv"))) : h(L(B.configured ? "v3_pts_login" : "v2_bal_device"))) + "</span>" +
      '<span class="zc-foot"><span class="zc-stamps">' + dots + '</span><span class="zc-sk"><b>' + n + "</b>/10</span></span>" +
      '<span class="zc-id"><span>' + h(L("member_no")) + "</span><b>" + h(memberNo()) + "</b></span></div>";
  }
  function ladder(z) {
    var lt = z ? (z.lifetime_points || 0) : 0, li = levelOf(lt);
    return '<div class="lad" role="list">' + LEVELS.map(function (lv, i) {
      var done = z && i < li, curL = i === li, nx = LEVELS[i + 1], need = Math.max(0, lv.xp - lt), pp = curL && nx ? Math.min(100, (lt - lv.xp) / (nx.xp - lv.xp) * 100) : 0;
      return '<div class="lad-r' + (done ? " done" : curL ? " cur" : " lock") + '" role="listitem" style="--i:' + i + '"><span class="lad-n">' + (done ? "✓" : i + 1) + '</span><div class="lad-tx"><b>' + h(lv.name) + "</b><span>" + h(L("zz_from", { x: num(lv.xp) })) + (lv.xp ? " · " + h(L("v3_lv_eur", { e: num(lv.xp / 10) })) : "") + "</span>" +
        (curL && nx && z ? '<span class="lad-bar"><i style="--w:' + pp.toFixed(1) + '%"></i></span><span class="lad-pts">' + h(L("zz_pts_of", { a: num(lt), b: num(nx.xp) })) + "</span>" : "") + '</div><span class="lad-st">' + (done ? h(L("zz_reached")) : curL ? h(L("zz_current")) : "<b>" + num(need) + "</b><small>" + h(L("zz_left_s")) + "</small>") + "</span></div>";
    }).join("") + "</div>";
  }
  window.renderClub = function () {
    var v = $("#v-club"); if (!v) return;
    var z = realBalance(), mn = memberNo(), acc = signed();
    if (acc && (!V2.stamps || V2.stampsFor !== B.user.id)) loadStamps().then(function () { if (cur === "club") window.renderClub(); });
    var logo = (document.querySelector(".sp-logo") || {}).src || "";
    var html = '<div class="eyebrow">Z-Club</div><h1 class="t-h1">' + h(L("cl_hi", { name: S.name || "" })) + "</h1>" +
      /* 1. member QR: first, big, black on white, quiet zone */
      '<section class="v2-qr-card v3-qr" aria-label="' + h(L("v2_qr_aria")) + '"><span class="zc-border" aria-hidden="true"></span>' +
      '<div class="v3-qr-top">' + (logo ? '<img alt="" src="' + h(logo) + '">' : "") + '<span class="zc-chip">' + h(L("v3_qr_k")) + "</span></div>" +
      '<div class="v2-qr" id="v2Qr">' + (mn ? qrBig(mn) : '<span class="v2-qr-none">' + h(L("v2_qr_none")) + "</span>") + "</div>" +
      '<div class="v2-qr-no">' + h(mn) + "</div>" +
      '<p class="v2-qr-cta">' + ICON("bolt", 16) + " " + h(L("v2_qr_cta")) + "</p>" +
      (acc ? "" : '<p class="v2-qr-warn">' + h(L(B.configured ? "v2_qr_login" : "v2_qr_device")) + "</p>") +
      (B.configured && !acc ? '<button class="btn sm primary" id="v2Login" style="margin-top:10px">' + h(L("v2_login")) + "</button>" : "") +
      "</section>" +
      /* 2. one balance: premium Z-Club card */
      zcardReal(z) +
      /* 3. levels */
      '<div class="sec"><h2>' + h(L("zz_ladder")) + "</h2><span>" + h(L("cl_level", { n: levelOf(z ? z.lifetime_points || 0 : 0) + 1 })) + " / " + LEVELS.length + "</span></div>" + ladder(z) +
      /* 4. how to earn (only real ways) */
      '<div class="sec"><h2>' + h(L("zz_earn")) + "</h2></div>" +
      '<div class="earn"><div class="earn-r"><span class="earn-ic">€</span><span class="earn-tx"><b>' + h(L("v3_earn_buy_t")) + "</b><span>" + h(L("v3_earn_buy_p")) + '</span></span><span class="earn-pts">10 / 1 €</span></div>' +
      '<div class="earn-r"><span class="earn-ic"><img alt="" src="' + DROP_IMG + '" style="width:18px"></span><span class="earn-tx"><b>' + h(L("v3_earn_stamp_t")) + "</b><span>" + h(L("v3_earn_stamp_p")) + " · " + h(skReward()) + '</span></span><span class="earn-pts">+1</span></div></div>';
    /* 5. Z-Points history */
    var tx = z ? (z.tx || []) : [];
    html += secH(L("v2_hist_pts"), '<span>' + tx.length + "</span>") + '<div class="card v2-card">' + moreList("v2HistPts", tx.map(txRow), L(z ? "v2_hist_empty" : "v2_hist_login")) + "</div>";
    /* 6. stamp history */
    var st = V2.stamps, stamps = st && !st.na ? st.list : [], n = stamps.length, cardsDone = Math.floor(n / 10), redeemed = st && st.red ? st.red.length : 0;
    html += secH(L("v2_stamps"), cardsDone > redeemed ? '<span class="v2-sk-full">' + h(L("v2_stamps_full", { n: cardsDone - redeemed })) + "</span>" : "") + '<div class="card v2-card">' +
      (acc && st && st.na ? '<p class="v2-empty-line">' + h(L("v2_stamps_soon")) + "</p>" :
        moreList("v2HistSk", stamps.map(function (s, idx) { return '<div class="v2-row"><span class="v2-dot pos" aria-hidden="true"><img alt="" src="' + DROP_IMG + '"></span><div class="v2-row-tx"><b>' + h(L("v2_stamp_row", { n: n - idx })) + "</b><span>" + h(fmtDT(Date.parse(s.created_at))) + (s.ref ? " · " + h(L("v2_receipt")) + " " + h(s.ref) : "") + '</span></div><span class="v2-amt pos">+1</span></div>'; }), L(acc ? "v2_stamps_empty" : "v2_hist_login"))) + "</div>";
    /* 7. coupons */
    var cps = couponList(), tabs = ["avail", "used", "expired"];
    var sel = cps.filter(function (c) { return c.st === V2.cpTab; });
    html += secH(L("v2_coupons")) + '<div class="seg v2-seg" role="tablist">' + tabs.map(function (t) { var c = cps.filter(function (x) { return x.st === t; }).length; return '<button role="tab" data-cptab="' + t + '" class="' + (V2.cpTab === t ? "on" : "") + '" aria-selected="' + (V2.cpTab === t) + '">' + h(L(t === "expired" ? "v2_cp_expired_t" : "v2_cp_" + t)) + (c ? " · " + c : "") + "</button>"; }).join("") + "</div>" +
      (sel.length ? '<div class="v2-cps">' + sel.map(couponCard).join("") + "</div>" : '<div class="card v2-card"><p class="v2-empty-line">' + h(L(acc ? "v2_cp_none_" + V2.cpTab : "v2_hist_login")) + "</p></div>");
    html += secH(L("v2_more")) + '<div class="v2-links"><button class="dx-row" data-go="ach"><span class="dx-ic">' + ICON("medal", 20) + '</span><span class="dx-tx"><b>' + h(L("tl_ach")) + "</b><span>" + h(L("ach_count", { n: ACHS.filter(function (a) { return S.achGot[a.id]; }).length, m: ACHS.length })) + '</span></span><span class="dx-arr" aria-hidden="true">' + ICON("chev", 18) + '</span></button><button class="dx-row" data-go="activities"><span class="dx-ic">' + ICON("target", 20) + '</span><span class="dx-tx"><b>' + h(L("tl_activities")) + "</b><span>" + h(L("v2_act_sub")) + '</span></span><span class="dx-arr" aria-hidden="true">' + ICON("chev", 18) + "</span></button></div>";
    html += '<p class="v2-foot-note">' + h(L("v2_qr_note")) + " " + h(L("v2_levels_note")) + "</p>";
    if (v._zzHtml === html && v.firstChild) return;
    v._zzHtml = html;
    v.innerHTML = html;
    bindCards(v); bindGo(v);
    bindMore(v, function () { v._zzHtml = null; window.renderClub(); });
    var lg = $("#v2Login"); if (lg && window.ZZV1 && ZZV1.openAuth) lg.onclick = function () { ZZV1.openAuth("login"); };
    v.querySelectorAll("[data-cptab]").forEach(function (b) { b.onclick = function () { V2.cpTab = b.dataset.cptab; var sc = v.scrollTop; window.renderClub(); v.scrollTop = sc; }; });
    v.querySelectorAll("[data-copy]").forEach(function (b) { b.onclick = function () { copyText(b.dataset.copy); b.textContent = "✓ " + L("v2_copied"); haptic(12); }; });
    var q = $("#v2Qr"); if (q) { q.setAttribute("role", "img"); q.setAttribute("aria-label", L("v2_qr_aria") + " " + mn); }
    try { track("club"); } catch (e) { /* ignore */ }
  };
  function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(function () { toast("✓ " + L("v2_copied")); }, fallback); return; } } catch (e) { /* fall back */ }
    fallback();
    function fallback() { var a = document.createElement("textarea"); a.value = t; a.setAttribute("readonly", ""); a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); try { document.execCommand("copy"); toast("✓ " + L("v2_copied")); } catch (e) { toast(t); } a.remove(); }
  }

  /* ---------------- Stempel-Ansicht: gleiche Daten wie im Z-Club ---------------- */
  window.renderStamps = function () { go("club"); };

  /* ---------------- Profil: ohne Gutscheine und Geräte-Punkte, Verlauf mit „Alle anzeigen“ ---------------- */
  var _renderProfile = window.renderProfile;
  window.renderProfile = function () {
    _renderProfile.apply(this, arguments);
    var v = $("#v-profile"); if (!v) return;
    var z = realBalance();
    /* header: real level */
    var sub = v.querySelector(".prof-h .muted"); if (sub) sub.textContent = memberNo() + (z ? " · " + LEVELS[levelOf(z.lifetime_points || 0)].name : "");
    /* Z-Club overview: only the real balance */
    var cs = v.querySelector(".cstats");
    if (cs) cs.outerHTML = '<button class="v2-prof-club" data-go="club"><span class="v2-pc-qr" aria-hidden="true">' + (memberNo() ? qrBig(memberNo()) : "") + '</span><span class="v2-pc-tx"><b>' + (z ? num(z.points) + " Z-Points" : h(L("v2_club_open"))) + "</b><span>" + h(z ? LEVELS[levelOf(z.lifetime_points || 0)].name + " · " + L("v2_qr_short") : L("v2_qr_short")) + '</span></span><span class="dx-arr" aria-hidden="true">' + ICON("chev", 18) + "</span></button>";
    /* birthday hint no longer promises points */
    var bp = $("#pBday"); if (bp && bp.nextElementSibling && bp.nextElementSibling.tagName === "P") bp.nextElementSibling.textContent = L("v2_bday_p");
    /* coupons moved to Z-Club */
    /* activity: 3 + Alle anzeigen */
    var feed = activityFeed();
    var actH = Array.prototype.find.call(v.querySelectorAll(".sec h2"), function (x) { return x.textContent === L("pr_act"); });
    if (actH) {
      var card = actH.parentElement.nextElementSibling;
      if (card) {
        card.innerHTML = moreList("v2Act", feed.map(function (x) { return '<div class="arow"><span class="ai">' + (x.logo ? '<img alt="" src="' + DROP_IMG + '">' : ICON(x.ic, 18)) + '</span><span style="flex:1">' + h(x.tx) + '</span><span class="muted" style="font-size:11px;white-space:nowrap">' + h(ago(x.t)) + "</span></div>"; }), L("pr_act_empty"));
        bindMore(card, window.renderProfile);
      }
    }
    bindGo(v);
  };

  /* ---------------- News und Events: nur Veröffentlichtes ---------------- */
  window.renderNews = function () {
    var v = $("#v-news"); if (!v) return;
    var items = [];
    try { var ZS = window.ZZShared, doc = ZS && ZS.current && ZS.current(), view = doc && ZS.forPlatform(doc, "app"); if (view) items = view.notifications.concat([]); } catch (e) { /* none */ }
    v.innerHTML = backBtn() + '<div class="eyebrow">' + h(L("nw_eyebrow")) + '</div><h1 class="t-h1">' + h(L("nw_title")) + "</h1>" +
      (items.length ? items.map(function (n) { var t = n.title && (n.title[lang()] || n.title.de) || "", m = n.message && (n.message[lang()] || n.message.de) || ""; return '<article class="news"><div class="eyebrow">' + h(n.publishedAt ? fmtD(Date.parse(n.publishedAt)) : "") + "</div><h3>" + h(t) + "</h3><p>" + h(m) + "</p></article>"; }).join("")
        : '<div class="card" style="margin-top:14px">' + emptyHTML("news", L("v2_news_none_t"), L("v2_news_none_p")) + "</div>");
    bindGo(v);
  };
  var _renderEvents = window.renderEvents;
  window.renderEvents = function () {
    if (publishedEvents().length) return _renderEvents.apply(this, arguments);
    var v = $("#v-events"); if (!v) return;
    v.innerHTML = backBtn() + '<div class="eyebrow">' + h(L("tl_events")) + '</div><h1 class="t-h1">' + h(L("tl_events")) + '</h1><div class="card" style="margin-top:14px">' + emptyHTML("cal", L("v2_ev_none_t"), L("v2_ev_none_p")) + "</div>";
    bindGo(v);
  };

  /* ---------------- Navigation: eigener Z-FINDER-Knopf ---------------- */
  var fab = $("#zfab");
  if (fab) {
    fab.innerHTML = '<span class="v2-fab-ic">' + finderIcon(26) + '</span><span class="lbl">Z-FINDER</span>';
    fab.classList.add("v2-fab");
  }
  function fabLabel() { if (fab) fab.setAttribute("aria-label", L("v2_fab_aria")); }
  fabLabel();
  /* collapse to a round button while scrolling down, expand at the top */
  document.querySelectorAll(".view").forEach(function (view) {
    var last = 0;
    view.addEventListener("scroll", function () { if (!fab) return; var y = view.scrollTop; fab.classList.toggle("v2-mini", y > 80 && y > last); if (y < 40) fab.classList.remove("v2-mini"); last = y; }, { passive: true });
  });

  /* ---------------- Z-FINDER: Sortiment-Regeln (kein KI-Modell) ---------------- */
  if (window.ZZFinderEngine && typeof ZF !== "undefined") ZF.setEngine(window.ZZFinderEngine);
  var _zfExtras = window.zfExtras;
  window.zfExtras = function (m) {
    var html = _zfExtras.apply(this, arguments);
    if (m && m.why) {
      var box = document.createElement("div"); box.innerHTML = html;
      box.querySelectorAll(".mini2").forEach(function (el) {
        var b = el.querySelector("[data-open]"), id = b && b.dataset.open, w = id && m.why[id];
        if (w) el.insertAdjacentHTML("beforeend", '<div class="v2-why">' + h(w.map(function (x) { return L(x[0], x[1] || {}); }).join(" · ")) + "</div>");
      });
      html = box.innerHTML;
    }
    return html;
  };
  var _zfStatic = window.zfStatic;
  window.zfStatic = function () {
    _zfStatic.apply(this, arguments);
    var sim = document.querySelector("#zf .zf-sim"); if (sim) sim.textContent = L("v2_zf_sim");
    var ch = $("#zfChips"); if (ch) ch.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return '<button class="chip" data-q="' + h(L("v2_zq" + i)) + '">' + h(L("v2_zq" + i)) + "</button>"; }).join("");
  };
  window.ZZ_HELLO_V2 = true;
  if (typeof ZF_HELLO !== "undefined") { ZF_HELLO.parts = [["v2_zf_hello"]]; ZF_HELLO.acts = [["shop", "za_shop"]]; }

  /* ---------------- Pull-to-Refresh ---------------- */
  var ptr = document.createElement("div"); ptr.className = "v2-ptr"; ptr.setAttribute("aria-hidden", "true");
  ptr.innerHTML = '<span class="v2-ptr-ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="14" pathLength="100"/></svg></span>';
  var live = document.createElement("div"); live.className = "v2-sr"; live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite");
  document.body.appendChild(ptr); document.body.appendChild(live);
  var P = { y0: 0, x0: 0, dy: 0, on: false, busy: false, view: null }, TH = 72;
  function refreshFor(view) {
    var id = view.id.replace("v-", ""), jobs = [];
    var ZS = window.ZZShared;
    if (["home", "shop", "news", "events", "discover"].indexOf(id) >= 0 && ZS && ZS.fetchLive) jobs.push(Promise.resolve(ZS.fetchLive()).catch(function () { return null; }));
    if (["club", "profile", "orders", "home"].indexOf(id) >= 0 && signed()) jobs.push(B.pull().then(function () { if (id === "club") return loadStamps(true); }));
    if (id === "spin" && signed() && window.ZZV1 && ZZV1.reloadWheel) jobs.push(ZZV1.reloadWheel());
    return Promise.all(jobs);
  }
  function setPull(d) { var p = Math.min(1, d / TH); ptr.style.transform = "translate(-50%," + Math.round(Math.min(d, TH * 1.4) * .8 - 50) + "px)"; ptr.style.opacity = String(Math.min(1, p * 1.4)); ptr.style.setProperty("--p", (p * 100).toFixed(0)); ptr.classList.toggle("ready", d >= TH); }
  function endPull() { ptr.classList.remove("ready"); ptr.style.transform = ""; ptr.style.opacity = ""; }
  document.addEventListener("touchstart", function (e) {
    if (P.busy || e.touches.length !== 1) return;
    var view = e.target.closest && e.target.closest(".view"); if (!view || view.hidden || view.scrollTop > 0) return;
    if (e.target.closest("#rxA, .v2-rx-arena, input, textarea, select, canvas, .hscroll, .sheet, .zf")) return;
    P.view = view; P.y0 = e.touches[0].clientY; P.x0 = e.touches[0].clientX; P.dy = 0; P.on = false;
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!P.view || P.busy) return;
    var dy = e.touches[0].clientY - P.y0, dx = Math.abs(e.touches[0].clientX - P.x0);
    if (!P.on) { if (dy > 10 && dy > dx * 1.5 && P.view.scrollTop <= 0) P.on = true; else if (dy < 0 || dx > 12) { P.view = null; return; } else return; }
    if (P.view.scrollTop > 0) { P.view = null; endPull(); return; }
    e.preventDefault();
    P.dy = dy * .55; setPull(P.dy);
  }, { passive: false });
  document.addEventListener("touchend", function () {
    if (!P.view) return;
    var view = P.view, go2 = P.on && P.dy >= TH; P.view = null;
    if (!go2) { endPull(); return; }
    P.busy = true; ptr.classList.add("spin"); ptr.style.transform = "translate(-50%,8px)"; haptic(14);
    live.textContent = L("v2_ptr_loading");
    var t0 = Date.now();
    refreshFor(view).then(function () { live.textContent = L("v2_ptr_done"); }, function () { toast(L("v2_ptr_err")); live.textContent = L("v2_ptr_err"); })
      .then(function () { return new Promise(function (r) { setTimeout(r, Math.max(0, 500 - (Date.now() - t0))); }); })
      .then(function () { try { render(view.id.replace("v-", "")); } catch (e) { /* ignore */ } ptr.classList.remove("spin"); endPull(); P.busy = false; });
  }, { passive: true });

  /* ---------------- Sprache / Sync → neu zeichnen ---------------- */
  var _setLang = window.setLang;
  window.setLang = function () { var r = _setLang.apply(this, arguments); fabLabel(); return r; };
  B.onChange(function (ev) {
    if (ev === "signedout") { V2.stamps = null; V2.stampsFor = null; }
    if (ev && ev.type === "pulled") { V2.stampsFor = null; }
  });
  document.documentElement.classList.add("zz-v2");
})();
