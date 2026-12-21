import json, re, sys, os, unicodedata, subprocess
sys.path.insert(0, "/tmp/zzcat/scripts")
from spec import S, A
S = S + A
import fetchcand
def fold(s):
    s = unicodedata.normalize("NFKD", (s or "").lower()); return "".join(c for c in s if not unicodedata.combining(c)).replace("'", "").replace("-", " ")
def ml(q):
    q = fold(q).replace(",", ".")
    m = re.search(r"([\d.]+)\s*(ml|cl|l|g|kg)\b", q)
    if not m: return None
    v = float(m.group(1)) if m.group(1).replace(".", "").isdigit() else None
    if v is None: return None
    return v * {"ml": 1, "cl": 10, "l": 1000, "g": 1, "kg": 1000}[m.group(2)]
search = json.load(open("/tmp/zzcat/work/search.json"))
mp = "/tmp/zzcat/work/cand/meta.json"
only = sys.argv[1:]
for s in S:
    sid, size, query = s[0], s[6], s[9]
    if only and sid not in only: continue
    if sid not in search: continue
    meta = json.load(open(mp)) if os.path.exists(mp) else {}
    if meta.get(sid): continue
    want = ml(size)
    words = [w for w in fold(query).split() if not re.match(r"^[\d.,]+(ml|l|g|cl)?$", w)]
    cands = []
    for p in search[sid]:
        if not p.get("image_front_url"): continue
        txt = fold((p.get("product_name") or "") + " " + (p.get("product_name_de") or "") + " " + (p.get("brands") or ""))
        hit = sum(1 for w in words if w in txt)
        q = ml(p.get("quantity") or "") or ml(p.get("product_name") or "")
        qok = (q is None) or (want and abs(q - want) / want < 0.04)
        if q is not None and not qok: continue
        cands.append((-(hit), q is None, -(p.get("unique_scans_n") or 0), p["code"]))
    cands.sort()
    codes = [c[3] for c in cands[:5]]
    m = meta.setdefault(sid, {})
    for code in codes:
        try: fetchcand.fetch(sid, code, m)
        except Exception as e: print("fail", sid, code, e)
    json.dump(meta, open(mp, "w"))
    print(sid, codes, flush=True)
