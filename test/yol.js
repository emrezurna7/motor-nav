// Yol uyarıları: çizilmiş bir yolda bilinen viraj, eğim, kamera, kasis, bozuk/dar yol; gece önerisi; görüş uyarısı
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert'),O=process.env.OUT;
const enc=pts=>{let o='',a=0,b=0;const f=v=>{v=v<0?~(v<<1):v<<1;while(v>=32){o+=String.fromCharCode((32|(v&31))+63);v>>=5}o+=String.fromCharCode(v+63)};for(const[x,y]of pts){const la=Math.round(y*1e6),lo=Math.round(x*1e6);f(la-a);f(lo-b);a=la;b=lo}return o};
// A rotası: 3 km kuzey, R=40 m sağa 120° viraj, 3 km düz, R=300 m geniş viraj, 2 km düz
const path=(x0,steps)=>{let x=x0,y=41,h=0;const P=[[x,y]],go=(d,dh,n)=>{for(let i=0;i<n;i++){h+=dh;y+=d*Math.cos(h*Math.PI/180)/111195;x+=d*Math.sin(h*Math.PI/180)/(111195*Math.cos(y*Math.PI/180));P.push([x,y])}};for(const[t,...a]of steps)t==='d'?go(50,0,a[0]/50):go(5,5/a[0]*180/Math.PI*Math.sign(a[1]),Math.round(Math.abs(a[1])*Math.PI/180*a[0]/5));return P};
const A=path(29,[['d',3000],['v',40,120],['d',3000],['v',300,-60],['d',2000]]),B=path(29,[['d',500],['v',400,50],['d',6500]]);
(async()=>{const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(__dirname+'/../index.html'))}).listen(0),b=await chromium.launch(),errs=[],h={'access-control-allow-origin':'*'};let ov=0,fail=false,wx={weather_code:1,visibility:20000,precipitation:0};
const c=await b.newContext({viewport:{width:390,height:844},permissions:['geolocation'],geolocation:{longitude:29,latitude:41}}),p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));
await p.route('**openfreemap.org/**',r=>r.fulfill({headers:h,json:{version:8,sources:{},layers:[]}}));
await p.route('**open-meteo.com/**',r=>{const u=new URL(r.request().url()),n=u.searchParams.get('latitude').split(',').length;if(!u.searchParams.has('forecast_days'))return r.fulfill({headers:h,json:{current:{temperature_2m:12,precipitation:0,weather_code:1,visibility:20000,wind_speed_10m:5,wind_gusts_10m:9,is_day:0},hourly:{precipitation_probability:[1]}}});
 const t0=Math.floor(Date.now()/36e5)*3600,T=[...Array(48)].map((_,i)=>t0+i*3600),f=v=>T.map(()=>v);r.fulfill({headers:h,json:[...Array(n)].map(()=>({hourly:{time:T,temperature_2m:f(12),precipitation_probability:f(5),precipitation:f(wx.precipitation),weather_code:f(wx.weather_code),wind_gusts_10m:f(9),visibility:f(wx.visibility)}}))})});
const hgt=la=>la<41.009?100:la<41.018?100+(la-41.009)*111195*.12:220; // 1 ile 2. km arası %12 çıkış
await p.route('**valhalla1**',r=>{const u=r.request().url();if(u.includes('trace_'))return r.fulfill({headers:h,json:{edges:[]}});if(u.includes('/height'))return r.fulfill({headers:h,json:{height:r.request().postDataJSON().shape.map(s=>hgt(s.lat))}});
 const q=JSON.parse(new URL(u).searchParams.get('json')),alt=q.costing_options.motorcycle?.use_highways>=.6||q.costing==='auto',L=alt?B:A;r.fulfill({headers:h,json:{trip:{summary:{time:alt?700:600},legs:[{shape:enc(L),maneuvers:[{type:1,instruction:'Başla',begin_shape_index:0},{type:4,instruction:'Vardın',begin_shape_index:L.length-1}]}]}}})});
const way=(L,a,b,tags)=>({type:'way',tags:{highway:'secondary',...tags},geometry:L.slice(a,b+1).map(p=>({lat:p[1],lon:p[0]}))}),nd=(q,tags)=>({type:'node',lat:q[1],lon:q[0],tags});
const osm=[way(A,0,44,{}),way(A,44,54,{surface:'gravel'}),way(A,54,76,{}),way(A,76,96,{lanes:'1'}),way(A,96,120,{}),way(A,120,A.length-1,{}),way(B,0,B.length-1,{lit:'yes'}),
 way([[28.99,41.0105],[29.01,41.0105]],0,1,{surface:'mud'}), // dik geçen toprak yol: sayılmamalı
 nd(A[14],{highway:'speed_camera'}),nd([A[14][0]+.0002,A[14][1]+.0003],{highway:'speed_camera'}),nd([29.002,41.02],{highway:'speed_camera'}),nd(A[36],{traffic_calming:'hump'}),nd(A[37],{traffic_calming:'hump'}),nd(A[30],{traffic_calming:'island'})];
await p.route('**overpass-api.de/**',r=>{ov++;if(fail)return r.fulfill({status:504,headers:h,body:''});r.fulfill({headers:h,json:{elements:osm}})});
await p.goto('http://localhost:'+srv.address().port);await p.waitForSelector('#wx b');
await p.evaluate(()=>{window.SAID=[];say=t=>SAID.push(t)});
await p.evaluate(e=>setDest(e,'Test'),A[A.length-1]);await p.waitForSelector('#yolN:visible',{timeout:25000});
const r=await p.evaluate(()=>({m:S.mode,t:$('yolP').textContent,n:$('yolN').textContent,ev:S.routes[S.mode].yol.ev.map(e=>[e.k,Math.round(e.at),e.R||Math.round(e.g||0)||e.n||0,e.d||'']),st:S.routes[S.mode].yol.st}));console.log(r);
const get=k=>r.ev.filter(e=>e[0]===k);assert.equal(get('viraj').length,1);assert(Math.abs(get('viraj')[0][1]-3000)<40&&Math.abs(get('viraj')[0][2]-40)<=6&&get('viraj')[0][3]==='sağa');
assert.equal(get('kamera').length,1);assert.equal(get('kasis').length,1);assert.equal(get('bozuk').length,1);assert(Math.abs(get('bozuk')[0][1]-2200)<90);assert.equal(get('dar').length,1);assert.equal(get('cikis').length,1);assert(Math.abs(get('cikis')[0][2]-12)<=1&&Math.abs(get('cikis')[0][1]-1000)<=350);assert.equal(get('inis').length,0);
assert.match(r.n,/gece daha uygun: .*aydınlatılmış yol, 1 keskin viraj daha az.* 2 dk daha uzun/);if(O)await p.screenshot({path:O+'/y1.png'});
const n0=ov;await p.evaluate(()=>cards());await p.waitForTimeout(1500);assert.equal(ov,n0,'aynı rota yeniden sorulmamalı');
const old=await p.evaluate(()=>S.mode);await p.click('#yolN button');assert.notEqual(await p.evaluate(()=>S.mode),old);await p.evaluate(m=>{S.mode=S.userMode=m;cards();draw()},old);
// sürüş: 72 km/sa ile bütün rota
wx={weather_code:45,visibility:200,precipitation:0};
const ride=async v=>p.evaluate(async v=>{SAID.length=0;Y.said=[];for(const e of S.routes[S.mode].yol.ev)delete e.said;S.wayAt=0;const real=Date.now,t0=real();let ck=0;Date.now=()=>t0+ck;begin(false);const r=S.nav.r,g=walker(r),O=[];const W=S.wayAt;for(let s=0;s<r.len-200;s+=v){ck+=1000;const q=g(s),q2=g(s+5),n=SAID.length;__est.fix(q[1],q[0],v,bearing(q,q2),5);for(const t of SAID.slice(n))O.push([Math.round(s),t]);if(!(Math.round(s/v)%20))await new Promise(z=>setTimeout(z,5))}await new Promise(z=>setTimeout(z,300));Date.now=real;const wxs=SAID.filter(t=>/sis/.test(t));end();return{O,wxs}},v);
const d=await ride(20);console.log(d);const s=x=>d.O.filter(o=>x.test(o[1]));for(const x of[/hız kamerası/,/art arda kasis/,/bozuk yol/,/yol daralıyor/,/dik çıkış, yüzde 1[12]/,/keskin sağa viraj/])assert.equal(s(x).length,1,String(x));
assert(s(/keskin/)[0][0]<2960&&s(/keskin/)[0][0]>2750);assert(d.wxs.some(t=>/yoğun sis.*Görüş düşer/.test(t)));
const slow=await ride(8);assert(!slow.O.some(o=>/keskin/.test(o[1])),'yavaş giderken viraj uyarısı gereksiz');
await p.evaluate(()=>{store.set('warnKam','0');store.set('warnYol','0')});assert(!(await ride(20)).O.some(o=>/kamera|kasis|viraj|daral|çıkış/.test(o[1])));
// sunucu yanıt vermezse
await p.evaluate(()=>{goHome();Y.cache=[]});fail=true;await p.evaluate(e=>setDest(e,'Test'),A[A.length-1]);await p.waitForSelector('#yolP:visible',{timeout:30000});assert.match(await p.textContent('#yolP'),/1 keskin viraj.*alınamadı/);
// yol kalitesi haritası
fail=false;await p.evaluate(()=>goHome());await p.waitForTimeout(700);if(await p.isHidden('#ykBtn'))await p.click('#grip');await p.click('#ykBtn');await p.waitForSelector('#msg:has-text("Turuncu")');assert.match(await p.textContent('#msg'),/\(2\), sarı nokta kasis \(2\)/);
assert.equal(await p.evaluate(async()=>(await map.getSource('yk').getData()).features.length),4);await p.evaluate(()=>{store.set('theme','light');theme()});await p.waitForTimeout(700);assert.equal(await p.evaluate(async()=>(await map.getSource('yk').getData()).features.length),4,'tema sonrası');if(O)await p.screenshot({path:O+'/y2.png'});
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);console.log('OK');process.exit()})().catch(e=>{console.error(e);process.exit(1)});
