/* The game screen: the field with all 22 men on it, the controls, the win chance and the box score. The drawing is the NFL
   page's own (its gdScene, gdStep and gdDraw), fed with the snaps sim.js logs. ui.js opens it with CFBGame.open. */
(function(){
"use strict";
var Sim=window.CFBSim,$=function(i){return document.getElementById(i)},GD=null,GDSP=1,GDCM="big";
try{GDSP=+localStorage.getItem("cfb-gds")||1;GDCM=/^(none|all|both)$/.exec(localStorage.getItem("cfb-call"))?localStorage.getItem("cfb-call"):"big"}catch(e){}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;")}
function cap1(s){return s.charAt(0).toUpperCase()+s.slice(1)}
function ord(n){var s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])}
function pl2(n,w){return n+" "+w+(n===1?"":"s")}
function lum(hex){var c=[1,3,5].map(function(i){var v=parseInt(hex.substr(i,2),16)/255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]}
function cr(a,b){var x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
function ink(hex){return cr(hex,"#ffffff")>=cr(hex,"#06080c")?"#ffffff":"#06080c"}
function hash32(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}h^=h>>>16;h=Math.imul(h,2246822507);h^=h>>>13;return h>>>0}
function rng(s){return Sim.seeded(hash32(String(s))|0)}
/* A team as the drawing code wants it. ab is home, then away */
function teamBy(ab){return GD.tm[GD.G.ab.indexOf(ab)]}
function gdNm(q){return Sim.last(q.n)}
function gdDn(e){return e.d?ord(e.d)+" & "+(e.to>=100?"goal":Math.max(1,e.to-e.y)):""}
function gdClk(c){return Math.floor(c/60)+":"+("0"+c%60).slice(-2)}
/* Overtime has no clock */
function gdWhen(e,end){return e.q===5?(e.ot>1?e.ot:"")+"OT":ord(e.q)+" "+gdClk(end?e.ck2:e.ck)}
function gdSpot(ab,op,y){return y===50?"midfield":y<50?"the "+ab+" "+Math.max(1,y):"the "+op+" "+Math.max(1,100-y)}
function gdPos(ab,op,y){return y===50?"50":y<50?ab+" "+Math.max(1,y):op+" "+Math.max(1,100-y)}

/* ---------- The field ---------- */
/* The field, seen from the stands. x runs 0 to 120 with the end zones, z from the far sideline (0) to the near one (53.3).
   The home team always drives to the right */
function gdCam(W,H){var top=H*.23,near=H-8,S=(near-top)/29.13,F=S*118;return {W:W,H:H,S:S,F:F,top:top,hor:top-94*F/171.3,x:60}}
function gdPt(C,x,z,h){var f=C.F/(118+53.3-z);return [C.W/2+(x-C.x)*f,C.hor+(94-(h||0))*f,f]}
function gdX(o,y){return o===0?y+10:110-y}
/* Everyone's paths for one play: who runs where and when, and how the ball travels */
/* How fast each spot can run, in yards a second */
var GDV={QB:7.6,RB:8.8,WR:9.3,TE:8.4,OL:6.4,DL:7.4,LB:8.4,CB:9.3,S:9.1,K:6.5,H:8,C:9,B:8.2,R:9.2};
/* One play as 22 men: some follow a drawn path (the ball carrier, the quarterback, receivers), and the rest have a job.
   bk is the man a player blocks, man the one he covers, ch says how he chases the ball. The carrier always ends on the
   right yard line, and tacklers leave their blocks just in time to meet him there */
function gdScene(e,G,prev){
  var o=e.o,s=o===0?1:-1,X=gdX(o,e.y),r=rng("scene|"+G.k+"|"+e.i),z0=26.65+[-5,0,5][Math.floor(r()*3)],P=[],f={P:P,o:o,ball:[],who:[],T:1,e:e,los:X,fd:e.to&&e.to<100?gdX(o,e.to):null},cz=function(z){return Math.max(1.5,Math.min(51.8,z))},cx=function(x){return Math.max(1,Math.min(119,x))};
  var add=function(t,x,z,role){var p={t:t,x:cx(X+s*x),z:cz(z),role:role,path:null,cap:GDV[role]||8,spd:7+r()*1.5,a:r()*6,vx:0,vz:0};P.push(p);return p},E2=gdX(o,e.y2),A=[],B=[],i,dz=e.dir||0;
  var far=function(p,x,z){return Math.hypot(p.x-x,p.z-z)};
  /* Stand until t0, then run through the points, evenly paced, to get there at t1 */
  var leg=function(p,t0,pts,t1){var q=p.path?p.path[p.path.length-1]:[0,p.x,p.z],l=0,d=[],x=q[1],z=q[2];if(!p.path)p.path=[[0,p.x,p.z]];pts=pts.map(function(c){return [cx(c[0]),cz(c[1])]});if(t0>p.path[p.path.length-1][0])p.path.push([t0,x,z]);pts.forEach(function(c){l+=Math.hypot(c[0]-x,c[1]-z);d.push(l);x=c[0];z=c[1]});pts.forEach(function(c,i){p.path.push([t0+(t1-t0)*(l?d[i]/l:(i+1)/pts.length),c[0],c[1]])});return p};
  var block=function(a,b,st,til){if(!a||!b||a.path)return;a.bk=b;a.st=st||.5;a.til=til||99;if(!b.by)b.by=a};
  /* Send L after the ball from time see. The man credited with the tackle gets there first if he can, and the carrier's
     run is slowed when nobody could */
  var chase=function(L,see,q){
    var car=f.car[1],m=[f.mx,f.mz],open=e.td||e.pts===6,need=function(p){return far(p,m[0],m[1])/Math.max(.3,f.end-see)/p.cap},W=L.filter(function(p){return !p.path});if(!W.length)return;
    var role=q&&{EDGE:"DL",IDL:"DL",LB:"LB",CB:"CB",S:"S"}[q.g],w=W.slice().sort(function(a,b){return need(a)-need(b)}),t=role&&w.filter(function(p){return p.role===role})[0];if(!t||need(t)>.92)t=w[0];
    if(!open){var nd=need(t);if(nd>.92){var t0=f.car[0],k=(see+(f.end-see)*nd/.92-t0)/(f.end-t0);car.path.forEach(function(c){if(c[0]>t0)c[0]=t0+(c[0]-t0)*k});f.end=f.T=t0+(f.end-t0)*k}}
    f.meet=m;w.splice(w.indexOf(t),1);w.unshift(t);if(!open){f.tk=t;if(q)f.who.push([f.end-.12,t,gdNm(q)])}
    w.forEach(function(p,i){var a=i*2.4+1.2,b=i<4?.95+.3*(i>1):1.8+i*.25;p.ch={see:see,d:open?.7+i*.22:i<2?i*.08:.15+i*.16,ox:-s*(car.t===o?-1:1)*Math.abs(Math.cos(a))*b*(i%3===2?-1:1),oz:Math.sin(a)*b,n:i}})};
  if(e.k==="kick"){
    /* The coverage team lines up at the receiving 40 and nobody but the kicker moves until the ball comes down */
    var K=add(o,-7,28,"K"),far1=60-e.y;for(i=0;i<10;i++)A.push(add(o,far1,[4,9,14,19,24,29.3,34.3,39.3,44.3,49.3][i],"C"));
    for(i=0;i<9;i++)B.push(add(1-o,i<7?far1+6:far1+10.5,i<7?5.5+i*7.05:(i===7?18:35.3),"B"));
    var ly=e.tb?105:92+r()*6,lz=26.65+(r()-.5)*20,land=gdX(o,ly),R=add(1-o,97-e.y,cz(lz+(r()-.5)*5),"R"),R2=add(1-o,95-e.y,lz>26.65?15:38,"R"),tc=3;
    leg(K,.1,[[X,26.65]],.65);leg(K,.65,[[X+s*4,26.65]],1.3);f.ball=[["at",0,X,26.65],["fly",.62,tc,X,26.65,land,lz,24]];
    if(e.tb){f.T=3.3;leg(R,1,[[land-s*2.5,lz]],2.9);return gdBlend(f,prev)}
    leg(R,1.2,[[land,lz]],tc);f.mx=E2;f.mz=cz(lz+(r()-.5)*22);var kd=Math.hypot(E2-land,f.mz-lz);f.car=[tc,R];f.end=f.T=tc+.15+kd/7.9;leg(R,tc,[[land+(E2-land)*.45,cz((lz+f.mz)/2+(r()-.5)*7)],[E2,f.mz]],f.end);f.ball.push(["on",tc,R]);if(e.q0)f.who.push([2.3,R,gdNm(e.q0)]);
    chase(A,tc-.35,null);var fr=A.filter(function(p){return p!==f.tk});B.forEach(function(p){var c=fr.slice().sort(function(a,b){return far(a,p.x,p.z)-far(b,p.x,p.z)})[0];if(c){fr.splice(fr.indexOf(c),1);block(p,c,tc-.4)}});block(R2,f.tk,tc);if(f.tk)f.tk.by=null;
    return gdBlend(f,prev)}
  var fg=e.k==="fg"||(e.k==="pat"&&/extra point/.test(e.tx)),punt=e.k==="punt",t0=.5;
  for(i=0;i<5;i++)A.push(add(o,-.7,z0+(i-2)*(fg||punt?1.7:2.3),"OL"));
  if(fg){
    for(i=0;i<4;i++)A.push(add(o,-.9,z0+[-6.8,-5.1,5.1,6.8][i],"OL"));var H2=add(o,-7,z0+.6,"H"),KK=add(o,-9.5,z0-1.8,"K");
    for(i=0;i<9;i++)B.push(add(1-o,.9,z0+(i-4)*1.7,"DL"));B.push(add(1-o,5,z0,"LB"),add(1-o,7,z0+4,"LB"));var ls=A.slice().sort(function(a,b){return a.z-b.z});ls.forEach(function(p,i){block(p,B[i],.5)});f.gd=[H2.x,H2.z];
    var good=e.gd||e.pt===1,tx=gdX(o,100)+s*10,wd=good?(r()-.5)*4:(r()<.5?-1:1)*(4.6+r()*3),fl=1.15+Math.abs(tx-X)*.018;f.ball=[["at",0,X,z0],["fly",t0,t0+.35,X,z0,H2.x,H2.z,1.2],["fly",t0+.75,t0+.75+fl,H2.x,H2.z,tx+s*4,26.65+wd,good?17:15]];leg(KK,t0+.25,[[H2.x,H2.z]],t0+.75);leg(KK,t0+.75,[[H2.x+s*2,H2.z+1]],t0+1.3);leg(H2,0,[[H2.x,H2.z]],1);f.T=t0+.75+fl;f.kn=1;if(e.by)f.who.push([0,KK,gdNm(e.by)]);return gdBlend(f,prev)}
  if(punt){
    /* Gunners sprint down the sidelines against a jammer each; the line blocks first, then follows */
    A.push(add(o,-.9,z0-5.1,"OL"),add(o,-.9,z0+5.1,"OL"));var g1=add(o,-.6,4,"C"),g2=add(o,-.6,49.3,"C"),pp=add(o,-6,z0+2,"H"),Pn=add(o,-14,z0,"K");
    for(i=0;i<7;i++)B.push(add(1-o,.9,z0+(i-3)*1.75,"DL"));B.push(add(1-o,5,z0,"LB"));var j1=add(1-o,1.2,4.6,"CB"),j2=add(1-o,1.2,48.7,"CB"),tk=1.55,net=e.y2-e.y,td=e.td,nice=/nice return/.test(e.tx),fair=!td&&(/Fair catch/.test(e.tx)||e.y2>=88),rl=td||fair?0:Math.min(97-e.y2,nice?Math.max(8,Math.min(22,44-net)):3+Math.floor(r()*6)),gy=e.y2+rl,hang=Math.max(2.5,Math.min(4.3,(gy-e.y)*.072)),tc2=tk+hang,lx=gdX(o,gy),bz=cz(26.65+(r()-.5)*26);
    var RR=add(1-o,Math.min(98-e.y,gy-e.y+3),cz(bz+(r()-.5)*7),"R");f.gd=[Pn.x,Pn.z];f.ball=[["at",0,X,z0],["fly",t0,t0+.55,X,z0,Pn.x,Pn.z,1.5],["on",t0+.55,Pn],["fly",tk,tc2,Pn.x+s*1.5,Pn.z,lx,bz,26]];leg(Pn,t0+.55,[[Pn.x+s*1.5,Pn.z]],tk);if(e.pn)f.who.push([0,Pn,gdNm(e.pn)]);
    leg(RR,tk+.3,[[lx,bz]],tc2-.15);if(e.q0)f.who.push([tk+.8,RR,gdNm(e.q0)]);
    var ls2=A.slice().sort(function(a,b){return a.z-b.z});ls2.forEach(function(p,i){block(p,B[i],.5,tk+.1)});
    if(fair){f.T=tc2+.35;f.ball.push(["on",tc2,RR]);f.meet=[lx,bz];[g1,g2,pp].concat(A).forEach(function(p,i){var a=i*1.9;p.ch={see:i<2?.5:tk,d:.4+i*.2,ox:-s*(3+i*.7)*Math.abs(Math.cos(a)),oz:Math.sin(a)*(3+i*.5),n:i<2?1:9};if(i<2)p.see=1});f.end=tc2;f.car=[tc2,RR]}
    else{f.car=[tc2,RR];if(td){f.mx=gdX(o,-4);f.mz=bz>26?46:7;f.end=f.T=tc2+Math.abs(f.mx-lx)/9.6+.3;leg(RR,tc2,[[lx+(f.mx-lx)*.12,f.mz],[f.mx,f.mz]],f.end)}else{f.mx=E2;f.mz=cz(bz+(r()-.5)*12);f.end=f.T=tc2+.15+Math.hypot(E2-lx,f.mz-bz)/7.4;leg(RR,tc2,[[(lx+E2)/2,cz((bz+f.mz)/2+(r()-.5)*4)],[E2,f.mz]],f.end)}
      f.ball.push(["on",tc2,RR]);chase([g1,g2],.5,null);var t9=f.tk,mm=f.meet;[pp].concat(A).forEach(function(p,i){p.ch={see:tk+.1,d:(td?.9:.35)+i*.18,ox:-s*(1.4+i*.3),oz:(i%2?1:-1)*(1+i*.4),n:4+i}})}
    block(j1,g1,.45);block(j2,g2,.45);B.forEach(function(p,i){p.fo=[tk+.4,RR,4+i]});
    return gdBlend(f,prev)}
  /* Fouls that happen once the ball is snapped: the play goes on, and the flag comes out where and when it happened */
  if(e.k==="pen"&&!e.live&&!/^(false start|defensive offside)$/.test(e.nm)){
    var pi=e.nm==="pass interference",hr=/^(offensive )?holding$/.test(e.nm),rn=e.nm==="offensive holding"&&r()<.55,bk=G.T.cast[o].filter(function(q){return q.g==="RB"})[0],wq=G.T.cast[o].filter(function(q){return q.g==="WR"})[0]||null;
    var gn=Math.min(98-e.y,3+Math.floor(r()*7)),fe=Object.assign({},e,{live:1,td:0,tk:null,by:null},rn?{k:"run",c:bk,g:gn,y2:e.y+gn}:{k:"inc",c:pi&&e.fq||wq,g:0,y2:e.y,air:pi?Math.max(6,Math.min(104-e.y,e.y2-e.y)):Math.min(100-e.y,7+Math.floor(r()*8))}),q=gdScene(fe,G,prev),
      of=q.P.filter(function(p){return p.t===o}),df=q.P.filter(function(p){return p.t!==o}),of5=of.filter(function(p){return p.role==="OL"}),qb=of.filter(function(p){return p.role==="QB"})[0];
    q.fe=fe;q.e=e;var ft=1.35,man=of5[r()<.5?1:3];
    if(pi){ft=q.tC-.3;man=q.who.length>1?q.who[1][1]:df[0]}else if(e.nm==="defensive holding"){ft=1.2;man=df.filter(function(p){return p.role==="CB"})[0]}
    else if(e.nm==="roughing the passer"){ft=q.tT+.5;man=qb;var hit=df.filter(function(p){return p.role==="DL"})[r()<.5?1:2];hit.by=null;hit.path=[[0,hit.x,hit.z],[.5,hit.x,hit.z],[ft-.1,X-s*6.6,z0]]}
    q.foul=[ft,man];q.T=Math.max(q.T,ft+1);return q}
  /* Scrimmage. The defense shows its look first */
  var run=e.k==="run",cl=e.cl||(run?(e.c.g==="WR"?"sweep":dz?"off":"dive"):""),qbr=run&&e.c===G.T[o].qb&&G.T[o].qb;if(qbr)cl=cl==="sneak"?cl:"keep";
  var fm=e.fm||"",deepB=/^(single|iform|heavy)$/.test(fm),under=deepB||cl==="sneak"||(run&&!e.cl&&e.g<=3&&e.y>94),Q=add(o,under?-1.4:fm==="pistol"?-4:-5,z0,"QB"),B1=add(o,deepB||fm==="pistol"?-7.2:under?-6:-5.3,z0+(under||fm==="pistol"?0:2.6),"RB"),te=add(o,-.8,z0+(r()<.5?-6.9:6.9),"TE"),w=[add(o,-.6,5.5,"WR"),add(o,-.6,47.8,"WR"),add(o,-1.4,z0+(te.z>z0?-11:11),"WR")],OL=A.slice(),tz=te.z>z0?1:-1;
  /* Who the formation swaps in: a fourth receiver, a fullback, or two more tight ends */
  var put=function(p,x,z,role){p.x=cx(X+s*x);p.z=p.sz=cz(z);p.role=role;p.cap=GDV[role]||8.2};
  if(fm==="spread")put(te,-1.4,z0+tz*11,"WR");else if(fm==="iform")put(w[2],-4.3,z0,"FB");else if(fm==="heavy"){put(w[1],-.8,z0-tz*6.9,"TE");put(w[2],-1.2,z0+tz*9.2,"TE")}
  f.te=te;A.push(Q,B1,te);A=A.concat(w);
  for(i=0;i<4;i++)B.push(add(1-o,.9,z0+[-6,-1.7,1.9,6.1][i],"DL"));for(i=0;i<3;i++)B.push(add(1-o,4.6,z0+(i-1)*5.2,"LB"));
  var cb=[add(1-o,Math.min(6,108-e.y),5.8,"CB"),add(1-o,Math.min(6,108-e.y),47.4,"CB")],sf=[add(1-o,Math.min(13,107-e.y),17,"S"),add(1-o,Math.min(13,107-e.y),36,"S")];B=B.concat(cb,sf);if(fm==="heavy"){cb[1].x=cx(X+s*Math.min(3.5,108-e.y));cb[1].z=cz(z0-tz*10.5)}else if(fm==="spread"&&e.look!=="blitz"){B[tz>0?6:4].z=cz(z0+tz*9.5)}
  if(e.look==="box"){B[4].x=B[5].x=B[6].x=cx(X+s*3);sf[0].x=cx(X+s*5.5);sf[0].z=cz(z0-8)}else if(e.look==="blitz"){[4,5,6].forEach(function(i,k){B[i].x=cx(X+s*1.7);B[i].z=cz(z0+(k-1)*3.2)})}else if(e.look==="deep"){sf.forEach(function(p){p.x=cx(X+s*Math.min(18,107-e.y))})}
  f.ball=[["at",0,X,z0],["fly",.5,.72,X,z0,Q.x,Q.z,.4],["on",.72,Q]];var T0=.72,cname=e.c?gdNm(e.c):"",qnm=G.T[o].qb?gdNm(G.T[o].qb):"";
  if(e.k==="pen"){/* Somebody moves before the snap, and the play never starts */
    var ju=e.nm==="false start"?OL[[0,1,3,4][Math.floor(r()*4)]]:B[Math.floor(r()*4)];leg(ju,.3,[[ju.x+s*(ju.t===o?1:-1.8),ju.z]],.6);f.foul=[.45,ju];f.T=1.5;f.ball=[["at",0,X,z0]];return gdBlend(f,prev)}
  if(e.k==="set"||e.k==="pen"||e.k==="knee"||e.k==="pat"||e.k==="end"){f.T=e.k==="pen"?1.1:.7;f.flag=e.k==="pen"?[X-s*3,z0+8]:null;f.ball=[["at",0,X,z0]];if(e.k==="knee"){f.ball.push(["fly",.3,.45,X,z0,Q.x,Q.z,.4],["on",.45,Q])}return gdBlend(f,prev)}
  var xEnd=e.td?gdX(o,103):E2,endz=function(z,n){return cz(z+(r()-.5)*Math.min(18,3+Math.abs(n)*.6))},tq=e.tk&&e.tk[0]||null;
  f.run=run;f.gd=[X-s*7.4,z0];
  /* Up front: each lineman has a man, the center helps or climbs to a linebacker */
  block(OL[0],B[0]);block(OL[1],B[1]);block(OL[3],B[2]);block(OL[4],B[3]);
  if(run){
    var sd=dz||(r()<.5?-1:1),wr=!qbr&&e.c.g==="WR",cr=qbr?Q:wr?w[2]:B1;if(wr)sd=w[2].z>z0?-1:1;
    var wide={pitch:13,stretch:8.5,draw:1.8,dive:1.15,off:5.8,sweep:14,sneak:.5,keep:6}[cl]||3,gap=cz(z0+sd*wide),t1={pitch:1.3,draw:1.75,stretch:1.05,dive:.98,off:1.05,sweep:1.35,sneak:T0+.05,keep:T0+.3}[cl]||1.05,hx=X-s*3.8,ez=endz(gap,e.g),dist=Math.hypot(xEnd-X,ez-gap),fl=(deepB||fm==="pistol")&&/^(dive|stretch|off)$/.test(cl),v=e.g>15||e.td?8.7:6.9,t2;
    f.lane=gap;f.dv=e.g>7?1.1:e.g>2?.7:e.g>0?.2:-.7;
    if(cl==="sneak"){t2=t1+.35;leg(Q,t1,[[X-s*.3,gap]],t2)}
    else if(cl==="keep"){t2=t1+Math.hypot(5,gap-z0)/7;leg(Q,T0,[[Q.x-s*.6,Q.z]],t1);leg(Q,t1,[[X-s*.5,gap]],t2)}
    else if(cl==="draw"){leg(Q,T0,[[X-s*6.4,z0]],1.5);leg(cr,1.2,[[X-s*6,z0+.7]],t1);t2=t1+.9;leg(cr,t1,[[X-s*.4,gap]],t2)}
    else if(cl==="pitch"){f.ball.push(["fly",.85,t1,Q.x,Q.z,X-s*6.5,z0+sd*6,.9]);leg(cr,.45,[[X-s*6.5,z0+sd*6]],t1);t2=t1+Math.hypot(6,7)/7.6;leg(cr,t1,[[X-s*4.2,z0+sd*10.5],[X-s*.4,gap]],t2)}
    else if(cl==="sweep"){leg(cr,.02,[[Q.x+s*.5,Q.z-sd*.5]],t1);t2=t1+Math.hypot(4.5,14)/8.2;leg(cr,t1,[[X-s*3.6,z0+sd*8],[X-s*.4,gap]],t2)}
    else if(fl){t1=1.12;if(deepB)leg(Q,T0,[[hx-s*.2,z0-sd*.7]],t1);leg(cr,.5,[[hx,z0+sd*.2]],t1);t2=t1+Math.max(.45,Math.hypot(3.4,gap-z0)/7.4);leg(cr,t1,cl==="stretch"?[[X-s*2.4,z0+sd*wide*.75],[X-s*.4,gap]]:[[X-s*.4,gap]],t2)}
    else{leg(cr,.5,[[Q.x+s*.4,Q.z+(cr.z>Q.z?.5:-.5)]],t1);t2=t1+Math.max(.45,Math.hypot(X-s*.4-Q.x,gap-Q.z)/7);leg(cr,t1,cl==="stretch"?[[X-s*2.6,z0+sd*wide*.75],[X-s*.4,gap]]:[[X-s*.4,gap]],t2)}
    f.car=[t1,cr];f.end=f.T=t2+Math.max(.3,dist/v);f.mx=cx(xEnd);f.mz=ez;leg(cr,t2,e.g>6?[[X+(xEnd-X)*.5,cz((gap+ez)/2+(r()-.5)*5)],[xEnd,ez]]:[[xEnd,ez]],f.end);if(!qbr)f.ball.push(["on",t1,cr]);f.who.push([t1,cr,cname]);
    if(cr!==Q&&!Q.path)leg(Q,t1,[[Q.x-s*2,Q.z-sd*1.5]],t1+1.2);
    chase(B,t1-(cl==="draw"?0:.2),tq);
    /* Second level: center and tight end to linebackers, receivers to the men across from them, a lead blocker outside */
    var lb=B.slice(4,7).filter(function(p){return p!==f.tk}),near=function(L,p){return L.slice().sort(function(a,b){return far(a,p.x,p.z)-far(b,p.x,p.z)})[0]},c1=near(lb,OL[2]);block(OL[2],c1,.7);lb=lb.filter(function(p){return p!==c1});var c2=near(lb,te);block(te,c2,.5);
    [[w[0],cb[0]],[w[1],cb[1]],[w[2],near(sf,w[2])]].forEach(function(m){if(m[0]!==cr&&m[0].role==="WR"||m[0]===w[1])block(m[0],m[1],.5)});if(w[2].role!=="WR")block(w[2],lb.filter(function(p){return p!==c2})[0]||near(sf,w[2]),fm==="iform"?.55:.5);if(cr!==B1){lb=lb.filter(function(p){return p!==c2});block(B1,lb[0]||near(sf,{x:X,z:gap}),.7)}if(cr===w[2]||cl==="pitch"){var pu=OL[sd>0?3:1];pu.bk=null;var fd=B[sd>0?2:1];if(fd.by===pu)fd.by=OL[2];OL[2].bk=fd;block(pu,cb[sd>0?1:0],.55)}
    return gdBlend(f,prev)}
  /* Passes: a pocket, routes that take as long as they should, and a throw that meets the receiver */
  var rush=e.look==="blitz"?B[5]:null;if(rush)rush.rs=1;
  var routes=function(tg,tE){if(fm==="iform")leg(w[2],.6,[[X+s*.5,z0-tz*7],[X+s*3,z0-tz*12]],2.4);w.concat([te]).forEach(function(p){if(p===tg||p.role==="FB")return;var dp=6+r()*12,br=(r()-.5)*16;leg(p,.5,[[p.x+s*dp*.65,p.z],[p.x+s*dp,p.z+br*.6],[p.x+s*(dp+4),p.z+br*1.3]],.5+(dp+6+Math.abs(br))/7.6)});
    if(B1!==tg&&!B1.path){if(rush)block(B1,rush,.5);else leg(B1,.75,[[X-s*3,z0+(r()<.5?-3:3)],[X-s*1,z0+(r()<.5?-7:7)]],2.6)}
    cb[0].man=w[0];cb[1].man=w[1];B[w[2].z>z0?6:4].man=w[2];B[te.z>z0?6:4].man=B[te.z>z0?6:4].man||te;if(!rush)B[5].man=B1;sf.forEach(function(p){p.zone=1})};
  if(e.k==="sack"){
    var wh={EDGE:[0,3],IDL:[1,2],LB:[5,4,6],CB:[7,8],S:[9,10]}[e.by&&e.by.g]||[0,3],rs=B[wh[Math.floor(r()*Math.min(2,wh.length))]],ts=Math.max(2.4,.6+far(rs,E2,z0)/5.6)+r()*.4,sz=rs.z>z0?2:-2;leg(Q,T0,[[X-s*7,z0]],1.5);leg(Q,ts-.7,[[E2,z0+sz]],ts);routes(null);rs.man=null;rs.zone=0;rs.rs=1;if(rs.role!=="DL")rs.by=null;
    f.car=[T0,Q];f.mx=cx(E2);f.mz=z0+sz;f.end=f.T=ts;f.meet=[f.mx,f.mz];f.tk=rs;rs.ch={see:.5,d:0,ox:s*.9,oz:sz>0?.4:-.4,n:0};f.who.push([0,Q,qnm],[ts-.6,rs,e.by?gdNm(e.by):""]);f.sack=1;return gdBlend(f,prev)}
  var air=e.air||0,ff=cl==="trick",scr=air<=0,rb=e.c&&e.c.g==="RB",tg=!e.c?null:rb?B1:gdTg(G,o,e.c,fm,w,te,Math.floor(r()*3)),cX=X+s*air,cZ=tg?cz(tg.z<20?tg.z+3+dz*4:tg.z>33?tg.z-3+dz*4:tg.z+dz*7):r()<.5?-2:55;if(rb&&air<=1)cZ=cz(z0+(dz||1)*8);if(scr&&!rb&&tg)cZ=cz(tg.z+(tg.z>z0?-2:2));if(!tg)cX=X+s*(6+r()*10);
  var tf=(scr?.45:.42)+Math.abs(air)*.027,tC=Math.max(T0+(ff?2.1:scr?.8:.85)+tf,tg?.5+far(tg,cX,cZ)/8.6+(air>8?.15:0):0),tT=tC-tf;
  if(ff&&(deepB||fm==="pistol")){leg(B1,.5,[[X-s*4,z0+.5]],1.05);leg(Q,T0,[[X-s*4.2,z0-.3]],1.05);leg(B1,1.05,[[X-s*2.2,z0+1.6]],1.6);f.ball.push(["on",1.05,B1],["fly",1.65,2.05,X-s*2.2,z0+1.6,X-s*7,z0,1],["on",2.05,Q]);leg(Q,1.05,[[X-s*7.2,z0]],2)}else if(ff){leg(B1,.5,[[Q.x+s*.5,Q.z+.6]],1.05);leg(B1,1.05,[[X-s*2.2,z0+1.6]],1.6);f.ball.push(["on",1.05,B1],["fly",1.65,2.05,X-s*2.2,z0+1.6,X-s*7,z0,1],["on",2.05,Q]);leg(Q,1.05,[[X-s*7.2,z0]],2)}else leg(Q,T0,[[X-s*7.4,z0]],Math.min(tT-.05,1.6));
  f.ball.push(["fly",tT,tC,X-s*7.4,z0,cX,cZ,Math.min(9,2+Math.abs(air)*.18)]);f.who.push([0,Q,qnm]);if(tg&&(!ff||tg!==B1)){f.who.push([tT,tg,cname]);leg(tg,.5,air>6?[[tg.x+(cX-tg.x)*.7,tg.z],[cX,cZ]]:[[cX,cZ]],tC)}
  routes(tg);f.tT=tT;f.tC=tC;f.deep=air>16;
  /* On a screen the inside linemen let their men go and get out in front */
  if(scr&&e.k==="pass"){var ou=B.slice(4).sort(function(a,b){return far(a,cX,cZ)-far(b,cX,cZ)});[1,2,3].forEach(function(i,k){OL[i].bk=null;block(OL[i],ou[k+1],1)});[1,2].forEach(function(i){B[i].by=null;B[i].rs=1})}else if(!rush)OL[2].bk=B[r()<.5?1:2],OL[2].st=.5,OL[2].til=99;else block(OL[2],B[5],.5);
  var pick=function(L){return L.slice().sort(function(a,b){return far(a,cX,cZ)/a.cap-far(b,cX,cZ)/b.cap})[0]},cover=B.filter(function(p){return tg&&p.man===tg})[0];
  if(e.k==="pass"){var yac=Math.abs(xEnd-cX),ez2=endz(cZ,yac);if(e.td&&air===e.g){xEnd=cX+s*2;ez2=cZ}
    f.car=[tC,tg];f.mx=cx(xEnd);f.mz=ez2;f.end=f.T=tC+Math.max(.35,Math.hypot(xEnd-cX,ez2-cZ)/(e.td||yac>15?8.6:7.2));leg(tg,tC,yac>6?[[(cX+xEnd)/2,cz((cZ+ez2)/2+(r()-.5)*4)],[xEnd,ez2]]:[[xEnd,ez2]],f.end);f.ball.push(["on",tC,tg]);chase(B.filter(function(p){return p.role!=="DL"||scr}),tT+.15,tq);B.slice(0,4).forEach(function(p,i){if(!p.ch)p.ch={see:tC,d:1+i*.3,ox:0,oz:i-1.5,n:9}})}
  else if(e.k==="inc"){f.T=tC+.55;f.ball.push(["fly",tC,tC+.5,cX,cZ,cX+s*3,cZ+(r()-.5)*4,.8]);if(tg)leg(tg,tC,[[cX+s*2.5,cZ+.8]],tC+.6);if(e.by&&tg){var db=cover&&cover.role!=="LB"?cover:pick(cb.concat(sf));db.man=null;db.zone=0;leg(db,.7,[[cX+s*.7,cZ-.5]],tC);leg(db,tC,[[cX+s*2.6,cZ-1.2]],tC+.6);f.who.push([tC-.1,db,gdNm(e.by)])}}
  else{var dv=e.by&&e.by.g==="LB"&&air<16?pick(B.slice(4,7)):pick(cb.concat(sf)),bk=e.r2!=null?gdX(o,e.r2?e.r2:-3):cX;dv.man=null;dv.zone=0;leg(dv,.7,[[cX,cZ]],tC);var bz2=cz(cZ+(cZ>26?-1:1)*Math.min(14,Math.abs(bk-cX)*.4));f.car=[tC,dv];f.mx=cx(bk);f.mz=bz2;f.end=f.T=tC+Math.max(.5,Math.hypot(bk-cX,bz2-cZ)/8.2);leg(dv,tC,[[(cX+bk)/2,cz((cZ+bz2)/2+(cZ>26?3:-3))],[bk,bz2]],f.end);f.ball.push(["on",tC,dv]);f.who.push([tC,dv,e.by?gdNm(e.by):""]);
    if(tg)leg(tg,tC,[[cX-s*.8,cZ+.4]],tC+.2);/* now the offense has to make the tackle */
    A.forEach(function(p){var c=p.path?gdOn(p,tC):[p.x,p.z];p.at=c});var keep=A.map(function(p){return [p.x,p.z,p.path]});A.forEach(function(p){p.x=p.at[0];p.z=p.at[1];p.path=null});chase(A,tC+.2,null);A.forEach(function(p,i){p.x=keep[i][0];p.z=keep[i][1];p.path=keep[i][2];p.off=tC+.2});B.forEach(function(p,i){if(p!==dv){p.fo=[tC+.3,dv,3+i];p.by=null}})}
  return gdBlend(f,prev)}
/* Where a receiver lines up: the starters keep their spots, so the name on a man is the same before and after the snap */
function gdTg(G,o,q,fm,w,te,i){
  var k=G.T.cast[o].filter(function(x){return x.g===q.g}).indexOf(q);
  if(q.g==="TE")return fm==="heavy"&&k>0&&k<3?w[k]:te;if(fm==="spread")return k===3?te:w[k>=0&&k<3?k:i];
  var n=fm==="heavy"?1:fm==="iform"?2:3;return w[k>=0&&k<n?k:i%n]}
/* Who is who on the field. The men in the play come first, then the lineup, then backups on special teams. Nobody is out there twice */
function gdNames(f,G){
  var e=f.fe||f.e,used={},sp=/^(kick|punt|fg)$/.test(e.k)||(e.k==="pat"&&f.kn),L=[0,1].map(function(t){var c={};G.T.cast[t].forEach(function(q){(c[q.g]=c[q.g]||[]).push(q)});
    /* Tackles outside, guards and the center between them */
    var T=c.T||[],I=c.IOL||[];c.LT=T.filter(function(q,i){return i%2===0});c.RT=T.filter(function(q,i){return i%2});c.LG=[I[0],I[3]].filter(Boolean);c.C=[I[1],I[4]].filter(Boolean);c.RG=[I[2],I[5]].filter(Boolean);return c});
  var set=function(p,q){p.q=q;used[q.id]=1},one=function(p,gs,deep){for(var i=0;i<gs.length&&!p.q;i++){var l=(L[p.t][gs[i]]||[]).filter(function(q){return !used[q.id]});if(l.length)set(p,deep?l[l.length-1]:l[0])}};
  f.who.forEach(function(w){var q=!w[1].q&&[e.c,G.T[f.o].qb,e.by,e.q0,e.pn].concat(e.tk||[]).filter(function(q){return q&&gdNm(q)===w[2]&&!used[q.id]&&(G.T.cast[w[1].t].indexOf(q)>=0)})[0];if(q)set(w[1],q)});
  var by=function(t,role){return f.P.filter(function(p){return p.t===t&&p.role===role})},s=f.o===0?1:-1,o=f.o,u=1-o;
  var ol=by(o,"OL").sort(function(a,b){return s*(a.sz-b.sz)}),x=Math.floor((ol.length-5)/2);if(ol.length>=5)ol.slice(x,x+5).forEach(function(p,i){one(p,[["LT","LG","C","RG","RT"][i],"IOL","T"])});
  by(o,"K").forEach(function(p){one(p,e.k==="punt"?["P","K"]:["K","P"])});if(e.k!=="punt")by(o,"H").forEach(function(p){one(p,["P","QB"],1)});
  by(o,"QB").forEach(function(p){one(p,["QB"])});by(o,"RB").forEach(function(p){one(p,["RB"])});by(o,"FB").forEach(function(p){one(p,["RB","TE"],1)});
  var TE=L[o].TE||[];by(o,"TE").forEach(function(p,i){if(!p.q&&TE[i]&&!used[TE[i].id])set(p,TE[i])});by(o,"TE").forEach(function(p){one(p,["TE","WR"])});
  /* First each starter to his own spot, then whoever is left */
  var wr=by(o,"WR").sort(function(a,b){return (f.te===a)-(f.te===b)}),W=L[o].WR||[];wr.forEach(function(p,i){if(!p.q&&W[i]&&!used[W[i].id])set(p,W[i])});wr.forEach(function(p){one(p,["WR","TE"])});
  if(!sp){var dl=by(u,"DL").sort(function(a,b){return a.sz-b.sz});dl.forEach(function(p,i){one(p,i===0||i===dl.length-1?["EDGE","IDL"]:["IDL","EDGE"])});by(u,"LB").forEach(function(p){one(p,["LB"])});by(u,"CB").forEach(function(p){one(p,["CB","S"])});by(u,"S").forEach(function(p){one(p,["S","CB"])});by(u,"LB").forEach(function(p){one(p,["CB","S","EDGE"])})}
  else{by(u,"R").forEach(function(p){one(p,["WR","CB","RB"],1)});f.P.forEach(function(p){if(!p.q)one(p,p.role==="DL"||p.role==="OL"?["IDL","EDGE","TE","LB","T","IOL"]:p.t===o?["LB","S","CB","TE","WR","RB","EDGE"]:["TE","LB","S","CB","RB","WR","EDGE"],1)})}
  f.nm=1}
var GDRL={QB:"Quarterback",RB:"Running back",FB:"Fullback",WR:"Receiver",TE:"Tight end",OL:"Lineman",DL:"Defensive lineman",LB:"Linebacker",CB:"Cornerback",S:"Safety",K:"Kicker",H:"Holder",R:"Returner"},GDPT=null;
/* The name of the man under the pointer. It follows him while the play runs */
function gdTip(){
  var el=$("game").querySelector(".gd-nm"),f=GD&&GD.f,C=GD&&GD.C,cv=$("game").querySelector("canvas"),hit=null,bd=1e9;if(!el)return;var ring=el.nextSibling;
  if(GDPT&&f&&C&&cv){var b=cv.getBoundingClientRect(),z=b.width/C.W,mx=(GDPT[0]-b.left)/z,my=(GDPT[1]-b.top)/z;
    f.P.forEach(function(p){var a=gdPt(C,p.x,p.z),k=a[2]*1.12,dx=Math.abs(mx-a[0]),dy=Math.abs(my-(a[1]-k*1.3)),d=dx+dy*.6;if(dx<Math.max(9,k*.95)&&dy<Math.max(13,k*1.6)&&d<bd){bd=d;hit=[p,a,k]}})}
  el.hidden=ring.hidden=!hit;cv&&(cv.style.cursor=hit?"help":"");if(!hit)return;if(!f.nm)gdNames(f,GD.G);
  var p=hit[0],q=p.q,a=hit[1],k=hit[2],t=teamBy(GD.G.ab[p.t]),n=q?q.n:GDRL[p.role]||"Special teams",h=t.abbr+(q&&q.g?" "+q.g:"");
  if(el.getAttribute("data-k")!==n+h){el.setAttribute("data-k",n+h);el.innerHTML="<b>"+esc(n)+"</b> "+esc(h);el.style.borderColor=cr(t.c1,"#06080c")<1.6?t.c2:t.c1}
  var w=el.offsetWidth/2+4,top=a[1]-k*2.9-el.offsetHeight;el.style.left=Math.max(w,Math.min(C.W-w,a[0]))+"px";el.style.top=(top<2?a[1]+k*.6:top)+"px";
  ring.style.cssText="left:"+a[0]+"px;top:"+a[1]+"px;width:"+k*2.5+"px;height:"+k+"px"}
/* Players jog from where the last play ended to where this one starts */
function gdBlend(f,prev){f.P.forEach(function(p,i){p.px=p.x;p.pz=p.z;p.a0=i*1.7;p.sz=p.z;p.bu=(p.role==="DL"&&(i%2))?.75:1.05});if(prev&&prev.P.length===f.P.length){var u=prev.P.slice();f.P.forEach(function(p){var b=-1,bd=1e9;u.forEach(function(q,i){if(!q||q.t!==p.t)return;var d=Math.abs(q.x-p.x)+Math.abs(q.z-p.z);if(d<bd){bd=d;b=i}});if(b>=0&&bd<60){p.px=u[b].x;p.pz=u[b].z;u[b]=null}})}f.lead=prev?.55:.2;f.t=-f.lead;f.sx=f.P.map(function(p){return [p.x,p.z]});return f}
function gdOn(p,t){var l=p.path,i;if(!l)return [p.x,p.z];for(i=1;i<l.length;i++)if(t<l[i][0]){var a=l[i-1],b=l[i],u=(t-a[0])/Math.max(.001,b[0]-a[0]);return [a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u]}var z=l[l.length-1];return [z[1],z[2]]}
function gdStep(f,dt){
  var t=f.t+=dt,L=f.P;if(f.foul&&!f.flag&&t>=f.foul[0]){var fm=f.foul[1];f.flag=[fm.x-(f.o===0?1:-1)*1.2,Math.min(52,fm.z+1.4),f.foul[0]]}if(t<0){var u=1-Math.max(0,-t/f.lead);u=u*u*(3-2*u);L.forEach(function(p,i){var nx=p.px+(f.sx[i][0]-p.px)*u;p.mv=Math.abs(nx-p.x)>.01;p.x=nx;p.z=p.pz+(f.sx[i][1]-p.pz)*u});return}
  if(t>f.T+.25){L.forEach(function(p){p.mv=false});return}
  var s=f.o===0?1:-1,car=f.car&&t>=f.car[0]?f.car[1]:null,cp=car?gdOn(car,t):null,late=t>f.T,qb=null;
  L.forEach(function(p){p.ox=p.x;p.oz=p.z;p.en=0;if(p.role==="QB")qb=p});
  /* Drawn paths first, so everyone else reacts to where those men are */
  L.forEach(function(p){if(p.path&&!(p.off&&t>=p.off)){var q=gdOn(p,t);p.x=q[0];p.z=q[1]}});
  var go=function(p,x,z,v,ac){var gx=x-p.x,gz=z-p.z,d=Math.sqrt(gx*gx+gz*gz);v=Math.min(v,d/Math.max(.001,dt));var wx=d>.01?gx/d*v:0,wz=d>.01?gz/d*v:0,ax=wx-p.vx,az=wz-p.vz,a=Math.sqrt(ax*ax+az*az),m=(ac||24)*dt;if(a>m){ax*=m/a;az*=m/a}p.vx+=ax;p.vz+=az;p.x+=p.vx*dt;p.z+=p.vz*dt};
  /* What a blocker stands in front of: the man with the ball, or where he is headed */
  var gd=cp||(f.run?[f.los-s*3,f.lane]:qb&&!f.gd?[qb.x,qb.z]:f.gd)||[f.los,26];if(f.sack&&qb)gd=[qb.x,qb.z];
  L.forEach(function(p){
    if(p.path&&!(p.off&&t>=p.off))return;if(late){go(p,p.x,p.z,0,30);return}if(t<.5&&!p.ch){return}
    var c=p.ch,b=p.by,held=b&&b.bk===p&&t<(b.til||99)&&!p.go,d=b?Math.hypot(b.x-p.x,b.z-p.z):99;
    if(c&&t>=c.see){var mx=f.meet[0]+c.ox,mz=f.meet[1]+c.oz,left=f.end+c.d-t,D=Math.hypot(mx-p.x,mz-p.z),v=D/Math.max(dt,left);
      /* He sheds the block when he has to leave to be on time */
      if(held&&(c.n<3&&v>p.cap*.8||(c.n<3&&left<.45)))p.go=1,held=0;
      if(!(held&&d<2.3)){var w=Math.max(0,Math.min(1,1-(left-.7)/1.6)),fu=f.car?gdOn(f.car[1],Math.min(f.end,Math.max(t+.7,f.car[0]))):f.meet,ax=fu[0]+(mx-fu[0])*w,az=fu[1]+(mz-fu[1])*w;if(c.n===0||left<.7){ax=c.n===0&&left>1.4?ax:mx;az=c.n===0&&left>1.4?az:mz}
        v=Math.min(p.cap*(c.n===0&&left<1?1.06:1),D>5?Math.max(v,4.5):v);if(held)v=Math.min(v,5.5);go(p,ax,az,v,c.n===0&&left<.5?60:26);
        if(cp&&c.n&&f.end-t>.3){var hx=p.x-cp[0],hz=p.z-cp[1],h=Math.sqrt(hx*hx+hz*hz);if(h<1.7&&h>.01){p.x+=hx/h*Math.min(4*dt,1.7-h);p.z+=hz/h*Math.min(4*dt,1.7-h)}}
        return}}
    if(held&&d<2.3){ /* locked up with a blocker, who drives him or gives ground */
      p.en=b;var wig=Math.sin(t*7+p.a0)*.5,px,pz;if(f.run){px=s*f.dv;pz=(p.z>=f.lane?1:-1)*(Math.abs(p.z-f.lane)<5?1.25:.3)}else{/* rushers keep to their lanes, the ends work around the outside */var ln=p.sz-gd[1],qx=gd[0]-(Math.abs(ln)>3?s*.5:0)-p.x,qz=gd[1]+ln*(Math.abs(ln)>3?.95:1)-p.z,qd=Math.sqrt(qx*qx+qz*qz)||1,rt=qd<2.6?0:p.bu*(Math.abs(ln)>3?1.5:1);px=qx/qd*rt;pz=qz/qd*rt}go(p,p.x+px,p.z+pz+wig*.4,Math.hypot(px,pz)+.15,18);return}
    if(p.bk&&t>=p.st&&t<p.til){var m=p.bk,gx=gd[0]-m.x,gz=gd[1]-m.z,g=Math.sqrt(gx*gx+gz*gz)||1,k=p===m.by?1.5:1.6,tx=m.x+gx/g*k,tz=m.z+gz/g*k,dd=Math.hypot(m.x-p.x,m.z-p.z);if(p!==m.by)tz+=p.z>m.z?1.2:-1.2;go(p,tx,tz,m.go?2.5:dd<2.4?4.5:p.cap*.92,30);if(dd<2.4&&!m.go)p.en=m;return}
    if(p.fo&&t>=p.fo[0]){var y=p.fo[1],an=p.fo[2]*1.7;go(p,y.x+Math.cos(an)*(3+p.fo[2]*.8),y.z+Math.sin(an)*(3+p.fo[2]*.5),p.cap*.75);return}
    if(p.man&&t>.5&&!p.bk){var y2=p.man,cu=f.deep||y2.path&&Math.abs(y2.x-f.los)>12?-.9:1.5;go(p,y2.x+s*cu,y2.z+(y2.z<26.65?.7:-.7),p.cap*.97);return}
    if(p.zone&&t>.5){go(p,p.x+s*4,p.z,t<(f.tT||9)?2.2:0);return}
    if((p.role==="DL"||p.rs)&&!f.gdk&&t>.5&&qb&&!f.run){var rx=qb.x-p.x,rz=qb.z-p.z,rd=Math.sqrt(rx*rx+rz*rz);go(p,qb.x,qb.z,rd<2?0:5.6);return}
    if(p.role==="LB"&&f.run&&t<1.2){go(p,p.x-s,p.z,1.5);return}
    go(p,p.x,p.z,0)});
  L.forEach(function(p){var dx=p.x-p.ox,dz=p.z-p.oz;p.mv=Math.abs(dx)+Math.abs(dz)>.012;if(p.mv)p.a+=dt*(p.en?8:13);if(p.en)p.fc=p.en.x>p.x?1:-1;else if(Math.abs(dx)>.01)p.fc=dx>0?1:-1});
  /* Nobody stands inside anyone else */
  for(var i=0;i<L.length;i++)for(var j=i+1;j<L.length;j++){var a=L[i],q=L[j],x=q.x-a.x,z=q.z-a.z,e2=x*x+z*z;var nr=a.t===q.t?1.45:.9;if(e2<nr*nr&&e2>.0001){var h2=Math.sqrt(e2),k2=Math.min(.12,(nr-h2)*.5)/h2;if(!a.path||a.off&&t>=a.off){a.x-=x*k2;a.z-=z*k2}if(!q.path||q.off&&t>=q.off){q.x+=x*k2;q.z+=z*k2}}}
  /* The ball moves from hand to hand instead of jumping */
  var b0=gdBall(f,1);if(b0[3]||!f.bp)f.bp=b0;else{var bx=b0[0]-f.bp[0],bz=b0[1]-f.bp[1],bd=Math.sqrt(bx*bx+bz*bz),bm=16*dt;f.bp=bd>bm?[f.bp[0]+bx/bd*bm,f.bp[1]+bz/bd*bm,b0[2]]:b0}
}
function gdBall(f,raw){if(!raw&&f.bp&&f.t>0)return f.bp;var t=Math.max(0,f.t),b=f.ball[0];f.ball.forEach(function(q){if(q[1]<=t)b=q});if(b[0]==="at")return [b[2],b[3],.2];if(b[0]==="on"){var p=b[2];return [p.x+(p.fc||1)*.45,p.z+.15,1.1]}
  var u=Math.min(1,(t-b[1])/(b[2]-b[1]));return [b[3]+(b[5]-b[3])*u,b[4]+(b[6]-b[4])*u,1.3+(f.kn&&b[7]>10?2*u:0)+4*b[7]*u*(1-u)+(u===1&&b[7]<1?-1.1:0),1]}
/* Paint one frame */
function gdDraw(cv,f,C,G,fx){
  var x=cv.getContext("2d"),W=C.W,H=C.H,hm=teamBy(G.ab[0]),aw=teamBy(G.ab[1]),tm=[hm,aw],q=function(a,c){x.fillStyle=c;x.beginPath();a.forEach(function(p,i){var s=gdPt(C,p[0],p[1],p[2]);if(i)x.lineTo(s[0],s[1]);else x.moveTo(s[0],s[1])});x.closePath();x.fill()},ln=function(x1,z1,x2,z2,w,c,h1,h2){var a=gdPt(C,x1,z1,h1),b=gdPt(C,x2,z2,h2);x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke()};
  x.setTransform(cv.gdr,0,0,cv.gdr,0,0);x.fillStyle="#090d13";x.fillRect(0,0,W,H);
  /* The crowd */
  if(!C.crowd){var c=C.crowd=document.createElement("canvas");c.width=Math.ceil(W*1.6);c.height=Math.ceil(C.top);var k=c.getContext("2d"),r=rng("crowd"),cl=[hm.c1,hm.c1,hm.c2,"#c9d2dd","#5a6675",aw.c1];k.fillStyle="#0c1118";k.fillRect(0,0,c.width,c.height);for(var yy=4;yy<c.height-6;yy+=5)for(var xx=0;xx<c.width;xx+=5){if(r()<.2)continue;k.globalAlpha=.28+.5*yy/c.height*r();k.fillStyle=cl[Math.floor(r()*cl.length)];k.beginPath();k.arc(xx+r()*3,yy+r()*2,1.5,0,7);k.fill()}k.globalAlpha=1;k.fillStyle=hm.c1;k.fillRect(0,c.height-6,c.width,6);k.fillStyle=hm.c2;k.fillRect(0,c.height-7,c.width,1.5)}
  x.drawImage(C.crowd,-W*.3-(C.x-60)*C.S*.35*W/900,0);
  if(fx.cheer>0)for(var ci=0;ci<14;ci++){x.fillStyle="rgba(255,255,255,"+(.75*Math.random())+")";x.beginPath();x.arc(Math.random()*W,Math.random()*(C.top-10),1.6,0,7);x.fill()}
  q([[-60,-3],[180,-3],[180,57],[-60,57]],"#1d4526");
  for(var i=0;i<20;i++)q([[10+i*5,0],[15+i*5,0],[15+i*5,53.3],[10+i*5,53.3]],i%2?"#2b6a38":"#2f733e");
  q([[0,0],[10,0],[10,53.3],[0,53.3]],hm.c1);q([[110,0],[120,0],[120,53.3],[110,53.3]],aw.c1);
  [[5,hm],[115,aw]].forEach(function(z){var a=gdPt(C,z[0],26.65),b=gdPt(C,z[0]+1,26.65),t=gdPt(C,z[0],25.65),nm=z[1].name.toUpperCase();x.save();x.transform(b[0]-a[0],0,0,a[1]-t[1],a[0],a[1]);x.rotate(z[0]===5?-Math.PI/2:Math.PI/2);x.fillStyle=ink(z[1].c1);x.globalAlpha=.85;x.font='700 7px "Barlow Condensed","Arial Narrow",sans-serif';x.textAlign="center";x.textBaseline="middle";x.fillText(nm,0,0,46);x.restore()});
  var wl="rgba(255,255,255,.75)";for(i=0;i<=20;i++)ln(10+i*5,0,10+i*5,53.3,i%2?.8:1.4,i%2?"rgba(255,255,255,.35)":"rgba(255,255,255,.6)");ln(0,0,120,0,2.5,wl);ln(0,53.3,120,53.3,3,wl);ln(10,0,10,53.3,2.5,wl);ln(110,0,110,53.3,2.5,wl);
  for(i=11;i<110;i++){ln(i,20,i,20.7,1,"rgba(255,255,255,.45)");ln(i,32.6,i,33.3,1,"rgba(255,255,255,.45)")}
  x.textAlign="center";x.textBaseline="middle";for(i=1;i<10;i++)[9,44.5].forEach(function(z){var a=gdPt(C,10+i*10,z),b=gdPt(C,11+i*10,z),t=gdPt(C,10+i*10,z-1);x.save();x.transform(b[0]-a[0],0,a[0]-t[0],a[1]-t[1],a[0],a[1]);x.fillStyle="rgba(255,255,255,.55)";x.font='700 4.4px "Barlow Condensed","Arial Narrow",sans-serif';x.fillText(String(50-Math.abs(50-i*10)),0,0);x.restore()});
  if(C.logo){var a=gdPt(C,60,26.65),b=gdPt(C,61,26.65),t=gdPt(C,60,25.65);x.save();x.transform(b[0]-a[0],0,0,a[1]-t[1],a[0],a[1]);x.globalAlpha=.6;x.drawImage(C.logo,-6.5,-6.5,13,13);x.restore()}
  var e=f.e;if(/^(run|pass|inc|int|sack|punt|pen|fg|knee|set)$/.test(e.k)){ln(f.los,0,f.los,53.3,2.5,"#4da3ff");if(f.fd!=null&&e.k!=="fg"&&e.k!=="punt")ln(f.fd,0,f.fd,53.3,2.5,"#ffd21f")}
  var post=function(px){ln(px,26.65,px,26.65,3,"#f2c91d",0,3.3);ln(px,23.55,px,29.75,3,"#f2c91d",3.3,3.3);ln(px,23.55,px,23.55,2.4,"#f2c91d",3.3,13);ln(px,29.75,px,29.75,2.4,"#f2c91d",3.3,13)};post(0);post(120);
  /* Players, far ones first */
  var B=gdBall(f),cur=null;f.who.forEach(function(w){if(f.t>=w[0]&&w[2])cur=w});var hot=f.car&&f.t>=f.car[0]?f.car[1]:null;
  f.P.slice().sort(function(a,b){return a.z-b.z}).forEach(function(p){
    var s=gdPt(C,p.x,p.z),k=s[2]*1.12,t=tm[p.t],hmT=p.t===0,j=hmT?t.c1:"#f3f5f8",pn=hmT?(lum(t.c1)>.5?t.c2:"#e6eaf0"):t.c1,he=hmT?t.c2:t.c1;if(s[0]<-20||s[0]>W+20)return;if(hmT&&cr(t.c2,t.c1)<1.4)he="#e6eaf0";
    x.fillStyle="rgba(0,0,0,.35)";x.beginPath();x.ellipse(s[0]+k*.2,s[1],k*.8,k*.28,0,0,7);x.fill();
    if(cur&&cur[1]===p){x.strokeStyle="#fff";x.lineWidth=2;x.beginPath();x.ellipse(s[0],s[1],k*1.15,k*.45,0,0,7);x.stroke()}
    var dn=f.end&&f.t>f.end&&(p===hot||p===f.tk)&&!e.td&&e.pts!==6&&f.tk,sw=p.mv?Math.sin(p.a)*k*.42:k*.2;
    if(dn){x.save();x.translate(s[0],s[1]-k*.3);x.rotate(1.35*(p.fc||1));x.translate(-s[0],-s[1]+k*.9)}
    x.strokeStyle=pn;x.lineWidth=Math.max(1.5,k*.36);x.lineCap="round";x.beginPath();x.moveTo(s[0],s[1]-k*.95);x.lineTo(s[0]-sw,s[1]);x.moveTo(s[0],s[1]-k*.95);x.lineTo(s[0]+sw,s[1]);x.stroke();
    x.fillStyle=j;x.strokeStyle="rgba(0,0,0,.45)";x.lineWidth=.7;x.beginPath();x.ellipse(s[0]+(p.mv?(p.fc||0)*k*.12:0),s[1]-k*1.4,k*.55,k*.68,0,0,7);x.fill();x.stroke();
    if(p.en){x.strokeStyle=j;x.lineWidth=Math.max(1.2,k*.26);x.beginPath();x.moveTo(s[0],s[1]-k*1.6);x.lineTo(s[0]+p.fc*k*.85,s[1]-k*1.55);x.moveTo(s[0],s[1]-k*1.25);x.lineTo(s[0]+p.fc*k*.85,s[1]-k*1.3);x.stroke()}
    x.fillStyle=he;x.beginPath();x.arc(s[0]+(p.en?p.fc*k*.2:0)+(p.fc||0)*(p.mv?k*.25:0),s[1]-k*2.25,k*.4,0,7);x.fill();x.stroke();if(dn)x.restore()});
  if(!(e.k==="end")){var g0=gdPt(C,B[0],B[1]),b0=gdPt(C,B[0],B[1],B[2]);if(B[3]){x.fillStyle="rgba(0,0,0,.4)";x.beginPath();x.ellipse(g0[0],g0[1],3,1.4,0,0,7);x.fill()}x.fillStyle="#a8602c";x.strokeStyle="#fff";x.lineWidth=.9;x.beginPath();x.ellipse(b0[0],b0[1],Math.max(3,b0[2]*.42),Math.max(2,b0[2]*.27),B[3]?f.t*9:-.3,0,7);x.fill();x.stroke()}
  if(f.flag&&f.t>f.flag[2]){var u=Math.min(1,(f.t-f.flag[2])/.7),fl=gdPt(C,f.flag[0],f.flag[1]+(1-u)*7,6*u*(1-u)*2);x.fillStyle="#ffd21f";x.save();x.translate(fl[0],fl[1]);x.rotate(u*8);x.fillRect(-5,-4,10,8);x.restore()}
  if(cur){var c1=gdPt(C,cur[1].x,cur[1].z,4.1),nm=cap1(cur[2].replace(/^(the|a) /,""));x.font='700 '+(W<520?14:16)+'px "Barlow Condensed","Arial Narrow",sans-serif';x.textAlign="center";x.textBaseline="middle";var tw=x.measureText(nm).width+12,lx=Math.max(tw/2+4,Math.min(W-tw/2-4,c1[0]));x.fillStyle="rgba(6,8,12,.82)";x.beginPath();if(x.roundRect)x.roundRect(lx-tw/2,c1[1]-10,tw,19,5);else x.rect(lx-tw/2,c1[1]-10,tw,19);x.fill();x.fillStyle="#fff";x.fillText(nm,lx,c1[1])}
  if(fx.sky){x.strokeStyle=fx.sky==="rain"?"rgba(190,215,240,.35)":"";x.fillStyle="rgba(255,255,255,.8)";x.lineWidth=1;var T=fx.t;for(i=0;i<(fx.sky==="rain"?90:80);i++){var h1=hash32("p"+i),vx=h1%1000/1000,vy=(h1>>>10)%1000/1000;if(fx.sky==="rain"){var py=((vy+T*1.9)%1)*H,px=((vx+T*.2)%1)*W;x.beginPath();x.moveTo(px,py);x.lineTo(px-3,py-11);x.stroke()}else{x.globalAlpha=.35+vx*.5;x.beginPath();x.arc(((vx+Math.sin(T+i)*.02+T*.03)%1)*W,((vy+T*(.12+vx*.1))%1)*H,1+vy*1.5,0,7);x.fill()}}x.globalAlpha=1}
  if(fx.conf>0){var ct=teamBy(G.ab[fx.cs]),k2=1.8-fx.conf;for(i=0;i<110;i++){var h2=hash32("c"+i),a1=h2%1000/1000,b1=(h2>>>10)%1000/1000;x.fillStyle=[ct.c1,ct.c2,"#fff"][i%3];x.save();x.translate(a1*W+Math.sin(k2*4+i)*8,-20+k2*(H*.45+b1*H*.5)-b1*60);x.rotate(k2*6+i);x.fillRect(-3,-2,6,4);x.restore()}}
}
/* ---------- From the log to the screen ----------
   Each logged snap becomes a moment with its place in the game, the home side's chance to win and its banner */
function gdWp(m,t,e,ep){var s=13.6*Math.sqrt(Math.max(0,t)/3600)+.6,x=(m+e*Math.max(0,t)/3600+ep*Math.min(1,t/240+.25))/s;x=1/(1+Math.exp(-1.7*x));return Math.max(.005,Math.min(.995,x))}
function gdPull(){
  var G=GD.G,P=G.src,L=P.log,E=G.E;
  while(E.length<L.length){var l=L[E.length],i=E.length,e=Object.assign({},l),mp=function(p){return p?G.q[p.i]||null:null};
    ["c","by","q0","pn","fq"].forEach(function(k){if(l[k])e[k]=mp(l[k])});if(l.tk)e.tk=l.tk.map(mp).filter(Boolean);
    if(e.k==="run"&&!e.c)e.c=G.T[e.o].cast.filter(function(q){return q.g==="RB"})[0];
    e.h=e.q===5?3:e.q<3?1:2;e.left=e.h===3?0:(4-e.q)*900+e.ck2;e.di=e.dv;gdMark(e,i);E.push(e)}}
function gdMark(e,i){
  var G=GD.G,E=G.E,prev=i?E[i-1].wp:G.wp0,m=e.sc[0]-e.sc[1],po=e.o,yy=e.y2;
  if(e.k==="kick"){po=1-e.o;yy=100-e.y2}else if(e.k==="punt"||e.to1||e.dn||e.fum){po=1-e.o;yy=100-(e.r2!=null?e.r2:e.y2)}else if(e.k==="pat"||(e.pts&&e.k!=="pen")){po=1-(e.so==null?e.o:e.so);yy=25}else if(e.k==="fg"){po=1-e.o;yy=107-e.y}
  var ep=(yy/100*6-.9)*(po===0?1:-1);if(e.pts===6)ep+=e.so===0?.95:-.95;
  e.wp=e.fin?(m>0?1:0):gdWp(m,e.h===3?220:e.left,G.edge,ep);e.dw=e.wp-prev;
  e.big=!!(e.pts||e.to1||e.dn||e.fum||e.k==="end"||e.k==="fg"||(e.g>=25&&(e.k==="run"||e.k==="pass"))||Math.abs(e.dw)>.075||(e.q>=4&&e.left<150&&Math.abs(m)<=8&&e.k!=="pat")||(e.q===5&&e.k!=="kick"));
  e.bn=e.k==="end"?(e.fin?"Final":e.h===1?"Halftime":"Overtime"):e.two?(e.pt?"Two points":"No good"):e.pts===6?"Touchdown":e.pts===3?"Field goal":e.pts===2?"Safety":e.to1?"Intercepted":e.fum?"Fumble":e.dn?"Turnover on downs":e.k==="fg"?"No good":e.k==="sack"?"Sack":e.k==="pen"?"Flag":(e.g>=20&&(e.k==="run"||e.k==="pass"))?"+"+e.g+" yards":e.fd&&e.d>=3?"First down":""}
/* Every stat up to moment n */
function gdUpTo(n){
  var G=GD.G,P={},tm=[0,1].map(function(){return {py:0,ry:0,sy:0,fd:0,t3:[0,0],to:0,sk:0,pn:0,pny:0,top:0}});
  for(var i=0;i<=n&&i<G.E.length;i++){var e=G.E[i],t=tm[e.o];
    e.st.forEach(function(s){var q=G.q[s[0].i];if(!q)return;var x=P[q.id]=P[q.id]||{q:q,o:q.t,s:{}};x.s[s[1]]=(x.s[s[1]]||0)+s[2]});
    if(/^(run|pass|inc|int|sack)$/.test(e.k)){if(e.k==="run")t.ry+=e.g;else if(e.k==="pass")t.py+=e.g;else if(e.k==="sack"){t.sy-=e.g;t.sk++}if(e.d===3){t.t3[1]++;if(e.fd)t.t3[0]++}if(e.to1||e.fum)t.to++}
    if(e.fd)t.fd++;if(e.k==="pen"){var f=e.g<0?e.o:1-e.o;tm[f].pn++;tm[f].pny+=Math.abs(e.g)}
    if(e.k!=="end"&&e.k!=="kick"&&e.q<5)t.top+=Math.max(0,e.ck-e.ck2)}
  return {P:P,t:tm}}
function sv(x,k){return x.s[k]||0}
function minus(n){return String(n).replace("-","\u2212")}
/* The best player on the winning side and the play that swung it */
function gdBest(){
  var G=GD.G,U=gdUpTo(G.E.length),z=G.E[G.E.length-1].sc,w=z[0]>z[1]?0:1,f=function(x){var v=function(k){return sv(x,k)};return x.q.g==="QB"?v("py")/28+v("ptd")*4.5-v("int")*4+v("ry")/10+v("rtd")*5:(v("ry")+v("cy"))/9+(v("rtd")+v("ctd"))*4.5+v("rec")*.2+v("sk")*5+v("di")*7+v("tk")*.55+v("pdf")*1.3+v("fgm")*1.7};
  return {pl:Object.keys(U.P).map(function(k){return U.P[k]}).filter(function(x){return x.o===w}).sort(function(a,b){return f(b)-f(a)})[0]||null,
    tp:G.E.filter(function(e){return !/^(end|pat|kick)$/.test(e.k)&&(e.dw>0)===(w===0)}).sort(function(a,b){return Math.abs(b.dw)-Math.abs(a.dw)})[0]}}
function gdHead(){
  var G=GD.G,E=G.E,z=E[E.length-1].sc,W=z[0]>z[1]?0:1,m=Math.abs(z[0]-z[1]),wn=GD.tm[W].name,ln=GD.tm[1-W].name,mine=function(e){return W?1-e.wp:e.wp},low=Math.min.apply(0,E.map(mine)),pre=W?1-G.wp0:G.wp0,lead=E.filter(function(e){return e.pts&&(e.sc[W]>e.sc[1-W])!==(e.sc[W]-(e.so===W?e.pts:0)>e.sc[1-W]-(e.so===W?0:e.pts))}).pop();
  return wn+(E[E.length-1].q===5?" outlasts "+ln+" in overtime":!Math.min(z[0],z[1])?" shuts out "+ln:lead&&lead.so===W&&lead.q===4&&lead.left<180?" wins it in the final minutes":low<.12?" storms back to beat "+ln:pre<.33?" pulls the upset over "+ln:m>=21?" runs away from "+ln:m<=3?" survives "+ln:" beats "+ln)}

/* ---------- The screen ---------- */
var CALLS=[["none","Nothing"],["big","Big plays"],["all","Every snap"],["both","Both sides"]];
var FORMS=[["shot","Shotgun","One back, three receivers. No tell either way."],["spread","Spread","Four receivers. Thins out the box, but less protection."],["pistol","Pistol","Back behind the quarterback. Runs hit faster."],["single","Singleback","Under center with one back. Helps the long pass."],["iform","I-Form","A fullback leads the way. Fakes set up deep shots."],["heavy","Heavy","Three tight ends. Built for a yard or two."]],
  RUNS=[["dive","Dive","Straight ahead. Safe, but rarely big."],["sneak","QB sneak","For the last yard or two."],["pitch","Pitch","Tossed wide. A big gain or a loss."],["stretch","Stretch","Runs toward the sideline, then cuts up."],["sweep","Jet sweep","A receiver takes it at full speed."],["draw","Draw","Looks like a pass. Good against a blitz."]],
  PASSES=[["screen","Screen","Thrown behind the rush. Good against a blitz."],["short","Short pass","Quick and safe, up to 8 yards."],["med","Medium pass","9 to 18 yards, with more risk."],["deep","Long pass","A deep shot. Low odds, big reward."],["trick","Trick play","A flea flicker. Best once, against a stacked box."]],
  DEFS=[["base","Balanced","No tell, no big hole"],["run","Stop the run","Gives up more through the air"],["pass","Cover deep","Gives up more on the ground"],["blitz","Blitz","More sacks, more big plays allowed"]],
  LOOKS={base:"The defense looks balanced.",box:"They\u2019re stacking the box to stop the run.",deep:"Both safeties are deep, guarding against the long pass.",blitz:"The linebackers are creeping up. A blitz is coming."};
var SNOW=/^(BUFF|SYR|WIS|MINN|MICH|MSU|OSU|PSU|PITT|IOWA|ISU|NEB|NU|ILL|IND|PUR|ND|BC|WYO|COLO|CSU|AF|UTAH|USU|BYU|BSU|KENT|AKR|BGSU|TOL|OHIO|M-OH|CMU|EMU|WMU|NIU|BALL|ARMY|CONN|MASS|WSU|WVU|RUTG)$/;
/* o: G the game (logged), live when it still has to be played, title, tm two teams {t, abbr, name, c1, c2, logo, rk, sub, hurt},
   edge the home side's expected margin, u your side, keep, done and close, called as the game goes */
function open(o,view){
  var P=o.G,q={},T=[0,1].map(function(i){var c=[];Object.keys(P.t[i].p).forEach(function(k){P.t[i].p[k].forEach(function(p){var x=q[p.i]={id:p.i,n:p.n,g:k,o:p.o,t:i};c.push(x)})});return {cast:c,qb:c.filter(function(x){return x.g==="QB"})[0]||null}});T.cast=[T[0].cast,T[1].cast];
  var u=rng("sky"+P.seed)(),sky=o.dome?"":o.late&&SNOW.test(o.tm[0].abbr)?(u<.25?"snow":u<.4?"rain":""):u<.14?"rain":"";
  if(GD)cancelAnimationFrame(GD.raf);if(o.tm[0].abbr===o.tm[1].abbr)o.tm[1].abbr+="2";
  GD={o:o,tm:o.tm,G:{src:P,pg:o.live?P:null,E:[],T:T,q:q,ab:[o.tm[0].abbr,o.tm[1].abbr],k:P.seed+"",edge:o.edge,wp0:gdWp(0,3600,o.edge,0)},i:-1,v:"pre",mode:"full",play:false,tab:"box",hold:0,f:null,last:0,fx:{sky:sky,t:0,conf:0,cheer:0,cs:0},rm:matchMedia("(prefers-reduced-motion:reduce)").matches};
  gdPull();$("game").hidden=false;$("game").innerHTML='<div class="gd" id="gd" role="dialog" aria-modal="true" aria-labelledby="gd-h"></div>';document.body.style.overflow="hidden";$("app").inert=$("bar").inert=true;$("toast").hidden=true;
  if(view==="box"){GD.v="done";GD.i=GD.G.E.length-1}
  if(o.resume){GD.v="live";GD.i=GD.G.E.length-1;gdPaint();gdSay("Welcome back. Your game is where you left it.");GD.raf=requestAnimationFrame(gdTick)}else gdPaint();
  var b=$("gd").querySelector(".pri")||$("gd").querySelector("[data-gd=close]");if(b)b.focus({preventScroll:true})}
function gdClose(){if(!GD)return;var o=GD.o;if(o.live&&!o.over&&GD.v!=="pre")gdDone();if(document.fullscreenElement)document.exitFullscreen().catch(function(){});cancelAnimationFrame(GD.raf);GD=null;GDPT=null;$("game").hidden=true;$("game").innerHTML="";document.body.style.overflow="";$("app").inert=$("bar").inert=false;o.close(!!o.over)}
/* Once your game is over, its result goes into the season */
function gdDone(){var o=GD.o;if(!o.live||o.over)return;o.G.finish();gdPull();GD.G.pg=null;o.over=1;o.done(o.G)}
function gdKeep(){if(GD.G.pg)GD.o.keep(GD.G.pg)}
/* Leaving a game you're calling: ask first, the coach finishes it */
function gdLeave(on){var el=$("gd").querySelector(".gd-lv");if(on&&!el){el=document.createElement("div");el.className="gd-lv";el.setAttribute("role","alertdialog");el.setAttribute("aria-label","Leave the game?");el.innerHTML='<p><b>Leave the game?</b> Your coach will call the rest and the final score will count.</p><button type="button" class="pri" data-gd="stay">Keep playing</button><button type="button" data-gd="leave">Let the coach finish</button>';$("gd").querySelector(".gd-h").after(el);el.querySelector(".pri").focus()}else if(!on&&el){el.remove();var b=$("gd").querySelector(GD.ask?"[data-gdc]":"[data-gd=play]");if(b)b.focus({preventScroll:true})}gdFit2()}
function gdTeam(o,sc){var t=GD.tm[o];return '<span class="gd-tm'+(o?'':' home')+'" style="--t:'+t.c1+';--ti:'+ink(t.c1)+'">'+t.logo+'<b>'+(t.rk?'<sup>'+t.rk+'</sup>':'')+esc(t.abbr)+'</b><i class="gd-po" hidden><span class="vh">has the ball</span></i><i class="gd-to" hidden></i><em>'+sc+'</em></span>'}
function gdPaint(){
  var G=GD.G,E=G.E,e=E[Math.max(0,GD.i)],sc=GD.i<0?[0,0]:e.sc,h='<header class="gd-h"><div class="gd-sb">'+gdTeam(1,GD.v==="pre"?"":sc[1])+'<span class="gd-ck"><b></b><small></small></span>'+gdTeam(0,GD.v==="pre"?"":sc[0])+'</div><button type="button" data-gd="fs" class="gd-x"></button><button type="button" data-gd="close" class="gd-x" aria-label="Close the game"><span aria-hidden="true">\u00d7</span></button></header><h2 id="gd-h" class="vh">'+esc(GD.o.title+", "+GD.tm[1].name+" at "+GD.tm[0].name)+'</h2>',g=$("gd");
  g.className="gd is-"+GD.v+(GD.fs?" is-fs":"");
  if(GD.v==="pre"){g.innerHTML=h+gdPreHTML();gdFsBtn();gdBar();return}
  if(GD.v==="done"){g.innerHTML=h+'<div class="gd-m"><div class="gd-l">'+gdDoneHTML()+'<div class="gd-wp"></div></div><div class="gd-r">'+gdTabs()+'</div></div>';gdFsBtn();gdBar();gdChart();gdPane();return}
  g.innerHTML=h+'<div class="gd-m"><div class="gd-l"><div class="gd-f"><canvas aria-hidden="true"></canvas><div class="gd-nm" hidden></div><i class="gd-rg" hidden></i><div class="gd-bn" hidden></div></div><p class="gd-tx" id="gd-tx" aria-live="polite"></p><div class="gd-call" hidden></div><div class="gd-c"><button type="button" class="pri" data-gd="play"></button><button type="button" data-gd="back" aria-label="Rewind to the last play">Last play</button><button type="button" data-gd="next">Next play</button><button type="button" data-gd="score">Next score</button><span class="gd-sp" role="group" aria-label="Speed">'+[1,2,4].map(function(v){return '<button type="button" data-gds="'+v+'" aria-pressed="'+(GDSP===v)+'">'+v+'\u00d7</button>'}).join("")+'</span><label class="gd-hl"><input type="checkbox" data-gdh'+(GD.mode==="key"?' checked':'')+'> Skip the small plays</label><button type="button" class="lnkb" data-gd="end">Skip to the final</button>'+(G.pg?gdCmHTML():'')+'</div><div class="gd-wp"></div></div><div class="gd-r">'+gdTabs()+'</div></div>';
  gdFsBtn();gdSize();gdBtn();gdBar();gdChart();gdPane()}
function gdPreHTML(){
  var G=GD.G,o=GD.o,card=function(i){var t=GD.tm[i],on=G.T[i].cast,b=function(re){return on.filter(function(q){return re.test(q.g)}).sort(function(a,b){return b.o-a.o})[0]},P=[G.T[i].qb,b(/^(RB|WR|TE)$/),b(/^(EDGE|IDL|LB|CB|S)$/)].filter(Boolean);
      return '<section style="--t:'+t.c1+';--t2:'+t.c2+';--ti:'+ink(t.c1)+'"><header>'+t.logoBig+'<h3>'+(t.rk?'<small>'+t.rk+'</small> ':'')+esc(t.name)+'</h3><p>'+esc(t.sub)+'</p></header><ul>'+P.map(function(q){return '<li><b>'+esc(q.n)+'</b> <small>'+q.g+' '+q.o+'</small></li>'}).join("")+'</ul><p><small>'+esc(t.hurt)+'</small></p></section>'},p=Math.round(100*G.wp0),fv=p>=50?0:1;
  return '<div class="gd-pre"><p class="gd-k">'+esc(o.title)+(GD.fx.sky?' \u00b7 '+cap1(GD.fx.sky)+' in the forecast':'')+'</p><div class="gd-v">'+card(1)+'<i>'+(o.neutral?"vs":"at")+'</i>'+card(0)+'</div><p class="gd-k">'+(p>45&&p<55?"This one is a coin flip.":esc(GD.tm[fv].name)+" is favored, with a "+Math.min(99,fv?100-p:p)+"% chance to win.")+'</p>'+(o.live?gdCmHTML()+'<div class="gd-go"><button type="button" class="pri" data-gd="call">Start the game</button><button type="button" data-gd="end">Just show me the final</button></div><p class="gd-k gd-n">'+gdCmTx()+'</p><button type="button" class="lnkb" data-gd="close">Go back without playing</button>':'<div class="gd-go"><button type="button" class="pri" data-gd="full">Watch the whole game</button><button type="button" data-gd="key">Watch the big plays</button><button type="button" data-gd="end">Just show me the final</button></div>')+'</div>'}
function stLine(x){var v=function(k){return sv(x,k)},o=[];if(v("att"))o.push(v("cmp")+" of "+v("att")+", "+v("py")+" yards, "+v("ptd")+" TD");if(v("car"))o.push(pl2(v("car"),"run")+", "+minus(v("ry"))+" yards"+(v("rtd")?", "+v("rtd")+" TD":""));if(v("rec"))o.push(v("rec")+(v("rec")===1?" catch, ":" catches, ")+minus(v("cy"))+" yards"+(v("ctd")?", "+v("ctd")+" TD":""));if(v("tk"))o.push(pl2(v("tk"),"tackle"));if(v("sk"))o.push(pl2(v("sk"),"sack"));if(v("di"))o.push(pl2(v("di"),"interception"));if(v("fga"))o.push(v("fgm")+" of "+v("fga")+" field goals");return o.join(", ")}
function gdDoneHTML(){var G=GD.G,b=gdBest(),U=gdUpTo(G.E.length).t,tp=b.tp,row=function(l,f){return '<tr><td>'+f(U[1])+'</td><th scope="row">'+l+'</th><td>'+f(U[0])+'</td></tr>'};
  return '<div class="gd-dn"><h3>'+esc(gdHead())+'</h3>'+(b.pl?'<p><b>Player of the game:</b> '+esc(b.pl.q.n)+' <span>('+b.pl.q.g+', '+stLine(b.pl)+')</span></p>':'')+(tp?'<p><b>Turning point:</b> '+esc(tp.tx)+' <span>('+gdWhen(tp)+')</span> <button type="button" class="lnkb" data-gdj="'+tp.i+'">Watch it</button></p>':'')+'<div class="gd-go"><button type="button" class="pri" data-gd="close">Back to the season</button><button type="button" data-gd="full">Watch from kickoff</button><button type="button" data-gd="key">Watch the big plays</button></div>'+gdLine()
    +'<table class="gd-ts" aria-label="Team stats"><thead><tr><th scope="col">'+esc(G.ab[1])+'</th><td></td><th scope="col">'+esc(G.ab[0])+'</th></tr></thead><tbody>'+row("Passing yards",function(t){return t.py})+row("Rushing yards",function(t){return minus(t.ry)})+row("Yards lost to sacks",function(t){return (t.sy?"\u2212"+t.sy:0)+(t.sk?" on "+t.sk:"")})+row("Total yards",function(t){return "<b>"+minus(t.py+t.ry-t.sy)+"</b>"})+row("First downs",function(t){return t.fd})+row("Third downs",function(t){return t.t3[0]+" of "+t.t3[1]})+row("Turnovers",function(t){return t.to})+row("Penalties",function(t){return t.pn+" for "+t.pny})+row("Possession",function(t){return gdClk(t.top)})+'</tbody></table></div>'}
/* Points by quarter, up to the moment on screen */
function gdLine(){var G=GD.G,E=G.E,n=GD.v==="done"?E.length:GD.i+1,Q=[[0,0],[0,0],[0,0],[0,0],[0,0]],p=[0,0],top=0;for(var i=0;i<n;i++){var e=E[i];top=Math.max(top,e.q);for(var o=0;o<2;o++){Q[e.q-1][o]+=e.sc[o]-p[o];p[o]=e.sc[o]}}var c=top===5?5:4;
  return '<table class="gd-ls" aria-label="Score by quarter"><thead><tr><th></th>'+Q.slice(0,c).map(function(x,i){return '<th scope="col">'+(i===4?"OT":i+1)+'</th>'}).join("")+'<th scope="col">T</th></tr></thead><tbody>'+[1,0].map(function(o){return '<tr><th scope="row">'+esc(G.ab[o])+'</th>'+Q.slice(0,c).map(function(x,i){return '<td>'+(i<top?x[o]:"")+'</td>'}).join("")+'<td><b>'+p[o]+'</b></td></tr>'}).join("")+'</tbody></table>'}
function gdCmHTML(){return '<div class="gd-cm"><span id="gd-cml">You call</span><span class="gd-sp" role="group" aria-labelledby="gd-cml">'+CALLS.map(function(c){return '<button type="button" data-gdcm="'+c[0]+'" aria-pressed="'+(GDCM===c[0])+'">'+c[1]+'</button>'}).join("")+'</span></div>'}
/* Switch between watching and calling, before the game or in the middle of it */
function gdCalls(v){
  GDCM=v;try{localStorage.setItem("cfb-call",v)}catch(e){}[].forEach.call($("gd").querySelectorAll("[data-gdcm]"),function(b){b.setAttribute("aria-pressed",b.getAttribute("data-gdcm")===v)});
  var n=$("gd").querySelector(".gd-n");if(n)n.textContent=gdCmTx();if(GD.G.pg&&GD.ask&&!gdMine()){gdUnask();gdBtn();if(GD.play)gdGo()}}
function gdCmTx(){return GDCM==="none"?"Sit back and watch. Your coach calls the game, and you can take over at any point.":GDCM==="all"?"You call every snap your offense plays. What you call decides the game.":GDCM==="both"?"You call every snap on offense and set the defense too.":"You pick the play on key downs, and your coach calls the rest. What you call decides the game."}
function gdTabs(){return '<div class="gd-tb" role="group" aria-label="Game details">'+[["box","Box score"],["plays","Plays"],["drives","Drives"]].map(function(t){return '<button type="button" data-gdt="'+t[0]+'" aria-pressed="'+(GD.tab===t[0])+'">'+t[1]+'</button>'}).join("")+'</div><div class="gd-p" tabindex="0" role="region" aria-label="Details"></div>'}
function gdPane(){var el=$("gd").querySelector(".gd-p");if(!el)return;var y=el.scrollTop;el.innerHTML=GD.tab==="box"?gdBox():GD.tab==="plays"?gdFeed():gdDrv();el.scrollTop=GD.v==="live"&&GD.tab!=="box"?0:y}
function gdBox(){
  var n=GD.v==="done"?GD.G.E.length:GD.i,U=gdUpTo(n),L=Object.keys(U.P).map(function(k){return U.P[k]}),os=GD.o.u===0?[0,1]:[1,0];if(!L.length)return '<p class="bx-sum">Player stats fill in as the game goes.</p>';
  var tb=function(o,ti,ks,ok,cols){var l=L.filter(function(x){return x.o===o&&ok(x)}).sort(function(a,b){for(var i=0;i<ks.length;i++){var d=sv(b,ks[i])-sv(a,ks[i]);if(d)return d}return 0});return l.length?'<table class="gd-bt"><thead><tr><th scope="col">'+ti+'</th>'+cols.map(function(c){return '<th scope="col">'+c[0]+'</th>'}).join("")+'</tr></thead><tbody>'+l.map(function(x){return '<tr><td>'+esc(x.q.n)+' <small>'+x.q.g+'</small></td>'+cols.map(function(c){return '<td>'+(typeof c[1]==="string"?minus(sv(x,c[1])):c[1](x))+'</td>'}).join("")+'</tr>'}).join("")+'</tbody></table>':''};
  return (GD.v==="live"?gdLine():'')+os.map(function(o){var t=GD.tm[o];return '<h3>'+t.logo+esc(t.name)+'</h3>'
    +tb(o,"Passing",["py"],function(x){return sv(x,"att")||sv(x,"skd")},[["C/A",function(x){return sv(x,"cmp")+"/"+sv(x,"att")}],["Yds","py"],["TD","ptd"],["INT","int"],["Sacked","skd"]])
    +tb(o,"Rushing",["ry","car"],function(x){return sv(x,"car")},[["Car","car"],["Yds","ry"],["Avg",function(x){return minus((sv(x,"ry")/sv(x,"car")).toFixed(1))}],["TD","rtd"]])
    +tb(o,"Receiving",["cy","rec"],function(x){return sv(x,"tgt")},[["Tgt","tgt"],["Rec","rec"],["Yds","cy"],["TD","ctd"]])
    +tb(o,"Defense",["tk","sk","di"],function(x){return sv(x,"tk")||sv(x,"sk")||sv(x,"di")||sv(x,"pdf")},[["Tkl","tk"],["Sack","sk"],["INT","di"],["PD","pdf"]])
    +tb(o,"Kicking",["fgm"],function(x){return sv(x,"fga")||sv(x,"xp")},[["FG",function(x){return sv(x,"fgm")+"/"+sv(x,"fga")}],["XP","xp"]])}).join("")}
function gdFeed(){
  var G=GD.G,n=GD.v==="done"?G.E.length-1:GD.i,h="",E=G.E;if(n<0)return '<p class="bx-sum">Plays show up here as they happen.</p>';
  for(var i=n;i>=0;i--){var e=E[i];if(!e.tx)continue;h+='<li class="'+(e.pts?'pt':e.big?'bg':'')+'"><small>'+gdWhen(e)+(e.k==="end"?"":' \u00b7 '+esc(G.ab[e.o]))+(e.d?' \u00b7 '+gdDn(e)+' at '+esc(gdPos(G.ab[e.o],G.ab[1-e.o],e.y)):'')+'</small><span>'+esc(e.tx)+'</span>'+(e.pts||e.k==="pat"&&e.pt?'<b>'+esc(G.ab[1])+' '+e.sc[1]+', '+esc(G.ab[0])+' '+e.sc[0]+'</b>':'')+(e.k!=="end"&&e.k!=="pat"?'<button type="button" class="lnkb" data-gdj="'+i+'" aria-label="Watch this play">Watch</button>':'')+'</li>'}
  return '<ol class="gd-fd">'+h+'</ol>'}
function light(c){var n=parseInt(c.slice(1),16),v=[n>>16,n>>8&255,n&255],k=0;while(.299*v[0]+.587*v[1]+.114*v[2]<118&&k++<20)v=v.map(function(x){return Math.round(x+(255-x)*.1)});return "rgb("+v.join(",")+")"}
/* How a drive ended, from its last snap */
function gdRes(e){return e.pts===6?(e.so===e.o?"Touchdown":"Interception, returned for a touchdown"):e.k==="fg"?(e.gd?"Field goal":"Missed field goal"):e.pts===2?"Safety":e.k==="punt"?"Punt":e.to1?"Interception":e.fum?"Fumble":e.dn?"Turnover on downs":e.q<3?"End of the half":"End of the game"}
function gdDrv(){
  var G=GD.G,n=GD.v==="done"?G.E.length-1:GD.i,D={},ks=[],h="";for(var i=0;i<=n;i++){var e=G.E[i];if(/^(run|pass|inc|int|sack|pen|punt|fg|knee)$/.test(e.k)){if(!D[e.di]){D[e.di]=[];ks.push(e.di)}D[e.di].push(e)}}
  ks.reverse().forEach(function(k,j){var ev=D[k],a0=ev[0],z=ev[ev.length-1],pl=ev.filter(function(e){return !/^(pen|punt|fg)$/.test(e.k)}).length,o=a0.o,over=z.pts||z.to1||z.dn||z.fum||/^(punt|fg)$/.test(z.k),live=GD.v==="live"&&!j&&!over&&!(G.E[n]&&G.E[n].k==="end"),y1=/^(punt|fg|int)$/.test(z.k)?z.y:z.y2,X=function(y){return gdX(o,y)/1.2},a=X(a0.y),b=X(y1),c=light(GD.tm[o].c1);
    h+='<li><div><b>'+esc(G.ab[o])+'</b> <span>'+(live?"On the field now":gdRes(z))+'</span><small>'+pl2(pl,"play")+', '+minus(y1-a0.y)+' yards</small></div><div class="gd-dl" aria-hidden="true"><i style="left:'+Math.min(a,b)+'%;width:'+Math.max(1,Math.abs(a-b))+'%;background:'+c+'"></i><u class="'+(b>=a?'r':'l')+'" style="left:'+b+'%;border-color:'+c+'"></u></div></li>'});
  return h?'<p class="bx-sum">'+esc(G.ab[0])+' drives to the right, '+esc(G.ab[1])+' to the left.</p><ol class="gd-ds">'+h+'</ol>':'<p class="bx-sum">Drives show up here as they happen.</p>'}
/* Win chance: one line, home side up. Point at it to read a moment, click to watch from there */
function gdChart(){
  var el=$("gd").querySelector(".gd-wp");if(!el)return;var G=GD.G,E=G.E,n=GD.v==="done"?E.length-1:GD.i,ot0=E.findIndex(function(e){return e.q===5}),ot=ot0>=0&&n>=ot0,full=ot?4200:3600,X=function(e){return (e.h===3?3600+Math.min(600,(e.i-ot0+1)*(GD.v==="done"?600/(E.length-ot0):18)):3600-e.left)/full*600},Y=function(v){return 6+(1-v)*108},p=[[0,Y(G.wp0)]];
  for(var i=0;i<=n;i++)p.push([X(E[i]),Y(E[i].wp)]);
  var v=n<0?G.wp0:E[n].wp,ld=v>=.5?0:1,pc=Math.round(100*(ld?1-v:v));GD.cx=p;
  el.innerHTML='<p class="gd-wt"><b>Win chance</b> <span>'+(GD.v==="done"?'Dots are scores. Click the line to watch from there.':esc(G.ab[ld])+' '+Math.min(99,pc)+'%')+'</span></p><div class="gd-wc"><small class="t">'+esc(G.ab[0])+'</small><small class="b">'+esc(G.ab[1])+'</small><svg viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label="Win chance over the game. '+(GD.v==="done"?'It started at '+Math.round(100*G.wp0)+'% for '+esc(G.ab[0])+'.':esc(G.ab[ld])+' has a '+pc+'% chance now.')+'"><path class="m" d="M0 60H600"/>'+[1,2,3].concat(ot?[4]:[]).map(function(q){return '<path class="q" d="M'+q*900/full*600+' 0V120"/>'}).join("")+'<path class="l" d="M'+p.map(function(a){return a[0].toFixed(1)+' '+a[1].toFixed(1)}).join("L")+'"/></svg><i class="gd-hr" hidden></i><span class="gd-tt" hidden></span></div>';
  var box=el.querySelector(".gd-wc");p.forEach(function(a,i){if(i&&E[i-1].pts){var s=document.createElement("s");s.style.left=a[0]/6+"%";s.style.top=a[1]/1.2+"%";box.appendChild(s)}})}
function gdHover(ev){var b=ev.target.closest&&ev.target.closest(".gd-wc");if(!b||!GD||!GD.cx)return -1;var r=b.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width*600,k=-1,bd=1e9;GD.cx.forEach(function(a,i){var d=Math.abs(a[0]-x);if(i&&d<bd){bd=d;k=i-1}});return k}
/* The next snap of a game that isn't over */
function gdSit(){var P=GD.G.pg;return {k:"set",o:P.o,y:P.y,d:P.d,to:P.to,q:P.ot?5:P.q,ot:P.ot,ck:Math.max(0,Math.round(P.ck))}}
/* Score bug, buttons, words */
function gdBar(){
  var G=GD.G,E=G.E,i=GD.i,e=i<0?null:E[i],nx=E[i+1],g=$("gd"),ck=g.querySelector(".gd-ck"),em=g.querySelectorAll(".gd-tm em"),po=g.querySelectorAll(".gd-po"),pre=GD.v==="pre",dn=GD.v==="done",tl=e&&e.tl||[3,3];
  /* Timeouts left, under each team */
  [].forEach.call(g.querySelectorAll(".gd-to"),function(b,j){b.hidden=pre||dn;var n=tl[1-j];b.innerHTML=[0,1,2].map(function(q){return "<u"+(q<n?"":' class="x"')+"></u>"}).join("")+'<span class="vh">'+pl2(n,"timeout")+" left</span>"});
  if(pre){ck.innerHTML='<b>'+esc(GD.o.title)+'</b>';return}em[0].textContent=e?e.sc[1]:0;em[1].textContent=e?e.sc[0]:0;
  if(dn){ck.innerHTML='<b>Final'+(E[E.length-1].q===5?', OT':'')+'</b><small>'+esc(GD.o.title)+'</small>';return}
  var c=GD.act?GD.act.e:GD.ask?GD.ask.e:nx||(G.pg&&!G.pg.over?gdSit():e),half=e&&e.k==="end"&&!GD.act;ck.innerHTML=half?'<b>'+e.bn+'</b>':'<b>'+gdWhen(c)+'</b><small>'+(c.d?gdDn(c)+' \u00b7 '+esc(gdPos(G.ab[c.o],G.ab[1-c.o],c.y)):c.k==="kick"?"Kickoff":c.k==="pat"?"After the touchdown":"")+'</small>';
  po[0].hidden=!(c.o===1&&c.k!=="kick"&&!half);po[1].hidden=!(c.o===0&&c.k!=="kick"&&!half)}
function gdBtn(){["next","score"].forEach(function(k){var b=$("gd").querySelector('[data-gd='+k+']');if(b)b.setAttribute("aria-disabled",!!GD.ask)});var b=$("gd").querySelector("[data-gd=play]");if(b)b.textContent=GD.play?"Pause":GD.i<0&&!GD.act?"Play":"Resume";b=$("gd").querySelector("[data-gd=back]");if(b)b.setAttribute("aria-disabled",gdPrev()<0)}
function gdSay(t){var p=$("gd-tx");if(p&&p.textContent!==t)p.textContent=t}
function gdBan(e){var b=$("gd").querySelector(".gd-bn");if(!b)return;if(!e||!e.bn){b.hidden=true;return}var o=e.pts?e.so:e.to1||e.dn||e.fum||e.k==="sack"?1-e.o:e.o,t=GD.tm[o],z=e.pts||e.to1||e.dn||e.fum||e.k==="end";b.hidden=false;b.className="gd-bn"+(z?" big":"");b.style.cssText=e.k==="end"||e.k==="pen"||(e.k==="fg"&&!e.pts)||(e.two&&!e.pt)?"--t:#151c26;--ti:#fff":"--t:"+t.c1+";--ti:"+ink(t.c1);b.innerHTML='<b>'+e.bn+'</b>'}
function gdSize(){var cv=$("gd").querySelector("canvas");if(!cv)return;var bx=cv.parentNode,W=Math.max(280,bx.clientWidth),H=GD.fs?Math.max(120,bx.clientHeight):Math.round(Math.min(W*.82,Math.max(220,Math.min(440,innerHeight*(innerWidth<900?.4:.5))))),r=Math.min(2,devicePixelRatio||1);cv.width=W*r;cv.height=H*r;cv.style.height=H+"px";cv.gdr=r;var x=GD.C?GD.C.x:60,l=GD.C&&GD.C.logo;GD.C=gdCam(W,H);GD.C.x=x;GD.C.logo=l;
  if(!l&&GD.tm[0].img){var im=new Image();im.onload=function(){if(GD&&GD.C){GD.C.logo=im;gdShow()}};im.src=GD.tm[0].img}
  if(!GD.f){GD.f=gdScene(GD.G.E[Math.max(0,GD.i)],GD.G,null);GD.f.t=0}gdShow()}
function gdShow(){var cv=GD&&$("gd").querySelector("canvas");if(!cv||!GD.C||!GD.f)return;gdDraw(cv,GD.f,GD.C,GD.G,GD.fx);if(GDPT)gdTip()}
function gdAim(f){var b=gdBall(f),x=b[0],vis=GD.C.W/(GD.C.F/145)/2;return Math.max(Math.min(60,vis-5),Math.min(Math.max(60,125-vis),x+(f.o===0?1:-1)*(f.t<.6?5:0)*(f.e.k==="kick"?0:1)))}
/* Start the next moment. In "skip the small plays" the ones between are read into the box score unseen */
function gdStart(j){
  var E=GD.G.E;if(j>=E.length){gdDone();GD.v="done";GD.play=false;GD.i=E.length-1;gdPaint();var b=$("gd").querySelector(".gd-dn .pri");if(b)b.focus({preventScroll:true});return}
  var e=E[j];GD.i=j-1;GD.act={e:e};GD.hold=0;var pv=j===GD.sh+1?GD.f:null;GD.sh=j;gdUnask();GD.f=gdScene(e,GD.G,pv);gdBan(null);gdBar();gdBtn();gdSay(e.d?gdDn(e)+" at "+gdSpot(GD.tm[e.o].name,GD.tm[1-e.o].name,e.y):e.k==="kick"?GD.tm[e.o].name+" kicks off.":"");
  if(!pv)GD.C.x=gdAim(GD.f);if(e.k==="end"||(e.k==="pat"&&!GD.f.kn)){while(GD.f.t<GD.f.T)gdStep(GD.f,.05);GD.C.x=gdAim(GD.f);gdShow();gdLand()}}
/* The play is over: words, score, stats */
function gdLand(){
  var e=GD.act.e;GD.act=null;GD.i=e.i;gdSay(e.fin?"That\u2019s the game.":e.tx);gdBan(e);gdBar();gdChart();gdPane();
  if(GD.rm){}else if(e.pts){GD.fx.cheer=1.6;GD.fx.cs=e.so;if(e.pts===6)GD.fx.conf=1.8}else if(e.big)GD.fx.cheer=.9;
  GD.hold=(e.pts===6?2.4:e.k==="end"?2.6:e.pts||e.to1||e.dn||e.fum?2.1:e.k==="pat"?.8:e.k==="kick"?.9:.75+e.tx.length*.016);gdBtn()}
/* The play before the one on screen, or the one that just ended. Extra points and breaks are passed over */
function gdPrev(){var E=GD.G.E,j=GD.i;while(j>=0&&(E[j].k==="pat"||E[j].k==="end"||(GD.mode==="key"&&!E[j].big)))j--;return j}
/* Is the next snap yours to call? */
function gdMine(){
  var P=GD.G.pg,u=GD.o.u;if(!P||P.over||GDCM==="none")return false;var o=P.o,f=P.to-P.y,m=P.sc[o]-P.sc[1-o],y=P.y,L=P.ck+(P.q%2?900:0),h=P.ot?3:P.q<3?1:2;if(o!==u)return GDCM==="both";
  if(P.knee())return false;
  if(GDCM!=="big")return true;
  if(P.d===4)return y>=55||(f<=2&&y>=40)||(h===2&&L<300&&m<0)||h===3;
  if(P.d===3&&(y>=50||f<=2||(h===2&&L<900)))return true;
  return y>=90||h===3||(L<120&&(h===1?y>=45:h===2&&m<=0&&m>=-16))}
function gdNextI(){var E=GD.G.E,j=GD.i+1,P=GD.G.pg;
  /* A game you play is made up as it goes: -1 means the next snap is yours to call */
  if(P){for(;;j++){if(j>=E.length){if(P.over)return j;if(gdMine())return -1;P.step();gdPull();gdKeep()}if(GD.mode!=="key"||E[j].big||P.over&&j>=E.length-1)return j;GD.i=j}}
  if(GD.mode==="key")while(j<E.length-1&&!E[j].big)j++;return j}
function gdTick(ts){
  if(!GD||GD.v!=="live")return;GD.raf=requestAnimationFrame(gdTick);var dt=Math.min(.05,(ts-(GD.last||ts))/1000);GD.last=ts;if(document.hidden)return;var fx=GD.fx,go=GD.play||GD.one||GD.ask;fx.t+=dt;fx.cheer=Math.max(0,fx.cheer-dt);fx.conf=Math.max(0,fx.conf-dt);
  if(!go&&!fx.conf&&!fx.cheer&&!GD.dirty)return;GD.dirty=0;
  if(go){var d=dt*GDSP*1.25;
    if(GD.ask){if(GD.f.t<GD.f.T)gdStep(GD.f,d)}
    else if(GD.act){var n=Math.max(1,Math.ceil(d/.034));for(var k=0;k<n;k++)gdStep(GD.f,d/n);if(GD.f.flag&&!GD.f.bn){GD.f.bn=1;gdBan({bn:"Flag",k:"pen",o:GD.f.o})}if(GD.f.t>=GD.f.T)gdLand()}
    else if(GD.hold>0){GD.hold-=d;if(GD.f.t<GD.f.T+.4)gdStep(GD.f,d);if(GD.hold<=0&&GD.one){GD.one=0;gdBtn()}}
    else if(GD.play)gdGo()
    if(!GD||GD.v!=="live")return}
  var a=gdAim(GD.f);GD.C.x+=(a-GD.C.x)*Math.min(1,dt*(3+GDSP));gdShow()}
function gdGo(){var i=GD.i,j=gdNextI();if(j>=0){gdStart(j);return}GD.act=null;if(GD.i!==i){gdBar();gdChart();gdPane()}gdAsk()}
/* Your call: the teams line up and wait */
function gdAsk(){
  var j=GD.G.E.length,e=Object.assign(gdSit(),{i:j,y2:GD.G.pg.y,look:"base",tx:"",sc:GD.G.pg.sc}),pv=GD.sh===j-1?GD.f:null;
  GD.ask={s:"",fm:"",e:e};GD.hold=0;GD.one=0;GD.f=gdScene(e,GD.G,pv);if(!pv)GD.C.x=gdAim(GD.f);gdBan(null);gdBar();gdBtn();gdCallBox(1)}
function gdCallBox(fo){
  var el=$("gd").querySelector(".gd-call"),A=GD.ask,P=GD.G.pg;if(!el)return;$("gd").classList.toggle("is-ask",!!A);el.hidden=!A;$("gd-tx").hidden=!!A;if(!A){el.innerHTML="";gdFit2();return}
  var e=A.e,o=e.o,u=1-o,me=GD.o.u,D=o!==me,m=P.sc[me]-P.sc[1-me],b=function(k,t,d){return '<button type="button" data-gdc="'+k+'"><b>'+t+'</b>'+(d?'<small>'+d+'</small>':'')+'</button>'},l,ok=function(c){return P.can(c[0],A.fm)};
  if(D)l=DEFS.map(function(x){return b("d:"+x[0],x[1],x[2])}).join("");
  else if(!A.fm)l=FORMS.map(function(x){return b("f:"+x[0],x[1],x[2])}).join("")+(P.can("fg")&&(P.d===4||P.ck<=60&&!P.ot&&(P.q===2||P.q===4&&m<=0))?b("fg","Field goal",(117-P.y)+" yards"):"")+(P.d===4&&P.can("punt")?b("punt","Punt","Give the ball away"):"");
  else if(!A.s)l=b("+run","Run",cap1(RUNS.filter(ok).map(function(c){return c[0]==="sneak"?c[1]:c[1].toLowerCase()}).join(", ")))+b("+pass","Pass","Screen, short, medium, long"+(P.can("trick")?", trick play":""));
  else l=(A.s==="run"?RUNS:PASSES).filter(ok).map(function(c){return b(c[0],c[1],c[2])}).join("");
  el.innerHTML='<p class="gd-q"><b>'+(D?esc(GD.tm[o].name)+" ball, ":"")+gdDn(e)+' at '+esc(gdSpot(GD.tm[o].name,GD.tm[u].name,e.y))+'</b> <span>'+(P.ot?"Overtime":gdClk(e.ck)+" left in the "+ord(P.q)+" quarter")+', '+(m?(m>0?'up ':'down ')+Math.abs(m):'tied')+'</span></p><p class="gd-lk">'+(D?"Set the defense.":A.fm?FORMS.filter(function(x){return x[0]===A.fm})[0][1]+'. '+LOOKS[e.look]:'Pick a formation. The defense lines up to match it.')+'</p><div class="gd-cs'+(A.fm&&!A.s||D?' two':'')+'" role="group" aria-label="'+(D?"Pick a defense":A.s==="run"?"Pick a run":A.s==="pass"?"Pick a pass":A.fm?"Run or pass":"Pick a formation")+'">'+l+'</div><div class="gd-cx">'+(A.s?'<button type="button" class="lnkb" data-gdc="back">Back to run or pass</button>':A.fm?'<button type="button" class="lnkb" data-gdc="refm">Change formation</button>':'')+'<button type="button" class="lnkb" data-gdc="-">Let the coach call it</button>'+(P.canTO(me)?'<button type="button" class="lnkb" data-gdc="to">Call timeout ('+P.tmo[me]+' left)</button>':'')+'</div>';
  gdFit2();if(fo){var f=el.querySelector("[data-gdc]");if(f)f.focus({preventScroll:true});if(innerWidth<900&&!GD.fs)el.scrollIntoView({block:"nearest"})}}
/* A call from the panel */
function gdPick(k){
  var A=GD.ask,P=GD.G.pg,E=GD.G.E;if(!A)return;if(k==="+run"||k==="+pass"){A.s=k.slice(1);gdCallBox(1);return}if(k==="back"){A.s="";gdCallBox(1);return}
  if(k==="to"){if(P.timeout(GD.o.u)){var z=P.log[P.log.length-1],e=E[E.length-1];e.tx=z.tx;e.tl=z.tl;e.ck2=z.ck2;gdKeep();Object.assign(A.e,{ck:gdSit().ck});gdBar();gdPane();gdCallBox(1)}return}
  /* Both teams line up again when you pick a formation */
  if(k==="refm"||k.slice(0,2)==="f:"){A.fm=k==="refm"?"":k.slice(2);A.e.fm=A.fm;A.e.look=A.fm?P.look(A.fm):"base";GD.f=gdScene(A.e,GD.G,GD.f);GD.dirty=1;gdCallBox(1);return}
  var j=E.length;if(k.slice(0,2)==="d:")P.step("",k.slice(2));else if(k==="-")P.step();else if(k==="fg"||k==="punt")P.step(k);else{if(!P.can(k,A.fm))return;P.step((A.fm?A.fm+":":"")+k,Sim.DC[A.e.look])}
  gdPull();gdKeep();gdUnask();GD.one=GD.play?0:1;GD.sh=j-1;gdStart(j);if(GD&&GD.f)GD.f.t=-.1;var b=$("gd").querySelector("[data-gd=play]");if(b)b.focus({preventScroll:true})}
function gdUnask(){if(GD.ask){GD.ask=null;gdCallBox()}}
/* Fill the window, and the whole display where the browser allows it */
function gdFull(on){
  GD.fs=on;$("gd").classList.toggle("is-fs",on);var g=$("game"),d=document;if(on&&g.requestFullscreen&&!d.fullscreenElement)g.requestFullscreen().catch(function(){});else if(!on&&d.fullscreenElement)d.exitFullscreen().catch(function(){});gdFsBtn();gdFit2()}
function gdFsBtn(){var b=$("gd").querySelector("[data-gd=fs]");if(b){b.setAttribute("aria-label",GD.fs?"Exit full screen":"Full screen");b.title=GD.fs?"Exit full screen":"Full screen";b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(GD.fs?'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5':'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5')+'"/></svg>'}}
function gdFit2(){if(GD&&GD.v==="live"&&GD.C)gdSize()}
document.addEventListener("fullscreenchange",function(){if(GD&&!document.fullscreenElement&&GD.fs)gdFull(false);else gdFit2()});
function gdRun(mode,at){GD.v="live";if(mode)GD.mode=mode;GD.i=at==null?-1:at-1;GD.act=null;GD.f=null;GD.sh=-9;GD.hold=0;GD.fx.conf=GD.fx.cheer=0;GD.play=at==null;GD.one=at==null?0:1;GD.last=0;cancelAnimationFrame(GD.raf);GD.ask=null;gdPaint();if(at==null)gdGo();else gdStart(at);if(GD.v!=="live")return;gdBtn();GD.raf=requestAnimationFrame(gdTick);var b=$("gd").querySelector("[data-gd=play]");if(b)b.focus({preventScroll:true})}
function gdAct(a){
  if(a==="close"){if(GD.v==="live"&&GD.G.pg&&GDCM!=="none"){GD.play=false;gdBtn();gdLeave(1);return}gdClose();return}if(a==="stay"){gdLeave(0);return}if(a==="leave"){gdClose();return}
  if(a==="fs"){gdFull(!GD.fs);return}if(a==="call"){gdKeep();gdRun("full");return}if(a==="full"||a==="key"){gdRun(a);return}
  if(a==="end"){gdLeave(0);gdDone();GD.ask=null;cancelAnimationFrame(GD.raf);GD.v="done";GD.act=null;GD.play=false;GD.i=GD.G.E.length-1;gdPaint();$("gd").querySelector(".gd-dn .pri").focus({preventScroll:true});return}
  if(a==="play"){GD.play=!GD.play;GD.one=0;gdBtn();return}
  if(GD.ask&&(a==="next"||a==="score"))return;
  if(a==="next"){if(GD.act)gdLand();GD.fx.conf=GD.fx.cheer=0;GD.one=GD.play?0:1;gdGo();return}
  if(a==="back"){var p=gdPrev();if(p<0)return;GD.one=GD.play?0:1;GD.act=null;GD.fx.conf=GD.fx.cheer=0;gdStart(p);gdChart();gdPane();gdBtn();return}
  if(a==="score"){var j=GD.i+1+(GD.act?1:0),E=GD.G.E,P=GD.G.pg;if(P){for(;;j++){if(j>=E.length){if(P.over||gdMine()){GD.i=j-1;GD.act=null;gdBar();gdChart();gdPane();gdGo();return}P.step();gdPull();gdKeep()}if(E[j].pts)break}}while(j<E.length-1&&!E[j].pts)j++;GD.one=GD.play?0:1;GD.act=null;gdStart(j)}}
var gm=$("game");
gm.addEventListener("click",function(ev){
  if(!GD)return;var b=ev.target.closest("[data-gd]");if(b){gdAct(b.getAttribute("data-gd"));return}
  b=ev.target.closest("[data-gdc]");if(b){gdPick(b.getAttribute("data-gdc"));return}
  b=ev.target.closest("[data-gdcm]");if(b){gdCalls(b.getAttribute("data-gdcm"));return}
  b=ev.target.closest("[data-gds]");if(b){GDSP=+b.getAttribute("data-gds");try{localStorage.setItem("cfb-gds",GDSP)}catch(e){}[].forEach.call(this.querySelectorAll("[data-gds]"),function(q){q.setAttribute("aria-pressed",q===b)});return}
  b=ev.target.closest("[data-gdt]");if(b){GD.tab=b.getAttribute("data-gdt");[].forEach.call(this.querySelectorAll("[data-gdt]"),function(q){q.setAttribute("aria-pressed",q===b)});gdPane();$("gd").querySelector(".gd-p").scrollTop=0;return}
  b=ev.target.closest("[data-gdj]");if(b){gdRun(0,+b.getAttribute("data-gdj"));return}
  var k=gdHover(ev);if(k>=0)gdRun(0,k)});
gm.addEventListener("change",function(ev){if(GD&&ev.target.hasAttribute("data-gdh"))GD.mode=ev.target.checked?"key":"full"});
["pointermove","pointerdown"].forEach(function(n){gm.addEventListener(n,function(ev){if(!GD||GD.v!=="live")return;var on=ev.target.tagName==="CANVAS";if(!on&&!GDPT)return;GDPT=on?[ev.clientX,ev.clientY]:null;gdTip()})});
gm.addEventListener("pointerleave",function(ev){if(GD&&GDPT&&ev.pointerType!=="touch"){GDPT=null;gdTip()}var t=gm.querySelector(".gd-tt");if(t){t.hidden=true;gm.querySelector(".gd-hr").hidden=true}});
gm.addEventListener("pointermove",function(ev){var k=gdHover(ev),t=gm.querySelector(".gd-tt"),l=gm.querySelector(".gd-hr");if(!t)return;if(k<0){t.hidden=l.hidden=true;return}
  var G=GD.G,e=G.E[k],p=GD.cx[k+1][0]/6,v=e.wp>=.5?0:1;t.hidden=l.hidden=false;l.style.left=p+"%";t.style.left=Math.max(18,Math.min(82,p))+"%";t.textContent=gdWhen(e,1)+" \u00b7 "+G.ab[1]+" "+e.sc[1]+", "+G.ab[0]+" "+e.sc[0]+" \u00b7 "+G.ab[v]+" "+Math.round(100*(v?1-e.wp:e.wp))+"%"});
/* Space plays and pauses, the arrow keys go to the last or next play, F fills the screen, Escape closes */
document.addEventListener("keydown",function(ev){if(!GD)return;if(ev.key==="Escape"){ev.preventDefault();ev.stopImmediatePropagation();if($("gd").querySelector(".gd-lv"))gdLeave(0);else if(GD.fs)gdFull(false);else gdAct("close");return}
  if((ev.key==="f"||ev.key==="F")&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey){ev.preventDefault();gdFull(!GD.fs);return}
  if(GD.v!=="live"||/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName))return;if(ev.key===" "&&ev.target.tagName!=="BUTTON"){ev.preventDefault();gdAct("play")}else if(ev.key==="ArrowRight"){ev.preventDefault();gdAct("next")}else if(ev.key==="ArrowLeft"){ev.preventDefault();gdAct("back")}},true);
addEventListener("resize",function(){if(GD&&GD.v==="live")gdSize()});
window.CFBGame={open:open,on:function(){return !!GD}};
})();
