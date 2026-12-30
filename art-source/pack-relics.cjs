'use strict';
const sharp=require('sharp');
const path=require('node:path');
const originals=['relic1.png','relic2.png'].map(name=>path.join(__dirname,'originals',name));
const dest=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'..','assets','paint');
require('node:fs').mkdirSync(dest,{recursive:true});
// Original gutters are uneven. Keep the measured cell edges when rebuilding.
(async()=>{
  const cells=[];
  for(let sheet=0;sheet<2;sheet++){
    const src=originals[sheet],cols=[0,418,829,1254],rows=sheet===0?[0,414,828,1254]:[0,393,801,1254];
    for(let row=0;row<3;row++){
      for(let col=0;col<3;col++){
        const r={left:cols[col],top:rows[row],width:cols[col+1]-cols[col],height:rows[row+1]-rows[row]};
        const img=await sharp(src).extract(r).resize(180,180,{fit:'inside'}).png().toBuffer({resolveWithObject:true});
        cells.push({input:img.data,left:192*col+Math.floor((192-img.info.width)/2),top:192*(sheet*3+row)+Math.floor((192-img.info.height)/2)});
      }
    }
  }
  const out=await sharp({create:{width:576,height:1152,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(cells).webp({effort:5,quality:96,smartSubsample:true,alphaQuality:99}).toFile(path.join(dest,'relics.webp'));
  console.log(out);
})().catch(e=>{console.error(e);process.exitCode=1})
