# Passa os PNG de pinta.mjs para WebP e monta as miniaturas. Uso, na raiz: python3 scripts/fundos/webp.py <pasta dos PNG> <cena...>
import sys, os
from PIL import Image
pasta, cenas = sys.argv[1], sys.argv[2:]
# miniaturas que se mexem: cada grupo de camadas vira uma imagem pequena (mini0, mini1...), da mais longe para a mais perto
PARTES = {'ilusao': [['ceu', 'lua', 'anel'], ['iris'], ['longe', 'lago', 'pedras', 'nuvens']], 'akatsuki': [['ceu', 'nuvens1', 'torres'], ['nuvens2'], ['nevoa', 'capas', 'monte']]}
SO_MINI = {'ilusao'}   # cenas que já têm as camadas grandes prontas
for k in cenas:
    fora = f'public/arte/fundos/{k}'; os.makedirs(fora, exist_ok=True); abre = lambda n: Image.open(f'{pasta}/{k}/{n}.png').convert('RGBA')
    def junta(ns, z):
        b = abre(ns[0])
        for n in ns[1:]: b = Image.alpha_composite(b, abre(n))
        return b.resize(z, Image.LANCZOS)
    if k not in SO_MINI:
        for n in sum(PARTES[k], []): (lambda i: i if n != 'ceu' else i.convert('RGB'))(abre(n).resize((1280, 560), Image.LANCZOS)).save(f'{fora}/{n}.webp', quality=84, alpha_quality=90, method=6)
        junta(sum(PARTES[k], []), (480, 210)).convert('RGB').save(f'{fora}/mini.webp', quality=74, method=6)
    for i, ns in enumerate(PARTES[k]): (lambda m: m if i else m.convert('RGB'))(junta(ns, (480, 210))).save(f'{fora}/mini{i}.webp', quality=80, method=6)
