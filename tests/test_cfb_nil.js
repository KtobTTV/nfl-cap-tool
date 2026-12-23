/* The college football front page's money: node tests/test_cfb_nil.js */
const D=require("../cfb/nil.js"),assert=require("assert");
const all=Object.keys(D.t).flatMap(a=>D.t[a].map(r=>({a,n:r[0],p:r[1],y:r[2],o:r[4],m:r[5],k:r[6],r})));
assert.equal(D.teams.length,138);
D.teams.forEach(t=>assert(D.t[t[0]].length>=55,t[0]));
all.forEach(x=>{
  assert(x.y>=1&&x.y<=4&&x.p,x.n);
  if(D.none.includes(x.a))assert.equal(x.m,0,x.n);
  else assert(Number.isInteger(x.m)&&x.m>0,x.n);
  if(x.k===0)assert(x.m<=950,x.n+" is an estimate above what On3's list allows");
  if(x.k===2)assert(x.r[8]&&x.r[9]&&/^https:\/\//.test(x.r[10]),x.n+" needs what was said, by whom and a link");
});
assert.equal(all.filter(x=>x.k===2).length,14);
/* A roster adds up to about its published cost */
Object.keys(D.cost).forEach(a=>{const c=D.cost[a],s=D.t[a].reduce((t,r)=>t+r[5],0)/1000;assert(s>c[1]*.9&&s<c[c.length-1]*1.1,a+" "+s)});
console.log("ok,",all.length,"players");
