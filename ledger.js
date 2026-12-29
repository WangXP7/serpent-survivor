/* Local battle history. Only whitelisted IDs and bounded numbers reach the UI.
   Damage credits come from the same HP deltas used to resolve combat. */
(function(root){
 'use strict';
 const {modes}=SerpentTrials,arts=SerpentSpells.list,allUp=[...Serpent.upgrades,...SerpentSpells.upgrades];
 const version='serpent-log-v1';
 const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
 const ids=new Set(arts.map(u=>u.id)), artNames=Object.fromEntries(arts.map(u=>[u.id,u.name]));
 const labels={tail:'尾击',poison:'毒瓶',blast:'腐毒共鸣',legion:'蛇人召集',trial:'试炼机关',eclipse:'蚀月陷阵',other:'其他伤害',...artNames};
 const colors=['#71e4cf','#e6b570','#d490fd','#a4d37d','#9ab4ff','#e78470','#8bdfed','#f5be93','#c3ccb5'];
 const whitelisted=(n,cap=1e10)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(cap,n)):0;
 const num=(n,max)=>Math.floor(whitelisted(n,max));
 const clean=(r)=>{
   if(!r||typeof r!=='object'||!Object.hasOwn(Serpent.tempos,r.pace)||!(r.time>=0))return null;
   const mode=modes.find(m=>m.id===r.mode),chapter=num(r.chapter,2);
   const cleanIDs=rows=>Array.isArray(rows)?[...new Set(rows.filter(v=>ids.has(v)))].slice(0,3):[];
   const damage={};
   for(const key of Object.keys(labels)){
     const d=r.damage?.[key];
     if(d&&whitelisted(d.damage)>0)damage[key]={damage:whitelisted(d.damage),kills:num(d.kills)};
   }
   const build={};for(const u of allUp){const n=num(r.build?.[u.id],u.max);if(n)build[u.id]=n;}
   return {date:num(r.date,1e13),mode:mode?.id||'',chapter,pace:r.pace,win:r.win===true,
     star:!!mode&&r.win===true&&r.star===true,points:num(r.points),time:whitelisted(r.time,600),
     skills:cleanIDs(r.skills),awakened:cleanIDs(r.awakened),
     kills:num(r.kills),elites:num(r.elites),combos:num(r.combos),hits:num(r.hits),damage,build,
     stages:Array.isArray(r.stages)?r.stages.slice(0,20).map(v=>num(v)):[],level:num(r.level,999),
     peak:num(r.peak),loss:num(r.loss),max:num(r.max),heal:num(r.heal),blocks:num(r.blocks),curses:num(r.curses),
     firstKill:whitelisted(r.firstKill,600),firstLevel:whitelisted(r.firstLevel,600),total:whitelisted(r.total),
     pressure:r.pace==='eclipse',escapes:num(r.escapes),caught:num(r.caught),streak:num(r.streak)};
 };
 let rows=[],storage=true,summary={matches:0,wins:0,kills:0,elapsed:0,elites:0};
 function read(){
   try{
     const raw=JSON.parse(localStorage.getItem(version));
     if(!raw){rows=[];for(const k of Object.keys(summary))summary[k]=0;return;}
     rows=(Array.isArray(raw.rows)?raw.rows:[]).map(clean).filter(Boolean).slice(0,24);
     for(const k of Object.keys(summary))summary[k]=num(raw.summary?.[k],1e13);
   }catch{storage=false;}
 }
 read();
 function add(g,win){
   if(storage)read();
   const {stats:s,ledger:l,trial:t,p}=g;
   const record=clean({pace:g.pace,mode:t?.id,chapter:t?.index,points:Math.floor((t?.score||0)+1e-6),star:t?.achieved,
     date:Date.now(),win,time:g.time,level:p.level,skills:g.spells?.ids,build:g.build,
     awakened:g.spells?.ids.filter(id=>SerpentSpells.awakened(g,id)),
     damage:l.bySource,total:s.damage,kills:s.kills,elites:s.elites,combos:s.combos,hits:s.hits,peak:l.peak,
     stages:l.stages,loss:l.loss,max:p.maxHp,heal:g.spells?.stats?.siphon?.healed,blocks:g.spells?.stats?.ward?.blocks,
     firstKill:l.firstKill,firstLevel:l.firstLevel,curses:s.curse,pressure:g.pressure,escapes:l.eclipse?.escapes,caught:l.eclipse?.caught,streak:l.eclipse?.best});
   if(!record)return;
   rows.unshift(record);if(rows.length>24)rows.length=24;
   summary.matches++;summary.wins+=Number(win);summary.elapsed+=Math.floor(g.time);summary.kills+=s.kills;summary.elites+=s.elites;
   try{localStorage.setItem(version,JSON.stringify({rows,summary}));storage=true;}catch{storage=false;}
 }
 const modeOf=r=>modes.find(m=>m.id===r.mode);
 const name=r=>r.mode?modeOf(r).name+' · '+modeOf(r).chapters[r.chapter].name:'余烬圣所 · 生存';
 const result=r=>r.star?'★ 星印':r.win?'通关':'力竭';
 const pad=n=>String(n).padStart(2,'0');
 const timestamp=time=>{const d=new Date(time);return pad(d.getMonth()+1)+'/'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());};
 function display({openModal,clock,glyph,icon,format,onClose,onReplay}){
   if(storage)read();
   const s=summary;
   const headline=[['完成对局',s.matches],['通关',s.wins],['总击败',format(s.kills)],['累计战斗',Math.floor(s.elapsed/3600)+'时'+pad(Math.floor(s.elapsed/60)%60)+'分']];

   openModal('log',`<button class="close" id="dismiss" title="返回" aria-label="返回">${icon('close')}</button>
     <header class="log-head"><div><div class="subtitle">CHRONICLE</div><h2 id="dialog-title">圣所战绩</h2></div>
       <div class="lifetime">${headline.map(([label,value])=>`<span>${label}<b>${value}</b></span>`).join('')}</div>
     </header>
     ${rows.length?`<div class="log-main">
      <nav class="log-nav" aria-label="最近对局">
        ${rows.map((r,i)=>`<button class="log-link" data-log="${i}" ${i===0?'data-first':''}>
         <span><strong class="${r.win?'gold':''}">${result(r)}</strong> ${timestamp(r.date)}　${clock(r.time)}</span>
         <b>${r.pressure?'☾ ':''}${name(r)}</b></button>`).join('')}
      </nav>
      <div class="log-view" tabindex="0"></div>
     </div>`:`<div class="log-empty">${glyph('victory')}<h3>第一场战斗等你落笔</h3>
       <p>首次通关或力竭后，可在这里查看伤害来源、击败节奏、觉醒和强化。</p>
       <p>之前版本的星印与最佳时间仍会保留。</p></div>`}
     <div class="log-foot"><p class="${storage?'':'unsaved'}">${storage?'在此浏览器保存最近 24 局详情':'未能保存战绩，当前记录仅在页面内可用'}</p>
       <button class="secondary" id="back-log">返回</button>
       ${rows.length?'<button class="primary" id="replay">按此搭配再战</button>':''}</div>`);
   $('#dismiss').onclick=$('#back-log').onclick=onClose;
   if(!rows.length)return;
   function fill(index){
     const r=rows[index],t=$('.log-view');
     for(const b of all('[data-log]'))b.setAttribute('aria-pressed',String(+b.dataset.log===index));
     const breakdown=Object.entries(r.damage).sort((a,b)=>b[1].damage-a[1].damage);
     const stages=Array.from({length:20},(_,i)=>Math.max(0,(r.stages[i]||0)-(r.stages[i-1]||0)));
     const highest=Math.max(1,...stages),c=modeOf(r)?.chapters[r.chapter];
     const fields=[['击败',format(r.kills)],['精英',r.elites],['联动爆炸',r.combos],['受击',r.hits],['总伤害',format(r.total)]];
     t.innerHTML=`<div class="log-title"><h3>${name(r)}</h3><span>${Serpent.tempos[r.pace].name}${r.pressure?' · 高难':''}　LV.${r.level}</span></div>
       ${c?`<p class="log-objective">${result(r)}　${c.label} ${r.points}/${c.target}${c.unit}　·　${c.goal}</p>`:''}
       <div class="log-cells">${fields.map(([label,value])=>`<span>${label}<b>${value}</b></span>`).join('')}</div>
       <div class="log-section"><h4>伤害来源</h4><small>实际扣血占比　·　最后一击</small></div>
       <div class="log-table">
        ${breakdown.map(([id,row],i)=>{
          const ratio=Math.min(1,row.damage/Math.max(r.total,.00001));
          return `<div class="log-source" style="--shade:${colors[i%colors.length]}">
            <span>${glyph(id==='trial'||id==='other'||id==='eclipse'?'sigil':id,id==='blast')}${labels[id]}</span>
            <i title="${Math.round(row.damage).toLocaleString('zh-CN')} 点伤害"><em style="width:${ratio*100}%"></em></i>
            <b>${ratio<.001?'＜0.1':(ratio*100).toFixed(1)}%</b><b>${format(row.kills)}</b></div>`;
        }).join('')||'<p>本局尚未造成伤害</p>'}
       </div>
       <p class="log-support">施咒 ${r.curses} 次　·　损失生命 ${r.loss}${r.heal?'　·　血契恢复 '+r.heal:''}${r.blocks?'　·　格挡 '+r.blocks+' 次':''}</p>
       ${r.pressure?'<p class="eclipse-tally">躲避 '+r.escapes+' 次　·　踏入红区 '+r.caught+' 次　·　最长连避 '+r.streak+' 次</p>':''}
       <div class="log-section"><h4>每 30 秒击败</h4><small>最高 ${Math.max(...stages)}　·　敌群峰值 ${r.peak}</small></div>
       <div class="log-chart" aria-label="各段击败数">
         ${stages.map((n,i)=>`<div title="${clock(i*30)} 至 ${clock(i*30+30)}　${n} 只" aria-label="第${i+1}段 ${n}只"><i style="height:${n/highest*100}%"></i></div>`).join('')}
       </div><div class="log-axis"><span>00:00</span><span>05:00</span><span>10:00</span></div>
       <div class="log-section"><h4>秘术与强化</h4><small>觉醒 ${r.awakened.length} / ${r.skills.length}</small></div>
       <div class="log-spells">${r.skills.map(id=>`<span class="${r.awakened.includes(id)?'awake':''}">${glyph(id)}${artNames[id]}${r.awakened.includes(id)?' · 觉醒':''}</span>`).join('')||'原初四技'}</div>
       <div class="log-build">${Object.entries(r.build).map(([id,n])=>`<span>${allUp.find(u=>u.id===id).name} ×${n}</span>`).join('')||'未选择强化'}</div>`;
     t.scrollTop=0;
     $('#replay').onclick=()=>onReplay({mode:r.mode,chapter:r.chapter,spells:r.skills.slice(),pace:r.pace,pressure:r.pressure});
   }
   all('[data-log]').forEach(b=>b.onclick=()=>{SerpentSound.play('click');fill(+b.dataset.log);});
   fill(0);
 }
 root.SerpentLog={display,add,count:()=>{if(storage)read();return rows.length;}};
})(window);
