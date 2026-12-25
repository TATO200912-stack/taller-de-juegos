// ===================== PELAJE (calculado en el sombreador a partir de la postura de reposo: sin texturas) =====================
export const PELAJES = ['barcino', 'negro', 'canela', 'blanco', 'berrendo'];
// El galgo se alargó (tronco +3 cm) y se bajó (patas -1,5 cm) deformando el espacio en galgo.py. Las reglas por posición de reposo
// (pelaje, surcos, boca, ojos, piel suelta, pelo) siguen en las coordenadas de diseño: desW pasa de la postura de reposo real a ellas.
const DESW_GLSL = 'vec3 desW(vec3 p){float y=p.y<.06?p.y:(p.y<.445?.06+(p.y-.06)/.9625:p.y+.015);float z=p.z>.08?p.z:(p.z>-.17?.08+(p.z-.08)/1.13636364:p.z+.03);return vec3(p.x,y,z);}';
const desW = p => ({ x: p.x, y: p.y < .06 ? p.y : p.y < .445 ? .06 + (p.y - .06) / .9625 : p.y + .015, z: p.z > .08 ? p.z : p.z > -.17 ? .08 + (p.z - .08) / 1.13636364 : p.z + .03 });
const RUIDO = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
// ruido de valor leído de una textura 3D (una lectura en vez de ocho hashes): el sombreador compila varias veces más rápido
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uRuidoA,(i+f+.5)*(1./64.),0.).r;}
float fb(vec3 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;
const PELO_GALGO = `
float gPx;float gHe; // tamaño del píxel en la piel y hebra fina: lo que no cabe en un píxel se apaga, no parpadea
float ve(vec3 p,float f){return .5+(vn(p)-.5)*smoothstep(1.1,.35,gPx*f);}
vec3 canela(vec3 p,float n){ // de arena clara a rojo oscuro, con lomo tostado y costados más claros
  vec3 a=uTono<.5?mix(vec3(.47,.31,.165),vec3(.38,.195,.080),uTono*2.):mix(vec3(.38,.195,.080),vec3(.215,.080,.030),uTono*2.-1.);
  float lomo=smoothstep(.52,.69,p.y)*(1.-smoothstep(.34,.42,p.z));a*=.64+.24*vn(p*5.+uSem)+.20*n;a=mix(a,a*vec3(.62,.56,.52),lomo*(.30+.45*fract(uSem*9.1)));return mix(a,a*1.18+vec3(.035,.024,.013),smoothstep(.44,.18,p.y)*.55);
}
// mechones oscuros alargados: c cruza la franja, a corre a lo largo
float franja(float c,float a,float x,float s,float dn){c+=.0030*(gHe-.5)+.007*(vn(vec3(c*22.,a*15.,x+s*3.))-.5);a+=.008*(gHe-.5);
  float f1=.5+(vn(vec3(c*118.,a*17.+s*7.,x))-.5)*smoothstep(1.7,.65,gPx*118.),f2=ve(vec3(c*230.+9.,a*30.,x*2.+s*3.),230.),z=vn(vec3(c*15.+s*9.,a*11.,x+4.)),d=dn+(z-.5)*.62;
  return clamp(smoothstep(.54,.80,f1+d+(gHe-.5)*.26)*.80+smoothstep(.58,.84,f2+d*.95+(gHe-.5)*.30)*.60,0.,1.);}
vec3 barcino(vec3 p,float s,vec4 rb){
  // franjas verticales finas y rotas que bajan con las costillas; mechones sueltos, nunca líneas continuas
  float n=fb(p*7.+s*13.),pata=smoothstep(.41,.33,p.y),cue=smoothstep(.655,.70,p.y)*smoothstep(.18,.24,p.z),cab=smoothstep(.35,.41,p.z)*smoothstep(.705,.735,p.y),mus=smoothstep(-.125,-.175,p.z)*(1.-pata),x=p.x*4.;
  float dn=mix(-.10,.15,uVeta)+.07*smoothstep(.45,.62,p.y)-.30*rb.b,tr=(1.-mus)*(1.-cue)*(1.-pata),f=0.;
  if(tr>.01)f+=tr*franja(p.z+.24*(p.y-.6),p.y,x,s,dn);if(mus>.01)f+=mus*franja(p.z*.86+.46*(p.y-.5),p.y*.9-p.z*.4,x,s+.3,dn+.01);if(cue>.01)f+=cue*(1.-pata)*franja(p.y*.62+p.z*.78,p.y*.78-p.z*.62,x,s+.6,dn-.06-.22*cab);if(pata>.01)f+=pata*franja(p.y+.3*p.z,p.z*1.4+p.x,x,s+.9,dn-.20*(1.-.5*uVeta))*.7;
  vec3 b=canela(p,n);b=mix(b,b*.55,smoothstep(.62,.70,p.y)*.35*(1.-cab));return mix(b,mix(vec3(.060,.034,.020),vec3(.022,.015,.012),uVeta),f*mix(.66,.90,uVeta));
}
// surcos entre músculos (z,y en reposo): espaldilla, tríceps, pecho, arco de las costillas, lomo, muslo, pierna y cuello
float sg(vec2 q,vec4 s,float w){vec2 a=q-s.xy,b=s.zw-s.xy;float h=clamp(dot(a,b)/dot(b,b),0.,1.);float d=length(a-b*h)/w;return exp(-d*d)*smoothstep(0.,.18,h)*smoothstep(1.,.82,h);}
float surcos(vec3 p,vec3 n){vec2 q=p.zy;float l=smoothstep(.25,.6,abs(n.x))*smoothstep(.015,.035,abs(p.x));if(l<.01)return 0.;
  float g=sg(q,vec4(.200,.632,.284,.500),.011)+sg(q,vec4(.090,.600,.074,.490),.012)+sg(q,vec4(.074,.505,.122,.392),.011)+.9*sg(q,vec4(.205,.520,.150,.398),.010)+.7*sg(q,vec4(.272,.452,.170,.385),.012)+.6*sg(q,vec4(.045,.470,-.110,.578),.017)+.5*sg(q,vec4(.030,.655,-.190,.664),.012)
   +sg(q,vec4(-.240,.612,-.186,.418),.011)+.9*sg(q,vec4(-.318,.605,-.252,.408),.011)+.8*sg(q,vec4(-.205,.650,-.160,.500),.013)+.8*sg(q,vec4(-.222,.372,-.300,.235),.007)+.7*sg(q,vec4(.163,.335,.177,.195),.006)+.8*sg(q,vec4(.275,.590,.386,.795),.011);
  return min(g,1.2)*l;}
vec3 pelo(vec3 p,vec4 rb,int t,float s,out float bl){
  bl=0.;vec3 c;float n=fb(p*6.+s*3.),q=fract(s*7.13);gPx=max(length(dFdx(p)),length(dFdy(p)));
  gHe=ve(vec3(p.x*640.,p.y*460.+p.z*150.,p.z*105.-p.y*70.),640.)*.6+ve(vec3(p.x*300.,p.y*210.+p.z*70.+5.,p.z*52.-p.y*34.),300.)*.4;
  if(t==0)c=barcino(p,s,rb);else if(t==1){c=mix(vec3(.0100,.0092,.0092),vec3(.026,.019,.015),n*(.5+uTono));c=mix(c,vec3(.046,.026,.016),uTono*.55*smoothstep(.62,.40,p.y)*n);}else c=canela(p,n);
  if(t!=1){ // vientre, garganta y cara interna claros; máscara oscura que se difumina; antifaz, cejas claras y orejas tostadas
    float ax_=smoothstep(.08,.15,p.z)*smoothstep(.33,.26,p.z)*smoothstep(.28,.35,p.y)*smoothstep(.56,.47,p.y); // axila: sin la mancha clara que parecía un agujero
    c=mix(c,vec3(.56,.42,.28),smoothstep(.15,.95,rb.b)*.62*(1.-step(.70,p.y)*smoothstep(.44,.47,p.z))*(1.-.85*ax_));float mq=mix(.35,1.,fract(s*3.31)),dx=abs(p.x);float cara=smoothstep(.745,.775,p.y)*smoothstep(.40,.44,p.z);
    c=mix(c,vec3(.020,.014,.012),smoothstep(.28,.95,rb.r+(n-.5)*.35+(gHe-.5)*.15)*.86*mq);vec2 oj=vec2((p.z-.482)*.9,p.y-.822);float od=length(oj);c=mix(c,vec3(.030,.020,.016),cara*smoothstep(.026,.013,od)*.75*mq*smoothstep(.012,.022,dx));
    c=mix(c,c*1.35+vec3(.05,.035,.02),cara*smoothstep(.012,.004,length(vec2(p.z-.478,p.y-.846)))*.6);c=mix(c,c*.42,smoothstep(.040,.050,dx)*smoothstep(.805,.83,p.y)*smoothstep(.465,.435,p.z)*(.45+.4*q));c=mix(c,c*1.16+.012,cara*smoothstep(.80,.775,p.y)*(1.-rb.r)*.6);}
  // blanco: 0 nada · 0,1-0,3 pies, pecho y punta de la cola · 0,45-0,9 berrendo con manchas propias · 1 blanco entero
  float ho=(gHe-.5),cal=p.y+.020*(n-.5)*2.+.010*ho,alt=uBlanco<.4?uBlanco*.62*(.6+.8*fract(s*11.7+step(0.,p.x)*.37+step(0.,p.z)*.61)):.30;float w=smoothstep(alt+.014,alt-.014,cal)*step(.03,uBlanco);
  w=max(w,smoothstep(1.02-uBlanco*1.6,1.24-uBlanco*1.6,rb.b+(n-.5)*.35+ho*.12)*step(.30,p.y)*smoothstep(.70,.55,p.y)*smoothstep(.13,.18,p.z)*step(.06,uBlanco));w=max(w,smoothstep(.2,.8,rb.a+ho*.3)*step(.12,uBlanco));
  float cr=smoothstep(.80,.83,p.y+.02*(n-.5))*step(.33,p.z),lista=cr*smoothstep(.016+uBlanco*.02,.004,abs(p.x)+.006*(n-.5)+.004*ho)*step(.22,uBlanco)*step(.35,fract(s*5.9));w=max(w,lista);
  if(uBlanco>.4){float m=vn(vec3(p.x*(2.2+2.*fract(s*3.1))+s*7.,p.y*3.4,p.z*(3.2+1.5*fract(s*9.7)))+s*23.)+.055*(vn(p*17.)-.5)+.020*ho,u=mix(.36,.86,clamp((uBlanco-.42)/.55,0.,1.)),k=smoothstep(u-.013,u+.013,m)*smoothstep(.23,.27,p.y);
    float media=fract(s*13.7);k=max(k,cr*(1.-smoothstep(.25,.62,rb.r+ho*.2))*smoothstep(.009,.016,abs(p.x)+.004*(n-.5))*(media<.18?step(0.,p.x):media<.32?step(p.x,0.):media>.93?0.:1.)*step(uBlanco,.93));k*=1.-smoothstep(.5,.9,rb.b)*.8;w=1.-k;}
  w=clamp(w,0.,1.);bl=w;vec3 bn=mix(vec3(.50,.455,.40),vec3(.62,.585,.54),n);bn=mix(bn,vec3(.62,.44,.37),smoothstep(.45,1.,rb.b)*.30);c=mix(c,bn,w);
  if(uBlanco>.4){float pk=smoothstep(.70,.80,ve(p*62.+s*3.,62.))*w*step(.5,fract(s*17.1));c=mix(c,vec3(.34,.27,.22),pk*.28*(1.-smoothstep(.25,.4,p.y)*.6));}
  // volumen: las crestas de músculo aclaran y los surcos entre ellos oscurecen; el pelo corto varía de tono a mechones
  c*=mix(.62,1.24,smoothstep(.15,.85,rb.g));c*=1.+(ve(vec3(p.x*110.,p.y*80.+p.z*26.,p.z*24.-p.y*15.)+s,110.)-.5)*.26*(1.-.35*w);c*=1.+ho*mix(.46,.26,w);
  // cachorro: pelusa mate · veterano: canas en hocico, cejas y barbilla
  c=mix(c,c*vec3(.84,.82,.84)+vec3(.006),uCria*.5*(1.-w));float cj=smoothstep(.03,.0,abs(p.y-.862))*step(.42,p.z)*step(.018,abs(p.x))*.35;float ca=clamp(max(rb.r*1.25,cj*step(.5,cr))*uCana*1.5-(ve(p*330.,330.)*.55),0.,1.);c=mix(c,vec3(.52,.49,.45),ca*.85*step(.7,p.y));c=mix(c,c*1.15+vec3(.025),uCana*.35);
  return c;
}`;
const SOL_PIEL_G=.48,SOL_PIEL_L=.56;
const PELO_LIEBRE = `float gHe;
vec3 pelo(vec3 p,vec4 rb,int t,float s,out float bl){
  bl=0.;float n=fb(p*22.+s*3.),g=vn(p*vec3(900.,900.,330.)+s*11.),g2=vn(p*vec3(430.,430.,170.)+s),g3=vn(p*vec3(90.,90.,45.)+s);
  float dor=smoothstep(.10,.25,p.y);vec3 c=mix(vec3(.33,.195,.088),vec3(.235,.150,.078),n);
  float punt=smoothstep(.44,.72,g*.45+g2*.40+g3*.15+(n-.5)*.30);c=mix(c,vec3(.034,.024,.017),punt*(.25+.45*dor));c=mix(c,vec3(.56,.41,.24),smoothstep(.62,.80,vn(p*vec3(620.,620.,210.)+41.))*.5);
  c=mix(c,vec3(.36,.185,.075),rb.g*.7);        // patas y costados leonados
  c=mix(c,vec3(.80,.77,.71),smoothstep(.35,.62,rb.b+(n-.5)*.25));bl=smoothstep(.35,.62,rb.b);
  c=mix(c,vec3(.010,.009,.009),smoothstep(.45,.62,rb.a));   // punta negra de las orejas y cola por encima
  c=mix(c,vec3(.55,.43,.30),rb.r*.45);
  return c;
}`;
let RUIDO_T = null; // 64³ valores de h31 en la red entera, con repetición y filtro lineal: vn() da lo mismo que el ruido calculado
function texRuido(THREE) {
  if (RUIDO_T) return RUIDO_T; const N = 64, d = new Uint8Array(N * N * N), fr = x => x - Math.floor(x), f32 = Math.fround;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = fr(f32(x * .1031)), b = fr(f32(y * .1031)), c = fr(f32(z * .1031)); const k = a * c + b * b + c * a + 31.32 * (a + b + c); a += k; b += k; c += k; d[x + N * (y + N * z)] = Math.round(fr((a + b) * c) * 255); }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return RUIDO_T = t;
}
// interior de la boca del galgo. Saco: vA.r = 0 en la banda que se estira al abrir (fondo, en sombra) .. 1 en paladar y suelo; vA.g = 1 cara de atrás
// (la comisura vista desde fuera); vA.b = 1 paladar. Lengua: vB.r = 1. Coordenadas de diseño de la cabeza: u hacia la trufa, desde el occipucio.
const BOCA_GLSL = `float ab_=smoothstep(.02,.16,uBoca);vec3 d_=p-vec3(0.,.842,.385);float u_=dot(d_,vec3(0.,-.300,.954)),fo_=smoothstep(.097,.155,u_);
 if(vB.r>.5){float ce_=smoothstep(.0005,.0022,abs(p.x)),pa_=vn(p*2400.);cc=vec3(.60,.150,.140)*(.86+.22*pa_)*(.70+.30*ce_)*mix(.30,1.,fo_);gRug=.40;gAlt=((pa_-.5)*.00012-(1.-ce_)*.00030)*det;} // lengua: surco en medio, papilas, húmeda
 else if(vA.g>.5){cc=vec3(.045,.016,.014);gRug=.62;} // comisura por fuera: pliegue rojo muy oscuro, no un hueco negro
 else{float k_=vA.r,pl_=vA.b,cr_=sin((u_+abs(p.x)*.6)*TAU_/.0064),rg_=smoothstep(.15,.85,cr_)*smoothstep(.118,.135,u_)*smoothstep(.232,.212,u_)*smoothstep(.0010,.0028,abs(p.x));
  float pg_=smoothstep(.56,.74,vn(p*vec3(240.,480.,240.)+7.));vec3 cp_=mix(vec3(.44,.205,.195),vec3(.62,.36,.33),rg_);cp_=mix(cp_,vec3(.085,.062,.058),pg_*.75*k_); // paladar: crestas claras en V y manchas de pigmento
  cc=mix(vec3(.36,.105,.095),cp_,pl_*smoothstep(.3,.7,k_));
  float en_=smoothstep(.30,.48,k_)*smoothstep(.92,.66,k_);cc=mix(cc,mix(vec3(.40,.15,.14),vec3(.08,.055,.05),smoothstep(.45,.70,vn(vec3(p.x*700.,0.,u_*700.)+3.))),en_*.85); // encía junto a los dientes
  float kk_=smoothstep(.26,.9,k_);cc*=mix(.14,1.,kk_)*mix(.25,1.,fo_);gRug=mix(.9,.34,kk_);gSE=1.-kk_*fo_;gAlt=rg_*pl_*.00050*det;} // la pared que se estira y el fondo, en sombra
 cc*=mix(.06,1.,ab_);gRug=mix(.8,gRug,ab_);gSE=mix(1.,gSE,ab_);`; // cerrada: sin reflejo del cielo en la rendija
function creaPiel(THREE, tipo, o) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .72, metalness: 0, side: tipo === 'galgo' ? THREE.DoubleSide : THREE.FrontSide }); // galgo: donde la piel se pliega del reves (axila, ingle) se ve la cara de atras como un pliegue oscuro, no una rendija
  const U = { uRuidoA: { value: texRuido(THREE) }, uTipo: { value: o.tipo | 0 }, uSem: { value: o.sem }, uCol: { value: new THREE.Color(o.color) }, uResp: { value: 0 }, uPiel: { value: 0 }, uBlanco: { value: o.blanco || 0 }, uTono: { value: o.tono === undefined ? .5 : o.tono }, uVeta: { value: o.veta === undefined ? .5 : o.veta }, uCana: { value: o.cana || 0 }, uCria: { value: o.cria || 0 }, uOjo: { value: 0 }, uBoca: { value: 0 }, uFlx: { value: 0 }, uRet: { value: 0 }, uSinCol: { value: 0 }, uPelo: { value: 0 }, uFz: { value: new THREE.Vector4() }, uMus: { value: new THREE.Vector2() } }; m.userData.U = U;
  const liebre = tipo === 'liebre';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 _p0;attribute vec4 _ra;attribute vec4 _rb;varying vec4 vA;varying vec4 vB;varying vec3 vR;varying vec3 vNR;uniform float uResp;uniform float uPiel;uniform float uSinCol;uniform float uFlx;uniform float uRet;uniform vec4 uFz;uniform vec2 uMus;varying float vMus;${liebre ? '' : DESW_GLSL}`)
      .replace('#include <begin_vertex>', `vMus=0.;vA=_ra;vB=_rb;vec3 p0=${liebre ? '_p0' : 'desW(_p0)'};vR=p0;vNR=normal;vec3 transformed=position;
if(_ra.a<.1){${liebre ? 'float k=smoothstep(-.02,.05,p0.z)*smoothstep(.16,.10,p0.z)*step(.08,p0.y);transformed+=normal*uResp*k*.003;vMus=0.;transformed.y+=uMus.y*.6*smoothstep(-.08,-.13,p0.z)*step(.10,p0.y);' : 'float k=smoothstep(-.12,.02,p0.z)*smoothstep(.17,.08,p0.z)*smoothstep(.34,.42,p0.y)*step(p0.y,.70);transformed+=normal*uResp*k*.006;float ks=smoothstep(.02,.16,p0.z)*smoothstep(.50,.36,p0.y)*step(.30,p0.y)+.6*smoothstep(-.12,-.22,p0.z)*smoothstep(.40,.48,p0.y)*smoothstep(.62,.55,p0.y)*smoothstep(.03,.07,abs(p0.x));transformed.y+=uPiel*ks;float mt=smoothstep(-.10,-.17,p0.z)*smoothstep(.36,.44,p0.y)*smoothstep(.64,.56,p0.y)*smoothstep(.025,.06,abs(p0.x)),mh=smoothstep(.04,.10,p0.z)*smoothstep(.30,.23,p0.z)*smoothstep(.38,.45,p0.y)*smoothstep(.65,.57,p0.y)*smoothstep(.03,.06,abs(p0.x));float fm=mt*(p0.x>0.?uFz.z:uFz.w)+mh*(p0.x>0.?uFz.x:uFz.y);vMus=min(fm,2.5);transformed+=normal*vMus*.0022;float kv=smoothstep(.53,.40,p0.y)*smoothstep(-.18,-.08,p0.z)*smoothstep(.14,.04,p0.z);transformed.y+=uFlx*kv*.05;transformed.x*=1.-.12*uFlx*kv;float kp=smoothstep(.09,.16,p0.z)*smoothstep(.35,.27,p0.z)*smoothstep(.56,.40,p0.y)*(1.-smoothstep(.08,.11,abs(p0.x)));transformed.y+=uRet*kp*.06;transformed.x*=1.-.10*uRet*kp;transformed.y+=uMus.y*mt+uMus.x*mh;'}}if(_ra.a>.4&&_ra.a<.6||_ra.a>.99)transformed.y+=uPiel*.9;if(uSinCol>.5&&(_ra.a>.4&&_ra.a<.6||_ra.a>.99))transformed=vec3(0.,.5,0.);`);
    if (!liebre) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
if(_ra.a>.62&&_ra.a<.87&&_rb.r<.5&&_ra.g<.5&&dot(transformedNormal,-mvPosition.xyz)<0.){mvPosition.xyz*=1.+.10/max(length(mvPosition.xyz),.01);gl_Position=projectionMatrix*mvPosition;}`); // el saco de la boca visto por fuera (la pared de este lado) se empuja hacia atras por su rayo: no tapa la boca abierta y no hace falta discard
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
#define TAU_ 6.2831853
uniform highp sampler3D uRuidoA;varying float vMus;varying vec4 vA;varying vec4 vB;varying vec3 vR;varying vec3 vNR;uniform int uTipo;uniform float uSem;uniform vec3 uCol;uniform float uBlanco;uniform float uTono;uniform float uVeta;uniform float uCana;uniform float uCria;uniform float uOjo;uniform float uBoca;uniform float uPelo;uniform float uResp;float gOre;float gSE;float gLab;float gLz;float gCav;float gRug;float gAlt;float gMet;float gBr;${RUIDO}${liebre ? PELO_LIEBRE : PELO_GALGO}
#define SOL_PIEL ${liebre ? SOL_PIEL_L.toFixed(3) : SOL_PIEL_G.toFixed(3)}`)
      .replace('#include <color_fragment>', `
gOre=0.;gSE=0.;gCav=0.;gLab=0.;gLz=0.;vec3 p=vR;float det=clamp(1.6-length(fwidth(p))*${liebre ? '900.' : '420.'},0.,1.),bl;gRug=.72;gAlt=0.;gMet=0.;gBr=0.;float zo=vA.a;vec3 cc;
if(zo<.12){
  cc=pelo(p,vB,uTipo,uSem,bl);${liebre ? 'gOre=smoothstep(.283,.297,p.y);' : 'gOre=smoothstep(.047,.054,abs(p.x))*smoothstep(.825,.845,p.y)*step(.30,p.z)*step(p.z,.45);'}
  // hebras: el pelo va hacia atrás y hacia abajo
  vec3 e=vec3(p.x*620.,p.y*430.+p.z*170.,p.z*120.-p.y*90.);float he=vn(e)*.65+vn(e*2.3+5.)*.35;float pk_=1.-.75*uPelo;${liebre ? 'cc*=1.+(he-.5)*.42*det*pk_;' : ''}gAlt=(he-.5)*pk_*${liebre ? '.0011' : '.00042'}*det;
  ${liebre ? '' : `float su_=surcos(p,vNR)*(1.-uCria)*(.75+.35*min(vMus,1.5));cc*=1.-.20*su_;gAlt-=.0026*su_;float cos_=smoothstep(-.13,-.03,p.z)*smoothstep(.16,.08,p.z)*smoothstep(.36,.45,p.y)*smoothstep(.64,.56,p.y)*(1.-uCria)*(1.-.4*uCana)*(.55+.55*clamp(uResp*.6+.4,0.,1.4))*(1.+.6*smoothstep(.05,-.08,p.z)),sc_=sin((p.z+p.y*.42)*TAU_/.029);sc_=sc_*abs(sc_);gAlt+=.0008*cos_*sc_;cc*=1.+.04*cos_*sc_;float vk_=(smoothstep(.31,.24,p.y)*step(.05,p.y)+step(.76,p.y)*smoothstep(.40,.43,p.z)*smoothstep(.56,.51,p.z)*smoothstep(.012,.025,abs(p.x)))*det*(1.-uCria);if(vk_>.01){vec3 vq_=p.y<.4?vec3(p.x*55.,p.y*7.,p.z*55.):vec3(p.x*30.,(p.y-p.z*.3)*90.,p.z*30.);float vr_=abs(vn(vq_+uSem*5.)-.5),vm_=smoothstep(.50,.68,vn(p*9.+uSem*9.+2.)),ve_=smoothstep(.07,.0,vr_)*vm_*vk_*det;ve_*=ve_*(3.-2.*ve_);gAlt+=.00012*ve_;cc*=1.-.07*ve_;}`}
  ${liebre ? '' : '{vec3 d_=p-vec3(0.,.842,.385);float u_=dot(d_,vec3(0.,-.300,.954)),v_=dot(d_,vec3(0.,.954,.300)),ra_=u_<.110?mix(-.0259,-.0256,(u_-.100)/.010):u_<.128?mix(-.0256,-.0251,(u_-.110)/.018):u_<.15?mix(-.0251,-.0218,(u_-.128)/.022):u_<.2?mix(-.0218,-.0166,(u_-.15)/.05):mix(-.0166,-.0108,(u_-.2)/.062);gCav=smoothstep(.0011,.0003,abs(v_-ra_))*smoothstep(.100,.112,u_)*step(abs(p.x),.05)*(1.-smoothstep(.02,.16,uBoca));float dl_=abs(v_-ra_);gLz=smoothstep(.0080,.0055,dl_)*smoothstep(.090,.098,u_)*step(u_,.268)*step(abs(p.x),.05);gLab=smoothstep(.0030,.0017,dl_+.0006*(vn(p*900.)-.5))*smoothstep(.097,.106,u_);}'}float ne=vA.g,ro=vA.b${liebre ? '' : '*(1.-step(.845,p.y)*step(p.z,.44))'};${liebre ? '' : 'ne=mix(ne,gLab,gLz);'}cc=mix(cc,mix(vec3(.30,.125,.095),vec3(.42,.20,.16),bl),ro*.75);cc=mix(cc,vec3(dot(cc,vec3(.30,.45,.25))),smoothstep(.30,.75,ne)*.6);cc=mix(cc,vec3(.0085,.0075,.0075),ne);${liebre ? '' : 'gSE=smoothstep(.3,.8,ne)*step(p.z,.585)*.75;'}gRug=mix(.70,${liebre ? '.34' : 'p.z>.585?.40:.66'},smoothstep(.6,1.,ne));${liebre ? '' : 'gSE=max(gSE,gLz*(1.-smoothstep(.02,.16,uBoca))*.95);'}cc=mix(cc,cc*.22,gCav);gSE=max(gSE,gCav);${liebre ? '' : '{vec3 d_=p-vec3(0.,.842,.385);float u_=dot(d_,vec3(0.,-.300,.954)),v_=dot(d_,vec3(0.,.954,.300)),a_=u_-.0944,b_=u_-.0964,vs_=.0176-(a_<0.?68.6:73.5)*a_*a_,vi_=.0077+(b_<0.?57.3:64.5)*b_*b_,dv_=min(vs_-v_,v_-vi_);float pa_=smoothstep(-.0017,-.0008,dv_)*smoothstep(.0858,.0868,u_)*smoothstep(.1042,.1032,u_)*smoothstep(.0,.0010,vs_-vi_)*smoothstep(.017,.022,abs(p.x));float pp_=smoothstep(-.0055,-.0022,dv_)*smoothstep(.0845,.0870,u_)*smoothstep(.1055,.1030,u_)*smoothstep(.017,.022,abs(p.x));cc*=1.-.28*pp_*(1.-pa_);cc=mix(cc,vec3(.010,.008,.007),pa_*.93);gSE=max(gSE,pa_*.5);ne=max(ne,pa_);}'}if(ne>.8)gAlt+=(vn(p*900.)-.5)*.0004*det;${liebre ? '' : `if(ne>.8&&p.z>.585){vec3 d_=p-vec3(0.,.842,.385);float u_=dot(d_,vec3(0.,-.300,.954)),v_=dot(d_,vec3(0.,.954,.300)),ax_=abs(p.x);float bo_=smoothstep(.30,.75,vn(p*1700.)),ad_=(1.-bo_)*det;vec2 q_=vec2((ax_-.0066)/.0029,(v_-.0060)/.0020);float os_=smoothstep(1.15,.80,length(q_))*smoothstep(.2470,.2505,u_);vec3 a_=vec3(ax_,v_,u_)-vec3(.0087,.0049,.2522),b_=vec3(.0042,-.0050,-.0080);float h_=clamp(dot(a_,b_)/dot(b_,b_),0.,1.),sl_=smoothstep(.0010,.0004,length(a_-b_*h_))*(1.-.6*h_);float fi_=smoothstep(.0010,.0003,ax_)*smoothstep(.0050,.0025,v_)*smoothstep(.2465,.2505,u_),hu_=max(max(os_,sl_),fi_*.85);gRug=mix(.22+.12*vn(p*260.),.85,max(hu_,ad_*.55));gSE=hu_;gAlt+=(bo_*.00010-os_*.0008-sl_*.0004-fi_*.0003)*det;cc=mix(cc*(1.-.45*ad_),vec3(.0012),hu_);}`}
  if(ro>.75&&vB.a<.01&&p.z>.45){float ab_=smoothstep(.02,.16,uBoca);cc=mix(vec3(.016,.010,.009),vec3(.20,.045,.040),ab_);gRug=mix(.85,.25,ab_);gBr=0.;gSE=1.-ab_*.8;}
  gBr=(1.-${liebre ? '.5' : '.7'}*uPelo)*(1.-ne)*${liebre ? '.55' : '.12'};cc*=mix(.42,1.,pow(vA.r,1.+vMus*.8));cc*=SOL_PIEL; // el sol del campo es unas cuatro veces una luz de estudio (juego)
}else if(zo<.37){ // ojo
  float k=vB.r;float ir=smoothstep(${liebre ? '.55,.60' : '.72,.76'},k),pu=smoothstep(${liebre ? '.80,.84' : '.885,.905'},k);cc=mix(vec3(.030,.018,.014),${liebre ? 'vec3(.115,.048,.012)' : 'mix(vec3(.15,.068,.022),vec3(.060,.028,.012),fract(uSem*4.7))*(.70+.55*smoothstep(.76,.9,k))'}*(.6+.8*vn(p*1500.)),ir);cc=mix(cc,vec3(.002),pu);gRug=.06;${liebre ? 'if(p.y>mix(.93,.835,uOjo)+(p.z-.47)*(-.31)){cc=vec3(.030,.020,.016);gRug=.6;}' : '{vec3 d_=p-vec3(0.,.842,.385);float u_=dot(d_,vec3(0.,-.300,.954)),v_=dot(d_,vec3(0.,.954,.300)),cu_=(u_-.095)*(u_-.095);float sup=mix(.0174-70.*cu_,.0050,uOjo),inf=.0085+60.*cu_;float lid=max(smoothstep(sup-.0006,sup+.0006,v_),smoothstep(inf+.0006,inf-.0006,v_));cc=mix(cc,vec3(.026,.017,.014),lid);gRug=mix(gRug,.62,lid);}'}
}else if(zo<.62){ // collar ancho de cuero, con ribete
  float r=vn(p*420.);cc=uCol*(.62+.18*r);gRug=.52;gAlt=(r-.5)*.00022*det;cc*=mix(.6,1.,vA.r);
}else if(zo<.87){${liebre ? 'cc=vec3(.46,.130,.120)*(.8+.4*vn(p*700.))*(.3+.7*vA.r);gRug=.28;' : BOCA_GLSL}}
else if(zo<.96){cc=mix(vec3(.66,.58,.44),vec3(.86,.83,.76),smoothstep(.1,.7,vB.r))*(.9+.1*vn(p*2000.))*${liebre ? '1.' : 'mix(.03,1.,smoothstep(.05,.16,uBoca))'};gRug=.32;${liebre ? '' : 'gSE=1.-smoothstep(.05,.16,uBoca);'}} // dientes (con la boca cerrada quedan en sombra)
else if(zo<.985){cc=vec3(.014,.012,.011)*(.8+.5*vn(vec3(p.x*3000.,p.y*400.,p.z*3000.)))+vec3(.03,.026,.022)*vB.g;gRug=.30+.25*vB.g;} // unas (vB.g: punta gastada) y bigotes
else{cc=vec3(.55,.53,.48);gRug=.28;gMet=1.;}
diffuseColor.rgb=cc;`)
      .replace('#include <lights_fragment_end>', `
reflectedLight.indirectSpecular*=1.-gSE;reflectedLight.directDiffuse*=1.-gCav*.9;reflectedLight.indirectDiffuse*=1.-gCav*.7;reflectedLight.directSpecular*=1.-gSE;
#if NUM_DIR_LIGHTS>0
{vec3 L_=directLight.direction,V_=normalize(vViewPosition);
 if(gOre>.01){float at=saturate(dot(-L_,normal)*.9+.15)*(.35+.65*pow(saturate(dot(-L_,V_)),2.));reflectedLight.directDiffuse+=directLight.color*gOre*at*vec3(.018,.0052,.003)*(.35+diffuseColor.rgb*1.6);} // oreja fina: la luz la atraviesa
 ${liebre ? '' : 'if(vA.a<.12&&vA.g<.5){vec3 H_=normalize(L_+V_);float sa=pow(saturate(dot(normal,H_)),20.);reflectedLight.directSpecular+=directLight.color*saturate(dot(normal,L_))*sa*.017*(.45+1.1*gHe);}'}
 if(vA.a>.12&&vA.a<.37){reflectedLight.indirectSpecular*=1.1;reflectedLight.directSpecular+=directLight.color*pow(saturate(dot(reflect(-V_,normal),L_)),220.)*.9;vec3 R_=reflect(-V_,normal);float ci=smoothstep(.0,.55,(inverseTransformDirection(R_,viewMatrix)).y);reflectedLight.indirectSpecular+=vec3(.05,.065,.085)*ci*(.25+.75*pow(1.-saturate(dot(normal,V_)),2.));}
}
#endif
#include <lights_fragment_end>`)
      .replace('#include <clipping_planes_fragment>', liebre ? '#include <clipping_planes_fragment>' : '#include <clipping_planes_fragment>\nif(!gl_FrontFacing){gl_FragColor=vec4(.005,.0035,.003,1.);return;} // cara de atras de un pliegue: oscura y sin luz (sin discard, que apagaria la prueba de profundidad temprana)')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMet;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt_=dot(sx,r1)*faceDirection;vec3 gr=sign(dt_)*(dFdx(gAlt)*r1+dFdy(gAlt)*r2);normal=normalize(abs(dt_)*normal-gr);
float fr=1.-saturate(dot(normal,normalize(vViewPosition)));${liebre ? '' : 'if(vA.a<.12){float pl_=smoothstep(.05,-.30,dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normal));diffuseColor.rgb*=1.-.8*pl_;gBr*=1.-pl_;gSE=max(gSE,pl_);}'}diffuseColor.rgb*=1.+gBr*fr*fr*fr*1.6;diffuseColor.rgb+=gBr*.035*fr*fr*fr;} // pliegue del reves (cara contra normal): hueco en sombra`);
  };
  m.customProgramCacheKey = () => 'piel_' + tipo; return m;
}
