/* Courtside: watch a basketball game. Shared by the NBA page and college basketball.

   COURTSIDE.open({
     teams:[home,away],   each {ab,name,c1,c2,img,rk,rec,note,pl,box}. rk is a ranking such as "#6"
                          pl: {id:{n,g,o,k}} name, position (PG to C, or G, F, C), rating and skills [inside, three, passing, rebounding, defense]
                          box: lines [id,min,pts,reb,ast,stl,blk,to,fgm,fga,3pm,3pa,ftm] with an optional 14th number, free
                          throws tried. The five starters come first
     per:4, len:12,       periods and their minutes (2 and 20 for college)
     arc:23.75,           three-point distance in feet
     ot:0,                overtimes played
     title:"Week 3", neutral:false, wp0:.6 (home team's chance), seed:"any text"
     v:"pre" | "done",    start before the tip, or at the final box score
     mine:0 | 1 | -1,     your team, if its result is still open. You can call its plays
     done:function(r),    once, when the game counts. r is null when nothing changed, or {sc:[h,a],ot,box:[h,a]}
     cancel:function(){}  they left before the tip, so nothing counts
     close:function(){}   when the viewer is gone, whatever happened
   })

   The game is decided before you watch it. build() turns the two box scores into a play-by-play that adds up to them.
   When you call a play, that one trip down the floor is drawn again and everything after it is added up anew. */
(function(){
"use strict";
var POS=["PG","SG","SF","PF","C"],GF={G:.5,F:2.5},V=null,SP=1,CALL="none",PT=null;
try{SP=+localStorage.getItem("court-speed")||1;CALL=localStorage.getItem("court-call")||"none"}catch(e){}
function hash(s){var h=2166136261;s=String(s);for(var i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
function rng(s){var a=hash(s);return function(){a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function clamp(x,a,b){return x<a?a:x>b?b:x}
function lum(c){var a=[1,3,5].map(function(i){var v=parseInt(c.substr(i,2),16)/255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]}
function ink(c){return lum(c)>.3?"#06080c":"#ffffff"}
function near(a,b){var x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
function last(n){var a=String(n).split(" ");return a.length>1?a.slice(1).join(" "):n}
function rank(g){return g in GF?GF[g]:Math.max(0,POS.indexOf(g))}
function ord(n){return n+(["th","st","nd","rd"][n%100>10&&n%100<14?0:n%10]||"th")}
function mmss(c){return Math.floor(c/60)+":"+("0"+c%60).slice(-2)}

/* ---------- the play-by-play ---------- */
function build(c){
  var r=rng(c.seed),pick=function(a){return a[Math.floor(r()*a.length)]},mix=function(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(r()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a};
  var G={c:c,r:r,T:c.teams,per:c.per||4,len:(c.len||12)*60,arc:c.arc||23.75,E:[],Q:[]},ot=c.ot||0,t,i;
  G.wp0=c.wp0==null?.5:clamp(c.wp0,.02,.98);
  // every shot, trip to the line and turnover in the box score is one chance
  var pool=G.T.map(function(T){var L=[];T.box.forEach(function(l){
    var id=l[0],two=l[8]-l[10],m2=Math.max(0,l[9]-l[11]-two),m3=Math.max(0,l[11]-l[10]),ft=l[12],mf=l[13]==null?-1:l[13]-ft,j,mine=[];
    for(j=0;j<two;j++)mine.push({k:"2",mk:1,p:id});for(j=0;j<l[10];j++)L.push({k:"3",mk:1,p:id});
    for(j=0;j<m2;j++)L.push({k:"2",mk:0,p:id});for(j=0;j<m3;j++)L.push({k:"3",mk:0,p:id});for(j=0;j<l[7];j++)L.push({k:"to",p:id});
    var tries=[];for(j=0;j<ft;j++)tries.push(1);if(mf>0)for(j=0;j<mf;j++)tries.push(0);mix(tries);
    if(tries.length%2){var g=mine.filter(function(x){return !x.an})[0];if(g&&(mf>=0||r()<.5))g.an=tries.pop()?1:2;else if(mf<0)tries.splice(r()<.5?0:tries.length,0,0)}
    while(tries.length)L.push({k:"ft",p:id,s:tries.splice(0,2)});
    L=L.concat(mine)});return L});
  function open(x){return(x.k==="2"||x.k==="3")&&!x.mk||x.an===2||x.k==="ft"&&!x.s[x.s.length-1]} // a miss somebody can rebound
  var reb=G.T.map(function(T){return T.box.reduce(function(s,l){return s+l[3]},0)}),miss=pool.map(function(L){return L.filter(open).length});
  // more rebounds than misses: some free throws after a made basket did not go in
  for(i=0;reb[0]+reb[1]>miss[0]+miss[1]&&i<60;i++){t=miss[0]<miss[1]?0:1;var g=pool[t].filter(function(x){return x.k==="2"&&x.mk&&!x.an})[0]||pool[1-t].filter(function(x){return x.k==="2"&&x.mk&&!x.an})[0];if(!g)break;g.an=2;miss=pool.map(function(L){return L.filter(open).length})}
  for(i=0;i<12;i++){var d0=pool[0].length-pool[1].length,ad=d0>miss[0]-reb[1]?0:d0<reb[0]-miss[1]?1:-1;if(ad<0||pool[ad].filter(function(x){return x.an===2}).length>5||G.T[ad].box[0].length>13)break;g=pool[ad].filter(function(x){return x.k==="2"&&x.mk&&!x.an})[0];if(!g)break;g.an=2;miss[ad]++}
  function pts(x){return x.k==="ft"?x.s.reduce(function(a,b){return a+b},0):x.mk?(x.k==="3"?3:2)+(x.an===1?1:0):0}
  pool.forEach(mix);
  // overtime: take out chances whose points make up the difference, so the score is level before it
  var OT=[],want=pool.map(function(L){return L.reduce(function(s,x){return s+pts(x)},0)});want=want[0]-want[1];
  for(i=ot;i>0;i--){var n=Math.round(pool[0].length/(G.per*G.len+300*i)*300)+1,A,B,df=function(){return A.reduce(function(s,x){return s+pts(x)},0)-B.reduce(function(s,x){return s+pts(x)},0)};
    A=pool[0].splice(0,n);B=pool[1].splice(0,n);var goal=i===ot?want:0;
    for(var k=0;k<4000&&df()!==goal;k++){var w=r()<.5?0:1,X=w?B:A,a=Math.floor(r()*X.length),b=Math.floor(r()*pool[w].length),was=Math.abs(df()-goal),h=X[a];X[a]=pool[w][b];if(Math.abs(df()-goal)>was&&r()>.02)X[a]=h;else pool[w][b]=h}
    OT.unshift([A,B])}
  // second chances: how many misses each side keeps, so that rebounds add up and both get the ball equally often
  miss=pool.map(function(L){return L.filter(open).length});
  var om=[0,1].map(function(t){return OT.reduce(function(s,x){return s+x[t].filter(open).length},0)}),cn=pool.map(function(L){return L.length});
  var lo=reb[0]-(miss[1]+om[1]),hi=miss[0]+om[0]-reb[1],D=clamp(cn[0]-cn[1],lo,Math.max(lo,hi)),L0=Math.round(.25*(miss[0]+miss[1])/2+D/2),link=[L0,L0-D];
  if(link[1]<0)link=[D,0];if(link[0]<0)link=[0,-D];link=link.map(function(x,t){return clamp(x,0,Math.max(0,miss[t]-2))});
  // who is on the floor, in stretches of two minutes
  var reg=G.per*G.len,seg=reg/120,FL=G.T.map(function(T){
    var S=T.box.map(function(l,i){return{id:l[0],n:l[1],i:i}}),s=S.reduce(function(a,x){return a+x.n},0)||1,out=[],on=[];S.forEach(function(x){x.w=x.n*seg*5/s});
    for(var k=0;k<seg;k++){var left=seg-k;S.forEach(function(x){x.u=x.w/left+(on.indexOf(x)>=0?.12:0)+(x.i<5&&(k<2||left<=2)?5:0)+r()*.05-(x.w<=.2?3:0)});
      on=S.slice().sort(function(a,b){return b.u-a.u}).slice(0,5);on.forEach(function(x){x.w-=1});out.push(on.map(function(x){return x.id}))}
    return out});
  G.st=G.T.map(function(T){return T.box.slice(0,5).map(function(l){return l[0]})});
  // take turns down the floor
  var need=[pool[0].length-link[0],pool[1].length-link[1]],N=Math.max(need[0],need[1],1),fst=r()<.5?0:1,left=[[],[]];
  function floor(t,j,n){return FL[t][Math.min(seg-1,Math.floor(j/n*seg))]}
  function count(L){var m={};L.forEach(function(x){m[x.p]=(m[x.p]||0)+1});return m}
  var cnt=pool.map(count);
  function draw(t,fl){var L=pool[t],b=-1,bs=-1;for(var i=0;i<L.length;i++){var x=L[i],on=fl.indexOf(x.p)>=0,s=(on?2:0)+r()*.8+(on?cnt[t][x.p]*.12:cnt[t][x.p]*.03);if(s>bs){bs=s;b=i}}var y=L.splice(b,1)[0];cnt[t][y.p]--;return y}
  for(i=0;i<N;i++)for(k=0;k<2;k++){t=k?1-fst:fst;var q=Math.floor(i*G.per/N),fl=[floor(0,i,N),floor(1,i,N)],P={o:t,q:q,ev:[],fl:fl};
    if(!pool[t].length||(N-i>1&&need[t]<N&&Math.floor((i+1)*(N-need[t])/N)>Math.floor(i*(N-need[t])/N))){P.ev.push({k:"sc"});G.Q.push(P);continue}
    for(;;){var x=draw(t,fl[t]);P.ev.push(x);var mm=pool[t].filter(open).length+(open(x)?1:0);if(!open(x)||!link[t]||!pool[t].length||r()>link[t]/Math.max(1,mm))break;link[t]--;x.lk=1}
    G.Q.push(P)}
  [0,1].forEach(function(t){while(pool[t].length)G.Q.push({o:t,q:G.per-1,ev:[pool[t].shift()],fl:[G.st[0],G.st[1]]})});
  OT.forEach(function(x,n){for(var i=0;i<Math.max(x[0].length,x[1].length);i++)[fst,1-fst].forEach(function(t){G.Q.push({o:t,q:G.per+n,ev:[x[t][i]||{k:"sc"}],fl:[G.st[0],G.st[1]]})})});
  // passes, steals, blocks and rebounds go to whoever was out there
  var all=[];G.Q.forEach(function(P){P.ev.forEach(function(x){x.o=P.o;x.fl=[P.fl[0].slice(),P.fl[1].slice()];put(x,x.o,x.p,[]);if(x.p)all.push(x)})});
  function put(x,t,id,keep){if(!id||x.fl[t].indexOf(id)>=0)return;for(var i=4;i>=0;i--)if(keep.indexOf(x.fl[t][i])<0&&x.fl[t][i]!==x.p){x.fl[t][i]=id;return}}
  function give(t,col,ok,key){var U=[];G.T[t].box.forEach(function(l){for(var i=0;i<l[col];i++)U.push(l[0])});mix(U);var C=mix(all.filter(ok)),rest=[];
    U.forEach(function(id){for(var i=0;i<C.length;i++)if(!C[i][key]&&C[i].p!==id&&C[i].fl[t].indexOf(id)>=0){C[i][key]=id;return}rest.push(id)});
    rest.forEach(function(id){for(var i=0;i<C.length;i++)if(!C[i][key]&&C[i].p!==id){C[i][key]=id;put(C[i],t,id,[C[i].a,C[i].b,C[i].st]);return}})}
  [0,1].forEach(function(t){
    give(t,4,function(x){return x.o===t&&x.mk&&(x.k==="2"||x.k==="3")},"a");
    give(t,5,function(x){return x.o!==t&&x.k==="to"},"st");
    give(t,6,function(x){return x.o!==t&&!x.mk&&(x.k==="2"||x.k==="3")},"b")});
  [0,1].forEach(function(t){give(t,3,function(x){return open(x)&&(x.o===t?x.lk:!x.lk)},"r")});
  clock(G);tell(G);return G;
}
/* share the time out over each period's trips */
function clock(G,from){
  for(var q=0;;q++){var L=G.Q.filter(function(P){return P.q===q});if(!L.length)break;if(from!=null&&q<from)continue;
    var len=q<G.per?G.len:300,s=0,t=len;L.forEach(function(P){P.w=P.ev.length*.45+.35+G.r()*.6;s+=P.w});
    L.forEach(function(P,i){P.a=Math.round(t);t-=P.w/s*len;P.b=i===L.length-1?0:Math.round(t)})}
}
/* what kind of shot, and from where: feet out from the rim toward half court, and across the floor */
function shot(G,x,u){
  if(x.at)return;var r=G.r,g=(G.T[x.o].pl[x.p]||{}).g||"SF",ph,R;
  if(x.k==="3"){ph=x.set==="corner"||r()<.3?(r()<.5?-1:1)*1.5:(r()-.5)*2.1;R=G.arc+1+r()*1.6;x.ty="three";x.at=Math.abs(ph)===1.5?[1.5+r()*3,ph<0?2.3:47.7]:[R*Math.cos(ph),clamp(25+R*Math.sin(ph),2.5,47.5)];x.wh=x.at[0]<8?"corner":Math.abs(ph)<.4?"top of the arc":"wing";return}
  var a=r(),big=rank(g)>=3;x.ty=x.set==="post"?(a<.5?"hook":"layup"):x.set==="mid"?"mid":u||a<(big?.3:.12)&&x.mk?"dunk":a<(big?.6:.55)?"layup":a<(big?.78:.62)?"hook":a<.74?"floater":"mid";
  if(x.ty==="hook"&&!big)x.ty="floater";if(x.ty==="dunk"&&x.b)x.ty="layup";
  ph=(r()-.5)*2.4;R={dunk:1.2,layup:2.6,hook:5+r()*3,floater:7+r()*4,mid:12+r()*7}[x.ty];x.at=[Math.max(.5,R*Math.cos(ph)),25+R*Math.sin(ph)];x.ft=Math.round(R);
}
function nm(G,t,id){var p=G.T[t].pl[id];return p?last(p.n):"A player"}
function wp(m,t,e,ball,len){var s=12.2*Math.sqrt(Math.max(0,t)/len)+.35,x=(m+e*Math.max(0,t)/len+ball*Math.min(1,t/40))/s;return clamp(1/(1+Math.exp(-1.7*x)),t>0?.005:0,t>0?.995:1)}
/* words, running score and win chance for everything from trip n on */
function tell(G){
  var E=G.E=[],sc=[0,0],reg=G.per*G.len,e0=-Math.log(1/G.wp0-1)/1.7*12.55,prev=null,run=[0,0],w0=G.wp0,nQ=G.Q[G.Q.length-1].q;
  function add(e){e.i=E.length;e.sc=sc.slice();var tl=e.q<G.per?(G.per-1-e.q)*G.len+e.ck2:e.ck2;e.left=tl;e.wp=e.fin?(sc[0]>sc[1]?1:0):wp(sc[0]-sc[1],tl,e.q<G.per?e0:e0*tl/reg,e.k==="end"?0:(e.lk?e.o:1-e.o)===0?.5:-.5,reg);e.dw=e.wp-w0;w0=e.wp;E.push(e);return e}
  function per(q){return q>=G.per?(nQ>G.per?ord(q-G.per+1)+" overtime":"overtime"):G.per===2?ord(q+1)+" half":ord(q+1)+" quarter"}
  add({k:"tip",q:0,ck:G.len,ck2:G.len,o:G.Q[0].o,fl:G.Q[0].fl,tx:"The "+G.T[G.Q[0].o].name+" win the tip."});
  G.Q.forEach(function(P,pi){
    var n=P.ev.length,q=P.q,D=1-P.o;
    P.ev.forEach(function(x,j){
      var e=x,S=nm(G,P.o,x.p),was=sc[0]-sc[1],p=0,tx="",bn="",f;e.P=pi;e.j=j;e.q=q;e.o=P.o;e.ck=Math.round(P.a-(P.a-P.b)*j/n);e.ck2=Math.round(P.a-(P.a-P.b)*(j+1)/n);
      var lead=prev&&!j&&(prev.st||prev.k!=="end"&&prev.r&&!prev.lk&&(prev.i+pi)%6===0);
      if(x.k==="2"||x.k==="3"){if(!x.at&&lead&&x.k==="2")e.fast=1;shot(G,x,e.fast&&x.mk&&(x.pi=pi)%2);var fb=e.fast?" on the break":"";
        if(x.mk){p=x.k==="3"?3:2;
          tx=x.k==="3"?S+[" hits a three from the "," knocks down a three from the "," buries a three from the "][(pi+j)%3]+x.wh+".":{dunk:S+(e.fast?" finishes the break with a dunk.":[" throws it down."," dunks it."][pi%2]),layup:S+(e.fast?" lays it in on the break.":[" gets to the rim and lays it in."," finishes at the basket."," scores inside."][pi%3]),hook:S+" scores with a hook shot.",floater:S+" drops in a floater.",mid:S+" makes "+(x.ft===8||x.ft===11||x.ft===18?"an ":"a ")+x.ft+"-foot jumper."}[x.ty];
          if(x.a)tx+=" "+nm(G,P.o,x.a)+[" gets the assist."," with the pass."," found the open man."][(pi+2*j)%3];
          if(x.an===1){p++;tx+=" He\u2019s fouled and makes the free throw too."}else if(x.an===2)tx+=" He\u2019s fouled, but misses the free throw.";
          bn=x.an===1?"And one":x.k==="3"?"Three":x.ty==="dunk"?"Dunk":""}
        else if(x.b){tx=nm(G,D,x.b)+" blocks "+S+(x.k==="3"?"\u2019s three.":"."),bn="Blocked"}
        else tx=S+(x.k==="3"?" misses a three from the "+x.wh+".":{dunk:" can\u2019t finish at the rim.",layup:" can\u2019t finish at the rim"+fb+".",hook:" misses a hook shot.",floater:" misses a floater.",mid:" misses from "+x.ft+" feet."}[x.ty])}
      else if(x.k==="ft"){f=x.s.reduce(function(a,b){return a+b},0);p=f;tx=S+" is fouled and "+(x.s.length===1?(f?"makes the free throw.":"misses the free throw."):f===2?"makes both free throws.":f?"makes one of two free throws.":"misses both free throws.")}
      else if(x.k==="to"){tx=x.st?nm(G,D,x.st)+[" steals it from "+S+"."," picks off a pass from "+S+"."," strips "+S+"."][(pi+j)%3]:S+[" throws it out of bounds."," is called for an offensive foul."," loses the ball."," is called for traveling."][(pi+j)%4];if(x.st)bn="Steal"}
      else tx="The "+G.T[P.o].name+" let the shot clock run out.";
      if((x.k==="2"||x.k==="3"||x.k==="ft")&&(!x.mk||x.an===2)&&(x.k!=="ft"||!x.s[x.s.length-1]))
        tx+=x.r?" "+nm(G,x.lk?P.o:D,x.r)+(x.lk?" gets it back for the "+G.T[P.o].name+".":" has the rebound."):x.lk?" It goes out, "+G.T[P.o].name+" ball.":" It goes out of bounds.";
      sc[P.o]+=p;e.pts=p;e.so=P.o;if(p){run[P.o]+=p;run[D]=0}e.run=p&&run[P.o]>=8?run[P.o]:0;
      var now=sc[0]-sc[1],late=q>=G.per-1&&e.ck2<=120,lc=p&&now*was<=0&&now!==was&&now!==0;
      if(p&&e.ck2<=1&&x.mk){bn="At the buzzer";e.hot=1}else if(lc&&late){bn="Lead change";e.hot=1}else if(p&&late&&now===0){bn="Tie game";e.hot=1}else if(e.run>=10&&p)bn=e.run+"\u20130 run";
      e.tx=tx;e.bn=bn;add(e);
      e.big=!!(e.hot||e.run>=10||Math.abs(e.dw)>.055||late&&p&&Math.abs(now)<=6||x.ty==="dunk"&&x.mk&&e.fast||x.an===1);prev=e});
    var nx=G.Q[pi+1];if(!nx||nx.q!==q){var fin=!nx;prev=add({k:"end",q:q,ck:0,ck2:0,o:P.o,fl:P.fl,fin:fin,big:true,bn:fin?"Final":q===G.per/2-1?"Halftime":q>=G.per-1?"Overtime":"End of the "+ord(q+1),tx:fin?"That\u2019s the game.":q>=G.per-1?"It\u2019s tied. We\u2019re going to "+(q>=G.per?"another overtime.":"overtime."):q===G.per/2-1?"That\u2019s the half.":"That\u2019s the end of the "+per(q)+"."})}});
  G.sc=sc;G.ot=Math.max(0,nQ-G.per+1);
}
/* box score after the first n moments */
function upTo(G,n){
  var B=G.T.map(function(T){var m={};T.box.forEach(function(l){m[l[0]]=[l[0],0,0,0,0,0,0,0,0,0,0,0,0,0]});return m}),ad=function(t,id,k,v){var l=id&&B[t][id];if(l)l[k]+=v},Q=[];
  for(var i=0;i<n&&i<G.E.length;i++){var e=G.E[i],o=e.o,d=1-o;if(e.k==="end"||e.k==="tip")continue;
    [0,1].forEach(function(t){e.fl[t].forEach(function(id){ad(t,id,1,e.ck-e.ck2)})});(Q[e.q]=Q[e.q]||[0,0])[o]+=e.pts;ad(o,e.p,2,e.pts);
    if(e.k==="2"||e.k==="3"){ad(o,e.p,9,1);if(e.k==="3")ad(o,e.p,11,1);if(e.mk){ad(o,e.p,8,1);if(e.k==="3")ad(o,e.p,10,1);ad(o,e.a,4,1)}else ad(d,e.b,6,1);if(e.an){ad(o,e.p,13,1);if(e.an===1)ad(o,e.p,12,1)}}
    if(e.k==="ft"){ad(o,e.p,13,e.s.length);ad(o,e.p,12,e.pts)}if(e.k==="to"){ad(o,e.p,7,1);ad(d,e.st,5,1)}if(e.r)ad(e.lk?o:d,e.r,3,1)}
  return{L:G.T.map(function(T,t){return T.box.map(function(l){return B[t][l[0]]})}),Q:Q};
}
/* the finished game's lines: the box score it came from, or the new count when you called plays */
function lines(G){
  if(!G.ch)return G.T.map(function(T){return T.box});
  return upTo(G,G.E.length).L.map(function(L,t){var s=0;L.forEach(function(l){s+=l[1]});var tot=(G.per*G.len+300*G.ot)/60*5,left=tot;L=L.map(function(l){l=l.slice(0,G.T[t].box[0].length>13?14:13);l[1]=Math.round(l[1]/s*tot);left-=l[1];return l});for(var i=0;left&&i<60;i++){var x=L[i%5];x[1]+=left>0?1:-1;left+=left>0?-1:1}return L});
}

/* ---------- calling plays ---------- */
var PLAYS=[["pnr","Pick and roll","A screen up top. Good for almost anyone.",{two:.72,s2:-.012,s3:-.015,to:0}],["iso","Isolation","Clear out and go one on one.",{two:.7,s2:-.035,s3:-.04,to:-.03}],["post","Post up","Back him down near the basket.",{two:1,s2:-.015,s3:0,to:.01}],
  ["three","Get a three","Run a shooter off screens.",{two:.05,s2:0,s3:-.03,to:0}],["cut","Cut to the rim","Pass, move and look for a layup.",{two:.92,s2:.01,s3:-.03,to:.03}],["push","Push the pace","Attack before they set up. More layups, more turnovers.",{two:.66,s2:.01,s3:-.02,to:.035}]];
var LOOKS={man:["They\u2019re playing man to man.",{}],drop:["Their big man is dropping back to protect the rim.",{three:.055,pnr:.02,cut:-.06,post:-.02}],sw:["They\u2019re switching every screen.",{post:.075,iso:.05,pnr:-.045,three:-.02}],zone:["They\u2019re in a zone.",{three:.045,cut:.02,iso:-.06,post:-.03}],press:["They\u2019re pressing full court.",{push:.075,cut:.045,iso:-.035,post:-.02}]};
function look(G,pi){var ks=Object.keys(LOOKS);return ks[hash(G.c.seed+"look"+pi)%ks.length]}
function lift(k,l){return LOOKS[l][1][k]||0}
/* the defense learns: the same play over and over works less and less */
function stale(G,k){return(G.said||[]).slice(-5).filter(function(x){return x===k}).length}
/* one trip, drawn from the two teams' skills and the call */
function trip(G,P,k,id){
  var r=G.r,o=P.o,d=1-o,fl=P.fl,pl=G.T[o].pl,opp=G.T[d].pl,sk=function(L,i,j){var p=L[i];return p&&p.k?p.k[j]:p?p.o:72},avg=function(L,ids,j){return ids.reduce(function(s,i){return s+sk(L,i,j)},0)/5},c=k?PLAYS.filter(function(p){return p[0]===k})[0][3]:{two:.6,s2:0,s3:0,to:0},lf=k?lift(k,look(G,G.Q.indexOf(P)))*1.25-Math.max(0,stale(G,k)-2)*.04-(id?Math.max(0,(G.fed||[]).slice(-6).filter(function(x){return x===id}).length-2)*.025:0)+.02:0,D=avg(opp,fl[d],4),ev=[];
  function by(ids,w){var s=0,a=ids.map(function(i){var x=Math.max(.01,w(i));s+=x;return x}),u=r()*s;for(var i=0;i<ids.length;i++){u-=a[i];if(u<=0)return ids[i]}return ids[0]}
  for(var n=0;n<5;n++){
    var S=n===0&&id&&r()<.86?id:by(fl[o],function(i){return Math.pow(Math.max(1,sk(pl,i,0)+sk(pl,i,1)-90),1.6)}),x={p:S,o:o,fl:[fl[0].slice(),fl[1].slice()]},u=r();ev.push(x);
    if(u<clamp(.125+(n?-.05:c.to)-(sk(pl,S,2)-70)*.001,.03,.25)){x.k="to";if(r()<.58)x.st=by(fl[d],function(i){return Math.pow(Math.max(1,sk(opp,i,4)-45),1.4)});break}
    if(r()<(n?.12:.085)){var pf=clamp(.6+(sk(pl,S,1)-50)*.006,.5,.93);x.k="ft";x.s=[r()<pf?1:0,r()<pf?1:0];if(x.s[1])break}
    else{var two=n||r()<(c.two>.95||c.two<.1?c.two:clamp(c.two-(sk(pl,S,1)-sk(pl,S,0))*.006,.1,.97));x.k=two?"2":"3";if(!n&&k)x.set=k==="post"?"post":k==="iso"&&two&&r()<.45?"mid":k==="three"&&r()<.4?"corner":"";if(k==="push"&&!n&&two)x.fast=1;
      var m=two?.535+(sk(pl,S,0)-74)*.0055-(D-72)*.005+c.s2+lf+(n?.03:0):.352+(sk(pl,S,1)-74)*.0045-(D-72)*.003+c.s3+lf;x.mk=r()<clamp(m,.12,.86)?1:0;
      if(x.mk){if(two&&r()<.06)x.an=r()<.76?1:2;if(r()<(two?.5:.82)&&k!=="iso")x.a=by(fl[o].filter(function(i){return i!==S}),function(i){return Math.pow(Math.max(1,sk(pl,i,2)-40),2)});if(x.an!==2)break}
      else if(r()<(two?.1:.02))x.b=by(fl[d],function(i){return Math.pow(Math.max(1,sk(opp,i,4)-45),1.5)*(1+rank((opp[i]||{}).g))})}
    var kp=r()<.25+(avg(pl,fl[o],3)-avg(opp,fl[d],3))*.006&&n<4;if(kp)x.lk=1;x.r=by(fl[kp?o:d],function(i){return Math.pow(Math.max(1,sk(kp?pl:opp,i,3)-35),2)});if(!kp)break}
  return ev;
}
/* put a drawn trip into the game. A tie after regulation means overtime, anything else ends it */
function redo(G,pi,k,id){
  var P=G.Q[pi];P.ev=trip(G,P,k,id);(G.said=G.said||[]).push(k);(G.fed=G.fed||[]).push(id);G.ch=1;settle(G);
}
function settle(G){
  G.more=G.more||G.Q.filter(function(P){return P.q>=G.per});
  for(var q=G.per-1;q<G.per+8;q++){
    var s=[0,0];G.Q=G.Q.filter(function(P){return P.q<=q});G.Q.forEach(function(P){P.ev.forEach(function(x){s[P.o]+=x.k==="ft"?x.s.reduce(function(a,b){return a+b},0):x.mk?(x.k==="3"?3:2)+(x.an===1?1:0):0})});
    if(s[0]!==s[1])break;
    var nx=G.more.filter(function(P){return P.q===q+1});
    if(!nx.length){for(var i=0;i<21;i++){var P={o:i%2,q:q+1,fl:[G.st[0],G.st[1]]};P.ev=trip(G,P);nx.push(P)}G.more=G.more.concat(nx)}
    G.Q=G.Q.concat(nx)}
  G.Q.forEach(function(P){if(P.a==null)P.w=0});for(q=G.per;q<G.per+9;q++)if(G.Q.some(function(P){return P.q===q&&P.a==null}))clock(G,q);
  tell(G);
}
/* is this moment yours to call? */
function asks(G,j){
  var e=G.E[j];if(V.c.mine==null||V.c.mine<0||V.over||CALL==="none"||!e||e.k==="end"||e.k==="tip"||e.j||e.o!==V.c.mine||G.Q[e.P].called)return false;
  if(CALL==="all")return true;var pv=G.E[j-1],m=Math.abs(pv.sc[0]-pv.sc[1]);return e.q>=G.per-1&&e.ck<=300&&m<=9||e.ck<=30;
}

/* ---------- the floor: x runs 0 to 94 along the sideline, z from the far one (0) to the near one (50). Home shoots to the right ---------- */
function cam(W,H){var top=H*.2,S=Math.max(W/76,H*.0232),N=H-10,F=S*88;return{W:W,H:H,S:S,F:F,top:top,hc:(N-top)/(S-F/138),N:N,x:47}}
function pt(C,x,z,h){var f=C.F/(138-z);return[C.W/2+(x-C.x)*f,C.N-C.hc*(C.S-f)-(h||0)*f,f]}
function hoop(o){return o===0?88.75:5.25}
function at(o,d,z){return[o===0?88.75-d:5.25+d,z]}
var SPOTS=[[27,25],[20,43],[20,7],[2.5,47],[2.5,3],[13,34],[13,16],[4,33],[4,17],[24,35],[24,15]];
/* set up the ten players and the steps of one moment */
function scene(e,G,pv){
  var o=e.o,d=1-o,r=rng(G.c.seed+"s"+e.i),f={e:e,o:o,t:0,si:0,st:0,P:[],b:{x:47,z:25,h:4},S:[],who:null,over:false};
  [0,1].forEach(function(t){e.fl[t].slice().sort(function(a,b){var p=G.T[t].pl;return rank((p[a]||{}).g)-rank((p[b]||{}).g)||e.fl[t].indexOf(a)-e.fl[t].indexOf(b)}).forEach(function(id,i){
    var p=G.T[t].pl[id]||{n:"Player",g:"SF",o:70},w=at(o,t===o?SPOTS[i][0]:SPOTS[i][0]*.7,t===o?SPOTS[i][1]:25+(SPOTS[i][1]-25)*.7);
    f.P.push({t:t,id:id,q:p,i:i,x:w[0],z:w[1],tx:w[0],tz:w[1],v:21,a:i*1.7,j:0,fc:o===0?1:-1})})});
  var O=f.P.filter(function(p){return p.t===o}),X=f.P.filter(function(p){return p.t===d});
  // carry on from where everyone stood
  if(pv){var free=pv.P.slice();f.P.forEach(function(p){var k=free.filter(function(q){return q.id===p.id&&q.t===p.t})[0];if(k){free.splice(free.indexOf(k),1);p.x=k.x;p.z=k.z;p.fc=k.fc;p.ok=1}});f.P.forEach(function(p){if(p.ok)return;var k=free.filter(function(q){return q.t===p.t})[0];if(k){free.splice(free.indexOf(k),1);p.x=k.x;p.z=k.z}});f.b=Object.assign({},pv.b)}
  else if(e.k!=="tip"&&!e.j)f.P.forEach(function(p){p.x=o===0?p.x-38:p.x+38});
  function man(id){return f.P.filter(function(p){return p.id===id})[0]}
  function step(dur,on,up,off){f.S.push({d:dur,on:on,up:up,off:off})}
  function go(p,w,v){p.tx=w[0];p.tz=w[1];if(v)p.v=v}
  function hold(p){f.b.p=p;f.who=p}
  function pass(b,a){step(.36,function(s){s.a=a||f.b.p;s.x=f.b.x;s.z=f.b.z;f.b.p=null;f.who=b},function(s,u){f.b.x=s.x+(b.x-s.x)*u;f.b.z=s.z+(b.z-s.z)*u;f.b.h=4.5+Math.sin(u*Math.PI)*1.6},function(){hold(b)})}
  function wait(p,max){step(max,null,function(s,u){if(Math.abs(p.x-p.tx)+Math.abs(p.z-p.tz)<1.6)s.x=1})}
  function rest(t){step(t)}
  function loose(p,x,z){step(.5,function(s){s.x=f.b.x;s.z=f.b.z;s.h=f.b.h;f.b.p=null;if(p){p.ov=[x,z];p.v=26;f.who=p}},function(s,u){var ex=p?p.x:x,ez=p?p.z:z;f.b.x=s.x+(ex-s.x)*u;f.b.z=s.z+(ez-s.z)*u;f.b.h=s.h+((p?7:0)-s.h)*u+Math.sin(u*Math.PI)*4;if(p&&u>.4)p.j=Math.sin((u-.4)/.6*Math.PI)*2},function(){if(p){p.j=0;hold(p)}})}
  function fly(p,ok,free){var hx=hoop(o);
    if(!free&&e.ty==="dunk"&&(ok||!e.b)){step(.42,function(s){s.x=p.x;s.z=p.z;f.b.p=null;f.who=p;p.ov=null},function(s,u){p.x=p.tx=s.x+(hx-(o===0?1.6:-1.6)-s.x)*u;p.z=p.tz=s.z+(25-s.z)*u;p.j=Math.sin(Math.min(1,u*.75)*Math.PI)*3.6;p.up=1;f.b.x=p.x+(hx-p.x)*u;f.b.z=p.z;f.b.h=8+p.j},function(){p.j=0;p.up=0});return}
    step(.26,function(){f.who=p;p.v=21;p.tx=p.x;p.tz=p.z},function(s,u){p.up=1;p.j=free?0:Math.sin(u*Math.PI/2)*1.8;f.b.x=p.x;f.b.z=p.z;f.b.h=6.5+p.j+u;f.b.free=1});
    step(0,function(s){var L=Math.hypot(hx-p.x,25-p.z);s.d=.5+L*.014;s.x=f.b.x;s.z=f.b.z;s.h=f.b.h;s.k=3+L*.27;f.b.p=null;f.b.free=0},function(s,u){f.b.x=s.x+(hx-s.x)*u;f.b.z=s.z+(25-s.z)*u;f.b.h=s.h+(10.2-s.h)*u+Math.sin(u*Math.PI)*s.k;p.j=Math.max(0,1.8-u*5);p.up=u<.6},function(){p.j=0;p.up=0})}
  function through(){step(.34,function(){f.net=.5},function(s,u){f.b.x=hoop(o);f.b.z=25;f.b.h=10-u*9.4})}
  function rim(){step(.16,function(){f.rim=.3},function(s,u){f.b.h=10.3+u*1.6})}
  function board(){var t=e.lk?o:d,p=e.r&&man(e.r),w=at(o,3+r()*8,16+r()*18);if(p)loose(p,w[0],w[1]);else loose(null,at(o,-6,r()<.5?10:40)[0],r()<.5?10:40);if(p)rest(.25)}
  function line(p){f.ft=1;step(.95,function(){hold(p);go(p,at(o,13.75,25),30);var L=[[2.5,34],[2.5,16],[6.5,34],[6.5,16],[10,34],[10,16],[27,33],[27,17],[31,25]],k=0;X.slice().reverse().concat(O.slice().reverse().filter(function(q){return q!==p})).sort(function(a,b){return 0}).forEach(function(q){q.ov=at(o,L[k][0],L[k][1]);q.v=30;k++})});wait(p,.8)}
  function tries(p,L){L.forEach(function(ok,i){step(.34,function(){hold(p)});fly(p,ok,1);if(ok)through();else rim();if(i<L.length-1){step(.3,null,function(s,u){f.b.h=Math.max(1,f.b.h-.2)},function(){hold(p)})}})}

  if(e.k==="end"){O.concat(X).forEach(function(p,i){go(p,[47+(p.t===0?14:-14)+(i%5-2)*3.4,43+(i%2)*4],16)});f.b.p=O[0];step(e.fin?1.4:1.1);return f}
  if(e.k==="tip"){var J=[O[4],X[4]];f.P.forEach(function(p){var a=p.i*1.45+(p.t?.7:0);var w=[47+Math.cos(a)*11,25+Math.sin(a)*11];p.x=p.tx=w[0];p.z=p.tz=w[1];p.ov=w});J.forEach(function(p){p.x=p.tx=47+(p.t===0?-1.6:1.6);p.z=p.tz=25;p.ov=[p.x,25]});f.b={x:47,z:25,h:4};f.fix=1;
    step(.5);step(.6,null,function(s,u){f.b.h=4+Math.sin(u*Math.PI/2)*9;J.forEach(function(p){p.j=u>.45?(u-.45)*6:0;p.up=u>.4})},function(){J.forEach(function(p){p.up=0;p.j=0})});step(.5,function(s){s.h=f.b.h},function(s,u){f.b.x=47+(O[0].x-47)*u;f.b.z=25+(O[0].z-25)*u;f.b.h=s.h+(4-s.h)*u},function(){hold(O[0])});rest(.3);return f}

  var S=man(e.p),A=e.a&&man(e.a),fast=!!e.fast,H=O.filter(function(p){return p!==S&&p!==A})[0];if(A&&r()<.6)H=A;if(!S)S=O[Math.floor(r()*5)];if(e.k==="sc"||e.k==="set")H=O[0];
  // everyone else spreads out away from the shot
  var spot=e.at?at(o,e.at[0],e.at[1]):at(o,17+r()*8,12+r()*26),used=[spot],SP2=SPOTS.map(function(s){return at(o,s[0],s[1])});
  O.forEach(function(p){if(p===S&&e.at)return;var b=null,bs=-1;SP2.forEach(function(w,k){var m=1e9;used.forEach(function(u){m=Math.min(m,Math.hypot(u[0]-w[0],u[1]-w[1]))});var big=p.i>=3,z=Math.min(m,17)+(big&&(k===7||k===8||k===5||k===6)?4:0)+(p===H&&(k===0||k>=9)?9:0)+r()*3-(!big&&(k===7||k===8)?5:0);if(z>bs){bs=z;b=w}});used.push(b);p.sp=b});
  var back=e.j>0;
  if(back){var hv=f.b.p&&man(f.b.p.id);hold(hv&&hv.t===o?hv:O[4]);H=f.b.p;O.forEach(function(p){if(p!==H&&p.sp)go(p,p.sp)});rest(.35)}
  else{step(fast?.35:.5,function(){var n=fast?(A||S):H,bx=f.b;hold(n);O.forEach(function(p){if(p===S&&e.at&&!fast)go(p,at(o,Math.min(24,e.at[0]+9),clamp(e.at[1]+(e.at[1]<25?6:-6),5,45)),33);else if(p===S&&fast)go(p,spot,36);else go(p,p.sp||spot,fast?36:33)});X.forEach(function(p){p.v=fast?29:33})});
    H=fast?(A||S):H;if(!fast){wait(H,1.7);step(.2,function(){f.P.forEach(function(p){p.v=21})})}else step(.75)}
  var held=H,ps=fast||back?0:Math.floor(r()*2.4);
  if(e.k!=="sc"&&e.k!=="set")for(var i=0;i<ps;i++){var L=O.filter(function(p){return p!==held&&p!==S&&p!==A});if(!L.length)break;held=L[Math.floor(r()*L.length)];pass(held);rest(.28)}
  if(e.k==="set"){rest(1.3);return f}
  if(e.k==="sc"){for(i=0;i<3;i++){held=O[(i+1)%5];pass(held);rest(.3)}rest(.3);return f}
  if(e.k==="to"){
    if(held!==S){pass(S);}step(.45,function(){go(S,spot,19)});
    if(e.st){var D=man(e.st);step(.3,function(){D.v=30;D.ov=[S.x,S.z]},function(){D.ov=[S.x,S.z]});loose(D,0,0);f.S[f.S.length-1].d=.24;step(.75,function(){D.ov=null;D.run=1;go(D,[hoop(d)+(d===0?-12:12),25],30)})}
    else loose(null,S.x+(o===0?4:-4),r()<.5?-4:54);
    rest(.2);return f}
  if(e.k==="ft"){if(held!==S)pass(S);step(.5,function(){go(S,at(o,3,25),24)});step(.3,function(){f.who=S;f.wh=.5},function(s,u){S.j=Math.sin(u*Math.PI)*2},function(){S.j=0});line(S);tries(S,e.s);if(!e.s[e.s.length-1])board();rest(.2);return f}
  // the shot
  if(A){if(held!==A)pass(A);step(.4,function(){go(A,[A.x+(hoop(o)-A.x)*.2,A.z+(25-A.z)*.2],17);go(S,spot,27)});wait(S,1);pass(S)}
  else{if(held!==S)pass(S);step(.25,function(){go(S,spot,23)});wait(S,1.3)}
  var bl=e.b&&man(e.b);if(bl)step(.12,function(){bl.v=32;bl.ov=[S.x+(o===0?1.6:-1.6),S.z]});
  if(bl){step(.24,function(){f.who=S},function(s,u){bl.ov=[S.x+(o===0?1.8:-1.8),S.z];S.up=bl.up=1;S.j=Math.sin(u*Math.PI/2)*1.8;bl.j=S.j*1.3;f.b.x=S.x;f.b.z=S.z;f.b.h=7+S.j;f.b.free=1},function(){f.b.free=0});step(.22,function(s){f.who=bl;f.b.p=null;s.x=f.b.x;s.z=f.b.z},function(s,u){f.b.x=s.x+(o===0?-6:6)*u;f.b.z=s.z+(s.z<25?4:-4)*u;f.b.h=9-u*3;S.j=1.8*(1-u);bl.j=2.3*(1-u)},function(){S.j=bl.j=0;S.up=bl.up=0;bl.ov=null})}
  else{fly(S,e.mk);if(e.mk){if(e.ty==="dunk")f.S[f.S.length-1].big=1;through()}else rim()}
  if(e.an){line(S);tries(S,[e.an===1?1:0]);if(e.an===2)board()}
  else if(!e.mk)board();
  rest(.15);return f;
}
function stepf(f,dt){
  f.t+=dt;if(f.net)f.net=Math.max(0,f.net-dt);if(f.rim)f.rim=Math.max(0,f.rim-dt);if(f.wh)f.wh=Math.max(0,f.wh-dt);
  var o=f.o,hx=hoop(o),b=f.b,O=f.P.filter(function(p){return p.t===o});
  // defenders stay between their man and the basket
  if(!f.fix&&f.e.k!=="end")f.P.forEach(function(p){if(p.t===o)return;if(p.ov){p.tx=p.ov[0];p.tz=p.ov[1];return}if(p.run)return;var m=O[p.i],dx=hx-m.x,dz=25-m.z,L=Math.hypot(dx,dz)||1,g=b.p===m?3.4:Math.min(L*.42,8);if(L>31)g=L-24;g=Math.min(g,Math.max(0,L-1.5));p.tx=m.x+dx/L*g;p.tz=m.z+dz/L*g});
  O.forEach(function(p){if(p.ov){p.tx=p.ov[0];p.tz=p.ov[1]}});
  // nobody stands inside somebody else
  f.P.forEach(function(p){var dx=p.tx-p.x,dz=p.tz-p.z,L=Math.hypot(dx,dz),v=p.v*dt*Math.min(1,.25+L/5);p.mv=L>.6;if(L<=v||L<.05){p.x=p.tx;p.z=p.tz}else{p.x+=dx/L*v;p.z+=dz/L*v}if(p.mv){p.a+=dt*p.v*.55;if(Math.abs(dx)>.5)p.fc=dx>0?1:-1}else p.fc=p.t===o?(hx>p.x?1:-1):(b.x>p.x?1:-1)});
  for(var i=0;i<10;i++)for(var j=i+1;j<10;j++){var p=f.P[i],q=f.P[j],ex=q.x-p.x,ez=q.z-p.z,M=Math.hypot(ex,ez);if(M<2.1&&M>.01){var s=(2.1-M)/2*Math.min(1,dt*9);p.x-=ex/M*s;p.z-=ez/M*s;q.x+=ex/M*s;q.z+=ez/M*s}}
  var S=f.S[f.si];if(!S){f.over=true;tie();return}
  if(!S.in){S.in=1;f.st=0;if(S.on)S.on(S)}
  f.st+=dt;var u=S.d?Math.min(1,f.st/S.d):1;if(S.up)S.up(S,u);if(u>=1||S.x===1){if(S.off)S.off(S);f.si++}
  tie();
  function tie(){var p=b.p;if(p&&!b.free){var w=p.x+p.fc*1.3;b.x+=(w-b.x)*Math.min(1,dt*22);b.z+=(p.z+.4-b.z)*Math.min(1,dt*22);if(Math.abs(b.x-p.x)>4){b.x=w;b.z=p.z}b.h=p.mv?Math.abs(Math.sin(f.t*9))*3:3.6}}
}

function draw(cv,f,C,G,fx){
  var x=cv.getContext("2d"),W=C.W,H=C.H,T=G.T,hm=T[0];x.setTransform(cv.dpr,0,0,cv.dpr,0,0);
  function poly(a,c){x.fillStyle=c;x.beginPath();a.forEach(function(p,i){var s=pt(C,p[0],p[1],p[2]);if(i)x.lineTo(s[0],s[1]);else x.moveTo(s[0],s[1])});x.closePath();x.fill()}
  function line(a,w,c,shut){x.strokeStyle=c;x.lineWidth=w;x.beginPath();a.forEach(function(p,i){var s=pt(C,p[0],p[1],p[2]);if(i)x.lineTo(s[0],s[1]);else x.moveTo(s[0],s[1])});if(shut)x.closePath();x.stroke()}
  function arc(cx,R,a0,a1,rz){var o=[];for(var i=0;i<=28;i++){var a=a0+(a1-a0)*i/28;o.push([cx+R*Math.cos(a),25+(rz||R)*Math.sin(a)])}return o}
  x.fillStyle="#090d13";x.fillRect(0,0,W,H);
  if(!C.crowd){var c=C.crowd=document.createElement("canvas");c.width=Math.ceil(W*1.6);c.height=Math.ceil(C.top+4);var k=c.getContext("2d"),r=rng("crowd"),cl=[hm.c1,hm.c1,hm.c2,"#c9d2dd","#5a6675",T[1].c1];k.fillStyle="#0c1118";k.fillRect(0,0,c.width,c.height);for(var yy=4;yy<c.height-9;yy+=6)for(var xx=0;xx<c.width;xx+=6){if(r()<.18)continue;k.globalAlpha=.25+.5*yy/c.height*r();k.fillStyle=cl[Math.floor(r()*cl.length)];k.beginPath();k.arc(xx+r()*3,yy+r()*2,1.9,0,7);k.fill()}k.globalAlpha=1;k.fillStyle=hm.c1;k.fillRect(0,c.height-10,c.width,10);k.fillStyle=hm.c2;k.fillRect(0,c.height-11,c.width,1.5)}
  x.drawImage(C.crowd,-W*.3-(C.x-47)*C.S*.3,0);
  if(fx.cheer>0)for(var ci=0;ci<16;ci++){x.fillStyle="rgba(255,255,255,"+.75*Math.random()+")";x.beginPath();x.arc(Math.random()*W,Math.random()*(C.top-10),1.7,0,7);x.fill()}
  poly([[-30,-3],[124,-3],[124,56],[-30,56]],"#20262e");poly([[-9,-3],[103,-3],[103,56],[-9,56]],hm.c1);
  poly([[0,0],[94,0],[94,50],[0,50]],"#c68d50");
  for(var i=0;i<25;i+=2)poly([[0,i*2],[94,i*2],[94,i*2+2],[0,i*2+2]],"#cb9457");
  var wl="rgba(255,255,255,.85)",A=G.arc,cz=A>22.5?22:21.65;
  [0,1].forEach(function(o){var s=o===0?-1:1,b=o===0?94:0,hx=hoop(o);poly([[b,17],[b+s*19,17],[b+s*19,33],[b,33]],hm.c1);line([[b,17],[b+s*19,17],[b+s*19,33],[b,33]],1.6,wl);
    line(arc(b+s*19,6,0,Math.PI*2),1.5,wl);var w=Math.asin(Math.min(1,cz/A)),dir=o===0?Math.PI:0;line([[b,25-cz]].concat(arc(hx,A,dir-w*(o===0?-1:1),dir+w*(o===0?-1:1)),[[b,25+cz]]),2,wl);line(arc(hx,4,dir-1.57,dir+1.57),1.3,wl)});
  line([[47,0],[47,50]],1.8,wl);line(arc(47,6,0,Math.PI*2),1.8,wl);line([[0,0],[94,0],[94,50],[0,50]],2.6,wl,true);
  if(C.logo){var a=pt(C,47,25),b=pt(C,48,25),t=pt(C,47,24);x.save();x.transform(b[0]-a[0],0,0,a[1]-t[1],a[0],a[1]);x.globalAlpha=.85;x.drawImage(C.logo,-5.2,-5.2,10.4,10.4);x.restore()}
  x.save();x.textAlign="center";x.textBaseline="middle";x.fillStyle=ink(hm.c1);x.globalAlpha=.9;[[-4.6,-1],[98.6,1]].forEach(function(z){var a=pt(C,z[0],25),b=pt(C,z[0]+1,25),t=pt(C,z[0],24);x.save();x.transform(b[0]-a[0],0,0,a[1]-t[1],a[0],a[1]);x.rotate(z[1]*Math.PI/2);x.font='700 6px "Barlow Condensed","Arial Narrow",sans-serif';x.fillText(hm.name.toUpperCase(),0,.3,44);x.restore()});x.restore();
  // baskets are drawn in between the players behind them and in front of them
  function basket(o){var s=o===0?1:-1,hx=hoop(o),bx=hx+s*1.5,g=f.o===o;line([[bx+s*5,25,0],[bx+s*5,25,9],[bx+s*.3,25,11]],Math.max(2,C.S*.35),"#3b4654");
    poly([[bx,22,9.5],[bx,28,9.5],[bx,28,13.2],[bx,22,13.2]],"rgba(235,242,250,.42)");line([[bx,22,9.5],[bx,28,9.5],[bx,28,13.2],[bx,22,13.2]],1.6,"#fff",true);line([[bx,24,10.3],[bx,26,10.3],[bx,26,11.8],[bx,24,11.8]],1.1,"#fff",true);
    var a=pt(C,hx,25,10),R=a[2]*.85,sw=g&&f.net?Math.sin(f.net*20)*R*.25:0;x.strokeStyle="rgba(255,255,255,.8)";x.lineWidth=.9;x.beginPath();for(var i=-2;i<=2;i++){x.moveTo(a[0]+i*R*.5,a[1]);x.lineTo(a[0]+i*R*.28+sw,a[1]+R*1.7)}x.stroke();x.strokeStyle="#ff6a2b";x.lineWidth=Math.max(2,a[2]*.2);x.beginPath();x.ellipse(a[0],a[1]+(g&&f.rim?1:0),R,R*.36,0,0,7);x.stroke()}
  var Z=f.P.slice().sort(function(a,b){return a.z-b.z}),done=false,B=f.b,wh=f.who;
  Z.forEach(function(p){if(!done&&p.z>25){basket(0);basket(1);done=true}body(p)});if(!done){basket(0);basket(1)}
  function body(p){
    var s=pt(C,p.x,p.z),hg=.95+rank(p.q.g)*.037,k=s[2]*2.3*hg,t=T[p.t],home=p.t===0,j=home?t.c1:"#f3f5f8",tr=home?(near(t.c2,t.c1)<1.4?"#e6eaf0":t.c2):t.c1,sk="#b79c86",y=s[1]-p.j*s[2];if(s[0]<-30||s[0]>W+30)return;
    x.fillStyle="rgba(0,0,0,.32)";x.beginPath();x.ellipse(s[0],s[1],k*.75,k*.24,0,0,7);x.fill();
    if(wh===p){x.strokeStyle="#fff";x.lineWidth=2;x.beginPath();x.ellipse(s[0],s[1],k*1.05,k*.38,0,0,7);x.stroke()}
    var sw=p.mv?Math.sin(p.a)*k*.42:k*.22;x.lineCap="round";x.strokeStyle=sk;x.lineWidth=Math.max(1.5,k*.26);x.beginPath();x.moveTo(s[0]-k*.12,y-k*.8);x.lineTo(s[0]-sw,y);x.moveTo(s[0]+k*.12,y-k*.8);x.lineTo(s[0]+sw,y);x.stroke();
    var guard=p.t!==f.o&&!f.ft&&B.p&&Math.abs(B.p.x-p.x)+Math.abs(B.p.z-p.z)<9;x.lineWidth=Math.max(1.3,k*.2);x.beginPath();
    if(p.up){x.moveTo(s[0]-k*.35,y-k*1.75);x.lineTo(s[0]+p.fc*k*.25,y-k*2.9);x.moveTo(s[0]+k*.35,y-k*1.75);x.lineTo(s[0]+p.fc*k*.45,y-k*2.9)}
    else if(guard){x.moveTo(s[0]-k*.35,y-k*1.7);x.lineTo(s[0]-k*1.05,y-k*1.75);x.moveTo(s[0]+k*.35,y-k*1.7);x.lineTo(s[0]+k*1.05,y-k*1.75)}
    else{x.moveTo(s[0]-k*.4,y-k*1.7);x.lineTo(s[0]-k*.62-sw*.3,y-k*1.05);x.moveTo(s[0]+k*.4,y-k*1.7);x.lineTo(s[0]+k*.62+sw*.3,y-k*1.05)}x.stroke();
    x.fillStyle=tr;x.beginPath();x.ellipse(s[0],y-k*.88,k*.44,k*.3,0,0,7);x.fill();
    x.fillStyle=j;x.strokeStyle="rgba(0,0,0,.45)";x.lineWidth=.7;x.beginPath();x.ellipse(s[0],y-k*1.4,k*.48,k*.6,0,0,7);x.fill();x.stroke();x.strokeStyle=tr;x.lineWidth=Math.max(1,k*.1);x.beginPath();x.moveTo(s[0]-k*.3,y-k*1.83);x.quadraticCurveTo(s[0],y-k*1.6,s[0]+k*.3,y-k*1.83);x.stroke();
    x.fillStyle=sk;x.strokeStyle="rgba(0,0,0,.45)";x.lineWidth=.7;x.beginPath();x.arc(s[0]+p.fc*k*.06,y-k*2.22,k*.32,0,7);x.fill();x.stroke()}
  if(f.e.k!=="end"){var g0=pt(C,B.x,B.z),b0=pt(C,B.x,B.z,B.h),R=Math.max(3.2,b0[2]*.52);x.fillStyle="rgba(0,0,0,.35)";x.beginPath();x.ellipse(g0[0],g0[1],R*.8,R*.3,0,0,7);x.fill();x.fillStyle="#e8762b";x.strokeStyle="#5a2a0c";x.lineWidth=1;x.beginPath();x.arc(b0[0],b0[1],R,0,7);x.fill();x.stroke();x.beginPath();x.moveTo(b0[0]-R,b0[1]);x.lineTo(b0[0]+R,b0[1]);x.moveTo(b0[0],b0[1]-R);x.lineTo(b0[0],b0[1]+R);x.lineWidth=.7;x.stroke()}
  if(f.wh){x.font='700 '+(W<520?16:20)+'px "Barlow Condensed","Arial Narrow",sans-serif';x.textAlign="center";x.fillStyle="#ffd166";var fq=wh?pt(C,wh.x,wh.z,11):[W/2,40];x.fillText("FOUL",fq[0],fq[1])}
  if(wh&&f.e.k!=="end"){var c1=pt(C,wh.x,wh.z),kk=c1[2]*2.3,nmx=last(wh.q.n);x.font='700 '+(W<520?14:16)+'px "Barlow Condensed","Arial Narrow",sans-serif';x.textAlign="center";x.textBaseline="middle";var tw=x.measureText(nmx).width+12,lx=clamp(c1[0],tw/2+4,W-tw/2-4),ly=c1[1]-wh.j*c1[2]-kk*(wh.up?3.7:3.2);x.fillStyle="rgba(6,8,12,.82)";x.beginPath();if(x.roundRect)x.roundRect(lx-tw/2,ly-10,tw,20,5);else x.rect(lx-tw/2,ly-10,tw,20);x.fill();x.fillStyle="#fff";x.fillText(nmx,lx,ly+.5)}
  if(fx.conf>0){var ct=T[fx.cs],k2=2.2-fx.conf;for(i=0;i<110;i++){var h2=hash("c"+i),a1=h2%1000/1000,b1=(h2>>>10)%1000/1000;x.fillStyle=[ct.c1,ct.c2,"#fff"][i%3];x.save();x.translate(a1*W+Math.sin(k2*4+i)*8,-20+k2*(H*.45+b1*H*.5)-b1*60);x.rotate(k2*6+i);x.fillRect(-3,-2,6,4);x.restore()}}
}

/* ---------- the window ---------- */
var root,el;
function $(q){return el.querySelector(q)}
function perN(G,q){return q>=G.per?(q>G.per?q-G.per+1:"")+"OT":G.per===2?ord(q+1)+" half":ord(q+1)}
function perS(G,q){return q>=G.per?(q>G.per?q-G.per+1:"")+"OT":String(q+1)}
function img(t){return t.img?'<img src="'+esc(t.img)+'" alt="" onerror="this.remove()">':""}
function rk(t){return t.rk?'<small class="cs-rk">'+esc(t.rk)+"</small> ":""}
function team(o,sc){var t=V.G.T[o];return'<span class="cs-tm'+(o?"":" hm")+'" style="--t:'+t.c1+";--ti:"+ink(t.c1)+'">'+img(t)+"<b>"+rk(t)+esc(t.ab)+'</b><i class="cs-po"><span class="cs-vh">has the ball</span></i><em>'+sc+"</em></span>"}
function open(c){
  if(V)cancelAnimationFrame(V.raf);
  if(!root){root=document.createElement("dialog");root.id="courtside";root.setAttribute("aria-labelledby","cs-h");el=document.createElement("div");el.className="cs";root.appendChild(el);document.body.appendChild(root);wire()}
  var G=build(c);V={c:c,G:G,v:c.v||"pre",i:c.v==="done"?G.E.length-1:-1,play:false,mode:"full",tab:"box",hold:0,f:null,last:0,sh:-9,fx:{cheer:0,conf:0,cs:0},over:c.v==="done",from:document.activeElement,rm:matchMedia("(prefers-reduced-motion:reduce)").matches};
  if(!root.open)root.showModal();document.documentElement.style.overflow="hidden";paint();var b=$(".pri");if(b)b.focus({preventScroll:true});
}
/* the result counts from here on */
function count(){if(V.over)return;V.over=true;V.ask=null;var G=V.G;if(V.c.done)V.c.done(G.ch?{sc:G.sc.slice(),ot:G.ot,box:lines(G)}:null)}
function shut(){
  var c=V.c,f=V.from;cancelAnimationFrame(V.raf);if(document.fullscreenElement)document.exitFullscreen().catch(function(){});V=null;root.close();el.innerHTML="";document.documentElement.style.overflow="";
  if(f&&f.isConnected)f.focus({preventScroll:true});if(c.close)c.close();
}
function quit(){var f=V.c.cancel;shut();if(f)f()}
function calls(){return V.c.mine!=null&&V.c.mine>=0&&!V.over}
function callBar(){return'<div class="cs-cm"><span id="cs-cml">You call</span><span class="cs-sp" role="group" aria-labelledby="cs-cml">'+[["none","Nothing"],["big","Big moments"],["all","Every trip"]].map(function(c){return'<button type="button" data-cm="'+c[0]+'" aria-pressed="'+(CALL===c[0])+'">'+c[1]+"</button>"}).join("")+"</span></div>"}
function callTx(){return CALL==="none"?"Sit back and watch. Your coach calls the game, and you can take over at any point.":CALL==="all"?"You call the play every time your team has the ball. What you call decides the game.":"You call the plays late in close games and at the end of each period, and your coach calls the rest."}
function paint(){
  var G=V.G,sc=V.i<0?[0,0]:G.E[V.i].sc,pre=V.v==="pre",hd='<header class="cs-h"><div class="cs-sb">'+team(1,pre?"":sc[1])+'<span class="cs-ck"><b></b><small></small></span>'+team(0,pre?"":sc[0])+'</div><button type="button" data-cs="fs" class="cs-x"></button><button type="button" data-cs="close" class="cs-x" aria-label="Close the game"><span aria-hidden="true">\u00d7</span></button></header><h2 id="cs-h" class="cs-vh">'+esc(V.c.title||"Game")+", "+esc(G.T[1].name)+" at "+esc(G.T[0].name)+"</h2>";
  el.className="cs is-"+V.v+(V.fs?" is-fs":"");
  if(pre)el.innerHTML=hd+preHTML();
  else if(V.v==="done"){el.innerHTML=hd+'<div class="cs-m"><div class="cs-l">'+doneHTML()+'<div class="cs-wp"></div></div><div class="cs-r">'+tabs()+"</div></div>";chart();pane()}
  else{el.innerHTML=hd+'<div class="cs-m"><div class="cs-l"><div class="cs-f"><canvas aria-hidden="true"></canvas><div class="cs-nm" hidden></div><i class="cs-rg" hidden></i><div class="cs-bn" hidden></div></div><p class="cs-tx" aria-live="polite"></p><div class="cs-call" hidden></div><div class="cs-c"><button type="button" class="pri" data-cs="play"></button><button type="button" data-cs="back" aria-label="Rewind to the last play">Last play</button><button type="button" data-cs="next">Next play</button><button type="button" data-cs="score">Next score</button><span class="cs-sp" role="group" aria-label="Speed">'+[1,2,4].map(function(v){return'<button type="button" data-sp="'+v+'" aria-pressed="'+(SP===v)+'">'+v+"\u00d7</button>"}).join("")+'</span><label class="cs-hl"><input type="checkbox" data-key'+(V.mode==="key"?" checked":"")+'> Skip the small plays</label><button type="button" class="lnkb" data-cs="end">Skip to the final</button>'+(calls()?callBar():"")+'</div><div class="cs-wp"></div></div><div class="cs-r">'+tabs()+"</div></div>";size();btn();chart();pane()}
  fsBtn();bar();
}
function best(T){return T.box.slice().sort(function(a,b){var x=T.pl[a[0]],y=T.pl[b[0]];return(y?y.o:0)-(x?x.o:0)}).slice(0,3).map(function(l){return T.pl[l[0]]}).filter(Boolean)}
function preHTML(){
  var G=V.G,p=Math.round(100*G.wp0),fv=p>=50?0:1,card=function(o){var t=G.T[o];return'<section style="--t:'+t.c1+";--t2:"+t.c2+";--ti:"+ink(t.c1)+'"><header>'+img(t)+"<h3>"+rk(t)+esc(t.name)+"</h3><p>"+esc(t.rec||"")+(t.rec?" \u00b7 ":"")+(V.c.neutral?"Neutral floor":o?"Away":"Home")+"</p></header><ul>"+best(t).map(function(q){return"<li><b>"+esc(q.n)+"</b> <small>"+q.g+" \u00b7 "+q.o+"</small></li>"}).join("")+"</ul>"+(t.note?"<p><small>"+esc(t.note)+"</small></p>":"")+"</section>"};
  return'<div class="cs-pre"><p class="cs-k">'+esc(V.c.title||"")+'</p><div class="cs-v">'+card(1)+"<i>"+(V.c.neutral?"vs":"at")+"</i>"+card(0)+'</div><p class="cs-k">'+(p>45&&p<55?"This one is a coin flip.":"The "+esc(G.T[fv].name)+" are favored, with a "+(fv?100-p:p)+"% chance to win.")+"</p>"+(calls()?callBar()+'<div class="cs-go"><button type="button" class="pri" data-cs="full">Start the game</button><button type="button" data-cs="key">Watch the big plays</button><button type="button" data-cs="end">Just show me the final</button></div><p class="cs-k cs-n">'+callTx()+'</p><button type="button" class="lnkb" data-cs="leave0">Go back without playing</button>':'<div class="cs-go"><button type="button" class="pri" data-cs="full">Watch the whole game</button><button type="button" data-cs="key">Watch the big plays</button><button type="button" data-cs="end">Just show me the final</button></div>')+"</div>"}
function gs(l){return l[2]+.4*l[8]-.7*l[9]+.5*l[3]+.7*l[4]+l[5]+.7*l[6]-l[7]}
function headline(G){
  var sc=G.sc,W=sc[0]>sc[1]?0:1,m=Math.abs(sc[0]-sc[1]),w="The "+G.T[W].name,l="the "+G.T[1-W].name,low=1;G.E.forEach(function(e){low=Math.min(low,W?1-e.wp:e.wp)});var ls=G.E.filter(function(e){return e.hot&&e.pts&&e.so===W}).pop();
  if(G.ot)return w+" outlast "+l+" in "+(G.ot>1?G.ot+" overtimes":"overtime");if(ls&&m<=3)return w+" win it in the final minutes";if(low<.1)return w+" storm back to beat "+l;if((W?1-G.wp0:G.wp0)<.33)return w+" pull the upset over "+l;if(m>=22)return w+" run away from "+l;if(m<=4)return w+" survive "+l;return w+" beat "+l}
function doneHTML(){
  var G=V.G,W=G.sc[0]>G.sc[1]?0:1,L=lines(G),b=L[W].slice().sort(function(a,b){return gs(b)-gs(a)})[0],p=G.T[W].pl[b[0]],tp=G.E.filter(function(e){return e.p&&(e.dw>0)===(W===0)}).sort(function(a,b){var f=function(e){return Math.abs(e.dw)*(1-.65*Math.min(1,e.left/(G.per*G.len)))};return f(b)-f(a)})[0];
  return'<div class="cs-dn"><h3>'+esc(headline(G))+"</h3>"+(p?"<p><b>Player of the game:</b> "+esc(p.n)+" <span>("+b[2]+" points, "+b[3]+" rebounds, "+b[4]+" assists)</span></p>":"")+(tp?"<p><b>Turning point:</b> "+esc(tp.tx)+" <span>("+perN(G,tp.q)+" "+mmss(tp.ck2)+')</span> <button type="button" class="lnkb" data-j="'+tp.i+'">Watch it</button></p>':"")+'<div class="cs-go"><button type="button" class="pri" data-cs="close">'+esc(V.c.back||"Back to the season")+'</button><button type="button" data-cs="full">Watch from the tip</button><button type="button" data-cs="key">Watch the big plays</button></div>'+score()+stats()+"</div>"}
function score(){var G=V.G,n=V.v==="done"?G.E.length:V.i+1,U=upTo(G,n).Q,now=V.i<0?0:G.E[Math.min(V.i,G.E.length-1)].q,c=Math.max(G.per,now+1),sc=V.i<0?[0,0]:G.E[V.i].sc,h=[];for(var i=0;i<c;i++)h.push(i);
  return'<table class="cs-ls" aria-label="Score by period"><thead><tr><th></th>'+h.map(function(i){return'<th scope="col">'+perS(G,i)+"</th>"}).join("")+'<th scope="col">T</th></tr></thead><tbody>'+[1,0].map(function(o){return'<tr><th scope="row">'+esc(G.T[o].ab)+"</th>"+h.map(function(i){return"<td>"+(i<=now&&(V.i>=0||i===0)?(U[i]||[0,0])[o]:"")+"</td>"}).join("")+"<td><b>"+sc[o]+"</b></td></tr>"}).join("")+"</tbody></table>"}
function sums(){var G=V.G,L=V.v==="done"?lines(G):upTo(G,V.i+1).L;return L.map(function(T){return T.reduce(function(s,l){for(var i=1;i<l.length;i++)s[i]=(s[i]||0)+l[i];return s},[0])})}
function stats(){var G=V.G,S=sums(),pc=function(a,b){return a+" of "+b+(b?" <small>"+Math.round(100*a/b)+"%</small>":"")},row=function(l,f){return"<tr><td>"+f(S[1])+'</td><th scope="row">'+l+"</th><td>"+f(S[0])+"</td></tr>"};
  return'<table class="cs-ts" aria-label="Team stats"><thead><tr><th scope="col">'+esc(G.T[1].ab)+'</th><td></td><th scope="col">'+esc(G.T[0].ab)+"</th></tr></thead><tbody>"+row("Shooting",function(s){return pc(s[8]||0,s[9]||0)})+row("Threes",function(s){return pc(s[10]||0,s[11]||0)})+row("Free throws made",function(s){return s[12]||0})+row("Rebounds",function(s){return s[3]||0})+row("Assists",function(s){return s[4]||0})+row("Steals",function(s){return s[5]||0})+row("Blocks",function(s){return s[6]||0})+row("Turnovers",function(s){return s[7]||0})+"</tbody></table>"}
function tabs(){return'<div class="cs-tb" role="group" aria-label="Game details">'+[["box","Box score"],["plays","Plays"],["team","Team stats"]].map(function(t){return'<button type="button" data-t="'+t[0]+'" aria-pressed="'+(V.tab===t[0])+'">'+t[1]+"</button>"}).join("")+'</div><div class="cs-p" tabindex="0" role="region" aria-label="Details"></div>'}
function pane(){var p=$(".cs-p");if(!p)return;var y=p.scrollTop;p.innerHTML=V.tab==="box"?boxT():V.tab==="plays"?feed():(V.v==="live"?score():"")+stats();p.scrollTop=V.tab==="plays"&&V.v==="live"?0:y}
function boxT(){
  var G=V.G,done=V.v==="done",L=done?lines(G):upTo(G,V.i+1).L,on=done?null:(V.act||G.E[Math.max(0,V.i)]).fl,os=V.c.mine===1||V.c.me===1?[1,0]:V.c.mine===0||V.c.me===0?[0,1]:[1,0];
  return(done?"":score())+os.map(function(o){var T=G.T[o];return"<h3>"+img(T)+rk(T)+esc(T.name)+'</h3><table class="cs-bt"><thead><tr><th scope="col">Player</th>'+["Min","Pts","Reb","Ast","FG","3P","FT","Stl","Blk","TO"].map(function(x){return'<th scope="col">'+x+"</th>"}).join("")+"</tr></thead><tbody>"+L[o].map(function(l,i){var p=T.pl[l[0]]||{n:"Player",g:""},mn=done?l[1]:Math.round(l[1]/60);
    return'<tr class="'+(i===4?"cut":"")+(on&&on[o].indexOf(l[0])>=0?" on":"")+'"><td>'+esc(p.n.replace(/^(\S)\S*\s/,"$1. "))+" <small>"+p.g+"</small></td><td>"+mn+"</td><td><b>"+l[2]+"</b></td><td>"+l[3]+"</td><td>"+l[4]+"</td><td>"+l[8]+"\u2013"+l[9]+"</td><td>"+l[10]+"\u2013"+l[11]+"</td><td>"+l[12]+"</td><td>"+l[5]+"</td><td>"+l[6]+"</td><td>"+l[7]+"</td></tr>"}).join("")+"</tbody></table>"}).join("")+(done?"":'<p class="cs-sm">Bright names are on the floor.</p>')}
function feed(){
  var G=V.G,E=G.E,n=V.v==="done"?E.length-1:V.i,h="";if(n<0)return'<p class="cs-sm">Plays show up here as they happen.</p>';
  for(var i=n;i>=0;i--){var e=E[i];h+='<li class="'+(e.pts?"pt":"")+'"><small>'+perN(G,e.q)+" "+mmss(e.ck2)+(e.k==="end"?"":" \u00b7 "+esc(G.T[e.o].ab))+"</small><span>"+esc(e.tx)+"</span>"+(e.pts?"<b>"+esc(G.T[1].ab)+" "+e.sc[1]+", "+esc(G.T[0].ab)+" "+e.sc[0]+"</b>":"")+(e.k!=="end"?'<button type="button" class="lnkb" data-j="'+i+'" aria-label="Watch this play">Watch</button>':"")+"</li>"}
  return'<ol class="cs-fd">'+h+"</ol>"}
/* win chance: one line, home side up. Point at it to read a moment, click to watch from there */
function chart(){
  var w=$(".cs-wp");if(!w)return;var G=V.G,E=G.E,done=V.v==="done",n=done?E.length-1:V.i,reg=G.per*G.len,ox=n>=0?Math.max(0,E[n].q-G.per+1):0,full=reg+300*ox,X=function(e){return(e.q<G.per?reg-e.left:reg+300*(e.q-G.per+1)-e.ck2)/full*600},Y=function(v){return 6+(1-v)*108},p=[[0,Y(G.wp0)]];
  for(var i=0;i<=n;i++)p.push([X(E[i]),Y(E[i].wp)]);var v=n<0?G.wp0:E[n].wp,ld=v>=.5?0:1,pc=Math.min(99,Math.round(100*(ld?1-v:v)));V.cx=p;
  w.innerHTML='<p class="cs-wt"><b>Win chance</b> <span>'+(done?"Click the line to watch from there.":esc(G.T[ld].ab)+" "+pc+"%")+'</span></p><div class="cs-wc"><small class="t">'+esc(G.T[0].ab)+'</small><small class="b">'+esc(G.T[1].ab)+'</small><svg viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label="Win chance over the game"><path class="m" d="M0 60H600"/>'+Array.apply(null,Array(G.per-1+ox)).map(function(_,q){return'<path class="q" d="M'+Math.min(reg,(q+1)*G.len)/full*600+' 0V120"/>'}).join("")+'<path class="l" d="M'+p.map(function(a){return a[0].toFixed(1)+" "+a[1].toFixed(1)}).join("L")+'"/></svg><i class="cs-hr" hidden></i><span class="cs-tt" hidden></span></div>';
}
function onChart(ev){var b=ev.target.closest&&ev.target.closest(".cs-wc");if(!b||!V||!V.cx)return-1;var r=b.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width*600,k=-1,bd=1e9;V.cx.forEach(function(a,i){var d=Math.abs(a[0]-x);if(i&&d<bd){bd=d;k=i-1}});return k}
function bar(){
  var G=V.G,E=G.E,e=V.i<0?null:E[V.i],ck=$(".cs-ck"),em=el.querySelectorAll(".cs-tm em"),po=el.querySelectorAll(".cs-po"),pre=V.v==="pre",dn=V.v==="done";if(pre){ck.innerHTML="<b>"+esc(V.c.title||"")+"</b>";return}
  em[0].textContent=e?e.sc[1]:0;em[1].textContent=e?e.sc[0]:0;if(dn){po[0].hidden=po[1].hidden=true;ck.innerHTML="<b>Final"+(G.ot?", "+(G.ot>1?G.ot:"")+"OT":"")+"</b><small>"+esc(V.c.title||"")+"</small>";return}
  var c=V.act||V.ask||E[V.i+1]||e,stop=e&&e.k==="end"&&!V.act&&!V.ask;ck.innerHTML=stop?"<b>"+e.bn+"</b>":"<b>"+perN(G,c.q)+" "+mmss(c.ck)+"</b><small>"+(e&&e.run?esc(G.T[e.so].ab)+" on a "+e.run+"\u20130 run":"")+"</small>";
  po[0].hidden=stop||c.o!==1;po[1].hidden=stop||c.o!==0}
function btn(){["next","score"].forEach(function(k){var b=$("[data-cs="+k+"]");if(b)b.setAttribute("aria-disabled",!!V.ask)});var b=$("[data-cs=play]");if(b)b.textContent=V.play?"Pause":V.i<0&&!V.act?"Play":"Resume";b=$("[data-cs=back]");if(b)b.setAttribute("aria-disabled",before()<0)}
function say(t){var p=$(".cs-tx");if(p&&p.textContent!==t)p.textContent=t}
function ban(e){var b=$(".cs-bn");if(!b)return;if(!e||!e.bn){b.hidden=true;return}var o=e.pts?e.so:e.b||e.st?1-e.o:e.o,t=V.G.T[o],z=e.hot||e.k==="end";b.hidden=false;b.className="cs-bn"+(z?" big":"");b.style.cssText=e.k==="end"?"--t:#151c26;--ti:#fff":"--t:"+t.c1+";--ti:"+ink(t.c1);b.innerHTML="<b>"+e.bn+"</b>"}
function size(){
  var cv=$("canvas");if(!cv)return;var bx=cv.parentNode,W=Math.max(280,bx.clientWidth),H=V.fs?Math.max(120,bx.clientHeight):Math.round(Math.min(W*.86,Math.max(230,Math.min(470,innerHeight*(innerWidth<900?.42:.52))))),r=Math.min(2,devicePixelRatio||1);cv.width=W*r;cv.height=H*r;cv.style.height=H+"px";cv.dpr=r;
  var old=V.C;V.C=cam(W,H);if(old){V.C.x=old.x;V.C.logo=old.logo}else{var u=V.G.T[0].img;if(u){var im=new Image();im.onload=function(){if(V&&V.C){V.C.logo=im;show()}};im.src=u}}
  if(!V.f){V.f=scene(V.G.E[Math.max(0,V.i)],V.G,null);V.C.x=aim(V.f)}show()}
function show(){var cv=V&&$("canvas");if(!cv||!V.C||!V.f)return;draw(cv,V.f,V.C,V.G,V.fx);if(PT)tip()}
function aim(f){var half=V.C.W/V.C.S/2,b=f.b.x,x=f.e.k==="tip"||f.e.k==="end"?47:b*.55+hoop(f.o)*.45;return half>=47?47:clamp(x,half-7,101-half)}
function start(j){
  var E=V.G.E;if(j>=E.length){count();V.v="done";V.play=false;V.act=null;paint();var b=$(".cs-dn .pri");if(b)b.focus({preventScroll:true});return}
  var e=E[j];V.i=j-1;V.act=e;V.hold=0;var pv=j===V.sh+1?V.f:null;V.sh=j;unask();V.f=scene(e,V.G,pv);ban(null);bar();btn();if(!pv)V.C.x=aim(V.f);
  if(e.k==="end"){while(!V.f.over)stepf(V.f,.05);show();land()}}
function land(){
  var e=V.act;V.act=null;V.i=e.i;say(e.tx);ban(e);bar();chart();pane();
  if(!V.rm){if(e.hot){V.fx.cheer=1.6;V.fx.cs=e.so}else if(e.pts>=3||e.b||e.ty==="dunk"&&e.mk)V.fx.cheer=.7;if(e.fin){V.fx.conf=2.2;V.fx.cs=V.G.sc[0]>V.G.sc[1]?0:1}}
  V.hold=e.k==="end"?2.4:e.hot?2:e.pts?.75+e.tx.length*.009:.45+e.tx.length*.008;btn()}
function before(){var E=V.G.E,j=V.i;while(j>=0&&(E[j].k==="end"||V.mode==="key"&&!E[j].big))j--;return j}
/* the next moment to show, or -1 when it is yours to call */
function after(){var G=V.G,j=V.i+1;for(;;j++){if(j>=G.E.length)return j;if(asks(G,j)){V.i=j-1;return-1}if(V.mode!=="key"||G.E[j].big||j>=G.E.length-1)return j}}
function go(){var i=V.i,j=after();if(j>=0){start(j);return}V.act=null;if(V.i!==i){bar();chart();pane()}ask()}
function tick(ts){
  if(!V||V.v!=="live")return;V.raf=requestAnimationFrame(tick);var dt=Math.min(.05,(ts-(V.last||ts))/1000);V.last=ts;if(document.hidden)return;var fx=V.fx,run=V.play||V.one||V.ask;fx.cheer=Math.max(0,fx.cheer-dt);fx.conf=Math.max(0,fx.conf-dt);
  if(!run&&!fx.cheer&&!fx.conf)return;
  if(run){var d=dt*SP;
    if(V.ask){if(!V.f.over)stepf(V.f,Math.min(.034,dt*1.6))}
    else if(V.act){var n=Math.max(1,Math.ceil(d/.034));for(var k=0;k<n&&!V.f.over;k++)stepf(V.f,d/n);if(V.f.over)land()}
    else if(V.hold>0){V.hold-=d;if(V.hold<=0&&V.one){V.one=0;btn()}}
    else if(V.play)go();
    if(!V||V.v!=="live")return}
  V.C.x+=(aim(V.f)-V.C.x)*Math.min(1,dt*(2.6+SP));show()}
/* your call: the teams line up and wait */
function ask(){
  var G=V.G,j=V.i+1,e=G.E[j],s={k:"set",o:e.o,i:j,q:e.q,ck:e.ck,ck2:e.ck,fl:e.fl,tx:"",P:e.P,j:0},pv=V.sh===j-1?V.f:null;V.ask=s;V.hold=0;V.one=0;V.f=scene(s,G,pv);if(!pv)V.C.x=aim(V.f);ban(null);bar();btn();callBox(1)}
function callBox(fo){
  var w=$(".cs-call"),A=V.ask;if(!w)return;el.classList.toggle("is-ask",!!A);w.hidden=!A;$(".cs-tx").hidden=!!A;if(!A){w.innerHTML="";return}
  var G=V.G,T=G.T[A.o],e=V.i<0?{sc:[0,0]}:G.E[V.i],m=e.sc[A.o]-e.sc[1-A.o],l,b=function(k,t,d){return'<button type="button" data-c="'+k+'"><b>'+t+"</b><small>"+d+"</small></button>"};
  if(!A.call)l=PLAYS.map(function(p){return b("p:"+p[0],p[1],stale(G,p[0])>2?"They\u2019ve seen this a lot and are ready for it.":p[2])}).join("");
  else{var L=upTo(G,V.i+1).L[A.o],ix={post:0,three:1,pnr:2,cut:0,iso:0,push:0}[A.call];l=A.fl[A.o].map(function(id){return T.pl[id]&&{id:id,p:T.pl[id]}}).filter(Boolean).sort(function(a,b){return fits(b.p,A.call)-fits(a.p,A.call)}).map(function(x){var s=L.filter(function(l){return l[0]===x.id})[0]||[];return b("w:"+x.id,esc(x.p.n),x.p.g+" \u00b7 "+(x.p.k?"inside "+x.p.k[0]+", three "+x.p.k[1]:"rated "+x.p.o)+" \u00b7 "+(s[2]||0)+" pts, "+(s[8]||0)+" of "+(s[9]||0))}).join("")}
  w.innerHTML='<p class="cs-q"><b>'+(A.call?PLAYS.filter(function(p){return p[0]===A.call})[0][1]+" for\u2026":"Your ball")+"</b> <span>"+mmss(A.ck)+" left in the "+(A.q>=G.per?"overtime":G.per===2?ord(A.q+1)+" half":ord(A.q+1)+" quarter")+", "+(m?(m>0?"up ":"down ")+Math.abs(m):"tied")+'</span></p><p class="cs-lk">'+(A.call?"Pick who gets the shot.":LOOKS[look(G,A.P)][0])+'</p><div class="cs-cs" role="group" aria-label="'+(A.call?"Pick a player":"Pick a play")+'">'+l+'</div><div class="cs-cx">'+(A.call?'<button type="button" class="lnkb" data-c="back">Back to the plays</button>':"")+'<button type="button" class="lnkb" data-c="-">Let the coach call it</button></div>';
  if(fo){var f=w.querySelector("[data-c]");if(f)f.focus({preventScroll:true});if(innerWidth<900&&!V.fs)w.scrollIntoView({block:"nearest"})}}
function fits(p,k){var s=p.k||[p.o,p.o,p.o,p.o,p.o];return k==="three"?s[1]:k==="post"?s[0]+rank(p.g)*3:k==="cut"?s[0]:(s[0]+s[1])/2+(k==="pnr"?s[2]*.2:0)}
function pickCall(k){
  var A=V.ask,G=V.G;if(!A)return;if(k==="back"){A.call="";callBox(1);return}if(k.slice(0,2)==="p:"){A.call=k.slice(2);callBox(1);return}
  G.Q[A.P].called=1;if(k!=="-"){var id=A.fl[A.o].filter(function(i){return String(i)===k.slice(2)})[0];redo(G,A.P,A.call,id)}
  var j=V.i+1;unask();V.one=V.play?0:1;V.sh=j-1;start(j);var b=$("[data-cs=play]");if(b)b.focus({preventScroll:true})}
function unask(){if(V.ask){V.ask=null;callBox()}}
function setCall(v){CALL=v;try{localStorage.setItem("court-call",v)}catch(e){}[].forEach.call(el.querySelectorAll("[data-cm]"),function(b){b.setAttribute("aria-pressed",b.dataset.cm===v)});var n=$(".cs-n");if(n)n.textContent=callTx();if(V.ask&&!asks(V.G,V.i+1))pickCall("-")}
function full(on){V.fs=on;el.classList.toggle("is-fs",on);var d=document;if(on&&el.requestFullscreen&&!d.fullscreenElement)el.requestFullscreen().catch(function(){});else if(!on&&d.fullscreenElement)d.exitFullscreen().catch(function(){});fsBtn();fit()}
function fsBtn(){var b=$("[data-cs=fs]");if(b){b.setAttribute("aria-label",V.fs?"Exit full screen":"Full screen");b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(V.fs?"M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5":"M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5")+'"/></svg>'}}
function fit(){if(V&&V.v==="live"&&V.C)size()}
function run(mode,j){V.v="live";if(mode)V.mode=mode;V.i=j==null?-1:j-1;V.act=null;V.ask=null;V.f=null;V.C=null;V.sh=-9;V.hold=0;V.fx.conf=V.fx.cheer=0;V.play=j==null;V.one=j==null?0:1;V.last=0;cancelAnimationFrame(V.raf);paint();if(j==null)go();else start(j);btn();V.raf=requestAnimationFrame(tick);var b=$("[data-cs=play]");if(b)b.focus({preventScroll:true})}
function leave(on){var w=$(".cs-lv");if(on&&!w){w=document.createElement("div");w.className="cs-lv";w.setAttribute("role","alertdialog");w.setAttribute("aria-label","Leave the game?");w.innerHTML='<p><b>Leave the game?</b> Your coach will finish it and the final score will count.</p><button type="button" class="pri" data-cs="stay">Keep watching</button><button type="button" data-cs="leave">Leave</button>';$(".cs-h").after(w);w.querySelector(".pri").focus()}else if(!on&&w)w.remove();fit()}
function act(a){
  if(a==="leave0"){quit();return}if(a==="stay"){leave(0);return}if(a==="leave"){count();shut();return}if(a==="fs"){full(!V.fs);return}
  if(a==="close"){if(V.v==="live"&&!V.over&&calls()){V.play=false;btn();leave(1);return}if(V.v==="pre"){quit();return}count();shut();return}
  if(a==="full"||a==="key"){run(a);return}
  if(a==="end"){leave(0);count();cancelAnimationFrame(V.raf);V.v="done";V.act=null;V.play=false;V.i=V.G.E.length-1;paint();$(".cs-dn .pri").focus({preventScroll:true});return}
  if(a==="play"){V.play=!V.play;V.one=0;btn();return}
  if(V.ask&&(a==="next"||a==="score"))return;
  if(a==="next"){if(V.act)land();V.fx.conf=V.fx.cheer=0;V.one=V.play?0:1;go();return}
  if(a==="back"){var p=before();if(p<0)return;V.one=V.play?0:1;V.act=null;V.fx.conf=V.fx.cheer=0;start(p);chart();pane();btn();return}
  if(a==="score"){var j=V.i+1+(V.act?1:0),E=V.G.E;V.act=null;while(j<E.length-1&&!E[j].pts){if(asks(V.G,j)){V.i=j-1;go();return}j++}if(asks(V.G,j)){V.i=j-1;go();return}V.one=V.play?0:1;start(j)}}
/* the name of the player under the pointer. It follows him while the play runs */
function tip(){
  var n=$(".cs-nm"),f=V&&V.f,C=V&&V.C,cv=$("canvas"),hit=null,bd=1e9;if(!n||!f||!C||!cv)return;var ring=n.nextSibling;
  if(PT){var b=cv.getBoundingClientRect(),mx=PT[0]-b.left,my=PT[1]-b.top;f.P.forEach(function(p){var a=pt(C,p.x,p.z),k=a[2]*2.3,dx=Math.abs(mx-a[0]),dy=Math.abs(my-(a[1]-k*1.25)),d=dx+dy*.6;if(dx<Math.max(12,k*.95)&&dy<Math.max(16,k*1.6)&&d<bd){bd=d;hit=[p,a,k]}})}
  n.hidden=ring.hidden=!hit;cv.style.cursor=hit?"help":"";if(!hit)return;var p=hit[0],a=hit[1],k=hit[2],t=V.G.T[p.t],L=upTo(V.G,V.i+1).L[p.t].filter(function(l){return l[0]===p.id})[0],s="<b>"+esc(p.q.n)+"</b> "+esc(t.ab)+" "+p.q.g+(L?" \u00b7 "+L[2]+" pts, "+L[3]+" reb, "+L[4]+" ast":"");
  if(n.dataset.k!==s){n.dataset.k=s;n.innerHTML=s;n.style.borderColor=near(t.c1,"#06080c")<1.6?t.c2:t.c1}
  var w=n.offsetWidth/2+4,y=a[1]-k*3-n.offsetHeight;n.style.left=clamp(a[0],w,Math.max(w,C.W-w))+"px";n.style.top=(y<2?a[1]+k*.4:y)+"px";ring.style.cssText="left:"+a[0]+"px;top:"+a[1]+"px;width:"+k*2.3+"px;height:"+k*.9+"px"}
function wire(){
  root.addEventListener("click",function(ev){
    if(!V)return;ev.stopPropagation();var q=function(s){return ev.target.closest("["+s+"]")},b;
    if(b=q("data-cs"))return act(b.dataset.cs);if(b=q("data-c"))return pickCall(b.dataset.c);if(b=q("data-cm"))return setCall(b.dataset.cm);
    if(b=q("data-sp")){SP=+b.dataset.sp;try{localStorage.setItem("court-speed",SP)}catch(e){}[].forEach.call(el.querySelectorAll("[data-sp]"),function(x){x.setAttribute("aria-pressed",x===b)});return}
    if(b=q("data-t")){V.tab=b.dataset.t;[].forEach.call(el.querySelectorAll("[data-t]"),function(x){x.setAttribute("aria-pressed",x===b)});pane();$(".cs-p").scrollTop=0;return}
    if(b=q("data-j")){run(0,+b.dataset.j);return}
    var k=onChart(ev);if(k>=0)run(0,Math.max(0,V.G.E[k].k==="end"?k-1:k))});
  root.addEventListener("change",function(ev){if(V&&ev.target.hasAttribute("data-key"))V.mode=ev.target.checked?"key":"full"});
  ["pointermove","pointerdown"].forEach(function(n){root.addEventListener(n,function(ev){if(!V||V.v!=="live")return;var on=ev.target.tagName==="CANVAS";if(!on&&!PT)return;PT=on?[ev.clientX,ev.clientY]:null;tip()})});
  root.addEventListener("pointerleave",function(ev){if(PT&&ev.pointerType!=="touch"){PT=null;if(V)tip()}});
  root.addEventListener("pointermove",function(ev){if(!V)return;var k=onChart(ev),t=$(".cs-tt"),l=$(".cs-hr");if(!t)return;if(k<0){t.hidden=l.hidden=true;return}var G=V.G,e=G.E[k],p=V.cx[k+1][0]/6,v=e.wp>=.5?0:1;t.hidden=l.hidden=false;l.style.left=p+"%";t.style.left=clamp(p,18,82)+"%";t.textContent=perN(G,e.q)+" "+mmss(e.ck2)+" \u00b7 "+G.T[1].ab+" "+e.sc[1]+", "+G.T[0].ab+" "+e.sc[0]+" \u00b7 "+G.T[v].ab+" "+Math.round(100*(v?1-e.wp:e.wp))+"%"});
  document.addEventListener("keydown",function(ev){if(!V)return;
    if(ev.key==="Escape"){ev.preventDefault();ev.stopImmediatePropagation();if($(".cs-lv"))leave(0);else if(V.fs)full(false);else act("close");return}
    if((ev.key==="f"||ev.key==="F")&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey){ev.preventDefault();full(!V.fs);return}
    if(V.v!=="live"||/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName))return;
    if(ev.key===" "&&ev.target.tagName!=="BUTTON"){ev.preventDefault();act("play")}else if(ev.key==="ArrowRight"){ev.preventDefault();act("next")}else if(ev.key==="ArrowLeft"){ev.preventDefault();act("back")}},true);
  root.addEventListener("cancel",function(ev){ev.preventDefault()});
  document.addEventListener("fullscreenchange",function(){if(V&&!document.fullscreenElement&&V.fs)full(false);else fit()});window.addEventListener("resize",fit);
}
var api={look:look,open:open,build:build,upTo:upTo,lines:lines,redo:redo,trip:trip,state:function(){return V}};
if(typeof module!=="undefined")module.exports=api;else window.COURTSIDE=api;
})();
