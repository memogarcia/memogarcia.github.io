"""Rescore saved responses. Incomplete runs fail rather than silently changing denominators."""

import argparse
import csv
import hashlib
import json
import statistics
import unicodedata
from collections import Counter
from pathlib import Path

from score import materialize, score_case

ROOT = Path(__file__).resolve().parents[1]


def desktop_models():
    apple = sorted(p.parent.name for p in (ROOT / "raw").glob("afm-*/model.json"))
    if len(apple) != 1:
        raise ValueError(f"Expected one measured Apple model in raw/. Found {apple}")
    return (apple[0], "gemma-e2b", "gemma-e4b")


def read(path):
    return json.loads((ROOT / path).read_text())


def write_csv(name, rows):
    with (ROOT / name).open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def verify(path, expected):
    assert hashlib.sha256((ROOT / path).read_bytes()).hexdigest() == expected, path


def papers(cases, directory, model, native=False):
    pages, rows = [], []
    for c in cases:
        record = read(directory / f"primary_{c['id']}_transcribe.json")
        assert record["id"] == c["id"] and record["model"] == model
        result = score_case(c, materialize(record, c, "transcribe"))
        prefix = {
            "model": str(directory),
            "case": c["id"],
            "lang": c["language"],
            "group": c["group"],
        }
        for item in result.pop("rowDetails"):
            rows.append({**prefix, **item})
        result.pop("extraDetails")
        if native:
            review = record.get("review") or {}
            result["candidate_rows"] = len(review.get("lines", []))
            result["set_aside"] = (review.get("keep") or []).count(False)
            result["undecided"] = result["candidate_rows"] if review.get("keep") is None else 0
        else:
            result["seconds"] = record["seconds"]
            for phase in ("primary", "budget1024"):
                heading = read(directory / f"{phase}_{c['id']}_layout.json")
                value = materialize(heading, c, "layout")
                result[f"{phase}_heading"] = bool(
                    value and value["currentHeading"] == c["expectedHeading"]
                )
                result[f"{phase}_usable"] = value is not None
        pages.append({**prefix, **result})
    return pages, rows


def normalize(value):
    return unicodedata.normalize("NFC", value).strip()


def grade_text(record, expected):
    try:
        fields = json.loads(record["content"])
    except (TypeError, ValueError, KeyError):
        return False, False, {}
    valid = (
        isinstance(fields, dict)
        and fields.keys() == expected.keys()
        and all(isinstance(v, str) for v in fields.values())
    )
    exact = valid and all(normalize(fields[k]) == v for k, v in expected.items())
    return valid, exact, fields if valid else {}


def text_cases(model, jobs, key, directory):
    results = []
    for job in jobs:
        if job["phase"] != "text":
            continue
        case, task = job["id"], job["task"]
        record = read(directory / f"text_{case}_{task}.json")
        assert (record["model"], record["id"], record["task"]) == (model, case, task)
        expected = key[case]
        valid, exact, fields = grade_text(record, expected)
        blank = [k for k, v in expected.items() if not v]
        results.append(
            {
                "model": str(directory),
                "case": case,
                "task": task,
                "lang": job["language"],
                "valid": valid,
                "exact": exact,
                "expected_blank_fields": len(blank),
                "filled_blank_fields": sum(bool(normalize(fields[k])) for k in blank)
                if valid
                else 0,
                "seconds": record["seconds"],
                "gold": json.dumps(expected, ensure_ascii=False),
                "returned": record.get("content", ""),
                "error": record.get("error", ""),
                "stop_reason": record.get("stats", {}).get("stopReason"),
                "reasoning_characters": record.get("reasoningCharacters"),
            }
        )
    return results


def sum_fields(rows, fields):
    return {k: sum(r[k] for r in rows) for k in fields}


def summarize_text(results):
    summary = {}
    for task in ("appointment", "lookup"):
        matching = [r for r in results if r["task"] == task]
        summary[task] = {
            "cases": len(matching),
            **sum_fields(
                matching, ["valid", "exact", "expected_blank_fields", "filled_blank_fields"]
            ),
            "median_seconds": statistics.median(r["seconds"] for r in matching),
        }
        if any(r["stop_reason"] for r in matching):
            summary[task]["hit_output_limit"] = sum(
                r["stop_reason"] == "maxPredictedTokensReached" for r in matching
            )
            summary[task]["reported_reasoning"] = sum(
                (r["reasoning_characters"] or 0) > 0 for r in matching
            )
    return summary


def summarize_pages(pages):
    fields = [
        "exact_rows",
        "gold_rows",
        "perfect",
        "valid",
        "other_visit",
        "mask_blank",
        "mask_filled",
        "mask_missing",
        "missing",
        "extra",
    ]
    fields += [
        k
        for k in (
            "candidate_rows",
            "undecided",
            "set_aside",
            "primary_heading",
            "primary_usable",
            "budget1024_heading",
            "budget1024_usable",
        )
        if k in pages[0]
    ]

    def group(items):
        stats = {"pages": len(items), **sum_fields(items, fields)}
        if "seconds" in items[0]:
            stats["median_seconds"] = statistics.median(r["seconds"] for r in items)
        return stats

    return {
        "all": group(pages),
        "lab": group([p for p in pages if p["group"] != "negative"]),
        "controls": group([p for p in pages if p["group"] == "negative"]),
        **{lang: group([p for p in pages if p["lang"] == lang]) for lang in ["en", "ja"]},
    }


def reviewers():
    key = read("row-key.json")
    jobs = read("row-requests.json")
    output = {}
    for model in ("apple", "e2b", "e4b"):
        counts = Counter()
        for job in jobs:
            trial = read(Path("native") / model / f"review_{job['id']}.json")
            assert trial["lines"] == job["lines"]
            truth = key[job["id"]]
            counts["lab_lines"] += truth.count(True)
            counts["metadata_lines"] += truth.count(False)
            votes = trial.get("keep")
            if votes is None:
                counts["undecided"] += len(truth)
                continue
            assert len(votes) == len(truth) and all(type(v) is bool for v in votes)
            for v, g in zip(votes, truth, strict=True):
                counts["kept_tests" if g else "set_aside_metadata"] += int(v == g)
        output[model] = dict(counts)
    return output


def timed_page(model):
    trials = []
    requests = read("timing-requests.json")
    for j in requests:
        if j["phase"].endswith("warmup"):
            continue
        assert j["id"] == "en-dated-clean" and j["limit"] == 2048
        raw = read(Path("raw") / model / f"{j['phase']}_{j['id']}_{j['task']}.json")
        assert (raw["phase"], raw["model"]) == (j["phase"], model)
        trials.append(
            {"seconds": raw["seconds"], "valid": materialize(raw, None, "transcribe") is not None}
        )
    assert len(trials) == 3
    return {"trials": trials, "median_seconds": statistics.median(t["seconds"] for t in trials)}


def main(mac_only=False):
    for name, digest in read("text-lock.json").items():
        verify(name, digest)
    for name in ("answer-key.json", "requests.json"):
        verify(name, read("protocol-lock.json")[name])
    for name, digest in read("environment.json")["rowFixtureHashes"].items():
        verify(name, digest)
    cases = read("answer-key.json")
    for c in cases:
        verify(c["file"], c["sha256"])
    assert len(cases) == 18 and sum(len(c["rows"]) for c in cases) == 110
    jobs, key = read("text-requests.json"), read("text-key.json")
    assert {j["id"] for j in jobs if j["phase"] == "text"} == key.keys()
    assert Counter((j["task"], j["language"]) for j in jobs if j["phase"] == "text") == {
        (t, l): 6 for t in ("appointment", "lookup") for l in ("en", "ja")
    }
    desktop = desktop_models()
    summary = {
        "images": {},
        "text": {},
        "warm_page": {model: timed_page(model) for model in desktop},
    }
    all_pages, all_rows, all_text = [], [], []
    locations = [("raw", desktop)]
    if not mac_only:
        summary["row_review"] = reviewers()
        locations.append(("native", ("rules", "apple", "e2b", "e4b")))
    for location, models in locations:
        for model in models:
            path = Path(location) / model
            pages, rows = papers(cases, path, model, location == "native")
            summary["images"][str(path)] = summarize_pages(pages)
            all_pages.extend(pages)
            all_rows.extend(rows)
            if location == "raw":
                results = text_cases(model, jobs, key, path)
                all_text.extend(results)
                summary["text"][model] = summarize_text(results)
    if not mac_only:
        summary["simulator_text"] = {}
        for model in ("apple", "e2b", "e4b"):
            results = text_cases(model, jobs, key, Path("mobile") / model)
            all_text.extend(results)
            summary["simulator_text"][model] = summarize_text(results)
    # The native adapter has different operational fields. Preserve both sets in one CSV.
    page_columns = list(dict.fromkeys(k for page in all_pages for k in page))
    prefix = "mac" if mac_only else "series"
    write_csv(f"{prefix}-pages.csv", [{k: page.get(k) for k in page_columns} for page in all_pages])
    write_csv(f"{prefix}-rows.csv", all_rows)
    write_csv(f"{prefix}-text.csv", all_text)
    (ROOT / f"{prefix}-scores.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False) + "\n"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--mac-only",
        action="store_true",
        help="Grade a fresh Mac run without Brief or a simulator.",
    )
    main(parser.parse_args().mac_only)
