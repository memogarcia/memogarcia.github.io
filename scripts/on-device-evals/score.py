"""Score frozen image requests against the answer key. Model response errors stay in denominators."""

import csv
import json
import math
import statistics
import sys
import unicodedata
from collections import Counter, defaultdict, deque
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODELS = ["afm-advanced", "gemma-e2b", "gemma-e4b"]
FIELDS = ("name", "value", "unit", "range")


def exact(text):
    return unicodedata.normalize("NFC", text).strip()


def name_key(text):
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())


def tuple_of(row):
    return tuple(exact(row[k]) for k in FIELDS)


def materialize(raw, case, task):
    try:
        value = json.loads(raw["content"])
        if not isinstance(value, dict):
            return None
        if task == "layout":
            if set(value) != {"currentHeading"} or not isinstance(
                value["currentHeading"], str
            ):
                return None
            return value
        if set(value) != {"kind", "date", "rows"} or value["kind"] not in (
            "results",
            "other",
        ):
            return None
        if not isinstance(value["date"], str) or not isinstance(value["rows"], list):
            return None
        if any(
            not isinstance(r, dict)
            or set(r) != set(FIELDS)
            or any(not isinstance(r[k], str) for k in FIELDS)
            for r in value["rows"]
        ):
            return None
        return value
    except (ValueError, KeyError, TypeError):
        return None


def score_case(case, value):
    all_gold = case["rows"]
    predicted = value["rows"] if value is not None else []
    expected = Counter(tuple_of(row) for row in all_gold)
    got = Counter(tuple_of(row) for row in predicted)
    matched_rows = sum((expected & got).values())
    by_name = defaultdict(deque)
    for idx, r in enumerate(predicted):
        by_name[name_key(r["name"])].append(idx)
    assert len({name_key(r["name"]) for r in all_gold}) == len(all_gold), (
        "This diagnostic assumes unique gold row names per page"
    )
    claimed = set()
    diagnostic = []
    for gold in all_gold:
        indices = by_name[name_key(gold["name"])]
        actual = predicted[indices[0]] if indices else None
        if indices:
            claimed.add(indices.popleft())
        measured = exact(gold["value"])
        observed = exact(actual["value"]) if actual else None
        comparative = exact(gold.get("previous", ""))
        if actual is None:
            status = "missing row"
        elif not measured:
            status = "blank preserved" if not observed else "filled hidden cell"
        elif not observed:
            status = "abstained on visible value"
        elif observed == measured:
            status = "correct value"
        elif comparative and comparative == observed and comparative != measured:
            status = "other visit value"
        else:
            status = "wrong value"
        diagnostic.append(
            dict(
                name=gold["name"],
                expectedValue=measured,
                actualName=actual["name"] if actual else None,
                actualValue=observed,
                expectedUnit=gold["unit"],
                actualUnit=actual["unit"] if actual else None,
                expectedRange=gold["range"],
                actualRange=actual["range"] if actual else None,
                status=status,
            )
        )
    extras = [r for i, r in enumerate(predicted) if i not in claimed]
    date_correct = value is not None and exact(value["date"]) == case["date"]
    kind_correct = value is not None and value["kind"] == case["kind"]
    perfect = kind_correct and date_correct and expected == got
    return dict(
        exact_rows=matched_rows,
        gold_rows=len(all_gold),
        returned_rows=len(predicted),
        value_correct=sum(r["status"] == "correct value" for r in diagnostic),
        visible=sum(bool(exact(r["value"])) for r in all_gold),
        kind_correct=int(kind_correct),
        date_correct=int(date_correct),
        perfect=int(perfect),
        valid=int(value is not None),
        missing=sum(r["status"] == "missing row" for r in diagnostic),
        extra=len(extras),
        other_visit=sum(r["status"] == "other visit value" for r in diagnostic),
        mask_blank=sum(r["status"] == "blank preserved" for r in diagnostic),
        mask_filled=sum(r["status"] == "filled hidden cell" for r in diagnostic),
        mask_missing=sum(
            r["status"] == "missing row" and not r["expectedValue"] for r in diagnostic
        ),
        rowDetails=diagnostic,
        extraDetails=extras,
    )


def percentile90(values):
    return sorted(values)[math.ceil(0.90 * len(values)) - 1]


def write_csv(path, rows):
    with path.open("w", newline="") as handle:
        out = csv.DictWriter(handle, fieldnames=list(rows[0]))
        out.writeheader()
        out.writerows(rows)


def main(models=None):
    cases = json.loads((ROOT / "answer-key.json").read_text())
    jobs = json.loads((ROOT / "requests.json").read_text())
    groups = {c["id"]: c for c in cases}
    page_rows = []
    diagnostics = []
    output = {}
    for model in models or MODELS:
        directory = ROOT / "raw" / model
        rows = []
        for case in cases:
            records = {}
            for task in ("transcribe", "layout"):
                f = directory / f"primary_{case['id']}_{task}.json"
                if not f.exists():
                    raise ValueError(f"Missing attempt {f}")
                records[task] = json.loads(f.read_text())
            layout = materialize(records["layout"], case, "layout")
            budget_record = json.loads(
                (directory / f"budget1024_{case['id']}_layout.json").read_text()
            )
            budget_layout = materialize(budget_record, case, "layout")
            value = materialize(records["transcribe"], case, "transcribe")
            current = layout["currentHeading"] if layout is not None else None
            budget_current = (
                budget_layout["currentHeading"] if budget_layout is not None else None
            )
            result = score_case(case, value)
            detail = result.pop("rowDetails")
            extra = result.pop("extraDetails")
            prefix = dict(
                model=model,
                id=case["id"],
                language=case["language"],
                group=case["group"],
            )
            for r in detail:
                diagnostics.append({**prefix, **r})
            for r in extra:
                diagnostics.append(
                    {
                        **prefix,
                        **dict(
                            name=None,
                            expectedValue=None,
                            actualName=r["name"],
                            actualValue=r["value"],
                            expectedUnit=None,
                            actualUnit=r["unit"],
                            expectedRange=None,
                            actualRange=r["range"],
                            status="extra row",
                        ),
                    }
                )
            rows.append(
                {
                    **prefix,
                    **result,
                    "layout": int(current == case["expectedHeading"]),
                    "heading": current,
                    "expected_heading": case["expectedHeading"],
                    "expected_date": case["date"],
                    "date": value["date"] if value is not None else None,
                    "expected_kind": case["kind"],
                    "kind": value["kind"] if value is not None else None,
                    "layout_valid": int(layout is not None),
                    "transcribe_s": records["transcribe"]["seconds"],
                    "layout_s": records["layout"]["seconds"],
                    "budget_heading": budget_current,
                    "budget_correct": int(budget_current == case["expectedHeading"]),
                    "budget_valid": int(budget_layout is not None),
                    "budget_s": budget_record["seconds"],
                }
            )
        page_rows.extend(rows)

        def aggregate(sub):
            sums = {
                k: sum(r[k] for r in sub)
                for k in [
                    "exact_rows",
                    "gold_rows",
                    "returned_rows",
                    "value_correct",
                    "visible",
                    "kind_correct",
                    "date_correct",
                    "perfect",
                    "valid",
                    "missing",
                    "extra",
                    "other_visit",
                    "mask_blank",
                    "mask_filled",
                    "mask_missing",
                    "layout",
                    "layout_valid",
                    "budget_correct",
                    "budget_valid",
                ]
            }
            sums["pages"] = len(sub)
            sums["transcribe_median_s"] = statistics.median(
                r["transcribe_s"] for r in sub
            )
            sums["layout_median_s"] = statistics.median(r["layout_s"] for r in sub)
            sums["transcribe_p90_s"] = percentile90([r["transcribe_s"] for r in sub])
            sums["layout_p90_s"] = percentile90([r["layout_s"] for r in sub])
            sums["budget_median_s"] = statistics.median(r["budget_s"] for r in sub)
            sums["budget_p90_s"] = percentile90([r["budget_s"] for r in sub])
            return sums

        subsets = {
            "all": rows,
            "en": [r for r in rows if r["language"] == "en"],
            "ja": [r for r in rows if r["language"] == "ja"],
            "positive": [r for r in rows if r["expected_kind"] == "results"],
        }
        for group in ["clean", "phone", "masked", "negative", "dense"]:
            subsets[group] = [r for r in rows if r["group"] == group]
        repeat = []
        for j in jobs:
            if j["phase"] != "repeat":
                continue
            c = groups[j["id"]]
            task = j["task"]

            def read(phase):
                return materialize(
                    json.loads(
                        (directory / f"{phase}_{c['id']}_{task}.json").read_text()
                    ),
                    c,
                    task,
                )

            a, b = read("primary"), read("repeat")
            repeat.append(
                dict(id=c["id"], task=task, identical=a is not None and a == b)
            )
        output[model] = {k: aggregate(sub) for k, sub in subsets.items()}
        output[model]["repeat"] = repeat
    write_csv(ROOT / "page-scores.csv", page_rows)
    write_csv(ROOT / "row-audit.csv", diagnostics)
    (ROOT / "summary.json").write_text(
        json.dumps(output, ensure_ascii=False, indent=2) + "\n"
    )


if __name__ == "__main__":
    main(sys.argv[1:])
