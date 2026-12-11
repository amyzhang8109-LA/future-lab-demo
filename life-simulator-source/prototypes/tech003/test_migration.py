import json
import unittest
from pathlib import Path
from engine import legacy_projection

class Migration(unittest.TestCase):
    def test_original_save_is_not_rewritten(self):
        path = Path(__file__).resolve().parents[2] / 'tests/legacy-1955-v3-save.json'
        original = path.read_bytes()
        old = json.loads(original)
        view = legacy_projection(old)
        self.assertEqual((view['year'], view['personal'], view['family']), (1955, 516, None))
        self.assertEqual(view['rng'], old['rng'])
        self.assertEqual(original, path.read_bytes())

    def test_historical_degree_kept_without_invented_evidence(self):
        old = dict(version=3, rng={}, life=dict(birthYear=1960, age=18, education='本科', school='77 级', job='', cash=0))
        view = legacy_projection(old)
        self.assertEqual(view['credential'], '本科')
        self.assertEqual(view['receipts'], [])
        self.assertIsNone(view['enrollment'])
