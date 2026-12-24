/* My GM: MLB. The rules and the simulation, with no page code, so it also runs in Node for the tests.
   A league is one plain object (saved as JSON). Money is in $M. */
(function(root){
"use strict";
const R={ // league rules, in one place
  minSalary:0.82, minStep:0.02, active:26, activeSept:28, control:44, arbYears:2.13, faYears:6,
  /* The labor agreement that ran out on December 1, 2026: luxury tax lines and rates.
     Its last season's numbers carry on here until a new deal exists. */
  tax:{lines:[244,264,284,304], growth:1.02, rates:[[.20,.32,.625,.80],[.30,.42,.75,.90],[.50,.62,.95,1.10]]},
  /* The owners' offer of November 23, 2026: a hard cap and floor from 2028. */
  cap:{from:2028, cap:258.2, floor:180.2, growth:1.03},
  extras:20.8,     // benefits and each club's share of the pre-arbitration pool, charged to every payroll
  faWeeks:8, draftRounds:5, games:162
};
const POS=["C","1B","2B","3B","SS","LF","CF","RF","DH"];
const POSRUN={C:12.5,SS:7.5,CF:2.5,"2B":2.5,"3B":2.5,LF:-7.5,RF:-7.5,"1B":-12.5,DH:-17.5};
const LG={era:4.15,bb9:3.3,k9:8.6,hr:.031,obp:.318,slg:.405};
const clamp=(x,a,b)=>x<a?a:x>b?b:x, r1=x=>Math.round(x*10)/10, r2=x=>Math.round(x*100)/100;

/* ---------- random numbers, repeatable from the saved seed ---------- */
function rnd(S){let t=S.seed=(S.seed+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
const pick=(S,a)=>a[Math.floor(rnd(S)*a.length)];
function gauss(S){let u=0;while(!u)u=rnd(S);return Math.sqrt(-2*Math.log(u))*Math.cos(6.283185*rnd(S))}
function shuffle(S,a){for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd(S)*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

/* ---------- ratings ---------- */
const isP=p=>p.pos[0]==="SP"||p.pos[0]==="RP";
const kind=p=>p.pos[0]==="SP"?"SP":p.pos[0]==="RP"?"RP":"H";
/* fitted to MLB The Show 26 overall ratings against 2027 projected wins */
const SCALE={H:[61.9,5.85],SP:[59.1,6.76],RP:[64,14]};
/* wins above replacement for a full season at this rating (600 PA, 180 IP, 65 IP) */
const war=(p,ovr)=>{const s=SCALE[kind(p)];return((ovr==null?p.ovr:ovr)-s[0])/s[1]};
const ovrOf=(k,w)=>clamp(Math.round(SCALE[k][0]+SCALE[k][1]*w),30,99);

/* A hitter's chances per plate appearance: walk, home run, other extra-base hit, single, strikeout */
function hitRates(p){
  const [pa,hr,avg,obp,slg]=p.b, bb=clamp((obp-avg)/(1-avg),.02,.22), ab=1-bb;
  const hrA=hr/(pa*ab), xb=clamp((slg-avg-3*hrA)/1.1,.02,.09);
  const d=p.ovr-p.ovr0, up=1+d*.0062, pw=1+d*.014;
  const h=Math.max(0,avg-hrA-xb);
  return {bb:bb*(1+d*.009),hr:hrA*ab*pw,xb:xb*ab*up,s:h*ab*up,k:clamp(.225+(.25-avg)*1.1+(hrA-.035)*1.4,.08,.36)*(1-d*.004)};
}
/* A pitcher as multipliers on those chances. ERA not explained by walks is put down to hits. */
function pitRates(p){
  const [,,k9,bb9,era]=p.b, d=p.ovr-p.ovr0, step=kind(p)==="SP"?.0125:.0105;
  const e=era*(1-d*step), b=bb9*(1-d*.006), bm=b/LG.bb9;
  return {bb:bm,h:clamp(Math.pow(e/LG.era/Math.pow(bm,.38),1/1.75),.6,1.5),k:k9*(1+d*.006)/LG.k9};
}
/* Runs saved in the field over a full season: what a hitter's WAR has beyond his bat and his position */
function defOf(b,posn,w600){
  const [,hr,avg,obp,slg]=b, bat=((obp-LG.obp)*1.75+(slg-LG.slg)*.85)/1.95*600*.62;
  return clamp(w600*9.6-19-bat-(POSRUN[posn]||0)*.9,-14,16);
}

/* ---------- building a league from the data file ---------- */
function newPlayer(S,o){
  const id="p"+(S.nid++), k=o.pos[0]==="SP"||o.pos[0]==="RP"?o.pos[0]:"H";
  const p={id,n:o.n,pos:o.pos,t:o.t||null,age:r1(o.age),svc:o.svc||0,c:o.c||[],b:o.b,ovr:o.ovr,ovr0:o.ovr0==null?o.ovr:o.ovr0,pot:o.pot,mlb:!!o.mlb};
  p.def=k==="H"?(o.def==null?0:r1(o.def)):0;
  if(o.sch)p.sch=o.sch;
  S.players[id]=p;return p;
}
function potential(S,age,ovr){return clamp(Math.round(ovr+Math.max(0,27.5-age)*1.35+gauss(S)*2.2*(age<27?1:.2)),ovr,97)}
function regress(k,b){ // small samples are pulled towards a bench player's rate
  if(k==="H"){const w=b[5]/b[0]*600,q=b[0]/(b[0]+130);return w*q+.4*(1-q)}
  if(k==="SP"){const w=b[5]/b[1]*180,q=b[1]/(b[1]+30);return w*q+.6*(1-q)}
  const w=b[5]/b[1]*65,q=b[1]/(b[1]+25);const e=clamp((4.05-b[4])*.75,-.5,2.6);return (w*.6+e*.4)*q;
}
const FIRST="Marcus Diego Tyler Luis Jake Carlos Ethan Mateo Cole Andre Ryan Hector Owen Rafael Blake Jose Mason Kenji Caleb Victor Nolan Emilio Trey Oscar Logan Angel Dylan Yuki Grant Ramon Hunter Pablo Seth Julio Isaac Miguel Wyatt Dario Connor Felix Austin Nelson Brady Adrian Gavin Sergio Peyton Ivan Colby Manuel".split(" ");
const LAST="Reyes Walker Santos Miller Ortega Hayes Delgado Brooks Mendoza Carter Vargas Sullivan Castillo Bennett Rojas Parker Aguilar Fletcher Nunez Coleman Tanaka Pena Griffin Salazar Boyd Acosta Whitaker Mejia Lawson Cabrera Donnelly Figueroa Maddox Valdez Harper Quintana Sutton Espinoza Barrett Guzman Holloway Paredes Tucker Zamora Kendrick Marte Ellison Beltran Sawyer Ibarra Prescott Duarte".split(" ");
function madeUpName(S){for(let i=0;i<40;i++){const n=pick(S,FIRST)+" "+pick(S,LAST);if(!S.names[n]){S.names[n]=1;return n}}return pick(S,FIRST)+" "+pick(S,LAST)+" Jr."}
/* A plausible stat shape for a player who has no projection yet */
function shape(S,posn,ovr){
  if(posn==="SP"||posn==="RP"){
    const sp=posn==="SP",w=(ovr-SCALE[posn][0])/SCALE[posn][1],era=clamp(sp?4.65-.31*w:4.25-.62*w,1.9,6.2);
    return[sp?30:0,sp?170:60,r2(clamp((sp?8.1:9)+w*(sp?.45:1)+gauss(S)*.9,5,14)),r2(clamp(3.4-w*.1+gauss(S)*.5,1.8,5.4)),r2(era),r2(w)];
  }
  const w=(ovr-SCALE.H[0])/SCALE.H[1], bat=w*9.6-19-(POSRUN[posn]||0)*.9-clamp(gauss(S)*4,-9,9); // runs per 600 PA
  const pw=clamp(gauss(S)*.9+(["1B","LF","RF","DH","3B"].includes(posn)?.5:-.2),-1.8,2.2), x=bat/600*1.95/.62;
  const slg=clamp(LG.slg+x*.62+pw*.022,.29,.58), obp=clamp(LG.obp+(x-(slg-LG.slg)*.85)/1.75,.26,.42);
  const hr=clamp(Math.round(16+pw*7+(slg-.4)*70),2,44), avg=clamp(obp-.072-gauss(S)*.012-pw*.003,.195,.305);
  return[600,hr,Math.round(avg*1000)/1000,Math.round(obp*1000)/1000,Math.round(Math.max(slg,avg+.07)*1000)/1000,r2(w)];
}
function prospectPos(S,x){return x==="OF"?(rnd(S)<.5?["CF","LF","RF"]:rnd(S)<.5?["RF","LF"]:["LF","RF"]):x==="SS"?["SS","2B","3B"]:[x]}
function addProspect(S,o){ // o: name, pos, age, now, pot, team, school
  const pos=prospectPos(S,o.pos),b=shape(S,pos[0],o.now);
  return newPlayer(S,{n:o.n,pos,age:o.age,b,ovr:o.now,pot:Math.max(o.pot,o.now),t:o.t,sch:o.sch,def:kindDef(S,pos[0],b),mlb:false});
}
function kindDef(S,posn,b){return posn==="SP"||posn==="RP"?0:defOf(b,posn,b[5])}

function newLeague(D,opt){
  const S={v:1,seed:(opt.seed||1)|0,nid:1,year:D.year,phase:"off",week:0,rules:opt.rules==="cap"?"cap":"tax",team:opt.team,
    teams:{},players:{},names:{},news:[],hist:[],offers:{},moves:[],asof:D.asof};
  for(const id in D.teams){
    const t=D.teams[id];
    S.teams[id]={id,w:0,l:0,rs:0,ra:0,taxRun:t.tier===3?2:0,trust:60,last:t.last,other:0,dead:{},rot:null,lineup:null};
  }
  for(const o of D.players){
    const k=o.pos[0]==="SP"||o.pos[0]==="RP"?o.pos[0]:"H";
    let w=o.w!=null?o.w:o.b?regress(k,o.b):(k==="H"?.1:k==="SP"?.5:.1);
    /* The Show's overall is the rating. The projection gives the kind of player, and ovr0 is the rating it would imply by itself. */
    const base=o.b||o.ov==null?ovrOf(k,w):o.ov,ovr=o.ov==null?base:o.ov, b=o.b||shape(S,o.pos[0],ovr);
    const p=newPlayer(S,{n:o.n,pos:o.pos,age:o.age,svc:o.svc,b,ovr,ovr0:base,pot:potential(S,o.age,ovr),t:o.t,mlb:!o.farm,def:k==="H"?defOf(b,o.pos[0],o.b?w:b[5]):0});
    if(o.bt)p.bt=o.bt;
    if(o.sk){p.sk=o.sk;if(k==="H")p.def=r1((p.def+clamp((o.sk[3]-62)*.45,-12,14))/2)} // half the projection's glove, half The Show's
    S.names[o.n]=1;
    if(o.t)p.c=o.c.map((x,i)=>({y:D.year+i,s:x[0],o:x[1]||undefined,k:x[2]||undefined}));
    if(o.tax)p.tax=o.tax;
    if(!o.t)p.ask=o.ask||null;
  }
  /* minor leaguers: the public top 100, then made-up depth so every farm system has names in it */
  const have=n=>Object.values(S.players).find(p=>p.n===n);
  D.top100.forEach((o,i)=>{
    const pot=clamp(Math.round(85-i*.13+gauss(S)*3.5),64,95),got=have(o.n);
    if(got){got.pot=Math.max(got.pot,pot);if(!got.mlb)got.t=o.t;return}
    addProspect(S,{n:o.n,pos:o.pos,t:o.t,age:19+rnd(S)*3.6,now:clamp(Math.round(56-i*.07+gauss(S)*3),42,61),pot});
  });
  for(const id in S.teams)for(let i=0;i<11;i++)depthProspect(S,id,20+rnd(S)*4);
  S.draft=D.draft.map((o,i)=>({n:o.n,pos:o.pos,sch:o.sch,hs:/\(/.test(o.sch)||/Academy/.test(o.sch),rank:i+1}));
  for(const id in S.teams){const T=S.teams[id];
    S.teams[id].other=r1(clamp((D.teams[id].tax||0)-payrollRaw(S,id,S.year),-40,40));      // buyouts and deferrals our tables don't have
    T.budget=budgetFor(S,D,id)}
  S.order=draftOrder(S,D);
  S.meta={};for(const id in D.teams){const t=D.teams[id];S.meta[id]={city:t.city,name:t.name,lg:t.lg,div:t.div,c1:t.c1,c2:t.c2,tier:t.tier}}
  S.goal=ownerGoal(S);
  log(S,`You're running the ${S.meta[S.team].name}. The ${S.year} offseason is open.`);
  return S;
}
function depthProspect(S,id,age){
  const P=pick(S,["SP","SP","SP","SP","RP","RP","RP","C","SS","2B","3B","1B","OF","OF"]);
  const now=clamp(Math.round(47+(age-20)*1.6+gauss(S)*3.5),38,60),pot=clamp(Math.round(now+3+Math.abs(gauss(S))*6+(23-age)*.8),now,82);
  return addProspect(S,{n:madeUpName(S),pos:P,t:id,age,now,pot});
}
function budgetFor(S,D,id){
  const base={3:235,2:178,1:140}[D.teams[id].tier];
  return Math.round(Math.max(D.teams[id].tax+14,base));
}
const log=(S,x,t)=>{S.news.unshift({y:S.year,d:S.phase==="season"?S.day:null,x,t:t||null});if(S.news.length>220)S.news.length=220};

/* ---------- payroll ---------- */
const roster=(S,id)=>Object.values(S.players).filter(p=>p.t===id&&p.mlb);
const farm=(S,id)=>Object.values(S.players).filter(p=>p.t===id&&!p.mlb);
const salary=(p,y)=>{const c=p.c.find(c=>c.y===y);return c?c.s:0};
const minSal=(S,y)=>r2(R.minSalary+(y-2027)*R.minStep);
/* The tax counts the yearly average of a guaranteed deal, not that season's check */
function taxHit(p,y){
  const c=p.c.find(c=>c.y===y);if(!c)return 0;if(p.tax)return p.tax;if(c.a)return c.a;
  const g=p.c.filter(x=>x.y>=y&&x.o!=="C");if(!g.length)return c.s;
  return g.reduce((n,x)=>n+x.s,0)/g.length;
}
const deadOf=(S,id,y)=>S.teams[id].dead[y]||0;
function payrollRaw(S,id,y){return roster(S,id).reduce((n,p)=>n+taxHit(p,y),0)+R.extras}
function payroll(S,id,y){y=y||S.year;return r1(payrollRaw(S,id,y)+deadOf(S,id,y)+(y===2027?S.teams[id].other:0))}
const lineOf=(y)=>R.tax.lines.map(x=>r1(x*Math.pow(R.tax.growth,Math.max(0,y-2027))));
function taxBill(S,id,y){
  y=y||S.year;if(capOn(S,y))return 0;
  const L=lineOf(y),pay=payroll(S,id,y),rt=R.tax.rates[Math.min(2,S.teams[id].taxRun)];let n=0;
  for(let i=0;i<4;i++){const top=i<3?L[i+1]:Infinity;if(pay>L[i])n+=(Math.min(pay,top)-L[i])*rt[i]}
  return r1(n);
}
const capOn=(S,y)=>S.rules==="cap"&&y>=R.cap.from;
const capAt=y=>r1(R.cap.cap*Math.pow(R.cap.growth,Math.max(0,y-2028))), floorAt=y=>r1(R.cap.floor*Math.pow(R.cap.growth,Math.max(0,y-2028)));
/* What a team may still add for season y: its owner's budget (tax included), and the hard cap when that is on */
function room(S,id,y){
  y=y||S.year;const own=S.teams[id].budget-payroll(S,id,y);
  return r1(capOn(S,y)?Math.min(own,capAt(y)-payroll(S,id,y)):own);
}

/* ---------- prices ---------- */
const infl=y=>Math.pow(1.03,y-2027);
function market(p,y,ovr){ // yearly pay on the open market
  const w=Math.max(0,war(p,ovr)),k=kind(p),f=k==="RP"?10.5*Math.pow(w,1.05):7.1*Math.pow(w,1.12);
  return Math.max(R.minSalary+.2,(.9+f)*infl(y||2027));
}
function ageDrop(p,age){const k=isP(p);return age<27?0:age<30?.6:age<33?.9:age<36?1.7:k?2.2:2.6}
function askOf(S,p){ // what a free agent wants: years and yearly pay
  if(p.ask&&p.ask[1]&&S.year===2027)return{yrs:p.ask[0],aav:r1(p.ask[1]/p.ask[0])};
  const w=war(p),a=p.age;let y=w<.7?1:w<1.6?(a<33?2:1):w<2.6?(a<30?5:a<33?4:a<36?2:1):w<4?(a<30?7:a<33?5:a<36?3:1):(a<29?10:a<32?8:a<35?5:2);
  if(kind(p)==="RP")y=Math.min(y,4);y=Math.min(y,Math.max(1,Math.floor(41-a)));
  let o=p.ovr,sum=0;for(let i=0;i<y;i++){sum+=market(p,S.year,o);o-=ageDrop(p,a+i)}
  return{yrs:y,aav:r1(sum/y)};
}
/* How many more seasons a team controls him: contract years, then the rest of his six years of service */
function control(S,p){const sign=p.c.filter(c=>c.y>=S.year&&c.o!=="P").length;return Math.max(sign,Math.min(7,Math.ceil(6-p.svc-.001)))}
function arbPay(p,svcAtSeason,y){const step=svcAtSeason<3?.17:svcAtSeason<4?.24:svcAtSeason<5?.35:.47;return Math.max(1,market(p,y)*step)}
function payIn(S,p,i){ // expected pay i seasons from now
  const y=S.year+i,c=p.c.find(c=>c.y===y);if(c)return p.tax?Math.min(p.tax,c.s):c.s;
  const sv=p.svc+i;return sv<R.arbYears?minSal(S,y):arbPay(p,sv,y);
}
/* Trade value on one scale: what he should be worth minus what he'll be paid, over the years a team controls him */
function value(S,p){
  let v=0;
  if(!p.mlb){
    const eta=clamp((62-p.ovr)/4.5,.4,4),k=kind(p)==="RP"?.6:1,w=Math.max(0,(p.pot*.55+p.ovr*.45-60)/5.4);
    return r1(clamp((3+Math.pow(w,1.55)*22)*k*Math.pow(.88,eta),.5,95));
  }
  const n=control(S,p),part=S.phase==="season"?1-S.day/R.games:1;let o=p.ovr;
  for(let i=0;i<n;i++){
    const share=i?1:part,worth=market(p,S.year+i,o);
    v+=(worth*1.05-payIn(S,p,i))*share*Math.pow(.92,i);
    const a=p.age+i;o=a<27?o+(p.pot-o)*.17:o-ageDrop(p,a); // not everyone gets to his potential
  }
  if(war(p)>4)v+=(war(p)-4)*6;
  return r1(v);
}

/* ---------- moves by a team ---------- */
const nm=(S,id)=>S.meta?S.meta[id].name:id;
function sign(S,p,id,yrs,aav){
  const y0=S.year;p.t=id;p.mlb=true;p.ask=null;delete p.tax;
  p.c=[];for(let i=0;i<yrs;i++)p.c.push({y:y0+i,s:r2(Math.max(aav,minSal(S,y0+i))),a:r2(aav)});
}
function canAdd(S,id,aav,y){
  if(roster(S,id).length>=R.control)return`The roster is full at ${R.control}. Release or send someone down first.`;
  const m=minSal(S,y||S.year)*1.3;if(aav<=m)return null;
  const left=room(S,id,y);
  if(aav>left+.05)return capOn(S,y||S.year)&&capAt(y||S.year)-payroll(S,id,y)<aav?`That goes over the salary cap. You have $${left.toFixed(1)}M of room.`:`The owner's budget has $${Math.max(0,left).toFixed(1)}M left.`;
  return null;
}
function release(S,p){ // guaranteed money stays on the books; arbitration and minimum deals before opening day don't
  const id=p.t,T=S.teams[id];let owed=0;
  for(const c of p.c){if(c.y<S.year||c.o==="C")continue;
    if(c.k&&S.phase!=="season")continue;
    const amt=c.k?c.s*(1-(S.day||0)/R.games)*.5:c.s;if(c.k&&c.s<=1.2)continue;
    T.dead[c.y]=r2((T.dead[c.y]||0)+amt);owed+=amt}
  p.t=null;p.c=[];delete p.tax;p.ask=null;p.mlb=true;T.lineup=null;
  log(S,`${nm(S,id)} released ${p.n}.`,id);return r1(owed);
}
function callUp(S,p){const e=roster(S,p.t).length>=R.control;if(e)return`The roster is full at ${R.control}.`;
  p.mlb=true;p.c=[{y:S.year,s:minSal(S,S.year),k:"m"}];S.teams[p.t].lineup=null;log(S,`${nm(S,p.t)} called up ${p.n}.`,p.t);return null}
function sendDown(S,p){if(p.svc>=5)return"A player with five years of service can refuse to go down.";if(p.c.some(c=>!c.k&&c.y>=S.year&&c.s>3))return"He's on a guaranteed deal, so he stays with the big club.";
  p.mlb=false;p.c=[];S.teams[p.t].lineup=null;return null}

/* ---------- managers: ../coaches.js has the archetypes and the skill tree. coach(S) is this league's ---------- */
const CL=root.Coaches||(typeof require!=="undefined"?require("../coaches.js"):null),nil=()=>0;let CS=null;
const HC=CL?CL.make({sport:"mlb",S:()=>CS,teams:()=>Object.keys(CS.teams),me:()=>CS.team,year:()=>CS.year,
  on:()=>CS.phase==="season"||CS.phase==="playoffs",off:()=>CS.phase==="off"||CS.phase==="end",
  wins:t=>CS.phase==="off"?0:CS.teams[t].w/R.games,champ:t=>!!CS.ps&&CS.ps.champ===t,label:t=>nm(CS,t),
  /* series won, counting the bye the top two seeds get */
  rounds:t=>{const p=CS.ps;if(!p)return 0;let n=["AL","NL"].some(l=>p.seeds[l].indexOf(t)>=0&&p.seeds[l].indexOf(t)<2)?1:0;for(const r of p.all)for(const s of r)if(s.hi===t&&s.w[0]===s.need||s.lo===t&&s.w[1]===s.need)n++;return n}
  }):{eff:nil,own:nil,turn:nil,badge:nil,panel:nil};
const coach=S=>{CS=S;return HC};

/* Extensions: new seasons on top of the years a team already controls */
function extAsk(S,p,yrs){
  const n=control(S,p);let o=p.ovr,sum=0;
  for(let i=0;i<n+yrs;i++){if(i>=n)sum+=market(p,S.year+i,o);const a=p.age+i;o=a<27?Math.min(p.pot,o+(p.pot-o)*.25):o-ageDrop(p,a)}
  const wait=n>1?.88:1, near=p.svc>=5&&n<=1?1.04:1;
  return r1(Math.max(1.5,sum/yrs*wait*near*(p.t?1-coach(S).eff(p.t,"keep"):1)));
}
function extend(S,p,yrs){
  const n=control(S,p),a=extAsk(S,p,yrs);
  for(let i=0;i<n;i++){const y=S.year+i;if(!p.c.find(c=>c.y===y))p.c.push({y,s:r2(payIn(S,p,i))})}
  for(const c of p.c)delete c.o;
  for(let i=0;i<yrs;i++)p.c.push({y:S.year+n+i,s:a});
  p.c.sort((x,y)=>x.y-y.y);p.ext=S.year;log(S,`${nm(S,p.t)} signed ${p.n} through ${S.year+n+yrs-1}.`,p.t);
}

/* ---------- trades ---------- */
function tradeCheck(S,a,b,out,inn){ // a sends out, b sends inn. Returns problems, or null
  const y=S.year,sum=(L)=>L.filter(p=>p.mlb).reduce((n,p)=>n+taxHit(p,y),0),d=sum(inn)-sum(out);
  if(S.phase==="season"&&S.day>S.deadline)return"The trade deadline has passed.";
  if(S.phase==="playoffs")return"No trades during the playoffs.";
  for(const[id,add,cnt]of[[a,d,inn.filter(p=>p.mlb).length-out.filter(p=>p.mlb).length],[b,-d,out.filter(p=>p.mlb).length-inn.filter(p=>p.mlb).length]]){
    if(cnt>0&&roster(S,id).length+cnt>R.control)return`The ${nm(S,id)} would be over the ${R.control}-man limit.`;
    if(add>.5&&add>room(S,id,y)+(id===a?.05:12))return`The ${nm(S,id)} can't fit $${add.toFixed(1)}M more in payroll.`;
  }
  return null;
}
function needBoost(S,id,p){ // teams pay up a little for a spot where they're weak
  if(!p.mlb)return S.teams[id].mode==="sell"?1.12:S.teams[id].mode==="buy"?.9:1;
  const best=roster(S,id).filter(q=>q.id!==p.id&&(isP(p)?q.pos[0]===p.pos[0]:q.pos.includes(p.pos[0]))).map(q=>q.ovr).sort((x,y)=>y-x);
  const cut=best[p.pos[0]==="SP"?3:p.pos[0]==="RP"?3:0]||50,m=S.teams[id].mode==="sell"&&control(S,p)<=2?.8:1;
  return m*(p.ovr>cut+4?1.1:p.ovr<cut-3?.85:1);
}
function tradeView(S,b,out,inn){ // how the other team (b) sees it
  const g=out.map(p=>value(S,p)*(value(S,p)>0?needBoost(S,b,p):1)).sort((x,y)=>y-x), l=inn.map(p=>value(S,p)).sort((x,y)=>y-x);
  const get=g.reduce((n,x,i)=>n+(x>0?x*[1,.9,.75,.55,.4][Math.min(i,4)]:x),0), give=l.reduce((n,x)=>n+x,0);
  const need=give>0?give*1.06+1:give*.92;
  return{get:r1(get),give:r1(give),ok:get>=need&&(out.length>0),gap:r1(need-get)};
}
function doTrade(S,a,b,out,inn){
  for(const p of out)p.t=b;for(const p of inn)p.t=a;
  S.teams[a].lineup=S.teams[b].lineup=null;S.teams[a].rot=S.teams[b].rot=null;
  const f=L=>L.length?L.map(p=>p.n).join(", "):"nothing";
  log(S,`Trade: the ${nm(S,a)} sent ${f(out)} to the ${nm(S,b)} for ${f(inn)}.`,a);
}

/* ---------- lineups ---------- */
const healthy=(S,p)=>!(p.inj&&p.inj>(S.day||0));
/* 0 is his own spot, higher is a worse fit, 99 can't. A designated hitter can fill in where he's listed, but costs runs there */
function atPos(p,q){if(p.pos[0]==="DH"&&q!=="DH")return p.pos.includes(q)?4:99;return p.pos.includes(q)?p.pos[0]===q?0:1:q==="DH"?1:(q==="LF"||q==="RF")&&(p.pos.includes("CF")||p.pos.includes("LF")||p.pos.includes("RF"))?2:q==="1B"&&!p.pos.includes("C")?6:(q==="2B"||q==="3B")&&p.pos.includes("SS")?2:99}
function bestLineup(S,id,want){
  const H=roster(S,id).filter(p=>!isP(p)&&healthy(S,p)).sort((a,b)=>b.ovr-a.ovr),L={},used={};
  const batOnly=p=>{const r=hitRates(p);return(r.bb*.69+r.s*.88+r.xb*1.28+r.hr*2.05)*100};
  /* want is the depth chart: the men at each spot in order. The first healthy one starts */
  if(want)for(const q of POS){const p=[].concat(want[q]||[]).map(x=>S.players[x]).find(p=>p&&p.t===id&&p.mlb&&healthy(S,p)&&!used[p.id]&&atPos(p,q)<99);if(p){L[q]=p;used[p.id]=1}}
  for(const q of["C","SS","CF","2B","3B","RF","LF","1B"]){
    if(L[q])continue;let b=null,bs=-99;
    for(const p of H){if(used[p.id])continue;const o=atPos(p,q);if(o>=99)continue;const s=p.ovr-o*2.2;if(s>bs){bs=s;b=p}}
    /* nobody on the bench plays there: move a starter over if the bench can cover for him */
    if(!b)for(const k in L){const x=L[k];if(k===q||atPos(x,q)>=99)continue;const y=H.find(p=>!used[p.id]&&atPos(p,k)<99);if(y){L[k]=y;used[y.id]=1;b=x;break}}
    if(!b)b=H.find(p=>!used[p.id])||null;
    if(b){L[q]=b;used[b.id]=1}
  }
  /* a better man on the bench can push a starter to another spot he plays */
  if(!want)for(let k=0;k<3;k++)for(const p of H){if(used[p.id])continue;for(const q of p.pos){const c=L[q];if(!c||q==="DH"||c.ovr>=p.ovr)continue;
    const alt=c.pos.find(x=>x!==q&&x!=="DH"&&L[x]&&L[x].ovr<p.ovr-1&&L[x]!==c);if(alt){used[L[alt].id]=0;L[alt]=c;L[q]=p;used[p.id]=1;break}}}
  if(!L.DH){const r=H.filter(p=>!used[p.id]).sort((a,b)=>batOnly(b)-batOnly(a))[0];if(r){L.DH=r;used[r.id]=1}}
  return L;
}
function rotation(S,id){
  const T=S.teams[id],all=roster(S,id).filter(p=>isP(p)&&healthy(S,p)),mine=L=>(L||[]).map(x=>S.players[x]).filter(p=>p&&p.t===id&&p.mlb&&healthy(S,p)),want=mine(T.rotWant),pw=mine(T.penWant).filter(p=>!want.includes(p));
  const sp=all.filter(p=>p.pos[0]==="SP"&&!want.includes(p)).sort((a,b)=>pw.includes(a)-pw.includes(b)||b.ovr-a.ovr),rot=want.concat(sp).slice(0,5);
  let rest=all.filter(p=>!rot.includes(p)).sort((a,b)=>(b.ovr+(b.pos[0]==="RP"?3:0))-(a.ovr+(a.pos[0]==="RP"?3:0)));
  while(rot.length<5&&rest.length)rot.push(rest.pop());
  const first=pw.filter(p=>rest.includes(p));rest=first.concat(rest.filter(p=>!first.includes(p)));
  return{rot,pen:rest.slice(0,8),out:rest.slice(8)};
}
function side(S,id){
  const T=S.teams[id];if(T.lineup)return T.lineup;
  const L=bestLineup(S,id,id===S.team||T.want?T.want:null),R5=rotation(S,id);
  const nine=POS.filter(q=>L[q]).map(q=>({p:L[q],q,r:hitRates(L[q])}));
  const v=x=>x.r.bb*.69+x.r.s*.88+x.r.xb*1.28+x.r.hr*2.05,ob=x=>x.r.bb+x.r.s+x.r.xb+x.r.hr;
  const s=nine.slice().sort((a,b)=>v(b)-v(a)),top=s.slice(0,4).sort((a,b)=>ob(b)-ob(a)),order=[top[0],s.find(x=>x!==top[0])].filter(Boolean);
  for(const x of s)if(!order.includes(x))order.push(x);
  let d=0;for(const x of nine)if(x.q!=="DH")d+=x.p.def-atPos(x.p,x.q)*2.5;
  const o={bat:order,bench:roster(S,id).filter(p=>!isP(p)&&healthy(S,p)&&!nine.some(x=>x.p===p)).sort((a,b)=>b.ovr-a.ovr).slice(0,4).map(p=>({p,r:hitRates(p)})),
    rot:R5.rot.map(p=>({p,r:pitRates(p)})),pen:R5.pen.map(p=>({p,r:pitRates(p)})),out:R5.out,glove:clamp(1-d*.00068,.9,1.1)};
  Object.defineProperty(T,"lineup",{value:o,writable:true,configurable:true,enumerable:false});
  return o;
}
const strength=(S,id)=>{const s=side(S,id),h=s.bat.reduce((n,x)=>n+war(x.p),0),a=s.rot.reduce((n,x)=>n+war(x.p),0),b=s.pen.slice(0,6).reduce((n,x)=>n+Math.max(-.5,war(x.p)),0);return{bat:r1(h),sp:r1(a),rp:r1(b),all:r1(h+a+b)}};
root.MLB={R,POS,POSRUN,LG,clamp,r1,r2,rnd,pick,gauss,shuffle,isP,kind,war,ovrOf,hitRates,pitRates,newPlayer,newLeague,addProspect,depthProspect,madeUpName,shape,log,
  roster,farm,salary,minSal,taxHit,payroll,payrollRaw,taxBill,lineOf,capOn,capAt,floorAt,room,market,askOf,ageDrop,control,arbPay,payIn,value,sign,canAdd,release,callUp,sendDown,extAsk,extend,coach,
  tradeCheck,tradeView,doTrade,healthy,atPos,bestLineup,side,strength,nm};

function draftOrder(S,D){return Object.keys(S.teams).sort((a,b)=>(S.teams[a].last||.5)-(S.teams[b].last||.5))}
function ownerGoal(S){
  const rank=Object.keys(S.teams).map(id=>[id,strength(S,id).all]).sort((a,b)=>b[1]-a[1]).findIndex(x=>x[0]===S.team)+1;
  return rank<=4?{k:"lcs",x:"Reach the league championship series"}:rank<=11?{k:"po",x:"Make the playoffs"}:rank<=20?{k:"w81",x:"Finish with a winning record"}:{k:"w70",x:"Win at least 70 games"};
}
root.MLB.draftOrder=draftOrder;root.MLB.ownerGoal=ownerGoal;
if(typeof module!=="undefined")module.exports=root.MLB;
})(typeof globalThis!=="undefined"?globalThis:this);
