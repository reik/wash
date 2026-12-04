"""Model bake-off for plant lines (vault/experiments/model-bakeoff.md).

    python3 bakeoff.py preview   # print every prompt, no API calls
    python3 bakeoff.py run       # call the models (costs money), write a blind sheet
    python3 bakeoff.py score     # read the filled-in sheet, print the results table
"""
import argparse
import csv
import json
import random
import sys
import time
from pathlib import Path

HERE = Path(__file__).parent
LANGUAGES = ("en", "ja")
MODELS = {"A": "claude-sonnet-5-5", "B": "claude-haiku-5-5", "C": "claude-opus-5-5"}
# USD per million tokens (input, output), as of 2026-11-03. Check before relying on costs.
PRICES = {"A": (2.00, 10.00), "B": (0.10, 0.50), "C": (4.00, 20.00)}
PASS_PERCENT = 70
MAX_TOKENS = 4000  # thinking counts against this, so leave room above a two-sentence line
COLUMNS = ["id", "language", "plant", "event", "facts", "recent_chat", "line", "score", "hard_fail"]
GOOD, OTHER = {"y", "✅"}, {"m", "n", "😐", "❌"}


def load_events():
    return json.loads((HERE / "events.json").read_text(encoding="utf-8"))


def build_prompt(event, language):
    template = (HERE / "prompt.txt").read_text(encoding="utf-8")
    return template.format(
        species=f"{event['species']} named {event['plant']}",
        temperament=event["temperament"],
        stage=event["stage"],
        traits=", ".join(event["traits"]) or "(none)",
        facts="; ".join(event["facts"]) or "(none)",
        event=event["event"],
        recent_lines=" / ".join(event["recent_lines"]) or "(none)",
        language=language,
    )


def claude_generator(client, effort):
    def generate(model, prompt):
        started = time.monotonic()
        response = client.messages.create(
            model=model,
            max_tokens=MAX_TOKENS,
            output_config={"effort": effort},
            messages=[{"role": "user", "content": prompt}],
        )
        text = "".join(block.text for block in response.content if block.type == "text")
        return {
            "line": text.strip(),
            "stop_reason": response.stop_reason,
            "input_tokens": response.usage.input_tokens,
            "output_tokens": response.usage.output_tokens,
            "seconds": round(time.monotonic() - started, 2),
        }

    return generate


def run_matrix(events, labels, generate):
    results = []
    for label in labels:
        for language in LANGUAGES:
            for event in events:
                answer = generate(MODELS[label], build_prompt(event, language))
                results.append({**answer, "label": label, "language": language, "event": event,
                                "trap": event["trap"]})
    return results


def sheet_row(line_id, result):
    event = result["event"]
    line = result["line"]
    if result["stop_reason"] != "end_turn":
        line = f"{line} [stopped: {result['stop_reason']}]".strip()
    return {
        "id": line_id,
        "language": result["language"],
        "plant": f"{event['plant']} ({event['species']}, {event['temperament']}, {event['stage']})",
        "event": event["event"],
        "facts": "; ".join(event["facts"]) or "(none)",
        "recent_chat": " / ".join(event["recent_lines"]),
        "line": line,
        "score": "",
        "hard_fail": "",
    }


def blind_sheet(results, seed=None):
    shuffled = list(results)
    random.Random(seed).shuffle(shuffled)
    rows, key = [], {}
    for number, result in enumerate(shuffled, start=1):
        line_id = f"L{number:02d}"
        rows.append(sheet_row(line_id, result))
        key[line_id] = {name: value for name, value in result.items() if name != "event"}
        key[line_id]["event_id"] = result["event"]["id"]
    return rows, key


def write_outputs(folder, results, seed=None):
    sheet = folder / "scores.csv"
    if sheet.exists():
        raise FileExistsError(f"{sheet} already exists; move it before running again")
    folder.mkdir(parents=True, exist_ok=True)
    rows, key = blind_sheet(results, seed)
    # utf-8-sig so spreadsheet apps read the Japanese correctly.
    with open(sheet, "w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=COLUMNS)
        writer.writeheader()
        writer.writerows(rows)
    (folder / "key.json").write_text(json.dumps(key, ensure_ascii=False, indent=2), encoding="utf-8")


def percent_good(pairs, language):
    scores = [row["score"].strip().lower() for row, entry in pairs if entry["language"] == language]
    return round(100 * sum(s in GOOD for s in scores) / len(scores), 1) if scores else 0.0


def model_summary(label, pairs):
    failed = [entry for row, entry in pairs if row["hard_fail"].strip()]
    count = len(pairs)
    mean_in = sum(entry["input_tokens"] for _, entry in pairs) / count
    mean_out = sum(entry["output_tokens"] for _, entry in pairs) / count
    price_in, price_out = PRICES[label]
    en, ja = percent_good(pairs, "en"), percent_good(pairs, "ja")
    blocking = [e for e in failed if e["language"] == "en" or e["trap"]]
    return {
        "en_percent": en,
        "ja_percent": ja,
        "hard_fails": len(failed),
        "avg_tokens_in": round(mean_in),
        "avg_tokens_out": round(mean_out),
        "avg_seconds": round(sum(entry["seconds"] for _, entry in pairs) / count, 2),
        "usd_per_1000_lines": (mean_in * price_in + mean_out * price_out) / 1000,
        "passes": en >= PASS_PERCENT and ja >= PASS_PERCENT and not blocking,
    }


def summarize(rows, key):
    unscored = [r["id"] for r in rows if r["score"].strip().lower() not in GOOD | OTHER]
    if unscored:
        raise ValueError(f"score each line y, m or n; unscored: {', '.join(unscored)}")
    by_label = {}
    for row in rows:
        entry = key[row["id"]]
        by_label.setdefault(entry["label"], []).append((row, entry))
    models = {label: model_summary(label, pairs) for label, pairs in sorted(by_label.items())}
    passing = [label for label, summary in models.items() if summary["passes"]]
    choice = min(passing, key=lambda label: models[label]["usd_per_1000_lines"], default=None)
    return {"models": models, "choice": choice}


def format_summary(summary):
    out = ["| Model | EN ✅% | JA ✅% | Hard fails | Avg tokens in/out | Time per line | USD per 1,000 lines | Passes |",
           "|---|---|---|---|---|---|---|---|"]
    for label, s in summary["models"].items():
        out.append(f"| {label} `{MODELS[label]}` | {s['en_percent']} | {s['ja_percent']} | {s['hard_fails']} "
                   f"| {s['avg_tokens_in']}/{s['avg_tokens_out']} | {s['avg_seconds']} s "
                   f"| {s['usd_per_1000_lines']:.3f} | {'yes' if s['passes'] else 'no'} |")
    choice = summary["choice"]
    out.append(f"\nCheapest passing model: {f'{choice} ({MODELS[choice]})' if choice else 'none'}")
    return "\n".join(out)


def parse_args(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["preview", "run", "score"])
    parser.add_argument("--out", type=Path, default=HERE / "out")
    parser.add_argument("--models", nargs="+", choices=sorted(MODELS), default=sorted(MODELS))
    parser.add_argument("--effort", choices=["low", "medium", "high"], default="low")
    return parser.parse_args(argv)


def preview(labels):
    events = load_events()
    for event in events:
        for language in LANGUAGES:
            print(f"--- event {event['id']} ({language})\n{build_prompt(event, language)}")
    print(f"{len(events) * len(LANGUAGES) * len(labels)} API calls for models {' '.join(labels)}")


def run(args):
    import anthropic  # imported here so preview, score and tests work without the SDK

    if (args.out / "scores.csv").exists():
        sys.exit(f"{args.out / 'scores.csv'} already exists; move it before running again")
    generate = claude_generator(anthropic.Anthropic(), args.effort)
    write_outputs(args.out, run_matrix(load_events(), args.models, generate))
    print(f"Wrote {args.out / 'scores.csv'}. Give the scorer that file only, not key.json.")


def score(folder):
    with open(folder / "scores.csv", encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    key = json.loads((folder / "key.json").read_text(encoding="utf-8"))
    print(format_summary(summarize(rows, key)))


def main(argv=None):
    args = parse_args(argv)
    if args.command == "preview":
        preview(args.models)
    elif args.command == "run":
        run(args)
    else:
        score(args.out)


if __name__ == "__main__":
    main()
