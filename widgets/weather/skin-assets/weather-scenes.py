# skin-assets/weather-scenes.py (run from skin-assets: python weather-scenes.py; numpy and Pillow): the Weather widget's scene pictures, made here (numpy + Pillow), nothing downloaded.
# Each moving picture repeats exactly (sideways for clouds and fog, downwards for rain and snow), so a decoration
# moved by one period on a loop has no seam. Seeded: the same pictures every run.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

rng = np.random.default_rng(7)

def periodic_noise(w, h, beta, seed):
    """Fractal noise that tiles in both directions (an FFT field: periodic by construction)."""
    r = np.random.default_rng(seed)
    fx = np.fft.fftfreq(w)[None, :]
    fy = np.fft.fftfreq(h)[:, None]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1
    spec = (r.normal(size=(h, w)) + 1j * r.normal(size=(h, w))) / f ** beta
    spec[0, 0] = 0
    n = np.real(np.fft.ifft2(spec))
    n = (n - n.min()) / (n.max() - n.min())
    return n

def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def clouds(period, height, seed, cover, softness, top_bias, out, tint=None, copies=4):
    n = periodic_noise(period, height * 2, 1.9, seed)[:height]   # periodic sideways (cut in height only); soft (beta 1.9)
    n = 0.75 * n + 0.25 * periodic_noise(period, height * 2, 1.4, seed + 1)[:height]   # a little detail at the edges
    y = np.linspace(0, 1, height)[:, None]
    # denser at the top, thinning down
    density = n + top_bias * (0.6 - y)
    a = smooth(density, cover, cover + softness)
    # light from above: tops white, bellies grey-blue
    shade = np.clip(1.0 - 0.55 * smooth(n, 0.35, 0.8) * (y * 0.8 + 0.2), 0, 1)
    rgb = np.stack([200 + 55 * shade, 208 + 47 * shade, 220 + 35 * shade], -1)
    if tint is not None:   # grey rain clouds: darker, the light from above kept
        rgb = rgb * tint[0] + np.array(tint[1])
    img = np.concatenate([rgb, (a * 235)[..., None]], -1).clip(0, 255).astype(np.uint8)
    tile = Image.fromarray(img, 'RGBA')
    # soften, keeping the sideways wrap (blurred across three copies, the middle kept)
    three = Image.new('RGBA', (period * 3, height)); [three.paste(tile, (k * period, 0)) for k in range(3)]
    tile = three.filter(ImageFilter.GaussianBlur(1.6)).crop((period, 0, period * 2, height))
    # <copies> periods side by side: moved by one period, it still covers (copies - 1) periods of width
    full = Image.new('RGBA', (period * copies, height))
    for k in range(copies): full.paste(tile, (period * k, 0))
    full.save(out, optimize=True)

def fog(period, height, seed, out, copies=4):
    n = periodic_noise(period, height * 4, 1.6, seed)[:height]
    y = np.linspace(0, 1, height)[:, None]
    band = np.exp(-((y - 0.6) ** 2) / 0.08)
    a = smooth(n * 0.7 + band * 0.5, 0.35, 0.95)
    img = np.zeros((height, period, 4), np.uint8)
    img[..., 0:3] = 225
    img[..., 3] = (a * 200).astype(np.uint8)
    tile = Image.fromarray(img, 'RGBA')
    full = Image.new('RGBA', (period * copies, height))
    for k in range(copies): full.paste(tile, (period * k, 0))
    full.save(out, optimize=True)

def rain(width, period, count, length, alpha, seed, slant, out):
    r = np.random.default_rng(seed)
    tile = Image.new('RGBA', (width, period), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile)
    for _ in range(count):
        x, y = r.uniform(0, width), r.uniform(0, period)
        L = r.uniform(*length)
        a = int(r.uniform(*alpha))
        for dy in (-period, 0, period):   # wrap downwards
            d.line([(x, y + dy), (x - slant * L, y + dy + L)], fill=(200, 220, 245, a), width=1)
    tile = tile.filter(ImageFilter.GaussianBlur(0.4))
    full = Image.new('RGBA', (width, period * 2))
    full.paste(tile, (0, 0)); full.paste(tile, (0, period))
    full.save(out, optimize=True)

def snow(width, period, count, size, seed, out):
    r = np.random.default_rng(seed)
    big = Image.new('RGBA', (width, period * 3), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    for _ in range(count):
        x, y = r.uniform(0, width), r.uniform(0, period)
        s = r.uniform(*size)
        a = int(r.uniform(150, 245))
        for k in range(3):
            yy = y + k * period
            d.ellipse([x - s, yy - s, x + s, yy + s], fill=(255, 255, 255, a))
    big = big.filter(ImageFilter.GaussianBlur(0.8))
    tile = big.crop((0, period, width, period * 2))
    full = Image.new('RGBA', (width, period * 2))
    full.paste(tile, (0, 0)); full.paste(tile, (0, period))
    full.save(out, optimize=True)

def stars(width, height, count, seed, out):
    r = np.random.default_rng(seed)
    img = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for _ in range(count):
        x, y = r.uniform(0, width), r.uniform(0, height) ** 1.0
        y = height * (r.uniform(0, 1) ** 1.6)          # more stars high up
        s = r.choice([0.6, 0.8, 1.0, 1.3], p=[0.45, 0.3, 0.17, 0.08])
        a = int(r.uniform(90, 255))
        d.ellipse([x - s, y - s, x + s, y + s], fill=(255, 250, 235, a))
    img = img.filter(ImageFilter.GaussianBlur(0.35))
    img.save(out, optimize=True)

def rays(size, count, seed, out):
    # Rays every 360/count degrees, a thin one between two wide ones: the picture looks the same turned by one period
    # (360/count degrees), so a skin turns it by exactly that on a loop and no jump shows
    r = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size] - size / 2
    ang = np.arctan2(yy, xx)
    rad = np.sqrt(xx * xx + yy * yy) / (size / 2)
    beams = np.zeros_like(ang)
    step = 2 * np.pi / count
    for k in range(count):
        for c, w, s in ((k * step, 0.075, 0.9), (k * step + step / 2, 0.035, 0.5)):
            dist = np.angle(np.exp(1j * (ang - c)))
            beams += np.exp(-(dist / w) ** 2) * s
    a = np.clip(beams, 0, 1) * np.clip(1 - rad, 0, 1) ** 1.3 * smooth(rad, 0.08, 0.3)
    img = np.zeros((size, size, 4), np.uint8)
    img[..., 0], img[..., 1], img[..., 2] = 255, 236, 190
    img[..., 3] = (a * 120).astype(np.uint8)
    Image.fromarray(img, 'RGBA').save(out, optimize=True)

# Clouds and fog repeat every 512 px sideways (a decoration moves by one period: GEM Shell's limit is 512 px), four
# periods wide (2048 px: covers a panel up to 1536 px wide)
clouds(512, 260, 11, 0.52, 0.20, 0.55, 'weather-clouds-far.png')
clouds(512, 320, 23, 0.56, 0.16, 0.6, 'weather-clouds-near.png')
clouds(512, 260, 11, 0.50, 0.20, 0.55, 'weather-clouds-far-grey.png', tint=(0.62, (10, 14, 22)))
clouds(512, 320, 23, 0.52, 0.16, 0.6, 'weather-clouds-near-grey.png', tint=(0.55, (8, 12, 20)))
fog(512, 300, 31, 'weather-fog.png')
rain(1280, 300, 420, (14, 26), (60, 150), 41, 0.18, 'weather-rain-far.png')
rain(1280, 360, 160, (26, 44), (90, 190), 43, 0.22, 'weather-rain-near.png')
snow(1280, 320, 260, (0.8, 1.6), 51, 'weather-snow-far.png')
snow(1280, 400, 90, (1.6, 3.0), 53, 'weather-snow-near.png')
stars(1280, 360, 260, 61, 'weather-stars.png')
rays(720, 12, 71, 'weather-sun-rays.png')
