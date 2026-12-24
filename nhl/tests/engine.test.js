// Run from the repo root: node nhl/tests/engine.test.js
// Plays two seasons and checks the rules that must always hold.
const fs = require('fs'), path = require('path'), assert = require('assert');
global.window = {}; eval(fs.readFileSync(path.join(__dirname, '../data.js'), 'utf8'));
const G = require('../engine.js');

const S = G.start(window.NHL_DATA, 'DET', {seed: 11});
assert.strictEqual(G.TEAMS().length, 32);
assert.strictEqual(G.cap(2026), 104e6); assert.strictEqual(G.cap(2027), 113.5e6);
for (const t of G.TEAMS()) assert(G.nhl(t).length >= 18, `${t} has a roster`);

function checkLeague(when) {
  for (const t of G.TEAMS()) {
    if (t === S.user) continue;
    const c = G.capInfo(t), n = G.active(t).length;
    assert(n <= 23, `${when}: ${t} has ${n} on the roster`);
    assert(G.contracts(t) <= 50, `${when}: ${t} has ${G.contracts(t)} contracts`);
    assert(c.space >= 0, `${when}: ${t} is ${-c.space} over the cap`);
    const L = G.lines(t), ids = [...L.F.flat(), ...L.D.flat(), ...L.G];
    assert.strictEqual(new Set(ids).size, 20, `${when}: ${t} dresses 20 different players`);
  }
  for (const p of G.all()) if (p.t && p.ct) for (const r of p.ct.y) assert(r[0] >= 0 && Number.isFinite(r[0]), `${p.n} has a real cap hit`);
}

for (let n = 0; n < 2; n++) {
  const y = S.year;
  while (S.phase === 'season') { G.setRoster(S.user); G.simDay(); }
  for (const t of G.TEAMS()) { const r = G.rec(t); assert.strictEqual(r[0] + r[1] + r[2], 84, `${t} played 84`); }
  while (!S.cup) G.poDay();
  assert(S.madePO.length === 16 && S.madePO.includes(S.cup));
  G.advance(); assert.strictEqual(S.phase, 'draft'); G.advance(); assert.strictEqual(S.phase, 'resign');
  for (const p of G.expiring(S.user)) if (G.expiry(p, S.year) === 'RFA') p.qo = 1;
  G.advance(); assert.strictEqual(S.phase, 'fa'); assert.strictEqual(S.year, y + 1);
  while (S.phase === 'fa') { while (S.sheets.length) G.answerSheet(0, true); G.advance(); }
  G.setRoster(S.user); G.advance(); assert.strictEqual(S.phase, 'season');
  checkLeague(`opening night ${S.year}`);
  // a save is plain JSON and comes back the same
  assert.deepStrictEqual(JSON.parse(JSON.stringify(S)).teams, JSON.parse(JSON.stringify(G.load(window.NHL_DATA, JSON.parse(JSON.stringify(S))))).teams);
  G.load(window.NHL_DATA, S);
}
console.log('ok');

/* the live game: every moment adds up to the score, a game picked up again is the same game, and calls are asked for */
{
  while (!G.myGameToday()) { G.setRoster(S.user); G.simDay(); }
  const g = G.openGame(); let asks = 0;
  for (let i = 0; i < 40 && !g.over; i++) { const q = G.askNow(g, 'all'); if (q) { asks++; g.calls[g.E.length] = q.k === 'pull' ? 'pull' : `${q.k}:0:${Object.keys(G.CALLS[q.k])[0]}`; } G.stepGame(g); S.live.n++; }
  assert(asks > 3, 'the coach is asked');
  const again = G.openGame(); assert.deepStrictEqual(again.E, g.E); assert.deepStrictEqual(again.sc, g.sc);
  const d = S.day, b = G.closeGame(again); assert.strictEqual(S.day, d + 1); assert.strictEqual(S.live, null);
  const n = [0, 0]; b.E.forEach(e => { if (e[2] === 'G' || (e[2] === 'E' && e[0] === 5 && e[5][0])) n[e[3]]++; });
  assert.deepStrictEqual(n, [b.hs, b.as]); assert(b.E[b.E.length - 1][5][0], 'the game ends');
  for (const x of S.wk) { const c = [0, 0]; x.E.forEach(e => { if (e[2] === 'G' || (e[2] === 'E' && e[0] === 5 && e[5][0])) c[e[3]]++; }); assert.deepStrictEqual(c, [x.hs, x.as]); }
}
console.log('live ok');
