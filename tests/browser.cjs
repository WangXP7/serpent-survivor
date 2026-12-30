'use strict';
// All scenario injection lives in this test process. The release only exposes a read-only snapshot.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const server=require('../server.cjs');
const out=process.env.SERPENT_TEST_DIR;
if(out)fs.mkdirSync(out,{recursive:true});
const filepath=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const executablePath=process.env.SERPENT_BROWSER_PATH;
const errors=[],requests=[],sizes=[];
const shot=async(page,name)=>{if(out){if(['04-choices','05-loss','06-win'].includes(name))await tick(page,16);await page.screenshot({path:path.join(out,name+'.png')});}};
const snapshot=page=>page.evaluate(()=>serpentDemo.snapshot());
const tick=(page,n=3)=>page.evaluate(count=>new Promise(ok=>{
 function frame(){if(--count<=0)ok();else requestAnimationFrame(frame);}
 requestAnimationFrame(frame);
}),n);
async function open(browser,online=false){
 const page=await browser.newPage({viewport:{width:1866,height:892},deviceScaleFactor:1,hasTouch:true,offline:!online});
 page.setDefaultTimeout(25000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^(http|https):/i.test(r.url())&&!r.url().startsWith('http://127.0.0.1:'))requests.push(r.url());});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,150));});
 await page.addInitScript(()=>{
   let lib;
   Object.defineProperty(window,'Serpent',{configurable:true,get:()=>lib,set:value=>{
     const Original=value.Game;
     value.Game=class extends Original{constructor(){super(7152);window.__run=this;}};
     lib=value;
   }});
   // Sample the actual media stream over HTTP without changing its path to the output.
   const ac=window.AudioContext.prototype, original=ac.createMediaElementSource;
   ac.createMediaElementSource=function(media){
     const stream=original.call(this,media);
     const meter=this.createAnalyser();meter.fftSize=1024;stream.connect(meter);
     window.measuredBgm=()=>{
       const data=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(data);
       return data.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
     };
     return stream;
   };
 });
 await page.goto(online?'http://127.0.0.1:'+server.address().port+'/':filepath);
 await page.locator('#begin:enabled').waitFor();
 assert.deepEqual(await page.evaluate(()=>[serpentDemo.snapshot().panel,serpentDemo.snapshot().time,serpentDemo.snapshot().audio.playing]),['title',0,false]);
 return page;
}
async function guide(page,from) {
 await page.locator('#help').click();
 const guide=await snapshot(page);
 assert.equal(guide.panel,'help');
 assert.equal(await page.locator('[data-guide-skill]').count(),16);
 assert.equal(await page.locator('[data-guide-upgrade]').count(),42);
 assert.equal(await page.locator('.beast').count(),3);
 assert(await page.evaluate(()=>{
   const art=Array.from(document.querySelectorAll('[data-guide-upgrade] .glyph:not(.rune)'));
   const frames=art.map(el=>getComputedStyle(el).backgroundPosition);
   const sheet=document.body.classList.contains('vector')?'glyphs.svg':'relics.webp';
   return new Set(frames).size===18&&art.every(el=>getComputedStyle(el).backgroundImage.includes(sheet));
 }),'18 unique upgrade illustrations in the guide');
 assert(await page.evaluate(()=>Serpent.upgrades.every(u=>
  document.querySelector('[data-guide-upgrade="'+u.id+'"]').textContent.includes(u.description)
  &&document.querySelector('[data-guide-upgrade="'+u.id+'"]').textContent.includes('/ '+u.max+' 层'))));
 for(const target of ['runes','traits','brood','arts']){
  await page.locator('[data-jump="'+target+'"]').click();await tick(page);
  assert(await page.evaluate(id=>{
    const r=document.getElementById(id).getBoundingClientRect();
    const b=document.querySelector('.help-content').getBoundingClientRect();
    return r.top>=b.top-3&&r.bottom<=b.bottom+3;
  },target),'Inaccessible guide tab '+target);
 }
 assert.equal((await snapshot(page)).time,guide.time);
 await page.keyboard.press('Escape');
 assert.equal((await snapshot(page)).panel,from);
}
async function layout(page,width,height){
 await page.setViewportSize({width,height});await tick(page,4);
 const data=await page.evaluate(()=>{
  const box=selector=>document.querySelector(selector).getBoundingClientRect();
  const hit=(a,b)=>a.width&&b.width&&(a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1);
  const required=['.vitals','.kills','.arena-head','.bottom','.tools','.map-box'];
  const clash=[];
  for(let i=0;i<required.length;i++)for(let j=i+1;j<required.length;j++){
    if(hit(box(required[i]),box(required[j])))clash.push([required[i],required[j]]);
  }
  const fonts=Object.fromEntries(['.skill-copy b','.auto-btn','.health-caption','.run-status p','.wave-info p']
    .map(selector=>[selector,parseFloat(getComputedStyle(document.querySelector(selector)).fontSize)]));
  const overflow=[...document.querySelectorAll('.skill-trigger,.auto-btn,.skill-copy b,.energy-label,.health-caption,.wave-info,.clock,.skills,.level-strip,.tools button,.kills,footer,.synergy,.run-status,.aside-footer')]
   .filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5||el.scrollWidth>el.clientWidth+3);})
   .map(el=>[el.className||el.tagName,el.scrollWidth,el.clientWidth,Math.round(el.getBoundingClientRect().right)]);
  return {width:innerWidth,height:innerHeight,clash,overflow,fonts,docW:document.documentElement.scrollWidth,docH:document.documentElement.scrollHeight,
    w:box('#game').width,h:box('#game').height,column:box('.battle-shell').width,scale:serpentDemo.snapshot().render.scale};
 });
 sizes.push(data);
 assert.equal(data.scale,Math.max(width>950?.75:.55,data.w/3200,data.h/2000));
 assert(data.w/data.scale<=3200.01&&data.h/data.scale<=2000.01,'Camera must stay inside the single map');
 assert(Math.abs(data.w-data.column)<2&&Math.abs(data.h-height)<2);
 assert(data.docW<=width+1&&data.docH<=height+1);
 if(width>=1200){
  assert(data.fonts['.skill-copy b']>=14.3);
  assert(data.fonts['.auto-btn']>=11.7&&data.fonts['.health-caption']>=13&&data.fonts['.run-status p']>=13);
 }
 if(data.clash.length||data.overflow.length)console.warn('Layout',JSON.stringify(data));
}
async function touchMove(page) {
 const protocol=await page.context().newCDPSession(page);
 const start=await snapshot(page);
 const touch=(type,x,y)=>protocol.send('Input.dispatchTouchEvent',{type,touchPoints:x===undefined?[]:[{x,y,id:1,radiusX:5,radiusY:5}]});
 await touch('touchStart',140,500);await touch('touchMove',206,500);
 await page.waitForFunction(x=>serpentDemo.snapshot().x>x+27,start.x);
 await page.evaluate(()=>{const g=window.__run;g.p.xp=g.p.nextXp;g.levelUp();});
 await page.locator('[data-choice="2"]').waitFor();
 const paused=await snapshot(page);await page.keyboard.press('3');
 await page.waitForFunction(x=>serpentDemo.snapshot().x>x+16,paused.x,{timeout:3000});
 await touch('touchEnd');await tick(page);
 const x=(await snapshot(page)).x;await tick(page,5);
 assert.equal((await snapshot(page)).x,x,'Touch release stops movement');
 assert.equal(await page.locator('#touch-stick').isVisible(),false);
 await protocol.detach();
}
async function painted(page,enabled) {
 await page.locator('[data-paint="'+enabled+'"]').click();
 await page.locator('[data-paint="'+enabled+'"][aria-pressed="true"]:enabled').waitFor();
 assert.equal((await snapshot(page)).render.artStyle,enabled?'painted':'vector');
}
async function offline(browser){
 const page=await open(browser);
 await shot(page,'01-title');
 assert.equal(await page.locator('[data-pace="rush"]').getAttribute('aria-pressed'),'true');
 await page.click('[data-pace="classic"]');
 await page.evaluate(()=>localStorage.setItem('serpent-arts-v1','[]'));
 await page.reload();await page.locator('#begin:enabled').waitFor();
 await guide(page,'title');
 await page.click('#begin');await page.waitForFunction(()=>serpentDemo.snapshot().time>.2);
 const a=await snapshot(page);
 assert.deepEqual(a.map,{width:3200,height:2000});assert.equal(a.render.scale,.75);
 assert.equal(a.render.artStyle,'painted');
 assert(a.skills.every(s=>s.auto));
 await page.keyboard.down('d');
 await page.waitForFunction(x=>serpentDemo.snapshot().x>x+45,a.x);await page.keyboard.up('d');
 assert.equal((await snapshot(page)).camera.width,a.camera.width);
 await page.waitForFunction(()=>serpentDemo.snapshot().audio.effectsLoaded&&serpentDemo.snapshot().audio.time>0);
 await page.keyboard.press('Escape');
 const paused=await snapshot(page);
 assert.equal(paused.state,'paused');assert(!paused.audio.playing);
 await page.click('#pausehelp');await page.click('#close-help');
 assert.equal((await snapshot(page)).panel,'pause');
 await page.click('#pauseaudio');
 await painted(page,false);await page.click('#confirm');
 assert.equal((await snapshot(page)).panel,'pause');
 assert.equal((await snapshot(page)).time,paused.time);
 await page.click('#resume');
 await page.click('[data-skill="poison"] .auto-btn');
 assert.equal((await snapshot(page)).skills[1].auto,false);
 await page.click('[data-skill="poison"] .auto-btn');
 await guide(page,'battle');
 await page.click('#sound');await painted(page,true);await page.click('#confirm');
 assert.equal((await snapshot(page)).panel,'battle');
 await page.waitForFunction(()=>{const s=serpentDemo.snapshot();return s.stats.tail&&s.stats.curse&&s.stats.poisonCasts;});
 await shot(page,'02-battle');
 await page.keyboard.press('Escape');await page.click('#again');
 for(const [w,h] of [[1920,947],[1866,892],[1920,1080],[2560,1440],[3440,1440],[3840,2160],[1600,900],[1366,768],[1280,720],[1121,700],[1024,768],[951,650],[911,622],[844,390],[768,1024],[720,632],[600,800],[568,320],[412,915],[390,844],[360,740],[320,568]]){
  await layout(page,w,h);
  if(w===3840)await guide(page,'battle');
 }
 await page.setViewportSize({width:390,height:844});await tick(page);
 await guide(page,'battle');await touchMove(page);
 await shot(page,'03-touch');
 await page.setViewportSize({width:1280,height:720});await tick(page);
 await page.keyboard.press('p');await page.click('#again');
 // Discrete scenarios with the same production engine and controls.
 await page.keyboard.down('d');
 await page.evaluate(()=>{const g=window.__run;g.p.xp=g.p.nextXp;g.levelUp();});
 await page.locator('[data-choice="2"]').waitFor();
 const lv=await snapshot(page);
 assert.equal(lv.panel,'upgrade');assert.equal(lv.audio.playing,false);
 await shot(page,'04-choices');
 await page.keyboard.press('2');
 await page.waitForFunction(x=>serpentDemo.snapshot().x>x+22,lv.x);
 await page.keyboard.up('d');
 assert.equal(Object.keys((await snapshot(page)).build).length,1);
 await page.click('[data-skill="legion"] .auto-btn');
 await page.evaluate(()=>{const g=window.__run;g.skills[3].cd=0;g.p.energy=100;});
 await page.keyboard.press('Space');const summon=await snapshot(page);
 assert.equal(summon.stats.legion,1);assert(summon.energy<90);
 await page.keyboard.press('Space');assert.equal((await snapshot(page)).stats.legion,1);
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 await page.locator('#resume').waitFor();assert(!(await snapshot(page)).audio.playing);
 assert.equal(await page.locator('#notice.visible').count(),0,'Skill error must not obscure a dialog');
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.click('#resume');
 await page.evaluate(()=>{const g=window.__run;g.p.invuln=0;g.hit(9999);});
 await page.locator('#restart').waitFor();assert.equal((await snapshot(page)).state,'dead');
 await shot(page,'05-loss');await page.click('#restart');
 const fresh=await snapshot(page);
 assert.equal(fresh.level,1);assert.equal(fresh.hp,120);assert.equal(fresh.stats.kills,0);
 await page.evaluate(()=>{const g=window.__run;g.time=599.98;g.nextElite=600;g.update(.05);});
 await page.locator('#restart').waitFor();
 assert.equal((await snapshot(page)).state,'won');
 assert((await page.locator('#modal h2').textContent()).includes('余烬不灭'));
 await shot(page,'06-win');await page.click('#home');
 assert((await page.textContent('#title-record')).includes('10:00'));
 await page.click('#begin');
 await page.setViewportSize({width:1866,height:892});await tick(page);
 const pressure=await page.evaluate(async()=>{
    const g=window.__run;g.time=550;g.phase=3;g.nextElite=600;g.enemies=[];
    // Keep fixture active so a level-up modal cannot distort frame measurements.
    g.p.nextXp=100000;g.p.maxHp=1000;g.p.hp=1000;
    g.pools=[];g.bottles=[];g.crystals=[];g.effects=[];
    for(const s of g.skills){s.auto=false;s.cd=0;}
    const b=g.bounds();
    for(let i=0;i<850;i++){
      const x=b.x+62+(i%34)*(b.width-124)/33,y=b.y+60+Math.floor(i/34)*(b.height-120)/24;
      g.spawn(i%100===0?'elite':i%5===0?'ranged':'melee',{x,y});
    }
    g.cast('poison');g.cast('curse');g.cast('tail');
    const samples=[];let last=0,peak=0;
    while(samples.length<150){
      if(g.state!=='playing')throw new Error('Density fixture interrupted by '+g.state);
      const t=await new Promise(ok=>requestAnimationFrame(ok));
      if(last)samples.push(t-last);
      last=t;peak=Math.max(peak,serpentDemo.snapshot().render.drawnEnemies);
    }
    samples.sort((a,b)=>a-b);
    return {input:850,peak,median:Math.round(samples[75]),p95:Math.round(samples[142]),max:Math.round(samples.at(-1))};
 });
 assert(pressure.peak>=830);
 await shot(page,'07-density');
 console.log('PASS 离线操作、图鉴、暂停、触控移动、画风、重开、两种结局、压力场景',JSON.stringify(pressure));
 await page.close();
 return pressure;
}
// Hold the simulation only while checking settled HUD geometry. The production
// refresh loop, CSS transitions, meter attributes and skill slots stay active.
async function meterGeometry(page) {
 await page.evaluate(()=>{
   const g=window.__run;
   g.update=()=>{};
   Object.assign(g.p,{hp:60,maxHp:120,energy:0,xp:25,nextXp:100});
   g.skills.forEach((s,i)=>{s.cd=s.base*g.p.haste*[0,.25,.5,1,1.3,.75,0][i];});
 });
 for(const [width,height,reduced] of [[1866,892,false],[390,844,true]]){
   await page.setViewportSize({width,height});
   await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
   if(reduced)await page.evaluate(()=>{
     const g=window.__run;
     Object.assign(g.p,{hp:120,energy:100,xp:127});
     g.skills.forEach((s,i)=>{s.cd=i===0?s.base*g.p.haste:0;});
   });
   await page.waitForFunction(want=>document.querySelector('#energy-bar').parentElement.getAttribute('aria-valuenow')===want,reduced?'100':'0');
   await page.evaluate(()=>Promise.all([...document.querySelectorAll('.track i,.cool-mask')].flatMap(el=>el.getAnimations().map(a=>a.finished.catch(()=>{})))));
   const values=await page.evaluate(()=>{
     const bars=['hp','energy','xp'].map(id=>{
       const bar=document.getElementById(id+'-bar'),rect=bar.parentElement;
       const scale=new DOMMatrix(getComputedStyle(bar).transform).a;
       return [Math.round(100*scale),+rect.getAttribute('aria-valuenow')];
     });
     const masks=[...document.querySelectorAll('.skill-trigger .cool-mask')].map(el=>{
       const r=el.getBoundingClientRect(),button=el.parentElement.getBoundingClientRect();
       if(!button.height||Math.abs(r.bottom-button.bottom+4)>1.5)throw Error('Cooldown mask escaped its slot');
       return Math.round(r.height/button.height*100/.87);
     });
     return {bars,masks};
   });
   assert.deepEqual(values.bars,reduced?[[100,120],[100,100],[100,100]]:[[50,60],[0,0],[25,25]]);
   assert.deepEqual(values.masks,reduced?[100,0,0,0,0,0,0]:[0,25,50,100,100,75,0]);
 }
 console.log('PASS 桌面与窄屏生命、能量、满经验、七技能冷却遮罩及减少动态');
}
async function http(browser){
 const page=await open(browser,true);
 await page.click('#sound');await page.waitForFunction(()=>window.measuredBgm?.()>.001);
 await page.locator('#music').fill('0');await page.locator('#effects').fill('29');
 await page.locator('#numbers').uncheck();
 await page.locator('#confirm').click();
 await page.reload();await page.locator('#begin:enabled').waitFor();
 await page.click('#begin');await page.waitForFunction(()=>serpentDemo.snapshot().time>.55);
 const muted=await snapshot(page);assert.equal(muted.audio.music,0);assert(!muted.audio.playing);
 assert.equal(muted.audio.effects,29);
 await page.click('#sound');assert.equal(await page.locator('#numbers').isChecked(),false);
 await page.locator('#music').fill('72');await page.locator('#numbers').check();await page.click('#confirm');
 await page.waitForFunction(()=>window.measuredBgm?.()>.002&&serpentDemo.snapshot().audio.time>.45);
 const resumed=await snapshot(page);assert(!resumed.audio.failure);assert(resumed.audio.duration>604&&resumed.audio.duration<605);
 await page.keyboard.press('Escape');const stopped=await snapshot(page);
 await tick(page,12);assert.equal((await snapshot(page)).time,stopped.time);assert.equal((await snapshot(page)).audio.playing,false);
 await page.click('#resume');await page.waitForFunction(()=>window.measuredBgm?.()>.001);
 await page.click('#sound');await painted(page,false);await page.click('#confirm');
 await page.reload();await page.locator('#begin:enabled').waitFor();assert.equal((await snapshot(page)).render.artStyle,'vector');
 await page.click('#sound');await painted(page,true);await page.click('#confirm');
 await page.click('#begin');await page.waitForFunction(()=>window.measuredBgm?.()>.001);
 const final=await snapshot(page);assert.equal(final.render.artStyle,'painted');
 await meterGeometry(page);
 await page.close();
 console.log('PASS 网页资源、配乐电平、静音、恢复、设置保存、两套画风切换');
 return {musicDuration:resumed.audio.duration,measuredOutput:true,rememberedOptions:true};
}
(async()=>{
 const browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{})});
 try{
   const pressure=await offline(browser);
   await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
   const streamed=await http(browser);
   const report={pressure,streamed,sizes,errors,requests};
   if(out)fs.writeFileSync(path.join(out,'browser-results.json'),JSON.stringify(report,null,2));
   assert.equal(errors.length,0,errors.join('\n'));
   assert.equal(requests.length,0,'External resources '+requests.join(', '));
   assert.equal(sizes.filter(v=>v.clash.length||v.overflow.length).length,0,'Layouts with overlap or overflow');
   console.log('PASS',sizes.length,'种屏幕尺寸，无界面重叠、外链请求或页面错误');
 }finally{
   if(server.listening)server.close();
   await browser.close();
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
