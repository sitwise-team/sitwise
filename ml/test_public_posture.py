"""SW-085 checks: MultiPosture -> SitWise-Desk posture evaluation."""

from __future__ import annotations

import csv
import tempfile
import unittest
from pathlib import Path

from ml.public_posture import (
    load_multiposture_posture,
    load_sitwise_posture,
    main,
)

MP_HEADER = (
    "subject,upperbody_label,lowerbody_label,"
    "nose_x,nose_y,left_shoulder_x,left_shoulder_y,right_shoulder_x,right_shoulder_y"
)

SW_HEADER = (
    "person_code,session,t_s,neckRatio,shoulderTilt,distanceCm,noseShoulderDrop,"
    "earShoulderDrop,headPitch,EAR,blinksPerMinute,PERCLOS,MAR,headDrop,label,"
    "distance_cm,camera,glasses,light"
)


def _mp_row(subject: int, label: str, nose_x: float, nose_y: float) -> str:
    return f"{subject},{label},LCL,{nose_x},{nose_y},0.15,-0.40,-0.15,-0.40"


def _sw_row(
    person: str, label: str, neck: str, tilt: str, drop: str
) -> str:
    return f"{person},S01,0.2,{neck},{tilt},50,{drop},,,,,,,,{label},,laptop,yok,iyi"


class PublicPostureTest(unittest.TestCase):
    def test_multiposture_mapping_excludes_tlb_and_computes_features(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            mp_csv = Path(tmp) / "multiposture.csv"
            mp_csv.write_text(
                "\n".join(
                    [
                        MP_HEADER,
                        _mp_row(1, "TUP", 0.0, -0.60),
                        _mp_row(1, "TLF", 0.0, -0.45),
                        _mp_row(1, "TLR", 0.08, -0.55),
                        _mp_row(1, "TLL", -0.08, -0.55),
                        _mp_row(1, "TLB", 0.0, -0.65),
                    ]
                )
                + "\n",
                encoding="utf-8",
            )
            rows, version = load_multiposture_posture(mp_csv)
        self.assertEqual(len(rows), 4)
        self.assertEqual(
            [r["label"] for r in rows], ["dik", "one_egik", "yana_yatik", "yana_yatik"]
        )
        self.assertTrue(version.startswith("multiposture.csv:"))

    def test_sitwise_loader_skips_empty_non_posture_and_strips_nickname(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            folder.joinpath("P04_S01_2026-11-25(NICK).csv").write_text(
                "\n".join(
                    [
                        SW_HEADER,
                        _sw_row("P04", "kalibrasyon", "", "", ""),
                        _sw_row("P04", "dik", "0.05", "0.01", "0.68"),
                    ]
                )
                + "\n",
                encoding="utf-8",
            )
            rows, version, _skipped = load_sitwise_posture(folder)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["label"], "dik")
        self.assertNotIn("NICK", version)

    def test_end_to_end_public_posture_writes_results(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            mp_csv = root / "multiposture.csv"
            mp_csv.write_text(
                "\n".join(
                    [
                        MP_HEADER,
                        _mp_row(1, "TUP", 0.0, -0.60),
                        _mp_row(1, "TUP", 0.01, -0.59),
                        _mp_row(2, "TLF", 0.0, -0.45),
                        _mp_row(2, "TLF", 0.01, -0.44),
                        _mp_row(3, "TLR", 0.09, -0.55),
                        _mp_row(3, "TLL", -0.09, -0.55),
                    ]
                )
                + "\n",
                encoding="utf-8",
            )
            sw_dir = root / "sitwise"
            sw_dir.mkdir()
            sw_dir.joinpath("P01_S01_2026-11-23.csv").write_text(
                "\n".join(
                    [
                        SW_HEADER,
                        _sw_row("P01", "dik", "0.02", "0.00", "0.66"),
                        _sw_row("P01", "one_egik", "0.03", "0.01", "0.45"),
                        _sw_row("P01", "kambur", "0.04", "0.00", "0.55"),
                        _sw_row("P01", "yana_yatik", "0.20", "0.01", "0.60"),
                    ]
                )
                + "\n",
                encoding="utf-8",
            )
            res_csv = root / "public_posture.csv"
            conf_csv = root / "public_confusion.csv"
            rc = main(
                [
                    "--data",
                    str(sw_dir),
                    "--multiposture",
                    str(mp_csv),
                    "--results",
                    str(res_csv),
                    "--confusion",
                    str(conf_csv),
                ]
            )
            self.assertEqual(rc, 0)
            with res_csv.open(encoding="utf-8") as handle:
                out_rows = list(csv.DictReader(handle))
            self.assertTrue(any(r["held_out"] == "all_sitwise_desk" for r in out_rows))
            self.assertTrue(any(r["held_out"] == "mean" for r in out_rows))


if __name__ == "__main__":
    unittest.main()
