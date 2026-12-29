// Android köprüsünün sayfa tarafı: sahte köprüyle konum, seslendirme ve servis çağrıları
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert');
(async()=>{const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(__dirname+'/../index.html'))}).listen(0);
const b=await chromium.launch(),p=await b.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{window.L=[];window.EstNative=Object.fromEntries(['speak','stopSpeak','startLocation','setActive','share','sos','sosCancel','askSms','dial'].map(k=>[k,(...a)=>{L.push([k,...a])}]))});
await p.route('**openfreemap.org/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{version:8,sources:{},layers:[]}}));
await p.goto('http://localhost:'+srv.address().port);await p.waitForTimeout(800);
const r=await p.evaluate(()=>{__est.fix(41,29,0,null,5);S.dest=[29,41.01];const line=[[29,41],[29,41.01]];
 S.routes={hizli:{line,cum:[0,1112],len:1112,time:100,man:[{type:1,instruction:'Başla',at:0},{type:4,instruction:'Vardın',at:1112}],lim:[{from:0,to:1112,v:50}],limTo:1112}};S.mode='hizli';begin(false);
 __est.fix(41.001,29,20,0,5);__est.fix(41.002,29,20,0,5);__est.tts(true);const d=duck.on;__est.tts(false);end();return{L,d,pos:S.pos}});
console.log(JSON.stringify(r.L));const has=(...a)=>assert(r.L.some(x=>JSON.stringify(x)===JSON.stringify(a)),a.join());
has('startLocation');has('speak','Başla');has('speak','Hız sınırı 50. Yavaşla.');has('setActive',true,false);has('setActive',false,false);assert(r.d);assert.deepEqual(errs,[]);console.log('OK');await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
