/* The award ceremony every sport shares: the Heisman, the Wooden Award and the MVP shows.
   A page loads this file (<script src="awards.js" defer>, or ../awards.js) and, at the end of each redraw, calls

     AwardShow.watch(run, key, make, on)

   run   anything that stays the same while one saved game is open, such as its seed or the save object
   key   the season whose award has been decided, or 0 while there is none
   make  returns the show (below), called only when it is about to play
   on    optional: returns false when the game is no longer on screen

   The show plays once, when the key changes while the page is open. Loading a finished season doesn't start it.
   Any button with data-award-show plays the latest one again.

   The show: {sport:"cfb", year:"2027", rounds:[{award:"Heisman Trophy", intro:"", people:[winner, finalist, ...]}]}
   A person: {n:name, team:"Michigan", pos:"QB", line:"stats", c1:"#00274c", c2:"#ffcb05", logo:url, mine:true}
   mine marks a player on a team the user runs: he gets the four answers to choose from.

   Everyone on stage is a drawn character with the same face colors, never a likeness, and every line is made up. */
(function(){
"use strict";
var W=0,H=0,DPR=1,PORT=false,cv,c,dlg,el={},show=null,shots=[],si=0,st=0,last=0,raf=0,calm=false,cam={x:800,y:450,k:1},imgs={},rowC={},done=null,talk=false;
var GOLD="#e9c46a",FONT="'Barlow Condensed','Arial Narrow',sans-serif";

/* ---------- What is said ---------- */
var SPORT={
  cfb:{who:"The commissioner",place:"New York City",kind:"heisman",
    talk:["Good evening, and welcome to New York City.","These players filled stadiums every Saturday this fall. Only one of them takes this trophy home."],
    say:{h:"This belongs to my teammates. I just get to hold it.",a:"Best player in the country? Try the best there ever was.",m:"Every critic who ranked me low: I kept the receipts."}},
  cbb:{who:"The commissioner",place:"Los Angeles",kind:"wooden",
    talk:["Good evening, everyone, and welcome to Los Angeles.","From November to March, these players owned the hardwood. Tonight we crown the best of them."],
    say:{h:"I don\u2019t get one open look without my teammates.",a:"Give me the ball and get out of the way. That\u2019s the whole story.",m:"Everybody who said I couldn\u2019t shoot: look at me now."}},
  nfl:{who:"The commissioner",place:"Honors Night",kind:"nfl",
    talk:["Good evening, and welcome to football\u2019s biggest night.","Eighteen weeks. Thirty-two teams. One Most Valuable Player."],
    say:{h:"Eleven guys did this. I\u2019m just the one holding it.",a:"You could\u2019ve mailed this to my house in September.",m:"To every critic who wrote me off: I read all of it."}},
  nba:{who:"The commissioner",place:"Awards Night",kind:"nba",
    talk:["Good evening, and welcome to basketball\u2019s biggest night.","Eighty-two games is a long way to carry a team. These players made it look easy."],
    say:{h:"My teammates made every one of those nights possible.",a:"There\u2019s me, and then there\u2019s everybody else.",m:"They said I wasn\u2019t a winner. Say it again. Louder."}},
  mlb:{who:"The commissioner",place:"Awards Night",kind:"mlb",
    talk:["Good evening, and welcome to baseball\u2019s biggest night.","One hundred sixty-two games will find out who you are. These players had the answer."],
    say:{h:"Baseball humbles you. My teammates picked me up all year.",a:"Honestly, I\u2019d have voted for me too.",m:"All year they said I was washed. Write this one down."}},
  nhl:{who:"The commissioner",place:"Awards Night",kind:"nhl",
    talk:["Good evening, and welcome to hockey\u2019s biggest night.","Eighty-four games, a lot of ice and a few missing teeth. Here is the best of them."],
    say:{h:"The boys in that room earned this. I just showed up.",a:"I looked around the league. Nobody\u2019s close.",m:"The critics said I was soft. How\u2019s this for soft?"}}
};
var MORE={h:"Thank you. Truly. Now let\u2019s get back to work.",a:"Somebody call the engraver. We\u2019ll need more room.",m:"I\u2019m not done. Not even close."};
var BLEEP=["#@%&! &$@#!! %#@$&!","@#&%$! #%&@ *&$#!!","%&$@#!!! @%#&$!","#$&@!! %@#!"],TONE={h:"Humble",a:"Arrogant",m:"Angry",x:"Bleeped"};
var THANKS=["Wow. Thank you. I really did not expect this.","Thank you to my team, my coaches and my family."];

/* ---------- Small tools ---------- */
function cl(x,a,b){return x<a?a:x>b?b:x}
function ez(x){x=cl(x,0,1);return x*x*(3-2*x)}
function ez2(x){x=cl(x,0,1);return 1-Math.pow(1-x,3)}
function mix(a,b,t){return a+(b-a)*t}
function rnd(s){s=Math.imul(s^s>>>15,2246822519)^Math.imul(s^s>>>13,3266489917);return((s^s>>>16)>>>0)/4294967296}
function hash(s){for(var h=9,i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),387420489);return(h^h>>>9)>>>0}
function rgb(h){return[1,3,5].map(function(i){return parseInt(h.substr(i,2),16)})}
function hex(h){h=String(h||"");if(/^#?[0-9a-f]{3}$/i.test(h))h=h.replace("#","").replace(/./g,"$&$&");h="#"+h.replace("#","");return/^#[0-9a-f]{6}$/i.test(h)?h:"#33445a"}
function lum(h){var a=rgb(h);return(.3*a[0]+.59*a[1]+.11*a[2])/255}
function tint(h,k){var a=rgb(h),t=k<0?0:255;k=Math.abs(k);return"rgb("+a.map(function(v){return Math.round(v+(t-v)*k)}).join()+")"}
function alpha(h,a){return"rgba("+rgb(h).join()+","+a+")"}
/* a team color bright enough to light a dark room */
function glow(p){var a=lum(p.c1)>=.07?p.c1:lum(p.c2)>=.07?p.c2:p.c1,b=rgb(a);while((.3*b[0]+.59*b[1]+.11*b[2])<60)b=b.map(function(v){return Math.round(v+(255-v)*.15)+2});return"#"+b.map(function(v){return("0"+cl(v,0,255).toString(16)).slice(-2)}).join("")}
function pic(u){if(!u)return null;var i=imgs[u];if(!i){i=imgs[u]=new Image();i.src=u}return i.complete&&i.naturalWidth?i:null}
function E(t,k,x){var e=document.createElement(t);if(k)e.className=k;if(x!=null)e.textContent=x;return e}

/* ---------- Sound: applause, a drum roll and the bleep, all made here ---------- */
var AC=null,mute=false,SND={};
try{mute=localStorage.getItem("gm-show-mute")==="1"}catch(e){}
function ac(){if(mute)return null;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==="suspended")AC.resume();return AC}catch(e){return null}}
function noise(a){if(SND.n)return SND.n;var b=a.createBuffer(1,a.sampleRate*2,a.sampleRate),d=b.getChannelData(0);for(var i=0;i<d.length;i++){var clap=Math.random()<.0016;SND.v=clap?1:(SND.v||0)*.9965;d[i]=(Math.random()*2-1)*(.22+SND.v*.8)}return SND.n=b}
function clap(sec,vol){var a=ac();if(!a)return;var s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),t=a.currentTime;s.buffer=noise(a);s.loop=true;f.type="bandpass";f.frequency.value=1500;f.Q.value=.5;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.5);g.gain.setValueAtTime(vol,t+sec*.6);g.gain.linearRampToValueAtTime(.0001,t+sec);s.connect(f).connect(g).connect(a.destination);s.start();s.stop(t+sec)}
function tone(f,sec,vol,type,at){var a=ac();if(!a)return;var o=a.createOscillator(),g=a.createGain(),t=a.currentTime+(at||0);o.type=type||"sine";o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.setValueAtTime(vol,t+sec-.02);g.gain.linearRampToValueAtTime(.0001,t+sec);o.connect(g).connect(a.destination);o.start(t);o.stop(t+sec)}
function roll(sec){for(var i=0;i<sec*14;i++)tone(82+i%2*8,.05,.05+.05*i/(sec*14),"triangle",i/14)}
function bleeps(){[[0,.42],[.55,.22],[.86,.5],[1.5,.28],[1.9,.6]].forEach(function(b){tone(1000,b[1],.07,"sine",b[0])})}

/* ---------- One character ----------
   Drawn from the front with the feet at 0,0, about 312 tall. Hands are placed and the arms bend to reach them. */
var SKIN="#b67b50",SKIN2="#94603c",SUITS=["#1d2433","#2a2f3a","#3a2230","#1f3340","#30303a","#40352b"];
function look(p){var h=hash(p.n);return{suit:SUITS[h%SUITS.length],tie:lum(p.c1)<.12?p.c2:p.c1,pin:p.c2,hair:h>>4&3,hc:["#17110e","#241812","#1b1614"][h>>7&1],big:1}}
var BOSS={suit:"#20304d",tie:"#8d1f2d",pin:GOLD,hair:4,hc:"#c9ccd2",glass:1,stache:1,big:1},GUARD={suit:"#0d0f14",tie:"#0d0f14",pin:"#0d0f14",shirt:"#22262e",hair:0,hc:"#17110e",shade:1,big:1.16,ear:1};
function path(p,close){c.beginPath();c.moveTo(p[0],p[1]);for(var i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);if(close!==0)c.closePath()}
function fillP(p,f){path(p);c.fillStyle=f;c.fill()}
function stroke(p,w,col){path(p,0);c.strokeStyle=col;c.lineWidth=w;c.lineCap=c.lineJoin="round";c.stroke()}
function ell(x,y,rx,ry,f,r){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),r||0,0,7);c.fillStyle=f;c.fill()}
function arm(sx,sy,hx,hy,side,L,fist){
  var a=58,b=56,dx=hx-sx,dy=hy-sy,d=cl(Math.hypot(dx,dy),6,a+b-1);var k=Math.atan2(dy,dx),q=Math.acos(cl((a*a+d*d-b*b)/(2*a*d),-1,1)),e=[k+q,k-q].sort(function(m,n){function v(z){return Math.sin(z)-Math.cos(z)*side}return v(n)-v(m)})[0]; // the elbow goes down and out
  var ex=sx+Math.cos(e)*a,ey=sy+Math.sin(e)*a,x=sx+Math.cos(k)*d,y=sy+Math.sin(k)*d,u=Math.atan2(y-ey,x-ex),wx=x-Math.cos(u)*9,wy=y-Math.sin(u)*9;
  stroke([sx,sy,ex,ey,wx,wy],25,tint(L.suit,-.42));stroke([sx,sy,ex,ey,wx,wy],22,L.suit);stroke([sx+side*-4,sy-3,ex+side*-3,ey-3],3,tint(L.suit,.14));
  stroke([wx-Math.cos(u)*2,wy-Math.sin(u)*2,wx+Math.cos(u)*2,wy+Math.sin(u)*2],19,L.shirt||"#f3f1ec");
  c.save();c.translate(x,y);c.rotate(u);ell(6,0,11,9.500,SKIN);if(fist)stroke([9,-5,13,-3,13,4],2,SKIN2);else{stroke([12,-5,20,-6],5,SKIN);stroke([13,0,22,0],5,SKIN);stroke([12,5,20,5],5,SKIN)}if(fist===2)stroke([12,-4,27,-5],6,SKIN);stroke([5,-8*side*-1,11,-12*side*-1],5,SKIN);c.restore();
}
function head(L,f,t){
  /* f: {turn,eye 0..2,brow,mad,mouth,look,blink,tear} */
  var tr=(f.turn||0)*6;
  ell(-25+tr*.3,3,5,8,SKIN2);ell(25+tr*.3,3,5,8,SKIN);
  if(L.ear){stroke([26,4,30,16,24,34],1.6,"#cfd6df")}
  function skull(){c.beginPath();c.moveTo(-25,-8);c.bezierCurveTo(-26,-42,26,-42,25,-8);c.bezierCurveTo(25,14,17,(f.drop||0)*5+31,0,(f.drop||0)*7+33);c.bezierCurveTo(-17,(f.drop||0)*5+31,-25,14,-25,-8);c.closePath()}
  skull();c.fillStyle=SKIN;c.fill();c.save();skull();c.clip();ell(-28,8,18,46,alpha(SKIN2,.55));ell(12+tr,10,7,5,"rgba(214,120,84,.2)");c.restore();
  /* hair */
  c.fillStyle=L.hc;c.beginPath();
  if(L.hair===4){c.moveTo(-27,0);c.bezierCurveTo(-34,-46,-4,-50,8,-44);c.bezierCurveTo(30,-46,31,-18,27,0);c.bezierCurveTo(25,-12,22,-20,14,-22);c.bezierCurveTo(-2,-18,-16,-22,-20,-20);c.bezierCurveTo(-24,-14,-25,-8,-27,0)}
  else{var up=[0,4,9,6][L.hair];c.moveTo(-26,-4);c.bezierCurveTo(-31,-46-up,31,-46-up,26,-4);c.lineTo(23,-15);c.bezierCurveTo(16,-24,-16,-24,-23,-15);c.closePath()}
  c.fill();
  if(L.hair===2)for(var i=0;i<9;i++)ell(-22+i*5.5,-34-Math.sin(i/8*3.14)*12,6,6,L.hc);
  if(L.hair===3){c.beginPath();c.moveTo(-23,-14);c.bezierCurveTo(-10,-34,14,-34,25,-20);c.lineTo(20,-38);c.lineTo(-20,-36);c.fill()}
  /* eyes and brows */
  var sq=f.mad?.62:1,ey=(f.eye==null?1:f.eye),o=f.blink?.12:1;
  [-1,1].forEach(function(s){var x=s*10+tr;
    if(L.shade||f.shades)return;
    ell(x,0,5.200+Math.max(0,ey-1)*1.300,4.200*ey*sq*o,"#fbfaf6");if(!f.blink)ell(x+(f.look||0)*2.2,.3+(f.down||0)*1.8,2.500,2.600*Math.min(1,ey*sq+.2),"#20140e");
    if(ey<=1.1)stroke([x-5,-3.4*sq*o*ey,x,-4.6*sq*o*ey,x+5,-3.4*sq*o*ey],1.500,"#5b3823");
    var by=-10-(f.brow||0)*6+(f.mad||0)*3;stroke([x-s*6,by+(f.mad||0)*5-(f.sad||0)*4,x+s*6,by-(f.mad||0)*3+(f.sad||0)*2],3.200,L.hair===4?"#9b9da3":L.hc)});
  if(L.shade||f.shades){c.fillStyle="#08090c";c.beginPath();c.roundRect(-19+tr,-6,17,12,4);c.roundRect(2+tr,-6,17,12,4);c.fill();stroke([-24,-4,24,-4],2.4,"#08090c");stroke([-15+tr,-2,-9+tr,-4],1.800,"rgba(255,255,255,.6)");stroke([7+tr,-2,13+tr,-4],1.800,"rgba(255,255,255,.6)")}
  if(L.glass){c.strokeStyle="#22262e";c.lineWidth=1.900;c.beginPath();c.roundRect(-18+tr,-7,16,13,5);c.roundRect(3+tr,-7,16,13,5);c.moveTo(-2+tr,-1);c.lineTo(3+tr,-1);c.stroke()}
  stroke([1+tr*1.300,3,4+tr*1.300,10,-2+tr*1.300,11],2,SKIN2);
  if(L.stache){c.fillStyle="#b4b7be";c.beginPath();c.moveTo(-11+tr,17);c.quadraticCurveTo(tr,9,11+tr,17);c.quadraticCurveTo(tr,15,-11+tr,17);c.fill()}
  if(f.tear)ell(11+tr,8+(t*9%12),1.700,2.700,"rgba(190,225,255,.9)");
  /* mouth */
  var m=f.mouth||"calm",mx=tr*1.1,op=0;
  if(m==="talk"||m==="yell"){op=Math.abs(Math.sin(t*11)*.7+Math.sin(t*17.3)*.4);op=m==="yell"?.45+op*.8:op*.75}
  if(m==="o"){ell(mx,21,8,9.500,"#3d1512");ell(mx,26,5,3.500,"#a8453f")}
  else if(m==="calm")stroke([mx-6,19,mx,20,mx+6,19],2.200,"#6d3527");
  else if(m==="smile"||m==="grin"){c.beginPath();c.moveTo(mx-10,16);c.quadraticCurveTo(mx,m==="grin"?31:25,mx+10,16);c.closePath();c.fillStyle="#fbfaf6";c.fill();c.strokeStyle="#6d3527";c.lineWidth=1.800;c.stroke()}
  else if(m==="smirk")stroke([mx-6,20,mx+2,20,mx+9,15],2.600,"#6d3527");
  else if(op<.12)stroke([mx-7,19,mx+7,19],2.300,"#6d3527");
  else{ell(mx,20,m==="yell"?9.5:7.5,1.5+op*8,"#3d1512");c.save();c.beginPath();c.ellipse(mx,20,m==="yell"?9.5:7.5,1.5+op*8,0,0,7);c.clip();c.fillStyle="#fbfaf6";c.fillRect(mx-9,20-op*8-2,18,op*4+1.500);c.restore()}
  if(f.bar){c.fillStyle="#050608";c.fillRect(mx-21,11,42,20);c.fillStyle="#fff";c.font="700 13px "+FONT;c.textAlign="center";c.fillText("BLEEP",mx,26)}
}
function person(o){
  var L=o.L,f=o.f||{},t=o.t||0,sit=o.sit||0,wk=o.walk||0,S=(o.s||1),bob=wk?Math.abs(Math.sin(t*7.5))*-5*wk:0,br=Math.sin(t*2+(o.ph||0))*1;
  c.save();c.translate(o.x,o.y);c.scale(S*(L.big||1),S*(L.big>1?1.05:1));if(o.rot){c.translate(0,-150);c.rotate(o.rot);c.translate(0,150)}
  var hip=mix(-140,-84,sit)+bob,sh=hip-(sit?96:98)+br*.6,pant=tint(L.suit,-.28);
  /* legs */
  if(!o.nolegs)[-1,1].forEach(function(s){var sw=Math.sin(t*7.5+(s>0?3.14:0))*wk,fx=s*(16+sit*8)+(o.kick?Math.sin(t*15+s)*26:sw*11),fy=-4-Math.max(0,sw)*15-(o.kick?22+Math.cos(t*15+s)*18:0),kx=s*mix(16,31,sit)+(o.kick?Math.cos(t*13+s)*14:sw*5),ky=mix((hip+fy)/2,-70,sit);
    stroke([s*15,hip,kx,ky,fx,fy-4],33,tint(L.suit,-.5));stroke([s*15,hip,kx,ky,fx,fy-4],29,pant);if(sit>.5)ell(kx,ky-2,16,13,tint(L.suit,-.1));ell(fx+s*4,fy+1,16,8,"#0b0c10")});
  /* neck, shirt, jacket */
  var tr=(f.turn||0)*4;
  c.fillStyle=SKIN2;c.beginPath();c.roundRect(-13,sh-24,26,34,8);c.fill();
  fillP([-22,sh-4,22,sh-4,16,sh+78,-16,sh+78],L.shirt||"#f3f1ec");
  if(!L.shirt){fillP([tr-6,sh+3,tr+6,sh+3,tr+4,sh+11,tr+9,sh+62,tr,sh+74,tr-9,sh+62,tr-4,sh+11],L.tie);stroke([tr-3,sh+26,tr+6,sh+20],2.500,"rgba(255,255,255,.28)");stroke([tr-5,sh+42,tr+7,sh+35],2.500,"rgba(255,255,255,.28)")}
  function coat(s){c.beginPath();c.moveTo(s*15,sh-9);c.bezierCurveTo(s*30,sh-7,s*50,sh-3,s*53,sh+18);c.lineTo(s*43,hip+20);c.lineTo(s<0?5:0,hip+22);c.lineTo(s<0?3:0,sh+74);c.lineTo(s*20,sh+2);c.closePath()}
  coat(-1);c.fillStyle=L.suit;c.fill();coat(1);c.fillStyle=tint(L.suit,.07);c.fill();
  c.save();coat(-1);c.clip();c.fillStyle="rgba(0,0,0,.2)";c.fillRect(-60,sh-10,24,170);c.restore();
  [-1,1].forEach(function(s){fillP([s*15,sh-10,s*31,sh+10,s*24,sh+20,s*30,sh+25,s*3,sh+75,s*1,sh+72,s*13,sh+8],tint(L.suit,s>0?.17:.1))});
  stroke([1,sh+76,2,hip+20],1.600,"rgba(0,0,0,.45)");ell(5,sh+90,2.400,2.400,"rgba(0,0,0,.6)");
  if(!L.shirt){fillP([26,sh+33,41,sh+31,40,sh+25,35,sh+28,31,sh+22,27,sh+28],L.tie);ell(-23,sh+17,3.200,3.200,L.pin)}
  if(!L.shirt)fillP([-13,sh-12,0,sh+4,-9,sh+13,-19,sh-3],"#fff"),fillP([13,sh-12,0,sh+4,9,sh+13,19,sh-3],"#e6e3dc");
  if(o.id){c.fillStyle="#e8ebf0";c.font="700 13px "+FONT;c.textAlign="center";c.fillText("SECURITY",0,sh+34)}
  /* arms: hands rest at the side unless told otherwise */
  var hl=o.hl||(sit>.5?[-24,hip-6]:[-52+Math.sin(t*7.5)*wk*-14,hip+2]),hr=o.hr||(sit>.5?[24,hip-6]:[52+Math.sin(t*7.5)*wk*14,hip+2]);
  function A1(){arm(-43,sh+13,hl[0],hl[1]+(o.hl&&o.rel!==0?0:0),1,L,o.fl)}function A2(){arm(43,sh+13,hr[0],hr[1],-1,L,o.fr)}
  if(!o.over){A1();A2()}
  c.save();c.translate((f.turn||0)*3,sh-44+(o.nod||0));c.rotate((f.tilt||0)+Math.sin(t*1.3+(o.ph||0))*.012);c.scale(1.12,1.12);head(L,f,t);c.restore();
  if(o.over){A1();A2()}
  if(o.item)o.item(hl,hr);
  c.restore();
}
/* clapping hands, in a character's own units */
function claps(t,h){var d=6+Math.abs(Math.sin(t*13+h))*15;return{hl:[-d,-172],hr:[d,-172]}}

/* ---------- Trophies: simple shapes of our own ---------- */
function metal(a,b,x0,x1){var g=c.createLinearGradient(x0,0,x1,0);g.addColorStop(0,b);g.addColorStop(.35,a);g.addColorStop(.5,"#fff6dc");g.addColorStop(.62,a);g.addColorStop(1,b);return g}
function trophy(k,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);
  var g=metal("#d9a441","#7d5319",-26,26),sv=metal("#c9d1da","#6c7683",-30,30);
  function base(w,h){c.fillStyle="#15110f";c.fillRect(-w,-h,w*2,h);c.fillStyle="#2a211c";c.fillRect(-w,-h,w*2,5);c.fillStyle=GOLD;c.fillRect(-w*.5,-h*.62,w,h*.3)}
  if(k==="heisman"){var b=metal("#a9713a","#573314",-30,34);base(30,24);stroke([-4,-52,-15,-38,-24,-27],10,b);stroke([2,-52,14,-42,10,-27],10,b);stroke([-1,-54,3,-78],17,b);stroke([4,-80,22,-82,40,-84],8,b);stroke([-2,-80,-14,-70,-6,-62],8,b);ell(-6,-65,8,5.500,"#74451f",-.5);ell(6,-94,8.500,9.500,b);stroke([1,-101,13,-99],4,"#74451f")}
  else if(k==="wooden"){base(34,18);[-2,-1,0,1,2].forEach(function(i){stroke([i*6,-18,i*11,-48,i*7,-70],7,g);ell(i*12,-54,5,5,g)});ell(0,-86,20,20,"#c56b2a");c.strokeStyle="#5a2b0e";c.lineWidth=2;c.beginPath();c.arc(0,-86,20,0,7);c.moveTo(-20,-86);c.lineTo(20,-86);c.moveTo(0,-106);c.lineTo(0,-66);c.moveTo(-14,-100);c.quadraticCurveTo(-4,-86,-14,-72);c.moveTo(14,-100);c.quadraticCurveTo(4,-86,14,-72);c.stroke()}
  else if(k==="nfl"){base(28,18);fillP([-12,-18,12,-18,5,-62,-5,-62],sv);c.save();c.translate(0,-80);c.rotate(-.5);c.beginPath();c.moveTo(-34,0);c.quadraticCurveTo(0,-32,34,0);c.quadraticCurveTo(0,32,-34,0);c.fillStyle=sv;c.fill();stroke([-10,-4,10,-4],2.500,"#5d6773");[-6,0,6].forEach(function(i){stroke([i,-8,i,0],2,"#5d6773")});c.restore()}
  else if(k==="nba"){base(26,20);stroke([-3,-46,-11,-20],8,g);stroke([3,-46,9,-33,5,-20],8,g);stroke([0,-48,1,-72],14,g);stroke([5,-74,15,-92,14,-106],7,g);stroke([-5,-72,-14,-60,-8,-50],7,g);ell(-1,-86,7.500,8.500,g);ell(14,-117,12,12,"#dfe9f5");ell(10,-121,4,4,"#fff")}
  else if(k==="mlb"){base(34,12);ell(0,-56,42,42,g);ell(0,-56,35,35,"#17325c");stroke([-18,-36,16,-78],6,"#e3bd7b");stroke([18,-36,-16,-78],6,"#e3bd7b");ell(0,-57,12,12,"#fbfaf6");c.strokeStyle="#b8322f";c.lineWidth=1.500;c.beginPath();c.arc(-13,-57,9,-.8,.8);c.moveTo(6,-50);c.arc(13,-57,9,2.300,4);c.stroke()}
  else{base(32,16);c.fillStyle=sv;c.fillRect(-26,-34,52,18);c.fillRect(-21,-52,42,16);c.fillRect(-15,-68,30,14);c.beginPath();c.moveTo(-30,-108);c.quadraticCurveTo(-26,-68,0,-68);c.quadraticCurveTo(26,-68,30,-108);c.closePath();c.fill();ell(0,-108,30,6,"#59626d");stroke([-26,-36,26,-36],1.500,"#59626d");stroke([-21,-54,21,-54],1.500,"#59626d")}
  c.restore();
}

/* ---------- The two rooms ---------- */
function view(){return{x0:cam.x-W/2/cam.k,x1:cam.x+W/2/cam.k,y0:cam.y-H/2/cam.k,y1:cam.y+H/2/cam.k}}
function beam(x,y,tx,ty,w,col,a){var g=c.createLinearGradient(x,y,tx,ty);g.addColorStop(0,alpha(col,a));g.addColorStop(1,alpha(col,0));c.globalCompositeOperation="lighter";fillP([x-8,y,x+8,y,tx+w,ty,tx-w,ty],g);c.globalCompositeOperation="source-over"}
function pool(x,y,rx,ry,col,a){c.save();c.translate(x,y);c.scale(1,ry/rx);var g=c.createRadialGradient(0,0,0,0,0,rx);g.addColorStop(0,alpha(col,a));g.addColorStop(1,alpha(col,0));c.fillStyle=g;c.globalCompositeOperation="lighter";c.fillRect(-rx,-rx,rx*2,rx*2);c.restore()}
function curtain(x0,x1,y0,y1,n){for(var i=0;i<n;i++){var a=mix(x0,x1,i/n),b=mix(x0,x1,(i+1)/n),g=c.createLinearGradient(a,0,b,0);g.addColorStop(0,"#2c0710");g.addColorStop(.45,"#8c1a2c");g.addColorStop(.7,"#5e101e");g.addColorStop(1,"#26060d");c.fillStyle=g;c.fillRect(a,y0,b-a+1,y1-y0)}}
var LEC=640,TROPH=930,FLOOR=716;
/* The stage, seen from the seats. o: {screen:"title"|"who", open:0..1, gone:true once the trophy is taken} */
function stage(t,o){
  var v=view(),col=o.col||"#4f74c9",R=show.rounds[o.r||0],k=SPORT[show.sport].kind,i;
  c.fillStyle="#0a0d18";c.fillRect(v.x0,v.y0,v.x1-v.x0,v.y1-v.y0);
  var g=c.createLinearGradient(0,-100,0,600);g.addColorStop(0,"#0b1024");g.addColorStop(1,"#1b2446");c.fillStyle=g;c.fillRect(v.x0,v.y0,v.x1-v.x0,600-v.y0);
  for(i=-3;i<16;i++){var x=i*130+20;c.fillStyle=i%2?"rgba(255,255,255,.022)":"rgba(255,255,255,.045)";c.fillRect(x,v.y0,66,600-v.y0)}
  /* screen */
  c.fillStyle=GOLD;c.fillRect(412,20,776,372);g=c.createLinearGradient(420,28,1180,384);g.addColorStop(0,"#10172f");g.addColorStop(1,o.p?tint(glow(o.p),-.45):"#26356b");c.fillStyle=g;c.fillRect(420,28,760,356);
  c.textAlign="center";c.fillStyle="#fff";
  if(o.p){var im=pic(o.p.logo);if(im){var q=230/Math.max(im.naturalWidth,im.naturalHeight);c.drawImage(im,590-im.naturalWidth*q/2,206-im.naturalHeight*q/2,im.naturalWidth*q,im.naturalHeight*q)}
    fit(o.p.n.toUpperCase(),925,205,430,64,"#fff");fit(R.award,925,256,430,32,GOLD);fit(o.p.team+(o.p.pos?", "+o.p.pos:""),925,296,430,26,"#cfd8e8")}
  else{trophy(k,540,330,2.200);fit(show.year,890,130,480,54,GOLD);fit(R.award.toUpperCase(),890,218,480,84,"#fff");fit(SPORT[show.sport].place,890,272,480,32,"#cfd8e8")}
  /* floor */
  g=c.createLinearGradient(0,596,0,800);g.addColorStop(0,"#2b1d16");g.addColorStop(1,"#6b452b");c.fillStyle=g;c.fillRect(v.x0,596,v.x1-v.x0,220);
  c.strokeStyle="rgba(0,0,0,.25)";c.lineWidth=2;for(i=-14;i<15;i++){c.beginPath();c.moveTo(800+i*90,596);c.lineTo(800+i*170,816);c.stroke()}
  c.fillStyle="#120b08";c.fillRect(v.x0,800,v.x1-v.x0,v.y1-800);c.fillStyle=GOLD;c.fillRect(v.x0,797,v.x1-v.x0,5);
  curtain(v.x0-20,250,v.y0-20,690,Math.max(5,Math.ceil((270-v.x0)/70)));curtain(1350,v.x1+20,v.y0-20,690,Math.max(5,Math.ceil((v.x1-1330)/70)));
  curtain(v.x0-20,v.x1+20,v.y0-20,-40,24);
  pool(LEC,FLOOR,230,46,"#ffe9b8",.5);pool(TROPH,FLOOR,150,34,"#ffe9b8",.4);
  if(!o.back){lectern(LEC,1);}
  /* trophy on its plinth */
  g=c.createLinearGradient(TROPH-50,0,TROPH+50,0);g.addColorStop(0,"#0f1424");g.addColorStop(.5,"#33406c");g.addColorStop(1,"#0f1424");c.fillStyle=g;c.fillRect(TROPH-46,560,92,FLOOR-560);c.fillStyle=GOLD;c.fillRect(TROPH-52,554,104,8);if(!o.gone)trophy(k,TROPH,554,1.150);
}
function fit(s,x,y,w,z,col){c.fillStyle=col;do{c.font="700 "+z+"px "+FONT}while(c.measureText(s).width>w&&(z-=2)>12);c.textAlign="center";c.fillText(s,x,y)}
function lectern(x,s){c.save();c.translate(x,FLOOR+14);c.scale(s,s);var g=c.createLinearGradient(-60,0,60,0);g.addColorStop(0,"#1a1210");g.addColorStop(.5,"#55392a");g.addColorStop(1,"#1a1210");fillP([-44,0,44,0,56,-150,-56,-150],g);fillP([-66,-150,66,-150,60,-168,-60,-168],"#6b4833");c.fillStyle=GOLD;c.fillRect(-62,-152,124,4);stroke([-16,-168,-10,-196,-4,-208],3,"#14161b");stroke([16,-168,10,-196,4,-208],3,"#14161b");ell(-4,-211,4.500,6.500,"#2b2f38");ell(4,-211,4.500,6.500,"#2b2f38");c.save();c.translate(0,-44);trophy(SPORT[show.sport].kind,0,0,.72);c.restore();c.restore()}
function lights(t,col,a){var v=view(),i;for(i=0;i<5;i++){var x=mix(v.x0,v.x1,(i+.5)/5),w=calm?0:Math.sin(t*.8+i*1.7)*180;beam(x,v.y0-10,x+w,v.y0+(v.y1-v.y0)*.92,90,i%2?col:"#fff1cf",a||.16)}}
/* heads in the front rows, against the stage */
function front(t,cheer){var v=view();for(var r=0;r<2;r++)for(var x=Math.floor(v.x0/92)-1;x*92<v.x1+92;x++){var h=rnd(x*31+r*977+500),px=x*92+r*46+h*20,py=868+r*52+(calm?0:Math.sin(t*(cheer?9:1.2)+h*20)*(cheer?7:1.500));c.fillStyle=r?"#04050a":"#090c16";c.beginPath();c.ellipse(px,py,23,28,0,0,7);c.fill();c.beginPath();c.roundRect(px-46,py+22,92,140,34);c.fill();if(cheer&&h>.55){stroke([px-34,py+40,px-40,py-22,px-20,py-52],13,c.fillStyle);stroke([px+34,py+40,px+40,py-22,px+20,py-52],13,c.fillStyle)}}}

/* The seats, seen from the stage: rows of people drawn once, then moved */
function tile(row,up){
  var key=row+(up?"u":"")+Math.round(DPR*10);if(rowC[key])return rowC[key];
  var s=1.250,w=1200,h=230,q=document.createElement("canvas");q.width=w*s;q.height=h*s;var keep=c;c=q.getContext("2d");c.scale(s,s);
  for(var i=0;i<13;i++){var a=row*131+i*17+3,x=i*w/13+46+rnd(a)*12,y=118+rnd(a+1)*12,sk=["#c98f67","#8a5a3c","#e0b08a","#6a4430","#b57a52"][Math.floor(rnd(a+2)*5)],hc=["#15100e","#3a2417","#6b4a2a","#8d8d92","#241b18"][Math.floor(rnd(a+3)*5)],co=["#2b3350","#51303c","#2f4a45","#4a4458","#5a4a38","#22252f","#6a2f36"][Math.floor(rnd(a+4)*7)],f=rnd(a+5);
    if(up){var cy=rnd(a+6)>.45;stroke([x-32,y+62,x-(cy?40:26),y+28,x-(cy?22:5),y-(cy?46:-34)],15,co);stroke([x+32,y+62,x+(cy?40:26),y+28,x+(cy?22:5),y-(cy?46:-34)],15,co);ell(x-(cy?22:5),y-(cy?50:-32),8,9,sk);ell(x+(cy?22:5),y-(cy?50:-32),8,9,sk)}
    if(f>.6){c.fillStyle=hc;c.beginPath();c.roundRect(x-26,y-30,52,66,24);c.fill()}
    c.fillStyle=co;c.beginPath();c.roundRect(x-41,y+31,82,150,26);c.fill();fillP([x-12,y+30,x+12,y+30,x,y+62],f>.6?sk:"#e9e6df");c.fillStyle=sk;c.fillRect(x-8,y+16,16,20);ell(x,y,20,24,sk);
    c.fillStyle=hc;c.beginPath();c.moveTo(x-21,y-1);c.bezierCurveTo(x-25,y-36,x+25,y-36,x+21,y-1);c.bezierCurveTo(x+15,y-17,x-15,y-17,x-21,y-1);c.fill();
    ell(x-7,y,1.900,2.200,"#1d120d");ell(x+7,y,1.900,2.200,"#1d120d");if(up)ell(x,y+11,5,4.500,"#4a1a16");else stroke([x-4,y+11,x+4,y+11],1.700,"#5d2e22")}
  c.globalCompositeOperation="source-atop";c.fillStyle="rgba(9,12,28,"+(.34+row*.075)+")";c.fillRect(0,0,w,h);c=keep;return rowC[key]=q}
function house(t,o){
  var v=view(),ch=o.cheer||0,r,x;c.fillStyle="#070913";c.fillRect(v.x0,v.y0,v.x1-v.x0,v.y1-v.y0);
  var g=c.createLinearGradient(0,-400,0,300);g.addColorStop(0,"#05060c");g.addColorStop(1,"#1a1730");c.fillStyle=g;c.fillRect(v.x0,v.y0,v.x1-v.x0,300-v.y0+1);
  /* balcony */
  for(r=0;r<2;r++){var by=-330-r*300;c.fillStyle="#1c1420";c.fillRect(v.x0,by,v.x1-v.x0,46);c.fillStyle=alpha(GOLD,.55);c.fillRect(v.x0,by,v.x1-v.x0,4);for(x=Math.floor(v.x0/150);x*150<v.x1;x++)pool(x*150+70,by+26,60,40,"#ffd58a",.35)}
  for(r=8;r>=0;r--){var s=1-r*.062,y=420-r*74,off=(r%2)*48+800;
    c.fillStyle=r%2?"#2a0d18":"#321020";c.fillRect(v.x0,y+95*s,v.x1-v.x0,90);
    var up=ch>.02,im=tile(r,up&&(ch>.5)),w=1200*s,h=230*s,b=calm?0:Math.sin(t*(up?10:1)+r*1.9)*(up?6:1),lift=ez(ch)*34*s;
    for(x=Math.floor((v.x0-off)/w);off+x*w<v.x1;x++)c.drawImage(im,off+x*w,y-30-lift+b,w,h)}
  g=c.createLinearGradient(0,540,0,820);g.addColorStop(0,"#1a0d14");g.addColorStop(1,"#3a1722");c.fillStyle=g;c.fillRect(v.x0,560,v.x1-v.x0,v.y1-560+10);
}
function seat(x){c.fillStyle="#5c1322";c.beginPath();c.roundRect(x-64,508,128,170,[26,26,8,8]);c.fill();c.fillStyle="#7c1c30";c.beginPath();c.roundRect(x-55,517,110,150,[20,20,6,6]);c.fill();c.fillStyle="#3b0b16";c.fillRect(x-72,628,18,72);c.fillRect(x+54,628,18,72);c.fillStyle="#6c1829";c.fillRect(x-58,662,116,26)}
/* the finalists' row. o.win: index of the winner once he's known, o.rise: 0..1, o.hot: who the light is on */
function row(t,o){
  var P=o.P,n=P.length,i;
  for(i=0;i<n;i++)if(!(o.empty&&i===o.win))seat(seatX(i,n));if(o.empty)seat(seatX(o.win,n));
  for(i=0;i<n;i++){var x=seatX(i,n),w=o.win===i,up=o.rise||0,q={x:x,y:742,s:1.080,L:look(P[i]),t:t+i*3.700,ph:i,sit:1,f:{blink:(t+i*1.300)%3.400<.12,look:Math.sin(t*.7+i*2)*.6,mouth:"calm"}};
    if(o.hot===i)q.f={mouth:"smile",look:0,brow:.2,blink:q.f.blink},q.nod=Math.sin(t*3)*1.500;
    if(o.tense){q.f.brow=.4;q.f.sad=.5;q.f.look=0;q.hl=[-10,-104+Math.sin(t*9)*1.500];q.hr=[10,-104+Math.sin(t*9+1)*1.500]}
    if(o.win!=null&&!w){var k=claps(t,i),d=x<seatX(o.win,n)?1:-1;q.hl=[k.hl[0]+d*10,-126];q.hr=[k.hr[0]+d*10,-126];q.f={mouth:"smile",look:d,turn:d*.8,blink:q.f.blink}}
    if(w){if(o.empty)continue;q.sit=1-ez(up);q.over=1;var a=ez2(o.shock||0),hy=mix(-140,-84,q.sit)-98-52;
      q.hl=[mix(-24,-37,a),mix(-92,hy-4,a)];q.hr=[mix(24,37,a),mix(-92,hy-4,a)];q.f={mouth:a>.2?"o":"calm",eye:1+a*.75,brow:a*1.300,drop:a};if(!calm)q.x+=Math.sin(t*38)*a*1.200}
    person(q)}
}
function seatX(i,n){return 800+(i-(n-1)/2)*(n>4?205:235)}
function confetti(t,p){if(calm||t<0)return;var v=view(),n=130,C=[p.c1,p.c2,GOLD,"#ffffff"];for(var i=0;i<n;i++){var a=rnd(i*7+1),b=rnd(i*7+2),q=rnd(i*7+3),y=v.y0-60+((t*(170+q*130)+b*900)-900*(1-Math.min(1,t*.5+b*.4)));if(y>v.y1||y<v.y0)y=v.y0+((y-v.y0)%(v.y1-v.y0)+(v.y1-v.y0))%(v.y1-v.y0);if(t<b*1.600)continue;c.save();c.translate(mix(v.x0,v.x1,a)+Math.sin(t*2+i)*24,y);c.rotate(t*3*(q-.5)*3+i);c.scale(1,Math.cos(t*6+i));c.fillStyle=C[i%4];c.fillRect(-6,-4,12,8);c.restore()}}
function vig(a){var g=c.createRadialGradient(W/2,H*.45,Math.min(W,H)*.35,W/2,H*.5,Math.max(W,H)*.75);g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(2,3,8,"+a+")");c.fillStyle=g;c.fillRect(0,0,W,H)}

/* ---------- Camera: each shot says what has to be in frame, wide and tall screens apart ---------- */
function frame(a,b){var r=PORT&&b?b:a;return{x:r[0],y:r[1],k:Math.min(W/r[2],H/r[3])}}
function aim(f,g,t){var u=calm?1:ez(t||0),a=f,b=g||f;cam={x:mix(a.x,b.x,u),y:mix(a.y,b.y,u),k:mix(a.k,b.k,u)};world()}
function world(){c.setTransform(DPR,0,0,DPR,0,0);c.translate(W/2,H/2);c.scale(cam.k,cam.k);c.translate(-cam.x,-cam.y)}
function flat(){c.setTransform(DPR,0,0,DPR,0,0)}
function spot(x,y){return[(x-cam.x)*cam.k+W/2,(y-cam.y)*cam.k+H/2]}
var WIDE=function(){return frame([800,420,1240,840],[800,520,800,1120])};
function podium(){return frame([800,430,1100,780],[770,540,860,1140])}

/* ---------- The shots ---------- */
function order(R){var P=R.people.slice(0,5),a=P.map(function(p,i){return[p,hash(p.n+show.year)+i]}).sort(function(x,y){return x[1]-y[1]}).map(function(x){return x[0]});return a}
function build(){
  shots=[];var first=true;
  show.rounds.forEach(function(R,ri){
    var P=order(R),win=R.people[0],wi=P.indexOf(win),n=P.length,K=SPORT[show.sport],G=glow(win);
    if(first)shots.push({d:4.600,on:function(){clap(4.400,.1)},draw:function(t){aim(frame([800,330,900,560],[800,360,800,900]),WIDE(),t/4);stage(t,{r:ri});lights(t,"#6f8ff0",.2);front(t,1)},say:[]});
    shots.push({d:2+n*1.900,draw:function(t){
      var u=t-1.500,i=cl(Math.floor(u/1.900),0,n-1),f=function(i){return frame([seatX(i,n),540,620,440],[seatX(i,n),560,330,640])},all=frame([800,450,Math.max(900,n*215+160),700],[800,470,560,1000]);
      if(u<0)aim(all,f(0),(t-.5)/1);else{var w=u-i*1.900;aim(i?f(i-1):f(0),f(i),w/.6)}
      house(t,{});row(t,{P:P,hot:u>=0?i:null});pool(seatX(i,n),560,190,210,"#fff0c8",u>=0?.16:0)},
      say:[["plain","The finalists","",0]].concat(P.map(function(p,i){return["low",p.n,[p.team,p.pos].filter(Boolean).join(", "),1.500+i*1.900,p]}))});
    if(first)shots.push({d:4.400,on:function(){clap(3.800,.09)},draw:function(t){aim(WIDE(),podium(),t/4);var u=ez(t/3.600);stage(t,{r:ri,back:1});var x=mix(1420,LEC,u);person({x:x,y:FLOOR-4,s:1.120,L:BOSS,t:t,walk:calm||u>.97?0:1,f:{turn:u<.97?-1:0,mouth:"smile",look:u<.97?-1:0},hr:u>.3&&u<.7?[62,-262+Math.sin(t*10)*5]:null});lectern(LEC,1);front(t,1);lights(t,"#6f8ff0",.1)},say:[["low",K.who,"Presenting the "+R.award]]});
    var lines=(first?K.talk:[]).concat(R.intro?[R.intro]:[]).concat(first||R.intro?[]:["We have one more to give out."]);
    shots.push({d:lines.length*3.700,draw:function(t){bossTalk(t,ri,0)},say:lines.map(function(l,i){return["cap",l,K.who,i*3.700]})});
    shots.push({d:2.900,on:function(){roll(6)},draw:function(t){bossTalk(t,ri,1)},say:[["cap","And the "+R.award+" goes to\u2026",K.who,0]]});
    shots.push({d:3.200,draw:function(t){aim(frame([800,470,Math.max(820,n*215+60),620],[800-(n-1)*70,520,480,820]),frame([800,480,Math.max(760,n*205),560],[800+(n-1)*70,520,480,820]),t/3.200);house(t,{});c.fillStyle="rgba(3,4,10,.38)";var v=view();c.fillRect(v.x0,v.y0,v.x1-v.x0,v.y1-v.y0);row(t,{P:P,tense:1});var x=800+Math.sin(t*2.300)*(n-1)*105;pool(calm?800:x,580,calm?500:170,230,"#fff3d2",.3)},say:[]});
    shots.push({d:4.200,on:function(){clap(9,.17);tone(523,.5,.05,"triangle");tone(659,.5,.05,"triangle",.12);tone(784,.9,.05,"triangle",.24)},draw:function(t){
      var x=seatX(wi,n);aim(frame([x,520,680,480],[x,560,360,700]),frame([x,430,560,400],[x,500,340,640]),t/1.600);if(!calm)c.translate(Math.sin(t*50)*cl(.5-t,0,1)*10,0);
      house(t,{cheer:ez2((t-.25)/.8)});row(t,{P:P,win:wi,shock:cl((t-.1)/.35,0,1),rise:(t-1)/.9});pool(x,480,240,260,"#fff0c8",.22);confetti(t-.4,win)},say:[["big",win.n,[win.team,win.pos].filter(Boolean).join(", "),0,win]]});
    shots.push({d:5,draw:function(t){aim(WIDE(),podium(),t/4);var u=ez(t/2.900),x=mix(-40,LEC-120,u),g=t>3.300;stage(t,{r:ri,p:win,back:1,gone:1});
      person({x:LEC+72,y:FLOOR-4,s:1.120,L:BOSS,t:t,f:{turn:-.8,mouth:"smile",look:-1},hl:g?[-70,-196]:[-20,-182],hr:g?null:[20,-182],item:g?null:function(){trophy(K.kind,0,-178,.62)}});
      person({x:x,y:FLOOR-2,s:1.120,L:look(win),t:t,walk:calm||u>.98?0:1,f:{turn:.8,mouth:t<1.500?"o":"grin",eye:1.200,brow:.8,look:1},hr:t>2.900?[62,-190]:null,item:g?function(hl){trophy(K.kind,-40,-168,.62)}:null,hl:g?[-38,-160]:null});
      lectern(LEC,1);front(t,1);confetti(t+2,win);lights(t,G,.14)},say:[["low",win.n,R.award+" winner",0,win]]});
    if(win.mine)shots.push({hold:1,d:1e9,draw:function(t){close(t,win,"idle")},say:[["pick",win.n]]});
    else thanks(win,"t",ri);
    first=false;
  });
  shots.push({d:4.200,end:1,draw:function(t){var p=show.rounds[show.rounds.length-1].people[0];aim(WIDE());stage(t,{r:show.rounds.length-1,p:p,gone:1});var v=view(),u=ez(t/1.600),m=(v.x1-v.x0)/2*u+10,n=Math.ceil(m/75);if(t>.02){curtain(v.x0-20,v.x0+m,v.y0-20,v.y1,n+1);curtain(v.x1-m,v.x1+20,v.y0-20,v.y1,n+1)}front(t,1)},on:function(){clap(4,.1)},say:[["end"]]});
}
function bossTalk(t,ri,env){aim(frame([LEC+60,470,620,440],[LEC,470,380,660]),frame([LEC+50,460,560,400],[LEC,460,360,620]),t/7);stage(t,{r:ri,back:1});
  var o=ez((t-.4)/.8);person({x:LEC,y:FLOOR-4,s:1.120,L:BOSS,t:t,f:env?{mouth:t<1.700?"talk":"smile",down:t<1.700?0:1,brow:.4}:{mouth:t%3.700<2.900?"talk":"smile",look:Math.sin(t*.8)*.7,blink:t%2.900<.12,turn:Math.sin(t*.6)*.35},
    hl:env?[-30,-196]:[-46-Math.sin(t*1.700)*8,-178-Math.max(0,Math.sin(t*1.700))*24],hr:env?[34,-196-o*6]:[46,-172],over:1,item:env?function(){c.fillStyle="#efe3c4";c.fillRect(-34,-218,68,44);c.strokeStyle="#a98b4a";c.lineWidth=2;c.strokeRect(-34,-218,68,44);c.beginPath();c.moveTo(-34,-218);c.lineTo(0,-218+mix(22,-26,o));c.lineTo(34,-218);c.stroke();if(o>.7){c.fillStyle="#fff";c.fillRect(-26,-240,52,30);stroke([-16,-230,16,-230],2.500,"#8b93a0");stroke([-16,-222,8,-222],2.500,"#8b93a0")}}:null});lectern(LEC,1)}

/* The winner at the microphones, close up */
function close(t,p,m,u){
  var X=800,G=glow(p),L=look(p),s=1.700,v,i,lean=0,q={x:X,y:930,s:s,L:L,t:t,nolegs:1,over:1,f:{mouth:"talk",blink:t%3.100<.12}};
  var A=frame([800,500,900,620],[800,560,420,980]),B=frame([800,495,800,560],[800,555,400,940]);aim(A,B,t/6);if(m==="m"&&!calm)c.translate(Math.sin(t*41)*1.700,Math.cos(t*37)*1.300);if(m==="x"&&!calm)c.translate(Math.sin(t*47)*4,Math.cos(t*39)*3);
  v=view();var g=c.createLinearGradient(0,v.y0,0,v.y1);g.addColorStop(0,"#070a14");g.addColorStop(1,tint(G,-.55));c.fillStyle=g;c.fillRect(v.x0,v.y0,v.x1-v.x0,v.y1-v.y0);
  var im=pic(p.logo);for(i=-6;i<7;i++)for(var j=-3;j<6;j++){var x=800+i*190+(j&1)*95,y=430+j*150;if(im&&(i+j&1)===0){c.globalAlpha=.13;var z=84/Math.max(im.naturalWidth,im.naturalHeight);c.drawImage(im,x-im.naturalWidth*z/2,y-im.naturalHeight*z/2,im.naturalWidth*z,im.naturalHeight*z);c.globalAlpha=1}else{c.globalAlpha=.16;trophy(SPORT[show.sport].kind,x,y+34,.62);c.globalAlpha=1}}
  pool(800,420,520,420,G,.35);pool(300+(calm?0:Math.sin(t*.7)*60),240,240,240,"#fff1cf",.16);pool(1310,300,220,220,"#fff1cf",.14);
  if(m==="idle"){q.f={mouth:"smile",brow:.5,look:Math.sin(t*.9)*.8,blink:t%2.700<.12};q.hl=[-52,-142];q.hr=[52,-142]}
  if(m==="t"){q.f.brow=.5;q.f.look=Math.sin(t)*.5;q.hl=[-52,-142];q.hr=[50+Math.sin(t*2)*6,-160-Math.max(0,Math.sin(t*2))*18]}
  if(m==="h"){q.f.sad=.8;q.f.brow=.3;q.f.tear=t>1;q.f.down=Math.sin(t*.8)>.2?1:0;q.f.tilt=.06;q.hl=[-52,-142];q.hr=[-14,-178]}
  if(m==="a"){var o=ez2((t-.2)/.6);q.f={mouth:t%3.600<2.700?"talk":"smirk",shades:1,turn:Math.sin(t*.9)*.35,tilt:-.07,brow:.4};var k=Math.sin(t*1.500)>0;q.hl=k?[mix(-52,-104,o),mix(-142,-226,o)]:[-16,-186];q.hr=[mix(52,104,o),mix(-142,-226,o)];q.fl=k?0:2;if(!calm)q.nod=-1}
  if(m==="m"){q.f={mouth:"yell",mad:1,look:0};q.hl=[-54,-140];q.fl=1;q.fr=2;var j2=Math.sin(t*9)>0?1:0;q.hr=[64-j2*16,-196-j2*10];q.nod=j2*3}
  if(m==="x"){q.f={mouth:"yell",mad:1,look:Math.sin(t*5),bar:1,turn:Math.sin(t*6)*.6,tilt:Math.sin(t*8)*.06};q.fl=q.fr=1;q.hl=[-70+Math.sin(t*11)*18,-226+Math.cos(t*9)*26];q.hr=[70+Math.sin(t*12)*18,-226+Math.sin(t*10)*26]}
  if(m==="x"&&t>2.300){var e=ez2((t-2.300)/.6),bx=mix(300,X-108,e);person({x:bx,y:930,s:s,L:BOSS,t:t,nolegs:1,f:{mouth:"o",eye:1.500,brow:1,turn:1,look:1,sad:1},hl:[-40,-150]})}
  person(q);
  if(m==="x"&&t>2.600){var w=ez2((t-2.600)/.4);c.save();c.translate(X,930);c.scale(s,s);arm(-66,-222,mix(-70,26,w),-172,1,BOSS,1);c.restore()}
  if(m==="a"&&!calm)for(i=0;i<7;i++){var h=(t*.7+i*.37)%1,a=i*2.399,r=150+i*26;c.globalAlpha=Math.sin(h*3.140);star(800+Math.cos(a)*r*1.500,400+Math.sin(a)*r*.8,14*Math.sin(h*3.140));c.globalAlpha=1}
  /* desk and microphones */
  g=c.createLinearGradient(560,0,1040,0);g.addColorStop(0,"#1a1210");g.addColorStop(.5,"#5d3e2d");g.addColorStop(1,"#1a1210");fillP([585,760,1015,760,985,1700,615,1700],g);fillP([560,726,1040,726,1030,764,570,764],"#74503a");c.fillStyle=GOLD;c.fillRect(566,760,468,6);
  stroke([752,728,772,676],6,"#14161b");stroke([848,728,828,676],6,"#14161b");ell(775,664,11,16,"#2b2f38",.3);ell(825,664,11,16,"#2b2f38",-.3);
  trophy(SPORT[show.sport].kind,PORT?935:965,727,1.250);
  if(m==="m")pool(800,420,700,560,"#c0201c",.16);
}
function star(x,y,r){c.fillStyle="#ffe9a8";c.beginPath();for(var i=0;i<8;i++){var a=i*Math.PI/4,q=i%2?r*.22:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.fill()}
/* Security takes over */
function drag(t,p,ri){
  aim(WIDE(),podium(),t/2);var u=ez((t-1.900)/3.600),run=ez2((t-.2)/1.400),out=mix(LEC-10,1640,u),mv=t>1.900,b=ez((t-2.100)/.8);stage(t,{r:ri,p:p,back:1,gone:1});
  if(!mv)person({x:LEC+34,y:FLOOR-6,s:1.120,L:BOSS,t:t,f:{mouth:"o",eye:1.500,turn:-1,sad:1,brow:1},rot:.05});
  if(mv)lectern(LEC,1);
  var gx=mv?out-122:mix(-120,LEC-150,run),hx=mv?out+122:mix(1600,LEC+165,run),wk=calm?0:1.150;
  person({x:hx,y:FLOOR+2,s:1.120,L:GUARD,id:1,t:t*1.250,walk:wk,f:{turn:mv?1:-1,mouth:"calm"},hl:run>.8?[-86,-206]:null,fl:1});
  person({x:out,y:FLOOR-(mv?14:0),s:1.120,L:look(p),t:t,rot:mv?-.16+(calm?0:Math.sin(t*9)*.07):0,kick:mv&&!calm?1:0,f:{mouth:"yell",mad:1,bar:1,turn:-.8,look:-1},fl:1,fr:1,over:1,hl:[-88+Math.sin(t*12)*14,-250+Math.cos(t*10)*20],hr:[84+Math.sin(t*11)*14,-252+Math.sin(t*13)*20]});
  person({x:gx,y:FLOOR+4,s:1.120,L:GUARD,id:1,t:t*1.250+1,walk:wk,f:{turn:1,mouth:"calm"},hr:run>.8?[88,-200]:null,fr:1});
  if(!mv){lectern(LEC,1)}
  if(!mv&&t>.1){c.save();c.translate(LEC+34,FLOOR-6);c.scale(1.120,1.120);arm(-36,-222,-74,-176,1,BOSS,1);c.restore()}
  if(mv)person({x:mix(LEC+34,LEC-128,b),y:FLOOR+2,s:1.120,L:BOSS,t:t,walk:!calm&&b<.97?1:0,f:{mouth:t>5?"talk":"calm",turn:t<4.600?1:0,look:t<4.600?1:0,sad:1,brow:.6},hl:t>4?[-6,-196]:null,hr:t>4?[8,-200]:null,over:1});
  front(t,0)}
function thanks(p,m,ri,at){
  var l=m==="t"?THANKS:m==="x"?BLEEP:[SPORT[show.sport].say[m],MORE[m]],add=[];
  if(m==="x"){add.push({d:4.600,on:function(){bleeps();setTimeout(function(){if(show)bleeps()},2500)},draw:function(t){close(t,p,m)},say:l.map(function(s,i){return["bub",s,p.n,i*1.150,p]})});
    add.push({d:7.400,on:function(){bleeps()},draw:function(t){drag(t,p,ri)},say:[["cap","#@%&!! &$#@! %@#$!!",p.n,0],["cap","Security! Security, please!",SPORT[show.sport].who,1.700],["cap","@#$%&!! #&@%!",p.n,3.400],["cap","Well. Congratulations to our winner.",SPORT[show.sport].who,4.900]]})}
  else add.push({d:7,on:function(){if(m!=="m")setTimeout(function(){if(show)clap(3.500,m==="h"?.15:.08)},3300)},draw:function(t){close(t,p,m)},say:l.map(function(s,i){return["bub",s,p.n,i*3.400,p]})});
  if(at==null)shots=shots.concat(add);else Array.prototype.splice.apply(shots,[at,0].concat(add));
}

/* ---------- The words over the picture ---------- */
var CSS='#aw-show{all:initial;position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#05060c;color:#fff;overflow:hidden;font:500 17px/1.35 Barlow,system-ui,sans-serif;z-index:2147483000}'
+'#aw-show:not([open]){display:none}#aw-show::backdrop{background:#05060c}#aw-show *{box-sizing:border-box;letter-spacing:0;text-transform:none}#aw-show canvas{position:absolute;inset:0;width:100%;height:100%;display:block}'
+'#aw-show button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}#aw-show button:focus-visible{outline:3px solid #fff;outline-offset:3px}'
+'#aw-show .aw-top{position:absolute;z-index:4;top:max(14px,env(safe-area-inset-top));right:16px;display:flex;gap:8px}#aw-show .aw-top button{min-height:44px;padding:0 16px;display:flex;align-items:center;border-radius:10px;background:rgba(8,11,20,.72);font-size:15px;font-weight:600}#aw-show .aw-top button:hover{background:rgba(40,50,80,.85)}'
+'#aw-show .aw-note{position:absolute;z-index:3;left:18px;top:calc(max(14px,env(safe-area-inset-top)) + 12px);margin:0;font-size:13px;color:#c3cbd9;text-shadow:0 1px 3px #000}'
+'#aw-show .aw-say{position:absolute;z-index:2;left:0;right:0;bottom:0;padding:0 24px max(34px,calc(env(safe-area-inset-bottom) + 24px));display:flex;flex-direction:column;align-items:center;pointer-events:none}'
+'#aw-show .aw-say>*{animation:aw-in .35s cubic-bezier(.2,.8,.2,1) both}@keyframes aw-in{from{opacity:0;transform:translateY(14px)}}'
+'#aw-show .cap{max-width:760px;padding:16px 24px;border-radius:14px;background:rgba(6,8,16,.86);font-size:clamp(18px,2.1vw,26px);line-height:1.3;text-align:center}#aw-show .cap small{display:block;margin-bottom:4px;color:#e9c46a;font-size:15px;font-weight:600}'
+'#aw-show .low{display:flex;align-items:center;gap:16px;min-width:min(420px,100%);max-width:680px;padding:12px 26px 12px 16px;border-radius:14px;background:rgba(6,8,16,.88)}#aw-show .low i{flex:none;width:58px;height:58px;border-radius:12px;background:#fff center/46px no-repeat}#aw-show .low b,#aw-show .big b,#aw-show .ttl b{display:block;font:700 34px/1.05 "Barlow Condensed","Arial Narrow",sans-serif}#aw-show .low span{display:block;color:#cdd6e4;font-size:16px}#aw-show .low em{display:block;color:#fff;font-style:normal;font-size:16px}'
+'#aw-show .big{padding:14px 44px 18px;border-radius:16px;background:var(--k);color:var(--n);text-align:center}#aw-show .big b{font-size:clamp(44px,8vw,96px);line-height:.95}#aw-show .big span{font-size:clamp(17px,2vw,22px);font-weight:600}'
+'#aw-show .ttl{text-align:center;padding:12px 30px 16px;border-radius:16px;background:rgba(6,8,16,.82)}#aw-show .ttl b{font-size:clamp(36px,6vw,72px);line-height:1}#aw-show .ttl span{color:#e9c46a;font-size:clamp(17px,2vw,22px);font-weight:600}#aw-show .ttl button{pointer-events:auto;margin-top:16px;min-height:48px;padding:0 26px;border-radius:12px;background:#e9c46a;color:#17120a;font-weight:700;font-size:17px}#aw-show .ttl button:hover{background:#f6d88b}'
+'#aw-show .bubs{position:absolute;z-index:3;inset:0;pointer-events:none}#aw-show .bub{position:absolute;pointer-events:auto;width:var(--w);padding:16px 20px;border-radius:22px;background:#fff;color:#10131b;font-size:19px;line-height:1.28;font-weight:600;text-align:left;filter:drop-shadow(0 6px 14px rgba(0,0,0,.45));animation:aw-pop .4s cubic-bezier(.2,.9,.25,1) both;transform-origin:var(--ox) var(--oy)}'
+'@keyframes aw-pop{from{opacity:0;transform:scale(.6)}}#aw-show .bub small{display:block;margin-bottom:3px;font-size:14px;font-weight:600;color:#5a6373}#aw-show button.bub:hover,#aw-show button.bub:focus-visible{background:#ffe9b0}#aw-show .bub svg{position:absolute;overflow:visible;fill:#fff;pointer-events:none}#aw-show button.bub:hover svg,#aw-show button.bub:focus-visible svg{fill:#ffe9b0}#aw-show .bub.said{font-size:clamp(21px,2.3vw,30px);padding:20px 26px}#aw-show .bub.x{font-family:"Barlow Condensed","Arial Narrow",sans-serif;font-weight:700;color:#b3141b;font-size:clamp(28px,3.4vw,46px)}#aw-show .bub.x small{font-family:Barlow,system-ui,sans-serif}#aw-show button.bub.x{font-size:26px}'
+'#aw-show .ask:focus{outline:none}#aw-show .ask{position:absolute;left:0;right:0;margin:0;text-align:center;font:700 clamp(26px,3.4vw,42px)/1.1 "Barlow Condensed","Arial Narrow",sans-serif;text-shadow:0 2px 10px #000;padding:0 20px}'
+'@media (max-width:640px){#aw-show .aw-note{left:0;right:0;text-align:center;top:calc(max(14px,env(safe-area-inset-top)) + 52px)}#aw-show .aw-say{padding-left:14px;padding-right:14px}#aw-show .bub{padding:12px 14px;font-size:16px;border-radius:18px}#aw-show button.bub.x{font-size:21px}#aw-show .low b{font-size:27px}#aw-show .big{padding:12px 24px 16px}}'
+'@media (prefers-reduced-motion:reduce){#aw-show .aw-say>*,#aw-show .bub{animation:none}}';
function low(s,cls){var d=E("div",cls||"low"),p=s[4];if(p){d.style.setProperty("--k",p.c1);d.style.setProperty("--n",lum(p.c1)>.58?"#0a0d14":"#fff")}if(!cls&&p){var i=E("i");if(p.logo)i.style.backgroundImage='url("'+p.logo+'")';d.appendChild(i)}var g=E("div");g.appendChild(E("b","",s[1]));if(s[2])g.appendChild(E("span","",s[2]));if(!cls&&p&&p.line)g.appendChild(E("em","",p.line));d.appendChild(g);return d}
/* a bubble beside the face, its tail pointing at the mouth */
function bubble(tag,cls,x,y,w,fx,fy){var b=E(tag,"bub "+cls);b.style.left=x+"px";b.style.top=y+"px";b.style.setProperty("--w",w+"px");b.aimAt=[fx,fy];return b}
function tail(b){var r={x:b.offsetLeft,y:b.offsetTop,w:b.offsetWidth,h:b.offsetHeight},f=b.aimAt,cx=cl(f[0],r.x+26,r.x+r.w-26),cy=cl(f[1],r.y+24,r.y+r.h-24),side=f[0]<r.x||f[0]>r.x+r.w,sx=side?(f[0]<r.x?r.x+1:r.x+r.w-1):cx,sy=side?cy:(f[1]<r.y?r.y+1:r.y+r.h-1),dx=f[0]-sx,dy=f[1]-sy,d=Math.hypot(dx,dy)||1,m=Math.min(46,d*.6),tx=sx+dx/d*m,ty=sy+dy/d*m,p=side?[[sx,sy-13],[tx,ty],[sx,sy+13]]:[[sx-13,sy],[tx,ty],[sx+13,sy]];
  var s=document.createElementNS("http://www.w3.org/2000/svg","svg"),q=document.createElementNS("http://www.w3.org/2000/svg","path");s.setAttribute("width",1);s.setAttribute("height",1);s.style.left=s.style.top="0";q.setAttribute("d","M"+p.map(function(a){return(a[0]-r.x).toFixed(1)+" "+(a[1]-r.y).toFixed(1)}).join("L")+"Z");s.appendChild(q);s.setAttribute("aria-hidden","true");b.appendChild(s);b.style.setProperty("--ox",(tx-r.x)+"px");b.style.setProperty("--oy",(ty-r.y)+"px")}
/* where the winner's face lands on screen in the close-up */
function face(){var A=frame([800,495,800,560],[800,555,400,940]);return{x:(800-A.x)*A.k+W/2,y:(478-A.y)*A.k+H/2,r:62*A.k}}
function words(s){
  el.say.textContent="";el.bubs.textContent="";if(!s)return;var k=s[0],d,f=face();
  if(k==="plain"){d=E("div","ttl");d.appendChild(E("b","",s[1]));el.say.appendChild(d)}
  if(k==="low")el.say.appendChild(low(s));if(k==="big")el.say.appendChild(low(s,"big"));
  if(k==="cap"){d=E("div","cap");d.appendChild(E("small","",s[2]));d.appendChild(document.createTextNode(s[1]));el.say.appendChild(d)}
  if(k==="end"){d=E("div","ttl");show.rounds.forEach(function(R){d.appendChild(E("b","",R.people[0].n));d.appendChild(E("span","",show.year+" "+R.award))});var g=E("div"),b=E("button","","Back to My GM");b.type="button";b.onclick=finish;g.appendChild(b);d.appendChild(g);el.say.appendChild(d);b.focus({preventScroll:true})}
  if(k==="bub"){var w=PORT?W-32:Math.min(430,W/2-f.r-104),x=PORT?16:f.x+f.r+84,y=PORT?f.y+f.r*2.900:f.y-f.r*1.500;d=bubble("div","said"+(/[a-z]/i.test(s[1])?"":" x"),x,y,w,f.x+(PORT?0:f.r*.7),f.y+f.r*.55);d.appendChild(E("small","",s[2]));d.appendChild(document.createTextNode(s[1]));el.bubs.appendChild(d);tail(d)}
  if(k==="pick"){
    var q=SPORT[show.sport].say,l=[["h",q.h],["a",q.a],["m",q.m],["x",BLEEP[0]]],bw=PORT?Math.min(420,W-32):Math.min(360,W/2-f.r-76),ask=E("p","ask","What does "+s[1]+" say?");ask.id="aw-ask";el.bubs.appendChild(ask);
    var bs=l.map(function(o,i){var b=bubble("button",o[0]==="x"?"x":"",0,0,bw,f.x,f.y+f.r*.4);b.type="button";b.appendChild(E("small","",TONE[o[0]]));b.appendChild(document.createTextNode(o[1]));b.style.animationDelay=calm?"":i*.09+"s";b.onclick=function(e){e.stopPropagation();choose(o[0])};el.bubs.appendChild(b);return b});
    if(PORT){var hs=bs.map(function(b){return b.offsetHeight}),tot=hs.reduce(function(a,b){return a+b},0)+30,y0=Math.min(f.y+f.r*2.500,H-tot-18);ask.style.top=Math.max(104,f.y-f.r*2.900-40)+"px";bs.forEach(function(b,i){b.style.left=(W-bw)/2+"px";b.style.top=y0+"px";y0+=hs[i]+10})}
    else{ask.style.top=Math.max(66,f.y-f.r*3.200)+"px";bs.forEach(function(b,i){var L=i%2===0,lo=i>1;b.style.left=(L?f.x-f.r-60-bw:f.x+f.r+60)+"px";b.style.top=(lo?f.y+f.r*.75:f.y-f.r*.45-b.offsetHeight)+"px"})}
    bs.forEach(function(b,i){if(!PORT||!i)tail(b)});ask.tabIndex=-1;ask.focus({preventScroll:true})}
}
function choose(m){var s=shots[si];if(!s||!s.hold)return;s.hold=0;var ri=-1;shots.slice(0,si+1).forEach(function(q){if(q.say[0]&&q.say[0][0]==="pick")ri++});var mine=show.rounds.map(function(R,i){return i}).filter(function(i){return show.rounds[i].people[0].mine});ri=mine[ri];thanks(show.rounds[ri].people[0],m,ri,si+1);go(si+1);dlg.focus({preventScroll:true})}

/* ---------- Running it ---------- */
function size(){var r=dlg.getBoundingClientRect(),f=cv;W=Math.max(1,r.width);H=Math.max(1,r.height);DPR=Math.min(2,window.devicePixelRatio||1);PORT=W/H<.95;f.width=Math.round(W*DPR);f.height=Math.round(H*DPR)}
var cur=null,others=1;
function line(){var s=shots[si],k=0;s.say.forEach(function(x,i){if((x[3]||0)<=st)k=i});var x=s.say[k];if(x!==cur){cur=x;words(x);el.live.textContent=!x?"":x[0]==="cap"||x[0]==="bub"?x[2]+": "+(/[a-z]/i.test(x[1])?x[1]:"(bleeped)"):x[0]==="big"?x[1]+" wins, "+x[2]:""}}
function go(i){if(i>=shots.length)return finish();si=i;st=0;var s=shots[i];el.next.hidden=!!(s.hold||s.end);if(s.on)s.on();line();paint()}
/* On to the next line, or the next shot */
function next(){var s=shots[si];if(!s||s.hold||s.end)return;var l=s.say.filter(function(x){return(x[3]||0)>st+.01})[0];if(l){st=l[3];line();paint()}else go(si+1)}
function paint(){var s=shots[si];if(!s||!show)return;flat();c.clearRect(0,0,W,H);c.save();s.draw(st);c.restore();flat();vig(.55);if(st<.3&&si&&!calm){c.fillStyle="rgba(5,6,12,"+(1-st/.3)*.8+")";c.fillRect(0,0,W,H)}}
function tick(now){if(!show)return;raf=requestAnimationFrame(tick);var d=Math.min(.05,(now-last)/1000);last=now;
  /* a window the game opened meanwhile goes underneath, and is there when the show ends */
  var o=document.querySelectorAll("dialog[open]").length;if(o>others){dlg.close();dlg.showModal()}others=o;
  if(talk)return;st+=d;var s=shots[si];if(st>=s.d){if(s.end)return finish();go(si+1);return}line();paint()}
function open(){
  if(dlg)return;var s=E("style");s.textContent=CSS;document.head.appendChild(s);
  dlg=E("dialog");dlg.id="aw-show";dlg.tabIndex=-1;cv=E("canvas");cv.setAttribute("aria-hidden","true");dlg.appendChild(cv);c=cv.getContext("2d");
  dlg.appendChild(E("p","aw-note","A made-up ceremony. Nobody really said this."));
  var t=E("div","aw-top");el.mute=E("button");el.next=E("button","","Next");el.skip=E("button","","Skip");[el.mute,el.next,el.skip].forEach(function(b){b.type="button";t.appendChild(b)});dlg.appendChild(t);
  function lab(){el.mute.textContent=mute?"Sound off":"Sound on";el.mute.setAttribute("aria-pressed",String(!mute))}lab();
  el.mute.onclick=function(e){e.stopPropagation();mute=!mute;lab();try{localStorage.setItem("gm-show-mute",mute?"1":"0")}catch(x){}if(AC){if(mute)AC.suspend();else AC.resume()}};
  el.next.onclick=function(e){e.stopPropagation();next()};el.skip.onclick=function(e){e.stopPropagation();finish()};
  el.bubs=E("div","bubs");el.say=E("div","aw-say");el.live=E("p");el.live.setAttribute("aria-live","polite");el.live.style.cssText="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);margin:0";
  dlg.appendChild(el.say);dlg.appendChild(el.bubs);dlg.appendChild(el.live);
  /* nothing in here may reach the game's own click and key handlers */
  ["click","keydown","keyup","pointerdown","change","input"].forEach(function(k){dlg.addEventListener(k,function(e){e.stopPropagation()})});
  dlg.addEventListener("click",function(e){if(!e.target.closest("button"))next()});
  dlg.addEventListener("keydown",function(e){if((e.key==="ArrowRight"||e.key===" ")&&!e.target.closest("button")){e.preventDefault();next()}});
  dlg.addEventListener("cancel",function(e){e.preventDefault();finish()});
  addEventListener("resize",function(){if(!show)return;size();words(cur);paint()});
  document.addEventListener("visibilitychange",function(){last=performance.now();if(show&&AC&&!mute)document.hidden?AC.suspend():AC.resume()});
  document.body.appendChild(dlg)}
function tidy(q){
  if(!q||!SPORT[q.sport])return null;var R=(q.rounds||[]).map(function(r){return{award:r.award,intro:r.intro,people:(r.people||[]).filter(function(p){return p&&p.n}).map(function(p){return{n:String(p.n),team:String(p.team||""),pos:String(p.pos||""),line:String(p.line||""),c1:hex(p.c1),c2:hex(p.c2),logo:p.logo,mine:!!p.mine}})}}).filter(function(r){return r.people.length});
  return R.length?{sport:q.sport,year:String(q.year),rounds:R}:null}
var back=null;
function play(q,then){
  q=tidy(q);if(!q||show)return false;open();calm=matchMedia("(prefers-reduced-motion:reduce)").matches;show=q;done=then||null;cur=null;back=document.activeElement;
  q.rounds.forEach(function(r){r.people.forEach(function(p){pic(p.logo)})});
  dlg.setAttribute("aria-label",q.year+" "+q.rounds[0].award+" ceremony");dlg.showModal();others=1;size();build();last=performance.now();go(0);dlg.focus({preventScroll:true});raf=requestAnimationFrame(tick);return true}
function finish(){if(!show)return;cancelAnimationFrame(raf);show=null;shots=[];cur=null;rowC={};el.say.textContent=el.bubs.textContent=el.live.textContent="";if(AC){try{AC.close()}catch(e){}AC=null;SND={}}dlg.close();if(back&&back.isConnected)back.focus({preventScroll:true});var f=done;done=null;if(f)f()}

/* ---------- When to play it ---------- */
var W0={run:{},key:0,make:null,wait:0};
/* Something else is on over the game: a watched game, a summary, a player, or a screen-filling effect such as the week turning */
function busy(){
  if([].some.call(document.querySelectorAll('dialog[open],[aria-modal="true"]'),function(e){return e.getClientRects().length>0}))return true;
  return[].some.call(document.body.children,function(e){if(e.tagName==="SCRIPT"||getComputedStyle(e).position!=="fixed")return false;var r=e.getBoundingClientRect();return r.width>=innerWidth*.9&&r.height>=innerHeight*.8&&getComputedStyle(e).visibility!=="hidden"})}
function watch(run,key,make,on){
  var was=W0,fresh=was.run===run&&key&&key!==was.key;W0={run:run,key:key,make:make,wait:was.run===run&&key===was.key?was.wait:0};
  if(was.wait&&!W0.wait)clearTimeout(was.wait);if(!fresh)return;var w=W0,quiet=0;
  function look(){if(w.key!==W0.key||w.run!==W0.run||on&&!on()){W0.wait=0;return}quiet=busy()||document.hidden?0:quiet+1;if(quiet>=2){W0.wait=0;return play(W0.make())}W0.wait=setTimeout(look,250)}
  W0.wait=setTimeout(look,250)}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-award-show]");if(b&&W0.make&&W0.key)play(W0.make())});
window.AwardShow={watch:watch,play:play,
  /* for checking a shot: stop the clock at second t of shot i */
  at:function(i,t){talk=true;if(i!==si)go(i);st=t;line();paint();return shots.length},run:function(){talk=false},get shot(){return si},choose:choose};
})();
