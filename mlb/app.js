/* My GM: MLB. The screens. Every change goes through act(), which saves and redraws. */
(function(){
"use strict";
/* the front page (front.js) is what opens first. This file only draws at #gm. */
const M=MLB,D=MLB_DATA,KEY="mlb-gm-save",$=(s,e)=>(e||document).querySelector(s);
let S=null,ui={tab:"",look:null,keep:{side:"H",sort:"price"},recap:"me",sort:{},trade:{with:null,out:[],in:[]},fa:{pos:"All",q:""},lg:"standings",farm:"mine",roster:"lineup",dside:"H",at:"",start:{team:null,rules:"tax"},busy:false};
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const $m=x=>(x<0?"−$":"$")+Math.abs(x).toFixed(Math.abs(x)>=100?0:1)+"M",f3=x=>x.toFixed(3).replace(/^0/,""),ip=o=>Math.floor(o/3)+"."+o%3;
const PL=id=>S.players[id],me=()=>S.team,T=id=>S.meta[id];
const full=id=>((S?T(id):D.teams[id]).city+" "+(S?T(id):D.teams[id]).name).trim();
const ESPN={CWS:"chw",ATH:"oak"};
const logo=(id,s)=>`<span class="logo ${s||""}" aria-hidden="true"><img src="https://a.espncdn.com/i/teamlogos/mlb/500/${ESPN[id]||id.toLowerCase()}.png" alt="" loading="lazy" onerror="this.replaceWith('${id}')"></span>`;
const ov=n=>`<span class="ov ${n>=82?"a":n>=73?"b":n<62?"d":""}">${n}</span>`;
const pn=(p,x)=>`<button class="lnk" data-p="${p.id}">${esc(p.n)}</button>${x===0?"":` <span class="mut">${p.pos[0]}</span>`}`;
const hurt=p=>p.inj&&p.inj>(S.day||0)?` <span class="tag r" title="${esc(p.part||"injury")}">${p.inj-S.day>150?"Out for the year":"Out "+Math.max(1,Math.round((p.inj-(S.day||0))/7))+" wk"}</span>`:"";
/* a season's 162 games run from late March to late September */
const date=(d,l)=>new Date(Date.UTC(S.year,2,26)+Math.round(d*1.145)*864e5).toLocaleDateString("en-US",{month:l||"long",day:"numeric",timeZone:"UTC"});
const ord=n=>n+(n%100>10&&n%100<14?"th":["th","st","nd","rd"][n%10]||"th");
/* ---------- colors ---------- */
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),lum=c=>{const v=rgb(c).map(x=>(x/=255)<=.04?x/12.92:Math.pow((x+.055)/1.055,2.4));return .2126*v[0]+.7152*v[1]+.0722*v[2]};
const mix=(c,t)=>"#"+rgb(c).map(x=>Math.round(x+(255-x)*t).toString(16).padStart(2,"0")).join("");
const con=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const inkOn=c=>con(c,"#ffffff")>=con(c,"#06080c")?"#ffffff":"#06080c";
/* red already means "over the tax line" here, and black looks switched off, so neither leads a page */
function hue(c){const[r,g,b]=rgb(c),x=Math.max(r,g,b),n=Math.min(r,g,b),d=x-n;if(!d)return[0,0];const h=x===r?((g-b)/d+6)%6:x===g?(b-r)/d+2:(r-g)/d+4;return[h*60,d/x]}
function accent(t){
  let c=[t.c1,t.c2].find(c=>{const[h,s]=hue(c);return!(s>.4&&(h<=10||h>=335))&&!(s<.2&&lum(c)<.2)});if(!c)return"#e8eef6";
  for(let k=0,o=c;;k+=.05){o=mix(c,k);if(lum(o)>.12||k>.9)return o}
}
function toast(x,no){const t=$("#toast");t.className=no?"no":"";t.textContent=x;clearTimeout(toast.t);toast.t=setTimeout(()=>t.textContent="",4200)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast("This browser is out of room to save. Use Save file to keep your league.",true)}}
function act(f){const r=f();save();draw();return r}

/* ---------- starting a league ---------- */
function startScreen(){
  const s=ui.start,grp=(lg,dv)=>`<div><h3>${lg==="AL"?"American":"National"} League ${dv}</h3>${Object.entries(D.teams).filter(([,t])=>t.lg===lg&&t.div===dv).map(([id,t])=>
    `<button class="tm" data-pick="${id}" aria-pressed="${s.team===id}">${logo(id)}<span class="g"><b>${full(id)}</b><small>${$m(t.tax)} payroll</small></span></button>`).join("")}</div>`;
  $("#app").innerHTML=`<div class="start"><p style="margin-bottom:18px"><a class="btn sm back" href="#">← Teams</a></p><h1>Run a big league club</h1>
    <p class="lede" style="margin-top:10px;font-size:17px">Real 2027 rosters and contracts. Sign free agents, make trades, draft, and play the seasons out. You take over in the middle of the winter.</p>
    <h2 class="sr">Payroll rules</h2><div class="rules" style="margin-top:22px">
      <label><input type="radio" name="rules" value="tax" ${s.rules==="tax"?"checked":""}><span><b>Luxury tax</b><small>The rules of the agreement that ran out on December 1, 2026. No cap: teams over $244M pay a tax that climbs.</small></span></label>
      <label><input type="radio" name="rules" value="cap" ${s.rules==="cap"?"checked":""}><span><b>Owners' salary cap</b><small>Their November offer: a $258.2M hard cap and a $180.2M floor from 2028. The luxury tax runs in 2027.</small></span></label></div>
    <p class="mut">Players and owners have no new agreement yet, so nobody knows the real 2027 rules.</p>
    <div class="divs">${["AL","NL"].flatMap(l=>["East","Central","West"].map(d=>grp(l,d))).join("")}</div>
    <div class="startbar"><button class="btn go" id="begin" ${s.team?"":"disabled"}>${s.team?`Take over the ${D.teams[s.team].name}`:"Pick a team"}</button><label class="btn" style="display:inline-grid;place-items:center">Load a saved file<input type="file" id="load" accept=".json" class="sr"></label></div></div>`;
}

/* ---------- frame ---------- */
const ICON={home:'<path d="M3 11l9-7 9 7v9H3z"/><path d="M9 20v-6h6v6"/>',roster:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-4 3-6 6.500-6s5.900 2 6.500 6M16 5a3.500 3.500 0 010 6.500M18 14.500c2 .8 3.200 2.600 3.500 5.500"/>',pay:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',fa:'<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.6-4 3-6 6.500-6s5.900 2 6.500 6M19 7v6M16 10h6"/>',trade:'<path d="M4 8h15l-4-4M20 16H5l4 4"/>',farm:'<path d="M12 21V9M12 13C7 13 5 10 5 6c4 0 7 2 7 7zM12 11c0-4 2.500-6.500 7-6.500 0 4-2.500 6.500-7 6.500z"/>',league:'<path d="M7 4h10v5a5 5 0 01-10 0zM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 14v4M8 20h8"/>'};
Object.assign(ICON,{coach:'<path d="M9 4h6v3H9zM8 5H6v15h12V5h-2M9 12l2 2 4-4M9 17h6"/>',keep:'<path d="M4 20h16M5 15l9-9 3 3-9 9H5zM13 7l3 3"/>',season:'<path d="M12 21L3 12l9-9 9 9z"/><path d="M12 13v-2"/>',pay:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"/>',draft:'<path d="M4 6h16M4 12h16M4 18h9M17 16l2 2 3-4"/>',roster:'<path d="M8 4l-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',recaps:'<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7.5 9h6M7.5 13h6"/>',history:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'});
/* the season screen takes the first place once games are played */
const TABS=()=>[...(S.phase==="off"?[]:[["season",S.phase==="season"?"Season":"Playoffs"]]),["keep","Re-sign"],["fa","Free agents"],["pay","Contracts"],["trade","Trades"],["draft","Draft"],["farm","Farm"],["roster","Roster"],["coach","Manager"],["league","League"],["recaps","Recaps"],["history","History"]];
const first=()=>S.phase==="off"?"keep":"season";
function rankOf(id){const L=Object.keys(S.teams).map(t=>[t,M.strength(S,t).all]).sort((a,b)=>b[1]-a[1]);return[L.findIndex(x=>x[0]===id)+1,L.find(x=>x[0]===id)[1]]}
const optsDue=()=>M.roster(S,me()).filter(p=>p.opt);
function badge(k){
  if(k==="keep")return S.phase==="off"&&S.week<M.R.faWeeks&&keepRows().filter(x=>x.state==="open").length||"";
  if(k==="roster")return M.mustFix(S)&&S.phase!=="end"?"!":"";
  if(k==="fa")return Object.keys(S.offers).length||"";
  if(k==="coach")return M.coach(S).badge()||"";
  if(k==="draft")return S.dr&&!S.drafted?"!":"";return"";
}
function draw(){
  if(location.hash!=="#gm")return; // the front page is showing: front.js draws the game when it opens
  if(!S)return startScreen();
  if(!TABS().some(([k])=>k===ui.tab))ui.tab=first();
  if(ui.look===me()||!S.teams[ui.look])ui.look=null;
  const id=ui.look||me(),t=T(id),R=S.teams[id],pay=M.payroll(S,id),room=M.room(S,id),[rk]=rankOf(id),cap=M.capOn(S,S.year),line=cap?M.capAt(S.year):M.lineOf(S.year)[0],n=M.roster(S,id).length;
  const rs=document.documentElement.style,ac=accent(t);let tx=ac;for(let k=0;con(tx,"#151c26")<4.6&&k<1;k+=.05)tx=mix(ac,k);
  rs.setProperty("--accent",ac);rs.setProperty("--ink",inkOn(ac));rs.setProperty("--accent-text",tx);
  const rec=S.phase==="off"?`${t.lg} ${t.div}, ${S.year} offseason`:`${R.w}–${R.l}, ${ord(M.standings(S,t.lg,t.div).findIndex(x=>x.id===id)+1)} in the ${t.lg} ${t.div}`;
  const tile=(n,v,s,w,bad)=>`<div class="tile ${bad?"neg":""}"><span>${n}</span><b>${v}</b>${s?`<small>${s}</small>`:""}<i><u style="width:${M.clamp(w*100,0,100)}%"></u></i></div>`;
  const scroll=window.scrollY,rail=$(".rail"),rx=rail?rail.scrollLeft:0,keep=[...document.querySelectorAll("[data-keep]")].map(e=>[e.dataset.keep,e.scrollTop]);
  $("#app").innerHTML=`<header class="top"><div class="club"><button class="arrow" data-a="lookstep" data-n="-1" aria-label="Look at the previous team"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
      <div class="who"><button data-a="lookpick" aria-haspopup="dialog" aria-label="${esc(full(id))}, look at another team">${logo(id)}<h1>${T(id).city?`<span class="city">${esc(T(id).city)} </span>`:""}${esc(T(id).name)}</h1><i></i></button><small>${rec}</small></div>
      <button class="arrow" data-a="lookstep" data-n="1" aria-label="Look at the next team"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
    <div class="tiles">
      ${tile("Budget left",$m(room),"",room/R.budget*4,room<0)}
      ${tile(cap?"Cap room":(pay>line?"Over":"Under")+'<span class="hs"> the</span> tax<span class="hs"> line</span>',$m(cap?M.r1(line-pay):Math.abs(M.r1(line-pay))),"",pay/line,pay>line)}
      ${tile("Roster",n,`of ${M.R.control}`,n/M.R.control)}
      ${tile("Strength",ord(rk),"of 30",(31-rk)/30)}
      ${ui.look?"":tile("Trust",Math.round(R.trust),"",R.trust/100,R.trust<30)}
    </div><div class="menu"><a class="btn sm back" href="#">← Teams</a><button class="btn sm" data-a="file">League file</button></div></header>
    <div class="shell"><div class="rail" role="tablist" aria-label="Sections">${TABS().map(([k,n])=>{const b=badge(k),on=!ui.look&&ui.tab===k;return`<button role="tab" aria-selected="${on}" data-tab="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${n}${b?`<i>${b}</i>`:""}</button>`}).join("")}</div>
    <main>${ui.look?lookAt(id):stages()+VIEW[ui.tab]()}</main></div>${dock()}`;
  const st=$('.steps'),now=$('.steps .now');if(now&&st.scrollWidth>st.clientWidth)st.scrollLeft=now.offsetLeft-st.offsetLeft-30;
  const nr=$(".rail"),sel=$('.rail [aria-selected="true"]');nr.scrollLeft=rx;if(sel&&nr.scrollWidth>nr.clientWidth&&draw.tab!==ui.tab)nr.scrollLeft=sel.offsetLeft-nr.clientWidth/2+sel.offsetWidth/2;draw.tab=ui.tab;
  if(window.AwardShow)AwardShow.watch(S,S.phase==="end"&&S.awards&&S.awards.AL.mvp&&S.awards.NL.mvp?S.year:0,mvpShow,()=>!!S&&location.hash==="#gm");
  for(const[k,y]of keep){const e=$(`[data-keep="${k}"]`);if(e)e.scrollTop=y}
  window.scrollTo(0,scroll);
  if(S.live)MLBLIVE.resume(); // a game was left open
}
/* the year as a row of stages, and what this one is for */
function stages(){
  const off=S.phase==="off",L=off?["Re-sign and decide","Signings, weeks 1 to 3","Weeks 4 to 6","Weeks 7 and 8","Opening day"]:["First half","Draft","Trade deadline","Last stretch","Playoffs","Season over"];
  const i=off?(S.week<1?0:S.week<3?1:S.week<6?2:S.week<8?3:4):S.phase==="end"?5:S.phase==="playoffs"?4:S.dr&&!S.drafted?1:S.day<S.draftDay?0:S.day<S.deadline?2:3;
  const W=off?[["Decide who to keep.","Extend players in their last year here, or let them play it out. Trades are open too. When you open signings, the other teams start bidding."],["Sign free agents.","Send offers on the Free agents tab, then play the week. The best players go first."],["Keep looking.","Asking prices drop every week a player stays unsigned."],["Last calls.","Most of the good players are gone. The ones left take short deals."],["Get ready for opening day.","Check your lineup and rotation on the Roster tab. Unsigned players take their asking price right away."]][i]
    :[["The first half.","The draft comes after "+S.draftDay+" games."],["Draft day.","Make your picks on the Draft tab."],["The trade deadline is close.","It passes after "+(S.deadline)+" games. After that your roster is what you have."],["The last stretch.","No more trades until the winter."],["The playoffs.","Play a game at a time or a whole round."],["The season is over.","Extend players now or in the winter, then move on to next year."]][i];
  return`<ol class="steps" aria-label="Stages">${L.map((x,k)=>`<li class="${k<i?"done":k===i?"now":""}" ${k===i?'aria-current="step"':""}>${x}</li>`).join("")}</ol><p class="step"><b>${W[0]}</b> ${W[1]}</p>`;
}
function dock(){
  let a="",b="",x="";
  if(ui.look)return`<div class="dock"><div class="g"><b>Looking at the ${T(ui.look).name}</b><small>You run the ${T(me()).name}.</small></div><button class="btn" data-a="lookdeal">Trade with them</button><button class="btn go" data-a="lookback">Back to your team</button></div>`;
  if(S.phase==="off"){
    if(S.week<M.R.faWeeks){const K=keepRows(),c=k=>K.filter(x=>x.state===k).length,o=Object.keys(S.offers).length;a=`${c("kept")} kept, ${c("go")} letting go, ${c("open")} undecided`;b=`${S.week?`Week ${S.week} of ${M.R.faWeeks}. `:""}${o} offer${o===1?"":"s"} out. ${S.year} payroll ${$m(M.payroll(S,me()))}, ${$m(M.room(S,me()))} left in the budget.`;x=`<button class="btn x" data-a="skipfa">Go to opening day</button><button class="btn go" data-a="faweek">${S.week?"Next week":"Start signings"}</button>`}
    else{a="Ready for opening day";b=M.mustFix(S)||"Free agents can still be signed at their asking price.";x=`<button class="btn go" data-a="open">Start the season</button>`}
  }else if(S.phase==="season"){
    const left=M.R.games-S.day;a=S.dr&&!S.drafted?"Draft day":`${date(S.day)}, ${S.day} of ${M.R.games} games played`;
    b=S.dr&&!S.drafted?"Make your picks on the Draft tab":S.day<S.draftDay?`Draft in ${S.draftDay-S.day} games, trade deadline in ${S.deadline-S.day}`:S.day<S.deadline?`Trade deadline in ${S.deadline-S.day} games`:`${left} to play`;
    x=S.dr&&!S.drafted?(ui.tab==="draft"?`<button class="btn" data-a="finishdraft">Finish the draft for me</button>`:`<button class="btn go" data-tab="draft">Go to the draft</button>`):left?`<button class="btn" data-a="live">Watch the next game</button><button class="btn x" data-a="play" data-n="1">Sim a day</button><button class="btn" data-a="play" data-n="7">Sim a week</button><button class="btn go" data-a="play" data-n="999">${S.day<S.draftDay&&!S.drafted?"To the draft":S.day<S.deadline-1?"To the deadline":"Finish the season"}</button>`:`<button class="btn go" data-a="po">Start the playoffs</button>`;
  }else if(S.phase==="playoffs"){a=M.RN[S.ps.round];b="Best of "+(S.ps.all[S.ps.round][0].need*2-1);x=`${M.nextGame(S)?'<button class="btn" data-a="live">Watch your game</button>':""}<button class="btn x" data-a="pog">Sim a game</button><button class="btn go" data-a="por">Sim the round</button>`}
  else{a=`The ${S.year} season is over`;b=`The ${T(S.ps.champ).name} won the World Series`;x=`<button class="btn go" data-a="next">On to ${S.year+1}</button>`}
  return`<div class="dock"><div class="g"><b>${a}</b><small>${b}</small></div>${x}</div>`;
}

/* ---------- home ---------- */
const newsList=(n,f)=>`<div class="box">${S.news.filter(f||(()=>1)).slice(0,n).map(x=>`<div class="row"><span class="g">${esc(x.x)}</span><small class="num">${x.d!=null?"Game "+x.d:x.y}</small></div>`).join("")||'<p class="mut">Nothing yet.</p>'}</div>`;
function standTable(lg,dv,full){
  const L=M.standings(S,lg,dv),top=L[0];
  return`<div class="tw"><table><thead><tr><th>${lg} ${dv}</th><th>W</th><th>L</th><th>Pct</th><th>GB</th>${full?"<th>Runs</th><th>Against</th><th>Streak</th>":""}</tr></thead><tbody>${L.map(t=>`<tr class="${t.id===me()?"me":""}"><td>${T(t.id).name}</td><td>${t.w}</td><td>${t.l}</td><td>${t.w+t.l?f3(M.pct(t)):"–"}</td><td>${t===top?"–":((top.w-t.w+t.l-top.l)/2).toFixed(1).replace(".0","")}</td>${full?`<td>${t.rs}</td><td>${t.ra}</td><td>${t.strk?(t.strk>0?"W":"L")+Math.abs(t.strk):"–"}</td>`:""}</tr>`).join("")}</tbody></table></div>`;
}
function lineScore(g){
  const n=Math.max(9,g.line[0].length),tot=[0,1].map(i=>[0,0]);
  for(const id in g.box){const p=PL(id);if(!p||M.isP(p))continue;}
  const row=i=>{const id=i?g.h:g.v;return`<tr class="${id===me()?"me":""}"><td>${T(id).name}</td>${Array.from({length:n},(_,k)=>`<td>${g.line[i][k]==null?(i&&k===g.line[0].length-1?"x":""):g.line[i][k]}</td>`).join("")}<td><b>${g.score[i]}</b></td></tr>`};
  return`<div class="tw"><table><thead><tr><th></th>${Array.from({length:n},(_,k)=>`<th>${k+1}</th>`).join("")}<th>R</th></tr></thead><tbody>${row(0)}${row(1)}</tbody></table></div>`;
}
function lastGame(){
  const g=S.lastGame;if(!g||S.phase==="off")return"";
  const nm=id=>PL(id)?esc(PL(id).n):"";
  const best=Object.entries(g.box).filter(([id,b])=>PL(id)&&!M.isP(PL(id))&&PL(id).t===me()&&b.h).map(([id,b])=>[PL(id),b,b.h+b.hr*3+b.rbi]).sort((a,b)=>b[2]-a[2]).slice(0,3);
  return`<section><h3>Last game${g.po?`, ${g.po}`:""}</h3><div class="box" style="margin-top:8px">${lineScore(g)}<p style="margin-top:10px">Winner: ${nm(g.win)}. Loser: ${nm(g.lose)}.${g.sv?` Save: ${nm(g.sv)}.`:""}</p>
   ${best.length?`<p class="mut">${best.map(([p,b])=>`${esc(p.n)} ${b.h}-for-${b.ab}${b.hr?`, ${b.hr>1?b.hr+" ":""}HR`:""}${b.rbi?`, ${b.rbi} RBI`:""}`).join("; ")}</p>`:""}<button class="btn sm" data-a="box" style="margin-top:10px">Box score</button></div></section>`;
}
const VIEW={coach:()=>M.coach(S).panel()};if(M.coach(S).cfg)M.coach(S).cfg.done=()=>act(()=>0);
/* ---------- the panel beside the main list ---------- */
function side(){
  const id=me(),R=S.teams[id],g=S.goal||M.ownerGoal(S),i=S.order.indexOf(id),done=S.drafted,yr=done||S.phase==="playoffs"||S.phase==="end"?S.year+1:S.year,known=yr===S.year;
  const mine=S.dr&&!done?S.dr.order.map((t,k)=>[t,k+1]).filter(x=>x[0]===id).map(x=>x[1]):null;
  const mood=R.trust>=75?"very happy":R.trust>=55?"happy":R.trust>=40?"uneasy":"close to a change",holes=holesOf(id),bill=M.taxBill(S,id);
  return`<aside class="side"><section class="box"><h3>${M.R.draftRounds} picks in the ${yr} draft</h3><div class="picks">${Array.from({length:M.R.draftRounds},(_,r)=>`<div><span>${ord(r+1)}</span><b>1</b><small>${mine?"#"+mine[r]:known?"#"+(r*30+i+1):"later"}</small></div>`).join("")}</div>${known&&!mine?`<p class="mut">${i<18?"The lottery decides the first six, so your first pick can still move.":"The draft is in July."}</p>`:""}</section>
  <section class="box"><h3>Owner</h3><div class="row"><span class="g"><b>${esc(g.x)}</b><small>The goal for ${S.year}</small></span></div><div class="row"><span class="g">Trust</span><b class="${R.trust<40?"warn":""}">${Math.round(R.trust)}, ${mood}</b></div><div class="row"><span class="g">Budget for ${S.year}</span><b class="num">${$m(R.budget)}</b></div>${bill?`<div class="row"><span class="g">Luxury tax bill</span><b class="num bad">${$m(bill)}</b></div>`:""}<p class="mut">Meet the goal and trust goes up, and so does next year's budget. Miss it and both drop.</p></section>
  <section class="box"><h3>Where you're thin</h3>${holes.map(x=>`<div class="row"><span class="g"><b>${x.name}</b><small>${x.who}</small></span><span class="mut">${ord(x.rank)} of 30</span><button class="btn sm" data-a="findfa" data-pos="${x.pos}" aria-label="Free agents: ${x.name}">Find</button></div>`).join("")}</section></aside>`;
}

/* ---------- who to keep ---------- */
const mark=p=>S.mark&&S.mark.y===S.year&&S.mark.m[p.id];
const lastYr=p=>S.year+M.control(S,p)-1;
function keepRows(){ // everyone whose place on the team is up for a decision this year
  const id=me(),L=[],seen=new Set(),add=(p,kind,state)=>{if(!seen.has(p.id)){seen.add(p.id);L.push({p,kind,state})}};
  for(const p of optsDue())add(p,"opt","open");
  for(const x of S.left||[]){const p=x.t===id&&PL(x.id);if(!p)continue;if(p.t===id)add(p,"back","kept");else if(p.t)add(p,"gone","gone");else add(p,"free",S.offers[p.id]?"offer":mark(p)?"go":"open")}
  for(const p of M.roster(S,id)){
    if(p.ext===S.year)add(p,"ext","kept");
    else if(lastYr(p)<=S.year)add(p,"last",mark(p)?"go":"open");
    else if(p.c[0]&&p.c[0].y===S.year&&p.c[0].k==="a")add(p,"arb","set");
  }
  return L;
}
const exts=p=>[2,4,6].filter(y=>p.age+M.control(S,p)+y<42);
const canExt=p=>p.mlb&&M.control(S,p)<=3&&p.ext!==S.year&&!p.c.some(c=>c.y>S.year+2&&!c.o)&&exts(p).length>0;
function priceOf({p,kind}){ // what keeping him takes: money a year and years
  if(kind==="opt"||kind==="arb")return[M.salary(p,S.year),1];
  if(kind==="free"){const k=M.minAsk(S,p);return[k.aav,k.yrs]}
  if(kind==="ext"||kind==="back"){const c=p.c[p.c.length-1];return[c?c.s:0,0]}
  if(kind==="last"&&canExt(p)){const y=exts(p).includes(4)?4:exts(p)[0];return[M.extAsk(S,p,y),y]}
  return[M.salary(p,S.year),0];
}
const NEED=[["C","Catcher",2],["1B","First",1],["2B","Second",1],["3B","Third",1],["SS","Short",1],["OF","Outfield",4],["SP","Starters",5],["RP","Relievers",8]];
const plays=(p,k)=>k==="OF"?["LF","CF","RF"].some(q=>p.pos.includes(q)):k==="SP"||k==="RP"?p.pos[0]===k:p.pos.includes(k);
const fits=(p,k)=>!k||k==="All"||plays(p,k)||p.pos.includes(k);
/* how many you have and need at each position, wherever players are added. A click filters the list below */
function needs(cur,o){
  o=o||{};const id=me(),A=M.roster(S,id).filter(p=>!(o.out||[]).includes(p)).concat((o.inn||[]).filter(p=>p.mlb)),F=o.farm?M.farm(S,id):null,rank=Object.fromEntries(holesOf(id,30).map(x=>[x.pos,x.rank]));
  const C=NEED.map(([k,n,w])=>({k,n,w,c:A.filter(p=>plays(p,k)).length,f:F&&F.filter(p=>fits(p,k)).length,r:k==="OF"?Math.max(rank.LF,rank.CF,rank.RF):rank[k]})),sh=C.filter(x=>x.c<x.w),wk=C.filter(x=>x.c>=x.w&&x.r>=24);
  const say=x=>`${x.w-x.c} ${ROLE[x.k][x.w-x.c>1?1:0]}`;
  return`<section class="needs"><div class="nh"><p><b>${sh.length?`You need ${sh.map(say).join(", ").replace(/, ([^,]*)$/," and $1")}`:o.pend?"You'd have enough at every position":"You have enough at every position"}.</b>${wk.length?` <span class="mut">Weakest: ${wk.sort((a,b)=>b.r-a.r).slice(0,3).map(x=>ROLE[x.k][0]).join(", ")}.</span>`:""} <span class="mut">${A.length} of ${M.R.control} roster spots ${o.pend?"after this trade":"used"}.</span></p>${cur&&cur!=="All"?'<button class="btn sm" data-a="npos" data-pos="">All positions</button>':""}</div>
  <div class="cards">${C.map(x=>`<button data-a="npos" data-pos="${x.k}" aria-pressed="${cur===x.k||x.k==="OF"&&["LF","CF","RF"].includes(cur)}"><span>${x.n}</span><b>${x.c}<small>/${x.w}</small></b><em class="${x.c<x.w||x.r>=24?"w":""}">${x.c<x.w?`need ${x.w-x.c}`:x.r>=24?"weak spot":"set"}</em>${F?`<em>${x.f} on farm</em>`:""}</button>`).join("")}</div></section>`;
}
const ROLE={C:["catcher","catchers"],"1B":["first baseman","first basemen"],"2B":["second baseman","second basemen"],"3B":["third baseman","third basemen"],SS:["shortstop","shortstops"],OF:["outfielder","outfielders"],SP:["starter","starters"],RP:["reliever","relievers"],LF:["left fielder","left fielders"],CF:["center fielder","center fielders"],RF:["right fielder","right fielders"],DH:["designated hitter","designated hitters"]};
VIEW.keep=()=>{
  const id=me(),A=M.roster(S,id),y=S.year,f=ui.keep,all=keepRows(),can=S.phase==="off"||S.phase==="season"||S.phase==="end";
  const groups=NEED.filter(([k])=>(k==="SP"||k==="RP")===(f.side==="P")),cnt=k=>A.filter(p=>plays(p,k)).length,short=L=>L.reduce((n,[k,,w])=>n+Math.max(0,w-cnt(k)),0),rank=Object.fromEntries(holesOf(id,30).map(x=>[x.pos,x.rank]));
  const rows=all.map(x=>Object.assign(x,{price:priceOf(x)})).filter(x=>!f.pos||plays(x.p,f.pos)).sort((a,b)=>f.sort==="ovr"?b.p.ovr-a.p.ovr:f.sort==="age"?a.p.age-b.p.age:b.price[0]-a.price[0]),K=k=>rows.filter(x=>k.includes(x.kind));
  const row=x=>{const{p,kind,state,price}=x,next=A.filter(q=>q!==p&&lastYr(q)>y&&plays(q,["LF","CF","RF"].includes(p.pos[0])?"OF":p.pos[0]==="DH"?"1B":p.pos[0])),pos=["LF","CF","RF"].includes(p.pos[0])?"OF":p.pos[0];
    const say={opt:`club option at ${$m(M.salary(p,y))}, worth about ${$m(M.market(p,y))}`,free:"unsigned, was on your team last year",last:`${$m(M.salary(p,y))} in ${y}, then a free agent`,arb:`${$m(M.salary(p,y))} in arbitration, yours through ${lastYr(p)}`,ext:`signed through ${p.c.length?p.c[p.c.length-1].y:y}`,back:`back with you through ${p.c.length?p.c[p.c.length-1].y:y}`,gone:p.t?`signed with the ${T(p.t).name}`:""}[kind];
    const ask=kind==="gone"?"":`<span class="ask"><b>${$m(price[0])}</b><small>${kind==="free"||kind==="last"&&price[1]?`asks, ${price[1]} yr`:kind==="opt"?"option":kind==="arb"?"this year":"a year"}</small></span>`;
    const b=(a,n,c,x)=>`<button class="btn sm ${c||""}" data-a="${a}" data-id="${p.id}" ${x||""} aria-label="${n}: ${esc(p.n)}">${n}</button>`,op=(n,c)=>`<button class="btn sm ${c||""}" data-p="${p.id}" aria-label="${n}: ${esc(p.n)}">${n}</button>`;
    let act="";if(can&&S.phase!=="end"||kind==="last"&&can)act=kind==="opt"?b("optyes","Keep","pri")+b("optno","Decline"):kind==="free"?(state==="go"?b("undo","Undo"):op(state==="offer"?"Edit offer":S.week<M.R.faWeeks&&S.phase==="off"?"Offer":"Sign","pri")+(state==="offer"?b("unoffer","Withdraw"):b("letgo","Let go"))):kind==="last"?(state==="go"?b("undo","Undo"):(canExt(p)?op("Re-sign","pri"):"")+b("letgo","Let go")):kind==="arb"?(canExt(p)?op("Extend"):"")+(S.phase==="off"?b("rel","Release"):""):"";
    return`<li class="kr ${state==="go"||state==="gone"?"off":""}">${logo(kind==="gone"?p.t:id,"s")}<div class="g">${pn(p,0)} ${state==="go"?'<span class="tag">Letting go</span>':state==="kept"?'<span class="tag y">Kept</span>':state==="offer"?'<span class="tag w">Offer out</span>':""}<small>${ov(p.ovr)} ${p.pos[0]}, age ${Math.floor(p.age)}. ${say.charAt(0).toUpperCase()+say.slice(1)}</small>${kind==="ext"||kind==="back"?"":`<small><b>${pos} for ${y+1}: ${next.length}</b>${next.length?" "+next.sort((a,b)=>b.ovr-a.ovr).slice(0,3).map(q=>esc(q.n.replace(/ (Jr\.|Sr\.|II|III)$/,"").split(" ").slice(1).join(" "))).join(", ")+(next.length>3?` and ${next.length-3} more`:""):""}</small>`}</div>${ask}<span class="acts">${act}</span></li>`};
  const sec=(t,sub,L)=>L.length?`<div class="kh"><h3>${t}</h3><small>${sub}</small></div><ul class="kl">${L.map(row).join("")}</ul>`:"";
  const last=K(["last","ext"]),free=K(["free","back","gone"]),opt=K(["opt"]),arb=K(["arb"]);
  return`<div class="split"><section class="panel"><div class="need"><div class="nh"><div><h2>${y} roster</h2><p class="mut">${[["hitters",NEED.slice(0,6)],["pitchers",NEED.slice(6)]].map(([n,L])=>short(L)?`Short ${short(L)} ${short(L)===1?n.slice(0,-1):n}`:`${n.charAt(0).toUpperCase()+n.slice(1)} set`).join(". ")}.</p></div>${seg("kside",[["H","Hitters"],["P","Pitchers"]],f.side)}</div>
    <div class="cards">${groups.map(([k,n,w])=>{const c=cnt(k),r=k==="OF"?Math.max(rank.LF,rank.CF,rank.RF):rank[k];return`<button data-a="kpos" data-pos="${k}" aria-pressed="${f.pos===k}"><span>${n}</span><b>${c}<small>/${w}</small></b><em class="${c<w||r>=24?"w":""}">${c<w?`need ${w-c}`:r>=24?"weak spot":"set"}</em></button>`}).join("")}</div></div>
    <div class="kf"><p class="mut"><b>${rows.length}</b> players to decide on${f.pos?` at ${NEED.find(n=>n[0]===f.pos)[1].toLowerCase()}`:""}</p><select id="ks" aria-label="Order">${[["price","Highest price"],["ovr","Highest rated"],["age","Youngest"]].map(([k,n])=>`<option value="${k}" ${f.sort===k?"selected":""}>${n}</option>`).join("")}</select>${f.pos?`<button class="btn sm" data-a="kpos" data-pos="">All positions</button>`:""}</div>
    ${sec("Options to decide","Keep the season or let him go",opt)}${sec("Your free agents","Their deals ran out",free)}${sec(`Leaving after ${y}`,"Last year under contract",last)}${sec("Arbitration","Paid by service time. Release a player before opening day and you owe him nothing",arb)}
    ${rows.length?"":'<p class="mut" style="padding:14px 0">Nobody here needs a decision.</p>'}</section>${side()}</div>`;
};
VIEW.season=()=>{
  const id=me(),t=T(id);let h="";
  if(S.phase==="season"){
    const g=S.goal,up=[];if(S.day<M.R.games)for(let i=Math.floor(S.day/3);i<Math.min(54,Math.floor(S.day/3)+4);i++){const m=S.sched[i].find(x=>x.includes(id));up.push([i,m])}
    h=`<h2>${S.teams[id].w}–${S.teams[id].l}</h2><p class="lede">Owner's goal: ${esc(g.x.charAt(0).toLowerCase()+g.x.slice(1))}.</p>${S.wk&&!S.wk.off&&S.wk.to>S.wk.from?`<button class="btn sm" data-a="week" style="margin-top:10px">${S.wk.to-S.wk.from<7?"This week so far":"Last week's summary"}</button>`:""}<div class="cols">${lastGame()}
    <section><h3>Standings</h3>${standTable(t.lg,t.div)}</section>
    ${up.length?`<section><h3>Coming up</h3><div class="box" style="margin-top:8px">${up.map(([i,m])=>{const o=m[0]===id?m[1]:m[0],x=S.teams[o];return`<div class="row">${logo(o,"s")}<span class="g">${m[1]===id?"Home against":"At"} the ${T(o).name}</span><small class="num">${x.w}–${x.l}</small></div>`}).join("")}</div></section>`:""}
    <section><h3>Leading your team</h3>${leadersTeam(id)}</section>
    </div>`;
  }else{
    const c=S.ps.champ,H=S.hist[S.hist.length-1];
    h=`<h2>${S.phase==="end"?(c===id?"World Series champions":`${T(c).name} win it all`):"The playoffs"}</h2>`;
    if(S.phase==="end")h+=`<p class="lede">You went ${H.w}–${H.l}. The owner wanted: ${esc(H.goal.toLowerCase())}. ${H.ok?"You did it.":"You fell short."} The owner's trust in you is ${Math.round(H.trust)} of 100.</p>`;
    h+=`<div style="margin-top:18px">${bracket()}</div><div class="cols">${lastGame()}${S.phase==="end"?`<section><h3>Awards</h3>${awardsBox(S.awards)}${S.awards.AL.mvp&&S.awards.NL.mvp?`<button class="btn sm" data-award-show style="margin-top:10px">Watch the MVP ceremony</button>`:""}</section>`:""}<section><h3>News</h3><div style="margin-top:8px">${newsList(8)}</div></section></div>`;
  }
  return`<div class="split"><div>${h}</div>${side()}</div>`;
};
/* the MVP ceremony (awards.js): one award for each league */
function mvpShow(){
  M.leagueLine(S);const one=lg=>{const A=S.awards[lg],top=M.mvpRace(S,lg).filter(p=>p.id!==A.mvp.id).map(p=>({id:p.id,n:p.n,t:p.t}));
    return{award:lg+" Most Valuable Player",intro:lg==="AL"?"We start with the American League.":"Now, the National League.",people:[A.mvp,...top].slice(0,4).map(a=>{const p=PL(a.id),t=T(a.t),l=p&&p.st&&M.line(p);
      return{n:a.n,team:full(a.t),pos:p?p.pos[0]:"",line:l?`${f3(l.avg)}, ${p.st.hr} HR, ${l.war.toFixed(1)} WAR`:"",c1:t.c1,c2:t.c2,logo:`https://a.espncdn.com/i/teamlogos/mlb/500/${ESPN[a.t]||a.t.toLowerCase()}.png`,mine:a.t===me()}})}};
  return{sport:"mlb",year:S.year,rounds:[one("AL"),one("NL")]};
}
function awardsBox(a){return`<div class="box" style="margin-top:8px">${["AL","NL"].map(l=>[["MVP","mvp"],["Cy Young","cy"],["Rookie of the Year","roy"]].map(([n,k])=>a[l][k]?`<div class="row"><span class="g">${PL(a[l][k].id)?`<button class="lnk" data-p="${a[l][k].id}">${esc(a[l][k].n)}</button>`:esc(a[l][k].n)} <span class="mut">${T(a[l][k].t).name}</span></span><small>${l} ${n}</small></div>`:"").join("")).join("")}</div>`}
function holesOf(id,n){
  const all={};for(const t in S.teams){const s=M.side(S,t),L={};for(const x of s.bat)L[x.q]=[M.war(x.p),x.p];
    L.SP=[s.rot.reduce((n,x)=>n+M.war(x.p),0)/5,s.rot[4]&&s.rot[4].p];L.RP=[s.pen.slice(0,5).reduce((n,x)=>n+M.war(x.p),0)/5,s.pen[0]&&s.pen[0].p];all[t]=L}
  const N={C:"Catcher","1B":"First base","2B":"Second base","3B":"Third base",SS:"Shortstop",LF:"Left field",CF:"Center field",RF:"Right field",DH:"Designated hitter",SP:"Rotation",RP:"Bullpen"};
  return Object.keys(N).map(k=>{const v=all[id][k]?all[id][k][0]:-2,p=all[id][k]&&all[id][k][1];return{pos:k,name:N[k],rank:Object.keys(all).filter(t=>(all[t][k]?all[t][k][0]:-2)>v).length+1,who:p?(k==="SP"?"Fifth starter: ":k==="RP"?"Closer: ":"")+esc(p.n)+", "+p.ovr:"Nobody"}}).sort((a,b)=>b.rank-a.rank).slice(0,n||4);
}
function leadersTeam(id){
  M.leagueLine(S);const A=M.roster(S,id).filter(p=>p.st),h=A.filter(p=>!M.isP(p)).sort((a,b)=>M.line(b).war-M.line(a).war).slice(0,4),q=A.filter(M.isP).sort((a,b)=>M.line(b).war-M.line(a).war).slice(0,3);
  if(!A.length)return'<p class="mut" style="margin-top:8px">No games yet.</p>';
  return`<div class="box" style="margin-top:8px">${h.map(p=>{const l=M.line(p);return`<div class="row"><span class="g">${pn(p)}</span><span class="num">${f3(l.avg)}, ${p.st.hr} HR, ${p.st.rbi} RBI</span></div>`}).join("")}${q.map(p=>{const l=M.line(p);return`<div class="row"><span class="g">${pn(p)}</span><span class="num">${p.st.w}–${p.st.l}, ${l.era.toFixed(2)} ERA, ${p.st.k} K</span></div>`}).join("")}</div>`;
}
function bracket(){
  const ps=S.ps;if(!ps)return"";
  return`<div class="cols" style="margin-top:0;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr))">${ps.all.map((L,i)=>`<section><h3>${M.RN[i]}</h3><div class="box" style="margin-top:8px;padding:4px 14px">${L.map(s=>{const dn=Math.max(...s.w)>=s.need;return`<div class="series">${[[s.hi,0],[s.lo,1]].map(([t,k])=>`<div class="${dn&&s.w[k]<s.need?"out":""}"><span>${t===me()?"<b>"+T(t).name+"</b>":T(t).name}</span><b class="num">${s.w[k]}</b></div>`).join("")}</div>`}).join("")}</div></section>`).join("")}</div>`;
}

/* ---------- roster ---------- */
const seg=(k,o,v)=>`<div class="seg">${o.map(([a,b])=>`<button data-seg="${k}" data-v="${a}" aria-pressed="${v===a}">${b}</button>`).join("")}</div>`;
const thru=p=>{const g=p.c.filter(c=>c.y>=S.year&&!c.k);if(g.length)return"Through "+g[g.length-1].y+(g[g.length-1].o?" (option)":"");const n=M.control(S,p);return n>0?`Team control through ${S.year+n-1}`:"–"};
function table(k,cols,rows,dflt){ // cols: [title, cell, sort value, class]
  const s=ui.sort[k]||dflt||[1,-1],c=cols[s[0]];if(c&&c[2])rows=rows.slice().sort((a,b)=>{const x=c[2](a),y=c[2](b);return(x>y?1:x<y?-1:0)*s[1]});
  return`<div class="tw"><table><thead><tr>${cols.map((c,i)=>`<th class="${c[3]||""}">${c[2]?`<button data-sort="${k}" data-i="${i}" aria-pressed="${s[0]===i}">${c[0]}${s[0]===i?(s[1]<0?" ↓":" ↑"):""}</button>`:c[0]}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td class="${c[3]||""}">${c[1](r)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
const posi=p=>["SP","RP"].includes(p.pos[0])?p.pos[0]==="SP"?20:21:M.POS.indexOf(p.pos[0]);
/* the depth chart: everyone at the spot he plays, in order. A hurt player keeps his place in line */
function chart(id){
  const w=S.teams[id].want||{},d={},on=new Set(),well=p=>M.healthy(S,p),take=p=>{for(const q in d)d[q]=d[q].filter(x=>x!==p)};
  for(const q of M.POS)d[q]=[].concat(w[q]||[]).map(PL).filter(p=>p&&p.t===id&&p.mlb&&!on.has(p)&&on.add(p));
  for(const x of M.side(S,id).bat){if(d[x.q].find(well)===x.p)continue;take(x.p);on.add(x.p);const i=d[x.q].findIndex(well);d[x.q].splice(i<0?d[x.q].length:i,0,x.p)}
  for(const p of M.roster(S,id).filter(p=>!M.isP(p)&&!on.has(p)).sort((a,b)=>b.ovr-a.ovr)){
    const L=d[p.pos.find(q=>d[q])||"DH"],i=well(p)?-1:L.findIndex(x=>x.ovr<p.ovr);L.splice(i<0?L.length:i,0,p)}
  return d;
}
const staff=id=>{const s=M.side(S,id);return{SP:s.rot.map(x=>x.p),RP:s.pen.map(x=>x.p).concat(s.out)}};
const SPOT={C:"catcher","1B":"first base","2B":"second base","3B":"third base",SS:"shortstop",LF:"left field",CF:"center field",RF:"right field",DH:"designated hitter",SP:"the rotation",RP:"the bullpen"};
/* put a player at a spot, at a place in its order. Returns why not, or null */
function move(pid,q,at){
  const id=me(),t=S.teams[id],p=PL(pid),well=x=>M.healthy(S,x);if(!p)return null;
  if(M.isP(p)!==(q==="SP"||q==="RP"))return M.isP(p)?`${p.n} is a pitcher.`:`${p.n} doesn't pitch.`;
  if(M.isP(p)){
    const d=staff(id),from=d.SP.includes(p)?"SP":d.RP.includes(p)?"RP":null,start=x=>x.pos.includes("SP");if(!from)return`${p.n} is hurt. He goes back to his place when he's healthy.`;
    if(q==="SP"&&!start(p))return`${p.n} is a reliever.`;
    const i=d[from].indexOf(p);d[from].splice(i,1);
    if(from===q){if(i<at)at--;d[q].splice(Math.min(at,d[q].length),0,p)}
    else if(q==="SP"){at=Math.min(at,4);const o=d.SP.splice(at,1,p)[0];if(o)d.RP.splice(i,0,o)}
    else{let k=d.RP[at]&&start(d.RP[at])?at:d.RP.findIndex(start);if(k<0)return"You need five starters, and nobody in the bullpen can start.";const o=d.RP.splice(k,1)[0];d.SP.splice(i,0,o);d.RP.splice(Math.min(at,d.RP.length),0,p)}
    t.rotWant=d.SP.map(x=>x.id);t.penWant=d.RP.map(x=>x.id);
  }else{
    if(M.atPos(p,q)>=99)return`${p.n} can't play ${SPOT[q]}.`;
    const d=chart(id),from=M.POS.find(k=>d[k].includes(p)),old=d[q].find(well),i=d[from].indexOf(p);
    d[from].splice(i,1);if(from===q&&i<at)at--;d[q].splice(at,0,p);
    /* nobody left where he came from: the man he replaced goes there, or the best of the bench, or a starter whose own backup can step in */
    if(from!==q&&!d[from].some(well)){
      const near=(x,y)=>M.atPos(x,from)-M.atPos(y,from)||y.ovr-x.ovr,ok=x=>x&&x!==p&&M.atPos(x,from)<99;
      const c=[old,...M.POS.flatMap(k=>d[k].filter(well).slice(1)).sort(near),...M.POS.filter(k=>k!==q&&d[k].filter(well).length>1).map(k=>d[k].find(well)).sort(near)].find(ok);
      if(!c)return`Nobody else can play ${SPOT[from]}, so ${p.n} has to stay there.`;
      for(const k in d)d[k]=d[k].filter(x=>x!==c);d[from].push(c)}
    t.want=Object.fromEntries(M.POS.map(k=>[k,d[k].map(x=>x.id)]));
  }
  t.lineup=null;return null;
}
function put(pid,q,at){
  let bad;act(()=>{bad=move(pid,q,at)});if(bad)return toast(bad,true);
  const p=PL(pid),L=M.isP(p)?staff(me())[q]:chart(me())[q],k=L.indexOf(p);
  toast(q==="SP"?`${p.n} is starter number ${k+1}.`:q==="RP"?`${p.n} is ${k?ord(k+1)+" in the bullpen":"your closer"}.`:`${p.n} is ${k?ord(k+1)+" in line":"first"} at ${SPOT[q]}.`);
}
const wide=matchMedia("(min-width:700px)");wide.addEventListener("change",()=>{if(S&&ui.tab==="roster")draw()});
const last=(p,L)=>{const cut=x=>x.n.replace(/ (Jr\.|Sr\.|II|III|IV)$/,"").split(" "),w=cut(p),l=w.slice(1).join(" ")||w[0];return L.some(x=>x!==p&&cut(x).slice(1).join(" ")===l)?w[0][0]+". "+l:l};
function depthView(id){
  const F=window.MLBFRONT,W=wide.matches,A=M.roster(S,id),d=chart(id),s=M.side(S,id),P=staff(id),t=S.teams[id],c=T(id),pit=ui.dside==="P",out=p=>!M.healthy(S,p);
  const bats=Object.fromEntries(s.bat.map((x,i)=>[x.p.id,i+1])),set=t.want||t.rotWant||t.penWant;
  const chip=(p,i,n)=>`<button class="dp ${i?"bk":""} ${out(p)?"out":""}" data-p="${p.id}" data-pid="${p.id}" aria-label="${n?n+", ":""}${esc(p.n)}, rated ${p.ovr}${out(p)?", hurt":""}"><b>${esc(last(p,A))}</b><em>${out(p)?"Out":p.ovr}</em></button>`;
  const slot=(q,lab,L,x,y,at)=>`<div class="ds" data-q="${q}" ${at==null?"":`data-at="${at}"`} style="left:${x}%;top:${y}%"><svg viewBox="0 0 64 64" aria-hidden="true"><path class="shirt" d="${F.SHIRT}"/><path class="trim" d="M1 29 L12 33 L14 27 L8 14 Z M63 29 L52 33 L50 27 L56 14 Z"/><text x="32" y="43">${lab}</text></svg>${L.map((p,i)=>chip(p,i,SPOT[q])).join("")||'<span class="dp"><b>Open</b></span>'}</div>`;
  let art;
  if(pit){
    const row=(n,k,y,dy)=>Array.from({length:n},(_,i)=>[(i%k+.5)*92/k+4,y+Math.floor(i/k)*dy]),r=W?row(5,5,12,0):[...row(3,3,6,0),[30,25],[70,25]],b=W?row(8,8,61,0):row(8,4,55,20);
    art=`<div class="df pen">${F.pens(W,r.concat(b))}<h3 class="dl" style="top:${W?2:1.5}%">Rotation</h3><h3 class="dl" style="top:${W?52:49}%">Bullpen</h3>${r.map(([x,y],i)=>slot("SP",i+1,P.SP[i]?[P.SP[i]]:[],x,y,i)).join("")}${b.map(([x,y],i)=>slot("RP",i?"RP":"CL",P.RP[i]?[P.RP[i]]:[],x,y,i)).join("")}</div>`;
  }else art=`<div class="df">${F.park(W)}${Object.entries(F.SPOTS).map(([q,z])=>{const at=W?(q==="SP"?[50,41]:q==="C"||q==="DH"?[z[0],73]:z.slice(0,2)):q==="SP"?[50,49]:q==="C"?[36,77]:q==="DH"?[70,79]:z.slice(2);return slot(q,q,q==="SP"?P.SP:d[q],at[0],at[1])}).join("")}</div>`;
  const row=(p,i,q,n,note)=>`<li class="dr ${out(p)?"out":""}" data-pid="${p.id}"><button class="grip" data-grip="${p.id}" data-q="${q}" data-i="${i}" aria-label="Move ${esc(p.n)}, ${n}. Up and down change the order${M.isP(p)?"":", left and right change the position"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg></button><i>${n}</i><span class="g">${pn(p,0)}${hurt(p)}<small>${note}</small></span>${ov(p.ovr)}</li>`;
  const card=(q,t,L,off,f)=>`<section class="box dc" data-q="${q}" data-off="${off||0}"><h3>${t}</h3><ul>${L.map((p,i)=>row(p,i+(off||0),q,...f(p,i))).join("")||'<li class="mut" style="padding:8px 0">Nobody</li>'}</ul></section>`;
  const list=pit?card("SP","Rotation",P.SP,0,(p,i)=>[i+1,`${ord(i+1)} starter, age ${Math.floor(p.age)}`])+card("RP","Bullpen",P.RP.slice(0,8),0,(p,i)=>[i?i+1:"CL",`${i?p.pos[0]==="SP"?"Starter in relief":"Reliever":"Closer"}, age ${Math.floor(p.age)}`])+(P.RP.length>8?card("RP","Not pitching",P.RP.slice(8),8,(p,i)=>[i+9,"Waiting for a spot"]):"")
    :M.POS.map(q=>card(q,SPOT[q][0].toUpperCase()+SPOT[q].slice(1),d[q],0,(p,i)=>[i+1,bats[p.id]?`Bats ${ord(bats[p.id])}${M.atPos(p,q)>1?", out of position":""}`:p.pos.slice(0,4).join(", ")])).join("");
  const il=A.filter(p=>out(p)&&M.isP(p)===pit);
  return`<div class="split"><div><div class="bar">${seg("dside",[["H","On the field"],["P","Pitchers"]],pit?"P":"H")}<p class="mut dn">Drag a player to change the order or the position. <span class="ph">Press and hold on a phone.</span></p>${set?'<button class="btn sm" data-a="auto">Let the staff pick</button>':""}</div>
    <div class="dstage" style="--c1:${c.c1};--c2:${c.c2};--ink1:${inkOn(c.c1)}">${art}</div><div class="dcs">${list}</div></div>
    <aside class="side"><section class="box"><h3>Batting order</h3>${s.bat.map((x,i)=>`<div class="row"><b class="num" style="width:16px">${i+1}</b><span class="g">${pn(x.p,0)} <span class="mut">${x.q}</span></span>${ov(x.p.ovr)}</div>`).join("")}<p class="mut">The staff sets it from who's on the field.</p></section>${il.length?`<section class="box"><h3>Injured ${pit?"pitchers":"hitters"}</h3>${il.map(p=>`<div class="row"><span class="g">${pn(p)}${hurt(p)}</span>${ov(p.ovr)}</div>`).join("")}</section>`:""}</aside></div>`;
}
VIEW.roster=()=>{
  const id=me(),A=M.roster(S,id),s=M.side(S,id),st=M.strength(S,id),fix=M.mustFix(S);
  let h=`<h2>Roster</h2><p class="lede">Your lineup is worth ${st.bat} wins, the rotation ${st.sp} and the bullpen ${st.rp}, counted above a team of call-ups.</p>${fix?`<p class="verdict n">${fix}</p>`:""}<div class="bar">${seg("roster",[["lineup","Lineup"],["all","All players"],["stats","Stats"]],ui.roster)}</div>`;
  if(ui.roster==="lineup"){h+=depthView(id);
  }else if(ui.roster==="all")h+=table("ros",[["Player",p=>pn(p,0)+hurt(p),p=>p.n],["Pos",p=>p.pos.slice(0,3).join(", "),posi,"l"],["Rating",p=>ov(p.ovr),p=>p.ovr],["Potential",p=>p.pot,p=>p.pot],["Age",p=>Math.floor(p.age),p=>p.age],[String(S.year),p=>$m(M.salary(p,S.year)),p=>M.salary(p,S.year)],["Contract",thru,p=>M.control(S,p),"l"],["Trade value",p=>M.value(S,p).toFixed(0),p=>M.value(S,p)]],A,[2,-1]);
  else h+=statTables(A);
  return h;
};
function statTables(A){
  M.leagueLine(S);const h=A.filter(p=>p.st&&!M.isP(p)),q=A.filter(p=>p.st&&M.isP(p));if(!h.length&&!q.length)return'<p class="mut">No games played yet this season.</p>';
  return`<h3>Hitters</h3>${hitTable("sh",h)}<h3 style="margin-top:24px">Pitchers</h3>${pitTable("sp",q)}`;
}
const tm=p=>p.t?p.t:"–";
const hitTable=(k,L,t)=>{const l=new Map(L.map(p=>[p,M.line(p)]));return table(k,[["Player",p=>pn(p),p=>p.n],...(t?[["Team",tm,tm,"l"]]:[]),["G",p=>p.st.g,p=>p.st.g],["PA",p=>p.st.pa,p=>p.st.pa],["AVG",p=>f3(l.get(p).avg),p=>l.get(p).avg],["OBP",p=>f3(l.get(p).obp),p=>l.get(p).obp],["SLG",p=>f3(l.get(p).slg),p=>l.get(p).slg],["HR",p=>p.st.hr,p=>p.st.hr],["R",p=>p.st.r,p=>p.st.r],["RBI",p=>p.st.rbi,p=>p.st.rbi],["BB",p=>p.st.bb,p=>p.st.bb],["K",p=>p.st.k,p=>p.st.k],["WAR",p=>l.get(p).war.toFixed(1),p=>l.get(p).war]],L,[t?12:11,-1])};
const pitTable=(k,L,t)=>{const l=new Map(L.map(p=>[p,M.line(p)]));return table(k,[["Player",p=>pn(p),p=>p.n],...(t?[["Team",tm,tm,"l"]]:[]),["W",p=>p.st.w,p=>p.st.w],["L",p=>p.st.l,p=>p.st.l],["SV",p=>p.st.sv,p=>p.st.sv],["GS",p=>p.st.gs,p=>p.st.gs],["IP",p=>ip(p.st.o),p=>p.st.o],["ERA",p=>l.get(p).era.toFixed(2),p=>l.get(p).era],["WHIP",p=>l.get(p).whip.toFixed(2),p=>l.get(p).whip],["K",p=>p.st.k,p=>p.st.k],["BB",p=>p.st.bb,p=>p.st.bb],["WAR",p=>l.get(p).war.toFixed(1),p=>l.get(p).war]],L,[t?11:10,-1])};

/* ---------- payroll ---------- */
VIEW.pay=()=>{
  const id=me(),Y=[0,1,2,3,4].map(i=>S.year+i),A=M.roster(S,id).sort((a,b)=>M.salary(b,S.year)-M.salary(a,S.year)),x=S.teams[id];
  const cell=(p,y)=>{const c=p.c.find(c=>c.y===y);if(c)return $m(c.s)+(c.o?` <span class="tag">${c.o==="P"?"his option":"option"}</span>`:c.k==="a"?' <span class="tag">arb</span>':"");const i=y-S.year;if(i<M.control(S,p))return`<span class="mut">${p.svc+i<M.R.arbYears?"min":"arb"}</span>`;return""};
  const L=M.lineOf(S.year),bill=M.taxBill(S,id);
  return`<h2>Contracts</h2><p class="lede">${M.capOn(S,S.year)?`The hard cap is ${$m(M.capAt(S.year))} and the floor is ${$m(M.floorAt(S.year))}.`:`The luxury tax starts at ${$m(L[0])} and gets steeper at ${L.slice(1).map($m).join(", ")}.${S.rules==="cap"?` The hard cap of ${$m(M.capAt(2028))} arrives in 2028.`:""}`} Each contract counts at its yearly average, and every team is charged ${$m(M.R.extras)} for benefits.</p>
  ${bill?`<p class="verdict n">You're ${$m(M.payroll(S,id)-L[0])} over the line. The tax bill would be ${$m(bill)}${M.payroll(S,id)>L[2]?", and your first pick in the next draft drops ten spots":""}.</p>`:""}
  <div class="tw"><table><thead><tr><th>Player</th><th>Rating</th>${Y.map(y=>`<th>${y}</th>`).join("")}</tr></thead><tbody>${A.map(p=>`<tr><td>${pn(p)}</td><td>${ov(p.ovr)}</td>${Y.map(y=>`<td>${cell(p,y)}</td>`).join("")}</tr>`).join("")}
  <tr class="tot"><td>Money owed to released players${S.year===2027?", buyouts and deferrals":""}</td><td></td>${Y.map(y=>`<td>${$m((x.dead[y]||0)+(y===2027?x.other:0))}</td>`).join("")}</tr>
  <tr class="tot"><td>Payroll for the ${M.capOn(S,S.year)?"cap":"tax"}</td><td></td>${Y.map(y=>`<td>${$m(M.payroll(S,id,y))}</td>`).join("")}</tr></tbody></table></div>
  <p class="mut" style="margin-top:10px">Later seasons only count deals already signed. Your owner's budget for ${S.year} is ${$m(x.budget)}.</p>`;
};

/* ---------- signings ---------- */
VIEW.fa=()=>{
  const f=ui.fa,open=S.phase==="off"&&S.week<M.R.faWeeks,L=M.pool(S).filter(p=>fits(p,f.pos)&&(!f.q||p.n.toLowerCase().includes(f.q.toLowerCase())));
  return`<h2>Free agents</h2><p class="lede">${open?`Offer a contract and play a week. A player picks the best offer once it's close to what he wants, and prices drop as the winter goes on.`:S.phase==="playoffs"||S.phase==="end"?"Signings open again after the season.":"Players who are still unsigned take their asking price right away."}</p>
  ${S.wk&&S.wk.off&&open?`<button class="btn sm" data-a="week" style="margin-top:10px">Week ${S.wk.week} summary</button>`:""}
  ${Object.keys(S.offers).length?`<div class="box" style="margin-top:14px"><h3>Your offers</h3>${Object.entries(S.offers).filter(([id])=>PL(id)).map(([id,o])=>`<div class="row"><span class="g">${pn(PL(id))}<small>${o.yrs} year${o.yrs>1?"s":""}, ${$m(o.aav)} a year</small></span><button class="btn sm" data-a="unoffer" data-id="${id}">Withdraw</button></div>`).join("")}</div>`:""}
  ${needs(f.pos)}<div class="bar"><b>${L.length} free agent${L.length===1?"":"s"}${f.pos==="All"?"":`, ${ROLE[f.pos][1]}`}</b><input type="search" data-q placeholder="Find a player" aria-label="Find a player" value="${esc(f.q)}"></div>
  ${L.length?table("fa",[["Player",p=>pn(p,0)+(p.from===me()?' <span class="tag">yours last year</span>':""),p=>p.n],["Pos",p=>p.pos.slice(0,3).join(", "),posi,"l"],["Rating",p=>ov(p.ovr),p=>p.ovr],["Age",p=>Math.floor(p.age),p=>p.age],["Years",p=>M.minAsk(S,p).yrs,p=>M.minAsk(S,p).yrs],["Asking, a year",p=>$m(M.minAsk(S,p).aav),p=>M.minAsk(S,p).aav],["",p=>S.offers[p.id]?'<span class="tag w">Offer out</span>':`<button class="btn sm" data-p="${p.id}">${open?"Offer":"Sign"}</button>`]],L.slice().sort((a,b)=>b.ovr-a.ovr).slice(0,80),[2,-1]):'<p class="mut">No free agents match.</p>'}`;
};

/* ---------- trades ---------- */
VIEW.trade=()=>{
  const t=ui.trade,id=me(),ids=Object.keys(S.teams).filter(x=>x!==id).sort((a,b)=>full(a).localeCompare(full(b)));if(!t.with)t.with=ids[0];
  const closed=S.phase==="playoffs"||S.phase==="end"||S.phase==="season"&&S.day>S.deadline;
  const list=(team,k)=>{const f=t["f"+k]||"mlb",A=(f==="mlb"?M.roster(S,team):M.farm(S,team)).filter(p=>fits(p,ui.at)||t[k].includes(p.id)).sort((a,b)=>M.value(S,b)-M.value(S,a));
    return`<div class="bar" style="margin:10px 0 0">${seg("tr"+k,[["mlb","Big leagues"],["farm","Farm"]],f)}</div><div class="pickl" data-keep="t${k}">${A.map(p=>`<label class="row"><input type="checkbox" data-tr="${k}" value="${p.id}" ${t[k].includes(p.id)?"checked":""}><span class="g"><b>${esc(p.n)}</b> <span class="mut">${p.pos[0]}</span>${hurt(p)}<small>${p.mlb?`${p.ovr} rated, age ${Math.floor(p.age)}, ${$m(M.salary(p,S.year))}. ${thru(p)}`:`Prospect, ${p.ovr} now, ${p.pot} potential, age ${Math.floor(p.age)}`}</small></span><b class="num">${M.value(S,p).toFixed(0)}</b></label>`).join("")||`<p class="mut" style="padding:12px 0">No ${ROLE[ui.at][1]} here.</p>`}</div>`};
  t.out=t.out.filter(x=>PL(x)&&PL(x).t===id);t.in=t.in.filter(x=>PL(x)&&PL(x).t===t.with);
  const out=t.out.map(PL),inn=t.in.map(PL),v=M.tradeView(S,t.with,out,inn),bad=out.length||inn.length?M.tradeCheck(S,id,t.with,out,inn):null,nm=T(t.with).name;
  const line=!out.length&&!inn.length?`Pick players on both sides to see what the ${nm} think.`:bad?bad:v.ok?`The ${nm} would say yes.${v.get>v.give*1.5+12?" You'd be giving up a lot more than you get.":""}`:!out.length?`The ${nm} want something back.`:v.gap<12?`The ${nm} are close. They want a little more.`:`The ${nm} say no. They'd need a lot more.`;
  const pick=(L,k)=>L.length?L.map(p=>`<div class="row"><span class="g">${esc(p.n)} <span class="mut">${p.pos[0]}</span></span><b class="num">${M.value(S,p).toFixed(0)}</b><button class="btn sm" data-a="untr" data-k="${k}" data-id="${p.id}" aria-label="Take ${esc(p.n)} out">×</button></div>`).join(""):'<p class="mut">Nobody yet.</p>';
  return`<h2>Trades</h2><p class="lede">The number is trade value: what a player should be worth over the years a team controls him, minus what he'll be paid. Big contracts can go below zero. Draft picks can't be traded in this version.</p>
  ${closed?`<p class="verdict n">${S.phase==="season"?"The trade deadline has passed.":"Trades open again after the season."}</p>`:""}
  <div class="bar"><label for="tw">Trade with</label><select id="tw">${ids.map(x=>`<option value="${x}" ${x===t.with?"selected":""}>${full(x)}</option>`).join("")}</select><span class="mut">${S.teams[t.with].mode==="sell"?"Selling: they like prospects.":S.teams[t.with].mode==="buy"?"Buying: they want help now.":""} ${$m(M.room(S,t.with))} of budget left.</span></div>
  <div class="two"><section><h3>You send</h3>${pick(out,"out")}</section><section><h3>You get</h3>${pick(inn,"in")}</section></div>
  <div class="verdict ${bad||(!v.ok&&out.length+inn.length)?"n":v.ok&&out.length?"y":""}">${line}</div>
  <div class="bar" style="margin-top:0"><button class="btn go" data-a="trade" ${closed||bad||!v.ok?"disabled":""}>Make the trade</button>${out.length===1&&!closed?`<button class="btn" data-a="shop">What would teams give for ${esc(out[0].n)}?</button>`:""}${out.length+inn.length?`<button class="btn" data-a="cleartr">Clear</button>`:""}</div>
  ${t.shop?`<div class="box"><h3>Offers for ${esc(t.shop.n)}</h3>${t.shop.L.length?t.shop.L.map((o,i)=>`<div class="row">${logo(o.id,"s")}<span class="g"><b>${T(o.id).name}</b><small>${o.inn.map(x=>PL(x)).filter(Boolean).map(p=>`${esc(p.n)} (${p.pos[0]}, ${p.mlb?p.ovr:p.pot+" potential"})`).join(" and ")}</small></span><button class="btn sm" data-a="useoffer" data-i="${i}">Look at it</button></div>`).join(""):'<p class="mut">Nobody wants the contract as it stands.</p>'}</div>`:""}
  ${needs(ui.at,{out,inn,pend:out.length+inn.length})}<div class="two" style="margin-top:16px"><section><h3>Your players</h3>${list(id,"out")}</section><section><h3>${nm}</h3>${list(t.with,"in")}</section></div>`;
};

/* ---------- farm and draft ---------- */
VIEW.draft=()=>{
  const id=me();
  if(S.dr&&!S.drafted){
    const d=S.dr,cur=d.order[d.k],mine=cur===id;const nx=d.order.indexOf(id,d.k);
    return`<h2>${S.year} draft</h2><p class="lede">${mine?`You're on the clock with pick ${d.k+1}.`:nx>=0?`The ${T(cur).name} are picking. You're up at pick ${nx+1}.`:"You're done picking."} ${S.year===2027?"The first 100 names are the real 2027 board.":"These prospects are made up."}</p>
    <div class="bar">${mine?`<button class="btn" data-a="autopick">Let the scouts pick</button>`:nx>=0?`<button class="btn go" data-a="tomine">Go to my pick</button>`:""}</div>${needs(ui.at,{farm:1})}
    <div class="cols"><section style="grid-column:span 1"><h3>Best available</h3><div class="tw"><table><thead><tr><th>Rank</th><th class="l">Player</th><th class="l">Pos</th><th>Age</th><th>Scouts say</th><th></th></tr></thead><tbody>${d.pool.filter(o=>fits({pos:[o.pos]},ui.at)).slice(0,28).map(o=>`<tr><td>${o.rank}</td><td class="l">${esc(o.n)}<span class="mut" style="display:block;font-size:13px">${esc(o.sch)}</span></td><td class="l">${o.pos}</td><td>${Math.floor(o.age)}</td><td>${scout(o)}</td><td>${mine?`<button class="btn sm" data-a="draft" data-i="${o.i}">Draft</button>`:""}</td></tr>`).join("")}</tbody></table></div></section>
    <section><h3>Picks so far</h3><div class="box" style="margin-top:8px">${d.picks.slice().reverse().slice(0,20).map(([k,t,p])=>`<div class="row"><b class="num" style="width:30px">${k+1}</b>${logo(t,"s")}<span class="g">${PL(p)?esc(PL(p).n):""} <span class="mut">${PL(p)?PL(p).pos[0]:""}</span></span></div>`).join("")||'<p class="mut">The first pick is next.</p>'}</div></section></div>`;
  }
  if(S.dr&&S.drafted){
    const mine=S.dr.picks.filter(x=>x[1]===id),nm=p=>PL(p)?`${pn(PL(p),0)}<small>${PL(p).pos[0]}, ${esc(PL(p).sch||"")}. ${PL(p).pot} potential</small>`:'<span class="mut">No longer in baseball</span>';
    return`<h2>${S.year} draft</h2><p class="lede">Your class is on the Farm tab now.</p><div class="cols"><section><h3>Your picks</h3><div class="box" style="margin-top:8px">${mine.map(([k,,p])=>`<div class="row"><b class="num" style="width:36px">${k+1}</b><span class="g">${nm(p)}</span></div>`).join("")}</div></section><section><h3>First round</h3><div class="box" style="margin-top:8px">${S.dr.picks.slice(0,30).map(([k,x,p])=>`<div class="row"><b class="num" style="width:30px">${k+1}</b>${logo(x,"s")}<span class="g">${nm(p)}</span></div>`).join("")}</div></section></div>`;
  }
  return`<div class="split"><div><h2>${S.year} draft</h2><p class="lede">It's held in July, after ${S.draftDay||93} games. ${S.year===2027?"This is the real 2027 board.":"These prospects are made up."}</p>${needs(ui.at,{farm:1})}${table("bd",[["Rank",o=>o.rank,o=>-o.rank],["Player",o=>esc(o.n),o=>o.n,"l"],["Pos",o=>o.pos,o=>o.pos,"l"],["School",o=>esc(o.sch),o=>o.sch,"l"]],(S.draft||[]).filter(o=>fits({pos:[o.pos]},ui.at)),[0,-1])}</div>${side()}</div>`;
};
VIEW.farm=()=>{
  const id=me(),all=ui.farm==="top",L=all?Object.values(S.players).filter(p=>!p.mlb&&p.t).sort((a,b)=>M.value(S,b)-M.value(S,a)).slice(0,60):M.farm(S,id);const R_=L.filter(p=>fits(p,ui.at));
  return`<h2>Farm system</h2><p class="lede">Prospects grow each winter. Call one up when he's ready: a rating of 62 or so is a big league bench player, 73 is a good regular.</p>
  <div class="bar">${seg("farm",[["mine","Your prospects"],["top","Best in baseball"]],ui.farm)}</div>
  ${needs(ui.at,{farm:1})}${table("fm"+all,[["Player",p=>pn(p,0),p=>p.n],...(all?[["Team",tm,tm,"l"]]:[]),["Pos",p=>p.pos.slice(0,2).join(", "),posi,"l"],["Now",p=>ov(p.ovr),p=>p.ovr],["Potential",p=>p.pot,p=>p.pot],["Age",p=>Math.floor(p.age),p=>p.age],["From",p=>esc(p.sch||""),null,"l hs"],["Value",p=>M.value(S,p).toFixed(0),p=>M.value(S,p)],...(all?[]:[["",p=>S.phase==="off"||S.phase==="season"?`<button class="btn sm" data-a="up" data-id="${p.id}">Call up</button>`:""]])],R_,[all?7:6,-1])}`;
};
const scout=o=>{const x=o.pot+((o.i*37)%9-4);return x>=86?"Star":x>=80?"All-Star chance":x>=74?"Good regular":x>=68?"Role player":"Long shot"};

/* ---------- league ---------- */
VIEW.league=()=>{
  let h=`<h2>League</h2><div class="bar">${seg("lg",[["standings","Standings"],["leaders","Leaders"],["schedule","Your games"],["payrolls","Payrolls"]],["leaders","schedule","payrolls"].includes(ui.lg)?ui.lg:"standings")}</div>`;
  const k=["standings","leaders","schedule","payrolls"].includes(ui.lg)?ui.lg:"standings";
  if(k==="standings")h+=`${S.ps?bracket():""}<div class="cols">${["AL","NL"].flatMap(l=>["East","Central","West"].map(d=>`<section>${standTable(l,d,true)}</section>`)).join("")}</div>`;
  else if(k==="leaders"){M.leagueLine(S);const A=Object.values(S.players).filter(p=>p.st),g=Math.max(1,S.day||162),h1=A.filter(p=>!M.isP(p)&&p.st.pa>=g*2.6),q=A.filter(p=>M.isP(p)&&(p.st.o>=g*2.4||p.st.sv>g/14));
    h+=A.length?`<h3>Hitters</h3>${hitTable("lh",h1.sort((a,b)=>M.line(b).war-M.line(a).war).slice(0,40),1)}<h3 style="margin-top:24px">Pitchers</h3>${pitTable("lp",q.sort((a,b)=>M.line(b).war-M.line(a).war).slice(0,40),1)}`:'<p class="mut">No games played yet this season.</p>'}
  else if(k==="schedule")h+=S.res&&S.res.length?`<div class="box">${S.res.slice().reverse().map(([d,v,hm,a,b])=>{const home=hm===me(),o=home?v:hm,us=home?b:a,th=home?a:b;return`<div class="row"><small class="num" style="width:64px">Game ${d+1}</small>${logo(o,"s")}<span class="g">${home?"vs":"at"} ${T(o).name}</span><b class="num ${us>th?"good":"bad"}">${us>th?"W":"L"} ${us}–${th}</b></div>`}).join("")}</div>`:'<p class="mut">The season hasn\'t started.</p>';
  else if(k==="payrolls"){const L=Object.keys(S.teams).map(id=>({id,p:M.payroll(S,id),x:M.taxBill(S,id),r:M.strength(S,id).all})).sort((a,b)=>b.p-a.p);h+=`${roomGraph()}<div class="tw"><table><thead><tr><th>Team</th><th>Payroll</th><th>${M.capOn(S,S.year)?"Cap room":"Tax bill"}</th><th>Strength</th></tr></thead><tbody>${L.map(t=>`<tr class="${t.id===me()?"me":""}"><td>${full(t.id)}</td><td>${$m(t.p)}</td><td>${M.capOn(S,S.year)?$m(M.r1(M.capAt(S.year)-t.p)):t.x?$m(t.x):"–"}</td><td>${t.r}</td></tr>`).join("")}</tbody></table></div>`}
  return h;
};

/* every team's room under the cap or the tax line, in its colors. The bars grow from the line itself */
function roomGraph(){
  const cap=M.capOn(S,S.year),line=cap?M.capAt(S.year):M.lineOf(S.year)[0],L=Object.keys(S.teams).map(id=>[id,M.r1(line-M.payroll(S,id))]).sort((a,b)=>b[1]-a[1]),hi=Math.max(20,L[0][1]),lo=Math.min(-20,L[29][1]),step=hi-lo>300?100:50,z=(hi-lo)*.11,top=hi+z,all=hi-lo+z*2,y=v=>(top-v)/all*100;
  const say=v=>v<0?`${$m(-v)} over`:`${$m(v)} under`,mark=new Set([L[0][0],L[29][0],me()]),ticks=[];for(let v=Math.ceil(lo/step)*step;v<=hi;v+=step)ticks.push(v);
  const i=L.findIndex(x=>x[0]===me());
  return`<section class="box rg"><div class="rgh"><h3>Room under the ${S.year} ${cap?"salary cap":"tax line"}</h3><p class="mut">The ${T(me()).name} are ${ord(i+1)} of 30, ${say(L[i][1])} the ${cap?"cap":"line"} of ${$m(line)}.</p></div><div class="rgs"><div class="rgc">${ticks.map(v=>`<div class="rgt ${v?"":"z"}" style="top:${y(v)}%"><span>${v?(v<0?"−$":"$")+Math.abs(v)+"M":cap?"Cap":"Tax line"}</span></div>`).join("")}
    <div class="rgb">${L.map(([id,v])=>{const c=D.teams[id].c1,up=v>=0;return`<button data-a="look" data-id="${id}" class="${up?"up":"dn"} ${id===me()?"me":""}" aria-label="${esc(full(id))}, ${say(v)}" data-tip="${esc(full(id))}" data-say="${say(v)}"><span style="top:${y(up?v:0)}%;height:${Math.max(.6,Math.abs(v)/all*100)}%;background:${lum(c)<.03?mix(c,.25):c}">${mark.has(id)?`<small>${(v<0?"−$":"$")+Math.round(Math.abs(v))}M</small>`:""}</span><u style="top:${y(0)}%">${logo(id)}</u></button>`}).join("")}</div></div></div></section>`;
}

VIEW.recaps=()=>{
  /* news is newest first: anything undated above a year's last game came after that season */
  const after=new Set(),winter=new Set();for(const x of S.news){if(x.d!=null)winter.add(x.y);else if(!winter.has(x.y)&&(x.y<S.year||S.phase==="playoffs"||S.phase==="end"))after.add(x)}
  const mine=ui.recap==="me",L=S.news.filter(x=>!mine||x.t===me()||!x.t),G=[];for(const x of L){const k=`${x.y} ${x.d!=null?"season":after.has(x)?"playoffs":"winter"}`;if(!G.length||G[G.length-1][0]!==k)G.push([k,[]]);G[G.length-1][1].push(x)}
  return`<h2>Recaps</h2><p class="lede">Every signing, trade, injury and result, newest first.</p><div class="bar">${seg("recap",[["me","Your team"],["all","Whole league"]],ui.recap)}</div>${G.map(([k,x])=>`<h3 style="margin-top:18px">${k}</h3><div class="box" style="margin-top:8px">${x.map(n=>`<div class="row"><span class="g">${esc(n.x)}</span>${n.d!=null?`<small class="num">Game ${n.d}</small>`:""}</div>`).join("")}</div>`).join("")||'<p class="mut">Nothing yet.</p>'}`;
};
VIEW.history=()=>`<h2>History</h2><p class="lede">Your seasons, newest first.</p><div style="margin-top:16px">${S.hist.length?S.hist.slice().reverse().map(y=>`<div class="box"><h3>${y.y}: the ${T(y.champ).name} won the World Series</h3><p class="mut">You ran the ${T(y.team).name} to ${y.w}–${y.l}. Payroll ${$m(y.pay)}${y.tax?`, tax ${$m(y.tax)}`:""}. Goal: ${esc(y.goal.toLowerCase())}, ${y.ok?"met":"missed"}.</p>${awardsBox(y.awards)}</div>`).join(""):'<p class="mut">Finish a season to start your history.</p>'}</div>`;

/* ---------- another team, to look at ---------- */
function lookAt(id){
  const st=M.strength(S,id),A=M.roster(S,id),mode=S.teams[id].mode;
  return`<h2>${esc(full(id))}</h2><p class="lede">Lineup worth ${st.bat} wins, rotation ${st.sp}, bullpen ${st.rp}. Payroll ${$m(M.payroll(S,id))}.${mode==="sell"?" They're selling.":mode==="buy"?" They're buying.":""} Pick a player to see his contract or ask about a trade.</p>
  ${table("look",[["Player",p=>pn(p,0)+hurt(p),p=>p.n],["Pos",p=>p.pos.slice(0,3).join(", "),posi,"l"],["Rating",p=>ov(p.ovr),p=>p.ovr],["Potential",p=>p.pot,p=>p.pot,"hs"],["Age",p=>Math.floor(p.age),p=>p.age],[String(S.year),p=>$m(M.salary(p,S.year)),p=>M.salary(p,S.year)],["Contract",thru,p=>M.control(S,p),"l"],["Trade value",p=>M.value(S,p).toFixed(0),p=>M.value(S,p)]],A,[2,-1])}`;
}

/* ---------- a player's card ---------- */
function card(id){
  const p=PL(id);if(!p)return;const d=$("#dlg");if(d.open&&d.classList.contains("wk"))ui.wkcard=1;d.className="";d.setAttribute("aria-label",p.n);const mine=p.t===me(),q=M.isP(p),n=M.control(S,p),free=!p.t;
  const bar=(l,v,t)=>`<div style="flex:1 1 110px"><span class="mut" style="font-size:13px">${l}</span><div class="num"><b>${t}</b></div><div class="meter"><i style="width:${M.clamp(v,3,100)}%"></i></div></div>`;
  let r;if(q){const x=M.pitRates(p);r=bar("Strikeouts",(x.k*M.LG.k9-5)*11,(x.k*M.LG.k9).toFixed(1)+" per 9")+bar("Control",100-(x.bb*M.LG.bb9-1.6)*28,(x.bb*M.LG.bb9).toFixed(1)+" BB per 9")+bar("Hard to hit",(1.35-x.h)*130,Math.round((1-x.h)*100)+"% fewer hits".replace(/^/,""))}
  else{const x=M.hitRates(p),ab=1-x.bb,avg=(x.s+x.xb+x.hr)/ab;r=bar("Contact",(avg-.19)*750,f3(avg))+bar("Power",x.hr/.07*100,Math.round(x.hr*600)+" HR a year")+bar("Eye",x.bb/.17*100,Math.round(x.bb*100)+"% walks")+bar("Glove",50+p.def*3.2,(p.def>0?"+":"")+Math.round(p.def)+" runs")}
  const can=S.phase==="off"||S.phase==="season";let a="";
  if(free&&can&&S.phase!=="playoffs"){const k=M.minAsk(S,p),o=S.offers[p.id]||k,wk=S.phase==="off"&&S.week<M.R.faWeeks;
    a=`<div class="box"><h3>${wk?"Make an offer":"Sign him"}</h3><p class="mut">He wants ${k.yrs} year${k.yrs>1?"s":""} at ${$m(k.aav)} a year. You have ${$m(M.room(S,me()))} left in the budget.</p>${wk?`<div class="bar" style="margin-bottom:0"><label>Years <select id="oy">${[1,2,3,4,5,6,7,8,9,10].map(y=>`<option ${y===o.yrs?"selected":""}>${y}</option>`).join("")}</select></label><label>$M a year <input type="number" id="oa" step="0.1" min="0.8" value="${o.aav}" style="width:96px"></label><button class="btn go" data-a="offer" data-id="${id}">Send offer</button></div>`:`<button class="btn go" data-a="signnow" data-id="${id}" style="margin-top:10px">Sign for ${k.yrs} year${k.yrs>1?"s":""}, ${$m(k.aav)} a year</button>`}</div>`}
  if(mine&&can){
    const ext=p.mlb&&n<=3&&p.ext!==S.year&&!p.c.some(c=>c.y>S.year+2&&!c.o);
    a=`${ext?`<div class="box"><h3>Extend him</h3><p class="mut">New years start after ${S.year+n-1}. ${n>1?"Signing early saves you some money.":"He's a year from free agency, so he wants close to full price."}</p><div class="bar" style="margin-bottom:0">${[2,4,6].filter(y=>p.age+n+y<42).map(y=>`<button class="btn sm" data-a="ext" data-id="${id}" data-y="${y}">${y} years, ${$m(M.extAsk(S,p,y))} a year</button>`).join("")||'<span class="mut">He\'s taking it one year at a time.</span>'}</div></div>`:""}
    <div class="bar">${p.mlb?`<button class="btn sm" data-a="totrade" data-id="${id}">Put in a trade</button>${p.svc<5?`<button class="btn sm" data-a="down" data-id="${id}">Send to the minors</button>`:""}<button class="btn sm" data-a="rel" data-id="${id}">Release</button>`:`<button class="btn sm" data-a="up" data-id="${id}">Call up</button><button class="btn sm" data-a="totrade" data-id="${id}">Put in a trade</button>`}</div>`}
  if(p.t&&!mine&&can&&!(S.phase==="season"&&S.day>S.deadline))a=`<div class="bar"><button class="btn sm" data-a="askfor" data-id="${id}">Ask about a trade</button></div>`;
  const log=(p.log||[]).slice().reverse(),row=(y,t,s,w)=>{const l=M.line(p,s);return q?`<tr><td>${y}</td><td class="l">${t}</td><td>${s.w}–${s.l}</td><td>${s.sv}</td><td>${ip(s.o)}</td><td>${l.era.toFixed(2)}</td><td>${s.k}</td><td>${s.bb}</td><td>${(w==null?l.war:w).toFixed(1)}</td></tr>`:`<tr><td>${y}</td><td class="l">${t}</td><td>${s.pa}</td><td>${f3(l.avg)}</td><td>${f3(l.obp)}</td><td>${f3(l.slg)}</td><td>${s.hr}</td><td>${s.rbi}</td><td>${(w==null?l.war:w).toFixed(1)}</td></tr>`};
  M.leagueLine(S);const now=p.st&&S.phase!=="end"?row(S.year,p.t||"–",p.st):"",proj=S.year===2027&&p.b&&p.b[5]!=null&&D.players.some(o=>o.n===p.n&&o.b);
  d.innerHTML=`<div class="dh">${p.t?logo(p.t):""}<div class="g"><h2>${esc(p.n)}</h2><p class="mut">${p.pos.join(", ")}, age ${Math.floor(p.age)}${p.t?`, ${full(p.t)}`:", free agent"}${p.mlb?"":", minor leagues"}${p.sch?`. ${esc(p.sch)}`:""}</p></div><button class="btn sm" data-a="close">${ui.wkcard?"Back":"Close"}</button></div>
  <div class="bar" style="margin-top:0"><span>Rating ${ov(p.ovr)}</span><span>Potential <b>${p.pot}</b></span>${p.chg?`<span class="${p.chg>0?"good":"bad"}">${p.chg>0?"+":"−"}${Math.abs(p.chg)} over the winter</span>`:""}${p.t?`<span>Trade value <b>${M.value(S,p).toFixed(0)}</b></span>`:""}${hurt(p)}</div>
  <div style="display:flex;flex-wrap:wrap;gap:14px 22px;margin:4px 0 16px">${r}</div>
  ${p.sk&&S.year===2027&&D.show?`<h3>MLB The Show 26 ratings</h3><div class="bar" style="margin:8px 0 16px">${D.show.skills[q?"P":"H"].map((n,i)=>`<span class="mut">${n} <b class="num" style="color:var(--ink)">${p.sk[i]}</b></span>`).join("")}</div>`:""}
  ${p.mlb&&p.t?`<h3>Contract</h3><p class="mut">${p.svc.toFixed(1)} years of service. ${n>0?`Under team control through ${S.year+n-1}.`:""}</p><div class="tw"><table><thead><tr>${p.c.filter(c=>c.y>=S.year).map(c=>`<th style="text-align:left">${c.y}</th>`).join("")}</tr></thead><tbody><tr>${p.c.filter(c=>c.y>=S.year).map(c=>`<td class="l">${$m(c.s)}${c.o?`<br><span class="tag">${c.o==="P"?"his option":"club option"}</span>`:c.k==="a"?'<br><span class="tag">arbitration</span>':""}</td>`).join("")}</tr></tbody></table></div>`:""}
  ${S.live||MLBLIVE.open()?"":a}
  ${now||log.length?`<h3 style="margin-top:16px">Seasons</h3><div class="tw"><table><thead><tr><th>Year</th><th class="l">Team</th>${(q?["W–L","SV","IP","ERA","K","BB","WAR"]:["PA","AVG","OBP","SLG","HR","RBI","WAR"]).map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${now}${log.map(x=>row(x.y,x.t||"–",x.s,x.war)).join("")}</tbody></table></div>`:""}
  ${proj?`<p class="mut" style="margin-top:12px">2027 projection: ${q?`${p.b[4].toFixed(2)} ERA in ${p.b[1]} innings`:`${f3(p.b[2])}/${f3(p.b[3])}/${f3(p.b[4])}, ${p.b[1]} HR in ${p.b[0]} plate appearances`}, ${p.b[5].toFixed(1)} WAR (FanGraphs).</p>`:""}`;
  if(!d.open)d.showModal();d.scrollTop=0;
}
function sheet(t,b){const d=$("#dlg");d.className="";ui.wkcard=0;d.setAttribute("aria-label",t);d.innerHTML=`<div class="dh"><h2 class="g">${t}</h2><button class="btn sm" data-a="close">Close</button></div>${b}`;if(!d.open)d.showModal()}
function confirmBox(t,b,yes,f){sheet(t,`<p>${b}</p><div class="bar"><button class="btn go" data-a="yes">${yes}</button><button class="btn" data-a="close">Cancel</button></div>`);confirmBox.f=f}

/* ---------- the week that was ---------- */
const WR=/ injury, | is back from the injured list/,SG=/ signed |^Trade: | released | called up | drafted | retired/;
function newsRow(x){return`<div class="row">${x.t&&T(x.t)?logo(x.t,"s"):""}<span class="g">${esc(x.x)}</span></div>`}
const block=(t,L,n)=>L.length?`<section><h3>${t}</h3><div class="box">${L.slice(0,n||8).join("")}</div>${L.length>(n||8)?`<p class="mut" style="margin-top:6px">${L.length-(n||8)} more on the Recaps tab.</p>`:""}</section>`:"";
function stars(){ // your best over these games, from their box scores
  const h={},q={};for(const g of S.wk.games)for(const id in g.box){const p=PL(id),b=g.box[id];if(!p||p.t!==me())continue;const o=(M.isP(p)?q:h)[id]=(M.isP(p)?q:h)[id]||{p};for(const k in b)o[k]=(o[k]||0)+b[k]}
  const H=Object.values(h).filter(x=>x.ab).sort((a,b)=>(b.h+b.hr*3+b.rbi+b.bb*.6)-(a.h+a.hr*3+a.rbi+a.bb*.6)).slice(0,3),P=Object.values(q).filter(x=>x.o>8).sort((a,b)=>(b.o/3+b.k*.5-b.er*2.5)-(a.o/3+a.k*.5-a.er*2.5)).slice(0,2);
  return[...H.map(x=>`<div class="row"><span class="g">${pn(x.p)}</span><span class="num">${x.h} for ${x.ab}${x.hr?`, ${x.hr} HR`:""}${x.rbi?`, ${x.rbi} RBI`:""}</span></div>`),...P.map(x=>`<div class="row"><span class="g">${pn(x.p)}</span><span class="num">${ip(x.o)} IP, ${x.er} ER, ${x.k} K</span></div>`)];
}
function week(o){ // o.go plays the arrival, o.why says what stopped the week
  o=o||{};const w=S.wk,d=$("#dlg"),id=me();if(!w)return;let h="",t,sub,was="",nx="";
  const same=!o.go&&d.open&&d.classList.contains("wk"),y=same?d.scrollTop:0;
  if(w.off){
    t=`Week ${w.week}`;was=w.week>1&&!w.skip?`Week ${w.week-1}`:"";sub=w.skip?`The rest of the ${S.year} winter`:`${S.year} offseason, week ${w.week} of ${M.R.faWeeks}`;
    const sg=w.news.filter(x=>/ signed /.test(x.x)),mine=sg.filter(x=>x.t===id),rest=w.news.filter(x=>!sg.includes(x)&&(x.t===id||/^Trade: /.test(x.x))),left=M.pool(S).slice().sort((a,b)=>b.ovr-a.ovr).slice(0,6);
    h=`${w.ans.length?`<section><h3>Your offers</h3><div class="box">${w.ans.map(r=>`<div class="row"><span class="g"><b>${esc(r.n)}</b> ${r.won?'<span class="good">signed with you</span>':PL(r.id)&&PL(r.id).t?`chose the ${T(PL(r.id).t).name}`:r.low?"wants more than that":"is still thinking"}</span>${r.rival&&!r.won?`<small>Best other offer: ${r.rival.yrs} yr, ${$m(r.rival.aav)} a year</small>`:""}</div>`).join("")}</div></section>`:""}
      <div class="wkc">${block("Signings",mine.concat(sg.filter(x=>!mine.includes(x))).map(newsRow),10)||'<section><h3>Signings</h3><div class="box"><p class="mut">No big names signed this week.</p></div></section>'}<div>${block("Trades and moves",rest.map(newsRow))}
      ${left.length?`<section><h3>Best players left</h3><div class="box">${left.map(p=>`<div class="row"><span class="g">${pn(p)}</span><small class="num">${$m(M.minAsk(S,p).aav)} a year</small>${ov(p.ovr)}</div>`).join("")}</div></section>`:""}</div></div>`;
    if(S.phase==="off"&&S.week<M.R.faWeeks)nx="Play the next week";
  }else{
    const n=w.to-w.from,k=Math.ceil(w.to/7),R=S.teams[id],L=M.standings(S,T(id).lg,T(id).div),pl=L.findIndex(x=>x.id===id)+1,ww=R.w-w.w,wl=R.l-w.l,long=n>7,gb=((L[0].w-R.w+R.l-L[0].l)/2);
    t=long?"The stretch":`Week ${k}`;was=!long&&k>1?`Week ${k-1}`:"";sub=`${date(w.from)} to ${date(Math.max(w.from,w.to-1))}, games ${w.from+1} to ${w.to}`;
    const nw=S.news.filter(x=>x.y===w.y&&x.d!=null&&x.d>=w.from&&x.d<=w.to),inj=nw.filter(x=>WR.test(x.x)).sort((a,b)=>(b.t===id)-(a.t===id)),mv=nw.filter(x=>SG.test(x.x)&&!WR.test(x.x)),days=[...new Set(w.all.map(x=>x[0]))].slice(-7);if(!days.includes(ui.wkd))ui.wkd=days[days.length-1];
    h=`<div class="wkr"><div><b class="${ww>=wl?"good":"bad"}">${ww}–${wl}</b><span>${long?"over the stretch":"this week"}</span></div><div><b>${R.w}–${R.l}</b><span>on the season</span></div><div><b>${ord(pl)}</b><span>${pl<w.pl?`up from ${ord(w.pl)}`:pl>w.pl?`down from ${ord(w.pl)}`:`in the ${T(id).lg} ${T(id).div}`}</span></div><div><b>${pl===1?(()=>{const g=(R.w-L[1].w+L[1].l-R.l)/2;return g?`+${g}`:"Tied"})():gb?gb:"Tied"}</b><span>${pl===1?(L[1].w===R.w&&L[1].l===R.l?"for the lead":"games ahead"):gb?"games back":"for the lead"}</span></div></div>
     <section><h3>${long?"Your last seven games":"Your games"}</h3><ol class="wkg">${w.games.map((g,i)=>{const hm=g.h===id,o=hm?g.v:g.h,us=g.score[hm?1:0],th=g.score[hm?0:1];return`<li style="--i:${i}" class="${us>th?"w":"l"}"><small>${date(g.day,"short")}</small>${logo(o)}<span>${hm?"vs":"at"} ${T(o).name}</span><b>${us>th?"W":"L"} ${us}–${th}</b><button class="btn sm" data-a="wkbox" data-k="${i}" aria-label="Box score, ${T(o).name}, ${date(g.day)}">Box score</button></li>`}).join("")}</ol></section>
     <div class="wkc"><div>${block("Your best players",stars())}${block("Injuries",inj.map(newsRow),7)||'<section><h3>Injuries</h3><div class="box"><p class="mut">No one of note got hurt.</p></div></section>'}</div><div><section><h3>Standings</h3><div class="box" style="padding:4px 10px">${standTable(T(id).lg,T(id).div)}</div></section>${block("Signings and moves",mv.map(newsRow),7)}</div></div>
     <section><h3>Around the league</h3><div class="bar" style="margin:8px 0">${seg("wkd",days.map(x=>[x,date(x,"short")]),ui.wkd)}</div><div class="wks">${w.all.filter(x=>x[0]===ui.wkd).map(([dy,v,hm,a,b])=>{const has=v===id||hm===id?w.games.some(g=>g.day===dy):M.BOXES[dy+v],one=(t,s,x)=>`<span class="${s>x?"win":""}">${logo(t,"s")}${T(t).name}<b>${s}</b></span>`;return`<button data-a="wkbox" data-d="${dy}" data-v="${v}" ${has?"":"disabled"} aria-label="${T(v).name} ${a}, ${T(hm).name} ${b}${has?". Box score":""}">${one(v,a,b)}${one(hm,b,a)}</button>`}).join("")}</div><p class="mut" style="margin-top:6px">${Object.keys(M.BOXES).length?"Pick a game for its box score.":"Your own box scores are saved. Other teams' last until you close or reload the page."}</p></section>`;
    if(S.phase==="season"&&S.day<M.R.games&&!(S.dr&&!S.drafted))nx="Sim the next week";
  }
  const why=o.why||(S.phase==="season"&&M.mustFix(S))||(S.dr&&!S.drafted&&S.phase==="season"?"It's draft day. Your pick is next.":"");if(why)nx="";
  d.className="wk"+(o.go?" go":"");d.setAttribute("aria-label",`${t} summary`);
  d.innerHTML=`<header class="wkh">${logo(id)}<div class="g"><h2>${was&&o.go?`<s aria-hidden="true">${was}</s>`:""}<span>${t}</span></h2><p>${sub}</p></div><button class="btn sm" data-a="close">Close</button></header>${why?`<p class="verdict n">${esc(why)}</p>`:""}${h}<footer class="wkf"><button class="btn" data-a="close">${why&&/draft/.test(why)?"Go to the draft":"Back to your team"}</button>${nx?`<button class="btn go" data-a="wknext">${nx}</button>`:""}</footer>`;
  if(!d.open)d.showModal();d.scrollTop=y;const b=!same&&$(".wkf .btn:last-child",d);if(b)b.focus({preventScroll:true});
}

/* ---------- playing days ---------- */
/* games played one at a time join the week that's open; a full week gets its summary */
function openWeek(){const w=S.wk;if(!w||w.off||w.to-w.from>=7)M.newWeek(S)}
const weekDone=()=>S.phase==="season"&&S.wk&&!S.wk.off&&S.wk.to-S.wk.from===7;
/* the draft opens as soon as its day comes, up to your first pick */
function draftDue(){if(S.phase==="season"&&S.day>=S.draftDay&&!S.drafted&&!S.dr){M.openDraft(S);while(S.dr.k<S.dr.order.length&&S.dr.order[S.dr.k]!==S.team)M.cpuPick(S);ui.tab="draft"}}
function play(n){
  if(ui.busy)return;const stop=S.day<S.draftDay&&!S.drafted?S.draftDay:S.day<S.deadline-1?S.deadline-1:M.R.games,to=Math.min(stop,S.day+n);ui.busy=true;const big=n>=7,d0=S.day;if(big)M.newWeek(S);else openWeek();
  const step=()=>{
    const t0=performance.now();let why=null;
    while(S.day<to&&performance.now()-t0<60){why=M.mustFix(S);if(why)break;M.playDay(S)}
    if(why||S.day>=to){ui.busy=false;if(!why)draftDue();
      save();draw();if(why){ui.tab="roster";draw();toast(why,true)}else if(S.day===S.deadline-1)toast("Trades close after the next game.");
      if(S.day>d0&&(big||weekDone()))week({go:1,why});return}
    const b=$(".dock .g b");if(b)b.textContent=`${date(S.day)}, ${S.day} of ${M.R.games} games played`;document.querySelectorAll(".dock .btn").forEach(x=>x.disabled=true);setTimeout(step,0)};
  step();
}
const A={ // every button's job
  close(e){const d=$("#dlg");if(e&&ui.wkcard){ui.wkcard=0;week();return}ui.wkcard=0;d.close()},yes(){$("#dlg").close();const f=confirmBox.f;confirmBox.f=null;if(f)f()},
  file(){sheet("League file",`<p class="mut">Your league saves itself in this browser. A file lets you move it to another device.</p><div class="bar"><button class="btn" data-a="dl">Save file</button><label class="btn" style="display:inline-grid;place-items:center">Load file<input type="file" id="load" accept=".json" class="sr"></label><button class="btn" data-a="newlg">Start a new league</button></div><p class="mut">Ratings from ${esc(D.show.src)}. Teams, contracts and projections as of ${esc(D.asof)}, from FanGraphs. Free agents from Baseball America and ESPN. Logos belong to their teams and MLB.</p>`)},
  dl(){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:"application/json"}));a.download=`mlb-gm-${S.team.toLowerCase()}-${S.year}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)},
  newlg(){confirmBox("Start a new league?","This league will be erased from this browser. Save a file first if you want to keep it.","Erase and start over",()=>{localStorage.removeItem(KEY);S=null;ui.start.team=null;draw();window.scrollTo(0,0)})},
  faweek(){act(()=>{winter(()=>M.faWeek(S));if(S.wk.ans.length)ui.tab="fa"});week({go:1})},
  skipfa(){act(()=>winter(()=>{let r=[];while(S.week<M.R.faWeeks)r=r.concat(M.faWeek(S).filter(x=>x.won||PL(x.id)&&PL(x.id).t));return r},1));week({go:1})},
  week(){week()},wknext(){const off=S.wk.off;A.close();window.scrollTo(0,0);if(off)A.faweek();else play(7)},
  wkbox(e){const x=e.dataset,g=x.k!=null?S.wk.games[+x.k]:S.wk.games.find(g=>g.day===+x.d&&g.v===x.v)||M.BOXES[x.d+x.v];if(!g)return;ui.wky=$("#dlg").scrollTop;A.close();MLBLIVE.view(g,"wk")},
  open(){if(optsDue().length){ui.tab="keep";draw();return toast("Decide on your options first.",true)}const w=M.mustFix(S);if(w){ui.tab="roster";draw();return toast(w,true)}act(()=>{M.startSeason(S);ui.tab=""});window.scrollTo(0,0)},
  play(e){play(+e.dataset.n)},
  po(){act(()=>{M.startPlayoffs(S);ui.tab=""});window.scrollTo(0,0)},
  pog(){act(()=>M.playRound(S,true))},por(){act(()=>M.playRound(S))},
  next(){act(()=>{M.nextYear(S);ui.tab="";ui.trade={with:null,out:[],in:[]}});window.scrollTo(0,0)},
  lookstep(e){const L=Object.keys(S.teams).sort((a,b)=>full(a)<full(b)?-1:1),i=L.indexOf(ui.look||me());ui.look=L[(i+ +e.dataset.n+30)%30];draw();const b=$(`[data-a="lookstep"][data-n="${e.dataset.n}"]`);if(b)b.focus({preventScroll:true});window.scrollTo(0,0)},
  lookpick(){sheet("Look at a team",`<div class="divs" style="margin-top:0;gap:14px 20px">${["AL","NL"].flatMap(l=>["East","Central","West"].map(d=>`<div><h3>${l==="AL"?"American":"National"} League ${d}</h3>${M.standings(S,l,d).map(t=>`<button class="tm" data-a="look" data-id="${t.id}">${logo(t.id)}<span class="g"><b>${esc(full(t.id))}</b><small>${t.id===me()?"Your team":S.phase==="off"?$m(M.payroll(S,t.id))+" payroll":`${t.w}–${t.l}`}</small></span></button>`).join("")}</div>`)).join("")}</div>`)},
  look(e){ui.look=e.dataset.id;A.close();draw();window.scrollTo(0,0)},lookback(){ui.look=null;draw();window.scrollTo(0,0)},
  lookdeal(){if(ui.trade.with!==ui.look)ui.trade.in=[];ui.trade.with=ui.look;ui.look=null;ui.tab="trade";draw();window.scrollTo(0,0)},
  npos(e){const k=e.dataset.pos;if(ui.tab==="fa")ui.fa.pos=!k||ui.fa.pos===k?"All":k;else ui.at=ui.at===k?"":k;draw()},
  kpos(e){const k=e.dataset.pos;ui.keep.pos=ui.keep.pos===k?"":k;draw()},
  letgo(e){act(()=>{if(!S.mark||S.mark.y!==S.year)S.mark={y:S.year,m:{}};S.mark.m[e.dataset.id]="go"})},undo(e){act(()=>{delete S.mark.m[e.dataset.id]})},
  optyes(e){act(()=>{const p=PL(e.dataset.id);delete p.opt;delete p.c[0].o})},
  optno(e){act(()=>{const p=PL(e.dataset.id);delete p.opt;p.c=[];if(p.svc>=M.R.faYears){p.from=p.t;p.t=null;S.left.push({id:p.id,t:me(),why:"had an option declined"})}else M.settle(S,p);S.teams[me()].lineup=null})},
  findfa(e){ui.tab="fa";ui.look=null;ui.fa={pos:e.dataset.pos,q:""};draw();window.scrollTo(0,0)},
  auto(){act(()=>{const t=S.teams[me()];t.want=t.rotWant=t.penWant=t.lineup=null})},
  offer(e){const p=PL(e.dataset.id),yrs=+$("#oy").value,aav=M.r1(+$("#oa").value);if(!(aav>=.8))return toast("Enter a yearly amount.",true);const out=Object.entries(S.offers).filter(([k])=>k!==p.id).reduce((n,[,o])=>n+o.aav,0),bad=M.canAdd(S,me(),aav);if(bad)return toast(bad,true);
    act(()=>{S.offers[p.id]={yrs,aav};A.close()});toast(out+aav>M.room(S,me())?`Offer sent. You can't afford all your offers at once, so the best players get first call.`:`Offer sent to ${p.n}. He'll answer when you play the week.`)},
  unoffer(e){act(()=>{delete S.offers[e.dataset.id]})},
  signnow(e){const p=PL(e.dataset.id),k=M.minAsk(S,p),bad=M.canAdd(S,me(),k.aav);if(bad)return toast(bad,true);act(()=>{M.sign(S,p,me(),k.yrs,k.aav);S.teams[me()].lineup=null;M.log(S,`${p.n} signed with the ${T(me()).name}.`,me());A.close()});toast(`${p.n} is yours.`)},
  ext(e){const p=PL(e.dataset.id);act(()=>{M.extend(S,p,+e.dataset.y);A.close()});toast(`${p.n} is signed through ${p.c[p.c.length-1].y}.`)},
  up(e){const p=PL(e.dataset.id),bad=act(()=>M.callUp(S,p));if($("#dlg").open)A.close();toast(bad||`${p.n} is on the big league roster.`,!!bad)},
  down(e){const p=PL(e.dataset.id),bad=act(()=>M.sendDown(S,p));A.close();toast(bad||`${p.n} went to the minors.`,!!bad)},
  rel(e){const p=PL(e.dataset.id),owed=p.c.filter(c=>c.y>=S.year&&c.o!=="C"&&!c.k).reduce((n,c)=>n+c.s,0);confirmBox(`Release ${esc(p.n)}?`,owed?`You still owe him ${$m(owed)}, and it stays on your payroll.`:"You won't owe him anything more.","Release him",()=>{act(()=>M.release(S,p));toast(`${p.n} was released.`)})},
  totrade(e){const p=PL(e.dataset.id);if(!ui.trade.out.includes(p.id))ui.trade.out.push(p.id);ui.trade.shop=null;ui.tab="trade";ui.look=null;A.close();draw();window.scrollTo(0,0)},
  askfor(e){const p=PL(e.dataset.id);if(ui.trade.with!==p.t)ui.trade.in=[];ui.trade.with=p.t;ui.trade.fin=p.mlb?"mlb":"farm";if(!ui.trade.in.includes(p.id))ui.trade.in.push(p.id);ui.trade.shop=null;ui.tab="trade";ui.look=null;A.close();draw();window.scrollTo(0,0)},
  untr(e){const L=ui.trade[e.dataset.k];L.splice(L.indexOf(e.dataset.id),1);draw()},cleartr(){ui.trade.out=[];ui.trade.in=[];ui.trade.shop=null;draw()},
  shop(){const p=PL(ui.trade.out[0]);ui.trade.shop={n:p.n,id:p.id,L:M.shopPlayer(S,p)};draw()},
  useoffer(e){const o=ui.trade.shop.L[+e.dataset.i];ui.trade.with=o.id;ui.trade.out=[ui.trade.shop.id];ui.trade.in=o.inn.slice();draw();window.scrollTo(0,0)},
  trade(){const t=ui.trade,out=t.out.map(PL),inn=t.in.map(PL),w=t.with;if(M.tradeCheck(S,me(),w,out,inn)||!M.tradeView(S,w,out,inn).ok)return;act(()=>{M.doTrade(S,me(),w,out,inn);t.out=[];t.in=[];t.shop=null});toast(`Done. The ${T(w).name} accepted.`)},
  draft(e){act(()=>{M.draftPick(S,+e.dataset.i);toMine()})},autopick(){act(()=>{M.cpuPick(S);toMine()})},tomine(){act(toMine)},
  finishdraft(){act(()=>{while(!S.drafted)M.cpuPick(S)})},
  box(){MLBLIVE.view(S.lastGame)},
  live(){const w=S.phase==="season"&&M.mustFix(S);if(w){ui.tab="roster";draw();return toast(w,true)}MLBLIVE.play()}
};
function winter(f,skip){const top=S.news[0],ans=f(),i=S.news.indexOf(top);S.wk={off:1,skip:skip||0,week:S.week,ans,news:S.news.slice(0,i<0?S.news.length:i)}}
function toMine(){while(!S.drafted&&S.dr.order[S.dr.k]!==me())M.cpuPick(S)}

/* ---------- clicks ---------- */
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b||b.disabled)return;const d=b.dataset;
  if(d.pick){ui.start.team=d.pick;const y=scrollY;draw();scrollTo(0,y);return}
  if(b.id==="begin"){S=M.newLeague(D,{seed:Date.now()%2147483647,team:ui.start.team,rules:ui.start.rules});ui.tab="";save();draw();window.scrollTo(0,0);return}
  if(ui.busy)return;
  if(d.tab){ui.tab=d.tab;ui.look=null;draw();window.scrollTo(0,0);return}
  if(d.p){card(d.p);return}
  if(d.sort){const s=ui.sort[d.sort],i=+d.i;ui.sort[d.sort]=[i,s&&s[0]===i?-s[1]:i===0?1:-1];draw();return}
  if(d.seg){const k=d.seg,v=d.v;if(k==="trout")ui.trade.fout=v;else if(k==="trin")ui.trade.fin=v;else if(k==="kside"){ui.keep.side=v;ui.keep.pos=""}else if(k==="wkd"){ui.wkd=+v;week();return}else ui[k]=v;draw();return}
  if(d.a&&A[d.a])A[d.a](b);
});
document.addEventListener("change",e=>{
  const t=e.target,d=t.dataset;
  if(t.name==="rules"){ui.start.rules=t.value;return}
  if(t.id==="load"){const f=t.files[0];if(f)f.text().then(x=>{const o=JSON.parse(x);if(!o.teams||!o.players||!o.meta||!o.meta.NYY)throw 0;S=o;ui.look=null;ui.trade={with:null,out:[],in:[]};if($("#dlg").open)$("#dlg").close();ui.tab="";save();draw()}).catch(()=>toast("That isn't an MLB league file.",true));return}
  if(t.id==="ks"){ui.keep.sort=t.value;draw();$("#ks").focus();return}
  if(t.id==="tw"){ui.trade.with=t.value;ui.trade.in=[];draw();return}
  if(d.tr){const L=ui.trade[d.tr];if(t.checked)L.push(t.value);else L.splice(L.indexOf(t.value),1);if(d.tr==="out")ui.trade.shop=null;draw();const n=$(`[data-tr="${d.tr}"][value="${t.value}"]`);if(n)n.focus({preventScroll:true});return}
});
/* ---------- dragging on the depth chart ----------
   A mouse drags past a few pixels. A finger presses and holds first, or uses the handle in the list, so the page still scrolls. */
let G=null,dropped=0;
function spot(x,y){
  const e=document.elementFromPoint(x,y),s=e&&e.closest(".ds,.dc");if(!s)return null;
  const L=[...s.querySelectorAll("[data-pid]")],off=+s.dataset.off||0;let at=L.findIndex(c=>{const r=c.getBoundingClientRect();return y<r.top+r.height/2}),row=null;if(at<0)at=L.length;
  if(s.classList.contains("dc"))row=L[at]||null;
  return{s,q:s.dataset.q,row,at:s.dataset.at!=null?+s.dataset.at:at+off};
}
const unmark=()=>document.querySelectorAll(".at,.ins").forEach(e=>e.classList.remove("at","ins"));
function lift(x,y){
  const p=PL(G.id),g=document.createElement("div");g.className="ghost";g.textContent=p.n;document.body.append(g);G.g=g;G.on=true;G.el.classList.add("held");
  const M_=M.isP(p);document.querySelectorAll(".ds,.dc").forEach(s=>{const q=s.dataset.q,arm=q==="SP"||q==="RP";s.classList.toggle("no",M_!==arm||(M_?q==="SP"&&!p.pos.includes("SP"):M.atPos(p,q)>=99))});
  G.sc=setInterval(()=>{const d=G.y<90?-14:G.y>innerHeight-120?14:0;if(d){scrollBy(0,d);drag(G.x,G.y)}},30);drag(x,y);
}
function drag(x,y){G.x=x;G.y=y;G.g.style.transform=`translate(${x+10}px,${y-30}px)`;unmark();const t=G.t=spot(x,y);if(t){t.s.classList.add("at");if(t.row)t.row.classList.add("ins")}}
function drop(ok){
  const d=G;if(!d)return;G=null;clearTimeout(d.w);clearInterval(d.sc);if(!d.on)return;
  dropped=Date.now();d.g.remove();unmark();d.el.classList.remove("held");document.querySelectorAll(".no").forEach(e=>e.classList.remove("no"));if(ok&&d.t)put(d.id,d.t.q,d.t.at);
}
document.addEventListener("pointerdown",e=>{
  const c=e.target.closest(".dstage [data-pid],.dr[data-pid]");if(!c||e.button>0||G)return;const grip=e.target.closest(".grip");
  G={id:c.dataset.pid,el:c,x:e.clientX,y:e.clientY,touch:e.pointerType!=="mouse"&&!grip};
  if(G.touch)G.w=setTimeout(()=>{if(G&&!G.on){lift(G.x,G.y);if(navigator.vibrate)navigator.vibrate(15)}},380);
});
document.addEventListener("pointermove",e=>{if(!G)return;if(G.on)return drag(e.clientX,e.clientY);if(Math.hypot(e.clientX-G.x,e.clientY-G.y)<7)return;if(G.touch){clearTimeout(G.w);G=null}else lift(e.clientX,e.clientY)});
document.addEventListener("pointerup",()=>drop(true));document.addEventListener("pointercancel",()=>drop(false));
document.addEventListener("touchmove",e=>{if(G&&(G.on||!G.touch))e.preventDefault()},{passive:false});
document.addEventListener("contextmenu",e=>{if(G)e.preventDefault()});document.addEventListener("dragstart",e=>{if(G)e.preventDefault()});
document.addEventListener("click",e=>{if(Date.now()-dropped<350){e.preventDefault();e.stopPropagation()}},true);
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&G)return drop(false);const g=e.target.closest&&e.target.closest("[data-grip]");if(!g||!/^Arrow/.test(e.key))return;e.preventDefault();
  const id=g.dataset.grip,p=PL(id),q=g.dataset.q,i=+g.dataset.i,v={ArrowUp:-1,ArrowDown:2}[e.key];
  if(v){if(i+v>=0)put(id,q,i+v)}else{const L=M.isP(p)?["SP","RP"]:M.POS.filter(k=>k===q||M.atPos(p,k)<99),n=L.length,k=L[(L.indexOf(q)+(e.key==="ArrowRight"?1:-1)+n)%n];if(k!==q)put(id,k,0)}
  const b=$(`[data-grip="${id}"]`);if(b)b.focus();
});
document.addEventListener("input",e=>{if("q"in e.target.dataset){ui.fa.q=e.target.value;const c=e.target.selectionStart;draw();const n=$("[data-q]");n.focus();n.setSelectionRange(c,c)}});
$("#dlg").addEventListener("click",e=>{if(e.target===e.currentTarget)e.currentTarget.close()});
$("#dlg").addEventListener("close",()=>{ui.wkcard=0});
try{const x=localStorage.getItem(KEY);if(x)S=JSON.parse(x)}catch(e){S=null}
window.MLBGM={get S(){return S},ui,draw,esc,logo,ov,lum,mix,con,inkOn,accent,team:()=>S&&S.team,
  status:()=>S&&`the ${T(me()).name}: ${S.phase==="off"?`${S.year} offseason`:S.phase==="season"?`${S.year} season, ${S.teams[me()].w}–${S.teams[me()].l}`:S.phase==="playoffs"?`${S.year} playoffs`:`${S.year} is over`}`,
  save,closed(from){draw();if(from==="wk"){week();$("#dlg").scrollTop=ui.wky||0}else if(ui.wkdue)week({go:1});ui.wkdue=0},
  /* a watched game is over: play the rest of the day around it */
  settle(g){delete S.live;if(S.phase==="season"){openWeek();M.playDay(S,g);draftDue();ui.wkdue=weekDone()}else M.playRound(S,true,g);save()},
  suggest(id){if(!S)ui.start.team=id}};
})();
