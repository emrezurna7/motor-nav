// Motor ekranı sayfası: kameradan ve fotoğraftan QR, Android'e giden veriler, durumlar, menü, karo çözme
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert'),h={'access-control-allow-origin':'*'};
const QR='http://www.carbit.com.cn/down/?modelid=66660736&sn=ABC123456789&action=8&ssid=DIRECT-go-CFMOTO-48FB4C&pwd=Ab12Cd34&auth=wpa2-psk&mac=48fb4c112233&name=CFMOTO-48FB4C';
(async()=>{const srv=http.createServer((q,r)=>{const f=['/jsqr.js','/zxing.js'].includes(q.url)?q.url.slice(1):'index.html';r.setHeader('content-type',f!=='index.html'?'text/javascript':'text/html');r.end(fs.readFileSync(__dirname+'/../'+f))}).listen(0),dir=fs.mkdtempSync(path.join(os.tmpdir(),'est-')),url='http://localhost:'+srv.address().port;
const W=640,H=480,gen=await chromium.launch(),g=await gen.newPage({viewport:{width:W,height:H}});
// QR resmi: qrcode-generator; biraz eğik ve gri zeminli, gerçek kamera gibi
await g.setContent('<body style="margin:0;background:#777;display:grid;place-items:center;height:100vh"><div id=q style="background:#fff;padding:14px;transform:rotate(7deg)"></div>');await g.addScriptTag({path:require.resolve('qrcode-generator')});
const draw=t=>g.evaluate(t=>{const q=qrcode(0,'M');q.addData(t);q.make();document.getElementById('q').innerHTML=q.createSvgTag({cellSize:5,margin:2})},t);
await draw(QR);const png=path.join(dir,'qr.png');await g.screenshot({path:png});await draw('https://www.carbit.com.cn/downsdk');await g.screenshot({path:path.join(dir,'baska.png')});
const rgb=await g.evaluate(async b=>{const i=new Image();i.src='data:image/png;base64,'+b;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);return Array.from(x.getImageData(0,0,i.width,i.height).data.filter((_,k)=>k%4===1))},fs.readFileSync(png).toString('base64'));await gen.close();
const y4m=path.join(dir,'qr.y4m'),y=Buffer.from(rgb.map(v=>16+Math.round(v*219/255))),uv=Buffer.alloc(W*H/2,128);fs.writeFileSync(y4m,Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`),...[0,1,2].flatMap(()=>[Buffer.from('FRAME\n'),y,uv])]));
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+y4m]}),errs=[];
const mk=async native=>{const c=await b.newContext({viewport:{width:360,height:740},locale:'tr-TR',geolocation:{latitude:41,longitude:29},permissions:['geolocation','camera']}),p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));
 if(native)await p.addInitScript(()=>{window.L=[];window.EstNative=Object.fromEntries(['speak','stopSpeak','startLocation','setActive','share','sos','sosCancel','askSms','dial','dash','dashStop','dashDraw','shareLog'].map(k=>[k,(...a)=>{L.push([k,...a])}]))});
 await p.route(/^https:/,r=>/\.pbf/.test(r.request().url())?r.fulfill({headers:h,body:TILE}):/openfreemap/.test(r.request().url())?r.fulfill({headers:h,json:{version:8,sources:{},layers:[]}}):r.abort());await p.goto(url);await p.waitForTimeout(500);return p};
// elle kurulmuş küçük karo: bir ana yol (primary), bir patika (atlanmalı), bir su alanı
const vi=n=>{const o=[];do{o.push(n%128+(n>127?128:0));n=Math.floor(n/128)}while(n);return o},f=(k,b)=>[...vi(k*8+2),...vi(b.length),...b],st=s=>[...Buffer.from(s)],z=n=>n<0?-2*n-1:2*n;
const line=P=>{let x=0,y=0;const o=[];P.forEach(([a,b],i)=>{if(i===0)o.push(9);if(i===1)o.push(((P.length-1)<<3)|2);o.push(...vi(z(a-x)),...vi(z(b-y)));x=a;y=b});return o};
const feat=(t,tag,P,close)=>f(2,[...f(2,tag),...vi(3*8),t,...f(4,[...line(P),...(close?[15]:[])])]);
const TILE=Buffer.from([...f(3,[...f(1,st('transportation')),...feat(2,[0,0],[[10,20],[300,20],[300,-50]]),...feat(2,[0,1],[[0,0],[5,5]]),...f(3,st('class')),...f(4,f(1,st('primary'))),...f(4,f(1,st('path'))),...vi(5*8),...vi(4096)]),...f(3,[...f(1,st('water')),...feat(3,[],[[0,0],[100,0],[100,100]],true),...vi(5*8),...vi(4096)])]);
let p=await mk(true);const calls=k=>p.evaluate(k=>L.filter(x=>x[0]===k),k),txt=()=>p.textContent('#ekState');
await p.evaluate(()=>__est.fix(41,29,0,null,5));await p.click('#menuBtn');await p.click('#menuBody .mn:has-text("Motor ekranı")');assert(await p.isVisible('#ekScan'));assert(await p.isHidden('#ekAgain'));assert(await p.isHidden('#ekWeb'));if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/ekran1.png'});
// bağlantı QR'ı olmayan fotoğraf
await p.setInputFiles('#ekFile',path.join(dir,'baska.png'));await p.waitForFunction(()=>/uygulama indirme QR/.test(document.getElementById('ekState').textContent));assert.equal((await calls('dash')).length,0);
// canlı kamera
await p.click('#ekScan');await p.waitForFunction(()=>L.some(x=>x[0]==='dash'));assert.deepEqual(await calls('dash'),[['dash',QR]]);assert(await p.isHidden('#tara'));assert.equal(await p.evaluate(()=>EK.cam),null);assert(await p.isVisible('#ekStop'));console.log('kamera: QR okundu');
await p.waitForFunction(()=>L.some(x=>x[1]==='karo'));const k=(await calls('dashDraw')).find(x=>x[1]==='karo');assert.deepEqual(JSON.parse(k[2]),{r:[[],[],[],[[10,20,300,20,300,-50]],[],[]],w:[[0,0,100,0,100,100]],g:[]});assert.deepEqual(k.slice(3),[Math.floor((29+180)/360*16384),await p.evaluate(()=>ty(41,14))]);
await p.evaluate(()=>__est.ekran('yayin','Motorun ekranında'));assert.equal(await txt(),'Motorun ekranında');if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/ekran2.png'});
// sürüş: dönüş, hız, sınır, rota
const D=await p.evaluate(()=>{closePages();msg('');L.length=0;S.dest=[29,41.01];const line=[[29,41],[29,41.005],[29.01,41.005]];S.routes={hizli:{line,cum:[0,556,1395],len:1395,time:200,man:[{type:1,instruction:'Başla',at:0},{type:10,instruction:'Sağa dön, Moda Caddesi',at:556},{type:4,instruction:'Vardın',at:1395}],lim:[{from:0,to:1395,v:50}],limTo:1395,jams:[{i:1,j:2,from:556,to:1395,car:200,moto:90}]}};S.mode='hizli';begin(false);__est.fix(41.001,29,20,0,5);msg('');ekPush();return L.filter(x=>x[0]==='dashDraw')});
const s=JSON.parse(D.filter(x=>x[1]==='durum').pop()[2]),r=JSON.parse(D.find(x=>x[1]==='rota')[2]);console.log(JSON.stringify(s));assert.deepEqual([s.nav,s.t,s.d,s.r,s.s,s.l,s.o,s.y,s.h],[1,10,'450 m','Sağa dön, Moda Caddesi','72','50',1,41.001,0]);assert(s.e&&/dk/.test(s.k));assert.deepEqual(r,{l:[29,41,29,41.005,29.01,41.005],j:[[1,2]]});
const e=await p.evaluate(()=>{L.length=0;msg('Dikkat, kasis');return new Promise(r=>setTimeout(()=>{const a=L.filter(x=>x[1]==='durum').pop();end();msg('');ekPush();r([a,L.filter(x=>x[1]==='rota').pop(),L.filter(x=>x[1]==='durum').pop()])},100))});assert.equal(JSON.parse(e[0][2]).w,'Dikkat, kasis');assert.equal(e[1][2],'{"l":[]}');assert(!JSON.parse(e[2][2]).nav);
// kopma, yeniden bağlanma, boşluk ayarı, kapatma
await p.evaluate(()=>__est.ekran('hata','Motorun Wi-Fi’ı kapandı.'));assert.match(await p.textContent('#msg'),/Motor ekranı: Motorun/);await p.evaluate(()=>{L.length=0;ekPush();ekOpen()});assert.equal((await calls('dashDraw')).length,0,'bağlı değilken veri gitmemeli');assert(await p.isVisible('#ekAgain'));
await p.selectOption('#ekMar','8');await p.click('#ekAgain');assert.deepEqual(await calls('dash'),[['dash',QR]]);assert.deepEqual((await calls('dashDraw')).filter(x=>x[1]==='bosluk').pop(),['dashDraw','bosluk','',8,0]);await p.click('#ekStop');assert.equal((await calls('dashStop')).length,1);assert(await p.isVisible('#ekScan'));
await p.click('#ekLog');assert.equal((await calls('shareLog')).length,1);await p.click('#ekScan');await p.evaluate(()=>__est.back());assert(await p.isHidden('#tara'));await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>EK.cam),null);await p.evaluate(()=>__est.back());assert(await p.isHidden('#ekran'));
// zor görüntüler (uydurma bilgiyle üretildi): dalgalanma, parlama, ters renk
p=await mk(true);await p.evaluate(()=>ekOpen());
for(const n of['dalga','parlama','ters']){await p.evaluate(()=>{L.length=0;ekStop()});await p.setInputFiles('#ekFile',__dirname+'/qr/'+n+'.jpg');await p.waitForFunction(()=>L.some(x=>x[0]==='dash'));assert.deepEqual((await calls('dash')),[['dash',QR]],n);console.log('zor görüntü okundu:',n)}
assert.equal(await p.evaluate(()=>EK.zx),true,'ZXing kullanılmalı');await p.evaluate(()=>{ekStop();L.length=0});
// yazıyı yapıştırma ve düz Wi-Fi kodu
await p.fill('#ekMetin','merhaba');await p.click('#ekMetinB');assert.match(await p.textContent('#ekState'),/ağ bilgisi yok/);assert.equal((await calls('dash')).length,0);
await p.fill('#ekMetin','  '+QR+' ');await p.click('#ekMetinB');assert.deepEqual(await calls('dash'),[['dash',QR]]);assert.equal(await p.inputValue('#ekMetin'),'');
assert.deepEqual(await p.evaluate(()=>[qrAdres('WIFI:S:Motor\\;1;T:WPA;P:a\\:b&c;;'),qrAdres('WIFI:T:WPA;P:x;;'),qrAdres('https://a.b/?x=1')]),['http://wifi/?ssid=Motor%3B1&pwd=a%3Ab%26c','','']);
if(process.env.SHOT){await p.evaluate(()=>{ekStop();$('ekMetin').scrollIntoView({block:'center'})});await p.screenshot({path:process.env.SHOT+'/ekran3.png'})}
// vazgeçince ne yapacağını söyler; kamera ayarları varsa düğmeler çıkar
await p.evaluate(()=>{ekStop();window.qrRead=qrRead=async()=>'';const T=MediaStreamTrack.prototype;window.AY=[];T.getCapabilities=()=>({zoom:{min:1,max:8,step:.1},torch:true,focusMode:['continuous','single-shot']});T.applyConstraints=async c=>{AY.push(c.advanced[0])}});
await p.click('#ekScan');await p.waitForFunction(()=>EK.cam&&!$('taraF').hidden&&!$('taraZ').hidden);await p.click('#taraF');await p.fill('#taraZ','3');await p.waitForFunction(()=>EK.say);if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/ekran4.png'});
const ay=JSON.stringify(await p.evaluate(()=>AY));assert(/"continuous"/.test(ay)&&/"torch":true/.test(ay)&&/"zoom":3/.test(ay),ay);await p.click('#taraX');assert.match(await p.textContent('#ekState'),/QR okunamadı \(\d+×\d+, \d+ kare\)/);
// ZXing açılmazsa yedek okuyucu
p=await mk(true);await p.route('**/zxing.js',r=>r.abort());await p.evaluate(()=>ekOpen());await p.setInputFiles('#ekFile',png);await p.waitForFunction(()=>L.some(x=>x[0]==='dash'));assert(!await p.evaluate(()=>EK.zx));console.log('yedek okuyucu tamam');
// tarayıcıda: yalnızca açıklama
p=await mk(false);await p.evaluate(()=>ekOpen());assert(await p.isVisible('#ekWeb'));assert(await p.isHidden('#ekApp'));
assert.deepEqual(errs,[]);console.log('OK');process.exit()})().catch(e=>{console.error(e);process.exit(1)});
