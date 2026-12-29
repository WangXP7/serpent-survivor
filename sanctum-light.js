'use strict';
/* Lighting is rendered in the same world coordinates as the stone floor.
   All drawing is driven by the battle clock; independent, seeded brushes
   cannot change the simulation, consume its RNG or advance while paused. */
(() => {
  const {W,H}=Serpent;
  const {abs,min,max,sin,cos,sqrt,floor}=Math, PI=Math.PI, TAU=2*PI;
  const clamp=x=>x<0?0:x>1?1:x;
  const frac=x=>x-floor(x);
  const smooth=x=>x*x*(3-2*x);
  const visible=(v,x,y,r)=>x>=v.x-r&&x<v.right+r&&y>=v.y-r&&y<v.bottom+r;
  const lamps=[
    [170,170],[W-170,170],[170,H-170],[W-170,H-170],
    [W/2-645,H/2-325],[W/2+645,H/2-325],[W/2-645,H/2+325],[W/2+645,H/2+325]
  ];
  const chapterTint=['dawn','amethyst','azure','ember'];
  // Key light, suspended moisture and the brightest dust grains.
  const palettes={
    dawn:    ['#ffd997','#78adbd','#ffe6a4'],
    amethyst:['#ffb5ad','#a58acb','#ffbe94'],
    azure:   ['#aadeff','#70a6d0','#d7f0ff'],
    ember:   ['#ff9761','#d16961','#ffcd72'],
    ice:     ['#c1f8ff','#8abcee','#ecffff'],
    lava:    ['#ffbe72','#c4563c','#fff19d'],
    stars:   ['#c4c9ff','#8a77dc','#f5d6a1'],
    wild:    ['#f6ee99','#65a884','#ffe969'],
    storm:   ['#b1cdff','#7794c7','#c7eafa'],
    moon:    ['#ff998a','#cb5b71','#ffc085']
  };
  const baseSun=[1,1.05,1.16,1.27],baseFog=[1.11,1.18,1.32,1.44];
  function rand(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }
  function canvas(w,h){
    const a=document.createElement('canvas');a.width=w;a.height=h;return a;
  }
  function ramp(g,stops){
    for(let i=0;i<stops.length;i+=2)g.addColorStop(stops[i],stops[i+1]);
    return g;
  }
  function fill(c,d,color){
    c.fillStyle=color;c.fill(typeof d==='string'?new Path2D(d):d);
  }
  function disk(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  }
  function gradientBrush(ink,kind='glow'){
    const canvasSize=kind==='glow'?160:88;
    const a=canvas(canvasSize,canvasSize),r=canvasSize/2,c=a.getContext('2d');
    const stops=kind==='glow'?[0,'fd',.09,'da',.24,'99',.46,'49',.7,'1a',.88,'04',1,'00']:
      kind==='foot'?[0,'ff',.28,'f8',.59,'c3',.75,'68',.9,'20',1,'00']:
      [0,'64',.44,'91',.77,'38',1,'00'];
    const gradient=c.createRadialGradient(r,r,0,r,r,r);
    for(let i=0;i<stops.length;i+=2)gradient.addColorStop(stops[i],ink+stops[i+1]);
    c.fillStyle=gradient;c.fillRect(0,0,canvasSize,canvasSize);return a;
  }
  function stamp(c,brush,x,y,w,h,opacity){
    if(opacity<.002||w<=0||h<=0)return;
    c.globalAlpha=min(1,opacity);c.drawImage(brush,x-w*.5,y-h*.5,w,h);
  }
  function tilt(c,brush,x,y,w,h,angle,opacity){
    if(opacity<.002)return;
    c.save();c.translate(x,y);c.rotate(angle);
    stamp(c,brush,0,0,w,h,opacity);c.restore();
  }
  const lit=Object.create(null),airBrush=Object.create(null);
  let foot,contact,shade,mote,beamBase,mistBase,glass,silhouette,curtain;
  function glow(c,ink,x,y,w,h,a){
    let texture=lit[ink];
    if(!texture)texture=lit[ink]=gradientBrush(ink);
    stamp(c,texture,x,y,w,h,a);
  }

  // Tileable lattice turbulence, evaluated only while creating the two
  // reusable alpha masks. Each shaft consists of soft gaps, fine cracks
  // and much fainter adjacent rays, densest near the broken roof.
  const rng=rand(74059),table=new Float32Array(4096);
  for(let i=0;i<table.length;i++)table[i]=rng();
  function noise(x,y){
    const i=floor(x),j=floor(y),a=smooth(x-i),b=smooth(y-j);
    const p=(i&63)+((j&63)<<6),q=((i+1)&63)+((j&63)<<6);
    const low=table[p]*(1-a)+table[q]*a,high=table[(p+64)&4095]*(1-a)+table[(q+64)&4095]*a;
    return low*(1-b)+high*b;
  }
  function mask(w,h,shaft){
    const a=canvas(w,h),c=a.getContext('2d',{willReadFrequently:true}),image=c.createImageData(w,h);
    const d=image.data;
    const vSteps=1/(h-1),uSteps=1/(w-1);
    for(let j=0,o=0;j<h;j++){
      const v=j*vSteps;
      for(let i=0;i<w;i++,o+=4){
        const u=i*uSteps;
        const puff=noise(u*5+13,v*5+21)*.56+noise(u*11,v*9)*.28+noise(u*24,v*21)*.11+noise(u*57,v*49)*.05;
        let alpha;
        if(shaft){
          const s=(u-.5)/(.55+v*.47)+.5;
          const core=smooth(clamp(1-abs(s-.5)*2.18));
          const veins=noise(s*11,3.3)*.46+noise(s*46,11.9)*.31+noise(s*127,15.55)*.23;
          const line=pow6(noise(s*29,33.75))*.39+pow6(noise(s*71,31.91))*.22;
          const density=clamp((veins-.25)*1.64+line);
          const fall=smooth(clamp(v*6))*smooth(1-v);
          alpha=core*fall*(.14+1.47*density)*(.61+.76*puff);
        }else{
          const x=(u-.5)*2,y=(v-.5)*2;
          const envelope=smooth(clamp(1-x*x-y*y));
          alpha=envelope*clamp((puff-.265)*2.4);
        }
        d[o]=d[o+1]=d[o+2]=255;d[o+3]=255*clamp(alpha);
      }
    }
    c.putImageData(image,0,0);return a;
  }
  function pow6(x){const a=x*x*x;return a*a;}
  function tint(brush,color){
    const canvasKey=(brush===beamBase?'b':'m')+color;
    if(airBrush[canvasKey])return airBrush[canvasKey];
    const a=canvas(brush.width,brush.height),c=a.getContext('2d');
    c.drawImage(brush,0,0);c.globalCompositeOperation='source-in';
    c.fillStyle=color;c.fillRect(0,0,a.width,a.height);
    return airBrush[canvasKey]=a;
  }
  function shapeShadow(kind){
    // A painted silhouette is sheared along the ray from the nearest
    // lights. Feet stay pinned to the floor as that direction changes.
    const a=canvas(172,169),c=a.getContext('2d');
    const g=ramp(c.createLinearGradient(0,7,0,166),[0,'#01040aff',.44,'#010710e4',.81,'#050a15bc',1,'#05102278']);
    c.lineCap='round';c.lineJoin='round';
    c.translate(86,0);
    const body=kind===0?
      'M-19 0Q-47 2 -43 18Q-40 33 -7 27Q-48 36 -48 14Q-62 16 -51 36Q-30 57 -3 39L-16 71Q-57 84 -39 109L-55 123Q-52 134 -19 120L-32 148 -11 139 12 161 12 150 36 158 19 135 51 140 24 110Q41 94 52 113Q77 102 73 88Q43 106 28 81L19 48Q46 34 51 16Q25 37 8 12Z':
      'M-10 2Q-24 14 -24 50L-44 74Q-60 95 -47 127L-35 133 -22 141Q-7 156 7 152L27 136Q54 128 51 96L37 70 22 47Q24 10 7 2Z';
    fill(c,body,g);
    if(kind===0){
      fill(c,'M-49 40L-72 86 -56 77 -33 111 -27 100 -53 70Z M-16 93Q-51 79 -56 63L-51 93 -18 115Z',g);
    }else{
      for(let j=0;j<2;j++){
        c.save();c.scale(j?1:-1,1);
        fill(c,'M12 49L46 25 65 5 59 7 44 18 9 33Z M10 62L55 45 67 31 57 36 5 49Z M15 72L56 59 65 52 56 54 13 61Z',g);
        fill(c,'M27 86Q65 100 69 133Q79 116 60 97Q77 92 72 70Q66 94 43 84Q71 80 68 63Q54 76 32 71Z',g);
        if(kind===2)fill(c,'M0 130L9 167 22 137 46 155 42 119 60 125 46 94Z',g);
        c.restore();
      }
    }
    // A small penumbra on the wall and cap profiles softens the cast
    // silhouette without any per-frame filter or readback.
    const b=canvas(172,169),v=b.getContext('2d');
    v.globalAlpha=.23;
    for(const [x,y] of [[-3,0],[3,0],[0,4],[0,-4]])v.drawImage(a,x,y);
    v.globalAlpha=.61;v.drawImage(a,0,0);return b;
  }
  function glintBrush(){
    const a=canvas(104,104),c=a.getContext('2d');c.translate(52,52);
    const g=ramp(c.createRadialGradient(0,0,0,0,0,52),
      [0,'#fffefcff',.075,'#fff3d79c',.28,'#ffec9f46',.7,'#ffc37314',1,'#ffcc8e00']);
    disk(c,0,0,52,g);
    fill(c,'M0 -34Q1 -3 5 -2L41 0 5 2Q1 3 0 34Q-1 3 -5 2L-41 0 -5 -2Q-1 -3 0 -34Z','#fffde4df');
    disk(c,0,0,3,'#fffffa');
    return a;
  }
  function rainBrush(){
    const a=canvas(104,46),c=a.getContext('2d');
    for(let i=0;i<3;i++){
      c.beginPath();c.ellipse(52,23,50-i*14,19-i*6,0,i%2?.1:1.5,i%2?5.45:7.09);
      c.lineWidth=2.1-i*.25;c.strokeStyle=['#c1ddff61','#c1ddff9a','#effaffdb'][i];c.stroke();
    }
    return a;
  }
  function boot(){
    if(foot)return;
    foot=gradientBrush('#01070e','foot');
    contact=canvas(80,27);
    const soft=contact.getContext('2d');soft.globalAlpha=.65;soft.drawImage(foot,0,0,80,27);
    shade=gradientBrush('#020a14');
    mote=gradientBrush('#fff1ae');
    beamBase=mask(272,112,true);
    mistBase=mask(196,133,false);
    glass=glintBrush();curtain=rainBrush();
    silhouette=[shapeShadow(0),shapeShadow(1),shapeShadow(2)];
  }

  const points=Array.from({length:24},()=>({x:0,y:0,power:0,inv:0}));
  const puffs=Array.from({length:95},()=>({x:rng()*W,y:rng()*H,s:rng(),a:rng()*TAU}));
  const state={quality:1,time:0,phase:0,tone:'dawn',fog:.82,sun:1,ox:-.73,oy:.7,
    reduced:false,count:0,crowded:false,limit:15,g:null,real:0,sky:null,previous:null,fade:1};
  const spellInk={
    arc:'#64bbff',thunder:'#76beff',nick:'#ffbc64',impact:'#ff6929',crack:'#77e5fc',
    shatter:'#8de8ff',feather:'#77efb7',collapse:'#b784ff',bloom:'#fd7090',
    heart:'#fd536d',counter:'#ffda72',ray:'#ffbc5b',unseal:'#9d87ff'
  };
  const stoneFlares=[
    [1092,449,1.06],[2324,552,.98],[650,1332,.89],[2101,1370,.74],
    [1730,514,.85],[2839,303,.61],[2938,1771,.86],[327,1647,.81],[142,358,.94]
  ];
  function reset(g){
    boot();
    state.g=g;state.count=0;
    const ink=palettes[g?.biome]||palettes.dawn;
    tint(beamBase,ink[0]);tint(mistBase,ink[1]);
  }
  function prepare(g,opts){
    if(!foot||state.g!==g)reset(g);
    const st=state;
    const phase=min(3,max(0,g.phase||0)),prev=max(0,phase-1);
    const t=g.time;
    const mix=phase?smooth(clamp((t-[0,180,360,540][phase])/6)):1;
    const dense=g.enemies.length>334;
    st.quality=opts.quality==='lite'?0:opts.quality==='ultra'?2:1;
    st.crowded=dense;
    st.count=0;st.limit=st.quality===0?0:dense?11:st.quality===1?15:24;
    st.time=opts.reduced?0:t;st.real=t;st.reduced=!!opts.reduced;
    st.phase=phase;
    st.tone=Object.hasOwn(palettes,g.biome)?g.biome:chapterTint[phase];
    st.sky=palettes[st.tone];
    st.previous=palettes[g.biome]||palettes[chapterTint[prev]];
    st.fade=mix;
    st.sun=baseSun[prev]+(baseSun[phase]-baseSun[prev])*mix;
    st.fog=baseFog[prev]+(baseFog[phase]-baseFog[prev])*mix;
    const a=2.17-.072*(phase?prev+mix:0)+.052*sin(st.time*.063);
    st.ox=cos(a);st.oy=sin(a);
  }
  function emitter(x,y,r,power){
    if(state.count>=state.limit||power<.05)return;
    const p=points[state.count++];
    p.x=x;p.y=y;p.inv=1/(r*r);p.power=power;
  }
  function shadows(c,g,v,batch){
    // A soft contact patch remains at every foot, including in lite mode.
    // The weighted direction of torch and spell light controls projection
    // length and opacity. Position and orientation derive from the same ray.
    const {ox,oy,count,quality,crowded}=state;
    let projected=quality===2?196:quality===1?112:0;
    const flat=crowded||quality===0;
    const skyX=ox*.65,skyY=oy*.65;
    function cast(x,y,kind,s,opacity){
      let dx=skyX,dy=skyY,weight=0;
      for(let j=0;j<count;j++){
        const p=points[j],a=x-p.x,b=y-p.y;
        const d2=a*a+b*b,k=d2*p.inv;
        if(k>=1)continue;
        const influence=(1-k)*(1-k)*p.power;
        const iw=influence/sqrt(d2+4100);
        dx+=a*iw;dy+=b*iw;weight+=influence;
      }
      const len=sqrt(dx*dx+dy*dy+.003),power=clamp(len*.85);
      const spread=(.45+.55*power)*s;
      const rx=dx/len,ry=dy/len;
      // Project the vertical profile along the ray. Its cross section is
      // perpendicular so a horizontal shadow can never collapse into a line.
      const h=kind===0?148:kind===2?158:98;
      const width=kind===0?.97:kind===2?1.17:.66;
      const height=h*spread/169;
      c.save();c.translate(x,y);
      c.transform(width*ry*s,-width*rx*.76*s,rx*height*1.16,ry*height*.91,0,0);
      c.globalAlpha=opacity*(.47+min(.24,weight*.12)+power*.11);
      c.drawImage(silhouette[kind],-86,-1);
      c.restore();
    }
    const px=g.p.x,py=g.p.y+45;
    // Torch bases stand a little above the stone; their own fire does not
    // project the base shadow inwards.
    for(let i=0;i<lamps.length;i++){
      const [x,y]=lamps[i];if(!visible(v,x,y,146))continue;
      stamp(c,foot,x+ox*8,y+54,102,36,.26);
      if(quality)tilt(c,shade,x+ox*74,y+50+oy*41,210,103,-.82,.69);
    }
    const drawnFeet=flat&&batch?.feet();
    c.globalAlpha=.8;
    for(const e of g.enemies){
      const elite=e.type==='elite';
      if(drawnFeet&&!elite)continue;
      const s=elite?1.77:1;
      const x=e.x,y=e.y+24*s;
      if(!visible(v,x,y,elite?154:96)||e.hp<=0)continue;
      // Only the near field and elites receive the expensive silhouette
      // when the arena is saturated. Fade out toward the edge of the pool.
      if(quality&&elite)cast(x,y,2,1,.84);
      else if(quality&&!flat){
        const dx=x-px,dy=y-py,limit=quality===2?1278:888;
        const a=clamp((limit*limit-dx*dx-dy*dy)/(limit*limit*.47));
        if(a>.015&&projected>0){cast(x,y,1,1,.92*a*clamp(projected/20));projected--;}
      }
      if(flat&&!elite){
        if(c.globalAlpha!==1)c.globalAlpha=1;
        c.drawImage(contact,x-53,y-17,106,36);
      }else{
        const footWidth=(e.type==='ranged'?110:106)*s;
        c.globalAlpha=flat?.64:.72;
        c.drawImage(foot,x-footWidth*.5,y-17*s,footWidth,36*s);
      }
    }
    if(quality)cast(px,py,0,1,1);
    stamp(c,shade,px+ox*21,py+oy*16,249,103,.71);
    stamp(c,foot,px,py+4,159,63,.93);
    stamp(c,foot,px,py-7,119,38,.65);
    if(g.spells)for(const a of g.spells.actors){
      if(a.id!=='archers')continue;
      for(const guard of a.guards)if(visible(v,guard.x,guard.y,76))stamp(c,foot,guard.x,guard.y+22,96,32,.64);
    }
    c.globalAlpha=1;
  }
  function torchLight(c,v){
    const {time:t,quality,reduced}=state;
    for(let i=0;i<lamps.length;i++){
      const [x,y]=lamps[i];
      if(!visible(v,x,y,406))continue;
      const a=t*5.9+i*2.77,f=reduced?0:.52*sin(a)+.31*sin(2.13*a)+.14*sin(5.79*a);
      const glowY=y+13;
      const k=1+f*.07;
      glow(c,'#ff7822',x-5,glowY,750*k,551*k,.38+.056*f);
      if(quality){
        glow(c,'#ffaf41',x-10,glowY-15,348*k,245*k,.57+.07*f);
        glow(c,'#f7962c',x-2,y+68,185*k,78*k,.38+.07*f);
        if(quality===2)glow(c,'#ff7134',x+23,y+99,59,158,.14+.025*f);
      }
      emitter(x+f*5,y-33,506,2.43+f*.2);
    }
  }
  function spellLights(c,g,v){
    const {quality,crowded,reduced}=state;
    if(!quality)return;
    const sparse=crowded||quality===1,quiet=reduced?.47:1;
    let budget=crowded?10:sparse?15:28;
    // Vary the glow as a wave of riders actually passes the stones.
    for(const w of g.waves){
      if(w.x>v.right+274||w.x<v.x-172)continue;
      glow(c,'#ffb138',w.x+21,(w.top+w.bottom)*.5,418,(w.bottom-w.top)*2.04,.41*quiet);
      if(!reduced)emitter(w.x+46,g.p.y,483,2.04);
    }
    for(const f of g.effects){
      if(budget<1)break;
      const fade=clamp(f.life/f.total),k=1-fade;
      const r=f.r||128;
      if(!visible(v,f.x,f.y,r*1.6+123))continue;
      switch(f.type){
        case 'slash':{
          if(!f.primary)continue;
          const a=f.angle+f.arc*(fade*fade-.5);
          const x=f.x+cos(a)*r*.81,y=f.y+sin(a)*r*.81;
          glow(c,'#36f4c5',f.x,f.y,r*2.7,r*2.34,fade*.29*quiet);
          if(!reduced){
            glow(c,'#b0ffd1',x,y,194,162,.4*fade);
            emitter(x,y,279,2.71*fade);
          }
          break;
        }
        case 'curse':
        case 'summon':{
          const d=min(1368,(.62+2.36*(1-fade**3))*r),purple=f.type==='curse';
          const color=purple?'#b344ff':'#ffad12';
          glow(c,color,f.x,f.y,d,d*.91,fade*.64*quiet);
          if(!reduced)emitter(f.x,f.y,d*.65,1.88*fade);
          break;
        }
        case 'blast':
        case 'splash':{
          const color=f.type==='blast'?'#ed7fff':'#a0f32b';
          const d=min(675,r*(1.44+2.1*k)+61);
          glow(c,color,f.x,f.y,d,d*.9,.45*fade*quiet);
          if(!reduced)emitter(f.x,f.y,d*.55,1.18*fade);
          break;
        }
        case 'sonic':{
          if(reduced)continue;
          const d=f.length||650;
          const brush=lit['#cf53fd']||(lit['#cf53fd']=gradientBrush('#cf53fd'));
          tilt(c,brush,f.x+d*.5*f.dx,f.y+d*.5*f.dy,d*1.62,216,Math.atan2(f.dy,f.dx),.19*fade);
          break;
        }
        default:continue;
      }
      budget--;
    }
    if(g.spells){
      for(const fx of g.spells.fx){
        if(budget<1)break;
        const ink=spellInk[fx.type];if(!ink)continue;
        const fade=clamp(1-fx.age/fx.life)*quiet;
        const wide=fx.type==='ray'||fx.type==='arc';
        if(wide){
          const dx=fx.end?fx.end.x-fx.x:cos(fx.theta)*fx.length;
          const dy=fx.end?fx.end.y-fx.y:sin(fx.theta)*fx.length;
          const len=sqrt(dx*dx+dy*dy),brush=lit[ink]||(lit[ink]=gradientBrush(ink));
          tilt(c,brush,fx.x+dx*.5,fx.y+dy*.5,len*1.54,fx.type==='arc'?139:239,Math.atan2(dy,dx),.57*fade);
        }else{
          const r=min(748,(fx.r||54)*2.72+90);
          if(!visible(v,fx.x,fx.y,r*.6))continue;
          glow(c,ink,fx.x,fx.y,r,r*.87,.46*fade);
          if(!reduced&&r>=244)emitter(fx.x,fx.y,r*.82,fade*2.6);
        }
        budget--;
      }
      for(const a of g.spells.actors){
        if(budget<1)break;
        const fade=quiet*clamp((a.life-a.age)*3);
        const affect=(p,ink,r,power)=>{
          if(budget<=0||!visible(v,p.x,p.y,r*.57))return;
          glow(c,ink,p.x,p.y,r,r*.84,power*fade);
          if(!reduced&&power>.34)emitter(p.x,p.y,r*.7,1.81*fade);
          budget--;
        };
        switch(a.id){
          case 'orbit':for(const b of a.blades)affect(b,'#ffca65',163,.38);break;
          case 'meteor':if(a.age<a.delay)affect(a,'#fa5f19',a.r*3.1,.19+.59*a.age/a.delay);break;
          case 'frost':for(const s of a.shots)affect(s,'#8bebff',119,.32);break;
          case 'gravity':affect(a,'#944fff',a.r*3,.34);break;
          case 'lotus':for(const b of a.traps)affect(b,'#ff598e',160,.27);break;
          case 'archers':for(const b of a.guards)affect(b,'#6edd98',155,.24);break;
          case 'gale':affect(a,a.poisoned?'#86e242':'#22d9ae',a.r*2.61,.29);break;
          case 'siphon':affect(g.p,'#e64465',222,.3);break;
          case 'ward':affect(g.p,'#ffd173',300,.37);break;
          case 'stasis':affect(a,'#6f71ff',a.r*2.57,.39);break;
        }
      }
    }
    const density=1/sqrt(max(1,g.pools.length/4));
    for(const pool of g.pools){
      if(budget--<1)break;
      const r=pool.r*3.2;
      if(!visible(v,pool.x,pool.y,r*.57))continue;
      glow(c,'#95ef3c',pool.x,pool.y,r,r,.29*density*quiet*clamp(pool.life*2));
    }
    if(!sparse)for(const b of g.bottles){
      if(visible(v,b.x,b.y,92))glow(c,'#95ef3c',b.x,b.y,156,113,.22*quiet);
    }
  }

  function roof(c,v){
    const st=state,{time:t,sky,quality,sun,fog,fade,previous}=st;
    // Cool pockets behind distant columns. Their ellipses stay world-locked,
    // including as the camera stops following at a map edge.
    const perimeter=quality===2?9:quality===1?6:3;
    for(let i=0;i<perimeter;i++){
      const [x,y,s]=stoneFlares[i];
      if(!visible(v,x,y,700))continue;
      const a=t*.105+i,dx=st.reduced?0:sin(a)*39,dy=st.reduced?0:cos(a)*16;
      tilt(c,shade,x+168,y-36,553*s,1431*s,.57,.74);
      if(!quality)continue;
      if(i!==4)tilt(c,shade,x-264,y+138,498*s,1123*s,.47,.71);
      const theta=.48+.095*sin(a*.31);
      const k=i===4?.151:i<4?.27:.159;
      const xa=x+dx,ya=y+dy;
      const air=1+.11*sin(a*1.5);
      if(fade<1)tilt(c,tint(beamBase,previous[0]),xa,ya,507*s,1523*s,theta,k*sun*air*(1-fade));
      tilt(c,tint(beamBase,sky[0]),xa,ya,507*s,1523*s,theta,k*sun*air*fade);
      tilt(c,lit[sky[0]]||(lit[sky[0]]=gradientBrush(sky[0])),xa-56,ya+163,319*s,796*s,theta,.16*sun*air);
      if(quality===2&&i<4){
        tilt(c,tint(beamBase,sky[0]),xa-87,ya+48,136*s,1783*s,theta,.172*sun*air);
      }
    }
    // Feathered reflected light in the sunken nave, surrounded by
    // darker diagonal buttresses. The arena itself always shows through.
    if(quality){
      const skywell=W*.5+169,altar=H*.5-65;
      if(visible(v,skywell,altar,811)){
        const a=.53+.047*sin(t*.157);
        const ix=skywell+sin(t*.18)*53,iy=altar-190+cos(t*.11)*29;
        tilt(c,shade,ix+260,iy+41,467,1729,a,.63);
        tilt(c,shade,ix-204,iy+63,384,1700,a,.51);
        const mist=tint(mistBase,sky[1]),ray=tint(beamBase,sky[0]);
        tilt(c,mist,ix+138,iy+84,380,1409,a,.153*fog);
        tilt(c,ray,ix,iy,484,1950,a,.161*sun);
        if(quality===2)tilt(c,ray,ix+74,iy,166,1832,a,.236*sun);
        glow(c,sky[0],ix-104,iy+317,568,344,.127);
        glow(c,sky[1],ix+357,iy+208,589,306,.123*fog);
      }
    }
    const pockets=[
      [424,245,1443,768,.73],[W-342,H-269,1128,711,.65],
      [W-314,447,1302,801,.61],[530,H-244,1217,627,.74]
    ];
    for(const [x,y,w,h,k] of pockets){
      if(!visible(v,x,y,w*.68))continue;
      stamp(c,shade,x,y,w,h,k);
      if(quality){
        const dx=sin(t*.12+x)*94,dy=cos(t*.14+y)*31;
        const o=(.205+.052*sin(t*.45+x))*fog;
        if(fade<1)stamp(c,tint(mistBase,previous[1]),x+dx,y+dy,w,h,o*(1-fade));
        stamp(c,tint(mistBase,sky[1]),x+dx,y+dy,w,h,o*fade);
      }
    }
  }
  function edgeFog(c,v){
    // The inner section of the arena remains clear. Mist moves more slowly
    // than floating embers and only crosses the outer lanes.
    const {time:t,sky,quality,fog,crowded}=state;
    if(!quality)return;
    const mask=tint(mistBase,sky[1]),n=crowded?3:quality===1?4:8;
    for(let i=0;i<n;i++){
      const f=i*.414,tau=t*.076+i;
      const x=(i%2?W-351:333)+(i%4>1?294:104)*sin(tau),
        y=((i+1)%4>=2?H-315:341)+168*cos(tau*.64);
      if(!visible(v,x,y,581))continue;
      const width=972+144*sin(tau),height=399+115*cos(tau*1.28);
      tilt(c,mask,x,y,width,height,.31*sin(f),(.147+.034*sin(tau*1.71))*fog);
    }
    if(!crowded&&quality===2){
      const k=t*.079;
      const x=W*.5+761*sin(k),y=H*.5+703*cos(k*.64);
      if(visible(v,x,y,695))tilt(c,mask,x,y,1272,391,sin(k)*.31,.046);
    }
  }
  function airborne(c,g,v){
    const {quality,time:t,crowded,sky,tone,phase}=state;
    const near=quality===2&&!crowded;
    const count=near?89:crowded?24:quality?41:0;
    const storm=tone==='storm',snow=tone==='ice',stars=tone==='stars',forest=tone==='wild';
    const rising=!storm&&!snow;
    const drift=storm?176:snow?17:forest?4:-19;
    const speed=storm?422:snow?39:forest?15:stars?9:tone==='lava'?69:35+phase*7;
    const px=g.p.x,py=g.p.y;
    for(let i=0;i<count;i++){
      const z=puffs[i],s=z.s*.8+.29,theta=t*.79+z.a;
      const x=(z.x+t*drift*s+sin(theta)*31+W*15)%W;
      const y=(z.y+(rising?-1:1)*t*speed*s+H*44)%H;
      if(!storm&&(!visible(v,x,y,54)||abs(px-x)<93&&abs(py-y)<96))continue;
      const k=.56+.41*sin(theta+z.a);
      const d=1.92+5.1*s;
      if(storm){
        const f=frac(t*1.16+z.a);
        const rainX=z.x+27*sin(z.a+floor(t*1.16+z.a)*.33);
        if(visible(v,rainX,z.y,66)&&(abs(px-rainX)>83||abs(py-z.y)>80)){
          stamp(c,curtain,rainX,z.y,67*s*f+12,23*s*f+5,(1-f)*.83);
        }
        if(near&&i%3===0&&visible(v,x,y,52)&&(abs(px-x)>83||abs(py-y)>95)){
          const drop=lit[sky[2]]||(lit[sky[2]]=gradientBrush(sky[2]));
          tilt(c,drop,x,y,4,93*s,-.39,k*.79);
        }
      }else if(forest){
        glow(c,sky[2],x,y,d*6,d*6,k*.86);
        stamp(c,mote,x,y,d*1.64,d*1.64,k);
      }else if(snow||stars){
        glow(c,sky[2],x,y,d*2.6,d*2.6,.82*k);
        if(i%6===0)stamp(c,glass,x,y,d*5,d*5,k*.78);
      }else{
        const warm=tone==='moon'||tone==='lava'||tone==='ember';
        if(i%4===0||warm)glow(c,warm?'#ff6c2d':'#ffa335',x,y,d*5,d*5,.46*k);
        tilt(c,mote,x,y,d*.86,d*(warm?2.63:1.8),-.64*sin(theta),k);
      }
    }
    if(!near||storm)return;
    for(let i=0;i<5;i++){
      const [x,y,s]=stoneFlares[i];
      if(!visible(v,x,y,420))continue;
      for(let j=0;j<7;j++){
        const z=puffs[i*7+j],u=frac(z.a+t*(.07+z.s*.09));
        const xx=x+s*(164-326*u+184*z.s)+19*sin(t+z.a);
        const yy=y+s*(-181+431*u+47*cos(t*.65+z.a));
        if(!visible(v,xx,yy,36)||abs(xx-px)<113&&abs(yy-py)<98)continue;
        const d=6+z.s*8;
        stamp(c,mote,xx,yy,d,d,clamp(sin(PI*u)*.91));
        if(j%4===0)stamp(c,glass,xx,yy,d*2,d*2,clamp(sin(PI*u)*.86));
      }
    }
  }
  function foregroundTorches(c,v){
    const {quality,time:t,crowded}=state;
    if(!quality)return;
    for(let i=0;i<lamps.length;i++){
      const [x,y]=lamps[i];
      if(!visible(v,x,y,193))continue;
      const u=t*5.2+i*1.47,f=.38*sin(u)+.27*sin(u*1.73)+.24*sin(u*2.42);
      glow(c,'#ff8e31',x+8*f,y-64,244+19*f,205+16*f,.215+f*.044);
      if(quality===2&&!crowded){
        stamp(c,glass,x+19,y-47,111+9*f,39,.33+.096*f);
        if(!state.reduced)for(let j=0;j<4;j++){
          const k=frac(t*.57+i*.12+j*.24),x0=x+21*sin(t*1.74+i+j)*k-22*k;
          glow(c,'#ffbf65',x0,y-86-k*112,6,14,.92*(1-k));
        }
      }
    }
  }
  function ground(c,g,v,opts={},batch){
    prepare(g,opts);
    c.save();
    roof(c,v);
    c.globalCompositeOperation='lighter';
    torchLight(c,v);spellLights(c,g,v);
    c.globalCompositeOperation='source-over';
    shadows(c,g,v,batch);
    c.restore();
  }
  function front(c,g,v,opts={}){
    if(!state.g||state.g!==g||state.real!==g.time||state.reduced!==!!opts.reduced)prepare(g,opts);
    if(!state.quality)return;
    c.save();edgeFog(c,v);
    c.globalCompositeOperation='lighter';
    foregroundTorches(c,v);
    if(!state.reduced)airborne(c,g,v);
    c.restore();
  }
  window.SerpentLight={ground,front,reset,contactBrush(){boot();return contact;}};
})();
