// Bütün ekranların görüntüsü, gerçek servislerle. THEME=dark|light
const {chromium}=require('playwright'),http=require('http'),fs=require('fs');const O=process.env.OUT||'/tmp',TH=process.env.THEME||'light';
(async()=>{const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(__dirname+'/../index.html'))}).listen(0);
const b=await chromium.launch(),c=await b.newContext({viewport:{width:390,height:844},locale:'tr-TR',permissions:['geolocation'],geolocation:{longitude:29.0253,latitude:40.9903}});
const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));let n=0;const shot=async()=>p.screenshot({path:O+'/s-'+TH+'-'+(++n)+'.png'});
await p.addInitScript(t=>{localStorage.theme=t;if(!localStorage.recent){localStorage.recent=JSON.stringify([{c:[28.985,41.0369],n:'Taksim Meydanı'},{c:[29.06,40.98],n:'Bağdat Caddesi'}]);localStorage.odo=412000;localStorage.chain=500;localStorage.rides=JSON.stringify([{t:Date.now()-864e5,m:18400,s:2280,max:87,n:'Taksim Meydanı'}])}},TH);
const step=async(n,f)=>{try{await f()}catch(e){console.log('HATA',n,e.message.slice(0,160))}};
await p.goto('http://localhost:'+srv.address().port);await p.waitForTimeout(5500);await shot();
await step('ara',async()=>{await p.type('#q','Kadıköy İsk',{delay:20});await p.waitForSelector('#results button',{timeout:9000}).catch(async()=>{console.log('oneri yok, enter');await p.press('#q','Enter');await p.waitForSelector('#results button',{timeout:15000})});await p.fill('#q','')});
await step('benzin',async()=>{await p.click('#q-fuel');await p.waitForSelector('#results .place',{timeout:12000});await p.waitForTimeout(300);await shot();console.log(await p.locator('#results button').allTextContents())});
await step('rota',async()=>{await p.evaluate(()=>{show('results',false);setDest([28.985,41.0369],'Taksim Meydanı')});await p.waitForSelector('#go:enabled',{timeout:25000});await p.waitForTimeout(3000);await shot()});
await step('sur',async()=>{await p.evaluate(()=>begin(true));await p.waitForTimeout(6500);await shot();await p.click('#stop')});
await step('ayar',async()=>{await p.click('#planX');await p.click('#menuBtn');await shot();await p.click('#tabMap');await p.click('#ridesBtn');await shot();await p.click('#tabMap');await p.click('#talkBtn');await shot();await p.click('#talkX')});
await step('yatay',async()=>{await p.setViewportSize({width:780,height:360});await p.waitForTimeout(800);await shot()});
await b.close();srv.close()})()
