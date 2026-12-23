/* Checks the NBA game's rules and plays seasons without the page: node tests/test_nba.js */
"use strict";
const assert=require("assert"),path=require("path"),D=require("../nba/data.js"),E=require("../nba/engine.js");
let n=0;function test(name,f){f();n++;console.log("ok "+name)}
const men=G=>Object.values(G.P),near=(a,b)=>assert(Math.abs(a-b)<.01,a+" is not "+b);

test("the data is whole",()=>{
  const seen=new Set();assert.equal(D.teams.length,30);
  for(const p of D.players){assert(!seen.has(p[0]),p[0]+" twice");seen.add(p[0]);
    assert(p[1]==="FA"||E.TI[p[1]],p[0]);assert(E.POS.includes(p[2]),p[0]);assert(p[3]>17&&p[3]<46,p[0]);assert(p[4]>=55&&p[4]<=99&&p[5]>=p[4]&&p[5]<=99,p[0]);assert.equal(p[6].length,5)}
  for(const t of E.AB){const c=D.players.filter(p=>p[1]===t).length;assert(c>=13&&c<=20,t+" has "+c)}
  assert.equal(D.scale.length,30);assert(D.board.length>=60);
});
test("every team plays 82 games, 41 at home, never twice a day",()=>{
  const G=E.start("DET",3),g={},h={},day={};
  for(const x of G.sched){for(const t of [x[1],x[2]]){g[t]=(g[t]||0)+1;const k=t+x[0];assert(!day[k],k);day[k]=1}h[x[1]]=(h[x[1]]||0)+1}
  for(const t of E.AB){assert.equal(g[t],82,t);assert.equal(h[t],41,t)}
});
test("the same seed gives the same season, also through a save",()=>{
  const run=cut=>{let G=E.start("NYK",11);for(let i=0;i<60;i++){if(i===cut)G=E.load(JSON.parse(JSON.stringify(G)));E.day()}return E.AB.map(t=>E.rec(t)).join()};
  assert.equal(run(-1),run(30));
});
test("a box score adds up",()=>{
  E.start("BOS",4);for(let i=0;i<20;i++){const r=E.play("BOS","NYK");
    for(const [L,pts] of [[r.bh,r.x],[r.ba,r.y]]){assert.equal(L.reduce((s,l)=>s+l[2],0),pts);
      for(const l of L){assert.equal(l[2],2*(l[8]-l[10])+3*l[10]+l[12]);assert(l[8]<=l[9]&&l[10]<=l[11]&&l[11]-l[10]<=l[9]-l[8],l.join())}}
    assert.notEqual(r.x,r.y)}
});
test("signing follows the cap",()=>{
  const G=E.start("DET",5),M=E.money(),p=E.fas()[0];E.waive(E.std("DET")[14],true);
  assert(E.payroll("DET")>M.cap,"needs a team over the cap");
  assert(E.canSign("DET",p,E.minHit(p),1).ok);assert.equal(E.canSign("DET",p,E.minHit(p),1).how,"min");
  assert(E.canSign("DET",p,10,4).ok);assert(!E.canSign("DET",p,20,1).ok);assert(!E.canSign("DET",p,5,5).ok);
  p.rt="DET";assert(E.canSign("DET",p,30,5).ok,"own man over the cap");p.rt=null;
  assert(!E.canSign("DET",p,E.maxSal(p)+1,1).ok);
  const e=E.exc("DET").amt;E.sign("DET",p,10,1,"mle",.05);near(E.exc("DET").amt,e-10);
  assert(!E.canSign("DET",E.fas()[0],E.minHit(E.fas()[0]),1).ok,"roster is full");
});
test("trades follow the salary, apron and pick rules",()=>{
  const G=E.start("DET",6);G.day=70;const R=t=>E.roster(t).filter(p=>!E.tw(p)&&!(p.nt>=70)),by=(t,lo,hi)=>R(t).find(p=>E.sal(p)>=lo&&E.sal(p)<=hi);
  const small=by("DET",2,6),big=by("ATL",15,22);
  assert(/over the cap/.test(E.legal("DET","ATL",[small],[big],[],[])));
  assert.equal(E.legal("DET","ATL",[],[],[],[]),"Pick something to trade.");
  const f=G.pk.filter(k=>k.o==="DET"&&k.t==="DET"&&k.r===1);assert(/two years in a row/.test(E.legal("DET","MEM",[small],[by("MEM",0,6)],f.slice(0,2),[])));
  small.nt=99;assert(/too recently/.test(E.legal("DET","MEM",[small],[by("MEM",0,6)],[],[])));small.nt=0;
  G.day=E.DEAD+1;assert(/deadline/.test(E.legal("DET","ATL",[small],[small],[],[])));
  // over the second apron a team can't take back more than it sends
  G.day=70;const a=R("DET").find(p=>E.sal(p)>10&&E.sal(p)<20);G.T.DET.dead.push(["test",[80]]);E.dirty();
  const t=E.AB.find(t=>t!=="DET"&&R(t).some(p=>E.sal(p)>E.sal(a)+.5&&E.sal(p)<E.sal(a)+4)),b=R(t).find(p=>E.sal(p)>E.sal(a)+.5&&E.sal(p)<E.sal(a)+4);assert(/second apron/.test(E.legal("DET",t,[a],[b],[],[])));
});
test("a waived man's guaranteed money stays on the books",()=>{
  const G=E.start("DET",7),p=E.std("DET").find(p=>p.c.length>1&&!p.c[1][1]),pay=E.payroll("DET"),next=E.payroll("DET",1);
  E.waive(p,true);near(E.payroll("DET"),pay);near(E.payroll("DET",1),next);assert.equal(p.t,null);
});
test("the 2027 lottery keeps its rules",()=>{
  for(let s=1;s<5;s++){const G=E.start("DET",s);E.finish();const one=G.lot.one,B=E.balls();assert.equal(Object.keys(B.b).length,16);assert.equal(Object.values(B.b).reduce((a,b)=>a+b),37);
    for(let k=0;k<40;k++){const lot=JSON.stringify(G.lot),L=E.lottery();assert.equal(new Set(L.ord).size,30);assert.notEqual(L.ord[0],one);B.low.forEach(t=>assert(L.ord.indexOf(t)<12,t));G.lot=JSON.parse(lot)}}
});
test("a pick traded on draft night is made by its new team",()=>{
  const G=E.start("DET",9);E.finish();E.toDraft();const k=E.picks("BKN").concat(E.picks("CHI")).find(k=>k.n&&k.r===1),from=k.t,mine=E.picks("DET").filter(k=>!k.n&&k.r===2)[0];
  E.swap("DET",from,[],[],[mine],[k]);while(G.dr.at<k.n)E.draftOne();assert.equal(G.P[G.dr.o[k.n-1].id].t,"DET");assert(!E.picks("DET").includes(k));
});
test("four full years hold together",()=>{
  for(const [me,seed] of [["DET",21],["BKN",22]]){let G=E.start(me,seed);E.fillMine();
    for(let y=0;y<4;y++){
      while(G.phase==="season"){assert(!E.ready(),E.ready());E.day()}
      assert.equal(E.AB.reduce((s,t)=>s+G.T[t].w,0),1230);
      const w=E.AB.map(t=>G.T[t].w);assert(Math.max(...w)<76&&Math.min(...w)>5,w.join());
      while(!G.po.champ)E.poStep();assert.equal(G.po.s.length,15);G.po.s.forEach(s=>assert(Math.max(s.w,s.l)===4&&s.w+s.l<=7));
      const lead=Math.max(...men(G).filter(p=>p.st&&p.st[0]>50).map(p=>p.st[2]/p.st[0]));assert(lead>26&&lead<41,"top scorer "+lead);
      E.toDraft();while(!G.dr.over)E.draftOne();assert(G.dr.o.every(k=>G.P[k.id].t===k.t));
      E.toSummer();G=E.load(JSON.parse(JSON.stringify(G)));
      E.rights(me).forEach(p=>{if(p.o>76)E.talk(p,Math.min(E.ask(p)*1.1,E.maxSal(p)),E.wantYears(p))});
      E.toFA();let k=0;while(G.fd<=E.FADAYS&&k++<30){E.faDay();G.sheets.slice().forEach(s=>E.sheet(s.i,E.count(me)<18))}
      assert(E.fas().every(p=>p.o<84||p.rt===me),"a star is still unsigned: "+E.fas()[0].n);
      E.toSeason();E.fillMine();
      for(const t of E.AB){const c=E.count(t);assert(c>=13&&c<=15,t+" has "+c);assert(E.roster(t).every(p=>p.c.length>0));assert(E.payroll(t)>E.money().cap*.55,t+" pays "+E.payroll(t))}
      const o=men(G).filter(p=>p.t).map(p=>p.o).sort((a,b)=>b-a),top=o.slice(0,200).reduce((a,b)=>a+b)/200;assert(top>80&&top<87,"level "+top);
      assert(JSON.stringify(G).length<9e5,"the save is too big");
    }}
});
console.log(n+" checks passed");
