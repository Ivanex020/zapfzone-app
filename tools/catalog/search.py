import json, sys, time, urllib.request, urllib.parse, os
sys.path.insert(0, os.path.dirname(__file__))
from spec import S, A
S = S + A
UA = "ZZCatalogBuilder/1.0 (product catalog research)"
F = "code,product_name,product_name_de,brands,quantity,countries_tags,unique_scans_n,image_front_url,selected_images,last_modified_t"
out = {}
path = "/tmp/zzcat/work/search.json"
if os.path.exists(path): out = json.load(open(path))
def get(url):
    for a in range(4):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60)
            return json.loads(r.read())
        except Exception as e:
            print("err", e, file=sys.stderr); time.sleep(15)
    return None
jobs = [(s[0], {"search_terms": s[9]}) for s in S]
for b in ["jagermeister","lipton","durstloscher","orbit","airwaves","extra","mentos","tic-tac","5-gum","bounty","m-m-s","skittles","snickers","ben-jerry-s","magnum","cornetto","nogger","milchbuben","langnese","twix","mars"]:
    jobs.append(("brand:"+b, {"tagtype_0":"brands","tag_contains_0":"contains","tag_0":b}))
for key, q in jobs:
    if key in out: continue
    params = dict(q, action="process", json="1", page_size="60", sort_by="unique_scans_n", fields=F)
    d = get("https://world.openfoodfacts.org/cgi/search.pl?" + urllib.parse.urlencode(params))
    out[key] = (d or {}).get("products", [])
    json.dump(out, open(path, "w"))
    print(key, len(out[key]), flush=True)
    time.sleep(6.5)
print("DONE")
