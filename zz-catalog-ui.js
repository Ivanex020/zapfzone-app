/* ZAPFZONE Sortiment: premium product cards, product sheet, shop with categories, search and filters.
 * Loaded after the main script. Replaces pcard / pcAct / showProduct / renderShop and keeps their contracts
 * (data-open, data-fav, data-add, data-inc, data-dec), so bindCards, the cart and favourites keep working.
 * Data: catalog/zz-catalog.js (or the Control Center catalog through zz-adapter.js).
 * Prices, stock, EAN and deposit are shown only when real values exist. */
(function () {
  "use strict";
  if (typeof PRODUCTS === "undefined") return;

  var LANG = function () { return (S && S.lang) || "de"; };
  var CATKEYS = function () { return SH_CATS.filter(function (k) { return k !== "all" && (k === "tabak" || PRODUCTS.some(function (p) { return p.cat === k; })); }); };
  var hasPrices = function () { return PRODUCTS.some(function (p) { return p.price != null; }); };
  var isAlc = function (p) { return !!p.alc || (p.age || 0) > 0; };
  function packT(p) { return p.kind && TX["pk_" + p.kind] ? L("pk_" + p.kind) : ""; }
  function countryT(c) { return c && TX["cn_" + c] ? L("cn_" + c) : (c || ""); }
  function metaT(p) { return [p.flavour, sizeT(p)].filter(Boolean).join(" · "); }
  function ageBadge(p) { return (p.age || 0) > 0 ? '<span class="zc-age" aria-label="' + esc(L("p_age_v", { n: p.age })) + '">' + p.age + '+</span>' : ""; }

  Object.assign(SH, { brand: "", size: "", flav: "", country: "", noalc: false });
  function resetSH() { Object.assign(SH, { q: "", cat: "all", price: 0, stock: false, offer: false, ship: false, brand: "", size: "", flav: "", country: "", noalc: false, sort: "pop" }); }

  /* ---------- search ---------- */
  function fold(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'`]/g, ""); }
  window.matchP = function (p, q) {
    var hay = fold([p.name, p.brand, p.flavour, p.sub, countryT(p.country), p.size].join(" "));
    var qq = fold(q).split(/\s+/).filter(Boolean);
    if (qq.length && qq.every(function (w) { return hay.indexOf(w) >= 0; })) return true;
    return catWords(p.cat).some(function (w) { return w.indexOf(q) === 0; });
  };

  /* ---------- product card ---------- */
  window.pcAct = function (p) {
    if (!canSellOnline(p)) return '<span class="pc-onsite">' + esc(L("p_kiosk_only")) + "</span>";
    var q = S.cart[p.id] || 0;
    if (p.price == null) return '<button class="pc-add soft" data-add="' + p.id + '" aria-label="' + esc(L("pr_tbd")) + '">+</button>';
    if (p.stock <= 0) return '<button class="pc-add" disabled aria-label="' + esc(L("st_out")) + '">+</button>';
    if (q) return '<div class="step" role="group" aria-label="' + esc(L("p_qty")) + '"><button data-dec="' + p.id + '" aria-label="' + esc(L("p_less")) + '">−</button><span aria-live="polite">' + q + '</span><button data-inc="' + p.id + '" aria-label="' + esc(L("p_more")) + '">+</button></div>';
    return '<button class="pc-add" data-add="' + p.id + '" aria-label="' + esc(L("p_add") + ": " + p.name) + '">+</button>';
  };
  window.pcard = function (p, i) {
    i = i || 0;
    var fav = S.favs.indexOf(p.id) >= 0, st = stockT(p);
    var photo = !!p.img;
    return '<article class="pc zc' + (photo ? " zc-photo" : "") + '" data-card="' + p.id + '" style="animation-delay:' + Math.min(i, 12) * 30 + 'ms">' +
      '<button class="pc-media zc-media" data-open="' + p.id + '" style="--c:' + p.c + '" tabindex="-1" aria-hidden="true">' + p.icon + "</button>" +
      '<div class="pc-tags">' + ageBadge(p) + (p.off ? '<span class="tag off">−' + p.off + " %</span>" : "") + (st.cls !== "ok" ? '<span class="tag ' + st.cls + '">' + esc(st.txt) + "</span>" : "") + "</div>" +
      '<button class="pc-fav' + (fav ? " on" : "") + '" data-fav="' + p.id + '" aria-pressed="' + fav + '" aria-label="' + esc(L("p_fav") + ": " + p.name) + '">' + (fav ? "♥" : "♡") + "</button>" +
      '<button class="pc-body" data-open="' + p.id + '"><span class="pc-brand">' + esc(p.brand) + '</span><span class="pc-name">' + esc(p.name) + '</span><span class="pc-meta">' + esc(metaT(p)) + "</span></button>" +
      '<div class="pc-foot"><div class="pc-price">' + priceHTML(p) + '</div><div class="pc-act">' + pcAct(p) + "</div></div></article>";
  };

  /* ---------- product sheet ---------- */
  window.showProduct = function (id) {
    var p = PRODUCTS.find(function (x) { return x.id === id; }); if (!p) return;
    if (S.recent[0] !== id) { S.recent = [id].concat(S.recent.filter(function (x) { return x !== id; })).slice(0, 8); track("view"); }
    var pq = 1, fav = S.favs.indexOf(id) >= 0, sell = canSellOnline(p) && p.stock > 0 && p.price != null, u = unitInfo(p);
    var rel = PRODUCTS.filter(function (x) { return x.cat === p.cat && x.id !== p.id; }).sort(function (a, b) { return (a.brand === p.brand ? 0 : 1) - (b.brand === p.brand ? 0 : 1); }).slice(0, 8);
    var drink = /\b(ml|l)\b/.test(String(p.size));
    var row = function (k, v) { return v ? "<div><dt>" + esc(L(k)) + "</dt><dd>" + v + "</dd></div>" : ""; };
    var tbd = '<span class="muted">' + esc(L("p_tbd")) + "</span>";
    var spec = row("p_brand", esc(p.brand)) + row("p_flavour", esc(p.flavour)) + row("p_size", esc(sizeT(p))) + row("p_pack", esc(packT(p))) +
      row("p_origin", esc(countryT(p.country))) + ((p.age || 0) > 0 ? row("p_age", esc(L("p_age_v", { n: p.age }))) : "") +
      (drink && p.cat !== "spirits" ? row("p_deposit", p.deposit != null ? esc(eur(p.deposit)) : tbd) : "") +
      (p.zc ? row("p_ean", p.ean ? '<span class="mono">' + esc(p.ean) + "</span>" : tbd) : "");
    var buy = sell
      ? '<div class="pd-buy"><div class="step big" role="group" aria-label="' + esc(L("p_qty")) + '"><button id="pdMinus" aria-label="' + esc(L("p_less")) + '">−</button><span id="pdQ" aria-live="polite">1</span><button id="pdPlus" aria-label="' + esc(L("p_more")) + '">+</button></div><button class="btn primary" id="pdAdd">' + esc(L("p_add")) + "</button></div>"
      : '<div class="pd-kiosk zc-kiosk"><span class="pd-k-ic">' + ICON("pin", 20) + "</span><div><b>" + esc(isAlc(p) ? L("p_age_v", { n: p.age || 16 }) : (p.price == null ? L("pr_tbd") : L("ful_kiosk"))) + "</b><span>" + esc(p.price == null && !isAlc(p) ? L("pr_tbd_t") : L("p_kiosk_only")) + "</span></div></div>";
    openSheet('<div class="pd-media zc-pd' + (p.img ? " zc-photo" : "") + '" style="--c:' + p.c + '">' + p.icon + ageBadge(p) + (p.off ? '<span class="tag off pd-off">' + esc(L("p_offer", { p: p.off })) + "</span>" : "") + "</div>" +
      '<div class="eyebrow">' + esc(p.brand) + " · " + esc(catName(p.cat)) + "</div>" +
      '<h2 class="pd-name">' + esc(p.name) + "</h2>" +
      '<div class="zc-pd-meta">' + esc(metaT(p)) + "</div>" +
      '<div class="pd-price">' + priceHTML(p) + (u ? '<span class="muted" style="font-size:13px">' + esc(L("p_unit")) + ": " + esc(u.txt) + "</span>" : "") + "</div>" +
      (p.desc ? '<p class="lead" style="margin-top:10px">' + esc(p.desc) + "</p>" : "") +
      buy +
      '<div class="pd-acts" style="margin-top:10px"><button class="btn sm pd-tog' + (fav ? " on" : "") + '" id="pdFav" style="width:100%">' + (fav ? "♥ " : "♡ ") + esc(L("p_fav")) + "</button></div>" +
      '<details class="zc-more"><summary>' + esc(L("p_more_info")) + '</summary><dl class="pd-spec">' + spec + "</dl></details>" +
      '<div class="note" style="margin-top:14px">' + esc(L("p_info_pack")) + " " + esc(L("p_note")) + "</div>" +
      (p.img && p.imgSrc ? '<p class="zc-credit">' + esc(L("p_photo")) + (p.imgSrc.barcode ? " · " + esc(p.imgSrc.barcode) : "") + "</p>" : "") +
      (rel.length ? '<div class="sec"><h2>' + esc(L("p_related")) + '</h2></div><div class="hscroll">' + rel.map(function (x, i) { return pcard(x, i); }).join("") + "</div>" : ""));
    var setQ = function (n) { pq = Math.max(1, Math.min(n, Math.max(1, p.stock - usage(p.id)))); $("#pdQ").textContent = pq; $("#pdAdd").textContent = pq > 1 ? L("p_add_n", { n: pq }) : L("p_add"); };
    if (sell) { $("#pdMinus").onclick = function () { setQ(pq - 1); }; $("#pdPlus").onclick = function () { setQ(pq + 1); }; $("#pdAdd").onclick = function () { if (addToCart(id, pq)) closeSheet(); }; }
    $("#pdFav").onclick = function () { toggleFav(id); };
    bindCards($("#sheetBody"));
  };

  /* ---------- shop ---------- */
  function baseList() {
    var q = SH.q.trim().toLowerCase();
    return PRODUCTS.filter(function (p) {
      if (SH.cat === "top") { if (!p.featured && p.pop < 10) return false; }
      else if (SH.cat !== "all" && p.cat !== SH.cat) return false;
      return !q || matchP(p, q);
    });
  }
  window.shopList = function () {
    var list = baseList().filter(function (p) {
      return (!SH.brand || p.brand === SH.brand) && (!SH.size || sizeT(p) === SH.size) && (!SH.flav || p.flavour === SH.flav) &&
        (!SH.country || p.country === SH.country) && (!SH.noalc || !isAlc(p)) && (!SH.price || (price(p) != null && price(p) <= SH.price)) &&
        (!SH.stock || (p.stockKnown !== false && p.stock > 0)) && (!SH.offer || p.off);
    });
    var by = {
      pop: function (a, b) { return b.pop - a.pop || (a.sort || 0) - (b.sort || 0); },
      name: function (a, b) { return a.name.localeCompare(b.name, locale()); },
      asc: function (a, b) { return (price(a) == null ? 1e9 : price(a)) - (price(b) == null ? 1e9 : price(b)); },
      desc: function (a, b) { return (price(b) == null ? -1 : price(b)) - (price(a) == null ? -1 : price(a)); }
    }[SH.sort] || function () { return 0; };
    return list.sort(by);
  };
  window.shopFiltered = function () { return !!(SH.q || SH.cat !== "all" || SH.brand || SH.size || SH.flav || SH.country || SH.noalc || SH.price || SH.stock || SH.offer); };
  function nFilters() { return [SH.brand, SH.size, SH.flav, SH.country, SH.noalc, SH.price, SH.stock, SH.offer, SH.sort !== "pop"].filter(Boolean).length; }
  function opts(list, fn, cur, label) {
    var seen = {}, vals = [];
    list.forEach(function (p) { var v = fn(p); if (v && !seen[v]) { seen[v] = 1; vals.push(v); } });
    vals.sort(function (a, b) { return String(a).localeCompare(String(b), locale(), { numeric: true }); });
    return '<option value="">' + esc(label) + ": " + esc(L("f_any")) + "</option>" + vals.map(function (v) { return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(fn === countryOf ? countryT(v) : v) + "</option>"; }).join("");
  }
  function countryOf(p) { return p.country; }
  function filterPanel() {
    var b = baseList();
    var priceSel = hasPrices()
      ? '<label class="sel"><span>' + esc(L("p_price")) + '</span><select id="sPrice">' + [[0, L("f_price_all")], [2, L("f_price_n", { v: eur(2) })], [3, L("f_price_n", { v: eur(3) })], [5, L("f_price_n", { v: eur(5) })]].map(function (o) { return '<option value="' + o[0] + '"' + (SH.price === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select></label>"
      : '<p class="zc-hint">' + esc(L("f_price_later")) + "</p>";
    return '<div class="zc-fgrid">' +
      '<label class="sel"><span>' + esc(L("f_brand")) + '</span><select data-f="brand">' + opts(b, function (p) { return p.brand; }, SH.brand, L("f_brand")) + "</select></label>" +
      '<label class="sel"><span>' + esc(L("f_size")) + '</span><select data-f="size">' + opts(b, function (p) { return sizeT(p); }, SH.size, L("f_size")) + "</select></label>" +
      '<label class="sel"><span>' + esc(L("f_flavour")) + '</span><select data-f="flav">' + opts(b, function (p) { return p.flavour; }, SH.flav, L("f_flavour")) + "</select></label>" +
      '<label class="sel"><span>' + esc(L("f_country")) + '</span><select data-f="country">' + opts(b, countryOf, SH.country, L("f_country")) + "</select></label>" +
      "</div>" +
      '<div class="frow"><button class="chip ' + (SH.noalc ? "on" : "") + '" data-tog="noalc" aria-pressed="' + SH.noalc + '">' + esc(L("f_noalc")) + "</button>" +
      (PRODUCTS.some(function (p) { return p.stockKnown !== false; }) ? '<button class="chip ' + (SH.stock ? "on" : "") + '" data-tog="stock" aria-pressed="' + SH.stock + '">' + esc(L("f_stock")) + "</button>" : "") +
      (PRODUCTS.some(function (p) { return p.off; }) ? '<button class="chip ' + (SH.offer ? "on" : "") + '" data-tog="offer" aria-pressed="' + SH.offer + '">' + esc(L("f_offer")) + "</button>" : "") + "</div>" +
      '<div class="frow2">' + priceSel +
      '<label class="sel"><span>' + esc(L("sort_lbl")) + '</span><select id="sSort">' + [["pop", L("s_pop")], ["name", L("s_name")]].concat(hasPrices() ? [["asc", L("s_asc")], ["desc", L("s_desc")]] : []).map(function (o) { return '<option value="' + o[0] + '"' + (SH.sort === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select></label></div>";
  }
  window.renderShop = function () {
    var v = $("#v-shop"); if (!v) return;
    var chips = ["all", "top"].concat(CATKEYS());
    v.innerHTML = '<div class="eyebrow">ZAPFZONE</div><h1 class="t-h1">' + esc(L("sh_title")) + '</h1><p class="lead">' + esc(L("sh_sub")) + "</p>" +
      '<div class="srch zc-srch" role="search"><svg class="srch-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>' +
      '<input id="sQ" type="search" value="' + esc(SH.q) + '" placeholder="' + esc(L("sh_ph")) + '" aria-label="' + esc(L("sh_ph")) + '" autocomplete="off" enterkeyhint="search"><button class="srch-x" id="sClr" aria-label="' + esc(L("sh_reset")) + '"' + (SH.q ? "" : " hidden") + '>✕</button><div class="sugg" id="sSug" hidden role="listbox"></div></div>' +
      '<div class="chips zc-cats" id="sCats" role="tablist" aria-label="' + esc(L("p_cat")) + '">' + chips.map(function (k) { return '<button class="chip ' + (SH.cat === k ? "on" : "") + '" data-c="' + k + '" role="tab" aria-selected="' + (SH.cat === k) + '">' + (k === "top" ? "★ " + esc(L("sh_top")) : esc(catName(k))) + "</button>"; }).join("") + "</div>" +
      '<div class="ftool"><button class="fbtn' + (SH.fopen ? " on" : "") + '" id="fBtn" aria-expanded="' + !!SH.fopen + '" aria-controls="fPanel">' + ICON("filter", 18) + "<span>" + esc(L("zz_filter")) + '</span><b class="fcount" id="fCount" hidden></b></button><span class="muted" style="font-size:13px" id="sCount"></span><button class="mbtn" id="sReset" hidden>' + esc(L("sh_reset")) + "</button></div>" +
      '<div class="fpanel' + (SH.fopen ? " open" : "") + '" id="fPanel"><div class="fpanel-in"><div class="fpanel-pad" id="fPad">' + filterPanel() + "</div></div></div>" +
      '<div id="shopGrid" class="zc-grid"></div>';
    var qi = $("#sQ");
    qi.addEventListener("input", function () { SH.q = qi.value; $("#sClr").hidden = !SH.q; drawGrid(true); drawSugg(); });
    qi.addEventListener("focus", drawSugg);
    qi.addEventListener("blur", function () { setTimeout(function () { var s = $("#sSug"); if (s) s.hidden = true; }, 180); });
    qi.addEventListener("keydown", function (e) { if (e.key === "Escape" || e.key === "Enter") { $("#sSug").hidden = true; qi.blur(); } });
    $("#sClr").onclick = function () { SH.q = ""; qi.value = ""; $("#sClr").hidden = true; drawGrid(true); qi.focus(); drawSugg(); };
    $$("#sCats [data-c]").forEach(function (c) {
      c.onclick = function () {
        SH.cat = c.dataset.c; SH.brand = SH.size = SH.flav = SH.country = "";
        $$("#sCats .chip").forEach(function (x) { x.classList.toggle("on", x === c); x.setAttribute("aria-selected", x === c); });
        c.scrollIntoView({ block: "nearest", inline: "center", behavior: reduced() ? "auto" : "smooth" });
        drawPanel(); drawGrid(true); haptic(8);
      };
    });
    $("#sReset").onclick = function () { resetSH(); renderShop(); };
    $("#fBtn").onclick = function () { SH.fopen = !SH.fopen; var b = $("#fBtn"), pn = $("#fPanel"); b.classList.toggle("on", SH.fopen); b.setAttribute("aria-expanded", SH.fopen); pn.classList.toggle("open", SH.fopen); haptic(8); };
    bindPanel();
    drawGrid(false);
  };
  function drawPanel() { var f = $("#fPad"); if (f) { f.innerHTML = filterPanel(); bindPanel(); } }
  function bindPanel() {
    $$("#fPad [data-f]").forEach(function (s) { s.onchange = function () { SH[s.dataset.f] = s.value; drawGrid(true); }; });
    $$("#fPad [data-tog]").forEach(function (b) { b.onclick = function () { var k = b.dataset.tog; SH[k] = !SH[k]; b.classList.toggle("on", SH[k]); b.setAttribute("aria-pressed", SH[k]); drawGrid(true); }; });
    var sp = $("#sPrice"); if (sp) sp.onchange = function (e) { SH.price = +e.target.value; drawGrid(true); };
    var so = $("#sSort"); if (so) so.onchange = function (e) { SH.sort = e.target.value; drawGrid(true); };
  }
  function section(k, list, more) {
    return '<section class="zc-sec"><div class="sec"><h2>' + esc(catName(k)) + "</h2>" + (more ? '<button class="mbtn" data-jump="' + k + '">' + esc(L("sh_more")) + " · " + list.length + "</button>" : "<span>" + esc(L("sh_count", { n: list.length })) + "</span>") + "</div>" +
      '<p class="zc-cd">' + esc(L("cd_" + k)) + "</p>" +
      (more ? '<div class="hscroll">' + list.slice(0, 10).map(function (p, i) { return pcard(p, i); }).join("") + "</div>" : '<div class="grid2">' + list.map(function (p, i) { return pcard(p, i); }).join("") + "</div>") + "</section>";
  }
  function tabakCard() {
    return '<div class="zc-tabak"><div class="zc-tabak-ic">' + ICON("lock", 22) + '</div><div><b>' + esc(L("tb_title")) + "</b><p>" + esc(L("tb_text")) + "</p></div></div>";
  }
  window.drawGrid = function (anim) {
    var g = $("#shopGrid"); if (!g) return;
    var list = shopList(), h = "";
    var plain = !SH.q && !nFilters() && SH.cat === "all";
    if (SH.cat === "tabak") h = tabakCard();
    else if (!list.length) h = emptyHTML("search", L("sh_none"), L("sh_none_p"), '<button class="btn sm" id="sReset2">' + esc(L("sh_reset")) + "</button>");
    else if (plain) {
      h = CATKEYS().map(function (k) { if (k === "tabak") return '<section class="zc-sec"><div class="sec"><h2>' + esc(catName(k)) + "</h2></div>" + tabakCard() + "</section>"; var l = list.filter(function (p) { return p.cat === k; }); return l.length ? section(k, l, true) : ""; }).join("");
    } else if (SH.cat !== "all" && SH.cat !== "top" && !SH.q && SH.sort === "pop") {
      var subs = [], by = {};
      list.forEach(function (p) { var s = p.sub || ""; if (!by[s]) { by[s] = []; subs.push(s); } by[s].push(p); });
      h = '<p class="zc-cd">' + esc(L("cd_" + SH.cat)) + "</p>" + (subs.length > 1
        ? subs.map(function (s) { return '<div class="zc-sub"><h3>' + esc(s) + "</h3><span>" + by[s].length + '</span></div><div class="grid2">' + by[s].map(function (p, i) { return pcard(p, i); }).join("") + "</div>"; }).join("")
        : '<div class="grid2">' + list.map(function (p, i) { return pcard(p, i); }).join("") + "</div>");
    } else h = '<div class="grid2">' + list.map(function (p, i) { return pcard(p, i); }).join("") + "</div>";
    g.innerHTML = h;
    if (anim && !reduced()) { g.classList.remove("zc-swap"); void g.offsetWidth; g.classList.add("zc-swap"); }
    var r2b = $("#sReset2"); if (r2b) r2b.onclick = function () { resetSH(); renderShop(); };
    g.querySelectorAll("[data-jump]").forEach(function (b) { b.onclick = function () { var c = document.querySelector('#sCats [data-c="' + b.dataset.jump + '"]'); if (c) c.click(); window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" }); }; });
    var sc = $("#sCount"); if (sc) sc.textContent = SH.cat === "tabak" ? "" : L("sh_count", { n: list.length });
    var rs = $("#sReset"); if (rs) rs.hidden = !shopFiltered();
    var fc = $("#fCount"), nf = nFilters(); if (fc) { fc.textContent = nf; fc.hidden = !nf; }
    bindCards(g);
  };
  window.drawSugg = function () {
    var s = $("#sSug"); if (!s) return; var q = SH.q.trim().toLowerCase(), h = "";
    if (!q) h = '<div class="sg-h">' + esc(L("sh_sugg")) + '</div><div class="sg-chips">' + ["energy", "soft", "beer", "snack", "sweet", "eis"].filter(function (k) { return SH_CATS.indexOf(k) >= 0; }).map(function (k) { return '<button class="chip" data-sgc="' + k + '">' + esc(catName(k)) + "</button>"; }).join("") + "</div>";
    else {
      var ps = PRODUCTS.filter(function (p) { return matchP(p, q); }).slice(0, 6), cs = CATKEYS().filter(function (k) { return catWords(k).some(function (w) { return w.indexOf(q) === 0; }); });
      if (cs.length) h += '<div class="sg-h">' + esc(L("sh_sugg_cat")) + '</div><div class="sg-chips">' + cs.map(function (k) { return '<button class="chip" data-sgc="' + k + '">' + esc(catName(k)) + "</button>"; }).join("") + "</div>";
      if (ps.length) h += '<div class="sg-h">' + esc(L("sh_sugg_prod")) + "</div>" + ps.map(function (p) { return '<button class="sg-p" data-sgp="' + p.id + '" role="option"><span class="pk">' + pack(p) + "</span><span><b>" + esc(p.name) + "</b><small>" + esc(metaT(p)) + "</small></span></button>"; }).join("");
      if (!h) h = '<div class="sg-h">' + esc(L("sh_none")) + "</div>";
    }
    s.innerHTML = h; s.hidden = false;
    s.querySelectorAll("[data-sgc]").forEach(function (b) { b.onmousedown = b.onclick = function (e) { e.preventDefault(); SH.cat = b.dataset.sgc; SH.q = ""; renderShop(); }; });
    s.querySelectorAll("[data-sgp]").forEach(function (b) { b.onmousedown = b.onclick = function (e) { e.preventDefault(); if (s.hidden) return; s.hidden = true; showProduct(b.dataset.sgp); }; });
  };

  /* re-render the visible view with the new components */
  try { if (typeof cur !== "undefined" && typeof render === "function") render(cur); } catch (e) { /* keep app running */ }
})();
