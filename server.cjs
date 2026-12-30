'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=__dirname, port=Number(process.env.SERPENT_PORT||4193);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
  let file;
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(pathname.includes('\0'))throw Error('Bad path');
    file=path.resolve(root,'.'+pathname);
  }catch{res.writeHead(400).end();return;}
  if(file===root)file=path.join(root,'index.html');
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  const mime=types[path.extname(file)];
  if(!mime){res.writeHead(404).end();return;}
  fs.stat(file,(err,stat)=>{
    if(err||!stat.isFile()){res.writeHead(404).end();return;}
    const headers={'Content-Type':mime,'Cache-Control':'no-cache','Accept-Ranges':'bytes',
      'X-Content-Type-Options':'nosniff'};
    const size=stat.size;
    let start=0,end=size-1,code=200;
    if(req.headers.range){
      const pair=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
      if(pair){
        if(pair[1]){
          start=Number(pair[1]);
          if(pair[2])end=Math.min(size-1,Number(pair[2]));
        }else start=Math.max(0,size-Number(pair[2]));
      }
      if(!pair||start>end||start>=size||!Number.isSafeInteger(start)){
        res.writeHead(416,{'Content-Range':'bytes */'+size}).end();return;
      }
      code=206;
      headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    }
    headers['Content-Length']=end-start+1;
    res.writeHead(code,headers);
    if(req.method==='HEAD'||!size)return res.end();
    const stream=fs.createReadStream(file,{start,end});
    stream.on('error',()=>res.destroy());
    res.on('close',()=>stream.destroy());
    stream.pipe(res);
  });
});
if(require.main===module)server.listen(port,'127.0.0.1',()=>console.log('Serpent Survivor: http://127.0.0.1:'+port));
module.exports=server;
