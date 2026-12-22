# Separa cada peça do Kage em: máscara da cor A (nome.a.webp), máscara da cor B (nome.b.webp) e o resto (nome.webp: contorno, sombra, brilho, partes fixas).
# Uso: python3 separar.py <originais> <vetores de pecas.mjs> <saída> <lista json>. As originais (uma imagem por cor) estão no histórico do git, no commit 9e2e314, em public/arte/kage.
import sys, os, json
import numpy as np
from PIL import Image
from collections import deque
org, vet, out, lista = sys.argv[1:5]; os.makedirs(out, exist_ok=True)
ab = lambda p: np.asarray(Image.open(p).convert('RGBA')).astype(float) / 255
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
pre = lambda a: np.concatenate([a[..., :3] * a[..., 3:], a[..., 3:]], -1)
guia = {}

def gravar(nome, s1, s2, b, A):
    s1 = np.clip(s1, 0, A); s2 = np.clip(s2, 0, A - s1); o = np.clip(A - s1 - s2, 0, 1); m2 = s2 / np.maximum(1 - o, 1e-6); m1 = s1 / np.maximum((1 - o) * (1 - m2), 1e-6)
    K = np.clip(b / np.maximum(o, 1e-6)[..., None], 0, 1) * (o[..., None] > .004)
    def web(rgb, a, ext):
        a = np.where(a < .008, 0, np.clip(a, 0, 1))
        if a.max() == 0: return False
        Image.fromarray((np.dstack([rgb, a]) * 255).round().astype('uint8'), 'RGBA').save(f'{out}/{nome}{ext}.webp', quality=88, alpha_quality=96, method=6); return True
    z = np.zeros(A.shape + (3,)); guia[nome] = ('a' if web(z, m1, '.a') else '') + ('b' if web(z, m2, '.b') else '') + ('o' if web(K, o, '') else '')

def unir(c, base):   # quanto de "base" existe entre o contorno e a cor cheia
    k = np.array([28, 16, 36]) / 255; d = base - k; return np.clip(((c - k) @ d) / (d @ d), 0, 1)

def variantes(nome, cores, det=None, faixa=None):
    X = [pre(ab(f'{org}/{f}.webp')) for f, _ in cores]; T = np.array([hx(c) for _, c in cores]); A = np.mean([x[..., 3] for x in X], 0); Y = np.array([x[..., :3] for x in X])
    Tm, Ym = T.mean(0), Y.mean(0); den = ((T - Tm) ** 2).sum()
    s = np.clip(((Y - Ym) * (T - Tm)[:, None, None, :]).sum((0, 3)) / den, 0, A); s = np.where(s < .03, 0, s); b = np.clip(Ym - s[..., None] * Tm, 0, 1); s2 = np.zeros_like(s)
    if det:   # detalhe: dourado (ou metal) que era fixo vira a segunda cor
        c = Ym / np.maximum(A, 1e-6)[..., None]; D = hx(det); mx, mn = c.max(-1), c.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-6)
        if faixa == 'ouro': h = (c[..., 1] - c[..., 2]) / np.maximum(mx - mn, 1e-6); sel = (sat > .35) & (c[..., 0] >= c[..., 1]) & (h > .45) & (h < .9) & (mx > .22)
        else: sel = (sat < .28) & (mx > .3) & (c[..., 2] >= c[..., 0] - .02)
        sel &= (s < .12) & (A > .02); u = np.where(sel, unir(c, D) * A, 0); s2 = u; b = np.where(sel[..., None], np.clip(Ym - u[..., None] * D, 0, 1), b); s = np.where(sel, 0, s)
    err = max(np.abs(np.clip(s[..., None] * t + (s2[..., None] * hx(det) if det else 0) + b, 0, 1) - y).mean(-1)[A > .5].mean() * 255 for t, y in zip(T, Y))
    print(f'{nome:26s} erro médio {err:4.1f}/255'); gravar(nome, s, s2, b, A); return X[0]

CAB = dict(nanquim='#2a2236', castanho='#6a3f28', cobre='#b5532c', prata='#d8dde4', azul='#3d5fa0', musgo='#3f6a4a')
def cor(f, y=None):   # a cor chapada de verdade é a mais comum da imagem
    a = np.asarray(Image.open(f'{org}/{f}.webp').convert('RGBA')); m = a[a[..., 3] > 250][:, :3]; m = m[m.max(1) - 0 > 48] if (m.max(1) > 48).sum() > 800 else m
    q, n = np.unique(m // 6, axis=0, return_counts=True); k = q[n.argmax()]; return '#%02x%02x%02x' % tuple(np.median(m[(m // 6 == k).all(1)], 0).astype(int))
for c in ['curto', 'espetado', 'longo', 'rabo', 'chanel', 'cacheado']:
    ref = {k: cor(f'cabelo-frente-longo-{k}') for k in CAB}
    for lado, n in (('frente', 'frente'), ('tras', 'tras')):
        if lado == 'tras' and c in ('curto', 'espetado'): continue
        variantes(f'{n}-{c}', [(f'cabelo-{lado}-{c}-{k}', ref[k]) for k in CAB])
variantes('pele', [(f'pele-{k}', cor(f'pele-{k}')) for k in ('clara', 'dourada', 'morena', 'castanha', 'escura')])
for r, det, fx in (('manto', '#e0a844', 'ouro'), ('armadura', '#8a92a2', 'metal'), ('quimono', None, None)): variantes(f'roupa-{r}', [(f'roupa-{r}-{i}', cor(f'roupa-{r}-{i}')) for i in range(1, 5)], det, fx)
variantes('chapeu-kage', [(f'chapeu-{k}', cor(f'chapeu-{k}')) for k in ('vermelho', 'azul', 'verde', 'ocre', 'turquesa')], '#e0a844', 'ouro')
IR = dict(castanho='#7a4a2a', ambar='#d98a1e', azul='#2f8fc8', verde='#4f8a4a', violeta='#8a5ac0')
for o in ('firme', 'calmo', 'vivo'):
    # sobrancelhas: as duas manchas de cima viram peça própria
    a = ab(f'{org}/olhos-{o}-azul.webp')[..., 3] > .12; seen = np.zeros_like(a, int); n = 0; comp = []
    for y, x in zip(*np.nonzero(a)):
        if seen[y, x]: continue
        n += 1; q = deque([(y, x)]); seen[y, x] = n; pts = []
        while q:
            j, i = q.popleft(); pts.append((j, i))
            for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
                v, u = j + dj, i + di
                if 0 <= v < 480 and 0 <= u < 480 and a[v, u] and not seen[v, u]: seen[v, u] = n; q.append((v, u))
        comp.append((np.mean([p[0] for p in pts]), len(pts), n))
    sob = [k for y, t, k in comp if y < 259 and t > 120]; print(o, 'sobrancelhas', len(sob), [(round(y), t) for y, t, _ in comp if t > 40])
    m = np.isin(seen, sob); A = pre(ab(f'{org}/olhos-{o}-azul.webp'))[..., 3] * m; gravar(f'sobr-{o}', A, A * 0, np.zeros(A.shape + (3,)), A)
    X = {k: pre(ab(f'{org}/olhos-{o}-{k}.webp')) * (~m)[..., None] for k in IR}; T = np.array([hx(cor_) for cor_ in IR.values()]); Y = np.array([X[k][..., :3] for k in IR]); Al = np.mean([X[k][..., 3] for k in IR], 0)
    zona = np.zeros_like(Al, bool); zona[266:293, 198:228] = True; zona[266:293, 264:291] = True
    # a cor chapada da íris, medida na própria imagem
    v = Y.std(0).sum(-1) * zona; pt = v > v.max() * .8; T = np.array([np.median(y[pt], 0) for y in Y]); Tm = T.mean(0); s = np.clip(((Y - Y.mean(0)) * (T - Tm)[:, None, None, :]).sum((0, 3)) / ((T - Tm) ** 2).sum(), 0, Al) * zona; s = np.where(s < .04, 0, s)
    gravar(f'olhos-{o}', s, s * 0, np.clip(Y.mean(0) - s[..., None] * Tm, 0, 1), Al)
for b in ('serio', 'meio-sorriso', 'sorriso', 'grito'): x = pre(ab(f'{org}/boca-{b}.webp')); z = x[..., 3] * 0; gravar(f'boca-{b}', z, z, x[..., :3], x[..., 3])
for f in sorted({f[:-6] for f in os.listdir(vet)}):
    p0, pa, pb = (pre(ab(f'{vet}/{f}.{k}.png')) for k in '0ab'); gravar(f, (pa - p0)[..., :3].mean(-1), (pb - p0)[..., :3].mean(-1), p0[..., :3], p0[..., 3])
print(len(guia), 'peças', sum(os.path.getsize(f'{out}/{x}') for x in os.listdir(out)) // 1024, 'KB')
json.dump(guia, open(lista, 'w'), separators=(',', ':'), sort_keys=True)
