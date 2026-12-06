"""Run the iOS checks on a dedicated simulator after building the scratch test target."""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--simulator", required=True)
parser.add_argument("--xctestrun", required=True, type=Path)
parser.add_argument("--e2b-dir", required=True)
parser.add_argument("--e4b-dir", required=True)
parser.add_argument(
    "--stages",
    nargs="+",
    default=["rules", "apple", "e2b", "e4b", "apple-text"],
    choices=["rules", "apple", "e2b", "e4b", "apple-text"],
)
args = parser.parse_args()
if not args.xctestrun.is_file():
    parser.error("Build the scratch test target first and pass its .xctestrun file.")
for engine in args.stages:
    folder = ROOT / "native-checks"
    folder.mkdir(exist_ok=True)
    bundle = folder / f"{engine}.xcresult"
    if bundle.exists():
        raise SystemExit(
            f"Result bundle exists. Keep it for provenance and choose a fresh run: {bundle}"
        )
    env = os.environ.copy()
    env["TEST_RUNNER_BRIEF_SERIES_ROOT"] = str(ROOT)
    env["TEST_RUNNER_BRIEF_SERIES_ENGINE"] = engine
    env["TEST_RUNNER_BRIEF_GEMMA_MODELS"] = args.e2b_dir if engine == "e2b" else args.e4b_dir
    tests = (
        [
            "SeriesImportTests/testFrozenPagesWithRules",
            "ClinicImageTests/testRetainedClinicOriginalsWithVisionFallback",
        ]
        if engine == "rules"
        else ["SeriesImportTests/testFrozenDraftsWithReviewer"]
    )
    if engine == "apple-text":
        tests = ["SeriesImportTests/testAppleShortTasks"]
    cmd = [
        "xcodebuild",
        "test-without-building",
        "-xctestrun",
        str(args.xctestrun),
        "-destination",
        f"platform=iOS Simulator,id={args.simulator}",
        "-parallel-testing-enabled",
        "NO",
        "-resultBundlePath",
        str(bundle),
    ]
    with (folder / f"{engine}.log").open("w") as log:
        subprocess.run(
            cmd + ["-only-testing:BriefTests/" + t for t in tests],
            env=env,
            stdout=log,
            stderr=subprocess.STDOUT,
            check=True,
        )
    container = subprocess.check_output(
        [
            "xcrun",
            "simctl",
            "get_app_container",
            args.simulator,
            "com.magneticenterprises.brief",
            "data",
        ],
        text=True,
    ).strip()
    source = Path(container) / "Documents/Series" / engine
    destination = ROOT / "native" / engine
    if engine == "apple-text":
        assert len(list(source.glob("text_*.json"))) == 24
        destination = ROOT / "mobile/apple"
    else:
        assert len(list(source.glob("primary_*.json"))) == 18
    shutil.copytree(source, destination, dirs_exist_ok=True)
    summary = json.loads(
        subprocess.check_output(
            ["xcrun", "xcresulttool", "get", "test-results", "summary", "--path", str(bundle)]
        )
    )
    with (destination / "xctest.json").open("w") as f:
        counts = {k: summary[k] for k in ("passedTests", "failedTests", "skippedTests", "result")}
        json.dump(counts, f, indent=2)
    assert (
        counts["passedTests"] == len(tests) and counts["failedTests"] == counts["skippedTests"] == 0
    )
    if engine == "rules":
        transcript = (folder / "rules.log").read_text()
        fixtures = [
            {"id": name, "expectedRows": int(count)}
            for name, count in re.findall(
                r"^Clinic fixture ([\w-]+): (\d+) expected rows,", transcript, re.M
            )
        ]
        assert len(fixtures) == 16
        retained = {
            "test": "ClinicImageTests/testRetainedClinicOriginalsWithVisionFallback",
            "result": counts["result"],
            "fixtures": fixtures,
            "expectedRows": sum(f["expectedRows"] for f in fixtures),
        }
        (ROOT / "native/retained-fixtures.json").write_text(json.dumps(retained, indent=2) + "\n")
    print(engine, counts, flush=True)
