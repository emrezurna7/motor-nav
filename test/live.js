// Gerçek harita, arama ve rota servisleriyle deneme (TomTom hariç)
const {chromium}=require('playwright'),http=require('http'),fs=require('fs');const O=process.env.OUT||'/tmp';
(async()=>{const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(__dirname+'/../index.html'))}).listen(0);
const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844},permissions:['geolocation'],geolocation:{longitude:29.0253,latitude:40.9903}});
const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('requestfailed',r=>console.log('FAIL',r.url().slice(0,90),r.failure().errorText));p.on('response',r=>r.status()>=400&&console.log(r.status(),r.url().slice(0,90)));
try{await p.goto('http://localhost:'+srv.address().port);await p.waitForTimeout(3000);
await p.fill('#q','Taksim Meydanı');await p.click('#search button');
const ok=await p.waitForSelector('#results button',{timeout:12000}).then(()=>1,()=>0);
if(ok){console.log(await p.locator('#results button').allTextContents());await p.click('#results button')}else{console.log('ARAMA YOK');await p.evaluate(()=>setDest([28.985,41.0369]))}
await p.waitForSelector('#go:enabled',{timeout:40000});console.log(await p.locator('#cards button').allTextContents());
await p.waitForTimeout(3000);await p.screenshot({path:O+'/live1.png'});console.log(await p.evaluate(()=>{const c=map.getCanvas(),r=c.getBoundingClientRect();return [c.width,c.height,r.top,r.height,map.areTilesLoaded()]}));await p.waitForTimeout(1500);await p.screenshot({path:O+'/live1b.png'});await p.click('#demo');await p.waitForTimeout(7000);console.log(await p.textContent('#turn'),await p.textContent('#eta'));}catch(e){console.log(e.message)}
await p.screenshot({path:O+'/live2.png'});await b.close();srv.close()})()
