/* The page for the college basketball GM game. All rules live in engine.js. */
(function(){
"use strict";
var D=window.CBB,G=null,$=function(i){return document.getElementById(i)},app=$("app"),bar=$("bar"),dlg=$("dlg");
var U={rv:"",rq:"",tab:"season",ks:"ask",kp:"",lg:"top",conf:null,rp:"",rs:"best",show:40,q:"",sc:"-1",stat:2,open:null,last:null};
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return "&#"+c.charCodeAt(0)+";"})}
function T(t){return D.teams[t]}
function money(k){k=k||0;if(!k)return "$0";var s=k<0?"−":"";k=Math.abs(k);return s+(k>=1000?"$"+(k/1000).toFixed(k>=9950?1:2)+"M":"$"+Math.round(k)+"K")}
function pct(x){return x>.99?"99%":x<.01?"1%":Math.round(x*100)+"%"}
function lum(h){var n=parseInt(h.slice(1),16),f=[n>>16,n>>8&255,n&255].map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*f[0]+.7152*f[1]+.0722*f[2]}
function ink(h){return lum(h)>.3?"#06080c":"#fff"}
function lift(h){   // the school's color, lighter when it's too dark to read on this page, with its hue kept
  var n=parseInt(h.slice(1),16),r=(n>>16)/255,g=(n>>8&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,l=(mx+mn)/2,s=d?d/(1-Math.abs(2*l-1)):0,
    H=!d?0:mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4,o=h;
  function hex(){var c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(H%2-1)),m=l-c/2;return "#"+[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][Math.floor(H)%6].map(function(v){return ("0"+Math.round((v+m)*255).toString(16)).slice(-2)}).join("")}
  while(lum(o)<.2&&l<.95){l+=.02;o=hex()}return o;
}
function css(t){return "--t:"+T(t).c1+";--ti:"+ink(T(t).c1)}
function LOGO(t){return "https://a.espncdn.com/i/teamlogos/ncaa/500/"+T(t).id+".png"}
function logo(t,big){return '<span class="logo'+(big?" big":"")+'" style="'+css(t)+'"><img src="'+LOGO(t)+'" alt="" loading="lazy" data-ab="'+esc(T(t).ab)+'"></span>'}
document.addEventListener("error",function(e){var i=e.target;if(i.tagName!=="IMG")return;if(i.dataset.ab)i.parentNode.textContent=i.dataset.ab;else i.remove()},true);
function day(d){return new Date(Date.UTC(G.y-1,10,1+d)).toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"})}
function hgt(h){return Math.floor(h/12)+"'"+h%12+'"'}
function rk(t){var i=G?G.top.indexOf(t):-1;return i<0?"":'<small class="rk">#'+(i+1)+"</small> "}
function nm(t){return rk(t)+esc(T(t).n)}
function wl(t){return G.t[t].w+"–"+G.t[t].l}
function ord(n){var s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])}
function per(s,i){return s&&s[0]?(s[i]/s[0]).toFixed(1):"–"}
function pc(a,b){return b?(100*a/b).toFixed(0)+"%":"–"}
function toast(t,bad){var e=$("toast");e.textContent=t;e.className=bad?"bad":"";e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(function(){e.hidden=true},3600)}

// ---- saving: IndexedDB, because a whole league is too big for localStorage ----
function db(mode,f){return new Promise(function(ok,no){var r=indexedDB.open("cbb-gm",1);r.onupgradeneeded=function(){r.result.createObjectStore("s")};r.onerror=function(){no(r.error)};
  r.onsuccess=function(){var x=r.result.transaction("s",mode),q=f(x.objectStore("s"));x.oncomplete=function(){r.result.close();ok(q.result)};x.onerror=function(){no(x.error)}}})}
var sv=null;
function save(){clearTimeout(sv);sv=setTimeout(flush,250)}
function flush(){clearTimeout(sv);sv=null;if(!G)return Promise.resolve();return db("readwrite",function(s){return s.put(E.clean(),"main")}).catch(function(){toast("Couldn't save in this browser. Use Save file to keep your game.",1)})}
addEventListener("pagehide",function(){if(sv)flush()});

// ---- pick a school ----
var saved=null;
function home(){
  document.body.classList.remove("mygm");
  document.documentElement.style.removeProperty("--accent");document.documentElement.style.removeProperty("--ink");bar.hidden=true;
  app.innerHTML='<a class="btn sm back" href="#">← Teams</a><header class="hero"><h1>My GM</h1><p>Take over any Division I men’s program in the middle of this season, with its real roster, record and schedule. Win games, recruit, work the transfer portal and spend your NIL money.</p></header>'
   +(saved?'<div class="card row sp"><div class="row">'+logo(saved.me,1)+'<div><h3>'+esc(T(saved.me).n)+", "+(saved.y-1)+"–"+String(saved.y).slice(2)+'</h3><small>'+saved.t[saved.me].w+"–"+saved.t[saved.me].l+", season "+(saved.years+1)+' here</small></div></div><button class="btn pri" data-a="cont">Continue</button></div>':"")
   +'<div class="pickbar"><label class="vh" for="q">Search schools</label><input type="search" id="q" placeholder="Search schools" value="'+esc(U.q)+'"><label class="vh" for="cf">Conference</label><select id="cf"><option value="-1">All conferences</option>'
   +D.confs.map(function(c,i){return '<option value="'+i+'"'+(U.sc==i?" selected":"")+">"+c[0]+"</option>"}).join("")+'</select><button class="btn" data-a="up">Open a save file</button></div><div class="schools" id="sch"></div>'
   +'<p class="mu" style="margin-top:22px;font-size:13px">Rosters, stats and schedules through '+esc(D.asOf)+' are from the open <a href="https://github.com/sportsdataverse/hoopr-mbb-data" style="color:inherit">hoopR</a> data (CC BY 4.0). Ratings, budgets and player pay are this game’s own estimates. High school recruits are made up. Logos belong to their schools. Not affiliated with any school or the NCAA.</p>';
  schools();
}
function schools(){
  var q=U.q.trim().toLowerCase(),l=T0().filter(function(x){var t=T(x[0]);return (U.sc<0||t.c==U.sc)&&(!q||(t.n+" "+t.m+" "+t.ab).toLowerCase().indexOf(q)>=0)});
  $("sch").innerHTML=l.map(function(x){var t=T(x[0]);return '<button data-a="take" data-t="'+x[0]+'" style="'+css(x[0])+'">'+logo(x[0])+'<span><b>'+esc(t.n)+'</b><small>'+esc(t.m)+" · "+D.confs[t.c][0]+'</small></span><em>'+ord(x[1])+'<small>strength</small></em></button>'}).join("")||'<p class="mu">No school matches that.</p>';
}
var T0_=null;function T0(){return T0_||(T0_=D.teams.map(function(t,i){return [i,t.o+t.d]}).sort(function(a,b){return b[1]-a[1]}).map(function(x,i){return [x[0],i+1]}))}
function begin(t){U.pick=0;G=E.start(D,t,Math.floor(Math.random()*2e9)+1);U.tab="season";U.last=null;save();draw(1)}

// ---- frame ----
var IC={coach:"M9 4h6v3H9zM8 5H6v15h12V5h-2M9 12l2 2 4-4M9 17h6",season:"M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8",stay:"M4 20h16M5 15l9-9 3 3-9 9H5zM13 7l3 3",portal:"M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4",
  recruit:"M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M3 20c0-4 3-6 7-6 1.500 0 2.800.3 4 .8M18 14v6M15 17h6",roster:"M7 3v3c0 3-1 4-3 5l1 10h14l1-10c-2-1-3-2-3-5V3h-3a3 3 0 0 1-6 0z",games:"M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 15l2 2 5-4",
  league:"M4 6h16M4 12h16M4 18h16M9 6v12",money:"M12 3v18M16.500 7c-1-1.300-2.600-2-4.500-2-2.500 0-4.500 1.200-4.500 3.300 0 4.700 9.500 2.300 9.500 7 0 2.200-2.200 3.700-5 3.700-2.200 0-4-.8-5-2.300",history:"M12 7v5l3.500 2M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500",more:"M5 12h.01M12 12h.01M19 12h.01"};
function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+IC[k]+'"/></svg>'}
// Tabs run down the left like the NFL game. On a phone the first four for this part of the year sit along the bottom, the rest under More.
function tabs(){
  var l=[["season","Season"],["stay","Keep"]];if(G.ph==="portal"||G.ph==="ready")l.push(["portal","Portal"]);
  return l.concat([["recruit","Recruiting"],["roster","Roster"],["coach","Coach"],["games","Games"],["league","League"],["money","NIL"],["history","History"]]);
}
function near4(){return G.ph==="stay"&&!G.fired?["season","stay","recruit","roster"]:G.ph==="portal"||G.ph==="ready"?["stay","portal","recruit","roster"]:["season","recruit","roster","league"]}
function first(){return G.ph==="stay"&&!G.fired?"stay":G.ph==="portal"||G.ph==="ready"?"portal":"season"}
function todo(k){   // the yellow count on a tab: something there still needs you
  if(k==="stay"&&G.ph==="stay"&&!G.fired)return E.back(G.me).filter(function(p){return E.stayP(p)<.5}).length;
  if(k==="coach")return E.HC.badge();
  if(k==="portal"&&G.ph==="portal")return Math.max(0,E.room(G.me));
  return 0;
}
function yr(y){return (y-1)+"–"+String(y).slice(2)}
function hud(){
  var me=G.me,sp=E.spring(),X=G.t[me],c=E.cash(me),rk=U.rk[me],po=G.ph==="portal"||G.ph==="ready",n=G.ph==="stay"?E.back(me).length+X.cm.length:po?E.CAP-E.room(me):X.ros.length,
    all=sp?X.bud:E.nextBud(me)*.4;
  function m(l,v,x,f,bad){return '<div class="hdm'+(bad?" neg":"")+'"><span>'+l+"</span><b>"+v+(x?" <small>"+x+"</small>":"")+'</b><i><u style="transform:scaleX('+Math.max(0,Math.min(1,f)).toFixed(3)+')"></u></i></div>'}
  return m(sp?"NIL left":"NIL for recruits",money(c),"",c/(all||1),c<0)+m(sp?"Next roster":"Roster",n,"of "+E.CAP,n/E.CAP,n>E.CAP)+(po&&X.ros.length<5?m("Returning strength","–","",0):m(po?"Returning strength":"Strength",ord(rk),"of 365",(366-rk)/365))+m("Trust",Math.round(G.trust),"",G.trust/100,G.trust<30);
}
function stages(){
  var sp=E.spring(),d=["1–3","4–6","7–9","10–12","13–15"],l=sp?["Keep or let go"].concat(d.map(function(x){return "Portal, days "+x}),"Roster set"):["Regular season","Conference tournament","NCAA tournament","Offseason"],
    at=G.ph==="portal"?G.rd:G.ph==="ready"?6:G.ph==="conf"?1:G.ph==="ncaa"?2:0;
  return '<ol class="stg" aria-label="'+(sp?"The offseason":"The season")+'">'+l.map(function(x,i){return '<li class="'+(i<at?"done":i===at?"now":"")+'"'+(i===at?' aria-current="step"':"")+">"+x+(i===at?'<small> · '+(i+1)+" of "+l.length+"</small>":"")+"</li>"}).join("")+"</ol>"
   +'<p class="stp">'+(G.fired?"<b>You’ve been let go.</b> Pick your next school on the Season tab.":({
     season:"<b>Week "+G.wk+" of "+E.LASTWK+".</b> Pick a game plan on the Season tab, set minutes on the Roster tab, and use this week’s "+G.hrs+" hours on recruits.",
     conf:"<b>Conference tournaments.</b> Win yours and you’re in the NCAA tournament.",ncaa:"<b>The NCAA tournament.</b> 76 teams, one loss and you’re out.",
     stay:"<b>Step 1: decide who to keep.</b> Set each player’s pay on the Keep tab. When you open the portal, anyone who isn’t happy enters it, and so do players from every other school.",
     portal:"<b>Step 2: fill your open scholarships.</b> Make offers on the Portal and Recruiting tabs. Players choose every few days, and the portal closes after 15.",
     ready:"<b>Step 3: start the next season.</b> The portal has closed and your roster is set."})[G.ph])+"</p>";
}
function coming(){   // who's on next season's team as things stand
  var X=G.t[G.me],b=G.ph==="portal"||G.ph==="ready"?X.ros:E.back(G.me);return [b,X.cm];
}
// Where a player counts: your own men where the depth chart has them, everyone else by size
var DS={};
function mine_(){var d=E.depth(G.me);DS={};E.SPOTS.forEach(function(s){d[s].forEach(function(p){DS[p.id]=s})})}
function at(p){return DS[p.id]||E.spot(p)}
function needs(on){   // on: which filter a tap sets, U.rp (recruiting, portal) or U.kp (keep)
  mine_();var c=coming(),l=c[0].concat(c[1]),op=E.CAP-l.length,wo=c[1].filter(function(p){return p.wo}).length;
  function r(p){return Math.round(p.y?p.r:p.sr||p.r)}
  function last(p){return p.n.replace(/ (Jr\.?|Sr\.?|I{2,3}|IV)$/,"").split(" ").slice(1).join(" ")||p.n}
  var z=E.SPOTS.map(function(s){return [s,l.filter(function(p){return at(p)===s}).sort(function(a,b){return r(b)-r(a)})]}),sh=z.filter(function(q){return q[1].length<E.NEED});
  return '<div class="nd"><h3>'+yr(G.y+1)+" roster</h3><small>"+c[0].length+(E.spring()?" returning, ":" can return, ")+(c[1].length-wo)+" signed, "+(wo?wo+" walk-on"+(wo>1?"s":"")+", ":"")+(op<0?-op+" too many":op+" open")+". "
   +(sh.length?"Need "+sh.map(function(q){return (E.NEED-q[1].length)+" at "+q[0]}).join(", ")+".":"Three at every spot.")+"</small><div>"
   +z.map(function(q){var n=q[1].length,w=E.NEED-n;return '<button data-a="spot" data-k="'+on+'" data-v="'+q[0]+'" aria-pressed="'+(U[on]===q[0])+'"><span>'+E.SPOTN[q[0]]+"</span><span class=\"ab\">"+q[0]+"</span><b>"+n+"<i>/"+E.NEED+'</i></b><small class="'+(w>0?"w":"")+'">'+(w>0?"need "+w:w<0?-w+" extra":"set")+"</small><small>"+(n?q[1].slice(0,3).map(function(p){return esc(last(p))+" "+r(p)}).join("<br>"):"Nobody yet")+"</small></button>"}).join("")+"</div></div>";
}
function side(k){
  var X=G.t[G.me],cm=X.cm.filter(function(p){return !p.wo}),off=G.rec.concat(G.por||[]).filter(function(p){return p.of&&p.to==null}),h="",ks=E.rate(G.me).k;
  if(k!=="season")h+='<div class="sg"><h3>'+cm.length+" signed for "+yr(G.y+1)+"</h3><div>"+[5,4,3,2,0].map(function(n){
    var f=function(p){return n?!p.y&&p.star===n:!!p.y},a=cm.filter(f).length,o=off.filter(f).length;return '<div class="'+(a||o?"":"no")+'"><span>'+(n?n+"-star":"Transfer")+"</span><b>"+a+"</b><small>"+(o?o+" offered":"no offers")+"</small></div>"}).join("")+"</div></div>";
  if(k==="recruit"){var cs=E.classes(),me=cs.findIndex(function(x){return x[0]===G.me});if(cs[0][1])h+='<div class="card"><h3>Best recruiting classes</h3>'+cs.slice(0,5).concat(me>4?[cs[me]]:[]).filter(function(x){return x[1]||x[0]===G.me}).map(function(x){return '<div class="cr'+(x[0]===G.me?" me":"")+'"><small>'+(x[1]?cs.indexOf(x)+1:"–")+"</small>"+logo(x[0])+"<span>"+nm(x[0])+"</span><small>"+x[2]+" signed</small></div>"}).join("")+"</div>"}
  h+=goalCard();
  if(X.ros.length>4)h+='<div class="card"><h3>What this team does well</h3><div class="sk">'+E.SK.map(function(n,i){return "<span>"+n+'</span><div class="meter"><i style="width:'+Math.max(0,Math.min(100,ks[i]))+'%"></i></div><b>'+Math.round(ks[i])+"</b>"}).join("")+"</div></div>";
  if(k==="season")h+='<div class="card"><h3>News</h3>'+news(8)+"</div>";
  return "<aside>"+h+"</aside>";
}
function draw(top){
  if(!G)return home();
  var me=G.me,c=lift(T(me).c1),r=document.documentElement.style;r.setProperty("--accent",c);r.setProperty("--ink",ink(c));document.body.classList.add("mygm");
  var tb=tabs(),n4=near4(),a=document.activeElement,fk=a&&a.dataset&&a.dataset.a?["a","k","i","d","v"].filter(function(k){return a.dataset[k]!=null}).map(function(k){return "[data-"+k+'="'+a.dataset[k]+'"]'}).join(""):"";
  if(!tb.some(function(x){return x[0]===U.tab}))U.tab=first();
  U.rk=E.ranks();
  var pl=E.table(G.t[me].c).indexOf(me)+1,y=scrollY,k=U.tab,wide=k==="league"||k==="games"||k==="history"||k==="coach";
  app.innerHTML='<header class="top"><button class="tm" data-a="other" aria-haspopup="dialog" aria-label="'+esc(T(me).n)+', look at another school">'+logo(me,1)+"<h1>"+nm(me)+'</h1><i aria-hidden="true"></i></button><small>'+wl(me)+" · "+ord(pl)+" in "+D.confs[G.t[me].c][0]+'</small></header>'
   +'<div class="r"><a class="btn sm back" href="#">← Teams</a><button class="btn sm" data-a="menu">Save file</button></div><div class="hud" role="group" aria-label="Your team right now">'+hud()+"</div>"
   +'<nav class="tabs" aria-label="My GM">'+tb.map(function(x){var n=todo(x[0]);return '<button data-a="tab" data-k="'+x[0]+'"'+(x[0]===k?' aria-current="page"':"")+(n4.indexOf(x[0])<0?' class="xm"':"")+">"+icon(x[0])+"<span>"+x[1]+"</span>"+(n?'<em>'+n+'<span class="vh"> to settle</span></em>':"")+"</button>"}).join("")
   +'<button data-a="moretabs" class="mo" aria-haspopup="dialog"'+(n4.indexOf(k)<0?' aria-current="page"':"")+">"+icon("more")+"<span>"+(n4.indexOf(k)<0?tb.filter(function(x){return x[0]===k})[0][1]:"More")+"</span></button></nav>"
   +stages()+'<div class="gl'+(wide?" one":"")+'"><main>'+V[k]()+"</main>"+(wide?"":side(k))+"</div>";
  foot();if(top)scrollTo(0,0);else scrollTo(0,y);
  if(fk){a=app.querySelector(fk);if(a)a.focus({preventScroll:true})}
  if(window.AwardShow)AwardShow.watch(G,G.ph==="stay"&&G.aw?G.y:0,woodenShow,function(){return !!G&&location.hash==="#gm"});
}
// the Wooden Award ceremony (awards.js), when the season ends
function woodenShow(){
  var a=G.aw;return {sport:"cbb",year:G.y,rounds:[{award:"Wooden Award",people:[a.poy].concat(a.aa.filter(function(x){return x[2]!==a.poy[2]})).slice(0,5).map(function(x){var t=T(x[1]);
    return {n:x[0],team:t.n,pos:x[3],line:x[4]+" points, "+x[5]+" rebounds, "+x[6]+" assists",c1:t.c1,c2:t.c2,logo:"https://a.espncdn.com/i/teamlogos/ncaa/500/"+t.id+".png",mine:x[1]===G.me}})}]};
}
function foot(){
  var p="",b="",x=G.ph;
  function go(k,t,c){return '<button class="btn '+(c==null?"pri":c)+'" data-a="go" data-k="'+k+'">'+t+"</button>"}
  if(x==="season"){var al=E.myWeek(G.wk),l=al.filter(function(g){return g[5]==null});
    p="<b>Week "+G.wk+" of "+E.LASTWK+"</b><br><small>"+(l.length?l.map(function(g){var o=g[1]===G.me?g[2]:g[1];return (g[3]?"vs ":g[1]===G.me?"vs ":"at ")+nm(o)}).join(", "):al.length?"Your games are done. Play the rest of the country":"No games this week")+"</small>";
    b=go("sim","Sim season","")+watchB()+go("week",al.length&&!l.length?"Finish the week":"Sim the week")}
  else if(x==="conf"){var a=E.alive();p="<b>Conference tournaments</b><br><small>"+(a?opp("Waiting for an opponent"):"You’re out. The rest play on.")+"</small>";b=watchB()+go("conf",G.held?"Finish the round":"Sim the round")}
  else if(x==="ncaa"){a=E.alive();var k=G.br.rs.length;p="<b>"+E.RN[k]+"</b><br><small>"+(a?E.nextOpp()==null?"You wait for the winner of an Opening Round game":(k===0&&G.br.cur.indexOf(G.me)>=0?"You start in the round of 64. ":"")+opp(""):G.br.seed[G.me]?"You’re out. The rest play on.":"You didn’t make the field")+"</small>";
    b=(a?"":go("ncaaAll","Finish the tournament",""))+watchB()+go("ncaa",G.held?"Finish the round":k===6?"Sim the title game":"Sim the "+(k===0?"Opening Round":"round"))}
  else if(x==="stay"){if(G.fired){p="<b>You’ve been let go</b><br><small>Pick your next school on the Season tab</small>";b='<button class="btn pri" data-a="tab" data-k="season">See your options</button>'}
    else{var e=E.stayErr();p="<b>"+money(E.cash(G.me))+(e==="over"?" over":" left")+"</b> of "+money(G.t[G.me].bud)+"<br><small>"+(e==="over"?"Lower some offers or let players go":e==="full"?"Too many players: let "+(E.back(G.me).length+G.t[G.me].cm.length-E.CAP)+" go":E.back(G.me).length+" returning, "+G.t[G.me].cm.length+" signed, 15 scholarships")+"</small>";
      if(e==="over")p=p.replace("−","");b='<button class="btn pri" data-a="go" data-k="open"'+(e?" disabled":"")+">Open the portal</button>"}}
  else if(x==="portal"){var out=E.offersOut();p="<b>"+money(E.cash(G.me))+" left</b>, "+E.room(G.me)+" open scholarship"+(E.room(G.me)===1?"":"s")+"<br><small>"+(out?money(out)+" in offers out":"No offers out")+" · "+G.hrs+" hours left</small>";b=go("round","Next few days ("+G.rd+" of "+E.ROUNDS+")")}
  else{p="<b>Your roster is set</b><br><small>"+(G.t[G.me].ros.length+G.t[G.me].cm.length)+" players, "+money(E.owed(G.me))+" of "+money(G.t[G.me].bud)+"</small>";b=go("year","Start the "+G.y+"–"+String(G.y+1).slice(2)+" season")}
  bar.innerHTML='<p>'+p+'</p><div class="bt">'+b+"</div>";bar.hidden=false;document.documentElement.style.setProperty("--acth",bar.offsetHeight+"px");
}
function watchB(){return E.upNext()?'<button class="btn pri" data-a="watch">Watch game</button>':""}
function opp(z){var o=E.nextOpp();return o==null?z:"Next: "+nm(o)+", "+pct(E.winp(G.me,o,1))+" to win"}

// ---- views ----
function plan(ops){
  function set(L,k,df){return '<div class="plan">'+Object.keys(L).map(function(p){
    var e=ops.reduce(function(s,o){return s+E.edge(G.me,o,p)},0)/ops.length,lab=p===df?["mu","Safe"]:e>.6?["g","Looks strong"]:e<-.6?["b","Looks poor"]:["","About even"];
    return '<button data-a="plan" data-k="'+k+'" data-v="'+p+'" aria-pressed="'+((G.plan[k]||df)===p)+'"><b>'+L[p][0]+"</b><small>"+L[p][1]+'</small><i class="'+lab[0]+'">'+lab[1]+"</i></button>"}).join("")+"</div>"}
  return '<h3 style="margin-top:14px">Offense</h3>'+set(E.OFF,"o","bal")+"<h3>Defense</h3>"+set(E.DEF,"d","man");
}
function game(g){
  var h=g[1]===G.me,o=h?g[2]:g[1],done=g[5]!=null,w=done&&(g[5]>g[6])===h,k=g[0]+"-"+g[1]+"-"+g[2];
  return '<div class="gm"><small>'+day(g[0])+(g[8]==="ct"?"<br>Conf. tournament":g[8]==="nc"?"<br>NCAA":g[4]?"<br>Conference":"")+'</small><div class="t">'+logo(o)+"<span>"+(g[3]?"vs ":h?"vs ":"at ")+rk(o)+"<b>"+esc(T(o).n)+'</b><br><small>'+wl(o)+" · "+ord(U.rk[o])+" in strength</small></span></div>"
   +(done?'<div style="text-align:right"><span class="sc '+(w?"g":"b")+'">'+(w?"W ":"L ")+Math.max(g[5],g[6])+"–"+Math.min(g[5],g[6])+(g[7]?" OT":"")+"</span>"+(G.bx[k]?'<br><button class="lnk u" data-a="box" data-k="'+k+'">Box score</button>':"")+"</div>"
     :'<div style="text-align:right"><b>'+pct(h?E.winp(G.me,o,g[3]):1-E.winp(o,G.me,g[3]))+"</b><br><small>to win</small></div>")+"</div>";
}
function news(n){return '<ul class="news">'+(G.news.slice(0,n).map(function(x){return '<li class="'+x[2]+'">'+esc(x[3])+"</li>"}).join("")||'<li>Nothing yet. Play a week.</li>')+"</ul>"}
function goalCard(){return '<div class="card"><div class="row sp"><h3>Athletic director</h3><span>Trust <b class="'+(G.trust>=60?"g":G.trust<30?"b":"w")+'">'+Math.round(G.trust)+'</b> · '+(G.trust>=60?'happy':G.trust<30?'uneasy':'steady')+'</span></div><p>'+(G.ph==="stay"||G.ph==="portal"||G.ph==="ready"?(G.hist[0].met?'<span class="g">Goal met:</span> ':'<span class="b">Goal missed:</span> ')+G.hist[0].goal:"This season’s goal: <b>"+G.goal.x+"</b>")+'</p><small>Below 20 trust you can lose the job, but never after your first season.</small></div>'}
if(E.HC.cfg)E.HC.cfg.done=function(){save();draw()};
var V={
 coach:function(){return E.HC.panel()},
season:function(){
  U.rk=E.ranks();var h="",i,ops;
  if(G.ph==="season"){
    var l=E.myWeek(G.wk),pv=E.myWeek(G.wk-1).filter(function(g){return g[5]!=null});
    ops=l.filter(function(g){return g[5]==null}).map(function(g){return g[1]===G.me?g[2]:g[1]});
    if(pv.length)h+='<div class="card pop" style="margin-top:0"><h3>Last week</h3>'+pv.map(game).join("")+"</div>";
    h+='<div class="card"><h3>This week</h3>'+(l.length?l.map(game).join(""):'<p class="mu">You’re off this week.</p>')+(ops.length?plan(ops):"")+"</div>";
  }else if(G.ph==="conf"||G.ph==="ncaa"){
    var o=E.nextOpp(),mg=G.gs.filter(function(g){return g[8]&&(g[1]===G.me||g[2]===G.me)});
    if(mg.length)h+='<div class="card pop" style="margin-top:0"><h3>Your tournament games</h3>'+mg.slice().reverse().map(game).join("")+"</div>";
    if(o!=null)h+='<div class="card"><h3>Next: '+nm(o)+" ("+pct(E.winp(G.me,o,1))+" to win)</h3>"+plan([o])+"</div>";
    h+='<h2 style="margin:22px 0 4px">'+(G.ph==="ncaa"?"NCAA tournament":D.confs[G.t[G.me].c][0]+" tournament")+"</h2>"+(G.ph==="ncaa"?ncaa():conf(G.ct[G.t[G.me].c]));
  }else{
    var B=G.br,a=G.aw,f=G.hist[0];
    h+='<div class="champ" style="'+css(B.champ)+'">'+logo(B.champ,1)+"<div><b>"+esc(T(B.champ).n)+" wins the title</b><small>Over "+esc(T(B.ru).n)+"</small></div></div>";
    if(G.jobs.length&&G.ph==="stay")h+='<div class="card"><h3>'+(G.fired?"You’ve been let go. These schools will have you":"Other schools are calling")+'</h3><div class="schools">'+G.jobs.map(function(t){return '<button data-a="job" data-t="'+t+'" style="'+css(t)+'">'+logo(t)+"<span><b>"+esc(T(t).n)+"</b><small>"+D.confs[G.t[t].c][0]+" · "+wl(t)+"</small></span><em>"+money(G.t[t].bud)+"<small>budget</small></em></button>"}).join("")+"</div></div>";
    h+='<div class="two"><div class="card"><h3>Your season</h3><p>'+f.w+"–"+f.l+", "+f.cw+"–"+f.cl+" in the league. "+E.finishText(f.f)+".</p><p>Next season’s budget: <b>"+money(G.t[G.me].bud)+"</b> (was "+money(G.t[G.me].lb)+')</p></div><div class="card"><h3>Awards</h3><p>Player of the year: <b>'+esc(a.poy[0])+"</b>, "+esc(T(a.poy[1]).n)+" <small>"+a.poy[4]+" pts, "+a.poy[5]+" reb, "+a.poy[6]+" ast</small></p><p>Freshman of the year: <b>"+esc(a.fr[0])+"</b>, "+esc(T(a.fr[1]).n)+"</p><p>"+D.confs[G.t[G.me].c][0]+" player of the year: <b>"+esc(a.conf[0])+"</b>, "+esc(T(a.conf[1]).n)+'</p><button class="btn sm" data-award-show>Watch the Wooden Award ceremony</button></div></div>';
    h+=ncaa();
  }
  return h;
},
games:function(){
  U.rk=U.rk||E.ranks();var l=G.gs.filter(function(g){return g[1]===G.me||g[2]===G.me}),d=l.filter(function(g){return g[5]!=null}).reverse(),n=l.filter(function(g){return g[5]==null});
  return "<h2>Games</h2>"+(d.length?"":'<p class="mu">Your results and box scores show up here once you play.</p>')+'<div class="two">'+(d.length?'<div class="card"><h3>Results</h3>'+d.map(game).join("")+"</div>":"")+(n.length?'<div class="card"><h3>Coming up</h3>'+n.map(game).join("")+"</div>":"")+"</div>";
},
roster:function(){
  U.rk=E.ranks();mine_();return courtView()+rosterT();
},
recruit:function(){return needs("rp")+market(G.rec,"rec")},
portal:function(){
  var L=G.left.length?'<details class="card" style="margin-top:0"><summary><b>'+G.left.length+" of your players left</b></summary><p>"+G.left.map(function(x){return esc(x[0])+" <small>("+x[1]+")</small>"}).join(", ")+"</p></details>":"";
  var gt=G.t[G.me].cm.filter(function(p){return p.y||p.star});
  if(G.ph==="ready")return L+needs("rp")+"<h2>The portal has closed</h2><p class=\"mu\">You added "+gt.length+" player"+(gt.length===1?"":"s")+". See everyone on the Roster tab.</p>";
  return L+needs("rp")+market(G.por,"por");
},
stay:function(){
  var on=G.ph==="stay",po=G.ph==="portal"||G.ph==="ready",l=G.t[G.me].ros.slice(),b=po?l:l.filter(function(p){return !E.gone(p)}),g=po?[]:l.filter(E.gone);
  if(G.fired)return '<p>You’ve been let go. Pick your next school on the Season tab.</p>';
  function ask(p){return E.askStay(p)}
  var S={ask:function(x,y){return ask(y)-ask(x)||y.r-x.r},r:function(x,y){return y.r-x.r},odd:function(x,y){return E.stayP(x)-E.stayP(y)}},tot=b.reduce(function(s,p){return s+(on?p.cut?0:p.np||0:po?p.np||p.pay||0:ask(p))},0);
  if(!on&&U.ks==="odd")U.ks="ask";
  var v=b.filter(function(p){return !U.kp||at(p)===U.kp}).sort(S[U.ks]);
  function opt(l,v){return l.map(function(x){return '<option value="'+x[0]+'"'+(x[0]===v?" selected":"")+">"+x[1]+"</option>"}).join("")}
  return needs("kp")+'<div class="kh"><h2>'+(po?"Staying for ":"Can come back for ")+yr(G.y+1)+"</h2><span><b>"+b.length+"</b> players · <b>"+money(tot)+"</b> "+(on?"offered":po?"in pay":"in asking prices")+'</span><label class="vh" for="ks">Sort</label><select id="ks">'+opt([["ask","Highest price"],["r","Best rating"]].concat(on?[["odd","Most likely to leave"]]:[]),U.ks)+'</select><label class="vh" for="kp">Position</label><select id="kp">'+opt([["","All positions"]].concat(E.SPOTS.map(function(s){return [s,E.SPOTN[s]+"s"]})),U.kp)+"</select></div>"
   +(on||po?"":'<p class="mu" style="margin:6px 0 0">You set pay here once the season ends. These are today’s asking prices, and they move as players improve.</p>')
   +'<ul class="kl">'+v.map(function(p){var s=on?E.stayP(p):0,a=ask(p);
     return '<li class="'+(p.cut?"cut":"")+'"><div class="ki">'+who(p)+'<div><span class="rt">'+Math.round(p.r)+"</span> "+at(p)+", "+E.YR[p.y]+" · "+(p.pay?money(p.pay)+" now":"no pay now")+" · "+per(p.st,1)+" min, "+per(p.st,2)+" pts</div><small>"+E.TYPES[p.ty]+(on&&p.nq&&p.mk<=60?' <span class="tag w">NBA: '+(p.mk<=30?"1st round":"2nd round")+"</span>":"")+(p.mad?' <span class="tag b">You broke a promise</span>':"")+"</small></div>"
      +(on?'<div class="ka"><b>'+(a?money(a):"$0")+"</b><small>asks</small></div>"+(p.cut?'<div class="kc mu">Letting go</div>':'<span class="step m"><button data-a="np" data-i="'+p.id+'" data-d="-1" aria-label="Offer '+esc(p.n)+' less">−</button><b>'+(p.np?money(p.np):"$0")+'</b><button data-a="np" data-i="'+p.id+'" data-d="1" aria-label="Offer '+esc(p.n)+' more">+</button></span><div class="kc '+(s>.75?"g":s<.45?"b":"w")+'"><b>'+pct(s)+"</b><small>stays</small></div>")
       +'<button class="btn sm" data-a="cut" data-i="'+p.id+'">'+(p.cut?"Keep":"Let go")+"</button>"
       :'<div class="ka"><b>'+money(po?p.np||p.pay:a)+"</b><small>"+(po?"next season":"asks")+"</small></div>")+"</li>"}).join("")+(v.length?"":'<li class="mu">Nobody at that position.</li>')+"</ul>"
   +(g.length?'<p style="margin-top:14px"><b>Leaving:</b> '+g.map(function(p){return esc(p.n)+" <small>("+(p.nba===2?"NBA draft":"out of eligibility")+")</small>"}).join(", ")+"</p>":"")
   +(po&&G.left.length?'<p style="margin-top:14px"><b>Left:</b> '+G.left.map(function(x){return esc(x[0])+" <small>("+x[1]+")</small>"}).join(", ")+"</p>":"")
   +'<p class="mu" style="margin-top:14px;font-size:14px">Players get five years from the day they enroll. A fourth-year player can come back for one more.</p>';
},
league:function(){
  U.rk=U.rk||E.ranks();if(U.conf==null)U.conf=G.t[G.me].c;
  var l=[["top","Top 25"],["conf","Standings"],["stat","Leaders"]];if(G.ct)l.push(["ct","Conference tournaments"]);if(G.br)l.push(["ncaa","NCAA bracket"]);if(G.dr&&G.ph!=="season")l.push(["dr","NBA draft"]);
  if(!l.some(function(x){return x[0]===U.lg}))U.lg="top";
  var h='<div class="chips" style="margin-top:0">'+l.map(function(x){return '<button data-a="lg" data-k="'+x[0]+'" aria-pressed="'+(U.lg===x[0])+'">'+x[1]+"</button>"}).join("")+"</div>";
  var cs='<label class="vh" for="lc">Conference</label><select id="lc">'+D.confs.map(function(c,i){return '<option value="'+i+'"'+(U.conf==i?" selected":"")+">"+c[0]+"</option>"}).join("")+"</select>";
  if(U.lg==="top")h+='<div class="tw"><table><thead><tr><th class="l">Team</th><th>Record</th><th>League</th><th>Last week</th></tr></thead><tbody>'+G.top.map(function(t,i){var p=G.prev.indexOf(t);return row(t,i+1,"<td>"+wl(t)+"</td><td>"+G.t[t].cw+"–"+G.t[t].cl+"</td><td>"+(p<0?"–":p+1)+"</td>")}).join("")+"</tbody></table></div>";
  if(U.lg==="conf")h+=cs+'<div class="tw"><table><thead><tr><th class="l">Team</th><th>League</th><th>Overall</th><th>Strength</th><th class="hs">Scored</th><th class="hs">Allowed</th></tr></thead><tbody>'+E.table(+U.conf).map(function(t,i){var x=G.t[t],n=G.gs.filter(function(g){return g[5]!=null&&(g[1]===t||g[2]===t)}).length||1;return row(t,i+1,"<td><b>"+x.cw+"–"+x.cl+"</b></td><td>"+wl(t)+"</td><td>"+ord(U.rk[t])+'</td><td class="hs">'+(x.pf/n).toFixed(1)+'</td><td class="hs">'+(x.pa/n).toFixed(1)+"</td>")}).join("")+"</tbody></table></div>";
  if(U.lg==="stat"){var a=[];G.t.forEach(function(X,t){X.ros.forEach(function(p){if(p.st&&p.st[0]>=Math.max(3,(X.w+X.l)*.6))a.push([p.st[U.stat]/p.st[0],p,t])})});a.sort(function(x,y){return y[0]-x[0]});
    h+='<div class="chips" style="margin-top:0">'+[[2,"Points"],[3,"Rebounds"],[4,"Assists"],[5,"Steals"],[6,"Blocks"],[10,"Threes"]].map(function(x){return '<button data-a="stat" data-k="'+x[0]+'" aria-pressed="'+(U.stat===x[0])+'">'+x[1]+"</button>"}).join("")+'</div><div class="tw"><table><thead><tr><th class="l">Player</th><th>Per game</th><th>Rating</th></tr></thead><tbody>'
     +a.slice(0,30).map(function(x,i){return "<tr"+(x[2]===G.me?' class="me"':"")+'><td class="l"><span class="row" style="flex-wrap:nowrap"><small style="width:20px">'+(i+1)+"</small>"+logo(x[2])+"<span>"+who(x[1])+"<small>"+nm(x[2])+", "+E.YR[x[1].y]+"</small></span></span></td><td><b>"+x[0].toFixed(1)+"</b></td><td>"+Math.round(x[1].r)+"</td></tr>"}).join("")+"</tbody></table></div>"}
  if(U.lg==="ct")h+=cs+conf(G.ct[+U.conf]);
  if(U.lg==="ncaa")h+=ncaa();
  if(U.lg==="dr")h+='<p>'+G.dr.length+" college players are leaving for the draft"+(G.ph==="stay"?", before your own players decide":"")+'.</p><div class="tw"><table><tbody>'+G.dr.map(function(x,i){return row(x[1],i+1,"<td>"+x[2]+"</td><td>"+E.YR[x[3]]+"</td>",x[0])}).join("")+"</tbody></table></div>";
  return h;
},
money:function(){
  var X=G.t[G.me],sp=E.spring(),l=X.ros.concat(G.ph==="ready"||G.ph==="portal"?X.cm:[]).filter(function(p){return !(sp&&(E.gone(p)||p.cut))}),f=function(p){return sp?p.np||0:p.pay||0};
  l=l.slice().sort(function(a,b){return f(b)-f(a)});var tot=l.reduce(function(s,p){return s+f(p)},0),bud=X.bud,y=sp?G.y+1:G.y;
  var po=G.ph==="portal"||G.ph==="ready",cr=G.t.map(function(_,t){return t}).filter(function(t){return G.t[t].c===X.c}).sort(function(a,b){return G.t[b].bud-G.t[a].bud}),mx=G.t[cr[0]].bud;
  return "<h2>Money for "+(y-1)+"–"+String(y).slice(2)+'</h2><p class="mu">Revenue sharing and NIL deals together. Budgets and pay are estimates made for this game: schools don’t publish them.</p>'
   +'<div class="card"><div class="row sp"><h3>'+money(tot)+" of "+money(bud)+"</h3><span class=\""+(tot>bud?"b":"mu")+'">'+(tot>bud?money(tot-bud)+" over":money(bud-tot)+" left")+'</span></div><div class="meter" style="height:12px"><i style="width:'+Math.min(100,100*tot/bud)+'%"></i></div>'
   +'<dl class="facts" style="margin-bottom:0">'+[["G","Guards"],["F","Forwards"],["C","Centers"]].map(function(q){var s=l.filter(function(p){return p.p===q[0]}).reduce(function(s,p){return s+f(p)},0);return "<div><dt>"+q[1]+"</dt><dd>"+money(s)+" <small>"+(tot?Math.round(100*s/tot):0)+"%</small></dd></div>"}).join("")+(sp?"":"<div><dt>Promised to recruits for next season</dt><dd>"+money(E.owed(G.me))+"</dd></div>")+"</dl></div>"
   +'<div class="two"><div class="card"><h3>Who gets it</h3>'+l.filter(f).map(function(p){return '<div class="sk" style="margin:8px 0;grid-template-columns:minmax(90px,38%) 1fr 62px">'+who(p)+'<div class="meter"><i style="width:'+100*f(p)/(f(l[0])||1)+'%"></i></div><b>'+money(f(p))+"</b></div>"}).join("")
   +'</div><div class="card"><h3>'+D.confs[X.c][0]+' money</h3><small>Solid is what the roster is paid, faint is what’s left of the budget.</small>'+cr.map(function(t){var b=G.t[t].bud,pd=t===G.me?tot:G.t[t].ros.reduce(function(s,p){return s+(po?p.np||p.pay||0:p.pay||0)},0)+(po?G.t[t].cm.reduce(function(s,p){return s+(p.pay||0)},0):0),c=lift(T(t).c1);
     return '<div class="lb'+(t===G.me?" me":"")+'">'+logo(t)+"<span>"+nm(t)+'</span><div style="--c:'+c+'"><i style="width:'+100*b/mx+'%"></i><u style="width:'+100*Math.min(pd,b)/mx+'%"></u></div><b>'+money(Math.max(0,b-pd))+"<small> left of "+money(b)+"</small></b></div>"}).join("")+"</div></div>";
},
history:function(){
  return "<h2>History</h2>"+(G.hist.length?'<div class="tw"><table><thead><tr><th class="l">Season</th><th>Record</th><th class="l">Finish</th><th class="l">Champion</th><th class="l">Player of the year</th></tr></thead><tbody>'+G.hist.map(function(h){return '<tr><td class="l">'+(h.y-1)+"–"+String(h.y).slice(2)+"<small>"+esc(T(h.t).n)+"</small></td><td>"+h.w+"–"+h.l+'</td><td class="l">'+(h.sd?"("+h.sd+") ":"")+E.finishText(h.f)+"<small>"+[h.rg?"League champions":"",h.ct?"Won the league tournament":""].filter(Boolean).join(", ")+'</small></td><td class="l">'+esc(T(h.champ).n)+'</td><td class="l">'+esc(h.aw.poy[0])+"<small>"+esc(T(h.aw.poy[1]).n)+"</small></td></tr>"}).join("")+"</tbody></table></div>":'<p class="mu">Finish a season and it shows up here.</p>')+'<div class="card"><h3>All news</h3>'+news(80)+"</div>";
}};
function rosterT(){
  var t=G.me,R=G.t[t],m=E.minutes(t),r=E.rate(t),tot=0,l=R.ros.slice().sort(function(a,b){return (m[b.id]||0)-(m[a.id]||0)||b.r-a.r}),k;for(k in m)tot+=m[k];
  var ed=G.ph==="season"||G.ph==="conf"||G.ph==="ncaa",cust=G.min?Object.keys(G.min).reduce(function(s,i){return s+(l.some(function(p){return p.id==i})?G.min[i]:0)},0):200;
  U.rk=E.ranks();
  return '<div class="row sp"><div><h2>Minutes and stats</h2><small>'+ord(U.rk[t])+" of 365 in strength. "+E.SK.map(function(s,i){return s+" "+Math.round(r.k[i])}).join(" · ")+"</small></div>"+(ed?'<div class="row"><span>Minutes <b class="'+(Math.abs(cust-200)<1?"g":"w")+'">'+Math.round(cust)+" of 200</b></span>"+(G.min?'<button class="btn sm" data-a="auto">Let the staff set them</button>':"")+"</div>":"")+"</div>"
   +(ed?'<p class="mu" style="margin-top:6px;font-size:14px">Past 34 minutes a player tires. A lineup short on size or ball handlers pays for it. If minutes don’t add up to 200, the staff evens them out.</p>':"")
   +'<div class="tw"><table><thead><tr><th class="l">Player</th><th>Rating</th>'+(ed?"<th>Minutes</th>":"")+'<th>Pts</th><th>Reb</th><th>Ast</th><th class="hs">FG</th><th class="hs">3P</th><th>Pay</th></tr></thead><tbody>'
   +l.map(function(p){var s=p.st;return '<tr><td class="l">'+who(p)+'<small>'+at(p)+", "+hgt(p.h)+", "+E.YR[p.y]+(p.inj?' <span class="tag b">Out '+(p.inj>=20?"for the season":p.inj+" wk")+"</span>":"")+(p.pr?' <span class="tag w">Promised '+(p.pr==="start"?"a start":"minutes")+"</span>":"")+'</small></td><td><span class="rt">'+Math.round(p.r)+"</span></td>"
     +(ed?'<td><span class="step"><button data-a="min" data-i="'+p.id+'" data-d="-2" aria-label="Fewer minutes for '+esc(p.n)+'">−</button><b>'+Math.round(m[p.id]||0)+'</b><button data-a="min" data-i="'+p.id+'" data-d="2" aria-label="More minutes for '+esc(p.n)+'"'+(p.inj?" disabled":"")+">+</button></span></td>":"")
     +"<td>"+per(s,2)+"</td><td>"+per(s,3)+"</td><td>"+per(s,4)+'</td><td class="hs">'+(s?pc(s[8],s[9]):"–")+'</td><td class="hs">'+(s?pc(s[10],s[11]):"–")+"</td><td>"+(p.pay?money(p.pay):"–")+"</td></tr>"}).join("")+"</tbody></table></div>"
   +(R.cm.length?'<h3 style="margin-top:20px">Signed for next season</h3><div class="tw"><table><tbody>'+R.cm.map(function(p){return '<tr><td class="l">'+who(p)+"<small>"+(p.y?E.YR[p.y]+(p.fr!=null?" from "+esc(T(p.fr).n):""):p.wo?"Walk-on":p.star+"-star recruit")+", "+p.p+", "+hgt(p.h)+"</small></td><td>"+rng(p)+"</td><td>"+(p.pay?money(p.pay):"–")+"</td></tr>"}).join("")+"</tbody></table></div>":"");
}
// The roster on the floor it plays on: five spots, best first, and you drag to change it
function courtView(){
  var F=window.CBBFront,d=E.depth(G.me),m=E.minutes(G.me),t=T(G.me),live=!E.spring(),st=document.documentElement.style;
  var c={};E.SPOTS.forEach(function(s){d[s].forEach(function(p){var l=F.last(p.n);c[l]=(c[l]||0)+1})});
  function ln(p){var l=F.last(p.n);return c[l]>1?p.n[0]+". "+l:l}
  st.setProperty("--t1",t.c1);st.setProperty("--t2",t.c2);st.setProperty("--t3",ink(t.c1));
  return '<div class="kh"><h2>Depth chart</h2><span>'+(live?"Drag a player to change who plays where. Games use this order.":"This is last season’s order. Set the next one once the season starts.")+"</span>"+(live&&(G.dep||G.min)?'<button class="btn sm" data-a="auto">Let the staff set it</button>':"")+'</div><div class="stage dc'+(live?" on":"")+'"><div class="court">'+F.LINES
   +E.SPOTS.map(function(s){return '<div class="spot" data-s="'+s+'" style="left:'+F.AT[s][0]+"%;top:"+F.AT[s][1]+'%"><div class="tank" aria-hidden="true">'+F.TANK+s+"</text></svg></div>"
    +d[s].map(function(p,i){return '<button class="chip'+(i?" bk":"")+(p.inj?" hurt":"")+'" data-a="pl" data-i="'+p.id+'" data-dep="'+s+'"'+(live?' aria-describedby="dch"':"")+'><b>'+esc(ln(p))+"</b><em>"+Math.round(p.r)+"<span>"+(p.inj?"out":Math.round(m[p.id]||0)+" min")+"</span></em></button>"}).join("")+"</div>"}).join("")+'</div></div><p class="lg" id="dch">'+(live?"On a keyboard, the up and down arrows move the player you’re on, and left and right send him to the next spot.":"")+"</p>";
}
var DR=null,dragged=0;
function dropAt(x,y){
  var e=document.elementFromPoint(x,y),sp=e&&e.closest&&e.closest(".dc .spot");if(!sp)return null;
  var c=[].slice.call(sp.querySelectorAll(".chip")).filter(function(q){return !DR||q!==DR.b}),at=c.length,i;for(i=0;i<c.length;i++){var b=c[i].getBoundingClientRect();if(y<b.top+b.height/2){at=i;break}}
  return {el:sp,s:sp.dataset.s,at:at,c:c[at]};
}
function marks(){[].forEach.call(document.querySelectorAll(".spot.to,.chip.ins"),function(e){e.classList.remove("to","ins")})}
function lift_(x,y){DR.on=1;DR.g=document.createElement("div");DR.g.className="ghost";DR.g.textContent=DR.b.querySelector("b").textContent;document.body.appendChild(DR.g);DR.b.classList.add("drag");move(x,y);
  DR.sc=setInterval(function(){if(!DR||!DR.on)return;var v=DR.y<90?-14:DR.y>innerHeight-150?14:0;if(v){scrollBy(0,v);move(DR.x,DR.y)}},30)}
function move(x,y){DR.x=x;DR.y=y;DR.g.style.transform="translate("+(x+10)+"px,"+(y-28)+"px)";marks();var t=DR.t=dropAt(x,y);if(t){t.el.classList.add("to");if(t.c)t.c.classList.add("ins")}}
function drop(ok){var d=DR;if(!d)return;DR=null;clearTimeout(d.tm);clearInterval(d.sc);if(!d.on)return;dragged=Date.now();d.g.remove();marks();d.b.classList.remove("drag");if(ok&&d.t)place(d.id,d.t.s,d.t.at)}
function place(id,sp,at){
  E.setDepth(id,sp,at);save();draw();var p=E.find(id)[0],i=E.depth(G.me)[sp].indexOf(p);
  toast(p.n+(i?" is "+ord(i+1)+" at ":" starts at ")+E.SPOTN[sp].toLowerCase()+", "+Math.round(E.minutes(G.me)[id]||0)+" minutes"+(p.inj?". He’s hurt, so he waits at the bottom":""));
}
app.addEventListener("pointerdown",function(e){var b=e.target.closest(".dc.on .chip");if(!b||e.button>0)return;DR={id:+b.dataset.i,b:b,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,touch:e.pointerType!=="mouse"};
  if(DR.touch)DR.tm=setTimeout(function(){if(DR&&!DR.on){lift_(DR.x0,DR.y0);if(navigator.vibrate)navigator.vibrate(15)}},300)});
document.addEventListener("pointermove",function(e){if(!DR)return;if(DR.on)return move(e.clientX,e.clientY);if(Math.hypot(e.clientX-DR.x0,e.clientY-DR.y0)<7)return;if(DR.touch){clearTimeout(DR.tm);DR=null}else lift_(e.clientX,e.clientY)});
document.addEventListener("pointerup",function(){drop(1)});
document.addEventListener("pointercancel",function(){if(DR&&DR.on)return;drop(0)});
document.addEventListener("touchmove",function(e){if(DR&&DR.on)e.preventDefault()},{passive:false});
document.addEventListener("contextmenu",function(e){if(e.target.closest&&e.target.closest(".dc.on .chip"))e.preventDefault()});
app.addEventListener("keydown",function(e){var b=e.target.closest(".dc.on .chip");if(DR&&DR.on&&e.key==="Escape")return drop(0);if(!b||!/^Arrow/.test(e.key))return;e.preventDefault();
  var id=+b.dataset.i,sp=b.dataset.dep,l=E.depth(G.me)[sp].map(function(p){return p.id}),i=l.indexOf(id),k=E.SPOTS.indexOf(sp);
  if(e.key==="ArrowUp"){if(i)place(id,sp,i-1)}else if(e.key==="ArrowDown"){if(i<l.length-1)place(id,sp,i+1)}else{k+=e.key==="ArrowRight"?1:-1;if(E.SPOTS[k])place(id,E.SPOTS[k],0)}
  b=app.querySelector('.chip[data-i="'+id+'"]');if(b)b.focus({preventScroll:true})});
function row(t,i,rest,nm){return "<tr"+(t===G.me?' class="me"':"")+'><td class="l"><span class="row" style="flex-wrap:nowrap"><small style="width:20px">'+i+"</small>"+logo(t)+"<span>"+(nm?esc(nm)+"<small>"+esc(T(t).n)+"</small>":'<button class="lnk" data-a="team" data-t="'+t+'">'+(typeof i==="number"&&U.tab==="league"&&U.lg==="top"?"":rk(t))+esc(T(t).n)+"</button>")+"</span></span></td>"+rest+"</tr>"}
function who(p){return '<button class="lnk" data-a="pl" data-i="'+p.id+'">'+esc(p.n)+"</button>"}
function rng(p){var s=E.seen(p);return '<span class="rt">'+(s[0]===s[1]?s[0]:s[0]+"–"+s[1])+"</span>"}
function ch(x){return '<span class="cb"><i style="width:'+Math.round(100*x)+'%"></i></span><b>'+pct(x)+"</b>"}
function market(L,k){
  var rec=k==="rec",sp=E.spring(),l=L.filter(function(p){return p.to==null}),room=E.room(G.me),all=l.length,q=U.rq.trim().toLowerCase(),mine=function(p){return p.fav||p.of||p.rel>0},nm_=l.filter(mine).length,mx=sp?E.HOURS+3:E.HOURS;
  if(U.rv==="mine")l=l.filter(mine);
  if(U.rp)l=l.filter(function(p){return E.spot(p)===U.rp});
  if(q)l=l.filter(function(p){return (p.n+" "+(p.s||"")+" "+(p.fr!=null?T(p.fr).n:"")).toLowerCase().indexOf(q)>=0});
  if(U.rv==="can")l=l.filter(function(p){return E.worth(p)<=Math.max(E.cash(G.me),20)});
  if(U.rv==="odds")l=l.slice(0,320).filter(function(p){return mc(p)>=.2});
  if(U.rs==="odds")l=l.slice(0,320).map(function(p){return [mc(p),p]}).sort(function(a,b){return b[0]-a[0]}).map(function(x){return x[1]});
  if(U.rs==="soon")l=l.slice().sort(function(a,b){return a.dw-b.dw});
  if(U.rs==="home")l=l.slice().sort(function(a,b){return E.near(b.s,G.t[G.me].st)-E.near(a.s,G.t[G.me].st)});
  if(U.rs==="price")l=l.slice().sort(function(a,b){return E.worth(a)-E.worth(b)});
  var n=l.length,cs=rec?E.classes():null,cr=rec?cs.findIndex(function(x){return x[0]===G.me}):0;l=l.slice(0,U.show);
  function sel(id,lab,o,v){return '<label class="vh" for="'+id+'">'+lab+'</label><select id="'+id+'">'+o.map(function(x){return '<option value="'+x[0]+'"'+(v===x[0]?" selected":"")+">"+x[1]+"</option>"}).join("")+"</select>"}
  var h='<div class="kh"><h2>'+(rec?"Class of "+G.y:"Transfer portal")+"</h2><span>"+(rec?"Recruits pick a school on their own schedule, so watch the ones about to decide.":"Days "+[0,"1 to 3","4 to 6","7 to 9","10 to 12","13 to 15"][G.rd]+" of 15. Most of the best players choose early.")+'</span></div>'
   +'<div class="rst"><div class="hr"><span>Staff hours</span><b>'+G.hrs+"<i> of "+mx+'</i></b><div class="meter"><i style="width:'+Math.min(100,100*G.hrs/mx)+'%"></i></div></div><div><span>'+(sp?"NIL left":"NIL for recruits")+"</span><b>"+money(E.cash(G.me))+"</b></div><div><span>Offers out</span><b>"+money(E.offersOut())+"</b></div>"+(sp?"<div><span>Open scholarships</span><b>"+room+"</b></div>":"<div><span>Class rank</span><b>"+(cs[cr][1]?ord(cr+1):"–")+"</b></div>")+"</div>"
   +'<div class="rf"><label class="vh" for="rq">Search players</label><input type="search" id="rq" placeholder="Name, school or state" value="'+esc(U.rq)+'" autocomplete="off">'
   +sel("rv","Show",[["","Everyone"],["mine","My board ("+nm_+")"],["can","I can afford"],["odds","I have a real shot"]],U.rv)+sel("rs","Sort",[["best","Best first"],["odds","Best chance"],["soon","Deciding soonest"],["home","Closest to home"],["price","Lowest price"]],U.rs)+"</div>"
   +'<div class="chips sp5"><button data-a="spot" data-k="rp" data-v="" aria-pressed="'+!U.rp+'">All positions</button>'+E.SPOTS.map(function(s){return '<button data-a="spot" data-k="rp" data-v="'+s+'" aria-pressed="'+(U.rp===s)+'" aria-label="'+E.SPOTN[s]+'s">'+s+"</button>"}).join("")+"</div>";
  h+='<p class="mu" role="status" style="font-size:13px">'+n+(n===all?"":" of "+all)+" undecided</p>";
  h+=l.length?'<ul class="rl">'+l.map(function(p){
    var o=E.odds(p),rv=o.filter(function(x){return x[0]!==G.me}).slice(0,3),c=mc(p),now=sp?G.rd:G.wk,soon=p.dw<=now,done=p.sc>=2||p.y;
    return '<li><button class="fv" data-a="fav" data-i="'+p.id+'" aria-pressed="'+!!p.fav+'" aria-label="Keep '+esc(p.n)+' on my board">★</button><div class="ri">'+who(p)+(rec?' <span class="stars" aria-hidden="true">'+"★".repeat(p.star)+'</span><span class="vh">'+p.star+" stars</span>":"")+"<div>"+rng(p)+" "+(rec?"#"+p.rk+" ":"")+E.spot(p)+", "+hgt(p.h)+(rec?", "+p.s:", "+E.YR[p.y]+", "+nm(p.fr))+"</div><small>"+E.TYPES[p.ty]
     +(soon?' <span class="tag b">Decides '+(sp?"in these few days":"this week")+"</span>":!sp&&p.dw===now+1?' <span class="tag w">Decides next week</span>':"")+(p.vis?' <span class="tag g">Visited</span>':"")+(p.of?' <span class="tag g">Offered '+money(p.of.pay)+"</span>":"")+"</small></div>"
     +'<div class="rr"><small>'+(rv.length?"Against":"No rivals")+"</small><div>"+rv.map(function(x){return '<span title="'+esc(T(x[0]).n)+'">'+logo(x[0])+"<small>"+pct(x[1])+'</small><span class="vh"> '+esc(T(x[0]).n)+"</span></span>"}).join("")+"</div></div>"
     +'<div class="kc '+(c>.6?"g":c<.25?"b":"w")+'"><b>'+pct(c)+"</b><small>"+(p.of?"your chance":"if you pay it")+'</small></div><div class="ka"><b>'+money(E.worth(p))+"</b><small>asks</small></div>"
     +'<div class="rb"><button class="btn sm" data-a="quick" data-k="call" data-i="'+p.id+'"'+(G.hrs<1||p.cd?" disabled":"")+' title="1 hour">'+(p.cd?"Called":"Call")+"</button>"+(rec?'<button class="btn sm" data-a="quick" data-k="scout" data-i="'+p.id+'"'+(G.hrs<2||done?" disabled":"")+' title="2 hours">'+(done?"Scouted":"Scout")+"</button>":"")+'<button class="btn sm" data-a="quick" data-k="visit" data-i="'+p.id+'"'+(G.hrs<4||p.vis?" disabled":"")+' title="4 hours">Visit</button><button class="btn sm'+(p.of?"":" pri")+'" data-a="pl" data-i="'+p.id+'">'+(p.of?"Edit offer":"Offer")+"</button></div></li>"}).join("")+"</ul>"
    +(n>l.length?'<p style="margin-top:12px"><button class="btn" data-a="more">Show more ('+(n-l.length)+" left)</button></p>":""):'<p class="mu" style="margin-top:12px">'+(U.rv==="mine"?"Nobody on your board fits. Tap a star, call someone or make an offer to add him.":"Nobody fits that right now.")+"</p>";
  var don=L.filter(function(p){return p.to===G.me});if(don.length)h+='<p style="margin-top:16px"><b>Coming to you:</b> '+don.map(function(p){return esc(p.n)+" <small>("+E.spot(p)+", "+money(p.pay)+")</small>"}).join(", ")+"</p>";
  return h+'<p class="mu" style="margin-top:14px;font-size:13px">A call takes 1 hour, a scouting trip 2 and a visit 4. Hours come back every '+(sp?"few days":"week")+".</p>";
}
function mc(p){if(p.of){var o=E.odds(p).filter(function(x){return x[0]===G.me})[0];return o?o[1]:0}return E.wouldBe(p)}
function bgame(a,b,g){function s(t,sc,w){return t<0||t==null?'<div><i></i><span>To be decided</span></div>':'<div class="'+(w?"win":"")+(t===G.me?" mine":"")+'"><i>'+(U.sd?G.br&&G.br.seed[t]?G.br.seed[t][0]:"":G.top.indexOf(t)>=0?"#"+(G.top.indexOf(t)+1):"")+"</i><span>"+esc(T(t).n)+"</span>"+(sc==null?"":sc)+"</div>"}
  var h=!g||g[1]===a;return '<div class="bg">'+s(a,g?h?g[5]:g[6]:null,g&&(g[5]>g[6])===h)+s(b,g?h?g[6]:g[5]:null,g&&(g[5]>g[6])!==h)+"</div>"}
function conf(x){U.sd=0;var h='<div class="br">';x.rs.forEach(function(r,i){h+="<section><h4>"+(x.rs.length+Math.log2(x.cur.length)-i===1?"Final":x.rs.length+Math.log2(x.cur.length)-i===2?"Semifinals":"Round "+(i+1))+"</h4>"+r.map(function(g){return bgame(g[1],g[2],g)}).join("")+"</section>"});
  if(x.cur.length>1){h+="<section><h4>Next</h4>";for(var i=0;i<x.cur.length;i+=2)if(x.cur[i]>=0&&x.cur[i+1]>=0)h+=bgame(x.cur[i],x.cur[i+1]);h+="</section>"}
  return h+"</div>"+(x.w!=null?'<p><b>'+esc(T(x.w).n)+"</b> won the title.</p>":"")}
function ncaa(){
  var B=G.br,h="",r,k;U.sd=1;if(U.reg==null)U.reg=B.seed[G.me]?B.seed[G.me][1]:0;
  h='<div class="chips">'+E.REG.map(function(n,i){return '<button data-a="reg" data-k="'+i+'" aria-pressed="'+(U.reg===i)+'">'+n+"</button>"}).join("")+'<button data-a="reg" data-k="4" aria-pressed="'+(U.reg===4)+'">Final Four</button><button data-a="reg" data-k="5" aria-pressed="'+(U.reg===5)+'">Opening Round</button></div><div class="br">';
  function col(rd,from,n,lab){var o="<section><h4>"+lab+"</h4>";for(var i=0;i<n;i++){var g=(B.rs[rd]||[])[from+i],p=g?[g[1],g[2]]:rd===1?[B.first[2*(from+i)],B.first[2*(from+i)+1]]:B.rs.length===rd?[B.cur[2*(from+i)],B.cur[2*(from+i)+1]]:[null,null];
    if(rd>1&&!g&&B.rs.length!==rd){var pr=B.rs[rd-1];p=pr?[0,1].map(function(j){var q=pr[2*(from+i)+j];return q?q[5]>q[6]?q[1]:q[2]:null}):p}o+=bgame(p[0],p[1],g)}return o+"</section>"}
  if(U.reg<4)for(r=1,k=8;r<=4;r++,k/=2)h+=col(r,U.reg*k,k,E.RN[r]);
  else if(U.reg===4)h+=col(5,0,2,"Final Four")+col(6,0,1,"National championship");
  else h+="<section><h4>Lowest at-large teams</h4>"+B.open.map(function(o,i){return [o,(B.rs[0]||[])[i]]}).filter(function(x){return G.ct[0]&&!isAq(x[0][1])}).map(function(x){return bgame(x[0][1],x[0][2],x[1])}).join("")+"</section><section><h4>Lowest league champions</h4>"+B.open.map(function(o,i){return [o,(B.rs[0]||[])[i]]}).filter(function(x){return isAq(x[0][1])}).map(function(x){return bgame(x[0][1],x[0][2],x[1])}).join("")+"</section>";
  return h+"</div>"+(U.reg===5?'<p class="mu">First four out: '+B.out.map(function(t){return esc(T(t).n)}).join(", ")+"</p>":"");
}
function isAq(t){return G.ct.some(function(x){return x.w===t})}

// ---- dialogs ----
function show(h){dlg.scrollTop=0;dlg.innerHTML='<button class="x" data-a="close" aria-label="Close">×</button>'+h;if(!dlg.open)dlg.showModal()}
function statT(p){
  var L=(p.hx||[]).slice();if(p.st&&p.st[0])L.push([G.y,-1,Math.round(p.r)].concat(p.st));if(!L.length)return "";
  return '<div class="tw"><table><thead><tr><th class="l">Season</th><th>Rating</th><th>G</th><th>Min</th><th>Pts</th><th>Reb</th><th>Ast</th><th>Stl</th><th>Blk</th><th>FG</th><th>3P</th><th>FT</th></tr></thead><tbody>'+L.reverse().map(function(x){var s=x.slice(3);return '<tr><td class="l">'+(x[0]-1)+"–"+String(x[0]).slice(2)+"</td><td>"+x[2]+"</td><td>"+s[0]+"</td><td>"+per(s,1)+"</td><td><b>"+per(s,2)+"</b></td><td>"+per(s,3)+"</td><td>"+per(s,4)+"</td><td>"+per(s,5)+"</td><td>"+per(s,6)+"</td><td>"+pc(s[8],s[9])+"</td><td>"+pc(s[10],s[11])+"</td><td>"+pc(s[12],s[13])+"</td></tr>"}).join("")+"</tbody></table></div>";
}
function player(id){
  var f=E.find(id);if(!f)return;var p=f[0],t=f[1],open=(G.rec.indexOf(p)>=0||G.por&&G.por.indexOf(p)>=0)&&p.to==null,hid=!p.y&&p.sc<2;U.open=id;
  var h='<div class="ph">'+(p.e?'<img class="pic" alt="" src="https://a.espncdn.com/i/headshots/mens-college-basketball/players/full/'+p.id+'.png">':"")+"<div><h2>"+esc(p.n)+"</h2><small>"+(p.y?E.YR[p.y]:p.star?'<span class="stars" aria-hidden="true">'+"★".repeat(p.star)+"</span> "+p.star+"-star recruit, #"+p.rk:"Walk-on")+" · "+({G:"Guard",F:"Forward",C:"Center"})[p.p]+(p.y?"":", "+E.SPOTN[E.spot(p)].toLowerCase())+" · "+hgt(p.h)+(p.w?", "+p.w+" lb":"")+(p.s?" · "+p.s:"")+"<br>"+(open?p.fr!=null?"In the portal from "+nm(p.fr):"Undecided":t>=0?nm(t):"")+(p.hon?" · "+esc(p.hon.join(", ")):"")+"</small></div></div>"
   +'<dl class="facts"><div><dt>Rating</dt><dd>'+rng(p)+"</dd></div><div><dt>"+(open?"Asking":"Pay")+"</dt><dd>"+(open?money(E.worth(p)):p.pay?money(p.pay):"–")+"</dd></div><div><dt>What he cares about</dt><dd style=\"font-size:15px\">"+E.TYPES[p.ty]+"</dd></div>"+(p.inj?'<div><dt>Injury</dt><dd class="b" style="font-size:15px">'+p.in+"</dd></div>":"")+"</dl>";
  if(!hid)h+='<div class="sk">'+E.SK.map(function(s,i){return "<span>"+s+'</span><div class="meter"><i style="width:'+p.k[i]+'%"></i></div><b>'+p.k[i]+"</b>"}).join("")+"</div>";
  else h+='<p class="mu">Scout him to see his skills. Each trip narrows his rating.</p>';
  if(open)h+=deal(p);
  show(h+statT(p));
  var im=dlg.querySelector(".pic");if(im)im.onerror=function(){im.remove()};
}
function deal(p){
  var ask=E.worth(p),cash=Math.max(0,E.cash(G.me)),v=p.of?p.of.pay:Math.min(ask,cash),mx=Math.max(20,Math.min(cash,Math.max(ask*1.8,60))),o=E.odds(p),full=E.room(G.me)<1;
  U.pay=v;U.pr=U.pr&&U.open===U.prf?U.pr:(p.of&&p.of.pr)||"";U.prf=p.id;
  return '<div class="row" style="margin-top:12px"><button class="btn sm" data-a="act" data-k="call"'+(G.hrs<1||p.cd?" disabled":"")+">Call · 1 hour</button>"+(p.y?"":'<button class="btn sm" data-a="act" data-k="scout"'+(G.hrs<2||p.sc>=2?" disabled":"")+">"+(p.sc>=2?"Fully scouted":"Scout · 2 hours")+"</button>")+'<button class="btn sm" data-a="act" data-k="visit"'+(G.hrs<4||p.vis?" disabled":"")+">"+(p.vis?"Visited":"Host a visit · 4 hours")+"</button><small>"+G.hrs+" hours left</small></div>"
   +'<div class="offer"><div class="row sp" style="margin-top:0"><h3>'+(p.of?"Your offer":"Make an offer")+'</h3><span id="oc"></span></div>'+(full?'<p class="b">You have no open scholarships.</p>':'<div class="row"><label for="pay">A year</label><input type="range" id="pay" min="0" max="'+mx+'" step="'+(mx>1500?25:5)+'" value="'+v+'"><output id="po">'+money(v)+'</output></div><div class="row"><label for="prm">Promise</label><select id="prm">'+[["","Nothing"],["rot","Regular minutes (11 or more)"],["start","Starter’s minutes (22 or more)"]].map(function(x){return '<option value="'+x[0]+'"'+(U.pr===x[0]?" selected":"")+">"+x[1]+"</option>"}).join("")+'</select></div><div class="row"><button class="btn pri" data-a="offer">'+(p.of?"Change the offer":"Send the offer")+"</button>"+(p.of?'<button class="btn" data-a="pull">Take it back</button>':"")+"</div>")
   +"</div>"+(o.length?'<h3 style="margin-top:16px">Schools in on him</h3><div class="sk" style="grid-template-columns:minmax(110px,40%) 1fr 40px">'+o.slice(0,6).map(function(x){return "<span"+(x[0]===G.me?' style="font-weight:700"':"")+">"+nm(x[0])+'</span><div class="meter"><i style="width:'+100*x[1]+"%"+(x[0]===G.me?"":";background:#4a596d")+'"></i></div><b>'+pct(x[1])+"</b>"}).join("")+"</div>":"");
}
function est(){var p=E.find(U.open);if(!p||!$("oc"))return;p=p[0];var old=p.of;p.of={pay:U.pay,pr:U.pr||null};var o=E.odds(p).filter(function(x){return x[0]===G.me})[0];if(old)p.of=old;else delete p.of;$("oc").innerHTML="Chance "+(o?"<b>"+pct(o[1])+"</b>":"–");if($("po"))$("po").textContent=money(U.pay)}
function team(t){
  U.rk=U.rk||E.ranks();var X=G.t[t],m=E.minutes(t),l=X.ros.slice().sort(function(a,b){return (m[b.id]||0)-(m[a.id]||0)||b.r-a.r});
  show('<div class="ph">'+logo(t,1)+"<div><h2>"+nm(t)+" "+esc(T(t).m)+"</h2><small>"+wl(t)+" · "+D.confs[X.c][0]+" · "+ord(U.rk[t])+" in strength · budget about "+money(X.bud)+'</small></div></div><div class="tw"><table><thead><tr><th class="l">Player</th><th>Rating</th><th>Min</th><th>Pts</th><th>Reb</th><th>Ast</th></tr></thead><tbody>'+l.map(function(p){return '<tr><td class="l">'+who(p)+"<small>"+p.p+", "+hgt(p.h)+", "+E.YR[p.y]+"</small></td><td>"+Math.round(p.r)+"</td><td>"+per(p.st,1)+"</td><td>"+per(p.st,2)+"</td><td>"+per(p.st,3)+"</td><td>"+per(p.st,4)+"</td></tr>"}).join("")+"</tbody></table></div>");
}
function others(q){   // your own conference first, then everyone
  q=q.trim().toLowerCase();var c=G.t[G.me].c;
  $("ol").innerHTML=D.teams.map(function(_,t){return t}).filter(function(t){var x=T(t);return q?(x.n+" "+x.m+" "+x.ab+" "+D.confs[G.t[t].c][0]).toLowerCase().indexOf(q)>=0:G.t[t].c===c&&t!==G.me}).slice(0,60).map(function(t){return '<button data-a="team" data-t="'+t+'">'+logo(t)+"<span>"+nm(t)+"</span></button>"}).join("")||'<p class="mu">No school matches that.</p>';
}
// ---- when time passes: the calendar turns, then a summary of what happened ----
function snap(){return {y:G.y,ph:G.ph,wk:G.wk,rd:G.rd,r:G.br&&G.ph==="ncaa"?G.br.rs.length:0,n:G.ph==="season"?G.news.filter(function(x){return x[0]!==G.y||x[1]!==G.wk})[0]||null:G.news[0]||null,top:G.top.slice(),pl:G.gs.filter(function(g){return g[5]!=null}).length,seen:new Set(G.gs.filter(function(g){return g[5]!=null&&!(G.ph==="season"&&E.wkOf(g[0])===G.wk)})),to:new Set(G.rec.concat(G.por||[]).filter(function(p){return p.to!=null}).map(function(p){return p.id}))}}
function span(w){return day(7*w-6)+" to "+day(7*w)}
function label(z){return z.ph==="season"?["Week "+z.wk,span(z.wk)]:z.ph==="conf"?["Conference tournaments","March"]:z.ph==="ncaa"?["NCAA tournament",E.RN[z.r]||"March"]:z.ph==="stay"?["The offseason","Decide who to keep"]:z.ph==="portal"?["Transfer portal","Days "+["","1 to 3","4 to 6","7 to 9","10 to 12","13 to 15"][z.rd]]:["Roster set","Ready for "+yr(G.y+1)]}
function turn(was,k){
  var now={ph:G.ph,wk:G.wk,rd:G.rd,r:G.br?G.br.rs.length:0},still=matchMedia("(prefers-reduced-motion:reduce)").matches,rc=k==="year"?"":recap(was,k,now),lab=k==="year"?[yr(G.y)+" season","Everyone is 0–0"]:label(now);
  function open(){if(rc){U.recap=rc;show(rc);var b=dlg.querySelector(".go");if(b)b.focus({preventScroll:true})}}
  $("toast").hidden=true;if(still)return open();
  var o=document.createElement("div"),from=was.ph==="season"&&now.ph==="season"||k==="sim"?was.wk:0,to=now.ph==="season"?now.wk:E.LASTWK,done=0,iv;o.className="wk";o.setAttribute("role","status");
  function page(a,b){o.innerHTML='<div>'+logo(G.me,1)+"<b>"+a+"</b><span>"+b+"</span></div>"}
  function end(){if(done)return;done=1;clearInterval(iv);o.classList.add("out");setTimeout(function(){o.remove()},260);open()}
  o.onclick=end;document.body.appendChild(o);
  if(from&&to>from){var w=from;page("Week "+w,span(w));iv=setInterval(function(){w++;if(w>to||w===to&&now.ph!=="season"){clearInterval(iv);page(lab[0],lab[1]);o.classList.add("hit");setTimeout(end,750)}else{page("Week "+w,span(w));if(w===to){clearInterval(iv);o.classList.add("hit");setTimeout(end,750)}}},to-from>1?130:420)}
  else{page(lab[0],lab[1]);o.classList.add("hit");setTimeout(end,1000)}
}
function best(g){   // your top man in a box score
  var b=G.bx[g[0]+"-"+g[1]+"-"+g[2]];if(!b)return "";var l=g[1]===G.me?b.h:b.a,x=l.slice().sort(function(a,c){return c[3]+c[4]*.8+c[5]*1.2-a[3]-a[4]*.8-a[5]*1.2})[0];
  return x?esc(x[1])+" "+[x[3]+" pts",x[4]>3?x[4]+" reb":"",x[5]>2?x[5]+" ast":""].filter(Boolean).join(", "):"";
}
function recap(was,k,now){
  var i=was.n?G.news.indexOf(was.n):-1,nw=(i<0?G.news:G.news.slice(0,i)).slice().reverse(),me=G.me,gs=G.gs.filter(function(g){return g[5]!=null&&!was.seen.has(g)}),mine=gs.filter(function(g){return g[1]===me||g[2]===me}),h="",
    rs=/ picked you$/,ro=/ picked /,ij=/ is hurt: /,ok=/ is healthy again$/,sg=nw.filter(function(x){return rs.test(x[3])}),lost=nw.filter(function(x){return !rs.test(x[3])&&ro.test(x[3])}),hu=nw.filter(function(x){return ij.test(x[3])}),fit=nw.filter(function(x){return ok.test(x[3])}),rest=nw.filter(function(x){return !ro.test(x[3])&&!ij.test(x[3])&&!ok.test(x[3])});
  function sec(t,l,c){return l.length?"<section><h3>"+t+'</h3><ul class="news">'+l.map(function(x){return '<li class="'+(c||x[2])+'">'+(typeof x==="string"?x:esc(x[3]))+"</li>"}).join("")+"</ul></section>":""}
  var ttl=k==="sim"?"Weeks "+was.wk+" to "+E.LASTWK:k==="week"?"Week "+was.wk:k==="conf"?"Conference tournaments":k==="open"?"The portal is open":k==="round"?"Days "+["","1 to 3","4 to 6","7 to 9","10 to 12","13 to 15"][was.rd]:k==="ncaaAll"?"NCAA tournament":E.RN[was.r],
    w=mine.filter(function(g){return (g[5]>g[6])===(g[1]===me)}).length,r0=was.top.indexOf(me)+1,r1=G.top.indexOf(me)+1;
  h='<div class="rc"><header>'+logo(me,1)+"<div><small>"+ttl+"</small><h2>"+(mine.length?w===mine.length?mine.length>1?"You won "+(mine.length===2?"both":"all "+mine.length):"You won":w?"You went "+w+"–"+(mine.length-w):mine.length>1?"You lost "+(mine.length===2?"both":"all "+mine.length):"You lost":k==="open"?G.left.length+" of your players left":k==="round"?sg.length?sg.length+" picked you":"Nobody picked you yet":was.ph==="ncaa"&&now.ph==="stay"?esc(T(G.br.champ).n)+" won it all":was.ph==="ncaa"&&E.alive()?"You start in the next round":(was.ph==="conf"||was.ph==="ncaa")&&!E.alive()?"You watched this one":"No game for you")+"</h2>"
    +(G.gs.length&&!E.spring()?"<small>"+wl(me)+(r1||r0?", "+(r1?"#"+r1:"out of the Top 25")+(r0&&r1&&r0!==r1?" (was #"+r0+")":r1&&!r0?" (was unranked)":""):"")+"</small>":"")+"</div></header>";
  var gm=!mine.length?"":(k==="sim"?"<section class='mg'><h3>Your games</h3>":'<section class="mg">')+mine.map(function(g){var H=g[1]===me,o=H?g[2]:g[1],W=(g[5]>g[6])===H,key=g[0]+"-"+g[1]+"-"+g[2];return "<div>"+logo(o)+"<span>"+(g[3]||H?"vs ":"at ")+nm(o)+"<small>"+best(g)+'</small></span><b class="'+(W?"g":"b")+'">'+(W?"W ":"L ")+Math.max(g[5],g[6])+"–"+Math.min(g[5],g[6])+(g[7]?" OT":"")+'</b><button class="btn sm" data-a="box" data-r="1" data-k="'+key+'">Box score</button></div>'}).join("")+"</section>";
  if(k!=="sim")h+=gm;
  if(k==="open")h+=sec("Gone",G.left.map(function(x){return esc(x[0])+" <small>("+x[1]+", "+x[2]+")</small>"}),"bad");
  var went=k==="round"?(G.por||[]).filter(function(p){return p.fr===me&&p.to!=null&&p.to!==me&&!was.to.has(p.id)}):[];
  h+=sec("Signed with you",sg)+sec("Picked someone else",lost.filter(function(x){return !went.some(function(p){return x[3].indexOf(p.n)===0})}))+sec("Where your players went",went.map(function(p){return E.spot(p)+" "+esc(p.n)+" picked "+nm(p.to)}),"mu")+sec("Injuries",hu)+sec("Healthy again",fit)+sec("Other news",rest);
  var big=G.rec.concat(k==="round"?G.por||[]:[]).filter(function(p){return p.to!=null&&p.to!==me&&!was.to.has(p.id)&&p.fr!==me&&p.rk<=40}).sort(function(a,b){return a.rk-b.rk}).slice(0,5);
  if(k==="sim")h+=gm;
  // results worth knowing: ranked teams that lost, or in the NCAA tournament the lower seeds that won and every late game
  var nc=was.ph==="ncaa",sd=G.br&&G.br.seed;
  function no(t){var a=nc?sd[t][0]:was.top.indexOf(t)+1;return a?'<small class="rk">'+(nc?"":"#")+a+"</small> ":""}
  function up(g){return nc?sd[g.L][0]-sd[g.W][0]:0}
  h+=sec("Around the country",gs.filter(function(g){return g[1]!==me&&g[2]!==me}).map(function(g){var H=g[5]>g[6];return {W:H?g[1]:g[2],L:H?g[2]:g[1],s:Math.max(g[5],g[6])+"–"+Math.min(g[5],g[6]),d:g[0]}})
    .filter(function(g){if(nc)return k==="ncaaAll"?g.d>=153:up(g)<=-4||gs.length<=8;var a=was.top.indexOf(g.W),b=was.top.indexOf(g.L);return b>=0&&(a<0||a>b)&&(k!=="sim"||a<0&&b<5)})
    .sort(function(a,b){return nc?up(a)-up(b):was.top.indexOf(a.L)-was.top.indexOf(b.L)}).slice(0,nc?8:5).map(function(g){return no(g.W)+"<b>"+esc(T(g.W).n)+"</b> beat "+no(g.L)+esc(T(g.L).n)+" "+g.s})
    .concat(big.map(function(p){return (p.y?"":p.star+"-star ")+E.spot(p)+" "+esc(p.n)+" picked "+esc(T(p.to).n)})),"mu");
  if(G.ph==="season"||G.ph==="portal"){var dc=G.rec.concat(G.por||[]).filter(function(p){return p.to==null&&(p.fav||p.of||p.rel>0)&&p.dw<=(G.ph==="portal"?G.rd:G.wk)});h+=sec("Deciding next",dc.map(function(p){return who(p)+" <small>("+E.spot(p)+", "+pct(mc(p))+(p.of?"":" if you pay what he asks")+")</small>"}),"warn")}
  if(G.ph==="season"){var nx=E.myWeek(G.wk).filter(function(g){return g[5]==null});h+=sec("Coming up",nx.map(function(g){var H=g[1]===me,o=H?g[2]:g[1];return day(g[0])+", "+(g[3]||H?"vs ":"at ")+nm(o)+" <small>("+pct(H?E.winp(me,o,g[3]):1-E.winp(o,me,g[3]))+" to win)</small>"}),"mu")}
  return h+'<p style="margin-top:18px"><button class="btn pri go" data-a="close">'+(now.ph==="season"?"On to week "+now.wk:now.ph==="conf"?was.ph==="season"?"On to the conference tournament":"Keep going":now.ph==="ncaa"?was.ph==="ncaa"?"On to the "+E.RN[now.r]:"See the bracket":now.ph==="stay"?"On to the offseason":now.ph==="portal"?k==="open"?"See the portal":"Next few days":"See your roster")+"</button></p></div>";
}
// ---- the game viewer (../courtside.js, shared with the NBA page) ----
function courtside(g,r,v,live){
  function tm(t,l){
    var pl={},S=E.rate(t).l,d={},hu=live?G.t[t].ros.filter(function(p){return p.inj}).sort(function(a,b){return b.r-a.r}).slice(0,3):[];
    if(t===G.me){var q=E.depth(t);E.SPOTS.forEach(function(s){q[s].forEach(function(p){d[p.id]=s})})}
    l.forEach(function(x){var f=E.find(x[0]),p=f&&f[0];pl[x[0]]=p?{n:x[1],g:d[x[0]]||E.spot(p),o:Math.round(p.r),k:p.k}:{n:x[1],g:"SF",o:65,k:[65,65,65,65,65]}});
    var i=G.top.indexOf(t);
    return {ab:T(t).ab,name:T(t).n+" "+T(t).m,c1:T(t).c1,c2:T(t).c2,img:LOGO(t),rk:i<0||!live?"":"#"+(i+1),rec:live?wl(t):"",note:live?hu.length?"Out: "+hu.map(function(p){return p.n}).join(", "):"Nobody hurt":"",pl:pl,box:l.map(function(x){return [x[0]].concat(x.slice(2))})};
  }
  var me=g[1]===G.me?0:g[2]===G.me?1:-1;
  return {teams:[tm(g[1],r.box.h),tm(g[2],r.box.a)],per:2,len:20,arc:22.146,ot:r.ot,neutral:!!g[3],title:day(g[0])+(g[8]==="ct"||G.ph==="conf"&&live?", "+D.confs[G.t[G.me].c][0]+" tournament":g[8]==="nc"||G.ph==="ncaa"&&live?", NCAA tournament":""),
    wp0:E.winp(g[1],g[2],g[3]),seed:[G.y,g[0],g[1],g[2],r.box.h[0][3],r.box.a[0][3]].join("|"),v:v,mine:live?me:-1,me:me};
}
function watch(){
  var g=E.upNext();if(!g)return;if(dlg.open)dlg.close();
  var r=E.tip(g),c=courtside(g,r,"pre",true),ph=G.ph,over=0;
  c.done=function(x){
    if(x){r.hs=x.sc[0];r.as=x.sc[1];r.ot=x.ot;["h","a"].forEach(function(s,i){r.box[s]=x.box[i].map(function(l){return [l[0],c.teams[i].pl[l[0]].n].concat(l.slice(1))})})}
    over=1;E.hold(g,r);save();
  };
  c.close=function(){if(!over)return;if(ph==="season"){U.tab="season";draw(1)}else A.go({dataset:{k:ph}})};
  COURTSIDE.open(c);
}
function replay(k){
  var g=G.gs.filter(function(g){return g[0]+"-"+g[1]+"-"+g[2]===k})[0],b=G.bx[k];if(dlg.open)dlg.close();
  COURTSIDE.open(courtside(g,{ot:g[7],box:b},"pre",false));
}
function box(k,back){
  var g=G.gs.filter(function(g){return g[0]+"-"+g[1]+"-"+g[2]===k})[0],b=G.bx[k];
  function s(t,l){return '<h3 style="margin-top:16px">'+logo(t)+" "+nm(t)+'</h3><div class="tw"><table><thead><tr><th class="l">Player</th><th>Min</th><th>Pts</th><th>Reb</th><th>Ast</th><th>FG</th><th>3P</th><th>FT</th><th>Stl</th><th>Blk</th><th>TO</th></tr></thead><tbody>'+l.map(function(x){return '<tr><td class="l">'+esc(x[1])+"</td><td>"+x[2]+"</td><td><b>"+x[3]+"</b></td><td>"+x[4]+"</td><td>"+x[5]+"</td><td>"+x[9]+"–"+x[10]+"</td><td>"+x[11]+"–"+x[12]+"</td><td>"+x[13]+"–"+x[14]+"</td><td>"+x[6]+"</td><td>"+x[7]+"</td><td>"+x[8]+"</td></tr>"}).join("")+"</tbody></table></div>"}
  show((back?'<p style="margin-bottom:10px"><button class="btn sm" data-a="recap">← Back to the summary</button></p>':"")+"<h2>"+nm(g[2])+" "+g[6]+", "+nm(g[1])+" "+g[5]+(g[7]?" ("+(g[7]>1?g[7]:"")+"OT)":"")+"</h2><small>"+day(g[0])+(g[3]?", neutral court":"")+'</small><p style="margin-top:10px"><button class="btn sm" data-a="replay" data-k="'+k+'">Watch the replay</button></p>'+s(g[2],b.a)+s(g[1],b.h));
}
function menu(){show('<h2>Save file</h2><p class="mu" style="margin:8px 0 14px">Your game saves by itself in this browser.</p><div class="row"><button class="btn" data-a="down">Save file</button><button class="btn" data-a="up">Open a save file</button><button class="btn" data-a="home">Pick a new school</button></div>')}

// ---- actions ----
var A={
  cont:function(){U.pick=0;G=E.load(D,saved);U.tab=first();U.last=null;draw(1)},
  take:function(e){var t=+e.dataset.t;if(!saved)return begin(t);show("<h2>Start over at "+esc(T(t).n)+'?</h2><p style="margin:10px 0 14px">This replaces your '+esc(T(saved.me).n)+' game. Save it to a file first if you want to keep it.</p><div class="row"><button class="btn pri" data-a="over" data-t="'+t+'">Start at '+esc(T(t).n)+'</button><button class="btn" data-a="downold">Save the old game to a file</button></div>')},
  over:function(e){dlg.close();begin(+e.dataset.t)},
  tab:function(e){if(dlg.open)dlg.close();U.tab=e.dataset.k;U.show=40;draw(1)},
  lg:function(e){U.lg=e.dataset.k;draw()},stat:function(e){U.stat=+e.dataset.k;draw()},reg:function(e){U.reg=+e.dataset.k;draw()},
  spot:function(e){var k=e.dataset.k,v=e.dataset.v;U[k]=U[k]===v?"":v;U.show=40;draw()},
  fav:function(e){var p=E.find(+e.dataset.i)[0];if(p.fav)delete p.fav;else p.fav=1;save();draw()},
  quick:function(e){var p=E.find(+e.dataset.i)[0],k=e.dataset.k;if(E.act(p,k)){save();draw();toast(k==="call"?"You called "+p.n:k==="scout"?"You scouted "+p.n:p.n+" visited campus")}},
  more:function(){U.show+=60;draw()},
  plan:function(e){G.plan[e.dataset.k]=e.dataset.v;save();draw()},
  min:function(e){var i=e.dataset.i;if(!G.min){var m=E.minutes(G.me),k;G.min={};for(k in m)G.min[k]=Math.round(m[k])}G.min[i]=Math.max(0,Math.min(40,(G.min[i]||0)+ +e.dataset.d));E.dirty(G.me);save();draw()},
  auto:function(){G.min=G.dep=null;E.dirty(G.me);save();draw()},
  np:function(e){var p=E.find(+e.dataset.i)[0],s=Math.max(10,Math.round(E.askStay(p)*.1/5)*5);p.np=Math.max(0,(p.np||0)+s*e.dataset.d);save();draw()},
  cut:function(e){var p=E.find(+e.dataset.i)[0];if(p.cut)delete p.cut;else p.cut=1;save();draw()},
  pl:function(e){U.pr="";player(+e.dataset.i);est()},team:function(e){team(+e.dataset.t)},box:function(e){box(e.dataset.k,e.dataset.r)},recap:function(){show(U.recap)},watch:function(){watch()},replay:function(e){replay(e.dataset.k)},menu:menu,other:function(){show('<h2>Look at another school</h2><label class="vh" for="oq">Search schools</label><input type="search" id="oq" placeholder="School, nickname or conference" autocomplete="off" style="width:100%;margin:12px 0"><div class="pk" id="ol"></div>');others("");$("oq").focus()},
  moretabs:function(){var n=near4();show('<h2>More</h2><div class="pk">'+tabs().filter(function(x){return n.indexOf(x[0])<0}).map(function(x){return '<button data-a="tab" data-k="'+x[0]+'"'+(x[0]===U.tab?' aria-current="page"':"")+">"+icon(x[0])+"<span>"+x[1]+"</span></button>"}).join("")+"</div>")},
  close:function(){dlg.close()},
  act:function(e){var p=E.find(U.open)[0];if(E.act(p,e.dataset.k)){save();player(U.open);est();draw()}},
  offer:function(){var p=E.find(U.open)[0],r=E.offer(p,U.pay,U.pr);if(r)return toast(r,1);save();dlg.close();draw();toast("Offer sent to "+p.n)},
  pull:function(){delete E.find(U.open)[0].of;save();player(U.open);est();draw()},
  job:function(e){E.takeJob(+e.dataset.t);U.tab="stay";save();draw(1)},
  home:function(){dlg.close();flush().then(function(){saved=G;G=null;U.pick=1;home();scrollTo(0,0)})},
  down:function(){file(E.clean())},downold:function(){file(saved)},
  up:function(){var i=document.createElement("input");i.type="file";i.accept=".json,application/json";i.onchange=function(){i.files[0]&&i.files[0].text().then(function(x){var g=JSON.parse(x);if(!g||g.v!==1||!g.t||g.t.length!==D.teams.length||!g.rec)throw 0;if(dlg.open)dlg.close();G=E.load(D,g);U.pick=0;U.tab=first();save();draw(1)}).catch(function(){toast("That isn’t a save from this game.",1)})};i.click()},
  go:function(e){
    var k=e.dataset.k,was=snap();if(dlg.open)dlg.close();U.rk=null;
    if(k==="week")E.week();if(k==="sim")while(G.ph==="season")E.week();if(k==="conf")E.confRound();if(k==="ncaa")E.ncaaRound();if(k==="ncaaAll")while(G.ph==="ncaa")E.ncaaRound();
    if(k==="open"){if(E.openPortal()===false)return;U.tab="portal";U.rp=U.rv=U.rq="";U.rs="best";U.show=40}
    if(k==="round")E.portalRound();if(k==="year"){E.newYear();U.tab="season"}
    if(k==="week"||k==="sim"||k==="conf"||k==="ncaa"||k==="ncaaAll")U.tab=G.ph==="stay"?"season":["recruit","roster","league","games"].indexOf(U.tab)>=0?U.tab:"season";
    if(G.ph==="ncaa"&&!G.br.rs.length){U.reg=G.br.seed[G.me]?G.br.seed[G.me][1]:0}if(G.ph==="stay")U.reg=4;
    save();draw(1);
    turn(was,k);
  }
};
function file(g){var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(g)],{type:"application/json"}));a.download="cbb-"+T(g.me).ab.toLowerCase()+"-"+g.y+".json";a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},5000)}
document.addEventListener("click",function(e){if(Date.now()-dragged<350)return;if(e.target===dlg)return dlg.close();var b=e.target.closest("[data-a]");if(b&&!b.disabled&&A[b.dataset.a])A[b.dataset.a](b)});
document.addEventListener("input",function(e){var i=e.target.id,v=e.target.value;if(i==="q"){U.q=v;schools()}if(i==="oq")others(v);if(i==="rq"){U.rq=v;U.show=40;clearTimeout(U.qt);U.qt=setTimeout(function(){draw();var e=$("rq");if(e){e.focus({preventScroll:true});e.setSelectionRange(v.length,v.length)}},220)}if(i==="pay"){U.pay=+v;est()}});
document.addEventListener("change",function(e){var i=e.target.id,v=e.target.value;if(i==="cf"){U.sc=v;schools()}if(i==="lc"){U.conf=+v;draw()}if(i==="ks"){U.ks=v;draw()}if(i==="kp"){U.kp=v;draw()}if(i==="rs"||i==="rv"){U[i]=v;U.show=40;draw()}if(i==="prm"){U.pr=v;est()}});
dlg.addEventListener("close",function(){U.open=null});

if(!D||!window.E){app.innerHTML='<p class="boot">The team data didn’t load. Reload the page.</p>';return}
// The front page (teams.js) shows every school's pay. #gm is the game.
function route(){
  if(dlg.open)dlg.close();
  if(location.hash==="#gm"){document.title="My GM: college basketball";if(G)draw(1);else if(saved&&!U.pick)A.cont();else{home();scrollTo(0,0)}}
  else{bar.hidden=true;document.body.classList.remove("mygm");CBBFront.route()}
}
window.CBBUI={U:U,A:A,D:D,esc:esc,money:money,lift:lift,ink:ink,css:css,logo:logo,hgt:hgt,per:per,pc:pc,show:show,
  game:function(){return G||saved},pick:function(){U.pick=1}};
addEventListener("hashchange",route);
db("readonly",function(s){return s.get("main")}).then(function(g){saved=g&&g.v===1?g:null}).catch(function(){}).then(function(){if(window.CBBFront)route();else addEventListener("load",route)});
})();
