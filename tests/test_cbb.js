// The college basketball game's rules: node tests/test_cbb.js
const fs=require("fs"),path=require("path"),assert=require("assert");
global.window=global;global.matchMedia=()=>({matches:false});const C=require("../courtside.js");for(const f of ["../coach_names.js","../coaches.js","data.js","reported.js","engine.js"])(0,eval)(fs.readFileSync(path.join(__dirname,"../cbb",f),"utf8"));
const D=window.CBB,at=n=>D.teams.findIndex(t=>t.n===n);
assert.equal(D.teams.length,365);assert.equal(D.confs.length,32);
// every reported figure belongs to a real player and school, and shows up unchanged
const M=E.pays(D),ids=new Set(D.players.flat().map(p=>p[0]));
CBB_PAY.tiers.forEach(q=>q[3].split("|").forEach(n=>assert(at(n)>=0,n)));
for(const id in CBB_PAY.players){assert(ids.has(+id),id);assert.equal(M.pay[id],CBB_PAY.players[id].v);assert(CBB_PAY.players[id].s.length)}
D.players.flat().forEach(p=>{assert(M.pay[p[0]]>=0);if(!CBB_PAY.players[p[0]])assert(M.pay[p[0]]<=3800)});
D.players.forEach((l,t)=>assert(l.reduce((s,p)=>s+M.pay[p[0]],0)<=M.bud[t]*1.01,D.teams[t].n));
for(const [school,seed] of [["Duke",1],["Murray St",2],["Yale",3],["Le Moyne",4]]){
  let G=E.start(D,at(school),seed);
  // the season starts from the real records
  G.t.forEach((T,t)=>assert.equal(T.w+T.l,D.nd[t][0]+D.nd[t][1]+D.done.filter(g=>g[1]===t||g[2]===t).length));
  // the depth chart: everyone is on it once, a move sticks, and the minutes always add up
  {const me=G.me,ids=()=>{const d=E.depth(me);return E.SPOTS.flatMap(s=>d[s].map(p=>p.id))},sum=()=>Object.values(E.minutes(me)).reduce((a,b)=>a+b,0);
    assert.deepEqual(ids().sort(),G.t[me].ros.map(p=>p.id).sort());
    const q=E.depth(me).PG[0];E.setDepth(q.id,"C",0);if(!q.inj)assert.equal(E.depth(me).C[0].id,q.id);assert.deepEqual(ids().sort(),G.t[me].ros.map(p=>p.id).sort());assert(Math.abs(sum()-200)<1,"minutes "+sum());
    const h=E.depth(me).SG[0],was=h.inj;h.inj=h.inj||{w:3,x:"test"};assert(!E.minutes(me)[h.id],"hurt players sit");assert(Math.abs(sum()-200)<1);h.inj=was;
    G.t[me].ros.forEach(p=>E.setDepth(p.id,"PG",0));assert(Math.abs(sum()-200)<1,"everyone at one spot: "+sum());
    if(seed%2)G.dep=null}   // two of the four schools play their season on the odd one
  // watching a game: it counts once, as watched, and the viewer's play-by-play adds up to the same box score
  let seen=0;
  const watch=()=>{const g=E.upNext();if(!g)return 0;const r=E.tip(g),k=r.k,me=G.me,w=G.t[me].w,l=G.t[me].l;
    assert(r.hs!==r.as);assert.equal(G.t[me].w+G.t[me].l,w+l);
    const tm=(t,b)=>({ab:"A",name:"A",c1:"#112233",c2:"#ffffff",pl:Object.fromEntries(b.map(x=>[x[0],{n:x[1],g:"SF",o:70,k:[65,65,65,65,65]}])),box:b.map(x=>[x[0]].concat(x.slice(2)))});
    const v=C.build({teams:[tm(g[1],r.box.h),tm(g[2],r.box.a)],per:2,len:20,arc:22.146,ot:r.ot,neutral:!!g[3],wp0:.5,seed:k});assert.deepEqual([v.sc[0],v.sc[1],v.ot],[r.hs,r.as,r.ot]);v.E.forEach(e=>assert(!/quarter|undefined|NaN/.test(e.tx+(e.bn||"")),e.tx+(e.bn||"")));
    if(seen%3===0){for(let j=0;j<v.Q.length;j+=9)C.redo(v,j,"three",v.Q[j].fl[v.Q[j].o][0]);const L=C.lines(v);r.hs=v.sc[0];r.as=v.sc[1];r.ot=v.ot;["h","a"].forEach((s,i)=>{const n=Object.fromEntries(r.box[s].map(x=>[x[0],x[1]]));r.box[s]=L[i].map(x=>[x[0],n[x[0]]].concat(x.slice(1)))})}
    E.hold(g,r);seen++;return {k,s:[r.hs,r.as],n:w+l,ph:G.ph}};
  const kept=x=>{const g=G.gs.filter(g=>g[0]+"-"+g[1]+"-"+g[2]===x.k);assert.equal(g.length,1);assert.deepEqual([g[0][5],g[0][6]],x.s,"the watched result stands");assert.equal(G.held,undefined)};
  for(let y=0;y<4;y++){
    while(G.ph==="season"){let x,wk=G.wk;while(y<2&&(x=watch())){kept(x);assert.equal(G.t[G.me].w+G.t[G.me].l,x.n+1)}E.week()}
    while(G.ph==="conf"){const x=watch();E.confRound();if(x)kept(x)}
    // 76 teams: 32 champions, 44 others, four regions of 16 lines, twelve Opening Round games
    const S=G.br.seed,f=Object.keys(S);assert.equal(f.length,76);G.ct.forEach(c=>assert(S[c.w]));assert.equal(G.br.open.length,12);
    const aq=new Set(G.ct.map(c=>c.w));assert.equal(G.br.open.filter(o=>aq.has(o[1])&&aq.has(o[2])).length,6);assert.equal(G.br.open.filter(o=>!aq.has(o[1])&&!aq.has(o[2])).length,6);
    for(let r=0;r<4;r++)assert.equal(new Set(f.filter(t=>S[t][1]===r).map(t=>S[t][0])).size,16);
    while(G.ph==="ncaa"){const x=watch();E.ncaaRound();if(x)kept(x)}
    assert.equal(G.br.rs.map(r=>r.length).join(),"12,32,16,8,4,2,1");
    G.gs.forEach(g=>assert(g[5]!==g[6]&&g[5]>20));
    for(const k in G.bx){const g=G.gs.find(g=>g[0]+"-"+g[1]+"-"+g[2]===k),b=G.bx[k];
      for(const [s,l] of [[g[5],b.h],[g[6],b.a]]){assert.equal(l.reduce((n,x)=>n+x[3],0),s,"box score adds up");assert.equal(l.reduce((n,x)=>n+x[2],0),200+25*g[7],"minutes add up");
        l.forEach(x=>assert(x[9]<=x[10]&&x[11]<=x[12]&&x[13]<=x[14]&&x[11]<=x[9]))}}
    if(G.fired)E.takeJob(G.jobs[0]);
    // settle the budget, then the portal
    const mine=()=>E.back(G.me).sort((a,b)=>a.r-b.r);let i=0;while(E.stayErr()&&mine().length)mine()[0].cut=1;
    assert.notEqual(E.openPortal(),false);
    while(G.ph==="portal"){for(const p of G.por.concat(G.rec)){if(p.to==null&&!p.of&&E.room(G.me)>0&&E.wouldBe(p)>.3)E.offer(p,E.worth(p),"start")}E.portalRound();
      assert(E.room(G.me)>=0,"never over 15");assert(E.cash(G.me)>=0,"never over budget")}
    const ids=new Set();G.t.forEach(T=>T.ros.concat(T.cm).forEach(p=>{assert(!ids.has(p.id),"on two teams");ids.add(p.id)}));
    E.newYear();
    G.t.forEach((T,t)=>{assert(T.ros.length>=13&&T.ros.length<=15,D.teams[t].n+" has "+T.ros.length);T.ros.forEach(p=>assert(p.y>=1&&p.y<=5&&p.r>=40&&p.r<=98))});
    const n=G.t.map(()=>0);G.gs.forEach(g=>{n[g[1]]++;n[g[2]]++;assert(g[1]!==g[2])});assert(Math.min(...n)>=22&&Math.max(...n)<=32,"games "+Math.min(...n)+" to "+Math.max(...n));
    G=E.load(D,JSON.parse(JSON.stringify(E.clean())));
  }
  console.log("ok",school,seen+" games watched");
}
