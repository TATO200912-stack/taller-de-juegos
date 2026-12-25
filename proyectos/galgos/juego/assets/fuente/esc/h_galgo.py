from hornear import *
import galgo as G,sys
S,J,H=G.S,G.J,G.H;d=np.load('galgo_alta.npz');V=d['V'].astype(float);T=d['T']
dt=dist(S,V,lambda o:o[6]) 
fijo=1-paso(np.minimum.reduce([dt['trufa'],dt['rim'],dt['una'],dt['boca']]),.0,.004)*.9;fijo=np.minimum(fijo,.8)
V=suaviza(V,T,12,fijo);N=normales(V,T);tri=int(sys.argv[1]) if len(sys.argv)>1 else 14000
UC=.100;RU=[.100,.110,.128,.15,.2,.262];RV=[-.0259,-.0256,-.0251,-.0218,-.0166,-.0108];RG=[.0007,.0016,.0019,.0019,.0019,.0019]
uh=(V-G.HO)@G.HA;vh=(V-G.HO)@G.HV;fija=(uh>UC-.004)&(uh<.266)&(np.abs(vh-np.interp(uh,RU,RV))<np.interp(uh,RU,RG)+.0035)&(np.abs(V[:,0])<.05)&(V[:,1]>.6)  # los labios con toda la resolucion: bordes limpios
fija|=(dt['trufa']<.0035)  # la trufa con toda la resolucion: sin facetas
u,T=simplifica(V,N,T,tri,fija=fija);V,N,A=V[u],N[u],d['A'][u];dt={k:v[u] for k,v in dt.items()};n=len(V)
hz=lambda k,p,q:(k,p,q)
hu=[('cuerpo',None,J['lum2']),('lum1','cuerpo',J['lum1']),('pelvis','lum1',J['pelvis']),('tor1','cuerpo',J['tor1']),('tor2','tor1',J['tor2']),('cue1','tor2',J['cue1']),('cue2','cue1',J['cue2']),('cue3','cue2',J['cue3']),('cabeza','cue3',J['cabeza']),('mandibula','cabeza',J['mandibula']),('lengua1','mandibula',J['lengua']),('lengua2','lengua1',H(.205,-.020)),('lengua3','lengua2',H(.232,-.018))]
hu+=[('cola%d'%i,'pelvis' if i==1 else 'cola%d'%(i-1),J['cola%d'%i]) for i in range(1,8)]
for s,l in((1,'I'),(-1,'D')):
    m=lambda p:(p[0]*s,p[1],p[2])
    hu+=[('oreja1'+l,'cabeza',m(J['oreja1'])),('oreja2'+l,'oreja1'+l,m(J['oreja2'])),('esc'+l,'tor2',m(J['esc'])),('hum'+l,'esc'+l,m(J['hum'])),('rad'+l,'hum'+l,m(J['rad'])),('car'+l,'rad'+l,m(J['car'])),('ded'+l,'car'+l,m(J['ded'])),('fem'+l,'pelvis',m(J['fem'])),('tib'+l,'fem'+l,m(J['tib'])),('met'+l,'tib'+l,m(J['met'])),('dedp'+l,'met'+l,m(J['dedp']))]
id={h[0]:i for i,h in enumerate(hu)}
# --- pesos
D=dist(S,V,lambda o:o[4] if o[5]=='u' else None);W=np.zeros((n,len(hu)));dmin=np.minimum.reduce(list(D.values()))
import os as _os
tau={'tronco':.012,'cuello':.012,'fem':float(_os.environ.get('TF','.012')),'hum':float(_os.environ.get('TH','.012')),'esc':.014}
G_={k:np.exp(-(e-dmin)/tau.get(k,.004)) for k,e in D.items()};tot=sum(G_.values());G_={k:v/tot for k,v in G_.items()}
def cadena_z(x,nodos,anch):
    """reparte a lo largo de x (creciente) entre huesos cuyos limites son nodos; anch=semiancho de mezcla"""
    c=[paso(x,l-anch,l+anch) for l in nodos];c=[np.ones_like(x)]+c+[np.zeros_like(x)];return [c[i]-c[i+1] for i in range(len(nodos)+1)]
z=V[:,2];y=V[:,1];x=V[:,0]
for w,k in zip(cadena_z(z,[-.215,-.125,.000,.110],.075),['pelvis','lum1','cuerpo','tor1','tor2']): W[:,id[k]]+=w*G_['tronco']
ax=np.array(J['cabeza'])-np.array(J['cue1']);s=((V-np.array(J['cue1']))@ax)/(ax@ax)
for w,k in zip(cadena_z(s,[.02,.38,.72],.17),['tor2','cue1','cue2','cue3']): W[:,id[k]]+=w*G_['cuello']
W[:,id['cabeza']]+=G_['cabeza'];W[:,id['mandibula']]+=G_['mandibula']
C=np.array(G.COLA);seg=[]
for i in range(7): b=C[i+1]-C[i];t=np.clip(((V-C[i])@b)/(b@b),0,1);seg.append(np.linalg.norm(V-C[i]-t[:,None]*b,axis=1)-t*1e-4*0+ (1-t)*0)
seg=np.array(seg);tt=np.argmin(seg,0);b=C[tt+1]-C[tt];fr=((V-C[tt])*b).sum(1)/(b*b).sum(1)
for i in range(7):
    m=tt==i;W[m,id['cola%d'%(i+1)]]+=(G_['cola']*np.clip(.5+fr,0,1))[m] if i else G_['cola'][m]
    if i: W[m,id['cola%d'%i]]+=(G_['cola']*(1-np.clip(.5+fr,0,1)))[m]
lado=x>=0
alza_=paso(y,.49,.64)*.9*(z<-.1);G_['fem'],G_['pel']=G_['fem']*(1-alza_),G_['fem']*alza_;W[:,id['pelvis']]+=G_['pel']
for l,m in(('I',lado),('D',~lado)):
    for k in('esc','hum','rad','car','ded','fem','tib','met','dedp'): W[m,id[k+l]]+=G_[k][m]
    p1,p2=np.array(J['oreja1']),np.array(J['oreja_fin']);q=V.copy();q[:,0]=np.abs(q[:,0]);t=((q-p1)@(p2-p1))/((p2-p1)@(p2-p1));w2=paso(t,.12,.5);W[m,id['oreja1'+l]]+=(G_['oreja']*(1-w2))[m];W[m,id['oreja2'+l]]+=(G_['oreja']*w2)[m]
# mandibula y craneo no se mezclan delante de la comisura
# comisura bajo el ojo (UC). Delante, cada labio va con su hueso; detras, una membrana que se estira al abrir (la comisura se recoge hacia atras)
u_=(V-G.HO)@G.HA;v_=(V-G.HO)@G.HV;ran=np.interp(u_,RU,RV);bo=(u_>UC-.035)&(u_<.27)&(D['cabeza']<.05)&(np.abs(x)<.05)
W=difunde(W,T,5,n)
# axila e ijada: la piel entre la pata y el tronco se reparte en una banda ancha para que al plegarse no se den la vuelta los triangulos
AX_IT=int(_os.environ.get('AX_IT','20'));AX_K=float(_os.environ.get('AX_K','3'))  # medido en caida17 (3 semillas): area de piel dada la vuelta -10 %; el galope igual
for pata,cuerpo in((('humI','humD','escI','escD'),('tor1','tor2','cuerpo')),(('femI','femD'),('pelvis','lum1','cuerpo'))):
    a_=W[:,[id[k] for k in pata]].sum(1);b_=W[:,[id[k] for k in cuerpo]].sum(1);m_=np.clip(np.minimum(a_,b_)*AX_K,0,1);m_=np.clip(difunde(m_[:,None],T,8,n)[:,0]*2,0,1)*(y<.62)
    if AX_IT: W=W*(1-m_[:,None])+difunde(W,T,AX_IT,n)*m_[:,None]
anc=np.interp(u_,[UC-.030,UC-.004,UC+.004],[.016,.004,.0006]);g=paso(ran-v_,-anc,anc);f=paso(u_,UC-.035,UC-.012)*bo
Wm=np.zeros_like(W);Wm[:,id['mandibula']]=g;Wm[:,id['cabeza']]=1-g;W=W*(1-f[:,None])+Wm*f[:,None]
# labios cerrados: la ranura de la escultura (3-4 mm, para que la malla la resuelva limpia) se cierra moviendo los bordes hasta la linea (0,15 mm)
g2=np.interp(u_,RU,RG);dd=np.abs(v_-ran);sg=np.sign(v_-ran);EPS=.00015
dn=np.where(dd<g2,EPS*dd/g2,np.where(dd<g2+.004,EPS+(dd-g2)*(g2+.004-EPS)/.004,dd));kq=bo*paso(u_,UC-.008,UC-.001)*(u_<.264)
v0_=v_.copy();V=V+G.HV[None,:]*((ran+sg*dn-v_)*kq)[:,None];v_=(V-G.HO)@G.HV;z=V[:,2];y=V[:,1];x=V[:,0]
# las patas distales (de una sola pieza) casi rigidas: difusion ya hecha
W/=W.sum(1,keepdims=True)
# delante de la comisura cada vertice del labio va entero con su hueso: los pesos a medias hacian picos al abrir
del_=bo&(u_>UC+.003)&(np.abs(v0_-ran)<.006);baj=v0_<ran;W[del_]=0;W[del_&baj,id['mandibula']]=1;W[del_&~baj,id['cabeza']]=1
# --- zonas
from math import inf
kk=lambda k,a,b:1-paso(dt[k],a,b)
negro=np.maximum.reduce([kk('trufa',.0005,.002),kk('una',.0004,.0015),kk('alm',.0003,.0015),kk('rim',.0002,.0010)*0])
labio=(1-paso(np.abs(v0_-ran),g2+.0016,g2+.0030))*paso(u_,UC-.004,UC+.002)*bo;negro=np.maximum(negro,labio*.46)  # sin pelo en el borde del labio; el negro fino lo dibuja el sombreador  # borde del labio negro, como en el galgo de verdad
semi=np.interp(u_,[.098,.15,.2,.24],[.030,.0195,.0165,.010]);dentro=bo*(u_>UC)*(1-paso(np.abs(v0_-ran),.0011,.0016))*(1-paso(np.abs(x),semi-.011,semi-.007));negro=negro*(1-dentro)
rosa=np.maximum(dentro,kk('pabellon',.0005,.003))
hoc=paso(u_,.085,.215)*(np.abs(x)<.06)*(D['cabeza']<.03);dist_p=1-paso(y,.02,.24);dist_p[z<-.40]*=0
punta=paso(-z,.50,.57)*(D['cola']<.01);vie=np.clip(-N[:,1]*1.2-.1,0,1)*((y>.30)&(y<.60));cuelloP=np.clip(N[:,2]*.9,0,1)*((z>.18)&(y>.34)&(y<.80));palido=np.clip(np.maximum(vie,cuelloP),0,1);intr=np.clip(-N[:,0]*np.sign(x),0,1)*(y<.45);palido=np.maximum(palido,intr*.7)
RA=np.stack([A,negro,rosa,np.zeros(n)],1);conv=np.zeros(n)
for dd,ww in((.010,.35),(.022,.40),(.040,.25)): conv+=ww*((S.eval((V+N*dd).astype(F))-dd)/dd*1.0+(S.eval((V-N*dd).astype(F))+dd)/dd*1.0)
conv=difunde(np.clip(.5+conv*.9,0,1)[:,None],T,2,n)[:,0]
RB=np.stack([hoc,conv,palido,np.maximum(punta,0)],1)
# boca de verdad: fuera los triangulos que unian labio de arriba y de abajo (al abrir se estiraban como una rejilla)
# solo se cortan los triangulos que cruzan la linea de los labios por delante de la comisura y las paredes de la ranura: nada detras (antes quedaba un agujero bajo la comisura)
cerca=bo&(np.abs(v0_-ran)<g2+.006)&(u_>UC+.008)&(u_<.266);arr=(v_>ran)[T];cruza=cerca[T].all(1)&arr.any(1)&~arr.all(1)
mix_=del_[T].all(1)&baj[T].any(1)&~baj[T].all(1);cruza|=mix_  # cualquier triangulo que una labio de arriba y de abajo delante de la comisura
hen=(np.abs(v0_-ran)<g2+.0006)&(u_>UC-.006)&(u_<.262)&(np.abs(x)<semi-.0015);cruza|=hen[T].all(1);wm_=W[:,id['mandibula']];wc_=W[:,id['cabeza']];cruza|=(wm_[T]>.9).any(1)&(wc_[T]>.9).any(1)&(u_[T]>UC+.01).all(1)&bo[T].all(1)  # tampoco ningun triangulo que una mandibula y craneo delante de la comisura (en la punta de la boca hacia una pua al abrir)
T=T[~cruza];print('boca: triangulos cortados',int(cruza.sum()))  # tambien las paredes y el fondo de la ranura (el fondo hacia la cuna oscura de la comisura)
# borde de los labios sin escalones: el corte deja el borde a saltos de una celda (3 mm) hacia dentro y hacia fuera; se lleva cada vertice del borde
# a la profundidad mediana de sus vecinos del mismo labio (sin meterlo hacia los dientes): de perfil ya no hace diente de sierra
E_=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1);ue_,ce_=np.unique(E_,axis=0,return_counts=True);bb_=np.unique(ue_[ce_==1])
bb_=bb_[bo[bb_]&(u_[bb_]>UC+.002)&(u_[bb_]<.262)&(np.abs(v_[bb_]-ran[bb_])<.0015)]
for sx_ in(1,-1):
    for ar_ in(True,False):
        k_=bb_[(np.sign(V[bb_,0])==sx_)&((v_[bb_]>ran[bb_])==ar_)];ax_=np.abs(V[k_,0]);uk_=u_[k_]
        med_=np.array([np.median(ax_[np.abs(uk_-a)<.009]) for a in uk_]);med_=np.maximum(med_,semi[k_]-.0030)
        nx_=np.where(med_<ax_,med_,ax_+(med_-ax_)*.5);V[k_,0]=sx_*nx_
N=normales(V,T)  # los bordes de los labios se han movido
piezas=[(V,N,T,W,RA,RB)]
if _os.environ.get('DUMP'): np.savez(_os.environ['DUMP'],V=V,T=T,W=W,nom=np.array([h[0] for h in hu]))
def pieza(P,Nn,Tt,hueso,tipo,ra=None,rb=None):
    w=np.zeros((len(P),len(hu)))
    if isinstance(hueso,str): w[:,id[hueso]]=1
    else: w[:]=hueso
    r=np.tile([1,0,0,tipo],(len(P),1)).astype(float)
    if ra is not None: r[:,:3]=ra
    piezas.append((P,Nn,Tt,w,r,np.zeros((len(P),4)) if rb is None else rb))
# ojos: region a=.25; RB = direccion de la pupila (la cornea) en rb.r
for s in(1,-1):
    P,Nn,Tt=esfera((0,0,0),1.,28,20);a_,b_,c_=G.OJ_ABC;E=np.stack([G.OJ_U,G.OJ_V,G.OJ_N]);ab=np.array([a_,b_,c_])  # globo aplastado (galgo.py: OJ_*)
    q=P[:,[2,1,0]]*np.array([1,1,1]);q=q*ab;P=G.OJ_C+q@E;Nn=(P[:,[2,1,0]]*0)+((q/ab**2)@E);Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)
    loc=(P-G.OJ_C)@E.T;r=np.hypot(loc[:,0],loc[:,1]);rb=np.zeros((len(P),4));rb[:,0]=np.clip(.74+(.0070-r)*38.75,0,1)*(loc[:,2]>0)  # iris grande y redondo (r < 7 mm), pupila r < 3 mm
    if s<0: P[:,0]*=-1;Nn[:,0]*=-1;Tt=Tt[:,::-1]
    fn=np.cross(P[Tt[:,1]]-P[Tt[:,0]],P[Tt[:,2]]-P[Tt[:,0]])
    if ((fn*Nn[Tt].mean(1)).sum(1)<0).mean()>.5: Tt=Tt[:,::-1]
    P=G.Wf(P).astype(float)  # al espacio de la postura real (la cabeza solo se traslada)
    pieza(P,Nn,Tt,'cabeza',.25,None,rb)
# cavidad de la boca (paladar, encias, carrillos): un saco por dentro, la mitad de arriba va con el craneo y la de abajo con la mandibula
ranf=lambda a:np.interp(a,RU,RV);semf=lambda a:np.interp(a,[.098,.15,.2,.24],[.030,.0195,.0165,.010])
# el saco llega hasta el rincon de la comisura (antes, por fuera de el, se veia el cielo a traves de la cabeza)
u0=np.linspace(UC-.004,.238,19);C_=np.array([H(a,ranf(a)) for a in u0]);R_=np.array([[max(.004,semf(a)-.0035)+np.interp(a,[UC-.004,UC+.001,UC+.006,UC+.026],[.0020,.0088,.0085,0.]),np.interp(a,[UC-.004,UC+.012,.2,.238],[.009,.013,.010,.004])] for a in u0]);P,Nn,Tt=tubo(C_,R_,[np.array([1.,0,0])]*19,32)
Tt=Tt[:,::-1];Nn=-Nn  # se ve por dentro
sv=(P-G.HO)@G.HV-np.array([ranf(a) for a in (P-G.HO)@G.HA]);w=np.zeros((len(P),len(hu)));km=1-paso(sv,-.0022,.0022);w[:,id['mandibula']]=km;w[:,id['cabeza']]=1-km
ra=np.zeros((len(P),3));ra[:,0]=paso(np.abs(sv),.0030,.0052);ra[:,2]=sv>.003  # lo que se estira (|sv|<2,5 mm) va todo liso y oscuro, sin paladar: las crestas estiradas eran las rayitas del fondo; r: 0 en la banda que se estira (pared del fondo, en sombra), 1 en paladar y suelo; b: paladar
uP=(P-G.HO)@G.HA;Tt=Tt[~((((np.abs(sv)[Tt]<.003).all(1))|((sv[Tt]>.0015).any(1)&(sv[Tt]<-.0015).any(1)))&(uP[Tt]>.165).all(1))];Tt=Tt[~(Tt==len(P)-1).any(1)]  # sin la tapa de delante (su centro, a medias entre los dos huesos, hacia una pua al abrir)  # delante (sin carrillo) la pared que se estiraba de mandibula a craneo colgaba como una placa bajo la boca abierta: fuera; ahi, como en el perro, se ve de lado a lado entre los dientes
atras=(uP[Tt]<UC+.006).all(1);n_=len(P)
P=np.concatenate([P,P]);Nn=np.concatenate([Nn,-Nn]);Tt=np.concatenate([Tt,Tt[atras][:,::-1]+n_]);w=np.concatenate([w,w]);ra2=ra.copy();ra2[:,1]=1;ra=np.concatenate([ra,ra2]);pieza(P,Nn,Tt,w,.75,ra)  # la comisura (atras) se ve por las dos caras; delante se ve el interior y los dientes
# piezas curvas (dientes, unas, bigotes): tubo a lo largo de una curva de Bezier; rb.r = 0 en la raiz .. 1 en la punta
def curvo(base,ctrl,punta,ra,rb_,U,k=6,n=10,perfil=None,cerr=True):
    base,ctrl,punta=map(np.asarray,(base,ctrl,punta));t=np.linspace(0,1,k);C=((1-t)**2)[:,None]*base+(2*t*(1-t))[:,None]*ctrl+(t**2)[:,None]*punta
    f=perfil(t) if perfil else (1-t**1.7)**.55*.92+.08;P,Nn,Tt=tubo(C,np.stack([ra*f,rb_*f],1),[np.asarray(U,float)]*k,n,cerr)
    tt=np.repeat(t,n);tt=np.concatenate([tt,[0.,1.]]) if cerr else tt;return P,Nn,Tt,tt
def pieza_c(P,Nn,Tt,tt,hueso,tipo,g=0.):
    rb=np.zeros((len(P),4));rb[:,0]=tt;rb[:,1]=g*tt;pieza(P,Nn,Tt,hueso,tipo,None,rb)
# dientes de verdad (zona .92): incisivos juntos en arco, colmillos curvos y gruesos, premolares en cuchilla (antes eran conos finos sueltos)
nv=lambda v:np.asarray(v,float)/np.linalg.norm(v);X1=np.array([1.,0,0]);A_=lambda u,v,x=0:np.array(H(u,v,x))
cincel=lambda t:(1-t**3)**.5*.80+.20;cuchilla=lambda t:1-t*.86
# todos por dentro del borde de los labios (que en la punta de la boca solo mide ~7 mm de ancho) y sujetos por una encia
EN_A,EN_B=[],[]
for sx in(1,-1):
    for x0,u0,w,sl,pf in((.0012,.2342,.0011,.3,cincel),(.0034,.2332,.0011,.9,cincel),(.0056,.2312,.0013,1.6,None)):   # incisivos: 3 por lado, juntos en la punta
        U=nv(X1-G.HA*sl*sx);x=sx*x0;EN_A.append((u0,x));EN_B.append((u0-.0022,x*.93))
        P,Nn,Tt,tt=curvo(A_(u0,ranf(u0)+.0036,x),A_(u0+.0008,ranf(u0)+.0008,x),A_(u0+.0005,ranf(u0)-.0016,x),w,.0010,U,6,8,pf);pieza_c(P,Nn,Tt,tt,'cabeza',.92)
        u1=u0-.0022;x=sx*x0*.93;P,Nn,Tt,tt=curvo(A_(u1,ranf(u1)-.0036,x),A_(u1+.0006,ranf(u1)-.0010,x),A_(u1+.0004,ranf(u1)+.0012,x),w*.9,.0009,U,6,8,pf);pieza_c(P,Nn,Tt,tt,'mandibula',.92)
    a=.2180;x=sx*(semf(a)-.0070);P,Nn,Tt,tt=curvo(A_(a,ranf(a)+.0046,x),A_(a+.0012,ranf(a)-.0012,x),A_(a-.0016,ranf(a)-.0060,x-sx*.0004),.0030,.0022,G.HA,7,12);pieza_c(P,Nn,Tt,tt,'cabeza',.92)          # colmillo de arriba, justo detras de los incisivos
    a=.2245;x=sx*(semf(a)-.0062);P,Nn,Tt,tt=curvo(A_(a,ranf(a)-.0044,x),A_(a+.0010,ranf(a)+.0012,x),A_(a-.0012,ranf(a)+.0056,x+sx*.0003),.0026,.0019,G.HA,7,12);pieza_c(P,Nn,Tt,tt,'mandibula',.92)  # de abajo, delante del de arriba
    for a,al,r in((.128,.0040,.0058),(.150,.0036,.0044),(.170,.0034,.0040),(.190,.0028,.0032)):     # premolares de arriba (el primero, la muela carnicera)
        x=sx*(semf(a)-.0076);P,Nn,Tt,tt=curvo(A_(a,ranf(a)+.0046,x),A_(a+.0006,ranf(a)+.0046-al*.5,x),A_(a+.0012,ranf(a)+.0046-al,x),r,.0015,G.HA,4,8,cuchilla);pieza_c(P,Nn,Tt,tt,'cabeza',.92)
    for a,al,r in((.140,.0040,.0042),(.160,.0038,.0040),(.180,.0034,.0036),(.200,.0028,.0030)):     # de abajo, entre los de arriba y por dentro
        x=sx*(semf(a)-.0080);P,Nn,Tt,tt=curvo(A_(a,ranf(a)-.0042,x),A_(a-.0006,ranf(a)-.0042+al*.5,x),A_(a-.0012,ranf(a)-.0042+al,x),r,.0014,G.HA,4,8,cuchilla);pieza_c(P,Nn,Tt,tt,'mandibula',.92)
# encias: un cordon rosado bajo cada fila de dientes (arriba con el craneo, abajo con la mandibula), del ultimo premolar a la punta
def encia(lado,hueso):
    pts=[]
    for a in np.linspace(.118,.226,10): pts.append(A_(a,ranf(a)+lado*.0036,-(semf(a)-(.0078 if lado>0 else .0090))))
    arco=sorted(EN_A if lado>0 else EN_B,key=lambda q:q[1])
    for u,x in arco: pts.append(A_(u,ranf(u)+lado*.0033,x))
    for a in np.linspace(.226,.118,10): pts.append(A_(a,ranf(a)+lado*.0036,(semf(a)-(.0078 if lado>0 else .0090))))
    C=np.array(pts);P,Nn,Tt=tubo(C,np.tile([.0026,.0020],(len(C),1)),[np.array([0.,1.,0.])]*len(C),8,False)
    w=np.zeros((len(P),len(hu)));w[:,id[hueso]]=1;ra=np.zeros((len(P),3));ra[:,0]=.6;pieza(P,Nn,Tt,w,.75,ra)
encia(1,'cabeza');encia(-1,'mandibula')
# unas negras (zona .97): curvas, mas altas que anchas, salen de encima de cada dedo y la punta, gastada, casi toca el suelo
for s_ in(1,-1):
    for cx,z,hu_ in((.056,.190,'ded'),(.057,-.316,'dedp')):
        l_='I' if s_>0 else 'D'
        for dx,lz,sp in((-.0142,.028,-.003),(-.0050,.040,-.001),(.0050,.040,.001),(.0142,.028,.003)):
            x=cx+dx+sp;b0=np.array([x,.0148,z+lz-.0015]);c0=np.array([x,.0160,z+lz+.0105]);p0=np.array([x+sp*.3,.0032,z+lz+.0152])
            P,Nn,Tt,tt=curvo(b0,c0,p0,.0023,.0034,X1,6,8,lambda t:(1-t**2.2)**.55*.86+.14)
            if s_<0: P[:,0]*=-1;Nn[:,0]*=-1;Tt=Tt[:,::-1]
            P=G.Wf(P).astype(float);pieza_c(P,Nn,Tt,tt,hu_+l_,.97,1.)
# bigotes (vibrisas) finos: en el hocico, sobre los ojos, en la mejilla y bajo la barbilla; nacen en la piel y se curvan
rng=np.random.default_rng(7);uB=(V-G.HO)@G.HA;vB_=(V-G.HO)@G.HV
def sobre_piel(u,v,sx,du=.004,dv=.003,lado=0):
    ok_=np.ones(len(V),bool) if lado==0 else ((vB_-ranf(uB))*lado>.0015)  # labio de arriba (1) o mandibula (-1): un bigote no puede nacer en el otro hueso
    for k in range(6):
        m=(np.abs(uB-u)<du*1.5**k)&(np.abs(vB_-v)<dv*1.5**k)&(V[:,0]*sx>.002)&ok_
        if m.any(): break
    i=np.flatnonzero(m)[np.argmax(np.abs(V[m,0]))];return V[i],N[i]
def bigote(u,v,sx,dir_,lg,hueso,r0=.00026):
    b,nn=sobre_piel(u,v,sx,lado=1 if v>ranf(u) and u>.15 else -1 if hueso=='mandibula' else 0);d=nv(nn*dir_[0]+G.HA*dir_[1]+G.HV*dir_[2]);ca=-G.HV*lg*(.04+.05*rng.random())-G.HA*lg*.06
    P,Nn,Tt,tt=curvo(b-nn*.0006,b+d*lg*.5+ca*.4,b+d*lg+ca,r0,r0,nv(np.cross(d,G.HV)),5,3,lambda t:(1-t)**1.2*.88+.12,False);pieza_c(P,Nn,Tt,tt,hueso,.97,0.)
for sx in(1,-1):
    for u in(.190,.201,.212,.223):
        for j,dv in enumerate((.0040,.0075,.0110)):
            if u>.22 and j==2: continue
            bigote(u+rng.normal(0,.0015),ranf(u)+dv+.0015+rng.normal(0,.0006),sx,(.95,.50,.06-.05*j),.024+.012*(u<.205)+.006*rng.random()-.003*j,'cabeza')
    for u,v in((.084,.0255),(.092,.0262),(.100,.0250)): bigote(u,v,sx,(.55,.45,.75),.018+.006*rng.random(),'cabeza',.00026)   # sobre el ojo
    for u,v in((.070,-.012),): bigote(u,v,sx,(.60,-.35,-.40),.020,'cabeza',.00028)                                        # mejilla
    bigote(.212,-.031,sx*1,(.35,.55,-.75),.011,'mandibula',.00024)                                                       # barbilla

# lengua: con cuerpo (gruesa en el centro, fina en la punta), echada en el suelo de la boca
u0=np.linspace(.095,.226,15);C_=np.array([H(a,np.interp(a,[.098,.15,.2,.262],[-.0258,-.0217,-.0165,-.0107])-np.interp(a,[.095,.2,.226],[.0062,.0060,.0052])) for a in u0]);R_=np.array([[np.interp(a,[.095,.15,.20,.226],[.0110,.0088,.0074,.0046]),np.interp(a,[.095,.15,.21,.226],[.0032,.0038,.0032,.0020])] for a in u0]);P,Nn,Tt=tubo(C_,R_,[np.array([1.,0,0])]*15,18)  # lengua entre las dos filas de dientes y por detras de los incisivos (antes era mas ancha y los dientes la atravesaban)
s=(P-G.HO)@G.HA;w=np.zeros((len(P),len(hu)));c=cadena_z(s,[.150,.205],.03)
for a,k in zip(c,['lengua1','lengua2','lengua3']): w[:,id[k]]=a
rb=np.zeros((len(P),4));rb[:,0]=1;pieza(P,Nn,Tt,w,.75,None,rb)  # rb.r=1: lengua (el sombreador la distingue del saco)
# collar ancho de galgo: cinta que abraza el cuello
SC=Forma();SC.ops=[o for o in S.ops if o[4] in('cuello','tronco')]
c0=np.array(J['cue2'])*.42+np.array(J['cue3'])*.58;ej=np.array(J['cue3'])-np.array(J['cue2']);ej/=np.linalg.norm(ej);up=np.cross(ej,[1,0,0]);na=26;fil=[(-.021,.0004),(-.021,.0034),(-.007,.0044),(.007,.0044),(.021,.0034),(.021,.0004)];P=[]
for a,g in fil:
    for k in range(na):
        an=2*np.pi*k/na;dr=np.array([np.cos(an),0,0])+up*np.sin(an);o=c0+ej*a*(1.25 if np.sin(an)>0 else .85);t=np.linspace(.01,.11,200);q=o+t[:,None]*dr;f_=SC.eval(q.astype(F));i=np.argmax(f_>0);P.append(o+dr*(t[i]+g+.0015))
Tt=[]
for i in range(len(fil)-1):
    for k in range(na): a=i*na+k;b=i*na+(k+1)%na;Tt+=[[a,a+na,b],[b,a+na,b+na]]
P=np.array(P);Tt=np.array(Tt);Nn=normales(P,Tt);out=((P-c0)*Nn).sum()
if out<0: Tt=Tt[:,::-1];Nn=-Nn
w=np.zeros((len(P),len(hu)));w[:,id['cue2']]=.5;w[:,id['cue3']]=.5;pieza(P,Nn,Tt,w,.5)
# anilla (atras-arriba, donde engancha la trailla)
an=c0+up*(-1 if up[1]<0 else 1)*0;top=max(range(na),key=lambda k:P[2*na+k][1]);ce=P[2*na+top]+np.array([0,.012,-.006]);tt_=np.linspace(0,2*np.pi,15);d1=np.array([0,.012,-.006]);d1/=np.linalg.norm(d1);C_=np.array([ce+(np.cos(a)*d1+np.sin(a)*np.array([1.,0,0]))*.0105 for a in tt_]);P,Nn,Tt=tubo(C_,np.full((15,2),.0016),[np.cross(d1,[1.,0,0])]*15,6,False);w=np.zeros((len(P),len(hu)));w[:,id['cue2']]=.5;w[:,id['cue3']]=.5;pieza(P,Nn,Tt,w,1.)
import os;R=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
r4=lambda p:[round(float(q),4) for q in p]
from comun import junta
junta(R+r'\galgo.glb',hu,piezas,{'anilla':r4(ce),'boca':r4(H(.225,-.018)),'nariz':r4(J['nariz']),'oreja':r4(J['oreja_fin']),'cola':r4(J['cola_fin'])},'galgo',.050,1)
