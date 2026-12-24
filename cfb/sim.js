/* One college football game, played snap by snap.
   Every game in the country goes through this, so the scores, the box scores and the season stats always agree.
   A side is {t, name, ab, u: unit ratings, p: players by position (best first), style}. It knows nothing about the league.
   With log on it also keeps every snap as an event the game screen can draw: who had the ball, who made the stop, the call,
   the clock and the stats it added. Words and other trimmings use a second stream of chance, so a game comes out the same
   with the log on or off, and a finished game can be played again from its seed and the calls made in it. */
(function(root){
"use strict";
/* Rating points that make one step of difference. EA's ratings sit close together, so small gaps count */
var SC=6.6;
function gauss(r){return Math.sqrt(-2*Math.log(1-r()*.99999))*Math.cos(6.2832*r())}
function clamp(v,a,b){return v<a?a:v>b?b:v}
function pick(l,w,r){var s=0,i;for(i=0;i<l.length;i++)s+=w(l[i],i);s*=r();for(i=0;i<l.length;i++){s-=w(l[i],i);if(s<=0)return l[i]}return l[l.length-1]}
function mean(l,n,w){var s=0,k=0;for(var i=0;i<n;i++){var p=l[i],x=w?w[i]:1;s+=(p?p.o:45)*x;k+=x}return s/k}
/* Unit ratings from the eleven who play. P is {position: [players, best first]} */
function units(P){
  var g=function(k){return P[k]||[]},qb=mean(g("QB"),1),rb=mean(g("RB"),2,[.7,.3]),wr=mean(g("WR"),3,[.42,.33,.25]),te=mean(g("TE"),1),t=mean(g("T"),2),io=mean(g("IOL"),3),
    ed=mean(g("EDGE"),3,[.42,.38,.2]),dl=mean(g("IDL"),3,[.4,.38,.22]),lb=mean(g("LB"),3,[.42,.36,.22]),cb=mean(g("CB"),3,[.4,.36,.24]),s=mean(g("S"),2);
  return {po:.42*qb+.26*wr+.07*te+.14*t+.11*io,ro:.32*rb+.3*io+.22*t+.12*te+.04*qb,pd:.33*cb+.22*s+.27*ed+.09*dl+.09*lb,rd:.36*dl+.2*ed+.29*lb+.15*s,k:g("K")[0]?g("K")[0].o:55,p:g("P")[0]?g("P")[0].o:55}}
var TY={
  screen:{c:.78,sk:.018,it:.007,a:-3,b:0,y:7.4},
  trick:{c:.42,sk:.09,it:.045,a:20,b:42,y:6},
  short:{c:.69,sk:.036,it:.014,a:1,b:8,y:4.4},
  med:{c:.56,sk:.058,it:.026,a:9,b:18,y:4.2},
  deep:{c:.375,sk:.075,it:.044,a:20,b:42,y:6.5}};
/* What a defense gives and takes: points of run gain, completion chance, sack chance, big-play chance */
var DEF={base:{r:0,c:0,s:0,b:1},run:{r:-1.1,c:.05,s:-.01,b:1.25},pass:{r:.95,c:-.055,s:0,b:.7},blitz:{r:-.2,c:.012,s:.05,b:1.55}};
/* The calls you can make: points of gain, spread and big-play chance next to an ordinary run */
var RUN={dive:[-.3,.62,.3],pitch:[-.4,1.45,1.35],stretch:[.1,1.08,1],sweep:[-.5,1.75,1.4],draw:[0,1.05,.95]};
/* Formations: what each does for runs, big runs, completions, deep fakes, sacks and short yardage, and how the defense answers
   it (balanced, stacked box, deep, blitz). wr is how many receivers are out there */
var FORM={shot:{run:0,big:0,cp:0,sk:0,look:[1,1,1,1],wr:3},spread:{run:-.15,big:.006,cp:.01,sk:.018,look:[1,.35,1.5,1.35],wr:4},pistol:{run:.15,big:0,cp:-.012,sk:0,look:[1,1.15,.9,1],wr:3},
  single:{run:.2,big:0,cp:-.015,pa:.025,sk:.004,look:[1,1.3,.8,.9],wr:3},iform:{run:.45,big:-.004,cp:-.035,pa:.05,sk:-.004,look:[1,2.2,.45,.7],wr:2},heavy:{run:.4,big:-.016,sy:.7,cp:-.06,pa:.03,sk:-.012,look:[1,3.5,.15,.6],wr:1}};
var LOOK={base:"base",run:"box",pass:"deep",blitz:"blitz"},DC={base:"base",box:"run",deep:"pass",blitz:"blitz"};
function seeded(a){return function(){a=(a+0x6D2B79F5)|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
function lastName(n){var p=n.split(" ").slice(1);if(p.length>1&&/^(Jr\.?|Sr\.?|II|III|IV|V)$/.test(p[p.length-1]))p.pop();return p.join(" ")||n}
function yds(n){return n+(Math.abs(n)===1?" yard":" yards")}
function Game(h,a,o){
  o=o||{};this.t=[h,a];this.seed=o.seed||0;this.r=o.rng||seeded(this.seed);this.x=seeded(this.seed^0x5bd1e995);this.pd=[];this.calls={};this.n=0;this.did={};this.tmo=[3,3];this.idle=0;this.c0=900;this.sc=[0,0];this.q=1;this.ck=900;this.log=o.log?[]:null;this.st={};this.ln=[[0,0,0,0,0],[0,0,0,0,0]];
  this.tm=[0,1].map(function(){return {pl:0,yd:0,py:0,ry:0,to:0,fd:0,d3:0,m3:0,pen:0,top:0,sk:0}});this.hurt=[];
  var e=o.neutral?0:.95;var f=o.even?0:.9;this.ed=[e+gauss(this.r)*f,-e+gauss(this.r)*f];this.over=false;this.ot=0;this.dv=0;this.first=this.r()<.5?0:1;this.kick(1-this.first);
  var s=this;[0,1].forEach(function(i){["QB","RB","WR","TE","T","IOL","EDGE","IDL","LB","CB","S","K","P"].forEach(function(g){var n={QB:1,RB:3,WR:5,TE:2,T:3,IOL:4,EDGE:4,IDL:4,LB:4,CB:4,S:3,K:1,P:1}[g];(s.t[i].p[g]||[]).slice(0,n).forEach(function(p){s.add(p,"gp",1)})})})}
Game.prototype={
  add:function(p,k,v){if(!p)return;var s=this.st[p.i]=this.st[p.i]||{};s[k]=(s[k]||0)+v;if(this.log&&k!=="gp")this.pd.push([p,k,v])},
  say:function(e){if(!this.log)return;e.q=this.ot?5:this.q;e.ck=Math.max(0,Math.round(this.c0));e.ck2=Math.max(0,Math.round(this.ck));this.c0=this.ck;e.sc=this.sc.slice();e.dv=this.dv;e.ot=this.ot;e.tl=this.tmo.slice();e.st=this.pd;this.pd=[];if(e.dir==null)e.dir=Math.floor(this.x()*3)-1;e.i=this.log.length;this.log.push(e)},
  /* Words, one of several ways to say it */
  one:function(a){return a[Math.floor(this.x()*a.length)]},
  spot:function(o,y){return y===50?"midfield":y<50?"the "+this.ab(o)+" "+y:"the "+this.ab(1-o)+" "+(100-y)},
  ab:function(i){return this.t[i].ab},
  start:function(o,y){this.o=o;this.y=clamp(Math.round(y),1,99);this.d=1;this.to=Math.min(100,this.y+10);this.dv++},
  /* The best man for a return who isn't a star on offense or defense */
  back:function(o){var P=this.t[o].p,l=[].concat((P.WR||[]).slice(1,6),(P.RB||[]).slice(1,4),(P.CB||[]).slice(2,5));return l.sort(function(a,b){return b.o-a.o})[0]||null},
  kick:function(o,free){var tb=this.r()<.62,y=tb?25:15+Math.floor(this.r()*24),q=tb?null:this.back(1-o);if(free){tb=false;y=free;q=this.back(1-o)}this.start(1-o,y);this.idle=0;
    if(this.log){this.c0=this.ck;this.say({k:"kick",o:o,y:free?20:35,y2:100-y,tb:tb,q0:q,d:0,tx:(this.log.length?"":"We\u2019re under way. ")+(tb?"Touchback. "+this.ab(1-o)+" starts at the 25.":(q?lastName(q.n):"The returner")+" brings the "+(free?"free kick":"kickoff")+" back to "+this.spot(1-o,y)+".")})}},
  score:function(i,n){this.sc[i]+=n;this.ln[i][this.ot?4:this.q-1]+=n},
  run:function(s){ /* the clock */
    if(this.ot)return;this.ck-=s;this.tm[this.o].top+=s},
  /* Quarters end between snaps. Returns true when the half or the game did */
  turn:function(){
    if(this.ot||this.ck>0)return false;
    this.idle=0;if(this.q===1||this.q===3){this.q++;this.ck=900+Math.min(0,this.ck);this.c0=this.ck;return false}
    if(this.q===2){this.ck=0;this.say({k:"end",o:this.o,y:this.y,y2:this.y,d:0,tx:"That\u2019s halftime."});this.q=3;this.ck=900;this.tmo=[3,3];this.kick(this.first);return true}
    this.ck=0;if(this.sc[0]!==this.sc[1]){this.end();return true}
    this.say({k:"end",o:this.o,y:this.y,y2:this.y,d:0,tx:"End of regulation. We\u2019re going to overtime."});this.ot=1;this.tmo=[1,1];this.of=this.r()<.5?0:1;this.op=0;this.start(this.of,75);return true},
  end:function(){this.over=true;this.say({k:"end",fin:1,o:this.sc[0]>this.sc[1]?0:1,y:50,y2:50,d:0,tx:"Final: "+this.t[1].name+" "+this.sc[1]+", "+this.t[0].name+" "+this.sc[0]+"."})},
  /* College overtime: a possession each from the 25, two-point tries required from the second one, only those from the third */
  otNext:function(){
    this.op++;if(this.op===2){if(this.sc[0]!==this.sc[1])return this.end();this.op=0;this.ot++;this.tmo=[1,1];this.of=1-this.of}
    var o=this.op?1-this.of:this.of;
    if(this.ot>=3){this.o=o;this.y=97;this.to=100;this.d=1;this.dv++;var ok=this.two(o);if(ok)this.score(o,2);this.say({k:"pat",two:1,o:o,y:97,y2:ok?100:97,d:0,pt:ok?2:0,so:ok?o:null,pts:0,tx:this.ab(o)+"\u2019s two-point try is "+(ok?"good.":"no good.")});return this.otNext()}
    this.start(o,75)},
  two:function(o){return this.r()<clamp(.44+(this.t[o].u.ro+this.t[o].u.po-this.t[1-o].u.rd-this.t[1-o].u.pd)*.006,.2,.7)},
  pat:function(o){
    var m=this.sc[o]-this.sc[1-o],k=(this.t[o].p.K||[])[0],go=this.ot===2||(!this.ot&&this.q===4&&this.ck<600&&[-2,-5,-10,1,5].indexOf(m)>=0);
    if(this.ot===1&&this.op===1&&m>0)return;if(!this.ot&&this.ck<=0&&this.q===4&&m!==0&&Math.abs(m)>2)return;
    var S=this,ev=function(n,tx){S.say({k:"pat",o:o,y:85,y2:100,d:0,pt:n,by:k,tx:tx})};
    if(go){var g=this.two(o);if(g)this.score(o,2);return ev(g?2:0,g?this.one(["The two-point try is good.","They go for two and get it."]):"The two-point try fails.")}
    if(this.r()<.965+(this.t[o].u.k-70)*.0008){this.score(o,1);this.add(k,"xp",1);return ev(1,(k?lastName(k.n):"The kicker")+" adds the extra point.")}ev(0,"The extra point is no good.")},
  td:function(o,e){this.score(o,6);e.td=1;e.pts=6;e.so=o;e.fd=1;this.say(e);this.pat(o);if(this.ot)return this.over||(this.o===o?this.otNext():this.end());if(this.ck<=0&&this.q===4)return this.turn();if(this.ck<=0&&this.q===2)return this.turn();this.turn();this.kick(o)},
  lose:function(y){ /* the other side takes over, y measured by the side that had it */
    if(this.ot)return this.otNext();if(this.turn())return;this.start(1-this.o,100-y)},
  /* What the defense shows before a snap you call. It answers the formation, and asking twice gives the same answer */
  look:function(fm){var f=this.to-this.y,r=seeded((this.seed^Math.imul(this.n+1,2654435761))|0)(),w=[4,this.d>=3&&f<=2||this.y>=95?5:this.d<3?1.6:.7,f>=8||this.y<40?2.2:.8,this.d>=3&&f>=4?2.6:1.1],i,t=0;if(this.y>=88)w[2]=.1;
    if(fm)w=w.map(function(v,i){return v*FORM[fm].look[i]});w.forEach(function(v){t+=v});r*=t;for(i=0;i<4;i++){r-=w[i];if(r<=0)break}return ["base","box","deep","blitz"][Math.min(3,i)]},
  /* Which calls make sense here: a sneak needs the quarterback under center, a jet sweep a third receiver */
  can:function(c,fm){return c==="sneak"?this.to-this.y<=2&&!/^(shot|spread|pistol)$/.test(fm||""):c==="sweep"&&fm?FORM[fm].wr>2:c==="deep"||c==="trick"?this.y<=80:c==="fg"?this.y>=55:c==="punt"?!this.ot:true},
  /* A timeout before the snap puts the clock back to when the last play ended */
  canTO:function(o){return !this.over&&!this.ot&&this.tmo[o]>0&&this.idle>3&&this.ck+this.idle<=300&&(this.q===2||this.q===4)},
  timeout:function(o){if(!this.canTO(o))return false;this.calls[this.n]=Object.assign(this.calls[this.n]||{},{to:o});this.ck+=this.idle;this.idle=0;this.c0=this.ck;this.tmo[o]--;var e=this.log&&this.log[this.log.length-1];if(e){e.tl=this.tmo.slice();e.ck2=Math.round(this.ck);e.tx+=this.toTx(o)}return true},
  toTx:function(o){var n=this.tmo[o];return " "+this.ab(o)+" calls timeout"+(n?", with "+n+" left.":", the last one.")},
  /* Can the leader run the clock out from here? */
  knee:function(){var o=this.o;return !this.ot&&this.q===4&&this.sc[o]>this.sc[1-o]&&this.ck<40*(5-this.d)-34*this.tmo[1-o]&&this.ck<125},
  /* What the coach would call */
  coach:function(){
    var o=this.o,m=this.sc[o]-this.sc[1-o],f=this.to-this.y,z=100-this.y,L=this.ot?900:this.ck,r=this.r,q4=this.q===4&&!this.ot,late=q4&&L<300,s=this.t[o].style||0;
    if(this.knee())return "kneel";
    if(!this.ot&&(this.q===2||q4)&&L<=9&&z<=38&&(this.q===2||m<=0&&m>=-3))return "fg";
    if(this.d===4){
      if(this.ot)return this.op&&m<-3||(z<4&&m<-2)?(f<4?"short":"med"):"fg";
      if(late&&m<0&&(L<150||m<-8)&&!(m>=-3&&z<=35))return f<=3?"short":f<=9?"med":"deep";
      if(z<=35)return f<=1&&z<=5&&r()<.5||f<=2&&r()<.38||f<=4&&z>30&&r()<.4?"run":z<=1&&r()<.7?"run":"fg";
      if(z<=45&&f<=3&&r()<.55)return r()<.5?"run":"short";
      if(f<=1&&this.y>45&&r()<.4)return "run";return "punt"}
    var p=.465+s;if(this.d===1)p-=.02;if(this.d===2)p+=f>=8?.1:f<=3?-.14:0;if(this.d===3)p=f<=2?.32:f<=4?.68:.9;
    if(z<=5)p-=.12;if(q4&&m<0)p+=L<420?.28:m<-10?.18:.04;if(q4&&m>0&&L<480)p-=.24;if(this.q>=3&&Math.abs(m)>24)p-=m>0?.18:-.02;if(this.q===2&&L<100&&this.y>20)p+=.25;
    if(r()>=p)return "run";var u=r();return this.d===3&&f>12?(u<.55?"med":u<.85?"deep":"short"):f<=5?(u<.6?"short":u<.88?"med":"deep"):(u<.46?"short":u<.82?"med":"deep")},
  dcoach:function(){
    var f=this.to-this.y,r=this.r(),pl=this.t[1-this.o].dplan;if(pl&&r<.42)return pl;r=this.r();if(this.d===3&&f>=6)return r<.45?"pass":r<.7?"blitz":"base";if(f<=2)return r<.5?"run":"base";return r<.14?"run":r<.27?"pass":r<.37?"blitz":"base"},
  /* One snap. c is your call on offense, dc on defense; leave either out and the coach decides */
  step:function(c,dc){
    if(this.over)return;if(c||dc)this.calls[this.n]=Object.assign(this.calls[this.n]||{},{c:c||"",dc:dc||""});this.n++;this.idle=0;if(this.log)this.c0=this.ck;
    var fm="",mine=c&&c!=="-";if(c==="-")c="";if(mine&&c.indexOf(":")>0){fm=c.split(":")[0];c=c.split(":")[1]}var F=FORM[fm]||{run:0,big:0,cp:0,sk:0},rep=0;if(mine){rep=Math.max(0,(this.did[c]||0)-(c==="trick"?0:2))*(c==="trick"?.16:.03);this.did[c]=(this.did[c]||0)+1}
    var S=this,r=this.r,o=this.o,u=1-o,A=this.t[o],B=this.t[u],T=this.tm[o],y=this.y,f=this.to-y,z=100-y,m=this.sc[o]-this.sc[u];
    c=c||this.coach();dc=dc||this.dcoach();var D=DEF[dc],e={o:o,y:y,d:this.d,to:this.to,y2:y,fm:fm,look:LOOK[dc],g:0},rush=!this.ot&&(this.q===2&&this.ck<110||this.q===4&&m<0&&this.ck<240),tick=rush?17:(this.q===4&&m>0&&this.ck<420?38:29)-(A.tempo||0)*5;
    if(c==="kneel"){this.run(this.tmo[u]?6:40);if(this.tmo[u])this.tmo[u]--;e.k="knee";e.y2=Math.max(1,y-1);e.tx=A.ab+" takes a knee.";this.say(e);if(this.turn())return;this.d++;if(this.d>4)this.lose(y);return}
    if(c==="fg"){
      var ds=z+17,k=(A.p.K||[])[0],ok=r()<1/(1+Math.exp((ds-52.5-(A.u.k-76)*.22)/5.6));this.run(5);this.add(k,"fga",1);e.k="fg";e.gd=ok;e.ds=ds;e.by=k;e.y2=100;if(ok){this.add(k,"fgm",1);this.score(o,3);e.pts=3;e.so=o}
      var kn=k?lastName(k.n):"The kicker";e.tx=ok?this.one([kn+" drills it from "+ds+" yards.",kn+"\u2019s "+ds+"-yard field goal is good."]):this.one([kn+" pushes the "+ds+"-yarder wide right.","The "+ds+"-yard try hooks left. No good."]);this.say(e);
      if(this.ot)return this.otNext();if(ok){if(!this.turn())this.kick(o);return}return this.lose(Math.min(80,y-7<1?1:y-7))}
    if(c==="punt"){
      var g=Math.round(42+(A.u.p-76)*.12+gauss(r)*7),l=y+g;if(l>=100)l=r()<.4?92+Math.floor(r()*7):80;else l-=r()<.45?Math.floor(r()*14):0;l=Math.max(y+8,Math.min(l,99));this.run(9);e.k="punt";e.y2=l;e.pn=(A.p.P||[])[0];e.q0=this.back(u);
      var pn=e.pn?lastName(e.pn.n):A.ab,at=B.ab+" takes over at "+this.spot(u,100-l)+".";e.tx=l===80?pn+" punts it into the end zone for a touchback. "+B.ab+" starts at its own 20.":l>=88?A.ab+" pins them deep. "+at:l-y<32?this.one([(e.q0?lastName(e.q0.n):"The returner")+" gets a nice return on the punt. ",A.ab+" gets off a short punt. "])+at:this.one([pn+" punts it away. ","Fair catch. ",A.ab+" has to kick it. "])+at;this.say(e);return this.lose(l)}
    if(!mine&&r()<.056){ /* a flag instead of a play. Never on one you called */
      var fl=pick([[-5,"false start",3],[-10,"offensive holding",2.4],[5,"defensive offside",1.3],[12,"pass interference",1.1]],function(x){return x[2]},r),n=fl[0];if(n<0&&y+n<1)n=-Math.floor(y/2);if(y+n>98)n=Math.floor(z/2);
      e.k="pen";this.y=y+n;e.y2=this.y;this.tm[n<0?o:u].pen++;e.nm=fl[1];e.g=n;var wq=n===12&&(A.p.WR||[])[Math.floor(this.x()*3)];if(wq)e.fq=wq;var f1=n===12||this.y>=this.to;e.fd=f1?1:0;e.tx="Flag: "+(n<0?fl[1]+" on "+A.ab+", "+yds(-n)+" back.":fl[1]+(wq?" against "+lastName(wq.n):" on "+B.ab)+", "+yds(n)+(f1?" and a first down.":"."));this.run(6);if(f1){this.d=1;this.to=Math.min(100,this.y+10);T.fd++}this.say(e);this.turn();return}
    T.pl++;var hm=this.ed[o]-(Math.abs(m)>27&&this.q>2?(m>0?2.4:-1.2):0),gain=0,ball=null,inb=true,third=this.d===3;if(third)T.d3++;
    var tk=function(run,deep){var l=[];[["EDGE",3],["IDL",3],["LB",3],["CB",3],["S",2]].forEach(function(x){(B.p[x[0]]||[]).slice(0,x[1]).forEach(function(p,i){l.push([p,(run?{EDGE:.9,IDL:.9,LB:2.3,CB:.6,S:1.2}:{EDGE:.25,IDL:.2,LB:1.6,CB:1.4,S:1.5})[x[0]]*(deep&&(x[0]==="S"||x[0]==="CB")?2:1)*(1-i*.18)*Math.exp((p.o-70)*.02)])})});return l.length?pick(l,function(x){return x[1]},r)[0]:null};
    if(c==="run"||c==="sneak"||RUN[c]){
      var dr=(A.u.ro-B.u.rd)/SC+hm*.18,q=(A.p.QB||[])[0],qr=q?((q.i*7919)%100)/100:0,byq=mine?c==="sneak":r()<.08+qr*.15,R=RUN[c]||[0,1,1],lk=e.look;e.cl=byq?(f<=1?"sneak":"keep"):c==="run"?f<=2?"dive":this.one(["dive","dive","stretch","off","pitch","draw"]):c;
      ball=byq?q:c==="sweep"?(A.p.WR||[])[Math.floor(this.x()*Math.min(3,(A.p.WR||[]).length))]:pick((A.p.RB||[]).slice(0,3),function(p,i){return [5,3,1.4][i]*Math.exp((p.o-70)*.02)},r);
      gain=3.9+R[0]+F.run+(f<=2||y>=94?F.sy||0:0)-rep*12+(c==="draw"&&lk==="blitz"?2.6:0)+dr*1.12+D.r+gauss(r)*2.9*R[1]-(f<=2?.5:0);if(r()<clamp((.075*R[2]+F.big)*(1+dr*.32)*D.b,.008,.22))gain+=7-11*Math.log(1-r()*.985);
      if(c==="sneak")gain=1.7+dr*.4+gauss(r)*.9;if((c==="sneak"||c==="dive")&&r()<.8)gain=Math.max(gain,.6);if(A.oplan==="run")gain+=.25;gain=Math.max(-5,Math.round(gain));
      if(gain>=z){gain=z}if(y+gain<1)gain=1-y;T.ry+=gain;this.add(ball,"car",1);this.add(ball,"ry",gain);e.k="run"}
    else{
      var Y=TY[c]||TY.med,sc=c==="screen",dk=c==="deep"||c==="trick",lk2=mine?e.look:"",dp=(A.u.po-B.u.pd)/SC+hm*.18,Q=(A.p.QB||[])[0],qn=Q?lastName(Q.n):"The quarterback",cx=F.cp+(dk?F.pa||0:0)-rep+(lk2==="blitz"&&sc?.04:0)+(lk2==="box"&&dk?(c==="trick"?.12:.05):0)-(lk2==="deep"&&dk?.05:0),yx=sc?(lk2==="blitz"?3.5:lk2==="deep"?-1.5:lk2==="box"?-1:0):0;e.cl=c==="deep"?"long":c==="med"?"medium":c;if(A.oplan==="quick"&&c==="short")dp+=.25;if(A.oplan==="deep"&&c==="deep")dp+=.25;
      if(r()<clamp((Y.sk+(sc?0:D.s)+F.sk*(sc?.2:c==="short"?.6:1))*(1-dp*.26),.006,.22)){gain=-Math.min(y-1,4+Math.floor(r()*7));var by=pick([].concat((B.p.EDGE||[]).slice(0,3),(B.p.IDL||[]).slice(0,3),(B.p.LB||[]).slice(0,2)),function(p){return Math.exp((p.o-70)*.05)*(p.p==="EDGE"?2:p.p==="IDL"?1:.6)},r);
        e.k="sack";e.by=by;this.add(Q,"skd",1);this.add(by,"sk",1);this.add(by,"tk",1);var bn=by?lastName(by.n):"The rush";T.ry+=gain;this.tm[u].sk++;e.tx=this.one([bn+" gets home! "+qn+" goes down for a loss of "+-gain+".",bn+" sacks "+qn+". Loss of "+-gain+".",qn+" holds it too long and "+bn+" makes him pay. Minus "+-gain+"."]);
        if(y<=4&&r()<.35){this.run(8);this.score(u,2);e.pts=2;e.so=u;e.g=gain;e.y2=Math.max(0,y+gain);e.tx+=" Safety!";this.say(e);if(this.ot)return this.end();if(this.turn())return;return this.kick(o,30+Math.floor(r()*12))}}
      else{
        var l=[];(A.p.WR||[]).slice(0,5).forEach(function(p,i){l.push([p,[5,3.9,2.9,1,.6][i]*(dk?1.25:sc?.6:1)*(F.wr?i<F.wr?1:.05:1)])});(A.p.TE||[]).slice(0,2).forEach(function(p,i){l.push([p,[2.5,.7][i]*(dk?.45:sc?.4:1)*(F.wr===1?3:F.wr===2?1.4:F.wr===4?.05:1)])});(A.p.RB||[]).slice(0,2).forEach(function(p,i){l.push([p,[2,.8][i]*(sc?5:c==="short"?1.3:dk?.05:.35)])});
        ball=l.length?pick(l,function(x){return x[1]*Math.exp((x[0].o-70)*.025)},r)[0]:null;this.add(Q,"att",1);this.add(ball,"tgt",1);
        var air=Math.min(z,Y.a+Math.floor(r()*(Y.b-Y.a+1))),ip=clamp(Y.it*(1-dp*.3),.004,.09),cp=clamp(Y.c+cx+dp*.052+(sc?0:D.c)-(z<10?.09:z<20?.04:0),.1,.92),x=r();
        if(x<ip){var pk=pick([].concat((B.p.CB||[]).slice(0,3),(B.p.S||[]).slice(0,2),(B.p.LB||[]).slice(0,2)),function(p){return Math.exp((p.o-70)*.04)*(p.p==="LB"?.4:1)},r);this.add(Q,"int",1);this.add(pk,"di",1);T.to++;this.run(7);e.k="int";e.c=ball;e.by=pk;e.air=Math.max(1,air);e.to1=1;this.add(pk,"pdf",1);var pn2=pk?lastName(pk.n):"The defense",pt=this.one([pn2+" picks it off!","Intercepted by "+pn2+"!",pn2+" jumps the route and takes it away!"]);
          if(r()<.09){this.add(pk,"dtd",1);this.o=o;e.r2=0;return this.pick6(u,e,pt+" He\u2019s got nothing but grass ahead. Touchdown, "+B.ab+"!")}
          var rt=clamp(y+air>=100?80:y+air-Math.floor(r()*12),2,98);e.r2=rt;e.tx=pt+(this.ot?"":" "+B.ab+" ball at "+this.spot(u,100-rt)+".");this.say(e);return this.lose(rt)}
        if(x<ip+cp){gain=air+Math.round(-(Y.y+yx)*(1+dp*.1)*Math.log(1-r()*.985)*(r()<.12*D.b?2.1:.85));if(gain>=z)gain=z;if(y+gain<1)gain=1-y;e.air=Math.min(air,Math.max(gain,-3));this.add(Q,"cmp",1);this.add(Q,"py",gain);this.add(ball,"rec",1);this.add(ball,"cy",gain);T.py+=gain;e.k="pass"}
        else{e.k="inc";inb=false;e.air=air;var bk=r()<.24?pick([].concat((B.p.CB||[]).slice(0,3),(B.p.S||[]).slice(0,2),(B.p.LB||[]).slice(0,2)),function(p){return p.p==="LB"?.4:1},r):null,bl=ball?lastName(ball.n):"his man";if(bk){e.by=bk;this.add(bk,"pdf",1)}
          e.tx=bk?this.one([lastName(bk.n)+" knocks it away from "+bl+".",qn+" looks for "+bl+", but "+lastName(bk.n)+" breaks it up."]):this.one([qn+" overthrows "+bl+".",bl+" can\u2019t hang on.",qn+" and "+bl+" aren\u2019t on the same page. Incomplete."])}}}
    y=this.y=y+gain;T.yd+=gain;e.y2=y;e.g=gain;e.c=ball;
    if(e.k==="run"||e.k==="pass"){
      var tdn=y>=100,mv0=!tdn&&y>=this.to;
      if(y>=100){this.run(7);this.add(ball,e.k==="run"?"rtd":"ctd",1);if(e.k==="pass")this.add((A.p.QB||[])[0],"ptd",1);T.fd++;if(third)T.m3++;e.tx=this.words(e,A,B);return this.td(o,e)}
      var t1=tk(e.k==="run",gain>9);this.add(t1,"tk",1);e.tk=t1?[t1]:[];e.fd=mv0?1:0;e.tx=this.words(e,A,B);r();
      if(r()<.0095){T.to++;this.add(ball,"fum",1);e.tx+=" He fumbles, and "+B.ab+" recovers!";e.fum=1;e.fd=0;e.r2=clamp(y,1,99);this.run(8);this.say(e);return this.lose(clamp(y,1,99))}
      if(r()<.012)this.hurt.push([o,ball]);if(r()<.012&&t1)this.hurt.push([u,t1])}
    else if(e.k==="sack"&&r()<.012)this.hurt.push([o,(A.p.QB||[])[0]]);
    else if(r()<.011){var ln=[].concat((A.p.T||[]).slice(0,2),(A.p.IOL||[]).slice(0,3));if(ln.length)this.hurt.push([o,ln[Math.floor(r()*ln.length)]])}
    var sec=inb?tick+Math.floor(r()*8)-(gain>=f&&!this.ot&&(this.q===2||this.q===4)&&this.ck<120?10:0):6,left=this.ck-6,U=-1;
    /* Timeouts: a team that needs the clock stopped, on either side of the ball */
    if(inb&&!this.ot&&left>0&&this.d<4&&(this.q===4||this.q===2)){if(this.tmo[o]&&(this.q===4?m<0&&m>=-16&&left<110:y>=38&&left<45&&m<21))U=o;else if(this.tmo[u]&&this.q===4&&m>0&&m<=8&&left<150)U=u}
    if(U>=0){sec=6;this.tmo[U]--;e.tx+=this.toTx(U)}this.run(sec);this.idle=inb&&U<0?Math.min(sec-6,Math.max(0,this.ck>0?sec-6:0)):0;
    var mv=y>=this.to;if(mv){T.fd++;if(third)T.m3++;this.d=1;this.to=Math.min(100,y+10)}else this.d++;
    if(this.d>4){e.tx+=" Turnover on downs.";e.dn=1;this.say(e);return this.lose(y)}
    this.say(e);this.turn()},
  /* A run or a catch in words */
  words:function(e,A,B){
    var S=this,x=this.x,c=e.c?lastName(e.c.n):"The back",n=e.g,at=e.y2<100?this.spot(e.o,e.y2):"",tk=e.tk&&e.tk[0]?lastName(e.tk[0].n):"",Q=(A.p.QB||[])[0],q=Q?lastName(Q.n):"The quarterback",mv=e.fd,td=e.y2>=100,one=function(a){return S.one(a)},ran={dive:" dives ahead for ",sneak:" sneaks for ",pitch:" takes the pitch for ",stretch:" stretches it wide for ",draw:" takes the draw for ",sweep:" takes the jet sweep for "};
    if(e.dir==null)e.dir=Math.floor(x()*3)-1;
    if(e.k==="run"){if(td)return n<=2?one([c+" punches it in from "+yds(n)+" out.",c+(e.c===Q?" sneaks it in.":" dives over the pile.")]):n<15?one([c+" finds the crease and scores from "+n+" out.",c+" bounces it outside and beats everyone to the pylon."]):one([c+" is gone! "+yds(n)+" to the house.",c+" breaks one tackle, then another. Nobody catches him. "+yds(n)+"."]);
      if(n<0)return tk?one([tk+" meets "+c+" in the backfield. Loss of "+-n+".",c+" has nowhere to go. "+tk+" drops him for a loss of "+-n+"."]):c+" is pushed out for a loss of "+-n+".";
      if(!n)return c+" is stuffed at the line"+(tk?" by "+tk:"")+".";if(n>=20)return one([c+" bursts through a big hole for "+yds(n)+", down to "+at+".",c+" cuts back and he\u2019s loose! "+yds(n)+" before "+(tk||"the safety")+" runs him down."]);
      return (e.cl==="keep"?one([c+" keeps it for ",c+" scrambles for "]):ran[e.cl]?c+ran[e.cl]:one([c+" up the middle for ",c+" off tackle for ",c+" picks up "]))+yds(n)+(mv?e.d>=3?" and moves the chains":", first down":"")+(tk&&x()<.5?". "+tk+" makes the stop.":".")}
    if(td)return (e.cl==="trick"?"Flea flicker! ":"")+(n>=35?one([q+" lets it fly. "+c+" is behind everybody! "+n+"-yard touchdown.",c+" catches it in stride and takes it "+yds(n)+" for the score."]):n<=5?one([q+" flips it to "+c+" for the score.",c+" gets open on the goal line. Touchdown."]):one([q+" fits it in to "+c+" in the end zone. "+yds(n)+".",c+" beats his man to the corner. Touchdown from "+n+" out.",q+" hits "+c+" over the middle and he walks in from "+n+"."]));
    if(n<=0)return q+" dumps it to "+c+(n<0?", who loses "+yds(-n):" for no gain")+".";
    if(n>=25)return (e.cl==="trick"?"Flea flicker! ":"")+one([q+" goes deep to "+c+". What a catch! "+yds(n)+", down to "+at+".",c+" gets loose for "+yds(n)+". "+A.ab+" is at "+at+"."]);
    return (e.air<=0?one([q+" throws the screen to "+c+" for "+yds(n),"Checkdown to "+c+", who gets "+yds(n)]):one([q+" to "+c+" for "+yds(n),q+" finds "+c+" over the "+(e.dir?["left","","right"][e.dir+1]+" side":"middle")+" for "+yds(n),c+" hauls it in for "+yds(n)]))+(mv?e.d>=3?" and a big first down":", first down":e.d===3?", but he\u2019s short of the sticks":"")+(tk&&x()<.35?". "+tk+" brings him down.":".")},
  pick6:function(u,e,tx){this.score(u,6);e.tx=tx;e.pts=6;e.so=u;this.say(e);if(this.ot)return this.end();this.pat(u);if(this.turn())return;this.kick(u)},
  finish:function(){var i=0;while(!this.over&&i++<900)this.step();return this},
  /* Play it again from the calls that were made. to is the snap to stop at */
  replay:function(calls,to){var i=0;while(!this.over&&(to==null||this.n<to)&&i++<900){var c=calls&&calls[this.n];if(c&&c.to!=null)this.timeout(c.to);if(c&&(c.c||c.dc))this.step(c.c,c.dc);else this.step()}return this}};
var api={FORM:FORM,DC:DC,last:lastName,seeded:seeded,Game:Game,units:units,gauss:gauss,clamp:clamp,pick:pick};
if(typeof module!=="undefined")module.exports=api;else root.CFBSim=api;
})(this);
