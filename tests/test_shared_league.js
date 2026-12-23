// Shared leagues: two players' moves on the same plan. Run with: node tests/test_shared_league.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const page = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const take = (from, to) => { const i = page.indexOf(from), j = page.indexOf(to, i); assert(i >= 0 && j > i, from); return page.slice(i, j); };
const { diff, patch } = new Function(take("function mpCopy", "function mpSeats") + take("function mpDiff", "/* May this player") + "return {diff:mpDiff,patch:mpPatch}")();
const copy = o => JSON.parse(JSON.stringify(o));
const base = { sign: { "DET:1": { t: "DET", cost: 5 } }, offers: {}, cut: {}, draft: { res: [1], own: {} }, season: { tr: [], gm: {} } };
const change = f => { const o = copy(base); f(o); return o; };
const both = (a, b) => { const out = copy(b); return patch(out, diff(base, a)) ? out : null; };

// different players' moves both stay
let r = both(change(o => { o.sign["GB:2"] = { t: "GB", cost: 3 }; }), change(o => { o.cut["DET:9"] = { dead: [1] }; }));
assert(r.sign["GB:2"].t === "GB" && r.cut["DET:9"]);
// two offers to one free agent both stay
r = both(change(o => { o.offers.x = { GB: { cost: 9 } }; }), change(o => { o.offers.x = { DET: { cost: 8 } }; }));
assert.deepStrictEqual(r.offers.x, { DET: { cost: 8 }, GB: { cost: 9 } });
// signing the same man: the second one loses
assert.strictEqual(both(change(o => { o.sign.z = { t: "GB", cost: 3 }; }), change(o => { o.sign.z = { t: "DET", cost: 4 }; })), null);
// two draft picks at once: the second one loses
assert.strictEqual(both(change(o => { o.draft.res.push(7); }), change(o => { o.draft.res.push(8); })), null);
// taking a move back leaves nothing behind
r = both(change(o => { delete o.sign["DET:1"]; }), change(o => { o.cut["GB:1"] = { dead: [2] }; }));
assert.deepStrictEqual(r.sign, {});
// an empty record never wipes out a full one
r = both(change(o => { o.season.gm.GB = {}; }), change(o => { o.season.gm.GB = { f: 90 }; }));
assert.strictEqual(r.season.gm.GB.f, 90);
console.log("shared league merge: ok");
