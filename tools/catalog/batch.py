import sys
sys.path.insert(0, "/tmp/zzcat/scripts")
from compose import smart_cutout as cutout, compose, hull_fill
from PIL import Image
for line in open(sys.argv[1]):
    if not line.strip() or line.startswith("#"): continue
    parts = line.split(); sid, src = parts[0], parts[1]; opts = parts[2:]
    c = cutout(Image.open(src).convert("RGB"))
    if "hull" in opts: c = hull_fill(None, c)
    c.save("/tmp/zzcat/out/%s.cut.png" % sid)
    compose(c).save("/tmp/zzcat/out/%s.webp" % sid, quality=86, method=4); print(sid, c.size, flush=True)
