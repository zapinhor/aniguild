# Olhos cosméticos do passe: imagens enviadas pelo dono do jogo, cada olho separado em um círculo com fundo transparente (240x240).
# Uso: python3 -I olhos.py <pasta com as imagens: folha, rinnegan, ... (qualquer extensão)> <saída>
import sys,glob,os
from PIL import Image,ImageDraw,ImageFilter
E,S=sys.argv[1:3]; T=240; os.makedirs(S,exist_ok=True)
def abre(n): return Image.open(glob.glob(f'{E}/{n}.*')[0]).convert('RGBA')
def mascara(k=4): m=Image.new('L',(T*k,T*k)); ImageDraw.Draw(m).ellipse((k,k,T*k-k,T*k-k),fill=255); return m.resize((T,T),Image.LANCZOS)
M=mascara()
def grava(im,n): im=im.convert('RGBA'); im.putalpha(M); im.save(f'{S}/{n}.webp',quality=90,method=6)
# a folha tem 18 olhos pequenos em duas cores: cresce, separa vermelho e preto e reduz, para o contorno ficar nítido
FOLHA=[('tomoe1',56,0,58),('tomoe2',132,0,58),('tomoe3',208,0,58),
 ('itachi',21,56,68),('sasuke',94,57,68),('madara',167,56,69),('izuna',240,55,70),
 ('kamui',16,128,69),('shisui',96,128,69),('coroa',178,128,69),('espiral',251,128,69),
 ('petala',19,208,68),('trevo',95,207,70),('trindade',171,206,72),('turbina',248,206,73),
 ('eterno_sasuke',0,291,68),('lamina',137,291,68),('eterno_madara',270,289,72)]
f=abre('folha')
for n,x,y,l in FOLHA:
    q=f.crop((x,y,x+l,y+l)).convert('RGB').resize((T*8,T*8),Image.BICUBIC).filter(ImageFilter.GaussianBlur(9))
    k=q.split()[0].point(lambda v:255 if v>128 else 0).resize((T,T),Image.LANCZOS)
    im=Image.new('RGB',(T,T),(14,8,10)); v=Image.new('RGB',(T,T)); p=v.load()
    for j in range(T):
        for i in range(T): d=((i-T/2)**2+(j-T/2)**2)**.5/(T/2); c=max(0,1-abs(d-.55)*1.25); p[i,j]=(round(178+68*c),round(8+14*c),round(12+14*c))
    im.paste(v,(0,0),k); ImageDraw.Draw(im).ellipse((2,2,T-3,T-3),outline=(14,8,10),width=7); grava(im,n)
# as outras vêm uma por imagem: (nome, caixa do círculo)
for n,b in dict(rinnegan=None,rinnetomoe=None,dezcaudas=None,byakugan=None,estrela=None,brasa=(213,213,1067,1067),fenda=(213,213,1067,1067),cruz=(30,40,830,840),serpente=(606,135,1394,924)).items():
    im=abre(n); b=b or im.getbbox(); grava(im.crop(b).resize((T,T),Image.LANCZOS),n)
# olho do sapo: a imagem enviada tinha marca d'água de banco de imagens, então este foi redesenhado do zero
k=4; im=Image.new('RGBA',(T*k,T*k)); d=ImageDraw.Draw(im); R=T*k
for i in range(60): t=i/59; r=R/2*(1-t); d.ellipse((R/2-r,R/2-r,R/2+r,R/2+r),fill=(round(196+50*t),round(112+76*t),round(24+34*t),255))
d.ellipse((4,4,R-5,R-5),outline=(14,10,8,255),width=30); d.rounded_rectangle((R*.2,R*.42,R*.8,R*.58),R*.08,fill=(14,10,8,255)); grava(im.resize((T,T),Image.LANCZOS),'sapo')
