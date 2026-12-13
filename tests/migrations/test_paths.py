"""Exercise the two migration policies without importing a database driver."""
from pathlib import Path
from unittest import TestCase
from unittest.mock import Mock
from runpy import run_path


ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS = ROOT / "scripts" / "migrations"
paths = run_path(str(MIGRATIONS / "migrate_image_paths.py"))
prefix = run_path(str(MIGRATIONS / "migrate_image_prefix.py"))


class MigrationTests(TestCase):
    def test_environment_stays_at_root(self):
        for module in [paths, prefix]:
            self.assertEqual(module["ENV"], ROOT / ".env")

    def test_gi_policy_differs(self):
        path = "assets/games/genshin-impact/weapons/Test.webp"
        self.assertEqual(paths["convert"](path, "gi"), ("gi/weapons/Test.webp", "change"))
        self.assertEqual(prefix["convert"](path, "gi"), (path, "excluded"))

    def test_prefix_plan_filters_games_and_preserves_case(self):
        collection = Mock()
        collection.find.return_value.sort.return_value = [
            {"_id": 1, "game": "hsr", "imagePath": "hsr/characters/Anna.png",
             "signatureWeapon": {"imagePath": "assets/games/honkai-star-rail/LightCones/ABC.png"}}
        ]
        _, entries = prefix["plan"](collection, ["gi", "hsr"])
        self.assertEqual(collection.find.call_args.args[0], {"game": {"$in": ["hsr"]}})
        changes = entries[0]["changes"]
        self.assertEqual(list(changes), ["signatureWeapon.imagePath"])
        self.assertEqual(changes["signatureWeapon.imagePath"]["new"], "hsr/equipment/ABC.png")

    def test_unknown_formats_stay_untouched(self):
        for module in [paths, prefix]:
            for path in ["hsr/../file", "https://example.test/image", "gi/characters/a.png"]:
                self.assertEqual(module["convert"](path, "hsr")[0], path)
