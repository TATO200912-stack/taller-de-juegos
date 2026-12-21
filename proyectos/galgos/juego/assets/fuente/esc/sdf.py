import sys; sys.path.insert(0,r'C:/RUTA\AppData\Local\Temp\claude\s\703051766801\scratchpad\pylib')
import numpy as np
from scipy.interpolate import PchipInterpolator
from concurrent.futures import ThreadPoolExecutor
import os
MG=.012;F=np.float32;POOL=ThreadPoolExecutor(os.cpu_count())
def smin(a,b,k):
    if k<=0: return np.minimum(a,b)
    h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
class Forma:
    """Lista de volumenes con union suave. Lado derecho reflejado: todo se define con x>=0 (P[:,0]=|x|)."""
    def __init__(s): s.ops=[]
    def add(s,fn,box,k,hueso,op='u',tag=None): s.ops.append((fn,np.array(box[0],F),np.array(box[1],F),k,hueso,op,tag))
    def cono(s,a,b,ra,rb,k=.02,hueso=None,plano=None,f=1.,op='u',tag=None):
        s.cadena([a,b],[ra,rb],k,hueso,plano,f,op,tag,suave=0)
    def cadena(s,P,R,k=.02,hueso=None,plano=None,f=1.,op='u',tag=None,suave=10):
        P=np.array(P,float);R=np.array(R,float)
        if suave and len(P)>2:
            t=np.arange(len(P));tt=np.linspace(0,len(P)-1,(len(P)-1)*suave+1)
            from scipy.interpolate import CubicSpline
            P=CubicSpline(t,P)(tt);R=PchipInterpolator(t,R)(tt)
        u=None if plano is None else np.array(plano,float)/np.linalg.norm(plano)
        P0=P
        if u is not None: P=P+np.outer(P@u,u)*(1/f-1)
        segs=[(a.astype(F),(b-a).astype(F),F(ra),F(rb)) for a,b,ra,rb in zip(P[:-1],P[1:],R[:-1],R[1:])]
        def fn(p):
            best=None
            if u is not None: p=p+np.outer(p@u.astype(F),u*(1/f-1)).astype(F)
            for a,ba,ra,rb in segs:
                w=p-a;t=np.clip((w@ba)/float(ba@ba),0,1).astype(F);w-=t[:,None]*ba;l=np.sqrt((w*w).sum(1)+F(1e-12));d=l-(ra+t*(rb-ra))
                if u is not None:
                    n=(w@u.astype(F))/l;g=np.sqrt(1+n*n*F(1/(f*f)-1))
                if best is None: best=d;G=g if u is not None else None
                else:
                    m=d<best;best=np.where(m,d,best)
                    if u is not None: G=np.where(m,g,G)
            return best if u is None else best/G
        P=P0
        m=R.max(); s.add(fn,(P.min(0)-m,P.max(0)+m),k,hueso,op,tag)
    def elip(s,c,r,k=.02,hueso=None,R=None,op='u',tag=None):
        c=np.array(c,F);r=np.array(r,F);R=None if R is None else np.array(R,F)
        def fn(p):
            q=p-c
            if R is not None: q=q@R.T
            k0=np.sqrt(((q/r)**2).sum(1)+1e-12);k1=np.sqrt(((q/(r*r))**2).sum(1)+1e-12);return k0*(k0-1)/k1
        m=r.max(); s.add(fn,(c-m,c+m),k,hueso,op,tag)
    def loft(s,ejes,prof,k=.02,hueso=None,op='u',tag=None,huevo=0.,expo=2.):
        """ejes=(origen,adelante,arriba); prof: lista (u,arriba,abajo,semiancho)"""
        O=np.array(ejes[0],F);A=np.array(ejes[1],F);V=np.array(ejes[2],F);prof=np.array(prof,float);U=prof[:,0]
        g=np.linspace(U[0],U[-1],400);T=[PchipInterpolator(U,prof[:,i])(g).astype(F) for i in(1,2,3)]
        def fn(p):
            q=p-O;u=q@A;v=q@V;x=q[:,0];uc=np.clip(u,U[0],U[-1]);t,b,w=[np.interp(uc,g,a).astype(F) for a in T]
            h=(t-b)*.5;ny=(v-(t+b)*.5)/h;W=w*(1+huevo*np.clip(ny,-1.2,1.2));nx=x/W
            if expo==2: rho=np.sqrt(nx*nx+ny*ny+1e-9);gr=np.sqrt((nx/W)**2+(ny/h)**2+1e-9)/rho
            else: e=expo;rho=(np.abs(nx)**e+np.abs(ny)**e+1e-9)**(1/e);gr=1/np.minimum(W,h)
            d=(rho-1)/gr;du=np.abs(u-uc);return np.where(du>0,np.sqrt(np.maximum(d,0)**2+du*du)+np.minimum(d,0)*0,d).astype(F)
        pts=[];m=prof[:,3].max()
        for uu,t,b,w in prof: pts+=[O+A*uu+V*t,O+A*uu+V*b]
        pts=np.array(pts);lo=pts.min(0);hi=pts.max(0);lo[0]=-m*1.3;hi[0]=m*1.3;s.add(fn,(lo-.004,hi+.004),k,hueso,op,tag)
    def eval(s,p,por=None):
        """distancia; si por=lista devuelve tambien dist. por etiqueta"""
        p=p.astype(F).copy();p[:,0]=np.abs(p[:,0]);lo=p.min(0);hi=p.max(0);d=np.full(len(p),.2,F)
        for fn,a,b,k,h,op,tag in s.ops:
            gap=np.sqrt((np.maximum(0,np.maximum(a-hi,lo-b))**2).sum())
            if gap>max(.03,k*1.2): continue
            e=fn(p).astype(F)
            if op=='u': d=smin(d,e,k)
            elif op=='r': d=-smin(-d,e,k)          # resta suave
        return d
    def bloques(s,p,n=20000):
        """evalua en trozos ordenados espacialmente"""
        q=np.floor(p/.04).astype(int);o=np.lexsort((q[:,0],q[:,1],q[:,2]));r=np.empty(len(p),F)
        def un(i): j=o[i:i+n];r[j]=s.eval(p[j])
        list(POOL.map(un,range(0,len(p),n)));return r
    def grad(s,p,e=.0008):
        g=np.stack([s.bloques(p+np.eye(3,dtype=F)[i]*e)-s.bloques(p-np.eye(3,dtype=F)[i]*e) for i in range(3)],1);return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
def malla(S,lo,hi,h,B=16):
    """superficie por 'surface nets' solo en bloques cercanos a la superficie; simetrica en x"""
    lo=np.array(lo,float);n=np.ceil((np.array(hi)-lo)/h/B).astype(int)*B;n[0]+=n[0]//B%2*B;lo[0]=-n[0]*h/2
    f=np.full(n+1,.2,F);ax=[lo[i]+np.arange(n[i]+1)*h for i in range(3)]
    bi=np.array(np.meshgrid(*[np.arange(0,n[i],B) for i in range(3)],indexing='ij')).reshape(3,-1).T;bi=bi[bi[:,0]>=n[0]//2]
    c=(lo+(bi+B/2)*h).astype(F);dc=S.bloques(c,400);bi=bi[np.abs(dc)<B*h*1.35+MG]
    def blo(b):
        r=[ax[i][b[i]:b[i]+B+1] for i in range(3)];P=np.array(np.meshgrid(*r,indexing='ij')).reshape(3,-1).T
        f[b[0]:b[0]+B+1,b[1]:b[1]+B+1,b[2]:b[2]+B+1]=S.eval(P).reshape(B+1,B+1,B+1)
    list(POOL.map(blo,bi))
    # interior profundo: bloques no evaluados cuyo centro es negativo
    bb=np.array(np.meshgrid(*[np.arange(0,n[i],B) for i in range(3)],indexing='ij')).reshape(3,-1).T;bb=bb[bb[:,0]>=n[0]//2]
    for b in bb[dc<=-(B*h*1.35+MG)]: f[b[0]:b[0]+B+1,b[1]:b[1]+B+1,b[2]:b[2]+B+1]=-.2
    m=n[0]//2;f[:m]=f[m+1:][::-1]
    s=f<0;id=np.full(n,-1,int);act=np.zeros(n,bool);sm=np.zeros(n,int)
    for i in(0,1):
        for j in(0,1):
            for k in(0,1): sm+=s[i:n[0]+i,j:n[1]+j,k:n[2]+k]
    act=(sm>0)&(sm<8);idx=np.argwhere(act);id[act]=np.arange(len(idx))
    acc=np.zeros((len(idx),3));cnt=np.zeros(len(idx))
    E=[((i,j,k),a) for a in range(3) for i in(0,1) for j in(0,1) for k in(0,1) if (i,j,k)[a]==0]
    for o,a in E:
        A=idx+np.array(o);e=np.zeros(3,int);e[a]=1;Bv=A+e;fa=f[tuple(A.T)];fb=f[tuple(Bv.T)];w=(fa<0)!=(fb<0);t=np.where(w,fa/np.where(w,fa-fb,1),0)
        acc+=(np.array(o)+t[:,None]*e)*w[:,None];cnt+=w
    V=lo+(idx+acc/cnt[:,None])*h
    T=[]
    for a in range(3):
        e=np.zeros(3,int);e[a]=1;b,c2=[(1,2),(2,0),(0,1)][a];sl0=[slice(1,n[i]) for i in range(3)];sl0[a]=slice(0,n[a]);A=f[tuple(sl0)];sl1=[slice(1,n[i]) for i in range(3)];sl1[a]=slice(1,n[a]+1);C=f[tuple(sl1)]
        q=np.argwhere((A<0)!=(C<0));off=np.ones(3,int);off[a]=0;q=q+off;neg=f[tuple(q.T)]<0
        eb=np.zeros(3,int);eb[b]=1;ec=np.zeros(3,int);ec[c2]=1
        v0=id[tuple((q-eb-ec).T)];v1=id[tuple((q-ec).T)];v2=id[tuple(q.T)];v3=id[tuple((q-eb).T)]
        Q=np.stack([v0,v1,v2,v3],1);Q[~neg]=Q[~neg][:,::-1];T+=[Q[:,[0,1,2]],Q[:,[0,2,3]]]
    T=np.concatenate(T);V=V.astype(F)
    for _ in range(3): V=V-(S.bloques(V)[:,None]*S.grad(V)).astype(F)*.9
    return V,T
def ao(S,V,N,dist=(.006,.014,.03,.06)):
    o=np.zeros(len(V),F);w=0
    for i,d in enumerate(dist): k=1/(1+i*.6);o+=k*np.clip((d-S.bloques(V+N*d))/d,0,1);w+=k
    return 1-o/w
