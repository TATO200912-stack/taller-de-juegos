// graficos.js · Luz (taller de juegos): la imagen final de «Galgos en la llanura»
// Postprocesado según calidad y hora del día. El sol, el cielo, la bruma y scene.environment son de campo.js:
// aquí no se añade ninguna luz, fondo ni niebla (véase NOTAS.md, «campo → luz»).
//
//   import { mejoraGraficos } from './graficos.js';
//   const G = mejoraGraficos(THREE, renderer, scene, camera, { calidad: 1, campo });
//   G.render(dt, { foco, dof, mov, corte, ao });   // en lugar de renderer.render(scene, camera)
//   G.calidad(0|1|2) · G.ponCampo(campo) · G.hora('amanecer'|'manana'|'mediodia'|'atardecer'|horas) · G.info · G.liberar()
//
// Cadena: escena HDR con MSAA -> oclusión ambiental y sombra de contacto a media resolución -> resplandor en cuatro
// niveles -> exposición que se adapta despacio -> enfoque, movimiento, rayos de sol -> tono ACES, gradación de invierno y
// viñeta -> FXAA y grano. En Baja solo el tono y la gradación (un pase), sin efectos.

// Horas del 22 de diciembre en la meseta (40,4° N, hora oficial): sale a las 8:34, mediodía solar a las 13:13, se pone a las 17:51.
// El campo de hoy tiene el sol a 10° hacia el sudeste, que corresponde a las 9:45.
export const HORAS = { amanecer: 8.95, manana: 9.75, mediodia: 13.2, atardecer: 17.3 };

// Posición del sol en invierno. Convenio del campo: norte = -Z, este = +X (el sol de campo.js, a 10° y 127°, cuadra).
export function solDeInvierno(h, lat = 40.4) {
  const r = Math.PI / 180, d = -23.44 * r, f = lat * r, H = (h - 13.2) * 15 * r;
  const sa = Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H), alt = Math.asin(sa);
  let az = Math.acos(Math.max(-1, Math.min(1, (Math.sin(d) - Math.sin(alt) * Math.sin(f)) / (Math.cos(alt) * Math.cos(f)))));
  if (H > 0) az = 2 * Math.PI - az;                      // por la tarde, hacia el oeste
  const ce = Math.cos(alt), fi = az - Math.PI / 2;       // 90° (este) -> +X, 180° (sur) -> +Z
  return { alt: alt / r, az: az / r, dir: [ce * Math.cos(fi), Math.sin(alt), ce * Math.sin(fi)] };
}

// Gradación por hora: exposición, balance de blancos (lineal), saturación, tinte de sombras y de luces (sRGB), curva, viñeta.
// 'manana' es la luz con la que está calibrado el campo (algo más fría y menos saturada que antes: invierno).
const TONOS = [
  { h: 8.95, exp: 1.04, wb: [1.07, .965, .93], sat: .98, som: [.012, .007, .030], luz: [.034, .012, -.010], cur: .14, vin: .32 },
  { h: 9.75, exp: 1.0, wb: [.985, 1, 1.015], sat: 1.04, som: [.004, .007, .022], luz: [.020, .008, -.014], cur: .16, vin: .30 },
  { h: 13.2, exp: .96, wb: [.96, 1, 1.05], sat: .92, som: [.003, .008, .022], luz: [.010, .008, .000], cur: .20, vin: .26 },
  { h: 17.3, exp: 1.06, wb: [1.13, .955, .85], sat: 1.06, som: [.018, .005, .034], luz: [.040, .010, -.028], cur: .18, vin: .34 },
];
function tonoDe(h) {
  const T = TONOS; if (h <= T[0].h) return T[0]; if (h >= T[T.length - 1].h) return T[T.length - 1];
  let i = 0; while (h > T[i + 1].h) i++; const a = T[i], b = T[i + 1], k = (h - a.h) / (b.h - a.h), s = k * k * (3 - 2 * k);
  const m = (x, y) => Array.isArray(x) ? x.map((v, j) => v + (y[j] - v) * s) : x + (y - x) * s, o = {};
  for (const n in a) o[n] = m(a[n], b[n]); return o;
}

const CAL = [
  { msaa: 2, ao: 0, ng: 0, brillo: 0, fxaa: 0, adapta: 0, rayos: 0 },   // Baja: solo tono y color
  { msaa: 4, ao: 6, ng: 8, brillo: 1, fxaa: 0, adapta: 1, rayos: 1 },   // Media
  { msaa: 4, ao: 12, ng: 16, brillo: 1, fxaa: 1, adapta: 1, rayos: 1 }, // Alta
];

const VS = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
const GLIN = 'uniform float cn,cf;float lin(float d){return cn*cf/(cf-d*(cf-cn));}';
const RUIDO = 'float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';

// oclusión ambiental por normales reconstruidas + sombra de contacto hacia el sol (marcha corta por la profundidad)
const FS_AO = `uniform sampler2D tD;uniform vec2 px,tn;uniform vec3 sol;varying vec2 vU;${GLIN}${RUIDO}
 vec3 P(vec2 u){float z=lin(texture2D(tD,u).x);return vec3((u*2.-1.)*tn*z,-z);}
 void main(){vec3 p=P(vU);float z=-p.z;if(z>120.){gl_FragColor=vec4(1.,z,0.,1.);return;}
  vec3 r=P(vU+vec2(px.x,0.))-p,l=p-P(vU-vec2(px.x,0.)),u=P(vU+vec2(0.,px.y))-p,d=p-P(vU-vec2(0.,px.y));
  vec3 dx=abs(r.z)<abs(l.z)?r:l,dy=abs(u.z)<abs(d.z)?u:d;vec3 n=normalize(cross(dx,dy));
  float R=z<1.2?.05:.42,sr=min(R/(z*tn.y)*.5,.11);float a=ign(gl_FragCoord.xy)*6.2831853,o=0.;
  for(int i=0;i<NS;i++){float k=(float(i)+.5)/float(NS);float t=a+float(i)*2.3999632;vec2 q=vU+vec2(cos(t)*tn.y/tn.x,sin(t))*sr*sqrt(k);vec3 v=P(q)-p;float D=length(v);o+=max(dot(v/max(D,1e-4),n)-.12-.0012*z,0.)*smoothstep(R*1.8,0.,D);}
  float cs=0.;if(z<34.&&dot(n,sol)>.02){float pa=(.05+z*.0035)*8./float(NC);vec3 q=p+n*(.012+z*.0012);for(int i=0;i<NC;i++){q+=sol*pa*(i==0?.35+fract(a):1.);vec2 w=q.xy/(-q.z)/tn*.5+.5;if(w.x<0.||w.x>1.||w.y<0.||w.y>1.)break;float dz=-q.z-lin(texture2D(tD,w).x);if(dz>.012+z*.0015&&dz<.30){cs=1.-float(i)/float(NC+1);break;}}cs*=smoothstep(34.,18.,z);}
  gl_FragColor=vec4(clamp(1.-o*2.7/float(NS),0.,1.)*(1.-.42*cs),z,0.,1.);}`;
// desenfoque que respeta los bordes de profundidad
const FS_AOB = 'uniform sampler2D t;uniform vec2 d;varying vec2 vU;void main(){vec2 c=texture2D(t,vU).xy;float s=c.x,w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 q=texture2D(t,vU+d*float(i)).xy;float k=exp(-float(i*i)*.14)*max(0.,1.-abs(q.y-c.y)/(.12+c.y*.025));s+=q.x*k;w+=k;}gl_FragColor=vec4(s/w,c.y,0.,1.);}';
// resplandor: bajada en 13 muestras (con umbral suave en el primer nivel) y subida en tienda
const FS_BAJA = `uniform sampler2D t;uniform vec2 px;uniform float um;varying vec2 vU;
 vec3 m(vec2 o){vec3 c=texture2D(t,vU+o*px).rgb;c=min(max(c,vec3(0.)),vec3(30.));if(!(c.r+c.g+c.b>=0.))c=vec3(0.);return c;}
 float kw(vec3 c){return 1./(1.+max(c.r,max(c.g,c.b)));}
 void main(){vec3 a=m(vec2(-2,-2)),b=m(vec2(0,-2)),c=m(vec2(2,-2)),d=m(vec2(-1,-1)),e=m(vec2(1,-1)),f=m(vec2(-2,0)),g=m(vec2(0)),h=m(vec2(2,0)),i=m(vec2(-1,1)),j=m(vec2(1,1)),k=m(vec2(-2,2)),l=m(vec2(0,2)),n=m(vec2(2,2));
  vec3 s;
  if(um>0.){ // primer nivel: media de Karis, para que un brillo de un solo píxel (escarcha, hielo, piedra al sol) no se convierta en un borrón
   vec3 g0=(d+e+i+j)*.25,g1=(a+b+f+g)*.25,g2=(b+c+g+h)*.25,g3=(f+g+k+l)*.25,g4=(g+h+l+n)*.25;float w0=kw(g0)*.5,w1=kw(g1)*.125,w2=kw(g2)*.125,w3=kw(g3)*.125,w4=kw(g4)*.125;
   s=(g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4);
   float y=max(s.r,max(s.g,s.b)),q=clamp(y-um*.6,0.,um*.8);q=q*q/(um*3.2+1e-4);s*=max(q,y-um)/max(y,1e-4);}
  else s=(d+e+i+j)*.125+(a+c+k+n)*.03125+(b+f+h+l)*.0625+g*.125;
  gl_FragColor=vec4(s,1.);}`;
const FS_SUBE = `uniform sampler2D t,tH;uniform vec2 px;uniform float r;varying vec2 vU;
 void main(){vec3 s=texture2D(t,vU).rgb*4.;s+=(texture2D(t,vU+vec2(-1,0)*px).rgb+texture2D(t,vU+vec2(1,0)*px).rgb+texture2D(t,vU+vec2(0,-1)*px).rgb+texture2D(t,vU+vec2(0,1)*px).rgb)*2.;
  s+=texture2D(t,vU+vec2(-1,-1)*px).rgb+texture2D(t,vU+vec2(1,-1)*px).rgb+texture2D(t,vU+vec2(-1,1)*px).rgb+texture2D(t,vU+vec2(1,1)*px).rgb;
  gl_FragColor=vec4(texture2D(tH,vU).rgb+s/16.*r,1.);}`;
// exposición: luminancia logarítmica de la imagen (pesa más el centro), media y adaptación lenta
const FS_LUM = `uniform sampler2D t;uniform vec2 px;varying vec2 vU;
 void main(){float s=0.;for(int i=0;i<2;i++)for(int j=0;j<2;j++){vec3 c=texture2D(t,vU+(vec2(i,j)-.5)*px).rgb;float l=dot(c,vec3(.2126,.7152,.0722));if(!(l>=0.))l=.2;s+=log(clamp(l,.002,40.));}
  vec2 q=(vU-.5)*vec2(1.4,1.);float w=exp(-dot(q,q)*3.);gl_FragColor=vec4(s*.25*w,w,0.,1.);}`;
const FS_MEDIA = `uniform sampler2D t;uniform sampler2D tP;uniform float k;varying vec2 vU;
 void main(){vec2 s=vec2(0.);for(int i=0;i<32;i++)for(int j=0;j<18;j++)s+=texelFetch(t,ivec2(i,j),0).xy;float m=s.x/max(s.y,1e-4);float p=texelFetch(tP,ivec2(0),0).x;
  gl_FragColor=vec4(mix(p,m,k),0.,0.,1.);}`;
// composición final: movimiento, enfoque, oclusión, rayos, resplandor; tono ACES (el mismo de three), sRGB y gradación
const FS_FIN = `uniform vec3 so,wb,som,luz;uniform sampler2D tC,tA,tB,tD,tE;uniform float ao,dof,foc,mov,T,expo,clave,sat,cur,vin,adapta,brillo,grano,filtro;uniform vec2 px;uniform mat4 re;varying vec2 vU;${GLIN}${RUIDO}
 float coc(float z){return clamp((abs(1./z-1./foc)-.012)*dof,0.,1.);}
 vec3 cru(vec2 u){vec3 c=min(max(texture2D(tC,u).rgb,vec3(0.)),vec3(40.));if(!(c.r+c.g+c.b>=0.))c=vec3(.2);return c;}
 vec3 RRT(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
 vec3 aces(vec3 c){const mat3 I=mat3(vec3(.59719,.07600,.02840),vec3(.35458,.90834,.13383),vec3(.04823,.01566,.83777));const mat3 O=mat3(vec3(1.60475,-.10208,-.00327),vec3(-.53108,1.10813,-.07276),vec3(-.07367,-.00605,1.07602));return clamp(O*RRT(I*(c/.6)),0.,1.);}
 vec3 srgb(vec3 c){return mix(pow(c,vec3(1./2.4))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));}
 void main(){float d0=texture2D(tD,vU).x,z=lin(d0);vec3 c=cru(vU);float rn=ign(gl_FragCoord.xy);
#if NG>0
  // movimiento (solo el de la cámara; lo que va a la distancia de enfoque queda nítido) y enfoque, en una sola recogida
  vec2 v=vec2(0.);float r=0.;
  if(mov>0.){vec4 p=re*vec4(vU*2.-1.,d0*2.-1.,1.);v=(vU-(p.xy/p.w*.5+.5))*mov;float l=length(v/px);v*=min(1.,22./max(l,1e-3))*smoothstep(.10,.55,abs(z-foc)/foc);if(length(v/px)<=1.)v=vec2(0.);}
  if(dof>0.){r=coc(z)*min(11.,.0085/px.y);if(r<=.7)r=0.;}
  bool hm=dot(v,v)>0.;
  if(r>0.||hm){vec3 s=c;float w=1.;for(int i=0;i<NG;i++){float fi=(float(i)+rn)/float(NG),t=float(i)*2.3999632+rn*6.28;vec2 u=vU+v*(fi-.5)+vec2(cos(t),sin(t))*sqrt(fi)*r*px;float zz=lin(texture2D(tD,u).x);
    float k=(r>0.?(zz<z*.92?coc(zz):1.):1.)*(hm?smoothstep(.06,.4,abs(zz-foc)/foc)+.02:1.)+.01;s+=cru(u)*k;w+=k;}c=s/w;}
#endif
#if AO>0
  if(ao>0.){vec2 a=texture2D(tA,vU).xy;float k=mix(1.,a.x,ao*smoothstep(115.,35.,a.y));c*=mix(vec3(k),vec3(1.),.25*(1.-k)*vec3(1.,.55,.25));}
#endif
#if RAYOS>0
  if(so.z>0.){vec2 dv=(so.xy-vU)/12.,u=vU+dv*rn;float h=0.;for(int i=0;i<10;i++){float s=texture2D(tD,clamp(u,0.,1.)).x;h+=smoothstep(.99990,1.,s)*(1.-float(i)*.07);u+=dv;}vec2 e=(vU-so.xy)*vec2(1.6,1.);c+=vec3(1.,.72,.42)*h*.1*so.z*exp(-dot(e,e)*3.2);}
#endif
#if BRILLO>0
  c+=texture2D(tB,vU).rgb*brillo;
#endif
  float E=expo;
#if ADAPTA>0
  E*=clamp(pow(clave/exp(texelFetch(tE,ivec2(0),0).x),.42),.78,1.06);
#endif
  c=srgb(aces(c*wb*E));
  float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);
  c+=mix(som,luz,smoothstep(.06,.75,l));c=mix(c,c*c*(3.-2.*c),cur);
  if(filtro>.5){float y=dot(c,vec3(.299,.587,.114));
   if(filtro<1.5){c=mix(vec3(y),c,.78)*vec3(.93,1.,1.08)+vec3(-.01,0.,.02)*(1.-y);}                       // invierno
   else if(filtro<2.5){c=mix(vec3(y),c*vec3(1.08,1.,.86),1.08);}                                          // cálido
   else if(filtro<3.5){float b=dot(c,vec3(.45,.4,.15));c=vec3(mix(b,b*b*(3.-2.*b),.35));}                 // blanco y negro
   else if(filtro<4.5){float b=dot(c,vec3(.35,.5,.15));c=vec3(b)*vec3(1.07,.96,.78)+vec3(.03,.02,0.);}    // sepia
   else{c=mix(vec3(y),c*.92+.04,.85)+vec3(-.012,.004,.016)*(1.-y)+vec3(.02,.008,-.02)*y;}}                // película
  vec2 q=vU-.5;c*=1.-dot(q,q)*vin;
  c+=(fract(sin(dot(gl_FragCoord.xy+T,vec2(12.9898,78.233)))*43758.5453)-.5)*grano;
  gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;
// antialias FXAA sobre la imagen ya en sRGB, y el grano después para que no se emborrone
const FS_FXAA = `uniform sampler2D t;uniform vec2 px;uniform float T;varying vec2 vU;
 float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
 void main(){vec3 cM=texture2D(t,vU).rgb,nw=texture2D(t,vU+vec2(-1,-1)*px).rgb,ne=texture2D(t,vU+vec2(1,-1)*px).rgb,sw=texture2D(t,vU+vec2(-1,1)*px).rgb,se=texture2D(t,vU+vec2(1,1)*px).rgb;
  float m=L(cM),a=L(nw),b=L(ne),c=L(sw),d=L(se),lo=min(m,min(min(a,b),min(c,d))),hi=max(m,max(max(a,b),max(c,d)));
  vec3 o=cM;if(hi-lo>max(.045,hi*.11)){vec2 di=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float re=max((a+b+c+d)*.03125,1./128.);di=clamp(di/(min(abs(di.x),abs(di.y))+re),-6.,6.)*px;
   vec3 A=.5*(texture2D(t,vU+di*(1./3.-.5)).rgb+texture2D(t,vU+di*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(t,vU-di*.5).rgb+texture2D(t,vU+di*.5).rgb);float lb=L(B);o=(lb<lo||lb>hi)?A:B;}
  o+=(fract(sin(dot(gl_FragCoord.xy+T,vec2(12.9898,78.233)))*43758.5453)-.5)*.010;gl_FragColor=vec4(o,1.);}`;

export function mejoraGraficos(THREE, renderer, scene, camera, op = {}) {
  const un = v => ({ value: v }), V2 = () => new THREE.Vector2();
  const pmat = (u, f, d = {}) => new THREE.ShaderMaterial({ uniforms: u, defines: d, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false, glslVersion: null });
  const PQ = new THREE.Scene(), PCAM = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), PM = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); PM.frustumCulled = false; PQ.add(PM);
  const AO0 = pmat({ tD: un(null), px: un(V2()), tn: un(V2()), cn: un(.05), cf: un(2600), sol: un(new THREE.Vector3(0, 1, 0)) }, FS_AO, { NS: 8, NC: 8 });
  const AOB = pmat({ t: un(null), d: un(V2()) }, FS_AOB);
  const BAJA = pmat({ t: un(null), px: un(V2()), um: un(0) }, FS_BAJA), SUBE = pmat({ t: un(null), tH: un(null), px: un(V2()), r: un(1) }, FS_SUBE);
  const LUM = pmat({ t: un(null), px: un(V2()) }, FS_LUM), MED = pmat({ t: un(null), tP: un(null), k: un(1) }, FS_MEDIA);
  const FIN0 = pmat({ tC: un(null), tA: un(null), tB: un(null), tD: un(null), tE: un(null), ao: un(.8), dof: un(0), foc: un(6), mov: un(0), re: un(new THREE.Matrix4()), px: un(V2()), cn: un(.05), cf: un(2600), T: un(0), so: un(new THREE.Vector3()),
    expo: un(1), clave: un(.215), wb: un(new THREE.Vector3(1, 1, 1)), sat: un(1.05), som: un(new THREE.Vector3()), luz: un(new THREE.Vector3()), cur: un(.16), vin: un(.3), brillo: un(.10), grano: un(0), filtro: un(0) }, FS_FIN, { NG: 0, AO: 0, RAYOS: 0, BRILLO: 0, ADAPTA: 0 });
  const FX = pmat({ t: un(null), px: un(V2()), T: un(0) }, FS_FXAA);
  // una variante por calidad, con los uniformes compartidos: cambiar de calidad no recompila (y se precompilan en segundo plano)
  const defFin = q => ({ NG: q.ng, AO: q.ao ? 1 : 0, RAYOS: q.rayos, BRILLO: q.brillo, ADAPTA: q.adapta }), defAo = q => ({ NS: q.ao || 4, NC: q.ao > 8 ? 8 : 6 });
  const variante = (m, d) => { const v = m.clone(); v.uniforms = m.uniforms; v.defines = d; return v };
  const FINS = CAL.map(q => variante(FIN0, defFin(q))), AOS = CAL.map(q => variante(AO0, defAo(q)));
  let FIN = FINS[1], AO = AOS[1];
  const MATS = [AO0, AOB, BAJA, SUBE, LUM, MED, FIN0, FX, ...FINS, ...AOS];
  async function precompila() {
    if (!renderer.compileAsync) return; const esc = new THREE.Scene(), malla = m => { const x = new THREE.Mesh(PM.geometry, m); x.frustumCulled = false; return x };
    const rtH = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), rt8 = new THREE.WebGLRenderTarget(4, 4), previo = renderer.getRenderTarget();
    const tanda = async (mats, rt) => { esc.clear(); for (const m of mats) esc.add(malla(m)); renderer.setRenderTarget(rt); const p = renderer.compileAsync(esc, PCAM); renderer.setRenderTarget(previo); await p };
    try {
      await tanda([...AOS, AOB, BAJA, SUBE, LUM, MED], rtH);                // pases intermedios: a texturas de media precisión
      await tanda(FINS.filter((m, i) => CAL[i].fxaa), rt8);                // final de Alta: a la textura del FXAA
      await tanda([...FINS.filter((m, i) => !CAL[i].fxaa), FX], null);     // final de Baja y Media, y FXAA: a pantalla
    } catch (e) { console.warn('graficos: precompilación', e) } finally { rtH.dispose(); rt8.dispose(); esc.clear() }
  }

  let n = Math.max(0, Math.min(2, op.calidad | 0)), Q = CAL[n], campo = op.campo || null, R = {}, ancho = 0, alto = 0, vale = true, primera = true, horaH = HORAS.manana, ad = 0;
  const PVM = new THREE.Matrix4(), AVM = new THREE.Matrix4(), IVM = new THREE.Matrix4(), v3 = new THREE.Vector3(), tamV = V2(); let pvOK = false;
  const info = { calls: 0, tris: 0, ms: 0 };
  // perfil de GPU opcional (G.perfil = true): milisegundos por tramo en G.tiempos, media móvil
  const gl = renderer.getContext(); let XT = null, qAct = null; const qPend = [], tiempos = {};
  function tramo(nom) {
    if (!G.perfil) return; if (XT === null) XT = gl.getExtension('EXT_disjoint_timer_query_webgl2') || false; if (!XT) return;
    if (qAct) { gl.endQuery(XT.TIME_ELAPSED_EXT); qPend.push(qAct); qAct = null }
    if (nom) { const q = gl.createQuery(); gl.beginQuery(XT.TIME_ELAPSED_EXT, q); qAct = { q, nom } }
  }
  function leeTramos() {
    if (!XT) return; const fallo = gl.getParameter(XT.GPU_DISJOINT_EXT);
    while (qPend.length && gl.getQueryParameter(qPend[0].q, gl.QUERY_RESULT_AVAILABLE)) { const { q, nom } = qPend.shift(); if (!fallo) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; tiempos[nom] = tiempos[nom] == null ? ms : tiempos[nom] * .9 + ms * .1 } gl.deleteQuery(q) }
    if (qPend.length > 60) for (const x of qPend.splice(0, 30)) gl.deleteQuery(x.q);
  }

  function soltar() { for (const k in R) { R[k].depthTexture && R[k].depthTexture.dispose(); R[k].dispose(); delete R[k] } }
  function montar() {
    soltar(); renderer.getDrawingBufferSize(tamV); ancho = tamV.x; alto = tamV.y; const w = ancho, h = alto;
    const mk = (w, h, o) => { const r = new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o }); r.texture.generateMipmaps = false; return r };
    R.c = mk(w, h, { depthBuffer: true, samples: Q.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    if (Q.ao) { R.a = mk(w / 2, h / 2); R.b = mk(w / 2, h / 2) }
    if (Q.brillo) { const s = [4, 8, 16, 32]; s.forEach((d, i) => { R['b' + i] = mk(w / d, h / d) }); R.u2 = mk(w / 16, h / 16); R.u1 = mk(w / 8, h / 8); R.u0 = mk(w / 4, h / 4) }
    if (Q.adapta) { const nn = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; R.l = mk(32, 18, nn); R.e0 = mk(1, 1, nn); R.e1 = mk(1, 1, nn); ad = 0; primera = true }
    if (Q.fxaa) R.f = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    FIN = FINS[n]; AO = AOS[n];
    pvOK = false;
  }
  const pase = (m, rt) => { PM.material = m; renderer.setRenderTarget(rt); renderer.render(PQ, PCAM) };

  function ponHora(h) {
    if (typeof h === 'string') h = HORAS[h] ?? HORAS.manana; horaH = Math.max(7.5, Math.min(18.5, +h || HORAS.manana)); const t = tonoDe(horaH), u = FIN.uniforms;
    u.wb.value.fromArray(t.wb); u.sat.value = t.sat; u.som.value.fromArray(t.som); u.luz.value.fromArray(t.luz); u.cur.value = t.cur; u.vin.value = t.vin; G.tono = t;
    if (campo && typeof campo.hora === 'function') try { campo.hora(horaH, solDeInvierno(horaH)) } catch (e) { console.warn('campo.hora', e) }
    return horaH;
  }

  // o: { foco (m; 0 sin enfoque), dof (fuerza: 3 en carrera, 40 en prismáticos), mov (0..1 desenfoque de movimiento), corte (salto de cámara), ao (0..1), T (s) }
  function render(dt = 1 / 60, o = {}) {
    const inf = renderer.info, t0 = performance.now(); inf.autoReset = false; inf.reset();
    const cuenta = () => { info.calls = inf.render.calls; info.tris = inf.render.triangles };
    if (!vale) { renderer.setRenderTarget(null); renderer.render(scene, camera); cuenta(); inf.autoReset = true; return }
    try {
      renderer.getDrawingBufferSize(tamV); if (!R.c || tamV.x !== ancho || tamV.y !== alto) montar();
      const w = ancho, h = alto, D = R.c.depthTexture, ty = Math.tan(camera.fov * Math.PI / 360), cs = campo && campo.dirSol;
      leeTramos(); tramo('escena'); renderer.setRenderTarget(R.c); renderer.render(scene, camera); cuenta(); tramo('ao');
      if (Q.ao && (o.ao ?? .8) > 0) {
        const u = AO.uniforms; u.tD.value = D; u.px.value.set(1 / w, 1 / h); u.tn.value.set(ty * camera.aspect, ty); u.cn.value = camera.near; u.cf.value = camera.far; if (cs) u.sol.value.copy(cs).transformDirection(camera.matrixWorldInverse);
        pase(AO, R.a); AOB.uniforms.t.value = R.a.texture; AOB.uniforms.d.value.set(2 / w, 0); pase(AOB, R.b); AOB.uniforms.t.value = R.b.texture; AOB.uniforms.d.value.set(0, 2 / h); pase(AOB, R.a);
      }
      tramo('brillo'); if (Q.brillo) {
        let src = R.c; for (let i = 0; i < 4; i++) { const dst = R['b' + i], b = BAJA.uniforms; b.t.value = src.texture; b.px.value.set(1 / src.width, 1 / src.height); b.um.value = i ? 0 : 1.6; pase(BAJA, dst); src = dst }
        const sube = (lo, hi, dst) => { const s = SUBE.uniforms; s.t.value = lo.texture; s.tH.value = hi.texture; s.px.value.set(1 / lo.width, 1 / lo.height); s.r.value = .9; pase(SUBE, dst) };
        sube(R.b3, R.b2, R.u2); sube(R.u2, R.b1, R.u1); sube(R.u1, R.b0, R.u0);
      }
      tramo('adapta'); if (Q.adapta) {
        LUM.uniforms.t.value = R.c.texture; LUM.uniforms.px.value.set(1 / w * 8, 1 / h * 8); pase(LUM, R.l);
        const [p, q] = ad ? [R.e1, R.e0] : [R.e0, R.e1]; ad ^= 1; MED.uniforms.t.value = R.l.texture; MED.uniforms.tP.value = p.texture; MED.uniforms.k.value = primera ? 1 : 1 - Math.exp(-Math.min(dt, .1) * 1.6); primera = false; pase(MED, q); FIN.uniforms.tE.value = q.texture;
      }
      const f = FIN.uniforms, lento = !!op.calma && op.calma();
      AVM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); f.re.value.multiplyMatrices(PVM, IVM.copy(AVM).invert());
      const mv = Q.ng && !lento && pvOK && !o.corte ? (o.mov || 0) : 0; f.mov.value = mv ? .42 * mv * Math.min(1.6, .0167 / Math.max(dt, .004)) : 0; PVM.copy(AVM); pvOK = (o.mov || 0) > 0;
      const foc = Q.ng && !lento ? (o.foco || 0) : 0; f.dof.value = foc ? (o.dof ?? 3.1) : 0; f.foc.value = Math.max(foc || 18, 1);
      f.tC.value = R.c.texture; f.tA.value = R.a ? R.a.texture : null; f.tB.value = R.u0 ? R.u0.texture : null; f.tD.value = D; f.ao.value = Q.ao ? (o.ao ?? .8) : 0; f.px.value.set(1 / w, 1 / h); f.cn.value = camera.near; f.cf.value = camera.far;
      const T = (o.T ?? performance.now() / 1000) % 10; f.T.value = T; f.grano.value = o.grano ?? (Q.fxaa ? 0 : .010); f.brillo.value = .10 * (G.brilloK ?? 1); f.filtro.value = o.filtro || 0; f.vin.value = o.vineta ?? (G.tono ? G.tono.vin : .3);
      f.expo.value = (renderer.toneMappingExposure || 1) * (G.tono ? G.tono.exp : 1) * (G.exposicion || 1) * Math.pow(2, o.ev || 0);
      { const s = f.so.value; s.z = 0; if (cs && Q.rayos) { v3.copy(cs).multiplyScalar(500).add(camera.position).project(camera); const e = Math.max(Math.abs(v3.x), Math.abs(v3.y)); if (v3.z < 1 && e < 1.7) s.set(v3.x * .5 + .5, v3.y * .5 + .5, .34 * Math.max(0, Math.min(1, (1.7 - e) / .7))) } }
      tramo('final'); if (Q.fxaa) { pase(FIN, R.f); tramo('fxaa'); FX.uniforms.t.value = R.f.texture; FX.uniforms.px.value.set(1 / w, 1 / h); FX.uniforms.T.value = T; pase(FX, null) } else pase(FIN, null); tramo(null);
    } catch (e) { tramo(null); console.warn('graficos: sin postprocesado', e); vale = false; soltar(); renderer.setRenderTarget(null) }
    inf.autoReset = true; info.ms = performance.now() - t0;
  }

  const G = {
    render, info, tiempos, perfil: false, HORAS, solDeInvierno, tono: null, exposicion: 1,
    calidad(k) { n = Math.max(0, Math.min(2, k | 0)); Q = CAL[n]; ancho = 0; return n },
    ponCampo(c) { campo = c; ponHora(horaH) },
    hora: ponHora, get horaActual() { return horaH },
    // clave de exposición: luminancia media (logarítmica) a la que la cámara deja la exposición en 1
    get clave() { return FIN.uniforms.clave.value }, set clave(v) { FIN.uniforms.clave.value = v },
    // lectura de la luminancia media adaptada (para calibrar; lee de la GPU: no usar cada fotograma)
    medirLuz() { const r = ad ? R.e0 : R.e1; if (!r) return null; const b = new Uint16Array(4); renderer.readRenderTargetPixels(r, 0, 0, 1, 1, b); return Math.exp(THREE.DataUtils.fromHalfFloat(b[0])) },
    tam() { ancho = 0 },
    liberar() { soltar(); for (const m of MATS) m.dispose(); PM.geometry.dispose() },
  };
  ponHora(op.hora ?? HORAS.manana); G.listo = precompila();
  return G;
}
