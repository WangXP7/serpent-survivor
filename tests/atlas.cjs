'use strict';
/* All 36 chapters launch through the real controls. Only the two end-state
   fixtures use time and score injection, confined to the test environment. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {modes}=require('../trials.js'),builds=require('../trial-builds.js');
const out=process.env.SERPENT_TEST_DIR;
const errors=[];
if(out)fs.mkdirSync(out,{recursive:true});
const shot=async(p,id)=>{if(out){await p.waitForTimeout(240);await p.screenshot({path:path.join(out,'trials-'+id+'.png')});}};
const snap=p=>p.evaluate(()=>serpentDemo.snapshot());
const open=async(b)=>{
 const p=await b.newPage({viewport:{width:1866,height:892},deviceScaleFactor:1,hasTouch:true,offline:true});
 p.setDefaultTimeout(20000);
 p.on('pageerror',ex=>errors.push(ex.stack));
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200));});
 await p.addInitScript(()=>{
  let api;
  Object.defineProperty(window,'Serpent',{configurable:true,get:()=>api,set:value=>{
    const C=value.Game;value.Game=class extends C{constructor(){super(1119);window.__run=this;}};
    api=value;
  }});
 });
 await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 await p.locator('#trials:enabled').waitFor();
 return p;
};
async function chapters(p){
 const seen=new Set();
 await p.click('#trials');await shot(p,'atlas');
 assert.equal(await p.locator('[data-mode]').count(),12);
 for(const m of modes){
   await p.click('[data-mode="'+m.id+'"]');
   for(let j=0;j<3;j++){
     await p.click('[data-chapter="'+j+'"]');
     const c=m.chapters[j],r=builds[m.id][j];
     assert((await p.innerText('.chapter-rule')).includes(c.rule));
     assert((await p.innerText('.trial-goal')).includes(c.goal));
     assert.equal(await p.locator('.evolution span').count(),3);
     assert((await p.innerText('#trial-arts')).includes(r.name));
     await p.click('#trial-play');await p.waitForFunction(()=>serpentDemo.snapshot().time>.12);
     const t=await snap(p);assert.equal(t.trial.id,m.id);assert.equal(t.trial.chapter,j);
     assert.equal(t.trial.biome,c.biome);assert.equal(t.state,'playing');
     assert.deepEqual(t.spells.ids,r.ids);
     assert((await p.innerText('#trial-hud')).includes(c.name));
     assert((await p.innerText('#trial-score')).includes(c.label));
     if(j===0)await shot(p,m.id);
     await p.keyboard.press('Escape');assert.equal((await snap(p)).state,'paused');
     assert((await p.innerText('.pause-trial')).includes(c.rule));
     await p.click('#leave-trial');
     assert.equal(await p.locator('[data-mode][aria-pressed="true"]').getAttribute('data-mode'),m.id);
     assert.equal(await p.locator('[data-chapter][aria-pressed="true"]').getAttribute('data-chapter'),String(j));
     seen.add(c.name);
   }
 }
 assert.equal(seen.size,36);
 assert.equal(await p.evaluate(()=>SerpentAtlas.totals().won),0);
 console.log('PASS 12 种试炼、36 章逐一从实机选章进入，搭配、场景、规则、进度提示及暂停返回一致');
}
async function results(p){
 await p.click('[data-mode="gate"]');await p.click('[data-chapter="0"]');
 const base=await p.innerText('#trial-arts');
 await p.click('#trial-arts');await p.click('[data-preset="5"]');await p.keyboard.press('Escape');
 assert.equal(await p.innerText('#trial-arts'),base);
 await p.click('#trial-arts');await p.click('[data-preset="5"]');await p.click('#accept-runes');
 await p.click('#trial-pace');await p.click('#trial-play');await p.waitForFunction(()=>serpentDemo.snapshot().time>.1);
 let t=await snap(p);assert.equal(t.skills.length,4);assert.equal(t.pace,'storm');
 await p.keyboard.press('Escape');await p.click('#leave-trial');
 assert((await p.innerText('#trial-pace')).includes('狂潮'));assert((await p.innerText('#trial-arts')).includes('原初四技'));
 await p.click('#trial-play');await p.waitForFunction(()=>serpentDemo.snapshot().time>.1);
 await p.keyboard.press('Escape');await p.click('#again');await p.waitForFunction(()=>serpentDemo.snapshot().time>.1);
 t=await snap(p);assert.equal(t.trial.id,'gate');assert.equal(t.pace,'storm');assert.equal(t.skills.length,4);
 await p.evaluate(()=>{const g=window.__run;g.trial.achieved=true;g.trial.score=g.trial.target;g.p.invuln=0;g.hit(50000);});
 await p.locator('.results').waitFor();assert.equal((await snap(p)).state,'dead');
 assert.deepEqual(await p.evaluate(()=>SerpentAtlas.totals()),{won:0,stars:0});
 await p.click('#restart');await p.waitForFunction(()=>serpentDemo.snapshot().time>.1);
 await p.evaluate(()=>{const g=window.__run;g.trial.achieved=true;g.trial.score=g.trial.target;g.time=599.998;});
 await p.locator('.results').waitFor();await shot(p,'victory');
 assert.equal((await snap(p)).state,'won');
 assert.deepEqual(await p.evaluate(()=>SerpentAtlas.totals()),{won:1,stars:1});
 await p.click('#next');assert.equal(await p.locator('[data-chapter][aria-pressed="true"]').getAttribute('data-chapter'),'1');
 await p.keyboard.press('Escape');await p.reload();await p.locator('#trials:enabled').waitFor();
 assert.deepEqual(await p.evaluate(()=>SerpentAtlas.totals()),{won:1,stars:1});
 await p.click('#trials');assert.equal(await p.locator('[data-mode][aria-pressed="true"]').getAttribute('data-mode'),'gate');
 assert.equal(await p.locator('[data-chapter][aria-pressed="true"]').getAttribute('data-chapter'),'1');
 await p.keyboard.press('Escape');await p.click('#begin');
 t=await snap(p);assert.equal(t.trial,null);assert.equal(t.pace,'rush');assert.equal(t.skills.length,7);assert(!await p.isVisible('#trial-hud'));
 await p.click('#pause');await p.click('#home');
 console.log('PASS 放弃更换、手配、原初四技、节奏、重开、死亡不授星、胜利与选章、刷新存档、生存隔离');
}
async function sizes(p){
 for(const [width,height] of [[1920,1080],[1366,740],[1024,600],[768,1024],[390,844],[360,640],[320,568],[844,390],[568,320]]){
  await p.setViewportSize({width,height});await p.tap('#trials');await p.tap('[data-mode="ember"]');await p.tap('[data-chapter="2"]');
  for(const id of ['#trial-arts','#trial-play','#trial-pace','.chapter-tabs button[aria-pressed=true]']){
   const ok=await p.locator(id).evaluate(b=>{
    const r=b.getBoundingClientRect();
    return r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   });
   assert(ok,id+' hidden '+width);
  }
  if(width===390||width===568)await shot(p,'touch'+width);
  await p.tap('#trial-play');await p.waitForFunction(()=>serpentDemo.snapshot().time>.1);
  const clashes=await p.evaluate(()=>{
   const a=document.querySelector('#trial-hud').getBoundingClientRect();
   return ['.vitals','.map-box','.arena-head','.bottom','.tools','.kills'].filter(sel=>{
     const b=document.querySelector(sel).getBoundingClientRect();
     return Math.min(a.right,b.right)-Math.max(a.x,b.x)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1;
   });
  });
  assert.deepEqual(clashes,[],'Trial HUD overlaps '+clashes+' '+width+'x'+height);
  await p.tap('#pause');await p.tap('#home');
 }
 console.log('PASS 9 种窗口中试炼选章、触控和战场提示布局');
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.SERPENT_BROWSER_PATH});
 try{
   const p=await open(browser);
   if(!process.argv.includes('--sizes')){await chapters(p);await results(p);}
   await sizes(p);assert.equal(errors.length,0,errors.join('\n'));await p.close();
 }finally{await browser.close();}
})().catch(ex=>{console.error(ex);process.exitCode=1});
