'use strict';
const sharp=require('sharp'),path=require('node:path');
const orig=path.join(__dirname,'originals'),out=path.join(__dirname,'../assets/paint');
(async()=>{
  const stuff=path.join(orig,'furnish.png');
  await sharp(path.join(orig,'echo.png')).webp({effort:6,quality:95}).toFile(path.join(out,'temple-hd.webp'));
  const cells=[],w=288;
  for(let i=0;i<6;i++){
    const left=[40,532,1026][i%3],top=i<3?0:480,right=[522,1006,1536][i%3],bottom=i<3?477:1024;
    const crop=sharp(stuff).extract({left,top,width:right-left,height:bottom-top});
    const input=await crop.resize(w-4,w-4,{fit:'contain',background:'#00000000'}).png().toBuffer();
    cells.push({input,left:i%3*w+2,top:Math.floor(i/3)*w+2});
  }
  await sharp({create:{width:w*3,height:w*2,channels:4,background:'#00000000'}}).composite(cells).webp({effort:6,quality:94}).toFile(path.join(out,'relic-hd.webp'));
})().catch(e=>{console.error(e);process.exitCode=1});
