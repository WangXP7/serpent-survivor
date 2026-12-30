/* The fourth pace uses the same arena, upgrades and win condition.
   A strike always resolves against its original, visible ground footprint. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.SerpentEclipse=factory();
})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const names=['横斜交锋','月心庇护','裂隙阵列'];
function hint(z){
 if(z.kind===0)return z.angle?'斜叉 · 横走或竖走':'十字 · 斜向穿出';
 if(z.kind===1)return '进青圈或离开外圈';
 return '移入两条红带之间';
}
const tau=Math.PI*2,within=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
function create(){return {next:8.4,count:0,escapes:0,caught:0,streak:0,best:0,active:null};}
function begin(g,s){
 const {p,time:t,phase}=g,kind=s.count%3;
 const wind=2.12-.16*phase,round=Math.floor(s.count/3);
 let x=p.x,y=p.y;
 if(kind===1){
   // Even at a map corner a refuge is reachable before the detonation.
   const a=(round*2.4+.68)%tau;
   x=within(x+Math.cos(a)*129,199,3001);
   y=within(y+Math.sin(a)*129,199,1801);
 }
 const angle=kind===1?0:kind===0?(round%2?Math.PI/4:0):(.5*round+.25)*Math.PI;
 const z={kind,x,y,angle,cos:Math.cos(angle),sin:Math.sin(angle),start:t,due:t+wind,spent:false,
   width:(kind===0?68:61)+phase*4,reach:kind===1?435:690,haven:115-phase*6,gap:277-phase*9};
 s.count++;s.active=z;s.next=t+[12.5,10.6,8.6,6.9][phase];
 g.emit('sound',{kind:'warning'});
}
function contains(z,p){
 const x=p.x-z.x,y=p.y-z.y;
 if(z.kind===1){const d=x*x+y*y;return d>=z.haven*z.haven&&d<=z.reach*z.reach;}
 const u=Math.abs(x*z.cos+y*z.sin),v=Math.abs(y*z.cos-x*z.sin);
 if(z.kind===0)return (u<=z.width&&v<=z.reach)||(v<=z.width&&u<=z.reach);
 return v<=z.reach&&(u<=z.width||Math.abs(u-z.gap)<=z.width);
}
function update(g){
 const s=g.ledger.eclipse,t=g.time;
 if(!s||g.state!=='playing')return;
 if(!s.active&&t>=s.next&&t<597.8)begin(g,s);
 const z=s.active;
 if(!z)return;
 if(z.spent){
   if(t>=z.due+.43)s.active=null;
   return;
 }
 if(t<z.due)return;
 z.spent=true;
 z.caught=contains(z,g.p);
 if(z.caught){
   s.streak=0;s.caught++;g.hit(31+6*g.phase);
   if(g.state!=='playing')return;
 }else{
   s.escapes++;s.streak++;s.best=Math.max(s.best,s.streak);
   g.p.energy=Math.min(100,g.p.energy+9);
 }
 // Damage traced back to the eclipse is capped by the usual combat path.
 // Curses, armour, a split brood, normal crystals and elite healing all apply.
 for(const e of g.enemies)if(e.hp>0&&contains(z,e)){
   g.damage(e,(55+t*.195)*(e.curse>0?1.45:1),'eclipse');
 }
 g.emit('sound',{kind:'blast'});g.emit('shake',{amount:4});
}
function line(c,x,y,X,Y){
 c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
}
function circle(c,r){c.beginPath();c.arc(0,0,r,0,tau);}
function jewel(c,x,y,d){
 c.beginPath();c.moveTo(x,y-d*1.4);c.lineTo(x+d,y);c.lineTo(x,y+d*1.4);c.lineTo(x-d,y);c.closePath();c.fill();
}
function transform(c,z){c.translate(z.x,z.y);c.rotate(z.angle);}
function bands(c,z,fn){
 const gap=z.gap;
 if(z.kind===0){fn();c.rotate(Math.PI/2);fn();c.rotate(-Math.PI/2);}
 else for(const x of [-gap,0,gap]){c.save();c.translate(x,0);fn();c.restore();}
}
function ground(c,g,v,o){
 const z=g.ledger.eclipse.active;if(!z)return;
 const t=g.time,k=within((t-z.start)/(z.due-z.start),0,1),life=within(1-(t-z.due)/.43,0,1);
 c.save();transform(c,z);c.globalAlpha=life;
 const strike=z.spent,red=strike?'#ffe19c':'#ff7655';
 if(z.kind===1){
  c.beginPath();c.arc(0,0,z.reach,0,tau);c.moveTo(z.haven,0);c.arc(0,0,z.haven,0,tau,true);
  c.fillStyle=strike?'#ff874a95':'rgba(215,35,20,'+(.20+.14*k)+')';c.fill();
  c.lineWidth=4;c.strokeStyle=red;c.stroke();
  circle(c,z.haven-4);c.fillStyle='#2cf9be47';c.fill();
  circle(c,z.reach-(z.reach-z.haven)*k);c.lineWidth=strike?11:3;c.strokeStyle='#ffb083be';c.stroke();
  circle(c,(z.reach+z.haven)/2);c.setLineDash([34,19]);c.strokeStyle='#ffaf7966';c.stroke();c.setLineDash([]);
 }else{
   const w=z.width,r=z.reach;
   const grad=c.createLinearGradient(-w,0,w,0);
   grad.addColorStop(0,'#e4341769');grad.addColorStop(.5,strike?'#ffc071da':'rgba(255,67,42,'+(.22+.23*k)+')');grad.addColorStop(1,'#e4302069');
   bands(c,z,()=>{
     c.fillStyle=grad;c.fillRect(-w,-r,w*2,2*r);
     c.strokeStyle=red;c.lineWidth=3;c.strokeRect(-w,-r,w*2,r*2);
     c.beginPath();
     for(let y=-r;y<r-42;y+=58){c.moveTo(-w+5,y);c.lineTo(w-5,y+40);}
     c.lineWidth=2;c.strokeStyle='#ffba856e';c.stroke();
     c.fillStyle=strike?'#fff5ce':'#ffca8c9e';
     const q=(1-k)*w;
     for(const sign of [-1,1])c.fillRect(sign*q-2,-r,strike?10:4,r*2);
   });
 }
 c.restore();
}
function front(c,g,v,o){
 const s=g.ledger.eclipse,z=s.active;if(!z)return;
 const t=g.time,k=within((t-z.start)/(z.due-z.start),0,1);
 const red=z.spent?'#fff4be':'#ff8261',spark=z.spent?'#fffdd8':'#ffdc9f',mint='#74ffe1';
 const w=z.width,r=z.reach,hit=contains(z,g.p),sw=within(2.1/v.s,2.6,5.2);
 c.save();transform(c,z);
 c.globalAlpha=within(1-(t-z.due)/.43,0,1);
 for(let i=0;i<2;i++){
   c.lineWidth=(i?1:2.15)*sw;
   c.strokeStyle=i?red:'#400f1bce';
   if(z.kind===1){
     circle(c,z.reach);c.stroke();
     c.strokeStyle=i?mint:'#043c41';circle(c,z.haven);c.stroke();
   }else bands(c,z,()=>{
     for(const sign of [-1,1])line(c,sign*w,-r,sign*w,r);
     for(const y of [-r,r])line(c,-w,y,w,y);
   });
 }
 if(z.kind===1){
  c.save();if(!o.reduced)c.rotate(t*.66);
  for(let j=0;j<12;j++){
    c.fillStyle=mint;jewel(c,z.haven-11,0,5);
    c.fillStyle=spark;jewel(c,z.reach,0,7);c.rotate(tau/12);
  }c.restore();
  c.strokeStyle=mint;c.lineWidth=4;line(c,-22,1,-4,17);line(c,-4,17,25,-18);
 }else{
  bands(c,z,()=>{
    const rise=o.reduced?0:(t*112)%108;
    for(let y=-r+rise+20;y<r-27;y+=108){
      c.strokeStyle='#fff2c6bd';c.lineWidth=sw;
      for(const sign of [-1,1]){c.beginPath();c.moveTo(sign*(w-16),y-10);c.lineTo(sign*(w-6),y);c.lineTo(sign*(w-16),y+10);c.stroke();}
    }
    if(z.spent){c.strokeStyle='#fff2be';c.lineWidth=o.reduced?4:10;line(c,0,-r,0,r);}
  });
 }
 c.restore();
 // Ring at the feet indicates the exact sampled point, also at small scales.
 if(!z.spent){
   c.save();c.translate(g.p.x,g.p.y);
   c.strokeStyle='#10141e';c.lineWidth=sw*2;circle(c,69);c.stroke();
   c.strokeStyle=hit?red:mint;c.lineWidth=sw;circle(c,69);c.stroke();
   c.strokeStyle=hit?'#ffdf80':'#a2ffdf';c.lineWidth=sw*1.65;
   c.beginPath();c.arc(0,0,76,-Math.PI/2,-Math.PI/2+tau*k);c.stroke();
   c.restore();
 }
}
return {names,hint,create,contains,update,ground,front};
});
