"""Pack only the public study inputs, programs, scores and individual trial records."""

import argparse
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from new_run import INPUTS, PROGRAMS
from grade_series import desktop_models

ROOT = Path(__file__).resolve().parents[1]


def read(name):
    return json.loads((ROOT / name).read_text())


def public_files():
    files = set(INPUTS)
    files.update(
        [
            "README.md",
            "series-scores.json",
            "series-pages.csv",
            "series-rows.csv",
            "series-text.csv",
            "summary.json",
            "page-scores.csv",
            "row-audit.csv",
            "dense-diagnostic.json",
            "thinking-off-summary.json",
            "thinking-off-pages.csv",
            "native/retained-fixtures.json",
            "mobile/apple/xctest.json",
        ]
    )
    files.update("tools/" + name for name in PROGRAMS)
    jobs = [
        j
        for name in (
            "requests.json",
            "layout-budget-requests.json",
            "dense-budget-requests.json",
            "text-requests.json",
            "timing-requests.json",
        )
        for j in read(name)
    ]
    for j in jobs:
        if "file" in j:
            files.add(j["file"])
    for model in desktop_models():
        base = f"raw/{model}"
        for j in jobs:
            files.add(f"{base}/{j['phase']}_{j['id']}_{j['task']}.json")
        for profile in ("", "budget-", "dense-", "text-", "timing-"):
            files.add(f"{base}/{profile}model.json")
        if model.startswith("gemma"):
            files.add(f"{base}/off-model.json")
            for profile in ("", "budget-", "dense-", "text-", "timing-", "off-"):
                files.add(f"{base}/{profile}settings.json")
            for j in read("thinking-off-requests.json"):
                files.add(f"{base}/{j['phase']}_{j['id']}_{j['task']}.json")
    for model in ("rules", "apple", "e2b", "e4b"):
        base = f"native/{model}"
        files.add(f"{base}/xctest.json")
        for case in read("answer-key.json"):
            files.add(f"{base}/primary_{case['id']}_transcribe.json")
        if model == "rules":
            continue
        files.add(f"{base}/model.json")
        for batch in read("row-requests.json"):
            files.add(f"{base}/review_{batch['id']}.json")
        files.add(f"mobile/{model}/model.json")
        for j in read("text-requests.json"):
            files.add(f"mobile/{model}/{j['phase']}_{j['id']}_{j['task']}.json")
    return sorted(files)


def pack(path):
    digests = {}
    with ZipFile(path, "w", compression=ZIP_DEFLATED) as bundle:

        def add(name, data):
            info = ZipInfo(name, date_time=(2026, 12, 6, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            bundle.writestr(info, data, compress_type=ZIP_DEFLATED)

        for name in public_files():
            data = (ROOT / name).read_bytes()
            digests[name] = hashlib.sha256(data).hexdigest()
            add(name, data)
        add("sha256.json", (json.dumps(digests, indent=2) + "\n").encode())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    with TemporaryDirectory(dir=args.destination.parent) as staging:
        archive = Path(staging) / "study.zip"
        pack(archive)
        archive.replace(args.destination)
