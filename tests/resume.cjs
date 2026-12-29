'use strict';
// The Node suite checks simulation equivalence with a tiny transactional store.
// --browser also uses Chromium's real IndexedDB across file:// and page reloads.
const assert=require('node:assert/strict');
const {Game}=require('../engine.js');
const {modes}=require('../trials.js');
const builds=require('../trial-builds.js');
const saves=require('../resume.js');

function memoryStore(){
  const entries=new Map();
  const fake={entries,busy:0,peak:0,fail:false,open(){
    const open={};
    queueMicrotask(()=>{
      open.result={close(){},transaction(){
        const tx={objectStore:()=>({
          get:k=>request(()=>entries.get(k)),put:(v,k)=>{
            // Native put() clones immediately even when the commit is delayed.
            const copy=structuredClone(v);
            return request(()=>entries.set(k,copy));
          },
          delete:k=>request(()=>entries.delete(k))
        })};
        function request(run){
          const r={};fake.busy++;fake.peak=Math.max(fake.peak,fake.busy);
          setImmediate(()=>{
            fake.busy--;
            if(fake.fail){tx.onabort();return;}
            const value=run();
            r.result=value===entries?null:structuredClone(value);
            tx.oncomplete();
          });
          return r;
        }
        return tx;
      }};
      open.onsuccess();
    });
    return open;
  }};
  return fake;
}
function step(g,n){
  for(let i=0;i<n;i++){
    if(g.state==='upgrade')assert(g.choose(0));
    if(g.state!=='playing')break;
    const t=g.time;
    g.update(1/30,{x:Math.cos(t*.91),y:Math.sin(t*.91)});
  }
}
function pair(g,h,n=45){
  g.events.length=0;
  assert(h instanceof Game);
  assert.deepEqual(h,g);
  step(g,n);step(h,n);
  // Includes the entire active combat state and the precise next events,
  // not just player HP. This also compares RNG advancement.
  assert.deepEqual(h,g);
}
async function roundtrip(game,config){
  const before=Date.now();
  assert(await saves.write(game,config),'write '+JSON.stringify(config));
  const restored=await saves.read();
  assert(restored,'read '+JSON.stringify(config));
  assert(restored.savedAt>=before&&restored.savedAt<=Date.now());
  assert.deepEqual(restored.config,config);
  assert.equal(restored.game.events.length,0);
  assert.notEqual(restored.game.p,game.p);
  return restored.game;
}
function threat(g,dx=126,type='melee'){
  const e=g.spawn(type,{x:g.p.x+dx,y:g.p.y});
  e.hp=e.maxHp=1e5;e.speed=0;
  return e;
}
async function checks(){
  const factory=memoryStore();
  const g=new Game(128),config={pace:'classic',spells:[]};
  Object.defineProperty(globalThis,'indexedDB',{configurable:true,get(){throw new Error('disabled');}});
  assert.equal(await saves.read(),null);assert.equal(await saves.clear(),false);
  g.start(config);assert.equal(await saves.write(g,config),false);
  Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:{open(){
    const r={};queueMicrotask(()=>r.onblocked());return r;
  }}});
  assert.equal(await saves.read(),null);
  Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:factory});
  assert.equal(await saves.read(),null);assert(await saves.clear());
  const classic=await roundtrip(g,config);
  assert.equal(classic.lastLevel,-Infinity);
  pair(g,classic);
  for(const state of ['ready','dead','won']){
    const bad=new Game(102);bad.state=state;
    assert.equal(await saves.write(bad,config),false);
  }
  console.log('PASS 存储禁用、版本阻塞、空存档、无秘术经典开局、禁止保存已结束的战局');
  const used=new Set(),actors=new Set();
  for(const m of modes)for(let index=0;index<3;index++){
    const ids=builds[m.id][index].ids;
    const opts={mode:m.id,chapter:index,pace:['classic','rush','storm'][index],spells:ids};
    const live=new Game(7109);live.start(opts);
    step(live,97);
    if(live.state==='upgrade')live.choose(0);
    assert.equal(live.state,'playing');
    live.skills[1].auto=false;live.skills[5].auto=false;
    for(const art of live.spells.actors)actors.add(art.id);
    const copy=await roundtrip(live,opts);
    assert.equal(copy.trial.chapter,m.chapters[index]);
    assert.equal(copy.tempo,live.tempo);
    assert.equal(copy.trial.id,m.id);
    if(copy.trial.prey)assert(copy.enemies.includes(copy.trial.prey));
    if(copy.trial.brood)for(const e of copy.trial.brood)assert(copy.enemies.includes(e));
    for(const id of ids)used.add(id);
    pair(live,copy,74);
  }
  assert.equal(used.size,12);
  for(const index of [0,1,2]){
    const opts={mode:'mother',chapter:index,pace:'eclipse',spells:builds.mother[index].ids};
    const live=new Game(121);live.start(opts);
    step(live,100);live.ledger.eclipse.count=index;live.ledger.eclipse.next=live.time;
    step(live,18);if(live.state==='upgrade')live.choose(1);
    const copy=await roundtrip(live,opts);
    assert.equal(copy.ledger.eclipse.active.kind,index);
    pair(live,copy,70);
  }
  console.log('PASS 蚀月三类蓄力中断，续局后命中、巢母和玩家状态逐帧一致');
  {
    // The guide pointer may move to another node or disappear completely.
    // Runtime status can legitimately differ from the catalogue's initial
    // values after crossing a portal or transitioning into a boss wave.
    for(const mode of ['gate','ember','bastion','twin','mother']){
      const cfg={mode,chapter:0,pace:'rush',spells:builds[mode][0].ids};
      const g=new Game(15943);g.start(cfg);g.time=542;
      if(mode==='gate'||mode==='ember')Object.assign(g.p,{x:g.trial.guide.x,y:g.trial.guide.y});
      g.trial.next=mode==='gate'?560:g.trial.next;
      g.p.invuln=5;step(g,2);
      if(mode==='gate')assert(g.trial.locked&&!g.trial.guide);
      if(mode==='ember')assert.equal(g.trial.guide,g.trial.bowl);
      const copy=await roundtrip(g,cfg);
      assert.equal(copy.trial.stage,3);pair(g,copy,20);
    }
  }
  for(const spells of [
    ['bolt','orbit','stasis'],['frost','archers','siphon'],
    ['lotus','meteor','gale'],['gravity','lance','ward']
  ]){
    const opts={mode:'domain',chapter:2,pace:'rush',spells};
    const live=new Game(23);live.start(opts);live.enemies=[];
    live.skills.forEach(s=>{s.auto=false;s.cd=0;});
    const e=threat(live,132,'ranged');threat(live,170);
    e.attack={x:e.x,y:e.y,dx:-1,dy:0,t:.75};
    live.p.energy=100;assert(live.cast('legion'));
    for(const id of spells)assert(live.cast(id));
    live.update(.05,{x:1});
    for(const art of live.spells.actors)actors.add(art.id);
    const copy=await roundtrip(live,opts);
    assert(copy.trial.tiles instanceof Map&&copy.trial.reclaimed instanceof Set);
    assert(copy.waves[0].hit instanceof Set);
    assert.equal(copy.enemies[0].attack.t,e.attack.t);
    assert(copy.spells.actors.every(a=>spells.includes(a.id)));
    pair(live,copy,69);
  }
  assert.equal(actors.size,12);
  console.log('PASS 36 章、12 秘术、活跃音波与冲锋、冷却与自动状态、Map/Set、恢复后数值和事件逐项一致');
  {
    const opts={mode:'hunt',chapter:0,pace:'storm',spells:['frost','lance','ward']};
    const live=new Game(181);live.start(opts);live.time=9;live.p.xp=live.p.nextXp;live.levelUp();
    assert.equal(live.state,'upgrade');assert.equal(live.choices.length,3);
    const current=live.choices.map(u=>u.id);
    const copy=await roundtrip(live,opts);
    assert.equal(copy.state,'upgrade');
    assert.deepEqual(copy.choices.map(u=>u.id),current);
    for(const u of copy.choices)assert(copy.upgradePool.includes(u)&&typeof u.apply==='function');
    assert(copy.enemies.includes(copy.trial.prey));
    assert.equal(copy.trial.prey,copy.trial.guide);
    const i=copy.choices.findIndex(u=>opts.spells.includes(u.icon));
    assert(i>=0);live.events.length=0;
    assert(copy.choose(i)&&live.choose(i));assert.deepEqual(copy.events,live.events);
    copy.events.length=live.events.length=0;pair(live,copy);
    const again=await roundtrip(live,opts);
    assert.deepEqual(again.spells.ranks,live.spells.ranks);
    pair(live,again);
  }
  {
    const opts={mode:'mother',chapter:1,pace:'rush',spells:['stasis','gravity','bolt']};
    const live=new Game(778);live.start(opts);step(live,94);
    assert.equal(live.trial.brood.length,2);
    live.state='paused';const copy=await roundtrip(live,opts);
    assert.equal(copy.state,'playing');assert.equal(live.state,'paused');
    assert.equal(copy.trial.links[0].a,copy.trial.brood[0]);
    assert.equal(copy.trial.links[0].b,copy.trial.brood[1]);
    for(const e of copy.trial.brood)assert(copy.enemies.includes(e));
    live.state='playing';pair(live,copy);
  }
  {
    const opts={mode:'thunder',chapter:1,spells:[],pace:'classic'};
    const live=new Game(373);live.start(opts);
    live.skills.forEach(s=>s.auto=false);threat(live,97);
    for(let i=0;i<64;i++)live.update(.05);
    const copy=await roundtrip(live,opts);
    assert(copy.trial.risks[0].marked instanceof Set);
    assert(copy.trial.risks[0].marked.size>0);
    pair(live,copy,75);assert(copy.trial.score>0);
  }
  console.log('PASS 待选三卡还原为内部强化、选择后原样推进、暂停、双冠共生与雷印目标引用');
  {
    const live=new Game(3);
    const opts={pace:'rush',spells:['gale']};
    live.start(opts);step(live,3);
    const when=live.time,first=saves.write(live,opts);
    live.p.x+=52;step(live,6);opts.spells[0]='ward';
    const slot=await saves.read();
    assert(await first);assert.equal(slot.game.time,when);
    assert.deepEqual(slot.config.spells,['gale']);assert.notEqual(slot.game.p.x,live.p.x);
    const p1=saves.write(live,opts);step(live,17);
    const p2=saves.write(live,opts),clear=saves.clear(),next=saves.read();
    assert(await p1);assert(await p2);assert(await clear);assert.equal(await next,null);
    assert.equal(factory.peak,1);
    assert(await saves.write(live));
    factory.fail=true;
    assert.equal(await saves.read(),null);assert.equal(await saves.clear(),false);
    assert.equal(await saves.write(live),false);factory.fail=false;
    assert.equal((await saves.read()).game.time,live.time);
    const old=live.p.hp;live.p.hp=NaN;
    assert.equal(await saves.write(live),false);live.p.hp=old;
    assert.equal((await saves.read()).game.p.hp,old);
  }
  {
    const live=new Game(42);
    const opts={mode:'gate',chapter:0,spells:['orbit'],pace:'rush'};
    live.start(opts);live.p.xp=100;live.time=12;live.levelUp();
    assert(await saves.write(live,opts));
    const [key,good]=[...factory.entries][0];
    assert(!('upgradePool' in good.data)&&!('choices' in good.data)&&!('events' in good.data));
    assert(good.choices.every(id=>typeof id==='string'));
    const broken=[
      r=>r.schema++,r=>r.data.state='dead',r=>r.data.time=600,r=>r.data.p.hp=NaN,
      r=>r.config.spells=['bolt'],r=>r.data.update='code',r=>r.data.trial.id='bad',
      r=>r.data.trial.entry=structuredClone(r.data.trial.entry),
      r=>r.data.trial.nodes=[],r=>r.data.enemies[0].x=Infinity,r=>r.data.trial.last=null,
      r=>r.choices.pop(),r=>r.choices[0]='constructor',r=>r.choices[1]=r.choices[0],r=>r.choices[0]='wardA',
      r=>r.choices[0]={id:'fang',apply:'return 7'},r=>r.data.build.orbitA=200,
      r=>r.data.ledger=null,r=>r.data.spells.actors=[{id:'alien'}],
      r=>r.data.skills[0].auto=0,r=>r.data.p.speed=0,r=>r.data.events=[]
    ];
    for(const mutate of broken){
      const record=structuredClone(good);
      mutate(record);factory.entries.set(key,record);
      assert.equal(await saves.read(),null,String(mutate));
    }
    assert(await saves.write(live,opts));assert(await saves.read());
    assert(await saves.clear());assert.equal(await saves.read(),null);
  }
  console.log('PASS 写入瞬间快照、串行清空、事务失败恢复、损坏与越权字段拒绝、恢复后清档');
}

async function browser(){
  const path=require('node:path'),fs=require('node:fs');
  const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
  const root=path.resolve(__dirname,'..');
  // Isolated browser context. Load only the local combat scripts on an
  // inert page so title-screen autosave cannot mask a failed round trip.
  const b=await chromium.launch({executablePath:process.env.SERPENT_BROWSER_PATH,headless:true});
  try{
    const p=await b.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const scripts=['engine.js','spells.js','trials.js','resume.js'];
    const html='<!doctype html><meta charset="utf-8">'+scripts.map(f=>'<script>'+fs.readFileSync(path.join(root,f),'utf8')+'</script>').join('');
    await p.route('https://resume.test/**',r=>r.fulfill({contentType:'text/html',body:html}));
    for(const url of ['https://resume.test/game/',pathToFileURL(path.join(root,'index.html')).href]){
      if(url.startsWith('file:'))await p.route('file://**/index.html',r=>r.fulfill({contentType:'text/html',body:html}));
      await p.goto(url);await p.waitForFunction(()=>window.SerpentResume);
      assert(await p.evaluate(async()=>{
        const r=window.SerpentResume;
        if(!await r.clear()||await r.read())return false;
        const cfg={mode:'domain',chapter:2,pace:'rush',spells:['orbit','stasis','archers']};
        const g=new Serpent.Game(6815);g.start(cfg);
        g.skills[2].auto=false;
        for(let k=0;k<51;k++)g.update(.05,{x:1});
        g.time=10;g.p.xp=100;g.levelUp();
        const saved=r.write(g,cfg);
        sessionStorage.setItem('ids',g.choices.map(u=>u.id).join(','));
        g.state='dead';g.p.hp=0;g.trial.tiles.clear();
        return await saved;
      }));
      if(url.startsWith('file:'))await p.reload();
      else await p.goto(url+'index.html?reload=1');
      const report=await p.evaluate(async()=>{
        const r=window.SerpentResume,s=await r.read();
        if(!s)return null;
        const g=s.game,choices=g.choices.map(u=>u.id).join(',');
        const valid=g instanceof Serpent.Game&&g.state==='upgrade'&&g.p.hp>0&&
          g.trial.tiles instanceof Map&&g.trial.tiles.size>0&&g.trial.reclaimed instanceof Set&&
          g.skills[2].auto===false&&choices===sessionStorage.getItem('ids')&&g.events.length===0;
        if(!g.choose(0))return false;
        g.update(.05,{y:1});
        const ordered=await Promise.all([r.write(g,s.config),r.clear(),r.read()]);
        return valid&&g.time>10&&ordered[0]&&ordered[1]&&ordered[2]===null;
      });
      assert.equal(report,true,url);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS 浏览器原生 IndexedDB，站点目录与 index.html 共用存档，file:// 刷新、升级和清空');
  }finally{await b.close();}
}
(async()=>{
  await checks();
  if(process.argv.includes('--browser'))await browser();
})().catch(e=>{console.error(e);process.exitCode=1;});
