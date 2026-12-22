"""Checks on the saved draft classes. Run: python -m unittest tests.test_classes"""
import json, pathlib, unittest
here = pathlib.Path(__file__).parent.parent
J = lambda f: json.loads((here / f).read_text(encoding="utf-8"))
D, C = J("draft.json"), J("classes.json")
BOARDS = {str(D["year"]): D["pr"], **C}
POS = {"QB", "RB", "WR", "TE", "T", "IOL", "EDGE", "IDL", "LB", "CB", "S"}


class Classes(unittest.TestCase):
    def test_no_board_needs_made_up_names(self):
        """index.html fills any board shorter than 288 (PRN) with made-up prospects"""
        for y, c in BOARDS.items():
            self.assertGreaterEqual(len(c), 288, y)

    def test_every_position_is_there(self):
        for y, c in BOARDS.items():
            for p in POS:
                self.assertGreaterEqual(sum(x[1] == p for x in c), 8, (y, p))

    def test_rows(self):
        for y, c in BOARDS.items():
            for x in c:
                self.assertTrue(len(x) == 3 and all(x) and x[1] in POS, (y, x))

    def test_nobody_is_in_two_classes(self):
        names = [x[0].lower() for c in BOARDS.values() for x in c]
        self.assertEqual([n for n in set(names) if names.count(n) > 1], [])
