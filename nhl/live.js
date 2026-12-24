/* The game screen: watch or coach a game on the ice, or open a finished one.
   engine.js decides what happens (stepGame); this file only draws it. Laid out like the NFL page's game screen. */
(function () {
'use strict';
const G = window.NHLGM, UI = window.NHLUI, {h, logo, ink} = UI, P = G.P, T = t => G.D.teams[t], $ = s => document.querySelector(s), g$ = s => $('#gd').querySelector(s);
let V = null, SP = 1, CM = 'big', PT = null;
try { SP = +localStorage.getItem('gm-gds') || 1; CM = /^(none|all)$/.exec(localStorage.getItem('gm-call')) ? localStorage.getItem('gm-call') : 'big'; } catch (e) { /* private window */ }
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } };
const clk = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/* the logo on a white disc, so it reads on any team color */
const lg = t => `<span class="lgo" aria-hidden="true"><img src="https://assets.nhle.com/logos/nhl/svg/${t}_light.svg" alt="" onerror="this.remove()"></span>`;
const plen = (M, p) => p > 3 && !M.po ? 300 : 1200, pn = p => p > 5 ? `${p - 3}OT` : p === 5 && !V.M.po ? 'Shootout' : p > 4 ? '2OT' : p === 4 ? 'OT' : ['', '1st', '2nd', '3rd'][p];
const nm = id => P(id) ? P(id).n : 'A former player', last = id => nm(id).replace(/^\S+ /, ''), full = t => G.tn(t), tm = o => o ? V.M.a : V.M.h;
const pos = {C: 'C', L: 'LW', R: 'RW', D: 'D', G: 'G'}, cnt = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/* a finished game or one in progress, read the same way */
const shape = x => ({a: x.a, h: x.h, E: x.E, L: x.L, l: x.l, ga: x.ga, gh: x.gh, po: x.po, d: x.d, y: x.y, ot: x.ot});
const big = e => 'GPNOEF'.includes(e[2]) || e[2] === 'S' && e[6] < 14 && Math.abs(e[7]) < 14;
const goalOf = e => e[2] === 'G' || e[2] === 'O' && e[5][0];
/* the score after event i */
function score(M, i) { const s = [0, 0]; for (let k = 0; k <= i; k++) { const e = M.E[k]; if (e[2] === 'G') s[e[3]]++; if (e[2] === 'E' && e[0] === 5 && !M.po && e[5][0]) s[e[3]]++; } return s; }
/* home side's chance to win from here: goals still to come on both sides follow the rates the game is played at */
function chance(M, i) {
  const [x, y] = score(M, i), e = i < 0 ? [1, 0] : M.E[i]; if (i >= 0 && e[2] === 'E' && e[5][0]) return x > y ? 1 : 0;
  const tie = Math.max(.15, Math.min(.85, .5 + (M.l[0] - M.l[1]) * .09)); if (e[0] > 3) return x === y ? tie : x > y ? 1 : 0;
  const f = Math.max(0, 3600 - (e[0] - 1) * 1200 - e[1]) / 3600, p = l => { const o = [Math.exp(-l)]; for (let k = 1; k < 12; k++) o.push(o[k - 1] * l / k); return o; }, A = p(M.l[0] * f), B = p(M.l[1] * f); let w = 0;
  for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) { const d = x + a - y - b; w += A[a] * B[b] * (d > 0 ? 1 : d ? 0 : tie); } return w;
}
const spot = (u, v) => u > 60 ? 'from long range' : u > 45 ? 'from the point' : u < 11 && Math.abs(v) < 12 ? 'from right in front' : u < 27 && Math.abs(v) < 14 ? 'from the slot' : v < 0 ? 'from the left circle' : 'from the right circle';
function words(M, i) {
  const e = M.E[i], [p, s, k, o, id, r, u, v] = e, n = nm(id), gl = last(o ? M.gh : M.ga), t = o ? M.a : M.h, alt = (i * 7 + id) % 3;
  if (k === 'F') return p === 1 ? `${n} wins the opening faceoff for the ${full(t)}.` : `${n} wins the draw to start ${p > 3 ? 'overtime' : `the ${pn(p)} period`}.`;
  if (k === 'S') return `${n} shoots ${spot(u, v)}. ${r[0] ? [`${gl} holds on for a faceoff.`, `${gl} smothers it.`, `${gl} gloves it down.`][alt] : [`${gl} kicks it out.`, `${gl} turns it aside.`, `${gl} makes the stop.`][alt]}`;
  if (k === 'M') return `${n} shoots ${spot(u, v)} ${['and misses the net.', 'and rings it off the post.', 'and sends it over the glass side of the net.'][alt].replace('over the glass side of the net', 'high and wide')}`;
  if (k === 'B') return `${n} shoots ${spot(u, v)}, but ${last(r[0])} gets in front of it.`;
  if (k === 'G') { const as = r.slice(2).map(last); return `${n} scores ${r[1] ? 'into the empty net' : spot(u, v)}${r[0] ? ' on the power play' : ''}${e[9][o] < e[9][1 - o] && !r[1] ? ' while short-handed' : ''}. ${as.length ? `Set up by ${as.join(' and ')}.` : 'No assist.'}`; }
  if (k === 'P') return `${n} goes to the box for ${G.PENS[r[0]].toLowerCase()}. The ${full(o ? M.h : M.a)} get two minutes with an extra skater.`;
  if (k === 'H') return `${n} levels ${last(r[0])} along the boards.`;
  if (k === 'N') return `The ${full(t)} pull their goalie for an extra attacker with ${clk(1200 - s)} left.`;
  if (k === 'O') return `${n} ${r[0] ? `beats ${gl} in the shootout.` : `is stopped by ${gl}.`} ${M.h} ${r[1]}, ${M.a} ${r[2]}.`;
  const sc = score(M, i); return r[0] ? `Final: the ${full(sc[0] > sc[1] ? M.h : M.a)} win ${Math.max(...sc)}–${Math.min(...sc)}${p > 4 && !M.po ? ' in a shootout' : p > 3 ? ' in overtime' : ''}.` : p === 3 ? 'Tied after three periods. Overtime is next.' : p === 4 && !M.po ? 'Nobody scores in overtime. It goes to a shootout.' : `End of the ${pn(p)}${p > 3 ? '' : ' period'}.`;
}
const banner = (M, i) => { const e = M.E[i], k = e[2]; return k === 'G' ? 'Goal!' : k === 'P' ? 'Penalty' : k === 'N' ? 'Goalie pulled' : k === 'O' ? e[5][0] ? 'Scores' : 'Stopped' : k === 'E' ? e[5][0] ? 'Final' : `End of ${pn(e[0])}` : ''; };
/* every player's line up to event n */
function tally(M, n) {
  const Q = {}, X = [{sh: 0, hit: 0, blk: 0, pim: 0, pp: 0, ppg: 0, at: 0, sa: 0, ga: 0}, {sh: 0, hit: 0, blk: 0, pim: 0, pp: 0, ppg: 0, at: 0, sa: 0, ga: 0}], q = (id, o) => Q[id] || (Q[id] = {id, o, g: 0, a: 0, pm: 0, s: 0, hit: 0, blk: 0, pim: 0, toi: 0}), side = {}; let t = 0;
  M.L.forEach((L, o) => [...L.F.flat(), ...L.D.flat()].forEach(id => { if (id) { side[id] = o; q(id, o); } }));
  for (let i = 0; i < n; i++) {
    const [p, s, k, o, id, r, , , ln, m, qt] = M.E[i], now = (Math.min(p, 5) - 1) * 1200 + s;
    if (!(p === 5 && !M.po)) { const dt = Math.max(0, now - t); for (const z of [0, 1]) for (const x of G.onIce(M.L[z], ln[z * 2], ln[z * 2 + 1], m[z])) q(x, z).toi += dt; t = now; if (k === 'E') t = Math.min(p, 5) * 1200; }
    for (const [c, x] of qt) { const z = side[x]; if (z == null) continue; q(x, z)[c === 'h' ? 'hit' : 'blk']++; X[z][c === 'h' ? 'hit' : 'blk']++; if (c === 'b') X[1 - z].at++; }
    if (k === 'S' || k === 'G') { q(id, o).s++; X[o].sh++; X[o].at++; if (!(k === 'G' && r[1])) X[1 - o].sa++; }
    if (k === 'M') X[o].at++; if (k === 'B') { X[o].at++; q(r[0], 1 - o).blk++; X[1 - o].blk++; } if (k === 'H') { q(id, o).hit++; X[o].hit++; } if (k === 'P') { q(id, o).pim += 2; X[o].pim += 2; X[1 - o].pp++; }
    if (k === 'G') { q(id, o).g++; r.slice(2).forEach(x => q(x, o).a++); if (r[0]) X[o].ppg++; if (!r[1]) X[1 - o].ga++; if (!r[0]) for (const z of [0, 1]) for (const x of G.onIce(M.L[z], ln[z * 2], ln[z * 2 + 1], m[z])) q(x, z).pm += z === o ? 1 : -1; }
  }
  return {Q: Object.values(Q), X};
}

/* ---------- opening and closing ---------- */
function shell() { if ($('#gday')) return; const d = document.createElement('div'); d.id = 'gday'; d.hidden = true; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'gd-h'); d.innerHTML = '<div id="gd" class="gd"></div>'; document.body.appendChild(d); wire(d); }
const inert = on => [...document.body.children].forEach(c => { if (c.id !== 'gday' && !/^(SCRIPT|DIALOG)$/.test(c.tagName)) c.inert = on; });
function show(o) { shell(); if ($('#dlg').open) $('#dlg').close(); cancelAnimationFrame(V && V.raf); V = Object.assign({i: -1, v: 'pre', mode: 'full', play: false, tab: 'box', hold: 0, act: null, ask: null, one: 0, f: null, last: 0, fx: {t: 0, conf: 0, cheer: 0, cs: 0}, from: document.activeElement}, o); $('#gday').hidden = false; inert(true); paint(); const b = g$('.pri') || g$('[data-gd=close]'); if (b) b.focus({preventScroll: true}); }
/* today's game for your team: g is the engine's game, played as you watch */
function openMine() {
  const g = G.openGame(); if (!g) return false; const M = shape(g), more = g.E.length > 0; show({M, g}); if (more) { run('full', g.E.length); V.play = false; V.one = 0; V.act = null; V.i = g.E.length - 1; bar(); btn(); pane(); chart(); say('Welcome back. Your game is where you left it.'); } return true;
}
function openBox(b) { if (!b || !b.E) return false; show({M: shape(b), v: 'done', i: b.E.length - 1}); return true; }
function close() { const f = V.from, mine = V.booked; cancelAnimationFrame(V.raf); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); V = null; $('#gday').hidden = true; $('#gd').innerHTML = ''; inert(false); if (mine) UI.played(); else if (f && f.isConnected) f.focus({preventScroll: true}); }
/* the result goes into the season once the game is over */
function book() { if (!V.g) return; const b = G.closeGame(V.g); V.g = null; V.booked = 1; V.M = shape(b); UI.save(); }
function leave(on) {
  let el = g$('.gd-lv'); if (on && !el) { el = document.createElement('div'); el.className = 'gd-lv'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-label', 'Leave the game?'); el.innerHTML = '<p><b>Leave the game?</b> Your coach will call the rest and the final score will count.</p><button type="button" class="pri" data-gd="stay">Keep watching</button><button type="button" data-gd="leave">Let the coach finish</button>'; g$('.gd-h').after(el); el.querySelector('.pri').focus(); }
  else if (!on && el) { el.remove(); const b = g$('[data-gd=play]'); if (b) b.focus({preventScroll: true}); } size();
}

/* ---------- the page ---------- */
const team = (o, sc) => { const t = tm(o), c = T(t)[4]; return `<span class="gd-tm${o ? '' : ' hm'}" style="--t:${c};--ti:${ink(c)}">${lg(t)}<b>${t}</b><i class="gd-sk" hidden></i><em>${sc}</em></span>`; };
const when = M => M.po ? 'Playoffs' : UI.dstr(M.d);
function paint() {
  const M = V.M, pre = V.v === 'pre', sc = score(M, V.i), hd = `<header class="gd-h"><div class="gd-sb">${team(1, pre ? '' : sc[1])}<span class="gd-ck"><b></b><small></small></span>${team(0, pre ? '' : sc[0])}</div><button type="button" data-gd="fs" class="gd-x"></button><button type="button" data-gd="close" class="gd-x" aria-label="Close the game"><span aria-hidden="true">×</span></button></header><h2 id="gd-h" class="vh">${h(full(M.a))} at ${h(full(M.h))}</h2>`, el = $('#gd');
  if (pre) { el.innerHTML = hd + preHTML(); el.className = 'gd is-pre'; fsBtn(); bar(); return; }
  if (V.v === 'done') { el.innerHTML = `${hd}<div class="gd-m"><div class="gd-l">${doneHTML()}<div class="gd-wp"></div></div><div class="gd-r">${tabs()}</div></div>`; el.className = 'gd is-done'; fsBtn(); bar(); chart(); pane(); return; }
  el.className = 'gd is-live' + (V.fs ? ' is-fs' : '');
  el.innerHTML = `${hd}<div class="gd-m"><div class="gd-l"><div class="gd-f"><canvas aria-hidden="true"></canvas><div class="gd-nm" hidden></div><i class="gd-rg" hidden></i><div class="gd-bn" hidden></div></div><p class="gd-tx" id="gd-tx" aria-live="polite"></p><div class="gd-call" hidden></div><div class="gd-c"><button type="button" class="pri" data-gd="play"></button><button type="button" data-gd="back" aria-label="Rewind to the last play">Last play</button><button type="button" data-gd="next">Next play</button><button type="button" data-gd="score">Next goal</button><span class="gd-sp" role="group" aria-label="Speed">${[1, 2, 4].map(v => `<button type="button" data-gds="${v}" aria-pressed="${SP === v}">${v}×</button>`).join('')}</span><label class="gd-hl"><input type="checkbox" data-gdh${V.mode === 'key' ? ' checked' : ''}> Skip the small plays</label><button type="button" class="lnkb" data-gd="end">Skip to the final</button>${V.g ? cmHTML() : ''}</div><div class="gd-wp"></div></div><div class="gd-r">${tabs()}</div></div>`;
  fsBtn(); size(); btn(); bar(); chart(); pane();
}
function preHTML() {
  const M = V.M, w = Math.round(chance(M, -1) * 100), fav = w >= 50 ? 0 : 1, po = M.po && G.myGameToday();
  const card = o => { const t = tm(o), c = T(t), L = M.L[o], b = l => l.flat().filter(Boolean).map(P).sort((x, y) => y.ov - x.ov)[0], l = [b(L.F), b(L.D), P(o ? M.ga : M.gh)].filter(Boolean), out = G.nhl(t).filter(p => p.inj).length;
    return `<section style="--t:${c[4]};--t2:${c[5]};--ti:${ink(c[4])}"><header>${lg(t)}<h3>${h(full(t))}</h3><p>${G.rec(t).slice(0, 3).join('-')} · ${o ? 'Away' : 'Home'}</p></header><p>${ordn(G.powerRank().indexOf(t) + 1)} in strength<br><small>Attack ${G.show(G.strength(t).off)}, defending ${G.show(G.strength(t).def)}</small></p><ul>${l.map(p => `<li><b>${h(p.n)}</b> <small>${pos[p.pos]}, ${G.show(p.ov)}${p.pos === 'G' ? ', starting in goal' : ''}</small></li>`).join('')}</ul><p><small>${out ? cnt(out, 'player') + ' out hurt' : 'Nobody hurt'}</small></p></section>`; };
  return `<div class="gd-pre"><p class="gd-k">${po ? `${G.ROUNDS[G.S.po.r]}, game ${po.n}` : when(M)}</p><div class="gd-v">${card(1)}<i>at</i>${card(0)}</div><p class="gd-k">${w > 46 && w < 54 ? 'This one is a coin flip.' : `The ${h(full(tm(fav)))} are favored, with a ${fav ? 100 - w : w}% chance to win.`}</p>${cmHTML()}<div class="gd-go"><button type="button" class="pri" data-gd="full">Start the game</button><button type="button" data-gd="end">Just show me the final</button></div><p class="gd-k gd-n">${cmText()}</p><button type="button" class="lnkb" data-gd="close">Go back without playing</button></div>`;
}
const ordn = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const cmHTML = () => `<div class="gd-cm"><span id="gd-cml">You call</span><span class="gd-sp" role="group" aria-labelledby="gd-cml">${[['none', 'Nothing'], ['big', 'Big moments'], ['all', 'Every shift']].map(c => `<button type="button" data-gdcm="${c[0]}" aria-pressed="${CM === c[0]}">${c[1]}</button>`).join('')}</span></div>`;
const cmText = () => CM === 'none' ? 'Sit back and watch. Your coach runs the bench, and you can take over at any point.' : CM === 'all' ? 'You pick the line and the plan at every faceoff. What you call decides the game.' : 'You make the call on power plays, late in close games and to start each period. What you call decides the game.';
function best(M) {   // player of the game: scorers first, then a goalie who stole it
  const {Q, X} = tally(M, M.E.length), sc = score(M, M.E.length - 1), w = sc[0] > sc[1] ? 0 : 1, l = Q.map(q => ({id: q.id, v: q.g * 3 + q.a * 2 + q.s * .15 + q.blk * .2 + (q.o === w ? 1.5 : 0), t: [cnt(q.g, 'goal'), cnt(q.a, 'assist')].filter(x => x[0] !== '0').join(', ') || cnt(q.s, 'shot')}));
  X.forEach((x, o) => { const id = o ? M.ga : M.gh; if (id && x.sa) l.push({id, v: (o === w ? 1.5 : 0) + (x.sa - x.ga) * .27 - x.ga * 2.1, t: `${x.sa - x.ga} saves on ${x.sa} shots`}); }); return l.sort((a, b) => b.v - a.v)[0];
}
function turn(M) { let k = -1, m = 0; for (let i = 0; i < M.E.length; i++) { const d = Math.abs(chance(M, i) - chance(M, i - 1)); if (M.E[i][2] === 'G' && d >= m) { m = d; k = i; } } return k; }
function doneHTML() {
  const M = V.M, sc = score(M, M.E.length - 1), b = best(M), k = turn(M), {X} = tally(M, M.E.length), w = sc[0] > sc[1] ? 0 : 1, d = Math.abs(sc[0] - sc[1]), row = (l, f) => `<tr><td>${f(X[1])}</td><th scope="row">${l}</th><td>${f(X[0])}</td></tr>`;
  return `<div class="gd-dn"><h3>${h(full(tm(w)))} ${d > 3 ? 'rout' : d === 1 ? 'edge' : 'beat'} ${h(full(tm(1 - w)))}</h3>${b ? `<p><b>Player of the game:</b> ${h(nm(b.id))} <span>(${b.t})</span></p>` : ''}${k >= 0 ? `<p><b>Turning point:</b> ${h(words(M, k))} <span>(${pn(M.E[k][0])} ${clk(plen(M, M.E[k][0]) - M.E[k][1])})</span> <button type="button" class="lnkb" data-gdj="${k}">Watch it</button></p>` : ''}<div class="gd-go"><button type="button" class="pri" data-gd="close">${V.booked ? 'Back to the season' : 'Close'}</button><button type="button" data-gd="full">Watch from the start</button><button type="button" data-gd="key">Watch the big plays</button></div>${lineScore()}
  <table class="gd-ts" aria-label="Team stats"><thead><tr><th scope="col">${M.a}</th><td></td><th scope="col">${M.h}</th></tr></thead><tbody>${row('Shots on goal', x => x.sh)}${row('Shot attempts', x => x.at)}${row('Power play', x => `${x.ppg} for ${x.pp}`)}${row('Saves', x => x.sa - x.ga)}${row('Hits', x => x.hit)}${row('Blocked shots', x => x.blk)}${row('Penalty minutes', x => x.pim)}</tbody></table></div>`;
}
function lineScore() {
  const M = V.M, n = V.v === 'done' ? M.E.length : V.i + 1, R = [], top = n ? M.E[n - 1][0] : 1; for (let i = 0; i < n; i++) { const e = M.E[i]; R[e[0]] = R[e[0]] || [0, 0]; if (e[2] === 'G' || e[2] === 'E' && e[0] === 5 && !M.po && e[5][0]) R[e[0]][e[3]]++; }
  const c = Math.max(3, top), tot = score(M, n - 1), ps = Array.from({length: c}, (_, i) => i + 1);
  return `<table class="gd-ls" aria-label="Score by period"><thead><tr><th></th>${ps.map(p => `<th scope="col">${p < 4 ? p : p === 4 ? 'OT' : M.po ? `${p - 3}OT` : 'SO'}</th>`).join('')}<th scope="col">T</th></tr></thead><tbody>${[1, 0].map(o => `<tr><th scope="row">${tm(o)}</th>${ps.map(p => `<td>${p <= top ? (R[p] || [0, 0])[o] : ''}</td>`).join('')}<td><b>${tot[o]}</b></td></tr>`).join('')}</tbody></table>`;
}
const tabs = () => `<div class="gd-tb" role="group" aria-label="Game details">${[['box', 'Box score'], ['plays', 'Plays'], ['shots', 'Shots']].map(t => `<button type="button" data-gdt="${t[0]}" aria-pressed="${V.tab === t[0]}">${t[1]}</button>`).join('')}</div><div class="gd-p" tabindex="0" role="region" aria-label="Details"></div>`;
function pane() { const el = g$('.gd-p'); if (!el) return; const y = el.scrollTop; el.innerHTML = V.tab === 'box' ? boxT() : V.tab === 'plays' ? feed() : shots(); el.scrollTop = V.v === 'live' && V.tab === 'plays' ? 0 : y; }
function boxT() {
  const M = V.M, n = V.v === 'done' ? M.E.length : V.i + 1, {Q, X} = tally(M, n), os = M.a === G.S.user ? [1, 0] : M.h === G.S.user ? [0, 1] : [1, 0];
  const tb = (o, ti, D) => { const l = Q.filter(q => q.o === o && P(q.id) && (P(q.id).pos === 'D') === D).sort((a, b) => b.g + b.a - a.g - a.a || b.g - a.g || b.s - a.s || b.toi - a.toi); return `<table class="gd-bt"><thead><tr><th scope="col">${ti}</th>${['G', 'A', '+/−', 'SOG', 'Hit', 'Blk', 'TOI'].map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${l.map(q => `<tr><td>${h(nm(q.id))} <small>${pos[P(q.id).pos]}</small></td><td>${q.g}</td><td>${q.a}</td><td>${q.pm > 0 ? '+' : q.pm < 0 ? '−' : ''}${Math.abs(q.pm)}</td><td>${q.s}</td><td>${q.hit}</td><td>${q.blk}</td><td>${clk(q.toi)}</td></tr>`).join('')}</tbody></table>`; };
  return (V.v === 'live' ? lineScore() : '') + os.map(o => { const x = X[o], g = o ? M.ga : M.gh; return `<h3>${logo(tm(o), 24)}${h(full(tm(o)))}</h3>${tb(o, 'Forwards', false)}${tb(o, 'Defense', true)}<table class="gd-bt"><thead><tr><th scope="col">Goalie</th><th scope="col">SA</th><th scope="col">SV</th><th scope="col">GA</th><th scope="col">SV%</th></tr></thead><tbody><tr><td>${h(nm(g))} <small>G</small></td><td>${x.sa}</td><td>${x.sa - x.ga}</td><td>${x.ga}</td><td>${x.sa ? (1 - x.ga / x.sa).toFixed(3).replace(/^0/, '') : '–'}</td></tr></tbody></table>`; }).join('');
}
function feed() {
  const M = V.M, n = V.v === 'done' ? M.E.length - 1 : V.i; if (n < 0) return '<p class="bx-sum">Plays show up here as they happen.</p>'; let x = '';
  for (let i = n; i >= 0; i--) { const e = M.E[i], sc = score(M, i), pt = goalOf(e); x += `<li class="${pt ? 'pt' : ''}"><small>${pn(e[0])}${e[2] === 'O' || e[0] === 5 && !M.po ? '' : ' ' + clk(plen(M, e[0]) - e[1])}${e[2] === 'E' ? '' : ' · ' + tm(e[3])}</small><span>${h(words(M, i))}</span>${e[2] === 'G' ? `<b>${M.a} ${sc[1]}, ${M.h} ${sc[0]}</b>` : ''}${e[2] !== 'E' ? `<button type="button" class="lnkb" data-gdj="${i}" aria-label="Watch this play">Watch</button>` : ''}</li>`; }
  return `<ol class="gd-fd">${x}</ol>`;
}
function shots() {
  const M = V.M, n = V.v === 'done' ? M.E.length : V.i + 1, D = []; for (let i = 0; i < n; i++) { const [, , k, o, id, , u, v] = M.E[i]; if (!'SGM'.includes(k)) continue; const x = o ? 11 + u : 189 - u, y = 42.5 + (o ? -v : v), c = UI.lift(T(tm(o))[4]); D.push([k === 'G' ? 1 : 0, `<g data-gdj="${i}" style="cursor:pointer"><title>${h(words(M, i))}</title>${k === 'G' ? `<circle cx="${x}" cy="${y}" r="3.6" fill="${c}" stroke="#fff" stroke-width="1.2"/>` : k === 'S' ? `<circle cx="${x}" cy="${y}" r="2.1" fill="${c}"/>` : `<path d="M${x - 1.6} ${y - 1.6}l3.2 3.2m0-3.2l-3.2 3.2" stroke="${c}" stroke-width="1"/>`}</g>`]); }
  const {X} = tally(M, n);
  return `<p class="bx-sum">${M.h} shoot to the right, ${M.a} to the left. A ringed dot is a goal, a small dot is a save and a cross is a miss.</p><svg class="gd-rk" viewBox="-2 -2 204 89" role="img" aria-label="Shot map. ${M.a} ${X[1].sh} shots on goal, ${M.h} ${X[0].sh}."><rect width="200" height="85" rx="28" fill="#101a25" stroke="#52647a" stroke-width="1.2"/><path d="M100 0V85" stroke="#a63a4a" stroke-width="1"/><path d="M75 0V85M125 0V85" stroke="#3d6fb5" stroke-width="1"/><path d="M11 5V80M189 5V80" stroke="#a63a4a" stroke-width=".6"/><g fill="none" stroke="#33465b" stroke-width=".6"><circle cx="31" cy="20.5" r="15"/><circle cx="31" cy="64.5" r="15"/><circle cx="169" cy="20.5" r="15"/><circle cx="169" cy="64.5" r="15"/><circle cx="100" cy="42.5" r="15"/></g>${D.sort((a, b) => a[0] - b[0]).map(d => d[1]).join('')}</svg><table class="gd-ts" aria-label="Shots"><thead><tr><th scope="col">${M.a}</th><td></td><th scope="col">${M.h}</th></tr></thead><tbody>${[['Shots on goal', 'sh'], ['Shot attempts', 'at'], ['Blocked by them', 'blk']].map(([l, k]) => `<tr><td>${X[1][k]}</td><th scope="row">${l}</th><td>${X[0][k]}</td></tr>`).join('')}</tbody></table>`;
}
/* win chance: home side up. Point at it to read a moment, click to watch from there */
function chart() {
  const el = g$('.gd-wp'); if (!el) return; const M = V.M, E = M.E, n = V.v === 'done' ? E.length - 1 : V.i, at = e => (Math.min(e[0], 5) - 1) * 1200 + e[1], len = Math.max(3600, n >= 0 && E[n][0] > 3 ? (E[n][0] > 4 && M.po ? 6000 : 3600 + plen(M, 4)) + (E[n][0] > 4 ? 30 : 0) : 0), Xx = e => Math.min(1, (e[0] === 5 && !M.po ? 3900 + e[1] * 2 : at(e)) / len) * 600, Y = v => 6 + (1 - v) * 108, p = [[0, Y(chance(M, -1))]];
  for (let i = 0; i <= n; i++) p.push([Xx(E[i]), Y(chance(M, i))]); V.cx = p; const v = chance(M, n), ld = v >= .5 ? 0 : 1, pc = Math.round(100 * (ld ? 1 - v : v));
  el.innerHTML = `<p class="gd-wt"><b>Win chance</b> <span>${V.v === 'done' ? 'Dots are goals. Click the line to watch from there.' : `${tm(ld)} ${Math.min(99, pc)}%`}</span></p><div class="gd-wc"><small class="t">${M.h}</small><small class="b">${M.a}</small><svg viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label="Win chance over the game. It started at ${Math.round(100 * chance(M, -1))}% for ${M.h}."><path class="m" d="M0 60H600"/>${[1, 2, 3].filter(q => q * 1200 < len).map(q => `<path class="q" d="M${q * 1200 / len * 600} 0V120"/>`).join('')}<path class="l" d="M${p.map(a => a[0].toFixed(1) + ' ' + a[1].toFixed(1)).join('L')}"/></svg><i class="gd-hr" hidden></i><span class="gd-tt" hidden></span></div>`;
  const b = el.querySelector('.gd-wc'); p.forEach((a, i) => { if (i && E[i - 1][2] === 'G') { const s = document.createElement('s'); s.style.left = a[0] / 6 + '%'; s.style.top = a[1] / 1.2 + '%'; s.style.background = UI.lift(T(tm(E[i - 1][3]))[4]); b.appendChild(s); } });
}
function near(ev) { const b = ev.target.closest && ev.target.closest('.gd-wc'); if (!b || !V || !V.cx) return -1; const r = b.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * 600; let k = -1, bd = 1e9; V.cx.forEach((a, i) => { const d = Math.abs(a[0] - x); if (i && d < bd) { bd = d; k = i - 1; } }); return k; }
function bar() {
  const M = V.M, E = M.E, i = V.i, ck = g$('.gd-ck'), em = $('#gd').querySelectorAll('.gd-tm em'), sk = $('#gd').querySelectorAll('.gd-sk'); if (V.v === 'pre') { ck.innerHTML = `<b>${when(M)}</b>`; return; }
  const sc = score(M, i); em[0].textContent = sc[1]; em[1].textContent = sc[0]; if (V.v === 'done') { const l = E[E.length - 1]; ck.innerHTML = `<b>Final${l[0] > 3 ? l[0] === 5 && !M.po ? ', SO' : ', OT' : ''}</b><small>${when(M)}</small>`; return; }
  const e = V.act ? E[V.act.i] : E[Math.max(0, i)], end = e && e[2] === 'E' && !V.act; if (!e) { ck.innerHTML = '<b>1st 20:00</b><small>Opening faceoff</small>'; return; }
  const m = e[9], d = m[0] - m[1], pp = d && m[0] + m[1] < 11 && Math.max(...m) < 6; ck.innerHTML = end ? `<b>${e[5][0] ? 'Final' : e[0] < 3 ? 'Intermission' : 'Overtime next'}</b>` : e[0] === 5 && !M.po ? '<b>Shootout</b>' : `<b>${pn(e[0])} ${clk(plen(M, e[0]) - e[1])}</b><small>${Math.max(...m) > 5 ? 'Extra attacker' : pp ? `${tm(d > 0 ? 0 : 1)} power play` : m[0] === 3 ? '3 on 3' : m[0] === 4 ? '4 on 4' : ''}</small>`;
  const {X} = tally(M, i + 1); [1, 0].forEach((o, j) => { sk[j].hidden = false; sk[j].textContent = X[o].sh + ' SOG'; });
}
function btn() { for (const k of ['next', 'score']) { const b = g$(`[data-gd=${k}]`); if (b) b.setAttribute('aria-disabled', !!V.ask); } let b = g$('[data-gd=play]'); if (b) b.textContent = V.play ? 'Pause' : V.i < 0 && !V.act ? 'Play' : 'Resume'; b = g$('[data-gd=back]'); if (b) b.setAttribute('aria-disabled', prev() < 0); }
function say(t) { const p = $('#gd-tx'); if (p && p.textContent !== t) p.textContent = t; }
function ban(i) { const b = g$('.gd-bn'); if (!b) return; const x = i == null ? '' : banner(V.M, i); if (!x) { b.hidden = true; return; } const e = V.M.E[i], z = 'GE'.includes(e[2]), c = e[2] === 'E' ? '#151c26' : T(tm(e[2] === 'O' && !e[5][0] ? 1 - e[3] : e[3]))[4]; b.hidden = false; b.className = 'gd-bn' + (z ? ' big' : ''); b.style.cssText = `--t:${c};--ti:${ink(c)}`; b.innerHTML = `<b>${x}</b>`; }

/* ---------- playing it ---------- */
function start(j) {
  const E = V.M.E; if (j >= E.length) { finish(); return; }
  V.i = j - 1; V.act = {i: j}; V.hold = 0; unask(); const pv = j === V.sh + 1 ? V.f : null; V.sh = j; V.f = scene(V.M, j, pv); ban(null); bar(); btn(); if (!pv) V.C.x = aim(V.f); if (E[j][2] === 'F') say('The puck is about to drop.'); else if (E[j][2] === 'O') say(`${nm(E[j][4])} is next in the shootout.`); else if (!pv) say(`${E[j][2] === 'H' || E[j][2] === 'P' || E[j][2] === 'E' ? full(tm(1 - E[j][3])) : full(tm(E[j][3]))} have the puck.`);
}
function land() {
  const i = V.act.i, e = V.M.E[i], k = e[2]; V.act = null; V.i = i; say(words(V.M, i)); ban(i); bar(); chart(); pane(); if (goalOf(e)) { V.fx.cheer = 1.6; V.fx.cs = e[3]; if (k === 'G') V.fx.conf = 1.8; } else if (big(e)) V.fx.cheer = .7;
  V.hold = k === 'G' ? 2.4 : k === 'E' ? 2.4 : 'PN'.includes(k) ? 1.8 : .5 + words(V.M, i).length * .013; btn();
}
function finish() { if (V.g) { while (!V.g.over) G.stepGame(V.g); book(); } cancelAnimationFrame(V.raf); V.v = 'done'; V.act = V.ask = null; V.play = false; V.i = V.M.E.length - 1; paint(); const b = g$('.gd-dn .pri'); if (b) b.focus({preventScroll: true}); }
const prev = () => { let j = V.i; const E = V.M.E; while (j >= 0 && (E[j][2] === 'E' || V.mode === 'key' && !big(E[j]))) j--; return j; };
/* -1 means it's your call */
function nextI() {
  const E = V.M.E; for (let j = V.i + 1; ; j++) { if (j >= E.length) { if (!V.g || V.g.over) return j; if (G.askNow(V.g, CM)) return -1; G.stepGame(V.g); stash(); } if (V.mode !== 'key' || big(E[j])) return j; V.i = j; }
}
/* remember how far the game is, so closing the tab doesn't lose it */
function stash() { const l = G.S.live; if (l && V.g) { l.n = V.g.E.length; l.c = V.g.calls; UI.save(); } }
function go() { const i = V.i, j = nextI(); if (j >= 0) { start(j); return; } V.act = null; if (V.i !== i) { bar(); chart(); pane(); } askUp(); }
function tick(ts) {
  if (!V || V.v !== 'live') return; V.raf = requestAnimationFrame(tick); const dt = Math.min(.05, (ts - (V.last || ts)) / 1000); V.last = ts; if (document.hidden) return; const fx = V.fx, on = V.play || V.one; fx.t += dt; fx.cheer = Math.max(0, fx.cheer - dt); fx.conf = Math.max(0, fx.conf - dt);
  if (!on && !fx.conf && !fx.cheer && !V.ask && !V.dirty) return; V.dirty = 0;
  if (on || V.ask) { const d = dt * SP; if (V.ask) { if (V.f && V.f.t < V.f.T + 1) V.f.t += d; } else if (V.act) { V.f.t += d; if (V.f.t >= V.f.T) land(); } else if (V.hold > 0) { V.hold -= d; V.f.t += d; if (V.hold <= 0 && V.one) { V.one = 0; btn(); } } else if (V.play) go(); if (!V || V.v !== 'live') return; }
  if (V.f && V.C) { V.C.x += (aim(V.f) - V.C.x) * Math.min(1, dt * (2.4 + SP)); draw(); }
}
function run(mode, at) { V.v = 'live'; if (mode) V.mode = mode; V.i = at == null ? -1 : at - 1; V.act = V.ask = null; V.f = null; V.sh = -9; V.hold = 0; V.fx.conf = V.fx.cheer = 0; V.play = at == null; V.one = at == null ? 0 : 1; V.last = 0; cancelAnimationFrame(V.raf); paint(); if (at == null) go(); else if (at < V.M.E.length) start(at); btn(); V.raf = requestAnimationFrame(tick); const b = g$('[data-gd=play]'); if (b) b.focus({preventScroll: true}); }

/* ---------- your call ---------- */
function askUp() { const g = V.g, q = G.askNow(g, CM); if (!q) return; V.ask = {...q, u: -1}; V.hold = 0; V.one = 0; if (!V.f) { V.f = scene(V.M, -1, null); V.C.x = aim(V.f); } ban(null); btn(); callBox(1); }
function unask() { if (V.ask) { V.ask = null; callBox(); } }
function callBox(fo) {
  const el = g$('.gd-call'), A = V.ask, g = V.g; if (!el) return; $('#gd').classList.toggle('is-ask', !!A); el.hidden = !A; $('#gd-tx').hidden = !!A; if (!A) { el.innerHTML = ''; size(); return; }
  const o = g.me, m = g.sc[o] - g.sc[1 - o], left = G.plen(g) - g.s, b = (k, t, d) => `<button type="button" data-gdc="${k}"><b>${t}</b><small>${d}</small></button>`, L = g.L[o]; let l, two = false, lb = 'Pick a plan', hint = A.look ? G.LOOKS[A.k][A.look] : '';
  if (A.k === 'pull') { l = b('pull', 'Pull the goalie', 'An extra attacker, and an empty net behind you') + b('stay', 'Keep him in', 'Stay even and look for one chance'); two = true; lb = 'Pull the goalie?'; hint = 'You need a goal.'; }
  else if (A.k === 'ev' && A.u < 0) { l = [0, 1, 2, 3].map(u => b('u' + u, ['First', 'Second', 'Third', 'Fourth'][u] + ' line', `${L.F[u].filter(Boolean).map(last).map(h).join(', ')}. Rated ${G.show(G.lineOv(L, u))}, ${['fresh', 'a bit tired', 'tired', 'worn out', 'worn out'][g.legs[u]]}`)).join(''); two = true; lb = 'Pick a line'; hint = 'Pick the line that takes the next shift. ' + hint; }
  else l = Object.entries(G.CALLS[A.k]).map(([k, c]) => b(k, c[0], c[1])).join('');
  if (A.k === 'ev' && A.u >= 0) two = true;
  const per = g.per > 3 ? 'overtime' : `the ${pn(g.per)} period`;
  el.innerHTML = `<p class="gd-q"><b>${A.k === 'pp' ? 'Your power play' : A.k === 'pk' ? 'You are short-handed' : A.k === 'pull' ? 'Pull the goalie?' : !g.s ? `Start of ${per}` : 'Next shift'}</b> <span>${clk(left)} left in ${per}, ${m ? (m > 0 ? 'up ' : 'down ') + Math.abs(m) : 'tied'}</span></p><p class="gd-lk">${hint}</p><div class="gd-cs${two ? ' two' : ''}" role="group" aria-label="${lb}">${l}</div><div class="gd-cx">${A.k === 'ev' && A.u >= 0 ? '<button type="button" class="lnkb" data-gdc="back">Change the line</button>' : ''}<button type="button" class="lnkb" data-gdc="-">Let the coach call it</button>${g.tm[o] && !A.to ? '<button type="button" class="lnkb" data-gdc="to">Call your timeout to rest the lines</button>' : A.to ? '<span class="mut">Timeout called. Everyone is fresh.</span>' : ''}</div>`;
  size(); if (fo) { const f = el.querySelector('[data-gdc]'); if (f) f.focus({preventScroll: true}); if (innerWidth < 900 && !V.fs) el.scrollIntoView({block: 'nearest'}); }
}
function choose(k) {
  const A = V.ask, g = V.g; if (!A) return; if (/^u\d$/.test(k)) { A.u = +k[1]; callBox(1); return; } if (k === 'back') { A.u = -1; callBox(1); return; }
  if (k === 'to') { A.to = 1; g.legs = [0, 0, 0, 0]; callBox(1); return; }
  g.calls[g.E.length] = (A.to ? 'to+' : '') + (k === '-' || k === 'pull' || k === 'stay' ? k : `${A.k}:${A.u}:${k}`); unask(); V.one = V.play ? 0 : 1; const j = nextI(); if (j >= 0) start(j); else askUp(); const b = g$('[data-gd=play]'); if (b && !V.ask) b.focus({preventScroll: true});
}
function setMode(v) { CM = v; keep('gm-call', v); $('#gd').querySelectorAll('[data-gdcm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.gdcm === v)); const n = g$('.gd-n'); if (n) n.textContent = cmText(); if (V.ask && !G.askNow(V.g, v)) { unask(); btn(); if (V.play) go(); } }

/* ---------- the ice ----------
   Feet: x runs 0 to 200 along the rink, z 0 (far boards) to 85 (near boards). */
const DP = 262;
function size() {
  if (!V || V.v !== 'live') return; const cv = g$('canvas'); if (!cv) return; const bx = cv.parentNode, W = Math.max(280, bx.clientWidth), H = V.fs ? Math.max(120, bx.clientHeight) : Math.round(Math.min(W * .82, Math.max(220, Math.min(440, innerHeight * (innerWidth < 900 ? .4 : .5))))), r = Math.min(2, devicePixelRatio || 1);
  cv.width = W * r; cv.height = H * r; cv.style.height = H + 'px'; V.r = r; const top = H * .24, near = H - 12, wide = Math.max(84, Math.min(136, W / 6.6)), F = W / wide * (DP - 42.5), cam = (near - top) / (F * (1 / (DP - 85) - 1 / DP)); V.C = {W, H, top, F, cam, hor: top - cam * F / DP, x: V.C ? V.C.x : 100, wide, logo: V.C && V.C.logo};
  if (!V.C.logo) { const im = new Image(); im.onload = () => { if (V && V.C) { V.C.logo = im; V.dirty = 1; } }; im.src = `https://assets.nhle.com/logos/nhl/svg/${V.M.h}_light.svg`; } if (!V.f) V.f = scene(V.M, Math.max(-1, V.act ? V.act.i : V.i), null); draw();
}
const pt = (C, x, z, y) => { const f = C.F / (DP - z); return [C.W / 2 + (x - C.x) * f, C.hor + (C.cam - (y || 0)) * f, f]; };
const dir = (o, p) => (o === 0) === (p % 2 === 1) ? 1 : -1;
const aim = f => { const b = puck(f), v = V.C.wide / 2; return Math.max(Math.min(100, v - 8), Math.min(Math.max(100, 208 - v), b[0])); };
const rng = k => { let s = 0; for (const c of String(k)) s = Math.imul(s ^ c.charCodeAt(0), 16777619) + 7 | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
/* One moment on the ice: a path for each player and one for the puck, ending in what the event says happened. */
function scene(M, i, pv) {
  const e = i < 0 ? [1, 0, 'F', 0, (M.L[0].F[0] || [])[1], [(M.L[1].F[0] || [])[1]], 100, 0, [0, 0, 0, 0], [5, 5], []] : M.E[i], [per, , k, o, id, r0, u, v, ln, men] = e, r = rng(M.d + M.h + '|' + i), f = {e, P: [], pk: [], who: [], T: 1, t: 0}, D = [dir(0, per), dir(1, per)];
  const X = (s, uu) => D[s] > 0 ? 189 - uu : 11 + uu, Z = (s, vv) => Math.max(3, Math.min(82, 42.5 + vv * D[s])), q = 1 - o, was = pv ? new Map(pv.P.map(p => [p.id, now(p, pv.t)])) : null, pb = pv ? puck(pv) : null, before = i > 0 ? M.E[i - 1] : null, so = k === 'O';
  const stopped = !before || k === 'F' || 'GPE'.includes(before[2]) || before[2] === 'S' && before[5][0];
  const add = (s, pid, role, x, z) => { const old = was && was.get(pid), p = {t: s, id: pid, role, a: r() * 6, w: [[0, x, z]]}; if (was) { const from = old || [s ? 118 : 82, 86]; if (stopped) { p.pre = [from[0], from[1]]; } else p.w = [[0, from[0], from[1]]]; } f.P.push(p); return p; };
  const at = (p, t, x, z) => { p.w.push([Math.max(t, p.w[p.w.length - 1][0] + .05), Math.max(2, Math.min(198, x)), Math.max(2.5, Math.min(82.5, z))]); return p; };
  /* where the puck drops when play was stopped */
  let dot = [100, 42.5]; if (stopped && before && 'SP'.includes(before[2]) && k !== 'F') { const s = before[2] === 'S' ? before[3] : 1 - before[3]; dot = [X(s, 20), r() < .5 ? 20.5 : 64.5]; }
  const unit = s => so ? (s === o ? [id] : []) : G.onIce(M.L[s], ln[s * 2], ln[s * 2 + 1], men[s]), S = [0, 1].map(s => { const l = unit(s), c = l.find(x => P(x) && P(x).pos === 'C') || l[0]; let wg = 0, df = 0; return l.map(pid => { const back = -D[s], role = P(pid) && P(pid).pos === 'D' ? 'D' : 'F'; let x, z; if (pid === c) { x = dot[0] + back * 3; z = dot[1]; } else if (role === 'D') { x = dot[0] + back * 26; z = 42.5 + (df++ % 2 ? 11 : -11); } else { x = dot[0] + back * (5 + 6 * (wg >> 1)); z = dot[1] + (wg++ % 2 ? 17 : -17); } if (so) { x = 100; z = 42.5; } return add(s, pid, role, x, Math.max(5, Math.min(80, z))); }); });
  const net = [0, 1].map(s => { const pid = s ? M.ga : M.gh; if (men[s] > 5 && k !== 'N' || k === 'G' && r0[1] && s === q || so && s === o) return null; const p = add(s, pid, 'G', X(1 - s, 4), 42.5); p.gk = 1; p.pre = null; p.w = [[0, X(1 - s, 4), 42.5]]; return p; });
  const me = S[o], op = S[q], by = x => f.P.find(p => p.id === x), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), sp = p => p.w[p.w.length - 1].slice(1);
  const fly = (t0, t1, a, b, y) => f.pk.push({t0, t1, a, b, y: y || 0}), hold = (t0, p) => f.pk.push({t0, t1: 1e9, p});
  let t = .1; if (stopped) { f.lead = was ? .8 : 0; f.t = -f.lead - .35; f.pk.push({t0: -9, t1: .1, a: dot, b: dot}); }
  const loose = stopped ? dot : pb || dot;
  if (k === 'F') { const w = by(id), l = by(r0[0]), d = me.find(p => p.role === 'D') || me[0]; fly(.1, .7, dot, [sp(d)[0], sp(d)[1]]); hold(.7, d); at(w, .8, dot[0] + D[o] * 4, dot[1] + 3); if (l) at(l, .8, dot[0] - D[o] * 6, dot[1] - 4); at(d, 1.6, sp(d)[0] + D[o] * 14, sp(d)[1]); for (const p of [...me, ...op]) if (p.w.length < 2) at(p, 1.6, sp(p)[0] + D[o] * (6 + r() * 8), sp(p)[1] + (r() - .5) * 10); f.who.push([.1, w]); f.T = 1.6; return f; }
  if (k === 'E') { fly(-9, 1e9, loose, loose); for (const p of f.P) if (!p.gk) at(p, 2.6, sp(p)[0] * .6 + 40, sp(p)[1] * .5 + 40); f.T = .7; return f; }
  if (k === 'N') { const g = net[o]; if (g) { g.gk = 0; at(g, 2.2, X(q, 4) * .35 + 65, 80); f.who.push([0, g]); } const c = me[0]; at(c, .5, loose[0], loose[1]); fly(-9, .5, loose, loose); hold(.5, c); at(c, 2.4, loose[0] + D[o] * 30, 30); for (const p of [...me, ...op]) if (p !== c) at(p, 2.4, sp(p)[0] + D[o] * 22, sp(p)[1] + (r() - .5) * 12); f.T = 2; return f; }
  if (so) { const p = me[0], z1 = 42.5 + (r() < .5 ? -14 : 14); at(p, 1.2, X(o, 60), z1); at(p, 2.4, X(o, 24), 85 - z1 + (r() - .5) * 6); at(p, 3, X(o, u), Z(o, v)); hold(-9, p); f.who.push([-9, p]); f.shot = 3; end(3.05, [X(o, u), Z(o, v)]); return f; }
  if (k === 'H' || k === 'P') {   // the man with the puck gets caught
    const c = k === 'H' ? by(r0[0]) || op[0] : by(r0[1]) || op[0], w = by(id) || me[0], hx = X(o, u), hz = k === 'H' ? Z(o, v) : Z(o, v * .8), far = Math.max(dist(sp(c), loose), 1) / 34, a = Math.max(.35, Math.min(1.3, far)), T1 = a + Math.max(.7, Math.min(2.6, dist(loose, [hx, hz]) / 36));
    fly(-9, a, loose, loose); at(c, a, loose[0], loose[1]); hold(a, c); at(c, T1, hx, hz); at(w, T1 * .55, hx - D[q] * -16, hz + (hz > 42 ? -14 : 14)); at(w, T1, hx + 2.6, hz + (hz > 42 ? -1.6 : 1.6));
    fly(T1, T1 + .6, [hx, hz], [hx - D[q] * 14, hz + (hz > 42 ? -10 : 10)]); at(c, T1 + .7, hx + D[q] * 4, hz); at(w, T1 + .7, hx + D[q] * 6, hz + (hz > 42 ? -6 : 6)); f.hit = [T1, c]; f.who.push([a, c], [T1, w]); for (const p of [...me, ...op]) if (p !== c && p !== w) at(p, T1 + .5, hx + (sp(p)[0] - hx) * .45 + (r() - .5) * 20, 42.5 + (sp(p)[1] - 42.5) * .8 + (r() - .5) * 14);
    f.T = T1 + .75; if (k === 'P') { at(w, T1 + 3, 100, 4); f.T = T1 + 1.1; f.arm = T1; } return f;
  }
  /* a shot: work it to the shooter, defenders sit between their man and the net */
  const s = by(id) || me[0], as = (k === 'G' ? r0.slice(2).reverse().map(by) : []).filter(Boolean), mates = me.filter(p => p !== s && !as.includes(p)), ch = as.length ? [...as] : k === 'G' ? [] : mates.length ? [mates[Math.floor(r() * mates.length)]] : []; if (ch.length === 1 && mates.length > 1 && r() < .5) ch.unshift(mates.find(p => p !== ch[0])); ch.push(s);
  const first = ch[0], inZone = D[o] > 0 ? loose[0] > 125 : loose[0] < 75, a = stopped ? .45 : Math.max(.3, Math.min(1.2, dist(sp(first), loose) / 36)), goalX = X(o, 0), sx = X(o, u), sz = Z(o, v), far = dist(loose, [sx, sz]); const ts = Math.max(a + ch.length * .75 + .4, a + far / 40, 1.9);
  fly(-9, stopped ? .1 : a, loose, loose); if (stopped) fly(.1, a, dot, [sp(first)[0], sp(first)[1]]); at(first, a, stopped ? sp(first)[0] : loose[0], stopped ? sp(first)[1] : loose[1]); hold(a, first);
  const spots = [[7, 5], [24, -22], [30, 26], [16, 14]], pts = [[56, -17], [58, 17]]; let fi = 0, di = 0, side = r() < .5 ? 1 : -1; const end0 = new Map();
  for (const p of me) { let g; if (p === s) g = [u, v]; else if (p.role === 'D') g = pts[di++ % 2]; else { do g = spots[fi++ % 4]; while (fi < 6 && Math.hypot(g[0] - u, g[1] * side - v) < 13); g = [g[0], g[1] * side]; } if (p !== s && u > 60) g = [g[0] + u - 40, g[1]]; end0.set(p, [X(o, Math.max(4, g[0] + (r() - .5) * 6)), Z(o, g[1] + (r() - .5) * 6)]); }
  const steps = ch.length; let cur = first, th = a; for (let n = 1; n < steps; n++) { const t1 = a + (ts - .45 - a) * n / steps + .15, p = ch[n], b = end0.get(cur), c = end0.get(p), y = .4 + .6 * n / steps, pa = [loose[0] + (b[0] - loose[0]) * y, loose[1] + (b[1] - loose[1]) * y]; at(cur, t1, ...pa); const pb2 = [c[0] - D[o] * Math.max(0, (steps - n) * 12 - 8), c[1] + (r() - .5) * 8]; at(p, t1 + .32, ...pb2); f.pk[f.pk.length - 1].t1 = t1; fly(t1, t1 + .32, pa, pb2); hold(t1 + .32, p); f.who.push([th, cur]); cur = p; th = t1 + .32; }
  f.who.push([th, s]); at(s, ts - .12, sx - D[o] * 1.5, sz); at(s, ts, sx, sz); f.shot = ts;
  for (const p of me) if (p !== s) { const g = end0.get(p); if (sp(p)[0] !== g[0]) at(p, Math.max(ts - .1, p.w[p.w.length - 1][0] + .4), ...g); }
  const left = op.slice(), blk = k === 'B' ? by(r0[0]) : null; const cover = [s, ...me.filter(p => p !== s)]; if (blk) { left.splice(left.indexOf(blk), 1); at(blk, ts, sx + (goalX - sx) * .22, sz + (42.5 - sz) * .22); }
  for (const p of cover) { if (p === s && blk) continue; if (!left.length) break; const g = end0.get(p), d = left.sort((x, y) => dist(sp(x), g) - dist(sp(y), g)).shift(), w = p === s ? k === 'G' ? .3 : .22 : .3, off = p === s && k === 'G' ? 7 : 3; at(d, ts * .6, (sp(d)[0] + goalX) / 2, (sp(d)[1] + 42.5) / 2 + (r() - .5) * 14); at(d, ts, g[0] + (goalX - g[0]) * w + D[o] * 1, g[1] + (42.5 - g[1]) * w + (r() < .5 ? -off : off)); }
  end(ts, [sx, sz]); return f;
  /* the shot itself and what becomes of it */
  function end(ts, a) {
    const gx = X(o, 0), g = net[q], hi = 1 + r() * 3, side = r() < .5 ? -1 : 1, t1 = ts + Math.max(.16, dist(a, [gx, 42.5]) / 130); f.pk[f.pk.length - 1].t1 = ts;
    if (k === 'G' || so && r0[0]) { const z = 42.5 + side * 2.6; fly(ts, t1, a, [X(o, -1.8), z], hi); fly(t1, 1e9, [X(o, -1.8), z], [X(o, -1.8), z]); f.goal = t1; f.sv = [t1, -side * 2]; for (const p of me) at(p, t1 + 1.5, sxz(p)[0], sxz(p)[1]); f.T = t1 + (so ? .5 : 1.1); }
    else if (k === 'M') { const z = 42.5 + side * (6 + r() * 5); fly(ts, t1 + .05, a, [X(o, -10), z], hi + 1); fly(t1 + .05, t1 + 1, [X(o, -10), z], [X(o, 12), side > 0 ? 78 : 7]); f.sv = [t1, side * 2]; f.T = t1 + .6; }
    else if (k === 'B') { const b = by(r0[0]) || op[0], m = sp(b); fly(ts, ts + .14, a, [m[0], m[1]]); fly(ts + .14, ts + 1, [m[0], m[1]], [m[0] - D[o] * 24, m[1] + side * 20]); f.who.push([ts + .1, b]); f.T = ts + .75; }
    else { const z = 42.5 + side * 1.6; fly(ts, t1, a, [X(o, 3), z], hi); f.sv = [t1, side * 1.6]; if (g) f.who.push([t1, g]); if (r0[0] || so) { if (g) { fly(t1, 1e9, [X(o, 3), z], [X(o, 3), z]); } f.T = t1 + .55; } else { fly(t1, t1 + .9, [X(o, 3), z], [X(o, 22), side > 0 ? 74 : 11]); f.T = t1 + .6; } }
    function sxz(p) { const n = me.indexOf(p) * 1.25; return [X(o, 14 + Math.cos(n) * 5), 42.5 + side * 24 + Math.sin(n) * 4]; }
  }
}
/* a player's place at time t, eased between the points on his path */
function now(p, t) { if (p.pre && t < 0) { const l = V && V.f && V.f.lead || .8, u = Math.max(0, Math.min(1, (t + l + .35) / l)), k = u * u * (3 - 2 * u); return [p.pre[0] + (p.w[0][1] - p.pre[0]) * k, p.pre[1] + (p.w[0][2] - p.pre[1]) * k]; }
  const w = p.w; if (t <= w[0][0]) return [w[0][1], w[0][2]]; for (let i = 1; i < w.length; i++) if (t < w[i][0]) { const a = w[i - 1], b = w[i], u = (t - a[0]) / (b[0] - a[0]), z = w[i - 2] || a, c = w[i + 1] || b, m = n => [(b[n] - z[n]) / 2 * (i > 1 ? 1 : .8), (c[n] - a[n]) / 2 * (i < w.length - 1 ? 1 : .6)], hm = n => { const [m0, m1] = m(n), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[n] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[n] + (u3 - u2) * m1; }; return [Math.max(2, Math.min(198, hm(1))), Math.max(2.5, Math.min(83, hm(2)))]; } const l = w[w.length - 1]; return [l[1], l[2]]; }
const face = (p, t) => { const a = now(p, t - .06), b = now(p, t + .06), dx = b[0] - a[0], dz = b[1] - a[1]; return [Math.hypot(dx, dz) / .12, dx, dz]; };
function puck(f) { let s = f.pk[0]; for (const x of f.pk) if (f.t >= x.t0) s = x; if (!s) return [100, 42.5, 0]; if (s.p) { const p = now(s.p, f.t), d = face(s.p, f.t), k = d[0] > 3 ? Math.sign(d[1]) : dir(s.p.t, f.e[0]); return [p[0] + k * 3, p[1] + .9 + Math.sin(f.t * 9) * .8, 0]; } const u = s.t1 > 1e8 ? 0 : Math.max(0, Math.min(1, (f.t - s.t0) / (s.t1 - s.t0))); return [s.a[0] + (s.b[0] - s.a[0]) * u, s.a[1] + (s.b[1] - s.a[1]) * u, s.y * Math.sin(Math.PI * Math.min(.8, u) * .9)]; }
const EDGE = (() => { const o = [], a = (cx, cz, s) => { for (let i = 0; i <= 10; i++) { const t = s + i * Math.PI / 20; o.push([cx + Math.cos(t) * 28, cz + Math.sin(t) * 28]); } }; a(172, 57, 0); a(28, 57, Math.PI / 2); a(28, 28, Math.PI); a(172, 28, Math.PI * 1.5); return o; })();
function draw() {
  const cv = V && g$('canvas'), C = V && V.C, f = V && V.f; if (!cv || !C || !f) return; const x = cv.getContext('2d'), {W, H} = C, M = V.M, hm = T(M.h), aw = T(M.a), fx = V.fx, B = puck(f), p2 = (a, b, c) => pt(C, a, b, c);
  const poly = (l, c, y) => { x.fillStyle = c; x.beginPath(); l.forEach((p, i) => { const s = p2(p[0], p[1], p[2] != null ? p[2] : y); if (i) x.lineTo(s[0], s[1]); else x.moveTo(s[0], s[1]); }); x.closePath(); x.fill(); }, line = (x1, z1, x2, z2, w, c, y) => { const a = p2(x1, z1, y), b = p2(x2, z2, y); x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); };
  const ring = (cx, cz, r, c, w, a0, a1) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); for (let i = 0; i <= 28; i++) { const t = (a0 || 0) + ((a1 == null ? Math.PI * 2 : a1) - (a0 || 0)) * i / 28, s = p2(cx + Math.cos(t) * r, cz + Math.sin(t) * r); if (i) x.lineTo(s[0], s[1]); else x.moveTo(s[0], s[1]); } x.stroke(); };
  x.setTransform(V.r, 0, 0, V.r, 0, 0); x.fillStyle = '#131b26'; x.fillRect(0, 0, W, H);
  if (!C.crowd) { const c = C.crowd = document.createElement('canvas'), r = rng('crowd'), cl = [UI.lift(hm[4]), UI.lift(hm[4]), UI.lift(hm[5]), '#c9d2dd', '#5a6675', UI.lift(aw[4])]; c.width = Math.ceil(W * 1.7); c.height = Math.ceil(C.top); const k = c.getContext('2d'); k.fillStyle = '#0c1118'; k.fillRect(0, 0, c.width, c.height); for (let yy = 4; yy < c.height; yy += 6) for (let xx = 0; xx < c.width; xx += 6) { if (r() < .18) continue; k.globalAlpha = .34 + .55 * yy / c.height * r(); k.fillStyle = cl[Math.floor(r() * cl.length)]; k.beginPath(); k.arc(xx + r() * 3, yy + r() * 2, 1.9, 0, 7); k.fill(); } }
  x.drawImage(C.crowd, -W * .35 - (C.x - 100) * .9, 0); if (fx.cheer > 0) for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(255,255,255,${.75 * Math.random()})`; x.beginPath(); x.arc(Math.random() * W, Math.random() * (C.top - 14), 1.6, 0, 7); x.fill(); }
  /* far boards, then the ice */
  const back = EDGE.filter(p => p[1] <= 57).sort((a, b) => a[0] - b[0] || b[1] - a[1]), wall = EDGE.slice(20, 44); for (let i = 0; i < wall.length - 1; i++) { const a = wall[i], b = wall[i + 1]; poly([[...a, 9], [...b, 9], [...b, 3.6], [...a, 3.6]], 'rgba(170,205,230,.10)'); poly([[...a, 3.6], [...b, 3.6], [...b, 0], [...a, 0]], '#f2f5f8'); poly([[...a, 3.9], [...b, 3.9], [...b, 3.4], [...a, 3.4]], hm[4]); poly([[...a, .8], [...b, .8], [...b, 0], [...a, 0]], '#e9c33c'); }
  poly(EDGE, '#e8f1f7'); x.save(); x.beginPath(); EDGE.forEach((p, i) => { const s = p2(p[0], p[1]); if (i) x.lineTo(s[0], s[1]); else x.moveTo(s[0], s[1]); }); x.clip();
  for (let i = 0; i < 10; i++) poly([[i * 20, 0], [i * 20 + 10, 0], [i * 20 + 10, 85], [i * 20, 85]], 'rgba(190,215,232,.28)');
  poly([[74.5, 0], [75.5, 0], [75.5, 85], [74.5, 85]], '#2b62b8'); poly([[124.5, 0], [125.5, 0], [125.5, 85], [124.5, 85]], '#2b62b8'); poly([[99.5, 0], [100.5, 0], [100.5, 85], [99.5, 85]], '#c8203a'); line(11, 0, 11, 85, 1.6, '#c8203a'); line(189, 0, 189, 85, 1.6, '#c8203a'); ring(100, 42.5, 15, '#2b62b8', 1.6);
  if (C.logo) { const a = p2(100, 42.5), b = p2(101, 42.5), t = p2(100, 41.5); x.save(); x.transform(b[0] - a[0], 0, 0, a[1] - t[1], a[0], a[1]); x.globalAlpha = .8; x.drawImage(C.logo, -13, -8.7, 26, 17.4); x.restore(); }
  for (const cx of [31, 169]) for (const cz of [20.5, 64.5]) { ring(cx, cz, 15, 'rgba(200,32,58,.75)', 1.4); ring(cx, cz, .9, '#c8203a', 2.4); } for (const cx of [80, 120]) for (const cz of [20.5, 64.5]) ring(cx, cz, .9, '#c8203a', 2.4);
  for (const s of [1, -1]) { const gx = s > 0 ? 11 : 189, l = []; for (let i = 0; i <= 14; i++) { const t = -Math.PI / 2 + Math.PI * i / 14; l.push([gx + s * Math.cos(t) * 6, 42.5 + Math.sin(t) * 6]); } poly(l, '#a9d3f2'); } x.restore();
  const netAt = s => { const gx = s > 0 ? 189 : 11, b = gx + s * 4.4, c = '#d2243c', lit = f.goal && f.t >= f.goal && dir(f.e[3], f.e[0]) === s; const m = 'rgba(96,116,138,.34)'; poly([[b, 38, 0], [b, 47, 0], [b, 47, 4.8], [b, 38, 4.8]], m); poly([[gx, 38, 5.6], [gx, 47, 5.6], [b, 47, 4.8], [b, 38, 4.8]], 'rgba(96,116,138,.22)'); poly([[gx, 38, 0], [gx, 38, 5.6], [b, 38, 4.8], [b, 38, 0]], m); poly([[gx, 47, 0], [gx, 47, 5.6], [b, 47, 4.8], [b, 47, 0]], 'rgba(96,116,138,.2)'); line(b, 38, b, 47, 1.6, c); line(gx, 38, b, 38, 1.6, c); line(gx, 47, b, 47, 1.6, c); for (const z of [38, 47]) { const a = p2(gx, z, 0), t = p2(gx, z, 5.6); x.strokeStyle = c; x.lineWidth = 2.6; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(t[0], t[1]); x.stroke(); } line(gx, 38, gx, 47, 2.6, c, 5.6); if (lit) { const a = p2(s > 0 ? 200.5 : -.5, 42.5, 11), k = .5 + .5 * Math.sin(fx.t * 16); const g = x.createRadialGradient(a[0], a[1], 1, a[0], a[1], 46); g.addColorStop(0, `rgba(255,50,50,${.55 + .4 * k})`); g.addColorStop(1, 'rgba(255,40,40,0)'); x.fillStyle = g; x.fillRect(a[0] - 46, a[1] - 46, 92, 92); } };
  let cur = null; for (const w of f.who) if (f.t >= w[0]) cur = w[1]; const L = f.P.map(p => { let a = now(p, f.t), d = face(p, f.t); if (p.gk) { const s = p.w[0][1] > 100 ? 1 : -1, gx = s > 0 ? 189 : 11, dx = B[0] - gx, dz = B[1] - 42.5, n = Math.hypot(dx, dz) || 1, r = Math.abs(dx) < 75 ? 5 : 3; let z = 42.5 + dz / n * r * .8; if (f.sv && f.t > f.sv[0] - .15 && dir(f.e[3], f.e[0]) === s) z = z + (42.5 + f.sv[1] - z) * Math.min(1, (f.t - f.sv[0] + .15) / .15); a = [gx - s * Math.max(2.4, Math.abs(dx) / n * r), z]; d = [0, -s, 0]; } p.x = a[0]; p.z = a[1]; p.v = d; return p; }).sort((a, b) => a.z - b.z);
  let nd = [0, 0]; const nets = z => { for (const j of [0, 1]) if (!nd[j] && z > 42.5) { nd[j] = 1; netAt(j ? 1 : -1); } };
  for (const p of L) { nets(p.z); man(p); } nets(99);
  function man(p) {
    const s = p2(p.x, p.z), k = s[2] * (p.gk ? 2.7 : 2.45); if (s[0] < -40 || s[0] > W + 40) return; const home = p.t === 0, t = home ? hm : aw, j = home ? t[4] : '#f4f6f9', tr = home ? t[5] : t[4], fc = p.v[0] > 2 ? Math.sign(p.v[1]) || 1 : p.gk ? p.v[1] : dir(p.t, f.e[0]), mv = p.v[0] > 4, sw = mv ? Math.sin(f.t * 9 + p.a) * k * .5 : k * .28, lean = mv ? fc * k * .22 : 0, fall = f.hit && f.hit[1] === p && f.t > f.hit[0];
    x.fillStyle = 'rgba(20,40,60,.25)'; x.beginPath(); x.ellipse(s[0], s[1], k * .85, k * .24, 0, 0, 7); x.fill(); if (cur === p) { x.strokeStyle = '#0b1624'; x.lineWidth = 3.4; x.beginPath(); x.ellipse(s[0], s[1], k * 1.15, k * .4, 0, 0, 7); x.stroke(); x.strokeStyle = '#ffd21f'; x.lineWidth = 1.8; x.stroke(); }
    x.save(); if (fall) { x.translate(s[0], s[1] - k * .3); x.rotate(1.3 * Math.min(1, (f.t - f.hit[0]) * 4) * -fc); x.translate(-s[0], -s[1] + k * .5); } x.lineCap = 'round'; const hip = s[1] - k * 1.05, sh = s[1] - k * 1.95;
    x.strokeStyle = home ? '#141b26' : t[4]; x.lineWidth = k * (p.gk ? .52 : .34); x.beginPath(); if (p.gk) { x.moveTo(s[0] - k * .15, hip); x.lineTo(s[0] - k * .42, s[1] - k * .1); x.moveTo(s[0] + k * .15, hip); x.lineTo(s[0] + k * .42, s[1] - k * .1); x.strokeStyle = '#f4f6f9'; } else { x.moveTo(s[0], hip); x.lineTo(s[0] - sw - lean * .4, s[1] - k * .08); x.moveTo(s[0], hip); x.lineTo(s[0] + sw - lean * .4, s[1] - k * .08); } x.stroke();
    x.strokeStyle = '#c98f4e'; x.lineWidth = Math.max(1.4, k * .11); x.beginPath(); x.moveTo(s[0] + fc * k * .15, sh + k * .45); x.lineTo(s[0] + fc * k * 1.15, s[1] - k * .02); x.lineTo(s[0] + fc * k * (p.gk ? 1.3 : 1.5), s[1] - k * .02); x.stroke();
    x.fillStyle = j; x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = .9; x.beginPath(); x.ellipse(s[0] + lean, s[1] - k * 1.45, k * (p.gk ? .72 : .55), k * .68, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = tr; x.fillRect(s[0] + lean - k * .47, s[1] - k * 1.12, k * .94, k * .15);
    const no = P(p.id) && P(p.id).no; if (no && k > 11 && !fall) { x.fillStyle = home ? ink(t[4]) : '#101820'; x.font = `700 ${k * .72}px "Barlow Condensed","Arial Narrow",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(no, s[0] + lean, s[1] - k * 1.5); }
    x.fillStyle = home ? tr : j; x.beginPath(); x.arc(s[0] + lean * 1.6, s[1] - k * 2.3, k * .36, 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,.55)'; x.stroke(); x.restore();
    if (f.arm && f.t > f.arm && p === cur) { x.fillStyle = '#ff7a1a'; x.fillRect(s[0] - 4, s[1] - k * 3.1, 8, 6); }
  }
  const b0 = p2(B[0], B[1], B[2] + .3), g0 = p2(B[0], B[1]); if (f.shot && f.t > f.shot && f.t < f.shot + .5) { const o = f.t, k = f.pk; f.t = Math.max(f.shot, o - .09); const c = puck(f), a = p2(c[0], c[1], c[2] + .3); f.t = o; x.strokeStyle = 'rgba(15,25,38,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b0[0], b0[1]); x.stroke(); } if (B[2] > .4) { x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(g0[0], g0[1], 3, 1.4, 0, 0, 7); x.fill(); } x.fillStyle = '#05080c'; x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 1; x.beginPath(); x.ellipse(b0[0], b0[1], Math.max(3.4, b0[2] * .55), Math.max(2.1, b0[2] * .33), 0, 0, 7); x.fill(); x.stroke();
  /* near boards sit in front of everyone */
  const nb = EDGE.slice(0, 22); for (let i = 0; i < nb.length - 1; i++) poly([[...nb[i], 1.4], [...nb[i + 1], 1.4], [...nb[i + 1], -1], [...nb[i], -1]], 'rgba(242,245,248,.92)'); for (let i = 0; i < nb.length - 1; i++) poly([[...nb[i], 1.7], [...nb[i + 1], 1.7], [...nb[i + 1], 1.3], [...nb[i], 1.3]], hm[4]);
  if (cur) { const a = p2(cur.x, cur.z, 0), t = last(cur.id), y = a[1] - a[2] * 2.45 * 2.75 - 9; x.font = `700 ${W < 520 ? 14 : 16}px "Barlow Condensed","Arial Narrow",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText(t).width + 12, lx = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, a[0])); x.fillStyle = 'rgba(6,8,12,.86)'; x.beginPath(); if (x.roundRect) x.roundRect(lx - w / 2, y - 10, w, 19, 5); else x.rect(lx - w / 2, y - 10, w, 19); x.fill(); x.fillStyle = '#fff'; x.fillText(t, lx, y); }
  if (fx.conf > 0 && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const c = T(tm(fx.cs)), k = 1.8 - fx.conf, r = rng('conf'); for (let i = 0; i < 110; i++) { const a = r(), b = r(); x.fillStyle = [c[4], c[5], '#fff'][i % 3]; x.save(); x.translate(a * W + Math.sin(k * 4 + i) * 8, -20 + k * (H * .45 + b * H * .5) - b * 60); x.rotate(k * 6 + i); x.fillRect(-3, -2, 6, 4); x.restore(); } }
  tip();
}
/* point at a player, or tap him, to see who he is */
function tip() {
  const el = g$('.gd-nm'), rg = g$('.gd-rg'), f = V.f, C = V.C, cv = g$('canvas'); if (!el) return; let hit = null, bd = 1e9; if (PT) { const b = cv.getBoundingClientRect(), z = b.width / C.W, mx = (PT[0] - b.left) / z, my = (PT[1] - b.top) / z; for (const p of f.P) { const a = pt(C, p.x, p.z), k = a[2] * 2.45, dx = Math.abs(mx - a[0]), dy = Math.abs(my - (a[1] - k * 1.3)), d = dx + dy * .6; if (dx < Math.max(12, k * 1.05) && dy < Math.max(18, k * 1.7) && d < bd) { bd = d; hit = [p, a, k]; } } }
  el.hidden = rg.hidden = !hit; cv.style.cursor = hit ? 'help' : ''; if (!hit) return; const [p, a, k] = hit, q = P(p.id), t = tm(p.t), key = p.id + t; if (el.dataset.k !== key) { el.dataset.k = key; el.innerHTML = `<b>${h(nm(p.id))}</b> ${t} ${q ? `${pos[q.pos]}, ${G.show(q.ov)}` : ''}`; el.style.borderColor = UI.lift(T(t)[4]); }
  const w = el.offsetWidth / 2 + 4, y = a[1] - k * 2.9 - el.offsetHeight; el.style.left = Math.max(w, Math.min(C.W - w, a[0])) + 'px'; el.style.top = (y < 2 ? a[1] + k * .6 : y) + 'px'; rg.style.cssText = `left:${a[0]}px;top:${a[1]}px;width:${k * 2.5}px;height:${k * .9}px`;
}

/* ---------- buttons ---------- */
function fsBtn() { const b = g$('[data-gd=fs]'); if (!b) return; b.hidden = V.v !== 'live'; const t = V.fs ? 'Exit full screen' : 'Full screen'; b.setAttribute('aria-label', t); b.title = t; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${V.fs ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'}"/></svg>`; }
function fullS(on) { V.fs = on; $('#gd').classList.toggle('is-fs', on); const g = $('#gday'), d = document; if (on && g.requestFullscreen && !d.fullscreenElement) g.requestFullscreen().catch(() => {}); else if (!on && d.fullscreenElement) d.exitFullscreen().catch(() => {}); fsBtn(); size(); }
function act(a) {
  if (a === 'close') { if (V.v === 'live' && V.g) { V.play = false; btn(); leave(1); return; } if (V.v === 'live') { cancelAnimationFrame(V.raf); V.v = 'done'; V.act = null; V.i = V.M.E.length - 1; paint(); return; } close(); return; }
  if (a === 'stay') return leave(0); if (a === 'leave') { finish(); close(); return; } if (a === 'end') return finish(); if (a === 'full' || a === 'key') return run(a); if (a === 'fs') return fullS(!V.fs);
  if (a === 'play') { if (V.ask) { V.play = !V.play; btn(); return; } V.play = !V.play; V.one = 0; V.last = 0; if (V.play && !V.act && V.hold <= 0) go(); btn(); return; }
  if (a === 'back') { const j = V.act ? prev() : prev(); if (j < 0) return; V.play = false; V.one = 1; V.sh = -9; start(j); return; }
  if (V.ask) return; if (a === 'next') { if (V.act) V.i = V.act.i; V.act = null; V.hold = 0; V.sh = -9; const j = nextI(); if (j < 0) { bar(); chart(); pane(); askUp(); return; } V.one = V.play ? 0 : 1; start(j); bar(); pane(); return; }
  if (a === 'score') { if (V.act) V.i = V.act.i; V.act = null; V.hold = 0; V.sh = -9; for (;;) { const j = nextI(); if (j < 0) { bar(); chart(); pane(); askUp(); return; } if (j >= V.M.E.length) { finish(); return; } if (goalOf(V.M.E[j])) { V.one = V.play ? 0 : 1; start(j); pane(); return; } V.i = j; } }
}
function wire(d) {
  d.addEventListener('click', e => { const b = e.target.closest('button,[data-gdj]'); if (!V) return; if (!b) { const k = V.v === 'done' ? near(e) : -1; if (k >= 0) { run('full', k); V.play = true; V.one = 0; btn(); } return; } if (b.getAttribute('aria-disabled') === 'true') return; const x = b.dataset; if (x.gd) act(x.gd); else if (x.gds) { SP = +x.gds; keep('gm-gds', SP); d.querySelectorAll('[data-gds]').forEach(q => q.setAttribute('aria-pressed', +q.dataset.gds === SP)); } else if (x.gdt) { V.tab = x.gdt; d.querySelectorAll('[data-gdt]').forEach(q => q.setAttribute('aria-pressed', q === b)); pane(); g$('.gd-p').scrollTop = 0; } else if (x.gdcm) setMode(x.gdcm); else if (x.gdc) choose(x.gdc); else if (x.gdj) { if (V.ask) return; V.back = V.v; run(null, +x.gdj); if (innerWidth < 900) g$('.gd-m').scrollTop = 0; } });
  d.addEventListener('change', e => { if (e.target.matches('[data-gdh]')) V.mode = e.target.checked ? 'key' : 'full'; });
  for (const n of ['pointermove', 'pointerdown']) d.addEventListener(n, e => { if (!V) return; if (V.v === 'live') { const on = e.target.tagName === 'CANVAS'; if (on || PT) { PT = on ? [e.clientX, e.clientY] : null; V.dirty = 1; if (!V.play) draw(); } } const w = g$('.gd-wc'); if (!w) return; const k = near(e), hr = w.querySelector('.gd-hr'), tt = w.querySelector('.gd-tt'); hr.hidden = tt.hidden = k < 0; if (k < 0) return; const a = V.cx[k + 1], v = chance(V.M, k), sc = score(V.M, k), ev = V.M.E[k], l = v >= .5 ? 0 : 1; hr.style.left = a[0] / 6 + '%'; tt.style.left = Math.max(12, Math.min(88, a[0] / 6)) + '%'; tt.textContent = `${pn(ev[0])} ${clk(plen(V.M, ev[0]) - ev[1])} · ${V.M.a} ${sc[1]}, ${V.M.h} ${sc[0]} · ${tm(l)} ${Math.round(100 * (l ? 1 - v : v))}%`; });
  d.addEventListener('pointerleave', e => { if (PT && e.pointerType !== 'touch') { PT = null; if (V && V.v === 'live') tip(); } });
  document.addEventListener('keydown', e => { if (!V || d.hidden) return; if (e.key === 'Escape') { e.preventDefault(); if (g$('.gd-lv')) leave(0); else if (V.fs) fullS(false); else act('close'); } if (e.key === 'Tab') { const l = [...d.querySelectorAll('button,input,[tabindex="0"]')].filter(b => b.offsetParent); if (!l.length) return; const f = l[0], z = l[l.length - 1]; if (e.shiftKey && document.activeElement === f) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); f.focus(); } } });
  document.addEventListener('fullscreenchange', () => { if (V && !document.fullscreenElement && V.fs) fullS(false); else size(); }); addEventListener('resize', size);
}
window.NHLLIVE = {mine: openMine, box: openBox, get open() { return !!V; }, get V() { return V; }, words, score, best, shape: b => { const M = shape(b); return M; }, resume() { const l = G.S && G.S.live; if (l && l.n && !V) openMine(); }};
})();
