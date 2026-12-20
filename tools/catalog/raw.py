# raw.py specid code imgid [imgid..] -> cand/<spec>/<code>_<imgid>.jpg (no crop)
import sys, os, io, json, urllib.request
sys.path.insert(0, "/tmp/zzcat/scripts")
from fetchcand import S3, split, get
from PIL import Image, ImageOps
spec, code = sys.argv[1], sys.argv[2]
os.makedirs("/tmp/zzcat/work/cand/" + spec, exist_ok=True)
mp = "/tmp/zzcat/work/cand/meta.json"; meta = json.load(open(mp))
for i in sys.argv[3:]:
    raw = get(S3 + split(code) + "/%s.jpg" % i, js=False)
    if not raw: print("miss", i); continue
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
    im.save("/tmp/zzcat/work/cand/%s/%s_%s.jpg" % (spec, code, i), quality=92)
    meta.setdefault(spec, {})["%s_%s" % (code, i)] = {"name": "raw", "quantity": "", "size": im.size, "imgid": i}
    print(spec, code, i, im.size)
json.dump(meta, open(mp, "w"))
