"""SW-061 checks. The locked folder must stay out of training."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from ml.final_test import run_final_test

HEADER = (
    "person_code,session,t_s,neckRatio,shoulderTilt,distanceCm,noseShoulderDrop,"
    "earShoulderDrop,headPitch,EAR,blinksPerMinute,PERCLOS,MAR,headDrop,label,"
    "distance_cm,camera,glasses,light"
)


def _row(
    person: str, label: str, neck: str, tilt: str, drop: str, ruler: str = ""
) -> str:
    distance = "55" if label == "mesafe_cm" else "50"
    return (
        f"{person},S01,0.2,{neck},{tilt},{distance},{drop},,,,,,,,{label},"
        f"{ruler},laptop,yok,iyi"
    )


def _write_person(folder: Path, person: str, shift: float) -> None:
    lines = [HEADER]
    lines.append(_row(person, "kalibrasyon", f"{0.02 + shift:.3f}", "0.00", "0.74"))
    for _ in range(4):
        lines.append(_row(person, "dik", f"{0.02 + shift:.3f}", "0.01", "0.72"))
        lines.append(_row(person, "one_egik", f"{0.03 + shift:.3f}", "0.01", "0.55"))
        lines.append(_row(person, "kambur", f"{0.03 + shift:.3f}", "0.02", "0.40"))
        lines.append(_row(person, "yana_yatik", f"{0.20 + shift:.3f}", "0.12", "0.70"))
        lines.append(_row(person, "mesafe_cm", "0.02", "0.01", "0.72", "60"))
    folder.joinpath(f"{person}_S01_2026-12-01.csv").write_text(
        "\n".join(lines) + "\n", encoding="utf-8"
    )


def _write_public(path: Path) -> None:
    path.write_text(
        "subject,upperbody_label,nose_x,nose_y,left_shoulder_x,left_shoulder_y,"
        "right_shoulder_x,right_shoulder_y\n"
        "1,TUP,0.50,0.30,0.40,0.55,0.60,0.55\n"
        "1,TLF,0.50,0.42,0.40,0.55,0.60,0.55\n"
        "1,TLR,0.62,0.32,0.40,0.55,0.60,0.55\n"
        "2,TUP,0.51,0.31,0.41,0.56,0.61,0.56\n"
        "2,TLL,0.38,0.32,0.40,0.55,0.60,0.55\n",
        encoding="utf-8",
    )


class FinalTest(unittest.TestCase):
    def test_overlap_is_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            train = root / "train"
            test = root / "test"
            train.mkdir()
            test.mkdir()
            _write_person(train, "P01", 0.0)
            _write_person(train, "P02", 0.01)
            _write_person(test, "P01", 0.0)
            _write_person(test, "P03", 0.02)
            public = root / "multiposture.csv"
            _write_public(public)
            with self.assertRaises(ValueError):
                run_final_test(train, test, public)

    def test_locked_people_are_scored_without_joining_training(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            train = root / "train"
            test = root / "test"
            train.mkdir()
            test.mkdir()
            _write_person(train, "P01", 0.0)
            _write_person(train, "P02", 0.01)
            _write_person(test, "P11", 0.0)
            _write_person(test, "P12", 0.01)
            public = root / "multiposture.csv"
            _write_public(public)
            report = run_final_test(train, test, public)
            self.assertEqual(report["train_people"], ["P01", "P02"])
            self.assertEqual(report["test_people"], ["P11", "P12"])
            approaches = {
                row["approach"]
                for row in report["posture_rows"]
                if row["split"] == "locked_all"
            }
            self.assertEqual(
                approaches,
                {
                    "rule",
                    "public_random_forest",
                    "sitwise_logistic",
                    "personalized_logistic",
                },
            )
            self.assertTrue(report["distance_rows"])
