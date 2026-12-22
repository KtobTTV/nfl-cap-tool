"""Checks on the prices the page uses. Run: python -m unittest tests.test_prices"""
import json, pathlib, re, unittest
here = pathlib.Path(__file__).parent.parent
J = lambda f: json.loads((here / f).read_text(encoding="utf-8"))


class Prices(unittest.TestCase):
    def setUp(self):
        self.e = J("estimates.json")["e"]
        self.pl = {str(r[4]): r for t in J("otc.json").values() for r in t["pl"]}

    def test_page_uses_the_league_cap(self):
        lc = J("league_cap.json")
        page = re.search(r'"lc":({[^}]*})', (here / "index.html").read_text(encoding="utf-8"))
        self.assertEqual(json.loads(page.group(1)), lc)
        self.assertTrue(all(250 < v < 600 for v in lc.values()))

    def test_kickers_have_a_production_score(self):
        k = [self.e[i][5] for i, r in self.pl.items() if r[1] == "K" and i in self.e]
        self.assertGreater(sum(v is not None for v in k), 20)

    def test_young_stars_are_not_priced_as_cut_players(self):
        """The best of the last two draft classes must be priced like the best of the class before them"""
        y = J("estimates.json")["y"]
        top = lambda t: sum(sorted((self.e[i][0] for i, r in self.pl.items() if r[3] == t and i in self.e), reverse=True)[:25])
        self.assertGreater(top(y + 1), .6 * top(y))

    def test_ranges_and_length_odds(self):
        for x in self.e.values():
            self.assertEqual(sum(x[7]), 100)
            a, b, c, d = x[6]
            self.assertTrue(0 < a <= b <= 100 <= c <= d)

    def test_guarantees_and_snapshot(self):
        g = [x[8] for x in self.e.values() if x[0] > .015]
        self.assertTrue(all(0 <= v <= 100 for v in g))
        self.assertTrue(35 < sum(g) / len(g) < 75)
        y = J("estimates.json")["y"]
        f = sorted((here / "price_history" / str(y)).glob("*.json"))[-1]
        s = json.loads(f.read_text(encoding="utf-8"))
        self.assertEqual(s["y"], y)
        self.assertEqual({k: v[1] for k, v in s["e"].items()}, {k: v[0] for k, v in self.e.items()})


if __name__ == "__main__":
    unittest.main()
