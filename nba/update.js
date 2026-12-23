/* Puts a new NBA 2K roster update into data.js: node nba/update.js [YYYY-MM-DD]
   Reads ratings-2k.txt (teams, positions, ratings) and contracts.txt (pay). Ages, skills and potential of men already
   in data.js are kept and move with their rating. A man data.js has never seen needs his age as a sixth field. */
"use strict";
const fs=require("fs"),path=require("path"),at=f=>path.join(__dirname,f),file=at("data.js"),D=require(file);
const key=n=>n.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lines=f=>fs.readFileSync(at(f),"utf8").split("\n").map(l=>l.trim()).filter(l=>l&&l[0]!=="#");
const pay={},dead={},old={},seen={};
for(const l of lines("contracts.txt")){
  if(l[0]==="!"){const m=l.match(/^!(\w+) (.+)\|(.+)$/);(dead[m[1]]=dead[m[1]]||[]).push([m[2],m[3].split(",").map(Number)]);continue}
  const [n,s]=l.split("|");pay[key(n)]=s.split(",").map(x=>[parseFloat(x),/[A-Z]$/.test(x)?x.slice(-1):""]);
}
D.players.forEach(p=>{old[key(p[0])]=p});
const out=[],warn=[];let team="";
for(const l of lines("ratings-2k.txt")){
  if(l[0]==="="){team=l.slice(1);if(!D.teams.some(t=>t[0]===team))throw Error("Unknown team "+team);continue}
  const tw=l[0]==="*",[n,pos,o,three,dunk,age]=l.replace(/^\*/,"").split("|"),k=key(n),ps=pos.split("/"),ovr=+o,p=old[k];
  if(seen[k])throw Error(n+" is listed twice");seen[k]=1;
  if(!p&&!age){warn.push(n+" ("+team+") is new: add his age as a sixth field. Left out.");continue}
  const a=age?+age:p[3],d=p?ovr-p[4]:0,b={PG:[-2,0,1,-24,-5],SG:[0,0,-9,-22,-4],SF:[0,0,-13,-13,-2],PF:[-1,0,-17,-4,-2],C:[-1,0,-19,4,1]}[ps[0]];
  const sk=p?p[6].map(s=>clamp(s+d,40,99)):b.map((x,i)=>i===0?Math.round((ovr+x)*.65+dunk*.35):clamp(ovr+x,40,99));sk[1]=+three;
  const pot=p?clamp(p[5]+Math.round(d/2),ovr,99):clamp(ovr+Math.round(Math.max(0,25.5-a)*1.6),ovr,99);
  let c=tw?[[0,"W"]]:pay[k];if(!c){c=[[a>25?2.449:1.4,"E"]];warn.push(n+" ("+team+") has no contract in contracts.txt: given a one-year minimum.")}
  out.push([p?p[0]:n,team,ps[0],a,ovr,pot,sk,c,ps[1]||""]);
}
for(const k in old)if(!seen[k]){const p=old[k].slice();if(p[1]!=="FA")warn.push(p[0]+" is no longer on a roster: now a free agent.");p[1]="FA";p[7]=[];out.push(p)}
D.players=out;D.dead=dead;if(process.argv[2])D.asOf=process.argv[2];
fs.writeFileSync(file,"/* Built from ratings-2k.txt and contracts.txt by update.js; see README.md */\n(function(g){g.NBA="+JSON.stringify(D)+';if(typeof module!=="undefined")module.exports=g.NBA})(typeof window!=="undefined"?window:globalThis);\n');
console.log(out.filter(p=>p[1]!=="FA").length+" players on teams, "+out.filter(p=>p[1]==="FA").length+" free agents, ratings as of "+D.asOf);
warn.forEach(w=>console.log("- "+w));
