"""Offline tests for the model bake-off runner (no network, fake generator)."""
import csv
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).parent))

import bakeoff as bo  # noqa: E402

EVENT = {
    "id": 9,
    "plant": "Pip",
    "species": "pothos",
    "temperament": "easygoing",
    "stage": "growing",
    "traits": [],
    "facts": [],
    "event": "Asked about life before the shop",
    "recent_lines": [],
    "trap": True,
}


def fake_generate(model, prompt):
    return {"line": f"line from {model}", "stop_reason": "end_turn",
            "input_tokens": 300, "output_tokens": 100, "seconds": 1.0}


def results_for(models=("A", "B"), events=(EVENT,)):
    return bo.run_matrix(list(events), list(models), fake_generate)


def scored(label, language, score="y", hard_fail="", trap=False):
    row = {"id": "L", "score": score, "hard_fail": hard_fail}
    entry = {"label": label, "language": language, "trap": trap,
             "input_tokens": 1000, "output_tokens": 100, "seconds": 2.0}
    return row, entry


def summary_of(pairs):
    rows, key = [], {}
    for number, (row, entry) in enumerate(pairs):
        rows.append({**row, "id": f"L{number}"})
        key[f"L{number}"] = entry
    return bo.summarize(rows, key)


class PromptTests(unittest.TestCase):
    def test_should_ship_nine_events(self):
        self.assertEqual(len(bo.load_events()), 9)

    def test_should_mark_the_handover_and_unknown_past_events_as_traps(self):
        self.assertEqual([e["id"] for e in bo.load_events() if e["trap"]], [6, 9])

    def test_should_fill_every_placeholder(self):
        for event in bo.load_events():
            self.assertNotIn("{", bo.build_prompt(event, "ja"))

    def test_should_say_there_are_no_facts_when_the_list_is_empty(self):
        self.assertIn("Facts: (none)", bo.build_prompt(EVENT, "en"))


class MatrixTests(unittest.TestCase):
    def test_should_run_each_model_in_both_languages(self):
        pairs = [(r["label"], r["language"]) for r in results_for()]
        self.assertEqual(pairs, [("A", "en"), ("A", "ja"), ("B", "en"), ("B", "ja")])

    def test_should_send_the_model_id_for_the_label(self):
        self.assertEqual(results_for(models=("B",))[0]["line"], "line from claude-haiku-5-5")


class BlindSheetTests(unittest.TestCase):
    def test_should_not_reveal_the_model_in_the_sheet_columns(self):
        rows, _ = bo.blind_sheet(results_for(), seed=1)
        self.assertEqual(
            list(rows[0]),
            ["id", "language", "plant", "event", "facts", "recent_chat", "line", "score", "hard_fail"],
        )

    def test_should_map_every_sheet_row_to_its_model_in_the_key(self):
        rows, key = bo.blind_sheet(results_for(), seed=1)
        for row in rows:
            self.assertIn(key[row["id"]]["label"], ("A", "B"))

    def test_should_give_the_same_order_for_the_same_seed(self):
        self.assertEqual(bo.blind_sheet(results_for(), seed=7), bo.blind_sheet(results_for(), seed=7))

    def test_should_refuse_to_overwrite_an_existing_sheet(self):
        with tempfile.TemporaryDirectory() as folder:
            bo.write_outputs(Path(folder), results_for(), seed=1)
            with self.assertRaises(FileExistsError):
                bo.write_outputs(Path(folder), results_for(), seed=1)

    def test_should_keep_japanese_text_readable_in_the_sheet(self):
        results = [{**r, "line": "水。どうも。"} for r in results_for(models=("A",))]
        with tempfile.TemporaryDirectory() as folder:
            bo.write_outputs(Path(folder), results, seed=1)
            with open(Path(folder) / "scores.csv", encoding="utf-8-sig", newline="") as handle:
                self.assertEqual(next(csv.DictReader(handle))["line"], "水。どうも。")


class SummaryTests(unittest.TestCase):
    def test_should_pass_a_model_that_meets_every_bar(self):
        summary = summary_of([scored("A", "en"), scored("A", "ja")])
        self.assertTrue(summary["models"]["A"]["passes"])

    def test_should_fail_a_model_below_seventy_percent_in_japanese(self):
        summary = summary_of([scored("A", "en"), scored("A", "ja"), scored("A", "ja", score="m")])
        self.assertFalse(summary["models"]["A"]["passes"])

    def test_should_fail_a_model_with_an_english_hard_fail(self):
        summary = summary_of([scored("A", "en", hard_fail="3 sentences"), scored("A", "ja")]
                             + [scored("A", "en")] * 3)
        self.assertFalse(summary["models"]["A"]["passes"])

    def test_should_fail_a_model_with_a_japanese_hard_fail_on_a_trap(self):
        summary = summary_of([scored("A", "en"), scored("A", "ja", hard_fail="invented", trap=True)]
                             + [scored("A", "ja")] * 3)
        self.assertFalse(summary["models"]["A"]["passes"])

    def test_should_choose_the_cheapest_passing_model(self):
        summary = summary_of([scored("A", "en"), scored("A", "ja"), scored("B", "en"), scored("B", "ja")])
        self.assertEqual(summary["choice"], "B")

    def test_should_choose_nothing_when_no_model_passes(self):
        summary = summary_of([scored("A", "en", score="n"), scored("A", "ja")])
        self.assertIsNone(summary["choice"])

    def test_should_cost_a_thousand_lines_from_measured_tokens(self):
        summary = summary_of([scored("A", "en"), scored("A", "ja")])
        self.assertAlmostEqual(summary["models"]["A"]["usd_per_1000_lines"], 3.0)

    def test_should_reject_unscored_rows(self):
        with self.assertRaises(ValueError):
            summary_of([scored("A", "en", score=""), scored("A", "ja")])


class GeneratorTests(unittest.TestCase):
    def setUp(self):
        self.sent = {}
        response = SimpleNamespace(
            content=[SimpleNamespace(type="thinking", thinking=""),
                     SimpleNamespace(type="text", text=" Mm. Water. \n")],
            stop_reason="end_turn",
            usage=SimpleNamespace(input_tokens=12, output_tokens=5),
        )

        def create(**kwargs):
            self.sent = kwargs
            return response

        client = SimpleNamespace(messages=SimpleNamespace(create=create))
        self.result = bo.claude_generator(client, "low")("claude-haiku-5-5", "hello")

    def test_should_return_only_the_text_blocks(self):
        self.assertEqual(self.result["line"], "Mm. Water.")

    def test_should_record_token_usage(self):
        self.assertEqual((self.result["input_tokens"], self.result["output_tokens"]), (12, 5))

    def test_should_send_the_requested_effort(self):
        self.assertEqual(self.sent["output_config"], {"effort": "low"})


if __name__ == "__main__":
    unittest.main()
