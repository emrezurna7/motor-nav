// Gerçek harita servisiyle: küçük bölge indir, interneti kes, uygulamayı yeniden aç; harita ve kayıtlı rota gelmeli
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert');
(async()=>{let up=true;const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(__dirname+'/../index.html'))}).listen(0),b=await chromium.launch(),c=await b.newContext({viewport:{width:390,height:844},permissions:['geolocation'],geolocation:{longitude:29.61,latitude:41.175}}),errs=[];
await c.route('**/*',r=>up||r.request().url().includes('localhost')?r.continue():r.abort('internetdisconnected'));
const open=async()=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto('http://localhost:'+srv.address().port);await p.waitForFunction(()=>S.pos);return p};
const labels=p=>p.evaluate(()=>map.queryRenderedFeatures().filter(f=>f.source==='openmaptiles').length);
let p=await open();await p.waitForFunction(()=>map.isStyleLoaded());
console.log('20 km karo sayısı',await p.evaluate(()=>tilesAround([29,41],20).length));
await p.evaluate(()=>saveArea(S.pos,4,'Şile'));const A=await p.evaluate(()=>load('areas',[]));console.log(A,await p.textContent('#offState'));assert.equal(A.length,1);
// rota: gerçek servis, sürüş başlat, çevresi kaydolsun
await p.evaluate(()=>setDest([29.63,41.14],'Köy'));await p.waitForSelector('#go:enabled',{timeout:30000});await p.click('#go');await p.waitForFunction(()=>OFF.busy===false,null,{timeout:40000});
console.log('yol önbelleği',await p.evaluate(async()=>(await(await caches.open('off-yol')).keys()).length));await p.close();
up=false;await c.setOffline(false);p=await open();await p.waitForFunction(()=>map.isStyleLoaded(),null,{timeout:20000});await p.evaluate(()=>map.jumpTo({center:[29.61,41.175],zoom:14.5}));await p.waitForTimeout(3000);
const n=await labels(p);console.log('internetsiz çizilen nesne',n);assert(n>50);if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/o1.png'});
await p.evaluate(()=>setDest([29.63,41.14],'Köy'));await p.waitForSelector('#cards :text("Kayıtlı rota")',{timeout:20000});await p.waitForTimeout(1500);if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/o2.png'});
await p.click('#go');await p.waitForFunction(()=>$('road').textContent.length>3);await p.waitForTimeout(1500);console.log(await p.textContent('#road'));
// sürüş ortasında kapanıp açılınca devam etmeli; bitirince etmemeli
await p.close();p=await open();await p.waitForFunction(()=>S.nav&&S.destName==='Köy',null,{timeout:10000});console.log('sürüş geri geldi');await p.evaluate(()=>end());await p.reload();await p.waitForFunction(()=>S.pos);await p.waitForTimeout(800);assert.equal(await p.evaluate(()=>S.nav),null);
// bölge silinince karolar gitmeli, durdurulan indirme iz bırakmamalı
await p.evaluate(async()=>{await dropArea(load('areas',[])[0].id)});up=true;
await p.evaluate(async()=>{const x=saveArea([30.5,40.5],8,'Yarım');await new Promise(r=>setTimeout(r,1500));OFF.job.stop='dur';await x});
const k=await p.evaluate(async()=>[(await caches.keys()).sort(),load('areas',[]).length,$('offState').textContent]);console.log(k);assert.deepEqual(k[0],['off-temel','off-yol']);assert.equal(k[1],0);
assert.deepEqual(errs,[]);console.log('OK');process.exit()})().catch(e=>{console.error(e);process.exit(1)});
