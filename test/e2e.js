const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert');
const enc=pts=>{let a=0,b=0,s='';const e=v=>{v=v<0?~(v<<1):v<<1;while(v>=32){s+=String.fromCharCode((32|v&31)+63);v>>=5}s+=String.fromCharCode(v+63)};for(const[x,y]of pts){const la=Math.round(y*1e6),lo=Math.round(x*1e6);e(la-a);e(lo-b);a=la;b=lo}return s};
const O=process.env.OUT||'/tmp',L=[[29,41],[29,41.004],[29.005,41.004],[29.005,41.008]];
(async()=>{
 const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(__dirname+'/../index.html'))}).listen(0);
 const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844},permissions:['geolocation'],geolocation:{longitude:29,latitude:41}});
 const p=await c.newPage(),errs=[],reqs=[];p.on('pageerror',e=>errs.push(e.message));
 const cors={'access-control-allow-origin':'*'};
 await p.route('**openfreemap.org/**',r=>r.fulfill({headers:cors,json:{version:8,sources:{},layers:[{id:'b',type:'background',paint:{'background-color':'#e6e9e4'}}]}}));
 await p.route('**photon**',r=>r.fulfill({headers:cors,json:{features:[{geometry:{coordinates:L[3]},properties:{name:'Kadıköy <b>',city:'İstanbul'}}]}}));
 await p.route('**overpass-api.de/**',r=>r.fulfill({headers:cors,json:{elements:[]}}));await p.route('**valhalla1**',r=>{if(r.request().url().includes('/height'))return r.fulfill({headers:cors,json:{height:r.request().postDataJSON().shape.map(()=>50)}});if(r.request().url().includes('trace_'))return r.fulfill({headers:cors,json:{edges:[{length:.445,speed_limit:30,road_class:'primary',traversability:'both'},{length:.865,speed_limit:120,road_class:'motorway'}]}});const q=JSON.parse(new URL(r.request().url()).searchParams.get('json'));reqs.push(q);const s=q.locations[0],l=[[s.lon,s.lat],...L.slice(1)];
  r.fulfill({headers:cors,json:{trip:{summary:{time:240},legs:[{shape:enc(l),maneuvers:[{type:1,instruction:'Kuzeye git.',begin_shape_index:0},{type:10,instruction:'Moda Caddesi yönüne sağa dön.',begin_shape_index:1},{type:15,instruction:'Sola dön.',begin_shape_index:2},{type:4,instruction:'Hedefine ulaştın.',begin_shape_index:3}]}]}}})});
 await p.goto('http://localhost:'+srv.address().port);
 await p.fill('#q','kadıköy');await p.press('#q','Enter');await p.click('#results button');
 await p.waitForSelector('#go:enabled');assert.equal(reqs.length,3);assert.equal(reqs[0].costing,'motor_scooter');
 await p.waitForTimeout(1500);await p.screenshot({path:O+'/plan.png'});
 await p.click('#go');await p.waitForTimeout(1200);assert.match(await p.textContent('#road'),/sağa/);
 await c.setGeolocation({longitude:29,latitude:41.002});await p.waitForTimeout(1500);assert.match(await p.textContent('#dist'),/^2[05]0 m$/);
 await p.screenshot({path:O+'/nav.png'});
 for(let i=1;i<6;i++){await c.setGeolocation({longitude:28.995-i*1e-4,latitude:41.002});await p.waitForTimeout(400)}
 await p.waitForTimeout(500);assert.equal(reqs.length,4,'reroute');
 await p.click('#stop');
 // hız sınırı: tabela 30, 50 km/sa ile uyarır; otoyolda tabela 120 olsa da motor tavanı
 await p.evaluate(()=>{window.SAID=[];const o=say;say=t=>{SAID.push(t)}});await p.evaluate(()=>begin(true));await p.waitForSelector('#speed.over',{timeout:8000});await p.waitForTimeout(1200);
 assert.equal(await p.textContent('#limit'),'30');assert((await p.evaluate(()=>SAID)).some(x=>/sınırı 30/.test(x)));await p.screenshot({path:O+'/limit.png'});
 await p.evaluate(()=>{window.SIM_X=8});await p.waitForFunction(()=>document.getElementById('limit').textContent==='100',null,{timeout:9000});assert.equal(await p.locator('#speed.over').count(),0);
 await p.click('#stop');await p.evaluate(()=>begin(true));
 await p.waitForSelector('#msg:has-text("ulaştın")',{timeout:60000});
 await p.setViewportSize({width:740,height:360});await p.waitForTimeout(900);await p.screenshot({path:O+'/land.png'});
 // canlı trafik: araba için yavaş ama kısa ve sıkışık yol motor için kazanmalı
 await p.setViewportSize({width:390,height:844});await c.setGeolocation({longitude:29,latitude:41});
 const A=L,B=[[29,41],[29.012,41],[29.012,41.008],[29.005,41.008]];let posts=0;
 const tt=(l,t,sec)=>({summary:{travelTimeInSeconds:t},legs:[{points:l.map(x=>({longitude:x[0],latitude:x[1]}))}],sections:sec,guidance:{instructions:[{maneuver:'DEPART',message:'Başla',pointIndex:0},{maneuver:'TURN_RIGHT',message:'Sağa dön',pointIndex:1},{maneuver:'ARRIVE',message:'Vardın',pointIndex:3}]}});
 await p.route('**api.tomtom.com/**',r=>{const q=r.request(),u=new URL(q.url());if(q.method()==='OPTIONS')return r.fulfill({headers:{...cors,'access-control-allow-headers':'*'}});
  if(q.method()==='POST')posts++;const jam=q.method()==='POST'||u.searchParams.get('traffic')==='false';
  r.fulfill({headers:cors,json:{routes:[jam?tt(A,600,[{sectionType:'TRAFFIC',simpleCategory:'JAM',startPointIndex:0,endPointIndex:2,effectiveSpeedInKmh:6,delayInSeconds:400}]):tt(B,480,[])]}})});
 await p.click('#planMore');await p.click('#setT');await p.fill('#key','test');await p.click('#save');await p.waitForSelector('#go:enabled');await p.waitForSelector('#cards :text("Motora en iyi")');
 const card=await p.textContent('#cards button');console.log(card);assert.match(card,/arabayla 10 dk/);assert.equal(posts,3);assert.equal(await p.locator('#cards button:has-text("Virajlı")').count(),1);
 await p.waitForTimeout(1200);await p.screenshot({path:O+'/traffic.png'});await p.click('#go');await p.waitForTimeout(800);console.log(await p.textContent('#eta'));
 assert.deepEqual(errs,[]);console.log('OK');await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
