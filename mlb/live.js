/* My GM: MLB. Watch a game: players on the diamond, 1x 2x 4x speed, the box score beside it, and calls you can make yourself.
   It follows the NFL game screen. sim.js decides what happens at-bat by at-bat. Everything here is how it looks and reads:
   where a ball was hit and who caught it is drawn from the event's own seed, so a replay always looks the same.
   Distances are in feet: home plate is 0,0 and y runs out to center field. */
(function(){
"use strict";
const M=MLB,D=MLB_DATA,G0=MLBGM,{esc,logo,lum,con,inkOn}=G0,$=(s,e)=>(e||box).querySelector(s);
const box=document.createElement("div");box.id="gday";box.hidden=true;box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-labelledby","gd-h");box.innerHTML='<div class="gd"></div>';document.body.appendChild(box);
let V=null,PT=null,SP=1,CM="big";
try{SP=+localStorage.getItem("mlb-speed")||1;CM=/^(none|all)$/.test(localStorage.getItem("mlb-call"))?localStorage.getItem("mlb-call"):"big"}catch(e){}
const keep=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const S=()=>G0.S,P=id=>S().players[id]||{id,n:"A former player",pos:["?"],ovr:0},T=id=>S().meta[id],full=id=>(T(id).city+" "+T(id).name).trim();
const ord=n=>n+(n%100>10&&n%100<14?"th":["th","st","nd","rd"][n%10]||"th"),pl=(n,w)=>n+" "+w+(n===1?"":"s"),ip=o=>Math.floor(o/3)+"."+o%3,cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const last=id=>{const w=P(id).n.replace(/ (Jr\.|Sr\.|II|III|IV)$/,"").split(" ");return w.slice(1).join(" ")||w[0]};
function rng(k){let h=2166136261;for(const c of String(k))h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=(h+0x6D2B79F5)|0;let t=Math.imul(h^h>>>15,h|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
const wpick=(r,L)=>{let u=r()*L.reduce((n,x)=>n+x[1],0);for(const x of L)if((u-=x[1])<=0)return x[0];return L[0][0]};
const HAND={};D.players.forEach(o=>{if(o.bt)HAND[o.n]=o.bt});
const bats=(id,pit)=>{const h=(P(id).bt||HAND[P(id).n]||"RR")[0];return h==="S"?((P(pit).bt||HAND[P(pit).n]||"RR")[1]==="L"?"R":"L"):h};

/* ---------- the field ---------- */
const BAG=[[0,0],[63.6,63.6],[0,127.3],[-63.6,63.6],[0,0]];
const SPOT={P:[0,59],C:[0,-11],"1B":[62,92],"2B":[36,140],SS:[-36,140],"3B":[-64,90],LF:[-155,232],CF:[0,305],RF:[155,232]};
const NAME={P:"pitcher",C:"catcher","1B":"first",'2B':"second",SS:"short","3B":"third",LF:"left field",CF:"center field",RF:"right field"},FULL={P:"Pitcher",C:"Catcher","1B":"First base","2B":"Second base",SS:"Shortstop","3B":"Third base",LF:"Left field",CF:"Center field",RF:"Right field",B:"At bat",R:"On base"};
const fence=a=>330+70*Math.cos(2*a),at=(a,d)=>[Math.sin(a)*d,Math.cos(a)*d],far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

/* ---------- the game as a list of moments ---------- */
/* g is a finished game with its log, or L a game being played */
function make(g,L){
  const m=L?L.m:g,s=S(),G={ab:[m.v,m.h],L:L||null,g:L?null:g,E:[],lu:L?L.lu:g.lu,seen:0,key:[s.year,m.v,m.h,L?L.rec.seed:(g.day==null?g.po:g.day)].join("|"),title:L?(m.po?M.RN[s.ps.round]+", game "+m.n:"Game "+(s.day+1)):g.po?g.po:"Game "+(g.day+1),u:m.v===s.team?0:m.h===s.team?1:-1};
  G.log=L?L.log:g.log||null;if(G.log){G.edge=G.lu.edge||0;G.wp0=win(1,0,0,[0,0,0],0,G.edge)}grow(G);return G}
/* Add what has been played since the last look, with words, win chance and the breaks between half innings */
function grow(G){
  if(!G.log)return;const over=G.L?G.L.over:G.g;
  for(;G.seen<G.log.length;G.seen++){
    const e=Object.assign({},G.log[G.seen]);e.i=G.E.length;e.pts=e.rs?e.rs.length:0;e.was=e.i?G.E[e.i-1].wp:G.wp0;const r=rng(G.key+"|"+G.seen);
    e.play=how(e,G,r);tell(e,G,r);if(e.q2==null){e.q2=e.q;e.u2=e.u}
    e.wp=e.u2>=3?win(e.o?e.t+1:e.t,1-e.o,0,[0,0,0],e.sc[1]-e.sc[0],G.edge):win(e.t,e.o,e.u2,e.q2,e.sc[1]-e.sc[0],G.edge);
    const fin=over&&G.seen===G.log.length-1;if(fin)e.wp=e.sc[1]>e.sc[0]?1:0;
    e.big=!!(e.pts||e.r==="hr"||e.r==="dp"||Math.abs(e.wp-e.was)>.07||e.u2>=3&&e.q.some(Boolean)&&e.k==="pa"&&e.t>5);
    G.E.push(e);
    if(e.u2>=3||fin)G.E.push({k:"end",i:G.E.length,t:e.t,o:e.o,u:e.u2,u2:e.u2,q:[0,0,0],q2:[0,0,0],sc:e.sc,wp:e.wp,was:e.wp,pts:0,big:!!fin,fin:fin?1:0,p:e.p,tx:fin?"":`${e.o?"End":"Middle"} of the ${ord(e.t)}. ${line(G,e.sc)}.`,bn:fin?"Final":(e.o?"End":"Middle")+" of the "+ord(e.t)});
  }}
const line=(G,sc)=>sc[0]===sc[1]?`Tied at ${sc[0]}`:`${T(G.ab[sc[0]>sc[1]?0:1]).name} ${Math.max(...sc)}, ${T(G.ab[sc[0]>sc[1]?1:0]).name} ${Math.min(...sc)}`;
/* The home team's chance to win. d is its lead; each half inning left adds about a run of spread */
const RE=[.5,.27,.1],ON=[[.4,.27,.13],[.65,.43,.22],[.85,.67,.26]];
function win(t,o,u,q,d,edge){
  const n=Math.max(9,t),left=(n-t)*2+(o?0:1);if(o&&t>=9&&d>0)return 1;if(!o&&t>9&&u===0&&!q.some(Boolean)&&d)return d>0?1:0;
  let re=RE[u]||0;q.forEach((x,i)=>{if(x)re+=ON[i][u]||0});
  const m=d+(o?1:-1)*re+(o?left*.5*0:.5)+edge*(left+1)/18+(o?0:-.02),v=1.9*left+(o?1.3:1.1)*(3-u)/2+.5,z=m/Math.sqrt(v),x=1/(1+Math.exp(-1.65*z));
  return Math.max(.004,Math.min(.996,x))}

/* What kind of ball was hit, where, and who handled it */
function how(e,G,r){
  if(e.k!=="pa")return null;const D2=G.lu.bats[1-e.o],who=q=>q==="P"?e.p:(D2.find(x=>x[1]===q)||[0])[0],spot=(q,dx,dy)=>[SPOT[q][0]+(r()-.5)*dx,SPOT[q][1]+(r()-.5)*dy],h={who};
  h.ct=e.r==="k"?[Math.floor(r()*4),2]:e.r==="bb"?[3,Math.floor(r()*3)]:e.r==="ibb"?[3,0]:[Math.floor(r()*4),Math.floor(r()*3)];
  if(e.r==="k"){h.look=r()<.24;return h}if(e.r==="bb"||e.r==="ibb")return h;
  const of=a=>a<-.26?"LF":a>.26?"RF":"CF";
  if(e.r==="hr"){h.a=(r()-.5)*1.42;h.d=Math.round(fence(h.a)+14+r()*r()*85);h.q=of(h.a);h.to=at(h.a,h.d);return h}
  if(e.r==="x"){h.a=wpick(r,[[-.71,3],[-.36,4],[.36,4],[.71,3]])+(r()-.5)*.1;h.to=at(h.a,Math.min(fence(h.a)-6,300+r()*75));h.q=of(h.a);h.wall=far(h.to,[0,0])>fence(h.a)-22;return h}
  if(e.r==="s"){h.ty=wpick(r,[["ground",4],["line",5],["bloop",2]]);h.a=wpick(r,[[-.62,2],[-.4,3],[-.05,3],[.1,2],[.4,3],[.62,2]])+(r()-.5)*.08;h.to=at(h.a,h.ty==="bloop"?178+r()*18:205+r()*45);h.q=of(h.a);return h}
  if(e.r[0]==="b"){h.ty=e.r==="bx"?"pop":"bunt";h.q=e.r==="bx"?"C":wpick(r,[["P",4],["3B",3],["C",2],["1B",2]]);h.to=e.r==="bx"?[(r()-.5)*24,14+r()*12]:h.q==="P"?[(r()-.5)*20,36]:h.q==="C"?[(r()-.5)*14,14]:[h.q==="3B"?-26:26,38+r()*10];return h}
  if(e.r==="dp"){h.ty="ground";h.q=wpick(r,[["SS",5],["2B",4],["3B",3],["P",1]]);h.to=spot(h.q,h.q==="P"?8:26,14);h.via=h.q==="2B"?"SS":h.q==="SS"||h.q==="3B"?"2B":"SS";return h}
  /* an out: the runners decide whether it can have been on the ground */
  const hold=e.u2<3&&e.q[0]&&e.q2[0]===e.q[0],up=e.u2<3&&e.q[1]&&e.q2[2]===e.q[1];
  h.ty=e.pts?"fly":hold?wpick(r,[["fly",6],["pop",2],["line",1.4]]):up?"ground":wpick(r,[["ground",50],["fly",35],["pop",9],["line",8]]);
  if(h.ty==="ground"){h.q=up?wpick(r,[["2B",3],["1B",2]]):wpick(r,[["SS",30],["2B",27],["3B",21],["1B",13],["P",9]]);h.to=spot(h.q,h.q==="P"?8:34,16);h.deep=Math.abs(h.to[0]-SPOT[h.q][0])>12}
  else if(h.ty==="fly"){h.q=wpick(r,[["CF",38],["LF",31],["RF",31]]);h.to=spot(h.q,100,110);const a=Math.atan2(h.to[0],h.to[1]),d=Math.min(far(h.to,[0,0]),fence(a)-5);h.to=at(Math.max(-.76,Math.min(.76,a)),e.pts?Math.max(265,d):d);h.wall=d>fence(a)-22}
  else if(h.ty==="pop"){h.q=wpick(r,[["SS",3],["2B",3],["3B",2],["1B",2],["C",1.4]]);h.to=h.q==="C"?[(r()-.5)*50,-14]:spot(h.q,44,40)}
  else{h.q=wpick(r,[["SS",3],["2B",3],["3B",2],["1B",1.5],["CF",2],["LF",1.5],["RF",1.5]]);h.to=spot(h.q,14,10)}
  return h}
const SIDE=a=>a<-.52?"down the left field line":a<-.2?"to left":a<.2?"to center":a<.52?"to right":"down the right field line";
/* The words for it, and the banner */
function tell(e,G,r){
  const b=e.b?P(e.b).n:"",B=e.b?last(e.b):"",h=e.play,f=q=>last(h.who(q)),one=(...a)=>a[Math.floor(r()*a.length)],sc=e.rs||[],home=sc.filter(x=>x!==e.b);
  const runs=()=>{if(!home.length)return"";const L=home.map(last),n=L.length;return" "+(n===1?L[0]+" scores":L.slice(0,-1).join(", ")+" and "+L[n-1]+" score")+"."},tail=()=>e.pts?` ${line(G,e.sc)}.`:"";
  if(e.k==="pc"){e.tx=`${P(e.p).n} comes in to pitch for the ${T(G.ab[1-e.o]).name}, replacing ${last(e.x)}.`;e.bn="New pitcher";return}
  if(e.k==="sb"){e.tx=`${b} steals ${e.f?"third":"second"}.`;e.bn="Stolen base";return}
  if(e.k==="cs"){e.tx=`${b} is thrown out trying to steal ${e.f?"third":"second"}.`;e.bn="Caught stealing";return}
  let t="";
  switch(e.r){
    case"k":t=h.look?`${b} is called out on strikes.`:one(`${b} strikes out swinging.`,`${P(e.p).n} strikes out ${b}.`,`${b} chases strike three.`);e.bn="Strikeout";break;
    case"bb":t=one(`${b} walks.`,`${b} takes ball four.`);e.bn="Walk";break;
    case"ibb":t=`${b} is walked on purpose.`;e.bn="Walk";break;
    case"hr":t=e.pts===4?`Grand slam! ${b} hits it ${h.d} feet ${SIDE(h.a)}.`:one(`${b} homers ${SIDE(h.a)}, ${h.d} feet.`,`Gone! ${b} hits one ${h.d} feet ${SIDE(h.a)}.`,`${b} takes ${last(e.p)} deep ${SIDE(h.a)}, ${h.d} feet.`)+(e.pts>1?` That scores ${e.pts}.`:"");e.bn=e.pts===4?"Grand slam":"Home run";break;
    case"x":t=(h.wall?`${b} doubles off the wall ${SIDE(h.a)}.`:one(`${b} doubles ${SIDE(h.a)}.`,`${b} drives one ${Math.abs(h.a)>.52?SIDE(h.a):"into the gap"} for a double.`));e.bn="Double";break;
    case"s":t=h.ty==="ground"?`${b} grounds a single ${h.a<-.2?"through the left side":h.a<.2?"up the middle":"through the right side"}.`:h.ty==="bloop"?`${b} drops a single into shallow ${NAME[h.q].replace(" field","")}.`:one(`${b} singles ${SIDE(h.a)}.`,`${b} lines a single ${SIDE(h.a)}.`);e.bn="Single";break;
    case"dp":t=`${b} grounds into a double play, ${f(h.q)} to ${f(h.via)} to ${f("1B")}.`;e.bn="Double play";break;
    case"bh":t=`${b} bunts and beats the throw to first.`;e.bn="Bunt single";break;
    case"bu":t=`${b} lays down a bunt and the runners move up.`;break;
    case"bx":t=`${b} pops up the bunt, and ${f("C")} catches it.`;break;
    default:t=h.ty==="ground"?(h.q==="1B"?`${b} grounds out to first.`:one(`${b} grounds out, ${f(h.q)} to ${f("1B")}.`,`${b} grounds out to ${NAME[h.q]}.`)):h.ty==="pop"?`${b} pops out to ${f(h.q)} at ${NAME[h.q].replace("catcher","the plate")}.`:h.ty==="line"?`${b} lines out to ${f(h.q)}.`:e.pts?`${b} hits a sacrifice fly to ${NAME[h.q].replace(" field","")}.`:h.wall?`${b} hits it deep, and ${f(h.q)} catches it at the wall.`:one(`${b} flies out to ${NAME[h.q].replace(" field","")}.`,`${b} flies out to ${f(h.q)} in ${NAME[h.q].replace(" field","")}.`)}
  if(e.r!=="hr")t+=runs();if(e.pts&&e.r!=="hr")e.bn=e.pts===1?"Run scores":e.pts+" runs score";e.tx=t+tail()}
/* Everyone's line up to moment n */
function upTo(G,n){
  const X={},own={},tm=[0,1].map(()=>({h:0,x:0,hr:0,bb:0,k:0,lob:0,sb:0,risp:[0,0]})),inn=[[],[]];
  const bt=(id,o)=>X[id]||(X[id]={id,o,ab:0,r:0,h:0,x:0,hr:0,rbi:0,bb:0,k:0,sb:0}),pt=(id,o)=>X["p"+id]||(X["p"+id]={id,o,p:1,o3:0,h:0,er:0,hr:0,bb:0,k:0});
  if(G.lu){G.lu.bats.forEach((L,o)=>L.forEach(x=>{bt(x[0],o).q=x[1]}));G.lu.arms.forEach((id,o)=>pt(id,o))}
  for(let i=0;i<=n&&i<G.E.length;i++){const e=G.E[i],o=e.o,t=tm[o];if(inn[o][e.t-1]==null)inn[o][e.t-1]=0;
    if(e.k==="end"){if(!e.fin)t.lob+=0;continue}const p=pt(e.p,1-o);p.o3+=e.u2-e.u;if(e.k==="pc")continue;const b=bt(e.b,o);if(e.k!=="pa"){if(e.k==="sb"){b.sb++;t.sb++}continue}
    const hit=/^(s|x|hr|bh)$/.test(e.r),bb=/bb$/.test(e.r);if(bb){b.bb++;p.bb++;t.bb++}else if(e.r!=="bu"){b.ab++;if(e.q[1]||e.q[2])t.risp[1]++}
    if(hit){b.h++;p.h++;t.h++;if(e.q[1]||e.q[2])t.risp[0]++}if(e.r==="x"){b.x++;t.x++}if(e.r==="hr"){b.hr++;p.hr++;t.hr++}if(e.r==="k"){b.k++;p.k++;t.k++}
    b.rbi+=e.pts;e.rs.forEach(id=>{bt(id,o).r++;const w=id===e.b?e.p:own[id];if(w)pt(w,1-o).er++;delete own[id]});inn[o][e.t-1]+=e.pts;if(e.q2.includes(e.b))own[e.b]=e.p;
    if(e.u2>=3){t.lob+=e.q2.filter(Boolean).length;for(const k in own)delete own[k]}}
  return{X:Object.values(X),tm,inn}}
/* A game with no log still has its final box */
function fromBox(G){const X=[],tm=[0,1].map(()=>({h:0,x:0,hr:0,bb:0,k:0,sb:0})),b=G.g.box;for(const id in b){const p=P(id),s=b[id],o=G.g.side?G.g.side[id]||0:p.t===G.ab[1]?1:0;if(s.o!=null)X.push({id,o,p:1,o3:s.o,h:s.h,er:s.er,hr:s.hr,bb:s.bb,k:s.k});else{X.push({id,o,q:p.pos[0],ab:s.ab,r:s.r,h:s.h,x:s.x,hr:s.hr,rbi:s.rbi,bb:s.bb,k:s.k,sb:0});for(const k of["h","x","hr","bb","k"])tm[o][k]+=s[k]}}return{X,tm,inn:G.g.line}}
const tally=G=>G.log?upTo(G,V.v==="done"?G.E.length:V.i):fromBox(G);

/* ---------- one moment as eleven or more people and a ball ---------- */
const leg=(p,t0,pts,t1)=>{let q=p.path?p.path[p.path.length-1]:[0,p.x,p.y];if(!p.path)p.path=[q];if(t0>q[0])p.path.push([t0,q[1],q[2]]);let l=0,c=[q[1],q[2]];const d=pts.map(x=>{l+=far(x,c);c=x;return l});pts.forEach((x,i)=>p.path.push([t0+(t1-t0)*(l?d[i]/l:(i+1)/pts.length),x[0],x[1]]));return p};
function scene(e,G,prev){
  const r=rng("s|"+G.key+"|"+e.i),d=1-e.o,f={P:[],ball:[],who:[],e,T:1,t:0},add=(id,t,role,x,y)=>{const p={id,t,role,x,y,sx:x,sy:y,a:r()*6,fc:0,path:null};f.P.push(p);return p},F={};
  G.lu.bats[d].forEach(([id,q])=>{if(q!=="DH")F[q]=add(id,d,q,...SPOT[q])});F.P=add(e.p,d,"P",...SPOT.P);
  const on=e.q.map((id,i)=>id?add(id,e.o,"R",BAG[i+1][0]+(i===0?-5:i===1?-6:3),BAG[i+1][1]+(i===0?7:i===1?-3:-7)):null),blend=()=>{
    f.P.forEach(p=>{p.px=p.sx;p.py=p.sy});if(prev&&prev.e.o===e.o&&prev.e.t===e.t){const u=prev.P.slice();f.P.forEach(p=>{const i=u.findIndex(q=>q&&q.id===p.id&&q.t===p.t);if(i>=0){p.px=u[i].x;p.py=u[i].y;u[i]=null}})}
    f.lead=prev?.5:.15;f.t=-f.lead;return f};
  if(e.k==="end"){f.T=.1;f.ball=[["on",0,F.P]];return blend()}
  if(e.k==="pc"){F.P.x=F.P.sx=-190;F.P.y=F.P.sy=150;leg(F.P,0,[SPOT.P],2.3);f.T=2.5;f.ball=[["on",0,F.P]];f.who=[[0,F.P]];return blend()}
  const hand=e.k==="pa"||e.k==="set"?bats(e.b,e.p):"R",sx=hand==="L"?6:-6,bat=e.k==="pa"||e.k==="set"?add(e.b,e.o,"B",sx,.5):null;if(bat){bat.bat=1;bat.fc=hand==="L"?-1:1}
  const tp=.75,tc=1.15;f.ball=[["on",0,F.P]];leg(F.P,.2,[[0,54.5]],tp);
  if(e.k==="set"){F.P.path=null;f.T=.4;f.who=[[0,bat]];return blend()}
  f.ball.push(["fly",tp,tc,0,54,6,0,1,2.7,.6]);f.tc=tc;
  if(e.k==="sb"||e.k==="cs"){const run=on[e.f],to=BAG[e.f+2],cv=e.f?F["3B"]:F.SS||F["2B"],ta=tc+.3+far(SPOT.C,to)/125;f.ball.push(["on",tc,F.C],["fly",tc+.3,ta,0,-6,5.5,to[0],to[1],3,5],["on",ta,cv]);leg(cv,.6,[[to[0]+2,to[1]+2]],ta-.15);leg(run,.35,[[to[0],to[1]]],e.k==="sb"?ta-.12:ta+.12);if(e.k==="cs")run.out=ta+.12;f.T=ta+.55;f.who=[[0,run]];return blend()}
  const h=e.play,man=f.who;man.push([0,bat]);
  /* runners: from where they stood to where the at-bat left them */
  const dest=id=>{const i=e.q2.indexOf(id);return e.rs.includes(id)?4:i>=0?i+1:0},go=(p,a,b,t0,v)=>{const pts=[];let L=0,c=[p.x,p.y];for(let k=a+1;k<=b;k++){pts.push(BAG[k]);L+=far(BAG[k],c);c=BAG[k]}const t1=t0+L/v;leg(p,t0,pts,t1);if(b===4)leg(p,t1,[[(p.t?1:-1)*46,-22]],t1+1.4);f.T=Math.max(f.T,t1);return t1};
  const runners=(t0,v)=>{on.forEach((p,i)=>{if(!p)return;const b=dest(p.id);if(b>i+1&&!p.path)go(p,i+1,b,t0,v)})},cover=(q,skip,by)=>{ // everyone has a job once the ball is in play
    if(q!=="1B"&&F["1B"])leg(F["1B"],tc+.1,[[62,65]],tc+1.05);else if(q==="1B"&&!skip)leg(F.P,tc+.15,[[60,62]],tc+1.5);
    const s=q==="SS"?"2B":q==="2B"?"SS":h.to&&h.to[0]>0?"SS":"2B";if(F[s]&&!F[s].path)leg(F[s],tc+.1,[[0,127]],tc+1.25);if(q!=="3B"&&F["3B"]&&!F["3B"].path)leg(F["3B"],tc+.15,[[-62,66]],tc+1.1);
    f.P.forEach(p=>{if(p.t===d&&!p.path&&p.role!=="C"&&h.to){const k=.16;leg(p,tc+.2,[[p.x+(h.to[0]-p.x)*k,p.y+(h.to[1]-p.y)*k]],(by||tc+1.6))}})};
  const field=(q,t)=>{const p=F[q];if(q==="P")p.path=[[0,p.x,p.y],[tp,0,54.5]];leg(p,tc+.12,[h.to],t);man.push([tc+.15,p]);return p};
  if(e.r==="k"){f.ball.push(["on",tc,F.C]);if(!h.look)bat.sw=tc;f.T=tc+.5;man.push([tc,F.P]);return blend()}
  if(/bb$/.test(e.r)){f.ball.push(["on",tc,F.C]);runners(tc+.35,26);go(bat,0,1,tc+.35,26);f.T=Math.min(f.T,tc+3.2);return blend()}
  bat.sw=tc;if(h.ty!=="bunt")bat.sw=tc;
  const throwTo=(from,to,t,z)=>{const t1=t+far(from,to)/120;f.ball.push(["fly",t,t1,from[0],from[1],5,to[0],to[1],4.5,z==null?3+far(from,to)*.03:z]);return t1};
  if(e.r==="hr"){const t1=tc+3.3,a=h.a,w=at(a,fence(a)-7);f.ball.push(["fly",tc,t1,0,1,3,h.to[0],h.to[1],8,95],["at",t1,h.to[0],h.to[1]]);leg(F[h.q],tc+.2,[w],tc+3);cover(h.q);f.T=t1;runners(tc+.4,58);go(bat,0,4,tc+.6,58);f.T=tc+6.9;f.hr=t1-.25;return blend()}
  if(e.r==="x"||e.r==="s"){
    const L=far(h.to,[0,0]),air=h.ty==="ground"?0:e.r==="x"?.86:h.ty==="bloop"?1:.78,v=h.ty==="ground"?120:112,tl=tc+L*air/v*(h.ty==="bloop"?1.5:1),tr=tl+L*(1-air)/70+(h.ty==="ground"?L/125:0),A=[h.to[0]*air,h.to[1]*air];
    if(air)f.ball.push(["fly",tc,tl,0,1,3,A[0],A[1],.4,h.ty==="bloop"?38:e.r==="x"?46:17]);if(air<1)f.ball.push(["roll",air?tl:tc,Math.max(tr,tl+.05),A[0],A[1],h.to[0],h.to[1]]);
    const tg=Math.max(tr+.1,tc+.4+far(SPOT[h.q],h.to)/38),p=field(h.q,tg);if(tg>tr)f.ball.push(["at",Math.max(tr,tl+.05),h.to[0],h.to[1]]);f.ball.push(["on",tg,p]);
    runners(tc+.1,31);const n=e.r==="x"?2:1,tb=go(bat,0,n,tc+.18,31),hm=on.some(q=>q&&dest(q.id)===4),to=hm?[3,3]:e.r==="x"?[0,127]:[0,127];cover(h.q,0,tg);
    const t2=throwTo(h.to,to,tg+.35);f.ball.push(["on",t2,hm?F.C:F.SS||F.C]);if(!hm&&F.SS&&F["2B"]){const s=h.to[0]>0?F.SS:F["2B"];f.ball[f.ball.length-1][2]=s}f.T=Math.max(tb,t2)+.25;return blend()}
  if(h.ty==="bunt"){const tr=tc+.75,p=field(h.q,tr+.05);f.ball.push(["roll",tc,tr,0,1,h.to[0],h.to[1]],["on",tr+.05,p]);cover(h.q,h.q!=="1B");if(h.q==="1B")leg(F["2B"],tc+.1,[[62,65]],tc+1.6);const t2=throwTo(h.to,[63,64],Math.max(tr+.4,tc+1.5));f.ball.push(["on",t2,h.q==="1B"?F["2B"]:F["1B"]]);runners(tc-.1,31);leg(bat,tc+.1,[[66,66]],e.r==="bh"?t2-.15:t2+.15);if(e.r!=="bh")bat.out=t2+.1;f.T=Math.max(f.T,t2+.4);return blend()}
  if(h.ty==="ground"){
    const tr=tc+Math.max(.5,far(h.to,[0,0])/135),p=field(h.q,tr);f.ball.push(["roll",tc,tr,0,1,h.to[0],h.to[1]],["on",tr,p]);let t2;
    if(e.r==="dp"){const v=F[h.via]||F["1B"],tb=throwTo(h.to,[0,127],Math.max(tr+.3,tc+.95));leg(v,tc+.1,[[-1,126]],tb-.1);f.ball.push(["on",tb,v]);man.push([tb-.1,v]);const x=on[0];if(x){leg(x,tc+.05,[[8,119]],tb+.12);x.out=tb+.1}t2=throwTo([0,127],[63,64],tb+.28);cover(h.q)}
    else if(h.q==="1B"){t2=tr+Math.max(.5,far(h.to,[63,64])/24);leg(p,tr+.05,[[62,64]],t2);cover("1B",1)}
    else{cover(h.q);t2=throwTo(h.to,[63,64],tr+.38)}
    if(h.q!=="1B")f.ball.push(["on",t2,F["1B"]]);runners(tc+.1,29);leg(bat,tc+.15,[[60,60],[70,71]],t2+.32);bat.out=t2+.05;f.T=Math.max(f.T,t2+.45);return blend()}
  /* in the air */
  const inn=!/F$/.test(h.q),L=far(h.to,[0,0]),hang=h.ty==="line"?Math.max(.55,L/150):inn?2.5:2.4+L/260,t1=tc+hang,p=field(h.q,t1-.08);f.ball.push(["fly",tc,t1,0,1,3,h.to[0],h.to[1],6,h.ty==="line"?6:inn?80:88],["on",t1,p]);
  cover(h.q,1,t1);leg(bat,tc+.2,[[58,58]],Math.max(t1,tc+2.2));bat.out=t1+.1;f.T=t1+.45;
  if(on.some(q=>q&&dest(q.id)>on.indexOf(q)+1)){const t2=throwTo(h.to,[2,2],t1+.35);f.ball.push(["on",t2,F.C]);on.forEach((q,i)=>{if(q&&dest(q.id)>i+1)go(q,i+1,dest(q.id),t1+.05,90/Math.max(1.6,t2-t1+.0))});f.T=Math.max(f.T,t2+.2)}
  return blend()}
const onPath=(p,t)=>{const l=p.path;if(!l)return[p.sx,p.sy];for(let i=1;i<l.length;i++)if(t<l[i][0]){const a=l[i-1],b=l[i],u=Math.max(0,(t-a[0])/Math.max(.001,b[0]-a[0]));return[a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u]}const z=l[l.length-1];return[z[1],z[2]]};
function step(f,dt){f.t+=dt;const t=f.t;for(const p of f.P){let x,y;if(t<0){let u=1-Math.max(0,-t/f.lead);u=u*u*(3-2*u);x=p.px+(p.sx-p.px)*u;y=p.py+(p.sy-p.py)*u}else[x,y]=onPath(p,t);const dx=x-p.x,m=Math.hypot(dx,y-p.y);p.mv=m>.03;if(p.mv){p.a+=dt*13;if(Math.abs(dx)>.02)p.fc=dx>0?1:-1}p.x=x;p.y=y}}
function ballAt(f){const t=Math.max(0,f.t);let b=f.ball[0];for(const q of f.ball)if(q[1]<=t)b=q;if(b[0]==="at")return[b[2],b[3],.4];if(b[0]==="on")return[b[2].x+(b[2].fc||1)*1.6,b[2].y+.2,3.6,0,b[2]];
  const u=Math.min(1,(t-b[1])/Math.max(.01,b[2]-b[1]));if(b[0]==="roll"){const w=1-(1-u)*(1-u*.35);return[b[3]+(b[5]-b[3])*w,b[4]+(b[6]-b[4])*w,.5+Math.abs(Math.sin(u*9))*(1-u)*2.4,1]}return[b[3]+(b[6]-b[3])*u,b[4]+(b[7]-b[4])*u,b[5]+(b[8]-b[5])*u+4*b[9]*u*(1-u),1]}

/* ---------- drawing ---------- */
const CY=250,CZ=205,TH=Math.atan2(CZ,CY+165),C1=Math.cos(TH),S1=Math.sin(TH);
const proj=(x,y,z)=>{const h=(z||0)-CZ,d=(y+CY)*C1-h*S1;return[x/d,(h*C1+(y+CY)*S1)/d,1/d]};
function camera(W,H){const a=proj(236,236,0)[0],lo=proj(0,-32,0)[1],hi=proj(0,400,0)[1],top=Math.max(26,H*.15),f=Math.min(W*.99/(2*a),(H-top-4)/(hi-lo));return{W,H,f,by:H-4+lo*f-Math.max(0,(H-top-4-(hi-lo)*f)*.35),k:W<560?6.9:5.7}}
const pt=(C,x,y,z)=>{const p=proj(x,y,z);return[C.W/2+p[0]*C.f,C.by-p[1]*C.f,p[2]*C.f]};
function park(C,G,dpr){ // the ballpark never moves, so it is painted once
  const cv=document.createElement("canvas");cv.width=C.W*dpr;cv.height=C.H*dpr;const x=cv.getContext("2d");x.scale(dpr,dpr);const h=T(G.ab[1]),a=T(G.ab[0]),r=rng("crowd"+G.key);
  const poly=(L,c)=>{x.fillStyle=c;x.beginPath();L.forEach((p,i)=>{const s=pt(C,p[0],p[1],p[2]);i?x.lineTo(s[0],s[1]):x.moveTo(s[0],s[1])});x.closePath();x.fill()},ln=(L,w,c)=>{x.strokeStyle=c;x.lineWidth=w;x.beginPath();L.forEach((p,i)=>{const s=pt(C,p[0],p[1],p[2]);i?x.lineTo(s[0],s[1]):x.moveTo(s[0],s[1])});x.stroke()};
  const arc=(cx,cy,R,a0,a1,n)=>Array.from({length:(n||24)+1},(_,i)=>{const t=a0+(a1-a0)*i/(n||24);return[cx+Math.sin(t)*R,cy+Math.cos(t)*R]}),Q=Math.PI/4,wall=z=>Array.from({length:41},(_,i)=>{const t=-Q+i*Q/20;return[...at(t,fence(t)),z]});
  x.fillStyle="#0a0e14";x.fillRect(0,0,C.W,C.H);
  /* the crowd, then foul ground over it */
  const cl=[h.c1,h.c1,h.c2,"#c9d2dd","#5a6675",a.c1];for(let yy=2;yy<C.H;yy+=5)for(let xx=0;xx<C.W;xx+=5){if(r()<.22)continue;x.globalAlpha=.24+.42*r();x.fillStyle=cl[Math.floor(r()*cl.length)];x.beginPath();x.arc(xx+r()*3,yy+r()*2,1.5,0,7);x.fill()}x.globalAlpha=1;
  const foul=[[-272,240],[-150,88],[-70,-34],[0,-62],[70,-34],[150,88],[272,240]];poly(foul.map(p=>[p[0]*1.03,p[1]*1.03-2]),h.c1);poly(foul,"#1f5230");
  poly([[0,0],...wall(0)],"#2b6a38");
  for(let i=0;i<10;i+=2){const w=t=>at(-Q+t*Q/5,1);poly([[0,0],...Array.from({length:5},(_,k)=>{const t=-Q+(i+k/4)*Q/5;return at(t,fence(t))})],"#2f743e")}
  const wt=wall(12),wb=wall(0);poly(wb.concat(wt.slice().reverse()),lum(h.c1)<.015?"#16324a":h.c1);ln(wt,2,"#f2c91d");
  poly(arc(0,60.5,95,-2.05,2.05,40).concat([[0,-14]]),"#8a5a36");poly([[0,14],[52,63.6],[0,113],[-52,63.6]].map(p=>p),"#2f743e");poly(arc(0,0,15,0,Math.PI*2),"#8a5a36");poly(arc(0,60.5,9.5,0,Math.PI*2),"#8a5a36");
  const wl="rgba(255,255,255,.85)";for(const s of[-1,1]){ln([[s*2.5,2.5],at(s*Q,fence(Q))],1.8,wl);const p=at(s*Q,fence(Q));ln([[...p,0],[...p,38]],2.4,"#f2c91d")}
  for(const s of[-1,1])ln([[s*2,-4],[s*6,-4],[s*6,4],[s*2,4],[s*2,-4]],1,"rgba(255,255,255,.7)");
  [1,2,3].forEach(i=>{const[b0,b1]=BAG[i],k=2.2;poly([[b0-k,b1],[b0,b1+k],[b0+k,b1],[b0,b1-k]],"#fff")});poly([[-1.4,1.4],[1.4,1.4],[1.4,0],[0,-1.4],[-1.4,0]],"#fff");poly([[-1.6,60.2],[1.6,60.2],[1.6,61],[-1.6,61]],"#fff");
  return cv}
function paint(){
  const cv=V&&$("canvas"),C=V&&V.C,f=V&&V.f;if(!cv||!C||!f)return;const x=cv.getContext("2d"),G=V.G,dpr=cv.dpr,fx=V.fx,tm=G.ab.map(T),W=C.W,H=C.H;if(!C.bg)C.bg=park(C,G,dpr);
  x.setTransform(1,0,0,1,0,0);x.drawImage(C.bg,0,0);x.setTransform(dpr,0,0,dpr,0,0);
  if(C.logo){const a=pt(C,0,238),b=pt(C,1,238),t=pt(C,0,239);x.save();x.transform(b[0]-a[0],0,0,a[1]-t[1],a[0],a[1]);x.globalAlpha=.5;x.drawImage(C.logo,-26,-26,52,52);x.restore()}
  if(fx.cheer>0)for(let i=0;i<22;i++){x.fillStyle=`rgba(255,255,255,${.8*Math.random()})`;x.beginPath();x.arc(Math.random()*W,Math.random()*pt(C,0,400,12)[1],1.6,0,7);x.fill()}
  let cur=null;for(const w of f.who)if(f.t>=w[0])cur=w[1];const B=ballAt(f);
  f.P.slice().sort((a,b)=>b.y-a.y).forEach(p=>{
    const s=pt(C,p.x,p.y),k=Math.max(W<560?3.4:4.6,s[2]*C.k*.98),t=tm[p.t],hm=p.t===1,j=hm?"#f3f5f8":t.c1,pn=hm?"#dfe5ec":"#b9c2cd",he=hm?t.c1:con(t.c2,t.c1)<1.4?"#e6eaf0":t.c2,gone=p.out&&f.t>p.out+.25;x.globalAlpha=gone?.45:1;
    x.fillStyle="rgba(0,0,0,.35)";x.beginPath();x.ellipse(s[0]+k*.2,s[1],k*.8,k*.28,0,0,7);x.fill();
    if(cur===p){x.strokeStyle="#fff";x.lineWidth=2;x.beginPath();x.ellipse(s[0],s[1],k*1.15,k*.45,0,0,7);x.stroke()}
    const sw=p.mv?Math.sin(p.a)*k*.42:k*(p.role==="C"?.5:.22),lo=p.role==="C"&&!p.mv?.55:1,Y=v=>s[1]-k*v*(v>1?lo*.9+.1:1);
    x.strokeStyle=pn;x.lineWidth=Math.max(1.5,k*.36);x.lineCap="round";x.beginPath();x.moveTo(s[0],Y(.95));x.lineTo(s[0]-sw,s[1]);x.moveTo(s[0],Y(.95));x.lineTo(s[0]+sw,s[1]);x.stroke();
    x.fillStyle=j;x.strokeStyle="rgba(0,0,0,.5)";x.lineWidth=.8;x.beginPath();x.ellipse(s[0]+(p.mv?p.fc*k*.12:0),Y(1.4),k*.55,k*.68*(lo<1?.8:1),0,0,7);x.fill();x.stroke();
    if(p.bat&&!(p.sw&&f.t>p.sw+.3)){const u=p.sw?Math.max(0,Math.min(1,(f.t-p.sw+.13)/.2)):0,an=p.fc>0?-2.1+u*2.7:-1.04-u*2.7,hx=s[0]+p.fc*k*.45,hy=Y(1.5);x.strokeStyle="#e3b878";x.lineWidth=Math.max(1.6,k*.2);x.beginPath();x.moveTo(hx,hy);x.lineTo(hx+Math.cos(an)*k*1.7,hy+Math.sin(an)*k*1.7);x.stroke()}
    else if(p.t!==f.e.o&&p.role!=="B"){x.fillStyle="#7a4a26";x.beginPath();x.arc(s[0]-(p.fc||1)*k*.55,Y(1.25),k*.27,0,7);x.fill()}
    if(p.role==="P"&&f.t>.3&&f.t<.95&&f.tc){x.strokeStyle=j;x.lineWidth=Math.max(1.4,k*.28);const u=(f.t-.3)/.5,an=-2.6+u*2.6;x.beginPath();x.moveTo(s[0],Y(1.7));x.lineTo(s[0]+Math.cos(an)*k*.95,Y(1.7)+Math.sin(an)*k*.95);x.stroke()}
    x.fillStyle=he;x.beginPath();x.arc(s[0]+(p.mv?p.fc*k*.2:0),Y(2.25),k*.4,0,7);x.fill();x.strokeStyle="rgba(0,0,0,.5)";x.lineWidth=.8;x.stroke();x.globalAlpha=1});
  if(f.e.k!=="end"){const g=pt(C,B[0],B[1]),b=pt(C,B[0],B[1],B[2]);if(B[3]){x.fillStyle="rgba(0,0,0,.45)";x.beginPath();x.ellipse(g[0],g[1],3,1.4,0,0,7);x.fill();
      const tr=f.tr||(f.tr=[]);if(V.play||V.one)tr.push([b[0],b[1]]);while(tr.length>9)tr.shift();x.strokeStyle="rgba(255,255,255,.35)";x.lineWidth=2;x.beginPath();tr.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.stroke()}else f.tr=null;
    x.fillStyle="#fff";x.strokeStyle="rgba(0,0,0,.6)";x.lineWidth=.9;x.beginPath();x.arc(b[0],b[1],Math.max(2.6,Math.min(6,b[2]*1.3)),0,7);x.fill();x.stroke()}
  if(cur&&cur.id){const c=pt(C,cur.x,cur.y),k=Math.max(4.6,c[2]*C.k),n=last(cur.id);x.font=`700 ${W<520?14:16}px "Barlow Condensed","Arial Narrow",sans-serif`;x.textAlign="center";x.textBaseline="middle";const w=x.measureText(n).width+12,lx=Math.max(w/2+4,Math.min(W-w/2-4,c[0])),ly=Math.max(12,c[1]-k*(cur.bat?4.1:3.6));x.fillStyle="rgba(6,8,12,.82)";x.beginPath();x.roundRect?x.roundRect(lx-w/2,ly-10,w,19,5):x.rect(lx-w/2,ly-10,w,19);x.fill();x.fillStyle="#fff";x.fillText(n,lx,ly)}
  if(fx.conf>0){const t=tm[fx.cs],k=1.8-fx.conf,r=rng("conf");for(let i=0;i<110;i++){const a=r(),b=r();x.fillStyle=[t.c1,t.c2,"#fff"][i%3];x.save();x.translate(a*W+Math.sin(k*4+i)*8,-20+k*(H*.45+b*H*.5)-b*60);x.rotate(k*6+i);x.fillRect(-3,-2,6,4);x.restore()}}
  if(PT)tip()}
/* The name of the player under the pointer. It follows him while the play runs */
function tip(){
  const el=$(".gd-nm"),ring=$(".gd-rg"),f=V&&V.f,C=V&&V.C,cv=$("canvas");if(!el)return;let hit=null,bd=1e9;
  if(PT&&f&&C&&cv){const b=cv.getBoundingClientRect(),mx=PT[0]-b.left,my=PT[1]-b.top;for(const p of f.P){const a=pt(C,p.x,p.y),k=Math.max(4.6,a[2]*C.k),dx=Math.abs(mx-a[0]),dy=Math.abs(my-(a[1]-k*1.3)),d=dx+dy*.6;if(dx<Math.max(12,k)&&dy<Math.max(16,k*1.7)&&d<bd){bd=d;hit=[p,a,k]}}}
  el.hidden=ring.hidden=!hit;if(cv)cv.style.cursor=hit?"help":"";if(!hit)return;const[p,a,k]=hit,q=P(p.id),t=T(V.G.ab[p.t]),bx=V.tl&&V.tl.X.find(z=>z.id===p.id&&!!z.p===(p.role==="P")),st=bx?bx.p?`${ip(bx.o3)} IP, ${bx.k} K`:`${bx.h} for ${bx.ab}`:"";
  const key=p.id+p.role+st;if(el.dataset.k!==key){el.dataset.k=key;el.innerHTML=`<b>${esc(q.n)}</b> ${FULL[p.role]}${q.ovr?`, ${q.ovr}`:""}${st?`<br>${st} today`:""}`;el.style.borderColor=con(t.c1,"#06080c")<1.6?t.c2:t.c1}
  const w=el.offsetWidth/2+4,top=a[1]-k*2.9-el.offsetHeight;el.style.left=Math.max(w,Math.min(C.W-w,a[0]))+"px";el.style.top=(top<2?a[1]+k*.6:top)+"px";ring.style.cssText=`left:${a[0]}px;top:${a[1]}px;width:${k*2.5}px;height:${k}px`}

/* ---------- the screen ---------- */
const SVG={fs:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',nofs:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'};
const team=(o,s)=>{const id=V.G.ab[o],t=T(id);return`<span class="gd-tm ${o?"hm":""}" style="--t:${t.c1};--ti:${inkOn(t.c1)}">${logo(id)}<b>${id}</b><i class="gd-po" hidden><span class="vh">batting</span></i><em>${s}</em></span>`};
function screen(){
  const G=V.G,sc=V.v==="pre"?["",""]:V.v==="done"?G.log?G.E[G.E.length-1].sc:G.g.score:V.i<0?[0,0]:G.E[V.i].sc,head=`<header class="gd-h"><div class="gd-sb">${team(0,sc[0])}<span class="gd-ck"></span>${team(1,sc[1])}</div><button type="button" data-gd="fs" class="gd-x"></button><button type="button" data-gd="close" class="gd-x" aria-label="Close the game"><span aria-hidden="true">×</span></button></header><h2 id="gd-h" class="vh">${G.title}, ${full(G.ab[0])} at ${full(G.ab[1])}</h2>`,gd=$(".gd");
  gd.className=`gd is-${V.v}${V.fs?" is-fs":""}`;
  if(V.v==="pre")gd.innerHTML=head+preview();
  else if(V.v==="done")gd.innerHTML=head+`<div class="gd-m"><div class="gd-l">${finished()}<div class="gd-wp"></div></div><div class="gd-r">${tabs()}</div></div>`;
  else gd.innerHTML=head+`<div class="gd-m"><div class="gd-l"><div class="gd-f"><canvas aria-hidden="true"></canvas><div class="gd-nm" hidden></div><i class="gd-rg" hidden></i><div class="gd-bn" hidden></div></div><p class="gd-tx" id="gd-tx" aria-live="polite"></p><div class="gd-call" hidden></div><div class="gd-c"><button type="button" class="pri" data-gd="play"></button><button type="button" data-gd="back" aria-label="Rewind to the last play">Last play</button><button type="button" data-gd="next">Next play</button><button type="button" data-gd="score">Next score</button><span class="gd-sp" role="group" aria-label="Speed">${[1,2,4].map(v=>`<button type="button" data-gds="${v}" aria-pressed="${SP===v}">${v}×</button>`).join("")}</span><label class="gd-hl"><input type="checkbox" data-gdh ${V.key?"checked":""}> Skip the small plays</label><button type="button" class="lnkb" data-gd="end">Skip to the final</button>${G.L?calls():""}</div><div class="gd-wp"></div></div><div class="gd-r">${tabs()}</div></div>`;
  fsBtn();if(V.v==="live"){size();btns()}bar();if(V.v!=="pre"){chart();pane()}}
function preview(){
  const G=V.G,s=S(),p=Math.round(100*G.wp0),card=o=>{const id=G.ab[o],t=T(id),x=s.teams[id],sp=P(G.lu.arms[o]),b=G.lu.bats[o].map(q=>P(q[0])).sort((a,b)=>b.ovr-a.ovr).slice(0,3),out=M.roster(s,id).filter(q=>!M.healthy(s,q)).length,l=sp.st&&sp.st.o?M.line(sp):null;
    return`<section style="--t:${t.c1};--t2:${t.c2};--ti:${inkOn(t.c1)}"><header>${logo(id)}<h3>${esc(full(id))}</h3><p>${x.w}–${x.l}, ${o?"home":"away"}</p></header><p>Starting: ${esc(sp.n)}<br><small>${l?`${sp.st.w}–${sp.st.l}, ${l.era.toFixed(2)} ERA`:"First start of the season"}, rated ${sp.ovr}</small></p><ul>${b.map(q=>`<li><b>${esc(q.n)}</b> <small>${q.pos[0]}, ${q.ovr}</small></li>`).join("")}</ul><p><small>${out?pl(out,"player")+" out hurt":"Nobody hurt"}</small></p></section>`},fv=p>=50?1:0;
  return`<div class="gd-pre"><p class="gd-k">${G.title}</p><div class="gd-v">${card(0)}<i>at</i>${card(1)}</div><p class="gd-k">${p>46&&p<54?"This one is a coin flip.":`The ${T(G.ab[fv]).name} are favored, with a ${fv?p:100-p}% chance to win.`}</p>${calls()}<div class="gd-go"><button type="button" class="pri" data-gd="start">Start the game</button><button type="button" data-gd="end">Just show me the final</button></div><p class="gd-k gd-n">${callText()}</p><button type="button" class="lnkb" data-gd="close">Go back without playing</button></div>`}
const calls=()=>`<div class="gd-cm"><span id="gd-cml">You call</span><span class="gd-sp" role="group" aria-labelledby="gd-cml">${[["none","Nothing"],["big","Big moments"],["all","Every at-bat"]].map(c=>`<button type="button" data-gdcm="${c[0]}" aria-pressed="${CM===c[0]}">${c[1]}</button>`).join("")}</span></div>`;
const callText=()=>CM==="none"?"Sit back and watch. Your staff manages the game, and you can take over at any point.":CM==="all"?"You manage every at-bat, at the plate and on the mound. What you call changes the odds.":"You make the call in the big moments, and your staff handles the rest. What you call changes the odds.";
const tabs=()=>`<div class="gd-tb" role="group" aria-label="Game details">${[["box","Box score"],...(V.G.log?[["plays","Plays"],["inn","Innings"]]:[])].map(t=>`<button type="button" data-gdt="${t[0]}" aria-pressed="${V.tab===t[0]}">${t[1]}</button>`).join("")}</div><div class="gd-p" tabindex="0" role="region" aria-label="Details"></div>`;
function lineScore(U){const G=V.G,n=Math.max(9,U.inn[0].length,U.inn[1].length),R=o=>U.inn[o].reduce((a,b)=>a+(b||0),0),dn=V.v==="done";
  return`<div class="gd-lw"><table class="gd-ls" aria-label="Score by inning"><thead><tr><th></th>${Array.from({length:n},(_,i)=>`<th scope="col">${i+1}</th>`).join("")}<th scope="col">R</th><th scope="col">H</th></tr></thead><tbody>${[0,1].map(o=>`<tr><th scope="row">${G.ab[o]}</th>${Array.from({length:n},(_,i)=>`<td>${U.inn[o][i]!=null?U.inn[o][i]:dn&&o&&i===U.inn[0].length-1?"x":""}</td>`).join("")}<td><b>${R(o)}</b></td><td>${U.tm[o].h}</td></tr>`).join("")}</tbody></table></div>`}
const grade=x=>x.p?x.o3*.3+x.k*.32-x.er*1.6-(x.h+x.bb)*.2:x.h+x.x*.8+x.hr*3+x.rbi*.9+x.r*.5+x.bb*.4+x.sb*.4;
const words=x=>x.p?`${ip(x.o3)} innings, ${x.er} earned, ${pl(x.k,"strikeout")}`:`${x.h} for ${x.ab}${x.hr?`, ${x.hr>1?x.hr+" home runs":"a home run"}`:x.x?`, ${x.x>1?x.x+" doubles":"a double"}`:""}${x.rbi?`, ${x.rbi} RBI`:""}`;
function finished(){
  const G=V.G,U=tally(G),sc=G.log?G.E[G.E.length-1].sc:G.g.score,w=sc[1]>sc[0]?1:0,best=U.X.filter(x=>x.o===w).sort((a,b)=>grade(b)-grade(a))[0],row=(n,f)=>`<tr><td>${f(U.tm[0])}</td><th scope="row">${n}</th><td>${f(U.tm[1])}</td></tr>`,tp=G.log&&G.E.filter(e=>e.k==="pa"&&(e.wp>e.was)===(w===1)).sort((a,b)=>Math.abs(b.wp-b.was)-Math.abs(a.wp-a.was))[0];
  const dec=G.g&&G.g.win?[["Win",G.g.win],["Loss",G.g.lose],["Save",G.g.sv]].filter(x=>x[1]).map(x=>`${x[0]}: ${esc(P(x[1]).n)}`).join(". "):"";
  return`<div class="gd-dn"><h3>${esc(headline(G,sc,w))}</h3>${best?`<p><b>Player of the game:</b> ${esc(P(best.id).n)} <span>(${words(best)})</span></p>`:""}${dec?`<p><span>${dec}.</span></p>`:""}${tp?`<p><b>Turning point:</b> ${esc(tp.tx)} <span>(${tp.o?"bottom":"top"} ${ord(tp.t)})</span> <button type="button" class="lnkb" data-gdj="${tp.i}">Watch it</button></p>`:""}<div class="gd-go"><button type="button" class="pri" data-gd="close">${V.from==="wk"?"Back to the week":"Back to the season"}</button>${G.log?`<button type="button" data-gd="full">Watch from the start</button><button type="button" data-gd="key">Watch the big plays</button>`:""}</div>${lineScore(U)}
    <table class="gd-ts" aria-label="Team stats"><thead><tr><th scope="col">${G.ab[0]}</th><td></td><th scope="col">${G.ab[1]}</th></tr></thead><tbody>${row("Hits",t=>t.h)}${row("Doubles",t=>t.x)}${row("Home runs",t=>t.hr)}${row("Walks",t=>t.bb)}${row("Strikeouts",t=>t.k)}${G.log?row("Stolen bases",t=>t.sb)+row("Hits with a runner in scoring position",t=>t.risp[0]+" for "+t.risp[1])+row("Left on base",t=>t.lob):""}</tbody></table></div>`}
function headline(G,sc,w){const a=T(G.ab[w]).name,b=T(G.ab[1-w]).name,m=Math.abs(sc[0]-sc[1]),n=G.log?G.E[G.E.length-1].t:G.g.line[0].length,mine=e=>w?e.wp:1-e.wp,L=G.log&&G.E.filter(e=>e.k==="pa").pop();
  if(L&&w&&L.o===1&&L.pts)return`${a} walk off the ${b}${n>9?" in "+n:""}`;if(n>9)return`${a} outlast the ${b} in ${n} innings`;if(!Math.min(...sc))return`${a} shut out the ${b}`;if(G.log&&Math.min(...G.E.map(mine))<.13)return`${a} storm back to beat the ${b}`;if(m>=7)return`${a} run away from the ${b}`;return m===1?`${a} edge the ${b}`:`${a} beat the ${b}`}
function pane(){const el=$(".gd-p");if(!el)return;const y=el.scrollTop;V.tl=tally(V.G);el.innerHTML=V.tab==="plays"?feed():V.tab==="inn"?innings():boxes();el.scrollTop=V.v==="live"&&V.tab!=="box"?0:y}
function boxes(){
  const G=V.G,U=V.tl,me=S().team,os=G.ab[1]===me?[1,0]:[0,1],now=V.v==="live"&&V.f?V.f.e:null,nm=(x,s)=>`<button type="button" class="lnkb ${now&&(now.b===x.id||now.p===x.id)?"on":""}" data-p="${x.id}">${esc(P(x.id).n)}</button> <small>${s}</small>`;
  return(V.v==="live"?lineScore(U):"")+os.map(o=>{const b=U.X.filter(x=>x.o===o&&!x.p),p=U.X.filter(x=>x.o===o&&x.p);return`<h3>${logo(G.ab[o])}${esc(full(G.ab[o]))}</h3><table class="gd-bt"><thead><tr><th scope="col">Batting</th>${["AB","R","H","HR","RBI","BB","K"].map(c=>`<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${b.map(x=>`<tr><td>${nm(x,x.q||"")}</td>${["ab","r","h","hr","rbi","bb","k"].map(c=>`<td>${x[c]}</td>`).join("")}</tr>`).join("")}</tbody></table><table class="gd-bt"><thead><tr><th scope="col">Pitching</th>${["IP","H","ER","HR","BB","K"].map(c=>`<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${p.map(x=>`<tr><td>${nm(x,"")}</td><td>${ip(x.o3)}</td>${["h","er","hr","bb","k"].map(c=>`<td>${x[c]}</td>`).join("")}</tr>`).join("")}</tbody></table>`}).join("")}
const at_=e=>`${e.o?"Bottom":"Top"} ${ord(e.t)}`,outs=n=>n===1?"1 out":(n||"no")+" outs";
function feed(){const G=V.G,n=V.v==="done"?G.E.length-1:V.i;if(n<0)return'<p class="gd-em">Plays show up here as they happen.</p>';let h="";for(let i=n;i>=0;i--){const e=G.E[i];if(!e.tx)continue;h+=`<li class="${e.pts?"pt":e.big?"bg":""}"><small>${e.k==="end"?"":`${at_(e)}, ${outs(e.u)}, ${G.ab[e.o]} batting`}</small><span>${esc(e.tx)}</span>${e.k!=="end"?`<button type="button" class="lnkb" data-gdj="${i}" aria-label="Watch this play">Watch</button>`:""}</li>`}return`<ol class="gd-fd">${h}</ol>`}
const CODE={k:"K",bb:"BB",ibb:"BB",hr:"HR",x:"2B",s:"1B",dp:"DP",bh:"1B",bu:"SAC",bx:"PO"};
function innings(){const G=V.G,n=V.v==="done"?G.E.length-1:V.i,L=[];for(let i=0;i<=n;i++){const e=G.E[i];if(e.k==="end")continue;const k=e.t+"|"+e.o;if(!L.length||L[L.length-1].k!==k)L.push({k,e,x:[],r:0,h:0});const z=L[L.length-1];if(e.k==="pa"){z.x.push([CODE[e.r]||(e.pts?"SF":{ground:"GO",fly:"FO",pop:"PO",line:"LO"}[e.play.ty]),i,/^(hr|x|s|bh)$/.test(e.r),e.pts]);z.r+=e.pts;z.h+=/^(hr|x|s|bh)$/.test(e.r)?1:0}else if(e.k!=="pc")z.x.push([e.k.toUpperCase(),i,e.k==="sb",0])}
  return L.length?`<ol class="gd-ds">${L.reverse().map(z=>`<li><div>${logo(G.ab[z.e.o],"s")}<b>${at_(z.e)}</b><small>${pl(z.r,"run")}, ${pl(z.h,"hit")}</small></div><div class="gd-ab">${z.x.map(x=>`<button type="button" class="${x[3]?"r":x[2]?"h":""}" data-gdj="${x[1]}" title="${esc(G.E[x[1]].tx)}" aria-label="${esc(G.E[x[1]].tx)} Watch it">${x[0]}</button>`).join("")}</div></li>`).join("")}</ol>`:'<p class="gd-em">Innings show up here as they happen.</p>'}
/* Win chance: one line, home side up. Point at it to read a moment, click to watch from there */
function chart(){
  const el=$(".gd-wp");if(!el)return;const G=V.G;if(!G.log){el.innerHTML="";return}const E=G.E,n=V.v==="done"?E.length-1:V.i,N=Math.max(9,n<0?9:E[n].t),X=e=>((e.t-1)+(e.o?.5:0)+Math.min(3,e.u2)/6)/N*600,Y=v=>6+(1-v)*108,p=[[0,Y(G.wp0)]];for(let i=0;i<=n;i++)p.push([X(E[i]),Y(E[i].wp)]);
  const v=n<0?G.wp0:E[n].wp,ld=v>=.5?1:0,pc=Math.min(99,Math.round(100*(ld?v:1-v)));V.cx=p;
  el.innerHTML=`<p class="gd-wt"><b>Win chance</b> <span>${V.v==="done"?"Dots are scores. Click the line to watch from there.":G.ab[ld]+" "+pc+"%"}</span></p><div class="gd-wc"><small class="t">${G.ab[1]}</small><small class="b">${G.ab[0]}</small><svg viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label="Win chance over the game. ${V.v==="done"?`It started at ${Math.round(100*G.wp0)}% for ${G.ab[1]}.`:`${G.ab[ld]} has a ${pc}% chance now.`}"><path class="m" d="M0 60H600"/>${Array.from({length:N-1},(_,i)=>`<path class="q" d="M${(i+1)/N*600} 0V120"/>`).join("")}<path class="l" d="M${p.map(a=>a[0].toFixed(1)+" "+a[1].toFixed(1)).join("L")}"/></svg>${E.slice(0,n+1).map((e,i)=>e.pts?`<s style="left:${p[i+1][0]/6}%;top:${p[i+1][1]/1.2}%"></s>`:"").join("")}<i class="gd-hr" hidden></i><span class="gd-tt" hidden></span></div>`}
function hover(ev){const b=ev.target.closest&&ev.target.closest(".gd-wc");if(!b||!V||!V.cx)return-1;const r=b.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width*600;let k=-1,bd=1e9;V.cx.forEach((a,i)=>{const d=Math.abs(a[0]-x);if(i&&d<bd){bd=d;k=i-1}});return k}
const diamond=q=>`<svg class="gd-bs" viewBox="0 0 34 22" aria-hidden="true">${[[25,13],[17,5],[9,13]].map(([x,y],i)=>`<path d="M${x} ${y-4.6}l4.6 4.6-4.6 4.6-4.6-4.6z" class="${q[i]?"on":""}"/>`).join("")}</svg>`;
function bar(){
  const G=V.G,ck=$(".gd-ck"),em=box.querySelectorAll(".gd-tm em"),po=box.querySelectorAll(".gd-po");if(V.v==="pre"){ck.innerHTML=`<b>${G.title.split(",")[0]}</b>`;return}
  if(V.v==="done"){const n=G.log?G.E[G.E.length-1].t:G.g.line[0].length;ck.innerHTML=`<b>Final${n>9?" in "+n:""}</b><small>${G.title}</small>`;return}
  const e=V.i<0?null:G.E[V.i];em[0].textContent=e?e.sc[0]:0;em[1].textContent=e?e.sc[1]:0;const act=V.act||(V.ask&&V.ask.e),c=act||(e&&{...e,q:e.q2,u:e.u2})||{t:1,o:0,u:0,q:[0,0,0]};
  if(c.k==="end"&&!act){ck.innerHTML=`<b>${c.fin?"Final":(c.o?"End ":"Mid ")+ord(c.t)}</b>`;po.forEach(x=>x.hidden=true);return}
  const n=act&&act.play&&act.play.ct;ck.innerHTML=`<b>${c.o?"▼":"▲"} ${ord(c.t)}${diamond(c.q)}</b><small>${outs(c.u)}${n?`, ${n[0]}–${n[1]} count`:""}</small><span class="vh">${c.o?"Bottom":"Top"} of the inning</span>`;po[0].hidden=c.o!==0;po[1].hidden=c.o!==1}
function btns(){["next","score"].forEach(k=>$(`[data-gd=${k}]`).setAttribute("aria-disabled",!!V.ask));$("[data-gd=play]").textContent=V.play?"Pause":V.i<0&&!V.act?"Play":"Resume";$("[data-gd=back]").setAttribute("aria-disabled",prevI()<0)}
const say=t=>{const p=$("#gd-tx");if(p&&p.textContent!==t)p.textContent=t};
function banner(e){const b=$(".gd-bn");if(!b)return;if(!e||!e.bn){b.hidden=true;return}const t=T(V.G.ab[/^(k|dp)$/.test(e.r)||e.k==="cs"||e.k==="pc"?1-e.o:e.o]),big=e.pts||e.r==="dp"||e.k==="end"&&e.fin;b.hidden=false;b.className="gd-bn"+(big?" big":"");b.style.cssText=e.k==="end"?"--t:#151c26;--ti:#fff":`--t:${t.c1};--ti:${inkOn(t.c1)}`;b.textContent=e.bn}
function size(){const cv=$("canvas");if(!cv)return;const bx=cv.parentNode,W=Math.max(280,bx.clientWidth),H=V.fs?Math.max(120,bx.clientHeight):Math.round(Math.min(W*.86,Math.max(250,Math.min(500,innerHeight*(innerWidth<900?.42:.54))))),r=Math.min(2,devicePixelRatio||1);cv.width=W*r;cv.height=H*r;cv.style.height=H+"px";cv.dpr=r;const l=V.C&&V.C.logo;V.C=camera(W,H);V.C.logo=l;
  if(!l){const im=new Image(),tmp=document.createElement("i");tmp.innerHTML=logo(V.G.ab[1]);im.onload=()=>{if(V&&V.C){V.C.logo=im;paint()}};im.src=tmp.querySelector("img").src}
  if(!V.f&&V.G.E.length){V.f=scene(V.G.E[Math.max(0,V.i)],V.G,null);V.f.t=0}paint()}
function fsBtn(){const b=$("[data-gd=fs]");b.setAttribute("aria-label",V.fs?"Exit full screen":"Full screen");b.title=V.fs?"Exit full screen":"Full screen";b.innerHTML=V.fs?SVG.nofs:SVG.fs}
function fullScreen(on){V.fs=on;$(".gd").classList.toggle("is-fs",on);if(on&&box.requestFullscreen&&!document.fullscreenElement)box.requestFullscreen().catch(()=>{});else if(!on&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});fsBtn();fit()}
const fit=()=>{if(V&&V.v==="live"&&V.C)size()};

/* ---------- playing it ---------- */
function begin(j){
  const E=V.G.E;if(j>=E.length){end();return}
  const e=E[j],pv=j===V.sh+1||V.sh===-1&&j===0?V.f:null;V.i=j-1;V.act=e;V.hold=0;V.sh=j;unask();V.f=scene(e,V.G,pv);banner(null);bar();btns();say(e.k==="pa"?`${P(e.b).n} against ${P(e.p).n}.`:e.k==="pc"?"A pitching change.":e.k==="end"?"":`${P(e.b).n} takes off from ${e.f?"second":"first"}.`);
  box.querySelectorAll(".gd-bt [data-p]").forEach(b=>b.classList.toggle("on",b.dataset.p===e.b||b.dataset.p===e.p));
  if(e.k==="end"){V.f.t=V.f.T;land()}}
function land(){
  const e=V.act;V.act=null;V.i=e.i;say(e.fin?"That's the game.":e.tx);banner(e);bar();chart();pane();
  if(!V.rm){if(e.pts){V.fx.cheer=1.6;if(e.r==="hr"){V.fx.conf=1.8;V.fx.cs=e.o}}else if(e.big)V.fx.cheer=.9}
  V.hold=e.r==="hr"?2:e.k==="end"?(e.fin?2.4:1.3):e.pts?1.9:.7+e.tx.length*.014;btns()}
const prevI=()=>{let j=V.i;const E=V.G.E;while(j>=0&&(E[j].k==="end"||V.key&&!E[j].big))j--;return j};
/* Is this one yours to call? */
function wants(){const L=V.G.L,s=L&&L.sit;if(!s||CM==="none"||V.auto)return false;if(CM==="all")return true;const d=Math.abs(s.sc[0]-s.sc[1]),sp=s.q[1]||s.q[2],any=s.q.some(Boolean);
  return s.t>=7&&d<=3&&(any||s.t>=9&&d<=1)||!!sp&&d<=2&&s.t>=5||s.o!==V.G.u&&s.st&&any&&s.bf>=s.left-1&&d<=4}
function feedIn(c){const L=V.G.L,h=L.sit&&L.sit.t+"|"+L.sit.o;L.step(c||"");grow(V.G);const s=S();if(s.live&&(c||!L.sit||L.sit.t+"|"+L.sit.o!==h))G0.save()}
/* The next moment to show, or -1 when it's your call */
function nextI(){const E=V.G.E,L=V.G.L;let j=V.i+1;if(L)for(;;j++){while(j>=E.length){if(L.over)return j;if(wants())return-1;feedIn()}if(!V.key||E[j].big||L.over&&j>=E.length-1)return j;V.i=j}
  if(V.key)while(j<E.length-1&&!E[j].big)j++;return j}
function go(){const i=V.i,j=nextI();if(j>=0){begin(j);return}V.act=null;if(V.i!==i){bar();chart();pane()}ask()}
function tick(ts){
  if(!V||V.v!=="live")return;V.raf=requestAnimationFrame(tick);const dt=Math.min(.05,(ts-(V.last||ts))/1000);V.last=ts;if(document.hidden)return;const fx=V.fx,run=V.play||V.one||V.ask;fx.cheer=Math.max(0,fx.cheer-dt);fx.conf=Math.max(0,fx.conf-dt);if(!run&&!fx.cheer&&!fx.conf&&!V.dirty)return;V.dirty=0;
  if(run){const d=dt*SP*1.15;
    if(V.ask){if(V.f.t<V.f.T)step(V.f,d)}
    else if(V.act){step(V.f,d);if(V.f.hr&&V.f.t>V.f.hr&&!V.f.said){V.f.said=1;banner(V.act);if(!V.rm)V.fx.cheer=2.2}if(V.f.t>=V.f.T)land()}
    else if(V.hold>0){V.hold-=d;if(V.f.t<V.f.T+.4)step(V.f,d);if(V.hold<=0&&V.one){V.one=0;btns()}}
    else if(V.play)go();
    if(!V||V.v!=="live")return}
  paint()}
/* Your call: the teams wait */
function ask(){const s=V.G.L.sit,E=V.G.E,e={k:"set",i:E.length,t:s.t,o:s.o,u:s.u,q:s.q,q2:s.q,u2:s.u,sc:s.sc,b:s.b,p:s.p};V.ask={e,pen:false};V.hold=0;V.one=0;V.f=scene(e,V.G,V.f&&V.f.e.t===s.t?V.f:null);banner(null);bar();btns();panel(1)}
function unask(){if(V.ask){V.ask=null;panel()}}
function panel(focus){
  const el=$(".gd-call"),A=V.ask;if(!el)return;$(".gd").classList.toggle("is-ask",!!A);el.hidden=!A;$("#gd-tx").hidden=!!A;if(!A){el.innerHTML="";fit();return}
  const s=V.G.L.sit,o=s.o,mine=o===V.G.u,d=s.sc[V.G.u]-s.sc[1-V.G.u],on=["first","second","third"].filter((_,i)=>s.q[i]),b=(k,t,x)=>`<button type="button" data-gdc="${k}"><b>${t}</b><small>${x}</small></button>`,f=s.q[0]&&!s.q[1]?0:s.q[1]&&!s.q[2]?1:-1,L=[];
  if(A.pen)s.pen.forEach(id=>{const p=P(id);L.push(b("pen:"+id,esc(p.n),`${p.ovr} rated${p.tired?`, pitched ${p.tired>1?"the last "+p.tired+" days":"yesterday"}`:", rested"}`))});
  else if(mine){L.push(b("","Swing away","No extra instructions."),b("power","Swing for the fences","More home runs, more strikeouts, fewer hits."),b("take","Work the count","More walks, less power."));if(f>=0)L.push(b("steal",`Steal ${f?"third":"second"}`,`${esc(last(s.q[f]))} makes it about ${Math.round(100*M.stealOdds(P(s.q[f]),f))}% of the time.`));if(s.u<2&&on.length)L.push(b("bunt","Bunt","Give up an out to move the runners."))}
  else{L.push(b("","Go right at him","Pitch as usual."),b("around","Pitch around him","More walks, much less damage."),b("walk","Walk him","Put him on first."));if(s.pen.length)L.push(b("+pen","Change pitchers",`${esc(last(s.p))} has faced ${pl(s.bf,"batter")}${s.bf>=s.left?" and is tired":""}.`))}
  el.innerHTML=`<p class="gd-q"><b>${mine?`${esc(P(s.b).n)} is up`:`${esc(P(s.b).n)} against your pitcher`}</b> <span>${at_(s)}, ${outs(s.u)}, ${on.length?`${on.length>1?"runners":"a runner"} on ${on.length===3?"every base":on.join(" and ")}`:"nobody on"}, ${d?(d>0?"up ":"down ")+Math.abs(d):"tied"}</span></p><p class="gd-lk">${A.pen?"Pick the new pitcher.":`${esc(P(s.b).n)} (${P(s.b).ovr}) against ${esc(P(s.p).n)} (${P(s.p).ovr}).`}</p><div class="gd-cs" role="group" aria-label="${A.pen?"Pick a pitcher":"Make the call"}">${L.join("")}</div><div class="gd-cx">${A.pen?'<button type="button" class="lnkb" data-gdc="-pen">Keep him in</button>':""}<button type="button" class="lnkb" data-gdc="auto">Let the staff handle the rest</button></div>`;
  fit();if(focus){const x=$("[data-gdc]",el);if(x)x.focus({preventScroll:true});if(innerWidth<900&&!V.fs)el.scrollIntoView({block:"nearest"})}}
function call(k){if(!V.ask)return;if(k==="+pen"||k==="-pen"){V.ask.pen=k==="+pen";panel(1);return}if(k==="auto"){mode("none");return}
  const j=V.G.E.length;feedIn(k);unask();V.one=V.play?0:1;V.sh=j-1;if(j<V.G.E.length)begin(j);else go();const b=$("[data-gd=play]");if(b)b.focus({preventScroll:true})}
function mode(v){CM=v;keep("mlb-call",v);box.querySelectorAll("[data-gdcm]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.gdcm===v));const n=$(".gd-n");if(n)n.textContent=callText();if(V.ask&&!wants()){unask();btns();V.hold=.01;if(!V.play)V.one=1;feedIn();begin(V.i+1)}}
/* Once a game you played is over, its result goes into the season */
function settle(){const L=V.G.L;if(!L)return;V.auto=1;let i=0;while(!L.over&&i++<900)L.step("");grow(V.G);const g=L.over;V.G.g=g;V.G.L=null;G0.settle(g)}
function end(){settle();cancelAnimationFrame(V.raf);V.v="done";V.act=null;V.ask=null;V.play=false;V.i=V.G.E.length-1;screen();const b=$(".gd-dn .pri");if(b)b.focus({preventScroll:true})}
function run(at_,key){V.v="live";if(key!=null)V.key=key;V.i=at_==null?-1:at_-1;V.act=null;V.ask=null;V.f=null;V.sh=-9;V.hold=0;V.fx={cheer:0,conf:0,cs:0};V.play=at_==null;V.one=at_==null?0:1;V.last=0;cancelAnimationFrame(V.raf);screen();if(at_==null)go();else begin(at_);btns();V.raf=requestAnimationFrame(tick);const b=$("[data-gd=play]");if(b)b.focus({preventScroll:true})}
function show(v){cancelAnimationFrame(V&&V.raf);V=v;box.hidden=false;["app","front"].forEach(i=>document.getElementById(i).inert=true);document.documentElement.style.overflow="hidden";screen();const b=$(".pri")||$("[data-gd=close]");if(b)b.focus({preventScroll:true})}
const fresh=(G,v,from)=>({G,v,i:v==="done"?G.E.length-1:-1,tab:"box",key:false,play:false,one:0,hold:0,f:null,C:null,sh:-9,fx:{cheer:0,conf:0,cs:0},from:from||"",rm:matchMedia("(prefers-reduced-motion:reduce)").matches});
function shut(){if(!V)return;const from=V.from;if(V.G.L&&V.v!=="pre")settle();cancelAnimationFrame(V.raf);if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});V=null;PT=null;box.hidden=true;$(".gd").innerHTML="";["app","front"].forEach(i=>document.getElementById(i).inert=false);document.documentElement.style.overflow="";G0.closed(from)}
function leave(on){let el=$(".gd-lv");if(on&&!el){el=document.createElement("div");el.className="gd-lv";el.setAttribute("role","alertdialog");el.setAttribute("aria-label","Leave the game?");el.innerHTML='<p><b>Leave the game?</b> Your staff will manage the rest and the final score will count.</p><button type="button" class="pri" data-gd="stay">Keep playing</button><button type="button" data-gd="leave">Let the staff finish</button>';$(".gd-h").after(el);$(".pri",el).focus()}else if(!on&&el)el.remove();fit()}
function start(){const s=S(),L=V.G.L;s.live=L.rec;G0.save();run(null,false)}
function act(a){
  if(a==="close"){if(V.v==="live"&&V.G.L){V.play=false;btns();leave(1);return}shut();return}if(a==="stay"){leave(0);return}if(a==="leave"){shut();return}
  if(a==="fs"){fullScreen(!V.fs);return}if(a==="start"){start();return}if(a==="full"||a==="key"){run(null,a==="key");return}if(a==="end"){leave(0);end();return}
  if(a==="play"){V.play=!V.play;V.one=0;btns();return}if(V.ask&&(a==="next"||a==="score"))return;
  if(a==="next"){if(V.act)land();V.fx.conf=V.fx.cheer=0;V.one=V.play?0:1;go();return}
  if(a==="back"){const p=prevI();if(p<0)return;V.one=V.play?0:1;V.act=null;V.fx.conf=V.fx.cheer=0;begin(p);chart();pane();btns();return}
  if(a==="score"){const E=V.G.E,L=V.G.L;let j=V.i+1+(V.act?1:0);for(;;j++){while(j>=E.length&&L&&!L.over){if(wants()){V.i=j-1;V.act=null;bar();chart();pane();go();return}feedIn()}if(j>=E.length-1||E[j].pts)break}V.one=V.play?0:1;V.act=null;begin(Math.min(j,E.length-1))}}
box.addEventListener("click",ev=>{if(!V)return;const q=a=>ev.target.closest(`[${a}]`);let b;
  if(b=q("data-gd")){act(b.dataset.gd);return}if(b=q("data-gdc")){call(b.dataset.gdc);return}if(b=q("data-gdcm")){mode(b.dataset.gdcm);return}
  if(b=q("data-gds")){SP=+b.dataset.gds;keep("mlb-speed",SP);box.querySelectorAll("[data-gds]").forEach(x=>x.setAttribute("aria-pressed",x===b));return}
  if(b=q("data-gdt")){V.tab=b.dataset.gdt;box.querySelectorAll("[data-gdt]").forEach(x=>x.setAttribute("aria-pressed",x===b));pane();$(".gd-p").scrollTop=0;return}
  if(b=q("data-gdj")){if(V.G.L&&V.ask)unask();run(+b.dataset.gdj);return}
  const k=hover(ev);if(k>=0)run(V.G.E[k].k==="end"?Math.max(0,k-1):k)});
box.addEventListener("change",ev=>{if(V&&"gdh"in ev.target.dataset)V.key=ev.target.checked});
for(const n of["pointermove","pointerdown"])box.addEventListener(n,ev=>{if(!V)return;
  if(V.v==="live"){const on=ev.target.tagName==="CANVAS";if(on||PT){PT=on?[ev.clientX,ev.clientY]:null;tip()}}
  const k=hover(ev),t=$(".gd-tt"),l=$(".gd-hr");if(!t)return;if(k<0){t.hidden=l.hidden=true;return}const e=V.G.E[k],p=V.cx[k+1][0]/6,o=e.wp>=.5?1:0;t.hidden=l.hidden=false;l.style.left=p+"%";t.style.left=Math.max(18,Math.min(82,p))+"%";t.textContent=`${at_(e)}, ${V.G.ab[0]} ${e.sc[0]}, ${V.G.ab[1]} ${e.sc[1]}, ${V.G.ab[o]} ${Math.round(100*(o?e.wp:1-e.wp))}%`});
box.addEventListener("pointerleave",ev=>{if(PT&&ev.pointerType!=="touch"){PT=null;tip()}});
/* Space plays and pauses, the arrows go back and on, F fills the screen, Escape closes */
document.addEventListener("keydown",ev=>{if(!V||document.getElementById("dlg").open)return;if(ev.key==="Tab"){const L=[...box.querySelectorAll("button,input,[tabindex='0']")].filter(x=>x.offsetParent&&!x.disabled),a=L[0],z=L[L.length-1];if(ev.shiftKey&&document.activeElement===a){ev.preventDefault();z.focus()}else if(!ev.shiftKey&&document.activeElement===z){ev.preventDefault();a.focus()}return}
  if(ev.key==="Escape"){ev.preventDefault();if($(".gd-lv"))leave(0);else if(V.fs)fullScreen(false);else act("close");return}if(/^f$/i.test(ev.key)&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey){ev.preventDefault();fullScreen(!V.fs);return}
  if(V.v!=="live"||ev.target.tagName==="INPUT")return;if(ev.key===" "&&ev.target.tagName!=="BUTTON"){ev.preventDefault();act("play")}else if(ev.key==="ArrowRight"){ev.preventDefault();act("next")}else if(ev.key==="ArrowLeft"){ev.preventDefault();act("back")}});
document.addEventListener("fullscreenchange",()=>{if(V&&!document.fullscreenElement&&V.fs)fullScreen(false);else fit()});
window.addEventListener("resize",fit);
/* the Back button leaves the game as it stands. It opens again with the league */
addEventListener("hashchange",()=>{if(V&&location.hash!=="#gm"){cancelAnimationFrame(V.raf);V=null;box.hidden=true;$(".gd").innerHTML="";["app","front"].forEach(i=>document.getElementById(i).inert=false);document.documentElement.style.overflow=""}});
window.MLBLIVE={
  open:()=>!!V,
  /* The next game, before the first pitch */
  play(){const s=S(),m=M.nextGame(s);if(!m)return;const L=M.liveGame(s,m,{seed:(Math.imul(s.seed^0x5bd1e995,31)+(s.day||0)*7919+(m.n||0))|0,calls:{},n:0});show(fresh(make(null,L),"pre"))},
  /* A finished game: its box score, and the replay when its log was kept */
  view(g,from){show(fresh(make(g,null),"done",from))},
  /* A game left open, by a closed tab for example, picked up where it was */
  resume(){const s=S(),r=s&&s.live;if(!r||V)return;const m=M.nextGame(s);if(!m){delete s.live;return}const n=r.n,c=Object.assign({},r.calls),L=M.liveGame(s,m,r);while(!L.over&&L.n<n)L.step(c[L.n]||"");const v=fresh(make(null,L),"live");v.i=v.G.E.length-1;V=null;show(v);if(v.i<0)go();else say("Welcome back. Your game is where you left it.");btns();V.raf=requestAnimationFrame(tick)},
  _:()=>V,_make:make,_upTo:upTo,_scene:scene,_step:step,_ball:ballAt,_paint:paint
};
})();
