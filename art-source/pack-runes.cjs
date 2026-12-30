'use strict';
const path=require('node:path'),sharp=require('sharp');
(async()=>{
  const file=path.join(__dirname,'originals/runes.png'),cells=[],w=192;
  const {width,height}=await sharp(file).metadata();
  const ys=[0,358,702,height];
  for(let i=0;i<12;i++){
    const row=Math.floor(i/4),col=i%4,left=Math.round(col*width/4);
    const part={left,top:ys[row],width:Math.round((col+1)*width/4)-left,height:ys[row+1]-ys[row]};
    const input=await sharp(file).extract(part).resize(w-4,w-4,{fit:'contain',background:'#00000000'}).png().toBuffer();
    cells.push({input,left:col*w+2,top:row*w+2});
  }
  await sharp({create:{width:w*4,height:w*3,channels:4,background:'#00000000'}}).composite(cells)
    .webp({effort:6,quality:94,alphaQuality:96}).toFile(path.resolve(__dirname,'../assets/paint/runes.webp'));
})().catch(err=>{console.error(err);process.exitCode=1});
