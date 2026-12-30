// Üç kişinin konumu birbirine ulaşıyor mu, geride kalan uyarısı, paylaşımı kapatma, bozuk ileti
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert');const {PeerServer}=require('peer');const PP=9223;
(async()=>{PeerServer({port:PP,host:'127.0.0.1',path:'/'});const html=fs.readFileSync(__dirname+'/../index.html','utf8').replace('peer:undefined',`peer:{host:'127.0.0.1',port:${PP},path:'/'}`);
const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']}),errs=[];
const mk=async(n,lat)=>{const c=await b.newContext({viewport:{width:390,height:844},permissions:['microphone','geolocation'],geolocation:{longitude:29,latitude:lat}}),p=await c.newPage();p.c=c;p.on('pageerror',e=>errs.push(n+': '+e.message));
 await p.route('**/*',r=>r.request().url().includes('127.0.0.1')||r.request().url().includes('localhost')?r.continue():r.fulfill({headers:{'access-control-allow-origin':'*'},json:{version:8,sources:{},layers:[]}}));
 await p.goto('http://localhost:'+srv.address().port);await p.click('#talkBtn');await p.fill('#nick',n);return p};
const [a,d,e]=await Promise.all([mk('Ali',41),mk('Deniz',40.999),mk('Ece',40.998)]);
await a.click('#mk');await a.waitForSelector('#talkState:has-text("bekleniyor")');const code=await a.textContent('#code');
for(const p of[d,e]){await p.fill('#codeIn',code);await p.click('#join button');await p.waitForFunction(()=>T.calls.size>0)}
const seen=(p,n)=>p.waitForFunction(n=>F.size===n&&[...F.values()].every(f=>f.p),n,{timeout:15000});
await Promise.all([a,d,e].map(p=>seen(p,2)));const names=p=>p.evaluate(()=>[...F.values()].map(f=>f.name).sort().join());
assert.deepEqual(await Promise.all([a,d,e].map(names)),['Deniz,Ece','Ali,Ece','Ali,Deniz']);console.log(await a.innerText('#fList'));
await a.waitForTimeout(500);if(process.env.OUT)await a.screenshot({path:process.env.OUT+'/f1.png'});
// yarışma: Ali ve Deniz katılır, Ece katılmaz
await e.evaluate(()=>save('gun',{[dKey(Date.now())]:{m:9000,s:900,n:1}}));await Promise.all([a,d].map((p,i)=>p.evaluate(i=>{save('gun',{[dKey(Date.now())]:{m:(i+1)*1e4,s:900,n:1}});store.set('yaris','1')},i)));for(const p of[a,d,e])await p.evaluate(()=>raceSend());await a.waitForFunction(()=>Object.keys(load('board',{})).length);await d.waitForFunction(()=>Object.keys(load('board',{})).length);await a.waitForTimeout(500);assert.deepEqual(await Promise.all([a,d,e].map(p=>p.evaluate(()=>Object.values(load('board',{})).map(b=>b.n+b.wm).join()))),['Deniz20000','Ali10000','']);
await d.evaluate(()=>{for(const x of[5,{f:'pos',p:['x',1]},{f:'pos',p:[999,1]},{f:'constructor'},{f:'__proto__'}])toAll(x)});
// Ali kuzeye sürüyor, Ece 3 km geride
await a.evaluate(()=>{window.SAID=[];say=t=>SAID.push(t);const line=[[29,41],[29,41.1]];S.dest=[29,41.1];S.nav=newNav({line,cum:[0,11119],len:11119,time:900,man:[{type:1,instruction:'a',at:0},{type:4,instruction:'b',at:11119}],lim:[],limTo:11119});S.nav.hd=0});
await e.c.setGeolocation({longitude:29,latitude:40.973});await a.waitForFunction(()=>[...F.values()].some(f=>f.far));
await a.evaluate(()=>{for(const f of F.values())if(f.far)f.far-=20000});await a.waitForFunction(()=>SAID.length,null,{timeout:12000});const said=await a.evaluate(()=>SAID);console.log(said);assert.match(said.join(),/^Ece geride kaldı, arada 3,0 kilometre var\.$/);
// durdu: kısa duruşta susar, 2 dakikada söyler, bir kez; yola çıkınca haber verir
const gel=(p,v)=>a.evaluate(([p,v])=>{SAID.length=0;const id=[...F.values()].find(f=>f.name==='Ece').id;onMsg.pos(id,{p,v,h:0});return[...SAID]},[p,v]),yasla=s=>a.evaluate(s=>{const z=IZ.get('Ece');z.st-=s*1000},s);
await a.evaluate(()=>{F.forEach(f=>f.told=true);SAID=[]});await e.evaluate(()=>{sendPos=()=>{};fSent=9e15});
assert.deepEqual(await gel([29,40.98],60),[]);assert.deepEqual(await gel([29,40.98],0),[]);await yasla(60);assert.deepEqual(await gel([29,40.98],0),[],'ışıkta uyarmamalı');await yasla(70);
assert.deepEqual(await gel([29,40.98],0),['Ece durdu, 2,2 kilometre arkanda.']);assert.match(await a.textContent('#msg button'),/Yanına git/);if(process.env.OUT)await a.screenshot({path:process.env.OUT+'/durdu.png'});
assert.equal(await a.evaluate(()=>ekState().w),'Ece durdu, 2,2 km arkanda.','motor ekranında düğme yazısı çıkmamalı');
await yasla(300);assert.deepEqual(await gel([29,40.98],0),[]);assert.deepEqual(await gel([29,40.982],40),['Ece yola çıktı.']);
// yanımda durduysa (birlikte mola) ya da varış yerindeyse susar
await a.evaluate(()=>{IZ.get('Ece').de=0});for(const p of[[29,41.001],[29,41.1]]){await gel(p,40);await gel(p,0);await yasla(130);assert.deepEqual(await gel(p,0),[])}
// haber yok: kendi internetim yeni geldiyse susar; sonra bir kez söyler, geri gelince bildirir
await gel([29,40.98],50);const bak=()=>a.evaluate(()=>{SAID.length=0;izBak();return[...SAID]});await a.evaluate(()=>{IZ.get('Ece').t-=200000;IZ.get('Deniz').surdu=false;bagT=0});assert.deepEqual(await bak(),[]);await a.evaluate(()=>{bagT-=61000});
const yk=await bak();console.log(yk);assert.match(yk.join(),/^Ece için 3 dakikadır haber yok, telefonu çekmiyor olabilir\. Son yeri 2,2 kilometre arkanda\.$/);assert.deepEqual(await bak(),[]);assert.deepEqual(await gel([29,40.98],50),['Ece yeniden bağlandı.']);
await e.click('#sharePos');await Promise.all([seen(a,1),seen(d,1)]);await e.waitForTimeout(5500);assert.equal(await a.evaluate(()=>F.size),1,'kapatınca gitmemeli');
await d.click('#leave');await seen(a,0);assert.equal(await a.evaluate(()=>IZ.size),0,'ayrılan ya da paylaşımı kapatan kayıp sayılmamalı');assert.equal(await d.evaluate(()=>F.size),0);
assert.deepEqual(errs,[]);console.log('OK');process.exit()})().catch(e=>{console.error(e);process.exit(1)});
