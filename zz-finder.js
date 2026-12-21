/* =====================================================================
   Z-FINDER · Sortiment-Regeln (Version "catalog-rules-3")
   ---------------------------------------------------------------------
   Kein KI-Modell: Die Antworten entstehen aus festen Regeln über die
   Katalogdaten (Kategorie, Unterkategorie, Marke, Name, Geschmack, Land,
   Altersfreigabe). Es werden keine Daten an einen Server geschickt.
   Schnittstelle (wie zuvor): engine.reply(text, ctx) → Promise<{parts, items,
   why, acts, ctx}>. Ein späteres KI-Modell kann dieselbe Schnittstelle
   bedienen (ZF.setEngine(neueEngine)), z. B. über eine Supabase Edge
   Function, die nur Produkt-IDs aus dem echten Katalog zurückgeben darf.
   ===================================================================== */
(function () {
  "use strict";
  if (typeof PRODUCTS === "undefined") return;

  /* Schlüsselwörter (DE · EN · UA · RU), alles klein geschrieben */
  /* Wortanfang genügt ("zitron" → "Zitronenlimo"); "=" am Ende: nur das ganze Wort; Leerzeichen: Wortgruppe */
  var KW = {
    sugarfree: ["ohne zucker", "zuckerfrei", "zero", "light", "sugar free", "sugarfree", "sugar-free", "no sugar", "без цукру", "без сахара", "диет", "zero sugar"],
    sweet: ["süß", "suess", "nasch", "sweet", "dessert", "candy", "солод", "сладк", "цукерк", "конфет", "десерт"],
    sour: ["sauer", "sour", "кисл"],
    citrus: ["zitrus", "zitron", "limette", "orange", "citrus", "lemon", "lime=", "цитрус", "лимон", "лайм", "апельсин"],
    fruit: ["frucht", "fruchtig", "obst", "fruity", "fruit", "фрукт", "ягід", "ягод"],
    intl: ["anderen land", "ausland", "international", "aus der welt", "exotisch", "import", "another country", "abroad", "foreign", "exotic", "з іншої країни", "закордон", "іноземн", "из другой страны", "заграничн", "иностран", "экзот", "екзот", "інших країн", "других стран"],
    unusual: ["ungewöhnlich", "besonder", "neues probieren", "was neues", "überrasch", "unusual", "special", "different", "surprise", "something new", "незвичайн", "особлив", "щось нове", "здивуй", "необычн", "особенн", "что-то новое", "удиви"],
    sport: ["sport", "training", "fitness", "gym=", "workout", "joggen", "laufen=", "isoton", "спорт", "тренуван", "тренировк", "фітнес", "фитнес", "спортзал"],
    snack: ["snack", "hunger", "hungrig", "knabber", "herzhaft", "salzig", "chips", "nüsse", "nuts=", "crisps", "salty", "savoury", "savory", "hungry", "перекус", "голод", "снек", "чипс", "солон", "солен", "солён", "горіх", "орех"],
    energy: ["energy", "energie", "wach=", "müde", "muede", "lernen", "power", "boost", "awake", "tired", "енерг", "энерг", "бадьор", "бодр", "втом", "устал"],
    cold: ["eis=", "eiscreme", "speiseeis", "ice cream", "icecream", "kalt", "abkühl", "морозив", "морожен", "холод"],
    thirst: ["durst", "wasser", "erfrisch", "thirst", "water", "refresh", "hydrat", "спраг", "вода=", "воду=", "води=", "воды=", "водич", "освіж", "жажд", "освеж"],
    sparkling: ["sprudel", "kohlensäure", "sparkling", "fizzy", "газован", "з газом", "с газом"],
    still: ["still=", "stilles", "ohne kohlensäure", "без газу", "без газа"],
    tea: ["tee=", "eistee", "tea=", "iced tea", "чай", "чаю=", "чая="],
    cola: ["cola", "кола="],
    chocolate: ["schoko", "chocolate", "шокол"],
    mint: ["kaugummi", "minz", "atem", "gum=", "chewing", "mint", "breath", "жуйк", "жвачк", "м'ят", "мят", "дихан", "дыхан"],
    caffeine: ["koffein", "caffeine", "кофеїн", "кофеин"],
    noalc: ["alkoholfrei", "ohne alkohol", "kein alkohol", "non-alcoholic", "alcohol-free", "no alcohol", "безалкоголь", "без алкоголю", "без алкоголя"],
    alc: ["bier", "beer", "alkohol", "alcohol", "vodka", "wodka", "whiskey", "whisky", "rum=", "jägermeister", "пив", "алкогол", "горілк", "водк", "віскі", "виски", "ром="],
    big: ["groß", "große flasche", "liter", "big=", "large", "велик", "большая", "большую", "большой", "літр", "литр"],
    party: ["party", "feier", "gäste", "freunde", "guests", "friends", "вечірк", "вечерин", "гост", "друз"],
    more: ["mehr=", "weitere", "more=", "others", "ще=", "інші", "ещё=", "еще=", "другие", "больше="]
  };
  var META = ["hi", "help", "cart", "loc", "stamps", "points", "act", "wheel"];
  var COUNTRY = { US: ["usa", "amerika", "america", "сша", "америк"], KR: ["korea", "корея", "кореї", "корей"], UA: ["ukraine", "україн", "украин"], PL: ["polen", "poland", "польщ", "польш"], MX: ["mexiko", "mexico", "мексик"], NL: ["niederlande", "holland", "netherlands", "нідерланд", "нидерланд", "голланд"], CZ: ["tschech", "czech", "чех"], FR: ["frankreich", "france", "франц"], SE: ["schweden", "sweden", "швец"], DE: ["deutschland", "germany", "німеччин", "германи"] };

  var WORDS = [];
  function has(t, k) {
    return KW[k].some(function (w) {
      if (w.indexOf(" ") >= 0) return t.indexOf(w) >= 0;
      if (w.charAt(w.length - 1) === "=") { var x = w.slice(0, -1); return WORDS.indexOf(x) >= 0; }
      return WORDS.some(function (x) { return x.indexOf(w) === 0; });
    });
  }
  function lc(s) { return String(s || "").toLowerCase(); }
  function fl(p) { return lc(p.flavourDe != null ? p.flavourDe : p.flavour); }
  function hay(p) { return lc(p.name + " " + p.brand + " " + (p.sub || "") + " " + fl(p)); }

  /* Eigenschaften aus den Katalogdaten (nur was dort steht) */
  var A = {
    sugarfree: function (p) { return /zero|sugarfree|zuckerfrei|ohne zucker|ultra/.test(hay(p)); },
    citrus: function (p) { return /zitrone|limette|orange|citrus|lemon|lime/.test(hay(p)); },
    fruit: function (p) { return /mango|pfirsich|peach|kirsche|cherry|apfel|apple|frucht|fruit|tropical|wassermelone|heidelbeere|passion|kiwi|multivitamin|guave/.test(hay(p)); },
    sour: function (p) { return /sauer/.test(hay(p)); },
    chocolate: function (p) { return /schoko|chocolate|milka|mars|snickers|twix|bounty|m&m|kinder|magnum|brownie|nogger|cornetto/.test(hay(p)); },
    cola: function (p) { return /cola|pepsi|dr pepper|mezzo/.test(hay(p)); },
    tea: function (p) { return p.cat === "icetea" || /tea|tee/.test(hay(p)); },
    sport: function (p) { return /sport/.test(lc(p.sub)) || /powerade/.test(hay(p)); },
    still: function (p) { return /still|naturelle/.test(hay(p)); },
    sparkling: function (p) { return /sprudel/.test(hay(p)); },
    big: function (p) { var m = String(p.size || "").match(/^(\d+(?:,\d+)?)\s*l$/); return !!m && parseFloat(m[1].replace(",", ".")) >= 1; },
    caffeine: function (p) { return p.cat === "energy" || A.cola(p); },
    alc: function (p) { return (p.age || 0) > 0; },
    drink: function (p) { return ["energy", "soft", "intl", "water", "icetea", "durst"].indexOf(p.cat) >= 0; }
  };

  function avail(p) { return typeof zfAvail === "function" ? zfAvail(p) : true; }
  function countryName(c) { return c && TX["cn_" + c] ? L("cn_" + c) : c; }

  function reply(text, ctx) {
    var t = " " + lc(text).normalize("NFC") + " ";
    WORDS = t.split(/[^\p{L}\d'&-]+/u).filter(Boolean);
    var out = function (parts, x) { return Object.assign({ parts: parts }, x || {}); };
    /* Folgefrage "mehr" */
    if (has(t, "more") && ctx && ctx.v3 && WORDS.length <= 4) return rank(ctx.v3.intents, ctx.v3.countries, ctx.v3.words, (ctx.v3.off || 0) + 4, text);
    var intents = Object.keys(KW).filter(function (k) { return k !== "more" && has(t, k); });
    var countries = Object.keys(COUNTRY).filter(function (c) { return COUNTRY[c].some(function (w) { return WORDS.some(function (x) { return x.indexOf(w) === 0; }); }); });
    var named = WORDS.filter(function (w) { return w.length >= 3 && PRODUCTS.some(function (p) { var b = lc(p.brand); return (b.indexOf(w) === 0 && w.length >= Math.min(4, b.length)) || lc(p.name).split(/\s+/).indexOf(w) >= 0; }); });
    if (!intents.length && !countries.length && !named.length) {
      /* Fragen zur App (Z-Club, Warenkorb, Standort …) übernimmt die bisherige Regel-Engine */
      if (typeof zfHas === "function" && META.some(function (k) { return ZF_KW[k] && zfHas(t, k); })) return null;
      return out([["v2_zr_none"], ["v2_zr_try"]], { acts: [["shop", "za_shop"]] });
    }
    return rank(intents, countries, named, 0, text);
  }

  function rank(intents, countries, named, off, text) {
    var I = {}; intents.forEach(function (k) { I[k] = 1; });
    var wantsAlc = I.alc && !I.noalc;
    var notes = [];
    var list = PRODUCTS.filter(function (p) { return avail(p) && (wantsAlc ? true : !A.alc(p)); }).map(function (p) {
      var s = 0, why = [];
      function add(n, key, prm) { s += n; if (key && why.length < 3) why.push([key, prm || {}]); }
      named.forEach(function (w) { if (lc(p.brand).indexOf(w) === 0) add(6, "v2_zw_brand", { b: p.brand }); else if (lc(p.name).split(/\s+/).indexOf(w) >= 0) add(4, "v2_zw_name"); });
      if (I.sugarfree) { if (A.sugarfree(p)) add(6, "v2_zw_sugarfree"); else s -= 4; }
      if (I.energy && p.cat === "energy") add(5, "v2_zw_cat", { c: catName(p.cat) });
      if (I.caffeine && A.caffeine(p)) add(4, "v2_zw_caffeine");
      if (I.citrus && A.citrus(p)) add(5, "v2_zw_taste", { f: p.flavour });
      if (I.fruit && (A.fruit(p) || A.citrus(p))) add(4, "v2_zw_taste", { f: p.flavour });
      if (I.sour && A.sour(p)) add(5, "v2_zw_taste", { f: p.flavour });
      if (I.sweet) { if (p.cat === "sweet" || p.cat === "eis") add(4, "v2_zw_cat", { c: catName(p.cat) }); else if (A.drink(p) && !A.sugarfree(p) && p.cat !== "water") add(1); }
      if (I.chocolate && A.chocolate(p)) add(5, "v2_zw_choc");
      if (I.snack) { if (p.cat === "snack") add(5, "v2_zw_cat", { c: catName(p.cat) }); else if (p.cat === "sweet") add(2, "v2_zw_cat", { c: catName(p.cat) }); }
      if (I.cold && p.cat === "eis") add(5, "v2_zw_cat", { c: catName(p.cat) });
      if (I.sport) { if (A.sport(p)) add(6, "v2_zw_sport"); else if (p.cat === "water") add(3, "v2_zw_water"); }
      if (I.thirst) { if (p.cat === "water") add(4, "v2_zw_water"); else if (p.cat === "icetea" || p.cat === "durst") add(2, "v2_zw_cat", { c: catName(p.cat) }); else if (A.drink(p)) add(1); }
      if (I.still && A.still(p)) add(5, "v2_zw_still");
      if (I.sparkling && A.sparkling(p)) add(5, "v2_zw_sparkling");
      if (I.tea && A.tea(p)) add(5, "v2_zw_tea");
      if (I.cola && A.cola(p)) add(5, "v2_zw_name");
      if (I.mint && p.cat === "gum") add(5, "v2_zw_cat", { c: catName(p.cat) });
      if (I.big && A.big(p)) add(4, "v2_zw_big", { s: sizeT(p) });
      if (I.noalc && A.drink(p)) add(2, "v2_zw_noalc");
      if (I.party && (p.cat === "snack" || A.big(p))) add(2, "v2_zw_party");
      if (wantsAlc && A.alc(p)) add(4, "v2_zw_kiosk", { n: p.age });
      if ((I.intl || I.unusual) && p.country && p.country !== "DE") add(I.intl ? 5 : 3, "v2_zw_country", { c: countryName(p.country) });
      if ((I.intl || I.unusual) && p.cat === "intl" && !p.country) add(3, "v2_zw_intl");
      if (I.unusual && p.cat === "intl") add(2);
      countries.forEach(function (c) { if (p.country === c) add(7, "v2_zw_country", { c: countryName(c) }); });
      if (s > 0 && p.img) s += 0.3;          /* mit Foto leicht bevorzugt */
      if (s > 0 && (S.favs || []).indexOf(p.id) >= 0) { s += 0.5; if (why.length < 3) why.push(["v2_zw_fav", {}]); }
      return { p: p, s: s, why: why };
    }).filter(function (x) { return x.s > 0; });
    if (I.unusual) list.forEach(function (x) { x.s += ((x.p.id.length * 7 + (S.chat || []).length) % 5) / 10; });
    list.sort(function (a, b) { return b.s - a.s || (a.p.sort || 0) - (b.p.sort || 0); });
    if (I.noalc && !PRODUCTS.some(function (p) { return /alkoholfrei|0,0|0\.0/.test(hay(p)); })) notes.push(["v2_zr_noalc_beer"]);
    if (wantsAlc) notes.push(["v2_zr_alc"]);
    if (I.energy || (I.caffeine && list.some(function (x) { return x.p.cat === "energy"; }))) notes.push(["v2_zr_caffeine"]);
    var page = list.slice(off, off + 4);
    var ctx = { v3: { intents: intents, countries: countries, words: named, off: off } };
    if (!page.length) return Promise.resolve({ parts: [[off ? "v2_zr_more_none" : "v2_zr_none"]].concat(off ? [] : [["v2_zr_try"]]), items: [], ctx: ctx, acts: [["shop", "za_shop"]] });
    var why = {}; page.forEach(function (x) { why[x.p.id] = x.why; });
    var labels = intents.concat(countries.map(function (c) { return "c_" + c; }));
    return Promise.resolve({
      parts: [[off ? "v2_zr_more" : "v2_zr_found", { n: list.length }]].concat(labels.length ? [["v2_zr_for", { q: String(text || "").trim().slice(0, 48) }]] : []).concat(notes),
      items: page.map(function (x) { return x.p.id; }), why: why, ctx: ctx,
      acts: list.length > off + 4 ? [["__more", "v2_zr_more_btn"], ["shop", "za_shop"]] : [["shop", "za_shop"]]
    });
  }

  var prev = (typeof ZF !== "undefined" && ZF.engine) || null;
  window.ZZFinderEngine = {
    id: "catalog-rules-3",
    reply: function (text, ctx) {
      var r = reply(text, ctx);
      if (r === null && prev) return prev.reply(text, ctx);
      return Promise.resolve(r);
    }
  };
  /* "Mehr zeigen" als Knopf */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest('#zfChat [data-act="__more"]'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    if (typeof zfAsk === "function") zfAsk(L("v2_zr_more_q"));
  }, true);
})();
