# compose2.py: bria-rmbg cutout + ZAPFZONE luxury studio background
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage
from rembg import remove, new_session
_S = None
def sess():
    global _S
    if _S is None: _S = new_session("bria-rmbg")
    return _S
def cutout(img, hull=False):
    im = img.convert("RGB"); im.thumbnail((1100, 1100))
    m = np.array(remove(im, session=sess(), only_mask=True)).astype(np.float32)
    fg = m > 128
    lab, n = ndimage.label(fg)
    if n > 1:  # drop stray specks, keep components >= 3% of the largest
        sz = ndimage.sum(fg, lab, range(1, n + 1)); keep = [i + 1 for i, s in enumerate(sz) if s >= .03 * sz.max()]
        m *= np.isin(lab, keep)
    if hull:
        from scipy.spatial import ConvexHull
        ys, xs = np.nonzero(m > 128); pts = np.stack([xs, ys], 1); h = ConvexHull(pts)
        hm = Image.new("L", im.size, 0); ImageDraw.Draw(hm).polygon([tuple(pts[i]) for i in h.vertices], fill=255)
        m = np.maximum(m, np.array(hm.filter(ImageFilter.GaussianBlur(.7)), np.float32))
    # edge refinement: tighten 1px, soften, kill faint halo
    a = Image.fromarray(m.astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.6))
    a = np.array(a).astype(np.float32); a = np.clip((a - 20) * 255 / 215, 0, 255)
    # colour decontamination: pull semi-transparent edge pixels toward inner colours
    rgb = np.asarray(im).astype(np.float32)
    inner = a > 240
    if inner.any():
        idx = ndimage.distance_transform_edt(~inner, return_distances=False, return_indices=True)
        near = rgb[idx[0], idx[1]]
        w = (1 - a / 255)[..., None] * (a > 0)[..., None]
        rgb = rgb * (1 - w) + near * w
    out = Image.fromarray(np.dstack([rgb, a]).astype(np.uint8), "RGBA")
    bb = out.getbbox(); return out.crop(bb) if bb else out

N0 = 1000
_BG = None
def _blur(arr, r):  # wide blur at quarter size
    h, w = arr.shape[:2]; im = Image.fromarray(arr).resize((w // 4, h // 4), Image.BILINEAR)
    return np.array(im.filter(ImageFilter.GaussianBlur(r / 4)).resize((w, h), Image.BILINEAR))
def background(N=N0):
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N
    top, bot = np.array([20, 14, 32], np.float32), np.array([5, 4, 8], np.float32)
    img = top + (bot - top) * (yy ** .8)[..., None]
    # back wall glow behind product (deep violet)
    g = np.exp(-(((xx - .5) / .30) ** 2 + ((yy - .47) / .34) ** 2))
    img += np.array([110, 40, 210], np.float32) * (g * .42)[..., None]
    g2 = np.exp(-(((xx - .5) / .12) ** 2 + ((yy - .42) / .2) ** 2))
    img += np.array([168, 85, 247], np.float32) * (g2 * .22)[..., None]
    # studio spotlight cone from top
    cone = np.clip(1 - np.abs(xx - .5) / (.06 + .30 * yy), 0, 1) ** 2 * np.clip(1 - yy / .85, 0, 1)
    img += np.array([230, 215, 255], np.float32) * (cone * .07)[..., None]
    # floor: darker glossy plane below horizon
    fy = .80
    floor = yy > fy
    img[floor] *= .55
    hz = np.exp(-((yy - fy) ** 2) / .00004) * np.exp(-((xx - .5) / .38) ** 2)
    img += np.array([168, 85, 247], np.float32) * (hz * .35)[..., None]
    # pedestal (elliptical disc)
    cx, cy, rx, ry = .5, .80, .30, .045
    e = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
    topface = e <= 1
    shade = np.clip((yy - (cy - ry)) / (2 * ry), 0, 1)
    pcol = np.array([34, 26, 48], np.float32) * (1 - shade[..., None]) + np.array([14, 11, 20], np.float32) * shade[..., None]
    img[topface] = pcol[topface] + img[topface] * .15
    # pedestal side (cylinder body down to .86)
    side = (np.abs(xx - cx) <= rx * np.sqrt(np.clip(1 - 0, 0, 1))) & (yy > cy) & (yy < .86 + ry * np.sqrt(np.clip(1 - ((xx - cx) / rx) ** 2, 0, 1)) - ry) & ~topface
    side &= np.abs(xx - cx) <= rx
    sg = 1 - np.abs(xx - cx) / rx
    img[side] = (np.array([10, 8, 15], np.float32) + np.array([30, 20, 50], np.float32) * (sg[..., None] ** 1.5))[side]
    # glowing rim on top edge
    rim = np.exp(-((np.sqrt(e) - 1) ** 2) / .0012) * (yy > cy - ry * 1.1)
    rimf = np.clip((yy - (cy - ry)) / (2 * ry), 0, 1) ** .7
    img += np.array([190, 120, 255], np.float32) * (rim * (.25 + .75 * rimf) * .9)[..., None]
    # under-glow on floor around pedestal
    ug = np.exp(-(((xx - cx) / .42) ** 2 + ((yy - .875) / .04) ** 2)) * floor
    img += np.array([120, 40, 230], np.float32) * (ug * .28)[..., None]
    # vignette + grain
    v = np.clip(np.sqrt(((xx - .5) / 1.0) ** 2 + ((yy - .5) / .9) ** 2) / .75, 0, 1) ** 2.2
    img *= (1 - .6 * v)[..., None]
    img += np.random.default_rng(3).normal(0, 1.6, (N, N, 1))
    return np.clip(img, 0, 255).astype(np.uint8)
def compose(prod, N=800, fill=.66, wmax=.56):
    global _BG
    S = N0
    if _BG is None: _BG = background(S)
    bg = Image.fromarray(_BG).convert("RGBA")
    w, h = prod.size; s = min(S * fill / h, S * wmax / w)
    p = prod.resize((max(1, int(w * s)), max(1, int(h * s))), Image.LANCZOS)
    x = (S - p.size[0]) // 2; base = int(S * .812); y = base - p.size[1]
    a = np.array(p.split()[-1])
    # soft back glow from product silhouette
    sil = np.zeros((S, S), np.uint8); sil[y:y + p.size[1], x:x + p.size[0]] = a
    glow = _blur(sil, S * .05).astype(np.float32) * .55
    layer = Image.new("RGBA", (S, S), (168, 85, 247, 0)); layer.putalpha(Image.fromarray(glow.astype(np.uint8)))
    bg.alpha_composite(layer)
    # contact shadow
    sh = Image.new("L", (S, S), 0); d = ImageDraw.Draw(sh); ew = p.size[0] * .52
    d.ellipse((S / 2 - ew, base - S * .012, S / 2 + ew, base + S * .010), fill=200)
    sh = sh.filter(ImageFilter.GaussianBlur(S * .008))
    bg.alpha_composite(Image.merge("RGBA", (*[Image.new("L", (S, S), 0)] * 3, sh)))
    # reflection on pedestal top
    rh = int(p.size[1] * .16)
    ref = p.transpose(Image.FLIP_TOP_BOTTOM).crop((0, 0, p.size[0], rh))
    ra = np.array(ref.split()[-1]).astype(np.float32) * np.linspace(.22, 0, rh)[:, None]
    ref.putalpha(Image.fromarray(ra.astype(np.uint8)))
    bg.alpha_composite(ref, (x, base))
    bg.alpha_composite(p, (x, y))
    out = bg.convert("RGB").resize((N, N), Image.LANCZOS)
    return out
