from hornear import *
import zipfile,re,io,random
from PIL import Image,ImageFilter,ImageEnhance
MH='../../monteria_assets/';Z={k:zipfile.ZipFile(MH+f'mhz/{k}.zip') for k in('sys','shoes01')}
# --- base y proporciones
V=[];VT=[];FC=[];g=''
for l in open(MH+'mh/base.obj'):
    p=l.split()
    if not p: continue
    if p[0]=='v':V.append([float(x) for x in p[1:4]])
    elif p[0]=='vt':VT.append([float(x) for x in p[1:3]])
    elif p[0]=='g':g=p[1]
    elif p[0]=='f':FC.append((g,[[int(a)-1 for a in q.split('/')[:2]] for q in p[1:]]))
V=np.array(V);VT=np.array(VT)
for f,k in(('caucasian-male-old',.72),('caucasian-male-young',.28),('universal-male-old-averagemuscle-averageweight',.72),('universal-male-young-averagemuscle-averageweight',.28),('universal-male-old-averagemuscle-maxweight',.16)):
    for l in open(MH+f'mh/{f}.target'):
        p=l.split()
        if len(p)>=4 and p[0][0]!='#': V[int(p[0])]+=k*np.array([float(x) for x in p[1:4]])
sk=json.load(open(MH+'mh/default.mhskel'));wt=json.load(open(MH+'mh/default_weights.mhw'))['weights'];Jt={k:V[a].mean(0) for k,a in sk['joints'].items()};B=sk['bones']
cab=lambda b:Jt[B[b]['head']];fin=lambda b:Jt[B[b]['tail']]
# --- esqueleto reducido
HU=[('cadera',None,'spine05'),('esp1','cadera','spine04'),('esp2','esp1','spine02'),('cuello','esp2','neck01'),('cabeza','cuello','head')]
for L,M in(('I','.L'),('D','.R')):
    HU+=[('clav'+L,'esp2','clavicle'+M),('brazo'+L,'clav'+L,'upperarm01'+M),('ante'+L,'brazo'+L,'lowerarm01'+M),('giro'+L,'ante'+L,'lowerarm02'+M),('mano'+L,'giro'+L,'wrist'+M)]
    for d in range(1,6):
        for k,c in enumerate('abc'): HU.append((f'd{d}{c}{L}','mano'+L if k==0 else f'd{d}{"abc"[k-1]}{L}',f'finger{d}-{k+1}{M}'))
    HU+=[('muslo'+L,'cadera','upperleg01'+M),('pierna'+L,'muslo'+L,'lowerleg01'+M),('pie'+L,'pierna'+L,'foot'+M),('punta'+L,'pie'+L,'toe1-1'+M)]
P0={h[0]:cab(h[2]) for h in HU}
def a_hueso(b):
    if b in('root','spine05') or b.startswith('pelvis'): return 'cadera'
    if b in('spine04','spine03'): return 'esp1'
    if b.startswith(('spine','breast')): return 'esp2'
    if b.startswith('neck'): return 'cuello'
    L={'L':'I','R':'D'}.get(b[-1],'') if b[-2:-1]=='.' else ''
    for p,q in(('clavicle','clav'),('shoulder','clav'),('upperarm','brazo'),('lowerarm01','ante'),('lowerarm02','giro'),('wrist','mano'),('metacarpal','mano'),('upperleg','muslo'),('lowerleg','pierna'),('foot','pie'),('toe','punta')):
        if b.startswith(p): return q+L
    m=re.match(r'finger(\d)-(\d)',b)
    if m: return f'd{m[1]}{"abc"[int(m[2])-1]}{L}'
    return 'cabeza'
id={h[0]:i for i,h in enumerate(HU)};WB=np.zeros((len(V),len(HU)))
for b,l in wt.items():
    for i,w in l: WB[i,id[a_hueso(b)]]+=w
WB/=np.maximum(WB.sum(1,keepdims=True),1e-9)
# --- prendas ajustadas al cuerpo
def prenda(z,ruta):
    t=Z[z].read([n for n in Z[z].namelist() if ruta in n and n.endswith('.mhclo')][0]).decode('utf8','replace');o=Z[z].read([n for n in Z[z].namelist() if ruta in n and n.endswith('.obj')][0]).decode()
    s=[0,0,0]
    for i,k in enumerate('xyz'): m=re.search(rf'{k}_scale (\d+) (\d+) ([\d.]+)',t);s[i]=abs(V[int(m[1])][i]-V[int(m[2])][i])/float(m[3])
    b=t[t.index('verts 0'):].split('\n')[1:];X=[];W=[]
    for l in b:
        p=l.split()
        if len(p)==1 and p[0].isdigit(): i=int(p[0]);X.append(V[i]);W.append(WB[i]);continue
        if len(p)!=9: break
        i=[int(a) for a in p[:3]];w=np.array([float(a) for a in p[3:6]]);d=np.array([float(a) for a in p[6:]])*s;X.append((V[i]*w[:,None]).sum(0)+d);W.append((WB[i]*w[:,None]).sum(0))
    borra=set();m=re.search(r'delete_verts([\s\S]*?)(?:\n[a-z#]|$)',t)
    if m:
        q=m[1].split();i=0
        while i<len(q):
            if i+2<len(q) and q[i+1]=='-': borra.update(range(int(q[i]),int(q[i+2])+1));i+=3
            else: borra.add(int(q[i]));i+=1
    vt=[];fs=[]
    for l in o.split('\n'):
        p=l.split()
        if not p: continue
        if p[0]=='vt':vt.append([float(a) for a in p[1:3]])
        elif p[0]=='f':fs.append([[int(a)-1 for a in q.split('/')[:2]] for q in p[1:]])
    return np.array(X),np.array(W),np.array(vt),fs,borra
def malla_uv(X,W,vt,fs):
    """desdobla por uv; normales suaves sobre la malla original"""
    Tq=[];mp={};O=[]
    for f in fs:
        r=[]
        for a,b in f:
            if (a,b) not in mp: mp[(a,b)]=len(O);O.append((a,b))
            r.append(mp[(a,b)])
        for i in range(1,len(r)-1): Tq.append([r[0],r[i],r[i+1]])
    O=np.array(O);Tq=np.array(Tq);N=normales(X,np.array([[O[a][0] for a in t] for t in Tq]));return X[O[:,0]],N[O[:,0]],Tq,W[O[:,0]],vt[O[:,1]]
tr=prenda('sys','male_casualsuit05/');bo=prenda('shoes01','toigo_ankle_boots_male/');borra=tr[4]|bo[4]
SU=bo[0][:,1].min();alt=V[[a for g,f in FC if g=='body' for a,_ in f],1].max()-SU;E=1.74/alt;fx=lambda X:(X-np.array([0,SU,0]))*E
fs=[f for g,f in FC if g=='body' and not any(a in borra for a,_ in f)]
piel=malla_uv(fx(V),WB,VT,fs);ropa=malla_uv(fx(tr[0]),tr[1],tr[2],tr[3]);bota=malla_uv(fx(bo[0]),bo[1],bo[2],bo[3]);J={k:fx(p) for k,p in P0.items()}
def simp(m,n):
    X,N,T_,W,UV=m
    if len(T_)<=n: return m
    np.concatenate([N*.4,UV*3],1).astype('f4').tofile('s_n.bin');X.astype('f4').tofile('s_v.bin');T_.astype('u4').tofile('s_i.bin')
    js="import {MeshoptSimplifier as S} from '../node_modules/meshoptimizer/index.js';import fs from 'fs';await S.ready;const rd=(f,T)=>{const b=fs.readFileSync(f);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};const [r,e]=S.simplifyWithAttributes(rd('s_i.bin',Uint32Array),rd('s_v.bin',Float32Array),3,rd('s_n.bin',Float32Array),5,[1,1,1,1,1],null,%d,.05,[]);console.log(r.length/3,e);fs.writeFileSync('s_o.bin',Buffer.from(r.buffer,r.byteOffset,r.byteLength));"%(n*3)
    open('simpl5.mjs','w').write(js);print(subprocess.run(['node','simpl5.mjs'],capture_output=True,text=True).stdout);I=np.fromfile('s_o.bin','u4').reshape(-1,3);u,i=np.unique(I,return_inverse=True);return X[u],N[u],i.reshape(-1,3),W[u],UV[u]
print('piel',len(piel[2]),'ropa',len(ropa[2]),'bota',len(bota[2]));ropa=simp(ropa,5200);bota=simp(bota,1500);piel=simp(piel,8200)
# --- gorra campera hecha a medida de la cabeza
X=piel[0];hc=J['cabeza'];top=X[:,1].max();cy=top-.082;ban=X[(np.abs(X[:,1]-cy)<.012)];c=np.array([0,0,(ban[:,2].max()+ban[:,2].min())/2]);A=36;R=[]
for k in range(A):
    a=2*np.pi*k/A;d=np.array([np.sin(a),np.cos(a)]);q=(ban[:,[0,2]]-c[[0,2]]);s=q@d;R.append(s.max()+.004)
R=np.array(R);R=(R+np.roll(R,1)+np.roll(R,-1))/3
def anillo(y,k,dz=0,inc=0): return [[np.sin(2*np.pi*i/A)*R[i]*k,y+inc*np.cos(2*np.pi*i/A),c[2]+dz+np.cos(2*np.pi*i/A)*R[i]*k] for i in range(A)]
an=[anillo(cy-.012,.99,0,.008),anillo(cy+.010,1.02,0,.006),anillo(cy+.024,1.13,.010,-.006),anillo(cy+.040,1.15,.014,-.014),anillo(cy+.056,1.03,.010,-.018),anillo(cy+.067,.74,.004,-.012),anillo(cy+.073,.36,0,-.004),anillo(cy+.074,.02)]
P=np.array([p for r in an for p in r]);T=[]
for i in range(len(an)-1):
    for k in range(A): a=i*A+k;b=i*A+(k+1)%A;T+=[[a,b,a+A],[b,b+A,a+A]]
UVg=np.array([[3.5*np.arctan2(p[0],p[2]-c[2])/np.pi,p[1]*16+np.hypot(p[0],p[2]-c[2])*10] for p in P]);n0=len(P);vs=[]
for j,(ex,dy) in enumerate(((0,0),(.030,-.007),(.052,-.019),(.050,-.023),(.0,-.006))):
    for k in range(-8,9): a=k/8*1.05;i=a/(2*np.pi)*A;r=np.interp(i%A,range(A+1),list(R)+[R[0]])*1.02;w=np.cos(k/8*np.pi/2)**.5;vs.append([np.sin(a)*(r+ex*w),cy+.004+dy*w,c[2]+np.cos(a)*(r+ex*w)])
for j in range(4):
    for k in range(16): a=n0+j*17+k;T+=[[a,a+17,a+1],[a+1,a+17,a+18]]
P=np.concatenate([P,np.array(vs)]);UVg=np.concatenate([UVg,np.array([[v[0]*22,v[2]*22] for v in vs])]);T=np.array(T);N=normales(P,T);W=np.zeros((len(P),len(HU)));W[:,id['cabeza']]=1;gorra=(P,N,T,W,UVg)
# fuera el pelo/craneo bajo la gorra
kp=~((X[:,1]>cy+.016));tk=kp[piel[2]].any(1);T_=piel[2][tk];u,i=np.unique(T_,return_inverse=True);piel=(X[u],piel[1][u],i.reshape(-1,3),piel[3][u],piel[4][u])
# tinte: pelo canoso en sienes y nuca, barba de dias
X,N=piel[0],piel[1];col=np.ones((len(X),3));pel=paso(X[:,1],cy-.060,cy-.030)*np.clip(1-paso(X[:,2],c[2]+.022,c[2]+.050),0,1)*(X[:,1]>J['cabeza'][1]);pel=np.maximum(pel,paso(X[:,1],cy-.10,cy-.085)*(X[:,2]<c[2]-.045)*(X[:,1]>J['cuello'][1]));col=col*(1-pel[:,None]*.78)+np.array([.10,.09,.085])*pel[:,None]*.6
# ojos
oj=[];
for g_,s in(('helper-l-eye',1),('helper-r-eye',-1)):
    ids=sorted({a for g2,f in FC if g2==g_ for a,_ in f});q=fx(V)[ids];ce=q.mean(0);r=(q.max(0)-q.min(0)).max()/2;oj.append((ce,r))
PO=[];NO=[];TO=[];CO=[];b=0
for ce,r in oj:
    p,n,t=esfera(ce,r,14,12);d=n@np.array([0,0,1.]);PO.append(p);NO.append(n);TO.append(t+b);b+=len(p);cc=np.where(d[:,None]>.955,np.array([.004,.004,.004]),np.where(d[:,None]>.86,np.array([.06,.030,.013]),np.array([.50,.45,.41])));CO.append(cc)
PO=np.concatenate(PO);WO=np.zeros((len(PO),len(HU)));WO[:,id['cabeza']]=1;ojos=(PO,np.concatenate(NO),np.concatenate(TO),WO,np.zeros((len(PO),2)))
# --- texturas
def img(z,n): return Image.open(io.BytesIO(Z[z].read(n)))
d=img('sys','clothes/male_casualsuit05/male_casualsuit05_diffuse.png').convert('RGB').resize((1024,1024),Image.LANCZOS);a=np.asarray(d).astype(float);h=(a[...,2]-a[...,0]);m=np.clip((h-6)/18,0,1)[...,None];lum=a.mean(2,keepdims=True);pana=np.array([96,74,50])/110.;a=a*(1-m)+np.clip(lum*pana*.72,0,255)*m
d=Image.fromarray(a.clip(0,255).astype('u1'));nm=img('sys','clothes/male_casualsuit05/male_casualsuit05_normal.png').convert('RGB').resize((1024,1024),Image.LANCZOS)
pi=Image.blend(Image.open(MH+'mh/piel_m.png').convert('RGB').resize((1024,1024),Image.LANCZOS),Image.open(MH+'mh/piel_v.png').convert('RGB').resize((1024,1024),Image.LANCZOS),.55);pi=Image.fromarray((np.asarray(pi).astype(float)*[.92,.84,.78]).clip(0,255).astype('u1'));bt=img('shoes01','clothes/toigo_ankle_boots_male/BootsAnkleM.png').convert('RGB').resize((512,512),Image.LANCZOS)
random.seed(4);tw=np.zeros((128,128,3));rng=np.random.default_rng(5);yy,xx=np.mgrid[0:128,0:128];esp=((xx+np.where((yy//16)%2==0,yy,-yy))%8<4);tw[:]=np.where(esp[...,None],[92,82,62],[66,60,46]);tw+=rng.normal(0,9,(128,128,1))+rng.normal(0,4,(128,128,3));tw=Image.fromarray(tw.clip(0,255).astype('u1'))
def jpg(i,q): b=io.BytesIO();i.save(b,'JPEG',quality=q,optimize=True);return b.getvalue()
IM=[jpg(pi,84),jpg(d,84),jpg(nm,82),jpg(bt,82),jpg(tw,85)]
# --- glb
BIN=b'';bv=[];ac=[]
def ad(a,tipo,ct,norm=False,target=None,mm=False):
    global BIN
    BIN+=b'\0'*(-len(BIN)%4);b=a.tobytes();v={'buffer':0,'byteOffset':len(BIN),'byteLength':len(b)}
    if target:v['target']=target
    bv.append(v);BIN+=b;c_={'bufferView':len(bv)-1,'componentType':ct,'count':len(a) if a.ndim>1 else a.size,'type':tipo}
    if norm:c_['normalized']=True
    if mm:c_['min']=[float(x) for x in a.min(0)];c_['max']=[float(x) for x in a.max(0)]
    ac.append(c_);return len(ac)-1
pr=[]
for k,(m,c_) in enumerate(((piel,col),(ropa,None),(bota,None),(gorra,None),(ojos,np.concatenate(CO)))):
    X,N,T,W,UV=m;j,w=cuatro(W);n4=np.zeros((len(N),4),'i1');n4[:,:3]=np.round(np.clip(N,-1,1)*127);uv=UV.copy();uv[:,1]=1-uv[:,1];at={'POSITION':ad(X.astype('f4'),'VEC3',5126,target=34962,mm=True)};q=ad(n4,'VEC3',5120,True,34962);bv[ac[q]['bufferView']]['byteStride']=4
    at.update(NORMAL=q,TEXCOORD_0=ad(uv.astype('f4'),'VEC2',5126,target=34962),JOINTS_0=ad(j,'VEC4',5121,target=34962),WEIGHTS_0=ad(w,'VEC4',5121,True,34962))
    if c_ is not None: at['COLOR_0']=ad(np.concatenate([np.round(np.clip(c_,0,1)*255),np.full((len(c_),1),255)],1).astype('u1'),'VEC4',5121,True,34962)
    pr.append({'attributes':at,'indices':ad(T.astype('u2').ravel(),'SCALAR',5123,target=34963),'material':k})
ib=np.tile(np.eye(4,dtype='f4'),(len(HU),1,1))
for i,h_ in enumerate(HU): ib[i,3,:3]=-J[h_[0]]
im=ad(ib.reshape(-1,16),'MAT4',5126);nd=[]
for h_ in HU: p=J[h_[0]]-(J[h_[1]] if h_[1] else 0);nd.append({'name':h_[0],'translation':[round(float(x),5) for x in p]})
for i,h_ in enumerate(HU):
    if h_[1]: nd[id[h_[1]]].setdefault('children',[]).append(i)
nd.append({'name':'persona','mesh':0,'skin':0});imgs=[]
for b_ in IM: BIN+=b'\0'*(-len(BIN)%4);bv.append({'buffer':0,'byteOffset':len(BIN),'byteLength':len(b_)});BIN+=b_;imgs.append({'bufferView':len(bv)-1,'mimeType':'image/jpeg'})
mt=lambda n,t,r,nm=None:{'name':n,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':r,**({'baseColorTexture':{'index':t}} if t is not None else {})},**({'normalTexture':{'index':nm,'scale':.9}} if nm else {})}
r4=lambda p:[round(float(x),4) for x in p];ex={'dedos':{f'{d_}{L}':r4(fx(fin(f'finger{d_}-3{M}'))) for d_ in range(1,6) for L,M in(('I','.L'),('D','.R'))},'puntera':{L:r4(fx(fin('toe1-2'+M))) for L,M in(('I','.L'),('D','.R'))},'coronilla':float(top)}
g={'asset':{'version':'2.0','generator':'Taller de juegos (MakeHuman CC0)'},'scene':0,'scenes':[{'nodes':[0,len(nd)-1]}],'nodes':nd,'meshes':[{'primitives':pr}],'materials':[mt('piel',0,.62),mt('ropa',1,.88,2),mt('bota',3,.7),mt('gorra',4,.95),mt('ojos',None,.12)],'textures':[{'source':i,'sampler':0} for i in range(5)],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}],'images':imgs,'skins':[{'joints':list(range(len(HU))),'inverseBindMatrices':im,'skeleton':0}],'accessors':ac,'bufferViews':bv,'buffers':[{'byteLength':len(BIN)+(-len(BIN)%4)}],'extras':ex}
g['materials'][3]['doubleSided']=True;g['materials'][1]['doubleSided']=True;BIN+=b'\0'*(-len(BIN)%4);j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);import os;R=os.path.join(os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')),'galguero.glb')
open(R,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(BIN))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(BIN),b'BIN\0')+BIN);print(28+len(j)+len(BIN),'bytes',[len(p[2]) for p in(piel,ropa,bota,gorra,ojos)])
json.dump({'J':{k:r4(p) for k,p in J.items()},'padre':{h_[0]:h_[1] for h_ in HU},'orden':[h_[0] for h_ in HU]},open('persona_esq.json','w'),separators=(',',':'));print({k:r4(J[k]) for k in('cadera','esp1','esp2','cuello','cabeza','clavI','brazoI','anteI','giroI','manoI','d2aI','d2bI','d1aI','musloI','piernaI','pieI','puntaI')},ex['dedos']['2I'],ex['dedos']['1I'])
