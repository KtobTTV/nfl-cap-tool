/* Checks the college football game: node tests/test_cfb.js
   Plays two seasons of the whole country and looks for broken rules along the way. */
const assert = require("assert");
const L = require("../cfb/league.js"), Sim = require("../cfb/sim.js");

const S = L.create(L.at.IOWA, 11);
const sum = a => a.reduce((x, y) => x + y, 0);
const everyone = () => S.ros.flat();

// The world
assert.strictEqual(L.T.length, 138);
assert.strictEqual(L.T.reduce((n, t) => n + (t.conf === "SEC"), 0), 16);
assert(everyone().every(p => p.o >= 38 && p.o <= 99 && p.t >= p.o && p.y >= 1 && p.y <= 5));
assert(L.ovr(L.at.UGA).all > L.ovr(L.at.AKR).all + 6);
const toney = L.team(L.at.MIA).find(p => p.n === "Malachi Toney");
assert(toney && toney.p === "WR" && toney.y === 3 && toney.r);
// Everyone EA rates keeps his rating, on his own team, and nobody the 2027 draft takes is still here
const D = require("../cfb/data.js"), had = L.T.map((t, i) => new Set(L.team(i).map(p => p.n + p.o)));
D.real.forEach(r => assert(had[L.at[r[2]]].has(r[0] + r[4]), r[0]));
assert(!L.team(L.at.OSU).some(p => p.n === "Jeremiah Smith" && p.r));
assert(S.ros.every(l => l.length >= 85 && l.length <= L.RULES.roster));

for (let year = 0; year < 2; year++) {
  // Money: raising pay lowers the risk, and you can't spend what you don't have
  const p = L.me().slice().sort((a, b) => (L.value(b) - b.$) - (L.value(a) - a.$))[0], before = L.risk(p).p;
  assert.strictEqual(L.setPay(p.i, p.$ + L.room() + 1), "That's more than you have left");
  if (p.$ < L.value(p) * 0.9 && L.value(p) - p.$ <= L.room()) { L.setPay(p.i, L.value(p)); assert(L.risk(p).p < before); }

  // The portal: nobody is lost or in two places
  const ids = new Set(everyone().map(q => q.i));
  L.openPortal();
  assert(S.por.length > 300);
  const target = S.por.filter(e => e.ask < L.room()).sort((a, b) => b.p.o - a.p.o)[0];
  if (target) assert.strictEqual(L.offer(target.p.i, target.ask), "");
  assert.notStrictEqual(L.offer(S.por[0].p.i, 999), "");
  for (let d = 0; d < 3; d++) L.portalDay();
  assert.strictEqual(S.ph, "camp");
  const now = everyone().map(q => q.i);
  assert.strictEqual(new Set(now).size, now.length);
  assert([...ids].every(i => now.includes(i)));
  assert(L.room() >= -0.01);
  while (L.me().length > L.RULES.roster) L.cut(L.me()[0].i);
  assert.strictEqual(L.startSeason(), "");

  // Schedule: twelve games each, never two in a week, no repeat opponents
  const games = {}, met = new Set();
  S.sch.forEach(w => { const busy = new Set(); w.forEach(m => [m.h, m.a].filter(t => t >= 0).forEach(t => { assert(!busy.has(t)); busy.add(t); games[t] = (games[t] || 0) + 1; }));
    w.filter(m => m.a >= 0).forEach(m => { const k = [m.h, m.a].sort().join("-"); assert(!met.has(k)); met.add(k); }); });
  L.T.forEach(t => assert.strictEqual(games[t.i], 12, t.name));
  assert(S.sch[13].some(m => [m.h, m.a].sort().join() === [L.at.MICH, L.at.OSU].sort().join()));

  // Recruiting limits
  const r = S.rcs[900];
  assert.strictEqual(L.setHours(r.i, 5), "");
  assert.notStrictEqual(L.setMoney(r.i, 99), "");

  // A game you call yourself counts the same as any other
  while (!L.gameOf(S.me)) L.playWeek();
  const w = S.wk, G = L.playMine();
  while (!G.over) G.step(G.d < 4 ? "run" : "punt");
  L.playWeek(G);
  const m = L.gameOf(S.me, w);
  assert.deepStrictEqual([m.hs, m.as], G.sc);
  assert.deepStrictEqual(G.ln.map(sum), G.sc);

  L.finishSeason();
  assert.strictEqual(S.ph, "over");
  const all = S.sch.flat();
  assert(all.every(g => g.hs !== g.as && g.hs >= 0));

  // Playoff: 24 teams, the four power champions and a Group of Six team, 23 games
  assert.strictEqual(new Set(S.post.f).size, 24);
  ["ACC", "Big 12", "Big Ten", "SEC"].forEach(c => assert(S.post.f.includes(S.champ[c])));
  assert(S.post.f.some(t => !L.power(t)));
  assert.strictEqual(all.filter(g => g.po).length, 23);
  const wins = sum(S.rec.map(x => x.w)), losses = sum(S.rec.map(x => x.l)), fcs = all.filter(g => g.a < 0);
  assert.strictEqual(wins - losses, fcs.filter(g => g.hs > g.as).length - fcs.filter(g => g.hs < g.as).length);

  // Stats add up: every passing yard is a receiving yard
  const st = Object.values(S.st), tot = k => sum(st.map(x => x[k] || 0));
  assert.strictEqual(tot("py"), tot("cy")); assert.strictEqual(tot("cmp"), tot("rec")); assert.strictEqual(tot("ptd"), tot("ctd"));

  // Scores look like college football
  const ppg = sum(all.map(g => g.hs + g.as)) / all.length;
  assert(ppg > 48 && ppg < 60, "points a game: " + ppg);

  // Signing day: everyone lands somewhere, then turns up on the roster
  assert(S.rcs.every(x => x.c >= 0));
  const mine = S.cls.mine.map(x => x.n), yr = S.yr;
  L.nextYear(S.fired ? S.jobs[0] : null);
  assert.strictEqual(S.yr, yr + 1);
  assert(everyone().every(q => q.y <= 5));
  if (S.me === L.at.IOWA) mine.forEach(n => assert(L.me().some(q => q.n === n)));
}

// A week's tickets replay to the same scores, and a game left halfway picks up where it stopped
{
  const m = S => S.sch[S.wk].findIndex(g => g.h === S.me || g.a === S.me);
  let tk = null; L.onWeek = (w, x) => { tk = x; };
  const S = L.create(L.at.CLEM); L.openPortal(); while (S.ph === "portal") L.portalDay(); if (S.ph === "camp") L.startSeason();
  while (m(S) < 0) L.playWeek();
  const G = L.playMine(); for (let i = 0; i < 40; i++) G.step(i % 3 ? null : "shot:short");
  L.keepMine(G); const H = L.playMine(); assert.deepStrictEqual([H.n, H.sc, H.ck], [G.n, G.sc, G.ck]);
  H.finish(); const w = S.wk; L.playWeek(H);
  S.sch[w].forEach((g, k) => { const R = L.again(tk[k]).replay(tk[k].calls); assert.deepStrictEqual(R.sc, [g.hs, g.as]); });
  L.onWeek = null;
}

// The portal: real names start in it, anyone can be put in it, and you can change your mind
{
  const S = L.create(L.at.MICH, 5), who = n => S.ros.flat().find(q => q.n === n);
  assert.strictEqual(who("Bryce Underwood").go, 2);
  const a = S.ros[L.at.OSU].find(q => !q.go), b = L.me().find(q => !q.go), c = L.me().filter(q => !q.go)[1], room = L.room();
  L.force(a.i); L.force(b.i); assert(L.room() >= room); L.force(c.i); L.unforce(c.i); assert(!c.go);
  L.unforce(who("Bryce Underwood").i); assert.strictEqual(who("Bryce Underwood").go, 2);
  L.openPortal();
  const inIt = id => S.por.some(e => e.p.i === id);
  assert(inIt(a.i) && inIt(b.i) && S.por.some(e => e.p.n === "Bryce Underwood") && S.por.every(e => !e.p.go));
  const d = S.ros[L.at.TEX][0], n = S.ros.flat().length + S.por.length;
  L.force(d.i); assert(inIt(d.i) && !L.who(d.i)); L.unforce(d.i); assert.strictEqual(L.who(d.i).t, L.at.TEX);
  assert.strictEqual(S.ros.flat().length + S.por.length, n);
  while (S.ph === "portal") L.portalDay();

  // Trading places on the depth chart
  const wr = L.depth(S.me, true).WR.map(q => q.i); assert(L.swap(wr[0], wr[3]));
  assert.deepStrictEqual(L.depth(S.me, true).WR.slice(0, 4).map(q => q.i), [wr[3], wr[1], wr[2], wr[0]]);
  assert(!L.swap(wr[0], L.depth(S.me, true).QB[0].i));

  // The recap has the week it's about
  L.startSeason(); L.spend(); assert(L.hoursUsed() <= L.HRS() && L.hoursUsed() > 0);
  L.playWeek(); assert.strictEqual(S.sum.w, 0); assert(S.sum.hurt.every(x => x.at === 0));
}

// Overtime ends, with a winner
let ot = 0;
const side = i => { const P = {}; let id = i * 100; L.POS.forEach(k => { P[k] = Array.from({ length: 5 }, () => ({ i: ++id, n: "P" + id, p: k, o: 70 })); }); return { t: i, name: "T" + i, ab: "T" + i, p: P, u: Sim.units(P), style: 0 }; };
for (let i = 0; i < 1500; i++) { const g = new Sim.Game(side(1), side(2), { rng: Math.random }).finish(); assert(g.over && g.sc[0] !== g.sc[1]); if (g.ot) ot++; }
assert(ot > 30 && ot < 250, "overtime games: " + ot);
console.log("College football: all checks passed");
