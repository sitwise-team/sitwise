# Sprint 4 review (SW-052)

Sprint 4 ran 23 November–6 December 2026. This note was written on 13 December, after that window. It records what is on `main` and what is still an open pull request. Approval does not merge a pull request.

## Goal

The models run in the client, the notification and the daily panel are in place, v0.5.0 is tagged, and the volunteer-test preparation is finished.

## Task status

| ID | Task | Owner | Status on 13 Dec |
| --- | --- | --- | --- |
| SW-078 | Posture model in the client, beside the rule | Ece | Merged, PR #43 |
| SW-079 | Blink rule kept after the Eyeblink8 check | Ece | Merged, PR #48 |
| SW-083 | Awake versus drowsy on UTA minutes | Ece | Merged, PR #53 |
| SW-085 | Public-data posture model, tested on SitWise-Desk | Buse | Merged, PR #56 |
| SW-035 | One notification when poor posture persists | Ece | Open PR #49. Not on `main` |
| SW-036 | Save a wrong-alert click | Ece | On the SW-035 branch only. Not on `main` |
| SW-038 | Daily summary service | Buse | Merged, PR #46 |
| SW-039 | Today's panel from stored measurements | Ece | Merged, PR #51 |
| SW-046 | Threshold shift after three wrong alerts | Buse | Merged, PR #45 |
| SW-047 | Desk advice after calibration | Ece | Merged, PR #52 |
| SW-049 | Volunteer test protocol and SUS scorer | Buse | Merged, PR #47 |
| SW-050 | List and times for 10–15 test volunteers | Ece + Buse | Not written. Test sittings have not started |
| SW-051 | End-to-end integration tests | Ece + Buse | Merged, PR #54 |
| SW-042 | v0.5.0 tag and changelog | Ece + Buse | Merged, PR #55. Desktop version is 0.5.0 |
| SW-052 | This review | Ece + Buse | This file |

Eleven of the fifteen planned tasks are on `main`. SW-035 and SW-036 are still the open client pull request. SW-050 has no list. The test recordings are SW-058, in the next sprint, and this note does not wait for them.

## Review

The client shows the posture rule and the model probability, opens today's panel, and gives one desk sentence after a saved upright calibration. The blink counter stays the fixed eye-aspect-ratio rule. Eyeblink8 event F1 for that rule is 0.9274. The window classifier was 0.7614, so it was not shipped.

The four-class posture comparison on nine people (P01–P03, P05–P10), leave-one-person-out, is unchanged in `ml/results/posture.csv`. Macro F1 is 0.5647 for the rule, 0.5433 for logistic regression, 0.5061 for the random forest, and 0.5091 for LightGBM. The target of 0.85 is missed. The weak class is kambur, at 0.2962 for the rule. The learned models do not beat the rule. Distance error on the same nine people is 4.73 cm for LightGBM and 5.60 cm for the iris rule. The distance target is 5 cm.

Fatigue, on 15 of 60 UTA-RLDD people and only the awake and drowsy levels, is 0.6467 accuracy for logistic regression. The target of 0.70 is missed. The ONNX file is in the repository and is not wired into the client.

PR #56 trains on MultiPosture and tests on SitWise-Desk. Random forest macro F1 is 0.2856 on four classes and 0.4350 when the score ignores kambur. kambur is absent from MultiPosture, so its F1 is 0. That row is the public-data comparison. It is not a replacement for the SitWise-Desk score.

The same pull request adds `ml/posture_3class.py`. It does not delete frames. It merges the labels `one_egik` and `kambur` into one label, `one_egik_kambur`, and it can subtract each person's calibration mean from `noseShoulderDrop`. On 12 people (P01–P11 and P13; P12 is not in the logged run) the centered logistic regression macro F1 is 0.7152 and the random forest is 0.6658. That number answers a three-class question. It does not replace the four-class 0.56, and it does not meet 0.85.

PR #49 still carries the posture notification and the wrong-alert save. v0.5.0 is tagged without those two client commits.

SW-050 is still open. The test group has to be people who are not in the training files. P01–P13 are training files, so they are not that list.

## Retro

What went well:

- The panel, desk advice, blink check, and fatigue table each landed as one branch.
- The public-data run is logged with both the four-class and the three-class number, and the note says kambur is absent.
- v0.5.0 and the integration tests are on `main`.

What we will change:

- Merge PR #49 so the notification is in the release the volunteers will use.
- Keep the four-class score as the reported posture result. The three-class merge is a separate row.
- Write the volunteer list before the sittings. Do not wait for those sittings to close this sprint.

## Sprint summary row

| Sprint | Planned | Done | Carried | What went well | What we will change |
| --- | --- | --- | --- | --- | --- |
| Sprint 4 | 15 | Eleven tasks on `main`, including v0.5.0 | SW-035, SW-036, SW-050, and this note until merged | Panel, desk advice, and the public-data comparison | Merge the notification. Report the four-class score separately from the three-class merge |
