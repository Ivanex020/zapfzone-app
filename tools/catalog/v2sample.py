import sys; sys.path.insert(0, "/tmp/zzcat/scripts")
from compose2 import cutout, compose
from PIL import Image
for line in open(sys.argv[1]):
    p = line.split()
    if not p: continue
    sid, src = p[0], p[1]; hull = "hull" in p[2:]
    c = cutout(Image.open(src), hull); c.save("/tmp/zzcat/v2/%s.cut.png" % sid)
    compose(c).save("/tmp/zzcat/v2/%s.webp" % sid, quality=88, method=4); print(sid, c.size, flush=True)
