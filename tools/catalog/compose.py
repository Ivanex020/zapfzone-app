# compose.py src.jpg out_basename [--nocut]
import sys, numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageChops
from rembg import remove, new_session
_sess = None
def cutout(img):
    global _sess
    if _sess is None: _sess = new_session("isnet-general-use")
    im = img.copy(); im.thumbnail((1400, 1400))
    rgba = remove(im, session=_sess, post_process_mask=True)
    a = np.array(rgba.split()[-1])
    a[a < 12] = 0
    rgba.putalpha(Image.fromarray(a))
    bb = rgba.getbbox()
    return rgba.crop(bb) if bb else rgba
BG = None
def background(N):
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N
    base = np.array([9, 8, 13], np.float32)
    graph = np.array([28, 24, 38], np.float32)
    r = np.sqrt((xx - .5) ** 2 + (yy - .42) ** 2)
    t = np.clip(1 - r / .75, 0, 1) ** 1.6
    img = base + (graph - base) * t[..., None]
    # purple glow
    g = np.clip(1 - np.sqrt((xx - .5) ** 2 / .9 + (yy - .5) ** 2 / .6) / .42, 0, 1) ** 2.2
    img = img + np.array([168, 85, 247], np.float32)[None, None] * (g * .34)[..., None]
    # floor line
    f = np.exp(-((yy - .86) ** 2) / .0012) * np.clip(1 - np.abs(xx - .5) / .42, 0, 1)
    img = img + np.array([110, 0, 255], np.float32) * (f * .18)[..., None]
    # vignette
    v = np.clip(np.sqrt((xx - .5) ** 2 + (yy - .5) ** 2) / .72, 0, 1) ** 2
    img = img * (1 - .55 * v)[..., None]
    noise = np.random.default_rng(7).normal(0, 1.4, (N, N, 1))
    return Image.fromarray(np.clip(img + noise, 0, 255).astype(np.uint8))
def compose(prod, N=800, fill=.74):
    global BG
    if BG is None or BG.size[0] != N: BG = background(N)
    bg = BG.copy()
    w, h = prod.size
    s = min(N * fill / h, N * .70 / w)
    p = prod.resize((max(1, int(w * s)), max(1, int(h * s))), Image.LANCZOS)
    x = (N - p.size[0]) // 2; floor = int(N * .86); y = floor - p.size[1]
    # shadow ellipse
    sh = Image.new("L", (N, N), 0); d = ImageDraw.Draw(sh)
    ew = p.size[0] * .55
    d.ellipse((N / 2 - ew, floor - N * .018, N / 2 + ew, floor + N * .018), fill=150)
    sh = sh.filter(ImageFilter.GaussianBlur(N * .02))
    bg.paste((0, 0, 0), (0, 0), sh)
    # reflection
    ref = p.transpose(Image.FLIP_TOP_BOTTOM).crop((0, 0, p.size[0], int(p.size[1] * .22)))
    ra = np.array(ref.split()[-1]).astype(np.float32)
    grad = np.linspace(.20, 0, ra.shape[0])[:, None]
    ref.putalpha(Image.fromarray((ra * grad).astype(np.uint8)))
    bg.paste(ref, (x, floor + 2), ref)
    # rim light: soft purple edge glow
    a = p.split()[-1]
    glow = Image.new("L", (N, N), 0); glow.paste(a, (x, y))
    glow = glow.filter(ImageFilter.GaussianBlur(N * .03))
    glow = glow.point(lambda v: int(v * .45))
    bg.paste((168, 85, 247), (0, 0), glow)
    bg.paste(p, (x, y), p)
    return bg
if __name__ == "__main__":
    src, out = sys.argv[1], sys.argv[2]
    img = Image.open(src).convert("RGB")
    cut = cutout(img)
    cut.save(out + ".cut.png")
    compose(cut).save(out + ".webp", quality=86, method=4)
