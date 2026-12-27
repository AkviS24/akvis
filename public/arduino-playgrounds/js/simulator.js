const NS='http://www.w3.org/2000/svg',svg=document.getElementById('bb'),$=s=>document.querySelector(s);
const X={},items=[],pressed=new Set();let tool='wire',pend=[],pot=.5,mode={},out={},last=null,tok=null;
const el=(t,a,p=svg)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);p.appendChild(e);return e};
const holes=el('g',{}),layer=el('g',{});
function hole(id,net,x,y,s){X[id]={x,y,net};el('circle',{cx:x,cy:y,r:7,fill:'var(--hole)',stroke:s||'none','stroke-width':2,'data-id':id},holes)}
const PWMS=[3,5,6,9,10,11],PINS=[...Array(20).keys()];
function pin(id,x,y,lab,col,ly){hole(id,id,x,y,col);const t=el('text',{x,y:ly,'text-anchor':'middle','font-size':8,fill:col},holes);t.textContent=lab}
for(let n=0;n<14;n++){const pw=PWMS.includes(n);pin('P'+n,22+n*36,28,'D'+n+(pw?'~':''),pw?'#ff9f43':'#9ecbff',13)}
[['P5V','5V','#ff6b6b'],['P3V3','3V3','#ff9f43'],['PGND','GND','#8b949e'],['PGND2','GND','#8b949e'],...[0,1,2,3,4,5].map(k=>['P'+(14+k),'A'+k,'#5ac8fa'])].forEach(([id,lab,col],k)=>pin(id,22+k*36,62,lab,col,78));
for(let c=0;c<20;c++){const x=40+c*24;
 hole('Rtp'+c,'Rtp',x,100);hole('Rtm'+c,'Rtm',x,120);hole('Rbp'+c,'Rbp',x,420);hole('Rbm'+c,'Rbm',x,440);
 for(let i=0;i<5;i++){hole(c+'abcde'[i],c+'T',x,160+i*20);hole(c+'fghij'[i],c+'B',x,290+i*20)}}
[[90,100,120],[410,420,440]].forEach(([y0,yp,ym])=>{el('rect',{x:20,y:y0,width:480,height:40,fill:'none',stroke:'var(--line)',rx:6},holes);
 el('line',{x1:28,x2:492,y1:yp-9,y2:yp-9,stroke:'#ff4d4d','stroke-width':2},holes);el('line',{x1:28,x2:492,y1:ym+9,y2:ym+9,stroke:'#4d8dff','stroke-width':2},holes);
 [[10,'+',yp,'#ff4d4d'],[10,'−',ym,'#4d8dff'],[510,'+',yp,'#ff4d4d'],[510,'−',ym,'#4d8dff']].forEach(([x,t,y,c])=>{const e=el('text',{x,y:y+5,'text-anchor':'middle','font-size':16,'font-weight':'bold',fill:c},holes);e.textContent=t})});
el('rect',{x:20,y:262,width:480,height:6,fill:'var(--line)',rx:3},holes);
const net=id=>X[id].net;
function icPins(id){const c=parseInt(id);if(!/^\d+[a-j]$/.test(id)||c>16)return null;return[0,1,2,3].map(k=>(c+k)+'f').concat([0,1,2,3].map(k=>(c+k)+'e'))}
function segPins(id){const c=parseInt(id);if(!/^\d+[a-j]$/.test(id)||c>15)return null;return[0,1,2,3,4].map(k=>(c+k)+'f').concat([0,1,2,3,4].map(k=>(c+k)+'e'))}
function solve(){
 const par={},f=k=>{if(par[k]===undefined)par[k]=k;return par[k]===k?k:par[k]=f(par[k])};
 items.filter(i=>i.t=='wire').forEach(i=>par[f(net(i.p[0]))]=f(net(i.p[1])));
 items.filter(i=>i.t=='seg').forEach(i=>par[f(net(i.p[2]))]=f(net(i.p[7])));
 const fx={};let short=false;
 const fix=(k,v)=>{k=f(k);if(k in fx&&fx[k]!=v)short=true;fx[k]=v};
 fix('P5V',5);fix('PGND',0);fix('P3V3',3.3);fix('PGND2',0);
 for(const p in mode)if(mode[p]=='o')fix('P'+p,out[p]||0);
 const rt=x=>x.p.map(net).map(f),pw=a=>a==f('P5V')||a==f('P3V3'),gd=a=>a==f('PGND')||a==f('PGND2'),hs=(x,a,b)=>{const[p,q]=rt(x);return p==a&&q==b||p==b&&q==a};
 items.filter(i=>i.t=='tmp').forEach(i=>{const[a,b,c]=rt(i);if(pw(a)&&gd(c))fix(b,.5+.01*temp)});
 items.filter(i=>i.t=='ic').forEach(i=>{const[gnd,trg,o,rst,vcc,dis,thr]=rt(i);i.msg='';
  const R1=items.find(x=>x.t=='res'&&hs(x,vcc,dis)),R2=items.find(x=>x.t=='res'&&hs(x,dis,thr)),C=items.find(x=>x.t=='cap'&&hs(x,thr,gnd));
  if(!pw(vcc)||!gd(gnd))i.msg='⚠ NE555: VCC an 5V und GND an Masse anschließen.';
  else if(!R1||!R2||!C||trg!=thr)i.msg='⚠ NE555 astabil: R1 (VCC–DIS), R2 (DIS–THR), C (THR–GND) und TRIG mit THR verbinden.';
  else if(rst!=vcc)i.msg='⚠ NE555: RESET an VCC legen.';
  else{const fq=1.44/((R1.v+2*R2.v)*C.v*1e-6),du=(R1.v+R2.v)/(R1.v+2*R2.v);i.f=fq;fix(o,(performance.now()/1000*fq)%1<du?5:0)}});
 const E=[],L=[],T=[];
 items.forEach(i=>{const n=i.p.map(net).map(f);
  if(i.t=='res')E.push([n[0],n[1],1/i.v]);
  if(i.t=='btn'&&pressed.has(i))E.push([n[0],n[1],1]);
  if(i.t=='led')L.push({a:n[0],c:n[1],on:!!i.on,i,vf:1.8});
  if(i.t=='mot')E.push([n[0],n[1],1/20]);
  if(i.t=='dio')L.push({a:n[0],c:n[1],on:!!i.on,i,vf:.7});
  if(i.t=='seg'){i.s=i.s||[0,1,2,3,4,5,6,7].map(()=>({}));[8,9,3,1,0,6,5,4].forEach((pi,k)=>L.push({a:n[pi],c:n[2],on:!!i.s[k].on,i:i.s[k],vf:1.8}))}
  if(i.t=='npn'){const l={a:n[0],c:n[2],on:!!i.on,i,vf:.7};L.push(l);T.push({c:n[1],e:n[2],l,i})}
  if(i.t=='pot'){E.push([n[0],n[1],1/Math.max(10,1e4*pot)]);E.push([n[1],n[2],1/Math.max(10,1e4*(1-pot))])}});
 for(const p in mode)if(mode[p]=='p')E.push([f('P'+p),f('P5V'),1/2e4]);
 const nodes=new Set();E.forEach(e=>{nodes.add(e[0]);nodes.add(e[1])});L.forEach(l=>{nodes.add(l.a);nodes.add(l.c)});T.forEach(t=>{nodes.add(t.c);nodes.add(t.e)});PINS.forEach(p=>nodes.add(f('P'+p)));
 const V={};nodes.forEach(n=>V[n]=n in fx?fx[n]:0);
 for(let it=0;it<300;it++){
  nodes.forEach(n=>{if(n in fx)return;let num=0,den=1e-7;
   E.forEach(([a,b,g])=>{if(a==n){num+=g*V[b];den+=g}if(b==n){num+=g*V[a];den+=g}});
   L.forEach(l=>{if(!l.on)return;const g=.05;if(l.a==n){num+=g*(V[l.c]+l.vf);den+=g}if(l.c==n){num+=g*(V[l.a]-l.vf);den+=g}});
   T.forEach(t=>{const l=t.l;if(!l.on)return;const ic=100*.05*(V[l.a]-V[l.c]-.7),d=V[t.c]-V[t.e];t.i.sat=t.i.sat?ic>d:d<.2;
    if(n==t.c){if(t.i.sat){num+=V[t.e];den+=1}else num-=ic}
    if(n==t.e){if(t.i.sat){num+=V[t.c];den+=1}else num+=ic}});
   V[n]=num/den});
  L.forEach(l=>l.on=V[l.a]-V[l.c]>l.vf)}
 L.forEach(l=>{l.i.on=l.on;l.i.cur=l.on?.05*(V[l.a]-V[l.c]-l.vf):0});
 const pr=new Set();for(const p in mode)if(mode[p]=='o')pr.add(f('P'+p));
 items.forEach(i=>{if(i.t=='mot'){const n=i.p.map(net).map(f);i.cur=(V[n[0]]-V[n[1]])/20;i.drv=n.some(r=>pr.has(r))}});
 return{V,f,short}}
const readV=p=>last.V[last.f('P'+p)]||0;
function draw(){
 layer.innerHTML='';
 items.forEach((i,k)=>{const P=i.p.map(id=>X[id]),g=el('g',{},layer);i.g=g;
  g.onpointerdown=()=>{if(tool=='del'){items.splice(k,1);draw()}else if(tool=='use'&&i.t=='btn')pressed.add(i)};
  g.onpointerup=g.onpointerleave=()=>pressed.delete(i);
  const m=(a,b)=>(a+b)/2;
  if(i.t=='wire')el('line',{x1:P[0].x,y1:P[0].y,x2:P[1].x,y2:P[1].y,stroke:i.col||'#e0a030','stroke-width':4,'stroke-linecap':'round'},g);
  else if(i.t=='ic'){const x0=P[0].x-12,x1=P[3].x+12;el('rect',{x:x0,y:226,width:x1-x0,height:78,rx:5,fill:'#222',stroke:'#aaa'},g);el('circle',{cx:x0+7,cy:265,r:3,fill:'#555'},g);el('text',{x:(x0+x1)/2,y:270,'text-anchor':'middle','font-size':12,fill:'#fff'},g).textContent='NE555';
   P.forEach((q,k)=>el('text',{x:q.x,y:k<4?284:253,'text-anchor':'middle','font-size':8,fill:'#aaa'},g).textContent=['GND','TRG','OUT','RST','VCC','DIS','THR','CTL'][k])}
  else if(i.t=='us'){const cx=(P[0].x+P[3].x)/2,cy=Math.min(...P.map(q=>q.y))-28;P.forEach(q=>el('line',{x1:q.x,y1:q.y,x2:q.x,y2:cy+14,stroke:'#999','stroke-width':3},g));el('rect',{x:cx-44,y:cy-14,width:88,height:30,rx:4,fill:'#1d4e89',stroke:'#aaa'},g);[-24,24].forEach(d=>el('circle',{cx:cx+d,cy:cy,r:10,fill:'#bbb',stroke:'#444','stroke-width':2},g));el('text',{x:cx,y:cy+4,'text-anchor':'middle','font-size':8,fill:'#fff'},g).textContent='HC-SR04';P.forEach((q,k)=>el('text',{x:q.x,y:q.y+14,'text-anchor':'middle','font-size':8,fill:'var(--muted)'},g).textContent=['V','T','E','G'][k])}
  else if(i.t=='seg'){const x0=P[0].x-14,x1=P[4].x+14,cx=(x0+x1)/2,cy=265;el('rect',{x:x0,y:210,width:x1-x0,height:110,rx:6,fill:'#101414',stroke:'#555'},g);
   i.segs=[[-12,-27,24,5],[12,-24,5,21],[12,3,5,21],[-12,22,24,5],[-17,3,5,21],[-17,-24,5,21],[-12,-2,24,5]].map(r=>el('rect',{x:cx+r[0],y:cy+r[1],width:r[2],height:r[3],rx:2,fill:'#3a1412'},g));
   i.segs.push(el('circle',{cx:cx+24,cy:cy+25,r:3,fill:'#3a1412'},g));
   P.forEach((q,k)=>el('text',{x:q.x,y:q.y+(k<5?16:-9),'text-anchor':'middle','font-size':9,fill:'#aaa'},g).textContent=['e','d','−','c','dp','g','f','−','a','b'][k])}
  else if(i.t=='npn'||i.t=='tmp'){P.forEach(q=>el('line',{x1:q.x,y1:q.y,x2:P[1].x,y2:P[1].y-14,stroke:'#999','stroke-width':3},g));el('rect',{x:P[1].x-13,y:P[1].y-27,width:26,height:14,rx:3,fill:'#333',stroke:'#999'},g);el('text',{x:P[1].x,y:P[1].y-17,'text-anchor':'middle','font-size':9,fill:'#fff'},g).textContent=i.t=='npn'?'NPN':'TMP';P.forEach((q,k)=>el('text',{x:q.x,y:q.y+(q.y<260?-9:16),'text-anchor':'middle','font-size':9,fill:'var(--muted)'},g).textContent=(i.t=='npn'?'BCE':'+O−')[k])}
  else if(i.t=='pot'){P.forEach(q=>el('line',{x1:q.x,y1:q.y,x2:P[1].x,y2:P[1].y-14,stroke:'#999','stroke-width':3},g));
   el('circle',{cx:P[1].x,cy:P[1].y-14,r:11,fill:'#2a6fd6'},g)}
  else{el('line',{x1:P[0].x,y1:P[0].y,x2:P[1].x,y2:P[1].y,stroke:'#999','stroke-width':3},g);
   const cx=m(P[0].x,P[1].x),cy=m(P[0].y,P[1].y);
   if(i.t=='res'){el('rect',{x:cx-14,y:cy-6,width:28,height:12,rx:3,fill:'#c8a46e'},g);el('text',{x:cx,y:cy-9,'text-anchor':'middle','font-size':9,fill:'var(--muted)'},g).textContent=i.v>=1000?i.v/1000+'k':i.v}
   if(i.t=='btn')el('rect',{x:cx-9,y:cy-9,width:18,height:18,rx:4,fill:'#444',stroke:'var(--accent)'},g);
   if(i.t=='dio'){const d=Math.hypot(P[1].x-P[0].x,P[1].y-P[0].y)||1;el('rect',{x:cx-10,y:cy-6,width:20,height:12,rx:2,fill:'#555'},g);el('circle',{cx:cx+(P[1].x-P[0].x)/d*7,cy:cy+(P[1].y-P[0].y)/d*7,r:3,fill:'#fff'},g)}
   if(i.t=='cap'){el('rect',{x:cx-9,y:cy-9,width:18,height:18,rx:9,fill:'#2a4a8a',stroke:'#9ecbff'},g);el('text',{x:cx,y:cy+3,'text-anchor':'middle','font-size':8,fill:'#fff'},g).textContent=i.v+'µ'}
   if(i.t=='mot'){i.cx=cx;i.cy=cy;el('circle',{cx,cy,r:13,fill:'#1d3a2a',stroke:'var(--accent)','stroke-width':2},g);i.rot=el('line',{x1:cx,y1:cy,x2:cx+10,y2:cy,stroke:'#fff','stroke-width':3,'stroke-linecap':'round'},g)}
   if(i.t=='led'){i.c=el('circle',{cx,cy,r:10,fill:'#e5534b',opacity:.25,stroke:'#e5534b'},g);el('text',{x:P[0].x,y:P[0].y-9,'font-size':10,fill:'var(--muted)','text-anchor':'middle'},g).textContent='+'}}});
 layer.style.pointerEvents=(tool=='del'||tool=='use')?'auto':'none'}
function paint(){last=solve();
 let w=last.short?'⚠ Kurzschluss: zwei Quellen mit unterschiedlicher Spannung sind verbunden.':'';
 items.forEach(i=>{if(i.c){i.c.setAttribute('opacity',.25+.75*Math.min(1,(i.cur||0)/.015));
  if(i.cur>.04){w='⚠ LED überlastet (zu viel Strom): Vorwiderstand fehlt oder ist zu klein.';i.c.setAttribute('fill','#fff')}else i.c.setAttribute('fill','#e5534b')}});
 items.forEach(i=>{if(i.msg)w=i.msg;if(i.t=='dio'&&i.cur>.1)w='⚠ Diode: zu viel Strom, Widerstand fehlt.';
  if(i.t=='seg'&&i.segs)i.segs.forEach((e,k)=>{const s=i.s[k];e.setAttribute('fill',s.on?'#ff3b30':'#3a1412');e.setAttribute('opacity',s.on?.4+.6*Math.min(1,s.cur/.01):1);if(s.cur>.04)w='⚠ Segment überlastet: Vorwiderstand fehlt.'});
  if(i.t=='npn'&&i.cur>.02)w='⚠ Transistor: Basisstrom zu hoch, Basiswiderstand fehlt.';
  if(i.t=='mot'){if(i.drv&&Math.abs(i.cur)>.04)w='⚠ Motor direkt am Pin: max. 40 mA, nimm einen Transistor.';
   if(i.rot){i.ang=(i.ang||0)+i.cur/.25*30;i.rot.setAttribute('transform','rotate('+i.ang+' '+i.cx+' '+i.cy+')')}}});
 $('#warn').textContent=w}
setInterval(paint,80);
svg.addEventListener('click',e=>{const id=e.target.dataset&&e.target.dataset.id;if(!id||tool=='del'||tool=='use')return;
 pend.push(id);holes.querySelectorAll('circle').forEach(c=>c.setAttribute('fill',pend.includes(c.dataset.id)?'var(--accent)':'var(--hole)'));
 if(pend.length==({pot:3,npn:3,seg:1,tmp:3,ic:1,us:4}[tool]||2)){const sp=tool=='seg'?segPins(pend[0]):tool=='ic'?icPins(pend[0]):[...pend];if(sp)items.push({t:tool,p:sp,v:tool=='cap'?+$('#cv').value:+$('#rv').value,col:wcol});pend=[];holes.querySelectorAll('circle').forEach(c=>c.setAttribute('fill','var(--hole)'));draw()}});
$('#tools').onclick=e=>{const t=e.target.dataset.t;if(!t)return;tool=t;pend=[];document.querySelectorAll('#tools button').forEach(b=>b.classList.toggle('on',b==e.target));draw()};
$('#pot').oninput=e=>pot=e.target.value/100;
let dist=50,temp=22;$('#dist').oninput=e=>{dist=+e.target.value;$('#dv').textContent=dist+' cm'};$('#tmp').oninput=e=>{temp=+e.target.value;$('#tv').textContent=temp+' °C'};
let wcol='#e5534b';
['#e5534b','#2a6fd6','#22c55e','#f0c030','#ff8c1a','#f2f2f2','#555'].forEach(c=>{const b=document.createElement('button');b.style.cssText='width:30px;height:30px;padding:0;background:'+c;b.onclick=()=>{wcol=c;document.querySelectorAll('#wc button').forEach(x=>x.style.outline=x==b?'2px solid var(--accent)':'none')};if(c==wcol)b.style.outline='2px solid var(--accent)';$('#wc').appendChild(b)});
$('#clr').onclick=()=>{items.length=0;draw()};
const mk=a=>{items.length=0;a.forEach(d=>items.push({t:d[0],p:d[1],v:d[2],col:d[3]}));draw()};
$('#demo4').onclick=()=>{mk([['us',['3e','4e','5e','6e']],['wire',['P5V','Rtp0'],0,'#e5534b'],['wire',['3a','Rtp1'],0,'#e5534b'],['wire',['PGND','Rtm0'],0,'#555'],['wire',['6a','Rtm1'],0,'#555'],['wire',['P9','4a'],0,'#f0c030'],['wire',['P10','5a'],0,'#22c55e'],['res',['P13','9a'],220],['led',['9b','12b']],['wire',['12c','Rtm2'],0,'#555']]);
 $('#code').value='const int TRIG = 9;\nconst int ECHO = 10;\nconst int LED = 13;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n  pinMode(LED, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(TRIG, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIG, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n  long dauer = pulseIn(ECHO, HIGH);\n  float cm = dauer / 58.0;\n  Serial.println(cm);\n  digitalWrite(LED, cm > 0 && cm < 20);\n  delay(300);\n}'};
$('#demo5').onclick=()=>{mk([['tmp',['3e','4e','5e']],['wire',['P5V','Rtp0'],0,'#e5534b'],['wire',['3a','Rtp1'],0,'#e5534b'],['wire',['PGND','Rtm0'],0,'#555'],['wire',['5a','Rtm1'],0,'#555'],['wire',['4a','P14'],0,'#22c55e']]);
 $('#code').value='void setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int wert = analogRead(A0);\n  float volt = wert * 5.0 / 1023.0;\n  float temp = (volt - 0.5) * 100.0;\n  Serial.println(temp);\n  delay(500);\n}'};
$('#demo6').onclick=()=>{mk([['ic',icPins('3e')],['wire',['P5V','Rtp0'],0,'#e5534b'],['wire',['3a','Rtp1'],0,'#e5534b'],['res',['3b','4b'],10000],['res',['4c','5c'],100000],['cap',['5d','Rtm1'],4.7],['wire',['PGND','Rtm0'],0,'#555'],['wire',['4i','5a'],0,'#f0c030'],['wire',['P5V','Rbp0'],0,'#e5534b'],['wire',['6h','Rbp1'],0,'#e5534b'],['wire',['3j','Rbm1'],0,'#555'],['wire',['PGND','Rbm0'],0,'#555'],['res',['5g','9g'],220],['led',['9h','12h']],['wire',['12i','Rbm2'],0,'#555']]);
 $('#code').value='// NE555 astabil: läuft ohne Arduino-Code.\n// R1 10k, R2 100k, C 4,7 µF ergibt ca. 1,5 Hz.'};
$('#demo3').onclick=()=>{items.length=0;items.push({t:'seg',p:segPins('3e')});
 [['P2','6a'],['P3','7a'],['P4','6j'],['P5','4j'],['P6','3j'],['P7','4a'],['P8','3a']].forEach(d=>items.push({t:'res',p:d,v:220}));
 items.push({t:'wire',p:['5a','Rtm1'],col:'#555'},{t:'wire',p:['PGND','Rtm0'],col:'#555'});
 $('#code').value='const int SEG[] = {2, 3, 4, 5, 6, 7, 8};\nconst int ZIFFERN[] = {0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F};\n\nvoid zeige(int n) {\n  for (int s = 0; s < 7; s++) {\n    digitalWrite(SEG[s], bitRead(ZIFFERN[n], s));\n  }\n}\n\nvoid setup() {\n  for (int s = 0; s < 7; s++) pinMode(SEG[s], OUTPUT);\n}\n\nvoid loop() {\n  for (int n = 0; n < 10; n++) {\n    zeige(n);\n    delay(600);\n  }\n}';draw()};
$('#demo2').onclick=()=>{items.length=0;[['wire','P9','2a'],['res','2b','8b',1000],['npn','8a','9a','10a'],['wire','10b','Rtm5'],['wire','PGND','Rtm0'],['mot','9c','14c'],['wire','14a','Rtp1'],['wire','P5V','Rtp0']].forEach(d=>items.push({t:d[0],p:d[0]=='npn'?d.slice(1,4):d.slice(1,3),v:d[3],col:'#f0c030'}));
 $('#code').value='const int MOTOR = 9;\n\nvoid setup() {\n  pinMode(MOTOR, OUTPUT);\n}\n\nvoid loop() {\n  for (int i = 0; i < 256; i += 5) {\n    analogWrite(MOTOR, i);\n    delay(40);\n  }\n}';draw()};
$('#demo').onclick=()=>{items.length=0;[['wire','P9','2a'],['res','2b','6b',220],['led','6c','9c'],['wire','9a','Rtm1'],['wire','PGND','Rtm0'],['btn','12e','12f'],['wire','P2','12a'],['wire','12g','Rbm1'],['wire','PGND','Rbm0']].forEach(d=>items.push({t:d[0],p:d.slice(1,3),v:d[3]}));draw()};
$('#code').value=`const int LED = 9;
const int TASTER = 2;

void setup() {
  pinMode(LED, OUTPUT);
  pinMode(TASTER, INPUT_PULLUP);
}

void loop() {
  if (digitalRead(TASTER) == LOW) {
    digitalWrite(LED, HIGH);
  } else {
    digitalWrite(LED, LOW);
  }
}`;
const AF=Object.getPrototypeOf(async function(){}).constructor,sleep=ms=>new Promise(r=>setTimeout(r,ms));
let logT='';const log=s=>{logT=(logT+s).slice(-1500);$('#log').textContent=logT;$('#log').scrollTop=1e9};const fmt=x=>typeof x=='number'&&!Number.isInteger(x)?x.toFixed(2):x;
function stop(){if(tok)tok.stop=true;mode={};out={}}
$('#stop').onclick=stop;
$('#run').onclick=async()=>{
 stop();logT='';log('');const t=tok={stop:false};
 const api={INPUT:0,OUTPUT:1,INPUT_PULLUP:2,HIGH:1,LOW:0,A0:14,A1:15,A2:16,A3:17,A4:18,A5:19,
  pinMode:(p,m)=>{mode[p]=m==1?'o':m==2?'p':'i'},
  digitalWrite:(p,v)=>{out[p]=v?5:0;if(!mode[p])mode[p]='o'},
  analogWrite:(p,v)=>{v=Math.min(255,Math.max(0,v));out[p]=PWMS.includes(p)?5*v/255:(v>=128?5:0);mode[p]='o'},
  digitalRead:p=>{last=solve();return readV(p)>2.5?1:0},
  analogRead:p=>{p=p<6?p+14:p;last=solve();return Math.round(readV(p)/5*1023)},
  delay:async ms=>{await sleep(ms);if(t.stop)throw 0},
  millis:()=>performance.now()|0,bitRead:(v,b)=>(v>>b)&1,delayMicroseconds:()=>{},pulseIn:p=>{last=solve();const r=last.f('P'+p),s=items.find(i=>{if(i.t!='us')return false;const[v,t,e,g]=i.p.map(net).map(last.f);return e==r&&v==last.f('P5V')&&(g==last.f('PGND')||g==last.f('PGND2'))&&Object.keys(mode).some(q=>mode[q]=='o'&&last.f('P'+q)==t)});return s?Math.round(dist*58):0},abs:Math.abs,min:Math.min,max:Math.max,
  constrain:(x,a,b)=>Math.min(b,Math.max(a,x)),map:(x,a,b,c,d)=>(x-a)*(d-c)/(b-a)+c,
  random:(a,b)=>b===undefined?Math.floor(Math.random()*a):a+Math.floor(Math.random()*(b-a)),
  Serial:{begin(){},print:x=>log(fmt(x)),println:x=>log(fmt(x)+'\n')}};
 const fn=[];let s=$('#code').value.replace(/#define\s+(\w+)\s+(.+)/g,'const $1 = $2;')
  .replace(/\bB([01]{8})\b/g,'0b$1')
  .replace(/\b(?:const\s+)?(?:int|byte|long|float|bool|boolean)\s+(\w+)\s*\[[^\]]*\]\s*=\s*\{([^}]*)\}/g,'let $1 = [$2]')
  .replace(/\b(const\s+int|unsigned\s+long|unsigned\s+int|int|long|float|byte|bool|boolean)\b(?=\s+\w+\s*(=|;|\[))/g,'let')
  .replace(/\bvoid\s+(\w+)\s*\(([^)]*)\)/g,(m,n,p)=>{fn.push(n);return'async function '+n+'('+p.replace(/\b(?:unsigned\s+)?(?:int|long|float|byte|bool|boolean|char)\s+/g,'')+')'}).replace(/\bdelay\(/g,'await delay(');
 fn.filter(n=>n!='setup'&&n!='loop').forEach(n=>{s=s.replace(new RegExp('(?<!function\\s)\\b'+n+'\\s*\\(','g'),'await '+n+'(')});
 try{const[a,b]=await new AF(...Object.keys(api),s+'\nreturn [typeof setup=="function"?setup:null,typeof loop=="function"?loop:null]')(...Object.values(api));
  if(a)await a();while(!t.stop){if(b)await b();await sleep(0)}}
 catch(e){if(e!==0)log('Fehler: '+e.message+'\n')}};
draw();
