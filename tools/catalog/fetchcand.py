# usage: fetchcand.py specid code [code...]  -> downloads front crops to work/cand/<specid>/<code>.jpg
import json, sys, os, time, urllib.request, io
from PIL import Image, ImageOps
UA = "ZZCatalogBuilder/1.0 (product catalog research)"
S3 = "https://openfoodfacts-images.s3.eu-west-3.amazonaws.com/data/"
def get(url, js=True):
    for a in range(4):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60).read()
            return json.loads(r) if js else r
        except Exception as e:
            print("  err", url[-60:], e, file=sys.stderr); time.sleep(5 + a * 5)
    return None
def split(code):
    if len(code) <= 8: return code
    c = code.zfill(13) if len(code) < 13 else code
    return "%s/%s/%s/%s" % (c[0:3], c[3:6], c[6:9], c[9:])
def fetch(spec, code, meta):
    d = get("https://world.openfoodfacts.org/api/v2/product/%s.json?fields=product_name,brands,quantity,images,countries_tags" % code)
    if not d or "product" not in d: return None
    p = d["product"]; im = p.get("images", {})
    fronts = [k for k in im if k.startswith("front")]
    fronts.sort(key=lambda k: (k != "front_de", k != "front_en", k))
    choices = []
    for k in fronts:
        f = im[k]; choices.append((f.get("imgid"), f))
    # fallback: all raw images largest first
    raws = sorted([k for k in im if k.isdigit()], key=lambda k: -int(k))
    out = []
    for imgid, f in choices[:1]:
        raw = get(S3 + split(code) + "/%s.jpg" % imgid, js=False)
        if not raw: continue
        img = Image.open(io.BytesIO(raw)); img = ImageOps.exif_transpose(img).convert("RGB")
        try:
            ang = int(f.get("angle") or 0)
            if ang: img = img.rotate(-ang, expand=True)
            x1, y1, x2, y2 = [float(f.get(k) or -1) for k in ("x1", "y1", "x2", "y2")]
            if x2 > x1 > -1 and y2 > y1:
                cis = f.get("coordinates_image_size") or "400"
                if cis == "full": sc = 1.0
                else:
                    sc = max(img.size) / 400.0
                img = img.crop((int(x1 * sc), int(y1 * sc), int(x2 * sc), int(y2 * sc)))
        except Exception as e:
            print("  crop err", e, file=sys.stderr)
        out.append(img)
    if not out: return None
    os.makedirs("/tmp/zzcat/work/cand/%s" % spec, exist_ok=True)
    out[0].save("/tmp/zzcat/work/cand/%s/%s.jpg" % (spec, code), quality=92)
    meta[code] = {"name": p.get("product_name"), "brands": p.get("brands"), "quantity": p.get("quantity"), "size": out[0].size, "countries": p.get("countries_tags"), "imgid": choices[0][0] if choices else None}
    return meta[code]
if __name__ == "__main__":
    spec = sys.argv[1]; mp = "/tmp/zzcat/work/cand/meta.json"
    meta = json.load(open(mp)) if os.path.exists(mp) else {}
    m = meta.setdefault(spec, {})
    for code in sys.argv[2:]:
        if code in m: continue
        r = fetch(spec, code, m); print(spec, code, r and r["size"], r and r["name"])
        json.dump(meta, open(mp, "w"))
