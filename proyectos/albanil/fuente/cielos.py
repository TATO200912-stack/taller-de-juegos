"""Cielos de Poly Haven (CC0): foto del cielo en webp, luz ambiente en binario pequeño y dirección del sol. Uso: python cielos.py <temporal> <salida>"""
import sys,os,json,urllib.request,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
T,S=sys.argv[1:3];C={'manana':'autumn_field_puresky','dia':'kloofendal_48d_partly_cloudy_puresky','tarde':'belfast_sunset_puresky'}
g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'taller-de-juegos'}),timeout=60).read()
def lee(f):
    b=open(f,'rb').read();i=b.index(b'\n\n')+2;j=b.index(b'\n',i);_,h,_,w=b[i:j].split();h=int(h);w=int(w);d=np.frombuffer(b,'u1',offset=j+1);O=np.zeros((h,w,4),'u1');p=0;d=d.tobytes()
    for y in range(h):
        p+=4
        for c in range(4):
            x=0;r=bytearray()
            while x<w:
                n=d[p];p+=1
                if n>128: n-=128;r+=d[p:p+1]*n;p+=1
                else: r+=d[p:p+n];p+=n
                x+=n
            O[y,:,c]=np.frombuffer(bytes(r),'u1')
    return O[...,:3].astype('f4')*np.exp2(O[...,3:].astype('f4')-136)
def haz(k):
    f=f'{T}/{C[k]}.hdr'
    if not os.path.exists(f): open(f,'wb').write(g(json.loads(g('https://api.polyhaven.com/files/'+C[k]))['hdri']['4k']['hdr']['url']))
    H=lee(f);h,w,_=H.shape;L=H@np.array([.21,.72,.07],'f4');a=L[:h//2].reshape(h//2//8,8,w//8,8).mean((1,3));y,x=np.unravel_index(a.argmax(),a.shape);th=(y*8+4)/h*np.pi;ph=(x*8+4)/w*2*np.pi;a_=ph-np.pi;so=[float(np.sin(th)*np.cos(a_)),float(np.cos(th)),float(np.sin(th)*np.sin(a_))]  # mismo convenio que three
    m=np.median(L[int(h*.1):int(h*.48)]);E=.42/m;up=H[:int(h*.53)]*E;s=1-np.exp(-up*1.15);s=np.where(s<=.0031308,s*12.92,1.055*np.power(np.maximum(s,1e-6),1/2.4)-.055);Image.fromarray((s*255).clip(0,255).astype('u1')).save(f'{S}/cielo_{k}.webp',quality=80,method=5)
    e=H.reshape(128,h//128,256,w//256,3).mean((1,3))*E;e=np.minimum(e,6);lu=(e@np.array([.21,.72,.07]))[...,None];e=lu+(e-lu)*.55;hz=e[60:63].mean((0,1));e[65:]=hz*np.array([.42,.38,.31]);np.concatenate([e,np.ones((128,256,1))],2).astype('f2').tofile(f'{S}/luz_{k}.bin')
    return k,{'sol':[round(v,4) for v in so],'niebla':[round(float(v),4) for v in hz],'alto':round(up.shape[0]/h,4),'altura':round(float(np.degrees(np.arcsin(so[1]))),1)}
R=dict(ThreadPoolExecutor(3).map(haz,C));json.dump(R,open(S+'/cielos.json','w'));print(R)
