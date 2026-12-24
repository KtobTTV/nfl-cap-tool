/* My GM for the NBA: the rules and the simulation. No page code in here, so node can test it (tests/test_nba.js). */
(function(root){
"use strict";
var D=root.NBA||(typeof require!=="undefined"?require("./data.js"):null),E={},G=null;
var TI={},AB=D.teams.map(function(t){TI[t[0]]={ab:t[0],city:t[1],name:t[2],conf:t[3],div:t[4],c1:"#"+t[5],c2:"#"+t[6]};return t[0]});
var POS=["PG","SG","SF","PF","C"],DAYS=174,DEAD=115,FADAYS=8;
E.D=D;E.TI=TI;E.AB=AB;E.POS=POS;E.DAYS=DAYS;E.DEAD=DEAD;E.FADAYS=FADAYS;
E.get=function(){return G};E.load=function(g){G=g;dirty();return G};
/* rosters and line-ups are asked for all the time, so they are kept until something moves */
var CR=null,CO={},CS={};
function dirty(t){if(t){delete CO[t];delete CS[t]}else{CR=null;CO={};CS={};if(G)G.avg=0}}
E.dirty=dirty;

/* ---------- head coaches: ../coaches.js has the archetypes and the skill tree, this is where they touch the game ---------- */
var CL=root.Coaches||(typeof require!=="undefined"?require("../coaches.js"):null),nil=function(){return 0};
var HC=E.HC=CL?CL.make({sport:"nba",S:function(){return G},teams:function(){return AB},me:function(){return G.me},year:function(){return G.yr},seed:function(){return G.seed},
  on:function(){return G.phase==="season"||G.phase==="playoffs"},off:function(){return G.phase!=="season"&&G.phase!=="playoffs"},
  wins:function(t){return G.T[t].w/82},rounds:function(t){return Math.max(0,(G.T[t].res||0)-1)},champ:function(t){return!!G.po&&G.po.champ===t},
  label:function(t){return TI[t].name},dirty:function(){dirty()}}):{eff:nil,own:nil,pts:nil,turn:nil,badge:nil,panel:nil};

/* chance: one stream, saved with the game */
function rnd(){var t=G.rs=(G.rs+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
function nrm(){return Math.sqrt(-2*Math.log(1-rnd()))*Math.cos(6.2831853*rnd())}
function pick(a){return a[Math.floor(rnd()*a.length)]}
function clamp(x,a,b){return x<a?a:x>b?b:x}
function r3(x){return Math.round(x*1000)/1000}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function news(s,t){G.news.unshift({y:G.yr,d:G.day,ph:G.phase,s:s,t:t||""});if(G.news.length>220)G.news.length=220}
E.news=news;

/* ---------- money ---------- */
function grow(k){return Math.pow(D.cap.grow,G.yr-2026+(k||0))}
E.money=function(k){var g=grow(k),c=D.cap;return{cap:c.cap*g,tax:c.tax*g,ap1:c.ap1*g,ap2:c.ap2*g,min:c.min*g,mle:c.mle*g,tmle:c.tmle*g,room:c.room*g}};
var MINS=[1.36,2.19,2.45,2.54,2.63,2.85,3.06,3.28,3.5,3.52,3.87];
E.minSal=function(p){return r3(MINS[clamp(p.x,0,10)]*grow(0))};
/* the league pays part of an older man's one-year minimum */
E.minHit=function(p){return r3(Math.min(MINS[clamp(p.x,0,10)],2.449)*grow(0))};
E.maxSal=function(p){return r3((p.x<7?.25:p.x<10?.3:.35)*E.money().cap)};
E.team=function(t){return G.T[t]};
E.roster=function(t){if(!CR){CR={};AB.forEach(function(a){CR[a]=[]});for(var i in G.P)if(G.P[i].t)CR[G.P[i].t].push(G.P[i]);AB.forEach(function(a){CR[a].sort(function(a,b){return b.o-a.o||a.i-b.i})})}return CR[t].slice()};
E.tw=function(p){return !!(p.c[0]&&p.c[0][1]==="W")};
/* two-way men don't count against the 15 */
E.std=function(t){return E.roster(t).filter(function(p){return !E.tw(p)})};
E.count=function(t){return E.std(t).length};
E.fas=function(){var o=[];for(var i in G.P)if(!G.P[i].t&&!G.P[i].gone)o.push(G.P[i]);return o.sort(function(a,b){return b.o-a.o||a.i-b.i})};
E.sal=function(p,k){var c=p.c[k||0];return c?c[0]:0};
E.dead=function(t,k){return G.T[t].dead.reduce(function(s,d){return s+(d[1][k||0]||0)},0)};
E.payroll=function(t,k){var s=E.dead(t,k);E.roster(t).forEach(function(p){s+=E.sal(p,k)});return s};
E.rights=function(t){var o=[];for(var i in G.P)if(!G.P[i].t&&G.P[i].rt===t&&!G.P[i].gone)o.push(G.P[i]);return o.sort(function(a,b){return b.o-a.o})};
E.hold=function(p){var l=p.ls||0,avg=13*grow(0);if(l<=3.2*grow(0))return E.minHit(p);return r3(Math.min(E.maxSal(p),l*(p.rfa?(l<avg?3:2.5):l<avg?1.9:1.5)))};
E.holds=function(t,not){return E.rights(t).reduce(function(s,p){return p===not?s:s+E.hold(p)},0)};
E.space=function(t,not){return E.money().cap-E.payroll(t)-E.holds(t,not)};
E.tax=function(t){var m=E.money(),o=E.payroll(t)-m.tax,b=0,rate=[1,1.25,3.5,4.75],w=6*grow(0),i=0;while(o>0){b+=Math.min(o,w)*(rate[i]!==undefined?rate[i]:4.75+(i-3)*.5);o-=w;i++}return b};
/* what a player is worth a year, as a share of the cap */
var MK=[[70,.0125],[73,.014],[75,.023],[77,.042],[79,.07],[81,.102],[83,.138],[85,.178],[87,.218],[89,.255],[91,.29],[94,.335],[97,.35],[99,.35]];
function curve(K,x){if(x<=K[0][0])return K[0][1];for(var i=1;i<K.length;i++)if(x<=K[i][0])return K[i-1][1]+(K[i][1]-K[i-1][1])*(x-K[i-1][0])/(K[i][0]-K[i-1][0]);return K[K.length-1][1]}
E.market=function(p,o){var lv=o||p.o,a=p.age;if(!o){if(a<25)lv+=Math.min(3,(p.pt-p.o)*.35);if(a>33)lv-=(a-33)*.55}return curve(MK,lv)*E.money().cap};
E.ask=function(p){var v=E.market(p)*(p.ak||1);return r3(clamp(v,E.minHit(p),E.maxSal(p)))};
E.wantYears=function(p){return p.age>=36?1:p.age>=33?2:p.o<75?1:p.age>=30?3:4};

/* can team t sign him for sal in the first year? */
E.limit=function(t){return G.phase==="season"||G.phase==="playoffs"?15:21};
E.canSign=function(t,p,sal,yrs){
  var m=E.money(),T=G.T[t],n=E.count(t),pay=E.payroll(t),own=p.rt===t,mn=E.minHit(p),mx=E.maxSal(p);
  function no(w){return{ok:false,why:w}}
  if(n>=E.limit(t))return no("The roster is full at "+E.limit(t)+". Waive or trade someone first.");
  if(sal>mx+.002)return no("The most he can earn is "+E.fm(mx)+" in the first year.");
  if(sal<mn-.002)return no("The least he can earn is "+E.fm(mn)+".");
  if(yrs>5||(yrs>4&&!own))return no(own?"Five years is the longest deal.":"Only his old team can go past four years.");
  if(own)return{ok:true,how:"own",raise:.08,txt:"You hold his rights, so you can go over the cap"};
  var sp=E.space(t);
  if(sal<=sp+.002)return{ok:true,how:"space",raise:.05,txt:"Fits in your cap space"};
  if(sal<=mn+.002&&yrs<=2)return{ok:true,how:"min",raise:.05,txt:"Minimum contract, allowed over the cap"};
  if(T.room){if(sal<=m.room-T.mle+.002&&yrs<=3)return{ok:true,how:"mle",raise:.05,txt:"Uses the room exception"};}
  else{
    if(sal<=m.mle-T.mle+.002&&pay+sal<=m.ap1)return{ok:true,how:"mle",raise:.05,txt:"Uses the mid-level exception"};
    if(sal<=m.tmle-T.mle+.002&&yrs<=2&&pay+sal<=m.ap2)return{ok:true,how:"mle",raise:.05,txt:"Uses the smaller taxpayer exception"};
  }
  var left=E.exc(t);
  return no("You have "+E.fm(Math.max(0,sp))+" in cap space"+(left.amt>.05?" and "+E.fm(left.amt)+" left in your exception"+(left.yrs<4?" ("+left.yrs+" years at most)":""):" and no exception left")+".");
};
E.exc=function(t){var m=E.money(),T=G.T[t],pay=E.payroll(t);
  if(T.room)return{n:"Room exception",amt:Math.max(0,m.room-T.mle),yrs:3};
  var a=Math.min(m.mle-T.mle,m.ap1-pay),b=Math.min(m.tmle-T.mle,m.ap2-pay);
  return a>b?{n:"Mid-level exception",amt:Math.max(0,a),yrs:4}:{n:"Taxpayer exception",amt:Math.max(0,b),yrs:2}};
E.fm=function(x){if(Math.abs(x)<.005)return"$0";var n=x<0;x=Math.abs(x);return(n?"\u2212":"")+"$"+(x>=100?x.toFixed(1):x>=1?x.toFixed(1):x.toFixed(2))+"M"};
E.build=function(sal,yrs,raise,opt){var c=[];for(var i=0;i<yrs;i++)c.push([r3(sal*(1+raise*i)),i===yrs-1&&i>0&&opt?opt:""]);return c};
function sign(t,p,sal,yrs,how,raise,opt){
  var T=G.T[t];if(how==="space"&&sal>E.minHit(p)*1.05)T.room=true;if(how==="mle")T.mle=r3(T.mle+sal);
  if(p.rt!==t)p.yt=0;
  p.t=t;p.rt=null;p.rfa=false;p.rs=false;p.ak=1;p.c=E.build(sal,yrs,raise,opt);p.nt=G.phase==="season"?G.day+60:60;p.talk=0;if(t!==G.me)G.T[t].ord=null;dirty();
}
E.sign=sign;
/* how he feels about an offer: 1 is a yes */
E.like=function(p,t,sal,yrs,opt){
  var avg=0,own=p.rt===t,r=own?.08:.05;for(var i=0;i<yrs;i++)avg+=sal*(1+r*i);avg/=yrs;
  var a=E.ask(p),w=E.wantYears(p),aavg=0;for(i=0;i<w;i++)aavg+=a*(1+.05*i);aavg/=w;
  var s=avg/aavg-Math.abs(yrs-w)*(yrs<w&&p.age<32?.035:.02)+(opt?.03:0),q=(E.pw(t)-41)/41;
  if(p.age>30)q*=1.5;s+=HC.eff(t,own?"keep":"draw");
  s+=clamp(q*.07,-.06,.08)+(own?.02:0);
  if(E.atMax(p,sal))s=Math.max(s,1.001);
  return s;
};
E.atMax=function(p,sal){return sal>=E.maxSal(p)-.01};
/* rough win total from the roster */
E.pw=function(t){var s=E.str(t),a=G.avg||(G.avg=AB.reduce(function(x,y){return x+E.str(y)},0)/30);return clamp(41+(s-a)*2.45,8,74)};

/* ---------- line-ups and team strength ---------- */
var MIN=[35,34,33,32,30,24,20,16,10,6];
function fit(p,s){var a=Math.abs(POS.indexOf(p.pos)-s);return p.ps2?Math.min(a,Math.abs(POS.indexOf(p.ps2)-s)*1.0+(POS[s]===p.ps2?0:.5)):a}
E.fit=fit;
function pen(f){return f<=0?0:f<=1?.45*f:f<=2?.45+(f-1)*1:1.45+(f-2)}
function val(o){return o<=66?0:Math.pow(o-66,1.6)*.047}
/* best five for the five spots, then the bench by rating */
E.auto=function(L){
  L=L.slice().sort(function(a,b){return b.o-a.o||a.i-b.i});var best=null,C=L.slice(0,9),use=[];
  (function go(s,v){if(s===5){if(!best||v>best.v)best={v:v,a:use.slice()};return}
    for(var i=0;i<C.length;i++){var p=C[i],f=fit(p,s);if(use.indexOf(p)>=0||f>1)continue;use.push(p);go(s+1,v+val(p.o)-pen(f));use.pop()}})(0,0);
  if(!best){best={a:[]};var left=C.slice();for(var s=0;s<5;s++){left.sort(function(a,b){return(val(b.o)-fit(b,s)*1.2)-(val(a.o)-fit(a,s)*1.2)});if(left.length)best.a.push(left.shift())}}
  return best.a.concat(L.filter(function(p){return best.a.indexOf(p)<0}));
};
/* the depth chart: five spots, each with its men in order. Yours is kept in T.dep, anyone else's follows from the ratings */
E.depth=function(t){
  var T=G.T[t],R=E.roster(t),on={},L=[[],[],[],[],[]];
  if(T.dep)T.dep.forEach(function(l,s){l.forEach(function(i){var p=R.filter(function(p){return p.i===i})[0];if(p&&!on[i]){on[i]=1;L[s].push(p)}})});
  (T.dep?R.slice().sort(function(a,b){return b.o-a.o}):T.ord?E.order(t,true):E.auto(R)).forEach(function(p,k){if(on[p.i])return;var b=k,bs=1e9;if(T.dep||k>4)for(var s=0;s<5;s++){var c=L[s].length+fit(p,s)*1.1;if(c<bs-.001){bs=c;b=s}}L[b].push(p)});
  for(var e=0;e<5;e++)if(!L[e].length){var c=null,cl=null;L.forEach(function(l){l.slice(1).forEach(function(p){if(!c||fit(p,e)*4-p.o*.3<fit(c,e)*4-c.o*.3){c=p;cl=l}})});if(c){cl.splice(cl.indexOf(c),1);L[e].push(c)}} // somebody left: the best fit off the bench moves up
  return L;
};
/* move a man to place n at spot s. The starters and the order off the bench follow */
E.move=function(t,i,s,n){
  var L=E.depth(t).map(function(l){return l.map(function(p){return p.i})}),from=-1;L.forEach(function(l,k){var x=l.indexOf(i);if(x>=0){from=k;l.splice(x,1);if(k===s&&x<n)n--}});
  L[s].splice(Math.max(0,Math.min(n,L[s].length)),0,i);
  if(!L[from].length){var b=L[s].filter(function(x){return x!==i})[0];if(b){L[s].splice(L[s].indexOf(b),1);L[from].push(b)}} // a spot is never empty: the man he replaced takes the old one
  G.T[t].dep=L;reorder(t);
};
function reorder(t){var L=E.depth(t),o=[],m=Math.max.apply(0,L.map(function(l){return l.length}));for(var r=0;r<m;r++)L.map(function(l){return l[r]}).filter(Boolean).sort(r?function(a,b){return b.o-a.o}:function(){return 0}).forEach(function(p){o.push(p.i)});G.T[t].ord=o;dirty(t)}
E.order=function(t,all){
  var T=G.T[t],R=E.roster(t),h=all?R:R.filter(function(p){return !p.inj});if(h.length<5)h=R;
  if(!T.ord){if(all)return E.auto(h);if(!CO[t])CO[t]=E.auto(h);return CO[t].slice()}
  var by={},o=[];h.forEach(function(p){by[p.i]=p});
  T.ord.forEach(function(i){if(by[i]){o.push(by[i]);delete by[i]}});
  var rest=h.filter(function(p){return by[p.i]});
  if(!all&&T.ord.length>=5){ // a hurt starter's place goes to the best healthy man for it
    var st=[],bench=[];T.ord.slice(0,5).forEach(function(i,s){st[s]=h.filter(function(p){return p.i===i})[0]||null});
    bench=o.filter(function(p){return st.indexOf(p)<0}).concat(rest);
    if(T.dep){st=[];bench=o.concat(rest);E.depth(t).forEach(function(l,s){st[s]=l.filter(function(p){return h.indexOf(p)>=0})[0]||null});bench=bench.filter(function(p){return st.indexOf(p)<0})} // next man up at his spot
    for(var s=0;s<5;s++)if(!st[s]&&bench.length){var b=bench.slice().sort(function(x,y){return(val(y.o)-fit(y,s)*.8)-(val(x.o)-fit(x,s)*.8)})[0];st[s]=b;bench.splice(bench.indexOf(b),1)}
    return st.filter(Boolean).concat(bench);
  }
  return o.concat(rest);
};
E.mins=function(o,po){var n=Math.min(10,o.length),m=MIN.slice(0,n),s=0;if(po)m=m.map(function(x,i){return i<5?x+4:Math.max(0,x-4)});m.forEach(function(x){s+=x});return m.map(function(x){return x*240/s})};
E.strOf=function(o,po){var m=E.mins(o,po),s=0;m.forEach(function(x,i){s+=x/48*Math.max(0,val(o[i].o)-(i<5?pen(fit(o[i],i)):0))});return s};
E.str=function(t){return CS[t]!==undefined?CS[t]:(CS[t]=E.strOf(E.order(t))+HC.pts(t))};
E.val=val;

/* ---------- one game ---------- */
function hurtSize(){var r=rnd();return r<.62?1+Math.floor(rnd()*4):r<.87?5+Math.floor(rnd()*11):r<.97?16+Math.floor(rnd()*28):55+Math.floor(rnd()*40)}
function pois(l){if(l>18)return Math.max(0,Math.round(l+nrm()*Math.sqrt(l)));var L=Math.exp(-l),k=0,p=1;do{k++;p*=rnd()}while(p>L);return k-1}
function spread(total,w){var s=0,o=[],f=[],left=total,i;w.forEach(function(x){s+=x});if(!s)return w.map(function(){return 0});
  for(i=0;i<w.length;i++){var e=total*w[i]/s;o[i]=Math.floor(e);f[i]=[e-o[i],i];left-=o[i]}
  f.sort(function(a,b){return b[0]-a[0]});for(i=0;i<left;i++)o[f[i%f.length][1]]++;return o}
/* line: id, min, pts, reb, ast, stl, blk, to, fgm, fga, 3pm, 3pa, ftm */
function box(t,o,pts,po){
  var m=E.mins(o,po).map(function(x,i){return Math.max(2,x+nrm()*2.6)}),s=0;m.forEach(function(x){s+=x});m=m.map(function(x){return x*240/s});
  var L=o.slice(0,m.length),j=function(k){return Math.max(.12,1+nrm()*k)};
  var P=spread(pts,L.map(function(p,i){return m[i]*Math.exp((p.o-75)*.036+(p.sk[0]+p.sk[1]-150)*.0085)*j(.3)}));
  var R=spread(Math.round(44+nrm()*4.5),L.map(function(p,i){return m[i]*Math.pow(p.sk[3]/70,2.6)*j(.3)}));
  var A=spread(Math.max(10,Math.round(26.5+(pts-115)*.18+nrm()*3.5)),L.map(function(p,i){return m[i]*Math.pow(p.sk[2]/65,3.1)*j(.3)}));
  return L.map(function(p,i){
    var k=m[i]/36,x=P[i],tp=Math.min(Math.floor(x/3),pois(Math.max(.02,(p.sk[1]-48)*.062*k*(.6+x/36)))),r=x-3*tp,ft=Math.min(r,Math.round(r*(.11+rnd()*.12)));if((r-ft)%2)ft+=ft<r?1:-1;
    var fg2=(r-ft)/2,fgm=fg2+tp,ta=tp+pois(tp*1.35+.55*k*(p.sk[1]>60?1.6:.3)),fa=fg2+pois(fg2*(.84-(p.sk[0]-70)*.011)+.4*k)+ta;
    return[p.i,Math.round(m[i]),x,R[i],A[i],pois(k*1.02*dk(p,1.3)*(p.pos==="C"?.75:1)),pois(k*dk(p,2.3)*[.2,.28,.42,.75,1.2][POS.indexOf(p.pos)]),pois(k*(.6+P[i]*.045+A[i]*.14)),fgm,fa,tp,ta,ft];
  });
}
function dk(p,e){return Math.pow(Math.max(5,p.sk[4]-45)/30,e)}
var SK=["gp","min","pts","reb","ast","stl","blk","to","fgm","fga","tpm","tpa","ftm"];E.SK=SK;
function tally(b,key){b.forEach(function(l){var p=G.P[l[0]],s=p[key]||(p[key]=[0,0,0,0,0,0,0,0,0,0,0,0,0]);s[0]++;for(var i=1;i<13;i++)s[i]+=l[i]})}
function heal(t){E.roster(t).forEach(function(p){if(p.inj){p.inj--;if(!p.inj){p.iw="";dirty(t)}}})}
var PARTS=["ankle","knee","hamstring","back","shoulder","wrist","calf","foot","groin","hip"];
function decide(h,a,po,neutral){
  var oh=E.order(h),oa=E.order(a),sh=E.strOf(oh,po),sa=E.strOf(oa,po),m=(sh-sa)*1.02+HC.pts(h,!neutral,po)-HC.pts(a,false,po)+(neutral?0:2.4)+nrm()*11.6,b=115+nrm()*8.5,x=Math.round(b+m/2),y=Math.round(b-m/2),ot=0;
  if(x===y){ot=1;if(rnd()<.5+clamp((sh-sa)*.03,-.3,.3)){x+=9+Math.floor(rnd()*4);y+=5+Math.floor(rnd()*4)}else{y+=9+Math.floor(rnd()*4);x+=5+Math.floor(rnd()*4)}}
  return{h:h,a:a,x:x,y:y,ot:ot,bh:box(h,oh,x,po),ba:box(a,oa,y,po)};
}
function play(h,a,po,neutral){
  var f=E.force,g=f&&f.h===h&&f.a===a?f:decide(h,a,po,neutral);if(g===f)E.force=null;
  tally(g.bh,po?"ps":"st");tally(g.ba,po?"ps":"st");heal(h);heal(a);
  g.bh.concat(g.ba).forEach(function(l){var p=G.P[l[0]];if(rnd()<.0088*(p.age>32?1.35:1)*(1-HC.eff(p.t,"health"))*l[1]/30){p.inj=hurtSize();dirty(p.t);p.iw=pick(PARTS);
    if(p.t===G.me||(p.o>=86&&p.inj>=8))news(p.n+" ("+p.t+") is out about "+p.inj+" game"+(p.inj>1?"s":"")+" with a "+p.iw+" injury.",p.t)}});
  return g;
}
E.play=play;
/* your next game, decided but not counted: the same one every time until it is played. Give the result to E.force and play on to count it */
E.force=null;
E.trial=function(){var g=E.nextUp();if(!g)return null;var rs=G.rs,r=decide(g.h,g.a,g.po);G.rs=rs;r.po=g.po;return r};
E.nextUp=function(){
  if(G.phase==="season"){var g=G.sched.filter(function(g){return g[0]===G.day&&(g[1]===G.me||g[2]===G.me)})[0];return g?{h:g[1],a:g[2],po:false}:null}
  var po=G.po;if(G.phase!=="playoffs"||po.champ)return null;
  if(po.r===0){var p=po.pi.filter(function(g){return !g.win&&(g.h===G.me||g.a===G.me)})[0];return p?{h:p.h,a:p.a,po:true}:null}
  var s=po.s.filter(function(s){return s.r===po.r&&s.w<4&&s.l<4&&(s.a===G.me||s.b===G.me)})[0];if(!s)return null;var hm=[1,1,0,0,1,0,1][s.g.length];return{h:hm?s.a:s.b,a:hm?s.b:s.a,po:true};
};
E.odds=function(h,a,neutral){var d=(E.str(h)-E.str(a))*1.02+(neutral?0:2.4+HC.eff(h,"home"));return 1/(1+Math.exp(-d/6.9))};

/* ---------- schedule: 4 against the division, 3 or 4 in the conference, 2 against the other ---------- */
function schedule(){
  var g=[],i,j,k,dv={};AB.forEach(function(t){(dv[TI[t].div]=dv[TI[t].div]||[]).push(t)});
  function add(a,b,n){for(var q=0;q<n;q++)g.push(q%2?[a,b]:[b,a])}
  for(i=0;i<30;i++)for(j=i+1;j<30;j++){var a=AB[i],b=AB[j];
    if(TI[a].conf!==TI[b].conf)add(a,b,2);
    else if(TI[a].div===TI[b].div)add(a,b,4);
    else{var f=TI[a].div<TI[b].div,x=dv[TI[a].div].indexOf(a),y=dv[TI[b].div].indexOf(b),d=((f?y-x:x-y)+5+G.yr)%5;add(a,b,d<2?3:4)}}
  // three-game sets give one side an extra home game; share those out
  var hm={};AB.forEach(function(t){hm[t]=0});g.forEach(function(x){hm[x[0]]++});
  for(k=0;k<4000;k++){var s=g[Math.floor(rnd()*g.length)];if(hm[s[0]]>41&&hm[s[1]]<41){hm[s[0]]--;hm[s[1]]++;s.reverse()}}
  shuffle(g);var busy={},cnt=[],out=[];for(i=0;i<DAYS;i++)cnt[i]=0;AB.forEach(function(t){busy[t]={}});
  var off={};[118,119,120,121,122,123].forEach(function(d){off[d]=1});
  g.forEach(function(x){
    var bd=-1,bs=1e9;for(var q=0;q<60;q++){var d=Math.floor(rnd()*DAYS);if(off[d]||busy[x[0]][d]||busy[x[1]][d])continue;
      var sc=cnt[d]*.5;[x[0],x[1]].forEach(function(t){for(var e=-3;e<=3;e++)if(e&&busy[t][d+e])sc+=Math.abs(e)===1?5:Math.abs(e)===2?1.2:.5});if(sc<bs){bs=sc;bd=d}}
    if(bd<0)for(d=0;d<DAYS;d++)if(!off[d]&&!busy[x[0]][d]&&!busy[x[1]][d]){bd=d;break}
    busy[x[0]][bd]=busy[x[1]][bd]=1;cnt[bd]++;out.push([bd,x[0],x[1],0,0]);
  });
  return out.sort(function(a,b){return a[0]-b[0]});
}
E.schedule=schedule;

/* ---------- new game ---------- */
function mk(n,t,pos,age,o,pt,sk,c,x){var i=G.nid++;return G.P[i]={i:i,n:n,t:t||null,rt:null,pos:pos,age:age,o:o,pt:pt,sk:sk,c:c||[],x:x,yt:0,inj:0,iw:"",st:null,ps:null,car:[],ls:0,ak:1}}
E.start=function(me,seed){
  G={v:1,rs:seed||Math.floor(Math.random()*1e9),seed:0,yr:2026,phase:"season",day:0,me:me,nid:1,P:{},T:{},pk:[],news:[],hist:[],sched:[],box:{},off:[],sheets:[],bids:[],lot:{one:"WAS",five:{WAS:1,UTA:2,MEM:1,CHI:1,IND:1}},made:[]};
  G.seed=G.rs;
  AB.forEach(function(t){G.T[t]={w:0,l:0,cw:0,cl:0,pf:0,pa:0,dead:(D.dead[t]||[]).map(function(d){return[d[0],d[1].slice()]}),mle:0,room:false,ord:null,str:""}});
  D.players.forEach(function(p){
    var c=p[7].map(function(x){return x.slice()}),x=clamp(Math.floor(p[3]-(p[3]<24&&c.length&&c[0][0]>2.6?19.6:21.6)),0,20);
    // extensions signed this summer keep their own first year; the ages of these men are as of December
    var q=mk(p[0],p[1]==="FA"?null:p[1],p[2],p[3]-.2,p[4],p[5],p[6].slice(),c,x);q.yt=2;q.ps2=p[8]||"";if(E.tw(q))q.x=Math.min(q.x,3);
    if(c.length&&c.length<=4&&c[0][0]>2.6&&p[3]<25.5&&c.some(function(z){return z[1]==="T"}))q.x=4-c.length; // rookie deals run four years, so the years left tell his season
    if(q.x<=3&&c.length&&c.length<=4&&(c.some(function(z){return z[1]==="T"})||c[0][0]>2.7))q.rs=true;
    if(q.x===3&&c.length===1&&c[0][0]>2.7)q.rs=true;
  });
  dirty();AB.forEach(function(t){var R=E.std(t).sort(function(a,b){return(b.o+E.sal(b)*.4)-(a.o+E.sal(a)*.4)});while(R.length>15){var p=R.pop();p.t=null;p.c=[]}});dirty();
  for(var y=2027;y<=2030;y++)addPicks(y);
  D.picks.forEach(function(d){var k=G.pk.filter(function(q){return q.y===d[0]&&q.o===d[1]&&q.r===1})[0];k.t=d[2];if(d[3]){k.p=d[3];k.alt=d[4]||d[1]}});
  G.pk.forEach(function(k){if(k.y===2030&&k.o==="LAC"&&k.r===1)k.void=true});
  G.next=D.next.slice();G.cls=board(D.board.map(function(b,i){return{n:b[0],pos:b[1],sch:b[2],age:b[3]+.5}}),80);
  AB.forEach(fillMin);G.sched=schedule();dirty();G.goal=goal();level();
  news("You take over the "+TI[me].city+" "+TI[me].name+".",me);
  return G;
};
function addPicks(y){AB.forEach(function(t){G.pk.push({y:y,r:1,o:t,t:t,p:0});G.pk.push({y:y,r:2,o:t,t:t,p:0})})}
function goal(){var w=E.pw(G.me);return w>=54?{k:4,s:"Win the title"}:w>=48?{k:2,s:"Win a playoff round"}:w>=39?{k:1,s:"Make the playoffs"}:{k:0,w:Math.max(20,Math.round(w)+2),s:"Win "+Math.max(20,Math.round(w)+2)+" games"}}
E.goalMet=function(){var g=G.goal,T=G.T[G.me];if(!g)return null;return g.k?(T.res||0)>=g.k:T.w>=g.w};

/* ---------- prospects ---------- */
var FN="Jalen Marcus Tyrese Isaiah Caleb Jaden Devin Malik Andre Cameron Elijah Darius Xavier Noah Miles Trey Kobe Jordan Zion Amari Bryce Terrence Quincy Luka Mateo Nikola Hugo Leo Tomas Ousmane Kofi Emeka Dante Jamal Khalil Rashad Donovan Micah Silas Theo Ty Gabe Aiden Roman Ivan Milos Pape Cheick Drew Kendall Reggie Omari".split(" ");
var LN="Carter Brooks Hayes Coleman Ward Simmons Bryant Foster Reed Griffin Dawson Holloway Banks Whitfield Barnes Mercer Sutton Vance Okafor Diallo Traore Petrovic Novak Silva Moreau Santos Bell Hughes Rivers Franklin Monroe Tate Boone Wallace Stokes Pierce Lowe Kemp Sallis Rhodes Gaines Booker Ellison Maddox Prince Ndiaye Kone Radic Vukovic Langford Pruitt Hargrove".split(" ");
var SCH="Duke,Kentucky,Kansas,North Carolina,UConn,Arizona,Arkansas,Houston,Alabama,Michigan,Michigan State,Texas,UCLA,Gonzaga,Baylor,Florida,Tennessee,Auburn,Illinois,Purdue,BYU,Louisville,Indiana,USC,Villanova,Real Madrid,Barcelona,Partizan,ASVEL,Ratiopharm Ulm,Australia NBL".split(",");
function made(){for(var k=0;k<40;k++){var n=pick(FN)+" "+pick(LN);if(G.made.indexOf(n)<0){G.made.push(n);return n}}return pick(FN)+" "+pick(LN)+" Jr."}
function skillsFor(pos,o){var b={PG:[-2,-2,1,-24,-5],SG:[0,0,-9,-22,-4],SF:[0,-2,-13,-13,-2],PF:[-1,-8,-17,-4,-2],C:[-1,-22,-19,4,1]}[pos];return b.map(function(d){return Math.round(clamp(o+d+nrm()*4.5,38,99))})}
/* order on the board is what scouts think; how good they are and will be is partly luck */
function board(L,n){return L.slice(0,n).map(function(b,i){
  var o=curve([[0,79.5],[4,78],[10,76],[20,73.5],[35,71],[59,69],[80,67]],i)+nrm()*1.6+(b.age-20)*.45,gs=curve([[0,92],[4,88.5],[10,85.5],[20,82],[35,78.5],[59,75],[80,72]],i)-Math.max(0,b.age-20.5)*.8,pt=gs+nrm()*4;
  o=Math.round(clamp(o,62,86));pt=Math.round(clamp(pt,o+1,99));var w=4+Math.round(rnd()),m=Math.round(gs+(pt-gs)*.4+nrm()*1.4); // scouts see less than half of the surprise
  return{n:b.n,pos:b.pos,sch:b.sch||"",age:b.age,o:o,pt:pt,sk:skillsFor(b.pos,o),lo:clamp(m-w,o,97),hi:clamp(m+w,o+2,99),rk:i+1,star:0}})}
function newClass(){var L=(G.next||[]).map(function(x){return{n:x[0],pos:x[1],sch:"",age:19+rnd()}});G.next=[];L=L.slice(0,10);
  while(L.length<80)L.push({n:made(),pos:pick(POS),sch:pick(SCH),age:(L.length<20?18.8:19.5)+rnd()*(L.length<20?1.8:3.2)});return board(L,80)}

/* ---------- the season ---------- */
E.mine=function(d){return G.sched.filter(function(g){return(g[1]===G.me||g[2]===G.me)&&(d===undefined||g[0]>=d)})};
E.ready=function(){var n=E.count(G.me);if(n>15)return"You have "+n+" players. Get down to 15 before the next game.";if(n<13)return"You have "+n+" players. You need at least 13 to play.";if(G.sheets.length)return"Answer the offer sheets first.";return""};
E.day=function(){
  var d=G.day,did=null;G.avg=0; // fresh every day, so a loaded save plays on the same way
  G.sched.forEach(function(g){if(g[0]!==d)return;var r=play(g[1],g[2]),H=G.T[g[1]],A=G.T[g[2]],w=r.x>r.y;g[3]=r.x;g[4]=r.y;if(r.ot)g[5]=1;
    H.pf+=r.x;H.pa+=r.y;A.pf+=r.y;A.pa+=r.x;H[w?"w":"l"]++;A[w?"l":"w"]++;if(TI[g[1]].conf===TI[g[2]].conf){H[w?"cw":"cl"]++;A[w?"cl":"cw"]++}
    (G.lb=G.lb||[]).push({d:d,h:g[1],a:g[2],x:r.x,y:r.y,ot:r.ot,bh:r.bh,ba:r.ba});H.str=(w?"W":"L")+H.str.slice(0,9);A.str=(w?"L":"W")+A.str.slice(0,9);
    if(g[1]===G.me||g[2]===G.me){G.box[d]={h:g[1],a:g[2],x:r.x,y:r.y,ot:r.ot,bh:r.bh,ba:r.ba};did=G.box[d]}});
  G.day++;if(G.lb)G.lb=G.lb.filter(function(b){return b.d>=G.day-7});
  if(G.day<=DEAD){if(G.day%6===0)cpuTrades(14);if(G.day%9===4)callYou()}
  if(G.day===DEAD+1){G.off=[];news("The trade deadline has passed.")}
  if(G.day%14===0)AB.forEach(function(t){if(t!==G.me)fillMin(t)});
  if(G.day>=DAYS)endSeason();
  return did;
};
E.table=function(conf){return AB.filter(function(t){return !conf||TI[t].conf===conf}).sort(function(a,b){var x=G.T[a],y=G.T[b];return(y.w/(y.w+y.l||1))-(x.w/(x.w+x.l||1))||(y.cw-x.cw)||((y.pf-y.pa)-(x.pf-x.pa))||(a<b?-1:1)})};
function endSeason(){
  G.phase="playoffs";G.off=[];awards();
  var po=G.po={seed:{E:E.table("E"),W:E.table("W")},pi:[],r:0,s:[],champ:null};AB.forEach(function(t){G.T[t].res=0});
  ["E","W"].forEach(function(c){var s=po.seed[c];po.pi.push({c:c,k:"7v8",h:s[6],a:s[7]},{c:c,k:"9v10",h:s[8],a:s[9]})});
  news("The regular season is over. "+TI[E.table()[0]].name+" finish first at "+rec(E.table()[0])+".");
}
function rec(t){return G.T[t].w+"\u2013"+G.T[t].l}E.rec=rec;
E.poStep=function(){
  var po=G.po,out=[];
  if(po.r===0){
    var open=po.pi.filter(function(g){return !g.win});
    open.forEach(function(g){var r=play(g.h,g.a,true);g.x=r.x;g.y=r.y;g.win=r.x>r.y?g.h:g.a;g.lose=r.x>r.y?g.a:g.h;if(g.h===G.me||g.a===G.me)g.box=r;out.push(g)});
    if(po.pi.length===4){["E","W"].forEach(function(c){var x=po.pi.filter(function(g){return g.c===c});po.pi.push({c:c,k:"last",h:x[0].lose,a:x[1].win})})}
    else{
      po.lose78=po.pi.filter(function(g){return g.k==="7v8"}).map(function(g){return g.lose});
      ["E","W"].forEach(function(c){var s=po.seed[c],x=po.pi.filter(function(g){return g.c===c}),f=s.slice(0,6).concat([x[0].win,x[2].win]);
        po["f"+c]=f;f.forEach(function(t){G.T[t].res=1});[[0,7],[3,4],[2,5],[1,6]].forEach(function(q){po.s.push({r:1,c:c,a:f[q[0]],b:f[q[1]],w:0,l:0,g:[]})})});
      po.r=1;
    }
    return out;
  }
  var cur=po.s.filter(function(s){return s.r===po.r&&s.w<4&&s.l<4});
  cur.forEach(function(s){var n=s.g.length,hm=[1,1,0,0,1,0,1][n],r=hm?play(s.a,s.b,true):play(s.b,s.a,true),pa=hm?r.x:r.y,pb=hm?r.y:r.x;s.g.push([pa,pb,hm]);if(pa>pb)s.w++;else s.l++;if(s.a===G.me||s.b===G.me){s.box=r;out.push(s)}
    if(s.w===4||s.l===4){var W=s.w===4?s.a:s.b,L=s.w===4?s.b:s.a;G.T[W].res=s.r+1;if(s.r>=3||W===G.me||L===G.me)news("The "+TI[W].name+" beat the "+TI[L].name+" "+Math.max(s.w,s.l)+"\u2013"+Math.min(s.w,s.l)+(s.r===4?" to win the title.":s.r===3?" to reach the Finals.":"."),W)}});
  cur=po.s.filter(function(s){return s.r===po.r});
  if(cur.every(function(s){return s.w===4||s.l===4})){
    var win=function(s){return s.w===4?s.a:s.b};
    if(po.r===4){po.champ=win(cur[0]);po.runner=cur[0].w===4?cur[0].b:cur[0].a;finals()}
    else{var nx=[];for(var i=0;i<cur.length;i+=2){var a=win(cur[i]),b=win(cur[i+1]);if(po.r===3){if(G.T[b].w>G.T[a].w){var q=a;a=b;b=q}}else{var S=po["f"+cur[i].c];if(S.indexOf(b)<S.indexOf(a)){q=a;a=b;b=q}}nx.push({r:po.r+1,c:po.r===3?"F":cur[i].c,a:a,b:b,w:0,l:0,g:[]})}po.s=po.s.concat(nx);po.r++}
  }
  return out;
};
function score(s){return s?(s[2]+s[3]*.9+s[4]*1.25+s[5]*1.6+s[6]*1.6-s[7]*.8-(s[9]-s[8])*.55)/Math.max(1,s[0]):0}
E.score=score;
function finals(){
  HC.turn();
  var c=G.po.champ,b=E.roster(c).filter(function(p){return p.ps}).sort(function(a,b){return score(b.ps)-score(a.ps)})[0];
  G.aw.fmvp=b?b.i:0;if(b)b.aw=(b.aw||[]).concat([[G.yr,"Finals MVP"]]);
  G.T[c].titles=(G.T[c].titles||0)+1;var T=G.T[G.me],nm=function(i){return i&&G.P[i]?[G.P[i].n,G.P[i].t]:null};
  G.hist.unshift({y:G.yr,champ:c,runner:G.po.runner,me:G.me,rec:rec(G.me),res:T.res,goal:G.goal&&G.goal.s,met:E.goalMet(),mvp:nm(G.aw.mvp),fmvp:nm(G.aw.fmvp),roy:nm(G.aw.roy),dpoy:nm(G.aw.dpoy),tab:E.table().map(function(t){return[t,G.T[t].w,G.T[t].l]})});
}
function awards(){
  var A=[];for(var i in G.P)if(G.P[i].t&&G.P[i].st)A.push(G.P[i]);
  var full=A.filter(function(p){return p.st[0]>=60}),by=function(L,f){return L.slice().sort(function(a,b){return f(b)-f(a)})};
  var mv=by(full,function(p){return score(p.st)+G.T[p.t].w*.28}),a=G.aw={mvp:mv[0]&&mv[0].i,race:mv.slice(0,5).map(function(p){return p.i})};
  var df=by(full,function(p){return(p.st[5]*1.8+p.st[6]*2+p.st[3]*.25)/p.st[0]+p.sk[4]*.12+G.T[p.t].w*.03});a.dpoy=df[0]&&df[0].i;
  var ro=by(A.filter(function(p){return p.x===0&&p.st[0]>=40}),function(p){return score(p.st)});a.roy=ro[0]&&ro[0].i;
  var six=by(full.filter(function(p){return p.st[1]/p.st[0]<27.5&&E.order(p.t,true).slice(0,5).indexOf(p)<0}),function(p){return score(p.st)});a.six=six[0]&&six[0].i;
  var mi=by(full.filter(function(p){return p.car.length&&p.car[0][3][0]>30&&p.age<29}),function(p){return score(p.st)-score(p.car[0][3])});a.mip=mi[0]&&mi[0].i;
  a.nba=mv.slice(0,15).map(function(p){return p.i});
  [["mvp","MVP"],["dpoy","Defensive Player of the Year"],["roy","Rookie of the Year"],["six","Sixth Man of the Year"],["mip","Most Improved Player"]].forEach(function(x){var p=G.P[a[x[0]]];if(p){p.aw=(p.aw||[]).concat([[G.yr,x[1]]]);news(p.n+" ("+p.t+") is the "+x[1]+".",p.t)}});
  a.nba.forEach(function(i,k){var p=G.P[i];p.aw=(p.aw||[]).concat([[G.yr,"All-NBA "+["first","second","third"][Math.floor(k/5)]+" team"]])});
}

/* ---------- lottery: the 2027 rules. 16 teams, all 16 picks drawn, worst three can't fall past 12 ---------- */
E.balls=function(){
  var po=G.po,ten=po.seed.E.slice(8,10).concat(po.seed.W.slice(8,10)),lose=po.lose78,b={};
  var non=po.seed.E.slice(10).concat(po.seed.W.slice(10)).sort(function(x,y){return G.T[x].w-G.T[y].w||(x<y?-1:1)});
  non.forEach(function(t,i){b[t]=i<3?2:3});ten.forEach(function(t){b[t]=2});lose.forEach(function(t){b[t]=1});
  return{b:b,low:non.slice(0,3)};
};
E.lottery=function(){
  var B=E.balls(),left=Object.keys(B.b),ord=[],low=B.low.slice(),L=G.lot;
  for(var k=1;k<=16;k++){
    var ok=left.filter(function(t){return !(k===1&&L.one===t)&&!(k<=5&&(L.five[t]||0)>=2)}),must=left.filter(function(t){return low.indexOf(t)>=0});
    if(must.length&&must.length>=12-k+1)ok=must;if(!ok.length)ok=left;
    var s=0,r;ok.forEach(function(t){s+=B.b[t]});r=rnd()*s;for(var i=0;i<ok.length;i++){r-=B.b[ok[i]];if(r<=0)break}
    var t=ok[Math.min(i,ok.length-1)];ord.push(t);left.splice(left.indexOf(t),1);
  }
  var f={};ord.slice(0,5).forEach(function(t){f[t]=(L.five[t]||0)+1});G.lot={one:ord[0],five:f};
  var rest=AB.filter(function(t){return ord.indexOf(t)<0}).sort(function(a,b){return G.T[a].w-G.T[b].w||(a<b?-1:1)});
  return{ord:ord.concat(rest),b:B.b,second:AB.slice().sort(function(a,b){return G.T[a].w-G.T[b].w||(a<b?-1:1)})};
};
E.toDraft=function(){
  var y=G.yr+1,L=E.lottery(),o=[];G.phase="draft";
  L.ord.forEach(function(t,i){var k=G.pk.filter(function(q){return q.y===y&&q.r===1&&q.o===t})[0];if(!k||k.void)return;var w=k.t;if(k.p&&i+1<=k.p)w=k.alt;k.t=w;k.p=0;k.n=o.length+1;o.push({n:k.n,r:1,o:t,t:w})});
  L.second.forEach(function(t){var k=G.pk.filter(function(q){return q.y===y&&q.r===2&&q.o===t})[0];k.n=o.length+1;o.push({n:o.length+1,r:2,o:t,t:k.t})});
  G.dr={o:o,at:0,b:L.b,done:[]};
  news("The "+TI[L.ord[0]].name+" win the lottery"+(o[0].t!==L.ord[0]?", and the pick goes to the "+TI[o[0].t].name:"")+".",o[0].t);
};
E.avail=function(){return G.cls.filter(function(c){return !c.tk})};
function rookie(t,c,n){
  dirty();
  var s=n<=30?D.scale[n-1]*grow(1)*1.0:0,p=mk(c.n,t,c.pos,c.age,c.o,c.pt,c.sk,[],-1);
  p.dr=[G.yr+1,n,t];p.rs=true;p.nw=true;
  // rookie deals start next season, so the first entry is this one
  if(n<=30)p.c=[[0,""],[r3(s),""],[r3(s*1.05),""],[r3(s*1.1),"T"],[r3(s*1.1*curve([[1,1.26],[10,1.31],[30,1.8]],n)),"T"]];
  else{var g=grow(1);p.c=[[0,""],[r3(1.36*g),""],[r3(2.19*g),n>45?"N":""],[r3(2.45*g),"T"]]}
  c.tk=n;dirty();return p;
}
E.draftOne=function(c){
  var k=G.dr.o[G.dr.at],A=E.avail();
  if(!c){var t=k.t,R=E.roster(t),cnt={};R.slice(0,9).forEach(function(p){cnt[p.pos]=(cnt[p.pos]||0)+1});
    c=A.slice(0,k.r===1?9:16).map(function(x,i){return[x,-(i*1.25)-(cnt[x.pos]||0)*.45+nrm()*1.15+((x.lo+x.hi)/2-85)*.12]}).sort(function(a,b){return b[1]-a[1]})[0][0]}
  var p=rookie(k.t,c,k.n);G.pk.forEach(function(q){if(q.n===k.n)q.used=1});k.id=p.i;k.nm=c.n;k.pos=c.pos;G.dr.at++;
  if(k.t===G.me||k.n<=5)news("Pick "+k.n+": the "+TI[k.t].name+" take "+c.n+" ("+c.pos+(c.sch?", "+c.sch:"")+").",k.t);
  if(G.dr.at>=G.dr.o.length)G.dr.over=true;
  return p;
};

/* ---------- summer ---------- */
function develop(p){
  var a=p.age,ch;
  if(a<25.5){var gap=p.pt-p.o;ch=gap*(a<21?.3:a<23?.32:.4)+nrm()*1.7}
  else if(a<29)ch=(p.pt-p.o)*.4+nrm()*1.3+.1;else if(a<32)ch=-.35+nrm()*1.2;else if(a<35)ch=-1.2+nrm()*1.4;else ch=-2.1-(a-35)*.35+nrm()*1.7;
  if(a>37&&p.o>=86)ch*=.8;
  if(p.t&&(a<25||a>=31))ch+=HC.eff(p.t,a<25?"young":"vet");
  var o=Math.round(clamp(p.o+ch,58,99)),d=o-p.o;p.ch=d;p.o=o;
  if(a<26)p.pt=Math.round(clamp(p.pt+nrm()*1.6-(a>23?.4:0),o,99));else p.pt=Math.max(o,Math.min(p.pt,o+(a<28?2:0)));
  p.sk=p.sk.map(function(s,i){return Math.round(clamp(s+d*(i===2?.6:.9)+(a>31&&(i===3||i===4)?-.5:0)+nrm()*.8,38,99))});
}
/* the league as a whole should not get better or worse over the years: if a summer lifts everyone, take the lift back out */
function level(){var A=[];for(var i in G.P)if(!G.P[i].gone)A.push(G.P[i]);A.sort(function(a,b){return b.o-a.o});A=A.slice(0,420);
  var s=0;A.forEach(function(p){s+=p.o});s/=A.length;if(!G.lvl){G.lvl=s;return}
  var e=s-G.lvl;if(Math.abs(e)<.05)return;A.forEach(function(p){var d=Math.abs(e),k=Math.floor(d)+(rnd()<d-Math.floor(d)?1:0);if(e>0)k=-k;p.o=clamp(p.o+k,58,99);p.ch=(p.ch||0)+k;p.pt=Math.max(p.pt,p.o)})}
/* July 1: the books move a year, options are answered, contracts run out */
E.toSummer=function(){
  dirty();
  G.pk=G.pk.filter(function(k){return k.y!==G.yr+1});
  for(var i in G.P){var p=G.P[i];if(p.gone)continue;
    if(p.st)p.car.unshift([G.yr,p.t||"",p.o,p.st,p.ps]);if(p.car.length>18)p.car.length=18;p.st=null;p.ps=null;p.inj=Math.max(0,p.inj-60);if(!p.inj)p.iw="";
    if(p.x>=0||p.nw){p.x++}p.nw=false;p.yt=(p.yt||0)+1;p.age=Math.round((p.age+1)*10)/10;develop(p);}
  level();
  G.yr++;dirty();addPicks(G.yr+4);
  AB.forEach(function(t){var T=G.T[t];T.last=[T.w,T.l,T.res||0];T.dead.forEach(function(d){d[1].shift()});T.dead=T.dead.filter(function(d){return d[1].length});T.mle=0;T.room=false;T.ord=t===G.me?T.ord:null});
  for(i in G.P){p=G.P[i];if(p.gone)continue;
    if(E.tw(p)){p.c=[];p.cut=1;expire(p)}
    if(!p.t){p.rt=null;p.ls=0;if(p.age>34&&rnd()<.5||p.age>24&&p.o<70&&rnd()<.5||p.age>39)p.gone=1;p.ak=1;continue}
    p.ls=E.sal(p);p.c.shift();p.nt=0;
    if(p.age>=38&&p.o<82&&rnd()<.45||p.age>42&&rnd()<.6){news(p.n+" retires.",p.t);p.gone=1;p.t=null;p.c=[];continue}
    var c=p.c[0];
    if(c&&c[1]==="P"){var mk0=E.market(p);if(mk0*(p.c.length===1?1.12:1.05)>c[0]&&c[0]<E.maxSal(p)*.97){news(p.n+" turns down his "+E.fm(c[0])+" option with the "+TI[p.t].name+".",p.t);p.c=[]}else{c[1]="";if(p.t===G.me)news(p.n+" takes his "+E.fm(c[0])+" option.",p.t)}}
    if(c&&c[1]==="T"&&p.t!==G.me){if(worthKeep(p,c[0]))c[1]="";else{p.c=[]}}
    if(c&&c[1]==="N"&&p.t!==G.me){if(worthKeep(p,c[0]))c[1]="";else{p.c=[];p.cut=1}}
    if(c&&c[1]==="E")c[1]="";
    if(!p.c.length)expire(p);
  }
  dirty();
  G.phase="resign";G.sheets=[];G.off=[];G.bids=[];G.cls=newClass();G.po0=G.po;
  if(G.last)G.last=null;
};
function worthKeep(p,s){return E.market(p)*(p.age<24?1.35:1.1)>=s}
function expire(p){dirty();var t=p.t;p.rfa=!!(p.rs&&p.x<=4&&!p.cut);p.rs=false;p.rt=p.cut?null:t;p.cut=0;p.t=null;p.c=[];p.ak=1;p.talk=0}
E.option=function(p,yes){var c=p.c[0];if(!c||(c[1]!=="T"&&c[1]!=="N"))return;if(yes)c[1]="";else{if(c[1]==="N")p.cut=1;p.c=[];expire(p)}dirty()};
E.pending=function(){return E.roster(G.me).filter(function(p){return p.c[0]&&(p.c[0][1]==="T"||p.c[0][1]==="N")&&G.phase==="resign"})};
E.renounce=function(p){p.rt=null;p.rfa=false};
/* you make an offer to your own free agent before the market opens */
E.talk=function(p,sal,yrs,opt){
  var c=E.canSign(G.me,p,sal,yrs);if(!c.ok)return{no:c.why};
  if((p.talk||0)>=3)return{no:"He has stopped talking until free agency opens."};
  var s=E.like(p,G.me,sal,yrs,opt);
  if(s>=1){sign(G.me,p,sal,yrs,c.how,c.raise,opt?"P":"");news(p.n+" re-signs with the "+TI[G.me].name+": "+yrs+" year"+(yrs>1?"s":"")+", "+E.fm(total(p))+".",G.me);dirty();return{yes:true}}
  p.talk=(p.talk||0)+1;return{no:(s>.94?"He is close. A little more would do it.":s>.85?"Too low. He wants about "+E.fm(E.ask(p))+" a year.":"He took that as an insult. He wants about "+E.fm(E.ask(p))+" a year.")+(p.talk>=3?" He has stopped talking until free agency opens.":"")};
};
function total(p){return p.c.reduce(function(s,c){return s+c[0]},0)}E.total=total;
E.toFA=function(){
  E.pending().forEach(function(p){E.option(p,worthKeep(p,p.c[0][0]))});
  G.phase="fa";G.fd=1;
  // computer teams settle with their own men first
  shuffle(AB.slice()).forEach(function(t){if(t===G.me)return;var m=E.money(),pw=E.pw(t);
    E.rights(t).forEach(function(p){
      var a=E.ask(p)*(.97+rnd()*.12),line=p.o>=86?1e9:p.o>=81||pw>50?m.ap2:pw>40?m.ap1:m.tax,n=E.count(t);a=clamp(a,E.minHit(p),E.maxSal(p));
      var need=E.roster(t).filter(function(q){return q.o>=p.o}).length;
      if(p.o>=74&&n<15&&E.payroll(t)+a<=line&&rnd()<(p.o>=88?.9:p.o>=85?.8:p.o>=79?.58:.34)*(need<9?1:.4)*(p.age>33&&pw<35?.4:1)){var y=E.wantYears(p);sign(t,p,r3(a),y,"own",.08,"");if(p.o>=81)news(p.n+" stays with the "+TI[t].name+": "+y+" years, "+E.fm(total(p))+".",t)}
      else if(p.o<79||p.o<85&&(E.space(t,p)>8&&rnd()<.6||rnd()<.25))E.renounce(p);
    })});
  dirty();
};
/* your standing offers; they are answered when the day ends */
E.bid=function(p,sal,yrs,opt){var c=E.canSign(G.me,p,sal,yrs);if(!c.ok)return{no:c.why};
  G.bids=G.bids.filter(function(b){return b.i!==p.i});G.bids.push({i:p.i,s:r3(sal),y:yrs,o:opt?1:0,h:c.how});return{yes:true,like:E.like(p,G.me,sal,yrs,opt)}};
E.unbid=function(i){G.bids=G.bids.filter(function(b){return b.i!==i})};
function cpuBid(t,p){
  var R=E.std(t),n=R.length;if(n>=15)return null;
  var m=E.money(),pay=E.payroll(t),pw=E.pw(t),a=E.ask(p),mn=E.minHit(p),same=R.filter(function(q){return q.pos===p.pos&&q.o>=p.o-1}).length,better=R.filter(function(q){return q.o>=p.o}).length;
  if(better>=10||same>=3||(better>=8&&a>mn*1.3))return null;
  if(p.age>32&&pw<33&&a>mn*1.5&&rnd()<.8)return null;
  var own=p.rt===t,sp=E.space(t,own?p:null),x=E.exc(t),top=own?Math.max(sp,(pw>50?m.ap2:pw>40?m.ap1:m.tax)-pay):Math.max(sp,x.amt<=mn?mn:pay+Math.min(x.amt,a)<=(pw>44?m.ap1:m.tax)?x.amt:mn),y=E.wantYears(p);
  if(top<mn)top=mn;var low=pay<m.min,s=Math.min(a*(.96+rnd()*.14)*(low?1.12:1),top,E.maxSal(p));if(s<a*.88)return null;s=Math.max(s,mn);
  if(s<=mn*1.001){s=mn;y=Math.min(y,p.age<27?2:1)}
  if(!own&&s>sp+.002&&s>mn+.002)y=Math.min(y,x.yrs);
  var c=E.canSign(t,p,s,y);if(!c.ok)return null;
  return{t:t,s:r3(s),y:y,c:c,k:E.like(p,t,s,y,0)+(better<5?.05:better<8?.02:-.02)};
}
E.faDay=function(){
  var res=[];if(G.sheets.length)return res;
  E.fas().slice(0,130).forEach(function(p){
    var mine=G.bids.filter(function(b){return b.i===p.i})[0],B=[],n=p.o>=80?30:p.o>=76?14:6;
    if(!mine&&p.o<75&&rnd()<.45)return;
    if(!mine&&p.o<80&&rnd()<.2)return;
    // teams under the salary floor are always in the bidding
    shuffle(AB.slice()).map(function(t){return[t,p.o>=76&&E.payroll(t)<E.money().min?1:0]}).sort(function(a,b){return b[1]-a[1]}).slice(0,n).forEach(function(x){var t=x[0];if(t===G.me)return;if(B.length>=6)return;var b=cpuBid(t,p);if(b)B.push(b)});
    if(mine){var c=E.canSign(G.me,p,mine.s,mine.y);if(c.ok)B.push({t:G.me,s:mine.s,y:mine.y,c:c,o:mine.o,k:E.like(p,G.me,mine.s,mine.y,mine.o)});else res.push({i:p.i,k:"void",why:c.why})}
    B.sort(function(a,b){return b.k-a.k});var w=B[0];
    if(!w||w.k<.985){if(mine)res.push({i:p.i,k:"wait",s:mine.s});return}
    if(p.rfa&&p.rt&&p.rt!==w.t){
      if(p.rt===G.me){G.sheets.push({i:p.i,t:w.t,s:w.s,y:w.y,o:w.o});return}
      if(E.market(p)*1.2>=w.s&&rnd()<.72&&E.count(p.rt)<21){var o=p.rt;sign(o,p,w.s,w.y,"own",.05,"");if(w.t===G.me)res.push({i:p.i,k:"match",t:o});news("The "+TI[o].name+" match the "+TI[w.t].name+"'s offer to "+p.n+".",o);return}
    }
    sign(w.t,p,w.s,w.y,w.c.how,w.c.raise,w.o?"P":"");
    if(w.t===G.me){res.push({i:p.i,k:"yes"});news(p.n+" signs with the "+TI[G.me].name+": "+w.y+" year"+(w.y>1?"s":"")+", "+E.fm(total(p))+".",G.me)}
    else{if(mine)res.push({i:p.i,k:"lost",t:w.t,s:w.s,y:w.y});if(p.o>=79)news(p.n+" signs with the "+TI[w.t].name+": "+w.y+" year"+(w.y>1?"s":"")+", "+E.fm(total(p))+".",w.t)}
  });
  if(G.fd>=FADAYS-1)lastCall();
  var keep=G.bids.filter(function(b){return !G.P[b.i].t&&res.some(function(r){return r.i===b.i&&r.k==="wait"})});G.bids=keep;
  E.fas().forEach(function(p){p.ak=Math.max(.35,(p.ak||1)*(p.o>=84?.965:.92))});
  if(!G.sheets.length)nextFD();dirty();G.res=res;return res;
};
/* nobody good stays home: late on, a man still without a deal goes back to his old team or takes the best room there is */
function lastCall(){E.fas().forEach(function(p){
  if(p.o<79||p.rt===G.me||G.sheets.some(function(s){return s.i===p.i})||G.bids.some(function(b){return b.i===p.i}))return;
  var a=E.ask(p),t=p.rt,c;
  if(t&&E.count(t)<16){c=E.canSign(t,p,a,2);if(c.ok){sign(t,p,a,2,c.how,c.raise,"P");news(p.n+" goes back to the "+TI[t].name+": 2 years, "+E.fm(total(p))+".",t);return}}
  var best=null;AB.forEach(function(q){if(q===G.me||E.count(q)>=16)return;var x=E.exc(q),s=Math.min(a,Math.max(E.space(q),x.amt,E.minHit(p)));if(!best||s*(1+E.pw(q)/200)>best.v)best={t:q,s:r3(s),v:s*(1+E.pw(q)/200)}});
  if(!best)return;c=E.canSign(best.t,p,best.s,1);if(c.ok){sign(best.t,p,best.s,1,c.how,c.raise,"");news(p.n+" signs with the "+TI[best.t].name+": one year, "+E.fm(best.s)+".",best.t)}
})}
function nextFD(){G.fd++;if(G.fd===4)cpuTrades(20);if(G.fd===3||G.fd===6)callYou()}
E.sheet=function(i,match){var s=G.sheets.filter(function(x){return x.i===i})[0],p=G.P[i];if(!s)return"";
  if(match){if(E.count(G.me)>=21)return"The roster is full.";sign(G.me,p,s.s,s.y,"own",.05,s.o?"P":"");news("You match the "+TI[s.t].name+"'s offer to "+p.n+".",G.me)}
  else{p.rt=null;p.rfa=false;var c=E.canSign(s.t,p,s.s,s.y);if(c.ok){sign(s.t,p,s.s,s.y,c.how,.05,"");news(p.n+" leaves for the "+TI[s.t].name+": "+s.y+" years, "+E.fm(total(p))+".",s.t)}}
  G.sheets=G.sheets.filter(function(x){return x.i!==i});if(!G.sheets.length&&G.phase==="fa")nextFD();dirty();return""};
/* two-way deals: three a team, for men in their first four seasons */
E.canTW=function(p){return !p.t&&p.x<4&&p.o<78};
E.signTW=function(t,p){if(!E.canTW(p))return"Two-way deals are for players in their first four seasons.";if(E.roster(t).filter(E.tw).length>=3)return"You already have three two-way players.";p.t=t;p.rt=null;p.c=[[0,"W"]];p.nt=0;p.yt=0;p.rs=false;p.rfa=false;dirty();return""};
E.promote=function(p){if(E.count(p.t)>=E.limit(p.t))return"The roster is full.";p.c=[[E.minHit(p),""]];dirty();return""};
function fillMin(t){
  if(t===G.me&&G.day>0)return;var R=E.std(t);
  while(R.length>15){var p=R.sort(function(a,b){return(a.o+(a.pt-a.o)*.3+E.sal(a)*.25)-(b.o+(b.pt-b.o)*.3+E.sal(b)*.25)})[0];E.waive(p,true);R=E.std(t)}
  if(t===G.me)return;
  var F=E.fas(),k=0;while(R.length<14&&k<F.length){var q=F[k++],c=E.canSign(t,q,E.minHit(q),1);if(E.ask(q)>E.minHit(q)*2.4&&G.phase!=="season")continue;if(R.filter(function(x){return x.pos===q.pos}).length>=4)continue;if(c.ok){sign(t,q,E.minHit(q),q.age<25&&q.pt>q.o+3?2:1,c.how,.05,"");R=E.std(t)}}
}
E.waive=function(p,quiet){
  var t=p.t,d=p.c.map(function(c){return c[1]==="T"||c[1]==="N"?0:c[0]});for(var i=d.length-1;i>=0&&!d[i];i--)d.pop();
  if(d.length&&d[0]>0||d.length>1)G.T[t].dead.push([p.n,d]);p.t=null;p.rt=null;p.c=[];p.ak=.6;p.rfa=false;p.rs=false;G.T[t].ord=G.T[t].ord&&G.T[t].ord.filter(function(x){return x!==p.i});dirty();
  if(!quiet)news("The "+TI[t].name+" waive "+p.n+".",t)};
E.toSeason=function(){
  G.phase="season";G.day=0;G.bids=[];G.sheets=[];G.off=[];G.box={};G.po=null;G.dr=null;
  AB.forEach(function(t){var T=G.T[t];T.w=T.l=T.cw=T.cl=T.pf=T.pa=0;T.str="";T.res=0;E.rights(t).forEach(function(p){if(t!==G.me)E.renounce(p)});fillMin(t)});
  E.rights(G.me).forEach(function(p){E.renounce(p)});
  shuffle(AB.slice()).forEach(function(t){if(t===G.me)return;var n=0;E.fas().some(function(p){if(E.canTW(p)&&p.age<26.5&&!E.signTW(t,p))n++;return n>=2})});
  for(var i in G.P){var p=G.P[i];if(!p.t)p.ak=Math.min(p.ak||1,.5)}
  G.sched=schedule();dirty();G.goal=goal();news("The "+E.yl(G.yr)+" season is here. The owner wants you to: "+G.goal.s.toLowerCase()+".",G.me);
  // forget men who never made it, so the save stays small
  for(i in G.P)if(G.P[i].gone&&!(G.P[i].aw&&G.P[i].aw.length))delete G.P[i];
};
E.yl=function(y){return y+"\u2013"+String(y+1).slice(2)};

/* ---------- trades ---------- */
function talent(o){return Math.pow(Math.max(0,o-70)/10,2.75)}
E.pv=function(p,t){ // what he is worth to team t, in units where a middling first-round pick is about 1
  var a=p.age,yrs=Math.max(1,p.c.length),win=E.pw(t),v=0,s=0,cap=E.money().cap,o,k,w;
  for(k=0;k<Math.min(4,yrs);k++){
    o=a+k<26?p.o+(p.pt-p.o)*Math.min(.95,(k+(win<38?1.2:.6))*.3):a+k>31?p.o-(a+k-31)*.9:p.o;w=[1.6,.85,.62,.48][k]*(win<34?[.6,1,1.15,1.2][k]:win>48?[1.35,1,.85,.75][k]:1);
    v+=talent(o)*w*.62;s+=(curve(MK,o)-(p.c[k]?p.c[k][0]/(cap*Math.pow(D.cap.grow,k)):0))*w;
  }
  if(p.rs&&p.c.length<=2)v+=talent(p.pt)*.25;
  return v+s*(s<0?9:7.5);
};
E.pkv=function(k,t){if(k.void||k.used)return 0;if(k.n)return k.n>30?.2:curve([[1,3.8],[3,2.9],[8,2],[16,1.35],[30,.7]],k.n);var d=k.y-G.yr-(G.phase==="season"||G.phase==="playoffs"||G.phase==="draft"?1:0),w=E.pw(k.o)+(41-E.pw(k.o))*clamp(d*.28,0,.85);
  if(k.r===2)return .16*Math.pow(.93,d);var v=clamp(1.15+(41-w)*.065,.55,2.9)*(k.p?.72:1);return v*Math.pow(.94,Math.max(0,d))*(E.pw(t)<36?1.12:E.pw(t)>52?.88:1)};
E.legal=function(a,b,pa,pb,ka,kb){ // a gives pa and ka, b gives pb and kb
  if(G.phase==="season"&&G.day>DEAD||G.phase==="playoffs")return"The trade deadline has passed.";
  if(!pa.length&&!pb.length&&!ka.length&&!kb.length)return"Pick something to trade.";
  if(!(pa.length+ka.length)||!(pb.length+kb.length))return"Both teams have to give something.";
  var S=function(l){return l.reduce(function(s,p){return s+E.sal(p)},0)},m=E.money(),bad="";
  pa.concat(pb).forEach(function(p){if(!bad&&E.tw(p))bad=p.n+" is on a two-way contract and can't be traded.";if(!bad&&p.nt&&(G.phase!=="season"||G.day<p.nt))bad=p.n+" signed too recently to be traded"+(G.phase==="season"?" for another "+(p.nt-G.day)+" days":" before the season is under way")+"."});if(bad)return bad;
  [[a,pa,pb],[b,pb,pa]].forEach(function(x){if(bad)return;var t=x[0],out=S(x[1]),inn=S(x[2]),after=E.payroll(t)-out+inn,n=E.count(t)-x[1].length+x[2].length,nm="The "+TI[t].name;
    if(n>E.limit(t)){bad=nm+" would have "+n+" players. The limit is "+E.limit(t)+".";return}
    if(inn<=out+.001||after<=m.cap)return;
    if(after>m.ap2){if(x[1].length>1&&inn>Math.max.apply(null,x[1].map(function(p){return E.sal(p)}))){bad=nm+" are over the second apron, so they can't add up several salaries to match one trade.";return}bad=nm+" would be over the second apron, so they can't take back more than they send: "+E.fm(out)+" out, "+E.fm(inn)+" in.";return}
    if(after>m.ap1){bad=nm+" would be over the first apron, so they can't take back more than they send: "+E.fm(out)+" out, "+E.fm(inn)+" in.";return}
    var g=grow(0),mx=Math.max(Math.min(2*out+.25,out+7.5*g),1.25*out+.25);
    if(inn>mx+.001)bad=nm+" are over the cap. For "+E.fm(out)+" going out they can take back "+E.fm(mx)+" at most, and this is "+E.fm(inn)+".";
  });if(bad)return bad;
  [[a,ka,kb],[b,kb,ka]].forEach(function(x){if(bad||!x[1].some(function(k){return k.r===1}))return;var has={};G.pk.forEach(function(k){if(k.r===1&&!k.void&&(k.t===x[0]&&x[1].indexOf(k)<0||x[2].indexOf(k)>=0))has[k.y]=1});
    var ys=G.pk.filter(function(k){return k.o===x[0]&&k.r===1}).map(function(k){return k.y}).sort();for(var i=1;i<ys.length;i++)if(!has[ys[i]]&&!has[ys[i-1]]&&x[1].some(function(k){return k.r===1&&(k.y===ys[i]||k.y===ys[i-1])})){bad="A team can't be left without a first-round pick two years in a row ("+ys[i-1]+" and "+ys[i]+").";return}});
  return bad;
};
E.gain=function(t,give,get,kg,kt){ // from team t's side
  var v=0,best=0,bg=0;get.forEach(function(p){var x=E.pv(p,t);v+=x;best=Math.max(best,x)});give.forEach(function(p){var x=E.pv(p,t);v-=x;bg=Math.max(bg,x)});
  kt.forEach(function(k){v+=E.pkv(k,t)});kg.forEach(function(k){v-=E.pkv(k,t)});
  if(bg>best*1.15&&bg>2)v-=(bg-best)*.22; // one star is worth more than the same value in pieces
  var over=E.count(t)-give.length+get.length-15;if(over>0)v-=over*.12;return v;
};
/* what a team wants on top of an even deal: something for the trouble, and a lot more for one of its two best men, most of all when it is winning */
function wish(b,pb){var top=E.roster(b).slice(0,2),k=E.pw(b)>44?.5:.25;return .04+pb.reduce(function(s,p){return s+Math.max(0,E.pv(p,b))*(top.indexOf(p)>=0?k:.12)},0)}
E.answer=function(b,pa,pb,ka,kb){var g=E.gain(b,pb,pa,kb,ka),need=wish(b,pb);return{ok:g>=need,g:g-need}};
E.swap=function(a,b,pa,pb,ka,kb){pa.forEach(function(p){p.t=b;p.yt=0});pb.forEach(function(p){p.t=a;p.yt=0});ka.forEach(function(k){k.t=b});kb.forEach(function(k){k.t=a});
  if(G.phase==="draft")ka.concat(kb).forEach(function(k){if(k.n)G.dr.o[k.n-1].t=k.t}); // picks of this draft change hands on the spot
  [a,b].forEach(function(t){var T=G.T[t];if(t!==G.me)T.ord=null;else if(T.ord)T.ord=T.ord.filter(function(i){return G.P[i]&&G.P[i].t===t})});dirty();
  var L=function(p,k){return p.map(function(x){return x.n}).concat(k.map(E.pkn)).join(", ")};news("Trade: the "+TI[a].name+" send "+L(pa,ka)+" to the "+TI[b].name+" for "+L(pb,kb)+".",a===G.me||b===G.me?G.me:a)};
E.pkn=function(k){return k.n?"No. "+k.n+" pick":k.y+" "+(k.r===1?"first":"second")+(k.o!==k.t?" ("+k.o+")":"")+(k.p?", top-"+k.p+" protected":"")};
E.picks=function(t){return G.pk.filter(function(k){return k.t===t&&!k.void&&!k.used}).sort(function(a,b){return a.y-b.y||a.r-b.r})};
function sets(P,K,f){ // one or two players and up to two picks
  var i,j,o=[],pp=[[]];P.forEach(function(p,i){pp.push([p]);for(j=i+1;j<P.length;j++)pp.push([p,P[j]])});
  var kk=[[]];K.forEach(function(k,i){kk.push([k]);for(j=i+1;j<K.length;j++)kk.push([k,K[j]])});
  pp.forEach(function(p){kk.forEach(function(k){if(p.length+k.length)f(p,k)})})}
/* the cheapest thing from your side that they would say yes to, on top of what is already in the deal */
E.price=function(b,pa,pb,ka,kb){
  var best=null,P=E.roster(G.me).filter(function(p){return pa.indexOf(p)<0&&free(p)}),K=E.picks(G.me).filter(function(k){return ka.indexOf(k)<0}).slice(0,8);
  var base=E.gain(b,pb,pa,kb,ka),need=wish(b,pb),pv={},kv={};P.forEach(function(p){pv[p.i]=E.pv(p,b)});K.forEach(function(k,i){k._=i;kv[i]=E.pkv(k,b)});
  sets(P,K,function(p,k){var g=base,i;for(i=0;i<p.length;i++)g+=pv[p[i].i];for(i=0;i<k.length;i++)g+=kv[k[i]._];if(g<need||g>need+6)return;var cost=g+p.length*.05;if(best&&cost>=best.c)return;
    var A=pa.concat(p),Q=ka.concat(k);if(E.legal(G.me,b,A,pb,Q,kb)||!E.answer(b,A,pb,Q,kb).ok)return;best={c:cost,p:p,k:k}});
  K.forEach(function(k){delete k._});return best;
};
function free(p){return !E.tw(p)&&(!p.nt||G.phase==="season"&&G.day>=p.nt)}
function deal(a,b){ // two computer teams, one or two men each
  var A=E.roster(a).filter(free).slice(0,11),B=E.roster(b).filter(free).slice(0,11);if(!A.length||!B.length)return false;
  var x=[pick(A)],y=[pick(B)],kx=[],ky=[];if(rnd()<.3){var z=pick(A);if(z!==x[0])x.push(z)}if(x[0].o>=88||y[0].o>=88)if(rnd()<.85)return false;
  var ga=E.gain(a,x,y,[],[]),gb=E.gain(b,y,x,[],[]);if(ga<-1.6||gb<-1.6)return false;
  if(ga<.05){var k=E.picks(b).filter(function(q){return q.r===(ga<-.3?1:2)&&!q.p});if(k.length)ky.push(pick(k))}else if(gb<.05){k=E.picks(a).filter(function(q){return q.r===(gb<-.3?1:2)&&!q.p});if(k.length)kx.push(pick(k))}
  if(E.gain(a,x,y,kx,ky)<.02||E.gain(b,y,x,ky,kx)<.02||E.legal(a,b,x,y,kx,ky))return false;E.swap(a,b,x,y,kx,ky);return true}
function cpuTrades(n){for(var i=0,d=0;i<n&&d<2;i++){var a=pick(AB),b=pick(AB);if(a===b||a===G.me||b===G.me)continue;if(deal(a,b))d++}}
/* another team calls about one of your men */
function callYou(){
  if(G.off.length>=3)G.off.pop();
  var mine=E.roster(G.me).filter(free);if(!mine.length)return;
  for(var q=0;q<9;q++){var b=pick(AB),p=pick(mine);if(b===G.me||p.o<76||G.off.some(function(o){return o.b===b}))continue;
    var P=E.roster(b).filter(free),K=E.picks(b).slice(0,8),best=null,w=E.pv(p,b),mv=E.pv(p,G.me),pv={},mm={},lim=.75+rnd()*.2;if(w<.25)continue;
    P.forEach(function(x){pv[x.i]=E.pv(x,b);mm[x.i]=E.pv(x,G.me)});
    sets(P,K,function(x,k){var give=0,get=0;x.forEach(function(z){give+=pv[z.i];get+=mm[z.i]});k.forEach(function(z){give+=E.pkv(z,b);get+=E.pkv(z,G.me)});if(give>w*lim-.04||get<mv*.8)return;if(best&&get<=best.g)return;
      if(E.legal(G.me,b,[p],x,[],k)||!E.answer(b,[p],x,[],k).ok)return;best={g:get,p:x,k:k}});
    if(best){G.off.unshift({b:b,a:[p.i],p:best.p.map(function(x){return x.i}),k:best.k.map(function(k){return[k.y,k.r,k.o]}),d:G.day});return}}
}
E.callYou=callYou;
E.offer=function(o){var pa=o.a.map(function(i){return G.P[i]}),pb=o.p.map(function(i){return G.P[i]}),kb=o.k.map(function(x){return G.pk.filter(function(k){return k.y===x[0]&&k.r===x[1]&&k.o===x[2]})[0]});
  if(pa.some(function(p){return !p||p.t!==G.me})||pb.some(function(p){return !p||p.t!==o.b})||kb.some(function(k){return !k||k.t!==o.b}))return null;return{pa:pa,pb:pb,kb:kb}};
E.takeOffer=function(o){var x=E.offer(o);if(!x)return"That offer is off the table: someone in it has moved.";var w=E.legal(G.me,o.b,x.pa,x.pb,[],x.kb);if(w)return w;E.swap(G.me,o.b,x.pa,x.pb,[],x.kb);G.off=G.off.filter(function(y){return y!==o});return""};

/* play on without you: used by the tests and by "skip to the summer" */
E.finish=function(){var n=0;while(G.phase==="season"&&n++<400)E.day();n=0;while(G.phase==="playoffs"&&!G.po.champ&&n++<60)E.poStep()};
E.fillMine=function(){var R=E.std(G.me);while(R.length>15){E.waive(R.sort(function(a,b){return(a.o+(a.pt-a.o)*.3)-(b.o+(b.pt-b.o)*.3)})[0]);R=E.std(G.me)}
  var F=E.fas(),k=0,got=[];while(R.length<14&&k<F.length){var q=F[k++],s=E.minHit(q);if(E.ask(q)>s*2.4)continue;var c=E.canSign(G.me,q,s,1);if(c.ok){sign(G.me,q,s,1,c.how,.05,"");got.push(q);news(q.n+" signs a one-year minimum deal.",G.me);R=E.std(G.me)}}return got};
root.NBAE=E;if(typeof module!=="undefined")module.exports=E;
})(typeof window!=="undefined"?window:globalThis);
