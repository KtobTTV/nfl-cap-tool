/* NHL GM: the game itself, with no page code in it. Runs in a browser (window.NHLGM) or in Node for the tests.
   S is the whole save: plain data only, so it can be stored and reloaded as JSON. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.NHLGM = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
let S = null, D = null;

/* ---------- rules of the 2026 labor agreement (sources in README.md) ---------- */
const CAPS = {2026: 104e6, 2027: 113.5e6, 2028: 127.5e6}, FLOORS = {2026: 76.9e6, 2027: 83.9e6};
const MINS = {2026: 850e3, 2027: 900e3, 2028: 950e3, 2029: 1e6};
const R = {roster: 23, contracts: 50, maxPct: .2, ownYears: 7, faYears: 6, offCushion: 1.1, bury: 375e3, retainMax: .5, retainSlots: 3, retainCap: .15,
  retainWait: 75, deadline: 153, rfaAge: 27, rfaSeasons: 7, buyoutYoung: 26};
const OFFER_TIERS = [[1575960, []], [2387832, [3]], [4775666, [2]], [7163498, [1, 3]], [9551332, [1, 2, 3]], [11939166, [1, 1, 2, 3]], [1e12, [1, 1, 1, 1]]];
const LOTTERY = [18.5, 13.5, 11.5, 9.5, 8.5, 7.5, 6.5, 6, 5, 3.5, 3, 2.5, 2, 1.5, .5, .5];
const round = (x, k) => Math.round(x / k) * k;
function cap(y) { let v = CAPS[y]; if (!v) { v = CAPS[2028]; for (let i = 2028; i < y; i++) v *= 1.05; v = round(v, 5e5); } return v; }
const floor = y => FLOORS[y] || round(cap(y) * .7395, 1e5);
function minPay(y) { if (y <= 2029) return MINS[Math.max(y, 2026)]; let v = MINS[2029]; for (let i = 2029; i < y; i++) v *= 1.05; return round(v, 25e3); }
const elcMax = dy => dy <= 2023 ? 950e3 : dy <= 2025 ? 975e3 : dy === 2026 ? 1e6 : minPay(dy) + 175e3;
const seasonName = y => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;

/* ---------- small helpers ---------- */
function rnd() { let t = S.seed = (S.seed + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = l => l[Math.floor(rnd() * l.length)];
function gauss(sd) { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()) * sd; }
function poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; }
/* a fixed 0..1 number for a set of words: the same question always gets the same answer */
function hash(...a) { let h = 2166136261; for (const c of a.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ h >>> 15) >>> 0) / 4294967296; }
function wpick(l, w) { let t = 0; const c = l.map(x => t += w(x)); const r = rnd() * t; for (let i = 0; i < l.length; i++) if (r < c[i]) return l[i]; return l[l.length - 1]; }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function interp(x, t) { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const a = t[i - 1], b = t[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return t[t.length - 1][1]; }
const grp = p => p.pos === 'G' ? 'G' : p.pos === 'D' ? 'D' : 'F';
const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
const $m = v => { const m = v / 1e6; return (v < 0 ? '−' : '') + '$' + Math.abs(m).toFixed(Math.abs(m) >= 10 || Math.abs(m * 10 % 1) < .001 ? (Math.abs(m % 1) < .001 ? 0 : 1) : 2) + 'M'; };

/* ---------- looking things up ---------- */
const P = id => S.players[id];
const TEAMS = () => Object.keys(D.teams);
const tn = t => D.teams[t][0] + ' ' + D.teams[t][1];
const all = () => Object.values(S.players);
let byTeam = null;   // rebuilt after any move
function dirty() { byTeam = null; }

/* ---------- head coaches: ../coaches.js has the archetypes and the skill tree, this is where they touch the game ---------- */
const CL = typeof Coaches === 'object' ? Coaches : typeof require === 'function' ? require('../coaches.js') : null, nil = () => 0;
const HC = CL ? CL.make({sport: 'nhl', S: () => S, teams: () => TEAMS(), me: () => S.user, year: () => S.year,
  on: () => S.phase === 'season' || S.phase === 'playoffs', off: () => S.phase !== 'season' && S.phase !== 'playoffs',
  wins: t => rec(t)[0] / 82, rounds: t => S.po ? poWins(t) : 0, champ: t => S.cup === t, label: t => tn(t),
  dirty: () => { strengthCache = {}; prCache = null; }}) : {eff: nil, own: nil, turn: nil, badge: nil, panel: nil};
function org(t) {
  if (!byTeam) { byTeam = {}; for (const x of TEAMS()) byTeam[x] = []; for (const p of all()) if (p.t) byTeam[p.t].push(p); }
  return byTeam[t];
}
const nhl = t => org(t).filter(p => p.st === 'N');
const ahl = t => org(t).filter(p => p.st === 'A');
const rights = t => org(t).filter(p => p.st === 'R');
const active = t => nhl(t).filter(p => !p.inj);
const contracts = t => org(t).filter(p => p.ct).length;
/* the season contracts are read against: from July 1 the new one */
const cy = () => S.year;
function age(p, y) { const [a, m] = p.b.split('-').map(Number); y = y == null ? S.year : y; return y - a - (m > 9 ? 1 : 0); }   // age on opening night
const ageJune = (p, y) => { const [a, m] = p.b.split('-').map(Number); return y - a - (m > 6 ? 1 : 0); };
const yearsLeft = (p, y) => p.ct ? p.ct.s + p.ct.y.length - (y == null ? cy() : y) : 0;   // counting this season
const row = (p, y) => p.ct ? p.ct.y[(y == null ? cy() : y) - p.ct.s] : null;
const hit = (p, y) => { const r = row(p, y); return r ? r[0] : 0; };
const lastYear = p => p.ct.s + p.ct.y.length - 1;
/* restricted or not when his deal runs out in the summer after season y */
function expiry(p, y) { y = y == null ? (p.ct ? lastYear(p) : S.year) : y; return ageJune(p, y + 1) >= R.rfaAge || p.ns + Math.max(0, y - S.year) + (S.phase === 'season' || S.phase === 'playoffs' ? 1 : 0) >= R.rfaSeasons ? 'UFA' : 'RFA'; }
const isELC = p => !!(p.ct && p.ct.elc >= cy());

/* ---------- salary cap ---------- */
const avgPay = y => cap(y) * .04;
function capInfo(t, y) {
  y = y == null ? cy() : y;
  const o = {cap: cap(y), nhl: 0, bury: 0, dead: 0, ltir: 0, used: 0};
  for (const p of org(t)) {
    const h = hit(p, y); if (!h) continue;
    if (p.st === 'N' || y > cy()) o.nhl += (y > cy() && p.st !== 'N' && h < 1.5e6) ? 0 : h;
    else if (p.st === 'A') o.bury += Math.max(0, h - minPay(y) - R.bury);
    if (y === cy() && p.inj && p.inj.l && p.st === 'N') o.ltir += p.inj.l > 1 ? h : Math.min(h, avgPay(y));
  }
  for (const d of S.teams[t].dead) o.dead += d.y[y] || 0;
  o.used = o.nhl + o.bury + o.dead;
  if (y === cy() && S.teams[t].grace && S.year === 2026) o.grace = S.teams[t].grace;
  // injured pay only counts once the team is over the cap
  o.relief = Math.max(0, Math.min(o.ltir, o.used - o.cap));
  o.space = o.cap - o.used + o.relief + (o.used - o.relief > o.cap ? Math.min(o.grace || 0, o.used - o.relief - o.cap) : 0);
  return o;
}
const offseason = () => !['season', 'playoffs'].includes(S.phase);
/* room for a new cap hit right now: summers allow 10% over */
function room(t) { const c = capInfo(t, planYear()); return c.space + (S.phase === 'season' ? 0 : c.cap * (R.offCushion - 1)); }
/* before July 1 new money lands on next season */
const planYear = () => S.phase === 'resign' || S.phase === 'draft' ? S.year + 1 : S.year;

/* ---------- what players are worth and ask for ---------- */
const PAY = [[64, .008], [68, .0095], [70, .0125], [72, .017], [74, .023], [76, .031], [78, .040], [80, .050], [82, .061], [84, .072], [86, .083], [88, .095], [90, .108], [92, .122], [94, .137], [96, .155], [99, .18]];
/* what the league pays for a rating, as a share of the cap. It rises when teams have room to burn and falls when they don't */
const worthOf = ov => interp(ov, PAY) * (S.mk || 1.12);
function setMarket() { const T = TEAMS().filter(t => t !== S.user), used = sum(T, t => capInfo(t).used) / T.length / cap(S.year); S.mk = clamp((S.mk || 1.12) * Math.pow(.94 / used, .4), .95, 1.35); }
function price(p, y, o) {
  o = o || {};
  const a = age(p, y), ov = p.ov + (a <= 24 && !o.now ? Math.max(0, seen(p) - p.ov) * .4 : 0);
  let v = worthOf(ov) * cap(y);
  if (p.pos === 'G') v *= ov > 74 ? .82 : 1;
  if (p.pos === 'D') v *= .96;
  if (a >= 34) v *= a >= 38 ? .5 : a >= 36 ? .65 : .82;
  return clamp(v, minPay(y), cap(y) * R.maxPct);
}
function idealYears(p, y) { const a = age(p, y); return a <= 24 ? 6 : a <= 29 ? 7 : a <= 31 ? 5 : a <= 33 ? 3 : a <= 35 ? 2 : 1; }
/* the yearly amount he wants for a deal of n seasons starting in y */
function ask(p, n, y, o) {
  o = o || {};
  const ideal = idealYears(p, y), a = age(p, y);
  let v = price(p, y, {now: n <= 2});
  if (o.rfa) v *= n <= 2 ? .74 : n <= 4 ? .84 : n <= 5 ? .92 : 1;
  else if (n < ideal) v *= 1 + .022 * (ideal - n);
  if (n > ideal && a >= 30) v *= 1 - .02 * (n - ideal);
  v *= 1 + .008 * (n - 1);
  if (o.own) v *= .97;
  if (o.t) v *= 1 - HC.eff(o.t, o.own || o.rfa ? 'keep' : 'draw');
  v *= 1 + (hash(p.id, y, 'mood') - .5) * .12;
  if (o.t) v *= 1.03 - .06 * standing01(o.t);
  if (o.cut) v *= o.cut;
  const q = o.rfa ? qualify(p) : 0;
  return round(clamp(v, Math.max(minPay(y), q), cap(y) * R.maxPct), v < 2e6 ? 25e3 : 5e4);
}
/* 1 for the best team in the league, 0 for the worst */
function standing01(t) { const r = powerRank(); return 1 - r.indexOf(t) / 31; }
let prCache = null;
function powerRank() { const k = S.year + S.phase + S.day; if (prCache && prCache.k === k) return prCache.r; const r = TEAMS().sort((a, b) => strength(b).net - strength(a).net); prCache = {k, r}; return r; }
/* the qualifying offer that keeps a restricted free agent's rights */
function qualify(p) { const y = lastYearRow(p); if (!y) return minPay(planYear()); const s = y[1]; return Math.max(minPay(planYear()), round(s * (s <= 1.25e6 ? 1.1 : s <= 1.75e6 ? 1.05 : 1), 1e3)); }
const lastYearRow = p => p.ct ? p.ct.y[p.ct.y.length - 1] : p.old || null;
/* scouts' view of where a young player tops out: off by less every year */
/* the number shown for a rating: EA's scale */
const show = v => Math.round(interp(v, D.scale));
function seen(p) { return Math.round(Math.max(p.ov, p.pot + (p.sc || 0) * clamp((23.5 - age(p)) / 5.5, 0, 1))); }

/* ---------- aging ---------- */
function trend(a, ov, pot, g) {
  if (g) a -= 2;
  if (a < 25) return Math.max(0, pot - ov) * [.27, .29, .32, .35, .38, .42, .5][clamp(a - 18, 0, 6)];
  if (a < 28) return Math.max(0, pot - ov) * .5;
  if (a < 29) return 0;
  return -[.3, .7, 1, 1.2, 1.5, 1.9, 2.3, 2.7, 3.1][clamp(a - 29, 0, 8)];
}
function projOv(p, n) { let o = p.ov, a = age(p); for (let i = 0; i < n; i++) { o += trend(a, o, seen(p), p.pos === 'G'); a++; } return o; }

/* ---------- trade value ---------- */
const SLOT = [[1, 230], [2, 165], [3, 142], [5, 118], [10, 84], [16, 62], [24, 47], [32, 38], [48, 23], [64, 15], [96, 9], [160, 4], [224, 2]];
function stage(t) { const s = standing01(t); return s > .66 ? 1 : s < .34 ? -1 : 0; }   // buying, in between, selling
function playerValue(p, t, ret) {
  const y0 = planYear(), L = Math.max(0, yearsLeft(p, y0)), st = t ? stage(t) : 0;
  let v = 0;
  const span = p.st === 'R' || (p.ct && p.ct.elc >= y0) ? Math.max(L, 3) + 3 : L + (p.ct && expiry(p) === 'RFA' ? 3 : 0) + (!p.ct && p.qo ? 3 : 0);
  let part = S.phase === 'season' ? .35 + .65 * Math.max(0, 1 - S.day / 194) : 1;   // a rental late in the year still helps in the spring
  for (let i = 0; i < Math.min(8, Math.max(1, span)); i++) {
    const o = projOv(p, i) + (st > 0 && i === 0 ? .8 : 0), q = worthOf(o) - .0085;
    const worth = q <= 0 ? 0 : 1.15 * q + 2.4 * q * q;
    const h = i < L ? hit(p, y0 + i) * (1 - (ret || 0)) / cap(y0 + i) : p.st === 'R' ? .009 : worthOf(o) * .8;
    v += (worth - Math.max(0, h - .0085) * .8) * Math.pow(st < 0 ? .97 : .88, i) * (i === 0 ? part : 1);
  }
  v *= 1000;
  if (p.pos === 'G' && v > 0) v *= .75;
  if (v > 0) { if (st < 0 && age(p) >= 30) v *= .75; if (st > 0 && age(p) <= 21 && p.ov < 72) v *= .9; }
  if (p.inj && p.inj.l && v > 0) v *= .8;
  return v;
}
function pickSlot(k) {
  if (k.n) return k.n;
  const r = powerRank(), i = 32 - r.indexOf(k.o), out = k.y - draftYear();
  return (k.r - 1) * 32 + clamp(Math.round(i * (out ? .45 : .85) + 16.5 * (out ? .55 : .15)), 1, 32);
}
const draftYear = () => S.phase === 'season' || S.phase === 'playoffs' || S.phase === 'draft' ? S.year + 1 : S.year + 1;
function pickValue(k, t) { const st = t ? stage(t) : 0; return interp(pickSlot(k), SLOT) * Math.pow(.88, Math.max(0, k.y - draftYear())) * (st < 0 ? 1.12 : st > 0 ? .88 : 1); }
const pickName = k => `${k.y} ${['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th'][k.r]}${k.o !== k.t ? ' (' + k.o + ')' : ''}${k.n ? ' #' + k.n : ''}${k.pr ? ', top-' + k.pr + ' protected' : ''}`;
const picksOf = t => S.picks.filter(k => k.t === t).sort((a, b) => a.y - b.y || a.r - b.r || pickSlot(a) - pickSlot(b));

/* no-trade clauses: he says yes or no once a season, by where he'd be going */
function clauseOf(p) { const r = row(p, planYear()) || row(p); return r ? r[3] : ''; }
function blocks(p, to) {
  const c = clauseOf(p); if (!c) return false;
  const h = hash(p.id, to, S.year, 'ntc'), good = standing01(to);
  if (c === 'M') return h < .34 - good * .12;
  return h > .12 + (good > standing01(p.t) + .15 ? .55 : 0) * (age(p) >= 30 ? 1.2 : .8);
}

/* side = {t, players:[ids], picks:[ids], ret:{id: share kept}} : what each team gives */
function sideValue(from, forTeam) {
  const l = from.players.map(i => playerValue(P(i), forTeam, (from.ret || {})[i])).concat(from.picks.map(i => pickValue(S.picks.find(k => k.id === i), forTeam))).sort((a, b) => b - a);
  // five nickels aren't a quarter: smaller pieces of a package count for less
  return sum(l.map((v, i) => v > 0 ? v * Math.pow(.93, i) : v), x => x);
}
function tradeCheck(a, b) {
  const bad = [];
  if (S.phase === 'season' && S.day > R.deadline) bad.push('The trade deadline has passed.');
  if (S.phase === 'playoffs') bad.push('There are no trades during the playoffs.');
  if (S.fired) bad.push('You need a team first.');
  if (!(a.players.length + a.picks.length) || !(b.players.length + b.picks.length)) bad.push('Both teams have to give something.');
  for (const [x, z] of [[a, b], [b, a]]) {
    for (const i of x.players) {
      const p = P(i);
      if (blocks(p, z.t)) bad.push(`${p.n} won't waive his ${clauseOf(p) === 'NMC' ? 'no-move' : 'no-trade'} clause to go to ${D.teams[z.t][0]}.`);
      if (!p.ct && p.st !== 'R' && !p.qo) bad.push(`${p.n} has no contract to trade.`);
    }
    const rets = Object.entries(x.ret || {}).filter(e => e[1] > 0);
    const y = planYear(), kept = S.teams[x.t].dead.filter(d => d.k === 'R' && d.y[y]);
    if (rets.length && kept.length + rets.length > R.retainSlots) bad.push(`${x.t} can only keep part of three contracts at once.`);
    if (rets.length && sum(kept, d => d.y[y]) + sum(rets, e => hit(P(e[0]), y) * e[1]) > cap(y) * R.retainCap) bad.push(`${x.t} can't keep more than 15% of the cap in traded pay.`);
    for (const [i, s] of rets) { const p = P(i); if (s > R.retainMax) bad.push('A team can keep at most half.'); if ((p.rt || 0) >= 2) bad.push(`${p.n}'s pay has already been split twice.`); else if (p.rd != null && S.phase === 'season' && S.day - p.rd < R.retainWait) bad.push(`${p.n}'s pay was split less than 75 days ago.`); }
  }
  if (bad.length) return bad;
  for (const [x, z] of [[a, b], [b, a]]) {
    const y = planYear(), net = sum(z.players, i => hitFor(P(i), y) * (1 - ((z.ret || {})[i] || 0))) - sum(x.players, i => hitFor(P(i), y) * (1 - ((x.ret || {})[i] || 0)));
    const r = room(x.t);
    if (net > 0 && net > r) bad.push(`${tn(x.t)} would be ${$m(net - r)} over the cap.`);
    if (contracts(x.t) + z.players.filter(i => P(i).ct).length - x.players.filter(i => P(i).ct).length > R.contracts) bad.push(`${tn(x.t)} would have more than 50 contracts.`);
  }
  return bad;
}
const hitFor = (p, y) => p.st === 'N' || y > S.year ? hit(p, y) : p.st === 'A' ? Math.max(0, hit(p, y) - minPay(y) - R.bury) : 0;
/* how the other team sees it: ok, and by how much it's short */
function tradeView(a, b) {   // b is the computer team
  const get = sideValue(a, b.t), give = sideValue(b, b.t);
  let need = give * 1.04 + 1;
  const g = a.players.filter(i => P(i).pos === 'G').length && nhl(b.t).filter(p => p.pos === 'G' && !b.players.includes(p.id));
  let adj = 0;
  if (g) for (const i of a.players) { const p = P(i); if (p.pos === 'G' && g.some(x => x.ov >= p.ov)) adj += Math.max(0, playerValue(p, b.t)) * .45; }
  return {ok: get - adj >= need, get: get - adj, give, short: need - (get - adj)};
}
function swapRetain(p, from, share) {
  const y0 = planYear(), d = {n: p.n, k: 'R', y: {}};
  for (let y = Math.max(y0, p.ct.s); y <= lastYear(p); y++) { const r = p.ct.y[y - p.ct.s], k = Math.round(r[0] * share); d.y[y] = k; r[0] -= k; }
  S.teams[from].dead.push(d); p.rt = (p.rt || 0) + 1; p.rd = S.day;
}
function doTrade(a, b, quiet) {
  const text = x => [...x.players.map(i => P(i).n + ((x.ret || {})[i] ? ` (${Math.round(x.ret[i] * 100)}% kept)` : '')), ...x.picks.map(i => 'a ' + pickName(S.picks.find(k => k.id === i)))].join(', ');
  const line = `${a.t} trade ${text(a)} to ${b.t} for ${text(b)}.`;
  for (const [x, z] of [[a, b], [b, a]]) for (const [i, s] of Object.entries(x.ret || {})) if (s > 0 && x.players.includes(+i)) swapRetain(P(i), x.t, s);
  const mv = [[a, b], [b, a]].map(([x, z]) => [x.players.map(P), x.picks.map(i => S.picks.find(k => k.id === i)), z.t]);
  for (const [pl, pk, to] of mv) { for (const p of pl) { p.t = to; p.tr = S.year; } for (const k of pk) { k.t = to; delete k.pr; } }
  dirty(); prCache = null; strengthCache = {};
  for (const x of [a.t, b.t]) if (x !== S.user && S.phase === 'season') setRoster(x);
  news(quiet ? 'league' : 'trade', line, [a.t, b.t]);
  S.trades.push([S.year, S.day, S.phase, line]);
  return line;
}

/* ---------- rosters and lines ---------- */
let strengthCache = {};
const slotOv = (p, want) => p.ov - (want === 'C' && p.pos !== 'C' ? 9 : want !== 'C' && p.pos === 'C' ? .8 : 0);
function autoLines(t) {
  const h = active(t), F = h.filter(p => grp(p) === 'F').sort((a, b) => b.ov - a.ov), Df = h.filter(p => p.pos === 'D').sort((a, b) => b.ov - a.ov), G = h.filter(p => p.pos === 'G').sort((a, b) => b.ov - a.ov);
  const dress = F.slice(0, 12), C = [], used = new Set();
  // the four best centers go down the middle, unless a winger is clearly better there
  dress.slice().sort((a, b) => slotOv(b, 'C') - slotOv(a, 'C')).slice(0, 4).forEach(p => { C.push(p); used.add(p); });
  const W = dress.filter(p => !used.has(p)), lines = [];
  for (let i = 0; i < 4; i++) {
    const two = W.splice(0, 2); if (two.length === 2 && ((two[0].pos === 'R' && two[1].pos !== 'R') || (two[1].pos === 'L' && two[0].pos !== 'L'))) two.reverse();
    lines.push([two[0] ? two[0].id : 0, C[i] ? C[i].id : 0, two[1] ? two[1].id : 0]);
  }
  const pairs = [];
  for (let i = 0; i < 3; i++) { const two = Df.slice(i * 2, i * 2 + 2); if (two.length === 2 && two[0].sh === 'R' && two[1].sh === 'L') two.reverse(); pairs.push([two[0] ? two[0].id : 0, two[1] ? two[1].id : 0]); }
  return {F: lines, D: pairs, G: [G[0] ? G[0].id : 0, G[1] ? G[1].id : 0]};
}
/* the lines in use: the ones set by hand with the holes filled, or the best ones */
function lines(t) {
  const own = S.teams[t].lines; if (!own) return autoLines(t);
  const ok = new Set(active(t).map(p => p.id)), L = JSON.parse(JSON.stringify(own)), used = new Set();
  const each = f => { L.F.forEach(l => l.forEach((id, i) => f(l, i, 'F'))); L.D.forEach(l => l.forEach((id, i) => f(l, i, 'D'))); L.G.forEach((id, i) => f(L.G, i, 'G')); };
  each((l, i) => { if (!ok.has(l[i]) || used.has(l[i])) l[i] = 0; else used.add(l[i]); });
  const left = g => active(t).filter(p => !used.has(p.id) && grp(p) === g).sort((a, b) => b.ov - a.ov)[0];
  each((l, i, g) => { if (!l[i]) { const p = left(g); if (p) { l[i] = p.id; used.add(p.id); } } });
  return L;
}
const FW = [.33, .28, .22, .17], DW = [.42, .34, .24];
function strength(t) {
  const c = strengthCache[t]; if (c) return c;
  const L = lines(t), o = id => id ? P(id).ov : 56, w = (id, k) => id ? slotOv(P(id), k) : 54;
  const f = sum(FW, 0 ? 0 : (x => x)) && FW.reduce((a, x, i) => a + x * (w(L.F[i][0], 'W') + w(L.F[i][1], 'C') * 1.15 + w(L.F[i][2], 'W')) / 3.15, 0);
  const d = DW.reduce((a, x, i) => a + x * (o(L.D[i][0]) + o(L.D[i][1])) / 2, 0), g = o(L.G[0]), g2 = o(L.G[1]);
  const r = {L, f, d, g, g2, off: .7 * f + .3 * d, def: .4 * f + .6 * d};
  r.net = .5 * r.off + .5 * r.def + .33 * (.72 * g + .28 * g2);
  return strengthCache[t] = r;
}
const needsWaivers = p => !(age(p) < 25 && p.ns < 3) || age(p) >= 25 && p.ns >= 1;
/* what's wrong with a roster before it can play */
function rosterIssues(t) {
  const h = active(t), out = [], c = capInfo(t), n = g => h.filter(p => grp(p) === g).length;
  if (h.length > R.roster) out.push({k: 'many', x: `${h.length} healthy players on the NHL roster. The limit is 23.`});
  if (n('F') < 12) out.push({k: 'few', x: `Only ${n('F')} healthy forwards. You need 12.`});
  if (n('D') < 6) out.push({k: 'few', x: `Only ${n('D')} healthy defensemen. You need 6.`});
  if (n('G') < 2) out.push({k: 'few', x: `Only ${n('G')} healthy goalie${n('G') === 1 ? '' : 's'}. You need 2.`});
  if (c.space < 0) out.push({k: 'cap', x: `${$m(-c.space)} over the salary cap.`});
  return out;
}
/* put the best legal 23 in the NHL. gentle: only fix what's broken, leave the rest as the user set it */
function setRoster(t, gentle) {
  const O = org(t).filter(p => p.ct && p.st !== 'R' && hit(p)), NEED = {F: 13, D: 7, G: 2}, y = cy();
  for (const p of O) if (p.inj && p.st === 'A' && p.ov >= 70 && !gentle) p.st = 'N';
  const healthy = O.filter(p => !p.inj);
  if (!gentle) {
    // good young players play; veterans on real money don't ride the bus
    const s = p => p.ov + (hit(p) > minPay(y) + R.bury ? 2.5 : 0) + (p.st === 'N' ? .7 : 0) - (age(p) <= 20 && p.ov < 72 ? 2.5 : 0);
    healthy.sort((a, b) => s(b) - s(a));
    const keep = [], n = {F: 0, D: 0, G: 0};
    for (const p of healthy) { const g = grp(p); if (n[g] < NEED[g]) { keep.push(p); n[g]++; } }
    for (const p of healthy) if (keep.length < 23 && !keep.includes(p) && p.pos !== 'G' && n[grp(p)] < NEED[grp(p)] + 1) { keep.push(p); n[grp(p)]++; }
    for (const p of healthy) p.st = keep.includes(p) ? 'N' : 'A';
  }
  // fill the holes injuries left
  const min = {F: 12, D: 6, G: 2};
  for (const g in min) {
    let guard = 0;
    while (active(t).filter(p => grp(p) === g).length < min[g] && guard++ < 12) {
      const up = ahl(t).filter(p => grp(p) === g && !p.inj).sort((a, b) => b.ov - a.ov)[0];
      if (up) { up.st = 'N'; if (t === S.user) news('team', `${up.n} is called up from the AHL.`, [t]); }
      else signFiller(t, g);
    }
  }
  let guard = 0;
  while (active(t).length > R.roster && guard++ < 30) {
    const h = active(t), cnt = g => h.filter(p => grp(p) === g).length;
    const d = h.filter(p => cnt(grp(p)) > min[grp(p)] + (p.pos === 'G' ? 0 : 1)).sort((a, b) => (a.ov + (needsWaivers(a) ? 2 : 0)) - (b.ov + (needsWaivers(b) ? 2 : 0)))[0];
    if (!d) break; d.st = 'A';
  }
  if (capInfo(t).space < 0) squeeze(t);
  dirty(); delete strengthCache[t];
}
/* get under the cap by sending pay down or swapping in cheaper men */
function squeeze(t) {
  let guard = 0; const y = cy();
  while (capInfo(t).space < 0 && guard++ < 14) {
    const h = active(t), need = -capInfo(t).space, bl = {F: 12, D: 6, G: 2};
    let best = null;
    for (const p of h) {
      const save = hit(p) - Math.max(0, hit(p) - minPay(y) - R.bury), g = grp(p); if (save <= 0) continue;
      const spare = h.filter(x => grp(x) === g).length > bl[g];
      if (spare) { const s = save / Math.max(.5, p.ov - 60); if (!best || s > best.s) best = {p, s}; }
      else {
        const r = ahl(t).filter(x => grp(x) === g && !x.inj && save > hit(x)).sort((a, b) => b.ov - a.ov)[0];
        if (r) { const s = (save - hit(r)) / Math.max(1, p.ov - r.ov + 6) * .6; if (!best || s > best.s) best = {p, r, s}; }
      }
    }
    if (!best || best.s <= 0) { if (t === S.user || !dump(t)) break; continue; }
    best.p.st = 'A'; if (best.r) best.r.st = 'N';
    dirty();
  }
  if (t !== S.user) { let n = 0; while (capInfo(t).space < 0 && n++ < 4 && dump(t)); }
}
/* a computer team pays another to take a contract */
function dump(t) {
  const y = cy(), c = nhl(t).concat(ahl(t)).filter(p => hit(p) > 1.4e6 && !p.inj).map(p => ({p, v: playerValue(p, null)})).sort((a, b) => a.v / hit(a.p) - b.v / hit(b.p));
  for (const {p, v} of c) {
    const to = TEAMS().filter(x => x !== t && x !== S.user && capInfo(x).space > hit(p) + 5e5 && contracts(x) < 48 && !blocks(p, x)).sort((a, b) => capInfo(b).space - capInfo(a).space)[0];
    if (!to) continue;
    const a = {t, players: [p.id], picks: []}, b = {t: to, players: [], picks: []};
    if (v < 5) { const k = picksOf(t).filter(k => pickValue(k) >= Math.min(60, -v)).sort((x, z) => pickValue(x) - pickValue(z))[0]; if (k) a.picks.push(k.id); }
    else { const k = picksOf(to).filter(k => pickValue(k) <= v).sort((x, z) => pickValue(z) - pickValue(x))[0]; if (k) b.picks.push(k.id); }
    p.st = 'N'; doTrade(a, b, true); if (S.phase !== 'season') p.st = 'N';
    return true;
  }
  return false;
}

/* ---------- making and signing players ---------- */
const FIRST = 'Alex Ben Cole Connor Dylan Ethan Evan Jack Jacob Jake James Josh Kyle Liam Logan Luke Mason Matt Nathan Nick Noah Owen Ryan Sam Tyler William Zach Aidan Brady Carter Cooper Gavin Hunter Max Parker Riley Theo Wyatt Xavier Olivier Etienne Mathis Felix'.split(' ');
const LAST = 'Anderson Bennett Boucher Bradley Campbell Carlson Clarke Cote Crawford Davies Desjardins Doyle Fraser Gagnon Gallagher Grant Hansen Hayes Hughes Hunter Keller Kerr Lambert Lavoie MacDonald Marshall McBride McLean Mitchell Morin Murphy Nolan OBrien Parsons Peters Quinn Reid Roy Russell Schmidt Shaw Simmons Stewart Sullivan Thompson Tremblay Walsh Watson Wright Young'.split(' ');
const EURO = [['Adam Anton Axel Elias Emil Filip Hugo Isak Lucas Oscar Viggo William', 'Andersson Berg Eklund Forsberg Holm Johansson Karlsson Lindgren Lundqvist Nilsson Nordin Sandberg Sjogren Wallin', 'SWE'], ['Aleksi Eetu Joona Juho Kasper Lauri Mikael Niko Roope Samu', 'Hakala Heikkinen Jarvinen Kallio Koskela Laine Makinen Niemi Rantala Salonen Virtanen', 'FIN'], ['Alexei Artyom Daniil Dmitri Ivan Kirill Maxim Nikita Pavel Roman Yegor', 'Belov Fedorov Gusev Ivanov Kozlov Lebedev Morozov Orlov Petrov Sokolov Volkov Zaitsev', 'RUS'], ['Adam David Jakub Jan Matej Ondrej Petr Tomas Vojtech', 'Dvorak Horak Kucera Marek Novak Pospisil Prochazka Svoboda Vesely Zeman', 'CZE']];
function newName() {
  for (let i = 0; i < 20; i++) {
    let n, c;
    if (rnd() < .62) { n = pick(FIRST) + ' ' + pick(LAST).replace('OBrien', "O'Brien"); c = rnd() < .6 ? 'CAN' : 'USA'; }
    else { const e = pick(EURO); n = pick(e[0].split(' ')) + ' ' + pick(e[1].split(' ')); c = e[2]; }
    if (!S.names[n]) { S.names[n] = 1; return [n, c]; }
  }
  const a = pick(FIRST) + ' ' + pick(LAST) + '-' + pick(LAST); return [a.replace(/OBrien/g, "O'Brien"), 'CAN'];
}
function newPlayer(o) {
  const id = S.nextId++, pos = o.pos;
  const p = Object.assign({id, t: null, st: null, sh: rnd() < .62 ? 'L' : 'R', gs: +clamp((pos === 'D' ? .22 : .39) + gauss(.06), .1, .62).toFixed(3), ns: 0}, o);
  if (!p.n) [p.n, p.c] = newName();
  p.ht = p.ht || Math.round((pos === 'G' ? 75 : pos === 'D' ? 74 : 72.5) + gauss(1.8)); p.wt = p.wt || Math.round(195 + (p.ht - 73) * 6 + gauss(8));
  p.no = p.no || ri(10, 96); p.fic = 1;
  S.players[id] = p; dirty(); return p;
}
function makeDeal(p, aav, n, start, o) {
  o = o || {}; aav = round(aav, 1e3);
  const y = []; for (let i = 0; i < n; i++) y.push([aav, aav, 0, o.cl && ageJune(p, start + i) >= R.rfaAge ? o.cl : '']);
  if (p.ct && lastYear(p) >= start - 1 && lastYear(p) >= cy()) { p.ct.y.length = Math.max(0, start - p.ct.s); p.ct.y.push(...y); }
  else p.ct = {s: start, y};
  if (o.elc) p.ct.elc = start + n - 1;
  if (o.tw) p.ct.tw = 1; else delete p.ct.tw;
  delete p.ct.x; delete p.qo; delete p.old; delete p.offers; delete p.est;
}
function join(p, t, st) { p.t = t; p.st = st; dirty(); delete strengthCache[t]; }
function leave(p) { const t = p.t; p.old = lastYearRow(p); p.ct = null; p.t = null; p.st = null; p.was = t; delete p.qo; dirty(); if (t) delete strengthCache[t]; }
function signFiller(t, g) {
  const y = cy(), pool = all().filter(p => !p.t && !p.ret && grp(p) === g && ask(p, 1, y) <= minPay(y) * 1.2 && !p.dc).sort((a, b) => b.ov - a.ov);
  const p = pool[0] || newPlayer({pos: g === 'F' ? pick(['C', 'L', 'R']) : g, b: `${y - ri(23, 28)}-0${ri(1, 9)}-1${ri(0, 9)}`, ov: ri(61, 64), pot: 64});
  makeDeal(p, minPay(y), 1, y, {tw: 1}); join(p, t, 'N');
  if (t === S.user) news('team', `${p.n} signs a one-year, two-way deal to fill a hole.`, [t]);
}
const elcYears = p => { const a = age(p, planYear()); return a <= 21 ? 3 : a <= 23 ? 2 : 1; };
function elcPay(p) { const dy = p.dr ? p.dr[0] : S.year; const m = elcMax(dy); return p.dr && p.dr[1] <= 32 ? m : round(Math.max(minPay(planYear()), m - 75e3 - (p.dr && p.dr[1] > 100 ? 25e3 : 0)), 5e3); }
function signELC(p) {
  if (contracts(p.t) >= R.contracts) return 'You already have 50 contracts.';
  const y = planYear(); makeDeal(p, elcPay(p), elcYears(p), y, {elc: 1, tw: 1}); p.st = 'A'; dirty();
  return null;
}

/* ---------- season ---------- */
function news(k, x, ts) { S.news.push([S.year, S.day, S.phase, k, x, ts || []]); if (S.news.length > 420) S.news.splice(0, S.news.length - 420); }
function rec(t) { return S.rec[t] || (S.rec[t] = [0, 0, 0, 0, 0, 0, 0]); }   // w, l, otl, regulation+ot wins, gf, ga, streak
const pts = t => rec(t)[0] * 2 + rec(t)[2], gpOf = t => rec(t)[0] + rec(t)[1] + rec(t)[2];
function book(a, h, as, hs, ot) {
  const A = rec(a), H = rec(h), hw = hs > as, W = hw ? H : A, L = hw ? A : H;
  W[0]++; if (ot) L[2]++; else L[1]++; if (ot < 2) W[3]++;
  A[4] += as; A[5] += hs; H[4] += hs; H[5] += as;
  W[6] = W[6] > 0 ? W[6] + 1 : 1; L[6] = L[6] < 0 ? L[6] - 1 : -1;
}
const byPts = (a, b) => pts(b) / Math.max(1, gpOf(b)) - pts(a) / Math.max(1, gpOf(a)) || rec(b)[3] - rec(a)[3] || (rec(b)[4] - rec(b)[5]) - (rec(a)[4] - rec(a)[5]) || (a < b ? -1 : 1);
const table = f => TEAMS().filter(f || (() => true)).sort(byPts);
const BASE = 3.17;
/* expected goals for each side */
function odds(a, h, ga, gh, po) {
  const A = strength(a), H = strength(h), g = id => id ? P(id).ov : 58;
  const la = BASE * .975 * Math.exp(.05 * (A.off - H.def) + .05 * (A.def - A.off) * 0 - .0125 * (g(gh) - 82)), lh = BASE * 1.04 * Math.exp(.05 * (H.off - A.def) - .0125 * (g(ga) - 82));
  /* a coach is worth goals: his offense adds to his side, his defense takes from the other, a home edge does half of each */
  const c = (t, k) => HC.eff(t, k), hm = c(h, 'home') / 2, big = po ? (c(h, 'big') - c(a, 'big')) / 2 : 0;
  return [Math.max(.8, la + c(a, 'off') - c(h, 'def') - hm - big), Math.max(.8, lh + c(h, 'off') - c(a, 'def') + hm + big)];
}
function winProb(a, h) { // home team's chance, overtime included
  const [la, lh] = odds(a, h, strength(a).L.G[0], strength(h).L.G[0]); const pa = [], ph = []; let fa = Math.exp(-la), fh = Math.exp(-lh), w = 0, t = 0;
  for (let k = 0; k < 14; k++) { pa.push(fa); ph.push(fh); fa *= la / (k + 1); fh *= lh / (k + 1); }
  for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) { const q = pa[i] * ph[j]; if (j > i) w += q; else if (i === j) t += q; }
  return w + t * (.5 + (lh - la) * .09);
}
const stat = (p, po) => { const k = po ? 'q' : 's'; return p[k] || (p[k] = p.pos === 'G' ? [0, 0, 0, 0, 0, 0] : [0, 0, 0, 0, 0, 0]); };  // skater: gp g a +/- ppg sog; goalie: gp w sa ga so otl
const LW = [1.24, 1.05, .85, .62], PW = [1.3, 1, .7];
function startGoalie(t, po) { const G = strength(t).L.G; if (!G[1] || po || !G[0]) return G[0] || G[1]; const tired = S.last[t] === S.day - 1, gap = P(G[0]).ov - P(G[1]).ov; return rnd() < (tired ? .22 : clamp(.62 + gap * .02, .5, .9)) ? G[0] : G[1]; }
/* ---------- one game ----------
   Every game is played forward, a moment at a time: shots, hits, penalties and goals come at rates set by odds() above.
   A game you watch or coach runs through the same code. It keeps its own random stream and the list of your calls, so a
   game left half way can be rebuilt. Side 0 is the home team, side 1 the visitors.
   An event is [period, second, kind, side, player, others, u, v, units on the ice, skaters, minor stats].
   u is feet out from the goal being attacked, v feet to the side.
   Kinds: F faceoff, S save, M miss, B block, G goal, P penalty, H hit, N goalie pulled, O shootout try, E end of a period. */
const PENS = ['Hooking', 'Tripping', 'Slashing', 'Holding', 'Interference', 'High-sticking', 'Cross-checking', 'Roughing', 'Delay of game', 'Too many men'];
const EVMIN = 49, PPMIN = 4.5, PPSHARE = .205, PENRATE = 3.05 / 3600, SCALE = .93;
const CALLS = {   // [name, what it does, your scoring, their scoring, how it works against each look]
  ev: {push: ['Forecheck hard', 'More chances for both teams', 1.12, 1.09, {trap: 1.12, press: .92, tired: 1.12}], jump: ['Send the defense up', 'The most offense, and the most risk', 1.22, 1.22, {trap: .92, press: .86, tired: 1.14}],
    stretch: ['Stretch passes', 'Beats pressure, dies in traffic', 1.04, 1.02, {trap: .84, press: 1.22, tired: 1}], shell: ['Protect the lead', 'Slow the game down', .78, .8, {trap: 1, press: 1, tired: 1}]},
  pp: {point: ['Shots from the point', 'With traffic in front', 1, 1, {low: 1.22, high: .84, wide: 1}], cross: ['Cross-ice one-timer', 'Move the goalie, then shoot', 1.02, 1.1, {low: .84, high: 1.24, wide: .95}], net: ['Crash the net', 'Rebounds and tips', 1, 1, {low: .92, high: 1, wide: 1.22}]},
  pk: {box: ['Hold the box', 'Keep them outside', 1, 1, {shoot: 1.1, pass: .82, crash: .98}], chase: ['Pressure the puck', 'Force a mistake', 1.6, 1, {shoot: .8, pass: 1.16, crash: 1}], front: ['Clear the front', 'Win the net area', .8, 1, {shoot: 1, pass: 1.04, crash: .8}]}};
const LOOKS = {ev: {base: 'They are playing it straight.', trap: 'They are clogging the middle.', press: 'They are pressing hard up the ice.', tired: 'They look tired after a long shift.'},
  pp: {low: 'Their killers are packed in low.', high: 'Their killers are up high, chasing.', wide: 'Their killers are spread wide, and the front is open.'},
  pk: {shoot: 'They want shots from the point.', pass: 'They are passing side to side.', crash: 'They have two men at the net.'}};
const seeded = (g, f) => { const k = S.seed; S.seed = g.sd; try { return f(); } finally { g.sd = S.seed; S.seed = k; } };
const zGoal = p => Math.exp(.041 * (p.ov - 78)) * (p.pos === 'D' ? .35 * p.gs / .22 : Math.pow(p.gs / .39, .85) * 1.12);
const zHelp = p => Math.exp(.041 * (p.ov - 78)) * (p.pos === 'D' ? .5 : 1) * ((1 - p.gs) / (p.pos === 'D' ? .78 : .61));
function newGame(a, h, po, calls) {
  const ga = startGoalie(a, po), gh = startGoalie(h, po), [la, lh] = odds(a, h, ga, gh, po), A = strength(a), H = strength(h), sd = (S.seed ^ Math.floor(hash(a, h, S.year, S.day) * 2 ** 31)) | 0;
  rnd();
  return {a, h, po: po ? 1 : 0, y: S.year, d: S.day, ga, gh, l: [lh, la], shot: [25.2 - (A.def - 79) * .35 + lh, 25.2 - (H.def - 79) * .35 + la], L: [H.L, A.L].map(L => ({F: L.F, D: L.D})), f: [H.f, A.f],
    sd0: sd, sd, calls: calls || {}, E: [], sc: [0, 0], per: 1, s: 0, pen: [[], []], net: [1, 1], tm: [1, 1], legs: [0, 0, 0, 0], now: null, stop: 1, askAt: -99, ot: 0, over: 0, so: null, me: h === S.user ? 0 : a === S.user ? 1 : -1};
}
const abs = g => (g.per - 1) * 1200 + g.s;
const down = (g, o) => Math.min(2, g.pen[o].length);
const plen = g => g.per > 3 && !g.po ? 300 : 1200;
const three = g => g.per > 3 && !g.po;
const skaters = (g, o) => three(g) ? 3 : 5 - down(g, o) + (g.net[o] ? 0 : 1);
/* who is on the ice for a unit: forwards u, defense pair d, n skaters */
function onIce(L, u, d, n) {
  const F = L.F[u] || [], X = L.D[d] || [], l = n >= 5 ? [...F, ...X] : n === 4 ? [F[1], F[0], ...X] : n === 3 ? [F[1], F[0], X[0]] : [F[1], ...X];
  if (n > 5) l.push((L.F[u === 1 ? 0 : 1] || [])[1]); return l.filter(Boolean);
}
const lineOv = (L, u) => { const w = (id, k) => id && P(id) ? slotOv(P(id), k) : 54, l = L.F[u]; return (w(l[0], 'W') + w(l[1], 'C') * 1.15 + w(l[2], 'W')) / 3.15; };
const situation = (g, o) => { const d = down(g, 1 - o) - down(g, o); return d > 0 ? 'pp' : d < 0 ? 'pk' : 'ev'; };
const look = g => { const k = Object.keys(LOOKS[situation(g, g.me)]), n = hash(g.sd0, g.E.length, 'look'); return k[Math.floor(n * k.length)]; };
/* is this a moment for the coach? mode: none, big, all */
function askNow(g, mode) {
  if (g.over || g.me < 0 || mode === 'none' || g.so || g.per > 3 && !g.po && g.E.length && g.E[g.E.length - 1][2] !== 'E' && !g.stop) return null;
  const o = g.me, m = g.sc[o] - g.sc[1 - o], left = plen(g) - g.s, k = situation(g, o), since = abs(g) - g.askAt;
  if (g.calls[g.E.length] && !/^to/.test(g.calls[g.E.length])) return null;
  if (g.per === 3 && left <= 170 && left > 15 && m < 0 && m >= -2 && g.net[o] && since > 45) return {k: 'pull', look: ''};
  if (!g.stop) return null;
  const fresh = k !== 'ev' && g.sit !== k, late = g.per >= 3 && left <= 420 && Math.abs(m) <= 2;
  if (mode === 'all' ? since >= 45 || fresh || !g.s : fresh || !g.s || late && since >= 60) return {k, look: look(g)};
  return null;
}
function applyCall(g) {
  const c = g.calls[g.E.length]; if (!c || g.done === g.E.length) return; g.done = g.E.length;
  const o = g.me; let x = c; if (/^to\+/.test(x)) { if (g.tm[o]) { g.tm[o] = 0; g.legs = [0, 0, 0, 0]; g.boost = 1.05; } x = x.slice(3); }
  g.askAt = abs(g); g.sit = situation(g, o); if (x === '-' || !x) return;
  if (x === 'pull') { g.net[o] = 0; g.pulled = 1; return; } if (x === 'stay') { g.keep = 1; return; }
  const [k, ln, st] = x.split(':'), q = CALLS[k] && CALLS[k][st]; if (!q) return;
  const u = +ln, w = q[4][look(g)] || 1; let f = q[2] * (k === 'pk' ? 1 : w), a = q[3] * (k === 'pk' ? w : 1);
  if (k === 'ev' && u >= 0) { const e = lineOv(g.L[o], u) - g.f[o]; f *= Math.exp(.045 * e) * (1 - .07 * g.legs[u]); a *= Math.exp(-.025 * e) * (1 + .04 * g.legs[u]); g.legs = g.legs.map((v, i) => i === u ? Math.min(4, v + 1) : Math.max(0, v - 1)); }
  g.now = {f: f * (g.boost || 1), a, u: k === 'ev' ? u : -1, k, till: abs(g) + 150}; g.boost = 0;
}
/* play on to the next moment worth showing */
function stepGame(g) {
  if (g.over) return null;
  return seeded(g, () => {
    applyCall(g);
    if (g.so) return shootout(g);
    if (!g.s && (!g.E.length || g.E[g.E.length - 1][2] === 'E')) { const ln = units(g, 0), c = [0, 1].map(o => (g.L[o].F[ln[o * 2]] || [])[1]), w = rnd() < .5 ? 0 : 1; g.stop = 0; return put(g, 'F', w, c[w], [c[1 - w]], 100, 0, ln, []); }
    const quiet = [];
    for (;;) {
      if (g.now && (abs(g) > g.now.till || g.now.k !== situation(g, g.me))) g.now = null;
      const len = plen(g), late = g.per === 3 && Math.abs(g.sc[0] - g.sc[1]) <= 2 && g.sc[0] !== g.sc[1], tr = g.sc[0] < g.sc[1] ? 0 : 1, R = [], add = (r, k, o, x) => { if (r > 0) R.push([r, k, o, x]); };
      if (g.pullAt == null) g.pullAt = len - ri(75, 130);
      for (const o of [0, 1]) {
        const q = 1 - o, d = down(g, q) - down(g, o), c = g.now ? o === g.me ? g.now.f : g.now.a : 1; let ge = g.l[o] * (1 - PPSHARE) * SCALE / (EVMIN * 60), se = g.shot[o] * .8 / (EVMIN * 60);
        if (three(g)) { const sh = clamp(.5 + (g.l[o] - g.l[q]) * .09, .15, .85); ge = 1.08 / 300 * sh; se = ge / .17; }
        else if (d > 0) { ge = g.l[o] * PPSHARE * SCALE / (PPMIN * 60) * (d > 1 ? 1.9 : 1); se = g.shot[o] * .17 / (PPMIN * 60) * (d > 1 ? 1.4 : 1); } else if (d < 0) { ge *= .13; se *= .22; }
        if (!g.net[o]) { ge *= 1.7; se *= 1.5; } if (!g.net[q]) { ge = Math.max(ge * 4.6, 2.4e-3); se = ge / .72; }
        ge *= c; se = Math.max(se * (1 + (c - 1) * .7), ge * 1.3);
        add(ge, 'G', o); add(se - ge, 'S', o); add(se * .2, 'M', o); add(se * .22, 'B', o); add(se * .27, 'b', o); add(3.2 / 3600, 'H', o); add(17 / 3600, 'h', o); if (!three(g)) add(PENRATE * (down(g, o) ? .5 : down(g, q) ? 1.3 : 1), 'P', o);
      }
      const tot = R.reduce((a, r) => a + r[0], 0), dt = -Math.log(1 - rnd()) / tot; let edge = len; for (const l of g.pen) for (const x of l) edge = Math.min(edge, x); if (late && g.net[tr] && !(tr === g.me && g.keep) && g.pullAt > g.s) edge = Math.min(edge, g.pullAt);
            if (g.s + dt >= edge) {
        g.s = edge; for (const o of [0, 1]) g.pen[o] = g.pen[o].filter(x => x > edge);
        if (edge >= len) return endPeriod(g, quiet);
        if (edge === g.pullAt && late) { g.net[tr] = 0; return put(g, 'N', tr, tr ? g.ga : g.gh, [], 60, 0, units(g, 0), quiet); }
        continue;
      }
      g.s = Math.max(g.s + dt, g.E.length ? g.s + 1 : 1); if (g.s >= len) { g.s = len; return endPeriod(g, quiet); }
      const [, k, o] = wpick(R, r => r[0]), q = 1 - o;
      if (k === 'h' || k === 'b') { const w = k === 'h' ? o : q, ln = units(g, 0), l = onIce(g.L[w], ln[w * 2], ln[w * 2 + 1], skaters(g, w)).map(P); quiet.push([k, wpick(l, p => p.pos === 'D' ? 1.3 : 1).id]); continue; }
      return moment(g, k, o, quiet);
    }
  });
}
/* which forward line and defense pair each side has out; w leans on scoring lines for the side with the puck */
function units(g, o, k) {
  const out = []; for (const s of [0, 1]) {
    const sit = situation(g, s), L = g.L[s], ok = g.now && s === g.me && g.now.u >= 0 && sit === 'ev', W = !g.net[s] ? [1, .15, 0, 0] : three(g) ? [2, .8, .2, .05] : sit === 'pp' ? [2.1, .8, .08, .02] : sit === 'pk' ? [.4, 1, 1.1, .5] : LW, X = sit === 'pp' || !g.net[s] ? [1.3, .5, .05] : PW;
    out.push(ok ? g.now.u : wpick([0, 1, 2, 3], u => W[u] * (k && s === o ? L.F[u].reduce((a, id) => a + (id ? k(P(id)) : .01), 0) : 1)), wpick([0, 1, 2], u => X[u]));
  }
  return out;
}
const put = (g, k, o, p, r, u, v, ln, quiet) => { const e = [g.per, Math.floor(g.s), k, o, p || 0, r, Math.round(u), Math.round(v), ln, [skaters(g, 0), skaters(g, 1)], quiet]; g.E.push(e); return e; };
function moment(g, k, o, quiet) {
  const q = 1 - o, shot = 'GSMB'.includes(k), ln = units(g, o, k === 'G' ? zGoal : shot ? () => 1 : null), on = s => onIce(g.L[s], ln[s * 2], ln[s * 2 + 1], skaters(g, s)).map(P), me = on(o), op = on(q);
  if (shot) {
    const p = wpick(me, k === 'G' ? zGoal : x => x.pos === 'D' ? 1.2 : 2), D = p.pos === 'D', far = k === 'G' ? 0 : 1; let u = D ? ri(28, 58) : far ? ri(9, 42) : ri(5, 26), v = D ? ri(-32, 32) : ri(-1, 1) * ri(0, 4 + Math.round(u * .55)); if (!g.net[q]) u = ri(60, 150);
    if (k === 'S') { g.stop = rnd() < .42 ? 1 : 0; return put(g, k, o, p.id, [g.stop], u, v, ln, quiet); }
    if (k === 'M') { g.stop = 0; return put(g, k, o, p.id, [], u, v, ln, quiet); }
    if (k === 'B') { g.stop = 0; return put(g, k, o, p.id, [wpick(op, x => x.pos === 'D' ? 1.7 : .8).id], u + 6, v, ln, quiet); }
    const as = [], H = x => x === p || as.includes(x) ? 0 : zHelp(x); if (rnd() < .945) { as.push(wpick(me, H)); if (rnd() < .81) as.push(wpick(me, H)); }
    const pp = down(g, q) > down(g, o), en = !g.net[q]; g.sc[o]++; g.stop = 1; g.now = null; const e = put(g, k, o, p.id, [pp ? 1 : 0, en ? 1 : 0, ...as.map(x => x.id)], u, v, ln, quiet);
    if (pp && g.pen[q].length) { g.pen[q].sort((a, b) => a - b).shift(); }
    const m = Math.abs(g.sc[0] - g.sc[1]), tr = g.sc[0] < g.sc[1] ? 0 : 1; if (!g.net[1 - tr] || !m || m > 2) g.net = [1, 1];
    if (g.per > 3) { g.over = 1; g.ot = 1; g.E.push([g.per, Math.floor(g.s), 'E', o, 0, [1], 0, 0, ln, [5, 5], []]); }
    return e;
  }
  if (k === 'P') { const p = wpick(me, x => x.pos === 'D' ? 1.15 : 1), x = wpick(op, () => 1); g.pen[o].push(g.s + 120); g.stop = 1; return put(g, k, o, p.id, [ri(0, PENS.length - 2), x.id], ri(8, 150), ri(-36, 36), ln, quiet); }
  g.stop = 0; const p = wpick(me, x => x.pos === 'D' ? 1.3 : 1), x = wpick(op, () => 1); return put(g, 'H', o, p.id, [x.id], ri(6, 190), rnd() < .5 ? 38 : -38, ln, quiet);
}
function endPeriod(g, quiet) {
  const tie = g.sc[0] === g.sc[1], fin = g.per >= 3 && !tie, ln = units(g, 0), e = put(g, 'E', 0, 0, [fin ? 1 : 0], 0, 0, ln, quiet);
  if (fin) { g.over = 1; return e; }
  g.pen = g.pen.map(l => l.map(x => x - plen(g)).filter(x => x > 0)); g.net = [1, 1]; g.now = null; g.stop = 1; g.keep = 0; g.legs = [0, 0, 0, 0];
  if (g.per >= 3) g.pen = [[], []];
  if (g.per === 4 && !g.po) { g.so = {n: [0, 0], g: [0, 0], o: 1, l: [0, 1].map(o => g.L[o].F.flat().filter(Boolean).sort((a, b) => zGoal(P(b)) - zGoal(P(a))))}; g.per = 5; g.s = 0; return e; }
  g.per++; g.s = 0; g.pullAt = null; return e;
}
function shootout(g) {
  const o = g.so.o, q = 1 - o, z = g.so, l = z.l[o], id = l[z.n[o] % l.length], in_ = rnd() < clamp(.32 + (g.l[o] - g.l[q]) * .05, .15, .5) ? 1 : 0; g.s++; z.n[o]++; z.g[o] += in_; z.o = q;
  const e = put(g, 'O', o, id, [in_, z.g[0], z.g[1]], 12, ri(-6, 6), [0, 0, 0, 0], []), [a, b] = [0, 1].map(k => Math.max(3 - z.n[k], z.n[0] !== z.n[1] && Math.max(...z.n) > 3 && z.n[k] < Math.max(...z.n) ? 1 : 0));
  const done = z.g[0] > z.g[1] + b || z.g[1] > z.g[0] + a; if (done && (z.n[0] === z.n[1] || Math.max(...z.n) <= 3 || !b && !a)) { const w = z.g[0] > z.g[1] ? 0 : 1; g.sc[w]++; g.over = 1; g.ot = 2; g.E.push([5, g.s, 'E', w, 0, [1], 0, 0, [0, 0, 0, 0], [5, 5], []]); }
  return e;
}
/* put a finished game into the season's numbers */
function bookGame(g) {
  const {a, h, po, L} = g, [hs, as] = g.sc, ot = g.ot, sa = [0, 0], ga = [0, 0], up = (id, i, n) => { const p = P(id); if (p) stat(p, po)[i] += n; };
  for (const e of g.E) {
    const [, , k, o, id, r, , , ln, n] = e; if (k === 'S') { up(id, 5, 1); sa[1 - o]++; }
    if (k !== 'G') continue; up(id, 1, 1); up(id, 5, 1); if (r[0]) up(id, 4, 1); r.slice(2).forEach(x => up(x, 2, 1)); if (!r[1]) { sa[1 - o]++; ga[1 - o]++; }
    if (!r[0]) for (const s of [0, 1]) for (const x of onIce(L[s], ln[s * 2], ln[s * 2 + 1], n[s])) up(x, 3, s === o ? 1 : -1);
  }
  [[g.gh, 0, hs > as], [g.ga, 1, as > hs]].forEach(([id, i, w]) => { const p = P(id); if (!p) return; const s = stat(p, po); s[0]++; if (w) s[1]++; else if (ot) s[5]++; s[2] += sa[i]; s[3] += ga[i]; if (!(i ? hs - (ot === 2 && !w ? 1 : 0) : as - (ot === 2 && !w ? 1 : 0))) s[4]++; });
  for (const t of [a, h]) { const l = sheet(L[t === h ? 0 : 1]).all; for (const x of l) stat(x.p, po)[0]++; S.last[t] = S.day; hurt(t, l, po, t === h ? g.gh : g.ga); }
  const b = {a, h, as, hs, ot, ga: g.ga, gh: g.gh, sa, po, y: g.y, d: g.d, l: g.l.map(x => Math.round(x * 100) / 100), L: g.L, E: g.E};
  if (a === S.user || h === S.user) { S.box = b; S.live = null; (S.boxes = S.boxes || []).push(b); if (S.boxes.length > 120) S.boxes.shift(); }
  else { S.wk = (S.wk || []).filter(x => x.y === S.year && x.d >= (po ? S.day - 14 : Math.floor(S.day / 7) * 7 - 7) && !x.po === !po); S.wk.push(b); }
  return [as, hs, ot];
}
/* the user's game can be played by hand first; S.live says where it stands */
function playGame(a, h, po) {
  let g = null; if (S.live && S.live.go && S.live.a === a && S.live.h === h) { g = G0; S.live = null; G0 = null; }
  if (!g) { g = newGame(a, h, po); while (!g.over) stepGame(g); }
  return bookGame(g);
}
let G0 = null;
const myGameToday = () => { if (S.phase === 'playoffs') { if (S.cup || !alive(S.user)) return null; const m = S.po.s[S.po.r].find(m => m.a === S.user || m.z === S.user), n = m.g.length, up = [0, 1, 4, 6].includes(n); return {a: up ? m.z : m.a, h: up ? m.a : m.z, po: 1, n: n + 1, w: m.w, m}; } const g = nextGame(); return g && g[0] === S.day ? {a: T(g[1]), h: T(g[2]), po: 0} : null; };
/* open the user's game for today, or pick up the one in progress */
function openGame() {
  const m = myGameToday(); if (!m) return null; heal(); if (S.phase === 'playoffs') { for (const t of [m.a, m.h]) setRoster(t, true); } else for (const t of [m.a, m.h]) { const h = active(t), n = g => h.filter(p => grp(p) === g).length; if (n('F') < 12 || n('D') < 6 || n('G') < 2 || (t !== S.user && h.length > R.roster)) setRoster(t, t === S.user); }
  const v = S.live && S.live.d === S.day && S.live.a === m.a && S.live.h === m.h ? S.live : null, k = S.seed; if (v) S.seed = v.s; else S.live = {d: S.day, a: m.a, h: m.h, s: S.seed, c: {}, n: 0};
  const g = newGame(m.a, m.h, m.po, S.live.c); S.seed = k; for (let i = 0; v && i < v.n && !g.over; i++) stepGame(g); return g;
}
/* the game is over: play the rest of the day around it */
function closeGame(g) { while (!g.over) stepGame(g); G0 = g; S.live.go = 1; if (S.phase === 'playoffs') poDay(); else simDay(); S.live = null; G0 = null; return S.box; }
function sheet(L) {
  const l = [];
  L.F.forEach((x, i) => x.forEach(id => id && P(id) && l.push({p: P(id), w: LW[i], u: i}))); L.D.forEach((x, i) => x.forEach(id => id && l.push({p: P(id), w: PW[i], u: i})));
  return {all: l};
}
const HURT = ['upper body', 'lower body', 'knee', 'shoulder', 'ankle', 'hand', 'groin', 'concussion', 'back', 'wrist'];
function hurt(t, l, po, gl) {
  const k = 1 - HC.eff(t, 'health');
  for (const x of l) if (rnd() < .0042 * k) injure(x.p);
  const g = P(gl); if (g && rnd() < .0022 * k) injure(g);
}
function injure(p) {
  const r = rnd(), d = r < .55 ? ri(3, 14) : r < .82 ? ri(15, 42) : r < .95 ? ri(43, 100) : ri(110, 220);
  p.inj = {d: S.day + d, n: pick(HURT)}; if (d >= 24) p.inj.l = S.day + d > 194 ? 2 : 1;
  delete strengthCache[p.t];
  if (p.t === S.user || p.ov >= 86) news(p.t === S.user ? 'team' : 'league', `${p.n} (${p.t}) is out ${d > 100 ? 'for months' : d >= 14 ? 'about ' + Math.round(d / 7) + ' weeks' : d + ' days'}: ${p.inj.n}.`, [p.t]);
}
function heal() { for (const p of all()) if (p.inj && p.inj.d <= S.day) { delete p.inj; delete strengthCache[p.t]; if (p.t === S.user) news('team', `${p.n} is healthy again.`, [p.t]); } }
function dayDate(d, y) { const [a, m, dd] = D.day0.split('-').map(Number); const t = new Date(Date.UTC(a, m - 1, dd + d + ((y == null ? S.year : y) - 2026) * 364)); return t; }
const gamesOn = d => { const out = []; for (let i = S.gi; i < S.sched.length && S.sched[i][0] <= d; i++) if (S.sched[i][0] === d) out.push(S.sched[i]); return out; };
const seasonOver = () => S.gi >= S.sched.length;
const nextGame = () => { for (let i = S.gi; i < S.sched.length; i++) { const g = S.sched[i]; if (T(g[1]) === S.user || T(g[2]) === S.user) return g; } return null; };
let TI = null; const T = i => (TI = TI || TEAMS())[i];
/* play one day of the regular season */
function simDay() {
  heal();
  if (S.day % 7 === 0) weekly();
  for (const t of TEAMS()) { const h = active(t), n = g => h.filter(p => grp(p) === g).length; if (n('F') < 12 || n('D') < 6 || n('G') < 2 || (t !== S.user && h.length > R.roster)) setRoster(t, t === S.user); }
  while (S.gi < S.sched.length && S.sched[S.gi][0] <= S.day) {
    const g = S.sched[S.gi], a = T(g[1]), h = T(g[2]), r = playGame(a, h);
    g.length = 3; g.push(...r); book(a, h, ...r); S.gi++;
  }
  if (S.day === R.deadline) news('league', 'The trade deadline passes.');
  S.day++;
  if (seasonOver()) startPlayoffs();
}
/* can the user's team play today? */
function blocked() { if (S.fired) return [{k: 'fired', x: 'You were let go. Pick a new team.'}]; if (S.phase === 'season') return rosterIssues(S.user).filter(i => i.k !== 'few'); return []; }
function weekly() {
  for (const t of TEAMS()) if (t !== S.user) setRoster(t);
  if (S.day > R.deadline) return;
  S.inbox = S.inbox.filter(o => o.till >= S.day);
  const hot = S.day > R.deadline - 28;
  if (rnd() < (hot ? .7 : .3) && S.inbox.length < 3) callUser();
  const n = hot ? 3 : rnd() < .3 ? 1 : 0;
  for (let i = 0; i < n; i++) cpuTrade();
}
/* a contender buys a veteran from a seller */
function cpuTrade() {
  const r = powerRank().slice().sort((a, b) => byPts(a, b)), buy = pick(r.slice(0, 14)), sell = pick(r.slice(18));
  if (buy === S.user || sell === S.user) return;
  const c = nhl(sell).filter(p => !p.inj && p.ov >= 73 && age(p) >= 27 && yearsLeft(p) <= 2 && !blocks(p, buy)).sort((a, b) => b.ov - a.ov).slice(0, 6); if (!c.length) return;
  const p = pick(c), o = buildOffer(buy, sell, p); if (o) doTrade(o, {t: sell, players: [p.id], picks: []}, true);
}
/* what team t would give up for player p (someone on team `from`) */
function buildOffer(t, from, p, want) {
  const goalV = (want || playerValue(p, from)) * 1.05 + 2, b = {t: from, players: [p.id], picks: []}; if (goalV < 4) return null;
  const mine = playerValue(p, t); if (mine < goalV * .8) return null;
  const A = [...picksOf(t).filter(k => !k.pr && k.y <= draftYear() + 1).map(k => ({k, v: pickValue(k, from)})), ...org(t).filter(x => age(x) <= 23 && x.ov < 78 && seen(x) >= 72 && x.st !== 'N').map(x => ({x, v: playerValue(x, from)}))].filter(z => z.v > 1.5).sort((a, b) => b.v - a.v);
  const a = {t, players: [], picks: []}; let got = 0;
  for (const z of A) { if (got >= goalV) break; if (got + z.v > goalV * 1.22 + 3) continue; if (a.players.length + a.picks.length >= 4) break; (z.k ? a.picks : a.players).push(z.k ? z.k.id : z.x.id); got = sideValue(a, from); }
  if (got < goalV) { const more = A.filter(z => !(z.k ? a.picks.includes(z.k.id) : a.players.includes(z.x.id))).reverse().find(z => got + z.v * .8 >= goalV && z.v < goalV * .6 + 6); if (more) { (more.k ? a.picks : a.players).push(more.k ? more.k.id : more.x.id); got = sideValue(a, from); } }
  if (got < goalV * .97 || sideValue(a, t) > mine * 1.35 + 4) return null;
  if (tradeCheck(a, b).length) {   // no room: send matching pay back
    const back = nhl(t).filter(x => hit(x) > 1e6 && x.ov < p.ov - 3 && !blocks(x, from) && x.pos !== 'G').sort((x, z) => Math.abs(hit(x) - hit(p)) - Math.abs(hit(z) - hit(p))).slice(0, 5);
    for (const x of back) { const c = {t, players: a.players.concat(x.id), picks: a.picks}; if (!tradeCheck(c, b).length && sideValue(c, from) >= goalV * .97) return c; }
    return null;
  }
  return a;
}
function callUser() {
  const u = S.user, st = stage(u), c = nhl(u).filter(p => !p.inj && p.ov >= 71 && !S.inbox.some(o => o.b.players.includes(p.id)));
  if (!c.length) return;
  const p = wpick(c, x => (age(x) >= 28 ? 2 : 1) * (yearsLeft(x) === 1 ? 2 : 1) * (st < 0 && x.ov > 76 ? 2 : 1));
  const t = pick(powerRank().slice(0, 20).filter(x => x !== u)); if (blocks(p, t)) return;
  const o = buildOffer(t, u, p); if (o) { S.inbox.push({id: S.nextId++, a: o, b: {t: u, players: [p.id], picks: []}, till: Math.min(S.day + 10, R.deadline)}); }
}
/* pieces the other team would add or want so the deal works; a gives to b (computer) */
function balance(a, b) {
  const v = tradeView(a, b); if (v.ok) return a;
  const have = [...picksOf(a.t).filter(k => !a.picks.includes(k.id)).map(k => ({k, v: pickValue(k, b.t)})), ...org(a.t).filter(p => !a.players.includes(p.id) && (p.ct || p.st === 'R') && age(p) <= 25 && !blocks(p, b.t)).map(p => ({p, v: playerValue(p, b.t)}))].filter(x => x.v > 1).sort((x, y) => x.v - y.v);
  const put = x => ({t: a.t, players: x.p ? a.players.concat(x.p.id) : a.players, picks: x.k ? a.picks.concat(x.k.id) : a.picks, ret: a.ret});
  for (const x of have) { const n = put(x); if (tradeView(n, b).ok) return n; }
  let cur = a; for (const x of have.slice().reverse()) { if (x.v > v.short * 1.05) continue; const n = {t: a.t, players: x.p ? cur.players.concat(x.p.id) : cur.players, picks: x.k ? cur.picks.concat(x.k.id) : cur.picks, ret: a.ret}; if (n.players.length + n.picks.length > 7) break; cur = n; if (tradeView(cur, b).ok) return cur; }
  return null;
}

/* ---------- playoffs ---------- */
const conf = t => D.teams[t][2], div = t => D.teams[t][3];
const DIVS = {A: 'Atlantic', M: 'Metropolitan', C: 'Central', P: 'Pacific'};
function bracket() {
  const out = [];
  for (const [c, ds] of [['E', ['A', 'M']], ['W', ['C', 'P']]]) {
    const top = ds.map(d => table(t => div(t) === d).slice(0, 3)), wc = table(t => conf(t) === c).filter(t => !top.flat().includes(t)).slice(0, 2);
    const [x, y] = byPts(top[0][0], top[1][0]) < 0 ? [0, 1] : [1, 0];   // the better division winner gets the second wild card
    out.push([top[x][0], wc[1]], [top[x][1], top[x][2]], [top[y][0], wc[0]], [top[y][1], top[y][2]]);
  }
  return out;
}
function startPlayoffs() {
  S.phase = 'playoffs'; S.final = {}; for (const t of TEAMS()) S.final[t] = [...rec(t)];
  const b = bracket(); S.po = {r: 0, s: [b.map(([a, z]) => ({a, z, w: [0, 0], g: []}))]};
  for (const p of all()) { delete p.q; if (p.inj && p.inj.l === 2 && p.inj.d < S.day + 10) p.inj.l = 1; }
  const pt = table()[0]; news('league', `The regular season ends. ${tn(pt)} win the Presidents' Trophy with ${pts(pt)} points.`, [pt]);
  S.cup = null; S.madePO = b.flat(); awards();
  prepPlayoffs();
}
function prepPlayoffs() { for (const t of S.madePO) if (t !== S.user) setRoster(t); else setRoster(t, true); }
const ROUNDS = ['First round', 'Second round', 'Conference finals', 'Stanley Cup Final'];
function poDay() {
  if (S.phase !== 'playoffs' || S.cup) return;
  heal(); for (const t of S.madePO) { const h = active(t), n = g => h.filter(p => grp(p) === g).length; if (n('F') < 12 || n('D') < 6 || n('G') < 2) setRoster(t, true); }
  const cur = S.po.s[S.po.r];
  for (const m of cur) {
    if (m.w[0] === 4 || m.w[1] === 4) continue;
    const n = m.g.length, aHome = [0, 1, 4, 6].includes(n), a = aHome ? m.z : m.a, h = aHome ? m.a : m.z, r = playGame(a, h, true);
    const x = aHome ? [r[1], r[0], r[2]] : r; m.g.push(x); m.w[x[0] > x[1] ? 0 : 1]++;
    if (m.w[0] === 4 || m.w[1] === 4) { const w = m.w[0] === 4 ? m.a : m.z, l = w === m.a ? m.z : m.a; if (S.po.r < 3) news(w === S.user || l === S.user ? 'team' : 'league', `${tn(w)} beat ${tn(l)} in ${m.g.length} games.`, [w, l]); }
  }
  S.day += 2;
  if (cur.every(m => m.w[0] === 4 || m.w[1] === 4)) {
    const w = cur.map(m => m.w[0] === 4 ? m.a : m.z);
    if (S.po.r === 3) { finishPlayoffs(w[0], cur[0]); return; }
    const nx = []; for (let i = 0; i < w.length; i += 2) { const [a, z] = byPts(w[i], w[i + 1]) <= 0 ? [w[i], w[i + 1]] : [w[i + 1], w[i]]; nx.push({a, z, w: [0, 0], g: []}); }
    S.po.r++; S.po.s.push(nx);
  }
}
const alive = t => { if (!S.po) return false; const s = S.po.s[S.po.r].find(m => m.a === t || m.z === t); return !!s && !(s.w[s.a === t ? 1 : 0] === 4); };
function poWins(t) { let n = 0; if (S.po) for (const r of S.po.s) for (const m of r) if ((m.a === t && m.w[0] === 4) || (m.z === t && m.w[1] === 4)) n++; return S.madePO && S.madePO.includes(t) ? n : -1; }
function finishPlayoffs(w) {
  S.cup = w; HC.turn(); const l = S.po.s[3][0].a === w ? S.po.s[3][0].z : S.po.s[3][0].a;
  const c = org(w).filter(p => p.q).map(p => ({p, v: p.pos === 'G' ? (p.q[2] ? (1 - p.q[3] / p.q[2] - .895) * p.q[2] * .32 + p.q[1] * .5 : 0) : p.q[1] * 1.2 + p.q[2] + (p.pos === 'D' ? 3 : 0)})).sort((a, b) => b.v - a.v)[0];
  if (c) { S.aw['Conn Smythe'] = [c.p.id, c.p.n, w]; honor(c.p, 'Conn Smythe'); }
  news('league', `${tn(w)} win the Stanley Cup.${c ? ' ' + c.p.n + ' wins the Conn Smythe.' : ''}`, [w]);
  for (const p of nhl(w)) if (p.q) honor(p, 'Stanley Cup');
  judge();
  S.hist.push({y: S.year, cup: w, ru: l, aw: S.aw, me: S.user, rec: [...rec(S.user)], w: poWins(S.user), pres: table()[0], top: scorers(all(), 0).slice(0, 5).map(p => [p.n, p.t, ...p.s.slice(0, 3)])});
}
const honor = (p, x) => (p.aw = p.aw || []).push([S.year, x]);
const pointsOf = (p, k) => { const s = p[k || 's']; return s ? s[1] + s[2] : 0; };
const scorers = (l, po) => { const k = po ? 'q' : 's'; return l.filter(p => p.pos !== 'G' && p[k]).sort((a, b) => pointsOf(b, k) - pointsOf(a, k) || b[k][1] - a[k][1] || a[k][0] - b[k][0]); };
const svp = s => s[2] ? 1 - s[3] / s[2] : 0;
function awards() {
  const A = {}, give = (n, p) => { if (p) { A[n] = [p.id, p.n, p.t]; honor(p, n); } }, l = scorers(all().filter(p => p.t), 0);
  give('Art Ross', l[0]); give('Rocket Richard', l.slice().sort((a, b) => b.s[1] - a.s[1] || a.s[0] - b.s[0])[0]);
  const g = all().filter(p => p.t && p.pos === 'G' && p.s && p.s[0] >= 30).sort((a, b) => (svp(b.s) - .9) * b.s[2] - (svp(a.s) - .9) * a.s[2])[0];
  const mv = p => pointsOf(p) * (.8 + .4 * standingNow(p.t)) + p.s[1] * .2 + (p.pos === 'D' ? 18 : 0);
  const hart = l.slice(0, 40).sort((a, b) => mv(b) - mv(a)); give('Hart', hart[0]); S.race = hart.slice(0, 5).map(p => p.id);   // the finalists, for the ceremony
  give('Norris', l.filter(p => p.pos === 'D').sort((a, b) => pointsOf(b) + b.ov * 2.2 + b.s[3] * .3 - pointsOf(a) - a.ov * 2.2 - a.s[3] * .3)[0]); give('Vezina', g);
  const rk = all().filter(p => p.t && p.ns === 0 && p.s && p.s[0] >= 25 && age(p) < 26), rv = p => p.pos === 'G' ? (svp(p.s) - .89) * 1500 + p.s[1] * .5 : pointsOf(p) * (p.pos === 'D' ? 1.35 : 1);
  give('Calder', rk.sort((a, b) => rv(b) - rv(a))[0]);
  S.aw = A; news('league', 'Awards: ' + Object.entries(A).map(([k, v]) => `${v[1]} (${k})`).join(', ') + '.');
}
const standingNow = t => 1 - table().indexOf(t) / 31;

/* ---------- owner ---------- */
function setGoal() {
  const i = powerRank().indexOf(S.user);
  S.goal = i < 7 ? {k: 'round', x: 'Win a playoff round'} : i < 18 ? {k: 'po', x: 'Make the playoffs'} : i < 26 ? {k: 'pts', x: 'Finish with at least 84 points'} : {k: 'dev', x: 'Stay out of the bottom five'};
}
function goalMet() { const w = poWins(S.user), k = S.goal.k, r = table().indexOf(S.user); return k === 'round' ? w >= 1 : k === 'po' ? w >= 0 : k === 'pts' ? pts(S.user) >= 84 || w >= 0 : r < 27; }
function judge() {
  const met = goalMet(), w = poWins(S.user); let d = met ? 12 : -18; if (S.cup === S.user) d += 40; else if (w > 0) d += w * 5;
  S.tenure++; const was = S.trust; S.trust = clamp(S.trust + d, 0, 100); S.judged = {met, d: S.trust - was, x: S.goal.x};
  if (S.trust <= 10 && S.tenure > 1 && !S.noFire) { S.fired = 1; news('team', `${tn(S.user)} let you go.`, [S.user]); }
}
function takeTeam(t) { S.user = t; S.fired = 0; S.trust = 50; S.tenure = 0; S.inbox = []; S.teams[t].lines = null; prCache = null; setGoal(); news('team', `You take over ${tn(t)}.`, [t]); }

/* ---------- summer ---------- */
function toDraft() {   // the season is over: lottery, then the draft
  S.phase = 'draft'; const y = S.year + 1, no = table(t => !S.madePO.includes(t)).reverse(), order = no.slice();
  const first = [];
  for (let k = 0; k < 2; k++) { let c = order.map((t, i) => [t, LOTTERY[no.indexOf(t)] || .5]).filter(x => !first.includes(x[0])); const w = wpick(c, x => x[1])[0]; first.push(w); }
  // a winner moves up ten places at most
  const res = no.slice(), moved = [];
  first.forEach((t, k) => { const from = no.indexOf(t), to = Math.max(k, from - 10); if (to < from || to === k) { const i = res.indexOf(t); const dest = Math.max(to, k); if (dest < i) { res.splice(i, 1); res.splice(dest, 0, t); if (i !== dest) moved.push([t, dest + 1]); } } });
  const out = S.madePO.filter(t => poWins(t) < 2).sort(byPts).reverse(), cf = S.madePO.filter(t => poWins(t) === 2).sort(byPts).reverse(), ru = S.madePO.find(t => poWins(t) === 3);
  const r1 = [...res, ...out, ...cf, ru, S.cup], later = [...no, ...out, ...cf, ru, S.cup];
  // protected firsts stay home when they land high, and next year's goes instead
  for (const k of S.picks.filter(k => k.y === y && k.r === 1 && k.pr)) {
    if (r1.indexOf(k.o) + 1 <= k.pr) { const nx = S.picks.filter(z => z.r === 1 && z.o === k.o && z.t === k.o && z.y > y).sort((a, b) => a.y - b.y)[0]; if (nx) { nx.t = k.t; news('league', `${k.o} keep their ${y} first-round pick, so ${k.t} get the ${nx.y} one instead.`, [k.o, k.t]); } k.t = k.o; }
    delete k.pr;
  }
  for (const k of S.picks) if (k.y === y) k.n = (k.r - 1) * 32 + (k.r === 1 ? r1 : later).indexOf(k.o) + 1;
  S.lot = {no, res, moved}; S.dr = {y, at: 0, done: []};
  if (moved.length) news('league', `Draft lottery: ${moved.map(([t, n]) => `${tn(t)} move up to No. ${n}`).join(', ')}.`, moved.map(m => m[0]));
  else news('league', `Draft lottery: ${tn(r1[0])} keep the first pick.`, [r1[0]]);
  if (!S.cls[y]) makeClass(y);
  S.inbox = [];
}
const PICK_POT = [[1, 92], [2, 89], [3, 88], [5, 86], [10, 82.5], [16, 80], [24, 78], [32, 76.5], [50, 74], [75, 71.5], [100, 70], [150, 67.5], [224, 65], [260, 63]];
function makeClass(y) {
  const real = y === 2027 ? D.draft : [], n = 250, l = [], up = y === 2027 ? 0 : gauss(1);
  for (let i = 0; i < n; i++) {
    const r = real[i], pos = r ? r[1] : wpick(['C', 'L', 'R', 'D', 'G'], x => ({C: 26, L: 15, R: 15, D: 34, G: i < 12 ? 2 : 10})[x]);
    const est = interp(i + 1, PICK_POT) + (i < 8 ? up : 0) + (r ? 0 : gauss(.8) - (i > 4 ? 2 : .6)), pot = clamp(est + gauss(i < 3 ? 2.6 : i < 32 ? 4 : 5), 55, 98);
    const late = !r && rnd() < .12, b = late ? `${y - 19}-0${ri(1, 9)}-${ri(10, 28)}` : `${y - 18}-0${ri(1, 9)}-${ri(10, 28)}`;
    const p = newPlayer({pos, b, pot: +pot.toFixed(1), ov: +clamp(pot - 18 + (late ? 2 : 0) + gauss(2), 44, 76).toFixed(1), sc: +(est - pot).toFixed(1), dc: y, st: null, n: r ? r[0] : undefined, jr: r ? r[2] : undefined});
    if (r) delete p.fic; l.push(p);
  }
  if (y !== 2027) l.sort((a, b) => (b.pot + b.sc) - (a.pot + a.sc));
  l.forEach((p, i) => p.rk = i + 1); S.cls[y] = l.map(p => p.id);
}
const board = () => S.cls[S.dr.y].map(P).filter(p => !p.t);
const onClock = () => S.dr && S.dr.at < 224 ? S.picks.find(k => k.y === S.dr.y && k.n === S.dr.at + 1) : null;
function draftPlayer(id) {
  const k = onClock(), p = P(id); p.dr = [S.dr.y, k.n]; delete p.dc; p.rx = S.dr.y + (age(p, S.dr.y) >= 19 ? 3 : 4); join(p, k.t, 'R');
  S.dr.done.push([k.n, k.t, id]); S.dr.at++;
  if (k.n <= 3 || k.t === S.user) news(k.t === S.user ? 'team' : 'league', `${tn(k.t)} take ${p.n} (${p.pos}) at No. ${k.n}.`, [k.t]);
  if (S.dr.at >= 224) endDraft();
}
function cpuPick() { const b = board().slice(0, 14), k = onClock(); draftPlayer(wpick(b, p => Math.exp(-(b.indexOf(p)) * (k.n <= 3 ? 1.6 : k.n <= 32 ? .7 : .4)) * (p.pos === 'G' ? .5 : 1)).id); }
function draftTo(stop) { while (S.phase === 'draft' && onClock()) { if (stop === 'mine' && onClock().t === S.user) return; cpuPick(); if (stop === 'one') return; } }
function endDraft() {
  for (const id of S.cls[S.dr.y]) { const p = P(id); if (!p.t) delete S.players[id]; }
  delete S.cls[S.dr.y]; dirty(); S.phase = 'resign'; S.picks = S.picks.filter(k => k.y > S.year + 1);
  addPicks(S.year + 4); cpuResign();
}
function addPicks(y) { if (S.picks.some(k => k.y === y)) return; for (const t of TEAMS()) for (let r = 1; r <= 7; r++) S.picks.push({id: S.nextId++, y, r, o: t, t}); }
const expiring = t => org(t).filter(p => p.ct && p.st !== 'R' && lastYear(p) === S.year);

function cpuResign() {
  const y = S.year + 1;
  for (const t of TEAMS()) if (t !== S.user) {
    for (const p of rights(t)) if (shouldSign(p) && contracts(t) < 47) signELC(p);
    // buy out the worst mistakes
    const w = org(t).filter(p => p.ct && lastYear(p) > S.year && hit(p, y) > 3e6 && playerValue(p, t) < -45 && lastYear(p) - S.year <= 4).sort((a, b) => playerValue(a, t) - playerValue(b, t))[0];
    if (w && rnd() < .35) buyout(w);
    const l = expiring(t).sort((a, b) => b.ov - a.ov);
    for (const p of l) {
      const rfa = expiry(p, S.year) === 'RFA', c = capInfo(t, y);
      if (rfa) {
        if (p.ov < 66.5 && !(age(p) <= 24 && seen(p) >= 73) || contracts(t) > 48) continue;   // not qualified: he becomes a free agent
        p.qo = 1; if (p.ov >= 79 && rnd() < .25) continue;   // still talking on July 1
        cpuSignRFA(p, t, y, c);
      } else if (p.ov >= 71 && rnd() < (p.ov >= 84 ? .72 : .42) + (c.used < floor(y) * .7 ? .25 : 0)) {
        const n = Math.min(R.ownYears, Math.max(1, idealYears(p, y) - ri(0, 1))), a = ask(p, n, y, {own: 1, t});
        if (a < c.space - reserve(t, y) && playerWorth(p, y) > a * .9) { makeDeal(p, a, n, y, {cl: a > 6e6 && rnd() < .6 ? pick(['NMC', 'NTC', 'M']) : a > 3.5e6 && rnd() < .4 ? 'M' : ''}); if (p.ov >= 82) news('league', `${p.n} re-signs with ${t}: ${n} year${n > 1 ? 's' : ''}, ${$m(a)} a year.`, [t]); }
      }
    }
  }
}
const playerWorth = (p, y) => price(p, y);
function cpuSignRFA(p, t, y, c) {
  const long = p.ov >= 77 || (age(p) <= 24 && seen(p) >= 80); let n = long ? pick([3, 6, 7, 7]) : pick([1, 2, 2, 3]), a = ask(p, n, y, {own: 1, t, rfa: 1});
  if (a > c.space - reserve(t, y) * .5 && n > 2) { n = 2; a = ask(p, 2, y, {own: 1, t, rfa: 1}); }
  makeDeal(p, a, n, y); if (p.st === 'R') p.st = 'A'; if (p.ov >= 80) news('league', `${p.n} re-signs with ${t}: ${n} year${n > 1 ? 's' : ''}, ${$m(a)} a year.`, [t]);
}
/* cap room to leave for filling out the roster */
function reserve(t, y) { const n = org(t).filter(p => hit(p, y) && p.ov >= 67).length; return Math.max(0, 21 - n) * minPay(y) * 1.15; }
const shouldSign = p => p.ov >= 64 || (age(p) >= 19 && seen(p) >= 74) || (p.rx && p.rx <= S.year + 1 && seen(p) >= 69);

/* buyouts: a third of the salary left under 26, two thirds after, over twice the years */
function buyoutPlan(p) {
  const y0 = planYear(), n = lastYear(p) - y0 + 1, f = ageJune(p, y0) < R.buyoutYoung ? 1 / 3 : 2 / 3, rows = p.ct.y.slice(y0 - p.ct.s), pay = sum(rows, r => r[1] - r[2]), cost = pay * f / (n * 2), y = {};
  for (let i = 0; i < n * 2; i++) { const r = rows[i]; y[y0 + i] = Math.round(r ? Math.max(0, r[0] - (r[1] - r[2]) + cost) : cost); }
  return {y, n, f, save: rows[0][0] - y[y0], total: pay * f};
}
function buyout(p) { const t = p.t, b = buyoutPlan(p); S.teams[t].dead.push({n: p.n, k: 'B', y: b.y}); leave(p); p.old = null; p.was = null; news(t === S.user ? 'team' : 'league', `${t} buy out ${p.n}.`, [t]); return b; }

function toFreeAgency() {   // July 1
  S.phase = 'fa'; S.fa = 1; const y = S.year + 1;
  for (const p of all()) if (p.t && p.ct && p.st !== 'R' && lastYear(p) === S.year) {
    if (expiry(p, S.year) === 'RFA' && p.qo) { p.old = lastYearRow(p); p.oq = qualify(p); p.ct = null; if (p.st === 'N') p.st = 'A'; }
    else { if (p.t === S.user) news('team', `${p.n} becomes a free agent.`, [p.t]); leave(p); }
  }
  for (const p of all()) if (p.st === 'R' && p.rx && p.rx <= y) { if (p.t === S.user) news('team', `Your rights to ${p.n} run out.`, [p.t]); p.t = null; p.st = null; p.ct = null; if (p.ov < 62) delete S.players[p.id]; }
  // the new league year: ages, contracts and the cap all move up one
  S.year = y; dirty(); prCache = null; strengthCache = {};
  for (const p of all()) { if (p.ct && lastYear(p) < y) leave(p); if (p.t && p.st === 'N') p.was = null; }
  for (const t of TEAMS()) { S.teams[t].dead = S.teams[t].dead.filter(d => Object.keys(d.y).some(k => +k >= y && d.y[k])); }
  dirty(); S.offers = {}; S.sheets = []; S.saidNo = {};
}
const freeAgents = () => all().filter(p => !p.t && !p.ret && !p.dc);
const openRFAs = () => all().filter(p => p.qo && p.t && !p.ct);
const faCut = () => S.phase !== 'fa' ? .82 : [1, 1, .97, .93, .88, .84][S.fa] || .8;
/* does he like the money? 1 or more is a yes */
function likes(p, aav, n, t, cl) {
  const y = signYear(p, t), own = p.t === t, rfa = own && !!(p.qo || (p.ct && expiry(p) === 'RFA'));
  return aav * (cl === 'NMC' ? 1.035 : cl === 'NTC' ? 1.025 : cl === 'M' ? 1.012 : 1) / ask(p, n, y, {own, rfa, t, cut: own ? 1 : faCut()});
}
const signYear = (p, t) => p.t === t && p.ct ? lastYear(p) + 1 : S.phase === 'resign' || S.phase === 'draft' ? S.year + 1 : S.year;
const maxYears = (p, t) => p.t === t ? R.ownYears : R.faYears;
function dealIssue(p, aav, n, t) {
  const y = signYear(p, t);
  if (aav < minPay(y)) return `The league minimum is ${$m(minPay(y))}.`;
  if (aav > cap(y) * R.maxPct) return `No player can make more than 20% of the cap, ${$m(cap(y) * R.maxPct)}.`;
  if (n < 1 || n > maxYears(p, t)) return `The longest deal allowed is ${maxYears(p, t)} years.`;
  if (contracts(t) >= R.contracts && !p.ct) return 'You already have 50 contracts.';
  if (y <= planYear() && aav > room(t)) return `That is ${$m(aav - room(t))} more than your cap room.`;
  return null;
}
/* talk to your own player about a new deal, or sign a free agent outside July */
function negotiate(p, aav, n, cl) {
  const t = S.user, bad = dealIssue(p, aav, n, t); if (bad) return {bad};
  const k = p.id + ':' + S.year + S.phase, tries = S.talks[k] || 0; if (tries >= 3) return {bad: `${p.n}'s agent has stopped taking your calls for now.`};
  const v = likes(p, aav, n, t, cl);
  if (v >= .985) {
    const own = p.t === t, y = signYear(p, t); makeDeal(p, aav, n, y, {cl, tw: aav < minPay(y) * 1.15}); if (!own) join(p, t, S.phase === 'season' ? 'N' : 'N'); else if (p.st !== 'N' && !p.ct.elc) p.st = p.ov >= 70 ? 'N' : p.st;
    dirty(); delete strengthCache[t]; news('team', `${p.n} signs for ${n} year${n > 1 ? 's' : ''} at ${$m(aav)} a year.`, [t]); return {ok: 1};
  }
  S.talks[k] = tries + 1; return {no: v > .95 ? 'He says that is close.' : v > .85 ? 'He wants more than that.' : 'He is insulted by that.', left: 2 - tries};
}
function arbitrate(p) { const y = planYear(), a = round(clamp(price(p, y, {now: 1}) * (.84 + hash(p.id, S.year, 'arb') * .2), qualify(p), cap(y) * .2), 25e3); return a; }
const canArb = p => (p.qo || p.ct) && p.ns >= 3 && age(p) >= 22;
/* one day of July: rival offers come in and players choose */
function faDay() {
  const y = S.year, d = S.fa, U = S.user, l = freeAgents().sort((a, b) => b.ov - a.ov);
  const res = [];
  const wants = {}; for (const t of TEAMS()) if (t !== U) wants[t] = need(t);
  for (const p of l) {
    const my = S.offers[p.id], bids = [];
    const hungry = clamp((p.ov - 66) / 14, .1, 1) * [0, .85, .6, .5, .5, .6][d];
    if (p.ov >= 66 || d >= 4) for (const t of TEAMS()) {
      if (t === U || contracts(t) >= 48) continue; const c = capInfo(t), sp = c.space - reserve(t, y); if (sp < minPay(y)) continue;
      const w = wants[t][grp(p)] * (.7 + clamp(sp / 12e6, 0, 3.2)) * (c.used < floor(y) ? 1.8 : 1); if (rnd() > hungry * w) continue;
      const n = clamp(idealYears(p, y) - ri(0, 2), 1, R.faYears), a = round(ask(p, n, y, {t, cut: faCut()}) * (.93 + rnd() * .17 + (c.used < floor(y) ? .06 : 0)), 25e3);
      if (a > sp || a > playerWorth(p, y) * 1.25) continue; bids.push({t, a: Math.max(a, minPay(y)), n});
    }
    const score = b => likesAs(p, b.a, b.n, b.t, b.cl) + (hash(p.id, b.t, y) - .5) * .03;
    if (my) { const bad = dealIssue(p, my.a, my.n, U); if (!bad) bids.push({t: U, a: my.a, n: my.n, cl: my.cl, me: 1}); else { news('team', `Your offer to ${p.n} was pulled: ${bad}`, [U]); delete S.offers[p.id]; } }
    if (!bids.length) continue;
    bids.sort((a, b) => score(b) - score(a)); const b = bids[0], s = score(b);
    if (s < .965) { p.offers = bids.length; continue; }
    const mb = bids.find(x => x.me);
    if (mb && !b.me && score(mb) > s - .02 && !S.saidNo[p.id] && d < 5) { S.saidNo[p.id] = 1; p.offers = bids.length; news('team', `${p.n} is torn between you and ${b.t}, who offer ${$m(b.a)} for ${b.n} year${b.n > 1 ? 's' : ''}. He'll decide tomorrow.`, [U]); continue; }
    makeDeal(p, b.a, b.n, y, {cl: b.me ? b.cl : b.a > 6e6 && rnd() < .5 ? 'M' : '', tw: b.a < minPay(y) * 1.15 ? 1 : 0}); join(p, b.t, p.ov >= 67 ? 'N' : 'A'); if (!b.me) wants[b.t] = need(b.t);
    res.push([p.id, b.t, b.a, b.n]);
    if (b.me || my || p.ov >= 78) news(b.me || my ? 'team' : 'league', `${p.n} signs with ${b.me ? 'you' : tn(b.t)}: ${b.n} year${b.n > 1 ? 's' : ''}, ${$m(b.a)} a year.${my && !b.me ? ' You missed out.' : ''}`, [b.t]);
    delete S.offers[p.id];
  }
  // restricted free agents: rivals can sign one to an offer sheet
  for (const p of openRFAs()) {
    if (p.t !== U && d >= 2) { cpuSignRFA(p, p.t, y, capInfo(p.t)); continue; }
    if (p.t === U && d >= 2 && p.ov >= 77 && !p.sheet && rnd() < .22) {
      const n = pick([2, 3, 5]), a = round(ask(p, n, y, {rfa: 0}) * 1.06, 25e3), c = sheetPicks(a), t = TEAMS().filter(t => t !== U && capInfo(t).space - reserve(t, y) > a && ownFor(t, c)).sort(() => rnd() - .5)[0];
      if (t) { p.sheet = 1; S.sheets.push({p: p.id, t, a, n, c}); news('team', `${tn(t)} sign ${p.n} to an offer sheet: ${n} years, ${$m(a)} a year. Match it or take the picks.`, [U, t]); }
    }
  }
  S.lastFA = res; S.fa++;
  if (S.fa > 5) endFA();
}
function likesAs(p, a, n, t, cl) { return a * (cl === 'NMC' ? 1.035 : cl === 'NTC' ? 1.025 : cl === 'M' ? 1.012 : 1) / ask(p, n, S.year, {t, cut: faCut()}); }
function need(t) {
  const l = org(t).filter(p => p.ct && hit(p)), o = {}, W = {F: [12, 74], D: [6, 74], G: [2, 77]};
  for (const g in W) { const k = l.filter(p => grp(p) === g && p.ov >= 67).sort((a, b) => b.ov - a.ov).slice(0, W[g][0]), miss = W[g][0] - k.length; o[g] = clamp(.06 + miss * .11 + Math.max(0, W[g][1] - sum(k, p => p.ov) / Math.max(1, k.length)) * .02, .02, .8) * (g === 'G' && !miss ? .35 : 1); }
  return o;
}
function sheetPicks(a) { const k = cap(S.year) / cap(2026); return OFFER_TIERS.find(x => a <= x[0] * k)[1]; }
/* the picks have to be the team's own, from the next drafts */
function ownFor(t, c) {
  const out = [], y = S.year + 1; let f = 0; const multi = c.filter(r => r === 1).length;
  for (const r of c) { const yy = r === 1 && multi > 1 ? y + f++ : y; const k = S.picks.find(k => k.o === t && k.t === t && k.r === r && k.y === yy && !k.pr) || null; if (!k) { if (yy > y + 2) continue; return null; } out.push(k.id); }
  return out;
}
/* the user signs someone else's restricted free agent */
function offerSheet(p, a, n) {
  const U = S.user, bad = dealIssue(p, a, n, U); if (bad) return {bad}; if (n > R.faYears) return {bad: 'Six years at most.'};
  const c = sheetPicks(a), mine = ownFor(U, c); if (!mine) return {bad: `You need your own ${c.map(r => ['', 'first', 'second', 'third'][r]).join(', ')}-round pick${c.length > 1 ? 's' : ''} to sign this one.`};
  if (a < ask(p, n, S.year, {rfa: 0, t: U}) * .97) return {no: 'He would rather wait for his own team than sign that.'};
  const own = p.t, ci = capInfo(own);
  if (a <= playerWorth(p, S.year) * 1.22 && ci.space + cap(S.year) * .1 > a) { makeDeal(p, a, n, S.year); p.st = 'N'; dirty(); news('team', `${tn(own)} match your offer sheet and keep ${p.n}.`, [own, U]); return {matched: 1}; }
  for (const id of mine) S.picks.find(k => k.id === id).t = own;
  makeDeal(p, a, n, S.year); join(p, U, 'N'); dirty(); news('team', `${tn(own)} don't match. ${p.n} is yours for ${mine.length ? mine.length + ' pick' + (mine.length > 1 ? 's' : '') : 'no picks'}.`, [own, U]); return {ok: 1};
}
function answerSheet(i, match) {
  const o = S.sheets[i], p = P(o.p); S.sheets.splice(i, 1);
  if (match) { makeDeal(p, o.a, o.n, S.year); p.st = 'N'; dirty(); news('team', `You match the offer sheet and keep ${p.n}.`, [S.user]); }
  else { const ids = ownFor(o.t, o.c) || []; for (const id of ids) S.picks.find(k => k.id === id).t = S.user; makeDeal(p, o.a, o.n, S.year); join(p, o.t, 'N'); news('team', `${p.n} leaves for ${tn(o.t)}. You get ${ids.map(id => 'a ' + pickName(S.picks.find(k => k.id === id))).join(', ') || 'nothing'}.`, [S.user, o.t]); }
}
function endFA() {
  while (S.sheets.length) answerSheet(0, true);
  S.phase = 'camp'; const y = S.year;
  for (const p of freeAgents()) if (p.ov < 64 && !(p.cr && p.cr[0] > 500)) delete S.players[p.id];
  for (const p of openRFAs()) { if (p.t === S.user) { makeDeal(p, p.oq || qualifyOld(p), 1, y, {}); news('team', `${p.n} accepts his one-year qualifying offer.`, [p.t]); } else cpuSignRFA(p, p.t, y, capInfo(p.t)); }
  for (const t of TEAMS()) if (t !== S.user) fill(t);
  reachFloor(); setMarket();
}
const qualifyOld = p => Math.max(minPay(S.year), p.old ? p.old[1] : 0);
/* computer teams under the salary floor take on contracts from teams that are short of cap room */
function reachFloor() {
  const y = S.year, cpu = TEAMS().filter(t => t !== S.user);
  for (const t of cpu) for (let i = 0; i < 6; i++) {
    const gap = floor(y) * 1.06 - capInfo(t).used;   // some margin, because sending players down lowers the payroll
    if (gap <= 0 || contracts(t) >= 49) break;
    const room = capInfo(t).space - minPay(y);
    const l = cpu.filter(o => o !== t && capInfo(o).used > floor(y) * 1.1).flatMap(o => nhl(o)).filter(p => p.ct && hit(p) >= Math.min(2.5e6, gap) && hit(p) <= Math.min(room, 8.5e6) && !p.ct.elc && !blocks(p, t) && p.ov < 82);
    if (!l.length) break;
    // the fewer dollars wasted on both sides the better, and one big contract beats three small ones
    const p = l.map(p => [p, Math.abs(playerValue(p, t)) - Math.min(hit(p), gap) / 4e5]).sort((a, b) => a[1] - b[1])[0][0];
    const v = playerValue(p, t), rd = v > 25 ? 2 : v > 8 ? 4 : v < -25 ? 3 : 6, giver = v > 0 ? t : p.t;
    const k = S.picks.find(k => k.t === giver && k.r === rd && k.y > y && !k.pr), a = {t: p.t, players: [p.id], picks: k && giver === p.t ? [k.id] : [], ret: {}}, b = {t, players: [], picks: k && giver === t ? [k.id] : [], ret: {}};
    if (!a.picks.length && !b.picks.length) break;
    doTrade(a, b, 1); fill(a.t);
  }
}
/* depth signings so every computer team has enough bodies */
function fill(t) {
  const y = cy(), W = {F: 17, D: 9, G: 3};
  for (const g in W) {
    let guard = 0;
    while (org(t).filter(p => p.ct && hit(p) && grp(p) === g && p.ov >= 62).length < W[g] && guard++ < 14 && contracts(t) < 50) {
      const sp = capInfo(t).space - reserve(t, y), p = freeAgents().filter(p => grp(p) === g && p.ov >= 62 && ask(p, 1, y, {cut: .8}) <= Math.max(sp, minPay(y) * 1.1)).sort((a, b) => b.ov - a.ov)[0];
      if (p) { const a = ask(p, 1, y, {cut: .8}); makeDeal(p, a, 1, y, {tw: a < minPay(y) * 1.15 ? 1 : 0}); join(p, t, 'N'); } else { signFiller(t, g); }
    }
  }
}
/* everyone gets a year older, for better or worse */
function develop() {
  S.moves = [];
  for (const p of all()) {
    if (p.dc) continue; const a = age(p), g = p.pos === 'G', was = p.ov;
    p.ov += trend(a, p.ov, p.pot, g) + gauss(a <= 24 ? 1.7 : a >= 33 ? 1.5 : 1.25);
    if (p.t && (a <= 23 || a >= 30)) p.ov += HC.eff(p.t, a <= 23 ? 'young' : 'vet');
    if (a <= 23) p.pot += gauss(1.5); if (a >= 25 && p.pot > p.ov) p.pot -= (p.pot - p.ov) * .4;
    if (a >= 28 || p.pot < p.ov) p.pot = p.ov;
    p.ov = +clamp(p.ov, 40, 99).toFixed(1); p.pot = +clamp(p.pot, p.ov, 99).toFixed(1);
    if (p.t === S.user) S.moves.push([p.id, +(p.ov - was).toFixed(1)]);
  }
}
function toSeason() {
  if (S.phase !== 'camp') return;
  const y = S.year;
  if (S.fired) return;
  for (const t of TEAMS()) if (t !== S.user) setRoster(t); else setRoster(t, true);
  // squeezed out or finished
  for (const p of freeAgents()) if (age(p) >= 33 || p.ov < 63 || age(p) >= 30 && p.ov < 67) { if (p.cr && p.cr[0] > 500) news('league', `${p.n} retires after ${p.cr[0]} games.`); delete S.players[p.id]; }
  S.phase = 'season'; S.day = 0; S.gi = 0; S.rec = {}; S.last = {}; S.boxes = []; S.box = null; S.wk = []; S.live = null; S.po = null; S.madePO = null; S.cup = null; S.inbox = []; S.talks = {};
  const flip = (y - 2026) % 2; S.sched = D.sched.map(g => flip ? [g[0], g[2], g[1]] : [g[0], g[1], g[2]]);
  dirty(); strengthCache = {}; prCache = null; setGoal(); news('league', `The ${seasonName(y)} season begins.`);
}
/* close the books on a season: stats to history, retirements, growth */
function closeSeason() {
  for (const p of all()) {
    if (p.s && p.s[0]) { (p.h = p.h || []).push([S.year, p.t, ...p.s]); if (p.h.length > 12) p.h.shift(); p.cr = p.cr || (p.pos === 'G' ? [0, 0] : [0, 0, 0]); if (p.pos === 'G') { p.cr[0] += p.s[0]; p.cr[1] += p.s[1]; } else { p.cr[0] += p.s[0]; p.cr[1] += p.s[1]; p.cr[2] += p.s[2]; } }
    const gp = p.s ? p.s[0] : 0; if (gp >= 10) p.ns++;
    else if (p.ct && p.ct.elc >= S.year && age(p) <= 19 && p.ct.elc < S.year + 3 && p.ct.s <= S.year && lastYear(p) === p.ct.elc) { p.ct.y.push(p.ct.y[p.ct.y.length - 1].slice()); p.ct.elc++; if (p.t === S.user) news('team', `${p.n}'s entry-level deal slides a year.`, [p.t]); }
    delete p.s; delete p.q; delete p.inj; delete p.rd;
  }
  for (const p of all()) {
    if (p.dc) continue; const a = age(p) + 1; if (a < 35) continue;
    const q = (a - 34) * .07 + Math.max(0, 74 - p.ov) * .05; if (p.ct && lastYear(p) > S.year && a < 40) continue;
    if (rnd() < q) { if (p.ov > 70 || (p.cr && p.cr[0] > 800)) news(p.t === S.user ? 'team' : 'league', `${p.n} retires at ${a}${p.cr ? ` after ${p.cr[0]} games` : ''}.`, p.t ? [p.t] : []); delete S.players[p.id]; }
  }
  dirty(); strengthCache = {};
}
/* the one button that moves the calendar */
function advance() {
  if (S.phase === 'playoffs' && S.cup) { closeSeason(); toDraft(); }
  else if (S.phase === 'draft') draftTo('all');
  else if (S.phase === 'resign') { develop(); toFreeAgency(); }
  else if (S.phase === 'fa') faDay();
  else if (S.phase === 'camp') toSeason();
  prCache = null;
}

/* ---------- waivers ---------- */
function sendDown(p) {
  if (needsWaivers(p)) {
    const w = playerWorth(p, cy()), h = hit(p), q = p.ov >= 68 ? clamp((p.ov - 67) * .07 + (w - h) / 4e6, 0, .9) : .02;
    const c = table().reverse().filter(t => t !== p.t && capInfo(t).space > h && contracts(t) < 50);
    if (c.length && rnd() < q) { const from = p.t, t = c[Math.min(c.length - 1, ri(0, 5))]; join(p, t, 'N'); delete strengthCache[from]; if (t !== S.user) setRoster(t); news('team', `${tn(t)} claim ${p.n} off waivers.`, [from, t]); return t; }
  }
  p.st = 'A'; dirty(); delete strengthCache[p.t]; return null;
}
function callUp(p) { p.st = 'N'; dirty(); delete strengthCache[p.t]; }
function release(p) { const t = p.t; if (p.st === 'R') { p.t = null; p.st = null; if (p.ov < 62) delete S.players[p.id]; dirty(); return; } S.teams[t].dead.push({n: p.n, k: 'C', y: Object.fromEntries(p.ct.y.map((r, i) => [p.ct.s + i, r[0]]).filter(e => e[0] >= cy()))}); leave(p); }

/* ---------- starting a league ---------- */
function start(data, team, o) {
  D = data; TI = null; o = o || {}; byTeam = null; strengthCache = {}; prCache = null;
  S = {v: 1, seed: o.seed == null ? (Math.random() * 2 ** 31) | 0 : o.seed, year: 2026, phase: 'season', day: 0, gi: 0, user: team, players: {}, teams: {}, picks: [], sched: [], rec: {}, last: {}, news: [], hist: [], trades: [], inbox: [],
    cls: {}, names: {}, nextId: 1, trust: 55, tenure: 0, talks: {}, boxes: [], aw: {}, offers: {}, sheets: [], saidNo: {}, noFire: o.noFire ? 1 : 0, live: o.fresh ? 0 : 1, asOf: data.asOf};
  for (const t of TEAMS()) S.teams[t] = {dead: (data.dead[t] || []).map(d => ({n: d.n, k: d.k, y: {...d.y}})), lines: null};
  let day = 0; if (!o.fresh) { while (S.gi < data.sched.length && data.sched[S.gi].length > 3) S.gi++; day = data.sched[S.gi][0]; }
  S.day = day;
  S.sched = data.sched.map((g, i) => i < S.gi ? g.slice() : g.slice(0, 3));
  for (let i = 0; i < S.gi; i++) { const g = S.sched[i]; book(T(g[1]), T(g[2]), g[3], g[4], g[5]); S.last[T(g[1])] = S.last[T(g[2])] = g[0]; }
  const t0 = Date.UTC(...data.day0.split('-').map((x, i) => i === 1 ? x - 1 : +x));
  for (const x of data.players) {
    const p = {id: x.id, n: x.n, t: x.t, pos: x.pos, b: x.b, ov: x.ov, pot: x.pot, gs: x.gs, ns: Math.max(0, x.ns - (x.st && x.st[0] ? 1 : 0)), sh: x.sh, no: x.no, c: x.c, ht: x.ht, wt: x.wt};
    if (x.dr) { p.dr = x.dr; p.rx = x.dr[0] + 4; } if (x.est) p.est = 1; if (x.cr && x.pos !== 'G') p.cr = x.cr.slice();
    p.sc = +(x.pot > x.ov + 1 ? (hash(x.id, 'sc') - .5) * 5 : 0).toFixed(1);
    if (x.ct && x.ct.y.length) { p.ct = {s: x.ct.s, y: x.ct.y.map(r => r.slice())}; if (x.ct.elc) p.ct.elc = x.ct.elc; if (x.ct.tw) p.ct.tw = 1; }
    p.st = !p.ct || p.ct.s > 2026 ? 'R' : x.nhl ? 'N' : 'A'; if (p.st === 'R' && !p.rx) p.rx = 2028;
    if (p.ct && p.ct.s > 2026) p.st = 'R';
    if (!o.fresh && x.st) p.s = x.pos === 'G' ? [x.st[0], x.st[1], x.st[2], x.st[3], 0, 0] : x.st.slice();
    if (!o.fresh && x.inj) { const d = Math.max(day + 2, Math.round((Date.parse(x.inj[0]) - t0) / 864e5)); p.inj = {d, n: x.inj[1]}; if (d - day >= 20) p.inj.l = d > 194 ? 2 : 1; }
    S.players[p.id] = p; S.names[p.n] = 1;
  }
  S.nextId = 1e8;
  for (let y = 2027; y <= 2029; y++) addPicks(y);
  for (const y in data.picks) for (const m of data.picks[y].split(',')) { const z = m.match(/^(\d)(\w+)>(\w+?)(?:\*(\d+))?$/), k = S.picks.find(k => k.y === +y && k.r === +z[1] && k.o === z[2]); k.t = z[3]; if (z[4]) k.pr = +z[4]; }
  makeClass(2027);
  for (const t of TEAMS()) { if (t === team) fitStart(t); else setRoster(t); }
  dirty(); strengthCache = {}; setGoal();
  news('league', o.fresh ? 'Opening night. Every team starts 0-0.' : `You take over ${tn(team)} at ${rec(team).slice(0, 3).join('-')}.`, [team]);
  return S;
}
/* the real roster as it stands: extra bodies go to the AHL, and real overages are forgiven for the first season */
function fitStart(t) { setRoster(t); const c = capInfo(t); if (c.space < 0) S.teams[t].grace = -c.space; }
function load(data, save) { D = data; S = save; TI = null; dirty(); strengthCache = {}; prCache = null; return S; }

return {start, load, HC, get S() { return S; }, get D() { return D; }, R, cap, floor, minPay, seasonName, P, all, org, nhl, ahl, rights, active, contracts, age, show, hit, row, yearsLeft, lastYear, expiry, isELC, capInfo, room, planYear, price, ask, seen,
  playerValue, pickValue, pickName, picksOf, pickSlot, clauseOf, blocks, tradeCheck, tradeView, doTrade, balance, lines, autoLines, strength, slotOv, needsWaivers, rosterIssues, setRoster, signELC, elcPay, elcYears, news, rec, pts, gpOf, table, winProb,
  simDay, blocked, nextGame, dayDate, T, TEAMS, tn, powerRank, standing01, poDay, ROUNDS, DIVS, conf, div, alive, poWins, scorers, pointsOf, svp, goalMet, takeTeam, board, onClock, draftPlayer, draftTo, expiring, buyoutPlan, buyout,
  freeAgents, openRFAs, faCut, likes, signYear, maxYears, dealIssue, negotiate, arbitrate, canArb, makeDeal, qualify, offerSheet, answerSheet, sheetPicks, ownFor, advance, sendDown, callUp, release, grp, offseason, draftYear, $m, newGame, stepGame, askNow, openGame, closeGame, myGameToday, onIce, lineOv, situation, look, plen, CALLS, LOOKS, PENS, odds, dirty, hash, stage, hitFor, join, leave,
  touch() { dirty(); strengthCache = {}; prCache = null; }};
});
