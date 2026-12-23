/* The front page of the NBA section: every team on the court with its real contracts, season by season.
   It reads data.js only, never the saved game. Addresses: #BOS a team, #players every contract, #gm the game. */
(function(){
"use strict";
var E=NBAE,D=E.D,TI=E.TI,M=D.cap,Y0=2026,NY=5,root=document.getElementById("cover"),dlg=document.getElementById("dlg"),KEY="nba-team";
var SPOT=["PG","SG","SF","PF","C"],LOGO={GSW:"gs",NOP:"no",NYK:"ny",SAS:"sa",UTA:"utah",WAS:"wsh"},DIV={AT:"Atlantic",CE:"Central",SE:"Southeast",NW:"Northwest",PA:"Pacific",SW:"Southwest"};
/* c is his pay by season; a flag says P player option, T team option, N not guaranteed, W two-way, E our estimate */
var ALL=D.players.map(function(p,i){return{i:i,n:p[0],t:p[1]==="FA"?"":p[1],pos:p[2],ps2:p[8]||"",age:p[3],o:p[4],c:p[7]}});
var S={t:"",y:0,v:"court",hl:"",more:false,q:"",ps:"",tm:"",so:"pay",all:false};
try{S.t=localStorage.getItem(KEY)||""}catch(e){}if(!TI[S.t])S.t=E.AB[0];

function h(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function m(x){return E.fm(x)}
function yl(k){return E.yl(Y0+k)}
function grow(x,k){return x*Math.pow(M.grow,k)}
function cap(k){return grow(M.cap,k)}
function full(t){return TI[t].city+" "+TI[t].name}
function tw(p){return !!p.c[0]&&p.c[0][1]==="W"}
function on(p,k){return !!p.c[k]}
function pay(p,k){return p.c[k]?p.c[k][0]:0}
function men(t){return ALL.filter(function(p){return p.t===t})}
function byPay(k){return function(a,b){return pay(b,k)-pay(a,k)||b.o-a.o}}
function dead(t,k){return(D.dead[t]||[]).reduce(function(s,d){return s+(d[1][k]||0)},0)}
function total(t,k){return men(t).reduce(function(s,p){return s+pay(p,k)},dead(t,k))}
function last(p){return Y0+p.c.length-1}
function short(n){var a=n.split(" ");return a.length>1?a.slice(1).join(" "):n}
function amt(p,k){return tw(p)?'<span class="tw2">Two-way</span>':m(pay(p,k))}
function pos(p){return p.pos+(p.ps2?"/"+p.ps2:"")}
function plural(n,w){return n+" "+w+(n===1?"":"s")}
function logo(t,s){return'<span class="lg" style="--s:'+s+"px;--t1:"+TI[t].c1+'" aria-hidden="true">'+t+'<img src="https://a.espncdn.com/i/teamlogos/nba/500/'+(LOGO[t]||t.toLowerCase())+'.png" alt="" loading="lazy" onerror="this.remove()"></span>'}

/* team colors that stay readable on the dark page */
function rgb(c){return[1,3,5].map(function(i){return parseInt(c.substr(i,2),16)})}
function lum(c){var a=rgb(c).map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]}
function ink(c){return lum(c)>.3?"#06080c":"#ffffff"}
function lift(c,min){var a=rgb(c);for(var i=0;i<24&&(lum(c)+.05)/.055<min;i++){a=a.map(function(v){return Math.round(v+(255-v)*.12)});c="#"+a.map(function(v){return(v<16?"0":"")+v.toString(16)}).join("")}return c}
function colors(t){var a=lift(TI[t].c1,2.6),s=root.style;s.setProperty("--ac",a);s.setProperty("--acink",ink(a));s.setProperty("--act",lift(TI[t].c1,8))}

var HL=[["exp","Expiring","#ff8f8f",function(p,k){return !tw(p)&&p.c.length===k+1}],
  ["top","Top 10 salaries","#ffd166",function(p,k){return top10(k).indexOf(p)>=0}],
  ["po","Player options","#c9a7ff",function(p,k){return on(p,k)&&p.c[k][1]==="P"}],
  ["to","Team options","#6fd3ff",function(p,k){return on(p,k)&&(p.c[k][1]==="T"||p.c[k][1]==="N")}],
  ["tw","Two-way","#7ee0a1",function(p){return tw(p)}]];
function top10(k){return men(S.t).filter(function(p){return pay(p,k)>0}).sort(byPay(k)).slice(0,10)}
function hl(){return HL.filter(function(x){return x[0]===S.hl})[0]}

/* ---------- a team ---------- */
/* everyone under contract goes to one of his own spots: best five first, then the rest where the line is shortest */
function depth(t,k){
  var L=men(t).filter(function(p){return on(p,k)}),st=L.length>=5?E.auto(L.filter(function(p){return !tw(p)||L.length<9})).slice(0,5):[],out=SPOT.map(function(_,i){return st[i]?[st[i]]:[]});
  L.filter(function(p){return st.indexOf(p)<0}).sort(function(a,b){return tw(a)-tw(b)||b.o-a.o}).forEach(function(p){
    var best=0,v=99;SPOT.forEach(function(s,i){var x=E.fit(p,i)*1.6+out[i].length+(s===p.pos?0:.1);if(x<v){v=x;best=i}});out[best].push(p)});
  return out;
}
var XY=[[50,52],[85,31],[15,31],[68,4],[32,4]],LINES='<g stroke="#8f5b28" stroke-width=".1" opacity=".55">'+[5,10,15,20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95].map(function(x){return'<path d="M'+x+' 0V66"/>'}).join("")+"</g>";
function jersey(s){return'<svg viewBox="0 0 64 62" aria-hidden="true"><path d="M20 3C20 14 16 20 8 24V58H56V24C48 20 44 14 44 3L38 3C37 12 27 12 26 3Z" fill="'+TI[S.t].c1+'" stroke="#fff" stroke-opacity=".85" stroke-width="2" stroke-linejoin="round"/><path d="M8 51H56" stroke="'+TI[S.t].c2+'" stroke-width="5"/><text x="32" y="41" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="20" fill="'+ink(TI[S.t].c1)+'">'+s+"</text></svg>"}
function chip(p,k,H){return'<button class="chip'+(H&&H[3](p,k)?" hl":"")+'" data-c="who" data-i="'+p.i+'"'+(H?' style="--h:'+H[2]+'"':"")+' aria-label="'+h(p.n)+", "+pos(p)+", "+(tw(p)?"two-way contract":m(pay(p,k)))+'"><b>'+h(short(p.n))+"</b><em>"+amt(p,k)+"</em></button>"}
function court(k){
  var H=hl(),d=depth(S.t,k),c1=TI[S.t].c1,low=Math.max(d[3].length,d[4].length),side=Math.max(d[1].length,d[2].length),n=d.reduce(function(s,x){return s+x.length},0);
  // on a phone the court grows with the longest line, so nobody lands on top of another man
  var a=62+low*39+18,b=Math.max(a*.6,130),tall=Math.max(a+62+d[0].length*39,b+62+side*39)+16;
  var phone=matchMedia("(max-width:760px)").matches,tops=phone?[a,b,b,14,14]:null;
  return'<div class="stage"><div class="court2'+(H?" has-hl":"")+'" style="--ch:'+Math.round(tall)+'px"><svg viewBox="0 0 100 66" preserveAspectRatio="none" aria-hidden="true">'+LINES+'<rect x="34" y="0" width="32" height="30" fill="'+c1+'" opacity=".8"/><g fill="none" stroke="#fff" stroke-width=".45" opacity=".9"><rect x="34" y="0" width="32" height="30"/><path d="M38 30A12 11 0 0 0 62 30"/><path d="M6 0V13A46 42 0 0 0 94 13V0"/><path d="M42 5V7A8 7.5 0 0 0 58 7V5M45 3.6H55"/><path d="M38 66A12 11 0 0 1 62 66"/></g><ellipse cx="50" cy="5.5" rx="1.6" ry="1.5" fill="none" stroke="#ff7a3d" stroke-width=".5"/></svg>'
  +(n?d.map(function(L,i){if(!L.length)return"";return'<div class="slot" style="left:'+(phone?[50,87.5,12.5,63.5,36.5][i]:XY[i][0])+"%;top:"+(phone?Math.round(tops[i])+"px":XY[i][1]+"%")+'"><button class="jer" data-c="who" data-i="'+L[0].i+'" tabindex="-1" aria-hidden="true">'+jersey(SPOT[i])+"</button>"+L.map(function(p){return chip(p,k,H)}).join("")+"</div>"}).join(""):'<p class="none">Nobody is signed for '+yl(k)+" yet.</p>")+"</div></div>"}
function seasons(){var o=[];for(var i=0;i<NY;i++)o.push(i);return o}
function cell(p,k){var c=p.c[k];if(!c)return'<span class="mut">–</span>';if(c[1]==="W")return"Two-way";return m(c[0])+(FL[c[1]]?'<br><span class="mut sm">'+FL[c[1]]+"</span>":"")}
var FL={P:"player option",T:"team option",N:"not guaranteed",E:"our estimate"};
function list(k){
  var H=hl(),L=men(S.t).sort(function(a,b){return pay(b,0)-pay(a,0)||b.o-a.o}),d=D.dead[S.t]||[];
  return'<section class="pan"><div class="tw"><table><thead><tr><th>Player</th>'+seasons().map(function(i){return'<th class="'+(i===k?"cur":"")+'">'+yl(i)+"</th>"}).join("")+"</tr></thead><tbody>"
  +L.map(function(p){var x=H&&H[3](p,k);return'<tr class="'+(x?"hl ":"")+(on(p,k)?"":"out")+'"'+(x?' style="--h:'+H[2]+'"':"")+'><td class="pl"><button class="pn" data-c="who" data-i="'+p.i+'">'+h(p.n)+"<small>"+pos(p)+", "+Math.floor(p.age)+"</small></button></td>"+seasons().map(function(i){return'<td class="'+(i===k?"cur":"")+'">'+cell(p,i)+"</td>"}).join("")+"</tr>"}).join("")
  +d.map(function(x){return'<tr><td class="pl mut">'+h(x[0])+"<br>waived, still paid</td>"+seasons().map(function(i){return'<td class="'+(i===k?"cur":"")+'">'+(x[1][i]?m(x[1][i]):'<span class="mut">–</span>')+"</td>"}).join("")+"</tr>"}).join("")
  +"<tr><td><b>Total</b></td>"+seasons().map(function(i){return'<td class="'+(i===k?"cur":"")+'"><b>'+m(total(S.t,i))+"</b></td>"}).join("")+"</tr></tbody></table></div></section>"}
function capBar(k){
  var x=total(S.t,k),c=cap(k),tx=grow(M.tax,k),a1=grow(M.ap1,k),a2=grow(M.ap2,k),dd=dead(S.t,k),s=x<c?m(c-x)+" cap space":x>a2?m(x-a2)+" over second apron":x>a1?m(x-a1)+" over first apron":x>tx?m(x-tx)+" over tax":m(tx-x)+" under tax";
  return'<details class="capb mid"'+(S.capOpen?" open":"")+'><summary><b>'+yl(k)+"</b><span><b>"+m(x)+'</b> <span class="mut">of '+m(c)+' cap</span></span><span class="sp">'+s+'</span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><table><tbody>'
  +[["Salary cap",c],["Luxury tax line",tx],["First apron",a1],["Second apron",a2]].map(function(r){return"<tr><td>"+r[0]+"</td><td>"+m(r[1])+'</td><td class="'+(x>r[1]?"bad":"good")+'">'+m(Math.abs(r[1]-x))+(x>r[1]?" over":" under")+"</td></tr>"}).join("")
  +(dd?'<tr><td>Waived players, still paid</td><td>'+m(dd)+"</td><td></td></tr>":"")+"</tbody></table>"+(k?'<p class="mut sm" style="padding:0 12px 10px">Cap lines after 2026–27 assume '+((M.grow-1)*100).toFixed(1)+"% growth a year. Options count as picked up.</p>":'')+"</details>"}
function rank(L,k,sub,mx){return'<ol class="rk">'+L.map(function(p,i){return'<li><button data-c="who" data-i="'+p.i+'"><span class="n">'+(i+1)+"</span><span><b>"+h(p.n)+"</b><small>"+pos(p)+" · "+sub(p)+'</small></span><span class="v">'+m(pay(p,k))+"<small>"+(100*pay(p,k)/cap(k)).toFixed(1)+'% of cap</small></span><span class="br" style="width:'+(100*pay(p,k)/Math.max(mx,.01)).toFixed(1)+'%"></span></button></li>'}).join("")+"</ol>"}
function team(){
  var t=S.t,k=S.y,A=men(t),T10=top10(k),ex=A.filter(function(p){return !tw(p)&&p.c.length===k+1}).sort(byPay(k)),st=E.auto(A.filter(function(p){return on(p,k)&&!tw(p)})).slice(0,5),sum=function(L){return L.reduce(function(s,p){return s+pay(p,k)},0)};
  var x=total(t,k),s5=sum(st),dd=dead(t,k),re=x-s5-dd,W=Math.max(x,cap(k)),lg=ALL.filter(function(p){return p.t&&!tw(p)&&p.c.length===k+1}).sort(byPay(k)),H=hl();
  colors(t);
  var o='<h1 class="sr">'+full(t)+' contracts by season</h1><div class="ctop mid"><button class="arrow" data-c="step" data-v="-1" aria-label="Previous team"><svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div class="tw0"><button class="team" data-c="pick" aria-haspopup="dialog" aria-label="'+full(t)+', choose another team">'+logo(t,42)+'<span class="tn"><span class="city">'+TI[t].city+" </span>"+TI[t].name+'</span><i></i></button><div class="sub"><span>'+(TI[t].conf==="E"?"East":"West")+" · "+DIV[TI[t].div]+'</span><span class="src">Contracts as of '+D.asOf+'</span></div></div><button class="arrow" data-c="step" data-v="1" aria-label="Next team"><svg class="ic" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>';
  o+='<nav class="hub mid" aria-label="More"><a href="#players"><b>Players</b><i aria-hidden="true" style="font-style:normal">→</i><span>Search and sort every NBA contract</span></a><a href="#gm"><b>My GM</b><i aria-hidden="true" style="font-style:normal">→</i><span>'+(NBAUI.line()||"Run a team: trades, free agents, the draft and full seasons")+"</span></a></nav>";
  o+='<div class="ctl mid">'+yearSwitch(k)+'<div class="vw" role="group" aria-label="View"><button data-c="view" data-v="court" aria-pressed="'+(S.v==="court")+'" aria-label="Court view" title="Court view"><svg class="ic" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="1"/><path d="M9 4v7h6V4M5 4c0 13 14 13 14 0"/></svg></button><button data-c="view" data-v="list" aria-pressed="'+(S.v==="list")+'" aria-label="List view" title="List view"><svg class="ic" viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg></button></div></div>'+capBar(k);
  o+='<div class="chips" role="group" aria-label="Highlight players">'+HL.map(function(x){return'<button data-c="hl" data-v="'+x[0]+'" style="--h:'+x[2]+'" aria-pressed="'+(S.hl===x[0])+'">'+x[1]+(S.hl===x[0]&&x[0]!=="top"?" "+A.filter(function(p){return x[3](p,k)}).length:"")+"</button>"}).join("")+"</div>";
  o+=S.v==="court"?court(k):list(k);
  o+='<section class="pan"><div class="ph"><h2>Free agency '+(Y0+k+1)+"</h2><span><b>"+lg.length+"</b> contracts end across the league</span></div><div class=\"next\"><p>"+(ex.length?"<b>"+plural(ex.length,"contract")+"</b> on the "+TI[t].name+" "+(ex.length===1?"ends":"end")+" after "+yl(k)+", worth <b>"+m(sum(ex))+"</b> that season.":"No "+TI[t].name+" contracts end after "+yl(k)+".")+'</p><a class="cta" href="#gm" data-c="gm">'+(NBAUI.get()?"Open My GM":"Run the "+TI[t].name+" in My GM")+' →</a></div><div class="pills">'+lg.slice(0,10).map(function(p){return'<button data-c="who" data-i="'+p.i+'">'+h(p.n)+' <span class="mut">'+p.t+" · "+m(pay(p,k))+"</span></button>"}).join("")+"</div></section>";
  var nx=S.more?ex:ex.slice(0,10);
  o+='<div class="two2"><section class="pan"><div class="ph"><h2>Biggest salaries, '+yl(k)+"</h2><span>Top 10: <b>"+m(sum(T10))+"</b></span></div>"+rank(T10,k,function(p){return"through "+E.yl(last(p))},T10[0]?pay(T10[0],k):1)+'</section><section class="pan"><div class="ph"><h2>Contracts ending after '+yl(k)+"</h2><span><b>"+plural(ex.length,"player")+"</b></span></div>"+(ex.length?rank(nx,k,function(p){return"free agent in "+(last(p)+1)},pay(ex[0],k)):'<p class="mut">None.</p>')+(ex.length>10&&!S.more?'<button class="more" data-c="more">Show all '+ex.length+"</button>":"")+"</section>";
  var w=function(v){return(100*v/W).toFixed(2)+"%"};
  o+='<section class="pan"><div class="ph"><h2>Where the money goes, '+yl(k)+'</h2></div><p class="big">'+m(x)+' <span class="mut" style="font-size:18px">'+Math.round(100*x/cap(k))+'% of the cap</span></p><div class="stk"><i style="width:'+w(s5)+';background:var(--ac)"></i><i style="width:'+w(re)+';background:#5d7391"></i><i style="width:'+w(dd)+';background:#ff8f8f"></i></div><div class="key"><span><i style="background:var(--ac)"></i>Best five <b>'+m(s5)+'</b></span><span><i style="background:#5d7391"></i>Everyone else <b>'+m(re)+"</b></span>"+(dd?'<span><i style="background:#ff8f8f"></i>Waived <b>'+m(dd)+"</b></span>":"")+(x<cap(k)?'<span><i style="background:var(--panel2)"></i>Cap space <b>'+m(cap(k)-x)+"</b></span>":"")+"</div></section>";
  var R=E.AB.map(function(a){return[a,total(a,k)]}).sort(function(a,b){return b[1]-a[1]}),mx=Math.max(R[0][1],grow(M.tax,k))*1.04,at=R.map(function(r){return r[0]}).indexOf(t)+1;
  o+='<section class="pan"><div class="ph"><h2>Payroll across the league</h2><span>'+t+" is <b>"+at+"</b> of 30</span></div><div class=\"lgb\">"+R.map(function(r){return'<button data-c="team" data-v="'+r[0]+'"'+(r[0]===t?' aria-current="true"':"")+' style="height:'+(100*r[1]/mx).toFixed(1)+'%" aria-label="'+full(r[0])+", "+m(r[1])+'" title="'+full(r[0])+": "+m(r[1])+'"></button>'}).join("")+[["Tax line",grow(M.tax,k)],["Cap",cap(k)]].map(function(u){return'<u style="bottom:'+(100*u[1]/mx).toFixed(1)+'%"><span>'+u[0]+" "+m(u[1])+"</span></u>"}).join("")+"</div></section></div>";
  return o+foot()}
function yearSwitch(k){return'<div class="yrsw" role="group" aria-label="Season">'+seasons().map(function(i){return'<button data-c="year" data-v="'+i+'" aria-pressed="'+(i===k)+'" aria-label="'+yl(i)+'">'+(Y0+i)+"–"+String(Y0+i+1).slice(2)+"</button>"}).join("").replace(/>20(\d\d)–/g,">$1–")+"</div>"}
function foot(){return'<p class="foot">Contracts were read by hand from <a href="https://www.shamsports.com" rel="noopener">ShamSports</a> and news reports. A few could not be found and are marked as our estimate on the player\'s card. Positions and ratings follow <a href="https://www.2kratings.com" rel="noopener">NBA 2K27</a>. This is a fan project, not connected to the NBA.</p>'}

/* ---------- every player ---------- */
function plain(s){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()}
function rows(){
  var k=S.y,q=plain(S.q.trim()),H=hl(),L=ALL.filter(function(p){return p.t&&on(p,k)&&(!S.ps||p.pos===S.ps||p.ps2===S.ps)&&(!S.tm||p.t===S.tm)&&(!q||plain(p.n+" "+full(p.t)+" "+p.t).indexOf(q)>=0)&&(!H||H[0]==="top"||H[3](p,k))});
  L.sort(S.so==="name"?function(a,b){return a.n<b.n?-1:1}:S.so==="end"?function(a,b){return a.c.length-b.c.length||byPay(k)(a,b)}:S.so==="tot"?function(a,b){return sumOf(b)-sumOf(a)}:byPay(k));
  var n=L.length,V=S.all?L:L.slice(0,50);
  return'<p class="mut" role="status">'+plural(n,"player")+" · "+m(L.reduce(function(s,p){return s+pay(p,k)},0))+" in "+yl(k)+"</p>"+(n?'<div class="tw"><table><thead><tr><th>Player</th><th>'+yl(k)+'</th><th class="hm">% of cap</th><th>Total left</th><th>Through</th></tr></thead><tbody>'+V.map(function(p){return'<tr><td class="pl"><span class="row" style="flex-wrap:nowrap">'+logo(p.t,28)+'<button class="pn" data-c="who" data-i="'+p.i+'">'+h(p.n)+"<small>"+p.t+" · "+pos(p)+"</small></button></span></td><td>"+cell(p,k)+'</td><td class="hm">'+(tw(p)?"–":(100*pay(p,k)/cap(k)).toFixed(1)+"%")+"</td><td>"+(tw(p)?"–":m(sumOf(p)))+"</td><td>"+E.yl(last(p))+"</td></tr>"}).join("")+"</tbody></table></div>"+(n>50&&!S.all?'<button class="more" data-c="all">Show all '+n+"</button>":""):'<p style="padding:16px 0">No player matches. Try a shorter name or clear a filter.</p>')}
function sumOf(p){return p.c.reduce(function(s,c){return s+c[0]},0)}
function players(){
  colors(S.t);var op=function(v,l,c){return'<option value="'+v+'"'+(v===c?" selected":"")+">"+l+"</option>"};
  return'<div><a class="back" href="#'+S.t+'">← Teams</a><h1>Every NBA contract</h1></div><div class="flt"><input type="search" data-f="q" placeholder="Player or team" aria-label="Search players" value="'+h(S.q)+'"><select data-f="ps" aria-label="Position">'+op("","All positions",S.ps)+SPOT.map(function(s){return op(s,s,S.ps)}).join("")+'</select><select data-f="tm" aria-label="Team">'+op("","All teams",S.tm)+names().map(function(a){return op(a,full(a),S.tm)}).join("")+'</select><select data-f="so" aria-label="Sort by">'+op("pay","Highest salary",S.so)+op("tot","Most money left",S.so)+op("end","Ends soonest",S.so)+op("name","Name",S.so)+'</select></div><div class="ctl mid" style="align-self:start">'+yearSwitch(S.y)+'</div><div class="chips" style="justify-content:flex-start" role="group" aria-label="Contract filters">'+HL.filter(function(x){return x[0]!=="top"}).map(function(x){return'<button data-c="hl" data-v="'+x[0]+'" style="--h:'+x[2]+'" aria-pressed="'+(S.hl===x[0])+'">'+x[1]+"</button>"}).join("")+'</div><section class="pan" id="rows">'+rows()+"</section>"+foot()}
function names(){return E.AB.slice().sort(function(a,b){return full(a)<full(b)?-1:1})}

/* ---------- pop-ups ---------- */
function show(o){dlg.innerHTML='<div class="dl">'+o+"</div>";if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function top(a,b,l){return'<div class="row" style="flex-wrap:nowrap">'+(l||"")+'<div class="grow"><h2 id="dlg-t">'+a+'</h2><p class="mut">'+b+'</p></div><button class="x" data-c="shut" aria-label="Close">×</button></div>'}
function who(p){
  var n=p.c.length,o=top(h(p.n),(p.t?full(p.t):"Free agent")+" · "+pos(p)+" · "+Math.floor(p.age)+" years old",p.t?logo(p.t,44):"");
  if(tw(p))o+="<p>He is on a two-way contract. He splits time with the G League, and his pay does not count against the cap.</p>";
  else o+="<p><b>"+plural(n,"season")+" left, "+m(sumOf(p))+"</b> in total, through "+E.yl(last(p))+". "+(n?"He "+(p.c[n-1][1]==="P"?"can":"will")+" be a free agent in "+(p.c[n-1][1]==="P"?last(p)+" if he turns down his option":last(p)+1)+".":"")+'</p><table><thead><tr><th>Season</th><th>Salary</th><th>% of cap</th><th></th></tr></thead><tbody>'+p.c.map(function(c,k){return"<tr><td>"+yl(k)+"</td><td><b>"+m(c[0])+"</b></td><td>"+(100*c[0]/cap(k)).toFixed(1)+'%</td><td class="mut">'+(FL[c[1]]||"")+"</td></tr>"}).join("")+"</tbody></table>";
  o+='<p class="mut">Rated '+p.o+" overall in NBA 2K27.</p>";
  if(p.t&&(p.t!==S.t||location.hash==="#players"))o+='<div class="row"><button class="btn" data-c="team" data-v="'+p.t+'">See the '+TI[p.t].name+"</button></div>";
  show(o)}
function picker(){show(top("Choose a team","Payroll for "+yl(S.y))+["E","W"].map(function(c){return"<div><h3>"+(c==="E"?"East":"West")+'</h3><div class="tps">'+names().filter(function(a){return TI[a].conf===c}).map(function(a){return'<button data-c="team" data-v="'+a+'"'+(a===S.t?' aria-current="true"':"")+">"+logo(a,32)+"<span>"+TI[a].name+'<br><span class="mut sm num" style="font-weight:400">'+m(total(a,S.y))+"</span></span></button>"}).join("")+"</div></div>"}).join(""))}

/* ---------- moving around ---------- */
var here="";
function route(){
  var x=location.hash.slice(1),v=x==="gm"?"gm":x==="players"?"players":"team";
  if(dlg.open)dlg.close();
  if(TI[x.toUpperCase()])S.t=x.toUpperCase();
  try{localStorage.setItem(KEY,S.t)}catch(e){}
  root.hidden=v==="gm";NBAUI.show(v==="gm",S.t);
  document.title=v==="gm"?"My GM: NBA":v==="players"?"Every NBA contract":full(S.t)+" contracts";
  if(v!==here&&v!=="team")S.hl="";
  if(v!=="gm")root.innerHTML=v==="players"?players():team();
  if(v!==here&&here)window.scrollTo(0,0);here=v}
function draw(){root.innerHTML=here==="players"?players():team()}
function goTeam(t){S.more=false;if(location.hash==="#"+t){if(dlg.open)dlg.close();S.t=t;draw()}else location.hash=t}
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-c]");if(!b||e.target.closest("#app"))return;var v=b.dataset.v,c=b.dataset.c,L;
  if(c==="shut")return dlg.close();if(c==="who")return who(ALL[+b.dataset.i]);if(c==="pick")return picker();if(c==="gm")return;
  if(c==="team")return goTeam(v);
  if(c==="step"){L=names();goTeam(L[(L.indexOf(S.t)+ +v+30)%30]);return}
  if(c==="year"){S.y=+v;S.more=false}else if(c==="view")S.v=v;else if(c==="hl")S.hl=S.hl===v?"":v;else if(c==="more")S.more=true;else if(c==="all")S.all=true;else return;
  var y=window.scrollY,ch=root.querySelector(".chips"),sx=ch?ch.scrollLeft:0;draw();window.scrollTo(0,y);ch=root.querySelector(".chips");if(ch)ch.scrollLeft=sx;
  var g=root.querySelector('[data-c="'+c+'"][data-v="'+v+'"]');if(g)g.focus({preventScroll:true})});
document.addEventListener("input",function(e){var f=e.target.dataset&&e.target.dataset.f;if(!f)return;S[f]=e.target.value;S.all=false;document.getElementById("rows").innerHTML=rows()});
root.addEventListener("toggle",function(e){if(e.target.classList.contains("capb"))S.capOpen=e.target.open},true);
document.addEventListener("keydown",function(e){if(here!=="team"||dlg.open||e.altKey||e.ctrlKey||e.metaKey||/INPUT|SELECT/.test(e.target.tagName))return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){var L=names();goTeam(L[(L.indexOf(S.t)+(e.key==="ArrowLeft"?29:1))%30])}});
window.addEventListener("hashchange",route);
matchMedia("(max-width:760px)").addEventListener("change",function(){if(here==="team")draw()});
route();
})();
