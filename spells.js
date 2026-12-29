/* Serpent Survivor — optional arts. All clocks, aim and impacts run on simulation time. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
  else root.SerpentSpells=factory(root.Serpent);
})(typeof window==='undefined'?globalThis:window,function(Serpent){
'use strict';
const {W,H,clamp}=Serpent;
const TAU=Math.PI*2;
const list=[
  ['bolt','雷鳞连锁',4.6,'#83dafe','电弧从近敌起跳，依次击中至多 5 名不同敌人。','中毒的目标能将电弧传得更远。','末次跳跃引发范围雷爆。'],
  ['orbit','月牙轮刃',7.8,'#ffe08d','两柄月刃绕身旋转，持续 3.6 秒，切割沿途敌人。','对被尾击击退的敌人增伤 40%。','内圈长出一柄反向旋转的月刃。'],
  ['meteor','陨火天降',7.6,'#ff9d60','锁定密集敌群，短暂延迟后降下燃烧的陨石。','命中已中毒的敌人时增伤 45%。','陨石碎裂，再轰击周围三处。'],
  ['frost','寒晶迸射',5.3,'#a1f1ff','扇形射出 5 枚冰锥，各穿透两敌并减速 52%。','击中被诅咒的鸣菌可打断音波蓄力。','冰锥再次命中受寒的目标会碎裂溅射。'],
  ['gravity','虚渊引力',9.6,'#c3a2ff','引力井持续牵引周围的敌人，周期性造成伤害。','优先在敌群附近的毒池中形成。','引力井坍缩时额外造成伤害并施加诅咒。'],
  ['lotus','赤莲陷阱',7.2,'#ff98b8','布下 3 朵赤莲，敌人踩中时爆裂并散播蛇毒。','向陷阱推入受诅咒的敌人，可引发瘟疫爆炸。','每朵赤莲爆裂后留下持续 3 秒的毒池。'],
  ['archers','影卫齐射',9.2,'#84f4bb','两名影卫随行，各射出 5 轮追猎之箭。','优先瞄准受诅咒的敌人，对其增伤 35%。','每支箭可连续穿透 3 名敌人。'],
  ['gale','狂沙龙卷',8.2,'#68f4d1','向敌群掷出龙卷，卷动沿途的菌怪并反复切割。','龙卷经过毒池后让卷入的敌人中毒。','龙卷抵达尽头后会追随你折返。'],
  ['siphon','血契汲取',9.8,'#ff8796','抽取近处至多 5 名敌人的生命，回流时最多治愈 9 点。','受诅咒敌人的伤害转化为治疗的比例更高。','回流震退近敌，每个命中目标返还 2 点能量。'],
  ['ward','圣鳞反击',12.4,'#ffedb1','张开持续 3 秒的护盾，抵挡一次伤害并震退近敌。','反击施加诅咒。未受击时到期释放较弱的冲击波。','一面护盾可连续抵挡并反击两次。'],
  ['lance','日耀光矛',5.7,'#ffca6b','沿敌人最密集的路线蓄力，发射贯穿整条路径的光矛。','对寒晶减速或时停中的敌人增伤 40%。','光矛从末端折返，再次造成 55% 伤害。'],
  ['stasis','时之禁域',11.8,'#acaeff','定住踏入禁域的敌人，暂停其蓄力，解封时造成伤害。','禁域内毒伤继续生效，中毒目标解封时额外受伤。','解封追加定身期间所受伤害的 35%，基础追加上限 90。']
].map(([id,name,base,color,desc,synergy,awaken])=>({id,name,base,color,desc,synergy,awaken:'任一专属强化达到 2 层，'+awaken}));
const byId=new Map(list.map(d=>[d.id,d]));
const pairs=[
  [['跃雷','跳跃目标 +1，传导距离 +25。'],['霆威','每次电击伤害 +8。']],
  [['月相','环绕月刃 +1。'],['长明','月刃持续时间 +0.7 秒。']],
  [['熔岩','陨石冲击半径 +20。'],['天崩','陨石撞击伤害 +22。']],
  [['冰棱','冰锥数量 +2。'],['深寒','冰锥伤害 +6，减速时间 +0.4 秒。']],
  [['星潮','牵引半径 +24。'],['深井','引力井持续时间 +0.55 秒。']],
  [['叠瓣','赤莲陷阱 +1。'],['红莲','爆裂伤害 +16，半径 +12。']],
  [['影阵','随行影卫 +1。',2],['破甲','影箭伤害 +5。']],
  [['风眼','龙卷半径 +16。'],['砂砾','每次切割伤害 +4。']],
  [['血网','汲取目标 +2，半径 +30。'],['沸血','汲取伤害 +7，治疗上限 +2。']],
  [['鳞壁','护盾持续时间 +0.6 秒。'],['金鸣','反击伤害 +20，半径 +18。']],
  [['辉光','矛身宽度 +18，射程 +40。'],['灼日','光矛伤害 +16。']],
  [['星盘','禁域半径 +35。'],['凝时','定身时间 +0.4 秒。']]
];
const upgrades=list.flatMap((spell,i)=>pairs[i].map(([name,description,max=3],j)=>{
  const id=spell.id+(j?'B':'A');
  return {id,name,icon:spell.id,description,max,apply(g){
    const ranks=g.spells?.ranks;
    if(ranks&&g.spells.ids.includes(spell.id))ranks[id]=Math.min(max,(ranks[id]||0)+1);
  }};
}));
const rank=(g,key)=>Math.max(g.spells?.ranks?.[key]||0,g.build?.[key]||0);
const awakened=(g,id)=>byId.has(id)&&(rank(g,id+'A')>=2||rank(g,id+'B')>=2);
function create(g,ids=[]){
  const chosen=[...new Set(ids)].filter(id=>byId.has(id)).slice(0,3);
  // Reconfiguration in the selection screen must never duplicate a skill.
  g.skills=g.skills.filter(s=>!byId.has(s.id));
  const stats={};
  chosen.forEach((id,index)=>{
    const {name,base}=byId.get(id);
    g.skills.push({id,name,key:String(index+3),base,cd:.45+index*.35,icon:id,auto:true});
    g.stats[id]=0;
    stats[id]={casts:0,hits:0,damage:0,healed:0,blocks:0};
  });
  return {ids:chosen,ranks:{},actors:[],fx:[],stats};
}
const sq=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const inside=(a,b,r)=>sq(a,b)<=(r+b.r)**2;
const pos=a=>({x:a.x,y:a.y});
const polar=(p,a,r)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r});
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const sound=(g,kind)=>g.emit('sound',{kind});
const shake=(g,amount)=>g.emit('shake',{amount});
function effect(g,type,p,life,params={}){
  const a=g.spells.fx;
  if(a.length>=88)a.shift();
  a.push({type,x:p.x,y:p.y,age:0,life,...params});
}
function hit(g,e,power,id){
  if(!e||e.hp<=0)return 0;
  const amount=g.damage(e,power*g.p.power,id),entry=g.spells.stats[id];
  entry.hits++;entry.damage+=amount;
  return amount;
}
function venom(g,e,seconds){
  if(e.hp<=0)return;
  e.poison=Math.max(e.poison,seconds);
  e.stacks=Math.max(1,e.stacks);
}
function repel(e,o,amount){
  const a=angle(o,e),force=amount*(e.type==='elite'?.55:1);
  e.vx+=Math.cos(a)*force;e.vy+=Math.sin(a)*force;
}
function nearby(g,o,range){
  return g.enemies.filter(e=>e.hp>0&&inside(o,e,range)).sort((a,b)=>sq(o,a)-sq(o,b));
}
// Limit expensive cluster scoring to a local sample. Selection never consumes the spawn RNG.
function cluster(g,target,radius){
  const sample=nearby(g,g.p,625).slice(0,44);
  let best=target,score=-Infinity;
  for(let i=0;i<Math.min(sample.length,23);i++){
    const e=sample[i];
    let value=-sq(e,g.p)/880000+(e.type==='elite'?.45:0);
    for(const other of sample)if(sq(e,other)<radius*radius)value++;
    if(value>score){best=e;score=value;}
  }
  return best;
}
function lineDistanceSq(e,from,to){
  const dx=to.x-from.x,dy=to.y-from.y,len=dx*dx+dy*dy;
  const k=len?Math.min(1,Math.max(0,((e.x-from.x)*dx+(e.y-from.y)*dy)/len)):0;
  return (e.x-from.x-k*dx)**2+(e.y-from.y-k*dy)**2;
}
function lane(g,target,length,r){
  const sample=nearby(g,g.p,length).slice(0,66);
  let best=angle(g.p,target),top=0;
  for(const e of sample.slice(0,21)){
    const a=angle(g.p,e),end=polar(g.p,a,length);
    let score=0;
    for(const other of sample)if(lineDistanceSq(other,g.p,end)<=(r+other.r)**2)score+=other.type==='elite'?2:1;
    if(score>top){top=score;best=a;}
  }
  return best;
}
function arc(g,a,target){
  const end=pos(target),wasPoisoned=target.poison>0;
  const from=pos(a);
  a.hit.add(target.id);
  hit(g,target,a.damage,'bolt');
  effect(g,'arc',from,.46,{end,step:a.hit.size,awake:a.awake});
  a.x=end.x;a.y=end.y;
  a.next+=.078;
  a.reach=216+25*a.A+(wasPoisoned?118:0);
}
function finalBolt(g,a){
  if(a.awake){
    for(const e of g.enemies)if(e.hp>0&&inside(a,e,98))hit(g,e,a.damage*.68,'bolt');
    effect(g,'thunder',a,.5,{r:98});
  }
  a.dead=true;
}
function bolt(g,a){
  if(a.age<a.next)return;
  if(a.hit.size>=5+a.A)return finalBolt(g,a);
  let min=Infinity,target;
  for(const e of g.enemies){
    if(e.hp<=0||a.hit.has(e.id))continue;
    const d=sq(e,a);
    if(d<min&&d<=a.reach*a.reach){target=e;min=d;}
  }
  if(target)arc(g,a,target);else finalBolt(g,a);
}
function blades(g,a){
  const v=a.blades,total=2+a.A;
  const phase=3.56*a.age+a.angle;
  for(let i=0;i<total+(a.awake?1:0);i++){
    const inner=i===total,r=inner?84:154,theta=inner?-phase*1.38:phase+i*TAU/total;
    const next=polar(g.p,theta,r),prev=v[i]||next;
    const blade={...next,theta,r,inner};
    v[i]=blade;
    for(const e of g.enemies){
      if(e.hp<=0||Math.abs(next.x-e.x)>e.r+77||Math.abs(next.y-e.y)>e.r+77)continue;
      // A mirror gate relocates the whole orbit. The blades never cut across the map.
      const from=sq(prev,next)>95*95?next:prev;
      if((a.struck.get(e.id)||0)>a.age||lineDistanceSq(e,from,next)>(e.r+25)**2)continue;
      a.struck.set(e.id,a.age+.33);
      hit(g,e,18*(e.pushed>0?1.4:1),'orbit');
      effect(g,'nick',e,.22,{theta});
    }
  }
}
function impact(g,a,p,r,multiplier){
  for(const e of g.enemies)if(e.hp>0&&inside(p,e,r))hit(g,e,(74+a.B*22)*multiplier*(e.poison>0?1.45:1),'meteor');
  effect(g,'impact',p,.61,{r,small:multiplier<1});
}
function meteor(g,a){
  if(!a.impacted&&a.age>=a.delay){
    a.impacted=true;
    impact(g,a,a,a.r,1);
    sound(g,'blast');shake(g,5);
    if(!a.awake)a.dead=true;
  }
  if(a.awake&&a.age>=a.delay+.37){
    for(const p of a.fragments)impact(g,a,p,a.r*.54,.48);
    shake(g,2);a.dead=true;
  }
}
function shards(g,a,e){
  const repeat=e.chillUntil>g.time;
  e.chillUntil=Math.max(e.chillUntil||0,g.time+2+.4*a.B);
  if(e.curse>0&&e.attack){
    e.attack=null;e.shootCd=Math.max(e.shootCd,1.8);
  }
  hit(g,e,17+6*a.B,'frost');
  effect(g,'crack',e,.34,{r:36});
  if(!repeat||!a.awake||a.broken.has(e.id))return;
  a.broken.add(e.id);
  for(const other of g.enemies)if(other.hp>0&&inside(e,other,83))hit(g,other,12+3*a.B,'frost');
  effect(g,'shatter',e,.45,{r:83});
}
function projectile(origin,theta,range,speed,remaining){
  return {...pos(origin),theta,dx:Math.cos(theta),dy:Math.sin(theta),range,speed,remaining,hit:new Set()};
}
function fly(g,a,dt){
  const ice=a.id==='frost',radius=ice?12:7;
  let n=0;
  for(const b of a.shots){
    const from=pos(b),travel=Math.min(b.range,dt*b.speed);
    b.range-=travel;b.x+=b.dx*travel;b.y+=b.dy*travel;
    const collisions=[];
    for(const e of g.enemies){
      const w=e.r+radius;
      if(e.hp<=0||Math.abs(e.x-b.x)>w+travel||Math.abs(e.y-b.y)>w+travel||b.hit.has(e.id))continue;
      if(lineDistanceSq(e,from,b)<=w*w)collisions.push(e);
    }
    if(collisions.length>1)collisions.sort((l,r)=>sq(l,from)-sq(r,from));
    for(const e of collisions){
      if(e.hp<=0)continue;
      b.hit.add(e.id);
      if(ice)shards(g,a,e);
      else {
        hit(g,e,(14+5*a.B)*(e.curse>0?1.35:1),'archers');
        effect(g,'feather',e,.24,{theta:b.theta});
      }
      if(--b.remaining===0)break;
    }
    if(b.range>0&&b.remaining>0)a.shots[n++]=b;
  }
  a.shots.length=n;
}
function gravity(g,a,dt){
  const pulse=a.age>=a.next;
  if(pulse)a.next+=.55;
  const crush=a.awake&&a.age>=a.life;
  for(const e of g.enemies)if(e.hp>0&&inside(a,e,a.r)){
    const d=Math.sqrt(sq(a,e));
    if(d>1&&!(e.stopUntil>g.time)){
      const k=Math.min(1,dt*(e.type==='elite'?74:182)/d);
      e.x+=(a.x-e.x)*k;e.y+=(a.y-e.y)*k;
    }
    if(pulse)hit(g,e,8,'gravity');
    if(crush&&e.hp>0){
      hit(g,e,34,'gravity');
      e.curse=Math.max(e.curse,1.6);
    }
  }
  if(crush){effect(g,'collapse',a,.55,{r:a.r});shake(g,3);}
}
function lotus(g,a){
  if(a.age<.4)return;
  let count=0;
  for(const trap of a.traps){
    if(!g.enemies.some(e=>e.hp>0&&inside(trap,e,46))){a.traps[count++]=trap;continue;}
    const r=98+a.B*12;
    for(const e of g.enemies)if(e.hp>0&&inside(trap,e,r)){
      hit(g,e,47+16*a.B,'lotus');venom(g,e,2.2);
    }
    if(a.awake)g.pools.push({...trap,life:3,total:3,r:r*.74,seed:angle(g.p,trap)});
    effect(g,'bloom',trap,.63,{r});sound(g,'blast');
  }
  a.traps.length=count;
  if(!count)a.dead=true;
}
function archers(g,a,dt){
  const fire=a.shotsLeft>0&&a.age>=a.next;
  let targets;
  if(fire){
    targets=nearby(g,g.p,654).sort((l,r)=>Number(r.curse>0)-Number(l.curse>0));
    if(targets.length){a.next+=.77;a.shotsLeft--;}
    else a.next+=.12;
  }
  for(let i=0;i<a.guards.length;i++){
    const archer=a.guards[i],theta=a.angle+Math.PI*.5+i*TAU/a.guards.length+a.age*.27;
    Object.assign(archer,polar(g.p,theta,96));
    if(fire&&targets.length){
      archer.theta=angle(archer,targets[i%targets.length]);
      archer.shotAt=a.age;
      a.shots.push(projectile(archer,archer.theta,760,868,a.awake?3:1));
    }
  }
  fly(g,a,dt);
  if(!a.shotsLeft&&!a.shots.length&&a.age>=3.55)a.dead=true;
}
function gale(g,a,dt){
  const remaining=a.life-a.age;
  if(a.age<=a.forward){
    a.x=a.origin.x+a.dx*a.age*356;
    a.y=a.origin.y+a.dy*a.age*356;
  }else if(a.awake){
    const k=Math.min(1,dt/Math.max(remaining+dt,dt));
    a.x+=(g.p.x-a.x)*k;a.y+=(g.p.y-a.y)*k;
  }
  if(!a.poisoned&&g.pools.some(q=>sq(a,q)<=(a.r+q.r)**2))a.poisoned=true;
  const pulse=a.age>=a.next;
  if(pulse)a.next+=.29;
  for(const e of g.enemies){
    if(e.hp<=0||!inside(a,e,a.r))continue;
    if(a.poisoned)venom(g,e,1.5);
    if(pulse)hit(g,e,13+4*a.B,'gale');
    if(e.stopUntil>g.time)continue;
    const d=Math.sqrt(sq(a,e));
    if(d<1)continue;
    const x=(e.x-a.x)/d,y=(e.y-a.y)/d;
    const speed=e.type==='elite'?44:140;
    e.vx+=(-y-x*.24)*speed*dt*7;
    e.vy+=(x-y*.24)*speed*dt*7;
  }
}
function drain(g,a){
  const targets=nearby(g,g.p,a.r).slice(0,5+2*a.A);
  a.tethers=[];
  let heal=0;
  for(const e of targets){
    const amount=hit(g,e,24+7*a.B,'siphon');
    a.tethers.push({...pos(e),angle:angle(g.p,e)});
    heal+=amount*(e.curse>0?.12:.07);
  }
  a.heal=Math.min(9+2*a.B,Math.round(heal));
}
function siphon(g,a){
  if(a.age<.54)return;
  const p=g.p,restored=Math.min(p.maxHp-p.hp,a.heal);
  if(restored>0){
    p.hp+=restored;g.spells.stats.siphon.healed+=restored;
    g.emit('number',{x:p.x,y:p.y-96,value:'+'+Math.ceil(restored),kind:'heal'});
  }
  if(a.awake){
    for(const e of g.enemies)if(e.hp>0&&inside(p,e,190))repel(e,p,360);
    p.energy=Math.min(100,p.energy+a.tethers.length*2);
  }
  effect(g,'heart',p,.48,{r:a.awake?190:90});
  a.dead=true;
}
function counter(g,a,partial){
  const r=192+18*a.B;
  for(const e of g.enemies)if(e.hp>0&&inside(g.p,e,r)){
    hit(g,e,(70+20*a.B)*(partial?.45:1),'ward');
    if(e.hp<=0)continue;
    repel(e,g.p,partial?230:460);
    e.curse=Math.max(e.curse,1.7);
  }
  effect(g,'counter',g.p,.52,{r,partial});
  if(!partial){shake(g,4);sound(g,'sonic');}
}
function block(g,amount){
  if(!g.spells||g.state!=='playing'||g.p.invuln>0||!(amount>0))return false;
  const a=g.spells.actors.find(v=>v.id==='ward'&&v.charges>0&&!v.dead&&v.age<v.life);
  if(!a)return false;
  g.p.invuln=.58;
  g.spells.stats.ward.blocks++;
  counter(g,a,false);
  a.used=true;
  if(!--a.charges)a.dead=true;
  return true;
}
function lance(g,a){
  if(a.age<a.next)return;
  const end=polar(a,a.angle,a.length);
  for(const e of g.enemies){
    if(e.hp<=0||lineDistanceSq(e,a,end)>(e.r+a.r)**2)continue;
    const brittle=e.chillUntil>g.time||e.stopUntil>g.time;
    hit(g,e,(48+16*a.B)*(a.returning?.55:1)*(brittle?1.4:1),'lance');
  }
  effect(g,'ray',a.returning?end:a,.45,{theta:a.angle+(a.returning?Math.PI:0),r:a.r,length:a.length});
  shake(g,2);
  if(a.awake&&!a.returning){a.returning=true;a.next+=.44;}
  else a.dead=true;
}
function stasis(g,a){
  for(const e of g.enemies){
    if(e.hp<=0)continue;
    if(!a.caught.has(e.id)){
      if(a.age>=a.life||!inside(a,e,a.r))continue;
      a.caught.set(e.id,e.hp);
    }
    if(a.age<a.life){
      e.stopUntil=Math.max(e.stopUntil||0,a.endsAt);
    }else{
      const echo=a.awake?Math.min(90,Math.max(0,a.caught.get(e.id)-e.hp)*.35):0;
      hit(g,e,(e.poison>0?42:24)+echo/g.p.power,'stasis');
    }
  }
  if(a.age>=a.life){
    effect(g,'unseal',a,.58,{r:a.r});
    shake(g,3);
  }
}
const ranges={bolt:575,orbit:310,meteor:625,frost:465,gravity:610,lotus:380,archers:654,
  gale:515,siphon:282,ward:254,lance:723,stasis:308};
function cast(g,id){
  const s=g.spells;
  if(g.state!=='playing'||!s||!s.ids.includes(id))return false;
  const slot=g.skills.find(skill=>skill.id===id);
  if(!slot||slot.cd>0)return false;
  const A=rank(g,id+'A'),B=rank(g,id+'B'),awake=awakened(g,id),p=g.p;
  const range=ranges[id]+A*({siphon:30,stasis:35,lance:40}[id]||0);
  const target=g.nearest(p.x,p.y,range);
  if(!target&&!(id==='ward'&&g.enemies.some(e=>e.hp>0&&e.attack&&sq(e,p)<665**2)))return false;
  // Long-lived skills may outlast a heavily reduced cooldown. Do not stack
  // copies of the same ward, orbit or time field on top of one another.
  if(['ward','orbit','stasis','archers','gravity'].includes(id)&&s.actors.some(a=>a.id===id&&!a.dead))return false;
  const theta=target?angle(p,target):p.angle;
  const a={id,age:0,life:1,next:0,x:p.x,y:p.y,angle:theta,A,B,awake};
  switch(id){
    case 'bolt':
      a.hit=new Set();a.damage=29+8*B;
      arc(g,a,target);
      break;
    case 'orbit':
      a.life=3.6+.7*B;a.blades=[];a.struck=new Map();
      blades(g,a);
      break;
    case 'meteor':{
      const t=cluster(g,target,119+20*A),d=Math.sqrt(sq(t,p));
      const lead=t.attack?0:Math.min(41,d*.3,t.speed*.52);
      Object.assign(a,polar(t,angle(t,p),lead));
      a.delay=.68;a.life=1.18;a.r=119+20*A;
      if(awake)a.fragments=[0,1,2].map(i=>polar(a,theta+i*TAU/3,a.r*1.1));
      break;
    }
    case 'frost':{
      a.shots=[];a.broken=new Set();
      for(let i=-2-A;i<=2+A;i++)a.shots.push(projectile(p,theta+i*.22,531,720,2));
      break;
    }
    case 'gravity':{
      let center=cluster(g,target,145);
      a.life=2.5+.55*B;a.r=173+24*A;
      let best=Infinity;
      for(const q of g.pools){
        if(q.life<.25)continue;
        const n=sq(q,center);
        if(n<best&&n<=(a.r*.84)**2){best=n;a.x=q.x;a.y=q.y;}
      }
      if(best===Infinity)Object.assign(a,pos(center));
      break;
    }
    case 'lotus':{
      a.life=7;a.traps=[];
      const targets=nearby(g,p,385);
      for(let i=0;i<3+A;i++){
        const e=targets[i],d=e?Math.sqrt(sq(e,p)):154;
        const direction=e?angle(p,e):theta+i*TAU/(3+A);
        let trap,clearance=-1;
        // At a wall prefer an open angle over multiple flowers on the same tile.
        for(let step=0;step<12;step++){
          const q=polar(p,direction+step*2.4,step?(step%2?155:222):clamp(d-37,14,212));
          const gap=Math.min(Infinity,...a.traps.map(other=>sq(q,other)));
          if(q.x<73||q.y<73||q.x>W-73||q.y>H-73)continue;
          if(gap>clearance){trap=q;clearance=gap;}
          if(gap>82**2)break;
        }
        if(!trap){
          trap=polar(p,direction,98);trap.x=clamp(trap.x,73,W-73);trap.y=clamp(trap.y,73,H-73);
        }
        a.traps.push(trap);
      }
      break;
    }
    case 'archers':
      a.life=5.3;a.shots=[];a.shotsLeft=5;
      a.guards=Array.from({length:2+A},()=>({...pos(p),theta,shotAt:-10}));
      break;
    case 'gale':
      a.r=101+16*A;a.forward=1.63;a.life=a.forward*(awake?2:1);
      a.angle=lane(g,target,565,a.r*.78);a.origin=pos(p);
      a.dx=Math.cos(a.angle);a.dy=Math.sin(a.angle);
      break;
    case 'siphon':
      a.r=range;drain(g,a);
      break;
    case 'ward':
      a.life=3+.6*A;a.charges=awake?2:1;
      break;
    case 'lance':
      a.length=range;a.r=33+A*9;a.next=.32;
      a.angle=lane(g,target,a.length,a.r);
      break;
    case 'stasis':
      a.r=range;a.life=1.85+B*.4;a.caught=new Map();a.endsAt=g.time+a.life;
      stasis(g,a);
      break;
    default:return false;
  }
  slot.cd=slot.base*p.haste;
  if(['ward','orbit','stasis','archers','gravity'].includes(id))slot.cd=Math.max(a.life,slot.cd);
  s.actors.push(a);s.stats[id].casts++;g.stats[id]++;
  sound(g,id);
  return true;
}
function update(g,dt){
  const s=g.spells;
  if(!s||g.state!=='playing'||!s.ids.length||!(dt>0))return;
  let i=0;
  for(const f of s.fx){
    f.age+=dt;
    if(f.age<f.life)s.fx[i++]=f;
  }
  s.fx.length=i;
  i=0;
  for(const a of s.actors){
    if(a.dead)continue;
    a.age=a.id==='stasis'?a.life-(a.endsAt-g.time):a.age+dt;
    if(a.age>=a.life-1e-9)a.age=a.life;
    switch(a.id){
      case 'bolt':bolt(g,a);break;
      case 'orbit':blades(g,a);break;
      case 'meteor':meteor(g,a);break;
      case 'frost':fly(g,a,dt);if(!a.shots.length)a.dead=true;break;
      case 'gravity':gravity(g,a,dt);break;
      case 'lotus':lotus(g,a);break;
      case 'archers':archers(g,a,dt);break;
      case 'gale':gale(g,a,dt);break;
      case 'siphon':siphon(g,a);break;
      case 'ward':if(a.age>=a.life&&!a.used)counter(g,a,true);break;
      case 'lance':lance(g,a);break;
      case 'stasis':stasis(g,a);break;
    }
    if(!a.dead&&a.age<a.life)s.actors[i++]=a;
  }
  s.actors.length=i;
}
return {list,upgrades,create,cast,update,block,awakened};
});
