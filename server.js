const http=require('http'),fs=require('fs'),G=require('./game');
const users=new Map();let queue=[],timer=null;
const URL_=process.env.UPSTASH_REDIS_REST_URL,TOKEN=process.env.UPSTASH_REDIS_REST_TOKEN;
let board=new Map(),ready=!URL_;
const db=c=>fetch(URL_,{method:'POST',headers:{Authorization:'Bearer '+TOKEN},body:JSON.stringify(c)}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()});
if(URL_)db(['GET','bf']).then(r=>{board=new Map(JSON.parse(r.result||'[]'));ready=true}).catch(e=>console.error('Leaderboard unavailable',e.message));
function record(name,won){const k=name.toLowerCase(),p=board.get(k)||{name,wins:0,losses:0};p[won?'wins':'losses']++;board.set(k,p);
  if(URL_&&ready)db(['SET','bf',JSON.stringify([...board])]).catch(e=>console.error(e.message))}
const tell=(u,d)=>u.res.write('data: '+JSON.stringify(d)+'\n\n');
function start(){clearTimeout(timer);timer=null;const humans=queue.splice(0,6);if(!humans.length)return;
  const seats=[...Array(6)].map((_,i)=>humans[i]||null),game=G.create(seats.map(u=>!u));
  const names=seats.map((u,i)=>u?u.name:'Bot '+(i+1)),room={game,seats,names};
  seats.forEach((u,i)=>{if(u){u.room=room;u.seat=i;tell(u,{start:{seat:i,names,W:G.W,H:G.H,nests:G.NEST,rocks:G.ROCKS,types:G.TYPES}})}});
  room.loop=setInterval(()=>{G.step(game,.1);
    const s={u:game.units.map(u=>[u.id,u.k,u.o,u.x|0,u.y|0,u.hp|0]),p:game.points.map(q=>[q.x,q.y,q.o,q.v|0]),n:game.nest,f:game.shots,t:game.t|0,over:game.over};
    seats.forEach((u,i)=>u&&u.room===room&&tell(u,{s,res:game.players[i].res|0}));
    if(game.over!==null||!seats.some(u=>u&&u.room===room)){clearInterval(room.loop);
      if(game.over!==null)seats.forEach((u,i)=>{if(u&&u.room===room){record(u.name,i%2===game.over);u.room=null}})}},100)}
function drop(u){if(users.get(u.id)!==u)return;users.delete(u.id);queue=queue.filter(q=>q!==u);
  if(u.room){u.room.game.players[u.seat].bot=true;record(u.name,false);u.room=null}}
http.createServer((req,res)=>{const url=new URL(req.url,'http://x'),q=url.searchParams;
  if(url.pathname==='/events'){const id=q.get('id');if(!id)return res.writeHead(400).end();if(users.has(id))drop(users.get(id));
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','X-Accel-Buffering':'no'});
    const u={id,res,name:(q.get('name')||'Player').slice(0,12)};users.set(id,u);queue.push(u);
    queue.forEach(x=>tell(x,{wait:queue.length}));
    if(q.get('now')||queue.length>=6)start();else if(!timer)timer=setTimeout(start,20000);
    req.on('close',()=>drop(u))}
  else if(url.pathname==='/send'&&req.method==='POST'){let body='';req.on('data',c=>{body+=c;if(body.length>4000)req.destroy()});
    req.on('end',()=>{try{const m=JSON.parse(body),u=users.get(m.id),room=u.room;
      if(m.buy)G.buy(room.game,u.seat,m.buy);
      if(m.ids)G.order(room.game,u.seat,m.ids,m.x,m.y,m.run);
      if(m.chat&&Date.now()-(u.last||0)>800){u.last=Date.now();room.seats.forEach(p=>p&&p.room===room&&tell(p,{chat:u.name+': '+String(m.chat).slice(0,120)}))}
      res.end()}catch(e){res.writeHead(400).end()}})}
  else if(url.pathname==='/top')res.end(JSON.stringify([...board.values()].sort((a,b)=>b.wins-a.wins).slice(0,10)));
  else if(url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});fs.createReadStream(__dirname+'/index.html').pipe(res)}
  else res.writeHead(404).end()}).listen(process.env.PORT||3000);
