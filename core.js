// 台江潮戰：規則核心（不碰畫面，可在 node 模擬）。調難度改這裡，再跑 sim.mjs
// 座標：照 1626 年古地圖描繪。x 往右是南，y 往上是東，1 單位約等於地圖上 3.3 像素
const cl=(v,a,b)=>Math.min(b,Math.max(a,v));
export const M=(x,y)=>[(x-600)*.3,(700-y)*.3]; // 古地圖像素 → 遊戲座標
const slot=(x,y,z,k)=>{const p=M(x,y);return{x:p[0],y:p[1],z,k}};
export const SLOTS=[slot(796.7,698.3,9.75,'wall'),slot(866.7,705,6.55,'wall'),slot(936.7,698.3,6.55,'wall'),
 slot(706,690,2.2,'front'),slot(528,700,2.2,'front'),slot(440,612,2.2,'front'),slot(318,690,2.2,'front'),slot(332,556,2.2,'front'),
 slot(850,520,-.4,'tide'),slot(790,335,-.4,'tide'),slot(0,0,1.6,'boat'),slot(0,0,1.6,'boat')];
export const ANCHOR=[{n:'內海北側',m:[440,410]},{n:'內海中央',m:[620,350]},{n:'城後淺灘',m:[880,425],shoal:1},{n:'大員水道外',m:[745,850]},{n:'北線尾外',m:[470,860]}].map(a=>({n:a.n,shoal:a.shoal||0,x:M(...a.m)[0],y:M(...a.m)[1]}));
export const N=SLOTS.length;
export const PLACE={wall:{n:'城堡砲位',range:1.25,dmg:1,d:'站得高，射程多 25%，敵船打不到。'},front:{n:'沙洲砲位',range:1,dmg:1.3,d:'傷害多 30%，但會被敵船打到停擺。'},tide:{n:'退潮砲位',range:1.1,dmg:1.8,d:'傷害多 80%，但漲潮時會淹水，完全不能用。'},boat:{n:'砲船',range:1.1,dmg:1.15,d:'兩波之間可以換停泊點。停在淺灘，退潮時會擱淺。'}};
export const ARMS={
 cannon:{n:'重砲',cost:100,dmg:44,rate:3.3,range:62,job:'打大船',d:'一發很痛，但很難打中小船和敵兵。船擱淺時，傷害變 2.5 倍。',
  f:[{n:'長管重砲',d:'射程 +35%，傷害 +70%',dmg:1.7,range:1.35},{n:'開花彈',d:'炸開一片，小船和敵兵也躲不掉',splash:11}]},
 bolt:{n:'火槍隊',cost:70,dmg:7.6,rate:.5,range:54,job:'打小船和敵兵',d:'打得快，但打不太穿大船。打著火的敵人，傷害多八成。',
  f:[{n:'重火槍',d:'大船的船板只擋得住一半',pierce:.5},{n:'排槍齊射',d:'一次打 3 個目標',multi:3}]},
 oil:{n:'火罐',cost:110,dmg:14,rate:4.6,range:58,area:9,life:4.2,job:'燒一整片',d:'丟出火罐，燒著經過的船和敵兵。敵人越擠越有效。',
  f:[{n:'猛火罐',d:'火力 +80%',dmg:1.8},{n:'黏火罐',d:'燒更久，著火的敵人變慢三成',life:1.6,dmg:1.15,sticky:.3}]},
 chain:{n:'攔船索',cost:90,dmg:0,rate:1,range:40,slow:.4,job:'拖慢船，退潮時拖上沙洲',d:'範圍內的船變慢四成，重砲打起來傷害變 1.6 倍。退潮時，會把大船拖上沙洲擱淺。',
  f:[{n:'橫江大索',d:'範圍 +35%，再慢 15%',range:1.35,slow:.15},{n:'帶鉤攔索',d:'被纏住的船會一直受傷',thorn:15}]}};
export const UP=[1,1.6,2.1],UPCOST=[0,.75,1.35];
export const FOES={
 launch:{n:'舢舨',hp:58,arm:0,v:13,L:9,B:3,F:2,gold:9,pts:100,job:'靠岸後放藤牌兵上岸'},
 squad:{n:'藤牌兵',hp:74,arm:0,v:5.6,gold:7,leak:11,pts:80,job:'衝向城堡'},
 fire:{n:'火船',hp:120,arm:0,v:14.5,L:12,B:3.6,F:2.4,gold:16,pts:250,stun:10,leak:9,job:'衝向沙洲砲位和砲船，撞上就爆炸'},
 gunboat:{n:'水艍船',hp:240,arm:6,v:10,L:16,B:4.4,F:3.4,gold:24,pts:400,rate:5,city:2,stun:5,job:'把前線武器打到停擺'},
 cruiser:{n:'大熕船',hp:700,arm:13,v:8.2,L:24,B:6,F:4.6,gold:46,pts:900,rate:4.6,city:4,stun:5,deep:1,job:'吃水深，退潮會擱淺'},
 flagship:{n:'旗艦',hp:3300,arm:18,v:5.8,L:30,B:7.4,F:5.4,gold:0,pts:3000,rate:3.4,city:6,stun:6,deep:1,boss:1,job:'擊沉它就贏了'}};
export const CARDS={
 scope:{n:'望遠鏡',d:'城堡上的武器射程 +15%'},front:{n:'沙洲增援',d:'沙洲和退潮砲位的傷害 +30%'},cast:{n:'精鑄砲彈',d:'重砲傷害 +30%'},load:{n:'熟練砲手',d:'重砲裝填快 25%'},
 crew:{n:'輪流射擊',d:'火槍隊射速 +30%'},fire:{n:'火藥彈',d:'火槍隊打著火的敵人，傷害再 +60%'},pitch:{n:'陳年火油',d:'火罐燒更大片、多燒一半時間'},iron:{n:'粗纜繩',d:'攔船索範圍 +15%，纏住的船被重砲打，傷害變 2.2 倍'},
 smith:{n:'能工巧匠',d:'之後蓋造和升級都便宜 20%'},pay:{n:'商館撥款',d:'立刻多 130 軍費'},mend:{n:'搶修城牆',d:'城防 +30，上限也 +10'},bunker:{n:'沙包掩體',d:'前線武器不再被打到停擺'},loot:{n:'打撈隊',d:'擊沉敵船的軍費 +35%'},mud:{n:'竹刺陷阱',d:'敵兵上岸後走得慢四成'},
 stilts:{n:'高腳砲台',d:'退潮砲位漲潮時也能用'},pilot:{n:'老練領航員',d:'砲船射程 +20%，停淺灘也不會擱淺'},ebb:{n:'看潮人',d:'重砲打擱淺的船，傷害變 3.4 倍'},hulk:{n:'又一艘舊船',d:'多一次沉船堵水道的機會'},
 drill:{n:'加緊操練',d:'所有武器傷害 +10%，可以一直疊加',endless:1}};
const AGAIN=['pay','mend','hulk','drill']; // 無盡模式裡可以重複拿的卡
export const LEVEL={easy:{n:'輕鬆',hp:.4,city:.35,gold:380},normal:{n:'標準',hp:.84,city:.7,gold:320},hard:{n:'困難',hp:1.16,city:.9,gold:300}};
// 擱淺：卡住幾秒後才慢慢拖過去、火槍火罐多痛幾倍、攔船索一次拖住幾秒
export const STUCK={hold:20,soft:1.5,tow:10};
// 無盡模式：第 6 波起，敵人每波耐打多少、每幾波多一群、每幾波一艘旗艦、每幾波淤積換地方
export const ENDLESS={hp:1.24,pack:2,boss:5,silt:3};
export const AIM={first:'最靠近城的',strong:'最耐打的',weak:'快沉的'};
export const LANE=['鹿耳門','大員水道','北線尾'];
// ---------- 路線 ----------
const curve=(pts,n=9)=>{const a=pts.map(p=>M(...p)),o=[];for(let i=0;i<a.length-1;i++){const p0=a[Math.max(0,i-1)],p1=a[i],p2=a[i+1],p3=a[Math.min(a.length-1,i+2)];for(let k=0;k<n;k++){const t=k/n,f=j=>.5*(2*p1[j]+(p2[j]-p0[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t+(3*p1[j]-p0[j]-3*p2[j]+p3[j])*t*t*t);o.push([f(0),f(1)])}}o.push(a[a.length-1]);return o};
const mk=p=>{const s=[0];for(let i=1;i<p.length;i++)s.push(s[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));return{p,s,L:s[s.length-1]}};
export const ROUTES=[mk(curve([[250,1130],[258,960],[262,790],[255,690],[245,620],[260,545],[300,462],[400,440],[520,455],[640,490],[745,575]])),
 mk(curve([[760,1180],[660,1030],[618,900],[617,760],[620,660],[650,600]])),mk(curve([[430,1160],[400,1000],[385,860],[390,775]]))];
export const WALKS=[mk(curve([[765,592],[830,612],[868,636],[872,668]])),mk(curve([[668,618],[700,658],[752,684],[790,690]])),mk(curve([[392,738],[430,680],[490,650],[548,668],[610,676],[680,680],[745,690],[790,692]]))];
export const FERRY=[548,680].map(x=>M(x,0)[0]); // 北線尾敵兵渡過大員水道的那一段
const dAt=(r,y)=>{for(let i=0;i<r.p.length;i++)if(r.p[i][1]>=M(0,y)[1])return r.s[i];return r.L};
export const SHOALS=[[dAt(ROUTES[0],745),dAt(ROUTES[0],490)],[dAt(ROUTES[1],790),dAt(ROUTES[1],690)]]; // 大船會擱淺的範圍
export function at(r,d){const{p,s,L}=r;d=cl(d,0,L);let i=1;while(i<s.length-1&&s[i]<d)i++;const k=(d-s[i-1])/(s[i]-s[i-1]||1),a=p[i-1],b=p[i];return[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,Math.atan2(b[1]-a[1],b[0]-a[0])]}
// ---------- 亂數（存在狀態裡，模擬可重現） ----------
const rng=S=>{S.r=(S.r+0x6D2B79F5)|0;let t=Math.imul(S.r^S.r>>>15,1|S.r);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296};
const pick=(S,a)=>a[Math.floor(rng(S)*a.length)],shuffle=(S,a)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng(S)*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
// ---------- 每波：敵人與潮汐 ----------
export const THEMES={swarm:'舢舨大軍',boats:'水艍突擊',fire:'火船夜襲',steel:'大熕壓境',mixed:'水陸並進',boss:'旗艦總攻'};
function plan(S,k){const more=Math.max(0,k-4),boss=k%ENDLESS.boss===4;if(more)k=boss?4:pick(S,[2,3,3]); // 無盡模式沿用前面幾波的陣形，再加碼
 const big=shuffle(S,[0,1]),ln=shuffle(S,[0,1,2]),q=[],put=(t,type,l)=>q.push({t,type,l}),row=(t0,gap,n,l)=>{for(let i=0;i<n;i++)put(t0+i*gap,'launch',l)};let th;if(k>1&&rng(S)<.4)big.sort(); // 大船比較常走鹿耳門（七成），才常看到擱淺
 const[a,b]=big,c=ln[0],d=ln[1];
 if(k===0){th='swarm';row(0,3.4,3,c);row(11,2.6,3,c)}
 else if(k===1){th=S.th2=pick(S,['swarm','boats','fire']);if(th==='swarm'){row(0,2.1,6,c);row(9,2.3,5,d)}else if(th==='boats'){put(0,'gunboat',a);row(4,2.6,5,c);put(12,'gunboat',pick(S,big))}else{row(0,2.4,6,c);put(5,'fire',a);put(9,'fire',a);put(14,'fire',b)}}
 else if(k===2){th=pick(S,['steel','mixed',S.th2==='boats'?'fire':'boats']);
  if(th==='steel'){put(0,'cruiser',a);put(9,'cruiser',pick(S,big));row(6,2.6,5,2)}
  else if(th==='mixed'){put(0,'cruiser',a);put(8,'gunboat',b);row(3,2.1,8,2)}
  else if(th==='fire'){row(0,1.9,8,c);put(4,'fire',a);put(7,'fire',a);put(11,'fire',b);put(15,'fire',b);put(8,'gunboat',a)}
  else{put(0,'gunboat',a);put(4,'gunboat',b);put(11,'gunboat',a);row(6,2.2,7,d)}}
 else if(k===3){th=pick(S,['steel','mixed','swarm']);
  if(th==='steel'){put(0,'cruiser',a);put(6,'cruiser',b);put(13,'cruiser',a);row(5,2.2,7,2);put(15,'fire',b)}
  else if(th==='mixed'){put(0,'cruiser',a);put(8,'gunboat',b);put(13,'gunboat',a);put(10,'fire',b);row(4,1.9,10,2)}
  else{row(0,1.5,11,c);row(6,1.6,10,d);put(3,'cruiser',a);put(11,'gunboat',b)}}
 else{th='boss';put(2,'flagship',a);const e=pick(S,[0,1,2]);if(e===0){put(0,'gunboat',b);put(12,'cruiser',b);row(8,2,9,2)}else if(e===1){row(0,1.6,10,2);row(14,1.7,9,b);put(9,'gunboat',a);put(16,'fire',b)}else{put(0,'cruiser',b);put(10,'gunboat',a);put(18,'fire',b);row(6,2.2,7,2)}}
 // 無盡模式加碼：每兩波多一群，隨機插在後面
 for(let i=0;i<Math.min(9,Math.ceil(more/ENDLESS.pack));i++){const t=4+rng(S)*(12+i*2),g=pick(S,['launch','gunboat','cruiser','fire']);if(g==='launch')row(t,1.8,5,pick(S,[0,1,2]));else if(g==='fire'){const l=pick(S,big);put(t,'fire',l);put(t+3,'fire',l)}else put(t,g,pick(S,big))}
 // 淤積：第 3 波後有一條水道變淺。鹿耳門淤淺時，大船改走大員水道
 if(S.silt===0)for(const e of q)if(FOES[e.type].deep&&e.l===0)e.l=1;
 q.sort((x,y)=>x.t-y.t);
 // 有大船的波次，七成五會安排它開到淺灘附近時正好退潮：可能剛退，也可能退到一半又漲
 const big1=k>1&&q.find(e=>FOES[e.type].deep),when=big1?big1.t+SHOALS[big1.l][0]/FOES[big1.type].v:0,luck=big1?rng(S):1;
 if(luck<.5)return{th,q,tide:1,turn:Math.max(8,Math.round(when-1-rng(S)*3)),spring:0};
 if(luck<.75)return{th,q,tide:0,turn:Math.round(when+10+rng(S)*5),spring:rng(S)<.45?1:0};
 const kind=k===0?0:k===4?pick(S,[1,2,2]):pick(S,[1,1,2,2,3]);// 0 一直漲 1 漲轉退 2 退轉漲 3 一直退
 return{th,q,tide:kind===0||kind===1?1:0,turn:kind===1||kind===2?Math.round(16+rng(S)*12):0,spring:k>1&&(kind===2)&&rng(S)<.45?1:0}}
export const lanesNow=S=>S.wave.q.map(e=>S.block>=0&&e.l===S.block?{...e,l:1-S.block}:e);
export const forecast=S=>{const o={};for(const e of lanesNow(S)){const k=e.l;(o[k]=o[k]||{})[e.type]=(o[k][e.type]||0)+1}return o};
// ---------- 狀態 ----------
export function fresh(seed,level='normal'){const S={r:seed|0,seed,level,t:0,wt:0,w:0,ph:'prep',gold:LEVEL[level].gold,hp:100,max:100,id:1,tw:Array(N).fill(null),ship:[1,3],foes:[],shots:[],zones:[],cards:[],offer:null,ev:[],score:0,sunk:0,retry:0,harm:{},aground:0,res:null,silt:-1,hulks:2,block:-1,tide:1};S.wave=plan(S,0);S.tide=S.wave.tide;return S}
export const has=(S,c)=>S.cards.includes(c);
export const pos=(S,i)=>SLOTS[i].k==='boat'?{...SLOTS[i],...ANCHOR[S.ship[i-N+2]],k:'boat'}:SLOTS[i];
export const low=S=>S.tide<.5;
export const wet=(S,i,lo=low(S))=>{const p=pos(S,i);return p.k==='tide'?!lo&&!has(S,'stilts'):p.k==='boat'?lo&&!!p.shoal&&!has(S,'pilot'):false}; // 這個砲位現在被潮汐停用
export const shallow=(S,l)=>l===0||S.silt===l;
export const price=(S,c)=>Math.round(c*(has(S,'smith')?.8:1)/5)*5;
export const MORE=.5;
export const buildCost=(S,a)=>price(S,ARMS[a].cost*(1+MORE*S.tw.filter(t=>t&&t.a===a).length));
export const upCost=(S,t)=>t.lv>=3?0:price(S,ARMS[t.a].cost*UPCOST[t.lv]);
export const refund=(S,t)=>Math.round(t.paid*(S.ph==='prep'?1:.6));
export function stat(S,t){const k=SLOTS[t.i].k,A=ARMS[t.a],f=t.lv>2?A.f[t.fork]:{},P=PLACE[k];const o={range:A.range*P.range*(f.range||1),dmg:A.dmg*UP[t.lv-1]*P.dmg*(f.dmg||1)*(1+.1*S.cards.filter(c=>c==='drill').length),rate:A.rate,splash:f.splash||0,pierce:f.pierce||0,multi:f.multi||1,area:A.area||0,life:(A.life||0)*(f.life||1),sticky:f.sticky||0,slow:(A.slow||0)+(f.slow||0)+(t.a==='chain'?(t.lv-1)*.07:0),thorn:(f.thorn||0)*P.dmg};
 if(k==='wall'&&has(S,'scope'))o.range*=1.15;if(k==='boat'&&has(S,'pilot'))o.range*=1.2;if((k==='front'||k==='tide')&&has(S,'front')){o.dmg*=1.3;o.thorn*=1.3}
 if(t.a==='cannon'){if(has(S,'cast'))o.dmg*=1.3;if(has(S,'load'))o.rate*=.75}if(t.a==='bolt'&&has(S,'crew'))o.rate/=1.3;
 if(t.a==='oil'&&has(S,'pitch')){o.area*=1.2;o.life*=1.5}if(t.a==='chain'&&has(S,'iron'))o.range*=1.15;return o}
export function build(S,i,a){const c=buildCost(S,a);if(S.tw[i]||S.gold<c||S.res)return false;S.gold-=c;S.tw[i]={i,a,lv:1,fork:-1,re:.4,stun:0,paid:c,aim:'first',yaw:-Math.PI/2,n:0};S.ev.push({e:'build',i});return true}
export function upgrade(S,i,fork=0){const t=S.tw[i];if(!t||t.lv>2)return false;const c=upCost(S,t);if(S.gold<c)return false;S.gold-=c;t.paid+=c;t.lv++;if(t.lv===3)t.fork=fork;S.ev.push({e:'up',i});return true}
export function sell(S,i){const t=S.tw[i];if(!t)return false;S.gold+=refund(S,t);S.tw[i]=null;S.ev.push({e:'sell',i});return true}
export function sail(S,i,a){const j=i-N+2;if(S.ph!=='prep'||j<0||S.ship.includes(a))return false;S.ship[j]=a;S.ev.push({e:'sail',i});return true}
export function sink(S,l){if(S.ph!=='prep'||l>1)return false;if(S.block===l){S.block=-1;S.hulks++;return true}if(S.block<0&&S.hulks<1)return false;if(S.block<0)S.hulks--;S.block=l;S.ev.push({e:'sink',l});return true}
export function go(S){if(S.ph!=='prep')return;S.ph='fight';S.wt=0;S.q=S.wave.q.map(e=>({...e}));S.floated=0;S.harm={};S.ev.push({e:'wave'})}
export function choose(S,c){if(S.ph!=='card')return;S.cards.push(c);if(c==='pay')S.gold+=130;if(c==='hulk')S.hulks++;if(c==='mend'){S.max+=10;S.hp=Math.min(S.max,S.hp+30)}S.offer=null;S.ph='prep'}
// ---------- 一步 ----------
function spawn(S,type,l,d=0){const D=FOES[type],h=D.hp*LEVEL[S.level].hp*ENDLESS.hp**Math.max(0,S.w-4);const e={id:S.id++,type,l,d,hp:h,max:h,ft:2+rng(S)*2,off:type==='launch'?(rng(S)<.5?-1:1)*(1+rng(S)*(l===0?2.2:5)):0,burn:0,sl:0,ch:0,ag:0,x:0,y:0,h:0,hold:false};place(e);S.foes.push(e);return e}
function place(e){const w=e.type==='squad',r=(w?WALKS:ROUTES)[e.l],[x,y,h]=at(r,e.d),k=w?0:e.off*cl((r.L-e.d)/30,.12,1);e.x=x-Math.sin(h)*k;e.y=y+Math.cos(h)*k;e.h=h}
const togo=e=>e.type==='squad'?WALKS[e.l].L-e.d:200+ROUTES[e.l].L-e.d;
export function hurt(S,e,n,arm){if(e.dead)return;const D=FOES[e.type];if(arm)n=Math.max(n*.12,n-D.arm*arm);e.hp-=n;if(e.hp<=0){e.dead=1;const g=Math.round(D.gold*(has(S,'loot')&&e.type!=='squad'?1.35:1));S.gold+=g;S.score+=D.pts;if(e.type!=='squad')S.sunk++;S.ev.push({e:'die',id:e.id,x:e.x,y:e.y,h:e.h,type:e.type,g});if(D.boss&&!S.endless)end(S,'win')}}
function end(S,r){if(S.res)return;S.res=r;S.ph='end';if(r==='win')S.score+=Math.round(S.hp)*40;S.ev.push({e:r})}
function city(S,n,type,l){n*=LEVEL[S.level].city;const k=type+l;S.harm[k]=S.harm[k]||{type,l,n:0};S.harm[k].n+=n;S.hp=Math.max(0,S.hp-n);S.ev.push({e:'city',n});if(S.hp<=0)end(S,'lose')}
const active=(S,t)=>t.stun<=0&&!wet(S,t.i);
export function step(S,dt){if(S.ph!=='fight')return;S.t+=dt;S.wt+=dt;const W=S.wave;
 // 潮汐：轉潮時用 5 秒慢慢變
 const goal=W.turn&&S.wt>=W.turn?1-W.tide:W.tide,was=low(S);S.tide+=cl(goal-S.tide,-dt/5,dt/5);if(low(S)!==was)S.ev.push({e:'tide',low:low(S)});
 if(S.block>=0&&W.spring&&!low(S)&&!S.floated){S.floated=1;S.ev.push({e:'float',l:S.block})}
 while(S.q.length&&S.q[0].t<=S.wt){const q=S.q.shift(),l=S.block===q.l&&!S.floated?1-q.l:q.l;spawn(S,q.type,l);S.ev.push({e:'spawn',type:q.type})}
 const ch=S.tw.filter(t=>t&&t.a==='chain'&&active(S,t)).map(t=>[pos(S,t.i),stat(S,t),t.i]);
 for(const e of S.foes){e.ch=0;e.sl=0;if(e.type!=='squad')for(const[p,s,i]of ch)if(Math.hypot(p.x-e.x,p.y-e.y)<s.range){e.ch=1;if(!e.tow)e.by=i;e.sl=Math.max(e.sl,s.slow);if(s.thorn)hurt(S,e,s.thorn*dt)}if(e.burn>0)e.burn-=dt}
 for(const z of S.zones){z.t-=dt;for(const e of S.foes)if(!e.dead&&Math.hypot(z.x-e.x,z.y-e.y)<z.r+(FOES[e.type].L||0)*.3){hurt(S,e,z.dmg*dt*(FOES[e.type].city?.42:1)*(e.ag?STUCK.soft:1));e.burn=.6;if(z.sticky)e.sl=Math.max(e.sl,z.sticky)}}S.zones=S.zones.filter(z=>z.t>0);
 for(const e of S.foes){if(e.dead)continue;const D=FOES[e.type];let v=D.v*(1-(D.boss?e.sl*.6:e.sl));
  if(e.type==='squad'){if(has(S,'mud'))v*=.6;if(e.l!==1)v*=low(S)?1.25:.8;e.d+=v*dt;if(e.d>=WALKS[e.l].L){e.dead=1;city(S,D.leak,e.type,e.l);S.ev.push({e:'leak',x:e.x,y:e.y,id:e.id})}place(e);continue}
  const R=ROUTES[e.l].L;
  // 擱淺：大船退潮時卡在淺水；或是被攔船索纏住，拖上旁邊的沙洲（哪條水道都行，每艘一次）。漲潮就脫困，擱淺時不能開砲
  if(D.deep){const z=SHOALS[e.l],inz=e.d>z[0]&&e.d<z[1],dry=low(S),run=!e.ag;
   if(dry&&e.ch&&!e.tow&&run)e.tow=.01;
   const tow=dry&&e.tow>0&&e.tow<STUCK.tow;
   if(tow||inz&&dry&&shallow(S,e.l)){if(run){S.aground++;S.ev.push({e:'ground',id:e.id,x:e.x,y:e.y,tow:tow?1:0})}e.ag+=dt;v*=tow||e.ag<STUCK.hold?0:.3}else{e.ag=0;if(inz&&dry)v*=.55}
   if(tow){e.tow+=dt;const p=pos(S,e.by),side=(p.y-e.y)*Math.cos(e.h)-(p.x-e.x)*Math.sin(e.h);e.off+=cl((side<0?-5:5)-e.off,-dt*4,dt*4)}else{if(e.tow>0)e.tow=STUCK.tow;e.off+=cl(-e.off,-dt*2,dt*2)}}
  if(e.type==='fire'){e.d+=v*dt;place(e);let hit=-1,bd=13;for(const t of S.tw)if(t&&SLOTS[t.i].k!=='wall'&&t.stun<=0&&!(SLOTS[t.i].k==='tide'&&wet(S,t.i))&&!has(S,'bunker')){const p=pos(S,t.i),q=Math.hypot(p.x-e.x,p.y-e.y);if(q<bd+(p.k==='boat'?5:0)){bd=q;hit=t.i}}
   if(hit>=0||e.d>=R){e.dead=1;S.ev.push({e:'blast',id:e.id,x:e.x,y:e.y});if(hit>=0){S.tw[hit].stun=D.stun;S.ev.push({e:'stun',i:hit})}else city(S,D.leak,e.type,e.l)}continue}
  if(e.type==='launch'){if(e.l===2&&!low(S))v*=1.15;e.d+=v*dt;if(e.d>=R){e.dead=1;S.ev.push({e:'land',id:e.id,l:e.l});const q=spawn(S,'squad',e.l);q.hp=q.max*cl(e.hp/e.max+.25,0,1)}}
  else{let lim=R-D.L*.35;for(const o of S.foes)if(o!==e&&!o.dead&&o.l===e.l&&FOES[o.type].city&&o.d>e.d)lim=Math.min(lim,o.d-(D.L+FOES[o.type].L)/2-3);e.hold=e.d>=lim-.5;if(e.hold)e.ht=(e.ht||0)+dt;if(!e.hold)e.d=Math.min(lim,e.d+v*dt);
   if(e.d>R*.25&&!e.ag){e.ft-=dt;if(e.ft<=0&&!S.res){e.ft=D.rate*(.9+rng(S)*.2)/(1+(e.ht||0)/22);const T=has(S,'bunker')?[]:S.tw.filter(t=>t&&SLOTS[t.i].k!=='wall'&&active(S,t)).map(t=>[t,pos(S,t.i)]).filter(([,p])=>Math.hypot(p.x-e.x,p.y-e.y)<64);
     if(T.length&&(!e.hold||rng(S)<.4)){T.sort((a,b)=>Math.hypot(a[1].x-e.x,a[1].y-e.y)-Math.hypot(b[1].x-e.x,b[1].y-e.y));const[t,p]=T[0];S.shots.push({k:'foe',x0:e.x,y0:e.y,z0:D.F,x:p.x,y:p.y,z:p.z+1,t:0,T:1.7,tw:t.i,stun:D.stun});S.ev.push({e:'foefire',id:e.id,x:e.x,y:e.y})}
     else if(e.hold){const c=M(872,680);S.shots.push({k:'foe',x0:e.x,y0:e.y,z0:D.F,x:c[0]+(rng(S)*2-1)*22,y:c[1]+(rng(S)*2-1)*6,z:4+rng(S)*4,t:0,T:1.9,city:D.city,type:e.type,l:e.l});S.ev.push({e:'foefire',id:e.id,x:e.x,y:e.y})}}}
   if(D.boss){e.sp=(e.sp||9)-dt;if(e.sp<=0&&!S.res){e.sp=11;spawn(S,'launch',pick(S,[1,2]))}}}
  place(e)}
 // 武器
 for(const t of S.tw){if(!t)continue;if(t.stun>0){t.stun-=dt;continue}if(t.a==='chain'||wet(S,t.i))continue;if(t.re>0){t.re-=dt;if(t.re>0)continue}
  const p=pos(S,t.i),s=stat(S,t),c=S.foes.filter(e=>!e.dead&&Math.hypot(e.x-p.x,e.y-p.y)<s.range+(FOES[e.type].L||0)*.2);if(!c.length){t.re=0;continue}
  const key=t.aim==='first'?togo:t.aim==='strong'?e=>-e.hp:e=>e.hp;c.sort((a,b)=>key(a)-key(b));t.re=s.rate;t.n++;
  for(const e of c.slice(0,s.multi)){const d=Math.hypot(e.x-p.x,e.y-p.y),T=t.a==='bolt'?d/110:t.a==='oil'?.9+d/90:.3+d/95;let x=e.x,y=e.y;if(t.a==='oil'&&!e.hold){const q={type:e.type,l:e.l,off:e.off,d:e.d+(e.ag?0:FOES[e.type].v*(1-e.sl)*T)};place(q);x=q.x;y=q.y}
   t.yaw=Math.atan2(y-p.y,x-p.x);S.shots.push({k:t.a,x0:p.x,y0:p.y,z0:p.z+1.5,x,y,z:e.type==='squad'?3:1.5,t:0,T,to:e.id,dmg:s.dmg,sp:s.splash,pc:s.pierce,r:s.area,life:s.life,sticky:s.sticky});S.ev.push({e:'fire',i:t.i,a:t.a,yaw:t.yaw})}}
 for(const b of S.shots){b.t+=dt;if(b.to&&b.k!=='oil'){const e=S.foes.find(e=>e.id===b.to);if(e){b.x=e.x;b.y=e.y}}if(b.t<b.T)continue;b.dead=1;
  if(b.k==='foe'){if(b.tw!==undefined){const t=S.tw[b.tw];if(t)t.stun=b.stun;S.ev.push({e:'stun',i:b.tw})}else{S.ev.push({e:'wallhit',x:b.x,y:b.y,z:b.z});city(S,b.city,b.type,b.l)}continue}
  if(b.k==='oil'){S.zones.push({id:S.id++,x:b.x,y:b.y,r:b.r,t:b.life,dmg:b.dmg,sticky:b.sticky});S.ev.push({e:'oil',x:b.x,y:b.y,r:b.r});continue}
  const e=S.foes.find(e=>e.id===b.to&&!e.dead);let hit=e?[e]:[];if(b.sp)hit=S.foes.filter(o=>!o.dead&&(o===e||Math.hypot(o.x-b.x,o.y-b.y)<b.sp+(FOES[o.type].L||0)*.25));
  for(const o of hit){let n=b.dmg*(o===e?1:.75);if(b.k==='cannon'){const m=Math.max(o.ag?has(S,'ebb')?3.4:2.5:1,o.ch?has(S,'iron')?2.2:1.6:1);n*=m;if(!FOES[o.type].city)n*=b.sp?.55:.25;hurt(S,o,n,o.ag?0:1)}else{if(o.burn>0)n*=has(S,'fire')?2.5:1.8;if(o.ag)n*=STUCK.soft;hurt(S,o,n,o.ag?0:1-b.pc)}}
  S.ev.push({e:'hit',k:b.k,x:b.x,y:b.y,z:b.z,sp:b.sp,n:hit.length,x2:e&&e.ag?1:0})}
 S.shots=S.shots.filter(b=>!b.dead);S.foes=S.foes.filter(e=>!e.dead);
 if(!S.res&&!S.q.length&&!S.foes.length)clear(S)}
// 一波打完：發軍費、抽卡、排下一波
function clear(S){S.zones=[];S.shots=[];for(const t of S.tw)if(t)t.stun=0;const b=90+S.w*25;S.gold+=b;S.w++;S.block=-1;if(S.w>=3&&(S.w-3)%ENDLESS.silt===0)S.silt=S.w===3?(rng(S)<.5?0:1):1-S.silt;
 S.wave=plan(S,S.w);S.tide=S.wave.tide;const ok=c=>(S.endless||!CARDS[c].endless)&&(!has(S,c)||S.endless&&AGAIN.includes(c))&&!(c==='mend'&&S.hp>=S.max);
 S.offer=shuffle(S,Object.keys(CARDS).filter(ok)).slice(0,3);S.ph='card';S.ev.push({e:'clear',g:b})}
// 守住五波後接著守：剩下的敵人退走，直接進下一波
export function carryOn(S){if(S.res!=='win')return false;S.res=null;S.endless=1;S.foes=[];S.q=[];clear(S);S.ev=[];return true}
export const stars=S=>S.res!=='win'?0:Math.min(S.retry?2:3,1+(S.hp>=50)+(S.hp>=85)); // 重試過的局最多兩顆
// 這一波傷城堡最重的敵人：哪一種、哪條水道、占幾成
export const blame=S=>{const a=Object.values(S.harm).sort((x,y)=>y.n-x.n),t=a.reduce((s,h)=>s+h.n,0);return a.length?{type:a[0].type,l:a[0].l,part:a[0].n/t}:null};
