/* Optional chapter loadouts. Each art appears in exactly nine of the
   thirty-six recommended sets. A player can always change any of the three. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.SerpentBuilds=factory();
})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const pick=(ids,name,tip)=>({ids:ids.split(' '),name,tip});
return {
  beacon:[
    pick('orbit gale frost','风刃逐焰','贴着火圈内沿走，用月刃追割尾击震退的敌人。'),
    pick('gravity meteor stasis','星火渡桥','跟随桥心移动，让引力井聚拢陨火的目标。'),
    pick('archers lance ward','灯前列阵','贴灯缓行，护盾亮起时再穿过包围。')
  ],
  bastion:[
    pick('lotus gravity meteor','炉心红莲','绕炉走半圈，把追兵引进赤莲和毒池。'),
    pick('frost lance gale','霜矛换防','沿双塔直线换防，用光矛贯穿减速的敌人。'),
    pick('orbit ward bolt','雷轮守城','在金环上绕行，转动炮口迎击近敌。')
  ],
  gate:[
    pick('lotus gale siphon','回廊毒风','穿门前先留下赤莲，落地后绕开怪群。'),
    pick('archers lotus stasis','逐客伏兵','把追兵引入紫门，影卫优先射击被诅咒的敌人。'),
    pick('orbit frost ward','破门冰轮','先看青门方位，靠月刃和护盾冲出包围。')
  ],
  thunder:[
    pick('bolt gale ward','御雷逐风','绕开相邻红圈，护盾亮起时再穿过窄路。'),
    pick('gravity stasis siphon','引雷血契','引敌进入禁域，等雷印转红再撤离。'),
    pick('frost lance stasis','电隙寒芒','移入青色缺口，让光矛贯穿受寒的追兵。')
  ],
  ember:[
    pick('lotus orbit siphon','薪尽莲生','沿弧线运火，让追兵踩过赤莲与灼痕。'),
    pick('gale bolt meteor','绳上雷火','拉长火绳扫过毒池，让陨火重创中毒的敌人。'),
    pick('ward gravity archers','流火护阵','提前靠近落点，护盾能挡住一次突袭。')
  ],
  frost:[
    pick('frost lance orbit','冰棱穿刺','撞碎冰柱，让光矛贯穿冻住的追兵。'),
    pick('lotus meteor gale','霜径落焰','蛇形拖动追兵，让冰脊定住陨火下的敌人。'),
    pick('siphon stasis archers','暖泉影歌','在泉内汲取近敌的生命，热量充满后冲出泉水。')
  ],
  twin:[
    pick('lotus archers bolt','追影伏雷','向前拉开距离，让赤莲和蛇影封住身后。'),
    pick('gravity lance siphon','双镜贯虹','绕着银镜转身，让光刃扫过引力井。'),
    pick('orbit lance ward','归阵金轮','冲出紫环后原路折返，合击清空归途。')
  ],
  domain:[
    pick('ward stasis meteor','定碑星陨','踏进金圈再停步，用禁域争取夺碑时间。'),
    pick('archers frost siphon','咒阵飞矢','围住敌群再闭阵，影卫优先追击咒印。'),
    pick('orbit lotus bolt','莲步惊雷','沿相邻石板绕行，赤莲为电弧铺下毒素。')
  ],
  rhythm:[
    pick('meteor gravity ward','逐拍星落','先上金环，再沿环面躲开被引力聚拢的敌人。'),
    pick('gravity stasis lance','凝时长矛','跑动蓄力，重拍前停步，让光矛贯穿冻住的菌怪。'),
    pick('gale orbit archers','鸣风逐月','绕敌蓄力，重拍前转向菌群最密的一侧。')
  ],
  hunt:[
    pick('archers frost bolt','猎印追电','靠近猎物再施咒，影卫会优先追射。'),
    pick('bolt meteor siphon','星火连斩','跟着新血印移动，用电弧削弱下一只猎物。'),
    pick('stasis ward lotus','守徽红莲','沿禁域边缘折返捡徽章，把追兵留在赤莲旁。')
  ],
  tide:[
    pick('gale frost siphon','逐浪回风','沿潮环侧移，换潮前调整与圆心的距离。'),
    pick('gravity meteor bolt','吞星落雷','绕到涡心对面引敌，让陨火轰击聚拢的菌群。'),
    pick('orbit lance stasis','星轮凝锋','走动展开星刃，停步收刃，配合月刃清扫近敌。')
  ],
  mother:[
    pick('frost lance archers','裂甲寒矛','先踩金矛破甲，再引光矛穿过巢母。'),
    pick('siphon gravity meteor','双冠蚀血','把双冠引到一起，用陨火同时削血。'),
    pick('bolt lotus gale','雷莲清巢','幼体出现时绕行，让龙卷把蛇毒带入菌群。')
  ]
};
});
