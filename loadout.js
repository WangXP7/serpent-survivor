'use strict';
/* A loadout can be shared by quick survival and any trial. Only the equipped
   arts can draw from their two enhancement paths. Keep presets and slots in
   one place so controllers and touch see the same ordering. */
(() => {
 const spells=window.SerpentSpells;
 const presets=[
   {name:'雷火轮舞',ids:['bolt','orbit','meteor'],tip:'连锁清群，月刃护身，陨火收割'},
   {name:'腐莲风暴',ids:['gravity','lotus','gale'],tip:'牵引聚怪，赤莲铺毒，旋风扩散'},
   {name:'寒光穿阵',ids:['frost','lance','archers'],tip:'冻住敌阵，光矛贯穿，影卫追击'},
   {name:'不灭血誓',ids:['siphon','ward','stasis'],tip:'汲取生命，圣鳞反击，禁域解围'},
   {name:'原初四技',ids:[],tip:'仅使用尾击、毒瓶、诅咒和蛇人召集'}
 ];
 const names=Object.fromEntries(spells.list.map(s=>[s.id,s]));
 const key='serpent-arts-v1';
 const clean=rows=>[...new Set(Array.isArray(rows)?rows.filter(id=>Object.hasOwn(names,id)):presets[0].ids)].slice(0,3);
 function read(){
  try{const saved=localStorage.getItem(key);if(saved!==null)return clean(JSON.parse(saved));}catch{}
  return [...presets[0].ids];
 }
 function save(ids){
  try{localStorage.setItem(key,JSON.stringify(clean(ids)));return true;}catch{return false;}
 }
 const match=(ids,other)=>ids.length===other.length&&ids.every(id=>other.includes(id));
 const describe=ids=>presets.find(p=>match(ids,p.ids))?.name||'自选秘术';
 function editor({glyph,icon,openModal,source,onAccept,onCancel,accept='确认搭配',label='生存 · 秘术搭配',defaultIds=null}){
  let draft=clean(source),pick=draft[0]||'bolt',slot=draft.length<3?draft.length:0;
  const choices=defaultIds?[{name:'本章推荐',ids:clean(defaultIds),tip:'根据章节机制配置'},...presets]:presets;
  const audio=SerpentSound;
  audio.startMixer();
  const $=sel=>document.querySelector('#modal '+sel),all=sel=>[...document.querySelectorAll('#modal '+sel)];
  openModal('forge',`
    <button class="close" id="dismiss" title="关闭" aria-label="关闭">${icon('close')}</button>
    <header class="forge-head"><div class="subtitle">SERPENT ARTS</div><h2 id="dialog-title">${label}</h2>
    <p>四项基础技能始终保留。再选至多三种秘术，战斗中可切换手动。</p></header>
    <div class="forge-core">
      <section class="rune-book">
        <div class="presets" role="group" aria-label="整套搭配">${choices.map((item,i)=>`<button class="recipe" title="${item.tip}" data-preset="${i}">${item.name}</button>`).join('')}</div>
        <div class="rune-shelf">${spells.list.map(s=>`
          <button class="rune-cell" type="button" data-rune="${s.id}" style="--tint:${s.color}" aria-label="${s.name}，查看详情">
            <span class="rune-frame">${glyph(s.id)}</span>
            <b>${s.name}</b><em></em>
          </button>`).join('')}</div>
      </section>
      <section id="rune-detail" class="rune-detail" aria-live="polite"></section>
    </div>
    <div class="forge-foot">
      <div class="rune-slots" role="group" aria-label="选中要替换的秘术位置">${[0,1,2].map(i=>`<button data-slot="${i}"></button>`).join('')}</div>
      <div class="rune-tip"><b id="loadout-name"></b><span id="slot-hint"></span></div>
      <button id="accept-runes" class="primary">${accept}</button>
    </div>`);
  function revealButton(){
    requestAnimationFrame(()=>{
      const apply=$('#equip'),foot=$('.forge-foot');
      if(!apply||!foot)return;
      const area=$('#rune-detail').closest('.forge-core'),top=area.getBoundingClientRect().top;
      const hidden=apply.getBoundingClientRect().bottom+11-Math.min(foot.getBoundingClientRect().top,area.getBoundingClientRect().bottom);
      if(hidden>0&&apply.getBoundingClientRect().top-top>hidden)area.scrollTop+=hidden;
    });
  }
  function paint(){
    const item=names[pick],owned=draft.indexOf(pick),toReplace=names[draft[slot]];
    const active=choices.findIndex(p=>match(draft,p.ids));
    all('[data-preset]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
    for(const b of all('[data-rune]')){
      const id=b.dataset.rune,n=draft.indexOf(id);
      b.classList.toggle('equipped',n>=0);
      b.setAttribute('aria-pressed',String(id===pick));
      b.querySelector('em').textContent=n>=0?String(3+n):'';
      b.setAttribute('aria-label',names[id].name+(n>=0?'，已装备，快捷键 '+(n+3):'，查看详情'));
    }
    all('[data-slot]').forEach((b,i)=>{
      b.classList.toggle('slot-current',slot===i);
      b.setAttribute('aria-pressed',String(i===slot));
      b.setAttribute('aria-label','快捷键 '+(3+i)+(draft[i]?'，'+names[draft[i]].name:'，空位'));
      b.innerHTML='<kbd>'+(3+i)+'</kbd>'+(draft[i]?glyph(draft[i]):'<span>＋</span>');
      b.disabled=i>draft.length;
    });
    $('#loadout-name').textContent=(choices[active]?.name||describe(draft))+' · '+draft.length+'/3';
    $('#slot-hint').textContent=draft.length<3?'点选秘术，再按下方按钮装备':'点选已装备的图标可指定替换位置';
    $('#rune-detail').style.setProperty('--tint',item.color);
    $('#rune-detail').innerHTML=`<div class="rune-core">${glyph(pick)}
      <div><h3>${item.name}</h3><span>基础冷却 ${item.base} 秒${owned<0?'':' · 按键 '+(3+owned)}</span></div></div>
      <div class="rune-info"><p>${item.desc}</p>
       <p><b>联动</b>${item.synergy}</p>
       <p><b>觉醒</b>${item.awaken}</p>
       <div class="rune-pair">${spells.upgrades.filter(v=>v.icon===pick).map(v=>`<div>${glyph(v.id,true)}<p><b>${v.name}</b>${v.description}</p></div>`).join('')}</div></div>
       <button id="equip" class="secondary">${owned>=0?'卸下秘术':draft.length<3?'装备秘术':'替换「'+toReplace.name+'」'}</button>`;
    $('#equip').onclick=()=>{
      const i=draft.indexOf(pick);
      if(i!==-1){draft.splice(i,1);slot=draft.length;audio.play('click');}
      else{
       if(draft.length<3)draft.push(pick);else draft[slot]=pick;
       slot=draft.length<3?draft.length:(slot+1)%3;audio.play(pick);
      }
      paint();
      $('#equip').focus({preventScroll:true});
    };
  }
  for(const b of all('[data-preset]'))b.onclick=()=>{
    const p=choices[+b.dataset.preset];draft=p.ids.slice();slot=0;pick=draft[0]||pick;paint();audio.play('choose');
  };
  all('[data-slot]').forEach((b,i)=>b.onclick=()=>{
   slot=i;pick=draft[i]||pick;audio.play('click');paint();revealButton();
  });
  for(const b of all('[data-rune]'))b.onclick=()=>{
   pick=b.dataset.rune;
   if(draft.includes(pick))slot=draft.indexOf(pick);
   paint();revealButton();audio.play('click');
  };
  $('#dismiss').onclick=onCancel;
  $('#accept-runes').onclick=()=>{audio.play('choose');onAccept([...draft]);};
  paint();
  $('[data-rune="'+pick+'"]').focus({preventScroll:true});
 }
 window.SerpentLoadout={read,save,editor,clean,names,presets,describe};
})();
