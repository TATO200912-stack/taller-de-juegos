// ===================== PELAJE (calculado en el sombreador a partir de la postura de reposo: sin texturas) =====================
export const PELAJES = ['barcino', 'negro', 'canela', 'blanco', 'berrendo'];
const RUIDO = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;
const PELO_GALGO = `
vec3 canela(vec3 p,float n){ // de arena clara a rojo oscuro
  vec3 a=uTono<.5?mix(vec3(.50,.33,.17),vec3(.40,.205,.080),uTono*2.):mix(vec3(.40,.205,.080),vec3(.235,.085,.030),uTono*2.-1.);
  a*=.84+.32*(vn(p*6.+uSem)*.7+n*.3);return mix(a,vec3(.42,.27,.14),smoothstep(.42,.20,p.y)*.30);
}
vec3 barcino(vec3 p,float s){
  vec3 q=vec3(abs(p.x)*.6,p.y,p.z);float n=fb(p*8.+s*13.);
  float pata=smoothstep(.40,.30,p.y),cue=smoothstep(.66,.74,p.y)*smoothstep(.15,.25,p.z),cab=smoothstep(.36,.42,p.z)*step(.7,p.y);
  float c=mix(p.z*1.02+p.y*.22,p.y*1.15+p.z*.35,pata);c=mix(c,p.y*.75+p.z*.62,cue);
  // vetas finas, rotas y de poco contraste sobre fondo canela
  float g=fb(q*vec3(16.,9.,16.)+s*19.),v=vn(vec3(c*165.+(n-.5)*19.+(g-.5)*9.,q.y*13.+s*7.,q.x*20.)),w=vn(vec3(c*310.+(n-.5)*30.,q.y*24.,q.x*30.+s*3.)),z=vn(p*7.+s*31.);
  float f=(smoothstep(.50,.78,v+(z-.5)*.45)*.75+smoothstep(.58,.85,w+(z-.5)*.3)*.35)*(1.-.55*cab)*(1.-.35*pata);
  vec3 b=canela(p,n);b=mix(b,b*.42,smoothstep(.60,.70,p.y)*.45*(1.-cab));
  return mix(b,mix(vec3(.070,.036,.018),vec3(.026,.017,.013),uVeta),clamp(f*(.65+.8*uVeta),0.,1.)*(.50+.30*uVeta));
}
vec3 pelo(vec3 p,vec4 rb,int t,float s,out float bl){
  bl=0.;vec3 c;float n=fb(p*6.+s*3.),q=fract(s*7.13);
  if(t==0){c=barcino(p,s);c=mix(c,vec3(.018,.012,.010),smoothstep(.30,.95,rb.r+(n-.5)*.3)*(.55+.38*q));c=mix(c,vec3(.55,.40,.26),rb.b*.42);}
  else if(t==1){c=mix(vec3(.0085,.0080,.0085),vec3(.024,.017,.013),n*(.5+uTono));c=mix(c,vec3(.040,.022,.013),uTono*.55*smoothstep(.62,.40,p.y)*n);}
  else{c=canela(p,n);c=mix(c,vec3(.60,.42,.26),rb.b*.55);c=mix(c,c*.55,smoothstep(.62,.70,p.y)*.5*uVeta);c=mix(c,vec3(.025,.016,.012),smoothstep(.45,1.,rb.r+(n-.5)*.3)*(.15+.75*fract(s*3.31)));}
  // blanco: 0 nada · 0,1-0,3 pies, pecho y punta de la cola · 0,45-0,9 berrendo con manchas propias · 1 blanco entero
  float cal=p.y+.035*(n-.5)*2.,alt=uBlanco<.4?uBlanco*.62*(.6+.8*fract(s*11.7+step(0.,p.x)*.37+step(0.,p.z)*.61)):.30;float w=smoothstep(alt+.012,alt-.012,cal)*step(.03,uBlanco);
  w=max(w,smoothstep(1.02-uBlanco*1.6,1.18-uBlanco*1.6,rb.b+(n-.5)*.5)*step(.30,p.y)*smoothstep(.70,.55,p.y)*step(.16,p.z)*step(.06,uBlanco));w=max(w,rb.a*step(.12,uBlanco));
  float cara=smoothstep(.80,.83,p.y+.02*(n-.5))*step(.33,p.z),lista=cara*smoothstep(.016+uBlanco*.02,.006,abs(p.x)+.004*(n-.5))*step(.22,uBlanco)*step(.35,fract(s*5.9));w=max(w,lista);
  if(uBlanco>.4){float m=vn(vec3(p.x*(2.2+2.*fract(s*3.1))+s*7.,p.y*3.4,p.z*(3.2+1.5*fract(s*9.7)))+s*23.)+.10*(fb(p*24.)-.5)+.075*(vn(vec3(p.x*260.,p.y*190.+p.z*60.,p.z*52.-p.y*40.))-.5),u=mix(.36,.86,clamp((uBlanco-.42)/.55,0.,1.)),k=smoothstep(u-.028,u+.028,m)*step(.24,p.y);
    float media=fract(s*13.7);k=max(k,cara*(1.-smoothstep(.25,.6,rb.r))*step(.012,abs(p.x)+.004*(n-.5))*(media<.18?step(0.,p.x):media<.32?step(p.x,0.):media>.93?0.:1.)*step(uBlanco,.93));k*=1.-smoothstep(.5,.9,rb.b)*.8;w=1.-k;}
  w=clamp(w,0.,1.);bl=w;c=mix(c,mix(vec3(.72,.67,.60),vec3(.80,.77,.72),n),w);
  if(uBlanco>.4){float pk=smoothstep(.70,.76,vn(p*70.+s*3.))*w*step(.5,fract(s*17.1));c=mix(c,vec3(.30,.24,.20),pk*.35*(1.-smoothstep(.25,.4,p.y)*.6));}
  // cachorro: pelusa mate y tono más apagado · veterano: canas en hocico, cejas y barbilla
  c=mix(c,c*vec3(.80,.78,.80)+vec3(.006),uCria*.55*(1.-w));float cj=smoothstep(.03,.0,abs(p.y-.862))*step(.42,p.z)*step(.018,abs(p.x))*.35;float ca=clamp(max(rb.r*1.25,cj*step(.5,cara))*uCana*1.5-(vn(p*330.)*.55),0.,1.);c=mix(c,vec3(.52,.49,.45),ca*.85*step(.7,p.y));c=mix(c,c*1.15+vec3(.025),uCana*.35);
  return c;
}`;
const PELO_LIEBRE = `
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
function creaPiel(THREE, tipo, o) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .72, metalness: 0 });
  const U = { uTipo: { value: o.tipo | 0 }, uSem: { value: o.sem }, uCol: { value: new THREE.Color(o.color) }, uResp: { value: 0 }, uPiel: { value: 0 }, uBlanco: { value: o.blanco || 0 }, uTono: { value: o.tono === undefined ? .5 : o.tono }, uVeta: { value: o.veta === undefined ? .5 : o.veta }, uCana: { value: o.cana || 0 }, uCria: { value: o.cria || 0 }, uOjo: { value: 0 }, uSinCol: { value: 0 }, uPelo: { value: 0 }, uFz: { value: new THREE.Vector4() }, uMus: { value: new THREE.Vector2() } }; m.userData.U = U;
  const liebre = tipo === 'liebre';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 _p0;attribute vec4 _ra;attribute vec4 _rb;varying vec4 vA;varying vec4 vB;varying vec3 vR;varying vec3 vNR;uniform float uResp;uniform float uPiel;uniform float uSinCol;uniform vec4 uFz;uniform vec2 uMus;varying float vMus;`)
      .replace('#include <begin_vertex>', `vMus=0.;vA=_ra;vB=_rb;vec3 p0=_p0;vR=p0;vNR=normal;vec3 transformed=position;
if(_ra.a<.1){${liebre ? 'float k=smoothstep(-.02,.05,p0.z)*smoothstep(.16,.10,p0.z)*step(.08,p0.y);transformed+=normal*uResp*k*.003;vMus=0.;transformed.y+=uMus.y*.6*smoothstep(-.08,-.13,p0.z)*step(.10,p0.y);' : 'float k=smoothstep(-.12,.02,p0.z)*smoothstep(.17,.08,p0.z)*smoothstep(.34,.42,p0.y)*step(p0.y,.70);transformed+=normal*uResp*k*.006;float ks=smoothstep(.02,.16,p0.z)*smoothstep(.50,.36,p0.y)*step(.30,p0.y)+.6*smoothstep(-.12,-.22,p0.z)*smoothstep(.40,.48,p0.y)*smoothstep(.62,.55,p0.y)*smoothstep(.03,.07,abs(p0.x));transformed.y+=uPiel*ks;float mt=smoothstep(-.10,-.17,p0.z)*smoothstep(.36,.44,p0.y)*smoothstep(.64,.56,p0.y)*smoothstep(.025,.06,abs(p0.x)),mh=smoothstep(.04,.10,p0.z)*smoothstep(.30,.23,p0.z)*smoothstep(.38,.45,p0.y)*smoothstep(.65,.57,p0.y)*smoothstep(.03,.06,abs(p0.x));float fm=mt*(p0.x>0.?uFz.z:uFz.w)+mh*(p0.x>0.?uFz.x:uFz.y);vMus=min(fm,2.5);transformed+=normal*vMus*.0022;transformed.y+=uMus.y*mt+uMus.x*mh;'}}if(_ra.a>.4&&_ra.a<.6||_ra.a>.95)transformed.y+=uPiel*.9;if(uSinCol>.5&&(_ra.a>.4&&_ra.a<.6||_ra.a>.95))transformed=vec3(0.,.5,0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
#define TAU_ 6.2831853
varying float vMus;varying vec4 vA;varying vec4 vB;varying vec3 vR;varying vec3 vNR;uniform int uTipo;uniform float uSem;uniform vec3 uCol;uniform float uBlanco;uniform float uTono;uniform float uVeta;uniform float uCana;uniform float uCria;uniform float uOjo;uniform float uPelo;float gOre;float gRug;float gAlt;float gMet;float gBr;${RUIDO}${liebre ? PELO_LIEBRE : PELO_GALGO}`)
      .replace('#include <color_fragment>', `
gOre=0.;vec3 p=vR;float det=clamp(1.6-length(fwidth(p))*${liebre ? '900.' : '420.'},0.,1.),bl;gRug=.72;gAlt=0.;gMet=0.;gBr=0.;float zo=vA.a;vec3 cc;
if(zo<.12){
  cc=pelo(p,vB,uTipo,uSem,bl);${liebre ? 'gOre=smoothstep(.283,.297,p.y);' : 'gOre=smoothstep(.045,.052,abs(p.x))*step(.80,p.y)*step(.30,p.z)*step(p.z,.45);'}
  // hebras: el pelo va hacia atrás y hacia abajo
  vec3 e=vec3(p.x*620.,p.y*430.+p.z*170.,p.z*120.-p.y*90.);float he=vn(e)*.65+vn(e*2.3+5.)*.35;float pk_=1.-.75*uPelo;cc*=1.+(he-.5)*.42*det*pk_;gAlt=(he-.5)*pk_*${liebre ? '.0011' : '.00042'}*det;
  ${liebre ? '' : `float cos_=smoothstep(-.10,-.02,p.z)*smoothstep(.15,.08,p.z)*smoothstep(.36,.44,p.y)*smoothstep(.65,.58,p.y)*(1.-uCria)*(1.-.4*uCana);gAlt+=.0006*cos_*sin((p.z+p.y*.42)*TAU_/.030);cc*=1.+.03*cos_*sin((p.z+p.y*.42)*TAU_/.030);`}
  float ne=vA.g,ro=vA.b;cc=mix(cc,mix(vec3(.30,.125,.095),vec3(.42,.20,.16),bl),ro*.75);cc=mix(cc,vec3(.0085,.0075,.0075),ne);gRug=mix(.70,.34,smoothstep(.6,1.,ne));if(ne>.8)gAlt+=(vn(p*900.)-.5)*.0004*det;
  if(ro>.75&&vB.a<.01&&p.z>.45){cc=vec3(.20,.045,.040);gRug=.25;}
  gBr=(1.-.5*uPelo)*(1.-ne)*${liebre ? '.55' : '.32'};cc*=mix(.42,1.,pow(vA.r,1.+vMus*.8));
}else if(zo<.37){ // ojo
  float k=vB.r;float ir=smoothstep(${liebre ? '.55,.60' : '.72,.76'},k),pu=smoothstep(${liebre ? '.80,.84' : '.885,.905'},k);cc=mix(vec3(.030,.018,.014),${liebre ? 'vec3(.115,.048,.012)' : 'vec3(.105,.040,.011)'}*(.6+.8*vn(p*1500.)),ir);cc=mix(cc,vec3(.002),pu);gRug=.06;if(p.y>mix(.93,.835,uOjo)+(p.z-.47)*(-.31)){cc=vec3(.030,.020,.016);gRug=.6;}
}else if(zo<.62){ // collar ancho de cuero, con ribete
  float r=vn(p*420.);cc=uCol*(.62+.18*r);gRug=.52;gAlt=(r-.5)*.00022*det;cc*=mix(.6,1.,vA.r);
}else if(zo<.87){cc=vec3(.46,.130,.120)*(.8+.4*vn(p*700.));gRug=.28;}
else{cc=vec3(.55,.53,.48);gRug=.28;gMet=1.;}
diffuseColor.rgb=cc;`)
      .replace('#include <lights_fragment_end>', `
#if NUM_DIR_LIGHTS>0
{vec3 L_=directLight.direction,V_=normalize(vViewPosition);
 if(gOre>.01){float at=saturate(dot(-L_,normal)*.9+.15)*(.35+.65*pow(saturate(dot(-L_,V_)),2.));reflectedLight.directDiffuse+=directLight.color*gOre*at*vec3(.036,.0095,.005)*(.35+diffuseColor.rgb*1.6);} // oreja fina: la luz la atraviesa
 if(vA.a>.12&&vA.a<.37){reflectedLight.indirectSpecular*=2.6;vec3 R_=reflect(-V_,normal);float ci=smoothstep(.0,.55,(inverseTransformDirection(R_,viewMatrix)).y);reflectedLight.indirectSpecular+=vec3(.10,.13,.17)*ci*(.25+.75*pow(1.-saturate(dot(normal,V_)),2.));}
}
#endif
#include <lights_fragment_end>`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMet;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt_=dot(sx,r1)*faceDirection;vec3 gr=sign(dt_)*(dFdx(gAlt)*r1+dFdy(gAlt)*r2);normal=normalize(abs(dt_)*normal-gr);
float fr=1.-saturate(dot(normal,normalize(vViewPosition)));diffuseColor.rgb*=1.+gBr*fr*fr*fr*1.6;diffuseColor.rgb+=gBr*.035*fr*fr*fr;}`);
  };
  m.customProgramCacheKey = () => 'piel_' + tipo; return m;
}
