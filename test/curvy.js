// Viraj ölçümü (yapay şekiller) ve gerçek servisle Ümraniye–Şile denemesi (LIVE=1)
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert');
(async()=>{const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(__dirname+'/../index.html'))}).listen(0),b=await chromium.launch(),c=await b.newContext({viewport:{width:390,height:844},permissions:['geolocation'],geolocation:{longitude:29.1,latitude:41.02}}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
if(!process.env.LIVE)await p.route('**/*',r=>r.request().url().includes('localhost')?r.continue():r.fulfill({headers:{'access-control-allow-origin':'*'},json:{version:8,sources:{},layers:[]}}));
await p.goto('http://localhost:'+srv.address().port);
const m=await p.evaluate(()=>{const mk=(line,man=[])=>{const cum=[0];for(let i=1;i<line.length;i++)cum[i]=cum[i-1]+dist(line[i-1],line[i]);return{line,cum,len:cum.at(-1),man:man.map(i=>({at:cum[i]}))}};
 const N=400,st=[...Array(N)].map((_,i)=>[29+i*3e-4,41]),wv=[...Array(N)].map((_,i)=>[29+i*3e-4,41+.0009*Math.sin(i/4)]);
 const gr=[[29,41]];for(let i=0;i<30;i++){const l=gr.at(-1);gr.push(i%2?[l[0]+.004,l[1]]:[l[0],l[1]+.003])}
 const bk=[[29,41],[29.05,41],[29.0001,41.00001]];
 return{duz:curviness(mk(st,[0,N-1])),viraj:curviness(mk(wv,[0,N-1])),sehir:curviness(mk(gr,gr.map((_,i)=>i))),gitgel:curviness(mk(bk,[0,1,2]))}});
console.log(m);assert(m.duz.deg<5);assert(m.viraj.deg>150&&m.viraj.deg<260);assert(m.sehir.deg<30);assert(m.gitgel.back>.3);assert(m.viraj.back<.02);
if(process.env.LIVE){await p.waitForFunction(()=>S.pos);await p.evaluate(()=>setDest([29.61,41.175],'Şile'));await p.waitForSelector('#go:enabled',{timeout:30000});await p.evaluate(()=>{const o=fetchRoute;window.LOGR=[];fetchRoute=async(...a)=>{const r=await o(...a);if(a[0].id==='viraj')LOGR.push(r);return r}});
 await p.click('#cards button:has-text("Virajlı")');await p.waitForFunction(()=>LOGR.length>=4&&!/aranıyor/.test($('msg').textContent),null,{timeout:45000});assert(await p.evaluate(()=>S.routes[S.mode].curvy>100));console.log(await p.evaluate(()=>[LOGR.map(r=>[Math.round(r.len/1000)+'km',Math.round(r.time/60)+'dk',Math.round(curviness(r).deg),curviness(r).back.toFixed(3)]),...['ara','hizli','viraj'].map(k=>k+' '+Math.round(curviness(S.routes[k]).deg))]));console.log(await p.innerText('#cards'));await p.waitForTimeout(2500);await p.screenshot({path:(process.env.OUT||'/tmp')+'/v1.png'})}
assert.deepEqual(errs,[]);console.log('OK');process.exit()})().catch(e=>{console.error(e);process.exit(1)});
