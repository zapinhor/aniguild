#!/usr/bin/env python3
"""Fonte de um caractere só (U+E900): o selo de apoiador, em 4 camadas de cor. Sai como data URI para app/globals.css.
Uso: pip install fonttools brotli; python3 scripts/selo/fonte.py > /tmp/selo.css"""
import base64, io, math
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

CX, CY = 670, 355          # centro na altura das maiúsculas; a folga da esquerda separa do nome
def circulo(p, r, cx=CX, cy=CY, inv=False):
    k = 0.5523 * r; q = [((cx, cy + r),), ((cx + k, cy + r), (cx + r, cy + k), (cx + r, cy)), ((cx + r, cy - k), (cx + k, cy - r), (cx, cy - r)), ((cx - k, cy - r), (cx - r, cy - k), (cx - r, cy)), ((cx - r, cy + k), (cx - k, cy + r), (cx, cy + r))]
    p.moveTo(q[0][0]); [p.curveTo(*c) for c in q[1:]]; p.closePath()
def flor(p, r, n=10, f=0.86):   # borda recortada, como um carimbo
    pt = lambda a, x: (CX + math.sin(a) * x, CY + math.cos(a) * x)
    p.moveTo(pt(-math.pi / n, r * f))
    for i in range(n):
        a = 2 * math.pi * i / n; p.curveTo(pt(a - math.pi / n * 0.72, r * 1.07), pt(a + math.pi / n * 0.72, r * 1.07), pt(a + math.pi / n, r * f))
    p.closePath()
def shuriken(p, r):
    pt = lambda a, x: (CX + math.sin(a) * x, CY + math.cos(a) * x); l = []
    for i in range(4): a = i * math.pi / 2 + 0.18; l += [pt(a, r), pt(a + math.pi / 4 + 0.1, r * 0.36)]
    p.moveTo(l[0]); [p.lineTo(x) for x in l[1:]]; p.closePath()
def g(f):
    t = TTGlyphPen(None); f(Cu2QuPen(t, 1.0, reverse_direction=False)); return t.glyph()
cam = {"selo.a": lambda p: flor(p, 470), "selo.b": lambda p: flor(p, 420), "selo.c": lambda p: circulo(p, 316), "selo.d": lambda p: shuriken(p, 262)}
nomes = [".notdef", "selo", *cam]
fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(nomes); fb.setupCharacterMap({0xE900: "selo"})
fb.setupGlyf({".notdef": g(lambda p: None), "selo": g(lambda p: flor(p, 470)), **{k: g(f) for k, f in cam.items()}})
fb.setupHorizontalMetrics({n: (1170, 200) for n in nomes}); fb.setupHorizontalHeader(ascent=850, descent=-150)
fb.setupNameTable({"familyName": "KVSelo", "styleName": "Regular"}); fb.setupOS2(sTypoAscender=850, usWinAscent=850, usWinDescent=150); fb.setupPost()
fb.setupCOLR({"selo": [("selo.a", 0), ("selo.b", 1), ("selo.c", 2), ("selo.d", 3)]}); h = lambda x: tuple(int(x[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1.0,)
fb.setupCPAL([[h("7c2d12"), h("fbbf24"), h("b91c1c"), h("fff7ed")]])
fb.font.flavor = "woff2"; b = io.BytesIO(); fb.save(b)
print('@font-face { font-family: "KVSelo"; src: url("data:font/woff2;base64,%s") format("woff2"); unicode-range: U+E900; font-display: block; }' % base64.b64encode(b.getvalue()).decode())
