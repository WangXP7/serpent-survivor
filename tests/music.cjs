'use strict';
// Route only the local game's music requests. No changes to the game clock,
// browser autoplay policy, audio output graph or operating system settings.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const server=require('../server.cjs');
const snap=p=>p.evaluate(()=>SerpentSound.snapshot());
async function open(b,intercept){
  const p=await b.newPage({viewport:{width:1280,height:768}});
  p.setDefaultTimeout(25000);
  await p.addInitScript(()=>{
    const media=AudioContext.prototype.createMediaElementSource;
    window.mediaEvents={fallback:0,failure:0};
    document.addEventListener('score-fallback',()=>mediaEvents.fallback++);
    document.addEventListener('music-failed',()=>mediaEvents.failure++);
    AudioContext.prototype.createMediaElementSource=function(el){
      window.testTrack=el;
      const source=media.call(this,el),meter=this.createAnalyser();
      meter.fftSize=2048;source.connect(meter);
      const data=new Float32Array(2048);
      window.rms=()=>{meter.getFloatTimeDomainData(data);return Math.sqrt(data.reduce((n,x)=>n+x*x,0)/data.length);};
      return source;
    };
  });
  await p.route('**/*.mp3',intercept);
  await p.goto('http://127.0.0.1:'+server.address().port+'/');
  await p.locator('#begin:enabled').waitFor();
  return p;
}
async function audible(p,id){
  await p.waitForFunction(id=>{
    const a=SerpentSound.snapshot();
    return a.score===id&&a.duration>600&&a.playing&&!a.loading&&!a.failure&&a.time>.25&&rms()>.001;
  },id);
}
async function withheld(b){
  let count=0;
  const p=await open(b,r=>{
    if(r.request().url().endsWith('orbits.mp3')&&++count===1)return;
    return r.continue();
  });
  try{
    await p.click('#sound');await p.click('[data-score="orbits"]');
    await p.waitForFunction(()=>SerpentSound.snapshot().loading&&SerpentSound.snapshot().score==='orbits');
    assert(!(await snap(p)).playing);
    assert((await p.locator('.song-credit').innerText()).includes('缓冲中'));
    await audible(p,'orbits');
    assert(count>=2);assert.equal((await p.evaluate(()=>mediaEvents.fallback)),0);
    assert.match(await p.locator('.song-credit').innerText(),/^原创配乐《霜星回响》$/);
    console.log('PASS 无响应的音乐请求自动恢复，缓冲状态与实际输出一致');
  }finally{await p.context().close();}
}
async function failed(b,both){
  let fail=true;
  const attempts={sanctum:0,orbits:0};
  const p=await open(b,r=>{
    const id=r.request().url().endsWith('orbits.mp3')?'orbits':'sanctum';
    attempts[id]++;
    if(fail&&(id==='sanctum'||both))return r.abort('connectionreset');
    return r.continue();
  });
  try{
    await p.click('#sound');
    if(both){
      await p.waitForFunction(()=>SerpentSound.snapshot().failure);
      assert(!(await snap(p)).playing);
      const n={...attempts};
      await p.waitForTimeout(1300);
      assert.deepEqual(attempts,n);
      assert.equal(n.orbits,3);
      assert.match(await p.locator('.song-credit').innerText(),/重试/);
    }else{
      await audible(p,'orbits');
      assert.match(await p.locator('.song-credit').innerText(),/霜星回响/);
    }
    assert.equal(attempts.sanctum,3);
    assert.deepEqual(await p.evaluate(()=>mediaEvents),{fallback:1,failure:Number(both)});
    assert.equal(await p.evaluate(()=>SerpentSound.preferences.scoreMode),'auto');
    fail=false;await p.click('[data-score="sanctum"]');await audible(p,'sanctum');
    assert.match(await p.locator('.song-credit').innerText(),/血誓与黎明/);
    console.log('PASS',both?'双曲失败后停止重试，手动选曲恢复':'首曲失败后切换副曲并保留偏好');
  }finally{await p.context().close();}
}
async function cancel(b){
  let count=0;
  const p=await open(b,r=>{
    if(r.request().url().endsWith('orbits.mp3')){count++;return;}
    return r.continue();
  });
  try{
    await p.click('#sound');await p.click('[data-score="orbits"]');
    await p.waitForFunction(()=>SerpentSound.snapshot().loading);
    await p.locator('#music').fill('0');
    const n=count;assert(n>=1);
    assert.match(await p.locator('.song-credit').innerText(),/静音/);
    await p.waitForTimeout(6100);
    assert.equal(count,n);assert(!(await snap(p)).playing);assert(!(await snap(p)).loading);
    await p.locator('#music').fill('74');await p.click('[data-score="sanctum"]');
    await audible(p,'sanctum');await p.click('#confirm');await p.click('#begin');
    await audible(p,'sanctum');await p.keyboard.press('p');await p.locator('#resume').waitFor();
    const paused=await snap(p);assert(!paused.playing&&!paused.loading);
    await p.waitForTimeout(5900);
    const s=await snap(p);assert.equal(s.time,paused.time);assert(!s.loading&&!s.failure);
    assert.deepEqual(await p.evaluate(()=>mediaEvents),{fallback:0,failure:0});
    await p.click('#resume');await audible(p,'sanctum');
    console.log('PASS 静音、切歌、暂停和继续不会遗留旧曲重试');
  }finally{await p.context().close();}
}
async function freeze(b){
  // A zero playback rate keeps the HTML media ready and the request open.
  // The regular combat clock must not mask the stopped audio clock.
  const p=await open(b,r=>r.continue());
  try {
    await p.click('[data-pace="classic"]');await p.click('#begin');
    await audible(p,'sanctum');
    await p.evaluate(()=>{
      window.reloads=0;
      testTrack.addEventListener('loadstart',()=>reloads++);
      testTrack.playbackRate=0;
    });
    await p.waitForFunction(()=>window.reloads>0,null,{timeout:12000});
    await p.evaluate(()=>{testTrack.playbackRate=1;});
    if((await p.evaluate(()=>serpentDemo.snapshot().state))==='upgrade')await p.keyboard.press('1');
    await audible(p,'sanctum');
    const drift=await p.evaluate(()=>Math.abs(serpentDemo.snapshot().time-testTrack.currentTime));
    assert(drift<1.15,'Audio desynchronised after recovery '+drift);
    console.log('PASS 已缓冲音频停止走时，战斗校时不掩盖停滞，恢复后与实战同步');
  }finally{await p.context().close();}
}
async function outage(b){
  let down=true;
  const requests={sanctum:0,orbits:0};
  const p=await open(b,r=>{
    if(!down)return r.continue();
    const id=r.request().url().endsWith('orbits.mp3')?'orbits':'sanctum';
    requests[id]++;
  });
  try{
    await p.click('#sound');
    await p.waitForFunction(()=>SerpentSound.snapshot().failure,null,{timeout:47000});
    assert.deepEqual(requests,{sanctum:3,orbits:3});
    assert.deepEqual(await p.evaluate(()=>mediaEvents),{fallback:1,failure:1});
    assert(!(await snap(p)).playing);
    down=false;await p.click('[data-score="auto"]');await audible(p,'sanctum');
    console.log('PASS 双曲持续无响应后有限重试，手动重新连接成功');
  }finally{await p.context().close();}
}
(async()=>{
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const b=await chromium.launch({headless:true,executablePath:process.env.SERPENT_BROWSER_PATH});
  try{
    if(process.argv.includes('--outage')){await outage(b);return;}
    await freeze(b);await withheld(b);await failed(b,false);await failed(b,true);await cancel(b);
  }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
