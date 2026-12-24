/* The college football world: rosters, money, schedule, polls, playoff, recruiting and the portal.
   No screen code in here, so tests can run whole careers in Node. S is the saved state. */
(function(root){
"use strict";
var D=root.CFB_DATA||require("./data.js"),NOW=root.CFB_NOW||require("./now.js"),Sim=root.CFBSim||require("./sim.js"),clamp=Sim.clamp;
var L={},S=null;

/* ---------- Head coaches ----------
   ../coaches.js has the archetypes and the skill tree, this is where they touch the game. A point a game is worth 1/1.7 on a side of the ball's units */
var CL=root.Coaches||(typeof require!=="undefined"?require("../coaches.js"):null),nil=function(){return 0},IX=null;
function poWon(t){var n=S.post&&S.post.f.indexOf(t)>=0?S.post.f.indexOf(t)<L.RULES.byes?2:1:0;if(n)S.sch.slice(L.RULES.weeks+1).forEach(function(l){(l||[]).forEach(function(m){if(m.po&&m.hs!=null&&(m.hs>m.as?m.h:m.a)===t)n++})});return n}
var HC=L.HC=CL?CL.make({sport:"cfb",byIndex:true,bad:.3,S:function(){return S},teams:function(){return IX||(IX=L.T.map(function(t){return t.i}))},me:function(){return S.me},year:function(){return S.yr},
  on:function(){return S.ph==="season"},off:function(){return S.ph!=="season"},wins:function(t){return S.rec?Math.min(1,S.rec[t].w/13):0},rounds:function(t){return poWon(t)},champ:function(t){return !!S.post&&S.post.ch===t},
  label:function(t){return L.T[t].name},rivals:function(){return IX.filter(function(t){return L.T[t].conf===L.T[S.me].conf})},rivalsTitle:function(){return L.T[S.me].conf==="Ind"?"Every independent\u2019s coach":"Every coach in the "+L.T[S.me].conf}}):{eff:nil,own:nil,turn:nil,badge:nil,panel:nil};

/* ---------- Rules, checked December 2026 ---------- */
L.RULES={
  roster:105,            /* House settlement roster limit */
  years:5,               /* the NCAA's five seasons in five years: no redshirts */
  cap:21.3,              /* most a school can share with all its athletes, 2026-27, $M */
  fbShare:.75,           /* football's usual part of it (our estimate) */
  oneMove:2028,          /* from this portal on, a second transfer sits out a season (Protect College Sports Act) */
  games:12,weeks:14,field:24,byes:8};
L.POS=["QB","RB","WR","TE","T","IOL","EDGE","IDL","LB","CB","S","K","P"];
L.PNAME={QB:"Quarterback",RB:"Running back",WR:"Receiver",TE:"Tight end",T:"Tackle",IOL:"Guard and center",EDGE:"Edge rusher",IDL:"Defensive tackle",LB:"Linebacker",CB:"Cornerback",S:"Safety",K:"Kicker",P:"Punter"};
L.START={QB:1,RB:1,WR:3,TE:1,T:2,IOL:3,EDGE:2,IDL:2,LB:2,CB:3,S:2,K:1,P:1};
L.WANT={QB:4,RB:6,WR:11,TE:5,T:8,IOL:9,EDGE:8,IDL:9,LB:8,CB:8,S:7,K:1,P:1};
L.MIN={QB:2,RB:3,WR:6,TE:2,T:4,IOL:5,EDGE:4,IDL:4,LB:4,CB:5,S:3,K:1,P:1};
/* What a good power-conference starter costs, in $M, from ESPN's October 2026 survey of general managers */
L.PRICE={QB:1.9,RB:.5,WR:.7,TE:.42,T:.9,IOL:.55,EDGE:.85,IDL:.75,LB:.48,CB:.62,S:.55,K:.1,P:.08};
L.YR=["","Freshman","Sophomore","Junior","Senior","Fifth year"];L.YS=["","FR","SO","JR","SR","5th"];
L.CONFS=["ACC","American","Big 12","Big Ten","CUSA","Ind","MAC","Mountain West","Pac-12","SEC","Sun Belt"];
L.P4={ACC:1,"Big 12":1,"Big Ten":1,SEC:1};
L.T=D.teams.map(function(t,i){return {i:i,ab:t[0],name:t[1],nick:t[2],espn:t[3],conf:t[4],sp:t[5],pr:t[6],c1:t[7],c2:t[8]}});
L.SRC=D.src;L.at={};L.T.forEach(function(t){L.at[t.ab]=t.i});
L.power=function(t){return !!L.P4[L.T[t].conf]||L.T[t].ab==="ND"};
/* Played on the last weekend, when both are in one league */
var RIV=[["MICH","OSU"],["IND","PUR"],["ORE","WASH"],["USC","UCLA"],["MINN","WIS"],["ILL","NU"],["IOWA","NEB"],["PSU","MSU"],["MD","RUTG"],
 ["ALA","AUB"],["TEX","TA&M"],["MISS","MSST"],["MIZ","OU"],["TENN","VAN"],["LSU","ARK"],["FLA","UGA"],["SC","UK"],
 ["UTAH","BYU"],["ARIZ","ASU"],["KU","KSU"],["TCU","BAY"],["TTU","HOU"],["CIN","WVU"],["ISU","UCF"],["OKST","COLO"],
 ["STAN","CAL"],["UNC","NCST"],["DUKE","WAKE"],["UVA","VT"],["MIA","FSU"],["PITT","SYR"],["CLEM","GT"],["BC","SMU"]];

/* ---------- Chance ---------- */
function rnd(){S.rs=(S.rs+0x6D2B79F5)|0;var t=Math.imul(S.rs^S.rs>>>15,1|S.rs);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
function rs(seed){return function(){seed=(seed+0x6D2B79F5)|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
function g(m,s){return m+Sim.gauss(rnd)*s}
function ri(a,b){return a+Math.floor(rnd()*(b-a+1))}
function shuf(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1)),x=a[i];a[i]=a[j];a[j]=x}return a}
function by(f,d){return function(a,b){return (f(a)-f(b))*(d||1)}}
function sum(a){return a.reduce(function(x,y){return x+y},0)}
function name(){return D.first[Math.floor(rnd()*D.first.length)]+" "+D.last[Math.floor(rnd()*D.last.length)]}

/* ---------- Players ----------
   {i id, n name, p position, y year in school, o rating, t ceiling, $ pay in $M, m moves made, l loyalty 0-1, r real, j weeks hurt, so sitting out this season,
   go 1 you put him in the portal, 2 he said he's going} */
function mk(pos,y,o,t,x){o=Math.round(clamp(o,38,99));return Object.assign({i:++S.id,n:name(),p:pos,y:y,o:o,t:Math.round(clamp(Math.max(o,t),o,99)),$:0,m:0,l:Math.round(rnd()*100)/100},x||{})}
/* What the market would pay him. Young players are paid partly for what they could become */
L.value=function(p){var e=p.o+(p.t-p.o)*(p.y<=2?.3:.12),v=L.PRICE[p.p]*Math.exp((e-85.5)/6.2);return v<.02?0:Math.round(v*100)/100};
L.team=function(t){return S.ros[t]};
L.me=function(){return S.ros[S.me]};
/* Any player in the country, with his school */
L.who=function(id){for(var t=0;t<S.ros.length;t++){var p=L.find(id,t);if(p)return {p:p,t:t}}return null};
L.find=function(id,t){var l=S.ros[t==null?S.me:t];for(var i=0;i<l.length;i++)if(l[i].i===id)return l[i];return null};
L.payroll=function(t){return Math.round(sum(S.ros[t].map(function(p){return p.go&&S.ph==="keep"?0:p.$}))*100)/100};
/* A school's money for players: its share of revenue, held to the cap, and what boosters and sponsors add */
L.pool=function(t){var p=S.pr[t],v=(L.power(t)?3.2:1.1)+(L.power(t)?30:23)*Math.pow(p/100,1.9)+(S.bump[t]||0),s=Math.min(L.RULES.cap*L.RULES.fbShare,v*.72);return {all:Math.round(v*10)/10,share:Math.round(s*10)/10,nil:Math.round((v-s)*10)/10}};
L.room=function(){var x=L.pool(S.me).all-L.payroll(S.me);if(S.por)x-=sum(S.por.map(function(e){return e.me||0}));return Math.round(x*100)/100};
/* Players in the order they play: yours, then the best */
L.depth=function(t,all){
  var P={},ord=t===S.me?S.dep:null;L.POS.forEach(function(k){P[k]=[]});
  S.ros[t].forEach(function(p){if(all||!p.j&&!p.so)P[p.p].push(p)});
  /* every quarterback hurt: the one closest to healthy plays through it, so somebody throws the passes */
  if(!P.QB.length){var q=S.ros[t].filter(function(p){return p.p==="QB"&&!p.so}).sort(function(a,b){return a.j-b.j})[0];if(q)P.QB.push(q)}
  L.POS.forEach(function(k){var o=ord&&ord[k],ix={};if(o)o.forEach(function(id,i){ix[id]=i+1});P[k].sort(function(a,b){if(o){var x=ix[a.i]||999,y=ix[b.i]||999;if(x!==y)return x-y}return b.o-a.o||a.i-b.i})});return P};
L.move=function(id,up){var p=L.find(id),l=L.depth(S.me,true)[p.p].map(function(q){return q.i}),i=l.indexOf(id),j=i+(up?-1:1);if(j<0||j>=l.length)return;l[i]=l[j];l[j]=id;S.dep[p.p]=l};
/* Two players trade places in the order, or one goes last */
L.swap=function(a,b){var p=L.find(a),q=L.find(b);if(!p||q&&q.p!==p.p||a===b)return false;var l=L.depth(S.me,true)[p.p].map(function(x){return x.i}),i=l.indexOf(a),j=q?l.indexOf(b):l.length-1;l[i]=l[j];l[j]=a;S.dep[p.p]=l;return true};
L.auto=function(){S.dep={}};
L.ovr=function(t){var u=Sim.units(L.depth(t));return {off:Math.round((u.po+u.ro)/2),def:Math.round((u.pd+u.rd)/2),all:Math.round((u.po*.28+u.ro*.22+u.pd*.28+u.rd*.22)*10)/10,u:u}};
function pot(o,y){return o+Math.max(0,g([0,11,8,5.5,3,.5][y],[0,5,4.5,3.5,2.5,1][y]))}

/* ---------- A new world ---------- */
L.create=function(me,seed){
  S={v:1,id:0,rs:seed==null?Math.floor(Math.random()*2147483647):seed,yr:2027,me:me,ph:"keep",wk:0,pr:L.T.map(function(t){return t.pr}),bump:{},sty:[],plan:{off:"bal",def:"bal"},dep:{},ros:[],hist:[],car:[],trust:60,since:2027,staff:{off:1,def:1,rec:1},pts:0,news:[]};S.id0=S.rs;
  /* Real players with their EA Sports College Football ratings, then this year's signees, then made-up freshmen for the open spots */
  var ros0=L.T.map(function(){return []});
  D.real.forEach(function(r){ros0[L.at[r[2]]].push(mk(r[1],r[3],r[4],Math.max(r[5],pot(r[4],r[3])),{r:1,n:r[0]}))});
  D.fresh.forEach(function(r){ros0[L.at[r[2]]].push(mk(r[1],1,79-r[3]*.025+g(0,1.2),98-r[3]*.035+g(0,2),{r:1,n:r[0]}))});
  S.bye=D.gone.filter(function(r){return L.at[r[2]]===me}).map(function(r){return {n:r[0],p:r[1],o:r[3],d:r[4]}});
  L.T.forEach(function(t,i){
    S.sty[i]=t.ab==="ARMY"||t.ab==="NAVY"||t.ab==="AF"?-.3:Math.round(clamp(g(0,.05),-.12,.12)*100)/100;var ros=S.ros[i]=ros0[i];freshmen(i,S.pr[i]);
    var ask=sum(ros.map(L.value)),f=clamp(L.pool(i).all*.84/ask,.2,.92);ros.forEach(function(p){p.$=Math.round(L.value(p)*f*(.85+rnd()*.3)*100)/100})});
  S.last=L.T.map(function(t){return t.sp});S.srs=S.last.slice();
  /* The real ones who have already said they're leaving, and the committee's last top 25 */
  announce();
  S.rk=firstRank();
  keepOpen();goals();return S};
function announce(){S.nw=1;Object.keys(NOW.out).forEach(function(ab){S.ros[L.at[ab]].forEach(function(p){if(p.r&&NOW.out[ab].indexOf(p.n)>=0)p.go=2})})}
function firstRank(){var top=NOW.rank.map(function(ab){return L.at[ab]});return top.concat(L.T.map(function(t){return t.i}).filter(function(t){return top.indexOf(t)<0}).sort(by(function(t){return L.T[t].sp},-1)))}
L.load=function(s){S=s;if(!S.rk)S.rk=firstRank();if(!S.nw&&S.yr===2027&&S.ph==="keep")announce();return S};
L.state=function(){return S};

/* ---------- January: who stays ---------- */
function rankAt(p,t){var n=0;S.ros[t].forEach(function(q){if(q.p===p.p&&(q.o>p.o||q.o===p.o&&q.i<p.i))n++});return n}
/* The chance he leaves for the portal, and why */
L.risk=function(p,t){
  t=t==null?S.me:t;var v=L.value(p),d=v-p.$,r=.02,why=[];if(p.go)return {p:1,why:[p.go===2?"said he\u2019s entering the portal":"you\u2019re putting him in the portal"],ask:v};
  if(v>=.05&&d/v>.08){r+=clamp((d/v-.08)*.95,0,.62)*Math.min(1,.45+v/.5);if(d/v>.2)why.push("underpaid")}
  var k=rankAt(p,t),s=L.START[p.p];if(p.y>=2&&k>=s+(s>1?1:0)&&p.o>=68){r+=k>=s*2+1?.2:.12;why.push("wants to play")}
  if(S.trust<30&&t===S.me)r+=.06;r*=1.25-.6*p.l;if(p.m&&S.yr>=L.RULES.oneMove){r*=.3;why.push("would have to sit out")}
  r*=1-HC.eff(t,"keep");return {p:clamp(r,.01,.9),why:why,ask:v}};
function keepOpen(){S.ph="keep";S.por=null;S.stay={}}
/* Pay is what you'd give him this year. He can always be offered less than he makes, at a risk */
L.setPay=function(id,v){var p=L.find(id);if(!p)return "No such player";if(S.ph!=="keep")return "Pay is set in January";v=Math.max(0,Math.round(v*100)/100);if(v>p.$&&v-p.$>L.room()+.001)return "That's more than you have left";p.$=v;return ""};
L.cut=function(id){var t=S.ros[S.me],p=L.find(id);if(!p)return;t.splice(t.indexOf(p),1);if(S.por&&S.ph==="portal")S.por.push(entry(p,S.me,true))};
/* Every computer team pays what it can, starting with those who matter */
function cpuPay(t){var l=S.ros[t],ask=sum(l.map(L.value)),f=ask?Math.min(1,L.pool(t).all*.9/ask):1;l.forEach(function(p){p.$=Math.round(L.value(p)*f*100)/100})}

/* ---------- The portal ----------
   An entry: {p player, f old team, ask, s suitors [[team, offer]], me your offer, d where he went (-1 still open)} */
function likes(t,p,ask,offer){ /* how a player weighs a school */
  var k=rankAt(p,t),s=L.START[p.p],play=k<s?18:k<s*2?8:0;return 44*Math.min(1.7,ask>0?offer/ask:1)+S.pr[t]*.3+play+(S.srs[t]||0)*.12+22*HC.eff(t,"draw")}
L.like=function(e,t,offer){return likes(t,e.p,e.ask,offer)+(((e.p.i*31+t*17)%23)-11)*.5};
function entry(p,f,cut){
  var ask=Math.max(.02,Math.round(L.value(p)*(1+rnd()*.25)*100)/100);
  return {p:p,f:f,ask:ask,s:[],me:0,d:-1,cut:cut?1:0}}
/* Put anyone in the portal, from any school. While it's open he goes straight in. Any other time he goes when it next opens */
L.force=function(id){
  var w=L.who(id);if(!w)return "He\u2019s already in the portal";
  if(S.ph!=="portal"){w.p.go=1;return ""}
  var l=S.ros[w.t],e;l.splice(l.indexOf(w.p),1);e=entry(w.p,w.t);e.fx=1;S.free[w.t]+=w.p.$;suitors(e);S.por.push(e);S.por.sort(by(function(x){return x.p.o},-1));if(w.t===S.me)S.left.push({i:id,n:w.p.n,p:w.p.p,o:w.p.o});return ""};
/* Change your mind about it. Someone who announced it himself has made his choice */
L.unforce=function(id){
  var w=L.who(id);if(w){if(w.p.go===1)delete w.p.go;return}
  var e=S.por&&S.por.filter(function(x){return x.p.i===id&&x.fx&&x.d<0})[0];if(!e)return;S.por.splice(S.por.indexOf(e),1);S.ros[e.f].push(e.p);S.free[e.f]-=e.p.$;S.left=S.left.filter(function(x){return x.i!==id})};
/* Everyone due to go in when it next opens */
L.leaving=function(){var o=[];S.ros.forEach(function(l,t){l.forEach(function(p){if(p.go)o.push({p:p,t:t})})});return o.sort(by(function(x){return x.p.o},-1))};
function need(t,pos){var n=0;S.ros[t].forEach(function(p){if(p.p===pos)n++});return L.WANT[pos]-n}
function suitors(e){
  var p=e.p,c=[];for(var i=0;i<26;i++){var t=ri(0,L.T.length-1);if(t===S.me||t===e.f||c.indexOf(t)>=0)continue;var k=rankAt(p,t);if(k>=L.START[p.p]*2+1)continue;var str=S.pr[t]*.16+70;if(p.o<str-9||p.o>str+20)continue;c.push(t)}
  c.sort(by(function(t){return rankAt(p,t)*2-S.pr[t]*.12+rnd()*6}));e.s=c.slice(0,ri(2,4)).filter(function(t){return S.free[t]>e.ask*.7}).map(function(t){return [t,Math.round(e.ask*(.8+rnd()*.35)*100)/100]})}
L.openPortal=function(){
  if(S.ph!=="keep")return;S.por=[];S.free=[];var out=[];
  L.T.forEach(function(t,i){if(i!==S.me)cpuPay(i);var l=S.ros[i];
    l.filter(function(p){return p.go||rnd()<L.risk(p,i).p*(i===S.me?1:.8)}).forEach(function(p){if(p.y===1&&S.yr===2027&&p.r&&!p.go)return;delete p.go;l.splice(l.indexOf(p),1);out.push([p,i])});S.free[i]=L.pool(i).all-L.payroll(i)});
  S.left=out.filter(function(x){return x[1]===S.me}).map(function(x){return {i:x[0].i,n:x[0].n,p:x[0].p,o:x[0].o}});
  out.forEach(function(x){S.por.push(entry(x[0],x[1]))});S.por.sort(by(function(e){return e.p.o},-1));S.por.forEach(suitors);S.ph="portal";S.day=1;S.got=[]};
L.offer=function(id,v){var e=S.por.filter(function(x){return x.p.i===id})[0];if(!e||e.d>=0)return "He has already signed";v=Math.max(0,Math.round(v*100)/100);
  if(v-e.me>L.room()+.001)return "That's more than you have left";if(v&&!e.me&&S.ros[S.me].length+S.por.filter(function(x){return x.me&&x.d<0}).length>=L.RULES.roster)return "You're at the 105-man limit";e.me=v;return ""};
/* The best offer in front of him besides yours */
L.best=function(e){var b=null;e.s.forEach(function(x){var v=L.like(e,x[0],x[1]);if(!b||v>b.v)b={t:x[0],o:x[1],v:v}});return b};
L.standing=function(e){if(!e.me)return "";var b=L.best(e),v=L.like(e,S.me,e.me);if(v<38)return "low";return !b||v>=b.v+3?"lead":v>=b.v-3?"close":"behind"};
function land(e,t,pay){e.d=t;e.p.$=pay;e.p.m++;if(e.p.m>1&&S.yr>=L.RULES.oneMove)e.p.so=1;S.ros[t].push(e.p);if(t===S.me)S.got.push(e.p.i);else S.free[t]-=pay;e.me=0}
L.portalDay=function(){
  if(S.ph!=="portal")return [];var n=[],end=S.day>=3;
  S.por.forEach(function(e){if(e.d>=0)return;
    e.s=e.s.filter(function(x){return S.free[x[0]]>=x[1]&&S.ros[x[0]].length<100});
    if(e.me&&!end&&e.s.length&&L.standing(e)==="lead"&&rnd()<.4){var x=e.s[ri(0,e.s.length-1)],up=Math.round(x[1]*(1.1+rnd()*.2)*100)/100;if(up<=S.free[x[0]]&&up<=e.ask*1.6)x[1]=up}
    if(!end&&rnd()>(S.day===1?.4:.55))return;
    var b=L.best(e),c=[];if(b)c.push([b.t,b.v+g(0,2.5),b.o]);if(e.me){var v=L.like(e,S.me,e.me);if(v>=38)c.push([S.me,v+g(0,2.5),e.me])}
    if(!c.length){if(e.me&&end)e.me=0;return}c.sort(function(a,b){return b[1]-a[1]});var had=e.me;land(e,c[0][0],c[0][2]);if(had)n.push({n:e.p.n,p:e.p.p,o:e.p.o,t:c[0][0],i:e.p.i,$:c[0][2]})});
  S.day++;S.res=n;if(end)portalClose();return n};
function portalClose(){
  /* Whoever is left takes a smaller school's last spot */
  S.por.filter(function(e){return e.d<0}).forEach(function(e){var c=[];for(var i=0;i<14;i++){var t=ri(0,L.T.length-1);if(t!==S.me&&t!==e.f&&S.ros[t].length<92)c.push(t)}if(!c.length)return;c.sort(by(function(t){return Math.abs(S.pr[t]*.16+68-e.p.o)*1.5-need(t,e.p.p)*2}));land(e,c[0],Math.min(Math.max(0,S.free[c[0]]),Math.round(e.ask*.5*100)/100))});
  S.in=S.got.map(function(id){var p=L.find(id);return p?{i:p.i,n:p.n,p:p.p,o:p.o}:null}).filter(Boolean);S.por=null;S.ph="camp";L.T.forEach(function(t,i){fill(i)})}
/* Made-up freshmen, until a team has 85 */
function freshmen(i,pr){var b=60+pr*.1,l=S.ros[i],nd=[];L.POS.forEach(function(k){for(var n=need(i,k);n>0;n--)nd.push([k,n/L.WANT[k]])});nd.sort(by(function(x){return x[1]},-1));nd.forEach(function(x){if(l.length>=85)return;var o=g(b,2.8);l.push(mk(x[0],1,o,o+Math.max(2,g(11,5)),{h:2}))})}
/* Walk-ons, so nobody is ever short of a position */
function fill(t){var b=58+S.pr[t]*.06;L.POS.forEach(function(k){var n=0;S.ros[t].forEach(function(p){if(p.p===k&&!p.so)n++});for(;n<(t===S.me?L.MIN[k]:Math.min(L.WANT[k],L.MIN[k]+2));n++){var y=ri(1,3),o=g(b,3);S.ros[t].push(mk(k,y,o,pot(o,y)-3,{w:1}))}})}

/* ---------- Schedule ---------- */
function rounds(l){ /* everyone meets everyone, a round at a time; -1 is a week off */
  l=l.slice();if(l.length%2)l.push(-1);var n=l.length,R=[];for(var r=0;r<n-1;r++){var x=[];for(var i=0;i<n/2;i++){var a=l[i],b=l[n-1-i];if(a>=0&&b>=0)x.push([a,b])}R.push(x);l.splice(1,0,l.pop())}return R}
function schedule(){
  var W=L.RULES.weeks,wk=[],met={},cnt=L.T.map(function(){return 0}),busy=[],home=L.T.map(function(){return 0}),i;for(i=0;i<W;i++){wk.push([]);busy.push({})}
  function put(w,a,b,c){if(rnd()<.5?home[a]>home[b]:home[a]>=home[b]){var x=a;a=b;b=x}home[a]++;home[b]--;wk[w].push({h:a,a:b,c:c?1:0});busy[w][a]=busy[w][b]=1;met[a+"-"+b]=met[b+"-"+a]=1;cnt[a]++;cnt[b]++}
  var cg={ACC:9,"Big 12":9,"Big Ten":9,SEC:9,American:8,"Sun Belt":8,CUSA:8,MAC:8,"Mountain West":8,"Pac-12":7};
  Object.keys(cg).forEach(function(c){
    var T=L.T.filter(function(t){return t.conf===c}).map(function(t){return t.i}),l=[],r=[],pairs=RIV.map(function(p){return [L.at[p[0]],L.at[p[1]]]}).filter(function(p){return T.indexOf(p[0])>=0&&T.indexOf(p[1])>=0});
    shuf(pairs);var rest=shuf(T.filter(function(t){return !pairs.some(function(p){return p[0]===t||p[1]===t})}));while(rest.length>1)pairs.push([rest.pop(),rest.pop()]);
    if(rest.length)l.push(rest[0]);pairs.forEach(function(p){if(rnd()<.5)p.reverse();l.push(p[0]);r.unshift(p[1])});var odd=T.length%2,full=odd?[-1].concat(l.slice(1),r):l.concat(r);
    /* With an odd number, the leftover team sits out rivalry week */
    var R=odd?rounds2(l[0],pairs):rounds(full),first=R.shift(),n=cg[c]-1,use=shuf(R).slice(0,n),days=[];for(i=4;i<W-1;i++)days.push(i);shuf(days);
    first.forEach(function(x){put(W-1,x[0],x[1],1)});use.forEach(function(x,j){x.forEach(function(m){put(days[j],m[0],m[1],1)})});
    if(odd){var short=shuf(T.filter(function(t){return cnt[t]<cg[c]}));for(var d=n;d<days.length+1&&short.length>1;d++){var w=d<days.length?days[d]:3;for(i=0;i<short.length;i++)for(var j=i+1;j<short.length;j++){var a=short[i],b=short[j];if(a>=0&&b>=0&&!met[a+"-"+b]&&!busy[w][a]&&!busy[w][b]){put(w,a,b,1);short[i]=short[j]=-1}}short=short.filter(function(t){return t>=0})}}});
  /* Independents first, since they need twelve; then everyone else in September */
  var ind=[L.at.ND,L.at.CONN];
  for(var w=W-1;w>=0;w--)ind.forEach(function(t){if(cnt[t]>=12||busy[w][t]||w>=4&&cnt[t]>=9)return;var c=L.T.filter(function(o){return o.i!==t&&!busy[w][o.i]&&cnt[o.i]<12&&!met[t+"-"+o.i]&&(w>=4||rnd()<.5)}).map(function(o){return o.i});if(!c.length)return;c.sort(by(function(o){return (t===ind[0]?-(L.power(o)?60:0)-S.pr[o]*.4:Math.abs(S.pr[o]-38))+rnd()*35+(L.T[o].conf==="ACC"&&t===ind[0]?-20:0)}));put(w,t,c[0],0)});
  for(w=0;w<W;w++){
    var free=shuf(L.T.filter(function(t){return !busy[w][t.i]&&cnt[t.i]<12&&(w<4||12-cnt[t.i]>0)}).map(function(t){return t.i}));
    free.sort(by(function(t){return -(12-cnt[t])*10-rnd()*8}));
    free.forEach(function(t){if(busy[w][t]||cnt[t]>=12)return;var left=4-w;if(w<4&&12-cnt[t]<left&&rnd()<.3)return;
      var c=free.filter(function(o){return o!==t&&!busy[w][o]&&cnt[o]<12&&!met[t+"-"+o]&&L.T[o].conf!==L.T[t].conf});
      if(c.length&&(w===0||rnd()<.86)){c.sort(by(function(o){return Math.abs(S.pr[o]-S.pr[t]+(L.power(t)?14:-14))+rnd()*60}));put(w,t,c[0],0)}
      else if(!met["fcs"+t]&&(w<4||w>8)){met["fcs"+t]=1;var f=Math.floor(rnd()*FCS.length);wk[w].push({h:t,a:-1-f,c:0});busy[w][t]=1;cnt[t]++;home[t]++}})}
  /* Anyone still short plays an FCS team in an open week */
  L.T.forEach(function(t){for(var w=0;w<W&&cnt[t.i]<12;w++)if(!busy[w][t.i]){wk[w].push({h:t.i,a:-1-Math.floor(rnd()*FCS.length),c:0});busy[w][t.i]=1;cnt[t.i]++}});
  S.sch=wk}
/* Odd leagues: the circle turns with one team off each time, starting with the rivalry pairs */
function rounds2(off,pairs){var l=[-1],r=[off];pairs.forEach(function(p){l.push(p[0]);r.unshift(p[1])});return rounds(l.concat(r))}
var FCS=L.FCS=["Montana","Montana State","South Dakota State","South Dakota","Villanova","Youngstown State","Illinois State","Southern Illinois","UC Davis","Idaho","Richmond","William & Mary","Furman","Mercer","Chattanooga","Eastern Washington","Weber State","Northern Iowa","Holy Cross","Lehigh","Rhode Island","New Hampshire","Maine","Stony Brook","Monmouth","Elon","Tarleton State","Abilene Christian","Stephen F. Austin","Lamar","McNeese","Nicholls","SE Louisiana","Jackson State","Alcorn State","Southern","Grambling","Florida A&M","NC Central","SC State","Howard","Austin Peay","Tennessee State","Eastern Kentucky","Murray State","Portland State","Northern Arizona","The Citadel","Wofford","Samford"];
L.tname=function(t){return t<0?FCS[-1-t]:L.T[t].name};
L.tab=function(t){return t<0?FCS[-1-t]:L.T[t].ab};

/* ---------- The season ---------- */
function goals(){
  var t=S.me,p=S.pr[t],e=clamp(Math.round(6+(L.ovr(t).all-(L.power(t)?79:75))*.62),2,11);
  S.goal={w:e,po:p>=80||p>=60&&e>=9||!L.power(t)&&e>=10,ti:p>=94,rec:Math.max(1,Math.round(prRank(t)*1.05))}}
function prRank(t){return 1+S.pr.filter(function(v){return v>S.pr[t]}).length}
L.startSeason=function(){
  var r=S.ros[S.me];if(r.length>L.RULES.roster)return "Get down to "+L.RULES.roster+" players first. You have "+r.length+".";
  S.ros.forEach(function(l,i){fill(i);if(i!==S.me&&l.length>95){l.sort(by(function(p){return p.o+p.t},-1));var k=l.slice(0,95);S.ros[i]=k;fill(i)}});
  L.T.forEach(function(t,i){S.ros[i].forEach(function(p){p.j=0;p.gs=p.o})});
  goals();schedule();S.ph="season";S.wk=0;S.st={};S.rec=L.T.map(function(){return {w:0,l:0,cw:0,cl:0,pf:0,pa:0}});S.box={};S.news=[];S.post=null;S.champ=null;S.inj=[];S.hrs=null;makeClass();rank();S.pre=S.rk.slice(0,25);return ""};
var PLANO={bal:{},run:{sty:-.13,op:"run"},quick:{sty:.05,op:"quick"},deep:{sty:.12,op:"deep"}},PLAND={bal:"",run:"run",pass:"pass",blitz:"blitz"};
function side(t,m){ /* m: the game, for what a coach adds at home and in the playoff */
  if(t<0){var P={},b=66+((-t*7)%6);L.POS.forEach(function(k){P[k]=[];for(var j=0;j<L.MIN[k];j++){var h=((-t)*131+L.POS.indexOf(k)*37+j*17)>>>0;P[k].push({i:t*1000-L.POS.indexOf(k)*20-j,x:1,n:D.first[h*7%D.first.length]+" "+D.last[h*13%D.last.length],p:k,o:b-j*2})}});return {t:t,name:FCS[-1-t],ab:FCS[-1-t],p:P,u:Sim.units(P),style:0}}
  var d=L.depth(t),x={t:t,name:L.T[t].name,ab:L.T[t].name,p:d,u:Sim.units(d),style:S.sty[t]};
  if(t===S.me){var o=PLANO[S.plan.off]||{};x.style=(o.sty||0);x.oplan=o.op;x.dplan=PLAND[S.plan.def];["po","ro"].forEach(function(k){x.u[k]+=(S.staff.off-1)*.6});["pd","rd"].forEach(function(k){x.u[k]+=(S.staff.def-1)*.6})}
  var b=((m&&m.h===t&&!m.n?HC.eff(t,"home"):0)+(m&&m.po?HC.eff(t,"big"):0))/2,co=(HC.eff(t,"off")+b)/1.7,cd=(HC.eff(t,"def")+b)/1.7;x.u.po+=co;x.u.ro+=co;x.u.pd+=cd;x.u.rd+=cd;
  return x}
L.gameOf=function(t,w){w=w==null?S.wk:w;var l=S.sch&&S.sch[w];if(!l)return null;for(var i=0;i<l.length;i++)if(l[i].h===t||l[i].a===t)return l[i];return null};
/* Your own game, ready to be played a snap at a time */
L.playMine=function(){
  var m=L.gameOf(S.me);if(!m||m.hs!=null||S.ph!=="season")return null;if(S.pd&&S.pd.w===S.wk)return L.again(S.pd,S.pd.n);
  return L.again(ticket(m))};
/* Calls you've made so far, so a closed tab doesn't lose the game */
L.keepMine=function(G){S.pd=Object.assign(G.tk,{w:S.wk,calls:G.calls,n:G.n})};
/* A ticket is all it takes to play a game again: its seed and who was on the field that day */
var DEEP=6;
function pack(x){if(x.t<0)return {t:x.t};var p={};L.POS.forEach(function(k){p[k]=x.p[k].slice(0,DEEP).map(function(q){return [q.i,q.n,q.o]})});return {t:x.t,p:p,u:x.u,style:x.style,oplan:x.oplan,dplan:x.dplan}}
function unpack(x){if(x.t<0)return side(x.t);var p={};L.POS.forEach(function(k){p[k]=x.p[k].map(function(q){return {i:q[0],n:q[1],o:q[2],p:k}})});return {t:x.t,name:L.T[x.t].name,ab:L.T[x.t].name,p:p,u:x.u,style:x.style,oplan:x.oplan,dplan:x.dplan}}
function ticket(m){return {s:Math.floor(rnd()*2147483647),n0:m.n?1:0,t:[pack(side(m.h,m)),pack(side(m.a,m))]}}
/* n stops at a snap, for a game that isn't over. Otherwise the whole game is played */
L.again=function(k,n){var G=new Sim.Game(unpack(k.t[0]),unpack(k.t[1]),{seed:k.s,neutral:!!k.n0,log:true});G.tk=k;return n==null?G:G.replay(k.calls,n)};
/* The stat lines of a finished game */
L.boxOf=function(m,k){var G=L.again(k).replay(k.calls);return {m:m,ln:G.ln,tm:G.tm,box:[0,1].map(function(i){return lines(G,i)})}};
L.odds=function(m){ /* the home side's chance, from how strong the two are */
  var a=side(m.h,m),b=side(m.a,m),f=function(u){return u.po*.28+u.ro*.22+u.pd*.28+u.rd*.22},x=(f(a.u)-f(b.u))*3.4+(m.n?0:4.2);return {m:x,p:1/(1+Math.exp(-x/8.8))}};
function settle(m,G,w){
  m.hs=G.sc[0];m.as=G.sc[1];if(G.ot)m.ot=G.ot;
  var post=w>=L.RULES.weeks;[[m.h,0],[m.a,1]].forEach(function(x){var t=x[0],i=x[1];if(t<0)return;var r=S.rec[t],win=G.sc[i]>G.sc[1-i];r.pf+=G.sc[i];r.pa+=G.sc[1-i];if(win)r.w++;else r.l++;if(m.c&&!post){if(win)r.cw++;else r.cl++}});
  for(var id in G.st){if(+id<0)continue;var s=S.st[id]=S.st[id]||{},n=G.st[id];for(var k in n)s[k]=(s[k]||0)+n[k]}
  G.hurt.forEach(function(x){var p=x[1],t=G.t[x[0]].t;if(!p||p.x||t<0||p.j||rnd()<HC.own(t,"health"))return;var u=rnd(),n=u<.55?ri(1,2):u<.85?ri(3,5):ri(6,16);p.j=n+1;if(t===S.me)S.inj.push({i:p.i,n:p.n,p:p.p,w:n,at:w})});
  if(m.h===S.me||m.a===S.me){S.last1={w:w,m:m,ln:G.ln,tm:G.tm,box:[0,1].map(function(i){return lines(G,i)})};S.box[w]=S.last1}}
function lines(G,i){var o=[],P=G.t[i].p;L.POS.forEach(function(k){(P[k]||[]).forEach(function(p){var s=G.st[p.i];if(s&&Object.keys(s).length>1)o.push({i:p.i,n:p.n,p:p.p,s:s})})});return o}
/* Play the week. G is your game if you watched it */
L.playWeek=function(G){
  if(S.ph!=="season")return;var w=S.wk,l=S.sch[w]||[],tk=[];
  if(!G&&S.pd&&S.pd.w===w)G=L.playMine();delete S.pd;
  l.forEach(function(m,i){if(m.hs!=null)return;var mine=(m.h===S.me||m.a===S.me)&&G,k=mine?G.tk:ticket(m),x=mine?G.finish():new Sim.Game(side(m.h,m),side(m.a,m),{seed:k.s,neutral:!!m.n}).finish();if(mine)k.calls=G.calls;tk[i]=k;settle(m,x,w)});
  if(L.onWeek)L.onWeek(w,tk);
  /* What the weekly recap says besides the scores */
  var sm=S.sum={w:w,r0:S.rk.indexOf(S.me)+1,pr:S.rk.slice(0,25),hurt:S.inj.filter(function(x){return x.at===w}),back:[],up:[],rn:[]};
  S.ros.forEach(function(r,t){var me=t===S.me;r.forEach(function(p){if(p.j&&!--p.j&&me)sm.back.push({i:p.i,n:p.n,p:p.p,o:p.o});if(rnd()<.05&&p.o<p.t){p.o++;if(me)sm.up.push({i:p.i,n:p.n,p:p.p,o:p.o})}})});
  var old=S.rk.slice();rank();news(w,old);S.rn=[];if(w<L.RULES.weeks)recruitWeek();sm.rn=S.rn;sm.top=S.rcs.filter(function(r){return r.wk===w&&r.rk<=100&&r.c!==S.me}).slice(0,6).map(function(r){return {n:r.n,p:r.p,st:r.st,rk:r.rk,t:r.c}});S.wk++;after()};
function news(w,old){
  var n=[],r={},rv=L.rev();old.slice(0,25).forEach(function(t,i){r[t]=i+1});
  S.sch[w].forEach(function(m){if(m.a<0){if(m.as>m.hs)n.push([60,m.h,"FCS "+L.tname(m.a)+" stuns "+(r[m.h]?"No. "+r[m.h]+" ":"")+L.tname(m.h)+", "+m.as+"\u2013"+m.hs+"."]);return}
    var W=m.hs>m.as?m.h:m.a,l=W===m.h?m.a:m.h,sc=Math.max(m.hs,m.as)+"\u2013"+Math.min(m.hs,m.as),a=r[W]||99,b=r[l]||99,nm=function(t){return (r[t]?"No. "+r[t]+" ":"")+L.tname(t)};
    if(b<=25&&a>b+6)n.push([50-b+(a===99?10:0),W,nm(W)+(a===99?" upsets ":" knocks off ")+nm(l)+", "+sc+(m.ot?" in overtime":"")+"."]);else if(a<=25&&b<=25)n.push([34-a,W,nm(W)+" beats "+nm(l)+", "+sc+(m.ot?" in overtime":"")+"."])});
  n.sort(function(a,b){return b[0]-a[0]});S.news=n.slice(0,6).map(function(x){return {t:x[1],x:x[2]}})}
/* The poll: results first, then how good a team looks. Early on, last year and the roster still count */
function rank(){
  var n=L.T.length,G=L.T.map(function(){return []}),r=S.srs0||null,i;
  if(!S.wk&&!S.sch.some(function(w){return w.some(function(m){return m.hs!=null})})){S.srs0=L.T.map(function(t,i){return (L.ovr(i).all-77)*3.3});S.srs=S.srs0.slice()}
  r=S.srs0.slice();S.sch.forEach(function(w){w.forEach(function(m){if(m.hs==null)return;var d=clamp(m.hs-m.as,-28,28)-(m.n?0:2.5);if(m.a<0){G[m.h].push([-1,Math.min(d,21)]);return}G[m.h].push([m.a,d]);G[m.a].push([m.h,-d])})});
  for(var k=0;k<30;k++){var x=r.slice();for(i=0;i<n;i++){var s=S.srs0[i]*2.5,c=2.5;G[i].forEach(function(z){s+=(z[0]<0?-26:x[z[0]])+z[1];c++});r[i]=s/c}}
  S.srs=r;S.sc=r.map(function(v,i){var a=S.rec[i],q=0;G[i].forEach(function(z){var o=z[0]<0?-26:r[z[0]],e=1/(1+Math.exp((o-16)/9));q+=z[1]>-2.5&&z[1]!==0&&won(i,z)?1-e:0;if(!won(i,z))q-=e});return v*.32+q*6-a.l*3.8});
  function won(i,z){return z[1]+0>(z[0]<0?-2.5:0)?true:false}
  S.rk=L.T.map(function(t){return t.i}).sort(function(a,b){return S.sc[b]-S.sc[a]})}
L.rev=function(){var o={};S.rk.forEach(function(t,i){o[t]=i+1});return o};
L.standings=function(c){var rv=L.rev();return L.T.filter(function(t){return t.conf===c}).map(function(t){return t.i}).sort(function(a,b){var x=S.rec[a],y=S.rec[b],p=function(r){return r.cw+r.cl?r.cw/(r.cw+r.cl):0};
  if(c!=="Ind"&&Math.abs(p(y)-p(x))>1e-9)return p(y)-p(x);if(c!=="Ind"){var h=0;S.sch.forEach(function(w,i){if(i<L.RULES.weeks)w.forEach(function(m){if(m.c&&m.hs!=null){if(m.h===a&&m.a===b)h=m.hs>m.as?-1:1;if(m.h===b&&m.a===a)h=m.hs>m.as?1:-1}})});if(h)return h}return rv[a]-rv[b]})};

/* ---------- December and January ----------
   Week 15: Group of Six title games. Then 24 teams: the first two rounds on campus, the rest at bowl sites */
L.WK=function(w){return w<L.RULES.weeks?"Week "+(w+1):["Title weekend","First round","Second round","Quarterfinals","Semifinals","National championship"][w-L.RULES.weeks]};
var NY=["Rose Bowl","Sugar Bowl","Orange Bowl","Cotton Bowl","Fiesta Bowl","Peach Bowl"],BOWL=["Citrus Bowl","Alamo Bowl","ReliaQuest Bowl","Gator Bowl","Texas Bowl","Pop-Tarts Bowl","Las Vegas Bowl","Music City Bowl","Holiday Bowl","Sun Bowl","Liberty Bowl","Pinstripe Bowl","Mayo Bowl","Birmingham Bowl","Armed Forces Bowl","Hawaii Bowl","New Mexico Bowl","Independence Bowl","Military Bowl","Boca Raton Bowl","Fenway Bowl","First Responder Bowl","Potato Bowl","New Orleans Bowl"];
function after(){
  var W=L.RULES.weeks,w=S.wk;
  if(w===W){S.champ={};var g=[];L.CONFS.forEach(function(c){if(c==="Ind")return;var s=L.standings(c);if(L.P4[c])S.champ[c]=s[0];else g.push({h:s[0],a:s[1],c:1,nm:c+" championship",cf:c})});S.sch[W]=g}
  else if(w===W+1){S.sch[W].forEach(function(m){S.champ[m.cf]=m.hs>m.as?m.h:m.a});field();signing()}
  else if(w>W+1&&w<=W+5){var po=S.post,p=S.sch[w-1].filter(function(m){return m.po}),win=p.map(function(m){return m.hs>m.as?m.h:m.a}),n=[],sd=function(t){return po.f.indexOf(t)};
    var add=function(a,b,nm,neu){if(sd(b)<sd(a)){var x=a;a=b;b=x}n.push({h:a,a:b,po:1,n:neu?1:0,nm:nm})};
    if(w===W+2)for(var i=0;i<8;i++)add(po.f[i],win[7-i],"Second round",0);
    if(w===W+3){[[0,7],[3,4],[1,6],[2,5]].forEach(function(x,i){add(win[x[0]],win[x[1]],NY[(S.yr+i)%6],1)});bowls(n)}
    if(w===W+4){add(win[0],win[1],NY[(S.yr+4)%6]+" semifinal",1);add(win[2],win[3],NY[(S.yr+5)%6]+" semifinal",1)}
    if(w===W+5)add(win[0],win[1],"National championship",1);S.sch[w]=n}
  else if(w===W+6){var f=S.sch[W+5][0];S.post.ch=f.hs>f.as?f.h:f.a;S.post.ru=f.hs>f.as?f.a:f.h;wrap()}}
/* Five automatic bids: the four power champions and the best Group of Six team. The other 19 go by ranking */
function field(){
  var a=[];Object.keys(L.P4).forEach(function(c){a.push(S.champ[c])});var g6=S.rk.filter(function(t){return !L.power(t)&&L.T[t].conf!=="Ind"})[0];a.push(g6);
  var f=a.slice();[7,0].forEach(function(w){S.rk.forEach(function(t){if(f.length<L.RULES.field&&f.indexOf(t)<0&&S.rec[t].w>=w)f.push(t)})});var rv=L.rev();f.sort(function(x,y){return rv[x]-rv[y]});
  S.post={f:f,auto:a,rk:S.rk.slice(0,25),out:S.rk.filter(function(t){return f.indexOf(t)<0}).slice(0,4)};var n=[];for(var i=0;i<8;i++)n.push({h:f[8+i],a:f[23-i],po:1,nm:"First round"});S.sch[L.RULES.weeks+1]=n}
function bowls(n){var l=S.rk.filter(function(t){return S.post.f.indexOf(t)<0&&S.rec[t].w>=6}).slice(0,BOWL.length*2);for(var i=0;i+1<l.length;i+=2)n.push({h:l[i],a:l[i+1],n:1,nm:BOWL[i/2]})}
/* How far a team got: a line for the season it had */
L.fate=function(t){
  var W=L.RULES.weeks,x=S.post;if(!x)return "";if(x.f.indexOf(t)<0){var b=(S.sch[W+3]||[]).filter(function(m){return !m.po&&(m.h===t||m.a===t)&&m.hs!=null})[0];return b?((b.hs>b.as)===(b.h===t)?"Won the ":"Lost the ")+b.nm:"No bowl"}
  if(x.ch===t)return "National champion";for(var w=W+5;w>W;w--){var m=(S.sch[w]||[]).filter(function(m){return m.po&&(m.h===t||m.a===t)&&m.hs!=null})[0];if(m&&(m.hs>m.as)!==(m.h===t))return "Lost in the "+(w===W+5?"national championship":L.WK(w).toLowerCase())}return "In the playoff"};

/* ---------- Awards and the end of a year ---------- */
L.statRows=function(){var o=[];L.T.forEach(function(t,i){S.ros[i].forEach(function(p){var s=S.st&&S.st[p.i];if(s)o.push({p:p,t:i,s:s})})});return o};
function heisman(){
  var rv=L.rev();return L.statRows().map(function(x){var s=x.s,v=((s.py||0)*.045+(s.ptd||0)*3.4-(s.int||0)*3)*(1)+((s.ry||0)*.105+(s.rtd||0)*4.2)+((s.cy||0)*.12+(s.ctd||0)*4)+((s.sk||0)*8.5+(s.di||0)*9+(s.tk||0)*.45);v*=x.p.p==="QB"?1:.95;v*=1.12-Math.min(60,rv[x.t])*.006;v*=L.power(x.t)?1:.8;return {i:x.p.i,n:x.p.n,p:x.p.p,t:x.t,v:v,y:x.p.y}}).sort(by(function(x){return x.v},-1)).slice(0,5)}
function wrap(){
  HC.turn();
  var me=S.me,r=S.rec[me],rv=L.rev(),fate=L.fate(me),po=S.post,g=S.goal,c=Object.keys(S.champ).filter(function(k){return S.champ[k]===me})[0];
  S.aw=heisman();var d=(r.w-g.w)*5+(po.f.indexOf(me)>=0?(g.po?6:16):(g.po?-9:0))+(c?10:0)+(po.ch===me?35:0);d=clamp(d,-30,30);
  S.trust=Math.round(clamp(S.trust+d,0,100));S.dT=d;
  S.hist.push({yr:S.yr,t:me,w:r.w,l:r.l,cw:r.cw,cl:r.cl,rk:rv[me],fate:fate,conf:c||"",ch:po.ch,ru:po.ru,he:S.aw[0],cls:S.cls?S.cls.rk:0,trust:S.trust,top:S.rk.slice(0,25)});
  S.pts+=2+(d>0?1:0)+(po.ch===me?2:0);S.ph="over";S.fired=S.trust<20&&S.yr>S.since;S.jobs=S.fired?jobs(true):d>=22?jobs(false):[]}
function jobs(f){var p=S.pr[S.me],c=L.T.map(function(t){return t.i}).filter(function(t){return t!==S.me&&(f?S.pr[t]<p-6&&S.pr[t]>p-40||p<30&&S.pr[t]<30:S.pr[t]>p+5&&S.pr[t]<p+34)});return shuf(c).slice(0,f?5:3)}
/* Players who are done: out of seasons, off to the NFL, or finished with football */
function depart(){
  var nfl=[];L.T.forEach(function(t,i){S.ros[i].forEach(function(p){if(p.y>=3&&p.o>=80)nfl.push([p,i,p.o+(p.t-p.o)*.25+(p.p==="QB"?3:0)-(p.p==="K"||p.p==="P"?14:0)+g(0,1.5)])})});
  nfl.sort(function(a,b){return b[2]-a[2]});var n=0,dr=[],gone={};
  nfl.forEach(function(x){if(n>=257)return;var p=x[0],rd=n<100?.93:n<180?.66:.4;if(p.y>=5||rnd()<rd){n++;gone[p.i]=1;dr.push({i:p.i,n:p.n,p:p.p,t:x[1],k:n,o:p.o,y:p.y})}});
  S.dr=dr;S.bye=[];L.T.forEach(function(t,i){S.ros[i]=S.ros[i].filter(function(p){var s=rankAt(p,i)<L.START[p.p]*2,out=gone[p.i]||p.y>=5||p.y===4&&rnd()<(s?.3:.72);if(out&&i===S.me)S.bye.push({n:p.n,p:p.p,o:p.o,y:p.y,d:gone[p.i]?dr.filter(function(z){return z.i===p.i})[0].k:0});return !out})})}
function grow(p,b){var f=clamp(g(.39+b,.17),0,.95),u=(p.t-p.o)*f;p.o=Math.round(clamp(p.o+u+g(0,.8),38,99));p.t=Math.round(clamp(p.t+g(0,p.y<=2?2.2:1.2),p.o,99));if(p.o>p.t)p.t=p.o;p.y++;delete p.so;delete p.gs;p.j=0}
/* On to the next year. job is a school you take over, if you're leaving */
L.nextYear=function(job){
  if(S.ph!=="over")return;depart();
  /* Winning and losing move a school's standing, slowly, and the money follows */
  var rv=L.rev();L.T.forEach(function(t,i){var w=S.rec[i].w,exp=clamp(6+(S.pr[i]-(L.power(i)?66:32))*.09,3,10),k=(w-exp)*.55+(S.post.f.indexOf(i)>=0?1.2:0)+(S.post.ch===i?3:0);S.pr[i]=Math.round(clamp(S.pr[i]+k*.6+(t.pr-S.pr[i])*.1,8,99)*10)/10;S.bump[i]=Math.round(clamp((w-exp)*.12*(L.power(i)?1:.35)+(S.post.ch===i?1.5:0),-1.5,3)*10)/10});
  S.ros.forEach(function(l,i){var b=i===S.me?(S.staff.off+S.staff.def-2)*.015:0;b+=.39*HC.eff(i,"grow");l.forEach(function(p){grow(p,b)});(S.sign[i]||[]).forEach(function(r){l.push(mk(r.p,1,r.o,r.t,{n:r.n,$:r.$||0,h:r.st,r:r.r?1:0}))})});
  if(job!=null){S.me=job;S.since=S.yr+1;S.trust=60;S.dep={};S.staff={off:1,def:1,rec:1};S.pts=2;S.fired=false}
  /* Computer teams fill out with two-star freshmen */
  L.T.forEach(function(t,i){if(i===S.me&&job==null)return;freshmen(i,S.pr[i]);if(i===S.me)cpuPay(i)});
  S.yr++;S.wk=0;S.dep={};S.sch=null;S.cls=null;S.rcs=null;S.sign=null;keepOpen();goals()};
/* Staff points buy better coaching */
L.staffUp=function(k){var c=2+S.staff[k]*2;if(S.pts<c||S.staff[k]>=5)return false;S.pts-=c;S.staff[k]++;return true};
L.staffCost=function(k){return S.staff[k]>=5?0:2+S.staff[k]*2};

/* ---------- Recruiting ----------
   {i, n, p, rk, st stars, o, t, s rivals [[team, interest]], u interest in you, h hours a week, $ your offer, ask, v visited, c who has him (-1 nobody), w when he plans to decide} */
var FITN=[0,0,24,42,70,88];
function fit(r,t){var P=S.pr[t],n=FITN[r.st],k=need(t,r.p);return 34+clamp((P-n)*.55,-34,14)+clamp(k,-2,3)*2+(((r.i*37+t*13)%25)-12)*.75}
function makeClass(){
  var y=S.yr+1,real=(D.recruits[y]||[]),l=[],used={};
  var mix=[];Object.keys(L.WANT).forEach(function(k){for(var i=0;i<L.WANT[k]*(k==="K"||k==="P"?1.5:1);i++)mix.push(k)});
  for(var i=0;i<1300;i++){var q=real[i],st=i<34?5:i<400?4:3,base=st===5?79-i*.1:st===4?75.5-(i-34)*.014:69.5-(i-400)*.008,o=g(base,2.2),r=mk(q?q[1]:mix[ri(0,mix.length-1)],0,o,0,q?{n:q[0],r:1}:null);
    var t=clamp(o+g(st===5?17:st===4?14:11.5,5),o+2,99);l.push({i:r.i,n:r.n,p:r.p,r:q?1:0,rk:i+1,st:st,o:r.o,t:Math.round(t),s:[],u:0,h:0,$:0,v:0,c:-1,w:Math.round(clamp(g(9,3.4),2,15))})}
  S.rcs=l;S.vis=0;var cap=L.T.map(function(){return 0});
  l.forEach(function(r){var p={p:r.p,o:r.o,t:r.t,y:1};r.ask=Math.round(Math.max(r.st>=4?.05:0,L.value(p)*(r.st===5?1:.8))*100)/100;var c=[];for(var j=0;j<45;j++){var t=ri(0,L.T.length-1);if(t!==S.me&&c.indexOf(t)<0)c.push(t)}
    c.sort(by(function(t){return fit(r,t)-cap[t]*.35},-1));r.s=c.slice(0,ri(3,5)).map(function(t){cap[t]++;return [t,Math.round((fit(r,t)+g(4,4))*10)/10]});r.u=Math.round(fit(r,S.me)*10)/10})}
L.HRS=function(){return 40+S.staff.rec*10+Math.round(HC.own(S.me,"hours"))};
L.hoursUsed=function(){return sum(S.rcs.map(function(r){return r.c<0||r.c===S.me?r.h:0}))};
L.rec=function(id){return S.rcs.filter(function(r){return r.i===id})[0]};
L.setHours=function(id,h){var r=L.rec(id);if(h>r.h&&L.hoursUsed()-r.h+h>L.HRS())return "You only have "+L.HRS()+" hours a week";r.h=h;return ""};
/* Money promised to recruits comes out of next year's pool, so it's held to a third of this year's */
L.recCap=function(){return Math.round(L.pool(S.me).all*.34*100)/100};
L.recSpent=function(){return Math.round(sum(S.rcs.map(function(r){return r.c<0&&r.h>0||r.c===S.me?r.$:0}))*100)/100};
L.setMoney=function(id,v){var r=L.rec(id);v=Math.max(0,Math.round(v*100)/100);if(v>r.$&&L.recSpent()-(r.h>0||r.c===S.me?r.$:0)+v>L.recCap()+.001)return "That's over the $"+L.recCap().toFixed(1)+"M you can promise recruits";r.$=v;return ""};
L.visit=function(id){var r=L.rec(id),m=L.gameOf(S.me);if(r.v)return "He has already visited";if(!m||m.h!==S.me||S.wk>=L.RULES.weeks)return "Visits need a home game";if(S.vis>=4)return "Four visits a week is the most";r.v=1;r.vn=1;S.vis++;if(!r.h)r.h=0;return ""};
/* Where your class would rank if today were signing day */
function points(l){return l.map(function(r){return Math.max(6,100-r.rk*.075)}).sort(function(a,b){return b-a}).reduce(function(s,v,i){return s+v*Math.exp(-i*i/500)},0)}
L.classRank=function(){if(S.cls)return S.cls.rk;var by=L.T.map(function(){return []});S.rcs.forEach(function(r){if(r.c>=0)by[r.c].push(r)});var p=by.map(points);return 1+p.filter(function(v){return v>p[S.me]}).length};
/* Spend whatever hours are left: the best recruits who'd listen, at the spots you're shortest first */
L.spend=function(){
  var nx=L.next(),bst=function(r){return Math.max.apply(null,r.s.map(function(x){return x[1]}))},l=S.rcs.filter(function(r){return r.c<0&&r.h<5&&r.u-bst(r)>-16&&nx[r.p].h+nx[r.p].c<nx[r.p].w}).sort(by(function(r){var x=nx[r.p];return r.t+(x.w-x.h-x.c)/x.w*10+(r.u-bst(r))*.35},-1)),n=0,c={};
  l.forEach(function(r){var x=nx[r.p],k=c[r.p]||0;if(k>=(x.w-x.h-x.c)*2)return;if(L.setHours(r.i,5)==="" ){n++;c[r.p]=k+1}});return n};
/* Next year's roster by position: h back (not seniors), c committed, w wanted */
L.next=function(){var o={};L.POS.forEach(function(k){o[k]={h:0,c:0,w:L.WANT[k],sr:0}});S.ros[S.me].forEach(function(p){if(p.go)return;if(p.y>=4)o[p.p].sr++;else o[p.p].h++});(S.rcs||[]).forEach(function(r){if(r.c===S.me)o[r.p].c++});return o};
L.interest=function(r){return r.u+(r.ask>0?18*Math.min(1.5,r.$/r.ask):0)};
L.board=function(r){var l=r.s.map(function(x){return {t:x[0],v:x[1]}});if(r.h||r.$||r.v)l.push({t:S.me,v:L.interest(r)});return l.sort(by(function(x){return x.v},-1))};
/* A made-up scout's view of a ceiling: a letter, sharper with better recruiters */
L.scout=function(r){var e=(((r.i*53)%13)-6)*(6-S.staff.rec)*.22,v=r.t+e;return v>=93?"A+":v>=89?"A":v>=85?"B+":v>=81?"B":v>=76?"C+":v>=70?"C":"D"};
function commit(r,t){r.c=t;r.wk=S.wk;S.cn[t]=(S.cn[t]||0)+1}
function recruitWeek(){
  S.cn=S.cn||{};var w=S.wk,m=L.gameOf(S.me,w),won=m&&m.hs!=null&&(m.hs>m.as)===(m.h===S.me),n=[];if(w===0)S.cn={};
  S.rcs.forEach(function(r){if(r.c>=0)return;
    r.s.forEach(function(x){x[1]=Math.round((x[1]+g(.95+(S.srs[x[0]]-(S.srs0[x[0]]||0))*.05,1))*10)/10});
    var gain=r.h?({2:.9,5:1.9,10:3.3})[r.h]*(.85+S.staff.rec*.12)*(1+HC.eff(S.me,"draw"))+(won?.4:-.2):0;if(r.vn){gain+=won?9:4;delete r.vn}r.u=Math.round((r.u+gain+(r.h?g(0,.5):0))*10)/10;
    if(w+1<r.w)return;decide(r,false)});
  function decide(r){var l=L.board(r).filter(function(x){return (S.cn[x.t]||0)<(x.t===S.me?35:26)});if(!l.length)return;var a=l[0],b=l[1];if(b&&a.v-b.v<3+rnd()*4&&w<12)return;commit(r,a.t);if(r.h||r.$)n.push({i:r.i,n:r.n,p:r.p,st:r.st,t:a.t})}
  S.rn=n;S.vis=0}
/* Signing day: the last ones choose, and the classes are ranked */
function signing(){
  S.cn=S.cn||{};S.rcs.forEach(function(r){if(r.c>=0)return;var l=L.board(r).filter(function(x){return (S.cn[x.t]||0)<(x.t===S.me?35:27)});commit(r,l.length?l[0].t:r.s[r.s.length-1][0])});
  S.sign=L.T.map(function(){return []});S.rcs.forEach(function(r){S.sign[r.c].push({n:r.n,p:r.p,o:r.o,t:r.t,st:r.st,rk:r.rk,r:r.r,$:r.c===S.me?r.$:0,i:r.i})});
  var pt=S.sign.map(points),o=L.T.map(function(t){return t.i}).sort(function(a,b){return pt[b]-pt[a]});
  S.cls={top:o.slice(0,25),rk:o.indexOf(S.me)+1,pt:o.slice(0,25).map(function(t){return Math.round(pt[t]*10)/10}),mine:S.sign[S.me]}}
/* Everything until the season is over, for tests and for the impatient */
L.finishSeason=function(to){while(S.ph==="season"&&(to==null||S.wk<to))L.playWeek()};
L.rnd=rnd;
if(typeof module!=="undefined")module.exports=L;else root.CFB=L;
})(typeof window!=="undefined"?window:globalThis);
