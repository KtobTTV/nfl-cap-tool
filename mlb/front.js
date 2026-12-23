/* My GM: MLB. The front page: every team's real players and contracts, on a diamond or in a list, and every player in one table.
   It only reads data.js. The game itself is app.js, opened with #gm. Addresses: #NYY is a team, #players the table. */
(function(){
"use strict";
const M=MLB,D=MLB_DATA,G=MLBGM,KEY="mlb-front",$=(s,e)=>(e||document).querySelector(s),F=$("#front"),A=$("#app"),dlg=$("#fdlg");
const {esc,logo}=G,Y0=D.year,YEARS=[0,1,2,3,4].map(i=>Y0+i),IDS=Object.keys(D.teams).sort((a,b)=>nameOf(a)<nameOf(b)?-1:1);
const L=M.newLeague(D,{seed:1,team:IDS[0]}),ALL=Object.values(L.players).filter(p=>p.mlb),SIGNED=ALL.filter(p=>p.t),RAW={};
D.players.forEach(o=>{RAW[o.n+"|"+(o.t||"")]=o});
/* free agents from the published lists. The rest of the game's open market is guesswork, so it stays off this page */
const OPEN=ALL.filter(p=>!p.t&&RAW[p.n+"|"]&&RAW[p.n+"|"].w!=null).sort((a,b)=>b.ovr-a.ovr);
const WIDE=matchMedia("(min-width:700px)"),LINE=M.lineOf(Y0)[0];
let ui={t:"NYY",y:Y0,side:"field",view:"field",hl:"",all:false,menu:false,pl:{q:"",pos:"",t:"",sort:"pay",dir:-1,n:60}};
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&D.teams[s.t])Object.assign(ui,{t:s.t,view:s.view==="list"?"list":"field"})}catch(e){}

function nameOf(id){return(D.teams[id].city+" "+D.teams[id].name).trim()}
const money=x=>(x<0?"−$":"$")+(Math.abs(x)>=1000?(Math.abs(x)/1000).toFixed(2)+"B":Math.abs(x).toFixed(1)+"M");
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const isP=M.isP,team=id=>SIGNED.filter(p=>p.t===id);

/* ---------- one player's deal ---------- */
const at=(p,y)=>p.c.find(c=>c.y===y);
/* the last season he belongs to the team: guaranteed years, or the rest of his six years of service */
const thru=p=>Math.max(0,...p.c.filter(c=>!c.o).map(c=>c.y),p.svc<M.R.faYears?Y0+Math.ceil(M.R.faYears-p.svc-.001)-1:0);
const held=(p,y)=>!!at(p,y)||thru(p)>=y;
const pay=(p,y)=>{const c=at(p,y);return c?c.s:0};
const last=p=>Math.max(thru(p),...p.c.map(c=>c.y));
const arbIn=(p,y)=>p.svc+(y-Y0)>=M.R.arbYears;
function word(p,y){ // the short label beside the money, and what it means
  const c=at(p,y);
  if(!c)return held(p,y)?arbIn(p,y)?["ARB","Salary to be set in arbitration"]:["MIN","Near the league minimum, not set yet"]:null;
  return c.k==="a"?["ARB","Arbitration, estimated"]:c.k==="m"?["MIN","League minimum, not set yet"]:c.o==="P"?["OPT","Player option"]:c.o?["OPT","Club, mutual or vesting option"]:null;
}
const amt=(p,y)=>at(p,y)?money(pay(p,y)):held(p,y)?"Not set":"–";
const tag=(p,y)=>{const w=word(p,y);return w?`<i title="${w[1]}">${w[0]}</i>`:""};
const until=p=>{const t=thru(p),o=p.c.filter(c=>c.o&&c.y>t).map(c=>c.y);return(t?`through ${t}`:"")+(o.length?`${t?", ":""}option for ${o.join(" and ")}`:"")};
const sure=p=>p.c.filter(c=>c.o!=="C"); // a player option is his to take, so it counts
const avg=p=>{const g=sure(p).length?sure(p):p.c;return g.length?sum(g,c=>c.s)/g.length:0};
const HL=[["exp","Free agents next","#ff8f8f",(p,y)=>last(p)===y],["top","Top 10 salaries","#ffd166",(p,y,T)=>T.has(p)],["arb","Arbitration","#6fd3ff",(p,y)=>{const w=word(p,y);return!!w&&w[0]==="ARB"}],
  ["min","League minimum","#c3a6ff",(p,y)=>{const w=word(p,y);return!!w&&w[0]==="MIN"}],["opt","Option year","#ffb26b",(p,y)=>{const c=at(p,y);return!!c&&!!c.o}],["long","Signed five more years","#7ee0a1",(p,y)=>!!at(p,y+4)]];
const topOf=(P,y,n)=>new Set(P.filter(p=>pay(p,y)>0).sort((a,b)=>pay(b,y)-pay(a,y)).slice(0,n));

/* ---------- a team's money ---------- */
function books(id,y){
  const P=team(id).filter(p=>held(p,y));
  if(y===Y0){const pay=M.payroll(L,id,y),h=p=>M.taxHit(p,y),s=f=>sum(P.filter(f),h),a=s(p=>!isP(p)),b=s(p=>p.pos[0]==="SP"),c=s(p=>p.pos[0]==="RP");
    return{P,total:pay,parts:[["Hitters",a],["Starting pitchers",b],["Relievers",c],["Benefits, buyouts and other charges",Math.max(0,pay-a-b-c)]]}}
  const s=f=>sum(P.filter(f),p=>pay(p,y));
  return{P,total:sum(P,p=>pay(p,y)),parts:[["Hitters",s(p=>!isP(p))],["Starting pitchers",s(p=>p.pos[0]==="SP")],["Relievers",s(p=>p.pos[0]==="RP")]]};
}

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
function theme(){
  const t=D.teams[ui.t],a=accent(t),s=F.style;let x=a;for(let k=0;con(x,"#151c26")<4.6&&k<1;k+=.05)x=mix(a,k);
  for(const[k,v]of[["--c1",t.c1],["--c2",t.c2],["--ink1",inkOn(t.c1)],["--acc",a],["--acc-ink",inkOn(a)],["--acc-text",x]])s.setProperty(k,v);
}

/* ---------- the field ---------- */
const SHIRT="M20 5 L7 11 L1 29 L12 33 L14 27 L14 58 L50 58 L50 27 L52 33 L63 29 L57 11 L44 5 C42 13 22 13 20 5 Z";
/* where each spot goes: left and top in percent, on a wide screen and on a phone */
const SPOTS={CF:[50,4,50,3],LF:[21,16,14,12],RF:[79,16,86,12],SS:[35,29,30.5,37],"2B":[65,29,69.5,37],"3B":[20,47,11,62],"1B":[80,47,89,62],SP:[50,46,50,52],C:[50,71,39,73],DH:[65,71,66,77]};
function short(p,P){const w=p.n.replace(/ (Jr\.|Sr\.|II|III|IV)$/,"").split(" "),l=w.slice(1).join(" ")||w[0];return P.some(q=>q!==p&&q.n.replace(/ (Jr\.|Sr\.|II|III|IV)$/,"").split(" ").slice(1).join(" ")===l)?w[0][0]+". "+l:l}
function depth(P,id){ // the likely lineup by rating, then everyone else behind the spot he plays most
  const H=P.filter(p=>!isP(p)),sub=Object.assign({},L,{players:Object.fromEntries(H.map(p=>[p.id,p]))}),best=M.bestLineup(sub,id),d={},used=new Set();
  for(const q in SPOTS)d[q]=[];
  for(const q in best)if(best[q]){d[q].push(best[q]);used.add(best[q])}
  H.filter(p=>!used.has(p)).sort((a,b)=>b.ovr-a.ovr).forEach(p=>{const o=p.pos.filter(q=>d[q]&&q!=="DH"),q=o.sort((a,b)=>d[a].length-d[b].length||p.pos.indexOf(a)-p.pos.indexOf(b))[0]||"DH";d[q].push(p)});
  const s=arms(P);d.SP=s.rot.slice(0,1);return d;
}
function arms(P){
  const a=P.filter(isP).sort((x,y)=>y.ovr-x.ovr),sp=a.filter(p=>p.pos[0]==="SP"),rp=a.filter(p=>p.pos[0]==="RP");return{rot:sp.slice(0,5),xs:sp.slice(5),pen:rp.slice(0,8),xr:rp.slice(8)};
}
function chip(p,P,bk,lit){
  const f=HL.find(h=>h[0]===ui.hl),on=!f||lit.has(p);
  return`<button class="f-pl ${bk?"bk":""} ${f?on?"f-lit":"f-dim":""}" ${f?`style="--hl:${f[2]}"`:""} data-x="player" data-v="${p.id}" aria-label="${esc(p.n)}, ${p.pos[0]}, ${amt(p,ui.y)} in ${ui.y}. Open his contract"><b>${esc(short(p,P))}</b><em>${tag(p,ui.y)}${at(p,ui.y)?amt(p,ui.y):""}</em></button>`;
}
function slot(label,list,x,y,P,lit,max){
  const more=list.length-max;
  return`<div class="f-slot ${list.length?"":"open"}" style="left:${x}%;top:${y}%"><svg viewBox="0 0 64 64" aria-hidden="true"><path class="shirt" d="${SHIRT}"/><path class="trim" d="M1 29 L12 33 L14 27 L8 14 Z M63 29 L52 33 L50 27 L56 14 Z"/><text x="32" y="43">${label}</text></svg>
    ${list.slice(0,max).map((p,i)=>chip(p,P,i>0,lit)).join("")||`<div class="f-pl"><b>Open</b><em>&nbsp;</em></div>`}${more>0?`<button class="f-more" data-x="view" data-v="list">${more} more</button>`:""}</div>`;
}
function park(wide){ // home plate, the infield and the fence, drawn to fit either shape
  const W=100,H=wide?72:146,hx=50,hy=wide?62:117,b=wide?19:31,far=wide?44:56,my=hy-b;
  const stripes=Array.from({length:12},(_,i)=>i%2?"":`<rect x="${i*W/12}" y="0" width="${W/12}" height="${H}" fill="#ffffff" opacity=".035"/>`).join("");
  return`<svg class="f-turf" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><rect width="${W}" height="${H}" fill="#0c2c1a"/>
   <path d="${wide?`M${hx} ${hy} L6 18 Q50 -16 94 18 Z`:`M${hx} ${hy} L-6 61 V13 Q50 -11 106 13 V61 Z`}" fill="#15472a" stroke="#6b4527" stroke-width="${wide?1.6:2}"/>${stripes}
   <path d="M${hx} ${hy+4} L${hx-b*1.5} ${hy-b*1.5} A ${b*1.62} ${b*1.62} 0 0 1 ${hx+b*1.5} ${hy-b*1.5} Z" fill="#6b4527" opacity=".78"/>
   <path d="M${hx} ${hy-3} L${hx-b+2} ${hy-b} L${hx} ${hy-2*b+3} L${hx+b-2} ${hy-b} Z" fill="#17502f"/>
   <circle cx="${hx}" cy="${hy}" r="${b*.24}" fill="#6b4527"/><circle cx="${hx}" cy="${my}" r="${b*.17}" fill="#6b4527"/>
   <g stroke="#e9f3ec" stroke-width=".35" opacity=".75" fill="none"><path d="M${hx-far} ${hy-far} L${hx} ${hy} L${hx+far} ${hy-far}"/><path d="M${hx-1.6} ${my} h3.2"/></g>
   <g fill="#f4f7f5">${[[hx-b,my],[hx,hy-2*b],[hx+b,my]].map(([x,y])=>`<path d="M${x} ${y-1.2} l1.2 1.2 l-1.2 1.2 l-1.2 -1.2 Z"/>`).join("")}<path d="M${hx-1.1} ${hy-1} h2.2 v1 l-1.1 1.1 l-1.1 -1.1 Z"/></g></svg>`;
}
function pens(wide,pts){
  const H=wide?58:150;
  return`<svg class="f-turf" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="${H}" fill="#134226"/>${Array.from({length:12},(_,i)=>i%2?"":`<rect x="${i*100/12}" width="${100/12}" height="${H}" fill="#fff" opacity=".035"/>`).join("")}
   ${pts.map(([x,y])=>{const cy=(y*H/100)+(wide?5.5:9.5);return`<ellipse cx="${x}" cy="${cy}" rx="${wide?4.8:10}" ry="${wide?2.6:4}" fill="#6b4527" opacity=".85"/><path d="M${x-1.6} ${cy+1.8} h3.2" stroke="#f4f7f5" stroke-width=".4"/>`}).join("")}</svg>`;
}
function fieldView(P,lit){
  const wide=WIDE.matches;
  if(ui.side==="field"){const d=depth(P,ui.t);
    return`<div class="f-stage"><div class="f-field">${park(wide)}${Object.entries(SPOTS).map(([q,s])=>slot(q,d[q],s[wide?0:2],s[wide?1:3],P,lit,wide?3:3)).join("")}</div></div>`}
  const a=arms(P),row=(n,cols,y,dy)=>Array.from({length:n},(_,i)=>{const r=Math.floor(i/cols),in_=Math.min(cols,n-r*cols);return[(i%cols+.5)*100/in_*(wide?.92:.94)+(wide?4:3),y+r*dy]});
  const r=wide?row(5,5,9,0):row(5,3,5,22),b=wide?row(8,8,58,0):row(8,4,54,24);
  const stack=(top,rest,n)=>top.map((p,i)=>[p].concat(rest.filter((_,j)=>j%n===i)));
  const R=stack(a.rot,a.xs,Math.max(1,a.rot.length)),B=stack(a.pen,a.xr,Math.max(1,a.pen.length));
  return`<div class="f-stage"><div class="f-field pitch">${pens(wide,r.concat(b))}<div class="f-lab" style="top:${wide?2:1.5}%">Rotation</div><div class="f-lab" style="top:${wide?52:50}%">Bullpen</div>${r.map(([x,y],i)=>slot("SP",R[i]||[],x,y,P,lit,wide?4:2)).join("")}${b.map(([x,y],i)=>slot(i?"RP":"CL",B[i]||[],x,y,P,lit,wide?3:2)).join("")}</div></div>`;
}
function listView(P,lit){
  const f=!!ui.hl,g=ui.side==="field"?[["Hitters",P.filter(p=>!isP(p))]]:[["Starting pitchers",P.filter(p=>p.pos[0]==="SP")],["Relievers",P.filter(p=>p.pos[0]==="RP")]],ys=WIDE.matches?YEARS:[0,1,2].map(i=>Math.min(ui.y,YEARS[2])+i);
  return`<div class="f-tw f-list"><table class="f-t"><thead><tr><th class="p">Player</th>${ys.map(y=>`<th class="${y===ui.y?"cur":""}"><button data-x="year" data-v="${y}" aria-pressed="${y===ui.y}">${y}</button></th>`).join("")}</tr></thead><tbody>${g.map(([n,Q])=>{Q=Q.filter(p=>!f||lit.has(p)).sort((a,b)=>pay(b,ui.y)-pay(a,ui.y)||b.ovr-a.ovr);return Q.length?`<tr class="g"><td colspan="${ys.length+1}">${n}<small>${Q.length} players, ${money(sum(Q,p=>pay(p,ui.y)))}</small></td></tr>${Q.map(p=>`<tr><td class="p"><button data-x="player" data-v="${p.id}"><span><b>${esc(p.n)}</b><small>${p.pos.slice(0,3).join(", ")}</small></span></button></td>${ys.map(y=>`<td class="${y===ui.y?"cur":""} ${at(p,y)?"":"no"}">${amt(p,y)}</td>`).join("")}</tr>`).join("")}`:""}).join("")}</tbody></table></div>`;
}

/* ---------- the team page ---------- */
const CHEV='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
function row(p,i,max,meta){return`<button class="f-row" style="--w:${Math.max(2,pay(p,ui.y)/max*100)}%" data-x="player" data-v="${p.id}"><span class="k">${i+1}</span><span><b>${esc(p.n)}</b><small>${meta}</small></span><span class="a">${amt(p,ui.y)}</span><u></u></button>`}
function teamPage(){
  const id=ui.t,t=D.teams[id],y=ui.y,B=books(id,y),P=B.P,T=topOf(P,y,10),h=HL.find(x=>x[0]===ui.hl),lit=new Set(h?P.filter(p=>h[3](p,y,T)):[]);
  const now=y===Y0,left=M.r1(LINE-B.total),gm=G.status(),ends=P.filter(p=>last(p)===y).sort((a,b)=>pay(b,y)-pay(a,y)),tops=[...T],max=tops[0]?pay(tops[0],y):1;
  const rank=IDS.map(k=>[k,books(k,y).total]).sort((a,b)=>b[1]-a[1]),big=Math.max(rank[0][1],now?LINE*1.05:0),cols=[["var(--acc)"],["color-mix(in srgb,var(--acc) 62%,#0f141b)"],["#5b6b80"],["#364254"]],full=now?Math.max(B.total,LINE):Math.max(B.total,1);
  const unset=P.filter(p=>!at(p,y)).length;
  F.innerHTML=`<h1 class="sr">${esc(nameOf(id))} contracts and payroll</h1>
  <div class="f-top f-mid"><button class="f-arrow" data-x="step" data-v="-1" aria-label="Previous team"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
    <div class="f-team"><button class="f-name" data-x="pick" aria-haspopup="dialog" aria-label="${esc(nameOf(id))}, choose another team">${logo(id)}<span><span class="c">${esc(t.city)} </span>${esc(t.name)}</span><i></i></button>
    <div class="f-sub"><span>${t.city?`<span class="s">${esc(t.city)}, </span>`:""}${t.lg} ${t.div}</span><span class="tag">FanGraphs, ${esc(D.asof)}</span></div></div>
    <button class="f-arrow" data-x="step" data-v="1" aria-label="Next team"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
  <nav class="f-hub f-mid" aria-label="More"><a href="#players"><b>Players</b><i class="mut" aria-hidden="true">→</i><span>Search and filter every MLB contract</span></a><a href="#gm"><b>My GM</b><i class="mut" aria-hidden="true">→</i><span>${gm?`Continue with ${esc(gm)}`:"Run a team: sign, trade, draft and play seasons"}</span></a></nav>
  <div class="f-ctl f-mid"><div class="f-seg w" role="group" aria-label="Part of the team">${[["field","Lineup"],["arms","Pitching"]].map(([k,n])=>`<button data-x="side" data-v="${k}" aria-pressed="${ui.side===k}">${n}</button>`).join("")}</div>
    <div class="f-seg v" role="group" aria-label="View"><button data-x="view" data-v="field" aria-pressed="${ui.view==="field"}" aria-label="Field view" title="Field view"><svg viewBox="0 0 24 24"><path d="M12 21L3 12l9-9 9 9z"/><path d="M12 13v-2"/></svg></button><button data-x="view" data-v="list" aria-pressed="${ui.view==="list"}" aria-label="List view" title="List view"><svg viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg></button></div></div>
  <div class="f-cap f-mid"><button class="f-stat" data-x="menu" aria-haspopup="listbox" aria-expanded="${ui.menu}"><span class="y">${y}</span><span class="t"><b>${money(B.total)}</b> ${now?"payroll":`already owed to ${P.length-unset} players`}</span>${now?`<span class="v ${left<0?"f-over":""}">${left<0?`${money(-left)} over the tax line`:`${money(left)} under the tax line`}</span>`:""}${CHEV}</button>
    ${ui.menu?`<div class="f-menu" role="listbox" aria-label="Season">${YEARS.map(z=>{const b=books(id,z);return`<button role="option" data-x="year" data-v="${z}" aria-selected="${z===y}"><b>${z}</b><span>${b.P.filter(p=>at(p,z)).length} players signed</span>${money(b.total)}</button>`}).join("")}<p>${Y0} is the luxury tax payroll, with benefits. Later years add up the salaries already agreed.</p></div>`:""}</div>
  <div class="f-chips c" role="group" aria-label="Highlight players"><span>Highlight</span>${HL.filter(z=>z[0]===ui.hl||P.some(p=>z[3](p,y,T))).map(([k,n,c])=>`<button data-x="hl" data-v="${k}" aria-pressed="${ui.hl===k}" style="--hl:${c}">${k==="exp"?`Free agents after ${y}`:n}</button>`).join("")}</div>
  ${h?`<p class="f-hint" role="status">${lit.size} ${lit.size===1?"player":"players"}, ${money(sum([...lit],p=>pay(p,y)))} in ${y}.</p>`:""}
  ${ui.view==="list"?listView(P,lit):fieldView(P,lit)}
  <div class="f-boxes">
    <section class="f-box full"><div class="f-bh"><h2>Free agents this winter</h2><p>As of the lockout. Asking prices are ESPN's projections.</p></div><div class="f-fa"><p>${gm?`You're running ${esc(gm)}. Pick up where you left off.`:`Take over the <b>${esc(t.name)}</b>: sign free agents, make trades, run the draft and play the ${Y0} season.`}</p><a class="f-go" href="#gm" data-x="gm">${gm?"Open My GM":`Run the ${esc(t.name)}`}</a></div>
      <div class="f-fal">${OPEN.slice(0,12).map(p=>`<button data-x="player" data-v="${p.id}">${esc(p.n)}<small>${p.pos[0]}${p.ask&&p.ask[1]?`, ${money(p.ask[1]/p.ask[0])} a year`:""}</small></button>`).join("")}</div></section>
    <section class="f-box"><div class="f-bh"><h2>Biggest salaries, ${y}</h2><p>Top 10: <b>${money(sum(tops,p=>pay(p,y)))}</b></p></div>${tops.map((p,i)=>row(p,i,max,`${p.pos[0]}, ${until(p)}`)).join("")||'<p class="mut">Nobody is signed this far out.</p>'}</section>
    <div class="f-col">
    <section class="f-box"><div class="f-bh"><h2>Free agents after ${y}</h2><p><b>${ends.length}</b> players, <b>${money(sum(ends,p=>pay(p,y)))}</b> in ${y}</p></div>${ends.slice(0,ui.all?99:10).map((p,i)=>row(p,i,Math.max(1,pay(ends[0],y)),`${p.pos[0]}, age ${Math.floor(p.age+(y-Y0))}${at(p,y)&&at(p,y).o?`, ${y} is an option`:""}`)).join("")||'<p class="mut">None.</p>'}${ends.length>10&&!ui.all?`<button class="f-all" data-x="all">Show all ${ends.length}</button>`:""}</section>
    <section class="f-box"><div class="f-bh"><h2>Where the money goes, ${y}</h2></div><div class="f-big"><span>${money(B.total)}</span>${now?`<small class="${left<0?"f-over":""}">${Math.round(B.total/LINE*100)}% of the tax line</small>`:""}</div>
      <div class="f-bar"><div>${B.parts.map(([,v],i)=>`<span style="width:${v/full*100}%;background:${cols[i][0]}"></span>`).join("")}</div>${now?`<i class="${LINE/full<.4?"l":""}" style="left:${LINE/full*100}%"><b>Tax line ${money(LINE)}</b></i>`:""}</div>
      <div class="f-leg">${B.parts.map(([n,v],i)=>`<span><i style="background:${cols[i][0]}"></i>${n} <b>${money(v)}</b></span>`).join("")}</div>
      <p class="f-src" style="margin-top:12px">${now?`Baseball has no salary cap. The tax line is from 2026, because the labor agreement ran out on December 1 and there is no new one yet. This total counts the yearly average of each deal.`:`${unset?`${unset} more ${unset===1?"player is":"players are"} under team control for ${y} without a salary yet.`:""}`}</p></section>
    </div>
    <section class="f-box full"><div class="f-bh"><h2>${now?"Tax payrolls":"Money already owed"}, ${y}</h2><p><b>${esc(t.name)}</b> ${rank.findIndex(r=>r[0]===id)+1} of 30${now?`. Dashed line: ${money(LINE)}`:""}</p></div><div class="f-lg"><div class="f-chart" role="group" aria-label="Payroll of all 30 teams, highest first">${rank.map(([k,v])=>`<button data-x="team" data-v="${k}" aria-pressed="${k===id}" aria-label="${esc(nameOf(k))}, ${money(v)}" title="${esc(nameOf(k))}, ${money(v)}" style="--h:${Math.max(1,v/big*100)}%;--b:${lum(D.teams[k].c1)<.03?mix(D.teams[k].c1,.25):D.teams[k].c1}"><span></span>${logo(k)}</button>`).join("")}${now?`<div class="f-line" style="bottom:calc(28px + (100% - 36px)*${LINE/big})"></div>`:""}</div></div></section>
  </div>
  <p class="f-src">Contracts and service time are from FanGraphs RosterResource, ${esc(D.asof)}. ARB salaries are its estimates. MIN is a player near the league minimum whose ${Y0} salary isn't set. The lineup is ours, by MLB The Show 26 rating. Logos belong to their teams and MLB.</p>`;
}

/* ---------- every player ---------- */
const POSN=["C","1B","2B","3B","SS","LF","CF","RF","DH","SP","RP"];
function rows(){
  const f=ui.pl,y=ui.y,q=plain(f.q),h=HL.find(x=>x[0]===ui.hl),base=f.t==="FA"?OPEN:SIGNED.filter(p=>held(p,y)&&(!f.t||p.t===f.t)),T=topOf(base,y,100);
  const R=base.filter(p=>(!f.pos||(f.pos==="H"?!isP(p):f.pos==="P"?isP(p):p.pos.includes(f.pos)))&&(!q||plain(`${p.n} ${p.t?nameOf(p.t)+" "+p.t:"free agent"} ${p.pos.join(" ")}`).includes(q))&&(!h||f.t==="FA"||h[3](p,y,T)));
  const v={pay:p=>f.t==="FA"?ask(p):pay(p,y),avg:p=>f.t==="FA"?ask(p):avg(p),left:p=>sum(sure(p),c=>c.s),thru:p=>last(p),ovr:p=>p.ovr,name:p=>p.n}[f.sort];
  return R.sort((a,b)=>{const x=v(a),z=v(b);return(x<z?-1:x>z?1:0)*f.dir||b.ovr-a.ovr});
}
const ask=p=>p.ask&&p.ask[1]?p.ask[1]/p.ask[0]:0;
const plain=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function table(){
  const f=ui.pl,y=ui.y,R=rows(),fa=f.t==="FA",th=(k,n,c)=>`<th class="${c||""}" ${f.sort===k?`aria-sort="${f.dir<0?"descending":"ascending"}"`:""}><button data-x="sort" data-v="${k}" aria-pressed="${f.sort===k}">${n}${f.sort===k?f.dir<0?" ↓":" ↑":""}</button></th>`;
  return`<p class="f-n" role="status"><b>${R.length.toLocaleString("en-US")}</b> ${fa?"unsigned players. Money is what ESPN projects he'll get.":`players in ${y}, <b>${money(sum(R,p=>pay(p,y)))}</b> in salaries`}</p>
  <div class="f-tw"><table class="f-t"><thead><tr>${th("name","Player","p")}${th("pay",fa?"Asking":"Salary")}${th("avg","Average a year","h")}${th("left","Total left","h")}${th("thru","Through")}${th("ovr","Rating","h")}</tr></thead><tbody>${R.slice(0,f.n).map(p=>`<tr><td class="p"><button data-x="player" data-v="${p.id}">${p.t?logo(p.t,"s"):""}<span><b>${esc(p.n)}</b><small>${p.pos.slice(0,2).join(", ")}, ${p.t||"free agent"}${p.t&&word(p,y)?`, ${word(p,y)[1].toLowerCase()}`:""}</small></span></button></td><td class="${fa?ask(p):at(p,y)?"":"no"}">${fa?ask(p)?money(ask(p)):"–":amt(p,y)}</td><td class="h">${fa?p.ask&&p.ask[1]?p.ask[0]+" years":"–":money(avg(p))}</td><td class="h">${fa?p.ask&&p.ask[1]?money(p.ask[1]):"–":money(sum(sure(p),c=>c.s))}</td><td>${fa?"–":last(p)}</td><td class="h">${G.ov(p.ovr)}</td></tr>`).join("")||'<tr><td colspan="6" class="mut">No player matches. Clear a filter to see more.</td></tr>'}</tbody></table></div>
  ${R.length>f.n?`<button class="f-all" data-x="more">Show more</button>`:""}`;
}
function playersPage(){
  const f=ui.pl,opt=(v,n,s)=>`<option value="${v}" ${v===s?"selected":""}>${n}</option>`;
  F.innerHTML=`<div class="f-ph"><a class="f-back" href="#">← Teams</a><h1>All players</h1></div>
  <div class="f-flt"><label>Search<input type="search" id="f-q" placeholder="Player, team or position" autocomplete="off" value="${esc(f.q)}"></label><label>Position<select id="f-pos">${opt("","All positions",f.pos)+opt("H","All hitters",f.pos)+opt("P","All pitchers",f.pos)+POSN.map(p=>opt(p,p,f.pos)).join("")}</select></label><label>Team<select id="f-t">${opt("","All teams",f.t)+opt("FA","Free agents",f.t)+IDS.map(t=>opt(t,nameOf(t),f.t)).join("")}</select></label><label>Sort<select id="f-s">${[["pay","Salary"],["avg","Average a year"],["left","Total left"],["thru","Contract ends"],["ovr","Rating"],["name","Name"]].map(([k,n])=>opt(k,n,f.sort)).join("")}</select></label></div>
  ${f.t==="FA"?"":`<div class="f-ys"><span class="mut">Season</span><div class="f-seg" role="group" aria-label="Season">${YEARS.map(y=>`<button data-x="year" data-v="${y}" aria-pressed="${y===ui.y}">${y}</button>`).join("")}</div></div>
  <div class="f-chips" role="group" aria-label="Contract filters">${HL.map(([k,n,c])=>`<button data-x="hl" data-v="${k}" aria-pressed="${ui.hl===k}" style="--hl:${c}">${k==="exp"?`Free agents after ${ui.y}`:k==="top"?"Top 100 salaries":n}</button>`).join("")}</div>`}
  <div id="f-table">${table()}</div>`;
}

/* ---------- a player's contract ---------- */
function open(html){dlg.innerHTML=html;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function player(id){
  const p=L.players[id];if(!p)return;const o=RAW[p.n+"|"+(p.t||"")]||{},q=isP(p),g=sure(p),yrs=[];for(let y=Y0;y<=last(p);y++)yrs.push(y);
  const f3=x=>x.toFixed(3).replace(/^0/,"");
  open(`<div class="dh">${p.t?logo(p.t):""}<div class="g"><h2>${esc(p.n)}</h2><p class="mut">${p.pos.join(", ")}, age ${Math.floor(p.age)}, ${p.t?esc(nameOf(p.t)):"free agent"}</p></div><button class="btn sm" data-x="close">Close</button></div>
  ${p.t?`<p>${esc(until(p).replace(/^./,c=>c.toUpperCase()))}. ${p.svc.toFixed(1)} years of service.</p>
  <div class="f-years">${yrs.map(y=>{const w=word(p,y);return`<div><span>${y}</span><b>${amt(p,y)}</b>${w?`<small>${w[1]}</small>`:""}</div>`}).join("")}</div>
  <dl class="f-dl"><div><dt>Left on the deal</dt><dd>${money(sum(g,c=>c.s))}</dd></div><div><dt>Average a year</dt><dd>${money(avg(p))}</dd></div><div><dt>Counts toward the ${Y0} tax</dt><dd>${money(M.taxHit(p,Y0))}</dd></div><div><dt>Can be a free agent after</dt><dd>${p.c.some(c=>c.o)?thru(p):last(p)}</dd></div></dl>${p.tax?'<p class="mut">Part of his pay is deferred or spread differently, so his tax number differs from his salary.</p>':""}`
  :ask(p)?`<dl class="f-dl"><div><dt>Projected deal (ESPN)</dt><dd>${p.ask[0]} year${p.ask[0]>1?"s":""}, ${money(p.ask[1])}</dd></div><div><dt>Average a year</dt><dd>${money(ask(p))}</dd></div></dl>`:'<p class="mut">Unsigned. No contract projection has been published for him.</p>'}
  <h3>MLB The Show 26</h3><div class="bar" style="margin:8px 0 0"><span>${o.ov?"Rating":"Rating, our estimate"} ${G.ov(p.ovr)}</span>${o.sk?D.show.skills[q?"P":"H"].map((n,i)=>`<span class="mut">${n} <b style="color:var(--text)">${o.sk[i]}</b></span>`).join(""):""}</div>
  ${o.b?`<h3>${Y0} projection</h3><p class="mut" style="margin-top:4px">${q?`${o.b[4].toFixed(2)} ERA in ${o.b[1]} innings, ${o.b[2].toFixed(1)} strikeouts per 9`:`${f3(o.b[2])}/${f3(o.b[3])}/${f3(o.b[4])}, ${o.b[1]} HR in ${o.b[0]} plate appearances`}, ${o.b[5].toFixed(1)} WAR (FanGraphs).</p>`:""}`);
}
function picker(){
  open(`<div class="dh"><h2 class="g">Choose a team</h2><button class="btn sm" data-x="close">Close</button></div><div class="f-pick">${["AL","NL"].flatMap(l=>["East","Central","West"].map(d=>`<div><h3>${l==="AL"?"American":"National"} League ${d}</h3>${IDS.filter(t=>D.teams[t].lg===l&&D.teams[t].div===d).map(t=>`<button class="tm" data-x="team" data-v="${t}" aria-pressed="${t===ui.t}">${logo(t)}<span class="g"><b>${esc(nameOf(t))}</b><small>${money(M.payroll(L,t,Y0))} payroll</small></span></button>`).join("")}</div>`)).join("")}</div>`);
}

/* ---------- moving around ---------- */
let page="";
function keep(){try{localStorage.setItem(KEY,JSON.stringify({t:ui.t,view:ui.view}))}catch(e){}}
function draw(){
  theme();if(page==="players")playersPage();else teamPage();
}
function route(){
  const h=decodeURIComponent(location.hash.slice(1)),was=page;if(D.teams[h]&&h!==ui.t){ui.t=h;ui.all=false;keep()}
  page=h==="gm"?"gm":h==="players"?"players":"team";
  if(dlg.open)dlg.close();const g=page==="gm";F.hidden=g;A.hidden=!g;ui.menu=false;
  if(page!==was&&was&&!g)ui.hl="";
  document.title=g?"My GM: MLB":page==="players"?"MLB players and contracts":`${nameOf(ui.t)} contracts, MLB`;
  if(g)G.draw();else draw();
  if(page!==was)window.scrollTo(0,0);
}
function go(id){ui.t=id;ui.all=false;ui.menu=false;keep();if(location.hash!=="#"+id)history.replaceState(null,"","#"+id);document.title=`${nameOf(id)} contracts, MLB`;draw()}
const ACT={
  step(v){go(IDS[(IDS.indexOf(ui.t)+ +v+IDS.length)%IDS.length])},team(v){if(dlg.open)dlg.close();go(v)},pick:picker,player,close(){dlg.close()},
  side(v){ui.side=v;keep();draw()},view(v){ui.view=v;keep();draw()},menu(){ui.menu=!ui.menu;draw()},
  year(v){ui.y=+v;ui.menu=false;ui.all=false;draw()},hl(v){ui.hl=ui.hl===v?"":v;ui.pl.n=60;draw()},all(){ui.all=true;draw()},more(){ui.pl.n+=60;$("#f-table").innerHTML=table()},
  sort(v){const f=ui.pl;if(f.sort===v)f.dir=-f.dir;else{f.sort=v;f.dir=v==="name"?1:-1}$("#f-s").value=v;$("#f-table").innerHTML=table()},
  gm(){G.suggest(ui.t)}
};
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-x]");
  if(!b){if(ui.menu&&!e.target.closest(".f-menu")){ui.menu=false;draw()}return}
  const x=b.dataset.x,v=b.dataset.v;ACT[x](v);
  if(b.isConnected||dlg.open)return; // the page was redrawn: put the keyboard back where it was
  const n=[...F.querySelectorAll(`[data-x="${x}"]`)].find(k=>k.dataset.v===v)||(x==="year"?$('[data-x="menu"]',F):null);if(n)n.focus({preventScroll:true});
});
F.addEventListener("input",e=>{if(e.target.id==="f-q"){ui.pl.q=e.target.value;ui.pl.n=60;$("#f-table").innerHTML=table()}});
F.addEventListener("change",e=>{const f=ui.pl,v=e.target.value,i=e.target.id;if(i==="f-pos")f.pos=v;else if(i==="f-t")f.t=v;else if(i==="f-s"){f.sort=v;f.dir=v==="name"?1:-1}else return;f.n=60;draw();$("#"+i).focus()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&ui.menu){ui.menu=false;draw();$('[data-x="menu"]',F).focus()}});
dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});
WIDE.addEventListener("change",()=>{if(page!=="gm")draw()});
addEventListener("hashchange",route);
route();
window.MLBFRONT={L,books,held,at,pay,thru,last,depth,arms,team,IDS,YEARS,go};
})();
