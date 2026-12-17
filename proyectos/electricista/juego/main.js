// Director: une mundo, modelos, interfaz y misiones
(function(){
  const renderer=new THREE.WebGLRenderer({antialias:true});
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
  const ui=window.UI;
  const missions=new Missions(world,ui);
  const P={x:world.spawn.x,z:world.spawn.z,yaw:world.spawn.yaw||0,pitch:0,bob:0};
  const spotMap={};for(const s of world.spots)spotMap[s.id]=s;
  if(spotMap.c3_enchufe&&spotMap.c3_enchufe.obj)spotMap.c3_enchufe.obj.visible=false;

  let playing=false,locked=false;
  const cv=renderer.domElement;
  function lock(){if(!playing||ui.isBusy())return;try{const r=cv.requestPointerLock();r&&r.catch&&r.catch(()=>{})}catch(e){}}
  cv.addEventListener('click',lock);
  document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===cv;
    if(!locked&&playing&&!ui.isBusy()&&!ui.isTouch&&ui.pause)ui.pause(true)});
  ui.onResume=lock;
  document.addEventListener('mousemove',e=>{if(!locked)return;P.yaw-=e.movementX*.0022;P.pitch=Math.max(-1.4,Math.min(1.4,P.pitch-e.movementY*.0022))});

  // herramienta en primera persona
  let toolName=null,toolObj=null;
  function syncTool(){const n=missions.state&&missions.state.tool;if(n===toolName)return;toolName=n;if(toolObj){camera.remove(toolObj);toolObj=null}
    if(n&&window.Props&&Props.herramienta){try{toolObj=Props.herramienta(n);toolObj.position.set(.24,-.22,-.45);toolObj.rotation.set(.1,-.25,0);camera.add(toolObj)}catch(e){toolObj=null}}}

  function blocked(x,z){const r=.3;for(const c of world.colliders)if(x>c.minX-r&&x<c.maxX+r&&z>c.minZ-r&&z<c.maxZ+r)return true;return false}
  function nearestSpot(){let best=null,bd=2.2;const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw);
    for(const s of world.spots){if(s.obj&&s.obj.visible===false&&s.id!=='c3_enchufe')continue;const dx=s.x-P.x,dz=s.z-P.z,d=Math.hypot(dx,dz);if(d>bd)continue;
      const dot=d<.6?1:(dx*fx+dz*fz)/d;if(dot<.35)continue;const sc=d*(1.6-dot);if(!best||sc<best.sc){best={s,sc}}}
    return best&&best.s}

  // ---- extensiones (ver PLAN_EQUIPOS.md) ----
  const ctx={THREE,scene,camera,renderer,world,missions,ui,player:P,
    teleport(x,z,yaw){P.x=x;P.z=z;if(yaw!=null)P.yaw=yaw},
    addSpot(s){world.spots.push(s);spotMap[s.id]=s},
    addColliders(a){for(const c of a)world.colliders.push(c)}};
  const EXT=[];
  function call(e,f,...a){try{return e[f]?e[f](...a):undefined}catch(err){console.error('[ext '+e.id+'] '+f,err)}}
  function syncExt(){const l=window.VOLTIO_EXT||[];for(const e of l)if(!EXT.includes(e)){EXT.push(e);call(e,'init',ctx);if(playing)call(e,'start',ctx)}}
  function promptFor(id){for(const e of EXT){const t=call(e,'promptFor',id,ctx);if(t)return t}return missions.promptFor(id)}
  function interact(id){for(const e of EXT)if(call(e,'interact',id,ctx)===true)return;missions.interact(id)}
  window.VOLTIO=ctx;

  ui.init(()=>{playing=true;missions.start();syncExt();for(const e of EXT)call(e,'start',ctx);lock()});
  if(/demo/.test(location.hash))setTimeout(()=>{const b=[...document.querySelectorAll('button')].find(b=>/empezar/i.test(b.textContent));b&&b.click()},400);

  let last=performance.now(),stepT=0;
  function loop(now){requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000);last=now;
    syncExt();
    if(playing){const busy=ui.isBusy();
      if(busy&&locked)document.exitPointerLock();
      const inp=ui.input||{};
      if(inp.lookX||inp.lookY){P.yaw-=(inp.lookX||0)*.005;P.pitch=Math.max(-1.4,Math.min(1.4,P.pitch-(inp.lookY||0)*.005));inp.lookX=0;inp.lookY=0}
      const paused=ui.isPaused&&ui.isPaused();
      if(!busy&&!paused){const f=(inp.fwd?1:0)-(inp.back?1:0),r=(inp.right?1:0)-(inp.left?1:0);
        if(f||r){const sp=inp.run?5.5:3,fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),rx=Math.cos(P.yaw),rz=-Math.sin(P.yaw);let mx=fx*f+rx*r,mz=fz*f+rz*r;const l=Math.hypot(mx,mz);mx=mx/l*sp*dt;mz=mz/l*sp*dt;
          if(!blocked(P.x+mx,P.z))P.x+=mx;if(!blocked(P.x,P.z+mz))P.z+=mz;P.bob+=dt*sp*2.2;stepT-=dt*sp;if(stepT<0){stepT=1.6;ui.sfx&&ui.sfx.step&&ui.sfx.step()}}}
      const s=busy?null:nearestSpot();
      ui.setPrompt(s?promptFor(s.id):null);
      if(inp.interact){inp.interact=false;if(s&&!busy)interact(s.id)}
      missions.update(dt,{x:P.x,z:P.z,yaw:P.yaw});for(const e of EXT)call(e,'update',dt,ctx);syncTool()}
    camera.position.set(P.x,1.65+Math.sin(P.bob)*.03,P.z);camera.rotation.y=P.yaw;camera.rotation.x=P.pitch;
    renderer.render(scene,camera)}
  requestAnimationFrame(loop);
})();
