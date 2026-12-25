// Galgos en la llanura · pelo.js — pelaje por capas para mallas con esqueleto. Módulo ES sin dependencias (recibe THREE r160).
// Dentro del cuerpo, los mechones se resuelven en el propio sombreador de la piel (cinco alturas por píxel, un solo pintado).
// En el contorno, donde el pelo asoma, hay capas de verdad: una sola llamada por animal, con instancias de la misma malla.
// Bordes por cobertura (MSAA), sin mezcla ni orden: no parpadea. Reutiliza el material del animal (color de su sombreador,
// sombras y niebla incluidas). Uso: ../NOTAS.md
const lim = (x, a, b) => x < a ? a : x > b ? b : x, sv = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// luz de fibra: [albedo del color base, fuerza del brillo directo, luz que atraviesa las orejas, reflejo del cielo]
const PELOS = new Set(), LUZ = [1.8, .6, .05, .55], CAPAS_MAX = 12, CALIDAD = [{ n: 5, k: .55 }, { n: 8, k: .85 }, { n: 12, k: 1 }], CACHE = new WeakMap(); let ID = 0;

// ruido suave en una textura 3D que se repite: una lectura en vez de ocho sorteos, y se difumina sola a lo lejos
let RUI = null;
function ruido3(THREE) {
  if (RUI) return RUI; const n = 32, d = new Uint8Array(n * n * n); let k = 1234567; for (let i = 0; i < d.length; i++) { k = (k * 1103515245 + 12345) >>> 0; d[i] = (k >>> 16) & 255; }
  RUI = new THREE.Data3DTexture(d, n, n, n); RUI.format = THREE.RedFormat; RUI.wrapS = RUI.wrapT = RUI.wrapR = THREE.RepeatWrapping; RUI.magFilter = THREE.LinearFilter; RUI.minFilter = THREE.LinearFilter; RUI.unpackAlignment = 1; RUI.needsUpdate = true; return RUI;
}

// ---- grosor: cuánto hay hasta la cara de enfrente (1 = lámina de pocos milímetros, como una oreja). Rejilla de 2 cm
function grosor(P, N, n, Z) {
  const C = .02, R2 = .022 * .022, M = new Map(), F = new Float32Array(n), CV = new Float32Array(n), X = new Float32Array(n * 6); for (let i = 0; i < n; i++) { X[i * 6] = P.getX(i); X[i * 6 + 1] = P.getY(i); X[i * 6 + 2] = P.getZ(i); let a = N.getX(i), b = N.getY(i), c = N.getZ(i); const l = Math.hypot(a, b, c) || 1; X[i * 6 + 3] = a / l; X[i * 6 + 4] = b / l; X[i * 6 + 5] = c / l; const k = Math.floor(X[i * 6] / C) + ',' + Math.floor(X[i * 6 + 1] / C) + ',' + Math.floor(X[i * 6 + 2] / C); let v = M.get(k); if (!v) M.set(k, v = []); v.push(i); }
  for (let i = 0; i < n; i++) {
    const x = X[i * 6], y = X[i * 6 + 1], z = X[i * 6 + 2], a = X[i * 6 + 3], b = X[i * 6 + 4], c = X[i * 6 + 5], gx = Math.floor(x / C), gy = Math.floor(y / C), gz = Math.floor(z / C); let m = R2, cv = 0, cn = 0;
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (let w = -1; w <= 1; w++) { const L = M.get((gx + u) + ',' + (gy + v) + ',' + (gz + w)); if (L) for (const j of L) { const dx = X[j * 6] - x, dy = X[j * 6 + 1] - y, dz = X[j * 6 + 2] - z; const nn = a * X[j * 6 + 3] + b * X[j * 6 + 4] + c * X[j * 6 + 5], d = dx * dx + dy * dy + dz * dz, e = -(dx * a + dy * b + dz * c); if (nn > .2) { if (d > 4e-5 && d < R2) { cv -= e / Math.sqrt(d); cn++; } continue; } if (nn > -.6) continue; if (e < 0 || e * e < .6 * d) continue; if (d < m) m = d; } }
    F[i] = sv(.011, .0035, Math.sqrt(m)); CV[i] = cn > 3 ? cv / cn : 0; // solo cuenta la cara de enfrente y de cara: en los huecos (corvejón, axila) no
  }
  // suaviza con los vecinos de la misma cara para que no salgan manchas sueltas; los párpados no cuentan (junto al ojo de animales.js)
  const ojo = j => Z && Z.getW(j) >= .12 && Z.getW(j) < .37, S = new Float32Array(n); for (let i = 0; i < n; i++) { const x = X[i * 6], y = X[i * 6 + 1], z = X[i * 6 + 2], L = M.get(Math.floor(x / C) + ',' + Math.floor(y / C) + ',' + Math.floor(z / C)); let s = 0, k = 0; if (F[i] > 0 && Z) { let cerca = false; const gx = Math.floor(x / C), gy = Math.floor(y / C), gz = Math.floor(z / C); for (let u = -1; u <= 1 && !cerca; u++) for (let v = -1; v <= 1 && !cerca; v++) for (let w = -1; w <= 1 && !cerca; w++) for (const j of M.get((gx + u) + ',' + (gy + v) + ',' + (gz + w)) || []) if (ojo(j) && (X[j * 6] - x) ** 2 + (X[j * 6 + 1] - y) ** 2 + (X[j * 6 + 2] - z) ** 2 < .018 * .018) { cerca = true; break; } if (cerca) { S[i] = 0; continue; } } for (const j of L) { if ((X[j * 6] - x) ** 2 + (X[j * 6 + 1] - y) ** 2 + (X[j * 6 + 2] - z) ** 2 < 1e-4) { s += F[j]; k++; } } S[i] = s / k; }
  return { fino: S, hueco: CV };
}

// ---- campo de peinado: hacia dónde cae el pelo en cada vértice (tangente en reposo) y cuánto mide (1 = `largo`)
export function peinaMalla(THREE, geo, o = {}) {
  let c = CACHE.get(geo); if (c && c.id === o.clave) return c; const zo = geo.attributes._ra, P = geo.attributes._p0 || geo.attributes.position, N = geo.attributes.normal, n = P.count, A = new Float32Array(n * 4), B = new Float32Array(n * 4), GR = grosor(P, N, n, geo.attributes._ra), G = GR.fino, Q = new Float32Array(n * 2);
  let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) { const q = [P.getX(i), P.getY(i), P.getZ(i)]; for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], q[k]); b[k] = Math.max(b[k], q[k]); } }
  const al = b[1] - a[1], la = b[2] - a[2], yP = o.patas ?? a[1] + al * .42, zC = o.cabeza ?? a[2] + la * .80, d = new THREE.Vector3(), t = new THREE.Vector3(), nr = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.set(P.getX(i), P.getY(i), P.getZ(i)); nr.set(N.getX(i), N.getY(i), N.getZ(i)).normalize();
    // por defecto: lomo hacia atrás, costado atrás y abajo, patas abajo, cara del hocico a la nuca
    const pata = sv(yP + al * .06, yP - al * .06, p.y), lado = Math.abs(nr.x); d.set(0, -.10 - .55 * lado, -1).lerp(e.set(0, -1, -.18), pata); if (p.z > zC) d.lerp(e.set(0, .25, -1), sv(zC, zC + la * .08, p.z));
    if (o.direccion) { const r = o.direccion(p, nr, d); if (r) d.copy(r); }
    for (const w of o.remolinos || []) { e.set(p.x - Math.sign(p.x || 1) * Math.abs(w.p[0]), p.y - w.p[1], p.z - w.p[2]); const r = e.length(); if (r < w.r) { const k = sv(w.r, 0, r) * (w.k ?? .8); e.addScaledVector(nr, -e.dot(nr)).normalize(); t.crossVectors(nr, e).multiplyScalar(w.giro ?? .9); d.normalize().multiplyScalar(1 - k).addScaledVector(e, k).addScaledVector(t, k); } }
    d.addScaledVector(nr, -d.dot(nr)); if (d.lengthSq() < 1e-6) d.set(0, -1, 0).addScaledVector(nr, nr.y); d.normalize();
    let L = o.largoEn ? o.largoEn(p, nr) : 1 - .45 * pata - .45 * sv(zC, zC + la * .06, p.z); if (zo) L *= sv(.12, .06, zo.getW(i)) * sv(.6, .2, zo.getY(i)); // animales.js: sin pelo en ojos, collar, lengua, uñas y trufa
    const z = o.pielEn ? o.pielEn(p, nr) : [0, 0]; A.set([d.x, d.y, d.z, Math.max(0, L)], i * 4); const zq = o.zonaEn ? o.zonaEn(p, nr) : [pata * sv(.02, .06, yP - p.y + .04) * sv(a[2] + la * .06, a[2] + la * .11, p.z), sv(.07, .26, GR.hueco[i])]; Q[i * 2] = zq[0]; Q[i * 2 + 1] = zq[1] * sv(.03, .25, L); B.set([z[0] || 0, z[1] || 0, G[i] * (zo ? sv(.12, .04, zo.getW(i)) * sv(.45, .2, zo.getY(i)) : 1) * (o.finoEn ? o.finoEn(p, nr) : 1), 0], i * 4);
  }
  if (zo) { // cerca de ojos y boca (zonas sin pelo de animales.js): el contorno no saca pelusa ahí (puntos en el rabillo del ojo y en la comisura)
    const C = .015, M = new Map(), k = (x, y, z) => Math.floor(x / C) + ',' + Math.floor(y / C) + ',' + Math.floor(z / C); for (let i = 0; i < n; i++) { const w = zo.getW(i); if ((w >= .12 && w < .37) || (w >= .62 && w < .96)) { const kk = k(P.getX(i), P.getY(i), P.getZ(i)); let v = M.get(kk); if (!v) M.set(kk, v = []); v.push(i); } }
    if (M.size) for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), gx = Math.floor(x / C), gy = Math.floor(y / C), gz = Math.floor(z / C); let m = C * C; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (let w = -1; w <= 1; w++) for (const j of M.get((gx + u) + ',' + (gy + v) + ',' + (gz + w)) || []) { const d = (P.getX(j) - x) ** 2 + (P.getY(j) - y) ** 2 + (P.getZ(j) - z) ** 2; if (d < m) m = d; } B[i * 4 + 3] = sv(.012, .003, Math.sqrt(m)); }
  }
  c = { id: o.clave, peine: new THREE.BufferAttribute(A, 4), piel: new THREE.BufferAttribute(B, 4), zona: new THREE.BufferAttribute(Q, 2) }; CACHE.set(geo, c); return c;
}

// la alfa solo decide qué muestras se pintan: la del lienzo solo puede subir (si no, se transparentaría la página)
export function soloCobertura(THREE, m) { m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.OneMinusDstAlphaFactor; m.blendDstAlpha = THREE.OneFactor; }

// Un solo programa para la piel y las capas (uCapaP decide): cada animal compila una vez, no dos.
const V_COMUN = `attribute vec4 peine;attribute vec4 pielP;attribute vec2 zonaP;attribute float capaP;varying vec3 vPR;varying vec3 vPN;varying vec3 vPT;varying vec3 vPV;varying float vPL;varying vec4 vPZ;varying vec2 vPQ;varying float vPH;varying float vPB;
uniform vec3 uVientoP;uniform float uBorP;uniform float uNP;uniform float uAltoP;uniform float uVisP;uniform float uTP;uniform float uHumP;uniform float uMojP;uniform float uCapaP;`;
const V_FIN = (p0) => `vPR=${p0};vPN=normal;vPT=peine.xyz;vPL=peine.w;vPZ=pielP;vPQ=zonaP;vPH=1.;vPB=1.;
float bordeP=1.;
{vec3 tp=peine.xyz;
#ifdef USE_SKINNING
 tp=(bindMatrixInverse*vec4(mat3(skinMatrix)*(mat3(bindMatrix)*tp),0.)).xyz;
#endif
 vPV=normalMatrix*tp;
 if(uCapaP>.5){float hP=clamp((uNP-capaP)/uNP,0.,1.);vPH=hP;vec3 nP=normalize(objectNormal);vec3 vp=(modelViewMatrix*vec4(transformed,1.)).xyz;float nv=dot(normalize(normalMatrix*nP),-normalize(vp)),bo=smoothstep(.42,.22,nv);bordeP=bo*uBorP;vPB=bordeP;
  float hu=max(uHumP,smoothstep(uMojP+.02,uMojP-.04,vPR.y)*step(.001,uMojP)),al=uAltoP*peine.w*uVisP*bo*uBorP*(1.-.6*hu); // mojado: el pelo se pega a la piel
  transformed+=nP*(al*hP-.0025*(1.-bo));vec3 vi=uVientoP-nP*dot(uVientoP,nP);transformed+=vi*al*hP*hP*(.8+.4*sin(uTP*9.+vPR.z*14.+vPR.y*9.));
  transformed+=normalize(tp+1e-5)*al*hP*hP*.9;} // la punta se tumba hacia donde cae el pelo: la pelusa del contorno no sale de punta
}
#include <project_vertex>
 if(uCapaP>.5&&bordeP<.002)gl_Position.z=gl_Position.w*1.5; // capa que mira de frente: detrás del plano lejano, se recorta`;
const F_COMUN = `varying vec3 vPR;varying vec3 vPN;varying vec3 vPT;varying vec3 vPV;varying float vPL;varying vec4 vPZ;varying vec2 vPQ;varying float vPH;varying float vPB;
uniform float uVisP;uniform float uBriP;uniform float uHumP;uniform vec4 uSucP;uniform float uCelP;uniform float uTumP;uniform float uLarP;uniform highp sampler3D uRuP;uniform float uAgoP;uniform float uPolP;uniform float uCalP;uniform vec4 uTraP;
uniform float uCapaP;uniform float uMojP;uniform float uSecP;uniform float uEscP;uniform vec4 uCicA[3];uniform vec4 uCicB[3];uniform vec4 uSanA[4];uniform vec4 uSanB[4];
float tonP=1.,altP=0.,polP=0.,cobP=1.,humP=0.,barP=0.,cicP=0.,escP=0.,pxP=1.,sanP=0.,sanF=0.,plP=0.;vec3 tonV=vec3(1.);
float hsP(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 hs3P(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vnP(vec3 x){return textureLod(uRuP,x*.03125,0.).r;} // sin derivadas: así las ramas por uCapaP son saltos de verdad y no se pintan las dos
const mat3 GIRP=mat3(.7071,.4082,.5774,-.7071,.4082,.5774,0.,-.8165,.5774); // la retícula, girada respecto al cuerpo: si no, se ve como una tela
// ruido arrastrado a lo largo del pelo: vetas finas que siguen el peinado
float vetaP(vec3 p,vec3 t,float f){t*=1.1/f;p=GIRP*p;t=GIRP*t;return (vnP((p-t*1.6)*f)+vnP((p-t*.55)*f)+vnP((p+t*.55)*f)+vnP((p+t*1.6)*f))*.25;}
// mechón: una raya corta a lo largo del pelo, no un disco (de muy cerca los discos parecen escamas)
vec3 mechonP(vec3 q,vec3 n,vec3 t){vec3 i=floor(q),h=hs3P(i),r=fract(q)-.5-(h-.5)*.45;r-=n*dot(r,n);t=normalize(t+(h.zxy-.5)*.55);r-=t*dot(r,t)*.80;return vec3(length(r),.45+.55*h.x,h.y);}
// color de una hebra a la altura h: la de la liebre va anillada (base gris, banda clara, punta negra) y no todas igual
vec3 hebraP(float h,float r){vec3 c=vec3((.66+.62*h)*(.80+.40*r));if(uAgoP<.01)return c;
 float pu=smoothstep(.70,.80,h)*step(.25,r),ba=smoothstep(.36,.48,h)*(1.-pu);vec3 a=mix(vec3(.70,.70,.73),vec3(1.34,1.20,.98),ba)*(.80+.40*r);a=mix(a,vec3(.13,.11,.10),pu*(.60+.40*step(.70,r)));return mix(c,a,uAgoP);}
float segP(vec3 p,vec3 a,vec3 b){vec3 ab=b-a;float t=clamp(dot(p-a,ab)/max(dot(ab,ab),1e-8),0.,1.);return length(p-a-ab*t);}
// lo que se decide una vez por píxel: mojado de charco por las patas, cicatrices y escarcha
void prepP(){pxP=max(length(dFdx(vPR)),length(dFdy(vPR)));humP=uHumP;float n1=vnP(vPR*20.);if(uMojP>.001)humP=max(humP,smoothstep(uMojP+.015,uMojP-.03,vPR.y+(n1-.5)*.035)*.9);
 if(uCicA[0].w>0.){float c=0.;for(int i=0;i<3;i++){float w=uCicA[i].w;if(w>0.)c=max(c,smoothstep(w,w*.3,segP(vPR,uCicA[i].xyz,uCicB[i].xyz)));}cicP=c*(.75+.25*n1);}
 if(uEscP>.001)escP=uEscP*smoothstep(-.1,.6,normalize(vPN).y)*(1.-humP)*smoothstep(.3,.7,vnP(vPR*55.)+.25);
 // sangre: manchas irregulares (uSanA: centro en reposo y radio; uSanB: cantidad, edad 0 fresca-1 seca, semilla)
 if(uSanA[0].w>0.){float n2=vnP(vPR*95.+7.)*.6+vnP(vPR*260.)*.4;for(int i=0;i<4;i++){float r=uSanA[i].w;if(r>0.){float d=length(vPR-uSanA[i].xyz)+(n2-.5)*r*.9;float m=smoothstep(r,r*.35,d)*uSanB[i].x;if(m>sanP){sanP=m;sanF=1.-uSanB[i].y;}}}
  sanP=clamp(sanP*(.75+.4*n1),0.,1.);humP=max(humP,sanP*sanF*.85);}}`;
// cuánto pelo hay en la piel p a la altura h (0 raíz, 1 punta). El mechón crece por octavas con la distancia para no bajar de ~2 px
const F_MECHA = `
vec3 mechaP(vec3 p,vec3 tP,vec3 nP,float h,float c0,float fo,float w){vec3 q=GIRP*(p-tP*uLarP*vPL*uTumP*h*(1.-.35*h)),tG=GIRP*tP;float gr=.50*(1.-.30*humP); // mojado: mechones apelmazados con piel entre ellos
 vec3 a=mechonP(q/c0,nP,tG);float k0=clamp((gr*(1.-h/a.y)-a.x)/max(w,.06)+.5,0.,1.),to=a.z,hr=h/a.y;
 if(fo>.01){vec3 b=mechonP(q/(c0*2.)+17.,nP,tG);k0=mix(k0,clamp((gr*(1.-h/b.y)-b.x)/max(w*.5,.06)+.5,0.,1.),fo);to=mix(to,b.z,fo);hr=mix(hr,h/b.y,fo);}
 return vec3(mix(k0,clamp(1.15-h*1.35,0.,1.),smoothstep(.6,1.3,w)*.7),to,min(hr,1.));} // cobertura, sorteo del mechón y altura relativa a su largo
// al alejarse los mechones pierden contraste antes de parecer escamas
float finoP(float c0,float fo){return smoothstep(.0052,.0016,c0*(1.+fo));}
void escalaP(float px,out float c0,out float fo,out float w){float oc=max(0.,log2(max(px*2.4/uCelP,1e-4))),o=floor(oc);fo=smoothstep(.25,.85,oc-o);c0=uCelP*exp2(o)*(1.+.8*humP);w=px/c0;}`;
// capas: lo que no tiene pelo no escribe nada (alfa 0 con cobertura). Sin discard, para no quitar a la piel la prueba de profundidad temprana
const F_CAPA = `
prepP();
if(uCapaP>.5){if(vPL<.03){gl_FragColor=vec4(0.);return;}vec3 nP=normalize(vPN),tP=normalize(vPT);float c0,fo,w;escalaP(pxP,c0,fo,w);
 vec3 m=mechaP(vPR,tP,GIRP*nP,vPH,c0,fo,w);vec3 fx=dFdx(vViewPosition),fy=dFdy(vViewPosition),nF=cross(fx,fy);float nvF=abs(dot(nF,normalize(vViewPosition)))*inversesqrt(max(dot(nF,nF),1e-20)); // cara real del triángulo: si mira de frente (piel plegada, normal con piel torcida) no es contorno
 cobP=mix(m.x,clamp(1.1-vPH*1.25,0.,1.),.25)*smoothstep(0.,.15,uVisP)*smoothstep(.02,.55,vPB)*(1.-cicP)*smoothstep(.55,.30,nvF)*(1.-smoothstep(.12,.55,vPQ.y))*(1.-vPZ.w); // ni en los huecos (garganta, axila, ingle) ni junto a ojos y bocaif(cobP<.07){gl_FragColor=vec4(0.);return;}
 float k=uVisP*(.4+.6*vPB)*(.25+.75*finoP(c0,fo));tonV=mix(vec3(1.),hebraP(.35+.65*m.z,m.y)*(.66+.68*vetaP(vPR,tP,1./(c0*3.))),k*.85); // el contorno, del tono del manto: poca variación entre hebras (si no, sal y pimienta)tonP=dot(tonV,vec3(.3333));
#if PDBG==7||PDBG==9
tonV=vec3(.8);
#endif
#if PDBG==8
tonV=vec3(.6);
#endif
}
`;
const F_COLOR = `{
 if(uCapaP<.5){vec3 tP=normalize(vPT);float px=pxP,cf=smoothstep(.03,.5,vPL)*uVisP;
  float f2=px<.006?(vetaP(vPR,tP,260.)-.5)*smoothstep(.006,.0018,px):0.;tonP=1.+f2*.75*step(.03,vPL);tonV=vec3(tonP);
  if(cf>.01&&px<uCelP*3.){vec3 nP=GIRP*normalize(vPN);float c0,fo,w,re=1.;vec3 su=vec3(0.);escalaP(px,c0,fo,w);float gr=.62+.76*vetaP(vPR,tP,1./(c0*3.));
   for(int i=0;i<5;i++){float h=.92-float(i)*.19;vec3 m=mechaP(vPR,tP,nP,h,c0,fo,w);su+=re*m.x*hebraP(m.z,m.y);re*=1.-m.x;if(re<.05)break;}
   su+=re*.55*(1.-.25*humP);tonV=mix(tonV,su*gr*1.06,cf*finoP(c0,fo));tonP=dot(tonV,vec3(.3333));altP=(1.-re)*.4;}
  // liebre: moteado que se sigue viendo de lejos, a grumos de pelos con punta negra y banda clara
  if(uAgoP>.01){float mo=vnP(vPR*170.+vnP(vPR*31.)*2.)*.62+vnP(vPR*420.)*.38,lo=smoothstep(.0012,.006,px);tonV*=mix(vec3(1.),mix(vec3(.66,.64,.63),vec3(1.24,1.14,.98),smoothstep(.30,.70,mo)),uAgoP*cf*(.45+.55*lo));tonP=dot(tonV,vec3(.3333));}}
 // polvo: velo claro y mate que se asienta entre el pelo, más en el lomo y en las patas
 if(uPolP>.001){float pn=vnP(vPR*9.+3.)*.6+vnP(vPR*41.)*.4;polP=uPolP*smoothstep(.22,.62,pn+uPolP*.25)*(.6+.4*vnP(vPR*160.))*(.55+.45*smoothstep(-.3,.7,normalize(vPN).y)+.4*smoothstep(.30,.05,vPR.y))*smoothstep(.03,.2,vPL);polP=clamp(polP,0.,1.);}
 // barro por zonas: sube desde las manos y las patas, salpica el vientre y el pecho; fresco es oscuro y brilla, seco se aclara y se cuartea
 {float h=uSucP.w;if(h>.001){float n1=vnP(vPR*16.),n2=vnP(vPR*90.),ny=normalize(vPN).y;
   float pa=smoothstep(h,h*.6,vPR.y+(n1-.5)*h*.7),vi=smoothstep(-.30,-.75,ny)*smoothstep(.10,.28,h)*smoothstep(.42,.66,vnP(vPR*38.+5.)+h*.4),sa=smoothstep(.10,.30,h)*smoothstep(.72,.86,vnP(vPR*70.+11.))*smoothstep(h*2.2,h*.8,vPR.y);
   barP=clamp(max(pa,max(vi*.85,sa))*(.55+.65*n2),0.,1.);}
  barP=max(barP,vPZ.y);
  if(barP>.001){float n3=vnP(vPR*140.);vec3 bc=uSucP.rgb*(.7+.5*n3),bs=mix(bc,vec3(dot(bc,vec3(.33))),.45)*1.7+.012;bc=mix(bc*.62,bs,uSecP*(.55+.45*smoothstep(.35,.6,vnP(vPR*260.))));diffuseColor.rgb=mix(diffuseColor.rgb,bc,barP*.88);}}
 // sangre: roja oscura y algo traslúcida fresca, casi marrón negruzca al secar; en un pelaje negro apenas cambia el tono
 if(sanP>.001){vec3 sc=mix(vec3(.105,.012,.010),vec3(.045,.016,.012),1.-sanF)*(.8+.4*vnP(vPR*330.));float ld=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,min(diffuseColor.rgb,sc*1.6)*.55+sc*.45,sanP*(.12+.78*smoothstep(.005,.06,ld)));} // en negro solo se nota el brillo húmedo
 // cicatriz: raya sin pelo, de piel más clara y algo rosada
 diffuseColor.rgb*=mix(tonV,vec3(1.),cicP*.8)*mix(1.,.50,humP);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.17,.155),cicP*.7);
 diffuseColor.rgb+=vec3(.0055,.0048,.0044)*(1.-smoothstep(.0,.05,dot(diffuseColor.rgb,vec3(.33))))*smoothstep(.03,.2,vPL); // el pelo negro de verdad no baja del 3-4 % de albedo
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.185,.165)*(.8+.4*vnP(vPR*210.)),polP*.50*(1.-.6*humP));
 // escarcha en las puntas: blanco azulado que se va con el sol y al mojarse
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.43,.48),escP*.22*smoothstep(.85,1.2,tonP+vnP(vPR*700.)*.4));
}
#include <alphatest_fragment>`;
const F_NORMAL = `#include <clearcoat_normal_fragment_begin>
{float bm=barP*(1.-uSecP); // barro fresco: liso y brillante
 roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.80-.35*humP),smoothstep(.03,.25,vPL));roughnessFactor=mix(roughnessFactor,.35,bm*.8);roughnessFactor=mix(roughnessFactor,.95,barP*uSecP);roughnessFactor=mix(roughnessFactor,.28,sanP*sanF*.85);}
{vec3 fn=cross(dFdx(vViewPosition),dFdy(vViewPosition));plP=smoothstep(.30,-.15,dot(fn,normalize(vNormal)*faceDirection)*inversesqrt(max(dot(fn,fn),1e-20)));} // piel plegada: la cara se ve de frente y la normal con piel apunta a otro lado
if(uCapaP>.5)normal=normalize(vNormal)*faceDirection; // capas: normal lisa, sin el relieve de la piel (de canto el relieve da puntos blancos y negros)
{vec3 tv=normalize(vPV-normal*dot(vPV,normal));
 float al=0.;

 if(uCapaP>.5){
#if PDBG!=14
normal=normalize(normal+tv*.35*vPH*uVisP);
#endif
}
 else{ // piel: poros, venas, tendones de las patas, pliegues del codo y del cuello, cicatrices y grumos de barro (relieve)
  float px=pxP,fd=smoothstep(.004,.0009,px);al=(vnP(vPR*650.)-.5)*.00022*smoothstep(.0012,.0004,px);
  if(vPZ.x>.01){vec3 qv=vPR*vec3(15.,11.,13.)+(vnP(vPR*9.)-.5)*3.2;float r1=1.-abs(vnP(qv)*2.-1.),r2=1.-abs(vnP(qv*2.1+9.)*2.-1.);al+=vPZ.x*(.0024*smoothstep(.80,1.,r1)+.0011*smoothstep(.84,1.,r2))*smoothstep(.012,.003,px);}
  if(fd>.01&&vPQ.x+vPQ.y>.02){vec3 tP=normalize(vPT),nP=normalize(vPN),bP=normalize(cross(nP,tP)+1e-5);float u=dot(vPR,bP),v=dot(vPR,tP),fu=length(vec2(dFdx(u),dFdy(u))),fv=length(vec2(dFdx(v),dFdy(v))); // cuánto cambian por píxel: donde el peinado gira (junto al ojo) las rayas se apagan antes de hacer muaré
   float te=1.-abs(vnP(vec3(u*48.,v*4.,3.7))*2.-1.);al+=vPQ.x*.0011*smoothstep(.55,1.,te)*fd*smoothstep(.09,.03,fu*48.)*smoothstep(.9,.3,fv*4.); // tendones y venas largas de la caña
   float pl=sin(v*1100.+vnP(vec3(u*40.,v*40.,1.))*7.);al-=vPQ.y*.0009*smoothstep(.2,1.,pl)*smoothstep(1.,.35,fv*1100.)*smoothstep(.35,.65,vnP(vec3(u*25.,v*9.,8.)))*fd;} // pliegues de través
  al-=cicP*.0007*fd;
#if PDBG==27
al=0.;
#endif
if(barP>.01)al+=barP*(vnP(vPR*380.)-.45)*.0012*fd*(.4+.6*uSecP);}
 {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;vec3 gr=sign(dt)*(dFdx(al)*r1+dFdy(al)*r2);if(uCapaP<.5)normal=normalize(abs(dt)*normal-gr);}
}`;
// Luz de fibra (Marschner simplificado): R, brillo blanco desplazado hacia la raíz; TT, la luz que atraviesa el pelo a contraluz;
// TRT, segundo brillo del color del pelo hacia la punta. La absorción sale del color (Chiang 2016). Más: orejas finas que
// dejan pasar la luz rojiza, terminador suave y reflejo satinado del cielo estirado a lo largo del pelo.
const F_LUZ = `
vec3 fibP=vec3(0.);
#if NUM_DIR_LIGHTS>0
{vec3 lc=directLight.color,lu=directionalLights[NUM_DIR_LIGHTS-1].color,L=directLight.direction,V=normalize(vViewPosition);float pel=smoothstep(.03,.25,vPL)*(1.-.75*barP)*(1.-cicP)*(1.-.6*sanP),nl=dot(normal,L),nv=saturate(dot(normal,V));
 vec3 T=vPV-normal*dot(vPV,normal);T=dot(T,T)>1e-8?normalize(T):normalize(cross(normal,vec3(0.,1.,0.))+1e-4);
 vec3 dc=diffuseColor.rgb,ab=clamp(dc*uTraP.x,.003,.92),sa=log(ab)*(1./5.89);sa*=sa;
 float jt=clamp(tonP-1.,-.5,.5)*.06,sI=clamp(dot(L,T),-.999,.999),sR=clamp(dot(V,T),-.999,.999),tI=sI*(1.+sI*sI*(.1667+.075*sI*sI)),tR=sR*(1.+sR*sR*(.1667+.075*sR*sR)),tH=.5*(tI+tR),cD=max(cos(.5*(tR-tI)),.05),cI=sqrt(1.-sI*sI);
 vec3 Lp=L-T*sI,Vp=V-T*sR;float cP=dot(Lp,Vp)*inversesqrt(max(dot(Lp,Lp)*dot(Vp,Vp),1e-8)),cH=sqrt(saturate(.5+.5*cP));
 float bR=mix(.22,.11,saturate(uBriP))*mix(1.,.55,humP)*(1.+.8*polP),aR=-.06+jt;
 float MR=exp(-(tH-aR)*(tH-aR)/(2.*bR*bR))/(bR*2.5066),MTT=exp(-(tH+aR*.5)*(tH+aR*.5)/(.5*bR*bR))/(bR*1.2533),MTRT=exp(-(tH+aR*1.5)*(tH+aR*1.5)/(8.*bR*bR))/(bR*5.0133);
 float fR=.046+.954*pow(1.-cD*cH,5.),fT=(1.-fR)*(1.-fR);vec3 aT=exp(-sa*(2./cD));
 float NTT=exp(-(1.+cP)*6.7); // (pi-phi)^2 ~ 2(1+cos phi): la luz que sale por detrás, sin acos
 float vis=smoothstep(-.12,.30,nl),rim=pow(1.-nv,1.6),visT=smoothstep(-.45,.10,nl);vec3 lT=mix(lc,lu,rim*.85); // en el contorno el pelo asoma por fuera de la sombra del cuerpo
 // en un pelaje solo se ve la cara de la hebra que mira hacia fuera: el brillo sigue las curvas del cuerpo, no todo el costado
 vec3 H=normalize(L+V),Hp=normalize(H-T*dot(H,T)+1e-5);float cara=saturate(dot(Hp,normal)),mR=pow(cara,mix(16.,30.,humP)),mT=pow(cara,5.);
 vec3 R=vec3(MR*.25*cH*fR*mR),TRT=MTRT*.9*fT*fR*aT*aT*mT,TT=MTT*NTT*fT*aT;
 fibP=cI*uTraP.y*(lc*vis*(R*uBriP*(1.+.8*humP)+TRT*uBriP)*(1.-.75*polP)*mix(.75+.5*hsP(floor(vPR*900.)),.55,uCapaP)+lT*visT*TT*(.12+rim*.88)*(1.+polP));
 reflectedLight.directSpecular=mix(reflectedLight.directSpecular,fibP,pel);
 // barro fresco y escarcha: brillo de agua y destellos de hielo
 float nh=saturate(dot(normal,H));reflectedLight.directSpecular+=lc*saturate(nl)*(sanP*sanF*.05*pow(nh,90.)+barP*(1.-uSecP)*.06*pow(nh,70.)+escP*.9*step(.988,hsP(floor(vPR*2600.)))*pow(nh,8.));
 // terminador suave y algo cálido: la luz se cuela entre el pelo y bajo la piel antes de la sombra
 float wr=saturate((nl+.38)/1.38)-saturate(nl);
#if PDBG==11
if(uCapaP>.5)wr=0.;
#endif
reflectedLight.directDiffuse+=lc*dc*wr*pel*vec3(.55,.42,.32);
 // orejas y pliegues finos a contraluz: la luz atraviesa la piel y sale rojiza (no la tapa la sombra de la propia oreja)
 float fi=vPZ.z;if(fi>.01){vec3 su=mix(lc,lu,.8);float at=saturate(-nl*.75+.25)*(.25+.75*pow(saturate(dot(-L,V)),2.5));reflectedLight.directDiffuse+=su*fi*at*uTraP.z*(vec3(.90,.24,.11)*(.25+.75*sqrt(saturate(dc*3.)))+dc*.4);}
 // contorno: las puntas del pelo encendidas cuando el sol viene de detrás
 
#if PDBG==12
if(uCapaP<.5)
#endif
reflectedLight.directDiffuse+=lT*pel*pow(1.-nv,2.4)*pow(saturate(dot(-L,V)),2.)*visT*(dc*.55+.03)*(1.-.5*humP);

#if PDBG==13
if(uCapaP<.5)
#endif
 reflectedLight.indirectDiffuse*=1.+.30*rim*pel;}
#endif
// en un pliegue (triángulos dados la vuelta) no hay brillo ni reflejo: es un hueco en sombra, no una cara al cielo
reflectedLight.directSpecular*=1.-.8*plP;reflectedLight.indirectSpecular*=1.-.9*plP;reflectedLight.directDiffuse*=1.-.45*plP;reflectedLight.indirectDiffuse*=1.-.35*plP;
#include <lights_fragment_end>
// reflejo del cielo a lo largo del pelo: satinado, de lado a lado de cada mechón (una lectura, más borrosa a lo largo del mechón)
#if defined(USE_ENVMAP)&&defined(ENVMAP_TYPE_CUBE_UV)
{float pel=smoothstep(.03,.25,vPL)*(1.-.75*barP)*(1.-cicP);if(pel>.01){vec3 V=normalize(vViewPosition),T=vPV-normal*dot(vPV,normal);T=dot(T,T)>1e-8?normalize(T):vec3(1.,0.,0.);float nv=saturate(dot(normal,V));
 vec3 R0=reflect(-V,normal);float tr=dot(R0,T);vec3 Rp=R0-T*tr,Rx=cross(T,Rp);float rg=mix(.62,.38,saturate(uBriP))*mix(1.,.6,humP)+.25*polP;
 vec3 e=textureCubeUV(envMap,inverseTransformDirection(R0,viewMatrix),rg).rgb*1.2;float pe=1.2;

 e*=envMapIntensity/max(pe,.2)*(.70+.6*saturate(tonP));float fr=uCapaP>.5?.046+.22*pow(1.-nv,3.):.046+.954*pow(1.-nv,5.); // capas: siempre de canto, con Fresnel entero el cielo las blanquea
 reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,min(e,vec3(2.5))*fr*(1.-.9*plP)*uTraP.w*(.45+min(uBriP,1.))*(.10+1.40*(1.-smoothstep(.0,.06,dot(diffuseColor.rgb,vec3(.33))))) /* en un pelaje claro el cielo apenas se nota; en el negro es casi todo lo que se ve */*(1.+.6*humP)*(1.-.8*polP),pel);}}
#endif`;

/**
 * Pone pelo a una malla con esqueleto. Devuelve { actualizar(dt, viento, vel), nivel(n), suciedad(h), humedad(n), pisar(dt, suelo), mojar(h),
 * escarcha(n), sacudir(), polvo(n), liberar(), malla }.
 * largo: metros · alto: cuánto se levanta de la piel (0-1; 0,3 pegado, 0,8 mullido) · densidad: mechones por milímetro (0,8 normal)
 * brillo 0-1,5 · humedad 0-1 · suciedad: altura en metros · barro: color · calidad 0-2
 * direccion(p, normal, d), largoEn(p, normal), pielEn(p, normal)->[venas, mugre], remolinos: [{ p:[x,y,z], r, giro }], patas, cabeza: peinado por zonas
 * moteado 0-1 (pelo anillado con punta negra; la liebre lo trae a 0,9) · polvo 0-1 · finoEn(p, normal)->0..1 (deja o quita la luz que atraviesa
 * las partes finas, que se calculan solas) · luz: [albedo, brillo de fibra, orejas, cielo] · clave 'liebre...': pelo 1,3 veces más largo
 * salvo largoFijo: true · zonaEn(p, normal)->[tendones, pliegues] 0..1 (si no, salen solos: patas y huecos) · cicatrices 0-3 y semilla.
 */
export function aplicarPelo(THREE, malla, o = {}) {
  const liebre = /^liebre/.test(o.clave || ''), { alto = .35, densidad = .8, brillo = .8, humedad = 0, suciedad = 0, barro = 0x5a4330, calidad = 1, moteado = liebre ? .9 : 0, polvo = 0 } = o, largo = (o.largo ?? .005) * (liebre && !o.largoFijo ? 1.3 : 1), base = malla.material, geo = malla.geometry; if (o.clave === undefined) o.clave = 'pelo' + (++ID);
  const z = peinaMalla(THREE, geo, o), p0 = geo.attributes._p0 ? '_p0' : 'position', bc = new THREE.Color(barro);
  const SA = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)), SB = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)), CA = [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)), CB = [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)); // ojo: w = 1 por defecto
  cicatrices(geo, z, o.cicatrices | 0, o.semilla ?? 1, CA, CB);
  const U = { uVientoP: { value: new THREE.Vector3() }, uNP: { value: 8 }, uAltoP: { value: largo * alto }, uVisP: { value: 0 }, uBorP: { value: 0 }, uTP: { value: 0 }, uBriP: { value: brillo }, uHumP: { value: humedad }, uSucP: { value: new THREE.Vector4(bc.r, bc.g, bc.b, suciedad) }, uCelP: { value: .001 / densidad }, uTumP: { value: Math.sqrt(Math.max(0, 1 - alto * alto)) }, uLarP: { value: largo }, uRuP: { value: ruido3(THREE) }, uAgoP: { value: moteado }, uPolP: { value: polvo }, uCalP: { value: 1 }, uTraP: { value: new THREE.Vector4(...(o.luz || LUZ)) },
    uMojP: { value: 0 }, uSecP: { value: 1 }, uEscP: { value: 0 }, uCicA: { value: CA }, uCicB: { value: CB }, uSanA: { value: SA }, uSanB: { value: SB } };
  geo.setAttribute('peine', z.peine); geo.setAttribute('pielP', z.piel); geo.setAttribute('zonaP', z.zona);
  // la piel y las capas comparten programa: misma clave y mismo texto; solo cambia uCapaP, que va aparte en cada material
  const compila0 = base.onBeforeCompile, clave0 = base.customProgramCacheKey, claveB = clave0.call(base), viste = (mat, capa) => {
    mat.onBeforeCompile = function (s, r) {
      compila0.call(base, s, r); Object.assign(s.uniforms, U, { uCapaP: { value: capa ? 1 : 0 } }); const cambia = (k, a, b) => { if (!s[k].includes(a)) console.warn('[pelo] no encuentro ' + a); s[k] = s[k].replace(a, b); };
      cambia('vertexShader', '#include <common>', '#include <common>\n' + V_COMUN); cambia('vertexShader', '#include <project_vertex>', V_FIN(p0));
      cambia('fragmentShader', '#include <common>', '#include <common>\n' + F_COMUN + F_MECHA); cambia('fragmentShader', '#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + F_CAPA);
      cambia('fragmentShader', '#include <alphatest_fragment>', F_COLOR); cambia('fragmentShader', '#include <clearcoat_normal_fragment_begin>', F_NORMAL); cambia('fragmentShader', '#include <lights_fragment_end>', F_LUZ+'\n#if PDBG==4\nif(uCapaP>.5){reflectedLight.directSpecular*=0.;reflectedLight.indirectSpecular*=0.;}\n#endif\n#if PDBG==6\nif(uCapaP>.5){reflectedLight.directDiffuse*=0.;reflectedLight.indirectDiffuse*=0.;}\n#endif\n');
      cambia('fragmentShader', '#include <dithering_fragment>', '#include <dithering_fragment>\nif(uCapaP>.5)gl_FragColor.a=cobP;\n#if PDBG==1\nif(uCapaP>.5)gl_FragColor.rgb=vec3(1.,0.,0.);\n#endif\n#if PDBG==20\ngl_FragColor.rgb=tonV*.5;\n#endif\n#if PDBG==21\ngl_FragColor.rgb=diffuseColor.rgb;\n#endif\n#if PDBG==22\ngl_FragColor.rgb=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*.5;\n#endif\n#if PDBG==23\ngl_FragColor.rgb=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*2.;\n#endif\n#if PDBG==24\ngl_FragColor.rgb=cc*2.;\n#endif\n#if PDBG==25\ngl_FragColor.rgb=vec3(vA.r,vMus,0.);\n#endif\n#if PDBG==26\ngl_FragColor.rgb=vec3(vPQ.y,uCapaP*.5,0.);\n#endif\n#if PDBG==18\nif(uCapaP>.5)gl_FragColor.rgb=vec3(vA.b,vA.g,0.);\n#endif\n#if PDBG==5||PDBG==9\nif(uCapaP>.5)gl_FragColor.rgb=diffuseColor.rgb;\n#endif\n#if PDBG==3\n{uvec3 bb=(floatBitsToUint(gl_FragColor.rgb)>>23u)&255u;if(any(equal(bb,uvec3(255u))))gl_FragColor.rgb=vec3(0.,1.,0.);else if(max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b))>2.)gl_FragColor.rgb=vec3(0.,0.,1.);else gl_FragColor.rgb*=.3;}\n#endif\n'); s.fragmentShader='#define PDBG '+(globalThis.__peloDbg|0)+'\n'+s.fragmentShader;
    }; mat.customProgramCacheKey = () => claveB + '|pelo2' + p0; mat.needsUpdate = true;
  };
  const mc = base.clone(); viste(mc, true); viste(base, false); mc.alphaToCoverage = true; soloCobertura(THREE, mc); mc.side = base.side; // la alfa solo decide la cobertura: si se escribiera, el lienzo quedaría medio transparente en el contorno y asomaría el fondo de la página (borde gris claro) // opaca como la piel (si no, three le da otro programa); el lienzo no tiene alfa
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const idx = new Float32Array(CAPAS_MAX); for (let i = 0; i < CAPAS_MAX; i++) idx[i] = i; g.setAttribute('capaP', new THREE.InstancedBufferAttribute(idx, 1)); g.instanceCount = 0;
  const m = new THREE.SkinnedMesh(g, mc); m.name = 'pelo'; m.bind(malla.skeleton, malla.bindMatrix); m.bindMode = malla.bindMode; m.position.copy(malla.position); m.quaternion.copy(malla.quaternion); m.scale.copy(malla.scale); m.boundingSphere = malla.boundingSphere || new THREE.Sphere(new THREE.Vector3(0, .8, 0), 3); m.boundingBox = malla.boundingBox || null; m.castShadow = false; m.receiveShadow = true; m.renderOrder = (malla.renderOrder || 0) + .5; // después de la piel: lo que no asoma lo descarta la profundidad
  malla.parent.add(m);
  let q = lim(calidad | 0, 0, 2), activo = true, pol0 = polvo, h0 = suciedad, polA = 0; U.uCalP.value = q; const c = new THREE.Vector3(), tam = new THREE.Vector2(), v = new THREE.Vector3(), vs = new THREE.Vector3(), mi = new THREE.Matrix3();
  // nivel por tamaño en pantalla, continuo: el pelo se acuesta y se funde con la piel antes de que desaparezcan las capas.
  // Sin capas la malla de pelo se esconde (ni llamada ni vértices): de lejos el pelo cuesta lo que la piel sola
  const antes0 = malla.onBeforeRender; malla.onBeforeRender = m.onBeforeRender = (r, _, cam) => {
    const rt = r.getRenderTarget(); if (rt) tam.set(rt.width, rt.height); else r.getDrawingBufferSize(tam); c.copy(m.boundingSphere.center).applyMatrix4(malla.matrixWorld); const e = malla.matrixWorld.elements, esc = Math.hypot(e[0], e[1], e[2]), d = cam.isPerspectiveCamera ? Math.max(.15, c.distanceTo(v.setFromMatrixPosition(cam.matrixWorld)) - m.boundingSphere.radius * esc * .45) : 6, px = cam.projectionMatrix.elements[5] * tam.y / 2 / (cam.isPerspectiveCamera ? d : 1);
    const vis = activo ? sv(.45, 2.4, largo * esc * px * (.7 + .3 * CALIDAD[q].k)) : 0, hp = largo * alto * esc * px * vis, bor = sv(.9, 2.4, hp), n = bor > .004 ? Math.min(CALIDAD[q].n, 1.6 + 1.05 * CALIDAD[q].k * largo * alto * esc * px * Math.sqrt(vis)) : 0; // capas según los píxeles que levanta el pelo
    U.uVisP.value = vis; U.uBorP.value = bor; U.uNP.value = Math.max(n, 1); g.instanceCount = Math.min(CAPAS_MAX, Math.ceil(n)); m.visible = n > 0 && malla.visible; mc.uniformsNeedUpdate = base.uniformsNeedUpdate = true;
  };
  const ponBarro = h => { U.uSucP.value.w = h; U.uPolP.value = Math.max(pol0, polA, sv(.0, .3, h) * .35 * U.uSecP.value); };
  const api = {
    malla: m, material: mc, uniforms: U,
    actualizar(dt, viento, vel) { // viento y vel: Vector3 del mundo (m/s); el pelo se tumba y tiembla con el aire que recibe. El barro se seca y el agua se va
      U.uTP.value = (U.uTP.value + dt * (1 + .12 * (vel ? vel.length() : 0))) % 1e3; v.set(0, 0, 0); if (viento) v.add(viento); if (vel) v.sub(vel); const l = v.length(); if (l > 1e-4) v.multiplyScalar(Math.min(1.1, l * .09) / l); vs.lerp(v.applyMatrix3(mi.setFromMatrix4(malla.matrixWorld).invert()), 1 - Math.exp(-dt * 7)); U.uVientoP.value.copy(vs);
      U.uSecP.value = Math.min(1, U.uSecP.value + dt / 150); for (const b of SB) if (b.x > 0) b.y = Math.min(1, b.y + dt / 100); // la sangre se seca en minuto y medio
      U.uMojP.value = Math.max(0, U.uMojP.value - dt * .0012); U.uEscP.value = Math.max(0, U.uEscP.value - dt * .004 * (1 + (vel ? vel.length() : 0) * .3));
    },
    nivel(n) { activo = n >= 0; q = lim(n | 0, 0, 2); U.uCalP.value = q; },
    suciedad(h) { h0 = h; ponBarro(h); }, polvo(n) { pol0 = lim(n, 0, 1); U.uPolP.value = Math.max(pol0, polA); }, humedad(h) { U.uHumP.value = lim(h, 0, 1); },
    /** cada fotograma de carrera, en vez de suciedad(): el suelo decide si mancha de barro (mojado) o de polvo (seco).
     *  suelo: 'barbecho'|'siembra'|'camino'|'linde'|'rastrojo' o {tipo, charco 0-1, helada 0-1, lluvia 0-1}; vel en m/s */
    pisar(dt, suelo, vel = 0) {
      const s = typeof suelo === 'string' ? { tipo: suelo } : (suelo || {}), b = { barbecho: 1, siembra: .9, camino: .45, linde: .35 }[s.tipo] ?? .2, mo = Math.max(s.charco || 0, (s.helada || 0) * .6, s.lluvia || 0), k = dt * vel * b;
      if (mo > .15) { h0 = Math.min(.34, h0 + k * .006 * mo); U.uSecP.value = Math.max(0, U.uSecP.value - k * .08 * mo); } else polA = Math.min(.7, polA + k * .0025);
      if (s.charco) U.uMojP.value = Math.max(U.uMojP.value, s.charco * (.07 + .16 * Math.min(vel / 9, 1))); if (s.helada) U.uMojP.value = Math.max(U.uMojP.value, s.helada * .06 * Math.min(vel / 4, 1));
      ponBarro(h0);
    },
    /** mancha de sangre en el pelo. donde: punto del mundo (Vector3) o zona: 'hocico' | 'boca' | 'cuello' | 'lomo'.
     *  radio en metros (0,015-0,05), cantidad 0-1. Hasta 4 manchas; la más vieja se sustituye. Con sangre(false) no hace nada */
    manchar(donde, radio = .03, cantidad = .8) { if (!SANGRE) return; const r = zonaReposo(THREE, malla, z, donde); if (!r) return; let k = SA.findIndex(a => a.w === 0); if (k < 0) { k = 0; for (let i = 1; i < 4; i++) if (SB[i].y > SB[k].y) k = i; }
      SA[k].set(r.x, r.y, r.z, lim(radio, .005, .08)); SB[k].set(lim(cantidad, 0, 1), 0, Math.random(), 0); },
    limpiar() { SA.forEach(a => a.set(0, 0, 0, 0)); SB.forEach(b => b.set(0, 0, 0, 0)); }, // al lavarlo o al empezar otra partida
    cicatrices(n, semilla = 1) { CA.forEach(x => x.set(0, 0, 0, 0)); cicatrices(geo, z, n | 0, semilla, CA, CB); }, // 0-3 rayas viejas sin pelo, por semilla
    mojar(h) { U.uMojP.value = Math.max(U.uMojP.value, h); }, // patas mojadas hasta h metros (charco, rocío); se seca solo
    escarcha(n) { U.uEscP.value = lim(n, 0, 1); }, // escarcha en el lomo tras la noche al raso; se funde sola con el movimiento
    sacudir() { polA *= .3; pol0 *= .5; U.uEscP.value = 0; if (U.uSecP.value > .6) h0 *= .55; U.uHumP.value *= .5; ponBarro(h0); },
    liberar() { m.removeFromParent(); g.dispose(); mc.dispose(); base.onBeforeCompile = compila0; base.customProgramCacheKey = clave0; base.needsUpdate = true; malla.onBeforeRender = antes0; PELOS.delete(api); },
  };
  PELOS.add(api); return api;
}

// cicatrices viejas por semilla: rayas cortas sin pelo en el tronco, lejos de patas, cara y partes finas
function cicatrices(geo, z, n, sem, A, B) {
  if (!n) return; const P = geo.attributes._p0 || geo.attributes.position, N = geo.attributes.normal, Pe = z.peine, Q = z.zona, Pi = z.piel; let k = (sem * 2654435761 >>> 0) || 1; const rnd = () => (k = (k * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let c = 0, t = 0; c < Math.min(n, 3) && t < 400; t++) {
    const i = Math.floor(rnd() * P.count); if (Pe.getW(i) < .6 || Q.getX(i) > .2 || Pi.getZ(i) > .1 || Math.abs(N.getX(i)) < .55) continue; // en los costados, donde se ven
    const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), dx = Pe.getX(i), dy = Pe.getY(i), dz = Pe.getZ(i), bx = ny * dz - nz * dy, by = nz * dx - nx * dz, bz = nx * dy - ny * dx, a = (rnd() - .5) * 2.2, ca = Math.cos(a), sa = Math.sin(a), L = .018 + .04 * rnd();
    const ux = dx * ca + bx * sa, uy = dy * ca + by * sa, uz = dz * ca + bz * sa, x = P.getX(i), y = P.getY(i), zz = P.getZ(i);
    A[c].set(x - ux * L * .5, y - uy * L * .5, zz - uz * L * .5, .0022 + .0018 * rnd()); B[c].set(x + ux * L * .5, y + uy * L * .5, zz + uz * L * .5, 0); c++;
  }
}

// ---- vaho: aliento visible en frío. Una nube de puntos para todos los animales (una llamada). Lo llama quien sabe cuándo respira.
// Cada soplo son varias bocanadas blandas: ruido que se deshace por el borde, crece, se estira con su marcha y con el viento y se apaga
/** crearVaho(THREE, escena) -> { soplo(boca: Vector3, dir: Vector3, fuerza 0-1), actualizar(dt, viento?: Vector3, camara?), frio(0-1), objeto, liberar() } */
export function crearVaho(THREE, escena, max = 220) {
  const P = new Float32Array(max * 3), D = new Float32Array(max * 4), V = new Float32Array(max * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('vida', new THREE.BufferAttribute(D, 4)); g.setAttribute('marcha', new THREE.BufferAttribute(V, 3)); g.setDrawRange(0, max);
  const U = { uFrio: { value: 1 }, uEsc: { value: 600 }, uT: { value: 0 }, uViento: { value: new THREE.Vector3() }, uLuz: { value: new THREE.Color(.38, .39, .41) }, uSol: { value: new THREE.Vector3(0, 1, 0) }, uSolC: { value: new THREE.Color(1, .8, .6) } }, mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false,
    // vida: x edad 0-1, y fuerza, z semilla, w duración (s) · marcha: velocidad del mundo (m/s)
    vertexShader: `attribute vec4 vida;attribute vec3 marcha;varying vec4 vV;varying vec3 vE;varying vec2 vC;uniform float uEsc;uniform vec3 uViento;uniform vec3 uSol;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float t=vida.x;vV=vida;
 // hacia dónde se estira en pantalla: su marcha y el viento, proyectados
 vec3 m=marcha+uViento*.6;vec4 q=projectionMatrix*(mv+viewMatrix*vec4(m*.25,0.));vec2 d=q.xy/q.w-gl_Position.xy/gl_Position.w;float l=length(d*vec2(1.,.6))*3.;vE=vec3(l>1e-4?d/length(d):vec2(1.,0.),min(l,1.6)*smoothstep(0.,.35,t));
 float sz=(.05+.30*sqrt(t))*(.6+.4*vida.y)*(1.+vE.z*.7);gl_PointSize=t>0.&&t<1.?min(uEsc*sz/-mv.z,uEsc*.12):0.;
 // x: se apaga cerca de la cámara (nada a menos de 1,2 m; el galope ya lo apaga la velocidad) · y: contraluz, más claro mirando hacia el sol
 vec3 wp=(modelMatrix*vec4(position,1.)).xyz;vC=vec2(smoothstep(1.2,2.6,-mv.z),pow(max(dot(normalize(wp-cameraPosition),uSol),0.),5.));}`,
    fragmentShader: `varying vec4 vV;varying vec3 vE;varying vec2 vC;uniform float uFrio;uniform float uT;uniform vec3 uLuz;uniform vec3 uSolC;
float hV(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float nV(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hV(i),hV(i+vec2(1,0)),f.x),mix(hV(i+vec2(0,1)),hV(i+1.),f.x),f.y);}
void main(){vec2 c=gl_PointCoord-.5;c.y=-c.y;vec2 d=vE.xy,e=vec2(-d.y,d.x);float s=vE.z;
 vec2 u=vec2(dot(c,d)/(1.+s*.25),dot(c,e)*(1.+s))*2.;float r=dot(u,u); // estirada a lo largo de su marcha
 if(r>1.)discard;
 float t=vV.x,k=vV.z*17.;vec2 w=u*1.6+vec2(k,k*1.7)+vec2(-uT*.35,uT*.22)-d*t*1.5; // el ruido se arrastra y se deshace
 float n=nV(w)*.5+nV(w*2.13+3.1)*.3+nV(w*4.37+7.7)*.2; // jirones: el borde lo decide el ruido, no el círculo
 float b=smoothstep(.05,.55,n*1.25-r*.85-t*.25)*smoothstep(1.,.55,r);
 float a=b*smoothstep(0.,.12,t)*pow(1.-t,1.4)*.32*uFrio*vV.y*vC.x;
 if(a<.003)discard;gl_FragColor=vec4(uLuz+uSolC*vC.y*.35,a);} /* color con la luz de la escena: el gris de la niebla, algo dorado a contraluz */` });
  const o = new THREE.Points(g, mat); o.frustumCulled = false; o.renderOrder = 10; o.name = 'vaho'; escena.add(o); let i0 = 0, sol = null, amb = [], tB = 0; const tam = new THREE.Vector2(), cs = new THREE.Color(), PREV = [];
  // en cada pintado: tamaño de punto por la altura real del lienzo (vale para el teleobjetivo de la retransmisión) y color con la luz del sol y del cielo
  o.onBeforeRender = (r, sc, cam) => {
    const rt = r.getRenderTarget(); if (rt) tam.set(rt.width, rt.height); else r.getDrawingBufferSize(tam); U.uEsc.value = (cam.projectionMatrix ? cam.projectionMatrix.elements[5] : 2) * tam.y * .5;
    if (!sol || !sol.parent) { sol = null; amb = []; escena.traverse(x => { if (x.isDirectionalLight && (!sol || x.intensity > sol.intensity)) sol = x; else if (x.isAmbientLight || x.isHemisphereLight) amb.push(x); }); }
    let k = 0; cs.setRGB(0, 0, 0); for (const a of amb) { cs.r += a.color.r * a.intensity; cs.g += a.color.g * a.intensity; cs.b += a.color.b * a.intensity; k++; }
    const si = sol ? sol.intensity / (4.1 * Math.PI) : .5, sl = sol ? (sol.color.r * .3 + sol.color.g * .55 + sol.color.b * .15) : .8;
    if (sol) { U.uSol.value.copy(sol.position); if (sol.target) U.uSol.value.sub(sol.target.position); U.uSol.value.normalize(); U.uSolC.value.copy(sol.color).multiplyScalar(Math.min(1, si)); }
    const lum = lim(.18 + .26 * Math.min(1.2, si * sl * 1.6) + (k ? Math.min(.12, (cs.r + cs.g + cs.b) * .02) : .05), .14, .45); U.uLuz.value.setRGB(lum * .97, lum, lum * 1.04); // ~.35-.45 a pleno día, menos al alba y con niebla
  };
  return {
    objeto: o, frio(n) { U.uFrio.value = lim(n, 0, 1); },
    soplo(boca, dir, f = 1, vel) { // vel (m/s) del animal: si no viene, sale de la distancia al soplo anterior más cercano
      if (U.uFrio.value < .02) return; if (vel === undefined) { let best = null, bd = 16; for (const q of PREV) { const d = q.p.distanceToSquared(boca); if (d < bd && tB - q.t > .05 && tB - q.t < 1.6) { bd = d; best = q; } } vel = best ? Math.sqrt(bd) / (tB - best.t) : 0; const q = PREV.find(x => x.p.distanceToSquared(boca) < 16) || (PREV.length < 12 ? PREV[PREV.push({ p: new THREE.Vector3(), t: 0 }) - 1] : PREV.reduce((a, b) => a.t < b.t ? a : b)); q.p.copy(boca); q.t = tB; }
      const fv = 1 / (1 + (vel / 5) ** 2); if (fv < .05) return; f = Math.min(f, 1) * fv; // al galope el aliento se queda atrás y casi no se ve
      for (let k = 0; k < 7; k++) { const i = i0 = (i0 + 1) % max, s = .4 + .6 * f; P.set([boca.x + (Math.random() - .5) * .02, boca.y + (Math.random() - .5) * .02, boca.z + (Math.random() - .5) * .02], i * 3); D.set([.001 + k * .035, f * (.6 + .5 * Math.random()), Math.random(), (1.4 + .9 * Math.random()) * (.45 + .55 * fv)], i * 4); V.set([dir.x * s * (.6 + .5 * Math.random()) + (Math.random() - .5) * .18, dir.y * s + .03 + Math.random() * .07, dir.z * s * (.6 + .5 * Math.random()) + (Math.random() - .5) * .18], i * 3); } },
    actualizar(dt, viento, cam) {
      tB += dt; U.uT.value = (U.uT.value + dt) % 1e3; if (viento) U.uViento.value.copy(viento); else U.uViento.value.set(0, 0, 0); let vivo = false;
      for (let i = 0; i < max; i++) { let t = D[i * 4]; if (t <= 0 || t >= 1) continue; vivo = true; t += dt / D[i * 4 + 3]; D[i * 4] = t >= 1 ? 0 : t; const fr = Math.exp(-dt * 1.8); V[i * 3] *= fr; V[i * 3 + 1] = V[i * 3 + 1] * fr + dt * .10; V[i * 3 + 2] *= fr; P[i * 3] += (V[i * 3] + (viento ? viento.x * .6 : 0)) * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += (V[i * 3 + 2] + (viento ? viento.z * .6 : 0)) * dt; }
      o.visible = vivo; g.attributes.position.needsUpdate = g.attributes.vida.needsUpdate = g.attributes.marcha.needsUpdate = vivo;
    },
    liberar() { o.removeFromParent(); g.dispose(); mat.dispose(); },
  };
}

// ---- sangre (cobro): interruptor global. Apagada, no se mancha ni salpica nada y se borra lo que hubiera
let SANGRE = true; const SANGRES = new Set();
/** sangre(true|false): enciende o apaga toda la sangre del juego (pelo y gotas). Sin argumento, dice cómo está */
export function sangre(on) { if (on === undefined) return SANGRE; SANGRE = !!on; if (!SANGRE) { for (const p of PELOS) p.limpiar(); for (const s of SANGRES) s.vaciar(); } return SANGRE; }

// punto en reposo (coordenadas de la malla sin posar) para una zona con nombre o para el vértice posado más cercano a un punto del mundo
const _zv = [];
function zonaReposo(THREE, malla, z, donde) {
  const geo = malla.geometry, P = geo.attributes._p0 || geo.attributes.position, n = P.count, Pe = z.peine;
  if (typeof donde === 'string') {
    let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) { const q = [P.getX(i), P.getY(i), P.getZ(i)]; for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], q[k]); b[k] = Math.max(b[k], q[k]); } }
    const L = b[2] - a[2], H = b[1] - a[1], obj = { hocico: [0, a[1] + H * .80, b[2] - L * .02], boca: [0, a[1] + H * .74, b[2] - L * .07], cuello: [0, a[1] + H * .78, a[2] + L * .74], lomo: [0, b[1] - H * .08, a[2] + L * .45] }[donde]; if (!obj) return null;
    let best = -1, bd = 1e9; for (let i = 0; i < n; i++) { if (Pe.getW(i) <= 0 && donde !== 'boca' && donde !== 'hocico') continue; const d = (P.getX(i) - obj[0]) ** 2 + (P.getY(i) - obj[1]) ** 2 * 1.5 + (P.getZ(i) - obj[2]) ** 2; if (d < bd) { bd = d; best = i; } }
    return best < 0 ? null : new THREE.Vector3(P.getX(best), P.getY(best), P.getZ(best));
  }
  if (!donde || !donde.isVector3) return null; malla.updateMatrixWorld(true); const v = _zv[0] || (_zv[0] = new THREE.Vector3()); let best = -1, bd = 1e9; const paso = n > 20000 ? 2 : 1;
  for (let i = 0; i < n; i += paso) { if (malla.isSkinnedMesh && malla.getVertexPosition) malla.getVertexPosition(i, v); else v.fromBufferAttribute(geo.attributes.position, i); v.applyMatrix4(malla.matrixWorld); const d = v.distanceToSquared(donde); if (d < bd) { bd = d; best = i; } }
  return best < 0 || bd > .3 * .3 ? null : new THREE.Vector3(P.getX(best), P.getY(best), P.getZ(best));
}

/** crearSangre(THREE, escena, { suelo(x, z) -> altura, alSuelo({ x, y, z, tam }) }) -> { salpica(pos, dir, cantidad 0-1), actualizar(dt), vaciar(), objeto, liberar() }
 *  Pocas gotas (3-14 por salpicadura), rojo oscuro tomado de la luz de la escena, caen con gravedad y avisan al tocar el suelo */
export function crearSangre(THREE, escena, o = {}) {
  const max = 96, P = new Float32Array(max * 3), V = new Float32Array(max * 3), D = new Float32Array(max * 2), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('gota', new THREE.BufferAttribute(D, 2));
  const U = { uEsc: { value: 600 }, uLuz: { value: new THREE.Color(.5, .5, .5) } }, mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec2 gota;varying float vA;uniform float uEsc;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;vA=gota.x>0.?1.:0.;gl_PointSize=gota.x>0.?clamp(uEsc*gota.y/-mv.z,1.,24.):0.;}',
    fragmentShader: 'varying float vA;uniform vec3 uLuz;void main(){vec2 c=gl_PointCoord-.5;float r=dot(c,c)*4.;if(r>1.||vA<.5)discard;float a=smoothstep(1.,.55,r);vec3 col=vec3(.30,.025,.02)*uLuz*(1.-.35*r)+vec3(.10)*uLuz*smoothstep(.25,0.,length(c+vec2(.14,-.14)));gl_FragColor=vec4(col,a*.92);}' });
  const ob = new THREE.Points(g, mat); ob.frustumCulled = false; ob.name = 'sangre'; ob.visible = false; escena.add(ob); let i0 = 0, sol = null; const tam = new THREE.Vector2(), v = new THREE.Vector3();
  ob.onBeforeRender = (r, sc, cam) => { const rt = r.getRenderTarget(); if (rt) tam.set(rt.width, rt.height); else r.getDrawingBufferSize(tam); U.uEsc.value = (cam.projectionMatrix ? cam.projectionMatrix.elements[5] : 2) * tam.y * .5;
    if (!sol || !sol.parent) { sol = null; escena.traverse(x => { if (x.isDirectionalLight && (!sol || x.intensity > sol.intensity)) sol = x; }); } const si = sol ? Math.min(1.3, sol.intensity / (4.1 * Math.PI)) : .7; U.uLuz.value.setRGB(.35 + .65 * si, .35 + .6 * si, .35 + .55 * si); };
  const api = {
    objeto: ob,
    salpica(pos, dir, cantidad = .5) {
      if (!SANGRE || !pos) return; const n = Math.round(3 + 11 * lim(cantidad, 0, 1)); if (dir) v.copy(dir).normalize(); else v.set(0, 1, 0);
      for (let k = 0; k < n; k++) { const i = i0 = (i0 + 1) % max, s = .8 + 2.2 * Math.random() * (.5 + .5 * cantidad); P.set([pos.x + (Math.random() - .5) * .03, pos.y + (Math.random() - .5) * .03, pos.z + (Math.random() - .5) * .03], i * 3);
        V.set([v.x * s + (Math.random() - .5) * 1.1, v.y * s + .4 + Math.random() * .8, v.z * s + (Math.random() - .5) * 1.1], i * 3); D.set([1, .0025 + .0045 * Math.random() * Math.random()], i * 2); }
      ob.visible = true;
    },
    actualizar(dt) {
      if (!ob.visible) return; let vivo = false; const fr = Math.exp(-dt * .6);
      for (let i = 0; i < max; i++) { if (D[i * 2] <= 0) continue; vivo = true; V[i * 3] *= fr; V[i * 3 + 2] *= fr; V[i * 3 + 1] = V[i * 3 + 1] * fr - 9.8 * dt; P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
        const h = o.suelo ? o.suelo(P[i * 3], P[i * 3 + 2]) : 0; if (P[i * 3 + 1] <= h) { D[i * 2] = 0; if (o.alSuelo) try { o.alSuelo({ x: P[i * 3], y: h, z: P[i * 3 + 2], tam: D[i * 2 + 1] }); } catch (e) { console.warn('sangre alSuelo', e); } } }
      ob.visible = vivo; g.attributes.position.needsUpdate = g.attributes.gota.needsUpdate = true;
    },
    vaciar() { D.fill(0); ob.visible = false; g.attributes.gota.needsUpdate = true; },
    liberar() { SANGRES.delete(api); ob.removeFromParent(); g.dispose(); mat.dispose(); },
  };
  SANGRES.add(api); return api;
}
