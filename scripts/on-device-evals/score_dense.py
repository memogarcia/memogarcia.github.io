"""Score the 4096-token dense-page diagnostic separately from all primary results."""

import hashlib
import json
import sys
from pathlib import Path

from score import materialize, score_case

root = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads(path.read_text())


models = sys.argv[1:] or list(read(root / "summary.json"))
cases = {c["id"]: c for c in read(root / "answer-key.json")}
request_file = root / "dense-budget-requests.json"
assert (
    hashlib.sha256(request_file.read_bytes()).hexdigest()
    == read(root / "dense-budget-lock.json")[request_file.name]
)
jobs = read(request_file)
assert len(jobs) == 3
primary = {
    j["id"]: j
    for j in read(root / "requests.json")
    if j["task"] == "transcribe" and j["phase"] == "primary"
}
out = {}
for model in models:
    directory = root / "raw" / model
    result = {}
    for job in jobs:
        case_id, phase, task = job["id"], job["phase"], job["task"]
        recorded = read(directory / f"{phase}_{case_id}_{task}.json")
        assert [recorded[k] for k in ("model", "id", "task", "phase")] == [
            model,
            case_id,
            task,
            phase,
        ]
        assert recorded["seconds"] >= 0 and (
            "content" in recorded or "error" in recorded
        )
        if phase == "dense-warmup":
            continue
        assert {**primary[case_id], "phase": "dense4096", "limit": 4096} == job
        c = cases[case_id]
        base = read(directory / f"primary_{case_id}_transcribe.json")
        a = score_case(c, materialize(base, c, task))
        b = score_case(c, materialize(recorded, c, task))
        result[case_id] = dict(
            expected=len(c["rows"]),
            primary=a["exact_rows"],
            extended=b["exact_rows"],
            validPrimary=a["valid"],
            validExtended=b["valid"],
            perfectExtended=b["perfect"],
            primarySeconds=base["seconds"],
            extendedSeconds=recorded["seconds"],
            primaryStop=base.get("stats", {}).get("stopReason"),
            extendedStop=recorded.get("stats", {}).get("stopReason"),
        )
    assert set(result) == {"en-dense", "ja-dense"}
    out[model] = result
(root / "dense-diagnostic.json").write_text(
    json.dumps(out, ensure_ascii=False, indent=2) + "\n"
)
print(
    f"Verified {len(models) * 3} dense-pass records with {len(models) * 2} scored pages."
)
