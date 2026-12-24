# Model card (SW-081)

This card describes the models SitWise actually runs, and the scores already logged. A missed target stays on the card. The locked recordings were not used to fit the shipped weights.

## What runs in the app

The camera frame stays in memory. MediaPipe turns it into landmarks. The models read only the numbers below.

| Job | What the app uses | Inputs | Output |
| --- | --- | --- | --- |
| Posture | Scaled logistic regression in `shippedModel.ts` | `neckRatio`, `shoulderTilt`, `noseShoulderDrop` | `dik`, `one_egik`, `kambur`, `yana_yatik`, plus a probability |
| Posture sentence | Fixed rule beside the model | Same three numbers, plus the upright calibration drop | A short Turkish sentence |
| Distance | Straight line in `shippedModel.ts` | Iris `distanceCm` | Centimetres toward the ruler |
| Blink | EAR threshold 0.2 | Face eye landmarks | Blinks in the last minute |
| Fatigue | SW-083 logistic weights in `fatigue.ts` | Last 60 seconds: blinks, PERCLOS, yawns, mean MAR, head motion | 0–100 score |

The posture and distance weights are written by `python -m ml.export_app_model`. The file stores weights and a few anonymous checks. It stores no person code and no recording.

`ml/models/fatigue_v1.onnx` is in the repository. The client does not load it. The live 0–100 score uses the logistic weights.

The app still separates four posture classes. The later three-class merge of `one_egik` and `kambur` is a logged experiment. It is not the shipped model.

## Intended use

SitWise is a desk assistant for one person at a laptop camera. It is not a medical device. It does not diagnose a condition. A wrong class on one frame is possible, especially for `kambur`.

## Training data

The shipped posture and distance models are fit on SitWise-Desk training recordings that stay outside the repository. The training folder on disk is P01–P10. The 13 locked test files were not used to rewrite `shippedModel.ts`.

The fatigue weights come from 15 of 60 UTA-RLDD people, awake and drowsy minutes only. The videos are not kept.

The blink rule is not trained. Eyeblink8 was used only to keep or drop that rule.

## Scores already logged

Leave-one-person-out on the training people is not the locked test. Both are listed.

### Posture, four classes

Training comparison, 28 November 2026, nine people (P01–P03, P05–P10). P04 was left out of that run because two ruler rows had empty posture numbers. Macro F1:

| Approach | Macro F1 | `kambur` F1 |
| --- | --- | --- |
| Rule | 0.5647 | 0.2962 |
| Logistic regression | 0.5433 | 0.2561 |
| Random forest | 0.5061 | 0.2252 |
| LightGBM | 0.5091 | 0.2596 |

Source: `ml/results/posture.csv`.

Locked test, 22 December 2026, 13 people. Training for this run was P01–P10. Macro F1:

| Approach | All 13 | Without P11 and P13 |
| --- | --- | --- |
| Rule | 0.6049 | 0.6137 |
| Public-data random forest | 0.3445 | 0.3464 |
| SitWise logistic | 0.5484 | 0.5848 |
| Calibration-centered logistic | 0.6002 | 0.6285 |

On all 13, SitWise logistic `kambur` F1 is 0.1026. The public-data model `kambur` F1 is 0.0000, because MultiPosture has no slouch label. P11 and P13 had already been scored in earlier logged runs, so the second column leaves them out.

These locked-test rows are the SW-061 run. They are not on `main` until that pull request is merged.

Target: macro F1 at least 0.85 on unseen people. Missed. Target: model minus rule at least +5 points. Missed. On the locked test the SitWise logistic is 5.65 points behind the rule.

### Three-class experiment

On 12 December, `one_egik` and `kambur` were merged. Leave-one-person-out on P01–P11 and P13, P12 absent. Centered logistic regression macro F1 is 0.7152, accuracy 0.7436. That number answers a three-class question. It does not replace the four-class score, and it does not meet 0.85. Source: `ml/results/posture_3class.csv`.

### Distance

Training comparison, same nine people: iris rule MAE 5.60 cm, linear regression 5.86 cm, random forest 4.93 cm, LightGBM 4.73 cm. Source: `ml/results/distance.csv`. The app ships the linear regression, not LightGBM.

Locked test, 13 people: iris rule MAE 11.04 cm, linear regression 10.14 cm. At 80 cm the linear error is 14.76 cm. Target: MAE at most 5 cm over 40–80 cm. The training LightGBM row is under 5 cm. The locked test is not. The reported unseen-person distance result is the locked-test number.

### Blink

Eyeblink8, four people, threshold event F1 0.9274. The window classifier was 0.7614, so the 0.2 rule stayed. Source: `ml/results/blink.csv`. Target F1 at least 0.85 is met on that public set. The ±2 blinks-per-minute check and a hand count on the volunteer sittings were not done.

### Fatigue

UTA-RLDD subset, leave-one-person-out: logistic accuracy 0.6467, drowsy F1 0.4908. Target 70% is missed. Source: `ml/results/fatigue.csv`. The locked SitWise-Desk files have no awake/drowsy label, so they do not add a fatigue accuracy.

### Not scored

False-alert drop needs the 15–20 minute free use. That sitting was postponed. SUS was postponed the same way. Neither number is on this card.

## Limits

- `neckRatio` is a sideways offset. Forward lean and slouch both shrink `noseShoulderDrop`, so those two classes overlap.
- MultiPosture has no `kambur` and assumes a visible hip. A laptop camera often does not see the hip.
- Distance uses a fixed 11.7 mm iris and a 60° field of view. A different camera moves the centimetre.
- Glasses, weak light, and an external camera are thin in this set. See the dataset card.
- Four Eyeblink8 people are a method check, not a claim for every user.
- Fifteen UTA-RLDD people are a subset. The labels are the person's own report.

## Ethical notes

No image or video is stored or sent. Person codes replace names. Signed consent stays with the team. The consent form is still a draft. This card does not record an ethics-board approval, and it does not publish the recordings.
