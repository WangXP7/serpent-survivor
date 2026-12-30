'use strict';
// Draw a layered skeletal atlas offline. The renderer never creates a full
// character rig for every enemy in a horde. Joint positions are in cell space.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp'),{createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
const root=path.resolve(__dirname,'..'),original=path.join(__dirname,'originals'),out=process.argv[2]?path.resolve(process.argv[2]):path.join(root,'assets/paint');
const TAU=Math.PI*2,{sin,cos}=Math,frames=12;
let c,hero,enemy;
const move=(x,y,a=0,f=1)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(f,1)};
const end=()=>c.restore();
function img(image,x,y,w,h,a=0,ux=.5,uy=.5){
 move(x,y,a);c.drawImage(image,-ux*w,-uy*h,w,h);end();
}
function pathFill(d,fill,stroke,width=1){
 const shape=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(shape)}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(shape)}
}
function dot(x,y,w,h,fill,stroke=null,sw=1,angle=0){
 c.beginPath();c.ellipse(x,y,w,h,angle,0,TAU);if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke()}
}
function line(d,tone,r){pathFill(d,null,tone,r)}
function grad(x1,y1,x2,y2,...colors){const a=c.createLinearGradient(x1,y1,x2,y2);colors.forEach((s,i)=>a.addColorStop(i/(colors.length-1),s));return a}
function halo(x,y,r,color){const a=c.createRadialGradient(x,y,1,x,y,r);a.addColorStop(0,color);a.addColorStop(1,color.slice(0,7)+'00');dot(x,y,r,r,a)}
async function parts(name){
 const all=[];
 for(let n=0;n<6;n++){
  const buf=await sharp(path.join(original,name+'.png')).extract({left:n%3*512,top:Math.floor(n/3)*512,width:512,height:512}).png().toBuffer();
  all.push(await loadImage(buf))
 }
 return all;
}
function scarf(t,s){
 move(14,-28,Math.sin(t+.65)*.08+s*.13);
 const flag=new Path2D();
 const tip=[];
 for(let i=0;i<=30;i++){
  const u=i/30,w=(1-u)*13+3.5,edge=sin(7*u-t)*10*u,xx=115*u,yy=12-23*u+edge-4*u*u;
  if(!i)flag.moveTo(xx,yy-w);else flag.lineTo(xx,yy-w*.71);
  tip.unshift([xx,yy+w]);
 }
 flag.lineTo(99,tip[3][1]-6);
 for(const p of tip)flag.lineTo(...p);flag.closePath();
 c.fillStyle=grad(6,-2,105,-5,'#440e0e','#aa2510','#ef4724','#740b13','#ac2f1d');c.fill(flag);
 c.lineWidth=1.8;c.strokeStyle='#361a1a';c.stroke(flag);
 c.save();c.clip(flag);
 for(let row=0;row<5;row++){
  c.beginPath();
  for(let i=0;i<=30;i++){const u=i/30,w=(1-u)*13+3.5,x=u*115,y=12-23*u+sin(7*u-t)*10*u-4*u*u-w*.65+w*row*.41;
   if(i)c.lineTo(x,y);else c.moveTo(x,y);}
  c.lineWidth=row===0||row===4?1.45:3.2;c.strokeStyle=['#ffb158','#ff5639a1','#450c1a4a','#ff68373c','#d28a41'][row];c.stroke();
 }
 c.restore();end();
}
function heroFrame(i,swing){
 const t=i/frames*TAU,f=i/(frames-1),slash=swing?sin(Math.PI*f):0;
 const action=swing?sin(Math.PI*f*2)*slash:0,bob=sin(t)*3.1,walk=cos(t);
 const [head,chest,tail,arm,knife,pauldron]=hero;
 move(0,0);
 // Three coincident joints maintain overlap at every phase of the strike.
 img(tail,5+walk*8,68,202,135,walk*.051-action*.097);
 move(-3+walk*2.25-8*slash,-2+bob,walk*.025-action*.11);
 scarf(t,action);
 // Far arm carries the blade. The hand is a child of the elbow.
 move(-32,-18,(swing?-.84*action-.26*slash:.1*walk));
 img(arm,-8,2,70,79,0,.79,.21);
 move(-45,43,(swing?(-.45+1.97*f)*slash:-.09*sin(t+.7))-1.16);
 img(knife,0,0,91,95,0,.16,.82);end();
 img(arm,-8,2,70,79,0,.79,.21);
 // Highlight the clenched grip while the blade passes in front.
 halo(-46,43,8,'#f9b25557');
 end();
 img(chest,0,5,133,112,-.02);
 // Right arm falls in a natural defensive pose next to the chest.
 move(47,-12,-.62+action*.41+walk*.075);
 img(arm,0,2,66,79,0,.79,.21);end();
 img(pauldron,46,-24,84,77,-.035-action*.11);
 // Head stays clear of the shoulders even at maximum follow-through.
 move(-13,-58-.55*bob+.7*slash,walk*.031+action*.12);
 img(head,-2,0,143,121);
 halo(-29,-9,12,'#ffa6145c');
 end();end();end();
}
function leg(x,y,elX,elY,tx,ty,base,lit,gold,tip){
 const plate=(a,b,u,v,r,s,metal)=>{
  const len=Math.hypot(u-a,v-b);
  move(a,b,Math.atan2(v-b,u-a));
  const colour=grad(0,-r,0,r,lit,base,metal?gold:base,'#07141c',lit);
  pathFill('M-4 0L2 '+(-r)+' L'+(len*.74)+' '+(-s)+' L'+len+' 0L'+(len*.78)+' '+s+' L0 '+r+'Z',colour,'#030910',2);
  pathFill('M-1 '+(-r*.5)+'L'+(len*.52)+' '+(-s*.85)+'L'+(len-4)+' -1L'+(len*.47)+' 1Z',lit);
  if(metal){
   for(let j=0;j<3;j++)line('M'+(5+j*4)+' '+(-r*.75)+'l3 '+(r*1.5),j===0?lit:gold,.9);
  }else pathFill('M'+(len*.66)+' 0L'+(len+2)+' -1L'+(len+5)+' 3L'+(len*.77)+' 2Z',tip);
  end();
 };
 plate(x,y,elX,elY,10.25,8,true);plate(elX,elY,tx,ty,7.4,3.2,false);
 dot(elX,elY,7,6,grad(elX-6,elY-2,elX+6,elY+5,lit,base,'#112434'),'#060b11',1.4);
 dot(elX-1,elY-1,3.9,2.5,gold);dot(elX-.5,elY-1.8,1.75,1.35,tip);
}
function tentacle(arm,t,pal,front){
 const {base,lit,gold,tip,armCol}=pal;
 const x=32-arm*5,y=12+arm*10;
 const ex=112-arm*12,ey=-27+arm*35;
 const coords=[];
 const phi=t+arm*1.46;
 for(let j=0;j<=35;j++){
  const u=j/35,roll=u*u,arc=sin(u*Math.PI);
  const xx=x+(ex-x)*u+arc*(12+5*cos(phi))+roll*sin(u*6+phi)*6;
  const yy=y+(ey-y)*u+arc*(21+arm*3+sin(phi)*8)+roll*cos(phi+u*6)*8;
  const w=(8.2-arm*.6)*(1-u*.73);
  coords.push([xx,yy,w]);
 }
 function bez(color,k,ox,oy){
  c.strokeStyle=color;
  for(let j=1;j<coords.length;j++){c.lineWidth=coords[j][2]*k;c.beginPath();c.moveTo(coords[j-1][0]+ox,coords[j-1][1]+oy);c.lineTo(coords[j][0]+ox,coords[j][1]+oy);c.stroke()}
 }
 bez('#090a11',2.4,0,0);bez(base,1.98,0,0);bez(armCol,1.38,0,-.75);bez(gold,.67,-1,-1.6);bez(lit,.25,-1,-2.6);
 for(let j=7;j<=28;j+=4){
  const [x,y,w]=coords[j];dot(x,y+w*.35,1.75,1.35,base);dot(x-.5,y+w*.4,.7,.55,lit);
 }
 const [a,b]=coords.at(-1);
 move(a,b,.13*cos(phi));
 pathFill('M-4 1Q-7 -7 -19 -12Q-4 -15 2 -8L5 3Z',grad(-6,-9,-2,4,tip,gold,armCol),'#1a0a11',1.4);
 line('M-14 -12Q-3 -12 1 -6',lit,1.1);end();
 dot(a,b,4.5,5,grad(a-3,b-4,a+3,b+4,tip,gold,base),'#0b1011',1.2,phi);
 dot(a-1,b-1,1.35,1.35,tip);
}
const palettes=[
 {base:'#314850',lit:'#f1b369',gold:'#d38142',tip:'#fff4b0',armCol:'#9f3824',eye:'#ff7913'},
 {base:'#392056',lit:'#da95ff',gold:'#bd5cef',tip:'#eebcff',armCol:'#7431b0',eye:'#eb6aff'},
 {base:'#532a2d',lit:'#ffde93',gold:'#d08e36',tip:'#fff9b3',armCol:'#bc4023',eye:'#ff6c1f'}
];
function monster(i,row){
 const t=i/frames*TAU,pal=palettes[row],{base,lit,gold,tip}=pal;
 const bob=sin(t*2)*2.5+sin(t)*1.85,tilt=sin(t)*.025;
 for(const side of [-1,1]){
  move(0,0,0,side);
  for(let legn=0;legn<3;legn++){
    const wave=t+Math.PI*(legn+(side===1?0:1)),sx=cos(wave),lift=Math.max(0,sin(wave));
    const dx=3*side*cos(t);
    leg(28,17+legn*6+bob,74-14*legn+4*sx+dx,25+legn*18-6*lift,110-26*legn+8*sx,69+legn*20-lift*14+sx*3,base,lit,gold,tip);
  }
  for(let a=2;a>=0;a--)tentacle(a,t+.32*side,pal);
  end();
 }
 // The mandibles sit clear of the glowing gills while the head counter-rotates.
 move(0,bob,tilt);
 img(enemy[3+row],0,36,115,115,-tilt*1.5);
 for(const side of [-1,1]){
  move(0,0,0,side);
  pathFill('M23 45Q41 51 30 '+(72+3*cos(t))+'L22 78Q28 61 18 57Z',grad(17,46,36,64,base,gold,tip),'#170f1b',1.5);
  halo(19,29,17,pal.eye+'78');
  pathFill('M11 33L17 28L27 25Q19 35 11 33Z',tip);
  end();
 }
 const elite=row===2;
 img(enemy[row],0,-42,elite?186:172,elite?146:141,tilt*.6);
 halo(0,6,44,pal.eye+'42');
 end();
}

const regalia=[
 {base:'#193459',lit:'#b8faff',gold:'#8addef',tip:'#fffcea',armCol:'#426aad',eye:'#5deaff'},
 {base:'#47193b',lit:'#ffd99f',gold:'#d69447',tip:'#fff3ca',armCol:'#b52556',eye:'#ff5d8c'},
 {base:'#321723',lit:'#ffe589',gold:'#d65e1c',tip:'#fff09d',armCol:'#a42915',eye:'#ff711c'}
];
function empress(i,row){
 const t=i*TAU/frames,pal=regalia[row],{base,lit,gold,tip}=pal;
 const bob=sin(t*2)*3+sin(t)*1.75,tilt=sin(t)*.037;
 for(const side of [-1,1]){
  move(0,0,0,side);
  for(let n=0;n<3;n++){
   const phase=t+Math.PI*(n+(side===1?0:1)),swing=cos(phase),lift=Math.max(0,sin(phase));
   const midX=115-15*n+6*swing,midY=23+n*29-11*lift;
   leg(36,18+n*9+bob,midX,midY,150-36*n+10*swing,82+n*32-22*lift+swing*5,base,lit,gold,tip);
   dot(midX,midY,7.3,6.6,grad(midX-4,midY-5,midX+4,midY+7,tip,gold,base),base,2);
   dot(midX,midY,3.5,3,pal.eye,gold,1.5);
   move(midX,midY,.6+n*.44);
   pathFill('M-2 2 L4 -11 L20 -14 L7 -3 L4 3Z',grad(5,-11,0,3,tip,gold,base),base,1.7);
   end();
  }
  c.save();c.scale(1.38,1.24);
  for(let a=2;a>=0;a--)tentacle(a,t*.92+.42*side,pal);
  c.restore();
  end();
 }
 move(0,bob,tilt);
 img(enemy[3+row],0,59,166,160,-tilt*1.5);
 img(enemy[row],0,-57,232+3*cos(t*2),184+3*sin(t*2),tilt*.83);
 halo(0,12,55,pal.eye+'4a');
 for(const side of [-1,1]){
  move(0,0,0,side);
  for(let a=0;a<4;a++){
   const z=(i/12+a/4)%1;
   const x=119+side*8*sin(t+a)-6*z,y=-6-z*112;
   dot(x,y,2.6*(1-z)+.5,2.6*(1-z)+.5,'#fff0c2',gold,.9);
  }
  end();
 }
 end();
}

async function pack(name,w,rows,paint){
 const sheet=createCanvas(w*frames,w*rows),b=sheet.getContext('2d');
 for(let r=0;r<rows;r++){
  for(let i=0;i<frames;i++){
   const single=createCanvas(w*2,w*2);
   c=single.getContext('2d');c.scale(2,2);c.translate(w*.5,w*.5);c.lineJoin=c.lineCap='round';c.imageSmoothingQuality='high';
   paint(i,r);
   b.imageSmoothingQuality='high';b.drawImage(single,i*w,r*w,w,w);
  }
 }
 const data=sheet.toBuffer('image/png');
 for(let i=0;i<frames;i++)for(let j=0;j<rows;j++){
  const raw=await sharp(data).extract({top:w*j,left:w*i,width:w,height:w}).extractChannel(3).raw().toBuffer();
  let cut=0;for(let k=0;k<w;k++)for(const z of [k,w*(w-1)+k,k*w,(k+1)*w-1])cut+=Number(raw[z]>110);
  if(cut>3)console.warn('Edge cut',name,i,j,cut);
 }
 console.log(name,(await sharp(data).webp({alphaQuality:98,quality:94,effort:5,smartSubsample:true}).toFile(path.join(out,name+'.webp'))).size);
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 enemy=await parts('empress');
 await pack('empress',352,3,empress);
 if(process.argv.includes('--boss-only'))return;
 hero=await parts('imperial');enemy=await parts('spore');
 await pack('hero-hd',320,2,heroFrame);
 await pack('brood-hd',264,3,monster);
 await sharp(path.join(original,'imperial.png')).extract({left:0,top:0,width:512,height:512}).resize(375).webp({quality:96}).toFile(path.join(out,'imperial.webp'));
})().catch(e=>{console.error(e);process.exitCode=1})
