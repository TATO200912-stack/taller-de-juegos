from comun import *
import liebre as G,sys
S,J,H=G.S,G.J,G.H;d=np.load('liebre_alta.npz');V=d['V'].astype(float);T=d['T'];dt=dist(S,V,lambda o:o[6])
fijo=np.minimum(1-paso(np.minimum.reduce([dt['trufa'],dt['rim'],dt['una']]),0,.0025)*.9,.8);fijo=np.maximum(fijo,.55*(1-paso(dt['oreja'],0,.002)))
V=suaviza(V,T,14,fijo);N=normales(V,T);u,T=simplifica(V,N,T,int(sys.argv[1]) if len(sys.argv)>1 else 11000,.25);V,N,A=V[u],N[u],d['A'][u];dt={k:v[u] for k,v in dt.items()};n=len(V)
hu=[('cuerpo',None,J['cuerpo']),('lum1','cuerpo',J['lum1']),('pelvis','lum1',J['pelvis']),('tor1','cuerpo',J['tor1']),('tor2','tor1',J['tor2']),('cue1','tor2',J['cue1']),('cue2','cue1',J['cue2']),('cue3','cue2',J['cue3']),('cabeza','cue3',J['cabeza']),('cola1','pelvis',J['cola1']),('cola2','cola1',J['cola2'])]
for s,l in((1,'I'),(-1,'D')):
    m=lambda p:(p[0]*s,p[1],p[2]);hu+=[(k+l,(p if p in('cabeza','tor2','pelvis') else p+l),m(J[k])) for k,p in [('oreja1','cabeza'),('oreja2','oreja1'),('oreja3','oreja2'),('esc','tor2'),('hum','esc'),('rad','hum'),('car','rad'),('ded','car'),('fem','pelvis'),('tib','fem'),('met','tib'),('dedp','met')]]
id={h[0]:i for i,h in enumerate(hu)}
D=dist(S,V,lambda o:o[4] if o[5]=='u' else None);W=np.zeros((n,len(hu)));dmin=np.minimum.reduce(list(D.values()));tau={'tronco':.007,'cuello':.006,'fem':.007,'hum':.006,'esc':.007}
G_={k:np.exp(-(e-dmin)/tau.get(k,.0022)) for k,e in D.items()};tot=sum(G_.values());G_={k:v/tot for k,v in G_.items()};x,y,z=V.T
for w,k in zip(cadena_z(z,[-.122,-.070,-.018,.032],.028),['pelvis','lum1','cuerpo','tor1','tor2']): W[:,id[k]]+=w*G_['tronco']
ax=np.array(J['cabeza'])-np.array(J['cue1']);s=((V-np.array(J['cue1']))@ax)/(ax@ax)
for w,k in zip(cadena_z(s,[.02,.38,.72],.2),['tor2','cue1','cue2','cue3']): W[:,id[k]]+=w*G_['cuello']
W[:,id['cabeza']]+=G_['cabeza'];c2=paso(-z,.206,.226);W[:,id['cola1']]+=G_['cola']*(1-c2);W[:,id['cola2']]+=G_['cola']*c2
alza_=paso(y,.175,.235)*.85*(z<-.06);W[:,id['pelvis']]+=G_['fem']*alza_;G_['fem']=G_['fem']*(1-alza_)
for l,m in(('I',x>=0),('D',x<0)):
    for k in('esc','hum','rad','car','ded','fem','tib','met','dedp'): W[m,id[k+l]]+=G_[k][m]
    p1,p2=np.array(J['oreja1']),np.array(J['oreja_fin']);q=V.copy();q[:,0]=np.abs(q[:,0]);t=((q-p1)@(p2-p1))/((p2-p1)@(p2-p1))
    for w,k in zip(cadena_z(t,[.34,.68],.16),['oreja1','oreja2','oreja3']): W[m,id[k+l]]+=(G_['oreja']*w)[m]
W=difunde(W,T,4,n);W/=W.sum(1,keepdims=True)
kk=lambda k,a,b:1-paso(dt[k],a,b);u_=(V-G.HO)@G.HA;v_=(V-G.HO)@G.HV
negro=np.maximum.reduce([kk('trufa',.0002,.0010)*.6,kk('una',.0002,.0008),kk('rim',.0004,.0013)*.95]);rosa=kk('pabellon',.0004,.0016)*.65
cab=(D['cabeza']<.012);ojo_=np.linalg.norm(np.stack([np.abs(x)-.0185,(u_-.044)*.8,v_-.0075],1),axis=1);palo=np.clip((1-paso(ojo_,.0100,.0165))+paso(u_,.070,.084)*(v_<.004),0,1)*cab
pat=np.clip(1-paso(y,.05,.12),0,1);lat=np.clip(1-paso(np.abs(y-.155),.012,.035),0,1)*(np.abs(N[:,0])>.5);leon=np.maximum(pat,lat*.6)
bl=np.clip(-N[:,1]*1.3+.05,0,1)*(y>.105)*(y<.175)*(z<.09)*(z>-.21);bl=np.maximum(bl,np.clip(-N[:,0]*np.sign(x)*1.2,0,1)*(y<.15)*(y>.02)*.75);bl=np.maximum(bl,np.clip(-N[:,1]*1.2,0,1)*(z<-.205)*1.0);bl=np.maximum(bl,np.clip(-N[:,1]*1.1,0,1)*cab*(u_>.02)*.9)
muslo=np.clip(1-paso(D['fem']-D['tronco'],-.004,.006),0,1);bl=bl*(1-muslo*np.clip(np.abs(N[:,0])*1.4+np.clip(N[:,2],0,1)*1.6,0,1));bl=difunde(bl[:,None],T,3,n)[:,0]
neg=np.where(D['oreja']<.004,paso(t,.76,.90),0);neg=np.maximum(neg,np.clip(N[:,1]*1.6+.2,0,1)*(z<-.212)*(y>.19))
RA=np.stack([A,negro,rosa,np.zeros(n)],1);RB=np.stack([palo,leon,bl,neg],1);piezas=[(V,N,T,W,RA,RB)]
for s in(1,-1):
    P,Nn,Tt=esfera(np.array(J['ojo'])*np.array([s,1,1]),.0086,22,16);m=G.HA*.18+G.HV*.10+np.array([s*.97,0,0]);m/=np.linalg.norm(m);w=np.zeros((len(P),len(hu)));w[:,id['cabeza']]=1;rb=np.zeros((len(P),4));rb[:,0]=np.clip(Nn@m,0,1);piezas.append((P,Nn,Tt,w,np.tile([1.,0,0,.25],(len(P),1)),rb))
# bigotes
for s in(1,-1):
    for i in range(6):
        a=np.array(H(.080-.002*(i%3),-.003-.0028*(i//2),.0125))*np.array([s,1,1]);dr=G.HA*(-.15-.2*(i%3))+G.HV*(.25-.18*(i//2))+np.array([s*.9,0,0]);dr/=np.linalg.norm(dr);C_=np.array([a+dr*.036*q+np.array([0,-.008*q*q,0]) for q in(0,.5,1)]);P,Nn,Tt=tubo(C_,np.array([[.0003,.0003],[.0002,.0002],[.00008,.00008]]),[np.array([0,1.,0])]*3,3,False);w=np.zeros((len(P),len(hu)));w[:,id['cabeza']]=1;piezas.append((P,Nn,Tt,w,np.tile([1.,0,0,.10],(len(P),1)),np.tile([0,0,1.,0],(len(P),1))))
import os;R=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'));r4=lambda p:[round(float(q),4) for q in p]
junta(R+r'\liebre.glb',hu,piezas,{'boca':r4(J['boca']),'nariz':r4(J['nariz']),'oreja':r4(J['oreja_fin']),'cola':r4(J['cola_fin'])},'liebre',.0225,.5)
