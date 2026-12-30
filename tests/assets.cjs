'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const httpServer=require('../server.cjs'),{Game,upgrades}=require('../engine.js');
const read=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
const files=fs.readdirSync(path.resolve(__dirname,'../assets/art')).filter(s=>s.endsWith('.svg'));
const expected=['ruins','brood','sentinel','effects','lanes','sweeps','warden','wordmark','glyphs','sanctum','panel','frame','crest'];
for(const name of expected)assert(files.includes(name+'.svg'),name+' missing');
for(const name of files){
  const s=read('assets/art/'+name);
  assert(s.startsWith('<svg')&&s.includes('viewBox=')&&s.trim().endsWith('</svg>'),name);
  assert(!/<(?:script|foreignObject|image)\b|(?:NaN|Infinity|undefined)|(?:href|src)="(?!#)/i.test(s),name+' must be stand-alone vector art');
  const ids=[...s.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length,'Duplicate ID in '+name);
  for(const match of s.matchAll(/(?:url\(#|href="#)([\w-]+)/g))assert(ids.includes(match[1]),name+' missing '+match[1]);
}
const glyphs=read('assets/art/glyphs.svg'),source=read('game.js');
const keys=JSON.parse(source.match(/const artNames=(\[.+?\]);/)[1]);
assert.deepEqual([...glyphs.matchAll(/<!-- (\w+) -->/g)].map(m=>m[1]),keys);
for(const u of [...upgrades,...new Game().skills])assert(keys.includes(u.id),'Missing glyph '+u.id);
const relics=JSON.parse(source.match(/const relicNames=(\[.+?\]);/)[1]);
assert.deepEqual(relics,upgrades.map(u=>u.id),'Painted upgrade sheet indices are out of sync');
const fx=read('assets/art/effects.svg');
assert.deepEqual([...fx.matchAll(/<!-- (\w+) -->/g)].map(m=>m[1]),JSON.parse(read('renderer.js').match(/const FX=(\[.+?\]);/)[1]));
const paintings = ['empress','eclipse','trial-atlas','temple-hd','hero-hd','brood-hd','relic-hd','imperial','temple','warden','brazier','runes','sentinel','brood','arts','fallen','sunrise','relics'];
for(const name of paintings){
  const bytes=fs.readFileSync(path.resolve(__dirname,'../assets/paint/'+name+'.webp'));
  assert.equal(bytes.toString('ascii',8,12),'WEBP',name);
  assert(bytes.length>8000,'Truncated image '+name);
}
const music=path.resolve(__dirname,'../assets/music/sanctum.mp3');
const length=fs.statSync(music).size;
assert(length>1000000);
assert(fs.statSync(path.resolve(__dirname,'../assets/music/orbits.mp3')).size>1000000);
const packed=JSON.parse(read('assets/music/foley.js').split('window.SerpentFoley=')[1].trim().slice(0,-1));
assert.equal(Object.keys(packed.cues).length,8);
assert(Buffer.from(packed.mp3,'base64').length>90000);
const magic=JSON.parse(read('assets/music/spell-foley.js').split('window.SerpentSpellFoley=')[1].trim().slice(0,-1));
assert.equal(Object.keys(magic.cues).length,16);
for(const a of require('../spells.js').list)assert(magic.cues[a.id]);
assert(Buffer.from(magic.mp3,'base64').length>200000);
const refs=[...['index.html','style.css','audio.js','game.js','loadout.js','arsenal.css','atlas.js','atlas.css','chronicle.css','ledger.js','eclipse.css','eclipse.js'].map(read).join('\n').matchAll(/assets\/(?:music|art|paint)\/[\w-]+\.(?:mp3|svg|js|webp)/g)].map(m=>m[0]);
for(const f of new Set(refs))assert(fs.existsSync(path.resolve(__dirname,'..',f)),f+' missing');
console.log('PASS',files.length,'份 SVG 图稿、贴图索引、技能与强化图标、配乐和 24 个音效');
httpServer.listen(0,'127.0.0.1',async()=>{
  try{
    const base='http://127.0.0.1:'+httpServer.address().port+'/';
    assert.equal((await fetch(base)).status,200);
    const art=await fetch(base+'assets/art/brood.svg',{method:'HEAD'});
    assert.equal(art.headers.get('content-type'),'image/svg+xml');
    for(const name of paintings){
      const res=await fetch(base+'assets/paint/'+name+'.webp',{method:'HEAD'});
      assert.equal(res.status,200,name);assert.equal(res.headers.get('content-type'),'image/webp');
    }
    const link=base+'assets/music/sanctum.mp3';
    const res=await fetch(link,{headers:{Range:'bytes=10-219'}});
    assert.equal(res.status,206);
    assert.equal(res.headers.get('content-type'),'audio/mpeg');
    assert.equal(res.headers.get('content-range'),'bytes 10-219/'+length);
    assert.equal((await res.arrayBuffer()).byteLength,210);
    const end=await fetch(link,{headers:{Range:'bytes=-42'}});
    assert.equal((await end.arrayBuffer()).byteLength,42);
    const bad=await fetch(link,{headers:{Range:'bytes='+length+'-'}});
    assert.equal(bad.status,416);
    console.log('PASS 本地页面、SVG、WebP 类型与配乐跳转播放的字节范围请求');
  }finally{httpServer.close();}
});
