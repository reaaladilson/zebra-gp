import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const $=id=>document.getElementById(id),socket=io(),tracks=await (await fetch('tracks.json')).json();
const SPEC={carro:{max:55,acc:22,turn:1.9,grip:7,off:.5},moto:{max:61,acc:29,turn:2.4,grip:4.5,off:.35}};
let store={};try{store=JSON.parse(localStorage.zebra||'{}')}catch{}
let vehicle=store.vehicle||'carro',room=null,race=null;
const key=store.key||Math.random().toString(36).slice(2)+Date.now().toString(36);
$('name').value=store.name||'';$('color').value=store.color||'#e63946';
tracks.forEach((t,i)=>$('track').add(new Option(t.name,i)));
function me(){const d={name:$('name').value,color:$('color').value,vehicle,key};try{localStorage.zebra=JSON.stringify(d)}catch{}return d}
const pick=()=>document.querySelectorAll('[data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===vehicle));
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{vehicle=b.dataset.v;pick();me()});pick();
$('create').onclick=()=>{$('results').innerHTML='';socket.emit('create',{...me(),track:$('track').value})};
const join=code=>{$('results').innerHTML='';socket.emit('join',{...me(),code})};
$('join').onclick=()=>join($('code').value);
$('start').onclick=()=>socket.emit('start');
function home(){room=race=null;$('home').hidden=false;$('lobby').hidden=true;showMenu(true)}
$('exit').onclick=()=>{socket.emit('leave');home()};
function showMenu(v){$('menu').hidden=!v;$('hud').hidden=$('pad').hidden=v;if(v)$('big').textContent=''}
function li(ul,a,b){const e=document.createElement('li'),x=document.createElement('span');x.textContent=a;e.append(x);if(b)e.append(b);ul.append(e)}
socket.on('fail',m=>{$('msg').textContent=m;setTimeout(()=>$('msg').textContent='',4000)});
socket.on('disconnect',()=>{home();$('msg').textContent='Ligação perdida. A tentar ligar de novo…'});
socket.on('connect',()=>$('msg').textContent='');
socket.on('rooms',l=>{const u=$('rooms');u.innerHTML='';l.forEach(r=>{const b=document.createElement('button');b.textContent='Entrar';b.onclick=()=>join(r.code);li(u,`${r.code}, ${tracks[r.track].name}, ${r.n}/8`,b)});if(!l.length)li(u,'Nenhuma sala aberta. Crie a primeira.')});
socket.on('ranking',l=>{const u=$('ranking');u.innerHTML='';l.forEach((p,i)=>li(u,`${i+1}. ${p.name}: ${p.w} vitórias, ${p.l} derrotas`));if(!l.length)li(u,'Ainda sem corridas.')});
socket.on('room',r=>{room=r;$('home').hidden=true;$('lobby').hidden=false;
  $('title').textContent=`Sala ${r.code}, ${tracks[r.track].name}`;
  const u=$('players');u.innerHTML='';r.players.forEach(p=>li(u,`${p.name} (${p.vehicle})${p.id===r.host?', anfitrião':''}`));
  $('start').hidden=r.host!==socket.id||r.state!=='lobby';
  $('hint').textContent=r.players.length<2?'Partilhe o código. São precisos 2 jogadores.':r.host===socket.id?'Pode iniciar.':'À espera do anfitrião.'});
socket.on('results',l=>{race=null;showMenu(true);const u=$('results');u.innerHTML='';li(u,'Resultado da última corrida');
  l.forEach((p,i)=>li(u,`${i+1}. ${p.name}${p.win?' 🏆':''}`,document.createTextNode(p.left?'saiu':p.time?(p.time/1000).toFixed(2)+' s':'não terminou')))});

const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.prepend(renderer.domElement);
const cam=new THREE.PerspectiveCamera(70,1,.5,700);
const resize=()=>{renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1?90:65;cam.updateProjectionMatrix()};
addEventListener('resize',resize);resize();
const mat=c=>new THREE.MeshLambertMaterial({color:c});
function box(g,w,h,d,c,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);g.add(m);return m}
function model(type,color){
  const g=new THREE.Group(),car=type==='carro';
  if(car){box(g,2.2,.7,4.2,color,0,.8,0);box(g,1.7,.6,1.9,'#1b2433',0,1.4,-.3);box(g,2.3,.15,.6,color,0,1.45,-2)}
  else{box(g,.6,.6,2.3,color,0,1,0);box(g,.7,1,.6,'#222',0,1.7,-.3).rotation.x=.5;const h=new THREE.Mesh(new THREE.SphereGeometry(.38,10,8),mat(color));h.position.set(0,2.35,.1);g.add(h)}
  const geo=new THREE.CylinderGeometry(.55,.55,car?.5:.35,12).rotateZ(Math.PI/2);
  for(const x of car?[-1.15,1.15]:[0])for(const z of [-1.4,1.4]){const w=new THREE.Mesh(geo,mat('#111'));w.position.set(x,.55,z);g.add(w)}
  return g;
}
function world(t){
  const s=new THREE.Scene();s.background=new THREE.Color(t.sky);s.fog=new THREE.Fog(t.sky,150,520);
  s.add(new THREE.HemisphereLight('#ffffff','#556',2.2));const sun=new THREE.DirectionalLight('#fff',1.2);sun.position.set(1,2,1);s.add(sun);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600).rotateX(-Math.PI/2),mat(t.ground));ground.position.y=-.1;s.add(ground);
  const curve=new THREE.CatmullRomCurve3(t.pts.map(p=>new THREE.Vector3(p[0],0,p[1])),true,'centripetal');
  const N=400,samples=curve.getSpacedPoints(N);
  const strip=(a,b,y,colors)=>{const v=[],c=[];for(let i=0;i<N;i++){const q=[i,i+1].map(j=>{const p=samples[j],d=curve.getTangentAt((j%N)/N);return [a,b].map(o=>[p.x-d.z*o,y,p.z+d.x*o])});
      const col=new THREE.Color(colors[(i>>1)%colors.length]);for(const k of [q[0][0],q[0][1],q[1][0],q[0][1],q[1][1],q[1][0]]){v.push(...k);c.push(col.r,col.g,col.b)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    s.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})))};
  strip(-7,7,0,['#3a3f4a']);strip(-8.4,-7,.02,['#e63946','#ffffff']);strip(7,8.4,.02,['#e63946','#ffffff']);strip(-.15,.15,.03,['#ffffff','#3a3f4a','#3a3f4a']);
  const d0=curve.getTangentAt(0),line=box(s,14,.05,2,'#ffffff',t.pts[0][0],.05,t.pts[0][1]);line.rotation.y=Math.atan2(d0.x,d0.z);
  const trees=new THREE.InstancedMesh(new THREE.ConeGeometry(3,10,6),mat(t.deco),220),m=new THREE.Matrix4();
  let n=0;for(let i=0;i<2000&&n<220;i++){const x=Math.random()*440-100,z=Math.random()*440-200;if(samples.every(p=>Math.hypot(p.x-x,p.z-z)>18))trees.setMatrixAt(n++,m.makeTranslation(x,5,z))}
  trees.count=n;s.add(trees);
  return {s,curve,samples};
}
socket.on('start',({track,delay,grid})=>{
  const t=tracks[track],w=world(t),d=w.curve.getTangentAt(0),a=Math.atan2(d.x,d.z),cars=new Map();let self;
  grid.forEach(p=>{const back=6+Math.floor(p.slot/2)*7,side=p.slot%2?3.2:-3.2;
    const c={x:t.pts[0][0]-d.x*back-d.z*side,z:t.pts[0][1]-d.z*back+d.x*side,a,mesh:model(p.vehicle,p.color),name:p.name};
    c.tx=c.x;c.tz=c.z;c.ta=a;c.mesh.position.set(c.x,0,c.z);c.mesh.rotation.y=a;w.s.add(c.mesh);
    if(p.id===socket.id)self=Object.assign(c,{spec:SPEC[p.vehicle],v:0,dir:a});else cars.set(p.id,c)});
  race={...w,t,cars,self,go:performance.now()+delay,lap:0,sent:0};
  showMenu(false);$('lap').textContent=`Volta 1/${t.laps}`;
});
socket.on('pos',([id,x,z,a])=>{const c=race?.cars.get(id);if(c){c.tx=x;c.tz=z;c.ta=a}});
socket.on('gone',id=>{const c=race?.cars.get(id);if(c){race.s.remove(c.mesh);race.cars.delete(id)}});
socket.on('lap',({lap})=>{if(!race)return;race.lap=lap;const n=race.t.laps;$('lap').textContent=lap>=n?'Chegou!':`Volta ${lap+1}/${n}`});

const keys={},K={ArrowUp:'g',KeyW:'g',ArrowDown:'b',KeyS:'b',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
const press=(e,v)=>{if(K[e.code]&&race){keys[K[e.code]]=v;e.preventDefault()}};
addEventListener('keydown',e=>press(e,1));addEventListener('keyup',e=>press(e,0));
addEventListener('blur',()=>{for(const k in keys)keys[k]=0});
document.querySelectorAll('[data-k]').forEach(b=>{const set=v=>e=>{e.preventDefault();keys[b.dataset.k]=v};
  b.onpointerdown=set(1);b.onpointerup=b.onpointercancel=b.onlostpointercapture=set(0);b.oncontextmenu=e=>e.preventDefault()});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
let last=performance.now();
renderer.setAnimationLoop(now=>{
  const dt=Math.min((now-last)/1000,.05);last=now;if(!race)return renderer.clear();
  const {self:c,spec=c.spec,cars,t}=race,live=now>=race.go&&race.lap<t.laps;
  $('big').textContent=now<race.go?Math.ceil((race.go-now)/1000):now<race.go+900?'Já!':'';
  const off=race.samples.every(p=>Math.hypot(p.x-c.x,p.z-c.z)>8.4),max=spec.max*(off?spec.off:1);
  if(live&&keys.g)c.v+=spec.acc*dt*(1-Math.max(0,c.v)/spec.max);
  if(live&&keys.b)c.v-=40*dt;
  c.v-=c.v*(live&&keys.g?.05:.5)*dt;
  if(c.v>max)c.v-=(c.v-max)*3*dt;
  c.v=Math.max(c.v,-12);
  const steer=(keys.l?1:0)-(keys.r?1:0);
  c.a+=steer*spec.turn*dt*Math.max(-1,Math.min(1,c.v/15))*(1-.35*Math.min(1,Math.abs(c.v)/spec.max));
  c.dir+=wrap(c.a-c.dir)*Math.min(1,spec.grip*dt);
  c.x+=Math.sin(c.dir)*c.v*dt;c.z+=Math.cos(c.dir)*c.v*dt;
  for(const o of cars.values()){
    const k=Math.min(1,dt*10);o.x+=(o.tx-o.x)*k;o.z+=(o.tz-o.z)*k;o.a+=wrap(o.ta-o.a)*k;
    o.mesh.position.set(o.x,0,o.z);o.mesh.rotation.y=o.a;
    const dx=c.x-o.x,dz=c.z-o.z,q=Math.hypot(dx,dz);
    if(q<2.8&&q>.01&&now>race.go){c.x+=dx/q*(2.8-q);c.z+=dz/q*(2.8-q);c.v*=.98}
  }
  c.mesh.position.set(c.x,0,c.z);c.mesh.rotation.set(0,c.a,spec===SPEC.moto?-steer*.4*Math.min(1,c.v/30):0,'YXZ');
  cam.position.lerp(new THREE.Vector3(c.x-Math.sin(c.a)*11,5.5,c.z-Math.cos(c.a)*11),Math.min(1,dt*7));
  cam.lookAt(c.x+Math.sin(c.a)*6,1.5,c.z+Math.cos(c.a)*6);
  $('speed').textContent=Math.round(Math.abs(c.v)*3.6)+' km/h';
  $('pos').textContent=off?'Fora da pista':'';
  if(now-race.sent>50){race.sent=now;socket.volatile.emit('pos',[+c.x.toFixed(2),+c.z.toFixed(2),+c.a.toFixed(3)])}
  renderer.render(race.s,cam);
});
