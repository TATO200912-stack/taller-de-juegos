// Servidor del Taller de juegos: sirve la sala 3D y una API para que varios Claude
// (en este PC o en otros de la misma red) registren proyectos, agentes y progreso.
const http=require('http'),fs=require('fs'),path=require('path'),vm=require('vm');
const RAIZ=__dirname,PROY=path.join(RAIZ,'proyectos'),PORT=8765;
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.css':'text/css; charset=utf-8','.glb':'model/gltf-binary'};
const ID=/^[a-z0-9][a-z0-9-]{0,39}$/;
const U8=s=>Buffer.from(s,'utf8');
const W=(f,s)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,U8(s))};
const str=(v,n)=>String(v==null?'':v).slice(0,n);

function leerGlobal(file,name){try{const ctx={};ctx.window=ctx;vm.runInNewContext(fs.readFileSync(file,'utf8'),ctx,{timeout:200});return ctx.window[name]}catch(e){return null}}
function actuales(){const a=leerGlobal(path.join(PROY,'actual.js'),'ACTUAL');return Array.isArray(a)?a:(a?[a]:[])}
function guardarActuales(l){W(path.join(PROY,'actual.js'),'window.ACTUAL='+JSON.stringify(l)+';')}
function leerProyecto(id){return leerGlobal(path.join(PROY,id,'proyecto.js'),'PROYECTO')}
function guardarProyecto(id,p){W(path.join(PROY,id,'proyecto.js'),'window.PROYECTO='+JSON.stringify(p)+';')}
function limpiaAgente(a){const o={id:a.id,nombre:str(a.nombre||a.id,30),rol:str(a.rol,60)};if(a.equipo)o.equipo=str(a.equipo,30);if(typeof a.color==='number')o.color=a.color>>>0;return o}

function api(ruta,b){
  if(ruta==='/api/proyecto'){// {id,nombre,lema,agentes?,equipo?}
    if(!ID.test(b.id||''))throw 'id de proyecto no válido (minúsculas, números y guiones)';
    const prev=leerProyecto(b.id)||{agentes:[]};
    const p={nombre:str(b.nombre||prev.nombre||b.id,40),lema:str(b.lema!=null?b.lema:prev.lema,80),agentes:prev.agentes||[]};
    for(const a of (b.agentes||[])){if(!ID.test(a.id||''))throw 'id de agente no válido: '+a.id;const i=p.agentes.findIndex(x=>x.id===a.id);const c=limpiaAgente({equipo:b.equipo,...a});if(i<0)p.agentes.push(c);else p.agentes[i]=c}
    guardarProyecto(b.id,p);fs.mkdirSync(path.join(PROY,b.id,'status'),{recursive:true});
    const l=actuales();if(b.mostrar!==false&&!l.includes(b.id)){l.push(b.id);guardarActuales(l)}
    return {ok:true,proyecto:b.id,agentes:p.agentes.map(a=>a.id)}}
  if(ruta==='/api/agente'){// {proyecto,id,nombre,rol,equipo,color?}
    if(!ID.test(b.proyecto||'')||!ID.test(b.id||''))throw 'proyecto o id no válidos';
    const p=leerProyecto(b.proyecto);if(!p)throw 'no existe el proyecto '+b.proyecto+' (créalo con /api/proyecto)';
    const i=p.agentes.findIndex(x=>x.id===b.id),c=limpiaAgente(b);if(i<0)p.agentes.push(c);else p.agentes[i]=c;guardarProyecto(b.proyecto,p);
    return {ok:true,agentes:p.agentes.map(a=>a.id)}}
  if(ruta==='/api/estado'){// {proyecto,agente,estado,tarea,progreso,log}
    const pid=b.proyecto,aid=b.agente;
    if(aid==='director'&&!pid){}else if(!ID.test(pid||'')||!ID.test(aid||''))throw 'proyecto o agente no válidos';
    const s={nombre:str(b.nombre||aid,30),estado:['trabajando','terminado','error','esperando'].includes(b.estado)?b.estado:'trabajando',tarea:str(b.tarea,90),progreso:Math.max(0,Math.min(100,Math.round(+b.progreso||0))),log:(Array.isArray(b.log)?b.log:[]).slice(-4).map(x=>str(x,60)),t:Date.now()};
    const f=aid==='director'&&!pid?path.join(PROY,'director.js'):path.join(PROY,pid,'status',aid+'.js');
    W(f,'window.TALLER=window.TALLER||{};TALLER['+JSON.stringify(aid)+']='+JSON.stringify(s)+';');return {ok:true}}
  if(ruta==='/api/mostrar'){// {proyectos:[ids]} qué proyectos se ven en la sala
    const l=(b.proyectos||[]).filter(x=>ID.test(x)&&fs.existsSync(path.join(PROY,x,'proyecto.js')));guardarActuales(l);return {ok:true,mostrando:l}}
  throw 'ruta desconocida'}

function info(){const l=actuales();return {mostrando:l,proyectos:fs.readdirSync(PROY,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>{const p=leerProyecto(d.name)||{};return {id:d.name,nombre:p.nombre,agentes:(p.agentes||[]).map(a=>({id:a.id,nombre:a.nombre,equipo:a.equipo||'',estado:(leerGlobal(path.join(PROY,d.name,'status',a.id+'.js'),'TALLER')||{})}))}})}}

http.createServer((q,r)=>{
  const ruta=decodeURIComponent(q.url.split('?')[0]);
  const json=(c,o)=>{r.writeHead(c,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});r.end(JSON.stringify(o))};
  if(ruta==='/api/info'&&q.method==='GET'){try{return json(200,info())}catch(e){return json(500,{ok:false,error:String(e)})}}
  if(ruta.startsWith('/api/')){
    if(q.method!=='POST')return json(405,{ok:false,error:'usa POST con JSON'});
    let body='';q.on('data',d=>{body+=d;if(body.length>65536)q.destroy()});
    q.on('end',()=>{try{const b=JSON.parse(body||'{}');json(200,api(ruta,b))}catch(e){json(400,{ok:false,error:String(e)})}});return}
  let p=ruta==='/'?'/taller.html':ruta;
  let f=path.normalize(path.join(RAIZ,p));if(!f.startsWith(RAIZ)){r.writeHead(403);return r.end()}
  try{if(fs.statSync(f).isDirectory()){if(!p.endsWith('/')){r.writeHead(301,{Location:p+'/'});return r.end()}f=path.join(f,'index.html')}}catch(e){}
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(f).toLowerCase()]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)})
}).listen(PORT,'0.0.0.0',()=>console.log('Taller de juegos en el puerto '+PORT));
