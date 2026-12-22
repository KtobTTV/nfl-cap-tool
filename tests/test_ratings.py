"""Checks on the saved ratings. Run: python -m unittest tests.test_ratings"""
import json, pathlib, unittest
here = pathlib.Path(__file__).parent.parent
J = lambda f: json.loads((here / f).read_text(encoding="utf-8"))
B, R, M, O, E = J("ratings_base.json"), J("ratings.json"), J("madden.json"), J("otc.json"), J("estimates.json")["e"]
ROWS = {str(r[4]): r for t in O.values() for r in t["pl"]}
G = {"LT": "OT", "RT": "OT", "LG": "IOL", "RG": "IOL", "C": "IOL"}
N = {"QB": 32, "RB": 32, "WR": 96, "TE": 32, "OT": 64, "IOL": 96, "EDGE": 64, "IDL": 64, "LB": 64, "CB": 96, "S": 64, "K": 32, "P": 32}


class Ratings(unittest.TestCase):
    def by(self):
        o = {}
        for i, r in ROWS.items():
            o.setdefault(G.get(r[1], r[1]), []).append((R["r"][i][0], i))
        return {g: sorted(v, reverse=True) for g, v in o.items()}

    def test_base(self):
        self.assertEqual(sorted(B), ["2022", "2023", "2024", "2025"])
        for d in B.values():
            self.assertGreater(len(d), 1350); self.assertTrue(all(-5 < v[1] < 5 for v in d.values()))

    def test_everyone_rated_in_range(self):
        self.assertEqual(set(ROWS) - set(R["r"]), set())
        for o, q, s in R["r"].values():
            self.assertTrue(40 <= o <= 99 and q in (0, 1) and all(40 <= x <= 99 for x in s))

    def test_madden_players_keep_their_madden_rating(self):
        on = [i for i in M["r"] if i in ROWS]; self.assertGreater(len(on), 1500)
        for i in on: self.assertEqual(R["r"][i][:2], [max(40, M["r"][i][0]), 0], ROWS[i][0])

    def test_average_starter(self):
        for g, v in self.by().items():
            if g in N:
                a = [x for x, _ in v[:N[g]]]; self.assertTrue(75 <= sum(a) / len(a) <= 90, (g, sum(a) / len(a)))
                self.assertGreaterEqual(a[0], 85, g)

    def test_backups_can_be_told_apart(self):
        for g, v in self.by().items():
            self.assertLess(sum(x == 40 for x, _ in v) / len(v), .1, g)

    def test_best_players_are_not_guesses(self):
        for g, v in self.by().items():
            if g in N:
                self.assertEqual([ROWS[i][0] for _, i in v[:10] if R["r"][i][1] and ROWS[i][0] != "Lane Johnson"], [], g)

    def test_long_absence_is_not_the_floor(self):
        """A starter from earlier seasons who missed most of 2026 still rates above a backup"""
        out = [i for i in ROWS if i in E and E[i][3] and E[i][3] > .8 and (E[i][4] or 0) < .1 and E[i][0] > .02]
        self.assertTrue(out)
        for i in out: self.assertGreater(R["r"][i][0], 60, ROWS[i][0])

    def test_missed_time_is_not_lost_ability(self):
        """An established passer who was hurt for most of 2026 still rates as a clear starter"""
        i = next(i for i, r in ROWS.items() if r[0] == "Lamar Jackson" and r[1] == "QB")
        if (E[i][4] or 0) < .5: self.assertGreaterEqual(R["r"][i][0], 83)

    def test_skills_match_names(self):
        for i, r in ROWS.items():
            g = G.get(r[1], r[1]); s = R["r"][i][2]
            self.assertEqual(len(s), len(R["skills"].get(g, [])), r[0])


if __name__ == "__main__":
    unittest.main()
