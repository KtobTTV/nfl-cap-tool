/* The front page: any school's roster on a court with each man's NIL money, every player in one list, and the way into My GM.
   Pay comes from E.pays (engine.js): a reported figure when reported.js has one, our estimate when it doesn't. */
(function(){
"use strict";
var H=window.CBBUI,D=H.D,M=E.pays(D),R=window.CBB_PAY,app=document.getElementById("app"),esc=H.esc;
var S={t:null,list:false,hl:"",q:"",conf:"",pos:"",kind:"",sort:"pay",n:60};
var POS=["PG","SG","SF","PF","C"],AT={PG:[50,60],SG:[86,43],SF:[14,43],PF:[67,15],C:[33,9]},TH=[73.5,76,78.5,81,84];
var KEY="cbb-team",ORDER=D.teams.map(function(_,i){return i}).sort(function(a,b){return D.teams[a].c-D.teams[b].c||D.teams[a].n.localeCompare(D.teams[b].n)});
var HL=[["rep","Reported pay","#7ee2a8"],["mil","$1M or more","#c7a4ff"],["fr","Freshmen","#6fd3ff"],["last","Final season","#ff8f8f"]];
var RK=[];D.teams.map(function(t,i){return [i,t.o+t.d]}).sort(function(a,b){return b[1]-a[1]}).forEach(function(x,i){RK[x[0]]=i+1});
var AP={};(D.ap||[]).forEach(function(x){AP[x[1]]=x[0]});
function rn(t){return (AP[t]?'<small class="rk">#'+AP[t]+"</small> ":"")+esc(D.teams[t].n)}
function known(id){return R.players[id]}
function rep(id){var k=known(id);return !!k&&k.k==="rep"}
function pay(id){var k=known(id);if(k)return k.x;var v=M.pay[id];
  return v>=950?"~$"+(v/1000).toFixed(1)+"M":v>=100?"~$"+Math.round(v/25)*25+"K":v>=25?"~$"+Math.round(v/10)*10+"K":"<$25K"}
function big(k){return "$"+(k/1000).toFixed(1)+"M"}
function share(id,t){var s=100*M.pay[id]/M.bud[t];return s<.5?"<1%":Math.round(s)+"%"}
function last(p){return p[1].replace(/ (Jr\.?|Sr\.?|I{2,3}|IV|V)$/,"").split(" ").slice(1).join(" ")||p[1]}
function is(p,f){return f==="rep"?rep(p[0]):f==="mil"?M.pay[p[0]]>=950:f==="fr"?p[6]===1:f==="last"?p[6]>=5:false}
function fmt(d){return new Date(d+"T12:00").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"})}
function rec(t){var w=D.nd[t][0],l=D.nd[t][1];D.done.forEach(function(g){if(g[1]===t)g[3]>g[4]?w++:l++;else if(g[2]===t)g[4]>g[3]?w++:l++});return w+"–"+l}
// Five starters by minutes, set out by height and passing. Everyone else lines up behind the spot that suits his size.
function court(t){
  var l=D.players[t].slice().sort(function(a,b){return (b[10]?b[10][1]:0)-(a[10]?a[10][1]:0)||b[8]-a[8]}),five=l.slice(0,5),sp=[[],[],[],[],[]];
  function size(p){return p[3]+(p[2]==="C"?2:p[2]==="G"?-1.5:0)-(p[9][2]-60)*(p[2]==="G"?.05:0)}
  five.sort(function(a,b){return size(a)-size(b)}).forEach(function(p,i){sp[i].push(p)});
  l.slice(5).forEach(function(p){var b=0,bc=1e9;for(var i=0;i<5;i++){var c=Math.abs(size(p)-TH[i])+sp[i].length*2.6;if(sp[i].length>3)c+=50;if(c<bc){bc=c;b=i}}sp[b].push(p)});
  return sp;
}
var TANK='<svg viewBox="0 0 60 58" aria-hidden="true"><path class="shirt" d="M15 3c1 8-1 14-7 18l1 34h42l1-34c-6-4-8-10-7-18h-7c-1 7-4 10-8 10s-7-3-8-10z"/><path class="trim" d="M22 3c1 7 4 10 8 10s7-3 8-10h3c-1 9-5 13-11 13S20 12 19 3z"/><path class="trim" d="M8.200 30 9 55h4l-.8-25zM51.800 30 51 55h-4l.8-25z"/><text x="30" y="43">';
var LINES='<svg class="floor" viewBox="0 0 100 84" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="rgba(255,255,255,.62)" stroke-width=".45"><path d="M1 1h98v82H1z"/><path d="M38 1v31h24V1"/><path d="M38 32a12 10.500 0 0 0 24 0"/><path d="M38 32a12 10.500 0 0 1 24 0" stroke-dasharray="1.6 1.6"/><path d="M8 1v17C14 41 31 55 50 55s36-14 42-37V1"/><path d="M44 7.500a6 5.500 0 0 0 12 0"/><path d="M38 83a12 10 0 0 1 24 0"/><path d="M46 5.600h8" stroke-width=".9"/></g><circle cx="50" cy="7.400" r="1.300" fill="none" stroke="#ff9a5a" stroke-width=".5"/></svg>';
function chip(p,b){return '<button class="chip'+(b?" bk":"")+(S.hl&&!is(p,S.hl)?" dim":"")+(rep(p[0])?" rep":known(p[0])?" val":"")+'" data-f="pl" data-i="'+p[0]+'"><b>'+esc(last(p))+"</b><em>"+pay(p[0])+"</em></button>"}
function stage(t){
  var sp=court(t);
  return '<div class="stage"><div class="court">'+LINES+POS.map(function(s,i){var l=sp[i];return '<div class="spot" style="left:'+AT[s][0]+"%;top:"+AT[s][1]+'%"><div class="tank" aria-hidden="true">'+TANK+s+"</text></svg></div>"+l.map(function(p,k){return chip(p,k)}).join("")+"</div>"}).join("")+"</div></div>";
}
function ledger(t){
  return '<div class="tw"><table><thead><tr><th class="l">Player</th><th>NIL money</th><th>Share</th><th class="hs">Rating</th><th>Min</th><th>Pts</th><th class="hs">Reb</th><th class="hs">Ast</th></tr></thead><tbody>'
    +D.players[t].slice().sort(function(a,b){return M.pay[b[0]]-M.pay[a[0]]||b[8]-a[8]}).map(function(p){var s=p[10];return "<tr"+(S.hl&&!is(p,S.hl)?' class="dim"':"")+'><td class="l">'+who(p)+"<small>"+(p[5]?"#"+esc(p[5])+", ":"")+p[2]+", "+H.hgt(p[3])+", "+E.YR[p[6]]+"</small></td><td>"+money(p[0])+"</td><td>"+share(p[0],t)+'</td><td class="hs">'+Math.round(p[8])+"</td><td>"+H.per(s,1)+"</td><td>"+H.per(s,2)+'</td><td class="hs">'+H.per(s,3)+'</td><td class="hs">'+H.per(s,4)+"</td></tr>"}).join("")+"</tbody></table></div>";
}
function who(p){return '<button class="lnk" data-f="pl" data-i="'+p[0]+'">'+esc(p[1])+"</button>"}
function money(id){var k=known(id);return "<b>"+pay(id)+"</b>"+(k?'<br><span class="tag '+(k.k==="rep"?"g":"w")+'">'+(k.k==="rep"?"Reported":"On3 value")+"</span>":"")}
function gmSub(){var g=H.game();return g?"Continue with "+D.teams[g.me].n+", "+(g.y-1)+"–"+String(g.y).slice(2):"Run a program: recruit, work the portal, play for the title"}
function color(t){var c=H.lift(D.teams[t].c1),r=document.documentElement.style;r.setProperty("--accent",c);r.setProperty("--ink",H.ink(c));r.setProperty("--t1",D.teams[t].c1);r.setProperty("--t2",D.teams[t].c2);r.setProperty("--t3",H.ink(D.teams[t].c1))}
function legend(){return '<p class="lg"><b>~</b> or <b>&lt;</b> is our own estimate, not a reported figure. <b class="cg">Green</b> was reported in the news, and <b class="cw">yellow</b> is an On3 valuation, which is what On3 thinks a player is worth. Tap a player for the source.</p>'}
function team(top){
  var t=S.t,x=D.teams[t],q=M.tier[t],y=scrollY;color(t);document.title=x.n+" basketball NIL money, 2026–27";
  app.innerHTML='<div class="fr"><header class="ft"><button class="arr" data-f="prev" aria-label="Previous school"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div><button class="tm" data-f="pick" aria-haspopup="dialog">'+H.logo(t,1)+"<h1>"+rn(t)+" "+esc(x.m)+'</h1><i aria-hidden="true"></i></button><small>'+D.confs[x.c][0]+" · "+rec(t)+" · "+ord(RK[t])+' in strength</small></div><button class="arr" data-f="next" aria-label="Next school"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></header>'
   +'<nav class="hub" aria-label="More tools"><a href="#players"><b>Players</b><i aria-hidden="true">→</i><span>Search every player’s NIL money</span></a><a href="#gm"><b>My GM</b><i aria-hidden="true">→</i><span>'+esc(gmSub())+"</span></a></nav>"
   +'<div class="seg" role="group" aria-label="View"><button data-f="view" data-k="" aria-pressed="'+!S.list+'">Court</button><button data-f="view" data-k="1" aria-pressed="'+S.list+'">List</button></div>'
   +'<details class="bud"><summary><b>2026–27</b><span>'+(q?"Roster can earn <b>"+q[2]+"</b>":"About <b>"+big(M.bud[t])+"</b> in player money")+'</span><em class="tag '+(q?"g":"")+'">'+(q?"Reported":"Estimate")+"</em></summary><p>"
     +(q?'This is the range CBS Sports found for the whole roster, counting incentives. <a href="'+R.src[1]+'" target="_blank" rel="noopener">'+R.src[0]+"</a>."
      :"No one has reported this school’s total. Our estimate starts from what its league usually spends and moves with how strong the program has been.")
     +" Schools don’t publish what they pay. We split the total by how good and how much each player has played, after taking out any reported figures.</p></details>"
   +'<div class="hls" role="group" aria-label="Highlight players"><span>Highlight</span>'+HL.map(function(h){return '<button data-f="hl" data-k="'+h[0]+'" aria-pressed="'+(S.hl===h[0])+'" style="--hl:'+h[2]+'">'+h[1]+" "+D.players[t].filter(function(p){return is(p,h[0])}).length+"</button>"}).join("")+"</div></div>"
   +legend()+(S.list?ledger(t):stage(t))
   +(S.list?"":'<p class="lg">Spots are set by height and minutes, since the source lists only guards, forwards and centers.</p>')
   +'<p class="lg">Rankings are the AP poll of '+(D.apDate?fmt(D.apDate):"")+'. Rosters and stats through '+fmt(D.asOf)+' from <a href="https://github.com/sportsdataverse/hoopr-mbb-data">hoopR</a> (CC BY 4.0). Logos belong to their schools. Not affiliated with any school or the NCAA.</p>';
  scrollTo(0,top?0:y);
}
function ord(n){var s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])}
function go(t){S.t=t;try{localStorage.setItem(KEY,D.teams[t].id)}catch(e){}history.replaceState(null,"","#team-"+D.teams[t].id);team(1)}
function picker(){
  H.show('<h2>Choose a school</h2><label class="vh" for="pq">Search schools</label><input type="search" id="pq" placeholder="School or nickname" autocomplete="off" style="width:100%;margin:12px 0"><div id="pl"></div>');plist("");document.getElementById("pq").focus();
}
function plist(q){
  q=q.trim().toLowerCase();var h="",c=-1;
  ORDER.forEach(function(t){var x=D.teams[t];if(q&&(x.n+" "+x.m+" "+x.ab+" "+D.confs[x.c][0]).toLowerCase().indexOf(q)<0)return;
    if(x.c!==c){h+=(c<0?"":"</div>")+"<h3>"+D.confs[x.c][0]+'</h3><div class="pk">';c=x.c}
    h+='<button data-f="team" data-t="'+t+'"'+(t===S.t?' aria-current="true"':"")+">"+H.logo(t)+"<span>"+rn(t)+"</span></button>"});
  document.getElementById("pl").innerHTML=h?h+"</div>":'<p class="mu">No school matches that.</p>';
}
// ---- everyone ----
var ALL=null;
function all(){return ALL||(ALL=[].concat.apply([],D.players.map(function(l,t){return l.map(function(p){return [p,t,(p[1]+" "+D.teams[t].n+" "+D.teams[t].m).toLowerCase()]})})))}
function players(){
  document.title="College basketball NIL money by player";if(S.t!=null)color(S.t);
  function sel(id,lab,o,v){return '<label><span>'+lab+'</span><select data-s="'+id+'">'+o.map(function(x){return '<option value="'+x[0]+'"'+(String(v)===String(x[0])?" selected":"")+">"+x[1]+"</option>"}).join("")+"</select></label>"}
  app.innerHTML='<div class="row" style="margin:6px 0 12px"><a class="btn sm back" href="#">← Teams</a><h1 style="font-size:30px">All players</h1></div><div class="plf"><label class="qq"><span>Search</span><input type="search" id="aq" placeholder="Player or school" value="'+esc(S.q)+'" autocomplete="off"></label>'
    +sel("conf","Conference",[["","All"]].concat(D.confs.map(function(c,i){return [i,c[0]]})),S.conf)+sel("pos","Position",[["","All"],["G","Guards"],["F","Forwards"],["C","Centers"]],S.pos)+sel("kind","Pay",[["","All"],["rep","Reported only"],["val","On3 valuations"],["est","Our estimates"]],S.kind)
    +sel("sort","Sort",[["pay","NIL money"],["r","Rating"],["pts","Points"],["name","Name"]],S.sort)+'</div><div id="al"></div>'+legend();
  alist();scrollTo(0,0);
}
function alist(){
  var q=S.q.trim().toLowerCase(),l=all().filter(function(x){return (!q||x[2].indexOf(q)>=0)&&(S.conf===""||D.teams[x[1]].c==S.conf)&&(!S.pos||x[0][2]===S.pos)&&(!S.kind||S.kind===(known(x[0][0])||{k:"est"}).k)});
  function pp(p){return p[10]?p[10][2]/p[10][0]:0}
  l.sort(function(a,b){var p=a[0],r=b[0];return S.sort==="name"?p[1].localeCompare(r[1]):S.sort==="r"?r[8]-p[8]:S.sort==="pts"?pp(r)-pp(p):M.pay[r[0]]-M.pay[p[0]]||r[8]-p[8]});
  document.getElementById("al").innerHTML='<p class="mu" role="status" style="margin-top:12px">'+l.length.toLocaleString("en-US")+" player"+(l.length===1?"":"s")+'</p><div class="tw"><table><thead><tr><th class="l">Player</th><th>NIL money</th><th class="hs">Rating</th><th>Pts</th><th class="hs">Reb</th><th class="hs">Ast</th></tr></thead><tbody>'
   +l.slice(0,S.n).map(function(x,i){var p=x[0],s=p[10];return '<tr><td class="l"><span class="row" style="flex-wrap:nowrap"><small style="min-width:22px">'+(i+1)+"</small>"+H.logo(x[1])+"<span>"+who(p)+"<small>"+rn(x[1])+", "+p[2]+", "+E.YR[p[6]]+"</small></span></span></td><td>"+money(p[0])+'</td><td class="hs">'+Math.round(p[8])+"</td><td>"+H.per(s,2)+'</td><td class="hs">'+H.per(s,3)+'</td><td class="hs">'+H.per(s,4)+"</td></tr>"}).join("")+"</tbody></table></div>"
   +(l.length>S.n?'<p style="margin-top:12px"><button class="btn" data-f="more">Show more</button></p>':"");
}
function card(id){
  var t=-1,p=null;D.players.some(function(l,i){p=l.filter(function(q){return q[0]===id})[0];if(p)t=i;return !!p});if(!p)return;
  var k=known(id),s=p[10],rk=D.players[t].filter(function(q){return M.pay[q[0]]>M.pay[id]}).length+1;
  H.show('<div class="ph"><img class="pic" alt="" src="https://a.espncdn.com/i/headshots/mens-college-basketball/players/full/'+id+'.png"><div><h2>'+esc(p[1])+"</h2><small>"+esc(D.teams[t].n)+(p[5]?" #"+esc(p[5]):"")+" · "+({G:"Guard",F:"Forward",C:"Center"})[p[2]]+" · "+E.YR[p[6]]+"<br>"+H.hgt(p[3])+(p[4]?", "+p[4]+" lb":"")+(p[7]?" · from "+p[7]:"")+"</small></div></div>"
   +'<div class="offer"><div class="row sp" style="margin:0"><h3>NIL money, 2026–27</h3><span class="tag '+(k?k.k==="rep"?"g":"w":"")+'">'+(k?k.k==="rep"?"Reported":"On3 valuation":"Our estimate")+'</span></div><p class="amt">'+pay(id)+"</p><p>"+(k?esc(k.n)+(k.on3?" On3’s valuation is $"+k.on3+"M.":"")
     :"No one has reported this player’s pay. This splits "+(M.tier[t]?"the school’s reported roster money":"our estimate of the school’s total")+" by how good and how much each player has played.")+"</p>"
   +(k?"<p>"+k.s.map(function(z){return '<a href="'+z[1]+'" target="_blank" rel="noopener">'+esc(z[0])+"</a>"}).join("<br>")+"</p>":"")+"<p><small>"+(rk===1?"Highest":ord(rk)+" highest")+" on the team, "+share(id,t)+" of its money. "+(p[6]>=5?"This is the final season of eligibility.":"Up to "+(5-p[6])+" more season"+(p[6]===4?"":"s")+" of eligibility.")+"</small></p></div>"
   +'<dl class="facts"><div><dt>Our rating</dt><dd>'+Math.round(p[8])+"</dd></div>"+(s?[["Points",2],["Rebounds",3],["Assists",4],["Minutes",1]].map(function(z){return "<div><dt>"+z[0]+"</dt><dd>"+H.per(s,z[1])+"</dd></div>"}).join("")+"<div><dt>FG</dt><dd>"+H.pc(s[8],s[9])+"</dd></div><div><dt>3P</dt><dd>"+H.pc(s[10],s[11])+"</dd></div><div><dt>Games</dt><dd>"+s[0]+"</dd></div>":"<div><dt>This season</dt><dd>Hasn’t played</dd></div>")+"</dl>"
   +'<div class="sk">'+E.SK.map(function(n,i){return "<span>"+n+'</span><div class="meter"><i style="width:'+p[9][i]+'%"></i></div><b>'+p[9][i]+"</b>"}).join("")+"</div>"
   +(location.hash==="#players"?'<p><a class="btn sm back" href="#team-'+D.teams[t].id+'">See '+esc(D.teams[t].n)+"</a></p>":""));
}
var F={
  prev:function(){go(ORDER[(ORDER.indexOf(S.t)+ORDER.length-1)%ORDER.length])},next:function(){go(ORDER[(ORDER.indexOf(S.t)+1)%ORDER.length])},
  pick:picker,team:function(e){document.getElementById("dlg").close();go(+e.dataset.t)},
  view:function(e){S.list=!!e.dataset.k;team()},hl:function(e){S.hl=S.hl===e.dataset.k?"":e.dataset.k;team()},
  pl:function(e){card(+e.dataset.i)},more:function(){S.n+=100;alist()}
};
document.addEventListener("click",function(e){var b=e.target.closest("[data-f]");if(b&&F[b.dataset.f])F[b.dataset.f](b)});
document.addEventListener("input",function(e){if(e.target.id==="pq")plist(e.target.value);if(e.target.id==="aq"){S.q=e.target.value;S.n=60;alist()}});
document.addEventListener("change",function(e){var k=e.target.dataset&&e.target.dataset.s;if(k){S[k]=e.target.value;S.n=60;alist()}});
document.addEventListener("keydown",function(e){if(!document.querySelector(".fr")||document.getElementById("dlg").open||/INPUT|SELECT/.test(e.target.tagName))return;if(e.key==="ArrowLeft")F.prev();if(e.key==="ArrowRight")F.next()});
window.CBBFront={TANK:TANK,LINES:LINES,AT:AT,last:function(n){return last([0,n])},route:function(){
  var h=location.hash,m=/^#team-(\d+)$/.exec(h),t=-1;
  function by(id){return D.teams.findIndex(function(x){return x.id===+id})}
  if(m)t=by(m[1]);
  if(t<0&&S.t!=null)t=S.t;
  if(t<0){try{t=by(localStorage.getItem(KEY))}catch(e){}}
  if(t<0)t=H.game()?H.game().me:RK.indexOf(1);
  S.t=t;if(h==="#players")players();else team(1);
}};
})();
