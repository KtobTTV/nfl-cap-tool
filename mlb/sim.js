/* My GM: MLB. The season, one plate appearance at a time, plus free agency, the draft and the turn of the year. */
(function(root){
"use strict";
const M=root.MLB||require("./engine.js"),{R,POS,LG,clamp,r1,r2,rnd,pick,gauss,shuffle,isP,kind,war,roster,farm,payroll,room,market,value,side,strength,log,minSal,nm}=M;

/* ---------- schedule: 54 series of three games ---------- */
function schedule(S){
  const by={AL:[],NL:[]};for(const id in S.meta)by[S.meta[id].lg].push(id);
  const need={},bye={},home={};
  for(const lg in by){shuffle(S,by[lg]);for(const a of by[lg]){bye[a]=0;home[a]=0;need[a]={};for(const b of by[lg])if(a!==b)need[a][b]=S.meta[a].div===S.meta[b].div?4:2}}
  const rounds=[];
  for(let r=0;r<15;r++)rounds.push(by.AL.map((a,i)=>[a,by.NL[(i+r)%15]]));
  for(let r=0;r<39;r++){
    const g=[],left=[];
    for(const lg in by){
      let best=null,bs=-1e9;
      for(let k=0;k<60;k++){
        const pool=shuffle(S,by[lg].slice()),low=Math.min(...pool.map(x=>bye[x]));
        const out=pool.find(x=>bye[x]===low);pool.splice(pool.indexOf(out),1);
        pool.sort((x,y)=>Object.values(need[y]).reduce((n,v)=>n+Math.max(0,v),0)-Object.values(need[x]).reduce((n,v)=>n+Math.max(0,v),0));
        const pr=[];let s=0;
        while(pool.length){const a=pool.shift();let bi=0,bv=-99;pool.forEach((b,i)=>{const v=need[a][b]+rnd(S)*.8;if(v>bv){bv=v;bi=i}});
          const b=pool.splice(bi,1)[0];s+=need[a][b]>0?need[a][b]:-6+need[a][b]*4;pr.push([a,b])}
        if(s>bs){bs=s;best={out,pr}}
        if(!pr.some(([a,b])=>need[a][b]<1)&&k>20)break;
      }
      for(const[a,b]of best.pr){need[a][b]--;need[b][a]--;g.push([a,b])}
      bye[best.out]++;left.push(best.out);
    }
    g.push(left);rounds.push(g);
  }
  shuffle(S,rounds);
  S.sched=rounds.map(g=>g.map(([a,b])=>{const flip=home[a]>home[b]||(home[a]===home[b]&&rnd(S)<.5);const h=flip?b:a,v=flip?a:b;home[h]++;home[v]--;return[v,h]}));
}

/* ---------- one game ---------- */
const st0=()=>({g:0,pa:0,ab:0,h:0,x:0,hr:0,bb:0,k:0,r:0,rbi:0});
const pt0=()=>({g:0,gs:0,o:0,h:0,hr:0,bb:0,k:0,er:0,w:0,l:0,sv:0});
const ln=(box,p)=>box[p.id]||(box[p.id]=isP(p)?pt0():st0());
function pen(S,s,used,inn,lead){ // who comes in: the best arm late in a close game, the rest by turn
  const rest=s.pen.filter(x=>!used.has(x.p.id)&&(x.p.tired||0)<2);const A=rest.length?rest:s.pen.filter(x=>!used.has(x.p.id));
  if(!A.length)return null;
  if(inn>=9&&lead>0&&lead<=3)return A[0];
  if(inn>=7&&Math.abs(lead)<=2)return A[Math.min(A.length-1,1+Math.floor(rnd(S)*2))]||A[0];
  return A[Math.min(A.length-1,Math.floor(A.length/2+rnd(S)*A.length/2))];
}
/* Talent drifts over the years, but the league as a whole keeps scoring about the same: these scale each kind of hit */
const ENV={bb:.95,hr:.92,x:1.04,s:1.02};
function setEnv(S){
  const n={bb:0,hr:0,x:0,s:0};
  for(const id in S.teams){
    const t=side(S,id),av=f=>t.bat.reduce((a,x)=>a+f(x.r),0)/t.bat.length;
    const arms=t.rot.map(x=>[x.r,.62/t.rot.length]).concat(t.pen.map(x=>[x.r,.38/t.pen.length])),pv=f=>arms.reduce((a,[r,w])=>a+f(r)*w,0);
    n.bb+=av(r=>r.bb)*pv(r=>r.bb);n.hr+=av(r=>r.hr)*pv(r=>1+(r.h-1)*1.3);const h=pv(r=>r.h)*t.glove;n.x+=av(r=>r.xb)*h;n.s+=av(r=>r.s)*h;
  }
  if(!S.env0){S.env0=n;S.env={...ENV};return}
  S.env={};for(const k in ENV)S.env[k]=ENV[k]*S.env0[k]/n[k];
}
/* A manager's calls and what they do to the odds of the at-bat */
const CALL={power:{bb:.85,hr:1.35,x:1.05,s:.85,k:1.25},take:{bb:1.35,hr:.8,x:.95,s:.93,k:1.1},around:{bb:2.2,hr:.6,x:.8,s:.85,k:1}};
/* How often a man steals: his speed in The Show, or a guess from where he plays, less for his age. Third is harder than second */
const stealOdds=(p,base)=>clamp((p.sk?.42+p.sk[5]*.0043:{CF:.76,SS:.75,"2B":.74,LF:.71,RF:.7,"3B":.66,"1B":.54,DH:.52,C:.5}[p.pos[0]]||.66)-Math.max(0,p.age-29)*.01-(base===1?.06:0),.3,.84);
/* Runs a whole game at once: returns score, box and line score */
function game(S,v,h,opt){const g=plays(S,v,h,opt||{});let r;do r=g.next("");while(!r.done);return r.value}
/* The same, keeping every at-bat so the game can be watched later */
function kept(S,v,h,opt){const log=[];let lu=null;const g=game(S,v,h,{...opt,log,start:x=>{lu=x}});g.log=log;g.lu={...lu,edge:edgeOf(S,v,h,lu.arms,opt&&opt.po)};return g}
/* How many runs better the home team is over nine innings */
function edgeOf(S,v,h,arms,po){const a=strength(S,v),b=strength(S,h),w=i=>war(S.players[arms[i]]);const K=M.coach(S),k=t=>K.eff(t,"off")+K.eff(t,"def")+(po?K.eff(t,"big"):0);return r2(((b.bat+b.rp)-(a.bat+a.rp))*9.6/162+(w(1)-w(0))*9.6/32+.15+k(h)-k(v)+K.eff(h,"home"))}
/* The user's next game, or null if there isn't one: {v,h,turn,po} */
function nextGame(S){
  if(S.phase==="season"&&S.day<R.games){const m=S.sched[Math.floor(S.day/3)].find(x=>x.includes(S.team));return m?{v:m[0],h:m[1],turn:S.day}:null}
  if(S.phase!=="playoffs")return null;const s=S.ps.all[S.ps.round].find(x=>(x.hi===S.team||x.lo===S.team)&&Math.max(...x.w)<x.need);if(!s)return null;
  const i=s.g.length,top=hiHome(s,i);return{v:top?s.lo:s.hi,h:top?s.hi:s.lo,turn:i%4,po:true,n:i+1}
}
const hiHome=(s,i)=>s.need===2||!!(s.need===3?[1,1,0,0,1]:[1,1,0,0,0,1,1])[i];
/* A game played forward one at-bat at a time. rec is all it takes to play the same game again: {seed, calls, n}.
   It draws from its own seed, so the league stands still until the result is handed to playDay or playRound */
function liveGame(S,m,rec){
  const G=Object.create(S);G.seed=rec.seed;const L={m,rec,log:[],lu:null,sit:null,over:null,n:-1};
  const it=plays(G,m.v,m.h,{turn:m.turn,po:m.po,live:true,log:L.log,start:x=>{L.lu={...x,edge:edgeOf(S,m.v,m.h,x.arms,m.po)}}});
  L.step=c=>{if(L.over)return;if(L.n>=0&&c)rec.calls[L.n]=c;const r=it.next(c||"");if(r.done){L.over=r.value;L.over.log=L.log;L.over.lu=L.lu;L.sit=null}else{L.sit=r.value;L.n++;rec.n=L.n}};
  L.step("");return L;
}
/* The game itself. With opt.log it writes down every at-bat, and with opt.live it stops before each one so a manager can make a call.
   Going on with "" leaves it to the staff */
function* plays(S,v,h,opt){
  const log=opt.log||null;
  const T=[side(S,v),side(S,h)],turn=opt.turn||0,box={},score=[0,0],line=[[],[]],used=[new Set(),new Set()],spot=[0,0];
  const P=[0,1].map(i=>{const s=T[i].rot[turn%T[i].rot.length];used[i].add(s.p.id);ln(box,s.p).gs=1;ln(box,s.p).g=1;return{s,bf:0,outs:0,er:0,left:Math.round(21+(war(s.p)*.7)+gauss(S)*3.2),st:true,inn:0}});
  const bats=[0,1].map(i=>{const rest=T[i].bench.slice();return T[i].bat.map(x=>{ // regulars sit about one game in fourteen, catchers one in five
      const sit=!opt.po&&rest.length&&rnd(S)<(x.q==="C"?.2:.07);
      if(sit){const j=rest.findIndex(b=>M.atPos(b.p,x.q)<=2);if(j>=0)return{...rest.splice(j,1)[0],q:x.q}}return x})});
  if(opt.start)opt.start({arms:P.map(x=>x.s.p.id),bats:bats.map(L=>L.map(x=>[x.p.id,x.q]))});
  for(const i of[0,1])for(const x of bats[i])ln(box,x.p).g=1;
  let win=null,lose=null,dec=[null,null],save=null;
  const hf=1.012,E=S.env||ENV;
  /* the managers: runs a game for each side, turned into a lift on everything its batters do. A home edge is half offense, half defense */
  const K=M.coach(S),id=[v,h],hm=K.eff(h,"home")/2,big=opt.po?(K.eff(h,"big")-K.eff(v,"big"))/2:0,co=[0,1].map(o=>1+(K.eff(id[o],"off")-K.eff(id[1-o],"def")+(o?1:-1)*(hm+big))/8.1);
  for(let inn=1;inn<=30;inn++){
    let done=false;
    for(const o of[0,1]){
      if(o===1&&inn>=9&&score[1]>score[0]){done=true;break}
      const d=1-o,bases=[null,null,null];let outs=0,runs=0,lead=score[d]-score[o];
      const ids=()=>bases.map(q=>q?q.p.id:0),sit=()=>({t:inn,o,u:outs,q:ids(),sc:score.slice()});
      const sw=(n)=>{n=n||pen(S,T[d],used[d],inn,score[d]-score[o]);if(!n)return;if(log)log.push({k:"pc",...sit(),p:n.p.id,x:P[d].s.p.id});used[d].add(n.p.id);ln(box,n.p).g=1;P[d]={s:n,bf:0,outs:0,left:3+Math.floor(rnd(S)*3),st:false,entry:score[d]-score[o]}};
      if(!P[d].st&&P[d].bf>=P[d].left||P[d].st&&(P[d].bf>=P[d].left||inn>=8&&P[d].bf>19&&rnd(S)<.8))sw();
      if(inn>=9&&lead>0&&lead<=3&&!used[d].has((T[d].pen[0]||{p:{}}).p.id)&&!(P[d].st&&P[d].bf<24&&rnd(S)<.2))sw();
      if(inn>9)bases[1]={p:bats[o][(spot[o]+8)%bats[o].length].p,pit:null};
      while(outs<3){
        if(P[d].st&&P[d].bf>=P[d].left+3||!P[d].st&&P[d].bf>=P[d].left+4)sw();
        const n=bats[o].length,b=bats[o][spot[o]%n];let call="";
        if(opt.live){ // a steal or a new pitcher comes before the at-bat, so ask again after one
          call=(yield{...sit(),b:b.p.id,p:P[d].s.p.id,bf:P[d].bf,st:P[d].st,left:P[d].left,pen:T[d].pen.filter(x=>!used[d].has(x.p.id)).map(x=>x.p.id)})||"";
          if(call.startsWith("pen:")){const a=T[d].pen.find(x=>x.p.id===call.slice(4)&&!used[d].has(x.p.id));if(a)sw(a);continue}
          if(call==="steal"){const f=bases[0]&&!bases[1]?0:bases[1]&&!bases[2]?1:-1;if(f<0)continue;
            const e=sit(),w=bases[f],ok=rnd(S)<stealOdds(w.p,f);bases[f]=null;if(ok)bases[f+1]=w;else{outs++;P[d].outs++;ln(box,P[d].s.p).o++}
            if(log)log.push({k:ok?"sb":"cs",...e,b:w.p.id,p:P[d].s.p.id,f,q2:ids(),u2:outs,sc:score.slice()});continue}
        }
        spot[o]=(spot[o]+1)%n;
        const pit=P[d],pr=pit.s.r,g=T[d].glove,bl=ln(box,b.p),pl=ln(box,pit.s.p),br=b.r,e=(o?hf:1/hf)*co[o];
        /* a starter tires the third time through */
        const tire=pit.st&&pit.bf>18?1.07:1;
        let bb=br.bb*pr.bb*tire*e*E.bb,hr=br.hr*(1+(pr.h-1)*1.3)*tire*e*E.hr,x=br.xb*pr.h*g*tire*e*E.x,s=br.s*pr.h*g*e*E.s;
        let res="",kx=1;const C=CALL[call],was=log&&sit(),home=[];if(C){bb*=C.bb;hr*=C.hr;x*=C.x;s*=C.s;kx=C.k}
        if(call==="walk"){bb=1;hr=x=s=0}
        let u=rnd(S);pit.bf++;bl.pa++;
        const run=(q)=>{if(!q)return;runs++;home.push(q.p.id);score[o]++;ln(box,q.p).r++;bl.rbi++;if(q.pit)ln(box,S.players[q.pit]).er++;
          if(score[o]-score[d]===1){dec[o]=1;win=P[o].s.p;lose=q.pit?S.players[q.pit]:pit.s.p}else if(score[o]===score[d]){win=lose=null}};
        const me={p:b.p,pit:pit.s.p.id};
        if(call==="bunt"&&outs<2&&bases.some(Boolean)){ // lay one down: most move everyone up for an out
          bl.ab++;const z=rnd(S);if(z<.08){res="bh";bl.h++;pl.h++}else{outs++;pl.o++;pit.outs++;res=z<.78?"bu":"bx"}
          if(res!=="bx"){run(bases[2]);bases[2]=bases[1];bases[1]=bases[0];bases[0]=res==="bh"?me:null;if(res==="bu")bl.ab--}}
        else if((u-=bb)<0){res=call==="walk"?"ibb":"bb";bl.bb++;pl.bb++;if(bases[0]){if(bases[1]){if(bases[2])run(bases[2]);bases[2]=bases[1]}bases[1]=bases[0]}bases[0]=me}
        else{
          bl.ab++;
          if((u-=hr)<0){res="hr";bl.h++;bl.hr++;pl.h++;pl.hr++;for(const q of[2,1,0]){run(bases[q]);bases[q]=null}run(me)}
          else if((u-=x)<0){res="x";bl.h++;bl.x++;pl.h++;run(bases[2]);run(bases[1]);bases[2]=null;if(bases[0]){if(rnd(S)<.45)run(bases[0]);else bases[2]=bases[0]}bases[1]=me;bases[0]=null}
          else if((u-=s)<0){res="s";bl.h++;pl.h++;run(bases[2]);bases[2]=null;if(bases[1]){if(rnd(S)<.6)run(bases[1]);else bases[2]=bases[1];bases[1]=null}if(bases[0]){if(!bases[2]&&rnd(S)<.28)bases[2]=bases[0];else bases[1]=bases[0]}bases[0]=me}
          else{ // an out
            outs++;pl.o++;pit.outs++;res="out";
            const kk=clamp(br.k*pr.k*kx,.05,.5)/(1-bb-hr-x-s);
            if(rnd(S)<kk){res="k";bl.k++;pl.k++}
            else if(outs<3){
              if(bases[0]&&rnd(S)<.13){res="dp";outs++;pl.o++;pit.outs++;bases[0]=null;if(bases[1]&&!bases[2]){bases[2]=bases[1];bases[1]=null}}
              else{if(bases[2]&&rnd(S)<.36){run(bases[2]);bases[2]=null}if(bases[1]&&!bases[2]&&rnd(S)<.3){bases[2]=bases[1];bases[1]=null}}
            }
          }
        }
        if(log)log.push({k:"pa",...was,b:b.p.id,p:pit.s.p.id,r:res,rs:home,q2:ids(),u2:outs,sc:score.slice(),...(call?{c:call}:{})});
        if(o===1&&inn>=9&&score[1]>score[0])break;
      }
      line[o].push(runs);
      if(o===1&&inn>=9&&score[1]>score[0]){done=true;break}
    }
    if(done||inn>=9&&score[0]!==score[1])break;
  }
  if(score[0]===score[1]){score[1]++;line[1][line[1].length-1]++;win=P[1].s.p;lose=P[0].s.p} // 30 innings is enough
  const W=score[0]>score[1]?0:1,last=P[W].s.p,open=[0,1].map(i=>T[i].rot[turn%T[i].rot.length].p);
  if(!win)win=last;if(!lose)lose=P[1-W].s.p;
  if(win===open[W]&&box[win.id].o<15){const l=[...used[W]].slice(1).map(x=>S.players[x]);if(l.length)win=l.sort((a,b)=>box[b.id].o-box[a.id].o)[0]}
  box[win.id].w=1;if(box[lose.id])box[lose.id].l=1;
  if(last!==win&&!P[W].st&&score[W]-score[1-W]<=3)box[last.id].sv=1;
  for(const i of[0,1]){for(const x of T[i].pen){const p=x.p;p.tired=used[i].has(p.id)?(p.tired||0)+1:0}}
  return{v,h,score,box,line,W:W?h:v,win:win.id,lose:lose.id,sv:box[last.id].sv?last.id:null};
}
function addBox(S,box,key){for(const id in box){const p=S.players[id];if(!p)continue;const a=p[key]||(p[key]=isP(p)?pt0():st0()),b=box[id];for(const k in b)a[k]=(a[k]||0)+b[k]}}

/* ---------- the season ---------- */
function startSeason(S){
  for(const id in S.teams){const T=S.teams[id];T.w=T.l=T.rs=T.ra=0;T.div=[0,0];T.strk=0;if(id!==S.team)cpuRoster(S,id);T.lineup=null}
  for(const p of Object.values(S.players)){delete p.st;delete p.po;p.inj=0;p.tired=0;delete p.ext}
  schedule(S);setEnv(S);S.phase="season";S.day=0;S.deadline=104;S.draftDay=93;S.drafted=false;S.res=[];S.offers={};S.ps=null;S.awards=null;S.wk=null;
  S.goal=M.ownerGoal(S);log(S,`Opening day ${S.year}.`);
}
const mustFix=(S)=>{ // what stops the user's season from going on
  const A=roster(S,S.team),n=A.length,h=A.filter(p=>!isP(p)&&M.healthy(S,p)),sp=A.filter(p=>isP(p)&&M.healthy(S,p));
  if(n>R.control)return`You have ${n} players and the limit is ${R.control}.`;
  if(h.length<11)return`You need at least 11 healthy hitters. You have ${h.length}.`;
  if(!h.some(p=>p.pos.includes("C")))return"You need a healthy catcher.";
  if(sp.length<11)return`You need at least 11 healthy pitchers. You have ${sp.length}.`;
  return null;
};
/* The stretch being played, for the summary after it. Your own last seven games are kept whole; every score is kept, and the box scores
   of other teams' games last until the page is closed */
const BOXES={};
function newWeek(S){const t=S.teams[S.team],L=standings(S,S.meta[S.team].lg,S.meta[S.team].div);S.wk={y:S.year,from:S.day,to:S.day,w:t.w,l:t.l,pl:L.findIndex(x=>x.id===S.team)+1,games:[],all:[]};for(const k in BOXES)delete BOXES[k]}
function playDay(S,mine){ // mine is the user's game, when it was watched
  const ser=S.sched[Math.floor(S.day/3)],out=[];
  for(const[v,h]of ser){
    const a=S.teams[v],b=S.teams[h],g=mine&&mine.v===v&&mine.h===h?mine:(v===S.team||h===S.team?kept:game)(S,v,h,{turn:S.day});
    addBox(S,g.box,"st");const w=S.teams[g.W],l=g.W===v?b:a;w.w++;l.l++;
    if(S.meta[v].lg===S.meta[h].lg&&S.meta[v].div===S.meta[h].div){w.div[0]++;l.div[1]++}
    w.strk=w.strk>0?w.strk+1:1;l.strk=l.strk<0?l.strk-1:-1;
    a.rs+=g.score[0];a.ra+=g.score[1];b.rs+=g.score[1];b.ra+=g.score[0];
    if(v===S.team||h===S.team){S.res.push([S.day,v,h,g.score[0],g.score[1]]);S.lastGame={day:S.day,v,h,score:g.score,line:g.line,box:g.box,win:g.win,lose:g.lose,sv:g.sv,log:g.log,lu:g.lu};if(S.wk){S.wk.games.push(S.lastGame);if(S.wk.games.length>7)S.wk.games.shift()}}
    else if(S.wk){const sd={};for(const id in g.box)sd[id]=S.players[id].t===h?1:0;BOXES[S.day+v]={day:S.day,v,h,score:g.score,line:g.line,box:g.box,side:sd,win:g.win,lose:g.lose,sv:g.sv}}
    if(S.wk)S.wk.all.push([S.day,v,h,g.score[0],g.score[1]]);
  }
  S.day++;if(S.wk){S.wk.to=S.day;if(S.wk.all.length>105)S.wk.all.splice(0,S.wk.all.length-105);if(S.wk.games.length===7)for(const k in BOXES)if(BOXES[k].day<S.day-7)delete BOXES[k]}
  injuries(S);
  if(S.day%7===0)for(const id in S.teams)if(id!==S.team)inSeasonFix(S,id);
  if(S.day===60||S.day===S.deadline-2)setModes(S);
  if(S.day>=70&&S.day<S.deadline&&rnd(S)<(S.day>90?.75:.18))cpuTrade(S);
  if(S.day===S.deadline)log(S,"The trade deadline has passed.");
}
const PARTS={H:["hamstring","wrist","oblique","knee","ankle","back","hand"],P:["elbow","shoulder","forearm","back","oblique","lat"]};
function injuries(S){
  const K=M.coach(S);
  for(const p of Object.values(S.players)){
    if(!p.t||!p.mlb)continue;
    if(p.inj&&p.inj<=S.day){p.inj=0;S.teams[p.t].lineup=null;if(p.t===S.team)log(S,`${p.n} is back from the injured list.`,p.t);continue}
    if(p.inj)continue;
    const ps=isP(p),c=(ps?.00135:.00095)*(1+Math.max(0,p.age-31)*.07)*(1-K.eff(p.t,"health"));
    if(rnd(S)<c){
      const u=rnd(S);let d=u<.5?10+Math.floor(rnd(S)*12):u<.85?25+Math.floor(rnd(S)*35):60+Math.floor(rnd(S)*90);
      if(ps&&rnd(S)<.09)d=200;
      p.inj=S.day+d;p.part=pick(S,PARTS[ps?"P":"H"]);S.teams[p.t].lineup=null;
      if(p.t===S.team||war(p)>3)log(S,`${p.n} (${nm(S,p.t)}) is out with a${/^[aeiou]/.test(p.part)?"n":""} ${p.part} injury, ${d>=162-S.day?"for the season":"about "+Math.round(d/7*10/10)+" weeks"}.`,p.t);
    }
  }
}
function inSeasonFix(S,id){ // computer teams fill holes from the farm or the open market
  const A=roster(S,id),ok=A.filter(p=>M.healthy(S,p)),h=ok.filter(p=>!isP(p)),q=ok.filter(isP);
  const fill=(ps,pos)=>{
    const f=farm(S,id).filter(p=>isP(p)===ps&&(!pos||p.pos.includes(pos))).sort((a,b)=>b.ovr-a.ovr)[0];
    if(roster(S,id).length>=R.control){const w=roster(S,id).filter(p=>p.ovr<62&&p.svc<5&&!p.c.some(c=>!c.k&&c.s>2)).sort((a,b)=>a.ovr-b.ovr)[0];if(w)M.sendDown(S,w);if(roster(S,id).length>=R.control)return}
    const m=Object.values(S.players).filter(p=>!p.t&&!p.ret&&isP(p)===ps&&(!pos||p.pos.includes(pos))).sort((a,b)=>b.ovr-a.ovr)[0];
    if(m&&(!f||m.ovr>f.ovr+2)){M.sign(S,m,id,1,minSal(S,S.year));S.teams[id].lineup=null}
    else if(f)quiet(S,()=>M.callUp(S,f));
  };
  if(!h.some(p=>p.pos[0]==="C"||p.pos.includes("C")))fill(false,"C");
  if(!h.some(p=>p.pos.includes("SS")))fill(false,"SS");
  if(!h.some(p=>p.pos.includes("CF")))fill(false,"CF");
  for(let i=h.length;i<13;i++)fill(false);
  for(let i=q.length;i<13;i++)fill(true);
  const best=farm(S,id).filter(p=>p.ovr>=65).sort((a,b)=>b.ovr-a.ovr)[0];
  if(best&&roster(S,id).length<R.control)M.callUp(S,best);
  S.teams[id].lineup=null;
}
function quiet(S,f){const n=S.news;S.news=[];f();S.news=n}
const pct=t=>t.w+t.l?t.w/(t.w+t.l):.5;
function standings(S,lg,div){return Object.values(S.teams).filter(t=>S.meta[t.id].lg===lg&&(!div||S.meta[t.id].div===div)).sort((a,b)=>pct(b)-pct(a)||(b.rs-b.ra)-(a.rs-a.ra))}
function seeds(S,lg){
  const w=["East","Central","West"].map(d=>standings(S,lg,d)[0]).sort((a,b)=>pct(b)-pct(a)||(b.rs-b.ra)-(a.rs-a.ra));
  return w.concat(standings(S,lg).filter(t=>!w.includes(t)).slice(0,3)).map(t=>t.id);
}
function setModes(S){for(const lg of["AL","NL"]){const s=standings(S,lg),cut=pct(s[5])*(S.day||1);s.forEach(t=>{const gb=(cut-t.w);t.mode=gb<=3?"buy":gb>=8?"sell":"hold"})}}

/* ---------- playoffs ---------- */
function startPlayoffs(S){
  S.phase="playoffs";const a=seeds(S,"AL"),n=seeds(S,"NL");
  S.ps={round:0,seeds:{AL:a,NL:n},rounds:[["AL",a],["NL",n]].flatMap(([lg,s])=>[mk(lg,s[2],s[5],2),mk(lg,s[3],s[4],2)])};
  S.ps.all=[S.ps.rounds];
  log(S,`The playoffs are set. ${a.concat(n).includes(S.team)?"You're in.":"You missed out."}`);
  function mk(lg,hi,lo,need){return{lg,hi,lo,w:[0,0],need,g:[]}}
}
const RN=["Wild Card Series","Division Series","League Championship Series","World Series"];
function playRound(S,one,mine){ // plays the round, or one day of it
  const ps=S.ps,L=ps.all[ps.round];S.day=R.games;
  for(const s of L){
    while(Math.max(...s.w)<s.need){
      const i=s.g.length,top=hiHome(s,i),h=top?s.hi:s.lo,v=top?s.lo:s.hi;
      const g=mine&&mine.v===v&&mine.h===h?mine:(v===S.team||h===S.team?kept:game)(S,v,h,{turn:i%4,po:true});addBox(S,g.box,"po");s.w[g.W===s.hi?0:1]++;s.g.push([v,h,g.score[0],g.score[1]]);
      if(v===S.team||h===S.team)S.lastGame={day:null,po:RN[ps.round],v,h,score:g.score,line:g.line,box:g.box,win:g.win,lose:g.lose,sv:g.sv,log:g.log,lu:g.lu};
      if(one)break;
    }
  }
  if(L.some(s=>Math.max(...s.w)<s.need))return;
  const won=s=>s.w[0]===s.need?s.hi:s.lo,mk=(lg,a,b,need)=>({lg,hi:a,lo:b,w:[0,0],need,g:[]});
  for(const s of L){const w=won(s),l=w===s.hi?s.lo:s.hi;if(ps.round===3||w===S.team||l===S.team)log(S,`${nm(S,w)} beat the ${nm(S,l)} in the ${ps.round<3?s.lg+" ":""}${RN[ps.round]}, ${Math.max(...s.w)}–${Math.min(...s.w)}.`,w)}
  ps.round++;
  if(ps.round===1)ps.all.push(["AL","NL"].flatMap(lg=>{const s=ps.seeds[lg],[x,y]=L.filter(z=>z.lg===lg).map(won);return[mk(lg,s[0],y,3),mk(lg,s[1],x,3)]}));
  else if(ps.round===2)ps.all.push(["AL","NL"].map(lg=>{const s=ps.seeds[lg],[x,y]=L.filter(z=>z.lg===lg).map(won).sort((a,b)=>s.indexOf(a)-s.indexOf(b));return mk(lg,x,y,4)}));
  else if(ps.round===3){const[x,y]=L.map(won),q=pct(S.teams[x])>=pct(S.teams[y]);ps.all.push([mk("",q?x:y,q?y:x,4)])}
  else{ps.champ=won(L[0]);endSeason(S)}
}

/* ---------- season stats ---------- */
function line(p,s){ // the numbers people read, from the counts
  s=s||p.st;if(!s)return null;
  if(isP(p)){const ip=s.o/3;return{ip:Math.floor(ip)+(s.o%3)/10,era:ip?s.er*9/ip:0,whip:ip?(s.h+s.bb)/ip:0,k9:ip?s.k*9/ip:0,war:ip?((LG.eraS||LG.era)*1.08*(s.gs>s.g/2?1.13:.99)-s.er*9/ip*1.0)*ip/9/9.6*(1):0}}
  const avg=s.ab?s.h/s.ab:0,obp=s.pa?(s.h+s.bb)/s.pa:0,tb=s.h+s.x*1.1+s.hr*3,slg=s.ab?tb/s.ab:0;
  const q=M.POSRUN[p.pos[0]]||0;
  return{avg,obp,slg,ops:obp+slg,war:s.pa?((((obp-(LG.obpS||LG.obp))*1.75+(slg-(LG.slgS||LG.slg))*.85)/1.95+19/600)*s.pa+(p.def+q)*s.pa/650)/9.6:0};
}
function leagueLine(S){let e=0,o=0,h=0,bb=0,pa=0,ab=0,tb=0;for(const p of Object.values(S.players)){const s=p.st;if(!s)continue;if(isP(p)){e+=s.er;o+=s.o}else{h+=s.h;bb+=s.bb;pa+=s.pa;ab+=s.ab;tb+=s.h+s.x*1.1+s.hr*3}}
  if(o){LG.eraS=e*27/o;LG.obpS=(h+bb)/pa;LG.slgS=tb/ab}else{delete LG.eraS;delete LG.obpS;delete LG.slgS}return LG}
function awards(S){
  leagueLine(S);const o={};
  for(const lg of["AL","NL"]){const A=Object.values(S.players).filter(p=>p.st&&p.t&&S.meta[p.t].lg===lg),best=(f,v)=>{const x=A.filter(f).sort((a,b)=>v(b)-v(a))[0];return x?{id:x.id,n:x.n,t:x.t}:null},w=p=>line(p).war;
    o[lg]={mvp:best(p=>!isP(p),p=>w(p)+(pct(S.teams[p.t])-.5)*3),cy:best(isP,w),roy:best(p=>p.svc<.76&&(isP(p)?p.st.o>150:p.st.pa>200),w)}}
  return o;
}
/* the hitters closest to a league's MVP, best first */
function mvpRace(S,lg){return Object.values(S.players).filter(p=>p.st&&p.t&&S.meta[p.t].lg===lg&&!isP(p)).map(p=>[p,line(p).war+(pct(S.teams[p.t])-.5)*3]).sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0])}
M.mvpRace=mvpRace;
function endSeason(S){
  M.coach(S).turn();
  S.awards=awards(S);
  for(const p of Object.values(S.players))if(p.st){const l=line(p);(p.log=p.log||[]).push({y:S.year,t:p.t,s:p.st,war:r1(l.war),ovr:p.ovr})}
  const T=S.teams[S.team],ps=S.ps,inPo=ps.seeds[S.meta[S.team].lg].includes(S.team),lcs=ps.all[2]&&ps.all[2].some(s=>s.hi===S.team||s.lo===S.team);
  const g=S.goal.k,ok=g==="lcs"?lcs:g==="po"?inPo:g==="w81"?T.w>=82:T.w>=70;
  T.trust=clamp(T.trust+(ok?12:-14)+(ps.champ===S.team?20:0)+(inPo?4:0),0,100);
  S.goalMet=ok;
  S.hist.push({y:S.year,team:S.team,w:T.w,l:T.l,champ:ps.champ,goal:S.goal.x,ok,trust:T.trust,awards:S.awards,pay:payroll(S,S.team),tax:M.taxBill(S,S.team),
    st:Object.values(S.teams).map(t=>[t.id,t.w,t.l,t.rs,t.ra])});
  log(S,`The ${nm(S,ps.champ)} won the ${S.year} World Series.`,ps.champ);
  S.phase="end";
}

/* ---------- the draft, in July ---------- */
function openDraft(S){
  const D=S.dr={k:0,picks:[],pool:S.draft.map((o,i)=>{
    const top=84-i*.17+gauss(S)*5.5,age=o.hs?18.4+rnd(S)*.8:21+rnd(S)*1.2;
    return{i,n:o.n,pos:o.pos,sch:o.sch,rank:o.rank,age:r1(age),pot:clamp(Math.round(top),52,96),now:clamp(Math.round((o.hs?39:47)-i*.05+gauss(S)*3),30,60)}})};
  for(let i=D.pool.length;i<R.draftRounds*30+30;i++){const hs=rnd(S)<.35;
    D.pool.push({i,n:M.madeUpName(S),pos:pick(S,["SP","SP","SP","RP","C","SS","2B","3B","1B","OF","OF"]),sch:hs?"High school":"College",rank:i+1,age:r1(hs?18.7:21.6),pot:clamp(Math.round(67-(i-100)*.05+gauss(S)*6),48,90),now:clamp(Math.round((hs?36:43)+gauss(S)*3),28,56)})}
  /* the first six picks come from a lottery among the teams that missed the playoffs; the rest go by last season's record */
  const ord=S.order.slice(),lot=ord.slice(0,18),W=[16.5,16.5,16.5,13.25,10,7.5,5.5,3.9,2.7,1.8,1.4,1.1,.9,.76,.62,.48,.36,.23],first=[];
  while(first.length<6){let s=0;lot.forEach((t,i)=>{if(!first.includes(t))s+=W[i]});let u=rnd(S)*s;for(let i=0;i<18;i++){if(first.includes(lot[i]))continue;u-=W[i];if(u<=0){first.push(lot[i]);break}}}
  const r1o=first.concat(ord.filter(t=>!first.includes(t)));
  /* a payroll $40M over the tax line drops a team's first pick ten spots */
  const drop=r1o.filter(t=>!M.capOn(S,S.year)&&payroll(S,t)>M.lineOf(S.year)[2]&&!first.includes(t));
  for(const t of drop.reverse()){const i=r1o.indexOf(t);r1o.splice(i,1);r1o.splice(Math.min(r1o.length,i+10),0,t)}
  D.order=r1o.concat(...Array.from({length:R.draftRounds-1},()=>ord));
}
function draftPick(S,i){
  const D=S.dr,id=D.order[D.k],o=D.pool.find(x=>x.i===i);D.pool.splice(D.pool.indexOf(o),1);
  const p=M.addProspect(S,{n:o.n,pos:o.pos,age:o.age,now:o.now,pot:o.pot,t:id,sch:o.sch});p.dr=[S.year,D.k+1];S.names[o.n]=1;
  D.picks.push([D.k,id,p.id]);if(id===S.team||D.k===0)log(S,`${nm(S,id)} drafted ${o.n} (${o.pos}, ${o.sch}) with pick ${D.k+1}.`,id);D.k++;
  if(D.k>=D.order.length){S.drafted=true;D.pool=[]}
}
function cpuPick(S){const D=S.dr;let b=null,bs=-1e9;for(const o of D.pool.slice(0,40)){const s=-o.rank+(o.pot-70)*.35+gauss(S)*(4+D.k*.08);if(s>bs){bs=s;b=o}}draftPick(S,b.i)}

/* ---------- computer teams' trades ---------- */
function cpuTrade(S){
  const ids=shuffle(S,Object.keys(S.teams).filter(x=>x!==S.team)),buy=ids.find(x=>S.teams[x].mode==="buy"),sell=ids.find(x=>S.teams[x].mode==="sell");if(!buy||!sell)return;
  const goods=roster(S,sell).filter(p=>M.control(S,p)<=2&&war(p)>1.3&&M.healthy(S,p)&&value(S,p)>1).sort((a,b)=>b.ovr-a.ovr);
  for(const p of goods.slice(0,5)){
    const q=roster(S,buy).filter(x=>isP(p)?x.pos[0]===p.pos[0]:x.pos.includes(p.pos[0])).sort((a,b)=>b.ovr-a.ovr)[p.pos[0]==="SP"?3:0];if(q&&q.ovr>=p.ovr-3)continue;
    const F=farm(S,buy).sort((a,b)=>value(S,b)-value(S,a));
    for(const f of F){const out=[f];let v=M.tradeView(S,sell,out,[p]);if(!v.ok){const g=F.find(x=>x!==f&&value(S,x)<=value(S,f));if(g){out.push(g);v=M.tradeView(S,sell,out,[p])}}
      if(v.ok&&v.get<v.give*1.7+4&&!M.tradeCheck(S,buy,sell,out,[p])){M.doTrade(S,buy,sell,out,[p]);return}}
  }
}
/* What another team would offer for one of your players: its cheapest package you'd call fair */
function shopPlayer(S,p){
  const out=[];
  for(const id in S.teams){if(id===S.team)continue;
    const c=farm(S,id).concat(roster(S,id).filter(q=>value(S,q)>0&&war(q)<4)).sort((a,b)=>value(S,b)-value(S,a));
    let best=null;
    for(let i=0;i<Math.min(c.length,26);i++)for(let j=i;j<Math.min(c.length,26);j++){
      const inn=i===j?[c[i]]:[c[i],c[j]],v=M.tradeView(S,id,[p],inn);if(!v.ok)continue;
      const w=inn.reduce((n,x)=>n+value(S,x),0);if(best&&w<=best.w)continue;if(M.tradeCheck(S,S.team,id,[p],inn))continue;best={id,inn:inn.map(x=>x.id),w};
    }
    if(best&&best.w>.5)out.push(best);
  }
  return out.sort((a,b)=>b.w-a.w).slice(0,4);
}

/* ---------- turn of the year ---------- */
function develop(S,p){
  const a=p.age;let d;
  if(!p.mlb||a<27){const gap=Math.max(0,p.pot-p.ovr),yrs=Math.max(1,27-a);d=gap/yrs*(1.15+gauss(S)*.65)+gauss(S)*1.1;p.pot=clamp(Math.round(p.pot+gauss(S)*2.2-(a>23?1.1:.3)-(isP(p)?0:.3)),Math.round(p.ovr),98)}
  else d=-M.ageDrop(p,a)-(!isP(p)&&p.ovr>=78?.15:0)+gauss(S)*2.1;
  if(p.inj&&p.inj>R.games)d-=1.2;
  if(p.t&&(a<27||a>=31))d+=M.coach(S).eff(p.t,a<27?"young":"vet");
  /* starters who stall move to the bullpen, where the same arm plays up */
  if(p.pos[0]==="SP"&&a>=23.5&&p.ovr<67&&p.pot<74&&rnd(S)<.45){const b=p.b;p.pos=["RP"];p.ovr+=2;p.ovr0+=2;p.pot+=1;p.b=[0,62,r2(b[2]*1.1),b[3],r2(b[4]*.94),b[5]]}
  const o=p.ovr;p.ovr=clamp(Math.round(p.ovr+clamp(d,-8,10)),30,99);if(p.ovr>p.pot)p.pot=p.ovr;p.chg=p.ovr-o;
}
function nextYear(S){
  /* tax bills, owners, draft order */
  for(const id in S.teams){const T=S.teams[id],over=!M.capOn(S,S.year)&&payroll(S,id)>M.lineOf(S.year)[0];T.taxRun=over?T.taxRun+1:0;T.last=pct(T);
    const po=S.ps.seeds[S.meta[id].lg].includes(id),base={3:235,2:178,1:140}[S.meta[id].tier]*Math.pow(1.03,S.year+1-2027);
    let b=T.budget*1.02+(po?5:T.last<.45?-6:0)+(S.ps.champ===id?6:0);b=b*.88+base*.12;if(id===S.team)b+=(T.trust-55)*.12;T.budget=Math.round(b);delete T.dead[S.year];T.mode=null}
  const inPo=S.ps.seeds.AL.concat(S.ps.seeds.NL);
  S.order=Object.keys(S.teams).sort((a,b)=>(inPo.includes(a)-inPo.includes(b))||S.teams[a].last-S.teams[b].last);
  if(!S.drafted){if(!S.dr||S.dr.k===0&&!S.dr.picks.length)openDraft(S);while(!S.drafted)cpuPick(S)}
  S.year++;S.phase="off";S.week=0;S.day=0;S.dr=null;S.draft=classFor(S);S.offers={};S.ps0=S.ps;S.ps=null;S.sched=null;S.res=[];
  const left=[];
  for(const p of Object.values(S.players)){
    if(p.mlb&&p.t)p.svc=r2(p.svc+1);p.age=r1(p.age+1);develop(S,p);p.st0=p.st;delete p.st;delete p.po;p.inj=p.inj&&p.inj>R.games+40?p.inj-R.games-20:0;if(p.inj<20)p.inj=0;
    if(!p.t){if(p.age>38||p.ovr<58||p.age>34&&p.ovr<63&&rnd(S)<.6)delete S.players[p.id];else p.ask=null;continue}
    if(!p.mlb){if(p.age>27.5&&p.ovr<60||p.age>26&&p.pot<58)delete S.players[p.id];continue}
    p.c=p.c.filter(c=>c.y>=S.year);
    if((p.age>37&&p.ovr<67||p.age>40&&rnd(S)<.5)&&!p.c.some(c=>!c.o&&c.s>5)){log(S,`${p.n} retired.`,p.t);delete S.players[p.id];continue}
    const c=p.c[0];
    if(c&&c.y===S.year&&c.o){ // options: his own choice, or the club's
      const w=market(p,S.year);
      if(c.o==="P"){const rest=p.c.filter(x=>x.o==="P"),avg=rest.reduce((n,x)=>n+x.s,0)/rest.length;if(w>avg*1.12){p.c=[];left.push([p,"opted out"])}else rest.forEach(x=>delete x.o)}
      else if(p.t===S.team){p.opt=true}
      else if(w>=c.s*.85)delete c.o;else{p.c=[];if(p.svc>=R.faYears)left.push([p,"had an option declined"])}
    }
    if(p.c.some(c=>c.y===S.year))continue;
    if(p.svc>=R.faYears||left.some(x=>x[0]===p)){if(!left.some(x=>x[0]===p))left.push([p,""]);continue}
    settle(S,p);
  }
  S.left=left.map(([p,why])=>({id:p.id,t:p.t,why}));
  for(const[p]of left){p.from=p.t;p.t=null;p.c=[];delete p.tax;p.ask=null;S.teams[p.from].lineup=null}
  /* young players signed abroad keep the farm systems full */
  for(const id in S.teams)for(let i=0;i<3;i++)M.addProspect(S,{n:M.madeUpName(S),pos:pick(S,["SP","SP","SS","SS","OF","OF","C","3B"]),t:id,age:17+rnd(S)*1.5,now:clamp(Math.round(34+gauss(S)*3),28,45),pot:clamp(Math.round(62+gauss(S)*9),45,93),sch:"International signing"});
  for(const id in S.teams)if(id!==S.team){cpuTender(S,id);trimFarm(S,id)}
  trimFarm(S,S.team,60);
  for(const id in S.teams)S.teams[id].lineup=null;
  S.goal=null;log(S,`The ${S.year} offseason is open. ${left.length} players reached free agency.`);
}
function settle(S,p){const sv=p.svc;const last=p.log&&p.log.length?p.log[p.log.length-1]:null;p.c=[sv<R.arbYears?{y:S.year,s:minSal(S,S.year),k:"m"}:{y:S.year,s:r2(M.arbPay(p,sv,S.year)),k:"a"}]}
function trimFarm(S,id,n){const F=farm(S,id).sort((a,b)=>value(S,b)-value(S,a));for(const p of F.slice(n||34))delete S.players[p.id]}
function cpuTender(S,id){
  for(const p of roster(S,id)){const c=p.c[0];if(c&&c.k==="a"&&c.s>market(p,S.year)*1.02+.3||c&&c.k&&p.ovr<59)quiet(S,()=>M.release(S,p))}
  for(const p of farm(S,id))if(p.ovr>=63)quiet(S,()=>M.callUp(S,p));
}
function classFor(S){ // drafts after the first use made-up prospects
  return Array.from({length:100},(_,i)=>{const hs=rnd(S)<.4;return{n:M.madeUpName(S),pos:pick(S,["SP","SP","SP","SP","SP","SP","RP","C","SS","SS","2B","3B","1B","OF","OF","OF"]),sch:hs?"High school":"College",hs,rank:i+1}});
}

/* ---------- free agency, week by week ---------- */
const pool=S=>Object.values(S.players).filter(p=>!p.t);
function minAsk(S,p){const a=M.askOf(S,p),w=S.week;const f=1-Math.max(0,w-1)*.045-(war(p)<1.5?w*.03:0);return{yrs:Math.max(1,a.yrs-(w>=5&&a.yrs>2?1:0)),aav:r1(Math.max(minSal(S,S.year),a.aav*Math.max(.5,f)))}}
const worth=(o)=>o.aav*(1+.22*(o.yrs-1))+o.aav*.0;
function need(S,id,p,A){
  A=A||roster(S,id);const same=A.filter(q=>isP(p)?q.pos[0]===p.pos[0]:q.pos.slice(0,2).includes(p.pos[0])||p.pos[0]==="DH"&&!isP(q)&&q.pos.includes("DH")).map(q=>q.ovr).sort((a,b)=>b-a);
  const slot=p.pos[0]==="SP"?4:p.pos[0]==="RP"?5:0,cur=same[slot]||54;return p.ovr-cur;
}
function faWeek(S){ // one week: computer teams bid, players choose, yours included
  S.week++;const P=pool(S).filter(p=>p.ovr>=58).sort((a,b)=>b.ovr-a.ovr),mine=[];
  const ids=Object.keys(S.teams).filter(x=>x!==S.team),rooms={},men={};for(const id in S.teams)men[id]=[];
  for(const p of Object.values(S.players))if(p.t&&p.mlb)men[p.t].push(p);
  const K=M.coach(S);for(const id of ids)rooms[id]=room(S,id);
  for(const p of P){
    const ask=minAsk(S,p),bids=[],my=S.offers[p.id],star=war(p)>2.5;
    for(const id of ids){
      const prev=Math.max(0,rooms[id]);if(ask.aav>prev+.1||men[id].length>=R.control-1)continue;
      const g=need(S,id,p,men[id]);if(g<2)continue;
      if(rnd(S)>clamp(.05+g*.022+S.week*.035,.03,.6))continue;
      const over=clamp(1+gauss(S)*.07+(g>10?.04:0),.88,1.2);bids.push({id,yrs:ask.yrs,aav:r1(Math.min(prev,Math.max(ask.aav*over,minSal(S,S.year))))});
    }
    if(my&&!M.canAdd(S,S.team,my.aav))bids.push({id:S.team,yrs:my.yrs,aav:my.aav,me:true});
    if(!bids.length)continue;
    const score=b=>worth(b)*(1+(pct2(S,b.id)-.5)*.18)*(p.from===b.id?1.03:1)*(1+K.eff(b.id,p.from===b.id?"keep":"draw"));
    bids.sort((a,b)=>score(b)-score(a));const top=bids[0],bar=worth(ask)*.955;
    if(my)mine.push({id:p.id,n:p.n,rival:bids.find(b=>!b.me)||null,won:false,low:worth(my)<bar});
    if(worth(top)<bar)continue;
    if(S.week<3&&star&&!top.me&&rnd(S)<.45)continue;                 // the big names wait a little
    M.sign(S,p,top.id,top.yrs,top.aav);men[top.id].push(p);S.teams[top.id].lineup=null;rooms[top.id]=room(S,top.id);
    if(top.me){mine[mine.length-1].won=true}delete S.offers[p.id];
    if(top.me||war(p)>1)log(S,`${p.n} signed with the ${nm(S,top.id)}: ${top.yrs} year${top.yrs>1?"s":""}, $${r1(top.yrs*top.aav)}M.`,top.id);
  }
  if(S.week>=2&&S.week<=7&&rnd(S)<.5){for(const lgid of ids)S.teams[lgid].mode=strength(S,lgid).all>32?"buy":strength(S,lgid).all<24?"sell":"hold";cpuTrade(S)}
  S.report=mine;return mine;
}
const pct2=(S,id)=>S.teams[id].last||.5;
function cpuRoster(S,id){ // ready for opening day
  quiet(S,()=>{
    inSeasonFix(S,id);
    let A=roster(S,id).sort((a,b)=>a.ovr-b.ovr);
    for(const p of A){if(roster(S,id).length<=R.control-4)break;if(p.c.some(c=>!c.k&&c.s>2)||p.ovr>63)continue;if(p.svc<5&&p.age<28){M.sendDown(S,p)}else M.release(S,p)}
    if(M.capOn(S,S.year))fitCap(S,id);
  });
}
function fitCap(S,id){ // hard cap: a computer team over it gives its worst contracts to teams with room, then to the open market
  for(let i=0;i<12&&payroll(S,id)>M.capAt(S.year);i++){
    const p=roster(S,id).filter(p=>M.taxHit(p,S.year)>3).sort((a,b)=>value(S,a)-value(S,b))[0];if(!p)break;
    const to=Object.keys(S.teams).filter(t=>t!==id&&t!==S.team&&M.capAt(S.year)-payroll(S,t)>M.taxHit(p,S.year)+2&&roster(S,t).length<R.control).sort((a,b)=>payroll(S,a)-payroll(S,b))[0];
    if(!to)break;p.t=to;S.teams[id].lineup=S.teams[to].lineup=null;
  }
}
Object.assign(M,{newWeek,BOXES,schedule,game,nextGame,liveGame,stealOdds,startSeason,mustFix,playDay,standings,seeds,setModes,startPlayoffs,playRound,RN,line,leagueLine,awards,openDraft,draftPick,cpuPick,cpuTrade,shopPlayer,nextYear,develop,settle,pool,minAsk,worth,faWeek,cpuRoster,inSeasonFix,pct});
if(typeof module!=="undefined")module.exports=M;
})(typeof globalThis!=="undefined"?globalThis:this);
