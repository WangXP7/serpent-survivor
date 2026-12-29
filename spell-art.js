/* Optional arts | hand-drawn vector motifs, live world-space trails and area telegraphs.
   Images are rasterized at most once per motif. Rendering never mutates combat state. */
'use strict';
(()=>{
const TAU=Math.PI*2,H=Math.PI/2,WHITE='#fffceb';
const tone=Object.fromEntries(SerpentSpells.list.map(s=>[s.id,s.color]));
const textures=new Map();
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>1-(1-clamp(x))**3;
const fade=a=>clamp((a.life-a.age)*3.4);
const at=(a,b,k)=>a+(b-a)*k;
const visible=(v,p,r)=>p.x+r>=v.x&&p.x-r<=v.right&&p.y+r>=v.y&&p.y-r<=v.bottom;
function line(c,path,fill,stroke,width=1){
  const p=new Path2D(path);
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p);}
}
function arc(c,x,y,r,start,end,color,w){
  c.beginPath();c.arc(x,y,r,start,end);c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
function ring(c,x,y,r,color,width=1.4){arc(c,x,y,r,0,TAU,color,width);}
function disc(c,x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=fill;c.fill();
}
function glow(c,x,y,r,color,opacity='9e'){
  const grad=c.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color+opacity);grad.addColorStop(.46,color+'40');grad.addColorStop(1,color+'00');
  disc(c,x,y,r,grad);
}
function radiate(c,n,draw){
  c.save();
  for(let i=0;i<n;i++){draw(i);c.rotate(TAU/n);}
  c.restore();
}
function metal(c,start,end,colors){
  const grad=c.createLinearGradient(0,start,0,end);
  colors.forEach((col,i)=>grad.addColorStop(i/(colors.length-1),col));return grad;
}
function sprite(name,draw,size=192){
  const page=document.createElement('canvas');page.width=page.height=size;
  const c=page.getContext('2d');
  c.translate(size/2,size/2);c.scale(size/200,size/200);
  c.lineCap='round';c.lineJoin='round';
  draw(c);textures.set(name,page);
}
function stamp(c,id,x,y,w,alpha=1,rotation=0,h=w){
  if(!w||!h||alpha<=0)return;
  if(!textures.has(id))build(id);
  const src=textures.get(id);
  if(!src)return;
  c.save();c.translate(x,y);if(rotation)c.rotate(rotation);
  c.globalAlpha*=clamp(alpha);c.drawImage(src,-w*.5,-h*.5,w,h);
  c.restore();
}
function build(id){
  if(id.startsWith('flash:')){
    const color=id.slice(6);
    sprite(id,c=>{
      glow(c,0,0,97,color,'ee');
      radiate(c,4,i=>line(c,'M-6 0 L0 -'+(i%2?65:86)+' L6 0Z',color));
      radiate(c,4,()=>line(c,'M-4 0 L0 -42 L4 0Z',WHITE));
      disc(c,0,0,9,WHITE);
    },108);
    return;
  }
  if(id.startsWith('orb:')){
    const color=id.slice(4);
    sprite(id,c=>glow(c,0,0,100,color),128);return;
  }
  switch(id){
    case 'blade':
      sprite(id,c=>{
        glow(c,0,0,100,'#ffc33f');
        line(c,'M-78 -49 Q43 -94 84 0 Q50 83 -76 55 Q63 4 -78 -49Z',
          metal(c,-69,61,['#ffd35a','#fffcd5','#f8a328','#bf4511','#ffe96b']),'#482107',4);
        line(c,'M-80 -48 Q48 -99 88 1 Q51 81 -75 55 Q38 67 68 -4 Q21 -73 -80 -48Z','#ffffc8','#ffe666',2);
        line(c,'M-20 -37 Q68 -2 -24 37 Q25 27 56 -2 Q19 -29 -20 -37Z','#c65513','#fff08d',2.5);
        line(c,'M15 0 L39 -15 L62 0 L38 15Z','#5f2a12','#fce081',3);
        line(c,'M23 0 L38 -8 L49 -1 L36 8Z','#78f7cc',WHITE,2);
        line(c,'M-65 1 L-21 -7 L4 0 L-19 9Z','#fff3a2','#eaa52a',1);
      });break;
    case 'rock':
      sprite(id,c=>{
        glow(c,0,0,98,'#ff7521','ff');
        line(c,'M-52 13 L-75 -4 L-66 -48 L-27 -71 L6 -45 L52 -72 L57 -28 L77 4 L66 39 L19 67 L-37 58Z',
          metal(c,-74,71,['#661c26','#fc5415','#ffe334','#fffbe5']),'#ffd26c',5);
        line(c,'M-47 22 L-51 -18 L-27 -49 L21 -42 L48 -21 L43 32 L16 43 L-2 21 L-23 40Z','#521c24','#c74016',4);
        line(c,'M-36 -16 L-20 -37 L12 -30 L4 -12 L-13 5Z M-5 12 L16 -24 L39 -14 L31 19 L16 34Z','#a53d21');
        line(c,'M-43 -47 L-26 -12 L-3 0 L7 21 L25 30 M-4 0 L20 -18 L45 -19 M-20 -9 L-39 20',null,'#ff8f24',8);
        line(c,'M-43 -47 L-26 -12 L-3 0 L7 21 L25 30 M-4 0 L20 -18 L45 -19',null,'#fff182',3);
        line(c,'M-65 19 Q0 113 73 8 Q24 80 -65 19Z','#fffbc0');
      });break;
    case 'icicle':
      sprite(id,c=>{
        glow(c,7,0,92,'#39ddff');
        line(c,'M-81 0 L-42 -30 L90 0 L-43 30Z','#b0f5ff','#d6fcff',5);
        line(c,'M-81 0 L-42 -30 L-26 0 L-43 30Z','#2262bc');
        line(c,'M-26 0 L90 0 L-43 30Z','#388add');
        line(c,'M-42 -30 L90 0 L-9 -6Z','#fff');
        line(c,'M-75 -36 L-18 -28 L-67 -17Z M-78 41 L-18 31 L-62 20Z','#7be8ff','#caffff',2);
      },144);break;
    case 'ice-mark':
      sprite(id,c=>{
        glow(c,0,0,95,'#379de4');
        radiate(c,6,()=>line(c,'M0 0V-78 M-22 -54 L0 -37 L22 -54',null,'#e0fdff',10));
        ring(c,0,0,24,'#67d8ff',9);
      },56);break;
    case 'well':
      sprite(id,c=>{
        const grad=c.createRadialGradient(0,0,2,0,0,99);
        for(const [at,color] of [[0,'#0e0a24'],[.27,'#1c0a37'],[.34,'#7c43b7'],[.45,'#42296fb3'],[.8,'#7152c04d'],[1,'#7a41db00']])grad.addColorStop(at,color);
        disc(c,0,0,99,grad);
        radiate(c,5,i=>{
          line(c,'M-15 -25 Q35 -103 93 -19 Q47 -67 -15 -25Z',i%2?'#9857e993':'#bb87ff9c');
          line(c,'M-9 -23 Q48 -94 90 -25',null,'#e3bfffba',1);
          disc(c,35,-50,1.8,'#fff1e0');
        });
        ring(c,0,0,31,'#ccafff',1.6);ring(c,0,0,34,'#b773ff',1.1);
        ring(c,0,0,25,'#4d2285',4);
      },384);break;
    case 'lotus':
      sprite(id,c=>{
        glow(c,0,0,96,'#ff2880');
        const petals=metal(c,-83,0,['#fff8d5','#ff9bb7','#fa2966','#670d54']);
        radiate(c,7,()=>{
          line(c,'M0 -84 Q43 -43 2 -3 Q-41 -33 0 -84Z',petals,'#7b0639',3);
          line(c,'M0 -81 Q30 -50 4 -28 Q11 -58 0 -81Z','#ffc5c2');
          line(c,'M0 -70 L2 -43 L15 -19',null,'#ffded0',1.7);
        });
        c.rotate(.45);
        radiate(c,7,()=>line(c,'M0 -56 Q32 -25 0 -8 Q-30 -23 0 -56Z',petals,'#ffebc4',1.5));
        disc(c,0,0,17,'#780b3c');ring(c,0,0,19,'#ffda78',3);
        line(c,'M-8 0 L0 -15 L9 0 L0 14Z','#fff4ba');
      });break;
    case 'archer':
      sprite(id,c=>{
        glow(c,0,0,97,'#21d68a');
        const dark='#0c453e',rim='#9bffd2';
        line(c,'M-89 41 Q-49 75 -18 44 Q23 63 56 36 L30 2 Q6 -35 -29 -20 L-58 20 Q-66 33 -89 41Z',
          metal(c,-35,58,['#339d76','#125952','#072532']),rim,3.4);
        line(c,'M-74 31 Q-27 25 12 28 L5 43 L-43 50Z','#197964');
        line(c,'M-62 22 Q-23 -34 -38 -60 L-20 -49 L-15 -81 L12 -58 L38 -44 L21 -13 L-4 6Z',
          metal(c,-70,19,['#82ebc1','#24966e','#103d42']),rim,3);
        line(c,'M-23 -35 L12 -58 L46 -39 L35 -31 L51 -23 L9 -17 L-21 -7Z',dark,'#bcfada',2);
        line(c,'M-11 -43 L14 -60 L19 -45 L33 -40 L19 -31 L-4 -32Z','#309879');
        line(c,'M-1 -40 L17 -44 L12 -34 L4 -34Z','#fff5ac');
        line(c,'M-20 -72 L-2 -51 L15 -78 L18 -51 L-7 -33Z','#ffcf70','#fff9c1',2);
        line(c,'M-18 1 L-11 25 L4 33 M-9 7 L38 9 L51 3',null,rim,7);
        line(c,'M36 -66 Q100 -9 34 66 M36 -66 L6 1 L34 66',null,'#a1fff4',3.4);
        line(c,'M38 -67 Q100 -9 34 67',null,'#ffe183',5);
        line(c,'M-11 -2 H77 M64 -11 L89 -2 L64 8Z','#fffccf','#fffccf',3.4);
      });break;
    case 'arrow':
      sprite(id,c=>{
        glow(c,43,0,55,'#67fab6');
        line(c,'M-76 0 L77 0',null,'#0b6554',10);
        line(c,'M-76 0 L77 0',null,'#e1ffba',5);
        line(c,'M-86 -19 L-54 -16 L-34 0 L-54 16 L-86 19 L-68 0Z M32 -25 L94 0 L32 25 L50 0Z','#49db92','#eaffca',4);
        line(c,'M45 -13 L94 0 L54 2Z',WHITE);
      },128);break;
    case 'whorl':
      sprite(id,c=>{
        glow(c,0,0,99,'#00d7ae','61');
        radiate(c,3,i=>{
          line(c,'M-84 49 Q-106 -16 -63 -61 Q-44 -83 28 -88 Q-91 -52 -84 49Z',
            i===0?'#fff2ac':'#60f3da','#bdffed',1.1);
          line(c,'M-83 38 Q-78 -27 -44 -49 M-92 7 Q-102 -65 -12 -89',null,'#d5fff3',2.8);
          line(c,'M-74 23 Q-52 -59 30 -68 Q-48 -19 -74 23Z','#31e6c8b8');
          line(c,'M-29 -65 L-3 -62 L-22 -51Z M-64 -71 L-50 -73 L-58 -59Z','#ffdd83');
        });
      },244);break;
    case 'drop':
      sprite(id,c=>{
        glow(c,4,0,98,'#fb1645','ba');
        line(c,'M-82 0 Q-26 -12 4 -34 C75 -77 98 47 26 45 Q2 45 -29 20Z',
          metal(c,-38,50,['#ffb7a4','#ff3256','#aa123c','#540c33']),'#ffaeaa',4);
        line(c,'M-27 0 Q17 -36 41 -19 Q23 -21 -27 0Z','#fff2de');
      },120);break;
    case 'shield':
      sprite(id,c=>{
        glow(c,0,0,98,'#ffe875');
        line(c,'M-71 -42 L0 -78 L71 -42 L57 22 Q47 58 0 85 Q-47 58 -57 22Z',
          metal(c,-75,80,['#fffdb0','#ebaa37','#fff090','#a76420','#fff2af']),'#66380f',4);
        line(c,'M-54 -34 L0 -59 L54 -34 L44 20 Q33 48 0 68 Q-33 48 -44 20Z','#163f45','#ffffdc',4);
        line(c,'M-41 -21 L0 -42 L41 -21 L34 11 L0 51 L-34 11Z','#5f9781','#c58021',3);
        line(c,'M0 -50 L22 -9 L0 48 L-23 -9Z','#fbdb72','#fff5c5',4);
        line(c,'M0 -34 L12 -8 L0 26 L-12 -8Z','#245b4e');
        line(c,'M-45 -30 L0 -16 L45 -30 L0 1Z','#fff2b0');
      });break;
    case 'dial':
      sprite(id,c=>{
        const grad=c.createRadialGradient(0,0,4,0,0,100);
        grad.addColorStop(0,'#37369c16');grad.addColorStop(.87,'#7b78ff5e');grad.addColorStop(1,'#322b9400');
        disc(c,0,0,100,grad);
        for(const r of [75,88,92])ring(c,0,0,r,'#c4bdffb8',.72);
        radiate(c,60,i=>{
          if(i%5===0)line(c,'M0 -89 L2 -82 L0 -75 L-2 -82Z','#fffadd','#999dff',.74);
          else line(c,'M0 -88 V-84',null,'#a8ceff',.7);
        });
        radiate(c,4,()=>{
          line(c,'M-6 -82 L0 -99 L6 -82 L0 -75Z','#5b52d8','#b8ccff',.6);
          line(c,'M0 -95 L2 -84 L0 -80 L-2 -84Z','#fffde4');
          line(c,'M-37 -56 Q0 -86 37 -56 M-26 -55 Q0 -74 26 -55',null,'#9b99ffc0',.7);
          line(c,'M-6 -65 L0 -62 L6 -65 L0 -69Z','#ffd990');
        });
      },512);break;
    case 'frozen':
      sprite(id,c=>{
        glow(c,0,0,97,'#5461ff');
        line(c,'M-54 -75 H54 M-54 75 H54 M-42 -65 C-42 -6 42 -6 42 65 M42 -65 C42 -6 -42 -6 -42 65',null,'#e5e0ff',11);
        line(c,'M-31 -49 H31 L0 -9Z M0 31 L34 62 H-34Z','#ffeda0');
      },64);break;
  }
}
function diamonds(c,x,y,r,n,color,theta,size){
  c.save();c.translate(x,y);c.rotate(theta);
  c.fillStyle=color;c.beginPath();
  for(let i=0;i<n;i++){
    c.moveTo(0,-r-size*2);c.lineTo(size,-r);c.lineTo(0,-r+size*2);c.lineTo(-size,-r);c.closePath();
    c.rotate(TAU/n);
  }
  c.fill();c.restore();
}
function trail(c,x,y,theta,length,width,color,alpha=1){
  c.save();c.translate(x,y);c.rotate(theta);c.globalAlpha*=alpha;
  const g=c.createLinearGradient(-length,0,0,0);
  g.addColorStop(0,color+'00');g.addColorStop(.63,color+'6a');g.addColorStop(1,color+'dc');
  c.fillStyle=g;c.beginPath();c.moveTo(-length,0);c.lineTo(0,-width);c.lineTo(0,width);c.closePath();c.fill();
  c.beginPath();c.moveTo(-length*.7,0);c.lineTo(0,-width*.28);c.lineTo(0,width*.28);
  c.fillStyle='#fffddeac';c.fill();c.restore();
}
function burst(c,x,y,r,phase,color,lite){
  const n=lite?6:13;
  c.save();c.translate(x,y);c.rotate(phase*.36);
  c.fillStyle=color;c.beginPath();
  for(let i=0;i<n;i++){
    const d=(.45+(i*17%11)*.066)*r*ease(phase),v=3.4*(1-phase)+1;
    c.moveTo(-v,-d);c.lineTo(0,-d-5*v);c.lineTo(v,-d);c.lineTo(0,-d+2*v);c.closePath();
    c.rotate(TAU/n);
  }
  c.fill();c.restore();
}
function ground(c,g,v,opts){
  const s=g.spells;
  if(!s||!s.actors.length)return;
  const still=!!opts.reduced;
  c.save();
  c.lineCap='round';c.lineJoin='round';
  for(const a of s.actors){
    if(a.dead)continue;
    const {id,x,y,r,age}=a,t=still?0:age,k=clamp(age/a.life),color=tone[id];
    switch(id){
      case 'meteor':{
        if(a.impacted){
          if(a.awake)for(const p of a.fragments)ring(c,p.x,p.y,r*.54,'#ffbe6ea6',2);
          break;
        }
        const progress=clamp(age/a.delay);
        disc(c,x,y,r,'#ff461818');ring(c,x,y,r,'#ff9253db',2.6);
        arc(c,x,y,r-7,-H,-H+progress*TAU,'#ffdd98ec',4);
        diamonds(c,x,y,r,6,'#ffcd8c',t,4);
        if(!still)ring(c,x,y,r*(1-progress),'#ffce73b5',2.1);
        break;
      }
      case 'orbit':
        ring(c,g.p.x,g.p.y,154,'#ffcd614b',2);
        if(a.awake)ring(c,g.p.x,g.p.y,84,'#fff3a75a',2);
        break;
      case 'gravity':{
        c.save();c.globalAlpha=.93*fade(a);
        stamp(c,'well',x,y,2*r,.96,-t*1.65);
        ring(c,x,y,r,'#b893fd91',2);
        if(a.awake)diamonds(c,x,y,r,8,'#fbe684',-.84*t,4.4);
        c.restore();break;
      }
      case 'lotus':
        for(const p of a.traps){
          if(!visible(v,p,90))continue;
          disc(c,p.x,p.y,47,'#351026a2');
          ring(c,p.x,p.y,46,age<.4?'#ee6d908e':'#ff95b7d8',2);
          stamp(c,'lotus',p.x,p.y,91,fade(a),.46*t);
        }
        break;
      case 'archers':
        for(const p of a.guards)stamp(c,'orb:'+color,p.x,p.y+14,92,.64,0,38);
        break;
      case 'gale':
        stamp(c,'whorl',x,y,r*2,.47,-t*6);
        break;
      case 'siphon':
        ring(c,x,y,r,'#ff60766b',1.9);
        for(const p of a.tethers)stamp(c,'orb:'+color,p.x,p.y,122,.9);
        break;
      case 'ward':
        ring(c,g.p.x,g.p.y+21,87,'#ffea8c9c',2);
        diamonds(c,g.p.x,g.p.y+21,87,12,'#fff6ba95',t*.61,2.8);
        break;
      case 'lance':
        if(!a.returning){
          c.save();c.translate(x,y);c.rotate(a.angle);
          c.fillStyle='#f9ad2621';c.fillRect(0,-r,a.length,r*2);
          c.beginPath();c.moveTo(0,-r);c.lineTo(a.length,-r);
          c.moveTo(0,r);c.lineTo(a.length,r);
          c.strokeStyle='#fcbc57c9';c.lineWidth=1.8;c.stroke();c.restore();
        }
        break;
      case 'stasis':{
        c.save();c.globalAlpha=.82*fade(a);
        stamp(c,'dial',x,y,r*2.06);
        c.translate(x,y);c.rotate(k*TAU);
        c.beginPath();c.moveTo(0,0);c.lineTo(0,-r*.74);
        c.rotate(-k*TAU*.91+1.2);c.moveTo(0,0);c.lineTo(0,-r*.41);
        c.lineWidth=4;c.strokeStyle='#d9c8ffce';c.stroke();c.restore();
        break;
      }
    }
  }
  c.restore();
}
function attack(c,g,a,v,still,lite){
  const {id,x,y,r,age}=a,t=still?0:age,k=clamp(age/a.life);
  const color=tone[id],opacity=fade(a);
  switch(id){
    case 'orbit':
      for(const b of a.blades){
        const dir=b.inner?-1:1;
        if(!still){
          const start=b.inner?b.theta:b.theta-1.12;
          arc(c,g.p.x,g.p.y,b.r,start,start+1.12,'#fcb43263',12);
          arc(c,g.p.x,g.p.y,b.r,b.inner?start:start+.27,b.inner?start+.85:b.theta,'#fff9b692',3.8);
        }
        stamp(c,'blade',b.x,b.y,b.inner?70:89,opacity,b.theta+H*dir);
        if(!lite)stamp(c,'flash:'+color,b.x+Math.cos(b.theta)*22,b.y+Math.sin(b.theta)*22,34,.94,-b.theta);
      }
      break;
    case 'meteor':{
      if(!visible(v,a,r+470))break;
      if(a.impacted){
        const q=clamp((age-a.delay)/.37);
        for(const b of a.fragments||[]){
          const mx=at(x,b.x,q),my=at(y,b.y,q)-(still?0:Math.sin(Math.PI*q)*56);
          stamp(c,'rock',mx,my,58,.97,t*5);
        }
      }else{
        const p=clamp(age/a.delay),f=still?1-p:1-p*p;
        const mx=x-(still?72:188)*f,my=y-(still?164:442)*f;
        if(!still){
          trail(c,mx,my,1.17,238,38,'#ff6a16');
          for(let i=1;i<=4;i++)stamp(c,'orb:#ff7028',mx-17*i,my-39*i,145-i*14,.72/i);
        }
        stamp(c,'rock',mx,my,108+42*p,.98,t*3);
      }
      break;
    }
    case 'frost':
    case 'archers':{
      const ice=id==='frost';
      if(!ice){
        for(const guard of a.guards){
          c.save();c.translate(guard.x,guard.y);c.scale(Math.cos(guard.theta)<0?-1:1,1);
          stamp(c,'archer',0,-17,90,.84*opacity,0);
          c.restore();
          if(!still&&age-guard.shotAt<.18)stamp(c,'flash:'+color,guard.x+Math.cos(guard.theta)*32,guard.y+Math.sin(guard.theta)*32,48,.94);
        }
      }
      for(const b of a.shots){
        if(!visible(v,b,110))continue;
        if(!still)trail(c,b.x,b.y,b.theta,ice?94:85,ice?10:5,color,.97);
        stamp(c,ice?'icicle':'arrow',b.x,b.y,ice?68:74,1,b.theta);
      }
      break;
    }
    case 'gravity':{
      if(!visible(v,a,r+20))break;
      const pull=clamp(k*2);
      stamp(c,'orb:#ab55ff',x,y,r*.81,.68*opacity);
      c.save();c.translate(x,y);c.rotate(-.33);c.scale(1,.39);c.globalAlpha=.9*opacity;
      ring(c,0,0,r*.52,'#f6de92bb',4);
      arc(c,0,0,r*.48,t*4,t*4+2.87,'#fffcda',7);
      arc(c,0,0,r*.55,Math.PI+t*4,Math.PI+t*4+2.1,'#dfa0ff',4);c.restore();
      disc(c,x,y,r*.15,'#120924e9');ring(c,x,y,r*.155,'#f9d1fa',2);
      if(!lite&&!still)for(let i=0;i<11;i++){
        const phase=(i*.173+age*.88)%1,theta=i*2.4-phase*2.6;
        const d=r*(.88-phase*.75);
        stamp(c,'flash:'+color,x+Math.cos(theta)*d,y+Math.sin(theta)*d,21+phase*5,pull*opacity,theta);
      }
      break;
    }
    case 'lotus':
      for(const trap of a.traps){
        stamp(c,'lotus',trap.x,trap.y,65,.68*opacity,.46*t);
        if(age<.4)arc(c,trap.x,trap.y,42,-H,-H+age/.4*TAU,'#fff1ba',4);
        else if(!lite)diamonds(c,trap.x,trap.y,46,4,'#fff3b6',-.53*t,3);
      }
      break;
    case 'gale':{
      if(!visible(v,a,r*2.4))break;
      const green=a.poisoned;
      stamp(c,'orb:'+(green?'#bcf34e':color),x,y-36,r*2.26,.64);
      const count=lite?4:6;
      for(let i=0;i<count;i++){
        const q=i/(count-1),d=r*(.53+1.48*q),dx=Math.sin(q*2.2+t*4)*r*.18*q;
        c.save();c.translate(x+dx,y+24-q*r*1.22);c.scale(1,.46);
        stamp(c,'whorl',0,0,d,.69*opacity,t*5+q*3);
        if(green)arc(c,0,0,d*.48,q*2+t*3,q*2+t*3+2.4,'#ceff57cc',7);
        c.restore();
      }
      if(!lite&&!still)burst(c,x,y-r*.4,r*1.07,(t*1.02)%1,'#fae295',true);
      break;
    }
    case 'siphon':{
      const q=clamp(age/.54);
      for(const p of a.tethers){
        const distance=Math.hypot(p.x-g.p.x,p.y-g.p.y);
        const bend=still?0:Math.min(distance*.33,75);
        const cx=(p.x+g.p.x)*.5-Math.sin(p.angle)*bend,cy=(p.y+g.p.y)*.5+Math.cos(p.angle)*bend;
        c.beginPath();c.moveTo(p.x,p.y);c.quadraticCurveTo(cx,cy,g.p.x,g.p.y);
        c.lineWidth=9;c.strokeStyle='#e5144a64';c.stroke();c.lineWidth=2.5;c.strokeStyle='#ffa2a2';c.stroke();
        const dx=at(at(p.x,cx,q),at(cx,g.p.x,q),q),dy=at(at(p.y,cy,q),at(cy,g.p.y,q),q);
        stamp(c,'drop',dx,dy,53,1,Math.atan2(g.p.y-dy,g.p.x-dx));
      }
      break;
    }
    case 'ward':{
      const px=g.p.x,py=g.p.y-4,size=93;
      c.save();c.globalAlpha=opacity;
      for(let i=0;i<6;i++){
        const q=i*TAU/6+t*.44;
        arc(c,px,py,size,q+.1,q+.9,'#fdc55677',8);
        arc(c,px,py,size,q+.16,q+.75,'#fff8cc',2);
      }
      arc(c,px,py,size+7,-H,-H+TAU*(1-k),'#fff4aabd',2.8);
      for(let i=0;i<a.charges;i++){
        const q=-.12+Math.PI*i;
        stamp(c,'shield',px+Math.cos(q)*size,py+Math.sin(q)*size,69,.97);
      }
      c.restore();break;
    }
    case 'lance':
      if(a.returning)break;
      c.save();c.translate(x,y);c.rotate(a.angle);
      const charge=clamp(age/a.next);
      c.beginPath();c.moveTo(42,0);c.lineTo(a.length,0);c.strokeStyle='#ffdfa59f';c.lineWidth=2;c.stroke();
      for(let i=0;i<3;i++){
        const sx=78+i*47+(still?0:charge*48);
        c.beginPath();c.moveTo(sx,-14);c.lineTo(sx+12,0);c.lineTo(sx,14);
        c.lineWidth=3;c.strokeStyle='#fff3cfa8';c.stroke();
      }
      stamp(c,'flash:'+color,76,0,64+charge*118,.95,t*3);
      c.restore();break;
    case 'stasis':{
      const phase=TAU*k;
      c.save();c.globalAlpha=.86*opacity;
      arc(c,x,y,r*.95,phase-H,TAU-H,'#d9cfffdf',3);
      diamonds(c,x,y,r*.95,12,'#eae2ff',0,3.3);
      stamp(c,'frozen',x+Math.sin(phase)*r*.95,y-Math.cos(phase)*r*.95,45);
      c.restore();break;
    }
  }
}
function flash(c,f,v,still,lite){
  const {type,x,y,r,age,life}=f;
  const t=still?0:age,k=clamp(age/life),e=ease(k);
  if(type!=='arc'&&type!=='ray'&&!visible(v,f,(r||96)+42))return;
  c.save();c.globalAlpha=clamp((1-k)*1.72);
  switch(type){
    case 'arc':{
      const d=Math.hypot(f.end.x-x,f.end.y-y),theta=Math.atan2(f.end.y-y,f.end.x-x);
      c.translate(x,y);c.rotate(theta);
      const steps=Math.min(15,Math.max(4,Math.floor(d/21))),mode=still?0:Math.floor(age*17);
      const knots=[];
      for(let j=0;j<=steps;j++){
        const yy=j&&j<steps?Math.sin(j*67+f.step*14+mode*9)*(4+d*.026):0;
        knots.push([d*j/steps,yy]);
      }
      c.beginPath();c.moveTo(0,0);
      for(const [u,w] of knots)c.lineTo(u,w);
      for(const [color,width] of [['#007aff5a',16],['#33c8ffdc',7],['#f3ffff',2.9]]){
        c.strokeStyle=color;c.lineWidth=width;c.stroke();
      }
      if(!lite)for(let i=2;i<steps;i+=4){
        const [u,w]=knots[i],side=w>=0?1:-1;
        c.beginPath();c.moveTo(u,w);c.lineTo(u+11,w+side*15);c.lineTo(u+22,w+side*11);c.lineTo(u+43,w+side*28);
        c.strokeStyle='#9beaff';c.lineWidth=1.5;c.stroke();
      }
      if(!still){
        // An opposing filament is visible even on the short jumps inside a pack.
        const width=Math.max(9,Math.min(21,d*.15)),sign=f.step%2?1:-1;
        c.beginPath();c.moveTo(0,0);
        c.lineTo(d*.19,-sign*width*.5);c.lineTo(d*.39,-sign*width);
        c.lineTo(d*.47,-sign*width*.6);c.lineTo(d*.68,-sign*width*1.13);c.lineTo(d,0);
        c.lineWidth=5;c.strokeStyle='#188eff80';c.stroke();
        c.lineWidth=1.9;c.strokeStyle='#90faff';c.stroke();
      }
      stamp(c,'flash:'+tone.bolt,d,0,(f.awake?120:99)-47*k,.96,t*4);
      break;
    }
    case 'ray':{
      c.translate(x,y);c.rotate(f.theta);
      const radius=r*(1-k*.81),end=f.length;
      const light=metal(c,-radius,radius,['#f8741033','#ffb629ae','#ffffed','#ffb143b8','#ff812434']);
      c.beginPath();c.moveTo(0,0);c.lineTo(58,-radius);c.lineTo(end-63,-radius*.69);
      c.lineTo(end+radius,0);c.lineTo(end-63,radius*.69);c.lineTo(58,radius);c.closePath();
      c.fillStyle=light;c.fill();
      c.strokeStyle='#fbd671';c.lineWidth=1.6;c.stroke();
      c.beginPath();c.moveTo(0,0);c.lineTo(end,0);c.lineWidth=5;c.strokeStyle=WHITE;c.stroke();
      c.save();c.translate(end-4,0);
      line(c,'M-98 -36 L17 0 L-98 36 L-66 0Z','#ffab37','#fff5b8',2.8);
      line(c,'M-86 -26 L17 0 L-83 6 L-47 0Z','#fffcc4');c.restore();
      for(let i=0;i<4;i++){
        const x=98+(end-172)*((i*.25+t*.87)%1);
        c.save();c.translate(x,0);c.scale(.39,1);
        ring(c,0,0,r*1.4,'#fff9b1be',4);c.restore();
      }
      stamp(c,'flash:'+tone.lance,end,0,172,.85,t*3.5);break;
    }
    case 'nick':stamp(c,'flash:'+tone.orbit,x,y,61+43*e,.98,f.theta);break;
    case 'feather':stamp(c,'flash:'+tone.archers,x,y,64,.99,f.theta);break;
    case 'crack':stamp(c,'ice-mark',x,y,48+28*e,.9,t);break;
    case 'bloom':{
      if(!lite)for(let i=0;i<9;i++){
        const a=i*TAU/9+t*.9,d=r*e*.86;
        stamp(c,'drop',x+Math.cos(a)*d,y+Math.sin(a)*d,54-25*k,.94,a);
      }
      ring(c,x,y,r*e,'#ff92b9',3);
      stamp(c,'lotus',x,y,r*(.65+e),.97,-t*.75);
      stamp(c,'flash:#fff1b3',x,y,r*.92,.92);
      break;
    }
    case 'impact':{
      stamp(c,'orb:#ff5315',x,y,r*2.7,.94);
      if(!lite)for(let i=0;i<9;i++){
        const a=i*TAU/9,radius=r*e*(.74+.16*Math.sin(i));
        stamp(c,'rock',x+Math.cos(a)*radius,y+Math.sin(a)*radius,r*(.49-.29*k),.94,t*6+i);
      }
      ring(c,x,y,r*e,'#ffc263',6.5*(1-k)+1);
      ring(c,x,y,r*e*.9,'#ff652677',12);
      stamp(c,'flash:#ffb74b',x,y,2.7*r*(1-k),.94,.19);
      burst(c,x,y,r*1.38,k,'#fff1ba',lite);
      break;
    }
    case 'collapse':{
      stamp(c,'well',x,y,r*2*(1-e*.91),1,-t*5);
      ring(c,x,y,r*(1-k),'#e6b8ff',4);
      stamp(c,'flash:'+tone.gravity,x,y,1.36*r*e,1,t*1.6);break;
    }
    case 'thunder':case 'counter':case 'heart':case 'shatter':case 'unseal':{
      const id=type==='thunder'?'bolt':type==='counter'?'ward':type==='heart'?'siphon':type==='shatter'?'frost':'stasis';
      const color=tone[id],d=e*r;
      if(f.partial)c.globalAlpha*=.66;
      stamp(c,'orb:'+color,x,y,r*2,.84);
      ring(c,x,y,d,color,3.8);
      ring(c,x,y,d*.89,color+'83',4*(1-k)+1);
      if(type==='counter')diamonds(c,x,y,d,12,'#fff2af',0,7*(1-k)+1);
      if(type==='heart')stamp(c,'drop',x,y-59,76,.98,H);
      if(type==='thunder')stamp(c,'flash:'+color,x,y,192,.94,.64);
      if(type==='shatter')stamp(c,'ice-mark',x,y,101,.87,-t);
      burst(c,x,y,r,k,color,lite);
      break;
    }
  }
  c.restore();
}
function front(c,g,v,opts){
  const s=g.spells;
  if(!s||!s.ids.length)return;
  const still=!!opts.reduced,lite=still||g.enemies.length>265;
  c.save();c.lineCap='round';c.lineJoin='round';
  for(const a of s.actors)if(!a.dead)attack(c,g,a,v,still,lite);
  const limit=lite?24:58;
  for(let i=Math.max(0,s.fx.length-limit);i<s.fx.length;i++)flash(c,s.fx[i],v,still,lite);
  if(s.ids.includes('frost')||s.ids.includes('stasis')){
    for(const e of g.enemies){
      if(e.hp<=0||!visible(v,e,82))continue;
      const stopped=e.stopUntil>g.time;
      if(stopped||e.chillUntil>g.time){
        const size=e.type==='elite'?38:27;
        stamp(c,stopped?'frozen':'ice-mark',e.x+e.r*.95,e.y+e.r*.96,size,.94);
      }
    }
  }
  c.restore();
}
window.SerpentSpellArt={ground,front};
})();
