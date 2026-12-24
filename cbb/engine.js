/* The college basketball GM game, without the page: teams, games, recruiting, the portal and money.
   Runs in the browser (window.E) and in node (tests/test_cbb.js). Everything about one save lives in G. */
(function(root){
"use strict";
var D=null,G=null;
var SK=["Inside","Three","Passing","Rebounding","Defense"];
var ST=["gp","min","pts","reb","ast","stl","blk","to","fgm","fga","tpm","tpa","ftm","fta"];
var YR=["","Freshman","Sophomore","Junior","Senior","Fifth year"];
var TMPL=[33,32,30,28,26,19,15,10,7];
var CAP=15,LASTWK=18,HOURS=12,ROUNDS=5,GAMES=32;
/* ---------- head coaches: ../coaches.js has the archetypes and the skill tree, this is where they touch the game ---------- */
var CL=root.Coaches||(typeof require!=="undefined"?require("../coaches.js"):null),nil=function(){return 0};
var HC=CL?CL.make({sport:"cbb",byIndex:true,bad:.3,S:function(){return G},teams:function(){return ALLT(G.t.length)},me:function(){return G.me},year:function(){return G.y},
  on:function(){return G.ph==="season"||G.ph==="conf"||G.ph==="ncaa"},off:function(){return G.ph==="stay"||G.ph==="portal"||G.ph==="ready"},
  wins:function(t){return Math.min(1,G.t[t].w/GAMES)},rounds:function(t){return .7*finishOf(t)},champ:function(t){return !!G.br&&G.br.champ===t},
  label:function(t){return D.teams[t].n},rivals:function(){var c=G.t[G.me].c;return ALLT(G.t.length).filter(function(t){return G.t[t].c===c})},rivalsTitle:function(){return "Every coach in the "+D.confs[G.t[G.me].c][0]},
  dirty:function(){dirty()}}):{eff:nil,own:nil,pts:nil,turn:nil,badge:nil,panel:nil};
var ALL_=[];function ALLT(n){while(ALL_.length<n)ALL_.push(ALL_.length);return ALL_}
/* coaching hours a week: more with a coach who puts in long weeks */
function hrs(){return HOURS+Math.round(HC.own(G.me,"hours"))}
var TYPES={money:"Wants to be paid",play:"Wants minutes",win:"Wants to win",home:"Wants to stay close to home",dev:"Wants a path to the NBA"};
// Rough middle of each state, for distance from home
var LL={AL:[32.8,-86.8],AK:[64,-152],AZ:[34.2,-111.7],AR:[34.8,-92.4],CA:[36.5,-119.5],CO:[39,-105.5],CT:[41.6,-72.7],DE:[39,-75.5],DC:[38.9,-77],FL:[28.6,-82.4],GA:[32.6,-83.4],HI:[20.3,-156.4],ID:[44.4,-114.6],IL:[40,-89.2],IN:[39.9,-86.3],IA:[42,-93.5],KS:[38.5,-98.4],KY:[37.5,-85.3],LA:[31,-92],ME:[45.4,-69.2],MD:[39,-76.8],MA:[42.3,-71.8],MI:[44.3,-85.4],MN:[46.3,-94.3],MS:[32.7,-89.7],MO:[38.4,-92.5],MT:[47,-109.6],NE:[41.5,-99.8],NV:[39.3,-116.6],NH:[43.7,-71.6],NJ:[40.2,-74.7],NM:[34.4,-106.1],NY:[42.5,-75],NC:[35.6,-79.4],ND:[47.4,-100.5],OH:[40.3,-82.8],OK:[35.6,-97.5],OR:[43.9,-120.6],PA:[40.9,-77.8],RI:[41.7,-71.6],SC:[33.9,-80.9],SD:[44.4,-100.2],TN:[35.9,-86.4],TX:[31.5,-99.3],UT:[39.3,-111.7],VT:[44.1,-72.7],VA:[37.5,-78.9],WA:[47.4,-120.5],WV:[38.6,-80.6],WI:[44.6,-90],WY:[43,-107.6]};
var RECST=[["CA",9],["TX",9],["FL",8],["GA",8],["NC",6],["NY",5],["IL",5],["OH",4],["VA",4],["NJ",4],["PA",4],["MD",4],["IN",4],["TN",3],["MI",3],["AZ",3],["MO",3],["AL",3],["LA",3],["SC",3],["WA",2],["MN",2],["WI",2],["MA",2],["CT",2],["KY",2],["AR",2],["OK",2],["MS",2],["NV",2],["UT",2],["CO",1],["KS",1],["IA",1],["NE",1],["OR",1],["DC",2],["DE",1]];
var FN="Aaron Adrian Aiden Alex Amari Andre Anthony Antoine Ashton Austin Bennett Blake Brandon Braylon Brayden Bryce Caleb Cameron Carter Cedric Chase Chris Christian Cole Cooper Corey Damon Dante Darius Darnell David Deandre Declan Derrick Desmond Devin Dominic Donovan Drew Dylan Eli Elijah Emmanuel Eric Ethan Evan Ezekiel Felix Garrett Gavin Grant Hassan Henry Hudson Hunter Ian Isaac Isaiah Ivan Jace Jackson Jaden Jalen Jamal James Jaquan Jared Jasper Javon Jaylen Jeremiah Jermaine Jonah Jordan Joseph Josiah Julian Justin Kaleb Kameron Keenan Keith Kendall Kendrick Kevin Khalil Kobe Kyle Kyree Lamar Landon Langston Leo Levi Liam Logan Lucas Luke Malachi Malcolm Malik Marcus Marquis Mason Mateo Maurice Max Micah Miles Myles Nasir Nate Nicholas Noah Nolan Omar Oscar Owen Parker Patrick Paul Peyton Quincy Rashad Reggie Rodney Roman Ryan Samuel Sean Sebastian Silas Simon Solomon Spencer Stephon Terrance Theo Tobias Travis Trey Tristan Tyler Tyrese Victor Vincent Wesley Will Xavier Zachary Zaire Zion".split(" ");
var LN="Abbott Adeyemi Alexander Allen Anderson Atkins Bailey Baker Banks Barnes Bell Bennett Bishop Booker Bowman Boyd Bradley Brooks Brown Bryant Burke Butler Byrd Caldwell Campbell Carr Carter Chambers Clark Coleman Collins Cook Cooper Crawford Cross Cummings Daniels Davis Dawson Diallo Dixon Dorsey Douglas Dunn Edwards Ellis Evans Farmer Fields Fleming Ford Foster Fox Francis Franklin Freeman Fuller Gaines Garner Gibbs Gibson Gordon Graham Grant Graves Gray Green Greer Griffin Hale Hall Hamilton Harper Harris Harrison Hart Hawkins Hayes Henderson Henry Hicks Hill Holland Holmes Howard Hudson Hughes Hunt Ingram Jackson Jacobs James Jefferson Jenkins Johnson Jones Jordan Kane Keller Kelly King Knight Lane Lawson Lewis Little Long Love Lowe Marshall Martin Mason Matthews Mbaye McCoy McDaniel McKinney Miles Miller Mills Mitchell Moore Morgan Morris Moss Murphy Myers Nash Neal Nelson Newton Nichols Obi Okafor Okoro Oliver Osborne Owens Parker Patterson Payne Perkins Perry Pierce Porter Powell Price Quinn Ramsey Reed Reese Reynolds Rice Richardson Rivers Roberts Robinson Rogers Rose Ross Russell Sanders Scott Shaw Shepherd Simmons Simpson Singleton Smith Spencer Stanley Steele Stevens Stewart Stokes Sutton Taylor Terry Thomas Thompson Townsend Traore Tucker Turner Vaughn Wade Walker Wallace Walsh Ward Warren Washington Watkins Watson Watts Weaver Webb Wells West Wheeler White Wiley Wilkerson Williams Willis Wilson Winters Wood Woods Wright Young".split(" ");

// ---- dice (saved with the game, so a reload can't reroll) ----
function rnd(){var t=G.rs=(G.rs+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,1|t);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
function nrm(m,s){var u=rnd()||1e-9;return m+s*Math.sqrt(-2*Math.log(u))*Math.cos(6.283185307*rnd())}
function ri(a,b){return a+Math.floor(rnd()*(b-a+1))}
function cl(x,a,b){return x<a?a:x>b?b:x}
function pick(a){return a[Math.floor(rnd()*a.length)]}
function wpick(w){var s=0,i;for(i=0;i<w.length;i++)s+=w[i];s*=rnd();for(i=0;i<w.length;i++){s-=w[i];if(s<0)return i}return w.length-1}
function sum(a){var s=0;for(var i=0;i<a.length;i++)s+=a[i];return s}
function shuf(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}

// ---- players ----
function val(r){return (r-70)/2.25}                      // points per 100 possessions above an average player
function big(p){return p.p==="C"||p.p==="F"&&p.h>=79}
function guard(p){return p.p==="G"||p.p==="F"&&p.h<=77}
function market(r){return r<58?0:Math.round(cl(50*Math.exp((r-62)/5.7),10,6500)/5)*5}   // $K a year
function er(p){return !p.y&&p.sr?p.sr:p.r}              // what everyone thinks a recruit is, so his price gives nothing away
function worth(p){return market(!p.y&&p.sr?p.sr+1.5:p.r+Math.max(0,(p.pt||p.r)-p.r)*.25)}
function level(t){return cl(50+1.5*G.t[t].pr,1,99)}
function fit(r){return cl(50+1.5*cl((val(r)-1)*4.2,-28,31),6,96)}
function near(a,b){a=LL[a];b=LL[b];if(!a||!b)return .15;var y=(a[0]-b[0])*69,x=(a[1]-b[1])*54;return cl(1-Math.sqrt(x*x+y*y)/1100,0,1)}
function newId(){return G.nid++}
function name(){return pick(FN)+" "+pick(LN)}
function skillsFor(pos,h,r){
  var b=pos==="G"?[-3,4,6,-8,0]:pos==="C"?[6,-14,-8,9,4]:[2,-2,-4,3,1];
  return b.map(function(x){return Math.round(cl(r+x*1.6+nrm(0,6),25,99))});
}
function mk(pos,r,y,st){
  var h=pos==="G"?Math.round(nrm(75,1.7)):pos==="C"?Math.round(nrm(83,1.3)):Math.round(nrm(79.5,1.3));
  var p={id:newId(),n:name(),p:pos,h:h,w:Math.round(h*2.62+nrm(0,8)),j:String(ri(0,55)),y:y,s:st,r:r,k:skillsFor(pos,h,r),pay:0,st:null,ty:"play"};
  p.ty=type();p.pt=pot(p);return p;
}
function type(){return ["money","play","win","home","dev"][wpick([28,26,20,14,12])]}
function pot(p){var room=[0,9,6,4,2,0][p.y]||0;return Math.round(10*cl(p.r+Math.max(0,nrm(room,room*.65+.5)),p.r,98))/10}

// ---- teams ----
function auto(ros){
  var a=ros.filter(function(p){return !p.inj}).sort(function(x,y){return y.r-x.r});
  var five=a.slice(0,5),rest=a.slice(5);
  function need(f,n){while(five.filter(f).length<n){var i=rest.findIndex(f);if(i<0)return;
    for(var j=five.length-1;j>=0;j--)if(!f(five[j])){var o=five.splice(j,1)[0];five.push(rest.splice(i,1)[0]);rest.push(o);break}
    if(j<0)return}}
  need(big,1);need(guard,2);
  five.sort(function(x,y){return y.r-x.r});rest.sort(function(x,y){return y.r-x.r});
  var l=five.concat(rest),m={},i;
  for(i=0;i<l.length&&i<9;i++)m[l[i].id]=TMPL[i];
  var s=0;for(i in m)s+=m[i];
  if(s<200&&l.length){var k=Math.min(l.length,9);for(i=0;s<200;i=(i+1)%k){if(m[l[i].id]<40)m[l[i].id]++,s++;else if(k*40<=s)break}}
  return m;
}
// Five spots, set by position and height, since the source lists only guards, forwards and centers. A full roster has three of each.
var SPOTS=["PG","SG","SF","PF","C"],SPOTN={PG:"Point guard",SG:"Shooting guard",SF:"Small forward",PF:"Power forward",C:"Center"},NEED=3;
function spot(p){return p.p==="G"?p.h<=75?"PG":"SG":p.p==="C"||p.h>=82?"C":p.h<=79?"SF":"PF"}
// The depth chart, best first at each spot: yours if you've set one, otherwise the staff's. Hurt players wait at the bottom.
function depth(t){
  var ros=G.t[t].ros,d={},used={},i;SPOTS.forEach(function(s){d[s]=[]});
  if(t===G.me&&G.dep)SPOTS.forEach(function(s){(G.dep[s]||[]).forEach(function(id){var p=ros.filter(function(q){return q.id===id})[0];if(p&&!used[id]){used[id]=1;d[s].push(p)}})});
  else{
    var m=t===G.me&&G.min?minutes(t):auto(ros),z=function(p){return p.h+(p.p==="C"?2:p.p==="G"?-1.5:0)};
    ros.slice().sort(function(a,b){return (m[b.id]||0)-(m[a.id]||0)||b.r-a.r}).slice(0,5).filter(function(p){return !p.inj}).sort(function(a,b){return z(a)-z(b)}).forEach(function(p,i){used[p.id]=1;d[SPOTS[i]].push(p)});
  }
  ros.filter(function(p){return !used[p.id]}).sort(function(a,b){return b.r-a.r}).forEach(function(p){d[spot(p)].push(p)});
  SPOTS.forEach(function(s){d[s]=d[s].filter(function(p){return !p.inj}).concat(d[s].filter(function(p){return p.inj}))});
  return d;
}
function setDepth(id,s,at){   // move one of your players to a spot
  var d=depth(G.me),n={};SPOTS.forEach(function(k){n[k]=d[k].map(function(p){return p.id}).filter(function(x){return x!==id})});
  n[s].splice(Math.max(0,Math.min(at,n[s].length)),0,id);G.dep=n;G.min=null;dirty(G.me);
}
// Minutes from the depth chart: the starter gets most of a spot's 40, more if he's much better than the next man
function depMin(){
  var d=depth(G.me),m={},s=0,l=[],k,i,pass;
  SPOTS.forEach(function(sp){d[sp].filter(function(p){return !p.inj}).forEach(function(p,i){l.push([p,i]);var nx=d[sp][1],x=i===0?nx&&!nx.inj?Math.round(cl(28+(p.r-nx.r)*.5,22,34)):34:i===1?40-m[d[sp][0].id]:0;m[p.id]=x;s+=x})});
  l.sort(function(a,b){return a[1]-b[1]||b[0].r-a[0].r});
  // an empty or thin spot leaves minutes over: the next men in line share them
  for(pass=0;pass<2;pass++)for(k=0;s<200&&k<40;k++)for(i=0;i<l.length&&s<200;i++)if(m[l[i][0].id]<(pass?40:l[i][1]?22:36)&&(pass||i<9)){m[l[i][0].id]++;s++}
  for(k in m)if(!m[k])delete m[k];
  return m;
}
function minutes(t){
  if(t===G.me&&!G.min&&G.dep)return depMin();
  if(t===G.me&&G.min){
    var m={},s=0,ros=G.t[t].ros;ros.forEach(function(p){var x=G.min[p.id]||0;if(x&&!p.inj){m[p.id]=x;s+=x}});
    if(Math.abs(s-200)<1)return m;
    // someone is hurt or gone: the coach spreads what's left
    var a=auto(ros),k;if(s<120)return a;
    for(k in a)if(!m[k]&&s<200){var g=Math.min(a[k],200-s);m[k]=g;s+=g}
    var f=200/s;for(k in m)m[k]=Math.min(40,m[k]*f);return m;
  }
  return auto(G.t[t].ros);
}
// What a team is worth tonight: em (points per 100 better than average), off, def, its skills and who plays
function rate(t){
  var T=G.t[t];if(T.c_)return T.c_;
  var m=minutes(t),em=0,k=[0,0,0,0,0],bg=0,gd=0,l=[];
  T.ros.forEach(function(p){var x=m[p.id];if(!x)return;var v=val(p.r)-(x>34?(x-34)*.18:0);em+=v*x/40;
    for(var i=0;i<5;i++)k[i]+=p.k[i]*x/200;if(big(p))bg+=x;if(guard(p))gd+=x;l.push([p,x])});
  l.sort(function(a,b){return b[1]-a[1]});
  em-=Math.max(0,34-bg)*.12+Math.max(0,60-gd)*.06;
  var co=HC.eff(t,"off"),cd=HC.eff(t,"def");em+=T.cq-G.mu+co+cd;
  var sk=((k[0]+k[1]+k[2])/3-(k[3]+k[4])/2)*.35+T.od+(co-cd)/2;
  return T.c_={em:em,off:em/2+sk,def:em/2-sk,k:k,l:l,m:m,pace:T.pace};
}
function dirty(t){if(t==null)G.t.forEach(function(T){T.c_=null});else G.t[t].c_=null}
function ranks(){var a=G.t.map(function(_,i){return i});a.sort(function(x,y){return rate(y).em-rate(x).em});var r=[];a.forEach(function(t,i){r[t]=i+1});return r}

// ---- game plans: your strengths against theirs, each worth up to about two points ----
var OFF={bal:["Balanced","No edge, nothing given away"],ins:["Pound it inside","Your inside scoring against their rebounding"],
  three:["Let it fly","Your shooting against their defense"],move:["Share the ball","Your passing against their defense"]};
var DEF={man:["Man to man","No edge, nothing given away"],zone:["Pack a zone","Best when they can't shoot threes"],
  press:["Press","Best when they don't pass well"]};
function edge(me,op,pl){
  var a=rate(me).k,b=rate(op).k,ao=(a[0]+a[1]+a[2])/3,bo=(b[0]+b[1]+b[2])/3,bd=(b[3]+b[4])/2;
  var x=pl==="ins"?(a[0]-ao)-(b[3]-bd):pl==="three"?(a[1]-ao)-(b[4]-bd):pl==="move"?(a[2]-ao)-(b[4]-bd)
    :pl==="zone"?(bo-b[1])-1:pl==="press"?(bo-b[2])+(a[4]-a[3])*.5-1:0;
  return pl==="bal"||pl==="man"?0:cl(x*.32,-2.2,2.2);
}
function planEdge(op){var p=G.plan||{};return edge(G.me,op,p.o||"bal")+edge(G.me,op,p.d||"man")}
function sigma(x){return 1/(1+Math.exp(-x))}
// the home floor, the coach's hold on it, and what coaches add in the NCAA tournament
function extra(h,a,n){return (n?0:3.1+HC.eff(h,"home"))+(G.ph==="ncaa"?HC.eff(h,"big")-HC.eff(a,"big"):0)}
function winp(h,a,n){   // chance the first team wins
  var x=rate(h),y=rate(a),s=(x.em-y.em)*(x.pace+y.pace)/200+extra(h,a,n);
  if(h===G.me)s+=planEdge(a);if(a===G.me)s-=planEdge(h);
  return sigma(s*1.7/10.8);
}
function play(h,a,n,box,hold){
  var x=rate(h),y=rate(a),poss=(x.pace+y.pace)/2+nrm(0,2.5),hc=extra(h,a,n);
  if(h===G.me)hc+=planEdge(a);if(a===G.me)hc-=planEdge(h);
  var ph=poss*(1.07+(x.off-y.def)/100)+hc/2+nrm(0,7.6),pa=poss*(1.07+(y.off-x.def)/100)-hc/2+nrm(0,7.6);
  ph=Math.round(cl(ph,34,130));pa=Math.round(cl(pa,34,130));var ot=0;
  while(ph===pa&&ot<6){ot++;var e=(x.em-y.em)/10+hc/8;ph+=Math.max(2,Math.round(nrm(9.5+e/2,3)));pa+=Math.max(2,Math.round(nrm(9.5-e/2,3)))}
  if(ph===pa)ph++;
  var bh=lines(h,ph,poss,ot,x,y),ba=lines(a,pa,poss,ot,y,x);
  finish(bh,ba);finish(ba,bh);
  if(!hold){tally(bh);tally(ba);hurt(h,x);hurt(a,y)}
  return {hs:ph,as:pa,ot:ot,box:box?{h:pack(bh),a:pack(ba)}:null};
}
// The final score comes first, then who did what, so a box score always adds up to it
function lines(t,pts,poss,ot,me,op){
  var l=me.l,n=l.length,i,s=l.map(function(q){return {p:q[0],s:[1,0,0,0,0,0,0,0,0,0,0,0,0,0]}});
  var mins=l.map(function(q){return Math.max(1,q[1]+nrm(0,2.6))}),tot=200+25*ot,f=tot/sum(mins),left=tot;
  mins=mins.map(function(m){m=Math.min(40+5*ot,Math.round(m*f));left-=m;return m});
  for(i=0;left!==0&&i<200;i++){var q=i%n,d=left>0?1:-1;if(mins[q]+d>=1&&mins[q]+d<=40+5*ot){mins[q]+=d;left-=d}}
  function w(k,z,ex){return l.map(function(q,i){return mins[i]*Math.exp((q[0].k[k]-60)/z)*(ex?ex(q[0]):1)})}
  var in_=w(0,27),th=w(1,18),pa=w(2,16);
  var ft=Math.round(cl(pts*cl(nrm(.185,.045),.05,.34),0,pts)),tp=Math.round(cl((pts*nrm(.32+(me.k[1]-me.k[0])*.004,.075))/3,1,pts/3));
  if((pts-ft-3*tp)%2)ft+=ft+1+3*tp<=pts?1:-1;
  while(pts-ft-3*tp<16&&tp>1)tp-=2;
  if(ft<0)ft=(pts-3*tp)%2?1:0;
  var two=(pts-ft-3*tp)/2;
  for(i=0;i<two;i++){s[wpick(in_)].s[8]++}
  for(i=0;i<tp;i++){var j=wpick(th);s[j].s[8]++;s[j].s[10]++}
  var fw=in_.map(function(v,i){return v+.4*th[i]});for(i=0;i<ft;i++)s[wpick(fw)].s[12]++;
  var to=Math.round(cl(nrm(11.8-(me.k[2]-65)*.12+(op.k[4]-65)*.08,2.6),3,24)),orb=Math.round(cl(nrm(9.8+(me.k[3]-op.k[3])*.12,2.6),1,22));
  var fta=Math.round(ft/cl(nrm(.72,.08),.45,1)),fga=Math.round(Math.max(two+tp+6,(poss+7*ot)-to+orb-.475*fta));
  var ta=Math.round(cl(tp/cl(nrm(.342,.05),.18,.6),tp,Math.max(tp,fga-two-4))),ms3=ta-tp,ms2=Math.max(0,fga-ta-two);
  for(i=0;i<ms3;i++){j=wpick(th);s[j].s[11]++;s[j].s[9]++}
  for(i=0;i<ms2;i++)s[wpick(in_)].s[9]++;
  for(i=0;i<fta-ft;i++)s[wpick(fw)].s[13]++;
  var tw=in_.map(function(v,i){return v+pa[i]*1.4});for(i=0;i<to;i++)s[wpick(tw)].s[7]++;
  var as=Math.round((two+tp)*cl(nrm(.52+(me.k[2]-65)*.004,.07),.2,.85));for(i=0;i<as;i++)s[wpick(pa)].s[4]++;
  var df=w(4,20);var stl=Math.round(cl(nrm(6.3+(me.k[4]-65)*.06,2.1),0,16));for(i=0;i<stl;i++)s[wpick(df)].s[5]++;
  var bw=w(4,16,function(p){return Math.exp((p.h-78)/2.6)});var bl=Math.round(cl(nrm(3.3+(me.k[4]-65)*.05,1.6),0,13));for(i=0;i<bl;i++)s[wpick(bw)].s[6]++;
  s.forEach(function(q,i){var z=q.s;z[1]=mins[i];z[9]+=z[8];z[11]+=z[10];z[13]+=z[12];z[2]=2*(z[8]-z[10])+3*z[10]+z[12]});
  return {s:s,orb:orb,miss:fga-two-tp+Math.round((fta-ft)*.4),rw:w(3,17)};
}
function finish(b,o){var r=b.orb+Math.max(8,Math.round((o.miss-o.orb)*.92));for(var i=0;i<r;i++)b.s[wpick(b.rw)].s[3]++}
function tally(b){b.s.forEach(function(q){var t=q.p.st||(q.p.st=[0,0,0,0,0,0,0,0,0,0,0,0,0,0]);for(var i=0;i<14;i++)t[i]+=q.s[i]})}
function pack(b){return b.s.map(function(q){return [q.p.id,q.p.n].concat(q.s.slice(1))}).sort(function(a,b){return b[2]-a[2]})}
var HURT=[["ankle sprain",1,3],["knee sprain",3,6],["hamstring strain",1,4],["concussion",1,2],["broken hand",4,7],["foot fracture",6,10],["torn knee ligament",30,30]];
function hurt(t,x){
  x.l.forEach(function(q){if(rnd()<.0032*(1-HC.eff(t,"health"))*q[1]/25){var i=wpick([34,14,18,14,9,8,3]),h=HURT[i],p=q[0];p.inj=ri(h[1],h[2]);p.in=h[0];G.t[t].c_=null;
    if(t===G.me)say("bad",p.n+" is hurt: "+p.in+", "+(p.inj>=20?"out for the season":"out about "+p.inj+(p.inj===1?" week":" weeks")))}});
}
function heal(){G.t.forEach(function(T,t){T.ros.forEach(function(p){if(p.inj){p.inj--;if(p.inj<=0){delete p.inj;delete p.in;T.c_=null;if(t===G.me)say("good",p.n+" is healthy again")}}})})}
function say(k,tx){G.news.unshift([G.y,G.ph==="season"?G.wk:0,k,tx]);if(G.news.length>140)G.news.length=140}

// ---- the season ----
function wkOf(day){return Math.ceil(day/7)}
function record(g){   // g=[day,h,a,neutral,conf,hs,as,ot,tag]
  var H=G.t[g[1]],A=G.t[g[2]],w=g[5]>g[6];
  H.w+=w;H.l+=!w;A.w+=!w;A.l+=w;H.pf+=g[5];H.pa+=g[6];A.pf+=g[6];A.pa+=g[5];
  if(g[4]&&!g[8]){H.cw+=w;H.cl+=!w;A.cw+=!w;A.cl+=w}
}
// Watching your game: tip() works out the result, you watch it (and may change it), and hold() keeps it until its round is played
function key(g){return g[0]+"-"+g[1]+"-"+g[2]}
function upNext(){        // your next game, if it can be watched right now
  var g=null,o=nextOpp(),i;
  if(G.ph==="season")g=myWeek(G.wk).filter(function(q){return q[5]==null}).sort(function(a,b){return a[0]-b[0]})[0]||null;
  else if(G.ph==="conf"&&o!=null){
    var need=Math.max.apply(0,G.ct.map(function(x){return Math.log2(x.cur.length)})),x=G.ct[G.t[G.me].c];i=x.cur.indexOf(G.me);
    if(Math.log2(x.cur.length)===need)g=[133-Math.round(need),x.cur[i-i%2],x.cur[i-i%2+1],1,1];
  }else if(G.ph==="ncaa"&&o!=null){
    var B=G.br;if(!B.rs.length){var q=B.open.filter(function(q){return q[1]===G.me||q[2]===G.me})[0];if(q)g=[135,q[1],q[2],1,0]}
    else{i=B.cur.indexOf(G.me);g=[NCD[B.rs.length],B.cur[i-i%2],B.cur[i-i%2+1],1,0]}
  }
  return g&&!(G.held&&G.held.k===key(g))?g:null;
}
function tip(g){
  var r=play(g[1],g[2],g[3],true,true);r.k=key(g);
  // the men who start go first
  var s=g[1]===G.me?"h":"a",d=depth(G.me),st=SPOTS.map(function(p){return (d[p].filter(function(q){return !q.inj})[0]||{}).id});
  if(G.dep)r.box[s]=r.box[s].filter(function(l){return st.indexOf(l[0])>=0}).concat(r.box[s].filter(function(l){return st.indexOf(l[0])<0}));
  return r;
}
function hold(g,r){G.held=r;if(G.ph==="season")doGame(g)}
function count(g){        // put a watched game in the books
  var r=G.held;delete G.held;
  [[g[1],r.box.h],[g[2],r.box.a]].forEach(function(x){
    x[1].forEach(function(l){var p=G.t[x[0]].ros.filter(function(q){return q.id===l[0]})[0];if(!p)return;var t=p.st||(p.st=[0,0,0,0,0,0,0,0,0,0,0,0,0,0]);t[0]++;for(var i=1;i<14;i++)t[i]+=l[i+1]});
    hurt(x[0],rate(x[0]));
  });
  return r;
}
function doGame(g,tag){
  var mine=g[1]===G.me||g[2]===G.me,r=mine&&G.held&&G.held.k===key(g)?count(g):play(g[1],g[2],g[3],mine);
  g[5]=r.hs;g[6]=r.as;g[7]=r.ot;if(tag)g[8]=tag;record(g);
  if(mine)G.bx[key(g)]=r.box;
  return g;
}
function myWeek(w){return G.gs.filter(function(g){return wkOf(g[0])===w&&(g[1]===G.me||g[2]===G.me)})}
function week(){          // play one week of the regular season
  var w=G.wk;
  G.gs.forEach(function(g){if(g[5]==null&&wkOf(g[0])<=w)doGame(g)});
  heal();recruitWeek();G.hrs=hrs();G.plan={};
  poll();
  G.wk++;
  if(G.wk>LASTWK){G.ph="conf";confTourneys()}
}
// Wins compared with what a bubble team would have against the same games
function resume(){
  var em=G.t.map(function(_,t){return rate(t).em}),s=em.slice().sort(function(a,b){return b-a}),bub=s[47],wab=G.t.map(function(){return 0});
  G.gs.forEach(function(g){if(g[5]==null)return;var hc=g[3]?0:3.1,w=g[5]>g[6];
    wab[g[1]]+=w-sigma(((bub-em[g[2]])*.69+hc)*.157);wab[g[2]]+=!w-sigma(((bub-em[g[1]])*.69-hc)*.157)});
  return wab;
}
function poll(){
  var wab=resume(),a=G.t.map(function(T,t){return t}),sc=G.t.map(function(T,t){return wab[t]*1.5+rate(t).em*.33});
  a.sort(function(x,y){return sc[y]-sc[x]});G.prev=G.top||[];G.top=a.slice(0,25);G.sc=sc.map(function(x){return Math.round(x*100)/100});
}
function table(c){
  var l=[];G.t.forEach(function(T,t){if(T.c===c)l.push(t)});
  function pc(T){return T.cw+T.cl?T.cw/(T.cw+T.cl):.5}
  return l.sort(function(a,b){var A=G.t[a],B=G.t[b];return pc(B)-pc(A)||B.cw-A.cw||B.w/(B.w+B.l||1)-A.w/(A.w+A.l||1)||rate(b).em-rate(a).em});
}
// Conference tournaments: everyone plays (the Ivy League takes four), top seeds sit out the early rounds
function confTourneys(){
  G.ct=D.confs.map(function(c,i){
    var s=table(i);if(c[0]==="Ivy")s=s.slice(0,4);
    var n=s.length,z=1;while(z<n)z*=2;
    var ord=[1,2];while(ord.length<z){var m=ord.length*2+1;ord=[].concat.apply([],ord.map(function(x){return [x,m-x]}))}
    return {c:i,s:s,rs:[],cur:ord.map(function(x){return x<=n?s[x-1]:-1})};
  });
  G.regular=G.ct.map(function(x){return x.s[0]});
}
function confRound(){     // one round everywhere, leagues with more rounds start first
  var need=Math.max.apply(0,G.ct.map(function(x){return Math.log2(x.cur.length)}));
  if(need<1)return false;
  G.ct.forEach(function(x){
    if(Math.log2(x.cur.length)<need)return;
    var nx=[],r=[];for(var i=0;i<x.cur.length;i+=2){var a=x.cur[i],b=x.cur[i+1];
      if(b<0){nx.push(a);continue}if(a<0){nx.push(b);continue}
      var g=doGame([133-Math.round(need),a,b,1,1],"ct");G.gs.push(g);r.push(g);nx.push(g[5]>g[6]?a:b)}
    x.rs.push(r);x.cur=nx;if(nx.length===1){x.w=nx[0];if(x.w===G.me)say("good","You won the "+D.confs[x.c][0]+" tournament")}
  });
  if(need<=1){heal();recruitWeek();G.hrs=hrs();selection()}
  return true;
}
var REG=["East","West","South","Midwest"],SLOT=[1,16,8,9,5,12,4,13,6,11,3,14,7,10,2,15];
// 76 teams: 32 champions and 44 others. The 12 lowest of each group play six games each for the last 12 places.
function selection(){
  poll();var sc=G.sc,by=function(a,b){return sc[b]-sc[a]};
  var aq=G.ct.map(function(x){return x.w}).sort(by),inn={};aq.forEach(function(t){inn[t]=1});
  var al=G.t.map(function(_,t){return t}).filter(function(t){return !inn[t]}).sort(by);
  var out=al.slice(44,48);al=al.slice(0,44);
  var units=[],loA=aq.slice(20),loL=al.slice(32);
  aq.slice(0,20).concat(al.slice(0,32)).forEach(function(t){units.push({t:t,s:sc[t]})});
  for(var i=0;i<12;i+=2)units.push({t:-1,p:[loL[i],loL[i+1]],s:(sc[loL[i]]+sc[loL[i+1]])/2});
  units.sort(function(a,b){return b.s-a.s});
  for(i=0;i<12;i+=2)units.push({t:-1,p:[loA[i],loA[i+1]],s:0,q:1});
  var reg=[[],[],[],[]],perms=[];(function go(p,l){if(!l.length)perms.push(p);l.forEach(function(x,i){go(p.concat(x),l.filter(function(_,j){return j!==i}))})})([],[0,1,2,3]);
  function cs(u){return (u.t<0?u.p:[u.t]).map(function(t){return G.t[t].c})}
  for(var s=0;s<16;s++){
    var ln=units.slice(4*s,4*s+4),best=null,bc=1e9;
    perms.forEach(function(p){var c=0;p.forEach(function(r,i){
      c+=Math.abs(r-(s%2?3-i:i))*.1;var me=cs(ln[i]);
      reg[r].forEach(function(u,k){if(cs(u).some(function(z){return me.indexOf(z)>=0})){if(k+s===15)c+=20;else if(s<4)c+=4;else c+=.3}})});
      if(c<bc){bc=c;best=p}});
    best.forEach(function(r,i){reg[r][s]=ln[i]});
  }
  var B={seed:{},open:[],rs:[],out:out,cur:[]};
  reg.forEach(function(l,r){SLOT.forEach(function(sd){var u=l[sd-1],k=B.cur.length;
    if(u.t>=0){B.seed[u.t]=[sd,r];B.cur.push(u.t)}else{u.p.forEach(function(t){B.seed[t]=[sd,r]});B.open.push([k,u.p[0],u.p[1]]);B.cur.push(-1)}})});
  B.first=B.cur.slice();G.br=B;G.ph="ncaa";
  var me=B.seed[G.me];say(me?"good":"bad",me?"You're in: a "+me[0]+" seed in the "+REG[me[1]]:"You missed the NCAA tournament");
}
var RN=["Opening Round","Round of 64","Round of 32","Sweet 16","Elite Eight","Final Four","National championship"];
var NCD=[135,137,139,144,146,153,155];
function ncaaRound(){
  var B=G.br,k=B.rs.length,r=[],nx=[];
  if(!k){B.open.forEach(function(o){var g=doGame([135,o[1],o[2],1,0],"nc");G.gs.push(g);r.push(g);B.cur[o[0]]=g[5]>g[6]?o[1]:o[2]});B.first=B.cur.slice()}
  else{for(var i=0;i<B.cur.length;i+=2){var g=doGame([NCD[k],B.cur[i],B.cur[i+1],1,0],"nc");G.gs.push(g);r.push(g);nx.push(g[5]>g[6]?g[1]:g[2])}B.cur=nx}
  B.rs.push(r);G.plan={};if(k===2||k===4)heal();
  if(B.cur.length===1){B.champ=B.cur[0];B.ru=r[0][1]===B.champ?r[0][2]:r[0][1];endSeason()}
}
function nextOpp(){       // who you play next in a tournament, if it's known
  var i;
  if(G.ph==="ncaa"){var B=G.br;if(!B.rs.length){for(i=0;i<B.open.length;i++){if(B.open[i][1]===G.me)return B.open[i][2];if(B.open[i][2]===G.me)return B.open[i][1]}}
    i=B.cur.indexOf(G.me);return i<0?null:B.cur[i^1]>=0?B.cur[i^1]:null}
  if(G.ph==="conf"){var x=G.ct[G.t[G.me].c];i=x.cur.indexOf(G.me);return i<0||x.cur.length<2?null:x.cur[i^1]>=0?x.cur[i^1]:null}
  return null;
}
function alive(){if(G.ph==="ncaa")return !!G.br.seed[G.me]&&(G.br.cur.indexOf(G.me)>=0||!G.br.rs.length);if(G.ph==="conf")return G.ct[G.t[G.me].c].cur.indexOf(G.me)>=0;return true}
function finishOf(t){     // how far a team got
  var B=G.br;if(!B||!B.seed[t])return -1;if(B.champ===t)return 7;var f=0;
  B.rs.forEach(function(r,k){r.forEach(function(g){if(g[1]===t||g[2]===t)f=k})});return f;
}
function finishText(f){return f<0?"Missed the NCAA tournament":f===7?"National champions":f===6?"Lost the title game":f===0?"Lost in the Opening Round":"Reached the "+RN[f]}

// ---- goals from the athletic director ----
function setGoal(){
  var r=ranks()[G.me],c=table(G.t[G.me].c).length;
  G.goal=r<=8?{k:"ncaa",n:3,x:"Reach the Sweet 16"}:r<=28?{k:"ncaa",n:2,x:"Win a game in the round of 64"}:r<=70?{k:"ncaa",n:0,x:"Make the NCAA tournament"}
    :r<=170?{k:"conf",n:Math.ceil(c/3),x:"Finish in the top "+Math.ceil(c/3)+" of the "+D.confs[G.t[G.me].c][0]}:{k:"conf",n:Math.ceil(c*.6),x:"Finish in the top "+Math.ceil(c*.6)+" of the "+D.confs[G.t[G.me].c][0]};
}
function goalMet(){
  var o=G.goal,f=finishOf(G.me);if(o.k==="ncaa")return f>=o.n;
  return table(G.t[G.me].c).indexOf(G.me)<o.n||f>=0;
}

// ---- money and choosing a school ----
function role(t,p){       // share of a starter's minutes he'd expect there next season, 0 to 1
  var n=0,b=!guard(p);
  G.t[t].ros.concat(G.t[t].cm||[]).forEach(function(q){if(q.id!==p.id&&!gone(q)&&!guard(q)===b&&q.r>=p.r)n++});
  return [1,.95,.8,.55,.35,.18,.08,.02][Math.min(7,n)];
}
function gone(q){return q.y>=5&&G.ph!=="new"||q.nba===2}
function util(p,t,pay,rel,prom){
  var ty=p.ty,ask=Math.max(20,worth(p)),lv=level(t),f=fit(er(p));
  var win=cl((lv-f)/18,-2.2,1.1),mo=cl(Math.log(Math.max(pay,ask*.12,4)/ask),-2.2,.9)*1.5;
  if(ask<=40)mo*=.35;
  var ro=(Math.max(role(t,p),prom==="start"?.95:prom==="rot"?.6:0)-.5)*2;
  return win*(ty==="win"?1.6:.85)+mo*(ty==="money"?1.55:.9)+ro*(ty==="play"?1.5:.8)+near(p.s,G.t[t].st)*(ty==="home"?1.7:.45)
    +(ty==="dev"?cl((G.t[t].dv||0)*.5+(lv-60)/60,-.6,.9):0)+(rel||0)+1.4*HC.eff(t,G.t[t].ros.indexOf(p)>=0?"keep":"draw");
}
var TAU=.55;
function odds(p){         // [team, chance] for everyone in on a recruit or transfer, you included if you've offered
  var l=p.su.filter(function(s){return s[0]!==G.me&&room(s[0],p)>0}).map(function(s){return [s[0],util(p,s[0],Math.min(s[1],Math.max(0,cash(s[0]))),s[2])]});
  if(p.of&&room(G.me)>0)l.push([G.me,util(p,G.me,p.of.pay,(p.rel||0)+(G.rep||0),p.of.pr)]);
  if(!l.length)return [];
  var m=Math.max.apply(0,l.map(function(x){return x[1]})),z=l.map(function(x){return Math.exp((x[1]-m)/TAU)}),s=sum(z);
  return l.map(function(x,i){return [x[0],z[i]/s]}).sort(function(a,b){return b[1]-a[1]});
}
function wouldBe(p){      // your chance if you offered what he's asking
  if(p.of)return null;p.of={pay:worth(p)};var o=odds(p).filter(function(x){return x[0]===G.me})[0];delete p.of;return o?o[1]:0;
}
function back(t){return G.t[t].ros.filter(function(p){return !gone(p)&&!p.cut})}
function room(t){
  var T=G.t[t],n=T.cm.length;
  if(G.ph==="portal"||G.ph==="ready")return CAP-T.ros.length-n;
  if(t===G.me)return CAP-back(t).length-n+ (G.ph==="stay"?0:8);  // in season nobody knows yet who leaves
  return 4-n;
}
function owed(t){return sum(G.t[t].cm.map(function(p){return p.pay}))+(spring()?sum(back(t).map(function(p){return p.np||0})):0)}
function spring(){return G.ph==="stay"||G.ph==="portal"||G.ph==="ready"}
function nextBud(t){return spring()?G.t[t].bud:Math.round(G.t[t].bud*1.05)}
// Before spring, only 40% of next season's money can go to freshmen: nobody knows yet who is staying
function cash(t){return Math.floor((G.ph==="portal"||G.ph==="ready"||t===G.me&&G.ph==="stay"?nextBud(t):nextBud(t)*.4)-owed(t))}
function offersOut(){return sum(G.rec.concat(G.por||[]).map(function(p){return p.of&&p.to==null?p.of.pay:0}))}

// ---- high school recruits (made up, never real teenagers) ----
function makeClass(){
  G.rec=[];var i,r,st;
  for(i=0;i<620;i++){
    r=i<12?nrm(86,2):i<35?nrm(81.5,2):i<120?nrm(76,2.2):i<330?nrm(70,2.6):nrm(64.5,3);
    st=RECST[wpick(RECST.map(function(x){return x[1]}))][0];
    var p=mk(["G","F","C"][wpick([52,34,14])],Math.round(r*10)/10,0,st);
    p.pt=Math.round(10*cl(p.r+Math.max(0,nrm(i<35?6:8,4.5)),p.r,98))/10;
    p.sr=Math.round(p.r+nrm(0,2.2));p.sc=0;p.rel=0;p.su=[];G.rec.push(p);
  }
  G.rec.sort(function(a,b){return b.sr-a.sr});
  G.rec.forEach(function(p,i){p.rk=i+1;p.star=i<28?5:i<130?4:i<400?3:2;suitors(p,ri(4,7));p.dw=G.ph0?ri(G.wk+1,LASTWK+3):ri(3,LASTWK+3)});
}
function suitors(p,n){    // schools at about his level, more of them close to home
  var f=fit(er(p)),a=[],w=[];
  G.t.forEach(function(T,t){if(t===G.me||p.fr===t)return;var d=(level(t)-f+2)/10;a.push(t);w.push(Math.exp(-d*d/2)*(.35+near(p.s,T.st))+1e-9)});
  p.su=[];for(var i=0;i<n;i++){var k=wpick(w);w[k]=0;p.su.push([a[k],Math.round(worth(p)*cl(nrm(.98,.18),.5,1.35)/5)*5,Math.round(nrm(.15,.3)*100)/100])}
}
function commit(p,t,pay){
  p.to=t;p.pay=Math.max(0,Math.round(pay));p.np=p.pay;
  if(t===G.me){p.pr=p.of&&p.of.pr||null;say("good",p.n+" ("+(p.y?YR[p.y].toLowerCase()+" transfer":p.star+"-star "+p.p)+") picked you")}
  else if(p.of)say("bad",p.n+" picked "+D.teams[t].n);
  delete p.of;G.t[t].cm.push(p);
}
function decide(p){
  var o=odds(p);if(!o.length)return false;
  var t=o[wpick(o.map(function(x){return x[1]}))][0];
  if(t===G.me&&p.of.pay>cash(G.me)){say("bad",p.n+" wanted to come, but you couldn't pay what you offered");delete p.of;p.su.length||suitors(p,3);return decide(p)}
  var s=p.su.filter(function(x){return x[0]===t})[0];
  commit(p,t,t===G.me?p.of.pay:Math.min(s[1],Math.max(0,cash(t))));return true;
}
function recruitWeek(){G.rec.forEach(function(p){if(p.to==null&&p.dw<=G.wk)decide(p);p.cd=0});if(G.por)G.por.forEach(function(p){p.cd=0})}
function act(p,k){        // spend coaching hours: call 1, scout 2, visit 4
  var c={call:1,scout:2,visit:4}[k];if(G.hrs<c||p.to!=null)return false;
  if(k==="call"){if(p.cd)return false;p.cd=1;p.rel=Math.round((p.rel+.12)*100)/100}
  if(k==="scout"){if(p.sc>=2)return false;p.sc++}
  if(k==="visit"){if(p.vis)return false;p.vis=1;p.rel=Math.round((p.rel+.45)*100)/100}
  G.hrs-=c;return true;
}
// How the high school classes compare: five-stars count most
function classes(){
  var l=G.t.map(function(T,t){return [t,sum(T.cm.map(function(p){return !p.y&&p.star?[0,0,2,6,14,24][p.star]:0})),T.cm.filter(function(p){return !p.y&&p.star}).length]});
  return l.sort(function(a,b){return b[1]-a[1]||G.t[b[0]].pr-G.t[a[0]].pr});
}
function seen(p){         // the rating you can see: [low, high]
  if(p.y||p.sc>=2)return [Math.round(p.r),Math.round(p.r)];
  var w=p.sc?2:5,m=p.sc?(p.r*2+p.sr)/3:p.sr;return [Math.round(cl(m-w,30,99)),Math.round(cl(m+w,30,99))];
}
function offer(p,pay,pr){
  if(p.to!=null)return "He has already picked a school.";
  pay=Math.max(0,Math.round(pay));if(pay>cash(G.me))return "That's more than you have left for next season.";
  if(room(G.me)<1)return "You have no open scholarships.";
  p.of={pay:pay,pr:pr||null};return "";
}

// ---- the offseason ----
function endSeason(){
  HC.turn();
  G.ph="stay";awards();
  var f=finishOf(G.me),T=G.t[G.me],met=goalMet();
  G.trust=cl(G.trust+(met?12:-13)+(f>=5?12:f>=3?6:0)+(f===7?20:0),0,100);
  G.hist.unshift({y:G.y,t:G.me,w:T.w,l:T.l,cw:T.cw,cl:T.cl,f:f,sd:G.br.seed[G.me]?G.br.seed[G.me][0]:0,champ:G.br.champ,ru:G.br.ru,goal:G.goal.x,met:met,aw:G.aw,
    ct:G.ct[T.c].w===G.me,rg:G.regular[T.c]===G.me});
  G.years++;
  say(met?"good":"bad",(met?"Goal met: ":"Goal missed: ")+G.goal.x);
  // money and name for next year follow the results
  G.t.forEach(function(X,t){X.fin=finishOf(t);var e=rate(t).em;X.pr=Math.round(10*(.8*X.pr+.2*e+(X.fin>=0?.2+X.fin*.25:0)))/10});
  var av=D.confs.map(function(){return [0,0]});G.t.forEach(function(X){av[X.c][0]+=X.pr;av[X.c][1]++});
  G.gr*=1.05;
  G.t.forEach(function(X,t){var tg=(X.bf||1)*D.confs[X.c][1]*1000*G.gr*Math.exp((X.c<5?.026:.045)*(X.pr-av[X.c][0]/av[X.c][1]));
    X.lb=X.bud;X.bud=Math.round(.62*X.bud*1.05+.38*tg+Math.max(0,X.fin)*(X.c<5?170:45))});
  if(G.trust>=80)T.bud=Math.round(T.bud*1.04);
  draft();
  // broken promises follow you
  G.brk=[];T.ros.forEach(function(p){if(p.pr&&p.st&&p.st[0]>5){var m=p.st[1]/p.st[0];if(m<(p.pr==="start"?22:11)&&!p.inj)G.brk.push(p.n),p.mad=1}delete p.pr});
  G.rep=cl((G.rep||0)*.5-.12*G.brk.length,-.6,0);
  if(G.brk.length)say("bad","You didn't give "+G.brk.join(" and ")+" the minutes you promised. Recruits heard about it.");
  T.ros.forEach(function(p){if(!gone(p))p.np=askStay(p)});
  G.fired=G.trust<20&&G.years>1;G.jobs=jobs();G.hrs=hrs()+3;
}
function askStay(p){return p.r<60?0:Math.round(worth(p)*(p.ty==="money"?1.05:.95)/5)*5}
function jobs(){          // schools that want you
  var up=G.trust>=70||G.hist[0].f>=3||G.fired,l=[],me=level(G.me),i;if(!up)return [];
  var c=shuf(G.t.map(function(_,t){return t}).filter(function(t){var d=level(t)-me;return t!==G.me&&(G.fired?d<-4&&d>-28:d>2&&d<22&&G.t[t].fin<3)}));
  for(i=0;i<3&&i<c.length;i++)l.push(c[i]);
  if(G.fired&&!l.length)l=shuf(G.t.map(function(_,t){return t}).filter(function(t){return t!==G.me})).slice(0,3);
  return l;
}
function takeJob(t){
  G.t[G.me].ros.forEach(function(p){delete p.np;delete p.cut});
  G.rec.forEach(function(p){if(p.of)delete p.of;p.su=p.su.filter(function(s){return s[0]!==t});p.rel=0});
  G.me=t;G.min=G.dep=null;G.trust=60;G.years=0;G.fired=false;G.jobs=[];G.rep=0;
  G.t[t].ros.forEach(function(p){if(!gone(p))p.np=askStay(p)});dirty();say("good","You took over "+D.teams[t].n);
}
function draft(){         // 60 picks. Young, tall and good go first.
  var l=[];G.t.forEach(function(T,t){T.ros.forEach(function(p){l.push([p,t,p.r+(5-p.y)*1.5+((p.pt||p.r)-p.r)*.35+(p.h-78)*.25+nrm(0,1.2)])})});
  l.sort(function(a,b){return b[2]-a[2]});G.dr=[];
  l.slice(0,110).forEach(function(x,i){x[0].mk=i+1});
  l.slice(0,110).forEach(function(x,i){if(G.dr.length>=60)return;var p=x[0],q=p.y>=5?1:i<10?.97:i<20?.86:i<32?.62:i<48?.36:i<70?.18:.06;
    if(x[1]===G.me&&p.y<5){p.np=null;p.nq=q;return}   // yours decide after they hear your offer
    if(rnd()<q){p.nba=2;G.dr.push([p.n,x[1],p.p,p.y])}});
}
function stayP(p){        // chance one of yours comes back for what you're offering
  if(p.cut)return 0;
  var u=util(p,G.me,p.np||0,.55+(G.rep||0)-(p.mad?1:0))-out(p),s=cl(sigma(u/.5),.02,.98);
  if(p.nq){var a=(p.np||0)/Math.max(1,worth(p));s*=1-p.nq*cl(1.35-.4*a,.45,1)}
  return s;
}
function out(p){return cl((fit(p.r)-40)/90,-.25,.45)}  // better players hear from more schools
function cpuStay(p,t){var u=util(p,t,Math.min(worth(p),p.np),.3)-out(p);return cl(sigma(u/.5),.03,.97)}
function stayErr(){       // what still has to be settled before the portal opens
  if(cash(G.me)<0)return "over";if(back(G.me).length+G.t[G.me].cm.length>CAP)return "full";return "";
}
function openPortal(){
  if(stayErr())return false;
  G.por=[];var T=G.t[G.me];
  T.ros.forEach(function(p){if(gone(p))return;p.go=rnd()>stayP(p);if(p.go&&p.nq&&rnd()<p.nq&&!p.cut){p.nba=2;G.dr.push([p.n,G.me,p.p,p.y])}});
  G.t.forEach(function(X,t){
    if(t===G.me)return;
    // pay the best first until the money runs out, keeping some back for the portal
    var b=X.bud*.82-owed(t);X.ros.sort(function(a,b){return b.r-a.r}).forEach(function(p){if(gone(p))return;p.np=Math.min(askStay(p),Math.max(0,b*.45));
      p.go=rnd()>cpuStay(p,t);if(!p.go&&p.y>=4&&p.r<66&&rnd()<.45)p.nba=2;if(!p.go&&!gone(p))b-=p.np});
  });
  G.left=[];
  G.t.forEach(function(X,t){
    X.ros=X.ros.filter(function(p){
      if(gone(p)){if(t===G.me)G.left.push([p.n,p.p,p.y>=5?"out of eligibility":"NBA draft"]);return false}
      if(p.go){p.fr=t;p.rel=t===G.me?.2:0;G.por.push(p);if(t===G.me)G.left.push([p.n,p.p,p.cut?"let go":"entered the portal"]);delete p.go;delete p.cut;delete p.nq;return false}
      delete p.go;delete p.nq;delete p.mad;return true});
  });
  G.ph="portal";G.rd=1;
  // rosters over the limit once recruits arrive: the last men on the bench move on
  G.t.forEach(function(X,t){if(t===G.me)return;X.ros.sort(function(a,b){return b.r-a.r});while(X.ros.length+X.cm.length>CAP-1){var p=X.ros.pop();p.fr=t;p.rel=0;G.por.push(p)}});
  G.por.sort(function(a,b){return b.r-a.r});
  G.por.forEach(function(p,i){p.rk=i+1;p.ask=worth(p);suitors(p,ri(4,8));p.dw=i<60?ri(1,3):i<400?ri(1,4):ri(2,5)});
  G.rec.forEach(function(p){if(p.to==null)p.dw=ri(1,3)});
  G.min=G.dep=null;dirty();
}
function portalRound(){
  var l=G.por.concat(G.rec).filter(function(p){return p.to==null&&p.dw<=G.rd}).sort(function(a,b){return b.r-a.r});
  l.forEach(function(p){if(!decide(p)){suitors(p,6);p.dw=G.rd+1}});
  G.por.forEach(function(p){p.cd=0});G.rec.forEach(function(p){p.cd=0});G.hrs=hrs()+3;
  G.rd++;if(G.rd>ROUNDS){fill();G.ph="ready"}
}
function fill(){          // everyone still looking lands somewhere, then walk-ons fill the bench
  var l=G.por.filter(function(p){return p.to==null}).sort(function(a,b){return b.r-a.r});
  var open=[];G.t.forEach(function(X,t){if(t!==G.me)for(var i=X.ros.length+X.cm.length;i<13;i++)open.push(t)});
  open.sort(function(a,b){return level(b)-level(a)});
  l.forEach(function(p){if(!open.length)return;var f=fit(p.r),b=0,bd=1e9;for(var i=0;i<open.length;i+=1){var d=Math.abs(level(open[i])-f);if(d<bd){bd=d;b=i}}
    if(bd>30)return;commit(p,open.splice(b,1)[0],0)});
  G.t.forEach(function(X,t){
    while(X.ros.length+X.cm.length<13){var p=mk(["G","F","C"][wpick([5,4,1.6])],Math.round(10*cl(nrm(61+X.pr*.17,3.2),46,72))/10,0,X.st&&rnd()<.6?X.st:pick(RECST)[0]);p.wo=1;X.cm.push(p)}
  });
}
function grow(p,b){       // b: how much faster his coach makes him improve
  var gap=Math.max(0,p.pt-p.r),m=[0,.42,.36,.3,.22,0][p.y]||.2,g=p.st&&p.st[0]?cl(p.st[1]/p.st[0]/25,.3,1.15):.5;
  var d=cl(gap*m*(.6+.5*g)*(1+b)+nrm(0,1.5),-3.5,8);
  p.r=Math.round(10*cl(p.r+d,40,97))/10;p.pt=Math.max(p.pt,p.r);
  p.k=p.k.map(function(x){return Math.round(cl(x+d+nrm(0,1.2),25,99))});
}
function newYear(){
  G.y++;
  G.t.forEach(function(X,t){
    var b=HC.eff(t,"grow");X.ros.forEach(function(p){hist(p);grow(p,b);p.y++;p.pay=p.np||0});
    X.cm.forEach(function(p){if(p.y){hist(p);grow(p,b)}p.y++;p.st=null;p.pay=p.pay||0});
    X.ros=X.ros.concat(X.cm);X.cm=[];
    X.ros.forEach(function(p){p.st=null;["np","rel","of","su","dw","sc","sr","cd","vis","mk","nq","to","ask","inj","in","mad","fav"].forEach(function(k){delete p[k]})});
    X.w=X.l=X.cw=X.cl=X.pf=X.pa=0;X.cq=Math.round(100*(X.cq*.55+nrm(0,1.6)))/100;X.od*=.5;
  });
  if(G.y===2028)moves();
  G.ph="new";G.mu=0;dirty();
  G.mu=sum(G.t.map(function(_,t){return rate(t).em}))/G.t.length;dirty();
  G.gs=schedule();G.bx={};G.wk=1;G.ct=null;G.br=null;G.por=null;G.dr=null;G.aw=null;G.jobs=[];G.min=G.dep=null;G.plan={};G.hrs=hrs();G.ph0=false;G.ph="season";
  makeClass();setGoal();poll();G.pre=G.top.slice();
}
function hist(p){if(!p.st||!p.st[0])return;(p.hx=p.hx||[]).push([G.y-(G.ph==="ready"?1:0),p.fr!=null&&p.to!=null?p.fr:-1,Math.round(p.r)].concat(p.st))}
// Moves already announced for July 2027
function moves(){
  var c={};D.confs.forEach(function(x,i){c[x[0]]=i});
  [["Fairfield","CAA"],["Le Moyne","Metro"],["Stonehill","Metro"],["James Madison","American"],["UC San Diego","West Coast"],["Santa Barbara","West Coast"]].forEach(function(m){
    var t=D.teams.findIndex(function(x){return x.n===m[0]});if(t>=0)G.t[t].c=c[m[1]]});
}
function schedule(){
  var gs=[],n=G.t.length,cnt=G.t.map(function(){return 0}),met={},em=G.t.map(function(_,t){return rate(t).em});
  function add(w,d,h,a,nt,c){gs.push([(w-1)*7+d,h,a,nt,c]);cnt[h]++;cnt[a]++;met[Math.min(h,a)*1000+Math.max(h,a)]=1}
  // league games: weeks 9 to 18, twenty dates
  D.confs.forEach(function(_,c){
    var l=[];G.t.forEach(function(T,t){if(T.c===c)l.push(t)});shuf(l);if(l.length%2)l.push(-1);
    var m=l.length,rr=[],i,r;for(r=0;r<m-1;r++){var rd=[];for(i=0;i<m/2;i++){var a=l[i],b=l[m-1-i];if(a>=0&&b>=0)rd.push((r+i)%2?[a,b]:[b,a])}rr.push(rd);l.splice(1,0,l.pop())}
    var tg=m>=16?20:m>=10?18:Math.min(20,2*(m-1)),all=rr.concat(rr.map(function(rd){return rd.map(function(g){return [g[1],g[0]]})})).slice(0,tg);
    all.forEach(function(rd,k){var s=20-all.length+k,w=9+(s>>1);rd.forEach(function(g){add(w,s%2?6:3,g[0],g[1],0,1)})});
  });
  // everyone else before that: two dates a week for eight weeks, big names mostly at home
  var max=G.t.map(function(_,t){return Math.min(13,GAMES-1-cnt[t])}),nc=G.t.map(function(){return 0});
  for(var k=0;k<16;k++){
    var buy=k%3!==2,key=em.map(function(e){return e+nrm(0,buy?26:7)}),l=shuf(em.map(function(_,t){return t})).filter(function(t){return nc[t]<max[t]&&rnd()<.55+.12*(max[t]-nc[t])/(16-k)*4}),used={};
    l.sort(function(a,b){return key[b]-key[a]});
    for(var i=0;i<l.length;i++){var a=l[i];if(used[a])continue;for(var j=i+1;j<l.length&&j<i+14;j++){var b=l[j];
      if(used[b]||G.t[a].c===G.t[b].c||met[Math.min(a,b)*1000+Math.max(a,b)])continue;
      used[a]=used[b]=1;nc[a]++;nc[b]++;var nt=!buy&&rnd()<.4?1:0,h=em[a]+nrm(0,9)>em[b]?a:b;add(1+(k>>1),k%2?6:2,h,h===a?b:a,nt,0);break}}
  }
  return gs.sort(function(a,b){return a[0]-b[0]});
}

// ---- awards ----
function awards(){
  var l=[];G.t.forEach(function(T,t){T.ros.forEach(function(p){var s=p.st;if(!s||s[0]<18)return;
    l.push([p,t,(s[2]+.8*s[3]+1.2*s[4]+1.5*s[5]+1.5*s[6]-s[7])/s[0]+val(p.r)*.9+rate(t).em*.16])})});
  l.sort(function(a,b){return b[2]-a[2]});
  function f(x){var s=x[0].st;return [x[0].n,x[1],x[0].id,x[0].p,+(s[2]/s[0]).toFixed(1),+(s[3]/s[0]).toFixed(1),+(s[4]/s[0]).toFixed(1)]}
  var c=G.t[G.me].c;
  G.aw={poy:f(l[0]),fr:f(l.filter(function(x){return x[0].y===1})[0]||l[0]),aa:l.slice(0,5).map(f),conf:f(l.filter(function(x){return G.t[x[1]].c===c})[0]||l[0])};
  l.slice(0,5).forEach(function(x){(x[0].hon=x[0].hon||[]).push(G.y+" All-American")});
}

// ---- who makes what: the reported figures where there are any, our estimate for everyone else ----
var PM=null;
function pays(data){
  if(PM&&PM.d===data)return PM;
  var R=(typeof CBB_PAY!=="undefined"&&CBB_PAY)||{tiers:[],players:{}},m={d:data,bud:[],usual:[],tier:[],pay:{}},n=data.teams.length,at={},t,av=data.confs.map(function(){return [0,0]});
  data.teams.forEach(function(x,i){at[x.n]=i;av[x.c][0]+=x.pr;av[x.c][1]++});
  R.tiers.forEach(function(q){q[3].split("|").forEach(function(x){m.tier[at[x]]=q})});
  for(t=0;t<n;t++){
    var x=data.teams[t],q=m.tier[t],u=data.confs[x.c][1]*1000*Math.exp((x.c<5?.026:.045)*(x.pr-av[x.c][0]/av[x.c][1]));
    m.usual[t]=Math.round(u);m.bud[t]=q?Math.round((q[0]+q[1])*500):m.usual[t];
    // Known pay comes off the top. The rest is split by what players this good go for, and nobody without a
    // report is put at $3.9M or more, because The Athletic named everyone it found there.
    var l=[],left=m.bud[t]*.96,gp=Math.max.apply(0,data.players[t].map(function(a){return a[10]?a[10][0]:0}).concat(1)),top,
      eighth=(data.players[t][7]||data.players[t][0])[8];
    data.players[t].forEach(function(a){var k=R.players[a[0]];if(k){m.pay[a[0]]=k.v;left-=k.v}else l.push([a[0],Math.exp((a[8]+(a[6]===1?1.2:a[6]===2?.6:0)-62)/5.7)*Math.max(a[8]>=eighth?.4:.08,Math.min(1,(a[10]?a[10][1]*a[10][0]/gp:0)/16))])});
    top=Math.min(3800,m.bud[t]*.3);          // bench players and walk-ons get little, and no one man gets it all
    for(var i=0;i<4;i++){var s=sum(l.map(function(z){return z[1]})),f=s?Math.max(0,left)/s:0,cap=false;
      l=l.filter(function(z){if(z[1]*f>top){m.pay[z[0]]=Math.round(top/5)*5;left-=top;cap=true;return false}return true});if(!cap)break}
    l.forEach(function(z){m.pay[z[0]]=Math.round(z[1]*f/5)*5});
  }
  return PM=m;
}

// ---- start and save ----
function start(data,me,seed){
  D=data;
  G={v:1,rs:seed|0||1,me:me,y:2027,ph:"season",ph0:true,wk:0,nid:1,t:[],gs:[],bx:{},news:[],hist:[],trust:60,years:0,gr:1,rep:0,plan:{},hrs:HOURS,min:null,mu:0,jobs:[]};
  D.teams.forEach(function(d,t){
    G.t.push({c:d.c,st:d.st,pr:d.pr,pace:d.pace,cq:0,od:0,bud:0,w:D.nd[t][0],l:D.nd[t][1],cw:0,cl:0,pf:0,pa:0,cm:[],
      ros:D.players[t].map(function(a){var p={id:a[0],n:a[1],p:a[2],h:a[3],w:a[4],j:a[5],y:a[6],s:a[7],r:a[8],k:a[9].slice(),pay:0,st:a[10]?a[10].slice():null,ty:"play",e:1};p.ty=type();p.pt=pot(p);return p})});
  });
  G.nid=1;
  // A starting team is as good as its results say. What its players don't explain is coaching, and it fades.
  G.t.forEach(function(T,t){var d=D.teams[t],r=rate(t),k=r.k;T.cq=Math.round(100*(d.o+d.d-r.em))/100;T.od=(d.o-d.d)/2-((k[0]+k[1]+k[2])/3-(k[3]+k[4])/2)*.35});dirty();
  var M=pays(D);
  G.t.forEach(function(X,t){X.bud=Math.round(M.bud[t]*Math.exp(M.tier[t]?0:nrm(0,.06)));X.bf=M.bud[t]/M.usual[t];X.ros.forEach(function(p){p.pay=M.pay[p.id]})});
  D.done.forEach(function(g){var x=[g[0],g[1],g[2],g[5],g[6],g[3],g[4],0];G.gs.push(x);record(x)});
  D.left.forEach(function(g){G.gs.push([g[0],g[1],g[2],g[3],g[4]])});
  // pick up at the next full week of games
  var c={};D.left.forEach(function(g){c[wkOf(g[0])]=(c[wkOf(g[0])]||0)+1});G.wk=1;while((c[G.wk]||0)<60&&G.wk<LASTWK)G.wk++;
  G.swk=G.wk;makeClass();setGoal();poll();
  if(D.ap)G.top=D.ap.map(function(x){return x[1]});   // the real AP poll until the first new one
  return G;
}
function load(data,g){D=data;G=g;dirty();return G}
function clean(){G.t.forEach(function(T){delete T.c_});return G}
function find(id){for(var t=0;t<G.t.length;t++){var r=G.t[t].ros;for(var i=0;i<r.length;i++)if(r[i].id===id)return [r[i],t];r=G.t[t].cm;for(i=0;i<r.length;i++)if(r[i].id===id)return [r[i],t]}
  var l=G.rec.concat(G.por||[]);for(i=0;i<l.length;i++)if(l[i].id===id)return [l[i],l[i].to==null?-1:l[i].to];return null}

root.E={HC:HC,pays:pays,SK:SK,ST:ST,YR:YR,TYPES:TYPES,OFF:OFF,DEF:DEF,REG:REG,RN:RN,CAP:CAP,LASTWK:LASTWK,ROUNDS:ROUNDS,HOURS:HOURS,SLOT:SLOT,
  upNext:upNext,tip:tip,hold:hold,start:start,load:load,clean:clean,week:week,confRound:confRound,ncaaRound:ncaaRound,openPortal:openPortal,portalRound:portalRound,newYear:newYear,takeJob:takeJob,
  rate:rate,dirty:dirty,ranks:ranks,winp:winp,edge:edge,auto:auto,minutes:minutes,table:table,myWeek:myWeek,wkOf:wkOf,poll:poll,nextOpp:nextOpp,alive:alive,finishOf:finishOf,finishText:finishText,goalMet:goalMet,
  worth:worth,market:market,level:level,odds:odds,wouldBe:wouldBe,stayP:stayP,stayErr:stayErr,askStay:askStay,spring:spring,room:room,cash:cash,owed:owed,nextBud:nextBud,offersOut:offersOut,offer:offer,act:act,seen:seen,role:role,back:back,gone:gone,SPOTS:SPOTS,SPOTN:SPOTN,NEED:NEED,spot:spot,depth:depth,setDepth:setDepth,classes:classes,find:find,val:val,near:near,
  G:function(){return G},D:function(){return D}};
})(typeof window!=="undefined"?window:globalThis);
