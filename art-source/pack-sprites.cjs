'use strict';
const fs=require('node:fs'),sharp=require('sharp'),path=require('node:path');
// Reuse the vector rig for both skins. The game consumes only the resulting sheets.
const root=path.resolve(__dirname,'..');
const out=process.argv[2]?path.resolve(process.argv[2]):path.join(root,'assets','paint');
const read=(rel,encoding)=>fs.readFileSync(path.join(root,rel),encoding);
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const hero=read('assets/art/sentinel.svg','utf8');
  const enemies=read('assets/art/brood.svg','utf8');
  const head=read('assets/paint/warden.webp');
  const monsters=read('art-source/mushrooms.webp');
  const sprites=[
    {id:'helm',bytes:head,rect:[-56,-87,102,86]},
    ...['crawler','siren','king'].map((kind,i)=>({id:kind+'head',bytes:monsters,rect:[-62,-93,124,124],cell:i}))
  ];
  const packed=[];
  for(const {id,bytes,rect,cell} of sprites){
    const img=sharp(bytes);
    if(cell!==undefined)img.extract({left:cell*362,top:0,width:362,height:362});
    const png=await img.png().toBuffer();
    const [x,y,w,h]=rect;
    packed.push([id,'<image x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" preserveAspectRatio="none" xlink:href="data:image/png;base64,'+png.toString('base64')+'"/>']);
  }
  for(const [type,input,w] of [['sentinel',hero,300],['brood',enemies,264]]){
    let atlas=input;
    const faces=packed.filter(([key])=>type==='sentinel'?key==='helm':key!=='helm');
    for(const [key,face] of faces){
      const tag='<g id="'+key+'"';
      if(!atlas.includes(tag))throw new Error(type+' missing '+key);
      const at=atlas.indexOf(tag),end=atlas.indexOf('>',at);
      atlas=atlas.slice(0,at)+tag+'>'+face+'</g><g id="spare-'+key+'">'+atlas.slice(end+1);
    }
    const tmp=await sharp(Buffer.from(atlas),{density:144}).resize({width:w*8}).png().toBuffer();
    const saved=await sharp(tmp).webp({quality:96,effort:5,alphaQuality:100,smartSubsample:true}).toFile(path.join(out,type+'.webp'));
    console.log('packed',type,saved);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
