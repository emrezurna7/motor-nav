// Sürüş analizi (benzetilmiş fizik), yakıt, menzil, basınç ve bakım; eski ayarların taşınması
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert'),O=process.env.OUT;
(async()=>{const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(__dirname+'/../index.html'))}).listen(0),b=await chromium.launch(),errs=[];
const mk=async init=>{const c=await b.newContext({viewport:{width:390,height:844}}),p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 await p.route('**openfreemap.org/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{version:8,sources:{},layers:[]}}));await p.route('**open-meteo.com/**',r=>r.abort());
 await p.addInitScript(init);await p.goto('http://localhost:'+srv.address().port);await p.waitForTimeout(600);return p};
const shot=(p,n)=>O&&p.screenshot({path:O+'/m'+n+'.png'});
// eski kullanıcı: zincir 500 km aralık, 100 km önce yağlanmış; menzil 200 km, dolumdan beri 150 km
const o=await mk(()=>{localStorage.chain='500';localStorage.odo='300000';localStorage.chainAt='200000';localStorage.range='200';localStorage.tankAt='150000'});
const old=await o.evaluate(()=>[bkState('zincir').text,Math.round(fuelLeft()/1000),store.get('chain')]);console.log('eski ayarlar',old);assert.deepEqual(old,['400 km kaldı',50,'']);
await o.evaluate(()=>{setKm(12000)});assert.deepEqual(await o.evaluate(()=>[bkState('zincir').text,Math.round(fuelLeft()/1000)]),['400 km kaldı',50]);
await o.evaluate(()=>{openSet()});await o.click('#clrHist');assert.deepEqual(await o.evaluate(()=>[Math.round(kmNow()),bkState('zincir').text,Math.round(fuelLeft()/1000)]),[12000,'400 km kaldı',50],'geçmişi silmek bakımı bozmamalı');
// yeni kullanıcı, ekrandan
const p=await mk(()=>{window.L=[];window.EstNative=Object.fromEntries(['speak','stopSpeak','startLocation','setActive','share','sos','sosCancel','askSms','dial','remind','unremind','askNotify'].map(k=>[k,(...a)=>{L.push([k,...a])}]))});
const B='#bikeBody >> ',fill=async(l,v)=>p.fill(B+'label:has-text("'+l+'") input',String(v)),save=()=>p.click(B+'.edit >> text="Kaydet"');
await p.click('#bikeBtn');await shot(p,1);await p.click(B+'text="Gir"');await fill('sayacındaki','20000');await save();
await p.click(B+'text="Depo bilgisi"');await fill('Depo hacmi','14');await save();
const gas=async(km,l,full)=>{await p.click(B+'text="Yakıt aldım"');await fill('Sayaçtaki',km);await fill('litre',l);if(!full)await p.uncheck(B+'.edit input[type=checkbox]');await save()};
await gas(20000,'12',true);await gas(20100,'5,0',false);await p.click(B+'text="Yakıt aldım"');await fill('Sayaçtaki',19000);await fill('litre',5);await save();assert.match(await p.textContent('#msg'),/küçük olamaz/);await fill('Sayaçtaki',20300);await fill('litre','10,0');await save();
const f=await p.evaluate(()=>[fuelAvg(),Math.round(fuelLeft()/1000)]);console.log('tüketim, menzil',f);assert(Math.abs(f[0]-5)<1e-9);assert.equal(f[1],280);
await p.evaluate(()=>{store.set('odo',+store.get('odo')+80000)});assert.equal(await p.evaluate(()=>Math.round(fuelLeft()/1000)),200);
await p.click(B+'text="Kur" >> nth=0');await fill('Ön lastik','36');await fill('Arka','42');await fill('Kaç günde',7);await save();
let R=await p.evaluate(()=>L.filter(x=>x[0]==='remind'));console.log(R);const pr=R.find(x=>x[1]==='psi');assert.equal(new Date(pr[2]).getHours(),10);assert(Math.abs(pr[2]-Date.now()-7*864e5)<864e5);assert.match(pr[4],/Ön 36, arka 42/);
await p.click(B+'.ride:has-text("Motor yağı") >> text="Kur"');await shot(p,2);await fill('Kaç km',6000);await fill('Kaç ayda',12);await fill('en son kaç'.replace('en','En'),14000);await save();
assert.match(await p.textContent(B+'.ride.late'),/Motor yağı.*Zamanı geldi/);R=await p.evaluate(()=>L.filter(x=>x[0]==='remind'));assert(R.some(x=>x[1]==='km_yag'));assert(R.some(x=>x[1]==='bk_yag'));
await p.evaluate(()=>{$('bikeBody').querySelector('.ride.late').scrollIntoView({block:'center'})});await shot(p,3);
const n0=R.filter(x=>x[1]==='km_yag').length;await p.evaluate(()=>remindSync());assert.equal(await p.evaluate(()=>L.filter(x=>x[0]==='remind'&&x[1]==='km_yag').length),n0,'aynı bildirim tekrarlanmamalı');
await p.click(B+'.ride.late >> text="Yapıldı"');assert.equal(await p.locator('.ride.late').count(),0);assert.equal(await p.evaluate(()=>new Date(addMonths(new Date(2027,0,31,12).getTime(),1)).getDate()),28);
await p.evaluate(()=>$('bike').scrollTop=0);await shot(p,4);await p.click('#tabMap');
// sürüş: sahte saatle fizik. Konumlar 1 Hz, jiroskop 5 Hz
await p.evaluate(()=>{window.T0=Date.now();window.CK=T0;Date.now=()=>CK;__est.fix(41,29,0,0,5);S.dest=[29,41.2];const line=[...Array(201)].map((_,i)=>[29,41+i*.001]);
 S.routes={hizli:{line,cum:line.map((_,i)=>i*111.2),len:200*111.2,time:900,man:[{type:1,instruction:'Başla',at:0},{type:4,instruction:'Vardın',at:200*111.2}],lim:[{from:0,to:3e4,v:90}],limTo:3e4}};window.RR=S.routes;S.mode='hizli';begin(false);
 window.run=(sec,v0,v1,lean,gyro)=>{const st=window.ST=window.ST||{y:0,h:0};for(let i=0;i<sec*5;i++){CK+=200;const v=v0+(v1-v0)*(i+1)/(sec*5),l=lean*Math.PI/180;st.y+=v*.2;const w=v>1?9.81*Math.tan(l)/v:0;st.h-=w*.2*180/Math.PI;if(gyro){S.spd=v;__est.imu(w*Math.cos(l))}
  if(i%5===4)__est.fix(41+st.y/111200,29,v,gyro?0:((st.h%360)+360)%360,5)}}});
const g=await p.evaluate(()=>{run(8,0,20,0,1);run(20,20,20,0,1);const o={};run(5,20,20,30,1);o.sol=Math.round(A.lean*180/Math.PI);o.ui=$('lean').textContent;run(6,20,20,0,1);run(4,20,20,-20,1);o.sag=Math.round(A.lean*180/Math.PI);run(4,20,20,0,1);return o});console.log('yatış',g);assert(Math.abs(g.sol-30)<=1&&Math.abs(g.sag+20)<=1);assert.match(g.ui,/30°sol/);
await p.evaluate(()=>run(4,20,20,25,1));await shot(p,5);
const e=await p.evaluate(()=>{run(4,20,20,0,1);run(4,20,4,0,1);const a=S.log.a.nb;run(10,4,20,0,1);const ga=S.log.a.gaz;run(8,20,8,0,1);const a2=S.log.a.nb;run(10,8,20,0,1);
 // tek hatalı GPS hızı
 CK+=1000;__est.fix(S.pos[1]+.0001,29,2,0,5);CK+=1000;__est.fix(S.pos[1]+.0002,29,20,0,5);run(8,20,20,0,1);const a3=S.log.a.nb;run(6,20,36,0,1);const g2=S.log.a.gaz;run(6,36,36,0,1);return{a,ga,a2,a3,g2,tr:S.log.a.turns.map(t=>[t.d,t.a,t.r]),lim:[S.log.a.limT,S.log.a.over20],m:S.log.m}});
console.log(e);assert.equal(e.a,1);assert.equal(e.ga,0);assert.equal(e.a2,1);assert.equal(e.a3,1,'tek hatalı ölçüm fren sayıldı');assert.equal(e.tr.length,3);assert(Math.abs(e.tr[0][2]-20*20/(9.81*Math.tan(Math.PI/6)))<10);
await p.evaluate(()=>end());const r=await p.evaluate(()=>load('rides',[])[0]);console.log(JSON.stringify(r).slice(0,500));assert(r.sc&&r.sc.n>0&&r.sc.n<=100);assert(await p.isHidden('#lean'));
await p.click('#planX');await shot(p,6);await p.click('#ridesBtn');await p.click('button.ride');await shot(p,7);await p.evaluate(()=>$('rides').scrollTop=600);await shot(p,8);assert.match(await p.textContent('#ridesBody'),/Sert frenler.*Öne çıkan virajlar/);await p.click('#rideBack');await p.click('#tabMap');
// jiroskop yoksa konumdan
const gp=await p.evaluate(()=>{S.routes=RR;S.mode='hizli';S.dest=[29,41.2];begin(false);A.imuT=0;A.lean=0;ST.h=0;run(8,10,15,0,0);run(6,15,15,20,0);return Math.round(A.lean*180/Math.PI)});console.log('konumdan yatış',gp);assert(Math.abs(gp-20)<=3);
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);console.log('OK');process.exit()})().catch(e=>{console.error(e);process.exit(1)});
