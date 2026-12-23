/* NHL GM: the page. All rules live in engine.js; this file only draws S and passes clicks on. */
(function () {
'use strict';
const G = window.NHLGM, DATA = window.NHL_DATA, $ = s => document.querySelector(s), {P, $m} = G;
let S = null, V = {tab: 'home', sub: {}, sort: {}, n: {}}, busy = false, tr = null, sel = null, setup = {fresh: 0};
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const T = t => DATA.teams[t], U = () => S.user, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const origTeam = {}; for (const p of DATA.players) origTeam[p.id] = p.t;

/* ---------- saving: this browser's own database, plus a file on request ---------- */
const DBN = 'nhl-gm';
const db = () => new Promise((ok, no) => { const r = indexedDB.open(DBN, 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('s', mode), q = f(t.objectStore('s')); t.oncomplete = () => { ok(q && q.result); d.close(); }; t.onerror = t.onabort = () => { no(t.error); d.close(); }; }); };
let saveT = 0, saveBad = false;
function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 350); }
async function saveNow() { clearTimeout(saveT); if (!S) return; try { await tx('readwrite', s => s.put(JSON.stringify(S), 'save')); saveBad = false; } catch (e) { if (!saveBad) toast("This browser won't keep the game. Use Menu, then Download save.", 1); saveBad = true; } }
addEventListener('visibilitychange', () => { if (document.hidden && S && !busy) saveNow(); });

/* ---------- pieces ---------- */
function lum(c) { const n = parseInt(c.slice(1), 16), f = x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); }
function mix(c, k) { const n = parseInt(c.slice(1), 16), f = x => Math.round(x + (255 - x) * k).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f(n >> 8 & 255) + f(n & 255); }
const inkOn = c => lum(c) > .19 ? '#06080c' : '#fff';
const here = () => /^#gm\b/.test(location.hash);   // the front page and team pages are in teams.js
function theme(t) { if (!here()) return; const [, , , , c1, c2] = T(t), r = document.documentElement.style; let a = lum(c1) > .1 ? c1 : lum(c2) > .1 && lum(c2) < .9 ? c2 : c1, k = 0; while (lum(k ? mix(a, k) : a) < .17) k += .05; a = k ? mix(a, k) : a; r.setProperty('--accent', a); r.setProperty('--ink', inkOn(a)); r.setProperty('--c1', c1); r.setProperty('--c2', c2); r.setProperty('--i1', inkOn(c1)); }
const logo = (t, s) => `<span class="logo" style="--s:${s || 24}px;background:${T(t)[4]};color:${inkOn(T(t)[4])}" aria-hidden="true">${t}<img src="https://assets.nhle.com/logos/nhl/svg/${t}_dark.svg" alt="" loading="lazy" onload="this.parentNode.style.background='none';this.parentNode.style.color='transparent'" onerror="this.remove()"></span>`;
const ov = v => { return `<span class="ov num ${v >= 88 ? 'a' : v >= 80 ? 'b2' : v >= 73 ? 'c' : ''}">${G.show(v)}</span>`; };
const pn = (p, short) => `<button class="lnk" data-act="player" data-id="${p.id}">${h(short ? p.n.replace(/^(\S)\S* /, '$1. ') : p.n)}</button>`;
const POS = {C: 'C', L: 'LW', R: 'RW', D: 'D', G: 'G'};
const teamBtn = (t, x) => `<button class="lnk" data-act="team" data-t="${t}">${logo(t)} ${h(x || G.tn(t))}</button>`;
const seg = (key, opts, cur) => `<div class="seg">${opts.map(([k, l]) => `<button data-act="sub" data-k="${key}" data-v="${k}" aria-pressed="${cur === k}">${l}</button>`).join('')}</div>`;
const sub = (k, d) => V.sub[k] || d;
const btn = (act, label, o) => { o = o || {}; return `<button class="b ${o.c || ''}" data-act="${act}"${Object.entries(o.d || {}).map(([k, v]) => ` data-${k}="${h(v)}"`).join('')}${o.off ? ' disabled' : ''}>${label}</button>`; };
const recStr = t => G.rec(t).slice(0, 3).join('-');
const money = v => v >= 1e6 ? $m(v) : '$' + Math.round(v / 1e3) + 'K';
const dstr = d => G.dayDate(d).toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});
const dealStr = p => { const y = G.planYear(), n = G.yearsLeft(p, y), r = G.row(p, y); if (r && p.ct) return `${money(r[0])}, ${n > 1 ? `through ${G.seasonName(G.lastYear(p))}` : 'last season'}`; if (p.ct) return `${money(G.hit(p))}, expiring`; return p.qo ? 'restricted, unsigned' : p.st === 'R' ? 'rights, unsigned' : 'no contract'; };
const injTag = p => p.inj ? ` <span class="tag r">Out to ${p.inj.d > 194 ? 'next season' : dstr(p.inj.d)}</span>` : '';
const clTag = p => { const c = G.clauseOf(p); return c ? ` <span class="tag" title="${{NMC: 'No-move clause', NTC: 'No-trade clause', M: 'Partial no-trade list'}[c]}">${c === 'M' ? 'M-NTC' : c}</span>` : ''; };
const statLine = (p, s) => { s = s || p.s || (S.phase !== 'season' && p.h && p.h.length ? p.h[p.h.length - 1].slice(2) : null); if (!s || !s[0]) return S.phase === 'season' ? 'no games yet' : 'no NHL games last season'; return p.pos === 'G' ? `${s[0]} GP, ${s[1]} W, ${G.svp(s).toFixed(3).slice(1)}` : `${s[0]} GP, ${s[1]} G, ${s[2]} A`; };
let toastT; function toast(x, bad) { const t = $('#toast'); t.textContent = x; t.className = 'on' + (bad ? ' no' : ''); clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 4200); }

/* ---------- frame ---------- */
const PHASE = {season: 'Regular season', playoffs: 'Playoffs', draft: 'NHL Draft', resign: 'Re-sign players', fa: 'Free agency', camp: 'Training camp'};
const ICON = {   // same drawings as the NFL page's tabs
  home: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8', resign: 'M4 20h16M5 15l9-9 3 3-9 9H5zM13 7l3 3', fa: 'M6 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M3 20c0-4 3-6 7-6 1.5 0 2.8.3 4 .8M18 14v6M15 17h6',
  cons: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5', trade: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4', draft: 'M4 6h16M4 12h16M4 18h9M17 16l2 2 3-4', roster: 'M8 4l-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z',
  league: 'M4 20V11h4v9M10 20V4h4v16M16 20v-6h4v6M3 20h18', recaps: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7.5 9h6M7.5 13h6', hist: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 2'};
const STEPS = ['season', 'playoffs', 'draft', 'resign', 'fa', 'camp'];
function how() {
  return {
    season: `<b>Play your season.</b> Move the calendar from the bar at the bottom. You can trade until ${dstr(G.R.deadline)}, sign free agents, and give new deals to players in their last year.`,
    playoffs: '<b>Playoffs.</b> Signings and trades are closed until the Cup is won.',
    draft: '<b>Make your picks.</b> The other teams choose until your turn comes. You can still trade picks and players on the Trades tab.',
    resign: '<b>Decide who to keep.</b> Sign the players you want and qualify the restricted ones. Everyone else leaves when free agency opens.',
    fa: '<b>Sign free agents.</b> Send offers, then end the day to see who says yes. Teams can be 10% over the cap in summer, but must be under it by opening night.',
    camp: '<b>Set your roster.</b> You need 23 healthy players or fewer, under the cap, to start the season.'}[S.phase];
}
function tabList() {
  const issues = S.phase === 'season' || S.phase === 'camp' ? G.rosterIssues(U()).filter(i => i.k !== 'few' || S.phase === 'camp').length : 0, t = [], first = {season: 'Season', playoffs: 'Playoffs', camp: 'Camp'}[S.phase];
  if (first) t.push(['home', first]);
  t.push(['resign', 'Re-sign', S.phase === 'fa' ? myRFAs().length : S.phase === 'resign' || S.phase === 'draft' ? undecided().length : 0], ['fa', 'Free agents', S.sheets.length], ['cons', 'Contracts'], ['trade', 'Trades', S.inbox.length], ['draft', S.phase === 'draft' ? 'Draft' : 'Prospects'], ['roster', 'Roster', issues], ['league', 'League'], ['recaps', 'Recaps'], ['hist', 'History']);
  return t;
}
const frame = on => { document.body.classList.toggle('play', on); for (const i of ['#tabs', '#hud', '#steps', '#how', '#side']) $(i).hidden = !on; };
const backLink = '<a class="back" id="back" href="#">← Teams</a>';
function render(keep) {
  if (!S) return start();
  theme(U()); frame(true);
  const u = U(), y = G.planYear(), c = G.capInfo(u, y), tabs = tabList(), nr = G.active(u).length, pr = G.powerRank().indexOf(u) + 1, st = G.strength(u);
  if (!tabs.some(t => t[0] === V.tab)) V.tab = {draft: 'draft', resign: 'resign', fa: 'fa'}[S.phase] || 'home';
  $('#head').innerHTML = `<div class="tm">${logo(u, 36)}<div class="t"><h1><button data-act="teams" aria-label="${h(G.tn(u))}. Look at another team"><span>${h(G.tn(u))}</span><i></i></button></h1><p>${G.DIVS[G.div(u)]}${G.gpOf(u) ? ` · ${recStr(u)}, ${plural(G.pts(u), 'point')}` : ''}</p></div></div><div class="row">${backLink}${btn('menu', 'Menu')}</div>`;
  const stat = (l, v, sm, w, bad) => `<div class="hdm${bad ? ' neg' : ''}"><span>${l}</span><b>${v}${sm ? `<small>${sm}</small>` : ''}</b><i><u style="width:${Math.max(0, Math.min(100, w))}%"></u></i></div>`;
  $('#hud').innerHTML = stat(`Cap space${y !== S.year ? ' ' + G.seasonName(y) : ''}`, $m(c.space), '', c.space < 0 ? 100 : c.used / c.cap * 100, c.space < 0) + stat('Roster', nr, 'of 23', nr / 23 * 100, nr > 23) + stat('Strength', G.show(st.net / 1.33), `${ord(pr)} of 32`, (33 - pr) / 32 * 100) + stat('Trust', S.trust, '', S.trust, S.trust < 25);
  const at = STEPS.indexOf(S.phase);
  $('#steps').innerHTML = STEPS.map((k, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"${i === at ? ' aria-current="step"' : ''}>${k === 'fa' && i === at ? `Free agency, July ${S.fa}` : k === 'season' ? G.seasonName(at > 3 ? S.year - 1 : S.year) + ' season' : k === 'draft' ? 'Draft' : PHASE[k]}</li>`).join('');
  $('#how').innerHTML = how();
  const left = $('#tabs').scrollLeft;
  $('#tabs').innerHTML = tabs.map(([k, l, n]) => `<button data-act="tab" data-v="${k}"${V.tab === k ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>${l}${n ? `<span class="n">${n}</span>` : ''}</button>`).join('');
  $('#tabs').scrollLeft = left; const cur = $('#tabs [aria-current]'), box = $('#tabs'); if (cur.offsetLeft < box.scrollLeft || cur.offsetLeft + cur.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = cur.offsetLeft - 40;
  const scr = [...document.querySelectorAll('.tr')].map(e => e.scrollTop);
  $('#main').innerHTML = (S.fired ? fired() : '') + ({home, resign, cons, roster, trade, fa: faTab, draft, league, recaps, hist})[V.tab]();
  document.querySelectorAll('.tr').forEach((e, i) => e.scrollTop = scr[i] || 0);
  $('#side').innerHTML = side(); $('#side').dataset.tab = V.tab; $('#how').classList.toggle('off', V.tab !== ({draft: 'draft', resign: 'resign', fa: 'fa'}[S.phase] || 'home'));
  bar(); if (window.NHLPAGES) NHLPAGES.game(); if (!keep) save();
  seeShow();
}
/* the panel beside the list: picks, owner, cap, lines */
function side() {
  const u = U(), y = G.draftYear() + (S.phase === 'resign' ? 1 : 0), pk = G.picksOf(u).filter(k => k.y === y), s = G.strength(u), pw = G.powerRank().indexOf(u) + 1;
  const mood = S.trust >= 70 ? 'secure' : S.trust >= 45 ? 'steady' : S.trust >= 25 ? 'uneasy' : 'in danger';
  return `<section class="pks"><h3>${plural(pk.length, 'pick')} in the ${y} draft</h3><div>${[1, 2, 3, 4, 5, 6, 7].map(r => { const l = pk.filter(k => k.r === r); return `<button data-act="tab" data-v="draft" class="${l.length ? '' : 'no'}"><span>${ord(r)}</span><b>${l.length}</b><small>${l.length ? '#' + (l[0].n || Math.round(G.pickSlot(l[0]))) : 'none'}</small></button>`; }).join('')}</div>${pk.length && !pk[0].n ? '<p class="mut">Pick numbers are a guess from how strong each team is now.</p>' : ''}</section>
  <section class="card"><div class="row sp"><h3>Owner's goal</h3><span>Trust <b class="${S.trust >= 45 ? 'good' : S.trust >= 25 ? 'warn' : 'bad'}">${S.trust}</b> · ${mood}</span></div><p><b>${h(S.goal.x)}</b></p><p class="mut">${S.noFire ? "You turned firing off, so this only keeps score." : S.trust < 25 ? 'One more bad season could cost you the job.' : 'Meet the goal to gain trust. At 10 or lower you are let go.'}</p></section>
  <section class="card"><h3>Cap for ${G.seasonName(G.planYear())}</h3>${capBar(u, G.planYear())}</section>
  <section class="card"><div class="row sp"><h3>Your lines</h3><button class="lnk u" data-act="tab" data-v="roster">Set lines</button></div><dl class="facts"><div><dt>Attack</dt><dd>${G.show(s.off)}</dd></div><div><dt>Defending</dt><dd>${G.show(s.def)}</dd></div><div><dt>Goalie</dt><dd>${G.show(s.g)}</dd></div><div><dt>Rank</dt><dd>${ord(pw)}</dd></div></dl></section>`;
}
function bar() {
  const b = $('#bar'); b.hidden = !!S.fired; if (S.fired) return;
  let m = '', a = '';
  if (S.phase === 'season') {
    const g = G.nextGame(), bad = G.blocked();
    if (bad.length) { m = `<b class="warn">Fix your roster first.</b> ${h(bad[0].x)}`; a = btn('fix', 'Let staff fix it', {c: 'pri'}); }
    else { const home = g && G.T(g[2]) === U(), o = g && G.T(home ? g[1] : g[2]); m = g ? `<b>${dstr(g[0])} ${home ? 'vs' : 'at'} ${h(T(o)[1])}</b> · ${Math.round((home ? G.winProb(o, U()) : 1 - G.winProb(U(), o)) * 100)}% to win` : 'Your schedule is done.'; a = btn('play', g ? 'Play game' : 'Finish season', {c: 'pri', d: {v: g ? 'game' : 'end'}}) + (g ? btn('play', 'Week', {d: {v: 'week'}}) + (S.day <= G.R.deadline ? btn('play', 'To deadline', {d: {v: 'dead'}}) : btn('play', 'To playoffs', {d: {v: 'end'}})) : ''); }
  } else if (S.phase === 'playoffs') {
    if (S.cup) { m = `<b>${h(G.tn(S.cup))} won the Stanley Cup.</b>`; a = btn('next', 'Go to the draft', {c: 'pri'}); }
    else { const s = S.po.s[S.po.r].find(x => x.a === U() || x.z === U()); m = `<b>${G.ROUNDS[S.po.r]}</b>${s ? ` · ${s.a === U() ? s.w.join('–') : s.w.slice().reverse().join('–')} against ${h(T(s.a === U() ? s.z : s.a)[1])}` : G.poWins(U()) < 0 ? ' · you missed the playoffs' : ' · you are out'}`; a = btn('po', 'Next game', {c: 'pri', d: {v: 'game'}}) + btn('po', 'Finish round', {d: {v: 'round'}}) + btn('po', 'All', {d: {v: 'all'}}); }
  } else if (S.phase === 'draft') {
    const k = G.onClock(), mine = S.picks.some(x => x.y === S.dr.y && x.t === U() && x.n > S.dr.at);
    m = k ? `<b>Pick ${k.n}, round ${k.r}</b> · ${k.t === U() ? 'You are on the clock' : h(G.tn(k.t))}` : ''; a = k && k.t === U() ? btn('auto', 'Take the top player', {c: 'pri'}) : btn('sim', mine ? 'To my pick' : 'Finish the draft', {c: 'pri', d: {v: mine ? 'mine' : 'all'}}) + btn('sim', 'One pick', {d: {v: 'one'}});
  } else if (S.phase === 'resign') { const r = plan(), l = G.expiring(U()), q = l.filter(p => p.qo).length, go = l.filter(p => r.go[p.id] && !p.qo).length, n = undecided().length; m = `<b>${r.kept.length}</b> signed · <b>${q}</b> qualified · <b>${go}</b> letting go · <b class="${n ? 'warn' : ''}">${n}</b> undecided<br>${n ? 'Undecided players leave on July 1.' : 'Everyone has an answer.'}`; a = btn('next', 'Open free agency', {c: 'pri'}); }
  else if (S.phase === 'fa') { const n = Object.keys(S.offers).length; m = `<b>July ${S.fa}</b> of 5 · ${plural(n, 'offer')} out · room for ${$m(G.room(U()))}`; a = btn('next', S.fa < 5 ? 'Next day' : 'Finish free agency', {c: 'pri', off: S.sheets.length > 0}); if (S.sheets.length) { m = '<b class="warn">Answer the offer sheet first.</b>'; if (V.tab !== 'fa') a = btn('tab', 'See the offer sheet', {c: 'pri', d: {v: 'fa'}}); } }
  else { const bad = G.rosterIssues(U()); m = bad.length ? `<b class="warn">Before opening night:</b> ${h(bad[0].x)}` : '<b>Roster set.</b> Ready for opening night.'; a = bad.length ? btn('fix', 'Let staff fix it', {c: 'pri'}) : btn('next', 'Start the season', {c: 'pri'}); }
  b.innerHTML = `<div class="m">${m}</div><div class="row">${a}</div>`;
}
function fired() { return `<section class="card"><h2>You were let go</h2><p>The owner lost patience after ${h(S.judged ? 'missing the goal: ' + S.judged.x.toLowerCase() : 'this season')}. Pick a team that will have you.</p><div class="pick">${G.powerRank().slice(12).filter(t => t !== U()).slice(0, 8).map(t => `<button data-act="take" data-t="${t}">${logo(t, 34)}<span>${h(G.tn(t))}<small>${recStr(t)}</small></span></button>`).join('')}</div></section>`; }

/* ---------- start ---------- */
function start() {
  if (here()) document.documentElement.style.cssText = ''; frame(false); $('#bar').hidden = true;
  $('#head').innerHTML = `<div class="t">${backLink}<h1>NHL GM</h1></div>`; if (window.NHLPAGES) NHLPAGES.game();
  const rec = {}; for (const g of DATA.sched) if (g.length > 3) { const [d, a, b, x, y, o] = g, t = Object.keys(DATA.teams), w = x > y ? a : b, l = x > y ? b : a; for (const i of [a, b]) rec[t[i]] = rec[t[i]] || [0, 0, 0]; rec[t[w]][0]++; rec[t[l]][o ? 2 : 1]++; }
  const last = DATA.sched.filter(g => g.length > 3).pop(), d0 = DATA.day0.split('-').map(Number), when = new Date(Date.UTC(d0[0], d0[1] - 1, d0[2] + last[0])).toLocaleDateString('en-US', {month: 'long', day: 'numeric', timeZone: 'UTC'});
  $('#main').innerHTML = `<section><p style="max-width:62ch">Real rosters, real contracts and the salary cap rules that began this season. Pick a team, win the Cup, then keep going for as many seasons as you like.</p></section>
  <section><h2>When do you start?</h2><div class="seg"><button data-act="setup" data-v="0" aria-pressed="${!setup.fresh}">Today, with the real standings</button><button data-act="setup" data-v="1" aria-pressed="${!!setup.fresh}">Opening night, all 0-0</button></div><p class="mut" style="margin-top:8px">${setup.fresh ? "Today's rosters, with the whole 84-game season still to play." : `Games through ${when} are the real results. You run the rest of the season.`}</p></section>
  <section><h2>Pick your team</h2><div class="dv">${['A', 'M', 'C', 'P'].map(d => `<div><h3>${G.DIVS[d]}</h3><div class="pick">${Object.keys(DATA.teams).filter(t => T(t)[3] === d).map(t => `<button data-act="new" data-t="${t}">${logo(t, 36)}<span>${h(T(t)[0])}<small>${h(T(t)[1])}${setup.fresh ? '' : ' · ' + rec[t].join('-')}</small></span></button>`).join('')}</div></div>`).join('')}</div></section>
  <section class="row"><label class="b">Load a save file<input type="file" id="file" accept=".json" hidden></label></section>`;
}

/* ---------- home ---------- */
function home() { return S.phase === 'playoffs' ? playoffs() : S.phase === 'camp' ? camp() : season(); }
function boxLine(b) { const me = b.h === U(), w = me ? b.hs > b.as : b.as > b.hs, o = me ? b.a : b.h; return `<b class="${w ? 'good' : 'bad'}">${w ? 'Won' : 'Lost'} ${Math.max(b.as, b.hs)}–${Math.min(b.as, b.hs)}${b.ot ? (b.ot === 2 ? ' (SO)' : ' (OT)') : ''}</b> ${me ? 'vs' : 'at'} ${h(T(o)[1])}`; }
function season() {
  const u = U(), b = S.box && S.box.y === S.year ? S.box : null, inj = G.nhl(u).filter(p => p.inj).sort((a, b) => b.ov - a.ov), dv = G.table(t => G.div(t) === G.div(u)), cf = G.table(t => G.conf(t) === G.conf(u)), pr = G.powerRank().indexOf(u) + 1, iss = G.rosterIssues(u).filter(i => i.k !== 'few');
  const up = []; for (let i = S.gi; i < S.sched.length && up.length < 5; i++) { const g = S.sched[i]; if (G.T(g[1]) === u || G.T(g[2]) === u) up.push(g); }
  const next = cf[7] === u ? cf[8] : cf[7];
  return `${iss.length ? `<section class="card"><h3 class="warn">Before you can play</h3>${iss.map(i => `<p>${h(i.x)}</p>`).join('')}<div class="row">${btn('fix', 'Let staff fix it', {c: 'pri'})}${btn('tab', 'Open the roster', {d: {v: 'roster'}})}</div></section>` : ''}
  ${b ? `<section><div class="big"><div>${logo(b.a, 48)}<div class="w">${h(T(b.a)[1])}</div></div><b>${b.as}</b><div class="w">${b.ot === 2 ? 'Shootout' : b.ot ? 'Overtime' : 'Final'}<br>${dstr(b.d)}</div><b>${b.hs}</b><div>${logo(b.h, 48)}<div class="w">${h(T(b.h)[1])}</div></div></div><div class="row" style="margin-top:8px">${btn('box', 'Goals and goalies', {d: {v: S.boxes.length - 1}})}${btn('sched', 'Full schedule')}</div></section>` : ''}
  <div class="two"><div>
  <section><h2>Where you stand</h2><dl class="facts"><div><dt>${G.DIVS[G.div(u)]}</dt><dd>${ord(dv.indexOf(u) + 1)}</dd></div><div><dt>Conference</dt><dd>${ord(cf.indexOf(u) + 1)}</dd></div><div><dt>Strength</dt><dd>${ord(pr)} <small>of 32</small></dd></div><div><dt>Goals</dt><dd>${G.rec(u)[4]}–${G.rec(u)[5]}</dd></div></dl></section>
  ${S.inbox.length ? `<section><h2>Trade calls</h2>${S.inbox.map(inboxCard).join('')}</section>` : ''}
  <section><h2>Leading your team</h2><ul class="l">${G.scorers(G.org(u)).slice(0, 5).map(p => `<li>${ov(p.ov)}<span class="g">${pn(p)}<small>${POS[p.pos]}, ${dealStr(p)}</small></span><span class="num">${G.pointsOf(p)} pts <small>${p.s[1]} G, ${p.s[2]} A</small></span></li>`).join('') || '<li class="mut">No games yet.</li>'}</ul></section>
  </div><div>
  <section><h2>Coming up</h2><ul class="l">${up.map(g => { const hm = G.T(g[2]) === u, o = G.T(hm ? g[1] : g[2]); return `<li>${logo(o)}<span class="g">${hm ? 'vs' : 'at'} ${h(T(o)[1])}<small>${recStr(o)}</small></span><span class="mut">${dstr(g[0])}</span></li>`; }).join('') || '<li class="mut">No games left.</li>'}</ul><p class="mut">Trade deadline: ${dstr(G.R.deadline)}</p></section>
  <section><h2>Injuries</h2><ul class="l">${inj.map(p => `<li>${ov(p.ov)}<span class="g">${pn(p)}<small>${POS[p.pos]}, ${h(p.inj.n)}</small></span><span class="mut">${p.inj.d > 194 ? 'next season' : dstr(p.inj.d)}</span></li>`).join('') || '<li class="mut">Everyone is healthy.</li>'}</ul></section>
  <section><h2>Team news</h2>${newsList(S.news.filter(n => n[3] !== 'league' && n[5].includes(u)).slice(-6))}</section></div></div>`;
}
function inboxCard(o, i) { return `<div class="card"><h3>${logo(o.a.t)} ${h(G.tn(o.a.t))} want ${o.b.players.map(id => h(P(id).n)).join(', ')}</h3><p>They offer ${assetText(o.a)}.</p><p class="mut">Good until ${dstr(o.till)}.</p><div class="row">${btn('inYes', 'Accept', {c: 'pri', d: {v: i}})}${btn('inOpen', 'Work on it', {d: {v: i}})}${btn('inNo', 'Decline', {d: {v: i}})}</div></div>`; }
const assetText = a => [...a.players.map(id => { const p = P(id); return `${pn(p)} (${POS[p.pos]}, ${G.show(p.ov)}${G.age(p) < 24 ? ', could reach ' + G.show(G.seen(p)) : ''})`; }), ...a.picks.map(id => 'the ' + h(G.pickName(S.picks.find(k => k.id === id))))].join(', ') || 'nothing yet';
function seasonDone() { const x = S.hist[S.hist.length - 1]; if (!x || x.y !== S.year) return ''; return `<section class="card"><h3>${G.seasonName(x.y)}: ${h(G.tn(x.cup))} won the Cup</h3><p>You finished ${x.rec.slice(0, 3).join('-')}. ${S.judged ? `Goal (${h(S.judged.x.toLowerCase())}): <b class="${S.judged.met ? 'good' : 'bad'}">${S.judged.met ? 'met' : 'missed'}</b>, trust ${S.judged.d >= 0 ? 'up' : 'down'} ${Math.abs(S.judged.d)}.` : ''}</p></section>`; }
function playoffs() {
  const u = U(), sr = (m, i) => { if (!m) return '<div class="ser mut" style="padding:10px">To be decided</div>'; const o = [m.w[1] === 4, m.w[0] === 4]; return `<div class="ser ${m.a === u || m.z === u ? 'me' : ''}">${[m.a, m.z].map((t, j) => `<div class="${o[j] ? 'out' : ''}">${logo(t)} ${h(T(t)[1])}<b>${m.w[j]}</b></div>`).join('')}</div>`; };
  const b = S.box && S.box.po && S.box.y === S.year ? S.box : null;
  return `${b ? `<section class="card row sp"><span>Your last game: ${boxLine(b)}</span>${btn('box', 'Goals and goalies', {c: 'sm', d: {v: S.boxes.length - 1}})}</section>` : ''}<section><h2>${S.cup ? h(G.tn(S.cup)) + ' win the Cup' : G.ROUNDS[S.po.r]}</h2><div class="br">${[8, 4, 2, 1].map((n, r) => `<div><p class="mut">${G.ROUNDS[r]}</p>${Array.from({length: n}, (_, i) => sr(S.po.s[r] && S.po.s[r][i])).join('')}</div>`).join('')}</div></section>
  <div class="two"><section><h2>Playoff scoring</h2>${statTable(G.scorers(G.all(), 1).slice(0, 10), 'q')}</section><section><h2>Awards</h2>${awardsList(S.aw)}${S.aw.Hart ? '<button class="b" data-award-show style="margin-top:10px">Watch the MVP ceremony</button>' : ''}</section></div>`;
}
/* the MVP ceremony (awards.js), when the regular season ends */
function mvpShow() {
  const [id, n, t0] = S.aw.Hart, one = (i, nm, t) => { const p = P(i); t = t || p.t; const [city, nick, , , c1, c2] = T(t); return {n: nm || p.n, team: G.tn(t), pos: p ? POS[p.pos] : '', line: p && p.s ? `${p.s[1]} goals, ${p.s[2]} assists` : '', c1, c2, logo: `https://assets.nhle.com/logos/nhl/svg/${t}_dark.svg`, mine: t === U()}; };
  return {sport: 'nhl', year: G.seasonName(S.year), rounds: [{award: 'Hart Trophy', intro: 'The Hart Trophy goes to the player most valuable to his team.', people: [one(id, n, t0), ...(S.race || []).filter(i => i !== id && P(i) && P(i).t).map(i => one(i))].slice(0, 5)}]};
}
const seeShow = () => { if (window.AwardShow) AwardShow.watch(S, (S.phase === 'playoffs' || S.phase === 'draft') && S.aw && S.aw.Hart ? S.year : 0, mvpShow, () => !!S && here()); };
const awardsList = a => `<ul class="l">${Object.entries(a).map(([k, v]) => `<li>${logo(v[2])}<span class="g">${P(v[0]) ? pn(P(v[0])) : h(v[1])}<small>${k}</small></span></li>`).join('')}</ul>`;

/* ---------- summer screens ---------- */
/* who you mean to let go and who you signed, kept with the save and cleared each summer */
function plan() { if (!S.plan || S.plan.y !== S.year) S.plan = {y: S.year, go: {}, kept: []}; return S.plan; }
const keep = p => { const r = plan(); delete r.go[p.id]; if (!r.kept.includes(p.id)) r.kept.push(p.id); };
const undecided = () => { const r = plan(); return G.expiring(U()).filter(p => !p.qo && !r.go[p.id]); };
const myRFAs = () => G.openRFAs().filter(p => p.t === U()).sort((a, b) => b.ov - a.ov);
const SPOTS = [['C', 4], ['L', 4], ['R', 4], ['D', 6], ['G', 2]];
const inFor = y => G.org(U()).filter(p => p.qo ? p.st === 'N' || p.ov >= 70 : p.st === 'N' && G.row(p, y));   // NHL players under contract or qualified for season y
function needs(y) {
  const l = inFor(y), pf = sub('rpos', 'all'), n = SPOTS.map(([k, w]) => [k, w, l.filter(p => p.pos === k).length]), miss = n.reduce((a, [, w, c]) => a + Math.max(0, w - c), 0);
  return `<div class="needs"><h3>${G.seasonName(y)} roster</h3><p class="mut">${miss ? `${plural(miss, 'spot')} to fill before you can dress a full team` : 'A full team is signed'}</p><div>${n.map(([k, w, c]) => `<button data-act="sub" data-k="rpos" data-v="${pf === k ? 'all' : k}" aria-pressed="${pf === k}"><span>${POS[k]}</span><b>${c}<small>/${w}</small></b><em class="${c < w ? 'warn' : ''}">${c < w ? `need ${w - c}` : 'set'}</em></button>`).join('')}</div></div>`;
}
const pick = (k, opts, cur, label) => `<select data-sub="${k}" aria-label="${label}">${opts.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
function resign() {
  const u = U(), fa = S.phase === 'fa', y = fa ? S.year : S.year + 1, r = plan(), pf = sub('rpos', 'all'), so = sub('rsort', 'price'), sum = S.phase === 'resign' || S.phase === 'draft';
  const rfa = p => fa || G.expiry(p, S.year) === 'RFA', yrs = p => Math.min(7, askYears(p, y)), ask = new Map(), all = fa ? myRFAs() : G.expiring(u); for (const p of all) ask.set(p, G.ask(p, yrs(p), y, {own: 1, t: u, rfa: rfa(p)}));
  const l = all.filter(p => pf === 'all' || p.pos === pf).sort((a, b) => so === 'price' ? ask.get(b) - ask.get(a) : so === 'age' ? G.age(a) - G.age(b) : b.ov - a.ov), have = inFor(y), kept = r.kept.map(P).filter(p => p && p.t === u && p.ct && (pf === 'all' || p.pos === pf));
  const names = p => { const m = have.filter(q => q.pos === p.pos && q !== p).sort((a, b) => b.ov - a.ov); return `<b>${POS[p.pos]} for ${G.seasonName(y)}: ${m.length}</b>${m.length ? ' · ' + m.slice(0, 3).map(q => h(q.n.replace(/^\S+ /, ''))).join(', ') + (m.length > 3 ? ` +${m.length - 3}` : '') : ''}`; };
  const li = p => { const go = r.go[p.id] && !p.qo; return `<li class="rs${go ? ' go' : ''}">${ov(p.ov)}<span class="g">${pn(p)} ${rfa(p) ? '<span class="tag">Restricted</span>' : ''}${p.st === 'A' && !fa ? ' <span class="tag">AHL</span>' : ''}<small>${POS[p.pos]}, ${G.age(p, y)} · ${fa ? `qualified at ${money(G.qualify(p))}` : 'now ' + money(G.hit(p))} · ${h(statLine(p))}</small><small class="in">${names(p)}</small></span><span class="num pr"><b>${money(ask.get(p))}</b> <small>asks, ${yrs(p)} yr</small></span><span class="row">${btn('player', 'Re-sign', {c: 'sm out', d: {id: p.id}})}${!fa && sum && rfa(p) ? btn('qo', p.qo ? 'Qualified ✓' : `Qualify ${money(G.qualify(p))}`, {c: 'sm', d: {id: p.id}}) : ''}${fa || p.qo ? '' : btn('go', go ? 'Letting go' : 'Let go', {c: 'sm', d: {id: p.id}})}</span></li>`; };
  const pr = G.rights(u).filter(p => !p.ct).sort((a, b) => G.seen(b) - G.seen(a)).slice(0, 8);
  return `${S.phase === 'resign' ? seasonDone() : ''}<section class="box">${needs(y)}
  <div class="lh"><h2>${fa ? 'Your restricted free agents' : `Deals ending after ${G.seasonName(S.year)}`}</h2><p class="mut"><b>${all.length}</b> players${fa ? '' : ` · <b>${money(all.reduce((a, p) => a + G.hit(p), 0))}</b> in cap hits now`}</p><span class="row">${pick('rsort', [['price', 'Highest price'], ['ov', 'Best rating'], ['age', 'Youngest']], so, 'Sort by')}${pick('rpos', [['all', 'All positions'], ...SPOTS.map(([k]) => [k, POS[k]])], pf, 'Position')}</span></div>
  <ul class="l">${l.map(li).join('') || `<li class="mut">${all.length ? 'Nobody at this position.' : fa ? 'Everyone you qualified has signed.' : 'No deals are ending.'}</li>`}${kept.map(p => `<li class="rs">${ov(p.ov)}<span class="g">${pn(p)} <span class="tag g">Signed</span><small>${POS[p.pos]}, ${G.age(p, y)}</small></span><span class="num pr"><b>${money((G.row(p, y) || [G.hit(p)])[0])}</b> <small>through ${G.seasonName(G.lastYear(p))}</small></span></li>`).join('')}</ul>
  ${fa ? '<p class="mut">Unsigned players take their one-year qualifying offer at camp.</p>' : sum ? `<p class="mut">A qualifying offer keeps a restricted player's rights after July 1. Without one he can sign anywhere.</p>${undecided().some(rfa) ? btn('qoAll', 'Qualify everyone worth keeping') : ''}` : '<p class="mut">You can agree new deals now. They start next season.</p>'}</section>
  ${S.phase === 'playoffs' ? '' : `<section class="box"><h2>Prospects ready to sign</h2><ul class="l">${pr.map(prospectLi).join('') || '<li class="mut">Every prospect is signed.</li>'}</ul></section>`}
  ${sum ? '<section class="card"><h3>Need cap room?</h3><p class="mut">Open a player on the Contracts tab to buy him out: two-thirds of the pay left (one-third under age 26), spread over twice the years.</p></section>' : ''}`;
}
const askYears = (p, y) => { const a = G.age(p, y); return a <= 24 ? 6 : a <= 29 ? 7 : a <= 31 ? 5 : a <= 33 ? 3 : a <= 35 ? 2 : 1; };
const prospectLi = p => `<li>${ov(p.ov)}<span class="g">${pn(p)}<small>${POS[p.pos]}, ${G.age(p, G.planYear())}, could reach ${G.show(G.seen(p))}${p.dr ? `, ${ord(p.dr[1])} pick in ${p.dr[0]}` : ''}${p.rx ? `, rights to June ${p.rx}` : ''}</small></span>${btn('elc', `Sign, ${money(G.elcPay(p))}`, {c: 'sm', d: {id: p.id}})}</li>`;
function july() {
  const of = Object.keys(S.offers).map(P).filter(Boolean);
  return `${S.sheets.map((o, i) => { const p = P(o.p), ids = G.ownFor(o.t, o.c) || []; return `<section class="card"><h3 class="warn">${h(G.tn(o.t))} signed ${pn(p)} to an offer sheet</h3><p>${plural(o.n, 'year')} at ${$m(o.a)} a year. Match it, or let him go for ${ids.map(id => 'the ' + h(G.pickName(S.picks.find(k => k.id === id)))).join(', ') || 'no picks'}.</p><div class="row">${btn('match', 'Match and keep him', {c: 'pri', d: {v: i}})}${btn('nomatch', 'Take the picks', {d: {v: i}})}</div></section>`; }).join('')}
  ${needs(S.year)}
  ${of.length ? `<section><h2>Your offers</h2><ul class="l">${of.map(p => { const o = S.offers[p.id]; return `<li>${ov(p.ov)}<span class="g">${pn(p)}<small>${POS[p.pos]}, ${G.age(p)}</small></span><span class="num">${$m(o.a)} × ${o.n}</span>${btn('pull', 'Pull', {c: 'sm', d: {id: p.id}})}</li>`; }).join('')}</ul></section>` : ''}
  ${market()}
  ${S.lastFA && S.lastFA.length ? `<section><h2>Signed yesterday</h2><ul class="l">${S.lastFA.filter(x => P(x[0])).sort((a, b) => P(b[0]).ov - P(a[0]).ov).slice(0, 12).map(([id, t, a, n]) => `<li>${ov(P(id).ov)}<span class="g">${pn(P(id))}<small>${h(G.tn(t))}</small></span><span class="num">${money(a)} × ${n}</span></li>`).join('')}</ul></section>` : ''}`;
}
function camp() {
  const m = (S.moves || []).filter(x => P(x[0]) && P(x[0]).t === U()).map(([i, d]) => [i, G.show(P(i).ov) - G.show(P(i).ov - d)]).sort((a, b) => b[1] - a[1]), li = ([id, d]) => `<li>${ov(P(id).ov)}<span class="g">${pn(P(id))}<small>${POS[P(id).pos]}, ${G.age(P(id))}</small></span><b class="${d > 0 ? 'good' : 'bad'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</b></li>`;
  return `<section class="box">${needs(S.year)}<div class="pad">${G.rosterIssues(U()).map(i => `<p class="warn">${h(i.x)}</p>`).join('') || '<p class="good">23 players, under the cap. Ready to go.</p>'}</div><div class="row" style="margin-top:10px">${btn('best', 'Pick the best 23 for me')}${btn('tab', 'Set the roster', {d: {v: 'roster'}})}</div></div></section>
  <div class="half"><section><h2>Took a step</h2><ul class="l">${m.slice(0, 8).filter(x => x[1] > 0).map(li).join('')}</ul></section><section><h2>Lost a step</h2><ul class="l">${m.slice(-8).reverse().filter(x => x[1] < 0).map(li).join('')}</ul></section></div>`;
}

/* ---------- roster ---------- */
function capBar(t, y) {
  const c = G.capInfo(t, y), g = {F: 0, D: 0, G: 0}; for (const p of G.org(t)) if (p.st === 'N' || (y > S.year && G.hit(p, y) >= 1.5e6)) g[G.grp(p)] += G.hit(p, y);
  const top = Math.max(c.cap, c.used), parts = [['Forwards', g.F, '#4da3ff'], ['Defense', g.D, '#7ee2a8'], ['Goalies', g.G, '#ffd166'], ['Dead money and buried pay', c.dead + c.bury, '#ff8f8f']];
  return `<div class="capbar" role="img" aria-label="Cap used ${$m(c.used)} of ${$m(c.cap)}">${parts.map(p => `<i style="width:${p[1] / top * 100}%;background:${p[2]}"></i>`).join('')}</div><div class="key" style="margin-top:8px">${parts.map(p => `<span><i style="background:${p[2]}"></i>${p[0]} ${$m(p[1])}</span>`).join('')}</div>
  <p style="margin-top:8px">${$m(c.used)} of the ${$m(c.cap)} cap for ${G.seasonName(y)}. <b class="${c.space < 0 ? 'bad' : 'good'}">${c.space < 0 ? $m(-c.space) + ' over' : $m(c.space) + ' free'}</b>${c.relief ? `, counting ${$m(c.relief)} of long-term injury relief` : ''}${c.grace ? `. The real roster started over the cap, so you can stay ${$m(c.grace)} over this season` : ''}. The floor is ${$m(G.floor(y))}.</p>`;
}
function roster() {
  const v = sub('ros', 'ice'), u = U();
  const sum = `${G.active(u).length} healthy in the NHL · ${G.ahl(u).length} in the AHL · ${G.contracts(u)} of 50 contracts`;
  return `<section><div class="row sp">${seg('ros', [['ice', 'Lines'], ['ahl', 'AHL']], v)}<span class="mut">${sum}</span></div><div>${v === 'ahl' ? ahlT() : ice()}</div></section>`;
}
function cons() { const v = sub('con', 'list'); return `<section><div class="row sp">${seg('con', [['list', 'Players'], ['cap', 'Cap by season']], v)}<span class="mut">Tap a player to see his deal${['draft', 'resign'].includes(S.phase) ? ' or buy him out' : ''}.</span></div><div>${v === 'cap' ? capT() : contractsT(G.nhl(U()))}</div></section>`; }
function ice() {
  const u = U(), L = G.lines(u), on = new Set([...L.F.flat(), ...L.D.flat(), ...L.G]), out = G.nhl(u).filter(p => !on.has(p.id)).sort((a, b) => !!a.inj - !!b.inj || b.ov - a.ov);
  const sk = (id, slot) => { const p = P(id); if (!p) return `<button class="sk none" data-act="slot" data-s="${slot}" aria-pressed="${sel === slot}"><i>–</i><b>Empty</b><span>&nbsp;</span></button>`; return `<button class="sk" data-act="slot" data-s="${slot}" data-id="${id}" aria-pressed="${sel === slot}"><i>${p.no || ''}</i><b>${h(p.n.replace(/^(\S)\S* /, '$1. '))}</b><span>${POS[p.pos]} · ${G.show(p.ov)} · ${money(G.hit(p))}</span></button>`; };
  const s = G.strength(u);
  return `<div class="row sp" style="margin-bottom:10px"><p class="mut">${sel ? `<b style="color:var(--text)">Now pick who swaps with ${h((P(slotId(L, sel)) || {n: 'the empty spot'}).n)}.</b>` : 'Tap two players to swap them.'}</p><span class="row">${sel && slotId(L, sel) ? btn('player', 'His card', {c: 'sm', d: {id: slotId(L, sel)}}) : ''}${btn('autoL', S.teams[u].lines ? 'Back to best lines' : 'Best lines in use', {c: 'sm', off: !S.teams[u].lines})}</span></div>
  <div class="rink"><div class="grp">${L.F.map((l, i) => `<div class="ln">${l.map((id, j) => sk(id, `F${i}${j}`)).join('')}</div>`).join('')}</div><div class="blue"></div><div class="grp">${L.D.map((l, i) => `<div class="ln d">${l.map((id, j) => sk(id, `D${i}${j}`)).join('')}</div>`).join('')}</div><div class="red"></div><div class="crease"></div><div class="grp"><div class="ln d">${L.G.map((id, j) => sk(id, `G0${j}`)).join('')}</div></div></div>
  <dl class="facts" style="margin-top:14px;justify-content:center"><div><dt>Attack</dt><dd>${G.show(s.off)}</dd></div><div><dt>Defending</dt><dd>${G.show(s.def)}</dd></div><div><dt>Starting goalie</dt><dd>${G.show(s.g)}</dd></div><div><dt>League rank</dt><dd>${ord(G.powerRank().indexOf(u) + 1)}</dd></div></dl>
  <h3 style="margin:18px 0 4px">Not dressed</h3><ul class="l">${out.map(p => `<li>${ov(p.ov)}<span class="g">${pn(p)}${injTag(p)}<small>${POS[p.pos]}, ${money(G.hit(p))}</small></span>${p.inj ? '' : btn('slot', 'Put in', {c: 'sm', d: {s: 'X' + p.id}}) + btn('down', 'Send down', {c: 'sm', d: {id: p.id}})}</li>`).join('') || '<li class="mut">Nobody.</li>'}</ul>`;
}
const slotId = (L, s) => s[0] === 'X' ? +s.slice(1) : s[0] === 'G' ? L.G[+s[2]] : L[s[0]][+s[1]][+s[2]];
function sorted(l, key, def, f) { const k = V.sort[key] || def; return l.slice().sort((a, b) => f[k](b) - f[k](a)); }
const th = (key, k, label, def) => `<th><button data-act="sort" data-k="${key}" data-v="${k}" aria-pressed="${(V.sort[key] || def) === k}">${label}</button></th>`;
function contractsT(l, t) {
  const y0 = G.planYear(), ys = [0, 1, 2, 3, 4, 5].map(i => y0 + i);
  l = sorted(l, 'con', 'hit', {ov: p => p.ov, age: p => G.age(p), hit: p => G.hit(p, y0) || G.hit(p) / 1e3, pts: p => G.pointsOf(p)});
  return `<div class="scr"><table><thead><tr><th>Player</th>${th('con', 'ov', 'Rating', 'hit')}${th('con', 'age', 'Age', 'hit')}<th class="hide">This season</th>${ys.map((y, i) => i ? `<th>${String(y).slice(2)}-${String(y + 1).slice(2)}</th>` : th('con', 'hit', `${String(y).slice(2)}-${String(y + 1).slice(2)}`, 'hit')).join('')}</tr></thead><tbody>${l.map(p => { let ended = 0; return `<tr><td>${pn(p)} <span class="mut">${POS[p.pos]}</span>${clTag(p)}${injTag(p)}</td><td>${ov(p.ov)}</td><td>${G.age(p)}</td><td class="hide mut">${h(statLine(p))}</td>${ys.map(y => { const r = G.row(p, y); if (r) return `<td>${money(r[0])}</td>`; if (ended++) return '<td></td>'; return `<td><span class="tag">${G.expiry(p)}</span></td>`; }).join('')}</tr>`; }).join('')}</tbody></table></div>`;
}
function ahlT() { const l = G.ahl(U()).sort((a, b) => b.ov - a.ov); return `<ul class="l">${l.map(p => `<li>${ov(p.ov)}<span class="g">${pn(p)}${injTag(p)}<small>${POS[p.pos]}, ${G.age(p)}, ${dealStr(p)}${G.age(p) < 25 ? ', could reach ' + G.show(G.seen(p)) : ''}</small></span>${['season', 'camp', 'fa'].includes(S.phase) ? btn('up', 'Call up', {c: 'sm', d: {id: p.id}, off: !!p.inj}) : ''}</li>`).join('') || '<li class="mut">Nobody is in the AHL.</li>'}</ul>`; }
function capT() {
  const u = U(), y = G.planYear(), d = S.teams[u].dead;
  return `${[0, 1, 2].map(i => `<div class="card"><h3>${G.seasonName(y + i)}</h3>${capBar(u, y + i)}</div>`).join('')}<h3 style="margin:16px 0 4px">Dead money</h3><ul class="l">${d.map(x => `<li><span class="g">${h(x.n)}<small>${x.k === 'R' ? 'Pay kept in a trade' : 'Buyout'}</small></span><span class="num">${Object.entries(x.y).filter(e => +e[0] >= y && e[1]).map(e => `${String(e[0]).slice(2)}-${String(+e[0] + 1).slice(2)}: ${money(e[1])}`).join(', ')}</span></li>`).join('') || '<li class="mut">None.</li>'}</ul>`;
}

/* ---------- player card ---------- */
function openCard(html) { const d = $('#dlg'); d.innerHTML = html; if (!d.open) d.showModal(); d.scrollTop = 0; }
const closeBtn = '<button class="close" data-act="close" aria-label="Close">×</button>';
function card(id) {
  const p = P(id); if (!p) return; const u = U(), y = G.planYear(), mine = p.t === u, r = G.row(p, y), ot = origTeam[p.id];
  const hist = (p.h || []).map(x => [G.seasonName(x[0]), x[1], x.slice(2)]); if (p.s && p.s[0]) hist.push([G.seasonName(S.year), p.t, p.s]); if (p.q && p.q[0]) hist.push([G.seasonName(S.year) + ' playoffs', p.t, p.q]);
  const g = p.pos === 'G', acts = [];
  const canTalk = mine && p.st !== 'R' && (p.qo || (p.ct && G.lastYear(p) === S.year)) && !(S.phase === 'fa' && !p.qo);
  const sheet = !mine && p.t && p.qo && !p.ct && S.phase === 'fa', free = !p.t && !p.dc;
  if (mine && p.st === 'R' && !p.ct) acts.push(btn('elc', `Sign entry-level deal, ${money(G.elcPay(p))} × ${G.elcYears(p)}`, {c: 'pri', d: {id}}), btn('relA', 'Give up his rights', {d: {id}}));
  if (mine && p.st === 'N' && ['season', 'camp', 'fa'].includes(S.phase) && !p.inj) acts.push(btn('down', 'Send to the AHL', {d: {id}}));
  if (mine && p.st === 'A' && p.ct && ['season', 'camp', 'fa'].includes(S.phase) && !p.inj) acts.push(btn('up', 'Call up', {d: {id}}));
  if (mine && p.ct && ['draft', 'resign'].includes(S.phase) && G.lastYear(p) > S.year && !G.isELC(p)) acts.push(btn('boA', 'Buy him out', {d: {id}}));
  if (S.phase === 'resign' && mine && p.ct && G.lastYear(p) === S.year && G.expiry(p, S.year) === 'RFA') acts.push(btn('qo', p.qo ? 'Take back the qualifying offer' : `Qualify at ${money(G.qualify(p))}`, {d: {id}}));
  if (p.t && !p.dc && (p.ct || p.st === 'R' || p.qo)) acts.push(btn('trd', mine ? 'Shop him in a trade' : 'Trade for him', {d: {id}}));
  const arb = mine && canTalk && G.canArb(p) && G.expiry(p, S.year - (S.phase === 'fa' ? 1 : 0)) === 'RFA' && ['resign', 'fa'].includes(S.phase);
  return openCard(`<div class="ph"><span class="pic"${p.t ? ` style="background:${T(p.t)[4]};color:${inkOn(T(p.t)[4])}"` : ''}>${p.no || ''}${ot ? `<img src="https://assets.nhle.com/mugs/nhl/20262027/${ot}/${p.id}.png" alt="" onload="this.parentNode.style.color='transparent'" onerror="this.remove()">` : ''}</span><div class="g"><h2 id="dlg-t">${h(p.n)}</h2><p class="mut">${POS[p.pos]}, ${G.age(p, y)}${p.t ? ', ' + h(G.tn(p.t)) : p.dc ? ', ' + h(p.jr || 'draft prospect') : ', free agent'}${p.st === 'A' ? ' (AHL)' : ''}${injTag(p)}${clTag(p)}</p></div>${closeBtn}</div>
  <dl class="facts"><div><dt>Rating</dt><dd>${G.show(p.ov)}</dd></div>${G.age(p) < 25 && G.seen(p) > p.ov + 1 ? `<div><dt>Could reach (scouts)</dt><dd>${G.show(G.seen(p))}</dd></div>` : ''}<div><dt>Cap hit</dt><dd>${r ? money(r[0]) : p.ct ? money(G.hit(p)) : '–'}${p.est ? ' <small>estimate</small>' : ''}</dd></div><div><dt>Then</dt><dd>${p.ct ? (G.expiry(p) === 'RFA' ? 'Restricted' : 'Unrestricted') + ` <small>${G.lastYear(p) + 1}</small>` : '–'}</dd></div><div><dt>Shoots</dt><dd>${g ? (p.sh === 'R' ? 'Right' : 'Left') : p.sh === 'R' ? 'Right' : 'Left'}</dd></div>${p.dr ? `<div><dt>Drafted</dt><dd>${ord(p.dr[1])} <small>${p.dr[0]}</small></dd></div>` : ''}</dl>
  ${canTalk || free || sheet ? dealForm(p, sheet ? 'sheet' : free && S.phase === 'fa' ? 'offer' : 'talk', arb) : ''}
  ${acts.length ? `<div class="row">${acts.join('')}</div>` : ''}
  ${p.ct ? `<div class="scr"><table><thead><tr><th>Contract</th><th>Cap hit</th><th>Paid</th><th>Signing bonus</th><th class="x">Clause</th></tr></thead><tbody>${p.ct.y.map((x, i) => [p.ct.s + i, x]).filter(x => x[0] >= Math.min(y, S.year)).map(([yy, x]) => `<tr><td>${G.seasonName(yy)}</td><td>${money(x[0])}</td><td>${money(x[1])}</td><td>${x[2] ? money(x[2]) : '–'}</td><td class="x">${{NMC: 'No move', NTC: 'No trade', M: 'Partial no trade'}[x[3]] || ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
  ${hist.length ? `<div class="scr"><table><thead><tr><th>Season</th><th class="x">Team</th>${(g ? ['GP', 'W', 'SV%', 'GAA', 'SO'] : ['GP', 'G', 'A', 'PTS', '+/−', 'PPG', 'SOG']).map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${hist.map(([a, t, s]) => `<tr><td>${a}</td><td class="x">${t || ''}</td>${(g ? [s[0], s[1], G.svp(s).toFixed(3).slice(1), (s[3] / Math.max(1, s[0])).toFixed(2), s[4]] : [s[0], s[1], s[2], s[1] + s[2], s[3] > 0 ? '+' + s[3] : s[3], s[4], s[5]]).map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
  ${p.aw ? `<p>${p.aw.map(a => `<span class="tag g">${h(a[1])} ${G.seasonName(a[0])}</span>`).join(' ')}</p>` : ''}`);
}
let deal = {};
function dealForm(p, kind, arb) {
  const u = U(), y = G.signYear(p, u), mx = kind === 'sheet' ? 6 : G.maxYears(p, u), own = p.t === u, rfa = own && (!!p.qo || (p.ct && G.expiry(p) === 'RFA')), n = Math.min(mx, deal.id === p.id ? deal.n : askYears(p, y)), cut = own || kind === 'sheet' ? 1 : G.faCut();
  const want = G.ask(p, n, y, {own, rfa, t: u, cut}), a = deal.id === p.id && deal.touched ? deal.a : want, cur = S.offers[p.id]; deal = {id: p.id, n, a, cl: deal.id === p.id ? deal.cl : '', touched: deal.id === p.id && deal.touched, kind};
  const canCl = G.age(p, y) + n > 27, pk = kind === 'sheet' ? G.sheetPicks(a) : null;
  return `<form class="card" id="deal" data-id="${p.id}"><h3>${kind === 'sheet' ? 'Offer sheet' : kind === 'offer' ? (cur ? 'Change your offer' : 'Make an offer') : own ? 'New contract' : 'Sign him'}</h3><p class="mut">He wants about ${money(want)} a year for ${plural(n, 'year')}, starting ${G.seasonName(y)}.${kind === 'offer' && p.offers ? ` ${plural(p.offers, 'team')} called him yesterday.` : ''}</p>
  <div class="deal"><label>Years<select name="n">${Array.from({length: mx}, (_, i) => `<option${i + 1 === n ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label><label>Per year, $M<input name="a" type="number" step="0.05" min="0.5" max="40" value="${(a / 1e6).toFixed(a % 5e4 ? 3 : 2)}"></label>${kind === 'sheet' ? '' : `<label>Clause<select name="cl">${[['', 'None'], ...(canCl ? [['M', 'Partial no-trade'], ['NTC', 'No-trade'], ['NMC', 'No-move']] : [])].map(([k, l]) => `<option value="${k}"${deal.cl === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`}</div>
  ${pk ? `<p class="mut" id="sheet-c">If they don't match, you give ${pk.length ? 'your own ' + pk.map(r => ord(r)).join(', ') + '-round picks' : 'nothing'}.</p>` : ''}<p id="deal-m" role="status"></p><div class="row"><button class="b pri">${kind === 'offer' ? (cur ? 'Update offer' : 'Send offer') : kind === 'sheet' ? 'Send the offer sheet' : 'Offer it'}</button>${cur ? btn('pull', 'Pull offer', {d: {id: p.id}}).replace('<button', '<button type="button"') : ''}${arb ? btn('arb', `Arbitration: one year, ${money(G.arbitrate(p))}`, {d: {id: p.id}}).replace('<button', '<button type="button"') : ''}</div></form>`;
}
function submitDeal(f) {
  const p = P(+f.dataset.id), a = Math.round(+f.a.value * 1e3) * 1e3, n = +f.n.value, cl = f.cl ? f.cl.value : '', m = $('#deal-m'), say = (x, bad) => { m.className = bad ? 'bad' : 'good'; m.textContent = x; };
  if (!a) return say('Enter an amount.', 1);
  if (deal.kind === 'offer') { const bad = G.dealIssue(p, a, n, U()); if (bad) return say(bad, 1); S.offers[p.id] = {a, n, cl}; const v = G.likes(p, a, n, U(), cl); render(); card(p.id); $('#deal-m').className = 'good'; $('#deal-m').textContent = `Offer sent. ${v >= 1.02 ? 'His agent likes it a lot.' : v >= .965 ? 'His agent will consider it.' : 'His agent says it is too low.'} He decides when the day ends.`; return; }
  const own = p.t === U(), r = deal.kind === 'sheet' ? G.offerSheet(p, a, n) : G.negotiate(p, a, n, cl);
  if (r.bad) return say(r.bad, 1);
  if (r.no) return say(r.no + (r.left != null ? ` ${r.left ? plural(r.left, 'more try').replace('trys', 'tries') : 'His agent is done talking for now'}.` : ''), 1);
  if (own) keep(p); G.touch(); $('#dlg').close(); render(); toast(r.matched ? `They matched. ${p.n} stays put.` : `${p.n} signs: ${plural(n, 'year')} at ${money(a)}.`, r.matched);
}

/* ---------- free agents ---------- */
function faTable(l, n, every) {
  const y = G.signYear({t: null}, U()), pf = every ? 'all' : sub('fapos', 'all');
  l = l.filter(p => pf === 'all' || G.grp(p) === pf); l = sorted(l, 'fa', 'ov', {ov: p => p.ov, age: p => -G.age(p, y), ask: p => G.ask(p, askYears(p, y) > 6 ? 6 : askYears(p, y), y, {t: U(), cut: G.faCut()})});
  const more = l.length > n; l = l.slice(0, n);
  return `<div class="scr"><table><thead><tr><th>Player</th>${th('fa', 'ov', 'Rating', 'ov')}${th('fa', 'age', 'Age', 'ov')}<th class="hide">Last season</th>${th('fa', 'ask', 'Asks about', 'ov')}<th></th></tr></thead><tbody>${l.map(p => { const yr = Math.min(6, askYears(p, y)), last = p.s || (p.h && p.h.length ? p.h[p.h.length - 1].slice(2) : null); return `<tr><td>${pn(p)} <span class="mut">${POS[p.pos]}</span></td><td>${ov(p.ov)}</td><td>${G.age(p, y)}</td><td class="hide mut">${last ? h(statLine(p, last)) : ''}</td><td>${money(G.ask(p, yr, y, {t: U(), cut: G.faCut()}))} × ${yr}</td><td>${S.offers[p.id] ? '<span class="tag g">Offer out</span>' : btn('player', S.phase === 'fa' ? 'Offer' : 'Sign', {c: 'sm', d: {id: p.id}})}</td></tr>`; }).join('') || '<tr><td colspan="6" class="mut">Nobody unsigned here right now. Most players come free on July 1.</td></tr>'}</tbody></table></div>${more ? `<div style="margin:10px 0">${btn('more', 'Show more', {d: {k: 'fa'}})}</div>` : ''}`;
}
function faTab() {
  if (S.phase === 'fa') return july();
  if (S.phase === 'playoffs') return '<section><h2>Free agents</h2><p class="mut">Signings are closed during the playoffs. They open again on July 1.</p></section>';
  if (S.phase === 'draft' || S.phase === 'resign') { const l = G.all().filter(p => p.t && p.t !== U() && p.ct && p.st !== 'R' && G.lastYear(p) === S.year && G.expiry(p, S.year) === 'UFA').sort((a, b) => b.ov - a.ov).slice(0, 40); return `<section><h2>Coming on July 1</h2><p class="mut">Players on other teams whose deals are ending. Many will re-sign first.</p><ul class="l">${l.map(p => `<li>${ov(p.ov)}<span class="g">${pn(p)}<small>${POS[p.pos]}, ${G.age(p, S.year + 1)}, ${h(G.tn(p.t))}</small></span><span class="mut num">${money(G.hit(p))}</span></li>`).join('')}</ul></section>`; }
  return market();
}
function market() {
  const rf = S.phase === 'fa' ? G.openRFAs().filter(p => p.t !== U()).sort((a, b) => b.ov - a.ov) : [];
  return `<section><h2>Free agents</h2>${seg('fapos', [['all', 'All'], ['F', 'Forwards'], ['D', 'Defense'], ['G', 'Goalies']], sub('fapos', 'all'))}${faTable(G.freeAgents(), V.n.fa || 30)}</section>${rf.length ? `<section><h2>Offer sheet targets</h2><p class="mut">Restricted free agents still unsigned. Their team can match, and you give up your own picks if it doesn't.</p><ul class="l">${rf.map(p => `<li>${ov(p.ov)}<span class="g">${pn(p)}<small>${POS[p.pos]}, ${G.age(p)}, ${h(G.tn(p.t))}</small></span>${btn('player', 'Offer sheet', {c: 'sm', d: {id: p.id}})}</li>`).join('')}</ul></section>` : ''}`;
}

/* ---------- draft and prospects ---------- */
function draft() {
  if (S.phase !== 'draft') {
    const l = G.org(U()).filter(p => G.age(p) <= 23 && p.ov < 80).sort((a, b) => G.seen(b) - G.seen(a)), y = G.draftYear(), cl = (S.cls[y] || []).map(P).filter(Boolean).slice(0, 32);
    return `<div class="two"><section><h2>Your prospects</h2><ul class="l">${l.slice(0, 30).map(p => p.st === 'R' && !p.ct && S.phase !== 'playoffs' ? prospectLi(p) : `<li>${ov(p.ov)}<span class="g">${pn(p)}<small>${POS[p.pos]}, ${G.age(p)}, could reach ${G.show(G.seen(p))}, ${p.st === 'N' ? 'NHL' : p.st === 'A' ? 'AHL' : 'unsigned'}</small></span></li>`).join('') || '<li class="mut">None.</li>'}</ul></section>
    <div><section><h2>Your picks</h2><ul class="l">${G.picksOf(U()).filter(k => k.y <= y + 2).map(k => `<li><span class="g">${h(G.pickName(k))}</span></li>`).join('')}</ul></section>${cl.length ? `<section><h2>${y} class</h2><ul class="l">${cl.map((p, i) => `<li><span class="mut num" style="width:24px">${i + 1}</span><span class="g">${pn(p)}<small>${POS[p.pos]}${p.jr ? ', ' + h(p.jr) : ''}</small></span><span class="num mut">${G.show(G.seen(p))}</span></li>`).join('')}</ul></section>` : ''}</div></div>`;
  }
  const k = G.onClock(), mine = k && k.t === U(), pf = sub('dpos', 'all'), b = G.board().filter(p => pf === 'all' || G.grp(p) === pf), my = S.picks.filter(x => x.y === S.dr.y && x.t === U()).sort((a, b) => a.n - b.n);
  return `${seasonDone()}<div class="two"><section><h2>${S.dr.y} draft board</h2><p class="mut">"Could reach" is what scouts think. They are often wrong, and more so on later picks.</p>${seg('dpos', [['all', 'All'], ['F', 'Forwards'], ['D', 'Defense'], ['G', 'Goalies']], pf)}<div class="scr"><table><thead><tr><th>Player</th><th>Now</th><th>Could reach</th><th></th></tr></thead><tbody>${b.slice(0, V.n.dr || 25).map(p => `<tr><td><span class="mut num">${p.rk}.</span> ${pn(p)} <span class="mut">${POS[p.pos]}</span><small>${h(p.jr || '')}</small></td><td>${ov(p.ov)}</td><td>${ov(G.seen(p))}</td><td>${mine ? btn('pick', 'Draft', {c: 'sm pri', d: {id: p.id}}) : ''}</td></tr>`).join('')}</tbody></table></div><div style="margin-top:10px">${btn('more', 'Show more', {d: {k: 'dr'}})}</div></section>
  <div><section><h2>Your picks</h2><ul class="l">${my.map(x => { const d = S.dr.done.find(z => z[0] === x.n); return `<li class="${k && x.n === k.n ? 'me' : ''}"><span class="num mut" style="width:34px">${x.n}</span><span class="g">${d ? pn(P(d[2])) : 'Round ' + x.r}${x.o !== U() ? `<small>from ${x.o}</small>` : ''}</span></li>`; }).join('') || '<li class="mut">You have no picks this year.</li>'}</ul><p>${btn('tab', 'Trade picks', {d: {v: 'trade'}})}</p></section>
  <section><h2>Just picked</h2><ul class="l">${S.dr.done.slice(-12).reverse().map(([n, t, id]) => `<li><span class="num mut" style="width:34px">${n}</span>${logo(t)}<span class="g">${P(id) ? pn(P(id)) : ''}<small>${P(id) ? POS[P(id).pos] : ''}</small></span></li>`).join('') || `<li class="mut">${h(G.tn(G.onClock().t))} pick first.</li>`}</ul></section></div></div>`;
}

/* ---------- trades ---------- */
function freshTrade(t) { tr = {a: {t: U(), players: [], picks: [], ret: {}}, b: {t, players: [], picks: [], ret: {}}, say: null}; }
function trade() {
  if (!tr || tr.a.t !== U() || tr.b.t === U()) freshTrade(tr && tr.b.t !== U() ? tr.b.t : G.powerRank().find(t => t !== U()));
  for (const s of [tr.a, tr.b]) { s.players = s.players.filter(i => P(i) && P(i).t === s.t); s.picks = s.picks.filter(i => { const k = S.picks.find(k => k.id === i); return k && k.t === s.t; }); }
  const closed = S.phase === 'playoffs' || (S.phase === 'season' && S.day > G.R.deadline), any = tr.a.players.length + tr.a.picks.length + tr.b.players.length + tr.b.picks.length, both = (tr.a.players.length + tr.a.picks.length) && (tr.b.players.length + tr.b.picks.length);
  const bad = both ? G.tradeCheck(tr.a, tr.b) : [], v = any ? G.tradeView(tr.a, tr.b) : null, y = G.planYear();
  const after = s => { const o = s === tr.a ? tr.b : tr.a, net = o.players.reduce((q, i) => q + G.hitFor(P(i), y) * (1 - (o.ret[i] || 0)), 0) - s.players.reduce((q, i) => q + G.hitFor(P(i), y) * (1 - (s.ret[i] || 0)), 0); return G.capInfo(s.t, y).space - net; };
  const st = G.stage(tr.b.t);
  const side = s => { const l = G.org(s.t).filter(p => p.ct || p.st === 'R' || p.qo), on = l.filter(p => p.st === 'N').sort((a, b) => b.ov - a.ov), pr = l.filter(p => p.st !== 'N').sort((a, b) => G.seen(b) - G.seen(a)).slice(0, 30), other = s === tr.a ? tr.b.t : tr.a.t;
    const it = p => { const on = s.players.includes(p.id), no = G.blocks(p, other); return `<label><input type="checkbox" data-tr="${s === tr.a ? 'a' : 'b'}" data-id="${p.id}"${on ? ' checked' : ''}${no ? ' disabled' : ''}>${ov(p.ov)}<span class="g">${h(p.n)} <span class="mut">${POS[p.pos]}, ${G.age(p)}</span>${injTag(p)}<small>${dealStr(p)}${G.age(p) < 25 ? ', could reach ' + G.show(G.seen(p)) : ''}${no ? `. Won't go to ${other}` : ''}</small></span></label>${on && G.hit(p, y) > 1e6 && p.ct ? `<div class="row" style="padding:4px 12px 8px 39px"><span class="mut">${s.t} keep</span><select data-ret="${s === tr.a ? 'a' : 'b'}" data-id="${p.id}" aria-label="Share of pay kept">${[0, .15, .25, .35, .5].map(r => `<option value="${r}"${(s.ret[p.id] || 0) === r ? ' selected' : ''}>${r * 100}% of his pay</option>`).join('')}</select></div>` : ''}`; };
    return `<div class="tr"><h3>NHL roster</h3>${on.map(it).join('')}<h3>Draft picks</h3>${G.picksOf(s.t).filter(k => k.y <= G.draftYear() + 2).map(k => `<label><input type="checkbox" data-tr="${s === tr.a ? 'a' : 'b'}" data-pk="${k.id}"${s.picks.includes(k.id) ? ' checked' : ''}><span class="g">${h(G.pickName(k))}${k.n ? '' : `<small>likely around ${ord(G.pickSlot(k))}</small>`}</span></label>`).join('')}<h3>AHL and prospects</h3>${pr.map(it).join('')}</div>`; };
  return `${S.inbox.length ? `<section><h2>Trade calls</h2>${S.inbox.map(inboxCard).join('')}</section>` : ''}<section><div class="row sp"><h2>Make a trade</h2><label class="row">With <select data-act="trTeam">${G.TEAMS().filter(t => t !== U()).map(t => `<option value="${t}"${t === tr.b.t ? ' selected' : ''}>${h(G.tn(t))}</option>`).join('')}</select></label></div>
  ${closed ? `<p class="warn">${S.phase === 'playoffs' ? 'Trades open again after the playoffs.' : 'The deadline has passed. Trades open again after the playoffs.'}</p>` : ''}
  <div class="card"><div class="half"><div><p class="mut">You give</p><p>${assetText(tr.a)}</p></div><div><p class="mut">You get</p><p>${assetText(tr.b)}</p></div></div>
  <p class="mut">${h(G.tn(tr.b.t))} are ${st > 0 ? 'trying to win now: they want players who help today' : st < 0 ? 'rebuilding: they want picks and prospects' : 'in the middle: they want fair value'}. Cap space after: you <b class="${after(tr.a) < 0 ? 'bad' : ''}" style="color:${after(tr.a) < 0 ? '' : 'var(--text)'}">${$m(after(tr.a))}</b>, them ${$m(after(tr.b))}.</p>
  ${bad.map(x => `<p class="bad">${h(x)}</p>`).join('')}${tr.say ? `<p class="${tr.say[1] ? 'bad' : 'good'}" role="status">${h(tr.say[0])}</p>` : both && !bad.length ? `<p class="${v.ok ? 'good' : 'warn'}">${v.ok ? 'They would say yes.' : v.short < v.give * .15 + 3 ? 'They are close to yes.' : v.short < v.give * .5 + 10 ? 'They want a good deal more.' : 'They are not interested at this price.'}</p>` : ''}
  <div class="row">${btn('trGo', 'Make the trade', {c: 'pri', off: !both || closed || bad.length > 0 || !(v && v.ok)})}${btn('trBal', 'What would it take?', {off: !(tr.b.players.length + tr.b.picks.length) || closed})}${btn('trClr', 'Clear', {off: !any})}</div></div>
  <div class="half"><div><h3 style="margin-bottom:6px">${logo(U())} Your side</h3>${side(tr.a)}</div><div><h3 style="margin-bottom:6px">${logo(tr.b.t)} ${h(G.tn(tr.b.t))}</h3>${side(tr.b)}</div></div></section>`;
}

/* ---------- league ---------- */
function statTable(l, k) { k = k || 's'; return `<div class="scr"><table><thead><tr><th>Player</th><th>GP</th><th>G</th><th>A</th><th>PTS</th><th>+/−</th></tr></thead><tbody>${l.map(p => `<tr class="${p.t === U() ? 'me' : ''}"><td>${pn(p)} <span class="mut">${p.t || ''}</span></td><td>${p[k][0]}</td><td>${p[k][1]}</td><td>${p[k][2]}</td><td><b>${p[k][1] + p[k][2]}</b></td><td>${p[k][3] > 0 ? '+' : ''}${p[k][3]}</td></tr>`).join('') || '<tr><td colspan="6" class="mut">No games yet.</td></tr>'}</tbody></table></div>`; }
function standT(l, cut) { return `<div class="scr"><table><thead><tr><th>Team</th><th>GP</th><th>W</th><th>L</th><th>OTL</th><th>PTS</th><th class="hide">GF</th><th class="hide">GA</th><th>Diff</th></tr></thead><tbody>${l.map((t, i) => { const r = G.rec(t); return `<tr class="${t === U() ? 'me' : ''} ${i === cut ? 'cut' : ''}"><td>${teamBtn(t, T(t)[1] === 'Rangers' || T(t)[1] === 'Islanders' ? 'NY ' + T(t)[1] : T(t)[0])}</td><td>${G.gpOf(t)}</td><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td><b>${G.pts(t)}</b></td><td class="hide">${r[4]}</td><td class="hide">${r[5]}</td><td>${r[4] - r[5] > 0 ? '+' : ''}${r[4] - r[5]}</td></tr>`; }).join('')}</tbody></table></div>`; }
function league() {
  const v = sub('lg', 'st'); let x = '';
  if (v === 'st') x = `<div class="dv">${['A', 'M', 'C', 'P'].map(d => `<div><h3>${G.DIVS[d]}</h3>${standT(G.table(t => G.div(t) === d), 2)}</div>`).join('')}</div><p class="mut" style="margin-top:10px">The top three in each division make the playoffs, plus the next two in each conference.</p>`;
  if (v === 'sc') { const a = G.all().filter(p => p.s && p.t), g = a.filter(p => p.pos === 'G' && p.s[0] >= Math.max(1, S.day / 14)).sort((x, y) => G.svp(y.s) - G.svp(x.s)); x = `<div class="two"><div><h3>Points</h3>${statTable(G.scorers(a).slice(0, 25))}</div><div><h3>Goals</h3><ul class="l">${a.filter(p => p.pos !== 'G').sort((x, y) => y.s[1] - x.s[1]).slice(0, 10).map(p => `<li>${logo(p.t)}<span class="g">${pn(p)}</span><b class="num">${p.s[1]}</b></li>`).join('')}</ul><h3 style="margin-top:16px">Save percentage</h3><ul class="l">${g.slice(0, 10).map(p => `<li>${logo(p.t)}<span class="g">${pn(p)}<small>${p.s[1]} wins</small></span><b class="num">${G.svp(p.s).toFixed(3).slice(1)}</b></li>`).join('')}</ul></div></div>`; }
  if (v === 'pw') x = `<ul class="l">${G.powerRank().map((t, i) => { const s = G.strength(t); return `<li class="${t === U() ? 'me' : ''}"><span class="mut num" style="width:24px">${i + 1}</span><span class="g">${teamBtn(t)}<small>${recStr(t)}, ${$m(G.capInfo(t, G.planYear()).space)} in cap space</small></span><span class="num mut">Attack ${G.show(s.off)}, defending ${G.show(s.def)}, goalie ${G.show(s.g)}</span></li>`; }).join('')}</ul>`;
  return `<section>${seg('lg', [['st', 'Standings'], ['sc', 'Stats'], ['pw', 'Strength']], v)}<div style="margin-top:14px">${x}</div></section>`;
}
function newsList(l) { return `<ul class="l">${l.slice().reverse().map(n => `<li>${n[5][0] && T(n[5][0]) ? logo(n[5][0]) : ''}<span class="g">${h(n[4])}<small>${n[2] === 'season' ? G.dayDate(n[1], n[0]).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'}) : PHASE[n[2]] + (n[2] === 'playoffs' ? ' ' + G.seasonName(n[0]) : '')}</small></span></li>`).join('') || '<li class="mut">Nothing yet.</li>'}</ul>`; }
function recaps() {
  const v = sub('nw', 'games');
  const l = S.news.filter(n => v === 'all' || (v === 'me' ? n[5].includes(U()) : n[3] === 'trade' || / trade .* for /.test(n[4])));
  const games = () => `<ul class="l">${S.boxes.map((b, i) => [b, i]).reverse().map(([b, i]) => `<li>${logo(b.h === U() ? b.a : b.h)}<span class="g">${boxLine(b)}<small>${b.po ? 'Playoffs' : dstr(b.d)}</small></span>${btn('box', 'Goals and goalies', {c: 'sm', d: {v: i}})}</li>`).join('') || '<li class="mut">Games you play show up here.</li>'}</ul>`;
  return `<section><div class="row sp">${seg('nw', [['games', 'Games'], ['me', 'Your news'], ['tr', 'Trades'], ['all', 'All news']], v)}${S.phase === 'season' ? btn('sched', 'Full schedule') : ''}</div><div>${v === 'games' ? games() : newsList(l.slice(-80))}</div></section>`;
}
function hist() {
  const l = S.hist, w = l.reduce((a, e) => [a[0] + e.rec[0], a[1] + e.rec[1], a[2] + e.rec[2]], [0, 0, 0]);
  return `<section>${l.length ? `<dl class="facts" style="margin-bottom:14px"><div><dt>Seasons</dt><dd>${l.length}</dd></div><div><dt>Record</dt><dd>${w.join('-')}</dd></div><div><dt>Playoffs</dt><dd>${l.filter(e => e.w >= 0).length}</dd></div><div><dt>Stanley Cups</dt><dd>${l.filter(e => e.w === 4).length}</dd></div></dl>` : ''}${S.hist.slice().reverse().map(e => `<div class="card"><h3>${G.seasonName(e.y)}: ${h(G.tn(e.cup))}</h3><p>Beat ${h(G.tn(e.ru))} in the final. Your team (${e.me}) went ${e.rec.slice(0, 3).join('-')}${e.w < 0 ? ' and missed the playoffs' : e.w === 4 ? ' and won it all' : ` and won ${plural(e.w, 'round')}`}.</p><p class="mut">${Object.entries(e.aw).map(([k, a]) => `${k}: ${h(a[1])} (${a[2]})`).join(' · ')}</p></div>`).join('') || '<p class="mut">Finish a season and it shows up here.</p>'}</section>`;
}
function teamCard(t) { const l = G.nhl(t).sort((a, b) => b.ov - a.ov); openCard(`<div class="ph">${logo(t, 64)}<div class="g"><h2 id="dlg-t">${h(G.tn(t))}</h2><p class="mut">${recStr(t)}, ${ord(G.powerRank().indexOf(t) + 1)} in strength, ${$m(G.capInfo(t, G.planYear()).space)} in cap space</p></div>${closeBtn}</div>${t !== U() ? btn('trWith', 'Trade with them', {c: 'pri', d: {t}}) : ''}${contractsT(l, t)}`); }
function boxCard(b) {
  const per = ['', '1st', '2nd', '3rd', 'OT'], tm = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, nm = id => P(id) ? pn(P(id)) : 'Retired player';
  openCard(`<div class="ph"><div class="g"><h2 id="dlg-t">${h(T(b.a)[1])} ${b.as}, ${h(T(b.h)[1])} ${b.hs}</h2><p class="mut">${b.po ? 'Playoffs' : dstr(b.d)}${b.ot === 2 ? ', decided in a shootout' : b.ot ? ', decided in overtime' : ''}</p></div>${closeBtn}</div><ul class="l">${b.ev.map(e => `<li>${logo(e[2])}<span class="g">${nm(e[3])}${e[5] ? ' <span class="tag">Power play</span>' : ''}<small>${e[4].length ? 'from ' + e[4].map(nm).join(', ') : 'unassisted'}</small></span><span class="mut num">${per[e[0]]} ${tm(e[1])}</span></li>`).join('') || '<li class="mut">No goals before the shootout.</li>'}</ul><p>${[[b.a, b.ga, b.sa[1]], [b.h, b.gh, b.sa[0]]].map(([t, g]) => { const other = t === b.a ? b.h : b.a, ga = b.ev.filter(e => e[2] === other).length, sa = t === b.a ? sides(b, 'a') : sides(b, 'h'); return `${nm(g)} stopped ${sa - ga} of ${sa}`; }).join('. ')}.</p>`);
}
const sides = (b, w) => w === 'a' ? b.sa[1] : b.sa[0];
function schedCard() {
  const u = U(), l = S.sched.filter(g => G.T(g[1]) === u || G.T(g[2]) === u);
  openCard(`<div class="ph"><h2 id="dlg-t" class="g">Schedule</h2>${closeBtn}</div><ul class="l">${l.map(g => { const hm = G.T(g[2]) === u, o = G.T(hm ? g[1] : g[2]), pl = g.length > 3, w = pl && (hm ? g[4] > g[3] : g[3] > g[4]), bi = pl ? S.boxes.findIndex(b => !b.po && b.d === g[0]) : -1; return `<li>${logo(o)}<span class="g">${hm ? 'vs' : 'at'} ${h(T(o)[1])}<small>${dstr(g[0])}</small></span>${pl ? `<b class="num ${w ? 'good' : 'bad'}">${w ? 'W' : 'L'} ${Math.max(g[3], g[4])}–${Math.min(g[3], g[4])}${g[5] ? (g[5] === 2 ? ' SO' : ' OT') : ''}</b>` : ''}${bi >= 0 ? btn('box', 'Box', {c: 'sm', d: {v: bi}}) : ''}</li>`; }).join('')}</ul>`);
}
function teamsCard() { openCard(`<div class="ph"><h2 id="dlg-t" class="g">Look at a team</h2>${closeBtn}</div><div class="dv">${['A', 'M', 'C', 'P'].map(d => `<div><h3>${G.DIVS[d]}</h3><div class="pick">${G.TEAMS().filter(t => G.div(t) === d).map(t => `<button data-act="team" data-t="${t}"${t === U() ? ' aria-pressed="true"' : ''}>${logo(t, 28)}<span>${h(G.tn(t))}<small>${recStr(t)}</small></span></button>`).join('')}</div></div>`).join('')}</div>`); }
function menu() { openCard(`<div class="ph"><h2 id="dlg-t" class="g">Menu</h2>${closeBtn}</div><p class="mut">The game saves itself in this browser. Download a file to move it or keep a copy.</p><div class="row">${btn('dl', 'Download save')}<label class="b">Load a save file<input type="file" id="file" accept=".json" hidden></label></div><label class="row"><input type="checkbox" id="nofire" style="width:20px;height:20px"${S.noFire ? ' checked' : ''}> The owner can't fire me</label><div class="row">${btn('quitA', 'Start a new game')}</div>`); }

/* ---------- running the calendar ---------- */
function run(step, done, label) {
  if (busy) return; busy = true; $('#bar').innerHTML = `<div class="m"><b>${label}</b> <span id="run"></span></div><div class="row">${btn('stop', 'Stop')}</div>`; run.stop = false;
  const go = () => { const t = performance.now(); let more = true; try { while (more && performance.now() - t < 40) more = !run.stop && step(); } catch (e) { busy = false; console.error(e); toast('Something went wrong and the game stopped there.', 1); render(); return; } if (more) { const r = $('#run'); if (r) r.textContent = S.phase === 'season' ? `${dstr(S.day)}, ${recStr(U())}` : ''; setTimeout(go, 0); } else { busy = false; if (done) done(); render(); } };
  setTimeout(go, 0);
}
function play(v) {
  const b0 = S.box, d0 = S.day, inb = S.inbox.length, ng = G.nextGame(), y = S.year;
  run(() => {
    if (S.phase !== 'season') return false; if (G.blocked().length) return false;
    if (v === 'dead' && S.day > G.R.deadline - 1 && S.day > d0) return false;
    if (v === 'week' && S.day >= d0 + 7) return false;
    if (v !== 'end' && v !== 'game' && S.inbox.length > inb) { toast('A team is calling about a trade.'); return false; }
    G.simDay(); return S.phase === 'season' && !(v === 'game' && (S.box !== b0 || !ng));
  }, () => { V.tab = 'home'; sel = null; }, v === 'game' ? 'Playing' : 'Playing games:');
}
function po(v) { const r = S.po.r, b0 = S.box; run(() => { if (S.cup) return false; G.poDay(); return !S.cup && (v === 'all' || (v === 'round' && S.po.r === r) || (v === 'game' && S.box === b0 && S.po.r === r && G.alive(U()))); }, () => { V.tab = 'home'; if (S.cup === U()) toast('You won the Stanley Cup!'); }, 'Playing'); }
function swap(s) {
  const u = U(), L = G.lines(u); if (!sel) { sel = s; return render(1); } if (sel === s) { sel = null; return render(1); }
  const a = slotId(L, sel), b = slotId(L, s), kind = x => x[0] === 'X' ? G.grp(P(+x.slice(1))) : x[0];
  if (kind(sel) !== kind(s)) { sel = s; toast('Swap forwards with forwards, defensemen with defensemen, goalies with goalies.', 1); return render(1); }
  const put = (x, id) => { if (x[0] === 'G') L.G[+x[2]] = id; else if (x[0] !== 'X') L[x[0]][+x[1]][+x[2]] = id; };
  if (sel[0] === 'X' && s[0] === 'X') { sel = s; return render(1); }
  put(sel, b); put(s, a); S.teams[u].lines = L; sel = null; G.touch(); render();
}
function loadFile(f) { const r = new FileReader(); r.onload = () => { try { const x = JSON.parse(r.result); if (!x || x.v !== 1 || !x.players || !x.teams || !x.teams[x.user] || !Array.isArray(x.sched)) throw 0; S = G.load(DATA, x); V = {tab: 'home', sub: {}, sort: {}, n: {}}; tr = null; if ($('#dlg').open) $('#dlg').close(); render(); toast('Save loaded.'); } catch (e) { toast("That file isn't an NHL GM save.", 1); } }; r.readAsText(f); }

const A = {
  tab: d => { V.tab = d.v; sel = null; if (tr) tr.say = null; render(1); scrollTo(0, 0); const b = $(`#tabs [data-v="${d.v}"]`); if (b) b.focus({preventScroll: true}); }, teams: teamsCard, go: d => { const r = plan(); if (r.go[d.id]) delete r.go[d.id]; else r.go[d.id] = 1; render(); }, sub: d => { V.sub[d.k] = d.v; sel = null; render(1); }, sort: d => { V.sort[d.k] = d.v; const dl = $('#dlg'); render(1); if (dl.open) dl.close(); }, more: d => { V.n[d.k] = (V.n[d.k] || 25) + 40; render(1); },
  setup: d => { setup.fresh = +d.v; start(); }, new: d => { S = G.start(DATA, d.t, {fresh: setup.fresh}); V = {tab: 'home', sub: {}, sort: {}, n: {}}; tr = null; render(); scrollTo(0, 0); },
  take: d => { G.takeTeam(d.t); tr = null; render(); }, close: () => $('#dlg').close(), menu, player: d => { deal = {}; card(+d.id); }, team: d => teamCard(d.t), box: d => boxCard(S.boxes[+d.v]), sched: schedCard,
  stop: () => { run.stop = true; }, play: d => play(d.v), po: d => po(d.v),
  next: () => { if (busy) return; const was = S.phase; G.advance(); V.tab = was === 'playoffs' ? 'draft' : 'home'; sel = null; render(); scrollTo(0, 0); },
  fix: () => { G.setRoster(U()); G.touch(); const b = G.rosterIssues(U()); render(); toast(b.length ? 'Staff did what they could. ' + b[0].x + ' Trade someone away to fix it.' : 'Roster fixed.', b.length); },
  best: () => { G.setRoster(U()); S.teams[U()].lines = null; G.touch(); render(); }, autoL: () => { S.teams[U()].lines = null; sel = null; G.touch(); render(); }, slot: d => swap(d.s),
  down: d => { const p = P(+d.id); if (G.needsWaivers(p) && !d.sure && p.ov >= 68) return openCard(`<div class="ph"><h2 id="dlg-t" class="g">Put ${h(p.n)} on waivers?</h2>${closeBtn}</div><p>He is too experienced to go to the AHL freely. Any team can claim him, and you would lose him for nothing.</p><div class="row">${btn('down', 'Put him on waivers', {c: 'pri', d: {id: p.id, sure: 1}})}${btn('close', 'Keep him up')}</div>`); const t = G.sendDown(p); G.touch(); if ($('#dlg').open) $('#dlg').close(); render(); toast(t ? `${G.tn(t)} claimed ${p.n}.` : `${p.n} goes to the AHL.`, !!t); },
  up: d => { const p = P(+d.id); G.callUp(p); G.touch(); if ($('#dlg').open) $('#dlg').close(); render(); toast(`${p.n} is up with the team.`); },
  elc: d => { const p = P(+d.id), e = G.signELC(p); G.touch(); if (e) return toast(e, 1); if ($('#dlg').open) $('#dlg').close(); render(); toast(`${p.n} signs his entry-level deal.`); },
  relA: d => openCard(`<div class="ph"><h2 id="dlg-t" class="g">Give up ${h(P(+d.id).n)}'s rights?</h2>${closeBtn}</div><p>You can't get them back.</p><div class="row">${btn('rel', 'Give them up', {c: 'pri', d})}${btn('close', 'Keep them')}</div>`), rel: d => { G.release(P(+d.id)); G.touch(); $('#dlg').close(); render(); },
  boA: d => { const p = P(+d.id), b = G.buyoutPlan(p); openCard(`<div class="ph"><h2 id="dlg-t" class="g">Buy out ${h(p.n)}?</h2>${closeBtn}</div><p>He gets ${b.f > .5 ? 'two-thirds' : 'one-third'} of the pay he has left, spread over ${plural(b.n * 2, 'season')}. You save ${$m(b.save)} of cap next season.</p><div class="scr"><table><thead><tr><th>Season</th><th>Cap charge</th></tr></thead><tbody>${Object.entries(b.y).map(([y, v]) => `<tr><td>${G.seasonName(+y)}</td><td>${money(v)}</td></tr>`).join('')}</tbody></table></div><div class="row">${btn('bo', 'Buy him out', {c: 'pri', d})}${btn('close', 'Keep him')}</div>`); }, bo: d => { const p = P(+d.id); G.buyout(p); G.touch(); $('#dlg').close(); render(); toast(`${p.n} is bought out.`); },
  qo: d => { const p = P(+d.id); if (p.qo) delete p.qo; else { p.qo = 1; delete plan().go[p.id]; } if ($('#dlg').open) $('#dlg').close(); render(); }, qoAll: () => { for (const p of G.expiring(U())) if (G.expiry(p, S.year) === 'RFA' && !plan().go[p.id] && (p.ov >= 66 || G.seen(p) >= 73)) p.qo = 1; render(); },
  arb: d => { const p = P(+d.id), a = G.arbitrate(p), y = G.signYear(p, U()); G.makeDeal(p, a, 1, y, {}); keep(p); if (p.st !== 'N' && p.ov >= 70) p.st = 'N'; G.news('team', `${p.n} is awarded ${money(a)} for one year in arbitration.`, [U()]); G.touch(); $('#dlg').close(); render(); toast(`One year at ${money(a)}.`); },
  pull: d => { delete S.offers[+d.id]; if ($('#dlg').open) $('#dlg').close(); render(); }, match: d => { G.answerSheet(+d.v, true); G.touch(); render(); }, nomatch: d => { G.answerSheet(+d.v, false); G.touch(); render(); },
  sim: d => { G.draftTo(d.v); G.touch(); V.tab = S.phase === 'draft' ? 'draft' : 'home'; render(); }, pick: d => { const p = P(+d.id); G.draftPlayer(+d.id); G.touch(); if ($('#dlg').open) $('#dlg').close(); if (S.phase !== 'draft') V.tab = 'home'; render(); toast(`You take ${p.n}.`); }, auto: () => A.pick({id: G.board()[0].id}),
  trd: d => { const p = P(+d.id), mine = p.t === U(); if (mine) { if (!tr) freshTrade(G.powerRank().find(t => t !== U())); if (!tr.a.players.includes(p.id)) tr.a.players.push(p.id); } else { if (!tr || tr.b.t !== p.t) freshTrade(p.t); if (!tr.b.players.includes(p.id)) tr.b.players.push(p.id); } tr.say = null; if ($('#dlg').open) $('#dlg').close(); V.tab = 'trade'; render(1); scrollTo(0, 0); }, trWith: d => { freshTrade(d.t); $('#dlg').close(); V.tab = 'trade'; render(1); scrollTo(0, 0); },
  trClr: () => { freshTrade(tr.b.t); render(1); }, trBal: () => { const n = G.balance(tr.a, tr.b); if (n) { tr.a.players = [...n.players]; tr.a.picks = [...n.picks]; const bad = G.tradeCheck(tr.a, tr.b); tr.say = bad.length ? null : ['They would take this.', 0]; } else tr.say = ["Nothing you have would get this done.", 1]; render(1); },
  trGo: () => { if (G.tradeCheck(tr.a, tr.b).length || !G.tradeView(tr.a, tr.b).ok) return render(1); const x = G.doTrade(tr.a, tr.b); G.touch(); freshTrade(tr.b.t); render(); toast('Trade done. ' + x); },
  inYes: d => { const o = S.inbox[+d.v], bad = G.tradeCheck(o.a, o.b), gone = [...o.a.players, ...o.b.players].some(i => !P(i)) || o.a.players.some(i => P(i).t !== o.a.t) || o.b.players.some(i => P(i).t !== U()) || o.a.picks.some(i => S.picks.find(k => k.id === i).t !== o.a.t); S.inbox.splice(+d.v, 1); if (gone || bad.length) { render(); return toast(gone ? 'That offer is off: someone in it has moved.' : bad[0], 1); } const x = G.doTrade(o.a, o.b); G.touch(); render(); toast('Trade done. ' + x); }, inNo: d => { S.inbox.splice(+d.v, 1); render(); },
  inOpen: d => { const o = S.inbox[+d.v]; tr = {a: {t: U(), players: o.b.players.slice(), picks: o.b.picks.slice(), ret: {}}, b: {t: o.a.t, players: o.a.players.slice(), picks: o.a.picks.slice(), ret: {}}, say: null}; V.tab = 'trade'; render(1); scrollTo(0, 0); },
  dl: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], {type: 'application/json'})); a.download = `nhl-gm-${U()}-${S.year}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  quitA: () => openCard(`<div class="ph"><h2 id="dlg-t" class="g">Start over?</h2>${closeBtn}</div><p>Picking a new team replaces this game. Download it first if you want to keep it.</p><div class="row">${btn('dl', 'Download save')}${btn('quit', 'Start a new game', {c: 'pri'})}${btn('close', 'Keep playing')}</div>`), quit: () => { $('#dlg').close(); S = null; start(); scrollTo(0, 0); }
};
document.addEventListener('click', e => { if (e.target.id === 'dlg') return $('#dlg').close(); const b = e.target.closest('button[data-act]'); if (!b || b.disabled || (busy && b.dataset.act !== 'stop')) return; e.preventDefault(); A[b.dataset.act]({...b.dataset}); });
document.addEventListener('submit', e => { if (e.target.id === 'deal') { e.preventDefault(); submitDeal(e.target); } });
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'file' && t.files[0]) return loadFile(t.files[0]); if (t.id === 'nofire') { S.noFire = t.checked ? 1 : 0; return save(); }
  if (d.sub) { V.sub[d.sub] = t.value; render(1); const f = document.querySelector(`[data-sub="${d.sub}"]`); if (f) f.focus({preventScroll: true}); return; }
  if (d.act === 'trTeam') { const keep = tr.a; freshTrade(t.value); tr.a = keep; return render(1); }
  if (d.tr) { const s = tr[d.tr], l = d.pk ? s.picks : s.players, id = +(d.pk || d.id), i = l.indexOf(id); if (i < 0) l.push(id); else { l.splice(i, 1); delete s.ret[id]; } tr.say = null; render(1); const f = document.querySelector(`[data-tr="${d.tr}"][data-${d.pk ? 'pk' : 'id'}="${id}"]`); if (f) f.focus({preventScroll: true}); return; }
  if (d.ret) { const s = tr[d.ret]; if (+t.value) s.ret[d.id] = +t.value; else delete s.ret[d.id]; tr.say = null; return render(1); }
  if (t.form && t.form.id === 'deal') { const f = t.form; deal.cl = f.cl ? f.cl.value : ''; if (t.name === 'n') { deal.n = +t.value; deal.touched = false; card(+f.dataset.id); } else if (t.name === 'a') { deal.a = Math.round(+t.value * 1e3) * 1e3; deal.touched = true; if (deal.kind === 'sheet') card(+f.dataset.id); } }
});
window.addEventListener('error', () => { busy = false; });

(async () => { let s = null; try { s = await tx('readonly', o => o.get('save')); } catch (e) { /* private window: play without saving */ } if (s) { try { S = G.load(DATA, JSON.parse(s)); } catch (e) { S = null; } } ready = true; if (here()) render(1); if (window.NHLPAGES) NHLPAGES.game(); })();
let ready = false;
window.NHLUI = {get S() { return S; }, show() { if (ready && !busy) render(1); }, where: () => S ? `${U()}: ${PHASE[S.phase].toLowerCase()} ${S.phase === 'season' ? `${G.seasonName(S.year)}, ${dstr(S.day)}` : S.phase === 'draft' ? S.dr.y : S.year + (S.phase === 'resign' ? 1 : 0)}` : ''};
})();
