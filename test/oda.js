// Oda: yönetici rotayı ve molaları belirler, herkeste aynı çıkar; başkası değiştiremez; sonradan gelen görür; yöneticilik devredilir. İnternetsiz çalışır.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert');const {PeerServer}=require('peer');const PP=9323,O=process.env.OUT;
(async()=>{PeerServer({port:PP,host:'127.0.0.1',path:'/'});const html=fs.readFileSync(__dirname+'/../index.html','utf8').replace('peer:undefined',`peer:{host:'127.0.0.1',port:${PP},path:'/'}`);
const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0),b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']}),errs=[];
const mk=async n=>{const c=await b.newContext({viewport:{width:390,height:844},permissions:['microphone','geolocation'],geolocation:{longitude:29,latitude:41}}),p=await c.newPage();p.on('pageerror',e=>errs.push(n+': '+e.message));p.on('dialog',d=>d.accept());
 await p.route('**/*',r=>/127\.0\.0\.1|localhost/.test(r.request().url())?r.continue():r.fulfill({headers:{'access-control-allow-origin':'*'},json:{version:8,sources:{},layers:[]}}));
 await p.goto('http://localhost:'+srv.address().port);await p.evaluate(()=>{store.set('odaBas','0');$('odaBas').checked=false});await p.waitForFunction(()=>S.pos);await p.click('#talkBtn');await p.fill('#nick',n);return p};
const [a,d,e]=await Promise.all(['Ali','Deniz','Ece'].map(mk));
await a.click('#mk');await a.waitForFunction(()=>T.peer?.open&&odaYon());const code=await a.textContent('#code');
const join=async p=>{await p.evaluate(c=>joinGroup(c),code);await p.waitForFunction(()=>odaNow()?.y&&T.links.size>0,null,{timeout:20000})};
await join(d);assert.match(await d.textContent('#odaY'),/Yönetici: Ali/);assert.match(await a.textContent('#odaY'),/Yönetici sensin/);assert.equal(await d.evaluate(()=>odaYon()),false);
// rota: konumdan 100 m içeride başlayan 33 km'lik çizgi, ortasında mola
const koy=(p,ad)=>p.evaluate(ad=>{const line=[[29,41],[29.02,41.1],[29,41.3]],r=fixR(line,[{type:1,instruction:'Başla',at:0},{type:10,instruction:'Sağa dön',at:11000},{type:4,instruction:'Vardın',at:33000}],1800,ad);r.stops=[{c:[29.02,41.1],n:'Çay <b>molası</b>',at:r.cum[1]}];goHome();S.dest=line[2];S.destName=ad;S.routes={ozel:r};S.mode='ozel';S.fixed=r;S.stops=[{c:[29.02,41.1],n:'Çay <b>molası</b>'}];show('talk',false);view('plan');cards()},ad);
await koy(a,'Çanakkale');await a.waitForSelector('#sendRide:visible');if(O)await a.screenshot({path:O+'/o1.png'});await a.click('#sendRide');
await d.waitForSelector('#offer:not([hidden])');console.log(await d.textContent('#offerT'),'|',await d.textContent('#offerP'));assert.match(await d.textContent('#offerP'),/Ali belirledi.*Molalar: Çay <b>molası<\/b>/);if(O)await d.screenshot({path:O+'/o2.png'});
await d.click('#offerGo');await d.waitForFunction(()=>S.fixed&&S.stops.length===1);const sg=p=>p.evaluate(()=>odaNow().r.s);assert.equal(await sg(a),await sg(d));
const v=await d.evaluate(()=>({n:S.destName,len:Math.round(S.fixed.len),at:Math.round(S.fixed.stops[0].at),m:S.fixed.man.length,btn:getComputedStyle($('sendRide')).display,sil:$('stops').querySelectorAll('button').length}));console.log(v);assert.equal(v.n,'Çanakkale');assert(Math.abs(v.len-await a.evaluate(()=>S.fixed.len))<60&&Math.abs(v.at-11250)<200);assert.equal(v.m,3);assert.equal(v.btn,'none');assert.equal(v.sil,0);
// sonradan bağlanan da görür
await join(e);await e.waitForSelector('#offer:not([hidden])',{timeout:15000});assert.equal(await sg(e),await sg(a));await e.click('#offerX');await e.waitForTimeout(400);if(O)await e.screenshot({path:O+'/o3.png'});
// yönetici olmayan değiştiremez: düğmeyle, sahte imzayla, sahte devirle, bozuk veriyle
await koy(d,'Sahte');await d.evaluate(()=>odaRotaSet(favPack(S.fixed,'Sahte')));assert.match(await d.textContent('#msg'),/yalnızca yönetici/);
await d.evaluate(async()=>{const o=odaNow(),R=o.r,t=Date.now()+1000,f={...R.f,n:'Sahte'},imza=async r=>({...r,s:await yoSign(rMsg(T.code,r))}),y=[...o.y,{k:YO.k,n:'Deniz'}];y[1].s=await yoSign(yoMsg(T.code,y,1));
 const s=await imza({i:0,t,by:'Ali',f});for(const r of[s,{...s,s:R.s},{...R,t},{...R,f},{...R,t,x:1},{...R,t:1e15},null,5,{...R,t,f:null},{...R,t,f:{...R.f,s:'!!'}},{...R,t,f:{...R.f,m:[5]}},{...R,t,i:7}])toAll({f:'yon',k:YO.k,y:null,r});
 const s1=await imza({i:1,t,by:'Deniz',f});toAll({f:'yon',k:YO.k,y,r:s1});toAll({f:'yon',k:YO.k,y:[{k:YO.k,n:'Deniz'}],r:s});toAll({f:'yon',k:YO.k,y:[{k:YO.k,n:'x'},{k:YO.k,n:'x',s:'AA'}],r:s});toAll({f:'yon',k:[1],y:'x',r:{}})});
await a.waitForTimeout(1500);for(const p of[a,e])assert.deepEqual(await p.evaluate(()=>[odaNow().r.f.n,odaNow().y.length,yoLast(odaNow()).n]),['Çanakkale',1,'Ali']);console.log('sahte rota ve sahte yönetici reddedildi');
// devir: Ali -> Deniz; artık Deniz koyar, Ali koyamaz
await a.evaluate(()=>show('talk',true));await a.click('#odaY summary');if(O)await a.screenshot({path:O+'/o4.png'});await a.click('#odaY >> text="Deniz"');await d.waitForFunction(()=>odaYon());assert.match(await d.textContent('#msg'),/yöneticisi sensin/);await e.waitForFunction(()=>odaNow().y.length===2);assert.equal(await a.evaluate(()=>odaYon()),false);
await koy(d,'Assos');await d.click('#sendRide');for(const p of[a,e])await p.waitForFunction(()=>odaNow().r.f?.n==='Assos',null,{timeout:8000});
await a.evaluate(async()=>{const r={i:0,t:Date.now()+5000,by:'Ali',f:{...odaNow().r.f,n:'Eski yönetici'}};r.s=await yoSign(rMsg(T.code,r));toAll({f:'yon',k:YO.k,y:null,r})});await d.waitForTimeout(800);for(const p of[d,e])assert.equal(await p.evaluate(()=>odaNow().r.f.n),'Assos');
// yeniden açılınca yöneticilik ve rota durur; hiç bilmeyen biri (yeni telefon) hepsini gruptan öğrenir; kaldırınca herkeste kalkar
await d.reload();await d.waitForFunction(()=>T.links.size===2&&odaYon()&&odaNow().r.f.n==='Assos',null,{timeout:30000});
const g=await mk('Yeni');await join(g);await g.waitForFunction(()=>odaNow().y.length===2&&odaNow().r?.f.n==='Assos',null,{timeout:15000});
await d.evaluate(()=>odaRotaSet());for(const p of[a,e,g])await p.waitForFunction(()=>odaNow().r.x===1,null,{timeout:8000});assert.match(await e.textContent('#odaR'),/henüz rota belirlemedi/);
assert.deepEqual(errs,[]);console.log('OK');process.exit()})().catch(e=>{console.error(e);process.exit(1)});
