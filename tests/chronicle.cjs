'use strict';
// End fixtures force only the checkpoint moment and the final hit or win.
// The choices, input, skill effects, serialization, menu transitions and sound are real.
const path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const http=require('../server.cjs');
const {pathToFileURL}=require('node:url');
const out=process.env.SERPENT_TEST_DIR;
if(out)fs.mkdirSync(out,{recursive:true});
const snap=p=>p.evaluate(()=>serpentDemo.snapshot());
const shot=async(p,name)=>{if(out){await p.waitForTimeout(250);await p.screenshot({path:path.join(out,'log-'+name+'.png')});}};
const errors=[];
async function setup(b,url){
 const context=await b.newContext({viewport:{width:1866,height:892},deviceScaleFactor:1,hasTouch:true});
 const p=await context.newPage();
 p.setDefaultTimeout(20000);p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('ERR_ABORTED'))errors.push(e.text().slice(0,160))});
 await p.addInitScript(()=>{
   let api;Object.defineProperty(window,'Serpent',{configurable:true,get:()=>api,set:v=>{
    const C=v.Game;v.Game=class extends C{constructor(...args){super(...args);window.__run=this}};api=v;
   }});
   const method=AudioContext.prototype.createMediaElementSource;
   AudioContext.prototype.createMediaElementSource=function(m){
    const source=method.call(this,m),a=this.createAnalyser();a.fftSize=1024;source.connect(a);
    window.rms=()=>{const v=new Float32Array(1024);a.getFloatTimeDomainData(v);return Math.sqrt(v.reduce((n,x)=>n+x*x,0)/v.length);};return source;
   };
 });
 await p.goto(url);await p.locator('#begin:enabled').waitFor();
 return p;
}
async function checkSave(p){
 await p.click('#log');assert(await p.isVisible('.log-empty'));await p.keyboard.press('Escape');
 await p.click('#trials');await p.click('[data-mode="frost"]');await p.click('[data-chapter="0"]');await p.click('#trial-play');
 await p.click('[data-skill="poison"] .auto-btn');await p.waitForFunction(()=>serpentDemo.snapshot().time>.5);
 await p.keyboard.press('Escape');
 let q=await snap(p);assert.equal(q.skills[1].auto,false);assert.equal(q.audio.score,'orbits');
 await p.waitForFunction(async()=>!!(await SerpentResume.read()));
 await p.click('#home');await shot(p,'resume-title');
 await p.reload();await p.locator('#begin:enabled').waitFor();await p.locator('#continue-run').waitFor();await p.click('#continue-run');
 await p.locator('#resume').waitFor();let s=await snap(p);assert.equal(s.panel,'pause');assert.equal(s.time,q.time);assert.equal(s.skills[1].auto,false);
 assert.equal(s.trial.id,'frost');assert.equal(s.trial.value,q.trial.value);assert.deepEqual(s.spells.ids,q.spells.ids);
 await p.click('#resume');await p.waitForFunction(()=>serpentDemo.snapshot().state==='playing');
 await p.evaluate(()=>{__run.time=82;__run.lastLevel=20;__run.p.xp=__run.p.nextXp;});
 await p.locator('[data-choice="0"]').waitFor();
 const pending=await p.locator('[data-choice] b').allTextContents();
 await p.waitForFunction(async()=>(await SerpentResume.read())?.game.state==='upgrade');
 await p.reload();await p.locator('#begin:enabled').waitFor();await p.locator('#continue-run').waitFor();
 await p.click('#begin');await p.locator('#replace-run').waitFor();await p.keyboard.press('Escape');
 const build=await p.evaluate(()=>[SerpentLoadout.read(),document.querySelector('#loadout').textContent]);
 await p.click('#loadout');await p.click('[data-preset="4"]');await p.click('#accept-runes');await p.click('#dismiss');
 await p.keyboard.press('Escape');
 assert.deepEqual(await p.evaluate(()=>[SerpentLoadout.read(),document.querySelector('#loadout').textContent]),build);
 const chapter=await p.evaluate(()=>SerpentAtlas.current());
 await p.click('#trials');await p.click('[data-mode="beacon"]');await p.click('#trial-play');await p.click('#dismiss');
 assert.equal(await p.evaluate(()=>SerpentAtlas.current()),chapter);
 await p.keyboard.press('Escape');await p.locator('#continue-run').waitFor();
 const other=await p.context().newPage();
 await other.goto(p.url());await other.locator('#continue-run:enabled').waitFor();
 await p.bringToFront();
 await p.click('#continue-run');await p.locator('[data-choice="0"]').waitFor();assert.equal((await snap(p)).panel,'upgrade');
 assert.deepEqual(await p.locator('[data-choice] b').allTextContents(),pending);
 await p.keyboard.press('1');await p.waitForFunction(()=>serpentDemo.snapshot().time>82.2);
 await p.click('#pause');await p.click('#again');await p.keyboard.press('Escape');assert.equal((await snap(p)).panel,'pause');
 await p.click('#resume');
 await p.evaluate(()=>{__run.p.invuln=0;__run.hit(9999);});
 await p.locator('.results').waitFor();
 await p.waitForFunction(async()=>!(await SerpentResume.read()));
 await other.bringToFront();
 await other.locator('#continue-run').waitFor({state:'hidden'});
 await other.click('#log');assert.equal(await other.locator('.log-link').count(),1);
 await other.close();await p.bringToFront();
 await p.click('#report');assert.equal(await p.locator('.log-link').count(),1);
 await p.keyboard.press('Escape');assert.equal((await snap(p)).panel,'results');
 await p.click('#home');assert.equal(await p.locator('#continue-run').isVisible(),false);
 await p.reload();await p.locator('#begin:enabled').waitFor();await p.click('#log');assert.equal(await p.locator('.log-link').count(),1);
 await p.click('#replay');s=await snap(p);assert.equal(s.trial.id,'frost');assert.deepEqual(s.spells.ids,q.spells.ids);
 await p.waitForFunction(()=>serpentDemo.snapshot().time>2.8);
 await p.evaluate(()=>{__run.time=599.995;__run.nextElite=600;});
 await p.locator('#report').waitFor();await shot(p,'result');
 const z=await snap(p);assert.equal(z.state,'won');
 const sum=Object.values(z.ledger.bySource);
 assert(Math.abs(sum.reduce((n,v)=>n+v.damage,0)-z.stats.damage)<1e-4);
 assert.equal(sum.reduce((n,v)=>n+v.kills,0),z.stats.kills);
 await p.click('#report');
 assert.equal(await p.locator('.log-link').count(),2);
 assert.equal(await p.locator('.log-chart>div').count(),20);
 for(const [width,height] of [[1866,892],[1024,620],[768,1024],[390,844],[320,568],[568,320],[844,390]]){
   await p.setViewportSize({width,height});await shot(p,'report-'+width);
   const bad=await p.evaluate(()=>['#replay','#back-log','#dismiss','.log-view','.log-main','.log-modal'].filter(s=>{
    const e=document.querySelector(s),r=e.getBoundingClientRect();
    return r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||e.scrollWidth>e.clientWidth+3;
   }));
   assert.deepEqual(bad,[],'bad layout '+width+' '+bad);
   await p.tap('[data-log="1"]');await p.tap('[data-log="0"]');
 }
 await p.click('#back-log');await p.click('#home');
 console.log('PASS 刷新还原走位、冷却开关、升级卡序，放弃新局可返回，死亡清档，战报持久化和七种窗口');
}
async function scores(p){
 await p.setViewportSize({width:1866,height:892});
 await p.click('#sound');await p.waitForFunction(()=>window.rms?.()>.001);
 for(const id of ['orbits','sanctum','auto','orbits']){
  await p.click('[data-score="'+id+'"]');
  await p.waitForFunction(()=>window.rms?.()>.001&&serpentDemo.snapshot().audio.time>.23);
  const a=(await snap(p)).audio;
  assert.equal(a.score,id==='orbits'?'orbits':'sanctum');
  assert(a.duration>604&&a.duration<605&&a.playing&&!a.failure);
 }
 for (const [width,height] of [[1866,892],[320,568],[390,844],[568,320],[844,390]]){
  await p.setViewportSize({width,height});await shot(p,'settings-'+width);
  const hidden=await p.evaluate(()=>['#confirm','[data-score="auto"]','[data-score="orbits"]','#music','#effects'].filter(s=>{
    const b=document.querySelector(s),r=b.getBoundingClientRect();
    return r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight||!b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  }));
  assert(!hidden.length,'clipped settings '+width+' '+hidden.join(','));
 }
 await p.click('#confirm');await p.reload();await p.locator('#begin:enabled').waitFor();await p.click('#begin');
 await p.waitForFunction(()=>window.rms?.()>.001&&serpentDemo.snapshot().audio.score==='orbits');
 await p.click('#sound');await p.click('[data-score="auto"]');await p.click('#confirm');
 await p.waitForFunction(()=>window.rms?.()>.001&&serpentDemo.snapshot().audio.score==='sanctum');
 console.log('PASS 本地 HTTP 实测两套 BGM 解码、切换、保存、随场景与真实音频电平');
}
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.SERPENT_BROWSER_PATH});
 try{
  await new Promise(r=>http.listen(0,'127.0.0.1',r));
  const p=await setup(b,'http://127.0.0.1:'+http.address().port+'/');
  if(!process.argv.includes('--audio'))await checkSave(p);
  await scores(p);await p.context().close();
  if(process.argv.includes('--file')){
   const q=await setup(b,pathToFileURL(path.resolve(__dirname,'../index.html')).href);
   await checkSave(q);await q.context().close();
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close();http.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
