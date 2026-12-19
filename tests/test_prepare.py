"""Small, synthetic photographs exercise the same path as a real curation."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from PIL import Image

from tools.prepare_photos import prepare, selected_rows


class PreparationTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory(prefix="gallery-test-")
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.source = self.root / "original.jpg"
        self.manifest = self.root / "curation.json"
        self.catalog = self.root / "public/photos.json"
        self.item = {
            "id": "river_7", "category": "night", "include": True,
            "status": "finished", "source": self.source.name, "alt": "Dusk over water",
        }

    def source_image(self, color):
        exif = Image.Exif()
        exif[271], exif[306], exif[274] = "Camera name", "2020:06:01 01:23:45", 6
        Image.new("RGB", (900, 450), color).save(self.source, exif=exif)

    def run_manifest(self, *rows):
        self.manifest.write_text(json.dumps(rows), encoding="utf-8")
        prepare(self.manifest, self.root)
        return json.loads(self.catalog.read_text(encoding="utf-8"))

    def test_selected_finished_only_and_no_implicit_metadata(self):
        self.source_image("red")
        rows = self.run_manifest(
            dict(self.item, editNote="draft note", title="private caption"),
            dict(self.item, status="draft", source="missing.png"),
            dict(self.item, include=False),
            dict(self.item, include="yes"),
        )
        self.assertEqual(len(rows), 1)
        photo = rows[0]
        self.assertEqual(photo["filename"], "river_7.webp")
        self.assertEqual(photo["alt"], self.item["alt"])
        self.assertEqual((photo["width"], photo["height"]), (450, 900))
        self.assertFalse({"source", "editNote", "title", "camera", "date"}.intersection(photo))
        for key, edge in [("space", 360), ("thumb", 720), ("src", 900)]:
            with Image.open(self.root / "public" / photo[key].lstrip("/")) as image:
                self.assertEqual(image.size, (edge // 2, edge))
                self.assertFalse(image.getexif())
        with Image.open(self.source) as original:
            self.assertEqual(original.getexif()[271], "Camera name")

    def test_replacing_a_photo_with_the_same_id_updates_all_sizes(self):
        self.source_image("red")
        self.run_manifest(self.item)
        self.source_image("blue")
        item = dict(self.item, filename="river.jpg", camera="Camera", date="2026-02-04")
        row, = self.run_manifest(item)
        for field in ("filename", "camera", "date"):
            self.assertEqual(row[field], item[field])
        for field in ("space", "thumb", "src"):
            with Image.open(self.root / "public" / row[field].lstrip("/")) as image:
                red, _, blue = image.getpixel((1, 1))
                self.assertGreater(blue, red)

    def test_bad_records_are_not_silently_promoted(self):
        for rows in [
            [], [dict(self.item, status=None)], [dict(self.item, status="draft")],
            [dict(self.item, id="../bad")], [dict(self.item, category="other")],
            [dict(self.item, camera={})], [self.item, dict(self.item, id="RIVER_7")],
        ]:
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                selected_rows(rows)
        with self.assertRaises(ValueError):
            self.run_manifest(dict(self.item, source="public/photos/river_7-view.webp"))

    def test_invalid_input_preserves_the_last_publication(self):
        self.source_image("red")
        self.run_manifest(self.item)
        self.source_image("blue")
        public = self.root / "public"

        def current():
            return {p: p.read_bytes() for p in public.rglob("*") if p.is_file()}

        before = current()
        with self.assertRaises(FileNotFoundError):
            self.run_manifest(self.item, dict(self.item, id="other", source="missing.jpg"))
        self.assertEqual(current(), before)
        with self.assertRaises(ValueError):
            self.run_manifest(dict(self.item, filename="folder/name.jpg"))
        self.assertEqual(current(), before)
