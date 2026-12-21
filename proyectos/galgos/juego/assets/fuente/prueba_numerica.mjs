import * as THREE from './three160.mjs';import {pathToFileURL} from 'url';
const A=(await import(pathToFileURL('C:/RUTA/Desktop/Claude/Juegos/Taller3D/proyectos/galgos/juego/animales.js').href+'?'+Date.now())).animalesRespaldo(THREE);
const cuesta=z=>z*.18,ond=(x,z)=>.35*Math.sin(x*.21)+.4*Math.sin(z*.17+1)+.06*Math.sin(x*1.3+z*1.1);
const rampa=(a,b,t0,t1)=>t=>t<t0?a:t>t1?b:a+(b-a)*(t-t0)/(t1-t0);
const galgo={
 'paso 1,3 m/s':t=>({vel:1.3,accion:'andar'}),'trote 3,2':t=>({vel:3.2,accion:'trotar'}),'galope 7':t=>({vel:7,accion:'galopar'}),'galope 14':t=>({vel:14,accion:'galopar'}),'galope 17':t=>({vel:17,accion:'galopar'}),
 'galope 12 en curva':t=>({vel:12,giro:1.3,accion:'galopar'}),'curvas alternas 13':t=>({vel:13,giro:1.4*Math.sin(t*2.2),accion:'galopar'}),
 'galope 13 en cuesta 18 %':t=>({vel:13,accion:'galopar',H:(x,z)=>cuesta(z)}),'galope 13 en lomas':t=>({vel:13,giro:.4,accion:'galopar',H:ond}),'paso en lomas':t=>({vel:1.3,giro:.3,accion:'andar',H:ond}),
 'derrape 15->6 + 90 grados':t=>{const c=t%4;return c<2?{vel:Math.min(15,6+c*6),accion:'galopar'}:c<2.6?{vel:15-(c-2)*15,giro:2.6,accion:'derrapar'}:{vel:6,accion:'galopar'}},
 'parado->paso->trote->galope':t=>({vel:rampa(0,16,.6,5.5)(t),accion:t<.6?'idle':t<1.6?'andar':t<2.4?'trotar':'galopar'}),'galope->parada':t=>({vel:rampa(14,0,1,3.2)(t),accion:t<3?'galopar':'jadear'}),
 'lance':t=>({vel:13,accion:t%1.5>1?'lanzar':'galopar'}),'salto':t=>({vel:9,accion:t%2>1?'saltar':'galopar',y:Math.max(0,2.45*((t%2)-1.1)-4.9*((t%2)-1.1)**2)}),
 'reposos encadenados':t=>({vel:0,accion:['idle','alerta','beber','jadear','tumbado','idle','tirar','cobrar','idle'][Math.min(8,t/1.6|0)]}),'atraillado':t=>({vel:Math.max(0,1.2+.6*Math.sin(t*1.3)),giro:.4*Math.sin(t),accion:'atraillado'})};
const liebre={'galope 6':t=>({vel:6,accion:'galopar'}),'galope 15':t=>({vel:15,accion:'galopar'}),'galope 18':t=>({vel:18,accion:'galopar'}),'galope 14 en lomas':t=>({vel:14,giro:.5,accion:'galopar',H:ond}),
 'quiebros 90-120 grados':t=>{const c=t%1.4,s=(t/1.4|0)%2?1:-1;return c<1?{vel:Math.min(15,8+c*9),accion:'galopar'}:c<1.22?{vel:8,giro:s*8.5,accion:'quiebro'}:{vel:8,accion:'galopar'}},
 'encamada->arranque':t=>({vel:t<1?0:Math.min(17,(t-1)*20),accion:t<1?'encamada':'galopar'}),'encamada/alerta/idle':t=>({vel:0,accion:['encamada','alerta','idle','encamada'][Math.min(3,t/1.5|0)]})};
const v=()=>new THREE.Vector3(),ang=(a,b,c)=>{const p=a.clone().sub(b),q=c.clone().sub(b);return p.angleTo(q)*180/Math.PI};
const filas=[];
for(const [tipo,G] of [['galgo',galgo],['liebre',liebre]])for(const n in G){
 const b=A.crear(tipo,{pelaje:'negro',semilla:3}),m=b.marcha,o=b.objeto,dt=1/60;let yaw=.4,t=0;o.rotation.y=yaw;const ant=[],qd={},ql={},R={demanda:0,lim:0,n2:0,bajo:9,alto:0,des:0,zanc:0,maxDes:0,des1:0,salto:0,hueso:'',cruz:0,cod:[999,0],car:[999,-999],rod:[999,0],cor:[999,0],lon:0,mal:0,vuelo:0,n:0,col:0};const L0={};
 const des=[0,0,0,0];let v0=0;const N=9*60;
 for(let i=0;i<N;i++){const e=G[n](t);const p=o.position;yaw+=(e.giro||0)*dt;p.x+=Math.sin(yaw)*e.vel*dt;p.z+=Math.cos(yaw)*e.vel*dt;const H=e.H||(()=>0);e.H=H;p.y=H(p.x,p.z)+(e.y||0);o.rotation.y=yaw;b.animar(e,dt);t+=dt;o.updateMatrixWorld(true);if(i<25)continue;
  const P=k=>v().setFromMatrixPosition(b.h[k].matrixWorld);let aire=1;
  for(const c of m.patas){const tip=c.vp.clone().applyMatrix4(b.h[c.n[3]].matrixWorld);{const y=tip.y-H(tip.x,tip.z);R.bajo=Math.min(R.bajo,y);if(c.apoyo)R.alto=Math.max(R.alto,y)}const zan=Math.max(.25*m.E,m.v/m.frec);
   if(c.apoyo)aire=0;if(c.apoyo&&ant[c.i]){const d=Math.hypot(tip.x-ant[c.i].x,tip.z-ant[c.i].z);des[c.i]+=d;R.maxDes=Math.max(R.maxDes,des[c.i]/zan*100)}else des[c.i]=0;ant[c.i]=c.apoyo?tip:null;
   const [a,k,w,d]=c.n.map(P),g=ang(a,k,w),g2=ang(k,w,d);const ln=[a.distanceTo(k),k.distanceTo(w),w.distanceTo(d)];(L0[c.i]=L0[c.i]||ln).forEach((x,j)=>R.lon=Math.max(R.lon,Math.abs(ln[j]-x)/x*100));
   // lado del codo / rodilla respecto a la linea raiz-carpo (en el marco del tronco)
   const bq=new THREE.Quaternion();b.h[c.del?'tor2':'pelvis'].getWorldQuaternion(bq);const lat=v().set(1,0,0).applyQuaternion(bq),dir=w.clone().sub(a).normalize(),fr=v().crossVectors(dir,lat),s=k.clone().sub(a).dot(fr);if((c.del&&s>.0005)||(!c.del&&s<-.0005))R.mal++;
   const r=c.del?R.cod:R.rod;r[0]=Math.min(r[0],g);r[1]=Math.max(r[1],g);const u1=w.clone().sub(k),u2=d.clone().sub(w),sg=Math.atan2(v().crossVectors(u1,u2).dot(lat),u1.dot(u2))*180/Math.PI;const r2=c.del?R.car:R.cor;r2[0]=Math.min(r2[0],c.del?sg:g2);r2[1]=Math.max(r2[1],c.del?sg:g2);}
  R.vuelo+=aire;R.n++;
  for(const k in b.h){const pa=m.padre[k];if(pa){const qq=m.q[pa].clone().invert().multiply(m.q[k]);if(qd[k]){const d=qq.angleTo(qd[k])*180/Math.PI;R.n2++;if(d>25)R.lim++;if(d>R.demanda){R.demanda=d;R.hueso=k+'@'+t.toFixed(2)}}qd[k]=qq}const q=b.h[k].quaternion;if(ql[k]){const d=2*Math.acos(Math.min(1,Math.abs(q.dot(ql[k]))))*180/Math.PI;if(d>R.salto){R.salto=d}ql[k].copy(q)}else ql[k]=q.clone()}
  if(Number.isNaN(b.h.cuerpo.position.y))throw n;}
 const f=x=>x.map(y=>y.toFixed(0)).join('-');filas.push({tipo,prueba:n,'desliz %':+R.maxDes.toFixed(2),'salto°':+R.salto.toFixed(1),pedido:R.demanda.toFixed(0)+' '+R.hueso,'n>25':R.lim,codo:f(R.cod),carpo:f(R.car),rodilla:f(R.rod),corvejon:f(R.cor),'pie cm':(R.bajo*100).toFixed(1)+'/'+(R.alto*100).toFixed(1),'mal lado':R.mal,'aire %':(R.vuelo/R.n*100).toFixed(0)});b.liberar();
}
console.table(filas);const F=filas.filter(f=>f['desliz %']>3||f['mal lado']);console.log('fallan:',F.map(f=>f.tipo+' '+f.prueba).join(', ')||'ninguna');
