/* Dynamic world-space illustrations for all trial chapters. */
(function(root){
'use strict';
const TAU=Math.PI*2;
const gold='#ffd571',aqua='#6ff5dd',red='#ff795f',ice='#93e4ff',rose='#f9a1dd',lilac='#d4a2ff';
const PI=Math.PI,{sin,cos,min,max,abs}=Math;
const clamp=(n,a,b)=>min(b,max(a,n));
const unit=t=>clamp(t,0,1),fract=t=>t-Math.floor(t);
const dim='#06141b',ivory='#fff5d4';
const visible=(v,p,r=64)=>p.x>=v.x-r&&p.y>=v.y-r&&p.x<=v.right+r&&p.y<=v.bottom+r;
// Render vector miniatures once at high resolution, then composite in-world.
// All decorations share one gold alloy and a gemstone cut, but every
// interactable also has its own silhouette so colour is not the only cue.
const miniatures=new Map(),paths=new Map(),halos=new Map();
function shape(c,d,fill,stroke,w=1){
  if(!paths.has(d))paths.set(d,new Path2D(d));
  const p=paths.get(d);
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p);}
}
function circle(c,x,y,r,fill,line,w=1){
  if(r<=0)return;
  c.beginPath();c.arc(x,y,r,0,TAU);
  if(fill){c.fillStyle=fill;c.fill();}
  if(line){c.lineWidth=w;c.strokeStyle=line;c.stroke();}
}
function arc(c,x,y,r,ink,w,from,to){
  if(!(r>0)||to<=from)return;
  c.beginPath();c.arc(x,y,r,from,to);c.strokeStyle=ink;c.lineWidth=w;c.stroke();
}
function line(c,ink,w,x,y,X,Y){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=ink;c.lineWidth=w;c.stroke();
}
function rays(c,n,base,fn){
  c.save();c.rotate(base);
  for(let i=0;i<n;i++){fn(i);c.rotate(TAU/n);}
  c.restore();
}
function bicolor(c,x,y,X,Y,...keys){
  const l=c.createLinearGradient(x,y,X,Y);
  for(let i=0;i<keys.length;i++)l.addColorStop(i/(keys.length-1),keys[i]);
  return l;
}
function glow(c,p,r,color,opacity){
  if(r<=0||opacity<=0)return;
  if(!halos.has(color)){
    const a=document.createElement('canvas');a.width=a.height=144;
    const b=a.getContext('2d'),brush=b.createRadialGradient(72,72,0,72,72,72);
    for(const [i,alpha] of [[0,'ee'],[.25,'9c'],[.56,'45'],[1,'00']])brush.addColorStop(i,color+alpha);
    b.fillStyle=brush;b.fillRect(0,0,144,144);halos.set(color,a);
  }
  const old=c.globalAlpha;c.globalAlpha*=opacity;
  c.drawImage(halos.get(color),p.x-r,p.y-r,2*r,2*r);c.globalAlpha=old;
}
function insignia(kind,tint){
  const key=kind+tint;
  if(miniatures.has(key))return miniatures.get(key);
  const a=document.createElement('canvas');a.width=a.height=276;
  const c=a.getContext('2d');c.translate(138,138);c.scale(1.5,1.5);
  c.lineJoin='round';c.lineCap='round';
  const alloy=bicolor(c,-42,-49,33,46,'#fffad1','#deb15b','#936536','#e8bc69','#664027');
  const metal=bicolor(c,-34,-25,36,23,'#91c6b7','#295058','#102635','#528077','#1b343a');
  const gemstone=bicolor(c,-27,-43,12,34,'#fff9df',tint,'#367695','#0c344a');
  const amber=bicolor(c,-9,-47,9,15,'#fffad1','#ffc34c','#f35620','#9c2725');
  const jet='#08161c',light='#fffac2',bronze='#6f3d24';
  const path=(d,f,s,w)=>shape(c,d,f,s,w);
  const trim=(d,f=alloy)=>{path(d,f,jet,7);path(d,f,alloy,2.4);};
  function jewel(x,y,scale=1,fill=gemstone){
    c.save();c.translate(x,y);c.scale(scale,scale);
    trim('M0 -25 17 -5 13 11 0 27 -13 11 -17 -5Z',fill);
    path('M0 -25 -6 -4 0 18 -13 11 -17 -5Z','#ffffff5f');
    path('M17 -5 6 -3 0 18 13 11Z','#0616256e');
    path('M-16 -5 -4 -6 0 -25 5 -6 16 -5 3 -3 0 9 -3 -3Z','#fffdcbad');
    c.restore();
  }
  function plinth(){
    trim('M-33 11 -41 31 -54 39 -55 50 -29 62 29 62 55 50 54 39 41 31 33 11Z',metal);
    path('M-49 40 -24 48 24 48 49 40 34 34 -34 34Z','#b49258');
    path('M-25 50 25 50 30 57 -30 57Z','#142c32');
    path('M-42 32 -26 10 26 10 42 32 25 40 -25 40Z',alloy,jet,2);
    path('M-31 29 -21 13 21 13 31 29 23 33 -23 33Z',metal);
    path('M0 34 -7 45 0 55 7 45Z',tint);
  }
  function flame(){
    path('M-28 -9Q-41 -31 -17 -48L-20 -28Q-2 -39 -5 -73Q19 -59 18 -31L30 -50Q47 -17 23 -3Q2 15 -28 -9Z',amber,jet,6);
    path('M-27 -9Q-34 -25 -23 -36Q-26 -20 -12 -18Q8 -39 0 -62Q16 -43 13 -24L23 -37Q27 -9 10 -2Q-12 5 -27 -9Z','#ffb931');
    path('M-14 -8Q-21 -19 -15 -25L-8 -15 4 -42Q20 -15 6 -5Z','#fffad1');
    path('M-24 -58 -20 -67 -17 -58 -20 -52Z M19 -56 24 -70 27 -55 23 -50Z','#ffc362');
  }
  if(kind==='torch'||kind==='shrine'||kind==='tower'||kind==='core'||kind==='spring'){
    plinth();
    if(kind==='tower'){
      trim('M-30 29 -23 -22 -41 -37 -42 -62 -28 -62 -22 -47 -9 -47 -6 -65 6 -65 9 -47 22 -47 28 -62 42 -62 41 -37 23 -22 30 29 0 37Z',metal);
      path('M-36 -35 -21 -24 21 -24 36 -35Z M-27 15 0 23 27 15 24 21 0 30 -24 21Z',alloy);
      jewel(0,-6,.83);
    }else if(kind==='shrine'||kind==='spring'){
      trim('M-64 -9 -43 19 -3 34 43 19 64 -9 33 -32 -33 -32Z',metal);
      c.beginPath();c.ellipse(0,-10,50,18,0,0,TAU);c.fillStyle='#07191d';c.fill();c.strokeStyle=alloy;c.lineWidth=5;c.stroke();
      c.beginPath();c.ellipse(0,-9,41,11,0,0,TAU);c.fillStyle=kind==='spring'?amber:gemstone;c.fill();
      path('M-43 11 -16 23 0 20 16 23 43 11 34 20 0 35 -34 20Z',alloy);
      if(kind==='shrine')jewel(0,-37,.83);
      else path('M-23 -16Q-43 -32 -17 -53Q-27 -32 -13 -22 M-3 -24Q-23 -48 6 -73Q-5 -46 9 -36 M22 -16Q10 -36 30 -48Q20 -32 34 -25',null,ivory,4.3);
    }else if(kind==='core'){
      trim('M-49 -10 -36 -52 0 -72 36 -52 49 -10 25 25 0 38 -25 25Z',metal);
      c.save();c.translate(0,-15);
      circle(c,0,0,38,bronze,alloy,5);circle(c,0,0,29,jet,tint,2.5);
      rays(c,8,0,()=>path('M0 -32 -6 -40 0 -50 6 -40Z',alloy,bronze,1));
      jewel(0,0,1.18,amber);c.restore();
    }else{
      trim('M-17 26 -24 8 -48 -8 -54 -34 -33 -18 0 -14 33 -18 54 -34 48 -8 24 8 17 26Z',metal);
      flame();
      path('M-49 -17 -33 -7 33 -7 49 -17 38 0 8 9 -8 9 -38 0Z',alloy,jet,2);
      jewel(0,9,.61);
    }
  }else if(kind==='gate'||kind==='mirror'){
    c.save();c.scale(kind==='gate'?.78:.89,1);
    const r=60;
    circle(c,0,0,r+7,jet,jet,6);circle(c,0,0,r+2,metal,alloy,6);
    circle(c,0,0,r-7,jet,tint,3);circle(c,0,0,r-12,gemstone);
    circle(c,0,0,r-15,'#07172aa6');
    rays(c,8,0,i=>{
      if(i%2===0)path('M-18 -53 -6 -65 0 -83 6 -65 18 -53 0 -58Z',alloy,jet,2.4);
      else path('M-9 -55 0 -69 9 -55 0 -57Z',tint,jet,2.5);
    });
    if(kind==='gate'){
      path('M14 -37 0 -5 17 20 5 36 -12 8 -25 5 -27 -7 -10 -35 0 -15Z',tint);
      path('M-4 -37 -5 -30 -22 -5 -12 1 -17 -4Z',ivory);
    }else{
      path('M-37 -4 2 -37 29 -20 -11 31 -22 25 11 -14 -27 17Z','#ffffff70');
      jewel(0,0,.98);
    }
    c.restore();
  }else if(kind==='crag'||kind==='spear'){
    plinth();
    if(kind==='spear'){
      trim('M-6 27 -9 -16 -30 -8 -16 -37 0 -82 16 -37 30 -8 9 -16 6 27Z',alloy);
      path('M0 -80 3 -33 19 -18 8 -23 0 2 -8 -23 -19 -18 -3 -33Z',ivory);
      path('M5 23 5 -15 12 -23 9 -10Z',bronze);
    }else{
      trim('M-26 26 -47 -10 -40 -44 -8 -19 7 25Z',gemstone);
      trim('M0 22 23 -21 50 -36 44 7 27 29Z',gemstone);
      trim('M-17 26 -24 -37 -3 -77 23 -44 13 25Z',gemstone);
      path('M-3 -77 1 -34 -9 21 -17 26 -24 -37Z','#e9ffffbf');
      path('M-3 -77 23 -44 1 -34 -24 -37Z','#cfffff8f');
      path('M1 -34 23 -44 13 25 -9 21Z','#074b997f');
      path('M0 -51 -7 -11 -28 -4 -8 -2 -9 17 3 -1 30 -6 6 -10Z',ivory);
    }
  }else if(kind==='flag'||kind==='peg'){
    plinth();
    if(kind==='flag'){
      trim('M-23 25 -34 -35 -25 -57 0 -76 25 -57 34 -35 23 25 0 37Z',metal);
      path('M-29 -33 -21 -50 0 -70 21 -50 29 -33 0 -46Z',alloy);
      jewel(0,-13,1.04);
    }else{
      trim('M-29 24 0 -60 29 24 0 35Z',metal);
      jewel(0,-32,1.04);
    }
  }else if(kind==='spark'||kind==='fall'){
    c.save();c.translate(0,23);flame();c.restore();
    path('M-39 13Q-23 34 0 31Q22 34 40 13Q36 39 0 52Q-36 39 -39 13Z',alloy,jet,4);
    jewel(0,36,.58,amber);
  }else if(kind==='medal'||kind==='star'){
    if(kind==='medal'){
      path('M-40 3 -43 71 -13 48 3 78 22 52 46 64 42 -1Z','#bd342f',jet,7);
      circle(c,0,0,53,alloy,jet,6);
      circle(c,0,0,44,metal,alloy,1.5);
    }
    rays(c,4,0,()=>trim('M-12 -13 0 -63 12 -13 26 -3 -26 -3Z',kind==='star'?gemstone:alloy));
    jewel(0,0,1.11);
  }
  miniatures.set(key,a);return a;
}
// Keep props below danger lanes. Every interactable retains the charge ring,
// targeting marks and silhouette of its objective, even in the lighter mode.
function reliquary(c,n,t,w,y,art,detail){
  const {prop,atmosphere}=art,kind=n.kind;
  if(!prop)return false;
  if(kind==='crag'){
    const r=w*.49;
    glow(c,{x:0,y:y+7},w*.62,'#248cfb',.62);
    prop(2,0,y,w,w);
    if(detail){
      const f=.5+.5*cos(t*2.3+n.x);
      c.save();c.translate(-w*.008,y-r*.61);c.scale(.62+f,.62+f);c.globalAlpha*=.43+.53*f;
      shape(c,'M0 -15 2 -2 14 0 2 2 0 15 -2 2 -14 0 -2 -2Z','#f0ffff');c.restore();
    }
  }else if(kind==='fall'){
    const high=unit(1-n.charge),spin=t*1.55+n.x;
    glow(c,{x:0,y:6},w*(.57+.48*n.charge),'#ff9325',.71);
    if(detail&&high>0){
      c.save();c.translate(0,y);
      c.scale(w/97,w/97);c.globalAlpha*=high;
      shape(c,'M-35 -1Q-15 -45 -21 -85L-8 -51Q3 -75 7 -119Q28 -80 19 -43L31 -59Q24 -32 35 0Z','#ff782e77');
      shape(c,'M-26 1Q-15 -21 -14 -59L-7 -35Q5 -53 6 -79Q14 -51 11 -27L20 -37 27 4Z','#ffce639d');
      for(let i=0;i<5;i++){
        const f=fract(i*.2+t*1.8);
        circle(c,28*sin(i*4+f*2),-24-89*f,3.1*(1-f),ivory);
      }
      c.restore();
    }
    c.save();c.translate(0,y);c.rotate(spin);prop(5,0,0,w,w);c.restore();
    glow(c,{x:-w*.1,y:y+w*.09},w*.43,'#ffb42a',.44);
  }else if(kind==='torch'||kind==='core'){
    const k=kind==='core'?1.03:min(.79,n.r/72),size=w*k;
    const bottom=y+w*.12;
    if(kind==='core'){
      rays(c,12,t*.09,i=>{
        arc(c,0,0,n.r*.69,gold+'8c',3,.058,.47);
        if(i%2===0){
          shape(c,'M123 0 139 -7 153 0 139 7Z','#6a231a',gold,2);
          circle(c,139,0,2.8,ivory);
        }
      });
    }
    prop(0,0,bottom,size,size);
    if(!n.dim){
      const f=sin(t*6.3+n.x),flame=size*(kind==='core'?.99:.91);
      glow(c,{x:0,y:bottom-size*.26},size,'#f77318',.44+f*.05);
      atmosphere(8+Math.floor((t*14+n.x)%8),f*1.9,bottom-size*.47,flame*.81,flame*(.92+.05*f),.98);
    }
  }else if(kind==='spark'){
    const x=sin(t*2.27)*2.2;
    atmosphere(8+Math.floor(t*14)%8,x,y-w*.075,w*.88,w,1);
    c.save();c.translate(0,y+w*.19);c.scale(w/96,w/96);
    shape(c,'M-33 -8Q0 12 33 -8L22 7 0 17 -22 7Z','#855030',dim,4.4);
    shape(c,'M-33 -8Q0 12 33 -8L22 7 0 17 -22 7Z','#855030',gold,2);
    shape(c,'M-7 7 0 -1 7 7 0 17Z',ivory,gold,1.8);c.restore();
  }else if(kind==='shrine'){
    prop(0,0,y+w*.14,w*.8,w*.8);
    const bowl=y-w*.065;
    glow(c,{x:0,y:bowl},w*.56,'#16dfda',.79);
    c.save();c.translate(0,bowl);c.scale(1,.29);
    circle(c,0,0,w*.248,'#0f5f82',aqua,4.6);
    arc(c,0,0,w*.17,ivory,3,t*1.97,t*1.97+3.4);c.restore();
    prop(1,0,bowl-w*.17+sin(t*2.6)*3,w*.5,w*.5);
  }else if(kind==='tower'){
    const size=w*(n.r>100?.94:.78);
    prop(3,0,y,size,size);
    const pt={x:0,y:y-size*.19};
    if(!n.dim){
      glow(c,pt,size*.38,n.color,.77);
      if(detail)raysAt(c,pt,3,t*.7,()=>arc(c,0,0,size*.26,n.color+'de',1.8,0,1.08));
    }
  }else if(kind==='flag'){
    prop(4,0,y,w*.93,w*.93);
    glow(c,{x:0,y:y-w*.21},w*.53,n.color,.65);
    c.save();c.translate(0,y-w*.14);c.scale(w/150,w/150);
    shape(c,'M-17 -14 0 -33 17 -14 14 8 0 24 -14 8Z',dim,gold,3);
    shape(c,'M-10 -12 0 -24 10 -12 9 5 0 16 -9 5Z',n.color,ivory,1.6);
    shape(c,'M0 -24 10 -12 9 5 0 16Z','#0f416181');c.restore();
  }else if(kind==='star'){
    prop(1,0,y,w*.72,w*.72);
    if(detail)raysAt(c,{x:0,y},4,t*1.02,()=>{
      shape(c,'M28 0 36 -3 43 0 36 3Z',ivory,ice,1.2);
    });
  }else return false;
  return true;
}
function drawNode(c,n,t,v,guide,art,detail){
  if(n.hidden||!visible(v,n,n.r+130))return;
  const x=n.x,y=n.y,r=n.r,color=n.color;
  c.save();c.translate(x,y);
  const floor=n.kind==='orbit'||n.kind==='drum';
  const o={x:0,y:0};
  if(n.dim)c.globalAlpha*=.4;
  if(floor){
    const radius=n.width*.5,emph=n.active;
    if(n.width>26)arc(c,0,0,r,color+(emph?'66':'30'),n.width,0,TAU);
    arc(c,0,0,r+radius,color+'b7',2.8,0,TAU);
    arc(c,0,0,r-radius,color+'b7',2.8,0,TAU);
    if(n.kind==='drum'){
      const k=1-n.charge;
      arc(c,0,0,r+k*181,color+'99',2.8,0,TAU);
      arc(c,0,0,r+k*181,color,4,-PI/2,-PI/2+n.charge*TAU);
      if(k<.2)arc(c,0,0,r,ivory,3,0,TAU);
    }
    rays(c,18,t*.093,i=>{
      line(c,ivory+'bc',i%3?1.5:3,r-6,0,r+6,0);
      if(i%3===0&&n.flow){
        c.save();c.translate(r,0);c.scale(n.flow,1);
        shape(c,'M-9 -10 3 0 -9 10 0 10 14 0 0 -10Z',color,dim,1.8);
        c.restore();
      }
    });
  }else{
    const tint=n.kind==='crag'?gold:color;
    circle(c,0,0,r,color+(n.dim?'0b':'18'),dim+'b9',5.5);
    circle(c,0,0,r,null,tint+'d9',2.35);
    c.save();c.setLineDash([16,10]);c.lineDashOffset=-t*13;
    circle(c,0,0,r-6,null,tint+'97',1.7);c.restore();
    if(n.charge!==null)arc(c,0,0,r-3,ivory,4.4,-PI/2,-PI/2+TAU*unit(n.charge));
    if(!n.dim)rays(c,4,t*(n.flip||1)*.19,()=>{
      c.save();c.translate(r,0);shape(c,'M-11 0 0 -5 10 0 0 5Z',tint,dim,1.8);c.restore();
    });
    if(n.kind==='vortex'){
      glow(c,o,r*1.45,lilac,.31);
      c.save();c.rotate(-t*.83);
      rays(c,4,0,()=>{
        shape(c,'M-12 -35Q-152 -114 -31 -158Q-131 -112 -9 -47Q23 -26 18 8Q14 -14 -12 -35Z','#c3afffa8','#faf5ff8e',1.8);
      });
      circle(c,0,0,47,'#100b25de','#9967f3',5);
      circle(c,0,0,41,'#090a1b','#edc5ff',3);
      rays(c,3,t*1.94,()=>arc(c,0,0,63,'#efe6ffaf',4,0,1.29));c.restore();
    }else if(n.kind!=='landing'){
      const size=({torch:133,shrine:134,tower:148,core:155,gate:181,spark:95,crag:133,
        spring:161,mirror:96,flag:145,peg:112,star:85,medal:111,spear:148,fall:97})[n.kind]||113;
      const shift=n.kind==='fall'?-(1-n.charge)*147:0;
      const lift=n.kind==='spark'||n.kind==='star'||n.kind==='medal'||n.kind==='gate'?5*sin(t*2.7+n.x):0;
      const y0=shift+lift-size*.11;
      const k=min(1.24,max(.92,.77/v.s)),w=size*k;
      c.save();c.scale(1,.37);circle(c,0,23,w*.37,'#020814a4');c.restore();
      if(shift)line(c,color+'96',2.4,0,y0,0,0);
      glow(c,{x:0,y:y0},w*.66,color,.49);
      const painted=art&&reliquary(c,n,t,w,y0,art,detail);
      if(!painted)c.drawImage(insignia(n.kind,color),-w*.5,y0-w*.5,w,w);
      if(n.kind==='gate'){
        const angle=t*1.97*(n.flip||1);
        c.save();c.translate(0,y0);c.scale(.78,1);
        rays(c,3,angle,()=>arc(c,0,0,w*.209,ivory+'af',2.6,.2,1.38));
        rays(c,3,-angle,()=>arc(c,0,0,w*.159,color,1.5,0,1.6));c.restore();
      }
      if((n.kind==='torch'||n.kind==='core'||n.kind==='spark')&&!n.dim){
        if(!painted)glow(c,{x:0,y:y0-size*.18},53+7*sin(t*8),gold,.73);
        if(detail)for(let k=0;k<4;k++){
          const f=fract(k*.256+t*.81);
          circle(c,17*sin(k+f*6),y0-size*.14-f*65,3.1*(1-f),ivory);
        }
      }
      if(n.kind==='fall'&&!n.dim){
        arc(c,0,0,r+(1-n.charge)*128,gold,3.5,0,TAU);
        rays(c,4,PI/4,()=>{
          c.save();c.translate(r*.79,0);
          shape(c,'M10 -9 -5 0 10 9 6 0Z',gold,dim,1.8);c.restore();
        });
      }
      if(n.kind==='crag'){
        // A gold sight and inlaid cross distinguish breakable ore from scenery.
        rays(c,4,0,()=>{
          shape(c,'M92 -10 78 0 92 10 86 0Z',gold,dim,2);
          line(c,gold,3.5,91,0,106,0);
        });
      }
      if(!n.dim&&n.tag&&!guide){
        const tx=(x-v.x)*v.s+v.dx,ty=(y+r+18-v.y)*v.s+v.dy;
        if(tx>43&&tx<v.w-43&&ty>100&&ty<v.h-147)label(c,n.tag,0,r+18,tint,v.s,.82);
      }
    }
  }
  c.restore();
}
function drawLink(c,l,t){
  const {a,b,w,color,kind}=l,theta=Math.atan2(b.y-a.y,b.x-a.x),length=Math.hypot(b.y-a.y,b.x-a.x);
  c.save();c.translate(a.x,a.y);c.rotate(theta);
  if(kind==='path'){
    c.setLineDash([10,13]);c.lineDashOffset=-t*23;
    line(c,color+'af',3,0,0,length,0);
    c.setLineDash([]);
    for(let i=0;i<3;i++){
      const x=fract(t*.2+i/3)*length;
      c.save();c.translate(x,0);
      shape(c,'M-12 -9 2 0 -12 9 -6 9 7 0 -6 -9Z',color,dim,1.7);c.restore();
    }
  }else if(kind==='aim'){
    const grad=bicolor(c,0,0,length,0,color+'60',color+'20',color+'08');
    c.fillStyle=grad;c.fillRect(0,-w,length,w*2);
    for(const direction of [-1,1]){
      c.save();c.setLineDash([21,10]);c.lineDashOffset=-t*63;
      line(c,color+(l.active?'b7':'77'),2,0,direction*w,length,direction*w);c.restore();
    }
    const x=min(length-.01,91+fract(t*.56)*max(1,length-91));
    c.save();c.translate(x,0);shape(c,'M-11 -13 6 0 -11 13',null,color,4);c.restore();
  }else{
    const bridge=kind==='bridge';
    if(bridge){
      c.fillStyle=color+(l.active?'46':'26');
      c.fillRect(0,-w,length,w*2);
      for(const q of [-w,w]){
        line(c,color+'cf',2.4,0,q,length,q);
        for(let j=0;j<6;j++)circle(c,fract(j/6+t*.14)*length,q,3.6,ivory);
      }
    }
    line(c,color+'38',bridge?12:w*1.65,0,0,length,0);
    line(c,color,3.4,0,0,length,0);
    c.setLineDash([8,21]);c.lineDashOffset=-t*63;
    line(c,ivory,2,0,0,length,0);
  }
  c.restore();
}
function label(c,txt,x,y,color,scale,opacity=1){
  const k=clamp(1/scale,.85,1.86);
  c.save();c.translate(x,y);c.scale(k,k);c.globalAlpha*=opacity;
  c.textAlign='center';c.textBaseline='middle';c.font='bold 13px "Microsoft YaHei",sans-serif';
  const w=c.measureText(txt).width+19;
  c.beginPath();c.moveTo(-w/2-5,0);c.lineTo(-w/2,-11);c.lineTo(w/2,-11);
  c.lineTo(w/2+5,0);c.lineTo(w/2,11);c.lineTo(-w/2,11);c.closePath();
  c.fillStyle='#04141eea';c.fill();c.strokeStyle=color+'ac';c.lineWidth=1;c.stroke();
  c.fillStyle=color;c.fillText(txt,0,.6);c.restore();
}
function drawRisk(c,z,t,v,front){
  const k=unit((t-z.born)/(z.due-z.born));
  const tint=t<z.lock?gold:red;
  c.save();c.translate(z.x,z.y);
  if(z.kind==='wall'){
    if(!z.h)c.rotate(PI/2);
    const w=z.w,r=z.r;
    if(!front){
      c.fillStyle='#fd674435';c.fillRect(-3600,-w,3600-r,w*2);c.fillRect(r,-w,3600-r,w*2);
      c.fillStyle='#48ebce68';c.fillRect(-r,-w,2*r,2*w);
    }
    for(const q of [-1,1]){
      line(c,aqua,3.8,-r,w*q,r,w*q);
      line(c,aqua,3.8,r*q,-w,r*q,w);
      for(const d of [-1,1])line(c,front?'#ff9279b0':'#ff876c',2.8,r*q,d*w,q*3600,d*w);
      if(!front)line(c,'#ffd7a9b0',3.5,r*q,0,q*3600,0);
      if(front){
        c.save();
        c.translate(0,44*q);c.scale(1,q);
        shape(c,'M-20 9 0 -6 20 9 0 -14Z',aqua,dim,2);c.restore();
      }
    }
    if(front)arc(c,0,0,r-16,ivory,4,-PI/2,-PI/2+k*TAU);
  }else{
    const r=z.r;
    if(!front){
      circle(c,0,0,r,tint+(k>.75?'55':'34'));
      circle(c,0,0,r,undefined,tint,3.5);
    }else{
      circle(c,0,0,r,undefined,tint+'d9',3.5);
      circle(c,0,0,max(1,r*(1-k)),undefined,'#ffdeb6e1',2.5);
      c.save();c.setLineDash([10,8]);circle(c,0,0,r-8,undefined,ivory+'ab',1.6);c.restore();
      arc(c,0,0,r+4,ivory,3.6,-PI/2,-PI/2+TAU*k);
      rays(c,z.kind==='stomp'?8:4,0,()=>{
        c.save();c.translate(r-6,0);
        shape(c,'M13 -9 -6 0 13 9 9 0Z',tint,dim,1.6);c.restore();
      });
      if(z.kind==='bolt')shape(c,'M-2 -31 -23 4 -5 4 -11 31 21 -9 3 -9 11 -31Z',tint,dim,3.6);
    }
  }
  c.restore();
}
function drawGrid(c,s,v,t){
  const {w,x,y}=s.grid;
  const startX=x+Math.floor((v.x-x)/w)*w,startY=y+Math.floor((v.y-y)/w)*w;
  c.save();
  c.beginPath();
  for(let i=startX;i<=v.right;i+=w){
    c.moveTo(i,v.y);c.lineTo(i,v.bottom);
  }
  for(let j=startY;j<=v.bottom;j+=w){
    c.moveTo(v.x,j);c.lineTo(v.right,j);
  }
  c.strokeStyle='#88acbc47';c.lineWidth=1.8;c.stroke();
  for(const n of s.tiles.values()){
    if(!visible(v,n,w))continue;
    c.save();c.translate(n.x,n.y);
    c.globalAlpha*=clamp((n.until-t)/3,.15,1);
    c.fillStyle='#43ffd61f';c.fillRect(-w/2+4,-w/2+4,w-8,w-8);
    c.strokeStyle=aqua+'76';c.lineWidth=2;c.strokeRect(-w/2+4,-w/2+4,w-8,w-8);
    shape(c,'M-24 0 -6 -6 0 -24 6 -6 24 0 6 6 0 24 -6 6Z',aqua+'43',aqua+'d5',1.6);
    c.restore();
  }
  c.restore();
}
function drawTracks(c,s,v,t,art){
  if(s.trail)for(const n of s.trail)if(visible(v,n)){
    const opacity=unit(1-(t-n.born)/n.life);
    glow(c,n,n.r*1.48,'#ff832e',opacity*.88);
    c.save();c.translate(n.x,n.y);c.globalAlpha*=opacity;
    shape(c,'M-31 6Q-42 -7 -7 -24L0 8Q11 -16 29 -19Q31 17 2 26Q-14 25 -31 6Z','#ff8c3382','#ffcc6981',2.4);
    c.restore();
  }
  if(s.spines)for(const n of s.spines)if(visible(v,n)){
    c.save();c.translate(n.x,n.y);c.rotate(n.dir);
    c.globalAlpha*=unit(n.expiry-t);
    circle(c,0,0,53,'#6da8ee26','#80bdcd70',2.2);
    if(art?.prop)art.prop(2,0,-4,89,89,.88);
    else{
      shape(c,'M-27 -9 -28 -43 -6 -16 3 -48 16 -9 31 -18 24 26 4 34 -19 22Z','#65c2e9a1',ice,2.3);
      shape(c,'M4 34 -28 -43 -7 -16 3 -48 11 5 31 -18 24 26 6 3Z','#e9ffff9c');
    }
    c.restore();
  }
  if(s.trace&&s.trace.length>2){
    c.save();c.beginPath();c.moveTo(s.trace[0].x,s.trace[0].y);
    for(let i=1;i<s.trace.length;i++)c.lineTo(s.trace[i].x,s.trace[i].y);
    c.lineWidth=4.4;c.strokeStyle=aqua+'6b';c.setLineDash([16,12]);c.stroke();c.restore();
  }
  if(s.picked&&s.picked.length===3){
    const [a,b,d]=s.picked;
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineTo(d.x,d.y);c.closePath();
    c.fillStyle=aqua+'35';c.fill();
  }
}
const facets=['#7bcffc','#ff6da5','#ff8a39'];
const royalty=(q,s)=>clamp(q.regalia??s.index,0,2)|0;
// Flatten the ornamental motif against the floor. The circular, full-height
// telegraph above the combatants is reserved for an actual incoming stomp.
function seal(c,q,s,t,detail){
  const i=royalty(q,s),ink=facets[i],a=t*.29+q.id*.541;
  c.save();c.translate(q.x,q.y+48);c.scale(1,.52);
  const center={x:0,y:0};
  glow(c,center,237,ink,.68);
  circle(c,0,0,152,'#05091780',dim,4);
  circle(c,0,0,152,null,ink+'a6',2);
  rays(c,6,-a,()=>{
    arc(c,0,0,132,gold+'ce',2.4,.05,.99);
    if(i===0){
      shape(c,'M122 0 150 -9 177 0 150 9Z','#0e4e94',ink,2);
      shape(c,'M124 0 150 -9 177 0 152 -2Z',ivory);
    }else if(i===1){
      shape(c,'M124 0Q141 -24 170 0Q141 24 124 0Z','#a8294c',ink,2);
      shape(c,'M133 0Q147 -9 164 0Q147 9 133 0Z',ivory);
    }else{
      shape(c,'M123 0 160 -28 149 -10 182 0 142 8Z','#b8351a',ink,2);
      shape(c,'M133 0 153 -4 172 0 150 2Z',gold);
    }
    if(detail)arc(c,0,0,144,ink+'b0',4,.23,.79);
  });
  c.restore();
  if(!detail)return;
  // Falling ice, drifting petals and sparks use the same three palettes
  // as the crowns, with a short lifetime to keep the silhouette clear.
  for(let k=0;k<10;k++){
    const age=fract(k*.713+.43*t),side=k%2?1:-1;
    const x=q.x+side*(121+44*cos(k*4.33+age*2)+24*age);
    const y=q.y+(i===0?age:1-age)*194-131+21*sin(k+age);
    const alpha=sin(age*PI);
    glow(c,{x,y},17,ink,alpha*.62);
    c.save();c.translate(x,y);c.rotate(i===1?t*3+k:.3*sin(k+age));
    c.globalAlpha=alpha*.93;
    shape(c,i===0?'M0 -7 3 0 0 8 -3 0Z':i===1?'M0 -7Q9 0 0 6Q-6 0 0 -7Z':'M1 -8 3 3 -2 6Z',ink,ivory,1);
    c.restore();
  }
}
function ground(c,g,v,opts,art){
  const s=g.trial;if(!s)return;
  const t=opts?.reduced?0:g.time;
  const detail=!opts?.reduced&&opts?.quality!=='lite'&&g.enemies.length<340;
  c.save();c.lineJoin='round';c.lineCap='round';
  if(s.grid)drawGrid(c,s,v,g.time);
  drawTracks(c,s,v,g.time,art);
  if(s.brood)for(const q of s.brood){
    if(q.giant&&q.hp>0&&visible(v,q,247))seal(c,q,s,t,detail);
  }
  for(const l of s.links)drawLink(c,l,t);
  for(const n of s.nodes)drawNode(c,n,t,v,s.guide===n,art,detail);
  for(const z of s.risks)drawRisk(c,z,g.time,v,false);
  c.restore();
}
function burst(c,f,g,v,less){
  const age=unit((g.time-f.born)/f.life);
  const k=1-(1-age)**2,opacity=1-age;
  const color=f.color;
  if(f.kind!=='ray'&&!visible(v,f,f.r+22))return;
  c.save();c.globalAlpha*=opacity*(less?.48:1);
  c.translate(f.x,f.y);
  if(f.kind==='ray'){
    const x=f.x2-f.x,y=f.y2-f.y;
    line(c,color+'26',f.w*2,0,0,x,y);
    line(c,color+'cf',max(3,f.w*.28),0,0,x,y);
    line(c,ivory,2.7,0,0,x,y);
  }else if(f.kind==='bolt'){
    glow(c,{x:0,y:0},f.r*1.46,ice,.66);
    if(!less){
      const d='M20 -391 -29 -261 3 -277 -42 -154 19 -178 -20 -76 0 -95 0 0';
      shape(c,d,null,'#c0aaff77',30);
      shape(c,d,null,'#ddaaff',10);shape(c,d,null,ivory,4);
    }
  }else{
    const r=f.kind==='ring'?f.r:f.r*(less?.9:.25+.75*k);
    circle(c,0,0,r,color+'14',color,3.3+opacity*3);
    if(!less){
      const many=f.kind==='star'?16:f.kind==='crack'?5:8;
      rays(c,many,.26+f.x,()=>{
        line(c,color,4.8,r*.74,0,r*.97,0);
        circle(c,r,0,4.4,ivory);
      });
      circle(c,0,0,r*.88,null,ivory+'78',2);
    }
  }
  c.restore();
}
function mark(c,p,dy,sx,color,type,t){
  c.save();c.translate(p.x,p.y+dy+sin(t*3.1)*3);
  c.scale(sx,sx);
  if(type==='blood'){
    shape(c,'M-25 -8 0 -26 25 -8 0 22Z','#51192f',dim,7);
    shape(c,'M-25 -8 0 -26 25 -8 0 22Z','#51192f',color,3);
    shape(c,'M0 -19 Q20 -2 0 8 Q-20 -2 0 -19Z',color,ivory,2);
    shape(c,'M-32 -14 -27 2 -17 12 -34 5Z M32 -14 27 2 17 12 34 5Z',color,dim,2.8);
  }else if(type==='guard'){
    shape(c,'M-21 -17 0 -24 21 -17 17 4 0 23 -17 4Z',dim,dim,8);
    shape(c,'M-21 -17 0 -24 21 -17 17 4 0 23 -17 4Z','#22516d',color,3.5);
    shape(c,'M0 -15 -11 0 0 13 11 0Z',ivory);
  }else{
    shape(c,'M-17 -7 -8 -4 0 -16 8 -4 17 -7 11 7 0 15 -11 7Z','#5f164b',dim,7);
    shape(c,'M-17 -7 -8 -4 0 -16 8 -4 17 -7 11 7 0 15 -11 7Z','#742955',color,3);
    shape(c,'M0 -7 -6 0 0 6 6 0Z',ivory);
  }
  c.restore();
}
// Twin crowns can overlap other actors. A narrow luminous strand connects
// their shoulders while they share health, and disappears with the bond.
function bond(c,a,b,t){
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
  if(d<8)return;
  const pad=min(d*.36,122),span=d-2*pad;
  c.save();c.translate(a.x,a.y-24);c.rotate(Math.atan2(dy,dx));c.translate(pad,0);
  const bend=min(40,span*.21)*(dx>0?-1:1);
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(span*.5,2*bend,span,0);
  c.lineWidth=8;c.strokeStyle='#610f49ae';c.stroke();
  c.lineWidth=4;c.strokeStyle='#ff608ebe';c.stroke();
  c.lineWidth=1.65;c.strokeStyle='#ffe7ae';c.stroke();
  for(const u of [-1,1]){
    const k=.5+.5*u*fract(t*.71),x=span*k,y=bend*4*k*(1-k);
    glow(c,{x,y},22,rose,.85);circle(c,x,y,3.3,ivory);
  }
  if(span>40){
    c.translate(span*.5,bend);
    shape(c,'M-14 0 0 -10 14 0 0 10Z','#831941',dim,5);
    shape(c,'M-14 0 0 -10 14 0 0 10Z','#a51649',gold,2.2);
    shape(c,'M-7 0 0 -5 7 0 0 5Z',ivory);
  }
  c.restore();
}
function companions(c,g,v,t,tools){
  const s=g.trial,e=s.echo,p=g.p;
  if(e&&visible(v,e,135)){
    c.save();
    c.globalAlpha=.92;
    circle(c,e.x,e.y+20,58,aqua+'1a',aqua+'b8',2.7);
    glow(c,e,98,aqua,.4);
    const frame=Math.floor(t*9)%8;
    if(tools.hero)tools.hero(e.x,e.y,frame,cos(e.dir)<0?-1:1,.84,e.attack>g.time,true,.8);
    else c.drawImage(insignia('mirror',aqua),e.x-57,e.y-80,114,114);
    if(e.attack>g.time)arc(c,e.x,e.y,94,aqua+'d9',6,e.dir-1.45,e.dir+1.45);
    c.restore();
  }
  if(s.carry){
    glow(c,p,127,gold,.38);
    c.drawImage(insignia('spark',gold),p.x+36,p.y-110+3*sin(t*4),63,63);
  }
  if(s.ward>g.time){
    const k=clamp(s.ward-g.time,0,1);
    c.save();c.globalAlpha*=k;
    circle(c,p.x,p.y,94,gold+'0c',gold+'cb',3.4);
    raysAt(c,p,6,t*.33,()=>arc(c,0,0,99,ivory,2,0,.33));c.restore();
  }
  if(s.stars?.length){
    circle(c,p.x,p.y,s.radius,null,ice+'67',1.78);
    for(const n of s.stars){
      c.save();c.translate(n.x,n.y);
      c.rotate(Math.atan2(n.y-p.y,n.x-p.x)+PI/2);
      glow(c,{x:0,y:0},69,ice,.53);
      shape(c,'M47 0 -10 -17 -39 0 -10 17Z','#3384b7',dim,5.1);
      shape(c,'M47 0 -10 -17 -39 0 -10 17Z','#3384b7',ice,2.5);
      shape(c,'M47 0 -10 -17 -7 -3 -39 0 -5 5Z','#e0ffff');
      c.restore();
    }
  }
  if(s.prey?.hp>0&&visible(v,s.prey,102)){
    const k=clamp(1/v.s,1,1.51),target=s.prey;
    mark(c,target,-103,k,'#ff837a','blood',t);
    circle(c,target.x,target.y,59,null,red+'84',4);
    arc(c,target.x,target.y,59,ivory,3,-PI/2,-PI/2+TAU*unit((s.until-g.time)/(s.chain?9.6:19)));
  }
  if(s.brood?.length===2&&s.index===1&&s.brood[0].hp>0&&s.brood[1].hp>0){
    bond(c,s.brood[0],s.brood[1],t);
  }
  if(s.brood)for(const q of s.brood){
    if(q.hp<=0||!visible(v,q,224))continue;
    const big=q.giant,ink=big?facets[royalty(q,s)]:rose;
    mark(c,q,big?-232:-101,big?1.21:.85,ink,q.trialArmor?'guard':'queen',t);
    if(q.trialArmor){
      raysAt(c,q,6,t*.21,()=>arc(c,0,0,146,ice+'cc',4.5,0,.72));
    }
    if(big&&q.poison>0){
      c.save();c.translate(q.x,q.y+75);c.scale(1,.39);
      rays(c,3,t*1.3,()=>arc(c,0,0,113,'#ceff73',4,0,1.62));c.restore();
    }
  }
  // A large queen may stand directly over the armour-piercing objective.
  // Redraw only its small tip and four corners, before any danger outlines.
  if(s.spear?.ready&&!s.spear.hidden&&visible(v,s.spear,120)){
    const n=s.spear;
    const covered=s.brood.some(q=>q.hp>0&&abs(n.x-q.x)<178&&abs(n.y-q.y)<165)
      ||g.enemies.length>145;
    if(covered){
      c.save();c.translate(n.x,n.y);
      rays(c,4,PI*.25,()=>{
        c.save();c.translate(n.r,0);
        shape(c,'M0 -13 -6 0 0 13 6 0Z',gold,dim,2);c.restore();
      });
      glow(c,{x:0,y:0},61,gold,.49);
      c.translate(0,3*sin(t*3.3));
      shape(c,'M0 -40 17 1 5 -4 4 21 0 32 -4 21 -5 -4 -17 1Z','#da8926',dim,6);
      shape(c,'M0 -40 17 1 5 -4 4 21 0 32 -4 21 -5 -4 -17 1Z','#da8926',gold,2.7);
      shape(c,'M0 -40 0 24 -4 18 -5 -4 -17 1Z',ivory);
      c.restore();
    }
  }
  const dense=g.enemies.length>353;
  let total=0;
  for(const q of s.frozen)if(q.hp>0&&visible(v,q)){
    if(++total>(dense?18:53))break;
    c.save();c.translate(q.x,q.y+16);
    shape(c,'M-32 0 -38 -28 -18 -12 -8 -32 8 -13 26 -34 34 -8 13 15 -15 14Z','#79dffff0',ice,2);
    shape(c,'M-38 -28 -23 4 -16 -10 -8 -32 -4 4 10 -5 26 -34 22 -5 16 9Z',ivory+'ad');
    c.restore();
  }
}
function raysAt(c,p,n,a,fn){c.save();c.translate(p.x,p.y);rays(c,n,a,fn);c.restore();}
// Directional hints are clamped to the HUD safe area, including on phones.
// Avoid a false "go here" marker when the objective is already underfoot.
function guidance(c,g,v,t){
  const s=g.trial,n=s.guide;
  if(!n||n.hidden||n.hp<=0)return;
  const sx=(n.x-v.x)*v.s+v.dx,sy=(n.y-v.y)*v.s+v.dy;
  const landscape=v.h<=520&&v.w>v.h;
  const top=landscape?91:min(v.w<=740?172:148,v.h*.305),bottom=v.h-(landscape?124:v.w<=950?221:190);
  const lo=min(top,v.h*.47),hi=max(bottom,v.h*.60);
  const left=32,right=v.w-32;
  const x0=(g.p.x-v.x)*v.s+v.dx,y0=(g.p.y-v.y)*v.s+v.dy;
  const distToMe=Math.hypot(sx-x0,sy-y0),close=distToMe<48;
  const outside=sx<left||sx>right||sy<lo||sy>hi;
  const color=n.color||(s.id==='hunt'?red:s.id==='mother'?rose:aqua);
  c.save();
  if(outside&&!close){
    const px=clamp(x0,left+6,right-6),py=clamp(y0,lo+3,hi-3);
    const dx=sx-px,dy=sy-py;
    const f=min(1,dx>0?(right-px)/dx:dx<0?(left-px)/dx:1,dy>0?(hi-py)/dy:dy<0?(lo-py)/dy:1);
    let x=px+f*dx,y=py+f*dy;
    if(!landscape&&v.w<740&&x>v.w-103&&y>hi-38)y=hi-50;
    if(!landscape&&v.w>=740&&v.w<1210&&x>v.w-131&&y>hi-15)y=hi-45;
    if(abs(x-x0)<41&&abs(y-y0)<50){
      x=clamp(x0+(x0>v.w*.5?-1:1)*63,left,right);
    }
    c.translate(v.x+(x-v.dx)/v.s,v.y+(y-v.dy)/v.s);
    c.scale(1/v.s,1/v.s);
    const angle=Math.atan2(sy-y0,sx-x0);
    c.save();c.rotate(angle);
    shape(c,'M-20 0 -5 -17 14 -10 23 0 14 10 -5 17Z','#0c1a27f3',dim,5);
    shape(c,'M-20 0 -5 -17 14 -10 23 0 14 10 -5 17Z','#0c1a27f3',color,1.7);
    c.translate(1.8*sin(t*4),0);
    shape(c,'M-8 -10 14 0 -8 10 -3 0Z',color);
    shape(c,'M-1 -5 11 0 -1 5 2 0Z',ivory);c.restore();
    if(v.h>=540&&Math.hypot(x-x0,y-y0)>123){
      let u=clamp(x-51*cos(angle),left+2,right-2)-x,w=clamp(y-45*sin(angle),lo,hi)-y;
      if(abs(u)<43&&abs(w)<33){u=x>v.w*.5?-54:54;w=0;}
      const d=Math.max(1,Math.round(distToMe/(v.s*25)));
      label(c,d+'米',u,w,color,1,.94);
    }
  }else if(!close&&n.kind&&n.kind!=='orbit'&&n.kind!=='drum'&&n.kind!=='wall'&&!n.dim){
    const radius=n.r*v.s,markY=sy-max(31,min(radius,63))-13;
    const u=clamp(sx,44,v.w-44);
    const goalColor=n.kind==='crag'?gold:color;
    if(n.kind!=='fall'&&n.kind!=='crag'&&n.kind!=='spear'&&distToMe>76&&markY>lo&&!(abs(sx-x0)<40&&abs(markY-y0)<63)){
      c.save();
      c.translate(n.x,v.y+(markY-v.dy)/v.s);
      c.scale(1/v.s,1/v.s);c.translate(0,2.7*sin(t*3.3));
      shape(c,'M-11 -8 0 -3 11 -8 0 5Z',goalColor,dim,2.3);
      c.restore();
    }
    const by=sy+radius+16;
    const ly=by<=hi?by:markY-21;
    if(n.tag&&ly>=lo&&ly<=hi&&!(abs(sx-x0)<78&&abs(ly-y0)<63)){
      label(c,n.tag,v.x+(u-v.dx)/v.s,v.y+(ly-v.dy)/v.s,goalColor,v.s);
    }
    if(g.enemies.length>145&&distToMe>76){
      raysAt(c,n,4,t*.19,()=>arc(c,0,0,n.r,goalColor+'b9',2.5/v.s,-.28,.28));
    }
  }else if(!close&&!n.kind&&s.id!=='hunt'&&s.id!=='mother'&&!s.echo&&s.id!=='thunder'){
    c.translate(n.x,n.y);c.scale(1/v.s,1/v.s);
    c.translate(0,3*sin(t*3.3)-17);
    shape(c,'M-10 -9 0 -4 10 -9 0 5Z',color,dim,2.7);
  }
  c.restore();
}
function returning(c,g,v){
  const s=g.trial;
  for(const f of [s.afterglow,s.lastVortex,s.echoPulse]){
    if(!f||!visible(v,f,202))continue;
    const active=f.at||f===s.afterglow&&s.beat;
    if(!active||active<=g.time)continue;
    const fire=f===s.afterglow,ink=fire?gold:f===s.echoPulse?aqua:lilac;
    const remain=unit((active-g.time)/(fire?2.9:f===s.echoPulse?.47:1.28));
    const r=fire?92:127;
    glow(c,f,r,ink,.36*remain);
    c.save();c.setLineDash([12,14]);
    arc(c,f.x,f.y,r*(.56+.44*remain),ink+'9e',3.2,0,TAU);c.restore();
  }
}
function front(c,g,v,opts,tools={}){
  const s=g.trial;if(!s)return;
  const less=!!opts?.reduced,t=less?0:g.time;
  c.save();c.lineJoin='round';c.lineCap='round';
  for(const fx of s.fx)burst(c,fx,g,v,less);
  if(s.afterglow||s.echoPulse||s.lastVortex)returning(c,g,v);
  companions(c,g,v,t,tools);
  if(s.id==='thunder'&&s.index===1){
    c.save();c.strokeStyle='#ffe388';c.fillStyle='#fff7b3';c.lineWidth=2;
    for(const e of g.enemies)if(e.conductingUntil>g.time){
      const x=e.x,y=e.y-e.r*1.72-19;
      c.beginPath();c.moveTo(x+2,y-9);c.lineTo(x-5,y+2);c.lineTo(x,y+2);
      c.lineTo(x-2,y+10);c.lineTo(x+6,y-2);c.lineTo(x+1,y-2);
      c.closePath();c.fill();c.stroke();
    }
    c.restore();
  }
  for(const z of s.risks)drawRisk(c,z,g.time,v,true);
  guidance(c,g,v,t);
  c.restore();
}
// End of art.
root.SerpentTrialArt={ground,front};
})(window);
