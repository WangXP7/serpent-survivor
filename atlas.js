/* Chapter navigation, progress and HUD. No score is awarded until the
   simulation sends an end event. The adventure remains one enclosed arena. */
(function(root){
'use strict';
const {modes,status}=SerpentTrials, builds=SerpentBuilds, book=SerpentLoadout;
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const byId=id=>modes.find(m=>m.id===id);
const lands={moon:'血月回廊',lava:'熔火圣所',wild:'苍藤废庭',stars:'星穹神殿',ice:'霜晶王庭',storm:'雷鸣祭坛'};
const nums=['Ⅰ','Ⅱ','Ⅲ'];
const key='serpent-chapters-v1',valid=(n,hi=9999999)=>Number.isFinite(n)?Math.max(0,Math.min(hi,Math.floor(n))):0;
const count=modes.length*3, slot=(mode,c)=>modes.findIndex(m=>m.id===mode)*3+c;
const unpack=n=>[modes[Math.floor(n/3)],n%3];
const badge=(n,style='')=>'<i class="trial-sigil" aria-hidden="true" style="'+css(n)+style+'"></i>';
function css(n){return '--tx:'+(n%4)*100/3+'%;--ty:'+Math.floor(n/4)*50+'%;--sigil:'+modes[n].color+';';}
const blank=()=>({won:false,star:false,moon:false,time:0,kills:0,score:0,plays:0});
const clean=raw=>{
 const save={last:valid(raw?.last,count-1),records:{}};
 for(let j=0;j<count;j++){
   const r=raw?.records?.[j];
   if(!r||typeof r!=='object')continue;
   save.records[j]={won:r.won===true,star:r.star===true&&r.won===true,moon:r.moon===true&&r.won===true,time:valid(r.time,600),kills:valid(r.kills),score:valid(r.score),plays:valid(r.plays)};
 }
 return save;
};
let data=clean(),persistent=true;
const drafts=Object.create(null);
let trialPace=null;
function read(){
 try{const raw=localStorage.getItem(key);data=clean(raw?JSON.parse(raw):null);}catch{persistent=false;}
}
function save(){
 try{localStorage.setItem(key,JSON.stringify(data));persistent=true;}catch{persistent=false;}
}
read();
window.addEventListener('storage',e=>{if(e.key===key||!e.key){read();sync();}});
const record=j=>data.records[j]||blank();
const totals=()=>{
 const rr=Object.values(data.records);
 return {won:rr.filter(r=>r.won).length,stars:rr.filter(r=>r.star).length};
};
function next(j){
 for(let i=1;i<=count;i++){const k=(j+i)%count;if(!record(k).won)return k;}
 for(let i=1;i<=count;i++){const k=(j+i)%count;if(!record(k).star)return k;}
 return (j+1)%count;
}
function victory(g,win){
 const s=g.trial;if(!s)return;
 const n=slot(s.id,s.index),r=record(n);
 trialPace=g.pace;
 r.won||=win;
 r.star||=win&&s.achieved;
 r.moon||=win&&g.pressure;
 r.time=Math.max(r.time,Math.floor(g.time));r.kills=Math.max(r.kills,g.stats.kills);
 r.score=Math.max(r.score,Math.floor(s.score+1e-6));r.plays++;
 data.records[n]=r;data.last=win?next(n):n;
 save();sync();
}
function sync(){
 const v=totals();
 $('#trial-total').textContent=v.won?v.won+' / 36':'36 章';
 $('#trials').title='自由选章 · 已通关 '+v.won+' / 36 · 星印 '+v.stars;
}
function show({clock,glyph,icon,openModal,closeModal,pace,start,preferred}){
 const audio=SerpentSound;
 audio.startMixer();audio.play('select');
 let current=Number.isInteger(preferred)?preferred:data.last;
 let chosenPace=Number.isInteger(preferred)?(trialPace||pace):pace;
 const narrow=()=>matchMedia('(max-width: 880px), (max-height: 490px)').matches;
 const mark=n=>{const r=record(n);return r.star?'★':r.won?'◆':'◇';};
 const totalsNow=totals();
 const pickMode=n=>{
   if(Math.floor(current/3)===n)return current;
   const first=[0,1,2].find(i=>!record(n*3+i).won);
   return n*3+(first??[0,1,2].find(i=>!record(n*3+i).star)??0);
 };
 function draw(detail=false){
   openModal('atlas',`
    <button class="close" id="dismiss" title="关闭试炼" aria-label="关闭试炼">${icon('close')}</button>
    <header class="atlas-head">
      <div><div class="subtitle">THE TWELVE TRIALS</div><h2 id="dialog-title">十二试炼</h2></div>
      <p>每章生存 10 分钟即通关<br>同时完成挑战可获星印</p>
      <div class="atlas-totals"><span>通关 <b>${totalsNow.won} / 36</b></span><span>★ 星印 <b>${totalsNow.stars}</b></span></div>
    </header>
    <div class="atlas-grid" role="group" aria-label="任选一种试炼">
     ${modes.map((m,i)=>`<button class="atlas-tile" data-mode="${m.id}" style="${css(i)}" ${Math.floor(current/3)===i?'data-first':''}>
       <i class="atlas-paint" aria-hidden="true"></i>
       <span class="tile-awards" aria-hidden="true">${[0,1,2].map(j=>`<i class="${record(i*3+j).won?'achieved':''}">${mark(i*3+j)}</i>`).join('')}</span>
       <span class="tile-caption">${badge(i)}<span><b>${m.name}</b><small>${m.tag}</small></span></span>
     </button>`).join('')}
    </div>
    <section class="trial-panel" aria-label="章节内容"></section>`);
   $('#dismiss').onclick=()=>{
     if(narrow()&&$('#modal').classList.contains('detail-open'))return hide();
     closeModal('title');$('#trials').focus({preventScroll:true});
   };
   all('.atlas-tile').forEach((btn,i)=>{
     btn.setAttribute('aria-label',modes[i].name+'，'+modes[i].tag+'，通关 '+[0,1,2].filter(j=>record(i*3+j).won).length+' 章');
     btn.onclick=()=>{audio.play('select');current=pickMode(i);panel(true);};
   });
   panel(detail);
   if(!detail||!narrow())$('[data-mode][aria-pressed="true"]').scrollIntoView({block:'nearest'});
 }
 function hide(){
   $('#modal').classList.remove('detail-open');
   $('[data-mode][aria-pressed="true"]').focus();
   $('#dismiss').setAttribute('aria-label','关闭试炼');
 }
 function panel(detail,focusChapter=false){
   const [m,j]=unpack(current),n=modes.indexOf(m),c=m.chapters[j],r=record(current),rec=builds[m.id][j];
   const ids=drafts[current]||rec.ids;
   const suggested=ids.join()===rec.ids.join();
   const holder=$('.trial-panel');
   holder.style.cssText=css(n);
   $('#modal').classList.toggle('detail-open',detail);
   $('#dismiss').setAttribute('aria-label',detail&&narrow()?'回到全部试炼':'关闭试炼');
   all('.atlas-tile').forEach((b,i)=>b.setAttribute('aria-pressed',String(n===i)));
   holder.innerHTML=`
    <div class="trial-intro">
      <i aria-hidden="true" class="atlas-paint"></i>
      <button id="back-list" aria-label="全部试炼">‹ 全部试炼</button>
      <div>${badge(n)}<div><span>${m.tag}　·　${lands[c.biome]}</span><h3>${m.name}</h3></div></div>
    </div>
    <div class="chapter-tabs" role="group" aria-label="选择章节">
      ${m.chapters.map((it,k)=>`<button data-chapter="${k}" aria-pressed="${k===j}" aria-label="第${k+1}章 ${it.name}${record(n*3+k).star?' 已获星印':record(n*3+k).won?' 已通关':''}">
        <span>${nums[k]}${record(n*3+k).won?' '+mark(n*3+k):''}</span><b>${it.name}</b></button>`).join('')}
    </div>
    <div class="chapter-body" tabindex="0">
      <p class="chapter-rule">${c.rule}</p>
      <p id="moon-note" ${chosenPace==='eclipse'?'':'hidden'}>蚀月 · 高难度　离开红色陷阵，或进入青色圆心。每躲过一次恢复 9 能量。</p>
      <div class="trial-goal">★　${c.goal}</div>
      <div class="evolution">${c.evolution.split('，').map((t,i)=>`<span><b>0${(i+1)*3}:00</b>${t}</span>`).join('')}</div>
      <p class="chapter-best">走位提示　${c.tip}</p>
      ${!persistent?'<p class="chapter-highs">本次进度仅保留在当前页面</p>':r.plays?'<p class="chapter-highs">各项最高　'+clock(r.time)+' · '+c.label+' '+r.score+c.unit+' · '+r.kills+' 击败'+(r.moon?' · 蚀月已通关':'')+'</p>':''}
    </div>
    <div class="chapter-foot">
      <button id="trial-arts" aria-label="更换试炼秘术" title="${ids.map(id=>book.names[id].name).join('、')||'原初四技'}">
        <span>${(ids.length?ids:['tail']).map(id=>glyph(id)).join('')}</span>
        <b>${suggested?'推荐 · '+rec.name:book.describe(ids)}</b>${icon('cycle')}
      </button>
      <div class="trial-launch">
        <button id="trial-pace" class="${chosenPace==='eclipse'?'danger-pace':''}" title="切换节奏" aria-label="切换节奏，当前${Serpent.tempos[chosenPace].name}">${Serpent.tempos[chosenPace].name} ${icon('cycle')}</button>
        <button id="trial-play" class="primary">开始试炼</button>
      </div>
    </div>`;
   $('#back-list').onclick=hide;
   all('[data-chapter]').forEach((b,k)=>b.onclick=()=>{
     audio.play('select');current=n*3+k;panel(true,true);
   });
   $('#trial-pace').onclick=()=>{
     const order=['classic','rush','storm','eclipse'];
     chosenPace=order[(order.indexOf(chosenPace)+1)%order.length];
     const label=Serpent.tempos[chosenPace].name;
     $('#moon-note').hidden=chosenPace!=='eclipse';
     $('#trial-pace').classList.toggle('danger-pace',chosenPace==='eclipse');
     $('#trial-pace').innerHTML=label+' '+icon('cycle');
     $('#trial-pace').setAttribute('aria-label','切换节奏，当前'+label);
     audio.play('select');
   };
   $('#trial-arts').onclick=()=>{
     audio.play('click');
     book.editor({glyph,icon,openModal,source:ids,accept:'保留搭配',label:'试炼 · 秘术搭配',defaultIds:rec.ids,
       onCancel:()=>draw(true),onAccept:arr=>{drafts[current]=arr.slice();draw(true);}});
   };
   $('#trial-play').onclick=()=>{
     start({mode:m.id,chapter:j,spells:ids.slice(),pace:chosenPace});
   };
   if(detail&&(narrow()||focusChapter))$('[data-chapter][aria-pressed="true"]').focus({preventScroll:true});
 }
 draw(preferred!=null);
}

function setup(g){
 const s=g.trial,m=s&&byId(s.id),el=$('#trial-hud');
 el.hidden=!s;
 document.body.classList.toggle('trial-run',!!s);
 $('.map-box span').textContent=s?lands[g.biome]:'余烬圣所';
 if(!s)return;
 trialPace=g.pace;data.last=slot(s.id,s.index);drafts[data.last]=g.spells?.ids.slice()||[];save();
 $('#stage-label').textContent=m.name+' · '+nums[s.index];
 $('.run-status p').textContent=s.chapter.name+' · '+g.tempo.name;
 el.style.cssText=css(modes.indexOf(m));
 el.innerHTML=`${badge(modes.indexOf(m))}<div><b>${s.chapter.name}</b><span id="trial-score"></span></div>
   <div class="trial-bar"><i></i></div><p id="trial-hint"></p>
   ${s.id==='mother'?`<section class="crown-row" hidden><span>${['冰冕巢母','绯月双冠','熔心巢母'][s.index]}</span>
   ${[0,1].map(j=>`<meter aria-label="巢母生命 ${j+1}" min="0" max="1" value="1"></meter>`).join('')}<small></small></section>`:''}`;
}
function refresh(g,setText){
 const s=g.trial;if(!s)return;
 const v=status(g);
 if(s.id==='mother'){
   const row=$('.crown-row'),giants=s.brood.filter(q=>q.giant&&q.hp>0);
   row.hidden=!giants.length;
   if(!row.hidden){
     let total=0,max=0,j=0;
     for(const bar of row.querySelectorAll('meter')){
       const q=giants[j++];bar.hidden=!q;if(!q)continue;
       bar.value=Math.min(1,q.hp/q.maxHp);
       bar.title=Math.ceil(q.hp)+' / '+q.maxHp;
       total+=q.hp;max+=q.maxHp;
     }
     const remaining=Math.max(0,Math.ceil((s.bondUntil||0)-g.time));
     setText('.crown-row small',s.index===1&&giants.length===1&&remaining?'复生 '+remaining+'秒':Math.ceil(total/max*100)+'%');
   }
 }
 setText('#trial-score',(v.achieved?'★ ':'')+v.label+' '+v.value);
 setText('#trial-hint',v.hint||s.chapter.tip);
 $('.trial-bar i').style.transform='scaleX('+v.progress+')';
 $('#trial-hud').classList.toggle('earned',v.achieved);
 if(v.evolution)setText('.run-status p',v.evolution);
}
function info(g){
 const s=g.trial;if(!s)return '';
 const m=byId(s.id),c=s.chapter;
 return `<div class="pause-trial" style="${css(modes.indexOf(m))}"><h3>${m.name} · ${c.name}</h3>
   <p>${c.rule}</p><div class="trial-goal">★　${c.goal}　·　${status(g).value}</div>
   <div class="evolution">${c.evolution.split('，').map((t,i)=>`<span class="${i<s.stage?'active':''}"><b>0${(i+1)*3}:00</b>${t}</span>`).join('')}</div></div>`;
}
function summary(g,win){
 const s=g.trial;if(!s)return '';
 const rec=builds[s.id][s.index],c=s.chapter;
 return `<div class="trial-summary"><strong>${byId(s.id).name} · ${c.name}</strong>
 <span>${win?(s.achieved?'★ 已获星印':'◆ 已通关'):'未通关'}　${c.label} ${status(g).value}</span>
 ${win&&persistent?'':'<p>'+(persistent?rec.tip:'浏览器暂时无法保存进度')+'</p>'}</div>`;
}
root.SerpentAtlas={show,setup,refresh,info,summary,victory,sync,totals,current:()=>data.last};
})(window);
