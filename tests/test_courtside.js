/* node tests/test_courtside.js: the play-by-play in courtside.js adds up to the box score it was made from */
"use strict";
var fs=require("fs"),vm=require("vm"),path=require("path"),root=path.join(__dirname,"..");
global.window=global;global.matchMedia=function(){return{matches:false}};
var C=require("../courtside.js");["nba/data.js","nba/engine.js"].forEach(function(f){vm.runInThisContext(fs.readFileSync(path.join(root,f),"utf8"))});
var E=global.NBAE,G=E.start("DET",7),ot=0,i,j,r,g;
function side(t,b){var pl={};b.forEach(function(l){var p=G.P[l[0]];pl[l[0]]={n:p.n,g:p.pos,o:p.o,k:p.sk}});return{ab:t,name:t,c1:"#112233",c2:"#ffffff",pl:pl,box:b}}
function game(i){var h=E.AB[i%30],a=E.AB[(i*7+3)%30];if(h===a)a=E.AB[(i+1)%30];var r=E.play(h,a);r.g=function(){return C.build({teams:[side(h,r.bh),side(a,r.ba)],ot:r.ot,wp0:E.odds(h,a),seed:"g"+i})};return r}
function texts(g){return JSON.stringify(g.E.map(function(e){return e.tx}))}
for(i=0;i<200;i++){
  r=game(i);g=r.g();
  if(g.sc[0]!==r.x||g.sc[1]!==r.y)throw new Error("score "+g.sc+" for "+r.x+"-"+r.y);
  if(g.ot!==r.ot)throw new Error("overtime");
  if(r.ot){ot++;var q=g.E.filter(function(e){return e.k==="end"&&e.q===3})[0];if(q.sc[0]!==q.sc[1])throw new Error("not tied before overtime")}
  if(!g.E[g.E.length-1].fin)throw new Error("no final whistle");
  g.E.forEach(function(e){[0,1].forEach(function(t){if(new Set(e.fl[t]).size!==5)throw new Error("not five players on the floor")});if(/undefined|NaN/.test(e.tx))throw new Error(e.tx)});
  C.upTo(g,1e9).L.forEach(function(L,t){L.forEach(function(l,k){var b=(t?r.ba:r.bh)[k];[2,8,9,10,11,12].forEach(function(c){if(l[c]!==b[c])throw new Error("box column "+c+" in game "+i)})})});
}
console.log("ok 200 games add up, "+ot+" with overtime");
r=game(3);if(texts(r.g())!==texts(r.g()))throw new Error("the same game changed");
console.log("ok the same game reads the same twice");
for(i=0;i<40;i++){
  r=game(i);g=r.g();
  for(j=0;j<g.Q.length;j+=5)C.redo(g,j,["pnr","iso","post","three","cut","push"][j%6],g.Q[j].fl[g.Q[j].o][0]);
  if(g.sc[0]===g.sc[1])throw new Error("a called game ended level");
  C.lines(g).forEach(function(L,t){var s=[0,0];L.forEach(function(l){s[0]+=l[1];s[1]+=l[2]});if(s[0]!==240+25*g.ot||s[1]!==g.sc[t])throw new Error("called game: "+s+" for "+g.sc[t])});
}
console.log("ok calling plays keeps the score and the lines together");
