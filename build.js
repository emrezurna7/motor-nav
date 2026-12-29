// Her şeyi tek dosyaya gömer: index.html
const fs=require('fs'),p=require('path'),r=f=>fs.readFileSync(p.join(__dirname,f),'utf8');
const m='node_modules/maplibre-gl/dist/maplibre-gl';
const js=s=>s.replace(/<\/script/gi,'<\\/script').replace(/\/\/# sourceMappingURL.*/g,'');
let h=r('src/index.html');
for(const [k,v] of [['/*LIBCSS*/',r(m+'.css')],['/*CSS*/',r('src/app.css')],['/*LIBJS*/',js(r(m+'.js')+'\n;'+r('node_modules/peerjs/dist/peerjs.min.js'))],['/*JS*/',js(r('src/traffic.js')+r('src/app.js').replace("'use strict';",'')+r('src/speed.js')+r('src/talk.js'))]]) h=h.replace(k,()=>v);
fs.writeFileSync(p.join(__dirname,'index.html'),h);
