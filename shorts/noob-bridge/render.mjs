// node render.mjs <outDir> [workers]           full render to JPEG frames
// node render.mjs <outDir> 1 cover             the cover image
// node render.mjs <outDir> 1 12,40,80          only those frames
import http from 'http';import fs from 'fs';import path from 'path';import {createRequire} from 'module';
const require=createRequire(import.meta.url);let pw;try{pw=require('playwright')}catch{pw=require(process.env.PLAYWRIGHT||'/opt/node22/lib/node_modules/playwright')}
const root=import.meta.dirname,[,,dir='frames',nw='4',list]=process.argv;fs.mkdirSync(dir,{recursive:true});
const T={'.js':'text/javascript','.html':'text/html','.woff2':'font/woff2'};
const srv=http.createServer((q,s)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});s.end(d)})}).listen(0);
const url=`http://127.0.0.1:${srv.address().port}/index.html?level=${process.env.LEVEL||1}`;let next=0,total,todo;const t0=Date.now();
await Promise.all(Array.from({length:+nw},async()=>{
  const b=await pw.chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:540,height:960}});
  p.on('pageerror',e=>{console.error('PAGE',e.stack);process.exit(1)});p.on('console',m=>m.type()==='error'&&console.error('LOG',m.text()));
  await p.goto(url);await p.waitForFunction('window.ready',null,{timeout:120000});
  if(list==='cover'){const d=await p.evaluate('coverPNG()');fs.writeFileSync(path.join(dir,'cover.png'),Buffer.from(d.split(',')[1],'base64'));total=0;await b.close();return}
  todo??=list?list.split(',').map(Number):Array.from({length:await p.evaluate('TOTAL')},(_,i)=>i);total=todo.length;
  while(next<total){const f=todo[next++],d=await p.evaluate(f=>frameJPG(f),f);fs.writeFileSync(path.join(dir,`f${String(f).padStart(4,'0')}.jpg`),Buffer.from(d.split(',')[1],'base64'));if(next%100===0)console.log(next,'/',total,((Date.now()-t0)/1000|0)+'s')}
  await b.close()}));
console.log('done',total,((Date.now()-t0)/1000).toFixed(1)+'s');srv.close();
