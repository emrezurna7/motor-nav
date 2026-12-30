// Parlayan ve bulanık motor ekranı için zor QR: parlak kareyi bul, ızgarayı bilinen desenlere oturt, bulanıklığı o desenlerden öğrenip geri al.
// Girdi gri görüntü; çıktı temiz modül ızgarası (n, bits) adayları. Çözmeyi ZXing yapar.
const QZ=(()=>{
 const AL={25:[6,18],29:[6,22],33:[6,26],37:[6,30],41:[6,34],45:[6,22,38],49:[6,24,42],53:[6,26,46],57:[6,28,50],61:[6,30,54]},SAB={};
 // sabit desenler: [x,y,koyu mu]
 function sabit(n){if(SAB[n])return SAB[n];const o=[],v=new Set(),ek=(x,y,k)=>{if(x<0||y<0||x>=n||y>=n||v.has(y*n+x))return;v.add(y*n+x);o.push([x,y,k?1:-1])};
  for(const[a,b]of[[0,0],[n-7,0],[0,n-7]])for(let y=-1;y<8;y++)for(let x=-1;x<8;x++){const m=Math.max(Math.abs(x-3),Math.abs(y-3));ek(a+x,b+y,m!==2&&m<4)}
  for(const b of AL[n])for(const a of AL[n]){if(a===6&&b===6||a===6&&b===n-7||a===n-7&&b===6)continue;for(let y=-2;y<3;y++)for(let x=-2;x<3;x++)ek(a+x,b+y,Math.max(Math.abs(x),Math.abs(y))!==1)}
  for(let i=8;i<n-8;i++){ek(i,6,i%2===0);ek(6,i,i%2===0)}return SAB[n]=o}
 // parlak kareler: eşik üstü bağlı parçaların dört köşesi
 function kareler(g,w,h){const k=Math.max(1,Math.ceil(Math.max(w,h)/640)),W=Math.floor(w/k),H=Math.floor(h/k),s=new Uint8Array(W*H),o=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let t=0;for(let j=0;j<k;j++)for(let i=0;i<k;i++)t+=g[(y*k+j)*w+x*k+i];s[y*W+x]=t/(k*k)}
  const im=new Uint8Array(W*H),st=new Int32Array(W*H);
  for(const T of[225,190,150,110]){im.fill(0);for(let q=0;q<s.length;q++){if(im[q]||s[q]<T)continue;let n=0,c=[1e9,-1e9,1e9,-1e9],p=[0,0,0,0],top=0;st[top++]=q;im[q]=1;
    while(top){const a=st[--top],x=a%W,y=(a-x)/W;n++;const u=x+y,v=x-y;if(u<c[0]){c[0]=u;p[0]=a}if(u>c[1]){c[1]=u;p[1]=a}if(v<c[2]){c[2]=v;p[2]=a}if(v>c[3]){c[3]=v;p[3]=a}
     for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++){const X=x+dx,Y=y+dy,b=Y*W+X;if(X>=0&&Y>=0&&X<W&&Y<H&&!im[b]&&s[b]>=T){im[b]=1;st[top++]=b}}}
    const P=[p[0],p[3],p[1],p[2]].map(a=>[(a%W+.5)*k,(Math.floor(a/W)+.5)*k]),L=P.map((a,i)=>Math.hypot(a[0]-P[(i+1)%4][0],a[1]-P[(i+1)%4][1])),mn=Math.min(...L),mx=Math.max(...L);
    if(mn<90||mn/mx<.55||n*k*k<mn*mx*.08)continue;
    if(!o.some(r=>r.P.every((a,i)=>Math.hypot(a[0]-P[i][0],a[1]-P[i][1])<mn*.03)))o.push({P,b:mn})}}
  return o.sort((a,b)=>b.b-a.b).slice(0,6)}
 // birim kareden dörtgene izdüşüm
 function izdus(P){const[[a,b],[c,d],[e,f],[g,h]]=P,sx=a-c+e-g,sy=b-d+f-h,d1=c-e,d2=g-e,e1=d-f,e2=h-f,D=d1*e2-d2*e1,G=(sx*e2-d2*sy)/D,K=(d1*sy-sx*e1)/D;return[c-a+G*c,g-a+K*g,a,d-b+G*d,h-b+K*h,b,G,K]}
 const al=(g,w,h,x,y)=>{x-=.5;y-=.5;if(!(x>=0&&y>=0&&x<w-1&&y<h-1))return 0;const a=x|0,b=y|0,f=x-a,q=y-b,i=b*w+a;return(g[i]*(1-f)+g[i+1]*f)*(1-q)+(g[i+w]*(1-f)+g[i+w+1]*f)*q};
 const ornek=(g,w,h,H,u,v)=>{const z=H[6]*u+H[7]*v+1;return al(g,w,h,(H[0]*u+H[1]*v+H[2])/z,(H[3]*u+H[4]*v+H[5])/z)};
 function puan(g,w,h,P,n){const H=izdus(P),F=sabit(n);let a=0,b=0,c=0,m=0;for(const[x,y,k]of F){const v=ornek(g,w,h,H,(x+.5)/n,(y+.5)/n);a+=v;b+=v*v;c+=v*k;m+=k}const N=F.length,V=(b-a*a/N)*(N-m*m/N);return V>0?(c-a*m/N)/Math.sqrt(V):0}
 // köşeleri küçük adımlarla kaydırarak en iyi oturan yeri bul
 function otur(g,w,h,P,n,s0,ad,isa){P=P.map(p=>[...p]);let e=isa*puan(g,w,h,P,n);for(let s=s0,t=0;s>.08&&t<ad;t++){let d=0;for(let i=0;i<4;i++)for(let j=0;j<2;j++)for(const q of[s,-s]){P[i][j]+=q;const y=isa*puan(g,w,h,P,n);if(y>e){e=y;d=1}else P[i][j]-=q}
   for(const[dx,dy]of[[s,0],[-s,0],[0,s],[0,-s]]){for(const p of P){p[0]+=dx;p[1]+=dy}const y=isa*puan(g,w,h,P,n);if(y>e){e=y;d=1}else for(const p of P){p[0]-=dx;p[1]-=dy}}
   if(!d)s/=2}return{P,e}}
 const ic=(P,m)=>{const x=P.reduce((a,p)=>a+p[0],0)/4,y=P.reduce((a,p)=>a+p[1],0)/4;return P.map(p=>[x+(p[0]-x)*m,y+(p[1]-y)*m])};
 // doğrusal denklem takımı (sırt düzenlemeli en küçük kareler)
 function coz(A,b){const n=b.length;for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[p][i]))p=j;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];for(let j=i+1;j<n;j++){const f=A[j][i]/A[i][i];for(let k=i;k<n;k++)A[j][k]-=f*A[i][k];b[j]-=f*b[i]}}
  for(let i=n-1;i>=0;i--){for(let k=i+1;k<n;k++)b[i]-=A[i][k]*b[k];b[i]/=A[i][i]}return b}
 function izgara(g,w,h,P,n){const H=izdus(P),m=n+2,G=new Float64Array(m*m);for(let y=0;y<m;y++)for(let x=0;x<m;x++)G[y*m+x]=ornek(g,w,h,H,(x-.5)/n,(y-.5)/n)/255;
  const oz=(x,y)=>{const i=(y+1)*m+x+1,c=G[i];return[1,c,c*c,G[i-1]+G[i+1],G[i-m]+G[i+m],G[i-m-1]+G[i-m+1]+G[i+m-1]+G[i+m+1]]};
  const F=sabit(n),K=6,A=[...Array(K)].map(()=>new Array(K).fill(0)),b=new Array(K).fill(0);for(const[x,y,k]of F){const f=oz(x,y);for(let i=0;i<K;i++){b[i]+=f[i]*k;for(let j=0;j<K;j++)A[i][j]+=f[i]*f[j]}}
  for(let i=1;i<K;i++)A[i][i]+=.02;const c=coz(A,b),r=new Float64Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const f=oz(x,y);let v=0;for(let i=0;i<K;i++)v+=f[i]*c[i];r[y*n+x]=v}
  let ham=[];for(const[x,y,k]of F)ham.push([G[(y+1)*m+x+1],k]);return{r,G,m,ham}}
 function*adaylar(g,w,h){for(const{P}of kareler(g,w,h)){let en=[];
   // köşe sırası: hangi köşede bulucu desen yok bilinmez; dört dönüş, birkaç boy ve iç pay
   for(const n of[49,45,53,41,57,37,61])for(const pay of[1,.965,.935,.9]){const Q=ic(P,pay);for(let t=0;t<4;t++){const R=[0,1,2,3].map(i=>Q[(i+t)%4]),s=puan(g,w,h,R,n);en.push([Math.abs(s),s<0?-1:1,R,n])}}
   en.sort((a,b)=>b[0]-a[0]);const son=[];for(const[,isa,R,n]of en.slice(0,10)){const m=Math.hypot(R[0][0]-R[1][0],R[0][1]-R[1][1])/n,o=otur(g,w,h,R,n,m*.8,14,isa);son.push([o.e,o.P,n,isa,m])}
   son.sort((a,b)=>b[0]-a[0]);let say=0;for(const[e,R,n,isa,m]of son.slice(0,2)){if(e<.45)break;const o=otur(g,w,h,R,n,m*.25,30,isa),z=izgara(g,w,h,o.P,n);
     for(const es of[0,.12,-.12,.25,-.25]){const b=new Uint8Array(n*n);for(let i=0;i<b.length;i++)b[i]=z.r[i]>es?1:0;yield{n,b,e:o.e,P:o.P}}
     for(const p of[.5,.6,.68,.4]){const A=z.ham.filter(x=>x[1]>0).map(x=>x[0]).sort((a,b)=>a-b),B=z.ham.filter(x=>x[1]<0).map(x=>x[0]).sort((a,b)=>a-b),ko=A[A.length>>1],ac=B[B.length>>1],T=Math.min(ko,ac)+Math.abs(ko-ac)*p,b=new Uint8Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const v=z.G[(y+1)*z.m+x+1];b[y*n+x]=(ko>ac?v>T:v<T)?1:0}yield{n,b,e:o.e,P:o.P}}}}}
 function resim({n,b},k=4){const W=(n+8)*k,d=new Uint8ClampedArray(W*W*4).fill(255);for(let y=0;y<n*k;y++)for(let x=0;x<n*k;x++)if(b[(y/k|0)*n+(x/k|0)]){const i=((y+4*k)*W+x+4*k)*4;d[i]=d[i+1]=d[i+2]=0}return{data:d,width:W,height:W}}
 return{adaylar,resim,kareler}})();
