# sheet.py out.jpg specid [specid...] : rows of candidates
import sys, os, json
from PIL import Image, ImageDraw
meta = json.load(open("/tmp/zzcat/work/cand/meta.json"))
specs = sys.argv[2:]; T = 220
rows = []
for s in specs:
    d = "/tmp/zzcat/work/cand/" + s
    fs = sorted(os.listdir(d)) if os.path.isdir(d) else []
    rows.append((s, fs[:6]))
W = 6 * (T + 8) + 8; H = len(rows) * (T + 40) + 8
sh = Image.new("RGB", (W, H), (40, 40, 40)); dr = ImageDraw.Draw(sh)
for r, (s, fs) in enumerate(rows):
    y = 8 + r * (T + 40)
    dr.text((8, y), s, fill=(255, 255, 0))
    for i, f in enumerate(fs):
        im = Image.open("/tmp/zzcat/work/cand/%s/%s" % (s, f)); im.thumbnail((T, T))
        x = 8 + i * (T + 8); sh.paste(im, (x, y + 14))
        code = f.split(".")[0]; m = meta.get(s, {}).get(code, {})
        dr.text((x, y + T + 16), "%s %s" % (code[-6:], str(m.get("quantity"))[:10]), fill=(255, 255, 255))
sh.save(sys.argv[1], quality=85)
