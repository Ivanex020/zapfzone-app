"""Build catalog/zz-catalog.js + catalog/img/*.webp from spec.py, choices.txt and Open Food Facts metadata.
python3 tools/catalog/build_catalog.py <out_dir_with_webp> <meta.json>
"""
import json, os, sys, shutil, re
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from spec import S, A
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/zzcat/out"
META = json.load(open(sys.argv[2])) if len(sys.argv) > 2 and os.path.exists(sys.argv[2]) else {}

CATS = [  # key, de, en, ua, ru, desc de/en/ua/ru
 ("energy", "Energy Drinks", "Energy drinks", "Енергетики", "Энергетики", "Monster und Red Bull, gut gekühlt.", "Monster and Red Bull, well chilled.", "Monster і Red Bull, добре охолоджені.", "Monster и Red Bull, хорошо охлаждённые."),
 ("soft", "Soft Drinks", "Soft drinks", "Газовані напої", "Газированные напитки", "Coca-Cola, Fanta, Sprite und mehr.", "Coca-Cola, Fanta, Sprite and more.", "Coca-Cola, Fanta, Sprite та інше.", "Coca-Cola, Fanta, Sprite и другое."),
 ("intl", "International Drinks", "International drinks", "Напої світу", "Напитки мира", "Getränke aus den USA, Korea, Polen und der Ukraine.", "Drinks from the USA, Korea, Poland and Ukraine.", "Напої зі США, Кореї, Польщі та України.", "Напитки из США, Кореи, Польши и Украины."),
 ("water", "Water & Sport", "Water & sport", "Вода і спорт", "Вода и спорт", "Wasser still und mit Kohlensäure, Sportgetränke.", "Still and sparkling water, sports drinks.", "Вода без газу та з газом, спортивні напої.", "Вода без газа и с газом, спортивные напитки."),
 ("icetea", "Lipton & Eistee", "Lipton & iced tea", "Lipton і холодний чай", "Lipton и холодный чай", "Eistee in der Flasche zum Mitnehmen.", "Iced tea in a bottle to go.", "Холодний чай у пляшці з собою.", "Холодный чай в бутылке с собой."),
 ("durst", "Durstlöscher", "Durstlöscher", "Durstlöscher", "Durstlöscher", "Fruchtige Klassiker im 0,5-l-Karton.", "Fruity classics in the 0.5 l carton.", "Фруктова класика в пакеті 0,5 л.", "Фруктовая классика в пакете 0,5 л."),
 ("beer", "International Beer", "International beer", "Пиво світу", "Пиво со всего мира", "Biere aus sieben Ländern. Nur im Kiosk, ab 16 mit Ausweis.", "Beers from seven countries. In the kiosk only, 16+ with ID.", "Пиво з семи країн. Лише в кіоску, 16+ з документом.", "Пиво из семи стран. Только в киоске, 16+ с документом."),
 ("spirits", "Vodka & Spirits", "Vodka & spirits", "Горілка та міцні напої", "Водка и крепкие напитки", "Vodka, Jägermeister, Whiskey und Rum. Nur im Kiosk, ab 18 mit Ausweis.", "Vodka, Jägermeister, whiskey and rum. In the kiosk only, 18+ with ID.", "Горілка, Jägermeister, віскі та ром. Лише в кіоску, 18+ з документом.", "Водка, Jägermeister, виски и ром. Только в киоске, 18+ с документом."),
 ("snack", "Snacks & Chips", "Snacks & crisps", "Снеки та чипси", "Снеки и чипсы", "Chips und Nüsse für unterwegs.", "Crisps and nuts for on the go.", "Чипси та горіхи в дорогу.", "Чипсы и орехи в дорогу."),
 ("sweet", "Schokolade & Süßes", "Chocolate & sweets", "Шоколад і солодощі", "Шоколад и сладости", "Riegel, Schokolade und Fruchtgummi.", "Bars, chocolate and gummies.", "Батончики, шоколад і жувальні цукерки.", "Батончики, шоколад и мармелад."),
 ("eis", "Eis", "Ice cream", "Морозиво", "Мороженое", "Eine kleine, starke Auswahl aus der Truhe.", "A small, strong selection from the freezer.", "Невеликий, але сильний вибір з морозильника.", "Небольшой, но сильный выбор из морозильника."),
 ("gum", "Kaugummi & Mints", "Chewing gum & mints", "Жуйки та м'ятні цукерки", "Жвачка и мятные конфеты", "Frischer Atem für zwischendurch.", "Fresh breath in between.", "Свіже дихання будь-коли.", "Свежее дыхание в любой момент."),
 ("tabak", "Tabak & Convenience", "Tobacco & convenience", "Тютюн і супутні товари", "Табак и сопутствующие товары", "Nur im Kiosk, ab 18 mit Ausweis.", "In the kiosk only, 18+ with ID.", "Лише в кіоску, 18+ з документом.", "Только в киоске, 18+ с документом."),
]
COUNTRY = {  # brand origin (Herkunft der Marke), only where well known
 "heineken-05": "NL", "corona-033": "MX", "desperados-05": "FR", "tyskie-05": "PL", "kozel-premium-05": "CZ", "becks-05": "DE",
 "erdinger-weiss-05": "DE", "lvivske-1715-05": "UA", "obolon-premium-05": "UA",
 "absolut-07": "SE", "three-sixty-07": "DE", "gorbatschow-07": "DE", "berliner-luft-07": "DE", "jackdaniels-07": "US", "jimbeam-07": "US",
 "arizona-green-500": "US", "arizona-peach-500": "US", "drpepper-cherry-355": "US", "mountaindew-355": "US", "milkis-original-250": "KR",
 "zhyvchyk-apple-500": "UA", "tymbark-apple-cherry-500": "PL",
}
for s in S + A:
    if s[0].startswith("jaegermeister"): COUNTRY[s[0]] = "DE"
AGE = {s[0]: 16 for s in S if s[1] == "beer"}
AGE["desperados-05"] = 18  # beer with tequila flavour: sold 18+ to be safe, legal check pending
for s in S + A:
    if s[1] == "spirits": AGE[s[0]] = 18
FEATURED = {"monster-mango-loco-500", "redbull-original-250", "cocacola-original-05", "jaegermeister-07", "arizona-peach-500", "haribo-goldbaeren-175", "pringles-original-165", "lipton-peach-05"}
PACK = {"can": ("Dose", "can", "банка", "банка"), "bottle": ("Flasche", "bottle", "пляшка", "бутылка"), "carton": ("Karton", "carton", "пакет", "пакет"),
        "bag": ("Beutel", "bag", "пакет", "пакет"), "bar": ("Riegel", "bar", "батончик", "батончик"), "tube": ("Dose", "tube", "туба", "туба"),
        "tub": ("Becher", "tub", "стаканчик", "стаканчик"), "stick": ("Stieleis", "ice lolly", "ескімо", "эскимо"), "cone": ("Hörnchen", "cone", "ріжок", "рожок"),
        "pack": ("Packung", "pack", "упаковка", "упаковка"), "roll": ("Rolle", "roll", "рулон", "ролик"), "box": ("Box", "box", "коробочка", "коробочка")}
CN = {"NL": ("den Niederlanden", "the Netherlands", "Нідерландів", "Нидерландов"), "MX": ("Mexiko", "Mexico", "Мексики", "Мексики"), "FR": ("Frankreich", "France", "Франції", "Франции"),
      "PL": ("Polen", "Poland", "Польщі", "Польши"), "CZ": ("Tschechien", "Czechia", "Чехії", "Чехии"), "DE": ("Deutschland", "Germany", "Німеччини", "Германии"),
      "UA": ("der Ukraine", "Ukraine", "України", "Украины"), "SE": ("Schweden", "Sweden", "Швеції", "Швеции"), "US": ("den USA", "the USA", "США", "США"), "KR": ("Korea", "Korea", "Кореї", "Кореи")}

def desc(s, age, country):
    sid, cat, sub, brand, name, fl, size, pack, tier, q = s
    pk = PACK.get(pack, PACK["pack"]); fr = (" aus " + CN[country][0]) if country else ""
    fe = (" from " + CN[country][1]) if country else ""; fu = (" з " + CN[country][2]) if country else ""; frr = (" из " + CN[country][3]) if country else ""
    if cat == "energy":
        d = ("%s, %s, %s-%s. Gut gekühlt am besten. Erhöhter Koffeingehalt: für Kinder und schwangere oder stillende Frauen nicht empfohlen." % (name, fl, size, pk[0]),
             "%s, %s, %s %s. Best well chilled. High caffeine content: not recommended for children or pregnant or breastfeeding women." % (name, fl, size, pk[1]),
             "%s, %s, %s, %s. Найкраще охолодженим. Підвищений вміст кофеїну: не рекомендовано дітям, вагітним і жінкам, що годують груддю." % (name, fl, pk[2], size),
             "%s, %s, %s, %s. Лучше охлаждённым. Повышенное содержание кофеина: не рекомендуется детям, беременным и кормящим женщинам." % (name, fl, pk[3], size))
    elif cat in ("beer", "spirits"):
        d = ("%s%s, %s, %s-%s. Abgabe nur im Kiosk ab %d Jahren mit Ausweis." % (name, fr, fl, size, pk[0], age),
             "%s%s, %s, %s %s. Sold in the kiosk only, %d+ with ID." % (name, fe, fl, size, pk[1], age),
             "%s%s, %s, %s, %s. Продаж лише в кіоску з %d років за документом." % (name, fu, fl, pk[2], size, age),
             "%s%s, %s, %s, %s. Продажа только в киоске с %d лет по документу." % (name, frr, fl, pk[3], size, age))
    elif cat == "eis":
        d = ("%s, %s, %s. Aus der Tiefkühltruhe, nur im Kiosk." % (name, fl, size), "%s, %s, %s. From the freezer, in the kiosk only." % (name, fl, size),
             "%s, %s, %s. З морозильника, лише в кіоску." % (name, fl, size), "%s, %s, %s. Из морозильника, только в киоске." % (name, fl, size))
    else:
        d = ("%s%s, %s, %s-%s." % (name, fr, fl, size, pk[0]), "%s%s, %s, %s %s." % (name, fe, fl, size, pk[1]),
             "%s%s, %s, %s, %s." % (name, fu, fl, pk[2], size), "%s%s, %s, %s, %s." % (name, frr, fl, pk[3], size))
    return dict(zip(["de", "en", "ua", "ru"], d))

choices = {}
cf = os.path.join(HERE, "choices.txt")
if os.path.exists(cf):
    for line in open(cf):
        p = line.split()
        if p and not line.startswith("#"): choices[p[0]] = p
os.makedirs(os.path.join(ROOT, "catalog", "img"), exist_ok=True)
prods = []; credits = []
for i, s in enumerate(S + A):
    sid, cat, sub, brand, name, fl, size, pack, tier, q = s
    age = AGE.get(sid, 0); country = COUNTRY.get(sid)
    img = src = lic = None
    ch = choices.get(sid)
    if ch and os.path.exists(os.path.join(OUT, sid + ".webp")):
        shutil.copy(os.path.join(OUT, sid + ".webp"), os.path.join(ROOT, "catalog", "img", sid + ".webp"))
        img = "catalog/img/%s.webp" % sid
        m = re.search(r"/(\d{8,14})(?:_(\d+))?\.jpg$", ch[1]); code = m.group(1) if m else None; imgid = m.group(2) if m else None
        if not imgid: imgid = (META.get(sid, {}).get(code, {}) or {}).get("imgid")
        src = {"provider": "Open Food Facts", "barcode": code, "image_id": str(imgid) if imgid else None, "url": "https://world.openfoodfacts.org/product/%s" % code}
        lic = "CC BY-SA 3.0 (Open Food Facts contributors). Hintergrund entfernt, auf ZAPFZONE-Hintergrund gesetzt. Verpackungsdesign und Marken: jeweiliger Markeninhaber."
        credits.append("| %s | %s | [%s](%s) | %s |" % (name, size, code, src["url"], imgid or ""))
    note = None
    for o in (ch or [])[2:]:
        if o.startswith("pack="): pack = o[5:]
        if o == "label=foreign" and img: note = "Foto zeigt eine ausländische Etikettenversion. Bitte durch ein Foto der eigenen Ware ersetzen."
    s = s[:7] + (pack,) + s[8:]
    isVol = bool(re.search(r"\b(ml|l)\b", size)); isW = bool(re.search(r"\bg\b", size))
    prods.append({
        "product_id": sid, "sku": "ZZ-" + sid.upper(), "ean": None, "brand": brand, "name": name,
        "category": cat, "subcategory": sub, "flavour": fl,
        "volume": size if isVol else None, "weight": size if isW else None, "unit_label": None if (isVol or isW) else size,
        "packaging_type": pack, "country_of_origin": country,
        "image": img, "image_source": src, "image_license": lic, "image_note": note,
        "price": None, "purchase_price": None, "stock": None, "availability": "unknown", "deposit": None,
        "age_restriction": age, "description": desc(s, age, country),
        "is_active": True, "is_featured": sid in FEATURED, "tier": "core" if tier == "core" else "recommended", "sort": (i + 1) * 10,
    })
cats = [{"key": c[0], "name": {"de": c[1], "en": c[2], "ua": c[3], "ru": c[4]}, "description": {"de": c[5], "en": c[6], "ua": c[7], "ru": c[8]}, "sort": (j + 1) * 10} for j, c in enumerate(CATS)]
doc = {"version": "2026-12-20", "currency": "EUR", "categories": cats, "products": prods}
js = "/* ZAPFZONE Sortiment: generated by tools/catalog/build_catalog.py. Prices, EAN, stock and deposit stay null until real data exists. */\nwindow.ZZ_CATALOG=" + json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + ";\n"
open(os.path.join(ROOT, "catalog", "zz-catalog.js"), "w").write(js)
open(os.path.join(ROOT, "catalog", "CREDITS.md"), "w").write(
    "# Produktfotos · Quellen und Lizenz\n\nAlle Fotos stammen aus [Open Food Facts](https://world.openfoodfacts.org) und stehen unter der Lizenz "
    "[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.de). Bearbeitung: Hintergrund entfernt, Produkt auf den ZAPFZONE-Hintergrund gesetzt. "
    "Die bearbeiteten Bilder stehen unter derselben Lizenz. Verpackungsdesign, Logos und Marken gehören den jeweiligen Markeninhabern.\n\n"
    "| Produkt | Größe | Open-Food-Facts-Produkt (Barcode) | Bild-Nr. |\n|---|---|---|---|\n" + "\n".join(credits) + "\n")
print(len(prods), "products,", len(credits), "with photo")
