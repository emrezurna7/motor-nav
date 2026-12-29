// Kaza algılama: hangi durumda alarm verir, hangisinde vermez; geri sayım, iptal, gruba haber, SMS metni
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert');
(async()=>{const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(__dirname+'/../index.html'))}).listen(0),b=await chromium.launch(),p=await b.newPage({viewport:{width:390,height:844}}),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.clock.install();await p.route('**openfreemap.org/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{version:8,sources:{},layers:[]}}));
await p.goto('http://localhost:'+srv.address().port);
await p.click('#menuBtn');await p.click('text="Acil durum"');await p.click('#crash');await p.fill('#sosPhone','0532 000 00 00');await p.click('#save');
await p.evaluate(()=>{store.set('nick','Işıl Çağrı');window.SENT=[];toAll=d=>{SENT.push(d);return 2};S.pos=[29,41];S.nav={r:null};onFix=()=>{};});
// hızlar: saniyede bir; darbe verilen saniyede
const ride=async(v,hit)=>{await p.evaluate(()=>{Z.hist=[];Z.hit=null});for(let i=0;i<v.length;i++){await p.evaluate(([v,h])=>{if(h)hitG();onPos({longitude:29,latitude:41,speed:v,heading:0,accuracy:5})},[v[i],i===hit]);await p.clock.runFor(1000)}return p.evaluate(()=>Z.on)};
const R=(n,v)=>Array(n).fill(v);
assert.equal(await ride([...R(6,15),...R(20,15)],6),null,'çukur, sürüş devam');
assert.equal(await ride([...R(6,15),8,3,...R(20,0)],-1),null,'darbesiz duruş');
assert.equal(await ride([...R(6,15),...R(12,12),...R(15,0)],6),null,'çukurdan çok sonra ışıkta duruş');
assert.equal(await ride([...R(6,15),6,...R(4,0),...R(10,9)],6),null,'durup hemen kalkma');
assert.equal(await ride([...R(6,2),...R(20,0)],6),null,'dururken telefon düştü');
await p.evaluate(()=>store.set('crash','0'));assert.equal(await ride([...R(6,15),4,...R(14,0)],6),null,'kapalıyken');await p.evaluate(()=>store.set('crash','1'));
assert.equal(await ride([...R(6,15),4,...R(9,0)],6),'crash','kaza');assert(await p.isVisible('#sos'));if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/sos1.png'});
await p.click('#sosNo');assert(await p.isHidden('#sos'));await p.clock.runFor(40000);assert.equal((await p.evaluate(()=>SENT)).filter(x=>x.f==='sos').length,0,'iptal');
await ride([...R(6,15),4,...R(9,0)],6);await p.clock.runFor(32000);assert.equal((await p.evaluate(()=>SENT)).filter(x=>x.f==='sos').length,1);
const href=decodeURIComponent(await p.getAttribute('#sosSms','href'));console.log(href,href.length);assert.match(href,/^sms:05320000000\?body=EST Navi: Isil Cagri kaza yapmis olabilir\. Konum: https:\/\/maps\.google\.com\/\?q=41\.00000,29\.00000/);assert(/^[\x20-\x7e]+$/.test(href)&&href.split('body=')[1].length<=160);
if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/sos2.png'});await p.click('#sosClose');assert.equal(await p.evaluate(()=>SENT.at(-1).f),'ok');
await p.evaluate(()=>{T.links.set('x',{fname:'Deniz',open:false});onMsg.sos('x',{p:[29.01,41],k:'crash'})});assert.match(await p.textContent('#alertT'),/Deniz kaza yapmış olabilir/);if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/sos3.png'});await p.click('#alertX');
const k=await p.evaluate(()=>SENT.length);await p.evaluate(()=>sos('test'));await p.clock.runFor(12000);assert.equal(await p.evaluate(()=>SENT.length),k,'deneme kimseye gitmemeli');await p.click('#sosClose');assert.equal(await p.evaluate(()=>SENT.length),k);
assert.deepEqual(errs,[]);console.log('OK');process.exit()})().catch(e=>{console.error(e);process.exit(1)});
