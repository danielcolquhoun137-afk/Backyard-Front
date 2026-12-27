const TYPES={ant:{cost:50,hp:90,sp:70,rg:130,dm:9,cd:.8,r:10},hopper:{cost:70,hp:80,sp:140,rg:100,dm:8,cd:.6,r:11},
snail:{cost:100,hp:300,sp:30,rg:180,dm:9,cd:.25,r:15},bomber:{cost:130,hp:100,sp:45,rg:330,dm:45,cd:3,r:13,splash:60},
tank:{cost:220,hp:650,sp:50,rg:200,dm:55,cd:1.6,r:22}};
const W=2400,H=1600,NEST=[[150,800],[2250,800]];
const ROCKS=[[600,450,60],[600,1150,60],[1000,800,75],[1400,800,75],[1800,450,60],[1800,1150,60],[1200,500,45],[1200,1100,45]];
const dist=(ax,ay,bx,by)=>Math.hypot(ax-bx,ay-by);
function create(bots){return{t:0,id:1,units:[],shots:[],over:null,nest:[4000,4000],
  points:[[1200,220],[800,800],[1200,800],[1600,800],[1200,1380]].map(([x,y])=>({x,y,v:0,o:-1})),
  players:bots.map((bot,i)=>({bot,team:i%2,res:200,think:0}))}}
function buy(g,i,k){const p=g.players[i],T=TYPES[k];
  if(!Object.hasOwn(TYPES,k)||p.res<T.cost||g.units.filter(u=>u.o===i).length>=12)return;
  p.res-=T.cost;const [x,y]=NEST[p.team],ly=y+(Math.floor(i/2)-1)*120+Math.random()*40;
  g.units.push({id:g.id++,k,o:i,team:p.team,x:x+(p.team?-90:90),y:ly,tx:x+(p.team?-200:200),ty:ly,hp:T.hp,wait:0,run:false,still:0})}
function order(g,i,ids,x,y,run){if(!Number.isFinite(x)||!Number.isFinite(y)||!Array.isArray(ids))return;
  g.units.filter(u=>u.o===i&&ids.includes(u.id)).forEach((u,n)=>{const a=n*2.4,d=14*Math.sqrt(n);
    u.tx=Math.max(20,Math.min(W-20,x+Math.cos(a)*d));u.ty=Math.max(20,Math.min(H-20,y+Math.sin(a)*d));u.run=!!run})}
function damage(u,d,from){const T=TYPES[u.k];
  if(ROCKS.some(([x,y,r])=>dist(u.x,u.y,x,y)<r+35))d*=.6;
  if(u.k==='snail'&&u.still>1)d*=.7;
  if(u.k==='tank'&&(from==='ant'||from==='hopper'))d*=.5;
  if(u.k==='snail'&&from==='bomber')d*=2;
  u.hp-=d}
function bot(g,i){const p=g.players[i],mine=g.units.filter(u=>u.o===i);
  const keys=Object.keys(TYPES);p.want=p.want||keys[Math.random()*5|0];
  if(p.res>=TYPES[p.want].cost){buy(g,i,p.want);p.want=null}
  for(const u of mine){if(dist(u.x,u.y,u.tx,u.ty)>30&&Math.random()>.03)continue;
    const open=g.points.filter(q=>q.o!==p.team),goal=mine.length>7||!open.length?{x:NEST[1-p.team][0],y:800}:open[(u.id+i)%open.length];
    order(g,i,[u.id],goal.x,goal.y,false)}}
function step(g,dt){if(g.over!==null)return;g.t+=dt;g.shots=[];
  g.players.forEach((p,i)=>{p.res+=dt*(5+2*g.points.filter(q=>q.o===p.team).length);if(p.bot&&(p.think-=dt)<0){p.think=2;bot(g,i)}});
  for(const u of g.units){const T=TYPES[u.k];u.wait-=dt;
    let foe=null,best=T.rg;for(const e of g.units)if(e.team!==u.team&&e.hp>0){const d=dist(u.x,u.y,e.x,e.y);if(d<best){best=d;foe=e}}
    const [nx,ny]=NEST[1-u.team],siege=!foe&&dist(u.x,u.y,nx,ny)<T.rg+70;
    if((foe||siege)&&u.wait<=0&&!u.run){u.wait=T.cd;const x=foe?foe.x:nx,y=foe?foe.y:ny;g.shots.push([u.x|0,u.y|0,x|0,y|0,T.splash||0]);
      if(!foe)g.nest[1-u.team]-=T.dm;else if(T.splash){for(const e of g.units)if(e.team!==u.team&&dist(e.x,e.y,x,y)<T.splash)damage(e,T.dm,u.k)}else damage(foe,T.dm,u.k)}
    const d=dist(u.x,u.y,u.tx,u.ty);
    if(d>5&&(u.run||!(foe||siege))){const s=Math.min(d,T.sp*dt);u.x+=(u.tx-u.x)/d*s;u.y+=(u.ty-u.y)/d*s;u.still=0}else u.still+=dt;
    for(const [x,y,r] of ROCKS){const q=dist(u.x,u.y,x,y),m=r+T.r;if(q<m){const a=Math.atan2(u.y-y,u.x-x),turn=Math.sin(Math.atan2(u.ty-y,u.tx-x)-a)>=0?1:-1,na=a+turn*T.sp*dt/m;u.x=x+Math.cos(na)*m;u.y=y+Math.sin(na)*m}}
    const home=NEST[u.team];if(dist(u.x,u.y,home[0],home[1])<220)u.hp=Math.min(T.hp,u.hp+15*dt)}
  g.units=g.units.filter(u=>u.hp>0);
  for(const team of [0,1]){const [x,y]=NEST[team],e=g.units.find(u=>u.team!==team&&dist(u.x,u.y,x,y)<260);
    if(e){damage(e,60*dt,'nest')}}
  for(const q of g.points){const n=[0,1].map(t=>g.units.filter(u=>u.team===t&&dist(u.x,u.y,q.x,q.y)<90).length);
    if(!!n[0]!==!!n[1]){q.v=Math.max(-100,Math.min(100,q.v+(n[0]?1:-1)*25*dt));if(Math.abs(q.v)===100)q.o=q.v>0?0:1;else if(q.v*(q.o?-1:1)<=0)q.o=-1}}
  if(g.nest[0]<=0||g.nest[1]<=0||g.t>1200)g.over=g.nest[0]>g.nest[1]?0:1}
module.exports={TYPES,W,H,NEST,ROCKS,create,buy,order,step};
