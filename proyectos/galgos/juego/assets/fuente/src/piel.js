// ===================== PELAJE (calculado en el sombreador a partir de la postura de reposo: sin texturas) =====================
export const PELAJES = ['barcino', 'negro', 'canela', 'blanco', 'berrendo'];
const RUIDO = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;
const PELO_GALGO = `
vec3 barcino(vec3 p,float s){
  vec3 q=vec3(abs(p.x)*.6,p.y,p.z);float n=fb(p*8.+s*13.);
  float pata=smoothstep(.40,.30,p.y),cue=smoothstep(.66,.74,p.y)*smoothstep(.15,.25,p.z),cab=smoothstep(.36,.42,p.z)*step(.7,p.y);
  float c=mix(p.z*1.02+p.y*.22,p.y*1.15+p.z*.35,pata);c=mix(c,p.y*.75+p.z*.62,cue);
  // vetas finas, rotas y de poco contraste sobre fondo canela
  float g=fb(q*vec3(16.,9.,16.)+s*19.),v=vn(vec3(c*165.+(n-.5)*19.+(g-.5)*9.,q.y*13.+s*7.,q.x*20.)),w=vn(vec3(c*310.+(n-.5)*30.,q.y*24.,q.x*30.+s*3.)),z=vn(p*7.+s*31.);
  float f=(smoothstep(.50,.78,v+(z-.5)*.45)*.75+smoothstep(.58,.85,w+(z-.5)*.3)*.35)*(1.-.55*cab)*(1.-.35*pata);
  vec3 b=mix(vec3(.265,.128,.048),vec3(.375,.200,.085),vn(p*6.+s)*.7+n*.3);b=mix(b,vec3(.15,.074,.031),smoothstep(.60,.70,p.y)*.45*(1.-cab));b=mix(b,vec3(.42,.27,.14),smoothstep(.42,.20,p.y)*.35);
  return mix(b,vec3(.070,.036,.018),clamp(f,0.,1.)*.62);
}
vec3 pelo(vec3 p,vec4 rb,int t,float s,out float bl){
  bl=0.;vec3 c;float n=fb(p*6.+s*3.),pie=smoothstep(.10,.05,p.y+.03*(n-.5)*2.);
  if(t==0){c=barcino(p,s);c=mix(c,vec3(.018,.012,.010),smoothstep(.30,.95,rb.r+(n-.5)*.3)*.88);c=mix(c,vec3(.55,.40,.26),rb.b*.42);}
  else if(t==1){c=mix(vec3(.0085,.0080,.0085),vec3(.020,.015,.012),n);float e=smoothstep(.55,.70,rb.b+(n-.5)*.7)*step(.30,p.y)*smoothstep(.62,.50,p.y)*step(.18,p.z);c=mix(c,vec3(.62,.58,.53),e*step(.35,fract(s*3.7)));bl=e*step(.35,fract(s*3.7));}
  else if(t==2){c=mix(vec3(.36,.160,.052),vec3(.47,.235,.090),n);c=mix(c,vec3(.60,.42,.26),rb.b*.55);c=mix(c,vec3(.025,.016,.012),smoothstep(.45,1.,rb.r+(n-.5)*.3)*.75);}
  else if(t==3){c=mix(vec3(.70,.66,.60),vec3(.80,.77,.72),n);bl=1.;c=mix(c,vec3(.52,.36,.24),smoothstep(.64,.70,vn(p*3.6+s*17.))*.35*step(.45,p.y));}
  else{c=vec3(.78,.75,.70);bl=1.;float m=vn(vec3(p.x*3.+s*7.,p.y*3.6,p.z*3.9)+s*23.)+.10*(fb(p*24.)-.5),k=smoothstep(.505,.535,m)*step(.24,p.y);
    float cab=smoothstep(.80,.83,p.y+.02*(n-.5))*step(.33,p.z)*smoothstep(.006,.014,abs(p.x)+.012*rb.r*(-1.)+.004*(n-.5));k=max(k,cab*(1.-smoothstep(.25,.6,rb.r)));k*=1.-smoothstep(.5,.9,rb.b)*.8;
    int o=int(floor(fract(s*5.31)*3.));vec3 d=o==0?barcino(p,s):o==1?vec3(.011,.010,.010):mix(vec3(.38,.175,.060),vec3(.48,.25,.10),n);c=mix(c,d,k);bl=1.-k;}
  if(t==0||t==2){float q=fract(s*7.13);float w=pie*step(.4,q)+smoothstep(.45,.75,rb.b+(n-.5)*.5)*step(.30,p.y)*smoothstep(.60,.48,p.y)*step(.2,p.z)*step(.55,q);c=mix(c,vec3(.72,.68,.62),clamp(w,0.,1.));bl=clamp(w,0.,1.);if(q>.4)c=mix(c,vec3(.72,.68,.62),rb.a);}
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
  const U = { uTipo: { value: o.tipo | 0 }, uSem: { value: o.sem }, uCol: { value: new THREE.Color(o.color) }, uResp: { value: 0 }, uPiel: { value: 0 } }; m.userData.U = U;
  const liebre = tipo === 'liebre';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 _ra;attribute vec4 _rb;varying vec4 vA;varying vec4 vB;varying vec3 vR;varying vec3 vNR;uniform float uResp;uniform float uPiel;`)
      .replace('#include <begin_vertex>', `vA=_ra;vB=_rb;vR=position;vNR=normal;vec3 transformed=position;
if(_ra.a<.1){${liebre ? 'float k=smoothstep(-.02,.05,position.z)*smoothstep(.16,.10,position.z)*step(.08,position.y);transformed+=normal*uResp*k*.003;' : 'float k=smoothstep(-.12,.02,position.z)*smoothstep(.17,.08,position.z)*smoothstep(.34,.42,position.y)*step(position.y,.70);transformed+=normal*uResp*k*.006;float ks=smoothstep(.02,.16,position.z)*smoothstep(.50,.36,position.y)*step(.30,position.y)+.6*smoothstep(-.12,-.22,position.z)*smoothstep(.40,.48,position.y)*smoothstep(.62,.55,position.y)*smoothstep(.03,.07,abs(position.x));transformed.y+=uPiel*ks;'}}if(_ra.a>.4&&_ra.a<.6||_ra.a>.95)transformed.y+=uPiel*.9;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
#define TAU_ 6.2831853
varying vec4 vA;varying vec4 vB;varying vec3 vR;varying vec3 vNR;uniform int uTipo;uniform float uSem;uniform vec3 uCol;float gRug;float gAlt;float gMet;float gBr;${RUIDO}${liebre ? PELO_LIEBRE : PELO_GALGO}`)
      .replace('#include <color_fragment>', `
vec3 p=vR;float det=clamp(1.6-length(fwidth(p))*${liebre ? '900.' : '420.'},0.,1.),bl;gRug=.72;gAlt=0.;gMet=0.;gBr=0.;float zo=vA.a;vec3 cc;
if(zo<.12){
  cc=pelo(p,vB,uTipo,uSem,bl);
  // hebras: el pelo va hacia atrás y hacia abajo
  vec3 e=vec3(p.x*620.,p.y*430.+p.z*170.,p.z*120.-p.y*90.);float he=vn(e)*.65+vn(e*2.3+5.)*.35;cc*=1.+(he-.5)*.42*det;gAlt=(he-.5)*${liebre ? '.0011' : '.00042'}*det;
  ${liebre ? '' : `float cos_=smoothstep(-.10,-.02,p.z)*smoothstep(.15,.08,p.z)*smoothstep(.36,.44,p.y)*smoothstep(.65,.58,p.y);gAlt+=.0011*cos_*sin((p.z+p.y*.42)*TAU_/.030);cc*=1.+.05*cos_*sin((p.z+p.y*.42)*TAU_/.030);`}
  float ne=vA.g,ro=vA.b;cc=mix(cc,mix(vec3(.30,.125,.095),vec3(.42,.20,.16),bl),ro*.75);cc=mix(cc,vec3(.0085,.0075,.0075),ne);gRug=mix(.70,.34,smoothstep(.6,1.,ne));if(ne>.8)gAlt+=(vn(p*900.)-.5)*.0004*det;
  if(ro>.75&&vB.a<.01&&p.z>.45){cc=vec3(.20,.045,.040);gRug=.25;}
  gBr=(1.-ne)*${liebre ? '.55' : '.32'};cc*=mix(.42,1.,vA.r);
}else if(zo<.37){ // ojo
  float k=vB.r;float ir=smoothstep(${liebre ? '.55,.60' : '.72,.76'},k),pu=smoothstep(${liebre ? '.80,.84' : '.885,.905'},k);cc=mix(vec3(.030,.018,.014),${liebre ? 'vec3(.115,.048,.012)' : 'vec3(.105,.040,.011)'}*(.6+.8*vn(p*1500.)),ir);cc=mix(cc,vec3(.002),pu);gRug=.06;
}else if(zo<.62){ // collar ancho de cuero, con ribete
  float r=vn(p*420.);cc=uCol*(.62+.18*r);gRug=.52;gAlt=(r-.5)*.00022*det;cc*=mix(.6,1.,vA.r);
}else if(zo<.87){cc=vec3(.46,.130,.120)*(.8+.4*vn(p*700.));gRug=.28;}
else{cc=vec3(.55,.53,.48);gRug=.28;gMet=1.;}
diffuseColor.rgb=cc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMet;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt_=dot(sx,r1)*faceDirection;vec3 gr=sign(dt_)*(dFdx(gAlt)*r1+dFdy(gAlt)*r2);normal=normalize(abs(dt_)*normal-gr);
float fr=1.-saturate(dot(normal,normalize(vViewPosition)));diffuseColor.rgb*=1.+gBr*fr*fr*fr*1.6;diffuseColor.rgb+=gBr*.035*fr*fr*fr;}`);
  };
  m.customProgramCacheKey = () => 'piel_' + tipo; return m;
}
