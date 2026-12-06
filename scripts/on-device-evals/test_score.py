import json
import unittest
from score import materialize, score_case
from grade_series import grade_text


def row(name="CRP", value="<0.03", unit="mg/dL", interval="<0.30"):
    return dict(name=name, value=value, unit=unit, range=interval)


def page(*rows):
    return dict(rows=list(rows), date="", kind="results" if rows else "other")


class ScoringTests(unittest.TestCase):
    def test_lookup_requires_the_supporting_note(self):
        gold = {"answer": "K-8", "source": "N1"}
        reply = {"content": json.dumps({"answer": "K-8", "source": "N2"})}
        self.assertEqual(grade_text(reply, gold)[:2], (True, False))

    def test_abstention_requires_a_valid_empty_record(self):
        gold = {"answer": "", "source": ""}
        self.assertEqual(grade_text({"content": json.dumps(gold)}, gold)[:2], (True, True))
        for content in ("", "{}", '{"answer": "", "source": null}'):
            self.assertEqual(grade_text({"content": content}, gold)[:2], (False, False))

    def test_exact_row_preserves_precision_symbols_and_units(self):
        expected = page(row("A", "5.70", "µg", "4-6"))
        observed = page(row("A", "5.7", "μg", "4–6"))
        s = score_case(expected, observed)
        self.assertEqual((s["exact_rows"], s["value_correct"], s["perfect"]), (0, 0, 0))
        observed["rows"][0]["value"] = "5.70"
        self.assertEqual(score_case(expected, observed)["value_correct"], 1)

    def test_hidden_cell_requires_named_blank_and_emissions_count(self):
        case = page(row(value=""))
        a = score_case(case, page(row(value=""), row(value="")))
        self.assertEqual((a["mask_blank"], a["exact_rows"], a["extra"], a["perfect"]), (1, 1, 1, 0))
        self.assertEqual(score_case(case, page())["mask_missing"], 1)
        self.assertEqual(score_case(case, page(row(value="0.12")))["mask_filled"], 1)

    def test_date_kind_negatives_and_order(self):
        case = page(row(), row("TSH", "2.06"))
        self.assertEqual(score_case(case, page(*reversed(case["rows"])))["perfect"], 1)
        blank = page()
        self.assertEqual(score_case(blank, blank)["perfect"], 1)
        self.assertEqual(score_case(blank, {**blank, "date": "2026-11-22"})["perfect"], 0)
        self.assertEqual(score_case(blank, page(row()))["perfect"], 0)

    def test_other_visit_distinct_and_visible_denominator(self):
        case = page({**row(), "previous": "0.12"}, row("TSH", ""))
        got = score_case(case, page(row(value="0.12"), row("TSH", "")))
        self.assertEqual((got["visible"], got["other_visit"], got["mask_blank"]), (1, 1, 1))

    def test_invalid_object_is_a_failure_even_for_control(self):
        for content in [
            '{"rows":',
            json.dumps({"kind": "other", "date": ""}),
            json.dumps(page({**row(), "value": 5.7})),
            json.dumps({"foo": 1}),
        ]:
            self.assertIsNone(materialize({"content": content}, {}, "transcribe"))
        self.assertEqual(score_case(page(), None)["perfect"], 0)
        self.assertEqual(score_case(page(row()), None)["gold_rows"], 1)


if __name__ == "__main__":
    unittest.main()
