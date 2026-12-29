"""Vecinos y brazos del juego a partir de MakeHuman (CC0). Uso: python personas.py <carpeta con sys.zip y mh/> <salida> [nombres]"""
import sys,os,re,io,json,struct,zipfile,subprocess,numpy as np
from PIL import Image
MH,SAL=sys.argv[1],sys.argv[2];Z=zipfile.ZipFile(MH+'/sys.zip');NZ=Z.namelist();TMP=MH+'/tmp_%d'%os.getpid();os.makedirs(TMP,exist_ok=True)
HOPT=os.environ.get('MESHOPT')
V0=[];VT=[];FC=[];g=''
for l in open(MH+'/mh/base.obj'):
    p=l.split()
    if not p: continue
    if p[0]=='v':V0.append([float(x) for x in p[1:4]])
    elif p[0]=='vt':VT.append([float(x) for x in p[1:3]])
    elif p[0]=='g':g=p[1]
    elif p[0]=='f':FC.append((g,[[int(a)-1 for a in q.split('/')[:2]] for q in p[1:]]))
V0=np.array(V0);VT=np.array(VT);sk=json.load(open(MH+'/mh/default.mhskel'));wt=json.load(open(MH+'/mh/default_weights.mhw'))['weights'];B=sk['bones'];tg={}
def objetivo(f):
    if f not in tg:
        D=np.zeros_like(V0)
        for l in open(f'{MH}/mh/{f}.target'):
            p=l.split()
            if len(p)>=4 and p[0][0]!='#': D[int(p[0])]=[float(x) for x in p[1:4]]
        tg[f]=D
    return tg[f]
HU=[('cadera',None,'spine05'),('esp1','cadera','spine04'),('esp2','esp1','spine02'),('cuello','esp2','neck01'),('cabeza','cuello','head')]
for L,M in(('I','.L'),('D','.R')):
    HU+=[('clav'+L,'esp2','clavicle'+M),('brazo'+L,'clav'+L,'upperarm01'+M),('ante'+L,'brazo'+L,'lowerarm01'+M),('giro'+L,'ante'+L,'lowerarm02'+M),('mano'+L,'giro'+L,'wrist'+M)]
    for d in range(1,6):
        for k,c in enumerate('abc'): HU.append((f'd{d}{c}{L}','mano'+L if k==0 else f'd{d}{"abc"[k-1]}{L}',f'finger{d}-{k+1}{M}'))
    HU+=[('muslo'+L,'cadera','upperleg01'+M),('pierna'+L,'muslo'+L,'lowerleg01'+M),('pie'+L,'pierna'+L,'foot'+M),('punta'+L,'pie'+L,'toe1-1'+M)]
def a_hueso(b):
    if b in('root','spine05') or b.startswith('pelvis'): return 'cadera'
    if b in('spine04','spine03'): return 'esp1'
    if b.startswith(('spine','breast')): return 'esp2'
    if b.startswith('neck'): return 'cuello'
    L={'L':'I','R':'D'}.get(b[-1],'') if b[-2:-1]=='.' else ''
    for p,q in(('clavicle','clav'),('shoulder','clav'),('upperarm','brazo'),('lowerarm01','ante'),('lowerarm02','giro'),('wrist','mano'),('metacarpal','mano'),('upperleg','muslo'),('lowerleg','pierna'),('foot','pie'),('toe','punta')):
        if b.startswith(p): return q+L
    m=re.match(r'finger(\d)-(\d)',b);return f'd{m[1]}{"abc"[int(m[2])-1]}{L}' if m else 'cabeza'
ID={h[0]:i for i,h in enumerate(HU)};WB=np.zeros((len(V0),len(HU)))
for b,l in wt.items():
    for i,w in l: WB[i,ID[a_hueso(b)]]+=w
WB/=np.maximum(WB.sum(1,keepdims=True),1e-9)
def normales(V,T):
    a,b,c=V[T[:,0]],V[T[:,1]],V[T[:,2]];n=np.cross(b-a,c-a);N=np.zeros_like(V)
    for k in range(3): np.add.at(N,T[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def busca(ruta,fin): 
    r=[n for n in NZ if ruta in n and n.endswith(fin)]; assert r,(ruta,fin); return r[0]
def prenda(V,ruta):
    t=Z.read(busca(ruta,'.mhclo')).decode('utf8','replace');o=Z.read(busca(ruta,'.obj')).decode();s=[1,1,1]
    for i,k in enumerate('xyz'):
        m=re.search(rf'{k}_scale (\d+) (\d+) ([\d.]+)',t)
        if m: s[i]=abs(V[int(m[1])][i]-V[int(m[2])][i])/float(m[3])
    b=t[t.index('verts 0'):].split('\n')[1:];X=[];W=[]
    for l in b:
        p=l.split()
        if len(p)==1 and p[0].isdigit(): i=int(p[0]);X.append(V[i]);W.append(WB[i]);continue
        if len(p)!=9:
            if X: break
            continue
        i=[int(a) for a in p[:3]];w=np.array([float(a) for a in p[3:6]]);X.append((V[i]*w[:,None]).sum(0)+np.array([float(a) for a in p[6:]])*s);W.append((WB[i]*w[:,None]).sum(0))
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
def malla(X,W,vt,fs):
    mp={};O=[];T=[]
    for f in fs:
        r=[]
        for a,b in f:
            if (a,b) not in mp: mp[(a,b)]=len(O);O.append((a,b))
            r.append(mp[(a,b)])
        for i in range(1,len(r)-1): T.append([r[0],r[i],r[i+1]])
    O=np.array(O);T=np.array(T);N=normales(X,O[:,0][T]);return X[O[:,0]],N[O[:,0]],T,W[O[:,0]],vt[O[:,1]]
def simp(m,n):
    X,N,T,W,UV=m
    if len(T)<=n: return m
    f=TMP+'/';np.concatenate([N*.4,UV*3],1).astype('f4').tofile(f+'n');X.astype('f4').tofile(f+'v');T.astype('u4').tofile(f+'i')
    js="import {MeshoptSimplifier as S} from '%s';import fs from 'fs';await S.ready;const r=(f,T)=>{const b=fs.readFileSync('%s'+f);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};const [q]=S.simplifyWithAttributes(r('i',Uint32Array),r('v',Float32Array),3,r('n',Float32Array),5,[1,1,1,1,1],null,%d,.05,[]);fs.writeFileSync('%so',Buffer.from(q.buffer,q.byteOffset,q.byteLength));"%('file:///'+HOPT,f,n*3,f)
    open(f+'s.mjs','w').write(js);q=subprocess.run(['node',f+'s.mjs'],capture_output=True,text=True);assert q.returncode==0,q.stderr;I=np.fromfile(f+'o','u4').reshape(-1,3);u,i=np.unique(I,return_inverse=True);return X[u],N[u],i.reshape(-1,3),W[u],UV[u]
def cuatro(W):
    j=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,j,1);w/=w.sum(1,keepdims=True);q=np.floor(w*255+.5).astype(int);q[:,0]+=255-q.sum(1);return np.where(q>0,j,0).astype('u1'),q.astype('u1')
def web(im,q=82): b=io.BytesIO();im.save(b,'WEBP',quality=q,method=5);return b.getvalue()
def img(ruta,fin,t): return Image.open(io.BytesIO(Z.read(busca(ruta,fin)))).resize((t,t),Image.LANCZOS)
def tinte(im,c,f=1):
    a=np.asarray(im.convert('RGBA')).astype(float);l=a[...,:3].mean(2,keepdims=True)/max(1,np.average(a[...,:3].mean(2),weights=a[...,3]+1));a[...,:3]=a[...,:3]*(1-f)+(np.array(c)*l)*f;return Image.fromarray(a.clip(0,255).astype('u1'))
def haz(nom,d):
    sx=d['sx'];ed=d['ed'];V=V0.copy();gen={'m':'male','f':'female'}[sx];pe=d.get('pe',0)
    for e,k in(('old',ed),('young',1-ed)):
        if k<=0: continue
        V+=k*objetivo(f'caucasian-{gen}-{e}');V+=k*(1-abs(pe))*objetivo(f'universal-{gen}-{e}-averagemuscle-averageweight')
        if pe: V+=k*abs(pe)*objetivo(f'universal-{gen}-{e}-averagemuscle-{"max" if pe>0 else "min"}weight')
    for f,k in d.get('cara',{}).items(): V+=k*objetivo(f)
    J={k:V[a].mean(0) for k,a in sk['joints'].items()};P0={h[0]:J[B[h[2]]['head']] for h in HU}
    ro=prenda(V,'clothes/'+d['ropa']+'/');bo=prenda(V,'clothes/'+d['zap']+'/');borra=ro[4]|bo[4];pl=prenda(V,'hair/'+d['pelo']+'/') if d.get('pelo') else None;ce=prenda(V,f"eyebrows/{d.get('cej','eyebrow001')}/");pt=prenda(V,'eyelashes/eyelashes0%d/'%(1 if sx=='f' else 4));oj=prenda(V,'eyes/low-poly/')
    SU=min(bo[0][:,1].min(),V[[a for g_,f in FC if g_=='body' for a,_ in f],1].min());alt=V[[a for g_,f in FC if g_=='body' for a,_ in f],1].max()-SU;E=d['alt']/alt;fx=lambda X:(X-np.array([0,SU,0]))*E
    cu=malla(fx(V),WB,VT,[f for g_,f in FC if g_=='body' and not any(a in borra for a,_ in f)]);mm=lambda q:malla(fx(q[0]),q[1],q[2],q[3]);ALTA=d.get('brazos')
    if ALTA: # solo brazos, sin simplificar
        ar=[i for h,i in ID.items() if re.match(r'(brazo|ante|giro|mano|d\d)',h)];corta=lambda m:(lambda k:(lambda T:(lambda u,i:(m[0][u],m[1][u],i.reshape(-1,3),m[3][u],m[4][u]))(*np.unique(T,return_inverse=True)))(m[2][k[m[2]].all(1)]))(m[3][:,ar].sum(1)>.55)
        PR=[(corta(cu),0),(corta(mm(ro)),1)]
    else:
        PR=[(simp(cu,5200),0),(simp(mm(ro),d.get('nr',4600)),1),(simp(mm(bo),900),2),(mm(ce),4),(mm(oj),5),(mm(pt),6)]+([(simp(mm(pl),d.get('np',4200)),3)] if pl else [])
    s=1024;pi=img('skins/'+d['piel']+'/','.png',s).convert('RGB');a=np.asarray(pi).astype(float)*np.array(d.get('tono',[.95,.88,.83]));pi=Image.fromarray(a.clip(0,255).astype('u1'));rop=img('clothes/'+d['ropa']+'/','_diffuse.png',s).convert('RGB')
    if d.get('cam'): # camiseta sin logotipo: tela lisa, a rayas o a cuadros; y pantalón teñido
        a=np.asarray(rop).astype(float);n=len(a);yy,xx=np.mgrid[0:n,0:n]/n;xl=.735 if d['ropa'][0]=='f' else .765 if d['ropa'].endswith('2') else .725;m=((yy<(.42 if d['ropa'][0]=='f' else .405))|(xx>xl))&~((xx>.75)&(yy>.94));rg=np.random.default_rng(3);te=1+rg.normal(0,.035,(n,n))+.025*np.sin(xx*n*1.6)*np.sin(yy*n*1.6);C=np.tile(np.array(d['cam'],float),(n,n,1))
        if d.get('pat')=='rayas': C=np.where(((xx*60)%1<.3)[...,None],np.array(d['cam2'],float),C)
        if d.get('pat')=='cuadros': k=((xx*30)%1<.5).astype(float)+((yy*30)%1<.5);C=C+(np.array(d['cam2'],float)-C)*(k/2)[...,None]
        t=C*te[...,None];pa=a if not d.get('pan') else a*(1-d['pan'][3])+np.array(d['pan'][:3])*(a.mean(2,keepdims=True)/105)*d['pan'][3];rop=Image.fromarray(np.where(m[...,None],t,pa).clip(0,255).astype('u1'))
    if d.get('tr'): rop=tinte(rop,d['tr'][:3],d['tr'][3]).convert('RGB')
    nm=[n for n in NZ if 'clothes/'+d['ropa']+'/' in n and n.endswith('_normal.png')];IM=[web(pi,86),web(rop,84),web(Image.open(io.BytesIO(Z.read(nm[0]))).convert('RGB').resize((512,512),Image.LANCZOS),84) if nm else None,web(img('clothes/'+d['zap']+'/','_diffuse.png',256).convert('RGB'))]
    if pl: IM.append(web(tinte(img('hair/'+d['pelo']+'/','diffuse.png',512),d['cp'],.85),84))
    else: IM.append(None)
    IM+=[web(tinte(img(f"eyebrows/{d.get('cej','eyebrow001')}/",'.png',128),d['cp'],1),85),web(img('eyes/materials/',d.get('ojo','brown_eye')+'.png',256).convert('RGB') if any(d.get('ojo','brown_eye')+'.png' in n for n in NZ) else img('eyes/materials/','green_eye.png',256).convert('RGB'),88),web(img('eyelashes/eyelashes01/','.png',128),85)]
    if ALTA: IM=[IM[0],IM[1],IM[2]]+[None]*5
    vi=[];mapa={}
    BIN=bytearray();bv=[];ac=[]
    def ad(a,tipo,ct,norm=False,mm_=False,st=None):
        BIN.extend(b'\0'*(-len(BIN)%4));b=a.tobytes();v={'buffer':0,'byteOffset':len(BIN),'byteLength':len(b)};bv.append(v);BIN.extend(b)
        if st:v['byteStride']=st
        c={'bufferView':len(bv)-1,'componentType':ct,'count':len(a) if a.ndim>1 else a.size,'type':tipo}
        if norm:c['normalized']=True
        if mm_:c['min']=[float(x) for x in a.min(0)];c['max']=[float(x) for x in a.max(0)]
        ac.append(c);return len(ac)-1
    pr=[];us=[]
    for m,k in PR:
        X,N,T,W,UV=m;j,w=cuatro(W);n4=np.zeros((len(N),4),'i1');n4[:,:3]=np.round(np.clip(N,-1,1)*127);uv=UV.copy();uv[:,1]=1-uv[:,1];pr.append({'attributes':{'POSITION':ad(X.astype('f4'),'VEC3',5126,mm_=True),'NORMAL':ad(n4,'VEC3',5120,True,st=4),'TEXCOORD_0':ad(uv.astype('f4'),'VEC2',5126),'JOINTS_0':ad(j,'VEC4',5121),'WEIGHTS_0':ad(w,'VEC4',5121,True)},'indices':ad(T.astype('u2').ravel(),'SCALAR',5123),'material':len(us)});us.append(k)
    Jx={k:fx(p) for k,p in P0.items()};ib=np.tile(np.eye(4,dtype='f4'),(len(HU),1,1))
    for i,h in enumerate(HU): ib[i,3,:3]=-Jx[h[0]]
    im=ad(ib.reshape(-1,16),'MAT4',5126);nd=[]
    for h in HU: nd.append({'name':h[0],'translation':[round(float(x),5) for x in Jx[h[0]]-(Jx[h[1]] if h[1] else 0)]})
    for i,h in enumerate(HU):
        if h[1]: nd[ID[h[1]]].setdefault('children',[]).append(i)
    nd.append({'name':'persona','mesh':0,'skin':0});imgs=[]
    for i,b in enumerate(IM):
        if b is None: continue
        BIN.extend(b'\0'*(-len(BIN)%4));bv.append({'buffer':0,'byteOffset':len(BIN),'byteLength':len(b)});BIN.extend(b);mapa[i]=len(imgs);imgs.append({'bufferView':len(bv)-1,'mimeType':'image/webp'})
    def mt(k):
        t={0:0,1:1,2:3,3:4,4:5,5:6,6:7}[k];m={'name':['piel','ropa','zapato','pelo','ceja','ojo','pestana'][k],'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':[.58,.88,.6,.62,.8,.08,.8][k],'baseColorTexture':{'index':mapa[t]}}}
        if k==1:
            m['doubleSided']=True
            if 2 in mapa: m['normalTexture']={'index':mapa[2]}
        if k in(3,4,6): m['alphaMode']='MASK' if k==3 else 'BLEND';m['doubleSided']=True
        if k==3: m['alphaCutoff']=.42
        return m
    r4=lambda p:[round(float(x),4) for x in p];fin=lambda b:J[B[b]['tail']];ex={'dedos':{f'{q}{L}':r4(fx(fin(f'finger{q}-3{M}'))) for q in range(1,6) for L,M in(('I','.L'),('D','.R'))}}
    G={'asset':{'version':'2.0','generator':'Taller de juegos (MakeHuman CC0)'},'scene':0,'scenes':[{'nodes':[0,len(nd)-1]}],'nodes':nd,'meshes':[{'primitives':pr}],'materials':[mt(k) for k in us],'extensionsUsed':['EXT_texture_webp'],'extensionsRequired':['EXT_texture_webp'],'textures':[{'extensions':{'EXT_texture_webp':{'source':i}},'sampler':0} for i in range(len(imgs))],'samplers':[{'magFilter':9729,'minFilter':9987}],'images':imgs,'skins':[{'joints':list(range(len(HU))),'inverseBindMatrices':im,'skeleton':0}],'accessors':ac,'bufferViews':bv,'buffers':[{'byteLength':0}],'extras':ex}
    BIN.extend(b'\0'*(-len(BIN)%4));G['buffers'][0]['byteLength']=len(BIN);j=json.dumps(G,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(f'{SAL}/{nom}.glb','wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(BIN))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(BIN),b'BIN\0')+bytes(BIN));print(nom,(28+len(j)+len(BIN))//1024,'KB',[len(m[2]) for m,_ in PR])
c=lambda **k:{q.replace('_','-'):v for q,v in k.items()}
G={
'rosa':dict(sx='f',ed=.45,pe=.55,alt=1.63,ropa='female_casualsuit01',cam=[232,226,214],pan=[84,62,50,.9],zap='shoes03',pelo='bob02',cp=[92,52,34],piel='middleage_caucasian_female',cej='eyebrow003',cara=c(head_round=.6)),
'remedios':dict(sx='f',ed=.98,pe=.3,alt=1.56,ropa='female_elegantsuit01',zap='shoes02',pelo='short02',cp=[205,200,192],piel='old_caucasian_female',cej='eyebrow006',tr=[70,62,88,.6],cara=c(nose_hump_incr=.4)),
'lola':dict(sx='f',ed=.12,alt=1.68,ropa='female_casualsuit01',cam=[36,34,40],pan=[60,66,84,.5],zap='shoes04',pelo='long01',cp=[34,24,22],piel='young_caucasian_female',cej='eyebrow009',cara=c(mouth_lowerlip_volume_incr=.5,head_oval=.5)),
'manuel':dict(sx='m',ed=.95,pe=-.35,alt=1.70,ropa='male_casualsuit05',zap='shoes06',pelo='short04',cp=[188,184,178],piel='old_caucasian_male',cej='eyebrow002',tr=[104,96,84,.55],cara=c(nose_scale_vert_incr=.5,nose_hump_incr=.5)),
'nuria':dict(sx='f',ed=.22,alt=1.71,ropa='female_elegantsuit01',zap='shoes02',pelo='ponytail01',cp=[70,42,28],piel='young_caucasian_female2',cej='eyebrow010',cara=c(head_square=.3)),
'tomas':dict(sx='m',ed=.75,pe=.1,alt=1.74,ropa='male_casualsuit03',zap='shoes06',pelo='short03',cp=[120,108,96],piel='middleage_caucasian_male',cej='eyebrow001',tr=[92,86,62,.45],cara=c(chin_width_incr=.6,nose_volume_incr=.5)),
'eloy':dict(sx='m',ed=.4,pe=-.15,alt=1.77,ropa='male_casualsuit02',cam=[214,166,44],pan=[42,52,82,.9],zap='shoes01',pelo='short01',cp=[58,40,28],piel='middleage_african_male',cej='eyebrow005',tono=[1,.97,.95],cara=c(head_oval=.6)),
'paco':dict(sx='m',ed=.55,pe=.75,alt=1.72,ropa='male_casualsuit04',cam=[226,224,218],cam2=[96,40,40],pat='rayas',pan=[44,42,46,.9],zap='shoes05',pelo='short04',cp=[46,36,30],piel='middleage_caucasian_male',cej='eyebrow002',cara=c(head_round=.9,nose_scale_horiz_incr=.6)),
'ines':dict(sx='f',ed=.05,alt=1.66,ropa='female_casualsuit01',cam=[92,130,112],cam2=[206,214,200],pat='cuadros',zap='shoes01',pelo='bob01',cp=[150,96,52],piel='young_asian_female',cej='eyebrow011'),
'amparo':dict(sx='f',ed=.6,pe=.15,alt=1.65,ropa='female_casualsuit01',cam=[236,240,240],pan=[74,110,96,.85],zap='shoes03',pelo='braid01',cp=[96,78,64],piel='middleage_asian_female',cej='eyebrow007',cara=c(nose_scale_vert_incr=.35)),
'chema':dict(sx='m',ed=.15,pe=.2,alt=1.80,ropa='male_worksuit01',zap='shoes05',pelo='short02',cp=[40,28,22],piel='young_caucasian_male',cej='eyebrow001',cara=c(head_square=.7,chin_prominent_incr=.4)),
'donjulian':dict(sx='m',ed=.85,alt=1.75,ropa='male_elegantsuit01',zap='shoes02',pelo='short03',cp=[196,192,188],piel='old_asian_male',cej='eyebrow006',nr=5200,cara=c(nose_hump_incr=.6)),
'vega':dict(sx='f',ed=.1,pe=-.2,alt=1.70,ropa='female_casualsuit02',cam=[212,96,58],zap='shoes04',pelo='afro01',cp=[44,28,22],piel='young_african_female',cej='eyebrow009',tono=[1,.97,.95]),
'brazos':dict(sx='m',ed=.2,pe=.05,alt=1.78,ropa='male_worksuit01',zap='shoes05',cp=[40,28,22],piel='young_caucasian_male',tono=[.93,.82,.75],brazos=True),
}
for n in (sys.argv[3].split(',') if len(sys.argv)>3 else G): haz(n,G[n])
