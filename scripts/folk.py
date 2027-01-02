"""街の人のドット絵を、人物のドット絵の頭と服を組みかえて作る。python3 scripts/folk.py（Pillow が要る）
武器を構えた姿のままにせず、腕を下ろして足をそろえる。1枚に、体・腕・後ろ姿を横に並べる"""
import colorsys, json, math, os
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
    'tail': ('tsubame', [(10, 10), (70, 10), (68, 48), (61, 56), (54, 61), (38, 61), (33, 56), (30, 63), (10, 64)], (47, 59), 1),
    'veil': ('ignacia', [(22, 15), (30, 13), (40, 15), (45, 24), (47, 44), (38, 42), (34, 43), (30, 43), (24, 42), (16, 44), (19, 26)], (32, 42), 1),
    'hat': ('shigure', [(28, 0), (64, 0), (66, 27), (54, 34), (50, 42), (34, 42), (28, 38), (8, 20), (20, 12)], (41, 41), 1),
    'elder': ('garm', [(30, 0), (53, 0), (53, 30), (50, 42), (42, 43), (34, 41), (30, 30)], (42, 40), 1),
    'long': ('mireille', [(25, 14), (72, 14), (72, 64), (60, 62), (53, 50), (47, 54), (34, 54), (25, 48)], (41, 52), -1),
}
# 服: 絵, 頭や得物として消す範囲, 首の位置
BODY = {
    'robe': ('balthazar', [[(0, 0), (80, 0), (80, 34), (62, 38), (52, 44), (38, 44), (30, 40), (30, 50), (22, 56), (12, 56), (12, 40), (0, 40)], [(0, 50), (13, 54), (15, 66), (24, 66), (29, 122), (18, 122), (14, 66), (0, 66)]], (45, 44)),
    'gown': ('kohaku', [[(0, 0), (90, 0), (90, 78), (68, 76), (62, 52), (54, 42), (50, 40), (34, 40), (26, 46), (26, 49), (0, 49)], [(0, 57), (19, 57), (19, 69), (21.5, 70), (21.5, 81), (25, 82), (25, 112), (0, 112)], [(70, 82), (90, 82), (90, 100), (70, 100)]], (43, 41)),
    'mage': ('melchi', [[(0, 0), (90, 0), (90, 76), (74, 77), (66, 68), (58, 62), (52, 62), (30, 62), (24, 62), (20, 72), (0, 62)], [(66, 60), (90, 60), (90, 80), (66, 80)], [(66, 91), (90, 91), (90, 112), (64.5, 112), (64.5, 104)], [(58, 136), (70, 136), (70, 146), (58, 146)]], (41, 63)),
    'hunter': ('shigure', [[(0, 0), (90, 0), (90, 60), (66, 60), (60, 50), (52, 40), (30, 40), (24, 42), (22, 47), (8, 47)], [(60, 50), (90, 50), (90, 61), (69, 61)], [(64, 72), (90, 72), (90, 119), (57, 119), (57, 112), (53, 111), (53, 102), (58, 94)]], (41, 41)),
    'coat': ('oswald', [[(0, 0), (90, 0), (90, 90), (68, 90), (66, 60), (58, 48), (50, 46), (32, 46), (30, 50), (28, 50), (0, 50)], [(0, 44), (12, 44), (12, 61), (0, 61)]], (41, 48)),
}
def mend(name, im):
    """服の上に重なっていた得物を、下の布の色で埋める"""
    px = im.load()
    if name == 'melchi':
        for y in range(112, 136):
            for x in range(61, 68):
                r, g, b, a = px[x, y]
                if a and b < r: px[x, y] = (76, 58, 108, 255)
    return im
# 下ろす腕（服の絵の座標）: 範囲, ひじ, 回す角度（画面で右回りが正）
ARMS = {
    'hunter': ([(57, 59), (80, 59), (80, 80), (57, 80)], (55, 64), 78),
    'robe': ([(8, 52), (25, 52), (25, 68), (8, 68)], (28, 66), -80),
    'coat': ([(8, 48), (20, 48), (22, 57), (25, 61), (21, 67), (8, 67)], (23, 68), -172),
}
# 突き出したこぶしや、袖の外の余りを消す範囲
GONE = {
    'gown': [[(0, 46), (23, 46), (23, 57), (24.5, 62), (24.5, 72), (0, 72)]],
    'mage': [[(65, 78), (80, 78), (80, 92), (67, 92)], [(63, 110), (72, 110), (72, 122)]],
    'dress': [[(65, 78), (80, 78), (80, 92), (67, 92)], [(63, 110), (72, 110), (72, 122)], [(0, 58), (31, 58), (31, 84), (28, 92), (23, 105), (0, 105)]],
}
# 体の向き。頭はこれに合わせて裏返す
FACING = {'hunter': 1, 'gown': -1, 'robe': -1, 'coat': -1, 'mage': -1, 'dress': -1}
# 脚の付け根, 左右の脚の境, 長い裾の下端, マントの動きを借りる人物（src/three/pixelRig.ts の RIGS）
# 背の高さ（人物の絵と同じ目盛り）
TALL = {'short': 1.82, 'hat': 1.86, 'elder': 1.74, 'tail': 1.74, 'long': 1.7, 'veil': 1.68}
LEGS = {'hunter': (88, 39, 0, 'shigure'), 'gown': (78, 44, 103, ''), 'robe': (80, 44, 104, 'balthazar'), 'mage': (92, 43, 134, ''), 'dress': (92, 43, 134, ''), 'coat': (88, 42, 0, '')}
# 後ろ姿で布だけにする所と、その色
BACK = {
    'hunter': ([(24, 40), (56, 40), (59, 92), (22, 92)], (52, 98, 66)),
    'gown': ([(33, 38), (55, 38), (57, 84), (32, 84)], (232, 229, 238)),
    'robe': ([(31, 43), (66, 43), (67, 80), (62, 104), (33, 104), (31, 80)], (160, 42, 52)),
    'coat': ([(30, 46), (52, 46), (50, 106), (26, 106)], (180, 152, 108)),
    'mage': ([(30, 62), (52, 62), (51, 112), (30, 112)], (84, 64, 124)),
}
BACK['dress'] = BACK['mage']
# 後ろ頭にする所と、髪の色を拾う所
NAPE = {
    'short': ([(27, 29), (61, 27), (62, 44), (57, 53), (40, 55), (34, 50), (27, 44)], (35, 14, 55, 26)),
    'tail': ([(30, 37), (62, 37), (62, 56), (54, 62), (36, 62), (34, 54), (30, 52)], (36, 27, 58, 37)),
    'veil': ([(20, 18), (43, 18), (47, 43), (17, 43)], (25, 16, 40, 18)),
    'hat': ([(21, 25), (40, 23), (54, 27), (52, 36), (46, 43), (34, 43), (24, 35)], (21, 23, 28, 30)),
    'elder': ([(30, 14), (53, 14), (53, 43), (30, 43)], (33, 9, 51, 13)),
    'long': ([(30, 33), (52, 33), (53, 46), (47, 55), (34, 55), (28, 50)], (32, 27, 48, 33)),
}
def mask(im, polys):
    m = Image.new('L', im.size); d = ImageDraw.Draw(m)
    for p in polys: d.polygon(p, fill=255)
    return m
def split_arm(im, name):
    """こぶしを突き出した腕を抜き、ひじから下ろした絵を別に返す"""
    for g in GONE.get(name, ()): im.paste((0, 0, 0, 0), (0, 0), mask(im, [g]))
    arm = Image.new('RGBA', im.size)
    if name == 'dress':  # 本を持つ腕の代わりに、反対の腕を写す
        o = im.copy(); s, d = o.load(), im.load(); m = mask(im, [[(49, 60), (68, 60), (68, 104), (59, 104), (53, 86), (50, 80)]]).load()
        for y in range(60, 105):
            for x in range(0, 41):
                X = 82 - x
                if X < im.width and m[X, y] and s[X, y][3]: d[x, y] = s[X, y]
    if name == 'gown':  # 足袋と草履を、革の靴にする
        px = im.load()
        for y in range(102, im.height):
            for x in range(im.width):
                r, g, b, a = px[x, y]
                if a and y > 102 + (3 if b > r * 1.25 else 0) or a and r > 120: k = (r + g + b) / 765; px[x, y] = tuple(round(c * (.42 + k * .62)) for c in (118, 78, 50)) + (255,)
    if name in ('dress', 'mage'):
        px = im.load()
        for y in range(108, 137):
            for x in range(61, 69):
                r, g, b, a = px[x, y]
                if a and abs(r - 76) < 6 and abs(g - 58) < 6: px[x, y] = (56, 44, 90, 255)
    if name in ARMS:
        poly, at, deg = ARMS[name]; m = mask(im, [poly]); part = Image.new('RGBA', im.size); part.paste(im, (0, 0), Image.composite(im.getchannel('A'), Image.new('L', im.size), m)); im.paste((0, 0, 0, 0), (0, 0), m)
        q = math.radians(deg); co, si = math.cos(q), math.sin(q); s, d = part.load(), arm.load()
        for y in range(im.height):
            for x in range(im.width):
                u, v = x - at[0], y - at[1]; X, Y = round(at[0] + u * co + v * si), round(at[1] - u * si + v * co)
                if 0 <= X < im.width and 0 <= Y < im.height and s[X, Y][3]: d[x, y] = s[X, Y]
    return im, arm
def strands(im, poly, tones, wide, top):
    """縦のすじを入れて塗る。tones は暗い順"""
    m = mask(im, [poly]).load(); px = im.load(); ys = [p[1] for p in poly]; y0, y1 = min(ys), max(ys)
    for y in range(im.height):
        for x in range(im.width):
            if not m[x, y] or not px[x, y][3]: continue
            k = math.sin(x / wide * 2.1 + math.sin(y * .11) * .9) * .5 + math.sin(x / wide * .9 + 1.3) * .35 + .5; k = k * .8 + (1 - (y - y0) / (y1 - y0)) * top
            px[x, y] = tones[max(0, min(len(tones) - 1, int(k * len(tones))))] + (255,)
    return im
def nape(im, head):
    """顔を髪や布でおおって、後ろ頭にする"""
    poly, box = NAPE[head]; px = im.load()
    if head == 'elder': im.paste((0, 0, 0, 0), (0, 0), mask(im, [[(0, 33), (31, 33), (36, 41), (48, 41), (53, 33), (80, 33), (80, 60), (0, 60)]]))
    c = sorted((px[x, y][:3] for x in range(box[0], box[2]) for y in range(box[1], box[3]) if px[x, y][3]), key=sum); n = len(c); return strands(im, poly, [c[int(n * q)] for q in (.12, .35, .55, .75)], 1.6, .3)
RED, GREEN, BLUE, PURPLE = (340, 14), (80, 180), (185, 250), (225, 320)
def to(rng, hue, ks=1., kv=1., smin=.16): return (rng[0], rng[1], smin, hue, ks, kv)
FOLK = [
    ('coat', 'short', [(20, 50, .2, 30, .9, .72)], [(180, 260, .02, 28, 3.6, .62)]),
    ('gown', 'veil', [to(BLUE, 20, .7, .95)], [to(RED, 30)]),
    ('robe', 'elder', [to(RED, 30, .62, .9)], []),
    ('gown', 'long', [to(BLUE, 130, .6, .9)], [to(RED, 22, .8, .62)]),
    ('hunter', 'hat', [to(GREEN, 215, .7)], [to(GREEN, 32, 1., 1.15), (200, 260, .1, 24, 1., 1.)]),
    ('mage', 'long', [to(PURPLE, 140, .8, 1.1)], [to(RED, 36, .8, 1.15)]),
    ('robe', 'short', [to(RED, 212, .65, .95)], [(180, 260, .02, 42, 4., .95)]),
    ('gown', 'tail', [to(BLUE, 350, .75)], [(200, 300, .05, 16, 2.2, 1.3)]),
    ('coat', 'hat', [], [to(GREEN, 0, .0, .8)]),
    ('dress', 'veil', [to(PURPLE, 25, .7, 1.05)], [to(RED, 20, .7, .6)]),
    ('coat', 'elder', [(20, 50, .2, None, .6, .8)], []),
    ('dress', 'tail', [to(PURPLE, 212, .7, 1.15)], [(200, 300, .05, 24, 2., 1.5)]),
]
W, H, OX, OY = 150, 190, 75, 75
def edge(im):
    """切り口に暗い輪郭を足す"""
    src = im.copy().load(); px = im.load()
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if src[x, y][3]: continue
            n = next((src[x + i, y + j] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)) if src[x + i, y + j][3] and sum(src[x + i, y + j][:3]) > 150), None)
            if n: px[x, y] = tuple(int(c * .18) + 8 for c in n[:3]) + (255,)
    return im
def build(body, head, b_rules, h_rules):
    """体, 下ろした腕, 後ろ姿 の順に横へ並べた1枚と、分け方"""
    bn, drop, bneck = BODY['mage' if body == 'dress' else body]; hn, keep, hneck, face = HEAD[head]; flip = face != FACING[body]
    raw, arm = split_arm(cut(mend(bn, load(bn)), None, drop), body); top = cut(load(hn), keep)
    def join(b, h):
        im = Image.new('RGBA', (W, H)); im.alpha_composite(dye(b, b_rules), (OX - bneck[0], OY - bneck[1])); h = dye(h, h_rules)
        if flip: h = h.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        im.alpha_composite(h, (OX - ((h.width - 1 - hneck[0]) if flip else hneck[0]), OY - hneck[1])); return edge(im)
    front = join(raw.copy(), top.copy()); poly, c = BACK[body]
    rear = join(strands(split_arm(cut(mend(bn, load(bn)), None, drop), 'dress')[0] if body == 'mage' else raw.copy(), poly, [tuple(round(v * k) for v in c) for k in (.8, .89, .95, 1.)], 3.3, .1), nape(top.copy(), head))
    hand = Image.new('RGBA', (W, H)); hand.alpha_composite(dye(arm, b_rules), (OX - bneck[0], OY - bneck[1])); hand = edge(hand)
    whole = front.copy(); whole.alpha_composite(hand); x0, y0, x1, y1 = whole.getbbox(); half = max(OX - x0, x1 - OX) + 1; box = (OX - half, y0 - 1, OX + half, y1 + 2); w, h = half * 2, box[3] - box[1]
    sheet = Image.new('RGBA', (w * 3, h))
    for i, q in enumerate((front, hand, rear)): sheet.paste(q.crop(box), (w * i, 0))
    dx, dy = half - bneck[0], OY - bneck[1] - box[1]; hip, mid, hem, cape = LEGS[body]; at = ARMS[body][1] if body in ARMS else None
    return sheet, {'w': w, 'h': h, 'tall': TALL[head], 'dir': FACING[body], 'hip': hip + dy, 'split': mid + dx, 'hem': hem and hem + dy, 'cape': cape, 'off': [dx, dy], 'at': at and [at[0] + dx, at[1] + dy]}
if __name__ == '__main__':
    info = []
    for i, f in enumerate(FOLK):
        im, q = build(*f); im.save(f'{ROOT}/folk/folk{i:02}.png', optimize=True); info.append(q)
    open(f'{ROOT}/folk/folk.json', 'w').write('[\n' + ',\n'.join('  ' + json.dumps(q) for q in info) + '\n]\n')
