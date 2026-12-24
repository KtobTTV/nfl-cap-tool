/* The front page: every school's current players on the field with their NIL money. The numbers are in nil.js, built by build_nil.py.
   The game (data.js, sim.js, league.js, game.js, ui.js) loads the first time someone opens #gm */
(function(){
"use strict";
var D=window.CFB_NIL,NOW=window.CFB_NOW,$=function(i){return document.getElementById(i)};
var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
var T=D.teams.map(function(t,i){return {i:i,ab:t[0],name:t[1],nick:t[2],espn:t[3],conf:t[4],c1:t[5],c2:t[6]}}),AT={};T.forEach(function(t){AT[t.ab]=t});
/* k: 2 a reported deal, 1 On3's valuation, 0 our estimate */
var P=[];T.forEach(function(t){t.pl=D.t[t.ab].map(function(r,j){var p={id:P.length,t:t,n:r[0],p:r[1],y:r[2],rs:r[3],o:r[4],m:r[5],k:r[6],on3:r[7],said:r[8],who:r[9],url:r[10],rk:j+1};P.push(p);return p});t.sum=t.pl.reduce(function(a,p){return a+p.m},0);t.none=D.none.indexOf(t.ab)>=0});
var YR=["","Freshman","Sophomore","Junior","Senior"];
var PN={QB:"Quarterback",RB:"Running back",WR:"Receiver",TE:"Tight end",LT:"Left tackle",LG:"Left guard",C:"Center",RG:"Right guard",RT:"Right tackle",T:"Tackle",IOL:"Guard or center",EDGE:"Edge rusher",DT:"Defensive tackle",LB:"Linebacker",CB:"Cornerback",S:"Safety",K:"Kicker",P:"Punter"};
var KIND=["Our estimate","On3 valuation","Reported deal"];
var GROUPS=[["QB","Quarterbacks",["QB"]],["RB","Running backs",["RB"]],["WR","Receivers",["WR"]],["TE","Tight ends",["TE"]],["OL","Offensive line",["LT","LG","C","RG","RT","T","IOL"]],["EDGE","Edge rushers",["EDGE"]],["DT","Defensive tackles",["DT"]],["LB","Linebackers",["LB"]],["CB","Cornerbacks",["CB"]],["S","Safeties",["S"]],["ST","Kickers and punters",["K","P"]]];
/* x,y: spot on the field in %. ph: the same on a phone, where the formation takes two rows. The spots match the NFL page */
var SIDES={
 off:[["WR","WR",0,3,5,4,10,49],["WR","WR",2,3,15,10,28,49],["LT","LT",0,1,30,4,9,4],["LG","LG",0,1,40,4,25.4,4],["C","C",0,1,50,4,41.8,4],["RG","RG",0,1,60,4,58.2,4],["RT","RT",0,1,70,4,74.6,4],["TE","TE",0,1,80,4,91,4],["WR","WR",1,3,95,10,90,49],["QB","QB",0,1,44.5,47,46,49],["RB","RB",0,1,55.5,47,64,49]],
 def:[["CB","CB",0,2,5,10,9,4],["DE","EDGE",0,2,28,4,25.4,4],["DT","DT",0,2,42,4,41.8,4],["DT","DT",1,2,58,4,58.2,4],["DE","EDGE",1,2,72,4,74.6,4],["CB","CB",1,2,95,10,91,4],["LB","LB",1,3,38,40,30,49],["LB","LB",0,3,50,40,50,49],["LB","LB",2,3,62,40,70,49],["S","S",0,2,21,50,10,49],["S","S",1,2,79,50,90,49]],
 st:[["K","K",0,1,38,18,30,20],["P","P",0,1,62,18,70,20]]};
var SIDEN={off:"Offense",def:"Defense",st:"Special teams"},SLUG={off:"",def:"/defense",st:"/special-teams"};
var S={t:null,side:"off",list:false,fl:"",page:"team"},F={q:"",pos:"",conf:"",kind:"",sort:"m",n:60},OLD=null,WIDE=matchMedia("(min-width:700px)");
function mem(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}

/* ---------- Money and colors ---------- */
function money(k){return k>=1000?"$"+(k/1000).toFixed(k%100?2:1)+"M":"$"+k+"K"}
function mil(k){return "$"+(k>=1e4?Math.round(k/1000):(k/1000).toFixed(1))+"M"}
function fig(p){return p.t.none?"None":(p.k?"":"~")+money(p.m)}
function tagOf(p){return p.k===2?(/2027 season/.test(p.said)?"2027 deal":"Deal"):p.k===1?"On3":""}
function lum(h){var c=[1,3,5].map(function(i){var v=parseInt(h.substr(i,2),16)/255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]}
function cr(a,b){var x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
function ink(h){return cr(h,"#ffffff")>=cr(h,"#06080c")?"#ffffff":"#06080c"}
function mix(h,t){return "#"+[1,3,5].map(function(i){var v=parseInt(h.substr(i,2),16);return ("0"+Math.round(v+(255-v)*t).toString(16)).slice(-2)}).join("")}
function gray(h){var c=[1,3,5].map(function(i){return parseInt(h.substr(i,2),16)});return Math.max.apply(0,c)-Math.min.apply(0,c)<28}
function until(h,f){var t=0,c=h;while(!f(c)&&t<1){t+=.05;c=mix(h,t)}return c}
function theme(t){var r=$("front").style,a=[t.c1,t.c2].filter(function(c){return !gray(c)})[0]||"#e8eef6";a=until(a,function(c){return lum(c)>.1});
  r.setProperty("--c1",t.c1);r.setProperty("--c2",t.c2);r.setProperty("--ink1",ink(t.c1));r.setProperty("--accent",a);r.setProperty("--ink-a",ink(a));r.setProperty("--accent-text",until(a,function(c){return cr(c,"#151c26")>=4.6}))}
function logo(t,k){return '<span class="fl '+(k||"")+'" style="background:'+t.c1+";color:"+ink(t.c1)+'">'+esc(t.ab.slice(0,4))+'<img alt="" loading="lazy" src="https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500/'+t.espn+'.png&amp;w=80&amp;h=80" onerror="this.remove()"></span>'}
function conf(t){return t.conf==="Ind"?"Independent":t.conf}
function yr(p){return (p.rs?"Redshirt "+YR[p.y].toLowerCase():YR[p.y])}

/* ---------- Who lines up where: best EA rating first ---------- */
function worth(p){return p.o||(p.m>=1000?80:60)}
function at(t,pos){
  var l=t.pl.filter(function(p){return p.p===pos});
  /* A few linemen are listed only as a tackle or an inside lineman. They back up the side with fewer players */
  [["T",["LT","RT"]],["IOL",["LG","C","RG"]]].forEach(function(g){if(g[1].indexOf(pos)<0)return;var n={};g[1].forEach(function(x){n[x]=t.pl.filter(function(p){return p.p===x}).length});
    t.pl.filter(function(p){return p.p===g[0]}).forEach(function(p){var x=g[1].slice().sort(function(a,b){return n[a]-n[b]})[0];n[x]++;if(x===pos)l.push(p)})});
  return l.sort(function(a,b){return worth(b)-worth(a)||b.m-a.m})}
function inSlot(t,s){return at(t,s[1]).filter(function(p,i){return i%s[3]===s[2]})}

/* ---------- Highlights ---------- */
/* Said to be entering the portal, from now.js */
var OUT={};Object.keys(NOW.out).forEach(function(a){NOW.out[a].forEach(function(n){OUT[a+"|"+n]=1})});
function out(p){return !!OUT[p.t.ab+"|"+p.n]}
function no(t){var i=NOW.rank.indexOf(t.ab);return i<0?"":'<span class="no">'+(i+1)+"</span> "}
var FL={port:["Entering the portal","#ff9d9d",out],deal:["Reported deals","#7ee0a1",function(p){return p.k===2}],on3:["On3 valuations","#6fd3ff",function(p){return p.k===1}],top:["Top 10 paid","#ffd166",function(p){return p.rk<=10&&!p.t.none}],fr:["Freshmen","#c9a7ff",function(p){return p.y===1}],sr:["Seniors","#ffb26b",function(p){return p.y===4}]};
function hl(p){return S.fl&&FL[S.fl][2](p)?" hl":""}

/* ---------- The field ---------- */
var SHIRT="M20 5 L7 11 L1 29 L12 33 L14 27 L14 58 L50 58 L50 27 L52 33 L63 29 L57 11 L44 5 C42 13 22 13 20 5 Z";
function turf(t){
  var H=WIDE.matches?72:88,Y=9.4,s='<rect width="100" height="'+H+'" fill="#0e3b22"/>',i,y,ln=function(a,b,o){return '<line x1="'+a+'" x2="'+b+'" y1="'+y+'" y2="'+y+'" stroke="#fff" stroke-opacity="'+o+'" stroke-width=".3"/>'};
  for(i=0;i*Y<H;i++)s+='<rect y="'+(2+i*Y)+'" width="100" height="'+Y+'" fill="'+(i%2?"#114427":"#0e3b22")+'"/>';
  /* College hash marks are wider apart than the NFL's */
  for(i=0;2+i*Y/5<=H;i++){y=2+i*Y/5;if(i%5===0)s+=ln(0,100,.5);s+=ln(1,3,.4)+ln(97,99,.4);if(y<H-8.5)s+=ln(36.5,38.5,.45)+ln(61.5,63.5,.45)}
  y=2.6;s+='<line x1="0" x2="100" y1="2.6" y2="2.6" stroke="#7fb3ff" stroke-opacity=".55" stroke-width=".45"/>';
  [35,40,45].forEach(function(n,k){[11,89].forEach(function(x){s+='<text x="'+x+'" y="'+(3.5+(k+1)*Y)+'" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="4.2" fill="#fff" fill-opacity=".3" text-anchor="middle">'+n+"</text>"})});
  s+='<text x="50.75" y="'+(H-3)+'" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="5" letter-spacing="1.5" fill="#fff" fill-opacity=".6" text-anchor="middle">'+esc(t.name.toUpperCase())+"</text>";
  return '<svg class="turf" viewBox="0 0 100 '+H+'" preserveAspectRatio="none" aria-hidden="true">'+s+'<rect x=".2" y=".2" width="99.6" height="'+(H-.4)+'" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".5"/></svg>'}
function last(n){var p=n.split(" ").slice(1);if(p.length>1&&/^(Jr\.?|Sr\.?|II|III|IV|V)$/.test(p[p.length-1]))p.pop();return p.join(" ")||n}
function slot(t,s){
  var l=inSlot(t,s).slice(0,3),ln=l.map(function(p){return last(p.n)}),w=WIDE.matches;
  return '<div class="slot'+(l.length?"":" vacant")+(l.some(hl)?" has-hl":"")+'" style="left:'+s[w?4:6]+"%;top:"+(s[w?5:7]*.88).toFixed(2)+'cqw"><svg viewBox="0 0 64 64" aria-hidden="true"><path class="shirt" d="'+SHIRT+'"/><path class="trim" d="M1 29 L12 33 L14 27 L8 14 Z M63 29 L52 33 L50 27 L56 14 Z"/><text x="32" y="43">'+s[0]+"</text></svg>"+
    l.map(function(p,i){var n=ln.indexOf(ln[i])!==ln.lastIndexOf(ln[i])?p.n.charAt(0)+". "+ln[i]:ln[i],g=tagOf(p);return '<button type="button" class="chip k'+p.k+(i?" bk b"+i:"")+hl(p)+'" data-p="'+p.id+'" style="z-index:'+(9-i)+'" aria-label="'+esc(p.n)+", "+PN[p.p].toLowerCase()+", "+fig(p).replace("~","about ")+", "+KIND[p.k].toLowerCase()+'"><b>'+esc(n)+"</b><em>"+(g?"<i>"+g+"</i>":"")+fig(p)+"</em></button>"}).join("")+(l.length?"":'<span class="chip"><b>None listed</b></span>')+"</div>"}
function field(t){return '<div class="stage"><div class="field">'+turf(t)+SIDES[S.side].slice().sort(function(a,b){return a[5]-b[5]||a[4]-b[4]}).map(function(s){return slot(t,s)}).join("")+"</div></div>"}

/* The game draws its depth chart on the same field */
window.CFBField={turf:turf,last:last,SIDES:SIDES,SHIRT:SHIRT};

/* ---------- Lists ---------- */
function row(p,i,school){return '<li><button type="button" class="prow'+hl(p)+'" data-p="'+p.id+'"><span class="rk">'+(i==null?p.p:i)+"</span>"+(school?logo(p.t,"xs"):"")+'<span class="who"><b>'+esc(p.n)+"</b><small>"+(i==null?"":p.p+", ")+(school?no(p.t)+esc(p.t.name)+", ":"")+yr(p).toLowerCase()+(p.o?", rated "+p.o:"")+(out(p)?', <span class="go1">entering the portal</span>':"")+'</small></span><span class="amt k'+p.k+'"><b>'+fig(p)+"</b><small>"+(p.t.none?"Can\u2019t take NIL":KIND[p.k])+"</small></span></button></li>"}
function list(t){
  var side={off:["QB","RB","WR","TE","OL"],def:["EDGE","DT","LB","CB","S"],st:["ST"]}[S.side];
  return '<div class="lists">'+GROUPS.filter(function(g){return side.indexOf(g[0])>=0}).map(function(g){var l=t.pl.filter(function(p){return g[2].indexOf(p.p)>=0}).sort(function(a,b){return b.m-a.m||worth(b)-worth(a)}),m=l.reduce(function(a,p){return a+p.m},0);
    return l.length?'<section class="box"><div class="bt"><h2>'+g[1]+"</h2><p>"+(t.none?l.length+" players":"about "+mil(m))+"</p></div><ul>"+l.map(function(p){return row(p)}).join("")+"</ul></section>":""}).join("")+"</div>"}
function boxes(t){
  if(t.none)return "";
  var g=GROUPS.map(function(g){return [g[1],t.pl.reduce(function(a,p){return a+(g[2].indexOf(p.p)>=0?p.m:0)},0)]}).sort(function(a,b){return b[1]-a[1]}),mx=g[0][1];
  return '<div class="boxes"><section class="box"><div class="bt"><h2>Highest paid</h2><p>'+esc(t.name)+"</p></div><ul>"+t.pl.slice(0,10).map(function(p,i){return row(p,i+1)}).join("")+'</ul></section><section class="box"><div class="bt"><h2>Where the money goes</h2><p>by position</p></div><ul class="bars">'+g.map(function(x){return "<li><span>"+x[0]+'</span><i><u style="width:'+(x[1]/mx*100).toFixed(1)+'%"></u></i><b>'+mil(x[1])+"</b></li>"}).join("")+"</ul></section></div>"}

/* ---------- The page ---------- */
var IC={f:'<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 12h16M9 7h6M9 17h6"/></svg>',l:'<svg viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>'};
function hub(){return '<div class="hub"><a class="hb" href="#players"><b>Players</b><span>Search every player\u2019s NIL money</span><i aria-hidden="true">\u2192</i></a><a class="hb gmb" href="#gm"><b>My GM</b><span>'+(OLD?"Continue with "+esc(AT[OLD.ab].name)+": "+OLD.yr+" "+OLD.ph:"Run a program: keep your players, work the portal, recruit")+'</span><i aria-hidden="true">\u2192</i></a></div>'}
function cost(t){var c=D.cost[t.ab];return c?(c[0]==="survey"?"$"+c[1]+"M to $"+c[2]+"M":"$"+c[1]+"M"):""}
function draw(){
  var t=S.t,h,f=document.activeElement&&document.activeElement.id;theme(t);document.title=(S.page==="players"?"Every player\u2019s NIL money":t.name+" "+t.nick+" NIL money")+" | College Football";
  if(S.page==="players"){$("front").innerHTML=players();fill();return}
  var n=t.pl.filter(function(p){return p.k}).length;
  h='<header class="top"><button type="button" class="arrow" id="prev" aria-label="Previous school"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div class="tw"><h1><button type="button" id="team" aria-haspopup="dialog">'+logo(t,"big")+"<span>"+no(t)+esc(t.name)+'</span><i aria-hidden="true"></i></button></h1><p>'+conf(t)+' <span class="pill">2026 rosters</span></p></div><button type="button" class="arrow" id="next" aria-label="Next school"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></header>'+hub();
  h+='<div class="ctl"><div class="seg" role="group" aria-label="Side of the ball">'+["off","def","st"].map(function(k){return '<button type="button" id="s-'+k+'" data-side="'+k+'" aria-pressed="'+(S.side===k)+'">'+(k==="st"?'Special<span class="w"> teams</span>':SIDEN[k])+"</button>"}).join("")+'</div><div class="vs"><button type="button" id="v-f" data-view="0" aria-pressed="'+!S.list+'" aria-label="Field view" title="Field view">'+IC.f+'</button><button type="button" id="v-l" data-view="1" aria-pressed="'+S.list+'" aria-label="List view" title="List view">'+IC.l+"</button></div></div>";
  h+='<button type="button" class="cost" id="how" aria-haspopup="dialog">'+(t.none?"<span><b>No NIL money.</b> Cadets and midshipmen aren\u2019t allowed to take it</span>":"<span><b>About "+mil(t.sum)+"</b> for "+t.pl.length+" players</span>")+"<em>"+(t.none?"Why":n?n+" public, the rest estimated":"All estimated")+"</em></button>";
  h+='<div class="hls" role="group" aria-label="Highlight players"><span>Highlight</span>'+Object.keys(FL).map(function(k){return '<button type="button" id="h-'+k+'" data-fl="'+k+'" aria-pressed="'+(S.fl===k)+'" style="--hl:'+FL[k][1]+'">'+FL[k][0]+"</button>"}).join("")+"</div>";
  if(S.fl){var c=t.pl.filter(FL[S.fl][2]);h+='<p class="fsum" role="status">'+(c.length?c.length+(c.length===1?" player":" players")+(t.none?"":", "+(c.some(function(p){return !p.k})?"about ":"")+mil(c.reduce(function(a,p){return a+p.m},0)))+(S.list?"":". The list view shows everyone"):"Nobody at "+esc(t.name))+"</p>"}
  h+=(S.list?list(t):field(t))+(t.none?"":'<p class="key"><span class="k2">Deal</span> reported by a news outlet <span class="k1">On3</span> its published valuation <span class="k0">~</span> our estimate</p>')+boxes(t);
  h+='<p class="foot">Players and ratings: '+esc(D.src)+', best rating first. Money checked '+new Date(D.asof+"T12:00:00").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"})+'. <button type="button" class="lk" data-how>Where these numbers come from</button></p>';
  $("front").className=S.fl?"filtering":"";$("front").style.setProperty("--hl",S.fl?FL[S.fl][1]:"");$("front").innerHTML=h;
  if(f&&$(f))$(f).focus({preventScroll:true})}

/* ---------- Every player ---------- */
var plain=function(s){return s.normalize("NFD").replace(/[\u0300-\u036f.'\u2019]/g,"").toLowerCase()};
function sel(id,lab,l,v){return "<label><span>"+lab+'</span><select id="'+id+'">'+l.map(function(x){return '<option value="'+esc(x[0])+'"'+(x[0]===v?" selected":"")+">"+esc(x[1])+"</option>"}).join("")+"</select></label>"}
function players(){
  $("front").className="";var c=T.map(function(t){return t.conf}).filter(function(x,i,a){return a.indexOf(x)===i}).sort();
  return '<div class="ptop"><a class="back" href="#'+S.t.ab+'">\u2190 '+esc(S.t.name)+'</a><h1>Every player</h1></div><div class="flt"><label class="q"><span>Search</span><input type="search" id="p-q" placeholder="Player or school" autocomplete="off" value="'+esc(F.q)+'"></label>'+
    sel("p-pos","Position",[["","All"]].concat(GROUPS.map(function(g){return [g[0],g[1]]})),F.pos)+sel("p-conf","Conference",[["","All"]].concat(c.map(function(x){return [x,x==="Ind"?"Independents":x]})),F.conf)+
    sel("p-kind","Figures",[["","All"],["2","Reported deals"],["1","On3 valuations"],["0","Our estimates"]],F.kind)+sel("p-sort","Sort by",[["m","NIL money"],["o","EA rating"],["n","Name"]],F.sort)+'</div><p class="fsum" id="p-sum" role="status"></p><section class="box"><ul id="p-list"></ul></section><button type="button" class="more" id="p-more">Show more</button><p class="foot"><button type="button" class="lk" data-how>Where these numbers come from</button></p>'}
function fill(){
  var q=plain(F.q).trim(),g=GROUPS.filter(function(x){return x[0]===F.pos})[0],l=P.filter(function(p){return (!g||g[2].indexOf(p.p)>=0)&&(!F.conf||p.t.conf===F.conf)&&(F.kind===""||p.k===+F.kind&&!p.t.none)&&(!q||plain(p.n+" "+p.t.name+" "+p.t.nick).indexOf(q)>=0)});
  l.sort(F.sort==="o"?function(a,b){return b.o-a.o||b.m-a.m}:F.sort==="n"?function(a,b){return last(a.n)<last(b.n)?-1:last(a.n)>last(b.n)?1:0}:function(a,b){return b.m-a.m||b.k-a.k||b.o-a.o});
  $("p-sum").textContent=l.length.toLocaleString("en-US")+(l.length===1?" player":" players");$("p-list").innerHTML=l.slice(0,F.n).map(function(p,i){return row(p,i+1,true)}).join("")||'<li class="none">No player matches. Try a last name or a school.</li>';$("p-more").hidden=l.length<=F.n}

/* ---------- Dialogs ---------- */
function open(h,lab){var d=$("fdlg");d.setAttribute("aria-label",lab);d.innerHTML='<button type="button" class="x" data-x aria-label="Close">\u00d7</button>'+h;if(!d.open)d.showModal();d.scrollTop=0}
function card(p){
  var t=p.t,x="";
  if(t.none)x="<p>Cadets and midshipmen are on active duty, and federal ethics rules bar them from taking NIL money.</p>";
  else if(p.k===2)x="<p><b>What was reported:</b> "+esc(p.said)+'. <a href="'+esc(p.url)+'" target="_blank" rel="noopener">'+esc(p.who)+"</a></p>"+(p.on3?"<p><b>On3\u2019s valuation:</b> "+money(p.on3)+". On3 updates it through the year, so it can already reflect next season.</p>":"");
  else if(p.k===1)x='<p>This is <a href="https://www.on3.com/nil/rankings/player/college/football/" target="_blank" rel="noopener">On3\u2019s NIL valuation</a>: what On3 projects a year of his pay and endorsements is worth. It isn\u2019t a contract, and On3 updates it through the year, so it can already reflect next season.</p>';
  else x="<p>Nobody has published a figure for "+esc(p.n)+". This is our estimate from official pay data for his position, his EA rating and what "+esc(t.name)+"\u2019s "+(D.cost[t.ab]?"roster is thought to cost":"level of football pays")+". The real number could be far off.</p>";
  open('<div class="ch">'+logo(t,"big")+"<div><h2>"+esc(p.n)+"</h2><p>"+PN[p.p]+", "+yr(p).toLowerCase()+", "+no(t)+esc(t.name)+'</p></div></div>'+(out(p)?'<p class="go1">He has said he\u2019s entering the transfer portal. It opens January 4.</p>':"")+'<div class="big k'+p.k+'"><b>'+fig(p)+"</b><span>"+(t.none?"":KIND[p.k])+"</span></div>"+x+'<dl><div><dt>EA rating</dt><dd>'+(p.o||"Not listed")+"</dd></div>"+(t.none?"":"<div><dt>On the team</dt><dd>No. "+p.rk+" of "+t.pl.length+"</dd></div>"+(tagOf(p)==="2027 deal"?"":"<div><dt>Share of roster</dt><dd>"+(p.m/t.sum*100).toFixed(1)+"%</dd></div>"))+"</dl>"+(S.page==="players"?'<a class="go" href="#'+t.ab+'">See '+esc(t.name)+"</a>":""),p.n)}
function how(){var t=S.t,c=cost(t);
  open("<h2>Where these numbers come from</h2><p>Schools don\u2019t publish what they pay players, and most deals never come out. Every figure here is one of three kinds.</p>"+
    '<h3 class="k2">Reported deals</h3><p>A news outlet reported the contract. The player\u2019s card has what it said and a link. '+P.filter(function(p){return p.k===2}).length+" players.</p>"+
    '<h3 class="k1">On3 valuations</h3><p>On3\u2019s <a href="https://www.on3.com/nil/rankings/player/college/football/" target="_blank" rel="noopener">published top 100</a>. It\u2019s a projection of a year\u2019s value, not a contract. '+P.filter(function(p){return p.k===1}).length+" players who don\u2019t have a reported deal.</p>"+
    '<h3>~ Our estimates</h3><p>Everyone else. The College Sports Commission published <a href="https://www.footballscoop.com/2026/10/30/college-sports-commission-nil-rev-share-cheat-sheet" target="_blank" rel="noopener">the middle and high-end pay at each position</a> for 2026, school money and outside NIL together. We line players up by EA rating, with backup quarterbacks moved down, and give each the pay for his place in line. At power-conference schools we then move the roster toward its <a href="https://baratelliinstitute.com/college-football-payroll-by-school.html" target="_blank" rel="noopener">published cost estimate</a>. They\u2019re good for comparing players and positions, and any one of them could be well off.</p>'+
    (t.none?"<h3>Army, Navy and Air Force</h3><p>Their players are on active duty, and federal ethics rules bar them from taking NIL money.</p>":"<h3>"+esc(t.name)+"</h3><p>"+(c?"Outside estimates put the whole 2026 roster at "+c+(D.cost[t.ab][0]==="survey"?" (The Athletic\u2019s survey of people in the sport)":" (NIL-NCAA.com)")+". Our figures add up to about "+mil(t.sum)+".":"We found no published roster cost for "+esc(t.name)+", so the total is only our players added up.")+"</p>"),"Where these numbers come from")}
function pick(){
  open('<h2>Choose a school</h2><input type="search" id="k-q" placeholder="Find a school" aria-label="Find a school" autocomplete="off"><div id="k-l"></div>',"Choose a school");plist("");
  var c=$("k-l").querySelector("[aria-current]");if(c)c.scrollIntoView({block:"center"});$("k-q").focus({preventScroll:true})}
function plist(q){
  q=plain(q).trim();var P4={ACC:1,"Big 12":1,"Big Ten":1,SEC:1},by={};T.forEach(function(t){if(!q||plain(t.name+" "+t.nick+" "+t.ab).indexOf(q)>=0)(by[t.conf]=by[t.conf]||[]).push(t)});
  $("k-l").innerHTML=Object.keys(by).sort(function(a,b){return (P4[b]||0)-(P4[a]||0)||(a<b?-1:1)}).map(function(c){return "<h3>"+(c==="Ind"?"Independents":c)+'</h3><div class="pk">'+by[c].sort(function(a,b){return a.name<b.name?-1:1}).map(function(t){return '<a href="#'+t.ab+SLUG[S.side]+'"'+(t===S.t?' aria-current="true"':"")+">"+logo(t)+"<span><b>"+no(t)+esc(t.name)+"</b><small>"+(t.none?"No NIL money":"About "+mil(t.sum))+"</small></span></a>"}).join("")+"</div>"}).join("")||"<p>No school by that name.</p>"}

/* ---------- Addresses: #IOWA, #IOWA/defense, #players, #gm ---------- */
var LD=false,GAME=["../coach_names.js","../coaches.js","data.js","sim.js","league.js","game.js","ui.js"];
function game(){
  document.title="My GM: College Football";if(LD)return;LD=true;$("app").innerHTML='<p class="mut" id="ld">Loading the game\u2026</p>';
  (function nx(i){if(i>=GAME.length)return;var s=document.createElement("script");s.src=GAME[i];s.onload=function(){nx(i+1)};s.onerror=function(){LD=false;$("app").innerHTML='<p>The game didn\u2019t load. Check your connection, then <a href="#gm" onclick="location.reload()">try again</a>.</p>'};document.body.appendChild(s)})(0)}
function route(first){
  var a=decodeURIComponent(location.hash.slice(1)).split("/"),was=document.body.classList.contains("playing"),pg=S.page,t0=S.t;if($("fdlg").open)$("fdlg").close();
  document.body.classList.toggle("playing",a[0]==="gm");
  if(a[0]==="gm"){document.body.style.overflow=$("game").hidden?"":"hidden";scrollTo(0,0);return game()}
  document.body.style.overflow="";
  S.page=a[0]==="players"?"players":"team";
  var t=AT[a[0].toUpperCase()];if(t){S.t=t;S.side=a[1]==="defense"?"def":a[1]==="special-teams"?"st":"off"}
  if(!S.t)S.t=AT[mem("cfb-school")]||(OLD&&AT[OLD.ab])||AT.OSU;
  mem("cfb-school",S.t.ab);
  if(was)saved(draw);else draw();
  if(!first&&(was||pg!==S.page||t0!==S.t))scrollTo(0,0)}
function go(t){location.hash=t.ab+SLUG[S.side]}
/* What the My GM card says. The store is made here too, so looking doesn't leave the game an empty database */
function saved(f){
  var r;try{r=indexedDB.open("my-gm-cfb",1)}catch(e){return f()}
  r.onupgradeneeded=function(){r.result.createObjectStore("s")};r.onerror=function(){f()};
  r.onsuccess=function(){var g=r.result.transaction("s").objectStore("s").get("game");g.onsuccess=function(){var s=g.result;r.result.close();OLD=s&&s.v===1&&T[s.me]?{ab:T[s.me].ab,yr:s.yr,ph:s.ph==="season"||s.ph==="over"?"season":"offseason"}:null;f()};g.onerror=function(){f()}}}

document.addEventListener("click",function(e){
  var x=e.target.closest("button,a"),d=$("fdlg");if(e.target===d)return d.close();if(!x||!(d.contains(x)||$("front").contains(x)))return;
  if(x.hasAttribute("data-x"))return d.close();
  if(x.tagName==="A"){if(x.getAttribute("href")===location.hash&&d.open)d.close();return}
  var g=function(a){return x.getAttribute(a)},n=T.length;
  if(g("data-p"))card(P[+g("data-p")]);
  else if(g("data-side")){S.side=g("data-side");go(S.t)}
  else if(g("data-view")){S.list=g("data-view")==="1";draw()}
  else if(g("data-fl")){S.fl=S.fl===g("data-fl")?"":g("data-fl");draw()}
  else if(x.id==="how"||x.hasAttribute("data-how"))how();
  else if(x.id==="team")pick();
  else if(x.id==="prev"||x.id==="next"){var o=T.slice().sort(function(a,b){return a.name<b.name?-1:1});go(o[(o.indexOf(S.t)+(x.id==="next"?1:n-1))%n])}
  else if(x.id==="p-more"){F.n+=100;fill()}});
document.addEventListener("input",function(e){var i=e.target.id;if(i==="k-q")plist(e.target.value);else if(i==="p-q"){F.q=e.target.value;F.n=60;fill()}});
document.addEventListener("change",function(e){var m={"p-pos":"pos","p-conf":"conf","p-kind":"kind","p-sort":"sort"}[e.target.id];if(m){F[m]=e.target.value;F.n=60;fill()}});
WIDE.addEventListener("change",function(){if(S.page==="team"&&S.t)draw()});
addEventListener("hashchange",function(){route()});
saved(function(){route(true)});
})();
