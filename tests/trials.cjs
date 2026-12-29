'use strict';
// Run normally for focused interactions. Use --full for 36 complete runs with
// movement and level choices only. No timer skip or stat edits in the pilot.
const assert=require('node:assert/strict');
// Omitting TRIAL_SPELLS uses the recommended loadout for each chapter.
// An explicit empty value (or "none" on PowerShell) tests just the core four.
// TRIAL_IDLE=1 leaves the player still, preserving the same upgrade policy.
// Example: TRIAL_ONLY=gate2,mother TRIAL_PACE=storm TRIAL_SEED=827 node tests/trials.cjs --full
const {Game,W,H,tempos,upgrades}=require('../engine.js');
const {modes,status}=require('../trials.js');
const {list:arts,upgrades:artUpgrades}=require('../spells.js');
const builds=require('../trial-builds.js');
const eclipse=require('../eclipse.js');
const ignoreSigns=!!process.env.TRIAL_IGNORE_SIGNS;
const artIds=new Set(arts.map(a=>a.id));
const core=['tail','poison','curse','legion'];
function registry(){
  const names=new Set(),sets=new Set(),tips=new Set();
  const frequencies=Object.fromEntries(arts.map(a=>[a.id,0]));
  assert.equal(arts.length,12);assert.equal(artIds.size,12);
  assert.deepEqual(Object.keys(builds).sort(),modes.map(m=>m.id).sort());
  for(const m of modes){
    assert.equal(builds[m.id].length,3);
    for(const [i,c] of builds[m.id].entries()){
      const key=m.id+(i+1);
      assert.match(c.name,/^\p{Script=Han}{4}$/u,key);
      assert(c.tip.trim()&&[...c.tip].length<=26,key);
      assert.equal(c.ids.length,3,key);assert.equal(new Set(c.ids).size,3,key);
      for(const id of c.ids){assert(artIds.has(id),key+' contains '+id);frequencies[id]++;}
      const signature=c.ids.slice().sort().join(',');
      assert(!sets.has(signature),key+' repeats '+signature);
      sets.add(signature);names.add(c.name);tips.add(c.tip);
    }
  }
  assert.equal(sets.size,36);assert.equal(names.size,36);assert.equal(tips.size,36);
  for(const [id,n] of Object.entries(frequencies))assert.equal(n,9,id);
  console.log('PASS 36 套推荐均不同，名称和提示各不重复，12 门秘术各入选 9 次');
}
function checkLoadout(g,ids){
  assert.deepEqual(g.skills.map(s=>s.id),core.concat(ids));
  assert.deepEqual(g.spells?.ids||[],ids);
  assert.equal(g.spells===null,ids.length===0);
  const allowed=upgrades.concat(artUpgrades.filter(u=>ids.includes(u.icon)));
  assert.deepEqual(g.upgradePool.map(u=>u.id),allowed.map(u=>u.id));
}
const TAU=Math.PI*2,radius=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const around=(n,dir,d)=>({x:n.x+Math.cos(dir)*d,y:n.y+Math.sin(dir)*d});
const closest=(objects,p,test=()=>true)=>{
  let q=null,d=Infinity;
  for(const n of objects)if(test(n)){const v=radius(n,p);if(v<d){d=v;q=n;}}
  return q;
};
function choose(g){
  const pref={magnet:91,haste:91,reach:87,double:82,fang:75,speed:57,vital:62,venom:72,
     bottles:79,curse:60,pool:64,blast:62,legion:66,stacks:64,frail:52,push:33,energy:52,
     bolt:86,ward:76,lance:84,meteor:76,siphon:81,orbit:68,archers:76};
  const score=g.choices.map(u=>(pref[u.id]||pref[u.icon]||51)-(g.build[u.id]||0)*8+
     (u.id==='vital'&&g.p.hp<g.p.maxHp*.75?140:0));
  g.choose(score.indexOf(Math.max(...score)));
}
function motion(g){
  const {p,time:t,trial:s}=g,i=s.index;
  const o={x:W*.5+490*Math.cos(t*.183),y:H*.5+292*Math.sin(t*.183)};
  const fallback=closest(g.crystals,p,c=>radius(c,p)<324&&radius(c,p)>70)||o;
  let dest=s.guide||fallback;
  let stay=0;
  const goalAlready=s.achieved;
  switch(s.id){
    case 'beacon':
      if(i===0){dest=s.fire;stay=68;}
      if(i===1){dest=s.center;stay=38;}
      if(i===2){dest=s.fire;stay=55;}
      break;
    case 'bastion':
      if(i===0)dest=around(s.forge,t*.81,103);
      if(i===1)stay=67;
      if(i===2){
        const aim=closest(g.enemies,s.cannon,e=>radius(s.cannon,e)<797&&radius(s.cannon,e)>149);
        const angle=aim?Math.atan2(aim.y-s.cannon.y,aim.x-s.cannon.x):t*.7;
        dest=around(s.cannon,angle,s.orbit.r);
        if(Math.abs(radius(p,s.cannon)-s.orbit.r)<36){
          dest=around(s.cannon,t*.71,s.orbit.r);stay=5;
        }
      }
      break;
    case 'gate':
      if(i===1)dest=around(s.entry,t*.9,147);
      break;
    case 'thunder':{
      if(i===1&&s.risks[0]&&t<s.risks[0].lock){
        dest=closest(g.enemies,p,e=>radius(e,p)>104)||fallback;
      }
      if(i===2&&s.guide)stay=21;
      break;
    }
    case 'ember': if(i===2&&s.guide)stay=35;break;
    case 'frost': if(i===2){if(s.charge>=1)dest=around(p,Math.atan2(p.y-s.spring.y,p.x-s.spring.x),377);else stay=69;}break;
    case 'twin': if(i===0)dest=o;
      if(i===1)dest=around(s.mirror,t*.63,379);
      if(i===2&&s.phase==='out')dest=around(s.echo,.57*Math.floor(t/12),408);
      break;
    case 'domain':if(i===0&&s.guide)stay=68;break;
    case 'rhythm':
      if(i===0)stay=27;
      if(i===1&&s.charge>=1&&s.next-t<.89)return {x:0,y:0};
      if(i===2&&s.next-t<.41)dest=closest(g.enemies,p,e=>radius(p,e)>186)||fallback;
      break;
    case 'hunt': if(s.prey)stay=94;break;
    case 'tide':
      if(i===0)stay=17;
      if(i===1)dest=around(s.vortex,t*.66,118);
      break;
    case 'mother': if(!s.spear?.ready)stay=115;break;
  }
  if(goalAlready&&s.id!=='thunder')dest=fallback;
  const dist=radius(p,dest),dir=Math.atan2(dest.y-p.y,dest.x-p.x);
  const threats=g.enemies.filter(e=>(Math.abs(e.x-p.x)<236&&Math.abs(e.y-p.y)<236)||e.attack);
  let best=-Infinity,v={x:0,y:0};
  for(let j=-1;j<16;j++){
    const a=dir+j*TAU/16,x=j<0?0:Math.cos(a),y=j<0?0:Math.sin(a);
    const fx=p.x+x*p.speed*.51,fy=p.y+y*p.speed*.51;
    let score=j<0?(dist<stay?4.3:-2):Math.cos(j*TAU/16)*4;
    if(fx<114||fx>W-114||fy<114||fy>H-114)score-=17;
    for(const e of threats){
      const d=Math.hypot(e.x-fx,e.y-fy);
      if(d<e.r+66)score-=(e.r+66-d)*.26;
      const near=Math.hypot(e.x-p.x-x*p.speed*.21,e.y-p.y-y*p.speed*.21);
      if(near<e.r+40)score-=(e.r+40-near)*.56;
      if(e.attack){
        const b=e.attack,rem=1.35-b.t,dx=p.x+x*p.speed*rem-b.x,dy=p.y+y*p.speed*rem-b.y;
        const project=dx*b.dx+dy*b.dy,cross=Math.abs(dx*b.dy-dy*b.dx);
        if(project>0&&project<650&&cross<68)score-=(68-cross)*.44;
      }
    }
    for(const z of s.risks)if(z.kind!=='wall'&&!(z.lock>t)){
      const before=radius(p,z),after=Math.hypot(fx-z.x,fy-z.y);
      if(after<z.r+47)score-=(z.r+47-after)*.26+Math.max(0,before-after)*.27;
    }
    // Evaluate only the displayed strike, never the next one. Try the point
    // reached with the current heading when the warning timer runs out.
    const z=g.ledger.eclipse?.active;
    if(z&&!z.spent&&!ignoreSigns){
      const step=Math.min(.79,z.due-t)*p.speed;
      const sample={x:Math.min(W-90,Math.max(90,p.x+x*step)),y:Math.min(H-90,Math.max(90,p.y+y*step))};
      if(eclipse.contains(z,sample))score-=58;
      if(eclipse.contains(z,{x:sample.x+15,y:sample.y+15})||eclipse.contains(z,{x:sample.x-15,y:sample.y-15}))score-=7;
      if(z.kind===1&&radius(p,z)<z.haven-16&&!eclipse.contains(z,sample)&&j<0)score+=6;
    }
    if(score>best){best=score;v={x,y};}
  }
  return v;
}
function full(mode,chapter,seed,spells,pace,idle){
  const g=new Game(seed);g.viewport={width:2150,height:1194};
  g.start({mode,chapter,spells,pace});
  checkLoadout(g,spells);
  assert.equal(g.pace,pace);assert.equal(g.trial.id,mode);assert.equal(g.trial.index,chapter);
  let last=0,earned=null,input={x:0,y:0},maxHint=0;
  let minHP=1,hits90=null,stars=0,firstUpgrade=null;
  const end=[];
  for(let k=0;k<12005;k++){
    if(g.state==='upgrade'){
      if(firstUpgrade===null)firstUpgrade=Math.round(g.time);
      choose(g);
    }
    if(g.state!=='playing')break;
    if(!idle&&k%3===0)input=motion(g);
    g.update(.05,input);
    for(const ev of g.events){
      if(ev.type==='end')end.push(ev.win);
      if(ev.type==='banner'&&ev.text.includes('星印点亮'))stars++;
    }
    g.events.length=0;
    minHP=Math.min(minHP,g.p.hp/g.p.maxHp);
    if(k===1799)hits90=g.stats.hits;
    if(earned===null&&g.trial.achieved)earned=Math.round(g.time);
    assert(g.p.hp>=0&&g.p.hp<=g.p.maxHp&&Number.isFinite(g.p.x+g.p.y));
    if(k%20===0){
      const q=status(g);
      maxHint=Math.max(maxHint,[...q.hint].length);
      assert(maxHint<=22,'Long HUD hint '+q.hint);
      assert(q.progress>=last&&q.progress<=1&&q.progress>=0);
      assert.equal(q.achieved,earned!==null);
      last=q.progress;
      assert(!g.enemies.some(e=>!Number.isFinite(e.hp+e.x+e.y)));
    }
  }
  const q=status(g),won=g.state==='won';
  assert(won||g.state==='dead','Pilot stopped during '+g.state);
  assert.equal(g.p.hp>0,won);
  if(won)assert.equal(g.time,600);
  assert.deepEqual(end,[won]);
  assert.equal(stars,q.achieved?1:0);
  const pass=won&&q.achieved;
  console.log(mode,chapter+1,g.state,Math.round(g.time),q.value,earned??'-','k'+g.stats.kills,'lv'+g.p.level,'hp'+Math.ceil(g.p.hp),'h'+maxHint,
    'min%'+Math.round(minHP*100),'hits'+g.stats.hits,'early'+(hits90??g.stats.hits),'up'+(firstUpgrade??'-'),spells.join(',')||'core',g.pressure?'avoided '+g.ledger.eclipse.escapes+'/'+g.ledger.eclipse.count:'');
  return {id:mode,chapter,pass,achieved:q.achieved,won};
}
function marathon(){
  const {TRIAL_SPELLS,TRIAL_PACE,TRIAL_SEED,TRIAL_ONLY,TRIAL_STRICT}=process.env;
  const idle=process.env.TRIAL_IDLE==='1';
  const selected=TRIAL_SPELLS===undefined?null:TRIAL_SPELLS.trim()==='none'?[]:TRIAL_SPELLS.split(',').map(id=>id.trim()).filter(Boolean);
  if(selected)assert(selected.length<=3&&new Set(selected).size===selected.length&&selected.every(id=>artIds.has(id)),'Invalid TRIAL_SPELLS');
  const pace=TRIAL_PACE||'rush',seed=Number(TRIAL_SEED||7162);
  assert(Object.hasOwn(tempos,pace),'Invalid TRIAL_PACE');
  assert(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff,'Invalid TRIAL_SEED');
  const only=TRIAL_ONLY?.split(',').map(s=>s.trim()).filter(Boolean)||[];
  for(const k of only)assert(modes.some(m=>m.id===k||m.chapters.some((c,i)=>m.id+(i+1)===k)),'Unknown TRIAL_ONLY '+k);
  const results=[];
  console.log('pace',pace,'seed',seed,'pilot',idle?'idle':'moving','loadout',selected===null?'recommended':selected.join(',')||'core');
  for(const m of modes)for(let i=0;i<3;i++){
    if(only.length&&!only.includes(m.id)&&!only.includes(m.id+(i+1)))continue;
    results.push(full(m.id,i,seed,selected??builds[m.id][i].ids,pace,idle));
  }
  console.log('runs',results.length,'wins',results.filter(r=>r.won).length,'goals',results.filter(r=>r.achieved).length,'both',results.filter(r=>r.pass).length);
  if(!only.length)assert.equal(results.length,36);
  assert(results.length>0);
  const canonical=!idle&&selected===null&&pace==='rush'&&seed===7162;
  if(TRIAL_STRICT||canonical)assert.deepEqual(results.filter(r=>!r.pass),[]);
}
// Short deterministic fixtures test both the positive rule and its limit.
// Only these fixtures adjust positions and clocks to isolate each interaction.
function checks(){
  const seen=new Set();
  const expect=(p,q,tol=.001)=>assert(Math.abs(p-q)<tol,p+' != '+q);
  function arena(mode,chapter){
    const g=new Game(1436);
    g.start({mode,chapter,pace:'classic'});
    if(mode==='hunt'){
      g.enemies=[g.trial.prey];
    }else g.enemies=[];
    g.events.length=0;g.spawnClock=100;g.nextElite=600;
    g.skills.forEach(s=>s.auto=false);
    g.p.nextXp=1e6;
    seen.add(mode+'/'+chapter);
    return g;
  }
  function tick(g,n=1,d={}){
    for(let k=0;k<n;k++)g.update(.05,d);
    assert.equal(g.state,'playing');
  }
  function enemy(g,o,dx=0,dy=0){
    const e=g.spawn('melee',{x:o.x+dx,y:o.y+dy});
    e.speed=0;e.hp=e.maxHp=1e4;e.damage=1;return e;
  }
  function to(g,o,x=0,y=0){g.p.x=o.x+x;g.p.y=o.y+y;}
  function ready(g,key='next'){g.trial[key]=g.time+.01;}
  function pop(g,e){
    const n=g.stats.kills;
    g.damage(e,1e7,'tail');
    assert.equal(g.stats.kills,n+1);
    g.damage(e,1e7,'tail');assert.equal(g.stats.kills,n+1);
  }
  function get(mode,i){const g=arena(mode,i);return [g,g.trial];}
  assert.equal(modes.length,12);
  assert.equal(new Set(modes.map(m=>m.id)).size,12);
  const biomes=new Map(),chapterNames=new Set();
  for(const m of modes){
    assert.equal(m.chapters.length,3);
    assert.equal(new Set(m.chapters.map(c=>c.biome)).size,3);
    assert(/^#[a-f\d]{6}$/i.test(m.color));
    for(const [i,c] of m.chapters.entries()){
      assert(c.rule&&c.rule.length<=52&&c.tip&&c.goal.includes(c.target));
      assert.equal(c.evolution.split('，').length,3);
      assert(c.evolution.length<=36);
      biomes.set(c.biome,(biomes.get(c.biome)||0)+1);
      chapterNames.add(c.name);
      for(const pace of ['classic','rush','storm','eclipse']){
        const g=new Game(616),ids=builds[m.id][i].ids;
        g.start({mode:m.id,chapter:i,pace,spells:ids});
        checkLoadout(g,ids);
        assert.equal(g.biome,c.biome);assert.equal(g.trial.chapter,c);
        assert.equal(g.skills.length,7);
        const state=g.snapshot();assert(!state.trial.achieved);
        g.state='paused';const st=JSON.stringify(g.trial);g.update(.05,{x:1});
        assert.equal(JSON.stringify(g.trial),st);g.state='playing';
        for(const [stage,time] of [0,180,360,540].entries()){
          g.time=time;g.nextElite=600;g.spawnClock=5;
          tick(g);
          const view=status(g);
          assert.equal(view.evolution,c.evolution.split('，')[stage-1]||'');
          assert(view.hint.length<=22,'Hint too long '+view.hint);
          assert(Number.isFinite(g.p.x+g.p.y));
        }
        g.time=599.99;g.p.invuln=1;g.update(.03);
        assert.equal(g.state,'won','Missing an extra goal must never prevent victory');
        g.reset();assert.equal(g.trial,null);assert.equal(status(g),null);
      }
    }
  }
  assert.equal(chapterNames.size,36);
  assert.deepEqual([...biomes.values()],[6,6,6,6,6,6]);
  const invalid=new Game(52);invalid.start({mode:'classic'});assert.equal(status(invalid),null);
  console.log('PASS 36 章 × 4 节奏，六种环境，分幕机制、暂停、重置和独立胜利');
  {
    const [g,s]=get('beacon',0);g.p.hp=61;
    to(g,s.fire);const e=enemy(g,s.fire,58);
    tick(g,11);assert(g.p.hp>61&&s.score>0&&e.hp<e.maxHp);
    const score=s.score;to(g,s.fire,427);tick(g,5);expect(s.score,score);
    to(g,s.fire);s.score=s.target-.03;tick(g,4);
    assert(status(g).achieved);assert.equal(status(g).progress,1);
    assert.equal(g.events.filter(e=>e.type==='banner'&&e.text.includes('星印')).length,1);
  }
  {
    const [g,s]=get('beacon',1);const e=enemy(g,g.p,114);
    tick(g);assert(e.hp<e.maxHp);assert.equal(s.score,1);
    to(g,g.p,0,451);ready(g,'beat');tick(g);assert.equal(s.score,1);
  }
  {
    const [g,s]=get('beacon',2);to(g,s.fire,0,400);
    const x=s.fire.x;tick(g,5);expect(s.fire.x,x);
    to(g,s.fire);tick(g);assert.notEqual(s.fire.x,x);
    Object.assign(s.dest,{x:s.fire.x+1,y:s.fire.y});tick(g);assert.equal(s.score,1);
  }
  {
    const [g,s]=get('bastion',0);s.fuel=.01;
    to(g,s.forge,455);enemy(g,s.forge);tick(g);assert(s.sleep>0);
    const score=s.score;tick(g,4);expect(s.score,score);
    s.sleep=g.time+.04;tick(g);assert(s.score>score&&s.fuel>0);
  }
  {
    const [g,s]=get('bastion',1);ready(g);tick(g);
    assert.equal(s.score,0);assert.equal(s.round,1);to(g,s.towers[1]);ready(g);tick(g);
    assert.equal(s.score,1);
  }
  {
    const [g,s]=get('bastion',2);const e=enemy(g,s.cannon,466);
    ready(g);tick(g);assert.equal(e.hp,e.maxHp);to(g,s.cannon,240);tick(g);
    assert.equal(s.score,1);assert(e.hp<e.maxHp);
  }
  {
    const [g,s]=get('gate',0);to(g,s.entry);tick(g);expect(radius(g.p,s.exit),0);
    assert(g.p.invuln>1);tick(g,5);assert.equal(s.score,1);
  }
  {
    const [g,s]=get('gate',1);const e=enemy(g,s.entry);
    tick(g);assert.equal(s.score,1);assert(e.curse>0&&e.hp<e.maxHp&&radius(e,s.exit)<90);
    e.x=s.entry.x;e.y=s.entry.y;tick(g);assert.equal(s.score,1);
  }
  {
    const [g,s]=get('gate',2);
    to(g,s.entry);tick(g);ready(g,'until');tick(g);assert.equal(s.chain,0);
    for(let j=0;j<3;j++){to(g,s.entry);tick(g);}
    assert.equal(s.score,1);assert(s.rest>g.time);
  }
  {
    for(const dodge of [false,true]){
      const [g,s]=get('thunder',0);ready(g);tick(g);assert(s.risks.length>=3);
      assert.equal(g.p.hp,g.p.maxHp);
      if(dodge)to(g,g.p,584);
      tick(g,38);assert.equal(s.score,dodge?1:0);assert.equal(g.p.hp<g.p.maxHp,!dodge);
    }
    const [g,s]=get('thunder',1);ready(g);tick(g);to(g,g.p,201);tick(g);
    const z=s.risks[0];expect(z.x,g.p.x);tick(g,30);
    const e=enemy(g,z);to(g,g.p,316);tick(g,40);assert(e.hp<e.maxHp&&s.score===1);
    {
      const [g2,s2]=get('thunder',1);ready(g2);tick(g2);
      const z2=s2.risks[0],a=enemy(g2,z2,70),b=enemy(g2,z2,94);
      tick(g2,30);assert.equal(z2.marked.size,2);
      pop(g2,a);const late=enemy(g2,z2,-98);
      to(g2,g2.p,330);tick(g2,40);
      assert.equal(s2.score,3,'enemies at lock or impact count exactly once');
      assert(b.hp<b.maxHp&&late.hp<late.maxHp);
    }
    for(const safe of [false,true]){
      const [g,s]=get('thunder',2);ready(g);tick(g);
      const z=s.risks[0];if(safe)to(g,z);
      tick(g,46);assert.equal(s.score,safe?1:0);assert.equal(g.p.hp<g.p.maxHp,!safe);
    }
  }
  {
    const [g,s]=get('ember',0);to(g,s.bowl);tick(g);assert.equal(s.score,0);
    to(g,s.ember);tick(g);assert(s.carry&&s.trail.length);to(g,s.bowl);tick(g);
    assert.equal(s.score,1);assert(!s.carry);
    const [h,f]=get('ember',1);to(h,f.nodes[1]);tick(h);assert.equal(f.chain,0);
    for(const n of f.nodes){to(h,n);tick(h);}assert.equal(f.score,1);assert(f.rest>0);
    const [j,r]=get('ember',2);to(j,r.ember);r.ember.due=j.time+.1;tick(j);assert.equal(r.score,0);
    tick(j,2);assert.equal(r.score,1);
  }
  {
    const [g,s]=get('frost',0);const e=enemy(g,s.nodes[0],117);
    to(g,s.nodes[0]);tick(g);assert.equal(s.score,1);assert(e.stopUntil>g.time&&e.hp<e.maxHp);
    const [h,a]=get('frost',1);const k=enemy(h,h.p,10);to(h,h.p,96);tick(h);
    assert.equal(a.score,1);assert(k.stopUntil>h.time);
    tick(h,55);assert.equal(a.score,1,'Same monster cannot grant a second star point');
    const [j,r]=get('frost',2);to(j,r.spring);tick(j,47);assert.equal(r.score,0);
    to(j,r.spring,230);tick(j);assert.equal(r.score,1);
  }


  {
    const [g,s]=get('twin',0);const e=enemy(g,g.p,126);
    tick(g,19,{x:1});assert(g.p.x-s.echo.x>125);tick(g,36,{x:1});
    assert(e.hp<e.maxHp&&s.score>0);
    const [h,m]=get('twin',1);const target=enemy(h,m.mirror);tick(h);
    expect(h.p.x+m.echo.x,2*m.mirror.x);assert(target.hp<target.maxHp&&m.score===1);
    const [j,r]=get('twin',2);tick(j,5);assert.equal(r.score,0);
    to(j,r.echo,370);tick(j);assert.equal(r.phase,'in');
    to(j,r.echo);tick(j);assert.equal(r.score,1);
  }
  {
    const [g,s]=get('domain',0);const n=s.nodes[0];to(g,n);tick(g,54);
    assert.equal(s.score,1);assert(n.until>g.time);
    const e=enemy(g,n,121);n.fire=g.time+.01;tick(g);assert(e.hp<e.maxHp);
    const [h,v]=get('domain',1);
    const pts=[v.nodes[0],v.nodes[2],v.nodes[4]];
    const mid={x:pts.reduce((a,b)=>a+b.x,0)/3,y:pts.reduce((a,b)=>a+b.y,0)/3};
    const inner=enemy(h,mid),outer=enemy(h,mid,711);
    for(const corner of pts){to(h,corner);tick(h);}
    assert.equal(v.score,1);assert(inner.hp<inner.maxHp&&inner.curse>0);assert.equal(outer.hp,outer.maxHp);
    const [j,r]=get('domain',2);tick(j,3);assert.equal(r.score,1);
    to(j,j.p,167);const q=enemy(j,j.p,80);tick(j);
    assert.equal(r.score,2);assert(q.hp<q.maxHp);to(j,j.p,-167);tick(j);assert.equal(r.score,2);
  }
  {
    const [g,s]=get('rhythm',0);ready(g);to(g,s.drum);tick(g);assert.equal(s.score,0);
    ready(g);to(g,s.drum,s.drum.r);tick(g);assert.equal(s.score,1);
    const [h,v]=get('rhythm',1);tick(h,28,{x:1});assert.equal(v.charge,1);
    ready(h);tick(h,1,{x:1});assert.equal(v.score,0,'Moving at the downbeat should not trigger stasis');
    tick(h,28,{x:-1});tick(h,6);
    const frozen=enemy(h,h.p,105);
    ready(h);tick(h);assert.equal(v.score,1);assert(frozen.stopUntil>h.time);
    const [j,r]=get('rhythm',2);tick(j,26,{x:1});const ahead=enemy(j,j.p,320),behind=enemy(j,j.p,-320);
    ready(j);tick(j);assert(ahead.hp<ahead.maxHp);assert.equal(behind.hp,behind.maxHp);assert.equal(r.score,1);
  }
  {
    const [g,s]=get('hunt',0);assert(s.prey.claimed);pop(g,s.prey);tick(g);assert.equal(s.score,1);
    const [h,v]=get('hunt',1);
    for(let k=0;k<3;k++)enemy(h,h.p,112*k+108,71);
    for(let k=0;k<3;k++){assert(v.prey);pop(h,v.prey);tick(h);}
    assert.equal(v.score,1);assert.equal(v.chain,0);
    const [j,r]=get('hunt',2);pop(j,r.prey);tick(j);assert.equal(r.score,0);assert(!r.medal.hidden);
    to(j,r.medal);tick(j);assert.equal(r.score,1);assert(j.p.invuln>3);
  }
  {
    const [g,s]=get('tide',0);to(g,s.tide,241);const x=g.p.x;tick(g);assert(g.p.x>x);
    ready(g);to(g,s.tide,345);tick(g);assert.equal(s.score,1);assert.equal(s.direction,-1);
    const y=g.p.x;tick(g);assert(g.p.x<y);
    const [h,v]=get('tide',1);const e=enemy(h,v.vortex,140);
    tick(h);assert(e.hp<e.maxHp&&v.score===1);assert(radius(e,v.vortex)<140);
    tick(h,12);assert.equal(v.score,1);
    const [j,r]=get('tide',2);to(j,r.nodes[0]);tick(j);
    assert.equal(r.stars.length,1);const before=r.radius;
    tick(j,7,{x:1});assert(r.radius>before);const r0=r.radius;
    tick(j,9);assert(r.radius<r0);
    const enemy1=enemy(j,r.stars[0]);ready(j,'beat');tick(j);assert(r.score>0&&enemy1.hp<enemy1.maxHp);
  }
  {
    const [g,s]=get('mother',0);ready(g);tick(g);
    const e=s.brood[0];assert(e.giant&&e.trialArmor>0);
    const amount=g.damage(e,10,'trial');expect(amount,5.3);
    to(g,s.spear);tick(g);assert.equal(e.trialArmor,0);assert(e.hp<e.maxHp*.7);
    pop(g,e);tick(g);assert.equal(s.score,1);
    const [h,v]=get('mother',1);ready(h);tick(h);assert.equal(v.brood.length,2);
    pop(h,v.brood[0]);tick(h);assert.equal(v.score,0);assert(v.bondUntil>h.time);
    ready(h,'bondUntil');tick(h);assert.equal(v.brood.length,2);
    for(const q of v.brood)pop(h,q);tick(h);assert.equal(v.score,1);
    const [j,r]=get('mother',2);ready(j);tick(j);pop(j,r.brood[0]);tick(j);
    assert.equal(r.brood.length,3);assert(r.brood.every(q=>q.form===1));
    for(const q of r.brood)pop(j,q);tick(j);assert.equal(r.brood.length,6);
    for(const q of r.brood)pop(j,q);tick(j);assert.equal(r.brood.length,0);
    assert.equal(r.score,1);assert.equal(j.stats.kills,10);assert.equal(j.stats.elites,1);
  }
  {
    // An unexpired hazard is paused with combat. A fatal bolt must not be
    // converted into victory by the ten-minute check in the same update.
    const [g,s]=get('thunder',0);ready(g);tick(g);
    g.state='paused';const due=s.risks[0].due,t=g.time;g.update(.05,{x:1});
    expect(g.time,t);expect(s.risks[0].due,due);
    g.state='playing';g.time=599.99;g.p.hp=2;g.spawnClock=20;
    g.update(.05);
    assert.equal(g.state,'dead');assert.equal(g.p.hp,0);
    assert.deepEqual(g.events.filter(e=>e.type==='end').map(e=>e.win),[false]);
  }
  {
    const [g,s]=get('gate',0);g.time=541;g.p.hp=79;
    const from={...s.entry},toGate={...s.exit};
    const a=enemy(g,from,73),b=enemy(g,toGate,-65);
    const cross=enemy(g,{x:(from.x+toGate.x)/2,y:(from.y+toGate.y)/2});
    s.next=g.time+4;to(g,from);tick(g);
    assert.equal(s.stage,3);assert(a.hp<a.maxHp&&b.hp<b.maxHp&&cross.hp<cross.maxHp);
    assert(g.pools.some(pool=>radius(g.p,pool)<3));
    assert.equal(s.score,1);tick(g,22);assert.equal(s.score,1);
    const old=s;
    g.reset();g.start({mode:'gate',chapter:0});assert.notEqual(g.trial,old);
    assert.equal(g.trial.score,0);assert.equal(g.pools.length,0);
  }
  {
    const [g,s]=get('frost',0);const f=s.nodes[0];
    const q=enemy(g,f,105);q.stopUntil=g.time+12;to(g,f);tick(g);
    assert(q.trialFrost);tick(g,45);assert(!q.trialFrost);assert(q.stopUntil>g.time);
    // A shorter trial freeze must not cancel another skill's longer stasis.
  }
  {
    const [g,s]=get('mother',2);g.time=541;ready(g);tick(g);
    pop(g,s.brood[0]);tick(g);assert.equal(s.brood.length,4);
    assert(s.brood.every(e=>e.curse>0));assert(g.pools.length);
    for(const e of s.brood)pop(g,e);tick(g);assert.equal(s.brood.length,8);
    for(const e of s.brood)pop(g,e);tick(g);
    assert.equal(s.score,1);assert(s.ward>g.time&&g.p.invuln>0);
  }
  console.log('PASS 终点死亡优先、暂停预警、折跃联动、定时效果共存、终幕裂殖与护盾');
  {
    // The menus can launch a new configuration while paused, defeated, or
    // choosing a rank. No actors, timers or upgrade offers may leak across it.
    const g=new Game(717),ids=builds.rhythm[1].ids;
    g.start({mode:'rhythm',chapter:1,pace:'rush',spells:ids});
    g.p.xp=g.p.nextXp;g.time=6;g.update(.05);assert.equal(g.state,'upgrade');
    const held=JSON.stringify(g.snapshot());g.update(.05,{x:1});
    assert.equal(JSON.stringify(g.snapshot()),held);
    assert.equal(g.choices.length,3);
    assert(g.choices.some(c=>ids.includes(c.icon))&&g.choices.some(c=>c.icon===c.id));
    const old=g.trial;
    g.start({mode:'mother',chapter:0,pace:'classic',spells:[]});
    assert.notEqual(g.trial,old);checkLoadout(g,[]);
    assert.equal(g.p.level,1);assert.equal(g.choices.length,0);
    assert.equal(g.pace,'classic');assert.equal(g.p.hp,g.p.maxHp);
    g.hit(1e4);assert.equal(g.state,'dead');
    g.start({mode:'thunder',chapter:0,pace:'storm',spells:['ward']});
    checkLoadout(g,['ward']);
    assert.equal(g.stats.hits,0);assert.equal(g.trial.score,0);
    assert.equal(g.events.filter(e=>e.type==='end').length,0);
    g.state='paused';g.start({mode:'twin',chapter:2,spells:['bolt','frost']});
    checkLoadout(g,['bolt','frost']);assert.equal(g.trial.index,2);
    for(const [mode,chapter] of [['gate',-1],['gate',3],['gate','1'],['gate',1.5],['unknown',1]]){
      g.start({mode,chapter,spells:[]});
      assert.equal(g.trial,null);assert.equal(g.biome,null);checkLoadout(g,[]);
    }
  }
  {
    // A real shield is consumed by lightning just as it is by a normal
    // hit. Blocking is different from getting out of the marked area.
    const g=new Game(98);
    g.start({mode:'thunder',chapter:0,spells:builds.thunder[0].ids});
    g.enemies=[];g.spawnClock=40;g.skills.forEach(x=>{x.auto=false;x.cd=0;});
    const e=enemy(g,g.p,158);
    ready(g);tick(g);assert(g.cast('ward'));tick(g,35);
    assert.equal(g.trial.score,0);assert.equal(g.p.hp,g.p.maxHp);
    assert.equal(g.spells.stats.ward.blocks,1);assert(e.curse>0);
    assert.equal(g.stats.hits,0);
    const z=arena('thunder',2);ready(z);tick(z);
    const risk=z.trial.risks[0];
    to(z,risk,risk.h?0:risk.w+5,risk.h?risk.w+5:0);
    tick(z,46);assert.equal(z.p.hp,z.p.maxHp);
    assert.equal(z.trial.score,0,'Leaving the red band is safe but does not score');
  }
  {
    // Taking a purple gate cancels an enemy's charged shot. Its old ray
    // cannot be resolved at the original position after transport.
    const [g,s]=get('gate',1),v=s.entry;
    const e=g.spawn('ranged',v);e.speed=0;e.hp=e.maxHp=1e4;
    e.attack={x:g.p.x-134,y:g.p.y,dx:1,dy:0,t:1.24};
    tick(g);assert.equal(e.attack,null);assert.equal(s.score,1);
    tick(g,4);assert.equal(g.p.hp,g.p.maxHp);
    assert(e.shootCd>1&&e.curse>0);
  }
  {
    // The real lance must receive its damage bonus from a chapter's
    // freeze even if the player did not equip the stasis spell.
    const g=new Game(65);
    g.start({mode:'frost',chapter:0,spells:builds.frost[0].ids});
    g.enemies=[];g.spawnClock=100;g.skills.forEach(x=>{x.auto=false;x.cd=0;});
    to(g,g.trial.nodes[0]);const e=enemy(g,g.p,g.p.x>W/2?-106:106);
    tick(g);assert(e.trialFrost);const hp=e.hp;
    assert(g.cast('lance'));tick(g,7);
    expect(hp-e.hp,48*1.4);
    assert.equal(g.spells.stats.lance.hits,1);
    assert.equal(g.trial.score,1);
  }
  {
    // Both halves can fall to the same cast. Wait until after the damage
    // loop to award a single point, even when that point earns a star.
    const [g,s]=get('mother',1);ready(g);tick(g);
    const victims=s.brood.slice();
    s.score=s.target-1;
    for(const e of victims)pop(g,e);
    assert.equal(s.score,s.target-1);
    tick(g);assert(status(g).achieved);assert.equal(s.score,s.target);
    assert.equal(s.brood.length,0);assert.equal(s.links.length,0);
    assert.equal(g.stats.elites,2);assert.equal(g.stats.kills,2);
    tick(g,15);assert.equal(s.score,s.target);
    assert.equal(g.events.filter(e=>e.type==='banner'&&e.text.includes('星印点亮')).length,1);
  }
  {
    // XP and a star can both arrive on the exact last update. Neither
    // an extra level-up nor a second end screen can consume that victory.
    const [g,s]=get('thunder',2);ready(g);tick(g);
    const risk=s.risks[0];to(g,risk);
    s.score=s.target-1;g.time=599.99;g.p.nextXp=1;g.p.xp=1;
    g.spawnClock=40;g.update(.05);assert.equal(g.state,'won');
    g.update(.05,{x:-1});assert.equal(g.state,'won');
    assert.equal(s.score,s.target);assert(status(g).achieved);
    assert.deepEqual(g.events.filter(e=>e.type==='end').map(e=>e.win),[true]);
    assert(!g.events.some(e=>e.type==='upgrade'));
    assert.equal(g.events.filter(e=>e.type==='banner'&&e.text.includes('星印点亮')).length,1);
  }
  console.log('PASS 切换推荐与原初四技、落雷护盾、穿门取消音波、光矛冻伤、双冠同帧击破、终点升级与星印同帧');
  assert.equal(seen.size,36);
  console.log('PASS 36 种章节交互与计分，包含走位失败、倒计时、伤害、护甲、联动、重生与裂殖');
}
registry();
if(process.argv.includes('--full'))marathon();
else checks();
