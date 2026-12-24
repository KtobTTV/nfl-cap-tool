/* node mlb/tests/test_engine.js : plays leagues without the page and checks they stay sensible */
const assert=require("assert"),M=require("../sim.js"),D=require("../data.js");
const ids=Object.keys(D.teams);
function season(S){
  while(S.week<M.R.faWeeks)M.faWeek(S);
  M.cpuRoster(S,S.team);assert.equal(M.mustFix(S),null);
  M.startSeason(S);
  while(S.day<162){if(S.day===S.draftDay){M.openDraft(S);while(!S.drafted)M.cpuPick(S)}M.playDay(S)}
  M.startPlayoffs(S);while(S.phase==="playoffs")M.playRound(S);
}
function check(S){
  const T=Object.values(S.teams);
  for(const t of T){
    assert.equal(t.w+t.l,162,t.id+" games");
    const A=M.roster(S,t.id);assert(A.length<=M.R.control,t.id+" has "+A.length);assert(A.filter(M.isP).length>=9,t.id+" arms");
    assert(Number.isFinite(M.payroll(S,t.id)),t.id+" payroll");
    for(const p of A)assert(p.c.some(c=>c.y===S.year),p.n+" has no deal for "+S.year);
  }
  assert.equal(T.reduce((n,t)=>n+t.w,0),2430);
  const w=T.map(t=>t.w).sort((a,b)=>b-a);assert(w[0]>=90&&w[0]<=122,"best "+w[0]);assert(w[29]>=36&&w[29]<=74,"worst "+w[29]);
  const rg=T.reduce((n,t)=>n+t.rs,0)/4860;assert(rg>3.9&&rg<5.1,"runs a game "+rg.toFixed(2));
}
{ // the data
  assert.equal(ids.length,30);
  for(const t of ids){const P=D.players.filter(p=>p.t===t);assert(P.length>=26&&P.length<=44,t+" "+P.length);assert(P.some(p=>p.pos.includes("C")),t+" catcher")}
  const names=new Set();for(const p of D.players){const k=p.n+"|"+p.t;assert(!names.has(k),"twice: "+k);names.add(k);assert(p.age>17&&p.age<45,p.n+" age")}
}
{ // the tax: $290M is $46M over in 2027, a first-time payer owes 20%, 32% and 62.5% on the slices
  const S=M.newLeague(D,{seed:1,team:"MIA"}),t=S.teams.MIA;t.other+=290-M.payroll(S,"MIA");t.taxRun=0;
  assert.equal(M.taxBill(S,"MIA"),M.r1(20*.2+20*.32+6*.625));
  const C=M.newLeague(D,{seed:1,team:"MIA",rules:"cap"});assert(!M.capOn(C,2027)&&M.capOn(C,2028));assert.equal(M.capAt(2028),258.2);
}
{ // schedule: 162 games each, about half at home, no team twice in a round
  const S=M.newLeague(D,{seed:3,team:"SEA"});M.schedule(S);const h={},n={};
  for(const r of S.sched){const s=new Set(r.flat());assert.equal(s.size,30);for(const[a,b]of r){n[a]=(n[a]||0)+3;n[b]=(n[b]||0)+3;h[b]=(h[b]||0)+3}}
  for(const t of ids){assert.equal(n[t],162);assert(Math.abs(h[t]-81)<=6,t+" home "+h[t])}
}
{ // a game played with calls comes out the same from its calls, its runs add up, and it counts once
  const S=M.newLeague(D,{seed:4,team:"NYY"});while(S.week<M.R.faWeeks)M.faWeek(S);M.cpuRoster(S,"NYY");M.startSeason(S);
  for(let k=0;k<12;k++){
    const m=M.nextGame(S),was=JSON.stringify(S),rec={seed:k+1,calls:{},n:0},L=M.liveGame(S,m,rec),all=["power","take","bunt","steal","around","walk","","",""];let i=0;
    while(!L.over)L.step((c=>c||(L.sit.pen.length?"pen:"+L.sit.pen[0]:""))(all[(i++*7+k)%9]));
    const runs=[0,0];L.log.forEach(e=>{if(e.rs)runs[e.o]+=e.rs.length});assert.deepEqual(runs,L.over.score);
    const S2=JSON.parse(was),L2=M.liveGame(S2,M.nextGame(S2),{seed:k+1,calls:{},n:0});while(!L2.over)L2.step(rec.calls[L2.n]);assert.deepEqual(L2.over.box,L.over.box);
    M.playDay(S,L.over);assert.equal(S.teams.NYY.w+S.teams.NYY.l,k+1);assert.deepEqual(S.lastGame.score,L.over.score);
  }
}
{ // your depth chart: the first healthy man starts, the next one steps in, and the week keeps your games
  const S=M.newLeague(D,{seed:21,team:"NYY"});M.cpuRoster(S,"NYY");M.startSeason(S);const T=S.teams.NYY,at=q=>M.side(S,"NYY").bat.find(x=>x.q===q).p,C=M.roster(S,"NYY").filter(p=>p.pos[0]==="C").sort((a,b)=>a.ovr-b.ovr);
  T.want={C:C.map(p=>p.id)};T.lineup=null;assert.equal(at("C"),C[0]);C[0].inj=50;T.lineup=null;assert.equal(at("C"),C[1]);C[0].inj=0;T.lineup=null;assert.equal(at("C"),C[0]);
  const pen=M.side(S,"NYY").pen.map(x=>x.p.id).reverse();T.penWant=pen;T.lineup=null;assert.deepEqual(M.side(S,"NYY").pen.map(x=>x.p.id),pen);
  M.newWeek(S);for(let i=0;i<9;i++)M.playDay(S);assert.equal(S.wk.games.length,7);assert.equal(S.wk.all.length,105);assert.equal(S.wk.games[6].day,8);
}
{ // trades: a fair one goes through, a lopsided one doesn't
  const S=M.newLeague(D,{seed:5,team:"NYY"}),v=x=>M.value(S,x),A=M.roster(S,"NYY").sort((a,b)=>v(b)-v(a)),B=M.roster(S,"PIT").sort((a,b)=>v(b)-v(a));
  assert(!M.tradeView(S,"PIT",[A[A.length>>1]],[B[0]]).ok);assert(M.tradeView(S,"PIT",[A[0]],[B[12]]).ok);assert(!M.tradeView(S,"PIT",[],[B[5]]).ok);
}
{ // box scores add up
  const S=M.newLeague(D,{seed:9,team:"LAD"});M.startSeason(S);S.phase="season";
  for(let i=0;i<300;i++){const g=M.game(S,"SD","LAD",{turn:i});let r=[0,0],outs=0;for(const id in g.box){const p=S.players[id],b=g.box[id];if(!M.isP(p))r[p.t==="LAD"?1:0]+=b.r;else outs+=b.o}
    assert.deepEqual(r,g.score);assert(g.score[0]!==g.score[1]);assert(outs>=51)}
}
const only=process.argv[2]; // "tax" or "cap" runs just that league, so the two can run side by side
for(const[rules,team,n]of[["tax","COL",8],["cap","LAD",5]].filter(x=>!only||x[0]===only)){ // several years in a row, with a save and load in the middle of each
  let S=M.newLeague(D,{seed:11,team,rules});
  for(let y=0;y<n;y++){
    season(S);check(S);S=JSON.parse(JSON.stringify(S));
    if(rules==="cap"&&S.year>2028){const over=ids.filter(t=>t!==team&&M.payroll(S,t)>M.capAt(S.year)+15);assert(over.length<=2,"over the cap: "+over)}
    const mlb=Object.values(S.players).filter(p=>p.t&&p.mlb),avg=mlb.reduce((x,p)=>x+p.ovr,0)/mlb.length;assert(avg>62&&avg<75,"average rating "+avg);
    if(y<n-1)M.nextYear(S);
  }
  console.log(rules,team,n,"seasons fine,",Math.round(JSON.stringify(S).length/1000)+" KB saved");
}
console.log("ok");
