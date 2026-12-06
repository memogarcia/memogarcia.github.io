"""Compare both Gemma vision models with the same images, messages and primary limits."""

import csv
import hashlib
import json
import statistics
from pathlib import Path

from score import materialize, score_case

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads(path.read_text())


requests = ROOT / "thinking-off-requests.json"
assert (
    hashlib.sha256(requests.read_bytes()).hexdigest()
    == read(ROOT / "thinking-off-lock.json")[requests.name]
)
jobs = read(requests)
primary = [j for j in read(ROOT / "requests.json") if j["phase"] in ("warmup", "primary")]
assert len(jobs) == len(primary) == 37
for a, b in zip(primary, jobs, strict=True):
    assert {**a, "phase": "off-warmup" if a["phase"] == "warmup" else "off"} == b
cases = read(ROOT / "answer-key.json")
summary = {}
details = []
for model in ("gemma-e2b", "gemma-e4b"):
    out = ROOT / "raw" / model
    settings = read(out / "off-settings.json")["prediction"]["fields"]
    switches = [
        {"key": f["key"], "value": f.get("value")}
        for f in settings
        if f["key"].lower().endswith(("enablethinking", "enable_thinking"))
    ]
    assert switches and all(field["value"] is False for field in switches), model
    results = []
    extra_reasoning = 0
    for job in jobs:
        raw = read(out / f"{job['phase']}_{job['id']}_{job['task']}.json")
        assert [raw[x] for x in ("id", "task", "phase", "model")] == [
            job["id"],
            job["task"],
            job["phase"],
            model,
        ]
        assert raw["seconds"] >= 0 and ("content" in raw or "error" in raw)
        extra_reasoning += int(raw.get("reasoningCharacters", 0) > 0)
    for c in cases:
        cid = c["id"]
        t = read(out / f"off_{cid}_transcribe.json")
        h = read(out / f"off_{cid}_layout.json")
        v = materialize(t, c, "transcribe")
        heading = materialize(h, c, "layout")
        s = score_case(c, v)
        r = {
            k: s[k]
            for k in (
                "exact_rows",
                "gold_rows",
                "value_correct",
                "visible",
                "perfect",
                "valid",
                "returned_rows",
                "mask_blank",
                "mask_filled",
                "mask_missing",
                "other_visit",
                "extra",
                "missing",
                "date_correct",
            )
        }
        r.update(
            model=model,
            id=cid,
            language=c["language"],
            group=c["group"],
            heading_correct=int(
                heading is not None and heading["currentHeading"] == c["expectedHeading"]
            ),
            heading_valid=int(heading is not None),
            layout_seconds=h["seconds"],
            transcribe_seconds=t["seconds"],
        )
        results.append(r)
        details.append(r)

    def stats(rows):
        acc = {
            k: sum(r[k] for r in rows)
            for k in rows[0]
            if k
            not in (
                "model",
                "id",
                "language",
                "group",
                "layout_seconds",
                "transcribe_seconds",
            )
        }
        acc.update(
            pages=len(rows),
            layout_median_s=statistics.median(r["layout_seconds"] for r in rows),
            transcribe_median_s=statistics.median(r["transcribe_seconds"] for r in rows),
        )
        return acc

    data = {
        "all": stats(results),
        "en": stats([r for r in results if r["language"] == "en"]),
        "ja": stats([r for r in results if r["language"] == "ja"]),
        "negative": stats([r for r in results if r["group"] == "negative"]),
        "positive": stats([r for r in results if r["group"] != "negative"]),
        "reportedSwitch": switches,
        "repliesWithReasoningText": extra_reasoning,
        "attempts": len(jobs),
    }
    assert (
        data["all"]["gold_rows"] == 110
        and data["all"]["mask_blank"] + data["all"]["mask_filled"] + data["all"]["mask_missing"]
        == 4
    )
    summary[model] = data
(ROOT / "thinking-off-summary.json").write_text(
    json.dumps(summary, ensure_ascii=False, indent=2) + "\n"
)
with (ROOT / "thinking-off-pages.csv").open("w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=list(details[0]))
    writer.writeheader()
    writer.writerows(details)
print(
    f"Verified {len(jobs) * len(summary)} thinking-switch attempts and scored {len(details)} paired pages."
)
