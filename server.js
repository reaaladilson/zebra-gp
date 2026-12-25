const express=require('express'),http=require('http'),fs=require('fs'),path=require('path');
const {Server}=require('socket.io');
const tracks=require('./tracks.json');
const app=express(),server=http.createServer(app),io=new Server(server,{maxHttpBufferSize:1e4});
app.get(['/','/index.html'],(q,s)=>s.sendFile(path.join(__dirname,'index.html')));
for(const f of ['game.js','tracks.json'])app.get('/'+f,(q,s)=>s.sendFile(path.join(__dirname,f)));
const FILE=process.env.RANK_FILE||path.join(__dirname,'ranking.json');
let rank={};try{rank=JSON.parse(fs.readFileSync(FILE))}catch{}
const rooms=new Map();
const top=()=>Object.values(rank).sort((a,b)=>b.w-a.w||a.l-b.l).slice(0,20).map(({name,w,l})=>({name,w,l}));
const list=()=>[...rooms.values()].filter(r=>r.state==='lobby'&&r.players.size<8).map(r=>({code:r.code,track:r.track,n:r.players.size}));
const view=r=>({code:r.code,track:r.track,host:r.host,state:r.state,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,vehicle:p.vehicle,color:p.color}))});
const sync=r=>{io.to(r.code).emit('room',view(r));io.emit('rooms',list())};

function finishRace(r){
  if(r.state!=='race')return;
  clearTimeout(r.limit);clearTimeout(r.grace);r.state='lobby';
  const all=[...r.racers.values()].sort((a,b)=>(a.time??1e12)-(b.time??1e12)||b.progress-a.progress);
  const winner=all.find(p=>!p.left);
  for(const p of all){const e=rank[p.key]||(rank[p.key]={w:0,l:0});e.name=p.name;p===winner?e.w++:e.l++}
  fs.writeFile(FILE,JSON.stringify(rank),()=>{});
  io.to(r.code).emit('results',all.map(p=>({name:p.name,time:p.time??null,left:!!p.left,win:p===winner})));
  io.emit('ranking',top());sync(r);
}
function leave(s){
  const r=rooms.get(s.data.room);if(!r)return;
  s.leave(r.code);s.data.room=null;r.players.delete(s.id);
  const racer=r.racers?.get(s.id);
  if(r.state==='race'&&racer){
    if(racer.time==null)racer.left=true;
    io.to(r.code).emit('gone',s.id);
    if([...r.racers.values()].filter(p=>!p.left).length<2||[...r.racers.values()].every(p=>p.left||p.time!=null))finishRace(r);
  }
  if(!r.players.size){clearTimeout(r.limit);clearTimeout(r.grace);rooms.delete(r.code);io.emit('rooms',list());return}
  if(r.host===s.id)r.host=r.players.keys().next().value;
  sync(r);
}
const clean=(v,n)=>String(v||'').replace(/[<>&"']/g,'').trim().slice(0,n);

io.on('connection',s=>{
  s.emit('rooms',list());s.emit('ranking',top());
  function enter(r,d){
    leave(s);
    const p={id:s.id,name:clean(d.name,14)||'Piloto',key:clean(d.key,40)||s.id,vehicle:d.vehicle==='moto'?'moto':'carro',color:/^#[0-9a-f]{6}$/i.test(d.color)?d.color:'#e63946'};
    rooms.set(r.code,r);r.players.set(s.id,p);s.join(r.code);s.data.room=r.code;sync(r);
  }
  s.on('create',d=>{
    d=d||{};let code;do code=Math.random().toString(36).slice(2,6).toUpperCase();while(code.length<4||rooms.has(code));
    enter({code,host:s.id,state:'lobby',players:new Map(),track:tracks[d.track]?Number(d.track):0},d);
  });
  s.on('join',d=>{
    const r=rooms.get(clean(d?.code,4).toUpperCase());
    if(!r)return s.emit('fail','Sala não encontrada. Confira o código.');
    if(r.state!=='lobby')return s.emit('fail','Corrida em andamento. Tente novamente quando terminar.');
    if(r.players.size>=8)return s.emit('fail','Sala cheia.');
    enter(r,d);
  });
  s.on('leave',()=>leave(s));
  s.on('start',()=>{
    const r=rooms.get(s.data.room);
    if(!r||r.host!==s.id||r.state!=='lobby')return;
    if(r.players.size<2)return s.emit('fail','São precisos pelo menos 2 jogadores.');
    r.state='race';r.t0=Date.now()+4000;
    r.racers=new Map([...r.players.values()].map((p,i)=>[p.id,{...p,slot:i,next:1,lap:0,progress:0}]));
    io.to(r.code).emit('start',{track:r.track,delay:4000,grid:[...r.racers.values()]});
    r.limit=setTimeout(()=>finishRace(r),360000);sync(r);
  });
  // O cliente envia a posição; o servidor valida checkpoints, voltas e chegada.
  s.on('pos',d=>{
    const r=rooms.get(s.data.room),p=r?.racers?.get(s.id);
    if(!p||r.state!=='race'||!Array.isArray(d)||!d.every(Number.isFinite))return;
    const [x,z,a]=d;s.volatile.to(r.code).emit('pos',[s.id,x,z,a]);
    if(Date.now()<r.t0||p.time!=null)return;
    const t=tracks[r.track],c=t.pts[p.next];
    if(Math.hypot(x-c[0],z-c[1])>18)return;
    p.progress++;
    if(p.next===0)p.lap++;
    p.next=(p.next+1)%t.pts.length;
    s.emit('lap',{lap:p.lap,next:p.next});
    if(p.lap>=t.laps){
      p.time=Date.now()-r.t0;
      if([...r.racers.values()].every(q=>q.left||q.time!=null))finishRace(r);
      else if(!r.grace||r.graceRace!==r.t0){r.graceRace=r.t0;r.grace=setTimeout(()=>finishRace(r),30000)}
    }
  });
  s.on('disconnect',()=>leave(s));
});
server.listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
