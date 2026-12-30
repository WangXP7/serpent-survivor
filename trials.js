/* Independent, movement-driven chapters. All interaction lives in world space.
   The combat engine owns time, pause, levels, hit resolution and game over. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
  else root.SerpentTrials=factory(root.Serpent);
})(typeof window==='undefined'?globalThis:window,function(Serpent){
'use strict';
const {W,H,clamp}=Serpent,TAU=Math.PI*2;
const C={x:W/2,y:H/2},gold='#ffd571',aqua='#6ff5dd',red='#ff795f',ice='#93e4ff',rose='#f9a1dd',lilac='#d4a2ff';

// Chapter goals earn a distinction. Surviving is always enough to win.
function mode(id,name,tag,desc,color,chapters){
  return {id,name,tag,desc,color,chapters:chapters.map(([name,biome,rule,tip,goal,label,target,unit=''])=>
    ({name,biome,rule,tip,goal,label,target,unit}))};
}
const modes=[
  mode('beacon','巡火圣徒','移动庇护','圣火穿过菌潮。沿光圈行走、借火桥封路，护送灯盏抵达祭坛。','#ffd26d',[
    ['逐焰','lava','跟随游动的金色圣火。圈内回复生命，圣火会定期灼烧周围的菌怪。','提前沿火焰前进方向绕行，别被夹在怪群里。','在圣火圈内累计停留 240 秒','沐火',240,'秒'],
    ['双焰渡桥','moon','双烛之间的光桥不断旋转。踏入桥面可点燃整条路径，灼伤两烛之间的菌怪。','靠近桥的中部，旋转时更容易跟上。','累计点燃光桥 72 次','燃桥',72],
    ['灯火归途','wild','靠近灯盏才能推动它前进。每送抵一座祭坛，灯火都会爆发并吸引远处的结晶。','离开灯盏能让它停步，先清理前方敌人。','护送灯盏抵达 23 座祭坛','抵达',23]
  ]),
  mode('bastion','守誓之墙','据点防守','守住熔炉、轮流支援双塔，或亲自转动炮口，挡住逼近的菌潮。','#ffa867',[
    ['不熄之炉','wild','菌怪贴近熔炉会损耗炉火，靠近可修复并启动防御脉冲。失守后熔炉会自行重燃。','沿防线外圈移动，把菌怪引离炉心。','熔炉累计运转 380 秒','炉火',380,'秒'],
    ['双塔换防','ice','两座哨塔轮流遭到围攻。脉冲倒计时结束前站进亮塔，发动双塔齐射。','留意换防倒计时，提前向下一座塔靠近。','完成 19 次换防','齐射',19],
    ['环城炮台','storm','踏进环形瞄准区，炮台会沿炉心指向你的方向开火。绕圈调整射线，瞄准怪群。','站在炮台和敌群之间，沿圆周调整角度。','炮束累计命中 100 次','炮击',100]
  ]),
  mode('gate','镜门迷阵','空间折跃','借镜门穿越包围圈，搬运追兵，或在倒计时内连续跃迁。','#b6a1ff',[
    ['两界回廊','stars','踏入任一镜门，瞬移至另一端。出口爆发冲击，折跃后短暂免伤。','留意出口朝向，离开门心才能再次触发。','主动穿门 27 次','折跃',27],
    ['逐客之门','storm','紫色入口只吞入菌怪。它们会从金色出口跌出，受到伤害、击退和诅咒。','隔着紫门走位，把身后的追兵引进门心。','将 56 名敌人引入紫门','逐客',56],
    ['三重星环','moon','按指引连续穿过三道门。前两次跃迁后须及时抵达下一门，第三跃引爆星环。','橙色落点安全，青色标记才是下一入口。','完成 19 组三连跃','连跃',19]
  ]),
  mode('thunder','天罚雷暴','预警走位','看清落雷与闪电长墙。避开电弧，或让雷暴替你消灭追兵。','#ff926b',[
    ['破云雷','storm','雷云会在脚下和周围标记落点。红圈收拢时降雷，同时伤害圈内双方。','红圈固定后立刻移开，别沿相邻落点的方向逃。','无伤躲过 60 轮落雷','避雷',60],
    ['引霆者','stars','雷印会跟随你。转红时圈内敌人会带电，被提前消灭也算引雷。离开红圈躲避落雷。','金圈跟随，变红再撤。尽量靠近敌群侧翼。','累计引雷触及 45 名菌怪','引雷',45],
    ['电幕裂隙','lava','横纵电幕交错封路。踏进青色缺口可蓄能反击，也可以直接绕出红色雷带。','箭头指向缺口，来不及时可直接离开雷带。','在缺口中穿越 33 道电幕','穿隙',33]
  ]),
  mode('ember','薪火接力','运送火种','带着火种穿过战线，沿途接续火绳，也能在余烬落地时接住它。','#ffad70',[
    ['传灯使','moon','拾起金色火种，带到青色火盆。携火会留下灼痕，送达后点燃周围菌怪。','先取火，再看青色箭头。携火时尽量绕过怪群。','运送 26 枚火种','送火',26],
    ['燃绳','wild','连续点燃三支火炬。燃烧的火绳从上一支火炬延伸到你身上，会切割经过的菌怪。','让火绳拉长并扫过怪群，限时内点燃下一支。','接通 24 条完整火绳','接续',24],
    ['掌中流星','lava','落火在地上投下金色倒影。落地瞬间站在标记内，即可接住火种并向四周放射火浪。','看外环收拢的速度。错过落火不会受伤。','接住 32 枚落火','接火',32]
  ]),
  mode('frost','永冬碎冰','冻结控场','打碎冰晶、用寒冰截断追兵，或借暖泉蓄积破霜的力量。','#93e4ff',[
    ['冰封矿脉','ice','冲入冰柱可将它撞碎。碎片射向四周，冻结并伤害菌怪，连破冰柱可扩大震波。','优先打碎贴近敌群的冰柱，沿矿脉移动。','撞碎 62 根冰柱','碎冰',62],
    ['霜脊','moon','走动时足迹凝成冰脊，追兵踏过会被定住并受伤。相邻冰脊可封住狭长路线。','沿弧线拖动敌群，让它们踩上你的旧足迹。','冰脊冻住 120 名不同的菌怪','拦截',120],
    ['沸泉融雪','stars','在暖泉内蓄满热量，出泉后引爆热浪。靠近的菌怪受伤并被蒸汽击退。','蓄满后离开泉水再返回，下一轮暖泉会迁移。','蓄满并释放 43 次热浪','融雪',43]
  ]),
  mode('twin','双生蛇影','协同走位','看清蛇影与自己的位置，让它追随、镜射，或在归位时完成夹击。','#7cebb6',[
    ['昨日之影','wild','蛇影重走你数秒前的足迹，自动斩击追兵。沿弧线拉怪，让影子补上致命一击。','让敌人追着你走，蛇影会从后方切入。','蛇影斩击命中 100 次','影斩',100],
    ['镜刃','stars','蛇影以银镜为中心与你对称移动。你和蛇影之间的光刃会定时切开整排敌人。','绕银镜转身，改变光刃方向并扩大横扫范围。','镜刃累计命中 75 次','镜击',75],
    ['归阵','ice','蛇影驻守原地。先跑出外圈蓄力，再在限时内回到影子身边，引爆合击。','离开外环后会亮起归位圈，及时折返。','完成 34 次合击','归阵',34]
  ]),
  mode('domain','疆域争夺','阵地控制','夺取地标、围出符阵、点亮连片石板。移动轨迹会改变战场。','#8aecaf',[
    ['三座圣碑','lava','停留在未占领的圣碑旁夺回领地。己方圣碑会自动灼烧敌人，熄灭后可再次夺回。','青圈代表已占领，沿三座圣碑轮流移动。','累计夺回圣碑 20 次','夺碑',20],
    ['封疆','storm','依次触碰任意三枚界钉，在它们之间围成三角阵。闭合时阵内的菌怪会被咒缚并受伤。','先绕到怪群侧面，再补上第三个角。','闭合 25 座三角阵','封阵',25],
    ['寸土之争','wild','所过石板会被染成青色，点亮相邻区域触发震波。驻留的菌怪会慢慢夺回石板。','沿相邻石板移动，比来回踩同一块更有效。','累计点亮石板 220 次','拓地',220]
  ]),
  mode('rhythm','战鼓回响','节拍走位','地面的鼓纹预示下一拍。踩准圆环、停步凝霜，或蓄力放出战吼。','#ffcd77',[
    ['踏鼓','stars','鼓纹向金环收拢，在重合的一拍站上金环可触发震波。鼓心会在下一拍后转移。','站在环面上等待鼓点，外圈收拢时调整距离。','踩准 42 次鼓点','踏鼓',42],
    ['静拍','ice','鼓点之间移动蓄力，倒计时末段停步。节拍落下时若已停稳，周围菌怪将被冻结。','先移动充能，看到停步提示再松开方向键。','成功释放 52 次静拍','静拍',52],
    ['长鸣','storm','两拍之间奔跑蓄力。重拍时沿最后移动方向发射贯穿战吼，蓄力越足，范围越宽。','先绕行积攒力量，释放前转向怪物最密的一侧。','战吼累计命中 120 次','战吼',120]
  ]),
  mode('hunt','血印猎场','精确猎杀','在菌潮中辨认血印，连猎兽群，把猎物掉落的印记带回来。','#ff8890',[
    ['猩红通缉','lava','被血印选中的猎物体型强健。限时猎杀会震退周围追兵，错过后将重新挑选目标。','贴近红色标记，让自动攻击优先命中它。','限时猎杀 23 个目标','猎杀',23],
    ['连环追猎','wild','每次击破印记都会将它传给附近另一名敌人。趁连猎倒计时结束前完成三连击。','消灭首只猎物后，立即追向新出现的血印。','完成 18 组三连猎','连猎',18],
    ['遗失的徽章','moon','带印菌怪阵亡后遗落一枚徽章。及时捡起徽章可激活护盾并引爆周围的印记。','击破印记后别急着离开，回到金色徽章处。','收回 23 枚徽章','收徽',23]
  ]),
  mode('tide','逆潮星轨','引力操控','让涨落的引力、吞噬菌群的漩涡和巡身星刃成为你的武器。','#72e5ee',[
    ['潮汐往复','storm','涨潮向外推，退潮向内拉。换潮时停在潮环上即可引动浪涌，沿环爆发伤害。','顺着推拉方向调整，换潮前靠近明亮圆环。','借势引发 36 次浪涌','借潮',36],
    ['吞星漩涡','lava','旋涡将附近的菌怪拉向中心。把追兵带进涡心，借引力压碎它们。','隔着漩涡引诱追兵，你也会受轻微引力影响。','让漩涡吞入 200 名不同的菌怪','吞星',200],
    ['巡身星刃','ice','拾取星屑召出环绕飞行的星刃。行走时星刃向外张开，停步时向内收拢。','靠近星屑补充飞刃，用走停控制斩击距离。','用星刃命中 210 次','星斩',210]
  ]),
  mode('mother','巢母之战','巨兽讨伐','迎战不断进化的巨型巢母。拆除甲壳、切断共生、清除分裂体。','#f09bd4',[
    ['破甲之矛','ice','巨型巢母蓄力重踏，红圈亮起时撤离。踏上金矛祭印可击破甲壳并重创巢母。','移动到矛印上，利用穿甲攻击削减巨兽生命。','击败 7 只甲壳巢母','破甲',7],
    ['共生双冠','moon','一对巢母通过菌丝互相治疗。击倒一只后，须在限时内击倒另一只才能斩断共生。','让双冠靠近，同时削弱它们，再集中火力。','斩断 6 对巢母的共生','断链',6],
    ['裂殖狂潮','stars','巢母阵亡后裂为数只幼体，幼体又会孵出更小的追兵。清除整群后才能平息裂殖。','留意分裂体上的标记，先清掉跑得最快的幼体。','完整清除 6 窝分裂体','清巢',6]
  ])
];

// Mechanic changes are cumulative at 03:00, 06:00 and 09:00.
// Keep these descriptions adjacent to the mode data so the guide and HUD agree.
const evolutions=[
  ['驻火吸引结晶，圣火向外喷射，离圈保留护盾','火桥点亮两端，交替释放十字火，桥面施加诅咒','灯盏沿路留焰，到站发射火箭，到站获得护盾'],
  ['炉火击退围兵，炉心吸附结晶，守炉获得冰盾','失守塔可反击，齐射横扫两翼，换防获得护盾','炮弹末端爆破，反向加开一炮，炮口扇形齐射'],
  ['入口同步震爆，折跃路径切敌，出口留下毒沼','逐客出口散毒，落点迸发冰霜，镜门之间通电','折跃附送追箭，第二跃拉怪，三连跃释放冰环'],
  ['避雷获得护盾，落雷留下毒沼，无伤反击落雷点','雷击附咒，电弧跃向邻敌，雷击后冻结','缺口吸取结晶，闪电反向扫射，缺口开启护盾'],
  ['灼痕附咒，火盆吸聚敌人，送火发射火羽','火炬沿程爆破，火绳折返切敌，连绳施放霜潮','落火吸引结晶，接住释放冰环，错过仍有余焰'],
  ['碎片附咒，连破奖励护盾，冰柱留下毒沼','冰脊碎裂伤敌，冻结附咒，拦截恢复生命','蓄热时聚拢结晶，满蓄释放穿刺，离泉护盾'],
  ['影斩击退附咒，蛇影拾取结晶，影斩延迟再爆','镜刃烧灼镜心，镜心冻结敌人，镜刃逆向延伸','出环时影子射箭，归位留下毒沼，合击形成护盾'],
  ['守碑吸引结晶，圣碑之间连电，夺碑冻结追兵','界钉触发震荡，闭合时边线切敌，阵内留下毒沼','连片吸引结晶，夺回旧土会反击，石板十字脉冲'],
  ['踏鼓补给结晶，重拍冻结敌人，鼓心追射','静拍留下寒毒，蓄满击退近敌，冻敌向外迸裂','尾音反向轰击，满蓄战吼附咒，重拍双翼齐发'],
  ['猎物死后散毒，赏金吸收结晶，猎杀获得护盾','每杀触发小爆破，血印传递电弧，连猎冻结近敌','徽章牵引结晶，徽章附带毒池，护盾反击追兵'],
  ['换潮汇聚结晶，浪涌附咒，潮心十字爆发','吞星附咒，换涡保留余震，涡心冰封','收星时震爆，星刃命中附毒，拾星增加副刃'],
  ['破甲冻结巢母，碎甲反击近敌，重踏后露出弱点','单冠将被诅咒，断链震爆，孤冠进入冰封','裂殖点附毒，幼体被诅咒，清巢带来护盾']
];
modes.forEach((m,i)=>m.chapters.forEach((c,j)=>{c.evolution=evolutions[i][j];}));
function ward(g,s,duration=1.65){
  s.ward=Math.max(s.ward||0,g.time+duration);
  g.p.invuln=Math.max(g.p.invuln,duration);
}
function taint(e){e.curse=Math.max(e.curse,3.67);}
function pool(g,s,center,r=109,life=3.6){
  g.pools.push({...point(center),r,life,total:life,seed:random(s)*TAU});
  pulse(g,s,center,r,'#acfb66',.34);
}
function areaCurse(g,o,r){
  for(const e of g.enemies)if(e.hp>0&&within(e,o,r+e.r))taint(e);
}
function freezeZone(g,s,o,r,seconds){
  for(const e of g.enemies)if(e.hp>0&&within(e,o,r+e.r))cold(g,s,e,seconds);
  pulse(g,s,o,r,ice,.36,'crack');
}
function gather(g,s,o,r,power){
  for(const e of g.enemies)if(e.hp>0&&within(e,o,r)&&!e.attack)repel(e,o,-power);
  pulse(g,s,o,r,lilac,.41,'ring');
}
function bolts(g,s,o,count,r,ink,dmg,angle=0){
  for(let i=0;i<count;i++)beam(g,s,o,at(o,angle+i*TAU/count,r),19,dmg,ink,91);
}
function fireArrow(g,s,o,ink,r=561,dmg=88){
  const target=nearest(o,g.enemies,e=>e.hp>0&&within(e,o,r));
  if(target){
    streak(g,s,o,target,24,ink);
    impact(g,target,dmg+g.time*.11,o,160);
  }
}
function ready(g,s,id,cooldown){
  if(s.timers[id]>g.time)return false;
  s.timers[id]=g.time+cooldown;return true;
}

// Every chapter has its own runtime state, including an independent RNG stream.
// Loot, XP and damage still pass through Game. No extra elapsed-time counter.
const groups=Object.create(null);
const sq=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const distance=(a,b)=>Math.sqrt(sq(a,b));
const within=(a,b,r)=>sq(a,b)<=r*r;
const point=p=>({x:p.x,y:p.y});
const at=(p,theta,r)=>({x:p.x+Math.cos(theta)*r,y:p.y+Math.sin(theta)*r});
const bounded=(p,m=170)=>({x:clamp(p.x,m,W-m),y:clamp(p.y,m,H-m)});
const ease=(x,a,b)=>clamp((x-a)/(b-a),0,1);
const whole=x=>Math.max(0,Math.floor(x+1e-6));
const seconds=t=>Math.max(0,Math.ceil(t-1e-6))+'秒';
const limit=(p,m=90)=>{p.x=clamp(p.x,m,W-m);p.y=clamp(p.y,m,H-m);};
function random(s){
  s.seed=(Math.imul(s.seed,22695477)+1)>>>0;
  return s.seed/4294967296;
}
function scatter(s,origin,r,margin=180){
  const a=random(s)*TAU;
  for(let i=0;i<12;i++){
    const p=at(origin,a+2.4*i,r);
    if(p.x>=margin&&p.x<=W-margin&&p.y>=margin&&p.y<=H-margin)return p;
  }
  return bounded(at(origin,Math.atan2(C.y-origin.y,C.x-origin.x),r),margin);
}
function towards(a,b,step){
  const dx=b.x-a.x,dy=b.y-a.y,n=Math.sqrt(dx*dx+dy*dy)||1;
  const f=Math.min(1,step/n);
  a.x+=dx*f;a.y+=dy*f;
}
function segmentSq(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y;
  const k=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return (p.x-a.x-k*dx)**2+(p.y-a.y-k*dy)**2;
}
function nearest(p,items,predicate){
  let best=null,d=Infinity;
  for(const it of items)if(!predicate||predicate(it)){
    const n=sq(p,it);if(n<d){best=it;d=n;}
  }
  return best;
}
function node(s,p,kind,r,color,tag=''){
  const n={x:p.x,y:p.y,r,kind,color,tag,charge:null,dim:false};
  s.nodes.push(n);return n;
}
function guide(s,n,hint){
  s.guide=n;s.hint=hint;
}
function sound(g,kind='pickup'){g.emit('sound',{kind});}
function reward(g,energy=5,hp=0){
  g.p.energy=Math.min(100,g.p.energy+energy);
  if(hp)g.p.hp=Math.min(g.p.maxHp,g.p.hp+hp);
}
function mark(g,s,points=1){
  s.score+=points;
  if(!s.achieved&&s.score+1e-6>=s.target){
    s.achieved=true;
    reward(g,24,12);
    g.emit('banner',{text:'星印点亮 · '+s.chapter.name});
    sound(g,'level');
    pulse(g,s,g.p,230,gold,.78,'star');
  }
}
function pulse(g,s,p,r,color,life=.48,kind='burst'){
  if(s.fx.length<42)s.fx.push({kind,x:p.x,y:p.y,r,color,born:g.time,life});
}
function streak(g,s,a,b,w,color,life=.32){
  if(s.fx.length<42)s.fx.push({kind:'ray',x:a.x,y:a.y,x2:b.x,y2:b.y,w,color,born:g.time,life});
}
function repel(e,origin,power){
  const n=Math.max(1,distance(e,origin));
  e.vx+=(e.x-origin.x)*power/n;
  e.vy+=(e.y-origin.y)*power/n;
}
function impact(g,e,amount,origin,push=0){
  if(e.hp<=0)return;
  if(push)repel(e,origin,push);
  g.damage(e,amount*g.p.power,'trial');
}
function area(g,s,p,r,dmg,color,push=0,status=null){
  let n=0;
  for(const e of g.enemies)if(e.hp>0&&within(e,p,r+e.r*.6)){
    if(status)status(e);
    impact(g,e,dmg,p,push);
    n++;
  }
  pulse(g,s,p,r,color);
  return n;
}
function beam(g,s,a,b,w,dmg,color,push=0){
  let n=0;
  for(const e of g.enemies)if(e.hp>0&&segmentSq(e,a,b)<(w+e.r*.55)**2){
    impact(g,e,dmg,a,push);n++;
  }
  streak(g,s,a,b,w,color);
  return n;
}
function collect(g,p,r){
  for(const c of g.crystals)if(within(c,p,r))c.pull=true;
}
function cold(g,s,e,duration){
  if(!e.trialFrost){
    e.trialFrost={until:0};s.frozen.push(e);
  }
  e.trialFrost.until=g.time+duration*(e.type==='elite'?.5:1);
  e.stopUntil=Math.max(e.stopUntil||0,e.trialFrost.until);
}
function thaw(g,s){
  let n=0;
  for(const e of s.frozen){
    if(e.hp<=0||e.trialFrost.until<=g.time){
      delete e.trialFrost;
    }else s.frozen[n++]=e;
  }
  s.frozen.length=n;
}
function spawn(g,s,p,type='melee'){
  if(g.enemies.length>=g.encounter().cap+12)return null;
  const place=within(g.p,p,220)?scatter(s,g.p,310,95):bounded(p,94);
  return g.spawn(type,place);
}
function closestRing(p,o,r){
  return at(o,Math.atan2(p.y-o.y,p.x-o.x),r);
}
function create(g,id,index=0){
  const m=modes.find(m=>m.id===id);
  if(!m||!Number.isInteger(index)||!m.chapters[index])return null;
  const chapter=m.chapters[index];
  const s={id,index,chapter,target:chapter.target,score:0,achieved:false,
    seed:(g.seed^Math.imul(1123+modes.indexOf(m)*3+index,2654435761))>>>0,
    nodes:[],links:[],fx:[],risks:[],frozen:[],guide:null,hint:chapter.tip,
    round:0,next:0,beat:0,charge:0,stage:0,timers:{},last:point(g.p),moved:0,dir:0};
  groups[id]?.init(g,s);
  return s;
}
function before(g,dt,input){
  const s=g.trial;
  if(!s||g.state!=='playing')return;
  s.stage=(g.time>=180?1:0)+(g.time>=360?1:0)+(g.time>=540?1:0);
  s.last.x=g.p.x;s.last.y=g.p.y;
  if(s.frozen.length)thaw(g,s);
  return groups[s.id]?.before?.(g,s,dt,input);
}
function after(g,dt){
  const s=g.trial;
  if(!s||g.state!=='playing')return;
  s.moved=distance(g.p,s.last);
  if(s.moved>.005)s.dir=Math.atan2(g.p.y-s.last.y,g.p.x-s.last.x);
  let n=0;
  for(const f of s.fx)if(g.time-f.born<f.life)s.fx[n++]=f;
  s.fx.length=n;
  groups[s.id]?.update(g,s,dt);
}
function kill(g,e,source){
  const s=g.trial;
  if(!s||g.state!=='playing')return;
  // Hooks only collect identities. Damage from a kill is deferred to update,
  // outside the engine's damage loop, including when a monster splits.
  groups[s.id]?.kill?.(g,s,e,source);
}
function status(g){
  const s=g.trial;
  if(!s)return null;
  const v=whole(s.score),c=s.chapter;
  return {label:c.label,value:v+'/'+s.target+c.unit,progress:clamp(s.score/s.target,0,1),
    hint:s.hint,achieved:s.achieved,evolution:s.stage?c.evolution.split("，")[s.stage-1]:''};
}

function link(s,a,b,w,color,kind='line'){
  const x={a,b,w,color,kind};s.links.push(x);return x;
}
function relocate(obj,p){obj.x=p.x;obj.y=p.y;}
function pointAlong(a,b,k){return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k};}
function mover(s,middle,dt,speed,rx,ry){
  s.phase=(s.phase||0)+dt*speed;
  middle.x=C.x+rx*Math.sin(s.phase);
  middle.y=C.y+ry*Math.sin(s.phase*1.63);
}
function nextCycle(g,s,interval){
  if(g.time<s.beat)return false;
  s.beat=g.time+interval;return true;
}
// 01. Follow a flame, make a bridge burn, or escort a lantern. The light
// sources themselves move; none of these chapters teleport the player.
groups.beacon={
  init(g,s){
    const i=s.index;
    s.fire=node(s,{x:C.x+120,y:C.y},'torch',i===0?196:i===1?54:164,gold);
    if(i===0){
      s.phase=.065;
      guide(s,s.fire,'进入圣火圈，跟随火焰');
    }else if(i===1){
      s.center=point(C);
      s.end=node(s,C,'torch',54,gold);
      s.cable=link(s,s.fire,s.end,68,gold,'bridge');
      s.angle=0;guide(s,s.center,'站在两烛之间点燃光桥');
    }else{
      s.dest=node(s,scatter(s,s.fire,590),'shrine',94,aqua,'祭坛');
      link(s,s.fire,s.dest,0,aqua,'path');
      guide(s,s.fire,'靠近灯盏，护送到青色祭坛');
    }
  },
  update(g,s,dt){
    const f=s.fire,t=g.time,a=s.stage,p=g.p;
    if(s.index===0){
      mover(s,f,dt,.092+a*.016,556+a*49,316+a*35);
      f.r=196-12*a+12*Math.cos(t*.69);
      const inside=within(p,f,f.r);
      f.charge=inside?1:null;
      if(inside){
        mark(g,s,dt);reward(g,dt*1.6,dt*.82);
        if(nextCycle(g,s,2.4-.18*a)){
          area(g,s,f,f.r+40,30+t*.082,gold,96);
          if(a>=1)collect(g,f,424);
          if(a>=2)bolts(g,s,f,4,374,gold,47,t*.25);
        }
      }else if(s.wasInside&&a>=3&&ready(g,s,'flame',5))ward(g,s);
      s.wasInside=inside;
      guide(s,f,inside?'圣火庇护 · 治疗与灼烧':'跟随金色圣火进入光圈');
    }else if(s.index===1){
      mover(s,s.center,dt,.082+a*.014,423,279);
      s.angle+=dt*(.24+.046*a);
      const len=314+a*35;
      relocate(f,at(s.center,s.angle,len));
      relocate(s.end,at(s.center,s.angle,-len));
      const on=segmentSq(p,f,s.end)<s.cable.w**2;
      s.cable.active=on;
      if(on&&nextCycle(g,s,3.15-.18*a)){
        beam(g,s,f,s.end,s.cable.w+25,65+t*.11,gold,80);
        if(a>=1)for(const torch of [f,s.end])area(g,s,torch,132,56,gold);
        if(a>=2)bolts(g,s,s.center,4,324,gold,62,s.angle+(s.round++%2?.785:0));
        if(a>=3)for(const e of g.enemies)if(e.hp>0&&segmentSq(e,f,s.end)<=s.cable.w**2)taint(e);
        mark(g,s);reward(g,4,2);sound(g,'tail');
      }
      f.charge=s.end.charge=1-clamp((s.beat-t)/(3.15-.18*a),0,1);
      guide(s,s.center,on?'光桥蓄力 · '+seconds(s.beat-t):'走进旋转的光桥');
    }else{
      const on=within(p,f,f.r);
      if(on){
        towards(f,s.dest,(66+9*a)*dt);
        if(nextCycle(g,s,2.9)){
          area(g,s,f,147,19+t*.066,gold,118);
          if(a>=1){
            if(s.afterglow)area(g,s,s.afterglow,159,57,gold,53);
            s.afterglow=point(f);
          }
        }
      }
      f.charge=on?1:null;
      s.dest.charge=1-clamp(distance(f,s.dest)/610,0,1);
      if(within(f,s.dest,18)){
        area(g,s,f,382,129+t*.17,aqua,320);
        collect(g,f,806);
        if(a>=2)bolts(g,s,f,6,528,gold,76,t);
        if(a>=3)ward(g,s,2.4);
        reward(g,11,6);mark(g,s);sound(g,'choose');
        relocate(s.dest,scatter(s,f,590+24*a));s.round++;
      }
      guide(s,on?s.dest:f,on?'灯盏前行 · 留在光圈内':'灯盏停下了，回到金圈');
    }
  }
};

// 02. Divert a few approaching mobs rather than replacing the base horde.
// A lost furnace can rekindle; unguarded towers have no fatal penalty.
function besiege(g,s,n,dt){
  if(nextCycle(g,s,5-.58*s.stage)){
    const a=random(s)*TAU;
    for(let i=0;i<2+s.stage;i++){
      const e=spawn(g,s,at(n,a+.36*i,375+18*i));if(e)e.trialInvader=n;
    }
  }
  let count=0;
  for(const e of g.enemies)if(e.hp>0){
    if(e.trialInvader===n){
      const d=distance(e,n);
      if(!e.attack&&!e.trialFrost&&!(e.stopUntil>g.time)){
        if(d<57){e.x+=(n.x-e.x)*dt*1.4;e.y+=(n.y-e.y)*dt*1.4;}
        else{
          const f=e.speed*dt*(e.poison>0?.67:1);
          // Remove the pursuit component for this fire team only.
          const dp=distance(e,g.p)||1;
          e.x+=((e.x-g.p.x)/dp+(n.x-e.x)/d)*f;
          e.y+=((e.y-g.p.y)/dp+(n.y-e.y)/d)*f;
          limit(e,74);
        }
      }
    }
    if(within(e,n,92+e.r*.3))count++;
  }
  return count;
}
groups.bastion={
  init(g,s){
    if(s.index===0){
      s.forge=node(s,C,'core',193,gold,'熔炉');s.fuel=100;s.sleep=0;
      guide(s,s.forge,'守住熔炉 · 靠近修复');
    }else if(s.index===1){
      s.towers=[-1,1].map((k,i)=>node(s,{x:C.x+k*355,y:C.y-123*k},'tower',148,aqua,i?'东塔':'西塔'));
      s.next=g.time+12;
      s.towers[1].dim=true;
      guide(s,s.towers[0],'前往西塔，等待齐射');
    }else{
      s.cannon=node(s,C,'tower',57,gold);s.orbit=node(s,C,'orbit',239,gold);
      s.orbit.width=106;s.next=g.time+2;
      s.aim=link(s,s.cannon,at(C,0,919),24,gold,'aim');
      guide(s,at(C,0,239),'走上金环，控制炮口');
    }
  },
  update(g,s,dt){
    const t=g.time,p=g.p,a=s.stage;
    if(s.index===0){
      const n=s.forge,close=within(n,p,n.r);
      if(s.sleep>t){
        n.dim=true;n.charge=1-(s.sleep-t)/14;n.tag='重燃';
        guide(s,n,'熔炉重燃 · '+seconds(s.sleep-t));
        return;
      }
      if(n.dim){n.dim=false;n.tag='熔炉';s.fuel=67;pulse(g,s,n,246,gold);}
      const attackers=besiege(g,s,n,dt);
      s.fuel=clamp(s.fuel+dt*((close?12:0)-Math.min(18,attackers*(1.7+a*.12))),0,100);
      n.charge=s.fuel/100;
      if(s.fuel<=0){
        s.sleep=t+14;area(g,s,n,283,98+t*.12,red,380);
        for(const e of g.enemies)if(e.trialInvader===n)e.trialInvader=null;
        sound(g,'warning');return;
      }
      if(close&&t>=s.next){
        area(g,s,n,228,38+t*.093,gold,a>=1?368:170);s.next=t+2.8-.25*a;reward(g,4,1);
        if(a>=2)collect(g,n,469);
        if(a>=3&&ready(g,s,'fortify',6)){freezeZone(g,s,n,224,1.7);ward(g,s);}
      }
      mark(g,s,dt);
      guide(s,n,'炉火 '+Math.ceil(s.fuel)+'% · '+(close?'正在修复':'靠近熔炉'));
    }else if(s.index===1){
      const n=s.towers[s.round%2],period=14-1.1*a;
      besiege(g,s,n,dt);n.charge=1-clamp((s.next-t)/period,0,1);
      if(t>=s.next){
        if(within(p,n,n.r)){
          for(const tower of s.towers)area(g,s,tower,370,143+t*.21,aqua,298);
          beam(g,s,...s.towers,92,105+t*.16,gold);
          if(a>=2)for(const tower of s.towers)bolts(g,s,tower,2,531,aqua,117,Math.PI/2);
          if(a>=3)ward(g,s,3);
          reward(g,12,5);mark(g,s);sound(g,'choose');
        }else if(a>=1)area(g,s,n,210,79,red,218);
        else pulse(g,s,n,169,red);
        n.dim=true;n.charge=null;
        s.round++;s.next=t+period;
        s.towers[s.round%2].dim=false;
        for(const e of g.enemies)if(e.trialInvader===n)e.trialInvader=null;
      }
      const target=s.towers[s.round%2];
      guide(s,target,target.tag+'齐射 '+seconds(s.next-t)+(within(p,target,target.r)?' · 保持站位':' · 前往亮塔'));
    }else{
      const o=s.orbit,d=distance(p,o),a=Math.atan2(p.y-o.y,p.x-o.x);
      o.r=235+Math.sin(t*.23)*35;
      const ready=Math.abs(d-o.r)<=o.width*.5;
      relocate(s.aim.b,at(o,a,990));s.aim.active=ready;
      s.cannon.charge=1-clamp((s.next-t)/2,0,1);
      if(ready&&t>=s.next){
        let n=beam(g,s,o,s.aim.b,37,100+t*.19,gold,220);
        if(s.stage>=1)area(g,s,s.aim.b,151,104,gold,108);
        if(s.stage>=2)n+=beam(g,s,o,at(o,a,-794),34,105,gold,177);
        if(s.stage>=3)for(const q of [-.26,.26])n+=beam(g,s,o,at(o,a+q,715),28,94,gold,107);
        mark(g,s,n);
        reward(g,3);sound(g,'tail');s.next=t+1.95-.12*s.stage;
      }
      guide(s,closestRing(p,o,o.r),ready?'炮口朝向你 · 移动调整':'踏上金环，瞄准怪群');
    }
  }
};
// 03. One portal pair is for the player, one re-routes enemies, the last
// chapter shifts its entrance after every jump and has a running chain timer.
function leap(g,s,entry,out){
  const p=g.p;
  streak(g,s,p,out,12,aqua,.4);
  pulse(g,s,entry,139,lilac);
  relocate(p,out);
  p.invuln=Math.max(p.invuln,1.18);
  area(g,s,p,202,69+g.time*.13,out.color,345);
  reward(g,6,2);sound(g,'curse');
}
function setGates(g,s){
  const i=s.index,p=g.p;
  relocate(s.entry,scatter(s,p,i===0?297:i===1?231:266+17*s.stage));
  relocate(s.exit,scatter(s,s.entry,i===0?640:i===1?466:478));
  if(i===0&&within(s.exit,p,212))relocate(s.exit,scatter(s,s.entry,699));
}
groups.gate={
  init(g,s){
    const i=s.index;
    s.entry=node(s,C,'gate',i===1?123:86,i===1?lilac:aqua,i===1?'吞入':'入口');
    s.exit=node(s,C,'gate',i===0?86:66,gold,i===0?'入口':'出口');
    s.entry.flip=-1;s.exit.flip=1;
    s.next=g.time+(i===0?22:18);
    s.locked=false;s.lastGate=null;s.chain=0;s.until=0;
    setGates(g,s);
    guide(s,s.entry,i===1?'引诱追兵进入紫门':'走进镜门');
  },
  update(g,s,dt){
    const p=g.p,t=g.time,a=s.stage,f=s.entry,b=s.exit;
    if(s.index===0){
      if(t>s.next&&!s.locked){
        setGates(g,s);s.next=t+23-1.3*a;
        pulse(g,s,f,115,aqua);pulse(g,s,b,115,gold);
      }
      if(s.locked){
        if(!within(p,s.lastGate,s.lastGate.r+31)&&t>=s.until){
          s.locked=false;setGates(g,s);s.next=t+23-1.3*a;
          pulse(g,s,f,127,aqua);pulse(g,s,b,127,gold);
        }
        if(t>s.next+3){s.locked=false;s.next=t;}
      }else{
        const e=within(p,f,f.r)?f:within(p,b,b.r)?b:null;
        if(e){
          const out=e===f?b:f;
          leap(g,s,e,out);mark(g,s);
          if(a>=1)area(g,s,e,182,93,aqua,226);
          if(a>=2)beam(g,s,e,out,42,114,lilac,144);
          if(a>=3)pool(g,s,out,173);
          s.locked=true;s.until=t+7.3-.31*a;s.lastGate=out;s.next=s.until+3;
        }
      }
      f.dim=b.dim=s.locked;
      const hint=s.locked?(s.until>t?'镜门重开 · '+seconds(s.until-t):'离开门心重开镜门'):'踏进任一扇门 · 折跃突围';
      guide(s,s.locked?null:nearest(p,s.nodes),hint);
    }else if(s.index===1){
      if(t>=s.next){
        setGates(g,s);s.next=t+18-1.35*a;
        pulse(g,s,f,163,lilac);
      }
      let n=0;
      for(const e of g.enemies){
        if(e.hp<=0||e.passedGate||!within(e,f,f.r))continue;
        e.passedGate=true;e.attack=null;e.shootCd=Math.max(e.shootCd,2);
        const angle=random(s)*TAU;
        relocate(e,at(b,angle,29+random(s)*33));
        if(within(e,p,123)){
          const escapement=Math.atan2(b.y-p.y,b.x-p.x);
          relocate(e,bounded(at(p,escapement,152),76));
        }
        e.curse=Math.max(e.curse,4.5);
        impact(g,e,74+t*.105,b,279);
        n++;
      }
      if(n&&a>=1&&ready(g,s,'exit',2.8)){
        pool(g,s,b,134);
        if(a>=2)freezeZone(g,s,b,180,1.61);
        if(a>=3)beam(g,s,f,b,42,111,lilac,152);
      }
      if(n){streak(g,s,f,b,26,lilac);pulse(g,s,b,134,gold);mark(g,s,n);reward(g,Math.min(7,n*2));sound(g,'tail');}
      f.charge=1-clamp((s.next-t)/18,0,1);
      guide(s,f,'引追兵进紫门 · '+seconds(s.next-t)+'后移位');
    }else{
      if(s.rest>t){
        guide(s,null,'星门重组 · '+seconds(s.rest-t));
        return;
      }
      if(s.rest){setGates(g,s);f.dim=b.dim=false;s.rest=0;}
      if(s.chain&&t>=s.until){
        s.chain=0;setGates(g,s);pulse(g,s,f,126,lilac);
      }
      if(within(p,f,f.r)){
        leap(g,s,f,b);
        s.chain++;s.until=t+6.5-.45*a;
        if(a>=1)fireArrow(g,s,p,aqua);
        if(a>=2&&s.chain===2)gather(g,s,p,411,216);
        if(s.chain>=3){
          s.chain=0;area(g,s,p,398,156+t*.25,lilac,380);
          mark(g,s);reward(g,14,6);collect(g,p,640);sound(g,'choose');
          if(a>=3)freezeZone(g,s,p,442,2.74);
          s.rest=t+6.3-.35*a;f.dim=b.dim=true;
        }
        setGates(g,s);
      }
      f.charge=s.chain?clamp((s.until-t)/(6.5-.45*a),0,1):null;
      f.tag='第'+(s.chain+1)+'门';
      guide(s,f,'穿过青门 · '+s.chain+'/3'+(s.chain?' · '+seconds(s.until-t):''));
    }
  }
};

// 04. Wind-ups, hit tests and artwork all use the exact same risk geometry.
function lightning(g,s){
  const i=s.index,t=g.time,p=g.p,a=s.stage;
  s.round++;
  if(i===2){
    const h=s.round%2===1;
    const offset=(random(s)<.5?-1:1)*(112+random(s)*66);
    const gap=h?{x:clamp(p.x+offset,137,W-137),y:p.y}:{x:p.x,y:clamp(p.y+offset,137,H-137)};
    if(Math.abs((h?gap.x-p.x:gap.y-p.y))<86){
      if(h)gap.x=clamp(p.x-offset,137,W-137);
      else gap.y=clamp(p.y-offset,137,H-137);
    }
    const due=t+2.25-.115*a;
    s.risks.push({...gap,h,kind:'wall',r:82,w:91,born:t,due});
    guide(s,gap,'移入青色缺口，或离开雷带');
  }else{
    const lock=i===1?t+1.44:t;
    const due=lock+(i===1?1.84:1.67)-a*.087;
    const r=i===0?104+a*4:156+a*6;
    s.risks.push({...point(p),kind:'bolt',r,born:t,lock,due});
    if(i===0){
      const phase=random(s)*TAU;
      const count=2+a;
      for(let j=0;j<count;j++){
        const o=at(p,phase+j*TAU/count,244+random(s)*58);
        if(o.x<50||o.y<50||o.x>W-50||o.y>H-50)continue;
        s.risks.push({...o,kind:'bolt',r:93,born:t,lock,due});
      }
    }
  }
  sound(g,'alert');
}
function wallTest(p,z){
  const length=Math.abs(z.h?p.x-z.x:p.y-z.y),depth=Math.abs(z.h?p.y-z.y:p.x-z.x);
  if(depth>z.w)return 0;
  return length<=z.r?1:-1;
}
function strike(g,s){
  const i=s.index,p=g.p,t=g.time;
  let danger=false,success=false,n=0;
  for(const z of s.risks){
    if(z.kind==='wall'){
      const hit=wallTest(p,z);
      if(hit===1){
        reward(g,10,3);area(g,s,p,268,118+t*.21,aqua,228);
        success=true;
      }
      if(hit===-1)danger=true;
      for(const e of g.enemies)if(e.hp>0&&wallTest(e,z)===-1)impact(g,e,73+t*.1,z,72);
      for(const dir of [-1,1]){
        const a=z.h?{x:z.x+dir*z.r,y:z.y}:{x:z.x,y:z.y+dir*z.r};
        const b=z.h?{x:dir<0?0:W,y:z.y}:{x:z.x,y:dir<0?0:H};
        streak(g,s,a,b,z.w,red,.37);
      }
    }else{
      danger=danger||within(p,z,z.r);
      if(i===1){
        const marked=z.marked||new Set();
        area(g,s,z,z.r,86+t*.154,rose,161,e=>marked.add(e.id));
        n+=marked.size;
      }else n+=area(g,s,z,z.r,86+t*.154,rose,161);
      pulse(g,s,z,z.r,ice,.41,'bolt');
    }
  }
  if(i===0&&!danger){
    mark(g,s);reward(g,3);
    if(s.stage>=1)ward(g,s,1.46);
    if(s.stage>=2)pool(g,s,s.risks[0],144);
    if(s.stage>=3)for(const z of s.risks)fireArrow(g,s,z,gold);
  }
  if(i===1){
    const o=s.risks[0];
    if(s.stage>=1)areaCurse(g,o,o.r+61);
    if(s.stage>=2)fireArrow(g,s,o,ice);
    if(s.stage>=3)freezeZone(g,s,o,o.r+93,2.18);
  }
  if(i===2&&success){
    const o=s.risks[0];
    if(s.stage>=1)collect(g,o,538);
    if(s.stage>=2)bolts(g,s,o,2,638,ice,140,o.h?Math.PI/2:0);
    if(s.stage>=3)ward(g,s,2);
  }
  if(i===1&&n){mark(g,s,n);reward(g,Math.min(n*2,10));}
  if(i===2&&success)mark(g,s);
  if(danger)g.hit(7+1.9*s.stage);
  if(g.state==='playing')sound(g,'blast');
  s.risks.length=0;s.guide=null;
}
groups.thunder={
  init(g,s){s.next=g.time+1.6;s.hint=['注意脚下红圈','先带雷印，再离开红圈','寻找雷带中的青色缺口'][s.index];},
  update(g,s,dt){
    const t=g.time;
    if(!s.risks.length&&t>=s.next)lightning(g,s);
    const z=s.risks[0];
    if(!z){
      s.hint=['下一轮落雷','雷印即将现身','下一道电幕'][s.index]+' · '+seconds(s.next-t);
      return;
    }
    if(t<z.lock){relocate(z,g.p);s.hint='雷印跟随 · 带向追兵';}
    else{
      if(s.index===1&&!z.marked){
        // A good build can clear the circle during the wind-up. Credit each
        // enemy caught at lock or on impact once per bolt, even if it dies early.
        z.marked=new Set();
        for(const e of g.enemies)if(e.hp>0&&within(e,z,z.r+e.r*.6)){
          z.marked.add(e.id);e.conductingUntil=z.due;
        }
      }
      s.hint=(z.kind==='wall'?'青色缺口安全':z.marked?.size?'已引雷 '+z.marked.size+' · 快撤':'立刻离开红圈')+' · '+seconds(z.due-t);
    }
    if(t>=z.due){
      strike(g,s);
      s.next=t+[4.24,3.26,4.51][s.index]-.43*s.stage;
    }
  }
};

// 05. Delivery, a player-controlled line of fire, and a timing catch.
function newTorches(g,s){
  const n=s.nodes;
  relocate(n[0],scatter(s,g.p,289));
  relocate(n[1],scatter(s,n[0],426));
  relocate(n[2],scatter(s,n[1],464));
  if(within(n[2],n[0],185))relocate(n[2],scatter(s,n[0],238));
  s.chain=0;s.links.length=0;
  for(const f of s.nodes){f.dim=f!==n[0];f.charge=null;}
}
function fallingEmber(g,s){
  const t=g.time,a=s.stage;
  relocate(s.ember,scatter(s,g.p,186+random(s)*88));
  s.ember.dim=false;s.ember.due=t+2.86-.16*a;s.ember.born=t;
  s.ember.charge=0;
  guide(s,s.ember,'站入金圈，接住落火');
}
groups.ember={
  init(g,s){
    if(s.index===0){
      s.ember=node(s,scatter(s,g.p,265),'spark',83,gold,'火种');
      s.bowl=node(s,scatter(s,s.ember,567),'shrine',100,aqua,'火盆');
      s.carry=false;s.trail=[];s.ash=0;
      guide(s,s.ember,'先拾起金色火种');
    }else if(s.index===1){
      for(let i=0;i<3;i++)node(s,C,'torch',81,gold,'火炬'+(i+1));
      newTorches(g,s);guide(s,s.nodes[0],'依次点亮三支火炬');
    }else{
      s.ember=node(s,C,'fall',93,gold);
      fallingEmber(g,s);
    }
  },
  update(g,s,dt){
    const p=g.p,t=g.time,a=s.stage;
    if(s.index===0){
      const f=s.ember,n=s.bowl;
      if(s.embersAt&&s.embersAt<=t){s.embersAt=0;f.hidden=false;n.dim=false;}
      if(!s.carry&&!s.embersAt&&within(p,f,f.r)){
        s.carry=true;f.hidden=true;s.guide=n;reward(g,4);sound(g);
        pulse(g,s,p,122,gold);
      }
      if(s.carry){
        if(s.ash<=t&&(!s.trail.length||!within(p,s.trail[s.trail.length-1],43))){
          s.trail.push({...point(p),born:t,life:3.2,r:53+3*a});
          s.ash=t+.214;
        }
        if(within(p,n,n.r)){
          s.carry=false;f.hidden=true;n.dim=true;s.embersAt=t+4.8-a*.39;
          area(g,s,p,333,140+t*.175,gold,277);
          if(a>=2)gather(g,s,n,542,454);
          if(a>=3)bolts(g,s,n,7,425,gold,83,t);
          reward(g,11,6);collect(g,p,466);mark(g,s);sound(g,'choose');
          relocate(f,scatter(s,p,256+random(s)*120));
          relocate(n,scatter(s,f,598+44*a));
        }
      }
      while(s.trail.length&&s.trail[0].born+s.trail[0].life<=t)s.trail.shift();
      if(nextCycle(g,s,.45)){
        for(const e of g.enemies)if(e.hp>0&&s.trail.some(x=>within(e,x,x.r+e.r))){
          if(a>=1)taint(e);
          impact(g,e,17+t*.03,p);
        }
      }
      if(s.embersAt)guide(s,null,'火种再生 · '+seconds(s.embersAt-t));
      else guide(s,s.carry?n:f,s.carry?'已携火 · 送达青色火盆':'寻找金色火种');
    }else if(s.index===1){
      if(s.rest>t){guide(s,null,'火绳重燃 · '+seconds(s.rest-t));return;}
      if(s.rest){s.rest=0;newTorches(g,s);}
      if(s.chain&&t>=s.until)newTorches(g,s);
      const n=s.nodes[s.chain];
      if(within(p,n,n.r)){
        s.chain++;sound(g,'pickup');pulse(g,s,n,129,gold);
        if(a>=1)area(g,s,n,164,58,gold,99);
        if(a>=2&&s.chain>1)beam(g,s,n,s.nodes[s.chain-2],51,105,gold,170);
        if(a>=3&&s.chain===3)freezeZone(g,s,n,378,2.3);
        if(s.chain===3){
          area(g,s,n,340,166+t*.14,gold,210);reward(g,16,5);mark(g,s);sound(g,'choose');
          s.rest=t+4.7-.32*a;s.chain=0;s.links.length=0;
          for(const o of s.nodes)o.dim=true;
          return;
        }else{
          s.links.length=0;
          link(s,n,p,18,gold,'bridge');
          s.until=t+8.5-.58*a;s.nodes[s.chain].dim=false;
        }
      }
      const next=s.nodes[s.chain];
      if(s.chain){
        next.charge=clamp((s.until-t)/(8.5-.58*a),0,1);
        if(nextCycle(g,s,.52))beam(g,s,s.nodes[s.chain-1],p,21,25+t*.053,gold,24);
      }
      guide(s,next,'点燃第'+(s.chain+1)+'支火炬'+(s.chain?' · '+seconds(s.until-t):''));
    }else{
      const n=s.ember;
      if(n.dim){
        if(t>=s.next)fallingEmber(g,s);
        else guide(s,null,'落火将至 · '+seconds(s.next-t));
        return;
      }
      n.charge=ease(t,n.born,n.due);
      s.hint='接住金色落火 · '+seconds(n.due-t);
      if(t>=n.due){
        if(within(p,n,n.r)){
          const angle=random(s)*TAU;
          for(let i=0;i<8;i++)beam(g,s,n,at(n,angle+i*TAU/8,425),28,62+t*.122,gold,155);
          area(g,s,n,183,115+t*.165,gold,236);
          if(a>=1)collect(g,n,514);
          if(a>=2)freezeZone(g,s,n,303,2.18);
          mark(g,s);reward(g,9,4);sound(g,'blast');
        }else if(a>=3)area(g,s,n,213,128,gold);
        else pulse(g,s,n,119,gold,.4);
        n.dim=true;s.next=t+4.53-.48*a;s.guide=null;
      }
    }
  }
};
// 06. Ice mines release shrapnel, ice spines intercept pursuers and
// thermal vents charge a shock wave. Freezing shares the spell stop clock.
function newMine(g,s,m){
  for(let i=0;i<8;i++){
    const pt=scatter(s,g.p,219+random(s)*304,130);
    if(s.nodes.some(n=>n!==m&&!n.hidden&&within(n,pt,176)))continue;
    relocate(m,pt);m.hidden=false;break;
  }
  m.next=g.time+3;
}
groups.frost={
  init(g,s){
    if(s.index===0){
      for(let i=0;i<4;i++)newMine(g,s,node(s,C,'crag',77,ice));
      s.chain=0;s.until=0;guide(s,nearest(g.p,s.nodes),'撞碎冰柱 · 连破扩大震波');
    }else if(s.index===1){
      s.foot=point(g.p);s.spines=[];
      guide(s,null,'走动布下冰脊，引追兵踏过');
    }else{
      s.spring=node(s,scatter(s,g.p,249),'spring',134,gold,'暖泉');
      guide(s,s.spring,'进入暖泉蓄热');
    }
  },
  update(g,s,dt){
    const t=g.time,p=g.p,a=s.stage;
    if(s.index===0){
      if(t>s.until)s.chain=0;
      for(const m of s.nodes){
        if(m.hidden){if(t>=m.next)newMine(g,s,m);continue;}
        if(within(p,m,m.r)){
          s.chain=Math.min(5,s.chain+1);s.until=t+5.8;
          m.hidden=true;m.next=t+10.15-.57*a;
          const r=145+31*s.chain;
          area(g,s,m,r,57+t*.112,ice,70,e=>{cold(g,s,e,1.95);if(a>=1)taint(e);});
          if(s.chain>=2&&a>=2&&ready(g,s,'crag',6))ward(g,s,1.7);
          if(a>=3)pool(g,s,m,r*.69);
          for(let j=0;j<6;j++)beam(g,s,m,at(m,t+j*TAU/6,r+114),15,23+a*7,ice);
          mark(g,s);reward(g,5,1);sound(g,'splash');
        }else if(distance(p,m)>1070&&t>=m.next)newMine(g,s,m);
      }
      const n=nearest(p,s.nodes,n=>!n.hidden);
      guide(s,n||null,s.chain?'连破 '+s.chain+' · '+seconds(s.until-t)+'内撞冰':'撞碎冰柱，冻结周围敌群');
    }else if(s.index===1){
      const list=s.spines;
      while(list.length&&list[0].expiry<=t)list.shift();
      if(!within(p,s.foot,77)){
        list.push({...point(s.foot),dir:s.dir,expiry:t+5+a*.45});
        relocate(s.foot,p);if(list.length>22)list.shift();
      }
      if(nextCycle(g,s,.13)){
        for(const e of g.enemies){
          if(e.hp<=0||e.iceGrace>t||!list.some(n=>Math.abs(n.x-e.x)<87&&within(e,n,51+e.r)))continue;
          e.iceGrace=t+2.4;
          cold(g,s,e,1.48);
          if(a>=1&&ready(g,s,'splinter',1.12))area(g,s,e,117,44,ice,30);
          if(a>=2)taint(e);
          if(a>=3&&ready(g,s,'coldHeal',2))reward(g,2,2);
          impact(g,e,46+t*.072,p);
          if(!e.frostScored){e.frostScored=true;mark(g,s);}
          pulse(g,s,e,67,ice,.41,'crack');
        }
      }
      if(!list.length&&within(p,s.foot,77))s.hint='移动生成冰脊，截住追兵';
      else s.hint='冰脊 '+list.length+' 段 · 绕行诱敌';
    }else{
      const n=s.spring,inside=within(p,n,n.r);
      const full=s.charge>=1;
      if(inside){
        s.charge=Math.min(1,s.charge+dt/(2.15-.17*a));
        if(a>=1&&ready(g,s,'steam',1.1))collect(g,n,458);
        if(!full&&s.charge>=1){
          pulse(g,s,n,187,gold);sound(g,'pickup');
          if(a>=2)bolts(g,s,n,4,476,ice,125,s.dir);
        }
      }else if(full){
        area(g,s,p,355+25*a,154+t*.23,gold,393);
        if(a>=3)ward(g,s,1.94);
        collect(g,p,617);reward(g,12,5);mark(g,s);sound(g,'blast');
        s.charge=0;relocate(n,scatter(s,p,360+a*27));
      }
      n.charge=s.charge;
      guide(s,s.charge>=1?null:n,s.charge>=1?'热量已满 · 走出暖泉':(inside?'蓄热 ':'前往暖泉 ')+Math.floor(100*s.charge)+'%');
    }
  }
};

// 07. The first echo uses a time-indexed trail. The mirror stays opposite the
// player around an anchor. Reunion requires a deliberate out-and-back route.
groups.twin={
  init(g,s){
    s.echo=point(g.p);s.echo.dir=0;s.echo.attack=0;
    if(s.index===0){
      s.trace=[{...point(g.p),dir:0,t:g.time}];
      s.next=g.time+.06;s.beat=g.time+2.6;
      guide(s,null,'绕行拉怪，蛇影从背后切入');
    }else if(s.index===1){
      s.mirror=node(s,C,'mirror',42,lilac);
      s.mirror.x-=110;
      s.blade=link(s,g.p,s.echo,22,aqua,'thread');
      guide(s,s.mirror,'绕银镜转身，光刃横扫敌群');
    }else{
      s.anchor=node(s,C,'orbit',258,lilac);s.anchor.width=12;
      s.inner=node(s,C,'landing',97,aqua);
      s.inner.dim=true;s.phase='out';
      guide(s,null,'先离开外环，再折返夹击');
    }
  },
  update(g,s,dt){
    const e=s.echo,p=g.p,t=g.time,a=s.stage;
    if(s.index===0){
      const delay=2.45-.24*a;
      if(t>=s.next){
        s.trace.push({...point(p),dir:s.dir,t});
        s.next=t+.066;
      }
      const tr=s.trace;
      while(tr.length>2&&tr[1].t<t-delay)tr.shift();
      if(tr.length>=2){
        const [b,c]=tr;
        const k=ease(t-delay,b.t,c.t);
        relocate(e,pointAlong(b,c,k));e.dir=c.dir;
      }
      if(s.echoPulse&&s.echoPulse.at<=t){
        area(g,s,s.echoPulse,196,68,aqua,134);s.echoPulse=null;
      }
      if(nextCycle(g,s,1.17-.08*a)){
        if(a>=2)collect(g,e,273);
        const prey=nearest(e,g.enemies,o=>o.hp>0&&within(o,e,204));
        if(prey){
          e.attack=t+.31;e.dir=Math.atan2(prey.y-e.y,prey.x-e.x);
          mark(g,s,area(g,s,e,176+a*13,51+t*.091,aqua,140,a>=1?taint:null));
          if(a>=3)s.echoPulse={...point(e),at:t+.47};
          sound(g,'tail');
        }
      }
      s.hint='蛇影延迟 '+delay.toFixed(1)+' 秒 · 迂回诱敌';
      s.guide=e;
    }else if(s.index===1){
      const m=s.mirror;
      if(!within(p,m,476))towards(m,p,dt*(p.speed+26));
      relocate(e,bounded({x:2*m.x-p.x,y:2*m.y-p.y},95));
      e.dir=Math.atan2(p.y-e.y,p.x-e.x);
      if(nextCycle(g,s,1.45-.115*a)&&!within(p,e,75)){
        const n=beam(g,s,p,e,30,49+t*.094,aqua,89);
        mark(g,s,n);if(n)reward(g,Math.min(n,6));
        if(a>=1)area(g,s,m,141,55,aqua);
        if(a>=2)freezeZone(g,s,m,172,1.3);
        if(a>=3)beam(g,s,e,at(p,e.dir,284),37,65,lilac);
        e.attack=t+.29;sound(g,'tail');
      }
      s.blade.active=t<s.beat-.81;
      guide(s,m,within(p,m,91)?'远离银镜，拉长光刃':'绕银镜转身，光刃横扫敌群');
    }else{
      const o=s.anchor,r=s.inner;
      e.dir=Math.atan2(p.y-e.y,p.x-e.x);
      if(s.rest>t){
        guide(s,null,'合击蓄能 · '+seconds(s.rest-t));return;
      }
      if(s.rest){
        s.rest=0;o.hidden=false;r.dim=true;
        relocate(e,p);relocate(o,p);relocate(r,p);
      }
      if(s.phase==='out'&&!within(p,e,o.r)){
        s.phase='in';s.until=t+6.2-.57*a;
        if(a>=1)fireArrow(g,s,e,aqua);
        pulse(g,s,e,133,aqua);sound(g,'pickup');
      }else if(s.phase==='in'){
        if(within(p,e,r.r)){
          area(g,s,e,379,153+t*.21,aqua,397);
          if(a>=2)pool(g,s,e,204);
          if(a>=3)ward(g,s,2.5);
          reward(g,16,6);collect(g,e,600);mark(g,s);sound(g,'blast');
          e.attack=t+.39;s.phase='out';s.rest=t+4.6-.28*a;
          o.hidden=true;r.dim=true;return;
        }else if(t>=s.until){
          pulse(g,s,e,96,lilac);
          relocate(e,p);relocate(o,p);relocate(r,p);s.phase='out';
        }
      }
      const home=s.phase==='in';
      r.dim=!home;o.hidden=home;
      r.charge=home?clamp((s.until-t)/(6.2-.57*a),0,1):null;
      guide(s,home?e:null,home?'返回蛇影身边 · '+seconds(s.until-t):'冲出紫环，为蛇影蓄力');
    }
  }
};

// 08. Ownership is spatial. A triangle only hits points inside its edges.
function triangleContains(p,a,b,c){
  const cross=(u,v)=>(v.x-u.x)*(p.y-u.y)-(v.y-u.y)*(p.x-u.x);
  const x=cross(a,b),y=cross(b,c),z=cross(c,a);
  return x>=0&&y>=0&&z>=0||x<=0&&y<=0&&z<=0;
}
function newPegs(g,s){
  const base=bounded(g.p,459),dir=random(s)*TAU;
  for(let i=0;i<s.nodes.length;i++){
    const n=s.nodes[i];
    relocate(n,at(base,dir+i*TAU/s.nodes.length,291+24*s.stage));
    n.dim=false;n.charge=0;n.color=gold;
  }
  s.picked=[];s.links.length=0;s.next=0;
}
function tileAt(p,grid){
  const i=Math.floor((p.x-grid.x)/grid.w),j=Math.floor((p.y-grid.y)/grid.w);
  return {i,j,key:i+j*64,x:grid.x+(i+.5)*grid.w,y:grid.y+(j+.5)*grid.w};
}
groups.domain={
  init(g,s){
    if(s.index===0){
      for(let i=0;i<3;i++){
        const n=node(s,at(C,-Math.PI/2+i*TAU/3,398),'flag',129,gold,'圣碑');
        n.charge=0;n.until=0;n.fire=0;
      }
      guide(s,nearest(g.p,s.nodes),'进入金圈，夺回圣碑');
    }else if(s.index===1){
      for(let i=0;i<5;i++)node(s,C,'peg',78,gold);
      newPegs(g,s);guide(s,nearest(g.p,s.nodes),'触碰三枚界钉围出符阵');
    }else{
      s.grid={w:160,x:0,y:40};s.tiles=new Map();s.reclaimed=new Set();s.oldKey=null;
      guide(s,null,'经过石板，点亮相邻领地');
    }
  },
  update(g,s,dt){
    const t=g.time,p=g.p,a=s.stage;
    if(s.index===0){
      let total=0;
      for(const n of s.nodes){
        if(n.until>t){
          total++;n.charge=clamp((n.until-t)/36,0,1);
          if(t>=n.fire){
            if(a>=1)collect(g,n,334);
            if(a>=2)for(const other of s.nodes)if(other.until>t&&n.x<other.x)beam(g,s,n,other,31,69,aqua);
            area(g,s,n,261,53+t*.097,aqua,108);
            n.fire=t+2.23-.18*a;
          }
          continue;
        }
        if(n.until){n.until=0;n.color=gold;n.charge=0;n.tag='圣碑';}
        if(within(p,n,n.r)){
          n.charge=Math.min(1,n.charge+dt/(2.5-.19*a));
          if(n.charge>=1){
            n.until=t+36-3*a;n.color=aqua;n.tag='占领';
            if(a>=3)freezeZone(g,s,n,319,2.85);
            mark(g,s);reward(g,9,5);pulse(g,s,n,202,aqua);sound(g,'choose');
          }
        }else n.charge=Math.max(0,n.charge-dt*.15);
      }
      const dest=nearest(p,s.nodes,n=>!n.until);
      guide(s,dest,total===3?'三碑共鸣 · 守住领地':'已守 '+total+'/3 · 占领金色圣碑');
    }else if(s.index===1){
      if(s.next){
        if(t>=s.next)newPegs(g,s);
        else{return;}
      }
      const n=nearest(p,s.nodes,n=>!n.dim);
      if(n&&within(p,n,n.r)){
        const prev=s.picked.at(-1);
        if(prev)link(s,prev,n,15,aqua,'thread');
        n.dim=true;n.color=aqua;n.charge=1;s.picked.push(n);
        pulse(g,s,n,105,aqua);sound(g,'pickup');
        if(a>=1)area(g,s,n,131,74,aqua,94);
        if(s.picked.length===3){
          const [x,y,z]=s.picked;
          link(s,z,x,15,aqua,'thread');
          const midpoint={x:(x.x+y.x+z.x)/3,y:(x.y+y.y+z.y)/3};
          for(const e of g.enemies)if(e.hp>0&&triangleContains(e,x,y,z)){
            e.curse=Math.max(5,e.curse);impact(g,e,159+t*.228,midpoint,108);
          }
          if(a>=2)for(const side of s.links)beam(g,s,side.a,side.b,35,78,aqua);
          if(a>=3)pool(g,s,midpoint,191);
          s.next=t+4.1;reward(g,14,5);mark(g,s);sound(g,'curse');
          guide(s,null,'三角阵闭合 · 咒缚阵内菌怪');
          return;
        }
      }
      guide(s,nearest(p,s.nodes,n=>!n.dim),'触碰界钉 · '+s.picked.length+'/3');
    }else{
      const grid=s.grid,n=tileAt(p,grid),cells=s.tiles;
      for(const tile of cells.values())if(t>=tile.until)cells.delete(tile.key);
      if(n.key!==s.oldKey){
        s.oldKey=n.key;
        if(!cells.has(n.key)){
          const linked=[1,-1,64,-64].some(d=>cells.has(n.key+d));
          cells.set(n.key,{...n,until:t+27,born:t});
          if(a>=2&&s.reclaimed.has(n.key)&&ready(g,s,'reclaim',1.34))area(g,s,n,161,79,gold,209);
          s.reclaimed.add(n.key);
          mark(g,s);reward(g,linked?2:1);
          if(linked&&t>=s.next){
            if(a>=1)collect(g,n,357);
            if(a>=3&&ready(g,s,'cross',2.4))bolts(g,s,n,4,375,aqua,71);
            area(g,s,n,182,43+t*.067,aqua,109);
            s.next=t+1.15-.08*a;
          }else pulse(g,s,n,82,aqua,.36);
        }
      }
      if(nextCycle(g,s,.45)){
        for(const e of g.enemies)if(e.hp>0){
          const key=Math.floor((e.x-grid.x)/grid.w)+Math.floor((e.y-grid.y)/grid.w)*64;
          const tile=cells.get(key);
          if(tile&&key!==n.key)tile.until-=1.22;
        }
      }
      s.hint='守住 '+cells.size+' 块 · 连片触发震波';
    }
  }
};
// 09. Gameplay beats are driven by simulation time. The ring makes the cue
// readable with music off; upgrades and pauses cannot make a beat drift.
function nextBeat(g,s){
  const i=s.index,a=s.stage;
  const period=[5.64,4.94,4.6][i]-.36*a;
  s.start=g.time;
  s.period=period*(s.round%4===3&&a>=2?1.28:1);
  s.next=s.start+s.period;
  s.preClick=0;s.charge=0;s.still=0;s.charged=false;s.round++;
  if(i===0){
    relocate(s.drum,scatter(s,g.p,290+random(s)*110,302));
    s.drum.r=147+21*(s.round%3);s.drum.width=110;
  }
}
groups.rhythm={
  init(g,s){
    s.drum=node(s,g.p,'drum',129,s.index===1?ice:gold);
    s.drum.width=20;
    if(s.index===2)s.aim=link(s,g.p,at(g.p,0,530),24,gold,'aim');
    nextBeat(g,s);
    guide(s,s.index===0?closestRing(g.p,s.drum,s.drum.r):null,['踏上金环，等待重拍','移动充能，重拍前停步','奔跑蓄力，转向瞄准'][s.index]);
  },
  update(g,s,dt){
    const i=s.index,n=s.drum,t=g.time,a=s.stage,p=g.p,left=s.next-t;
    n.charge=ease(t,s.start,s.next);
    if(i!==0){
      relocate(n,p);
      s.still=s.moved<dt*9?s.still+dt:0;
      s.charge=clamp(s.charge+s.moved/(i===1?161:427),0,1);
    }
    if(i===0){
      const on=Math.abs(distance(p,n)-n.r)<=n.width/2;
      n.active=on;
      guide(s,closestRing(p,n,n.r),(on?'站稳金环':'沿金环移动')+' · '+seconds(left));
    }else if(i===1){
      n.active=s.charge>=1&&s.still>=.28;
      if(a>=2&&s.charge>=1&&!s.charged){
        area(g,s,p,149,49,ice,217);s.charged=true;
      }
      s.hint=s.charge<1?'移动充能 '+Math.floor(s.charge*100)+'%':left<=1.35?'现在停步 · '+seconds(left):'已蓄满 · '+seconds(left)+'后重拍';
    }else{
      n.active=s.charge>=.55;
      s.aim.w=26+52*s.charge;
      relocate(s.aim.b,at(p,s.dir,520+182*s.charge));
      s.hint='战吼 '+Math.floor(s.charge*100)+'% · '+seconds(left)+'后释放';
    }
    const pre=left<=.46?2:left<=.94?1:0;
    if(pre>s.preClick){s.preClick=pre;sound(g,'click');}
    if(left>0)return;
    if(i===0&&n.active){
      if(a>=1)collect(g,n,613);
      if(a>=2)freezeZone(g,s,n,n.r+161,1.7);
      if(a>=3)fireArrow(g,s,n,gold,654,147);
      area(g,s,n,n.r+163,117+t*.19,gold,256);
      mark(g,s);reward(g,9,4);
    }else if(i===1&&n.active){
      area(g,s,p,316+16*a,55+t*.119,ice,0,e=>cold(g,s,e,2.46));
      if(a>=1)pool(g,s,p,126);
      if(a>=3)for(const e of s.frozen.slice(0,4))if(e.hp>0)area(g,s,e,123,68,ice);
      mark(g,s);reward(g,7,3);
    }else if(i===2&&s.charge>.055){
      if(a>=2&&s.charge>=1)for(const e of g.enemies)if(e.hp>0&&segmentSq(e,p,s.aim.b)<(s.aim.w+e.r)**2)taint(e);
      let hits=beam(g,s,p,s.aim.b,s.aim.w,73+s.charge*(90+t*.23),gold,291);
      if(a>=1)hits+=beam(g,s,p,at(p,s.dir,-412),49,71,gold,103);
      if(a>=3)for(const side of [-1,1])hits+=beam(g,s,p,at(p,s.dir+.63*side,447),39,111,ice,129);
      mark(g,s,hits);reward(g,Math.min(hits,9));
    }
    sound(g,n.active?'legion':'tail');
    pulse(g,s,n,n.r+82,n.active?n.color:'#c1bad2');
    nextBeat(g,s);
  }
};

// 10. Blood marks are bound to live ids. A kill queues a reward so that
// chaining never causes a second call into damage() while the first is active.
function assignPrey(g,s,from=g.p){
  let prey=nearest(from,g.enemies,e=>e.hp>0&&!e.trialMark&&e.type!=='elite'&&
    (s.chain>0||!within(e,g.p,220))&&within(e,g.p,665));
  if(!prey)prey=nearest(from,g.enemies,e=>e.hp>0&&!e.trialMark&&e.type!=='elite');
  if(!prey)return false;
  if(s.index===0&&!prey.claimed){
    prey.hp=prey.maxHp=prey.maxHp*(3.3+s.stage*.29);
    prey.claimed=true;prey.speed*=1.18;
  }
  prey.trialMark=true;
  s.prey=prey;
  s.until=g.time+(s.chain?9.6-.73*s.stage:19-1.18*s.stage);
  guide(s,prey,'靠近血印，击杀目标');
  pulse(g,s,prey,118,red);
  return true;
}
groups.hunt={
  init(g,s){
    s.prey=null;s.chain=0;s.dropped=null;
    if(s.index===2){s.medal=node(s,C,'medal',94,gold,'徽章');s.medal.hidden=true;}
    assignPrey(g,s);
  },
  kill(g,s,e){
    if(e!==s.prey)return;
    e.trialMark=false;s.prey=null;
    if(g.time<=s.until)s.dropped=point(e);
  },
  update(g,s,dt){
    const t=g.time,a=s.stage,i=s.index;
    if(s.dropped){
      const pos=s.dropped;s.dropped=null;
      if(i===0){
        area(g,s,pos,291,96+t*.179,red,382);
        if(a>=1)pool(g,s,pos,177);
        collect(g,pos,a>=2?921:468);
        if(a>=3)ward(g,s,2.37);
        reward(g,10,5);mark(g,s);
        s.next=t+11.2-.87*a;sound(g,'blast');
      }else if(i===1){
        s.chain++;reward(g,4,1);pulse(g,s,pos,144,aqua);
        if(a>=1)area(g,s,pos,111,61,red);
        if(s.chain>=3){
          mark(g,s);reward(g,15,5);area(g,s,pos,328,123+t*.16,gold,198);
          if(a>=3)freezeZone(g,s,g.p,328,2.42);
          s.next=t+10.6-.74*a;s.chain=0;sound(g,'choose');
        }else{
          s.until=t+9.6-.73*a;
          if(assignPrey(g,s,pos)&&a>=2){
            const target=s.prey;
            streak(g,s,pos,target,20,ice);
            // Leave at least one hit point so the next marked kill still counts.
            impact(g,target,Math.max(0,Math.min(62,(target.hp-1)/(1+g.p.vulnerability)/g.p.power)),pos);
          }
          sound(g,'pickup');
        }
      }else{
        relocate(s.medal,bounded(pos,97));s.medal.hidden=false;s.until=t+10.8-a*.84;
        if(a>=1)collect(g,pos,534);
        if(a>=2)pool(g,s,pos,147);
        pulse(g,s,pos,163,gold);sound(g,'pickup');
      }
    }
    if(s.prey&&t>s.until){
      s.prey.trialMark=false;s.prey=null;s.chain=0;s.next=t+1;
    }
    if(i===2&&s.ward>t&&a>=3&&ready(g,s,'ward',.91))area(g,s,g.p,177,71,gold,212);
    if(i===2&&!s.medal.hidden){
      const n=s.medal;
      n.charge=clamp((s.until-t)/(10.8-a*.84),0,1);
      guide(s,n,'拾回徽章 · '+seconds(s.until-t));
      if(within(g.p,n,n.r)){
        ward(g,s,3.2);
        area(g,s,n,275,126+t*.183,gold,291);
        reward(g,11,3);mark(g,s);sound(g,'choose');
        n.hidden=true;s.next=t+9.62-.67*a;
      }else if(t>s.until){n.hidden=true;s.next=t+1;}
      if(!n.hidden)return;
    }
    if(!s.prey&&s.chain&&t>s.until)s.chain=0;
    if(!s.prey&&t>=s.next)assignPrey(g,s);
    if(s.prey){
      guide(s,s.prey,(i===1?'连猎 '+s.chain+'/3':i===0?'击杀血印':'击破印记')+' · '+seconds(s.until-t));
    }else guide(s,null,s.ward>t?'徽章守护 · '+seconds(s.ward-t):'搜寻下一个猎物');
  }
};

// 11. Displacement is integrated in world units. It is bounded separately
// from the player's own movement and never reverses a full-strength input.
function gravityMove(p,o,speed,dt,m){
  const d=distance(p,o);
  if(d<2)return;
  const k=Math.min(1,speed*dt/d);
  p.x+=(o.x-p.x)*k;p.y+=(o.y-p.y)*k;limit(p,m);
}
function starPositions(s,p,r){
  const n=s.stars.length;
  for(let i=0;i<n;i++)relocate(s.stars[i],at(p,s.spin+i*TAU/n,r));
}
groups.tide={
  init(g,s){
    if(s.index===0){
      s.tide=node(s,C,'orbit',266,aqua);
      s.tide.width=115;s.direction=1;s.next=g.time+6.3;s.start=g.time;
      guide(s,closestRing(g.p,s.tide,s.tide.r),'跟随潮环，换潮时释放浪涌');
    }else if(s.index===1){
      s.vortex=node(s,scatter(s,g.p,283),'vortex',159,lilac);
      s.next=g.time+14;
      guide(s,s.vortex,'将追兵引入漩涡中央');
    }else{
      s.stars=[];s.spin=0;s.radius=93;
      for(let i=0;i<3;i++)node(s,at(C,i*TAU/3,232),'star',73,ice);
      guide(s,s.nodes[0],'收集星屑召出环绕飞刃');
    }
  },
  before(g,s,dt){
    const t=g.time,a=s.stage;
    if(s.index===0){
      const o=s.tide;
      if(within(g.p,o,766))gravityMove(g.p,o,-s.direction*(38+5*a),dt,90);
      for(const e of g.enemies)if(e.hp>0&&!e.attack&&!(e.stopUntil>t)&&within(e,o,674)){
        gravityMove(e,o,-s.direction*(22+4*a),dt,74);
      }
    }else if(s.index===1){
      const o=s.vortex;
      if(within(g.p,o,365))gravityMove(g.p,o,39,dt,90);
      for(const e of g.enemies)if(e.hp>0&&!e.attack&&!(e.stopUntil>t)&&within(e,o,434)){
        gravityMove(e,o,e.type==='elite'?51:98+13*a,dt,74);
      }
    }
  },
  update(g,s,dt){
    const t=g.time,p=g.p,a=s.stage;
    if(s.index===0){
      const n=s.tide;
      n.charge=ease(t,s.start,s.next);
      n.r=s.direction>0?193+n.charge*154:347-n.charge*154;
      n.active=Math.abs(distance(p,n)-n.r)<=n.width/2;
      if(t>=s.next){
        if(n.active){
          let hits=0;
          for(const e of g.enemies)if(e.hp>0&&Math.abs(distance(e,n)-n.r)<148+e.r){
            if(a>=2)taint(e);
            impact(g,e,151+t*.2,n,277*s.direction);hits++;
          }
          if(a>=1)collect(g,n,642);
          if(a>=3)bolts(g,s,n,4,708,aqua,144,t*.61);
          mark(g,s);reward(g,Math.min(14,hits+5),4);sound(g,'blast');
          pulse(g,s,n,n.r,aqua,.65,'ring');
        }
        s.direction*=-1;s.start=t;s.next=t+6.3-.44*a;s.round++;
      }
      n.flow=s.direction;
      guide(s,closestRing(p,n,n.r),(s.direction>0?'涨潮外推':'退潮内拉')+' · '+seconds(s.next-t)+'后换潮');
    }else if(s.index===1){
      const o=s.vortex;
      if(t>=s.next){
        if(a>=2)s.lastVortex={...point(o),at:t+1.28};
        relocate(o,scatter(s,p,298+13*a));s.next=t+14-.86*a;s.round++;
        pulse(g,s,o,233,lilac);
      }
      if(s.lastVortex&&s.lastVortex.at<=t){
        area(g,s,s.lastVortex,279,103,lilac,144);s.lastVortex=null;
      }
      if(a>=3&&ready(g,s,'vortex',3))freezeZone(g,s,o,163,1.38);
      o.charge=clamp((s.next-t)/14,0,1);
      if(nextCycle(g,s,.33)){
        let captured=0;
        for(const e of g.enemies)if(e.hp>0&&within(e,o,o.r+e.r)){
          if(!e.devoured){e.devoured=true;captured++;}
          if(a>=1)taint(e);
          impact(g,e,26+t*.052,o);
        }
        if(captured){
          mark(g,s,captured);reward(g,Math.min(7,captured));
          pulse(g,s,o,o.r,lilac,.35);
        }
      }
      guide(s,o,'引怪入涡 · '+seconds(s.next-t)+'后移位');
    }else{
      const stars=s.stars;
      while(stars.length&&stars[0].until<=t)stars.shift();
      for(const n of s.nodes){
        if(n.hidden){
          if(t>=n.next){relocate(n,scatter(s,p,259+113*random(s)));n.hidden=false;}
          continue;
        }
        if(within(p,n,n.r)){
          n.hidden=true;n.next=t+8.24-a*.51;
          if(a>=1)area(g,s,n,177,80,ice,147);
          for(let i=0;i<(a>=3?2:1);i++){
            if(stars.length>=5)stars.shift();
            stars.push({...point(p),until:t+22});
          }
          reward(g,4,1);pulse(g,s,n,113,ice);sound(g,'choose');
        }else if(!within(n,p,976))relocate(n,scatter(s,p,361));
      }
      s.spin+=dt*(2.91+a*.24);
      s.radius+=((s.moved>dt*15?218:86)-s.radius)*Math.min(1,dt*4);
      starPositions(s,p,s.radius);
      if(stars.length&&nextCycle(g,s,.073)){
        const old=s.score;
        for(const e of g.enemies)if(e.hp>0&&!(e.starHit>t)&&stars.some(b=>within(e,b,e.r+41))){
          if(a>=2){e.poison=Math.max(e.poison,2.37);e.stacks=Math.max(e.stacks,1);}
          impact(g,e,42+t*.087,p,67);e.starHit=t+.32;mark(g,s);
          pulse(g,s,e,54,ice,.19,'crack');
        }
        if(s.score!==old)sound(g,'tail');
      }
      guide(s,nearest(p,s.nodes,n=>!n.hidden),stars.length?'星刃 '+stars.length+' 枚 · 行走外扩':'收集星屑，召出星刃');
    }
  }
};
// 12. Brood queens are real engine monsters, so poison, armour, curses,
// knockback, companions, XP and existing kill effects work on every form.
function queen(g,s,where,form=0){
  const e=g.spawn(form===0?'elite':'melee',bounded(where,102));
  e.queen=true;e.form=form;
  if(form===0){
    e.giant=true;e.regalia=s.index;e.r=50;
    const power=1+.12*(g.spells?.ids.length||0);
    e.speed*=1.13+s.stage*.045;
    e.maxHp=e.hp=Math.round(e.maxHp*[1.76,.82,1.16][s.index]*power);
    e.damage*=.88;
    if(s.index===0)e.trialArmor=.47;
  }else{
    const baby=form===2;
    e.hp=e.maxHp=e.maxHp*(baby?.86:2.1);
    e.speed*=baby?1.48:1.21;
    e.damage*=baby?.63:.8;
    e.stopUntil=g.time+.61;
  }
  s.brood.push(e);
  pulse(g,s,e,form?99:210,rose);
  return e;
}
function beginBrood(g,s){
  const p=g.p;
  const pos=scatter(s,p,436);
  const e=queen(g,s,pos);
  s.bondUntil=0;s.next=0;s.round++;s.beat=g.time+5;
  if(s.index===0){
    s.spear.hidden=false;
    relocate(s.spear,scatter(s,p,289));
    s.spear.ready=true;s.spearNext=0;
  }else if(s.index===1){
    const theta=Math.atan2(pos.y-p.y,pos.x-p.x);
    const b=bounded(at(p,theta+.84,465));
    queen(g,s,within(b,p,250)||within(b,e,167)?scatter(s,p,411):b);
    link(s,...s.brood,7,rose,'thread');
  }
  sound(g,'warning');
}
function broodCleared(g,s){
  mark(g,s);reward(g,15,4);collect(g,g.p,625);
  if(s.index===1&&s.stage>=2)area(g,s,g.p,483,199,rose,320);
  if(s.index===2&&s.stage>=3)ward(g,s,4);
  pulse(g,s,g.p,217,gold,.65,'star');sound(g,'choose');
  s.next=g.time+34.5-s.stage*2.1;
  s.risks.length=0;s.links.length=0;
  if(s.spear)s.spear.hidden=true;
}
function heavyFoot(g,s,e){
  const t=g.time;
  if(!s.risks.length&&t>=s.beat){
    if(within(e,g.p,392)&&!(e.stopUntil>t)){
      s.risks.push({kind:'stomp',...point(e),r:211+s.stage*13,born:t,due:t+1.98-.09*s.stage});
      sound(g,'alert');
    }else s.beat=t+.5;
  }
  const z=s.risks[0];
  if(z&&t>=z.due){
    pulse(g,s,z,z.r,red,.42,'ring');
    if(s.stage>=3)taint(e);
    if(within(z,g.p,z.r))g.hit(12+2*s.stage);
    s.risks.length=0;s.beat=t+6-.65*s.stage;
    if(g.state==='playing')sound(g,'blast');
  }
}
groups.mother={
  init(g,s){
    s.brood=[];s.fallen=[];s.next=g.time+2.4;
    if(s.index===0){
      s.spear=node(s,C,'spear',93,gold,'破甲');s.spear.hidden=true;
    }
    guide(s,null,'巢母即将抵达');
  },
  kill(g,s,e){
    if(e.queen)s.fallen.push({...point(e),form:e.form});
  },
  update(g,s,dt){
    const t=g.time,a=s.stage,i=s.index;
    if(s.next){
      if(t<s.next){guide(s,null,'下一窝巢母 · '+seconds(s.next-t));return;}
      beginBrood(g,s);
    }
    if(s.fallen.length){
      s.brood=s.brood.filter(e=>e.hp>0);
      s.links.length=0;
      if(i===1&&s.brood.length===1){
        s.bondUntil=t+24-2*a;
        if(a>=1)s.brood[0].curse=Math.max(5,s.brood[0].curse);
        if(a>=3)cold(g,s,s.brood[0],4.25);
      }
      if(i===2)for(const fallen of s.fallen){
        if(fallen.form>=2)continue;
        if(a>=1)pool(g,s,fallen,125);
        const count=fallen.form===0?3+(a>=2?1:0):2;
        const theta=random(s)*TAU;
        for(let k=0;k<count;k++){
          const pos=at(fallen,theta+k*TAU/count,122);
          const safe=within(g.p,pos,102)?at(g.p,theta+k*TAU/count,135):pos;
          const child=queen(g,s,safe,fallen.form+1);
          if(a>=2)taint(child);
        }
      }
      s.fallen.length=0;
      if(!s.brood.length)broodCleared(g,s);
    }
    if(!s.brood.length){
      guide(s,null,'巢穴平息 · '+seconds(s.next-t)+'后再临');return;
    }
    const e=nearest(g.p,s.brood);
    if(i===0){
      const n=s.spear;
      if(t>=s.spearNext&&!n.ready){
        n.ready=true;n.hidden=false;relocate(n,scatter(s,g.p,258));
      }
      if(n.ready&&within(g.p,n,n.r)){
        n.ready=false;n.hidden=true;s.spearNext=t+7.5-.4*a;
        const armor=e.trialArmor;
        e.trialArmor=0;
        e.curse=Math.max(e.curse,4.2);
        streak(g,s,n,e,38,gold,.47);
        pulse(g,s,e,129,gold,.57,'crack');
        if(armor&&a>=1)cold(g,s,e,3.12);
        if(armor&&a>=2)area(g,s,g.p,195,122,ice,244);
        g.damage(e,e.maxHp*(armor?.38:.19),'trial');
        sound(g,'legion');
        if(e.hp<=0){
          s.fallen.length=0;s.brood.length=0;broodCleared(g,s);
          guide(s,null,'巢母已倒下 · 迎接下一窝');return;
        }
      }
      heavyFoot(g,s,e);
      const alert=s.risks.length&&within(g.p,s.risks[0],s.risks[0].r);
      guide(s,n.ready?n:e,alert?'离开红圈，躲开重踏':n.ready?'踏上金矛祭印，重创巢母':'已破甲 · 靠近输出');
    }else if(i===1){
      if(s.brood.length===2){
        for(const q of s.brood)q.hp=Math.min(q.maxHp,q.hp+q.maxHp*dt*.009);
        guide(s,e,'双冠互愈 · 先削弱两只');
      }else if(t>=s.bondUntil){
        const q=queen(g,s,scatter(s,e,369));
        q.hp=q.maxHp*.41;
        link(s,e,q,7,rose,'thread');s.bondUntil=0;sound(g,'warning');
        guide(s,e,'共生复苏 · 再次削弱双冠');
      }else guide(s,e,'斩断共生 · '+seconds(s.bondUntil-t));
    }else{
      guide(s,e,e.giant?'击破巢母，防备裂殖':'清除分裂体 · 剩余 '+s.brood.length);
    }
  }
};
// End of chapter implementations.
return {modes,create,before,after,kill,status};
});
