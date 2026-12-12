"""Checks for 3-class SitWise-Desk posture evaluation (one_egik + kambur)."""

from __future__ import annotations

import csv
import tempfile
import unittest
from pathlib import Path

from ml.posture_3class import load_sitwise_3class, main, merge_forward_label

SW_HEADER = (
    "person_code,session,t_s,neckRatio,shoulderTilt,distanceCm,noseShoulderDrop,"
    "earShoulderDrop,headPitch,EAR,blinksPerMinute,PERCLOS,MAR,headDrop,label,"
    "distance_cm,camera,glasses,light"
)


def _row(person: str, label: str, neck: str, tilt: str, drop: str) -> str:
    return (
        f"{person},S01,0.2,{neck},{tilt},50,{drop},,,,,,,,{label},,"
        "laptop,yok,iyi"
    )


class Posture3ClassTest(unittest.TestCase):
    def test_merge_forward_label(self) -> None:
        self.assertEqual(merge_forward_label("dik"), "dik")
        self.assertEqual(merge_forward_label("one_egik"), "one_egik_kambur")
        self.assertEqual(merge_forward_label("kambur"), "one_egik_kambur")
        self.assertEqual(merge_forward_label("yana_yatik"), "yana_yatik")

    def test_load_and_evaluate_3class_loso(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data_dir = root / "data"
            data_dir.mkdir()
            for idx, person in enumerate(("P01", "P02")):
                shift = idx * 0.05
                lines = [
                    SW_HEADER,
                    _row(person, "kalibrasyon", "0.02", "0.00", f"{0.68 + shift}"),
                    _row(person, "dik", "0.02", "0.00", f"{0.68 + shift}"),
                    _row(person, "one_egik", "0.03", "0.01", f"{0.45 + shift}"),
                    _row(person, "kambur", "0.04", "0.00", f"{0.52 + shift}"),
                    _row(person, "yana_yatik", "0.22", "0.02", f"{0.64 + shift}"),
                ]
                data_dir.joinpath(f"{person}_S01_2026-11-26(NICK).csv").write_text(
                    "\n".join(lines) + "\n", encoding="utf-8"
                )

            rows, version, _ = load_sitwise_3class(data_dir)
            self.assertEqual(len(rows), 8)
            self.assertNotIn("NICK", version)

            out_csv = root / "posture_3class.csv"
            rc = main(["--data", str(data_dir), "--results", str(out_csv)])
            self.assertEqual(rc, 0)
            with out_csv.open(encoding="utf-8") as handle:
                out_rows = list(csv.DictReader(handle))
            self.assertTrue(
                any(
                    r["feature_mode"] == "centered" and r["held_out"] == "mean"
                    for r in out_rows
                )
            )


if __name__ == "__main__":
    unittest.main()
