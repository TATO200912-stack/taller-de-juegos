// Galgos en la llanura · pelo.js — pelaje por capas para mallas con esqueleto. Módulo ES sin dependencias (recibe THREE r160).
// Dentro del cuerpo, los mechones se resuelven en el propio sombreador de la piel (cinco alturas por píxel, un solo pintado).
// En el contorno, donde el pelo asoma, hay capas de verdad: una sola llamada por animal, con instancias de la misma malla.
// Bordes por cobertura (MSAA), sin mezcla ni orden: no parpadea. Reutiliza el material del animal (color de su sombreador,
// sombras y niebla incluidas). Uso: ../NOTAS.md
const lim = (x, a, b) => x < a ? a : x > b ? b : x, sv = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const CAPAS_MAX = 12, CALIDAD = [{ n: 5, k: .55 }, { n: 8, k: .85 }, { n: 12, k: 1 }], CACHE = new WeakMap(); let ID = 0;

// ruido suave en una textura 3D que se repite: una lectura en vez de ocho sorteos, y se difumina sola a lo lejos
let RUI = null;
function ruido3(THREE) {
  if (RUI) return RUI; const n = 32, d = new Uint8Array(n * n * n); let k = 1234567; for (let i = 0; i < d.length; i++) { k = (k * 1103515245 + 12345) >>> 0; d[i] = (k >>> 16) & 255; }
  RUI = new THREE.Data3DTexture(d, n, n, n); RUI.format = THREE.RedFormat; RUI.wrapS = RUI.wrapT = RUI.wrapR = THREE.RepeatWrapping; RUI.magFilter = THREE.LinearFilter; RUI.minFilter = THREE.LinearFilter; RUI.unpackAlignment = 1; RUI.needsUpdate = true; return RUI;
}

// ---- grosor: cuánto hay hasta la cara de enfrente (1 = lámina de pocos milímetros, como una oreja). Rejilla de 2 cm
function grosor(P, N, n) {
  const C = .02, R2 = .022 * .022, M = new Map(), F = new Float32Array(n), X = new Float32Array(n * 6); for (let i = 0; i < n; i++) { X[i * 6] = P.getX(i); X[i * 6 + 1] = P.getY(i); X[i * 6 + 2] = P.getZ(i); let a = N.getX(i), b = N.getY(i), c = N.getZ(i); const l = Math.hypot(a, b, c) || 1; X[i * 6 + 3] = a / l; X[i * 6 + 4] = b / l; X[i * 6 + 5] = c / l; const k = Math.floor(X[i * 6] / C) + ',' + Math.floor(X[i * 6 + 1] / C) + ',' + Math.floor(X[i * 6 + 2] / C); let v = M.get(k); if (!v) M.set(k, v = []); v.push(i); }
  for (let i = 0; i < n; i++) {
    const x = X[i * 6], y = X[i * 6 + 1], z = X[i * 6 + 2], a = X[i * 6 + 3], b = X[i * 6 + 4], c = X[i * 6 + 5], gx = Math.floor(x / C), gy = Math.floor(y / C), gz = Math.floor(z / C); let m = R2;
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (let w = -1; w <= 1; w++) { const L = M.get((gx + u) + ',' + (gy + v) + ',' + (gz + w)); if (L) for (const j of L) { const dx = X[j * 6] - x, dy = X[j * 6 + 1] - y, dz = X[j * 6 + 2] - z; if (a * X[j * 6 + 3] + b * X[j * 6 + 4] + c * X[j * 6 + 5] > -.4 || dx * a + dy * b + dz * c > 0) continue; const d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } }
    F[i] = sv(.016, .004, Math.sqrt(m));
  }
  // suaviza con los vecinos de la misma cara para que no salgan manchas sueltas
  const S = new Float32Array(n); for (let i = 0; i < n; i++) { const x = X[i * 6], y = X[i * 6 + 1], z = X[i * 6 + 2], L = M.get(Math.floor(x / C) + ',' + Math.floor(y / C) + ',' + Math.floor(z / C)); let s = 0, k = 0; for (const j of L) { if ((X[j * 6] - x) ** 2 + (X[j * 6 + 1] - y) ** 2 + (X[j * 6 + 2] - z) ** 2 < 1e-4) { s += F[j]; k++; } } S[i] = s / k; }
  return S;
}

// ---- campo de peinado: hacia dónde cae el pelo en cada vértice (tangente en reposo) y cuánto mide (1 = `largo`)
export function peinaMalla(THREE, geo, o = {}) {
  let c = CACHE.get(geo); if (c && c.id === o.clave) return c; const zo = geo.attributes._ra, P = geo.attributes._p0 || geo.attributes.position, N = geo.attributes.normal, n = P.count, A = new Float32Array(n * 4), B = new Float32Array(n * 4), G = grosor(P, N, n);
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
    const z = o.pielEn ? o.pielEn(p, nr) : [0, 0]; A.set([d.x, d.y, d.z, Math.max(0, L)], i * 4); B.set([z[0] || 0, z[1] || 0, G[i], 0], i * 4);
  }
  c = { id: o.clave, peine: new THREE.BufferAttribute(A, 4), piel: new THREE.BufferAttribute(B, 4) }; CACHE.set(geo, c); return c;
}

// la alfa solo decide qué muestras se pintan: la del lienzo solo puede subir (si no, se transparentaría la página)
export function soloCobertura(THREE, m) { m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.OneMinusDstAlphaFactor; m.blendDstAlpha = THREE.OneFactor; }

const V_COMUN = `attribute vec4 peine;attribute vec2 pielP;varying vec3 vPR;varying vec3 vPN;varying vec3 vPT;varying vec3 vPV;varying float vPL;varying vec2 vPZ;uniform vec3 uVientoP;
#ifdef PELO_CAPA
attribute float capaP;varying float vPH;varying float vPB;uniform float uBorP;uniform float uNP;uniform float uAltoP;uniform float uVisP;uniform float uTP;
#endif`;
const V_FIN = (p0) => `vPR=${p0};vPN=normal;vPT=peine.xyz;vPL=peine.w;vPZ=pielP;
float bordeP=1.;
{vec3 tp=peine.xyz;
#ifdef USE_SKINNING
 tp=(bindMatrixInverse*vec4(mat3(skinMatrix)*(mat3(bindMatrix)*tp),0.)).xyz;
#endif
 vPV=normalMatrix*tp;
#ifdef PELO_CAPA
 float hP=clamp((uNP-capaP)/uNP,0.,1.);vPH=hP;vec3 nP=normalize(objectNormal);vec3 vp=(modelViewMatrix*vec4(transformed,1.)).xyz;float nv=dot(normalize(normalMatrix*nP),-normalize(vp)),bo=smoothstep(.42,.22,nv);bordeP=bo*uBorP;vPB=bordeP;float al=uAltoP*peine.w*uVisP*bo*uBorP;
 transformed+=nP*(al*hP-.0025*(1.-bo));vec3 vi=uVientoP-nP*dot(uVientoP,nP);transformed+=vi*al*hP*hP*(.8+.4*sin(uTP*9.+vPR.z*14.+vPR.y*9.));
#endif
}
#include <project_vertex>
#ifdef PELO_CAPA
 if(bordeP<.002)gl_Position.z=gl_Position.w*1.5; // lo que mira de frente no se dibuja: queda detrás del plano lejano y se recorta
#endif`;
const F_COMUN = `varying vec3 vPR;varying vec3 vPN;varying vec3 vPT;varying vec3 vPV;varying float vPL;varying vec2 vPZ;uniform float uVisP;uniform float uBriP;uniform float uHumP;uniform vec4 uSucP;uniform float uCelP;uniform float uTumP;uniform float uLarP;uniform highp sampler3D uRuP;
#ifdef PELO_CAPA
varying float vPH;varying float vPB;float cobP=1.;
#endif
float tonP=1.,altP=0.;
float hsP(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 hs3P(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vnP(vec3 x){return texture(uRuP,x*.03125).r;}
const mat3 GIRP=mat3(.7071,.4082,.5774,-.7071,.4082,.5774,0.,-.8165,.5774); // la retícula, girada respecto al cuerpo: si no, se ve como una tela
// ruido arrastrado a lo largo del pelo: vetas finas que siguen el peinado
float vetaP(vec3 p,vec3 t,float f){t*=1.1/f;p=GIRP*p;t=GIRP*t;return (vnP((p-t*1.6)*f)+vnP((p-t*.55)*f)+vnP((p+t*.55)*f)+vnP((p+t*1.6)*f))*.25;}
vec3 mechonP(vec3 q,vec3 n){vec3 i=floor(q),h=hs3P(i),r=fract(q)-.5-(h-.5)*.45;r-=n*dot(r,n);return vec3(length(r),.45+.55*h.x,h.y);}`;
// cuánto pelo hay en la piel p a la altura h (0 raíz, 1 punta). El mechón crece por octavas con la distancia para no bajar de ~2 px
const F_MECHA = `
vec2 mechaP(vec3 p,vec3 tP,vec3 nP,float h,float c0,float fo,float w){vec3 q=GIRP*(p-tP*uLarP*vPL*uTumP*h*(1.-.35*h));
 vec3 a=mechonP(q/c0,nP);float k0=clamp((.62*(1.-h/a.y)-a.x)/max(w,.06)+.5,0.,1.),to=a.z;
 if(fo>.01){vec3 b=mechonP(q/(c0*2.)+17.,nP);k0=mix(k0,clamp((.62*(1.-h/b.y)-b.x)/max(w*.5,.06)+.5,0.,1.),fo);to=mix(to,b.z,fo);}
 return vec2(mix(k0,clamp(1.15-h*1.35,0.,1.),smoothstep(.6,1.3,w)*.7),to);}
// al alejarse los mechones pierden contraste antes de parecer escamas
float finoP(float c0,float fo){return smoothstep(.0052,.0016,c0*(1.+fo));}
void escalaP(float px,out float c0,out float fo,out float w){float oc=max(0.,log2(max(px*2.4/uCelP,1e-4))),o=floor(oc);fo=smoothstep(.25,.85,oc-o);c0=uCelP*exp2(o);w=px/c0;}`;
const F_CAPA = `
#ifdef PELO_CAPA
{if(vPL<.03)discard;vec3 nP=normalize(vPN),tP=normalize(vPT);float c0,fo,w;escalaP(max(length(dFdx(vPR)),length(dFdy(vPR))),c0,fo,w);
 vec2 m=mechaP(vPR,tP,GIRP*nP,vPH,c0,fo,w);cobP=m.x*smoothstep(0.,.15,uVisP)*smoothstep(.02,.55,vPB);if(cobP<.07)discard;
 tonP=mix(1.,(.60+.62*vPH)*(.86+.28*m.y)*(.62+.76*vetaP(vPR,tP,1./(c0*3.))),uVisP*(.4+.6*vPB)*(.25+.75*finoP(c0,fo)));}
#endif
`;
const F_COLOR = `{
#ifndef PELO_CAPA
 {vec3 tP=normalize(vPT);float px=max(length(dFdx(vPR)),length(dFdy(vPR))),cf=smoothstep(.03,.5,vPL)*uVisP;
  float f2=px<.006?(vetaP(vPR,tP,260.)-.5)*smoothstep(.006,.0018,px):0.;tonP=1.+f2*.75*step(.03,vPL);
  if(cf>.01&&px<uCelP*3.){vec3 nP=GIRP*normalize(vPN);float c0,fo,w,re=1.,su=0.;escalaP(px,c0,fo,w);float gr=.62+.76*vetaP(vPR,tP,1./(c0*3.));
   for(int i=0;i<5;i++){float h=.92-float(i)*.19;vec2 m=mechaP(vPR,tP,nP,h,c0,fo,w);su+=re*m.x*(.66+.62*h)*(.80+.40*m.y);re*=1.-m.x;if(re<.05)break;}
   su+=re*.55;tonP=mix(tonP,su*gr*1.06,cf*finoP(c0,fo));altP=(1.-re)*.4;}}
#endif
 // suciedad: salpica desde los pies, a grumos · uSucP: color y altura en metros
 if(uSucP.w>.001||vPZ.y>.001){float sc=smoothstep(uSucP.w,uSucP.w*.25,vPR.y+(vnP(vPR*16.)-.5)*uSucP.w*.9)*(.35+.75*vnP(vPR*90.))*step(.001,uSucP.w);diffuseColor.rgb=mix(diffuseColor.rgb,uSucP.rgb*(.7+.5*vnP(vPR*140.)),clamp(sc+vPZ.y,0.,1.)*.72);}
 diffuseColor.rgb*=tonP*mix(1.,.55,uHumP);
}
#include <alphatest_fragment>`;
const F_NORMAL = `#include <clearcoat_normal_fragment_begin>
roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.80-.35*uHumP),smoothstep(.03,.25,vPL)); // el brillo del pelo lo pone F_LUZ
{vec3 tv=normalize(vPV-normal*dot(vPV,normal));
#ifdef PELO_CAPA
 normal=normalize(normal+tv*.35*vPH*uVisP);
#else
 // piel: poros y venas finas bajo el pelo corto (relieve)
 float px=max(length(dFdx(vPR)),length(dFdy(vPR)));float al=(vnP(vPR*650.)-.5)*.00022*smoothstep(.0012,.0004,px);
 if(vPZ.x>.01){vec3 qv=vPR*vec3(15.,11.,13.)+(vnP(vPR*9.)-.5)*3.2;float r1=1.-abs(vnP(qv)*2.-1.),r2=1.-abs(vnP(qv*2.1+9.)*2.-1.);al+=vPZ.x*(.0024*smoothstep(.80,1.,r1)+.0011*smoothstep(.84,1.,r2))*smoothstep(.012,.003,px);}
 vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;vec3 gr=sign(dt)*(dFdx(al)*r1+dFdy(al)*r2);normal=normalize(abs(dt)*normal-gr);
#endif
}`;
// brillo a lo largo del mechón (dos lóbulos) y pelo que se enciende a contraluz
const F_LUZ = `
#if NUM_DIR_LIGHTS>0
{vec3 lc=directLight.color*.40,L=directLight.direction,V=normalize(vViewPosition),tv=normalize(vPV+normal*.12),H=normalize(L+V);float pel=smoothstep(.03,.25,vPL),nl=saturate(dot(normal,L)*1.2+.12),nv=saturate(dot(normal,V));
 float jt=clamp(tonP-1.,-.5,.5)*.35,a1=dot(normalize(tv+normal*(.06+jt)),H),a2=dot(normalize(tv-normal*(.10-jt)),H),s1=pow(max(1.-a1*a1,0.),mix(46.,120.,uHumP)),s2=pow(max(1.-a2*a2,0.),13.);
 vec3 dc=diffuseColor.rgb;reflectedLight.directSpecular*=1.-.65*pel;reflectedLight.directSpecular+=lc*nl*pel*uBriP*(s1*(.010+.11*dc)*(1.+2.2*uHumP)+s2*.12*dc);
 float bo=pow(1.-nv,2.6),tr=pow(saturate(dot(-L,V)),3.),so=smoothstep(-.55,.25,dot(normal,L));reflectedLight.directDiffuse+=lc*pel*bo*(.05+.75*tr)*so*(dc*.9+.010);reflectedLight.indirectDiffuse*=1.+.35*bo*pel;}
#endif
#include <lights_fragment_end>`;

/**
 * Pone pelo a una malla con esqueleto. Devuelve { actualizar(dt, viento, vel), nivel(n), suciedad(n), humedad(n), liberar(), malla }.
 * largo: metros · alto: cuánto se levanta de la piel (0-1; 0,3 pegado, 0,8 mullido) · densidad: mechones por milímetro (0,8 normal)
 * brillo 0-1,5 · humedad 0-1 · suciedad: altura en metros · barro: color · calidad 0-2
 * direccion(p, normal, d), largoEn(p, normal), pielEn(p, normal)->[venas, mugre], remolinos: [{ p:[x,y,z], r, giro }], patas, cabeza: peinado por zonas
 */
export function aplicarPelo(THREE, malla, o = {}) {
  const { largo = .005, alto = .35, densidad = .8, brillo = .8, humedad = 0, suciedad = 0, barro = 0x5a4330, calidad = 1 } = o, base = malla.material, geo = malla.geometry; if (o.clave === undefined) o.clave = 'pelo' + (++ID);
  const z = peinaMalla(THREE, geo, o), p0 = geo.attributes._p0 ? '_p0' : 'position', bc = new THREE.Color(barro);
  const U = { uVientoP: { value: new THREE.Vector3() }, uNP: { value: 8 }, uAltoP: { value: largo * alto }, uVisP: { value: 0 }, uBorP: { value: 0 }, uTP: { value: 0 }, uBriP: { value: brillo }, uHumP: { value: humedad }, uSucP: { value: new THREE.Vector4(bc.r, bc.g, bc.b, suciedad) }, uCelP: { value: .001 / densidad }, uTumP: { value: Math.sqrt(Math.max(0, 1 - alto * alto)) }, uLarP: { value: largo }, uRuP: { value: ruido3(THREE) } };
  geo.setAttribute('peine', z.peine); geo.setAttribute('pielP', z.piel);
  const compila0 = base.onBeforeCompile, clave0 = base.customProgramCacheKey, claveB = clave0.call(base), viste = (mat, capa) => {
    mat.onBeforeCompile = function (s, r) {
      compila0.call(base, s, r); Object.assign(s.uniforms, U); const df = capa ? '#define PELO_CAPA\n' : ''; const cambia = (k, a, b) => { if (!s[k].includes(a)) console.warn('[pelo] no encuentro ' + a); s[k] = s[k].replace(a, b); };
      cambia('vertexShader', '#include <common>', df + '#include <common>\n' + V_COMUN); cambia('vertexShader', '#include <project_vertex>', V_FIN(p0));
      cambia('fragmentShader', '#include <common>', df + '#include <common>\n' + F_COMUN + F_MECHA); if (capa) cambia('fragmentShader', '#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + F_CAPA);
      cambia('fragmentShader', '#include <alphatest_fragment>', F_COLOR); cambia('fragmentShader', '#include <clearcoat_normal_fragment_begin>', F_NORMAL); cambia('fragmentShader', '#include <lights_fragment_end>', F_LUZ);
      if (capa) cambia('fragmentShader', '#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=cobP;');
    }; mat.customProgramCacheKey = () => claveB + (capa ? '|capa' : '|piel') + p0; mat.needsUpdate = true;
  };
  const mc = base.clone(); viste(mc, true); viste(base, false); mc.alphaToCoverage = true; soloCobertura(THREE, mc); mc.side = THREE.FrontSide;
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const idx = new Float32Array(CAPAS_MAX); for (let i = 0; i < CAPAS_MAX; i++) idx[i] = i; g.setAttribute('capaP', new THREE.InstancedBufferAttribute(idx, 1)); g.instanceCount = 0;
  const m = new THREE.SkinnedMesh(g, mc); m.name = 'pelo'; m.bind(malla.skeleton, malla.bindMatrix); m.bindMode = malla.bindMode; m.position.copy(malla.position); m.quaternion.copy(malla.quaternion); m.scale.copy(malla.scale); m.boundingSphere = malla.boundingSphere || new THREE.Sphere(new THREE.Vector3(0, .8, 0), 3); m.boundingBox = malla.boundingBox || null; m.castShadow = false; m.receiveShadow = true; m.renderOrder = (malla.renderOrder || 0) + .5; // después de la piel: lo que no asoma lo descarta la profundidad
  malla.parent.add(m);
  let q = lim(calidad | 0, 0, 2), activo = true; const c = new THREE.Vector3(), tam = new THREE.Vector2(), v = new THREE.Vector3(), vs = new THREE.Vector3(), mi = new THREE.Matrix3();
  // nivel por tamaño en pantalla, continuo: el pelo se acuesta y se funde con la piel antes de que desaparezcan las capas
  const antes0 = malla.onBeforeRender; malla.onBeforeRender = m.onBeforeRender = (r, _, cam) => {
    const rt = r.getRenderTarget(); if (rt) tam.set(rt.width, rt.height); else r.getDrawingBufferSize(tam); c.copy(m.boundingSphere.center).applyMatrix4(malla.matrixWorld); const e = malla.matrixWorld.elements, esc = Math.hypot(e[0], e[1], e[2]), d = cam.isPerspectiveCamera ? Math.max(.15, c.distanceTo(v.setFromMatrixPosition(cam.matrixWorld)) - m.boundingSphere.radius * esc * .45) : 6, px = cam.projectionMatrix.elements[5] * tam.y / 2 / (cam.isPerspectiveCamera ? d : 1);
    const vis = activo ? sv(.45, 2.4, largo * esc * px * (.7 + .3 * CALIDAD[q].k)) : 0, hp = largo * alto * esc * px * vis, bor = sv(.9, 2.4, hp), n = bor > .004 ? Math.min(CALIDAD[q].n, 1.6 + 1.05 * CALIDAD[q].k * largo * alto * esc * px * Math.sqrt(vis)) : 0; // capas según los píxeles que levanta el pelo
    U.uVisP.value = vis; U.uBorP.value = bor; U.uNP.value = Math.max(n, 1); g.instanceCount = Math.min(CAPAS_MAX, Math.ceil(n)); mc.uniformsNeedUpdate = base.uniformsNeedUpdate = true;
  };
  return {
    malla: m, material: mc, uniforms: U,
    actualizar(dt, viento, vel) { // viento y vel: Vector3 del mundo (m/s); el pelo se tumba y tiembla con el aire que recibe
      U.uTP.value = (U.uTP.value + dt * (1 + .12 * (vel ? vel.length() : 0))) % 1e3; v.set(0, 0, 0); if (viento) v.add(viento); if (vel) v.sub(vel); const l = v.length(); if (l > 1e-4) v.multiplyScalar(Math.min(1.1, l * .09) / l); vs.lerp(v.applyMatrix3(mi.setFromMatrix4(malla.matrixWorld).invert()), 1 - Math.exp(-dt * 7)); U.uVientoP.value.copy(vs);
    },
    nivel(n) { activo = n >= 0; q = lim(n | 0, 0, 2); }, suciedad(h) { U.uSucP.value.w = h; }, humedad(h) { U.uHumP.value = lim(h, 0, 1); },
    liberar() { m.removeFromParent(); g.dispose(); mc.dispose(); base.onBeforeCompile = compila0; base.customProgramCacheKey = clave0; base.needsUpdate = true; malla.onBeforeRender = antes0; },
  };
}
