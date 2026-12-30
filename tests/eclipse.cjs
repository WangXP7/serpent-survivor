'use strict';
const assert=require('node:assert/strict');
const {Game,W,H}=require('../engine.js');
const {create,contains,update,hint}=require('../eclipse.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' != '+b);
const point=(z,u,v)=>({x:z.x+u*z.cos-v*z.sin,y:z.y+u*z.sin+v*z.cos});
function arrange(k=0,phase=0,px=W/2,py=H/2,round=0){
 const g=new Game(100);g.start({pace:'eclipse'});
 g.enemies=[];g.nextElite=600;g.spawnClock=100;g.breachClock=100;
 g.p.x=px;g.p.y=py;g.p.energy=10;
 g.skills.forEach(q=>q.auto=false);
 g.phase=phase;g.time=[11,184,366,544][phase];
 const s=g.ledger.eclipse;
 s.count=round*3+k;update(g);const z=s.active;
 assert.equal(z.kind,k);assert.equal(z.spent,false);assert(z.due-g.time>1.6);
 return {g,z,s};
}
for(const kind of [0,1,2])for(let phase=0;phase<4;phase++)for(let round=0;round<4;round++){
 const {g,z,s}=arrange(kind,phase,W/2,H/2,round);
 const bad=kind===1?point(z,z.haven+10,0):point(z,0,0);
 const safe=kind===0?point(z,z.width+4,z.width+4):kind===1?point(z,z.haven-4,0):point(z,z.width+4,0);
 assert(contains(z,bad));assert(!contains(z,safe));
 if(kind===0){
  const diag={x:z.x+180,y:z.y+180},straight={x:z.x+215,y:z.y};
  assert.equal(contains(z,diag),Boolean(z.angle));assert.equal(contains(z,straight),!z.angle);
  assert.equal(hint(z).includes('斜向穿出'),!z.angle);
 }
 if(kind===1){
   assert(contains(z,point(z,0,z.reach-1)));assert(!contains(z,point(z,z.reach+1,0)));
   assert(!contains(z,point(z,-z.haven+1,0)));assert(contains(z,point(z,0,z.haven+1)));
 }else{
   assert(!contains(z,point(z,0,z.reach+1)));assert(contains(z,point(z,z.width-1,z.reach-1)));
   if(kind===2){
     assert(contains(z,point(z,-z.gap-z.width+1,0)));
     assert(!contains(z,point(z,z.gap+z.width+1,0)));
   }
 }
 Object.assign(g.p,safe);
 const a=g.spawn('melee',bad),b=g.spawn('melee',safe),c=g.spawn('melee',bad);
 a.hp=b.hp=c.hp=a.maxHp=b.maxHp=c.maxHp=999;
 c.curse=1;
 const old=g.p.hp;
 g.time=z.due-.001;update(g);near(a.hp,999);assert(!z.spent);
 g.state='paused';g.time=z.due;update(g);assert(!z.spent);
 g.state='upgrade';update(g);assert(!z.spent);
 g.state='playing';update(g);assert(z.spent);
 assert.equal(s.escapes,1);assert.equal(s.caught,0);near(g.p.energy,19);
 assert(c.hp<a.hp&&a.hp<999&&b.hp===999);
 near((999-c.hp)/(999-a.hp),1.45*1.25);near(g.p.hp,old);
 near(g.ledger.bySource.eclipse.damage,999*2-a.hp-c.hp);
 const sum=g.stats.damage;
 Object.assign(g.p,bad);update(g);near(g.stats.damage,sum);near(g.p.hp,old);
 g.time+=.5;update(g);assert.equal(s.active,null);
}
console.log('PASS 3 种陷阵 × 4 幕 × 4 个方向，精确边界、倒计时、暂停、单次结算、增伤、能量和战报');
for(const kind of [0,1,2])for(const x of [90,W-90,W/2])for(const y of [90,H-90,H/2]){
 const {g,z}=arrange(kind,3,x,y);
 let safe=0;
 for(let d=0;d<48;d++){
  const a=d*Math.PI/24;
  for(let i=0;i<=255;i+=15){
   const p={x:Math.max(90,Math.min(W-90,x+Math.cos(a)*i)),y:Math.max(90,Math.min(H-90,y+Math.sin(a)*i))};
   if(!contains(z,p)){safe++;break;}
  }
 }
 assert(safe>0,'no escape '+x+' '+y+' '+kind);
 assert(g.p.speed*(z.due-z.start)>255);
}
console.log('PASS 中央、四墙及四角在最短蓄力下均可走出安全路线');
{
 const {g,z,s}=arrange(0);
 const a=g.spawn('melee',{x:z.x+111,y:z.y});a.hp=11;
 g.time=z.due;update(g);assert.equal(s.caught,1);assert.equal(g.stats.hits,1);near(g.p.hp,89);
 assert.equal(g.stats.kills,1);assert.equal(g.crystals.length,1);near(g.ledger.bySource.eclipse.damage,11);
 g.start({pace:'classic'});assert(!g.pressure);assert.equal(g.ledger.eclipse,undefined);
 g.start({pace:'eclipse'});assert.deepEqual(g.ledger.eclipse,create());
}
{
 const {g,z}=arrange(0,3);g.p.hp=1;g.time=599.99;g.events=[];g.update(.03);
 assert.equal(g.state,'dead');assert.deepEqual(g.events.filter(x=>x.type==='end'),[{type:'end',win:false}]);
}
console.log('PASS 真实伤害、击杀和掉落、力竭优先结算与重开清空');
