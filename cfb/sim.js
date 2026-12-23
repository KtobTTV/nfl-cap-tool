/* One college football game, played snap by snap.
   Every game in the country goes through this, so the scores, the box scores and the season stats always agree.
   A side is {t, name, ab, u: unit ratings, p: players by position (best first), style}. It knows nothing about the league. */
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
  short:{c:.69,sk:.036,it:.014,a:1,b:8,y:4.4},
  med:{c:.56,sk:.058,it:.026,a:9,b:18,y:4.2},
  deep:{c:.375,sk:.075,it:.044,a:20,b:42,y:6.5}};
/* What a defense gives and takes: points of run gain, completion chance, sack chance, big-play chance */
var DEF={base:{r:0,c:0,s:0,b:1},run:{r:-1.1,c:.05,s:-.01,b:1.25},pass:{r:.95,c:-.055,s:0,b:.7},blitz:{r:-.2,c:.012,s:.05,b:1.55}};
function Game(h,a,o){
  o=o||{};this.t=[h,a];this.r=o.rng;this.sc=[0,0];this.q=1;this.ck=900;this.log=o.log?[]:null;this.st={};this.ln=[[0,0,0,0,0],[0,0,0,0,0]];
  this.tm=[0,1].map(function(){return {pl:0,yd:0,py:0,ry:0,to:0,fd:0,d3:0,m3:0,pen:0,top:0,sk:0}});this.hurt=[];
  var e=o.neutral?0:.95;var f=o.even?0:.9;this.ed=[e+gauss(this.r)*f,-e+gauss(this.r)*f];this.over=false;this.ot=0;this.dv=0;this.first=this.r()<.5?0:1;this.kick(1-this.first);
  var s=this;[0,1].forEach(function(i){["QB","RB","WR","TE","T","IOL","EDGE","IDL","LB","CB","S","K","P"].forEach(function(g){var n={QB:1,RB:3,WR:5,TE:2,T:3,IOL:4,EDGE:4,IDL:4,LB:4,CB:4,S:3,K:1,P:1}[g];(s.t[i].p[g]||[]).slice(0,n).forEach(function(p){s.add(p,"gp",1)})})})}
Game.prototype={
  add:function(p,k,v){if(!p||p.x)return;var s=this.st[p.i]=this.st[p.i]||{};s[k]=(s[k]||0)+v},
  say:function(e){if(!this.log)return;e.q=this.q;e.ck=Math.max(0,Math.round(this.ck));e.sc=this.sc.slice();e.dv=this.dv;e.ot=this.ot;this.log.push(e)},
  ab:function(i){return this.t[i].ab},
  start:function(o,y){this.o=o;this.y=clamp(Math.round(y),1,99);this.d=1;this.to=Math.min(100,this.y+10);this.dv++},
  kick:function(o){this.start(1-o,this.r()<.62?25:15+Math.floor(this.r()*24))},
  score:function(i,n){this.sc[i]+=n;this.ln[i][this.ot?4:this.q-1]+=n},
  run:function(s){ /* the clock */
    if(this.ot)return;this.ck-=s;this.tm[this.o].top+=s},
  /* Quarters end between snaps. Returns true when the half or the game did */
  turn:function(){
    if(this.ot||this.ck>0)return false;
    if(this.q===1||this.q===3){this.q++;this.ck=900+Math.min(0,this.ck);return false}
    if(this.q===2){this.say({k:"half",tx:"Halftime."});this.q=3;this.ck=900;this.kick(this.first);return true}
    this.ck=0;if(this.sc[0]!==this.sc[1]){this.end();return true}
    this.say({k:"half",tx:"End of regulation. Overtime."});this.ot=1;this.of=this.r()<.5?0:1;this.op=0;this.start(this.of,75);return true},
  end:function(){this.over=true;this.say({k:"end",o:this.sc[0]>this.sc[1]?0:1,tx:"Final: "+this.t[1].name+" "+this.sc[1]+", "+this.t[0].name+" "+this.sc[0]+"."})},
  /* College overtime: a possession each from the 25, two-point tries required from the second one, only those from the third */
  otNext:function(){
    this.op++;if(this.op===2){if(this.sc[0]!==this.sc[1])return this.end();this.op=0;this.ot++;this.of=1-this.of}
    var o=this.op?1-this.of:this.of;
    if(this.ot>=3){this.o=o;this.y=97;this.to=100;this.d=1;this.dv++;var ok=this.two(o);if(ok)this.score(o,2);this.say({k:"two",o:o,y:97,y2:ok?100:97,tx:this.ab(o)+" two-point try is "+(ok?"good.":"no good.")});return this.otNext()}
    this.start(o,75)},
  two:function(o){return this.r()<clamp(.44+(this.t[o].u.ro+this.t[o].u.po-this.t[1-o].u.rd-this.t[1-o].u.pd)*.006,.2,.7)},
  pat:function(o){
    var m=this.sc[o]-this.sc[1-o],k=(this.t[o].p.K||[])[0],go=this.ot===2||(!this.ot&&this.q===4&&this.ck<600&&[-2,-5,-10,1,5].indexOf(m)>=0);
    if(this.ot===1&&this.op===1&&m>0)return "";if(!this.ot&&this.ck<=0&&this.q===4&&m!==0&&Math.abs(m)>2)return "";
    if(go){var g=this.two(o);if(g)this.score(o,2);return g?" The two-point try is good.":" The two-point try fails."}
    if(this.r()<.965+(this.t[o].u.k-70)*.0008){this.score(o,1);this.add(k,"xp",1);return ""}return " The extra point is missed."},
  td:function(o,p,tx,e){this.score(o,6);var x=this.pat(o);e.tx=tx+x;e.k2="td";e.so=o;this.say(e);if(this.ot)return this.over||(this.o===o?this.otNext():this.end());if(this.ck<=0&&this.q===4)return this.turn();if(this.ck<=0&&this.q===2)return this.turn();this.turn();this.kick(o)},
  lose:function(y){ /* the other side takes over, y measured by the side that had it */
    if(this.ot)return this.otNext();if(this.turn())return;this.start(1-this.o,100-y)},
  /* What the coach would call */
  coach:function(){
    var o=this.o,m=this.sc[o]-this.sc[1-o],f=this.to-this.y,z=100-this.y,L=this.ot?900:this.ck,r=this.r,q4=this.q===4&&!this.ot,late=q4&&L<300,s=this.t[o].style||0;
    if(q4&&m>0&&L<40*(5-this.d)&&L<125)return "kneel";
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
    if(this.over)return;var S=this,r=this.r,o=this.o,u=1-o,A=this.t[o],B=this.t[u],T=this.tm[o],y=this.y,f=this.to-y,z=100-y,m=this.sc[o]-this.sc[u];
    c=c||this.coach();var D=DEF[dc||this.dcoach()],e={o:o,y:y,d:this.d,to:this.to,y2:y},rush=!this.ot&&(this.q===2&&this.ck<110||this.q===4&&m<0&&this.ck<240),tick=rush?17:(this.q===4&&m>0&&this.ck<420?38:29)-(A.tempo||0)*5;
    if(c==="kneel"){this.run(40);e.k="kneel";e.tx=A.ab+" takes a knee.";this.say(e);if(this.turn())return;this.d++;if(this.d>4)this.lose(y);return}
    if(c==="fg"){
      var ds=z+17,k=(A.p.K||[])[0],ok=r()<1/(1+Math.exp((ds-52.5-(A.u.k-76)*.22)/5.6));this.run(5);this.add(k,"fga",1);e.k="fg";e.ok=ok;if(ok){this.add(k,"fgm",1);this.score(o,3)}
      e.tx=(k?k.n:"The kicker")+" "+(ok?"makes":"misses")+" from "+ds+" yards.";if(ok)e.so=o;this.say(e);
      if(this.ot)return this.otNext();if(ok){if(!this.turn())this.kick(o);return}return this.lose(Math.min(80,y-7<1?1:y-7))}
    if(c==="punt"){
      var g=Math.round(42+(A.u.p-76)*.12+gauss(r)*7),l=y+g;if(l>=100)l=r()<.4?92+Math.floor(r()*7):80;else l-=r()<.45?Math.floor(r()*14):0;l=Math.max(y+8,Math.min(l,99));this.run(9);e.k="punt";e.y2=l;e.tx=A.ab+" punts "+(l-y)+" yards.";this.say(e);return this.lose(l)}
    if(r()<.056){ /* a flag instead of a play */
      var fl=pick([[-5,"False start",3],[-10,"Holding",2.4],[5,"Defensive offside",1.3],[12,"Pass interference",1.1]],function(x){return x[2]},r),n=fl[0];if(n<0&&y+n<1)n=-Math.floor(y/2);if(y+n>98)n=Math.floor(z/2);
      e.k="pen";this.y=y+n;e.y2=this.y;this.tm[n<0?o:u].pen++;e.tx="Flag: "+fl[1].toLowerCase()+", "+Math.abs(n)+" yards.";this.run(6);if(n===12||this.y>=this.to){this.d=1;this.to=Math.min(100,this.y+10);T.fd++}this.say(e);this.turn();return}
    T.pl++;var hm=this.ed[o]-(Math.abs(m)>27&&this.q>2?(m>0?2.4:-1.2):0),gain=0,ball=null,inb=true,third=this.d===3;if(third)T.d3++;
    var tk=function(run,deep){var l=[];[["EDGE",3],["IDL",3],["LB",3],["CB",3],["S",2]].forEach(function(x){(B.p[x[0]]||[]).slice(0,x[1]).forEach(function(p,i){l.push([p,(run?{EDGE:.9,IDL:.9,LB:2.3,CB:.6,S:1.2}:{EDGE:.25,IDL:.2,LB:1.6,CB:1.4,S:1.5})[x[0]]*(deep&&(x[0]==="S"||x[0]==="CB")?2:1)*(1-i*.18)*Math.exp((p.o-70)*.02)])})});return l.length?pick(l,function(x){return x[1]},r)[0]:null};
    if(c==="run"){
      var dr=(A.u.ro-B.u.rd)/SC+hm*.18,q=(A.p.QB||[])[0],qr=q?((q.i*7919)%100)/100:0,byq=r()<.08+qr*.15;
      ball=byq?q:pick((A.p.RB||[]).slice(0,3),function(p,i){return [5,3,1.4][i]*Math.exp((p.o-70)*.02)},r);
      gain=3.9+dr*1.12+D.r+gauss(r)*2.9-(f<=2?.5:0);if(r()<clamp(.075*(1+dr*.32)*D.b,.012,.22))gain+=7-11*Math.log(1-r()*.985);if(A.oplan==="run")gain+=.25;gain=Math.max(-5,Math.round(gain));
      if(gain>=z){gain=z}if(y+gain<1)gain=1-y;T.ry+=gain;this.add(ball,"car",1);this.add(ball,"ry",gain);e.k="run"}
    else{
      var Y=TY[c]||TY.med,dp=(A.u.po-B.u.pd)/SC+hm*.18,Q=(A.p.QB||[])[0],qn=Q?Q.n:"The quarterback";if(A.oplan==="quick"&&c==="short")dp+=.25;if(A.oplan==="deep"&&c==="deep")dp+=.25;
      if(r()<clamp((Y.sk+D.s)*(1-dp*.26),.008,.2)){gain=-Math.min(y-1,4+Math.floor(r()*7));var by=pick([].concat((B.p.EDGE||[]).slice(0,3),(B.p.IDL||[]).slice(0,3),(B.p.LB||[]).slice(0,2)),function(p){return Math.exp((p.o-70)*.05)*(p.p==="EDGE"?2:p.p==="IDL"?1:.6)},r);
        e.k="sack";this.add(by,"sk",1);this.add(by,"tk",1);T.ry+=gain;this.tm[u].sk++;e.tx=qn+" is sacked by "+(by?by.n:"the rush")+" for "+(-gain)+".";
        if(y<=4&&r()<.35){this.run(8);this.score(u,2);e.k2="saf";e.so=u;e.tx+=" Safety!";this.say(e);if(this.ot)return this.end();if(this.turn())return;return this.start(u,30+Math.floor(r()*12))}}
      else{
        var l=[];(A.p.WR||[]).slice(0,5).forEach(function(p,i){l.push([p,[5,3.9,2.9,1,.6][i]*(c==="deep"?1.25:1)])});(A.p.TE||[]).slice(0,2).forEach(function(p,i){l.push([p,[2.5,.7][i]*(c==="deep"?.45:1)])});(A.p.RB||[]).slice(0,2).forEach(function(p,i){l.push([p,[2,.8][i]*(c==="short"?1.3:c==="deep"?.05:.35)])});
        ball=l.length?pick(l,function(x){return x[1]*Math.exp((x[0].o-70)*.025)},r)[0]:null;this.add(Q,"att",1);this.add(ball,"tgt",1);
        var air=Math.min(z,Y.a+Math.floor(r()*(Y.b-Y.a+1))),ip=clamp(Y.it*(1-dp*.3),.004,.09),cp=clamp(Y.c+dp*.052+D.c-(z<10?.09:z<20?.04:0),.1,.92),x=r();
        if(x<ip){var pk=pick([].concat((B.p.CB||[]).slice(0,3),(B.p.S||[]).slice(0,2),(B.p.LB||[]).slice(0,2)),function(p){return Math.exp((p.o-70)*.04)*(p.p==="LB"?.4:1)},r);this.add(Q,"int",1);this.add(pk,"di",1);T.to++;this.run(7);e.k="int";e.y2=Math.min(99,y+air);
          if(r()<.09){this.add(pk,"dtd",1);this.o=o;return this.pick6(u,e,qn+" is intercepted by "+(pk?pk.n:"the defense")+", who runs it back for a touchdown.")}
          e.tx=qn+" is intercepted by "+(pk?pk.n:"the defense")+".";this.say(e);return this.lose(Math.max(2,y+air>=100?80:y+air-Math.floor(r()*12)))}
        if(x<ip+cp){gain=air+Math.round(-Y.y*(1+dp*.1)*Math.log(1-r()*.985)*(r()<.12*D.b?2.1:.85));if(gain>=z)gain=z;this.add(Q,"cmp",1);this.add(Q,"py",gain);this.add(ball,"rec",1);this.add(ball,"cy",gain);T.py+=gain;e.k="pass"}
        else{e.k="inc";inb=false;e.tx=qn+" misses "+(ball?ball.n:"his man")+(c==="deep"?" deep":"")+"."}}}
    y=this.y=y+gain;T.yd+=gain;e.y2=y;e.g=gain;e.p=ball?ball.i:0;
    if(e.k==="run"||e.k==="pass"){
      var nm=ball?ball.n:"The back",how=e.k==="run"?nm+" runs for "+gain:(((A.p.QB||[])[0]||{n:"Pass"}).n)+" to "+nm+" for "+gain;
      if(y>=100){this.run(7);this.add(ball,e.k==="run"?"rtd":"ctd",1);if(e.k==="pass")this.add((A.p.QB||[])[0],"ptd",1);T.fd++;if(third)T.m3++;return this.td(o,ball,how+(gain===1?" yard.":" yards.")+" Touchdown!",e)}
      var t1=tk(e.k==="run",gain>9);this.add(t1,"tk",1);e.tx=how+(Math.abs(gain)===1?" yard":" yards")+(t1&&r()<.6?", tackled by "+t1.n:"")+".";
      if(r()<.0095){T.to++;this.add(ball,"fum",1);e.tx+=" He fumbles and "+B.ab+" recovers.";e.k2="fum";this.run(8);this.say(e);return this.lose(clamp(y,1,99))}
      if(r()<.012)this.hurt.push([o,ball]);if(r()<.012&&t1)this.hurt.push([u,t1])}
    else if(e.k==="sack"&&r()<.012)this.hurt.push([o,(A.p.QB||[])[0]]);
    else if(r()<.011){var ln=[].concat((A.p.T||[]).slice(0,2),(A.p.IOL||[]).slice(0,3));if(ln.length)this.hurt.push([o,ln[Math.floor(r()*ln.length)]])}
    this.run(inb?tick+Math.floor(r()*8)-(gain>=f&&!this.ot&&(this.q===2||this.q===4)&&this.ck<120?10:0):6);
    var mv=y>=this.to;if(mv){T.fd++;if(third)T.m3++;this.d=1;this.to=Math.min(100,y+10)}else this.d++;
    if(this.d>4){e.tx+=" Turnover on downs.";e.k2="dn";this.say(e);return this.lose(y)}
    this.say(e);this.turn()},
  pick6:function(u,e,tx){this.score(u,6);if(this.ot){e.tx=tx;e.k2="td";e.so=u;this.say(e);return this.end()}var x=this.pat(u);e.tx=tx+x;e.k2="td";e.so=u;this.say(e);if(this.turn())return;this.kick(u)},
  finish:function(){var i=0;while(!this.over&&i++<900)this.step();return this}};
var api={Game:Game,units:units,gauss:gauss,clamp:clamp,pick:pick};
if(typeof module!=="undefined")module.exports=api;else root.CFBSim=api;
})(this);
