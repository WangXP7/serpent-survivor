'use strict';
const sharp=require('sharp'),path=require('node:path');
(async()=>{
 const src=path.join(__dirname,'originals');
 const cells=[],w=552,h=368;
 for(let a=0;a<2;a++){
  const file=path.join(src,'atlas-'+(a?'b':'a')+'.png');
  const {width,height}=await sharp(file).metadata();
  for(let i=0;i<6;i++){
   const k=i+a*6;
   const input=await sharp(file).extract({left:Math.round(i%2*width/2)+3,top:Math.round(Math.floor(i/2)*height/3)+4,width:Math.floor(width/2)-6,height:Math.floor(height/3)-8}).resize(w,h).png().toBuffer();
   cells.push({input,left:k%4*w,top:Math.floor(k/4)*h});
  }
 }
 const file=path.join(__dirname,'../assets/paint/trial-atlas.webp');
 await sharp({create:{width:4*w,height:3*h,channels:3,background:'#07121a'}}).composite(cells).webp({quality:89,effort:5}).toFile(file);
})().catch(e=>{console.error(e);process.exitCode=1});
