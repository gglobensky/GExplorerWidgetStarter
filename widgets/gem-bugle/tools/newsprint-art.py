# The Newsprint skin's pictures (GEM Bugle, 2026-12-07): the desk's walnut tile (512 x 512, tileable) and a dried coffee
# ring (256 x 256, transparent), drawn from seeded noise. Run from widgets/gem-bugle: python tools/newsprint-art.py
# (numpy and Pillow); writes skin-assets/newsprint-wood.jpg and skin-assets/newsprint-coffee.png.
import numpy as np
from PIL import Image
rng = np.random.default_rng(7)

def tile_noise(h, w, sx, sy, seed):
    """Tileable noise: white noise filtered in frequency space (anisotropic: sx, sy are the feature sizes in px)."""
    r = np.random.default_rng(seed).standard_normal((h, w))
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    filt = np.exp(-((fx * sx) ** 2 + (fy * sy) ** 2))
    n = np.real(np.fft.ifft2(np.fft.fft2(r) * filt))
    return (n - n.mean()) / n.std()

# ── The desk: dark walnut, its grain running across (tileable, 512 x 512) ──
H = W = 512
y, x = np.mgrid[0:H, 0:W].astype(float)
warp = tile_noise(H, W, 220, 60, 1) * 7 + tile_noise(H, W, 60, 20, 2) * 2   # the grain wanders
rings = np.sin(2 * np.pi * (y + warp) / 9.0)                                 # growth lines across the board
rings2 = np.sin(2 * np.pi * (y + warp * 1.6) / 23.0)
fibre = tile_noise(H, W, 90, 1.2, 3)                                         # long thin fibres
pores = tile_noise(H, W, 6, 1.0, 4)
blotch = tile_noise(H, W, 300, 200, 5)                                       # broad light and dark
v = 0.50 + 0.10 * rings + 0.07 * rings2 + 0.07 * fibre + 0.03 * pores + 0.08 * blotch
v = np.clip(v, 0, 1)
dark = np.array([22, 14, 9.0]); light = np.array([78, 52, 32.0])
img = dark + (light - dark) * v[..., None]
# a faint seam between planks, top and bottom of the tile (so the tile's edge is a seam)
seam = np.exp(-((y - 0) ** 2) / 2.0) + np.exp(-((y - H) ** 2) / 2.0)
img *= (1 - 0.45 * seam)[..., None]
Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save('skin-assets/newsprint-wood.jpg', quality=88)

# ── A coffee ring, dried: out of round, its width and darkness changing round it, patches where it pooled, a splash
#    and a few drops (256 x 256, transparent) ──
S = 256
yy, xx = np.mgrid[0:S, 0:S].astype(float)
cx, cy = S * 0.5, S * 0.5
dx, dy = xx - cx, yy - cy
r = np.hypot(dx, dy); a = np.arctan2(dy, dx)
def angular(k, seed, amp, p=1.3):
    g = np.random.default_rng(seed); out = np.zeros_like(a)
    for n in range(1, k + 1):
        out += g.standard_normal() / n ** p * np.cos(n * a + g.uniform(0, 2 * np.pi))
    return out * amp
R = 96 + angular(14, 11, 4.0, 1.1) + 0.8 * tile_noise(S, S, 6, 6, 21)   # the rim: out of round, ragged
edge = R - r
width = 3.5 + 6 * (0.5 + 0.5 * np.tanh(angular(7, 18, 1.6)))           # the ring wider where coffee pooled
ring = np.where(edge >= 0, np.exp(-edge / width), np.exp(edge / 0.8))
strength = 0.25 + 0.75 * (0.5 + 0.5 * np.tanh(angular(6, 12, 2.2)))     # heavier in places, almost gone in others
inner = np.clip(edge / 40, 0, 1) * 0.045 * (0.5 + 0.5 * np.tanh(tile_noise(S, S, 30, 30, 13) * 1.5))   # an uneven wash
second = np.exp(-np.abs(r - (R - 11 + angular(5, 14, 3.0))) / 1.6) * 0.35 * (0.5 + 0.5 * np.tanh(angular(4, 15, 2.5)))
alpha = ring * strength * 1.0 + inner + second
alpha *= (r < R + 3)
g = np.random.default_rng(16)
def blob(px, py, rx, ry, amt, rough=0.0, seed=0):
    d = ((xx - px) / rx) ** 2 + ((yy - py) / ry) ** 2
    if rough: d = d * np.exp(rough * 0.35 * tile_noise(S, S, 5, 5, seed))
    return amt * np.clip(1.15 - d, 0, 1) ** 0.7
# patches on the ring where it pooled (darker), as in a cup set down twice
for th, amt in ((0.55, 0.55), (2.9, 0.40), (4.4, 0.30)):
    alpha += blob(cx + (R.mean() - 4) * np.cos(th), cy + (R.mean() - 4) * np.sin(th), 13, 8, amt, 0.6, int(th * 10))
# a splash outside the rim, and drops
alpha += blob(cx + 112 * np.cos(-0.9), cy + 112 * np.sin(-0.9), 11, 8, 0.55, 0.9, 31)
for _ in range(9):
    th = g.uniform(0, 2 * np.pi); d = g.uniform(100, 122); rad = g.uniform(1.2, 3.6)
    alpha += blob(cx + d * np.cos(th), cy + d * np.sin(th), rad, rad, 0.6)
alpha = np.clip(alpha * (0.9 + 0.1 * tile_noise(S, S, 6, 6, 17)), 0, 0.9)
# its colour: darker where it's thick (dried coffee is darker at the edge)
t = np.clip(alpha / 0.9, 0, 1)[..., None]
light = np.array([196, 142, 82.0]); dark = np.array([128, 78, 34.0])
col = np.zeros((S, S, 4)); col[..., :3] = light + (dark - light) * t
col[..., 3] = alpha * 255
Image.fromarray(col.astype(np.uint8), 'RGBA').save('skin-assets/newsprint-coffee.png', optimize=True)
