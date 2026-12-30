'use strict';
// The UI test enters via the actual chapter menu. Small isolated time fixtures
// exercise each warning, last-hit and log path in one reproducible run.
const path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const server=require('../server.cjs');
const out=process.env.SERPENT_TEST_DIR,prior=process.env.SERPENT_COMPAT_DIR;
if(out)fs.mkdirSync(out,{recursive:true});
const snap=p=>p.evaluate(()=>serpentDemo.snapshot());
const shot=async(p,name)=>{if(out){await p.waitForTimeout(100);await p.screenshot({path:path.join(out,'moon-'+name+'.png')});}};
const errors=[];
const waitResume=p=>p.waitForFunction(async()=>!!(await SerpentResume.read()));
async function launch(b,url){
 const ctx=await b.newContext({viewport:{width:1866,height:892},deviceScaleFactor:1,hasTouch:true});
 const p=await ctx.newPage();
 p.setDefaultTimeout(22000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
 p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('ERR_ABORTED'))errors.push(e.text().slice(0,160))});
 await p.addInitScript(()=>{
   let api;Object.defineProperty(window,'Serpent',{configurable:true,get:()=>api,set:v=>{
     const C=v.Game;
     v.Game=class extends C{
       constructor(){super(7617)}
       update(...a){window.__active=this;return super.update(...a)}
       snapshot(...a){window.__active=this;return super.snapshot(...a)}
     };
     api=v;
   }});
 });
 await p.goto(url);await p.locator('#begin:enabled').waitFor();
 return p;
}
async function chapter(p,i){
 await p.click('#trials');await p.click('[data-mode="mother"]');await p.click('[data-chapter="'+i+'"]');
 await p.click('#trial-play');
 await p.waitForFunction(()=>serpentDemo.snapshot().time>.25);
}
async function testCompatibility(b,url){
 const p=await launch(b,url);
 const override=async r=>{
   const file=path.basename(new URL(r.request().url()).pathname)||'index.html';
   await r.fulfill({path:path.resolve(prior,file)});
 };
 const match=/\/(?:index\.html|\w[-\w]*\.(?:css|js))?(?:\?v=[0-9.]+)?$/;
 await p.route(match,async r=>{const u=new URL(r.request().url());if(u.pathname.slice(1).includes('/'))return r.continue();return override(r);});
 await p.reload();await p.locator('#begin:enabled').waitFor();
 assert((await p.locator('.title-foot').innerText()).includes('3.1'));
 await chapter(p,1);await p.waitForFunction(()=>serpentDemo.snapshot().time>2.65);
 await p.keyboard.press('p');await p.locator('#resume').waitFor();const before=await snap(p);await waitResume(p);
 await p.unroute(match);await p.reload();await p.locator('#continue-run:enabled').waitFor();
 await p.click('#continue-run');await p.locator('#resume').waitFor();const after=await snap(p);
 assert.equal(before.time,after.time);assert.equal(before.hp,after.hp);assert.deepEqual(before.skills,after.skills);
 assert.equal(after.trial.id,'mother');assert(!after.pressure);
 assert.equal(await p.evaluate(()=>__active.trial.brood.filter(q=>q.regalia===1).length),2);
 await p.click('#resume');await p.waitForFunction(t=>serpentDemo.snapshot().time>t+.2,before.time);
 await p.context().close();console.log('PASS 3.1 真实双冠存档跨版本读取、章节数据、形态与继续战斗');
}
async function desktop(p){
 await p.click('[data-pace="eclipse"]');await shot(p,'title');
 await p.click('#trials');await p.click('[data-mode="mother"]');await p.click('[data-chapter="1"]');
 assert(await p.isVisible('#moon-note'));await p.click('#trial-pace');
 assert(!await p.isVisible('#moon-note'));assert((await p.locator('#trial-pace').innerText()).includes('经典'));
 for(let i=0;i<3;i++)await p.click('#trial-pace');
 assert(await p.isVisible('#moon-note'));await shot(p,'chapter');await p.click('#trial-play');
 await p.evaluate(()=>{serpentDemo.snapshot();__active.p.nextXp=1e7;__active.p.invuln=55;__active.ledger.eclipse.next=200;});
 await p.locator('.crown-row').waitFor();
 const state=await snap(p);assert(state.pressure);assert.equal(state.pace,'eclipse');
 assert.equal(await p.locator('.crown-row meter:visible').count(),2);await shot(p,'queens');
 await p.evaluate(()=>{const g=__active;g.ledger.eclipse.next=g.time+.3});
 await p.waitForSelector('.moon-danger',{timeout:5000}).catch(async e=>{console.error(JSON.stringify(await snap(p)),errors);throw e});
 await shot(p,'cross');
 await p.keyboard.press('p');await p.locator('#resume').waitFor();
 const paused=await snap(p);const current=paused.ledger.eclipse.active;
 assert(!current.spent);await waitResume(p);
 await p.reload();await p.locator('#continue-run:enabled').waitFor();await p.click('#continue-run');await p.locator('#resume').waitFor();
 const after=await snap(p);assert.equal(after.time,paused.time);assert.deepEqual(after.ledger.eclipse,paused.ledger.eclipse);
 await p.click('#resume');await p.waitForFunction(()=>serpentDemo.snapshot().ledger.eclipse.caught===1);
 for(let k of [1,2]){
    await p.evaluate(()=>{const g=__active;g.ledger.eclipse.next=g.time+.1});
    await p.waitForFunction(k=>serpentDemo.snapshot().ledger.eclipse.active?.kind===k,k);
    if(k===1){
       await p.evaluate(()=>{const g=__active,z=g.ledger.eclipse.active;g.p.x=z.x;g.p.y=z.y;});
       await p.waitForSelector('.moon-shelter');
    }
    await shot(p,'pattern'+k);
    await p.waitForFunction(k=>{const m=serpentDemo.snapshot().ledger.eclipse;return m.caught+m.escapes===k+1;},k);
 }
 const done=await snap(p);assert.equal(done.ledger.eclipse.escapes,1);
 await p.evaluate(()=>{const g=__active;g.p.invuln=0;g.time=599.997;g.nextElite=600;});
 await p.waitForSelector('#report');await shot(p,'win');await p.click('#report');
 assert((await p.locator('.eclipse-tally').textContent()).includes('躲避 1 次'));
 assert((await p.locator('.log-title').textContent()).includes('蚀月'));await shot(p,'log');
 await p.click('#replay');const r=await snap(p);
 assert(r.pressure);assert.equal(r.trial.chapter,1);assert.equal(r.ledger.eclipse.count,0);
 await p.click('#pause');await p.click('#home');
 console.log('PASS 蚀月挑战、双冠血量、三种预警、刷新还原倒计时、结算战报、复战');
}
async function sizes(p){
 for(const [width,height] of [[1920,1080],[1366,740],[1024,620],[768,1024],[390,844],[360,640],[320,568],[844,390],[568,320]]){
   await p.setViewportSize({width,height});await p.tap('[data-pace="eclipse"]');
   const check=await p.locator('[data-pace="eclipse"]').evaluate(e=>{const b=e.getBoundingClientRect();return e.scrollWidth<=e.clientWidth+2&&b.x>=0&&b.right<=innerWidth});
   assert(check,'节奏按钮 '+width);
   await shot(p,'title'+width);await chapter(p,0);
   await p.evaluate(()=>{const g=__active;g.time=2.5;g.p.nextXp=1e7;g.ledger.eclipse.next=2.9});
   await p.locator('.crown-row').waitFor();await p.waitForSelector('.moon-danger');await shot(p,'size'+width);
   const bad=await p.evaluate(()=>{
     const trigger=document.querySelector('#trial-hud');
     const a=trigger.getBoundingClientRect();
     const bad=['.vitals','.map-box','.arena-head','.bottom','.tools','.kills'].filter(sel=>{
       const b=document.querySelector(sel).getBoundingClientRect();
       return Math.min(a.right,b.right)-Math.max(a.x,b.x)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1;
     });
     if(trigger.scrollWidth>trigger.clientWidth+2)bad.push('overflow');return bad;
   });
   assert.deepEqual(bad,[],'HUD '+width+' overlaps '+bad);
   await p.tap('#pause');await p.tap('#home');
 }
 console.log('PASS 九种横纵窗口的节奏选项、首领信息和陷阵预警');
}
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.SERPENT_BROWSER_PATH});
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port+'/';
  if(prior)await testCompatibility(b,url);
  const p=await launch(b,url);
  if(!process.argv.includes('--sizes'))await desktop(p);
  await sizes(p);await p.context().close();assert.deepEqual(errors,[]);
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
