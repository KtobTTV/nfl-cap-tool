/* My GM for the NBA: the screens. The rules live in engine.js; this file only draws them and passes on clicks. */
(function(){
"use strict";
var E=NBAE,D=E.D,TI=E.TI,KEY="nba-gm",G=null,app=document.getElementById("app"),dlg=document.getElementById("dlg"),toastEl=document.getElementById("toast");
var U={tab:"season",pickTeam:null,sel:null,fa:"",fs:"o",rs:"p",rp:"",lg:"table",view:null,tr:{b:null,a:[],p:[],ka:[],kb:[]},stat:2,off:null};
var LOGO={GSW:"gs",NOP:"no",NYK:"ny",SAS:"sa",UTA:"utah",WAS:"wsh"},SPOT=["PG","SG","SF","PF","C"],SKN=["Inside","Three-point","Playmaking","Rebounding","Defense"];

/* ---------- small helpers ---------- */
function h(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function m(x){return E.fm(x)}
function cls(o){return o>=90?"a":o>=84?"b":o>=78?"c":""}
function ov(o,big){return'<span class="ov '+cls(o)+(big?" big":"")+'">'+o+"</span>"}
/* the drawn initials stay underneath, so a logo that does not load leaves them showing */
function logo(t,s){return'<span class="lg" style="--s:'+(s||28)+"px;--t1:"+TI[t].c1+'" aria-hidden="true">'+t+'<img src="https://a.espncdn.com/i/teamlogos/nba/500/'+(LOGO[t]||t.toLowerCase())+'.png" alt="" loading="lazy" onerror="this.remove()"></span>'}
function full(t){return TI[t].city+" "+TI[t].name}
function pn(p,sub){return'<button class="pn" data-a="player" data-i="'+p.i+'">'+h(p.n)+(p.inj?' <span class="tag inj">Out '+p.inj+"</span>":"")+(E.tw(p)?' <span class="tag">Two-way</span>':"")+(sub?"<small>"+sub+"</small>":"")+"</button>"}
function pos(p){return p.pos+(p.ps2?"/"+p.ps2:"")}
function age(p){return Math.floor(p.age)}
function plural(n,w){return n+" "+w+(n===1?"":"s")}
function dateOf(d){var x=new Date(Date.UTC(G.yr,9,20+d));return x.toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"})}
function per(s,k){return s&&s[0]?(s[k]/s[0]).toFixed(1):"–"}
function pct(a,b){return b?(100*a/b).toFixed(1):"–"}
function P(i){return G.P[i]}
var tt;function toast(s,bad){toastEl.textContent=s;toastEl.className="on"+(bad?" bad":"");clearTimeout(tt);tt=setTimeout(function(){toastEl.className=""},3800)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(G))}catch(e){toast("This browser could not save the game. Download a save file from the League tab.",true)}}
function open(html){dlg.innerHTML='<div class="dl">'+html+"</div>";if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function close(){if(dlg.open)dlg.close()}
function head(t,sub){return'<div class="row"><div class="grow"><h2 id="dlg-t">'+t+"</h2>"+(sub?'<p class="mut">'+sub+"</p>":"")+'</div><button class="x" data-a="close" aria-label="Close">×</button></div>'}
function seg(a,on,L){return'<div class="seg">'+L.map(function(x){return'<button data-a="'+a+'" data-v="'+x[0]+'" aria-pressed="'+(String(on)===String(x[0]))+'">'+x[1]+"</button>"}).join("")+"</div>"}
function summer(){return G.phase==="draft"||G.phase==="resign"||G.phase==="fa"}
/* the season a contract's first year belongs to */
function yrs(n){var o=[];for(var i=0;i<n;i++)o.push(E.yl(G.yr+i));return o}
function money(p){if(E.tw(p))return"Two-way";if(!p.c.length)return"–";return m(p.c[0][0])}
function yearsLeft(p){return p.c.length}

/* a team's color, made light enough for the dark page: c fills, ink goes on top of it, text is for words */
function tone(c){function rgb(c){return[1,3,5].map(function(i){return parseInt(c.substr(i,2),16)})}
  function lum(c){var a=rgb(c).map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]}
  function lift(c,min){var a=rgb(c);for(var i=0;i<24&&(lum(c)+.05)/.055<min;i++){a=a.map(function(v){return Math.round(v+(255-v)*.12)});c="#"+a.map(function(v){return(v<16?"0":"")+v.toString(16)}).join("")}return c}
  var f=lift(c,2.6);return{c:f,ink:lum(f)>.3?"#06080c":"#ffffff",text:lift(c,8)}}
/* the team on screen: yours, or another one you are looking at */
function V(){return U.view||G.me}
function paint(t){var s=document.documentElement.style,x=tone(TI[t].c1);s.setProperty("--c1",TI[t].c1);s.setProperty("--c2",TI[t].c2);s.setProperty("--accent",x.c);s.setProperty("--ink-a",x.ink);s.setProperty("--accent-text",x.text)}

/* ---------- start ---------- */
function startScreen(){
  if(!U.pw){var g=E.start("ATL",1);U.pw={};E.AB.forEach(function(t){U.pw[t]=[Math.round(E.pw(t)),E.payroll(t)]});U.tax=E.money().tax;U.cap=E.money().cap;E.load(null)}
  var t=U.pickTeam;if(t)paint(t);app.className="start";
  app.innerHTML='<a class="back" href="#">← Teams</a><div class="stack"><div><h1>Pick an NBA team to run</h1><p class="mut">Rosters and ratings are from NBA 2K27 as of '+new Date(D.asOf+"T12:00:00Z").toLocaleDateString("en-US",{month:"long",day:"numeric",timeZone:"UTC"})+'. Contracts and cap rules follow the real ones.</p></div>'
  +["E","W"].map(function(c){return"<h2>"+(c==="E"?"East":"West")+'</h2><div class="pick">'+E.AB.filter(function(a){return TI[a].conf===c}).map(function(a){return'<button data-a="choose" data-t="'+a+'" aria-pressed="'+(t===a)+'">'+logo(a,38)+'<span><b>'+TI[a].name+'</b><span class="mut sm">'+"About "+U.pw[a][0]+" wins</span></span></button>"}).join("")+"</div>"}).join("")
  +"</div>"+'<div class="act first"><div><div class="st">'+(t?"<b>"+full(t)+"</b>Payroll "+m(U.pw[t][1])+(U.pw[t][1]>U.tax?", over the tax line":""):"<b>No team picked yet</b>Tap one to begin")+'</div><button class="btn" data-a="begin" data-v="summer"'+(t?"":" disabled")+'>Skip to the summer</button><button class="btn go" data-a="begin" data-v="season"'+(t?"":" disabled")+">Start the season</button></div></div>";
}

/* ---------- frame ---------- */
/* the numbers across the top */
function hud(){
  var t=V(),M=E.money(),p=E.payroll(t),sp=E.space(t),tx=M.tax-p,n=E.count(t),lim=E.limit(t),w=Math.round(E.pw(t)),rk=1;E.AB.forEach(function(a){if(E.pw(a)>E.pw(t))rk++});
  function x(k,v,sub,f,neg,tip){return'<div class="hdm'+(neg?" neg":"")+'" title="'+tip+'"><span>'+k+"</span><b>"+v+(sub?" <small>"+sub+"</small>":"")+'</b><i aria-hidden="true"><u style="width:'+Math.max(0,Math.min(100,f*100)).toFixed(0)+'%"></u></i></div>'}
  return'<div class="hud" role="group" aria-label="The team right now">'+x("Cap space",m(sp),"",sp>0?sp/40:1,sp<0,"What is left under the "+m(M.cap)+" salary cap, counting the rights you hold")
    +x("Tax room",m(tx),p>M.ap2?"2nd apron":p>M.ap1?"1st apron":"",tx>0?tx/60:1,tx<0,"Payroll "+m(p)+", tax line "+m(M.tax))
    +x("Roster",n,"of "+lim,n/lim,n>lim,"Two-way players do not count")+x("Strength",w,"wins<span>, "+nth(rk)+" of 30</span>",w/74,false,"Wins this roster would get over a full season")+"</div>"}
function nth(n){return n+(["th","st","nd","rd"][n%100>10&&n%100<14?0:n%10]||"th")}
function phaseLine(){
  var T=G.T[G.me];
  if(G.phase==="season")return E.yl(G.yr)+" · "+T.w+"–"+T.l+" · "+place(G.me)+" in the "+(TI[G.me].conf==="E"?"East":"West");
  if(G.phase==="playoffs")return E.yl(G.yr)+" playoffs · "+E.rec(G.me);
  if(G.phase==="draft")return(G.yr+1)+" draft";
  return"Summer "+G.yr+(G.phase==="fa"?" · free agency, day "+Math.min(G.fd,E.FADAYS)+" of "+E.FADAYS:" · before free agency");
}
function place(t){return nth(E.table(TI[t].conf).indexOf(t)+1)}
var TABS=[["season","Season","M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8"],["resign","Re-sign","M4 20h16M5 15l9-9 3 3-9 9H5zM13 7l3 3"],["fa","Free agents","M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM3 20c0-4 3-6 7-6 1.5 0 2.8.3 4 .8M18 14v6M15 17h6"],["contracts","Contracts","M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"],["trade","Trades","M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"],["draft","Draft","M4 6h16M4 12h16M4 18h9M17 16l2 2 3-4"],["roster","Roster","M9 3c0 5-2 7-4 8v10h14V11c-2-1-4-3-4-8M9 3c.5 4 5.500 4 6 0"],["league","League","M4 20V10h5v10M9 20V4h6v16M15 20v-7h5v7M3 20h18"],["recaps","Recaps","M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7.5 9h6M7.5 13h6"],["hist","History","M12 7v5l3 2M4 12a8 8 0 1 0 2.500-5.800M4 4v4h4"]];
/* five of them fit along the bottom of a phone; the rest open from More */
function near(){return[G.phase==="season"||G.phase==="playoffs"?"season":G.phase==="draft"?"draft":"resign","fa","trade","roster"]}
function rail(){
  var n={trade:G.off.length,fa:G.sheets.length,resign:G.phase==="resign"?E.pending().length+E.rights(G.me).length:0,draft:G.phase==="draft"&&!G.dr.over&&G.dr.o[G.dr.at].t===G.me?1:0},N=near(),far=0;
  function b(id,l,ic,c,on,a,v){return'<button data-a="'+a+'"'+(v?' data-v="'+v+'"':"")+' class="'+c+'"'+(on?' aria-current="page"':"")+'><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+ic+'"/></svg>'+l+(n[id]?'<span class="tb">'+n[id]+'<span class="sr"> to look at</span></span>':"")+"</button>"}
  var o=TABS.filter(function(t){return t[0]!=="season"||!summer()}).map(function(t){var f=N.indexOf(t[0])<0;if(f&&n[t[0]])far+=n[t[0]];return b(t[0],t[1],t[2],f?"far":"",U.tab===t[0],"tab",t[0])}).join("");
  n.more=far;return'<nav class="tabs" aria-label="My GM">'+o+b("more","More","M5 12h.01M12 12h.01M19 12h.01","mor",N.indexOf(U.tab)<0,"moretabs")+"</nav>"}
/* the year as connected stages */
var STAGES=["To the deadline","Stretch run","Playoffs","Draft","Re-sign","Free agency","Next season"];
function stage(){
  var s=G.phase==="season"?(G.day<=E.DEAD?0:1):G.phase==="playoffs"?2:G.phase==="draft"?3:G.phase==="resign"?4:G.fd>E.FADAYS?6:5,me=G.me,n=E.count(me);
  var T=[["Play up to the trade deadline.","The owner wants you to "+goalText()+". Teams will call about your players on the Trades tab."],["Trades are closed.","Play out the schedule. You can still sign unsigned players on the Free agents tab."],["The playoffs.",E.table(TI[me].conf).indexOf(me)<10?"Best of seven, four rounds, after the play-in.":"You missed out this year, so the draft lottery is next for you."],
    ["Draft your next players.","Star the ones you like on the Draft tab. You can trade picks until your turn comes."],["Decide who to keep.","Answer contract options and re-sign your own players here first. When you open free agency, everyone else hits the market."],["Free agency, day "+Math.min(G.fd,E.FADAYS)+" of "+E.FADAYS+".","Make offers on the Free agents tab. Players answer when the day ends, and other teams bid too."],["Get ready for "+E.yl(G.yr)+".","You have "+n+" players and need 13 to 15 on opening night."]][s];
  return'<section class="stg" aria-label="Where you are in the year"><p class="stn">Step '+(s+1)+" of 7 <b>"+STAGES[s]+"</b></p><ol>"+STAGES.map(function(x,i){return'<li class="'+(i<s?"done":i===s?"now":"")+'"'+(i===s?' aria-current="step"':"")+">"+(i===5&&s===5?"Free agency, day "+G.fd:x)+"</li>"}).join("")+'</ol><p class="stt"><b>'+T[0]+"</b> "+T[1]+"</p></section>"}
function goalText(){return G.goal?G.goal.s.toLowerCase():""}
var SCREENS;
function draw(){
  if(!G)return startScreen();
  if(U.view===G.me||(U.tab!=="roster"&&U.tab!=="contracts"))U.view=null;if(U.tab==="season"&&summer())U.tab="recaps";
  var t=V(),y=window.scrollY,sd=app.querySelector(".side2"),sy=sd&&sd.dataset.t===U.tab?sd.scrollTop:0;paint(t);app.className="t-"+U.tab;
  SCREENS=SCREENS||{season:season,resign:resign,fa:fa,contracts:contracts,trade:trade,draft:draft,roster:roster,league:league,recaps:recaps,hist:history};
  app.innerHTML='<h1 class="sr">My GM: '+full(t)+'</h1><div class="gtop"><button class="arrow" data-a="flip" data-v="-1" aria-label="Look at the previous team"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div class="gname"><button data-a="look" aria-haspopup="dialog" aria-label="'+full(t)+', look at another team">'+logo(t,32)+"<span>"+full(t)+'</span><i></i></button><p>'+(t===G.me?phaseLine():"Looking around · "+E.rec(t))+'</p></div><button class="arrow" data-a="flip" data-v="1" aria-label="Look at the next team"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>'
    +'<div class="gmenu"><a class="btn xs" href="#">← Teams</a><details><summary class="btn xs">Save file <i></i></summary><div><p class="mut sm">The game saves itself in this browser after every move. Download a file to keep a copy or move to another device.</p><button class="btn xs" data-a="export">Download save</button><button class="btn xs" data-a="import">Load a save</button><input type="file" id="file" accept=".json,application/json" hidden><button class="btn xs no" data-a="new">Start over with a new team</button></div></details></div>'
    +hud()+rail()+"<main>"+stage()+(t!==G.me?'<div class="card row look"><span class="grow">You are looking at the <b>'+TI[t].name+"</b>.</span>"+(closed()?"":'<button class="btn xs" data-a="twith" data-t="'+t+'">Trade with them</button>')+'<button class="btn xs" data-a="back">Back to the '+TI[G.me].name+"</button></div>":"")+SCREENS[U.tab]()+"</main>"+actions();
  window.scrollTo(0,y);sd=app.querySelector(".side2");if(sd){sd.dataset.t=U.tab;sd.scrollTop=sy}
  if(window.AwardShow)AwardShow.watch(G,(G.phase==="playoffs"||G.phase==="draft")&&G.aw&&P(G.aw.mvp)?G.yr:0,mvpShow,function(){return!!G&&location.hash==="#gm"});
}
/* a main list with the panel beside it */
function cols(a,b){return'<div class="cols"><div class="stack">'+a+'</div><aside class="stack side2" aria-label="Your team">'+b+"</aside></div>"}
function bar(st,sub,B){return'<div class="act'+(B.length>1?" many":"")+'"><div><div class="st"><b>'+st+"</b>"+sub+"</div>"+B.map(function(b,i){return'<button class="btn'+(i===B.length-1?" go":"")+'" data-a="'+b[0]+'" data-v="'+(b[2]||"")+'">'+b[1]+(i===B.length-1?' <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>':"")+"</button>"}).join("")+"</div></div>"}
function actions(){
  if(G.phase==="season"){var n=E.mine(G.day)[0],w=E.ready();
    if(w)return bar("Your roster needs work",w,[["fill","Fix it for me"],["tab","Open roster","roster"]]);
    var B=[["sim",G.day<E.DEAD?"To the deadline":"Finish the season",G.day<E.DEAD?"dead":"end"],["sim","Play a week","7"],["sim","Play next game","1"]];
    return bar(n?(n[1]===G.me?"Next: ":"Next: at ")+TI[n[1]===G.me?n[2]:n[1]].name:"Your season is done",dateOf(G.day)+(G.day<=E.DEAD?" · "+plural(E.DEAD-G.day,"day")+" to the trade deadline":" · trade deadline has passed"),B)}
  if(G.phase==="playoffs"){if(G.po.champ)return bar(TI[G.po.champ].name+" are champions",E.yl(G.yr),[["todraft","Go to the draft lottery"]]);
    return bar(G.po.r?["","First round","Second round","Conference finals","NBA Finals"][G.po.r]:"Play-in games","",[["po","Play it all","all"],["po","Play the round","round"],["po","Play next games","1"]])}
  if(G.phase==="draft"){if(G.dr.over)return bar("The draft is done","Next you settle options and your own free agents.",[["tosummer","On to the summer"]]);
    var k=G.dr.o[G.dr.at],mine=k.t===G.me;
    return bar(mine?"You are on the clock":"Pick "+k.n+": "+TI[k.t].name,mine?"Pick "+k.n+" of "+G.dr.o.length:"Round "+k.r,mine?[["dp","Best on the board","me"]]:[["dp","Finish the draft","all"],["dp","To my next pick","mine"],["dp","Next pick","1"]])}
  if(G.phase==="resign"){var op=E.pending().length,un=E.rights(G.me).length,re=Object.keys(G.re||{}).length,lt=Object.keys(G.let||{}).length;return bar(re+" re-signed · "+lt+" let go · "+(op+un)+" undecided","Payroll "+m(E.payroll(G.me))+", "+m(Math.abs(E.money().tax-E.payroll(G.me)))+(E.payroll(G.me)>E.money().tax?" over":" under")+" the tax line",[["tofa","Start free agency"]])}
  if(G.sheets.length)return bar("Answer the offer sheet","Another team wants your restricted free agent.",[["tab","See it","fa"]]);
  if(G.fd<=E.FADAYS)return bar("Free agency, day "+G.fd+" of "+E.FADAYS,G.bids.length?plural(G.bids.length,"offer")+" out. Players answer when the day ends.":"Make offers, then end the day.",[["fa","Finish free agency","all"],["fa","End the day","1"]]);
  return bar("Free agency has slowed down","You can still sign whoever is left.",[["toseason","Start "+E.yl(G.yr)]]);
}

/* ---------- season tab ---------- */
function newsList(n){return'<ul class="list">'+G.news.slice(0,n).map(function(x){return"<li>"+(x.t?logo(x.t,20):"")+" "+h(x.s)+"</li>"}).join("")+"</ul>"}
function sideBox(t,sc,lose){return'<div class="side">'+logo(t,52)+"<b>"+TI[t].name+'</b><span class="mut sm">'+E.rec(t)+"</span>"+(sc!==undefined?'<span class="sc num'+(lose?" lose":"")+'">'+sc+"</span>":"")+"</div>"}
function season(){
  if(G.phase==="playoffs")return bracket();
  var me=G.me,strip,n=E.mine(G.day)[0],past=E.mine().filter(function(g){return g[0]<G.day}),last=past[past.length-1],o="";
  if(n){var hm=n[1]===me,op=hm?n[2]:n[1],od=E.odds(n[1],n[2]),q=hm?od:1-od;
    o+='<section class="card"><div class="hd"><h2>Next game</h2><span class="mut">'+dateOf(n[0])+(hm?" at home":" away")+'</span></div><div class="vs">'+sideBox(me)+'<span class="mut">'+(hm?"vs":"at")+"</span>"+sideBox(op)+'</div><div class="odds"><i style="width:'+(q*100)+'%;background:var(--accent)"></i><i style="flex:1;background:#3a4657"></i></div><p class="mut sm" style="margin-top:6px">You win this one about '+Math.round(q*100)+" times in 100.</p></section>"}
  if(last){var b=G.box[last[0]];o+='<section class="card"><div class="hd"><h2>Last game</h2><button class="btn xs" data-a="box" data-v="'+last[0]+'">Box score</button></div>'+scoreline(b)+stars(b)+"</section>"}
  strip='<div class="strip" id="strip" aria-label="Schedule">'+E.mine().filter(function(g){return g[0]>=G.day-12&&g[0]<G.day+24}).map(function(g){var hm=g[1]===me,op=hm?g[2]:g[1],my=hm?g[3]:g[4],th=hm?g[4]:g[3],dn=g[3]>0;
    return(dn?'<button data-a="box" data-v="'+g[0]+'" aria-label="Box score against '+TI[op].name+'">':"<span>")+'<span class="mut" style="all:unset;color:var(--muted);font-size:12px">'+dateOf(g[0])+"</span>"+logo(op,28)+(dn?'<b class="'+(my>th?"good":"bad")+' num">'+(my>th?"W":"L")+" "+my+"</b>":"<b>"+(hm?"home":"away")+"</b>")+(dn?"</button>":"</span>")}).join("")+"</div>";
  o+='<section class="card"><h2>Your leaders</h2>'+leaders(me)+"</section>";
  return cols(strip+o,goalCard()+'<section class="card"><div class="hd"><h2>'+(TI[me].conf==="E"?"East":"West")+'</h2><button class="btn xs" data-a="lg" data-v="table">Full table</button></div>'+mini(TI[me].conf)+"</section>"+picksCard(me));
}
/* the owner's goal, and what it takes */
function goalCard(){var g=G.goal,T=G.T[G.me],met=E.goalMet(),dn=G.phase!=="season"&&G.phase!=="playoffs"&&G.hist[0]?G.hist[0]:null;if(dn)return'<section class="card"><h2>Owner goal, '+E.yl(dn.y)+'</h2><p class="tick '+(dn.met?"ok":"")+'">'+h(dn.goal)+"</p><p class=\"mut\">"+(dn.met?"Met":"Missed")+", at "+dn.rec+". You get a new goal on opening night.</p></section>";
  return'<section class="card"><h2>Owner goal</h2><p class="tick '+(met?"ok":"")+'">'+h(g.s)+'</p><p class="mut">'+(g.k?"You are "+T.w+"–"+T.l+", "+place(G.me)+" in the "+(TI[G.me].conf==="E"?"East":"West")+".":T.w+" wins so far, "+(82-T.w-T.l)+" games left.")+"</p></section>"}
function picksCard(t){var K=E.picks(t),Y=[];K.forEach(function(k){if(Y.indexOf(k.y)<0)Y.push(k.y)});for(var y=G.yr+(G.phase==="draft"?1:1);Y.length<4&&y<G.yr+6;y++)if(Y.indexOf(y)<0&&G.pk.some(function(k){return k.y===y}))Y.push(y);Y.sort();
  return'<section class="card"><h2>'+plural(K.length,"draft pick")+'</h2><div class="pkb">'+Y.slice(0,4).map(function(y){return[1,2].map(function(r){var L=K.filter(function(k){return k.y===y&&k.r===r});return'<div class="'+(L.length?"":"no")+'"><span>'+y+"</span><b>"+L.length+"</b><small>"+(r===1?"1st":"2nd")+(L.length===1&&L[0].n?" #"+L[0].n:"")+"</small></div>"}).join("")}).join("")+"</div>"+(K.some(function(k){return k.o!==t})?'<p class="mut sm">From other teams: '+K.filter(function(k){return k.o!==t}).map(function(k){return h(E.pkn(k))}).join(", ")+".</p>":"")+"</section>"}
function scoreline(b){return'<div class="vs">'+sideBox(b.h,b.x,b.x<b.y)+'<span class="mut">'+(b.ot?"OT":"")+"</span>"+sideBox(b.a,b.y,b.y<b.x)+"</div>"}
function stars(b){var L=(b.h===G.me?b.bh:b.ba).slice().sort(function(x,y){return(y[2]+y[3]+y[4]*1.3)-(x[2]+x[3]+x[4]*1.3)}).slice(0,3);
  return'<ul class="list" style="margin-top:12px">'+L.map(function(l){var p=P(l[0]);return'<li class="row"><b class="grow">'+h(p?p.n:"")+'</b><span class="num">'+l[2]+" pts, "+l[3]+" reb, "+l[4]+" ast</span></li>"}).join("")+"</ul>"}
function mini(c){var T=E.table(c),a=G.T[T[0]];return"<table><thead><tr><th>Team</th><th>W</th><th>L</th><th>GB</th></tr></thead><tbody>"+T.map(function(t,i){var x=G.T[t];return'<tr class="'+(t===G.me?"me ":"")+(i===5||i===9?"cut":"")+'"><td><span class="row" style="flex-wrap:nowrap"><span class="mut num" style="width:18px">'+(i+1)+"</span>"+logo(t,22)+'<button class="pn" data-a="team" data-t="'+t+'">'+TI[t].name+"</button></span></td><td>"+x.w+"</td><td>"+x.l+'</td><td class="mut">'+(i?(((a.w-x.w)+(x.l-a.l))/2).toFixed(1).replace(".0",""):"–")+"</td></tr>"}).join("")+"</tbody></table>"}
function leaders(t){var R=E.roster(t).filter(function(p){return p.st});if(!R.length)return'<p class="mut">Numbers show up after the first game.</p>';
  return'<div class="tw"><table><thead><tr><th>Player</th><th>G</th><th>PTS</th><th>REB</th><th>AST</th><th class="hm">STL</th><th class="hm">BLK</th><th class="hm">FG%</th><th class="hm">3P%</th></tr></thead><tbody>'+R.sort(function(a,b){return b.st[2]/b.st[0]-a.st[2]/a.st[0]}).slice(0,10).map(function(p){var s=p.st;return'<tr><td class="pl">'+pn(p)+"</td><td>"+s[0]+"</td><td><b>"+per(s,2)+"</b></td><td>"+per(s,3)+"</td><td>"+per(s,4)+'</td><td class="hm">'+per(s,5)+'</td><td class="hm">'+per(s,6)+'</td><td class="hm">'+pct(s[8],s[9])+'</td><td class="hm">'+pct(s[10],s[11])+"</td></tr>"}).join("")+"</tbody></table></div>"}
function bracket(){
  var po=G.po,R=["","First round","Second round","Conference finals","Finals"],o="";
  function ser(s){var d=s.w===4||s.l===4,k=po.s.indexOf(s),ln=function(t,w,l){return'<div class="'+(d&&w<l?"out":"")+'">'+logo(t,20)+TI[t].name+'<b class="num">'+w+"</b></div>"};return'<button class="ser'+(s.a===G.me||s.b===G.me?" mine":"")+'" data-a="series" data-v="'+k+'">'+ln(s.a,s.w,s.l)+ln(s.b,s.l,s.w)+"</button>"}
  if(po.champ){var mv=P(G.aw.fmvp);o+='<section class="card row">'+logo(po.champ,56)+'<div><h2>The '+full(po.champ)+" win the title</h2>"+(mv?'<p class="mut">Finals MVP: '+h(mv.n)+", "+per(mv.ps,2)+" points a game</p>":"")+"</div></section>"}
  if(po.s.length)["E","W"].forEach(function(c){o+='<section class="card"><h2>'+(c==="E"?"East":"West")+'</h2><div class="bk">'+[1,2,3].map(function(r){var L=po.s.filter(function(s){return s.c===c&&s.r===r});return L.length?'<div><span class="mut sm">'+R[r]+"</span>"+L.map(ser).join("")+"</div>":""}).join("")+"</div></section>"});
  var f=po.s.filter(function(s){return s.r===4})[0];if(f)o='<section class="card"><h2>NBA Finals</h2><div style="max-width:340px">'+ser(f)+"</div></section>"+o;
  o+='<section class="card"><h2>Play-in</h2><ul class="list">'+po.pi.map(function(g){return'<li class="row"><span class="mut" style="width:44px">'+(g.c==="E"?"East":"West")+"</span>"+logo(g.a,22)+" "+TI[g.a].name+" at "+logo(g.h,22)+" "+TI[g.h].name+'<b class="num" style="margin-left:auto">'+(g.win?g.y+"–"+g.x:"")+"</b></li>"}).join("")+"</ul></section>";
  var t=G.T[G.me],inn=E.table(TI[G.me].conf).indexOf(G.me)<10;
  return cols(o,goalCard()+(!inn?'<section class="card"><h2>You missed out</h2><p class="mut">'+E.rec(G.me)+" was not enough this year. The lottery comes next.</p></section>":"")+awardsCard()+picksCard(G.me))}
/* the MVP ceremony (awards.js), when the regular season ends */
function mvpShow(){return{sport:"nba",year:E.yl(G.yr),rounds:[{award:"Most Valuable Player",people:[G.aw.mvp].concat(G.aw.race||[]).filter(function(i,k,a){return P(i)&&P(i).t&&a.indexOf(i)===k}).slice(0,5).map(function(i){var p=P(i),t=TI[p.t],s=p.st||p.car[0]&&p.car[0][3];
  return{n:p.n,team:full(p.t),pos:p.pos,line:s?per(s,2)+" points, "+per(s,3)+" rebounds, "+per(s,4)+" assists":"",c1:t.c1,c2:t.c2,logo:"https://a.espncdn.com/i/teamlogos/nba/500/"+(LOGO[p.t]||p.t.toLowerCase())+".png",mine:p.t===G.me}})}]}}
function awardsCard(){var a=G.aw;if(!a)return"";return'<section class="card"><h2>Awards</h2><table><tbody>'+[["mvp","MVP"],["dpoy","Best defender"],["roy","Best rookie"],["six","Best sixth man"],["mip","Most improved"],["fmvp","Finals MVP"]].map(function(x){var p=P(a[x[0]]);return p?'<tr><td class="mut">'+x[1]+'</td><td class="l">'+pn(p)+"</td></tr>":""}).join("")+"</tbody></table>"+(P(a.mvp)&&(G.phase==="playoffs"||G.phase==="draft")?'<button class="btn xs" data-award-show style="margin-top:10px">Watch the MVP ceremony</button>':"")+"</section>"}
var RES=["Missed the playoffs","Lost in the first round","Lost in the second round","Lost in the conference finals","Lost in the Finals","Won the title"];
function recaps(){
  var x=G.hist[0],o="";
  if(x&&summer())o+='<section class="card"><h2>'+E.yl(x.y)+" in review</h2><p><b>"+x.rec+"</b>. "+RES[x.res]+'.</p><p class="'+(x.met?"good":"bad")+'">The owner wanted: '+h(x.goal.toLowerCase())+". "+(x.met?"You did it.":"You fell short.")+"</p></section>";
  if(G.phase==="resign"||G.phase==="fa")o+='<section class="card"><h2>How your players changed over the summer</h2>'+(changes()||'<p class="mut">Nobody changed.</p>')+"</section>";
  o+='<section class="card"><h2>News</h2>'+newsList(U.nw?200:30)+(G.news.length>30&&!U.nw?'<button class="btn" data-a="allnews" style="margin-top:10px">Show older news</button>':"")+"</section>";
  return cols(o,goalCard()+(summer()||G.phase==="playoffs"?awardsCard():"")+'<section class="card"><h2>Your leaders</h2>'+leaders(G.me)+"</section>")}
function changes(){return'<table><tbody>'+E.roster(G.me).concat(E.rights(G.me)).filter(function(p){return p.ch}).sort(function(a,b){return b.ch-a.ch}).map(function(p){return"<tr><td>"+pn(p)+"</td><td>"+age(p)+' yrs</td><td class="'+(p.ch>0?"good":"bad")+'">'+(p.ch>0?"+":"−")+Math.abs(p.ch)+"</td><td>"+ov(p.o)+"</td></tr>"}).join("")+"</tbody></table>"}

/* ---------- roster tab ---------- */
var XY=[[50,82],[84,60],[14,62],[69,28],[36,24]];
function court(t){
  var O=E.order(t).slice(0,5);
  return'<div class="court"><svg viewBox="0 0 50 36" preserveAspectRatio="none" aria-hidden="true"><g stroke="#a86f35" stroke-width=".06" opacity=".7">'+[3,6,9,12,15,18,21,24,27,30,33,36,39,42,45,48].map(function(x){return'<path d="M'+x+' 0V36"/>'}).join("")+'</g><rect x="17" y="-1" width="16" height="17" fill="'+TI[t].c1+'" opacity=".85"/><g fill="none" stroke="#fff" stroke-width=".28"><rect x="17" y="-1" width="16" height="17"/><circle cx="25" cy="16" r="6"/><path d="M3-1V8.5A23.75 23.75 0 0 0 47 8.5V-1"/><path d="M21 1V3.2A4 4 0 0 0 29 3.2V1"/><path d="M19 36A6 6 0 0 1 31 36"/></g><path d="M22 1h6" stroke="#fff" stroke-width=".4"/><circle cx="25" cy="2.1" r=".75" fill="none" stroke="#ff7a3d" stroke-width=".3"/></svg>'
  +O.map(function(p,i){return'<button class="tok'+(U.sel===p.i?" sel":"")+'" style="left:'+XY[i][0]+"%;top:"+XY[i][1]+'%" data-a="'+(t===G.me?"slot":"player")+'" data-i="'+p.i+'"><span class="j">'+p.o+'</span><span class="t">'+h(p.n.split(" ").slice(1).join(" ")||p.n)+"<br><small>"+SPOT[i]+(E.fit(p,i)>1?", out of position":"")+"</small></span></button>"}).join("")+"</div>"}
function rotation(){
  var A=E.order(G.me,true),H=E.order(G.me),M=E.mins(H),mn={};H.forEach(function(p,i){mn[p.i]=M[i]});
  return'<ol class="rot">'+A.map(function(p,i){return'<li class="'+(U.sel===p.i?"sel":"")+'"><button data-a="slot" data-i="'+p.i+'"><span class="ro">'+(i<5?SPOT[i]:i+1)+"</span>"+ov(p.o)+'<span class="grow">'+h(p.n)+' <span class="mut sm">'+pos(p)+"</span>"+(p.inj?' <span class="tag inj">Out '+p.inj+"</span>":"")+'</span><span class="m num">'+(mn[p.i]?Math.round(mn[p.i])+" min":"")+"</span></button></li>"}).join("")+"</ol>"}
function table(L,o){ // the roster table, for any team
  var ys=yrs(4);
  return'<div class="tw"><table><thead><tr><th>Player</th><th>Age</th><th>OVR</th><th>POT</th>'+ys.map(function(y,i){return"<th"+(i>1?' class="hm"':"")+">"+y+"</th>"}).join("")+"</tr></thead><tbody>"+L.map(function(p){return'<tr><td class="pl">'+pn(p,pos(p))+"</td><td>"+age(p)+"</td><td>"+ov(p.o)+"</td><td>"+(p.pt>p.o?p.pt:'<span class="mut">'+p.pt+"</span>")+"</td>"+ys.map(function(_,k){return"<td"+(k>1?' class="hm"':"")+">"+cell(p.c[k])+"</td>"}).join("")+"</tr>"}).join("")+(o||"")+"</tbody></table></div>"}
var FL={P:"player option",T:"team option",N:"not guaranteed",E:"new deal"};
function cell(c){if(!c)return'<span class="mut">–</span>';if(c[1]==="W")return"Two-way";return c[0]?m(c[0])+(c[1]&&c[1]!=="E"?'<br><span class="mut" style="font-size:12px">'+FL[c[1]]+"</span>":""):'<span class="mut">rookie</span>'}
function totals(t){var ys=[0,1,2,3],T=G.T[t],o="";T.dead.forEach(function(d){o+='<tr><td class="mut">'+h(d[0])+' (waived)</td><td></td><td></td><td></td>'+ys.map(function(k){return"<td"+(k>1?' class="hm"':"")+">"+(d[1][k]?m(d[1][k]):"")+"</td>"}).join("")+"</tr>"});
  return o+'<tr><td><b>Payroll</b></td><td></td><td></td><td></td>'+ys.map(function(k){return"<td"+(k>1?' class="hm"':"")+"><b>"+m(E.payroll(t,k))+"</b></td>"}).join("")+"</tr>"}
function capCard(t){var M=E.money(),p=E.payroll(t),x=E.exc(t),tx=E.tax(t),L=[["Salary cap",M.cap],["Luxury tax line",M.tax],["First apron",M.ap1],["Second apron",M.ap2]];
  return'<section class="card"><h2>Money</h2><table><tbody>'+L.map(function(r){var d=r[1]-p;return"<tr><td>"+r[0]+'</td><td>'+m(r[1])+'</td><td class="'+(d>=0?"good":"bad")+'">'+m(Math.abs(d))+(d>=0?" under":" over")+"</td></tr>"}).join("")+"<tr><td>"+x.n+'</td><td colspan="2">'+(x.amt>.05?m(x.amt)+" left":"used or not allowed")+"</td></tr>"+(tx?'<tr><td>Tax bill</td><td colspan="2" class="bad">'+m(tx)+"</td></tr>":"")+(E.holds(t)>0?'<tr><td>Held for your free agents</td><td colspan="2">'+m(E.holds(t))+"</td></tr>":"")+"</tbody></table></section>"}
function roster(){
  var t=V();
  if(t!==G.me)return cols(court(t)+'<section class="card"><h2>Players</h2>'+table(E.roster(t))+"</section>",picksCard(t)+capCard(t));
  return cols(court(t)+'<section class="card late"><h2>Stats</h2>'+leaders(t)+"</section>",'<section class="card"><div class="hd"><h2>Rotation</h2>'+(G.T[t].ord?'<button class="btn xs" data-a="auto">Best order</button>':"")+'</div><p class="mut sm" style="margin-bottom:8px">'+(U.sel?"Now tap who should trade places with "+h(P(U.sel).n)+".":"Tap two players to swap them. The top five start.")+"</p>"+rotation()+"</section>")}
function contracts(){var t=V();return cols('<section class="card"><div class="hd"><h2>Contracts</h2><span class="mut">'+plural(E.count(t),"player")+(E.roster(t).length>E.count(t)?" and "+(E.roster(t).length-E.count(t))+" two-way":"")+"</span></div>"+table(E.roster(t),totals(t))+(t===G.me?'<p class="mut sm" style="margin-top:8px">Tap a player to waive him, offer him in a trade or answer his option.</p>':"")+"</section>",capCard(t)+picksCard(t))}

/* ---------- re-sign ---------- */
/* one man in a list: who he is, who else you have at his spot, what he costs, what you can do */
function manRow(p,sub,price,btns,c){return'<li class="rw '+(c||"")+'">'+(p.t||p.rt?logo(p.t||p.rt,26):'<span class="nolg" aria-hidden="true">FA</span>')+'<div class="who">'+pn(p)+'<p class="mut sm">'+ov(p.o)+" "+pos(p)+", "+age(p)+(sub?" · "+sub:"")+"</p>"+depthLine(p)+'</div><div class="pr"><b>'+price[0]+"</b><small>"+price[1]+'</small></div><span class="bt">'+btns+"</span></li>"}
function nextMen(){var k=summer()&&G.phase!=="draft"?0:1;return E.std(G.me).filter(function(p){return p.c[k]})}
function depthLine(p){var L=nextMen().filter(function(q){return q.pos===p.pos&&q!==p});return'<p class="sm dep">'+(L.length?"<b>"+p.pos+": "+L.length+"</b> · "+L.slice(0,3).map(function(q){return h(q.n.split(" ").slice(1).join(" ")||q.n)}).join(", ")+(L.length>3?" +"+(L.length-3):""):'<b class="warn">'+p.pos+": none</b>")+"</p>"}
function needs(){var L=nextMen(),y=E.yl(G.yr+(summer()&&G.phase!=="draft"?0:1)),c=SPOT.map(function(s){return L.filter(function(p){return p.pos===s}).length}),n=c.reduce(function(s,x){return s+Math.max(0,3-x)},0);
  return'<div class="need"><div><b>'+y+' roster</b><p class="mut sm">'+(n?"Short by "+n+" across the five spots":"Three deep everywhere")+", "+plural(L.length,"player")+' under contract</p></div><div class="nb">'+SPOT.map(function(s,i){return"<div><span>"+s+"</span><b>"+c[i]+"<small>/3</small></b><em"+(c[i]<3?' class="warn">need '+(3-c[i]):">set")+"</em></div>"}).join("")+"</div></div>"}
function sel(k,on,L,lab){return'<select data-c="'+k+'" aria-label="'+lab+'">'+L.map(function(x){return'<option value="'+x[0]+'"'+(x[0]===on?" selected":"")+">"+x[1]+"</option>"}).join("")+"</select>"}
var SPOTS=[["","All positions"]].concat(SPOT.map(function(s){return[s,s]}));
function resign(){
  var me=G.me,R=E.rights(me),op=E.pending(),live=G.phase==="resign",re=G.re||{},lt=G.let||{},out=!summer()||G.phase==="draft",L,o="";
  function srt(L){return L.filter(function(p){return !U.rp||p.pos===U.rp||p.ps2===U.rp}).sort(U.rs==="o"?function(a,b){return b.o-a.o}:U.rs==="a"?function(a,b){return a.age-b.age}:function(a,b){return E.ask(b)-E.ask(a)})}
  var ctl='<span class="row">'+sel("rs",U.rs,[["p","Highest price"],["o","Best rating"],["a","Youngest"]],"Sort by")+sel("rp",U.rp,SPOTS,"Position")+"</span>";
  if(out){ // during the season this is a look ahead
    L=E.std(me).filter(function(p){return p.c.length===1||p.c[1]&&p.c[1][1]});
    o=needs()+'<div class="hd lh"><h2>Up after '+E.yl(G.yr)+"</h2>"+ctl+'</div><p class="mut sm">You can talk to these players once the draft is over. The prices are what they would ask for today.</p><ul class="rws">'+srt(L).map(function(p){return manRow(p,m(E.sal(p))+" this season"+(p.c[1]?" · "+m(p.c[1][0])+" "+FL[p.c[1][1]]+" next":""),[m(E.ask(p)),"would ask, "+plural(E.wantYears(p),"yr")],"")}).join("")+"</ul>";
    return cols('<section class="card">'+(L.length?o:needs()+'<p class="mut">No contracts end this year.</p>')+"</section>",picksCard(me)+goalCard())}
  o=needs();
  if(op.length)o+='<div class="hd lh"><h2>Options to answer</h2></div><ul class="rws">'+op.map(function(p){return manRow(p,(p.c[0][1]==="T"?"team option":"not guaranteed"),[m(p.c[0][0]),"worth "+m(E.market(p))],'<button class="btn xs pri" data-a="opt" data-i="'+p.i+'" data-v="1">Keep</button><button class="btn xs" data-a="opt" data-i="'+p.i+'" data-v="0">Let go</button>')}).join("")+"</ul>";
  L=srt(R);var done=Object.keys(re).map(P).filter(function(p){return p&&p.t===me&&!R.includes(p)}),gone=Object.keys(lt).map(P).filter(function(p){return p&&!p.t&&!p.rt});
  o+='<div class="hd lh"><h2>Leaving '+me+" after "+E.yl(G.yr-1)+"</h2>"+ctl+"</div>";
  if(L.length+done.length+gone.length)o+='<ul class="rws">'+L.map(function(p){var b=G.bids.filter(function(x){return x.i===p.i})[0];return manRow(p,m(p.ls||0)+" last season"+(p.rfa?" · restricted":""),b?[m(b.s),plural(b.y,"yr")+", offered"]:[m(E.ask(p)),"asks, "+plural(E.wantYears(p),"yr")],'<button class="btn xs pri" data-a="player" data-i="'+p.i+'">'+(b?"Edit":live?"Re-sign":"Offer")+'</button><button class="btn xs" data-a="'+(b?"unbid":"renounce")+'" data-i="'+p.i+'">'+(b?"Undo":"Let go")+"</button>")}).join("")
    +(live?done.map(function(p){return manRow(p,"re-signed",[m(E.sal(p)),plural(p.c.length,"yr")],'<button class="btn xs" data-a="unsign" data-i="'+p.i+'">Undo</button>')}).join("")+gone.map(function(p){return manRow(p,"let go",[m(E.ask(p)),"asks, "+plural(E.wantYears(p),"yr")],'<button class="btn xs" data-a="unlet" data-i="'+p.i+'">Undo</button>',"off")}).join(""):"")+"</ul>";
  else o+='<p class="mut">'+(live?"None of your contracts ended.":"Nobody of yours is still on the market.")+"</p>";
  return cols('<section class="card">'+o+"</section>",picksCard(me)+goalCard()+capCard(me))}

/* ---------- trades ---------- */
function T(){return U.tr}
function deal(){var x=T(),k=function(l){return l.map(function(i){return G.pk[i]})};return{pa:x.a.map(P),pb:x.p.map(P),ka:k(x.ka),kb:k(x.kb)}}
function closed(){return G.phase==="playoffs"||G.phase==="season"&&G.day>E.DEAD}
function side(t,my){
  var x=T(),sp=my?x.a:x.p,sk=my?x.ka:x.kb;
  return'<section class="card"><div class="hd"><h2>'+(my?"You send":"You get")+"</h2>"+(my?'<span class="row">'+logo(t,26)+TI[t].name+"</span>":'<span class="row">'+logo(t,26)+'<select data-c="tteam" aria-label="Trade partner">'+E.AB.filter(function(a){return a!==G.me}).sort(function(a,b){return full(a)<full(b)?-1:1}).map(function(a){return'<option value="'+a+'"'+(a===t?" selected":"")+">"+full(a)+"</option>"}).join("")+"</select></span>")+'</div><ul class="tl" data-keep="'+(my?"a":"b")+'">'
  +E.roster(t).filter(function(p){return !E.tw(p)}).map(function(p){var on=sp.indexOf(p.i)>=0;return'<li class="'+(on?"on":"")+'"><label><input type="checkbox" data-c="tp" data-s="'+(my?"a":"p")+'" value="'+p.i+'"'+(on?" checked":"")+">"+ov(p.o)+'<span class="grow"><b>'+h(p.n)+'</b> <span class="mut sm">'+pos(p)+", "+age(p)+(p.inj?", out "+p.inj:"")+'</span></span><span class="right num sm">'+money(p)+'<br><span class="mut">'+plural(yearsLeft(p),"yr")+"</span></span></label></li>"}).join("")
  +E.picks(t).map(function(k){var i=G.pk.indexOf(k),on=sk.indexOf(i)>=0;return'<li class="'+(on?"on":"")+'"><label><input type="checkbox" data-c="tk" data-s="'+(my?"ka":"kb")+'" value="'+i+'"'+(on?" checked":"")+'><span class="grow">'+(k.r===1?"<b>"+h(E.pkn(k))+"</b>":h(E.pkn(k)))+"</span></label></li>"}).join("")+"</ul></section>"}
function names(ps,ks){return ps.map(function(p){return h(p.n)+' <span class="mut">('+p.o+")</span>"}).concat(ks.map(function(k){return h(E.pkn(k))})).join(", ")||"nothing"}
function trade(){
  var x=T();if(!x.b||x.b===G.me)x.b=E.AB.filter(function(a){return a!==G.me})[0];
  var o="";
  if(closed())return cols('<section class="card"><h2>Trades are closed</h2><p class="mut">The deadline has passed. They open again on draft night.</p></section>',capCard(G.me)+picksCard(G.me));
  if(G.off.length)o+='<section class="card"><h2>Teams calling you</h2><ul class="list">'+G.off.map(function(f,i){var d=E.offer(f);if(!d)return"";return'<li class="row">'+logo(f.b,34)+'<div class="grow" style="min-width:200px"><b>'+TI[f.b].name+"</b><br>You get "+names(d.pb,d.kb)+"<br>You send "+names(d.pa,[])+'</div><span class="bt"><button class="btn xs" data-a="offno" data-v="'+i+'">Turn down</button><button class="btn xs" data-a="offsee" data-v="'+i+'">Work on it</button><button class="btn xs go" data-a="offyes" data-v="'+i+'">Accept</button></span></li>'}).join("")+"</ul></section>";
  var d=deal(),any=d.pa.length+d.pb.length+d.ka.length+d.kb.length,why=any?E.legal(G.me,x.b,d.pa,d.pb,d.ka,d.kb):"",an=any&&!why?E.answer(x.b,d.pa,d.pb,d.ka,d.kb):null,S=function(l){return l.reduce(function(s,p){return s+E.sal(p)},0)};
  var v=!any?'<p class="mut">Pick players or draft picks on both sides. You will see right away if the deal is allowed and what they think.</p>':'<p>You send '+names(d.pa,d.ka)+' for '+names(d.pb,d.kb)+'.</p><p class="mut sm num">Salary out '+m(S(d.pa))+", in "+m(S(d.pb))+". Your payroll goes to "+m(E.payroll(G.me)-S(d.pa)+S(d.pb))+'.</p><p style="margin-top:6px" class="'+(why?"bad":an.ok?"good":"warn")+'">'+(why?h(why):an.ok?"The "+TI[x.b].name+" would say yes.":an.g>-.35?"The "+TI[x.b].name+" are close. They want a little more.":an.g>-1.2?"The "+TI[x.b].name+" want clearly more.":"The "+TI[x.b].name+" are not interested in this.")+"</p>"+(d.pb.length||d.pa.length?wins(d):"");
  o+='<section class="card"><h2>The deal</h2>'+v+'<div class="row" style="margin-top:12px"><button class="btn go" data-a="tgo"'+(an&&an.ok?"":" disabled")+'>Make the trade</button><button class="btn" data-a="task"'+(d.pb.length+d.kb.length&&!(an&&an.ok)?"":" disabled")+'>What would you want?</button><button class="btn" data-a="tclear"'+(any?"":" disabled")+">Clear</button></div></section>";
  return cols(o+'<div class="two">'+side(G.me,true)+side(x.b,false)+"</div>",capCard(G.me)+picksCard(G.me))}
/* how the trade would change your expected wins */
function wins(d){var a=E.pw(G.me);d.pa.forEach(function(p){p.t=T().b});d.pb.forEach(function(p){p.t=G.me});E.dirty();var b=E.pw(G.me);d.pa.forEach(function(p){p.t=G.me});d.pb.forEach(function(p){p.t=T().b});E.dirty();var z=Math.round(b-a);
  return'<p class="mut sm">'+(z?"Your team would look "+plural(Math.abs(z),"win")+(z>0?" better":" worse")+" over a full season.":"Your team would look about as good as now.")+"</p>"}

/* ---------- free agents ---------- */
function status(p){return p.rt===G.me?(p.rfa?"Yours, restricted":"Yours"):p.rfa?"Restricted, "+p.rt:""}
function faRow(p){var b=G.bids.filter(function(x){return x.i===p.i})[0],wait=G.phase==="draft"||G.phase==="resign",now=G.phase==="season"||G.phase==="playoffs"||G.phase==="fa"&&G.fd>E.FADAYS;
  return manRow(p,"potential "+p.pt+(status(p)?" · "+status(p):""),b?[m(b.s),plural(b.y,"yr")+", offered"]:[m(E.ask(p)),"asks, "+plural(E.wantYears(p),"yr")],b?'<button class="btn xs" data-a="player" data-i="'+p.i+'">Edit</button><button class="btn xs" data-a="unbid" data-i="'+p.i+'">Undo</button>':wait?"":'<button class="btn xs pri" data-a="player" data-i="'+p.i+'">'+(now?"Sign":"Offer")+"</button>")}
function fa(){
  var o="",me=G.me;
  if(G.sheets.length)o+='<section class="card"><h2>Offer sheets</h2><ul class="list">'+G.sheets.map(function(s){var p=P(s.i);return'<li class="row">'+ov(p.o)+'<div class="grow" style="min-width:200px"><b>'+h(p.n)+"</b><br>The "+TI[s.t].name+" offer "+m(s.s)+" in the first of "+plural(s.y,"year")+'.</div><span class="bt"><button class="btn xs" data-a="sheet" data-i="'+p.i+'" data-v="0">Let him go</button><button class="btn xs go" data-a="sheet" data-i="'+p.i+'" data-v="1">Match it</button></span></li>'}).join("")+"</ul></section>";
  if(G.phase==="fa"&&G.res&&G.res.length)o+='<section class="card"><h2>Answers to your offers</h2><ul class="list">'+G.res.map(function(r){var p=P(r.i);if(!p)return"";return"<li>"+({yes:'<span class="good">'+h(p.n)+" said yes.</span>",lost:'<span class="bad">'+h(p.n)+" chose the "+(r.t?TI[r.t].name:"")+": "+m(r.s||0)+" a year for "+plural(r.y||1,"year")+".</span>",match:'<span class="bad">The '+(r.t?TI[r.t].name:"")+" matched your offer to "+h(p.n)+".</span>",wait:h(p.n)+" is waiting for something better than "+m(r.s||0)+".","void":h(p.n)+": your offer no longer fits. "+h(r.why||"")}[r.k])+"</li>"}).join("")+"</ul></section>";
  var L=E.fas().filter(function(p){return(p.rt!==me||G.phase==="fa")&&(!U.fa||p.pos===U.fa||p.ps2===U.fa)}),y=G.phase==="season"||G.phase==="playoffs";
  L.sort(U.fs==="p"?function(a,b){return E.ask(b)-E.ask(a)}:U.fs==="a"?function(a,b){return a.age-b.age}:U.fs==="t"?function(a,b){return b.pt-a.pt}:function(a,b){return b.o-a.o});
  o+='<section class="card">'+(y?"":needs())+'<div class="hd lh"><h2>'+(y?"Unsigned players":G.phase==="fa"?"Free agents":"Coming to the market")+'</h2><span class="row">'+sel("fs",U.fs,[["o","Best rating"],["p","Highest price"],["t","Most potential"],["a","Youngest"]],"Sort by")+sel("fp",U.fa,SPOTS,"Position")+"</span></div>"+(G.phase==="resign"?'<p class="mut sm">You can talk to these players once free agency opens. Some will re-sign with their teams first.</p>':G.phase==="draft"?'<p class="mut sm">The market opens after the draft.</p>':"")+(L.length?'<ul class="rws">'+L.slice(0,U.more?300:40).map(faRow).join("")+"</ul>"+(L.length>40&&!U.more?'<button class="btn" data-a="more" style="margin-top:10px">Show all '+L.length+"</button>":""):'<p class="mut">Nobody here right now.</p>')+"</section>";
  return cols(o,capCard(me)+picksCard(me)+'<section class="card"><h2>News</h2>'+newsList(8)+"</section>")}

/* ---------- draft ---------- */
function order(n){return'<div class="tw"><table><thead><tr><th>Pick</th><th class="l">Team</th><th class="l">Player</th></tr></thead><tbody>'+G.dr.o.slice(0,n).map(function(k){var p=k.id&&P(k.id);return'<tr class="'+(k.t===G.me?"me":"")+'"><td>'+k.n+'</td><td class="l"><span class="row" style="flex-wrap:nowrap">'+logo(k.t,22)+TI[k.t].name+(k.o!==k.t?' <span class="mut sm">from '+k.o+"</span>":"")+'</span></td><td class="l">'+(p?pn(p,k.pos):k.nm?h(k.nm):'<span class="mut">–</span>')+"</td></tr>"}).join("")+"</tbody></table></div>"}
function draft(){
  var on=G.phase==="draft"&&!G.dr.over,k=on&&G.dr.o[G.dr.at],mine=k&&k.t===G.me,L=E.avail().filter(function(c){return U.dp===undefined||U.dp==="all"||c.pos===U.dp});
  var cl=G.phase==="resign"||G.phase==="fa"||G.phase==="season"||G.phase==="playoffs"||G.phase==="draft"?(G.phase==="resign"||G.phase==="fa"?G.yr+1:G.yr+1):G.yr+1;
  var o='<section class="card"><div class="hd"><h2>'+cl+" prospects</h2>"+seg("dpf",U.dp||"all",[["all","All"]].concat(SPOT.map(function(s){return[s,s]})))+'</div><p class="mut sm" style="margin-bottom:6px">OVR is how good he is today. Potential is what scouts guess he can become. Star the ones you like.</p><div class="tw"><table><thead><tr><th>Prospect</th><th>Age</th><th>OVR</th><th>Potential</th><th></th></tr></thead><tbody>'
  +L.sort(function(a,b){return(b.star||0)-(a.star||0)||a.rk-b.rk}).slice(0,60).map(function(c){var i=G.cls.indexOf(c);return'<tr class="'+(c.star?"me":"")+'"><td class="pl"><button class="pn" data-a="prospect" data-v="'+i+'">'+c.rk+". "+h(c.n)+"<small>"+c.pos+(c.sch?" · "+h(c.sch):"")+"</small></button></td><td>"+Math.floor(c.age)+"</td><td>"+ov(c.o)+"</td><td>"+c.lo+"–"+c.hi+'</td><td><button class="btn xs" data-a="star" data-v="'+i+'" aria-label="'+(c.star?"Unstar ":"Star ")+h(c.n)+'" aria-pressed="'+!!c.star+'">'+(c.star?"★":"☆")+"</button>"+(mine?' <button class="btn xs go" data-a="take" data-v="'+i+'">Draft</button>':"")+"</td></tr>"}).join("")+"</tbody></table></div></section>";
  if(G.phase==="draft"&&!G.dr.at)o='<section class="card"><h2>The lottery</h2><p>The '+TI[G.dr.o[0].t].name+" have the first pick. All 16 places are drawn under the rules that began in 2027, and the three worst teams no longer have the best odds.</p></section>"+o;
  var s=G.dr&&G.phase==="draft"?'<section class="card"><h2>Draft order</h2>'+order(60)+"</section>":picksCard(G.me)+'<section class="card"><h2>'+"What you will need"+"</h2>"+needs()+"</section>";
  return cols(o,s)}

/* ---------- league ---------- */
function league(){
  var o=seg("lg",U.lg,[["table","Standings"],["stats","Stats"],["pay","Payrolls"]])+'<div style="height:14px"></div>';
  if(U.lg==="table")o+='<div class="two">'+["E","W"].map(function(c){return'<section class="card"><h2>'+(c==="E"?"East":"West")+"</h2>"+mini(c)+"</section>"}).join("")+'</div><p class="mut sm" style="margin-top:10px">The top six go straight to the playoffs. Seventh to tenth meet in the play-in.</p>';
  else if(U.lg==="stats"){var K=[[2,"Points"],[3,"Rebounds"],[4,"Assists"],[5,"Steals"],[6,"Blocks"],[10,"Threes"],[1,"Minutes"]],mx=0,A=[];for(var i in G.P)if(G.P[i].t&&G.P[i].st){A.push(G.P[i]);mx=Math.max(mx,G.P[i].st[0])}
    var F=A.filter(function(p){return p.st[0]>=mx*.6}).sort(function(a,b){return b.st[U.stat]/b.st[0]-a.st[U.stat]/a.st[0]}).slice(0,25);
    o+='<section class="card"><div class="hd"><h2>League leaders</h2>'+seg("stat",U.stat,K)+"</div>"+(F.length?'<div class="tw"><table><thead><tr><th>Player</th><th>G</th><th>MIN</th><th>PTS</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th><th>FG%</th><th>3P%</th></tr></thead><tbody>'+F.map(function(p,i){var s=p.st;return'<tr class="'+(p.t===G.me?"me":"")+'"><td class="pl">'+pn(p,(i+1)+". "+TI[p.t].name)+"</td><td>"+s[0]+"</td>"+[1,2,3,4,5,6].map(function(k){return"<td>"+(k===U.stat?"<b>"+per(s,k)+"</b>":per(s,k))+"</td>"}).join("")+"<td>"+pct(s[8],s[9])+"</td><td>"+pct(s[10],s[11])+"</td></tr>"}).join("")+"</tbody></table></div>":'<p class="mut">Numbers show up once games are played.</p>')+"</section>"}
  else{var M=E.money(),R=E.AB.slice().sort(function(a,b){return E.payroll(b)-E.payroll(a)});o+='<section class="card"><h2>Payrolls</h2><div class="tw"><table><thead><tr><th>Team</th><th>Payroll</th><th>Tax room</th><th class="hm">Cap space</th><th>Players</th><th>Strength</th></tr></thead><tbody>'+R.map(function(t,i){var p=E.payroll(t);return'<tr class="'+(t===G.me?"me":"")+'"><td><span class="row" style="flex-wrap:nowrap">'+logo(t,22)+'<button class="pn" data-a="team" data-t="'+t+'">'+TI[t].name+"</button></span></td><td>"+m(p)+'</td><td class="'+(p>M.tax?"bad":"")+'">'+m(M.tax-p)+'</td><td class="hm">'+m(E.space(t))+"</td><td>"+E.count(t)+"</td><td>"+Math.round(E.pw(t))+" wins</td></tr>"}).join("")+"</tbody></table></div></section>"}
  return o}

function history(){return G.hist.length?'<div class="stack">'+G.hist.map(function(x){return'<section class="card"><div class="hd"><h2>'+E.yl(x.y)+'</h2><span class="row">'+logo(x.champ,26)+"<b>"+TI[x.champ].name+'</b> beat the '+TI[x.runner].name+"</span></div><p>You went <b>"+x.rec+"</b> with the "+TI[x.me].name+". "+RES[x.res]+'. <span class="'+(x.met?"good":"bad")+'">'+(x.met?"Owner's goal met.":"Owner's goal missed.")+'</span></p><p class="mut sm" style="margin-top:6px">'+[["mvp","MVP"],["dpoy","Best defender"],["roy","Best rookie"],["fmvp","Finals MVP"]].filter(function(k){return x[k[0]]}).map(function(k){return k[1]+": "+h(x[k[0]][0])+" ("+x[k[0]][1]+")"}).join(" · ")+"</p></section>"}).join("")+"</div>":'<section class="card"><p class="mut">Finished seasons are kept here.</p></section>'}

/* ---------- pop-ups ---------- */
function statRow(y,t,s){return"<tr><td>"+y+"</td><td>"+(t||"–")+"</td><td>"+s[0]+"</td>"+[1,2,3,4,5,6].map(function(k){return"<td>"+per(s,k)+"</td>"}).join("")+"<td>"+pct(s[8],s[9])+"</td><td>"+pct(s[10],s[11])+"</td></tr>"}
function player(i){
  var p=P(i);if(!p)return;U.p=i;var mine=p.t===G.me,o=head(h(p.n),(p.t?full(p.t):p.gone?"Retired":"Free agent"+(p.rt?", last with the "+TI[p.rt].name:""))+" · "+pos(p)+" · "+age(p)+" years old");
  o+='<div class="row" style="align-items:flex-start;gap:16px"><div style="display:grid;justify-items:center;gap:4px">'+ov(p.o,true)+'<span class="mut sm">'+(p.pt>p.o?"can reach "+p.pt:"at his peak")+(p.ch?"<br>"+(p.ch>0?"+":"−")+Math.abs(p.ch)+" last summer":"")+'</span></div><div class="sk grow">'+p.sk.map(function(s,k){return"<span>"+SKN[k]+'</span><i style="--w:'+s+'%"></i><b class="num">'+s+"</b>"}).join("")+"</div></div>";
  if(p.inj)o+='<p class="bad">Out about '+plural(p.inj,"more game")+(p.iw?" with a "+p.iw+" injury":"")+".</p>";
  if(p.c.length){var n=E.tw(p)?1:p.c.length;o+='<div class="tw" style="margin:0;padding:0"><table><thead><tr>'+yrs(n).map(function(y){return'<th class="l">'+y+"</th>"}).join("")+'</tr></thead><tbody><tr>'+p.c.map(function(c){return'<td class="l">'+cell(c)+"</td>"}).join("")+"</tr></tbody></table></div>"}
  if(!p.t&&!p.gone)o+=signBox(p);
  if(mine){var B="";
    if(E.pending().indexOf(p)>=0)B+='<button class="btn" data-a="opt" data-i="'+i+'" data-v="0">Let him go</button><button class="btn go" data-a="opt" data-i="'+i+'" data-v="1">Keep him for '+m(p.c[0][0])+"</button>";
    else{if(E.tw(p))B+='<button class="btn" data-a="promote" data-i="'+i+'">Give him a full contract</button>';else if(!closed())B+='<button class="btn" data-a="shop" data-i="'+i+'">Offer in a trade</button>';if(G.phase!=="playoffs")B+='<button class="btn no" data-a="waive" data-i="'+i+'">Waive</button>'}
    if(B)o+='<div class="row">'+B+"</div>"}
  else if(p.t&&!closed()&&!E.tw(p))o+='<div class="row"><button class="btn go" data-a="tfor" data-i="'+i+'">Trade for him</button></div>';
  if(p.st||p.ps||p.car.length)o+='<div class="tw" style="margin:0;padding:0"><table><thead><tr><th>Season</th><th>Team</th><th>G</th><th>MIN</th><th>PTS</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th><th>FG%</th><th>3P%</th></tr></thead><tbody>'+(p.st?statRow(E.yl(G.yr),p.t,p.st):"")+(p.ps?statRow("Playoffs",p.t,p.ps):"")+p.car.map(function(c){return(c[3]?statRow(E.yl(c[0]),c[1],c[3]):"")+(c[4]?statRow("Playoffs",c[1],c[4]):"")}).join("")+"</tbody></table></div>";
  if(p.aw&&p.aw.length)o+='<p><b>Honors:</b> '+p.aw.map(function(a){return a[1]+" ("+E.yl(a[0])+")"}).join(", ")+"</p>";
  open(o);if(U.off&&U.off.i===i)offUp()}
function signBox(p){
  var y=G.phase==="season"||G.phase==="playoffs",a=E.ask(p),mn=E.minHit(p),mx=E.maxSal(p),own=p.rt===G.me,o="";
  if(G.phase==="draft")return'<p class="mut">You can sign players again after the draft.</p>';
  if(G.phase==="resign"&&!own)return'<p class="mut">You can talk to him once free agency opens. He is likely to ask for about '+m(a)+" a year.</p>";
  var b=G.bids.filter(function(x){return x.i===p.i})[0];
  U.off={i:p.i,s:b?b.s:a,y:b?b.y:(y?1:E.wantYears(p)),o:b?!!b.o:false};
  o+='<div class="of"><p>He asks for about <b>'+m(a)+"</b> a year for "+plural(E.wantYears(p),"year")+'. His limit is '+m(mx)+'.</p><label>First-year salary: <b id="of-s"></b><input type="range" id="of-r" min="0" max="200" value="0"></label><div class="row"><label>Years <select id="of-y">'+[1,2,3,4,5].filter(function(n){return n<5||own}).map(function(n){return"<option"+(n===U.off.y?" selected":"")+">"+n+"</option>"}).join("")+'</select></label><label class="row" style="min-height:40px"><input type="checkbox" id="of-o"'+(U.off.o?" checked":"")+'> Last year is his option</label></div><p id="of-t" class="sm"></p><p id="of-l"></p><div class="row"><button class="btn go" data-a="sign" id="of-b"></button>'+(b?'<button class="btn" data-a="unbid" data-i="'+p.i+'">Take the offer back</button>':"")+(E.canTW(p)&&!own?'<button class="btn" data-a="tw" data-i="'+p.i+'">Two-way deal</button>':"")+(own?'<button class="btn no" data-a="renounce" data-i="'+p.i+'">Give up his rights</button>':"")+"</div></div>";
  return o}
function s2r(p,s){var a=E.minHit(p),b=E.maxSal(p);return Math.round(200*Math.sqrt(Math.max(0,s-a)/Math.max(.01,b-a)))}
function r2s(p,r){var a=E.minHit(p),b=E.maxSal(p);if(r>=200)return b;if(r<=0)return a;return Math.max(a,Math.min(b,Math.round((a+(b-a)*(r/200)*(r/200))*20)/20))}
function offUp(first){
  var x=U.off,p=P(x.i),r=document.getElementById("of-r");if(!r)return;if(first!==false)r.value=s2r(p,x.s);
  var c=E.canSign(G.me,p,x.s,x.y),k=E.like(p,G.me,x.s,x.y,x.o),tot=E.build(x.s,x.y,c.raise||.05).reduce(function(s,z){return s+z[0]},0),now=G.phase==="season"||G.phase==="playoffs"||G.phase==="resign"||G.fd>E.FADAYS;
  document.getElementById("of-s").textContent=m(x.s);
  document.getElementById("of-t").innerHTML=c.ok?'<span class="mut">'+m(tot)+" in total. "+h(c.txt)+".</span>":'<span class="bad">'+h(c.why)+"</span>";
  document.getElementById("of-l").innerHTML=k>=1?'<span class="good">'+(now?"He would sign this.":"He likes this. Another team can still beat it.")+"</span>":k>.94?'<span class="warn">Close, but he wants a little more.</span>':'<span class="bad">Too low for him.</span>';
  var b=document.getElementById("of-b");b.disabled=!c.ok;b.textContent=now?"Sign him":"Make the offer"}
function boxScore(d){var b=G.box[d]||d;if(!b||!b.bh)return;var tb=function(t,L){return'<div><h3 class="row">'+logo(t,24)+TI[t].name+'</h3><div class="tw" style="margin:0;padding:0"><table><thead><tr><th>Player</th><th>MIN</th><th>PTS</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th><th>TO</th><th>FG</th><th>3P</th><th>FT</th></tr></thead><tbody>'+L.map(function(l){var p=P(l[0]);return"<tr><td>"+h(p?p.n:"")+"</td><td>"+l[1]+"</td><td><b>"+l[2]+"</b></td>"+[3,4,5,6,7].map(function(k){return"<td>"+l[k]+"</td>"}).join("")+"<td>"+l[8]+"–"+l[9]+"</td><td>"+l[10]+"–"+l[11]+"</td><td>"+l[12]+"</td></tr>"}).join("")+"</tbody></table></div></div>"};
  open(head("Box score")+scoreline(b)+tb(b.h,b.bh)+tb(b.a,b.ba))}
function prospect(i){var c=G.cls[i];if(!c)return;var k=G.phase==="draft"&&!G.dr.over&&G.dr.o[G.dr.at].t===G.me&&!c.tk;
  open(head(h(c.n),c.pos+(c.sch?" · "+h(c.sch):"")+" · "+Math.floor(c.age)+" years old · No. "+c.rk+" on the board")+'<div class="row" style="align-items:flex-start;gap:16px"><div style="display:grid;justify-items:center;gap:4px">'+ov(c.o,true)+'<span class="mut sm">could reach<br>'+c.lo+" to "+c.hi+'</span></div><div class="sk grow">'+c.sk.map(function(s,k){return"<span>"+SKN[k]+'</span><i style="--w:'+s+'%"></i><b class="num">'+s+"</b>"}).join("")+"</div></div>"+(k?'<div class="row"><button class="btn go" data-a="take" data-v="'+i+'">Draft him</button></div>':""))}
function confirmBox(t,txt,a,v,yes){open(head(t)+"<p>"+txt+'</p><div class="row"><button class="btn" data-a="close">Cancel</button><button class="btn go" data-a="'+a+'" '+v+">"+yes+"</button></div>")}

/* ---------- clicks ---------- */
function drop(l,x){var i=l.indexOf(x);if(i>=0)l.splice(i,1);else l.push(x)}
function clearT(){U.tr={b:U.tr.b,a:[],p:[],ka:[],kb:[]}}
function go(t){U.tab=t;U.sel=null;window.scrollTo(0,0)}
var A={
  close:close,
  choose:function(d){U.pickTeam=d.t},
  begin:function(d){G=E.start(U.pickTeam);U.tr.b=null;if(d.v==="summer"){E.fillMine();E.finish();E.toDraft();go("draft")}else go("season")},
  flip:function(d){var L=E.AB.slice().sort(function(a,b){return full(a)<full(b)?-1:1});U.view=L[(L.indexOf(V())+ +d.v+30)%30];if(U.tab!=="contracts")U.tab="roster"},back:function(){U.view=null},
  look:function(){open(head("Look at a team","Payroll, and the wins their roster should get")+["E","W"].map(function(c){return"<div><h3>"+(c==="E"?"East":"West")+'</h3><div class="tps">'+E.AB.filter(function(a){return TI[a].conf===c}).map(function(a){return'<button data-a="team" data-t="'+a+'"'+(a===V()?' aria-current="true"':"")+">"+logo(a,32)+"<span>"+TI[a].name+'<br><span class="mut sm num" style="font-weight:400">'+m(E.payroll(a))+", "+Math.round(E.pw(a))+" wins</span></span></button>"}).join("")+"</div></div>"}).join(""));return 1},
  moretabs:function(){var N=near();open(head("More")+'<div class="tps">'+TABS.filter(function(t){return N.indexOf(t[0])<0&&(t[0]!=="season"||!summer())}).map(function(t){return'<button data-a="tab" data-v="'+t[0]+'"'+(U.tab===t[0]?' aria-current="true"':"")+'><svg class="mi" viewBox="0 0 24 24" aria-hidden="true"><path d="'+t[2]+'"/></svg>'+t[1]+"</button>"}).join("")+"</div>");return 1},
  allnews:function(){U.nw=1},
  tab:function(d){close();go(d.v)},lg:function(d){go("league");U.lg=d.v},dpf:function(d){U.dp=d.v},stat:function(d){U.stat=+d.v},more:function(){U.more=1},
  team:function(d){close();go(U.tab==="contracts"?"contracts":"roster");U.view=d.t},
  player:function(d){player(+d.i);return 1},prospect:function(d){prospect(+d.v);return 1},box:function(d){boxScore(+d.v);return 1},
  series:function(d){var s=G.po.s[+d.v];if(!s)return 1;open(head(TI[s.a].name+" and "+TI[s.b].name,s.w+"–"+s.l)+(s.g.length?"<table><thead><tr><th>Game</th><th>"+TI[s.a].name+"</th><th>"+TI[s.b].name+"</th></tr></thead><tbody>"+s.g.map(function(g,i){return"<tr><td>Game "+(i+1)+(g[2]?"":", at "+s.b)+"</td><td>"+(g[0]>g[1]?"<b>"+g[0]+"</b>":g[0])+"</td><td>"+(g[1]>g[0]?"<b>"+g[1]+"</b>":g[1])+"</td></tr>"}).join("")+"</tbody></table>":'<p class="mut">Not started yet.</p>'));if(s.box){dlg.querySelector(".dl").insertAdjacentHTML("beforeend",'<button class="btn" data-a="sbox" data-v="'+d.v+'">Box score of the last game</button>')}return 1},
  sbox:function(d){boxScore(G.po.s[+d.v].box);return 1},
  sim:function(d){
    var off=G.off.length,inj=E.roster(G.me).filter(function(p){return p.inj>=10}).length,n=0;
    if(d.v==="1"){while(G.phase==="season"&&!E.day()&&n++<30);}
    else{var end=d.v==="dead"?E.DEAD:d.v==="end"?999:G.day+7;while(G.phase==="season"&&G.day<end&&!E.ready())E.day()}
    if(G.phase!=="season")toast("The regular season is over: "+E.rec(G.me)+".");
    else if(G.off.length>off)toast("A team called about a trade. See the Trades tab.");
    else if(E.roster(G.me).filter(function(p){return p.inj>=10}).length>inj)toast("One of your players is out for a while. Check the news.",true);U.tab="season"},
  fill:function(){var g=E.fillMine();toast(g.length?"Signed "+g.map(function(p){return p.n}).join(", ")+".":E.ready()||"Your roster is ready.",!!E.ready())},
  po:function(d){var r=G.po.r,n=0;do{E.poStep()}while(!G.po.champ&&n++<60&&(d.v==="all"||d.v==="round"&&G.po.r===r));go("season")},
  todraft:function(){E.toDraft();clearT();go("draft")},
  dp:function(d){if(d.v==="me"){E.draftOne(E.avail().slice().sort(function(a,b){return(b.star-a.star)||(b.lo+b.hi+b.o*.6)-(a.lo+a.hi+a.o*.6)})[0]);toast(G.dr.o[G.dr.at-1].nm+" is yours.")}else if(d.v==="1")E.draftOne();else while(!G.dr.over&&(d.v==="all"||G.dr.o[G.dr.at].t!==G.me)){if(d.v==="all"&&G.dr.o[G.dr.at].t===G.me)break;E.draftOne()}if(U.tab!=="draft")go("draft")},
  take:function(d){var c=G.cls[+d.v];if(!c||c.tk)return;E.draftOne(c);close();toast(c.n+" is yours.")},
  star:function(d){var c=G.cls[+d.v];c.star=c.star?0:1},
  tosummer:function(){E.toSummer();G.re={};G.let={};clearT();go("resign")},
  tofa:function(d){var r=E.pending();if(r.length&&d.v!=="y"){confirmBox("Options left open","You have "+plural(r.length,"option")+" to decide. If you go on, the good deals are kept and the rest are let go.","tofa",'data-v="y"',"Open free agency");return 1}close();E.toFA();go("fa")},
  fa:function(d){do{E.faDay()}while(d.v==="all"&&G.fd<=E.FADAYS&&!G.sheets.length);go("fa")},
  toseason:function(){clearT();E.toSeason();go("season");toast("Welcome to "+E.yl(G.yr)+".")},
  sheet:function(d){var w=E.sheet(+d.i,d.v==="1");if(w)toast(w,true)},
  opt:function(d){var p=P(+d.i);E.option(p,d.v==="1");close();toast(d.v==="1"?p.n+" stays.":p.n+" is a free agent.")},
  slot:function(d){var i=+d.i;if(!U.sel){U.sel=i;return}if(U.sel===i){U.sel=null;player(i);return}var o=E.order(G.me,true).map(function(p){return p.i}),a=o.indexOf(U.sel),b=o.indexOf(i);o[a]=i;o[b]=U.sel;G.T[G.me].ord=o;E.dirty();U.sel=null},
  auto:function(){G.T[G.me].ord=null;E.dirty();U.sel=null},
  sign:function(){var x=U.off,r;if(!x)return;var p=P(x.i),rf=p.rfa;
    if(G.phase==="resign"){r=E.talk(p,x.s,x.y,x.o)}
    else if(G.phase==="fa"&&G.fd<=E.FADAYS){r=E.bid(p,x.s,x.y,x.o);if(r.yes){close();toast(p.n+" has your offer. He answers when the day ends.");return}}
    else{var c=E.canSign(G.me,p,x.s,x.y);r=!c.ok?{no:c.why}:E.like(p,G.me,x.s,x.y,x.o)<1?{no:"He says no. He wants about "+m(E.ask(p))+" a year."}:{yes:1};if(r.yes){E.sign(G.me,p,x.s,x.y,c.how,c.raise,x.o?"P":"");E.news(p.n+" signs with the "+TI[G.me].name+".",G.me)}}
    if(r.yes){if(G.phase==="resign")(G.re=G.re||{})[p.i]=rf?1:0;close();toast(p.n+" signs.")}else{toast(r.no,true);if(G.phase==="resign"){var k=x;player(p.i);U.off=k;offUp();}}},
  unbid:function(d){E.unbid(+d.i);close()},
  tw:function(d){var w=E.signTW(G.me,P(+d.i));if(w)toast(w,true);else{close();toast(P(+d.i).n+" signs a two-way deal.")}},
  promote:function(d){var w=E.promote(P(+d.i));if(w)toast(w,true);else{close();toast(P(+d.i).n+" gets a full contract.")}},
  renounce:function(d){if(G.phase==="resign")(G.let=G.let||{})[+d.i]=P(+d.i).rfa?1:0;E.renounce(P(+d.i));E.dirty();close();toast("You gave up the rights to "+P(+d.i).n+".")},
  unlet:function(d){var p=P(+d.i);if(G.phase!=="resign"||p.t||p.rt)return;p.rt=G.me;p.rfa=!!G.let[p.i];delete G.let[p.i];E.dirty()},
  unsign:function(d){var p=P(+d.i);if(G.phase!=="resign"||p.t!==G.me||!G.re||!(p.i in G.re))return;p.t=null;p.c=[];p.rt=G.me;p.rfa=!!G.re[p.i];p.nt=0;p.talk=0;delete G.re[p.i];E.dirty();toast(p.n+" has no deal again.")},
  waive:function(d){var p=P(+d.i),x=p.c.reduce(function(s,c){return s+(c[1]==="T"||c[1]==="N"?0:c[0])},0);if(d.v!=="y"){confirmBox("Waive "+h(p.n)+"?",x?"You still pay the "+m(x)+" left on his contract, and it stays on your books.":"Nothing on his contract is guaranteed.","waive",'data-v="y" data-i="'+p.i+'"',"Waive him");return 1}E.waive(p);close();toast(p.n+" is waived.")},
  offno:function(d){G.off.splice(+d.v,1)},offyes:function(d){var w=E.takeOffer(G.off[+d.v]);if(w)toast(w,true);else{clearT();toast("Trade made.")}},
  offsee:function(d){var f=G.off[+d.v],x=E.offer(f);if(!x)return;U.tr={b:f.b,a:f.a.slice(),p:f.p.slice(),ka:[],kb:x.kb.map(function(k){return G.pk.indexOf(k)})}},
  tfor:function(d){var p=P(+d.i);U.tr={b:p.t,a:[],p:[p.i],ka:[],kb:[]};close();go("trade")},
  shop:function(d){clearT();U.tr.a=[+d.i];close();go("trade")},twith:function(d){U.tr={b:d.t,a:[],p:[],ka:[],kb:[]};go("trade")},
  tclear:clearT,
  tgo:function(){var d=deal();if(E.legal(G.me,U.tr.b,d.pa,d.pb,d.ka,d.kb)||!E.answer(U.tr.b,d.pa,d.pb,d.ka,d.kb).ok)return;E.swap(G.me,U.tr.b,d.pa,d.pb,d.ka,d.kb);clearT();toast("Trade made.")},
  task:function(){var d=deal(),r=E.price(U.tr.b,d.pa,d.pb,d.ka,d.kb);if(!r)return toast("The "+TI[U.tr.b].name+" see nothing on your side that works.",true);r.p.forEach(function(p){U.tr.a.push(p.i)});r.k.forEach(function(k){U.tr.ka.push(G.pk.indexOf(k))});toast("They would do it for this. It is not final until you make the trade.")},
  "export":function(){var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(G)],{type:"application/json"}));a.download="nba-gm-"+G.me.toLowerCase()+"-"+G.yr+".json";a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},5000);return 1},
  "import":function(){document.getElementById("file").click();return 1},
  "new":function(d){if(d.v!=="y"){confirmBox("Start over?","Your game with the "+TI[G.me].name+" will be gone from this browser.","new",'data-v="y"',"Start over");return 1}close();G=null;E.load(null);try{localStorage.removeItem(KEY)}catch(e){}U.pickTeam=null;window.scrollTo(0,0)}
};
document.addEventListener("click",function(e){
  if(e.target===dlg)return close();
  var b=e.target.closest("[data-a]");if(!b||b.disabled)return;var f=A[b.dataset.a];if(!f)return;
  var keep={};app.querySelectorAll("[data-keep]").forEach(function(x){keep[x.dataset.keep]=x.scrollTop});
  if(f(b.dataset)===1)return;if(G)save();draw();
  app.querySelectorAll("[data-keep]").forEach(function(x){x.scrollTop=keep[x.dataset.keep]||0});
});
document.addEventListener("change",function(e){
  var t=e.target,c=t.dataset.c;
  if(t.id==="of-y"){U.off.y=+t.value;return offUp(false)}if(t.id==="of-o"){U.off.o=t.checked;return offUp(false)}
  if(t.id==="file"&&t.files[0]){var r=new FileReader();r.onload=function(){try{var g=JSON.parse(r.result);if(!g||g.v!==1||!g.P||!g.T||!TI[g.me])throw 0;G=E.load(g);save();go("season");draw();toast("Save loaded.")}catch(x){toast("That file is not a save from this game.",true)}};r.readAsText(t.files[0]);return}
  if(!c)return;var keep={};app.querySelectorAll("[data-keep]").forEach(function(x){keep[x.dataset.keep]=x.scrollTop});
  if(c==="tteam")U.tr={b:t.value,a:U.tr.a,p:[],ka:U.tr.ka,kb:[]};else if(c==="rs")U.rs=t.value;else if(c==="rp")U.rp=t.value;else if(c==="fs")U.fs=t.value;else if(c==="fp")U.fa=t.value;else if(c==="tp"||c==="tk")drop(U.tr[t.dataset.s],+t.value);
  draw();app.querySelectorAll("[data-keep]").forEach(function(x){x.scrollTop=c==="tteam"&&x.dataset.keep==="b"?0:keep[x.dataset.keep]||0});
  var f=c==="tp"||c==="tk"?app.querySelector('[data-c="'+c+'"][data-s="'+t.dataset.s+'"][value="'+t.value+'"]'):app.querySelector('[data-c="'+c+'"]');if(f)f.focus({preventScroll:true});
});
document.addEventListener("input",function(e){if(e.target.id==="of-r"){U.off.s=r2s(P(U.off.i),+e.target.value);offUp(false)}});
dlg.addEventListener("close",function(){if(!dlg.open){U.p=null;U.off=null}}); // it may already be open again for someone else

try{var sv=JSON.parse(localStorage.getItem(KEY));if(sv&&sv.v===1)G=E.load(sv)}catch(e){}
/* the page opens on the teams (cover.js); this is how it opens the game. A team only matters when no game is saved. */
window.NBAUI={tone:tone,show:function(on,t){app.hidden=!on;document.body.classList.toggle("gm",on);if(!on){close();toastEl.className="";return}if(!G&&t)U.pickTeam=t;draw()},
  line:function(){if(!G)return"";return"Continue with "+G.me+": "+(G.phase==="season"?E.yl(G.yr)+", "+E.rec(G.me):G.phase==="playoffs"?E.yl(G.yr)+" playoffs":G.phase==="draft"?(G.yr+1)+" draft":"summer "+G.yr)},
  get:function(){return G}};
})();
