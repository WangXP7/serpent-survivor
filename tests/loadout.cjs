'use strict';
const fs=require('node:fs'),{chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const pagePath=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const outdir=process.env.SERPENT_TEST_DIR;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.SERPENT_BROWSER_PATH,headless:true});
 try {
  const p=await browser.newPage({viewport:{width:1866,height:892},deviceScaleFactor:1,offline:pagePath.startsWith('file'),hasTouch:true});
  const errors=[];
  p.setDefaultTimeout(17000);p.on('pageerror',m=>{errors.push(m.stack);console.log('page',m.message)});p.on('console',m=>{if(m.type()==='error'){errors.push([m.text(),m.location().url]);console.log('ERROR',m.text(),m.location().url)}})
  p.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ABORTED'))console.log(r.url(),r.failure())});
  await p.addInitScript(()=>{let api;Object.defineProperty(window,'Serpent',{configurable:true,get:()=>api,set:x=>{const C=x.Game; x.Game=class extends C{constructor(){super(1961);window.__run=this}};api=x}});
   const orig=AudioBufferSourceNode.prototype.start;
   window.fxoutputs=[];
   AudioBufferSourceNode.prototype.start=function(...args){const a=this.buffer;window.fxoutputs.push({t:args[1],duration:args[2],length:a?.duration});return orig.call(this,...args)}
  });
  const snap=()=>p.evaluate(()=>serpentDemo.snapshot()),click=s=>p.locator(s).click(),wait=ms=>p.waitForTimeout(ms);
  const out=async(n,w,h)=>{if(w)await p.setViewportSize({width:w,height:h});await wait(93);if(outdir){fs.mkdirSync(outdir,{recursive:true});await p.screenshot({path:path.join(outdir,'arsenal-'+n+'.png')})}};
  await p.goto(pagePath);await p.locator('#begin:enabled').waitFor();
  await out('title');await out('t320',320,568);await out('t568',568,320);await out('t390',390,844);
  await click('#loadout');await out('book390');await out('book844',844,390);await out('book1280',1280,720);await out('book',1920,955);
  await click('[data-preset="1"]');await click('[data-slot="1"]');await click('[data-rune="stasis"]');await click('#equip');
  await click('#accept-runes');const before=await snap();assert.deepEqual(before.spells.ids,['gravity','stasis','gale']);
  await p.keyboard.press('p');await click('#home');await p.reload();await p.waitForSelector('#begin:enabled');
  await click('#guide');await click('[data-jump="runes"]');await out('guide');
  await click('[data-jump="traits"]');await out('guide390',390,844);
  await click('#close-help');await click('#begin');await wait(100);
  assert.deepEqual((await snap()).spells.ids,before.spells.ids);
  await p.evaluate(()=>{window.__run.lastLevel=120});
  await out('fight390');await out('fight320',320,568);await out('fight844',844,390);
  await out('fight1366',1366,768);await out('fight',1920,947);
  await p.keyboard.press('p');await click('#again');
  await p.evaluate(()=>{__run.skills.slice(4).forEach(s=>s.cd=2.4)});
  for(const a of ['gravity','stasis','gale'])await click('[data-skill="'+a+'"] .auto-btn');
  // The test sets a relative cooldown after clicking restart. The first
  // browser frame may already have advanced the clock by more than 50 ms.
  await p.waitForFunction(()=>__run.state==='playing'&&__run.skills.slice(4).every(s=>!s.auto&&s.cd===0)
    &&!!__run.nearest(__run.p.x,__run.p.y,308));
  const manual=await snap();
  for(const a of ['3','4','5'])await p.keyboard.press(a);
  const s=await snap();assert(s.skills.slice(4).every(x=>!x.auto&&x.cd>0));assert.equal(s.audio.artsLoaded,true);
  for(const id of s.spells.ids)assert.equal(s.stats[id],manual.stats[id]+1,id+' must cast exactly once by hotkey');
  await p.waitForFunction(()=>serpentDemo.snapshot().state==='upgrade');
  await out('upgrade');let k=await p.evaluate(()=>window.__run.choices.findIndex(x=>x.icon!==x.id));
  await p.keyboard.press(''+(k+1));
  await p.evaluate(()=>{const g=__run,u=g.upgradePool.find(x=>x.id===Object.keys(g.build)[0]);g.choices=[u,g.upgradePool[0],g.upgradePool[1]];g.state='upgrade';g.emit('upgrade');});
  await p.waitForSelector('.awaken-choice');await out('awaken');await out('awaken390',390,844);
  await p.keyboard.press('1');assert((await snap()).spells.awakened.length===1);
  const sounds=await p.evaluate(()=>[fxoutputs.length,fxoutputs.filter(v=>v.length>16).length]);
  assert(sounds[0]>0&&sounds[1]>0);
  await p.keyboard.press('Escape');await click('#home');await click('#loadout');await click('[data-preset="4"]');await click('#accept-runes');
  assert.equal((await snap()).skills.length,4);assert.deepEqual(errors,[]);console.log('PASS',pagePath);
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
