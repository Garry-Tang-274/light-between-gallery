"""Prepare finished work for the gallery without publishing local names or edit notes."""
import argparse
import io
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = {"wild", "street", "city", "night", "nature"}
SIZES = [("space", 360, 76), ("thumb", 720, 80), ("view", 2560, 88)]


def open_photo(source):
    if source.suffix.lower() in {".nef", ".cr2", ".arw", ".dng"}:
        import rawpy

        with rawpy.imread(str(source)) as raw:
            try:
                thumb = raw.extract_thumb()
                if thumb.format == rawpy.ThumbFormat.JPEG:
                    return Image.open(io.BytesIO(thumb.data))
                return Image.fromarray(thumb.data)
            except rawpy.LibRawNoThumbnailError:
                return Image.fromarray(raw.postprocess(use_camera_wb=True, half_size=True))
    if source.suffix.lower() in {".heic", ".heif"}:
        import pillow_heif
        pillow_heif.register_heif_opener()
    return Image.open(source)


def selected_rows(records):
    selected = []
    seen = set()
    for item in records:
        if item.get("include") is not True:
            continue
        if not item.get("status"):
            raise ValueError("Mark selected work as status: finished before preparing it.")
        if item["status"] != "finished":
            continue
        pid = item["id"]
        if not isinstance(pid, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", pid) or pid.lower() in seen:
            raise ValueError(f"Invalid or duplicate public photo ID: {pid}")
        if item["category"] not in CATEGORIES:
            raise ValueError(f"Unknown category for {pid}")
        for key in ("alt", "date", "camera"):
            if key in item and not isinstance(item[key], str):
                raise ValueError(f"Expected a public text label for {pid}: {key}")
        seen.add(pid.lower())
        selected.append(item)
    if not selected:
        raise ValueError("Select at least one finished photograph.")
    return selected


def prepare(manifest, root=ROOT):
    records = json.loads(manifest.read_text(encoding="utf-8-sig"))
    rows = selected_rows(records)
    public = root / "public"
    output = public / "photos"
    output.mkdir(parents=True, exist_ok=True)
    work = root / "work"
    work.mkdir(exist_ok=True)
    photos = []
    # Decode and validate every source before replacing any of the live renditions.
    with TemporaryDirectory(prefix="gallery-", dir=work) as temp:
        stage = Path(temp)
        for item in rows:
            source = (root / item["source"]).resolve()
            if source.is_relative_to(output.resolve()) or source.is_relative_to((root / "docs").resolve()):
                raise ValueError("Keep originals outside the generated image and build folders.")
            pid = item["id"]
            with open_photo(source) as original:
                image = ImageOps.exif_transpose(original).convert("RGB")
                width, height = image.size
                for label, size, quality in SIZES:
                    copy = image.copy()
                    copy.thumbnail((size, size), Image.Resampling.LANCZOS)
                    copy.info.clear()
                    copy.save(stage / f"{pid}-{label}.webp", "WEBP", quality=quality, method=4)
            # Never derive a public name, date, camera, or caption from private metadata.
            public_name = item.get("filename") or f"{pid}.webp"
            if not isinstance(public_name, str) or re.search(r"[/\\:\x00-\x1f]", public_name):
                raise ValueError(f"Use a public filename, not a path, for {pid}")
            record = {
                "id": pid, "category": item["category"], "filename": public_name,
                "width": width, "height": height,
                "space": f"/photos/{pid}-space.webp", "thumb": f"/photos/{pid}-thumb.webp",
                "src": f"/photos/{pid}-view.webp", "featured": item.get("featured") is True,
                "status": "finished",
            }
            for key in ("alt", "date", "camera"):
                if item.get(key):
                    record[key] = item[key]
            photos.append(record)

        catalog = stage / "photos.json"
        catalog.write_text(json.dumps(photos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        for rendition in stage.glob("*.webp"):
            rendition.replace(output / rendition.name)
        catalog.replace(public / "photos.json")
    print(f"Prepared {len(photos)} finished photographs; excluded {len(records) - len(photos)}.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, default=ROOT / "tools/curation.json")
    args = parser.parse_args()
    prepare(args.manifest)
