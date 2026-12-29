/* One local checkpoint per installation. No timers for game time or saving,
   and no dependencies on UI, rendering or audio. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(root,require('./engine.js'),require('./spells.js'),require('./trials.js'));
  else root.SerpentResume=factory(root,root.Serpent,root.SerpentSpells,root.SerpentTrials);
})(typeof window==='undefined'?globalThis:window,function(root,engine,arts,trials){
'use strict';
const schema=1,database='serpent-survivor-checkpoints',table='runs';
const own=(o,k)=>Object.hasOwn(o,k);
const number=Number.isFinite,integer=Number.isSafeInteger,array=Array.isArray;
const point=p=>p&&number(p.x)&&number(p.y);
const dict=o=>o&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype;
const same=(a,b)=>array(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const bounded=(a,n)=>array(a)&&a.length<=n;
const excluded=new Set(['choices','upgradePool','events','tempo']);
let connection=null,opening=null,tail=null;
function slot(){
  // Pages projects can share one GitHub Pages origin. / and /index.html
  // within a project must resolve to the same slot, including file://.
  return (root.location?.pathname||'/').replace(/\/index\.html?$/i,'/');
}
function storage(){
  try{return root.indexedDB||null;}catch{return null;}
}
function open(factory){
  if(connection)return Promise.resolve(connection);
  if(opening)return opening;
  const result=new Promise(resolve=>{
    let finished=false;
    // A blocked version change or broken storage service must not hold up
    // startup. The watchdog only exists for the lifetime of this request.
    const timer=root.setTimeout(()=>finish(null),1400);
    function finish(db){
      if(finished){if(db)db.close();return;}
      finished=true;root.clearTimeout(timer);
      if(db){
        connection=db;
        db.onclose=()=>{if(connection===db)connection=null;};
        db.onversionchange=()=>{db.onclose();db.close();};
      }
      resolve(db);
    }
    try{
      const request=factory.open(database,1);
      request.onupgradeneeded=()=>{
        const db=request.result;
        if(!db.objectStoreNames.contains(table))db.createObjectStore(table);
      };
      request.onerror=request.onblocked=()=>finish(null);
      request.onsuccess=()=>finish(request.result);
    }catch{finish(null);}
  });
  opening=result.finally(()=>{opening=null;});
  return opening;
}
function transaction(db,op,key,data){
  return new Promise(resolve=>{
    let tx,request,closed=false;
    function finish(ok){
      if(closed)return;
      closed=true;root.clearTimeout(timer);
      resolve(ok?(op==='get'?request.result:true):op==='get'?null:false);
    }
    const timer=root.setTimeout(()=>{
      try{tx?.abort();}catch{}
      finish(false);
    },3000);
    try{
      tx=db.transaction(table,op==='get'?'readonly':'readwrite');
      tx.oncomplete=()=>finish(true);
      tx.onabort=tx.onerror=()=>finish(false);
      const store=tx.objectStore(table);
      request=op==='put'?store.put(data,key):store[op](key);
    }catch{
      try{tx?.abort();}catch{}
      if(connection===db){connection=null;db.close();}
      finish(false);
    }
  });
}
function order(op,data){
  // A failed checkpoint cannot poison later saves. Completion means the
  // whole transaction committed, not just that put() accepted its value.
  const factory=storage(),fallback=op==='get'?null:false;
  if(!factory)return Promise.resolve(fallback);
  const key=slot();
  // IDB's put() takes its own synchronous structured clone. Do it in the
  // caller's turn whenever possible (especially during pagehide). Only a
  // cold or queued write needs a second clone before crossing an await.
  if(op==='put'&&(!connection||tail))data=root.structuredClone(data);
  const run=()=>connection?transaction(connection,op,key,data):
    open(factory).then(db=>db?transaction(db,op,key,data):fallback);
  const task=(tail?tail.then(run):run()).catch(()=>fallback);
  tail=task;
  task.then(()=>{if(tail===task)tail=null;});
  return task;
}

function validate(ok){if(!ok)throw new Error('Invalid checkpoint');}
function configuration(g,opts){
  const spells=g.spells?.ids||[];
  validate(bounded(spells,3)&&new Set(spells).size===spells.length);
  validate(spells.every(id=>arts.list.some(a=>a.id===id)));
  validate(typeof g.pace==='string'&&own(engine.tempos,g.pace));
  const config={pace:g.pace,spells:spells.slice()};
  if(g.trial){
    const {id,index}=g.trial,chapter=trials.modes.find(m=>m.id===id)?.chapters[index];
    validate(integer(index)&&chapter&&chapter.biome===g.biome&&chapter.target===g.trial.target);
    config.mode=id;config.chapter=index;
  }else if(opts?.mode==='classic'){
    config.mode='classic';
    if(opts.chapter===0)config.chapter=0;
  }
  return config;
}
function basic(g,c,ids){
  validate(g.state==='playing'||g.state==='upgrade');
  validate(number(g.time)&&g.time>=0&&g.time<600&&integer(g.seed)&&g.seed>=0&&g.seed<=0xffffffff);
  const p=g.p;
  validate(point(p)&&p.x>=0&&p.x<=engine.W&&p.y>=0&&p.y<=engine.H);
  validate(number(p.hp)&&number(p.maxHp)&&p.hp>0&&p.hp<=p.maxHp&&p.speed>0&&p.level>=1&&integer(p.level));
  validate(number(p.xp)&&p.xp>=0&&number(p.nextXp)&&p.nextXp>0&&p.energy>=0&&p.energy<=100);
  validate(integer(g.nextId)&&g.nextId>0&&dict(g.build)&&dict(g.stats));
  validate(number(g.spawnClock)&&number(g.nextElite)&&integer(g.phase));
  if(g.ledger!==undefined)validate(dict(g.ledger)&&dict(g.ledger.bySource)&&array(g.ledger.stages));
  validate(bounded(g.enemies,4096)&&bounded(g.crystals,8192)&&bounded(g.waves,128));
  validate(array(g.pools)&&array(g.effects)&&array(g.bottles)&&array(g.emergences));
  validate(number(g.viewport.width)&&g.viewport.width>0&&number(g.viewport.height)&&g.viewport.height>0);
  validate(c.spells.length?dict(g.spells)&&same(g.spells.ids,c.spells):g.spells===null);
  const expected=['tail','poison','curse','legion',...c.spells];
  validate(array(g.skills)&&same(g.skills.map(s=>s.id),expected));
  validate(g.skills.every(s=>number(s.cd)&&s.cd>=0&&typeof s.auto==='boolean'));
  validate(bounded(ids,3)&&new Set(ids).size===ids.length&&(g.state==='upgrade'?ids.length>0:ids.length===0));
  const legal=new Map(engine.upgrades.map(u=>[u.id,u]));
  for(const u of arts.upgrades)if(c.spells.includes(u.icon))legal.set(u.id,u);
  for(const [key,n] of Object.entries(g.build))validate(legal.has(key)&&integer(n)&&n>=0&&n<=legal.get(key).max);
  for(const id of ids)validate(legal.has(id)&&(g.build[id]||0)<legal.get(id).max);
  if(ids.length)validate(ids.length===Math.min(3,[...legal.values()].filter(u=>(g.build[u.id]||0)<u.max).length));
}
function capture(game,opts){
  validate(game instanceof engine.Game);
  const config=configuration(game,opts);
  const data={};
  for(const key of Object.keys(game)){
    if(!excluded.has(key)&&key!=='__proto__')data[key]=game[key];
  }
  if(data.state==='paused')data.state='playing';
  const choices=game.choices.map(u=>u.id);
  basic(data,config,choices);
  checkArt(data);
  if(data.trial)validate(data.trial.chapter===trials.modes.find(m=>m.id===config.mode).chapters[config.chapter]);
  // Capture the WHOLE graph at once, before any await. Cloning arrays
  // separately would detach marked enemies from the entities being hit.
  return {schema,savedAt:Date.now(),config,data,choices};
}
function checkArt(g){
  const s=g.spells;if(!s)return;
  validate(dict(s.ranks)&&dict(s.stats)&&array(s.fx)&&bounded(s.actors,512));
  for(const id of s.ids)validate(dict(s.stats[id])&&number(s.stats[id].damage));
  for(const [key,n] of Object.entries(s.ranks))validate(n===g.build[key]&&s.ids.includes(key.slice(0,-1)));
  for(const a of s.actors){
    validate(s.ids.includes(a.id)&&point(a)&&number(a.age)&&number(a.life));
    if(a.id==='stasis')validate(a.caught instanceof Map&&number(a.endsAt));
    if(a.id==='orbit')validate(a.struck instanceof Map&&array(a.blades));
    if(a.id==='bolt')validate(a.hit instanceof Set);
    if(a.id==='frost')validate(a.broken instanceof Set);
    if(a.id==='frost'||a.id==='archers')validate(array(a.shots)&&a.shots.every(b=>point(b)&&b.hit instanceof Set));
    if(a.id==='archers')validate(array(a.guards));
    if(a.id==='siphon')validate(array(a.tethers));
    if(a.id==='gale')validate(point(a.origin));
    if(a.id==='lotus')validate(array(a.traps));
  }
}
function checkTrial(s,initial,enemies){
  if(!initial){validate(s===null);return;}
  validate(dict(s)&&s.id===initial.id&&s.index===initial.index&&s.target===initial.target);
  validate(integer(s.stage)&&s.stage>=0&&s.stage<=3&&number(s.score)&&s.score>=0);
  validate(s.achieved===(s.score+1e-6>=s.target)&&typeof s.hint==='string');
  validate(integer(s.seed)&&dict(s.timers)&&array(s.nodes)&&s.nodes.length===initial.nodes.length);
  validate(s.nodes.every(point)&&s.links.every(l=>point(l.a)&&point(l.b))&&s.risks.every(point));
  validate(point(s.last)&&number(s.next)&&number(s.beat)&&number(s.moved)&&number(s.dir));
  validate(array(s.fx)&&array(s.frozen)&&s.frozen.every(e=>e.trialFrost&&number(e.trialFrost.until)));
  // Recover the chapter descriptor from the installed catalogue. Compare
  // references against a clean start; e.g. fire, entry and shrine are nodes.
  for(const [key,v] of Object.entries(initial)){
    validate(own(s,key));
    if(array(v))validate(array(s[key]));
    if(typeof v==='number')validate(number(s[key]));
    if(point(v)&&key!=='guide'&&key!=='prey')validate(point(s[key]));
    if(v instanceof Map)validate(s[key] instanceof Map);
    if(v instanceof Set)validate(s[key] instanceof Set);
    if(key!=='guide'&&v&&typeof v==='object'){
      const index=initial.nodes.indexOf(v);
      if(index>=0)validate(s[key]===s.nodes[index]);
    }
  }
  if(s.prey)validate(enemies.has(s.prey)&&s.prey.trialMark);
  if(s.tiles)validate(number(s.grid.w)&&s.grid.w>0);
  if(s.aim)validate(s.links.includes(s.aim));
  if(s.blade)validate(s.links.includes(s.blade));
  if(s.cable)validate(s.links.includes(s.cable));
  if(s.brood)validate(s.brood.every(e=>enemies.has(e)&&e.queen));
  if(s.lastGate)validate(s.nodes.includes(s.lastGate));
  if(s.picked)validate(s.picked.every(n=>s.nodes.includes(n)));
  if(s.towers)validate(s.towers.every(n=>s.nodes.includes(n)));
  if(s.guide)validate(point(s.guide));
  for(const z of s.risks)if(z.marked)validate(z.marked instanceof Set);
  s.chapter=initial.chapter;
}
function restore(record){
  validate(dict(record)&&record.schema===schema&&integer(record.savedAt)&&record.savedAt>0);
  const {data,config:c,choices}=record;
  validate(dict(c)&&dict(data));
  const config=configuration(data,c);
  validate(c.pace===config.pace&&same(c.spells,config.spells)&&c.mode===config.mode&&c.chapter===config.chapter);
  basic(data,config,choices);
  // Never apply fields from storage to the Game prototype. A current start
  // supplies every legitimate top-level slot, pool, skill and rule object.
  const game=new engine.Game(0);
  game.start(config);
  const allowed=Object.keys(game).filter(k=>!excluded.has(k));
  validate(Object.keys(data).length===allowed.length&&allowed.every(k=>own(data,k)));
  for(const k of allowed)if(typeof game[k]==='number')validate(number(data[k])||k==='lastLevel'&&data[k]===-Infinity);
  for(const [k,v] of Object.entries(game.p))if(typeof v==='number')validate(number(data.p[k]));
  for(const key of Object.keys(game.stats))validate(number(data.stats[key]));
  validate(game.biome===data.biome);
  if(game.ledger){
    validate(dict(data.ledger)&&number(data.ledger.loss)&&number(data.ledger.peak));
    for(const row of Object.values(data.ledger.bySource))validate(number(row.damage)&&integer(row.kills));
  }
  // No top-level fields changed in 3.2. Older saves never ran an eclipse.
  const moon=data.ledger?.eclipse;
  if(game.pressure){
    validate(dict(moon)&&number(moon.next)&&['count','caught','escapes','streak','best'].every(k=>integer(moon[k])&&moon[k]>=0));
    const z=moon.active;
    if(z!==null){
      validate(point(z)&&[0,1,2].includes(z.kind)&&typeof z.spent==='boolean');
      validate(['angle','sin','cos','start','due','width','reach','haven','gap'].every(k=>number(z[k])));
      validate(z.width>0&&z.reach>z.haven&&z.haven>0&&z.gap>0&&z.start<z.due);
    }
  }else validate(moon===undefined);
  const entities=new Set(data.enemies);
  validate(entities.size===data.enemies.length&&new Set(data.enemies.map(e=>e.id)).size===entities.size);
  for(const e of entities){
    validate(point(e)&&integer(e.id)&&e.id>0&&e.id<data.nextId&&number(e.hp)&&number(e.speed)&&number(e.r));
    validate(number(e.vx)&&number(e.vy)&&number(e.damage)&&number(e.maxHp));
    validate(e.type==='melee'||e.type==='elite'||e.type==='ranged');
    if(e.giant&&data.trial?.id==='mother')e.regalia=data.trial.index;
    if(e.attack)validate(point(e.attack)&&number(e.attack.t)&&number(e.attack.dx)&&number(e.attack.dy));
  }
  for(const w of data.waves)validate(w.hit instanceof Set&&number(w.t));
  validate(data.crystals.every(c=>point(c)&&number(c.age)&&number(c.value)));
  validate(data.pools.every(p=>point(p)&&number(p.r)&&number(p.life)));
  validate(data.bottles.every(b=>point(b)&&number(b.t)&&number(b.duration)));
  checkArt(data);
  checkTrial(data.trial,game.trial,entities);
  for(const [i,s] of game.skills.entries()){
    s.cd=data.skills[i].cd;s.auto=data.skills[i].auto;
  }
  for(const key of allowed)if(key!=='skills')game[key]=data[key];
  const legal=new Map(game.upgradePool.map(u=>[u.id,u]));
  game.choices=choices.map(id=>legal.get(id));
  validate(game.choices.every(u=>u&&typeof u.apply==='function'));
  // Queued sounds, pickups and banners are UI notifications from a past
  // frame. Restore upgrade from state + choices, never replay old events.
  game.events.length=0;
  return {game,config,savedAt:record.savedAt};
}
async function read(){
  try{
    const data=await order('get');
    return data?restore(data):null;
  }catch{return null;}
}
async function write(game,config){
  try{
    if(!storage())return false;
    return await order('put',capture(game,config));
  }catch{return false;}
}
async function clear(){
  try{return await order('delete');}catch{return false;}
}
return {read,write,clear};
});
