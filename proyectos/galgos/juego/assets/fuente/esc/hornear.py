from sdf import *
import scipy.sparse as sp,subprocess,json,struct
def suaviza(V,T,it=6,fijo=None):
    n=len(V);i=T[:,[0,1,2,1,2,0]].ravel();j=T[:,[1,2,0,0,1,2]].ravel();A=sp.csr_matrix((np.ones(len(i)),(i,j)),(n,n));A.data[:]=1;D=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1));L=D@A
    w=np.ones(n) if fijo is None else 1-fijo
    for _ in range(it):
        for k in(.55,-.57): V=V+(L@V-V)*k*w[:,None]
    return V
def normales(V,T):
    a,b,c=V[T[:,0]],V[T[:,1]],V[T[:,2]];n=np.cross(b-a,c-a);N=np.zeros_like(V)
    for k in range(3): np.add.at(N,T[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def simplifica(V,N,T,tri,w=.5,fija=None):
    """fija: mascara de vertices que no se tocan (p. ej. los bordes de los labios)"""
    import os
    V.astype('f4').tofile('s_v.bin');N.astype('f4').tofile('s_n.bin');T.astype('u4').tofile('s_i.bin')
    if fija is not None: np.asarray(fija,'u1').tofile('s_l.bin')
    elif os.path.exists('s_l.bin'): os.remove('s_l.bin')
    print(subprocess.run(['node','simpl.mjs',str(tri),str(w)],capture_output=True,text=True).stdout.strip());I=np.fromfile('s_o.bin','u4').reshape(-1,3);u,inv=np.unique(I,return_inverse=True);return u,inv.reshape(-1,3)
def dist(S,p,clave):
    """distancia minima por hueso o etiqueta. clave(op)->nombre o None"""
    p=p.astype(F).copy();p[:,0]=np.abs(p[:,0]);r={}
    for o in S.ops:
        c=clave(o)
        if c is None: continue
        e=o[0](p);r[c]=np.minimum(r[c],e) if c in r else e
    return r
def paso(x,a,b): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def difunde(W,T,it,n): 
    i=T[:,[0,1,2,1,2,0]].ravel();j=T[:,[1,2,0,0,1,2]].ravel();A=sp.csr_matrix((np.ones(len(i)),(i,j)),(n,n));A.data[:]=1;D=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1));L=D@A
    for _ in range(it): W=W*.5+(L@W)*.5
    return W
def cuatro(W):
    j=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,j,1);w/=w.sum(1,keepdims=True);q=np.floor(w*255+.5).astype(int);q[:,0]+=255-q.sum(1);j=np.where(q>0,j,0);return j.astype('u1'),q.astype('u1')
def esfera(c,r,a=12,b=8,eje=None):
    P=[];N=[];T=[]
    for i in range(b+1):
        th=np.pi*i/b
        for k in range(a+1): ph=2*np.pi*k/a;n=np.array([np.sin(th)*np.cos(ph),np.cos(th),np.sin(th)*np.sin(ph)]);N.append(n);P.append(np.array(c)+n*r)
    for i in range(b):
        for k in range(a): p=i*(a+1)+k;q=p+a+1;T+=[[p,p+1,q],[p+1,q+1,q]]
    return np.array(P),np.array(N),np.array(T)
def tubo(C,R,U,n=8,cerr=True):
    """tubo: C centros, R (k,2) semiejes, U ejes laterales; devuelve malla"""
    P=[];T=[];m=len(C)
    for i in range(m):
        d=C[min(i+1,m-1)]-C[max(i-1,0)];d/=np.linalg.norm(d);u=U[i]-d*(U[i]@d);u/=np.linalg.norm(u);v=np.cross(d,u)
        for k in range(n): a=2*np.pi*k/n;P.append(C[i]+u*np.cos(a)*R[i][0]+v*np.sin(a)*R[i][1])
    for i in range(m-1):
        for k in range(n): a=i*n+k;b=i*n+(k+1)%n;T+=[[a,b,a+n],[b,b+n,a+n]]
    if cerr:
        P.append(C[0]);P.append(C[-1]);a=len(P)-2
        for k in range(n): T+=[[a,(k+1)%n,k],[a+1,(m-1)*n+k,(m-1)*n+(k+1)%n]]
    P=np.array(P);T=np.array(T);N=normales(P,T);return P,N,T
def glb(ruta,huesos,V,N,T,JW,RA,RB,extra=None):
    """huesos: lista (nombre,padre,posicion). Reposo sin giros."""
    J,W=JW;id={h[0]:i for i,h in enumerate(huesos)};B=b'';bv=[];ac=[]
    def ad(a,tipo,ct,norm=False,target=None,mm=False):
        nonlocal B
        while len(B)%4:B+=b'\0'
        b=a.tobytes();v={'buffer':0,'byteOffset':len(B),'byteLength':len(b)}
        if target:v['target']=target
        bv.append(v);B+=b;c={'bufferView':len(bv)-1,'componentType':ct,'count':len(a) if a.ndim>1 else a.size,'type':tipo}
        if norm:c['normalized']=True
        if mm:c['min']=[float(x) for x in a.min(0)];c['max']=[float(x) for x in a.max(0)]
        ac.append(c);return len(ac)-1
    n4=np.zeros((len(N),4),'i1');n4[:,:3]=np.round(np.clip(N,-1,1)*127)
    at={'POSITION':ad(V.astype('f4'),'VEC3',5126,target=34962,mm=True)}
    bvN=ad(n4,'VEC3',5120,True,34962);bv[ac[bvN]['bufferView']]['byteStride']=4;at['NORMAL']=bvN
    at['JOINTS_0']=ad(J,'VEC4',5121,target=34962);at['WEIGHTS_0']=ad(W,'VEC4',5121,True,34962)
    at['_RA']=ad(np.round(np.clip(RA,0,1)*255).astype('u1'),'VEC4',5121,True,34962);at['_RB']=ad(np.round(np.clip(RB,0,1)*255).astype('u1'),'VEC4',5121,True,34962)
    ix=ad(T.astype('u2').ravel(),'SCALAR',5123,target=34963)
    ib=np.tile(np.eye(4,dtype='f4'),(len(huesos),1,1))
    for i,h in enumerate(huesos): ib[i,3,:3]=-np.array(h[2])
    im=ad(ib.reshape(-1,16),'MAT4',5126);nodes=[]
    for i,h in enumerate(huesos):
        p=np.array(h[2])-(np.array(huesos[id[h[1]]][2]) if h[1] else 0);nodes.append({'name':h[0],'translation':[round(float(x),5) for x in p]})
    for i,h in enumerate(huesos):
        if h[1]: nodes[id[h[1]]].setdefault('children',[]).append(i)
    nodes.append({'name':'malla','mesh':0,'skin':0});g={'asset':{'version':'2.0','generator':'Taller de juegos (escultura propia, CC0)'},'scene':0,'scenes':[{'nodes':[0,len(nodes)-1]}],'nodes':nodes,'meshes':[{'primitives':[{'attributes':at,'indices':ix,'material':0}]}],'materials':[{'name':'pelo','pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.7}}],'skins':[{'joints':list(range(len(huesos))),'inverseBindMatrices':im,'skeleton':0}],'accessors':ac,'bufferViews':bv,'buffers':[{'byteLength':0}]}
    while len(B)%4:B+=b'\0'
    g['buffers'][0]['byteLength']=len(B)
    if extra:g['extras']=extra
    j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(ruta,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+B);print(ruta,len(V),'vert',len(T),'tri',28+len(j)+len(B),'bytes')
