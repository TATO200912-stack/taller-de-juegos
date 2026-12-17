// Director: une mundo, modelos, interfaz y misiones
// Modos de prueba por hash (no afectan al juego normal):
//   #demo                 pulsa «Empezar» solo
//   #prueba-misiones      recorre las 7 misiones sin teclado (diálogos y minijuegos superados) y lo apunta en consola
//   #prueba-ext           comprueba las extensiones (ext/*.js) y los spots
//   #vista-calle | #vista-furgo | #vista-casa1 | #vista-bar | #vista-taller | #vista-cuadro | #vista-farola | #vista-lampara
//   #mision-N             empieza directamente en la misión N (1..7); se puede combinar: #mision-7-vista-calle
(function(){
  const HASH=decodeURIComponent(location.hash||'');
  const PRUEBA=/prueba-/.test(HASH), VISTA=(HASH.match(/vista-([a-z0-9]+)/)||[])[1]||null;
  const MISION=+((HASH.match(/mision-(\d+)/)||[])[1]||0);
  const AUTO=PRUEBA||!!VISTA||MISION>0;   // modos sin teclado

  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:AUTO});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputEncoding=THREE.sRGBEncoding;
  renderer.domElement.style.cssText='position:fixed;inset:0;display:block;z-index:0';
  document.body.insertBefore(renderer.domElement,document.body.firstChild);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.05,600);
  camera.rotation.order='YXZ';scene.add(camera);
  addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});

  const world=World.build(scene);
  world.colliders=world.colliders||[];world.spots=world.spots||[];
  const ui=window.UI;
  const missions=new Missions(world,ui);
  const P={x:world.spawn.x,z:world.spawn.z,yaw:world.spawn.yaw||0,pitch:0,bob:0};
  const spotMap={};for(const s of world.spots)spotMap[s.id]=s;
  if(spotMap.c3_enchufe&&spotMap.c3_enchufe.obj)spotMap.c3_enchufe.obj.visible=false;

  let playing=false,locked=false;
  const cv=renderer.domElement;
  function lock(){if(!playing||ui.isBusy()||AUTO)return;try{const r=cv.requestPointerLock();r&&r.catch&&r.catch(()=>{})}catch(e){}}
  cv.addEventListener('click',lock);
  document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===cv;
    if(!locked&&playing&&!ui.isBusy()&&!ui.isTouch&&ui.pause)ui.pause(true)});
  ui.onResume=lock;
  document.addEventListener('mousemove',e=>{if(!locked)return;P.yaw-=e.movementX*.0022;P.pitch=Math.max(-1.4,Math.min(1.4,P.pitch-e.movementY*.0022))});

  // ---- herramienta en primera persona (se dibuja encima de todo para que no atraviese paredes) ----
  const toolLight=new THREE.PointLight(0xffffff,.6,1.5,2);toolLight.position.set(.1,.1,-.2);camera.add(toolLight);
  let toolName=null,toolObj=null;
  function syncTool(){const n=missions.state&&missions.state.tool;if(n===toolName)return;toolName=n;if(toolObj){camera.remove(toolObj);toolObj=null}
    if(n&&window.Props&&Props.herramienta){try{toolObj=Props.herramienta(n);toolObj.position.set(.22,-.2,-.42);toolObj.rotation.set(.12,-.3,0);
      toolObj.traverse(o=>{o.renderOrder=999;o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false;
        const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];for(const m of ms){m.depthTest=false;m.depthWrite=false}});
      camera.add(toolObj)}catch(e){console.warn('[main] herramienta',n,e);toolObj=null}}}

  // ---- colisiones ----
  const R=.3;
  function blocked(x,z){for(const c of world.colliders)if(x>c.minX-R&&x<c.maxX+R&&z>c.minZ-R&&z<c.maxZ+R)return true;return false}
  // si un punto está dentro de una pared, busca el sitio libre más cercano (espiral)
  function freeNear(x,z){if(!blocked(x,z))return{x,z};
    for(let d=.2;d<6;d+=.2)for(let a=0;a<16;a++){const nx=x+Math.cos(a/16*Math.PI*2)*d,nz=z+Math.sin(a/16*Math.PI*2)*d;if(!blocked(nx,nz))return{x:nx,z:nz}}
    return{x,z}}
  {const f=freeNear(P.x,P.z);if(f.x!==P.x||f.z!==P.z)console.warn('[main] el spawn estaba dentro de un collider; movido a',f.x.toFixed(2),f.z.toFixed(2));P.x=f.x;P.z=f.z}

  // ¿hay una pared entre el jugador y el spot? (para que no salgan avisos a través de las fachadas)
  // solo cuentan como pared los colliders finos (≤32 cm): barras, coches o bancos no tapan
  function segHits(c,x0,z0,x1,z1){let t0=0,t1=1;const dx=x1-x0,dz=z1-z0;
    for(const [p,d,mn,mx] of [[x0,dx,c.minX,c.maxX],[z0,dz,c.minZ,c.maxZ]]){
      if(Math.abs(d)<1e-9){if(p<=mn||p>=mx)return false;continue}
      let a=(mn-p)/d,b=(mx-p)/d;if(a>b){const t=a;a=b;b=t}t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>=t1)return false}
    return true}
  // objetos de pared (cuadro, enchufe, interruptor): solo se usan desde su cara delantera (+Z local del objeto)
  const WALL_KIND=/cuadro|enchufe|interruptor/,_v=new THREE.Vector3();
  function wallNormal(s){if(s._n!==undefined)return s._n;s._n=null;
    if(s.obj&&s.obj.getWorldDirection&&WALL_KIND.test(s.kind||s.id)){s.obj.updateWorldMatrix(true,false);s.obj.getWorldDirection(_v);const l=Math.hypot(_v.x,_v.z);if(l>.5)s._n={x:_v.x/l,z:_v.z/l}}
    return s._n}
  function wallBetween(s,d){const n=wallNormal(s);let ex,ez;
    if(n){if((P.x-s.x)*n.x+(P.z-s.z)*n.z<.05)return true;ex=s.x+n.x*.15;ez=s.z+n.z*.15}
    else{if(d<.35)return false;const k=Math.max(0,(d-.3)/d);ex=P.x+(s.x-P.x)*k;ez=P.z+(s.z-P.z)*k}
    for(const c of world.colliders){if(c.noLOS||Math.min(c.maxX-c.minX,c.maxZ-c.minZ)>.32)continue;if(segHits(c,P.x,P.z,ex,ez))return true}return false}
  function nearestSpot(){let best=null,bd=2.2;const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw);
    for(const s of world.spots){if(s.obj&&s.obj.visible===false&&s.id!=='c3_enchufe')continue;const dx=s.x-P.x,dz=s.z-P.z,d=Math.hypot(dx,dz);if(d>bd)continue;
      if(wallBetween(s,d))continue;
      const dot=d<.6?1:(dx*fx+dz*fz)/d;if(dot<.35)continue;const sc=d*(1.6-dot);if(!best||sc<best.sc){best={s,sc}}}
    return best&&best.s}

  // ---- extensiones (ver PLAN_EQUIPOS.md) ----
  const ctx={THREE,scene,camera,renderer,world,missions,ui,player:P,
    teleport(x,z,yaw){const f=freeNear(x,z);P.x=f.x;P.z=f.z;if(yaw!=null)P.yaw=yaw},
    addSpot(s){if(!s||!s.id)return;const i=world.spots.findIndex(o=>o.id===s.id);if(i>=0)world.spots[i]=s;else world.spots.push(s);spotMap[s.id]=s},
    addColliders(a){for(const c of a||[])world.colliders.push(c)}};
  const EXT=[],extErr={};
  function call(e,f,...a){try{return e[f]?e[f](...a):undefined}catch(err){extErr[e.id]=(extErr[e.id]||0)+1;if(extErr[e.id]<=5)console.error('[ext '+e.id+'] '+f,err)}}
  function syncExt(){const l=window.VOLTIO_EXT||[];for(const e of l)if(e&&!EXT.includes(e)){EXT.push(e);call(e,'init',ctx);if(playing)call(e,'start',ctx)}}
  function promptFor(id){for(const e of EXT){const t=call(e,'promptFor',id,ctx);if(t)return t}return missions.promptFor(id)}
  function interact(id){for(const e of EXT)if(call(e,'interact',id,ctx)===true)return e.id;missions.interact(id);return'missions'}
  window.VOLTIO=ctx;

  ui.init(()=>{playing=true;missions.start();syncExt();for(const e of EXT)call(e,'start',ctx);lock();if(AUTO)setTimeout(autoRun,50)});
  function pulsarEmpezar(){const b=document.getElementById('btn-empezar')||[...document.querySelectorAll('button')].find(b=>/empezar/i.test(b.textContent));b&&b.click()}
  if(/demo/.test(HASH)||AUTO)setTimeout(pulsarEmpezar,400);

  // ---- interiores: suelo elevado y luz de relleno ligada al PIA de alumbrado de cada casa ----
  const FLOOR_IN=.12,FRONT_Z=Math.max(...Object.values(world.houses||{}).map(h=>h.door?h.door.z:-7).concat([-99]));
  function inside(x,z){const b=world.bounds;return z<FRONT_Z-.15&&(!b||(x>b.minX&&x<b.maxX&&z>b.minZ))}
  const fillHouse=[];
  for(const f of ((world.lights&&world.lights.fills)||[])){let best=null,bd=1e9;
    for(const k in (world.houses||{})){const d=world.houses[k].door;if(!d)continue;const dd=Math.abs(d.x-f.position.x);if(dd<bd){bd=dd;best=k}}
    fillHouse.push({f,house:bd<9?best:null})}
  function syncFills(){const pw=missions.state&&missions.state.power;if(!pw)return;
    for(const o of fillHouse){if(!o.house||!pw[o.house])continue;const base=world.night?.12:.35;o.f.intensity=pw[o.house].lineas&&pw[o.house].lineas[0]?base:0}}
  let eyeFloor=0;

  let last=performance.now(),stepT=0,fpsT=0,fpsN=0;ctx.fps=60;
  let frames=0;
  function loop(now){requestAnimationFrame(loop);const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;tick(dt,now,true)}
  function tick(dt,now,draw){frames++;
    fpsT+=dt;fpsN++;if(fpsT>=1){ctx.fps=fpsN/fpsT;fpsT=0;fpsN=0}
    syncExt();
    if(playing){const busy=ui.isBusy();
      if(busy&&locked)document.exitPointerLock();
      const inp=ui.input||{};
      if(inp.lookX||inp.lookY){P.yaw-=(inp.lookX||0)*.005;P.pitch=Math.max(-1.4,Math.min(1.4,P.pitch-(inp.lookY||0)*.005));inp.lookX=0;inp.lookY=0}
      const paused=ui.isPaused&&ui.isPaused();
      if(!busy&&!paused){const f=(inp.fwd?1:0)-(inp.back?1:0),r=(inp.right?1:0)-(inp.left?1:0);
        if(f||r){const sp=inp.run?5.5:3,fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),rx=Math.cos(P.yaw),rz=-Math.sin(P.yaw);let mx=fx*f+rx*r,mz=fz*f+rz*r;const l=Math.hypot(mx,mz);mx=mx/l*sp*dt;mz=mz/l*sp*dt;
          // si ya estás dentro de un collider (teleport, collider nuevo…) te deja salir
          const stuck=blocked(P.x,P.z);
          if(stuck||!blocked(P.x+mx,P.z))P.x+=mx;if(stuck||!blocked(P.x,P.z+mz))P.z+=mz;P.bob+=dt*sp*2.2;stepT-=dt*sp;if(stepT<0){stepT=1.6;ui.sfx&&ui.sfx.step&&ui.sfx.step()}}}
      const s=busy||paused?null:nearestSpot();
      ui.setPrompt(s?promptFor(s.id):null);
      if(inp.interact){inp.interact=false;if(s&&!busy)interact(s.id)}
      missions.update(dt,{x:P.x,z:P.z,yaw:P.yaw});for(const e of EXT)call(e,'update',dt,ctx);syncTool();syncFills()}
    if(world.update){try{world.update(dt,now/1000)}catch(e){}}
    eyeFloor+=((inside(P.x,P.z)?FLOOR_IN:0)-eyeFloor)*Math.min(1,dt*10);
    camera.position.set(P.x,eyeFloor+1.65+Math.sin(P.bob)*.03,P.z);camera.rotation.y=P.yaw;camera.rotation.x=P.pitch;
    if(draw)renderer.render(scene,camera)}
  requestAnimationFrame(loop);

  // =====================================================================
  // MODOS DE PRUEBA (solo con #prueba-…, #vista-… o #mision-N)
  // =====================================================================
  const SAVE_KEY='voltio-save';let saveOriginal=null;
  if(AUTO){
    try{saveOriginal=localStorage.getItem(SAVE_KEY);
      if(MISION>0)localStorage.setItem(SAVE_KEY,JSON.stringify({money:50+MISION*60,xp:(MISION-1)*100,missionIndex:Math.min(7,MISION-1),shocks:0}));
      else localStorage.removeItem(SAVE_KEY)}catch(e){}
    // diálogos y minijuegos se resuelven solos (se parchea el objeto en memoria, no ui.js)
    ui.dialog=function(nombre,texto,ops){log('diálogo «'+nombre+'»: '+String(texto).slice(0,60)+'…');
      let r=0;if(ops&&ops.length){const i=ops.findIndex(o=>/fusible|portezuela|continuar|corto el|compruebo|10 mm|reglas de oro/i.test(o));r=i>=0?i:0}return new Promise(res=>setTimeout(()=>res(r),30))};
    ui.minigame=function(tipo,o){o=o||{};const b=o.modo==='cortar'&&Array.isArray(o.estado)&&o.estado.length===6?o.estado.map(Boolean):[true,true,true,true,true,true];
      if(tipo==='cuadro'){if(o.modo==='cortar'&&o.cortar!=null)b[2+o.cortar]=false;if(o.modo==='buscar'&&o.averiada!=null)b[2+o.averiada]=false}
      ui.lastBreakers=b;log('minijuego '+tipo+(o.modo?' ('+o.modo+')':'')+' superado');return new Promise(res=>setTimeout(()=>res(true),30))};
    ui.missionComplete=function(t,e,x){log('MISIÓN CUMPLIDA: '+t+' (+'+e+' €, +'+x+' XP)');return Promise.resolve()};
    addEventListener('beforeunload',restoreSave);
  }
  function restoreSave(){try{if(saveOriginal==null)localStorage.removeItem(SAVE_KEY);else localStorage.setItem(SAVE_KEY,saveOriginal)}catch(e){}}
  const informe=[];
  function log(t){console.log('[VOLTIO] '+t);informe.push(t)}
  const dormir=ms=>new Promise(r=>setTimeout(r,ms));
  async function fotogramas(n){for(let i=0;i<n;i++){tick(1/60,performance.now(),false);await dormir(5)}}
  async function esperar(fn,ms){const t0=performance.now();while(!fn()){if(performance.now()-t0>(ms||8000))return false;await dormir(40)}return true}
  function banner(txt,ok){let d=document.getElementById('voltio-prueba');if(!d){d=document.createElement('pre');d.id='voltio-prueba';
      d.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99;margin:0;max-width:92vw;max-height:80vh;overflow:hidden;background:rgba(5,10,22,.9);color:#fff;font:600 14px/1.35 Consolas,monospace;padding:14px 18px;border-radius:12px;white-space:pre-wrap';document.body.appendChild(d)}
    d.style.border='3px solid '+(ok?'#3fd17a':'#ff5a5a');d.textContent=txt}

  // mapa de zonas alcanzables a pie desde el spawn (rejilla de 0.2 m)
  let reach=null,RB=null;const G=.2;
  function cellOf(x,z){return[Math.round((x-RB.minX)/G),Math.round((z-RB.minZ)/G)]}
  function buildReach(){const b=world.bounds||{minX:-30,maxX:30,minZ:-20,maxZ:12};RB={minX:b.minX-1,maxX:b.maxX+1,minZ:b.minZ-1,maxZ:b.maxZ+1};
    const W=Math.ceil((RB.maxX-RB.minX)/G)+1,H=Math.ceil((RB.maxZ-RB.minZ)/G)+1;reach=new Uint8Array(W*H);RB.W=W;RB.H=H;
    const [sx,sz]=cellOf(P.x,P.z);const q=[sx+sz*W];reach[q[0]]=1;
    while(q.length){const k=q.pop(),cx=k%W,cz=(k/W)|0;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=cx+dx,nz=cz+dz;if(nx<0||nz<0||nx>=W||nz>=H)continue;const nk=nx+nz*W;if(reach[nk])continue;
      if(blocked(RB.minX+nx*G,RB.minZ+nz*G)){reach[nk]=2;continue}reach[nk]=1;q.push(nk)}}}
  function reachable(x,z){if(!reach)return true;if(x<RB.minX||x>RB.maxX||z<RB.minZ||z>RB.maxZ)return !blocked(x,z);const [cx,cz]=cellOf(x,z);return reach[cx+cz*RB.W]===1}
  // busca un sitio alcanzable desde el que el spot quede «a mano» (sale su aviso)
  function standPoint(s,dists){const save={x:P.x,z:P.z,yaw:P.yaw};let res=null;
    for(const d of dists||[1,1.4,.7,1.8])for(let a=0;a<24&&!res;a++){const ang=a/24*Math.PI*2,x=s.x+Math.cos(ang)*d,z=s.z+Math.sin(ang)*d;
      if(blocked(x,z)||!reachable(x,z))continue;P.x=x;P.z=z;P.yaw=Math.atan2(-(s.x-x),-(s.z-z));
      if(nearestSpot()===s||(dists&&dists[0]>2))res={x,z,yaw:P.yaw,d}}
    P.x=save.x;P.z=save.z;P.yaw=save.yaw;return res}
  function ir(s,dists){const sp=standPoint(s,dists);if(!sp)return null;P.x=sp.x;P.z=sp.z;P.yaw=sp.yaw;P.pitch=Math.atan2((s.y||1.2)-1.65,sp.d)*.8;return sp}
  function promptVisible(){const p=document.getElementById('prompt');return p&&!p.classList.contains('oculto')?p.textContent:null}

  async function autoRun(){
    await esperar(()=>!missions.isBusy()&&!ui.isBusy(),15000);
    buildReach();
    if(/prueba-ext/.test(HASH))return pruebaExt();
    if(/prueba-misiones/.test(HASH))return pruebaMisiones();
    if(VISTA)return vista(VISTA);
  }

  function revisarSpots(){const malos=[];
    for(const s of world.spots){if(s.x>200||s.x<-200)continue;const sp=standPoint(s);if(!sp)malos.push(s.id)}
    return malos}

  async function pruebaMisiones(){
    const t0=performance.now();let fallos=[];
    log('spawn '+P.x.toFixed(2)+','+P.z.toFixed(2)+(blocked(P.x,P.z)?' ¡DENTRO DE UN COLLIDER!':' libre')+' · colliders '+world.colliders.length+' · spots '+world.spots.length);
    {const x0=P.x,z0=P.z,inp=ui.input;inp.fwd=true;for(let i=0;i<60;i++)tick(1/60,performance.now(),false);inp.fwd=false;const d=Math.hypot(P.x-x0,P.z-z0);
      log('andar 1 s desde el spawn: '+d.toFixed(2)+' m'+(d<1?' (FALLO: el jugador no se mueve)':''));if(d<1)fallos.push('no se mueve en el spawn');P.x=x0;P.z=z0}
    const malos=revisarSpots();if(malos.length){fallos.push('spots inalcanzables: '+malos.join(', '));log('FALLO spots inalcanzables o sin aviso: '+malos.join(', '))}else log('todos los spots se alcanzan a pie desde el spawn y muestran aviso');
    let intentos={},n=0;
    while(missions.state.missionIndex<7&&n++<400){
      await esperar(()=>!missions.isBusy()&&!ui.isBusy(),10000);
      const cur=missions._debug.current();if(!cur){await dormir(100);continue}
      const step=cur.steps.find(s=>!s.done&&s.req.every(j=>cur.steps[j]&&cur.steps[j].done));
      if(!step){await dormir(100);continue}
      const key=missions.state.missionIndex+':'+step.texto;intentos[key]=(intentos[key]||0)+1;
      if(intentos[key]>3){fallos.push('atascado en «'+step.texto+'»');log('FALLO atascado en «'+step.texto+'»');break}
      if(step.near){const t=freeNear(step.near.x,step.near.z);P.x=t.x;P.z=t.z;await fotogramas(4);log('llego a '+step.texto);continue}
      const s=spotMap[step.spot];if(!s){fallos.push('no existe el spot '+step.spot);log('FALLO no existe el spot '+step.spot);break}
      if(!ir(s)){fallos.push('no puedo llegar a '+s.id);log('FALLO no hay sitio libre para usar '+s.id);P.x=s.x;P.z=s.z}
      await fotogramas(3);
      const pv=promptVisible();if(!pv){fallos.push('sin aviso en '+s.id);log('FALLO no sale el aviso en '+s.id)}
      const mi=missions.state.missionIndex+1;const quien=interact(s.id);
      await dormir(80);await esperar(()=>!missions.isBusy()&&!ui.isBusy(),10000);
      log('M'+mi+' «'+step.texto+'» → '+(step.done?'OK':'pendiente')+' · aviso: '+(pv||'—')+(quien!=='missions'?' · (lo cogió la extensión '+quien+')':''));
    }
    if(missions.state.missionIndex>=7&&window.VoltioMisiones2&&!/solo7/.test(HASH))fallos=fallos.concat(await pruebaMisionesExt());
    const ok=missions.state.missionIndex>=7&&!fallos.length;
    const st=missions.state;
    log((ok?'PRUEBA OK':'PRUEBA CON FALLOS')+': misión '+st.missionIndex+'/7 · '+st.money+' € · nivel '+st.level+' · '+st.xp+' XP · calambres '+st.shocks+' · '+((performance.now()-t0)/1000).toFixed(1)+' s');
    const i=renderer.info.render;log('render: '+i.calls+' draw calls · '+i.triangles+' triángulos · '+renderer.info.memory.textures+' texturas · extensiones: '+(EXT.map(e=>e.id).join(', ')||'ninguna'));
    restoreSave();
    banner('VOLTIO · PRUEBA DE MISIONES\n\n'+informe.filter(t=>/MISIÓN|MISIONES|FALLO|PRUEBA|spawn|spots|render|arranca/.test(t)).join('\n'),ok);
    window.VOLTIO_PRUEBA={ok,fallos,informe};
  }

  // Misiones de extensiones (misiones2: 8-12). Bot genérico: va al spot que tenga aviso y pulsa E; si no avanza, prueba otro.
  function resolverPanelExt(){const p=document.getElementById('m2-panel');if(!p||p._resuelto)return;p._resuelto=true;
    if(p.querySelector('.orden')){const bs=[...p.querySelectorAll('.orden button')],n=bs.length,mez=[...Array(n).keys()];
      for(let k=n-1;k>0;k--){const x=mez[k];mez[k]=mez[0];mez[0]=x}   // barajado con Math.random()=0
      for(let s=0;s<n;s++)bs[mez.indexOf(s)].click();log('panel «orden» resuelto')}
    else if(p.querySelector('.cargas')){const rep=[0,1,0,1,2,2,2,2,1];[...p.querySelectorAll('.carga')].forEach((r,i)=>{const b=r.querySelectorAll('button')[rep[i]];b&&b.click()});
      const ok=p.querySelector('.pie button');ok&&ok.click();log('panel «fases» resuelto')}
    else log('FALLO panel de extensión desconocido')}
  async function esperarLibreExt(){for(let i=0;i<400;i++){resolverPanelExt();const m2=window.VoltioMisiones2;
      const m2libre=!m2||m2.state.terminado||!m2.state.activa||['b2_vecino_encargado','b2_vecino_lucia','b2_vecino_directo'].some(id=>m2.promptFor(id));
      if(m2libre&&!ui.isBusy()&&!missions.isBusy()&&!document.getElementById('m2-panel'))return true;await fotogramas(2)}return false}
  async function pruebaMisionesExt(){const m2=window.VoltioMisiones2,fallos=[],rnd=Math.random;Math.random=()=>0;
    try{
      for(let i=0;i<120&&!m2.state.activa&&!m2.state.terminado;i++)await fotogramas(3);
      if(!m2.state.activa&&!m2.state.terminado){fallos.push('misiones2 no arranca');log('FALLO misiones2 no arranca (faltan spots: '+(m2.faltan?m2.faltan().join(','):'?')+')');return fallos}
      log('misiones2 arranca en la misión '+m2.state.missionIndex);
      const inutil=new Set();let vueltas=0,ultimaM=m2.state.missionIndex;
      while(!m2.state.terminado&&vueltas++<300){
        await esperarLibreExt();
        const pend=[...document.querySelectorAll('#mision-pasos li')].find(li=>!li.classList.contains('hecho'));
        const firma=m2.state.missionIndex+'|'+document.querySelectorAll('#mision-pasos li.hecho').length;
        if(pend&&/Ir al Pol/i.test(pend.textContent)){const B2=window.VoltioBarrio2;
          if(B2&&B2.viajar&&!(B2.estoy&&B2.estoy())){if(spotMap.furgo)ir(spotMap.furgo);await fotogramas(2);B2.viajar('poligono');await dormir(1300)}
          else if(spotMap.b2_furgo&&!ir(spotMap.b2_furgo,[2,2.5,3])){P.x=spotMap.b2_furgo.x;P.z=spotMap.b2_furgo.z+2}
          for(let i=0;i<30&&firma===m2.state.missionIndex+'|'+document.querySelectorAll('#mision-pasos li.hecho').length;i++)await fotogramas(3);
          if(firma===m2.state.missionIndex+'|'+document.querySelectorAll('#mision-pasos li.hecho').length){fallos.push('no cuenta la llegada al polígono');log('FALLO no cuenta la llegada al polígono');break}
          log('M'+m2.state.missionIndex+' llego al polígono');continue}
        const cands=world.spots.filter(s=>!inutil.has(firma+'#'+s.id)).map(s=>({s,t:promptFor(s.id)})).filter(o=>o.t&&/^E/.test(o.t))
          .filter(o=>(o.s.x>200)===(P.x>200))
          .sort((a,b)=>(/Hablar/.test(a.t)?1:0)-(/Hablar/.test(b.t)?1:0));
        if(!cands.length){fallos.push('atascado en M'+m2.state.missionIndex+': '+(pend?pend.textContent:'?'));log('FALLO atascado en M'+m2.state.missionIndex+' «'+(pend?pend.textContent:'?')+'»');break}
        const {s}=cands[0];if(!ir(s)){P.x=s.x;P.z=s.z}await fotogramas(3);
        const pv=promptVisible(),mi=m2.state.missionIndex;interact(s.id);await fotogramas(2);await esperarLibreExt();
        const nueva=m2.state.missionIndex+'|'+document.querySelectorAll('#mision-pasos li.hecho').length;
        if(nueva===firma&&!m2.state.terminado)inutil.add(firma+'#'+s.id);
        else log('M'+mi+' '+s.id+' → avanza · aviso: '+(pv||'— (FALLO sin aviso)'));
        if(m2.state.missionIndex!==ultimaM){ultimaM=m2.state.missionIndex}
      }
      log((m2.state.terminado?'MISIONES 8-12 OK':'MISIONES 8-12 SIN TERMINAR')+' · misión '+m2.state.missionIndex+' · calambres polígono '+m2.state.calambres);
      if(!m2.state.terminado&&!fallos.length)fallos.push('misiones2 sin terminar');
    }finally{Math.random=rnd;try{localStorage.removeItem('voltio-save-2')}catch(e){}}
    return fallos}

  async function pruebaExt(){
    const ids=EXT.map(e=>e.id);log('extensiones cargadas: '+(ids.join(', ')||'ninguna'));
    for(const s of world.spots)promptFor(s.id);
    for(let k=0;k<60;k++)await dormir(30);
    const malos=revisarSpots();
    const lin=ids.map(id=>id+': '+(extErr[id]?extErr[id]+' errores (ver consola)':'sin errores'));
    log('spots de extensiones: '+world.spots.filter(s=>!/^(furgo|c\d_|farola|vecino_)/.test(s.id)).map(s=>s.id).join(', '));
    if(malos.length)log('FALLO spots sin acceso: '+malos.join(', '));
    banner('VOLTIO · PRUEBA DE EXTENSIONES\n\n'+lin.join('\n')+'\n\n'+informe.slice(-3).join('\n'),!Object.keys(extErr).length);
    window.VOLTIO_PRUEBA={extErr,ids};restoreSave();
  }

  const VISTAS={furgo:['furgo',[3]],casa1:['vecino_carmen',[2.6,2.2,1.8]],bar:['vecino_paco',[2.8,2.2,1.8]],taller:['vecino_manolo',[2.8,2.2,1.8]],
    cuadro:['c1_cuadro',[1.1,1.4]],farola:['farola1',[4,3.5,3]],lampara:['c1_lampara',[2,1.6,1.2]],enchufe:['c1_enchufe',[1.2,1.5]],
    cuadro2:['c2_cuadro',[1.2,1.5]],cuadro3:['c3_cuadro',[1.2,1.5]]};
  async function vista(v){
    if(v==='poligono'){const B2=window.VoltioBarrio2;if(!B2){log('FALLO vista poligono: no está ext/barrio2.js');return}
      if(spotMap.furgo)ir(spotMap.furgo);B2.viajar('poligono');log('vista poligono (viaje en furgoneta)');return}
    if(v==='calle'||!VISTAS[v]){log('vista calle (spawn)');return}
    const [id,d]=VISTAS[v];const s=spotMap[id];if(!s){log('FALLO vista '+v+': no existe '+id);return}
    if(!ir(s,d))log('FALLO vista '+v+': sin sitio libre');
    if(v==='lampara')P.pitch=.55;if(v==='farola')P.pitch=.35;
    log('vista '+v+' desde '+P.x.toFixed(2)+','+P.z.toFixed(2));
    if(/herramienta/.test(HASH)){missions.state.tool=(HASH.match(/herramienta-([a-z]+)/)||[])[1]||'polimetro'}
  }
})();
