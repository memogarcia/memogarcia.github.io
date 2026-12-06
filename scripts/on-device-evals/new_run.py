"""Seed a new study from the frozen inputs, keeping all old replies out of the new run."""

import argparse
from pathlib import Path, PurePosixPath
import shutil
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
DATA = HERE.parent
INPUTS = (
    "answer-key.json",
    "requests.json",
    "protocol-lock.json",
    "layout-budget-requests.json",
    "layout-budget-lock.json",
    "dense-budget-requests.json",
    "dense-budget-lock.json",
    "thinking-off-requests.json",
    "thinking-off-lock.json",
    "text-requests.json",
    "text-key.json",
    "text-lock.json",
    "timing-requests.json",
    "row-requests.json",
    "row-key.json",
    "environment.json",
)
PROGRAMS = (
    "new_run.py",
    "build_text.py",
    "desktop.py",
    "lmstudio.ts",
    "AppleReader.swift",
    "AppleTextReader.swift",
    "SeriesImportTests.swift",
    "run_native.py",
    "score.py",
    "score_dense.py",
    "score_off.py",
    "test_score.py",
    "grade_series.py",
    "MobileTextReader.swift",
    "run_mobile.sh",
    "bundle_series.py",
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    destination = args.destination.resolve()
    extracted = (DATA / "requests.json").is_file()
    archive = HERE.parents[1] / "static/tools/brief-on-device-eval.zip"
    if not extracted and not archive.is_file():
        parser.error(
            "Place the study ZIP in static/tools or run tools/new_run.py from the extracted archive."
        )
    if destination == DATA or (extracted and DATA in destination.parents):
        parser.error("Choose a fresh directory outside the original study.")
    destination.mkdir(parents=True, exist_ok=False)
    if extracted:
        for name in INPUTS:
            shutil.copy2(DATA / name, destination / name)
        shutil.copytree(DATA / "inputs", destination / "inputs")
    else:
        with ZipFile(archive) as bundle:
            names = [
                *INPUTS,
                *(
                    name
                    for name in bundle.namelist()
                    if PurePosixPath(name).parent == PurePosixPath("inputs") and name.endswith(".png")
                ),
            ]
            for name in names:
                target = destination / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(bundle.read(name))
    (destination / "raw").mkdir()
    (destination / "tools").mkdir()
    for name in PROGRAMS:
        shutil.copy2(HERE / name, destination / "tools" / name)
    shutil.copy2((DATA if extracted else HERE) / "README.md", destination / "README.md")
    print(destination)


if __name__ == "__main__":
    main()
