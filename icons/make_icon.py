"""전국 맛집 지도 아이콘 — 주황→빨강 그라데이션 + 흰 지도 핀 안에 별. 사용: python make_icon.py"""
import os, math
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
C1, C2 = (249, 115, 22), (220, 38, 38)

def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def draw(S, maskable):
    g = Image.new('RGB', (64, 64)); px = g.load()
    for y in range(64):
        for x in range(64): px[x, y] = lerp(C1, C2, (x + y) / 126)
    im = g.resize((S, S), Image.BICUBIC).convert('RGBA'); d = ImageDraw.Draw(im)
    k = 0.72 if maskable else 1.0; u = S * k / 100; o = (S - S * k) / 2
    X = lambda v: o + v * u
    # 핀: 원 + 아래 뾰족
    d.ellipse([X(26), X(14), X(74), X(62)], fill=(255, 255, 255))
    d.polygon([(X(31), X(50)), (X(69), X(50)), (X(50), X(86))], fill=(255, 255, 255))
    # 별
    cx, cy, R, r = X(50), X(38), 15 * u, 6.5 * u
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5; rr = R if i % 2 == 0 else r
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=(250, 204, 21))
    return im

for name, S, m in [('icon-192.png', 192, False), ('icon-512.png', 512, False), ('icon-maskable-512.png', 512, True)]:
    draw(S, m).save(os.path.join(HERE, name))
print('ok')
