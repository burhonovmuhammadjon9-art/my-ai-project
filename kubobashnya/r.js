const {chromium}=require('playwright'),fs=require('fs');const [,,mode,a,b,dir,w]=process.argv;
(async()=>{const br=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await br.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()=='error'&&console.log(m.text()));
await p.addInitScript(`window.RW=${w||1080}`);await p.goto('file://'+__dirname+'/i.html');await p.waitForFunction('window.ok',{timeout:60000});fs.mkdirSync(dir,{recursive:true});const t0=Date.now();
const list=mode=='at'?a.split(',').map(Number).map((t,i)=>[t,i]):[...Array(1080).keys()].filter(i=>i%+b==+a).map(i=>[i/30,i]);let n=0;
for(const [t,i] of list){const f=`${dir}/${String(i).padStart(4,'0')}.jpg`;if(mode!='at'&&fs.existsSync(f))continue;fs.writeFileSync(f+'.t',Buffer.from(await p.evaluate(t=>grab(t),t),'base64'));fs.renameSync(f+'.t',f);n++}
console.log(n,'frames',(Date.now()-t0)/1000);await br.close()})()
