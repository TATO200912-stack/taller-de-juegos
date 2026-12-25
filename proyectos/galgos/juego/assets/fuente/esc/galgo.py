from sdf import *
import time,json,sys
S=Forma();J={}
def L(*p): return p
X=(1,0,0)
# ---- articulaciones (reposo, metros, mira a +z). Lado izquierdo x>0
J.update(pelvis=(0,.618,-.285),lum1=(0,.640,-.185),lum2=(0,.648,-.080),tor1=(0,.640,.030),tor2=(0,.625,.130),
 cue1=(0,.615,.225),cue2=(0,.705,.300),cue3=(0,.780,.348),cabeza=(0,.842,.385),
 esc=(.034,.640,.150),hum=(.056,.492,.268),rad=(.060,.354,.162),car=(.056,.138,.176),ded=(.056,.040,.190),
 fem=(.050,.572,-.288),tib=(.064,.392,-.180),met=(.058,.186,-.326),dedp=(.057,.042,-.316))
HA=np.array([0,-.30,.954]);HA/=np.linalg.norm(HA);HV=np.array([0,HA[2],-HA[1]]);HO=np.array(J['cabeza'])
def H(u,v,x=0): return tuple(HO+HA*u+HV*v+np.array([x,0,0]))
RH=np.array([[1,0,0],HV,HA])  # filas: x, arriba, adelante
# ---- tronco: caja toracica honda en quilla, lomo arqueado, vientre recogido
# Galgo espanol: pecho en quilla que llega al codo pero estrecho y poco hondo, costillar largo y plano, cintura muy recogida
S.loft(((0,0,0),(0,0,1),(0,1,0)),[(-.365,.612,.545,.029),(-.33,.642,.540,.042),(-.28,.669,.542,.050),(-.21,.690,.553,.050),(-.14,.700,.566,.047),(-.07,.697,.548,.050),(0,.686,.510,.056),(.06,.677,.466,.060),(.12,.674,.432,.061),(.18,.672,.420,.055),(.235,.648,.442,.048),(.272,.612,.468,.038),(.293,.585,.485,.026),(.305,.555,.494,.011),(.308,.535,.505,.003)],hueso='tronco',huevo=.28)
S.elip((.024,.655,-.255),(.028,.026,.055),.03,'tronco')               # punta del anca
S.elip((0,.512,.278),(.015,.030,.016),.03,'tronco')                      # punta del esternon (poco saliente)
S.elip((0,.500,.266),(.011,.026,.010),.015,'tronco')
# ---- cuello largo y arqueado
S.cadena([(0,.590,.205),(0,.655,.272),(0,.728,.322),(0,.800,.360),(0,.846,.392)],[.092,.069,.054,.046,.040],.035,'cuello',X,.70)
S.cono((.016,.63,.285),(.020,.80,.372),.026,.020,.022,'cuello')      # esternocefalico
S.cono((0,.62,.315),(0,.775,.382),.016,.015,.025,'cuello')           # traquea
# ---- cabeza: craneo estrecho, sin apenas stop, hocico largo
hd=(HO,HA,HV)
S.loft(hd,[(-.020,.016,-.016,.018),(.0,.031,-.034,.033),(.035,.0385,-.046,.0375),(.065,.0372,-.047,.0378),(.092,.0305,-.041,.0318),(.115,.0248,-.0330,.0262),(.150,.0210,-.0255,.0226),(.190,.0190,-.0210,.0212),(.222,.0178,-.0172,.0205),(.240,.0142,-.0135,.0166),(.247,.008,-.007,.009)],.018,'cabeza',expo=2.3)
S.elip(H(.050,-.017,.030),(.015,.026,.033),.018,'cabeza',RH)            # masetero
S.cono(H(.070,-.022,.030),H(.118,-.026,.0255),.010,.007,.012,'cabeza')    # mejilla sobre la mandibula
S.cono(H(.040,.004,.040),H(.088,-.004,.034),.0065,.006,.012,'cabeza')   # arco cigomatico
S.cono(H(.080,.0255,.0205),H(.104,.0215,.0225),.0092,.0068,.010,'cabeza')     # arco superciliar: el ojo queda hundido
S.elip(H(.242,.0065,0),(.0138,.0112,.0136),.006,'cabeza',RH,tag='trufa')
for u,v,x in((.030,.030,.0),(.055,.0305,.0)): S.elip(H(u,v,x),(.010,.0085,.022),.015,'cabeza',RH)
# ojo: cuenca, parpados
S.elip(H(.095,.0125,.0335),(.0075,.0070,.0105),.006,'cabeza',RH,'r')
# ojo: globo algo aplastado que llena la abertura almendrada; los parpados, finos, lo abrazan (h_galgo.py hace el globo con estos mismos datos)
OJ_L0=np.array(H(.0950,.0122,.0312))                       # centro de la abertura, en el plano de los parpados
OJ_N=HA*.36+np.array([.93,0,0]);OJ_N/=np.linalg.norm(OJ_N)  # mira adelante y afuera
OJ_U=HA-OJ_N*(OJ_N@HA);OJ_U/=np.linalg.norm(OJ_U);OJ_V=np.cross(OJ_N,OJ_U);OJ_V*=np.sign(OJ_V@HV)
OJ_ABC=(.0115,.0076,.0075);OJ_P=.0030                      # semiejes (largo, alto, hondo) y lo que asoma el globo por delante de los parpados
OJ_C=OJ_L0-OJ_N*(OJ_ABC[2]-OJ_P)
def ojo_sup(du,dv):
    a,b,c=OJ_ABC;w=c*np.sqrt(max(0.,1-(du/a)**2-(dv/b)**2));return OJ_C+OJ_U*du+OJ_V*dv+OJ_N*w
# abertura: rabillo (hacia la oreja, du<0) algo mas alto, lagrimal (hacia la trufa) bajo y en punta
OJ_SUP=[(-.0090,.0010),(-.0040,.0049),(.0030,.0046),(.0090,-.0012)];OJ_INF=[(-.0090,.0010),(-.0030,-.0037),(.0035,-.0042),(.0090,-.0012)]
def _fuera(du,dv,d=.0013): l=np.hypot(du,dv);return du*(1+d/l),dv*(1+d/l)   # el tubo del parpado, con su borde de dentro en la abertura
for pts,R in((OJ_SUP,[.0017,.0021,.0021,.0016]),(OJ_INF,[.0017,.0019,.0019,.0016])): S.cadena([tuple(ojo_sup(*_fuera(du,dv))+OJ_N*.0005) for du,dv in pts],R,.0025,'cabeza',tag='rim')  # finos pero que la malla (3 mm) aun resuelva
S.elip(H(.2530,.0075,.0068),(.0024,.0028,.0058),.0025,'cabeza',RH,'r')     # ollares
# mandibula con boca de verdad: ranura
S.cadena([H(.050,-.034),H(.100,-.0330),H(.150,-.0275),H(.200,-.0225),H(.228,-.0190)],[.0215,.0190,.0160,.0138,.0108],.014,'mandibula',X,1.0,tag='jaw')
S.loft((np.array(H(0,0)),HA,HV),[(.100,-.0252,-.0266,.05),(.110,-.0240,-.0272,.05),(.128,-.0232,-.0270,.05),(.150,-.0199,-.0237,.05),(.200,-.0147,-.0185,.05),(.262,-.0089,-.0127,.05)],.0012,None,'r',tag='boca',expo=6)
# ---- orejas en rosa: nacen altas y atras, dobladas hacia atras y afuera
def oreja():
    P=[H(.030,.020,.026),H(.021,.036,.038),H(.004,.045,.049),H(-.020,.041,.057),H(-.044,.026,.060),H(-.064,.008,.058)]
    S.cadena(P,[.0145,.0200,.0235,.0220,.0165,.0060],.010,'oreja',(.70,.70,-.05),.17,tag='oreja',suave=8)
    S.elip(H(.030,.036,.0405),(.0050,.0095,.0085),.006,'oreja',RH,'r',tag='pabellon')
oreja()
# ---- mano (pata delantera)
S.cadena([(.024,.640,.140),(.038,.580,.195),(.049,.505,.250)],[.026,.040,.034],.040,'esc',(1,0,.35),.55)   # escapula y espinosos
S.cono((.041,.625,.155),(.053,.530,.240),.006,.006,.022,'esc')                        # espina de la escapula
S.cadena([(.040,.590,.100),(.052,.490,.120),(.060,.390,.145)],[.038,.047,.022],.032,'hum',(1,0,.1),.44)      # triceps largo
S.cono((.056,.505,.235),(.064,.390,.160),.031,.021,.022,'hum',(1,0,.2),.62)     # triceps lateral / humero
S.elip((.046,.488,.258),(.017,.034,.030),.040,'hum')                                     # encuentro
S.cono((.016,.452,.246),(.040,.422,.192),.016,.013,.028,'tronco')                      # pectoral
S.elip((.027,.478,.256),(.014,.032,.012),.016,'tronco')                                   # pectoral descendente
S.elip((0,.532,.296),(.012,.018,.013),.012,'tronco')                                    # manubrio del esternon, entre las espaldillas
S.cono(J['rad'],(.063,.372,.136),.0185,.0105,.012,'rad')                              # olecranon
S.cadena([(.060,.362,.166),(.0605,.310,.170),(.0585,.230,.174),(.0565,.165,.176),J['car']],[.0275,.0285,.0200,.0152,.0158],.018,'rad',X,.80)
S.cono((.062,.345,.180),(.059,.245,.184),.0165,.008,.014,'rad')                        # extensor
S.elip((.056,.139,.178),(.0150,.0200,.0165),.014,'car')
S.elip((.057,.121,.160),(.0065,.0085,.0070),.008,'car',tag='alm')
S.cono((.056,.135,.176),(.056,.050,.188),.0122,.0135,.010,'car',X,1.05)
S.cono((.0425,.112,.172),(.0415,.094,.178),.0045,.0035,.005,'car')                      # espolon
def pie(cx,z,hu,j,pos):
    k=.0022
    S.elip((cx,.030,z+.004),(.0140,.016,.017),.008,hu)
    S.elip((cx,.0105,z+.006),(.0118,.0088,.0118),.004,hu,tag='alm')
    for i,(dx,lz,sp) in enumerate(((-.0142,.028,-.003),(-.0050,.040,-.001),(.0050,.040,.001),(.0142,.028,.003))):
        x=cx+dx
        S.cadena([(x*.35+cx*.65,.040,z),(x,.0325,z+lz*.50),(x+sp*.5,.0200,z+lz*.88),(x+sp,.0118,z+lz)],[.0092,.0085,.0078,.0072],k,hu)
        S.elip((x+sp*.8,.0062,z+lz*.90),(.0058,.0062,.0090),.003,hu,tag='alm')
        S.cadena([(x+sp,.0130,z+lz+.004),(x+sp,.0110,z+lz+.0105),(x+sp,.0050,z+lz+.0140)],[.0032,.0027,.0014],.0015,hu,tag='una')
pie(.056,.190,'ded',J['ded'],0)
# ---- pata trasera: gran muslo, corvejon marcado
S.cadena([(.030,.610,-.300),(.044,.520,-.268),(.057,.425,-.212),(.060,.370,-.215)],[.053,.063,.043,.024],.040,'fem',(1,0,.15),.46)        # biceps femoral
S.cadena([(.026,.575,-.352),(.038,.500,-.330),(.050,.400,-.262)],[.032,.037,.019],.032,'fem',(1,0,.1),.62)          # semitendinoso
S.cadena([(.040,.590,-.240),(.050,.510,-.212),(.061,.425,-.178)],[.034,.042,.027],.032,'fem',(1,0,-.2),.58)        # cuadriceps
S.elip((.034,.612,-.292),(.030,.040,.062),.030,'tronco')                                  # gluteo
S.cono((.036,.530,-.200),(.054,.440,-.172),.016,.014,.040,'fem')                        # pliegue de la babilla
S.elip((.0635,.400,-.166),(.0185,.0215,.0165),.018,'tib')                                 # rotula
S.cadena([(.063,.385,-.182),(.062,.330,-.222),(.060,.260,-.272),(.0585,.200,-.316)],[.0275,.0245,.0155,.0125],.020,'tib',X,.78)
S.cadena([(.062,.392,-.220),(.063,.345,-.246),(.0615,.290,-.284),(.060,.248,-.322)],[.0250,.0275,.0150,.0070],.016,'tib',X,.66)  # gemelo
S.cadena([(.061,.300,-.281),(.060,.250,-.322),(.059,.214,-.350)],[.0085,.0058,.0072],.008,'tib')                                   # tendon de Aquiles
S.cadena([(.0615,.318,-.262),(.0602,.268,-.292),(.0592,.226,-.326)],[.0150,.0155,.0120],.012,'tib',X,.42)  # piel entre el tendon y la tibia: sin hueco
S.elip(J['met'],(.0132,.0190,.0145),.014,'met')
S.cono((.058,.188,-.332),(.059,.212,-.350),.0110,.0088,.010,'met')                        # punta del corvejon
S.cono((.0585,.188,-.333),(.057,.050,-.319),.0122,.0130,.010,'met',X,1.0)
S.cono((.0585,.200,-.345),(.057,.120,-.334),.0072,.0070,.008,'met')
pie(.057,-.316,'dedp',J['dedp'],1)
# ---- cola larga y baja
COLA=[(0,.612,-.352),(0,.560,-.402),(0,.490,-.436),(0,.410,-.454),(0,.330,-.464),(0,.258,-.482),(0,.205,-.520),(0,.186,-.572)]
S.cadena(COLA,[.0225,.0165,.0132,.0112,.0095,.0078,.0060,.0036],.022,'cola')
for i,c in enumerate(COLA[:-1]): J['cola%d'%(i+1)]=c
J['cola_fin']=COLA[-1];J['mandibula']=H(.052,-.018);J['oreja1']=H(.022,.030,.032);J['oreja2']=H(-.004,.054,.055);J['oreja_fin']=H(-.066,.002,.066);J['nariz']=H(.255,0);J['ojo']=H(.0950,.0120,.0213);J['lengua']=H(.115,-.024)
# ---- proporciones del galgo espanol (deformacion del espacio): tronco 3 cm mas largo (entre la cruz y el lomo)
# y patas 1,5 cm mas cortas (por debajo del codo y la babilla). La cabeza y el cuello solo se trasladan.
DZ,Z0,Z1=.030,-.140,.080;Y0,Y1,KY=.060,.460,.9625;DY=(Y1-Y0)*(1-KY);SZ=(Z1-Z0+DZ)/(Z1-Z0)
def Wf(p):
    p=np.array(p,float);x,y,z=p[...,0],p[...,1],p[...,2]
    y2=np.where(y<Y0,y,np.where(y<Y1,Y0+(y-Y0)*KY,y-DY));z2=np.where(z>Z1,z,np.where(z>Z0,Z1+(z-Z1)*SZ,z-DZ))
    return np.stack([x,y2,z2],-1)
def Wi(p):
    x,y,z=p[:,0],p[:,1],p[:,2];Y1w=Y0+(Y1-Y0)*KY;Z0w=Z1+(Z0-Z1)*SZ
    y2=np.where(y<Y0,y,np.where(y<Y1w,Y0+(y-Y0)/KY,y+DY));z2=np.where(z>Z1,z,np.where(z>Z0w,Z1+(z-Z1)/SZ,z+DZ))
    return np.stack([x,y2,z2],1).astype(F)
def _envuelve(o):
    fn,a,b=o[0],o[1],o[2];c=Wf(np.array([a,b]));return ((lambda p,fn=fn:fn(Wi(p))),np.minimum(c[0],c[1]).astype(F),np.maximum(c[0],c[1]).astype(F))+tuple(o[3:])
S.ops=[_envuelve(o) for o in S.ops]
J={k:tuple(map(float,Wf(v))) for k,v in J.items()};COLA=[tuple(map(float,Wf(c))) for c in COLA]
HO=HO+np.array([0,-DY,0])   # H() da ya los puntos de la cabeza en el espacio deformado
if __name__=='__main__':
    h=float(sys.argv[1]) if len(sys.argv)>1 else .003
    t=time.time();V,T=malla(S,(-.13,-.01,-.64),(.13,.94,.68),h);print('malla',len(V),len(T),round(time.time()-t,1))
    N=S.grad(V).astype(F);A=ao(S,V,N);print('ao',round(time.time()-t,1));np.savez('galgo_alta.npz',V=V,T=T,N=N,A=A);json.dump({k:list(map(float,v)) for k,v in J.items()},open('galgo_j.json','w'))
