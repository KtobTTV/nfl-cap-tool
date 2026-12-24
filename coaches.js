/* Head coaches for every sport: archetypes, levels and a skill tree. One file, used by each game's rules (it runs in Node too)
   and by its page.

   A game calls Coaches.make(cfg) once and gets back an object with
     eff(team,key)   what a coach's skills are worth beyond the league's average coach, so the league as a whole never gets better
     own(team,key)   the same before the average is taken off
     turn()          called once a season when the champion is known: experience is banked, computer teams spend points and change coaches
     panel()         the Coach tab, badge() the number of points waiting
   Everything it remembers sits in the save under hc: {b: last season banked, t: {team: coach}, nw: [teams that just hired]}.
   A coach is {n: made-up name, or none for the real one, a, a2: archetypes, x: experience, sk: {skill: ranks}, s: seasons together
   (up to 3), b: bad seasons in a row, lr: how fast he learns}. A save from before there were coaches gets them the first time they are
   asked for. They are drawn by hash and never touch the game's own dice, so a saved season plays on the way it would have.
   Real coaches all start level. Their archetypes are dealt at random and say nothing about the real person. */
(function(root){
"use strict";
var NAMES=root.COACH_NAMES||(typeof require!=="undefined"?require("./coach_names.js"):null)||{};

/* ---------- The trees ----------
   Three branches of four skills. RANKS: how many times each can be bought, COST: points each time, NEED: ranks wanted in the skill above. */
var RANKS=[3,3,2,1],COST=[1,1,2,4],NEED=[0,2,2,2],CAPLV=8,SECOND=10,MAXLV=25,OWN=1.25,START=3;
/* What a number means. u is the sport's unit: points, goals or runs. pct: shown as a percentage */
var KEY={off:"+% {u} a game on offense",def:"+% {u} a game on defense",home:"+% {u} at home",big:"+% {u} in {po} games",
  young:"+% rating a year for players {y} and younger",vet:"+% rating a year for players {o} and older",grow:"Players improve % faster",
  health:"% fewer injuries",draw:"{draw}",keep:"{keep}",learn:"% more coaching experience",hours:"+% recruiting hours{per}"},
  PCT={grow:1,health:1,draw:1,keep:1,learn:1};
var PRO={draw:"Free agents count your offers % higher",keep:"Your own players count your offers % higher"};
/* br: [branch, [skill, {what one rank does}] x4]. ar: [id, name, branch he is best at, {what he always brings}, one line] */
var SPORTS={
nba:{u:"points",po:"playoff",y:24,o:31,tx:PRO,tog:.2,br:[
  ["Tactics",["Ball movement",{off:.3}],["Help defense",{def:.3}],["Loud building",{home:.4}],["Playoff adjustments",{big:1.2}]],
  ["Teaching",["Skill work",{young:.2}],["Film room",{learn:.1}],["Rest plan",{health:.08}],["Development program",{young:.4,vet:.2}]],
  ["Locker room",["Players trust him",{keep:.015}],["Free agent pitch",{draw:.015}],["Veteran minutes",{vet:.2}],["Winning culture",{home:.5,keep:.02,draw:.02}]]],
  ar:[["arch","Offensive architect",0,{off:.5},"Every possession has a plan"],["wall","Defensive anchor",0,{def:.5},"Stops first, then the rest"],["dev","Player developer",1,{young:.35},"Young players get better under him"],["sci","Load manager",1,{health:.12},"Keeps the rotation on the floor"],["star","Stars\u2019 coach",2,{draw:.025},"Big names want to play for him"],["cult","Culture builder",2,{keep:.02,home:.3},"His players don\u2019t want to leave"]]},
nhl:{u:"goals",po:"playoff",y:23,o:30,tx:PRO,tog:.02,br:[
  ["Tactics",["Quick breakouts",{off:.035}],["Neutral-zone trap",{def:.035}],["Last change",{home:.05}],["Playoff hockey",{big:.15}]],
  ["Teaching",["Prospect sessions",{young:.15}],["Video room",{learn:.1}],["Conditioning",{health:.08}],["Pro habits",{young:.3,vet:.15}]],
  ["Locker room",["Players trust him",{keep:.015}],["Free agent pitch",{draw:.015}],["Veteran ice time",{vet:.15}],["Winning culture",{home:.06,keep:.02,draw:.02}]]],
  ar:[["arch","Attack coach",0,{off:.06},"Pushes the pace all night"],["wall","Trap master",0,{def:.06},"Nothing comes easy through the middle"],["dev","Prospect teacher",1,{young:.25},"Young players get better under him"],["sci","Fitness coach",1,{health:.12},"Keeps the lineup on the ice"],["star","Player favorite",2,{draw:.025},"Free agents want to play for him"],["cult","Room leader",2,{keep:.02,home:.04},"His players don\u2019t want to leave"]]},
mlb:{u:"runs",po:"postseason",y:26,o:31,tx:PRO,tog:.02,role:"manager",br:[
  ["Tactics",["Lineup building",{off:.03}],["Pitching plans",{def:.03}],["Home park edge",{home:.05}],["October bullpen",{big:.15}]],
  ["Teaching",["Farm visits",{young:.25}],["Data room",{learn:.1}],["Workload plan",{health:.08}],["Hitting and pitching lab",{young:.5,vet:.25}]],
  ["Clubhouse",["Players trust him",{keep:.015}],["Free agent pitch",{draw:.015}],["Veteran rest days",{vet:.25}],["Winning culture",{home:.06,keep:.02,draw:.02}]]],
  ar:[["arch","Lineup tinkerer",0,{off:.055},"Finds a run a week in the batting order"],["wall","Pitching guru",0,{def:.055},"Arms get more out of the same stuff"],["dev","Farm teacher",1,{young:.45},"Young players get better under him"],["sci","Workload manager",1,{health:.12},"Keeps arms fresh and players off the injured list"],["star","Player favorite",2,{draw:.025},"Free agents want to play for him"],["cult","Clubhouse leader",2,{keep:.02,home:.04},"His players don\u2019t want to leave"]]},
cfb:{u:"points",po:"playoff",tx:{draw:"% more pull with recruits and transfers",keep:"% fewer players look to leave",per:" a week"},tog:.3,br:[
  ["Tactics",["Play calling",{off:.5}],["Disguised coverages",{def:.5}],["Home crowd",{home:.8}],["Big-game plan",{big:2}]],
  ["Teaching",["Position drills",{grow:.04}],["Film room",{learn:.1}],["Strength program",{health:.08}],["Pro pipeline",{grow:.08,draw:.04}]],
  ["Recruiting",["Living room visits",{draw:.05}],["Roster loyalty",{keep:.06}],["Long weeks",{hours:4}],["National brand",{draw:.08,keep:.08}]]],
  ar:[["arch","Play caller",0,{off:.9},"The offense always has an answer"],["wall","Defensive mastermind",0,{def:.9},"Makes quarterbacks see ghosts"],["dev","Teacher",1,{grow:.07},"Players leave better than they came"],["sci","Strength builder",1,{health:.12},"His teams are healthy in November"],["star","Closer",2,{draw:.08},"Wins the last visit"],["cult","Program builder",2,{keep:.09},"Players stay all four years"]]},
cbb:{u:"points",po:"NCAA tournament",tx:{draw:"% more pull with recruits and transfers",keep:"% more pull with your own players when they decide",per:""},tog:.25,br:[
  ["Tactics",["Motion offense",{off:.4}],["Pressure defense",{def:.4}],["Student section",{home:.7}],["March plan",{big:1.6}]],
  ["Teaching",["Skill work",{grow:.06}],["Film room",{learn:.1}],["Strength program",{health:.08}],["Pro pipeline",{grow:.12,draw:.04}]],
  ["Recruiting",["Living room visits",{draw:.05}],["Roster loyalty",{keep:.06}],["Long weeks",{hours:1}],["National brand",{draw:.08,keep:.08}]]],
  ar:[["arch","Offensive mind",0,{off:.75},"Good shots all game long"],["wall","Defensive mind",0,{def:.75},"Every basket is hard work"],["dev","Teacher",1,{grow:.1},"Players leave better than they came"],["sci","Strength builder",1,{health:.12},"His teams are healthy in March"],["star","Closer",2,{draw:.08},"Wins the last visit"],["cult","Program builder",2,{keep:.09},"Players stay and grow old together"]]},
/* The NFL's four traits from before the tree (teach, vet, plan, fit) work as they always have, inside the NFL page */
nfl:{u:"points",po:"playoff",y:25,o:29,tx:{draw:PRO.draw,keep:"Your own players ask for % less in talks"},tog:0,br:[
  ["Tactics",["Opening script",{off:.2}],["Disguised coverages",{def:.2}],["Crowd noise",{home:.35}],["Playoff plan",{big:.9}]],
  ["Teaching",["Position drills",{young:.2}],["Film room",{learn:.1}],["Sports science",{health:.06}],["Development program",{young:.4,vet:.2}]],
  ["Locker room",["Players trust him",{keep:.01}],["Free agent pitch",{draw:.01}],["Veteran rest days",{vet:.2}],["Winning culture",{home:.4,keep:.015,draw:.015}]]],
  ar:[["call","Play caller",0,{off:.4},"The offense always has an answer"],["stop","Defensive mastermind",0,{def:.4},"Makes quarterbacks see ghosts"],["plan","Game planner",0,{},"Worth 0.6 points a game"],["teach","Teacher",1,{},"Players 25 and younger improve faster"],["fit","Conditioning first",1,{},"A fifth fewer injuries"],["vet","Veteran\u2019s coach",2,{},"Players 29 and older fade slower"]]}};

var FIRST="Adrian Alan Andre Barry Ben Brett Byron Calvin Carl Cedric Clint Curtis Dale Damon Darius Dennis Derrick Doug Earl Eli Emmett Frank Gene Glenn Grant Hank Harold Isaac Jerome Joel Keith Kendall Lamar Leon Lewis Marcus Marvin Mitch Nolan Oscar Perry Ray Reggie Roland Ross Russ Scott Sean Terrell Tony Vernon Wade Warren Wes".split(" "),
  LAST="Abbott Alston Archer Barlow Beckham Boyle Bridger Calloway Carver Chandler Coleman Cormier Dalton Darby Drayton Easley Everhart Fairley Fenton Garrity Gentry Goodwin Hadley Harmon Hollis Ingram Jarrett Kendrick Kessler Lattimore Lockhart Maddox Mercer Merrill Norwood Oakes Pagano Prescott Quarles Radford Rowland Salazar Sheffield Stratton Tamblyn Thorne Underhill Vance Vickers Waller Whitlock Winslow Yarbrough".split(" ");

function hash(){var h=2166136261,s=Array.prototype.join.call(arguments,"|");for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,0x5bd1e995);return((h^h>>>15)>>>0)/4294967296}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function clamp(x,a,b){return x<a?a:x>b?b:x}
/* experience a level costs, and all of it up to a level */
function step(l){return 30+3*l}
function xpFor(l){var s=0;for(var i=1;i<l;i++)s+=step(i);return s}
function levelOf(x){var l=1;while(l<MAXLV&&x>=step(l)){x-=step(l);l++}return l}
/* skills are saved as branch and row: "a1" to "c4" */
function sid(b,i){return "abc"[b]+(i+1)}

var ALL={};
function make(cfg){
  var sp=cfg.sport,Z=SPORTS[sp],AR={},cache=null,ver=0,seenS=null,ui={arch:false,hire:false,all:false,last:null};
  Z.ar.forEach(function(a){AR[a[0]]={id:a[0],n:a[1],b:a[2],t:a[3],d:a[4]}});
  var real={},list=(NAMES[sp]||"").split("|");
  list.forEach(function(x){var i=x.indexOf(":");real[x.slice(0,i)]=x.slice(i+1)});
  function box(){var S=cfg.S();return S.hc=S.hc||{b:0,t:{}}}
  function seed(){return cfg.seed?cfg.seed():0}
  function mine(t){return cfg.mine?cfg.mine(t):t===cfg.me()}
  function madeUp(){var k=Array.prototype.join.call(arguments,"|");return FIRST[Math.floor(hash("f",k)*FIRST.length)]+" "+LAST[Math.floor(hash("l",k)*LAST.length)]}
  /* The coach of a team. The first question about a team makes him */
  function of(t){
    if(cfg.rec)return cfg.rec(t);
    var B=box(),c=B.t[t];if(c)return c;
    c=B.t[t]={a:dealt(sp,t),x:xpFor(START),sk:{},s:3};if(!realName(t))c.n=madeUp(sp,t);
    if(!mine(t))spend(t,c);return c}
  function dealt(){return Z.ar[Math.floor(hash.apply(null,["arch"].concat([].slice.call(arguments)))*Z.ar.length)][0]}
  function realName(t){return cfg.byIndex?(list[t]||"").split(":")[1]||"":real[t]||""}
  function name(t){var c=of(t);return cfg.name?cfg.name(t):c.n||realName(t)}

  /* ---- experience and points ---- */
  function learn(c){return (c.lr||1)*(1+val(c,"learn"))}
  /* This season so far: about 70 for an average team, over 200 for a champion */
  function gain(t){return 120*cfg.wins(t)+20*Math.max(0,cfg.rounds(t))+(cfg.champ(t)?40:0)}
  function live(t){if(cfg.live)return cfg.live(t);return (cfg.rec||box().b!==cfg.year())&&cfg.on()?gain(t):0}
  function xp(t){var c=of(t);return c.x+live(t)*learn(c)}
  function level(t){return levelOf(xp(t))}
  function spent(c){var n=0;for(var k in c.sk)n+=c.sk[k]*COST[+k[1]-1];return n}
  function points(t){return Math.max(0,level(t)-spent(of(t)))}
  /* "" when he can learn it, or what stands in the way */
  function block(c,l,id){
    var b="abc".indexOf(id[0]),i=+id[1]-1,r=c.sk[id]||0;if(b<0||!(i>=0&&i<4))return "No such skill";if(r>=RANKS[i])return "Learned";
    if(i&&(c.sk[sid(b,i-1)]||0)<NEED[i])return "Needs "+NEED[i]+" in "+Z.br[b][i][0];
    if(i===3&&l<CAPLV)return "Opens at level "+CAPLV;
    if(l-spent(c)<COST[i])return "Needs "+COST[i]+" point"+(COST[i]>1?"s":"");return ""}
  function buy(id,t){t=t==null?cfg.me():t;var c=of(t),w=block(c,level(t),id);if(w)return w;c.sk[id]=(c.sk[id]||0)+1;touch();return ""}
  /* Computer coaches put most of their points where their archetype is strong */
  function spend(t,c){
    var l=levelOf(c.x);for(var n=0;n<60;n++){var o=[],w=0;
      for(var b=0;b<3;b++)for(var i=0;i<4;i++){var id=sid(b,i);if(!block(c,l,id)){var z=(AR[c.a].b===b?4:1)*(1+i);o.push([id,z]);w+=z}}
      if(!o.length)return;var u=hash("buy",sp,t,c.n||"",n,spent(c))*w,k=0;while(k<o.length-1&&(u-=o[k][1])>=0)k++;c.sk[o[k][0]]=(c.sk[o[k][0]]||0)+1}}

  /* ---- what it is worth ---- */
  function val(c,key){
    var v=0;for(var id in c.sk){var b="abc".indexOf(id[0]),e=Z.br[b][+id[1]][1][key];if(e)v+=e*c.sk[id]*(best(c,b)?OWN:1)}
    if(AR[c.a])v+=AR[c.a].t[key]||0;if(c.a2&&AR[c.a2])v+=AR[c.a2].t[key]||0;
    if(key==="off"||key==="def")v+=Z.tog*(c.s||0)/2;return v}
  function best(c,b){return AR[c.a]&&AR[c.a].b===b||c.a2&&AR[c.a2]&&AR[c.a2].b===b}
  function own(t,key){return val(of(t),key)}
  function touch(){ver++;cache=null;if(cfg.dirty)cfg.dirty()}
  function eff(t,key){
    var S=cfg.S();if(S!==seenS||!cache){cache={};seenS=S}
    var a=cache[key];if(a===undefined){if(cfg.base)a=cfg.base[key]||0;else{var T=cfg.teams();a=0;T.forEach(function(x){a+=own(x,key)});a/=T.length}cache[key]=a}
    var k=t+"|"+key,v=cache[k];return v===undefined?cache[k]=own(t,key)-a:v}
  /* Both sides of the ball together, with the home crowd and the playoffs when they apply */
  function pts(t,home,big){return eff(t,"off")+eff(t,"def")+(home?eff(t,"home"):0)+(big?eff(t,"big"):0)}

  /* ---- the end of a season ---- */
  function turn(){
    var B=box(),y=cfg.year(),T=cfg.teams();if(B.b===y)return;var G=T.map(function(t){of(t);return [gain(t),cfg.wins(t)]});
    B.nw=[];delete B.pv;B.b=y;
    T.forEach(function(t,i){var c=of(t);c.x=Math.min(xpFor(MAXLV),Math.round(c.x+G[i][0]*learn(c)));c.s=Math.min(3,(c.s||0)+1);if(mine(t))return;
      var w=G[i][1],bad=w<(cfg.bad||.36);c.b=bad?(c.b||0)+1:0;
      if(bad&&hash("out",seed(),y,t)<(c.b>1?.6:w<.27?.25:0)){B.t[t]=c=hire0(t,y,3);B.nw.push(t)}spend(t,c)});
    touch()}
  /* Three to choose from: one who has seen it all but learns slowly, a steady one, and a young one who learns fast. j 3: a computer team's */
  function hire0(t,y,j){
    var T=cfg.teams(),av=0;T.forEach(function(x){av+=levelOf(of(x).x)});av/=T.length;var u=hash("lv",seed(),y,t,j);
    var l=j===0?Math.round(av+2):j===1?Math.round(av):j===2?2:Math.max(1,Math.round(av-3+u*4)),k=Math.floor(hash("arch",seed(),y,t)*6);
    var c={n:madeUp(seed(),y,t,j),a:j<3?Z.ar[(k+[0,2,4][j]+(u<.5?0:1))%6][0]:dealt(seed(),y,t),x:xpFor(clamp(l,1,MAXLV)),sk:{},s:0};if(j===0)c.lr=.6;if(j===2)c.lr=1.5;return c}
  function market(){var B=box(),m=cfg.me();if(B.pv||cfg.hire===false||!cfg.off||!cfg.off())return null;return [0,1,2].map(function(j){return hire0(m,B.b||0,j)})}
  function hire(j){var l=market(),B=box(),m=cfg.me();if(!l||!l[j])return false;B.pv=[m,of(m)];B.t[m]=l[j];touch();return true}
  function unhire(){var B=box();if(!B.pv||B.pv[0]!==cfg.me()||!cfg.off())return false;B.t[B.pv[0]]=B.pv[1];delete B.pv;touch();return true}
  /* Your own coach's archetype is yours to choose until his first point is spent, and a second one opens at level 10 */
  function canArch(t){var c=of(t);if(cfg.arch&&!cfg.arch(t))return 0;return !spent(c)&&!c.lk?1:!c.a2&&level(t)>=SECOND?2:0}
  function setArch(a){var m=cfg.me(),c=of(m),w=canArch(m);if(!w||!AR[a])return false;if(w===1)c.a=a;else{if(a===c.a)return false;c.a2=a}if(cfg.arched)cfg.arched(m);touch();return true}

  /* ---------- The Coach tab ---------- */
  function num(k,v){return PCT[k]?Math.round(v*1000)/10+"%":String(Math.round(v*100)/100)}
  function say(k,v){return KEY[k].replace("{draw}",Z.tx.draw).replace("{keep}",Z.tx.keep).replace("{per}",Z.tx.per||"").replace("%",num(k,v)).replace("{u}",Z.u).replace("{po}",Z.po).replace("{y}",Z.y).replace("{o}",Z.o)}
  function says(e,m){return Object.keys(e).map(function(k){return say(k,e[k]*(m||1))}).map(function(s,i){return i?s.charAt(0).toLowerCase()+s.slice(1):s}).join(", ")}
  function brings(A){return Object.keys(A.t).length?says(A.t):A.d}
  function plural(n,w){return n+" "+w+(n===1?"":"s")}
  function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(ICON[k]||ICON.off)+'"/></svg>'}
  function badge(){try{return points(cfg.me())}catch(e){return 0}}
  function tag(t){var c=of(t);if(!AR[c.a])return "No archetype yet";return AR[c.a].n+(c.a2?" and "+AR[c.a2].n.toLowerCase():"")}
  /* one line for a team's page: who runs the other side */
  function line(t){return name(t)+", level "+level(t)+" "+tag(t).toLowerCase()}
  function role(){return Z.role||"coach"}
  function roles(){return Z.role?Z.role+"s":"coaches"}
  function top(t){
    var c=of(t),l=level(t),x=xp(t),a=xpFor(l),b=l<MAXLV?step(l):1,p=points(t),lr=learn(c);
    return '<section class="ct-top"><div class="ct-lv" style="--p:'+Math.round(l<MAXLV?clamp((x-a)/b,0,1)*100:100)+'%"><b>'+l+'</b><span>Level</span></div><div class="ct-who"><h2>'+esc(name(t))+'</h2><p class="ct-ar">'+esc(tag(t))+"</p><p>"
      +(l<MAXLV?Math.floor(x-a)+" of "+b+" experience to level "+(l+1):"The highest level there is")+(cfg.hire===false?"":" \u00b7 "+(c.s>2?"full bonus for seasons together":c.s?plural(c.s,"season")+" together":"first season together"))+(lr!==1?" \u00b7 learns "+Math.round(Math.abs(lr-1)*100)+"% "+(lr>1?"faster":"slower"):"")+'</p></div>'
      +'<div class="ct-pt'+(p?" on":"")+'"><b>'+p+"</b><span>point"+(p===1?"":"s")+" to spend</span></div></section>"}
  function archs(t){
    var c=of(t),w=canArch(t),l=level(t);
    if(!w)return '<section class="ct-box"><h3>'+(c.a2?"Archetypes":"Archetype")+'</h3><ul class="ct-as">'+[c.a,c.a2].filter(function(k){return AR[k]}).map(function(k){var A=AR[k];return '<li class="on">'+icon(Object.keys(A.t)[0]||"big")+"<span><b>"+A.n+"</b><small>"+brings(A)+". "+Z.br[A.b][0]+" skills are a quarter stronger.</small></span></li>"}).join("")+"</ul>"+(c.a2?"":'<p class="ct-m">'+(cfg.archNote&&cfg.archNote(t)||"A second archetype opens at level "+SECOND+".")+"</p>")+"</section>";
    return '<section class="ct-box"><h3>'+(w===2?"Pick a second archetype":"Pick his archetype")+'</h3><p class="ct-m">'+(w===2?"He keeps the one he has. This choice is final.":"It decides what he always brings and which branch is a quarter stronger. You can change it until you spend his first point.")+'</p><ul class="ct-as">'
      +Z.ar.filter(function(a){return w===1||a[0]!==c.a}).map(function(a){var A=AR[a[0]],on=w===1&&c.a===A.id;return '<li><button type="button" data-ct="arch:'+A.id+'" aria-pressed="'+on+'">'+icon(Object.keys(A.t)[0]||"big")+"<span><b>"+A.n+"</b><small>"+brings(A)+'</small><em>'+Z.br[A.b][0]+"</em></span></button></li>"}).join("")+"</ul></section>"}
  function tree(t){
    var c=of(t),l=level(t);
    return '<section class="ct-tree" aria-label="Skill tree">'+Z.br.map(function(B,b){var m=best(c,b)?OWN:1,n=0;
      var h=[0,1,2,3].map(function(i){var id=sid(b,i),r=c.sk[id]||0,k=B[i+1],w=block(c,l,id),full=r>=RANKS[i],open=!i||(c.sk[sid(b,i-1)]||0)>=NEED[i]&&(i<3||l>=CAPLV);n+=r*COST[i];
        var pips="";for(var j=0;j<RANKS[i];j++)pips+="<i"+(j<r?' class="on"':"")+"></i>";
        return '<li class="ct-n'+(r?" ct-has":"")+(full?" ct-full":"")+(open?"":" ct-lock")+(i===3?" ct-cap":"")+'"><div class="ct-ic">'+icon(Object.keys(k[1])[0])+'</div><div class="ct-tx"><b>'+k[0]+'</b><span class="ct-ps" role="img" aria-label="'+r+" of "+RANKS[i]+' learned">'+pips+"</span><small>"+(r?'<strong>'+says(k[1],m*r)+"</strong>"+(full?"":". Next: "+Object.keys(k[1]).map(function(q){return (PCT[q]?"":"+")+num(q,k[1][q]*m*(r+1))}).join(", ")):says(k[1],m))+"</small></div>"
          +(full?'<span class="ct-ok">Learned</span>':w?'<span class="ct-no">'+(w.indexOf("point")<0?w+", then "+plural(COST[i],"point"):w)+"</span>":'<button type="button" data-ct="buy:'+id+'" aria-label="Learn '+k[0]+" for "+plural(COST[i],"point")+'">Learn for '+plural(COST[i],"point")+"</button>")+"</li>"}).join("");
      return '<div class="ct-b'+(m>1?" ct-best":"")+'"><h3>'+B[0]+(m>1?" <em>His specialty</em>":"")+"<span>"+plural(n,"point")+"</span></h3><ol>"+h+"</ol></div>"}).join("")+"</section>"}
  function sums(t){
    var c=of(t),l=Object.keys(KEY).map(function(k){var v=val(c,k);return v>1e-9?"<li>"+say(k,v)+"</li>":""}).join("");
    return '<section class="ct-box"><h3>What he brings</h3>'+(l?"<ul class=\"ct-sum\">"+l+"</ul>":'<p class="ct-m">Nothing yet. Spend his points above.</p>')+'<p class="ct-m">'+(cfg.sumNote||"Other teams\u2019 "+roles()+" have skills too. What counts in games is how far yours is above or below the league average.")+"</p></section>"}
  function hires(t){
    if(cfg.hire===false)return "";var B=box(),l;
    if(B.pv&&B.pv[0]===t&&cfg.off())return '<section class="ct-box"><h3>New '+role()+'</h3><p class="ct-m">You replaced '+esc(B.pv[1].n||realName(t))+'. You can change your mind until the season starts.</p><button type="button" class="ct-b2" data-ct="unhire">Bring '+esc(B.pv[1].n||realName(t))+" back</button></section>";
    l=market();if(!l)return '<section class="ct-box"><h3>Change '+roles()+'</h3><p class="ct-m">'+(B.pv?"You already hired this offseason.":"You can hire someone else once the season is over.")+"</p></section>";
    return '<details class="ct-box" data-ctd="hire"'+(ui.hire?" open":"")+"><summary>See 3 other "+roles()+'</summary><p class="ct-m">A new '+role()+' starts over on seasons together, which are worth '+num("off",Z.tog)+" "+Z.u+' a game each, up to three. You spend his points yourself.</p><ul class="ct-hr">'+l.map(function(c,j){return "<li><div><b>"+esc(c.n)+"</b><span>Level "+levelOf(c.x)+" "+AR[c.a].n.toLowerCase()+"</span><small>"+brings(AR[c.a])+". "+["Seen it all, but learns 40% slower","Steady, and learns at the usual speed","Young, and learns 50% faster"][j]+'.</small></div><button type="button" class="ct-b2" data-ct="hire:'+j+'" aria-label="Hire '+esc(c.n)+'">Hire</button></li>'}).join("")+"</ul></details>"}
  function others(t){
    if(!cfg.label||cfg.hire===false)return "";var B=box(),l="";
    if(ui.all){l='<ul class="ct-all">'+(cfg.rivals?cfg.rivals():cfg.teams()).slice().sort(function(a,b){return level(b)-level(a)||(cfg.label(a)<cfg.label(b)?-1:1)}).map(function(x){return "<li"+(x===t?' class="me"':"")+"><b>"+esc(cfg.label(x))+"</b><span>"+esc(name(x))+((B.nw||[]).indexOf(x)>=0?" <em>New</em>":"")+"</span><small>Level "+level(x)+" "+tag(x).toLowerCase()+"</small></li>"}).join("")+"</ul>"}
    return '<details class="ct-box" data-ctd="all"'+(ui.all?" open":"")+"><summary>"+(cfg.rivalsTitle?cfg.rivalsTitle():"Every "+role()+" in the league")+'</summary><p class="ct-m">Real names, as of '+(NAMES.asOf?new Date(NAMES.asOf+"T12:00:00Z").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"UTC"}):"today")+". Archetypes and levels are this game\u2019s own and say nothing about the real person. Teams that keep losing change "+roles()+", and new ones are made up.</p>"+l+"</details>"}
  function panel(){
    var t=cfg.me(),undo=ui.last&&ui.last[0]===of(t)&&ui.last[2]===Math.round(xp(t));
    return '<div class="ct" data-ctk="'+sp+'">'+top(t)+(undo?'<p class="ct-un">Learned '+Z.br["abc".indexOf(ui.last[1][0])][+ui.last[1][1]][0]+'. <button type="button" data-ct="undo">Undo</button></p>':"")+(canArch(t)===0?"":archs(t))+tree(t)+'<div class="ct-2">'+(canArch(t)===0?archs(t):"")+sums(t)+hires(t)+"</div>"+others(t)+"</div>"}
  /* The same in a window of its own, for a page without a tab to spare. again: only redraw it if it is open */
  function open(again){
    var d=document.getElementById("ct-dlg");if(again&&(!d||!d.open))return;
    if(!d){d=document.createElement("dialog");d.id="ct-dlg";d.setAttribute("aria-label","Skill tree");document.body.appendChild(d);d.addEventListener("click",function(e){if(e.target===d||e.target.closest("[data-ctx]"))d.close()})}
    var y=d.scrollTop;d.innerHTML='<button type="button" class="ct-x" data-ctx aria-label="Close">\u00d7</button>'+panel();if(!d.open)d.showModal();d.scrollTop=again?y:0}
  /* a click inside the panel */
  function act(k,v){
    var m=cfg.me(),c=of(m);
    if(k==="buy"){if(buy(v))return;ui.last=[c,v,Math.round(xp(m))]}
    else if(k==="undo"){if(!ui.last||ui.last[0]!==c)return;var id=ui.last[1];if(--c.sk[id]<1)delete c.sk[id];ui.last=null;touch()}
    else{ui.last=null;if(k==="arch"&&!setArch(v)||k==="hire"&&!hire(+v)||k==="unhire"&&!unhire())return;if(k==="hire")ui.hire=false}
    cfg.done()}
  var api={sport:sp,of:of,name:name,level:level,xp:xp,points:points,spent:function(t){return spent(of(t))},own:own,eff:eff,pts:pts,turn:turn,buy:buy,block:function(id,t){t=t==null?cfg.me():t;return block(of(t),level(t),id)},spendAll:function(t){spend(t,of(t));touch()},
    market:market,hire:hire,unhire:unhire,setArch:setArch,canArch:function(t){return canArch(t==null?cfg.me():t)},panel:panel,open:open,badge:badge,line:line,tag:tag,arch:AR,tree:Z,ui:ui,act:act,touch:touch,cfg:cfg};
  ALL[sp]=api;return api}

/* one small picture for each kind of skill */
var ICON={off:"M4 19L19 4M12 4h7v7",def:"M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z",home:"M4 11l8-7 8 7M6 10v10h12V10",big:"M7 4h10v5a5 5 0 0 1-10 0zM12 14v4M8 20h8",young:"M12 21V9M12 13c-4 0-6-2-6-6 4 0 6 2 6 6zM12 10c0-4 2-6 6-6 0 4-2 6-6 6z",grow:"M12 21V9M12 13c-4 0-6-2-6-6 4 0 6 2 6 6zM12 10c0-4 2-6 6-6 0 4-2 6-6 6z",
  vet:"M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",health:"M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z",draw:"M4 10v4h4l7 4V6l-7 4zM18 9c1 2 1 4 0 6",keep:"M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6z",learn:"M4 5h6l2 2 2-2h6v13h-6l-2 2-2-2H4zM12 7v13",hours:"M7 4h10M7 20h10M8 4c0 5 8 11 8 16M16 4c0 5-8 11-8 16"};
var CSS="#ct-dlg{width:min(1180px,calc(100vw - 16px));max-width:none;max-height:calc(100dvh - 16px);padding:14px;border:1px solid var(--line);border-radius:16px;background:var(--bg);color:var(--text)}#ct-dlg::backdrop{background:rgba(0,0,0,.7)}.ct-x{position:sticky;top:0;z-index:3;display:block;margin:0 0 8px auto;width:44px;height:44px;border:1px solid var(--line);border-radius:12px;background:var(--panel2);color:var(--text);font-size:22px;cursor:pointer}"
  +".ct{display:grid;gap:14px;min-width:0;--ca:var(--accent,var(--blue,#4da3ff));font-family:var(--body,system-ui,sans-serif);color:var(--text)}.ct *{box-sizing:border-box}.ct section,.ct details,.ct li{margin:0}"
  +".ct h2,.ct h3{margin:0;font-family:var(--display);line-height:1.1;text-transform:none;letter-spacing:0;color:var(--text)}.ct h2{font-size:28px}.ct h3{font-size:20px}.ct p{margin:0}.ct ul,.ct ol{list-style:none;margin:0;padding:0}.ct small{font-size:13px;color:var(--muted);display:block}"
  +".ct-top,.ct-box,.ct-b{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px}"
  +".ct-top{display:flex;align-items:center;gap:16px}.ct-who{flex:1;min-width:0}.ct-who p{color:var(--muted);font-size:14px;margin-top:4px}.ct-who .ct-ar{color:var(--text);font-weight:600;font-size:16px}"
  +".ct-lv{flex:none;width:76px;height:76px;border-radius:50%;display:grid;place-content:center;text-align:center;background:radial-gradient(closest-side,var(--panel) 85%,transparent 86%),conic-gradient(var(--ca) var(--p),var(--line) 0)}.ct-lv b,.ct-pt b{display:block;font:700 30px/1 var(--display)}.ct-lv span,.ct-pt span{font-size:12px;color:var(--muted)}"
  +".ct-pt{flex:none;text-align:center;padding:10px 14px;border-radius:12px;background:var(--panel2);max-width:112px}.ct-pt.on{box-shadow:inset 0 0 0 2px var(--warn,#ffd166)}.ct-pt.on b{color:var(--warn,#ffd166)}"
  +".ct-m{color:var(--muted);font-size:14px;line-height:1.45}.ct-box>*+*{margin-top:10px!important}.ct-un{font-size:14px;color:var(--muted)}.ct-un button{all:unset;cursor:pointer;color:var(--text);text-decoration:underline;padding:8px 4px}"
  +".ct-tree{display:grid;gap:14px}.ct-b h3{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ct-b h3 span{margin-left:auto;font:500 13px var(--body);color:var(--muted)}.ct-b h3 em,.ct-as em,.ct-all em{font:600 12px var(--body);font-style:normal;color:var(--warn,#ffd166)}.ct-b.ct-best{border-color:color-mix(in srgb,var(--warn,#ffd166) 45%,var(--line))}"
  +".ct-n{position:relative;display:grid;grid-template-columns:44px 1fr;gap:0 12px;padding:14px 0 10px}.ct-n:not(:last-child):after{content:\"\";position:absolute;left:21px;top:58px;bottom:-14px;width:2px;background:var(--line)}.ct-n.ct-has:after{background:var(--ca)!important}"
  +".ct-ic{position:relative;z-index:1;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:var(--panel2);border:2px solid var(--line);color:var(--muted)}.ct svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}.ct-n.ct-has .ct-ic{border-color:var(--ca);color:var(--text)}.ct-n.ct-full .ct-ic{background:color-mix(in srgb,var(--ca) 38%,var(--panel))}.ct-n.ct-cap .ct-ic{border-radius:50%}.ct-n.ct-lock .ct-tx{opacity:.72}"
  +".ct-tx{min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;min-height:44px;align-content:flex-start}.ct-tx b{font-size:16px}.ct-tx small{width:100%;line-height:1.35}.ct-tx strong{font-weight:600;color:var(--text)}.ct-ps{display:inline-flex;gap:4px}.ct-ps i{width:9px;height:9px;border-radius:50%;border:1.5px solid var(--muted)}.ct-ps i.on{background:var(--ca);border-color:var(--ca)}"
  +".ct-n>button,.ct-b2{grid-column:2;justify-self:start;min-height:40px;padding:0 14px;border-radius:10px;border:0;background:var(--text);color:#06080c;font:600 14px var(--body);cursor:pointer}.ct-n>button{margin-top:8px}.ct-ok,.ct-no{grid-column:2;font-size:13px;color:var(--good,#7ee0a1);padding-top:4px}.ct-no{color:var(--muted);font-weight:600}.ct-b2{background:var(--panel2);color:var(--text);box-shadow:inset 0 0 0 1px var(--line);flex:none}"
  +".ct-as{display:grid;gap:8px}.ct-as button,.ct-as .on{width:100%;height:100%;display:flex;gap:12px;align-items:flex-start;text-align:left;padding:12px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font:inherit}.ct-as button{cursor:pointer}.ct-as button[aria-pressed=true]{border-color:var(--ca);box-shadow:inset 0 0 0 1px var(--ca)}.ct-as span,.ct-as b{display:block;min-width:0}"
  +".ct-sum{display:grid;gap:6px;font-size:15px}.ct summary{cursor:pointer;font:600 18px var(--display);min-height:32px}.ct-hr{display:grid;gap:8px}.ct-hr li{display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;background:var(--panel2)}.ct-hr div{flex:1;min-width:0}.ct-hr span{display:block;font-size:14px}"
  +".ct-all{display:grid;gap:0 24px}.ct-all li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:0 10px;padding:8px 0;border-top:1px solid var(--line);font-size:14px}.ct-all small{grid-column:1/-1}.ct-all .me b{color:var(--ca)}.ct :focus-visible{outline:2px solid #fff;outline-offset:2px}"
  +"@media(max-width:560px){.ct-top{flex-wrap:wrap;gap:12px}.ct-lv{width:64px;height:64px}.ct-pt{display:flex;align-items:center;gap:8px;max-width:none;width:100%;justify-content:center;padding:8px}.ct-pt b{font-size:22px}}"
  +"@media(min-width:700px){.ct-as{grid-template-columns:1fr 1fr}.ct-2>.ct-box .ct-as{grid-template-columns:1fr}.ct-all{grid-template-columns:1fr 1fr}}"
  +"@media(min-width:1000px){.ct-tree{grid-template-columns:repeat(3,minmax(0,1fr))}.ct-as{grid-template-columns:repeat(3,minmax(0,1fr))}.ct-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;align-items:start}.ct-all{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:999px){.ct-2{display:grid;gap:14px}}";
if(typeof document!=="undefined"&&document.createElement){
  var st=document.createElement("style");st.textContent=CSS;(document.head||document.documentElement).appendChild(st);
  var at=function(e){var r=e.target.closest&&e.target.closest(".ct");return r&&ALL[r.dataset.ctk]};
  document.addEventListener("click",function(e){
    var K=at(e),b=K&&e.target.closest("[data-ct]");if(!b||b.disabled)return;var v=b.getAttribute("data-ct").split(":");K.act(v[0],v[1]);
    /* the page has been drawn again: put the keyboard back where it was */
    var n=document.querySelector('.ct [data-ct="'+v.join(":")+'"]:not(:disabled)')||document.querySelector('.ct [data-ct="undo"]')||document.querySelector(".ct [data-ct]:not(:disabled)");if(n)n.focus({preventScroll:true})});
  document.addEventListener("toggle",function(e){var K=at(e),k=e.target.getAttribute&&e.target.getAttribute("data-ctd");if(!K||!k||K.ui[k]===e.target.open)return;K.ui[k]=e.target.open;if(k==="all"&&e.target.open)K.cfg.done()},true);
}
var C={make:make,SPORTS:SPORTS,NAMES:NAMES,levelOf:levelOf,xpFor:xpFor,RANKS:RANKS,COST:COST,hash:hash};
root.Coaches=C;if(typeof module!=="undefined"&&module.exports)module.exports=C;
})(typeof window!=="undefined"?window:globalThis);
