'use strict';
/* Shrine inlays and combat accents. Everything is in world coordinates.
   The simulation owns time and hit geometry. No draw call consumes its RNG. */
(() => {
  const { W, H } = Serpent;
  const PI=Math.PI, TAU=2*PI, cx=W/2, cy=H*.475;
  const {sin,cos,abs,max,min}=Math;
  const unit=x=>max(0,min(1,x));
  const ease=x=>1-(1-x)*(1-x);
  const wrap=x=>x-Math.floor(x);
  const inView=(v,x,y,r)=>x>=v.x-r&&x<=v.right+r&&y>=v.y-r&&y<=v.bottom+r;
  function sequence(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }
  const colors={
    ice:['#0a426c50','#a0f6ff','#50c4f5','#153d6e'],
    lava:['#3e101a66','#ffcb70','#fc4b1e','#6e1923'],
    stars:['#16104e74','#fff1bd','#84a9ff','#371065'],
    wild:['#082f2066','#ffff93','#90e365','#0c6e62'],
    storm:['#0d254a74','#bdeaff','#6da7ff','#204597'],
    moon:['#4a0b2585','#ffbc8b','#ec3947','#600e2b']
  };
  function surface(w,h){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    return canvas;
  }
  function stops(g,inks){
    for(let i=0;i<inks.length;i++)g.addColorStop(i/(inks.length-1),inks[i]);
    return g;
  }
  const linear=(c,x,y,X,Y,...inks)=>stops(c.createLinearGradient(x,y,X,Y),inks);
  function disk(c,x,y,r,ink){
    c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  }
  function arc(c,x,y,r,color,width=1,a=0,b=TAU) {
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,a,b);c.stroke();
  }
  function path(c,d,fill,stroke,w=1){
    const p=typeof d==='string'?new Path2D(d):d;
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(p);}
  }
  function line(c,color,width,...points){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  // Small reusable light brushes keep fills and transparent overdraw bounded.
  const brushes=new Map();
  function light(c,x,y,rx,ry,color,opacity=1){
    if(opacity<=0||rx<=0||ry<=0)return;
    let brush=brushes.get(color);
    if(!brush){
      brush=surface(160,160);
      const a=brush.getContext('2d');
      const g=a.createRadialGradient(80,80,0,80,80,80);
      g.addColorStop(0,color);g.addColorStop(.14,color+'cd');g.addColorStop(.4,color+'61');
      g.addColorStop(.7,color+'17');g.addColorStop(1,color+'00');
      a.fillStyle=g;a.fillRect(0,0,160,160);brushes.set(color,brush);
    }
    const old=c.globalAlpha;c.globalAlpha=old*unit(opacity);
    c.drawImage(brush,x-rx,y-ry,rx*2,ry*2);c.globalAlpha=old;
  }
  const flarePath=new Path2D('M0 -1 Q.055 -.12 .19 -.08 L.88 0 .19 .08 Q.055 .12 0 1 Q-.055 .12 -.19 .08 L-.88 0 -.19 -.08 Q-.055 -.12 0 -1Z');
  function flare(c,x,y,r,color,angle=0,stretch=1) {
    if(r<=0)return;
    c.save();c.translate(x,y);if(angle)c.rotate(angle);c.scale(r*stretch,r);
    c.fillStyle=color;c.fill(flarePath);c.restore();
  }
  function cutStone(c,x,y,r,seed,front,shade,edge){
    const pts=[];
    for(let i=0;i<7;i++){
      const a=i*.898+seed*.1,h=r*(.8+.15*sin(i*11+seed));
      pts.push([x+cos(a)*h,y+sin(a)*h*.8]);
    }
    const shell=new Path2D();
    shell.moveTo(...pts[0]);
    for(let i=1;i<7;i++)shell.lineTo(...pts[i]);shell.closePath();
    path(c,shell,linear(c,x,y-r,x,y+r,front,shade),'#08151fa1',1.6);
    const tip=[x-r*.19,y-r*.2];
    for(let i=0;i<7;i+=2){
      const tri=new Path2D();tri.moveTo(...tip);tri.lineTo(...pts[i]);tri.lineTo(...pts[(i+1)%7]);tri.closePath();
      path(c,tri,i===4?front:shade);
    }
    line(c,edge,max(1,r*.045),...pts[3],...pts[4],...pts[5]);
  }
  function splinter(c,x,y,len,w,ang,ink,rim) {
    const dx=cos(ang),dy=sin(ang);
    c.beginPath();c.moveTo(x+len*dx,y+len*dy);
    c.lineTo(x-dy*w,y+dx*w);c.lineTo(x-dx*len*.45,y-dy*len*.45);c.lineTo(x+dy*w,y-dx*w);
    c.closePath();c.fillStyle=ink;c.fill();
    if(rim)line(c,rim,max(.8,w*.3),x-dy*w,y+dx*w,x+len*dx,y+len*dy);
  }
  // A crack has one bright seam and branching hairlines on a dark cut.
  function fracture(c,random,size,hot) {
    const outer=hot?'#1b1016':'#132339',main=hot?'#ff5e16':'#8cdffe',inner=hot?'#ffe594':'#edffff';
    const fissure=new Path2D(),veins=new Path2D();
    let x=0,y=0;
    fissure.moveTo(x,y);
    for(let j=0;j<8;j++){
      x+=size*(.08+random()*.08);y+=size*(random()-.5)*.26;
      fissure.lineTo(x,y);
      if(j>5||random()>.73)continue;
      let sx=x,sy=y;const dir=(j&1)?1:-1;
      veins.moveTo(x,y);
      for(let i=0;i<4;i++){
        sx+=size*(random()-.22)*.145;sy+=dir*size*random()*.091;
        veins.lineTo(sx,sy);
      }
    }
    const shaded=color=>linear(c,0,0,size,0,color,color+'ed',color+'ad',color+'00');
    path(c,veins,null,shaded(outer),hot?6:3.5);
    path(c,veins,null,shaded(main),hot?2.3:1.3);
    path(c,fissure,null,shaded(outer),hot?15:7);
    path(c,fissure,null,shaded(hot?'#b22f0b':'#2969a3'),hot?10:4.5);
    path(c,fissure,null,shaded(main),hot?5:2);
    path(c,fissure,null,shaded(inner),hot?1.8:.7);
  }
  function iceSpire(c,x,y,h,tilt,stars){
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(h*.009,h*.01);
    path(c,'M-22 -66 L-5 -102 24 -73 19 -4 2 6 -17 -3Z',
      linear(c,0,6,0,-104,'#133857','#3997bb','#b6f6ff'),'#133553',3);
    path(c,'M-22 -66L-5 -102 -7 -61Z','#ebffff');
    path(c,'M-7 -61L-5 -102 24 -73Z','#81d8fe');
    path(c,'M24 -73L17 -4 2 5 -7 -61Z',
      linear(c,-5,-55,18,-4,'#5daef8','#2f5ca1','#12365d'));
    path(c,'M-22 -66L-7 -61 2 5 -15 -3Z',linear(c,-16,-66,-16,0,'#acf8fc','#429ed1','#243971'));
    path(c,'M-16 -31L21 -59 20 -49 -16 -25ZM-16 -23L20 -43 20 -40 -16 -20Z','#cbffff42');
    path(c,'M-21 -66L-6 -61 24 -73 M-6 -61L0 -7 M-17 -4L-21 -66 -5 -102 24 -73',null,'#dcfcff',1.55);
    path(c,'M-17 -63L-15 -32 -12 -53Z M19 -67L18 -38 15 -53Z','#fbffff9c');
    if(stars)flare(c,-5,-100,8,'#edffff');
    c.restore();
  }
  function glacial(c,r){
    light(c,0,-51,218,192,'#34c4ff',.47);
    for(let i=0;i<10;i++)cutStone(c,(r()-.5)*170,r()*37,19+r()*24,i,'#4884a3','#173650','#8fcce0');
    for(const [x,y,h,a] of [[-44,-8,100,-.67],[22,-12,125,.23],[50,-6,90,.82],[-13,8,165,-.18]]){
      iceSpire(c,x,y,h*(.78+r()*.34),a,true);
    }
    for(let i=-3;i<4;i++)iceSpire(c,i*23,25+r()*15,22+67*r(),i*.31+r()*.21,false);
    for(let i=0;i<12;i++)splinter(c,(r()-.5)*242,r()*59-23,5+r()*9,2+r()*3,r()*5,'#51cfe6','#b5f9ff');
  }
  function volcano(c,r) {
    light(c,0,-35,226,158,'#ff3a01',.69);
    for(let i=0;i<10;i++){
      const a=TAU*i/10;
      cutStone(c,cos(a)*92,sin(a)*42,22+r()*33,r()*7,'#4e3430','#26171c','#a14523');
    }
    for(let i=-2;i<3;i++){
      const h=22+r()*64,x=i*31,y=r()*15;
      c.save();c.translate(x,y);c.rotate(i*.165);
      path(c,'M-21 -7L-19 12 2 26 21 16 23 -6Z','#1f161b','#0a121b',3);
      c.scale(1,h/70);
      path(c,'M-21 -72L-18 12 1 24 20 13 22 -70Z',linear(c,-21,0,21,0,'#c3481f','#4c272a','#211826','#733122'),'#150f14',2);
      path(c,'M-21 -72L-10 -86 13 -83 22 -70 2 -56Z','#6c3530','#ffa142',2.8);
      path(c,'M-14 -72L-9 -80 9 -77 13 -70 2 -61Z','#301e24');
      path(c,'M2 -56L1 17 M18 -30L15 -15 3 -6 2 15 M-17 -48L-12 -34 -14 -18',null,'#ed5a1f',1.9);
      path(c,'M-19 -71L0 -56 -2 -32 M7 -59L17 -66',null,'#ffca6b',1.3);
      c.restore();
    }
    for(let i=0;i<9;i++)cutStone(c,(r()-.5)*175,21+r()*32,10+r()*25,i,'#4e3330','#191621','#b14a2d');
    for(let i=0;i<14;i++)splinter(c,(r()-.5)*241,r()*81-60,4+r()*8,2+r()*2,r()*5,'#ff651f','#ffd976');
  }
  const astralMark=new Path2D('M0 -74L8 -49Q35 -28 49 -8L74 0 49 8Q28 35 8 49L0 74 -8 49Q-35 28 -49 8L-74 0 -49 -8Q-28 -35 -8 -49Z');
  function orrery(c,r){
    light(c,0,0,195,195,'#6876ff',.62);
    disk(c,1,7,85,'#091326');
    path(c,astralMark,'#1a2842','#f4c581',3);
    arc(c,0,0,61,'#966847',6);
    arc(c,0,0,62,'#ffe3a2',1.8);
    for(let i=0;i<24;i++){
      c.rotate(TAU/24);
      line(c,i%3?'#a38f7a':'#f8ebbc',i%3?1.4:2,0,-52,0,i%3?-57:-59);
      if(i%6===0)splinter(c,0,-70,24,6,-PI/2,'#cb8a49','#ffdf93');
    }
    const marble=stops(c.createRadialGradient(-13,-18,2,0,0,47),['#d5fdff','#5eb9ff','#3559ad','#28235b','#10173b']);
    disk(c,0,0,44,marble);
    path(c,'M-43 -10Q10 -1 35 -24 Q21 -2 -41 -5ZM-36 15Q5 23 43 -10L42 -5Q24 21 -32 23Z','#b2edff3e');
    arc(c,0,0,44,'#fcd89d',2.3);
    c.rotate(-.44);
    for(const tilt of [.4,.64]){
      c.beginPath();c.ellipse(0,0,98,98*tilt,0,-.47,PI+.33);c.strokeStyle='#ffe2aa';c.lineWidth=1.6;c.stroke();
    }
    disk(c,77,24,9,'#fed894');disk(c,80,26,7,'#b67239');
    flare(c,-23,-20,13,'#fffff8');
    for(let i=0;i<8;i++)flare(c,r()*225-115,r()*155-80,r()*6+2,'#fff8d4');
  }
  const leafPath=new Path2D('M0 0Q-24 -7 -23 -27L-10 -23Q-26 -35 -14 -56L-7 -44Q-9 -66 9 -79Q9 -63 18 -56L7 -47 19 -50Q22 -27 11 -20L19 -22Q23 -8 0 0Z');
  const petal=new Path2D('M0 0Q-12 -18 1 -31Q15 -15 0 0Z');
  function leaf(c,x,y,s,a,pale){
    c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);
    path(c,leafPath,linear(c,-2,0,4,-80,...(pale?['#153735','#637c34','#c3ce61']:['#072d2b','#166b4c','#53b176'])),'#062722',2);
    path(c,'M0 0Q-12 -39 9 -79Q-2 -41 0 0 M-3 -20L-18 -35 -2 -25 M-2 -34L16 -48 -3 -30 M-2 -10L16 -24 -2 -15',
      pale?'#e6e77eae':'#96cd76a2');
    path(c,'M9 -77Q0 -67 -4 -49 M-20 -27L-10 -23 M18 -42L10 -32',null,'#d4ed9698',1.5);
    c.restore();
  }
  function blossom(c,x,y,n){
    c.save();c.translate(x,y);c.scale(n,n);
    light(c,0,0,51,51,'#f5b849',.45);
    for(let j=0;j<2;j++){
      c.rotate(.4);
      for(let i=0;i<7;i++){
        c.rotate(TAU/7);path(c,petal,linear(c,0,0,0,-31,
          ...(j?['#ff992c','#ffd869','#fffeae']:['#7e323a','#ed6843','#ffae60'])),'#77443a',1);
      }
      c.scale(.64,.64);
    }
    disk(c,0,0,13,'#88431a');disk(c,0,0,8,'#fff6ad');c.restore();
  }
  function thicket(c,r){
    light(c,0,-16,200,125,'#132d1d',.91);
    for(let j=0;j<2;j++){
      const branch='M-180 22 Q-134 -15 -89 8 C-48 45 -10 -27 30 -11Q102 22 161 -29';
      c.save();c.rotate(j*.36-.2);
      path(c,branch,null,'#091b1a',17);
      path(c,branch,null,'#644b2d',11);
      path(c,branch,null,'#ada153',2.2);c.restore();
    }
    for(let i=0;i<22;i++){
      const x=(r()-.5)*246;
      leaf(c,x,r()*30-7,.68+r()*.98,x*.009+r()*.85-.37,i%6===0);
    }
    for(let j=0;j<18;j++)leaf(c,r()*176-88,11+r()*26,.28+r()*.57,r()*TAU,j%4===0);
    blossom(c,-44,-19,.72);blossom(c,12,9,1.09);blossom(c,39,-18,.56);
    for(let i=0;i<6;i++)disk(c,r()*132-66,r()*74-30,1+r()*2.4,'#d2fa7f');
  }
  const boltPath=new Path2D('M0 -61L8 -28 30 -70 27 -9 9 -22 12 0 -12 0 -9 -22 -27 -9 -30 -70 -8 -28Z');
  function thunderhead(c,r){
    light(c,0,-54,166,195,'#1c5af6',.55);
    for(let i=0;i<7;i++)cutStone(c,r()*144-72,13+r()*44,23+r()*21,i,'#294670','#101f34','#487dde');
    for(let i=-1;i<=1;i++){
      c.save();c.translate(51*i,abs(i)*28);c.rotate(i*.33);
      c.scale(1-abs(i)*.24,1-abs(i)*.28);
      path(c,'M-29 -7L-24 -70 0 -83 24 -70 28 -9 0 10Z',linear(c,-27,0,26,0,'#b58a46','#4b5661','#19304f','#635545'),'#11182f',3.5);
      for(let j=0;j<4;j++){
        c.translate(0,-16);
        path(c,'M-30 -4L0 3 30 -4 27 4 0 11 -27 4Z',linear(c,-26,-4,24,11,'#f8e6c1','#6a728b','#b98744','#523c3b'),'#172137',2.6);
        line(c,'#69bfff',2,-22,7,0,12,23,7);
      }
      path(c,boltPath,linear(c,0,-58,0,0,'#ffd98c','#5790be','#78583f'),'#071725',3);
      path(c,'M-29 -67 L-13 -17 -24 -15M29 -67L13 -17 24 -15',null,'#befaff',1.7);
      light(c,0,-56,67,67,'#477af4',.82);
      disk(c,0,-55,13,'#a1eaff');disk(c,-1,-58,8,'#faf9ec');
      line(c,'#eeffff',2,-29,-67,-14,-55,-19,-62,0,-52,13,-61,9,-54,29,-69);
      c.restore();
    }
  }
  function eclipse(c,r){
    light(c,0,-29,214,185,'#db0b21',.58);
    c.save();c.translate(0,-45);
    for(let i=0;i<32;i++){
      c.rotate(TAU/32);
      const h=(i%8?i%4?16:35:58);
      splinter(c,0,-71,h,3.6,-PI/2,'#ad3023','#f4ac59');
    }
    disk(c,0,0,71,'#280f23');
    disk(c,0,0,61,linear(c,0,-61,0,61,'#dc5c35','#971f27','#3c1124'));
    disk(c,7,-7,53,linear(c,0,-61,0,61,'#331024','#170e23','#200a21'));
    arc(c,0,0,62,'#ffc46d',2.5);
    arc(c,7,-7,53,'#ff7347',1.4);
    path(c,'M-36 1Q0 -33 36 1Q0 31 -36 1Z',linear(c,0,-16,0,22,'#fff3a5','#ec442f','#831426'),'#ffbb72',1.65);
    path(c,'M0 -19Q-10 0 0 17Q10 0 0 -19Z','#180f19');disk(c,6,-5,3,'#ffde9e');
    c.restore();
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      const briar='M-14 25C27 45 60 -5 93 -3Q141 1 151 -68';
      path(c,briar,null,'#13101e',14);path(c,briar,null,'#772032',6);
      path(c,briar,null,'#ff7544',1.15);
      path(c,'M32 27Q64 -3 50 -53L63 -23Q70 -32 69 -56L76 -20 99 -32 81 -10 64 -10 55 11Z M93 -2Q111 -6 103 -40L120 -11 139 -46 125 -4Z',
        '#351421','#b53838',2);
      for(let i=0;i<6;i++)splinter(c,20+r()*112,8+r()*27,8+r()*16,4,r()-.5-PI/2,'#9e1f2a','#ef7143');
      c.restore();
    }
  }
  const clusters={ice:glacial,lava:volcano,stars:orrery,wild:thicket,storm:thunderhead,moon:eclipse};
  // A world-locked border plus four engraved satellite groups echo the
  // original circular seal and braziers. Per-biome props are drawn only once.
  const shrines=[
    [cx-736,cy-363],[cx+736,cy-363],[cx-736,cy+447],[cx+736,cy+447]
  ];
  // Decorative seams and masonry fill the gaps between the larger relics.
  function border(c,name,len,r){
    const [,glint,glow]=colors[name];
    const n=Math.round(len/172);
    if(name==='stars'){
      const marks=[0,49];
      for(let j=0;j<n;j++){
        const d=j*len/n+37+r()*75, y=36+r()*47;
        marks.push(d,y,d+43,17+r()*108);
      }
      marks.push(len,49);
      constellation(c,marks,'#9da1e79a','#ffe8a7');
      for(let i=0;i<n;i++){
        const x=i*len/n+5;
        const hoop='M'+x+' 17 q'+len/n*.5+' '+(r()*83+47)+' '+len/n+' 0';
        path(c,hoop,null,'#b3986f91',2.3);
        for(let j=0;j<8;j++)disk(c,x+r()*155,r()*146,r()*2.5+1,'#bce7ffb8');
      }
      return;
    }
    if(name==='moon'){
      c.save();c.globalAlpha=.82;
      for(let j=0;j<n;j++){
        const x=j*len/n,w=len/n;
        c.save();c.translate(x,0);c.scale(w/170,1);
        const branch='M0 50 C43 72 94 -12 170 50';
        path(c,branch,null,'#1b1324',16);path(c,branch,null,'#582033',9);path(c,branch,null,'#f04b369d',2);
        path(c,'M12 53Q26 58 47 108Q29 48 51 42L59 69 64 40 83 32Q92 56 118 59L103 28 139 42 149 101 159 46',
          '#441323','#a83134',2);
        if(j%2)path(c,'M59 83Q89 99 112 74Q100 121 59 83Z','#cb7547','#ffe299',1.2);
        for(let k=0;k<16;k++)splinter(c,22+r()*127,18+r()*52,6+17*r(),r()*3+1,PI*r(),k%3?glow+'a8':'#160c13',glint+'73');
        c.restore();
      }
      c.restore();return;
    }
    if(name==='storm'){
      for(const side of [42,51,58]){
        const wire=new Path2D();wire.moveTo(0,side);
        for(let j=0;j<n;j++)wire.quadraticCurveTo((j+.5)*len/n,side+55,(j+1)*len/n,side);
        path(c,wire,null,'#111423',6);
        path(c,wire,null,side===51?'#83acf6':'#8d6947',2.6);
      }
      for(let j=0;j<n;j++){
        const x=j*len/n;
        arc(c,x,48,19,'#171d34',13);arc(c,x,48,18,'#986843',7);
        disk(c,x,48,13,'#16293c');arc(c,x,48,11,'#86b3ee',2.3);
        disk(c,x,48,6,'#bee6ff');light(c,x,48,46,46,glow,.55);
        if(j%2)line(c,'#8bddff98',1.9,x+3,57,x+23,80,x+21,93,x+44,102,x+25,102,x+54,143);
      }
      return;
    }
    if(name==='wild'){
      for(let j=0;j<n;j++){
        const x=j*len/n;
        c.save();c.translate(x,0);c.scale(len/n/170,.71+r()*.43);
        const stem='M0 30Q34 55 75 32T170 30 M55 44 C39 98 147 121 151 43';
        path(c,stem,null,'#0c1714',16);
        path(c,stem,null,'#426040',7);path(c,stem,null,'#a6a83b',1.6);
        for(let m=0;m<6;m++)leaf(c,65+15*m,69+21*sin(m*.68),.3+r()*.55,1.83+r()*1.9,m%4===0);
        if(j%3===0)blossom(c,117,91,.65);
        c.restore();
      }
      return;
    }
    const molten=name==='lava';
    if(molten){
      const cut=new Path2D();cut.moveTo(0,51);
      for(let j=0;j<4*n;j++)cut.lineTo((j+1)*len/(4*n),28+r()*40);
      path(c,cut,null,'#4d170e',29);path(c,cut,null,'#ba3716',18);path(c,cut,null,'#f58933',7);
    }
    for(let j=0;j<4*n;j++){
      const x=j*len/(4*n),y=18+r()*35;
      if(molten){
        cutStone(c,x,y,19+r()*39,j,'#623737','#22151f','#c74824');
        if(j%9===2)light(c,x,y+18,112,87,'#ff6524',.58);
      }else{
        cutStone(c,x,y,25+r()*35,j,'#39698f','#152c46','#8dbbce');
        if(j%3)iceSpire(c,x+7,y+4,r()*57+21,PI+(r()-.5),false);
      }
    }
  }
  function spread(c,name,random,subtle){
    const palette=colors[name],glow=palette[2];
    const cluster=clusters[name];
    c.lineJoin='round';c.lineCap='round';
    light(c,cx,cy,742,697,glow,name==='wild'?.085:.114);
    for(let i=0;i<4;i++){
      const [x,y]=shrines[i];
      const side=i%2?1:-1;
      const d=i>=2?1:-1;
      c.save();c.translate(x,y);
      light(c,0,0,345,283,glow,.28);
      if(name==='lava'||name==='ice'){
        for(let j=0;j<3;j++){
          c.save();c.rotate((side<0?PI:0)+d*side*(j*.83-.82));
          fracture(c,random,175+random()*155,name==='lava');c.restore();
        }
      }
      if(name==='stars'||name==='moon'){
        c.save();
        for(let j=0;j<3;j++)arc(c,0,0,89+j*26,glow+'65',2.1);
        for(let j=0;j<12;j++){
          c.rotate(TAU/12);
          splinter(c,0,-115,j%3?10:31,j%3?4:8,-PI/2,glow+'97',palette[1]+'a4');
        }
        c.restore();
      }
      if(name==='storm'){
        for(let j=0;j<3;j++){
          const y0=80+j*6;
          path(c,'M0 0 Q-164 '+y0+' -258 -54',null,palette[2]+'55',j?2:7);
          path(c,'M0 0 Q164 '+y0+' 258 -54',null,palette[2]+'55',j?2:7);
        }
      }
      if(name==='wild') {
        c.save();c.scale(side,d);
        for(let j=0;j<3;j++){
          const stem='M-31 -9 Q108 -130 164 -16 C207 68 277 -54 263 -93';
          c.rotate(-.39);
          path(c,stem,null,'#0d2319',11);path(c,stem,null,'#667241',5);path(c,stem,null,'#cbda8793',1.4);
          for(let k=0;k<6;k++)leaf(c,28+k*23,-43-23*sin(k*.69),.23+random()*.41,k%2?.41:2.13,k===4);
          for(const [u,y,a] of [[160,-19,1.8],[183,6,3.5],[201,12,.82],[223,-6,2.52],[246,-24,.7],[255,-50,1.33],[262,-79,.4]]){
            leaf(c,u,y,.22+random()*.42,a,random()>.8);
            if(random()>.91)blossom(c,u,y,.38);
          }
        }
        c.restore();
      }
      light(c,11,28,182,88,'#08141b',.9);
      c.scale(side,.86);
      c.globalAlpha=subtle?.2:name==='ice'?.79:.89;
      cluster(c,random);c.restore();
    }
    // Long sides are irregularly spaced so following the camera doesn't
    // produce a visibly looping wallpaper.
    const variants=[];
    for(let i=0;i<2;i++){
      const prop=surface(434,375),a=prop.getContext('2d');
      a.translate(217,227);a.lineCap='round';a.lineJoin='round';
      cluster(a,random);variants.push(prop);
    }
    for(let i=0;i<4;i++){
      const len=i%2?H:W,ornate=name==='moon'||name==='stars'||name==='storm';
      const n=ornate?(i%2?2:3):(i%2?4:6);
      c.save();c.translate(i===1||i===2?W:0,i>=2?H:0);c.rotate(i*PI/2);
      const shadow=linear(c,0,0,0,191,'#020b17d5',palette[3]+'82',palette[3]+'38',palette[3]+'00');
      c.fillStyle=shadow;c.fillRect(0,0,len,191);
      c.globalAlpha=subtle?.38:.84;border(c,name,len,random);
      for(let j=0;j<n;j++){
        const u=213+(len-426)*(j+.23+random()*.46)/n;
        if(j%3===2||name==='ice'||name==='lava'){
          c.save();c.translate(u,18);c.rotate(.65+random()*1.5);
          if(name==='ice'||name==='lava')fracture(c,random,90+random()*147,name==='lava');c.restore();
        }
        c.save();c.translate(u,ornate?51:24);c.rotate(-PI+(random()-.5)*(ornate?.04:.93));
        const m=ornate?.76:.58+random()*.63;
        c.globalAlpha=subtle?.24:name==='ice'?.62:ornate?.81:.84;
        c.scale((j%2?1:-1)*m,m);
        c.drawImage(variants[(i+j)%2],-217,-227);
        c.restore();
      }
      c.restore();
    }
  }
  function frost(c,x,y,r,ink){
    c.save();c.translate(x,y);c.scale(r/33,r/33);
    const stem='M0 0V-32 M-8 -24L0 -17 8 -24 M-5 -30L0 -25 5 -30 M-5 -9L0 -12 5 -9';
    for(let j=0;j<6;j++){c.rotate(PI/3);path(c,stem,null,ink,2.3);}
    c.restore();
  }
  function constellation(c,points,color,accent){
    line(c,color,1.9,...points);
    for(let i=0;i<points.length;i+=2){
      const x=points[i],y=points[i+1],r=i%6===0?12:5;
      light(c,x,y,r*3,r*3,'#78a6fc',.78);
      disk(c,x,y,r*.34,accent);
      if(i%6===0)flare(c,x,y,r,accent);
    }
  }
  function seal(c,name,r){
    c.save();c.translate(cx,cy);c.scale(1,.969);
    const [,gold,glow]=colors[name];
    const rim=stops(c.createRadialGradient(0,0,347,0,0,636),
      [glow+'00',glow+'17',glow+'43',glow+'13',glow+'00']);
    disk(c,0,0,636,rim);
    c.globalAlpha=.65;
    arc(c,0,0,494,glow+'88',2);
    arc(c,0,0,540,glow+'8c',3);
    for(let j=0;j<8;j++){
      c.rotate(PI/4);c.save();
      const k=j%2;
      if(name==='ice'){
        line(c,'#9defff96',2.4,0,-476,8,-495,0,-557,-8,-495,0,-476);
        for(let i=0;i<10;i++){
          c.rotate(.07);
          splinter(c,0,-556-r()*11,13+r()*35,4+r()*8,-PI/2,i%3?'#326c9e':'#3a90bd','#a4ecfd');
        }
        frost(c,0,-534,k?31:44,'#c7f8ff');
        c.translate(0,-581);c.rotate(-1.5+r()*.45);fracture(c,r,112+r()*110,false);
      }else if(name==='lava'){
        for(let i=0;i<20;i++){
          c.rotate(PI/80);
          const y=-548-r()*8;
          splinter(c,0,y,7+r()*14,7+r()*3,-PI/2,'#d34d1b','#ffab42');
          if(i%5===1)light(c,0,y,65,78,'#ff5c18',.43);
        }
        c.rotate(-.19-r()*.39);c.translate(0,-560);c.rotate(-1.68+r()*.49);
        fracture(c,r,148+r()*111,true);
      }else if(name==='stars'){
        const rx=330+r()*24;
        c.beginPath();c.ellipse(0,0,rx,620,-.13,.85,2.9);c.strokeStyle='#8aa6e9a4';c.lineWidth=1.7;c.stroke();
        const pts=[0,-526,61,-563,138,-532,226,-540,281,-497,331,-488,388,-389];
        for(let i=2;i<pts.length-2;i++)pts[i]+=r()*59-26;
        constellation(c,pts,'#afcbf68e','#fff5d3');
        for(let i=0;i<43;i++){
          const x=r()*397,y=-340-r()*520;
          if(i%4)disk(c,x,y,r()*1.9+.6,'#b6d3e7');
          else flare(c,x,y,r()*8+3,'#aae9ff');
        }
      }else if(name==='wild'){
        const green='M-12 -586 C-160 -627 -190 -493 -277 -500 S-352 -468 -462 -420';
        path(c,green,null,'#0c2319',17);path(c,green,null,'#596f32',9);path(c,green,null,'#97b04f',2);
        for(let i=0;i<16;i++){
          c.rotate(-.048);
          const y=-585+20*sin(i*.48);
          leaf(c,r()*20-10,y,.32+r()*.65,i%2?.76:1.91,i%4===0);
          if(i%8===0)blossom(c,-19,y+8,.43+r()*.24);
        }
      }else if(name==='storm'){
        for(const radius of [517,572]){
          arc(c,0,0,radius,glow+'a6',3.4,-1.49,-.86);
          arc(c,0,0,radius-4,gold+'70',1.8,-1.43,-.87);
        }
        path(c,'M0 -468L-32 -524 0 -587 32 -524Z','#173f5f','#a7c8ec',3);
        path(c,'M-22 -517L8 -554 -2 -530 14 -530 -6 -492 1 -517Z','#a5eaff');
        line(c,'#5885d5',3,19,-556,62,-641,181,-657,257,-739,351,-750);
        for(const [x,y] of [[62,-641],[181,-657],[257,-739]]){
          disk(c,x,y,11,'#395d91');arc(c,x,y,12,'#b6cfea',2);disk(c,x,y,5,'#91ddff');
        }
      }else if(name==='moon'){
        path(c,'M-50 -529Q0 -447 50 -529Q0 -491 -50 -529Z',linear(c,-48,0,48,0,'#b72637','#ffd192','#ce3e31'));
        splinter(c,0,-533,43,12,-PI/2,'#7b1522','#ff9166');
        path(c,'M13 -589Q61 -517 124 -544Q220 -580 255 -496L218 -521Q242 -470 299 -492L265 -470Q324 -472 375 -415',
          null,'#451227',9);
        path(c,'M13 -589Q61 -517 124 -544Q220 -580 255 -496L218 -521Q242 -470 299 -492L265 -470Q324 -472 375 -415',
          null,'#ac3432',3);
        for(let i=0;i<16;i++){
          c.rotate(.049);
          splinter(c,0,-554-r()*12,4+r()*39,3+r()*6,-1.3,glow+'81',gold+'a3');
        }
      }
      c.restore();
    }
    c.restore();
  }

  let plate=null,loadedName='',subdued=false;
  function makePlate(name,subtle){
    const r=sequence(21075+name.charCodeAt(1)*971);
    if(!plate)plate=surface(Math.round(W*.75),Math.round(H*.75));
    const c=plate.getContext('2d');
    c.setTransform(plate.width/W,0,0,plate.height/H,0,0);
    c.clearRect(0,0,W,H);
    c.fillStyle=colors[name][0];c.fillRect(0,0,W,H);
    c.lineCap='round';c.lineJoin='round';
    seal(c,name,r);spread(c,name,r,subtle);
    loadedName=name;subdued=subtle;
  }
  const wind=sequence(391),air=[];
  for(let i=0;i<289;i++)air.push({x:wind()*W,y:wind()*H,s:.22+wind()*.77,a:wind()*TAU});
  const batPath=new Path2D('M0 0Q-7 -9 -22 -7Q-15 -3 -13 5Q-9 -1 -5 10L0 14 5 10Q9 -1 13 5Q15 -3 22 -7Q7 -9 0 0Z');
  const windLeaf=new Path2D('M-14 1Q0 -11 16 0Q3 3 -1 6Q-4 3 -14 1Z');
  function drift(c,v,name,t,lite){
    const [,glint,glow]=colors[name];
    const density=lite?96:name==='storm'?284:192;
    const fall=name==='lava'?-37:name==='storm'?550:name==='stars'?-6:name==='wild'?17:name==='moon'?39:25;
    const gust=name==='lava'?19:name==='storm'?228:name==='stars'?6:name==='moon'?-26:name==='wild'?29:13;
    if(name==='storm'){c.lineWidth=1.35;c.strokeStyle='#bbe5ff59';c.beginPath();}
    for(let i=0;i<density;i++){
      const {x:x0,y:y0,s,a}=air[i],x=(x0+gust*(.52+s)*t+55*sin(t*.51+a)+W*40)%W;
      const y=(y0+t*fall*(.5+s)+H*40)%H;
      if(!inView(v,x,y,42))continue;
      if(name==='storm'){
        c.moveTo(x,y);c.lineTo(x+15*s,y+35*s);
        continue;
      }
      const f=.49+.38*sin(t*1.38+a);
      c.globalAlpha=f;
      if(name==='ice'){
        if(i%9===0)frost(c,x,y,6+6*s,'#cbfbff');
        else disk(c,x,y,s*3.3+.6,'#b1ecff');
      }else if(name==='lava'){
        if(i%3===0)light(c,x,y,s*14,s*21,glow,.69);
        splinter(c,x,y,s*10,1.6*s,1.94+.36*sin(t*1.2+a),i%4?glint:'#fe602e');
      }else if(name==='stars'){
        if(i%5===0){
          light(c,x,y,24*s,24*s,glow,.84);
          flare(c,x,y,s*14,glint);
        }else disk(c,x,y,s*2.3,glint);
      }else if(name==='wild'||name==='moon'){
        if(i%5===0){
          c.save();c.translate(x,y);c.rotate(a+t*(.3+s));c.scale(.45+s,s*cos(t*1.53+a));
          path(c,windLeaf,name==='wild'?(i%3?'#7ec557':'#e4b85c'):'#ed4a47',glint,1);
          c.restore();
        }else{
          if(i%4===0)light(c,x,y,17*s,16*s,glow,.91);
          disk(c,x,y,s*3.2,i%3?glint:glow);
        }
      }
    }
    if(name==='storm')c.stroke();
    c.globalAlpha=1;
  }
  function shore(c,v,name,t,lite){
    const [,high,glow]=colors[name];
    for(let i=0;i<shrines.length;i++){
      const [x,y]=shrines[i];
      if(!inView(v,x,y,340))continue;
      const a=t*.84+i*2.89,m=.52+.42*sin(a);
      c.globalAlpha=.76;
      if(name==='stars'){
        const px=x+cos(a)*109,py=y+sin(a)*47;
        light(c,px,py,72,72,glow,.88);
        disk(c,px,py,6,'#ffffc2');flare(c,px,py,20,'#fff7da');
      }else if(name==='storm'){
        const k=.5+.5*sin(t*4+i*3.5);
        light(c,x,y-109,102,102,glow,.4+.22*k);
        flare(c,x,y-101,14+7*k,'#dbf8ff',.32);
        if(!lite){
          const u=Math.floor(t*6),r=sequence(u*10001+i*163);
          c.beginPath();
          for(let j=0;j<3;j++){
            const theta=i*2.1+sin(t*.53)*PI+j*2.14;
            c.moveTo(x,y-93);
            for(let z=1;z<=9;z++)c.lineTo(
              x+z*20*cos(theta)+r()*34-17,y-95+z*18*sin(theta)+r()*38-19);
          }
          c.globalAlpha=.17+.3*k;c.strokeStyle='#376aff';c.lineWidth=6;c.stroke();
          c.globalAlpha=.3+.3*k;c.strokeStyle='#d6faff';c.lineWidth=1.8;c.stroke();
        }
      }else{
        const dy=name==='ice'?-105:name==='moon'?-37:0;
        light(c,x,y+dy,147,91,glow,m*.52);
        if(name==='ice'&&!subdued)flare(c,x-7,y-133,7+9*m,high,.18);
        if(name==='moon')light(c,x,y-39,42,13,'#ff5b34',m);
      }
    }
    if(lite)return;
    if(name==='moon'){
      const p=wrap(t/12),n=6;
      for(let i=0;i<n;i++){
        const x=p*(W+455)-216-i*35,y=H*(.34+.28*sin(t*.51+i*.15))+i*24;
        if(!inView(v,x,y,38))continue;
        c.save();c.globalAlpha=.55;c.translate(x,y);c.rotate(1.2);c.scale(.61+i*.075,.67+sin(t*7+i)*.47);
        c.fillStyle='#100c1e';c.fill(batPath);c.restore();
      }
    }
    if(name==='stars'){
      for(let i=0;i<4;i++){
        const s=wrap(t*.167+i*.282),x=(.27*i+.27*s)*W,y=(.2+.16*i+.18*s)*H;
        if(!inView(v,x,y,320))continue;
        c.globalAlpha=sin(PI*s)**4*.8;
        const trail=linear(c,x-265,y-107,x,y,'#6160f500','#74b8ff39','#fffbe8');
        line(c,trail,2.9,x-265,y-107,x,y);flare(c,x,y,11,'#ffefd6');
        light(c,x,y,39,29,'#56a2ff',.83);
      }
    }
    c.globalAlpha=1;
  }
  function terrain(c,g,v,opts){
    const name=g.biome;
    if(!Object.hasOwn(colors,name))return;
    // Keep the chapter's interactive ice pillars clearly distinct from scenery.
    const subtle=name==='ice'&&g.trial?.id==='frost'&&g.trial.index===0;
    if(loadedName!==name||subdued!==subtle)makePlate(name,subtle);
    const w=v.right-v.x,h=v.bottom-v.y,scale=plate.width/W;
    c.drawImage(plate,v.x*scale,v.y*scale,w*scale,h*scale,v.x,v.y,w,h);
    if(opts.reduced)return;
    const lite=g.enemies.length>310, t=g.time;
    shore(c,v,name,t,lite);
    drift(c,v,name,t,lite);
  }

  // Secondary spell layers use the same trajectories and lifetimes as combat.
  // They add no timers, hit checks or gameplay state.
  function poolRipples(c,s,t,thin,scalar) {
    const {x,y,r,seed}=s;
    const opacity=unit(s.life*1.75)*scalar;
    const phase=seed+t*.94;
    const outer=r*.872;
    c.save();c.translate(x,y);
    c.globalAlpha=opacity;
    const count=thin?2:4;
    for(let j=0;j<count;j++){
      const a=phase*.59+j*TAU/count,b=a+.49+.19*sin(phase+j);
      arc(c,0,0,outer,'#67e04583',6,a-.1,b+.1);
      arc(c,0,0,outer,'#e5ffae',2,a,b);
      arc(c,0,0,outer*.93,'#b9fa6a',1.45,a+.09,b-.06);
    }
    for(let j=0;j<(thin?1:3);j++){
      const q=wrap(t*.86+seed*.33+j*.41),a=seed+2.4*j;
      const px=cos(a)*r*.35,py=sin(a)*r*.35;
      c.globalAlpha=opacity*sin(PI*q);
      c.beginPath();c.ellipse(px,py,r*(.04+.37*q),r*(.028+.228*q),.08*sin(phase+j),0,TAU);
      c.lineWidth=2.4;c.strokeStyle='#c6ff8aaf';c.stroke();
      if(!thin){
        const v=5+q*7;
        const u=py-5-ease(q)*r*.29;
        light(c,px,u,v*3,v*3,'#9bfe32',.63);
        disk(c,px,u,v,'#96d317dc');
        arc(c,px,u,v,'#f2ffad',1.4);
        arc(c,px,u,v*.74,'#f5ffe9',2.5,3.5,4.92);
        if(j===0)flare(c,px-v*.7,u-v*.8,7,'#f4ffc4');
      }
    }
    c.restore();
  }
  function trail(c,b,thin,scalar) {
    const k=unit(b.t/b.duration),start=max(0,k-.45);
    if(k<=0)return;
    const dx=b.tx-b.sx,dy=b.ty-b.sy;
    const x=b.sx+dx*k,y=b.sy+dy*k-sin(k*PI)*110;
    c.save();c.globalAlpha=scalar;
    const spine=new Path2D(),u=b.sx+dx*start,w=b.sy+dy*start-110*sin(start*PI);
    spine.moveTo(u,w);
    // Mirror the sine used for the height of the physical bottle.
    for(let j=0;j<=12;j++){
      const q=start+(k-start)*j/12;
      const tx=b.sx+dx*q,ty=b.sy+dy*q-110*sin(PI*q);
      spine.lineTo(tx,ty);
      if(!thin&&j%3===1){
        const a=sin(b.sx*.43+q*33+j);
        const r=1+j*.28;
        disk(c,tx+8*a,ty+17-11*a,r,'#d8ff74');
        disk(c,tx+8*a-1,ty+16-11*a,r*.45,'#ffffff');
      }
    }
    const haze=linear(c,u,w,x,y,'#5ec41400','#77ee225b','#ceff645c');
    const core=linear(c,u,w,x,y,'#a2e23500','#adfc4cba','#f4ffae');
    path(c,spine,null,haze,thin?8:13);
    path(c,spine,null,core,3.6);
    light(c,x,y,52,52,'#affd31',.64);
    if(!thin)flare(c,x-11,y-12,10,'#eaffaa');
    c.restore();
  }
  function legionLight(c,w,v,thin){
    const x=w.x;
    if(x>v.right+320||x<v.x-128)return;
    const top=max(w.top,v.y-80),bottom=min(w.bottom,v.bottom+80);
    if(top>=bottom)return;
    const age=unit(w.t*4);
    c.save();c.translate(x,0);c.globalAlpha=age;
    c.fillStyle=linear(c,-354,0,118,0,'#e6660100','#ef8c1a12','#ffb23844','#ffd76a86','#f2a84400');
    c.fillRect(-354,top,472,bottom-top);
    const tip=linear(c,-142,0,114,0,'#d6690100','#ffb64182','#fff4a9','#ff973606');
    for(let j=0,y=w.top;j<64&&y<bottom;j++,y+=80){
      if(y<top-80)continue;
      const jitter=12*sin(w.t*8+j);
      const tx=-(j%3)*39-175;
      c.fillStyle=tip;
      c.beginPath();c.moveTo(-196,y+29);
      c.bezierCurveTo(-45,y+42,-14,y+7,71+jitter,y+26);
      c.quadraticCurveTo(84+jitter,y+31,91+jitter,y+46);
      c.quadraticCurveTo(60+jitter,y+36,28,y+52);
      c.bezierCurveTo(-23,y+75,-40,y+30,tx,y+55);c.closePath();c.fill();
      if(!thin)light(c,36+jitter,y+44,125,28,'#ffc155',.41);
    }
    c.restore();
  }
  function ground(c,g,v,opts){
    if(opts.reduced)return;
    const thin=g.enemies.length>300;
    const density=1/Math.sqrt(max(1,g.pools.length/5));
    c.save();c.lineCap='round';
    for(const s of g.pools)if(inView(v,s.x,s.y,s.r+40))poolRipples(c,s,g.time,thin||g.pools.length>9,density);
    for(const w of g.waves)legionLight(c,w,v,thin);
    for(const b of g.bottles)if(inView(v,b.x,b.y,310))trail(c,b,thin,1/Math.sqrt(max(1,g.bottles.length/3)));
    c.restore();
  }
  // A tapered, curved strip whose free end follows the blade. It is drawn
  // with deliberately unequal lips, so it reads as a curved cutting edge.
  function scythe(c,r,a,len,depth,color){
    const n=14;
    c.fillStyle=color;c.beginPath();
    for(let i=0;i<=n;i++){
      const u=i/n,ang=a+len*u,rr=r*(1-u*.043);
      c.lineTo(cos(ang)*rr,sin(ang)*rr);
    }
    for(let i=n;i>=0;i--){
      const u=i/n,ang=a+len*u,rr=r*(1-u*.043)-depth*sin(PI*Math.pow(u,.63))*(1-u*.36);
      c.lineTo(cos(ang)*rr,sin(ang)*rr);
    }
    c.closePath();c.fill();
  }
  function blade(c,f,k,thin,scaled){
    const q=ease(k),angle=f.angle+f.arc*(.5-q);
    // Keep the highlight on the gold barb of the physical tail. Additional
    // concentric blades expand with range upgrades, independently of the rig.
    const tip=min(189,f.r*1.09)*.831,reach=f.r*(.94+.063*q);
    const span=min(f.arc*q+.2,2.08)*(1-.2*k);
    const opacity=unit((1-k)*2.3);
    c.save();c.translate(f.x,f.y);c.rotate(angle);
    c.globalAlpha=scaled*opacity;
    scythe(c,reach+5,-.14,span+.22,23,'#40ffc276');
    scythe(c,reach+3,-.11,span,12,'#c2ffef');
    scythe(c,reach+2,-.18,span*.87,5,'#fffacc');
    scythe(c,reach*.88,.05,span*.85,3,'#98ffe2');
    if(!f.primary){c.restore();return;}
    c.globalAlpha=opacity;
    const a=-.154,x=tip*cos(a),y=tip*sin(a);
    if(reach>tip+18){
      scythe(c,tip+7,a,span*.83,6,'#ffe89c');
      line(c,'#cefaad94',2.5,x,y,reach*cos(a),reach*sin(a));
      flare(c,reach*cos(a),reach*sin(a),21,'#fff8ae',a+.13,1.7);
    }
    light(c,x,y,63,68,'#ffe675',.65);
    flare(c,x,y,26+6*sin(PI*k),'#fffad1',-.24,1.35);
    if(!thin)flare(c,x,y,15,'#ffffff',.51,1.2);
    for(let i=0;i<(thin?8:18);i++){
      const u=wrap(i*.618+k*.52),rot=-.06+span*u;
      const radius=reach+(9+44*wrap(i*.37))*u;
      const spark=i%3?'#ffe899':'#a2ffe6';
      c.globalAlpha=opacity*(1-u);
      splinter(c,radius*cos(rot),radius*sin(rot),5+12*wrap(i*.187),1.7+wrap(i*.33),rot-.83,spark);
    }
    c.restore();
  }
  const runes=[
    new Path2D('M-7 5L0 -10 7 5 0 1 -7 5 M0 1V10'),
    new Path2D('M-6 -8L6 0 -6 8 V-8 M6 -8V8'),
    new Path2D('M0 -10V10 M-7 -5L0 2 7 -5 M-5 7L0 1 5 7'),
    new Path2D('M-7 0L0 -10 7 0 0 10Z M0 -2V2'),
    new Path2D('M0 -11L-7 -3 6 4 0 10 M-6 5L6 -5'),
    new Path2D('M-7 -8L0 0 7 -8 M0 0V10 M-7 0L0 8 7 0')
  ];
  function glyphRing(c,f,k,thin,summon){
    const fade=1-k,radius=(f.r||122)*(1-.72*fade**4),base=summon?'#ffbf56':'#b04eea';
    const white=summon?'#fff4a0':'#f4baff',rim=summon?'#f89b3c':'#d565f0';
    const n=thin?12:18;
    c.save();c.translate(f.x,f.y);c.rotate((summon?-1:1)*k*.49);
    const a=unit(fade*1.9)*(thin?.79:1);
    c.globalAlpha=a;
    arc(c,0,0,radius*.998,base+'80',8);
    arc(c,0,0,radius*.992,white,2.15);
    arc(c,0,0,radius*.812,rim,1.6);
    if(!thin)arc(c,0,0,radius*.838,white+'8d',1.1);
    for(let i=0;i<n;i++){
      c.rotate(TAU/n);
      const every=i%3===0,u=radius*.89,shine=sin(i*3+k*6);
      const s=unit(radius/177)*1.11+.18;
      if(every){
        const y=-radius*.999;
        light(c,0,y,55,75,base,.64);
        splinter(c,0,y,19*s,6*s,-PI/2,white,rim);
        if(!thin){
          line(c,white,1.3,-10,y-5,0,y-31*s,10,y-5);
          flare(c,0,y,13*s,'#fffeef');
          c.globalAlpha=a*(.33+.17*shine);
          const u=-radius*(1.21+.1*shine);
          path(c,'M-7 '+y+' L0 '+u+' L7 '+y+' Z',base);
          c.globalAlpha=a;
        }
      }
      c.save();c.translate(0,-u);c.scale(s,s);
      if(summon)path(c,'M-6 2L0 -9 6 2 0 -1Z M-5 9L0 2 5 9 0 6Z',white);
      else {
        path(c,runes[i%6],null,'#4c1258a1',4.3);
        path(c,runes[i%6],null,white,2.1);
      }
      c.restore();
      if(!thin){
        arc(c,0,0,radius*.955,white+'a0',1.25,-PI*.5+.056,-PI*.5+TAU/n-.056);
        const p=wrap(i*.83+k*.83),b=radius*(.48+.29*p);
        c.globalAlpha=a*(1-p);
        flare(c,10,-b,5+7*p,white);
        c.globalAlpha=a;
      }
    }
    c.restore();
  }
  function acidBurst(c,f,k,thin,strength){
    const r=f.r*ease(k),opacity=unit((1-k)*1.52);
    c.save();c.translate(f.x,f.y);c.globalAlpha=opacity*strength;
    const seed=f.x*.1+f.y*.04;
    arc(c,0,0,r,'#d3ff779a',4);
    for(let i=0;i<(thin?6:13);i++){
      const a=seed+i*2.4,len=(.59+.49*wrap(i*.618))*r;
      const x=cos(a)*len,y=sin(a)*len-45*sin(PI*k);
      const size=(3+5*wrap(i*.41))*(1-.36*k);
      if(!thin)light(c,x,y,size*3,size*3,'#adf52c',.62);
      disk(c,x,y,size,'#a6e831');arc(c,x,y,size,'#f4ff8e',1.6);
      disk(c,x-size*.29,y-size*.28,size*.31,'#fffedd');
    }
    c.restore();
  }
  function detonation(c,f,k,thin,strength){
    const a=f.x*.006+f.y*.011,q=ease(k);
    const r=f.r*(.28+.72*q),alpha=unit((1-k)*1.56)*strength;
    c.save();c.translate(f.x,f.y);c.rotate(a);
    c.globalAlpha=alpha;
    light(c,0,0,r*1.49,r*1.45,'#b350ed',.52*(1-k));
    if(!thin)light(c,0,0,r*.72,r*.72,'#f4fd85',.82*(1-k));
    if(!thin)arc(c,0,0,r,'#b578ff8c',9);
    for(let i=0;i<3;i++){
      const start=i*TAU/3+q*.34;
      arc(c,0,0,r,'#fff6d7',thin?2.1:2.9,start,start+(thin?.96:1.94));
      if(!thin)arc(c,0,0,r*.85,'#c0ff49',2.2,start+.14,start+1.31);
    }
    const count=thin?6:13;
    for(let i=0;i<count;i++){
      const a=i*2.4+q*(i%2?.37:-.23),d=r*(.73+q*wrap(i*.38)*.55);
      const len=6+(1-k)*wrap(.42+i*.214)*25,w=2+wrap(i*.36)*3.7;
      splinter(c,d*cos(a),d*sin(a),len,w,a-.19,i%2?'#b9ef59':'#e86cff','#fff9cb');
    }
    if(!thin)flare(c,0,0,(1-q)*f.r*.97,'#fffada',-.11,1.6);
    c.restore();
  }
  function waveCrest(c,w,v,thin){
    if(w.x>v.right+110||w.x<v.x-201)return;
    const top=max(v.y-90,w.top),end=min(v.bottom+90,w.bottom);
    if(top>=end)return;
    c.save();c.translate(w.x,0);
    const phase=w.t*8;
    // Eighty units is the spacing of riders in renderer.missiles.
    const left=new Path2D(),right=new Path2D();
    for(let i=0,y=w.top;i<64&&y<=end+80;i++,y+=80){
      if(y<top)continue;
      const a=sin(phase+i*.93)*17,b=sin(phase+(i+1)*.93)*17,tip=96+(a+b)*.5;
      left.moveTo(61+a,y);
      left.bezierCurveTo(88+a,y+24,114+b,y+32,61+b,y+80);
      if(i%3===0){
        right.moveTo(21+a,y-37);
        right.bezierCurveTo(84+a,y-16,171+a,y+50,44+b,y+107);
        right.bezierCurveTo(146+a,y+47,91+a,y-16,21+a,y-37);
        light(c,tip,y+39,108,75,'#ff964d',.69);
        flare(c,tip,y+39,20,'#fff8c2',0,2);
      }else{
        right.moveTo(9+a,y+14);
        right.quadraticCurveTo(99+b,y+39,23+b,y+74);
        right.quadraticCurveTo(83+b,y+41,9+a,y+14);
      }
      if(thin)continue;
      for(let j=0;j<3;j++){
        const u=wrap(w.t*(1.85+j*.24)+j*.43+i*.72),x=137-u*424;
        const off=y+4+wrap(i*.72+j*.42)*77;
        c.globalAlpha=sin(u*PI)*.86;
        splinter(c,x,off,12+17*wrap(i*.41+j*.37),1.65,0,j%2?'#fff3a4':'#ffb136');
      }
      c.globalAlpha=1;
    }
    c.globalAlpha=unit(1.3-w.t*.18);
    path(c,left,null,'#f188216d',13);
    path(c,left,null,'#ffcd5e',4.2);
    path(c,left,null,'#ffffc9',1.9);
    path(c,right,'#ffc659ba','#fff8b6ba',1.3);
    c.restore();
  }
  // Elite deaths get a longer, separate lifetime than normal enemy fragments.
  const crowns=[];
  function reset(){crowns.length=0;}
  function feedback(e,g){
    if(e.type!=='eliteDown'||!g)return;
    if(crowns.length>=9)crowns.shift();
    crowns.push({x:e.x,y:e.y,time:g.time,seed:wrap(e.x*.14+e.y*.71)});
  }
  const coronet=new Path2D('M-27 -10L-9 0 0 -22 9 0 27 -10 21 10 0 14 -21 10 Z');
  function shatter(c,at,t,thin,opacity) {
    const u=unit(t/.98),fade=unit((1-u)*1.9),burst=unit(1-u*1.63);
    const q=ease(unit(u*1.82)),extent=29+123*q;
    c.save();c.translate(at.x,at.y);
    if(burst>0){
      c.globalAlpha=burst*opacity;
      light(c,0,0,204,172,'#ff9239',.8);
      const g=linear(c,0,-284,0,46,'#ffc03200','#ffd88466','#ffeb9bc2','#ffef8327');
      path(c,'M-35 -284L26 -284 10 0 -8 0Z',g);
      arc(c,0,0,extent,'#ffac36af',10);
      arc(c,0,0,extent,'#fff5a9',3.2);
      arc(c,0,0,extent*.79,'#ffce81',1.8);
      if(!thin)flare(c,0,-4,82*burst,'#fffbcb',.1,1.91);
    }
    c.globalAlpha=fade*opacity;
    for(let i=0;i<(thin?8:22);i++){
      const a=TAU*wrap(i*.618+at.seed),p=.38+.62*wrap(7.75719*i+at.seed);
      const r=218*ease(u)*p;
      const x=cos(a)*r,y=sin(a)*r*.85+u*u*107-93*4*u*(1-u)*p;
      const r0=(11+9*p)*(1-u*.72);
      if(!thin){
        c.globalAlpha=opacity*fade*.39;
        const ax=x-cos(a)*18,ay=y-sin(a)*18+9;
        line(c,'#ffc665',1.7,x,y,ax,ay);
        c.globalAlpha=opacity*fade;
      }
      splinter(c,x,y,r0,r0*.4,a+u*4,i%3?'#f8ae4b':'#ac5136','#ffedc5');
      if(i%4===0)flare(c,x,y,r0*1.1,'#fff2b5',a+u);
    }
    c.translate(0,-32-104*ease(u));c.scale(1+u*.55,1+u*.55);
    light(c,0,0,52,40,'#ff9930',.52);
    path(c,coronet,linear(c,0,-13,0,15,'#fff8ac','#ef8b42','#b64425'),'#ffefb0',2);
    splinter(c,0,3,9,4,-PI/2,'#a33237','#fff3b8');
    c.restore();
  }
  function front(c,g,v,opts){
    let n=0;
    for(const a of crowns)if(g.time>=a.time&&g.time-a.time<.98)crowns[n++]=a;
    crowns.length=n;
    if(opts.reduced)return;
    const thin=g.enemies.length>300||g.effects.length>76;
    // Limit additive detail, never the main hit effects or game events.
    let arcs=0,blasts=0,puddles=0;
    for(const f of g.effects){
      if(f.type==='blast')blasts++;
      else if(f.type==='slash')arcs++;
      else if(f.type==='splash')puddles++;
    }
    const arcPower=1/Math.sqrt(max(1,arcs));
    const acidPower=1/Math.sqrt(max(1,puddles/3));
    const impactPower=1/Math.sqrt(max(1,blasts/2.5));
    const killPower=1/Math.sqrt(max(1,n/2));
    let budget=thin?5:12;
    c.save();c.lineJoin='round';c.lineCap='round';
    for(const f of g.effects){
      if(!inView(v,f.x,f.y,(f.r||127)*1.26+24))continue;
      const k=unit(1-f.life/f.total);
      switch(f.type){
        case 'slash':blade(c,f,k,thin,arcPower);break;
        case 'splash':acidBurst(c,f,k,thin,acidPower);break;
        case 'curse':glyphRing(c,f,k,thin,false);break;
        case 'summon':glyphRing(c,f,k,thin,true);break;
        case 'blast':if(budget-- > 0)detonation(c,f,k,thin||blasts>6,impactPower);break;
      }
    }
    for(const w of g.waves)waveCrest(c,w,v,thin);
    for(const a of crowns)if(inView(v,a.x,a.y,224))shatter(c,a,g.time-a.time,thin,killPower);
    c.restore();
  }
  window.SerpentBattleFX={terrain,ground,front,reset,feedback};
})();
