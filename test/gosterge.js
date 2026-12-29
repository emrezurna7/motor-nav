// Sahte CFMOTO göstergesi: motorun yaptığı sırayla dürtülmeyi bekler, telefona geri bağlanır, H.264 karelerini çeker.
const net=require('net'),crypto=require('crypto'),assert=require('assert'),fs=require('fs');
const HUID='EST-TEST-HUID',sleep=t=>new Promise(r=>setTimeout(r,t));
const frame=(cmd,b='')=>{b=Buffer.from(b);const h=Buffer.alloc(16);h.writeInt32LE(cmd,0);h.writeInt32LE(16+b.length,4);h.writeInt32LE(cmd^(16+b.length),8);return Buffer.concat([h,b])};
const req=(cmd,b=Buffer.alloc(0))=>{const h=Buffer.alloc(8);h.writeInt16LE(cmd,0);h.writeUInt16LE(b.length,2);return Buffer.concat([h,b])};
function reader(s){let buf=Buffer.alloc(0),w=null,dead=null;const kick=()=>{if(w&&buf.length>=w.n){const r=buf.subarray(0,w.n);buf=buf.subarray(w.n);const f=w.r;w=null;f(r)}else if(w&&dead){w.x(dead);w=null}};
 s.on('data',d=>{buf=Buffer.concat([buf,d]);kick()});for(const e of['error','close'])s.on(e,x=>{dead=dead||(x instanceof Error?x:new Error('kapandı'));kick()});
 return(n,ms=15000)=>new Promise((r,x)=>{const t=setTimeout(()=>{w=null;x(new Error('yanıt yok ('+n+' bayt)'))},ms);w={n,r:v=>{clearTimeout(t);r(v)},x:e=>{clearTimeout(t);x(e)}};kick()})}
const dial=(host,port)=>new Promise((r,x)=>{const s=net.connect(port,host,()=>{s.setNoDelay(true);r(s)});s.once('error',x)});
async function control(host,port,ch,log){const s=await dial(host,port),rd=reader(s),st={s,beats:0,wait:new Map()};
 (async()=>{for(;;){const h=await rd(16,1e8),cmd=h.readInt32LE(0),n=h.readInt32LE(4);assert.equal(cmd^n,h.readInt32LE(8));const b=n>16?await rd(n-16):Buffer.alloc(0);if(cmd===0x70000000){st.beats++;s.write(frame(0x70000001))}else{const w=st.wait.get(cmd);if(w){st.wait.delete(cmd);w(b)}else log('beklenmeyen 0x'+cmd.toString(16))}}})().catch(()=>{});
 st.ask=(cmd,b,ack=cmd+1)=>new Promise((r,x)=>{const t=setTimeout(()=>x(new Error('0x'+cmd.toString(16)+' yanıtsız')),8000);st.wait.set(ack,v=>{clearTimeout(t);r(v)});if(cmd)s.write(frame(cmd,b))});await st.ask(ch);return st}
/** opt: host, ports {ctrl,media,data}, probe (dürtülünen kapı), w, h, n (kare sayısı), out (.h264) */
async function dash(o){const log=o.log||(()=>{}),P=o.ports,S=o.sizes||[[544,512]],r={rounds:[]};let poked;const srv=net.createServer(async s=>{s.on('error',()=>{});try{const rd=reader(s),h=await rd(16);assert.equal(h.readInt32LE(0),0x70000010);const j=JSON.parse(await rd(h.readInt32LE(4)-16));s.write(frame(0x70000011,'{"status":true}'));r.probe=j;poked?.()}catch(e){log('dürtme: '+e.message)}});
 await new Promise(q=>srv.listen(o.probe||10930,o.bind||'0.0.0.0',q));const wait=()=>new Promise((q,x)=>{const t=setTimeout(()=>x(new Error('telefon dürtmedi')),o.wait||60000);poked=()=>{clearTimeout(t);q()}});
 r.first=(async()=>{await wait();for(let k=0;k<(o.rounds||1);k++){r.rounds.push(await round(k));if(k+1<(o.rounds||1)){const w=wait();log('bağlantı koparıldı');await w}}srv.close();return r})();r.first.catch(()=>srv.close());r.ready=r.first;return r;
 async function round(k){const[W,H]=S[k%S.length];await sleep(200);const a=await control(o.host,P.ctrl,0x10000,log);
  const j=JSON.parse(await a.ask(0x10010,JSON.stringify({HUID,HUName:'CFMOTO-48FB4C',channel:'66660736',sdkVersion:'0.9.23.9',version_name:'V1.0.18',package_name:'linux_no_package',supportFunction:128})));
  const key=crypto.createPublicKey({key:Buffer.from(j.pubkey,'base64'),format:'der',type:'spki'});assert.equal(crypto.publicDecrypt({key,padding:crypto.constants.RSA_PKCS1_PADDING},Buffer.from(j.encryptedHUID,'base64')).toString(),HUID,'kimlik imzası');
  assert.equal(j.package,'com.cfmoto.cfmotointernational');assert.equal(j.supportFunction,0);assert.equal(j.supportSyncCorrectTime,false);await a.ask(0x10690,'{"usbSpeed":0}');
  const b=await control(o.host,P.ctrl,0x20000,log),res=b.ask(0,'',0x201c0);await b.ask(0x103e0,'{"client_set":"easy_conn","sn":"SN1"}');const sn=JSON.parse(await res);assert(sn.isOk&&sn.id==='SN1');b.s.write(frame(0x201c1));
  for(const c of[0x103a0,0x10020,0x10780,0x104a0,0x10450])await b.ask(c,'{"x":1}');
  const t=Buffer.concat([Buffer.alloc(16,1),Buffer.from('2026-05-04 03:02:01.123000000')]);assert((await b.ask(0x10600,t)).equals(t),'saat aynen dönmeli');const e=await b.ask(0x10600,Buffer.concat([Buffer.alloc(16),Buffer.from('1970-01-01 00:00:00.000000000')]));assert.equal(e.length,45);assert.match(e.toString('latin1',16),/^20[2-9]\d-/,'1970 dönmemeli');
  const m=await dial(o.host,P.media),mr=reader(m),ask=async(c,body)=>{m.write(req(c,body));const h=await mr(8);assert.equal(h.readInt16LE(0),c+1);return mr(h.readUInt16LE(2))};
  assert.equal((await ask(48)).readInt32LE(0),3);await ask(64);const cfg=Buffer.alloc(30);cfg.writeInt16LE(W+3,0);cfg.writeInt16LE(H+5,2);cfg.writeInt32LE(30,4);cfg.writeInt32LE(2,8);const c=await ask(16,cfg);assert.deepEqual([c.readInt32LE(0),c.readInt16LE(4),c.readInt16LE(6)],[2,W,H]);await ask(96,Buffer.from('{}'));
  const d=await dial(o.host,P.data),dr=reader(d);d.write(req(112));assert.equal((await dr(8)).readInt16LE(0),113);
  const F=[],T=[],t0=Date.now();for(let i=0;i<(o.n||60);i++){d.write(req(114));const n=(await dr(4)).readInt32LE(0);assert(n>0&&n<2e6,'kare boyu '+n);F.push(await dr(n));T.push(Date.now()-t0);o.on?.(i,k);if(o.pace)await sleep(o.pace)}
  const types=[];const f0=F[0];for(let i=0;i+4<f0.length;i++)if(f0[i]===0&&f0[i+1]===0&&f0[i+2]===1)types.push(f0[i+3]&31);assert.deepEqual(types.filter(x=>[7,8,5].includes(x)).slice(0,3),[7,8,5],'ilk kare SPS+PPS+IDR olmalı: '+types);
  if(o.out)fs.writeFileSync(o.out.replace('%',k),Buffer.concat(F));const span=T[T.length-1]/1000;if(span<6)await sleep(6000-span*1000);assert(a.beats>1&&b.beats>1,'iki kanalda da nabız olmalı '+a.beats+','+b.beats);
  for(const x of[m,d,a.s,b.s])x.destroy();const q={frames:F.length,ilk:T[0],fps:+(F.length/span).toFixed(1),bytes:F.reduce((a,f)=>a+f.length,0),beats:[a.beats,b.beats]};log(JSON.stringify(q));return q}}
module.exports={dash};
