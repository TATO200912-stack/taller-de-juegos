"""Materiales de ambientCG (CC0) a webp ligeros: color, normal y AO+rugosidad. Uso: python materiales.py <carpeta temporal> <salida>"""
import sys,io,os,zipfile,urllib.request,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
T,S=sys.argv[1:3]
# nombre: (id, tamaño, gris para teñir)
M={'losa':('PavingStones070',1024,0),'granito':('Granite002B',512,1),'arcilla':('Concrete044D',512,1),'barro':('Clay009',512,1),'piedra':('Travertine009',512,1),'esmalte':('GlazedTerracotta003',512,1),'arena':('Ground080',512,0),'mortero':('Concrete042A',512,0),'liso':('Concrete034',512,0),'tierra':('Ground103',1024,0),'hierba':('Grass004',1024,0),'cal':('Plaster003',1024,1),'madera':('WoodFloor040',512,1),'puerta':('Planks037A',512,1),'teja':('RoofingTiles014B',1024,0),'grava':('Gravel041',512,0),'corteza':('Bark012',512,0),'sillar':('PavingStones153',1024,0),'adobe':('PaintedPlaster016',1024,0)}
def b(k):
    i,t,g=M[k];f=f'{T}/{i}.zip'
    if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(urllib.request.Request(f'https://ambientcg.com/get?file={i}_1K-JPG.zip',headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read())
    z=zipfile.ZipFile(f);n={q.split('_')[-1].split('.')[0]:q for q in z.namelist() if q.endswith('.jpg')};L=lambda q,m:Image.open(io.BytesIO(z.read(n[q]))).convert(m).resize((t,t),Image.LANCZOS)
    c=L('Color','RGB')
    if g: a=np.asarray(c.convert('L')).astype(float);a=np.clip(206+(a-a.mean())*(34/max(8,a.std()) if a.std()>34 else 1),0,255).astype('u1');c=Image.fromarray(a).convert('RGB')
    c.save(f'{S}/{k}_c.webp',quality=82,method=5);L('NormalGL','RGB').save(f'{S}/{k}_n.webp',quality=86,method=5);r=L('Roughness','L');ao=L('AmbientOcclusion','L') if 'AmbientOcclusion' in n else Image.new('L',(t,t),255);Image.merge('RGB',(ao,r,Image.new('L',(t,t),0))).save(f'{S}/{k}_r.webp',quality=78,method=5);return k,list(n)
for r in ThreadPoolExecutor(6).map(b,M): print(*r)
