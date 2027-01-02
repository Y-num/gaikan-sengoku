"""仲間の後ろ姿。前向きの絵の色を拾って、髪・背中・外套を描き足す。python3 scripts/back.py（Pillow が要る）
1枚に、体の上に重ねる分と、脚の上にかぶさる外套を横に並べる。組み立ては src/three/pixelRig.ts"""
import math, os
from PIL import Image, ImageDraw
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets')
def inside(im, poly):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon(poly, fill=255); m = m.load(); return [(x, y) for y in range(im.height) for x in range(im.width) if m[x, y]]
def hexes(*c): return [tuple(int(v[i:i + 2], 16) for i in (0, 2, 4)) for v in c]
def pick(tones, k): return tones[max(0, min(len(tones) - 1, int(k * len(tones))))] + (255,)
class Back:
    def __init__(self, name):
        self.src = Image.open(f'{ROOT}/sprites/{name}.png').convert('RGBA'); self.body = Image.new('RGBA', self.src.size); self.cape = Image.new('RGBA', self.src.size)
    def tones(self, box, qs=(.1, .3, .5, .7, .88)):
        """その範囲の色を、暗い順に"""
        p = self.src.load(); c = sorted((p[x, y][:3] for x in range(box[0], box[2]) for y in range(box[1], box[3]) if p[x, y][3]), key=sum); return [c[int(len(c) * q)] for q in qs]
    def hair(self, poly, tones, crown, strand=11, band=.42, to=None):
        """つむじから流れる髪。上のほうに光の輪"""
        px = (to or self.body).load(); pts = inside(self.src, poly); R = max(math.hypot(x - crown[0], y - crown[1]) for x, y in pts)
        for x, y in pts:
            dx, dy = x - crown[0], y - crown[1]; r = math.hypot(dx, dy) / R; a = math.atan2(dx, dy + 6); q = a * strand + r * 1.6 + math.sin(r * 5 + a * 3) * .5; n = math.sin(q * 1.5) * .5 + math.sin(q * 3.1 + 1.7) * .4
            wave = band + .07 * math.sin(q * 1.5 + .8); k = .5 + n * .27 - max(0, r - .5) * .6 + .34 * math.exp(-((r - wave) / .075) ** 2) * (1 if n > -.35 else .2) - (.3 if math.sin(q * 1.5) < -.9 else 0) - (.13 if dx > R * .33 else 0); px[x, y] = pick(tones, k)
        return self
    def cloth(self, poly, tones, fold=5.2, trim=None, over=False, seed=0., edge=2):
        """縦のひだのある布。trim はふちの色"""
        px = (self.cape if over else self.body).load(); pts = inside(self.src, poly); s = set(pts); xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); mid = (x0 + x1) / 2
        for x, y in pts:
            t = (y - y0) / max(1, y1 - y0); u = (x - mid) / max(1, x1 - x0); g = u / (.55 + .45 * t) * (x1 - x0); n = math.sin(g / fold * 2.2 + seed) * .5 + math.sin(g / fold * 1.05 + 1.1 + seed) * .35
            k = .56 + n * (.16 + .2 * t) - .14 * t - .5 * max(0, u - .12); px[x, y] = pick(tones, k)
        if trim:
            for x, y in pts:
                d = min((e for e in range(1, edge + 2) if (x, y + e) not in s or (x - e, y) not in s or (x + e, y) not in s), default=9)
                if 1 < d <= edge + 1 and y > y0 + 5: px[x, y] = trim[1 if (x + y) % 5 else 0] + (255,)
        return self
    def steel(self, poly, tones, light):
        """丸みのある鉄"""
        px = self.body.load(); pts = inside(self.src, poly); R = max(math.hypot(x - light[0], y - light[1]) for x, y in pts)
        for x, y in pts: px[x, y] = pick(tones, 1.02 - math.hypot(x - light[0], y - light[1]) / R)
        return self
    def line(self, pts, c, over=False, w=1): ImageDraw.Draw(self.cape if over else self.body).line(pts, fill=c + (255,), width=w); return self
    def dots(self, pts, c, over=False):
        px = (self.cape if over else self.body).load()
        for p in pts: px[p] = c + (255,)
        return self
    def under(self, poly):
        """外套のうち、髪の下になる所を抜く"""
        px = self.cape.load()
        for p in inside(self.src, poly): px[p] = (0, 0, 0, 0)
        return self
    def rim(self, im, solid):
        q = im.copy().load(); px = im.load(); w, h = im.size
        for y in range(h):
            for x in range(w):
                if q[x, y][3] and any(not (0 <= x + i < w and 0 <= y + j < h and (q[x + i, y + j][3] or (solid and solid[x + i, y + j][3]))) for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): px[x, y] = tuple(int(c * .24) + 5 for c in q[x, y][:3]) + (255,)
    def save(self, name):
        self.rim(self.body, self.src.load()); self.rim(self.cape, None); w, h = self.src.size; out = Image.new('RGBA', (w * 2, h)); out.paste(self.body, (0, 0)); out.paste(self.cape, (w, 0)); os.makedirs(f'{ROOT}/backs', exist_ok=True); out.save(f'{ROOT}/backs/{name}.png', optimize=True)
HAIR = {'noa': hexes('5f6c86', '8290aa', 'a5b2c8', 'c4cfde', 'e4ebf3'), 'garm': hexes('85827f', 'aaa6a2', 'cbc7c1', 'e3e0da', 'f6f4f0'), 'tsubame': hexes('121424', '1d1f35', '2a2d48', '3b4061', '585e84'), 'melchi': hexes('46306a', '64468a', '8460aa', 'a57fc9', 'c9a8e4'), 'brunna': hexes('835421', 'b27a2c', 'd8a041', 'eec464', 'fbe39c'), 'mireille': hexes('64111a', '8f1d1f', 'bb3026', 'da4834', 'f37d58'), 'kohaku': hexes('9f642a', 'cb903d', 'e8b657', 'f6d37e', 'fdebb5'), 'shigure': hexes('10152a', '19223d', '263255', '384872', '566a9a'), 'crow': hexes('0b0b0f', '14141a', '202027', '30303a', '4b4b57'), 'zanga': hexes('0d3a40', '155257', '1f7572', '339c93', '62cbb8'), 'oswald': hexes('84300f', 'b44813', 'de641b', 'f58731', 'ffb562'), 'violetta': hexes('1b1425', '2b2139', '3e314e', '564567', '7b678c')}
GOLD = hexes('a8742c', 'e0b054'); WOOD = hexes('2e1d14', '4a3020', '5f4029', '745034'); STEEL = hexes('3b4150', '5b6374', '808899', 'a4acba', 'cfd6de'); FUR = hexes('8d8379', 'b8ada0', 'd8cfc2', 'efe8dc')
def noa(b):
    h = [(23, 26), (31, 17), (42, 12), (54, 15), (63, 24), (66, 34), (62, 42), (59, 50), (55, 46), (50, 55), (46, 49), (41, 56), (37, 48), (32, 52), (29, 45), (24, 41), (22, 33)]; n = hexes('1b2033', '242b42', '2e3650', '3a4462')
    b.cloth([(23, 47), (62, 47), (64, 58), (54, 62), (43, 60), (32, 63), (20, 58)], FUR, 2.2).hair(h, HAIR['noa'], (45, 17)); b.cloth([(26, 88), (59, 88), (63, 102), (67, 119), (57, 122), (45, 126), (43, 114), (40, 126), (29, 124), (16, 120), (22, 102)], n, 5, hexes('7a1f2a', 'a5303a'), True)
def garm(b):
    h = [(30, 11), (36, 7), (43, 6), (50, 8), (54, 15), (54, 25), (51, 33), (46, 36), (41, 34), (35, 35), (31, 29), (29, 20)]; c = hexes('172544', '20345c', '2b4675', '3a5a90')
    b.cloth([(5, 54), (15, 50), (26, 54), (25, 75), (21, 84), (15, 90), (8, 82), (5, 70)], WOOD, 2.6).line([(6, 66), (25, 66)], (34, 22, 16), w=3); b.hair(h, HAIR['garm'], (43, 10), 9)
    b.cloth([(29, 34), (43, 39), (57, 33), (66, 43), (70, 70), (77, 103), (67, 101), (58, 108), (47, 103), (36, 109), (26, 103), (13, 107), (20, 78), (24, 46)], c, 7, GOLD, True).under(h)
def tsubame(b):
    h = [(32, 32), (38, 25), (47, 21), (58, 24), (66, 33), (67, 46), (66, 58), (62, 55), (58, 63), (52, 58), (47, 64), (42, 58), (37, 61), (33, 54), (31, 42)]; b.cloth([(31, 68), (67, 68), (71, 74), (62, 80), (49, 83), (37, 80), (29, 75)], hexes('12302c', '1b443d', '27594f'), 4).hair(h, HAIR['tsubame'], (37, 27), 10, .5)
def melchi(b):
    p = b.tones((32, 80, 58, 130)); h = [(20, 36), (34, 34), (50, 38), (61, 43), (64, 58), (66, 74), (61, 70), (57, 80), (51, 73), (46, 84), (40, 75), (35, 82), (30, 72), (25, 76), (21, 64), (18, 54)]
    b.cloth([(28, 70), (60, 70), (59, 94), (65, 124), (68, 136), (46, 138), (24, 136), (27, 118), (32, 94)], p, 5.4).line([(31, 92), (60, 96)], (78, 52, 40), w=3).hair(h, HAIR['melchi'], (43, 28), 15, .52); b.cloth([(29, 20), (53, 20), (54, 27), (28, 27)], hexes('a08a62', 'c3ad80', 'dccba0'), 3)
def brunna(b):
    h = [(25, 26), (47, 26), (49, 36), (47, 46), (43, 41), (40, 49), (36, 42), (32, 49), (29, 41), (25, 46), (23, 36)]; g = HAIR['brunna']
    b.cloth([(5, 51), (13, 48), (23, 51), (22, 67), (18, 74), (13, 78), (7, 71), (5, 62)], WOOD, 2.4).line([(6, 61), (22, 61)], (34, 22, 16), w=3); b.hair(h, g, (36, 20), 11, .6).steel([(25, 12), (30, 7), (36, 5), (43, 7), (47, 13), (48, 27), (36, 30), (24, 27)], STEEL, (32, 11)).line([(24, 26), (36, 29), (48, 26)], GOLD[1], w=2).line([(36, 6), (36, 28)], GOLD[0])
    b.cloth([(26, 40), (37, 44), (48, 40), (53, 50), (56, 74), (60, 97), (51, 94), (44, 99), (36, 94), (28, 99), (20, 94), (8, 99), (17, 72), (22, 50)], hexes('351d4d', '4b2b69', '643d87', '7e53a3'), 6, GOLD, True).under(h)
def mireille(b):
    h = [(28, 33), (36, 26), (45, 23), (54, 27), (57, 37), (57, 48), (53, 57), (49, 52), (44, 60), (40, 53), (35, 59), (31, 52), (28, 54), (26, 42)]; b.hair(h, HAIR['mireille'], (50, 27), 10, .5)
    b.cloth([(29, 54), (42, 58), (56, 54), (61, 68), (66, 90), (75, 108), (65, 106), (56, 111), (47, 106), (38, 111), (30, 106), (21, 112), (26, 88), (27, 68)], hexes('4f1119', '74161d', '9b2024', 'c23329'), 6.4, GOLD, True).under(h)
def kohaku(b):
    h = [(32, 17), (38, 11), (46, 9), (54, 11), (60, 18), (63, 32), (66, 48), (66, 66), (61, 74), (57, 68), (53, 80), (48, 71), (43, 82), (39, 71), (34, 77), (31, 66), (28, 54), (30, 34)]; g = HAIR['kohaku']
    b.cloth([(31, 58), (62, 58), (66, 84), (57, 88), (45, 86), (33, 88), (27, 84)], hexes('8f93ad', 'c4c6d6', 'e6e6ee', 'f6f5f4'), 5, hexes('2f5c94', '4a7fbd')).hair([(31, 4), (39, 11), (36, 18), (31, 17)], g, (31, 2), 4).hair([(58, 4), (60, 17), (55, 18), (51, 11)], g, (59, 2), 4).hair(h, g, (46, 13), 15, .36)
def shigure(b):
    h = [(22, 23), (36, 26), (48, 26), (52, 31), (50, 39), (46, 37), (43, 44), (38, 39), (34, 45), (30, 39), (26, 42), (23, 35), (21, 29)]; g = hexes('10291c', '183a27', '234f35', '316545')
    b.hair(h, HAIR['shigure'], (37, 18), 10, .6); b.cloth([(24, 43), (37, 47), (51, 43), (56, 56), (57, 76), (57, 94), (50, 90), (43, 96), (35, 91), (27, 97), (18, 91), (19, 62)], g, 5.6, hexes('3c7350', '4c8a61'), True, edge=1).under(h)
    b.cloth([(12, 45), (21, 40), (41, 76), (38, 81), (32, 82)], WOOD, 2, over=True).line([(15, 50), (24, 45)], GOLD[0], True, 2).line([(29, 76), (39, 71)], GOLD[0], True, 2)
def crow(b):
    h = [(20, 18), (27, 8), (36, 4), (46, 7), (54, 16), (56, 28), (51, 37), (47, 33), (43, 42), (38, 36), (33, 43), (29, 36), (24, 39), (21, 32), (17, 27)]; b.hair(h, HAIR['crow'], (37, 9), 10)
    b.cloth([(21, 42), (36, 46), (51, 42), (56, 58), (54, 74), (57, 96), (51, 89), (47, 101), (41, 91), (35, 103), (29, 92), (23, 101), (18, 90), (12, 98), (16, 72), (16, 58)], hexes('12131b', '191b25', '222532', '2e3242'), 5, over=True).under(h)
def zanga(b):
    sk = b.tones((28, 54, 62, 74)); px = b.body.load(); pts = inside(b.src, [(25, 46), (64, 46), (66, 58), (61, 70), (60, 76), (31, 76), (29, 68), (26, 60)])
    for x, y in pts:
        d = min(math.hypot((x - c) / 9.5, (y - 59) / 9) for c in (35, 54)); low = min(math.hypot((x - c) / 6, (y - 73) / 7) for c in (39, 50)); k = .78 - .4 * min(1, max(0, min(d, low) - .25)) - .1 * (x > 56) - (.34 if abs(x - 44.5) < 1 else 0); px[x, y] = pick(sk, k)
    b.hair([(27, 15), (34, 8), (44, 4), (55, 9), (63, 19), (68, 33), (66, 42), (61, 39), (58, 52), (53, 46), (50, 62), (45, 52), (40, 62), (36, 50), (31, 56), (28, 44), (23, 44), (25, 28)], HAIR['zanga'], (46, 10), 12, .34)
def oswald(b):
    h = [(25, 20), (32, 10), (43, 5), (56, 9), (63, 18), (65, 28), (60, 38), (56, 44), (52, 40), (48, 50), (43, 43), (38, 50), (34, 42), (29, 44), (26, 36), (22, 28)]; b.hair(h, HAIR['oswald'], (44, 10), 10)
    b.cloth([(31, 45), (44, 50), (57, 45), (62, 58), (61, 76), (64, 92), (66, 107), (57, 108), (48, 105), (46, 84), (43, 84), (41, 105), (30, 105), (19, 107), (25, 84), (29, 72), (29, 56)], hexes('7d6246', 'a3835d', 'c0a077', 'd6ba90'), 6, over=True).under(h); q = b.cape.load()
    for y in range(52, 79):
        for x in range(31, 60):
            dx, dy = x - 45, y - 65; r = math.hypot(dx, dy); a = math.atan2(dy, dx)
            if r < 10.5 + (1.8 if math.sin(a * 9) > 0 else 0): q[x, y] = pick(hexes('6b4518', '96661f', 'c08c34', 'e6bd62'), .78 - .5 * (dx + dy) / 24 - (.45 if 4 < r < 5.4 or r > 9.6 else 0) - (.3 if r > 5.4 and abs(math.sin(a * 2.5)) < .22 else 0))
def gardrik(b):
    n = hexes('6e675e', '958d80', 'bab2a2', 'd8d1c1', 'efeadd'); c = hexes('2a0d1a', '43142a', '5e1b32', '7c2638'); b.cloth([(40, 38), (76, 38), (74, 49), (58, 52), (42, 49)], hexes('55525c', '7f7c84', 'a9a5aa', 'c9c5c6'), 2.2).steel([(51, 26), (67, 26), (69, 35), (66, 43), (60, 46), (54, 43), (50, 35)], n, (56, 30))
    b.cloth([(41, 48), (58, 51), (75, 48), (80, 64), (86, 84), (93, 102), (83, 98), (77, 108), (67, 100), (59, 110), (50, 101), (41, 109), (36, 98), (28, 104), (34, 74)], c, 6, over=True)
    w = hexes('2c1b17', '432b22', '573a2b', '6c4a35'); k = [(74, 21), (91, 28), (92, 42), (82, 62), (39, 108), (20, 101), (21, 86), (63, 50), (70, 36)]; b.cloth(k, w, 4, GOLD, True).line([(80, 32), (34, 94)], GOLD[0], True, 2).line([(62, 56), (74, 66)], GOLD[0], True, 2)
def ignacia(b):
    w = hexes('a89a9a', 'cfc5c0', 'ebe4da', 'faf6ec'); r = hexes('5a1418', '7e1b1e', 'a32a26', 'bb3a2f'); b.cloth([(16, 54), (48, 54), (46, 76), (42, 82), (22, 82), (18, 76)], w, 4).cloth([(21, 78), (43, 78), (52, 106), (43, 109), (32, 111), (21, 109), (12, 106)], r, 5, GOLD)
    b.cloth([(21, 22), (26, 16), (32, 14), (38, 16), (43, 23), (46, 38), (51, 56), (54, 68), (47, 72), (41, 69), (36, 76), (32, 71), (27, 76), (22, 69), (16, 72), (9, 67), (14, 54), (18, 38)], w, 5, GOLD, seed=.6)
def balthazar(b):
    h = [(37, 25), (57, 25), (58, 35), (54, 42), (47, 44), (40, 42), (36, 35)]; b.hair(h, hexes('4a4d58', '6d707b', '92959e', 'b6b9c0'), (47, 18), 12, .6)
    b.cloth([(36, 40), (47, 45), (58, 40), (68, 52), (72, 76), (79, 105), (68, 104), (57, 108), (47, 105), (37, 108), (25, 105), (29, 78), (30, 52)], hexes('47101a', '6c151d', '931f25', 'b0302e'), 6.6, GOLD, True).under(h).line([(47, 60), (47, 88)], GOLD[1], True, 3).line([(39, 68), (55, 68)], GOLD[1], True, 3)
def violetta(b):
    p = b.tones((60, 84, 80, 124)); b.cloth([(59, 60), (81, 60), (79, 84), (88, 108), (94, 125), (82, 131), (70, 128), (56, 132), (46, 127), (54, 106), (61, 84)], p, 5.2, GOLD)
    b.hair([(48, 29), (55, 20), (66, 16), (77, 20), (85, 29), (88, 44), (87, 60), (82, 74), (78, 68), (74, 86), (69, 74), (64, 90), (60, 76), (54, 84), (50, 72), (43, 70), (41, 54), (45, 42)], HAIR['violetta'], (67, 20), 15, .32)
def bruno(b):
    s = b.tones((72, 50, 84, 70)); b.cloth([(37, 42), (76, 42), (80, 54), (72, 66), (71, 92), (56, 97), (34, 94), (33, 72), (35, 54)], s, 6)
    for x in range(36, 72, 4): b.dots([(x, y) for y in range(52, 92) if y % 3], s[4])
    b.line([(54, 74), (54, 96)], s[0], w=2).cloth([(40, 41), (72, 41), (77, 48), (57, 53), (37, 49)], hexes('3f2a1f', '5d4230', '7b5a41', '94704f'), 2.4).steel([(45, 34), (69, 34), (68, 45), (57, 48), (46, 45)], b.tones((44, 30, 56, 36)), (52, 36)).hair([(40, 21), (46, 25), (58, 25), (66, 22), (74, 19), (75, 31), (70, 40), (64, 37), (58, 42), (52, 38), (46, 41), (42, 34)], hexes('15131a', '201d25', '2d2932', '3f3a44'), (57, 16), 12, .7)
def made(b):
    h = [(32, 24), (37, 18), (45, 16), (54, 19), (60, 28), (62, 42), (59, 52), (52, 57), (43, 58), (35, 54), (31, 44), (30, 32)]; b.steel(h, STEEL, (41, 25)).line([(47, 17), (47, 50)], STEEL[1], w=1).line([(48, 17), (48, 50)], STEEL[4], w=1).line([(31, 44), (38, 50), (47, 52), (56, 49), (61, 42)], GOLD[1], w=2)
    b.cloth([(27, 53), (44, 59), (61, 53), (67, 64), (65, 88), (69, 106), (72, 120), (61, 117), (53, 124), (43, 118), (33, 125), (24, 118), (13, 121), (20, 96), (23, 66)], hexes('142c5c', '1d3f80', '2955a4', '3c6cc0'), 6.6, GOLD, True).under(h)
ALL = [noa, garm, tsubame, melchi, brunna, mireille, kohaku, shigure, crow, zanga, oswald, gardrik, ignacia, balthazar, violetta, bruno, made]
if __name__ == '__main__':
    for f in ALL: b = Back(f.__name__); f(b); b.save(f.__name__)
