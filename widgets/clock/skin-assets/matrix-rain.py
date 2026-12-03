# skin-assets/matrix-rain.py (run from skin-assets: python matrix-rain.py; needs Pillow and Noto Sans CJK).
# python matrix-rain.py --wallpaper <width> <height>: a still wallpaper made the same way (yours to ship).
# Matrix rain layers for the Clock's "Matrix wake" skin: periodic vertically (period P), so a decoration moved down by
# exactly P px loops without a seam. Each column holds a few streaks: a near-white head, bright green next, fading up.
import random
from PIL import Image, ImageDraw, ImageFont, ImageOps
P = 384
W = 1280
CJK = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'   # Noto Sans CJK (SIL OFL 1.1): its path on your machine
KATA = [chr(c) for c in range(0xFF66, 0xFF9E)]          # half-width katakana, as in the film
GLYPHS = KATA * 3 + list('0123456789') + list('Z:."=*+-<>|')

def glyph_img(ch, size, colour, alpha):
    font = ImageFont.truetype(CJK, size, index=0)
    g = Image.new('RGBA', (size * 2, size * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    d.text((size // 2, size // 4), ch, font=font, fill=colour + (alpha,))
    g = ImageOps.mirror(g) if random.random() < 0.5 else g   # mirrored half the time
    return g

def layer(seed, size, pitch, streaks, trail, head_alpha, body_alpha, out):
    random.seed(seed)
    tile = Image.new('RGBA', (W, P), (0, 0, 0, 0))
    step = int(size * 1.15)
    cols = W // pitch
    for c in range(cols):
        x = c * pitch + random.randint(-2, 2)
        if random.random() < 0.18: continue                 # some columns empty
        for _ in range(random.randint(*streaks)):
            head = random.randrange(P)
            n = random.randint(*trail)
            for j in range(n):
                y = head - j * step
                if j == 0:   colour, a = (225, 255, 232), head_alpha
                elif j == 1: colour, a = (150, 255, 175), body_alpha
                else:
                    f = 1 - (j - 1) / max(1, n - 1)
                    colour, a = (72, 255, 120), int(body_alpha * (0.15 + 0.85 * f ** 1.4))
                g = glyph_img(random.choice(GLYPHS), size, colour, a)
                for dy in (-P, 0, P):                       # wrap: the tile repeats every P
                    tile.alpha_composite(g, (x - size // 2, y + dy - size // 4)) if -size*2 < y + dy < P else None
    # A soft glow under the glyphs, blurred across the wrap (three tiles, the middle kept)
    from PIL import ImageFilter
    three = Image.new('RGBA', (W, 3 * P), (0, 0, 0, 0))
    for k in range(3): three.alpha_composite(tile, (0, k * P))
    glow = three.filter(ImageFilter.GaussianBlur(size / 4))
    glow.putalpha(glow.getchannel('A').point(lambda a: int(a * 0.7)))
    glow.alpha_composite(three)
    tile = glow.crop((0, P, W, 2 * P))
    full = Image.new('RGBA', (W, 2 * P), (0, 0, 0, 0))
    full.alpha_composite(tile, (0, 0)); full.alpha_composite(tile, (0, P))
    full.quantize(colors=96, method=Image.Quantize.FASTOCTREE).save(out, optimize=True)   # 96 colours: a fifth of the size

import sys
if len(sys.argv) == 4 and sys.argv[1] == '--wallpaper':
    # A still wallpaper of your own (python matrix-rain.py --wallpaper 2560 1440): the three layers' look on black, made
    # here from the font, nothing downloaded (free to ship with a theme).
    WW, WH = int(sys.argv[2]), int(sys.argv[3])
    W, P = WW, WH                                    # one tile the size of the screen (no loop needed)
    bg = Image.new('RGBA', (WW, WH), (0, 0, 0, 255))
    glow = Image.new('RGBA', (WW, WH), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((-WW // 4, WH // 2, WW + WW // 4, WH * 2), fill=(11, 58, 24, 70))
    from PIL import ImageFilter
    bg.alpha_composite(glow.filter(ImageFilter.GaussianBlur(WH // 6)))
    for seed, size, pitch, streaks, trail, ha, ba, alpha in [(11, 11, 13, (2, 4), (6, 16), 200, 170, 0.45),
                                                             (23, 15, 22, (2, 3), (5, 13), 235, 205, 0.7),
                                                             (37, 20, 34, (1, 2), (4, 10), 255, 230, 0.95)]:
        layer(seed, size, pitch, streaks, trail, ha, ba, 'wallpaper-layer.png')
        im = Image.open('wallpaper-layer.png').convert('RGBA').crop((0, 0, WW, WH))
        im.putalpha(im.getchannel('A').point(lambda a, k=alpha: int(a * k)))
        bg.alpha_composite(im)
    import os; os.remove('wallpaper-layer.png')
    bg.convert('RGB').save(f'matrix-wallpaper-{WW}x{WH}.png', optimize=True)
    print(f'matrix-wallpaper-{WW}x{WH}.png')
else:
    layer(11, 11, 13, (1, 2), (6, 16), 200, 170, 'matrix-rain-far.png')
    layer(23, 15, 22, (1, 2), (5, 13), 235, 205, 'matrix-rain-mid.png')
    layer(37, 20, 34, (1, 1), (4, 10), 255, 230, 'matrix-rain-near.png')
