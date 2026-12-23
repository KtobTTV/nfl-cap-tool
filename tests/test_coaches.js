/* The coaches' skill trees: node tests/test_coaches.js [nba|nhl|mlb|cbb|cfb|tree]
   One name runs only that part. Old saves are made by taking the coaches out of a new one. */
"use strict";
const assert=require("assert"),fs=require("fs"),path=require("path"),at=f=>path.join(__dirname,"..",f);
global.window=global;const page=f=>(0,eval)(fs.readFileSync(at(f),"utf8"));
page("coach_names.js");page("coaches.js");
const C=Coaches,only=process.argv[2],ok=x=>console.log("ok",x),near=(a,b,e)=>assert(Math.abs(a-b)<(e||1e-9),a+" is not "+b);
const part=(k,f)=>{if(!only||only===k){f();ok(k)}};

/* What must hold in every league: nobody is dealt twice, the league as a whole gains nothing, everything is plain data */
function check(K,S,me){
  const T=K.cfg.teams();assert(T.length>=30);T.forEach(t=>{const c=K.of(t);assert(K.name(t).length>4,"no name for "+t);assert(K.arch[c.a]);assert(t===me||K.spent(t)<=K.level(t),t+" spent too much");
    for(const id in c.sk)assert(c.sk[id]>=1&&c.sk[id]<=C.RANKS[+id[1]-1])});
  for(const k of ["off","def","home","big","young","vet","grow","health","draw","keep"])near(T.reduce((s,t)=>s+K.eff(t,k),0),0,1e-6);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(S.hc)),S.hc);
  if(!K.cfg.on())T.filter(t=>t!==me).forEach(t=>["a1","b1","c1"].forEach(id=>assert(K.of(t).sk[id]>=C.RANKS[0]||K.points(t)<1,"a computer coach is sitting on points")))}
/* A season's end: banked once, computer teams move on, and the user can hire and change his mind */
function hiring(K,me){
  const x=K.of(me).x;K.turn();assert.strictEqual(K.of(me).x,x,"a season is banked once");assert.strictEqual(K.xp(me),x);
  const l=K.market(),was=K.of(me);assert.strictEqual(l.length,3);assert.strictEqual(new Set(l.map(c=>c.a)).size>1,true);assert.deepStrictEqual(l,K.market(),"the same three all summer");
  assert(K.hire(0));assert.strictEqual(K.of(me).n,l[0].n);assert.strictEqual(K.market(),null);assert(K.unhire());assert.strictEqual(K.of(me),was);assert(K.hire(2));assert.strictEqual(K.of(me).s,0)}

part("tree",()=>{
  for(const s in C.SPORTS){const Z=C.SPORTS[s];assert.strictEqual(Z.br.length,3);assert.strictEqual(Z.ar.length,6);Z.br.forEach(b=>assert.strictEqual(b.length,5));[0,1,2].forEach(b=>assert(Z.ar.some(a=>a[2]===b)))}
  for(let l=1;l<25;l++)assert.strictEqual(C.levelOf(C.xpFor(l)),l);
  let S={},on=true,w=0;const K=C.make({sport:"nba",S:()=>S,teams:()=>["ATL","BOS","DET"],me:()=>"DET",year:()=>2026,on:()=>on,off:()=>!on,wins:t=>t==="DET"?w:.5,rounds:()=>0,champ:()=>false,done(){}});
  assert.strictEqual(K.level("DET"),3);assert.strictEqual(K.points("DET"),3);assert.strictEqual(K.name("DET"),"J.B. Bickerstaff");
  assert(K.setArch("dev"));assert.strictEqual(K.of("DET").a,"dev");
  assert(K.buy("a2"),"the first skill comes first");assert.strictEqual(K.buy("a1"),"");assert(!K.setArch("wall"),"his archetype is settled once he has learned something");
  assert(K.buy("a2"));assert.strictEqual(K.buy("a1"),"");assert.strictEqual(K.buy("a2"),"");assert(K.buy("b1"),"out of points");
  near(K.own("DET","off"),.6+.3);w=1;assert.strictEqual(K.level("DET"),C.levelOf(C.xpFor(3)+120));
  K.of("DET").x=C.xpFor(25);while(!K.buy("b1"));while(!K.buy("b2"));while(!K.buy("b3"));assert.strictEqual(K.buy("b4"),"");near(K.own("DET","young"),.35+1.25*(3*.2+.4));
  assert(K.setArch("wall"),"a second archetype at level 10");assert(!K.setArch("cult"));assert(K.panel().includes("Player developer and defensive anchor"));
});
part("nba",()=>{
  const E=require("../nba/engine.js");
  let G=E.start("DET",3);for(let i=0;i<40;i++)E.day();check(E.HC,G,"DET");
  /* an old save */const old=JSON.parse(JSON.stringify(G));delete old.hc;G=E.load(old);check(E.HC,G,"DET");E.HC.panel();
  const p=E.odds("DET","BOS");E.HC.of("DET").sk={a1:3,a2:3};E.HC.touch();assert(E.odds("DET","BOS")>p+.02);
  while(G.phase==="season")E.day();while(G.phase==="playoffs"&&!G.po.champ)E.poStep();
  assert.strictEqual(G.hc.b,G.yr);const c=G.po.champ;assert(E.HC.level(c)>E.HC.level(E.table()[29])||c==="DET");check(E.HC,G,"DET");E.toDraft();hiring(E.HC,"DET");
});
part("nhl",()=>{
  page("nhl/data.js");const N=require("../nhl/engine.js");let S=N.start(NHL_DATA,"DET",{seed:4,noFire:1})||N.S;S=N.S;check(N.HC,S,"DET");
  const old=JSON.parse(JSON.stringify(S));delete old.hc;N.load(NHL_DATA,old);S=N.S;N.HC.panel();
  const p=N.winProb("BOS","DET");N.HC.of("DET").sk={a1:3,a2:3};N.HC.touch();assert(N.winProb("BOS","DET")>p+.02);
  while(S.phase==="season"){N.setRoster("DET");N.simDay()}while(!S.cup)N.poDay();assert.strictEqual(S.hc.b,S.year);check(N.HC,S,"DET");N.advance();hiring(N.HC,"DET");
});
part("mlb",()=>{
  ["mlb/data.js","mlb/engine.js","mlb/sim.js"].forEach(page);const M=MLB;let S=M.newLeague(MLB_DATA,{seed:7,team:"SD"});check(M.coach(S),S,"SD");
  delete S.hc;S=JSON.parse(JSON.stringify(S));const K=M.coach(S);K.panel();
  const go=()=>{let d=0;for(let i=0;i<1500;i++){const g=M.game(S,"SD","LAD",{turn:i});d+=g.score[0]-g.score[1];for(const id in S.players)S.players[id].tired=0}return d/1500};
  K.of("SD").sk={};K.touch();const a=go();K.of("SD").sk={a1:3,a2:3,a3:2};K.of("SD").x=1e4;K.of("SD").a2="wall";K.touch();assert(go()>a,"a better manager wins more");
});
part("cbb",()=>{
  ["cbb/data.js","cbb/reported.js","cbb/engine.js"].forEach(page);const E=window.E,D=CBB,me=D.teams.findIndex(t=>t.n==="Duke");let G=E.start(D,me,2);check(E.HC,G,me);
  const old=JSON.parse(JSON.stringify(E.clean()));delete old.hc;G=E.load(D,old);E.HC.panel();assert.strictEqual(E.HC.name(me),"Jon Scheyer");
  const em=E.rate(me).em;E.HC.of(me).sk={a1:3,a2:3};E.HC.touch();assert(E.rate(me).em>em+2);
  while(G.ph==="season")E.week();while(G.ph==="conf")E.confRound();while(G.ph==="ncaa")E.ncaaRound();assert.strictEqual(G.hc.b,G.y);check(E.HC,G,me);hiring(E.HC,me);
  E.HC.of(me).sk={c1:3,c2:3,c3:2};E.HC.of(me).x=1e4;E.HC.touch();const h=G.hrs;assert(h>=E.HOURS);
});
part("cfb",()=>{
  const L=require("../cfb/league.js");let S=L.create(L.at.IOWA,11);check(L.HC,S,S.me);const old=JSON.parse(JSON.stringify(S));delete old.hc;S=L.load(old)||old;L.HC.panel();
  const m={h:S.me,a:L.at.ISU},o=L.odds(m).m;L.HC.of(S.me).sk={a1:3,a2:3};L.HC.touch();assert(L.odds(m).m>o+2);
  L.openPortal();for(let d=0;d<3;d++)L.portalDay();while(L.me().length>L.RULES.roster)L.cut(L.me()[0].i);assert.strictEqual(L.startSeason(),"");L.finishSeason();
  assert.strictEqual(S.hc.b,S.yr);check(L.HC,S,S.me);hiring(L.HC,S.me);
  const h=L.HRS();L.HC.of(S.me).sk={c1:2,c2:2,c3:2};L.HC.touch();assert.strictEqual(L.HRS(),h+(L.HC.arch[L.HC.of(S.me).a].b===2?10:8));L.nextYear();L.HC.panel();
});
