// Üç kişi, yerel buluşma sunucusu: ses gerçekten akıyor mu, kurucu çıkınca grup toparlanıyor mu?
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),assert=require('assert');const {PeerServer}=require('peer');
const O=process.env.OUT||'/tmp',PP=9123;
(async()=>{let ps;const cloud=process.env.CLOUD;if(!cloud)ps=PeerServer({port:PP,host:'127.0.0.1',path:'/'});
 const html=fs.readFileSync(__dirname+'/../index.html','utf8').replace('peer:undefined',cloud?'peer:undefined':`peer:{host:'127.0.0.1',port:${PP},path:'/'}`);
 const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0);
 const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});
 const mk=async n=>{const c=await b.newContext({viewport:{width:390,height:844},permissions:['microphone']});const p=await c.newPage();p.on('pageerror',e=>{console.log('ERR',n,e.message);process.exitCode=1});
  await p.route('**openfreemap.org/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{version:8,sources:{},layers:[]}}));
  await p.goto('http://localhost:'+srv.address().port);await p.click('#talkBtn');await p.fill('#nick',n);return p};
 const [a,d,e]=await Promise.all(['Ali','Deniz','Ece'].map(mk));
 await a.click('#mk');await a.waitForSelector('#talkState:has-text("bekleniyor")',{timeout:15000});const code=await a.textContent('#code');
 const join=async p=>{await p.fill('#codeIn',code);await p.click('#join button')};
 const n=(p,k)=>p.waitForFunction(k=>T.calls.size===k,k,{timeout:35000});
 await join(d);await n(d,1);await join(e);await Promise.all([n(a,2),n(d,2),n(e,2)]);await a.waitForTimeout(1500);
 console.log(await a.textContent('#talkState'),'|',await e.textContent('#talkState'));for(const [p,x] of [[a,['Deniz','Ece']],[d,['Ali','Ece']],[e,['Ali','Deniz']]]){const t=await p.textContent('#talkState');assert(x.every(y=>t.includes(y)),t)}
 const energy=p=>p.evaluate(async()=>{let o=[];for(const c of T.calls.values())(await c.call.peerConnection.getStats()).forEach(s=>s.type==='inbound-rtp'&&o.push(s.totalAudioEnergy));return o});
 const en=await energy(e);console.log('ses',en);assert(en.length===2&&en.every(x=>x>0));
 await a.screenshot({path:O+'/talk.png'});
 // sunucu bağlantısı kopar: konuşma sürmeli, sunucuya geri dönülmeli
 await Promise.all([a,d].map(p=>p.evaluate(()=>{window.C0=[...T.calls.values()].map(x=>x.call);T.peer.disconnect()})));await a.waitForTimeout(3500);
 for(const p of [a,d])assert(await p.evaluate(()=>T.calls.size===2&&C0.every(c=>[...T.calls.values()].some(x=>x.call===c))&&T.peer.open));console.log('kopma: ses kesilmedi');
 await a.click('#leave');await Promise.all([n(d,1),n(e,1)]).catch(()=>{});await d.waitForTimeout(6000);await Promise.all([n(d,1),n(e,1)]);await d.waitForTimeout(1500);assert((await energy(e)).every(x=>x>0));
 console.log('kurucu çıktı, kalanlar bağlı:',await d.textContent('#talkState'));
 await join(a);await Promise.all([n(a,2),n(d,2),n(e,2)]);console.log('OK');await b.close();srv.close();process.exit()})().catch(e=>{console.error(e);process.exit(1)});
