/* Screens for the college football game. The rules and the world live in league.js; one game lives in sim.js. */
(function(){
"use strict";
var L=window.CFB,S=null,V={tab:"",sub:"week",sd:"off",ks:"risk",ns:"pay",pos:"",sort:"o",conf:"SEC",wk:null,q:"",rf:"best",st:"pass",team:null},$=function(i){return document.getElementById(i)},GV=null;
var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
var money=function(v){return v<=0?"$0":v<1?"$"+Math.round(v*1000)+"K":"$"+(v<10?v.toFixed(2):v.toFixed(1))+"M"};
var stars=function(n){return '<span class="warn" aria-label="'+n+' stars">'+"\u2605".repeat(n)+"</span>"};
var T=function(t){return L.T[t]};
var ovc=function(o){return o>=85?"good":o>=75?"":o>=65?"mut":"mut"};

/* ---------- Saving: IndexedDB, so it never crowds the NFL game's storage ---------- */
function db(f){try{var r=indexedDB.open("my-gm-cfb",1);r.onupgradeneeded=function(){r.result.createObjectStore("s")};r.onsuccess=function(){f(r.result)};r.onerror=function(){f(null)}}catch(e){f(null)}}
var sv=0,failed=false;
function save(){clearTimeout(sv);sv=setTimeout(saveNow,250)}
function saveNow(){clearTimeout(sv);if(!S)return;var c=S;db(function(d){if(!d)return saveBad();try{var t=d.transaction("s","readwrite");t.objectStore("s").put(c,"game");t.onabort=t.onerror=saveBad;t.oncomplete=function(){d.close()}}catch(e){saveBad()}})}
function saveBad(){if(!failed){failed=true;toast("This browser won't save the game. Closing the tab will lose it.")}}
function loadSave(f){db(function(d){if(!d)return f(null);var r=d.transaction("s").objectStore("s").get("game");r.onsuccess=function(){f(r.result||null);d.close()};r.onerror=function(){f(null)}})}
addEventListener("visibilitychange",function(){if(document.hidden)saveNow()});

/* ---------- Small pieces ---------- */
function ink(c){var n=parseInt(c.slice(1),16),l=.299*(n>>16)+.587*(n>>8&255)+.114*(n&255);return l>150?"#0a0e14":"#fff"}
function logo(t,k){if(t<0)return '<span class="lg '+(k||"")+'"><b style="background:#39475a;color:#fff">FCS</b></span>';var x=T(t);return '<span class="lg '+(k||"")+'"><b style="background:'+x.c1+';color:'+ink(x.c1)+'">'+esc(x.ab.slice(0,4))+'</b><img alt="" loading="lazy" src="https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500/'+x.espn+'.png&amp;w=80&amp;h=80" onload="this.previousSibling.remove()" onerror="this.remove()"></span>'}
var tt=0;function toast(m,ok){var e=$("toast");e.textContent=m;e.className=ok?"ok":"";e.hidden=false;clearTimeout(tt);tt=setTimeout(function(){e.hidden=true},3600)}
function say(m){if(m){toast(m);return false}return true}
function b(a,l,o){o=o||{};return '<button type="button" class="btn '+(o.c||"")+'" data-a="'+a+'"'+(o.d?" disabled":"")+(o.l?' aria-label="'+esc(o.l)+'"':"")+">"+l+"</button>"}
function chips(a,l,on,lab){return '<div class="chips" role="group" aria-label="'+lab+'">'+l.map(function(x){return '<button type="button" data-a="'+a+":"+x[0]+'" aria-pressed="'+(x[0]===on)+'">'+x[1]+"</button>"}).join("")+"</div>"}
function pl(id,n){return '<button type="button" class="lnk" data-a="pl:'+id+'">'+esc(n)+"</button>"}
function tm(t){return t<0?esc(L.tname(t)):'<button type="button" class="lnk" data-a="team:'+t+'">'+esc(T(t).name)+"</button>"}
function stepper(k,v,n){return '<span class="step"><button type="button" data-a="'+k+':-1" aria-label="Less for '+esc(n)+'">\u2212</button><output>'+money(v)+'</output><button type="button" data-a="'+k+':1" aria-label="More for '+esc(n)+'">+</button></span>'}
/* Step sizes that suit the amount: about a tenth, on round numbers */
function bump(v,ask,d){var s=ask>=3?.25:ask>=1?.1:ask>=.3?.05:ask>=.1?.02:.01;return Math.max(0,Math.round((Math.round(v/s)+d)*s*100)/100)}
function rec(t){var r=S.rec&&S.rec[t];return r?r.w+"\u2013"+r.l:""}
function rk(t){if(!S.rk||S.ph==="keep"||S.ph==="portal"||S.ph==="camp")return "";var i=S.rk.indexOf(t);return i<25?'<span class="mut">'+(i+1)+"</span> ":""}
function nums(l){return '<div class="nums">'+l.map(function(x){return "<div><span>"+x[0]+"</span><b"+(x[2]?' class="'+x[2]+'"':"")+">"+x[1]+"</b></div>"}).join("")+"</div>"}
var ORD=function(n){var s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])};

/* ---------- Picking a school ---------- */
function start(old){
  document.body.classList.remove("run");
  var q=V.q.toLowerCase(),h='<div class="hd"><div><h1>My GM: College Football</h1><p class="mut">Pick a school. Keep the roster together, work the portal, recruit, and chase the 24-team playoff.</p></div></div>';
  if(old)h+='<div class="card"><div class="row"><span>'+logo(old.me,"big")+'</span><div class="g"><b>'+esc(T(old.me).name)+"</b><small>"+old.yr+(old.ph==="season"?", "+L.WK(old.wk).toLowerCase():"")+"</small></div>"+b("resume","Continue",{c:"main"})+"</div><p class=\"sm mut\">Picking a school below starts over and replaces this one.</p></div>";
  h+='<input type="search" id="q" placeholder="Find a school" aria-label="Find a school" value="'+esc(V.q)+'">';
  L.CONFS.slice().sort(function(a,b){return (L.P4[b]||0)-(L.P4[a]||0)||(a<b?-1:1)}).forEach(function(c){var l=L.T.filter(function(t){return t.conf===c&&(!q||(t.name+" "+t.nick+" "+t.ab).toLowerCase().indexOf(q)>=0)}).sort(function(a,b){return a.name<b.name?-1:1});if(!l.length)return;
    h+="<section><h3 style=\"margin:4px 0 8px\">"+(c==="Ind"?"Independents":c)+'</h3><div class="pick">'+l.map(function(t){return '<button type="button" data-a="new:'+t.i+'">'+logo(t.i)+"<span><b>"+esc(t.name)+"</b><small>"+(t.pr>=85?"Powerhouse":t.pr>=70?"Contender":t.pr>=55?"Solid program":t.pr>=40?"Climbing":"Long way up")+"</small></span></button>"}).join("")+"</div></section>"});
  h+='<p class="sm mut">Rosters and ratings are real, from '+esc(L.SRC)+', moved up a year to 2027. Most incoming freshmen and later recruits are made up, and so are pay and budgets.</p>';
  $("app").innerHTML=h;$("bar").hidden=true}

/* ---------- The frame: a rail of screens, live numbers across the top, the next step docked at the bottom. Same shape as the NFL's My GM ---------- */
var TABS=[["season","Season"],["keep","Keep"],["portal","Portal"],["nil","NIL"],["rec","Recruits"],["roster","Roster"],["staff","Staff"],["hist","History"]];
function hasTab(k){return k==="season"?!!S.sch:k==="hist"?S.hist.length>0:true}
/* The screen each time of year opens on */
function homeTab(){return ({keep:"keep",portal:"portal",camp:"roster"})[S.ph]||"season"}
function starter(p,all){return L.depth(S.me,all!==false)[p.p].indexOf(p)<L.START[p.p]}
function leavers(){return L.me().map(function(p){return {p:p,r:L.risk(p)}}).filter(function(x){return x.r.p>=.12&&x.r.ask>=.02||x.r.p>=.25})}
function badge(k){
  var n=0;if(k==="keep"&&S.ph==="keep")n=leavers().filter(function(x){return x.r.p>=.2&&starter(x.p)}).length;
  if(k==="portal"&&S.ph==="portal")n=S.por.filter(function(e){return e.me&&e.d<0}).length;
  if(k==="staff")n=["off","def","rec"].filter(function(x){var c=L.staffCost(x);return c&&c<=S.pts}).length;
  return n?'<span class="tb">'+n+"</span>":""}
/* A team color light enough to read on the dark panels */
function light(c){var n=parseInt(c.slice(1),16),v=[n>>16,n>>8&255,n&255],k=0;while(.299*v[0]+.587*v[1]+.114*v[2]<118&&k++<20)v=v.map(function(x){return Math.round(x+(255-x)*.1)});return "rgb("+v.join(",")+")"}
function place(t){var a=S.ros.map(function(x,i){return L.ovr(i).all}),me=a[t];return 1+a.filter(function(v){return v>me}).length}
function hud(){
  var p=L.pool(S.me),m=L.room(),n=L.me().length,o=Math.round(L.ovr(S.me).all),R=L.RULES.roster;
  return '<div class="hud" role="group" aria-label="Your program right now">'+[["NIL money left",(m<0?"\u2212":"")+money(Math.abs(m)),"of "+money(p.all),m/p.all,m<0],["Roster",n,"of "+R,n/R,n>R],["Strength",o,ORD(place(S.me))+" of "+L.T.length,o/100],["Job security",S.trust,"of 100",S.trust/100,S.trust<25]].map(function(x){
    return '<div class="hm'+(x[4]?" neg":"")+'"><span>'+x[0]+"</span><b>"+x[1]+"<small>"+x[2]+'</small></b><i><u style="width:'+Math.round(Math.max(0,Math.min(1,x[3]))*100)+'%"></u></i></div>'}).join("")+"</div>"}
/* The offseason as stages, then the season as a strip of weeks */
function stages(){
  if(S.sch)return '<ol class="wks" aria-label="Season, week by week">'+S.sch.map(function(l,i){var m=L.gameOf(S.me,i),W=L.RULES.weeks,me=m&&m.h===S.me,f=m&&m.hs!=null,w=f&&(me?m.hs>m.as:m.as>m.hs),nx=S.ph==="season"&&i===S.wk;
    return '<li><button type="button" data-a="wkgo:'+i+'" class="'+(f?(w?"w":"l"):"")+(nx?" nx":"")+'"'+(nx?' aria-current="step"':"")+' aria-label="'+esc(L.WK(i))+(m?", "+(f?(w?"won":"lost")+" against ":"")+esc(L.tname(me?m.a:m.h)):", no game")+'"><b>'+(i<W?i+1:i===W?"Title":"P"+(i-W))+"</b><span>"+(m?(m.n||me?"":"at ")+esc(L.tab(me?m.a:m.h).slice(0,5)):"off")+"</span></button></li>"}).join("")+"</ol>";
  var l=["Keep your players","Portal, round 1","Portal, round 2","Portal, round 3","Fall camp","Season"],k=S.ph==="keep"?0:S.ph==="portal"?S.day:4;
  return '<div><ol class="steps" aria-label="Offseason stages">'+l.map(function(x,i){return '<li class="'+(i<k?"done":i===k?"now":"")+'"'+(i===k?' aria-current="step"':"")+">"+x+"</li>"}).join("")+'</ol><p class="now"><b>'+
    [["Step 1: decide who to keep.","Raise a player\u2019s pay on the Keep tab and he\u2019s less likely to leave. When you open the portal, whoever isn\u2019t happy goes in it."]].concat([1,2,3].map(function(d){return ["Step "+(d+1)+": work the portal.",d<3?"Make offers on the Portal tab, then end the round. Players pick a school, and rivals raise their bids for the rest.":"Last round. Everyone still in the portal picks a school when you close it."]})).concat([["Step 5: set your depth chart.","Put your best players first on the Roster tab, then start the season."]])[k].join("</b> ")+"</p></div>"}
function draw(){
  if(!S)return start(V.old);
  if(V.tab==="home"||!V.tab||!hasTab(V.tab))V.tab=homeTab();
  var t=T(S.me),de=document.documentElement.style;de.setProperty("--c1",t.c1);de.setProperty("--ink",ink(t.c1));de.setProperty("--lite",light(t.c1));document.body.classList.add("run");
  var f=document.activeElement&&document.activeElement.getAttribute("data-a"),sea=S.ph==="season"||S.ph==="over",side=document.querySelector(".sd"),st=side&&V.was===V.tab?side.scrollTop:0,rl=document.querySelector(".rail"),rs=rl?rl.scrollLeft:0;V.was=V.tab;
  var h='<header class="thd"><button type="button" class="tmb" data-a="team:'+S.me+'" aria-label="'+esc(t.name)+', see your lineup">'+logo(S.me,"big")+"<span><b>"+esc(t.name)+"</b><small>"+(sea?rec(S.me)+(S.rk.indexOf(S.me)<25?", No. "+(S.rk.indexOf(S.me)+1):"")+", ":"")+(t.conf==="Ind"?"Independent":t.conf)+", "+S.yr+'</small></span></button><a class="btn sch" href="#">\u2190 Schools</a>'+b("menu","Menu")+"</header>"+hud();
  h+='<div class="rail" role="tablist" aria-label="My GM" aria-orientation="vertical">'+TABS.filter(function(x){return hasTab(x[0])}).map(function(x){var on=V.tab===x[0];return '<button type="button" role="tab" id="t-'+x[0]+'" data-a="tab:'+x[0]+'" aria-selected="'+on+'" aria-controls="scr" tabindex="'+(on?0:-1)+'"'+(!on&&x[0]===homeTab()?' class="now"':"")+">"+x[1]+badge(x[0])+"</button>"}).join("")+"</div>"+stages();
  var x=({season:season,keep:keep,portal:portal,nil:nilTab,rec:recruits,roster:team,staff:staffTab,hist:hist})[V.tab]();if(typeof x==="string")x=[x,""];
  h+='<div id="scr" role="tabpanel" aria-labelledby="t-'+V.tab+'" class="cols'+(x[1]?"":" one")+'"><div class="mn">'+x[0]+"</div>"+(x[1]?'<aside class="sd" aria-label="More about your program">'+x[1]+"</aside>":"")+"</div>";
  $("app").innerHTML=h;bar();if(st)document.querySelector(".sd").scrollTop=st;if(rs)document.querySelector(".rail").scrollLeft=rs;
  var nx=document.querySelector(".wks .nx,.steps .now"),ol=nx&&nx.closest("ol");if(ol&&ol.scrollWidth>ol.clientWidth)ol.scrollLeft=nx.offsetLeft-ol.clientWidth/2+nx.offsetWidth/2;
  if(f){var e=document.querySelector('[data-a="'+CSS.escape(f)+'"]');if(e)e.focus({preventScroll:true})}
  if(window.AwardShow)AwardShow.watch(S,S.ph==="over"&&S.aw&&S.aw.length?S.yr:0,heisShow,function(){return !!S&&location.hash==="#gm"})}
function bar(){
  var e=$("bar"),l="",r="",n=L.me().length;e.hidden=false;
  if(S.ph==="keep"){var q=leavers(),st=q.filter(function(x){return starter(x.p)}).length;l="<b>"+q.length+"</b> could leave, <b>"+st+(st===1?"</b> starter":"</b> starters")+"<small>"+money(L.room())+" left to spend, "+n+" players</small>";r=b("open","Open the portal",{c:"main go"})}
  else if(S.ph==="portal"){var o=S.por.filter(function(x){return x.me&&x.d<0}).length,g=S.got.length;l="<b>"+o+(o===1?"</b> offer":"</b> offers")+" out, <b>"+g+"</b> signed<small>"+money(L.room())+" left to spend, "+n+" players</small>";r=b("day",S.day<3?"End round "+S.day:"Close the portal",{c:"main go"})}
  else if(S.ph==="camp"){l="<b>Fall camp</b><small>"+n+" of "+L.RULES.roster+" players</small>";r=b("season","Start the season",{c:"main go"})}
  else if(S.ph==="season"){var m=L.gameOf(S.me),w=S.wk;l="<b>"+L.WK(w)+"</b><small>"+(m?(m.n?"vs ":m.h===S.me?"Home vs ":"At ")+esc(L.tname(m.h===S.me?m.a:m.h)):"No game")+"</small>";r=(m?b("watch","Play game"):"")+b("week",m?"Sim week":"Next week",{c:"main go"})}
  else{l="<b>"+S.yr+" is over</b><small>"+rec(S.me)+", "+esc(L.fate(S.me).charAt(0).toLowerCase()+L.fate(S.me).slice(1))+"</small>";r=S.fired?"":b("next","Go to "+(S.yr+1),{c:"main go"})}
  e.innerHTML='<div><div class="g">'+l+"</div>"+r+"</div>"}

/* ---------- Pieces the screens share ---------- */
var SD={off:["QB","RB","WR","TE","T","IOL"],def:["EDGE","IDL","LB","CB","S","K","P"]};
/* How many you have at each spot, and how many a full roster wants. Press one to see only that position */
function posCards(all){
  var d=L.depth(S.me,true),sum=function(k){return SD[k].reduce(function(a,p){return a+Math.max(0,L.WANT[p]-d[p].length)},0)},a=sum("off"),c=sum("def");
  return '<div class="pc"><div class="pch"><div><h2>'+S.yr+" roster</h2><p>"+(a||c?"Need "+a+" on offense, "+c+" on defense and kicking":"Enough players everywhere")+'</p></div><div class="sg" role="group" aria-label="Side of the ball">'+[["off","Offense"],["def","Defense"]].map(function(x){return '<button type="button" data-a="sd:'+x[0]+'" aria-pressed="'+(V.sd===x[0])+'">'+x[1]+"</button>"}).join("")+'</div></div><div class="pcs">'+SD[V.sd].map(function(p){
    var n=d[p].length,w=L.WANT[p],s=d[p].slice(0,L.START[p]),av=s.length?Math.round(s.reduce(function(x,q){return x+q.o},0)/s.length):0;
    return '<button type="button" data-a="pos:'+(V.pos===p&&all?"":p)+'" aria-pressed="'+(V.pos===p)+'" aria-label="'+L.PNAME[p]+": "+n+" of "+w+", starters rated "+av+'"><span>'+p+"</span><b>"+n+"<small>/"+w+"</small></b><em"+(n<w?' class="need"':"")+">"+(n<w?"need "+(w-n):"starts "+av)+"</em></button>"}).join("")+"</div></div>"}
function pick(id,lab,l,v){return '<select id="'+id+'" aria-label="'+lab+'">'+l.map(function(x){return '<option value="'+x[0]+'"'+(x[0]===v?" selected":"")+">"+x[1]+"</option>"}).join("")+"</select>"}
function posPick(){return pick("ps","Position",[["","All positions"]].concat(L.POS.map(function(p){return [p,L.PNAME[p]]})),V.pos)}
/* Who else plays his spot */
function mates(p){var l=L.depth(S.me,true)[p.p].filter(function(q){return q!==p}),n=function(q){var w=q.n.split(" ").slice(1);if(w.length>1&&/^(Jr\.?|Sr\.?|II|III|IV|V)$/.test(w[w.length-1]))w.pop();return esc(w.join(" ")||q.n)};return "<em><b>Also at "+p.p+":</b> "+(l.length?l.slice(0,3).map(n).join(", ")+(l.length>3?" +"+(l.length-3):""):"nobody")+"</em>"}
function goneCard(){return S.bye&&S.bye.length?'<div class="card"><h3>Gone after last season</h3><p class="mut">'+S.bye.slice().sort(function(a,b){return b.o-a.o}).slice(0,14).map(function(x){return esc(x.n)+" ("+x.p+" "+x.o+(x.d?", NFL pick "+x.d:"")+")"}).join("; ")+".</p></div>":""}
function names(t,l){return l&&l.length?'<div class="card"><h3>'+t+'</h3><div class="rows">'+l.slice().sort(function(a,b){return b.o-a.o}).slice(0,12).map(function(x){return '<div class="row"><span class="ov">'+x.o+'</span><span class="pos">'+x.p+'</span><div class="g">'+(L.find(x.i)?pl(x.i,x.n):esc(x.n))+"</div></div>"}).join("")+"</div>"+(l.length>12?'<p class="sm mut">And '+(l.length-12)+" more.</p>":"")+"</div>":""}
function sideCards(){return moneyCard()+(S.goal?goalsCard():"")+staffCard()}
function staffCard(){return '<div class="card"><h3>Coaching staff</h3><div class="rows">'+[["off","Offense"],["def","Defense"],["rec","Recruiting"]].map(function(x){return '<div class="row"><div class="g">'+x[1]+"</div><b>Level "+S.staff[x[0]]+"</b></div>"}).join("")+"</div>"+(V.tab==="staff"?"":b("tab:staff",S.pts+(S.pts===1?" point":" points")+" to spend",{c:"sm"}))+"</div>"}

/* ---------- Keep, Portal and NIL ---------- */
function moneyCard(){
  var p=L.pool(S.me);return '<div class="card"><h3>NIL money</h3>'+nums([["Player budget",money(p.all)],["Committed",money(L.payroll(S.me))],["Left",money(L.room()),L.room()<0?"bad":""]])+'<p class="sm mut">'+money(p.share)+" is the school's revenue sharing and "+money(p.nil)+" is NIL money from boosters and sponsors. Winning raises both.</p></div>"}
function keep(){
  var live=S.ph==="keep",q=leavers().filter(function(x){return !V.pos||x.p.p===V.pos}),so={risk:function(x){return -x.r.p},best:function(x){return -x.p.o},ask:function(x){return -x.r.ask}}[V.ks];
  q.sort(function(a,b){return so(a)-so(b)||b.p.o-a.p.o});
  var h='<div class="card lst">'+posCards(true)+'<div class="lh"><p><b>'+q.length+(q.length===1?"</b> player":"</b> players")+(live?" could leave when the portal opens":" could leave next January")+"</p>"+pick("ks","Sort by",[["risk","Most likely to leave"],["best","Best rating"],["ask","Highest price"]],V.ks)+posPick()+"</div>"+(live?(q.length?'<div class="chips">'+b("keepall","Match every starter\u2019s price")+"</div>":""):'<p class="sm mut">You set pay in January. Until then a player who sits or feels underpaid gets more likely to go.</p>');
  h+='<div class="rows pr">'+q.slice(0,V.more||40).map(function(x){var p=x.p,k=x.r.p,s=starter(p);
    return '<div class="row"><span class="ov '+ovc(p.o)+'">'+p.o+'</span><div class="g">'+pl(p.i,p.n)+(s?' <span class="tag">Starter</span>':"")+"<small>"+p.p+", "+L.YR[p.y].toLowerCase()+(x.r.why.length?", "+x.r.why.join(", "):"")+". Paid "+money(p.$)+"</small>"+mates(p)+'</div><div class="ask"><b>'+money(x.r.ask)+"</b><small>is his price</small></div>"+'<span class="tag '+(k<.12?"g1":k<.35?"g2":"g3")+'">'+Math.round(k*100)+"% leaves</span>"+
      (live?(p.$<x.r.ask?b("match:"+p.i,"Match",{c:"line",l:"Pay "+p.n+" his price, "+money(x.r.ask)}):'<span class="tag g1 ok">Matched</span>')+stepper("pay:"+p.i,p.$,p.n):"")+"</div>"}).join("")+(q.length?"":'<p class="mut">Everyone'+(V.pos?" at "+V.pos:"")+" looks happy to stay.</p>")+"</div>"+(q.length>(V.more||40)?b("more","Show more"):"")+"</div>";
  return [h,sideCards()+(live?goneCard():"")]}
/* Every player's pay beside his price. Contracts, in the NFL game */
function nilTab(){
  var live=S.ph==="keep",l=L.me().filter(function(p){return !V.pos||p.p===V.pos}),so={pay:function(p){return -p.$},o:function(p){return -p.o},gap:function(p){return p.$-L.value(p)}}[V.ns];l.sort(function(a,b){return so(a)-so(b)||b.o-a.o});
  var tot=L.payroll(S.me),g=L.POS.map(function(k){return [k,L.me().reduce(function(a,p){return a+(p.p===k?p.$:0)},0)]}).sort(function(a,b){return b[1]-a[1]}),mx=g[0][1]||1;
  var h='<div class="card lst"><h2>NIL deals</h2><p class="mut">What each player makes in '+S.yr+" and what he\u2019d get on the open market. "+(live?"Raise or lower anyone before the portal opens.":"Deals last a year. You set new ones in January.")+'</p><div class="lh"><p><b>'+l.length+"</b> players</p>"+pick("ns","Sort by",[["pay","Highest paid"],["gap","Most underpaid"],["o","Best rating"]],V.ns)+posPick()+'</div><div class="rows pr">'+l.slice(0,V.more||40).map(function(p){var v=L.value(p),d=v-p.$;
    return '<div class="row"><span class="ov '+ovc(p.o)+'">'+p.o+'</span><div class="g">'+pl(p.i,p.n)+"<small>"+p.p+", "+L.YR[p.y].toLowerCase()+", market price "+money(v)+"</small></div>"+(v>=.05&&d/v>.2?'<span class="tag g2">Underpaid</span>':"")+'<div class="ask"><b>'+money(p.$)+"</b><small>"+(tot?(p.$/tot*100).toFixed(1):"0")+"% of payroll</small></div>"+(live?stepper("pay:"+p.i,p.$,p.n):"")+"</div>"}).join("")+(l.length?"":'<p class="mut">Nobody at '+V.pos+".</p>")+"</div>"+(l.length>(V.more||40)?b("more","Show more"):"")+"</div>";
  return [h,moneyCard()+'<div class="card"><h3>Payroll by position</h3><div class="pb">'+g.map(function(x){return "<div><span>"+x[0]+'</span><i><u style="width:'+(x[1]/mx*100).toFixed(1)+'%"></u></i><b>'+money(x[1])+"</b></div>"}).join("")+"</div></div>"]}
function posChips(){return chips("pos",[["","All"]].concat(L.POS.map(function(p){return [p,p]})),V.pos,"Position")}
function portal(){
  if(S.ph!=="portal"){
    var need=L.POS.map(function(k){var r=L.T.filter(function(t){return t.conf===T(S.me).conf}).map(function(t){var l=L.depth(t.i,true)[k].slice(0,L.START[k]);return [t.i,l.length?l.reduce(function(a,q){return a+q.o},0)/L.START[k]:0]}).sort(function(a,b){return b[1]-a[1]}),i=r.findIndex(function(x){return x[0]===S.me});return [k,i+1,r.length,r[i][1]]}).sort(function(a,b){return b[1]/b[2]-a[1]/a[2]||a[3]-b[3]});
    return ['<div class="card lst">'+posCards(true)+"<h2>"+(S.ph==="keep"?"Where to shop":"Where you\u2019d shop next")+'</h2><p class="mut">'+(S.ph==="keep"?"The portal opens once you\u2019ve decided who to keep. ":"The portal opens again in January. ")+"Your starters against the rest of "+(T(S.me).conf==="Ind"?"the independents":"the "+T(S.me).conf)+', weakest spot first.</p><div class="rows">'+need.filter(function(x){return !V.pos||x[0]===V.pos}).map(function(x){return '<div class="row"><span class="ov">'+Math.round(x[3])+'</span><div class="g"><b>'+L.PNAME[x[0]]+"</b><small>"+L.depth(S.me,true)[x[0]].slice(0,L.START[x[0]]).map(function(p){return esc(p.n)+" "+p.o}).join(", ")+'</small></div><span class="tag '+(x[1]<=x[2]/3?"g1":x[1]<=x[2]*2/3?"g2":"g3")+'">'+ORD(x[1])+" of "+x[2]+"</span></div>"}).join("")+"</div></div>",(S.ph==="keep"?"":names("In from the portal",S.in)+names("Left through the portal",S.left))+sideCards()]}
  var mine=S.por.filter(function(e){return e.me&&e.d<0}),h="",sd="";
  if(S.left&&S.left.length&&S.day===1)sd+='<div class="card"><h3>You lost '+S.left.length+" to the portal</h3><p class=\"mut\">"+S.left.sort(function(a,b){return b.o-a.o}).map(function(x){return esc(x.n)+" ("+x.p+" "+x.o+")"}).join("; ")+".</p></div>";
  if(S.res&&S.res.length&&S.day>1)sd+='<div class="card"><h3>Your offers in round '+(S.day-1)+'</h3><div class="rows">'+S.res.map(function(x){var y=x.t===S.me;return '<div class="row"><span class="ov">'+x.o+'</span><span class="pos">'+x.p+'</span><div class="g"><b>'+esc(x.n)+"</b><small>"+(y?"Signed with you for ":"Chose "+esc(T(x.t).name)+" for ")+money(x.$)+'</small></div><span class="tag '+(y?"g1":"g3")+'">'+(y?"Yours":"Gone")+"</span></div>"}).join("")+"</div></div>";
  var d=L.depth(S.me,true),need=L.POS.map(function(p){var s=L.START[p],l=d[p];return [p,l.slice(0,s).reduce(function(a,q){return a+q.o},0)/s,l.length]}).sort(function(a,b){return a[1]-b[1]}).slice(0,4);
  var l=S.por.filter(function(e){return e.d<0&&(!V.pos||e.p.p===V.pos)&&(!V.aff||e.me||e.ask<=L.room())}),so={o:function(e){return -e.p.o},t:function(e){return -e.p.t-e.p.o*.01},"$":function(e){return -e.ask}}[V.sort]||function(e){return -e.p.o};l.sort(function(a,b){return (b.me>0)-(a.me>0)||so(a)-so(b)});
  h+='<div class="card lst">'+posCards(true)+'<h2>Transfer portal</h2><p class="mut">Weakest spots: '+need.map(function(x){return x[0]+" ("+Math.round(x[1])+")"}).join(", ")+". Players weigh money, playing time and how good the program is. "+(S.yr>=L.RULES.oneMove?"A second transfer sits out a season.":"")+'</p><div class="chips">'+[["o","Best now"],["t","Highest ceiling"],["$","Highest price"]].map(function(x){return '<button type="button" data-a="sort:'+x[0]+'" aria-pressed="'+(V.sort===x[0])+'">'+x[1]+"</button>"}).join("")+'<button type="button" data-a="aff" aria-pressed="'+!!V.aff+'">Can afford</button>'+posPick()+"</div>";
  h+='<div class="rows pr">'+l.slice(0,V.more||40).map(function(e){var p=e.p,s=L.standing(e),b0=L.best(e),k=0;L.me().forEach(function(q){if(q.p===p.p&&q.o>p.o)k++});
    return '<div class="row"><span class="ov '+ovc(p.o)+'">'+p.o+'</span><span class="pos">'+p.p+'</span><div class="g"><button type="button" class="lnk" data-a="port:'+p.i+'">'+esc(p.n)+'</button> <span class="tag">'+(k<L.START[p.p]?"Would start":"Depth")+"</span><small>"+L.YR[p.y]+" from "+esc(T(e.f).name)+", could reach "+p.t+(p.m&&S.yr>=L.RULES.oneMove?', <span class="warn">would sit out this season</span>':"")+"<br>Wants "+money(e.ask)+(b0?", "+esc(T(b0.t).name)+" offers "+money(b0.o):", no other offers")+"</small></div>"+(s?'<span class="tag '+({lead:"g1",close:"g2",behind:"g3",low:"g3"})[s]+'">'+({lead:"You lead",close:"Close",behind:"Behind",low:"Not interested"})[s]+"</span>":"")+(e.me?stepper("off:"+p.i,e.me,p.n)+b("offx:"+p.i,"Withdraw",{c:"sm"}):b("offa:"+p.i,"Offer "+money(e.ask),{c:"sm",l:"Offer "+p.n+" "+money(e.ask)}))+"</div>"}).join("")+(l.length?"":'<p class="mut">Nobody left here.</p>')+"</div>"+(l.length>(V.more||40)?b("more","Show more"):"")+"</div>";
  return [h,sd+sideCards()]}
function staffTab(){return [staff(),(S.goal?goalsCard():"")+moneyCard()]}
function staff(){return '<div class="card"><h3>Coaching staff <span class="mut">'+S.pts+(S.pts===1?" point":" points")+'</span></h3><p class="sm mut">You earn points at the end of each season.</p><div class="rows">'+[["off","Offensive coordinator","A better offense on game day, and players improve faster"],["def","Defensive coordinator","A better defense on game day, and players improve faster"],["rec","Recruiting coordinator","More recruiting hours, better results and sharper scouting"]].map(function(x){var c=L.staffCost(x[0]);return '<div class="row"><div class="g"><b>'+x[1]+"</b> level "+S.staff[x[0]]+"<small>"+x[2]+"</small></div>"+(c?b("staff:"+x[0],"Improve, "+c+" points",{c:"sm",d:S.pts<c}):'<span class="tag g1">Best</span>')+"</div>"}).join("")+"</div></div>"}
function goalsCard(){var g=S.goal,on=!!S.sch,r=S.rec&&S.rec[S.me],l=[["Win "+g.w+" games",on&&r.w>=g.w?"g1":"",on?r.w+" so far":"This fall"]];if(g.po)l.push(["Make the playoff",S.post&&S.post.f.indexOf(S.me)>=0?"g1":"",S.post?(S.post.f.indexOf(S.me)>=0?"Done":"Missed"):"Decided in December"]);return '<div class="card"><h3>What the athletic director expects</h3><div class="rows">'+l.map(function(x){return '<div class="row"><div class="g">'+x[0]+'</div><span class="tag '+x[1]+'">'+x[2]+"</span></div>"}).join("")+'<div class="row"><div class="g">Job security</div><b class="'+(S.trust>=50?"good":S.trust>=25?"warn":"bad")+'">'+S.trust+" of 100</b></div></div></div>"}
function oddsLine(m){var o=L.odds(m),me=m.h===S.me,p=me?o.p:1-o.p,x=me?o.m:-o.m;return Math.round(Math.max(.01,Math.min(.99,p))*100)+"% to win, "+(Math.abs(x)<1?"a toss-up":(x>0?"favored":"underdogs")+" by "+Math.round(Math.abs(x)))}
var OP=[["bal","Balanced","The coordinator mixes it up"],["run","Run at them","More runs, and a bit better at it"],["quick","Quick throws","Short passes, fewer sacks"],["deep","Take shots","More passing, bigger gains and more risk"]],DP=[["bal","Balanced","The coordinator mixes it up"],["run","Stop the run","Gives up more through the air"],["pass","Protect deep","Gives up more on the ground"],["blitz","Bring pressure","More sacks, more big plays allowed"]];
function season(){
  var u=[["week",S.ph==="over"?"Season review":"This week"],["games","Scores"],["rank",S.post?"Playoff and rankings":"Rankings"],["stats","Stats"]],x=({week:S.ph==="over"?over:week,games:games,rank:ranks,stats:stats})[V.sub]();if(typeof x==="string")x=[x,""];
  return [chips("sub",u,V.sub,"Season").replace('class="chips"','class="chips sub"')+x[0],x[1]]}
function week(){
  var w=S.wk,m=L.gameOf(S.me),h="",sd=goalsCard();
  if(w>0){var p=L.gameOf(S.me,w-1);h+='<div class="card">'+(p&&p.hs!=null?resLine(p,w-1):"<p class=\"mut\">You were off "+(w-1<L.RULES.weeks?"in week "+w:"last week")+".</p>")+"</div>"}
  var nw=S.news.length?'<div class="card"><h3>Around the country</h3><div class="rows">'+S.news.map(function(n){return '<div class="row">'+logo(n.t,"xs")+'<div class="g">'+esc(n.x)+"</div></div>"}).join("")+"</div></div>":"";
  if(m){var o=m.h===S.me?m.a:m.h,y=o>=0?S.sty[o]:0,ov=o>=0?L.ovr(o):null,mo=L.ovr(S.me);
    h+='<div class="card"><h2>'+(m.nm?esc(m.nm)+": ":"")+(m.n?"vs ":m.h===S.me?"vs ":"at ")+(o>=0?rk(o):"")+esc(L.tname(o))+"</h2>"+'<p class="mut">'+(o>=0?rec(o)+", "+(T(o).conf==="Ind"?"independent":T(o).conf)+". ":"An FCS opponent. ")+oddsLine(m)+"."+(o>=0?" "+(y<-.2?"They run almost every down.":y<-.05?"They like to run.":y>.05?"They throw a lot.":"They mix run and pass."):"")+"</p>"+(ov?nums([["Your offense",mo.off],["Their defense",ov.def],["Their offense",ov.off],["Your defense",mo.def]]):"")+
      "<h3>Offense</h3>"+opts("off",OP)+"<h3>Defense</h3>"+opts("def",DP)+"</div>"}
  else h+='<div class="card"><h2>'+(w>=L.RULES.weeks?(w===L.RULES.weeks?"Title weekend":"Your season is over"):"Week off")+'</h2><p class="mut">'+(w===L.RULES.weeks?"The Group of Six leagues play for their titles. Signing day and the 24-team playoff field come next.":w>L.RULES.weeks?"Follow the rest of the playoff under Playoff and rankings.":"No game this week. Recruiting goes on.")+"</p></div>";
  if(S.rn&&S.rn.length&&w<=L.RULES.weeks+1)sd+='<div class="card"><h3>Recruits who decided</h3><div class="rows">'+S.rn.map(function(r){return '<div class="row">'+logo(r.t,"xs")+'<div class="g"><b>'+esc(r.n)+"</b> "+stars(r.st)+" "+r.p+"<small>"+(r.t===S.me?"Committed to you":"Chose "+esc(T(r.t).name))+"</small></div></div>"}).join("")+"</div></div>";
  if(S.cls)sd+=classCard();
  var inj=L.me().filter(function(p){return p.j>0}).sort(function(a,b){return b.o-a.o});if(inj.length&&m)sd='<div class="card"><h3>Out this week</h3><p class="mut">'+inj.map(function(p){return esc(p.n)+" ("+p.p+" "+p.o+", back in "+p.j+(p.j===1?" week":" weeks")+")"}).join("; ")+".</p></div>"+sd;
  return [h+nw,sd+staffCard()]}
function opts(k,l){return '<div class="opt" role="group">'+l.map(function(x){return '<button type="button" data-a="plan:'+k+":"+x[0]+'" aria-pressed="'+(S.plan[k]===x[0])+'"><b>'+x[1]+"</b>"+x[2]+"</button>"}).join("")+"</div>"}
function resLine(m,w){var me=m.h===S.me,a=me?m.hs:m.as,c=me?m.as:m.hs,o=me?m.a:m.h;return '<div class="row"><div class="g"><h2>'+(a>c?'<span class="good">Beat</span> ':'<span class="bad">Lost to</span> ')+esc(L.tname(o))+" "+Math.max(a,c)+"\u2013"+Math.min(a,c)+(m.ot?" in overtime":"")+"</h2><small>"+L.WK(w)+(m.nm?", "+esc(m.nm):"")+"</small></div>"+(S.box[w]?b("box:"+w,"Box score",{c:"sm"}):"")+"</div>"}
function classCard(){var c=S.cls;return '<div class="card"><h3>Signing day: '+ORD(c.rk)+" ranked class</h3><div class=\"rows\">"+c.mine.slice().sort(function(a,b){return a.rk-b.rk}).slice(0,12).map(function(r){return '<div class="row"><span class="pos">'+r.p+'</span><div class="g"><b>'+esc(r.n)+"</b> "+stars(r.st)+"<small>No. "+r.rk+" in the country"+(r.$?", "+money(r.$):"")+"</small></div></div>"}).join("")+(c.mine.length>12?'<p class="mut sm">And '+(c.mine.length-12)+" more.</p>":c.mine.length?"":'<p class="mut">Nobody signed with you.</p>')+"</div></div>"}
/* The Heisman ceremony (awards.js), when the season ends */
function heisShow(){return {sport:"cfb",year:S.yr,rounds:[{award:"Heisman Trophy",people:S.aw.slice(0,4).map(function(x){var t=T(x.t);return {n:x.n,team:t.name,pos:x.p,line:line(S.st[x.i],x.p).split(", ").slice(0,3).join(", "),c1:t.c1,c2:t.c2,logo:"https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500/"+t.espn+".png&w=200&h=200",mine:x.t===S.me}})}]}}
function over(){
  var h=S.hist[S.hist.length-1],o='<div class="card"><h2>'+(h.ch===S.me?"National champions!":esc(h.fate)+"")+"</h2>"+nums([["Record",h.w+"\u2013"+h.l],["Final rank",h.rk<=25?"No. "+h.rk:ORD(h.rk)],["Recruiting class",ORD(h.cls)],["Job security",S.trust+(S.dT?" ("+(S.dT>0?"+":"\u2212")+Math.abs(S.dT)+")":""),S.trust>=50?"good":S.trust>=25?"warn":"bad"]])+(h.conf?"<p>"+esc(h.conf)+" champions.</p>":"")+"<p class=\"mut\">"+esc(T(h.ch).name)+" won the national title over "+esc(T(h.ru).name)+".</p></div>";
  if(S.jobs&&S.jobs.length)o+='<div class="card"><h2>'+(S.fired?"You\u2019ve been let go":"Other schools are calling")+'</h2><p class="mut">'+(S.fired?"Pick your next job.":"Take one of these jobs, or stay where you are.")+'</p><div class="pick">'+S.jobs.map(function(t){return '<button type="button" data-a="job:'+t+'">'+logo(t)+"<span><b>"+esc(T(t).name)+"</b><small>"+rec(t)+", "+T(t).conf+"</small></span></button>"}).join("")+"</div></div>";
  o+='<div class="card"><div class="hd"><h3>Heisman voting</h3><button type="button" class="btn sm" data-award-show>Watch the ceremony</button></div><div class="rows">'+S.aw.map(function(x,i){return '<div class="row"><span class="ov">'+(i+1)+"</span>"+logo(x.t,"xs")+'<div class="g">'+esc(x.n)+"<small>"+x.p+", "+esc(T(x.t).name)+"</small></div><span class=\"sm mut\">"+line(S.st[x.i],x.p)+"</span></div>"}).join("")+"</div></div>";
  return [o,staffCard()+(S.cls?classCard():"")]}
function line(s,p){if(!s)return "";var o=[];if(s.att>5)o.push(s.py+" pass yds, "+(s.ptd||0)+" TD, "+(s.int||0)+" INT");if(s.car>5)o.push((s.ry||0)+" rush yds, "+(s.rtd||0)+" TD");if(s.rec>0)o.push(s.rec+(s.rec===1?" catch, ":" catches, ")+s.cy+" yds, "+(s.ctd||0)+" TD");if(s.tk)o.push(s.tk+" tackles");if(s.sk)o.push(s.sk+" sacks");if(s.di)o.push(s.di+" INT");if(s.fga)o.push((s.fgm||0)+"/"+s.fga+" FG");return o.join(", ")}

/* ---------- Team ---------- */
function team(){
  if(!V.pos)V.pos=SD[V.sd][0];
  var d=L.depth(S.me,true),o=L.ovr(S.me),P=V.pos||"QB",h='<div class="card lst">'+posCards()+'<div class="lh"><h2>Depth chart</h2>'+pick("ps","Position",L.POS.map(function(p){return [p,L.PNAME[p]]}),P)+"</div>"+'<p class="sm mut">'+L.PNAME[P]+", "+L.START[P]+(L.START[P]===1?" starter":" starters")+". Backups play some at most spots.</p><div class=\"rows\">"+d[P].map(function(p,i){return '<div class="row"><span class="ov '+ovc(p.o)+'">'+p.o+'</span><div class="g">'+pl(p.i,p.n)+(i<L.START[P]?' <span class="tag">Starter</span>':"")+(p.j?' <span class="tag g3">Out '+p.j+"</span>":"")+(p.so?' <span class="tag g2">Sitting out</span>':"")+"<small>"+L.YR[p.y]+", could reach "+p.t+", "+money(p.$)+(p.gs&&p.o!==p.gs?', <span class="good">+'+(p.o-p.gs)+" this season</span>":"")+'</small></div><span class="step"><button type="button" data-a="up:'+p.i+'" aria-label="Move '+esc(p.n)+' up"'+(i?"":" disabled")+'>\u2191</button><button type="button" data-a="dn:'+p.i+'" aria-label="Move '+esc(p.n)+' down"'+(i<d[P].length-1?"":" disabled")+">\u2193</button></span></div>"}).join("")+'</div><div class="chips">'+b("auto","Put the best players first",{d:!Object.keys(S.dep).length})+"</div></div>";
  var sr=function(k){return Math.round(o.u[k])};
  return [h,'<div class="card"><h3>Your units</h3>'+nums([["Overall",Math.round(o.all)],["Offense",o.off],["Defense",o.def]])+'<div class="rows">'+[["po","Passing offense"],["ro","Running offense"],["pd","Pass defense"],["rd","Run defense"]].map(function(x){return '<div class="row"><div class="g">'+x[1]+"</div><b>"+sr(x[0])+"</b></div>"}).join("")+"</div></div>"+(S.ph==="camp"?names("In from the portal",S.in):"")+names("Freshmen",L.me().filter(function(p){return p.y===1}))+staffCard()]}

/* ---------- Recruits ---------- */
function recruits(){
  if(!S.rcs){
    var d=L.depth(S.me,true),out=L.POS.map(function(k){var l=d[k].filter(function(p){return p.y>=4});return [k,l,d[k].length-l.length]}).sort(function(a,b){return (L.WANT[b[0]]-b[2])/L.WANT[b[0]]-(L.WANT[a[0]]-a[2])/L.WANT[a[0]]});
    return ['<div class="card lst"><h2>Plan the class of '+(S.yr+1)+'</h2><p class="mut">Recruiting opens when the season starts. You\'ll have '+L.HRS()+" hours a week to spend until signing day in December. These are the spots you\'ll have to fill: everyone listed is a senior or fifth-year player.</p><div class=\"rows\">"+out.map(function(x){var n=Math.max(0,L.WANT[x[0]]-x[2]);return '<div class="row"><span class="pos">'+x[0]+'</span><div class="g"><b>'+L.PNAME[x[0]]+"</b><small>"+(x[1].length?"Could be gone: "+x[1].map(function(p){return esc(p.n)+" "+p.o}).join(", "):"No seniors")+'</small></div><span class="tag '+(n?"g2":"g1")+'">'+(n?"Need "+n:"Set")+"</span></div>"}).join("")+"</div></div>",names("Your incoming freshmen",L.me().filter(function(p){return p.y===1}))+staffCard()]}
  var hs=L.HRS(),used=L.hoursUsed(),mine=S.rcs.filter(function(r){return r.c===S.me}),done=!!S.cls,m=L.gameOf(S.me),homeG=m&&m.h===S.me&&S.wk<L.RULES.weeks;
  var h='<div class="card"><h2>Class of '+(S.yr+1)+"</h2>"+nums([["Hours this week",used+"/"+hs,used<hs&&!done?"warn":""],["Promised money",money(L.recSpent())+" of "+money(L.recCap())],["Committed",mine.length]])+(done?"":'<p class="sm mut">Hours and money raise a recruit\'s interest every week until he picks a school, by signing day at the latest. Hours stay set from week to week. '+(homeG?"You're home this week, so you can host up to four visits. A win makes them count for more.":"Visits need a home game.")+"</p>")+"</div>",sd=(done?classCard():"")+(mine.length&&!done?'<div class="card"><h3>Committed to you</h3><div class="rows">'+mine.slice().sort(function(a,b){return a.rk-b.rk}).map(function(r){return '<div class="row"><span class="pos">'+r.p+'</span><div class="g"><b>'+esc(r.n)+"</b> "+stars(r.st)+"<small>No. "+r.rk+"</small></div></div>"}).join("")+"</div></div>":"")+staffCard();h=h.replace('class="card"','class="card lst"');
  var gap=function(r){return r.u-Math.max.apply(null,r.s.map(function(x){return x[1]}))},l=S.rcs.filter(function(r){return (!V.pos||r.p===V.pos)}),f=V.rf;
  if(f==="mine")l=l.filter(function(r){return r.h||r.$||r.v||r.c===S.me});else l=l.filter(function(r){return r.c<0});
  if(f==="fit")l.sort(function(a,b){return (gap(b)-b.rk*.012)-(gap(a)-a.rk*.012)});
  h+='<div class="card">'+chips("rf",[["best","Top ranked"],["fit","Good chance for you"],["mine","Your board"]],f,"List")+posChips()+'<div class="rows">'+l.slice(0,V.more||30).map(function(r){
    var bd=L.board(r),me=bd.filter(function(x){return x.t===S.me})[0],top=bd[0],open=r.c<0&&!done;
    return '<div class="row"><span class="pos">'+r.p+'</span><div class="g"><b>'+esc(r.n)+"</b> "+stars(r.st)+"<small>No. "+r.rk+", scouts give him "+L.scout(r)+" potential, "+(r.ask?"wants "+money(r.ask):"scholarship is enough")+"<br>"+(r.c>=0?(r.c===S.me?'<span class="good">Committed to you</span>':"Committed to "+esc(T(r.c).name)):(me?(top.t===S.me?'<span class="good">You lead</span>'+(bd[1]?" by "+Math.max(1,Math.round(top.v-bd[1].v))+" over "+esc(T(bd[1].t).name):""):esc(T(top.t).name)+" leads you by "+Math.max(1,Math.round(top.v-me.v))):"Likes "+bd.slice(0,3).map(function(x){return esc(T(x.t).name)}).join(", ")+(gap(r)>-4?'. <span class="good">Interested in you</span>':gap(r)>-14?". You'd have work to do":'. <span class="mut">A long shot</span>')))+"</small></div>"+
      (open?'<div class="chips" role="group" aria-label="Hours a week for '+esc(r.n)+'">'+[0,2,5,10].map(function(x){return '<button type="button" data-a="hr:'+r.i+":"+x+'" aria-pressed="'+(r.h===x)+'">'+x+"h</button>"}).join("")+(homeG&&!r.v?'<button type="button" data-a="vis:'+r.i+'" aria-pressed="false">Visit</button>':r.vn?'<button type="button" aria-pressed="true" disabled>Visiting</button>':"")+"</div>"+(r.ask&&(r.h||r.$||r.v)?stepper("rm:"+r.i,r.$,r.n):""):"")+"</div>"}).join("")+(l.length?"":'<p class="mut">'+(f==="mine"?"Give a recruit some hours and he'll show up here.":"Nobody left here.")+"</p>")+"</div>"+(l.length>(V.more||30)?b("more","Show more"):"")+"</div>";
  return [h,sd]}

/* ---------- Scores and standings ---------- */
function gameBox(m,w){var f=m.hs!=null,row=function(t,s,o,at){return '<div class="'+(f?(s>o?"w":"lo"):"")+'">'+logo(t,"xs")+"<span>"+(t>=0?rk(t):"")+esc(L.tname(t))+"</span><b>"+(f?s:"")+"</b></div>"};return '<div class="gm'+(m.h===S.me||m.a===S.me?" me":"")+'">'+row(m.a,m.as,m.hs)+row(m.h,m.hs,m.as)+(m.nm||m.ot?"<small>"+esc(m.nm||"")+(m.ot?(m.nm?", ":"")+"overtime":"")+"</small>":"")+(S.box[w]&&(m.h===S.me||m.a===S.me)?b("box:"+w,"Box score",{c:"sm"}):"")+"</div>"}
function games(){
  if(!S.sch)return '<div class="card"><p class="mut">The schedule comes out when the season starts.</p></div>';
  var W=S.sch.length,w=V.wk==null?Math.min(W-1,Math.max(0,S.wk>0&&S.ph==="season"?S.wk-1:S.wk)):Math.min(V.wk,W-1),h='<div class="card"><h3>Your season</h3><div class="scroll"><table><tbody>'+S.sch.map(function(l,i){var m=L.gameOf(S.me,i);if(!m)return "";var me=m.h===S.me,o=me?m.a:m.h,a=me?m.hs:m.as,c=me?m.as:m.hs;return '<tr><td class="l mut">'+L.WK(i)+'</td><td class="l">'+(m.n?"vs ":me?"vs ":"at ")+(o>=0?rk(o):"")+tm(o)+(m.c?"":' <span class="mut sm">'+(m.nm?esc(m.nm):"non-conference")+"</span>")+"</td><td>"+(a==null?"":(a>c?'<span class="good">W</span> ':'<span class="bad">L</span> ')+a+"\u2013"+c)+"</td></tr>"}).join("")+"</tbody></table></div></div>";
  h+='<div class="card"><div class="row"><h3 class="g">Scores</h3><select id="wk" aria-label="Week">'+S.sch.map(function(x,i){return '<option value="'+i+'"'+(i===w?" selected":"")+">"+L.WK(i)+"</option>"}).join("")+"</select></div>";
  var rv=L.rev(),g=S.sch[w].slice().sort(function(a,b){var v=function(m){return (m.h===S.me||m.a===S.me?-999:0)+Math.min(rv[m.h]||200,rv[m.a]||200)};return v(a)-v(b)});h+='<div class="mg">'+g.map(function(m){return gameBox(m,w)}).join("")+"</div></div>";
  return h}
function ranks(){
  if(!S.rk||!S.sch)return '<div class="card"><p class="mut">Rankings start with the season.</p></div>';
  var h="",x=S.post,W=L.RULES.weeks;
  if(x){h+='<div class="card"><h2>Playoff</h2><div class="brk">'+[1,2,3,4,5].map(function(k){var l=S.sch[W+k];return l?"<div><h3>"+L.WK(W+k)+"</h3>"+l.filter(function(m){return m.po}).map(function(m){var f=m.hs!=null,r=function(t,s,o){return '<div class="'+(f?(s>o?"w":"lo"):"")+'">'+logo(t,"xs")+'<span><span class="mut">'+(x.f.indexOf(t)+1)+"</span> "+esc(T(t).ab)+"</span><b>"+(f?s:"")+"</b></div>"};return '<div class="gm'+(m.h===S.me||m.a===S.me?" me":"")+'" style="margin-bottom:6px">'+r(m.h,m.hs,m.as)+r(m.a,m.as,m.hs)+"</div>"}).join("")+"</div>":""}).join("")+'</div><p class="sm mut">Seeds 1 to 8 skip the first round. First out: '+x.out.map(function(t){return esc(T(t).name)}).join(", ")+".</p></div>"}
  h+='<div class="two"><div class="card"><h2>Top 25</h2><table><tbody>'+S.rk.slice(0,25).map(function(t,i){return '<tr class="'+(t===S.me?"me":"")+'"><td>'+(i+1)+'</td><td class="l">'+logo(t,"xs")+" "+tm(t)+"</td><td>"+rec(t)+"</td></tr>"}).join("")+"</tbody></table>"+(S.rk.indexOf(S.me)>=25?'<p class="sm mut">You are '+ORD(S.rk.indexOf(S.me)+1)+".</p>":"")+"</div>";
  var c=V.cf||T(S.me).conf;h+='<div class="card"><div class="row"><h2 class="g">Standings</h2><select id="cf" aria-label="Conference">'+L.CONFS.map(function(k){return '<option value="'+k+'"'+(k===c?" selected":"")+">"+(k==="Ind"?"Independents":k)+"</option>"}).join("")+'</select></div><table><thead><tr><th class="l">Team</th><th>Conf</th><th>All</th></tr></thead><tbody>'+L.standings(c).map(function(t){var r=S.rec[t];return '<tr class="'+(t===S.me?"me":"")+'"><td class="l">'+logo(t,"xs")+" "+rk(t)+tm(t)+(S.champ&&S.champ[c]===t?' <span class="tag g1">Champion</span>':"")+"</td><td>"+r.cw+"\u2013"+r.cl+"</td><td>"+rec(t)+"</td></tr>"}).join("")+"</tbody></table>"+'<p class="sm mut">'+(L.P4[c]?"The best record wins the league. There is no title game from 2027 on.":c==="Ind"?"":"The top two meet for the title after week 14.")+"</p></div></div>";
  return h}
var ST={pass:["Passing",[["py","Yds"],["ptd","TD"],["int","INT"],["cmp","Cmp"],["att","Att"]]],rush:["Rushing",[["ry","Yds"],["rtd","TD"],["car","Car"]]],recv:["Receiving",[["cy","Yds"],["ctd","TD"],["rec","Rec"],["tgt","Tgt"]]],def:["Defense",[["tk","Tkl"],["sk","Sacks"],["di","INT"]]],sack:["Sacks",[["sk","Sacks"],["tk","Tkl"]]],pick:["Interceptions",[["di","INT"],["tk","Tkl"],["dtd","TD"]]],kick:["Kicking",[["fgm","FG"],["fga","Att"],["xp","XP"]]]};
function stats(){
  if(!S.st||!S.sch)return '<div class="card"><p class="mut">Stats start with the season.</p></div>';
  var k=ST[V.st],l=L.statRows().filter(function(x){return x.s[k[1][0][0]]&&(!V.my||x.t===S.me)}).sort(function(a,b){return b.s[k[1][0][0]]-a.s[k[1][0][0]]}).slice(0,30);
  return '<div class="card">'+chips("st",Object.keys(ST).map(function(x){return [x,ST[x][0]]}),V.st,"Stat")+chips("my",[["0","The country"],["1","Your team"]],V.my?"1":"0","Whose")+'<div class="scroll"><table><thead><tr><th></th><th class="l">Player</th><th class="l">School</th><th>G</th>'+k[1].map(function(x){return "<th>"+x[1]+"</th>"}).join("")+"</tr></thead><tbody>"+l.map(function(x,i){return '<tr class="'+(x.t===S.me&&!V.my?"me":"")+'"><td>'+(i+1)+'</td><td class="l">'+(x.t===S.me?pl(x.p.i,x.p.n):esc(x.p.n))+' <span class="mut">'+x.p.p+'</span></td><td class="l">'+logo(x.t,"xs")+" "+esc(T(x.t).ab)+"</td><td>"+(x.s.gp||0)+"</td>"+k[1].map(function(y){return "<td>"+(x.s[y[0]]||0)+"</td>"}).join("")+"</tr>"}).join("")+"</tbody></table></div>"+(l.length?"":'<p class="mut">No games played yet.</p>')+"</div>"}
function hist(){
  if(!S.hist.length)return '<div class="card"><p class="mut">Your seasons will be listed here once the first one ends.</p></div>';
  var w=0,l=0,c=0;S.hist.forEach(function(h){w+=h.w;l+=h.l;if(h.ch===h.t)c++});
  return '<div class="card">'+nums([["Career record",w+"\u2013"+l],["National titles",c],["Seasons",S.hist.length]])+'</div><div class="card"><div class="scroll"><table><thead><tr><th class="l">Year</th><th class="l">School</th><th>Record</th><th>Rank</th><th class="l">Finish</th><th class="l">National champion</th><th class="l">Heisman</th></tr></thead><tbody>'+S.hist.slice().reverse().map(function(h){return '<tr><td class="l">'+h.yr+'</td><td class="l">'+esc(T(h.t).name)+"</td><td>"+h.w+"\u2013"+h.l+"</td><td>"+h.rk+'</td><td class="l">'+esc(h.fate)+(h.conf?", "+h.conf+" champion":"")+'</td><td class="l">'+esc(T(h.ch).name)+'</td><td class="l">'+esc(h.he.n)+", "+esc(T(h.he.t).ab)+"</td></tr>"}).join("")+"</tbody></table></div></div>"}

/* ---------- Sheets ---------- */
var back=null;
function sheet(h,lab){if($("sheet").hidden)back=document.activeElement;$("sheet").innerHTML='<div role="dialog" aria-modal="true" aria-label="'+esc(lab)+'">'+h+'<div class="acts">'+b("close","Close")+"</div></div>";$("sheet").hidden=false;var e=$("sheet").querySelector("button");if(e)e.focus({preventScroll:true})}
function shut(){$("sheet").hidden=true;$("sheet").innerHTML="";if(back&&back.isConnected)back.focus({preventScroll:true})}
function plSheet(id){
  var p=L.find(id);if(!p)return;var s=S.st&&S.st[id],r=L.risk(p);
  sheet('<div class="hd"><div><h2>'+esc(p.n)+'</h2><p class="mut">'+L.PNAME[p.p]+", "+L.YR[p.y].toLowerCase()+(p.r?"":p.w?", walk-on":"")+"</p></div>"+logo(S.me)+"</div>"+nums([["Rating",p.o,ovc(p.o)],["Could reach",p.t],["Pay",money(p.$)],["Market value",money(r.ask)],["Seasons left after this",L.RULES.years-p.y]])+(s?"<p>"+(s.gp||0)+" games: "+(line(s,p.p)||"no stats at his position")+".</p>":"")+(p.j?'<p class="bad">Hurt, back in '+p.j+(p.j===1?" week.":" weeks.")+"</p>":"")+(p.so?'<p class="warn">Sitting out this season after a second transfer.</p>':"")+(S.ph!=="season"&&S.ph!=="over"?'<div class="acts">'+b("cut:"+id,"Release him")+"</div>":""),p.n)}
function teamSheet(t){
  var o=L.ovr(t),d=L.depth(t,true),x=T(t);
  sheet('<div class="hd">'+logo(t,"big")+"<div><h2>"+esc(x.name)+" "+esc(x.nick)+'</h2><p class="mut">'+(x.conf==="Ind"?"Independent":x.conf)+(S.rec?", "+rec(t):"")+"</p></div></div>"+nums([["Overall",Math.round(o.all)],["Offense",o.off],["Defense",o.def]])+'<div class="scroll"><table><tbody>'+L.POS.map(function(k){return '<tr><td class="l mut">'+k+'</td><td class="l" style="white-space:normal">'+d[k].slice(0,L.START[k]).map(function(p){return esc(p.n)+" <b>"+p.o+"</b>"+(p.j?' <span class="bad sm">out</span>':"")}).join(", ")+"</td></tr>"}).join("")+"</tbody></table></div>",x.name)}
function boxSheet(w){sheet(boxHTML(S.box[w]),"Box score")}
function boxHTML(x){
  var m=x.m,A=[m.h,m.a],nm=A.map(L.tab);var q=x.ln[0].map(function(v,i){return i<4||m.ot});
  var h='<h2>'+esc(L.tname(m.a))+" "+m.as+", "+esc(L.tname(m.h))+" "+m.hs+'</h2><div class="scroll"><table><thead><tr><th class="l"></th>'+["1","2","3","4","OT"].filter(function(v,i){return q[i]}).map(function(v){return "<th>"+v+"</th>"}).join("")+"<th>T</th></tr></thead><tbody>"+[1,0].map(function(i){return '<tr><td class="l">'+esc(nm[i])+"</td>"+x.ln[i].filter(function(v,j){return q[j]}).map(function(v){return "<td>"+v+"</td>"}).join("")+"<td><b>"+(i?m.as:m.hs)+"</b></td></tr>"}).join("")+"</tbody></table></div>";
  var r=function(l,f){return "<tr><td>"+f(x.tm[1])+'</td><th style="text-align:center">'+l+"</th><td>"+f(x.tm[0])+"</td></tr>"};
  h+="<table><thead><tr><th>"+esc(nm[1])+"</th><th></th><th>"+esc(nm[0])+"</th></tr></thead><tbody>"+r("Total yards",function(t){return t.yd})+r("Passing",function(t){return t.py})+r("Rushing",function(t){return t.ry})+r("First downs",function(t){return t.fd})+r("Third downs",function(t){return t.m3+"/"+t.d3})+r("Turnovers",function(t){return t.to})+r("Possession",function(t){return Math.floor(t.top/60)+":"+("0"+Math.round(t.top%60)).slice(-2)})+"</tbody></table>";
  [1,0].forEach(function(i){var l=x.box[i];h+="<h3>"+esc(L.tname(A[i]))+'</h3><div class="rows">'+(l.length?l.filter(function(y){return !(y.s.tk&&y.s.tk<4&&!y.s.sk&&!y.s.di&&Object.keys(y.s).length<=2)}).map(function(y){return '<div class="row"><span class="pos">'+y.p+'</span><div class="g">'+esc(y.n)+'<small>'+line2(y.s)+"</small></div></div>"}).join(""):'<p class="mut">No player stats for FCS teams.</p>')+"</div>"});return h}
function line2(s){var o=[];if(s.att)o.push((s.cmp||0)+"/"+s.att+", "+(s.py||0)+" yds, "+(s.ptd||0)+" TD, "+(s.int||0)+" INT");if(s.car)o.push(s.car+(s.car===1?" run, ":" runs, ")+(s.ry||0)+" yds"+(s.rtd?", "+s.rtd+" TD":""));if(s.rec)o.push(s.rec+(s.rec===1?" catch, ":" catches, ")+(s.cy||0)+" yds"+(s.ctd?", "+s.ctd+" TD":""));if(s.fga)o.push((s.fgm||0)+"/"+s.fga+" FG");if(s.xp)o.push(s.xp+" XP");if(s.tk)o.push(s.tk+" tackles");if(s.sk)o.push(s.sk+(s.sk===1?" sack":" sacks"));if(s.di)o.push(s.di+" INT");return o.join("; ")}
function menu(){sheet('<h2>My GM: College Football</h2><p class="mut">The game saves in this browser after every move.</p><div class="acts">'+b("quit","Pick a different school")+'</div><h3>The rules it follows</h3><p class="sm">Real rules as of December 2026: a 105-man roster, five seasons in five years with no redshirts, a $21.3M cap on what a school can share with all its athletes, one portal window in January, and a 24-team playoff from 2027 with no title games in the four power leagues. Power champions and the best Group of Six team get in automatically.</p><p class="sm">From 2028 a player\'s second transfer costs him a season. Congress passed that in December 2026 and it was waiting to be signed. Group of Six title games are still undecided, so the game keeps them.</p><p class="sm">Ratings come from '+esc(L.SRC)+' and belong to Electronic Arts. Budgets, prices, ceilings and prestige are our estimates.</p>',"Menu")}

/* ---------- Watching and calling a game ---------- */
function watch(){var G=L.playMine();if(!G)return;var m=L.gameOf(S.me);GV={G:G,m:m,me:m.h===S.me?0:1,call:!!V.call,i:0,auto:0,b:null,done:false};$("game").hidden=false;document.body.style.overflow="hidden";$("app").inert=$("bar").inert=true;gdraw();$("game").scrollTop=0}
function gplay(c){var G=GV.G,n=G.log.length,d=G.o===GV.me;if(G.over)return;if(c)d?G.step(c):G.step(null,c);else G.step();if(G.log.length===n&&!G.over)return gplay();gshow(n)}
function gshow(from){var l=GV.G.log.slice(from);GV.e=l.filter(function(e){return e.y!=null}).pop()||GV.e;GV.txt=l.map(function(e){return e.tx}).join(" ");gdraw();anim()}
function clock(e){return e.ot?"OT"+(e.ot>1?e.ot:""):(["","1st","2nd","3rd","4th"][e.q])+" "+Math.floor(e.ck/60)+":"+("0"+e.ck%60).slice(-2)}
function spot(o,y){var G=GV.G;return y===50?"midfield":y<50?G.ab(o)+" "+y:G.ab(1-o)+" "+(100-y)}
var OC=[["run","Run"],["short","Short pass"],["med","Medium pass"],["deep","Deep pass"]],DC=[["base","Base"],["run","Stop the run"],["pass","Cover deep"],["blitz","Blitz"]];
function gdraw(){
  var G=GV.G,h=G.t[0],a=G.t[1],o=G.o,me=GV.me,e=G.log[G.log.length-1],side=function(i){return '<div class="t">'+logo(G.t[i].t,"big")+'<span class="n'+(!G.over&&o===i?" has":"")+'">'+(G.t[i].t>=0?rk(G.t[i].t):"")+esc(G.t[i].name)+"</span><b>"+G.sc[i]+"</b></div>"};
  var dn=G.over?"":ORD(G.d)+" & "+(G.to>=100?"goal":Math.max(1,G.to-G.y))+" at "+(G.y===50?"midfield":"the "+esc(spot(o,G.y)));
  var x='<div class="hd"><div><h3>'+(GV.m.nm?esc(GV.m.nm):L.WK(S.wk))+"</h3></div>"+(G.over?"":'<label class="sm"><input type="checkbox" id="gc"'+(GV.call?" checked":"")+"> Call the plays yourself</label>")+"</div>";
  x+='<div class="sb">'+side(1)+'<div class="c">'+(G.over?"Final":e?clock({q:G.q,ck:Math.max(0,Math.round(G.ck)),ot:G.ot}):"Kickoff")+'<br><span class="mut" style="font-size:16px">'+dn+"</span></div>"+side(0)+"</div>";
  x+='<canvas id="fld" role="img" aria-label="The field. '+(G.over?"Game over":esc(G.ab(o))+" ball, "+dn)+'"></canvas><p class="say" aria-live="polite">'+esc(GV.txt||(G.t[1].name+" at "+G.t[0].name+". "+G.ab(o)+" gets the ball first."))+"</p>";
  if(G.over)x+='<div class="acts">'+b("gdone","Finish the week",{c:"main"})+"</div>";
  else{x+='<div class="acts">';
    if(GV.call){x+=(o===me?OC:DC).map(function(c){return b("call:"+c[0],c[1],{c:"main"})}).join("");if(o===me){if(G.d===4&&!G.ot)x+=b("call:punt","Punt");if(G.y>=55)x+=b("call:fg","Field goal, "+(117-G.y)+" yards")}x+=b("gnext",o===me?"Coach decides":"Coach\u2019s call")}
    else x+=b("gnext","Next play",{c:"main"})+b("gauto",GV.auto?"Pause":"Play on its own");
    x+=b("gdrive","Skip this drive")+b("gend","Skip to the end")+"</div>"}
  x+='<div class="card"><h3>Play by play</h3><div class="log">'+G.log.slice().reverse().slice(0,220).map(function(p){return '<div class="row"><span>'+(p.k==="end"?"":clock(p))+'</span><div class="g">'+(p.k2==="td"||p.k==="fg"&&p.ok||p.k2==="saf"?"<b>"+esc(p.tx)+" "+esc(G.ab(1))+" "+p.sc[1]+", "+esc(G.ab(0))+" "+p.sc[0]+"</b>":esc(p.tx))+"</div></div>"}).join("")+"</div></div>";
  var f=document.activeElement&&document.activeElement.getAttribute("data-a");$("game").innerHTML='<div role="dialog" aria-label="Game">'+x+"</div>";var q=f&&$("game").querySelector('[data-a="'+f+'"]');if(!q)q=$("game").querySelector(".btn.main");if(q)q.focus({preventScroll:true});field(1)}
/* The field from above. Home attacks to the right; k runs 0 to 1 while the ball moves */
function field(k){
  var c=$("fld");if(!c)return;var G=GV.G,W=c.clientWidth||600,H=Math.round(W*.34),D=window.devicePixelRatio||1;if(c.width!==Math.round(W*D)){c.width=Math.round(W*D);c.height=Math.round(H*D);c.style.height=H+"px"}
  var x=c.getContext("2d"),u=W/120,X=function(o,y){return (o===0?10+y:110-y)*u},i;x.setTransform(D,0,0,D,0,0);
  for(i=0;i<10;i++){x.fillStyle=i%2?"#1d5a34":"#1a5230";x.fillRect((10+i*10)*u,0,10*u+1,H)}
  [0,1].forEach(function(o){var t=G.t[o].t,col=t>=0?T(t).c1:"#39475a";x.fillStyle=col;x.fillRect(o===0?0:110*u,0,10*u,H);x.save();x.translate((o===0?5:115)*u,H/2);x.rotate(o===0?-Math.PI/2:Math.PI/2);x.fillStyle=ink(col);x.font="700 "+Math.min(5.4*u,H*1.5/Math.max(6,G.t[o].name.length))+'px "Barlow Condensed",sans-serif';x.textAlign="center";x.textBaseline="middle";x.fillText(G.t[o].name.toUpperCase(),0,0);x.restore()});
  x.strokeStyle="rgba(255,255,255,.5)";x.lineWidth=1;x.fillStyle="rgba(255,255,255,.6)";x.font="600 "+Math.max(10,2.6*u)+'px "Barlow Condensed",sans-serif';x.textAlign="center";
  for(i=0;i<=20;i++){x.globalAlpha=i%2?.35:1;x.beginPath();x.moveTo((10+i*5)*u,0);x.lineTo((10+i*5)*u,H);x.stroke()}x.globalAlpha=1;for(i=1;i<10;i++)x.fillText(i<=5?i*10:100-i*10,(10+i*10)*u,H-5);
  if(!G.over){var l=function(y,col){x.strokeStyle=col;x.lineWidth=2.5;x.beginPath();x.moveTo(X(G.o,y),0);x.lineTo(X(G.o,y),H);x.stroke()};if(k>=1){l(G.y,"#6fb7ff");if(G.to<100)l(G.to,"#ffd84a")}}
  /* This drive, one line a play */
  var dv=GV.e?GV.e.dv:0,P=G.log.filter(function(p){return p.dv===dv&&p.y!=null&&p.k!=="kneel"}),n=Math.max(9,P.length),bx=null,by=H/2;
  P.forEach(function(p,j){var y=H*.1+(H*.74)*(j+.5)/n,last=j===P.length-1,q=last?k:1,a=X(p.o,p.y),e=X(p.o,p.k==="fg"?Math.min(108,p.ok?108:104):p.y2),z=a+(e-a)*q;x.strokeStyle=p.k==="pen"?"#ffd84a":p.k==="inc"||p.k==="int"||p.k==="sack"?"#ff9b9b":p.k==="run"?"#fff":p.k==="punt"||p.k==="fg"?"#c9d4e0":"#9fd0ff";x.lineWidth=last?3:2;x.globalAlpha=last?1:.6;x.setLineDash(p.k==="run"||p.k==="sack"||p.k==="pen"?[]:[5,4]);x.beginPath();x.moveTo(a,y);var arc=p.k==="run"||p.k==="sack"||p.k==="pen"?0:Math.min(H*.2,Math.abs(e-a)*.25),yy=y-arc*4*q*(1-q);if(arc){for(i=1;i<=20;i++){var s=q*i/20;x.lineTo(a+(e-a)*s,y-arc*4*s*(1-s))}}else x.lineTo(z,y);x.stroke();x.setLineDash([]);x.globalAlpha=1;if(last){bx=z;by=yy}});
  if(bx==null||(GV.G.dv!==dv&&k>=1&&!G.over)){bx=X(G.o,G.y);by=H/2}
  x.save();x.translate(bx,by);x.rotate(-.35);x.fillStyle="#9a5424";x.strokeStyle="#fff";x.lineWidth=1.3;x.beginPath();x.ellipse(0,0,Math.max(6,1.25*u),Math.max(3.8,.8*u),0,0,7);x.fill();x.stroke();x.restore()}
var raf=0;function anim(){cancelAnimationFrame(raf);if(matchMedia("(prefers-reduced-motion:reduce)").matches)return field(1);var s=null;raf=requestAnimationFrame(function f(t){if(!GV)return;if(s==null)s=t;var k=Math.min(1,(t-s)/520);field(k<1?1-Math.pow(1-k,2)*.999:1);if(k<1)raf=requestAnimationFrame(f)})}
function auto(){clearTimeout(GV&&GV.tm);if(!GV||!GV.auto)return;GV.tm=setTimeout(function(){if(!GV||!GV.auto)return;gplay();if(GV.G.over){GV.auto=0;gdraw();return}auto()},1700)}
function gclose(){clearTimeout(GV.tm);var G=GV.G;GV=null;$("game").hidden=true;$("game").innerHTML="";document.body.style.overflow="";$("app").inert=$("bar").inert=false;L.playWeek(G);V.tab="home";V.sub="week";V.wk=null;save();draw();scrollTo(0,0)}

/* ---------- Clicks ---------- */
var A={
  resume:function(){S=L.load(V.old);V.old=null;V.tab="home";draw();scrollTo(0,0)},
  "new":function(t){if(V.old&&V.sure!==t){V.sure=t;sheet("<h2>Start over at "+esc(T(+t).name)+'?</h2><p class="mut">This replaces your saved game at '+esc(T(V.old.me).name)+'.</p><div class="acts">'+b("new:"+t,"Start over",{c:"main"})+"</div>","Start over");return}shut();V.sure=null;V.old=null;S=L.create(+t);V.tab="home";V.pos="";save();draw();scrollTo(0,0)},
  quit:function(){saveNow();V.old=S;S=null;V.q="";V.sure=null;shut();draw();scrollTo(0,0)},
  menu:menu,close:function(){V.sure=null;shut()},
  tab:function(t){V.tab=t;V.more=0;V.pos="";draw();scrollTo(0,0)},sub:function(t){V.sub=t;draw()},sd:function(k){V.sd=k;V.pos="";draw()},wkgo:function(i){V.tab="season";V.sub="games";V.wk=+i;draw();scrollTo(0,0)},
  match:function(i){var p=L.find(+i);if(say(L.setPay(+i,L.value(p)))){ch();toast(p.n+" is at his price",true)}},
  pos:function(p){V.pos=p||"";V.more=0;draw()},sort:function(s){V.sort=s;draw()},aff:function(){V.aff=!V.aff;draw()},more:function(){V.more=(V.more||40)+60;draw()},
  st:function(s){V.st=s;draw()},my:function(v){V.my=v==="1";draw()},rf:function(v){V.rf=v;V.more=0;draw()},
  pl:function(i){plSheet(+i)},team:function(t){teamSheet(+t)},box:function(w){boxSheet(+w)},
  port:function(i){var e=S.por.filter(function(x){return x.p.i===+i})[0];if(!e)return;var l=e.s.map(function(x){return {t:x[0],o:x[1],v:L.like(e,x[0],x[1])}});if(e.me)l.push({t:S.me,o:e.me,v:L.like(e,S.me,e.me)});l.sort(function(a,b){return b.v-a.v});sheet("<h2>"+esc(e.p.n)+'</h2><p class="mut">'+L.PNAME[e.p.p]+", "+L.YR[e.p.y].toLowerCase()+" from "+esc(T(e.f).name)+"</p>"+nums([["Rating",e.p.o],["Could reach",e.p.t],["Wants",money(e.ask)]])+"<h3>His offers, best first in his eyes</h3><div class=\"rows\">"+(l.map(function(x){return '<div class="row">'+logo(x.t,"xs")+'<div class="g">'+esc(T(x.t).name)+"</div><b>"+money(x.o)+"</b></div>"}).join("")||'<p class="mut">None yet.</p>')+"</div>",e.p.n)},
  pay:function(i,d){var p=L.find(+i);if(say(L.setPay(+i,bump(p.$,L.value(p),+d))))ch()},
  keepall:function(){var d=L.depth(S.me,true),l=[];L.POS.forEach(function(k){d[k].slice(0,L.START[k]).forEach(function(p){l.push(p)})});l.sort(function(a,b){return b.o-a.o});var miss=0;l.forEach(function(p){var v=L.value(p);if(v>p.$&&L.setPay(p.i,v))miss++});ch();toast(miss?"Ran out of money with "+miss+(miss===1?" starter":" starters")+" still short of his price":"Every starter is at his price",!miss)},
  open:function(){L.openPortal();V.tab="home";V.pos="";V.more=0;ch();scrollTo(0,0)},
  offa:function(i){var e=S.por.filter(function(x){return x.p.i===+i})[0];if(say(L.offer(+i,e.ask)))ch()},
  offx:function(i){L.offer(+i,0);ch()},
  off:function(i,d){var e=S.por.filter(function(x){return x.p.i===+i})[0];if(say(L.offer(+i,bump(e.me,e.ask,+d))))ch()},
  day:function(){L.portalDay();V.tab="home";V.pos="";V.more=0;ch();scrollTo(0,0)},
  season:function(){if(say(L.startSeason())){V.tab="home";V.sub="week";V.wk=null;V.pos="";ch();scrollTo(0,0)}else{V.tab="roster";draw()}},
  week:function(){L.playWeek();V.wk=null;if(V.tab!=="rec"){V.tab="home";if(V.sub==="stats")V.sub="week"}ch();scrollTo(0,0)},
  watch:watch,
  next:function(){L.nextYear();V.tab="home";V.sub="week";V.pos="";ch();scrollTo(0,0)},
  job:function(t){L.nextYear(+t);V.tab="home";V.pos="";ch();scrollTo(0,0)},
  plan:function(k,v){S.plan[k]=v;ch()},staff:function(k){if(L.staffUp(k))ch()},
  up:function(i){L.move(+i,true);ch()},dn:function(i){L.move(+i,false);ch()},auto:function(){L.auto();ch()},
  cut:function(i){var p=L.find(+i);if(!p)return;shut();L.cut(+i);ch();toast(p.n+" was released",true)},
  hr:function(i,h){if(say(L.setHours(+i,+h)))ch()},vis:function(i){if(say(L.visit(+i)))ch()},rm:function(i,d){var r=L.rec(+i);if(say(L.setMoney(+i,bump(r.$||(+d>0?bump(r.ask,r.ask,-1):0),r.ask,+d))))ch()},
  gnext:function(){gplay()},call:function(c){gplay(c)},gauto:function(){GV.auto=GV.auto?0:1;if(GV.auto)gplay();gdraw();auto()},
  gdrive:function(){var d=GV.G.dv,n=GV.G.log.length;while(!GV.G.over&&GV.G.dv===d)GV.G.step();gshow(Math.max(n,GV.G.log.length-1));},
  gend:function(){GV.auto=0;GV.G.finish();gshow(GV.G.log.length-1)},gdone:gclose};
function ch(){save();draw()}
document.addEventListener("click",function(ev){var e=ev.target.closest("[data-a]");if(ev.target===$("sheet")){V.sure=null;return shut()}if(!e||e.disabled)return;var p=e.getAttribute("data-a").split(":");if(A[p[0]])A[p[0]](p[1],p[2])});
document.addEventListener("input",function(ev){if(ev.target.id==="q"){V.q=ev.target.value;var s=ev.target.selectionStart;start(V.old);var q=$("q");q.focus();q.setSelectionRange(s,s)}});
document.addEventListener("change",function(ev){var i=ev.target.id;if(i==="ps"){V.pos=ev.target.value;V.more=0;if(V.pos)V.sd=SD.off.indexOf(V.pos)>=0?"off":"def";draw()}if(i==="ks"||i==="ns"){V[i]=ev.target.value;draw()}if(i==="wk"){V.wk=+ev.target.value;draw()}if(i==="cf"){V.cf=ev.target.value;draw()}if(i==="gc"&&GV){V.call=GV.call=ev.target.checked;GV.auto=0;gdraw()}});
document.addEventListener("keydown",function(ev){
  var rl=ev.target.closest&&ev.target.closest(".rail"),st={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[ev.key];if(rl&&st){ev.preventDefault();var l=[].slice.call(rl.children),n=l[(l.indexOf(ev.target)+st+l.length)%l.length];n.focus();n.click();return}
  if(ev.key==="Escape"&&!$("sheet").hidden){V.sure=null;shut()}});
addEventListener("resize",function(){if(GV)field(1)});
loadSave(function(s){V.old=s&&s.v===1?s:null;draw()});
})();
