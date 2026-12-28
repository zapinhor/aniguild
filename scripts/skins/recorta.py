# Skins do passe: outras fotos oficiais dos personagens, da enciclopédia do anime (naruto.fandom.com), cortadas em quadrado.
# Uso: python3 -I recorta.py <imgs.json com nome -> [endereço, largura, altura]> <pasta de fotos baixadas> <saída> ; a lista fica em lista.txt (código|personagem|arquivo|nome|1 comum, 2 especial|centro x|centro y|tamanho)
import json,sys,os,io,re,urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
A=os.path.dirname(os.path.abspath(__file__)); N={}
for d in json.load(open(sys.argv[1])).values():
    for k,v in d.items(): N[re.sub(r'\.[A-Za-z]+$','',k)]=v
os.makedirs(sys.argv[2],exist_ok=True); os.makedirs(sys.argv[3],exist_ok=True)
def faz(l):
    c,ch,w,n,t,x,y,s=l.split('|'); v=N[w]; f=f'{sys.argv[2]}/{c}.png'
    if not os.path.exists(f):
        u=v[0]+(f'/revision/latest/scale-to-width-down/{1100}' if v[1]>1100 else '/revision/latest'); err=None
        for _ in range(3):
            try: Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=30).read())).convert('RGBA').save(f); break
            except Exception as e: err=e
        else: return f'erro {c} {err}'
    im=Image.open(f); W,H=im.size; L=float(s)*min(W,H); cx=min(max(float(x)*W,L/2),W-L/2); cy=min(max(float(y)*H,L/2),H-L/2)
    q=im.crop((round(cx-L/2),round(cy-L/2),round(cx+L/2),round(cy+L/2))).resize((400,400),Image.LANCZOS)
    if q.split()[3].getextrema()[0]<250:   # recorte sem fundo: ganha um fundo escuro neutro
        g=Image.new('RGBA',(400,400)); px=g.load()
        for j in range(400):
            for i in range(400): k=max(0,1-((i-200)**2+(j-150)**2)**.5/330); px[i,j]=(round(30+66*k),round(26+48*k),round(40+52*k),255)
        g.alpha_composite(q); q=g
    q.convert('RGB').save(f'{sys.argv[3]}/{c}.webp',quality=80,method=6); return None if L>=200 else f'pequena {c} {round(L)}'
if __name__=='__main__':
    l=[x.strip() for x in open(A+'/lista.txt') if x.strip()]
    with ThreadPoolExecutor(10) as ex: print([r for r in ex.map(faz,l) if r], len(l))
