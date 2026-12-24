/* The front page: every team's real contracts on the ice, the list of all players, and the way into My GM.
   Reads data.js only, so nothing here can change a saved game. Addresses:
   #EDM  #EDM/2027  #EDM/ahl  #EDM/list  #players  #gm  and /player/ID after a team or #players. */
(function () {
'use strict';
const D = window.NHL_DATA, G = window.NHLGM, $ = s => document.querySelector(s), Y0 = 2026, YEARS = [0, 1, 2, 3, 4, 5].map(i => Y0 + i), TEAMS = Object.keys(D.teams).sort((a, b) => full(a).localeCompare(full(b)));
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
function full(t) { return D.teams[t][0] + ' ' + D.teams[t][1]; }
const POS = {C: 'C', L: 'LW', R: 'RW', D: 'D', G: 'G'}, CL = {NMC: 'No move', NTC: 'No trade', M: 'Partial no trade'};
const sn = G.seasonName, m = v => v >= 999500 ? '$' + (v / 1e6).toFixed(v % 1e5 ? 2 : 1) + 'M' : '$' + Math.round(v / 1e3) + 'K', m1 = v => (v < 0 ? '−' : '') + '$' + (Math.abs(v) / 1e6).toFixed(1) + 'M';
const by = {}; for (const p of D.players) by[p.id] = p;
const row = (p, y) => p.ct && p.ct.y[y - p.ct.s] || null, hit = (p, y) => { const r = row(p, y); return r ? r[0] : 0; }, end = p => p.ct.s + p.ct.y.length - 1;
const roster = t => D.players.filter(p => p.t === t && p.nhl && p.ct), farm = t => D.players.filter(p => p.t === t && !p.nhl && p.ct);
const age = p => { const b = new Date(p.b), n = new Date(D.asOf); return n.getUTCFullYear() - b.getUTCFullYear() - (n.getUTCMonth() * 40 + n.getUTCDate() < b.getUTCMonth() * 40 + b.getUTCDate() ? 1 : 0); };
const rating = p => { const s = D.scale; let i = 1; while (i < s.length - 1 && p.ov > s[i][0]) i++; const [a, b] = [s[i - 1], s[i]]; return Math.round(a[1] + (b[1] - a[1]) * (p.ov - a[0]) / (b[0] - a[0])); };
const last = n => n.replace(/^\S+ /, ''), aav = p => p.ct.y.reduce((a, r) => a + r[0], 0) / p.ct.y.length;
/* restricted or not when the deal ends: what the source says, or the rule (27 by June 30, or seven NHL seasons) */
const status = p => { const e = end(p), [a, mo] = p.b.split('-').map(Number); return p.ct.x === 'UFA' || !p.ct.x && (e + 1 - a - (mo > 6 ? 1 : 0) >= G.R.rfaAge || p.ns + e - Y0 >= G.R.rfaSeasons) ? 'unrestricted' : 'restricted'; };
const day = s => new Date(s).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
/* what counts: the NHL roster, pay in the AHL past the first $1.2M or so, and dead money. In later seasons, small AHL deals are left out. */
function cap(t, y) {
  const o = {F: 0, D: 0, G: 0, bury: 0, dead: 0, cap: G.cap(y)};
  for (const p of roster(t)) o[p.pos === 'D' || p.pos === 'G' ? p.pos : 'F'] += hit(p, y);
  for (const p of farm(t)) o.bury += y === Y0 ? Math.max(0, hit(p, y) - G.minPay(y) - G.R.bury) : hit(p, y) >= 1.5e6 ? hit(p, y) : 0;
  for (const d of D.dead[t] || []) o.dead += d.y[y] || 0;
  o.used = o.F + o.D + o.G + o.bury + o.dead; o.space = o.cap - o.used; return o;
}

/* ---------- where we are ---------- */
let V = {page: 'team', t: 'EDM', y: Y0, grp: 'nhl', view: 'ice', hl: '', pid: 0}, Q = {q: '', pos: '', team: '', sort: 'hit', y: Y0, n: 60}, drawn = false;
try { const t = localStorage.getItem('nhl-team'); if (D.teams[t]) V.t = t; } catch (e) { /* private window */ }
const addr = () => (V.page === 'players' ? '#players' : V.page === 'gm' ? '#gm' : '#' + [V.t, V.y !== Y0 && V.y, V.grp === 'ahl' && 'ahl', V.view === 'list' && 'list'].filter(Boolean).join('/')) + (V.pid ? '/player/' + V.pid : '');
function read() {
  let a = location.hash.slice(1), i = a.indexOf('/player/'); V.pid = 0;
  if (i >= 0) { const id = +a.slice(i + 8); if (by[id] && by[id].ct) V.pid = id; a = a.slice(0, i); }
  const g = a.split('/');
  if (g[0] === 'gm') V.page = 'gm'; else if (g[0] === 'players') V.page = 'players';
  else { V.page = 'team'; if (D.teams[g[0].toUpperCase()]) { V.t = g[0].toUpperCase(); V.y = YEARS.includes(+g[1]) ? +g[1] : Y0; V.grp = g.includes('ahl') ? 'ahl' : 'nhl'; V.view = g.includes('list') ? 'list' : 'ice'; } }
}
function go(replace) { const a = addr(); if (location.hash !== a) history[replace ? 'replaceState' : 'pushState'](null, '', a); show(); }

/* ---------- colors ---------- */
const lum = c => { const n = parseInt(c.slice(1), 16), f = x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); };
const mix = (c, k) => { const n = parseInt(c.slice(1), 16), f = x => Math.round(x + (255 - x) * k).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f(n >> 8 & 255) + f(n & 255); }, ink = c => lum(c) > .19 ? '#06080c' : '#fff';
const lift = (c, l) => { let k = 0; while (k < 1 && lum(mix(c, k)) < l) k += .05; return k ? mix(c, k) : c; };
function theme(t) { const [, , , , c1, c2] = D.teams[t], s = document.documentElement.style, a = lift(lum(c1) > .1 ? c1 : lum(c2) > .1 && lum(c2) < .9 ? c2 : c1, .17); for (const [k, v] of [['accent', a], ['ink', ink(a)], ['c1', c1], ['c2', c2], ['i1', ink(c1)]]) s.setProperty('--' + k, v); $('#cover').style.setProperty('--at', lift(a, .42)); }
const logo = (t, s) => `<span class="logo" style="--s:${s}px;background:${D.teams[t][4]};color:${ink(D.teams[t][4])}" aria-hidden="true">${t}<img src="https://assets.nhle.com/logos/nhl/svg/${t}_dark.svg" alt="" loading="lazy" onload="this.parentNode.style.background='none';this.parentNode.style.color='transparent'" onerror="this.remove()"></span>`;

/* ---------- highlights ---------- */
const HL = {
  exp: ['Expiring', '#ff8f8f', (p, y) => end(p) === y], top: ['Top 10 hits', '#ffd166', null], elc: ['Entry-level deals', '#6fd3ff', (p, y) => p.ct.elc >= y],
  cl: ['No-move or no-trade', '#c9a7ff', (p, y) => !!row(p, y)[3]], inj: ['Injured', '#ffb26b', (p, y) => !!p.inj && y === Y0], est: ['Our estimate', '#9aa8ba', p => !!p.est]};
function test(k, list, y, n) { if (!k) return null; if (k === 'top') { const s = new Set(list.slice().sort((a, b) => hit(b, y) - hit(a, y)).slice(0, n)); return p => s.has(p); } return p => !!row(p, y) && HL[k][2](p, y); }
const chips = (cur, top) => Object.entries(HL).map(([k, x]) => `<button data-c="hl" data-v="${k}" aria-pressed="${cur === k}" style="--d:${x[1]}"><i></i>${k === 'top' ? top : x[0]}</button>`).join('');

/* ---------- one team ---------- */
/* Spots on the ice. Centers down the middle by ice time, extra centers move to the thinner wing, defensemen on the side they shoot from. */
function spots(l) {
  const o = {LW: [], C: [], RW: [], LD: [], G: [], RD: []}, t = p => p.pos === 'G' ? (p.st ? p.st[0] : 0) : p.toi || 0, s = l.slice().sort((a, b) => t(b) - t(a) || hit(b, Y0) - hit(a, Y0));
  for (const p of s) if (p.pos !== 'C') o[p.pos === 'G' ? 'G' : p.pos === 'D' ? (p.sh === 'R' ? 'RD' : 'LD') : p.pos === 'L' ? 'LW' : 'RW'].push(p);
  const C = s.filter(p => p.pos === 'C'); o.C = C.slice(0, 5); for (const p of C.slice(5)) o[o.LW.length <= o.RW.length ? 'LW' : 'RW'].push(p);
  const even = (a, b, gap) => { while (o[a].length > o[b].length + gap) o[b].push(o[a].pop()); while (o[b].length > o[a].length + gap) o[a].push(o[b].pop()); };
  even('LW', 'RW', 1); even('LD', 'RD', 1); for (const k in o) o[k].sort((a, b) => t(b) - t(a)); return o;
}
const NAMES = {LW: 'Left wing', C: 'Center', RW: 'Right wing', LD: 'Left defense', RD: 'Right defense', G: 'Goalie'};
const sweater = k => `<svg viewBox="0 0 76 66" aria-hidden="true"><path class="sh" d="M26 4 L12 9 L2 44 L15 48 L20 32 L20 62 L56 62 L56 32 L61 48 L74 44 L64 9 L50 4 C46 11 30 11 26 4 Z"/><path class="tr2" d="M4.4 36 L2.6 42.2 L15 46 L17 39.8 Z M71.6 36 L73.4 42.2 L61 46 L59 39.8 Z M21 53 H55 V58 H21 Z"/><text x="38" y="42">${k}</text></svg>`;
const LINES = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect y="50.5" width="100" height="1.3" fill="#2b62b8" opacity=".75"/><rect y="93" width="100" height=".45" fill="#c8203a" opacity=".8"/><g fill="none" stroke="#c8203a" stroke-width="2" opacity=".35"><ellipse cx="20" cy="22" rx="15" ry="13" vector-effect="non-scaling-stroke"/><ellipse cx="80" cy="22" rx="15" ry="13" vector-effect="non-scaling-stroke"/><ellipse cx="20" cy="76" rx="15" ry="13" vector-effect="non-scaling-stroke"/><ellipse cx="80" cy="76" rx="15" ry="13" vector-effect="non-scaling-stroke"/></g><path d="M38 93 A12 14 0 0 1 62 93 Z" fill="#a9d3f2" stroke="#c8203a" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
function ice(l, hl) {
  const o = spots(l), y = V.y;
  const chip = (p, i) => `<button class="${i ? '' : 'f'}${hl ? hl(p) ? ' hit' : ' dim' : ''}" data-c="p" data-id="${p.id}" aria-label="${h(p.n)}, ${m(hit(p, y))}${p.inj && y === Y0 ? ', injured' : ''}"><b>${h(last(p.n))}</b><em>${p.inj && y === Y0 ? '<u>OUT</u>' : ''}${m(hit(p, y))}</em></button>`;
  return `<div class="ice">${LINES}${['LW', 'C', 'RW', 'LD', 'G', 'RD'].map(k => { const s = o[k].filter(p => row(p, y)); return `<div class="sp3${k === 'G' ? ' goal' : ''}" role="group" aria-label="${NAMES[k]}">${sweater(k)}${s.map(chip).join('') || '<span class="none">Open</span>'}</div>`; }).join('')}<span class="mark" aria-hidden="true">${V.t}</span></div>`;
}
const pbtn = p => `<button class="lnk" data-c="p" data-id="${p.id}">${h(p.n)}</button>`;
function list(l, hl) {
  const y = V.y, g = [['Forwards', p => p.pos !== 'D' && p.pos !== 'G'], ['Defense', p => p.pos === 'D'], ['Goalies', p => p.pos === 'G']];
  return `<div class="tb scr"><table><thead><tr><th>Player</th>${YEARS.map(z => `<th class="${z === y ? 'sel' : ''}"><button data-c="y" data-v="${z}" aria-pressed="${z === y}">${sn(z).slice(2)}</button></th>`).join('')}</tr></thead><tbody>${g.map(([n, f]) => { const s = l.filter(f).sort((a, b) => hit(b, y) - hit(a, y) || hit(b, Y0) - hit(a, Y0)); return s.length ? `<tr class="gh"><td colspan="7">${n}<small>${s.filter(p => row(p, y)).length} under contract, ${m1(s.reduce((a, p) => a + hit(p, y), 0))}</small></td></tr>${s.map(p => `<tr class="${hl ? hl(p) ? 'hit' : 'dim' : ''}"><td>${pbtn(p)}<small>${POS[p.pos]}, through ${sn(end(p))}${p.inj ? ', injured' : ''}</small></td>${YEARS.map(z => `<td class="${z === y ? 'sel' : ''}">${row(p, z) ? m(hit(p, z)) : '–'}</td>`).join('')}</tr>`).join('')}` : ''; }).join('')}</tbody></table></div>`;
}
const li = (p, y, small) => `<li><span class="g">${pbtn(p)}<small>${POS[p.pos]}, ${small}</small></span><span class="num">${m(hit(p, y))}<small>${(hit(p, y) / G.cap(y) * 100).toFixed(1)}% of cap</small></span></li>`;
function team() {
  const t = V.t, y = V.y, l = (V.grp === 'ahl' ? farm : roster)(t), c = cap(t, y), hl = test(V.hl, l, y, 10), nhl = roster(t).filter(p => row(p, y)), T = D.teams[t];
  const big = nhl.slice().sort((a, b) => hit(b, y) - hit(a, y)).slice(0, 10), ending = nhl.filter(p => end(p) === y).sort((a, b) => hit(b, y) - hit(a, y)), dead = (D.dead[t] || []).filter(d => d.y[y]);
  const all = TEAMS.map(x => [x, cap(x, y).space]).sort((a, b) => b[1] - a[1]), mx = Math.max(...all.map(x => x[1]), 1), rk = all.findIndex(x => x[0] === t) + 1;
  const parts = [['Forwards', c.F, '#4da3ff'], ['Defense', c.D, '#7ee2a8'], ['Goalies', c.G, '#ffd166'], ['AHL pay that counts', c.bury, '#c9a7ff'], ['Dead money', c.dead, '#ff8f8f']].filter(x => x[1]), w = Math.max(c.cap, c.used);
  return `<div class="nar"><div class="top"><button class="arrow" data-c="step" data-v="-1" aria-label="Previous team"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
  <div class="tw"><h1><button data-c="pick" aria-haspopup="dialog">${logo(t, 40)}<span>${`<span class="hide">${h(T[0])} </span>${h(T[1])}`}</span><i></i></button></h1><p>${G.DIVS[T[3]]} · Contracts as of ${day(D.asOf)}</p></div>
  <button class="arrow" data-c="step" data-v="1" aria-label="Next team"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
  <div class="hub"><a href="#players"><b>Players</b><i aria-hidden="true">→</i><span>Search and filter every NHL contract</span></a><a href="#gm"><b>My GM</b><i aria-hidden="true">→</i><span id="gmsub">${gmLine()}</span></a></div>
  <div class="ctl"><div class="sg w" role="group" aria-label="Which players">${[['nhl', 'NHL roster'], ['ahl', 'AHL']].map(([k, n]) => `<button data-c="grp" data-v="${k}" aria-pressed="${V.grp === k}">${n}</button>`).join('')}</div><div class="sg" role="group" aria-label="View">${[['ice', 'Ice'], ['list', 'List']].map(([k, n]) => `<button data-c="view" data-v="${k}" aria-pressed="${V.view === k}">${n}</button>`).join('')}</div></div>
  <div class="capst"><select data-c="year" aria-label="Season">${YEARS.map(z => `<option value="${z}"${z === y ? ' selected' : ''}>${sn(z)}</option>`).join('')}</select><span><b>${m1(c.used)}</b> of ${m1(c.cap)} cap</span><b class="${c.space < 0 ? 'bad' : ''}">${c.space < 0 ? m1(-c.space) + ' over' : m1(c.space) + ' space'}</b></div></div>
  <div class="chips" role="group" aria-label="Highlight">${chips(V.hl, 'Top 10 hits')}</div>
  ${!l.length ? `<p class="bx" style="margin-bottom:12px">Our source lists no AHL contracts for the ${h(T[1])}.</p>` : V.view === 'ice' ? ice(l, hl) : list(l, hl)}
  <div class="grid"><div class="bx wide"><h2>Cap in ${sn(y)}</h2><p class="mut">${y > 2027 ? 'This cap is a projection. ' : ''}${y > Y0 ? 'Only deals already signed. ' : ''}${c.space < 0 && y === Y0 ? 'Pay for players on long-term injured reserve can put a team over the cap. ' : ''}</p><div class="capbar" style="margin:10px 0 8px">${parts.map(p => `<i style="width:${p[1] / w * 100}%;background:${p[2]}"></i>`).join('')}</div><div class="key">${parts.map(p => `<span><i style="background:${p[2]}"></i>${p[0]} ${m1(p[1])}</span>`).join('')}</div></div>
  <div class="bx"><h2>Biggest cap hits</h2><ul class="lg">${big.map(p => li(p, y, 'through ' + sn(end(p)))).join('') || '<li class="mut">No one is signed that far ahead.</li>'}</ul></div>
  <div class="bx"><h2>Deals ending in ${y + 1}</h2><ul class="lg">${ending.slice(0, 10).map(p => li(p, y, status(p) + ' free agent')).join('') || '<li class="mut">None.</li>'}</ul>${ending.length > 10 ? `<p class="mut">And ${ending.length - 10} more. Turn on Expiring to see them all.</p>` : ''}</div>
  <div class="bx wide"><h2>Cap space across the league</h2>${bars(all, t, x => `data-c="team" data-v="${x}"`)}</div>
  ${dead.length ? `<div class="bx wide"><h2>Dead money</h2><ul class="lg">${dead.sort((a, b) => b.y[y] - a.y[y]).map(d => `<li><span class="g">${h(d.n)}<small>${d.k === 'B' ? 'Bought out' : 'Traded, part of his pay kept'}</small></span><span class="num">${m(d.y[y])}</span></li>`).join('')}</ul></div>` : ''}</div>`;
}
const gmLine = () => { const w = window.NHLUI && window.NHLUI.where(); return w ? 'Continue with ' + h(w) : 'Run a team: trades, the draft, free agency and full seasons'; };

/* ---------- every player ---------- */
const norm = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function found() {
  const y = Q.y, q = norm(Q.q.trim()).split(/\s+/), f = {pos: p => !Q.pos || (Q.pos === 'F' ? p.pos !== 'D' && p.pos !== 'G' : p.pos === Q.pos), team: p => !Q.team || p.t === Q.team};
  let l = D.players.filter(p => row(p, y) && f.pos(p) && f.team(p)); const hl = test(V.hl, l, y, 100); if (hl) l = l.filter(hl);
  l = l.filter(p => { const s = norm(`${p.n} ${full(p.t)} ${p.t} ${POS[p.pos]}`); return q.every(w => s.includes(w)); });
  const k = {hit: p => -hit(p, y), aav: p => -aav(p), end: p => -end(p), age: p => -Date.parse(p.b), rate: p => -p.ov, name: null}[Q.sort];
  return l.sort((a, b) => k ? k(a) - k(b) || hit(b, y) - hit(a, y) : last(a.n).localeCompare(last(b.n)));
}
function rows() {
  const l = found(), y = Q.y;
  return `<p class="mut" role="status" style="margin-bottom:10px"><b style="color:var(--text)">${l.length.toLocaleString()}</b> players under contract in ${sn(y)}, $${(l.reduce((a, p) => a + hit(p, y), 0) / 1e9).toFixed(2)}B in cap hits</p>
  ${l.length ? `<div class="tb scr"><table><thead><tr><th>Player</th><th>Cap hit</th><th class="hide">% of cap</th><th class="hide">Average</th><th>Through</th><th class="hide">Age</th></tr></thead><tbody>${l.slice(0, Q.n).map(p => `<tr><td>${pbtn(p)}<small>${POS[p.pos]}, ${p.t}${p.nhl ? '' : ' (AHL)'}${p.inj && y === Y0 ? ', injured' : ''}</small></td><td><b>${m(hit(p, y))}</b></td><td class="hide">${(hit(p, y) / G.cap(y) * 100).toFixed(1)}%</td><td class="hide">${m(aav(p))}</td><td>${sn(end(p))}</td><td class="hide">${age(p)}</td></tr>`).join('')}</tbody></table></div>${l.length > Q.n ? '<button class="b" data-c="more">Show more</button>' : ''}` : '<p>No player matches. Try fewer filters.</p>'}`;
}
function players() {
  const sel = (k, o) => `<select data-c="flt" data-k="${k}">${o.map(([v, n]) => `<option value="${v}"${String(Q[k]) === String(v) ? ' selected' : ''}>${h(n)}</option>`).join('')}</select>`;
  return `<div class="row"><a class="back" style="margin:0" href="#${V.t}">← Teams</a><h1 style="font-size:28px">All players</h1></div>
  <div class="flt"><label>Search<input type="search" id="q" value="${h(Q.q)}" placeholder="Player, team or position" autocomplete="off"></label><label>Position${sel('pos', [['', 'All positions'], ['F', 'Forwards'], ['C', 'Center'], ['L', 'Left wing'], ['R', 'Right wing'], ['D', 'Defense'], ['G', 'Goalie']])}</label><label>Team${sel('team', [['', 'All teams'], ...TEAMS.map(t => [t, full(t)])])}</label><label>Sort${sel('sort', [['hit', 'Cap hit'], ['aav', 'Average a year'], ['end', 'Longest deal'], ['rate', 'Rating'], ['age', 'Youngest'], ['name', 'Name']])}</label></div>
  <div class="sg" style="width:fit-content;max-width:100%" role="group" aria-label="Season">${YEARS.map(z => `<button data-c="qy" data-v="${z}" aria-pressed="${Q.y === z}">${sn(z).slice(2)}</button>`).join('')}</div>
  <div class="chips lft" role="group" aria-label="Filter">${chips(V.hl, 'Top 100 hits')}</div><div id="rows">${rows()}</div>`;
}

/* ---------- dialogs ---------- */
function dlg(html, on) { const d = $('#dlg'); d.innerHTML = html; if (!d.open) d.showModal(); d.scrollTop = 0; d.dataset.cover = on; }
const x = '<button class="close" data-c="close" aria-label="Close">×</button>';
function card(id) {
  const p = by[id], g = p.pos === 'G', s = p.st, rest = p.ct.y.filter((r, i) => p.ct.s + i >= Y0).reduce((a, r) => a + r[1], 0), T = D.teams[p.t];
  dlg(`<div class="ph"><span class="pic" style="background:${T[4]};color:${ink(T[4])}">${p.no || ''}<img src="https://assets.nhle.com/mugs/nhl/20262027/${p.t}/${p.id}.png" alt="" onload="this.parentNode.style.color='transparent'" onerror="this.remove()"></span><div class="g"><h2 id="dlg-t">${h(p.n)}</h2><p class="mut">${POS[p.pos]}, ${age(p)}, ${h(full(p.t))}${p.nhl ? '' : ' (AHL)'}</p>${p.inj ? `<p class="warn">Injured (${h(p.inj[1])}), expected back ${day(p.inj[0])}</p>` : ''}</div>${x}</div>
  <dl class="facts"><div><dt>Cap hit</dt><dd>${hit(p, Y0) ? m(hit(p, Y0)) : 'Starts ' + sn(p.ct.s)}</dd></div><div><dt>Signed through</dt><dd>${sn(end(p))}</dd></div><div><dt>Then</dt><dd>${status(p)[0].toUpperCase() + status(p).slice(1)} free agent</dd></div><div><dt>Pay left, this season on</dt><dd>${m1(rest)}</dd></div><div><dt>Rating</dt><dd>${rating(p)}</dd></div></dl>
  <div class="scr"><table><thead><tr><th>Season</th><th>Cap hit</th><th>% of cap</th><th>Paid</th><th>Signing bonus</th><th class="x">Clause</th></tr></thead><tbody>${p.ct.y.map((r, i) => `<tr><td>${sn(p.ct.s + i)}</td><td><b>${m(r[0])}</b></td><td>${(r[0] / G.cap(p.ct.s + i) * 100).toFixed(1)}%</td><td>${m(r[1])}</td><td>${r[2] ? m(r[2]) : '–'}</td><td class="x">${CL[r[3]] || ''}</td></tr>`).join('')}</tbody></table></div>
  <p class="mut">${p.est ? 'Some of these figures are our estimate. No public number was found. ' : ''}${p.ct.elc ? `Entry-level deal through ${sn(p.ct.elc)}. ` : ''}${p.dr ? `Drafted ${p.dr[1]} overall in ${p.dr[0]}.` : ''}</p>
  ${s && s[0] ? `<div class="scr"><table><thead><tr><th>This season</th>${(g ? ['GP', 'W', 'SV%', 'GAA'] : ['GP', 'G', 'A', 'PTS', '+/−']).map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody><tr><td>${p.t}</td>${(g ? [s[0], s[1], s[2] ? (1 - s[3] / s[2]).toFixed(3).slice(1) : '–', (s[3] / s[0]).toFixed(2)] : [s[0], s[1], s[2], s[1] + s[2], (s[3] > 0 ? '+' : '') + s[3]]).map(k => `<td>${k}</td>`).join('')}</tr></tbody></table></div>` : ''}`, 'player');
}
const picker = () => { dlg(`<div class="ph"><h2 id="dlg-t" class="g">Choose a team</h2>${x}</div><div class="pk">${['A', 'M', 'C', 'P'].map(d => `<h3>${G.DIVS[d]}</h3>${TEAMS.filter(t => D.teams[t][3] === d).map(t => `<button data-c="team" data-v="${t}"${t === V.t ? ' aria-current="true"' : ''}>${logo(t, 30)}<span>${h(full(t))}</span><span>${t}</span></button>`).join('')}`).join('')}</div>`, 'pick'); const c = $('.pk [aria-current]'); if (c) { c.scrollIntoView({block: 'center'}); c.focus({preventScroll: true}); } };

/* ---------- drawing ---------- */
function show() {
  const gm = V.page === 'gm', was = document.body.classList.contains('gm'), d = $('#dlg');
  document.body.classList.toggle('gm', gm);
  if (d.open && (gm !== was || d.dataset.cover && !(d.dataset.cover === 'player' && V.pid))) d.close();
  if (gm) { document.title = 'My GM: NHL'; if (!was || !drawn) { drawn = true; window.NHLUI && window.NHLUI.show(); scrollTo(0, 0); } return; }
  drawn = true; theme(V.t); try { localStorage.setItem('nhl-team', V.t); } catch (e) { /* private window */ }
  const c = $('.chips'), sl = c ? c.scrollLeft : 0; $('#cover').innerHTML = V.page === 'players' ? players() : team(); if (c && $('.chips')) $('.chips').scrollLeft = sl;
  document.title = (V.pid ? by[V.pid].n + ': contract' : V.page === 'players' ? 'Every NHL contract' : `${full(V.t)} contracts, ${sn(V.y)}`) + ' · NHL salary cap';
  if (V.pid) card(V.pid);
}
const A = {
  step: b => { V.t = TEAMS[(TEAMS.indexOf(V.t) + +b.v + TEAMS.length) % TEAMS.length]; go(1); }, pick: picker, team: b => { V.t = b.v; go(); scrollTo(0, 0); }, grp: b => { V.grp = b.v; go(1); }, view: b => { V.view = b.v; go(1); }, y: b => { V.y = +b.v; go(1); },
  hl: b => { V.hl = V.hl === b.v ? '' : b.v; Q.n = 60; show(); }, qy: b => { Q.y = +b.v; Q.n = 60; show(); }, more: () => { Q.n += 120; $('#rows').innerHTML = rows(); }, p: b => { V.pid = +b.id; go(1); }, close: () => $('#dlg').close()
};
/* keep the keyboard where it was after a redraw */
document.addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (!b) return; const d = {...b.dataset}, inDlg = b.closest('dialog'); A[d.c](d); if (!inDlg && d.c !== 'pick' && d.c !== 'p') { const n = [...document.querySelectorAll(`#cover [data-c="${d.c}"]`)].find(z => z.dataset.v === d.v); if (n) n.focus({preventScroll: true}); } });
document.addEventListener('change', e => { const d = e.target.dataset; if (d.c === 'year') { V.y = +e.target.value; go(1); $('[data-c=year]').focus({preventScroll: true}); } if (d.c === 'flt') { Q[d.k] = e.target.value; Q.n = 60; $('#rows').innerHTML = rows(); } });
document.addEventListener('input', e => { if (e.target.id === 'q') { Q.q = e.target.value; Q.n = 60; $('#rows').innerHTML = rows(); } });
$('#dlg').addEventListener('close', () => { const d = $('#dlg'), k = d.dataset.cover, id = V.pid; delete d.dataset.cover; if (k === 'player' && id && V.page !== 'gm') { V.pid = 0; history.replaceState(null, '', addr()); const b = document.querySelector(`#cover [data-c="p"][data-id="${id}"]`); if (b) b.focus({preventScroll: true}); } });
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') $('#dlg').close(); });
const nav = () => { read(); show(); }; addEventListener('popstate', nav); addEventListener('hashchange', nav);
/* cap space for all 32 teams, each bar in its team's color over its logo; teams over the cap hang below the line */
function bars(l, me, at) {
  l = l.slice().sort((a, b) => b[1] - a[1]); const mx = Math.max(1, l[0][1]), mn = Math.min(0, l[l.length - 1][1]), H = mx - mn, i = l.findIndex(x => x[0] === me), v = l[i][1], md = (l[15][1] + l[16][1]) / 2, ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), lum = c => [1, 3, 5].reduce((a, k, j) => a + parseInt(c.slice(k, k + 2), 16) / 255 * [.3, .59, .11][j], 0);
  const col = t => lum(D.teams[t][4]) > .16 ? D.teams[t][4] : lum(D.teams[t][5]) > .16 ? D.teams[t][5] : '#7d8ea3', s = x => (x / 1e6).toFixed(Math.abs(x) < 9.95e6 ? 1 : 0).replace(/^-/, '−');
  return `<p class="mut"><b style="color:var(--text)">${full(me)}</b> ${ord(i + 1)} of 32 · ${v < 0 ? m1(-v) + ' over the cap' : m1(v) + ' free'} · league median ${m1(md)}</p><div class="lgb" tabindex="0" role="region" aria-label="Cap space by team" style="--z:${mx / H * 100}%">${l.map(([t, x]) => `<button ${at(t)}${t === me ? ' aria-current="true"' : ''} aria-label="${full(t)}, ${x < 0 ? m1(-x) + ' over the cap' : m1(x) + ' free'}" title="${full(t)}, ${x < 0 ? m1(-x) + ' over the cap' : m1(x) + ' free'}"><span class="pl"><i style="background:${col(t)};${x < 0 ? `top:${mx / H * 100}%` : `bottom:${-mn / H * 100}%`};height:max(3px,${Math.abs(x) / H * 100}%)"><em>${s(x)}</em></i></span><img src="https://assets.nhle.com/logos/nhl/svg/${t}_dark.svg" alt="" loading="lazy" onerror="this.replaceWith('${t}')"></button>`).join('')}</div><p class="mut lgn">In millions.${mn < 0 ? ' Bars below the line are over the cap.' : ''}</p>`;
}
window.NHLPAGES = {bars, game() { const s = $('#gmsub'); if (s) s.innerHTML = gmLine(); const b = $('#back'); if (b) b.href = '#' + V.t; }};
read(); show();
})();
