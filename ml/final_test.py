"""Score the locked volunteer recordings once, without training on them.

SW-061. Four posture approaches see the same unseen people:
a threshold rule, a MultiPosture model, the SitWise-Desk logistic model,
and a calibration-centered model. Distance is scored on the ruler rows.
Recordings stay outside the repository.

    python -m ml.final_test \\
        --train /path/to/pilot-data \\
        --test /path/to/test_locked \\
        --multiposture /path/to/multiposture.csv
"""

from __future__ import annotations

import argparse
import csv
import statistics
import sys
from datetime import datetime
from pathlib import Path

from sklearn.metrics import f1_score

from ml.data import (
    POSTURE_FEATURES,
    POSTURE_LABELS,
    distance_table,
    latest_session_files,
    posture_table,
)
from ml.models import predict_distance, predict_posture
from ml.public_posture import fit_and_predict, load_multiposture_posture

RESULTS = Path(__file__).resolve().parent / "results"
SEEN_BEFORE = ("P11", "P13")
APPROACHES = (
    "rule",
    "public_random_forest",
    "sitwise_logistic",
    "personalized_logistic",
)
POSTURE_FIELDS = (
    "created_at",
    "split",
    "approach",
    "people",
    "n_people",
    "macro_f1",
    "f1_dik",
    "f1_one_egik",
    "f1_kambur",
    "f1_yana_yatik",
    "note",
)
DISTANCE_FIELDS = (
    "created_at",
    "model",
    "people",
    "n_people",
    "mae",
    "mae_40",
    "mae_60",
    "mae_80",
    "note",
)
BREAKDOWN_FIELDS = (
    "created_at",
    "approach",
    "factor",
    "value",
    "people",
    "n_people",
    "macro_f1",
)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m ml.final_test")
    parser.add_argument("--train", required=True, type=Path)
    parser.add_argument("--test", required=True, type=Path)
    parser.add_argument("--multiposture", required=True, type=Path)
    parser.add_argument("--results", type=Path, default=RESULTS)
    args = parser.parse_args(argv)
    try:
        report = run_final_test(args.train, args.test, args.multiposture)
    except ValueError as exc:
        print(exc, file=sys.stderr)
        return 2
    write_outputs(report, args.results)
    print(report["summary"])
    return 0


def run_final_test(train_dir: Path, test_dir: Path, multiposture: Path) -> dict:
    train_rows, train_version = _load(train_dir)
    test_rows, test_version = _load(test_dir)
    train_people = {row["person_code"] for row in train_rows}
    test_people = {row["person_code"] for row in test_rows}
    overlap = sorted(train_people & test_people)
    if overlap:
        raise ValueError(
            "A person cannot be in both the training folder and the test folder: "
            + ", ".join(overlap)
        )
    train_table, features, train_notes = posture_table(train_rows)
    test_table, test_features, test_notes = posture_table(test_rows)
    if features != list(POSTURE_FEATURES) or test_features != list(POSTURE_FEATURES):
        raise ValueError(
            "The final test needs neckRatio, shoulderTilt and noseShoulderDrop."
        )

    public_rows, public_version = load_multiposture_posture(multiposture)
    predictions = {
        "rule": predict_posture(train_table, test_table, features, "rule"),
        "public_random_forest": fit_and_predict(
            public_rows, test_table, POSTURE_FEATURES, "random_forest"
        ),
        "sitwise_logistic": predict_posture(
            train_table, test_table, features, "logistic_regression"
        ),
        "personalized_logistic": _personalized(
            train_rows, test_rows, train_table, test_table
        ),
    }
    created = datetime.now().astimezone().isoformat(timespec="seconds")
    people = sorted(test_people)
    posture_rows = []
    person_scores: dict[str, dict[str, float]] = {name: {} for name in APPROACHES}
    for approach, predicted in predictions.items():
        for person in people:
            person_scores[approach][person] = _person_macro(
                test_table, predicted, person
            )
        for split, chosen in (
            ("locked_all", people),
            (
                "locked_unseen",
                [person for person in people if person not in SEEN_BEFORE],
            ),
        ):
            scores = _mean_scores(test_table, predicted, chosen)
            posture_rows.append(
                {
                    "created_at": created,
                    "split": split,
                    "approach": approach,
                    "people": ",".join(chosen),
                    "n_people": str(len(chosen)),
                    **{key: f"{scores[key]:.4f}" for key in scores},
                    "note": _note(approach, split, train_notes, test_notes),
                }
            )

    train_distance, _, distance_notes = distance_table(train_rows)
    test_distance, _, test_distance_notes = distance_table(test_rows)
    distance_rows = []
    for model in ("rule", "linear_regression"):
        guessed = predict_distance(train_distance, test_distance, model)
        scored = _distance_mae(test_distance, guessed)
        distance_rows.append(
            {
                "created_at": created,
                "model": model,
                "people": ",".join(people),
                "n_people": str(len(people)),
                **{key: f"{scored[key]:.4f}" for key in scored},
                "note": "; ".join([*distance_notes, *test_distance_notes]),
            }
        )

    breakdown_rows = _breakdown(created, test_rows, person_scores)
    return {
        "created_at": created,
        "train_version": train_version,
        "test_version": test_version,
        "public_version": public_version,
        "train_people": sorted(train_people),
        "test_people": people,
        "posture_rows": posture_rows,
        "distance_rows": distance_rows,
        "breakdown_rows": breakdown_rows,
        "conditions": _conditions(test_rows),
        "summary": _summary(posture_rows, distance_rows),
    }


def write_outputs(report: dict, results: Path) -> None:
    results.mkdir(parents=True, exist_ok=True)
    _write(results / "final_test.csv", POSTURE_FIELDS, report["posture_rows"])
    _write(
        results / "final_test_distance.csv", DISTANCE_FIELDS, report["distance_rows"]
    )
    _write(
        results / "final_test_breakdown.csv", BREAKDOWN_FIELDS, report["breakdown_rows"]
    )
    charts = results / "charts"
    charts.mkdir(parents=True, exist_ok=True)
    all_rows = [row for row in report["posture_rows"] if row["split"] == "locked_all"]
    _bar_chart(
        charts / "final_test_posture.svg",
        "Locked test macro F1",
        [(row["approach"], float(row["macro_f1"])) for row in all_rows],
        0.85,
    )
    _bar_chart(
        charts / "final_test_distance.svg",
        "Locked test distance MAE (cm)",
        [(row["model"], float(row["mae"])) for row in report["distance_rows"]],
        5.0,
    )
    report_path = results.parent.parent / "docs" / "ml" / "sw-061-final-test.md"
    report_path.write_text(_markdown(report), encoding="utf-8")


def _load(directory: Path) -> tuple[list[dict[str, str]], str]:
    """Read CSVs. Empty feature cells stay so one bad row does not drop a person."""
    files, _skipped = latest_session_files(directory)
    rows: list[dict[str, str]] = []
    versions: list[str] = []
    for path in files:
        with path.open(newline="", encoding="utf-8") as handle:
            file_rows = list(csv.DictReader(handle))
        if not file_rows:
            raise ValueError(f"{path.name} has no rows")
        code = file_rows[0].get("person_code", "").strip()
        if path.name.split("_", 1)[0] != code:
            raise ValueError(f"{path.name} does not match person_code {code}")
        rows.extend(file_rows)
        versions.append(f"{code}:{path.name}")
    return rows, "+".join(versions)


def _personalized(
    train_raw: list[dict[str, str]],
    test_raw: list[dict[str, str]],
    train_table: list[dict[str, str]],
    test_table: list[dict[str, str]],
) -> list[str]:
    train_centered = _center(train_raw, train_table)
    test_centered = _center(test_raw, test_table)
    return predict_posture(
        train_centered, test_centered, list(POSTURE_FEATURES), "logistic_regression"
    )


def _center(
    raw: list[dict[str, str]], table: list[dict[str, str]]
) -> list[dict[str, str]]:
    means: dict[str, dict[str, float]] = {}
    for person in {row["person_code"] for row in table}:
        cal = [
            row
            for row in raw
            if row["person_code"] == person
            and row["label"] == "kalibrasyon"
            and all(row[name].strip() for name in POSTURE_FEATURES)
        ]
        if not cal:
            raise ValueError(f"{person} has no calibration rows")
        means[person] = {
            name: statistics.mean(float(row[name]) for row in cal)
            for name in POSTURE_FEATURES
        }
    centered: list[dict[str, str]] = []
    for row in table:
        item = dict(row)
        for name in POSTURE_FEATURES:
            item[name] = str(float(row[name]) - means[row["person_code"]][name])
        centered.append(item)
    return centered


def _person_macro(
    table: list[dict[str, str]], predicted: list[str], person: str
) -> float:
    truth = []
    guess = []
    for row, label in zip(table, predicted, strict=True):
        if row["person_code"] == person:
            truth.append(row["label"])
            guess.append(label)
    return float(
        f1_score(
            truth, guess, labels=list(POSTURE_LABELS), average="macro", zero_division=0
        )
    )


def _mean_scores(
    table: list[dict[str, str]], predicted: list[str], people: list[str]
) -> dict[str, float]:
    per_person = []
    for person in people:
        truth = []
        guess = []
        for row, label in zip(table, predicted, strict=True):
            if row["person_code"] == person:
                truth.append(row["label"])
                guess.append(label)
        scores = {
            "macro_f1": float(
                f1_score(
                    truth,
                    guess,
                    labels=list(POSTURE_LABELS),
                    average="macro",
                    zero_division=0,
                )
            )
        }
        for name in POSTURE_LABELS:
            scores[f"f1_{name}"] = float(
                f1_score(truth, guess, labels=[name], average="macro", zero_division=0)
            )
        per_person.append(scores)
    return {
        key: sum(item[key] for item in per_person) / len(per_person)
        for key in per_person[0]
    }


def _distance_mae(rows: list[dict[str, str]], guessed: list[float]) -> dict[str, float]:
    errors = [
        abs(float(row["distance_cm"]) - guess)
        for row, guess in zip(rows, guessed, strict=True)
    ]
    scored = {"mae": sum(errors) / len(errors)}
    for ruler in (40, 60, 80):
        part = [
            abs(float(row["distance_cm"]) - guess)
            for row, guess in zip(rows, guessed, strict=True)
            if float(row["distance_cm"]) == ruler
        ]
        scored[f"mae_{ruler}"] = sum(part) / len(part) if part else 0.0
    return scored


def _conditions(rows: list[dict[str, str]]) -> dict[str, dict[str, str]]:
    found: dict[str, dict[str, str]] = {}
    for row in rows:
        found[row["person_code"]] = {
            "glasses": row.get("glasses", ""),
            "light": row.get("light", ""),
            "camera": row.get("camera", ""),
        }
    return found


def _breakdown(
    created: str,
    test_rows: list[dict[str, str]],
    person_scores: dict[str, dict[str, float]],
) -> list[dict[str, str]]:
    conditions = _conditions(test_rows)
    rows: list[dict[str, str]] = []
    for approach, scores in person_scores.items():
        for factor in ("glasses", "light", "camera"):
            groups: dict[str, list[str]] = {}
            for person in scores:
                groups.setdefault(conditions[person][factor], []).append(person)
            for value, members in sorted(groups.items()):
                mean = sum(scores[person] for person in members) / len(members)
                rows.append(
                    {
                        "created_at": created,
                        "approach": approach,
                        "factor": factor,
                        "value": value,
                        "people": ",".join(sorted(members)),
                        "n_people": str(len(members)),
                        "macro_f1": f"{mean:.4f}",
                    }
                )
    return rows


def _note(
    approach: str, split: str, train_notes: list[str], test_notes: list[str]
) -> str:
    trained = (
        "trained on MultiPosture only"
        if approach == "public_random_forest"
        else "trained on the pilot folder only"
    )
    bits = [
        trained,
        "tested on locked recordings",
        *train_notes,
        *test_notes,
    ]
    if split == "locked_unseen":
        bits.append(
            "P11 and P13 left out because earlier logged runs already scored them"
        )
    return "; ".join(bits)


def _summary(
    posture_rows: list[dict[str, str]], distance_rows: list[dict[str, str]]
) -> str:
    lines = ["SW-061 locked test"]
    for row in posture_rows:
        if row["split"] == "locked_all":
            lines.append(f"{row['approach']}: macro F1 {row['macro_f1']}")
    for row in distance_rows:
        lines.append(f"distance {row['model']}: MAE {row['mae']} cm")
    return "\n".join(lines)


def _markdown(report: dict) -> str:
    all_rows = {
        row["approach"]: row
        for row in report["posture_rows"]
        if row["split"] == "locked_all"
    }
    unseen_rows = {
        row["approach"]: row
        for row in report["posture_rows"]
        if row["split"] == "locked_unseen"
    }
    rule = float(all_rows["rule"]["macro_f1"])
    model = float(all_rows["sitwise_logistic"]["macro_f1"])
    distance = {row["model"]: row for row in report["distance_rows"]}
    lines = [
        "# SW-061 locked test",
        "",
        (
            f"Scored on {report['created_at']}. "
            f"Training people: {', '.join(report['train_people'])}."
        ),
        f"Locked test people: {', '.join(report['test_people'])}.",
        "The locked files were not used to fit these models.",
        (
            "P11 and P13 were scored in earlier logged runs, "
            "so the unseen split leaves them out."
        ),
        "Free use and SUS were not part of this run.",
        "",
        "## Four approaches on the locked recordings",
        "",
        "| Approach | Macro F1, all locked | Macro F1, unseen split |",
        "| --- | --- | --- |",
    ]
    for approach in APPROACHES:
        all_f1 = all_rows[approach]["macro_f1"]
        unseen_f1 = unseen_rows[approach]["macro_f1"]
        lines.append(f"| {approach} | {all_f1} | {unseen_f1} |")
    lines.extend(
        [
            "",
            "![Posture macro F1](../../ml/results/charts/final_test_posture.svg)",
            "",
            "## Distance",
            "",
            "| Model | MAE cm | 40 cm | 60 cm | 80 cm |",
            "| --- | --- | --- | --- | --- |",
        ]
    )
    for model_name in ("rule", "linear_regression"):
        row = distance[model_name]
        lines.append(
            "| {model} | {mae} | {mae_40} | {mae_60} | {mae_80} |".format(
                model=model_name,
                mae=row["mae"],
                mae_40=row["mae_40"],
                mae_60=row["mae_60"],
                mae_80=row["mae_80"],
            )
        )
    lines.extend(
        [
            "",
            "![Distance error](../../ml/results/charts/final_test_distance.svg)",
            "",
            "## Glasses, light, camera",
            "",
            "| Approach | Factor | Value | People | Macro F1 |",
            "| --- | --- | --- | --- | --- |",
        ]
    )
    for row in report["breakdown_rows"]:
        if row["approach"] == "sitwise_logistic":
            lines.append(
                "| {approach} | {factor} | {value} | {n_people} | {macro_f1} |".format(
                    approach=row["approach"],
                    factor=row["factor"],
                    value=row["value"],
                    n_people=row["n_people"],
                    macro_f1=row["macro_f1"],
                )
            )
    lines.extend(
        [
            "",
            "## Section 2 targets",
            "",
            "| Target | Result |",
            "| --- | --- |",
            (
                f"| Posture macro F1 ≥ 0.85 | SitWise logistic {model:.4f}. "
                f"{'Met' if model >= 0.85 else 'Missed'}. |"
            ),
            (
                f"| Model minus rule ≥ +5 points | {(model - rule) * 100:.2f} points. "
                f"{'Met' if model - rule >= 0.05 else 'Missed'}. |"
            ),
            (
                "| Distance MAE ≤ 5 cm | Linear regression "
                f"{float(distance['linear_regression']['mae']):.2f} cm. "
                + (
                    "Met. |"
                    if float(distance["linear_regression"]["mae"]) <= 5
                    else "Missed. |"
                )
            ),
            (
                "| Blink F1 ≥ 0.85 and ±2 blinks/min | "
                "Eyeblink8 threshold event F1 is 0.9274. "
                "No hand count on the volunteer sittings. |"
            ),
            (
                "| Fatigue accuracy ≥ 70% | UTA-RLDD logistic accuracy is 0.6467. "
                "The locked files have no awake/drowsy label. |"
            ),
            "| False-alert drop ≥ 30% | Not scored. Free use was postponed. |",
            "| SUS ≥ 70 | Not scored. The questionnaire was postponed. |",
            (
                "| Training ≥ 10 and test 10–15 | "
                f"{len(report['train_people'])} training people, "
                f"{len(report['test_people'])} locked recordings. |"
            ),
            "",
        ]
    )
    return "\n".join(lines)


def _write(path: Path, fields: tuple[str, ...], rows: list[dict[str, str]]) -> None:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(fields), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def _bar_chart(
    path: Path, title: str, items: list[tuple[str, float]], target: float
) -> None:
    width = 640
    height = 280
    left = 180
    top = 36
    bar_h = 28
    gap = 16
    max_value = max([target, *[value for _, value in items], 0.01])
    scale = (width - left - 40) / max_value
    parts = [
        (
            '<svg xmlns="http://www.w3.org/2000/svg" '
            f'width="{width}" height="{height}" role="img">'
        ),
        f'<text x="16" y="22" font-size="16">{title}</text>',
    ]
    for index, (label, value) in enumerate(items):
        y = top + index * (bar_h + gap)
        bar_w = value * scale
        parts.append(f'<text x="16" y="{y + 18}" font-size="12">{label}</text>')
        parts.append(
            (
                f'<rect x="{left}" y="{y}" width="{bar_w:.1f}" '
                f'height="{bar_h}" fill="#A9D6E5"/>'
            )
        )
        parts.append(
            (
                f'<text x="{left + bar_w + 6:.1f}" y="{y + 18}" '
                f'font-size="12">{value:.3f}</text>'
            )
        )
    target_x = left + target * scale
    parts.append(
        (
            f'<line x1="{target_x:.1f}" y1="28" x2="{target_x:.1f}" '
            f'y2="{height - 16}" stroke="#C53D3D" stroke-dasharray="4 3"/>'
        )
    )
    parts.append("</svg>")
    path.write_text("\n".join(parts) + "\n", encoding="utf-8")


if __name__ == "__main__":
    raise SystemExit(main())
