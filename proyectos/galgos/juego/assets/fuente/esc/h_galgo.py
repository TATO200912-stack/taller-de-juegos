from hornear import *
import galgo as G,sys
S,J,H=G.S,G.J,G.H;d=np.load('galgo_alta.npz');V=d['V'].astype(float);T=d['T']
dt=dist(S,V,lambda o:o[6]) 
fijo=1-paso(np.minimum.reduce([dt['trufa'],dt['rim'],dt['una'],dt['boca']]),.0,.004)*.9;fijo=np.minimum(fijo,.8)
V=suaviza(V,T,12,fijo);N=normales(V,T);tri=int(sys.argv[1]) if len(sys.argv)>1 else 14000
UC=.100;RU=[.100,.110,.128,.15,.2,.262];RV=[-.0259,-.0256,-.0251,-.0218,-.0166,-.0108];RG=[.0007,.0016,.0019,.0019,.0019,.0019]
uh=(V-G.HO)@G.HA;vh=(V-G.HO)@G.HV;fija=(uh>UC-.004)&(uh<.266)&(np.abs(vh-np.interp(uh,RU,RV))<np.interp(uh,RU,RG)+.0035)&(np.abs(V[:,0])<.05)&(V[:,1]>.6)  # los labios con toda la resolucion: bordes limpios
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
import os as _os;tau={'tronco':.012,'cuello':.012,'fem':float(_os.environ.get('TF','.012')),'hum':float(_os.environ.get('TH','.012')),'esc':.014}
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
import os as _os;AX_IT=int(_os.environ.get('AX_IT','20'));AX_K=float(_os.environ.get('AX_K','3'))
for pata,cuerpo in((('humI','humD','escI','escD'),('tor1','tor2','cuerpo')),(('femI','femD'),('pelvis','lum1','cuerpo'))):
    a_=W[:,[id[k] for k in pata]].sum(1);b_=W[:,[id[k] for k in cuerpo]].sum(1);m_=np.clip(np.minimum(a_,b_)*AX_K,0,1);m_=np.clip(difunde(m_[:,None],T,8,n)[:,0]*2,0,1)*(y<.62)
    if AX_IT: W=W*(1-m_[:,None])+difunde(W,T,AX_IT,n)*m_[:,None]
# el suelo del pecho entre los codos va con el esternon (antes lo arrastraban los humeros y se arrugaba al llevar las manos atras);
# la ijada delante del muslo y la ingle, a medias con la pelvis y el lomo
AXX=float(_os.environ.get('AXX','.042'));IJ=float(_os.environ.get('IJ','.5'));ING=float(_os.environ.get('ING','.03'))
tro=np.zeros_like(W)
for w_,k in zip(cadena_z(z,[-.215,-.125,.000,.110],.075),['pelvis','lum1','cuerpo','tor1','tor2']): tro[:,id[k]]=w_
pec=(1-paso(np.abs(x),AXX-.024,AXX))*paso(z,.06,.10)*(1-paso(z,.31,.35))*(1-paso(y,.47,.53))
ij=np.maximum(IJ*paso(y,.47,.53)*paso(z,-.27,-.21)*(1-paso(z,-.14,-.10)),(1-paso(np.abs(x),ING*.3,ING))*paso(y,.44,.50)*paso(z,-.30,-.24)*(1-paso(z,-.14,-.10))) if IJ>0 else np.zeros(n)
for ks,f_ in((('humI','humD','escI','escD'),pec),(('femI','femD'),ij)):
    ix=[id[k] for k in ks];q_=W[:,ix]*f_[:,None];W[:,ix]-=q_;W+=tro*q_.sum(1,keepdims=True)
W=difunde(W,T,2,n)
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
hen=(np.abs(v0_-ran)<g2+.0006)&(u_>UC-.006)&(u_<.262)&(np.abs(x)<semi-.0015);cruza|=hen[T].all(1);T=T[~cruza];print('boca: triangulos cortados',int(cruza.sum()))  # tambien las paredes y el fondo de la ranura (el fondo hacia la cuna oscura de la comisura)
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
u0=np.linspace(UC-.004,.246,19);C_=np.array([H(a,ranf(a)) for a in u0]);R_=np.array([[max(.004,semf(a)-.0035)*np.interp(a,[UC-.004,UC+.02],[.72,1.]),np.interp(a,[UC-.004,UC+.012,.2,.246],[.009,.013,.010,.005])] for a in u0]);P,Nn,Tt=tubo(C_,R_,[np.array([1.,0,0])]*19,32)
Tt=Tt[:,::-1];Nn=-Nn  # se ve por dentro
sv=(P-G.HO)@G.HV-np.array([ranf(a) for a in (P-G.HO)@G.HA]);w=np.zeros((len(P),len(hu)));km=1-paso(sv,-.0022,.0022);w[:,id['mandibula']]=km;w[:,id['cabeza']]=1-km
ra=np.zeros((len(P),3));ra[:,0]=paso(np.abs(sv),.0006,.0045);ra[:,2]=sv>0  # r: 0 en la banda que se estira (pared del fondo, en sombra), 1 en paladar y suelo; b: paladar
uP=(P-G.HO)@G.HA;atras=(uP[Tt]<UC+.006).all(1);n_=len(P)
P=np.concatenate([P,P]);Nn=np.concatenate([Nn,-Nn]);Tt=np.concatenate([Tt,Tt[atras][:,::-1]+n_]);w=np.concatenate([w,w]);ra2=ra.copy();ra2[:,1]=1;ra=np.concatenate([ra,ra2]);pieza(P,Nn,Tt,w,.75,ra)  # la comisura (atras) se ve por las dos caras; delante se ve el interior y los dientes
# dientes: colmillos y pocos incisivos, blancos y separados (zona .92)
def diente(base,punta,r,hueso):
    P,Nn,Tt=tubo(np.array([base,(base*.4+punta*.6),punta]),np.array([[r,r],[r*.7,r*.7],[r*.12,r*.12]]),[np.array([1.,0,0])]*3,8);pieza(P,Nn,Tt,hueso,.92)
for sx in(1,-1):
    a=.204;x_=sx*(semf(a)-.0055);diente(np.array(H(a,ranf(a)+.0045,x_)),np.array(H(a+.002,ranf(a)-.0060,x_)),.0021,'cabeza')        # colmillo de arriba
    a=.214;x_=sx*(semf(a)-.0065);diente(np.array(H(a,ranf(a)-.0045,x_)),np.array(H(a-.001,ranf(a)+.0055,x_)),.0019,'mandibula')     # colmillo de abajo
    for a,dx in((.236,.0028),(.233,.0068)):
        x_=sx*dx;diente(np.array(H(a,ranf(a)+.0030,x_)),np.array(H(a+.001,ranf(a)-.0018,x_)),.0011,'cabeza')                    # incisivos de arriba
        diente(np.array(H(a-.002,ranf(a)-.0030,x_*.9)),np.array(H(a-.001,ranf(a)+.0016,x_*.9)),.0010,'mandibula')               # de abajo
    for a,al,r in((.128,.0042,.0016),(.147,.0036,.0014),(.164,.0034,.0013),(.180,.0030,.0012),(.193,.0026,.0011)):     # premolares de arriba (el primero, la muela carnicera)
        x_=sx*(semf(a)-.0068);diente(np.array(H(a,ranf(a)+.0030,x_)),np.array(H(a+.0015,ranf(a)+.0030-al,x_)),r,'cabeza')
    for a,al,r in((.120,.0034,.0015),(.138,.0032,.0013),(.156,.0031,.0012),(.172,.0029,.0012),(.188,.0026,.0011)):     # de abajo, entre los de arriba
        x_=sx*(semf(a)-.0072);diente(np.array(H(a,ranf(a)-.0030,x_)),np.array(H(a-.0012,ranf(a)-.0030+al,x_)),r,'mandibula')
# lengua: con cuerpo (gruesa en el centro, fina en la punta), echada en el suelo de la boca
u0=np.linspace(.095,.236,15);C_=np.array([H(a,np.interp(a,[.098,.15,.2,.262],[-.0258,-.0217,-.0165,-.0107])-np.interp(a,[.095,.2,.236],[.0062,.0058,.0045])) for a in u0]);R_=np.array([[np.interp(a,[.095,.15,.21,.236],[.012,.0115,.0105,.006]),np.interp(a,[.095,.15,.21,.236],[.0032,.0040,.0034,.0022])] for a in u0]);P,Nn,Tt=tubo(C_,R_,[np.array([1.,0,0])]*15,18)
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
