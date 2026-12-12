"""Train posture models on public MultiPosture data and test on SitWise-Desk.

SW-085 ("Sadece hazır veri" duruş modeli):
Trains only on MultiPosture (Zenodo, Carneros-Prado et al., 2024) using
shoulder-midpoint-normalized features and evaluates on SitWise-Desk recordings.
Recordings stay outside the repository.

Run from the repository root:

    python -m ml.public_posture --data /path/outside/the/repo
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import os
import re
import sys
import warnings
from collections import Counter
from datetime import datetime
from pathlib import Path

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score
from sklearn.preprocessing import StandardScaler

from ml.data import POSTURE_FEATURES, POSTURE_LABELS, latest_session_files
from scripts.pipeline.common import Point2D, compute_posture_features

os.environ.setdefault("LOKY_MAX_CPU_COUNT", "1")

try:
    from lightgbm import LGBMClassifier
except ImportError:  # pragma: no cover - optional in environments without lightgbm
    LGBMClassifier = None  # type: ignore[assignment,misc]

DEFAULT_MULTIPOSTURE = (
    Path(__file__).resolve().parents[1] / "data" / "raw" / "multiposture.csv"
)
RESULTS = Path(__file__).resolve().parent / "results"
PUBLIC_POSTURE_RESULTS = RESULTS / "public_posture.csv"
PUBLIC_CONFUSION_RESULTS = RESULTS / "public_posture_confusion.csv"

# MultiPosture -> SitWise posture mapping (docs/ml/datasets.md)
# TLB (leaning back) is excluded; kambur is absent from MultiPosture.
MULTIPOSTURE_LABEL_MAP = {
    "TUP": "dik",
    "TLF": "one_egik",
    "TLR": "yana_yatik",
    "TLL": "yana_yatik",
}

PUBLIC_MODELS = ("majority", "logistic_regression", "random_forest", "lightgbm")

RESULT_FIELDS = (
    "created_at",
    "task",
    "train_dataset",
    "data_version",
    "people",
    "features",
    "model",
    "held_out",
    "n_train",
    "n_test",
    "macro_f1_4class",
    "macro_f1_3class",
    "f1_dik",
    "f1_one_egik",
    "f1_kambur",
    "f1_yana_yatik",
    "note",
)

CONFUSION_FIELDS = (
    "created_at",
    "train_dataset",
    "data_version",
    "model",
    "true_label",
    "predicted_label",
    "count",
)

_NICKNAME = re.compile(r"\([^)]*\)")
_THREE_CLASS_LABELS = ("dik", "one_egik", "yana_yatik")


def _logged_name(path: Path) -> str:
    return _NICKNAME.sub("", path.name)


def load_multiposture_posture(path: Path) -> tuple[list[dict[str, str]], str]:
    """Load real MultiPosture CSV and compute shoulder-normalized posture features."""
    if not path.is_file():
        raise ValueError(f"MultiPosture CSV not found: {path}")
    rows: list[dict[str, str]] = []
    with path.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        for raw in reader:
            mapped = MULTIPOSTURE_LABEL_MAP.get(raw.get("upperbody_label", "").strip())
            if mapped is None:
                continue
            try:
                nose = Point2D(float(raw["nose_x"]), float(raw["nose_y"]))
                left_s = Point2D(
                    float(raw["left_shoulder_x"]), float(raw["left_shoulder_y"])
                )
                right_s = Point2D(
                    float(raw["right_shoulder_x"]), float(raw["right_shoulder_y"])
                )
            except (KeyError, TypeError, ValueError):
                continue
            feats = compute_posture_features(nose, left_s, right_s)
            if any(feats[name] is None for name in POSTURE_FEATURES):
                continue
            subject = raw.get("subject", "").strip()
            person_code = f"MP_P{int(subject):02d}" if subject.isdigit() else subject
            rows.append(
                {
                    "person_code": person_code,
                    "label": mapped,
                    "neckRatio": str(feats["neckRatio"]),
                    "shoulderTilt": str(feats["shoulderTilt"]),
                    "noseShoulderDrop": str(feats["noseShoulderDrop"]),
                }
            )
    if not rows:
        raise ValueError(f"No usable posture rows in {path}")
    digest = hashlib.sha256(path.read_bytes()).hexdigest()[:12]
    return rows, f"multiposture.csv:{digest}"


def load_sitwise_posture(
    directory: Path,
) -> tuple[list[dict[str, str]], str, list[str]]:
    """Load valid posture rows from SitWise-Desk CSVs (latest session per person)."""
    files, skipped = latest_session_files(directory)
    rows: list[dict[str, str]] = []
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
        kept_here = 0
        for raw in file_rows:
            label = raw.get("label", "").strip()
            if label not in POSTURE_LABELS:
                continue
            if any(not raw.get(name, "").strip() for name in POSTURE_FEATURES):
                continue
            try:
                for name in POSTURE_FEATURES:
                    float(raw[name])
            except ValueError:
                continue
            rows.append(
                {
                    "person_code": raw.get("person_code", code).strip() or code,
                    "label": label,
                    **{name: raw[name].strip() for name in POSTURE_FEATURES},
                }
            )
            kept_here += 1
        if kept_here > 0:
            digest = hashlib.sha256(path.read_bytes()).hexdigest()[:12]
            version_parts.append(f"{code}:{_logged_name(path)}:{digest}")
    if not rows:
        raise ValueError(f"No valid posture rows in {directory}")
    return rows, "+".join(version_parts), skipped


def _matrix(rows: list[dict[str, str]], features: tuple[str, ...]) -> np.ndarray:
    return np.asarray(
        [[float(row[name]) for name in features] for row in rows], dtype=float
    )


def fit_and_predict(
    train: list[dict[str, str]],
    test: list[dict[str, str]],
    features: tuple[str, ...],
    model: str,
) -> list[str]:
    """Fit on MultiPosture rows and predict labels for SitWise-Desk rows."""
    if model == "majority":
        guess = Counter(row["label"] for row in train).most_common(1)[0][0]
        return [guess] * len(test)
    y_train = [row["label"] for row in train]
    x_train = _matrix(train, features)
    x_test = _matrix(test, features)
    if model == "logistic_regression":
        scaler = StandardScaler()
        fitted = LogisticRegression(max_iter=1000, random_state=0)
        fitted.fit(scaler.fit_transform(x_train), y_train)
        return [str(lbl) for lbl in fitted.predict(scaler.transform(x_test))]
    if model == "random_forest":
        fitted_rf = RandomForestClassifier(
            n_estimators=200, random_state=0, n_jobs=1
        )
        fitted_rf.fit(x_train, y_train)
        return [str(lbl) for lbl in fitted_rf.predict(x_test)]
    if model == "lightgbm":
        if LGBMClassifier is None:
            raise RuntimeError("lightgbm is not installed")
        fitted_lgbm = LGBMClassifier(
            n_estimators=100,
            learning_rate=0.1,
            random_state=0,
            n_jobs=1,
            verbosity=-1,
            force_col_wise=True,
        )
        fitted_lgbm.fit(x_train, y_train)
        with warnings.catch_warnings():
            warnings.filterwarnings(
                "ignore",
                message="X does not have valid feature names",
                category=UserWarning,
            )
            return [str(lbl) for lbl in fitted_lgbm.predict(x_test)]
    raise ValueError(f"Unknown model: {model}")


def _score_predictions(
    y_true: list[str], y_pred: list[str]
) -> dict[str, float]:
    per_class = f1_score(
        y_true, y_pred, labels=list(POSTURE_LABELS), average=None, zero_division=0
    )
    macro_4 = float(
        f1_score(
            y_true,
            y_pred,
            labels=list(POSTURE_LABELS),
            average="macro",
            zero_division=0,
        )
    )
    pairs_3 = [
        (t, p) for t, p in zip(y_true, y_pred, strict=True) if t in _THREE_CLASS_LABELS
    ]
    if pairs_3:
        macro_3 = float(
            f1_score(
                [t for t, _ in pairs_3],
                [p for _, p in pairs_3],
                labels=list(_THREE_CLASS_LABELS),
                average="macro",
                zero_division=0,
            )
        )
    else:
        macro_3 = 0.0
    scores: dict[str, float] = {
        "macro_f1_4class": macro_4,
        "macro_f1_3class": macro_3,
    }
    for label, value in zip(POSTURE_LABELS, per_class, strict=True):
        scores[f"f1_{label}"] = float(value)
    return scores


def evaluate_public_on_sitwise(
    train_rows: list[dict[str, str]],
    test_rows: list[dict[str, str]],
    train_version: str,
    test_version: str,
    notes: list[str],
    results_path: Path = PUBLIC_POSTURE_RESULTS,
    confusion_path: Path = PUBLIC_CONFUSION_RESULTS,
) -> list[dict[str, str]]:
    """Run all available models trained on MultiPosture against SitWise-Desk."""
    models = [
        m for m in PUBLIC_MODELS if m != "lightgbm" or LGBMClassifier is not None
    ]
    if LGBMClassifier is None:
        notes = [*notes, "lightgbm skipped: package not installed"]

    people = sorted({row["person_code"] for row in test_rows})
    people_str = ",".join(people)
    features_str = ",".join(POSTURE_FEATURES)
    created = datetime.now().astimezone().isoformat(timespec="seconds")
    data_version = f"{train_version}|{test_version}"
    note_str = "; ".join(notes)

    result_rows: list[dict[str, str]] = []
    confusion: dict[str, dict[str, dict[str, int]]] = {
        m: {t: {p: 0 for p in POSTURE_LABELS} for t in POSTURE_LABELS} for m in models
    }

    for model in models:
        all_preds = fit_and_predict(train_rows, test_rows, POSTURE_FEATURES, model)
        all_true = [row["label"] for row in test_rows]
        for t, p in zip(all_true, all_preds, strict=True):
            confusion[model][t][p] += 1

        # Per-person rows + mean across people
        per_person_scores: list[dict[str, float]] = []
        for person in people:
            idx = [i for i, r in enumerate(test_rows) if r["person_code"] == person]
            p_true = [all_true[i] for i in idx]
            p_pred = [all_preds[i] for i in idx]
            p_scores = _score_predictions(p_true, p_pred)
            per_person_scores.append(p_scores)
            result_rows.append(
                {
                    "created_at": created,
                    "task": "posture_public_to_sitwise",
                    "train_dataset": "MultiPosture",
                    "data_version": data_version,
                    "people": people_str,
                    "features": features_str,
                    "model": model,
                    "held_out": person,
                    "n_train": str(len(train_rows)),
                    "n_test": str(len(idx)),
                    **{k: f"{v:.4f}" for k, v in p_scores.items()},
                    "note": note_str,
                }
            )

        # Mean across SitWise-Desk people
        mean_scores = {
            k: sum(s[k] for s in per_person_scores) / len(per_person_scores)
            for k in per_person_scores[0]
        }
        result_rows.append(
            {
                "created_at": created,
                "task": "posture_public_to_sitwise",
                "train_dataset": "MultiPosture",
                "data_version": data_version,
                "people": people_str,
                "features": features_str,
                "model": model,
                "held_out": "mean",
                "n_train": str(len(train_rows)),
                "n_test": str(round(len(test_rows) / len(people))),
                **{k: f"{v:.4f}" for k, v in mean_scores.items()},
                "note": f"{note_str}; mean across {len(people)} SitWise-Desk people",
            }
        )

        # Pooled overall SitWise-Desk evaluation
        overall_scores = _score_predictions(all_true, all_preds)
        result_rows.append(
            {
                "created_at": created,
                "task": "posture_public_to_sitwise",
                "train_dataset": "MultiPosture",
                "data_version": data_version,
                "people": people_str,
                "features": features_str,
                "model": model,
                "held_out": "all_sitwise_desk",
                "n_train": str(len(train_rows)),
                "n_test": str(len(test_rows)),
                **{k: f"{v:.4f}" for k, v in overall_scores.items()},
                "note": (
                    f"{note_str}; pooled across all {len(people)} "
                    "SitWise-Desk people"
                ),
            }
        )

    _append_csv(results_path, RESULT_FIELDS, result_rows)
    confusion_rows = [
        {
            "created_at": created,
            "train_dataset": "MultiPosture",
            "data_version": data_version,
            "model": model,
            "true_label": t,
            "predicted_label": p,
            "count": str(confusion[model][t][p]),
        }
        for model in models
        for t in POSTURE_LABELS
        for p in POSTURE_LABELS
    ]
    _append_csv(confusion_path, CONFUSION_FIELDS, confusion_rows)
    return result_rows


def _append_csv(
    path: Path, fieldnames: tuple[str, ...], rows: list[dict[str, str]]
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    exists = path.exists() and path.stat().st_size > 0
    with path.open("a", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        if not exists:
            writer.writeheader()
        writer.writerows(rows)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m ml.public_posture")
    parser.add_argument(
        "--data",
        required=True,
        type=Path,
        help="Folder of SitWise-Desk pilot CSVs outside the git repository.",
    )
    parser.add_argument(
        "--multiposture",
        type=Path,
        default=DEFAULT_MULTIPOSTURE,
        help="Path to raw MultiPosture CSV.",
    )
    parser.add_argument("--results", type=Path, default=PUBLIC_POSTURE_RESULTS)
    parser.add_argument("--confusion", type=Path, default=PUBLIC_CONFUSION_RESULTS)
    parser.add_argument(
        "--merge-forward",
        action="store_true",
        help="Merge SitWise-Desk kambur into one_egik for 3-class evaluation.",
    )
    args = parser.parse_args(argv)

    try:
        train_rows, train_ver = load_multiposture_posture(args.multiposture)
        test_rows, test_ver, skipped = load_sitwise_posture(args.data)
    except ValueError as exc:
        print(exc, file=sys.stderr)
        return 2

    if args.merge_forward:
        test_rows = [
            {
                **row,
                "label": "one_egik" if row["label"] == "kambur" else row["label"],
            }
            for row in test_rows
        ]
        notes = [
            *skipped,
            "trained on MultiPosture (TLB excluded)",
            "tested on SitWise-Desk with kambur merged into one_egik (3-class)",
        ]
    else:
        notes = [
            *skipped,
            "trained on MultiPosture (TLB excluded; kambur absent in MultiPosture)",
            "tested on SitWise-Desk",
        ]
    rows = evaluate_public_on_sitwise(
        train_rows,
        test_rows,
        train_ver,
        test_ver,
        notes,
        results_path=args.results,
        confusion_path=args.confusion,
    )

    print("SW-085: MultiPosture -> SitWise-Desk summary (pooled):")
    for row in rows:
        if row["held_out"] == "all_sitwise_desk":
            print(
                f"  {row['model']:20s} | "
                f"4-cls macro_f1={row['macro_f1_4class']} | "
                f"3-cls macro_f1={row['macro_f1_3class']} | "
                f"dik={row['f1_dik']} one_egik={row['f1_one_egik']} "
                f"kambur={row['f1_kambur']} yana_yatik={row['f1_yana_yatik']}"
            )
    print(f"Wrote {len(rows)} rows to {args.results}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
