// Gruba girince odanın rotası kendiliğinden başlar. iPhone görünümünde, davet bağlantısıyla, mikrofon izni olmadan.
const {chromium,devices}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert');const {PeerServer}=require('peer');const PP=9423,O=process.env.OUT;
(async()=>{PeerServer({port:PP,host:'127.0.0.1',path:'/'});const html=fs.readFileSync(__dirname+'/../index.html','utf8').replace('peer:undefined',`peer:{host:'127.0.0.1',port:${PP},path:'/'}`);
const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']}),errs=[],U='http://localhost:'+srv.address().port+'/';
const mk=async(n,o={})=>{const c=await b.newContext({...(o.ios?devices['iPhone 13']:{viewport:{width:390,height:844}}),permissions:o.konum===false?['microphone']:['microphone','geolocation'],geolocation:{longitude:29,latitude:41}}),p=await c.newPage();p.c=c;p.on('pageerror',e=>errs.push(n+': '+e.message));p.on('dialog',d=>d.accept());
 await p.route('**/*',r=>/127\.0\.0\.1|localhost/.test(r.request().url())?r.continue():r.fulfill({headers:{'access-control-allow-origin':'*'},json:{version:8,sources:{},layers:[]}}));
 if(o.mic===false)await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('x','NotAllowedError')}});
 if(o.mic===null)await p.addInitScript(()=>Object.defineProperty(navigator,'mediaDevices',{value:undefined}));
 await p.goto(U+(o.kod?'#g='+o.kod:''));if(!o.kod)await p.click('#talkBtn');await p.fill('#nick',n);return p};
const koy=async(p,ad)=>{await p.evaluate(ad=>{show('talk',false);const line=[[29,41],[29.02,41.1],[29,41.3]],r=fixR(line,[{type:1,instruction:'Başla',at:0},{type:10,instruction:'Sağa dön',at:11000},{type:4,instruction:'Vardın',at:33000}],1800,ad);goHome();S.dest=line[2];S.destName=ad;S.routes={ozel:r};S.mode='ozel';S.fixed=r;S.stops=[];view('plan');cards();draw()},ad);await p.click('#sendRide')};
const nav=(p,ad,ms=15000)=>p.waitForFunction(ad=>S.nav?.oda&&S.destName===ad&&document.body.dataset.view==='nav',ad,{timeout:ms});
const a=await mk('Ali');await a.waitForFunction(()=>S.pos);await a.click('#mk');await a.waitForFunction(()=>T.peer?.open&&odaYon());const kod=await a.textContent('#code');await koy(a,'Şile');
// iPhone: davet bağlantısı, izinler var; tek dokunuş
const i=await mk('İpek',{ios:true,kod});await i.tap('#join button');await nav(i,'Şile');assert.equal(await a.evaluate(()=>!!S.nav),false,'yöneticide kendiliğinden başlamamalı');if(O)await i.screenshot({path:O+'/ios.png'});console.log('iPhone görünümü: katılınca başladı');
// mikrofon izni yok / uygulama içi tarayıcı: yine girer, rota yine başlar, konumu gider
for(const[n,mic]of[['Can',false],['Efe',null]]){const c=await mk(n,{ios:true,kod,mic});await c.tap('#join button');await nav(c,'Şile');await a.waitForFunction(n=>[...F.values()].some(f=>f.name===n&&f.p),n,{timeout:15000});assert(await c.evaluate(()=>T.sessiz&&T.muted));await c.c.close();console.log(n+': mikrofonsuz girdi')}
// yönetici değiştirince geri sayımla yenisine geçer
await a.evaluate(()=>show('talk',false));await koy(a,'Ağva');await i.waitForSelector('#offer:not([hidden])');assert.match(await i.textContent('#offerP'),/saniye sonra kendiliğinden/);if(O)await i.screenshot({path:O+'/ios2.png'});await nav(i,'Ağva',20000);console.log('yeni rotaya geçti');
// çıkıp aynı gruba yeniden girince de başlar (rota telefonda kayıtlı)
await i.evaluate(()=>{end();goHome();leaveGroup();odaOut()});await i.evaluate(k=>joinGroup(k),kod);await nav(i,'Ağva');console.log('yeniden girince başladı');
// kendi yerine gidiyorsa dokunma, kapatırsa başlama
await i.evaluate(()=>{S.nav.oda=0});await koy(a,'Riva');await i.waitForSelector('#offer:not([hidden])');assert.equal(await i.textContent('#offerGo'),'Aynı rotayı aç');await i.waitForTimeout(11000);assert.equal(await i.evaluate(()=>S.destName),'Ağva');
await i.evaluate(()=>{show('offer',false);end();goHome()});await koy(a,'Polonezköy');await i.waitForSelector('#offer:not([hidden])');await i.tap('#offerX');await i.waitForTimeout(11000);assert.equal(await i.evaluate(()=>!!S.nav),false,'kapatınca başlamamalı');
// konum izni yok: rota açılır, ne yapılacağı söylenir
const k=await mk('Kaan',{ios:true,kod,konum:false});await k.tap('#join button');await k.waitForFunction(()=>/konum izni ver/.test($('msg').textContent)&&S.destName==='Polonezköy',null,{timeout:35000});assert.equal(await k.evaluate(()=>!!S.nav),false);
assert.deepEqual(errs,[]);console.log('OK');process.exit()})().catch(e=>{console.error(e);process.exit(1)});
