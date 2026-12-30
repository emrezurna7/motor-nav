// Ana ekran: ev kaydı, varışta sürüş kaydı, tema değişince rota, geri tuşu, zincir hatırlatma, hava yorumu, günün bilgisi
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert');
const enc=pts=>{let a=0,b=0,s='';const e=v=>{v=v<0?~(v<<1):v<<1;while(v>=32){s+=String.fromCharCode((32|v&31)+63);v>>=5}s+=String.fromCharCode(v+63)};for(const[x,y]of pts){const la=Math.round(y*1e6),lo=Math.round(x*1e6);e(la-a);e(lo-b);a=la;b=lo}return s};
(async()=>{const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(__dirname+'/../index.html'))}).listen(0);
const b=await chromium.launch(),c=await b.newContext({viewport:{width:360,height:740},permissions:['geolocation'],geolocation:{longitude:29,latitude:41}}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
const h={'access-control-allow-origin':'*'};
await p.route('**openfreemap.org/**',r=>r.fulfill({headers:h,json:{version:8,sources:{},layers:[]}}));
await p.route('**open-meteo.com/**',r=>r.fulfill({headers:h,json:{current:{temperature_2m:12.4,precipitation:0,weather_code:3,wind_speed_10m:20,wind_gusts_10m:48,is_day:1},hourly:{precipitation_probability:[5,10,20]}}}));
await p.route('**valhalla1**',r=>{if(r.request().url().includes('trace_'))return r.fulfill({headers:h,json:{edges:[]}});r.fulfill({headers:h,json:{trip:{summary:{time:100},legs:[{shape:enc([[29,41],[29,41.01]]),maneuvers:[{type:1,instruction:'Başla',begin_shape_index:0},{type:4,instruction:'Vardın',begin_shape_index:1}]}]}}})});
await p.goto('http://localhost:'+srv.address().port);await p.waitForSelector('#wx b');assert.match(await p.textContent('#wx'),/12°Yan rüzgâra dikkat/);
const t1=await p.textContent('#tipT');assert(t1);await p.click('#tipNext');assert.notEqual(await p.textContent('#tipT'),t1);
assert(await p.evaluate(()=>TIPS.length>=60&&TIPS.every(t=>t.length===3&&t.every(Boolean))));
await p.evaluate(()=>{save('bakim',{zincir:{km:1,ay:0,lk:kmNow(),lt:today()}})}); // 1 km
await p.click('#q-home');await p.mouse.click(180,200);await p.waitForSelector('#go:enabled');assert.equal(await p.textContent('#destName'),'Ev');assert.equal(await p.evaluate(()=>load('places',{}).home.n),'Ev');
const n=()=>p.evaluate(async()=>(await map.getSource('r').getData()).features.length);assert.equal(await n(),3);
await p.evaluate(()=>{store.set('theme','dark');theme()});await p.waitForTimeout(900);assert.equal(await n(),3,'tema sonrası rota');assert.equal(await p.getAttribute('html','data-theme'),'dark');
await p.click('#go');for(let i=1;i<=10;i++){await c.setGeolocation({longitude:29,latitude:41+i*.001});await p.waitForTimeout(250)}
await p.waitForSelector('#msg:has-text("ulaştın")');assert.equal(await p.getAttribute('body','data-view'),'home');
const R=await p.evaluate(()=>load('rides',[]));console.log(R);assert.equal(R.length,1);assert(Math.abs(R[0].m-1112)<120);assert.match(await p.textContent('#bikeNote'),/Zincir yağlama zamanı/);
await p.click('#bikeBtn');await p.click('.ride.late >> text=Yapıldı');assert.equal(await p.locator('.ride.late').count(),0);await p.click('#ridesBtn');await p.click('button.ride');assert.match(await p.textContent('#ridesBody'),/en az 2 km/);
assert.equal(await p.evaluate(()=>__est.back()),true);assert(await p.isHidden('#rides'));assert.equal(await p.evaluate(()=>__est.back()),false);
await p.click('#q-home');await p.waitForSelector('#go:enabled');assert.equal(await p.evaluate(()=>__est.back()),true);assert.equal(await p.getAttribute('body','data-view'),'home');
// çizgi: dokununca değil çekince; kısa ve hızlı çekiş yeter; ev/iş sırasından da çekilir, o sırada ev açılmaz
{const cek=async(sec,dy,n=6,bekle=0)=>{const q=await p.locator(sec).boundingBox(),x=q.x+q.width/3,y=q.y+q.height/2;await p.mouse.move(x,y);await p.mouse.down();for(let i=1;i<=n;i++){await p.mouse.move(x,y+dy*i/n);if(bekle)await p.waitForTimeout(bekle)}if(bekle)await p.waitForTimeout(150);await p.mouse.up();await p.waitForTimeout(330)},ac=()=>p.isVisible('#more');
assert(await ac());await p.click('#grip');assert(await ac(),'dokunmak kapatmamalı');await cek('#grip',80);assert(!await ac(),'aşağı çekince kapanmalı');await p.click('#grip');assert(!await ac(),'dokunmak açmamalı');
await cek('#grip',-12,3,40);assert(!await ac(),'ufak kıpırtı açmamalı');await cek('#grip',-60,3);assert(await ac(),'hızlı çekiş açmalı');await cek('#quick',80);assert(!await ac());assert.equal(await p.getAttribute('body','data-view'),'home','çekerken ev açılmamalı');await cek('#quick',-140,8,30);assert(await ac(),'yavaş çekiş açmalı');
assert.equal(await p.getAttribute('#more','style'),'');await p.focus('#grip');await p.keyboard.press('Enter');assert(!await ac());assert.equal(await p.getAttribute('#grip','aria-expanded'),'false')}
await p.evaluate(()=>openSet());await p.click('#clrHist');assert.equal(await p.evaluate(()=>load('rides',[]).length),0);
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);// hava: ICON öncelikli, görüş ve sis diğer kaynaktan; eski (eksiz) yanıt da okunur
assert.deepEqual(await p.evaluate(()=>{const j=wxBir({current:{temperature_2m:9,weather_code:2,visibility:null},hourly:{time:[1,2],temperature_2m_icon_seamless:[9,null],temperature_2m_best_match:[5,6],visibility_icon_seamless:[null,null],visibility_best_match:[200,9000],weather_code_icon_seamless:[2,71],weather_code_best_match:[45,45]}});return[j.hourly,j.current,wxBir({hourly:{precipitation:[1]}}).hourly]}),[{time:[1,2],temperature_2m:[9,6],visibility:[200,9000],weather_code:[45,71]},{temperature_2m:9,weather_code:45,visibility:200},{precipitation:[1]}]);
console.log('OK');await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
