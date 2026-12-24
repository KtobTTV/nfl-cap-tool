/* The rest of the My GM screen that is about time passing and who plays where:
   the season page and its weekly summary, the draggable depth chart on a rink, and the cap space chart. */
(function () {
'use strict';
const G = window.NHLGM, P = G.P, $ = s => document.querySelector(s), h = s => NHLUI.h(s), S = () => G.S, T = t => G.D.teams[t], U = () => G.S.user;
const logo = (t, s) => NHLUI.logo(t, s), dstr = d => NHLUI.dstr(d), btn = (...a) => NHLUI.btn(...a), pn = (...a) => NHLUI.pn(...a), ov = v => NHLUI.ov(v), POS = {C: 'C', L: 'LW', R: 'RW', D: 'D', G: 'G'};
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const wk = d => Math.floor(d / 7), weeks = () => wk(S().sched[S().sched.length - 1][0]) + 1, calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms));
const day3 = d => G.dayDate(d).toLocaleDateString('en-US', {weekday: 'short', timeZone: 'UTC'}), dates = w => `${dstr(w * 7)} to ${dstr(w * 7 + 6)}`;
const mine = g => G.T(g[1]) === U() || G.T(g[2]) === U(), games = () => S().sched.filter(mine), won = b => (b.h === U()) === (b.hs > b.as), oppo = b => b.h === U() ? b.a : b.h, rec = r => r.slice(0, 3).join('-');
const gameOf = g => ({a: G.T(g[1]), h: G.T(g[2]), as: g[3], hs: g[4], ot: g[5]}), ext = o => o === 2 ? ' SO' : o ? ' OT' : '', scr = b => `${Math.max(b.as, b.hs)}–${Math.min(b.as, b.hs)}${ext(b.ot)}`;

/* ---------- weeks ---------- */
const snap = () => { const u = U(), t = G.table(x => G.div(x) === G.div(u)); return {y: S().year, w: wk(S().day), r: [...G.rec(u)], p: G.pts(u), dv: t, cf: G.table(x => G.conf(x) === G.conf(u)).indexOf(u) + 1, pw: G.powerRank().indexOf(u) + 1}; };
/* where things stood when the week began */
function mark() { const s = S(); if (s.phase === 'season' && (!s.w0 || s.w0.y !== s.year || s.w0.w !== wk(s.day))) s.w0 = snap(); }
/* has the calendar moved past the week we were in? */
function rolled() { const s = S(), b = s.w0; if (!b || b.y !== s.year || (s.phase === 'season' && wk(s.day) <= b.w)) return false; s.w1 = {y: b.y, w: b.w, b, a: snap()}; if (s.phase === 'season') mark(); return true; }
const cell = (d, x) => `<li class="${x || ''}" data-d="${d}"><small>${day3(d)}</small><b>${dstr(d).replace(/^\S+ /, '')}</b><span></span></li>`;
function fill(d) {
  const li = $(`#dlg .wkd [data-d="${d}"]`); if (!li) return; const l = S().sched.filter(g => g[0] === d), g = l.find(mine), sp = li.querySelector('span'); li.classList.add('on');
  if (g && g.length > 3) { const b = gameOf(g), w = won(b); li.classList.add(w ? 'w' : 'l'); sp.innerHTML = `${logo(oppo(b), 26)}<em>${w ? 'W' : 'L'} ${scr(b)}</em>`; } else sp.innerHTML = `<em class="mut">${l.length ? many(l.length, 'game') : 'No games'}</em>`;
}
let quick = false;
/* play out the week one day at a time where you can see it, then show what happened */
async function advance() {
  const s = S(); if (G.blocked().length) { NHLUI.render(); return; } mark(); const w = wk(s.day), y = s.year, calls = s.inbox.length; quick = calm(); NHLUI.busy(true);
  NHLUI.open(`<div class="wkh"><p>${G.seasonName(y)}</p><h2 id="dlg-t">Week ${w + 1}</h2><p>${dates(w)}</p></div><ol class="wkd">${[0, 1, 2, 3, 4, 5, 6].map(i => cell(w * 7 + i)).join('')}</ol><p class="wkr"><b>${rec(G.rec(U()))}</b></p>`, 'week');
  for (let d = w * 7; d < s.day; d++) fill(d); $('#dlg').addEventListener('click', () => { quick = true; }, {once: true}); if (!quick) await wait(350);
  let stop = ''; try { while (s.phase === 'season' && wk(s.day) === w) { const bad = G.blocked(); if (bad.length) { stop = bad[0].x; break; } const d = s.day; G.simDay(); fill(d); const r = $('#dlg .wkr b'); if (r) r.textContent = rec(G.rec(U())); await wait(quick ? 0 : 210); } if (!quick) await wait(450); } catch (e) { console.error(e); stop = 'Something went wrong and the week stopped there.'; }
  NHLUI.busy(false); const ok = !stop && rolled(); NHLUI.home(); if (!ok) { if ($('#dlg').open) $('#dlg').close(); if (stop) NHLUI.toast(stop, 1); return; } summary(s.inbox.length > calls);
}
/* who had the best week, from the box scores */
function stars(l) {
  const Q = {}, q = (id, t) => Q[id] || (Q[id] = {id, t, g: 0, a: 0, sv: 0, sa: 0, w: 0, v: 0}), out = [];
  for (const b of l) { if (!b.E) continue; const ga = [0, 0]; for (const e of b.E) if (e[2] === 'G') { const t = e[3] ? b.a : b.h; q(e[4], t).g++; e[5].slice(2).forEach(x => q(x, t).a++); if (!e[5][1]) ga[1 - e[3]]++; } [[b.gh, b.h, 0, b.hs > b.as], [b.ga, b.a, 1, b.as > b.hs]].forEach(([id, t, i, w]) => { if (!id) return; const x = q(id, t); x.sa += b.sa[i]; x.sv += b.sa[i] - ga[i]; x.w += w ? 1 : 0; }); }
  for (const x of Object.values(Q)) if (P(x.id)) { x.v = x.g * 1.35 + x.a + (x.sa ? (x.sv - x.sa * .885) * .55 + x.w * .9 : 0); x.tx = x.sa ? `${many(x.w, 'win')}, ${(x.sv / x.sa).toFixed(3).replace(/^0/, '')} save percentage` : [x.g && many(x.g, 'goal'), x.a && many(x.a, 'assist')].filter(Boolean).join(', '); out.push(x); }
  return out.sort((a, b) => b.v - a.v);
}
const boxes = f => { const s = S(); return [...s.boxes.map((b, i) => ['box', i, b]), ...(s.wk || []).map((b, i) => ['wbox', i, b])].filter(x => x[2].y === s.year && f(x[2])).sort((a, b) => a[2].d - b[2].d); };
const tile = ([k, i, b]) => `<button class="gt${b.a === U() || b.h === U() ? ' me' : ''}" data-act="${k}" data-v="${i}" aria-label="${h(T(b.a)[1])} ${b.as}, ${h(T(b.h)[1])} ${b.hs}. Box score"><span class="${b.as < b.hs ? 'mut' : ''}">${logo(b.a, 22)}${b.a}<b>${b.as}</b></span><span class="${b.hs < b.as ? 'mut' : ''}">${logo(b.h, 22)}${b.h}<b>${b.hs}</b></span><small>Box score${ext(b.ot) ? ',' + ext(b.ot) : ''}</small></button>`;
const byDay = l => { const o = {}; l.forEach(x => (o[x[2].d] = o[x[2].d] || []).push(x)); return Object.entries(o).map(([d, a]) => `<h4>${day3(+d)}, ${dstr(+d)}</h4><div class="gts">${a.map(tile).join('')}</div>`).join(''); };
const isHurt = n => / is out /.test(n[4]), isMove = n => !isHurt(n) && !/healthy again|trade deadline passes|season begins|regular season ends|^Awards|You take over|Opening night/.test(n[4]);
function newsLi(l, empty) { return `<ul class="l">${l.map(n => `<li>${n[5][0] && T(n[5][0]) ? logo(n[5][0]) : ''}<span class="g">${h(n[4])}</span></li>`).join('') || `<li class="mut">${empty}</li>`}</ul>`; }
function summary(call) {
  const s = S(), x = s.w1; if (!x || x.y !== s.year) return; const {w, a, b} = x, u = U(), inW = d => wk(d) === w, all = boxes(q => !q.po && inW(q.d)), my = all.filter(q => q[0] === 'box'), d = [0, 1, 2].map(i => a.r[i] - b.r[i]), N = s.news.filter(n => n[0] === s.year && n[2] === 'season' && inW(n[1])), yours = n => n[5].includes(u);
  const played = games().filter(g => inW(g[0]) && g.length > 3).length, st = stars(all.map(q => q[2])), top = st.slice(0, 3), me = st.filter(q => q.t === u)[0], pos = l => l.indexOf(u) + 1, mv = pos(b.dv) - pos(a.dv), over = s.phase !== 'season', nx = games().filter(g => g.length < 4 && wk(g[0]) === w + 1), hot = N.filter(isHurt).sort((p, q) => yours(q) - yours(p)), back = N.filter(n => /healthy again/.test(n[4])), mo = N.filter(isMove).sort((p, q) => yours(q) - yours(p));
  const li = (q, g) => `<li>${logo(q.t, 34)}<span class="g">${P(q.id) ? pn(P(q.id)) : ''}<small>${POS[P(q.id).pos]}, ${q.tx}</small></span>${g || ''}</li>`, chg = (p, q) => q === p ? '<small class="mut">no change</small>' : `<small class="${q < p ? 'good' : 'bad'}">${q < p ? '▲' : '▼'} ${Math.abs(p - q)}</small>`;
  NHLUI.open(`<div class="wkh"><button class="close" data-act="close" aria-label="Close">×</button><p>${dates(w)}</p><h2 id="dlg-t">${over ? 'The regular season is over' : `Week ${w + 1} is done`}</h2><p>${played ? `You went <b>${d.join('-')}</b> this week` : 'You had the week off'}</p></div>
  <ol class="wkd still">${[0, 1, 2, 3, 4, 5, 6].map(i => cell(w * 7 + i)).join('')}</ol>
  <dl class="wkf"><div><dt>Record</dt><dd>${rec(a.r)}</dd><small class="mut">${many(a.p, 'point')}</small></div><div><dt>${G.DIVS[G.div(u)]}</dt><dd>${ord(pos(a.dv))}</dd>${chg(pos(b.dv), pos(a.dv))}</div><div><dt>Conference</dt><dd>${ord(a.cf)}</dd>${chg(b.cf, a.cf)}</div><div><dt>Strength</dt><dd>${ord(a.pw)}</dd>${chg(b.pw, a.pw)}</div></dl>
  ${call ? `<div class="card row sp"><span><b>A team wants to trade with you.</b></span>${btn('tab', 'See the offer', {d: {v: 'trade'}})}</div>` : ''}
  ${my.length ? `<section><h3>Your games</h3><ul class="l">${my.map(([k, i, g]) => { const w = won(g), e = stars([g]).filter(q => q.t === u)[0]; return `<li>${logo(oppo(g), 34)}<span class="g"><b class="${w ? 'good' : 'bad'}">${w ? 'Beat' : 'Lost to'} ${h(T(oppo(g))[1])} ${scr(g)}</b><small>${day3(g.d)}, ${g.h === u ? 'home' : 'away'}${e ? `. Best: ${h(P(e.id).n)}, ${e.tx}` : ''}</small></span>${btn(k, 'Box score', {c: 'sm', d: {v: i}})}</li>`; }).join('')}</ul></section>` : ''}
  <div class="half"><section><h3>Injuries</h3>${newsLi([...hot, ...back].slice(0, 8), 'No big injuries this week.')}</section><section><h3>Signings, trades and call-ups</h3>${newsLi(mo.slice(0, 8), 'A quiet week.')}</section></div>
  <div class="half"><section><h3>Stars of the week</h3><ul class="l">${top.map(q => li(q)).join('')}${me && !top.includes(me) ? li(me, '<span class="tag">Your best</span>') : ''}</ul></section><section><h3>${over ? 'What comes next' : `Week ${w + 2}`}</h3>${over ? `<p>${s.madePO.includes(u) ? 'You are in the playoffs.' : 'You missed the playoffs.'}</p>` : `<ul class="l">${nx.map(g => { const hm = G.T(g[2]) === u, o = G.T(hm ? g[1] : g[2]); return `<li>${logo(o, 34)}<span class="g">${hm ? 'vs' : 'at'} ${h(T(o)[1])}<small>${day3(g[0])}, ${dstr(g[0])} · ${rec(G.rec(o))}</small></span><b class="num">${Math.round(100 * (hm ? G.winProb(o, u) : 1 - G.winProb(u, o)))}%</b></li>`; }).join('') || '<li class="mut">You have the week off.</li>'}</ul>${nx.length ? '<p class="mut">Your chance to win each game.</p>' : ''}`}</section></div>
  <details class="wka"><summary>Every score from the week <span class="mut">${many(all.length, 'game')}</span></summary>${byDay(all)}</details>
  <div class="wkb">${btn('close', over ? 'On to the playoffs' : `Start week ${w + 2}`, {c: 'pri'})}</div>`, 'week'); for (let i = 0; i < 7; i++) fill(w * 7 + i);
}
/* a finished playoff round */
function round(r) {
  const s = S(), l = s.po.s[r], u = U(), bx = boxes(b => b.po); if (!l) return;
  NHLUI.open(`<div class="wkh"><button class="close" data-act="close" aria-label="Close">×</button><p>${G.seasonName(s.year)} playoffs</p><h2 id="dlg-t">${s.cup && r === 3 ? h(G.tn(s.cup)) + ' win the Cup' : `${G.ROUNDS[r]} is done`}</h2></div><div class="rds">${l.map(m => { const w = m.w[0] === 4 ? 0 : 1, t = [m.a, m.z], g = bx.filter(x => t.includes(x[2].a) && t.includes(x[2].h)); return `<section class="card${t.includes(u) ? ' me' : ''}"><h3>${logo(t[w], 34)} ${h(T(t[w])[1])} beat ${h(T(t[1 - w])[1])} ${m.w[w]}–${m.w[1 - w]}</h3><div class="gts">${g.map(tile).join('')}</div></section>`; }).join('')}</div><div class="wkb">${btn('close', s.cup ? 'Close' : `Start the ${G.ROUNDS[r + 1].toLowerCase()}`, {c: 'pri'})}</div>`, 'week');
}
const lastNight = () => { const l = boxes(b => b.po), d = l.length ? l[l.length - 1][2].d : 0, t = l.filter(x => x[2].d === d); return t.length ? `<section><h2>Latest games</h2><div class="gts">${t.map(tile).join('')}</div></section>` : ''; };
const scores = () => { const l = boxes(b => !b.po === (S().phase === 'season')), w = l.length ? wk(l[l.length - 1][2].d) : 0; return l.length ? `${S().phase === 'season' ? `<h3>Week ${w + 1}</h3>` : ''}${byDay(S().phase === 'season' ? l.filter(x => wk(x[2].d) === w).reverse() : l.slice().reverse())}` : '<p class="mut">No games to show yet.</p>'; };

/* ---------- the top of the season page ---------- */
function strip() {
  const nx = G.nextGame(), u = U(); return `<div class="wks" tabindex="0" role="region" aria-label="Your schedule">${games().map(g => { const hm = G.T(g[2]) === u, o = G.T(hm ? g[1] : g[2]), pl = g.length > 3, w = pl && won(gameOf(g)), i = pl ? S().boxes.findIndex(b => !b.po && b.y === S().year && b.d === g[0]) : -1, in_ = `<small>${dstr(g[0])}</small><b>${hm ? '' : '@'}${o}</b><span>${pl ? `${w ? 'W' : 'L'} ${scr(gameOf(g))}` : ''}</span>`, c = `${pl ? w ? 'w' : 'l' : ''}${g === nx ? ' nx' : ''}`; return i >= 0 ? `<button class="${c}" data-act="box" data-v="${i}" aria-label="${w ? 'Won' : 'Lost'} ${scr(gameOf(g))} ${hm ? 'against' : 'at'} ${h(T(o)[1])}, ${dstr(g[0])}. Box score">${in_}</button>` : `<div class="${c}">${in_}</div>`; }).join('')}</div>`;
}
function top() {
  const s = S(), u = U(), b = s.box && s.box.y === s.year && !s.box.po ? s.box : null, g = G.nextGame(), hm = g && G.T(g[2]) === u, o = g && G.T(hm ? g[1] : g[2]), w = wk(s.day), l = b && b.E ? stars([b]).filter(x => x.t === u).slice(0, 4) : [], dv = G.table(t => G.div(t) === G.div(u)).indexOf(u) + 1, left = games().filter(x => x.length < 4 && wk(x[0]) === w).length;
  return `${strip()}<section class="wkt"><div class="row sp"><div><h2>Week ${w + 1} <small>of ${weeks()}</small></h2><p class="mut">${dates(w)} · <b style="color:var(--text)">${rec(G.rec(u))}</b>, ${ord(dv)} in the ${G.DIVS[G.div(u)]} · ${left ? many(left, 'game') + ' left this week' : 'no games left this week'}</p></div><div class="row">${s.w1 && s.w1.y === s.year ? btn('wsum', `Week ${s.w1.w + 1} summary`) : ''}${s.day <= G.R.deadline ? btn('play', 'To the deadline', {d: {v: 'dead'}}) : ''}${btn('play', 'Finish the regular season', {d: {v: 'end'}})}</div></div>
  <div class="wkg">${b ? `<div><small>Last game, ${dstr(b.d)}</small><p>${logo(oppo(b), 40)}<b class="${won(b) ? 'good' : 'bad'}">${won(b) ? 'Beat' : 'Lost to'} ${h(T(oppo(b))[1])} ${scr(b)}</b> ${btn('box', 'Box score', {c: 'sm', d: {v: s.boxes.indexOf(b)}})}</p></div>` : ''}${g ? `<div><small>Next game, ${day3(g[0])}, ${dstr(g[0])}</small><p>${logo(o, 40)}<b>${hm ? 'Home against' : 'At'} ${h(T(o)[1])}</b> <span class="mut">${Math.round(100 * (hm ? G.winProb(o, u) : 1 - G.winProb(u, o)))}% to win</span></p></div>` : ''}</div>
  ${l.length ? `<p><b>Best in that game:</b> ${l.map(x => `${pn(P(x.id))} <span class="mut">(${x.tx})</span>`).join(', ')}</p>` : ''}</section>`;
}
const show = () => { const e = $('.wks'), n = e && (e.querySelector('.nx') || e.lastElementChild); if (n) e.scrollLeft = n.offsetLeft - e.clientWidth / 2 + n.offsetWidth / 2; };

/* ---------- roster positions: how many you have and need ---------- */
const NEED = [['C', 4], ['L', 4], ['R', 4], ['D', 6], ['G', 2]], NAME = {C: 'Centers', L: 'Left wings', R: 'Right wings', D: 'Defense', G: 'Goalies'};
function have() {
  const y = G.planYear(), l = NHLUI.inFor(y), miss = NEED.map(([k, n]) => Math.max(0, n - l.filter(p => p.pos === k).length)), sum = miss.reduce((a, b) => a + b, 0);
  return `<section class="card hv"><h3>Players by position</h3>${NEED.map(([k, n], i) => { const c = l.filter(p => p.pos === k).length; return `<button data-act="need" data-v="${k}" class="${miss[i] ? 'low' : ''}"><span>${NAME[k]}</span><i><u style="width:${Math.min(100, c / (n + 2) * 100)}%"></u><s style="left:${n / (n + 2) * 100}%"></s></i><b>${c}<small> of ${n}</small></b><em>${miss[i] ? `Need ${miss[i]}` : 'Set'}</em></button>`; }).join('')}<p class="mut">${sum ? `You are ${many(sum, 'player')} short for ${G.seasonName(y)}. Others fill in out of position until you add ${sum > 1 ? 'them' : 'one'}` : `Every spot is filled for ${G.seasonName(y)}`}. Pick a position to shop for it.</p></section>`;
}

/* ---------- depth chart ---------- */
const shirt = x => `<svg class="djr" viewBox="0 0 60 48" aria-hidden="true"><path d="M20 3 6 9 1 30l9 3 3-9v22h34V24l3 9 9-3-5-21-14-6c-3 5-17 5-20 0z" fill="var(--c1)" stroke="var(--jl)" stroke-width="1.6"/><path d="M13 37h34v5H13zM2 25.5l9 3 1-4-9-3zM58 25.5l-9 3-1-4 9-3z" fill="var(--c2)"/><text x="30" y="27" text-anchor="middle" dominant-baseline="middle" fill="var(--i1)">${x}</text></svg>`;
const cash = p => { const v = G.hit(p); return v >= 1e6 ? G.$m(v) : '$' + Math.round(v / 1e3) + 'K'; };
function depth(sel) {
  const u = U(), L = G.lines(u), on = new Set([...L.F.flat(), ...L.D.flat(), ...L.G]), out = G.nhl(u).filter(p => !on.has(p.id)).sort((a, b) => !!a.inj - !!b.inj || b.ov - a.ov), s = G.strength(u);
  const tag = (id, slot, role, n) => { const p = P(id); if (!p) return `<button class="dtg none" data-act="slot" data-s="${slot}" aria-pressed="${sel === slot}"><b>Empty</b></button>`; const off = p.pos !== role && role !== 'D' && role !== 'G'; return `<button class="dtg" data-act="slot" data-s="${slot}" data-id="${id}" aria-pressed="${sel === slot}" aria-label="${h(p.n)}, ${n}, rated ${G.show(p.ov)}, ${cash(p)}"><b>${h(p.n.replace(/^\S+ /, ''))}</b><span><i>${G.show(p.ov)}</i>${off ? `<em>${POS[p.pos]}</em>` : ''}${cash(p)}</span></button>`; };
  const stack = (nm, role, l, cls) => `<div class="dst ${cls}">${shirt(nm)}${l.map(([id, sl], i) => tag(id, sl, role, `${nm}, ${['first', 'second', 'third', 'fourth'][i]} ${role === 'D' ? 'pair' : role === 'G' ? 'goalie' : 'line'}`)).join('')}</div>`, col = j => L.F.map((l, i) => [l[j], `F${i}${j}`]), dc = j => L.D.map((l, i) => [l[j], `D${i}${j}`]);
  const cur = sel && P(sel[0] === 'X' ? +sel.slice(1) : sel[0] === 'G' ? L.G[+sel[2]] : L[sel[0]][+sel[1]][+sel[2]]);
  return `<div class="row sp" style="margin-bottom:10px"><p class="mut" style="flex:1 1 260px">${sel ? `<b style="color:var(--text)">Now pick who swaps with ${h(cur ? cur.n : 'the empty spot')}.</b>` : 'Drag a player onto another to swap them. You can also click one, then the other. The top name in each stack plays the most.'}</p><span class="row">${cur ? btn('player', 'His card', {c: 'sm', d: {id: cur.id}}) : ''}${btn('autoL', S().teams[u].lines ? 'Back to best lines' : 'Best lines in use', {c: 'sm', off: !S().teams[u].lines})}</span></div>
  <div class="dci"><svg class="dmk" viewBox="0 0 100 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 47.5H100M0 48.9H100" class="b"/><path d="M0 .7H100" class="r"/><path d="M0 110H100" class="g"/></svg><i class="dcc" style="left:22%;top:15%"></i><i class="dcc" style="left:78%;top:15%"></i><i class="dcr"></i>${stack('LW', 'L', col(0), 'dlw')}${stack('C', 'C', col(1), 'dce')}${stack('RW', 'R', col(2), 'drw')}${stack('LD', 'D', dc(0), 'dld')}${stack('RD', 'D', dc(1), 'drd')}${stack('G', 'G', L.G.map((id, j) => [id, `G0${j}`]), 'dgo')}</div>
  <dl class="facts" style="margin-top:14px;justify-content:center"><div><dt>Attack</dt><dd>${G.show(s.off)}</dd></div><div><dt>Defending</dt><dd>${G.show(s.def)}</dd></div><div><dt>Starting goalie</dt><dd>${G.show(s.g)}</dd></div><div><dt>League rank</dt><dd>${ord(G.powerRank().indexOf(u) + 1)}</dd></div></dl>
  <h3 style="margin:18px 0 4px">Not dressed</h3><p class="mut">Drag one of them onto the ice to play him.</p><ul class="l bench">${out.map(p => `<li${p.inj ? '' : ` data-s="X${p.id}"`}>${p.inj ? '' : '<span class="hd" aria-hidden="true">≡</span>'}${ov(p.ov)}<span class="g">${pn(p)}${NHLUI.injTag(p)}<small>${POS[p.pos]}, ${cash(p)}</small></span>${p.inj ? '' : btn('slot', 'Put in', {c: 'sm', d: {s: 'X' + p.id}}) + btn('down', 'Send down', {c: 'sm', d: {id: p.id}})}</li>`).join('') || '<li class="mut">Nobody.</li>'}</ul>`;
}
/* dragging: a mouse starts after a few pixels, a finger after a short hold so the page still scrolls */
let D = null, eat = -1e9;
const kind = s => s[0] === 'X' ? G.grp(P(+s.slice(1))) : s[0];
function lift(x, y) {
  const p = P(+D.el.dataset.id || +D.el.dataset.s.slice(1)); D.on = 1; D.g = document.createElement('div'); D.g.className = 'dg'; D.g.innerHTML = `<i>${p ? G.show(p.ov) : ''}</i>${h(p ? p.n : 'Empty')}`; document.body.appendChild(D.g); D.el.classList.add('dragging'); document.body.classList.add('drag');
  document.querySelectorAll('#main [data-s]').forEach(e => { if (!e.closest('.bench button') && kind(e.dataset.s) !== D.k) e.classList.add('dno'); }); move(x, y); D.raf = requestAnimationFrame(roll);
}
function move(x, y) { D.x = x; D.y = y; D.g.style.transform = `translate(${x}px,${y}px) translate(-50%,-130%)`; const t = document.elementFromPoint(x, y), e = t && t.closest('#main [data-s]:not(.b)'), ok = e && e !== D.el && kind(e.dataset.s) === D.k && !(e.dataset.s[0] === 'X' && D.s[0] === 'X') ? e : null; if (ok !== D.at) { if (D.at) D.at.classList.remove('dat'); if (ok) ok.classList.add('dat'); D.at = ok; } }
function roll() { if (!D || !D.on) return; const m = 90, v = D.y < m + 60 ? D.y - m - 60 : D.y > innerHeight - m - 60 ? D.y - innerHeight + m + 60 : 0; if (v) { scrollBy(0, v * .16); move(D.x, D.y); } D.raf = requestAnimationFrame(roll); }
function drop(ok) { const d = D; D = null; clearTimeout(d.t); if (!d.on) return; cancelAnimationFrame(d.raf); d.g.remove(); d.el.classList.remove('dragging'); document.body.classList.remove('drag'); document.querySelectorAll('.dno,.dat').forEach(e => e.classList.remove('dno', 'dat')); eat = performance.now(); if (ok && d.at) NHLUI.swap(d.s, d.at.dataset.s); }
document.addEventListener('pointerdown', e => { if (D || e.button || !e.isPrimary) return; const el = e.target.closest('#main .dci [data-s],#main .bench li[data-s]'); if (!el || e.target.closest('.bench button') || el.classList.contains('none')) return; D = {el, s: el.dataset.s, k: kind(el.dataset.s), x0: e.clientX, y0: e.clientY, touch: e.pointerType !== 'mouse', id: e.pointerId}; if (D.touch) D.t = setTimeout(() => { if (D) lift(D.x0, D.y0); }, e.target.closest('.hd') ? 60 : 300); });
document.addEventListener('pointermove', e => { if (!D || e.pointerId !== D.id) return; if (!D.on) { const m = Math.hypot(e.clientX - D.x0, e.clientY - D.y0); if (D.touch) { if (m > 9) drop(0); return; } if (m < 7) return; lift(e.clientX, e.clientY); } move(e.clientX, e.clientY); });
document.addEventListener('touchmove', e => { if (D && D.on) e.preventDefault(); }, {passive: false});
document.addEventListener('pointerup', e => { if (D && e.pointerId === D.id) drop(1); }); document.addEventListener('pointercancel', () => { if (D) drop(0); }); document.addEventListener('keydown', e => { if (D && e.key === 'Escape') drop(0); });
document.addEventListener('contextmenu', e => { if (D && D.touch) e.preventDefault(); }); document.addEventListener('click', e => { if (performance.now() - eat < 350) { e.stopPropagation(); e.preventDefault(); eat = -1e9; } }, true);

window.NHLWEEK = {mark, rolled, advance, summary, round, lastNight, scores, top, show, have, depth, wk, games, stars};
})();
