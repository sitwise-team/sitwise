"""3-class SitWise-Desk posture evaluation (merging one_egik and kambur).

Evaluates SitWise-Desk posture classification under the 3-class scheme:
    dik | one_egik_kambur | yana_yatik

Supports both raw features and per-person calibration-centered features
(subtracting each person's upright `kalibrasyon` mean), using leave-one-subject-out
(LOSO) cross-validation. Recordings stay outside the repository.

Run from the repository root:

    python -m ml.posture_3class --data /path/outside/the/repo
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import os
import re
import statistics
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.preprocessing import StandardScaler

from ml.data import POSTURE_FEATURES, POSTURE_LABELS, latest_session_files

os.environ.setdefault("LOKY_MAX_CPU_COUNT", "1")

LABELS_3CLASS = ("dik", "one_egik_kambur", "yana_yatik")
RESULTS = Path(__file__).resolve().parent / "results"
RESULTS_3CLASS = RESULTS / "posture_3class.csv"

RESULT_FIELDS = (
    "created_at",
    "task",
    "feature_mode",
    "data_version",
    "people",
    "features",
    "model",
    "held_out",
    "n_train",
    "n_test",
    "accuracy",
    "macro_f1",
    "f1_dik",
    "f1_one_egik_kambur",
    "f1_yana_yatik",
    "note",
)

_NICKNAME = re.compile(r"\([^)]*\)")


def _logged_name(path: Path) -> str:
    return _NICKNAME.sub("", path.name)


def merge_forward_label(label: str) -> str:
    """Collapse one_egik and kambur into one_egik_kambur."""
    if label in ("one_egik", "kambur"):
        return "one_egik_kambur"
    return label


def load_sitwise_3class(
    directory: Path,
) -> tuple[list[dict[str, object]], str, list[str]]:
    """Load SitWise-Desk rows with raw and calibration-centered features."""
    files, skipped = latest_session_files(directory)
    rows: list[dict[str, object]] = []
    version_parts: list[str] = []

    for path in files:
        with path.open(newline="", encoding="utf-8") as handle:
            file_rows = list(csv.DictReader(handle))
        if not file_rows:
            continue

        code = (
            file_rows[0].get("person_code", "").strip()
            or path.name.split("_", 1)[0]
        )

        cal_rows = [
            r
            for r in file_rows
            if r.get("label", "").strip() == "kalibrasyon"
            and all(r.get(f, "").strip() for f in POSTURE_FEATURES)
        ]
        if not cal_rows:
            raise ValueError(f"{_logged_name(path)} has no valid kalibrasyon rows")

        cal_mean: dict[str, float] = {}
        for feat in POSTURE_FEATURES:
            cal_mean[feat] = statistics.mean(float(r[feat]) for r in cal_rows)

        kept_here = 0
        for raw in file_rows:
            label = raw.get("label", "").strip()
            if label not in POSTURE_LABELS:
                continue
            if any(not raw.get(f, "").strip() for f in POSTURE_FEATURES):
                continue
            try:
                raw_vals = [float(raw[f]) for f in POSTURE_FEATURES]
            except ValueError:
                continue
            centered_vals = [
                float(raw[f]) - cal_mean[f] for f in POSTURE_FEATURES
            ]
            rows.append(
                {
                    "person_code": raw.get("person_code", code).strip() or code,
                    "label": merge_forward_label(label),
                    "raw": raw_vals,
                    "centered": centered_vals,
                }
            )
            kept_here += 1

        if kept_here > 0:
            digest = hashlib.sha256(path.read_bytes()).hexdigest()[:12]
            version_parts.append(f"{code}:{_logged_name(path)}:{digest}")

    people = {str(r["person_code"]) for r in rows}
    if len(people) < 2:
        raise ValueError("LOSO requires at least two people in SitWise-Desk")
    return rows, "+".join(version_parts), skipped


def _fit_predict(
    train: list[dict[str, object]],
    test: list[dict[str, object]],
    mode: str,
    model: str,
) -> list[str]:
    if model == "majority":
        guess = Counter(str(r["label"]) for r in train).most_common(1)[0][0]
        return [guess] * len(test)

    x_train = np.asarray([r[mode] for r in train], dtype=float)
    y_train = [str(r["label"]) for r in train]
    x_test = np.asarray([r[mode] for r in test], dtype=float)

    if model == "logistic_regression":
        scaler = StandardScaler()
        clf = LogisticRegression(max_iter=1000, random_state=0)
        clf.fit(scaler.fit_transform(x_train), y_train)
        return [str(lbl) for lbl in clf.predict(scaler.transform(x_test))]

    if model == "random_forest":
        clf_rf = RandomForestClassifier(
            n_estimators=200, random_state=0, n_jobs=1
        )
        clf_rf.fit(x_train, y_train)
        return [str(lbl) for lbl in clf_rf.predict(x_test)]

    raise ValueError(f"Unknown model: {model}")


def evaluate_loso_3class(
    rows: list[dict[str, object]],
    version: str,
    notes: list[str],
    results_path: Path = RESULTS_3CLASS,
) -> list[dict[str, str]]:
    """Run LOSO across people for raw and calibration-centered 3-class models."""
    people = sorted({str(r["person_code"]) for r in rows})
    people_str = ",".join(people)
    features_str = ",".join(POSTURE_FEATURES)
    created = datetime.now().astimezone().isoformat(timespec="seconds")
    note_str = "; ".join(notes)

    out_rows: list[dict[str, str]] = []
    models = ("majority", "logistic_regression", "random_forest")

    for mode in ("raw", "centered"):
        for model in models:
            fold_metrics: list[dict[str, float]] = []
            for held in people:
                train = [r for r in rows if r["person_code"] != held]
                test = [r for r in rows if r["person_code"] == held]
                y_true = [str(r["label"]) for r in test]
                y_pred = _fit_predict(train, test, mode, model)

                acc = float(accuracy_score(y_true, y_pred))
                per = f1_score(
                    y_true,
                    y_pred,
                    labels=list(LABELS_3CLASS),
                    average=None,
                    zero_division=0,
                )
                mac = float(
                    f1_score(
                        y_true,
                        y_pred,
                        labels=list(LABELS_3CLASS),
                        average="macro",
                        zero_division=0,
                    )
                )
                scores = {
                    "accuracy": acc,
                    "macro_f1": mac,
                    "f1_dik": float(per[0]),
                    "f1_one_egik_kambur": float(per[1]),
                    "f1_yana_yatik": float(per[2]),
                }
                fold_metrics.append(scores)
                out_rows.append(
                    {
                        "created_at": created,
                        "task": "posture_3class_loso",
                        "feature_mode": mode,
                        "data_version": version,
                        "people": people_str,
                        "features": features_str,
                        "model": model,
                        "held_out": held,
                        "n_train": str(len(train)),
                        "n_test": str(len(test)),
                        **{k: f"{v:.4f}" for k, v in scores.items()},
                        "note": note_str,
                    }
                )

            mean_scores = {
                k: sum(m[k] for m in fold_metrics) / len(fold_metrics)
                for k in fold_metrics[0]
            }
            out_rows.append(
                {
                    "created_at": created,
                    "task": "posture_3class_loso",
                    "feature_mode": mode,
                    "data_version": version,
                    "people": people_str,
                    "features": features_str,
                    "model": model,
                    "held_out": "mean",
                    "n_train": str(
                        round(len(rows) * (len(people) - 1) / len(people))
                    ),
                    "n_test": str(round(len(rows) / len(people))),
                    **{k: f"{v:.4f}" for k, v in mean_scores.items()},
                    "note": f"{note_str}; mean across {len(people)} people",
                }
            )

    results_path.parent.mkdir(parents=True, exist_ok=True)
    exists = results_path.exists() and results_path.stat().st_size > 0
    with results_path.open("a", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=RESULT_FIELDS)
        if not exists:
            writer.writeheader()
        writer.writerows(out_rows)
    return out_rows


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m ml.posture_3class")
    parser.add_argument(
        "--data",
        required=True,
        type=Path,
        help="Folder of SitWise-Desk pilot CSVs outside the git repository.",
    )
    parser.add_argument("--results", type=Path, default=RESULTS_3CLASS)
    args = parser.parse_args(argv)

    try:
        rows, version, skipped = load_sitwise_3class(args.data)
    except ValueError as exc:
        print(exc, file=sys.stderr)
        return 2

    notes = [*skipped, "one_egik and kambur merged into one_egik_kambur"]
    out = evaluate_loso_3class(
        rows, version, notes, results_path=args.results
    )
    print("3-Class SitWise-Desk LOSO summary (mean across people):")
    for r in out:
        if r["held_out"] == "mean":
            print(
                f"  {r['feature_mode']:8s} | {r['model']:20s} | "
                f"acc={r['accuracy']} macro_f1={r['macro_f1']} | "
                f"dik={r['f1_dik']} one_kam={r['f1_one_egik_kambur']} "
                f"yan={r['f1_yana_yatik']}"
            )
    print(f"Wrote {len(out)} rows to {args.results}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
