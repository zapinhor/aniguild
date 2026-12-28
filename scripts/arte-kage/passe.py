# Grava só peças vetoriais novas, sem precisar das originais: python3 passe.py <pasta de pecas.mjs> <public/arte/kage> <lib/kage-pecas.json>
import sys, os, json
import numpy as np
from PIL import Image
vet, out, lista = sys.argv[1:4]
ab = lambda p: np.asarray(Image.open(p).convert('RGBA')).astype(float) / 255
pre = lambda a: np.concatenate([a[..., :3] * a[..., 3:], a[..., 3:]], -1)
guia = json.load(open(lista))
def gravar(nome, s1, s2, b, A):   # igual ao de separar.py
    s1 = np.clip(s1, 0, A); s2 = np.clip(s2, 0, A - s1); o = np.clip(A - s1 - s2, 0, 1); m2 = s2 / np.maximum(1 - o, 1e-6); m1 = s1 / np.maximum((1 - o) * (1 - m2), 1e-6)
    K = np.clip(b / np.maximum(o, 1e-6)[..., None], 0, 1) * (o[..., None] > .004)
    def web(rgb, a, ext):
        a = np.where(a < .008, 0, np.clip(a, 0, 1))
        if a.max() == 0: return False
        Image.fromarray((np.dstack([rgb, a]) * 255).round().astype('uint8'), 'RGBA').save(f'{out}/{nome}{ext}.webp', quality=88, alpha_quality=96, method=6); return True
    z = np.zeros(A.shape + (3,)); guia[nome] = ('a' if web(z, m1, '.a') else '') + ('b' if web(z, m2, '.b') else '') + ('o' if web(K, o, '') else '')
for f in sorted({f[:-6] for f in os.listdir(vet)}):
    p0, pa, pb = (pre(ab(f'{vet}/{f}.{k}.png')) for k in '0ab'); gravar(f, (pa - p0)[..., :3].mean(-1), (pb - p0)[..., :3].mean(-1), p0[..., :3], p0[..., 3]); print(f, guia[f])
json.dump(guia, open(lista, 'w'), separators=(',', ':'), sort_keys=True)
