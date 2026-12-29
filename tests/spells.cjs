'use strict';
// End-to-end fixtures exercise Game.cast / update / hit / choose, not duplicate spell formulae.
const assert=require('node:assert/strict');
const {Game,W,H}=require('../engine.js'),S=require('../spells.js');
let passed=0;
const test=(title,fn)=>{fn();passed++;console.log('PASS',title);};
const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,'expected '+a+' ≈ '+b);
function arena(...ids){
  const g=new Game(393);
  g.start({spells:ids});
  g.enemies=[];g.events=[];g.spawnClock=99;
  g.p.nextXp=50000;
  for(const s of g.skills){s.auto=false;s.cd=0;}
  return g;
}
function mob(g,dx=126,dy=0,type='melee'){
  const e=g.spawn(type,{x:g.p.x+dx,y:g.p.y+dy});
  e.speed=0;e.hp=e.maxHp=3000;e.shootCd=8;
  return e;
}
function advance(g,seconds,input={},rate=60){
  for(let i=0;i<Math.round(seconds*rate);i++)g.update(1/rate,input);
}
function upgrade(g,id,n=1){
  const u=g.upgradePool.find(u=>u.id===id);assert(u,id+' not in current pool');
  for(let i=0;i<n;i++){
    g.choices=[u];g.state='upgrade';assert(g.choose(0));
  }
}
const actor=(g,id)=>g.spells.actors.find(a=>a.id===id);
const fx=(g,type)=>g.spells.fx.some(f=>f.type===type);
const ids=S.list.map(v=>v.id);
test('新增 12 种术式、24 条专属强化，各分支均可在第 2 层觉醒',()=>{
  assert.equal(new Set(ids).size,12);
  assert.equal(new Set(S.upgrades.map(u=>u.id)).size,24);
  for(const item of S.list){
    assert(item.desc&&item.synergy&&item.awaken&&item.color&&item.base>0);
    const local=S.upgrades.filter(u=>u.icon===item.id);
    assert.equal(local.length,2);
    for(const u of local){
      const g=arena(item.id);
      assert(u.description&&u.max>=2);
      upgrade(g,u.id);
      assert.equal(S.awakened(g,item.id),false);
      upgrade(g,u.id);
      assert.equal(S.awakened(g,item.id),true);
      assert.deepEqual(g.snapshot().spells.awakened,[item.id]);
      assert.equal(g.events.filter(e=>e.type==='sound'&&e.kind==='awaken').length,1);
      upgrade(g,local.find(other=>other.id!==u.id).id,2);
      assert.equal(g.events.filter(e=>e.type==='sound'&&e.kind==='awaken').length,1);
    }
  }
});
test('最多装配 3 项，剔除重复、非法和未装配的术式与强化，重开清空',()=>{
  const g=arena('ward','ward','fake','lance','bolt','orbit');
  assert.deepEqual(g.skills.map(s=>s.id),['tail','poison','curse','legion','ward','lance','bolt']);
  assert.deepEqual(g.skills.slice(4).map(s=>s.key),['3','4','5']);
  assert.equal(g.upgradePool.length,24);
  assert(!g.cast('orbit'));assert(!g.cast('unknown'));
  assert(!g.upgradePool.some(u=>u.icon==='orbit'));
  const original=g.spells.ids.slice();
  g.p.xp=g.p.nextXp;g.levelUp();assert.equal(g.choices.length,3);
  assert(g.choices.some(u=>original.includes(u.icon)));
  assert(g.choices.some(u=>!original.includes(u.icon)));
  assert(g.choose(0));mob(g);assert(g.cast('ward'));
  g.start({spells:['archers']});
  assert.deepEqual(g.spells.ids,['archers']);
  assert.deepEqual(g.spells.actors,[]);assert.deepEqual(g.build,{});
  assert.equal(g.skills.length,5);assert.equal(g.stats.ward,undefined);
  g.reset();assert.equal(g.spells,null);assert.equal(g.skills.length,4);
});
test('逐项实测手动与自动施放、无目标不耗冷却、暂停冻结、伤害和清理',()=>{
  for(const id of ids){
    const g=arena(id),slot=g.skills.at(-1);
    assert(!g.cast(id));assert.equal(slot.cd,0);
    const enemy=mob(g);
    advance(g,.3);assert.equal(g.stats[id],0);
    g.p.haste=.87;
    assert(g.cast(id),id);near(slot.cd,slot.base*.87);
    assert(!g.cast(id));assert.equal(g.stats[id],1);
    assert(g.events.some(e=>e.type==='sound'&&e.kind===id));
    g.state='paused';const snap=JSON.stringify(g.spells);
    advance(g,.25);assert.equal(JSON.stringify(g.spells),snap);
    g.state='playing';advance(g,8);
    assert(enemy.hp<enemy.maxHp,id+' did not damage its target');
    assert(g.spells.stats[id].damage>0);
    assert.equal(g.spells.actors.length,0,id);
    assert.equal(g.spells.fx.length,0,id);
    slot.cd=0;slot.auto=true;g.update(1/60);
    assert.equal(g.stats[id],2,id);
  }
});
test('雷鳞连锁只传不同目标，毒素延伸传导，觉醒后末段雷爆',()=>{
  const run=venom=>{
    const g=arena('bolt'),first=mob(g,108),far=mob(g,393);
    if(venom){first.poison=2;first.stacks=1;}
    assert(g.cast('bolt'));advance(g,.2);
    assert.equal(g.stats.bolt,1);return far;
  };
  near(run(false).hp,3000);near(run(true).hp,2971);
  const g=arena('bolt');
  for(let i=0;i<8;i++)mob(g,90+130*i);
  upgrade(g,'boltA',2);upgrade(g,'boltB');
  g.cast('bolt');advance(g,.61);
  assert(fx(g,'thunder'));assert.equal(g.spells.stats.bolt.hits,8);
  near(g.enemies[0].hp,2963);near(g.enemies[7].hp,3000);
});
test('月牙轮刃与尾击联动，内外双环区分命中，长期生效无瞬间重复计伤',()=>{
  const g=arena('orbit'),outer=mob(g,154),inner=mob(g,84),distant=mob(g,320);
  outer.pushed=2;upgrade(g,'orbitA',2);upgrade(g,'orbitB');
  g.cast('orbit');const ring=actor(g,'orbit');
  assert.equal(ring.blades.length,5);near(ring.life,4.3);
  advance(g,.05);near(3000-outer.hp,18*1.4);
  advance(g,1.7);assert(inner.hp<3000);near(distant.hp,3000);
});
test('跨越镜门时轮刃随身重定位，跳跃途中的目标不被误击',()=>{
  const g=arena('orbit');mob(g,154);
  const victim=mob(g,620,17);
  assert(g.cast('orbit'));g.p.x+=1100;
  g.update(1/60);near(victim.hp,3000);
  assert(actor(g,'orbit').blades.every(b=>Math.abs(b.x-g.p.x)<155));
});
test('陨石锁定后不追踪，命中毒敌增伤，碎岩在独立落点造成伤害',()=>{
  const g=arena('meteor'),e=mob(g,245);upgrade(g,'meteorA',2);upgrade(g,'meteorB');
  g.cast('meteor');const m=actor(g,'meteor');
  assert.equal(m.r,159);assert.equal(m.fragments.length,3);
  const point=m.fragments[0],victim=mob(g,point.x-g.p.x+33,point.y-g.p.y);
  e.y+=350;advance(g,.75);near(e.hp,3000);near(victim.hp,3000);
  advance(g,.36);near(3000-victim.hp,96*.48);
  const b=arena('meteor'),t=mob(b,180);t.poison=3;t.stacks=1;b.cast('meteor');advance(b,.7);
  near(b.spells.stats.meteor.damage,74*1.45);
});
test('寒晶穿透两敌、真实减速、打断诅咒鸣菌，重复受寒引发碎裂',()=>{
  const g=arena('frost'),e=mob(g,240,0,'ranged'),second=mob(g,350),third=mob(g,440);
  e.curse=3;e.attack={x:e.x,y:e.y,dx:-1,dy:0,t:0};
  second.chillUntil=2;
  upgrade(g,'frostA',2);upgrade(g,'frostB');g.cast('frost');
  assert.equal(actor(g,'frost').shots.length,9);
  advance(g,.7);
  assert(!e.attack&&e.shootCd>0);assert(e.chillUntil>2.5);
  near(3000-second.hp,23+15);assert(fx(g,'shatter'));
  // Shatter reaches the third target, but the original projectile stops at the second.
  near(3000-third.hp,15);
  const b=arena('frost'),m=mob(b,302);b.cast('frost');advance(b,.5);
  m.speed=100;const before=m.x;advance(b,.5);near(before-m.x,24);
});
test('引力井选中毒池并把敌人牵入，觉醒坍缩施咒后触发瘟疫',()=>{
  const g=arena('gravity'),e=mob(g,252);
  g.pools.push({x:g.p.x+145,y:g.p.y,r:39,life:8,total:8,seed:0});
  upgrade(g,'gravityA');upgrade(g,'gravityB',2);
  g.cast('gravity');const well=actor(g,'gravity');
  near(well.x,g.pools[0].x);near(well.r,197);near(well.life,3.6);
  advance(g,.65);assert(e.poison>0&&e.x<=g.p.x+153);
  advance(g,3);assert(e.curse>0);assert(g.stats.combos>0);
});
test('赤莲陷阱仅在踩中后消耗并引爆，觉醒留池，贴墙不越界',()=>{
  const g=arena('lotus'),e=mob(g,137);
  e.curse=2;upgrade(g,'lotusA',2);upgrade(g,'lotusB');
  g.cast('lotus');const traps=actor(g,'lotus').traps;
  assert.equal(traps.length,5);
  advance(g,.3);near(e.hp,3000);
  advance(g,.2);assert.equal(traps.length,4);
  assert(g.pools.length===1&&g.stats.combos===1&&e.poison>0);near(g.pools[0].r,110*.74);
  for(const x of [90,W-90])for(const y of [90,H-90]){
    const b=arena('lotus');Object.assign(b.p,{x,y});mob(b,x<100?98:-98);
    upgrade(b,'lotusA',3);b.cast('lotus');
    for(const q of actor(b,'lotus').traps)assert(q.x>=73&&q.y>=73&&q.x<=W-73&&q.y<=H-73);
  }
});
test('影卫瞄准受咒敌，觉醒后箭矢沿途穿透，逐轮射击',()=>{
  const g=arena('archers'),a=mob(g,215),b=mob(g,-310);
  b.curse=4;upgrade(g,'archersA',2);upgrade(g,'archersB');
  g.cast('archers');advance(g,.05);
  const pack=actor(g,'archers');assert.equal(pack.guards.length,4);
  assert.equal(pack.shots.length,4);assert(pack.shots.some(s=>s.dx<0));assert(pack.shots.every(s=>s.remaining===3));
  advance(g,.58);assert(3000-b.hp>3000-a.hp);near(3000-b.hp,2*19*1.35*1.25);
  advance(g,3);assert.equal(pack.shotsLeft,0);
});
test('龙卷经过毒池后传播毒素，折返沿途再度切割',()=>{
  const g=arena('gale'),e=mob(g,385);
  g.pools=[{x:g.p.x+120,y:g.p.y,r:41,total:1,life:1,seed:0}];
  upgrade(g,'galeA');upgrade(g,'galeB',2);g.cast('gale');
  const a=actor(g,'gale');near(a.r,117);advance(g,1.25);
  assert(e.poison>0&&a.poisoned);const first=g.spells.stats.gale.hits;assert(first>0);
  advance(g,1.94,{y:.1});assert(g.spells.stats.gale.hits>first);assert(a.x<g.p.x+45);
});
test('血契按真实伤害延迟治疗，受咒转化更高，有上限且觉醒返还能量',()=>{
  function recovery(cursed){
    const g=arena('siphon'),e=mob(g,183);g.p.hp=60;
    if(cursed)e.curse=3;
    g.cast('siphon');advance(g,.4);near(g.p.hp,60);advance(g,.2);return g.p.hp;
  }
  assert(recovery(true)>recovery(false));
  const g=arena('siphon');g.p.hp=77;g.p.energyRegen=0;
  for(let i=0;i<10;i++)mob(g,115*Math.cos(i*Math.PI*.2),115*Math.sin(i*Math.PI*.2));
  upgrade(g,'siphonA');upgrade(g,'siphonB',2);
  g.cast('siphon');advance(g,.6);near(g.p.hp,90);near(g.p.energy,44);
  assert.equal(g.spells.stats.siphon.hits,7);assert(g.events.some(v=>v.kind==='heal'));
});
test('圣鳞抵挡实际伤害，同帧多击不穿盾，觉醒可反击两次，过期仅放弱震',()=>{
  const g=arena('ward'),e=mob(g,150);
  upgrade(g,'wardA');upgrade(g,'wardB',2);g.cast('ward');near(actor(g,'ward').life,3.6);
  g.hit(80);g.hit(80);near(g.p.hp,120);near(3000-e.hp,110);
  assert(e.curse>0&&e.vx>0);assert.equal(actor(g,'ward').charges,1);
  advance(g,.6);g.hit(80);near(g.p.hp,120);assert.equal(g.spells.stats.ward.blocks,2);
  advance(g,.6);g.hit(17);near(g.p.hp,103);
  const b=arena('ward'),m=mob(b);b.cast('ward');advance(b,3.1);
  near(3000-m.hp,70*.45);assert(m.curse>0);b.hit(9);near(b.p.hp,111);
});
test('光矛按直线贯穿，侧面不受伤，寒晶增伤且觉醒折返',()=>{
  const g=arena('lance'),side=mob(g,0,185),line=[mob(g,200),mob(g,408),mob(g,588)];
  line[1].chillUntil=2;upgrade(g,'lanceA');upgrade(g,'lanceB',2);
  g.cast('lance');const ray=actor(g,'lance');near(ray.r,42);near(ray.length,763);
  advance(g,.3);near(line[0].hp,3000);
  advance(g,.1);near(3000-line[1].hp,80*1.4);
  advance(g,.5);near(3000-line[1].hp,80*1.4*1.55);near(3000-line[0].hp,80*1.55);near(side.hp,3000);
});
test('时停暂停移动、碰撞和音波蓄力，毒伤照常，解封返还蓄积伤害',()=>{
  const g=arena('stasis'),e=mob(g,180,0,'ranged'),contact=mob(g,15);
  e.attack={x:e.x,y:e.y,dx:-1,dy:0,t:.2};e.poison=4;e.stacks=1;
  contact.speed=90;upgrade(g,'stasisA');upgrade(g,'stasisB',2);g.cast('stasis');
  const field=actor(g,'stasis');near(field.r,343);near(field.life,2.65);
  advance(g,2.5);near(g.p.hp,120);near(contact.x,g.p.x+15);near(e.attack.t,.2);near(3000-e.hp,52.5);
  advance(g,.22);assert(e.attack.t>.2);assert(g.p.hp<120);
  near(g.spells.stats.stasis.damage,42+24+21*2.65*.35,.15);
});
test('雷击致死只发一次击杀、一次结晶，伤害统计剔除溢伤',()=>{
  const g=arena('bolt'),e=mob(g,209);e.hp=11;
  g.cast('bolt');advance(g,.2);
  assert.equal(g.stats.kills,1);assert.equal(g.crystals.length,1);
  near(g.stats.damage,11);near(g.spells.stats.bolt.damage,11);
});
test('高冷却缩减和多次升级下状态、储存量与数值稳定，死亡后停表',()=>{
  for(let i=0;i<ids.length;i+=3){
    const picked=ids.slice(i,i+3),g=arena(...picked);g.p.haste=.38;
    g.p.maxHp=1000;g.p.hp=1000;
    for(const u of S.upgrades.filter(v=>picked.includes(v.icon)))upgrade(g,u.id,u.max);
    for(const s of g.skills)s.auto=true;
    for(let n=0;n<80;n++)mob(g,310*Math.cos(n*2.4),290*Math.sin(n*2.4));
    for(let tick=0;tick<420;tick++){
      g.update(.05,{x:Math.cos(tick/15)*.2,y:Math.sin(tick/15)*.2});
      assert(g.spells.actors.length<=10&&g.spells.fx.length<=88);
      assert(Number.isFinite(g.stats.damage)&&Number.isFinite(g.p.hp));
      g.events.length=0;
    }
    for(const id of picked)assert(g.stats[id]>0,id);
    g.p.invuln=0;
    for(let n=0;n<3&&g.state==='playing';n++){g.p.invuln=0;g.hit(90000);}
    assert.equal(g.state,'dead');const t=g.time;
    advance(g,1);assert.equal(g.time,t);assert(!g.cast(picked[0]));
  }
});
test('全部 220 种三术式搭配能共存，范围伤害、状态和位置均保持有限数值',()=>{
  let groups=0;
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)for(let k=j+1;k<ids.length;k++){
    const picked=[ids[i],ids[j],ids[k]],g=arena(...picked);
    for(let m=0;m<12;m++)mob(g,138*Math.cos(m*Math.PI/6),138*Math.sin(m*Math.PI/6),m%5?'melee':'ranged');
    for(const id of picked)upgrade(g,id+'A',2);
    for(const id of picked)assert(g.cast(id),id);
    g.hit(12);advance(g,3.5,{x:.1},20);
    assert.equal(g.state,'playing');
    assert(g.enemies.every(e=>[e.x,e.y,e.vx,e.vy,e.hp].every(Number.isFinite)));
    for(const id of picked){
      assert.equal(g.spells.stats[id].casts,1);
      assert(Number.isFinite(g.spells.stats[id].damage));
    }
    groups++;
  }
  assert.equal(groups,220);
});
console.log('PASS',passed,'项扩展术式测试');
