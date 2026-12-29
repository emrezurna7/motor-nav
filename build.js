// Her şeyi tek dosyaya gömer: index.html
const fs=require('fs'),p=require('path'),r=f=>fs.readFileSync(p.join(__dirname,f),'utf8');
const m='node_modules/maplibre-gl/dist/maplibre-gl';
const js=s=>s.replace(/<\/script/gi,'<\\/script').replace(/\/\/# sourceMappingURL.*/g,'');
const font=(n,u)=>`@font-face{font-family:"Overpass Variable";font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(p.join(__dirname,'node_modules/@fontsource-variable/overpass/files/overpass-'+n+'-wght-normal.woff2')).toString('base64')}) format('woff2');unicode-range:${u}}\n`;
let h=r('src/index.html'),boot='';
for(const [k,v] of [['/*LIBCSS*/',r(m+'.css')],['/*CSS*/',font('latin-ext','U+0100-02BA,U+1E00-1E9F,U+20A0-20C0')+font('latin','U+0000-00FF,U+0131,U+2000-206F,U+2212')+r('src/app.css')],['/*LIBJS*/',js(r(m+'.js')+'\n;'+r('node_modules/peerjs/dist/peerjs.min.js'))],['/*JS*/',js(r('src/traffic.js')+r('src/offline.js')+r('src/app.js').replace("'use strict';",'')+r('src/speed.js')+r('src/talk.js')+r('src/friends.js')+r('src/sos.js')+r('src/curvy.js')+r('src/ride.js')+r('src/tips.js')+r('src/analiz.js')+r('src/home.js').replace(/\ntalkUI\(\);[^\n]*\n?$/,m=>{boot=m;return'\n'})+r('src/ara.js').replace('/*ILLER*/null',JSON.stringify(JSON.parse(r('src/iller.json'))))+r('src/oda.js')+r('src/yol.js')+r('src/motorum.js')+r('src/rota.js')+r('src/ucret.js').replace('/*UCRET*/null',JSON.stringify(JSON.parse(r('ucret.json'))))+r('src/rapor.js')+r('src/ekran.js')+r('src/tur.js')+r('src/menu.js')+boot+r('src/hazard.js')+'\nstartWatch();')]]) h=h.replace(k,()=>v);
new (require('vm').Script)(h.slice(h.lastIndexOf('<script>')+8,h.lastIndexOf('</script>'))); // aynı ad iki kez kullanıldıysa burada dur
fs.writeFileSync(p.join(__dirname,'index.html'),h);
fs.copyFileSync(p.join(__dirname,'node_modules/jsqr/dist/jsQR.js'),p.join(__dirname,'jsqr.js')); // yalnızca QR okutulurken yüklenir
