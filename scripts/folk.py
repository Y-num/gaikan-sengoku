"""街の人のドット絵を、人物のドット絵の頭と服を組みかえて作る。python3 scripts/folk.py（Pillow が要る）"""
import colorsys, os
from PIL import Image, ImageDraw
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets')
def load(n): return Image.open(f'{ROOT}/sprites/{n}.png').convert('RGBA')
def cut(im, keep=None, drop=()):
    """keep の中だけ残し、drop の中を消す"""
    m = Image.new('L', im.size, 0 if keep else 255); d = ImageDraw.Draw(m)
    if keep: d.polygon(keep, fill=255)
    for p in drop: d.polygon(p, fill=0)
    out = Image.new('RGBA', im.size); out.paste(im, (0, 0), Image.composite(im.getchannel('A'), Image.new('L', im.size, 0), m)); return out
def dye(im, rules):
    """(色相の下, 上, 彩度の下限, 新しい色相, 彩度の倍率, 明るさの倍率)。肌の色には触らない"""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a: continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255); h *= 360
            if 8 < h < 38 and .2 < s < .62 and v > .72: continue
            for lo, hi, smin, nh, ks, kv in rules:
                if (lo <= h <= hi if lo <= hi else h >= lo or h <= hi) and s >= smin:
                    q = colorsys.hsv_to_rgb((h if nh is None else nh) / 360, min(1, s * ks), min(1, v * kv)); px[x, y] = tuple(round(c * 255) for c in q) + (a,); break
    return im
# 頭: 絵, 残す範囲, 首の位置, 左右の向き
HEAD = {
    'short': ('noa', [(18, 0), (72, 0), (72, 40), (60, 52), (54, 57), (40, 57), (28, 46), (18, 44)], (47, 55), 1),
    'tail': ('tsubame', [(10, 10), (70, 10), (70, 52), (62, 58), (54, 61), (38, 61), (33, 56), (30, 63), (10, 64)], (47, 59), 1),
    'veil': ('ignacia', [(22, 15), (30, 13), (40, 15), (45, 24), (47, 44), (38, 42), (34, 43), (30, 43), (24, 42), (16, 44), (19, 26)], (32, 42), 1),
    'hat': ('shigure', [(28, 0), (64, 0), (66, 27), (54, 34), (50, 42), (34, 42), (28, 38), (8, 20), (20, 12)], (41, 41), 1),
    'elder': ('garm', [(30, 0), (53, 0), (53, 30), (50, 42), (42, 43), (34, 41), (30, 30)], (42, 40), 1),
    'long': ('mireille', [(25, 14), (72, 14), (72, 64), (60, 62), (53, 50), (47, 54), (34, 54), (25, 48)], (41, 52), 1),
}
# 服: 絵, 頭や得物として消す範囲, 首の位置
BODY = {
    'robe': ('balthazar', [[(0, 0), (80, 0), (80, 34), (62, 38), (52, 44), (38, 44), (30, 40), (30, 50), (22, 56), (12, 56), (12, 40), (0, 40)], [(0, 50), (13, 54), (15, 66), (24, 66), (29, 122), (18, 122), (14, 66), (0, 66)]], (45, 44)),
    'gown': ('kohaku', [[(0, 0), (90, 0), (90, 78), (68, 76), (62, 52), (54, 42), (50, 40), (34, 40), (26, 46), (26, 49), (0, 49)], [(0, 57), (19, 57), (19, 69), (21.5, 70), (21.5, 81), (25, 82), (25, 112), (0, 112)], [(70, 82), (90, 82), (90, 100), (70, 100)]], (43, 41)),
    'mage': ('melchi', [[(0, 0), (90, 0), (90, 76), (74, 77), (66, 68), (58, 62), (52, 62), (30, 62), (24, 62), (20, 72), (0, 62)], [(66, 60), (90, 60), (90, 80), (66, 80)], [(66, 91), (90, 91), (90, 112), (64.5, 112), (64.5, 104)], [(58, 136), (70, 136), (70, 146), (58, 146)]], (41, 63)),
    'hunter': ('shigure', [[(0, 0), (90, 0), (90, 60), (66, 60), (60, 50), (52, 40), (30, 40), (24, 42), (22, 47), (8, 47)], [(60, 50), (90, 50), (90, 61), (69, 61)], [(64, 72), (90, 72), (90, 119), (57, 119), (57, 112), (53, 111), (53, 102), (58, 94)]], (41, 41)),
    'bodice': ('tsubame', [[(0, 0), (90, 0), (90, 68), (66, 64), (58, 60), (36, 60), (30, 64), (30, 70), (0, 70)], [(0, 60), (24, 78), (18, 92), (0, 92)], [(21, 93), (28, 93), (28, 101), (21, 101)], [(78, 86), (90, 86), (90, 98), (78, 98)]], (47, 62)),
    'coat': ('oswald', [[(0, 0), (90, 0), (90, 90), (68, 90), (66, 60), (58, 48), (50, 46), (32, 46), (30, 50), (28, 50), (0, 50)], [(0, 44), (12, 44), (12, 61), (0, 61)]], (41, 48)),
}
def mend(name, im):
    """服の上に重なっていた得物を、下の布の色で埋める"""
    px = im.load()
    if name == 'tsubame':
        for y in range(92, 116):
            for x in range(46, 78):
                r, g, b, a = px[x, y]; m = max(r, g, b)
                if not a or m < 75 or m - min(r, g, b) > m * .3: continue
                left = 51 + (y - 103) * .55; on = 97 < y and left < x < 66; px[x, y] = ((16, 22, 28) if x < left + 1 or x > 64 else (38, 46, 54)) + (255,) if on else (0, 0, 0, 0)
    if name == 'melchi':
        for y in range(112, 136):
            for x in range(61, 68):
                r, g, b, a = px[x, y]
                if a and b < r: px[x, y] = (76, 58, 108, 255)
    return im
RED, GREEN, BLUE, PURPLE = (340, 14), (80, 180), (185, 250), (225, 320)
def to(rng, hue, ks=1., kv=1., smin=.16): return (rng[0], rng[1], smin, hue, ks, kv)
FOLK = [
    ('hunter', 'short', [to(GREEN, 28, .8, 1.1)], [(180, 260, .02, 28, 3.6, .62)]),
    ('gown', 'veil', [to(BLUE, 20, .7, .95)], [to(RED, 30)]),
    ('robe', 'elder', [to(RED, 30, .62, .9)], []),
    ('bodice', 'tail', [to(RED, 215, .8)], [(200, 300, .05, 24, 2., 1.5)]),
    ('hunter', 'hat', [to(GREEN, 215, .7)], [to(GREEN, 32, 1., 1.15), (200, 260, .1, 24, 1., 1.)]),
    ('mage', 'long', [to(PURPLE, 140, .8, 1.1)], [to(RED, 36, .8, 1.15)]),
    ('robe', 'short', [to(RED, 212, .65, .95)], [(180, 260, .02, 42, 4., .95)]),
    ('gown', 'tail', [to(BLUE, 350, .75)], [(200, 300, .05, 16, 2.2, 1.3)]),
    ('coat', 'hat', [], [to(GREEN, 0, .0, .8)]),
    ('mage', 'veil', [to(PURPLE, 25, .7, 1.05)], [to(RED, 20, .7, .6)]),
    ('coat', 'elder', [(20, 50, .2, None, .6, .8)], []),
    ('bodice', 'long', [to(RED, 48, .9, 1.1), to(GREEN, 350, .9)], [to(RED, 22, .8, .62)]),
]
def build(body, head, b_rules, h_rules):
    bn, drop, bneck = BODY[body]; hn, keep, hneck, face = HEAD[head]
    b = dye(cut(mend(bn, load(bn)), None, drop), b_rules); h = dye(cut(load(hn), keep), h_rules)
    W = 150; H = 190; im = Image.new('RGBA', (W, H)); ox = 75; oy = 75
    im.alpha_composite(b, (ox - bneck[0], oy - bneck[1])); im.alpha_composite(h, (ox - hneck[0], oy - hneck[1]))
    # 切り口に暗い輪郭を足す
    src = im.copy().load(); px = im.load()
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if src[x, y][3]: continue
            n = next((src[x + i, y + j] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)) if src[x + i, y + j][3] and sum(src[x + i, y + j][:3]) > 150), None)
            if n: px[x, y] = tuple(int(c * .18) + 8 for c in n[:3]) + (255,)
    x0, y0, x1, y1 = im.getbbox(); half = max(ox - x0, x1 - ox) + 1
    return im.crop((ox - half, y0 - 1, ox + half, y1 + 2))
if __name__ == '__main__':
    for i, f in enumerate(FOLK): build(*f).save(f'{ROOT}/folk/folk{i:02}.png', optimize=True)
